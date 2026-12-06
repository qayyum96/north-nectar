"use client";

import { Checkbox, FormField, Input, Select, cn, fieldA11y } from "@northnectar/ui";
import { useState, type FormEvent } from "react";
import { CITIES, PROVINCES } from "@/content/checkout";
import { normalisePakistanMobile } from "@/lib/commerce/phone";
import type { AddressInput } from "./data";

const LABELS = ["Home", "Office", "Other"] as const;
const KNOWN_CITIES = CITIES.filter((c) => c !== "Other") as readonly string[];

type Values = {
  label: string;
  customLabel: string;
  fullName: string;
  phone: string;
  street: string;
  landmark: string;
  city: string;
  cityOther: string;
  province: string;
  postalCode: string;
  isDefault: boolean;
};

type Errors = Partial<Record<keyof Values, string>>;

function toValues(a?: AddressInput): Values {
  const label = a?.label ?? "Home";
  const preset = (LABELS as readonly string[]).includes(label) && label !== "Other";
  const knownCity = a ? KNOWN_CITIES.includes(a.city) : true;
  return {
    label: preset ? label : "Other",
    customLabel: preset ? "" : label,
    fullName: a?.fullName ?? "",
    phone: a?.phone ?? "",
    street: a?.street ?? "",
    landmark: a?.landmark ?? "",
    city: a ? (knownCity ? a.city : "Other") : "",
    cityOther: a && !knownCity ? a.city : "",
    province: a?.province ?? "",
    postalCode: a?.postalCode ?? "",
    isDefault: a?.isDefault ?? false,
  };
}

/** Same rules as checkout (features/checkout/schema.ts), so a saved address always fits an order. */
function validate(v: Values): { errors: Errors; input?: AddressInput } {
  const errors: Errors = {};
  const phone = normalisePakistanMobile(v.phone);
  if (!v.fullName.trim()) errors.fullName = "Please enter the full name";
  else if (v.fullName.trim().length > 100) errors.fullName = "Please shorten the name";
  if (!phone) errors.phone = "Enter an 11-digit mobile number, like 0321 1234567";
  if (v.street.trim().length < 5) errors.street = "Please enter the street address";
  else if (v.street.trim().length > 200) errors.street = "Please shorten the address";
  if (v.landmark.trim().length > 200) errors.landmark = "Please shorten this";
  if (!v.city) errors.city = "Please choose the city";
  if (v.city === "Other" && v.cityOther.trim().length < 2)
    errors.cityOther = "Please enter the city";
  if (!v.province) errors.province = "Please choose the province";
  if (v.postalCode.trim() && !/^\d{5}$/.test(v.postalCode.trim()))
    errors.postalCode = "Enter a 5-digit postal code, like 46000";
  if (v.label === "Other" && v.customLabel.trim().length > 30)
    errors.customLabel = "Please shorten this";
  if (Object.keys(errors).length > 0) return { errors };
  return {
    errors,
    input: {
      label: v.label === "Other" ? v.customLabel.trim() || "Other" : v.label,
      fullName: v.fullName.trim(),
      phone: phone!,
      street: v.street.trim(),
      landmark: v.landmark.trim(),
      city: v.city === "Other" ? v.cityOther.trim() : v.city,
      province: v.province,
      postalCode: v.postalCode.trim(),
      isDefault: v.isDefault,
    },
  };
}

