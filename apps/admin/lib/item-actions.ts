/** Shared types for the item buttons on a sale or purchase page (components/item-actions.tsx). */

/** One item as the buttons need it. `price` is the selling price (sales) or unit cost (purchases). */
export interface ItemView {
  id: string;
  kind: "catalogue" | "custom";
  variantId: string;
  name: string;
  size: string;
  unit: string;
  quantity: number;
  price: number;
  /** Sales, custom items: what it cost you (optional). */
  cost: number | null;
  /** Purchases, custom items: goods kept as inventory rather than an expense. */
  inventory: boolean;
  lineTotal: number;
  paid: number;
  archived: boolean;
}

/** What the edit window sends back. */
export interface ItemPatch {
  kind: "catalogue" | "custom";
  variantId: string;
  name: string;
  size: string;
  unit: string;
  quantity: number;
  price: number;
  cost: number | null;
  inventory: boolean;
}

export type ItemResult = { ok: true; message: string } | { ok: false; error: string };

/** "Rs 1,200" without importing the UI package on the server side of actions. */
export const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;
