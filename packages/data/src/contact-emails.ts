/**
 * Contact form emails: the message for the shop's inbox, and a thank-you for the sender. Sent with
 * sendMail from order-emails.ts, which does nothing until RESEND_API_KEY is set.
 */
import { CONTACT_SUBJECTS, type ContactMessage, type ContactSubject } from "@northnectar/types";
import {
  ADMIN,
  type Mail,
  SHOP_EMAIL,
  SITE,
  WHATSAPP,
  WHATSAPP_URL,
  box,
  button,
  esc,
  h1,
  layout,
  p,
  textFooter,
} from "./order-emails";

const topic = (s: ContactSubject) => CONTACT_SUBJECTS.find((c) => c.value === s)?.label ?? s;
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

/** The message, for the shop's inbox. Pressing Reply answers the customer. */
export function contactAlertEmail(m: ContactMessage, to: string = SHOP_EMAIL): Mail {
  const link = `${ADMIN}/messages?id=${m.id}`;
  const name = oneLine(m.name);
  const from = [name, m.email, m.phone].filter(Boolean) as string[];
  return {
    to: [to],
    replyTo: m.email,
    subject: `Website message from ${name}: ${topic(m.subject)}`,
    html: layout(
      oneLine(m.message).slice(0, 120),
      h1(`Message from ${esc(name)}`) +
        box(`<strong>${esc(topic(m.subject))}</strong><br>${from.map(esc).join(" · ")}`) +
        p(esc(m.message).replace(/\r?\n/g, "<br>")) +
        p(`<strong>Press Reply to answer ${esc(name)}.</strong>`) +
        button(link, "Open in admin"),
    ),
    text: `Message from ${name}\n${topic(m.subject)}\n${from.join(" · ")}\n\n${m.message}\n\nPress Reply to answer ${name}.\nOpen in admin: ${link}`,
  };
}

/**
 * First name for the greeting. Anyone can type anyone's address into the form, so only a plain name
 * is repeated back (never a link or a sentence), and the message itself is not quoted.
 */
export function greetingName(name: string): string {
  const word = name.trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}\p{M}'’-]{1,30}$/u.test(word) ? word : "there";
}

const NEXT: Record<ContactSubject, { text: string; href: string; label: string }> = {
  order: {
    text: "To see where your order is, sign in with the email address you ordered with. We send you a one-time code, so there is no password to remember.",
    href: `${SITE}/account`,
    label: "View your orders",
  },
  product: {
    text: "While you wait, have a look at this season's harvest from Hunza and Gilgit-Baltistan.",
    href: `${SITE}/shop`,
    label: "Browse the shop",
  },
  wholesale: {
    text: "To help us quote quickly, reply with the products you need, the quantity and your city or country.",
    href: `${SITE}/shop`,
    label: "See our products",
  },
  other: {
    text: "While you wait, read how we gather our herbs, berries and fruits with families in Gilgit-Baltistan.",
    href: `${SITE}/about`,
    label: "Read our story",
  },
};

/** Thank-you sent to the person who wrote to us. */
export function contactThankYouEmail(m: Pick<ContactMessage, "name" | "email" | "subject">): Mail {
  const name = greetingName(m.name);
  const next = NEXT[m.subject];
  return {
    to: [m.email],
    from: `North Nectar <${SHOP_EMAIL}>`,
    subject: "Thank you for your message – North Nectar",
    // Tells mail servers this is automatic, so out-of-office replies don't answer it.
    headers: { "Auto-Submitted": "auto-replied", "X-Auto-Response-Suppress": "All" },
    html: layout(
      "We have your message and will reply within one working day.",
      h1(`Thank you, ${esc(name)}!`) +
        p(
          `We have received your message and a member of our team will reply to this email address, usually within one working day.`,
        ) +
        box(
          `<strong>Need an answer sooner?</strong><br>WhatsApp or call us on <a href="${WHATSAPP_URL}" style="color:#12321f">${WHATSAPP}</a>.`,
        ) +
        p(next.text) +
        button(next.href, next.label) +
        p(`Warm regards,<br>The North Nectar team`) +
        p(
          `<span style="font-size:12px;color:#5f6b62">You are getting this because this address was entered in the contact form on northnectar.com. If that wasn't you, please ignore it.</span>`,
        ),
    ),
    text: `Thank you, ${name}!\n\nWe have received your message and a member of our team will reply to this email address, usually within one working day.\n\nNeed an answer sooner? WhatsApp or call us on ${WHATSAPP}.\n\n${next.text}\n${next.label}: ${next.href}\n\nWarm regards,\nThe North Nectar team\n\nYou are getting this because this address was entered in the contact form on northnectar.com. If that wasn't you, please ignore it.${textFooter}`,
  };
}
