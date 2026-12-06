"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const optionalInt = (message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) > 0), message);

const schema = z
  .object({
    id: z.string().uuid().optional(),
    code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(
        z
          .string()
          .regex(
            /^[A-Z0-9][A-Z0-9_-]{2,29}$/,
            "3 to 30 letters or numbers (- and _ allowed), no spaces",
          ),
      ),
    title: z.string().trim().max(80, "Keep it under 80 characters"),
    type: z.enum(["percent", "fixed"]),
    value: z.string().trim().regex(/^\d+$/, "Enter a whole number"),
    minSubtotal: z.string().trim().regex(/^\d*$/, "Enter a whole number"),
    maxDiscount: optionalInt("Enter a whole number above 0"),
    startsOn: z
      .string()
      .trim()
      .refine((v) => v === "" || DATE.test(v), "Pick a date"),
    expiresOn: z
      .string()
      .trim()
      .refine((v) => v === "" || DATE.test(v), "Pick a date"),
    usageLimit: optionalInt("Enter a whole number above 0, or leave empty"),
    perCustomerLimit: optionalInt("Enter a whole number above 0, or leave empty"),
    audience: z.enum(["everyone", "customer"]),
    customerEmail: z.string().trim().toLowerCase().max(160),
    showInAccount: z.boolean(),
    active: z.boolean(),
    appliesTo: z.enum(["all", "include", "exclude"]),
    categoryIds: z.array(z.string().trim().min(1).max(64)).max(100),
    productIds: z.array(z.string().trim().min(1).max(64)).max(500),
    excludeSale: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const value = Number(v.value);
    if (v.type === "percent" && (value < 1 || value > 100))
      ctx.addIssue({ code: "custom", path: ["value"], message: "Between 1 and 100" });
    if (v.type === "fixed" && (value < 1 || value > 1_000_000))
      ctx.addIssue({ code: "custom", path: ["value"], message: "Enter an amount above 0" });
    // A percentage with no cap can give away a fortune on a bulk order.
    if (v.type === "percent" && !v.maxDiscount)
      ctx.addIssue({
        code: "custom",
        path: ["maxDiscount"],
        message: "Required for % vouchers, e.g. 1000",
      });
    if (v.appliesTo !== "all" && v.categoryIds.length + v.productIds.length === 0)
      ctx.addIssue({
        code: "custom",
        path: ["scope"],
        message: "Choose at least one category or product",
      });
    if (v.audience === "customer" && !z.string().email().safeParse(v.customerEmail).success)
      ctx.addIssue({
        code: "custom",
        path: ["customerEmail"],
        message: "Enter the customer's email",
      });
    if (v.startsOn && v.expiresOn && v.startsOn > v.expiresOn)
      ctx.addIssue({ code: "custom", path: ["expiresOn"], message: "Must be after the start" });
  });

export type VoucherInput = z.input<typeof schema>;
export type VoucherResult =
  { ok: true; message: string } | { ok: false; error: string; fields?: Record<string, string> };

// Dates are picked in Pakistan time: a voucher runs from the start of its first day to the end of
// its last day.
const startOf = (date: string) => (date ? `${date}T00:00:00+05:00` : null);
const endOf = (date: string) => (date ? `${date}T23:59:59+05:00` : null);

async function timesUsed(code: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("discount_code", code)
    .neq("fulfilment_status", "cancelled");
  return count ?? 0;
}

export async function saveVoucher(input: VoucherInput): Promise<VoucherResult> {
  await requireStaff(["owner", "manager"]);
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fields };
  }
  const v = parsed.data;
  const supabase = await createClient();
  const categoryIds = v.appliesTo === "all" ? [] : [...new Set(v.categoryIds)];
  const productIds = v.appliesTo === "all" ? [] : [...new Set(v.productIds)];

  // The chosen categories and products must exist (the lists are ids, not foreign keys).
  if (categoryIds.length > 0) {
    const { count } = await supabase
      .from("categories")
      .select("id", { count: "exact", head: true })
      .in("id", categoryIds);
    if (count !== categoryIds.length)
      return { ok: false, error: "A chosen category no longer exists. Please choose again." };
  }
  if (productIds.length > 0) {
    const { count } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .in("id", productIds);
    if (count !== productIds.length)
      return { ok: false, error: "A chosen product no longer exists. Please choose again." };
  }

  if (v.id) {
    // Usage is counted by code, so a used voucher keeps its code.
    const { data: current } = await supabase
      .from("vouchers")
      .select("code")
      .eq("id", v.id)
      .single<{ code: string }>();
    if (!current) return { ok: false, error: "This voucher no longer exists." };
    if (current.code !== v.code && (await timesUsed(current.code)) > 0) {
      return {
        ok: false,
        error:
          "This voucher has been used, so its code can't change. Create a new voucher instead.",
        fields: { code: "Already used on orders" },
      };
    }
  }

  const row = {
    code: v.code,
    title: v.title,
    type: v.type,
    value: Number(v.value),
    min_subtotal: Number(v.minSubtotal || 0),
    max_discount: v.type === "percent" && v.maxDiscount ? Number(v.maxDiscount) : null,
    starts_at: startOf(v.startsOn),
    expires_at: endOf(v.expiresOn),
    usage_limit: v.usageLimit ? Number(v.usageLimit) : null,
    per_customer_limit: v.perCustomerLimit ? Number(v.perCustomerLimit) : null,
    customer_email: v.audience === "customer" ? v.customerEmail : null,
    show_in_account: v.audience === "customer" ? true : v.showInAccount,
    active: v.active,
    applies_to: v.appliesTo,
    scope_category_ids: categoryIds,
    scope_product_ids: productIds,
    exclude_sale_items: v.excludeSale,
  };
  const { error } = v.id
    ? await supabase.from("vouchers").update(row).eq("id", v.id)
    : await supabase.from("vouchers").insert(row);
  if (error) {
    if (error.code === "23505")
      return {
        ok: false,
        error: "Another voucher already uses this code.",
        fields: { code: "Already used" },
      };
    console.error("[vouchers] save failed", error.message);
    return { ok: false, error: "The voucher couldn't be saved. Please try again." };
  }
  revalidatePath("/vouchers");
  return { ok: true, message: v.id ? "Voucher saved" : `${v.code} created` };
}

export async function setVoucherActive(id: string, active: boolean): Promise<VoucherResult> {
  await requireStaff(["owner", "manager"]);
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Voucher not found." };
  const supabase = await createClient();
  const { error } = await supabase.from("vouchers").update({ active }).eq("id", id);
  if (error) return { ok: false, error: "The voucher couldn't be updated." };
  revalidatePath("/vouchers");
  return { ok: true, message: active ? "Voucher turned on" : "Voucher paused" };
}

export async function deleteVoucher(id: string): Promise<VoucherResult> {
  await requireStaff(["owner", "manager"]);
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Voucher not found." };
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("vouchers")
    .select("code")
    .eq("id", id)
    .single<{ code: string }>();
  if (!current) return { ok: false, error: "This voucher no longer exists." };
  if ((await timesUsed(current.code)) > 0)
    return {
      ok: false,
      error: "This voucher has been used on orders, so it can't be deleted. Pause it instead.",
    };
  const { error } = await supabase.from("vouchers").delete().eq("id", id);
  if (error) return { ok: false, error: "The voucher couldn't be deleted." };
  revalidatePath("/vouchers");
  return { ok: true, message: `${current.code} deleted` };
}
