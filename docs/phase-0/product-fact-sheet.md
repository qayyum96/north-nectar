# Phase 0: Product fact sheet

Prepared 9 December 2026 from the live website (`https://northnectar.com`), its structured data and the repository. **Nothing has been changed on the website or in the database.**

## How to use this sheet

Each product has two parts:

- **Verified (live):** exactly what the website shows today, read from the product page, its JSON-LD and its images. "Verified" means _this is what is published_. It does not mean the information is true.
- **Owner to confirm:** blank or proposed values. Please fill in, correct or tick each line. A proposed value is a suggestion, never a fact.

Status key: ✅ looks correct · ⚠️ needs correction · ❓ unknown, owner must supply · 🛑 compliance hold.

Issue IDs (for example `SBB-1`) link to [issues-register.md](issues-register.md).

## Catalogue summary (verified live)

18 products are published. There are 9 shop categories plus "Wholesale".

| #   | Product (live name)                    | Slug                                        | Category (live)              | Sizes and prices (Rs)                                     | Stock (live)                  | Status |
| --- | -------------------------------------- | ------------------------------------------- | ---------------------------- | --------------------------------------------------------- | ----------------------------- | ------ |
| 1   | Dried Sea Buckthorn Berries            | `dried-sea-buckthorn-berries`               | Superfoods                   | 250g 649 · 450g 1,349 · "950" 2,999                       | In stock                      | ⚠️     |
| 2   | Hunza Wild Thyme Tea (Tumuro)          | `hunza-wild-thyme-tea`                      | Herbal Tea                   | 50g 650 · 100g 1,150 · 200g 2,100                         | In stock                      | ✅/❓  |
| 3   | Jumbo Dried Figs (Anjeer)              | `jumbo-premium-dried-figs-anjeer`           | Dry Fruits                   | 250g 999 · 500g 1,899 · 950g 3,699                        | In stock                      | ⚠️     |
| 4   | Wild Sanghuang Mushroom                | `wild-sanghuang-mushroom`                   | **Wholesale**                | 500g 14,499 (was 15,000) · 1 kg 28,000                    | In stock                      | ⚠️     |
| 5   | Walnut Kilao (Hunza Chocolate)         | `walnut-kilao-hunza-chocolate`              | Himalayan Traditional Fruits | 250g 999 · 500g 1,799 · 950g 3,299                        | In stock                      | ⚠️     |
| 6   | Jumbo Walnut Kernels (Akhrot Giri)     | `white-jumbo-walnut-kernels-akhrot-giri`    | Dry Fruits                   | 250g 799 · 500g 1,499 · 1kg 2,799                         | In stock                      | ⚠️     |
| 7   | White Kilao (Creamy Walnut Sweet)      | `white-kilao-creamy-walnut-sweet`           | Himalayan Traditional Fruits | 250g 649 · 500g 1,199 · 950g 2,199                        | In stock                      | ⚠️     |
| 8   | Himalayan Shilajit Resin               | `himalayan-shilajit-resin`                  | Shilajit                     | 10g 1,199 (was 1,500) · 50g 4,999 · 100g 8,999 · 200g 15,999 | In stock                   | 🛑     |
| 9   | Kaghazi Walnuts in Shell (Akhrot)      | `kaghazi-jumbo-walnuts-in-shell`            | Dry Fruits                   | 250g 449 · 500g 699 · 1kg 1,099                           | In stock                      | ⚠️     |
| 10  | Himalayan Sea Buckthorn Seed Oil       | `himalayan-sea-buckthorn-seed-oil`          | Natural Oils                 | 30ml 2,750 · 50ml 4,250 · 100ml 7,950                     | In stock                      | ❓     |
| 11  | Roasted Waziristan Chilgoza            | `roasted-waziristan-chilgoza`               | Dry Fruits                   | 200g 1,499 · 450g 3,375 · 950g 7,125                      | 950g: limited                 | ⚠️     |
| 12  | Charsadda Sada Gurr (Jaggery)          | `charsadda-sada-gurr-chemical-free-jaggery` | Dry Fruits                   | 500g 299 · 1kg 449 (was 599)                              | In stock                      | ⚠️     |
| 13  | Charsadda Meva Gur (Dry Fruit Jaggery) | `charsadda-dry-fruit-special-gur`           | Dry Fruits                   | 250g 350 · 500g 549 · 1kg 999 (was 1,450)                 | In stock                      | ⚠️     |
| 14  | Salab Panja (Orchid Tubers)            | `salab-panja`                               | Herbal Roots                 | 50g 3,249 · 100g 6,099 · 200g 11,999 · 450g 26,999        | In stock                      | 🛑     |
| 15  | Bari Honey (Beri / Sidr Honey)         | `bari-beri-sidr-honey`                      | Pure Honey                   | 250g 1,125 · 500g 2,250 · 950g 4,275                      | 950g: limited                 | ❓     |
| 16  | Cashews (Kaju)                         | `cashews-kaju`                              | Dry Fruits                   | 200g 799 · 450g 1,799 · 950g 3,799                        | In stock                      | ⚠️     |
| 17  | Black Kishmish (Black Raisins)         | `black-kishmish-black-raisins`              | Dry Fruits                   | 450g 750 · 950g 1,450 · 5kg 6,500                         | 5kg: limited                  | ❓     |
| 18  | Ephedra (Somakalpa), Bulk              | `ephedra-somakalpa`                         | Herbal Roots                 | No price ("Request a quote")                              | n/a                           | 🛑     |

