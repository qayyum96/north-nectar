import "server-only";

import { contactAlertEmail, contactThankYouEmail } from "@northnectar/data/contact-emails";
import { SHOP_EMAIL, emailSettings, sendMail } from "@northnectar/data/order-emails";
import type { ContactMessage } from "@northnectar/types";
import { supabaseService } from "@/lib/supabase/server";

/**
 * Limits over 24 hours. The form is public and the free Resend plan allows 100 emails a day, which
 * order receipts need too; without limits a bot could use it all up, or flood someone else's inbox
 * with thank-yous. Messages over a limit are still saved and shown in the admin.
 */
const MAX_ALERTS_PER_DAY = 40;
const MAX_THANK_YOUS_PER_DAY = 20;
const MAX_THANK_YOUS_PER_ADDRESS = 3;

/**
 * Emails a contact form message to the shop's inbox and thanks the sender. Runs after the response
 * (next/server `after`), once the message is saved; does nothing until RESEND_API_KEY is set, and
 * never throws.
 */
export async function sendContactEmails(message: ContactMessage): Promise<void> {
  if (!emailSettings()) {
    console.warn("[contact] RESEND_API_KEY is not set: message saved but not emailed", message.id);
    return;
  }
  try {
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const recent = () =>
      supabaseService()
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .gte("created_at", since);
    const [all, same] = await Promise.all([
      recent(),
      // Case-insensitive match on the whole address (% and _ are wildcards in ilike).
      recent().ilike("email", message.email.replace(/[\\%_]/g, "\\$&")),
    ]);
    // Both counts include this message. If counting fails, the shop still gets its email.
    const total = all.count ?? 0;
    const thank =
      !all.error &&
      !same.error &&
      total <= MAX_THANK_YOUS_PER_DAY &&
      (same.count ?? 0) <= MAX_THANK_YOUS_PER_ADDRESS &&
      message.email.toLowerCase() !== SHOP_EMAIL;

    if (total > MAX_ALERTS_PER_DAY) {
      console.warn("[contact] daily email limit reached: message saved only", message.id);
      return;
    }
    await Promise.all([
      sendMail(contactAlertEmail(message), `contact-alert-${message.id}`),
      thank ? sendMail(contactThankYouEmail(message), `contact-thanks-${message.id}`) : null,
    ]);
  } catch (error) {
    console.error("[contact] emails failed", message.id, error);
  }
}
