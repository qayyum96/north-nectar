"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { PAYMENT_METHODS } from "@/lib/purchase-items";
import { revalidateStorefront } from "@/lib/revalidate";
import { loadPurchase } from "@/lib/inventory";
import { type ItemPatch, type ItemResult, rs } from "@/lib/item-actions";
import { createClient } from "@/lib/supabase/server";

/** Set for items already saved, so they keep their payments when the purchase is edited. */
const lineId = z.string().uuid().optional();

const unitCost = z.number().int().min(0, "Add a unit cost").max(100_000_000);
const line = z.discriminatedUnion("kind", [
  // A size from the catalogue: adds to its stock.
  z.object({
    kind: z.literal("catalogue"),
    id: lineId,
    variantId: z.string().min(1, "Choose a product and size").max(80),
    quantity: z.number().int("Whole units only").min(1, "Add a quantity").max(10_000_000),
    unitCost,
  }),
  // Anything else: recorded on the purchase only, no stock, no product.
  z
    .object({
      kind: z.literal("custom"),
      id: lineId,
      name: z.string().trim().min(1, "Add the item name").max(160),
      size: z.string().trim().max(60),
      unit: z.string().trim().max(20),
      inventory: z.boolean(),
      quantity: z
        .number()
        .positive("Add a quantity")
        .max(10_000_000)
        .refine((q) => Math.abs(q * 1000 - Math.round(q * 1000)) < 1e-6, "Up to 3 decimals"),
      unitCost,
    })
    .refine((l) => !l.inventory || l.size, {
      message: "Add the size or packaging",
      path: ["size"],
    }),
]);

const schema = z.object({
  supplierId: z.string().uuid("Choose a supplier"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the purchase date"),
  reference: z.string().trim().max(60),
  lines: z.array(line).min(1, "Add at least one item").max(60),
  deliveryCost: z.number().int().min(0).max(10_000_000),
  payment: z.enum(["paid", "partly", "unpaid"]),
  amountPaid: z.number().int().min(0).max(1_000_000_000),
  paidBy: z.enum(PAYMENT_METHODS, "Choose how it was paid"),
  notes: z.string().trim().max(2000),
  bill: z
    .object({ path: z.string().max(300), name: z.string().max(200), size: z.number().int() })
    .nullable(),
});

export type PurchaseInput = z.input<typeof schema>;
export type PurchaseResult =
  | { ok: true; id: string; number: string; message: string }
  | { ok: false; error: string; fields?: Record<string, string> };

async function after() {
  revalidatePath("/purchases");
  revalidatePath("/suppliers");
  revalidatePath("/stock");
  revalidatePath("/movements");
  revalidatePath("/products");
  revalidatePath("/", "layout");
  await revalidateStorefront();
}

type Checked =
  | { ok: true; p: Record<string, unknown>; units: number; custom: number; bill: string | null }
  | Extract<PurchaseResult, { ok: false }>;

/** The form's values checked and turned into what admin_record_purchase and admin_update_purchase take. */
function check(input: PurchaseInput): Checked {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fields };
  }
  const v = parsed.data;
  const total =
    v.lines.reduce((s, l) => s + Math.round(l.quantity * l.unitCost), 0) + v.deliveryCost;
  const paid =
    v.payment === "paid" ? total : v.payment === "unpaid" ? 0 : Math.min(v.amountPaid, total);
  if (v.payment === "partly" && (paid <= 0 || paid >= total)) {
    return {
      ok: false,
      error: "For a part payment, enter an amount between zero and the total.",
      fields: { amountPaid: "Between 0 and the total" },
    };
  }
  return {
    ok: true,
    units: v.lines.filter((l) => l.kind === "catalogue").reduce((s, l) => s + l.quantity, 0),
    custom: v.lines.filter((l) => l.kind === "custom").length,
    bill: v.bill?.path ?? null,
    p: {
      supplier_id: v.supplierId,
      purchase_date: v.date,
      reference: v.reference,
      delivery_cost: v.deliveryCost,
      amount_paid: paid,
      paid_by: paid > 0 ? v.paidBy : "",
      notes: v.notes,
      bill_path: v.bill?.path ?? "",
      bill_name: v.bill?.name ?? "",
      bill_size: v.bill?.size ?? null,
      lines: v.lines.map((l) =>
        l.kind === "catalogue"
          ? {
              id: l.id,
              item_type: "catalogue",
              variant_id: l.variantId,
              quantity: l.quantity,
              unit_cost: l.unitCost,
            }
          : {
              id: l.id,
              item_type: "custom",
              variant_id: null,
              description: l.name,
              size: l.size,
              unit: l.unit,
              add_to_inventory: l.inventory,
              quantity: l.quantity,
              unit_cost: l.unitCost,
            },
      ),
    },
  };
}

