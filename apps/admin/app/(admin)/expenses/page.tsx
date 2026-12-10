import type { Metadata } from "next";
import Link from "next/link";
import { ExportButton } from "@/components/export-dialog";
import { Icon } from "@/components/icon";
import { ListToolbar } from "@/components/list-toolbar";
import { ButtonLink, Card, EmptyState, KpiStrip, PageBody, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { PURCHASE_CATEGORY, categoryList } from "@/lib/expense-categories";
import { linkHref } from "@/lib/expense-links";
import {
  EXPENSE_SORTS,
  expenseKpis,
  filterExpenses,
  loadExpenseEntries,
  parseExpenseFilters,
} from "@/lib/expenses";
import { dateLabel, formatPkr, plural } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/purchase-items";
import { ImportButton } from "../imports/import-wizard";
import { ExpensesTable } from "./expenses-table";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff(["owner", "manager"]);
  const filters = parseExpenseFilters(await searchParams);
  const all = await loadExpenseEntries();
  const k = expenseKpis(all);
  const filtered = filterExpenses(all, filters);
  const rows = filtered.map((e) => ({
    key: e.key,
    source: e.source,
    id: e.id,
    number: e.number,
    date: dateLabel(e.date),
    category: e.category,
    description: e.description,
    paidTo: e.paidTo,
    paidFrom: e.paidFrom,
    amount: formatPkr(e.amount),
    hasReceipt: e.hasReceipt,
    link: e.link ? { number: e.link.number, href: linkHref(e.link) } : null,
    amountValue: e.amount,
    chargeLine: e.chargeLine,
    chargeName: e.chargeName,
    supplier: e.source === "purchase" ? e.paidTo : "",
  }));
  const filterQuery = new URLSearchParams(
    Object.entries({
      q: filters.q,
      category: filters.category,
      method: filters.method,
      period: filters.period,
    }).filter(([, v]) => v) as [string, string][],
  ).toString();
  const exportProps = {
    what: "expenses",
    singular: "expense",
    endpoint: "/export/expenses",
    filterQuery,
    columns: [
      { key: "number", label: "Expense", on: true },
      { key: "date", label: "Date", on: true },
      { key: "category", label: "Category", on: true },
      { key: "description", label: "What it was for", on: true },
      { key: "amount", label: "Amount", on: true },
      { key: "from", label: "Paid with", on: true },
      { key: "to", label: "Paid to", on: true },
      { key: "by", label: "Paid by", on: false },
      { key: "related", label: "Related to", on: true },
      { key: "notes", label: "Notes", on: false },
    ],
  };

  const header = (
    <PageHeader
      crumbs={[{ label: "Inventory" }, { label: "Expenses" }]}
      title="Expenses"
      subtitle={
        all.length
          ? `${formatPkr(k.month)} in ${k.monthLabel} · expenses added here and charges on supplier purchases`
          : "Packaging, courier bills, rent, ads, fuel and other running costs"
      }
      actions={
        <>
          {all.length ? <ExportButton {...exportProps} /> : null}
          <ImportButton kind="expenses" />
          <ButtonLink href="/expenses/new" variant="primary" icon="plus">
            Add expense
          </ButtonLink>
        </>
      }
    />
  );

  if (all.length === 0) {
    return (
      <>
        {header}
        <PageBody>
          <Card className="p-0">
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
              <span className="grid size-[72px] place-items-center rounded-full bg-[#eef3ec] text-forest-600">
                <Icon name="wallet" size={32} />
              </span>
              <h2 className="m-0 text-[17px] font-bold">No expenses recorded</h2>
              <p className="text-admin-muted m-0 max-w-[460px] leading-[1.6]">
                Record what the business spends besides stock: packaging, courier bills, rent, ads,
                fuel and so on. Reports then show your real profit after expenses.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-[6px]">
                <ButtonLink href="/expenses/new" variant="primary" icon="plus">
                  Add expense
                </ButtonLink>
                <ImportButton kind="expenses" label="Import from Excel" />
              </div>
            </div>
          </Card>
        </PageBody>
      </>
    );
  }

  const shown = filtered.reduce((s, e) => s + e.amount, 0);
  const filtering = !!filterQuery;

  return (
    <>
      {header}
      <PageBody>
        <KpiStrip
          items={[
            {
              label: "This month",
              value: formatPkr(k.month),
              note: `${plural(k.monthCount, "entry", "entries")} in ${k.monthLabel}`,
            },
            {
              label: "Last month",
              value: formatPkr(k.prev),
              note:
                k.change !== null ? (
                  <>
                    <span
                      className={
                        k.change <= 0
                          ? "font-semibold text-[#1d6b3a]"
                          : "font-semibold text-[#b42318]"
                      }
                    >
                      {k.change <= 0 ? "▼" : "▲"} {Math.abs(k.change)}%
                    </span>{" "}
                    this month vs {k.prevLabel}
                  </>
                ) : (
                  k.prevLabel
                ),
            },
            {
              label: "Biggest this month",
              value: k.top ? k.top.category : "—",
              note: k.top ? formatPkr(k.top.amount) : "nothing yet this month",
            },
            {
              label: "From supplier purchases",
              value: formatPkr(k.onPurchases),
              note: k.onPurchasesCount
                ? `cargo, carton, delivery and other charges this month`
                : "no charges on purchases this month",
            },
          ]}
        />
        <Card className="overflow-hidden p-0">
          <ListToolbar
            searchLabel="Search by expense, category, details or who was paid"
            filters={[
              {
                name: "period",
                label: "All dates",
                width: 140,
                options: [
                  { value: "month", label: "This month" },
                  { value: "last", label: "Last month" },
                  { value: "year", label: "This year" },
                ],
              },
              {
                name: "category",
                label: "All categories",
                width: 166,
                options: [
                  ...categoryList(
                    all.filter((e) => e.source === "expense").map((e) => e.category),
                  ).map((c) => ({ value: c, label: c })),
                  { value: PURCHASE_CATEGORY, label: PURCHASE_CATEGORY },
                ],
              },
              {
                name: "method",
                label: "Any method",
                width: 150,
                options: PAYMENT_METHODS.map((m) => ({ value: m, label: m })),
              },
            ]}
            sorts={EXPENSE_SORTS}
            right={<ExportButton size="tool" {...exportProps} />}
          />
          {rows.length ? (
            <>
              <ExpensesTable rows={rows} />
              {filtering ? (
                <div className="border-admin-line flex justify-between border-t px-4 py-3 font-semibold">
                  <span className="text-admin-muted">
                    {plural(rows.length, "entry", "entries")} shown
                  </span>
                  <span>{formatPkr(shown)}</span>
                </div>
              ) : null}
            </>
          ) : (
            <div className="border-admin-line border-t py-10">
              <EmptyState icon="search" title="No expenses match these filters">
                <Link href="/expenses" className="font-semibold text-forest-600 hover:underline">
                  Clear filters
                </Link>
              </EmptyState>
            </div>
          )}
        </Card>
      </PageBody>
    </>
  );
}
