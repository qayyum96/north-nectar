"use client";

import { cn } from "@northnectar/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/toast";
import { Field, SelectBox, buttonStyles, extraButtonStyles, fieldStyles } from "@/components/ui";
import { PAYMENT_METHODS } from "@/lib/purchase-items";
import { deleteSale, recordSalePayment, voidSale } from "./actions";

export interface SaleRef {
  id: string;
  number: string;
  due: number;
  void?: boolean;
  /** False when it was recorded without changing stock. */
  stockApplied?: boolean;
}

export function SalePaymentDialog({ sale, onClose }: { sale: SaleRef; onClose: () => void }) {
  const [amount, setAmount] = useState(String(sale.due));
  const [paidBy, setPaidBy] = useState("Cash");
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const value = Math.round(Number(amount.replace(/[,\s]/g, "")) || 0);
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Record payment for ${sale.number}`}
      note={`Still to receive Rs ${sale.due.toLocaleString("en-US")}`}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Cancel
          </button>
          <button
            type="button"
            disabled={pending || value <= 0}
            className={cn(buttonStyles.primary, "disabled:opacity-60")}
            onClick={() =>
              start(async () => {
                const r = await recordSalePayment(sale.id, Math.min(value, sale.due), paidBy);
                if (!r.ok) return toast.error(r.error);
                toast.show(r.message);
                onClose();
                router.refresh();
              })
            }
          >
            <Icon name="check" size={16} />
            Save payment
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount received (Rs)" htmlFor="spay-amount">
          <input
            id="spay-amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ""))}
            className={fieldStyles.input}
          />
        </Field>
        <Field label="Payment method" htmlFor="spay-by">
          <SelectBox id="spay-by" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {PAYMENT_METHODS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </SelectBox>
        </Field>
      </div>
    </Dialog>
  );
}

export function VoidSaleDialog({ sale, onClose }: { sale: SaleRef; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Void ${sale.number}?`}
      note="Any units it took off stock go back, and it no longer counts in sales totals. The record is kept, marked void."
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Keep sale
          </button>
          <button
            type="button"
            disabled={pending}
            className={cn(extraButtonStyles.danger, "disabled:opacity-60")}
            onClick={() =>
              start(async () => {
                const r = await voidSale(sale.id, reason);
                if (!r.ok) return toast.error(r.error);
                toast.show(r.message);
                onClose();
                router.refresh();
              })
            }
          >
            Void sale
          </button>
        </>
      }
    >
      <Field label="Reason" htmlFor="void-reason">
        <input
          id="void-reason"
          value={reason}
          maxLength={300}
          placeholder="e.g. Entered twice, customer returned everything"
          onChange={(e) => setReason(e.target.value)}
          className={fieldStyles.input}
        />
      </Field>
    </Dialog>
  );
}

export function DeleteSaleDialog({
  sale,
  onClose,
  onDeleted,
}: {
  sale: SaleRef;
  onClose: () => void;
  /** Runs once it is gone; the caller refreshes or leaves the page. */
  onDeleted: () => void;
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Delete ${sale.number}?`}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Keep sale
          </button>
          <DangerButton
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await deleteSale(sale.id);
                if (!r.ok) return toast.error(r.error);
                toast.show(`Sale ${sale.number} deleted`);
                onDeleted();
              })
            }
          >
            {pending ? "Deleting…" : "Delete sale"}
          </DangerButton>
        </>
      }
    >
      <div className="text-admin-muted flex flex-col gap-3 leading-[1.6]">
        <p className="m-0">
          <strong className="text-admin-text">This can&apos;t be undone.</strong> The sale and its
          items are removed, also from your sales totals and reports.
        </p>
        <p className="m-0">
          {sale.void
            ? "It was voided, so its units are already back on stock."
            : sale.stockApplied === false
              ? "It was recorded without changing stock, so stock stays as it is."
              : "Any catalogue items it took off stock go back on stock."}{" "}
          To keep a record instead, void it.
        </p>
      </div>
    </Dialog>
  );
}

/** Buttons for the sale page header. */
export function SaleActions({ sale, canManage }: { sale: SaleRef; canManage: boolean }) {
  const [open, setOpen] = useState<"pay" | "void" | "delete" | null>(null);
  const router = useRouter();
  if (!canManage) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen("delete")} className={extraButtonStyles.danger}>
        <Icon name="trash" size={16} />
        Delete
      </button>
      {sale.void ? null : (
        <>
          <button
            type="button"
            onClick={() => setOpen("void")}
            className={extraButtonStyles.danger}
          >
            Void sale
          </button>
          <Link href={`/sales/${sale.id}/edit`} className={buttonStyles.secondary}>
            <Icon name="edit" size={16} />
            Edit
          </Link>
        </>
      )}
      {!sale.void && sale.due > 0 ? (
        <button type="button" onClick={() => setOpen("pay")} className={buttonStyles.primary}>
          <Icon name="plus" size={16} />
          Record payment
        </button>
      ) : null}
      {open === "pay" ? <SalePaymentDialog sale={sale} onClose={() => setOpen(null)} /> : null}
      {open === "void" ? <VoidSaleDialog sale={sale} onClose={() => setOpen(null)} /> : null}
      {open === "delete" ? (
        <DeleteSaleDialog
          sale={sale}
          onClose={() => setOpen(null)}
          onDeleted={() => router.push("/sales")}
        />
      ) : null}
    </>
  );
}