**Prices and stock** are as shown on 9 Dec 2026 and may change in the admin at any time. The prices themselves were not judged right or wrong. Only internal inconsistencies are flagged.

**All 18 product pages show "No reviews yet".**

**Structured data:** every product reports `countryOfOrigin: Pakistan`. This is hard-coded in `apps/web/lib/seo/json-ld.ts:276`, so it is wrong for imported goods (figs, cashews, possibly raisins). Fixing it needs a code change in a later phase; it is recorded here for completeness.

---

## Product details

### 1. Dried Sea Buckthorn Berries

| Field                        | Verified (live)                                                                                                    | Owner to confirm                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Botanical name               | _Hippophae rhamnoides_                                                                                             | ✅ / correct to: \_\_\_                                              |
| Origin shown                 | Gilgit-Baltistan                                                                                                   | Exact valley (About says Ghanche/Khaplu): \_\_\_                   |
| Sizes (label → SKU)          | "250g" → `NN-SBB-100` · "450g" → `NN-SBB-250` · "950" → `NN-SBB-500`                                              | **Real pack weights sold: \_\_\_ / \_\_\_ / \_\_\_** (SBB-1, SBB-2) |
| Pack in photos               | Photos 1, 2, 4, 5 show a **200 g** pouch. Photo 3 shows 250 g / 450 g / 950 g.                                     | Which pouch is shipped? (SBB-3)                                     |
| Ingredients                  | 100% dried sea buckthorn berries. No added sugar.                                                                  | ✅ / ❓ Is any sugar, oil or sulphur used? \_\_\_                     |
| Claims                       | Wild-harvested · sun-dried · hand-sorted · "packed at source" · "naturally rich in vitamin C" (image) · research on vitamin C cited | Packed where: at source or in Rawalpindi? (SBB-4). Source of the vitamin C research: \_\_\_ (SBB-5) |
| Badge                        | "Best seller"                                                                                                      | Supported by sales data? Y / N                                     |
| Images                       | 5 (R2), 1254–1536 px                                                                                               | Real photo needed (see assets list)                                 |
| Shelf life / harvest season  | Not shown                                                                                                          | \_\_\_ / \_\_\_                                                       |

### 2. Hunza Wild Thyme Tea (Tumuro)

| Field          | Verified (live)                                                                    | Owner to confirm                                                                                |
| -------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Botanical name | _Thymus linearis_                                                                  | ✅ / \_\_\_                                                                                      |
| Origin         | Hunza, Gilgit-Baltistan                                                            | ✅ / \_\_\_                                                                                      |
| Sizes          | 50g `NN-TEA-WT-050` · 100g `-100` · 200g `-200`. These match the photos.          | ✅                                                                                               |
| Ingredients    | 100% wild thyme. No flavourings, colours or additives.                             | ✅ / \_\_\_                                                                                      |
| Claims         | Naturally caffeine-free · wild-picked · "packed at source in northern Pakistan"    | Packed where? (TEA-1)                                                                           |
| Name           | Live: "Hunza Wild Thyme Tea (Tumuro)". Pouch: "Hunza Herbal Tea · Wild Thyme (Tumuro)". | Choose one name.                                                                           |
| Badge          | "New"                                                                              | Remove after \_\_\_ (date)                                                                       |
| Shelf life     | Not shown                                                                          | \_\_\_                                                                                           |

