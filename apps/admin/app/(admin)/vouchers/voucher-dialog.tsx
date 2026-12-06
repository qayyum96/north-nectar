"use client";

import { cn } from "@northnectar/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Dialog } from "@/components/dialog";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/toast";
import { Field, SelectBox, Switch, buttonStyles, fieldStyles } from "@/components/ui";
import { type VoucherInput, saveVoucher } from "./actions";
import { ScopePicker, type VoucherCatalog } from "./scope-picker";

export type VoucherFormValues = Omit<VoucherInput, "id">;

const EMPTY: VoucherFormValues = {
  code: "",
  title: "",
  type: "percent",
  value: "10",
  minSubtotal: "",
  maxDiscount: "",
  startsOn: "",
  expiresOn: "",
  usageLimit: "",
  perCustomerLimit: "1",
  audience: "everyone",
  customerEmail: "",
  showInAccount: true,
  active: true,
  appliesTo: "all",
  categoryIds: [],
  productIds: [],
  excludeSale: false,
};

/** "NN-7K3QPA": easy to read aloud (no 0/O or 1/I). */
function randomCode(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `NN-${Array.from(bytes, (b) => letters[b % letters.length]).join("")}`;
}

/** Create or edit a voucher. */
export function VoucherDialog({
  open,
  onClose,
  id,
  initial,
  used = 0,
  catalog,
}: {
  open: boolean;
  onClose: () => void;
  /** Categories and products to choose from. */
  catalog: VoucherCatalog;
  id?: string;
  initial?: VoucherFormValues;
  /** Times used: a used voucher keeps its code. */
  used?: number;
}) {
  const [v, setV] = useState<VoucherFormValues>(initial ?? EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const set =
    (k: keyof VoucherFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setV({ ...v, [k]: e.target.value });

  const submit = () =>
    start(async () => {
      const result = await saveVoucher({ ...v, id });
      if (!result.ok) {
        setErrors(result.fields ?? {});
        return toast.error(result.error);
      }
      toast.show(result.message);
      onClose();
      router.refresh();
    });

  const input = (
    k: keyof VoucherFormValues,
    label: string,
    extra?: Partial<React.InputHTMLAttributes<HTMLInputElement>>,
    hint?: React.ReactNode,
  ) => (
    <Field label={label} htmlFor={`vou-${k}`} error={errors[k]} hint={hint}>
      <input
        id={`vou-${k}`}
        autoComplete="off"
        value={String(v[k] ?? "")}
        onChange={set(k)}
        className={cn(fieldStyles.input, errors[k] && "border-[#d92d20]")}
        {...extra}
      />
    </Field>
  );

  const percent = v.type === "percent";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={id ? "Edit voucher" : "Create voucher"}
      width={640}
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonStyles.secondary}>
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={pending}
            className={cn(buttonStyles.primary, "disabled:opacity-60")}
          >
            <Icon name="check" size={16} />
            {pending ? "Saving…" : id ? "Save changes" : "Create voucher"}
          </button>
        </>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex flex-col gap-[14px]"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field
            label="Code"
            htmlFor="vou-code"
            error={errors.code}
            hint={
              used > 0
                ? "Used on orders, so the code is fixed."
                : "Customers type this in the cart."
            }
          >
            <span className="flex gap-2">
              <input
                id="vou-code"
                autoComplete="off"
                value={v.code}
                disabled={used > 0}
                onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })}
                placeholder="e.g. WELCOME10"
                maxLength={30}
                className={cn(
                  fieldStyles.input,
                  "font-mono tracking-[0.05em] uppercase disabled:bg-[#f4f4f2]",
                  errors.code && "border-[#d92d20]",
                )}
              />
              {used > 0 ? null : (
                <button
                  type="button"
                  onClick={() => setV({ ...v, code: randomCode() })}
                  className={cn(buttonStyles.secondary, "shrink-0")}
                >
                  Generate
                </button>
              )}
            </span>
          </Field>
          {input("title", "Description for customers", {
            placeholder: "e.g. 10% off your next order",
            maxLength: 80,
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="Discount type" htmlFor="vou-type">
            <SelectBox
              id="vou-type"
              value={v.type}
              // A new type empties the amount: "10" means 10% but Rs 10 as a fixed amount.
              onChange={(e) =>
                setV({ ...v, type: e.target.value as VoucherFormValues["type"], value: "" })
              }
            >
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed amount (Rs)</option>
            </SelectBox>
          </Field>
          {input(percent ? "value" : "value", percent ? "Percent off" : "Amount off (Rs)", {
            inputMode: "numeric",
            placeholder: percent ? "10" : "500",
          })}
          {percent
            ? input(
                "maxDiscount",
                "Max discount (Rs)",
                { inputMode: "numeric", placeholder: "e.g. 1000" },
                "Required, so big orders can't get a huge discount",
              )
            : input(
                "minSubtotal",
                "Minimum order (Rs)",
                { inputMode: "numeric", placeholder: "None" },
                "Products total, before delivery",
              )}
        </div>
        {percent
          ? input(
              "minSubtotal",
              "Minimum order (Rs)",
              { inputMode: "numeric", placeholder: "None" },
              "Products total, before delivery",
            )
          : null}

        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className={cn(fieldStyles.label, "mb-[6px]")}>Applies to</legend>
          {(
            [
              ["all", "All products"],
              ["include", "Only some categories or products"],
              ["exclude", "All products except some"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-2 text-[14px]">
              <input
                type="radio"
                name="vou-applies"
                checked={v.appliesTo === value}
                onChange={() => setV({ ...v, appliesTo: value })}
                className="accent-forest-600"
              />
              {label}
            </label>
          ))}
          {v.appliesTo !== "all" ? (
            <div className="flex flex-col gap-[6px] pt-1">
              <span className="text-admin-muted text-[14px]">
                {v.appliesTo === "include"
                  ? "The discount and minimum order count only these items."
                  : "These items never get the discount or count towards the minimum."}
              </span>
              <ScopePicker
                catalog={catalog}
                categoryIds={v.categoryIds}
                productIds={v.productIds}
                onChange={(next) => {
                  setV({ ...v, ...next });
                  if (errors.scope) setErrors(({ scope: _scope, ...rest }) => rest);
                }}
                invalid={Boolean(errors.scope)}
              />
              {errors.scope ? (
                <span className="text-[14px] text-[#b42318]">{errors.scope}</span>
              ) : null}
            </div>
          ) : null}
          <div className="mt-1 flex items-center justify-between gap-3 rounded-[12px] bg-[#f7f6f3] p-3">
            <span className="flex flex-col">
              <span className="text-[14px] font-semibold">Skip items already on sale</span>
              <span className="text-admin-muted text-[13px]">
                Sizes with a &quot;was&quot; price don&apos;t get the discount ({catalog.saleSizes}{" "}
                {catalog.saleSizes === 1 ? "size is" : "sizes are"} on sale now).
              </span>
            </span>
            <Switch
              label="Skip items already on sale"
              checked={v.excludeSale}
              onChange={(excludeSale) => setV({ ...v, excludeSale })}
            />
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {input("startsOn", "Starts on", { type: "date" }, "Empty = starts now")}
          {input(
            "expiresOn",
            "Ends on",
            { type: "date" },
            "Empty = never ends. Last day included.",
          )}
          {input(
            "usageLimit",
            "Total uses",
            { inputMode: "numeric", placeholder: "Unlimited" },
            "Across all customers",
          )}
          {input(
            "perCustomerLimit",
            "Uses per customer",
            { inputMode: "numeric", placeholder: "Unlimited" },
            "Counted by email",
          )}
        </div>

        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className={cn(fieldStyles.label, "mb-[6px]")}>Who can use it</legend>
          <label className="flex cursor-pointer items-center gap-2 text-[14px]">
            <input
              type="radio"
              name="vou-audience"
              checked={v.audience === "everyone"}
              onChange={() => setV({ ...v, audience: "everyone" })}
              className="accent-forest-600"
            />
            Everyone who has the code
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[14px]">
            <input
              type="radio"
              name="vou-audience"
              checked={v.audience === "customer"}
              onChange={() => setV({ ...v, audience: "customer" })}
              className="accent-forest-600"
            />
            One customer only (they must be signed in with this email)
          </label>
          {v.audience === "customer"
            ? input("customerEmail", "Customer email", {
                type: "email",
                placeholder: "customer@example.com",
              })
            : null}
        </fieldset>

        <div className="flex flex-col gap-3 rounded-[12px] bg-[#f7f6f3] p-3">
          {v.audience === "everyone" ? (
            <div className="flex items-center justify-between gap-3">
              <span className="flex flex-col">
                <span className="text-[14px] font-semibold">Show in customers&apos; accounts</span>
                <span className="text-admin-muted text-[13px]">
                  Off for codes you share elsewhere (e.g. with an influencer).
                </span>
              </span>
              <Switch
                label="Show in customers' accounts"
                checked={v.showInAccount}
                onChange={(showInAccount) => setV({ ...v, showInAccount })}
              />
            </div>
          ) : (
            <p className="text-admin-muted m-0 text-[13px]">
              Personal vouchers always appear in that customer&apos;s account.
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px] font-semibold">Active</span>
            <Switch
              label="Active"
              checked={v.active}
              onChange={(active) => setV({ ...v, active })}
            />
          </div>
        </div>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}

export function AddVoucherButton({ catalog }: { catalog: VoucherCatalog }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonStyles.primary}>
        <Icon name="plus" size={16} />
        Create voucher
      </button>
      {open ? <VoucherDialog open onClose={() => setOpen(false)} catalog={catalog} /> : null}
    </>
  );
}
