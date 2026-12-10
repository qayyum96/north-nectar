"use client";

import { cn } from "@northnectar/ui";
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
import { CATEGORY_HINT } from "@/lib/expense-categories";
import { LINK_TYPE_LABEL, type LinkOption, linkHref } from "@/lib/expense-links";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/purchase-items";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { saveExpense } from "./actions";

type Receipt = { path: string; name: string; size: number };

/** A saved expense in the form's terms, for editing it. */
export interface ExpenseFormValues {
  date: string;
  category: string;
  description: string;
  amount: string;
  paidFrom: PaymentMethod;
  paidTo: string;
  paidBy: string;
  notes: string;
  receipt: Receipt | null;
  link: LinkOption | null;
}

const RED = "border-[#d92d20]";
const NEW = "__new";
const num = (v: string) => Math.round(Number(v.replace(/[,\s]/g, "")) || 0);

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-[14px] font-semibold">
      {children}
    </label>
  );
}

function Err({ text }: { text?: string }) {
  return text ? <span className="text-[14px] text-[#b42318]">{text}</span> : null;
}

export function ExpenseForm({
  categories,
  links,
  initialLink = null,
  today,
  editing,
}: {
  /** Ready-made categories plus the ones used before. */
  categories: string[];
  /** Purchases, other sales and website orders it can be linked to. */
  links: LinkOption[];
  /** Opened from a purchase, sale or order page ("Add expense for this purchase"). */
  initialLink?: LinkOption | null;
  today: string;
  editing?: { id: string; number: string; values: ExpenseFormValues };
}) {
  const v0 = editing?.values;
  const [date, setDate] = useState(v0?.date ?? today);
  const [category, setCategory] = useState(v0?.category ?? "");
  const [newCategory, setNewCategory] = useState("");
  const [description, setDescription] = useState(v0?.description ?? "");
  const [amount, setAmount] = useState(v0?.amount ?? "");
  const [paidFrom, setPaidFrom] = useState<PaymentMethod>(v0?.paidFrom ?? "Cash");
  const [paidTo, setPaidTo] = useState(v0?.paidTo ?? "");
  const [paidBy, setPaidBy] = useState(v0?.paidBy ?? "");
  const [notes, setNotes] = useState(v0?.notes ?? "");
  const [receipt, setReceipt] = useState<Receipt | null>(v0?.receipt ?? null);
  const [link, setLink] = useState<LinkOption | null>(v0 ? v0.link : initialLink);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const router = useRouter();

  const options =
    v0?.category && !categories.includes(v0.category) ? [...categories, v0.category] : categories;
  const chosen = category === NEW ? newCategory.trim() : category;

  const uploadReceipt = async (f: File) => {
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(f.type))
      return toast.error("Use a JPG, PNG or PDF file.");
    if (f.size > 10 * 1024 * 1024) return toast.error("The receipt must be under 10 MB.");
    setUploading(true);
    try {
      const safe = f.name.replace(/[^\w.-]+/g, "-").slice(-80);
      const path = `expenses/${new Date().getFullYear()}/${crypto.randomUUID()}-${safe}`;
      const { error } = await createBrowserSupabase()
        .storage.from("bills")
        .upload(path, f, { contentType: f.type });
      if (error) throw new Error(error.message);
      setReceipt({ path, name: f.name, size: f.size });
    } catch (e) {
      toast.error(e instanceof Error ? `Upload failed: ${e.message}` : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const save = (another: boolean) =>
    start(async () => {
      const result = await saveExpense(editing?.id ?? null, {
        date,
        category: chosen,
        description,
        amount: num(amount),
        paidFrom,
        paidTo,
        paidBy,
        notes,
        receipt,
        link: link ? { type: link.type, id: link.id } : null,
      });
      if (!result.ok) {
        setErrors(result.fields ?? {});
        return toast.error(result.error);
      }
      toast.show(result.message);
      if (editing) return router.push(`/expenses/${editing.id}`);
      // Opened from a purchase, sale or order: go back there.
      if (!another && initialLink && link?.id === initialLink.id)
        return router.push(linkHref(initialLink));
      if (!another) return router.push("/expenses");
      // Keep the date, how it was paid and what it was for; clear the rest for the next receipt.
      setCategory("");
      setNewCategory("");
      setDescription("");
      setAmount("");
      setPaidTo("");
      setNotes("");
      setReceipt(null);
      setErrors({});
      window.scrollTo({ top: 0 });
    });

  const clear = (k: string) =>
    setErrors((e) => {
      if (!e[k]) return e;
      const { [k]: _, ...rest } = e;
      return rest;
    });

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Inventory" },
          { label: "Expenses", href: "/expenses" },
          ...(editing
            ? [{ label: editing.number, href: `/expenses/${editing.id}` }, { label: "Edit" }]
            : [{ label: "New expense" }]),
        ]}
        title={editing ? `Edit ${editing.number}` : "Add expense"}
        subtitle="Money the business spent that wasn't bought from a supplier: packaging, courier bills, rent, ads, fuel and so on."
        actions={
          <>
            <Link
              href={editing ? `/expenses/${editing.id}` : "/expenses"}
              className={buttonStyles.secondary}
            >
              Cancel
            </Link>
            {editing ? null : (
              <button
                type="button"
                disabled={pending || uploading}
                onClick={() => save(true)}
                className={cn(buttonStyles.secondary, "disabled:opacity-60")}
              >
                Save and add another
              </button>
            )}
            <button
              type="button"
              disabled={pending || uploading}
              onClick={() => save(false)}
              className={cn(buttonStyles.primary, "disabled:opacity-60")}
            >
              <Icon name="check" size={16} />
              {pending ? "Saving…" : editing ? "Save changes" : "Save expense"}
            </button>
          </>
        }
      />
      <PageBody>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save(false);
          }}
          className="flex flex-wrap items-start gap-4"
        >
          <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-4">
            <Card>
              <CardHeader title="Expense details" />
              <div className="grid grid-cols-1 gap-[14px] md:grid-cols-2">
                <div className="flex flex-col gap-[6px]">
                  <Label htmlFor="ex-date">Date paid</Label>
                  <input
                    id="ex-date"
                    type="date"
                    value={date}
                    max={today}
                    onChange={(e) => {
                      setDate(e.target.value);
                      clear("date");
                    }}
                    className={cn(fieldStyles.input, errors.date && RED)}
                  />
                  <Err text={errors.date} />
                </div>
                <div className="flex flex-col gap-[6px]">
                  <Label htmlFor="ex-amount">Amount (Rs)</Label>
                  <input
                    id="ex-amount"
                    inputMode="numeric"
                    value={amount}
                    placeholder="0"
                    onChange={(e) => {
                      setAmount(e.target.value.replace(/[^\d,]/g, ""));
                      clear("amount");
                    }}
                    className={cn(fieldStyles.input, errors.amount && RED)}
                  />
                  <Err text={errors.amount} />
                </div>
                <div className="flex flex-col gap-[6px]">
                  <Label htmlFor="ex-category">Category</Label>
                  <SelectBox
                    id="ex-category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      clear("category");
                    }}
                    className={errors.category && category !== NEW ? RED : undefined}
                  >
                    <option value="">Choose a category</option>
                    {options.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value={NEW}>+ New category</option>
                  </SelectBox>
                  {category === NEW ? (
                    <input
                      id="ex-new-category"
                      aria-label="New category name"
                      value={newCategory}
                      maxLength={60}
                      placeholder="e.g. Cleaning"
                      onChange={(e) => {
                        setNewCategory(e.target.value);
                        clear("category");
                      }}
                      className={cn(fieldStyles.input, errors.category && RED)}
                    />
                  ) : CATEGORY_HINT[category] ? (
                    <span className="text-admin-muted text-[14px]">{CATEGORY_HINT[category]}</span>
                  ) : null}
                  <Err text={errors.category} />
                </div>
                <div className="flex flex-col gap-[6px]">
                  <Label htmlFor="ex-desc">What it was for</Label>
                  <input
                    id="ex-desc"
                    value={description}
                    maxLength={200}
                    placeholder="e.g. 200 kraft boxes"
                    onChange={(e) => {
                      setDescription(e.target.value);
                      clear("description");
                    }}
                    className={cn(fieldStyles.input, errors.description && RED)}
                  />
                  <Err text={errors.description} />
                </div>
                <div className="flex flex-col gap-[6px] md:col-span-2">
                  <Label htmlFor="ex-link">Related to</Label>
                  <LinkPicker
                    options={links}
                    value={link}
                    invalid={!!errors.link}
                    onChange={(l) => {
                      setLink(l);
                      clear("link");
                    }}
                  />
                  <span className="text-admin-muted text-[14px]">
                    Optional. The purchase, sale or order this was for, e.g. a transport company
                    paid for PO-0015. Its totals and what&apos;s owed don&apos;t change.
                  </span>
                  <Err text={errors.link} />
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Receipt" />
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => file.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files[0];
                    if (f) void uploadReceipt(f);
                  }}
                  className="text-admin-muted flex flex-[1_1_260px] cursor-pointer flex-col items-center gap-[6px] rounded-[12px] border-[1.5px] border-dashed border-[#c9c9c5] bg-transparent p-[26px] text-center hover:bg-[#fafaf9]"
                >
                  <Icon name="upload" size={18} />
                  <span>
                    <strong className="text-admin-text">
                      {uploading ? "Uploading…" : "Upload a photo or PDF"}
                    </strong>{" "}
                    of the receipt
                  </span>
                  <span>Optional · JPG, PNG or PDF up to 10 MB</span>
                </button>
                <input
                  ref={file}
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void uploadReceipt(f);
                  }}
                />
                {receipt ? (
                  <span className="border-admin-line flex items-center gap-3 rounded-[12px] border p-3">
                    <span className="grid size-10 place-items-center rounded-[8px] bg-[#f3eadb] text-[#8a5a00]">
                      <Icon name="file" size={18} />
                    </span>
                    <span className="flex flex-col">
                      <span className="font-semibold">{receipt.name}</span>
                      <span className="text-admin-muted">
                        {receipt.size < 1024 * 1024
                          ? `${Math.max(1, Math.round(receipt.size / 1024))} KB`
                          : `${(receipt.size / 1024 / 1024).toFixed(1)} MB`}{" "}
                        · uploaded
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label="Remove receipt"
                      onClick={() => setReceipt(null)}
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
              <div className="flex flex-col gap-[14px]">
                <div className="flex flex-col gap-[6px]">
                  <Label htmlFor="ex-from">Paid with</Label>
                  <SelectBox
                    id="ex-from"
                    value={paidFrom}
                    onChange={(e) => setPaidFrom(e.target.value as PaymentMethod)}
                  >
                    {PAYMENT_METHODS.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </SelectBox>
                </div>
                <div className="flex flex-col gap-[6px]">
                  <Label htmlFor="ex-to">Paid to</Label>
                  <input
                    id="ex-to"
                    value={paidTo}
                    maxLength={120}
                    placeholder="Optional, e.g. the shop or courier"
                    onChange={(e) => setPaidTo(e.target.value)}
                    className={fieldStyles.input}
                  />
                </div>
                <div className="flex flex-col gap-[6px]">
                  <Label htmlFor="ex-by">Paid by</Label>
                  <input
                    id="ex-by"
                    value={paidBy}
                    maxLength={120}
                    placeholder="Optional"
                    onChange={(e) => setPaidBy(e.target.value)}
                    className={fieldStyles.input}
                  />
                  <span className="text-admin-muted text-[14px]">
                    Only when someone paid from their own pocket, so you know who to pay back.
                  </span>
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Summary" />
              <div className="flex flex-col gap-2">
                <div className="flex justify-between gap-3">
                  <span className="text-admin-muted">Category</span>
                  <span className="text-right font-semibold">{chosen || "—"}</span>
                </div>
                <div className="border-admin-line-soft flex justify-between border-t pt-2 text-[15px] font-bold">
                  <span>Amount</span>
                  <span>Rs {num(amount).toLocaleString("en-US")}</span>
                </div>
              </div>
              <div className="mt-[14px] flex gap-2 rounded-[10px] bg-[#f3f7f1] p-3 text-[#1d4a2c]">
                <Icon name="reports" size={14} className="mt-[3px] shrink-0" />
                <span>Comes off your profit in Reports for the date paid.</span>
              </div>
            </Card>

            <Card>
              <CardHeader title="Notes" />
              <textarea
                aria-label="Notes"
                value={notes}
                maxLength={2000}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything worth remembering"
                className={cn(fieldStyles.textarea, "min-h-20")}
              />
            </Card>
          </div>
        </form>
      </PageBody>
    </>
  );
}

/** Search box for a purchase, other sale or website order by number, supplier or customer. */
function LinkPicker({
  options,
  value,
  invalid,
  onChange,
}: {
  options: LinkOption[];
  value: LinkOption | null;
  invalid: boolean;
  onChange: (l: LinkOption | null) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const term = q.trim().toLowerCase();
  const matches = (
    term ? options.filter((o) => `${o.number} ${o.label}`.toLowerCase().includes(term)) : options
  ).slice(0, 8);

  if (value)
    return (
      <span className="border-admin-line flex min-h-[42px] items-center gap-3 rounded-[10px] border px-3 py-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">
            {value.number}{" "}
            <span className="text-admin-muted font-normal">· {LINK_TYPE_LABEL[value.type]}</span>
          </span>
          <span className="text-admin-muted truncate text-[14px]">{value.label}</span>
        </span>
        <button
          type="button"
          aria-label={`Remove link to ${value.number}`}
          onClick={() => onChange(null)}
          className="text-admin-muted grid size-7 cursor-pointer place-items-center rounded-[6px] border-0 bg-transparent hover:text-[#b42318]"
        >
          <Icon name="x" size={14} />
        </button>
      </span>
    );

  const pick = (o: LinkOption) => {
    onChange(o);
    setQ("");
    setOpen(false);
  };
  return (
    <div className="relative">
      <input
        id="ex-link"
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls="ex-link-list"
        aria-autocomplete="list"
        autoComplete="off"
        value={q}
        placeholder="Type a number like PO-0015 or SL-0008, a supplier or a customer"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open && matches[active]) {
            e.preventDefault();
            pick(matches[active]);
          } else if (e.key === "Escape") setOpen(false);
        }}
        className={cn(fieldStyles.input, invalid && RED)}
      />
      {open && matches.length ? (
        <ul
          id="ex-link-list"
          role="listbox"
          className="border-admin-line absolute top-[calc(100%+4px)] right-0 left-0 z-20 m-0 max-h-[320px] list-none overflow-y-auto rounded-[10px] border bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
        >
          {matches.map((o, i) => (
            <li
              key={`${o.type}-${o.id}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer flex-col rounded-[8px] px-3 py-2",
                i === active && "bg-[#f3f7f1]",
              )}
            >
              <span className="font-semibold">
                {o.number}{" "}
                <span className="text-admin-muted font-normal">· {LINK_TYPE_LABEL[o.type]}</span>
              </span>
              <span className="text-admin-muted truncate text-[14px]">{o.label}</span>
            </li>
          ))}
        </ul>
      ) : open && term ? (
        <p className="text-admin-muted m-0 pt-1 text-[14px]">No purchase, sale or order matches.</p>
      ) : null}
    </div>
  );
}
