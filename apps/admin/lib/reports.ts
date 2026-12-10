import "server-only";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import type { DashboardRange } from "./dashboard";
import { PURCHASE_CATEGORY } from "./expense-categories";
import { loadStock } from "./inventory";
import { CHANNEL_LABEL, ORDER_CHANNEL_LABEL, type SaleChannel } from "./sale-channels";
import { loadSales, saleAsOrder } from "./sales";
import { addDays, dayLabel, startOfDayPk } from "./time";

export type ReportTab = "sales" | "purchases" | "profit" | "products";
export const REPORT_TABS: { key: ReportTab; label: string }[] = [
  { key: "sales", label: "Sales" },
  { key: "purchases", label: "Purchases" },
  { key: "profit", label: "Profit" },
  { key: "products", label: "Product performance" },
];

/** A website order, or a sale from another channel in the same shape (see saleAsOrder). */
interface OrderRow {
  /** online or admin for orders; store, wholesale, whatsapp or marketplace for other sales. */
  channel: string;
  total: number;
  subtotal: number;
  discount: number;
  fulfilment_status: string;
  created_at: string;
  shipping_address: { city?: string } | null;
  lines: {
    variant_id: string | null;
    name: string;
    variant_label: string;
    quantity: number;
    line_total: number;
    unit_cost: number | null;
    /** Other sales: an item that isn't a catalogue size. */
    custom?: boolean;
  }[];
}

/** Units of catalogue sizes (custom items may be kg or boxes, so they aren't added in). */
const unitsOf = (o: OrderRow) => o.lines.reduce((s, l) => s + (l.custom ? 0 : l.quantity), 0);

interface PurchaseRow {
  total: number;
  amount_paid: number;
  purchase_date: string;
  supplier_id: string | null;
  supplier: { name: string } | null;
  delivery_cost: number;
  lines: {
    variant_id: string | null;
    item_type: "catalogue" | "custom";
    add_to_inventory: boolean;
    quantity: number;
    line_total: number;
  }[];
}

export interface Week {
  label: string;
  start: Date;
  end: Date;
  /** "light" before the selected period, "dark" inside it, "latest" for the current week. */
  tone: "light" | "dark" | "latest";
}

const pct = (now: number, before: number) =>
  before > 0 ? Math.round(((now - before) / before) * 1000) / 10 : null;

