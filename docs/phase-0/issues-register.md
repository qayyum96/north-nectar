# Phase 0: Product issues register

Every problem found on the 18 live product pages on 9 December 2026. Evidence was taken from the live HTML, JSON-LD and product images.
**No correction has been applied.** The "Proposed correction" column is a proposal for your approval.

**Where it gets fixed**

- **Admin** = a product edit in the admin portal (data only, no code).
- **Code** = needs a later, approved code phase.
- **Owner** = needs a fact or document from you first.

Severity: **High** = wrong information a customer relies on (weight, allergen, origin, legal). **Medium** = misleading or unprofessional. **Low** = polish.

## 1. Origins

| ID      | Product          | Live value                                                     | Problem                                                                            | Proposed correction                                                                   | Fix in        | Sev.   |
| ------- | ---------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------- | ------ |
| GUR-1   | Sada Gurr        | Subtitle "jaggery · Gilgit-Baltistan"                          | Charsadda is in Khyber Pakhtunkhwa. The botanical field holds "jaggery".           | Botanical: _Saccharum officinarum_; origin: Charsadda, Khyber Pakhtunkhwa             | Admin         | High   |
| FIG-1   | Dried Figs       | Page: Afghanistan. JSON-LD: Pakistan.                          | Structured data contradicts the page                                               | Make `countryOfOrigin` follow the product's origin                                    | Code (later)  | Medium |
| CSH-2   | Cashews          | No origin shown. JSON-LD: Pakistan.                            | Cashews are not grown commercially in Pakistan (general knowledge; confirm the source) | Add the real country of origin                                                     | Owner → Admin | Medium |
| KIS-1   | Black Kishmish   | No origin shown. JSON-LD: Pakistan.                            | Origin unknown                                                                     | Add the real origin                                                                   | Owner → Admin | Medium |
| HON-1   | Bari Honey       | Subtitle "Ziziphus" only                                       | No region; photos imply the mountains                                              | Add the region and beekeeper or supplier                                              | Owner → Admin | Medium |
| FIG-3   | Figs, Cashews    | "Himalayan Botanicals" pouch, mountain scenery                 | Implies a Himalayan origin for imported goods                                      | Owner decision: separate "Pantry" sub-line or a neutral pack design                   | Owner         | Medium |
| ORIG-1  | All              | "Packed at source" vs "packed in Rawalpindi"                   | Contradictory                                                                      | One confirmed statement used everywhere                                               | Owner → Admin | Medium |

## 2. Weights, sizes and SKUs

| ID     | Product             | Live value                                                                    | Problem                                                                        | Proposed correction                                                       | Fix in        | Sev.   |
| ------ | ------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | ------------- | ------ |
| SBB-1  | Sea Buckthorn       | Labels 250g / 450g / 950 on SKUs `NN-SBB-100 / -250 / -500`                   | SKU codes contradict labels                                                    | Rename SKUs to match the real weights (after SBB-2)                       | Owner → Admin | High   |
| SBB-2  | Sea Buckthorn       | Size label "950"                                                              | No unit                                                                        | "950g" (if confirmed)                                                     | Admin         | High   |
| SBB-3  | Sea Buckthorn       | Photos 1, 2, 4, 5 show a 200 g pouch                                          | No 200 g size is sold                                                          | Reshoot or relabel the images                                             | Owner         | High   |
| FIG-2  | Figs                | 950g on SKU `…-1KG`; photo shows 1 kg                                         | Weight conflict                                                                | Confirm the fill weight; align label, SKU and image                       | Owner → Admin | High   |
| KIL-1  | Walnut Kilao        | 950g on SKU `NN-KIL-1KG`; photos show 1 kg                                    | Weight conflict                                                                | As FIG-2                                                                  | Owner → Admin | High   |
| WKL-2  | White Kilao         | 950g; photos show 1 kg                                                        | Weight conflict                                                                | As FIG-2                                                                  | Owner → Admin | High   |
| GUR-2  | Sada Gurr           | `NN-GUR-1K` = 500g; `NN-GUR-500` = 1kg                                        | SKUs swapped                                                                   | Swap the SKU codes                                                        | Admin         | High   |
| GUR-3  | Sada Gurr           | Details table and photos list 250g; not sold                                  | Offer mismatch                                                                 | Remove 250 g from the text and image, or add the size                     | Owner → Admin | Medium |
| PNJ-1  | Salab Panja         | Sold 200g; photo shows 250 g                                                  | Weight conflict                                                                | Align                                                                     | Owner → Admin | Medium |
| WAL-1  | Walnut Kernels      | Slug and title "White & Jumbo"; only Jumbo sold                               | Offer mismatch                                                                 | Add the White grade or rename (keep the URL with a redirect)              | Owner → Admin | Medium |
| SKU-1  | White Kilao, Kaghazi, Chilgoza | `NN-KIL-*-COPY`, `NN-WAL-JB-*-COPY`, `NN-ALM-AM-*-COPY`            | SKUs copied from other products (Chilgoza uses **almond** SKUs). This risks stock and report confusion and Google feed errors. | New SKUs: `NN-WKL-…`, `NN-WAL-SH-…`, `NN-CHG-…`                           | Admin         | High   |
| SGH-4  | Sanghuang           | Variant ID `var-sanghuang-100g` is shown as 1 kg                              | Internal ID is misleading (staff only)                                         | Leave the ID; fix the SKU naming                                          | Admin         | Low    |

