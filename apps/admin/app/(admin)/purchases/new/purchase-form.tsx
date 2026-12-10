"use client";

import { cn, formatPkr } from "@northnectar/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/toast";
import {
  Card,
  CardHeader,
  PageBody,
  PageHeader,
  SelectBox,
  buttonStyles,
  fieldStyles,
} from "@/components/ui";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { SupplierDialog } from "../../suppliers/supplier-dialog";
import { recordPurchase, updatePurchase } from "../actions";
import { PAYMENT_METHODS, PURCHASE_UNITS, type PaymentMethod } from "@/lib/purchase-items";

export interface PickSize {
  id: string;
  label: string;
  short: string;
  unitCost: number | null;
}

/**
 * A catalogue line (a size from the catalogue: adds to its stock) or a custom line (anything else,
 * e.g. honey from a new supplier, packaging, cargo: recorded on the purchase only).
 */
export interface Line {
  key: string;
  /** The saved item, when editing. */
  id?: string;
  kind: "catalogue" | "custom";
  variantId: string;
  name: string;
  size: string;
  unit: string;
  /** Custom lines: goods kept as inventory, or an expense. */
  inventory: boolean;
  quantity: string;
  unitCost: string;
}

const RED = "border-[#d92d20]";
const num = (v: string) => Math.round(Number(v.replace(/[,\s]/g, "")) || 0);
/** Custom quantities may have decimals (2.5 kg). */
const qtyOf = (l: Line) =>
  l.kind === "custom"
    ? Math.round((Number(l.quantity.replace(/[,\s]/g, "")) || 0) * 1000) / 1000
    : num(l.quantity);
const lineTotal = (l: Line) => Math.round(qtyOf(l) * num(l.unitCost));
const newLine = (kind: Line["kind"]): Line => ({
  key: crypto.randomUUID(),
  kind,
  variantId: "",
  name: "",
  size: "",
  unit: "piece",
  // Goods by default; cargo, carton or delivery charges are switched off on purpose.
  inventory: true,
  quantity: "",
  unitCost: "",
});
const isBlank = (l: Line) =>
  l.kind === "catalogue"
    ? !l.variantId && !l.quantity && !l.unitCost
    : !l.name && !l.size && !l.quantity && !l.unitCost;

/** A saved purchase in the form's terms, for editing it. */
export interface PurchaseFormValues {
  supplierId: string;
  date: string;
  reference: string;
  lines: Omit<Line, "key">[];
  payment: "paid" | "partly" | "unpaid";
  amountPaid: string;
  paidBy: PaymentMethod;
  delivery: string;
  notes: string;
  bill: { path: string; name: string; size: number } | null;
}

