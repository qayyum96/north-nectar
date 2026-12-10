/** What each kind of import expects, how columns are matched and how rows are checked. */
import {
  type PaymentMethod,
  type PaymentStatus,
  parsePaymentCell,
  parsePaymentMethod,
  sizesIn,
  splitNameSize,
  withoutSizes,
} from "./purchase-items";
import { EXPENSE_CATEGORIES, PURCHASE_CATEGORY } from "./expense-categories";
import { CHANNEL_LABEL, type SaleChannel, parseChannel } from "./sale-channels";
import { type Sheet, parseDate, parseNumber } from "./spreadsheet";

export type ImportKind = "products" | "purchases" | "movements" | "sales" | "expenses";

export const KIND_LABEL: Record<ImportKind, string> = {
  products: "Products",
  purchases: "Purchases",
  movements: "Stock movements",
  sales: "Other sales",
  expenses: "Expenses",
};

export interface ImportField {
  key: string;
  label: string;
  required?: boolean;
  synonyms: string[];
}

export const FIELDS: Record<ImportKind, ImportField[]> = {
  // The same columns as Expenses > Export.
  expenses: [
    {
      key: "date",
      label: "Date",
      required: true,
      synonyms: ["date", "expense date", "paid on", "day"],
    },
    {
      key: "category",
      label: "Category",
      required: true,
      synonyms: ["category", "expense category", "head", "expense head", "type", "account"],
    },
    {
      key: "description",
      label: "What it was for",
      synonyms: [
        "description",
        "details",
        "detail",
        "for",
        "particulars",
        "item",
        "purpose",
        "narration",
      ],
    },
    {
      key: "amount",
      label: "Amount",
      required: true,
      synonyms: ["amount", "amount paid", "cost", "total", "price", "spent"],
    },
    {
      key: "method",
      label: "Paid with (Cash, Bank transfer, JazzCash, Easypaisa, Cheque)",
      synonyms: [
        "paid with",
        "payment method",
        "method",
        "mode",
        "payment mode",
        "paid from",
        "payment",
      ],
    },
    {
      key: "paidTo",
      label: "Paid to or supplier",
      synonyms: ["paid to", "payee", "vendor", "supplier", "shop", "paid to or supplier"],
    },
    { key: "paidBy", label: "Paid by", synonyms: ["paid by", "by", "spent by", "staff"] },
    {
      key: "related",
      label: "Related to (purchase, sale or order no.)",
      synonyms: ["related to", "related", "purchase no", "sale no", "order no", "linked to"],
    },
    {
      key: "number",
      label: "Expense no. (skips ones already recorded)",
      synonyms: ["expense", "expense no", "expense number", "number", "no"],
    },
    { key: "notes", label: "Notes", synonyms: ["notes", "note", "remarks", "comment", "comments"] },
  ],
  sales: [
    {
      key: "sale",
      label: "Sale no. (groups lines)",
      synonyms: ["sale", "sale no", "sale number", "order", "order no", "order number"],
    },
    { key: "date", label: "Sale date", synonyms: ["date", "sale date", "order date", "day"] },
    {
      key: "channel",
      label: "Channel (store, wholesale, WhatsApp, marketplace)",
      synonyms: ["channel", "sold via", "source", "sales channel", "platform", "where"],
    },
    {
      key: "customer",
      label: "Customer",
      synonyms: ["customer", "customer name", "buyer", "client", "name", "sold to"],
    },
    { key: "phone", label: "Phone", synonyms: ["phone", "mobile", "contact", "phone no"] },
    { key: "city", label: "City", synonyms: ["city", "town", "location"] },
    {
      key: "reference",
      label: "Receipt or order no.",
      synonyms: [
        "receipt",
        "receipt no",
        "invoice",
        "invoice no",
        "reference",
        "ref",
        "receipt or order no",
        "marketplace order",
      ],
    },
    {
      key: "item",
      label: "Item (product and size, or SKU)",
      required: true,
      synonyms: ["item", "product", "product and size", "description", "item name"],
    },
    { key: "sku", label: "SKU", synonyms: ["sku", "code", "item code"] },
    {
      key: "type",
      label: "Item type (catalogue or custom)",
      synonyms: ["item type", "type", "kind"],
    },
    {
      key: "size",
      label: "Size or packaging",
      synonyms: ["size", "packaging", "size or packaging", "pack size", "weight"],
    },
    { key: "unit", label: "Unit (jar, kg, box…)", synonyms: ["unit", "uom"] },
    {
      key: "quantity",
      label: "Quantity",
      required: true,
      synonyms: ["qty", "quantity", "units", "pcs", "count"],
    },
    {
      key: "unitPrice",
      label: "Unit price",
      required: true,
      synonyms: ["unit price", "price", "rate", "sale price", "selling price"],
    },
    {
      key: "lineTotal",
      label: "Line total (checked)",
      synonyms: ["line total", "line amount", "amount", "subtotal"],
    },
    { key: "discount", label: "Discount (per sale)", synonyms: ["discount", "less"] },
    {
      key: "delivery",
      label: "Delivery charged (per sale)",
      synonyms: ["delivery", "delivery charged", "delivery fee", "shipping", "courier"],
    },
    {
      key: "saleTotal",
      label: "Sale total (checked)",
      synonyms: ["sale total", "order total", "invoice total", "grand total", "total"],
    },
    {
      key: "paid",
      label: "Amount received",
      synonyms: ["paid", "amount paid", "received", "amount received"],
    },
    {
      key: "payment",
      label: "Payment status (paid, partly paid, unpaid)",
      synonyms: ["payment", "payment status", "status", "paid status"],
    },
    {
      key: "method",
      label: "Payment method",
      synonyms: ["payment method", "method", "paid by", "mode", "payment mode"],
    },
    {
      key: "unitCost",
      label: "Your unit cost (custom items)",
      synonyms: ["unit cost", "cost", "cost price", "buying price"],
    },
    { key: "notes", label: "Notes", synonyms: ["notes", "note", "remarks"] },
  ],
  purchases: [
    {
      key: "purchase",
      label: "Purchase no. (groups lines)",
      synonyms: ["purchase", "purchase no", "purchase number", "po", "po no", "po number"],
    },
    {
      key: "date",
      label: "Purchase date",
      synonyms: ["date", "purchase date", "bill date", "invoice date", "day"],
    },
    {
      key: "supplier",
      label: "Supplier",
      required: true,
      synonyms: ["supplier", "vendor", "seller", "from"],
    },
    {
      key: "reference",
      label: "Bill or reference no.",
      synonyms: [
        "bill",
        "bill no",
        "bill number",
        "bill or reference",
        "reference",
        "ref",
        "invoice",
        "invoice no",
        "invoice number",
      ],
    },
    {
      key: "item",
      label: "Item (product and size, or SKU)",
      required: true,
      synonyms: ["item", "product", "product and size", "sku", "description", "item name"],
    },
    {
      key: "type",
      label: "Item type (catalogue, custom or expense)",
      synonyms: ["item type", "type", "kind"],
    },
    {
      key: "size",
      label: "Size or packaging",
      synonyms: ["size", "packaging", "size or packaging", "pack size", "weight"],
    },
    {
      key: "unit",
      label: "Unit (jar, kg, box…)",
      synonyms: ["unit", "uom", "unit of measurement", "unit of measure"],
    },
    {
      key: "quantity",
      label: "Quantity",
      required: true,
      synonyms: ["qty", "quantity", "units", "pcs", "count"],
    },
    {
      key: "unitCost",
      label: "Unit cost",
      required: true,
      synonyms: ["rate", "unit cost", "cost", "price", "unit price"],
    },
    {
      key: "lineTotal",
      label: "Line total (checked)",
      synonyms: ["line total", "line amount", "amount", "subtotal"],
    },
    {
      key: "purchaseTotal",
      label: "Purchase total (checked)",
      synonyms: ["purchase total", "bill total", "invoice total", "grand total"],
    },
    { key: "paid", label: "Amount paid", synonyms: ["paid", "amount paid", "paid amount"] },
    {
      key: "payment",
      label: "Payment status (paid, partly paid, unpaid)",
      synonyms: ["payment", "payment status", "status", "paid status"],
    },
    {
      key: "method",
      label: "Payment method",
      synonyms: ["payment method", "method", "paid by", "mode", "payment mode"],
    },
    { key: "notes", label: "Notes", synonyms: ["notes", "note", "remarks"] },
  ],
  movements: [
    {
      key: "item",
      label: "Product and size (or SKU)",
      required: true,
      synonyms: ["item", "product", "sku", "product and size", "size"],
    },
    {
      key: "change",
      label: "Quantity change (+ or −)",
      synonyms: ["change", "qty", "quantity", "adjustment", "difference"],
    },
    {
      key: "count",
      label: "New on-hand count",
      synonyms: ["count", "counted", "on hand", "stock", "new count", "physical"],
    },
    { key: "reason", label: "Reason", synonyms: ["reason", "type"] },
    { key: "note", label: "Note", synonyms: ["note", "notes", "remarks", "comment"] },
  ],
  products: [
    {
      key: "name",
      label: "Product name",
      required: true,
      synonyms: ["product", "product name", "name", "title"],
    },
    { key: "size", label: "Size", required: true, synonyms: ["size", "variant", "weight", "pack"] },
    { key: "sku", label: "SKU", required: true, synonyms: ["sku", "code", "item code"] },
    {
      key: "price",
      label: "Price",
      required: true,
      synonyms: ["price", "sale price", "retail price", "rate"],
    },
    {
      key: "compare",
      label: "Compare-at price",
      synonyms: ["compare", "compare at", "mrp", "old price", "was"],
    },
    { key: "stock", label: "Opening stock", synonyms: ["stock", "qty", "quantity", "on hand"] },
    { key: "category", label: "Category", synonyms: ["category", "collection", "type"] },
    { key: "tagline", label: "Tagline", synonyms: ["tagline", "subtitle", "short description"] },
    { key: "description", label: "Description", synonyms: ["description", "details", "body"] },
    {
      key: "status",
      label: "Status (active or draft)",
      synonyms: ["status", "published", "visible"],
    },
  ],
};

