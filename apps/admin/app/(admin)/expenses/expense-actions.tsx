"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/toast";
import { buttonStyles, extraButtonStyles } from "@/components/ui";
import { deleteExpense } from "./actions";

/** Delete and Edit for the expense page header. */
export function ExpenseActions({
  expense,
}: {
  expense: { id: string; number: string; amount: string; hasReceipt: boolean };
}) {
  const [deleting, setDeleting] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <>
      <button type="button" onClick={() => setDeleting(true)} className={extraButtonStyles.danger}>
        <Icon name="trash" size={16} />
        Delete
      </button>
      <Link href={`/expenses/${expense.id}/edit`} className={buttonStyles.secondary}>
        <Icon name="edit" size={16} />
        Edit
      </Link>
      {deleting ? (
        <Dialog
          open
          onClose={() => setDeleting(false)}
          title={`Delete ${expense.number}?`}
          footer={
            <>
              <button
                type="button"
                onClick={() => setDeleting(false)}
                className={buttonStyles.secondary}
              >
                Keep expense
              </button>
              <DangerButton
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await deleteExpense(expense.id);
                    if (!r.ok) return toast.error(r.error);
                    toast.show(r.message);
                    router.push("/expenses");
                  })
                }
              >
                {pending ? "Deleting…" : "Delete expense"}
              </DangerButton>
            </>
          }
        >
          <p className="text-admin-muted m-0 leading-[1.6]">
            <strong className="text-admin-text">This can&apos;t be undone.</strong> The{" "}
            {expense.amount} expense is removed, also from your reports
            {expense.hasReceipt ? ", and the receipt photo is deleted" : ""}.
          </p>
        </Dialog>
      ) : null}
    </>
  );
}
