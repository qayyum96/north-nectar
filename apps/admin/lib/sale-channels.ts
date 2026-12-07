/** Sales made outside the website: shared by the sale form, the CSV import, pages and reports. */

export const SALE_CHANNELS = ["store", "wholesale", "whatsapp", "marketplace"] as const;
export type SaleChannel = (typeof SALE_CHANNELS)[number];

export const CHANNEL_LABEL: Record<SaleChannel, string> = {
  store: "Rawalpindi store",
  wholesale: "Wholesale / bulk",
  whatsapp: "WhatsApp / phone",
  marketplace: "Marketplace",
};

/** Website orders, for "Sales by channel" next to the channels above. */
export const ORDER_CHANNEL_LABEL = {
  online: "Website",
  admin: "Orders created in admin",
} as const;

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

const CHANNEL_WORDS: [SaleChannel, string[]][] = [
  [
    "store",
    [
      "store",
      "rawalpindistore",
      "rawalpindi",
      "shop",
      "walkin",
      "counter",
      "retail",
      "outlet",
      "pos",
    ],
  ],
  ["wholesale", ["wholesale", "bulk", "wholesalebulk", "distributor", "dealer", "b2b", "trade"]],
  [
    "whatsapp",
    ["whatsapp", "whatsappphone", "phone", "call", "wa", "instagram", "facebook", "social", "dm"],
  ],
  [
    "marketplace",
    ["marketplace", "daraz", "amazon", "foodpanda", "pandamart", "online marketplace", "market"],
  ],
];

/** "Rawalpindi store", "walk-in", "Daraz", "WhatsApp / phone" → the channel. Null if unknown. */
export function parseChannel(text: string): SaleChannel | null {
  const s = squash(text);
  if (!s) return null;
  for (const c of SALE_CHANNELS) if (squash(CHANNEL_LABEL[c]) === s || c === s) return c;
  return CHANNEL_WORDS.find(([, words]) => words.map(squash).includes(s))?.[0] ?? null;
}

export const SALE_UNITS = ["piece", "jar", "bottle", "pack", "box", "kg", "g", "litre"] as const;
