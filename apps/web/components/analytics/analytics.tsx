"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { CONSENT_KEY } from "@/lib/analytics/config";
import { setTrackingCatalog, trackPageView } from "@/lib/analytics/track";
import type { VariantCatalog } from "@/lib/commerce/variant-catalog";

/** The visitor's cookie choice ("granted", "denied" or null), kept in step across tabs. */
export const CONSENT_EVENT = "nn-consent-change";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CONSENT_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CONSENT_EVENT, callback);
  };
}
function readConsent(): string | null {
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
}
export function useConsent(): string | null | undefined {
  // undefined on the server and during hydration, so both renders match.
  return useSyncExternalStore(subscribe, readConsent, () => undefined);
}

/**
 * Browser side of ad measurement: gives the tracker the live catalogue (SKUs, prices) and sends a
 * page view on client-side navigation. The platform scripts are started by <TrackingBootstrap>
 * (and send the first page view themselves). Renders nothing.
 */
export function Analytics({ catalog }: { catalog: VariantCatalog }) {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    setTrackingCatalog(catalog);
  }, [catalog]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(trackPageView, 0);
    return () => clearTimeout(t);
  }, [pathname]);

  return null;
}
