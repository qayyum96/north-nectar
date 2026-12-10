import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { categoryList } from "@/lib/expense-categories";
import { usedCategories } from "@/lib/expenses";
import { ExpenseForm } from "../expense-form";

export const metadata: Metadata = { title: "Add expense" };

export default async function NewExpensePage() {
  await requireStaff(["owner", "manager"]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  return <ExpenseForm categories={categoryList(await usedCategories())} today={today} />;
}
