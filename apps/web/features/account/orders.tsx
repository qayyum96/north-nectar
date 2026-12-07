"use client";

import { buttonVariants, cn, formatPkr } from "@northnectar/ui";
import { CheckIcon, TruckIcon } from "@northnectar/ui/icons";
import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { useEffect, useState } from "react";
import { useCartStore } from "@/features/cart/store";
import { MyReview, type OwnReview } from "@/features/reviews/my-review";
import { browserSupabase } from "@/lib/supabase/browser";

type Status = "pending" | "confirmed" | "shipped" | "delivered" | "returned" | "cancelled";

interface OrderSummary {
  number: string;
  created_at: string;
  status: Status;
  status_label: string;
  payment_status: "unpaid" | "paid" | "refunded";
  total: number;
  item_count: number;
  first_item: string | null;
  first_image: string | null;
}

interface OrderLine {
  name: string;
  variant_label: string;
  image: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
  variant_id: string | null;
  product_id: string | null;
  product_slug: string | null;
  /** The customer's own review of this product. */
  review: OwnReview | null;
}

interface OrderDetailData {
  number: string;
  created_at: string;
  status: Status;
  status_label: string;
  payment_status: "unpaid" | "paid" | "refunded";
  payment_label: string;
  delivery_label: string;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  payment_fee: number;
  total: number;
  courier: string | null;
  tracking_number: string | null;
  phone: string;
  shipping_address: {
    fullName?: string;
    street?: string;
    landmark?: string;
    city?: string;
    province?: string;
    postalCode?: string;
  };
  timeline: Partial<
    Record<
      "placed" | "confirmed" | "shipped" | "delivered" | "cancelled" | "returned",
      string | null
    >
  >;
  lines: OrderLine[];
}

const BADGE: Record<Status, string> = {
  pending: "bg-[#fff1d6] text-[#8a5a00]",
  confirmed: "bg-[#e3eefc] text-[#1f5fae]",
  shipped: "bg-[#efe7fb] text-[#6a3fb5]",
  delivered: "bg-[#e3f4e8] text-[#1d6b3a]",
  returned: "bg-[#fde8e6] text-[#9b2c22]",
  cancelled: "bg-[#ececea] text-[#555555]",
};

export const dateTime = (iso: string, withTime = false) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(new Date(iso));

export function StatusBadge({ status, label }: { status: Status; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center rounded-full px-3 text-[14px] font-bold",
        BADGE[status],
      )}
    >
      {label}
    </span>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[18px] border border-[#e8dfcc] bg-white p-6 text-[16px] leading-[1.6] text-[#4d4a40]">
      {children}
    </div>
  );
}

/** The signed-in customer's orders (placed with their verified email), newest first. */
export function useMyOrders(): { orders: OrderSummary[] | null; failed: boolean } {
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void browserSupabase()
      .rpc("my_orders")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setFailed(true);
        else setOrders((data ?? []) as OrderSummary[]);
      });
    return () => {
      active = false;
    };
  }, []);
  return { orders, failed };
}

/** Orders that are still on their way (not delivered, cancelled or returned). */
export const isOpenOrder = (o: OrderSummary) =>
  o.status === "pending" || o.status === "confirmed" || o.status === "shipped";

export type { OrderSummary };

export function OrdersSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-[104px] animate-pulse rounded-[18px] bg-[#efe7d6]" />
      ))}
    </div>
  );
}

export function NoOrders() {
  return (
    <Notice>
      <p className="m-0 font-bold text-ink">No orders yet with this email.</p>
      <p className="m-0 mt-1">
        Ordered with a different email? Sign out and sign in with that one, and your orders will
        appear here.
      </p>
      <Link
        href="/shop"
        className={buttonVariants({ variant: "primary", size: "sm", className: "mt-4" })}
      >
        Shop all products
      </Link>
    </Notice>
  );
}

/** All of the customer's orders. */
export function MyOrders() {
  const { orders, failed } = useMyOrders();
  if (failed) return <Notice>We couldn&apos;t load your orders. Please refresh the page.</Notice>;
  if (!orders) return <OrdersSkeleton />;
  if (orders.length === 0) return <NoOrders />;
  return <OrderList orders={orders} />;
}

