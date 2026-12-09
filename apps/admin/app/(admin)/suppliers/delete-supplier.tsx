"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/toast";
import { buttonStyles, extraButtonStyles } from "@/components/ui";
import { deleteSupplier } from "./actions";

export function DeleteSupplierDialog({
  supplier,
  onClose,
  onDeleted,
}: {
  supplier: { id: string; name: string };
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Delete ${supplier.name}?`}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Keep supplier
          </button>
          <DangerButton
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await deleteSupplier(supplier.id);
                if (!r.ok) return toast.error(r.error);
                toast.show(`${supplier.name} deleted`);
                onDeleted();
              })
            }
          >
            {pending ? "Deleting…" : "Delete supplier"}
          </DangerButton>
        </>
      }
    >
      <p className="text-admin-muted m-0 leading-[1.6]">
        <strong className="text-admin-text">This can&apos;t be undone.</strong> The supplier has no
        purchases, so only their contact details and notes are removed.
      </p>
    </Dialog>
  );
}

/** Delete button for the supplier page (shown only for suppliers without purchases). */
export function DeleteSupplierButton({ supplier }: { supplier: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={extraButtonStyles.danger}>
        <Icon name="trash" size={16} />
        Delete
      </button>
      {open ? (
        <DeleteSupplierDialog
          supplier={supplier}
          onClose={() => setOpen(false)}
          onDeleted={() => router.push("/suppliers")}
        />
      ) : null}
    </>
  );
}
