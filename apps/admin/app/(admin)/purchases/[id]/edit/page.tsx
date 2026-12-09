import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { loadPurchase, loadStock, loadSuppliers } from "@/lib/inventory";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/purchase-items";
import { PurchaseForm, type PurchaseFormValues } from "../../new/purchase-form";

export const metadata: Metadata = { title: "Edit purchase" };

export default async function EditPurchasePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["owner", "manager"]);
  const { id } = await params;
  const [p, suppliers, stock] = await Promise.all([loadPurchase(id), loadSuppliers(), loadStock()]);
  if (!p) notFound();

  const values: PurchaseFormValues = {
    supplierId: p.supplier_id ?? "",
    date: p.purchase_date,
    reference: p.reference ?? "",
    // A size deleted from the catalogue since leaves a catalogue line without one: kept as custom.
    // Archived items stay as they are and aren't in the form.
    lines: p.lines
      .filter((l) => !l.archived_at)
      .map((l) => {
        const catalogue = l.item_type === "catalogue" && !!l.variant_id;
        return {
          id: l.id,
          kind: catalogue ? "catalogue" : "custom",
          variantId: catalogue ? l.variant_id! : "",
          name: catalogue ? "" : l.description,
          size: catalogue ? "" : (l.size ?? ""),
          unit: l.unit ?? "piece",
          inventory: catalogue ? true : l.add_to_inventory,
          quantity: String(l.quantity),
          unitCost: String(l.unit_cost),
        };
      }),
    payment:
      p.payment_status === "partly_paid"
        ? "partly"
        : p.payment_status === "paid"
          ? "paid"
          : "unpaid",
    amountPaid: p.payment_status === "partly_paid" ? String(p.amount_paid) : "",
    paidBy: (PAYMENT_METHODS as readonly string[]).includes(p.paid_by ?? "")
      ? (p.paid_by as PaymentMethod)
      : "Bank transfer",
    delivery: p.delivery_cost ? String(p.delivery_cost) : "",
    notes: p.notes,
    bill: p.bill_path
      ? { path: p.bill_path, name: p.bill_name ?? "Bill", size: p.bill_size ?? 0 }
      : null,
  };
  const held = p.lines
    .filter((l) => l.item_type === "catalogue" && l.variant_id && !l.archived_at)
    .reduce((n, l) => n + l.quantity, 0);

  return (
    <PurchaseForm
      suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
      sizes={stock.map((r) => ({
        id: r.id,
        label: `${r.productShort} · ${r.label}`,
        short: `${r.productShort} ${r.label}`,
        unitCost: r.unitCost,
      }))}
      initialSupplier={p.supplier_id ?? ""}
      today={p.purchase_date}
      editing={{ id: p.id, number: p.number, values, held }}
    />
  );
}
