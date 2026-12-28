# PRODRIVE · app-bank reconciliation · 28 December 2026

**Staging branch only; not production-ready or deployed.**

Source: user-provided `PRODRIVE_CURRENT_SOURCE.zip` (19 November 2026), alongside the website banks from main commit a9172a523a871b74f2805723e0d8f8c06481ea15. The later installed mobile build was not supplied. The V12 classroom and live student routes are untouched. Changes are confined to app-flow preview pages and staged data.

| Course | Previous website records | App-source records | Exact-position text/answer matched original IDs | Provisional app-source IDs | Original question figures pending | Per-question answer artwork pending |
|---|---:|---:|---:|---:|---:|---:|
| Patente C/CE | 2571 | 3201 | 2511 | 690 | 26 | 611 |
| Patente D/DE | 2496 | 2968 | 2496 | 472 | 0 | 394 |
| Patente B | 7020 | 7020 | verified in prior reconciliation | 0 | not recertified | not recertified |

The C/CE count includes 630 new references and 60 wording variants at existing references in topics 9 and 10; these variants use separate provisional IDs and the original records remain in the base bank. All original matching IDs and cards are preserved. Added records retain the native three-language text, answer and source explanations/examples. D/DE Topic 13 feedback transformations are copied from the application source. Existing figures are linked only if they match the native source asset and are unambiguous. Original figure files and answer artwork were not in the November code ZIP. The four user-supplied ASSETS_PART_01–04.zip archives (31 October 2026) were subsequently recovered; 108 missing figure references and 157 visually screened after-answer card references were restored from those archives. No fabricated figure was assigned. The source files are traceable in APP_ORIGINAL_ASSET_RECOVERY_2026-12-28.json; large web images are responsively re-encoded without cropping. Missing question figures display a neutral pending marker and answering is disabled; random and exam selection excludes those records. The staged bank retains the true total. Do not treat staging as a complete exam bank.

## Named sheets
C/CE 362 and D/DE 339 sheet entries, using original native sheet titles and counts. The source's topic 2 declares 41 sheets totaling 207, but its original question comments explicitly place 13 questions in Scheda 29 (8 + 5 remaining), not 8. This explains the missing five. Corrected Scheda 29 to 13; all 212 questions now belong to the 41 named sheets. C/CE and D/DE Topic 2 have identical Italian question text and answers in native order. Sheet titles are original Italian titles, not newly translated guesses. App-source counts verified per topic:

| topic | C/CE | D/DE |
|---:|---:|---:|
| 1 | 89 | 89 |
| 2 | 212 | 212 |
| 3 | 285 | 132 |
| 4 | 47 | 34 |
| 5 | 136 | 136 |
| 6 | 31 | 35 |
| 7 | 238 | 187 |
| 8 | 54 | 46 |
| 9 | 85 | 157 |
| 10 | 120 | 103 |
| 11 | 685 | 685 |
| 12 | 159 | 159 |
| 13 | 309 | 309 |
| 14 | 220 | 220 |
| 15 | 238 | 238 |
| 16 | 217 | 226 |
| 17 | 76 | — |

## CQC blocking issue
The saved website currently has only partial CQC data: Comune 479; Merci 81; Persone 146; combined 560/625. The provided app source does not contain complete CQC banks. The older `PRODRIVE_Add_Patente_B_And_CQC.zip` was also inspected and explicitly contains category entries only (coming-soon pages, no CQC quiz content). The current installed app counts must not be guessed. Obtain current CQC app source or the full exported CQC banks including answers, topic/sheet assignments and figures.

## Verification
- Executed the saved branch's JS data scripts with the original web banks and the patch application. Verified 3,201 and 2,968 distinct numeric IDs, exact topic totals, complete 3-language text/explanation/example arrays, sheet-count reconciliation, and resolution of every linked existing figure.
- Parsed the staged HTML inline scripts and flow JS for JavaScript syntax errors.
- No live deployment, multi-device classroom session or browser rendering test was performed.
- Official identifiers for provisional IDs, missing original artwork, current app source verification, and CQC reconciling must be completed before production deployment.