### 3. Jumbo Dried Figs (Anjeer)

| Field          | Verified (live)                                                                                                        | Owner to confirm                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Origin         | "Afghanistan (Packed in Pakistan)"; details table: "Imported (primarily Afghanistan)". JSON-LD: Pakistan.             | Country of origin: \_\_\_ (FIG-1)                 |
| Sizes          | 250g · 500g · **950g** (SKU `NN-FIG-JUM-1KG`). Photo 3 shows **1 kg**.                                                 | 950 g or 1 kg? (FIG-2)                            |
| Ingredients    | 100% dried figs. No added sugar or preservatives.                                                                      | ✅ / Is sulphur used? \_\_\_                       |
| Packaging      | Pouch printed "Himalayan Botanicals" with a mountain backdrop                                                          | Acceptable for an imported product? (FIG-3)       |
| Copy           | 5 stray spaces before punctuation (e.g. "per 100g) .")                                                                 | Will be cleaned (FIG-4)                           |

### 4. Wild Sanghuang Mushroom

| Field          | Verified (live)                                                                                                                                | Owner to confirm                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Botanical name | _Phellinus linteus_                                                                                                                            | Confirmed by whom? Species ID is hard for this genus. \_\_\_        |
| Origin         | Gilgit-Baltistan                                                                                                                               | Valley / host tree: \_\_\_                                          |
| Category       | **Wholesale** (a retail product in a B2B category)                                                                                             | Correct category: \_\_\_ (SGH-1)                                    |
| Sizes          | 1 kg Rs 28,000 (SKU `NN-SGH-100`) · 500g Rs 14,499, was 15,000 (`NN-SGH-101`)                                                                  | Smaller retail size (e.g. 50 g)? \_\_\_                             |
| Badge          | "Save 26%" while the visible saving is 3.3%. The badge probably uses a hidden "was" price on the 1 kg size (inference, not verified).            | Real "was" prices, with evidence they were charged: \_\_\_ (SGH-2) |
| Images         | **1 image**, 600×600, old "NORTH NECTAR" logo, text "Wild Himalayan **medicinal** mushroom", "Export quality", "Ideal for … nutraceuticals" | New images required (SGH-3)                                         |
| Description    | 179 characters, no details table                                                                                                               | Form (slices / pieces), moisture, shelf life: \_\_\_                |

### 5. Walnut Kilao (Hunza Chocolate)

| Field            | Verified (live)                                                                       | Owner to confirm                                       |
| ---------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Ingredients      | Walnuts, grape juice, mulberry pulp, wheat flour                                      | ✅ / \_\_\_. Allergens: tree nuts, **gluten**           |
| Origin / maker   | "Hand-made in the valleys of Gilgit-Baltistan" (image); Hunza (subtitle)              | Who makes it, and where? \_\_\_                        |
| Sizes            | 250g · 500g · **950g** (SKU `NN-KIL-1KG`). Photos show **1 kg**.                      | 950 g or 1 kg? (KIL-1)                                  |
| Category         | "Himalayan Traditional Fruits"                                                        | Kilao is a confection. Proposed: "Traditional sweets" (KIL-2) |
| SEO title        | "…Buy in Pakistan\|NorthNectar" (missing spaces)                                      | Will be fixed (KIL-3)                                   |
| Shelf life       | Not shown                                                                             | \_\_\_                                                   |

### 6. Jumbo Walnut Kernels (Akhrot Giri)

| Field          | Verified (live)                                                                                                                                         | Owner to confirm                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Name           | H1: "Jumbo Walnut Kernels". Slug and SEO title: "**White & Jumbo**". Photo 3: "White vs Jumbo, two grades to choose from". Only one grade is sold.         | Is the White grade sold? (WAL-1)                         |
| Sizes          | 250g · 500g · 1kg. These match the photos.                                                                                                              | ✅                                                        |
| Origin         | Gilgit-Baltistan; "hand-cracked in Gilgit-Baltistan" (image)                                                                                            | ✅ / \_\_\_                                               |
| Claims         | Photo 5 icon "**Supports heart health**". This is a health claim.                                                                                       | Remove (WAL-2)                                           |
| Ingredients    | 100% walnut kernels. No oil, salt or preservatives.                                                                                                     | ✅                                                        |

### 7. White Kilao (Creamy Walnut Sweet)

