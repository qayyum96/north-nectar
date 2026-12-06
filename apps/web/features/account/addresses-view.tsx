"use client";

import { PlusIcon } from "@northnectar/ui/icons";
import { useCallback, useEffect, useState } from "react";
import { formatMobile } from "@/lib/commerce/phone";
import { AccountCard, AccountHeading } from "./account-shell";
import { AddressForm } from "./address-form";
import {
  addressLine,
  deleteAddress,
  loadAddresses,
  makeDefaultAddress,
  saveAddress,
  type AddressInput,
  type SavedAddress,
} from "./data";

const MAX = 10;

/** The customer's saved addresses (the default one first). */
export function useAddresses() {
  const [addresses, setAddresses] = useState<SavedAddress[] | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    try {
      setAddresses(await loadAddresses());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    let active = true;
    loadAddresses()
      .then((a) => active && setAddresses(a))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);
  return { addresses, failed, reload };
}

/** Name, phone and address, as on a parcel label. */
export function AddressSummary({ address }: { address: SavedAddress }) {
  return (
    <div className="flex flex-col gap-1 text-[15px] leading-[1.55] text-[#4d4a40]">
      <span className="font-bold text-ink">{address.fullName}</span>
      <span>{addressLine(address)}</span>
      <span>{formatMobile(address.phone)}</span>
    </div>
  );
}

export function AddressesView() {
  const { addresses, failed, reload } = useAddresses();
  // null = list, "new" = adding, an id = editing that address.
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async (input: AddressInput, id?: string): Promise<string | null> => {
    try {
      await saveAddress(input, id);
      await reload();
      setEditing(null);
      return null;
    } catch (e) {
      return e instanceof Error && e.message.startsWith("You can save")
        ? e.message
        : "We couldn't save this address. Please try again.";
    }
  };

  const act = async (id: string, action: () => Promise<void>, failure: string) => {
    setBusy(id);
    setError(null);
    try {
      await action();
      await reload();
    } catch {
      setError(failure);
    } finally {
      setBusy(null);
      setConfirmDelete(null);
    }
  };

  const count = addresses?.length ?? 0;
  const editingAddress = addresses?.find((a) => a.id === editing);

  return (
    <>
      <AccountHeading
        title="Addresses"
        text="Your default address fills in at checkout, so ordering takes seconds."
        action={
          editing === null && addresses && count < MAX ? (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-forest-600 px-5 text-[15px] font-bold text-white hover:bg-forest-700"
            >
              <PlusIcon size={18} aria-hidden="true" />
              Add address
            </button>
          ) : null
        }
      />

      {error ? (
        <p
          role="alert"
          className="m-0 mb-4 rounded-[12px] bg-[#fdecea] px-4 py-3 text-[15px] text-[#8f1d14]"
        >
          {error}
        </p>
      ) : null}

      {editing !== null ? (
        <AccountCard>
          <h2 className="m-0 mb-4 text-[20px] font-bold text-ink">
            {editing === "new" ? "New address" : "Edit address"}
          </h2>
          <AddressForm
            key={editing}
            initial={editingAddress}
            showDefault={editing === "new" ? count > 0 : !editingAddress?.isDefault}
            onCancel={() => setEditing(null)}
            onSave={(input) => save(input, editing === "new" ? undefined : editing)}
          />
        </AccountCard>
      ) : failed ? (
        <AccountCard>We couldn&apos;t load your addresses. Please refresh the page.</AccountCard>
      ) : !addresses ? (
        <div aria-busy="true" className="grid gap-3 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-[170px] animate-pulse rounded-[18px] bg-[#efe7d6]" />
          ))}
        </div>
      ) : count === 0 ? (
        <AccountCard className="text-[15px] leading-[1.6] text-[#4d4a40]">
          <p className="m-0 font-bold text-ink">No saved addresses yet.</p>
          <p className="m-0 mt-1">Add your home or office address to check out faster.</p>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="mt-4 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-forest-600 px-5 text-[15px] font-bold text-white hover:bg-forest-700"
          >
            <PlusIcon size={18} aria-hidden="true" />
            Add address
          </button>
        </AccountCard>
      ) : (
        <>
          <ul className="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
            {addresses.map((a) => (
              <li key={a.id}>
                <AccountCard className="flex h-full flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[16px] font-bold text-ink">{a.label}</span>
                    {a.isDefault ? (
                      <span className="rounded-full bg-[#eef6ea] px-2 py-[2px] text-[12px] font-bold text-forest-700">
                        Default
                      </span>
                    ) : null}
                  </div>
                  <AddressSummary address={a} />
                  <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 border-t border-[#f1ebdd] pt-3 text-[14px] font-bold">
                    {confirmDelete === a.id ? (
                      <>
                        <span className="text-[#8a4513]">Delete this address?</span>
                        <button
                          type="button"
                          disabled={busy === a.id}
                          onClick={() =>
                            act(a.id, () => deleteAddress(a.id), "We couldn't delete this address.")
                          }
                          className="cursor-pointer text-[#b42318] underline disabled:opacity-60"
                        >
                          {busy === a.id ? "Deleting…" : "Yes, delete"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          className="cursor-pointer text-ink underline"
                        >
                          Keep it
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditing(a.id)}
                          className="cursor-pointer text-forest-600 hover:underline"
                        >
                          Edit
                        </button>
                        {!a.isDefault ? (
                          <button
                            type="button"
                            disabled={busy === a.id}
                            onClick={() =>
                              act(
                                a.id,
                                () => makeDefaultAddress(a.id),
                                "We couldn't change your default address.",
                              )
                            }
                            className="cursor-pointer text-forest-600 hover:underline disabled:opacity-60"
                          >
                            {busy === a.id ? "Saving…" : "Make default"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(a.id)}
                          className="cursor-pointer text-[#8a4513] hover:underline"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </AccountCard>
              </li>
            ))}
          </ul>
          {count >= MAX ? (
            <p className="m-0 mt-3 text-[14px] text-[#6a665a]">
              You&apos;ve saved {MAX} addresses, the most we keep. Delete one to add another.
            </p>
          ) : null}
        </>
      )}
    </>
  );
}
