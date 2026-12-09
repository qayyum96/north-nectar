# NorthNectar storefront: customer UX improvement brief for Codex (checked version)

Prepared 9 December 2026. This version was checked against the live site (`https://northnectar.com`) and the code in this repository. Each finding is marked:

- ✅ **verified**: true, with evidence.
- ✏️ **corrected**: the original brief got it wrong, or the cause is different from what it assumed.
- ❌ **not reproduced**: could not be found. Do not "fix" it.

Read together with `docs/customer-experience-and-competitor-audit.md` and `docs/phase-0/`.

---

## 0. How to work (read first)

You are improving the customer-facing storefront `apps/web` (Next.js App Router, pnpm + Turborepo monorepo). The admin (`apps/admin`) is **out of scope**.

1. **Read the rules in the repo first:** `README.md`, `apps/web/AGENTS.md`. This is **Next.js 16.4**. Its APIs differ from older versions, so read the guide in `node_modules/next/dist/docs/` before using any Next API.
2. **Inspect before editing.** Write a short file map before changing anything. Starting points, all verified:
   - Header and nav: `components/layout/site-header.tsx`, `top-bar.tsx`, `main-nav.tsx`, `header-search.tsx`, `mobile-search.tsx`, `mobile-menu-panel.tsx`, `mobile-tab-bar.tsx`, `logo.tsx`
   - Menu data: `lib/navigation.ts`. It has `MAX_GROUPS = 8` and `MAX_LINKS_PER_GROUP = 4`.
   - Home: `app/(home)/page.tsx` (it hides empty sections) and `components/sections/home/*`. A `reviews.tsx` section **already exists**.
   - Cards: `features/products/product-card.tsx`, `product-card-purchase.tsx`, `price.tsx`, `size-picker.tsx`
   - Product page: `features/products/detail/*` (`product-purchase.tsx`, `product-gallery.tsx`)
   - Shop: `features/products/listing/*`
   - Cart: `features/cart/*`. A **cart drawer and a free-delivery progress bar already exist.**
   - Delivery facts: `features/delivery/*` and `packages/data/src/commerce-settings.ts` (`deliveryFacts()`)
   - Reviews: `features/reviews/*`. Real reviews come from delivered orders and are approved in the admin.
   - Static copy: `apps/web/content/*`. Brand and contact data: `lib/seo/config.ts`.
   - Design tokens: `packages/config/tailwind/theme.css`
3. **One phase per branch and PR.** Stop after each phase. Report a summary, the files changed, and before/after screenshots at 390 px and 1440 px.
4. **Do not change:** product data or anything stored in the database, prices, slugs, URLs, SEO metadata, sitemap logic, the admin, order and payment logic, Supabase migrations, or the Ephedra hold. **Ephedra is in Draft on purpose. Never republish it.** Data errors (wrong origins, weights, SKUs, manual badges) are fixed by the owner in the admin; see `docs/phase-0/issues-register.md`.
5. **Delivery terms are data.** Free-delivery thresholds, fees and days come from the admin's shipping zones through `deliveryFacts()` and the delivery features. **Never hard-code "Rs 10,000" or "Rawalpindi".**
6. **Mobile first:** test at 360, 390, 768, 1024 and 1440 px. No horizontal scroll.
7. **Design rules:**
   - Use theme tokens from `packages/config/tailwind/theme.css`, not new hex values. Many components still contain raw hex (e.g. `text-[#0f2a1a]`); prefer the matching token when you touch a file.
   - The brand-guide palette (Forest `#174A32`, Cream `#F7F3E8`, Orange `#E77B22`, Gold `#C8A45D`) **differs from the current tokens**. Changing tokens is the owner's decision; do not do it without approval.
   - Minimum text size is 14 px (`text-xs` is deliberately removed).
   - Keep the current typefaces (Oswald, Figtree).
8. **Performance and SEO must not get worse.** Keep server rendering, `next/image` and LCP priority. Add no heavy libraries. Run Lighthouse (mobile) on home and one product page before and after each phase. The earlier baseline is in `docs/audit-phase-6.md`.
9. **Accessibility:**
   - Keyboard access and a visible focus ring on every control.
   - Primary tap targets ≥ 44 px.
   - Real alt text on product images.
   - WCAG AA contrast. `docs/audit-phase-6.md` lists deliberate contrast fixes; don't undo them.