## 3. Prices and discounts

| ID     | Product                                 | Live value                                    | Problem                                                                                                     | Proposed correction                                                                | Fix in        | Sev.   |
| ------ | --------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------- | ------ |
| SGH-2  | Sanghuang                               | "Save 26%" badge; 500g 14,499 was 15,000      | Badge doesn't match the visible saving (3.3%)                                                               | Show the real saving, or remove the "was" price                                    | Owner → Admin | High   |
| PRICE-1 | Shilajit 10g, Sada Gurr 1kg, Meva Gur 1kg, Sanghuang | Struck-through "was" prices         | A "was" price must be a price really charged before, or it can mislead customers (legal risk)               | Keep only with evidence (date range); otherwise remove                             | Owner → Admin | High   |
| SGH-5  | Sanghuang                               | 1 kg Rs 2,800/100g vs 500g Rs 2,900/100g     | Almost no volume benefit, and no trial size for retail buyers                                               | Owner pricing decision                                                             | Owner         | Low    |
| BADGE-1 | Sea Buckthorn, Kaghazi, Sada Gurr       | "Best seller"                                 | Must reflect sales                                                                                          | Keep only if supported by admin sales reports                                      | Owner → Admin | Medium |

## 4. Descriptions, names and copy

| ID     | Product                  | Problem                                                                                                       | Proposed correction                                     | Fix in        | Sev.   |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------- | ------ |
| MEV-1  | Meva Gur                 | Second details table says "100% sugarcane juice" and "botanical: jaggery". **Hides nut allergens.**           | Ingredients incl. almonds, walnuts, pistachios, raisins; allergen line "Contains tree nuts" | Admin | **High** |
| KAG-1  | Kaghazi Walnuts          | Details table says "100% walnut kernels" for an in-shell product                                              | "100% walnuts in shell"                                  | Admin         | High   |
| OIL-1, CHG-1, CSH-1 | Seed Oil, Chilgoza, Cashews | Brand suffix inside the product name (H1, cards, JSON-LD, cart)                                    | Plain product names                                      | Admin         | Medium |
| OIL-2, CHG-3, CSH-3 | Seed Oil (47 chars), Chilgoza (42), Cashews (26) | Almost no description, no details table                                          | Full description and details from the fact sheet         | Owner → Admin | Medium |
| SGH-6, PNJ-4 | Sanghuang (179), Salab Panja (185) | Very short description, no details table                                                           | As above                                                 | Owner → Admin | Medium |
| SHJ-3, GUR-5 | Shilajit, Sada Gurr | Visible commentary meant for the writer: "NorthNectar's product page deliberately avoids…", "What this page does not claim…", "Read this first" | Rewrite as normal customer copy (keep the safety content) | Admin | Medium |
| FIG-4, EPH-3, WAL-3, KAG-3, PNJ-5, MEV-2 | Figs (5), Ephedra (6), others (1 each) | Stray space before punctuation left from removed citations ("per 100g) .")             | Clean the text                                           | Admin         | Low    |
| KIL-3  | Walnut Kilao             | SEO title "…Pakistan\|NorthNectar"                                                                            | Fix spacing; drop the brand suffix (template adds it)   | Admin         | Low    |
| WKL-3  | White Kilao              | SEO title "White Kilao ( Walnut Sweet)"                                                                       | "White Kilao (Creamy Walnut Sweet)"                      | Admin         | Low    |
| SEO-1  | 20 categories and products | Stored SEO titles end in "\| NorthNectar" and the template adds "\| North Nectar"                           | Remove the suffix from stored titles                     | Admin         | Medium |
| KIL-2, WKL-4 | Both Kilaos          | Category "Himalayan Traditional Fruits" for confections                                                       | Category "Traditional sweets" (Phase 5 IA)               | Owner → Admin | Low    |
| SGH-1  | Sanghuang                | Category "Wholesale"                                                                                          | Move to Superfoods / Teas and Herbs                       | Admin         | Medium |
| GUR-6  | Sada Gurr, Meva Gur      | Category "Dry Fruits"                                                                                         | "Honey and pantry" (Phase 5 IA)                           | Owner → Admin | Low    |
| TEA-2  | Wild Thyme Tea           | Two names ("Hunza Wild Thyme Tea" / pouch "Hunza Herbal Tea")                                                | Choose one                                                | Owner         | Low    |
| BLOG-1 | Blog: Salab Misri milk   | Links to `/products/salab-misri`, which is not live (redirects to Herbal Roots)                              | Publish Salab Misri, or relink                            | Owner → Admin | Medium |

