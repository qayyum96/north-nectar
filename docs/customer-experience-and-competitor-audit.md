# NorthNectar: Customer Experience, Technical and Competitor Audit

Date: 9 December 2026 · Scope: live site `https://northnectar.com`, repository `north-nectar` (branch `main`, commit `c24e8f8`, clean working tree), seven real competitors.
Audit only: no source code, data, settings or packages were changed. No test order was placed.

**How to read this report**

- **Verified** means seen directly on the live site, in the HTML, or in the source code. Evidence is given.
- **Recommendation** is advice. **Assumption / to confirm** is something only the business can confirm.
- Earlier audits in `docs/audit-phase-6.md` (SEO and performance, 20 Nov) and `docs/admin-audit.md` (security, stock and money, 21 Nov) were read first. Their fixes are not repeated here. Their Lighthouse scores were not re-measured, so no new performance scores are claimed.

**Method**

1. Repository: README, `apps/web/AGENTS.md`, both earlier audits, `docs/seo-content-draft.md`, the admin README, all 24 Supabase migrations (with a focus on reviews, orders and RLS), the checkout and contact features, the SEO config, the design tokens and the deploy configs.
2. Live crawl of all 39 sitemap URLs (title, description, H1, canonical, robots, JSON-LD types), plus `robots.txt`, response headers and `/api/location`.
3. Browser test in the built-in browser at desktop width and at 375 px mobile width: home, shop category, three product pages, add to cart, cart, checkout (filled in no data), About, Contact.
4. Competitors: web search, then each home page read in the browser.

---

## Report 1: Executive summary

**Overall condition: technically strong, commercially under-focused.**

The software is much better than average for a Pakistani store at this stage. It is a typed Next.js 16 monorepo with server-side price re-checks, stock reservation in database transactions, row level security on every table, verified-buyer reviews, an admin with stock, purchases and reports, and full product structured data. The checkout is a short, guest-only, single page with cash on delivery. **None of this needs rebuilding.**

The problems are mostly in **content, catalogue and trust**, and they reach customers directly:

| #   | Most important finding                                                                                                                                                                                                                                                                                                                         | Priority |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | **Ephedra is published and indexable.** The page itself says ephedrine is a controlled chemical. It also shows the retail strip "Cash on delivery available across Pakistan, delivered in 1 to 5 working days" under a "bulk only" product.                                                                                                     | P0       |
| 2   | **Shilajit page makes promises the business must be able to prove:** "no batch is released without laboratory testing" and "a batch-specific lab report is available on request". It also tells buyers to "verify the DRAP registration status" themselves without saying what NorthNectar's status is.                                         | P0       |
| 3   | **Wrong or inconsistent product facts:** Charsadda jaggery shows origin "Gilgit-Baltistan". Sea buckthorn size IDs are 100g/250g/500g but display as 250G/450G/"950" (no unit), while the pouch photo shows 200 g. Sanghuang shows "Save 26%" next to Rs 14,499 vs a "was" price of Rs 15,000 (3%).                                              | P0       |
| 4   | **Brand dilution.** The site promises "Himalayan botanicals from Hunza", but 4 of the 8 home "Best sellers" and "New arrivals" cards are Charsadda jaggery, cashews, black raisins and Sidr honey. None of these are Himalayan.                                                                                                              | P1       |
| 5   | **No real B2B journey.** "Wholesale" is a shop category holding one retail product (Sanghuang). The enquiry form is the generic contact form, with no product, quantity, destination or company fields. There are no MOQ, specifications, documents or catalogue.                                                                            | P1       |
| 6   | **SEO titles are duplicated and too long.** Admin-entered titles already end in "\| NorthNectar", and the template adds "\| North Nectar" again. 23 of 39 URLs have titles over 60 characters, up to 90.                                                                                                                                         | P1       |
| 7   | **Policy pages are live but still carry "DRAFT placeholder text" comments** in source. Social profile links are empty, so there are no `sameAs` links and no social proof. No product shows any approved reviews yet.                                                                                                                          | P1       |
| 8   | **City-based delivery personalisation does nothing in production.** `/api/location` reads Netlify's `x-nf-geo` header, but the live site runs on Cloudflare. The live endpoint returned `{"city":null,"province":null}`.                                                                                                                       | P2       |
| 9   | **Email is mandatory at checkout.** For a cash-on-delivery, WhatsApp-first Pakistani audience, this is the largest remaining form friction.                                                                                                                                                                                                  | P1       |
| 10  | **No AI integration exists.** Nothing should be added until the catalogue and content are fixed. Of the AI ideas, only an internal content assistant and, later, smarter search are worth the cost.                                                                                                                                         | P3       |

**Would a new customer understand NorthNectar within five seconds?** Mostly yes. The hero, "Picked in the Himalayas for you", names sea buckthorn and wild thyme, says "Gilgit-Baltistan" and shows "Cash on delivery nationwide". What is missing is _why to trust it over Daraz_. There are no reviews, no proof of testing, no named founder or family story, and no social links. As the visitor scrolls, Charsadda jaggery and cashews weaken the Himalayan promise.

**What is already working well (keep it)**

- A clear hero, an honest "100% natural · 0 additives" message, and cash on delivery in the top bar, hero and product pages.
- Product pages with a botanical name, origin line, per-100g unit price, size badges ("Trial", "Most popular", "Value") and a WhatsApp order fallback.
- A single-page guest checkout with an order summary, delivery choice and three local payment methods. Totals are recalculated on the server (`apps/web/features/checkout/actions.ts`).
- Verified-buyer reviews that need approval (`supabase/migrations/20261209000400_product_reviews.sql`). This is better than most competitors, which show unverified testimonials.
- Responsible health wording on Shilajit ("not intended to diagnose, treat, cure, or prevent any disease"), plus the "Who should avoid" section.
- Blog guides that match real search intent ("How to check if shilajit is real", "How to make tumuro tea").
- A mobile bottom tab bar, no horizontal overflow at 375 px, and a sticky cart.