| Field         | Verified (live)                                                                                           | Owner to confirm                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Ingredients   | White chocolate, fresh cream (malai), roasted walnuts                                                     | Full ingredients of the white chocolate: \_\_\_. Allergens: **milk**, tree nuts, possibly soy |
| Storage       | Photo: "Refrigerate (2–8 °C) for best texture"                                                            | **Is it safe to ship unrefrigerated for 1–5 days?** (WKL-1)       |
| Origin        | "Hunza, Gilgit-Baltistan" (subtitle)                                                                      | Who makes it, and where? \_\_\_                                   |
| Sizes         | 250g · 500g · **950g**. Photos show **1 kg**. SKUs are copies of Walnut Kilao: `NN-KIL-250-COPY` etc.    | Weight; new SKUs (WKL-2, SKU-1)                                   |
| SEO title     | "White Kilao ( Walnut Sweet)"                                                                             | Will be fixed (WKL-3)                                             |
| Category      | "Himalayan Traditional Fruits"                                                                            | Proposed: "Traditional sweets"                                    |

### 8. Himalayan Shilajit Resin 🛑

See [compliance-ephedra-shilajit.md](compliance-ephedra-shilajit.md) for the full checklist.

| Field         | Verified (live)                                                                                                                                                    | Owner to confirm                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Ingredients   | "Purified Himalayan shilajit resin (Asphaltum punjabinum complex)"                                                                                                 | ✅ / \_\_\_                                     |
| Origin        | Gilgit-Baltistan (no valley)                                                                                                                                       | Valley / collection area: \_\_\_               |
| Sizes         | 10g (was 1,500) · 50g · 100g · 200g. These match the photos.                                                                                                       | ✅                                              |
| Claims        | "No batch is released without laboratory testing for heavy metals and microbial safety" · "Batch-specific lab report available on request" · photos: "Batch-Tested", "Lab Report Available" | **Documents required** (SHJ-1)  |
| Regulatory    | Tells buyers to verify DRAP status; does not state NorthNectar's status                                                                                            | DRAP status: \_\_\_ (SHJ-2)                     |
| Copy          | 3 passages of page commentary ("NorthNectar's product page deliberately avoids…", "Read this first")                                                              | Rewrite (SHJ-3)                                 |
| Comparisons   | "Why is it more expensive than some Daraz listings?" FAQ                                                                                                           | Keep / remove: \_\_\_                           |

### 9. Kaghazi Walnuts in Shell (Akhrot)

| Field          | Verified (live)                                                                                                          | Owner to confirm                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| Details table  | Main ingredients: "100% walnuts in shell". Second table: "**100% walnut kernels**" (copied from the kernels product).   | Will be fixed (KAG-1)                          |
| SKUs           | `NN-WAL-JB-250-COPY` etc. (copies of the kernel SKUs)                                                                    | New SKUs (SKU-1)                               |
| Origin         | Photos: "From the high valleys of Hunza, Nagar & Skardu"                                                                 | ✅ / \_\_\_                                     |
| Claims         | Photo 4 gives shell sizes: Standard ≈3.0–3.5 cm, Jumbo ≈4.0–4.5 cm                                                       | Measured? Y / N (KAG-2)                        |
| Badges         | "Premium" and "Best seller" together                                                                                     | Best seller supported by data? Y / N           |

### 10. Himalayan Sea Buckthorn Seed Oil

| Field            | Verified (live)                                                                 | Owner to confirm                                                                          |
| ---------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Name             | H1 and JSON-LD: "Himalayan Sea Buckthorn Seed Oil \| NorthNectar®"               | Remove the suffix (OIL-1)                                                                 |
| Description      | **47 characters**, no details table                                                                             | Full description required                                                    |
| Unknown          | —                                                                               | Seed or fruit/pulp oil? Cold-pressed? Who presses it? Food use, skin use or both? Carrier oil added? Shelf life? Bottle material? |
| Sizes            | 30 ml 2,750 · 50 ml 4,250 · 100 ml 7,950. These match the photos.              | ✅                                                                                         |

### 11. Roasted Waziristan Chilgoza