10. **Health claims:** add no medical or benefit claims. Keep the "food, not medicine" notes.
11. **Do not remove the hidden `company` fields** in `features/newsletter/newsletter-form.tsx` and `features/contact/contact-form.tsx`. They are **honeypot spam traps** (`tabIndex={-1}`), not visible fields.
12. Contact data comes from `siteConfig.contact` (WhatsApp `0316 4354407`). **Social links:** use `siteConfig.social` (Instagram and Facebook are set; TikTok and WhatsApp entries are empty). Never invent handles.
13. **Commands:** `pnpm dev`, `pnpm check` (format, lint, typecheck), `pnpm build`. Use the local env with `NEXT_PUBLIC_SITE_ENV` not set to `production`.

---

## 1. Findings (checked)

### Navbar and top bar

| Finding                                                                                                                       | Status            | Evidence / note                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Main nav is Home, Shop ▾, Our story, Blog, Contact. Categories are hidden in a dropdown.                                        | ✅                 | Live header                                                                                                                                                                       |
| One category is missing from the Shop menu (9 active categories, only 8 shown)                                                 | ✅ (cause found)   | `lib/navigation.ts`: `MAX_GROUPS = 8`. The brief names "Himalayan Traditional Fruits" as the missing one.                                                                       |
| Category groups list only 4 products                                                                                           | ✅                 | `MAX_LINKS_PER_GROUP = 4`. Dry Fruits has 8 products. Add a "View all" link.                                                                                                     |
| Search placeholder "Search herbs, dry fruits, shilajit" truncates at some widths                                              | ✅ (plausible)     | `components/layout/header-search.tsx:34`                                                                                                                                          |
| Top bar city list and promo "rendered twice"                                                                                   | ✏️ corrected       | A phone version (`lg:hidden`) and a desktop version (`hidden lg:grid`) are both in the HTML, by design (`top-bar.tsx`). Only one shows. Low priority: merge them only if the rework makes it easy. |
| "Free delivery on larger orders · Choose your city" does not state the amount until a city is chosen                          | ✅                 | Live top bar                                                                                                                                                                      |
| The city-based amount isn't pre-filled from the visitor's location                                                             | ✅ (cause found)   | `app/api/location/route.ts` reads Netlify's `x-nf-geo`, but the site runs on Cloudflare, so it always returns null. Out of scope for UI phases; noted for the platform phase. |
| Wholesale link only in the top bar                                                                                             | ✅                 | `content/site.ts` `topBar.wholesale`                                                                                                                                              |
| Logo says "North Nectar", packaging says "NorthNectar®"                                                                       | ✅                 | Owner decision pending. **Do not change the wordmark until the owner confirms.**                                                                                                  |

### Home page

| Finding                                                                                               | Status         | Evidence / note                                                                                                                         |
| ----------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Hero headline fills the first screen. No product, price or button visible above the fold on desktop. | ✅              | `components/sections/home/hero.tsx:54`: `md:text-[clamp(64px,7.78vw,112px)]`                                                            |
| No reviews on the home page                                                                           | ✏️ corrected    | `components/sections/home/reviews.tsx` exists. It shows nothing because there are no approved real reviews yet, and placeholders are off in production by design. **Reuse it; don't build a new one.** |
| Brand video appears twice                                                                             | ❌ not reproduced | One "Play video" control in the live HTML. `StoryShowcase` is used once.                                                               |
| Long page: 13 sections                                                                                | ✅              | `app/(home)/page.tsx`: Hero, StoryShowcase, Marquee, CategoryCircles, ProductShowcase, PromoCards, ProductSpotlight, ProductShowcase, OriginSplit, Reviews, BlogTeaser, WholesaleBand, ValleyBanner |
| Self-claims ("100% Natural", "0 Additives") without proof                                             | ✅              | Live hero. Proof content needs owner documents (Phase 0).                                                                               |
| Bulk-only Ephedra in retail rails                                                                     | ✏️ resolved     | Ephedra is now Draft and appears nowhere. The decorative hero collage still uses `hero-ephedra.webp` (`lib/images.ts:132`). Replace it with another botanical image. |
| Best sellers mix in non-Himalayan products (jaggery)                                                   | ✅              | Merchandising is set in the admin (home flags). Owner decision, not code.                                                              |

### Product cards and shop

