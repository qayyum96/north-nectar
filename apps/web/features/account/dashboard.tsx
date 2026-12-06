"use client";

import { cn } from "@northnectar/ui";
import { BagIcon, CheckCircleIcon, GiftIcon, TruckIcon } from "@northnectar/ui/icons";
import type { ComponentType, ReactNode } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { AccountCard, displayName, useAccount } from "./account-shell";
import { AddressSummary, useAddresses } from "./addresses-view";
import { NoOrders, OrderList, OrdersSkeleton, isOpenOrder, useMyOrders } from "./orders";
import { VoucherCard } from "./voucher-card";
import { NoVouchers, VouchersSkeleton, useMyVouchers } from "./vouchers-view";

function Stat({
  label,
  value,
  Icon,
  tone,
}: {
  label: string;
  value: number | null;
  Icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-[18px] border border-[#e8dfcc] bg-white p-4">
      <span className={cn("grid size-11 flex-none place-items-center rounded-full", tone)}>
        <Icon size={20} aria-hidden={true} />
      </span>
      <span className="flex flex-col">
        <span className="font-display text-[26px] leading-none font-bold text-[#0f2a1a]">
          {value ?? "–"}
        </span>
        <span className="text-[13px] font-bold text-[#6a665a]">{label}</span>
      </span>
    </div>
  );
}

function Section({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="m-0 text-[20px] font-bold text-ink">{title}</h2>
        <Link href={href} className="text-[14px] font-bold text-forest-600 hover:underline">
          {linkLabel}
        </Link>
      </div>
      {children}
    </section>
  );
}

/** /account: greeting, overview, recent orders, available vouchers and the default address. */
export function AccountDashboard() {
  const { user, profile } = useAccount();
  const { orders, failed: ordersFailed } = useMyOrders();
  const { vouchers, failed: vouchersFailed } = useMyVouchers();
  const { addresses } = useAddresses();
  const name = displayName(user, profile);
  const defaultAddress = addresses?.find((a) => a.isDefault);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[32px] leading-[1.05] font-bold text-[#0f2a1a] uppercase md:text-[42px]">
          Welcome back, {name}
        </h1>
        <p className="m-0 text-[15px] text-[#6a665a]">
          Track your orders, use your vouchers and keep your details up to date.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Orders"
          value={orders?.length ?? null}
          Icon={BagIcon}
          tone="bg-[#efe7d6] text-[#5a4a2a]"
        />
        <Stat
          label="On the way"
          value={orders ? orders.filter(isOpenOrder).length : null}
          Icon={TruckIcon}
          tone="bg-[#efe7fb] text-[#6a3fb5]"
        />
        <Stat
          label="Delivered"
          value={orders ? orders.filter((o) => o.status === "delivered").length : null}
          Icon={CheckCircleIcon}
          tone="bg-[#e3f4e8] text-[#1d6b3a]"
        />
        <Stat
          label="Vouchers"
          value={vouchers?.length ?? null}
          Icon={GiftIcon}
          tone="bg-[#fff1d6] text-[#8a5a00]"
        />
      </div>

      <Section title="Recent orders" href="/account/orders" linkLabel="All orders">
        {ordersFailed ? (
          <AccountCard>We couldn&apos;t load your orders. Please refresh the page.</AccountCard>
        ) : !orders ? (
          <OrdersSkeleton />
        ) : orders.length === 0 ? (
          <NoOrders />
        ) : (
          <OrderList orders={orders.slice(0, 3)} />
        )}
      </Section>

      <Section title="Available vouchers" href="/account/vouchers" linkLabel="All vouchers">
        {vouchersFailed ? (
          <AccountCard>We couldn&apos;t load your vouchers. Please refresh the page.</AccountCard>
        ) : !vouchers ? (
          <VouchersSkeleton />
        ) : vouchers.length === 0 ? (
          <NoVouchers />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {vouchers.slice(0, 2).map((v) => (
              <VoucherCard key={v.code} voucher={v} compact />
            ))}
          </div>
        )}
      </Section>

      <div className="grid gap-3 lg:grid-cols-2">
        <AccountCard className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="m-0 text-[18px] font-bold text-ink">Default address</h2>
            <Link
              href="/account/addresses"
              className="text-[14px] font-bold text-forest-600 hover:underline"
            >
              {defaultAddress ? "Manage" : "Add"}
            </Link>
          </div>
          {defaultAddress ? (
            <AddressSummary address={defaultAddress} />
          ) : (
            <p className="m-0 text-[15px] text-[#4d4a40]">
              {addresses ? "Save an address to fill in checkout automatically." : "Loading…"}
            </p>
          )}
        </AccountCard>
        <AccountCard className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="m-0 text-[18px] font-bold text-ink">Account details</h2>
            <Link
              href="/account/profile"
              className="text-[14px] font-bold text-forest-600 hover:underline"
            >
              Edit
            </Link>
          </div>
          <div className="flex flex-col gap-1 text-[15px] leading-[1.55] text-[#4d4a40]">
            <span className="font-bold text-ink">{profile?.fullName || name}</span>
            <span>{user.email}</span>
            {profile?.phone ? <span>{profile.phone.replace(/^(\d{4})/, "$1 ")}</span> : null}
          </div>
        </AccountCard>
      </div>
    </div>
  );
}