Staged pages: `studia/C-flow-preview.html` and `studia/D-flow-preview.html`. Main and Aruba live website are unchanged.

## Asset recovery continuation
- Restored 65 C/CE and 43 D/DE original question-figure links; 26 C/CE reference images remain unavailable, all relating to the later missing-panel assets absent from the archives.
- Restored 79 C/CE and 78 D/DE after-answer cards for topics 1–2. A visual contact-sheet screening deferred 9 C/CE and 11 D/DE cards depicting an incorrect or unclear vehicle class. This is not a full verification of every written label or translation in each original image.
- All 157 WebP payloads were decoded/format-checked and their card pack/index mappings tested. All 22 pack files were confirmed in the staging branch. The sheet picker no longer loads answer-card thumbnails before the quiz.
- Re-ran saved branch data scripts: C/CE 3,201 unique records, 26 figure and 611 answer-card gaps; D/DE 2,968 unique records, no figure gaps and 394 answer-card gaps. Original official-ID reconciliation is still outstanding for app-only IDs. No live publishing or multi-device classroom test.
- Next: visually screen and restore remaining native C/CE cards, resolve D/DE-only card assets, recover exact C/CE panel images, and obtain complete CQC app source.

## Asset recovery batch 2
- Screened 358 archived candidates and restored 250 C/CE and 89 D/DE after-answer cards; deferred 5 C/CE and 14 D/DE cards for incorrect/mixed/unclear vehicle content. Original artwork converted to responsive WebP without cropping.
- Validated all 339 payload formats, distinct card names and question-reference/ID/pack mappings. Confirmed all 43 new pack files on staging; executed the saved preview data scripts and checked inline-script syntax.
- C/CE: 3,201 unique records, 26 question-figure gaps, 361 answer-card gaps. D/DE: 2,968 unique records, 0 figure gaps, 305 answer-card gaps. Topic counts and three-language bank content unchanged. App-only identifiers remain provisional.
- The screening verifies the depicted vehicle class; it is not a full editorial check of every diagram or text label. CQC full source and the 26 C/CE missing panel originals remain outstanding. No live classroom browser or multi-device test; main unchanged.
- Detailed source references, hashes and pack manifest: `APP_ORIGINAL_ASSET_RECOVERY_BATCH2_2026-12-28.json`.

## Asset recovery batch 3
- Connected 457 restored after-answer cards from the original app asset archives (279 C/CE and 178 D/DE, topics 12, 14 and 15). The prior visual screening deferred 1 C/CE and 102 D/DE candidates for incorrect/mixed/unclear vehicle content; no deferred card was linked.
- Validated all 457 locally prepared WebP payloads, unique names, question-reference/ID/pack mappings, and presence of all 67 new pack files on staging. Verified first and last remote pack blob hashes against local bytes. Re-ran actual branch bank and reconciliation scripts with the new mapping; both preview inline scripts parse successfully.
- C/CE: 3,201 records, 26 question-figure gaps, 82 answer-card gaps; D/DE: 2,968 records, zero question-figure gaps, 127 answer-card gaps. These are counts relative to the 19 November app source, not a certification of the latest installed build. No live deployment or multi-device classroom test.
- Original asset provenance, hashes and pack mapping: `APP_ORIGINAL_ASSET_RECOVERY_BATCH3_2026-12-28.json`.

## C/CE Topic 3 panel fix recovery
- Connected four exact V1 schematic PNGs recovered from the saved 13 November `PRODRIVE_Missing_Panels_CCE_Topic03_Audit_Fix.zip`; the original CSV lists 11 specific questions. All eleven Italian statements, native asset references and original PNG contents were checked. No answers, IDs or question text were altered.
- Re-ran actual staged data scripts: 3,201 C/CE records, **15** remaining question-figure gaps (all V2), 82 answer-card gaps; D/DE unchanged at 2,968 records, zero question-figure gaps, 127 answer-card gaps. The V2 panels were not substituted or guessed. HTML inline scripts parse successfully. Main remains unchanged.
- Provenance: `APP_ORIGINAL_PANEL_V1_RECOVERY_2026-12-28.json`.

