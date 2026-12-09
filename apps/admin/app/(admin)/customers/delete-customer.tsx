"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/toast";
import { buttonStyles, extraButtonStyles } from "@/components/ui";
import { deleteCustomer } from "./actions";

export function DeleteCustomerDialog({
  customer,
  onClose,
  onDeleted,
}: {
  customer: { id: string; name: string };
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Delete ${customer.name}?`}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Keep customer
          </button>
          <DangerButton
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await deleteCustomer(customer.id);
                if (!r.ok) return toast.error(r.error);
                toast.show(`${customer.name} deleted`);
                onDeleted();
              })
            }
          >
            {pending ? "Deleting…" : "Delete customer"}
          </DangerButton>
        </>
      }
    >
      <p className="text-admin-muted m-0 leading-[1.6]">
        <strong className="text-admin-text">This can&apos;t be undone.</strong> Their contact
        details, address and notes are removed. They have no orders. If they order again later, they
        are added back automatically.
      </p>
    </Dialog>
  );
}

/** Delete button for the customer page (shown only for customers without orders). */
export function DeleteCustomerButton({ customer }: { customer: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={extraButtonStyles.danger}>
        <Icon name="trash" size={16} />
        Delete
      </button>
      {open ? (
        <DeleteCustomerDialog
          customer={customer}
          onClose={() => setOpen(false)}
          onDeleted={() => router.push("/customers")}
        />
      ) : null}
    </>
  );
}
