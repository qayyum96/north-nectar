"use client";

import { cn } from "@northnectar/ui";
import { UserIcon } from "@northnectar/ui/icons";
import Link from "next/link";
import { customerFirstName, useCustomer } from "./use-customer";

/**
 * Header link to /account: a person icon, or the customer's initial once signed in. The session
 * is read in the browser, so cached pages stay identical for every visitor.
 */
export function AccountButton({ variant }: { variant: "desktop" | "mobile" }) {
  const { ready, user } = useCustomer();
  const initial = user ? customerFirstName(user).charAt(0).toUpperCase() : "";
  const label = user ? "My account and orders" : "Sign in";
  return (
    <Link
      href="/account"
      aria-label={label}
      title={label}
      className={cn(
        "grid place-items-center rounded-full text-ink transition-colors hover:text-forest-600",
        variant === "desktop"
          ? "size-12 border border-[#e3d8bf] bg-white hover:border-forest-600"
          : "size-11",
      )}
    >
      {ready && user && initial ? (
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full bg-forest-600 text-[15px] font-bold text-white"
        >
          {initial}
        </span>
      ) : (
        <UserIcon size={variant === "desktop" ? 22 : 24} />
      )}
    </Link>
  );
}