/** "Not enough stock of NN-SBB-250: only 3 units can come off" for STOCK_ALREADY_USED. */
function usedStock(message: string, what: string): string | null {
  const m = /STOCK_ALREADY_USED:([^:]+):(\d+)/.exec(message);
  if (!m) return null;
  const n = Number(m[2]);
  return `${what}: some units of ${m[1]} were already sold or are held by open orders. Only ${n} ${n === 1 ? "unit" : "units"} can come off stock now.`;
}

export async function recordPurchase(input: PurchaseInput): Promise<PurchaseResult> {
  await requireStaff(["owner", "manager"]);
  const c = check(input);
  if (!c.ok) return c;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_record_purchase", { p: c.p });
  if (error) {
    if (error.message.includes("NOT_ALLOWED"))
      return { ok: false, error: "Only owners and managers can record purchases." };
    return { ok: false, error: "The purchase couldn't be saved. Please try again." };
  }
  const row = (data as { purchase_id: string; purchase_number: string }[])[0]!;
  await after();
  const { units, custom } = c;
  return {
    ok: true,
    id: row.purchase_id,
    number: row.purchase_number,
    message: [
      `Purchase ${row.purchase_number} saved`,
      units
        ? `${units.toLocaleString("en-US")} ${units === 1 ? "unit" : "units"} added to stock`
        : "",
      custom ? `${custom} custom ${custom === 1 ? "item" : "items"}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}

export async function recordPayment(purchaseId: string, amount: number, paidBy: string) {
  await requireStaff(["owner", "manager"]);
  if (!/^[0-9a-f-]{36}$/i.test(purchaseId) || !Number.isInteger(amount) || amount <= 0) {
    return { ok: false as const, error: "Enter the amount paid." };
  }
  if (!(PAYMENT_METHODS as readonly string[]).includes(paidBy)) {
    return { ok: false as const, error: "Choose how it was paid." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_record_purchase_payment", {
    p_purchase: purchaseId,
    p_amount: amount,
    p_paid_by: paidBy,
  });
  if (error)
    return { ok: false as const, error: "The payment couldn't be saved. Please try again." };
  revalidatePath("/purchases");
  revalidatePath(`/purchases/${purchaseId}`);
  revalidatePath("/suppliers");
  return { ok: true as const, message: "Payment recorded" };
}

const uuid = /^[0-9a-f-]{36}$/i;

/** Removes a bill file nobody uses any more. Failures only leave an unused file behind. */
async function removeBill(supabase: Awaited<ReturnType<typeof createClient>>, path: string) {
  const { error } = await supabase.storage.from("bills").remove([path]);
  if (error) console.warn("[admin] bill file not removed:", error.message);
}

/**
 * Saves changes to a purchase. Only the difference in units moves stock, and it is refused when
 * units it added were already sold. Owners and managers only.
 */
export async function updatePurchase(
  purchaseId: string,
  input: PurchaseInput,
): Promise<PurchaseResult> {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(purchaseId)) return { ok: false, error: "Purchase not found." };
  const c = check(input);
  if (!c.ok) return c;
  const supabase = await createClient();
  const { data: before } = await supabase
    .from("purchases")
    .select("bill_path")
    .eq("id", purchaseId)
    .maybeSingle<{ bill_path: string | null }>();
  const { data, error } = await supabase.rpc("admin_update_purchase", {
    p_purchase: purchaseId,
    p: c.p,
  });
  if (error) {
    const used = usedStock(error.message, "This change can't be saved");
    if (used) return { ok: false, error: used };
    if (error.message.includes("NOT_ALLOWED"))
      return { ok: false, error: "Only owners and managers can edit purchases." };
    if (error.message.includes("PURCHASE_NOT_FOUND"))
      return { ok: false, error: "This purchase no longer exists. It may have been deleted." };
    return { ok: false, error: "The purchase couldn't be saved. Please try again." };
  }
  if (before?.bill_path && before.bill_path !== c.bill)
    await removeBill(supabase, before.bill_path);
  revalidatePath(`/purchases/${purchaseId}`);
  await after();
  return {
    ok: true,
    id: purchaseId,
    number: String(data),
    message: `Purchase ${String(data)} saved`,
  };
}

/** Deletes a purchase for good: its units come off stock again, and its bill file is removed. */
export async function deletePurchase(purchaseId: string) {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(purchaseId)) return { ok: false as const, error: "Purchase not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_delete_purchase", {
    p_purchase: purchaseId,
  });
  if (error) {
    const used = usedStock(error.message, "This purchase can't be deleted");
    if (used) return { ok: false as const, error: used };
    if (error.message.includes("NOT_ALLOWED"))
      return { ok: false as const, error: "Only owners and managers can delete purchases." };
    if (error.message.includes("PURCHASE_NOT_FOUND"))
      return { ok: false as const, error: "This purchase was already deleted." };
    return { ok: false as const, error: "The purchase couldn't be deleted. Please try again." };
  }
  if (typeof data === "string" && data) await removeBill(supabase, data);
  await after();
  return { ok: true as const, message: "Purchase deleted" };
}

/* ----------------------------------------------------------------------------------------------
 * One item of a purchase: payment, edit, archive
 * -------------------------------------------------------------------------------------------- */

function itemError(message: string): ItemResult {
  const used = usedStock(message, "This can't be done");
  if (used) return { ok: false, error: used };
  const paid = /PAID_MORE_THAN_TOTAL:(\d+)/.exec(message);
  if (paid)
    return {
      ok: false,
      error: `${rs(Number(paid[1]))} has already been paid, more than the purchase would total. Edit the payment on the purchase first.`,
    };
  if (message.includes("LAST_ITEM"))
    return { ok: false, error: "This is the only item left. Delete the purchase instead." };
  if (message.includes("NOTHING_DUE")) return { ok: false, error: "Nothing is left to pay." };
  if (message.includes("LINE_NOT_FOUND") || message.includes("LINE_ARCHIVED"))
    return { ok: false, error: "This item changed meanwhile. Refresh the page." };
  if (message.includes("NOT_ALLOWED"))
    return { ok: false, error: "Only owners and managers can change purchases." };
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function recordPurchaseItemPayment(
  purchaseId: string,
  lineId: string,
  amount: number,
  paidBy: string,
): Promise<ItemResult> {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(purchaseId) || !uuid.test(lineId) || !Number.isInteger(amount) || amount <= 0)
    return { ok: false, error: "Enter the amount paid." };
  if (!(PAYMENT_METHODS as readonly string[]).includes(paidBy))
    return { ok: false, error: "Choose how it was paid." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_record_purchase_line_payment", {
    p_line: lineId,
    p_amount: amount,
    p_paid_by: paidBy,
  });
  if (error) return itemError(error.message);
  revalidatePath(`/purchases/${purchaseId}`);
  revalidatePath("/purchases");
  revalidatePath("/suppliers");
  return { ok: true, message: `${rs(Number(data))} paid for this item` };
}

export async function archivePurchaseItem(
  purchaseId: string,
  lineId: string,
  archive: boolean,
): Promise<ItemResult> {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(purchaseId) || !uuid.test(lineId)) return { ok: false, error: "Item not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_archive_purchase_line", {
    p_line: lineId,
    p_archive: archive,
  });
  if (error) return itemError(error.message);
  revalidatePath(`/purchases/${purchaseId}`);
  await after();
  return { ok: true, message: archive ? "Item archived" : "Item restored" };
}

/** Saves one item; the rest of the purchase stays as it is. Only the difference moves stock. */
export async function updatePurchaseItem(
  purchaseId: string,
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
          unitCost: patch.price,
        }
      : {
          kind: "custom",
          id: lineId,
          name: patch.name,
          size: patch.size,
          unit: patch.unit,
          inventory: patch.inventory,
          quantity: patch.quantity,
          unitCost: patch.price,
        },
  );
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fields };
  }
  const p = await loadPurchase(purchaseId);
  if (!p) return { ok: false, error: "This purchase no longer exists." };
  const active = p.lines.filter((l) => !l.archived_at);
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
            unit_cost: v.unitCost,
            detail: l.detail ?? "",
          }
        : {
            id: l.id,
            item_type: "custom",
            variant_id: null,
            description: v.name,
            size: v.size,
            unit: v.unit,
            add_to_inventory: v.inventory,
            quantity: v.quantity,
            unit_cost: v.unitCost,
            detail: l.detail ?? "",
          };
    return l.item_type === "catalogue" && l.variant_id
      ? {
          id: l.id,
          item_type: "catalogue",
          variant_id: l.variant_id,
          quantity: l.quantity,
          unit_cost: l.unit_cost,
          detail: l.detail ?? "",
        }
      : {
          id: l.id,
          item_type: "custom",
          variant_id: null,
          description: l.description,
          size: l.size ?? "",
          unit: l.unit ?? "",
          add_to_inventory: l.item_type === "catalogue" ? true : l.add_to_inventory,
          quantity: l.quantity,
          unit_cost: l.unit_cost,
          detail: l.detail ?? "",
        };
  });
  const total =
    lines.reduce((n, l) => n + Math.round(l.quantity * l.unit_cost), 0) + p.delivery_cost;
  if (p.amount_paid > total) return itemError(`PAID_MORE_THAN_TOTAL:${p.amount_paid}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_purchase", {
    p_purchase: purchaseId,
    p: {
      supplier_id: p.supplier_id ?? "",
      purchase_date: p.purchase_date,
      reference: p.reference ?? "",
      delivery_cost: p.delivery_cost,
      amount_paid: p.amount_paid,
      paid_by: p.paid_by ?? "",
      notes: p.notes,
      bill_path: p.bill_path ?? "",
      bill_name: p.bill_name ?? "",
      bill_size: p.bill_size,
      lines,
    },
  });
  if (error) return itemError(error.message);
  revalidatePath(`/purchases/${purchaseId}`);
  await after();
  return { ok: true, message: "Item saved" };
}

