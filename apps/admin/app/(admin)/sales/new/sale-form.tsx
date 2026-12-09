"use client";

import { cn, formatPkr } from "@northnectar/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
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
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/purchase-items";
import { CHANNEL_LABEL, SALE_CHANNELS, SALE_UNITS, type SaleChannel } from "@/lib/sale-channels";
import { recordSale, updateSale } from "../actions";

export interface SaleSize {
  id: string;
  label: string;
  short: string;
  price: number;
  available: number;
}

/** A catalogue line (a size: takes units off stock) or a custom line (anything else). */
export interface Line {
  key: string;
  /** The saved item, when editing. */
  id?: string;
  kind: "catalogue" | "custom";
  variantId: string;
  name: string;
  size: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  /** Custom lines: what it cost you, for profit (optional). */
  unitCost: string;
}

const RED = "border-[#d92d20]";
const digits = (v: string) => v.replace(/[,\s]/g, "");
const num = (v: string) => Math.round(Number(digits(v)) || 0);
const qtyOf = (l: Line) =>
  l.kind === "custom"
    ? Math.round((Number(digits(l.quantity)) || 0) * 1000) / 1000
    : num(l.quantity);
const lineTotal = (l: Line) => Math.round(qtyOf(l) * num(l.unitPrice));
const newLine = (kind: Line["kind"]): Line => ({
  key: crypto.randomUUID(),
  kind,
  variantId: "",
  name: "",
  size: "",
  unit: "piece",
  quantity: kind === "catalogue" ? "1" : "",
  unitPrice: "",
  unitCost: "",
});
const isBlank = (l: Line) =>
  l.kind === "catalogue"
    ? !l.variantId && !l.unitPrice
    : !l.name && !l.size && !l.quantity && !l.unitPrice;

/** A saved sale in the form's terms, for editing it. */
export interface SaleFormValues {
  channel: SaleChannel;
  date: string;
  customerName: string;
  customerPhone: string;
  city: string;
  reference: string;
  lines: Omit<Line, "key">[];
  discount: string;
  delivery: string;
  payment: "paid" | "partly" | "unpaid";
  amountPaid: string;
  paidBy: PaymentMethod;
  notes: string;
}

