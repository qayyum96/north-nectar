import "server-only";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { monthStartPk, prevMonthStartPk } from "./inventory";
import { cleanSearch } from "./orders";
import { SALE_CHANNELS, type SaleChannel } from "./sale-channels";

type Supabase = Awaited<ReturnType<typeof createClient>>;
const one = (sp: Record<string, string | string[] | undefined>, k: string) => {
  const v = sp[k];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};

export interface SaleLine {
  id: string;
  item_type: "catalogue" | "custom";
  variant_id: string | null;
  /** Catalogue: "Product · size". Custom: the item name. */
  description: string;
  size: string | null;
  unit: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
  /** Cost per unit when sold, for profit (null when not known). */
  unit_cost: number | null;
  sort_order: number;
  /** Part of the sale's received money that is for this item. */
  amount_paid: number;
  /** Archived: shown on the sale only, left out of its total, stock and every report. */
  archived_at: string | null;
}

export interface SaleRow {
  id: string;
  number: string;
  sale_date: string;
  channel: SaleChannel;
  customer_name: string | null;
  customer_phone: string | null;
  city: string | null;
  reference: string | null;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  amount_paid: number;
  paid_by: string | null;
  payment_status: "paid" | "partly_paid" | "unpaid";
  outstanding: number;
  status: "completed" | "void";
  /** False for imported past sales that didn't change stock. */
  stock_applied: boolean;
  void_reason: string | null;
  voided_at: string | null;
  notes: string;
  import_id: string | null;
  created_at: string;
  lines: SaleLine[];
}

export const SALE_COLUMNS = "*, lines:sale_lines(*)";

/**
 * Lines in their saved order; quantity is numeric(14,3) so make sure it's a number. Archived items
 * are left out unless asked for (only the sale's own page shows them).
 */
const sortLines = (s: SaleRow, archived = false): SaleRow => ({
  ...s,
  lines: [...s.lines]
    .filter((l) => archived || !l.archived_at)
    .map((l) => ({ ...l, quantity: Number(l.quantity) }))
    .sort((a, b) => a.sort_order - b.sort_order),
});

/** Throws when they can't be read: totals must never silently leave sales out. */
export async function loadSales(
  supabase?: Supabase,
  opts: { from?: string; to?: string; completedOnly?: boolean } = {},
): Promise<SaleRow[]> {
  const db = supabase ?? (await createClient());
  const data = await fetchAll<SaleRow>((a, b) => {
    let q = db.from("sales").select(SALE_COLUMNS);
    if (opts.from) q = q.gte("sale_date", opts.from);
    if (opts.to) q = q.lt("sale_date", opts.to);
    if (opts.completedOnly) q = q.eq("status", "completed");
    return q
      .order("sale_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(a, b);
  });
  return data.map((s) => sortLines(s));
}

export async function loadSale(id: string): Promise<SaleRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("sales").select(SALE_COLUMNS).eq("id", id).maybeSingle();
  return data ? sortLines(data as SaleRow, true) : null;
}

/* ----------------------------------------------------------------------------------------------
 * List filters
 * -------------------------------------------------------------------------------------------- */

export interface SaleFilters {
  q: string;
  channel: "" | SaleChannel;
  pay: "" | "paid" | "partly" | "unpaid";
  status: "" | "void";
  sort: "new" | "old" | "high";
}

export const SALE_SORTS = [
  { value: "new", label: "Newest first" },
  { value: "old", label: "Oldest first" },
  { value: "high", label: "Total: high to low" },
];

export function parseSaleFilters(sp: Record<string, string | string[] | undefined>): SaleFilters {
  const channel = one(sp, "channel");
  const pay = one(sp, "pay");
  const sort = one(sp, "sort");
  return {
    q: cleanSearch(one(sp, "q")).toLowerCase(),
    channel: (SALE_CHANNELS as readonly string[]).includes(channel) ? (channel as SaleChannel) : "",
    pay: pay === "paid" || pay === "partly" || pay === "unpaid" ? pay : "",
    status: one(sp, "status") === "void" ? "void" : "",
    sort: sort === "old" || sort === "high" ? sort : "new",
  };
}

