/**
 * Email sending and layout, and the order emails (customer receipt, shipped / delivered / cancelled
 * updates, new-order alert for the shop). Contact form emails are in contact-emails.ts. Sent through
 * the Resend HTTP API so they work on Cloudflare Workers without an SDK.
 *
 * Settings (Worker secrets / variables, on both the shop and the admin):
 *   RESEND_API_KEY      Resend API key (secret). Without it nothing is sent.
 *   EMAIL_FROM          optional, default "North Nectar <orders@northnectar.com>"
 *   ORDER_ALERT_EMAIL   optional, shop only: where new-order alerts go (comma-separate several)
 * Sending never throws: a failed email is logged and the order carries on.
 */

export const SITE = "https://northnectar.com";
export const ADMIN = "https://admin.northnectar.com";
/** The shop's inbox. */
export const SHOP_EMAIL = "info@northnectar.com";
export const WHATSAPP = "0316 4354407";
export const WHATSAPP_URL = "https://wa.me/923164354407";

export interface EmailOrder {
  number: string;
  email: string;
  phone: string;
  name: string;
  addressLines: string[];
  lines: { name: string; label: string; quantity: number; lineTotal: number }[];
  subtotal: number;
  discount: number;
  delivery: number;
  paymentFee: number;
  total: number;
  deliveryLabel: string;
  paymentMethodId: string;
  paymentLabel: string;
  courier?: string | null;
  tracking?: string | null;
}

export interface Mail {
  to: string[];
  subject: string;
  html: string;
  text: string;
  /** Sender, when not EMAIL_FROM. Must be on the verified domain. */
  from?: string;
  /** Where replies go, when not the shop's inbox. */
  replyTo?: string;
  headers?: Record<string, string>;
}

export type OrderUpdate = "shipped" | "delivered" | "cancelled";

const rs = (n: number) => `Rs ${new Intl.NumberFormat("en-PK").format(Math.round(n))}`;
export const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const orderUrl = (number: string) => `${SITE}/account/orders/${encodeURIComponent(number)}`;

/** Columns to select from `orders` for toEmailOrder. */
export const EMAIL_ORDER_SELECT =
  "number, email, phone, shipping_address, delivery_label, payment_method_id, payment_label, payment_details, subtotal, discount, delivery_fee, payment_fee, total, courier, tracking_number, order_lines(name, variant_label, quantity, line_total)";

export interface EmailOrderRow {
  number: string;
  email: string | null;
  phone: string;
  shipping_address: {
    fullName?: string;
    street?: string;
    landmark?: string;
    city?: string;
    province?: string;
    postalCode?: string;
  } | null;
  delivery_label: string;
  payment_method_id: string;
  payment_label: string;
  payment_details: { walletLabel?: string } | null;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  payment_fee: number;
  total: number;
  courier: string | null;
  tracking_number: string | null;
  order_lines: { name: string; variant_label: string; quantity: number; line_total: number }[];
}

/** An order row as the emails need it, or null when the order has no email address. */
export function toEmailOrder(r: EmailOrderRow): (EmailOrder & { walletLabel?: string }) | null {
  if (!r.email) return null;
  const a = r.shipping_address ?? {};
  return {
    number: r.number,
    email: r.email,
    phone: r.phone,
    name: a.fullName ?? "",
    addressLines: [
      a.street ?? "",
      a.landmark ?? "",
      [a.city, a.province, a.postalCode].filter(Boolean).join(", "),
    ].filter(Boolean),
    lines: r.order_lines.map((l) => ({
      name: l.name,
      label: l.variant_label,
      quantity: l.quantity,
      lineTotal: l.line_total,
    })),
    subtotal: r.subtotal,
    discount: r.discount,
    delivery: r.delivery_fee,
    paymentFee: r.payment_fee,
    total: r.total,
    deliveryLabel: r.delivery_label,
    paymentMethodId: r.payment_method_id,
    paymentLabel: r.payment_label,
    courier: r.courier,
    tracking: r.tracking_number,
    ...(r.payment_details?.walletLabel ? { walletLabel: r.payment_details.walletLabel } : {}),
  };
}

