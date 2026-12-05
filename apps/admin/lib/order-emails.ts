import "server-only";

import {
  EMAIL_ORDER_SELECT,
  type EmailOrderRow,
  type OrderUpdate,
  emailSettings,
  orderUpdateEmail,
  sendMail,
  toEmailOrder,
} from "@northnectar/data/order-emails";
import type { createClient } from "@/lib/supabase/server";

/**
 * Emails the customer that their order was shipped, delivered or cancelled. Runs after the admin
 * action's response; does nothing until RESEND_API_KEY is set, and never throws. Resend drops a
 * repeat of the same update for the same order within 24 hours.
 */
export async function emailStatusUpdate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  orderId: string,
  kind: OrderUpdate,
): Promise<void> {
  if (!emailSettings()) return;
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(EMAIL_ORDER_SELECT)
      .eq("id", orderId)
      .maybeSingle<EmailOrderRow>();
    if (error || !data) {
      console.error("[email] order not found for status email", orderId, error?.message);
      return;
    }
    const order = toEmailOrder(data);
    if (!order) return;
    await sendMail(orderUpdateEmail(kind, order), `${kind}-${order.number}`);
  } catch (error) {
    console.error("[email] status email failed", orderId, kind, error);
  }
}
