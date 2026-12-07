import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { loadStock } from "@/lib/inventory";
import { parseChannel } from "@/lib/sale-channels";
import { SaleForm } from "./sale-form";

export const metadata: Metadata = { title: "Record sale" };

export default async function NewSalePage({
  searchParams,
}: {
  searchParams: Promise<{ channel?: string }>;
}) {
  await requireStaff();
  const { channel = "" } = await searchParams;
  const stock = await loadStock();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  return (
    <SaleForm
      sizes={stock.map((r) => ({
        id: r.id,
        label: `${r.productShort} · ${r.label}`,
        short: `${r.productShort} ${r.label}`,
        price: r.price,
        available: r.available,
      }))}
      today={today}
      initialChannel={parseChannel(channel) ?? "store"}
    />
  );
}