## 5. Images

| ID     | Product                 | Problem                                                                                                                                                       | Proposed correction                                     | Sev.   |
| ------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------ |
| IMG-1  | All 18                  | Almost all images appear to be digitally generated or composited pack renders, not photographs of the real product (assessment from visual review; confirm). | At least one real photo of the actual product and pack per product | High |
| SGH-3  | Sanghuang               | One 600×600 image with the **old logo**, "medicinal mushroom", "export quality", "nutraceuticals"                                                             | New image set; no "medicinal" wording                    | High   |
| WAL-2  | Walnut Kernels          | Photo 5 icon "Supports heart health"                                                                                                                          | Remove the icon (health claim)                           | High   |
| SBB-3  | Sea Buckthorn           | 200 g pouch on 4 of 5 images                                                                                                                                  | See section 2                                            | High   |
| SBB-6  | Sea Buckthorn           | "Best Seller" gold seal printed inside photo 1                                                                                                                | Remove from the image (the site has its own badge)       | Low    |
| PNJ-2  | Salab Panja             | Photo 5 is a 256×256 copy of photo 1; photo 3 is small                                                                                                        | Replace                                                  | Medium |
| CHG-2  | Chilgoza                | Photo 1 is a 1280×720 close-up in a different style (source unknown); photo 4 has the phone number printed on it                                              | Confirm the rights to photo 1; remove the phone number from the image | Medium |
| EPH-2  | Ephedra                 | "Certificate of Analysis (sample format)" image, while the page says alkaloids are not assayed                                                               | Removed with the product hold                            | High   |
| SHJ-4  | Shilajit                | "Batch-Tested", "Lab Report Available" printed on photos                                                                                                       | Keep only if SHJ-1 documents exist                       | High   |
| GUR-7  | Sada Gurr               | Photos: "No chemical clarifiers", "No bleaching agents", "100% sugarcane juice"                                                                                | Keep only with supplier confirmation (GUR-4)             | Medium |
| KAG-2  | Kaghazi Walnuts         | Size measurements in cm on photo 4                                                                                                                            | Keep only if measured                                    | Low    |
| WKL-1  | White Kilao             | Photo tells customers to refrigerate at 2–8 °C                                                                                                                 | Owner food-safety decision (see the fact sheet)          | High   |

## 6. Unsupported or sensitive claims

The health wording is mostly careful (most pages say "not intended to diagnose, treat, cure or prevent any disease"). These claims still need evidence or removal:

| ID     | Claim                                                                     | Where                                     | Evidence needed                                     |
| ------ | ------------------------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------- |
| SHJ-1  | Every batch lab-tested for heavy metals and microbes; report on request    | Shilajit page, images, home card "verified batch by batch" | Lab reports per batch with lab name, date, batch code |
| SBB-5  | "Research on berries from Pakistan has reported vitamin C concentrations…" | Sea Buckthorn                             | The study reference                                 |
| GUR-4  | "Chemical-free", no clarifiers or bleaching                               | Sada Gurr, Meva Gur                       | Supplier statement of the process                   |
| CLM-1  | "100% natural · 0 additives" (home), "Nothing added"                      | Sitewide; also on products with chocolate and cream (White Kilao) | Product-level confirmation; drop from confections |
| CLM-2  | "Wild-harvested", "hand-picked", "sun-dried"                              | Several products                          | Per product: yes or no                              |
| CLM-3  | "Honest labels: origin, batch and storage on every pack"                  | About                                     | A photo of a real label showing these fields         |
| CLM-4  | "We buy directly from families and pay fairly"                            | About                                     | Owner confirmation (no proof published; fine as a statement if true) |
| SGH-7  | "Wild Himalayan medicinal mushroom", "nutraceuticals"                     | Sanghuang image                           | Remove                                              |
| WAL-2  | "Supports heart health"                                                   | Walnut Kernels image                      | Remove                                              |
