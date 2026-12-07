# Order and contact emails setup (Resend)

The shop and admin send these emails through Resend, from `orders@northnectar.com` (replies go to `info@northnectar.com`):

| When                        | To                                                         | Sent by |
| --------------------------- | ---------------------------------------------------------- | ------- |
| Order placed                | Customer: receipt with items, total, address, how to pay   | Shop    |
| Order placed                | You: new-order alert with phone and "Open in admin" button | Shop    |
| Marked **Shipped** in admin | Customer: courier, tracking number, COD amount             | Admin   |
| Marked **Delivered**        | Customer: thank you                                        | Admin   |
| Marked **Cancelled**        | Customer: cancelled notice (the reason is not shown)       | Admin   |

The contact form on northnectar.com sends two more, using the same key:

| When             | To                                                                     | Sent by |
| ---------------- | ---------------------------------------------------------------------- | ------- |
| Message received | `info@northnectar.com`: the message. Pressing Reply answers the sender | Shop    |
| Message received | The sender: a thank-you from `info@northnectar.com`                    | Shop    |

"Confirmed" is not emailed, because it can be undone a moment later. Use the WhatsApp button for that.

Nothing is sent until the key below is added. If sending fails, the order still goes through, and contact messages are still saved in admin → Messages.

## 1. Create a Resend API key

1. Go to **resend.com → API Keys → Create API key**.
2. Fill in:
   - **Name:** `northnectar-orders`
   - **Permission:** Sending access
   - **Domain:** northnectar.com
3. Copy the key. It's shown once. **Don't paste it in chat**; it goes straight into Cloudflare.

## 2. Add it in Cloudflare (both Workers)

Go to **Workers & Pages → northnectar-web → Settings → Variables and Secrets → Add**. This is the runtime section, not Build.

| Name                | Type       | Value                                                                      |
| ------------------- | ---------- | -------------------------------------------------------------------------- |
| `RESEND_API_KEY`    | **Secret** | the key                                                                    |
| `ORDER_ALERT_EMAIL` | Text       | the inbox for new-order alerts, e.g. your Gmail (several: comma-separated) |

Then **northnectar-admin → Settings → Variables and Secrets → Add**:

| Name             | Type       | Value        |
| ---------------- | ---------- | ------------ |
| `RESEND_API_KEY` | **Secret** | the same key |

Secrets apply right away. No rebuild needed.

## 3. Test

1. On northnectar.com, place a small cash-on-delivery order using **your own email**.
2. You should receive the receipt, and the alert at `ORDER_ALERT_EMAIL`.
3. In admin, open the order and **Cancel** it, which releases the stock. You should receive the cancelled email.
4. Send a message from northnectar.com/contact using **your own email**. It should arrive at `info@northnectar.com`, and you should get the thank-you.
5. If nothing arrives, check spam, then **resend.com → Emails** (shows each send and any error).

## Limits (Resend free plan)

- **Daily limit:** 100 emails/day and 3,000/month. Each order uses about 2–4 emails, so the daily limit covers roughly 25–50 orders a day.
- **Contact form limits (any 24 hours):** up to 40 messages are emailed to you, and thank-yous stop after 20 messages in total or 3 from the same address. This stops spam from using up the order emails. Every message is still saved in admin → Messages.
- **If the limit is reached:** emails stop until the next day, but orders still work.
