import type { Metadata } from "next";
import Link from "next/link";
import { ExportButton } from "@/components/export-dialog";
import { Icon } from "@/components/icon";
import { ListToolbar } from "@/components/list-toolbar";
import { ButtonLink, Card, EmptyState, KpiStrip, PageBody, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { dateLabel, formatPkr, plural } from "@/lib/format";
import { CHANNEL_LABEL, SALE_CHANNELS } from "@/lib/sale-channels";
import {
  SALE_SORTS,
  filterSales,
  loadSales,
  parseSaleFilters,
  saleItems,
  saleKpis,
} from "@/lib/sales";
import { ImportButton } from "../imports/import-wizard";
import { SalesTable } from "./sales-table";

export const metadata: Metadata = { title: "Other sales" };

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await requireStaff();
  const canManage = staff.role === "owner" || staff.role === "manager";
  const filters = parseSaleFilters(await searchParams);
  const all = await loadSales();
  const k = saleKpis(all);
  const completed = all.filter((s) => s.status === "completed");

  const rows = filterSales(all, filters).map((s) => {
    const items = saleItems(s);
    return {
      id: s.id,
      number: s.number,
      date: dateLabel(s.sale_date),
      channel: CHANNEL_LABEL[s.channel],
      customer: [s.customer_name, s.city].filter(Boolean).join(" · "),
      itemTitle: items.title,
      itemSub: items.sub,
      custom: items.custom,
      total: formatPkr(s.total),
      pay: s.payment_status,
      due: s.outstanding,
      void: s.status === "void",
      stockApplied: s.stock_applied,
    };
  });
  const filterQuery = new URLSearchParams(
    Object.entries({
      q: filters.q,
      channel: filters.channel,
      pay: filters.pay,
      status: filters.status,
    }).filter(([, v]) => v) as [string, string][],
  ).toString();
  const exportProps = {
    what: "sales",
    singular: "sale",
    endpoint: "/export/sales",
    filterQuery,
    columns: [
      { key: "number", label: "Sale", on: true },
      { key: "date", label: "Date", on: true },
      { key: "channel", label: "Channel", on: true },
      { key: "customer", label: "Customer", on: true },
      { key: "phone", label: "Phone", on: false },
      { key: "city", label: "City", on: true },
      { key: "reference", label: "Receipt or order no.", on: false },
      { key: "item", label: "Item", on: true },
      { key: "type", label: "Item type", on: false },
      { key: "sku", label: "SKU", on: false },
      { key: "qty", label: "Quantity", on: true },
      { key: "price", label: "Unit price", on: true },
      { key: "line", label: "Line total", on: true },
      { key: "discount", label: "Discount", on: false },
      { key: "delivery", label: "Delivery charged", on: false },
      { key: "total", label: "Sale total", on: true },
      { key: "paid", label: "Amount received", on: true },
      { key: "outstanding", label: "Outstanding", on: false },
      { key: "status", label: "Payment", on: true },
      { key: "method", label: "Payment method", on: true },
    ],
  };

  const header = (
    <PageHeader
      crumbs={[{ label: "Sales" }, { label: "Other sales" }]}
      title="Other sales"
      subtitle={`Store, wholesale, WhatsApp and marketplace sales · ${plural(completed.length, "sale")}${k.owed ? ` · ${formatPkr(k.owed)} still to receive` : ""}`}
      actions={
        <>
          {canManage ? <ImportButton kind="sales" /> : null}
          <ExportButton {...exportProps} />
          <ButtonLink href="/sales/new" variant="primary" icon="plus">
            Record sale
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
                <Icon name="cash" size={32} />
              </span>
              <h2 className="m-0 text-[17px] font-bold">No other sales recorded</h2>
              <p className="text-admin-muted m-0 max-w-[460px] leading-[1.6]">
                Record sales from the Rawalpindi store, wholesale buyers, WhatsApp or phone, and
                marketplaces. They take items off stock and count in your sales totals, reports and
                profit alongside website orders.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-[6px]">
                {canManage ? <ImportButton kind="sales" label="Import past sales" /> : null}
                <ButtonLink href="/sales/new" variant="primary" icon="plus">
                  Record sale
                </ButtonLink>
              </div>
            </div>
          </Card>
        </PageBody>
      </>
    );
  }

  return (
    <>
      {header}
      <PageBody>
        <KpiStrip
          items={[
            {
              label: "Sales this month",
              value: formatPkr(k.month),
              note:
                k.change !== null ? (
                  <>
                    <span
                      className={
                        k.change >= 0
                          ? "font-semibold text-[#1d6b3a]"
                          : "font-semibold text-[#b42318]"
                      }
                    >
                      {k.change >= 0 ? "▲" : "▼"} {Math.abs(k.change)}%
                    </span>{" "}
                    vs {k.monthName.format(k.prevStart)}
                  </>
                ) : (
                  `${plural(k.monthCount, "sale")} in ${k.monthName.format(k.monthStart)}`
                ),
            },
            {
              label: "Still to receive",
              value: formatPkr(k.owed),
              alert: k.owed > 0,
              note: k.owed ? plural(k.owingCount, "sale") : "all paid",
            },
            {
              label: "Units sold",
              value: k.units.toLocaleString("en-US"),
              note: `catalogue items, ${k.monthName.format(k.monthStart)}`,
            },
            {
              label: "Top channel",
              value: k.topChannel ? CHANNEL_LABEL[k.topChannel.channel] : "—",
              note: k.topChannel
                ? `${formatPkr(k.topChannel.total)} this month`
                : "no sales this month",
            },
          ]}
        />
        <Card className="overflow-hidden p-0">
          <ListToolbar
            searchLabel="Search by sale, customer, phone or item"
            filters={[
              {
                name: "channel",
                label: "All channels",
                width: 170,
                options: SALE_CHANNELS.map((c) => ({ value: c, label: CHANNEL_LABEL[c] })),
              },
              {
                name: "pay",
                label: "All payments",
                width: 152,
                options: [
                  { value: "paid", label: "Paid" },
                  { value: "partly", label: "Partly paid" },
                  { value: "unpaid", label: "Unpaid" },
                ],
              },
              {
                name: "status",
                label: "Completed",
                width: 136,
                options: [{ value: "void", label: "Voided" }],
              },
            ]}
            sorts={SALE_SORTS}
            right={<ExportButton size="tool" {...exportProps} />}
          />
          {rows.length ? (
            <SalesTable rows={rows} canManage={canManage} />
          ) : (
            <div className="border-admin-line border-t py-10">
              <EmptyState icon="search" title="No sales match these filters">
                <Link href="/sales" className="font-semibold text-forest-600 hover:underline">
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
