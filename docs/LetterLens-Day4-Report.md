# LetterLens — Day 4 end-of-day report (Phase 9, written Mon 30 Nov)

Phase 9 of `docs/LetterLens-Day4-Prompts.md` (plan task D4.7), done on Day 5 together with the UI redesign and the fixes
below. Code state: `main` at `4332b59` plus uncommitted Day 5 work. `npm test` (217 tests, 17 files), the type check, the
production build and `npx oxlint` pass.

**How it was checked.** Code, tests, the build, and the app on localhost in Claude's built-in browser. Results marked
_stubbed_ used a canned model reply, so they prove the app's own code (payload, validation, restore, layout) and **not**
that Gemini answers. Nothing has been checked on the hosted site.

## What Day 5 found and fixed

| # | Problem | Cause | Fix |
|---|---|---|---|
| 1 | **Explain more (and every cloud call) fails: "Security check failed"** | App Check rejects this browser's debug token: `exchangeDebugToken` → 403 "App attestation failed", then `generateContent` → 401. Seen in the built-in browser; Asjad's Chrome profile logs the same 403. It isn't an Explain bug | **Console step (Asjad):** register the debug token. Code: the message now names the cause on localhost, and Try again works without a reload |
| 2 | A Gemini 404 / 500 / 503 was shown as "You're offline" | The AI SDK uses the code `fetch-error` for every failed HTTP answer, and the mapping matched it as a network error | `toUserError()` uses the HTTP status. 5 regression tests (4 fail on the old code) |
| 3 | **Privacy:** OCR reads sample 01's IBAN as "DEOO …", so the IBAN rule missed it | `IBAN_RE` needs two digits after the country code | `IBAN_OCR_RE` accepts O/0, I/1, S/5, B/8, Z/2. 2 tests (the detection test fails on the old code) |
| 4 | **Wrong numbers in Urdu and Arabic:** "512 345 678" was displayed as "678 345 512" | Unicode bidi reorders the groups of a spaced number in right-to-left text | `src/lib/bidi.ts` + `<bdi dir="ltr">`. 3 tests |
| 5 | Reading a letter waits forever if Chrome never answers the Nano check | No timeout on `LanguageModel.availability()` | 8 s timeout → "unavailable" (the cautious path). 4 tests. **Correction:** this was first reported as fixing every endless wait; the checklist still hung, see 7 |
| 6 | Opening a result scrolled the page and hid its title | `scrollIntoView()` scrolls every ancestor | Only the letter panel scrolls |
| 7 | The checklist waits forever at "Making the checklist…", without a Cancel button, if Chrome never answers (found while rehearsing the video) | With `PREFER_ON_DEVICE` the SDK asks Chrome itself, without a time limit; fix 5 didn't reach it | `assertPromptApiAnswers()` before the SDK call, a message after 8 s, and a Cancel button. A model that has started is never cut off, and the route stays the SDK's choice. 4 tests (the hang test fails on the old code) |
| 8 | Test rows T28–T30 expected the cloud checklist with `?nano=off` | The switch doesn't reach the SDK, so a Nano machine runs it on-device | Rows corrected; T62 added. From the SDK code, not yet seen on a Nano machine |

## Privacy audit

| Rule | Evidence | Invariant test | Result |
|---|---|---|---|
| **a.** Cloud call sites go through approval and redaction | Extraction: `useLetterAnalysis.ts:104`, text redacted at `:120`, after `approveCloud` (`:203`). Explain: `useExplain.ts:124`, only from `approve` (`:112`). Checklist: `useChecklist.ts:58`, input from `checklist.ts:46`. _Stubbed run:_ 3 payloads (extraction, Explain, checklist) contained no name, street, postcode, IBAN or reference number | R7 | PASS |
| **b.** `PREFER_*` only in the checklist model | `models.ts:98`; all others `ONLY_*` (`:20,:40,:58,:80,:117`) | R1 | PASS |
| **c.** Remote Config can't change an inference mode | `config.ts:110`; modes are literals in `models.ts` | `config.test.ts` | PASS |
| **d.** No console call prints content | 5 calls: `useLetterAnalysis.ts:77`, `useExplain.ts:128`, `config.ts:157`, `main.tsx:19`, `DevLab.tsx:219` (dev only) | R5 | PASS |
| **e.** Browser storage | `profile.ts`, `nano.ts`, `onboarding.ts` only; the 3 allowed keys | R3 | PASS |
| **f.** Redaction maps live in a hook ref and are cleared | Extraction `useLetterAnalysis.ts:121`, cleared `:68,:99,:161,:219,:224,:237`. Explain `useExplain.ts:89`, cleared `:60,:69,:118,:141`. Checklist `useChecklist.ts:57`, cleared `:40,:47,:66,:74` | R9 | PASS |
| **g.** Explanations and checklists never stored | Hook state only; `firestore.rules:24` | R4, R8 | PASS |
| **h.** Service worker | No `runtimeCaching`; `/__/` never from the cache; `og-image.png` not precached | R2 | PASS |
| **i.** Firestore writes only in `deadlines.ts` (+ dev self-test) | — | R4 | PASS |
| **New: dates of birth** | `redact.ts:85`; no other date is redacted | `redact.test.ts` | PASS |
| **New: checklist map lifecycle** | `useChecklist.ts:57–74` | R9 | PASS |
| **New: onboarding key** | `letterlens.onboarded.v1`, value "1" | R3 | PASS |
| **New: UI claims match the code** | The new home page, Settings list and route diagram were checked against `models.ts`, `redact.ts` and the rules. Two sentences overclaimed ("Always removed", "nothing leaves") and were corrected | manual | PASS |
| **New: error messages** | `toUserError()` and `checklistError()` return fixed sentences only | `analysis.test.ts` | PASS |
| **IBAN with OCR errors** | Finding 3 above | `redact.test.ts` | **FAIL → fixed** |

