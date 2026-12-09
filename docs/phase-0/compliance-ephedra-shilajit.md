# Phase 0: Compliance checklist for Ephedra and Himalayan Shilajit

Prepared 9 December 2026. Plus a short addendum for **Salab Panja**, which raised a related concern during the review.

> **This is not legal advice.** The laws and bodies named below are those referred to on NorthNectar's own pages or are widely known regulators. Their exact current requirements must be confirmed by a qualified adviser (a regulatory consultant or lawyer familiar with DRAP and narcotics-control rules). Every regulatory point is marked "Adviser to confirm".

---

## Part A: Ephedra (Somakalpa)

### A1. Current state (verified 9 Dec 2026)

| Item                                       | Finding                                                                                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Published?                                 | **Yes.** `https://northnectar.com/products/ephedra-somakalpa` returns 200 and `index, follow`, and it is in `sitemap.xml`.                     |
| Reachable from                             | Herbal Roots category; the product links shown on the blog post "How to make salab misri milk" (a product rail, not the article text); legacy WordPress redirects (`lib/seo/legacy-redirects.ts`)           |
| What the page says                         | Bulk only, for licensed pharmaceutical, herbal and research use; personal-use orders refused; ephedrine described as a controlled chemical    |
| Contradictions                             | Retail strip "Cash on delivery available across Pakistan", "Delivered in 1 to 5 working days"; header "Exporting Ephedra"                     |
| Images                                     | Include a "Certificate of Analysis (sample format)" clipboard, while the text says alkaloid content is not assayed by default                 |
| Structured data                            | `Product` schema (no offer) is sent to search engines                                                                                          |

### A2. Your instruction: "Keep Ephedra unpublished pending regulatory verification"

**Update 9 Dec 2026: Ephedra was set to Draft through the admin with owner approval (status only; nothing else changed). It no longer appears on the public site (verified). The text below describes the state before that change.**

~~Ephedra is not unpublished today: it is live.~~ Under your conditions I made no database change. To take it off the site, either:

- **You do it (about one minute):** Admin → Products → Ephedra (Somakalpa) → Status **Draft** → Save. The admin refreshes the website automatically. The page then returns 404 and leaves the sitemap at the next refresh. Or:
- **Approve me to do it:** reply "approve: set Ephedra to draft". It is a single status change, and nothing else is touched.

After it is unpublished, also do the following (proposals, awaiting approval):

- [ ] Check that Ephedra no longer appears in the product rail on blog posts (drafts are hidden automatically; verify after the change).
- [ ] Request removal of the URL in Google Search Console (Removals), so the cached page disappears quickly.
- [ ] Decide where `legacy-redirects.ts` sends old ephedra URLs. It already falls back to the category when the product is not live, so no code change is required.
- [ ] Keep the product images and text in the admin (draft) so nothing is lost.

### A3. Regulatory verification checklist (adviser to confirm every item)

| #   | Question                                                                                                                                                                          | Owner / adviser answer | Evidence to keep on file |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------------ |
| E1  | Is trading in dried ephedra herb (not extracted ephedrine) permitted for a private company in Pakistan? Under which law (e.g. the Control of Narcotic Substances Act 1997 and its rules)? |                        |                          |
| E2  | Does NorthNectar need a licence or registration (Anti-Narcotics Force / Narcotics Control Division, DRAP, provincial forest department) to **collect, buy, store or sell** ephedra? |                        |                          |
| E3  | Does Gilgit-Baltistan require a **forest-produce permit** for wild collection and transport of ephedra?                                                                         |                        |                          |
| E4  | What buyer documents must NorthNectar check before selling (licence types, end-use declaration)? Must records be kept, and for how long?                                         |                        |                          |
| E5  | Is **export** permitted? What certificates are needed (e.g. export authorisation or no-objection certificate, phytosanitary certificate)? Does the importing country require a pre-export notification? Ephedrine is an internationally controlled precursor. |                        |                          |
| E6  | May ephedra be **advertised publicly** at all (website, Google, social media)? If not, the product must stay off the public site even after licensing.                          |                        |                          |
| E7  | Do Google Ads / Merchant Center or Meta policies restrict ephedra? (They commonly do.) If yes, the page must never be included in ad or product feeds.                           |                        |                          |
| E8  | Which species are actually collected (_E. gerardiana_, _E. intermedia_)? Who identified them?                                                                                    |                        |                          |
| E9  | Does NorthNectar currently hold any ephedra stock? Where is it stored, and under what record?                                                                                    |                        |                          |

### A4. Decision gate

- [ ] **Adviser confirms legal basis** (E1–E5) in writing.
- [ ] **Owner decides** one of:
  1. Discontinue ephedra (recommended unless E1–E6 are all clearly positive).
  2. Supply licensed buyers by private enquiry only, with no public product page, no ads and no feed.
  3. Re-publish with a compliant page. **Only if E6 allows public listing.**
- [ ] Until the gate is passed: product stays **draft**, and no ads, social posts or feed entries mention ephedra.

---

## Part B: Himalayan Shilajit Resin

### B1. Current state (verified 9 Dec 2026)

