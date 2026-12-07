"use client";

import {
  type ShippingZone,
  freeDeliveryThreshold,
  zoneFor,
} from "@northnectar/data/commerce-settings";
import { useCommerceSettings } from "@/features/cart/commerce-settings";
import { useDeliveryLocation } from "./location-store";

export interface DeliveryZoneInfo {
  /** The visitor's city once known in this browser. */
  place: string | null;
  /** Their delivery zone, or null until a city is known: show no amounts until then. */
  zone: ShippingZone | null;
  /** True when at least one zone offers free delivery. */
  offersFree: boolean;
}

/**
 * The delivery zone that applies to this visitor (see location-store.ts). A province alone is not
 * enough: cities in one province can have different free-delivery amounts.
 */
export function useDeliveryZone(): DeliveryZoneInfo {
  const settings = useCommerceSettings();
  const { city, province, hasHydrated } = useDeliveryLocation();
  const place = hasHydrated && city ? city : null;
  return {
    place,
    zone: place ? zoneFor(settings, place, province) : null,
    offersFree: freeDeliveryThreshold(settings) !== null,
  };
}
