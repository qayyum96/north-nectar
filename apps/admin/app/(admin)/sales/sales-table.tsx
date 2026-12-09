"use client";

import { cn } from "@northnectar/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RowMenu } from "@/components/menus";
import { StatusBadge, tableStyles } from "@/components/ui";
import { CustomPill } from "../purchases/purchases-table";
import { DeleteSaleDialog, SalePaymentDialog, VoidSaleDialog, type SaleRef } from "./sale-dialogs";

export interface SaleRowView {
  id: string;
  number: string;
  date: string;
  channel: string;
  customer: string;
  itemTitle: string;
  itemSub: string;
  custom: number;
  total: string;
  pay: "paid" | "partly_paid" | "unpaid";
  due: number;
  void: boolean;
  stockApplied: boolean;
}

const GRID = {
  gridTemplateColumns:
    "76px 96px minmax(120px,1fr) minmax(120px,1fr) minmax(170px,1.6fr) 104px 112px 40px",
};

const PAY_BADGE = {
  paid: { status: "paid", label: "Paid" },
  partly_paid: { status: "confirmed", label: "Partly paid" },
  unpaid: { status: "unpaid", label: "Unpaid" },
} as const;

export function SalesTable({ rows, canManage }: { rows: SaleRowView[]; canManage: boolean }) {
  const [open, setOpen] = useState<{ kind: "pay" | "void" | "delete"; sale: SaleRef } | null>(null);
  const router = useRouter();
  return (
    <>
      <div className="border-admin-line hidden overflow-x-auto border-t md:block">
        <div className="min-w-[980px]" role="table" aria-label="Other sales">
          <div role="row" className={cn(tableStyles.head, tableStyles.headShade)} style={GRID}>
            <span role="columnheader">Sale</span>
            <span role="columnheader">Date</span>
            <span role="columnheader">Channel</span>
            <span role="columnheader">Customer</span>
            <span role="columnheader">Items</span>
            <span role="columnheader" className="text-right">
              Total
            </span>
            <span role="columnheader">Payment</span>
            <span role="columnheader" aria-label="Actions" />
          </div>
          {rows.map((s) => {
            const ref = {
              id: s.id,
              number: s.number,
              due: s.due,
              void: s.void,
              stockApplied: s.stockApplied,
            };
            return (
              <div
                key={s.id}
                role="row"
                className={cn(
                  tableStyles.row,
                  tableStyles.rowShade,
                  "min-h-[62px]",
                  s.void && "opacity-60",
                )}
                style={GRID}
              >
                <span role="cell">
                  <Link
                    href={`/sales/${s.id}`}
                    className={cn(
                      "font-bold text-forest-600 hover:underline",
                      s.void && "line-through",
                    )}
                  >
                    {s.number}
                  </Link>
                </span>
                <span role="cell" className="text-admin-muted">
                  {s.date}
                </span>
                <span role="cell" className="min-w-0 truncate">
                  {s.channel}
                </span>
                <span
                  role="cell"
                  className={cn("min-w-0 truncate", !s.customer && "text-admin-muted")}
                >
                  {s.customer || "Not recorded"}
                </span>
                <span role="cell" className="flex min-w-0 flex-col">
                  <span className="flex min-w-0 items-center gap-[6px]">
                    <span className="truncate font-semibold">{s.itemTitle}</span>
                    {s.custom ? <CustomPill /> : null}
                  </span>
                  {s.itemSub ? (
                    <span className="text-admin-muted truncate">{s.itemSub}</span>
                  ) : null}
                </span>
                <span role="cell" className="text-right font-bold whitespace-nowrap">
                  {s.total}
                </span>
                <span role="cell">
                  {s.void ? (
                    <StatusBadge status="cancelled" label="Void" />
                  ) : (
                    <StatusBadge {...PAY_BADGE[s.pay]} />
                  )}
                </span>
                <span role="cell">
                  <RowMenu
                    label={`More actions for ${s.number}`}
                    actions={[
                      { label: "View", href: `/sales/${s.id}` },
                      ...(canManage && !s.void
                        ? [{ label: "Edit", href: `/sales/${s.id}/edit` }]
                        : []),
                      ...(canManage && !s.void && s.due > 0
                        ? [
                            {
                              label: "Record payment",
                              onSelect: () => setOpen({ kind: "pay", sale: ref }),
                            },
                          ]
                        : []),
                      ...(canManage && !s.void
                        ? [
                            {
                              label: "Void",
                              danger: true,
                              onSelect: () => setOpen({ kind: "void", sale: ref }),
                            },
                          ]
                        : []),
                      ...(canManage
                        ? [
                            {
                              label: "Delete",
                              danger: true,
                              onSelect: () => setOpen({ kind: "delete", sale: ref }),
                            },
                          ]
                        : []),
                    ]}
                  />
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col p-0 md:hidden">
        {rows.map((s) => (
          <li key={s.id}>
            <Link
              href={`/sales/${s.id}`}
              className={cn(
                "flex flex-col gap-1 border-b border-[#efefed] px-4 py-3",
                s.void && "opacity-60",
              )}
            >
              <span className="flex justify-between gap-2">
                <span className="font-bold">
                  <span className="text-forest-600">{s.number}</span> · {s.channel}
                </span>
                <span className="font-bold whitespace-nowrap">{s.total}</span>
              </span>
              <span className="text-admin-muted text-[14px]">
                {s.date} · {s.itemTitle} {s.void ? "· Void" : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {open?.kind === "pay" ? (
        <SalePaymentDialog sale={open.sale} onClose={() => setOpen(null)} />
      ) : null}
      {open?.kind === "void" ? (
        <VoidSaleDialog sale={open.sale} onClose={() => setOpen(null)} />
      ) : null}
      {open?.kind === "delete" ? (
        <DeleteSaleDialog
          sale={open.sale}
          onClose={() => setOpen(null)}
          onDeleted={() => {
            setOpen(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