/* ---------- Layout ---------- */

const C = {
  green: "#12321f",
  gold: "#b8924a",
  cream: "#f7f3ea",
  line: "#e6dfd0",
  muted: "#5f6b62",
};

export function layout(preheader: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:${C.cream};font-family:Arial,Helvetica,sans-serif;color:#1d2a21">
<div style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:${C.green};padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold;letter-spacing:2px">NORTH NECTAR<div style="font-size:11px;letter-spacing:3px;color:#d1ae6c;font-weight:normal;margin-top:4px">HIMALAYAN BOTANICALS</div></td></tr>
<tr><td style="padding:28px">${body}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid ${C.line};font-size:12px;line-height:18px;color:${C.muted}">
Questions? Reply to this email or WhatsApp <a href="${WHATSAPP_URL}" style="color:${C.green}">${WHATSAPP}</a> (Monday to Saturday, 10am to 6pm).<br>
North Nectar · Sadiqabad, Rawalpindi · <a href="${SITE}" style="color:${C.green}">northnectar.com</a></td></tr>
</table></td></tr></table></body></html>`;
}

export const h1 = (s: string) =>
  `<h1 style="margin:0 0 12px;font-size:22px;line-height:28px;color:${C.green}">${s}</h1>`;
export const p = (s: string) =>
  `<p style="margin:0 0 14px;font-size:15px;line-height:22px">${s}</p>`;
export const button = (href: string, label: string) =>
  `<p style="margin:20px 0"><a href="${href}" style="display:inline-block;background:${C.green};color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 22px;border-radius:8px">${label}</a></p>`;
export const box = (s: string) =>
  `<div style="background:${C.cream};border-radius:8px;padding:14px 16px;margin:0 0 16px;font-size:14px;line-height:21px">${s}</div>`;

function itemsTable(o: EmailOrder): string {
  const row = (left: string, right: string, strong = false) =>
    `<tr><td style="padding:6px 0;font-size:14px;${strong ? "font-weight:bold;" : ""}">${left}</td><td align="right" style="padding:6px 0;font-size:14px;white-space:nowrap;${strong ? "font-weight:bold;" : ""}">${right}</td></tr>`;
  const items = o.lines
    .map(
      (l) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid ${C.line};font-size:14px;line-height:20px">${esc(l.name)}<br><span style="color:${C.muted};font-size:13px">${esc(l.label)} · Qty ${l.quantity}</span></td><td align="right" style="padding:8px 0;border-bottom:1px solid ${C.line};font-size:14px;white-space:nowrap">${rs(l.lineTotal)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px">${items}
${row("Subtotal", rs(o.subtotal))}
${o.discount ? row("Discount", `−${rs(o.discount)}`) : ""}
${row(esc(o.deliveryLabel), o.delivery ? rs(o.delivery) : "Free")}
${o.paymentFee ? row("Payment fee", rs(o.paymentFee)) : ""}
${row("Total", rs(o.total), true)}</table>`;
}

const addressBlock = (o: EmailOrder) =>
  box(
    `<strong>Delivering to</strong><br>${esc(o.name)}<br>${o.addressLines.map(esc).join("<br>")}<br>${esc(o.phone)}`,
  );

const textItems = (o: EmailOrder) =>
  [
    ...o.lines.map((l) => `- ${l.name} (${l.label}) x${l.quantity}: ${rs(l.lineTotal)}`),
    `Subtotal: ${rs(o.subtotal)}`,
    ...(o.discount ? [`Discount: -${rs(o.discount)}`] : []),
    `${o.deliveryLabel}: ${o.delivery ? rs(o.delivery) : "Free"}`,
    ...(o.paymentFee ? [`Payment fee: ${rs(o.paymentFee)}`] : []),
    `Total: ${rs(o.total)}`,
  ].join("\n");

