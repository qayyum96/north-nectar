import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { categoryList } from "@/lib/expense-categories";
import { loadLinkOptions, usedCategories } from "@/lib/expenses";
import { ExpenseForm } from "../expense-form";

export const metadata: Metadata = { title: "Add expense" };

/** ?purchase=, ?sale= or ?order= (ids): opened from that page, so the link is filled in. */
export default async function NewExpensePage({
  searchParams,
}: {
  searchParams: Promise<{ purchase?: string; sale?: string; order?: string }>;
}) {
  await requireStaff(["owner", "manager"]);
  const sp = await searchParams;
  const [used, links] = await Promise.all([usedCategories(), loadLinkOptions()]);
  const wanted = sp.purchase
    ? { type: "purchase", id: sp.purchase }
    : sp.sale
      ? { type: "sale", id: sp.sale }
      : sp.order
        ? { type: "order", id: sp.order }
        : null;
  const initialLink = wanted
    ? (links.find((l) => l.type === wanted.type && l.id === wanted.id) ?? null)
    : null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  return (
    <ExpenseForm
      categories={categoryList(used)}
      links={links}
      initialLink={initialLink}
      today={today}
    />
  );
}
