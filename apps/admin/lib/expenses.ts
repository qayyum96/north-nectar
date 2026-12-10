import "server-only";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { monthStartPk, prevMonthStartPk } from "./inventory";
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

export function filterExpenses(rows: ExpenseRow[], f: ExpenseFilters, now = new Date()) {
  const month = monthStartPk(now);
  const prev = prevMonthStartPk(now);
  const year = yearStartPk(now);
  const out = rows.filter((e) => {
    if (f.category && e.category !== f.category) return false;
    if (f.method && e.paid_from !== f.method) return false;
    const d = dayStart(e.expense_date);
    if (f.period === "month" && d < month) return false;
    if (f.period === "last" && (d < prev || d >= month)) return false;
    if (f.period === "year" && d < year) return false;
    if (f.q) {
      const hay =
        `${e.number} ${e.category} ${e.description} ${e.paid_to} ${e.paid_by} ${e.notes}`.toLowerCase();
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

export async function expenseKpis(all: ExpenseRow[], now = new Date()) {
  const monthStart = monthStartPk(now);
  const prevStart = prevMonthStartPk(now);
  const yearStart = yearStartPk(now);
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "Asia/Karachi" });
  const inMonth = all.filter((e) => dayStart(e.expense_date) >= monthStart);
  const inPrev = all.filter((e) => {
    const d = dayStart(e.expense_date);
    return d >= prevStart && d < monthStart;
  });
  const sum = (l: ExpenseRow[]) => l.reduce((s, e) => s + e.amount, 0);
  const month = sum(inMonth);
  const prev = sum(inPrev);
  const byCat = new Map<string, number>();
  for (const e of inMonth) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;

  // Expense items and delivery on supplier purchases this month, also counted in net profit.
  const supabase = await createClient();
  const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(monthStart);
  const purchases = await fetchAll<{
    delivery_cost: number;
    lines: {
      item_type: string;
      add_to_inventory: boolean;
      line_total: number;
      archived_at: string | null;
    }[];
  }>((a, b) =>
    supabase
      .from("purchases")
      .select(
        "delivery_cost, lines:purchase_lines(item_type, add_to_inventory, line_total, archived_at)",
      )
      .gte("purchase_date", key)
      .order("id")
      .range(a, b),
  );
  const onPurchases = purchases.reduce(
    (s, p) =>
      s +
      p.delivery_cost +
      p.lines
        .filter((l) => !l.archived_at && l.item_type === "custom" && !l.add_to_inventory)
        .reduce((n, l) => n + l.line_total, 0),
    0,
  );

  return {
    monthLabel: monthName.format(monthStart),
    prevLabel: monthName.format(prevStart),
    month,
    monthCount: inMonth.length,
    prev,
    change: prev > 0 ? Math.round(((month - prev) / prev) * 1000) / 10 : null,
    year: sum(all.filter((e) => dayStart(e.expense_date) >= yearStart)),
    top: top ? { category: top[0], amount: top[1] } : null,
    onPurchases,
  };
}
