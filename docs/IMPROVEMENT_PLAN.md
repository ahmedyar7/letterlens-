# LetterLens: improvement plan (audit, 2026-12-06)

Scope: an audit and plan only. No source, config or test file was changed. Branch `fix/readme`, which starts at commit
`5aff106`. The earlier audit (`AUDIT_REPORT.md`, LL-001 to LL-019, removed from the repo later; see git history) was
logged as fixed in `FIX_LOG.md`, except for LL-019. LL-019 is still open and only the owner can run it:
`git rm --cached -r .claude CLAUDE.md docs/LetterLens-ClaudeCode-Prompts-*.md docs/LetterLens-Day*-Prompts.md`, then commit.
This plan only lists new findings, plus old ones that are still true.

Evidence labels: **[C]** = confirmed by reading or running the code. **[I]** = inferred, not proven. **[U]** = unverified (needs
real Chrome, Gemini Nano or the Firebase console).

---

## 1. Executive summary

LetterLens is a well-engineered entry. Privacy is designed in from the start. The inference modes are fixed in code.
Nine source-scan tripwires protect the privacy rules. The redaction map stays in memory. Firestore uses a `hasOnly()`
allow-list, and the service worker has no runtime caching. Every model answer is checked against the OCR text.
Build and lint are clean, and all 343 tests pass.

**Biggest risk:** `npm test` exits with code 1. An unhandled `OCR_CANCELLED` rejection leaks out of `ocr.test.ts`, so
any CI run or judge running the tests sees a red result. The second risk is in redaction. Without a Settings profile, a
surname found after "Frau/Herr", "An" or a greeting is replaced only at that spot. The same surname elsewhere in the
letter (for example "Anna Musterfrau") is sent to the cloud. An IBAN written as `DE 89 …` is also partly leaked.

**Biggest opportunity:** make the hybrid decision *visible* in the demo. The SDK already reports `inferenceSource` and
timings for every call. What is missing is a session-only "AI activity" panel showing what ran where, how long it took
and how much was redacted. Also missing: one more on-device feature (Explain in English on the device), and published
accuracy numbers per route. DevLab already computes those numbers.

## 2. Baseline

### 2.1 Command results (run 2026-12-06, Node 22, Windows)

| Command | Result |
|---|---|
| `npm run build` | **Pass** (exit 0). One warning: `[INEFFECTIVE_DYNAMIC_IMPORT] src/lib/firebase.ts is dynamically imported by src/lib/config.ts but also statically imported by …`. Chunks: `App` 414.5 kB (130.3 kB gzip), `deadlines` (Firestore, lazy) 472 kB (142 kB gzip), `index` 223 kB. PWA precache: **29 entries, 7,230.69 KiB** |
| `npm test` | **Fail (exit 1)**, although **343/343 tests passed in 28/28 files**. Vitest reported 1 unhandled error: `Unhandled Rejection: Error: OCR_CANCELLED` at `src/lib/ocr.ts:68`, triggered from `src/lib/ocr.test.ts:38`. See P-01 |
| `npm run lint` (oxlint) | **Pass** (no findings) |
| `npm run test:rules` | **Not run**: `java` isn't installed on this machine (Java 21+ needed) |

### 2.2 README vs code