export const textFooter = `\n\nQuestions? Reply to this email or WhatsApp ${WHATSAPP}.\nNorth Nectar · northnectar.com`;

/* ---------- Emails ---------- */

export interface PaymentInfo {
  bank?: { bankName: string; accountTitle: string; iban: string };
  walletLabel?: string;
}

/** What the customer has to do to pay, or null for cash on delivery. */
function paymentNote(o: EmailOrder, pay: PaymentInfo): { html: string; text: string } {
  if (o.paymentMethodId === "bank_transfer" && pay.bank) {
    const t = `Please transfer ${rs(o.total)} to ${pay.bank.bankName}, account title ${pay.bank.accountTitle}, IBAN ${pay.bank.iban}, and share the receipt on WhatsApp ${WHATSAPP}. Your order is packed as soon as payment arrives.`;
    return { html: box(esc(t)), text: t };
  }
  if (o.paymentMethodId === "mobile_wallet") {
    const t = `We will WhatsApp you our ${pay.walletLabel ?? "mobile wallet"} details to pay ${rs(o.total)}. Your order is packed as soon as payment arrives.`;
    return { html: box(esc(t)), text: t };
  }
  const t = `Cash on delivery: please keep ${rs(o.total)} ready when your rider arrives.`;
  return { html: box(esc(t)), text: t };
}

/** Receipt sent to the customer as soon as the order is placed. */
export function orderReceivedEmail(o: EmailOrder, pay: PaymentInfo = {}): Mail {
  const note = paymentNote(o, pay);
  return {
    to: [o.email],
    subject: `Order ${o.number} received – North Nectar`,
    html: layout(
      `Thank you for your order ${o.number}. Total ${rs(o.total)}.`,
      h1(`Thank you, ${esc(first(o.name))}!`) +
        p(
          `We have received your order <strong>${esc(o.number)}</strong>. We will call or WhatsApp you to confirm it, then send it from our store in Rawalpindi.`,
        ) +
        note.html +
        itemsTable(o) +
        addressBlock(o) +
        p(
          `Track your order any time: sign in with this email address (we send you a one-time code, no password).`,
        ) +
        button(orderUrl(o.number), "View your order"),
    ),
    text: `Thank you, ${first(o.name)}!\n\nWe have received your order ${o.number}. We will call or WhatsApp you to confirm it.\n\n${note.text}\n\n${textItems(o)}\n\nDelivering to: ${o.name}, ${o.addressLines.join(", ")}, ${o.phone}\n\nView your order: ${orderUrl(o.number)}${textFooter}`,
  };
}

