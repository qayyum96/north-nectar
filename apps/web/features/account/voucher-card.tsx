"use client";

import { cn, formatPkr } from "@northnectar/ui";
import { GiftIcon } from "@northnectar/ui/icons";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useCartStore } from "@/features/cart/store";
import { applyVoucher } from "@/features/vouchers/actions";
import { STALE_PAGE_MESSAGE, isStalePage } from "@/lib/stale-page";
import { voucherScopeLabel, voucherValueLabel } from "@/lib/constants/commerce";
import type { MyVoucher } from "./data";
import { dateTime } from "./orders";

/** One available voucher: what it gives, its terms, and "Use now" (applies it and opens the cart). */
export function VoucherCard({
  voucher,
  compact = false,
}: {
  voucher: MyVoucher;
  compact?: boolean;
}) {
  const router = useRouter();
  const setVoucher = useCartStore((s) => s.setVoucher);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const terms = [
    voucherScopeLabel(voucher.scope),
    voucher.minSubtotal > 0
      ? `On orders over ${formatPkr(voucher.minSubtotal)}`
      : "No minimum order",
    voucher.expiresAt ? `Valid until ${dateTime(voucher.expiresAt)}` : null,
    voucher.usesLeft != null
      ? `${voucher.usesLeft} ${voucher.usesLeft === 1 ? "use" : "uses"} left`
      : null,
  ].filter(Boolean);

  const useNow = () =>
    start(async () => {
      setMessage(null);
      try {
        const result = await applyVoucher(voucher.code);
        if (!result.ok) return setMessage(result.message);
        setVoucher(result.voucher);
        router.push("/cart");
      } catch (error) {
        setMessage(
          isStalePage(error)
            ? STALE_PAGE_MESSAGE
            : "We couldn't apply this voucher. Please try again.",
        );
      }
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(voucher.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the code is visible to copy by hand.
    }
  };

  return (
    <div className="relative flex overflow-hidden rounded-[18px] border border-[#e3d8bf] bg-white">
      {/* Ticket stub with the value */}
      <div
        className={cn(
          "flex flex-none flex-col items-center justify-center gap-1 border-r-2 border-dashed border-[#e3d8bf] bg-[#eef6ea] px-3 text-center text-forest-700",
          compact ? "w-[96px]" : "w-[112px] md:w-[132px]",
        )}
      >
        <GiftIcon size={22} aria-hidden="true" />
        <span className="font-display text-[22px] leading-none font-bold uppercase md:text-[26px]">
          {voucher.type === "percent"
            ? `${voucher.value}%`
            : `Rs ${voucher.value.toLocaleString("en-PK")}`}
        </span>
        <span className="text-[12px] font-bold tracking-[0.08em] uppercase">off</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-[8px] border border-dashed border-forest-600/60 px-2 py-[2px] font-mono text-[15px] font-bold tracking-[0.06em] text-forest-700">
            {voucher.code}
          </span>
          {voucher.personal ? (
            <span className="rounded-full bg-[#fff1d6] px-2 py-[2px] text-[12px] font-bold text-[#8a5a00]">
              Just for you
            </span>
          ) : null}
        </div>
        <p className="m-0 text-[15px] font-bold text-ink">
          {voucher.title || voucherValueLabel(voucher)}
        </p>
        <p className="m-0 text-[13px] leading-[1.5] text-[#6a665a]">{terms.join(" · ")}</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={useNow}
            disabled={pending}
            className="inline-flex h-10 cursor-pointer items-center rounded-full bg-forest-600 px-4 text-[14px] font-bold text-white hover:bg-forest-700 disabled:cursor-wait disabled:opacity-70"
          >
            {pending ? "Applying…" : "Use now"}
          </button>
          <button
            type="button"
            onClick={copy}
            className="inline-flex h-10 cursor-pointer items-center rounded-full border border-[#ddd3bf] bg-white px-4 text-[14px] font-bold text-ink hover:border-forest-600"
          >
            {copied ? "Copied" : "Copy code"}
          </button>
        </div>
        {message ? (
          <p role="status" className="m-0 text-[13px] text-[#8a4513]">
            {message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
