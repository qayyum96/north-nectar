"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { PURCHASE_CATEGORY } from "@/lib/expense-categories";
import { PAYMENT_METHODS } from "@/lib/purchase-items";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f-]{36}$/i;

const schema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"),
  category: z.string().trim().min(1, "Choose a category").max(60, "Up to 60 characters"),
  description: z.string().trim().max(200, "Up to 200 characters"),
  amount: z.number().int("Whole rupees only").min(1, "Add the amount").max(1_000_000_000),
  paidFrom: z.enum(PAYMENT_METHODS, "Choose how it was paid"),
  paidTo: z.string().trim().max(120),
  paidBy: z.string().trim().max(120),
  notes: z.string().trim().max(2000),
  receipt: z
    .object({
      path: z
        .string()
        .regex(/^expenses\//)
        .max(300),
      name: z.string().max(200),
      size: z.number().int(),
    })
    .nullable(),
  // The purchase, other sale or website order it was for, if any.
  link: z.object({ type: z.enum(["purchase", "sale", "order"]), id: z.string().uuid() }).nullable(),
});

export type ExpenseInput = z.input<typeof schema>;
export type ExpenseResult =
  | { ok: true; id: string; number: string; message: string }
  | { ok: false; error: string; fields?: Record<string, string> };

function after(id?: string) {
  revalidatePath("/expenses");
  // Purchase, sale and order pages list their related expenses.
  revalidatePath("/purchases", "layout");
  revalidatePath("/sales", "layout");
  revalidatePath("/orders", "layout");
  if (id) revalidatePath(`/expenses/${id}`);
  revalidatePath("/reports");
  revalidatePath("/");
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Removes a receipt file nobody uses any more. Failures only leave an unused file behind. */
async function removeReceipt(supabase: Supabase, path: string) {
  const { error } = await supabase.storage.from("bills").remove([path]);
  if (error) console.warn("[admin] receipt file not removed:", error.message);
}

/** Records a new expense (`id` null) or saves changes to one. Owners and managers only. */
export async function saveExpense(id: string | null, input: ExpenseInput): Promise<ExpenseResult> {
  await requireStaff(["owner", "manager"]);
  if (id !== null && !uuid.test(id)) return { ok: false, error: "Expense not found." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fields };
  }
  const v = parsed.data;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  if (v.category.toLowerCase() === PURCHASE_CATEGORY.toLowerCase())
    return {
      ok: false,
      error: `"${PURCHASE_CATEGORY}" is kept for charges recorded on purchases. Choose another category.`,
      fields: { category: "Choose another category" },
    };
  if (v.date > today)
    return {
      ok: false,
      error: "Expenses are recorded once paid, so the date can't be in the future.",
      fields: { date: "Not in the future" },
    };
  const row = {
    expense_date: v.date,
    category: v.category,
    description: v.description,
    amount: v.amount,
    paid_from: v.paidFrom,
    paid_to: v.paidTo,
    paid_by: v.paidBy,
    notes: v.notes,
    receipt_path: v.receipt?.path ?? null,
    receipt_name: v.receipt?.name ?? null,
    receipt_size: v.receipt?.size ?? null,
    related_purchase_id: v.link?.type === "purchase" ? v.link.id : null,
    related_sale_id: v.link?.type === "sale" ? v.link.id : null,
    related_order_id: v.link?.type === "order" ? v.link.id : null,
  };
  const failed = (code?: string): ExpenseResult =>
    code === "23503"
      ? {
          ok: false,
          error: "The purchase, sale or order it's linked to no longer exists. Choose it again.",
          fields: { link: "Choose it again" },
        }
      : { ok: false, error: "The expense couldn't be saved. Please try again." };
  const supabase = await createClient();

  if (id === null) {
    const { data, error } = await supabase
      .from("expenses")
      .insert(row)
      .select("id, number")
      .single<{ id: string; number: string }>();
    if (error || !data) return failed(error?.code);
    after(data.id);
    return { ok: true, id: data.id, number: data.number, message: `Expense ${data.number} saved` };
  }

  const { data: before } = await supabase
    .from("expenses")
    .select("receipt_path")
    .eq("id", id)
    .maybeSingle<{ receipt_path: string | null }>();
  if (!before)
    return { ok: false, error: "This expense no longer exists. It may have been deleted." };
  const { data, error } = await supabase
    .from("expenses")
    .update(row)
    .eq("id", id)
    .select("id, number")
    .maybeSingle<{ id: string; number: string }>();
  if (error || !data) return failed(error?.code);
  if (before.receipt_path && before.receipt_path !== row.receipt_path)
    await removeReceipt(supabase, before.receipt_path);
  after(id);
  return { ok: true, id, number: data.number, message: `Expense ${data.number} saved` };
}

/** Deletes an expense for good, with its receipt file. */
export async function deleteExpense(id: string) {
  await requireStaff(["owner", "manager"]);
  if (!uuid.test(id)) return { ok: false as const, error: "Expense not found." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", id)
    .select("number, receipt_path")
    .maybeSingle<{ number: string; receipt_path: string | null }>();
  if (error)
    return { ok: false as const, error: "The expense couldn't be deleted. Please try again." };
  if (!data) return { ok: false as const, error: "This expense was already deleted." };
  if (data.receipt_path) await removeReceipt(supabase, data.receipt_path);
  after();
  return { ok: true as const, message: `Expense ${data.number} deleted` };
}