export const TEMPLATES: Record<ImportKind, string[][]> = {
  // The same columns as Expenses > Export (Expense no. left out: new ones get a number).
  expenses: [
    [
      "Date",
      "Category",
      "What it was for",
      "Amount (PKR)",
      "Paid with",
      "Paid to or supplier",
      "Paid by",
      "Related to",
      "Notes",
    ],
    [
      "01/12/2026",
      "Packaging",
      "200 glass jars 250g",
      "9000",
      "Cash",
      "Raja Bazaar jar shop",
      "",
      "",
      "",
    ],
    [
      "03/12/2026",
      "Courier and delivery",
      "TCS pickups, week 1",
      "2450",
      "JazzCash",
      "TCS",
      "",
      "",
      "",
    ],
    [
      "05/12/2026",
      "Marketing and ads",
      "Facebook ads",
      "5000",
      "Bank transfer",
      "Meta",
      "",
      "",
      "December boost",
    ],
    [
      "06/12/2026",
      "Transport and fuel",
      "Cargo to Rawalpindi",
      "1800",
      "Cash",
      "Daewoo cargo",
      "",
      "PO-0012",
      "",
    ],
  ],
  // The same columns as Other sales > Export. Lines with the same Sale no. are one sale.
  sales: [
    [
      "Sale",
      "Date",
      "Channel",
      "Customer",
      "City",
      "Item",
      "Item type",
      "Quantity",
      "Unit price (PKR)",
      "Line total (PKR)",
      "Discount (PKR)",
      "Sale total (PKR)",
      "Amount received (PKR)",
      "Payment",
      "Payment method",
    ],
    [
      "S-1",
      "01/12/2026",
      "Rawalpindi store",
      "Walk-in",
      "Rawalpindi",
      "NN-SBB-250",
      "Catalogue",
      "2",
      "1500",
      "3000",
      "200",
      "3800",
      "3800",
      "Paid",
      "Cash",
    ],
    [
      "S-1",
      "01/12/2026",
      "Rawalpindi store",
      "Walk-in",
      "Rawalpindi",
      "Loose honey 1kg",
      "Custom",
      "1",
      "1000",
      "1000",
      "200",
      "3800",
      "3800",
      "Paid",
      "Cash",
    ],
    [
      "S-2",
      "02/12/2026",
      "Wholesale",
      "Saddar Dry Fruits",
      "Rawalpindi",
      "NN-SBB-250",
      "Catalogue",
      "20",
      "1200",
      "24000",
      "",
      "24000",
      "10000",
      "Partly paid",
      "Bank transfer",
    ],
  ],
  // The same columns as Purchases > Export, plus Item type and Payment method.
  purchases: [
    [
      "Purchase",
      "Date",
      "Supplier",
      "Bill or reference",
      "Item",
      "Item type",
      "Quantity",
      "Unit cost (PKR)",
      "Line total (PKR)",
      "Purchase total (PKR)",
      "Amount paid (PKR)",
      "Payment",
      "Payment method",
    ],
    [
      "",
      "02/11/2026",
      "Ghanche Berry Collectors",
      "GBC-0001-EXAMPLE",
      "NN-SBB-250",
      "Catalogue",
      "120",
      "610",
      "73200",
      "74100",
      "74100",
      "Paid",
      "Cash",
    ],
    [
      "",
      "02/11/2026",
      "Ghanche Berry Collectors",
      "GBC-0001-EXAMPLE",
      "Cargo to Rawalpindi",
      "Expense",
      "1",
      "900",
      "900",
      "74100",
      "74100",
      "Paid",
      "Cash",
    ],
    [
      "",
      "03/12/2026",
      "Markaz Taiba Pure Honey",
      "958",
      "Blossom Honey 1kg",
      "Custom",
      "15",
      "700",
      "10500",
      "10500",
      "0",
      "Unpaid",
      "",
    ],
  ],
  movements: [
    ["SKU", "Change", "Count", "Reason", "Note"],
    ["NN-SBB-100", "-3", "", "Damaged", "Torn pouches"],
    ["NN-TEA-WT-050", "", "42", "Recount", "Monthly count"],
  ],
  products: [
    [
      "Product name",
      "Size",
      "SKU",
      "Price",
      "Compare-at price",
      "Opening stock",
      "Category",
      "Tagline",
      "Status",
    ],
    [
      "Hunza Apricot Oil",
      "100ml",
      "NN-APO-100",
      "1450",
      "",
      "20",
      "Natural Oils",
      "Cold-pressed in Hunza",
      "draft",
    ],
    ["Hunza Apricot Oil", "250ml", "NN-APO-250", "2900", "3200", "10", "Natural Oils", "", "draft"],
  ],
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** A header without its currency: "Unit cost (PKR)" → "unit cost". */
const headerKey = (h: string) =>
  norm(h)
    .replace(/\b(pkr|rs|rupees)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Best field for each column ("" = Don't import). Each field is used once. Exact names are matched
 * for every column first, so a loose match can't take a field another column names exactly.
 */
export function autoMap(headers: string[], kind: ImportKind): string[] {
  const used = new Set<string>();
  const keys = headers.map(headerKey);
  const out = keys.map((n) => {
    const field = FIELDS[kind].find(
      (f) => !used.has(f.key) && (headerKey(f.label) === n || f.synonyms.includes(n)),
    );
    if (!field) return "";
    used.add(field.key);
    return field.key;
  });
  return out.map((key, i) => {
    if (key) return key;
    const n = keys[i]!;
    const field = FIELDS[kind].find(
      (f) => !used.has(f.key) && f.synonyms.some((s) => n.includes(s) && s.length > 2),
    );
    if (!field) return "";
    used.add(field.key);
    return field.key;
  });
}

export interface CatalogSize {
  id: string;
  sku: string;
  product: string;
  short: string;
  label: string;
  /** Units that can be sold now (stock less what open orders hold). */
  available?: number;
}

const sizeKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/gms?$|grams?$/, "g");

const STOP_WORDS = new Set(["and", "the", "of", "in", "with", "for", "x"]);
const wordsOf = (s: string) =>
  norm(s)
    .split(" ")
    .filter((w) => w && !STOP_WORDS.has(w));
/** "berry" and "berries" are different words; "walnut" and "walnuts" are the same. */
const sameWord = (a: string, b: string) =>
  a === b || a === `${b}s` || b === `${a}s` || a === `${b}es` || b === `${a}es`;

/**
 * Finds the catalogue size for "NN-SBB-250", "Sea Buckthorn 250g", "Dried Sea Buckthorn Berries ·
 * 250g" or "Akhrot Giri 250g". Strict, so an item is never put on an unrelated product: the size
 * must be written exactly, and every word of the name must be in the product's name or short
 * name. "Blossom Honey 1kg" matches nothing unless a product is called that.
 */
export function matchSize(
  text: string,
  sizes: CatalogSize[],
): { id: string; label: string } | { error: string; ambiguous?: boolean } {
  const t = text.trim();
  if (!t) return { error: "Product and size is missing" };
  const found = (s: CatalogSize) => ({ id: s.id, label: `${s.short} · ${s.label}` });
  const bySku = sizes.find((s) => s.sku.toLowerCase() === t.toLowerCase());
  if (bySku) return found(bySku);
  const n = norm(t);
  // Sizes written in the text ("250g", "250 gm", "1 kg"), compared whole: "250g" is not "50g".
  const written = new Set(sizesIn(t));
  const typed = wordsOf(withoutSizes(t));
  if (!typed.length) return { error: "Add the product name, not only the size" };

  const scored = sizes.flatMap((s) => {
    const label = s.label.trim();
    let labelWords: string[] = [];
    if (/^\d/.test(label)) {
      if (!written.has(sizesIn(label)[0] ?? sizeKey(label))) return [];
    } else {
      // Sizes such as "Bulk 25kg": the whole label must be in the text.
      const phrase = norm(label);
      if (!phrase || !` ${n} `.includes(` ${phrase} `)) return [];
      labelWords = wordsOf(withoutSizes(label));
    }
    const rest = typed.filter((w) => !labelWords.some((l) => sameWord(l, w)));
    const full = wordsOf(s.product);
    const short = wordsOf(s.short);
    const has = (list: string[], w: string) => list.some((x) => sameWord(x, w));
    if (!rest.every((w) => has(full, w) || has(short, w))) return [];
    const exactly = (list: string[]) =>
      list.length === rest.length && list.every((w) => has(rest, w));
    return [{ s, fullName: exactly(full), shortName: exactly(short) }];
  });
  if (scored.length === 1) return found(scored[0]!.s);
  if (scored.length > 1) {
    // "Walnut Kernels 250g": the product called exactly that, then the one with that short name.
    const full = scored.filter((c) => c.fullName);
    if (full.length === 1) return found(full[0]!.s);
    const short = scored.filter((c) => c.shortName);
    if (short.length === 1) return found(short[0]!.s);
    return { error: "Matches more than one product; use the SKU", ambiguous: true };
  }
  return { error: "No product and size with this name or SKU" };
}

export interface PreviewRow {
  row: number;
  cells: string[];
  bad: number[];
  problem: string;
}

export interface ValidationResult {
  columns: string[];
  /** CSS grid columns for the preview table. */
  grid: string;
  rows: PreviewRow[];
  ready: Record<string, unknown>[];
  errors: { row: number; message: string }[];
  summary: string;
}

/** What the import checks rows against. */
export interface ImportContext {
  sizes: CatalogSize[];
  today: string;
  categories: string[];
  /** Purchases already recorded, so the same bill isn't imported twice. */
  purchases?: { number: string; supplier: string; reference: string | null }[];
  /** Sales already recorded (not void), so the same receipt isn't imported twice. */
  sales?: { number: string; channel: string; reference: string | null }[];
  /** Expenses already recorded, so the same expense isn't imported twice. */
  expenses?: {
    number: string;
    date: string;
    category: string;
    amount: number;
    description: string;
  }[];
  /** Purchases, other sales and website orders an expense can be related to, by number. */
  links?: { type: "purchase" | "sale" | "order"; id: string; number: string }[];
}

/** Choices made in the import wizard. */
export interface ImportOptions {
  /** Purchases: items that aren't in the catalogue. Sales: anything but "error" = custom item. */
  unknownItems?: UnknownItems;
  /** Sales: the channel for rows that don't say. */
  channel?: SaleChannel | "";
  /** Sales: take catalogue items off stock (false for past sales already counted). */
  reduceStock?: boolean;
}

export function validateRows(
  kind: ImportKind,
  sheet: Sheet,
  mapping: string[],
  ctx: ImportContext,
  options: ImportOptions = {},
): ValidationResult {
  if (kind === "purchases")
    return validatePurchases(sheet, mapping, ctx, options.unknownItems ?? "error");
  if (kind === "sales") return validateSales(sheet, mapping, ctx, options);
  if (kind === "expenses") return validateExpenses(sheet, mapping, ctx);
  const col = (key: string) => mapping.indexOf(key);
  const get = (r: string[], key: string) => (col(key) >= 0 ? (r[col(key)] ?? "") : "");
  const rows: PreviewRow[] = [];
  const ready: Record<string, unknown>[] = [];
  const errors: { row: number; message: string }[] = [];
  const skusSeen = new Set<string>();

  sheet.rows.forEach((r, i) => {
    const rowNo = i + 2; // header is row 1
    const problems: string[] = [];
    const bad: number[] = [];
    const fail = (message: string, column?: number) => {
      problems.push(message);
      if (column !== undefined) bad.push(column);
    };
    if (kind === "movements") {
      const size = matchSize(get(r, "item"), ctx.sizes);
      const change = parseNumber(get(r, "change").replace(/^−/, "-"));
      const count = parseNumber(get(r, "count"));
      if ("error" in size) fail(size.error, 1);
      let mode: "add" | "remove" | "set" | null = null;
      let qty = 0;
      if (count !== null && !Number.isNaN(count) && count >= 0) {
        mode = "set";
        qty = Math.round(count);
      } else if (change !== null && !Number.isNaN(change) && change !== 0) {
        mode = change > 0 ? "add" : "remove";
        qty = Math.abs(Math.round(change));
      } else {
        problems.push(
          count !== null || change !== null
            ? "Change or count must be a number"
            : "Change or count is missing",
        );
        bad.push(2);
      }
      rows.push({
        row: rowNo,
        cells: [
          String(rowNo),
          "label" in size ? size.label : get(r, "item"),
          mode === "set"
            ? `Count ${qty}`
            : mode
              ? `${mode === "add" ? "+" : "−"}${qty}`
              : get(r, "change") || get(r, "count") || "Empty",
          get(r, "reason") || "Recount",
        ],
        bad,
        problem: problems[0] ?? "",
      });
      if (problems.length) errors.push({ row: rowNo, message: problems.join("; ") });
      else {
        ready.push({
          row: rowNo,
          variantId: (size as { id: string }).id,
          mode,
          quantity: qty,
          reason: get(r, "reason").trim() || "Recount",
          note: get(r, "note").trim(),
        });
      }
    } else {
      const name = get(r, "name").trim();
      const sizeLabel = get(r, "size").trim();
      const sku = get(r, "sku").trim().toUpperCase();
      const price = parseNumber(get(r, "price"));
      const compare = parseNumber(get(r, "compare"));
      const stock = parseNumber(get(r, "stock"));
      if (!name) fail("Product name is missing", 1);
      if (!sizeLabel) fail("Size is missing", 2);
      if (!sku) fail("SKU is missing", 3);
      else if (skusSeen.has(sku)) fail("SKU appears twice in the file", 3);
      skusSeen.add(sku);
      if (price === null || Number.isNaN(price) || price <= 0)
        fail(price === null ? "Price is missing" : "Price must be a number", 4);
      if (compare !== null && Number.isNaN(compare))
        problems.push("Compare-at price must be a number");
      if (stock !== null && (Number.isNaN(stock) || stock < 0))
        problems.push("Opening stock must be a number");
      rows.push({
        row: rowNo,
        cells: [
          String(rowNo),
          name || "Empty",
          sizeLabel || "Empty",
          sku || "Empty",
          get(r, "price") || "Empty",
        ],
        bad,
        problem: problems[0] ?? "",
      });
      if (problems.length) errors.push({ row: rowNo, message: problems.join("; ") });
      else {
        const status = /^(active|yes|true|published|1)$/i.test(get(r, "status").trim())
          ? "active"
          : "draft";
        ready.push({
          row: rowNo,
          name,
          size: sizeLabel,
          sku,
          price: Math.round(price!),
          compare: compare && !Number.isNaN(compare) ? Math.round(compare) : null,
          stock: stock && !Number.isNaN(stock) ? Math.round(stock) : 0,
          category: get(r, "category").trim(),
          tagline: get(r, "tagline").trim(),
          description: get(r, "description").trim(),
          status,
        });
      }
    }
  });

  const columns =
    kind === "movements"
      ? ["Row", "Product and size", "Change", "Reason", "Problem"]
      : ["Row", "Product", "Size", "SKU", "Price", "Problem"];

  let summary = "";
  if (kind === "movements") {
    summary = `This changes stock for ${ready.length} ${ready.length === 1 ? "size" : "sizes"}. Each change is logged as an adjustment.`;
  } else {
    const products = new Set(ready.map((x) => String(x.name).toLowerCase())).size;
    summary = `This adds or updates ${ready.length} ${ready.length === 1 ? "size" : "sizes"} across ${products} ${products === 1 ? "product" : "products"}. New products are saved as drafts unless the status says active.`;
  }
  const grid =
    kind === "movements" ? "50px 1.6fr 100px 110px 1.4fr" : "50px 1.4fr 80px 1fr 80px 1.4fr";
  return { columns, grid, rows, ready, errors, summary };
}

/* ------------------------------------------------------------------------------------------------
 * Purchases: one row per line; lines with the same purchase no., date, supplier and bill are one
 * purchase. Totals and payment are checked per purchase, and a purchase is imported whole or not
 * at all (a line with an error holds back the other lines of its purchase).
 * ---------------------------------------------------------------------------------------------- */

/** What to do with an item that isn't in the catalogue and has no Item type. */
export type UnknownItems = "error" | "inventory" | "expense";

/** One line of a purchase, as the import sends it to the server. */
export interface PurchaseImportRow {
  row: number;
  /** Lines with the same group are one purchase. */
  group: string;
  date: string;
  supplier: string;
  reference: string;
  notes: string;
  itemType: "catalogue" | "custom";
  variantId: string | null;
  /** Custom items: name, size or packaging, unit. */
  name: string;
  size: string;
  unit: string;
  /** Custom items: goods kept as inventory (true) or an expense such as cargo (false). */
  inventory: boolean;
  quantity: number;
  unitCost: number;
  /** For the whole purchase (the same on each of its lines). */
  amountPaid: number;
  method: string;
}

const ITEM_TYPES: Record<string, "catalogue" | "custom" | "expense"> = {
  catalogue: "catalogue",
  catalog: "catalogue",
  product: "catalogue",
  custom: "custom",
  "custom item": "custom",
  "custom inventory": "custom",
  inventory: "custom",
  goods: "custom",
  expense: "expense",
  "custom expense": "expense",
  "non inventory": "expense",
  "not stock": "expense",
};

interface PurchaseDraft {
  rowNo: number;
  cells: string[];
  bad: number[];
  problems: string[];
  group: string;
  date: string;
  supplier: string;
  reference: string;
  notes: string;
  item:
    | { itemType: "catalogue"; variantId: string; label: string }
    | { itemType: "custom"; name: string; size: string; inventory: boolean }
    | null;
  unit: string;
  quantity: number;
  unitCost: number;
  lineTotal: number;
  paid: number | null;
  purchaseTotal: number | null;
  status: PaymentStatus | null;
  method: PaymentMethod | null;
}

const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-US")}`;

function validatePurchases(
  sheet: Sheet,
  mapping: string[],
  ctx: ImportContext,
  unknownItems: UnknownItems,
): ValidationResult {
  const col = (key: string) => mapping.indexOf(key);
  const get = (r: string[], key: string) => (col(key) >= 0 ? (r[col(key)] ?? "") : "");
  const recorded = ctx.purchases ?? [];
  const byNumber = new Map(recorded.map((p) => [p.number.toLowerCase(), p]));
  const byBill = new Map(
    recorded
      .filter((p) => p.reference)
      .map((p) => [`${p.supplier.toLowerCase()}|${p.reference!.toLowerCase()}`, p]),
  );

  const drafts = sheet.rows.map((r, i): PurchaseDraft => {
    const rowNo = i + 2; // header is row 1
    const problems: string[] = [];
    const bad: number[] = [];
    const fail = (message: string, column?: number) => {
      problems.push(message);
      if (column !== undefined) bad.push(column);
    };
    const dateText = get(r, "date").trim();
    const date = dateText ? parseDate(dateText) : ctx.today;
    if (!date) fail("Date isn't a date", 1);
    const supplier = get(r, "supplier").trim().replace(/\s+/g, " ");
    if (!supplier) fail("Supplier is missing");
    else if (supplier.length > 80) fail("Supplier name is too long");
    const reference = get(r, "reference").trim();
    if (reference.length > 60) fail("Bill or reference is too long");
    const purchaseNo = get(r, "purchase").trim();
    const notes = get(r, "notes").trim().slice(0, 500);

    // The item: a catalogue size, or a custom item when the file or the import says so.
    const itemText = get(r, "item").trim().replace(/\s+/g, " ");
    const sizeText = get(r, "size").trim().replace(/\s+/g, " ");
    const typeText = get(r, "type").trim();
    const type = typeText ? ITEM_TYPES[norm(typeText)] : undefined;
    if (typeText && !type) fail("Item type must be Catalogue, Custom or Expense", 3);
    const customItem = (inventory: boolean): PurchaseDraft["item"] => {
      const split = sizeText ? { name: itemText, size: sizeText } : splitNameSize(itemText);
      if (!split.name) return (fail("Item name is missing", 2), null);
      if (split.name.length > 160) return (fail("Item name is too long", 2), null);
      if (inventory && !split.size)
        return (fail("Size or packaging is missing (e.g. Blossom Honey 1kg)", 2), null);
      return { itemType: "custom", name: split.name, size: split.size.slice(0, 60), inventory };
    };
    let item: PurchaseDraft["item"] = null;
    if (!itemText) fail("Item is missing", 2);
    else if (type === "custom" || type === "expense") item = customItem(type === "custom");
    else {
      const m = matchSize(sizeText ? `${itemText} ${sizeText}` : itemText, ctx.sizes);
      if ("id" in m) item = { itemType: "catalogue", variantId: m.id, label: m.label };
      else if (type === "catalogue" || m.ambiguous) fail(m.error, 2);
      else if (unknownItems === "error")
        fail(
          m.error.startsWith("No product")
            ? "Not in the catalogue. Mark it Custom in an Item type column, or choose to record such items as custom items"
            : m.error,
          2,
        );
      else item = customItem(unknownItems === "inventory");
    }

    const qty = parseNumber(get(r, "quantity"));
    let quantity = 0;
    if (qty === null) fail("Quantity is missing", 4);
    else if (Number.isNaN(qty) || qty <= 0) fail("Quantity must be a number above 0", 4);
    else if (qty > 10_000_000) fail("Quantity is too large", 4);
    else if (item?.itemType === "catalogue" && !Number.isInteger(qty))
      fail("Catalogue items are counted in whole units", 4);
    else quantity = Math.round(qty * 1000) / 1000;
    const cost = parseNumber(get(r, "unitCost"));
    let unitCost = 0;
    if (cost === null) fail("Unit cost is missing", 5);
    else if (Number.isNaN(cost) || cost < 0) fail("Unit cost must be a number", 5);
    else if (cost > 100_000_000) fail("Unit cost is too large", 5);
    else unitCost = Math.round(cost);
    const lineTotal = Math.round(quantity * unitCost);
    const given = parseNumber(get(r, "lineTotal"));
    if (given !== null) {
      if (Number.isNaN(given)) fail("Line total must be a number");
      else if (quantity > 0 && cost !== null && Math.abs(Math.round(given) - lineTotal) > 1)
        fail(
          `Line total ${rs(given)} isn't ${quantity.toLocaleString("en-US")} × ${rs(unitCost)} = ${rs(lineTotal)}`,
        );
    }

    const paid = parseNumber(get(r, "paid"));
    if (paid !== null && (Number.isNaN(paid) || paid < 0)) fail("Amount paid must be a number");
    const purchaseTotal = parseNumber(get(r, "purchaseTotal"));
    if (purchaseTotal !== null && Number.isNaN(purchaseTotal))
      fail("Purchase total must be a number");
    const payment = parsePaymentCell(get(r, "payment"));
    if ("error" in payment) fail(payment.error);
    const methodText = get(r, "method").trim();
    const method = methodText ? parsePaymentMethod(methodText) : null;
    if (methodText && !method)
      fail(`Payment method must be Cash, Bank transfer, JazzCash, Easypaisa or Cheque`);

    // The same bill twice would add the stock twice.
    const sameNumber = purchaseNo ? byNumber.get(purchaseNo.toLowerCase()) : undefined;
    const sameBill =
      supplier && reference
        ? byBill.get(`${supplier.toLowerCase()}|${reference.toLowerCase()}`)
        : undefined;
    if (sameNumber) fail(`${sameNumber.number} is already recorded`);
    else if (sameBill)
      fail(`Bill ${reference} from ${supplier} is already recorded as ${sameBill.number}`);

    return {
      rowNo,
      cells: [
        String(rowNo),
        dateText || "Today",
        item?.itemType === "catalogue"
          ? item.label
          : item
            ? [item.name, item.size].filter(Boolean).join(" · ")
            : itemText || "Empty",
        item?.itemType === "catalogue"
          ? "Catalogue"
          : item
            ? item.inventory
              ? "Custom"
              : "Expense"
            : typeText || "",
        get(r, "quantity") || "Empty",
        get(r, "unitCost") || "Empty",
      ],
      bad,
      problems,
      group: `${purchaseNo.toLowerCase()}|${date}|${supplier.toLowerCase()}|${reference.toLowerCase()}`,
      date: date ?? "",
      supplier,
      reference,
      notes,
      item,
      unit: get(r, "unit").trim().toLowerCase().slice(0, 20),
      quantity,
      unitCost,
      lineTotal,
      paid: paid !== null && !Number.isNaN(paid) ? Math.round(paid) : null,
      purchaseTotal:
        purchaseTotal !== null && !Number.isNaN(purchaseTotal) ? Math.round(purchaseTotal) : null,
      status: "status" in payment ? payment.status : null,
      method: method ?? ("method" in payment ? payment.method : null),
    };
  });

  // Per purchase: totals and payment.
  const groups = new Map<string, PurchaseDraft[]>();
  for (const d of drafts) groups.set(d.group, [...(groups.get(d.group) ?? []), d]);
  const payments = new Map<string, { amountPaid: number; method: string }>();
  // The export repeats the purchase's amount paid on each line; older templates give it per line.
  const paidPerPurchase = col("purchaseTotal") >= 0;
  for (const [key, g] of groups) {
    const broken = g.filter((d) => d.problems.length);
    if (broken.length) {
      for (const d of g)
        if (!d.problems.length)
          d.problems.push(
            `Another line of this purchase has an error (row ${broken.map((b) => b.rowNo).join(", ")})`,
          );
      continue;
    }
    const problem = (() => {
      const total = g.reduce((s, d) => s + d.lineTotal, 0);
      const one = <T>(values: (T | null)[]) => [
        ...new Set(values.filter((v): v is T => v !== null)),
      ];
      const totals = one(g.map((d) => d.purchaseTotal));
      if (totals.length > 1) return "Purchase total differs between lines of this purchase";
      if (totals.length === 1 && Math.abs(totals[0]! - total) > 1)
        return `Purchase total ${rs(totals[0]!)} doesn't match its lines (${rs(total)}). Add delivery or cargo as an Expense line.`;
      const statuses = one(g.map((d) => d.status));
      if (statuses.length > 1) return "Payment status differs between lines of this purchase";
      const methods = one(g.map((d) => d.method));
      if (methods.length > 1) return "Payment method differs between lines of this purchase";
      const paids = g.map((d) => d.paid).filter((v): v is number => v !== null);
      let amount: number | null = null;
      if (paids.length && paidPerPurchase) {
        if (new Set(paids).size > 1)
          return "Amount paid differs between lines of this purchase; give the purchase's amount on every line or only the first";
        amount = paids[0]!;
      } else if (paids.length) amount = paids.reduce((s, v) => s + v, 0);
      const status = statuses[0] ?? null;
      if (status === "paid") {
        if (amount !== null && amount !== total)
          return `Marked Paid, but the amount paid (${rs(amount)}) isn't the total (${rs(total)})`;
        amount = total;
      } else if (status === "unpaid") {
        if (amount) return `Marked Unpaid, but ${rs(amount)} is paid`;
        amount = 0;
      } else if (status === "partly") {
        if (amount === null || amount <= 0 || amount >= total)
          return `Partly paid needs an amount paid above 0 and below the total (${rs(total)})`;
      } else if (amount !== null && amount > total)
        return `Amount paid (${rs(amount)}) is more than the total (${rs(total)})`;
      payments.set(key, {
        amountPaid: amount ?? 0,
        method: amount ? (methods[0] ?? "") : "",
      });
      return "";
    })();
    if (problem) for (const d of g) d.problems.push(problem);
  }

  const rows: PreviewRow[] = [];
  const ready: PurchaseImportRow[] = [];
  const errors: { row: number; message: string }[] = [];
  for (const d of drafts) {
    rows.push({ row: d.rowNo, cells: d.cells, bad: d.bad, problem: d.problems[0] ?? "" });
    const pay = payments.get(d.group);
    if (d.problems.length || !d.item || !pay) {
      errors.push({ row: d.rowNo, message: d.problems.join("; ") || "Couldn't be read" });
      continue;
    }
    ready.push({
      row: d.rowNo,
      group: d.group,
      date: d.date,
      supplier: d.supplier,
      reference: d.reference,
      notes: d.notes,
      itemType: d.item.itemType,
      variantId: d.item.itemType === "catalogue" ? d.item.variantId : null,
      name: d.item.itemType === "custom" ? d.item.name : "",
      size: d.item.itemType === "custom" ? d.item.size : "",
      unit: d.item.itemType === "custom" ? d.unit : "",
      inventory: d.item.itemType === "catalogue" || d.item.inventory,
      quantity: d.quantity,
      unitCost: d.unitCost,
      amountPaid: pay.amountPaid,
      method: pay.method,
    });
  }

  const purchases = new Set(ready.map((x) => x.group)).size;
  const units = ready.filter((x) => x.itemType === "catalogue").reduce((s, x) => s + x.quantity, 0);
  const custom = ready.filter((x) => x.itemType === "custom").length;
  const money = ready.reduce((s, x) => s + Math.round(x.quantity * x.unitCost), 0);
  const summary =
    `This records ${purchases} ${purchases === 1 ? "purchase" : "purchases"} worth ${rs(money)}` +
    `, adds ${units.toLocaleString("en-US")} ${units === 1 ? "unit" : "units"} to stock` +
    (custom
      ? ` and records ${custom} custom ${custom === 1 ? "item" : "items"}, which don't change stock.`
      : ".");
  return {
    columns: ["Row", "Date", "Item", "Type", "Qty", "Unit cost", "Problem"],
    grid: "50px 96px 1.6fr 84px 60px 90px 1.4fr",
    rows,
    ready: ready as unknown as Record<string, unknown>[],
    errors,
    summary,
  };
}

/* ------------------------------------------------------------------------------------------------
 * Other sales: one row per line; lines with the same sale no., date, channel, customer and receipt
 * are one sale. Totals and payment are checked per sale, and a sale is imported whole or not at all.
 * ---------------------------------------------------------------------------------------------- */

/** One line of a sale, as the import sends it to the server. */
export interface SaleImportRow {
  row: number;
  /** Lines with the same group are one sale. */
  group: string;
  date: string;
  channel: SaleChannel;
  customer: string;
  phone: string;
  city: string;
  reference: string;
  notes: string;
  itemType: "catalogue" | "custom";
  variantId: string | null;
  /** Custom items: name, size or packaging, unit, your cost (null when not given). */
  name: string;
  size: string;
  unit: string;
  unitCost: number | null;
  quantity: number;
  unitPrice: number;
  /** For the whole sale (the same on each of its lines). */
  discount: number;
  delivery: number;
  amountPaid: number;
  method: string;
}

interface SaleDraft {
  rowNo: number;
  cells: string[];
  bad: number[];
  problems: string[];
  group: string;
  date: string;
  channel: SaleChannel | null;
  customer: string;
  phone: string;
  city: string;
  reference: string;
  notes: string;
  item:
    | { itemType: "catalogue"; variantId: string; label: string }
    | { itemType: "custom"; name: string; size: string }
    | null;
  unit: string;
  unitCost: number | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  discount: number | null;
  delivery: number | null;
  paid: number | null;
  saleTotal: number | null;
  status: PaymentStatus | null;
  method: PaymentMethod | null;
}

function validateSales(
  sheet: Sheet,
  mapping: string[],
  ctx: ImportContext,
  options: ImportOptions,
): ValidationResult {
  const col = (key: string) => mapping.indexOf(key);
  const get = (r: string[], key: string) => (col(key) >= 0 ? (r[col(key)] ?? "") : "");
  const recorded = ctx.sales ?? [];
  const byNumber = new Map(recorded.map((s) => [s.number.toLowerCase(), s]));
  const byReceipt = new Map(
    recorded
      .filter((s) => s.reference)
      .map((s) => [`${s.channel}|${s.reference!.toLowerCase()}`, s]),
  );
  const customItems = (options.unknownItems ?? "error") !== "error";
  const reduceStock = options.reduceStock ?? true;
  const money = (text: string, label: string, fail: (m: string) => void) => {
    const n = parseNumber(text);
    if (n === null) return null;
    if (Number.isNaN(n) || n < 0) return (fail(`${label} must be a number`), null);
    return Math.round(n);
  };

  const drafts = sheet.rows.map((r, i): SaleDraft => {
    const rowNo = i + 2; // header is row 1
    const problems: string[] = [];
    const bad: number[] = [];
    const fail = (message: string, column?: number) => {
      problems.push(message);
      if (column !== undefined) bad.push(column);
    };
    const dateText = get(r, "date").trim();
    const date = dateText ? parseDate(dateText) : ctx.today;
    if (!date) fail("Date isn't a date", 1);
    else if (date > ctx.today) fail("Date is in the future", 1);

    const channelText = get(r, "channel").trim();
    let channel: SaleChannel | null = null;
    if (channelText) {
      channel = parseChannel(channelText);
      if (!channel)
        fail("Channel must be Rawalpindi store, Wholesale, WhatsApp / phone or Marketplace", 2);
    } else if (options.channel) channel = options.channel;
    else fail("Channel is missing; choose a channel for rows that don't say", 2);

    const customer = get(r, "customer").trim().replace(/\s+/g, " ").slice(0, 120);
    const phone = get(r, "phone").trim().slice(0, 30);
    const city = get(r, "city").trim().replace(/\s+/g, " ").slice(0, 80);
    const reference = get(r, "reference").trim();
    if (reference.length > 60) fail("Receipt or order no. is too long");
    const saleNo = get(r, "sale").trim();
    const notes = get(r, "notes").trim().slice(0, 500);

    // The item: a catalogue size (by SKU or name), or a custom item.
    const itemText = get(r, "item").trim().replace(/\s+/g, " ");
    const skuText = get(r, "sku").trim();
    const sizeText = get(r, "size").trim().replace(/\s+/g, " ");
    const typeText = get(r, "type").trim();
    const type = typeText ? ITEM_TYPES[norm(typeText)] : undefined;
    if (typeText && !type) fail("Item type must be Catalogue or Custom", 3);
    const customItem = (): SaleDraft["item"] => {
      const split = sizeText ? { name: itemText, size: sizeText } : splitNameSize(itemText);
      if (!split.name) return (fail("Item name is missing", 3), null);
      if (split.name.length > 160) return (fail("Item name is too long", 3), null);
      return { itemType: "custom", name: split.name, size: split.size.slice(0, 60) };
    };
    let item: SaleDraft["item"] = null;
    if (!itemText && !skuText) fail("Item is missing", 3);
    else if (type === "custom" || type === "expense") item = customItem();
    else {
      const m = matchSize(skuText || (sizeText ? `${itemText} ${sizeText}` : itemText), ctx.sizes);
      if ("id" in m) item = { itemType: "catalogue", variantId: m.id, label: m.label };
      else if (type === "catalogue" || m.ambiguous || skuText) fail(m.error, 3);
      else if (!customItems)
        fail(
          m.error.startsWith("No product")
            ? "Not in the catalogue. Mark it Custom in an Item type column, or choose to record such items as custom items"
            : m.error,
          3,
        );
      else item = customItem();
    }

    const qty = parseNumber(get(r, "quantity"));
    let quantity = 0;
    if (qty === null) fail("Quantity is missing", 4);
    else if (Number.isNaN(qty) || qty <= 0) fail("Quantity must be a number above 0", 4);
    else if (qty > 1_000_000) fail("Quantity is too large", 4);
    else if (item?.itemType === "catalogue" && !Number.isInteger(qty))
      fail("Catalogue items are counted in whole units", 4);
    else quantity = Math.round(qty * 1000) / 1000;
    const price = parseNumber(get(r, "unitPrice"));
    let unitPrice = 0;
    if (price === null) fail("Unit price is missing", 5);
    else if (Number.isNaN(price) || price < 0) fail("Unit price must be a number", 5);
    else if (price > 100_000_000) fail("Unit price is too large", 5);
    else unitPrice = Math.round(price);
    const lineTotal = Math.round(quantity * unitPrice);
    const given = parseNumber(get(r, "lineTotal"));
    if (given !== null) {
      if (Number.isNaN(given)) fail("Line total must be a number");
      else if (quantity > 0 && price !== null && Math.abs(Math.round(given) - lineTotal) > 1)
        fail(
          `Line total ${rs(given)} isn't ${quantity.toLocaleString("en-US")} × ${rs(unitPrice)} = ${rs(lineTotal)}`,
        );
    }
    const unitCost =
      item?.itemType === "custom" ? money(get(r, "unitCost"), "Unit cost", fail) : null;

    const discount = money(get(r, "discount"), "Discount", fail);
    const delivery = money(get(r, "delivery"), "Delivery charged", fail);
    const paid = money(get(r, "paid"), "Amount received", fail);
    const saleTotal = parseNumber(get(r, "saleTotal"));
    if (saleTotal !== null && Number.isNaN(saleTotal)) fail("Sale total must be a number");
    const payment = parsePaymentCell(get(r, "payment"));
    if ("error" in payment) fail(payment.error);
    const methodText = get(r, "method").trim();
    const method = methodText ? parsePaymentMethod(methodText) : null;
    if (methodText && !method)
      fail("Payment method must be Cash, Bank transfer, JazzCash, Easypaisa or Cheque");

    // The same sale twice would take the stock off twice.
    const sameNumber = saleNo ? byNumber.get(saleNo.toLowerCase()) : undefined;
    const sameReceipt =
      channel && reference ? byReceipt.get(`${channel}|${reference.toLowerCase()}`) : undefined;
    if (sameNumber) fail(`${sameNumber.number} is already recorded`);
    else if (sameReceipt)
      fail(
        `Receipt ${reference} (${CHANNEL_LABEL[channel!]}) is already recorded as ${sameReceipt.number}`,
      );

    return {
      rowNo,
      cells: [
        String(rowNo),
        dateText || "Today",
        channel ? CHANNEL_LABEL[channel] : channelText || "Missing",
        item?.itemType === "catalogue"
          ? item.label
          : item
            ? `${[item.name, item.size].filter(Boolean).join(" · ")} (custom)`
            : itemText || skuText || "Empty",
        get(r, "quantity") || "Empty",
        get(r, "unitPrice") || "Empty",
      ],
      bad,
      problems,
      group: [saleNo, date, channel, customer, reference]
        .map((x) => (x ?? "").toLowerCase())
        .join("|"),
      date: date ?? "",
      channel,
      customer,
      phone,
      city,
      reference,
      notes,
      item,
      unit: get(r, "unit").trim().toLowerCase().slice(0, 20),
      unitCost,
      quantity,
      unitPrice,
      lineTotal,
      discount,
      delivery,
      paid,
      saleTotal: saleTotal !== null && !Number.isNaN(saleTotal) ? Math.round(saleTotal) : null,
      status: "status" in payment ? payment.status : null,
      method: method ?? ("method" in payment ? payment.method : null),
    };
  });

  // Per sale: totals, payment and stock.
  const groups = new Map<string, SaleDraft[]>();
  for (const d of drafts) groups.set(d.group, [...(groups.get(d.group) ?? []), d]);
  const settled = new Map<
    string,
    { discount: number; delivery: number; amountPaid: number; method: string }
  >();
  // The export repeats the sale's figures on each line; without a Sale total column, amounts
  // received are given per line and added up.
  const perSale = col("saleTotal") >= 0;
  const left = new Map((ctx.sizes ?? []).map((s) => [s.id, s.available ?? Infinity]));
  const labelOf = new Map(ctx.sizes.map((s) => [s.id, `${s.short} · ${s.label}`]));
  for (const [key, g] of groups) {
    const broken = g.filter((d) => d.problems.length);
    if (broken.length) {
      for (const d of g)
        if (!d.problems.length)
          d.problems.push(
            `Another line of this sale has an error (row ${broken.map((b) => b.rowNo).join(", ")})`,
          );
      continue;
    }
    const problem = (() => {
      const one = <T>(values: (T | null)[]) => [
        ...new Set(values.filter((v): v is T => v !== null)),
      ];
      const items = g.reduce((s, d) => s + d.lineTotal, 0);
      const discounts = one(g.map((d) => d.discount));
      if (discounts.length > 1) return "Discount differs between lines of this sale";
      const discount = discounts[0] ?? 0;
      if (discount > items) return `Discount ${rs(discount)} is more than the items (${rs(items)})`;
      const deliveries = one(g.map((d) => d.delivery));
      if (deliveries.length > 1) return "Delivery charged differs between lines of this sale";
      const delivery = deliveries[0] ?? 0;
      const total = items - discount + delivery;
      const totals = one(g.map((d) => d.saleTotal));
      if (totals.length > 1) return "Sale total differs between lines of this sale";
      if (totals.length === 1 && Math.abs(totals[0]! - total) > 1)
        return `Sale total ${rs(totals[0]!)} doesn't match its lines (${rs(items)}${discount ? ` − ${rs(discount)} discount` : ""}${delivery ? ` + ${rs(delivery)} delivery` : ""} = ${rs(total)})`;
      const statuses = one(g.map((d) => d.status));
      if (statuses.length > 1) return "Payment status differs between lines of this sale";
      const methods = one(g.map((d) => d.method));
      if (methods.length > 1) return "Payment method differs between lines of this sale";
      const paids = g.map((d) => d.paid).filter((v): v is number => v !== null);
      let amount: number | null = null;
      if (paids.length && perSale) {
        if (new Set(paids).size > 1)
          return "Amount received differs between lines of this sale; give the sale's amount on every line or only the first";
        amount = paids[0]!;
      } else if (paids.length) amount = paids.reduce((s, v) => s + v, 0);
      const status = statuses[0] ?? null;
      if (status === "paid") {
        if (amount !== null && amount !== total)
          return `Marked Paid, but the amount received (${rs(amount)}) isn't the total (${rs(total)})`;
        amount = total;
      } else if (status === "unpaid") {
        if (amount) return `Marked Unpaid, but ${rs(amount)} is received`;
        amount = 0;
      } else if (status === "partly") {
        if (amount === null || amount <= 0 || amount >= total)
          return `Partly paid needs an amount received above 0 and below the total (${rs(total)})`;
      } else if (amount === null) {
        // No payment columns: a sale outside the website is usually paid on the spot.
        amount = total;
      } else if (amount > total)
        return `Amount received (${rs(amount)}) is more than the total (${rs(total)})`;
      if (reduceStock) {
        const need = new Map<string, number>();
        for (const d of g)
          if (d.item?.itemType === "catalogue")
            need.set(d.item.variantId, (need.get(d.item.variantId) ?? 0) + d.quantity);
        for (const [id, q] of need) {
          const have = left.get(id) ?? 0;
          if (q > have)
            return `Only ${Math.max(0, have)} of ${labelOf.get(id)} left in stock for this sale. Record the purchase first, or import without changing stock`;
        }
        for (const [id, q] of need) left.set(id, (left.get(id) ?? 0) - q);
      }
      settled.set(key, {
        discount,
        delivery,
        amountPaid: amount ?? 0,
        method: amount ? (methods[0] ?? "") : "",
      });
      return "";
    })();
    if (problem) for (const d of g) d.problems.push(problem);
  }

  const rows: PreviewRow[] = [];
  const ready: SaleImportRow[] = [];
  const errors: { row: number; message: string }[] = [];
  for (const d of drafts) {
    rows.push({ row: d.rowNo, cells: d.cells, bad: d.bad, problem: d.problems[0] ?? "" });
    const sale = settled.get(d.group);
    if (d.problems.length || !d.item || !d.channel || !sale) {
      errors.push({ row: d.rowNo, message: d.problems.join("; ") || "Couldn't be read" });
      continue;
    }
    ready.push({
      row: d.rowNo,
      group: d.group,
      date: d.date,
      channel: d.channel,
      customer: d.customer,
      phone: d.phone,
      city: d.city,
      reference: d.reference,
      notes: d.notes,
      itemType: d.item.itemType,
      variantId: d.item.itemType === "catalogue" ? d.item.variantId : null,
      name: d.item.itemType === "custom" ? d.item.name : "",
      size: d.item.itemType === "custom" ? d.item.size : "",
      unit: d.item.itemType === "custom" ? d.unit : "",
      unitCost: d.unitCost,
      quantity: d.quantity,
      unitPrice: d.unitPrice,
      ...sale,
    });
  }

  const sales = new Map<string, number>();
  for (const x of ready)
    sales.set(
      x.group,
      (sales.get(x.group) ?? -x.discount + x.delivery) + Math.round(x.quantity * x.unitPrice),
    );
  const worth = [...sales.values()].reduce((s, v) => s + v, 0);
  const units = ready.filter((x) => x.itemType === "catalogue").reduce((s, x) => s + x.quantity, 0);
  const custom = ready.filter((x) => x.itemType === "custom").length;
  const summary =
    `This records ${sales.size} ${sales.size === 1 ? "sale" : "sales"} worth ${rs(worth)}` +
    (reduceStock
      ? `, takes ${units.toLocaleString("en-US")} ${units === 1 ? "unit" : "units"} off stock`
      : `, ${units.toLocaleString("en-US")} catalogue ${units === 1 ? "unit" : "units"} without changing stock`) +
    (custom ? ` and records ${custom} custom ${custom === 1 ? "item" : "items"}.` : ".");
  return {
    columns: ["Row", "Date", "Channel", "Item", "Qty", "Unit price", "Problem"],
    grid: "50px 96px 130px 1.6fr 60px 90px 1.4fr",
    rows,
    ready: ready as unknown as Record<string, unknown>[],
    errors,
    summary,
  };
}

/* ----------------------------------------------------------------------------------------------
 * Expenses
 * -------------------------------------------------------------------------------------------- */

export interface ExpenseImportRow {
  row: number;
  date: string;
  category: string;
  description: string;
  amount: number;
  method: PaymentMethod;
  paidTo: string;
  paidBy: string;
  notes: string;
  link: { type: "purchase" | "sale" | "order"; id: string } | null;
}

function validateExpenses(sheet: Sheet, mapping: string[], ctx: ImportContext): ValidationResult {
  const col = (key: string) => mapping.indexOf(key);
  const get = (r: string[], key: string) => (col(key) >= 0 ? (r[col(key)] ?? "") : "");
  const recorded = ctx.expenses ?? [];
  const byNumber = new Map(recorded.map((e) => [e.number.toLowerCase(), e]));
  const sameKey = (date: string, category: string, amount: number, description: string) =>
    [date, category.toLowerCase(), amount, description.toLowerCase()].join("|");
  const bySame = new Map(
    recorded.map((e) => [sameKey(e.date, e.category, e.amount, e.description), e]),
  );
  // Known names keep their spelling: "packaging" becomes "Packaging".
  const known = new Map<string, string>();
  for (const c of [...EXPENSE_CATEGORIES, ...recorded.map((e) => e.category)])
    if (!known.has(c.toLowerCase())) known.set(c.toLowerCase(), c);
  const links = new Map((ctx.links ?? []).map((l) => [l.number.toLowerCase(), l]));

  const rows: PreviewRow[] = [];
  const ready: ExpenseImportRow[] = [];
  const errors: { row: number; message: string }[] = [];
  let cashByDefault = 0;
  const newCategories = new Set<string>();

  sheet.rows.forEach((r, i) => {
    const rowNo = i + 2; // header is row 1
    const problems: string[] = [];
    const bad: number[] = [];
    const fail = (message: string, column?: number) => {
      problems.push(message);
      if (column !== undefined) bad.push(column);
    };

    const dateText = get(r, "date").trim();
    const date = dateText ? parseDate(dateText) : null;
    if (!dateText) fail("Date is missing", 1);
    else if (!date) fail("Date isn't a date", 1);
    else if (date > ctx.today) fail("Date is in the future", 1);

    const categoryText = get(r, "category").trim().replace(/\s+/g, " ");
    let category = "";
    if (!categoryText) fail("Category is missing", 2);
    else if (categoryText.toLowerCase() === PURCHASE_CATEGORY.toLowerCase())
      fail("Charges on purchases are recorded on the purchase itself", 2);
    else if (categoryText.length > 60) fail("Category is too long (up to 60 characters)", 2);
    else {
      category = known.get(categoryText.toLowerCase()) ?? categoryText;
      if (!known.has(categoryText.toLowerCase())) newCategories.add(category);
    }

    const description = get(r, "description").trim().replace(/\s+/g, " ");
    if (description.length > 200) fail("What it was for is too long (up to 200 characters)", 3);

    const amountText = get(r, "amount").trim();
    const amount = parseNumber(amountText);
    if (amount === null) fail("Amount is missing", 4);
    else if (Number.isNaN(amount) || amount <= 0) fail("Amount must be a number above 0", 4);
    else if (amount > 1_000_000_000) fail("Amount is too large", 4);

    const methodText = get(r, "method").trim();
    let method: PaymentMethod | null = "Cash";
    if (methodText) {
      method = parsePaymentMethod(methodText);
      if (!method) fail("Paid with must be Cash, Bank transfer, JazzCash, Easypaisa or Cheque", 5);
    }

    const paidTo = get(r, "paidTo").trim().replace(/\s+/g, " ");
    const paidBy = get(r, "paidBy").trim().replace(/\s+/g, " ");
    if (paidTo.length > 120) fail("Paid to is too long (up to 120 characters)");
    if (paidBy.length > 120) fail("Paid by is too long (up to 120 characters)");
    const notes = get(r, "notes").trim();
    if (notes.length > 2000) fail("Notes are too long (up to 2,000 characters)");

    const relatedText = get(r, "related").trim();
    let link: ExpenseImportRow["link"] = null;
    if (relatedText) {
      const found = links.get(relatedText.toLowerCase());
      if (found) link = { type: found.type, id: found.id };
      else fail(`No purchase, sale or order ${relatedText}`);
    }

    const rounded = amount !== null && !Number.isNaN(amount) ? Math.round(amount) : 0;
    const numberText = get(r, "number").trim();
    const already =
      (numberText ? byNumber.get(numberText.toLowerCase()) : undefined) ??
      (date && category && rounded
        ? bySame.get(sameKey(date, category, rounded, description))
        : undefined);
    if (already) fail(`Already recorded as ${already.number}`);

    rows.push({
      row: rowNo,
      cells: [
        String(rowNo),
        date ?? (dateText || "Empty"),
        category || categoryText || "Empty",
        description || "—",
        amountText ? rs(rounded) : "Empty",
        method ?? methodText,
      ],
      bad,
      problem: problems[0] ?? "",
    });
    if (problems.length || !date || !method) {
      errors.push({ row: rowNo, message: problems.join("; ") || "Couldn't be read" });
      return;
    }
    if (!methodText) cashByDefault++;
    ready.push({
      row: rowNo,
      date,
      category,
      description,
      amount: rounded,
      method,
      paidTo,
      paidBy,
      notes,
      link,
    });
  });

  const total = ready.reduce((s, x) => s + x.amount, 0);
  const fresh = [...newCategories].filter((c) => ready.some((x) => x.category === c));
  const summary =
    `This records ${ready.length} ${ready.length === 1 ? "expense" : "expenses"} worth ${rs(total)}.` +
    (fresh.length
      ? ` New ${fresh.length === 1 ? "category" : "categories"}: ${fresh.join(", ")}.`
      : "") +
    (cashByDefault
      ? ` ${cashByDefault} ${cashByDefault === 1 ? "row doesn't" : "rows don't"} say how it was paid, so Cash is used.`
      : "");
  return {
    columns: ["Row", "Date", "Category", "What it was for", "Amount", "Paid with", "Problem"],
    grid: "50px 96px 1.1fr 1.6fr 100px 110px 1.4fr",
    rows,
    ready: ready as unknown as Record<string, unknown>[],
    errors,
    summary,
  };
}
