"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { RowMenu } from "@/components/menus";
import { useToast } from "@/components/toast";
import { buttonStyles } from "@/components/ui";
import { deleteVoucher, setVoucherActive } from "./actions";
import type { VoucherCatalog } from "./scope-picker";
import { VoucherDialog, type VoucherFormValues } from "./voucher-dialog";

export function VoucherRowMenu({
  id,
  code,
  active,
  used,
  initial,
  catalog,
}: {
  catalog: VoucherCatalog;
  id: string;
  code: string;
  active: boolean;
  used: number;
  initial: VoucherFormValues;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();

  const run = (action: () => ReturnType<typeof deleteVoucher>) =>
    start(async () => {
      const result = await action();
      setConfirming(false);
      if (!result.ok) return toast.error(result.error);
      toast.show(result.message);
      router.refresh();
    });

  return (
    <>
      <RowMenu
        label={`More actions for ${code}`}
        actions={[
          { label: "Edit", onSelect: () => setEditing(true) },
          {
            label: active ? "Pause" : "Turn on",
            onSelect: () => run(() => setVoucherActive(id, !active)),
          },
          {
            label: "Copy code",
            onSelect: () =>
              void navigator.clipboard?.writeText(code).then(() => toast.show("Code copied")),
          },
          ...(used === 0
            ? [
                {
                  label: "Delete",
                  danger: true,
                  onSelect: () => setConfirming(true),
                },
              ]
            : []),
        ]}
      />
      {confirming ? (
        <Dialog
          open
          onClose={() => setConfirming(false)}
          title={`Delete ${code}?`}
          footer={
            <>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className={buttonStyles.secondary}
              >
                Keep it
              </button>
              <DangerButton disabled={pending} onClick={() => run(() => deleteVoucher(id))}>
                {pending ? "Deleting…" : "Delete voucher"}
              </DangerButton>
            </>
          }
        >
          <p className="text-admin-muted m-0 leading-[1.6]">
            Customers won&apos;t be able to use <strong className="text-admin-text">{code}</strong>{" "}
            any more, and it disappears from their accounts. This can&apos;t be undone.
          </p>
        </Dialog>
      ) : null}
      {editing ? (
        <VoucherDialog
          open
          onClose={() => setEditing(false)}
          catalog={catalog}
          id={id}
          initial={initial}
          used={used}
        />
      ) : null}
    </>
  );
}