/** Status update for the customer, sent when the shop marks the order shipped/delivered/cancelled. */
export function orderUpdateEmail(kind: OrderUpdate, o: EmailOrder): Mail {
  const name = esc(first(o.name));
  const n = esc(o.number);
  if (kind === "shipped") {
    const via = o.courier ? ` with ${o.courier}` : "";
    const track = o.tracking ? `Tracking number: ${o.tracking}` : "";
    const cod =
      o.paymentMethodId === "cod" ? `Please keep ${rs(o.total)} ready for the rider.` : "";
    return {
      to: [o.email],
      subject: `Order ${o.number} is on its way – North Nectar`,
      html: layout(
        `Your order ${o.number} has shipped${via}.`,
        h1("Your order is on its way") +
          p(`Hi ${name}, your order <strong>${n}</strong> has been sent${esc(via)}.`) +
          (track || cod
            ? box(
                [track && `<strong>${esc(track)}</strong>`, cod && esc(cod)]
                  .filter(Boolean)
                  .join("<br>"),
              )
            : "") +
          itemsTable(o) +
          addressBlock(o) +
          button(orderUrl(o.number), "View your order"),
      ),
      text: `Hi ${first(o.name)}, your order ${o.number} has been sent${via}.\n${[track, cod].filter(Boolean).join("\n")}\n\n${textItems(o)}\n\nView your order: ${orderUrl(o.number)}${textFooter}`,
    };
  }
  if (kind === "delivered") {
    return {
      to: [o.email],
      subject: `Order ${o.number} delivered – North Nectar`,
      html: layout(
        `Your order ${o.number} has been delivered.`,
        h1("Delivered. Enjoy!") +
          p(
            `Hi ${name}, your order <strong>${n}</strong> has been delivered. We hope you enjoy it.`,
          ) +
          p(
            `If anything is not right, just reply to this email or WhatsApp us and we will sort it out.`,
          ) +
          button(`${SITE}/shop`, "Shop again"),
      ),
      text: `Hi ${first(o.name)}, your order ${o.number} has been delivered. We hope you enjoy it.\nIf anything is not right, just reply to this email or WhatsApp us.${textFooter}`,
    };
  }
  return {
    to: [o.email],
    subject: `Order ${o.number} cancelled – North Nectar`,
    html: layout(
      `Your order ${o.number} has been cancelled.`,
      h1("Your order has been cancelled") +
        p(`Hi ${name}, your order <strong>${n}</strong> has been cancelled.`) +
        p(`If this is a mistake, reply to this email or WhatsApp us and we will sort it out.`) +
        button(`${SITE}/shop`, "Visit the shop"),
    ),
    text: `Hi ${first(o.name)}, your order ${o.number} has been cancelled.\nIf this is a mistake, reply to this email or WhatsApp us.${textFooter}`,
  };
}

/** Alert for the shop when a new order comes in. */
export function newOrderAlertEmail(o: EmailOrder, to: string[]): Mail {
  const link = `${ADMIN}/orders/${encodeURIComponent(o.number)}`;
  const city = o.addressLines[o.addressLines.length - 1] ?? "";
  return {
    to,
    subject: `New order ${o.number} · ${rs(o.total)} · ${o.paymentLabel}`,
    html: layout(
      `${o.name}, ${city}: ${rs(o.total)}`,
      h1(`New order ${esc(o.number)}`) +
        box(
          `<strong>${esc(o.name)}</strong> · ${esc(o.phone)} · ${esc(o.email)}<br>${o.addressLines.map(esc).join("<br>")}<br>${esc(o.paymentLabel)} · ${esc(o.deliveryLabel)}`,
        ) +
        itemsTable(o) +
        button(link, "Open in admin"),
    ),
    text: `New order ${o.number}\n${o.name} · ${o.phone} · ${o.email}\n${o.addressLines.join(", ")}\n${o.paymentLabel} · ${o.deliveryLabel}\n\n${textItems(o)}\n\n${link}`,
  };
}

/* ---------- Sending ---------- */

/** Email settings from the environment, or null when sending is not set up. */
export function emailSettings(env: Record<string, string | undefined> = process.env) {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    from: env.EMAIL_FROM?.trim() || "North Nectar <orders@northnectar.com>",
    alertTo: (env.ORDER_ALERT_EMAIL ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)),
  };
}

/** Sends one email through Resend. Never throws; returns whether it was accepted. */
export async function sendMail(mail: Mail, idempotencyKey?: string): Promise<boolean> {
  const settings = emailSettings();
  if (!settings || mail.to.length === 0) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        "Content-Type": "application/json",
        // Resend drops a repeat with the same key (24h), so a retried action never emails twice.
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: mail.from ?? settings.from,
        to: mail.to,
        reply_to: mail.replyTo ?? SHOP_EMAIL,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        ...(mail.headers ? { headers: mail.headers } : {}),
      }),
    });
    if (!res.ok) {
      console.error("[email] Resend rejected", mail.subject, res.status, await res.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("[email] send failed", mail.subject, error);
    return false;
  }
}
