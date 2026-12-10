"use client";

import { cn } from "@northnectar/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { useToast } from "@/components/toast";
import { buttonStyles, fieldStyles } from "@/components/ui";
import { deletePurchaseCharge, updatePurchaseCharge } from "../purchases/actions";
import { deleteExpense } from "./actions";
import type { ExpenseRowView } from "./expenses-table";

const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;

/** Edits a charge on a supplier purchase (its name and amount). The purchase total changes too. */
export function ChargeEditDialog({ row, onClose }: { row: ExpenseRowView; onClose: () => void }) {
  const delivery = row.chargeLine === null;
  const [name, setName] = useState(row.chargeName);
  const [amount, setAmount] = useState(row.amountValue.toLocaleString("en-US"));
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const value = Math.round(Number(amount.replace(/[,\s]/g, "")) || 0);
  const diff = value - row.amountValue;
  const save = () =>
    start(async () => {
      const r = await updatePurchaseCharge(row.id, row.chargeLine, name, value);
      if (!r.ok) return toast.error(r.error);
      toast.show(r.message);
      onClose();
      router.refresh();
    });
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Edit expense on ${row.number}`}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={save}
            className={cn(buttonStyles.primary, "disabled:opacity-60")}
          >
            {pending ? "Saving…" : "Save expense"}
          </button>
        </>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-[14px]"
      >
        <label className="flex flex-col gap-[6px]">
          <span className="text-[14px] font-semibold">What it was for</span>
          <input
            id="charge-name"
            value={name}
            maxLength={160}
            disabled={delivery}
            onChange={(e) => setName(e.target.value)}
            className={cn(fieldStyles.input, "disabled:bg-[#f6f6f4]")}
          />
        </label>
        <label className="flex flex-col gap-[6px]">
          <span className="text-[14px] font-semibold">Amount (Rs)</span>
          <input
            id="charge-amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ""))}
            className={fieldStyles.input}
          />
        </label>
        <p className="text-admin-muted m-0 leading-[1.6]">
          This charge is on the bill of {row.number}
          {row.supplier ? ` from ${row.supplier}` : ""}, so saving changes that purchase too
          {diff ? `: its total goes ${diff > 0 ? "up" : "down"} by ${rs(Math.abs(diff))}` : ""}.
        </p>
      </form>
    </Dialog>
  );
}

/** Deletes an expense: one added here, or a charge on a supplier purchase. */
export function DeleteRowDialog({ row, onClose }: { row: ExpenseRowView; onClose: () => void }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const charge = row.source === "purchase";
  return (
    <Dialog
      open
      onClose={onClose}
      title={charge ? `Delete this expense on ${row.number}?` : `Delete ${row.number}?`}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Keep expense
          </button>
          <DangerButton
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = charge
                  ? await deletePurchaseCharge(row.id, row.chargeLine)
                  : await deleteExpense(row.id);
                if (!r.ok) return toast.error(r.error);
                toast.show(r.message);
                onClose();
                router.refresh();
              })
            }
          >
            {pending ? "Deleting…" : "Delete expense"}
          </DangerButton>
        </>
      }
    >
      <div className="text-admin-muted flex flex-col gap-3 leading-[1.6]">
        <p className="m-0">
          <strong className="text-admin-text">This can&apos;t be undone.</strong>{" "}
          {charge ? `"${row.chargeName}"` : "The"} {row.amount} expense is removed, also from your
          reports{!charge && row.hasReceipt ? ", and the receipt photo is deleted" : ""}.
        </p>
        {charge ? (
          <p className="m-0">
            It&apos;s on the bill of {row.number}
            {row.supplier ? ` from ${row.supplier}` : ""}, so it&apos;s removed from that purchase
            too: its total and what you owe go down by {row.amount}. If the purchase is already paid
            in full, change its payment first.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
