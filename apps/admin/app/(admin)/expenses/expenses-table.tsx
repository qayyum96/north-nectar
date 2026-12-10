"use client";

import { cn } from "@northnectar/ui";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { RowMenu } from "@/components/menus";
import { tableStyles } from "@/components/ui";

export interface ExpenseRowView {
  key: string;
  /** "purchase": a charge on a supplier purchase, changed on the purchase itself. */
  source: "expense" | "purchase";
  /** The expense's id, or the purchase's. */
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
  gridTemplateColumns: "76px 96px minmax(150px,1fr) minmax(200px,1.8fr) 120px 110px 84px 40px",
};

const pageOf = (e: ExpenseRowView) =>
  e.source === "purchase" ? `/purchases/${e.id}` : `/expenses/${e.id}`;
const receiptOf = (e: ExpenseRowView) =>
  e.source === "purchase" ? `/purchases/${e.id}/bill` : `/expenses/${e.id}/receipt`;

function FromPurchase() {
  return (
    <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-[#f3e6c4] px-[7px] text-[12px] font-bold text-[#6b4e10]">
      From purchase
    </span>
  );
}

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
              key={e.key}
              role="row"
              className={cn(tableStyles.row, tableStyles.rowShade, "min-h-[58px]")}
              style={GRID}
            >
              <span role="cell">
                <Link href={pageOf(e)} className="font-bold text-forest-600 hover:underline">
                  {e.number}
                </Link>
              </span>
              <span role="cell" className="text-admin-muted">
                {e.date}
              </span>
              <span role="cell" className="flex min-w-0 flex-col items-start gap-1">
                <span className="max-w-full truncate font-semibold">{e.category}</span>
                {e.source === "purchase" ? <FromPurchase /> : null}
              </span>
              <span role="cell" className="flex min-w-0 flex-col">
                <span className="truncate">{e.description || "—"}</span>
                {e.paidTo ? (
                  <span className="text-admin-muted truncate">
                    {e.source === "purchase" ? "from" : "to"} {e.paidTo}
                  </span>
                ) : null}
              </span>
              <span role="cell" className="text-admin-muted">
                {e.paidFrom || "—"}
              </span>
              <span role="cell" className="text-right font-bold whitespace-nowrap">
                {e.amount}
              </span>
              <span role="cell">
                {e.hasReceipt ? (
                  <a
                    href={receiptOf(e)}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-[6px] font-semibold text-forest-600 hover:underline"
                  >
                    <Icon name="image" size={16} />
                    {e.source === "purchase" ? "Bill" : "Photo"}
                  </a>
                ) : (
                  <span className="text-[#9a9a96]">None</span>
                )}
              </span>
              <span role="cell">
                <RowMenu
                  label={`More actions for ${e.number}${e.source === "purchase" ? ` ${e.description}` : ""}`}
                  actions={
                    e.source === "purchase"
                      ? [
                          { label: "View purchase", href: pageOf(e) },
                          { label: "Edit purchase", href: `/purchases/${e.id}/edit` },
                          ...(e.hasReceipt
                            ? [
                                {
                                  label: "Bill photo",
                                  onSelect: () => window.open(receiptOf(e), "_blank", "noopener"),
                                },
                              ]
                            : []),
                        ]
                      : [
                          { label: "View", href: pageOf(e) },
                          { label: "Edit", href: `/expenses/${e.id}/edit` },
                          ...(e.hasReceipt
                            ? [
                                {
                                  label: "Receipt photo",
                                  onSelect: () => window.open(receiptOf(e), "_blank", "noopener"),
                                },
                              ]
                            : []),
                        ]
                  }
                />
              </span>
            </div>
          ))}
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col p-0 md:hidden">
        {rows.map((e) => (
          <li key={e.key}>
            <Link
              href={pageOf(e)}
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