## Equivalent C/CE original website card recovery
- Reviewed 58 candidate existing website cards for C/CE Topics 9 and 10. Restored 53 where the archived question wording was semantically equivalent, the V/F answer matched, the visible card showed the same topic/reference and answer, and no incompatible vehicle or clear illustration mismatch was observed. Deferred five candidates with an unclear/non-lorry towing vehicle or insufficient visible hose count. These are existing artwork links, not newly generated cards; some earlier cards use the same underlying component photo.
- Re-ran actual branch data scripts: 3,201 unique C/CE records, 15 question-figure gaps, **29** answer-card gaps. D/DE remains 2,968 records, zero question-figure gaps and 127 answer-card gaps. No changes to question wording or answers, no live publishing.
- Provenance and review decisions: `APP_EQUIVALENT_CARD_REUSE_2026-12-28.json`.

## Alternate archived explanation artwork recovery
- Reviewed 42 alternate candidate assets; linked seven C/CE and five D/DE cards. Selected D/DE images show lightweight trailer braking components (the subject of the questions), without a tractor, car or lorry. Selected C/CE show the matching truck or technical component. Correct reference, question wording and V/F answer were checked against existing illustrations. Remaining candidates were deferred.
- All twelve original source hashes, WebP payloads, unique card names and mappings were checked locally. No question text, answers, topic totals or question figures were modified. C/CE 3,201 unique records, 15 figure gaps and **22** answer-card gaps; D/DE 2,968 unique records, zero figure gaps and **122** answer-card gaps.
- Source and pack mapping: `APP_ALTERNATE_CARD_RECOVERY_2026-12-28.json`. Still based on the 19 November app archive, not the latest installed app. Staging only; classroom multi-device and current app checks remain outstanding.

## C/CE Topic 3 V2 original panel recovery and answer-image timing
- Recovered the exact saved `PRODRIVE_CCE_Topic03_Panels_V2_15_Images_Installer.zip` (13 November 2026). Seven original educational images cover all 15 remaining V2 native figure references. Each CSV statement, existing answer, native asset path, decoded image and mapping was verified. Original PNGs preserved for the two plain green panels; labelled photo-diagrams encoded to same-size responsive WebP without cropping.
- Five labelled photo-diagrams across 13 records are gated until answer/reveal or review; two simple green-letter panels remain question figures. The shared staged quiz Help dialog now blocks answer-card photos before correction/reveal. Genuine unlabelled question figures remain visible. Reviewed the seven source diagrams visually: the originals are teaching visuals, not certified road-legal manufacturer artwork, and do not replace the per-question explanation cards or legal verification.
- Executed the staged C/CE data scripts with the recovery: 3,201 unique records, 91 restored figures in total, **0** unresolved native question-figure references, 22 answer-card gaps. D/DE remains 2,968 records, zero figure gaps, 122 answer-card gaps. No bank text/answers/counts changed. Both preview inline scripts and the shared updated quiz UI parse successfully. Main/live Aruba unchanged; actual multi-device testing and latest installed app source still outstanding.
- Provenance: `APP_ORIGINAL_PANEL_V2_RECOVERY_2026-12-28.json`.

