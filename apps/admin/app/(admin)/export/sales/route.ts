import { getCurrentStaff } from "@/lib/auth";
import { exportColumns, exportIds, exportRange } from "@/lib/export-range";
import { dateLabel } from "@/lib/format";
import { loadStock } from "@/lib/inventory";
import { CHANNEL_LABEL } from "@/lib/sale-channels";
import { filterSales, loadSales, parseSaleFilters } from "@/lib/sales";
import { type Cell, exportResponse, parseFormat } from "@/lib/table-export";

const COLUMNS = [
  "number",
  "date",
  "channel",
  "customer",
  "phone",
  "city",
  "reference",
  "item",
  "type",
  "sku",
  "qty",
  "price",
  "line",
  "discount",
  "delivery",
  "total",
  "paid",
  "outstanding",
  "status",
  "method",
] as const;
const HEADERS: Record<(typeof COLUMNS)[number], string> = {
  number: "Sale",
  date: "Date",
  channel: "Channel",
  customer: "Customer",
  phone: "Phone",
  city: "City",
  reference: "Receipt or order no.",
  item: "Item",
  type: "Item type",
  sku: "SKU",
  qty: "Quantity",
  price: "Unit price (PKR)",
  line: "Line total (PKR)",
  discount: "Discount (PKR)",
  delivery: "Delivery charged (PKR)",
  total: "Sale total (PKR)",
  paid: "Amount received (PKR)",
  outstanding: "Outstanding (PKR)",
  status: "Payment",
  method: "Payment method",
};
const PAY = { paid: "Paid", partly_paid: "Partly paid", unpaid: "Unpaid" } as const;

/** One row per sale line; the sale's own figures repeat on each of its lines. */
export async function GET(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff) return new Response("Not allowed", { status: 403 });
  const params = new URL(request.url).searchParams;
  const cols = exportColumns(params, COLUMNS);
  const range = exportRange(params);
  const ids = new Set(exportIds(params));
  const [sales, stock] = await Promise.all([loadSales(), loadStock()]);
  const skuOf = new Map(stock.map((s) => [s.id, s.sku]));
  const list = filterSales(sales, parseSaleFilters(Object.fromEntries(params))).filter((s) => {
    if (ids.size) return ids.has(s.id);
    const d = new Date(`${s.sale_date}T00:00:00+05:00`).toISOString();
    return (!range.from || d >= range.from) && (!range.to || d < range.to);
  });
  const rows = list.flatMap((s) =>
    s.lines.map((l) =>
      cols.map((c): Cell => {
        switch (c) {
          case "number":
            return s.number;
          case "date":
            return dateLabel(s.sale_date);
          case "channel":
            return CHANNEL_LABEL[s.channel];
          case "customer":
            return s.customer_name ?? "";
          case "phone":
            return s.customer_phone ?? "";
          case "city":
            return s.city ?? "";
          case "reference":
            return s.reference ?? "";
          case "item":
            // Custom items as "Name size", so the file imports back as the same item.
            return l.item_type === "custom" && l.size
              ? `${l.description} ${l.size}`
              : l.description;
          case "type":
            return l.item_type === "catalogue" ? "Catalogue" : "Custom";
          case "sku":
            return (l.variant_id && skuOf.get(l.variant_id)) || "";
          case "qty":
            return l.quantity;
          case "price":
            return l.unit_price;
          case "line":
            return l.line_total;
          case "discount":
            return s.discount;
          case "delivery":
            return s.delivery_fee;
          case "total":
            return s.total;
          case "paid":
            return s.amount_paid;
          case "outstanding":
            return s.outstanding;
          case "status":
            return s.status === "void" ? "Void" : PAY[s.payment_status];
          case "method":
            return s.paid_by ?? "";
        }
      }),
    ),
  );
  return exportResponse(
    {
      title: `Other sales · ${range.label}`,
      slug: "sales",
      header: cols.map((c) => HEADERS[c]),
      rows,
      numeric: (
        ["qty", "price", "line", "discount", "delivery", "total", "paid", "outstanding"] as const
      )
        .map((c) => cols.indexOf(c))
        .filter((i) => i >= 0),
    },
    parseFormat(params.get("format")),
  );
}
