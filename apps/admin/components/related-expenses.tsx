import Link from "next/link";
import { Card, CardHeader } from "@/components/ui";
import type { LinkType } from "@/lib/expense-links";
import { loadLinkedExpenses } from "@/lib/expenses";
import { dateLabel, formatPkr } from "@/lib/format";
import { Icon } from "./icon";

const WORD: Record<LinkType, string> = { purchase: "purchase", sale: "sale", order: "order" };

/**
 * Expenses added for this purchase, sale or order (a transport company, a courier bill…), with a
 * link to add one. They're counted in Expenses only: this record's totals don't change.
 * Owners and managers only (the caller checks the role).
 */
export async function RelatedExpenses({ type, id }: { type: LinkType; id: string }) {
  const list = await loadLinkedExpenses(type, id);
  const total = list.reduce((s, e) => s + e.amount, 0);
  return (
    <Card>
      <CardHeader
        title="Related expenses"
        action={
          <Link
            href={`/expenses/new?${type}=${id}`}
            className="inline-flex items-center gap-1 text-[14px] font-semibold text-forest-600 hover:underline"
          >
            <Icon name="plus" size={14} />
            Add expense
          </Link>
        }
      />
      {list.length ? (
        <div className="flex flex-col">
          {list.map((e) => (
            <Link
              key={e.id}
              href={`/expenses/${e.id}`}
              className="border-admin-line-soft flex items-start justify-between gap-3 border-t py-2 first:border-t-0 hover:bg-[#fafaf9]"
            >
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold">
                  <span className="text-forest-600">{e.number}</span> · {e.category}
                </span>
                <span className="text-admin-muted truncate text-[14px]">
                  {[dateLabel(e.expense_date), e.description, e.paid_to && `to ${e.paid_to}`]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="font-semibold whitespace-nowrap">{formatPkr(e.amount)}</span>
            </Link>
          ))}
          <div className="border-admin-line-soft flex justify-between border-t pt-2 font-bold">
            <span>Total</span>
            <span>{formatPkr(total)}</span>
          </div>
          <p className="text-admin-muted m-0 pt-2 text-[14px]">
            Counted in Expenses. This {WORD[type]}&apos;s total doesn&apos;t change.
          </p>
        </div>
      ) : (
        <p className="text-admin-muted m-0 text-[14px]">
          None yet. Add one when you pay someone else for this {WORD[type]}, e.g. transport or a
          courier.
        </p>
      )}
    </Card>
  );
}
