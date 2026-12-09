"use client";

import { cn } from "@northnectar/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { Icon } from "@/components/icon";
import { RowMenu } from "@/components/menus";
import { useToast } from "@/components/toast";
import { Field, SelectBox, buttonStyles, fieldStyles } from "@/components/ui";
import type { ItemPatch, ItemResult, ItemView } from "@/lib/item-actions";
import { PAYMENT_METHODS } from "@/lib/purchase-items";

type Edit = ItemResult & { fields?: Record<string, string> };

export interface ItemActionsProps {
  recordId: string;
  item: ItemView;
  /** "sale": a selling price and units off stock. "purchase": a unit cost and units into stock. */
  mode: "sale" | "purchase";
  /** Sizes to choose from for a catalogue item. */
  sizes: { id: string; label: string }[];
  units: readonly string[];
  /** Still to receive (sale) or to pay (purchase) on the whole record. */
  recordDue: number;
  /** Whether a catalogue item moved stock (false for sales recorded without stock). */
  movesStock: boolean;
  pay: (recordId: string, lineId: string, amount: number, paidBy: string) => Promise<ItemResult>;
  update: (recordId: string, lineId: string, patch: ItemPatch) => Promise<Edit>;
  archive: (recordId: string, lineId: string, archive: boolean) => Promise<ItemResult>;
}

const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;
const numberOf = (v: string) => Number(v.replace(/[,\s]/g, ""));

