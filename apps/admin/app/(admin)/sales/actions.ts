"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { PAYMENT_METHODS } from "@/lib/purchase-items";
import { revalidateStorefront } from "@/lib/revalidate";
import { SALE_CHANNELS } from "@/lib/sale-channels";
import { type ItemPatch, type ItemResult, rs } from "@/lib/item-actions";
import { loadSale } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f-]{36}$/i;

/** Set for items already saved, so they keep their payments when the sale is edited. */
const lineId = z.string().uuid().optional();

const unitPrice = z.number().int().min(0, "Add the price").max(100_000_000);
const line = z.discriminatedUnion("kind", [
  // A size from the catalogue: its units come off stock.
  z.object({
    kind: z.literal("catalogue"),
    id: lineId,
    variantId: z.string().min(1, "Choose a product and size").max(80),
    quantity: z.number().int("Whole units only").min(1, "Add a quantity").max(1_000_000),
    unitPrice,
  }),
  // Anything else: recorded on the sale only, stock doesn't change.
  z.object({
    kind: z.literal("custom"),
    id: lineId,
    name: z.string().trim().min(1, "Add the item name").max(160),
    size: z.string().trim().max(60),
    unit: z.string().trim().max(20),
    quantity: z
      .number()
      .positive("Add a quantity")
      .max(1_000_000)
      .refine((q) => Math.abs(q * 1000 - Math.round(q * 1000)) < 1e-6, "Up to 3 decimals"),
    unitPrice,
    unitCost: z.number().int().min(0).max(100_000_000).nullable(),
  }),
]);

const schema = z.object({
  channel: z.enum(SALE_CHANNELS, "Choose where it was sold"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the sale date"),
  customerName: z.string().trim().max(120),
  customerPhone: z.string().trim().max(30),
  city: z.string().trim().max(80),
  reference: z.string().trim().max(60),
  lines: z.array(line).min(1, "Add at least one item").max(80),
  discount: z.number().int().min(0).max(100_000_000),
  deliveryFee: z.number().int().min(0).max(10_000_000),
  payment: z.enum(["paid", "partly", "unpaid"]),
  amountPaid: z.number().int().min(0).max(1_000_000_000),
  paidBy: z.enum(PAYMENT_METHODS, "Choose how it was paid"),
  notes: z.string().trim().max(2000),
});

export type SaleInput = z.input<typeof schema>;
export type SaleResult =
  | { ok: true; id: string; number: string; message: string }
  | { ok: false; error: string; fields?: Record<string, string> };

async function after(id?: string) {
  revalidatePath("/sales");
  if (id) revalidatePath(`/sales/${id}`);
  revalidatePath("/stock");
  revalidatePath("/movements");
  revalidatePath("/reports");
  revalidatePath("/", "layout");
  await revalidateStorefront();
}

type Checked =
  { ok: true; p: Record<string, unknown>; units: number } | Extract<SaleResult, { ok: false }>;

/** The form's values checked and turned into what admin_record_sale and admin_update_sale take. */
function check(input: SaleInput): Checked {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fields };
  }
  const v = parsed.data;
  const subtotal = v.lines.reduce((s, l) => s + Math.round(l.quantity * l.unitPrice), 0);
  if (v.discount > subtotal) {
    return {
      ok: false,
      error: "The discount can't be more than the items total.",
      fields: { discount: "More than the items total" },
    };
  }
  const total = subtotal - v.discount + v.deliveryFee;
  const paid =
    v.payment === "paid" ? total : v.payment === "unpaid" ? 0 : Math.min(v.amountPaid, total);
  if (v.payment === "partly" && (paid <= 0 || paid >= total)) {
    return {
      ok: false,
      error: "For a part payment, enter an amount between zero and the total.",
      fields: { amountPaid: "Between 0 and the total" },
    };
  }
  const units = v.lines.filter((l) => l.kind === "catalogue").reduce((s, l) => s + l.quantity, 0);
  return {
    ok: true,
    units,
    p: {
      sale_date: v.date,
      channel: v.channel,
      customer_name: v.customerName,
      customer_phone: v.customerPhone,
      city: v.city,
      reference: v.reference,
      discount: v.discount,
      delivery_fee: v.deliveryFee,
      amount_paid: paid,
      paid_by: paid > 0 ? v.paidBy : "",
      notes: v.notes,
      lines: v.lines.map((l) =>
        l.kind === "catalogue"
          ? {
              id: l.id,
              item_type: "catalogue",
              variant_id: l.variantId,
              quantity: l.quantity,
              unit_price: l.unitPrice,
            }
          : {
              id: l.id,
              item_type: "custom",
              variant_id: null,
              description: l.name,
              size: l.size,
              unit: l.unit,
              quantity: l.quantity,
              unit_price: l.unitPrice,
              unit_cost: l.unitCost,
            },
      ),
    },
  };
}

