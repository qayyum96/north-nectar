"use client";

import { cn } from "@northnectar/ui";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { fieldStyles } from "@/components/ui";

export interface VoucherCatalog {
  categories: { id: string; name: string }[];
  products: { id: string; name: string; categoryId: string; draft: boolean }[];
  /** Sizes on sale now (a "was" price above the price). */
  saleSizes: number;
}

/**
 * Pick categories and products for a voucher. A ticked category covers all its products,
 * including ones added later; its products then show as included.
 */
export function ScopePicker({
  catalog,
  categoryIds,
  productIds,
  onChange,
  invalid,
}: {
  catalog: VoucherCatalog;
  categoryIds: string[];
  productIds: string[];
  onChange: (next: { categoryIds: string[]; productIds: string[] }) => void;
  invalid?: boolean;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const groups = useMemo(
    () =>
      catalog.categories
        .map((c) => {
          const all = catalog.products.filter((p) => p.categoryId === c.id);
          const categoryMatches = !q || c.name.toLowerCase().includes(q);
          const products = categoryMatches
            ? all
            : all.filter((p) => p.name.toLowerCase().includes(q));
          return {
            ...c,
            total: all.length,
            products,
            show: categoryMatches || products.length > 0,
          };
        })
        .filter((g) => g.show),
    [catalog, q],
  );

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const toggleCategory = (id: string) => {
    const next = toggle(categoryIds, id);
    // A ticked category covers its products, so they don't need to stay ticked one by one.
    const covered = new Set(
      catalog.products.filter((p) => next.includes(p.categoryId)).map((p) => p.id),
    );
    onChange({ categoryIds: next, productIds: productIds.filter((p) => !covered.has(p)) });
  };

  const chosen = categoryIds.length + productIds.length;
  const summary = [
    categoryIds.length
      ? `${categoryIds.length} ${categoryIds.length === 1 ? "category" : "categories"}`
      : null,
    productIds.length
      ? `${productIds.length} ${productIds.length === 1 ? "product" : "products"}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-admin-muted text-[14px]">
          {chosen ? `${summary} chosen` : "Nothing chosen yet"}
        </span>
        {chosen ? (
          <button
            type="button"
            onClick={() => onChange({ categoryIds: [], productIds: [] })}
            className="cursor-pointer text-[14px] font-semibold text-forest-600 hover:underline"
          >
            Clear
          </button>
        ) : null}
      </div>
      <span className="relative block">
        <span className="text-admin-muted pointer-events-none absolute top-[11px] left-[10px]">
          <Icon name="search" size={16} />
        </span>
        <input
          type="search"
          aria-label="Search categories and products"
          placeholder="Search categories and products"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(fieldStyles.input, "pl-[34px]")}
        />
      </span>
      <div
        role="group"
        aria-label="Categories and products"
        className={cn(
          "max-h-[260px] overflow-y-auto rounded-[10px] border bg-white",
          invalid ? "border-[#d92d20]" : "border-[#d4d4d1]",
        )}
      >
        {groups.length === 0 ? (
          <p className="text-admin-muted m-0 px-3 py-4 text-[14px]">Nothing matches “{query}”.</p>
        ) : (
          groups.map((g) => {
            const whole = categoryIds.includes(g.id);
            return (
              <div key={g.id} className="border-b border-[#ecebe7] last:border-b-0">
                <label className="flex cursor-pointer items-center gap-2 bg-[#f7f6f3] px-3 py-2 text-[14px] font-semibold">
                  <input
                    type="checkbox"
                    checked={whole}
                    onChange={() => toggleCategory(g.id)}
                    className="size-4 accent-forest-600"
                  />
                  {g.name}
                  <span className="text-admin-muted font-normal">· whole category ({g.total})</span>
                </label>
                {g.products.map((p) => (
                  <label
                    key={p.id}
                    className={cn(
                      "flex items-center gap-2 py-[6px] pr-3 pl-9 text-[14px]",
                      whole ? "text-admin-muted" : "cursor-pointer",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={whole || productIds.includes(p.id)}
                      disabled={whole}
                      onChange={() =>
                        onChange({ categoryIds, productIds: toggle(productIds, p.id) })
                      }
                      className="size-4 accent-forest-600"
                    />
                    {p.name}
                    {p.draft ? <span className="text-admin-muted">(draft)</span> : null}
                  </label>
                ))}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