| README claim | Code | Status |
|---|---|---|
| "343 tests in 28 files" (README §Testing) | 343 tests in 28 files | ✅ matches, but the run is red (P-01) |
| "8 Firestore rules tests" | 8 `it(` in `tests/rules/deadlines.rules.ts` | ✅ (counted, not run) |
| 90 s on device, 45 s in the cloud | `DEVICE_TIMEOUT_MS = 90_000`, `CLOUD_TIMEOUT_MS = 45_000` (`src/lib/extract.ts:9-10`) | ✅ |
| 12,000 characters on device, 20,000 pasted | `MAX_DEVICE_CHARS = 12_000`, `MAX_INPUT_CHARS = 20_000` (`src/lib/analysis.ts:80-82`) | ✅ |
| Model `gemini-3.5-flash-lite` | `DEFAULT_EXPLAIN_MODEL` / `DEFAULT_EXTRACT_CLOUD_MODEL` (`src/lib/config.ts`) | ✅ (whether the model is available in the project is **[U]**) |
| "firebase 13.4: without `LanguageModel`, ONLY_ON_DEVICE goes to the cloud" | `node_modules/firebase` is 13.4.0. `@firebase/ai` `chromeAdapterFactory` (index.esm.js:1224-1230) returns no adapter when `LanguageModel` is missing | ✅ the code is right. **Note:** the official docs say ONLY_ON_DEVICE "throws an exception otherwise" ([Firebase hybrid docs](https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference)). The installed SDK does not do that when the global is missing. Keep `assertOnDeviceReady()`. Worth one sentence in the Devpost write-up: "we found and guarded this" |
| "nine rules" in the privacy invariants | R1 to R9 in `src/privacy.invariants.test.ts:74-221` | ✅ |
| "Explain more always needs the cloud: Urdu and Arabic output isn't supported on-device" | Chrome's Prompt API docs now list `en, ja, es, de, fr` ([Prompt API](https://developer.chrome.com/docs/ai/prompt-api)) | ⚠️ True for Urdu and Arabic, but English and German could now run on the device (P-07). `CLAUDE.md` still says "output `en`" only, so it may be out of date **[U]** for Chrome 149 |
| The Limitations section says the saved-deadline ID is built from the title | `deadlineId = ${dueDateIso}_${letterType}_${fnv1a(title)}` (`src/lib/deadlineModel.ts:90-92`) | ✅ (the known problem is P-12) |
| Redaction "Limits" paragraph | Probes confirm more gaps than it lists (P-02, P-03, P-04) | ⚠️ incomplete |
| README §Offline mode: "precaches … the OCR engine" | Precache is 29 entries and 7.2 MB. Only the relaxed-SIMD Tesseract core is included (LL-018) | ✅ (`AUDIT_REPORT.md` still says 31 entries and 14,830 KiB, which is out of date) |

### 2.3 TODOs (`grep -rn "TODO\|FIXME\|HACK"`, excluding node_modules and dist)

Every hit is in `README.md`. There are none in `src/`, `scripts/`, `index.html` or `firebase.json`.

| README line (approx.) | TODO |
|---|---|
| ~24 | Demo GIF placeholder |
| ~216 | `git clone https://github.com/your-account/letterlens.git` placeholder repo URL |
| ~283 | Billing plan (Spark or Blaze, and whether reCAPTCHA Enterprise needs billing) not confirmed |
| ~429 | Roadmap items not confirmed |
| ~445 | Contributing guide and contact missing |
| ~458 | Team and credits missing |

The demo video TODO was resolved earlier in this session.

## 3. Scorecard

| Area | Score | Justification |
|---|---|---|
| A. Hackathon impact | 3.5/5 | `RouteBadge` shows the SDK's `inferenceSource` and times on every result. But only one feature (reading) can run on the device, and nothing shows all of a session's AI calls in one place |
| B. Correctness / robustness | 4.5/5 | Run IDs guard against stale results. Every working state has Cancel. Timeouts, malformed-JSON paths and Remote Config validation are all there. The one defect found is in a test (P-01) |
| C. Privacy / security | 4/5 | Strong architecture and tripwires, and no way around "Don't ask again" was found. But there are redaction gaps without a profile (P-02/03/04), and AI Logic doesn't use limited-use App Check tokens (P-05) |
| D. Accuracy / trust | 3.5/5 | "Found in letter" is solid for dates and amounts. Summary, urgency and letter type are not checked. DevLab scores the samples, but the numbers are not published, and it scores the raw model output, not `validate()` |
| E. UX / accessibility | 4/5 | Elapsed timer, Cancel, `role=alert`, RTL with `dir`/`lang` and LTR number runs, and dialog focus. But results arriving is not announced, and focus doesn't move to them (P-10) |
| F. Features | 3.5/5 | The main flow is complete. Relative deadlines are the most visible gap: sample 03 always ends as _Please verify_ |
| G. Code quality | 4.5/5 | No `any`, no lint disables, small modules. One ineffective dynamic import. Minor duplicated profile form |
| H. Docs / submission | 3.5/5 | The README is thorough, but has 6 TODOs, a placeholder clone URL, no credits, and audit leftovers at the repo root |

