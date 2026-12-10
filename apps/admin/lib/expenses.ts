import "server-only";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { monthStartPk, prevMonthStartPk } from "./inventory";
import { PURCHASE_CATEGORY } from "./expense-categories";
import { cleanSearch } from "./orders";

export interface ExpenseRow {
  id: string;
  number: string;
  expense_date: string;
  category: string;
  description: string;
  amount: number;
  paid_from: string;
  paid_to: string;
  paid_by: string;
  notes: string;
  receipt_path: string | null;
  receipt_name: string | null;
  receipt_size: number | null;
  created_at: string;
  updated_at: string;
  actor: { name: string | null } | null;
}

const COLUMNS =
  "id, number, expense_date, category, description, amount, paid_from, paid_to, paid_by, notes, receipt_path, receipt_name, receipt_size, created_at, updated_at, actor:staff(name)";

export async function loadExpenses(): Promise<ExpenseRow[]> {
  const supabase = await createClient();
  return fetchAll<ExpenseRow>((a, b) =>
    supabase
      .from("expenses")
      .select(COLUMNS)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(a, b),
  );
}

export async function loadExpense(id: string): Promise<ExpenseRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("expenses")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle<ExpenseRow>();
  return data ?? null;
}

/** Categories used so far, for the form's picker and the list filter. */
export async function usedCategories(): Promise<string[]> {
  const supabase = await createClient();
  const rows = await fetchAll<{ category: string }>((a, b) =>
    supabase.from("expenses").select("category").order("id").range(a, b),
  );
  return [...new Set(rows.map((r) => r.category))];
}

/* ----------------------------------------------------------------------------------------------
 * The list: expenses added here, plus charges on supplier purchases (cargo, carton, delivery…)
 * -------------------------------------------------------------------------------------------- */

/** One row of the Expenses list. Purchase rows are changed on the purchase itself. */
export interface ExpenseEntry {
  key: string;
  source: "expense" | "purchase";
  /** The expense's id, or the purchase's. */
  id: string;
  /** EX-0001, or the purchase number. */
  number: string;
  date: string;
  created: string;
  category: string;
  description: string;
  amount: number;
  paidFrom: string;
  paidTo: string;
  paidBy: string;
  notes: string;
  hasReceipt: boolean;
}

interface PurchaseCharges {
  id: string;
  number: string;
  purchase_date: string;
  created_at: string;
  delivery_cost: number;
  paid_by: string | null;
  bill_path: string | null;
  supplier: { name: string } | null;
  lines: {
    id: string;
    description: string;
    size: string | null;
    detail: string | null;
    item_type: string;
    add_to_inventory: boolean;
    line_total: number;
    archived_at: string | null;
  }[];
}

/** A purchase item that is a charge, not goods: counted as an expense (Reports does the same). */
export const isCharge = (l: PurchaseCharges["lines"][number]) =>
  !l.archived_at && l.item_type === "custom" && !l.add_to_inventory;

export async function loadExpenseEntries(): Promise<ExpenseEntry[]> {
  const supabase = await createClient();
  const [own, purchases] = await Promise.all([
    loadExpenses(),
    fetchAll<PurchaseCharges>((a, b) =>
      supabase
        .from("purchases")
        .select(
          "id, number, purchase_date, created_at, delivery_cost, paid_by, bill_path, supplier:suppliers(name), lines:purchase_lines(id, description, size, detail, item_type, add_to_inventory, line_total, archived_at)",
        )
        .order("id")
        .range(a, b),
    ),
  ]);
  const out: ExpenseEntry[] = own.map((e) => ({
    key: e.id,
    source: "expense",
    id: e.id,
    number: e.number,
    date: e.expense_date,
    created: e.created_at,
    category: e.category,
    description: e.description,
    amount: e.amount,
    paidFrom: e.paid_from,
    paidTo: e.paid_to,
    paidBy: e.paid_by,
    notes: e.notes,
    hasReceipt: !!e.receipt_path,
  }));
  for (const p of purchases) {
    const base = {
      source: "purchase" as const,
      id: p.id,
      number: p.number,
      date: p.purchase_date,
      created: p.created_at,
      category: PURCHASE_CATEGORY,
      paidFrom: p.paid_by ?? "",
      paidTo: p.supplier?.name ?? "",
      paidBy: "",
      notes: "",
      hasReceipt: !!p.bill_path,
    };
    for (const l of p.lines.filter(isCharge))
      if (l.line_total > 0)
        out.push({
          ...base,
          key: l.id,
          description: [l.description, l.size, l.detail].filter(Boolean).join(" · "),
          amount: l.line_total,
        });
    if (p.delivery_cost > 0)
      out.push({
        ...base,
        key: `${p.id}-delivery`,
        description: "Delivery to warehouse",
        amount: p.delivery_cost,
      });
  }
  return out.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.created.localeCompare(a.created) ||
      a.key.localeCompare(b.key),
  );
}