| Item               | Finding                                                                                                                                                                       |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Published          | Yes; 10g, 50g, 100g, 200g; "Premium" badge; 10g "was Rs 1,500"                                                                                                                 |
| Safety wording     | Good: "food supplement, not a pharmaceutical product", "not intended to diagnose, treat, cure, or prevent any disease", a "Who should avoid" section, dosage given as traditional use only |
| Testing promises   | "No batch is released without laboratory testing for heavy metals and microbial safety" · "A batch-specific lab report is available on request before purchase" · FAQ "Is this shilajit lab-tested? Yes. Every batch…" · images "Batch-Tested", "Lab Report Available" · home card "verified batch by batch" |
| Traceability claim | "Each batch is assigned a reference number for traceability"                                                                                                                   |
| Regulatory text    | Says packaged shilajit is "subject to DRAP requirements" and cites the "Therapeutic Goods (Advertisement) Rules, 2025". **Tells buyers to verify registration** without stating NorthNectar's status. |
| Price comparison   | FAQ compares against "some Daraz listings"                                                                                                                                     |

### B2. Evidence the owner must hold before these claims stay live

| #   | Item                                                                                                       | Have it? | File / reference |
| --- | ---------------------------------------------------------------------------------------------------------- | -------- | ---------------- |
| S1  | Lab report for **each batch currently in stock**: lab name, date, batch code, method                       | Y / N    |                  |
| S2  | Heavy metals tested: lead, arsenic, cadmium, mercury (the page names thallium, so tested for it too?)      | Y / N    |                  |
| S3  | Microbial tests: total plate count, yeast and mould, _E. coli_, _Salmonella_                               | Y / N    |                  |
| S4  | Acceptance limits used (which standard), with a pass result                                                | Y / N    |                  |
| S5  | Batch code physically printed on each jar                                                                  | Y / N    | Photo            |
| S6  | Purification process written down (steps, who does it, where)                                              | Y / N    |                  |
| S7  | Supplier or collector records linking each batch to its source                                             | Y / N    |                  |
| S8  | A sample report that can be published (with permission from the lab)                                       | Y / N    |                  |
| S9  | Proof that Rs 1,500 was the real earlier price for 10g (for the "was" price)                               | Y / N    |                  |

**If S1–S5 are all "Y":** keep the claims, add the lab name and a downloadable sample report, and show "Ask for your batch report on WhatsApp" next to Add to cart. This becomes a strong advantage. Organic Aprico already names PCSIR and Eurofins.
**If any is "N":** remove "no batch is released without…", "Batch-Tested" and "Lab Report Available" (text and images), and the "verified batch by batch" card tagline, until the documents exist.

### B3. Regulatory checklist (adviser to confirm)

| #   | Question                                                                                                                                                                                                          | Answer | Evidence |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------- |
| R1  | Is NorthNectar's shilajit a product that must be **enlisted or registered with DRAP** (e.g. as a health or nutraceutical product), or is it sold as a food? Who decided, on what basis?                          |        |          |
| R2  | If enlistment is required: enlistment number, holder, and the label requirements it carries                                                                                                                       |        |          |
| R3  | If it is a food: does a provincial food authority licence apply to the packing premises in Rawalpindi (Punjab Food Authority)? Licence number?                                                                    |        |          |
| R4  | Does the page's citation ("Therapeutic Goods (Advertisement) Rules, 2025") exist and apply? If it can't be confirmed, **remove the citation**.                                                                   |        |          |
| R5  | Label check: product name, net weight, batch, best-before or manufacture date, storage, packer name and address, warnings (pregnancy, children)                                                                    |        |          |
| R6  | Can "dosage" wording ("rice-grain to pea-sized, once or twice daily") stay on a food listing, or must it be removed?                                                                                              |        |          |
| R7  | Ad platforms: Google and Meta often restrict supplement and shilajit ads. Check before spending on ads.                                                                                                           |        |          |
| R8  | Export (if planned): import rules for each target market (e.g. heavy-metal limits; whether shilajit counts as a "novel food" in the EU or UK).                                                                    |        |          |

### B4. Copy changes to propose once B2 and B3 are answered

- Replace "Buyers should verify the DRAP registration status…" with a plain statement of NorthNectar's own status (from R1–R3).
- Remove the writer commentary ("NorthNectar's product page deliberately avoids disease claims…", "Read This First") and keep the safety facts.
- Decide whether to keep the Daraz comparison FAQ (it is factual in tone, but names a marketplace).

---

## Addendum: Salab Panja (_Dactylorhiza hatagirea_)

Found during the fact-sheet review. This item is in the same risk class.

| #   | Point                                                                                                                                                                                                         | Status            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| P1  | All orchids, including _Dactylorhiza_, are listed in **CITES Appendix II**. Export needs CITES documentation.                                                                                                   | Well established  |
| P2  | _D. hatagirea_ is widely reported as a threatened, over-harvested Himalayan species (it appears on the IUCN Red List).                                                                                         | To verify status  |
| P3  | Does Gilgit-Baltistan law restrict collection or sale of wild orchid tubers? Is a forest permit needed?                                                                                                        | Adviser to confirm |
| P4  | Is NorthNectar's stock wild-collected or cultivated? From whom?                                                                                                                                                | Owner             |
| P5  | Reputational risk for a brand that says "fair to growers" and "sustainable" if the species is endangered                                                                                                       | Owner decision    |

**Recommendation:** no change today (it is not part of your Ephedra hold instruction). Answer P3 and P4 before any promotion or export of salab panja.
