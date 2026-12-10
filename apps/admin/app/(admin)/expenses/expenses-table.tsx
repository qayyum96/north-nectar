"use client";

import { cn } from "@northnectar/ui";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { RowMenu } from "@/components/menus";
import { tableStyles } from "@/components/ui";

export interface ExpenseRowView {
  id: string;
  number: string;
  date: string;
  category: string;
  description: string;
  paidTo: string;
  paidFrom: string;
  amount: string;
  hasReceipt: boolean;
}

const GRID = {
  gridTemplateColumns: "76px 96px minmax(140px,1fr) minmax(200px,1.8fr) 120px 110px 84px 40px",
};

const openReceipt = (id: string) => window.open(`/expenses/${id}/receipt`, "_blank", "noopener");

export function ExpensesTable({ rows }: { rows: ExpenseRowView[] }) {
  return (
    <>
      <div className="border-admin-line hidden overflow-x-auto border-t md:block">
        <div className="min-w-[900px]" role="table" aria-label="Expenses">
          <div role="row" className={cn(tableStyles.head, tableStyles.headShade)} style={GRID}>
            <span role="columnheader">Expense</span>
            <span role="columnheader">Date</span>
            <span role="columnheader">Category</span>
            <span role="columnheader">Details</span>
            <span role="columnheader">Paid with</span>
            <span role="columnheader" className="text-right">
              Amount
            </span>
            <span role="columnheader">Receipt</span>
            <span role="columnheader" aria-label="Actions" />
          </div>
          {rows.map((e) => (
            <div
              key={e.id}
              role="row"
              className={cn(tableStyles.row, tableStyles.rowShade, "min-h-[58px]")}
              style={GRID}
            >
              <span role="cell">
                <Link
                  href={`/expenses/${e.id}`}
                  className="font-bold text-forest-600 hover:underline"
                >
                  {e.number}
                </Link>
              </span>
              <span role="cell" className="text-admin-muted">
                {e.date}
              </span>
              <span role="cell" className="min-w-0 truncate font-semibold">
                {e.category}
              </span>
              <span role="cell" className="flex min-w-0 flex-col">
                <span className="truncate">{e.description || "—"}</span>
                {e.paidTo ? <span className="text-admin-muted truncate">to {e.paidTo}</span> : null}
              </span>
              <span role="cell" className="text-admin-muted">
                {e.paidFrom}
              </span>
              <span role="cell" className="text-right font-bold whitespace-nowrap">
                {e.amount}
              </span>
              <span role="cell">
                {e.hasReceipt ? (
                  <a
                    href={`/expenses/${e.id}/receipt`}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-[6px] font-semibold text-forest-600 hover:underline"
                  >
                    <Icon name="image" size={16} />
                    Photo
                  </a>
                ) : (
                  <span className="text-[#9a9a96]">None</span>
                )}
              </span>
              <span role="cell">
                <RowMenu
                  label={`More actions for ${e.number}`}
                  actions={[
                    { label: "View", href: `/expenses/${e.id}` },
                    { label: "Edit", href: `/expenses/${e.id}/edit` },
                    ...(e.hasReceipt
                      ? [{ label: "Receipt photo", onSelect: () => openReceipt(e.id) }]
                      : []),
                  ]}
                />
              </span>
            </div>
          ))}
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col p-0 md:hidden">
        {rows.map((e) => (
          <li key={e.id}>
            <Link
              href={`/expenses/${e.id}`}
              className="flex flex-col gap-1 border-b border-[#efefed] px-4 py-3"
            >
              <span className="flex justify-between gap-2">
                <span className="min-w-0 truncate font-bold">
                  <span className="text-forest-600">{e.number}</span> · {e.category}
                </span>
                <span className="font-bold whitespace-nowrap">{e.amount}</span>
              </span>
              <span className="text-admin-muted truncate text-[14px]">
                {[e.date, e.description, e.paidFrom].filter(Boolean).join(" · ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
