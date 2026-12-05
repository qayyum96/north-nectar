import "server-only";

import {
  EMAIL_ORDER_SELECT,
  type EmailOrderRow,
  emailSettings,
  newOrderAlertEmail,
  orderReceivedEmail,
  sendMail,
  toEmailOrder,
} from "@northnectar/data/order-emails";
import { supabaseService } from "@/lib/supabase/server";

/**
 * Sends the customer's receipt and the shop's new-order alert. Runs after the checkout response
 * (next/server `after`); does nothing until RESEND_API_KEY is set, and never throws.
 */
export async function sendOrderPlacedEmails(
  orderId: string,
  bank: { bankName: string; accountTitle: string; iban: string },
): Promise<void> {
  const settings = emailSettings();
  if (!settings) return;
  try {
    const { data, error } = await supabaseService()
      .from("orders")
      .select(EMAIL_ORDER_SELECT)
      .eq("id", orderId)
      .maybeSingle<EmailOrderRow>();
    if (error || !data) {
      console.error("[email] order not found for emails", orderId, error?.message);
      return;
    }
    const order = toEmailOrder(data);
    if (!order) return;
    await Promise.all([
      sendMail(
        orderReceivedEmail(order, { bank, walletLabel: order.walletLabel }),
        `receipt-${order.number}`,
      ),
      settings.alertTo.length
        ? sendMail(newOrderAlertEmail(order, settings.alertTo), `alert-${order.number}`)
        : null,
    ]);
  } catch (error) {
    console.error("[email] order emails failed", orderId, error);
  }
}