## 4. Findings table (sorted by impact ÷ effort)

Impact: H = 3, M = 2, L = 1. Effort: S = 1, M = 2, L = 3.

| ID | Title | Area | Type | Impact | Effort | Privacy risk | Files | Evidence |
|---|---|---|---|---|---|---|---|---|
| P-01 | ✅ Done. `npm test` exits 1: unhandled `OCR_CANCELLED` rejection | B/G | bug | H | S | none | `src/lib/ocr.test.ts:32,38` | **[C]** `void runOcr("b.png")` is never settled. The next test's `cancelOcr()` rejects it, and Vitest prints "1 unhandled error" and exits 1. Module state also leaks between tests |
| P-02 | ✅ Done. A salutation or greeting name is not replaced elsewhere in the letter (the name is already known; the README limit covers other names in general) | C | bug | H | S | high | `src/lib/redact.ts:270-272, 286-289` (compare `238-245`) | **[C]** probe: `"Sehr geehrte Frau Musterfrau,\nwir schreiben Ihnen, Anna Musterfrau, …"` → `"Frau [NAME_1], … Anna Musterfrau …"`. Names from the address block are replaced everywhere (lines 238-245). Salutation, `An` and greeting names are not |
| P-03 | ✅ Done. IBAN with a space after the country code is partly leaked | C | bug | H | S | high | `src/lib/redact.ts:83-95` (`IBAN_RE`, `IBAN_OCR_RE`) | **[C]** probe: `"IBAN: DE 89 3704 0044 0532 0130 00"` → `"IBAN: DE 89 3704 [PHONE_1]"`. The bank code is sent |
| P-13 | ✅ Done. README TODOs, placeholder clone URL, credits, audit files at the repo root | H | docs | H | S | none | `README.md`, `AUDIT_REPORT.md`, `FIX_LOG.md`, `audit-patches/` | **[C]** §2.3. **[C]** the three audit artifacts are tracked at the root |
| P-05 | ✅ Done. AI Logic does not use limited-use App Check tokens (replay protection) | C | risk | M | S | low | `src/lib/firebase.ts:76` | **[C]** `getAI(app, { backend: new GoogleAIBackend() })`. **[C]** `useLimitedUseAppCheckTokens` exists in the installed `@firebase/ai` (index.esm.js:1345). Docs: [AI Logic App Check](https://firebase.google.com/docs/ai-logic/app-check). Enforcing it in the console is **[U]** |
| P-10 | ✅ Done. Results arriving is not announced to screen readers, and focus doesn't move to them | E | improvement | M | S | none | `src/pages/Home.tsx:40-42, ~156`, `src/components/StatusPanel.tsx` | **[C]** only `window.scrollTo`. StatusPanel (the live region) unmounts when the phase is `done` |
| P-09 | ✅ Done (numbers not measured yet). Publish accuracy per route: extend the DevLab evaluation to `validate()`, timing and test letters | D/A | improvement | H | M | none | `src/pages/DevLab.tsx:60-85`, `public/samples/samples.json`, README | **[C]** DevLab already scores type, deadline and amount on the raw extraction, but not "Found in letter", the time or `inferenceSource` |
| P-06 | ✅ Done. Session "AI activity" panel (route, source, ms, characters sent, redaction counts, no text) | A | new feature | H | M | low | new `src/lib/activityLog.ts`, `src/components/ActivityPanel.tsx`, the hooks, `AppLayout.tsx` | **[C]** the data exists (`r.source`, `r.ms`, `counts`). **[C]** no such view exists. The "View what was sent" dialog only appears for auto-sent letters (`AutoSentNotice.tsx`) |
| P-11 | ✅ Done. Cross-check the letter type against the letter-type keywords | D | improvement | M | S | none | `src/lib/validate.ts`, `src/lib/prompts.ts` (`DEFAULT_LETTER_TYPE_HINTS`), `ResultCard.tsx:125` | **[C]** README: "summary, urgency and letter type are shown as the model gave them" |
| P-04 | ✅ Done. Addresses inside the body text are not redacted | C | bug | M | S/M | high | `src/lib/redact.ts` (`STREET_RE`, `redactAddressBlocks`) | **[C]** probe: `"… Wohnung in der Beispielstraße 12, 10115 Berlin."` is unchanged without a profile |
| P-12 | ✅ Done. Saving the same letter twice can create duplicates (the ID includes the title) | F | bug | M | S | none | `src/lib/deadlineModel.ts:90-92`, `deadlines.ts:81` | **[C]** README Limitations |
| P-14 | ❌ Withdrawn: the dynamic import is deliberate (keeps config.ts pure for Node tests). Ineffective dynamic import of `firebase.ts` in `config.ts` | G | improvement | L | S | none | `src/lib/config.ts` (`initConfig`) | **[C]** build warning. Its own comment says firebase.ts "is in the main chunk anyway" |
| P-15 | ✅ Done. Nano download progress live region re-announces every percent | E | improvement | L | S | none | `src/components/PrivateModeButton.tsx:31-33` | **[C]** `role=status aria-live=polite` around "N%". **[I]** noisy with screen readers |
| P-08 | ✅ Done. Relative deadlines: "within 14 days" + the date the user received the letter, computed locally | F/D | new feature | H | M | none | `src/lib/dates.ts`, `validate.ts`, `ResultCard.tsx`, `prompts.ts` | **[C]** sample 03 ("innerhalb von 14 Tagen") gives `date_not_in_quote` → _Please verify_. **[C]** there is no parser for relative deadlines (grep) |
| P-07 | ✅ Done (option A: redacted text). Explain more on the device for English (and the German reply), cloud for Urdu and Arabic | A/F | new feature | H | M | low | `src/lib/models.ts`, `explain.ts`, `useExplain.ts`, `privacy.invariants.test.ts` (R7), README, CLAUDE.md | **[C]** Explain is ONLY_IN_CLOUD (`models.ts`). Chrome docs list `de`/`en` among the accepted languages. Output support in Chrome 149 is **[U]** |
| P-16 | ✅ Partly done: an update can't change dueDateIso, dueDate or letterType (the ID's parts). No count limit, by decision: on Spark the 20k writes/day quota runs out long before storage, and a counter doubles every write. Firestore: no limit on the number of deadlines per user, and `update` may change any field | C | risk | L | S | low | `firestore.rules` | **[C]** no count limit. Only `createdAt` is pinned on update. Abuse is limited by App Check and anonymous auth **[I]** |
| P-17 | ✅ Done. Multi-page letters (several photos) | F | new feature | M | M | none | `UploadPanel.tsx`, `ocr.ts`, `analysis.ts` | **[I]** OCR one image at a time and join the text. Must stay within the 12,000/20,000 character limits |
| P-18 | ✅ Done. "Red flag" hints for possible scam letters (no claim to verify) | F | new feature | M | M | none | `validate.ts`, `ResultCard.tsx` | **[C]** an IBAN in an action that isn't in the letter is already flagged (README §Validation). Extend with: non-DE IBAN, gift card / crypto / Western Union payment words, pressure phrases |
| P-19 | ✅ Done. More letter types (university, bank, Inkasso, fines, Jobcenter) | F | new feature | M | M | none | `src/types.ts` `LETTER_TYPES`, `firestore.rules`, `prompts.ts`, `remoteconfig.template.json`, labels | **[C]** the sync tests require the rules to change in the same commit |
| P-20 | ✅ Done (Google). Link the account so saved deadlines move between devices | F | new feature | M | L | low | `firebase.ts`, `Settings.tsx` | **[C]** anonymous-only today. Reminders: **[C]** `.ics` already has `VALARM` (`calendar.ts`), so push reminders aren't needed for the hackathon |
| P-21 | ✅ Done (EN/DE/TR, `src/lib/i18n.ts`; Dev Lab and the developer notes stay English). Translate the app's own interface | F | new feature | M | L | none | all components | **[C]** strings are inline English |
| P-22 | ✅ Done (pdfjs-dist, lazy-loaded). PDF upload | F | new feature | M | L | none | — | **[I]** needs pdf.js (new dependency, large) |
| P-23 | ✅ Done (browser decoder only, no library). Convert HEIC in the browser | F | new feature | L | L | none | `UploadPanel.tsx:16` | **[C]** HEIC is detected and the user is told to export a JPEG. Converting needs a WASM decoder (new dependency) **[I]** |