---

## Report 2: Customer experience audit

### A. Homepage (`/`)

| Finding                                                                                                                                                                                   | Type     | Evidence                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------- |
| Hero is clear: headline, origin, two CTAs and COD reassurance above the fold on desktop.                                                                                                     | Working  | Live, desktop screenshot                                  |
| Section order: hero → video → marquee → 9 categories → best sellers → 2 promo cards → tea spotlight → brew steps → new arrivals → origin → blog → wholesale → closing CTA. This is long, and trust content (origin) sits in the bottom third. | Verified | Live page text                                            |
| "Best sellers" includes Charsadda Sada Gurr and Meva Gur. "New arrivals" are chilgoza, black kishmish, cashews and Sidr honey. This conflicts with "Himalayan botanicals".                       | Verified | Live page text                                            |
| Product names on cards contain SEO suffixes: "Roasted Waziristan Chilgoza – Premium Pine Nuts \| NorthNectar®" and "Cashews (Kaju) – NorthNectar®".                                       | Verified | Live page text                                            |
| Sea buckthorn card size chips read "250g · 450g · 950". The last chip has no unit.                                                                                                         | Verified | Live page text                                            |
| There is no reviews or testimonials section. This is correct, because no approved reviews exist yet, and placeholders are hidden in production by design (README).                          | Verified | README "Placeholder content…"                             |
| The top bar promo "Free delivery on larger orders" never states the amount until a city is chosen.                                                                                         | Verified | Live top bar                                              |
| "Himalayan Shilajit Resin: verified batch by batch" is an unqualified claim on a card.                                                                                                     | Verified | Live page text                                            |

### B. Shop and discovery (`/shop`, `/shop/[category]`)

- Nine categories for 18 products. "Natural Oils", "Shilajit", "Superfoods", "Herbal Tea", "Pure Honey" and "Wholesale" have 1 product each. Shoppers see thin pages. **Recommendation:** reduce to 4–5 retail categories (see Report 9).
- **"Wholesale" is modelled as a product category** (`/shop/wholesale`). It contains only Sanghuang, which is also sold retail. This confuses both audiences.
- Filters (category and price band) and sort (featured, best selling, price, name) work, and the counts are shown. The price bands "Under Rs 1,000 / 1,000–5,000 / Over 5,000" are reasonable.
- The header search exists ("Search herbs, dry fruits, shilajit") and is a WebSite `SearchAction` in JSON-LD. Urdu and Roman-Urdu synonyms (akhrot, chilgoza, salajeet, kishmish) are partly in product names. **Assumption / to confirm:** search quality was not tested in depth.
- The wishlist is browser-only (`/wishlist`, local storage), so it is lost across devices. This is acceptable for now.

### C. Product details (`/products/[slug]`)

Inspected live: Sea Buckthorn, Shilajit, Sanghuang and Ephedra. The other 14 were checked through the crawl (title, H1, schema).

**Good:** botanical name and origin line under the H1, gallery with 5 images, stock badge, per-100g pricing, size badges, quantity stepper, "Add to cart" plus "Buy it now", WhatsApp order link, COD and delivery-time strip, tabs (Description / Ways to enjoy / How to use / Product info / Shipping & returns), verified reviews block, related products. `ProductGroup` + `Offer` + `MerchantReturnPolicy` + `OfferShippingDetails` structured data.

**Problems (verified):**

| Product                                 | Issue                                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ephedra (`/products/ephedra-somakalpa`)  | Published and indexable, in the sitemap. Describes ephedrine as a controlled chemical. Shows retail COD and delivery promises. The copy has stray spaces before full stops ("Rules, 2001 .", "DRAP .") left over from removed citations. It has `Product` schema without `Offer`.                              |
| Shilajit                                 | Promises batch lab testing and a report "on request". Asks buyers to verify DRAP status rather than stating NorthNectar's status. If the reports can't be produced on demand, this is a trust and legal risk. If they can, it is NorthNectar's strongest selling point, and it is hidden in a text tab. |
| Sea Buckthorn                            | Variant IDs `var-sbb-100g / 250g / 500g` display as 250G / 450G / "950". The lead photo shows a 200 g pouch.                                                                                                                                                                                                |
| Sanghuang                                | "Save 26%" badge vs Rs 14,499 against "was" Rs 15,000 (3.3%). The 1 kg size (Rs 28,000) gives almost no saving per gram over 500 g (Rs 14,499).                                                                                                                                                             |
| Charsadda Sada Gurr                      | Subtitle shows "jaggery · Gilgit-Baltistan". Charsadda is in Khyber Pakhtunkhwa.                                                                                                                                                                                                                           |
| Jumbo Figs                               | Origin shows "Afghanistan". This is honest, but it shows the catalogue is now a general dry-fruit range.                                                                                                                                                                                                   |
| All products                             | The trust strip is the same on every product ("Naturally dried · Himalayan sourcing · Carefully selected"), including jaggery, cashews and ephedra.                                                                                                                                                          |
| Several products                         | H1 contains "\| NorthNectar®" or "– NorthNectar®" (Sea Buckthorn Seed Oil, Chilgoza, Cashews).                                                                                                                                                                                                              |
| White Kilao                              | Title typo "White Kilao ( Walnut Sweet)". Walnut Kilao title is missing spaces: "Pakistan\|NorthNectar".                                                                                                                                                                                                    |

**Do not invent:** certifications, lab results or benefits were not verified for any product. Every claim of testing, "nothing added" or "packed at source" must be confirmed by the owner (see Report 7 in Trust, below).

### D. Cart and checkout

Tested: add to cart (mobile), the cart badge updated, and the checkout page loaded. No order was submitted.

