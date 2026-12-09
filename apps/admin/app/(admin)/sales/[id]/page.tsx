import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardHeader, PageBody, PageHeader, StatusBadge } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { dateLabel, dateTimeLabel, formatPhone, formatPkr, plural } from "@/lib/format";
import { quantityLabel } from "@/lib/purchase-items";
import { CHANNEL_LABEL } from "@/lib/sale-channels";
import { loadSale } from "@/lib/sales";
import { CustomPill } from "../../purchases/purchases-table";
import { SaleActions } from "../sale-dialogs";

export const metadata: Metadata = { title: "Sale" };

const PAY = {
  paid: { status: "paid", label: "Paid" },
  partly_paid: { status: "confirmed", label: "Partly paid" },
  unpaid: { status: "unpaid", label: "Unpaid" },
} as const;

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  const s = await loadSale(id);
  if (!s) notFound();
  const isVoid = s.status === "void";
  const units = s.lines
    .filter((l) => l.item_type === "catalogue")
    .reduce((n, l) => n + l.quantity, 0);
  const custom = s.lines.filter((l) => l.item_type === "custom").length;
  const costKnown = s.lines.every((l) => l.unit_cost !== null);
  const profit = costKnown
    ? s.lines.reduce((n, l) => n + l.line_total - Math.round((l.unit_cost ?? 0) * l.quantity), 0) -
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
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No items"}
                </span>
              }
            />
            {s.lines.map((l) => (
              <div
                key={l.id}
                className="border-admin-line-soft flex items-center gap-3 border-t py-3"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                  <span className="flex flex-wrap items-center gap-[6px] font-semibold">
                    {l.item_type === "catalogue"
                      ? l.description
                      : [l.description, l.size].filter(Boolean).join(" · ")}
                    {l.item_type === "custom" ? <CustomPill /> : null}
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
                <span className="w-[100px] text-right font-semibold whitespace-nowrap">
                  {formatPkr(l.line_total)}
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
          </div>
        </div>
      </PageBody>
    </>
  );
}