export function SaleForm({
  sizes,
  today,
  initialChannel,
  editing,
}: {
  /** When editing, `available` already includes the units this sale holds. */
  sizes: SaleSize[];
  today: string;
  initialChannel: SaleChannel;
  /** An existing sale. `held`: catalogue units it took off stock, or null if it didn't. */
  editing?: { id: string; number: string; values: SaleFormValues; held: number | null };
}) {
  const v0 = editing?.values;
  const [channel, setChannel] = useState<SaleChannel>(v0?.channel ?? initialChannel);
  const [date, setDate] = useState(v0?.date ?? today);
  const [customerName, setCustomerName] = useState(v0?.customerName ?? "");
  const [customerPhone, setCustomerPhone] = useState(v0?.customerPhone ?? "");
  const [city, setCity] = useState(v0?.city ?? "");
  const [reference, setReference] = useState(v0?.reference ?? "");
  const [lines, setLines] = useState<Line[]>(() =>
    v0?.lines.length
      ? v0.lines.map((l) => ({ ...l, key: crypto.randomUUID() }))
      : [newLine("catalogue")],
  );
  const [discount, setDiscount] = useState(v0?.discount ?? "");
  const [delivery, setDelivery] = useState(v0?.delivery ?? "");
  const [payment, setPayment] = useState<"paid" | "partly" | "unpaid">(v0?.payment ?? "paid");
  const [amountPaid, setAmountPaid] = useState(v0?.amountPaid ?? "");
  const [paidBy, setPaidBy] = useState<PaymentMethod>(v0?.paidBy ?? "Cash");
  const [notes, setNotes] = useState(v0?.notes ?? "");
  // A sale recorded without changing stock (imported past sales) never changes it when edited.
  const ignoreStock = editing?.held === null;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();

  const byId = new Map(sizes.map((s) => [s.id, s]));
  const subtotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const total = Math.max(0, subtotal - num(discount)) + num(delivery);
  const paid = payment === "paid" ? total : payment === "unpaid" ? 0 : num(amountPaid);
  const outstanding = Math.max(0, total - paid);
  // Units asked for per size across all lines, to warn before saving.
  const wanted = new Map<string, number>();
  for (const l of lines)
    if (l.kind === "catalogue" && l.variantId)
      wanted.set(l.variantId, (wanted.get(l.variantId) ?? 0) + num(l.quantity));
  const short = ignoreStock
    ? []
    : [...wanted].filter(([id, q]) => q > (byId.get(id)?.available ?? 0));
  const units = [...wanted.values()].reduce((s, q) => s + q, 0);

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const save = () =>
    start(async () => {
      const sent = lines.map((l, i) => ({ l, i })).filter(({ l }) => !isBlank(l));
      const input = {
        channel,
        date,
        customerName,
        customerPhone,
        city,
        reference,
        lines: sent.map(({ l }) =>
          l.kind === "catalogue"
            ? {
                kind: "catalogue" as const,
                id: l.id,
                variantId: l.variantId,
                quantity: qtyOf(l),
                unitPrice: num(l.unitPrice),
              }
            : {
                kind: "custom" as const,
                id: l.id,
                name: l.name,
                size: l.size,
                unit: l.unit,
                quantity: qtyOf(l),
                unitPrice: num(l.unitPrice),
                unitCost: digits(l.unitCost) ? num(l.unitCost) : null,
              },
        ),
        discount: num(discount),
        deliveryFee: num(delivery),
        payment,
        amountPaid: num(amountPaid),
        paidBy,
        notes,
      };
      const result = editing ? await updateSale(editing.id, input) : await recordSale(input);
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
        router.push(`/sales/${editing.id}`);
        return;
      }
      toast.show(result.message, {
        label: "View sale",
        onClick: () => router.push(`/sales/${result.id}`),
      });
      router.push("/sales");
    });

  const field = (
    id: string,
    label: string,
    value: string,
    set: (v: string) => void,
    props: { placeholder?: string; maxLength?: number; inputMode?: "tel" } = {},
  ) => (
    <div className="flex flex-col gap-[6px]">
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => set(e.target.value)}
        className={fieldStyles.input}
        {...props}
      />
    </div>
  );

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Sales" },
          { label: "Other sales", href: "/sales" },
          ...(editing
            ? [{ label: editing.number, href: `/sales/${editing.id}` }, { label: "Edit" }]
            : [{ label: "Record sale" }]),
        ]}
        title={editing ? `Edit ${editing.number}` : "Record sale"}
        subtitle={
          editing
            ? "Only the difference in units changes stock: more of a size comes off, fewer or removed items go back."
            : "A sale made outside the website. Catalogue items come off stock and count in your sales totals and profit."
        }
        actions={
          <>
            <Link
              href={editing ? `/sales/${editing.id}` : "/sales"}
              className={buttonStyles.secondary}
            >
              Cancel
            </Link>
            <button
              type="button"
              disabled={pending}
              onClick={save}
              className={cn(buttonStyles.primary, "disabled:opacity-60")}
            >
              <Icon name="check" size={16} />
              {pending ? "Saving…" : editing ? "Save changes" : "Save sale"}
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
              <CardHeader title="Sale details" />
              <div className="flex flex-col gap-[14px]">
                <div
                  role="radiogroup"
                  aria-label="Where it was sold"
                  className="bg-admin-seg inline-flex flex-wrap gap-[2px] self-start rounded-[10px] p-[3px]"
                >
                  {SALE_CHANNELS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={channel === c}
                      onClick={() => setChannel(c)}
                      className={cn(
                        "text-admin-text h-8 cursor-pointer rounded-[8px] border-0 px-[14px] text-[14px]",
                        channel === c
                          ? "bg-white font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                          : "bg-transparent font-medium",
                      )}
                    >
                      {CHANNEL_LABEL[c]}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-[14px] md:grid-cols-3">
                  <div className="flex flex-col gap-[6px]">
                    <label htmlFor="sl-date" className="text-[14px] font-semibold">
                      Sale date
                    </label>
                    <input
                      id="sl-date"
                      type="date"
                      value={date}
                      max={today}
                      onChange={(e) => setDate(e.target.value)}
                      className={cn(fieldStyles.input, errors.date && RED)}
                    />
                  </div>
                  {field(
                    "sl-ref",
                    channel === "marketplace" ? "Marketplace order no." : "Receipt or invoice no.",
                    reference,
                    setReference,
                    { placeholder: "Optional", maxLength: 60 },
                  )}
                  {field("sl-city", "City", city, setCity, {
                    placeholder: channel === "store" ? "Rawalpindi" : "Optional",
                    maxLength: 80,
                  })}
                  {field("sl-name", "Customer", customerName, setCustomerName, {
                    placeholder: channel === "store" ? "Walk-in (optional)" : "Optional",
                    maxLength: 120,
                  })}
                  {field("sl-phone", "Phone", customerPhone, setCustomerPhone, {
                    placeholder: "Optional",
                    maxLength: 30,
                    inputMode: "tel",
                  })}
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
                    <span>Unit price</span>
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
                    const size = byId.get(l.variantId);
                    const over =
                      !ignoreStock &&
                      l.kind === "catalogue" &&
                      size &&
                      (wanted.get(size.id) ?? 0) > size.available;
                    const qtyAndPrice = (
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
                            className={cn(fieldStyles.input, (err("quantity") || over) && RED)}
                          />
                          {err("quantity") ? (
                            <span className="text-[13px] text-[#b42318]">{err("quantity")}</span>
                          ) : null}
                        </span>
                        <span className="flex flex-col gap-1">
                          <input
                            aria-label={`Unit price ${i + 1}`}
                            inputMode="numeric"
                            value={l.unitPrice}
                            onChange={(e) => {
                              setLine(i, { unitPrice: e.target.value.replace(/[^\d,]/g, "") });
                              clear("unitPrice");
                            }}
                            className={cn(fieldStyles.input, err("unitPrice") && RED)}
                          />
                          {err("unitPrice") ? (
                            <span className="text-[13px] text-[#b42318]">{err("unitPrice")}</span>
                          ) : null}
                        </span>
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
                                  unitPrice: s ? String(s.price) : l.unitPrice,
                                });
                                clear("variantId");
                              }}
                              className={err("variantId") ? RED : undefined}
                            >
                              <option value="">Choose a product and size</option>
                              {sizes.map((s) => (
                                <option
                                  key={s.id}
                                  value={s.id}
                                  disabled={!ignoreStock && s.available <= 0}
                                >
                                  {s.label}
                                  {s.available <= 0
                                    ? " (out of stock)"
                                    : ` (${s.available} available)`}
                                </option>
                              ))}
                            </SelectBox>
                            {err("variantId") ? (
                              <span className="text-[13px] text-[#b42318]">{err("variantId")}</span>
                            ) : over ? (
                              <span className="text-[13px] text-[#b42318]">
                                Only {size.available} available
                              </span>
                            ) : size ? (
                              <span className="text-admin-muted text-[13px]">
                                Website price {formatPkr(size.price)} · {size.available} available
                              </span>
                            ) : null}
                          </span>
                          {qtyAndPrice}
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
                            placeholder="Item name, e.g. Loose honey"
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
                              onChange={(e) => setLine(i, { size: e.target.value })}
                              className={fieldStyles.input}
                            />
                            <SelectBox
                              aria-label={`Custom item ${i + 1} unit`}
                              value={l.unit}
                              onChange={(e) => setLine(i, { unit: e.target.value })}
                            >
                              {SALE_UNITS.map((u) => (
                                <option key={u} value={u}>
                                  per {u}
                                </option>
                              ))}
                            </SelectBox>
                          </span>
                          {err("name") ? (
                            <span className="text-[13px] text-[#b42318]">{err("name")}</span>
                          ) : null}
                          <span className="flex items-center gap-2 text-[14px]">
                            <label htmlFor={`sl-cost-${l.key}`} className="text-admin-muted">
                              Your cost per unit
                            </label>
                            <input
                              id={`sl-cost-${l.key}`}
                              inputMode="numeric"
                              placeholder="Optional"
                              value={l.unitCost}
                              onChange={(e) =>
                                setLine(i, { unitCost: e.target.value.replace(/[^\d,]/g, "") })
                              }
                              className={cn(fieldStyles.input, "h-9 w-[120px]")}
                            />
                            <span className="text-admin-muted text-[13px]">for profit</span>
                          </span>
                        </span>
                        {qtyAndPrice}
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
                  Add custom item
                </button>
                <span className="text-admin-muted text-[13px]">
                  For things not in the catalogue, e.g. loose honey or a gift box.
                </span>
              </div>
              {errors.lines ? (
                <p className="m-0 pt-2 text-[14px] text-[#b42318]">{errors.lines}</p>
              ) : null}
            </Card>

            <Card>
              <CardHeader title="Notes" />
              <textarea
                aria-label="Notes"
                value={notes}
                maxLength={2000}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Bulk order for a shop in Saddar."
                className={cn(fieldStyles.textarea, "min-h-20")}
              />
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
                  <label htmlFor="sl-paid" className="text-[14px] font-semibold">
                    Amount received
                  </label>
                  <input
                    id="sl-paid"
                    inputMode="numeric"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value.replace(/[^\d,]/g, ""))}
                    className={cn(fieldStyles.input, errors.amountPaid && RED)}
                  />
                </div>
              ) : null}
              {payment !== "unpaid" ? (
                <div className="flex flex-col gap-[6px] pt-4">
                  <label htmlFor="sl-by" className="text-[14px] font-semibold">
                    Payment method
                  </label>
                  <SelectBox
                    id="sl-by"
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
                  You can record the payment later from the sale.
                </p>
              )}
            </Card>

            <Card>
              <CardHeader title="Summary" />
              <div className="flex flex-col gap-2">
                <div className="flex justify-between">
                  <span className="text-admin-muted">Units off stock</span>
                  <span className="font-semibold">{units.toLocaleString("en-US")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Items total</span>
                  <span className="font-semibold">{formatPkr(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="sl-discount" className="text-admin-muted">
                    Discount
                  </label>
                  <input
                    id="sl-discount"
                    inputMode="numeric"
                    placeholder="0"
                    value={discount}
                    onChange={(e) => {
                      setDiscount(e.target.value.replace(/[^\d,]/g, ""));
                      setErrors(({ discount: _, ...rest }) => rest);
                    }}
                    className={cn(
                      fieldStyles.input,
                      "h-9 w-[110px] text-right",
                      errors.discount && RED,
                    )}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="sl-delivery" className="text-admin-muted">
                    Delivery charged
                  </label>
                  <input
                    id="sl-delivery"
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
                  <span className="text-admin-muted">Received</span>
                  <span className="font-semibold">{formatPkr(Math.min(paid, total))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-admin-muted">Outstanding</span>
                  <span className={cn("font-semibold", outstanding > 0 && "text-[#b42318]")}>
                    {formatPkr(outstanding)}
                  </span>
                </div>
              </div>
              {short.length ? (
                <div className="mt-[14px] flex gap-2 rounded-[10px] bg-[#fdecea] p-3 text-[#8a1c12]">
                  <Icon name="stock" size={14} className="mt-[3px] shrink-0" />
                  <span>
                    Not enough stock for{" "}
                    {short
                      .map(
                        ([id]) => `${byId.get(id)?.short} (${byId.get(id)?.available} available)`,
                      )
                      .join(" and ")}
                    . Record the purchase or adjust stock first.
                  </span>
                </div>
              ) : editing ? (
                <StockChange units={units} held={editing.held} />
              ) : units ? (
                <div className="mt-[14px] flex gap-2 rounded-[10px] bg-[#f3f7f1] p-3 text-[#1d4a2c]">
                  <Icon name="stock" size={14} className="mt-[3px] shrink-0" />
                  <span>
                    Saving takes{" "}
                    <strong>
                      {units.toLocaleString("en-US")} {units === 1 ? "unit" : "units"}
                    </strong>{" "}
                    off stock.
                  </span>
                </div>
              ) : null}
            </Card>
          </div>
        </form>
      </PageBody>
    </>
  );
}

const unitsText = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "unit" : "units"}`;

/** What saving an edited sale does to stock in total (sizes are checked one by one on save). */
function StockChange({ units, held }: { units: number; held: number | null }) {
  const diff = held === null ? 0 : units - held;
  return (
    <div className="mt-[14px] flex gap-2 rounded-[10px] bg-[#f3f7f1] p-3 text-[#1d4a2c]">
      <Icon name="stock" size={14} className="mt-[3px] shrink-0" />
      <span>
        {held === null ? (
          "This sale was recorded without changing stock, so saving leaves stock as it is."
        ) : diff > 0 ? (
          <>
            Saving takes <strong>{unitsText(diff)} more</strong> off stock.
          </>
        ) : diff < 0 ? (
          <>
            Saving puts <strong>{unitsText(-diff)}</strong> back on stock.
          </>
        ) : (
          "The number of units stays the same. If you changed a size, that size's stock is corrected."
        )}
      </span>
    </div>
  );
}
