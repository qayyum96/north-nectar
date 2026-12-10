"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { loadProduct } from "@/lib/catalogue";
import { slugify } from "@/lib/catalogue-shared";
import { fetchAll } from "@/lib/fetch-all";
import type { ImportContext } from "@/lib/import-kinds";
import { PURCHASE_CATEGORY } from "@/lib/expense-categories";
import { loadStock } from "@/lib/inventory";
import { PAYMENT_METHODS } from "@/lib/purchase-items";
import { revalidateStorefront } from "@/lib/revalidate";
import { SALE_CHANNELS } from "@/lib/sale-channels";
import { createClient } from "@/lib/supabase/server";

/** Sizes, categories, recorded bills and recorded sales the wizard checks rows against. */
export async function importContext(): Promise<ImportContext> {
  await requireStaff(["owner", "manager"]);
  const supabase = await createClient();
  const [stock, cats, bills, sales, expenses, orders] = await Promise.all([
    loadStock(supabase),
    supabase.from("categories").select("name").order("name"),
    fetchAll<{
      id: string;
      number: string;
      reference: string | null;
      supplier: { name: string } | null;
    }>((a, b) =>
      supabase
        .from("purchases")
        .select("id, number, reference, supplier:suppliers(name)")
        .order("id")
        .range(a, b),
    ).catch(() => []),
    fetchAll<{
      id: string;
      number: string;
      channel: string;
      reference: string | null;
      status: string;
    }>((a, b) =>
      supabase
        .from("sales")
        .select("id, number, channel, reference, status")
        .order("id")
        .range(a, b),
    ).catch(() => []),
    fetchAll<{
      number: string;
      expense_date: string;
      category: string;
      amount: number;
      description: string | null;
    }>((a, b) =>
      supabase
        .from("expenses")
        .select("number, expense_date, category, amount, description")
        .order("id")
        .range(a, b),
    ).catch(() => []),
    fetchAll<{ id: string; number: string }>((a, b) =>
      supabase.from("orders").select("id, number").order("id").range(a, b),
    ).catch(() => []),
  ]);
  return {
    sizes: stock.map((r) => ({
      id: r.id,
      sku: r.sku,
      product: r.product,
      short: r.productShort,
      label: r.label,
      available: r.available,
    })),
    categories: ((cats.data ?? []) as { name: string }[]).map((c) => c.name),
    purchases: bills.map((p) => ({
      number: p.number,
      reference: p.reference,
      supplier: p.supplier?.name ?? "",
    })),
    sales: sales
      .filter((s) => s.status === "completed")
      .map((s) => ({ number: s.number, channel: s.channel, reference: s.reference })),
    expenses: expenses.map((e) => ({
      number: e.number,
      date: e.expense_date,
      category: e.category,
      amount: e.amount,
      description: e.description ?? "",
    })),
    links: [
      ...bills.map((p) => ({ type: "purchase" as const, id: p.id, number: p.number })),
      ...sales.map((s) => ({ type: "sale" as const, id: s.id, number: s.number })),
      ...orders.map((o) => ({ type: "order" as const, id: o.id, number: o.number })),
    ],
    today: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date()),
  };
}

const purchaseRow = z
  .object({
    row: z.number(),
    group: z.string().max(400),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    supplier: z.string().trim().min(1).max(80),
    reference: z.string().max(60),
    notes: z.string().max(500),
    itemType: z.enum(["catalogue", "custom"]),
    variantId: z.string().min(1).max(80).nullable(),
    name: z.string().trim().max(160),
    size: z.string().trim().max(60),
    unit: z.string().trim().max(20),
    inventory: z.boolean(),
    quantity: z
      .number()
      .positive()
      .max(10_000_000)
      .refine((q) => Math.abs(q * 1000 - Math.round(q * 1000)) < 1e-6),
    unitCost: z.number().int().min(0).max(100_000_000),
    amountPaid: z.number().int().min(0),
    method: z.union([z.enum(PAYMENT_METHODS), z.literal("")]),
  })
  .refine((r) =>
    r.itemType === "catalogue"
      ? r.variantId !== null && Number.isInteger(r.quantity)
      : r.variantId === null && r.name.length > 0 && (!r.inventory || r.size.length > 0),
  );
