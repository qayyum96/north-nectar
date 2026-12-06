"use server";

import type { VoucherRule } from "@/lib/constants/commerce";
import { signedInCustomerEmail } from "@/lib/supabase/customer";
import { checkVoucher, voucherMessages } from "./check";

export type ApplyVoucherResult =
  { ok: true; voucher: VoucherRule } | { ok: false; message: string };

/**
 * Applies a code in the cart. Personal vouchers need the customer to be signed in with the email
 * they were made for. The order Server Action checks the code again with the order email.
 */
export async function applyVoucher(code: string): Promise<ApplyVoucherResult> {
  if (typeof code !== "string" || code.length > 60) {
    return { ok: false, message: voucherMessages.NOT_FOUND };
  }
  const email = await signedInCustomerEmail();
  const result = await checkVoucher(code, email);
  return result.ok
    ? { ok: true, voucher: result.voucher }
    : { ok: false, message: voucherMessages[result.reason] };
}