export function PurchaseForm({
  suppliers,
  sizes,
  initialSupplier,
  today,
  editing,
}: {
  suppliers: { id: string; name: string }[];
  sizes: PickSize[];
  initialSupplier: string;
  today: string;
  /** An existing purchase. `held`: catalogue units it added to stock. */
  editing?: { id: string; number: string; values: PurchaseFormValues; held: number };
}) {
  const v0 = editing?.values;
  const [supplierList, setSupplierList] = useState(suppliers);
  const [supplierId, setSupplierId] = useState(v0?.supplierId ?? initialSupplier);
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [date, setDate] = useState(v0?.date ?? today);
  const [reference, setReference] = useState(v0?.reference ?? "");
  const [lines, setLines] = useState<Line[]>(() =>
    v0?.lines.length
      ? v0.lines.map((l) => ({ ...l, key: crypto.randomUUID() }))
      : [newLine("catalogue")],
  );
  const [payment, setPayment] = useState<"paid" | "partly" | "unpaid">(v0?.payment ?? "paid");
  const [amountPaid, setAmountPaid] = useState(v0?.amountPaid ?? "");
  const [paidBy, setPaidBy] = useState<PaymentMethod>(v0?.paidBy ?? "Bank transfer");
  const [delivery, setDelivery] = useState(v0?.delivery ?? "");
  const [notes, setNotes] = useState(v0?.notes ?? "");
  const [bill, setBill] = useState<{ path: string; name: string; size: number } | null>(
    v0?.bill ?? null,
  );
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const router = useRouter();

  const byId = new Map(sizes.map((s) => [s.id, s]));
  const itemsTotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const total = itemsTotal + num(delivery);
  const stocked = lines.filter((l) => l.kind === "catalogue" && l.variantId && num(l.quantity) > 0);
  const units = stocked.reduce((s, l) => s + num(l.quantity), 0);
  const customCount = lines.filter((l) => l.kind === "custom" && !isBlank(l)).length;
  const paid = payment === "paid" ? total : payment === "unpaid" ? 0 : num(amountPaid);
  const outstanding = Math.max(0, total - paid);

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const uploadBill = async (f: File) => {
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(f.type))
      return toast.error("Use a JPG, PNG or PDF file.");
    if (f.size > 10 * 1024 * 1024) return toast.error("The bill must be under 10 MB.");
    setUploading(true);
    try {
      const safe = f.name.replace(/[^\w.-]+/g, "-").slice(-80);
      const path = `${new Date().getFullYear()}/${crypto.randomUUID()}-${safe}`;
      const { error } = await createBrowserSupabase()
        .storage.from("bills")
        .upload(path, f, { contentType: f.type });
      if (error) throw new Error(error.message);
      setBill({ path, name: f.name, size: f.size });
    } catch (e) {
      toast.error(e instanceof Error ? `Upload failed: ${e.message}` : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const save = () =>
    start(async () => {
      // Empty rows are left out; errors come back by position, so map them to the rows shown.
      const sent = lines.map((l, i) => ({ l, i })).filter(({ l }) => !isBlank(l));
      const input = {
        supplierId,
        date,
        reference,
        lines: sent.map(({ l }) =>
          l.kind === "catalogue"
            ? {
                kind: "catalogue" as const,
                id: l.id,
                variantId: l.variantId,
                quantity: qtyOf(l),
                unitCost: num(l.unitCost),
              }
            : {
                kind: "custom" as const,
                id: l.id,
                name: l.name,
                size: l.size,
                unit: l.unit,
                inventory: l.inventory,
                quantity: qtyOf(l),
                unitCost: num(l.unitCost),
              },
        ),
        deliveryCost: num(delivery),
        payment,
        amountPaid: num(amountPaid),
        paidBy,
        notes,
        bill,
      };
      const result = editing
        ? await updatePurchase(editing.id, input)
        : await recordPurchase(input);
      if (!result.ok) {
        const fields: Record<string, string> = {};
        for (const [k, msg] of Object.entries(result.fields ?? {})) {
          const m = /^lines\.(\d+)\.(.+)$/.exec(k);
          const row = m ? sent[Number(m[1])]?.i : undefined;
          fields[m && row !== undefined ? `lines.${row}.${m[2]}` : k] = msg;
        }
        setErrors(fields);
        return toast.error(result.error);
      }
      if (editing) {
        toast.show(result.message);
        router.push(`/purchases/${editing.id}`);
        return;
      }
      toast.show(result.message, { label: "View stock", onClick: () => router.push("/stock") });
      router.push("/purchases");
    });

  const summary = stocked
    .map((l) => {
      const s = byId.get(l.variantId);
      return s ? `${num(l.quantity).toLocaleString("en-US")} × ${s.short}` : "";
    })
    .filter(Boolean);

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Inventory" },
          { label: "Purchases", href: "/purchases" },
          ...(editing
            ? [{ label: editing.number, href: `/purchases/${editing.id}` }, { label: "Edit" }]
            : [{ label: "New purchase" }]),
        ]}
        title={editing ? `Edit ${editing.number}` : "Record purchase"}
        subtitle={
          editing
            ? "Only the difference in units changes stock. Units that were already sold can't be taken off again."
            : "Catalogue items add to stock and record the cost for profit. Custom items are recorded on the purchase only."
        }
        actions={
          <>
            <Link
              href={editing ? `/purchases/${editing.id}` : "/purchases"}
              className={buttonStyles.secondary}
            >
              Cancel
            </Link>
            <button
              type="button"
              disabled={pending || uploading}
              onClick={save}
              className={cn(buttonStyles.primary, "disabled:opacity-60")}
            >
              <Icon name="check" size={16} />
              {pending ? "Saving…" : editing ? "Save changes" : "Save purchase"}
            </button>
          </>
        }
      />
      <PageBody>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex flex-wrap items-start gap-4"
        >
          <div className="flex min-w-0 flex-[2_1_560px] flex-col gap-4">
            <Card>
              <CardHeader title="Purchase details" />
              <div className="grid grid-cols-1 gap-[14px] md:grid-cols-3">
                <div className="flex flex-col gap-[6px]">
                  <label htmlFor="pu-supplier" className="text-[14px] font-semibold">
                    Supplier
                  </label>
                  <SelectBox
                    id="pu-supplier"
                    value={supplierId}
                    onChange={(e) =>
                      e.target.value === "__new"
                        ? setAddingSupplier(true)
                        : setSupplierId(e.target.value)
                    }
                    className={errors.supplierId ? RED : undefined}
                  >
                    <option value="">Choose a supplier</option>
                    {supplierList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                    <option value="__new">+ Add a new supplier</option>
                  </SelectBox>
                  {errors.supplierId ? (
                    <span className="text-[14px] text-[#b42318]">{errors.supplierId}</span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-[6px]">
                  <label htmlFor="pu-date" className="text-[14px] font-semibold">
                    Purchase date
                  </label>
                  <input
                    id="pu-date"
                    type="date"
                    value={date}
                    max={today}
                    onChange={(e) => setDate(e.target.value)}
                    className={fieldStyles.input}
                  />
                </div>
                <div className="flex flex-col gap-[6px]">
                  <label htmlFor="pu-ref" className="text-[14px] font-semibold">
                    Bill or reference no.
                  </label>
                  <input
                    id="pu-ref"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Optional"
                    className={fieldStyles.input}
                  />
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Items" />
              <div className="overflow-x-auto">
                <div className="min-w-[560px]">
                  <div className="text-admin-muted grid grid-cols-[2fr_90px_120px_120px_36px] gap-[10px] border-b border-[#e3e3e3] py-[10px] text-[14px] font-semibold">
                    <span>Product and size</span>
                    <span>Quantity</span>
                    <span>Unit cost</span>
                    <span className="text-right">Line total</span>
                    <span />
                  </div>
                  {lines.map((l, i) => {
                    const err = (k: string) => errors[`lines.${i}.${k}`];
                    const clear = (...keys: string[]) =>
                      setErrors((e) => {
                        const next = { ...e };
                        for (const k of keys) delete next[`lines.${i}.${k}`];
                        return next;
                      });
                    const qtyAndCost = (
                      <>
                        <span className="flex flex-col gap-1">
                          <input
                            aria-label={`Quantity ${i + 1}`}
                            inputMode={l.kind === "custom" ? "decimal" : "numeric"}
                            value={l.quantity}
                            onChange={(e) => {
                              setLine(i, {
                                quantity: e.target.value.replace(
                                  l.kind === "custom" ? /[^\d.,]/g : /[^\d,]/g,
                                  "",
                                ),
                              });
                              clear("quantity");
                            }}
                            className={cn(fieldStyles.input, err("quantity") && RED)}
                          />
                          {err("quantity") ? (
                            <span className="text-[13px] text-[#b42318]">{err("quantity")}</span>
                          ) : null}
                        </span>
                        <input
                          aria-label={`Unit cost ${i + 1}`}
                          inputMode="numeric"
                          value={l.unitCost}
                          onChange={(e) => {
                            setLine(i, { unitCost: e.target.value.replace(/[^\d,]/g, "") });
                            clear("unitCost");
                          }}
                          className={cn(fieldStyles.input, err("unitCost") && RED)}
                        />
                        <span className="pt-[10px] text-right font-semibold whitespace-nowrap">
                          {formatPkr(lineTotal(l))}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove item ${i + 1}`}
                          disabled={lines.length === 1}
                          onClick={() => {
                            setLines((ls) => ls.filter((_, j) => j !== i));
                            setErrors({});
                          }}
                          className="text-admin-muted mt-[6px] grid size-7 cursor-pointer place-items-center rounded-[6px] border-0 bg-transparent hover:text-[#b42318] disabled:opacity-30"
                        >
                          <Icon name="x" size={14} />
                        </button>
                      </>
                    );
                    if (l.kind === "catalogue")
                      return (
                        <div
                          key={l.key}
                          className="grid grid-cols-[2fr_90px_120px_120px_36px] items-start gap-[10px] border-b border-[#f0f0ee] py-[10px]"
                        >
                          <span className="flex flex-col gap-1">
                            <SelectBox
                              aria-label={`Item ${i + 1}`}
                              value={l.variantId}
                              onChange={(e) => {
                                const s = byId.get(e.target.value);
                                setLine(i, {
                                  variantId: e.target.value,
                                  unitCost:
                                    l.unitCost || (s?.unitCost != null ? String(s.unitCost) : ""),
                                });
                                clear("variantId");
                              }}
                              className={err("variantId") ? RED : undefined}
                            >
                              <option value="">Choose a product and size</option>
                              {sizes.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.label}
                                </option>
                              ))}
                            </SelectBox>
                            {err("variantId") ? (
                              <span className="text-[13px] text-[#b42318]">{err("variantId")}</span>
                            ) : null}
                          </span>
                          {qtyAndCost}
                        </div>
                      );
                    return (
                      <div
                        key={l.key}
                        className="grid grid-cols-[2fr_90px_120px_120px_36px] items-start gap-[10px] border-b border-[#f0f0ee] bg-[#fbf8f1] py-[10px] shadow-[inset_3px_0_0_#c9a24a]"
                      >
                        <span className="flex flex-col gap-2 pl-[10px]">
                          <span className="flex items-center gap-2">
                            <span className="inline-flex h-[22px] shrink-0 items-center rounded-full bg-[#f3e6c4] px-2 text-[12px] font-bold tracking-[0.02em] whitespace-nowrap text-[#6b4e10] uppercase">
                              Custom item
                            </span>
                            <span className="text-admin-muted text-[13px]">
                              Not in the catalogue · stock doesn&apos;t change
                            </span>
                          </span>
                          <input
                            aria-label={`Custom item ${i + 1} name`}
                            placeholder="Product name, e.g. Blossom Honey"
                            value={l.name}
                            maxLength={160}
                            onChange={(e) => {
                              setLine(i, { name: e.target.value });
                              clear("name");
                            }}
                            className={cn(fieldStyles.input, err("name") && RED)}
                          />
                          <span className="grid grid-cols-[1fr_120px] gap-2">
                            <input
                              aria-label={`Custom item ${i + 1} size or packaging`}
                              placeholder="Size or packaging, e.g. 1kg jar"
                              value={l.size}
                              maxLength={60}
                              onChange={(e) => {
                                setLine(i, { size: e.target.value });
                                clear("size");
                              }}
                              className={cn(fieldStyles.input, err("size") && RED)}
                            />
                            <SelectBox
                              aria-label={`Custom item ${i + 1} unit`}
                              value={l.unit}
                              onChange={(e) => setLine(i, { unit: e.target.value })}
                            >
                              {PURCHASE_UNITS.map((u) => (
                                <option key={u} value={u}>
                                  per {u}
                                </option>
                              ))}
                            </SelectBox>
                          </span>
                          {err("name") || err("size") ? (
                            <span className="text-[13px] text-[#b42318]">
                              {err("name") ?? err("size")}
                            </span>
                          ) : null}
                          <label className="flex cursor-pointer items-start gap-2 text-[14px]">
                            <input
                              type="checkbox"
                              checked={l.inventory}
                              onChange={(e) => {
                                setLine(i, { inventory: e.target.checked });
                                clear("size");
                              }}
                              className="mt-[3px] size-4 accent-forest-600"
                            />
                            <span className="flex flex-col">
                              <span className="font-semibold">Add to inventory</span>
                              <span className="text-admin-muted text-[13px]">
                                {l.inventory
                                  ? "Goods you keep. Counted as inventory in reports."
                                  : "Off: a charge such as cargo, carton or delivery. Counted in Expenses."}
                              </span>
                            </span>
                          </label>
                        </span>
                        {qtyAndCost}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLines((ls) => [...ls, newLine("catalogue")])}
                  className={buttonStyles.secondary}
                >
                  <Icon name="plus" size={16} />
                  Add catalogue item
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLines((ls) => [
                      // An untouched empty catalogue row is replaced, not left behind.
                      ...ls.filter(
                        (l) => !(ls.length === 1 && l.kind === "catalogue" && isBlank(l)),
                      ),
                      newLine("custom"),
                    ])
                  }
                  className={cn(
                    buttonStyles.secondary,
                    "border-[#c9a24a] bg-[#fbf8f1] text-[#6b4e10] hover:bg-[#f6efdd]",
                  )}
                >
                  <Icon name="plus" size={16} />
                  Add custom purchase item
                </button>
                <span className="text-admin-muted text-[13px]">
                  For items not in the catalogue. No SKU needed and no product is created.
                </span>
              </div>
              {errors.lines ? (
                <p className="m-0 pt-2 text-[14px] text-[#b42318]">{errors.lines}</p>
              ) : null}
            </Card>

            <Card>
              <CardHeader title="Bill photo" />
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => file.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files[0];
                    if (f) void uploadBill(f);
                  }}
                  className="text-admin-muted flex flex-[1_1_260px] cursor-pointer flex-col items-center gap-[6px] rounded-[12px] border-[1.5px] border-dashed border-[#c9c9c5] bg-transparent p-[26px] text-center hover:bg-[#fafaf9]"
                >
                  <Icon name="upload" size={18} />
                  <span>
                    <strong className="text-admin-text">
                      {uploading ? "Uploading…" : "Upload a photo or PDF"}
                    </strong>{" "}
                    of the supplier bill
                  </span>
                  <span>JPG, PNG or PDF up to 10 MB</span>
                </button>
                <input
                  ref={file}
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void uploadBill(f);
                  }}
                />
                {bill ? (
                  <span className="border-admin-line flex items-center gap-3 rounded-[12px] border p-3">
                    <span className="grid size-10 place-items-center rounded-[8px] bg-[#f3eadb] text-[#8a5a00]">
                      <Icon name="file" size={18} />
                    </span>
                    <span className="flex flex-col">
                      <span className="font-semibold">{bill.name}</span>
                      <span className="text-admin-muted">
                        {(bill.size / 1024 / 1024).toFixed(1)} MB · uploaded
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label="Remove bill"
                      onClick={() => setBill(null)}
                      className="text-admin-muted grid size-7 cursor-pointer place-items-center rounded-[6px] border-0 bg-transparent hover:text-[#b42318]"
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </span>
                ) : null}
              </div>
            </Card>
          </div>

          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            <Card>
              <CardHeader title="Payment" />
              <div
                role="radiogroup"
                aria-label="Payment"
                className="bg-admin-seg inline-flex gap-[2px] rounded-[10px] p-[3px]"
              >
                {(
                  [
                    ["paid", "Paid"],
                    ["partly", "Partly paid"],
                    ["unpaid", "Unpaid"],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={payment === k}
                    onClick={() => setPayment(k)}
                    className={cn(
                      "text-admin-text h-8 cursor-pointer rounded-[8px] border-0 px-[14px] text-[14px]",
                      payment === k
                        ? "bg-white font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                        : "bg-transparent font-medium",
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
              {payment === "partly" ? (
                <div className="flex flex-col gap-[6px] pt-4">
                  <label htmlFor="pu-paid" className="text-[14px] font-semibold">
                    Amount paid
                  </label>
                  <input
                    id="pu-paid"
                    inputMode="numeric"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value.replace(/[^\d,]/g, ""))}
                    className={cn(fieldStyles.input, errors.amountPaid && RED)}
                  />
                  <span className="text-admin-muted text-[14px]">
                    Outstanding {formatPkr(outstanding)}
                  </span>
                </div>
              ) : null}
              {payment !== "unpaid" ? (
                <div className="flex flex-col gap-[6px] pt-4">
                  <label htmlFor="pu-by" className="text-[14px] font-semibold">
                    Payment method
                  </label>
                  <SelectBox
                    id="pu-by"
                    value={paidBy}
                    onChange={(e) => setPaidBy(e.target.value as PaymentMethod)}
                  >
                    {PAYMENT_METHODS.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </SelectBox>
                </div>
              ) : (
                <p className="text-admin-muted m-0 pt-3 text-[14px]">
                  You can record payments later from the purchases list.
                </p>
              )}
            </Card>

            <Card>
              <CardHeader title="Summary" />
              <div className="flex flex-col gap-2">
                <div className="flex justify-between">
                  <span className="text-admin-muted">Units added to stock</span>
                  <span className="font-semibold">{units.toLocaleString("en-US")}</span>
                </div>
                {customCount ? (
                  <div className="flex justify-between">
                    <span className="text-admin-muted">Custom items</span>
                    <span className="font-semibold">{customCount}</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-admin-muted">Items total</span>
                  <span className="font-semibold">{formatPkr(itemsTotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="pu-delivery" className="text-admin-muted">
                    Delivery to warehouse
                  </label>
                  <input
                    id="pu-delivery"
                    inputMode="numeric"
                    placeholder="0"
                    value={delivery}
                    onChange={(e) => setDelivery(e.target.value.replace(/[^\d,]/g, ""))}
                    className={cn(fieldStyles.input, "h-9 w-[110px] text-right")}
                  />
                </div>
                <div className="border-admin-line-soft flex justify-between border-t pt-2 text-[15px] font-bold">
                  <span>Total</span>
                  <span>{formatPkr(total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Paid</span>
                  <span className="font-semibold">{formatPkr(Math.min(paid, total))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Outstanding</span>
                  <span className={cn("font-semibold", outstanding > 0 && "text-[#b42318]")}>
                    {formatPkr(outstanding)}
                  </span>
                </div>
              </div>
              {editing ? (
                <StockChange diff={units - editing.held} />
              ) : summary.length ? (
                <div className="mt-[14px] flex gap-2 rounded-[10px] bg-[#f3f7f1] p-3 text-[#1d4a2c]">
                  <Icon name="stock" size={14} className="mt-[3px] shrink-0" />
                  <span>
                    Saving adds{" "}
                    <strong>
                      {units.toLocaleString("en-US")} {units === 1 ? "unit" : "units"}
                    </strong>{" "}
                    to stock: {summary.join(" and ")}.
                  </span>
                </div>
              ) : null}
            </Card>

            <Card>
              <CardHeader title="Notes" />
              <textarea
                aria-label="Notes"
                value={notes}
                maxLength={2000}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. November harvest, second batch."
                className={cn(fieldStyles.textarea, "min-h-20")}
              />
            </Card>
          </div>
        </form>
      </PageBody>
      {addingSupplier ? (
        <SupplierDialog
          open
          onClose={() => setAddingSupplier(false)}
          onSaved={(id, name) => {
            setSupplierList((l) =>
              [...l, { id, name }].sort((a, b) => a.name.localeCompare(b.name)),
            );
            setSupplierId(id);
          }}
        />
      ) : null}
    </>
  );
}

const unitsText = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "unit" : "units"}`;

/** What saving an edited purchase does to stock in total (sizes are checked one by one on save). */
function StockChange({ diff }: { diff: number }) {
  return (
    <div className="mt-[14px] flex gap-2 rounded-[10px] bg-[#f3f7f1] p-3 text-[#1d4a2c]">
      <Icon name="stock" size={14} className="mt-[3px] shrink-0" />
      <span>
        {diff > 0 ? (
          <>
            Saving adds <strong>{unitsText(diff)} more</strong> to stock.
          </>
        ) : diff < 0 ? (
          <>
            Saving takes <strong>{unitsText(-diff)}</strong> off stock again.
          </>
        ) : (
          "The number of units stays the same. If you changed a size, that size's stock is corrected."
        )}
      </span>
    </div>
  );
}