export function OrderList({ orders }: { orders: OrderSummary[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {orders.map((o) => (
        <li key={o.number}>
          <Link
            href={`/account/orders/${o.number}`}
            className="flex items-center gap-4 rounded-[18px] border border-[#e8dfcc] bg-white p-4 hover:border-forest-600 md:p-5"
          >
            <span className="relative size-16 flex-none overflow-hidden rounded-[12px] bg-[#f1e9da]">
              {o.first_image ? (
                <Image src={o.first_image} alt="" fill sizes="64px" className="object-cover" />
              ) : null}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[17px] font-bold text-ink">#{o.number}</span>
                <StatusBadge status={o.status} label={o.status_label} />
              </span>
              <span className="truncate text-[15px] text-[#4d4a40]">
                {o.first_item}
                {o.item_count > 1 ? ` + ${o.item_count - 1} more` : ""}
              </span>
              <span className="text-[14px] text-[#6a665a]">
                {dateTime(o.created_at)} · {formatPkr(o.total)}
              </span>
            </span>
            <span aria-hidden="true" className="text-[22px] text-[#a39b88]">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const STEPS: { key: "placed" | "confirmed" | "shipped" | "delivered"; label: string }[] = [
  { key: "placed", label: "Order received" },
  { key: "confirmed", label: "In process" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

function Timeline({ order }: { order: OrderDetailData }) {
  if (order.status === "cancelled" || order.status === "returned") {
    const at = order.timeline[order.status];
    return (
      <Notice>
        <p className="m-0 font-bold text-ink">
          {order.status === "cancelled" ? "This order was cancelled" : "This order was returned"}
          {at ? ` on ${dateTime(at)}` : ""}.
        </p>
        <p className="m-0 mt-1">Questions? Message us on WhatsApp with your order number.</p>
      </Notice>
    );
  }
  const reached = STEPS.map((s) => Boolean(order.timeline[s.key]));
  return (
    <ol className="m-0 flex list-none flex-col gap-0 p-0">
      {STEPS.map((step, i) => {
        const done = reached[i];
        const at = order.timeline[step.key];
        const current = done && !reached[i + 1];
        return (
          <li key={step.key} className="relative flex gap-4 pb-6 last:pb-0">
            {i < STEPS.length - 1 ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-8 left-[15px] h-[calc(100%-32px)] w-[2px]",
                  reached[i + 1] ? "bg-forest-600" : "bg-[#e3d8bf]",
                )}
              />
            ) : null}
            <span
              className={cn(
                "relative z-10 grid size-8 flex-none place-items-center rounded-full border-2",
                done
                  ? "border-forest-600 bg-forest-600 text-white"
                  : "border-[#d8cdb4] bg-white text-transparent",
              )}
            >
              <CheckIcon size={16} />
            </span>
            <span className="flex flex-col pt-1">
              <span className={cn("text-[16px] font-bold", done ? "text-ink" : "text-[#8a857a]")}>
                {step.label}
                {current ? <span className="sr-only"> (current)</span> : null}
              </span>
              {at ? <span className="text-[14px] text-[#6a665a]">{dateTime(at, true)}</span> : null}
              {step.key === "shipped" && done && (order.courier || order.tracking_number) ? (
                <span className="mt-1 inline-flex items-center gap-2 text-[15px] text-ink">
                  <TruckIcon size={16} className="text-forest-600" />
                  {order.courier ?? "Courier"}
                  {order.tracking_number ? ` · Tracking ${order.tracking_number}` : ""}
                </span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** One of the customer's orders: timeline, items, totals, delivery details and "Order again". */
export function OrderDetail({ number }: { number: string }) {
  const [order, setOrder] = useState<OrderDetailData | null | undefined>(undefined);
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);

  useEffect(() => {
    let active = true;
    void browserSupabase()
      .rpc("my_order", { p_number: number })
      .then(({ data, error }) => {
        if (active) setOrder(error ? null : ((data as OrderDetailData | null) ?? null));
      });
    return () => {
      active = false;
    };
  }, [number]);

  if (order === undefined)
    return <div aria-busy="true" className="h-[420px] animate-pulse rounded-[18px] bg-[#efe7d6]" />;
  if (order === null)
    return (
      <Notice>
        <p className="m-0 font-bold text-ink">We couldn&apos;t find this order in your account.</p>
        <p className="m-0 mt-1">
          It may have been placed with a different email.{" "}
          <Link href="/account" className="font-semibold text-forest-600 underline">
            Back to my orders
          </Link>
        </p>
      </Notice>
    );

  const again = order.lines.filter((l) => l.product_id && l.variant_id && l.product_slug);
  const orderAgain = () => {
    for (const l of again) {
      addItem(
        {
          productId: l.product_id!,
          variantId: l.variant_id!,
          slug: l.product_slug!,
          name: l.name,
          variantLabel: l.variant_label,
          unitPrice: l.unit_price,
          image: { src: l.image ?? "", alt: l.name },
        },
        l.quantity,
      );
    }
    openDrawer();
  };
  const a = order.shipping_address;
  const paid = order.payment_status === "paid";
  // Once per product, also when the order has two sizes of it.
  const canReview = (l: OrderLine, i: number) =>
    order.status === "delivered" &&
    l.product_id !== null &&
    l.product_slug !== null &&
    order.lines.findIndex((x) => x.product_id === l.product_id) === i;
  const saveReview = (productId: string, review: OwnReview) =>
    setOrder({
      ...order,
      lines: order.lines.map((l) => (l.product_id === productId ? { ...l, review } : l)),
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-[32px] leading-[1.05] font-bold text-[#0f2a1a] uppercase md:text-[44px]">
            Order #{order.number}
          </h1>
          <p className="m-0 text-[15px] text-[#6a665a]">
            Placed {dateTime(order.created_at, true)}
          </p>
        </div>
        <StatusBadge status={order.status} label={order.status_label} />
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <section
          aria-label="Order status"
          className="min-w-0 flex-[1_1_300px] rounded-[18px] border border-[#e8dfcc] bg-white p-5 md:p-6"
        >
          <Timeline order={order} />
        </section>

        <section
          aria-label="Items"
          className="min-w-0 flex-[1.4_1_380px] rounded-[18px] border border-[#e8dfcc] bg-white p-5 md:p-6"
        >
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            {order.lines.map((l, i) => (
              <li key={`${l.name}-${l.variant_label}-${i}`} className="flex flex-col gap-3">
                <div className="flex items-center gap-4">
                  <span className="relative size-16 flex-none overflow-hidden rounded-[12px] bg-[#f1e9da]">
                    {l.image ? (
                      <Image src={l.image} alt="" fill sizes="64px" className="object-cover" />
                    ) : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    {l.product_slug ? (
                      <Link
                        href={`/products/${l.product_slug}`}
                        className="font-bold text-ink hover:text-forest-600"
                      >
                        {l.name}
                      </Link>
                    ) : (
                      <span className="font-bold text-ink">{l.name}</span>
                    )}
                    <span className="text-[14px] text-[#6a665a]">
                      {l.variant_label} · {l.quantity} × {formatPkr(l.unit_price)}
                    </span>
                  </span>
                  <span className="font-semibold text-ink">{formatPkr(l.line_total)}</span>
                </div>
                {canReview(l, i) ? (
                  <MyReview
                    orderNumber={order.number}
                    productId={l.product_id!}
                    productName={l.name}
                    customerName={a.fullName ?? ""}
                    city={a.city}
                    review={l.review}
                    onSaved={(review) => saveReview(l.product_id!, review)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
          <dl className="m-0 mt-5 flex flex-col gap-2 border-t border-[#f0e9da] pt-4 text-[15px]">
            {(
              [
                ["Subtotal", order.subtotal],
                ...(order.discount ? [["Discount", -order.discount]] : []),
                ["Delivery", order.delivery_fee],
                ...(order.payment_fee ? [["Payment fee", order.payment_fee]] : []),
              ] as [string, number][]
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-[#4d4a40]">
                <dt>{k}</dt>
                <dd className="m-0">{v === 0 && k === "Delivery" ? "Free" : formatPkr(v)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 text-[17px] font-bold text-ink">
              <dt>Total</dt>
              <dd className="m-0">{formatPkr(order.total)}</dd>
            </div>
          </dl>
          {again.length > 0 ? (
            <button
              type="button"
              onClick={orderAgain}
              className={buttonVariants({
                variant: "primary",
                size: "md",
                fullWidth: true,
                className: "mt-5",
              })}
            >
              Order again
            </button>
          ) : null}
        </section>
      </div>

      <div className="flex flex-wrap gap-6">
        <section
          aria-label="Delivery"
          className="min-w-0 flex-[1_1_300px] rounded-[18px] border border-[#e8dfcc] bg-white p-5 text-[15px] leading-[1.6] text-[#4d4a40] md:p-6"
        >
          <h2 className="m-0 mb-2 text-[16px] font-bold text-ink">Delivery</h2>
          <p className="m-0">
            {a.fullName}
            <br />
            {a.street}
            {a.landmark ? `, ${a.landmark}` : ""}
            <br />
            {[a.city, a.province, a.postalCode].filter(Boolean).join(", ")}
            <br />
            {order.phone}
          </p>
          <p className="m-0 mt-2">{order.delivery_label}</p>
        </section>
        <section
          aria-label="Payment"
          className="min-w-0 flex-[1_1_300px] rounded-[18px] border border-[#e8dfcc] bg-white p-5 text-[15px] leading-[1.6] text-[#4d4a40] md:p-6"
        >
          <h2 className="m-0 mb-2 text-[16px] font-bold text-ink">Payment</h2>
          <p className="m-0">{order.payment_label}</p>
          <p className="m-0 font-semibold text-ink">
            {paid ? "Paid" : order.payment_status === "refunded" ? "Refunded" : "To pay"}
          </p>
        </section>
      </div>
    </div>
  );
}