const money = z.number().int().min(0).max(1_000_000_000);
const saleRow = z
  .object({
    row: z.number(),
    group: z.string().max(600),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    channel: z.enum(SALE_CHANNELS),
    customer: z.string().max(120),
    phone: z.string().max(30),
    city: z.string().max(80),
    reference: z.string().max(60),
    notes: z.string().max(500),
    itemType: z.enum(["catalogue", "custom"]),
    variantId: z.string().min(1).max(80).nullable(),
    name: z.string().trim().max(160),
    size: z.string().trim().max(60),
    unit: z.string().trim().max(20),
    unitCost: money.nullable(),
    quantity: z
      .number()
      .positive()
      .max(1_000_000)
      .refine((q) => Math.abs(q * 1000 - Math.round(q * 1000)) < 1e-6),
    unitPrice: money,
    discount: money,
    delivery: money,
    amountPaid: money,
    method: z.union([z.enum(PAYMENT_METHODS), z.literal("")]),
  })
  .refine((r) =>
    r.itemType === "catalogue"
      ? r.variantId !== null && Number.isInteger(r.quantity)
      : r.variantId === null && r.name.length > 0,
  );
const expenseRow = z.object({
  row: z.number(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200),
  amount: z.number().int().min(1).max(1_000_000_000),
  method: z.enum(PAYMENT_METHODS),
  paidTo: z.string().trim().max(120),
  paidBy: z.string().trim().max(120),
  notes: z.string().trim().max(2000),
  link: z.object({ type: z.enum(["purchase", "sale", "order"]), id: z.string().uuid() }).nullable(),
});
const movementRow = z.object({
  row: z.number(),
  variantId: z.string().min(1),
  mode: z.enum(["add", "remove", "set"]),
  quantity: z.number().int().min(0),
  reason: z.string().max(40),
  note: z.string().max(500),
});
const productRow = z.object({
  row: z.number(),
  name: z.string().min(1).max(160),
  size: z.string().min(1).max(40),
  sku: z.string().min(1).max(60),
  price: z.number().int().positive(),
  compare: z.number().int().nullable(),
  stock: z.number().int().min(0),
  category: z.string().max(80),
  tagline: z.string().max(200),
  description: z.string().max(4000),
  status: z.enum(["active", "draft"]),
});

const input = z.object({
  kind: z.enum(["products", "purchases", "movements", "sales", "expenses"]),
  /** Sales: take catalogue items off stock (false for past sales already counted). */
  reduceStock: z.boolean().optional(),
  fileName: z.string().min(1).max(200),
  fileSize: z.number().int().min(0),
  totalRows: z.number().int().min(0),
  errors: z.array(z.object({ row: z.number(), message: z.string().max(300) })).max(5000),
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(5000),
});

export type ImportInput = z.input<typeof input>;
export type ImportResult = { ok: true; id: string; message: string } | { ok: false; error: string };