## CQC Comune archived Topics 03 and 04: exact sheet reconciliation
- Recovered source packages `PRODRIVE_CQC_COMUNE_TOPIC03_COMPLETE.zip` and `PRODRIVE_CQC_COMUNE_TOPIC04_COMPLETE.zip`. All 206 + 273 existing website records match the saved archives in exact order, V/F, all Italian/English/Pidgin questions, explanations and examples. All 479 archived illustrations decoded, distinct and match accepted audit digests; first/last web collection image in each topic matched source bytes exactly (other 475 remote images not individually re-fetched).
- Staged `Q-flow-preview.html` now shows actual Topics 03 and 04 and all **61 native named sheets** (28 + 33), with precise question ranges, no wrap-around duplications in direct sheet selection, and a neutral academy logo instead of an answer image on topic sheets. Marked explicitly as partial coverage, not the complete CQC list. The underlying bank and IDs and existing artwork remain unchanged. Old preview's incompatible direct 40-question session records are retained in a local legacy-session archive; existing answered-question progress is retained. Newly started sheets follow exact original records.
- Executed exact source record comparison, all 61 sets and 479 unique ID mappings, all direct native offsets, and JS/HTML syntax tests. Staging only; current installed app and full CQC source remain unverified. Separate recoveries for Topic 6 (20 provisional paraphrases), Topic 7 (20 provisional paraphrases), Topic 8 (149 source statements, incomplete translations and no images) are explicitly NOT imported. They are not verified/current app banks. CQC Merci and Persone remain partial; no invented totals or mixed partial records added.
- Provenance: `CQC_COMUNE_ARCHIVE_RECONCILIATION_2026-12-28.json`.

- Additional test: directly exercised the staged Help function with modelled unanswered, deferred-correction and revealed-answer states. Unanswered/deferred states made no illustration request; revealed state requested the illustration. Attempted a local Chromium browser run, but this workspace has no usable browser executable; actual browser rendering and multi-device classroom tests are not yet completed.

## Patente B checkpoint 170 reconciliation
- Recovered `PRODRIVE_PATENTE_B_RECOVERY_170_PARTIAL_74IMG_INCREMENTAL_PATCH.zip` (28 December 2026). All 7,020 saved source records match the original staged website bank exactly by numeric ID, Italian statement, correct V/F, and source figure path. All 407 existing original figures resolve (3,919 question references). No source question, answer, ID, or figure changed.
- Imported the saved 5,594 three-language translation/explanation entries from the checkpoint (3,094 additional translated questions compared with the previous 2,500). The 1,426 remaining records retain Italian source text. The archive's five recovered-source entries were matched to the website's identical saved source, not claimed as independently rechecked against the current Ministry list. No missing translations fabricated.
- Verified and connected all 74 physical reviewed Batch 170 illustrations, matching the latest manifest SHA-256, with unique responsive WebP payloads. Found 1,900 image files in the prior 135 cumulative archive that match current manifest hashes; 580 old versions differ and must not be used. The 1,900 matching historical files have NOT yet been uploaded/linked. The latest full archive manifest lists 5,594 illustrations, but most physical files are not included in the incremental patch; no phantom image links were created.
- B flow preview now loads verified text/illustrations, uses latest help dialog gating, and prevents duplicate wrapping in the final direct 40-question set. Source and mapping verification and JS/HTML syntax checks passed. Partial illustrations are explicit; latest app/device/multi-device browser testing and production publishing remain outstanding.
- Provenance: `PATENTE_B_CHECKPOINT170_RECONCILIATION_2026-12-28.json`.

## C/CE and D/DE topic-specific archive artwork recovery
- Reviewed 37 exact-statement/answer artwork candidates from separately saved course archives. Accepted 11: C/CE 2.21, 2.22, 2.23, 5.103, 5.116; D/DE 2.93, 2.102, 2.109, 2.163, 5.103, 5.116. Main vehicles match the course; incident scenes may depict other road users in context. Kept other candidates out rather than substituting mismatched or uncertain artwork.
- Original source hashes, question text, V/F, decoded images, responsive WebP output, unique pack assignments and fail-closed runtime mappings checked. Four new packs (95600–95603), manifest, mapping and both preview pages committed and read back exactly. All selected images are after-answer cards, never native question figures.
- Executed data scripts and preview inline syntax checks: C/CE remains 3,201 unique records, 0 missing native figures, 17 answer-card gaps; D/DE 2,968 records, 0 missing native figures, 116 answer-card gaps. No bank question text, IDs, answers or counts changed. No live classroom or browser test; staging only.
- Provenance: `vf/app-topic-archive-cards-manifest.json`.
