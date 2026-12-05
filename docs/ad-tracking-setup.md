# Ad tracking setup (Meta, Google, TikTok)

The shop already sends these events to all three platforms. Nothing runs until the IDs below are added.

| What the visitor does | Meta             | Google (GA4 / Ads)        | TikTok           |
| --------------------- | ---------------- | ------------------------- | ---------------- |
| Opens any page        | PageView         | page_view                 | page             |
| Opens a product       | ViewContent      | view_item                 | ViewContent      |
| Adds to cart          | AddToCart        | add_to_cart               | AddToCart        |
| Opens checkout        | InitiateCheckout | begin_checkout            | InitiateCheckout |
| Places an order       | Purchase         | purchase + Ads conversion | CompletePayment  |

- **Currency and amounts:** every amount is sent in PKR.
- **Product IDs:** these are the variant SKUs, the same IDs as the Merchant Center feed.
- **Cookie notice:** visitors who press **Decline** are not tracked.
- **What is sent:** names, phone numbers, emails and addresses are never sent to any platform.

You need 4 IDs (5 values). They are public, not secret: they appear in the page's code. It's fine to paste them in chat.

---

## 1. Meta Pixel ID (Facebook and Instagram ads)

1. Go to **business.facebook.com/events_manager** and pick the North Nectar business.
2. Click **Connect data sources** (the green **+** on the left), then **Web**, then **Connect**.
3. Name it `North Nectar Website` and enter `https://northnectar.com`.
4. When asked how to install, choose **Meta Pixel only** and **Install code manually**. Close the code screen without copying it, because the shop already has the code.
5. Your pixel (Meta now calls it a **dataset**) appears in the list. Its **ID** is a 15–16 digit number shown under its name, for example `1234567890123456`.

**Recommended:** verify the domain under **Business settings → Brand safety → Domains → Add** `northnectar.com`. Choose the **DNS TXT record** option and add the record in Cloudflare DNS. This is needed for iPhone conversion reporting.

➡ Value for `NEXT_PUBLIC_META_PIXEL_ID`

---

## 2. GA4 Measurement ID (Google Analytics)

1. Go to **analytics.google.com**, then **Admin** (the gear, bottom left), then **Create → Property**.
2. Fill in the property:
   - **Property name:** `North Nectar`
   - **Time zone:** Pakistan
   - **Currency:** Pakistani Rupee (PKR)
3. Business details: choose **Online sales** or **Generate leads**, whichever fits.
4. Platform: choose **Web**.
   - **URL:** `northnectar.com` (https)
   - **Stream name:** `North Nectar Website`
5. On the stream page, copy the **Measurement ID**. It looks like `G-ABC123XYZ9`.
6. **Important, to avoid double-counted page views:** on the same stream page, open **Enhanced measurement → ⚙ (gear) → Page views → Show advanced settings**.
   - Untick **Page changes based on browser history events**, then **Save**.
   - The shop already sends these page views itself.

**Later:** link GA4 to Google Ads and Merchant Center under **Admin → Product links**.

➡ Value for `NEXT_PUBLIC_GA4_ID`

---

## 3. Google Ads conversion ID + label (optional, needed for Google Ads to count sales)

Do this after the Google Ads account exists.

1. Go to **ads.google.com**, then **Goals → Conversions → Summary**, then **+ Create conversion action**.
2. Choose **Conversions on a website**. Enter `northnectar.com`, then **Scan**.
3. Scroll to **Add a conversion action manually** and set:
   - **Goal category:** Purchase
   - **Conversion name:** `Website purchase`
   - **Value:** Use different values for each conversion. Default value 1000, currency **PKR**.
   - **Count:** Every conversion
4. Click **Done**, then **Save and continue**.
5. Open the new conversion action, then **Tag setup → Install the tag yourself**.
6. In the **Event snippet** box, find the line containing `'send_to': 'AW-123456789/AbCdEfGhIjK123'`:
   - The part **before** the `/` (`AW-123456789`) is the **conversion ID**.
   - The part **after** the `/` (`AbCdEfGhIjK123`) is the **label**.

You don't need to copy any code. The shop already has it.

➡ Values for `NEXT_PUBLIC_GOOGLE_ADS_ID` (the `AW-…` part) and `NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL` (the part after `/`)

---

## 4. TikTok Pixel ID

1. Go to **ads.tiktok.com**, then **Tools → Events** (in some accounts: **Assets → Events**), then **Web events → Set up web events**.
2. Name it `North Nectar Website`. Choose **TikTok Pixel**, then **Manually install pixel code**.
3. When it offers event setup options, skip them or close. The shop already sends the events.
4. The pixel's **ID** is shown under its name. It's capital letters and digits starting with `C`, for example `C1A2B3C4D5E6F7G8H9I0`.

➡ Value for `NEXT_PUBLIC_TIKTOK_PIXEL_ID`

---

## 5. Add the IDs to Cloudflare

1. Go to **dash.cloudflare.com → Workers & Pages → northnectar-web → Settings → Builds → Variables and secrets**.
   - Use the **Build** variables section, **not** the runtime "Variables and Secrets" one.
2. Add each one you have, as plain text (not secret):

   | Name                                    | Example                |
   | --------------------------------------- | ---------------------- |
   | `NEXT_PUBLIC_META_PIXEL_ID`             | `1234567890123456`     |
   | `NEXT_PUBLIC_GA4_ID`                    | `G-ABC123XYZ9`         |
   | `NEXT_PUBLIC_GOOGLE_ADS_ID`             | `AW-123456789`         |
   | `NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL` | `AbCdEfGhIjK123`       |
   | `NEXT_PUBLIC_TIKTOK_PIXEL_ID`           | `C1A2B3C4D5E6F7G8H9I0` |

3. The IDs only take effect after the next build. Push any change, or open **Deployments**, choose the latest build and select **Retry build**.

Notes:

- You can add the IDs one at a time. Each platform switches on when its ID is there.
- **No spaces or quotes.** A value with a typo is ignored, so that platform simply stays off; the site won't break.
- **Production only.** Tracking only runs on northnectar.com, never on previews or locally.

---

## 6. Check it works

After the rebuild, open northnectar.com in Chrome, press **OK** on the cookie notice and open a product.

| Platform | How to check                                                                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Meta     | Install the **Meta Pixel Helper** Chrome extension. It should show PageView and ViewContent. Also check **Events Manager → your dataset → Test events**. |
| Google   | **tagassistant.google.com**, connect `northnectar.com`. Also check **GA4 → Reports → Realtime**.                                                         |
| TikTok   | Install the **TikTok Pixel Helper** Chrome extension. Also check **Events → your pixel → Test events**.                                                  |

Then place one cash-on-delivery test order, check that Purchase appears in all three, and cancel or delete the order in the admin portal.

**Purchase reports take time:** they can take a few hours to show up in Ads Manager or Google Ads, but Test events and Realtime are instant.

---

## Later (not needed to start ads)

- **Meta Conversions API and TikTok Events API.** These send purchases from the server as well as the browser, so ad blockers and iPhone privacy don't hide sales. Add them once ads are running.
- **Google Ads enhanced conversions.** Same idea, for Google.