**Not enforced yet (console):** Firestore accepted the built-in browser although its App Check token was rejected (the
Deadlines page loaded). So **Firestore App Check enforcement is off**. AI Logic enforcement is on (it answered 401).

## Build

| | Day 3 | Day 4 | Now |
|---|---|---|---|
| Main chunk `App-*.js` | 964 kB | 412 kB | 401 kB |
| Startup JavaScript | 1,234 kB | 747 kB | 736 kB |
| CSS | 64 kB | — | 75 kB |
| Precache | 26 entries, 14.5 MiB | 31 | 31 entries, 14.5 MiB |

The Dev Lab, the rules self-test and the debug-token switch aren't in the production build.

## Design check

- Contrast measured in the browser: the lowest text pair is 6.19:1 (AA needs 4.5:1).
- 375 px: Home, result, How it works, Settings and Deadlines (empty) have no horizontal scroll.
- The hero animation is off with "reduce motion", and its content is visible without it.
- **Not seen:** the Deadlines page with saved entries (saving would have written to the live Firestore).

## Day 4 status vs plan

| Task | Status | Note |
|---|---|---|
| D4.1 Onboarding | ✅ | Redesigned on Day 5 |
| D4.2 Error and empty states | ✅ | Finding 2 fixed |
| D4.3 Visual polish, favicon, OG image | ✅ | `public/og-image.png` rendered; contrast and 375 px checked |
| D4.4 Test matrix | 🟨 | Written; **P0 rows not run** |
| D4.5 User sessions | ⬜ | None held; no quotes |
| D4.6 Video script | 🟨 | Written; not rehearsed |
| D4.7 Audit + deploy | 🟨 | Audit done; not deployed |

## Final submission checklist (plan §14)

| Item | Status | Evidence / who |
|---|---|---|
| Repo public, Apache-2.0 in About | 🟨 | `LICENSE` added; **human:** push, then check GitHub's About box |
| `firebase/ai` imported and called in `src/lib/models.ts` | ✅ | `models.ts:1,19,39,57,79,97` |
| App Check on; debug-token steps in README; no token committed | ✅ | README; pattern search over tracked files: 0 hits |
| `.env` not committed; `.env.example` present | ✅ | `.gitignore` `*.local` |
| Hosted URL works in a fresh Chrome profile | ⬜ | **human:** deploy, then T13–T16 |
| Samples marked SAMPLE; no real personal data | ✅ | `public/samples/`, `docs/test-letters/` |
| Video ≤ 3:00, public, English | ⬜ | **human** |
| Devpost complete, platform Web | ⬜ | Draft ready; **human** submits |
| Submitted ≥ 3 h before the deadline | ⬜ | **Deadline still unknown** |

## Day 5 runbook (T = Devpost deadline; submit by T − 3 h)

| When | What | Who |
|---|---|---|
| Now | Confirm T and its time zone on Devpost; write it into plan §10 | Asjad |
| T − 11 h | Register the App Check debug token; on localhost run **Explain** on sample 01 | Asjad |
| T − 10.5 h | Review the diff, commit, push; check the license in GitHub's About | Asjad |
| T − 10 h | reCAPTCHA domains → `firebase deploy --only firestore:rules` → `firebase deploy --only hosting` | Asjad |
| T − 9.5 h | All 30 P0 rows on hosted; report failures | Tester |
| T − 8 h | Enforce Firestore App Check, wait 15 min, re-run T31–T33 and T38 | Asjad |
| T − 7.5 h | Result and Explain screenshots from real runs → README and Devpost | Asjad |
| T − 7 h | Rehearse once with a timer, then record scene by scene | Everyone |
| T − 4.5 h | Edit, subtitles, upload (public), check ≤ 3:00 | Story teammate |
| T − 3.5 h | Devpost form: links, screenshots, remove every `[…]` placeholder | Asjad |
| T − 3 h | Submit; screenshot the confirmation | Asjad |

If time runs short, drop in this order: user quotes, Firestore App Check enforcement, the no-Nano video scene.

## Progress log entry

> **30 Nov (Day 5, morning):** Found that every cloud call fails because the App Check debug token isn't registered, not
> because of Explain. Fixed six bugs found by running the app for the first time: server errors shown as "offline", an
> IBAN rule that missed OCR errors, reversed reference numbers in Urdu/Arabic, two endless waits when Chrome doesn't
> answer the Nano check (reading, then the checklist), and a result page that hid its own title. Redesigned the UI, added the license, link-preview image,
> screenshots and a full README, and finished the Day 4 audit. Next: register the token, deploy, run P0 on hosted.

## Decisions log rows

| Date | Decision | Why |
|---|---|---|
| 30 Nov | Error messages come from the HTTP status, not the SDK's error code | The SDK calls every failed answer `fetch-error` |
| 30 Nov | IBAN rule accepts OCR-confused characters | Sample 01's own IBAN was misread |
| 30 Nov | Spaced numbers isolated left-to-right in RTL text | A reversed reference number is a wrong number |
| 30 Nov | Nano check times out after 8 s to the cautious path | Never block reading a letter |
| 30 Nov | The checklist stops with a message if Chrome doesn't answer; it isn't sent to the cloud instead | The route stays the SDK's choice; the rest of the page works |
| 30 Nov | README screenshots show only real app screens | Canned answers must never look like results |

## Known limitations

Same list as the README, plus: Firestore App Check isn't enforced yet, and no P0 row has been run on the hosted site.

## Suggested commit message

`D5: professional UI, cloud error fixes, IBAN/RTL/Nano-timeout fixes, LICENSE, README, OG image, Day 4 audit report`
