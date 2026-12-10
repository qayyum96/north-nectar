/** What an expense can be linked to: one purchase, other sale or website order (optional). */
export type LinkType = "purchase" | "sale" | "order";

export interface ExpenseLink {
  type: LinkType;
  id: string;
  number: string;
}

/** A purchase, sale or order offered in the expense form's "Related to" picker. */
export interface LinkOption extends ExpenseLink {
  /** "10 Dec 2026 · Rahmani Traders · Rs 126,657" */
  label: string;
}

export const LINK_TYPE_LABEL: Record<LinkType, string> = {
  purchase: "Purchase",
  sale: "Other sale",
  order: "Website order",
};

/** Admin page of the linked record (orders open by number). */
export function linkHref(l: ExpenseLink): string {
  if (l.type === "purchase") return `/purchases/${l.id}`;
  if (l.type === "sale") return `/sales/${l.id}`;
  return `/orders/${encodeURIComponent(l.number)}`;
}