export function filterSales(rows: SaleRow[], f: SaleFilters) {
  const out = rows.filter((s) => {
    // Voided sales only show when asked for.
    if (f.status === "void" ? s.status !== "void" : s.status === "void") return false;
    if (f.channel && s.channel !== f.channel) return false;
    if (f.pay === "paid" && s.payment_status !== "paid") return false;
    if (f.pay === "partly" && s.payment_status !== "partly_paid") return false;
    if (f.pay === "unpaid" && s.payment_status !== "unpaid") return false;
    if (f.q) {
      const hay = [
        s.number,
        s.reference,
        s.customer_name,
        s.customer_phone,
        s.city,
        ...s.lines.map((l) => `${l.description} ${l.size ?? ""}`),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(f.q)) return false;
    }
    return true;
  });
  if (f.sort === "old") out.reverse();
  if (f.sort === "high") out.sort((a, b) => b.total - a.total);
  return out;
}

/** "Sea Buckthorn Berries" + "250g × 3 · Loose honey 1kg × 2.5". */
export function saleItems(s: SaleRow): { title: string; sub: string; custom: number } {
  if (s.lines.length === 0) return { title: "No items", sub: "", custom: 0 };
  const names = [...new Set(s.lines.map((l) => l.description.split(" · ")[0]!))];
  const title = names.length === 1 ? names[0]! : `${names[0]} and ${names.length - 1} more`;
  const sub = s.lines
    .map((l) => {
      const q = l.quantity.toLocaleString("en-US", { maximumFractionDigits: 3 });
      return l.item_type === "catalogue"
        ? `${l.size ?? l.description.split(" · ")[1] ?? ""} × ${q}`
        : `${l.size ? `${l.size} ` : ""}× ${q}`;
    })
    .join(" · ");
  return { title, sub, custom: s.lines.filter((l) => l.item_type === "custom").length };
}

/** Figures above the sales table (completed sales only). */
export function saleKpis(all: SaleRow[], now = new Date()) {
  const done = all.filter((s) => s.status === "completed");
  const monthStart = monthStartPk(now);
  const prevStart = prevMonthStartPk(now);
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "Asia/Karachi" });
  const at = (s: SaleRow) => new Date(`${s.sale_date}T00:00:00+05:00`);
  const inMonth = done.filter((s) => at(s) >= monthStart);
  const inPrev = done.filter((s) => at(s) >= prevStart && at(s) < monthStart);
  const month = inMonth.reduce((s, x) => s + x.total, 0);
  const prev = inPrev.reduce((s, x) => s + x.total, 0);
  const owing = done.filter((s) => s.outstanding > 0);
  const byChannel = SALE_CHANNELS.map((c) => ({
    channel: c,
    total: inMonth.filter((s) => s.channel === c).reduce((n, s) => n + s.total, 0),
  })).sort((a, b) => b.total - a.total);
  return {
    monthStart,
    prevStart,
    monthName,
    month,
    monthCount: inMonth.length,
    change: prev > 0 ? Math.round(((month - prev) / prev) * 100) : null,
    owed: owing.reduce((s, x) => s + x.outstanding, 0),
    owingCount: owing.length,
    units: inMonth
      .flatMap((s) => s.lines.filter((l) => l.item_type === "catalogue"))
      .reduce((n, l) => n + l.quantity, 0),
    topChannel: byChannel[0] && byChannel[0].total > 0 ? byChannel[0] : null,
  };
}

/**
 * A sale in the shape the dashboard and reports use for orders. Sales have a date but no time,
 * so they count at midday Pakistan time on that date.
 */
export function saleAsOrder(s: SaleRow) {
  return {
    id: s.id,
    number: s.number,
    channel: s.channel as string,
    total: s.total,
    subtotal: s.subtotal,
    discount: s.discount,
    fulfilment_status: "delivered",
    created_at: `${s.sale_date}T12:00:00+05:00`,
    // Store sales without a city happened at the Rawalpindi store.
    shipping_address: {
      city: s.city ?? (s.channel === "store" ? "Rawalpindi" : undefined),
      fullName: s.customer_name ?? undefined,
    },
    lines: s.lines.map((l) => {
      const [name, label] =
        l.item_type === "catalogue"
          ? [l.description.split(" · ")[0]!, l.size ?? l.description.split(" · ")[1] ?? ""]
          : [l.description, l.size ?? ""];
      return {
        variant_id: l.variant_id,
        name,
        variant_label: label,
        image: null as string | null,
        /** Not a catalogue size: left out of unit counts (it may be kg or boxes). */
        custom: l.item_type === "custom",
        quantity: l.quantity,
        line_total: l.line_total,
        unit_cost: l.unit_cost,
      };
    }),
  };
}
