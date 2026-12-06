/** Purchase lines and payments: shared by the purchase form, the CSV import and the pages. */

/** How a purchase was paid. "Paid" is a status, never a method. Same list as the database check. */
export const PAYMENT_METHODS = [
  "Cash",
  "Bank transfer",
  "JazzCash",
  "Easypaisa",
  "Cheque",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type PaymentStatus = "paid" | "partly" | "unpaid";
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  paid: "Paid",
  partly: "Partly paid",
  unpaid: "Unpaid",
};

/** Units for custom items (catalogue sizes are counted in units of that size). */
export const PURCHASE_UNITS = [
  "piece",
  "jar",
  "bottle",
  "pack",
  "box",
  "bag",
  "carton",
  "dozen",
  "kg",
  "g",
  "litre",
  "ml",
] as const;

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

const METHOD_WORDS: [PaymentMethod, string[]][] = [
  ["Cash", ["cash"]],
  [
    "Bank transfer",
    ["banktransfer", "bank", "transfer", "onlinetransfer", "online", "ibft", "banktrf", "bt"],
  ],
  ["JazzCash", ["jazzcash", "jazz"]],
  ["Easypaisa", ["easypaisa", "easypaysa", "easypesa", "easy"]],
  ["Cheque", ["cheque", "check", "chq"]],
];

/** "bank transfer", "Bank Transfer", "IBFT" → "Bank transfer". Null when it isn't a method. */
export function parsePaymentMethod(text: string): PaymentMethod | null {
  const s = squash(text);
  if (!s) return null;
  return METHOD_WORDS.find(([, words]) => words.includes(s))?.[0] ?? null;
}

const STATUS_WORDS: [PaymentStatus, string[]][] = [
  ["paid", ["paid", "fullypaid", "full", "paidinfull", "cleared", "settled"]],
  ["partly", ["partlypaid", "partly", "partial", "partiallypaid", "partpaid", "part", "advance"]],
  ["unpaid", ["unpaid", "notpaid", "due", "pending", "credit", "outstanding"]],
];

export function parsePaymentStatus(text: string): PaymentStatus | null {
  const s = squash(text);
  if (!s) return null;
  return STATUS_WORDS.find(([, words]) => words.includes(s))?.[0] ?? null;
}

/**
 * A "Payment" cell: "Paid", "Partly paid", "Bank transfer", "Paid - Bank transfer",
 * "Paid (Cash)". Empty fields mean the cell didn't say.
 */
export function parsePaymentCell(
  text: string,
): { status: PaymentStatus | null; method: PaymentMethod | null } | { error: string } {
  const t = text.trim();
  if (!t) return { status: null, method: null };
  const whole = { status: parsePaymentStatus(t), method: parsePaymentMethod(t) };
  if (whole.status || whole.method) return whole;
  const parts = t.split(/[-–—/|,()·:]+|\s+by\s+|\s+via\s+/i).filter((p) => p.trim());
  let status: PaymentStatus | null = null;
  let method: PaymentMethod | null = null;
  for (const p of parts) {
    const st = parsePaymentStatus(p);
    const me = parsePaymentMethod(p);
    if (st) status = st;
    else if (me) method = me;
    else return { error: `Payment "${t}" isn't Paid, Partly paid or Unpaid` };
  }
  return { status, method };
}

/** Sizes written in text: "1kg", "40 g", "500 gm", "1.5 litre". */
const SIZE_RE =
  /(\d+(?:\.\d+)?)\s*(kgs?|kilos?|g|gms?|grams?|ml|l|ltrs?|litres?|liters?)(?![a-z])/gi;

/** "500 gm" → "500g", "1 Kg" → "1kg", "2 litres" → "2l". */
export function tidySize(amount: string, unit: string): string {
  const u = unit.toLowerCase();
  const short = /^k/.test(u)
    ? "kg"
    : /^(g|gm|gms|gram|grams)$/.test(u)
      ? "g"
      : u === "ml"
        ? "ml"
        : "l";
  return `${amount}${short}`;
}

/** Every size written in the text, tidied ("Honey 1 Kg" → ["1kg"]). */
export function sizesIn(text: string): string[] {
  return [...text.matchAll(SIZE_RE)].map((m) => tidySize(m[1]!, m[2]!));
}

/** The text with its written sizes taken out. */
export function withoutSizes(text: string): string {
  return text.replace(SIZE_RE, " ");
}

/**
 * Splits an item written in one cell into name and size, using the last size in the text:
 * "Blossom Honey 1kg" → { name: "Blossom Honey", size: "1kg" }; "Banafsha Honey · 40 g" →
 * { name: "Banafsha Honey", size: "40g" }. No size: { name: text, size: "" }.
 */
export function splitNameSize(text: string): { name: string; size: string } {
  const t = text.trim().replace(/\s+/g, " ");
  const matches = [...t.matchAll(SIZE_RE)];
  const last = matches.at(-1);
  if (!last || last.index === undefined) return { name: t, size: "" };
  const name = (t.slice(0, last.index) + t.slice(last.index + last[0].length))
    .replace(/[\s·,\-–—(]+$/g, "")
    .replace(/\(\s*\)/g, "")
    .replace(/^[\s·,\-–—)]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return { name, size: tidySize(last[1]!, last[2]!) };
}

/** "15 jars", "2.5 kg", "1 piece". */
export function quantityLabel(quantity: number, unit: string | null | undefined): string {
  const q = quantity.toLocaleString("en-US", { maximumFractionDigits: 3 });
  if (!unit) return q;
  const plural =
    quantity === 1 || ["kg", "g", "ml", "dozen"].includes(unit)
      ? unit
      : unit === "box"
        ? "boxes"
        : `${unit}s`;
  return `${q} ${plural}`;
}

/** What a purchase line is, for badges and reports. */
export type LineKind = "catalogue" | "inventory" | "expense";
export function lineKind(l: { item_type?: string | null; add_to_inventory?: boolean | null }) {
  if ((l.item_type ?? "catalogue") === "catalogue") return "catalogue" as const;
  return l.add_to_inventory ? ("inventory" as const) : ("expense" as const);
}
export const LINE_KIND_LABEL: Record<LineKind, string> = {
  catalogue: "Catalogue",
  inventory: "Custom · inventory",
  expense: "Custom · expense",
};
