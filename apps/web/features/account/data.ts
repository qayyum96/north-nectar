"use client";

import { browserSupabase } from "@/lib/supabase/browser";
import type { VoucherScope } from "@/lib/constants/commerce";

/*
 * The signed-in customer's own data, loaded in the browser. Orders and vouchers come from
 * SECURITY DEFINER functions (only the caller's confirmed email); the profile and address book
 * are the customer's own rows (row level security). See
 * supabase/migrations/20261207000100_customer_portal.sql.
 */

/* ---------------------------------------------------------------------------------------------
 * Vouchers
 * ------------------------------------------------------------------------------------------- */

export interface MyVoucher {
  code: string;
  title: string;
  type: "percent" | "fixed";
  value: number;
  minSubtotal: number;
  maxDiscount: number | null;
  expiresAt: string | null;
  /** Made just for this customer. */
  personal: boolean;
  /** Uses left for this customer (null = no limit). */
  usesLeft: number | null;
  /** Which items it is for (see voucherScopeLabel). */
  scope: Pick<VoucherScope, "appliesTo" | "names" | "excludeSale">;
}

export async function loadMyVouchers(): Promise<MyVoucher[]> {
  const { data, error } = await browserSupabase().rpc("my_vouchers");
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    code: String(r.code),
    title: String(r.title ?? ""),
    type: r.type === "percent" ? "percent" : "fixed",
    value: Number(r.value),
    minSubtotal: Number(r.min_subtotal ?? 0),
    maxDiscount: r.max_discount == null ? null : Number(r.max_discount),
    expiresAt: (r.expires_at as string | null) ?? null,
    personal: Boolean(r.personal),
    usesLeft: r.uses_left == null ? null : Number(r.uses_left),
    scope: {
      appliesTo: r.applies_to === "include" || r.applies_to === "exclude" ? r.applies_to : "all",
      names: Array.isArray(r.scope_names) ? r.scope_names.map(String) : [],
      excludeSale: Boolean(r.exclude_sale),
    },
  }));
}

export interface UsedVoucher {
  code: string;
  orderNumber: string;
  usedAt: string;
  discount: number;
  cancelled: boolean;
}

export async function loadUsedVouchers(): Promise<UsedVoucher[]> {
  const { data, error } = await browserSupabase().rpc("my_used_vouchers");
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    code: String(r.code),
    orderNumber: String(r.order_number),
    usedAt: String(r.used_at),
    discount: Number(r.discount ?? 0),
    cancelled: Boolean(r.cancelled),
  }));
}

/* ---------------------------------------------------------------------------------------------
 * Profile
 * ------------------------------------------------------------------------------------------- */

export interface Profile {
  fullName: string;
  /** 03XXXXXXXXX, or null. */
  phone: string | null;
}

export async function loadProfile(): Promise<Profile | null> {
  const { data, error } = await browserSupabase()
    .from("customer_profiles")
    .select("full_name, phone")
    .maybeSingle<{ full_name: string; phone: string | null }>();
  if (error) throw error;
  return data ? { fullName: data.full_name, phone: data.phone } : null;
}

export async function saveProfile(profile: Profile): Promise<void> {
  // user_id fills itself in (auth.uid()); on a second save the row is updated instead.
  const { error } = await browserSupabase()
    .from("customer_profiles")
    .upsert({ full_name: profile.fullName, phone: profile.phone }, { onConflict: "user_id" });
  if (error) throw error;
}

/* ---------------------------------------------------------------------------------------------
 * Address book
 * ------------------------------------------------------------------------------------------- */

export interface AddressInput {
  label: string;
  fullName: string;
  /** 03XXXXXXXXX */
  phone: string;
  street: string;
  landmark: string;
  city: string;
  province: string;
  postalCode: string;
  isDefault: boolean;
}

export interface SavedAddress extends AddressInput {
  id: string;
}

const ADDRESS_COLUMNS =
  "id, label, full_name, phone, street, landmark, city, province, postal_code, is_default";

type AddressRow = {
  id: string;
  label: string;
  full_name: string;
  phone: string;
  street: string;
  landmark: string | null;
  city: string;
  province: string;
  postal_code: string | null;
  is_default: boolean;
};

const fromRow = (r: AddressRow): SavedAddress => ({
  id: r.id,
  label: r.label,
  fullName: r.full_name,
  phone: r.phone,
  street: r.street,
  landmark: r.landmark ?? "",
  city: r.city,
  province: r.province,
  postalCode: r.postal_code ?? "",
  isDefault: r.is_default,
});

const toRow = (a: AddressInput) => ({
  label: a.label.trim() || "Home",
  full_name: a.fullName.trim(),
  phone: a.phone,
  street: a.street.trim(),
  landmark: a.landmark.trim() || null,
  city: a.city.trim(),
  province: a.province,
  postal_code: a.postalCode.trim() || null,
  is_default: a.isDefault,
});

/** The default address first, then newest. */
export async function loadAddresses(): Promise<SavedAddress[]> {
  const { data, error } = await browserSupabase()
    .from("customer_addresses")
    .select(ADDRESS_COLUMNS)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<AddressRow[]>();
  if (error) throw error;
  return (data ?? []).map(fromRow);
}

export async function saveAddress(input: AddressInput, id?: string): Promise<void> {
  const table = browserSupabase().from("customer_addresses");
  const { error } = id
    ? await table.update(toRow(input)).eq("id", id)
    : await table.insert(toRow(input));
  if (error) {
    if (error.message.includes("ADDRESS_LIMIT")) {
      throw new Error("You can save up to 10 addresses. Delete one to add another.");
    }
    throw error;
  }
}

export async function deleteAddress(id: string): Promise<void> {
  const { error } = await browserSupabase().from("customer_addresses").delete().eq("id", id);
  if (error) throw error;
}

export async function makeDefaultAddress(id: string): Promise<void> {
  const { error } = await browserSupabase()
    .from("customer_addresses")
    .update({ is_default: true })
    .eq("id", id);
  if (error) throw error;
}

/** "House 12, Street 4, near the mosque, Sadiqabad, Rawalpindi, Punjab 46000" */
export function addressLine(
  a: Pick<AddressInput, "street" | "landmark" | "city" | "province" | "postalCode">,
): string {
  return [a.street, a.landmark, a.city, [a.province, a.postalCode].filter(Boolean).join(" ")]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(", ");
}
