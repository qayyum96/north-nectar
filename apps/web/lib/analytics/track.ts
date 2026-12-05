import type { CartLine } from "@northnectar/types";
import type { VariantCatalog } from "@/lib/commerce/variant-catalog";
import { CONSENT_KEY, analyticsIds, trackingEnabled } from "./config";

/**
 * Shop events for Meta, Google (GA4 + Google Ads) and TikTok, sent from the browser. Product ids
 * are variant SKUs, the same ids as the product feed (/feeds/google-products.xml), so ad platforms
 * can match events to catalogue items. Nothing is sent unless tracking is enabled (production,
 * an id configured) and the visitor has not declined in the cookie notice. No names, phone
 * numbers or addresses are ever sent.
 */

type Fn = (...args: unknown[]) => void;
declare global {
  interface Window {
    fbq?: Fn;
    gtag?: Fn;
    ttq?: { track: Fn; page: Fn };
  }
}

export interface TrackedItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  variant?: string;
}

const CURRENCY = "PKR";
let catalog: VariantCatalog = {};

/** Called by the cart provider so add-to-cart events can use SKUs and current prices. */
export function setTrackingCatalog(next: VariantCatalog) {
  catalog = next;
}

export function consentDeclined(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === "denied";
  } catch {
    return false;
  }
}

function send(fire: () => void) {
  if (!trackingEnabled || typeof window === "undefined" || consentDeclined()) return;
  try {
    fire();
  } catch {
    // A blocked or failed ad script must never break the shop.
  }
}

const metaContents = (items: TrackedItem[]) =>
  items.map((i) => ({ id: i.id, quantity: i.quantity, item_price: i.price }));
const tiktokContents = (items: TrackedItem[]) =>
  items.map((i) => ({
    content_id: i.id,
    content_type: "product",
    content_name: i.name,
    quantity: i.quantity,
    price: i.price,
  }));
const googleItems = (items: TrackedItem[]) =>
  items.map((i) => ({
    item_id: i.id,
    item_name: i.name,
    item_variant: i.variant,
    price: i.price,
    quantity: i.quantity,
  }));

/** Page views after client-side navigation (the first page view is sent by each base script). */
export function trackPageView() {
  send(() => {
    window.fbq?.("track", "PageView");
    window.ttq?.page();
    window.gtag?.("event", "page_view", {
      page_location: location.href,
      page_title: document.title,
    });
  });
}

export function trackViewItem(item: TrackedItem) {
  send(() => {
    const value = item.price;
    window.fbq?.("track", "ViewContent", {
      content_ids: [item.id],
      content_type: "product",
      content_name: item.name,
      contents: metaContents([item]),
      value,
      currency: CURRENCY,
    });
    window.ttq?.track("ViewContent", {
      contents: tiktokContents([item]),
      value,
      currency: CURRENCY,
    });
    window.gtag?.("event", "view_item", { currency: CURRENCY, value, items: googleItems([item]) });
  });
}

export function trackAddToCart(variantId: string, quantity: number) {
  const v = catalog[variantId];
  if (!v) return;
  const item: TrackedItem = { id: v.sku, name: v.name, price: v.price, quantity, variant: v.label };
  send(() => {
    const value = item.price * quantity;
    window.fbq?.("track", "AddToCart", {
      content_ids: [item.id],
      content_type: "product",
      content_name: item.name,
      contents: metaContents([item]),
      value,
      currency: CURRENCY,
    });
    window.ttq?.track("AddToCart", { contents: tiktokContents([item]), value, currency: CURRENCY });
    window.gtag?.("event", "add_to_cart", {
      currency: CURRENCY,
      value,
      items: googleItems([item]),
    });
  });
}

export function trackBeginCheckout(lines: CartLine[], total: number) {
  const items: TrackedItem[] = lines.map((l) => ({
    id: catalog[l.variantId]?.sku ?? l.variantId,
    name: l.name,
    price: l.unitPrice,
    quantity: l.quantity,
    variant: l.variantLabel,
  }));
  if (items.length === 0) return;
  send(() => {
    window.fbq?.("track", "InitiateCheckout", {
      content_ids: items.map((i) => i.id),
      content_type: "product",
      contents: metaContents(items),
      num_items: items.reduce((s, i) => s + i.quantity, 0),
      value: total,
      currency: CURRENCY,
    });
    window.ttq?.track("InitiateCheckout", {
      contents: tiktokContents(items),
      value: total,
      currency: CURRENCY,
    });
    window.gtag?.("event", "begin_checkout", {
      currency: CURRENCY,
      value: total,
      items: googleItems(items),
    });
  });
}

const TRACKED_KEY = "nn-tracked-orders";

/** The purchase, once per order (a refresh or a revisit of the confirmation page is ignored). */
export function trackPurchase(order: {
  number: string;
  total: number;
  delivery: number;
  lines: { sku?: string; name: string; label: string; quantity: number; lineTotal: number }[];
}) {
  let tracked: string[] = [];
  try {
    tracked = JSON.parse(localStorage.getItem(TRACKED_KEY) ?? "[]") as string[];
  } catch {
    tracked = [];
  }
  if (tracked.includes(order.number)) return;
  const items: TrackedItem[] = order.lines.map((l) => ({
    id: l.sku ?? l.name,
    name: l.name,
    price: Math.round(l.lineTotal / Math.max(1, l.quantity)),
    quantity: l.quantity,
    variant: l.label,
  }));
  send(() => {
    const value = order.total;
    window.fbq?.(
      "track",
      "Purchase",
      {
        content_ids: items.map((i) => i.id),
        content_type: "product",
        contents: metaContents(items),
        num_items: items.reduce((s, i) => s + i.quantity, 0),
        value,
        currency: CURRENCY,
      },
      { eventID: order.number },
    );
    window.ttq?.track(
      "CompletePayment",
      { contents: tiktokContents(items), value, currency: CURRENCY },
      { event_id: order.number },
    );
    window.gtag?.("event", "purchase", {
      transaction_id: order.number,
      currency: CURRENCY,
      value,
      shipping: order.delivery,
      items: googleItems(items),
    });
    if (analyticsIds.googleAds && analyticsIds.googleAdsPurchaseLabel) {
      window.gtag?.("event", "conversion", {
        send_to: `${analyticsIds.googleAds}/${analyticsIds.googleAdsPurchaseLabel}`,
        value,
        currency: CURRENCY,
        transaction_id: order.number,
      });
    }
  });
  try {
    localStorage.setItem(TRACKED_KEY, JSON.stringify([...tracked, order.number].slice(-20)));
  } catch {
    // Private mode: the purchase may be counted again on refresh; platforms also de-duplicate.
  }
}