- **Working:** guest checkout ("No account needed"), a 3-step indicator, a collapsible order summary on mobile, Pakistan mobile normalisation, `autocomplete` attributes on every field, standard (Rs 200) and express (Rs 450) delivery, COD free, a voucher field in the cart and in checkout, recovery when the site is updated mid-checkout (`lib/stale-page.ts`), and a rate-changed refresh.
- **Friction:**
  1. **Email is required** (`features/checkout/schema.ts:22`, "Please enter your email"). In Pakistan many COD buyers prefer phone or WhatsApp only. **Recommendation:** make email optional when WhatsApp updates are ticked, and send the receipt by WhatsApp link instead.
  2. City is a 17-option select plus "Other". Customers in smaller towns must choose "Other", and the delivery fee then falls to the "everywhere else" zone. This is acceptable, but a type-ahead would be better.
  3. Bank transfer and JazzCash/Easypaisa are paid _after_ ordering, arranged on WhatsApp. Say this clearly before payment is chosen.
  4. The confirmation copy still says "We will email a receipt to" with a `TODO(email)` (`content/checkout.ts:144`), although order emails are now built (`docs/order-emails-setup.md`). **To confirm:** whether `RESEND_API_KEY` is set in production. If it is, update the copy.
- **Customer accounts:** `/account` (orders, addresses, profile, vouchers) uses email one-time-code sign-in. It was not tested signed in (a real email would be needed).

### E. Mobile (375 × 812)

- `scrollWidth` equals the viewport (375). There is no horizontal overflow.
- The bottom tab bar (Home / Shop / Wishlist / Menu) and a compact header with search, account and cart work.
- **Small tap targets** (under 24 px tall): the top-bar city select (121×21), breadcrumbs (21 px), "Open your order to write one" (18 px), and the WhatsApp order link (23 px). Recommendation: 44 px minimum for primary actions, 24 px for secondary ones (WCAG 2.2 AA).
- The product H1 is set very large (the title wraps on 3 lines), which pushes price and sizes below the first screen. Recommendation: on mobile, show the price and sizes above the fold, directly under the gallery.
- There is no sticky "Add to cart" bar on mobile product pages once the main button scrolls away.

---

## Report 3: Competitor benchmarking

All competitors were found through current web search, and each site was opened on 9 Dec 2026. Their claims are self-reported and were not verified.

| Competitor                    | URL                                                                                                         | Segment                                                      | What they do well                                                                                                                                                                                                                         | What NorthNectar can learn                                                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Organic Aprico**            | https://organicaprico.com                                                                                   | Direct: Skardu shilajit and GB dry fruits, B2C + wholesale     | Home page leads with **provable specifics**: "since 1972, SECP registered 2020", licensed extractor, the named labs PCSIR and Eurofins, a fulvic acid %, "batch-coded", an 8-stage purification explainer, a wholesale SKU (1 kg / 5 kg) with "Need 10 kg or more? Ask for a quote", private label, and delivery and returns stated in one line. | The closest rival for shilajit. If NorthNectar really tests every batch, **show it the same way**: the lab name, a sample report and the batch code. Its wholesale-as-a-SKU pattern is simple and effective. |
| **Bombay Dry Fruits**         | https://www.bombaydryfruits.com                                                                             | Pakistani premium dry fruits retail                          | Gifting-led merchandising (wedding baskets Rs 7–29k), corporate gifting, a loyalty card, and a very explicit delivery notice (same-day Karachi, free over Rs 10,000, TCS).                                                                   | **Gifting and seasonality** (winter, weddings, Eid) drive basket size in this category. State the delivery threshold as a number.                                 |
| **Himalayan Chef**            | https://himalayanchef.pk                                                                                    | Pakistani "natural" grocery brand                            | Social proof at scale ("from 15,793 reviews") on the home page, a certifications block, and ration and hamper bundles.                                                                                                                      | Reviews are its main trust device. NorthNectar's verified-buyer system is better quality. It needs **volume**: ask for reviews after delivery (WhatsApp link).  |
| **GB Alpine Foods** (listing) | https://pakistantradeportal.gov.pk/company/gb-alpine-foods                                                  | Skardu sea buckthorn producer, B2B                           | Listed on the government trade portal with sea buckthorn oil.                                                                                                                                                                             | Listing NorthNectar on the **Pakistan Trade Portal** is a free B2B discovery channel. **Its own website was not reviewed.**                                       |
| **Mountain Rose Herbs**       | https://mountainroseherbs.com                                                                               | International botanicals B2C + bulk                          | "Analysed and tested for identity, microbial, chemical and physical contaminants", public policies and certifications pages, an impact report, a large free education library.                                                              | Publish a **"Quality and testing" page** that says exactly what is and isn't tested. Make education the SEO engine.                                              |
| **Starwest Botanicals**       | https://www.starwest-botanicals.com · [2025 wholesale catalogue (PDF)](https://www.starwest-botanicals.com/content/catalog/Starwest_2025_Wholesale_Catalog.pdf) | International B2B + retail                                   | A separate retail and commercial track ("Need 50 lbs or more?"), a downloadable wholesale catalogue, named brand testimonials, subscribe and save, a "StarCare" quality promise.                                                         | Split **retail vs bulk** clearly. A one-page PDF catalogue with grades and pack sizes is enough to start.                                                         |
| **Total Ingredients**         | https://total-ingredients.com/collections/herbal-products                                                   | International B2B ingredient supplier                        | Clear B2B terms in its FAQ: 25 kg MOQ, a free 50 g sample, testing for heavy metals, pesticides and microbes.                                                                                                                             | B2B buyers expect **MOQ, sample policy, spec sheet and CoA** before they enquire. These are the four facts missing from `/shop/wholesale`.                         |

