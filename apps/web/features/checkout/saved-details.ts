"use client";

import { useEffect, useRef, useState } from "react";
import {
  loadAddresses,
  loadProfile,
  type Profile,
  type SavedAddress,
} from "@/features/account/data";
import { useCustomer } from "@/features/account/use-customer";
import { browserSupabase } from "@/lib/supabase/browser";

export interface SavedCheckoutDetails {
  email: string;
  profile: Profile | null;
  /** Default address first. */
  addresses: SavedAddress[];
  /** From the customer's latest order, used only when no address is saved. */
  lastOrder: {
    phone?: string;
    shipping_address?: Partial<
      Record<"fullName" | "street" | "landmark" | "city" | "province" | "postalCode", string>
    >;
  } | null;
}

/**
 * For signed-in customers: their email, profile and saved addresses (or the latest order's
 * details), to fill in checkout. Null for guests and while loading. Nothing here is trusted by the
 * server: checkout validates and re-prices everything as for any guest.
 */
export function useSavedCheckoutDetails(
  /** Called once when the details arrive (e.g. to fill in the form). */
  onLoaded?: (details: SavedCheckoutDetails) => void,
): SavedCheckoutDetails | null {
  const { user } = useCustomer();
  const [details, setDetails] = useState<SavedCheckoutDetails | null>(null);
  const onLoadedRef = useRef(onLoaded);
  const filled = useRef(false);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  });
  // Keyed on the id and email: a token refresh gives a new user object but must not refill.
  const userId = user?.id;
  const email = user?.email;
  useEffect(() => {
    if (!userId || !email) return;
    let active = true;
    (async () => {
      const [profile, addresses] = await Promise.all([
        loadProfile().catch(() => null),
        loadAddresses().catch(() => [] as SavedAddress[]),
      ]);
      let lastOrder: SavedCheckoutDetails["lastOrder"] = null;
      if (addresses.length === 0) {
        const { data } = await browserSupabase().rpc("my_last_details");
        lastOrder = (data as SavedCheckoutDetails["lastOrder"]) ?? null;
      }
      if (!active) return;
      const loaded = { email, profile, addresses, lastOrder };
      setDetails(loaded);
      if (!filled.current) {
        filled.current = true;
        onLoadedRef.current?.(loaded);
      }
    })().catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, email]);
  return userId ? details : null;
}
