import { cn } from "@northnectar/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardHeader, PageBody, PageHeader, StatusBadge } from "@/components/ui";
import { RelatedExpenses } from "@/components/related-expenses";
import { requireStaff } from "@/lib/auth";
import { dateLabel, dateTimeLabel, formatPhone, formatPkr, plural } from "@/lib/format";
import { quantityLabel } from "@/lib/purchase-items";
import { CHANNEL_LABEL } from "@/lib/sale-channels";
import { loadStock } from "@/lib/inventory";
import { loadSale } from "@/lib/sales";
import { SALE_UNITS } from "@/lib/sale-channels";
import { ItemActions } from "@/components/item-actions";
import { CustomPill } from "../../purchases/purchases-table";
import { archiveSaleItem, recordSaleItemPayment, updateSaleItem } from "../actions";
import { SaleActions } from "../sale-dialogs";

export const metadata: Metadata = { title: "Sale" };

const PAY = {
  paid: { status: "paid", label: "Paid" },
  partly_paid: { status: "confirmed", label: "Partly paid" },
  unpaid: { status: "unpaid", label: "Unpaid" },
} as const;

/** Payment of one item, worked out from its share of what was received. */
function ItemPaid({
  paid,
  total,
  settled,
  word,
}: {
  paid: number;
  total: number;
  /** The whole record is paid (with a discount the items may not add up exactly). */
  settled: boolean;
  word: string;
}) {
  if (settled || paid >= total) return <StatusBadge status="paid" label="Paid" />;
  if (paid > 0) return <StatusBadge status="confirmed" label={`${formatPkr(paid)} ${word}`} />;
  return <StatusBadge status="unpaid" label="Unpaid" />;
}

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  const [s, stock] = await Promise.all([loadSale(id), loadStock()]);
  if (!s) notFound();
  const active = s.lines.filter((l) => !l.archived_at);
  const archivedCount = s.lines.length - active.length;
  const isVoid = s.status === "void";
  const units = active
    .filter((l) => l.item_type === "catalogue")
    .reduce((n, l) => n + l.quantity, 0);
  const custom = active.filter((l) => l.item_type === "custom").length;
  const costKnown = active.every((l) => l.unit_cost !== null);
  const profit = costKnown
    ? active.reduce((n, l) => n + l.line_total - Math.round((l.unit_cost ?? 0) * l.quantity), 0) -
      s.discount
    : null;
  const canManage = staff.role === "owner" || staff.role === "manager";

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Sales" }, { label: "Other sales", href: "/sales" }, { label: s.number }]}
        title={s.number}
        badge={
          isVoid ? (
            <StatusBadge status="cancelled" label="Void" />
          ) : (
            <StatusBadge {...PAY[s.payment_status]} />
          )
        }
        subtitle={[
          dateLabel(s.sale_date),
          CHANNEL_LABEL[s.channel],
          s.reference ? `ref ${s.reference}` : "",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <SaleActions
            sale={{
              id: s.id,
              number: s.number,
              due: s.outstanding,
              void: isVoid,
              stockApplied: s.stock_applied,
            }}
            canManage={canManage}
          />
        }
      />
      <PageBody>
        {isVoid ? (
          <div className="rounded-[12px] border border-[#f4c7c3] bg-[#fdecea] px-4 py-3 text-[#8a1c12]">
            <strong>Voided</strong>
            {s.voided_at ? ` on ${dateTimeLabel(s.voided_at)}` : ""}
            {s.void_reason ? ` · ${s.void_reason}` : ""}.{" "}
            {s.stock_applied ? "Its catalogue items were put back on stock" : "Stock didn't change"}{" "}
            and it isn&apos;t counted in sales totals.
          </div>
        ) : null}
        <div className="flex flex-wrap items-start gap-4">
          <Card className="min-w-0 flex-[2_1_560px]">
            <CardHeader
              title="Items"
              action={
                <span className="text-admin-muted text-[14px]">
                  {[
                    units
                      ? `${plural(units, "unit")} ${!s.stock_applied ? "sold, stock not changed" : isVoid ? "returned to stock" : "taken off stock"}`
                      : "",
                    custom ? `${plural(custom, "custom item")}, stock unchanged` : "",
                    archivedCount ? `${plural(archivedCount, "archived item")}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No items"}
                </span>
              }
            />
            {s.lines.map((l) => (
              <div
                key={l.id}
                className={cn(
                  "border-admin-line-soft flex items-center gap-3 border-t py-3",
                  l.archived_at && "opacity-60",
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                  <span className="flex flex-wrap items-center gap-[6px] font-semibold">
                    {l.item_type === "catalogue"
                      ? l.description
                      : [l.description, l.size].filter(Boolean).join(" · ")}
                    {l.item_type === "custom" ? <CustomPill /> : null}
                    {l.archived_at ? <StatusBadge status="cancelled" label="Archived" /> : null}
                  </span>
                  <span className="text-admin-muted text-[14px]">
                    {l.item_type === "catalogue"
                      ? l.variant_id
                        ? s.stock_applied
                          ? "Catalogue · from stock"
                          : "Catalogue · stock not changed"
                        : "Catalogue · size since removed"
                      : "Not in the catalogue · stock unchanged"}
                    {l.unit_cost !== null
                      ? ` · cost ${formatPkr(l.unit_cost)} each`
                      : " · cost not known"}
                  </span>
                </span>
                <span className="text-admin-muted whitespace-nowrap">
                  {formatPkr(l.unit_price)} × {quantityLabel(l.quantity, l.unit)}
                </span>
                <span
                  className={cn(
                    "w-[100px] text-right font-semibold whitespace-nowrap",
                    l.archived_at && "line-through",
                  )}
                >
                  {formatPkr(l.line_total)}
                </span>
                <span className="hidden w-[132px] sm:block">
                  {l.archived_at || isVoid ? null : (
                    <ItemPaid
                      paid={l.amount_paid}
                      total={l.line_total}
                      settled={s.outstanding === 0}
                      word="received"
                    />
                  )}
                </span>
                <span className="w-9">
                  {canManage && !isVoid ? (
                    <ItemActions
                      recordId={s.id}
                      mode="sale"
                      item={{
                        id: l.id,
                        kind: l.item_type === "catalogue" && l.variant_id ? "catalogue" : "custom",
                        variantId: l.variant_id ?? "",
                        name: l.description,
                        size: l.item_type === "catalogue" ? "" : (l.size ?? ""),
                        unit: l.unit ?? "piece",
                        quantity: l.quantity,
                        price: l.unit_price,
                        cost: l.unit_cost,
                        inventory: false,
                        lineTotal: l.line_total,
                        paid: s.outstanding === 0 ? l.line_total : l.amount_paid,
                        archived: !!l.archived_at,
                      }}
                      sizes={stock.map((r) => ({
                        id: r.id,
                        label: `${r.productShort} · ${r.label} (${r.available} available)`,
                      }))}
                      units={SALE_UNITS}
                      recordDue={s.outstanding}
                      movesStock={s.stock_applied}
                      pay={recordSaleItemPayment}
                      update={updateSaleItem}
                      archive={archiveSaleItem}
                    />
                  ) : null}
                </span>
              </div>
            ))}
            <div className="border-admin-line flex flex-col gap-2 border-t pt-[14px]">
              <div className="flex justify-between">
                <span className="text-admin-muted">Items total</span>
                <span>{formatPkr(s.subtotal)}</span>
              </div>
              {s.discount ? (
                <div className="flex justify-between">
                  <span className="text-admin-muted">Discount</span>
                  <span>−{formatPkr(s.discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-admin-muted">Delivery charged</span>
                <span>{formatPkr(s.delivery_fee)}</span>
              </div>
              <div className="border-admin-line-soft flex justify-between border-t pt-2 text-[15px] font-bold">
                <span>Total</span>
                <span>{formatPkr(s.total)}</span>
              </div>
              {canManage ? (
                <div className="flex justify-between">
                  <span className="text-admin-muted">Gross profit</span>
                  <span>{profit === null ? "Add costs to see profit" : formatPkr(profit)}</span>
                </div>
              ) : null}
            </div>
          </Card>
          <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
            <Card>
              <CardHeader title="Payment" />
              <div className="flex flex-col gap-2">
                <div className="flex justify-between">
                  <span className="text-admin-muted">Status</span>
                  <span className="font-semibold">{PAY[s.payment_status].label}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Payment method</span>
                  <span>{s.paid_by ?? "Not recorded"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Received</span>
                  <span className="font-semibold">{formatPkr(s.amount_paid)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Outstanding</span>
                  <span
                    className={s.outstanding > 0 ? "font-semibold text-[#b42318]" : "font-semibold"}
                  >
                    {formatPkr(s.outstanding)}
                  </span>
                </div>
              </div>
            </Card>
            <Card>
              <CardHeader title="Customer" />
              <div className="flex flex-col gap-1">
                <span className="font-semibold">{s.customer_name ?? "Not recorded"}</span>
                {s.customer_phone ? (
                  <span className="text-admin-muted">{formatPhone(s.customer_phone)}</span>
                ) : null}
                {s.city ? <span className="text-admin-muted">{s.city}</span> : null}
              </div>
            </Card>
            {s.notes ? (
              <Card>
                <CardHeader title="Notes" />
                <p className="text-admin-muted m-0 whitespace-pre-line">{s.notes}</p>
              </Card>
            ) : null}
            {staff.role !== "staff" ? <RelatedExpenses type="sale" id={s.id} /> : null}
          </div>
        </div>
      </PageBody>
    </>
  );
}
