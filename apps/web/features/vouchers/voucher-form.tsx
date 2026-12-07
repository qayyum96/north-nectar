"use client";

import { cn, formatPkr } from "@northnectar/ui";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { cartContent } from "@/content/cart";
import { loadMyVouchers, type MyVoucher } from "@/features/account/data";
import { useCustomer } from "@/features/account/use-customer";
import { useCartStore } from "@/features/cart/store";
import { voucherScopeLabel, voucherSubtotal, voucherValueLabel } from "@/lib/constants/commerce";
import { STALE_PAGE_MESSAGE, isStalePage } from "@/lib/stale-page";
import { applyVoucher } from "./actions";

const copy = cartContent.page.summary;

/**
 * Voucher code entry in the cart. The code is checked on the server (applyVoucher); signed-in
 * customers also get their available vouchers as one-tap buttons.
 */
export function VoucherForm() {
  const voucher = useCartStore((s) => s.voucher);
  const setVoucher = useCartStore((s) => s.setVoucher);
  const lines = useCartStore((s) => s.lines);
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const apply = (code: string) => {
    const wanted = code.trim();
    if (!wanted) return setMessage(copy.enterCode);
    setMessage(null);
    start(async () => {
      try {
        const result = await applyVoucher(wanted);
        if (result.ok) {
          setVoucher(result.voucher);
          setValue("");
        } else {
          setMessage(result.message);
        }
      } catch (error) {
        setMessage(isStalePage(error) ? STALE_PAGE_MESSAGE : copy.codeError);
      }
    });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    apply(value);
  };

  // Only the items the voucher is for count towards its minimum order.
  const counted = voucherSubtotal(
    voucher,
    lines.map((l) => ({
      productId: l.productId,
      variantId: l.variantId,
      lineTotal: l.unitPrice * l.quantity,
    })),
  );
  const scopeLabel = voucher ? voucherScopeLabel(voucher.scope) : null;
  const shortBy = voucher ? voucher.minSubtotal - counted : 0;

  return (
    <div className="flex flex-col gap-[6px]">
      {voucher ? (
        <div className="flex flex-col gap-1 rounded-[12px] border border-dashed border-[#1f6b3a]/50 bg-[#eef6ea] px-[14px] py-[10px]">
          <p className="m-0 flex items-center justify-between gap-3 text-[15px] font-bold text-[#1f6b3a]">
            <span>
              {copy.appliedCode(voucher.code)}
              <span className="font-normal text-[#2e5a3c]"> · {voucherValueLabel(voucher)}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setVoucher(null);
                setMessage(null);
              }}
              className="cursor-pointer text-[14px] font-bold underline"
            >
              {copy.remove}
            </button>
          </p>
          {scopeLabel ? <p className="m-0 text-[14px] text-[#2e5a3c]">{scopeLabel}</p> : null}
          {lines.length > 0 && counted === 0 ? (
            <p className="m-0 text-[14px] text-[#8a4513]">{copy.nothingCounts}</p>
          ) : shortBy > 0 ? (
            <p className="m-0 text-[14px] text-[#8a4513]">
              {scopeLabel ? copy.addMoreOf(formatPkr(shortBy)) : copy.addMore(formatPkr(shortBy))}
            </p>
          ) : null}
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-[6px]">
          <label htmlFor="voucher-code" className="text-[14px] leading-[1.5] font-bold">
            {copy.codeLabel}
          </label>
          <div className="flex gap-2">
            <input
              id="voucher-code"
              value={value}
              onChange={(e) => setValue(e.target.value.toUpperCase())}
              placeholder={copy.codePlaceholder}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={30}
              aria-describedby={message ? "voucher-code-msg" : undefined}
              className="h-12 min-w-0 flex-1 rounded-[10px] border border-[#ddd3bf] bg-white px-[14px] text-[15px] tracking-[0.04em] placeholder:tracking-normal placeholder:text-[#736c5a]"
            />
            <button
              type="submit"
              disabled={pending}
              className="h-[46px] cursor-pointer rounded-[10px] border-0 bg-[#efe7d6] px-[18px] text-[15px] font-bold text-ink hover:bg-[#e5dbc4] disabled:cursor-wait disabled:opacity-70"
            >
              {pending ? copy.checking : copy.apply}
            </button>
          </div>
          {message ? (
            <p id="voucher-code-msg" role="status" className="m-0 text-[14px] text-[#8a4513]">
              {message}
            </p>
          ) : null}
          <MyVoucherButtons onPick={apply} disabled={pending} />
        </form>
      )}
    </div>
  );
}

/** Signed-in customers: their vouchers as buttons (nothing shows for guests). */
function MyVoucherButtons({
  onPick,
  disabled,
}: {
  onPick: (code: string) => void;
  disabled: boolean;
}) {
  const { user } = useCustomer();
  const [vouchers, setVouchers] = useState<MyVoucher[]>([]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    loadMyVouchers()
      .then((list) => active && setVouchers(list.slice(0, 3)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);
  if (!user || vouchers.length === 0) return null;
  return (
    <div className="mt-1 flex flex-col gap-[6px]">
      <span className="text-[13px] font-bold text-[#4d4a40]">{copy.yourVouchers}</span>
      <div className="flex flex-wrap gap-2">
        {vouchers.map((v) => (
          <button
            key={v.code}
            type="button"
            disabled={disabled}
            onClick={() => onPick(v.code)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-full border border-dashed border-[#1f6b3a]/60 bg-white px-3 py-[6px] text-[13px] font-bold text-[#1f6b3a] hover:bg-[#eef6ea] disabled:opacity-60",
            )}
          >
            {v.code}
            <span className="font-normal text-[#4d4a40]">{voucherValueLabel(v)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
