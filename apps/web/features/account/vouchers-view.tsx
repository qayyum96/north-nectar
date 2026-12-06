"use client";

import { cn, formatPkr } from "@northnectar/ui";
import { useEffect, useState } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { AccountCard, AccountHeading } from "./account-shell";
import { loadMyVouchers, loadUsedVouchers, type MyVoucher, type UsedVoucher } from "./data";
import { dateTime } from "./orders";
import { VoucherCard } from "./voucher-card";

/** The customer's vouchers: available now, then the ones used on past orders. */
export function useMyVouchers(): { vouchers: MyVoucher[] | null; failed: boolean } {
  const [vouchers, setVouchers] = useState<MyVoucher[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadMyVouchers()
      .then((v) => active && setVouchers(v))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);
  return { vouchers, failed };
}

export function VouchersSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="grid gap-3 lg:grid-cols-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-[150px] animate-pulse rounded-[18px] bg-[#efe7d6]" />
      ))}
    </div>
  );
}

export function NoVouchers() {
  return (
    <AccountCard className="text-[15px] leading-[1.6] text-[#4d4a40]">
      <p className="m-0 font-bold text-ink">No vouchers right now.</p>
      <p className="m-0 mt-1">
        When we send you a voucher, it appears here. Join our newsletter to hear about offers first.
      </p>
    </AccountCard>
  );
}

export function VouchersView() {
  const { vouchers, failed } = useMyVouchers();
  const [used, setUsed] = useState<UsedVoucher[] | null>(null);
  useEffect(() => {
    let active = true;
    loadUsedVouchers()
      .then((u) => active && setUsed(u))
      .catch(() => active && setUsed([]));
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <AccountHeading
        title="Vouchers"
        text="Tap “Use now” to add a voucher to your cart, or enter its code in the cart."
      />
      <section aria-labelledby="available-title" className="flex flex-col gap-3">
        <h2 id="available-title" className="m-0 text-[20px] font-bold text-ink">
          Available
        </h2>
        {failed ? (
          <AccountCard>We couldn&apos;t load your vouchers. Please refresh the page.</AccountCard>
        ) : !vouchers ? (
          <VouchersSkeleton />
        ) : vouchers.length === 0 ? (
          <NoVouchers />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {vouchers.map((v) => (
              <VoucherCard key={v.code} voucher={v} />
            ))}
          </div>
        )}
      </section>

      {used && used.length > 0 ? (
        <section aria-labelledby="used-title" className="mt-8 flex flex-col gap-3">
          <h2 id="used-title" className="m-0 text-[20px] font-bold text-ink">
            Used
          </h2>
          <AccountCard className="p-0 md:p-0">
            <ul className="m-0 list-none p-0">
              {used.map((u) => (
                <li
                  key={`${u.code}-${u.orderNumber}`}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1ebdd] px-5 py-4 last:border-b-0"
                >
                  <span className="flex flex-col">
                    <span className="font-mono text-[15px] font-bold tracking-[0.06em] text-ink">
                      {u.code}
                    </span>
                    <span className="text-[13px] text-[#6a665a]">
                      {dateTime(u.usedAt)} ·{" "}
                      <Link
                        href={`/account/orders/${u.orderNumber}`}
                        className="font-bold text-forest-600 hover:underline"
                      >
                        Order #{u.orderNumber}
                      </Link>
                    </span>
                  </span>
                  <span
                    className={cn(
                      "text-[15px] font-bold",
                      u.cancelled ? "text-[#8a8577] line-through" : "text-forest-700",
                    )}
                  >
                    {u.discount > 0 ? `Saved ${formatPkr(u.discount)}` : "Used"}
                    {u.cancelled ? <span className="sr-only"> (order cancelled)</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </AccountCard>
        </section>
      ) : null}
    </>
  );
}