| Field         | Verified (live)                                                                                       | Owner to confirm                               |
| ------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Name          | "Roasted Waziristan Chilgoza – Premium Pine Nuts \| NorthNectar®" (H1, cards, JSON-LD)               | Proposed: "Roasted Chilgoza (Pine Nuts), Waziristan" (CHG-1) |
| Botanical     | _Pinus gerardiana_ · Waziristan                                                                       | ✅ / \_\_\_                                     |
| SKUs          | `NN-ALM-AM-200-COPY` etc. (**almond** SKUs copied)                                                    | New SKUs (SKU-1)                               |
| Description   | **42 characters**                                                                                     | Full description: harvest season, roast method, salted? |
| Images        | Photo 1 is a 1280×720 close-up in a different style; photo 4 has the phone number printed on it       | Source/licence of photo 1: \_\_\_ (CHG-2)      |

### 12. Charsadda Sada Gurr (Jaggery)

| Field           | Verified (live)                                                                                                         | Owner to confirm                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Origin shown    | Subtitle "**jaggery · Gilgit-Baltistan**". Photos: Charsadda, Khyber Pakhtunkhwa.                                        | Proposed subtitle: "Saccharum officinarum · Charsadda, Khyber Pakhtunkhwa" (GUR-1) |
| SKUs            | **Swapped:** `NN-GUR-1K` = 500g Rs 299; `NN-GUR-500` = 1kg Rs 449                                                       | Will be corrected (GUR-2)                                                 |
| Sizes           | Sold: 500g, 1kg. Details table and photos: **250g**, 500g, 1kg.                                                         | Is 250 g sold? (GUR-3)                                                    |
| "Was" price     | 1kg: was 599                                                                                                            | Evidence it was charged: \_\_\_                                           |
| Claims          | "Chemical-free" (slug and title) · "No chemical clarifiers" · "No bleaching agents" · "100% sugarcane juice"            | Supplier name and written confirmation: \_\_\_ (GUR-4)                    |
| Copy            | Visible commentary "What this page does not claim…", "This page does not claim that jaggery cures anaemia"              | Rewrite (GUR-5)                                                           |
| Category        | Dry Fruits                                                                                                              | Proposed: "Honey and pantry"                                              |

### 13. Charsadda Meva Gur (Dry Fruit Jaggery)

| Field          | Verified (live)                                                                                                                                      | Owner to confirm                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Ingredients    | Main: "Charsadda sugarcane gur, almonds, walnuts, pistachios, raisins". **Second details table: "100% sugarcane juice", botanical "jaggery"** (copied from Sada Gurr) | **Allergen error, fix first (MEV-1)** |
| Origin         | _Saccharum officinarum_ · Charsadda, KP                                                                                                              | ✅                                              |
| Sizes          | 250g · 500g · 1kg (was 1,450). These match the photos.                                                                                               | Evidence for the "was" price: \_\_\_            |
| Nut share      | Not stated                                                                                                                                           | % dry fruit by weight: \_\_\_                   |

### 14. Salab Panja (Orchid Tubers) 🛑

| Field          | Verified (live)                                                                                         | Owner to confirm                                         |
| -------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Botanical      | _Dactylorhiza hatagirea_ · Gilgit-Baltistan                                                             | Confirmed species: \_\_\_                                |
| Sizes          | 50g · 100g · **200g** · 450g. Photo 2 shows 50 / 100 / **250** / 450 g.                                  | (PNJ-1)                                                  |
| Images         | Photo 5 is a 256×256 low-resolution copy of photo 1; photo 3 is small                                   | Replace (PNJ-2)                                          |
| Description    | 185 characters, no details table                                                                        | Full description                                         |
| Compliance     | All orchids are listed in CITES Appendix II. This species is reported as threatened (to be verified).  | See compliance checklist (PNJ-3)                         |

### 15. Bari Honey (Beri / Sidr Honey)

| Field         | Verified (live)                                                              | Owner to confirm                                                                |
| ------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Origin        | Subtitle shows only "_Ziziphus_". **No region stated.** Photos: mountain backdrop. | Region / beekeeper: \_\_\_ (HON-1)                                         |
| Sizes         | 250g · 500g · 950g. Photo 4 label sizes are unreadable at web size.          | Confirm the jars match                                                          |
| Unknown       | —                                                                            | Raw or heated? Filtered? Any adulteration or purity test (e.g. sugar syrup)? Harvest season? |
| Description   | 2,143 characters (long)                                                      | Review for claims                                                               |

### 16. Cashews (Kaju)