/* ----------------------------------------------------------------------------------------------
 * List filters
 * -------------------------------------------------------------------------------------------- */

export interface ExpenseFilters {
  q: string;
  category: string;
  method: string;
  period: "" | "month" | "last" | "year";
  sort: "new" | "old" | "high";
}

export const EXPENSE_SORTS = [
  { value: "new", label: "Newest first" },
  { value: "old", label: "Oldest first" },
  { value: "high", label: "Amount: high to low" },
];

const one = (sp: Record<string, string | string[] | undefined>, k: string) => {
  const v = sp[k];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};

export function parseExpenseFilters(
  sp: Record<string, string | string[] | undefined>,
): ExpenseFilters {
  const period = one(sp, "period");
  const sort = one(sp, "sort");
  return {
    q: cleanSearch(one(sp, "q")).toLowerCase(),
    category: one(sp, "category").slice(0, 60),
    method: one(sp, "method").slice(0, 40),
    period: period === "month" || period === "last" || period === "year" ? period : "",
    sort: sort === "old" || sort === "high" ? sort : "new",
  };
}

const dayStart = (day: string) => new Date(`${day}T00:00:00+05:00`);

function yearStartPk(now = new Date()): Date {
  const y = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric" }).format(
    now,
  );
  return new Date(`${y}-01-01T00:00:00+05:00`);
}

export function filterExpenses(rows: ExpenseEntry[], f: ExpenseFilters, now = new Date()) {
  const month = monthStartPk(now);
  const prev = prevMonthStartPk(now);
  const year = yearStartPk(now);
  const out = rows.filter((e) => {
    if (f.category && e.category !== f.category) return false;
    if (f.method && e.paidFrom !== f.method) return false;
    const d = dayStart(e.date);
    if (f.period === "month" && d < month) return false;
    if (f.period === "last" && (d < prev || d >= month)) return false;
    if (f.period === "year" && d < year) return false;
    if (f.q) {
      const hay =
        `${e.number} ${e.category} ${e.description} ${e.paidTo} ${e.paidBy} ${e.notes}`.toLowerCase();
      if (!hay.includes(f.q)) return false;
    }
    return true;
  });
  if (f.sort === "old") out.reverse();
  if (f.sort === "high") out.sort((a, b) => b.amount - a.amount);
  return out;
}

/* ----------------------------------------------------------------------------------------------
 * Totals for the list's top strip
 * -------------------------------------------------------------------------------------------- */

export function expenseKpis(all: ExpenseEntry[], now = new Date()) {
  const monthStart = monthStartPk(now);
  const prevStart = prevMonthStartPk(now);
  const yearStart = yearStartPk(now);
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "Asia/Karachi" });
  const inMonth = all.filter((e) => dayStart(e.date) >= monthStart);
  const inPrev = all.filter((e) => {
    const d = dayStart(e.date);
    return d >= prevStart && d < monthStart;
  });
  const sum = (l: ExpenseEntry[]) => l.reduce((s, e) => s + e.amount, 0);
  const month = sum(inMonth);
  const prev = sum(inPrev);
  const byCat = new Map<string, number>();
  for (const e of inMonth) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
  const fromPurchases = inMonth.filter((e) => e.source === "purchase");

  return {
    monthLabel: monthName.format(monthStart),
    prevLabel: monthName.format(prevStart),
    month,
    monthCount: inMonth.length,
    prev,
    change: prev > 0 ? Math.round(((month - prev) / prev) * 1000) / 10 : null,
    year: sum(all.filter((e) => dayStart(e.date) >= yearStart)),
    top: top ? { category: top[0], amount: top[1] } : null,
    onPurchases: sum(fromPurchases),
    onPurchasesCount: fromPurchases.length,
  };
}