export async function loadReports(range: DashboardRange, now = new Date()) {
  const supabase = await createClient();
  const end = addDays(startOfDayPk(now), 1);
  const weeks: Week[] = Array.from({ length: 12 }, (_, k) => {
    const start = addDays(end, -7 * (12 - k));
    const wEnd = addDays(end, -7 * (11 - k));
    return {
      label: dayLabel(start),
      start,
      end: wEnd,
      tone: k === 11 ? "latest" : start >= range.start && start < range.end ? "dark" : "light",
    };
  });
  const from = new Date(Math.min(range.prevStart.getTime(), weeks[0]!.start.getTime()));
  const dayKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d);

  // Every page of rows: Supabase returns at most 1,000 per request.
  const until = new Date(Math.max(range.end.getTime(), end.getTime()));
  const [webOrders, otherSales, purchaseRows, allPurchases, stock, expenseRows] = await Promise.all(
    [
      fetchAll<Omit<OrderRow, "channel"> & { source: string }>((a, b) =>
        supabase
          .from("orders")
          .select(
            "source, total, subtotal, discount, fulfilment_status, created_at, shipping_address, lines:order_lines(variant_id, name, variant_label, quantity, line_total, unit_cost)",
          )
          .neq("fulfilment_status", "cancelled")
          .gte("created_at", from.toISOString())
          .lt("created_at", until.toISOString())
          .order("created_at")
          .order("id")
          .range(a, b),
      ),
      // Store, wholesale, WhatsApp and marketplace sales count with the orders (voided ones don't).
      loadSales(supabase, { from: dayKey(from), to: dayKey(until), completedOnly: true }),
      fetchAll<PurchaseRow>((a, b) =>
        supabase
          .from("purchases")
          .select(
            "total, amount_paid, delivery_cost, purchase_date, supplier_id, supplier:suppliers(name), lines:purchase_lines(variant_id, item_type, add_to_inventory, quantity, line_total, archived_at)",
          )
          .gte("purchase_date", dayKey(from))
          .order("id")
          .range(a, b),
      ),
      fetchAll<{ total: number; amount_paid: number; supplier_id: string | null }>((a, b) =>
        supabase
          .from("purchases")
          .select("total, amount_paid, supplier_id")
          .order("id")
          .range(a, b),
      ),
      loadStock(),
      // Running costs from the Expenses page (rent, packaging, ads…), by the date paid.
      fetchAll<{ expense_date: string; category: string; amount: number }>((a, b) =>
        supabase
          .from("expenses")
          .select("expense_date, category, amount")
          .gte("expense_date", dayKey(from))
          .order("id")
          .range(a, b),
      ),
    ],
  );
  const orders: OrderRow[] = [
    ...webOrders.map(({ source, ...o }) => ({
      ...o,
      channel: source === "admin" ? "admin" : "online",
    })),
    ...otherSales.map(saleAsOrder),
  ].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  // Archived purchase items don't count anywhere.
  const purchases = purchaseRows.map((p) => ({
    ...p,
    lines: p.lines.filter((l) => !(l as { archived_at?: string | null }).archived_at),
  }));
  const owing = allPurchases.filter((p) => p.amount_paid < p.total);
  const sizeName = new Map(stock.map((s) => [s.id, `${s.product} · ${s.label}`]));
  const shortName = new Map(stock.map((s) => [s.id, `${s.productShort} ${s.label}`]));

  const inPeriod = (iso: string, a: Date, b: Date) => {
    const t = Date.parse(iso);
    return t >= a.getTime() && t < b.getTime();
  };
  const cur = orders.filter((o) => inPeriod(o.created_at, range.start, range.end));
  const prev = orders.filter((o) => inPeriod(o.created_at, range.prevStart, range.start));
  const pDate = (p: PurchaseRow) => `${p.purchase_date}T00:00:00+05:00`;
  const curP = purchases.filter((p) => inPeriod(pDate(p), range.start, range.end));
  const prevP = purchases.filter((p) => inPeriod(pDate(p), range.prevStart, range.start));

  // ---- Sales
  const sum = (list: OrderRow[]) => list.reduce((s, o) => s + o.total, 0);
  const gross = sum(cur);
  const grossPrev = sum(prev);
  const aov = cur.length ? Math.round(gross / cur.length) : 0;
  const aovPrev = prev.length ? Math.round(grossPrev / prev.length) : 0;
  const returned = cur.filter((o) => o.fulfilment_status === "returned");
  const cities = new Map<string, { orders: number; units: number; sales: number }>();
  for (const o of cur) {
    const city = o.shipping_address?.city?.trim() || "Unknown";
    const c = cities.get(city) ?? { orders: 0, units: 0, sales: 0 };
    c.orders++;
    c.units += unitsOf(o);
    c.sales += o.total;
    cities.set(city, c);
  }
  const channels = new Map<string, { orders: number; units: number; sales: number }>();
  for (const o of cur) {
    const c = channels.get(o.channel) ?? { orders: 0, units: 0, sales: 0 };
    c.orders++;
    c.units += unitsOf(o);
    c.sales += o.total;
    channels.set(o.channel, c);
  }
  const channelLabel = (c: string) =>
    CHANNEL_LABEL[c as SaleChannel] ??
    ORDER_CHANNEL_LABEL[c as keyof typeof ORDER_CHANNEL_LABEL] ??
    c;
  const weekly = <T>(items: T[], date: (x: T) => string, value: (x: T) => number) =>
    weeks.map((w) =>
      items.filter((x) => inPeriod(date(x), w.start, w.end)).reduce((s, x) => s + value(x), 0),
    );

  // ---- Products and profit (by size)
  const bySize = (list: OrderRow[]) => {
    const m = new Map<
      string,
      {
        key: string;
        label: string;
        units: number;
        revenue: number;
        cost: number;
        costKnown: boolean;
        custom: boolean;
      }
    >();
    for (const o of list)
      for (const l of o.lines) {
        const key = l.variant_id ?? `${l.custom ? "custom|" : ""}${l.name}|${l.variant_label}`;
        const r = m.get(key) ?? {
          key,
          label:
            (l.variant_id && sizeName.get(l.variant_id)) ||
            [l.name, l.variant_label].filter(Boolean).join(" · "),
          units: 0,
          revenue: 0,
          cost: 0,
          costKnown: true,
          custom: !!l.custom,
        };
        r.units += l.quantity;
        r.revenue += l.line_total;
        if (l.unit_cost === null) r.costKnown = false;
        else r.cost += l.unit_cost * l.quantity;
        m.set(key, r);
      }
    return [...m.values()];
  };
  // Profit and product figures leave out returned (refunded) orders; Sales shows them as Returns.
  const kept = (o: OrderRow) => o.fulfilment_status !== "returned";
  const curKept = cur.filter(kept);
  const prevKept = prev.filter(kept);
  const sizes = bySize(curKept);
  const sizesPrev = bySize(prevKept);
  const sized = (r: { custom: boolean; units: number }) => (r.custom ? 0 : r.units);
  const units = sizes.reduce((s, r) => s + sized(r), 0);
  const unitsPrev = sizesPrev.reduce((s, r) => s + sized(r), 0);
  const costKnown = sizes.every((r) => r.costKnown);
  const cogs = sizes.reduce((s, r) => s + r.cost, 0);
  const revenue = curKept.reduce((s, o) => s + o.subtotal - o.discount, 0);
  const profit = revenue - cogs;
  const prevCostKnown = sizesPrev.every((r) => r.costKnown);
  const revenuePrev = prevKept.reduce((s, o) => s + o.subtotal - o.discount, 0);
  const profitPrev = revenuePrev - sizesPrev.reduce((s, r) => s + r.cost, 0);
  const margin = revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : null;
  const marginPrev = revenuePrev > 0 ? Math.round((profitPrev / revenuePrev) * 1000) / 10 : null;
  const best = sizes.filter((r) => !r.custom).sort((a, b) => b.units - a.units)[0];
  const activeSizes = stock.filter((s) => s.productStatus === "active");
  const soldBy = new Map(sizes.map((r) => [r.key, r.units]));
  const slowest = [...activeSizes].sort(
    (a, b) => (soldBy.get(a.id) ?? 0) - (soldBy.get(b.id) ?? 0) || a.available - b.available,
  )[0];
  const available = activeSizes.reduce((s, r) => s + r.available, 0);
  const lineProfit = (o: OrderRow) =>
    o.lines.reduce((s, l) => s + l.line_total - (l.unit_cost ?? 0) * l.quantity, 0) - o.discount;

  // ---- Expenses: the Expenses page, plus expense items and delivery on supplier purchases.
  const eDate = (e: { expense_date: string }) => `${e.expense_date}T00:00:00+05:00`;
  const curE = expenseRows.filter((e) => inPeriod(eDate(e), range.start, range.end));
  const prevE = expenseRows.filter((e) => inPeriod(eDate(e), range.prevStart, range.start));
  const onPurchases = (p: PurchaseRow) =>
    p.delivery_cost +
    p.lines
      .filter((l) => l.item_type === "custom" && !l.add_to_inventory)
      .reduce((n, l) => n + l.line_total, 0);
  const expensesOf = (es: typeof expenseRows, ps: PurchaseRow[]) =>
    es.reduce((s, e) => s + e.amount, 0) + ps.reduce((s, p) => s + onPurchases(p), 0);
  const expenses = expensesOf(curE, curP);
  const expensesPrev = expensesOf(prevE, prevP);
  const net = profit - expenses;
  const netPrev = profitPrev - expensesPrev;
  const byCategory = new Map<string, { count: number; amount: number }>();
  const addCat = (k: string, amount: number) => {
    if (amount <= 0) return;
    const c = byCategory.get(k) ?? { count: 0, amount: 0 };
    c.count++;
    c.amount += amount;
    byCategory.set(k, c);
  };
  for (const e of curE) addCat(e.category, e.amount);
  for (const p of curP) {
    addCat(PURCHASE_CATEGORY, p.delivery_cost);
    for (const l of p.lines)
      if (l.item_type === "custom" && !l.add_to_inventory) addCat(PURCHASE_CATEGORY, l.line_total);
  }
  const weeklyExpenses = weekly(expenseRows, eDate, (e) => e.amount);
  const weeklyOnPurchases = weekly(purchases, pDate, onPurchases);

  // ---- Purchases
  const pTotal = curP.reduce((s, p) => s + p.total, 0);
  // Catalogue sizes only: custom items (honey from a new supplier, cargo…) aren't units of stock.
  const productLines = (list: PurchaseRow[]) =>
    list.flatMap((p) => p.lines.filter((l) => l.item_type === "catalogue" && l.variant_id));
  const split = { catalogue: 0, customInventory: 0, expenses: 0, delivery: 0 };
  for (const p of curP) {
    split.delivery += p.delivery_cost;
    for (const l of p.lines) {
      if (l.item_type === "catalogue") split.catalogue += l.line_total;
      else if (l.add_to_inventory) split.customInventory += l.line_total;
      else split.expenses += l.line_total;
    }
  }
  const pUnits = productLines(curP).reduce((s, l) => s + l.quantity, 0);
  const avgCost = (list: PurchaseRow[]) => {
    const ls = productLines(list);
    const u = ls.reduce((s, l) => s + l.quantity, 0);
    return u ? Math.round(ls.reduce((s, l) => s + l.line_total, 0) / u) : null;
  };
  const suppliers = new Map<
    string,
    { name: string; purchases: number; units: number; total: number }
  >();
  for (const p of curP) {
    const key = p.supplier_id ?? "none";
    const s = suppliers.get(key) ?? {
      name: p.supplier?.name ?? "No supplier",
      purchases: 0,
      units: 0,
      total: 0,
    };
    s.purchases++;
    s.units += p.lines
      .filter((l) => l.item_type === "catalogue")
      .reduce((n, l) => n + l.quantity, 0);
    s.total += p.total;
    suppliers.set(key, s);
  }

  return {
    weeks,
    sales: {
      gross,
      grossChange: pct(gross, grossPrev),
      orders: cur.length,
      ordersChange: pct(cur.length, prev.length),
      aov,
      aovChange: pct(aov, aovPrev),
      returnsTotal: returned.reduce((s, o) => s + o.total, 0),
      returnsCount: returned.length,
      weekly: weekly(
        orders,
        (o) => o.created_at,
        (o) => o.total,
      ),
      byChannel: [...channels.entries()]
        .map(([channel, v]) => ({ channel, label: channelLabel(channel), ...v }))
        .sort((a, b) => b.sales - a.sales),
      byCity: [...cities.entries()]
        .map(([city, v]) => ({ city, ...v }))
        .sort((a, b) => b.sales - a.sales),
    },
    purchases: {
      total: pTotal,
      split,
      count: curP.length,
      units: pUnits,
      unpaid: owing.reduce((s, p) => s + p.total - p.amount_paid, 0),
      unpaidSuppliers: new Set(owing.map((p) => p.supplier_id)).size,
      avgCost: avgCost(curP),
      avgCostChange: (() => {
        const a = avgCost(curP);
        const b = avgCost(prevP);
        return a !== null && b ? pct(a, b) : null;
      })(),
      weekly: weekly(purchases, pDate, (p) => p.total),
      bySupplier: [...suppliers.values()].sort((a, b) => b.total - a.total),
    },
    profit: {
      revenue,
      cogs,
      profit,
      profitChange: costKnown && prevCostKnown ? pct(profit, profitPrev) : null,
      margin,
      marginChange:
        margin !== null && marginPrev !== null && costKnown && prevCostKnown
          ? Math.round((margin - marginPrev) * 10) / 10
          : null,
      costKnown,
      missingCosts: sizes.filter((r) => !r.costKnown).length,
      expenses,
      expensesChange: pct(expenses, expensesPrev),
      net,
      netChange: costKnown && prevCostKnown && netPrev > 0 ? pct(net, netPrev) : null,
      netMargin: revenue > 0 ? Math.round((net / revenue) * 1000) / 10 : null,
      // Net profit by week: profit on sales, less that week's expenses.
      weekly: weekly(orders.filter(kept), (o) => o.created_at, lineProfit).map(
        (v, i) => v - weeklyExpenses[i]! - weeklyOnPurchases[i]!,
      ),
      byCategory: [...byCategory.entries()]
        .map(([category, v]) => ({
          category,
          ...v,
          share: expenses > 0 ? Math.round((v.amount / expenses) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.amount - a.amount),
      byProduct: sizes
        .map((r) => ({
          label: r.label,
          units: r.units,
          revenue: r.revenue,
          profit: r.costKnown ? r.revenue - r.cost : null,
        }))
        .sort((a, b) => (b.profit ?? -1) - (a.profit ?? -1)),
    },
    products: {
      units,
      unitsChange: pct(units, unitsPrev),
      best: best
        ? { name: (best.key && shortName.get(best.key)) || best.label, units: best.units }
        : null,
      slowest: slowest
        ? {
            name: shortName.get(slowest.id) ?? slowest.label,
            units: soldBy.get(slowest.id) ?? 0,
            out: slowest.available <= 0,
          }
        : null,
      sellThrough: units + available > 0 ? Math.round((units / (units + available)) * 100) : null,
      weekly: weekly(orders.filter(kept), (o) => o.created_at, unitsOf),
      byProduct: [
        ...sizes.map((r) => ({
          label: r.label,
          units: r.units,
          revenue: r.revenue,
          stockLeft: stock.find((s) => s.id === r.key)?.available ?? null,
        })),
        ...activeSizes
          .filter((s) => !soldBy.has(s.id))
          .map((s) => ({
            label: `${s.product} · ${s.label}`,
            units: 0,
            revenue: 0,
            stockLeft: s.available,
          })),
      ].sort((a, b) => b.units - a.units),
    },
  };
}

export type Reports = Awaited<ReturnType<typeof loadReports>>;

/** "?tab=profit&range=7d" (the defaults, Sales and 30 days, are left out). */
export function reportQuery(p: {
  tab?: string;
  range?: string;
  from?: string;
  to?: string;
}): string {
  const q = new URLSearchParams();
  if (p.tab && p.tab !== "sales") q.set("tab", p.tab);
  if (p.range) q.set("range", p.range);
  if (p.range === "custom") {
    if (p.from) q.set("from", p.from);
    if (p.to) q.set("to", p.to);
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}