| Finding                                                                                    | Status            | Evidence / note                                                                                                                                                          |
| ------------------------------------------------------------------------------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cards show a price range and a single price together                                       | ❌ not reproduced   | No "Rs X to Rs Y" text in the live home or shop HTML. Cards show the selected size's price. The range exists only in JSON-LD. Still make sure cards communicate "from" clearly (Phase 5). |
| Chilgoza "from Rs 1,499" but shows Rs 3,375                                                | ✏️ corrected        | The card pre-selects the 450 g size (Rs 3,375); the cheapest size is 200 g (Rs 1,499). This is a default-size choice, not a contradiction. Decide on one rule (see Phase 1).   |
| "Save 26%" on Sanghuang vs Rs 15,000 → 14,499 (3%)                                          | ✅ (cause found)    | The percentage is **not computed in code**. It is a manual product badge text from the admin. Fix the data (owner), and in code compute sale badges from prices (Phase 1). |
| Size "950" without a unit (Sea Buckthorn)                                                   | ✅                  | Variant label in the data. Owner fixes the label; code adds a unit fallback (Phase 1).                                                                                   |
| Kaghazi Walnuts image alt is a filename                                                    | ✅                  | Live `alt="northnectar-kaghazi-jumbo-walnuts-in-shell-main.webp"`                                                                                                         |
| Ratings shown on one card (5.0 from 1 review)                                              | ❌ not reproduced   | No rating markup in the live home or shop HTML on 9 Dec. Card ratings appear automatically once reviews are approved (`features/reviews/card-rating.tsx`).               |
| Sort needs an "Apply sort" button                                                          | ✏️ corrected        | The button is inside `<noscript>` (`features/products/listing/shop-listing.tsx:186`). With JavaScript on, sorting already applies instantly. **Keep it.**                  |
| Gurr filed under Dry Fruits                                                                | ✅                  | Category assignment is data (admin), not code.                                                                                                                           |

### Product page (Dried Sea Buckthorn Berries)

