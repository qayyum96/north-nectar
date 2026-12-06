import {
  type CommerceSettings,
  deliveryOptions,
  paymentMethodsFor,
} from "@northnectar/data/commerce-settings";
import type { DeliveryMethod, PaymentMethod } from "@northnectar/types";

/**
 * Store rules in one place. Prices are whole PKR.
 *
 * PAYMENT METHODS ARE CONFIG-DRIVEN. To add a local card gateway or switch on Stripe later:
 *   1. set the method's `status` to "enabled" (or add a new entry),
 *   2. implement its handler in features/checkout (Phase 5 leaves a typed stub per method).
 * Status meanings: "enabled" = selectable at checkout and shown as a payment badge,
 * "coming_soon" = listed at checkout but disabled (no badge), "hidden" = not shown anywhere.
 * Payment badges (footer, cart, drawer) only ever show enabled methods, so a new gateway's badges
 * appear automatically the moment it is enabled.
 */
export const paymentMethods: PaymentMethod[] = [
  {
    id: "cod",
    label: "Cash on delivery",
    description: "Pay in cash when your order arrives",
    status: "enabled",
    fee: 0,
    badges: ["Cash on delivery"],
  },
  {
    id: "bank_transfer",
    label: "Bank transfer",
    description: "Transfer after placing your order",
    status: "enabled",
    fee: 0,
    badges: ["Bank transfer"],
  },
  {
    id: "mobile_wallet",
    label: "JazzCash or Easypaisa",
    description: "Pay from your mobile wallet",
    status: "enabled",
    fee: 0,
    badges: ["JazzCash", "Easypaisa"],
  },
  {
    // Planned Stripe / local card gateway. Set to "enabled" once the integration exists.
    id: "card",
    label: "Debit or credit card",
    description: "Visa and Mastercard",
    status: "hidden",
    fee: 0,
    badges: ["Visa", "Mastercard"],
  },
];

export const deliveryMethods: DeliveryMethod[] = [
  {
    id: "standard",
    label: "Standard delivery",
    description: "3 to 5 working days, all of Pakistan",
    price: 250,
    freeOverThreshold: true,
    transitDays: [3, 5],
    shortLabel: "Standard",
  },
  {
    id: "express",
    label: "Express delivery",
    description: "1 to 2 working days, major cities",
    price: 450,
    freeOverThreshold: false,
    transitDays: [1, 2],
    shortLabel: "Express",
  },
];

export const commerceConfig = {
  currency: "PKR",
  freeDeliveryThreshold: 10000,
  maxQuantityPerLine: 20,
  lowStockThreshold: 5,
  paymentMethods,
  deliveryMethods,
  /** Values used in Product structured data (shipping and returns). */
  structuredData: {
    standardDeliveryFee: 250,
    handlingDays: [0, 1] as const,
    transitDays: [3, 5] as const,
    returnDays: 7,
  },
} as const;

/** Methods a customer can choose right now. */
export function enabledPaymentMethods(): PaymentMethod[] {
  return paymentMethods.filter((m) => m.status === "enabled");
}

/**
 * Badges for the footer, cart and drawer: only the methods enabled in the admin
 * (Settings > Payments), in checkout order.
 */
export function paymentBadges(settings: CommerceSettings): string[] {
  return paymentMethodsFor(settings).flatMap((m) => m.badges);
}

/* ------------------------------------------------------------------------------------------------
 * Vouchers (created in the admin, checked on the server; see features/vouchers)
 * ---------------------------------------------------------------------------------------------- */

/** A voucher's rule as the server returned it when the customer applied the code. */
export interface VoucherRule {
  /** Upper case, as stored. */
  code: string;
  /** Short description, e.g. "10% off your next order" (may be empty). */
  title: string;
  type: "percent" | "fixed";
  /** Percentage (1 to 100) or a fixed amount in PKR. */
  value: number;
  /** The voucher gives nothing until the subtotal reaches this. */
  minSubtotal: number;
  /** Optional cap for percent vouchers, in PKR. */
  maxDiscount: number | null;
  /** Made for one customer (their email). */
  personal: boolean;
  /** Which items count. Missing on carts saved before vouchers could target products: all. */
  scope?: VoucherScope;
}

/** The products a voucher counts, as voucher_check resolved them (categories become products). */
export interface VoucherScope {
  /** all: every product. include: only `productIds`. exclude: all except `productIds`. */
  appliesTo: "all" | "include" | "exclude";
  /** The chosen categories and products, for messages ("On Herbal Roots only"). */
  names: string[];
  productIds: string[];
  /** Sizes already on sale (compare-at price above price) don't count. */
  excludeSale: boolean;
  saleVariantIds: string[];
}

/** A cart or order line, as far as vouchers care. */
export interface VoucherLine {
  productId: string;
  variantId: string;
  lineTotal: number;
}

/** Whether a line counts towards the voucher. */
export function voucherCounts(voucher: VoucherRule, line: Omit<VoucherLine, "lineTotal">): boolean {
  const scope = voucher.scope;
  if (!scope) return true;
  if (scope.excludeSale && scope.saleVariantIds.includes(line.variantId)) return false;
  if (scope.appliesTo === "include") return scope.productIds.includes(line.productId);
  if (scope.appliesTo === "exclude") return !scope.productIds.includes(line.productId);
  return true;
}