| Field          | Verified (live)                                                     | Owner to confirm                                        |
| -------------- | ------------------------------------------------------------------- | ------------------------------------------------------ |
| Name           | "Cashews (Kaju) – NorthNectar®" (H1, cards, JSON-LD)                 | Proposed: "Cashews (Kaju)" (CSH-1)                      |
| Origin         | **Not stated.** JSON-LD says Pakistan.                              | Country of origin, grade (e.g. W320): \_\_\_ (CSH-2)    |
| Description    | **26 characters**, no details table                                 | Full description                                        |
| Packaging      | Pouch printed "Himalayan Botanicals"                                | Acceptable for an imported nut? (see FIG-3)             |

### 17. Black Kishmish (Black Raisins)

| Field         | Verified (live)                                                   | Owner to confirm                          |
| ------------- | ----------------------------------------------------------------- | ---------------------------------------- |
| Origin        | **Not stated.** JSON-LD says Pakistan.                            | Country / region: \_\_\_ (KIS-1)         |
| Ingredients   | Dried black grapes                                                | Any oil coating or sulphur? \_\_\_       |
| Sizes         | 450g · 950g · 5kg (limited). These match the photos.              | ✅                                        |

### 18. Ephedra (Somakalpa), Bulk 🛑

**Currently published and indexable** in the sitemap. See [compliance-ephedra-shilajit.md](compliance-ephedra-shilajit.md).

| Field        | Verified (live)                                                                                                                                       | Owner to confirm                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Offer        | No price; "Request a quote"; "Bulk only" badge                                                                                                        | —                                  |
| Conflicts    | Retail strip shows "Cash on delivery available across Pakistan" and "Delivered in 1 to 5 working days"                                                | —                                  |
| Images       | 5, including "Wholesale Enquiry", "Certificate of Analysis (sample format)", "Regulated botanical, licensed buyers only"                                | —                                  |
| Copy         | 6 stray spaces before punctuation ("Rules, 2001 .", "DRAP .")                                                                                          | —                                  |
| Species      | Subtitle: _Ephedra intermedia / spp._; body: _E. gerardiana_                                                                                           | \_\_\_                              |

---

## Products not on the live site

The database may contain drafts that this audit cannot see without an admin login. **Please export Products (CSV) from the admin** so that this list can be completed.

| Product                           | Where it appears                                                                                                                       | Status                                                                                       |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Salab Misri                       | Seed catalogue (draft). **The blog post "How to make salab misri milk" links to `/products/salab-misri`, which redirects (307) to Herbal Roots.** | Publish or change the blog link (BLOG-1)                                               |
| Mulethi Roots (Licorice)          | Seed catalogue (draft); old site images                                                                                                | Owner: sell? Y / N                                                                           |
| White Apricot (Safed)             | Seed catalogue (draft); old site images                                                                                                | Owner: sell? Y / N                                                                           |
| Dried Apricots (Sukhi Khubani)    | Seed catalogue (draft)                                                                                                                 | Owner: sell? Y / N                                                                           |
| Walnut Kernels (seed version)     | Seed catalogue (draft); probably replaced by #6                                                                                        | Owner: delete or merge?                                                                      |
| Natural honey (Hunza / GB)        | `docs/seo-content-draft.md` ("not in the portal yet")                                                                                  | Owner: source, sizes?                                                                        |
| Morel mushrooms (guchi)           | In your business brief. **Not found anywhere** in the repo or on the site (`/products/morel-mushrooms` returns 404).                    | Owner: planned? Y / N                                                                        |

## Cross-catalogue facts the owner must confirm once

| Fact                    | Inconsistency found                                                                                                    | Owner answer |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------ |
| Where orders are packed | "At our store in Rawalpindi" (Home, About) vs "packed at source" (Sea Buckthorn, Tea pages) vs "District Ghanche unit" (draft doc) | \_\_\_   |
| Delivery time           | "1 to 5 working days" (product pages) vs "3 to 5 working days" (Contact FAQ)                                           | \_\_\_       |
| Free delivery threshold | Not shown as a number anywhere until a city is chosen; the draft doc says Rs 10,000                                     | \_\_\_       |
| Brand spelling          | "North Nectar" (logo, site name) / "NorthNectar" / "NorthNectar®"                                                      | \_\_\_       |
| "950g" packs            | 950 g is used on 7 products, 3 of them with "1KG" SKUs and 1 kg on the photos                                           | Is 950 g the real fill weight? \_\_\_ |
| "Was" prices            | Shilajit 10g, Sada Gurr 1kg, Meva Gur 1kg, Sanghuang 500g (and probably 1kg)                                            | Were these prices actually charged, and when? \_\_\_ |
