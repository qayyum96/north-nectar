import { getCurrentStaff } from "@/lib/auth";
import { exportColumns, exportIds, exportRange } from "@/lib/export-range";
import { filterExpenses, loadExpenseEntries, parseExpenseFilters } from "@/lib/expenses";
import { dateLabel } from "@/lib/format";
import { type Cell, exportResponse, parseFormat } from "@/lib/table-export";

const COLUMNS = [
  "number",
  "date",
  "category",
  "description",
  "amount",
  "from",
  "to",
  "by",
  "related",
  "notes",
] as const;
const HEADERS: Record<(typeof COLUMNS)[number], string> = {
  number: "Expense",
  date: "Date",
  category: "Category",
  description: "What it was for",
  amount: "Amount (PKR)",
  from: "Paid with",
  to: "Paid to or supplier",
  by: "Paid by",
  related: "Related to",
  notes: "Notes",
};

export async function GET(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role === "staff") return new Response("Not allowed", { status: 403 });
  const params = new URL(request.url).searchParams;
  const cols = exportColumns(params, COLUMNS);
  const range = exportRange(params);
  const ids = new Set(exportIds(params));
  const list = filterExpenses(
    await loadExpenseEntries(),
    parseExpenseFilters(Object.fromEntries(params)),
  ).filter((e) => {
    if (ids.size) return ids.has(e.id);
    const d = new Date(`${e.date}T00:00:00+05:00`).toISOString();
    return (!range.from || d >= range.from) && (!range.to || d < range.to);
  });
  const rows = list.map((e) =>
    cols.map((c): Cell => {
      switch (c) {
        case "number":
          return e.number;
        case "date":
          return dateLabel(e.date);
        case "category":
          return e.category;
        case "description":
          return e.description;
        case "amount":
          return e.amount;
        case "from":
          return e.paidFrom;
        case "to":
          return e.paidTo;
        case "by":
          return e.paidBy;
        case "related":
          return e.link?.number ?? "";
        case "notes":
          return e.notes;
      }
    }),
  );
  if (cols.includes("amount") && rows.length) {
    const total = list.reduce((s, e) => s + e.amount, 0);
    rows.push(cols.map((c, i) => (c === "amount" ? total : i === 0 ? "Total" : "")));
  }
  return exportResponse(
    {
      title: `Expenses · ${range.label}`,
      slug: "expenses",
      header: cols.map((c) => HEADERS[c]),
      rows,
      numeric: [cols.indexOf("amount")].filter((i) => i >= 0),
    },
    parseFormat(params.get("format")),
  );
}
