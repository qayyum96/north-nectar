import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { loadStock } from "@/lib/inventory";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/purchase-items";
import { loadSale } from "@/lib/sales";
import { SaleForm, type SaleFormValues } from "../../new/sale-form";

export const metadata: Metadata = { title: "Edit sale" };

const text = (n: number) => (n ? String(n) : "");

export default async function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["owner", "manager"]);
  const { id } = await params;
  const [s, stock] = await Promise.all([loadSale(id), loadStock()]);
  if (!s) notFound();
  if (s.status === "void") redirect(`/sales/${s.id}`);

  // Units this sale holds per size: they count as available again while it is edited.
  const held = new Map<string, number>();
  if (s.stock_applied)
    for (const l of s.lines)
      if (l.item_type === "catalogue" && l.variant_id && !l.archived_at)
        held.set(l.variant_id, (held.get(l.variant_id) ?? 0) + l.quantity);

  const values: SaleFormValues = {
    channel: s.channel,
    date: s.sale_date,
    customerName: s.customer_name ?? "",
    customerPhone: s.customer_phone ?? "",
    city: s.city ?? "",
    reference: s.reference ?? "",
    // A size deleted from the catalogue since leaves a catalogue line without one: kept as custom.
    // Archived items stay as they are and aren't in the form.
    lines: s.lines
      .filter((l) => !l.archived_at)
      .map((l) => ({
        id: l.id,
        kind: l.item_type === "catalogue" && l.variant_id ? "catalogue" : "custom",
        variantId: l.item_type === "catalogue" ? (l.variant_id ?? "") : "",
        name: l.item_type === "catalogue" && l.variant_id ? "" : l.description,
        size: l.item_type === "catalogue" ? "" : (l.size ?? ""),
        unit: l.unit ?? "piece",
        quantity: String(l.quantity),
        unitPrice: String(l.unit_price),
        unitCost: l.item_type === "custom" && l.unit_cost !== null ? String(l.unit_cost) : "",
      })),
    discount: text(s.discount),
    delivery: text(s.delivery_fee),
    payment: s.payment_status === "partly_paid" ? "partly" : s.payment_status,
    amountPaid: s.payment_status === "partly_paid" ? String(s.amount_paid) : "",
    paidBy: (PAYMENT_METHODS as readonly string[]).includes(s.paid_by ?? "")
      ? (s.paid_by as PaymentMethod)
      : "Cash",
    notes: s.notes,
  };

  return (
    <SaleForm
      sizes={stock.map((r) => ({
        id: r.id,
        label: `${r.productShort} · ${r.label}`,
        short: `${r.productShort} ${r.label}`,
        price: r.price,
        available: r.available + (held.get(r.id) ?? 0),
      }))}
      today={s.sale_date}
      initialChannel={s.channel}
      editing={{
        id: s.id,
        number: s.number,
        values,
        held: s.stock_applied ? [...held.values()].reduce((a, b) => a + b, 0) : null,
      }}
    />
  );
}