/** ⋯ menu on one item of a sale or purchase: record payment, edit, archive or restore. */
export function ItemActions(props: ItemActionsProps) {
  const { item, recordId, mode } = props;
  const [open, setOpen] = useState<"pay" | "edit" | "archive" | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const due = Math.min(item.lineTotal - item.paid, props.recordDue);
  const name = [item.name, item.size].filter(Boolean).join(" · ");

  const restore = () =>
    start(async () => {
      const r = await props.archive(recordId, item.id, false);
      if (!r.ok) return toast.error(r.error);
      toast.show(r.message);
      router.refresh();
    });

  return (
    <>
      <RowMenu
        label={`More actions for ${name}`}
        actions={
          item.archived
            ? [{ label: "Restore", onSelect: restore }]
            : [
                ...(due > 0 ? [{ label: "Record payment", onSelect: () => setOpen("pay") }] : []),
                { label: "Edit", onSelect: () => setOpen("edit") },
                { label: "Archive", danger: true, onSelect: () => setOpen("archive") },
              ]
        }
      />
      {pending ? <span className="sr-only">Saving…</span> : null}
      {open === "pay" ? (
        <PayDialog {...props} due={due} name={name} onClose={() => setOpen(null)} />
      ) : null}
      {open === "edit" ? <EditDialog {...props} name={name} onClose={() => setOpen(null)} /> : null}
      {open === "archive" ? (
        <Dialog
          open
          onClose={() => setOpen(null)}
          title={`Archive ${name}?`}
          footer={
            <>
              <button
                type="button"
                onClick={() => setOpen(null)}
                className={buttonStyles.secondary}
              >
                Keep it
              </button>
              <DangerButton
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await props.archive(recordId, item.id, true);
                    if (!r.ok) return toast.error(r.error);
                    toast.show(r.message);
                    setOpen(null);
                    router.refresh();
                  })
                }
              >
                {pending ? "Archiving…" : "Archive item"}
              </DangerButton>
            </>
          }
        >
          <div className="text-admin-muted flex flex-col gap-3 leading-[1.6]">
            <p className="m-0">
              The item stays on the {mode} greyed out, but its{" "}
              <strong className="text-admin-text">{rs(item.lineTotal)}</strong> no longer counts in
              the total or in any report. You can restore it later.
            </p>
            {item.kind === "catalogue" && item.variantId && props.movesStock ? (
              <p className="m-0">
                {mode === "sale"
                  ? `Its ${item.quantity} ${item.quantity === 1 ? "unit goes" : "units go"} back on stock.`
                  : `Its ${item.quantity} ${item.quantity === 1 ? "unit comes" : "units come"} off stock again. If some were already sold, it can't be archived.`}
              </p>
            ) : null}
            {item.paid > 0 ? (
              <p className="m-0">
                The {rs(item.paid)} {mode === "sale" ? "received" : "paid"} for it moves to the
                other items.
              </p>
            ) : null}
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

function PayDialog({
  recordId,
  item,
  mode,
  pay,
  due,
  name,
  onClose,
}: ItemActionsProps & { due: number; name: string; onClose: () => void }) {
  const [amount, setAmount] = useState(String(due));
  const [paidBy, setPaidBy] = useState<string>(mode === "sale" ? "Cash" : "Bank transfer");
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const value = Math.round(numberOf(amount) || 0);
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Record payment for ${name}`}
      note={`${rs(item.paid)} of ${rs(item.lineTotal)} ${mode === "sale" ? "received" : "paid"} · ${rs(due)} still due`}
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
                const r = await pay(recordId, item.id, Math.min(value, due), paidBy);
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
        <Field
          label={mode === "sale" ? "Amount received (Rs)" : "Amount paid (Rs)"}
          htmlFor="ipay-amount"
        >
          <input
            id="ipay-amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ""))}
            className={fieldStyles.input}
          />
        </Field>
        <Field label="Payment method" htmlFor="ipay-by">
          <SelectBox id="ipay-by" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {PAYMENT_METHODS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </SelectBox>
        </Field>
      </div>
    </Dialog>
  );
}

function EditDialog({
  recordId,
  item,
  mode,
  sizes,
  units,
  update,
  name,
  onClose,
}: ItemActionsProps & { name: string; onClose: () => void }) {
  const [variantId, setVariantId] = useState(item.variantId);
  const [itemName, setItemName] = useState(item.name);
  const [size, setSize] = useState(item.size);
  const [unit, setUnit] = useState(item.unit || "piece");
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [price, setPrice] = useState(String(item.price));
  const [cost, setCost] = useState(item.cost === null ? "" : String(item.cost));
  const [inventory, setInventory] = useState(item.inventory);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const catalogue = item.kind === "catalogue";
  const priceKey = mode === "sale" ? "unitPrice" : "unitCost";
  const total = Math.round((numberOf(quantity) || 0) * (Math.round(numberOf(price)) || 0));
  const err = (k: string) => errors[k];

  const save = () =>
    start(async () => {
      const r = await update(recordId, item.id, {
        kind: item.kind,
        variantId,
        name: itemName,
        size,
        unit,
        quantity: catalogue
          ? Math.round(numberOf(quantity) || 0)
          : Math.round((numberOf(quantity) || 0) * 1000) / 1000,
        price: Math.round(numberOf(price) || 0),
        cost: cost.trim() ? Math.round(numberOf(cost) || 0) : null,
        inventory,
      });
      if (!r.ok) {
        setErrors(r.fields ?? {});
        return toast.error(r.error);
      }
      toast.show(r.message);
      onClose();
      router.refresh();
    });

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Edit ${name}`}
      note={
        catalogue
          ? mode === "sale"
            ? "Only the difference in units changes stock."
            : "Only the difference in units changes stock. Units already sold can't be taken off."
          : "Not in the catalogue, so stock doesn't change."
      }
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
            <Icon name="check" size={16} />
            {pending ? "Saving…" : "Save item"}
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
        className="grid grid-cols-2 gap-3"
      >
        {catalogue ? (
          <div className="col-span-2">
            <Field label="Product and size" htmlFor="iedit-size" error={err("variantId")}>
              <SelectBox
                id="iedit-size"
                value={variantId}
                onChange={(e) => setVariantId(e.target.value)}
              >
                {sizes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </SelectBox>
            </Field>
          </div>
        ) : (
          <>
            <div className="col-span-2">
              <Field label="Item name" htmlFor="iedit-name" error={err("name")}>
                <input
                  id="iedit-name"
                  value={itemName}
                  maxLength={160}
                  onChange={(e) => setItemName(e.target.value)}
                  className={fieldStyles.input}
                />
              </Field>
            </div>
            <Field label="Size or packaging" htmlFor="iedit-pack" error={err("size")}>
              <input
                id="iedit-pack"
                value={size}
                maxLength={60}
                onChange={(e) => setSize(e.target.value)}
                className={fieldStyles.input}
              />
            </Field>
            <Field label="Unit" htmlFor="iedit-unit">
              <SelectBox id="iedit-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
                {[...new Set([unit, ...units])].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </SelectBox>
            </Field>
          </>
        )}
        <Field label="Quantity" htmlFor="iedit-qty" error={err("quantity")}>
          <input
            id="iedit-qty"
            inputMode="decimal"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value.replace(/[^\d.,]/g, ""))}
            className={fieldStyles.input}
          />
        </Field>
        <Field
          label={mode === "sale" ? "Unit price (Rs)" : "Unit cost (Rs)"}
          htmlFor="iedit-price"
          error={err(priceKey)}
        >
          <input
            id="iedit-price"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^\d,]/g, ""))}
            className={fieldStyles.input}
          />
        </Field>
        {!catalogue && mode === "sale" ? (
          <Field label="Your cost per unit (Rs)" htmlFor="iedit-cost" hint="Optional, for profit">
            <input
              id="iedit-cost"
              inputMode="numeric"
              value={cost}
              onChange={(e) => setCost(e.target.value.replace(/[^\d,]/g, ""))}
              className={fieldStyles.input}
            />
          </Field>
        ) : null}
        {!catalogue && mode === "purchase" ? (
          <label className="col-span-2 inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={inventory}
              onChange={(e) => setInventory(e.target.checked)}
            />
            Keep as inventory (goods to sell), not an expense
          </label>
        ) : null}
        <p className="text-admin-muted col-span-2 m-0">
          Line total <strong className="text-admin-text">{rs(total)}</strong>
          {item.paid > 0
            ? ` · ${rs(item.paid)} already ${mode === "sale" ? "received" : "paid"} for it`
            : ""}
        </p>
      </form>
    </Dialog>
  );
}