export async function runImport(raw: ImportInput): Promise<ImportResult> {
  const staff = await requireStaff(["owner", "manager"]);
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "The file couldn't be read. Please try again." };
  const v = parsed.data;
  const supabase = await createClient();
  const errors = [...v.errors];

  const { data: imp, error: impErr } = await supabase
    .from("imports")
    .insert({
      kind: v.kind,
      file_name: v.fileName,
      file_size: v.fileSize,
      total_rows: v.totalRows,
      imported_rows: 0,
      status: "completed",
      errors,
      actor_id: staff.userId,
      actor_name: staff.name.split(" ")[0],
    })
    .select("id")
    .single<{ id: string }>();
  if (impErr || !imp) return { ok: false, error: "The import couldn't start. Please try again." };

  let imported = 0;
  let summary = "";
  try {
    if (v.kind === "purchases") {
      const rows = z.array(purchaseRow).parse(v.rows);
      // Suppliers by name (created when new, then reused by later purchases and imports).
      const { data: existing } = await supabase.from("suppliers").select("id, name");
      const byName = new Map(
        ((existing ?? []) as { id: string; name: string }[]).map((s) => [
          s.name.trim().toLowerCase(),
          s.id,
        ]),
      );
      for (const name of new Set(rows.map((r) => r.supplier))) {
        if (byName.has(name.toLowerCase())) continue;
        const { data } = await supabase
          .from("suppliers")
          .insert({ name })
          .select("id")
          .single<{ id: string }>();
        if (data) byName.set(name.toLowerCase(), data.id);
      }
      // Bills already recorded (checked again here: the file may have been imported meanwhile).
      const { data: bills } = await supabase
        .from("purchases")
        .select("number, supplier_id, reference")
        .not("reference", "is", null);
      const recorded = new Map(
        ((bills ?? []) as { number: string; supplier_id: string | null; reference: string }[]).map(
          (b) => [`${b.supplier_id}|${b.reference.toLowerCase()}`, b.number],
        ),
      );
      // One purchase per group (purchase no., date, supplier and bill).
      const groups = new Map<string, typeof rows>();
      for (const r of rows) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
      let purchases = 0;
      let units = 0;
      let custom = 0;
      for (const g of groups.values()) {
        const first = g[0]!;
        const supplierId = byName.get(first.supplier.toLowerCase());
        const fail = (message: string) => g.forEach((r) => errors.push({ row: r.row, message }));
        if (!supplierId) {
          fail("The supplier couldn't be saved");
          continue;
        }
        const already = first.reference
          ? recorded.get(`${supplierId}|${first.reference.toLowerCase()}`)
          : undefined;
        if (already) {
          fail(`Bill ${first.reference} is already recorded as ${already}`);
          continue;
        }
        const { data: saved, error } = await supabase.rpc("admin_record_purchase", {
          p: {
            supplier_id: supplierId,
            purchase_date: first.date,
            reference: first.reference,
            amount_paid: first.amountPaid,
            paid_by: first.amountPaid > 0 ? first.method : "",
            notes: [...new Set(g.map((r) => r.notes).filter(Boolean))].join("; "),
            import_id: imp.id,
            lines: g.map((r) =>
              r.itemType === "catalogue"
                ? {
                    item_type: "catalogue",
                    variant_id: r.variantId,
                    quantity: r.quantity,
                    unit_cost: r.unitCost,
                  }
                : {
                    item_type: "custom",
                    variant_id: null,
                    description: r.name,
                    size: r.size,
                    unit: r.unit,
                    add_to_inventory: r.inventory,
                    quantity: r.quantity,
                    unit_cost: r.unitCost,
                  },
            ),
          },
        });
        if (error) {
          console.error("[import] purchase", error.message);
          fail("Couldn't be saved");
        } else {
          purchases++;
          imported += g.length;
          units += g.filter((r) => r.itemType === "catalogue").reduce((s, r) => s + r.quantity, 0);
          custom += g.filter((r) => r.itemType === "custom").length;
          if (first.reference)
            recorded.set(
              `${supplierId}|${first.reference.toLowerCase()}`,
              (saved as { purchase_number: string }[] | null)?.[0]?.purchase_number ??
                "a purchase in this file",
            );
        }
      }
      summary =
        `${purchases} ${purchases === 1 ? "purchase" : "purchases"} · ${units.toLocaleString("en-US")} units added` +
        (custom ? ` · ${custom} custom ${custom === 1 ? "item" : "items"}` : "");
    } else if (v.kind === "sales") {
      const rows = z.array(saleRow).parse(v.rows);
      // Receipts already recorded (checked again here: the file may have been imported meanwhile).
      const { data: done } = await supabase
        .from("sales")
        .select("number, channel, reference")
        .eq("status", "completed")
        .not("reference", "is", null);
      const recorded = new Map(
        ((done ?? []) as { number: string; channel: string; reference: string }[]).map((s) => [
          `${s.channel}|${s.reference.toLowerCase()}`,
          s.number,
        ]),
      );
      const groups = new Map<string, typeof rows>();
      for (const r of rows) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
      let sales = 0;
      let units = 0;
      for (const g of groups.values()) {
        const first = g[0]!;
        const fail = (message: string) => g.forEach((r) => errors.push({ row: r.row, message }));
        const key = first.reference ? `${first.channel}|${first.reference.toLowerCase()}` : "";
        if (key && recorded.has(key)) {
          fail(`Receipt ${first.reference} is already recorded as ${recorded.get(key)}`);
          continue;
        }
        const { data: saved, error } = await supabase.rpc("admin_record_sale", {
          p: {
            sale_date: first.date,
            channel: first.channel,
            customer_name: first.customer,
            customer_phone: first.phone,
            city: first.city,
            reference: first.reference,
            discount: first.discount,
            delivery_fee: first.delivery,
            amount_paid: first.amountPaid,
            paid_by: first.amountPaid > 0 ? first.method : "",
            notes: [...new Set(g.map((r) => r.notes).filter(Boolean))].join("; "),
            import_id: imp.id,
            reduce_stock: v.reduceStock ?? true,
            lines: g.map((r) =>
              r.itemType === "catalogue"
                ? {
                    item_type: "catalogue",
                    variant_id: r.variantId,
                    quantity: r.quantity,
                    unit_price: r.unitPrice,
                  }
                : {
                    item_type: "custom",
                    variant_id: null,
                    description: r.name,
                    size: r.size,
                    unit: r.unit,
                    quantity: r.quantity,
                    unit_price: r.unitPrice,
                    unit_cost: r.unitCost,
                  },
            ),
          },
        });
        if (error) {
          const stock = /NOT_ENOUGH_STOCK:([^:]+):(\d+)/.exec(error.message);
          if (!stock) console.error("[import] sale", error.message);
          fail(
            stock
              ? `Not enough stock of ${stock[1]} (only ${stock[2]} available)`
              : error.message.includes("DISCOUNT_TOO_HIGH")
                ? "Discount is more than the items total"
                : "Couldn't be saved",
          );
        } else {
          sales++;
          imported += g.length;
          units += g.filter((r) => r.itemType === "catalogue").reduce((s, r) => s + r.quantity, 0);
          if (key)
            recorded.set(
              key,
              (saved as { sale_number: string }[] | null)?.[0]?.sale_number ??
                "a sale in this file",
            );
        }
      }
      summary =
        `${sales} ${sales === 1 ? "sale" : "sales"} · ${units.toLocaleString("en-US")} units ` +
        (v.reduceStock === false ? "recorded, stock unchanged" : "taken off stock");
    } else if (v.kind === "expenses") {
      const rows = z.array(expenseRow).parse(v.rows);
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(
        new Date(),
      );
      const fine: typeof rows = [];
      for (const r of rows) {
        if (r.date > today) errors.push({ row: r.row, message: "Date is in the future" });
        else if (r.category.toLowerCase() === PURCHASE_CATEGORY.toLowerCase())
          errors.push({ row: r.row, message: "Charges on purchases are recorded on the purchase" });
        else fine.push(r);
      }
      const record = (r: (typeof rows)[number]) => ({
        expense_date: r.date,
        category: r.category,
        description: r.description,
        amount: r.amount,
        paid_from: r.method,
        paid_to: r.paidTo,
        paid_by: r.paidBy,
        notes: r.notes,
        related_purchase_id: r.link?.type === "purchase" ? r.link.id : null,
        related_sale_id: r.link?.type === "sale" ? r.link.id : null,
        related_order_id: r.link?.type === "order" ? r.link.id : null,
        import_id: imp.id,
      });
      // In date order, so the EX numbers follow the dates. 200 at a time; a batch that fails is
      // retried row by row so only the bad rows are left out.
      fine.sort((a, b) => a.date.localeCompare(b.date) || a.row - b.row);
      let total = 0;
      for (let i = 0; i < fine.length; i += 200) {
        const batch = fine.slice(i, i + 200);
        const { error } = await supabase.from("expenses").insert(batch.map(record));
        if (!error) {
          imported += batch.length;
          total += batch.reduce((t, r) => t + r.amount, 0);
          continue;
        }
        for (const r of batch) {
          const { error: one } = await supabase.from("expenses").insert(record(r));
          if (one)
            errors.push({
              row: r.row,
              message:
                one.code === "23503"
                  ? "The purchase, sale or order it's related to no longer exists"
                  : "Couldn't be saved",
            });
          else {
            imported++;
            total += r.amount;
          }
        }
      }
      summary = `${imported} ${imported === 1 ? "expense" : "expenses"} worth Rs ${total.toLocaleString("en-US")}`;
    } else if (v.kind === "movements") {
      const rows = z.array(movementRow).parse(v.rows);
      for (const r of rows) {
        const { error } = await supabase.rpc("admin_adjust_stock", {
          p_variant: r.variantId,
          p_mode: r.mode,
          p_quantity: r.quantity,
          p_reason: r.reason,
          p_note: r.note,
          p_reorder_at: null,
          p_unit_cost: null,
          p_import: imp.id,
        });
        if (error) {
          const reserved = /BELOW_RESERVED:(\d+)/.exec(error.message);
          errors.push({
            row: r.row,
            message: reserved
              ? `Stock can't go below ${reserved[1]} (held by open orders)`
              : error.message.includes("NOT_ENOUGH_STOCK")
                ? "Removes more than is on hand"
                : "Couldn't be saved",
          });
        } else imported++;
      }
      summary = `${imported} stock changes`;
    } else {
      const rows = z.array(productRow).parse(v.rows);
      const [{ data: cats }, { data: prods }, { data: skus }] = await Promise.all([
        supabase.from("categories").select("id, name"),
        supabase.from("products").select("id, name, slug"),
        supabase.from("product_variants").select("id, sku, product_id"),
      ]);
      const catByName = new Map(
        ((cats ?? []) as { id: string; name: string }[]).map((c) => [c.name.toLowerCase(), c.id]),
      );
      const firstCat = ((cats ?? []) as { id: string }[])[0]?.id;
      const prodByName = new Map(
        ((prods ?? []) as { id: string; name: string }[]).map((p) => [p.name.toLowerCase(), p.id]),
      );
      const slugs = new Set(((prods ?? []) as { slug: string }[]).map((p) => p.slug));
      const skuOwner = new Map(
        ((skus ?? []) as { sku: string; product_id: string }[]).map((s) => [
          s.sku.toUpperCase(),
          s.product_id,
        ]),
      );
      const groups = new Map<string, typeof rows>();
      for (const r of rows)
        groups.set(r.name.toLowerCase(), [...(groups.get(r.name.toLowerCase()) ?? []), r]);
      let created = 0;
      let updated = 0;
      for (const [key, g] of groups) {
        const first = g[0]!;
        const existingId = prodByName.get(key) ?? g.map((r) => skuOwner.get(r.sku)).find(Boolean);
        const existing = existingId ? await loadProduct(existingId) : null;
        const fail = (message: string) => g.forEach((r) => errors.push({ row: r.row, message }));
        if (g.some((r) => skuOwner.has(r.sku) && skuOwner.get(r.sku) !== existingId)) {
          fail("SKU belongs to a different product");
          continue;
        }
        const categoryId =
          catByName.get(first.category.toLowerCase()) ?? existing?.category_id ?? firstCat;
        if (!categoryId) {
          fail("Create a category first");
          continue;
        }
        let payload: Record<string, unknown>;
        if (existing) {
          const variants = existing.variants.map((ev) => {
            const r = g.find((x) => x.sku === ev.sku.toUpperCase());
            // Prices only: stock is left as it is in the database right now.
            return {
              ...ev,
              expected_stock: ev.stock,
              ...(r ? { price: r.price, compare_at_price: r.compare } : {}),
            };
          });
          for (const r of g) {
            if (!existing.variants.some((ev) => ev.sku.toUpperCase() === r.sku)) {
              variants.push({
                id: null as unknown as string,
                label: r.size,
                sku: r.sku,
                price: r.price,
                compare_at_price: r.compare,
                stock: r.stock,
              } as never);
            }
          }
          payload = { ...existing, variants };
          updated++;
        } else {
          let slug = slugify(first.name) || `product-${Date.now()}`;
          for (let n = 2; slugs.has(slug); n++) slug = `${slugify(first.name)}-${n}`;
          slugs.add(slug);
          payload = {
            slug,
            status: g.some((r) => r.status === "active") ? "active" : "draft",
            name: first.name,
            tagline: g.find((r) => r.tagline)?.tagline ?? "",
            description: (g.find((r) => r.description)?.description ?? "")
              .split(/\n\s*\n/)
              .filter(Boolean),
            category_id: categoryId,
            images: [],
            variants: g.map((r, i) => ({
              label: r.size,
              sku: r.sku,
              price: r.price,
              compare_at_price: r.compare,
              stock: r.stock,
              is_default: i === 0,
            })),
          };
          created++;
        }
        const { error } = await supabase.rpc("admin_save_product", { p: payload });
        if (error) {
          fail(
            error.message.includes("SKU_TAKEN")
              ? "SKU already used by another product"
              : "Couldn't be saved",
          );
          if (existing) updated--;
          else created--;
        } else imported += g.length;
      }
      summary = `${created} new products, ${updated} updated`;
    }
  } catch (e) {
    console.error("[import]", e);
    await supabase
      .from("imports")
      .update({
        status: "failed",
        imported_rows: imported,
        errors,
        summary: "The import stopped unexpectedly",
      })
      .eq("id", imp.id);
    return { ok: false, error: "The import stopped part way. Check Import history." };
  }

  await supabase
    .from("imports")
    .update({
      imported_rows: imported,
      status: imported === 0 ? "failed" : errors.length ? "completed_with_errors" : "completed",
      errors,
      summary,
    })
    .eq("id", imp.id);
  for (const p of [
    "/imports",
    "/stock",
    "/movements",
    "/purchases",
    "/suppliers",
    "/products",
    "/sales",
    "/expenses",
    "/reports",
  ])
    revalidatePath(p);
  revalidatePath("/", "layout");
  await revalidateStorefront();
  return imported === 0
    ? { ok: false, error: "Nothing could be imported. See Import history for the reasons." }
    : { ok: true, id: imp.id, message: `Imported ${imported} of ${v.totalRows} rows · ${summary}` };
}

export async function undoImport(id: string): Promise<ImportResult> {
  await requireStaff(["owner", "manager"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_undo_import", { p_import: id });
  if (error) {
    if (error.message.includes("STOCK_ALREADY_USED"))
      return {
        ok: false,
        error: "Some of these units were already sold or adjusted, so the import can't be undone.",
      };
    if (error.message.includes("CANNOT_UNDO_PRODUCTS"))
      return { ok: false, error: "Product imports can't be undone; edit the products instead." };
    return { ok: false, error: "The import couldn't be undone." };
  }
  for (const p of [
    "/imports",
    "/stock",
    "/movements",
    "/purchases",
    "/suppliers",
    "/products",
    "/sales",
    "/expenses",
    "/reports",
  ])
    revalidatePath(p);
  await revalidateStorefront();
  return { ok: true, id, message: "Import undone" };
}
