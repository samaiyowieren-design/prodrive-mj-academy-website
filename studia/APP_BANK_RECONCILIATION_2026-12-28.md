# PRODRIVE · app-bank reconciliation · 28 December 2026

**Staging branch only; not production-ready or deployed.**

Source: user-provided `PRODRIVE_CURRENT_SOURCE.zip` (19 November 2026), alongside the website banks from main commit a9172a523a871b74f2805723e0d8f8c06481ea15. The later installed mobile build was not supplied. The V12 classroom and live student routes are untouched. Changes are confined to app-flow preview pages and staged data.

| Course | Previous website records | App-source records | Exact-position text/answer matched original IDs | Provisional app-source IDs | Original question figures pending | Per-question answer artwork pending |
|---|---:|---:|---:|---:|---:|---:|
| Patente C/CE | 2571 | 3201 | 2511 | 690 | 91 | 690 |
| Patente D/DE | 2496 | 2968 | 2496 | 472 | 43 | 472 |
| Patente B | 7020 | 7020 | verified in prior reconciliation | 0 | not recertified | not recertified |

The C/CE count includes 630 new references and 60 wording variants at existing references in topics 9 and 10; these variants use separate provisional IDs and the original records remain in the base bank. All original matching IDs and cards are preserved. Added records retain the native three-language text, answer and source explanations/examples. D/DE Topic 13 feedback transformations are copied from the application source. Existing figures are linked only if they match the native source asset and are unambiguous. Original exact-source figure files and question-specific answer artwork are not included in the extracted ZIP: no substitute photo or fabricated figure was assigned. Missing question figures display a neutral pending marker and answering is disabled; random and exam selection excludes those records. The staged bank retains the true total. Do not treat staging as a complete exam bank.

## Named sheets
C/CE 363 and D/DE 340 sheet entries, using original native sheet counts/titles. The source's topic 2 declares 41 sheets totaling 207 even though the bank has 212 records. Five last records are retained in a visibly unassigned review sheet, rather than discarded. This is a source grouping defect; a complete semantic audit of topic 2 sheet boundaries is still required. Sheet titles are original Italian titles, not newly translated guesses. App-source counts verified per topic:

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
The saved website currently has only partial CQC data: Comune 479; Merci 81; Persone 146; combined 560/625. The provided app source does not contain complete CQC banks. The current installed app counts must not be guessed. Obtain current CQC app source or the full exported CQC banks including answers, topic/sheet assignments and figures.

## Verification
- Executed the saved branch's JS data scripts with the original web banks and the patch application. Verified 3,201 and 2,968 distinct numeric IDs, exact topic totals, complete 3-language text/explanation/example arrays, sheet-count reconciliation, and resolution of every linked existing figure.
- Parsed the staged HTML inline scripts and flow JS for JavaScript syntax errors.
- No live deployment, multi-device classroom session or browser rendering test was performed.
- Official identifiers for provisional IDs, missing original artwork, current app source verification, and CQC reconciling must be completed before production deployment.

Staged pages: `studia/C-flow-preview.html` and `studia/D-flow-preview.html`. Main and Aruba live website are unchanged.