**Checked, no issue found:**
- "Don't ask again" cannot be bypassed. Approval is tied to the Settings profile, is never granted with an empty profile,
  and never covers a Route A failure (`src/lib/sessionConsent.ts:16-28`).
- Explain needs approval for every request (`useExplain.ts:112-136`).
- DevLab Route B redacts (`DevLab.tsx:57`), and DevLab is DEV-only (`App.tsx`).
- No `any` types. The only non-null assertion is `src/main.tsx:5`.
- The service worker has no runtime caching, and Firebase's `/__/` URLs are excluded from the navigation fallback.

## 5. Before submission (recommended order)

The deadline and team size were not filled in. This schedule assumes about 2 working days for one or two people.
Shorten it from the bottom up.

| # | Item | Time box | Why |
|---|---|---|---|
| 1 | P-01: make `npm test` green | 30 min | A red test run undermines the "privacy enforced by tests" claim |
| 2 | P-02 + P-03: redaction fixes, with tests | 2 h | Privacy is the main pitch; these are real leaks |
| 3 | P-13: README TODOs, clone URL, credits, move audit files to `docs/audit/` | 1 h | Judges read the README first |
| 4 | P-09: run the DevLab evaluation on both routes, put a table in README and Devpost | 3 h | Turns "it's accurate" into a number |
| 5 | P-06: "AI activity" panel | 4 h | Makes hybrid inference obvious in a 2-minute demo |
| 6 | P-05: limited-use App Check tokens | 30 min code + console | Cheap protection against abuse of the cloud quota |
| 7 | P-10: announce results, move focus | 1 h | Cheap accessibility win |
| 8 | P-08 *or* P-07 (pick one) | 1 day | P-08 fixes a sample letter visibly. P-07 adds a second on-device feature to the demo |

