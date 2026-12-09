import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { Card, CardHeader, PageBody, PageHeader, StatusBadge, buttonStyles } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { dateLabel, formatPkr, plural } from "@/lib/format";
import { loadPurchase, paymentState } from "@/lib/inventory";
import { LINE_KIND_LABEL, lineKind, quantityLabel } from "@/lib/purchase-items";
import { CustomPill } from "../purchases-table";
import { PurchaseActions } from "../delete-purchase";
import { RecordPaymentButton } from "./record-payment-button";

export const metadata: Metadata = { title: "Purchase" };

/** One purchase (the mockup's row menu "View"; designed in the same style). */
export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["owner", "manager"]);
  const { id } = await params;
  const p = await loadPurchase(id);
  if (!p) notFound();
  const state = paymentState(p);
  const due = p.total - p.amount_paid;
  const units = p.lines
    .filter((l) => l.item_type === "catalogue" && l.variant_id)
    .reduce((s, l) => s + l.quantity, 0);
  const custom = p.lines.filter((l) => l.item_type === "custom").length;

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Inventory" },
          { label: "Purchases", href: "/purchases" },
          { label: p.number },
        ]}
        title={p.number}
        badge={
          <StatusBadge
            status={state === "partly paid" ? "confirmed" : state}
            label={state === "partly paid" ? "Partly paid" : state === "paid" ? "Paid" : "Unpaid"}
          />
        }
        subtitle={`${dateLabel(p.purchase_date)}${p.supplier ? ` · ${p.supplier.name}` : ""}${p.reference ? ` · bill ${p.reference}` : ""}`}
        actions={
          <>
            <PurchaseActions
              purchase={{ id: p.id, number: p.number, units, hasBill: !!p.bill_path }}
            />
            {p.bill_path ? (
              <a
                href={`/purchases/${p.id}/bill`}
                target="_blank"
                rel="noopener"
                className={buttonStyles.secondary}
              >
                <Icon name="image" size={16} />
                Bill photo
              </a>
            ) : null}
            {due > 0 ? (
              <RecordPaymentButton purchase={{ id: p.id, number: p.number, due }} />
            ) : null}
          </>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-start gap-4">
          <Card className="min-w-0 flex-[2_1_560px]">
            <CardHeader
              title="Items"
              action={
                <span className="text-admin-muted text-[14px]">
                  {[
                    units ? `${plural(units, "unit")} added to stock` : "",
                    custom ? `${plural(custom, "custom item")}, stock unchanged` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No items"}
                </span>
              }
            />
            {p.lines.map((l) => {
              const kind = lineKind(l);
              return (
                <div
                  key={l.id}
                  className="border-admin-line-soft flex items-center gap-3 border-t py-3"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                    <span className="flex flex-wrap items-center gap-[6px] font-semibold">
                      {kind === "catalogue"
                        ? l.description
                        : [l.description, l.size].filter(Boolean).join(" · ")}
                      {kind === "catalogue" ? null : <CustomPill label={LINE_KIND_LABEL[kind]} />}
                    </span>
                    <span className="text-admin-muted text-[14px]">
                      {kind === "catalogue"
                        ? l.variant_id
                          ? "Catalogue · added to stock"
                          : "Catalogue · size since removed"
                        : kind === "inventory"
                          ? "Inventory, not in the catalogue · stock unchanged"
                          : "Expense · not stock"}
                      {l.detail ? ` · ${l.detail}` : ""}
                    </span>
                  </span>
                  <span className="text-admin-muted whitespace-nowrap">
                    {formatPkr(l.unit_cost)} × {quantityLabel(l.quantity, l.unit)}
                  </span>
                  <span className="w-[100px] text-right font-semibold whitespace-nowrap">
                    {formatPkr(l.line_total)}
                  </span>
                </div>
              );
            })}
            <div className="border-admin-line flex flex-col gap-2 border-t pt-[14px]">
              <div className="flex justify-between">
                <span className="text-admin-muted">Items total</span>
                <span>{formatPkr(p.items_total)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-admin-muted">Delivery to warehouse</span>
                <span>{formatPkr(p.delivery_cost)}</span>
              </div>
              <div className="border-admin-line-soft flex justify-between border-t pt-2 text-[15px] font-bold">
                <span>Total</span>
                <span>{formatPkr(p.total)}</span>
              </div>
            </div>
          </Card>
          <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
            <Card>
              <CardHeader title="Payment" />
              <div className="flex flex-col gap-2">
                <div className="flex justify-between">
                  <span className="text-admin-muted">Status</span>
                  <span className="font-semibold">
                    {state === "partly paid" ? "Partly paid" : state === "paid" ? "Paid" : "Unpaid"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Payment method</span>
                  <span>{p.paid_by ?? "Not recorded"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Total</span>
                  <span>{formatPkr(p.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Paid</span>
                  <span className="font-semibold">{formatPkr(p.amount_paid)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Outstanding</span>
                  <span className={due > 0 ? "font-semibold text-[#b42318]" : "font-semibold"}>
                    {formatPkr(due)}
                  </span>
                </div>
              </div>
            </Card>
            {p.supplier ? (
              <Card>
                <CardHeader title="Supplier" />
                <Link
                  href={`/suppliers/${p.supplier.id}`}
                  className="font-bold text-forest-600 hover:underline"
                >
                  {p.supplier.name}
                </Link>
              </Card>
            ) : null}
            {p.notes ? (
              <Card>
                <CardHeader title="Notes" />
                <p className="text-admin-muted m-0 whitespace-pre-line">{p.notes}</p>
              </Card>
            ) : null}
          </div>
        </div>
      </PageBody>
    </>
  );
}