Also seen in search, not benchmarked: Hunza Farms ([TDAP profile PDF](https://agm.tdap.gov.pk/wp-content/uploads/2025/02/Hunza-Farms-Profile-.pdf)), Pasha Dry Fruit, and Daraz marketplace listings. The Shilajit page itself names Daraz as the price comparison.

**Where NorthNectar can differentiate (not copy)**

1. **Hunza and Ghanche specificity.** No benchmarked competitor owns _wild thyme (tumuro)_ and _sea buckthorn_ as a premium story. These two are NorthNectar's natural hero products.
2. **Verified-buyer reviews only.** Say so publicly ("Every review is from a delivered order").
3. **Honest regulatory tone.** The Shilajit page is already more careful than the competitors'. Turn that honesty into a "What we can prove" block, but only with real documents.
4. **One brand for B2C and B2B, with separate journeys.** Organic Aprico mixes them on one page. NorthNectar can do it more cleanly.

---

## Report 4: UX/UI design recommendations

### Brand palette vs repository tokens (`packages/config/tailwind/theme.css`)

| Brand reference              | Repository token                            | Difference                                                                                                                               |
| ---------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Deep Forest Green `#174A32`  | `--color-forest-600` `#234c2e` (primary)    | Close in hue. The repo colour is lighter and less blue. `forest-800` `#1a3a23` is nearer for dark bands.                                 |
| Warm Cream `#F7F3E8`         | `--color-cream` `#fbf8f1`                   | The repo colour is lighter and less warm.                                                                                                |
| Sea Buckthorn Orange `#E77B22` | `--color-orange-500` `#f4a12e` (CTA)       | **Noticeable:** the repo CTA is amber-yellow, not sea-buckthorn orange. `#E77B22` with white text is about 3.0:1 contrast, so it would need dark text (as `orange-ink` already does). |
| Himalayan Gold `#C8A45D`     | `--color-gold-400` `#d1ae6c`                | Close.                                                                                                                                   |
| Kraft Brown `#B68B5B`        | `--color-kraft` `#efe2c4`                   | **Different:** the repo "kraft" is a pale beige, not brown. No token matches `#B68B5B`.                                                  |
| Charcoal / White             | `--color-ink` `#1f2a21`, `#ffffff`          | Consistent.                                                                                                                              |

**Recommendation:** decide once whether the brand guide or the approved mockup (`design/`) is the source of truth. Then change **only the token values** in `theme.css`, not the components. Phase 6 adjusted several colours for WCAG AA contrast, so re-check contrast after any change.

### Visual and layout recommendations

1. **Name consistency.** The site uses "North Nectar" (logo, `siteConfig.name`), "NorthNectar" (product copy, titles) and "NorthNectar®" (H1s, packaging). Choose one written form for running text (recommended: "NorthNectar", matching the packaging). Keep ® for the logo lockup only.
2. **Product photography.** The packaging renders are attractive, but some carry a gold "Best Seller" seal inside the image, which repeats the HTML badge. They also show pack sizes (200 g) that don't match the variants. Recommendation: one clean pack shot on cream, one product-only macro, one "in use" image (a tea cup, berries in yoghurt), and one origin photo per product. Real photos of Hunza and Ghanche (people, drying, packing) are the most valuable brand asset that's missing.
3. **Product cards.** Remove SEO suffixes from card names. Show units on every size chip. Consider showing only "From Rs X" plus one "Add" button on cards, with sizes chosen on the product page, to reduce clutter on mobile.
4. **Product trust strip.** Make it product-specific (e.g. Shilajit: "Batch-coded · Lab report on request · Glass jar"; Jaggery: "From Charsadda, KP · No chemicals added"), and only with claims the owner confirms.
5. **Home page length.** Merge "Shop the harvest" categories into 4–5 tiles, and move "Origin" and a reviews band higher (see Report 9).
6. **Mobile product page.** Price and sizes above the fold, a sticky bottom add-to-cart bar, and a smaller H1.

---

## Report 5: SEO and content audit

### Technical SEO (verified on live crawl)

| Check                                 | Result                                                                                                                                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| robots.txt                            | Good: blocks cart, checkout, confirmation, wishlist, account, `/api/`; sitemap listed.                                                                                                                       |
| Sitemap                               | 39 URLs: home, shop, 9 categories, 18 products, 4 blog URLs, about, contact, 4 policies. **Ephedra is included.**                                                                                          |
| Canonical                             | Self-referencing on all 39.                                                                                                                                                                                  |
| Robots meta                           | `index, follow` on all 39.                                                                                                                                                                                   |
| H1                                    | One per page. Product H1s contain brand suffixes on 3 products.                                                                                                                                              |
| **Titles**                            | **23 of 39 over 60 characters** (measured on the raw HTML title). Cause: category and product SEO titles stored in the admin already end "\| NorthNectar", and `titleTemplate: "%s \| North Nectar"` (`apps/web/lib/seo/config.ts`) appends it again. Example: "Himalayan Traditional Fruits \| Walnut Kilao & White Kilao \| NorthNectar \| North Nectar" (90). |
| Descriptions                          | Home (170) and Sea Buckthorn (175) exceed ~160 characters. Terms (98) and Privacy (107) are short.                                                                                                           |
| JSON-LD                               | Organization + WebSite sitewide; BreadcrumbList; ProductGroup/Offer with shipping and return policy; FAQPage on categories and contact; LocalBusiness; BlogPosting. AggregateRating is built when approved reviews exist (`lib/seo/json-ld.ts:237`). |
| `Organization.sameAs`                 | Empty: all social URLs are blank (`lib/seo/config.ts`, `TODO(client)`).                                                                                                                                     |
| Legacy WordPress URLs                 | 301-redirected through `app/legacy/[...path]/route.ts`. Good.                                                                                                                                                 |
| Google Merchant feed                  | `/feeds/google-products.xml` exists. Health wording matters here (Merchant Center rejects health claims).                                                                                                    |
| Security headers                      | `x-content-type-options`, `x-frame-options`, `referrer-policy` and `permissions-policy` are present. **No `Content-Security-Policy` or `Strict-Transport-Security`** in the home response headers.            |

**Fix pattern (recommendation):** remove "| NorthNectar" from stored SEO titles in the admin (a data change, no code), or make the template skip the suffix when the title already contains the brand.

### Content quality

- **Category intros are generic** and read as machine-written. Example (`/shop/wholesale`): "Our wholesale selection may include herbal roots, botanical ingredients, dry fruits, Himalayan superfoods, specialty products, herbal tea ingredients and other naturally sourced products." It contains no facts a buyer can act on.
- **Leftover citation spacing** on Ephedra ("2001 .", "DRAP .") shows the copy was pasted from an AI tool without review.
- **Inconsistent facts:** delivery "1 to 5 working days" (product pages, shipping settings) vs "3 to 5 working days" (Contact FAQ). Packing "at our store in Rawalpindi" (About, Home) vs "at our own unit in District Ghanche" (`docs/seo-content-draft.md`, not live). Sourcing "Hunza and Ghanche" (Home) vs "three valleys" (About, which then lists Hunza, Ghanche and Khaplu, and "High Gilgit-Baltistan").
- **Claims to confirm:** "100% natural / 0 additives" sitewide (also shown on jaggery and Meva Gur, which contains dry fruits), "Honest labels: origin, batch and storage on every pack", "Every batch is sorted by hand and graded", "verified batch by batch" (Shilajit card), "pay fairly".
- **Health claims:** Shilajit is careful. Other product pages and the Salab Misri blog post were not fully read, so a full health-wording pass is part of Phase 1.

### Suggested professional copy (facts to be confirmed by the owner)

**Home hero (keep the headline, tighten the support line):**

> **Picked in the Himalayas, for you.**
> Wild thyme tea, sea buckthorn and mountain harvests from Hunza and Ghanche, bought direct from the families who gather them. Packed in Rawalpindi and delivered across Pakistan, with cash on delivery.

**Wholesale page intro (replace the generic text):**

> **Wholesale and export from Gilgit-Baltistan**
> NorthNectar supplies retailers, hakeems, cafés, manufacturers and importers with dried Himalayan botanicals, nuts and fruits in bulk. Tell us the product, quantity and destination, and we will reply within one working day with availability, pack sizes and a quotation.
> _Minimum order: [confirm] kg per product · Samples: [confirm] · Documents: [list only what exists, e.g. batch number, phytosanitary certificate]_

**Shilajit trust block (only if documents exist):**

> **What we can show you:** every jar carries a batch code. Ask on WhatsApp for the laboratory report for your batch _before_ you pay. Tested by [lab name] for lead, arsenic, mercury and cadmium.

**Product trust strip, jaggery (example of a product-specific, accurate strip):**

> Made in Charsadda, Khyber Pakhtunkhwa · Plain cane jaggery, no chemicals added · Cash on delivery

**Fixes:** "White Kilao ( Walnut Sweet)" → "White Kilao (Walnut Sweet)". "Pakistan\|NorthNectar" → "Pakistan".

---

## Report 6: Technical architecture audit

### Architecture (verified)

- **Monorepo:** pnpm 10 + Turborepo; `apps/web` (storefront), `apps/admin` (portal); `packages/config` (tokens, lint, tsconfig), `types`, `data` (`CatalogRepository` with seed and Supabase implementations, commerce rules), `ui` (accessible primitives).
- **Stack:** Next.js 16.4.6 (App Router, Server Actions), React 19.3, TypeScript 6 strict, Tailwind 4.3, Zod 4 (`zod/mini` in the browser), Zustand (cart, wishlist), react-hook-form, Supabase JS 2.119 / SSR 0.12.
- **Hosting:** live site served by **Cloudflare** (`Server: cloudflare`) through OpenNext (`wrangler.jsonc`). Both apps also have a `netlify.toml`.
- **Data:** Postgres 17 on Supabase. 24 migrations. Orders created by the `create_order` security-definer function (locks sizes, re-prices, reserves stock, rate-limits 5 open orders per phone per 24 h). Status changes go through `order_update_status`. Nightly encrypted backup and keep-alive GitHub workflows.
- **Media:** Cloudflare R2 (`NEXT_PUBLIC_MEDIA_URL`), with a Supabase Storage fallback.
- **Caching:** catalogue snapshot 60 s; ISR `s-maxage=3600`; admin calls `/api/revalidate` with `REVALIDATE_SECRET` after changes.
- **Emails:** Resend (`RESEND_API_KEY`), fire-and-forget after the response, with daily caps on contact emails.
- **Tracking:** Meta Pixel, TikTok Pixel, GA and Google Ads (env vars `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_TIKTOK_PIXEL_ID`, `NEXT_PUBLIC_GA…`, `NEXT_PUBLIC_GOOGLE_ADS_ID`). See `docs/ad-tracking-setup.md`.

### Strengths

- Money and stock logic lives in the database, inside transactions. The earlier admin audit fixed the known gaps.
- RLS is on every table. Reviews expose only the granted columns to `anon`, so customer emails never leave the database.
- Honeypot on the contact form (`company` field, `tabIndex={-1}`). Per-phone order limit.
- Clear separation of content (`apps/web/content/*`), SEO (`lib/seo/*`) and features.

### Issues and risks

| Issue                                                                                                                                                                                                                       | Evidence                                                                                                               | Priority |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------- |
| **Geo personalisation is dead on Cloudflare.** It reads `x-nf-geo` (Netlify only). Cloudflare offers `request.cf` / `cf-ipcity`.                                                                                             | `apps/web/app/api/location/route.ts`; live `GET /api/location` → nulls                                                  | P2       |
| **Two deploy targets in the repo** (Netlify and Cloudflare). This invites drift, as the geo bug shows. Decide on one and document it.                                                                                        | `apps/*/netlify.toml`, `apps/*/wrangler.jsonc`                                                                          | P2       |
| **Policy files marked `final` but still headed "DRAFT placeholder text"**: the content may never have been legally reviewed.                                                                                                | `apps/web/content/policies/{privacy,refund,shipping,terms}.ts`                                                           | P1       |
| **README is out of date**: it says policies are draft/noindex, "Email receipts are not sent yet", "Live today: 2 products".                                                                                                 | `README.md`                                                                                                            | P3       |
| **Stale confirmation copy** `TODO(email)`.                                                                                                                                                                                  | `apps/web/content/checkout.ts:144`                                                                                      | P2       |
| **Bot protection.** Checkout and contact rely on a phone limit and a honeypot. Turnstile was recommended in the admin audit and is still open. The live site is already behind Cloudflare, so Turnstile is cheap to add.      | `docs/admin-audit.md` "Decisions for the owner"                                                                         | P2       |
| **No CSP / HSTS headers** observed.                                                                                                                                                                                         | Live response headers                                                                                                  | P2       |
| **Catalogue data quality** is not validated: origin text, size labels and compare-at prices are free text in the admin. Recommendation: admin warnings (a size label without a unit, "was" price below current, discount % mismatch). | Live product pages                                                                                                     | P1       |
| **Wishlist is local only.** Acceptable now; it could sync to the account later.                                                                                                                                             | README                                                                                                                 | P3       |
| **Supabase free plan** (pauses after inactivity, 1,000-row pages handled). Fine at the current scale. Plan the upgrade before marketing spend.                                                                              | README                                                                                                                 | P3       |

Not re-checked: the earlier audits' Lighthouse and role tests. Re-run Lighthouse on Cloudflare production, since the Phase 6 numbers came from a local HTTP/2 proxy before migration.

---

## Report 7: AI and model audit

**Result: no active AI model integration was found.**

Searched in all `*.ts, *.tsx, *.json, *.sql, *.mjs, *.mts` files (excluding `node_modules`) and in `pnpm-lock.yaml` for: openai, anthropic, claude, gemini, @ai-sdk, langchain, embedding, pgvector, vector, huggingface, cohere, mistral, ollama, replicate, llm, gpt-.

- Only two false positives: `vectorEffect` (an SVG attribute) in `apps/admin/components/sales-chart.tsx`, and the Meta Pixel bootstrap in `apps/web/components/analytics/tracking-bootstrap.tsx`.
- No AI SDK in any `package.json` or the lockfile. No AI-related env variables in `.env.example`. No vector columns or extensions in the migrations.
- The Claude model used for this audit in the desktop app is **not** part of the website.

**Indirect AI use (assumption):** some live copy (Ephedra, wholesale and category intros) shows signs of having been written with an AI tool outside the codebase. This is a content-review issue, not an integration.

### AI opportunities, ranked by real value

| Idea                                                                                                     | Value                                                                                                     | Verdict                                                                                   |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Internal content assistant in the admin** (draft descriptions and FAQs from _owner-entered facts_; flag health claims; check title length) | High: content quality is the biggest current problem. Low risk, because a human approves every draft.    | **Recommended (P3, after Phase 1).** Pay-per-use, a few dollars a month at this catalogue size. |
| **Better search** (synonyms first: akhrot→walnut, salajeet→shilajit, Roman Urdu)                         | Medium. A synonym table in Postgres solves most of it without AI.                                         | Do the synonym table first. Consider semantic search only beyond ~200 products.          |
| **Wholesale enquiry triage** (summarise enquiries, draft quote replies)                                   | Medium once B2B volume exists.                                                                            | Later.                                                                                    |
| **Customer chatbot**                                                                                     | Low. WhatsApp is already the support channel. A bot that answers about shilajit dosage is a health-claim and regulatory risk. | **Not recommended.**                                                                      |
| **Product recommendations**                                                                              | Low with 18 products. Hand-picked "related products" already exist in the admin.                         | Not needed.                                                                               |

If an AI feature is built later, use the latest Claude models through the server only. Keep the key in a server secret (for example `ANTHROPIC_API_KEY` as a Worker secret), with a timeout and a plain fallback, and never send customer data.

---

## Report 8: Improvement roadmap

### P0: fix immediately

| Issue                              | Evidence                                                                                             | Impact                                                                                                     | Recommendation                                                                                                                                                                                                                                                                          | Effort | Dependencies                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------- |
| Ephedra published                  | `/products/ephedra-somakalpa`, sitemap                                                               | Legal and reputational risk (controlled precursor). Ad accounts and Merchant Center may be suspended.        | Set it to draft now (admin). If the business genuinely supplies licensed buyers, handle it only through a private B2B enquiry, not a public product page. Take legal advice.                                                                                                              | S      | Owner decision                      |
| Unproven Shilajit testing promises | `/products/himalayan-shilajit-resin`                                                                 | False-advertising risk. It also weakens trust if a customer asks for a report and none arrives.              | Confirm a real, batch-matched report exists. If yes, show the lab name and a sample report. If no, remove the promise. State NorthNectar's own DRAP status plainly.                                                                                                                       | S      | Owner documents                     |
| Wrong facts on product pages       | Jaggery origin, sea buckthorn size labels and pouch, Sanghuang "Save 26%"                            | Wrong orders, refunds, customer distrust.                                                                  | Correct the data in the admin. Audit all 18 products against a fact sheet.                                                                                                                                                                                                              | S      | Product fact sheet from owner       |
| Retail promise on bulk-only items  | Ephedra shows COD and 1–5 day delivery                                                               | Contradictory messages.                                                                                    | Hide the delivery strip for "Request a quote" products.                                                                                                                                                                                                                                 | S      | —                                   |

### P1: high-impact conversion and trust

| Issue                                         | Evidence                                                   | Impact                                                  | Recommendation                                                                                                                                       | Effort | Dependencies                  |
| --------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------- |
| Brand dilution (non-Himalayan items featured) | Home best sellers and new arrivals                         | Weaker premium positioning                              | Feature Himalayan heroes on the home page. Move general dry fruits into a "Pantry and dry fruits" category, or a separate line with its own origin labels. | S–M    | Merchandising decision        |
| No B2B journey                                | `/shop/wholesale`, contact form                            | Lost wholesale and export leads                         | A dedicated `/wholesale` landing page plus a quote form (product, quantity, unit, destination country/city, company, business type, documents needed). Remove the "Wholesale" product category. | M      | MOQ, sample, documents facts  |
| Duplicate and long titles                     | 23 of 39 titles over 60 characters                         | Truncated search results, lower CTR                     | Strip brand suffixes from stored SEO titles, or make the template conditional.                                                                       | S      | —                             |
| Email required at checkout                    | `features/checkout/schema.ts:22`                           | Abandonment among COD/WhatsApp buyers                   | Make email optional when the phone is valid; WhatsApp receipt link.                                                                                  | S–M    | Order emails tolerate no email |
| Policies not legally reviewed                 | "DRAFT placeholder" headers                                | Consumer-trust and legal exposure                       | Owner and legal review; remove draft comments.                                                                                                       | S      | Owner                         |
| No social proof                               | Empty `social`, 0 reviews                                  | Low trust for first-time buyers                         | Add the real social URLs. Send review requests by WhatsApp after delivery. Show "verified buyer" counts.                                             | S      | Social accounts               |
| Inconsistent delivery and origin copy         | Contact FAQ "3–5" vs "1–5"; brand-name variants            | Confusion                                               | Single fact source (shipping settings) for all delivery text; one brand spelling.                                                                    | S      | —                             |
| Catalogue data validation                     | Size label "950", discount mismatch                        | Recurring errors                                        | Admin warnings for missing units, compare-at below price, badge vs computed %.                                                                       | M      | —                             |

### P2: important enhancements

| Issue                            | Evidence                                  | Recommendation                                                                                         | Effort | Dependencies             |
| -------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------ | ------------------------ |
| Geo lookup broken on Cloudflare  | `api/location/route.ts`, live nulls       | Read `cf-ipcity` / `request.cf`, or remove the feature.                                                | S      | Confirm hosting          |
| Two deploy configs               | `netlify.toml` + `wrangler.jsonc`         | Keep one; archive the other.                                                                           | S      | —                        |
| Bot protection                   | Admin audit open item                     | Cloudflare Turnstile on checkout and contact.                                                          | S      | Cloudflare account       |
| Security headers                 | No CSP/HSTS                               | Add HSTS; add a report-only CSP first (pixels need allow-listing).                                     | M      | Tracking list            |
| Mobile product page              | 375 px test                               | Price and sizes above the fold, sticky add-to-cart bar, 44 px targets.                                 | M      | —                        |
| Quality and Origin pages         | Missing                                   | "Quality and testing" (what is and isn't tested) and "Our sourcing" with real photos.                  | M      | Photos, documents        |
| Stale copy and README            | `content/checkout.ts:144`, README         | Update after confirming that emails are live.                                                          | S      | Resend status            |
| Category structure               | 6 categories with 1 product               | Consolidate (Report 9) and keep redirects.                                                             | M      | Merchandising decision   |
| Real-user performance            | No RUM                                    | Cloudflare Web Analytics or similar; re-run Lighthouse on production.                                  | S      | —                        |

### P3: growth

- Gift boxes and seasonal bundles (winter: salab, walnuts, kilao; Eid and weddings), following Bombay Dry Fruits.
- Subscribe and reorder for tea and sea buckthorn ("Reorder" button in account order history).
- Downloadable B2B catalogue (PDF) and spec sheets per bulk product.
- Pakistan Trade Portal and TDAP listings for export discovery.
- Urdu or Roman-Urdu search synonyms; later, an Urdu locale (`siteConfig.languages` is ready).
- Internal AI content assistant in the admin (Report 7).
- Account wishlist sync; loyalty voucher after the third order (vouchers already exist).

---

## Report 9: Recommended future website structure

### Sitemap

```
/                                   Home (B2C first, B2B band)
/shop                               All products
  /shop/himalayan-teas-and-herbs    Wild thyme, herbal roots (salab, mulethi), sanghuang
  /shop/himalayan-superfoods        Sea buckthorn (berries, oil), shilajit
  /shop/nuts-and-dried-fruits       Walnuts, kilao, chilgoza, apricots, figs, raisins, cashews
  /shop/honey-and-pantry            Honey, jaggery
  /shop/gift-boxes                  (when bundles exist)
/products/[slug]
/wholesale                          B2B landing page + quote form   (new)
  /wholesale/catalogue              Downloadable PDF / product specs (later)
/our-story                          (existing /about; keep a redirect)
/our-sourcing                       Valleys, families, seasons, photos   (new)
/quality                            What is tested, by whom, how to request a report   (new)
/blog, /blog/[slug]
/contact, /faq (merged delivery, payment, returns)
/account/*, /cart, /checkout, /order-confirmation, /wishlist
/privacy-policy, /terms-and-conditions, /refund-policy, /shipping-policy
```

Old category URLs (`/shop/super-foods`, `/shop/wholesale`, …) should 301 to the new ones. `slug_redirects` already supports this.

### Navigation

- **Desktop:** Shop (mega menu with 4–5 categories + "Best sellers") · Our story · Quality · Blog · **Wholesale** (a visible button-style link, not only in the top bar) · Contact.
- **Mobile tab bar:** keep Home / Shop / Wishlist / Menu. Put Wholesale and Quality first in the Menu sheet.

### Home page section order

1. Hero: headline, origin line, primary CTA "Shop the harvest", secondary "Wholesale enquiries", COD and delivery threshold as a number.
2. Trust bar: COD · Delivery 1–5 days · Verified-buyer reviews · Batch-coded (only if true).
3. Hero products: wild thyme tea, sea buckthorn and shilajit as three large cards.
4. Shop by category (4–5 tiles).
5. Origin story with real photos (moved up from position 11).
6. Best sellers (Himalayan only).
7. Reviews band (once 5 or more are approved).
8. Guides from the blog.
9. Wholesale and export band, linking to `/wholesale`.
10. Newsletter and footer.

### Product page structure

1. Gallery (pack, product macro, in use, origin) | Title (no brand suffix), botanical name, **accurate** origin, rating summary.
2. Price, per-100g price, sizes with units, quantity, Add to cart / Buy now, WhatsApp order.
3. Product-specific trust strip (confirmed claims only), delivery estimate for the chosen city, COD.
4. "Why this product" (3 bullets), then tabs: Description · How to use · Product facts (origin, harvest season, form, storage, shelf life, batch) · Quality (for shilajit and roots) · Shipping and returns.
5. Safety notes where relevant (shilajit, roots, mushroom).
6. Verified reviews.
7. Related products and a "Buying in bulk?" link to `/wholesale?product=slug`.
8. A sticky add-to-cart bar on mobile.

### Customer journeys

- **First-time B2C:** Ad or Google → product page → trust strip and reviews → COD checkout with phone only → WhatsApp confirmation → review request after delivery.
- **Returning B2C:** WhatsApp or email → account → "Reorder" → checkout prefilled (saved addresses exist).
- **B2B:** Google "bulk sea buckthorn Pakistan" or the trade portal → `/wholesale` → spec and MOQ → quote form → admin "Messages" (tag `wholesale`) → WhatsApp or email quote.

---

## Report 10: Implementation blueprint

Each phase is small, testable and reversible. Nothing below requires rebuilding existing systems.

| Phase                                   | Scope                                                                                                                                                                                                       | Changes                                                                                                                                                                                                                           | Reuse                                                                                     | Test                                                                                          |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **0. Data and compliance (no code)**    | P0 items: Ephedra to draft; fix origins, size labels and compare-at prices; confirm or remove testing promises; strip brand suffixes from stored SEO titles; fill in social URLs.                               | Admin data only (and `siteConfig.social`, one config edit).                                                                                                                                                                       | Admin product editor, revalidation                                                        | Re-crawl the sitemap: no title over 60, Ephedra 404, facts match the owner's sheet.           |
| **1. Content and trust**                | Owner-approved fact sheet per product; product-specific trust strip; legal review of policies; one brand spelling; delivery copy from settings; confirmation-copy fix.                                        | `content/*`, `features/products/detail/*` (trust strip reads a new optional product field), `content/policies/*`.                                                                                                                  | Existing tabs, `deliveryFacts()`                                                          | Visual check on 375 px and desktop; typecheck; lint.                                          |
| **2. B2B**                              | `/wholesale` page, quote form (extend the contact action with structured fields, saved to `contact_messages` with subject `wholesale`), remove the Wholesale category, "Buying in bulk?" link on products.   | New route + form; small migration if structured columns are wanted (or JSON in the existing message).                                                                                                                              | Contact Server Action, Resend emails, admin Messages, rate limits, honeypot                | Submit test enquiries locally; admin shows them; email arrives.                               |
| **3. Checkout friction**                | Optional email with a valid phone; payment-timing explanation; Turnstile.                                                                                                                                      | `features/checkout/schema.ts`, `actions.ts`, `create_order` (if email is non-null in the DB), emails skip when there's no email.                                                                                                   | Everything else in checkout                                                               | Local orders with and without email; verify stock reservation and admin view.                 |
| **4. Mobile product page and design tokens** | Above-the-fold price and sizes, sticky add-to-cart, tap targets; token alignment to the brand palette (values only).                                                                                       | `features/products/detail/*`, `packages/config/tailwind/theme.css`.                                                                                                                                                                | `@northnectar/ui` primitives                                                              | Lighthouse a11y 100 retained; contrast check; 375/768/1280 screenshots.                       |
| **5. Information architecture**         | New categories, redirects, `/our-sourcing`, `/quality`, home section order.                                                                                                                                   | Admin categories (data), `slug_redirects`, `app/(home)/page.tsx` order, new content routes.                                                                                                                                       | Category FAQ and JSON-LD, sitemap generator                                               | Old URLs return 301; sitemap updated; Search Console.                                         |
| **6. Platform hygiene**                 | Geo on Cloudflare, single deploy target, HSTS/CSP, README refresh, RUM.                                                                                                                                       | `api/location/route.ts`, configs, `next.config.ts` headers.                                                                                                                                                                       | —                                                                                         | Live `/api/location` returns a city in PK; header check.                                      |
| **7. Growth (P3)**                      | Bundles and gift boxes, reorder, B2B PDF catalogue, admin AI content assistant.                                                                                                                               | Products (bundle = product with its own stock), account order view, admin page + server-only AI call.                                                                                                                             | Vouchers, account, admin product editor                                                   | Feature-level tests.                                                                          |

**Owner inputs needed before Phase 1:** (1) a product fact sheet (origin, form, sizes, what's tested), (2) Shilajit lab reports and DRAP status, (3) the Ephedra decision, (4) MOQ, sample and export-document facts, (5) social URLs, (6) a brand spelling decision, (7) real sourcing photos.

---

### Sources consulted (competitor research, 9 Dec 2026)

- https://organicaprico.com
- https://www.bombaydryfruits.com
- https://himalayanchef.pk
- https://pakistantradeportal.gov.pk/company/gb-alpine-foods
- https://mountainroseherbs.com
- https://www.starwest-botanicals.com and https://www.starwest-botanicals.com/content/catalog/Starwest_2025_Wholesale_Catalog.pdf
- https://total-ingredients.com/collections/herbal-products
- https://agm.tdap.gov.pk/wp-content/uploads/2025/02/Hunza-Farms-Profile-.pdf (seen, not benchmarked)