/** Add or edit a saved address. */
export function AddressForm({
  initial,
  onSave,
  onCancel,
  showDefault,
}: {
  initial?: AddressInput;
  onSave: (input: AddressInput) => Promise<string | null>;
  onCancel: () => void;
  /** Offer "Make this my default" (hidden when it already is, or for the first address). */
  showDefault: boolean;
}) {
  const [v, setV] = useState<Values>(() => toValues(initial));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const set = (k: keyof Values) => (e: { target: { value: string } }) =>
    setV((old) => ({ ...old, [k]: e.target.value }));
  const id = (k: string) => `address-${k}`;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { errors: found, input } = validate(v);
    setErrors(found);
    if (!input) return;
    setSaving(true);
    setFormError(await onSave(input));
    setSaving(false);
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-md font-bold text-ink">Save as</legend>
        <div className="flex flex-wrap gap-2">
          {LABELS.map((label) => (
            <label
              key={label}
              className={cn(
                "inline-flex h-10 cursor-pointer items-center rounded-full border px-4 text-[14px] font-bold has-focus-visible:outline-2 has-focus-visible:outline-forest-600",
                v.label === label
                  ? "border-forest-600 bg-[#eef6ea] text-forest-700"
                  : "border-[#ddd3bf] bg-white text-ink",
              )}
            >
              <input
                type="radio"
                name="address-label"
                value={label}
                checked={v.label === label}
                onChange={set("label")}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
        {v.label === "Other" ? (
          <Input
            {...fieldA11y(id("customLabel"), { error: errors.customLabel })}
            aria-label="Name for this address"
            placeholder="e.g. Parents' home"
            maxLength={30}
            value={v.customLabel}
            onChange={set("customLabel")}
            className="mt-2"
          />
        ) : null}
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        <FormField id={id("fullName")} label="Full name" required error={errors.fullName}>
          <Input
            {...fieldA11y(id("fullName"), { error: errors.fullName })}
            autoComplete="name"
            value={v.fullName}
            onChange={set("fullName")}
          />
        </FormField>
        <FormField id={id("phone")} label="Mobile number" required error={errors.phone}>
          <Input
            {...fieldA11y(id("phone"), { error: errors.phone })}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0321 1234567"
            value={v.phone}
            onChange={set("phone")}
          />
        </FormField>
      </div>
      <FormField id={id("street")} label="Street address" required error={errors.street}>
        <Input
          {...fieldA11y(id("street"), { error: errors.street })}
          autoComplete="street-address"
          placeholder="House no., street, area"
          value={v.street}
          onChange={set("street")}
        />
      </FormField>
      <FormField id={id("landmark")} label="Nearby landmark" optional error={errors.landmark}>
        <Input
          {...fieldA11y(id("landmark"), { error: errors.landmark })}
          placeholder="e.g. near the main mosque"
          value={v.landmark}
          onChange={set("landmark")}
        />
      </FormField>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField id={id("city")} label="City" required error={errors.city}>
          <Select
            {...fieldA11y(id("city"), { error: errors.city })}
            value={v.city}
            onChange={set("city")}
          >
            <option value="">Choose city</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id={id("province")} label="Province" required error={errors.province}>
          <Select
            {...fieldA11y(id("province"), { error: errors.province })}
            value={v.province}
            onChange={set("province")}
          >
            <option value="">Choose province</option>
            {PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id={id("postalCode")} label="Postal code" optional error={errors.postalCode}>
          <Input
            {...fieldA11y(id("postalCode"), { error: errors.postalCode })}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            value={v.postalCode}
            onChange={set("postalCode")}
          />
        </FormField>
      </div>
      {v.city === "Other" ? (
        <FormField id={id("cityOther")} label="City name" required error={errors.cityOther}>
          <Input
            {...fieldA11y(id("cityOther"), { error: errors.cityOther })}
            autoComplete="address-level2"
            value={v.cityOther}
            onChange={set("cityOther")}
          />
        </FormField>
      ) : null}
      {showDefault ? (
        <Checkbox
          id={id("default")}
          label="Make this my default address"
          checked={v.isDefault}
          onChange={(e) => setV((old) => ({ ...old, isDefault: e.target.checked }))}
        />
      ) : null}
      {formError ? (
        <p
          role="alert"
          className="m-0 rounded-[12px] bg-[#fdecea] px-4 py-3 text-[15px] text-[#8f1d14]"
        >
          {formError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-12 cursor-pointer items-center rounded-full bg-forest-600 px-6 text-[15px] font-bold text-white hover:bg-forest-700 disabled:cursor-wait disabled:opacity-70"
        >
          {saving ? "Saving…" : "Save address"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-12 cursor-pointer items-center rounded-full border border-[#ddd3bf] bg-white px-6 text-[15px] font-bold text-ink hover:border-forest-600"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