/** Total of the lines the voucher counts: its discount and minimum order use this amount. */
export function voucherSubtotal(
  voucher: VoucherRule | null | undefined,
  lines: VoucherLine[],
): number {
  if (!voucher) return 0;
  return lines.reduce((sum, l) => sum + (voucherCounts(voucher, l) ? l.lineTotal : 0), 0);
}

/** "Dry Fruits", "Dry Fruits and Shilajit", "Dry Fruits, Shilajit or 2 more" (`word` joins). */
function listNames(names: string[], word: "and" | "or"): string {
  if (names.length <= 2) return names.join(` ${word} `);
  if (names.length === 3) return `${names[0]}, ${names[1]} ${word} ${names[2]}`;
  return `${names[0]}, ${names[1]} ${word} ${names.length - 2} more`;
}

/**
 * Which items a voucher is for, in words: "On Dry Fruits only", "Not on Shilajit, Ephedra or
 * sale items", "Not on sale items". Null when it counts every item.
 */
export function voucherScopeLabel(
  scope: Pick<VoucherScope, "appliesTo" | "names" | "excludeSale"> | null | undefined,
): string | null {
  if (!scope) return null;
  const { names } = scope;
  if (scope.appliesTo === "include" && names.length) {
    const list = listNames(names, "and");
    return scope.excludeSale ? `On ${list} only, not on sale items` : `On ${list} only`;
  }
  if (scope.appliesTo === "exclude" && names.length) {
    // "Not on A, B or sale items": sale items join the list as its last entry.
    if (!scope.excludeSale) return `Not on ${listNames(names, "or")}`;
    const shown = names.length > 3 ? [names[0], names[1], `${names.length - 2} more`] : [...names];
    return `Not on ${shown.join(", ")} or sale items`;
  }
  return scope.excludeSale ? "Not on sale items" : null;
}

/**
 * Discount on the amount the voucher counts (`voucherSubtotal`; the whole subtotal for vouchers on
 * every item): 0 when there is no voucher or its minimum order isn't met.
 */
export function voucherDiscount(voucher: VoucherRule | null | undefined, subtotal: number): number {
  if (!voucher || subtotal <= 0 || subtotal < voucher.minSubtotal) return 0;
  let raw =
    voucher.type === "percent" ? Math.round((subtotal * voucher.value) / 100) : voucher.value;
  if (voucher.maxDiscount != null) raw = Math.min(raw, voucher.maxDiscount);
  return Math.min(subtotal, Math.max(0, raw));
}

/** "10% off" / "Rs 500 off", with the cap when there is one. */
export function voucherValueLabel(v: Pick<VoucherRule, "type" | "value" | "maxDiscount">): string {
  if (v.type === "fixed") return `Rs ${v.value.toLocaleString("en-PK")} off`;
  return v.maxDiscount != null
    ? `${v.value}% off, up to Rs ${v.maxDiscount.toLocaleString("en-PK")}`
    : `${v.value}% off`;
}

/* ------------------------------------------------------------------------------------------------
 * Totals (shared by the cart, checkout and the order Server Action, so they always agree)
 * ---------------------------------------------------------------------------------------------- */

export interface Totals {
  subtotal: number;
  discount: number;
  delivery: number;
  paymentFee: number;
  total: number;
}

/**
 * Delivery depends on the city and province (shipping rates by city in the admin). Without an
 * address (the cart) the cheapest zone is used as an estimate; checkout shows the exact fee.
 */
export function computeTotals({
  settings,
  subtotal,
  lines,
  deliveryMethodId = "standard",
  paymentMethodId = "cod",
  voucher,
  city,
  province,
}: {
  settings: CommerceSettings;
  subtotal: number;
  /** The lines, so a voucher for some products only discounts those. */
  lines: VoucherLine[];
  deliveryMethodId?: DeliveryMethod["id"];
  paymentMethodId?: PaymentMethod["id"];
  voucher?: VoucherRule | null;
  city?: string | null;
  province?: string | null;
}): Totals {
  const discount = voucherDiscount(voucher, voucherSubtotal(voucher, lines));
  const afterDiscount = subtotal - discount;
  const options = deliveryOptions(settings, { city, province, amount: afterDiscount });
  const delivery = (options.find((o) => o.id === deliveryMethodId) ?? options[0]!).fee;
  const paymentFee =
    subtotal > 0
      ? (paymentMethodsFor(settings).find((m) => m.id === paymentMethodId)?.fee ?? 0)
      : 0;
  return { subtotal, discount, delivery, paymentFee, total: afterDiscount + delivery + paymentFee };
}

/* ------------------------------------------------------------------------------------------------
 * Payment instructions shown at checkout and on the order confirmation
 * ---------------------------------------------------------------------------------------------- */

/**
 * Bank and wallet details now come from the admin (Settings > Payments) through
 * CommerceSettings; see getCommerceSettings() and useCommerceSettings().
 */