function saleError(message: string, action: "record" | "edit"): Extract<SaleResult, { ok: false }> {
  const stock = /NOT_ENOUGH_STOCK:([^:]+):(\d+)/.exec(message);
  if (stock) {
    return {
      ok: false,
      error: `Not enough stock of ${stock[1]}: only ${stock[2]} available. Record a purchase or adjust stock first.`,
    };
  }
  if (message.includes("NOT_ALLOWED"))
    return {
      ok: false,
      error:
        action === "record"
          ? "You don't have permission to record sales."
          : "Only owners and managers can edit sales.",
    };
  if (message.includes("SALE_VOID"))
    return { ok: false, error: "This sale was voided, so it can't be edited." };
  if (message.includes("SALE_NOT_FOUND"))
    return { ok: false, error: "This sale no longer exists. It may have been deleted." };
  return { ok: false, error: "The sale couldn't be saved. Please try again." };
}

export async function recordSale(input: SaleInput): Promise<SaleResult> {
  await requireStaff();
  const c = check(input);
  if (!c.ok) return c;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_record_sale", { p: c.p });
  if (error) return saleError(error.message, "record");
  const row = (data as { sale_id: string; sale_number: string }[])[0]!;
  await after();
  const units = c.units;
  return {
    ok: true,
    id: row.sale_id,
    number: row.sale_number,
    message: [
      `Sale ${row.sale_number} saved`,
      units
        ? `${units.toLocaleString("en-US")} ${units === 1 ? "unit" : "units"} taken off stock`
        : "",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}

export async function recordSalePayment(saleId: string, amount: number, paidBy: string) {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(saleId) || !Number.isInteger(amount) || amount <= 0) {
    return { ok: false as const, error: "Enter the amount received." };
  }
  if (!(PAYMENT_METHODS as readonly string[]).includes(paidBy)) {
    return { ok: false as const, error: "Choose how it was paid." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_record_sale_payment", {
    p_sale: saleId,
    p_amount: amount,
    p_paid_by: paidBy,
  });
  if (error)
    return { ok: false as const, error: "The payment couldn't be saved. Please try again." };
  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  return { ok: true as const, message: "Payment recorded" };
}

export async function voidSale(saleId: string, reason: string) {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(saleId)) return { ok: false as const, error: "Sale not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_void_sale", {
    p_sale: saleId,
    p_reason: reason.trim().slice(0, 300),
  });
  if (error) {
    if (error.message.includes("NOT_ALLOWED"))
      return { ok: false as const, error: "Only owners and managers can void sales." };
    return { ok: false as const, error: "The sale couldn't be voided. Please try again." };
  }
  await after(saleId);
  return { ok: true as const, message: "Sale voided" };
}

/**
 * Saves changes to a sale. Only the difference in units moves stock (e.g. 2 more of a size come
 * off, a removed line goes back). Owners and managers only.
 */
export async function updateSale(saleId: string, input: SaleInput): Promise<SaleResult> {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(saleId)) return { ok: false, error: "Sale not found." };
  const c = check(input);
  if (!c.ok) return c;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_update_sale", { p_sale: saleId, p: c.p });
  if (error) return saleError(error.message, "edit");
  await after(saleId);
  return { ok: true, id: saleId, number: String(data), message: `Sale ${String(data)} saved` };
}

/** Deletes a sale for good. Units it took off stock go back (a voided sale's already did). */
export async function deleteSale(saleId: string) {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(saleId)) return { ok: false as const, error: "Sale not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_delete_sale", { p_sale: saleId });
  if (error) {
    if (error.message.includes("NOT_ALLOWED"))
      return { ok: false as const, error: "Only owners and managers can delete sales." };
    if (error.message.includes("SALE_NOT_FOUND"))
      return { ok: false as const, error: "This sale was already deleted." };
    return { ok: false as const, error: "The sale couldn't be deleted. Please try again." };
  }
  await after();
  return { ok: true as const, message: "Sale deleted" };
}

/* ----------------------------------------------------------------------------------------------
 * One item of a sale: payment, edit, archive
 * -------------------------------------------------------------------------------------------- */