Day 1: items 1, 2, 3 and 6 (morning); item 4 (afternoon). Day 2: items 5 and 7 (morning); item 8 (afternoon, cut if late).
Re-record the demo only if item 5 or 8 shipped.

## 6. Detailed cards (top 10)

### P-01: make `npm test` exit 0
- **Problem:** `src/lib/ocr.test.ts:32` starts `void runOcr("b.png")` and never settles it. The next test calls
  `cancelOcr()` (line 38), which rejects that read, and nobody catches it. Vitest exits 1. The second test also inherits
  the worker from the first, so "does nothing when no worker was started" doesn't test what it says.
- **Change:** at the end of the first test, call `const second = runOcr("b.png")`, then `await cancelOcr()`, then
  `await expect(second).rejects.toThrow(OCR_CANCELLED)`. Alternatively, add an `afterEach` that cancels and awaits any
  outstanding read.
- **Files:** `src/lib/ocr.test.ts` only. No production change.
- **Tests / verify:** `npx vitest run src/lib/ocr.test.ts`, then `npm test` → "343 passed" with **no "Errors" line**,
  exit 0.
- **Risks:** none.

### P-02: replace every occurrence of a salutation, "An" or greeting name
- **Problem:** `redactAddressBlocks` collects `names` and replaces every later occurrence (redact.ts:238-245). The
  salutation, `AN_NAME_LINE_RE` and `GREETING_RE` rules (lines 270-272 and 286-289) only replace the one match. Without
  a profile (Route B, or a letter addressed to someone else), "Anna Musterfrau" in the body is sent as-is.
  The README "Limits" paragraph covers body names in general, and the profile prompt before the first cloud send
  reduces the risk for the user's own letters. Still, this surname is *already identified* by the redactor, so leaving
  it elsewhere in the letter is an avoidable leak, not a pattern limit.
- **Change:** move the "same name elsewhere" loop into one helper, `propagateNames(r, names)`. Collect names from all
  four sources, then run the helper once after `GREETING_RE`. Reuse the existing ≥3-letter rule and the
  `Frau|Herrn?|Familie` exclusion. Each name keeps one placeholder, because `r.replace(literalRe(…), "name")` reuses
  the map entry.
