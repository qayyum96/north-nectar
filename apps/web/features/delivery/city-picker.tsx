"use client";

import { cn } from "@northnectar/ui";
import { CITIES } from "@/content/checkout";
import { useDeliveryLocation } from "./location-store";
import { useDeliveryZone } from "./use-delivery-zone";

const CITY_OPTIONS = CITIES.filter((c) => c !== "Other");

/** Inline "Islamabad ▾" / "Choose your city ▾" select, styled like the text around it. */
export function CityPicker({ className }: { className?: string }) {
  const { place } = useDeliveryZone();
  const choose = useDeliveryLocation((s) => s.choose);
  const options =
    place && !CITY_OPTIONS.some((c) => c.toLowerCase() === place.toLowerCase())
      ? [place, ...CITY_OPTIONS]
      : CITY_OPTIONS;
  return (
    <span className="relative inline-flex items-center">
      <select
        aria-label="Delivery city"
        value={place ?? ""}
        onChange={(e) => {
          if (e.target.value) choose(e.target.value);
        }}
        className={cn(
          "[field-sizing:content] cursor-pointer appearance-none border-0 bg-transparent py-0 pr-[13px] pl-0 font-semibold text-inherit underline decoration-[#a9915e] decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-2",
          className,
        )}
      >
        {place ? null : (
          <option value="" disabled className="text-[#1b1a12]">
            Choose your city
          </option>
        )}
        {options.map((c) => (
          <option key={c} value={c} className="text-[#1b1a12]">
            {c}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="pointer-events-none absolute right-0 text-[10px]">
        ▾
      </span>
    </span>
  );
}
