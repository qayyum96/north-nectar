# Phase 0: Catalogue data and compliance (completion checklist)

Prepared 9 December 2026. **Status: documents ready for owner review. Nothing has been applied to the website or database.**

Follows the audit in [../customer-experience-and-competitor-audit.md](../customer-experience-and-competitor-audit.md).

## Documents

| Document                                                                     | What it contains                                                                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [product-fact-sheet.md](product-fact-sheet.md)                               | All 18 live products: verified live values, plus fields for you to confirm. Products not yet live. Cross-catalogue facts. |
| [issues-register.md](issues-register.md)                                     | Every incorrect origin, weight, SKU, price, description, image and claim, with an ID and a proposed correction. |
| [compliance-ephedra-shilajit.md](compliance-ephedra-shilajit.md)             | Ephedra hold and verification checklist; Shilajit evidence and regulatory checklist; Salab Panja addendum.    |
| [assets-and-wholesale-checklist.md](assets-and-wholesale-checklist.md)       | Photos, specifications and documents needed per product; wholesale and export information checklist.          |

## How the information was gathered

- Live product pages, JSON-LD and all 79 product images were downloaded and reviewed on 9 Dec 2026 (18 products).
- Repository: seed catalogue (`packages/data/src/seed/products.ts`), structured data builder (`apps/web/lib/seo/json-ld.ts`), `docs/seo-content-draft.md`.
- **Not seen:** draft products that exist only in the database, stock counts, purchase prices, supplier records. These need an admin login or your input.

## Working rules kept

- [x] No application source code modified
- [x] No database, admin, environment or production change
- [x] No packages installed or removed
- [x] Only new Markdown files under `docs/` (plus a correction of the product count, 19 → 18, in the earlier audit report)
- [x] Verified facts separated from items needing owner confirmation

## Phase 0 completion checklist

### Step 1: Immediate holds (owner action or approval)

- [x] **Ephedra set to Draft** on 9 Dec 2026 through the admin (owner-approved, temporary hold pending regulatory verification). Record `prod-ephedra-somakalpa`, slug `ephedra-somakalpa`, SKU `NN-EPH-REF`. Only the status changed (Active → Draft). Verified: product URL redirects (307) to `/shop/herbal-roots`; absent from sitemap (17 products), shop, Herbal Roots, Google feed and blog rail. **Do not republish without owner approval.** Note: the home hero collage still uses a decorative ephedra plant image (`apps/web/lib/images.ts:132`, empty alt); removing it needs an approved code change.
- [ ] Ephedra removed from search results (Google Search Console removal request)
- [ ] Decide whether Shilajit testing claims stay live while evidence is gathered (compliance B2)

### Step 2: Owner supplies facts (fill in the fact sheet)

- [ ] Cross-catalogue facts: packing location, delivery days, free-delivery threshold, brand spelling, 950 g vs 1 kg, "was" price evidence
- [ ] Per-product "Owner to confirm" fields for all 18 products
- [ ] Origins for figs, cashews, black kishmish, honey (ORIG / FIG / CSH / KIS / HON)
- [ ] Real pack weights for sea buckthorn, figs, both kilaos, salab panja, sada gurr
- [ ] Ingredients and allergens for Meva Gur, White Kilao, Walnut Kilao
- [ ] Decisions on not-live products (Salab Misri, Mulethi, apricots, honey, morels)
- [ ] Admin Products CSV export (to list drafts held only in the database)

### Step 3: Compliance (owner + adviser)

- [ ] Ephedra questions E1–E9 answered, decision gate passed
- [ ] Shilajit evidence S1–S9 collected
- [ ] Shilajit regulatory questions R1–R8 answered
- [ ] Salab Panja P1–P5 answered

### Step 4: Corrections prepared for approval (I prepare, you approve, nothing applied yet)

- [ ] Corrected value for every **High** item in the issues register (allergen MEV-1 first)
- [ ] Corrected SKU codes (SBB-1, GUR-2, SKU-1)
- [ ] Rewritten copy for Shilajit, Sada Gurr and the 5 short descriptions
- [ ] Clean SEO titles (SEO-1, KIL-3, WKL-3) and product names without brand suffix
- [ ] Category moves (Sanghuang out of "Wholesale")
- [ ] Image changes list (remove health claims, wrong weights, old logo)

### Step 5: Apply (only after your written approval)

- [ ] You approve the corrected values, item by item or in one list
- [ ] Changes entered in the admin (by you, or by me with your approval). Each save refreshes the website.
- [ ] Re-crawl of all product pages to confirm: weights, SKUs, origins, titles ≤ 60 characters, Ephedra 404
- [ ] Issues register updated with "fixed" dates

### Step 6: Collected for later phases (no action in Phase 0)

- [ ] Photography brief (assets checklist, Part 1)
- [ ] Wholesale and export answers (assets checklist, Part 2) → input for Phase 2
- [ ] Code items noted for later: `countryOfOrigin` hard-coded to Pakistan (`apps/web/lib/seo/json-ld.ts:276`); retail delivery strip on quote-only products

## Summary of findings by severity

| Severity | Examples                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------- |
| Hold     | Ephedra live; Shilajit testing promises; Salab Panja (CITES)                                                |
| High     | Meva Gur allergen table, Sada Gurr origin and swapped SKUs, Sea Buckthorn weights, 950 g / 1 kg conflicts, copied SKUs, "Save 26%", "was" prices, health-claim images, real-photo gap |
| Medium   | Missing origins, short descriptions, writer commentary in copy, brand suffix in names, wrong categories      |
| Low      | Typos in titles, stray punctuation, badges                                                                  |

Full list with IDs: [issues-register.md](issues-register.md).
