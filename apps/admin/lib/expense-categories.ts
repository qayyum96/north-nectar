/** Ready-made expense categories (decision of 10 Dec 2026). Any other name can be typed in. */
export const EXPENSE_CATEGORIES = [
  "Packaging",
  "Courier and delivery",
  "Rent",
  "Utilities",
  "Marketing and ads",
  "Salaries and wages",
  "Transport and fuel",
  "Equipment",
  "Bank and payment fees",
  "Website and software",
  "Other",
] as const;

/**
 * Charges recorded on supplier purchases (items with "Add to inventory" off, and delivery to the
 * warehouse). They show on the Expenses list and in Reports under this name.
 */
export const PURCHASE_CATEGORY = "Supplier purchases";

/** Hints under the category picker, so the right one is chosen. */
export const CATEGORY_HINT: Record<string, string> = {
  Packaging: "Boxes, jars, bags, labels, tape",
  "Courier and delivery": "TCS, Leopards, Trax, rider charges",
  Rent: "Shop or store rent",
  Utilities: "Electricity, gas, internet, phone",
  "Marketing and ads": "Facebook, Instagram, TikTok, Google ads, printing",
  "Salaries and wages": "Staff pay, daily wages",
  "Transport and fuel": "Petrol, fares, loading",
  Equipment: "Scales, sealers, shelves, tools",
  "Bank and payment fees": "Bank charges, JazzCash or Easypaisa fees",
  "Website and software": "Domain, hosting, apps",
};

/** Ready-made categories first, then the others used before, A to Z. */
export function categoryList(used: string[]): string[] {
  const ready = new Set<string>(EXPENSE_CATEGORIES);
  const extra = [...new Set(used.map((c) => c.trim()).filter((c) => c && !ready.has(c)))].sort(
    (a, b) => a.localeCompare(b),
  );
  return [...EXPENSE_CATEGORIES.filter((c) => c !== "Other"), ...extra, "Other"];
}
