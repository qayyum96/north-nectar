"use client";

import Link from "next/link";
import { CONSENT_KEY, trackingEnabled } from "@/lib/analytics/config";
import { CONSENT_EVENT, useConsent } from "./analytics";

function choose(value: "granted" | "denied") {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Storage blocked: the notice simply shows again next time.
  }
  if (value === "denied") {
    // Scripts already on the page stop collecting; they are not loaded again on later visits.
    try {
      window.fbq?.("consent", "revoke");
      window.gtag?.("consent", "update", {
        ad_storage: "denied",
        analytics_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      (window.ttq as unknown as { revokeConsent?: () => void } | undefined)?.revokeConsent?.();
    } catch {
      // Ignore: nothing more is sent either way (lib/analytics/track.ts checks the choice).
    }
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

/**
 * Cookie notice for analytics and ad measurement (Meta, Google, TikTok). Measurement is on until
 * the visitor declines; the choice is remembered in this browser.
 */
export function ConsentBanner() {
  const consent = useConsent();
  if (!trackingEnabled || consent !== null) return null;
  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[560px] flex-col gap-3 rounded-[18px] border border-[#e3d8bf] bg-white p-4 text-[15px] leading-[1.5] text-[#3f4a40] shadow-[0_14px_40px_rgba(15,42,26,0.18)] sm:flex-row sm:items-center lg:bottom-5"
    >
      <p className="m-0 flex-1">
        We use cookies to measure visits and our ads (Meta, Google, TikTok).{" "}
        <Link href="/privacy-policy" className="font-semibold text-forest-600 underline">
          Privacy policy
        </Link>
      </p>
      <div className="flex flex-none gap-2">
        <button
          type="button"
          onClick={() => choose("denied")}
          className="h-11 cursor-pointer rounded-full border border-[#d8cdb4] bg-white px-4 font-semibold text-ink hover:border-forest-600"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => choose("granted")}
          className="h-11 cursor-pointer rounded-full border-0 bg-forest-600 px-5 font-semibold text-white hover:bg-forest-700"
        >
          OK
        </button>
      </div>
    </div>
  );
}
