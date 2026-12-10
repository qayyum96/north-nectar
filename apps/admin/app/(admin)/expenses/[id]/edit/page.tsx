import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { categoryList } from "@/lib/expense-categories";
import { linkOf, loadExpense, loadLinkOptions, usedCategories } from "@/lib/expenses";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/purchase-items";
import { ExpenseForm } from "../../expense-form";

export const metadata: Metadata = { title: "Edit expense" };

export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["owner", "manager"]);
  const { id } = await params;
  const [e, used, links] = await Promise.all([
    loadExpense(id),
    usedCategories(),
    loadLinkOptions(),
  ]);
  if (!e) notFound();
  const current = linkOf(e);
  const link = current
    ? (links.find((l) => l.type === current.type && l.id === current.id) ?? {
        ...current,
        label: "",
      })
    : null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  return (
    <ExpenseForm
      categories={categoryList(used)}
      links={links}
      today={today}
      editing={{
        id: e.id,
        number: e.number,
        values: {
          date: e.expense_date,
          category: e.category,
          description: e.description,
          amount: e.amount.toLocaleString("en-US"),
          paidFrom: (PAYMENT_METHODS as readonly string[]).includes(e.paid_from)
            ? (e.paid_from as PaymentMethod)
            : "Cash",
          paidTo: e.paid_to,
          paidBy: e.paid_by,
          notes: e.notes,
          receipt: e.receipt_path
            ? { path: e.receipt_path, name: e.receipt_name ?? "Receipt", size: e.receipt_size ?? 0 }
            : null,
          link,
        },
      }}
    />
  );
}