| Finding                                                                                        | Status          | Evidence / note                                                                                                                                                |
| ---------------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Best value" on the 950 g size, which costs the most per 100 g (Rs 316 vs Rs 300 vs Rs 260)   | ✅ (cause found) | "Best value" is a **manual variant tag** (`ProductVariant.tag`) set in the admin. The real problem is that larger packs cost more per gram, which is an owner pricing question. In code: show "Best value" only when it is mathematically true (Phase 1). |
| "Pairs well with" heading shows nothing under it                                               | ❌ not reproduced | "Pairs well with" is the eyebrow above "You may also like", which lists 4 products. No empty section was found. Still ensure empty sections never render (they already don't on home). |
| No sticky add-to-cart on mobile                                                                | ✅               | Only the gallery is sticky (desktop)                                                                                                                           |
| Free-delivery threshold not stated near the buy button                                         | ✅               | Shows "Free delivery on larger orders · Choose your city"                                                                                                      |
| Vitamin C research is unattributed                                                             | ✅               | Product copy (admin data). Owner supplies the source or removes the sentence.                                                                                  |

### Competitors (from the original brief; owner research)

- **Chitral House:** trust strip under the hero, star ratings on cards, a "Lab reports" nav item. _Not independently checked in this repo audit._
- **Organic Aprico** (`organicaprico.com`): named labs (PCSIR, Eurofins), batch codes, delivery and returns in one line. _Checked 9 Dec 2026._
- **Bombay Dry Fruits** (`bombaydryfruits.com`): explicit delivery notice (free over Rs 10,000, otherwise Rs 250, via TCS). _Checked 9 Dec 2026._

Common lesson: proof, clear delivery terms and one clear price, shown before the customer scrolls.

---

## 2. Phases

### Phase 1: Price and label correctness (small, do first)

> **Before starting:** if `pnpm check` reformats files in `docs/`, commit that separately as "chore: format docs" before the Phase 1 changes.

1. **One price-display helper** used by cards, the product page, the cart and the size picker (extend `features/products/price.tsx` or `packages/data/src/product-utils.ts`; do not duplicate it).
   - Cards: decide one rule and apply it everywhere. Recommended: show the pre-selected size's price **with its size** (e.g. "Rs 3,375 · 450g"), or "From Rs X" when nothing is selected. Never show two prices that look like alternatives.
   - On sale (`compareAtPrice > price` for **the same variant**): sale price, struck compare-at price, and a "−N%" badge computed from those two numbers.
2. **Sale badge:** when a product's manual badge text matches `/^Save \d+%$/`, ignore it and show the computed badge instead. Leave other manual badges ("New", "Premium", "Best seller") as they are.
3. **"Best value" tag:** show a variant's `tag` "Best value" only if that variant has the lowest price per 100 g (or per 100 ml) among in-stock sizes. Otherwise hide that tag. Leave other tags as they are. Do not edit the data.
4. **Units:** a formatter that adds the product's unit when a size label is only a number ("950" → "950g"). Use the variant's weight/unit fields if they exist; if they don't, append nothing.
5. **Alt text:** when an image's alt is empty or looks like a filename (`/\.(webp|png|jpe?g)$/i` or a UUID), use `"<product name>, image N"`.
6. **Hero collage:** replace the decorative `hero-ephedra.webp` in `lib/images.ts` with another existing botanical image.

**Acceptance:** no visible price contradicts another for the same size; every "−N%" matches the prices shown; "Best value" never appears on a worse-value size; no unit-less sizes; no filename alt text. Add unit tests for the helpers if the repo has a test setup; otherwise document manual checks.

### Phase 2: Navbar and top bar

**Goal:** a new customer knows what we sell, and how delivery and payment work, without clicking.

1. **Top bar** (`top-bar.tsx`, `features/delivery/delivery-promo.tsx`):
   - Desktop: WhatsApp · delivery promo · COD. Phone: one message; rotation is optional and must respect `prefers-reduced-motion` and pause on hover or focus.
   - Make the city control an obvious button (e.g. "Deliver to: Choose city ▾"). The chosen city is **already stored** (`features/delivery/location-store.ts`); reuse it.
   - When no city is chosen, show the lowest threshold as "Free delivery from Rs X" using `deliveryFacts()`.
   - Move "Wholesale and export" into the main nav.
2. **Main nav (desktop ≥ 1024 px):** Logo · Shop ▾ · up to 4 category links (taken from the data, ordered by the admin sort order, not hard-coded) · Wholesale · Our story. Move Blog and Contact to the right side or the footer. Remove the "Home" item (the logo links home).
3. **Mega menu:** show all active categories (raise or remove `MAX_GROUPS`), a "View all" link per group, and up to 6 products per group. Add one featured tile. Open on hover with a short delay and on click/Enter; close on Esc and outside click; trap focus correctly.
4. **Search:** placeholder "Search products". Instant suggestions (name, image, price) after 2 characters, with keyboard navigation, reusing the existing search data source. Full-width sheet on mobile (`mobile-search.tsx` exists).
5. **Header icons:** account, wishlist (exists), cart with count. The cart already opens a drawer; keep it.
6. **Mobile:** keep the existing bottom tab bar (Home / Shop / Wishlist / Menu). Don't add a second hamburger that duplicates it. The Menu panel lists categories as large rows with counts, then Wholesale, Our story, Blog, Contact and a WhatsApp button.
7. **Sticky compact header** on scroll down, shown again on scroll up. No layout shift (reserve the height).
8. **Wordmark:** no change until the owner decides ("North Nectar" vs "NorthNectar").

**Acceptance:** at 1440 px the categories and Wholesale are visible without opening anything; at 390 px the header is one row ≤ 64 px; the menu is fully keyboard-accessible; no text below 14 px.

### Phase 3: Home page above the fold

1. **Hero** (`hero.tsx`): reduce the headline (`clamp()`, about 40 px on mobile and ≤ 72 px on desktop) so the headline, subline, buttons and a product visual fit in 1440×900 and 390×844. Keep the current hero visual and its `priority` loading. Subline (factual, already used on the site):
   > Wild thyme tea, sea buckthorn and mountain harvests from Gilgit-Baltistan, delivered across Pakistan with cash on delivery.

   Buttons: "Shop best sellers" (primary) and "Our story" (secondary).
2. **Trust strip** directly under the hero (4 items; horizontal scroll on mobile). **All values come from settings or config, none hard-coded:**
   - Cash on delivery (only if the COD method is enabled)
   - Free delivery from Rs X (from `deliveryFacts()`)
   - Delivered in N to M working days (from the shipping zones)
   - Sourced from Gilgit-Baltistan
   - A "Lab tested" item is behind a config flag, **off by default**. Turn it on only when the owner supplies reports.
   - Don't write "tracked courier" or "no middlemen" unless the owner confirms them.
3. **Category circles** move up, right after the trust strip. Exclude the Wholesale category from this retail row.
4. **Best sellers** rail: max 8, retail only (exclude products without a price / "Request a quote").

**Acceptance:** at 1440×900 and 390×844 a product visual, the primary button and the trust strip are visible without scrolling; LCP is no worse than the baseline.

### Phase 4: Home page body

Target order: Hero → Trust strip → Categories → Best sellers → Tea spotlight (`ProductSpotlight`) → Reviews → Origin (`OriginSplit`, with the video moved here) → New arrivals → Blog → Wholesale band → FAQ → Newsletter → Footer.

1. **Remove repetition:** the `Marquee` repeats the trust strip, so drop it. Keep `StoryShowcase` (video) once, inside or next to Origin. Review `PromoCards` and `ValleyBanner` and drop whichever duplicates other sections.
2. **Reviews:** reuse `components/sections/home/reviews.tsx` with real approved reviews (average, count, 3–6 cards). With fewer than 3 approved reviews, show a configurable "Customer orders" strip of owner-supplied photos, or nothing. **Never placeholder or invented reviews in production.**
3. **FAQ block:** accordion plus `FAQPage` JSON-LD, using the existing builder in `lib/seo/json-ld.ts`. Text comes from a content file (`content/home.ts`). Delivery and COD answers read from settings.
4. **Wholesale band:** keep `WholesaleBand`. Primary link `/contact?subject=wholesale` (a dedicated `/wholesale` page is a later, separate project).
5. **Newsletter:** add a benefit line. **Keep the hidden honeypot field.**

**Acceptance:** no repeated section; reviews render real data or are hidden; the home page is shorter than today (report the measured height before and after).

### Phase 5: Product card, shop page, product page

- **Card:** one badge max (computed sale % > New > Best seller); name max 2 lines; stars and count only when reviews exist; price per Phase 1; per-100g price (≥ 14 px); equal-height cards. Multi-size products: "Choose size" opens a quick-add sheet (mobile) or popover (desktop) reusing `size-picker.tsx` and `use-add-to-cart.ts`.
- **Shop:** category chips with counts at the top; filters (category, price, in stock) in a drawer on mobile; active filters as removable chips; filter state in the URL. Keep the `<noscript>` sort fallback. Exclude price-less (quote-only) products from the default listing.
- **Product page:**
  - On mobile, keep the gallery, name, price, sizes, quantity and buttons above the fold.
  - A compact info box under the buttons: free-delivery threshold (with progress when the cart has items; the component exists), delivery days, COD, returns link (`/refund-policy`). All values from settings.
  - A **sticky add-to-cart bar on mobile** when the main button scrolls out of view.
  - Size buttons show the struck compare-at price when that size is on sale.
  - Reviews block: unchanged when empty (it already shows "Be the first…"). **Do not show other products' reviews on this product.**
  - An Origin block from existing product fields (origin, botanical name), shown only when data exists.

**Acceptance:** full flow at 390 px (home → category → product → size → add → drawer → checkout) with no dead ends, layout jumps or unclear prices.

### Phase 6: Cart drawer, checkout, footer, polish

The checkout was tested in the browser on 9 Dec 2026. It is a single-page guest checkout with COD, bank transfer and JazzCash/Easypaisa, and a collapsible summary on mobile. **Improve it; don't rebuild it.**

1. **Cart drawer:** keep the free-delivery progress bar (it exists); add an "Order on WhatsApp" link that pre-fills the cart (number from `siteConfig.contact`).
2. **Checkout:** **do not change validation or order logic in a UI phase.** Making email optional needs a server and database review (`features/checkout/schema.ts`, `create_order`) and is a separate, owner-approved task. UI only: clearer delivery fee before "Place order"; explain when bank and wallet payments happen.
3. **Confirmation:** update the copy at `content/checkout.ts:144` (`TODO(email)`) **only after the owner confirms** order emails are switched on.
4. **Footer:** columns become accordions on mobile; social icons render from `siteConfig.social` (Instagram and Facebook now set).
5. **Floating WhatsApp button:** optional. It must not cover the sticky add-to-cart bar or the mobile tab bar.
6. **Empty states:** cart, search with no results, 404 (`not-found-content.tsx` exists; extend it).
7. **Polish:** consistent spacing, button styles, radius, focus styles and `prefers-reduced-motion`.

---

## 3. Definition of done (every phase)

- `pnpm check` and `pnpm build` pass.
- Screenshots at 390 px and 1440 px of every changed page in the PR.
- Lighthouse mobile (home and one product page): each score the same or better than before. Report the numbers.
- No text under 14 px, no new console errors, no layout shift from late content.
- A changelog listing what changed, which files, and what the owner must supply.

## 4. Owner inputs (not Codex)

- Free-delivery threshold and fee per city: already editable in **Admin → Settings → Shipping**. Check the values there.
- Data fixes from `docs/phase-0/issues-register.md` (manual "Save 26%" badge, "950" label, "Best value" tags, origins, SKUs, alt text in the image settings).
- Real reviews (they come from delivered orders) or order photos for the fallback strip.
- Lab reports, before any "Lab tested" badge.
- Social profile URLs: Instagram and Facebook done (9 Dec 2026); TikTok if wanted.
- Wordmark decision: "North Nectar" or "NorthNectar".
- Whether to align the design tokens to the brand-guide palette.