- **Files:** `src/lib/redact.ts`, `src/lib/redact.test.ts`.
- **Tests:** (a) the probe above → no "Musterfrau" left; (b) `"Hallo Lena,\n… Lena Fiktiv …"` → both replaced;
  (c) the existing fixture tests in `docs/test-letters/` still keep every deadline date and amount (a surname such as
  "Mai" or "August" must not delete a date: add one fixture with a salutation surname that is also a month name).
- **Verify:** `npm test`. Open the preview dialog on test letter 06 and check visually.
- **Risks:** over-redaction of common words that are also surnames ("Frau Weber" → every "Weber"). That is acceptable,
  because the text is restored locally. Dates are protected by the existing date checks. Confirm with test (c).

### P-03: IBAN with spaces after the country code
- **Problem:** `DE 89 3704 0044 0532 0130 00` (two letters, a space, then the check digits) isn't matched by `IBAN_RE`
  or `IBAN_OCR_RE`. The tail is caught as a phone number, and `DE 89 3704` is sent.
- **Change:** allow an optional space between the country code and the check digits, and between the two check
  digits, in both regexes. Keep the "≥ 10 digits" guard.
- **Files:** `src/lib/redact.ts`, `src/lib/redact.test.ts`.
- **Tests:** `DE 89 3704 …`, `DE89 3704 …`, `de 89 …`, the OCR variant `DE 8O 37O4 …` → one `[IBAN_1]`, with no
  `PHONE`. An amount such as `DE 12,50 €` must not match.
- **Verify:** `npm test`. Run the probe script again.
- **Risks:** false positives on text like "DE 12 345 678 90". Acceptable, because it is restored locally.

### P-13: submission-ready README
- **Change:**
  - fill in the clone URL (needs the real repo URL);
  - fill in the billing note (needs your console facts);
  - add a Team/Credits section with names, Tesseract.js, shadcn/ui, Firebase and the fonts;
  - turn the roadmap into §7 of this plan;
  - replace the "contributing" TODO with "Issues welcome";
  - remove the GIF TODO, or point it to the video;
  - ~~move `AUDIT_REPORT.md`, `FIX_LOG.md` and `audit-patches/` to `docs/audit/`~~ done: they were deleted (git history keeps them).
- **Files:** `README.md` (and moving files, which you do).
- **Verify:** `grep -n TODO README.md` → nothing. Open the README preview on GitHub.
- **Risks:** none.

### P-09: publish accuracy per route
- **Problem:** "Found in letter" and the routes are described but not measured. DevLab already scores the samples
  (`DevLab.tsx:60-85`). It scores the *raw* extraction, not `validate()`, and it doesn't record the time or
  `inferenceSource`.
- **Change:** in DevLab's `runAll`, also run `validate(result.data, ocr.text)` and record: deadline found *and*
  verified, amount verified, `result.source`, `result.ms`. Add the 6 fictional `docs/test-letters/*.png` with expected
  values. A new JSON file next to them would follow the same format as `samples.json`. Add a "Copy as Markdown table"
  button; it copies only scores, never text. Run it once per route in real Chrome, and paste the table into the README
  and Devpost.
- **Files:** `src/pages/DevLab.tsx`, `docs/test-letters/expected.json` (new), `README.md`.
- **Tests:** a pure scoring function, `scoreRow(expected, validated)`, in `src/lib/` with unit tests.
- **Verify:** `npm run dev` → `/dev` (DEV only) → run Route A, then Route B.
- **Risks:** the numbers may be unflattering. Publish them anyway; honest numbers build trust. Route B runs in DevLab
  without the consent dialog. That is acceptable: fictional samples, DEV only, still redacted (`DevLab.tsx:57`).

### P-06: "AI activity" panel (for judges)
- **Problem:** a judge sees one badge per result. There is no single view of "3 calls: 1 on-device (8.2 s),
  1 cloud after redaction (2.1 s, 4 items removed), 1 checklist on-device".
