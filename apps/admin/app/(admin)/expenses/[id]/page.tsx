import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Card, CardHeader, PageBody, PageHeader, buttonStyles } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { dateLabel, dateTimeLabel, formatPkr } from "@/lib/format";
import { LINK_TYPE_LABEL, linkHref } from "@/lib/expense-links";
import { linkOf, loadExpense } from "@/lib/expenses";
import Link from "next/link";
import { ExpenseActions } from "../expense-actions";

export const metadata: Metadata = { title: "Expense" };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-admin-muted">{label}</span>
      <span className="text-right font-semibold">{children}</span>
    </div>
  );
}

export default async function ExpensePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["owner", "manager"]);
  const { id } = await params;
  const e = await loadExpense(id);
  if (!e) notFound();
  const link = linkOf(e);
  const edited = Date.parse(e.updated_at) - Date.parse(e.created_at) > 60_000;

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Inventory" },
          { label: "Expenses", href: "/expenses" },
          { label: e.number },
        ]}
        title={e.number}
        subtitle={`${dateLabel(e.expense_date)} · ${e.category}${e.description ? ` · ${e.description}` : ""}`}
        actions={
          <>
            <ExpenseActions
              expense={{
                id: e.id,
                number: e.number,
                amount: formatPkr(e.amount),
                hasReceipt: !!e.receipt_path,
              }}
            />
            {e.receipt_path ? (
              <a
                href={`/expenses/${e.id}/receipt`}
                target="_blank"
                rel="noopener"
                className={buttonStyles.secondary}
              >
                <Icon name="image" size={16} />
                Receipt
              </a>
            ) : null}
          </>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-start gap-4">
          <Card className="min-w-0 flex-[2_1_480px]">
            <CardHeader title="Expense" />
            <div className="flex flex-col gap-2">
              <Row label="Date paid">{dateLabel(e.expense_date)}</Row>
              <Row label="Category">{e.category}</Row>
              <Row label="What it was for">{e.description || "—"}</Row>
              <Row label="Related to">
                {link ? (
                  <Link href={linkHref(link)} className="text-forest-600 hover:underline">
                    {link.number}{" "}
                    <span className="text-admin-muted font-normal">
                      · {LINK_TYPE_LABEL[link.type]}
                    </span>
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              <div className="border-admin-line-soft flex justify-between border-t pt-2 text-[15px] font-bold">
                <span>Amount</span>
                <span>{formatPkr(e.amount)}</span>
              </div>
            </div>
          </Card>
          <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
            <Card>
              <CardHeader title="Payment" />
              <div className="flex flex-col gap-2">
                <Row label="Paid with">{e.paid_from}</Row>
                <Row label="Paid to">{e.paid_to || "—"}</Row>
                {e.paid_by ? <Row label="Paid by">{e.paid_by}</Row> : null}
              </div>
            </Card>
            {e.notes ? (
              <Card>
                <CardHeader title="Notes" />
                <p className="text-admin-muted m-0 whitespace-pre-line">{e.notes}</p>
              </Card>
            ) : null}
            <Card>
              <CardHeader title="Record" />
              <div className="text-admin-muted flex flex-col gap-1 text-[14px]">
                <span>
                  Added {dateTimeLabel(e.created_at)}
                  {e.actor?.name ? ` by ${e.actor.name}` : ""}
                </span>
                {edited ? <span>Last changed {dateTimeLabel(e.updated_at)}</span> : null}
              </div>
            </Card>
          </div>
        </div>
      </PageBody>
    </>
  );
}
