"use client";

import { formatPkr } from "@northnectar/ui";
import { CityPicker } from "./city-picker";
import { useDeliveryZone } from "./use-delivery-zone";

/**
 * Top bar delivery promo for the visitor's city, with an inline city picker:
 * "Free delivery to [Islamabad ▾] over Rs 10,000" (compact, for phones: "Free delivery over
 * Rs 10,000 · [Islamabad ▾]"). The amount differs by city, so until one is known (and on the
 * server render) no amount is shown: "Free delivery on larger orders · [Choose your city ▾]".
 */
export function DeliveryPromo({ compact = false }: { compact?: boolean }) {
  const { zone, offersFree } = useDeliveryZone();

  if (!zone) {
    return (
      <span>
        {offersFree ? "Free delivery on larger orders · " : "Delivery to "}
        <CityPicker />
      </span>
    );
  }
  if (compact) {
    return (
      <span>
        {zone.freeOver !== null
          ? `Free delivery over ${formatPkr(zone.freeOver)}`
          : `Delivery from ${formatPkr(zone.rate)}`}{" "}
        · <CityPicker />
      </span>
    );
  }
  return zone.freeOver !== null ? (
    <span>
      Free delivery to <CityPicker /> over {formatPkr(zone.freeOver)}
    </span>
  ) : (
    <span>
      Delivery to <CityPicker /> from {formatPkr(zone.rate)}
    </span>
  );
}

/** Product page line after "Free delivery": the city's amount, or a city picker until it is known. */
export function FreeDeliveryLine() {
  const { zone } = useDeliveryZone();
  if (!zone) {
    return (
      <span>
        <strong>Free delivery</strong> on larger orders · <CityPicker />
      </span>
    );
  }
  return zone.freeOver !== null ? (
    <span>
      <strong>Free delivery</strong> to <CityPicker /> on orders over {formatPkr(zone.freeOver)}
    </span>
  ) : (
    <span>
      <strong>Delivery</strong> to <CityPicker /> from {formatPkr(zone.rate)}
    </span>
  );
}
