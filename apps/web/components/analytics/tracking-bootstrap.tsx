import { CONSENT_KEY, analyticsIds, trackingEnabled } from "@/lib/analytics/config";

const { metaPixel, ga4, googleAds, tiktokPixel } = analyticsIds;
const googleTag = ga4 ?? googleAds;

/**
 * Starts Meta Pixel, the Google tag and TikTok Pixel as the page is parsed, before React runs, so
 * events fired on a first page load (a visitor landing from an ad on a product page) are queued
 * instead of lost. The vendor files themselves load asynchronously and never block the page.
 * Skipped entirely for visitors who declined in the cookie notice. Ids are format-checked in
 * lib/analytics/config.ts, so only digits/letters can reach this inline script.
 */
export function TrackingBootstrap() {
  if (!trackingEnabled) return null;
  const parts: string[] = [];
  if (metaPixel) {
    parts.push(
      `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${metaPixel}');fbq('track','PageView');`,
    );
  }
  if (googleTag) {
    parts.push(
      `var g=document.createElement('script');g.async=true;g.src='https://www.googletagmanager.com/gtag/js?id=${googleTag}';document.head.appendChild(g);window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments);};gtag('js',new Date());${ga4 ? `gtag('config','${ga4}');` : ""}${googleAds ? `gtag('config','${googleAds}');` : ""}`,
    );
  }
  if (tiktokPixel) {
    parts.push(
      `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=d.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=d.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};ttq.load('${tiktokPixel}');ttq.page();}(window,document,'ttq');`,
    );
  }
  const code = `(function(){try{if(localStorage.getItem('${CONSENT_KEY}')==='denied')return;}catch(e){}${parts.join("")}})();`;
  return <script id="nn-tracking" dangerouslySetInnerHTML={{ __html: code }} />;
}
