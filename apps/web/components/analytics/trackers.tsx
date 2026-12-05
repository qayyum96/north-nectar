"use client";

import { useEffect, useRef } from "react";
import { type TrackedItem, trackPurchase, trackViewItem } from "@/lib/analytics/track";

/** Product page: ViewContent / view_item for the size shown first. Renders nothing. */
export function TrackViewItem({ item }: { item: TrackedItem }) {
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (sent.current === item.id) return;
    sent.current = item.id;
    trackViewItem(item);
  }, [item]);
  return null;
}

/** Order confirmation: Purchase / purchase / CompletePayment, once per order. Renders nothing. */
export function TrackPurchase({ order }: { order: Parameters<typeof trackPurchase>[0] }) {
  useEffect(() => {
    trackPurchase(order);
  }, [order]);
  return null;
}
