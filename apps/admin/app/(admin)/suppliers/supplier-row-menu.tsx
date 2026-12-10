"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RowMenu } from "@/components/menus";
import { DeleteSupplierDialog } from "./delete-supplier";

export function SupplierRowMenu({
  id,
  name,
  whatsapp,
  purchases,
}: {
  id: string;
  name: string;
  whatsapp: string | null;
  /** Suppliers with purchases can't be deleted. */
  purchases: number;
}) {
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  return (
    <>
      <RowMenu
        label={`More actions for ${name}`}
        actions={[
          { label: "View", href: `/suppliers/${id}` },
          { label: "Edit", href: `/suppliers/${id}?edit=1` },
          { label: "Record purchase", href: `/purchases/new?supplier=${id}` },
          ...(whatsapp
            ? [{ label: "WhatsApp", onSelect: () => window.open(whatsapp, "_blank", "noopener") }]
            : []),
          ...(purchases === 0
            ? [{ label: "Delete", danger: true, onSelect: () => setDeleting(true) }]
            : []),
        ]}
      />
      {deleting ? (
        <DeleteSupplierDialog
          supplier={{ id, name }}
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            setDeleting(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