function itemError(message: string): ItemResult {
  const stock = /NOT_ENOUGH_STOCK:([^:]+):(\d+)/.exec(message);
  if (stock)
    return {
      ok: false,
      error: `Not enough stock of ${stock[1]}: only ${stock[2]} available. Record a purchase or adjust stock first.`,
    };
  const paid = /PAID_MORE_THAN_TOTAL:(\d+)/.exec(message);
  if (paid)
    return {
      ok: false,
      error: `${rs(Number(paid[1]))} has already been received, more than the sale would total. Edit the payment on the sale first.`,
    };
  if (message.includes("LAST_ITEM"))
    return { ok: false, error: "This is the only item left. Void or delete the sale instead." };
  if (message.includes("DISCOUNT_TOO_HIGH"))
    return {
      ok: false,
      error:
        "The discount would be more than the items left. Lower the discount first (Edit sale).",
    };
  if (message.includes("NOTHING_DUE")) return { ok: false, error: "Nothing is left to receive." };
  if (message.includes("SALE_VOID"))
    return { ok: false, error: "This sale was voided, so its items can't change." };
  if (message.includes("LINE_NOT_FOUND") || message.includes("LINE_ARCHIVED"))
    return { ok: false, error: "This item changed meanwhile. Refresh the page." };
  if (message.includes("NOT_ALLOWED"))
    return { ok: false, error: "Only owners and managers can change sales." };
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function recordSaleItemPayment(
  saleId: string,
  lineId: string,
  amount: number,
  paidBy: string,
): Promise<ItemResult> {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(saleId) || !uuid.test(lineId) || !Number.isInteger(amount) || amount <= 0)
    return { ok: false, error: "Enter the amount received." };
  if (!(PAYMENT_METHODS as readonly string[]).includes(paidBy))
    return { ok: false, error: "Choose how it was paid." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_record_sale_line_payment", {
    p_line: lineId,
    p_amount: amount,
    p_paid_by: paidBy,
  });
  if (error) return itemError(error.message);
  await after(saleId);
  return { ok: true, message: `${rs(Number(data))} received for this item` };
}

export async function archiveSaleItem(
  saleId: string,
  lineId: string,
  archive: boolean,
): Promise<ItemResult> {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(saleId) || !uuid.test(lineId)) return { ok: false, error: "Item not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_archive_sale_line", {
    p_line: lineId,
    p_archive: archive,
  });
  if (error) return itemError(error.message);
  await after(saleId);
  return { ok: true, message: archive ? "Item archived" : "Item restored" };
}

/** Saves one item; the rest of the sale stays as it is. Only the difference moves stock. */
export async function updateSaleItem(
  saleId: string,
  lineId: string,
  patch: ItemPatch,
): Promise<ItemResult & { fields?: Record<string, string> }> {
  await requireStaff(["owner", "manager"]);
  const parsed = line.safeParse(
    patch.kind === "catalogue"
      ? {
          kind: "catalogue",
          id: lineId,
          variantId: patch.variantId,
          quantity: patch.quantity,
          unitPrice: patch.price,
        }
      : {
          kind: "custom",
          id: lineId,
          name: patch.name,
          size: patch.size,
          unit: patch.unit,
          quantity: patch.quantity,
          unitPrice: patch.price,
          unitCost: patch.cost,
        },
  );
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fields };
  }
  const s = await loadSale(saleId);
  if (!s) return { ok: false, error: "This sale no longer exists." };
  if (s.status === "void") return itemError("SALE_VOID");
  const active = s.lines.filter((l) => !l.archived_at);
  if (!active.some((l) => l.id === lineId)) return itemError("LINE_NOT_FOUND");
  const v = parsed.data;
  const lines = active.map((l) => {
    if (l.id === lineId)
      return v.kind === "catalogue"
        ? {
            id: l.id,
            item_type: "catalogue",
            variant_id: v.variantId,
            quantity: v.quantity,
            unit_price: v.unitPrice,
          }
        : {
            id: l.id,
            item_type: "custom",
            variant_id: null,
            description: v.name,
            size: v.size,
            unit: v.unit,
            quantity: v.quantity,
            unit_price: v.unitPrice,
            unit_cost: v.unitCost,
          };
    // A size deleted since leaves a catalogue item without one: it is kept as a custom item.
    return l.item_type === "catalogue" && l.variant_id
      ? {
          id: l.id,
          item_type: "catalogue",
          variant_id: l.variant_id,
          quantity: l.quantity,
          unit_price: l.unit_price,
        }
      : {
          id: l.id,
          item_type: "custom",
          variant_id: null,
          description: l.description,
          size: l.size ?? "",
          unit: l.unit ?? "",
          quantity: l.quantity,
          unit_price: l.unit_price,
          unit_cost: l.unit_cost,
        };
  });
  const subtotal = lines.reduce((n, l) => n + Math.round(l.quantity * l.unit_price), 0);
  if (s.discount > subtotal) return itemError("DISCOUNT_TOO_HIGH");
  const total = subtotal - s.discount + s.delivery_fee;
  if (s.amount_paid > total) return itemError(`PAID_MORE_THAN_TOTAL:${s.amount_paid}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_sale", {
    p_sale: saleId,
    p: {
      sale_date: s.sale_date,
      channel: s.channel,
      customer_name: s.customer_name ?? "",
      customer_phone: s.customer_phone ?? "",
      city: s.city ?? "",
      reference: s.reference ?? "",
      discount: s.discount,
      delivery_fee: s.delivery_fee,
      amount_paid: s.amount_paid,
      paid_by: s.paid_by ?? "",
      notes: s.notes,
      lines,
    },
  });
  if (error) return itemError(error.message);
  await after(saleId);
  return { ok: true, message: "Item saved" };
}
