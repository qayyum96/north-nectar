import "server-only";
import type { VoucherRule, VoucherScope } from "@/lib/constants/commerce";
import { supabaseService } from "@/lib/supabase/server";

export type VoucherFailure =
  | "NOT_FOUND"
  | "NOT_STARTED"
  | "EXPIRED"
  | "SIGN_IN"
  | "NOT_YOURS"
  | "USED_UP"
  | "ALREADY_USED"
  | "ERROR";

export type VoucherCheck =
  { ok: true; voucher: VoucherRule } | { ok: false; reason: VoucherFailure };

/** What the customer sees for each failure. */
export const voucherMessages: Record<VoucherFailure, string> = {
  NOT_FOUND: "That code isn't valid. Check it and try again.",
  NOT_STARTED: "This voucher isn't active yet.",
  EXPIRED: "This voucher has expired.",
  SIGN_IN: "This voucher is personal. Sign in to your account to use it.",
  NOT_YOURS: "This voucher belongs to another account.",
  USED_UP: "This voucher has been fully used.",
  ALREADY_USED: "You've already used this voucher.",
  ERROR: "We couldn't check that code. Please try again.",
};

/**
 * Checks a code against the vouchers in the database (function voucher_check, secret key only).
 * `email`: the signed-in customer's email in the cart, the order email at checkout. Personal
 * vouchers and per-customer limits are checked against it. The minimum order is not checked here:
 * the totals give no discount until the subtotal reaches it.
 */
export async function checkVoucher(code: string, email: string | null): Promise<VoucherCheck> {
  const wanted = code.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{2,29}$/.test(wanted)) return { ok: false, reason: "NOT_FOUND" };
  const { data, error } = await supabaseService().rpc("voucher_check", {
    p_code: wanted,
    p_email: email,
  });
  if (error || !data) {
    console.error("[voucher] check failed", error?.message);
    return { ok: false, reason: "ERROR" };
  }
  const result = data as
    | {
        ok: true;
        voucher: VoucherRule & { maxDiscount: number | null; scope?: Partial<VoucherScope> };
      }
    | { ok: false; reason: VoucherFailure };
  if (!result.ok) return { ok: false, reason: result.reason };
  const v = result.voucher;
  return {
    ok: true,
    voucher: {
      code: v.code,
      title: v.title ?? "",
      type: v.type === "percent" ? "percent" : "fixed",
      value: Number(v.value),
      minSubtotal: Number(v.minSubtotal ?? 0),
      maxDiscount: v.maxDiscount == null ? null : Number(v.maxDiscount),
      personal: Boolean(v.personal),
      scope: {
        appliesTo:
          v.scope?.appliesTo === "include" || v.scope?.appliesTo === "exclude"
            ? v.scope.appliesTo
            : "all",
        names: (v.scope?.names ?? []).map(String),
        productIds: (v.scope?.productIds ?? []).map(String),
        excludeSale: Boolean(v.scope?.excludeSale),
        saleVariantIds: (v.scope?.saleVariantIds ?? []).map(String),
      },
    },
  };
}
