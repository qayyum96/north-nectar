/**
 * Ad and analytics IDs (public by nature), set as build variables in Cloudflare:
 *   NEXT_PUBLIC_META_PIXEL_ID              e.g. 1234567890123456
 *   NEXT_PUBLIC_GA4_ID                     e.g. G-ABC123XYZ9
 *   NEXT_PUBLIC_GOOGLE_ADS_ID              e.g. AW-123456789          (optional)
 *   NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL  e.g. AbCdEfGhIjK123         (optional, with the Ads id)
 *   NEXT_PUBLIC_TIKTOK_PIXEL_ID            e.g. C1A2B3C4D5E6F7G8H9I0
 * Each value must match its platform's format exactly (they are written into inline scripts), so a
 * typo leaves that platform off instead of breaking the page. Tracking only runs on the production
 * site, never on previews or locally.
 */

const pick = (value: string | undefined, format: RegExp): string | null => {
  const v = value?.trim();
  return v && format.test(v) ? v : null;
};

export const analyticsIds = {
  metaPixel: pick(process.env.NEXT_PUBLIC_META_PIXEL_ID, /^\d{10,20}$/),
  ga4: pick(process.env.NEXT_PUBLIC_GA4_ID, /^G-[A-Z0-9]{4,16}$/),
  googleAds: pick(process.env.NEXT_PUBLIC_GOOGLE_ADS_ID, /^AW-\d{6,15}$/),
  googleAdsPurchaseLabel: pick(
    process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL,
    /^[A-Za-z0-9_-]{4,40}$/,
  ),
  tiktokPixel: pick(process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID, /^[A-Z0-9]{10,30}$/),
} as const;

export const trackingEnabled =
  process.env.NEXT_PUBLIC_SITE_ENV === "production" &&
  Boolean(
    analyticsIds.metaPixel ||
    analyticsIds.ga4 ||
    analyticsIds.googleAds ||
    analyticsIds.tiktokPixel,
  );

/** localStorage key holding the visitor's choice from the cookie notice. */
export const CONSENT_KEY = "nn-consent";