- **Change:**
  - a module-level, memory-only ring buffer in `src/lib/activityLog.ts`;
  - each entry is `{ feature, requestedRoute, inferenceSource, ms, charsSent, redactionCounts, at }`, with
    **no text fields**, enforced by the TypeScript type;
  - the hooks push an entry after each call;
  - a collapsible panel or a sheet in `AppLayout` lists the entries, with a "Clear" button;
  - it resets on reload.
- **Files:** `src/lib/activityLog.ts` (new), `src/components/ActivityPanel.tsx` (new), `useLetterAnalysis.ts`,
  `useExplain.ts`, the checklist hook, `AppLayout.tsx`, `privacy.invariants.test.ts`.
- **Tests:** unit-test the buffer limit and clear. **New invariant R10:** `activityLog.ts` must not import `redact`
  and must not use storage, and the entry type has no `string` field except `feature`/`requestedRoute`/
  `inferenceSource`. Implement it as a source scan like R3/R9.
- **Verify:** read a sample on both routes, then open the panel.
- **Risks:** someone later adds a text field. R10 guards against it.

### P-05: limited-use App Check tokens for AI Logic
- **Change:** `getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true })`. Then, in the
  console, turn on replay protection for Firebase AI Logic in "Unenforced" mode first, then "Enforced"
  ([docs](https://firebase.google.com/docs/ai-logic/app-check)). Also check the per-user request limit for the
  AI Logic API in the Google Cloud console quotas **[U]**: the exact name of the setting is not checked.
- **Files:** `src/lib/firebase.ts`.
- **Tests:** none possible in unit tests. Check manually: a cloud read still works on localhost with the debug token
  and on the hosted site.
- **Risks:** an extra token exchange on each request (more latency, and more reCAPTCHA Enterprise assessments, which
  may cost money **[U]**). The DEV debug-token flow with limited-use tokens is **[U]**. Test before enforcing.

### P-10: announce results and move focus to them
- **Change:** give the results heading in `Home.tsx` `tabIndex={-1}` and a ref. When the phase becomes `done`, focus
  it (`preventScroll` if scrolling is already handled). Also keep a polite live region mounted that says "Results
  ready: 2 deadlines, 1 needs checking". It contains counts only, no letter content.
- **Files:** `src/pages/Home.tsx` (maybe `StatusPanel.tsx`).
- **Tests:** a jsdom test: after the `done` dispatch, `document.activeElement` is the heading.
- **Verify:** keyboard and NVDA or ChromeVox, on a sample letter.
- **Risks:** focus jumping while the user is typing elsewhere is unlikely, because the user just started the analysis.

### P-08: relative deadlines from the date received
- **Problem:** for "innerhalb von 14 Tagen nach Zugang", the model computes a date or drops it. Either way, sample 03
  is never _Found in letter_.
- **Change:**
  - a pure `findRelativeDeadlines(text)` in `src/lib/dates.ts`. It matches `innerhalb (von )?N (Tagen|Wochen|Monaten)`,
    `binnen N …` and number words ("zwei Wochen").
  - When the letter contains one, the result card shows "Date you received this letter: [date input, default today]".
  - The app computes the date locally with date-fns `addDays`/`addWeeks`.
  - The result is shown as a deadline with a new check state, "Calculated from your date". It is still not
    "Found in letter".
  - The prompt is unchanged. The model's own computed date stays _Please verify_.
- **Files:** `src/lib/dates.ts`, `src/lib/validate.ts` (new `VerifyReason`), `ResultCard.tsx`, tests.
- **Privacy:** the received date stays in memory. If saved, only the resulting `dueDateIso` is stored, which is already
  allowed. No change to `firestore.rules`.
- **Tests:** parser cases, including "14 Tage nach Erhalt dieses Schreibens" and OCR errors such as "l4 Tagen". The
  date arithmetic crosses a month or year boundary.
- **Risks:** German "Zugang" rules (a letter counts as delivered 3 days after posting, the "Zugangsfiktion") are legal
  subtleties. Show a one-line hint ("Official letters often count as delivered 3 days after the posting date") and do
  not decide it for the user.

### P-07: Explain more on the device for English
- **Problem:** only letter reading shows the on-device path. Explain is always in the cloud, even for English.
- **Change:**
  - add `getExplainOnDevice()` in `models.ts`, with `ONLY_ON_DEVICE` and a fixed mode literal;
  - in `useExplain`, when `lang === "en"` and `nanoStatus() === "available"`, call it after
    `assertOnDeviceReady()`;
  - no consent dialog, and no `PREFER_*` mode;
  - on failure, show an error with a button to "Explain in the cloud instead". That button goes through the normal
    preview and approval flow, never automatically;
  - the German reply (`replyDe`) needs German output: Chrome docs list `de`, but this is **[U]** in Chrome 149. If
    German output is not supported, keep it as a cloud-only step;
  - Urdu and Arabic stay ONLY_IN_CLOUD.
- **Invariant impact, said plainly:** `CLAUDE.md` rule 1 says "only `extractOnDevice` may receive unredacted text".
  Two options:
  - **(a)** pass the *redacted* text to the on-device call as well. No rule changes, and slightly worse output.
    **Recommended.**
  - **(b)** amend rule 1 to "only ONLY_ON_DEVICE models may receive unredacted text". This needs your approval and a
    README update.

  R7 ("cloud functions imported only by their hooks") is not affected. R1 is not affected.
- **Files:** `models.ts`, `explain.ts`, `prompts.ts`, `useExplain.ts`, `ExplainPanel.tsx`, tests, README, CLAUDE.md.
- **Tests:** a hook test: Nano is available and the language is `en` → the device function is called, the cloud
  function is never called, and no preview is shown. Nano is unavailable → the preview is shown as today. The
  on-device call fails → no cloud call is made.
- **Risks:** the 9,216-token on-device limit. Long letters need the same 12,000-character cut as reading.

## 7. After the hackathon

- P-04: inline address redaction, with care for the authority's own address (which is not personal data).
- P-11: keyword cross-check for the letter type, plus a urgency hint from the number of days to the deadline.
- P-12: a stable deadline ID made from `dueDateIso` + `letterType` + amount (+ a sender hash). Older IDs stay as they are.
- P-16: rules hardening (a per-user document limit isn't possible in rules alone; pin `letterType`/`dueDateIso` on
  update).
- P-17: multi-page photo upload. P-22: PDF (new dependency, needs approval). P-23: HEIC (new dependency).
- P-18: red-flag hints. P-19: more letter types. P-20: account linking. P-21: interface translation.
- P-14 and P-15: small clean-ups.
- Split `Home.tsx`'s inline `ResultView`, and share the profile form between `ProfilePrompt` and `Settings`.

## 8. Rejected ideas

- **`PREFER_ON_DEVICE` for reading or Explain "for smoother fallback":** it silently sends unredacted text to the
  cloud. Hard constraint 1.
- **Automatically retrying in the cloud after an on-device timeout:** the user expected the letter to stay on the device.
  Hard constraint 2.
- **Storing the "Don't ask again" choice in `localStorage` across reloads:** it would outlive the reviewed profile and
  the user's attention. Keep it per page load.
- **Caching AI responses in the service worker for an offline demo:** it would write letter-derived content to Cache
  Storage. R2 forbids it.
- **Using the model's `piiSpans` on Route B by running a second cloud call to "find PII":** it would send unredacted
  text to find what to redact.
- **Logging an example of redacted text to analytics for debugging redaction:** placeholders plus context can still
  identify people. Rule 5 and R5.
- **Claiming "scam detection" or "verified letter":** LetterLens can't verify authenticity. Use "red flags" wording only (P-18).
- **Rewriting state into a global store (Redux/Zustand):** the hook state machines are tested and small. There is no
  benefit before the deadline.

## 9. Open questions

1. What are the submission deadline and team size, and the judging criteria from Devpost? These change the order in §5.
2. P-07: option (a) (redacted text on the device too, no rule change) or (b) (change `CLAUDE.md` rule 1)?
3. Can you test in Chrome 149 whether the Prompt API accepts German *output* (`expectedOutputs: [{ type: "text", languages: ["de"] }]`)?
4. What is the real public repository URL, and which billing plan does the project use (for P-13)?
5. Can you run `npm run test:rules` on a machine with Java 21+? It was not run here.
6. ~~Should the audit artifacts move to `docs/audit/` or be removed?~~ Removed.
