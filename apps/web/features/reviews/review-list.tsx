"use client";

import { Children, type ReactNode, useState } from "react";

const FIRST = 6;

/** The first few reviews, and a button for the rest. */
export function ReviewList({ children }: { children: ReactNode }) {
  const [all, setAll] = useState(false);
  const items = Children.toArray(children);
  return (
    <>
      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 lg:grid-cols-3">
        {all ? items : items.slice(0, FIRST)}
      </ul>
      {!all && items.length > FIRST ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="h-12 cursor-pointer self-center rounded-full border-2 border-forest-600 bg-transparent px-6 text-[15px] font-bold text-forest-600 hover:bg-[#eef6ea]"
        >
          Show all {items.length} reviews
        </button>
      ) : null}
    </>
  );
}
