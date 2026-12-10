"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/toast";
import { buttonStyles, extraButtonStyles } from "@/components/ui";
import { deletePurchase } from "./actions";

export interface PurchaseRef {
  id: string;
  number: string;
  /** Catalogue units it added to stock. */
  units: number;
  hasBill: boolean;
}

export function DeletePurchaseDialog({
  purchase,
  onClose,
  onDeleted,
}: {
  purchase: PurchaseRef;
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
      title={`Delete ${purchase.number}?`}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Keep purchase
          </button>
          <DangerButton
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await deletePurchase(purchase.id);
                if (!r.ok) return toast.error(r.error);
                toast.show(`Purchase ${purchase.number} deleted`);
                onDeleted();
              })
            }
          >
            {pending ? "Deleting…" : "Delete purchase"}
          </DangerButton>
        </>
      }
    >
      <div className="text-admin-muted flex flex-col gap-3 leading-[1.6]">
        <p className="m-0">
          <strong className="text-admin-text">This can&apos;t be undone.</strong> The purchase, its
          items and payments are removed, also from the supplier&apos;s totals and your reports
          {purchase.hasBill ? ", and the bill photo is deleted" : ""}.
        </p>
        {purchase.units > 0 ? (
          <p className="m-0">
            The{" "}
            <strong className="text-admin-text">
              {purchase.units.toLocaleString("en-US")} {purchase.units === 1 ? "unit" : "units"}
            </strong>{" "}
            it added come off stock again. If some were already sold, it can&apos;t be deleted: edit
            it instead.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

/** Edit and Delete for the purchase page header. */
export function PurchaseActions({ purchase }: { purchase: PurchaseRef }) {
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  return (
    <>
      <button type="button" onClick={() => setDeleting(true)} className={extraButtonStyles.danger}>
        <Icon name="trash" size={16} />
        Delete
      </button>
      <Link href={`/purchases/${purchase.id}/edit`} className={buttonStyles.secondary}>
        <Icon name="edit" size={16} />
        Edit
      </Link>
      {deleting ? (
        <DeletePurchaseDialog
          purchase={purchase}
          onClose={() => setDeleting(false)}
          onDeleted={() => router.push("/purchases")}
        />
      ) : null}
    </>
  );
}