/* ----------------------------------------------------------------------------------------------
 * Charges on a purchase (cargo, carton, delivery…), edited or deleted from the Expenses page
 * -------------------------------------------------------------------------------------------- */

type SavedPurchase = NonNullable<Awaited<ReturnType<typeof loadPurchase>>>;

/** A saved item as admin_update_purchase takes it back (same id: keeps its payments). */
type PayloadLine = { quantity: number; unit_cost: number } & Record<string, unknown>;
function payloadLine(l: SavedPurchase["lines"][number]): PayloadLine {
  return l.item_type === "catalogue" && l.variant_id
    ? {
        id: l.id,
        item_type: "catalogue",
        variant_id: l.variant_id,
        quantity: l.quantity,
        unit_cost: l.unit_cost,
        detail: l.detail ?? "",
      }
    : {
        id: l.id,
        item_type: "custom",
        variant_id: null,
        description: l.description,
        size: l.size ?? "",
        unit: l.unit ?? "",
        add_to_inventory: l.item_type === "catalogue" ? true : l.add_to_inventory,
        quantity: l.quantity,
        unit_cost: l.unit_cost,
        detail: l.detail ?? "",
      };
}

/** Saves the purchase with these items and delivery; everything else stays as it is. */
async function resave(
  p: SavedPurchase,
  lines: PayloadLine[],
  deliveryCost: number,
): Promise<ItemResult> {
  if (!lines.length) return itemError("LAST_ITEM");
  const total = lines.reduce((n, l) => n + Math.round(l.quantity * l.unit_cost), 0) + deliveryCost;
  if (p.amount_paid > total) return itemError(`PAID_MORE_THAN_TOTAL:${p.amount_paid}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_purchase", {
    p_purchase: p.id,
    p: {
      supplier_id: p.supplier_id ?? "",
      purchase_date: p.purchase_date,
      reference: p.reference ?? "",
      delivery_cost: deliveryCost,
      amount_paid: p.amount_paid,
      paid_by: p.paid_by ?? "",
      notes: p.notes,
      bill_path: p.bill_path ?? "",
      bill_name: p.bill_name ?? "",
      bill_size: p.bill_size,
      lines,
    },
  });
  if (error) return itemError(error.message);
  revalidatePath(`/purchases/${p.id}`);
  revalidatePath("/expenses");
  revalidatePath("/reports");
  await after();
  return { ok: true, message: "Saved" };
}

/**
 * `lineId`: a charge item on the purchase, or null for its "Delivery to warehouse". `change`:
 * the new name and amount, or null to remove it. The purchase's total changes with it.
 */
async function changeCharge(
  purchaseId: string,
  lineId: string | null,
  change: { description: string; amount: number } | null,
): Promise<ItemResult> {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(purchaseId) || (lineId !== null && !uuid.test(lineId)))
    return { ok: false, error: "Charge not found." };
  const p = await loadPurchase(purchaseId);
  if (!p) return { ok: false, error: "This purchase no longer exists." };
  const active = p.lines.filter((l) => !l.archived_at);
  if (lineId === null) return resave(p, active.map(payloadLine), change ? change.amount : 0);
  const line = active.find((l) => l.id === lineId);
  if (!line || line.item_type !== "custom" || line.add_to_inventory)
    return itemError("LINE_NOT_FOUND");
  const lines = active
    .filter((l) => change || l.id !== lineId)
    .map((l) =>
      l.id === lineId && change
        ? {
            ...payloadLine(l),
            description: change.description,
            // One charge of the new amount (a cargo bill is one amount, not units).
            quantity: 1,
            unit: l.unit ?? "",
            unit_cost: change.amount,
          }
        : payloadLine(l),
    );
  return resave(p, lines, p.delivery_cost);
}

export async function updatePurchaseCharge(
  purchaseId: string,
  lineId: string | null,
  description: string,
  amount: number,
): Promise<ItemResult> {
  const name = description.trim();
  if (lineId !== null && (!name || name.length > 160))
    return { ok: false, error: "Add what the charge was for." };
  if (!Number.isInteger(amount) || amount < 1 || amount > 100_000_000)
    return { ok: false, error: "Add the amount in whole rupees." };
  const r = await changeCharge(purchaseId, lineId, { description: name, amount });
  return r.ok ? { ok: true, message: "Expense saved" } : r;
}

export async function deletePurchaseCharge(
  purchaseId: string,
  lineId: string | null,
): Promise<ItemResult> {
  const r = await changeCharge(purchaseId, lineId, null);
  if (!r.ok && /only item left/.test(r.error))
    return {
      ok: false,
      error: "This is the only item on the purchase. Delete the purchase from its page instead.",
    };
  return r.ok ? { ok: true, message: "Expense deleted" } : r;
}
