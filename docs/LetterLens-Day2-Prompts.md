# LetterLens — Claude Code Prompt Pack (Day 2 · Fri 27 Nov)

Copy-paste prompts for **Claude Code**, one phase at a time, covering Day 2 of the plan (D2.1–D2.9).
It works the same way as Day 1: plan mode, one phase per message, **you review `git diff` and commit yourself. Claude never commits.**

**Day 2 goal (plan §7):** upload → result card with source highlights, validation tags and route badge → add to calendar → save the deadline. **Both routes work end-to-end on the hosted URL.**

---

## Part A — Review of the Day 2 plan

I checked the Day 2 tasks against the architecture (§3), the code contracts (§4) and what Day 1 actually built. The prompts below fix these problems.

| # | Finding | Severity | Fixed in |
|---|---|---|---|
| 1 | **Route B sends the recipient's surname to the cloud.** Layer 2 redaction (model `piiSpans`) needs a local model, so it never runs on Route B. Layer 1 only matches the *full* profile name, so "Sehr geehrte Frau Khan" goes out unredacted. Fix: layer 1 also matches each name part, plus any name after Frau / Herr / Herrn. | **Privacy bug** | Phase 1 |
| 2 | **Cloud results quote the redacted text.** On Route B, `sourceQuote` comes back as "Beitragsnummer [ID_1]" and the summary can contain `[NAME_1]`. Validation then fails and highlights break. Fix: `restore()` every string in the cloud result *before* validating. | **Bug** | Phase 2 |
| 3 | **§4.4 validation misses the most common small-model error:** a real quote paired with the wrong date (it picked the letter date, or miscounted "within 14 days"), or a misread amount (55,08 → 5508). Fix: the date written inside the quote must equal `dateIso`, computed deadlines are flagged, and the amount must appear in its quote. | Gap | Phase 1 |
| 4 | **Highlights need positions in the *original* OCR text,** but matching runs on normalised text (lowercased, whitespace collapsed). Fix: the normaliser returns an index map back to the original. | Design gap | Phase 1 |
| 5 | **The Google Calendar link in D2.6 is wrong.** For all-day events the end date is exclusive, so `dates=20261215/20261215` creates a zero-length event, and it doesn't match the 9:00 `.ics`. Fix: use the timed form `20261215T090000/20261215T093000` for both. | **Bug** | Phase 1 |
| 6 | **The Google Calendar link sends text to Google.** That is a cloud transmission the privacy story doesn't mention. Fix: build event text only from metadata (title, sender, amount), run it through redaction, and never include `sourceQuote` or OCR text. | Privacy | Phase 1 |
| 7 | **`dueDate: Timestamp` on its own shifts dates across time zones.** `parseISO("2026-12-15")` gives local midnight. You're in UTC+5 and your users are in UTC+1, so the stored instant can display as 14 Dec. Fix: store `dueDateIso` as the source of truth, plus a Timestamp at 12:00 UTC for sorting. | **Bug** | Phase 5 |
| 8 | **Plan §4.6 still says `"ON_DEVICE"` / `"IN_CLOUD"`.** On Day 1 you confirmed the SDK values are `"on_device"` / `"in_cloud"`. | Consistency | Phase 5 |
| 9 | **The Firestore rules don't enforce "metadata only".** They only check ownership. Fix: `keys().hasOnly([...])` plus types and enums, so OCR text *can't* be stored. That's a strong point to show judges. | Improvement | Phase 5 |
| 10 | **D2.8's "test Route B in a normal Chrome profile" won't work on the same laptop.** Chrome flags and the downloaded Nano model are shared by every profile. Fix: a `?nano=off` switch that forces the no-Nano path. It can only make the app *more* cautious, because consent and redaction still apply. You can also use it for the video's "no Nano" scene. | Test gap | Phase 2 |
| 11 | **A Route A failure must never fall through to the cloud.** `availability()` can return `"available"` and the session can still fail (e.g. `NotSupportedError`). Fix: any Route A error opens the consent dialog. There is no automatic cloud retry. | Privacy | Phase 2 |
| 12 | **There's no redaction profile until Settings arrives on Day 3,** so real uploads would get no name redaction on Route B. Fix: `profile.ts` (localStorage get/set now, UI on Day 3), plus the fictional sample recipient for sample letters. | Gap | Phase 2 |
| 13 | **The `ics` package isn't needed.** A ~60-line pure function with tests handles floating 9:00 time, CRLF, UTF-8 line folding and the 3-day alarm. That's one less dependency, and it's fully tested. | Simplification | Phase 1 |
| 14 | **React StrictMode plus an async pipeline.** In dev, effects run twice and users double-click, which can cause duplicate model calls and stale results. Fix: give each run an ID and ignore stale results. | Minor | Phase 2 |

---

## Part B — Before you start

1. **Save this file** as `LetterLens-Day2-Prompts.md` in the repo root, next to the plan, and commit it. Phase 0 reads Part A from it.
2. Day 1 is committed and pushed, and `git status` is clean.
3. In Claude Code, run `/permissions`. The git write commands must still be listed under **Deny**.
4. Have your **Day 1 Phase 5 report** open. You paste parts of it into Phase 0.
5. **How to run each phase** (same as Day 1):
   - Start `claude` **inside** the `letterlens` folder.
   - Phases 1–6: press **Shift + Tab** until it shows **plan mode**, paste the prompt, read the plan, then approve it.
   - **One phase per message.** Wait for the report before pasting the next phase.
   - After each phase: run `npm run dev` and do the browser checks Claude lists → `git diff` → commit with the suggested message.
   - Running `/clear` between phases is fine. Every prompt re-reads what it needs.
6. **If Nano isn't available on your laptop:** build everything on Route B (use `?nano=off` once Phase 2 is done). Then run the Route A column of the test matrix (Part E) on the borrowed machine using the hosted URL.

**Human-only steps**

| When | You do |
|---|---|
| Before Phase 0 | Save + commit this file; clean working tree |
| After every phase | Browser check from Claude's report → `git diff` → commit |
| After Phase 5 | `firebase deploy --only firestore:rules` → open `/dev` → run the **rules self-test** (must say "permission-denied ✓") |
| After Phase 6 | `npm run build` → `firebase deploy --only hosting` → Part E test matrix on the hosted URL → commit + push → update the plan (Part F) |

**Time plan**

| Phase | What | Plan IDs | Time |
|---|---|---|---|
| 0 | Handover + orientation (read-only) | — | 15 m |
| 1 | Pure logic: dates, matching, validation, calendar, redaction upgrade + tests | D2.3, D2.6 | 75 m |
| 2 | Analysis pipeline, routing, consent logic, profile | D2.5 | 60 m |
| 3 | App shell, router, UploadPanel, status display | D2.1 | 60 m |
| 4 | ResultCard, SourceHighlighter, RouteBadge, ConsentDialog, PrivateModeButton | D2.2, D2.4, D2.5 | 120 m |
| 5 | Calendar buttons, Firestore deadlines, Deadlines page, rules | D2.6, D2.7 | 90 m |
| 6 | Privacy audit, build check, end-of-day report | D2.8, D2.9 | 45 m |
| — | Deploy + test matrix (you) | D2.8 | 45 m |

> **Cut rule for today:** if Phase 5 hasn't started by about 19:00, cut in this order: undo-on-delete → clipboard image paste → Google Calendar link (keep `.ics`) → nav count badge.
> **Never cut:** consent + redaction on Route B, validation tags, highlights, route badge.

---

## Part C — The prompts

### Phase 0 — Handover + orientation (read-only)

````text
<role>
You are a senior TypeScript/React engineer on LetterLens, a 5-day hackathon project. Today is Day 2 (Fri 27 Nov). You have no memory of Day 1; this prompt and the repository are your only context.
</role>

<context>
LetterLens is a Chrome web app for the #BuildHybridAI hackathon (category: Best Web/Chrome App). It turns official German letters into one clear next step for international students in Germany. Gemini Nano runs on-device through Firebase AI Logic hybrid inference; the cloud is used only after redaction and explicit user consent.
- Project rules: CLAUDE.md (binding).
- Plan: LetterLens-5-Day-Plan.md. Day 2 = section 7 (tasks D2.1–D2.9). Architecture = section 3. Code contracts = section 4.
- Today's prompt pack: LetterLens-Day2-Prompts.md. Part A lists review findings that today's phases fix.
If any of these files is missing, say so and continue with what exists.
</context>

<day1_handover>
Nano status on my laptop: [available / downloadable / unavailable + reason from chrome://on-device-internals]
Route A result: [X/5 deadlines, prompt version vN, avg model ms]
Route B result: [X/5 deadlines]
Carry-over to Day 2 (from the Day 1 Phase 5 report): [bullets]
Known broken / not fixed: [bullets or "none"]
</day1_handover>

<task>
This phase is READ-ONLY. Do not create, edit or delete any file. Do not install anything.
1. Read CLAUDE.md and .claude/settings.json. Then read LetterLens-5-Day-Plan.md sections 3, 4 and 7, and Part A of LetterLens-Day2-Prompts.md.
2. Read every file under src/ (including the shadcn components in src/components/ui), plus package.json, vite.config.ts, tsconfig*.json, components.json, firebase.json, firestore.rules (if present), public/samples/samples.json.
3. Run: `npm test`, `npm run build`, `npx oxlint`, `git status`, `git log --oneline -8`. Do not start the dev server.
4. Check whether each of these is in package.json: react-router, react-router-dom, lucide-react, date-fns, fastest-levenshtein, ics, sonner, next-themes, vitest.
5. In node_modules/firebase (the firebase/ai type declarations), find: (a) whether an `InferenceSource` constant or type is exported and its exact values; (b) the type that carries `inferenceSource` on a generateContent result. Quote the declaration lines with their file paths.
</task>

<constraints>
- Follow CLAUDE.md exactly. Never run git add, git commit, git push or any other git write command. They are blocked in .claude/settings.json; do not look for workarounds.
- Do not read .env or .env.local.
</constraints>

<output_format>
## 1. Rules I will follow
The git rules and every privacy rule from CLAUDE.md, in your own words, one line each.
## 2. Project state
Node version, test / build / lint results (last lines), git status, last commits.
## 3. Day 1 vs plan
Table: plan item (D1.x) | file(s) | done / partial / missing.
## 4. Exports I will build on
Exact names and signatures from: src/types.ts, src/lib/extract.ts, nano.ts, ocr.ts, redact.ts, firebase.ts, models.ts, schema.ts. Include the result type of extractOnDeviceRoute / extractInCloudRoute and the return type of nanoStatus().
## 5. Dependencies
Present / missing for the list in task step 4, with versions.
## 6. Part A findings
For each of the 14 findings: applies to this code? (yes / no / partly) + file:line evidence.
## 7. CLAUDE.md gaps for today
Proposed text additions to CLAUDE.md that today's work needs (e.g. consent before every cloud call, Firestore metadata-only). Text only; do not write the file.
## 8. Risks for today and questions
Bullets. If no questions, write "None".
</output_format>

<success_criteria>
No files changed. Every claim about the code references a real file and line.
</success_criteria>
````

**You check:** section 4 is accurate (later phases build on these names). If section 7 proposes useful CLAUDE.md additions, paste them into CLAUDE.md yourself and commit.

---

### Phase 1 — Core logic: dates, matching, validation, calendar, redaction upgrade

Use **plan mode**.

````text
<context>
Day 2 of LetterLens, Phase 1 of 6 (plan tasks D2.3 and the logic part of D2.6; fixes Part A findings 1, 3, 4, 5, 6, 13 in LetterLens-Day2-Prompts.md). Read CLAUDE.md first and follow it. Re-read src/types.ts, src/lib/redact.ts and src/lib/redact.test.ts.
This phase builds ONLY pure, unit-tested TypeScript: no React, no Firebase imports, no DOM APIs except where stated. The UI uses these modules in later phases.
</context>

<dependencies_approved>
Runtime: date-fns, fastest-levenshtein. Nothing else. Do NOT install the `ics` package (finding 13). Skip anything already installed.
</dependencies_approved>

<task>
<module id="1" file="src/lib/dates.ts">
Calendar dates in this app are "YYYY-MM-DD" strings meaning a LOCAL calendar day. Never round-trip them through UTC.
- parseIsoDate(iso: string): Date | null — strict YYYY-MM-DD at local midnight. Rejects "2026-02-30", "2026-1-5", "15.12.2026", "" (use a format round-trip check).
- toIsoDate(d: Date): string
- findGermanDates(text: string): string[] — every valid date in the text, as ISO strings, in order of appearance. Must recognise: "15.12.2026", "5.1.2027", "15.12.26" (two-digit year → 20xx), "15. Dezember 2026", "1. Februar 2027", "15 Dezember 2026", month names Januar…Dezember including "März" and "Maerz", and the abbreviations "Jan." "Feb." "Dez." etc. Ignore invalid dates such as 31.02.2026. Do not match numbers that are part of longer digit runs (IBANs, reference numbers).
- daysUntil(iso: string, now: Date): number — calendar days (differenceInCalendarDays); negative = overdue.
- formatDe(iso) → "15.12.2026"; formatLong(iso) → "Tue, 15 Dec 2026"; relativeLabel(days) → "today" | "tomorrow" | "in 12 days" | "yesterday" | "3 days overdue".
</module>

<module id="2" file="src/lib/textmatch.ts">
- normalizeWithMap(text: string): { norm: string; map: number[] } — NFC, lowercase, typographic quotes („ “ ” ‚ ‘ ’ « ») → plain quotes, en/em dashes → "-", every whitespace run (spaces, tabs, newlines, NBSP) → one space, trimmed. map[i] = index in the ORIGINAL text of norm[i].
- findQuote(quote: string, text: string): { start: number; end: number; exact: boolean; distance: number } | null — start/end index the ORIGINAL text (end exclusive).
  1. Empty quote after normalisation → null.
  2. Exact substring match on the normalised strings.
  3. Otherwise, only if the normalised quote is ≥ 8 chars: sliding window of the quote's length over the normalised text, distance() from fastest-levenshtein; accept the best window if distance ≤ floor(0.10 × quote length).
  Performance target: < 50 ms for a 6,000-char text and a 200-char quote. Add a test that times this loosely (< 500 ms, so CI noise doesn't break it).
</module>

<module id="3" file="src/lib/validate.ts">
Implements plan §4.4 plus two consistency checks (finding 3). Reuse the Extraction / deadline / amount types from src/types.ts. If their names differ from below, adapt and tell me.

  export type VerifyReason =
    | "quote_missing" | "quote_not_found"
    | "date_unparseable" | "date_out_of_range" | "date_mismatch" | "date_not_in_quote"
    | "amount_not_positive" | "currency_unknown" | "amount_not_in_quote";
  export interface TextSpan { start: number; end: number }          // ORIGINAL text indices, end exclusive
  export interface FieldCheck { ok: boolean; reasons: VerifyReason[]; span: TextSpan | null }
  export interface ValidatedDeadline extends Deadline { check: FieldCheck; daysLeft: number | null }
  export interface ValidatedAmount extends Amount { check: FieldCheck }  // currency normalised to "EUR" when recognised
  export interface ValidatedExtraction extends Omit<Extraction, "deadlines" | "amounts"> {
    deadlines: ValidatedDeadline[]; amounts: ValidatedAmount[]; noDeadlineFound: boolean; allOk: boolean;
  }
  export function validate(extraction: Extraction, ocrText: string, now: Date = new Date()): ValidatedExtraction
  export const REASON_TEXT: Record<VerifyReason, string>   // one short, plain-English sentence each (shown in tooltips)

Per deadline:
  a. parseIsoDate(dateIso) fails → date_unparseable (daysLeft null).
  b. Outside now − 365 days … now + 730 days → date_out_of_range.
  c. Empty sourceQuote → quote_missing; findQuote() returns null → quote_not_found; otherwise span = the match.
  d. Date consistency: d = findGermanDates(sourceQuote). If d is non-empty and none equals dateIso → date_mismatch. If d is empty → date_not_in_quote (the date was worked out, e.g. "innerhalb von 14 Tagen", so it always needs verifying). REASON_TEXT for this one: "This date isn't written in the letter — it was calculated. Please check it."
Per amount:
  e. value > 0 else amount_not_positive. Currency "EUR" / "€" / "Euro" (case-insensitive, trimmed) → "EUR"; anything else → currency_unknown.
  f. Quote checks as in (c). The value must also appear in the quote in German or English notation (55.08 → "55,08" or "55.08"; 40 → "40", "40,00" or "40.00"; 1234.5 → "1.234,50", "1234,50" or "1,234.50") else amount_not_in_quote.
Overall:
  - Deadlines sorted by date ascending; unparseable ones last. ok = reasons.length === 0.
  - noDeadlineFound = no deadlines. allOk = every check is ok.
  - Never drop a field because it failed (failed fields are shown with "Please verify"). Never mutate the input.
</module>

<module id="4" file="src/lib/labels.ts">
LETTER_TYPE_LABEL: Record<letterType, string> (e.g. broadcast_fee → "Broadcast fee (Rundfunkbeitrag)", residence_permit → "Residence permit (Ausländerbehörde)", health_insurance → "Health insurance (Krankenkasse)", tax → "Tax office (Finanzamt)", rent → "Rent (Miete)", utility → "Utilities (Stadtwerke)", other → "Other letter"). URGENCY_LABEL. formatAmount(value, currency) using Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }) when currency is EUR, otherwise "value currency".
</module>

<module id="5" file="src/lib/calendar.ts">
Hand-written; no `ics` dependency.
  export interface CalendarEvent { dateIso: string; title: string; description: string }
  export function buildEventText(input: { what: string; senderName?: string; letterType: string; amount?: { value: number; currency: string } | null; profile?: UserProfile }): { title: string; description: string }
  export function toIcs(e: CalendarEvent, now: Date = new Date(), uid: string = crypto.randomUUID()): string
  export function googleCalendarUrl(e: CalendarEvent): string
  export function icsFileName(dateIso: string, letterType: string): string   // "letterlens-broadcast_fee-2026-12-15.ics"
Rules:
- buildEventText (findings 6 + 11 privacy): uses ONLY what, senderName, the letter type label and the amount. Title ≤ 120 chars. Description ends with "Created with LetterLens — check the original letter." Run both strings through redact(text, { profile }).redacted before returning. Never include sourceQuote, OCR text or the summary.
- toIcs: RFC 5545. CRLF line endings only. BEGIN:VCALENDAR, VERSION:2.0, PRODID:-//LetterLens//EN, CALSCALE:GREGORIAN, METHOD:PUBLISH; one VEVENT with UID:<uid>@letterlens, DTSTAMP in UTC (…Z), DTSTART:YYYYMMDDT090000 and DTEND:YYYYMMDDT093000 as FLOATING local time (no Z, no TZID, so it's 9:00 in the user's own calendar), SUMMARY, DESCRIPTION, and a VALARM (ACTION:DISPLAY, DESCRIPTION:Reminder, TRIGGER:-P3D). Escape backslash, semicolon, comma and newlines in text values. Fold content lines longer than 75 OCTETS (UTF-8 bytes; ä/ö/ü/ß are 2 bytes) with CRLF + one space, and never split a multi-byte character.
- googleCalendarUrl (finding 5): https://calendar.google.com/calendar/render with URLSearchParams action=TEMPLATE, text, dates=YYYYMMDDT090000/YYYYMMDDT093000, details. No ctz, so it matches the floating .ics time.
</module>

<module id="6" file="src/lib/redact.ts (update)">
Finding 1: Route B has no local model, so layer 2 never runs there. Extend layer 1 and keep every existing behaviour:
  a. Name parts: after the full-name match, each whitespace-separated part of profile.fullName with ≥ 3 letters is also matched on its own as a whole word, case-insensitive → [NAME_n]. "Ayesha Khan" still becomes ONE placeholder; a lone "Khan" gets its own.
  b. Salutation names (no profile needed): one or two capitalised words directly after "Frau", "Herr" or "Herrn", optionally with a "Dr." / "Prof." title in between → [NAME_n]. The salutation word and the title stay. Must NOT match "Sehr geehrte Damen und Herren".
  c. JavaScript \b is not Unicode-aware (umlauts break it). Use lookarounds with the u flag, e.g. (?<![\p{L}\p{N}]) … (?![\p{L}\p{N}]), for every name/word rule.
  d. One Day 1 test documents "Frau Khan is NOT replaced by layer 1". Change it to assert that it IS replaced, and explain this intentional test change in the report. All other existing tests must pass unchanged.
</module>

<tests>
Colocated Vitest files: dates.test.ts, textmatch.test.ts, validate.test.ts, calendar.test.ts, plus additions to redact.test.ts. Use a fixed now = new Date(2026, 10, 27) (local). At minimum:
- dates: every format listed in module 1; 31.02.2026 ignored; a digit run inside "DE00 1234 5678 9012 3456 78" yields no date.
- textmatch: map round-trip (original.slice(start, end) contains the quote's words); multi-line quote matches text with different line breaks; 1–2 OCR typos still match; an invented sentence → null; short quote with a typo → null.
- validate: sample 01-style deadline 2026-12-15 with quote "bis zum 15.12.2026" → ok and span text correct; same quote with dateIso 2026-12-16 → date_mismatch; "innerhalb von 14 Tagen nach Datum dieses Schreibens" → date_not_in_quote with span found; 2029-01-01 → date_out_of_range; invented quote → quote_not_found; amount 5508 with quote "55,08 Euro" → amount_not_in_quote; 55.08 with currency "Euro" → ok and currency "EUR"; sample 05-style quote with two dates (31.01.2027 and 01.02.2027) and dateIso 2027-01-31 → ok; no deadlines → noDeadlineFound; input object not mutated (deep-equal before/after).
- calendar: no "\n" without a preceding "\r"; contains DTSTART:20261215T090000 and TRIGGER:-P3D; "a,b;c\\d" escaped correctly; a long umlaut summary folds so that no line exceeds 75 bytes and unfolding restores it exactly; Google URL contains the encoded dates range; buildEventText with an IBAN or reference number in `what` returns placeholders instead.
- redact: "Sehr geehrte Frau Khan," with the sample profile → "Sehr geehrte Frau [NAME_n],"; "Herrn Max Mustermann" without a profile → "Herrn [NAME_1]"; "Frau Dr. Schmidt" → "Frau Dr. [NAME_1]"; "Sehr geehrte Damen und Herren" unchanged; restore(redact(x)) === x for the full test letter.
</tests>
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- Pure modules only: no React, no Firebase, no console output of letter text.
- TypeScript: verbatimModuleSyntax is on (`import type` for types), no TS enums, no `any` (use `unknown` and narrow).
- Only the dependencies approved above.
- If a test fails, fix the code, not the test, unless the expectation itself is wrong; say which.
</constraints>

<verification>
Run `npm test`, `npm run build`, `npx oxlint`. All must pass.
</verification>

<output_format>
## Changes (per module: file + 2–3 lines)
## Test results (paste the Vitest summary)
## Decisions I made (type names adapted, edge cases, anything not specified)
## Known limitations (bullets; useful for the Devpost "Challenges" section)
## Suggested commit message (one line; do not run it)
</output_format>

<success_criteria>
All new modules are pure and covered by tests; the intentional redact test change is the only modified existing test; build and lint are clean.
</success_criteria>
````

**You check:** `npm test` is green. Read "Known limitations" and keep it for Devpost. Commit.

---

### Phase 2 — Analysis pipeline, routing and consent logic (no UI yet)

Use **plan mode**.

````text
<context>
Day 2 of LetterLens, Phase 2 of 6 (plan task D2.5 logic; fixes Part A findings 2, 10, 11, 12, 14 in LetterLens-Day2-Prompts.md). Read CLAUDE.md first and follow it. Re-read src/lib/extract.ts, nano.ts, ocr.ts, redact.ts, validate.ts, src/types.ts and src/pages/DevLab.tsx.
Architecture (plan §3): OCR on device → nanoStatus() → Route A (ONLY_ON_DEVICE) if "available"; otherwise a consent step → redact() → Route B (ONLY_IN_CLOUD) → validate() → result. This phase builds that flow as pure logic plus one React hook. No visible UI.
</context>

<task>
<module id="1" file="src/lib/profile.ts">
- getProfile(): UserProfile — reads localStorage key "letterlens.profile.v1" inside try/catch; returns {} if missing or invalid. setProfile(p: UserProfile): void (the Settings UI comes on Day 3).
- SAMPLE_RECIPIENT: UserProfile = { fullName: "Ayesha Khan", address: "Leopoldstraße 112\n80802 München" } — the fictional recipient of all sample letters.
- profileFor(input: AnalysisInput): UserProfile — SAMPLE_RECIPIENT for sample inputs, getProfile() for everything else.
- Replace the hard-coded DEV profile in DevLab.tsx with SAMPLE_RECIPIENT.
</module>

<module id="2" file="src/lib/nano.ts (update)">
Finding 10: add a test override. On module load, read the URL: "?nano=off" stores sessionStorage "letterlens.nanoOverride" = "off"; "?nano=on" removes it. When the override is active, nanoStatus() returns "unavailable" without touching LanguageModel. Export isNanoOverridden(): boolean so the UI can show a banner. Add a comment: this switch can only force the more cautious path (consent + redaction), never skip them. Keep the existing exports working.
</module>

<module id="3" file="src/lib/analysis.ts (pure, no React)">
Types:
  export type AnalysisInput =
    | { kind: "image"; image: Blob; name: string }
    | { kind: "text"; text: string }
    | { kind: "sample"; sampleId: string; imageUrl: string };
  export type ConsentReason = "unavailable" | "downloadable" | "downloading" | "device_error";
  export interface AnalysisResult {
    input: { kind: AnalysisInput["kind"]; sampleId?: string };
    text: string;                       // original OCR or pasted text (shown on screen, never sent raw)
    ocrConfidence: number | null;       // null for pasted text
    route: "A" | "B";
    source: "on_device" | "in_cloud";   // from the SDK's inferenceSource; use the SDK type if exported
    sourceMismatch: boolean;
    ms: { ocr: number | null; model: number };
    extraction: ValidatedExtraction;
    piiSpans: { text: string; kind: string }[];   // Route A only; memory only; used by redaction layer 2 on Day 3
    redactionCounts: Record<PiiKind, number> | null; // Route B only
    truncated: boolean;
  }
  export type AnalysisState =
    | { phase: "idle" }
    | { phase: "reading"; runId: number; progress: number | null }
    | { phase: "extracting"; runId: number; route: "A" | "B"; startedAt: number }
    | { phase: "needs_consent"; runId: number; reason: ConsentReason; text: string; redactedText: string; counts: Record<PiiKind, number>; deviceError?: string }
    | { phase: "done"; runId: number; result: AnalysisResult }
    | { phase: "error"; runId: number; message: string; retryable: boolean };
Functions:
  - decideRoute(status): { route: "A" } | { route: "consent"; reason: ConsentReason } — "available" → A; everything else → consent with that reason (unknown / no LanguageModel → "unavailable").
  - restoreExtraction(extraction, map): Extraction — deep copy; restore() applied to EVERY string field, including nested arrays and objects (finding 2). Numbers and enums untouched. Input not mutated.
  - analysisReducer(state, action) + action types. Every action carries runId; actions whose runId differs from the current state's runId are ignored (finding 14). approve/cancel actions are ignored unless phase is "needs_consent".
  - toUserError(err: unknown): { message: string; retryable: boolean } — friendly messages for: quota / 429 ("The cloud model is busy. Try again in a minute."), App Check / 403 ("Security check failed. Reload the page."), offline / network ("You're offline. Cloud mode needs internet."), on-device NotSupportedError ("The private model can't handle this text."), default ("Something went wrong."). Uses only error codes and messages, never letter content.
  - MIN_TEXT_CHARS = 40; MAX_DEVICE_CHARS = 12_000 (the on-device limit is 9,216 tokens including prompt and output).
</module>

<module id="4" file="src/hooks/useLetterAnalysis.ts">
API:
  const { state, analyze, approveCloud, cancel, reset, retry, retryOnDevice } = useLetterAnalysis();
  analyze(input: AnalysisInput): void
  approveCloud(opts?: { rememberForSession?: boolean }): void
  retryOnDevice(): void   // after the user enables private mode from the consent dialog: re-run Route A on the same text
Flow and rules (all must hold):
  1. New runId per analyze(); reset() and cancel() invalidate the current run. Results from older runs are ignored.
  2. Image or sample → runOcr (add an optional onProgress callback to ocr.ts via Tesseract's logger if it doesn't have one; non-breaking). Text input skips OCR.
  3. Fewer than MIN_TEXT_CHARS non-space characters → error "We couldn't read enough text. Try a flatter, brighter photo or paste the text." Nothing is sent anywhere.
  4. decideRoute(await nanoStatus()).
  5. Route A: extractOnDeviceRoute(text, truncated to MAX_DEVICE_CHARS → truncated: true). If Route A throws for ANY reason → needs_consent with reason "device_error" and deviceError = toUserError(err).message. NEVER call Route B without consent (finding 11).
  6. needs_consent: compute redact(text, { profile: profileFor(input) }) immediately so the dialog can show counts and the exact redacted text. The RedactionMap is held ONLY in a useRef keyed by runId. It is never put in reducer state, never logged, never persisted.
  7. Session consent: if approveCloud({ rememberForSession: true }) was used earlier in this page load, skip the dialog (module-level boolean, memory only, resets on reload). Redaction still always runs.
  8. Route B: extractInCloudRoute(redactedText) → restoreExtraction(data, map) → validate(restored, originalText). Clear the map ref when the run finishes.
  9. Source assertion: Route A must report "on_device" and Route B "in_cloud". Otherwise set sourceMismatch = true and console.warn a short message without any letter content.
  10. validate() runs on the ORIGINAL text for both routes.
  11. Never console.log letter text, redacted text, the map, the extraction or piiSpans.
</module>

<tests file="src/lib/analysis.test.ts">
decideRoute for all statuses; restoreExtraction restores placeholders in summaryEn, deadlines[].sourceQuote, deadlines[].what, amounts[].sourceQuote and actions[], leaves numbers alone, does not mutate input; reducer: stale runId ignored, approve outside needs_consent ignored, reset → idle; toUserError maps a 429-like error and an unknown error.
</tests>
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new dependencies. No UI components in this phase (the Dev Lab must still compile and work).
- No PREFER_ON_DEVICE / PREFER_IN_CLOUD for extraction, anywhere.
- TypeScript: `import type` for types, no TS enums, no `any`.
</constraints>

<verification>
`npm test`, `npm run build`, `npx oxlint` pass. Then trace in writing every code path that can reach extractInCloudRoute and confirm each one passes through approveCloud and redact().
</verification>

<output_format>
## Changes
## Cloud call-path trace (bullet per path: entry → … → extractInCloudRoute)
## Test results
## Needs a real browser (what I should check in the Dev Lab now)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** the call-path trace shows **one** path to the cloud, and it goes through consent and redaction. Commit.

---

### Phase 3 — App shell, router, UploadPanel, status display

Use **plan mode**.

````text
<context>
Day 2 of LetterLens, Phase 3 of 6 (plan task D2.1). Read CLAUDE.md first and follow it. Re-read src/App.tsx, src/main.tsx, src/pages/DevLab.tsx, src/hooks/useLetterAnalysis.ts, src/lib/analysis.ts, src/lib/nano.ts, src/lib/firebase.ts, public/samples/samples.json and the shadcn components in src/components/ui.
Today the app gets its real UI. The Dev Lab stays as a plain test page at /dev.
</context>

<dependencies_approved>
- `react-router` (v7; import from "react-router"), only if no router package is installed. If react-router-dom is already there, use it instead and say so.
- shadcn components: select tooltip checkbox alert skeleton separator collapsible. Use `npx shadcn@latest add --help` to find the non-interactive flags. List every package they pull in. If shadcn wants to overwrite vite.config.ts, tsconfig or existing components, stop and tell me.
Nothing else.
</dependencies_approved>

<task>
1. Routing: "/" → Home, "/deadlines" → Deadlines (placeholder page saying "Coming in Phase 5" for now), "/dev" → existing Dev Lab, lazy-loaded with React.lazy and not linked in the nav. Check firebase.json has the SPA rewrite to /index.html and report it.
2. Layout (src/components/AppLayout.tsx): header with "LetterLens" + tagline "Don't just translate the letter. Know what to do.", nav (Home, Deadlines), an empty right-hand slot for the private-mode status (filled in Phase 4), sonner <Toaster />, main max-w-6xl with padding. Readable at 375 px width. When isNanoOverridden() is true, show a thin banner: "Test mode: simulating a device without Gemini Nano (?nano=on to turn off)".
   If src/components/ui/sonner.tsx imports next-themes, it works without a provider; don't add a ThemeProvider.
3. App start: call ensureSignedIn() once (it already shares a promise). Keep the Day 1 missing-env error screen working.
4. src/lib/image.ts: prepareImage(file: Blob): Promise<Blob> — if the longest side is > 2400 px, downscale to 2400 px with createImageBitmap (EXIF orientation respected) and a canvas, output PNG; otherwise return the original. Pure browser code; no dependencies.
5. src/components/UploadPanel.tsx with shadcn Tabs: "Photo" | "Paste text" | "Try a sample". Calls onSubmit(input: AnalysisInput).
   - Photo: drag-and-drop zone + file picker. Accept image/jpeg and image/png only, max 15 MB. Other types get a clear message (HEIC: "iPhone photos: export as JPEG first."). Show a thumbnail (object URL, revoked on change and unmount). Keyboard-accessible (Enter/Space opens the picker; visible focus ring). Run prepareImage before submitting. Optional, only if under ~15 lines: paste an image with Ctrl+V.
   - Paste text: textarea, character count, "Read letter" disabled below MIN_TEXT_CHARS.
   - Try a sample: shadcn Select fed from /samples/samples.json (label + one-line description), sample image preview with a visible "SAMPLE" label, "Read sample letter" button.
   - Under the panel, a muted privacy line with a lock icon: "Your letter is read on this device. Nothing is sent unless you approve it."
6. src/pages/Home.tsx: UploadPanel → useLetterAnalysis().analyze. A StatusPanel component shows the current phase:
   - reading: "Reading the letter…" + shadcn Progress when OCR progress is known.
   - extracting A: "Understanding it on your device…" + elapsed seconds counter + muted note "Can take ~20 s on laptops without a GPU".
   - extracting B: "Asking Gemini in the cloud (personal details removed)…".
   - error: shadcn Alert with the message + "Try again" when retryable.
   - done: a clearly marked placeholder where ResultCard goes in Phase 4. In DEV builds only (import.meta.env.DEV), a <details> with the validated extraction as formatted JSON. Rendering it on screen is fine; console logging is not.
   - needs_consent: placeholder text "Consent dialog comes in Phase 4" plus two temporary DEV-only buttons "Approve" / "Cancel" wired to approveCloud / cancel so the flow can be tested today.
   - Low OCR confidence (< 60): inline warning "This photo is hard to read. Retake it flat and bright, or paste the text." The flow continues.
   - "Read another letter" button → reset().
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- Don't restyle or restructure the Dev Lab beyond the import/route change.
- Use shadcn components + Tailwind + lucide-react icons. Never use alert(), confirm() or prompt().
- Accessibility: every input has a label; buttons are real <button>s; colour is never the only signal.
- No Explain more, no checklist, no Settings page (Day 3).
</constraints>

<verification>
`npm test`, `npm run build`, `npx oxlint` pass.
</verification>

<output_format>
## Changes
## Packages added (with versions)
## Manual check in the browser (numbered steps: sample on Route A, sample with ?nano=off, pasted text, a real phone photo, a .heic or .pdf file rejected, 375 px width)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** open `http://localhost:5173/?nano=off` → choose a sample → the temporary Approve button → JSON appears. Then try `/?nano=on` with Nano available. Commit.

---

### Phase 4 — Result UI: ResultCard, SourceHighlighter, RouteBadge, ConsentDialog, PrivateModeButton

Use **plan mode**. This is the most visible phase of the day: it's what judges and the video will show.

````text
<context>
Day 2 of LetterLens, Phase 4 of 6 (plan tasks D2.2, D2.4, the UI part of D2.5). Read CLAUDE.md first and follow it. Re-read src/pages/Home.tsx, src/components/AppLayout.tsx, src/hooks/useLetterAnalysis.ts, src/lib/analysis.ts, src/lib/validate.ts, src/lib/labels.ts, src/lib/dates.ts, src/lib/nano.ts and the shadcn components in src/components/ui.
Product promise: "Private by default. Powerful when you need it." The UI must make it obvious WHERE the letter was read and WHY each field can be trusted.
</context>

<task>
1. src/hooks/useNano.ts — shared Nano state: { status, progress, enable(), refresh() }. Refresh on mount, on window focus / visibilitychange, and after a download finishes. enable() calls enablePrivateMode(onProgress); it must be triggered directly from a click (Chrome requires a user gesture for the model download).

2. src/components/PrivateModeButton.tsx (in the header slot from Phase 3):
   - available → green pill, Lock icon, "Private mode on".
   - downloadable → button "Enable private mode" → enable() → shadcn Progress with % → success toast "Private mode ready" → refresh().
   - downloading → "Downloading private model… N%".
   - unavailable → muted "Private mode not available" + Tooltip: "Needs Chrome 149+ on desktop, ≥ 22 GB free disk, and a GPU with > 4 GB VRAM or 16 GB RAM with 4+ CPU cores. LetterLens will ask before using the cloud."

3. src/components/RouteBadge.tsx({ source, mismatch, size? }):
   - "on_device" → Lock icon + "On-device", green. Tooltip: "Gemini Nano read this letter on your device. Nothing was sent."
   - "in_cloud" → Cloud icon + "Cloud · details removed", blue/neutral. Tooltip: "Your device couldn't run the private model, so personal details were removed and the rest was sent to Gemini in the cloud, with your approval."
   - mismatch → red warning badge "Route mismatch — please report".
   - The badge ALWAYS reflects result.source (the SDK's inferenceSource), never the route the app intended.

4. src/components/ResultCard.tsx({ result, activeField, onSelectField, deadlineActions? }):
   - Header: letter-type chip (LETTER_TYPE_LABEL), sender, urgency (colour + icon + text), RouteBadge, "read in N.N s".
   - Summary (summaryEn).
   - Deadlines: each row is a <button> (aria-pressed when active) showing formatDe(date), formatLong(date), relativeLabel(daysLeft) (red when overdue, amber ≤ 7 days), and `what`. Check tag: green Check "Found in letter" when ok, amber Alert icon "Please verify" otherwise, with a Tooltip listing REASON_TEXT for each reason. Leave a `deadlineActions(deadline)` render slot for Phase 5's calendar/save buttons.
   - Amounts: formatAmount + the same check tag; clickable like deadlines.
   - Actions: a simple numbered list.
   - noDeadlineFound → Alert "No deadline found — check the letter manually."; truncated → muted note "Only the first part of this long letter was read on-device."
   - Everything shown comes from the validated extraction. Never invent or fill in fields.

5. src/components/SourceHighlighter.tsx({ text, activeSpan }):
   - Heading "Letter text" with a Lock icon and "stays on this device".
   - whitespace-pre-wrap, readable font size, max height with internal scroll.
   - Render before / <mark> / after for the active span. On change, scrollIntoView({ block: "center" }) on the mark, smooth unless prefers-reduced-motion.
   - If the active field has no span: show "This field couldn't be found in the letter text — please verify it."

6. Layout on Home when done: two columns ≥ lg (ResultCard left; SourceHighlighter right, sticky); stacked below lg, where clicking a field also scrolls the letter panel into view. Clicking a field sets activeField → its check.span is highlighted. "Read another letter" resets.

7. src/components/ConsentDialog.tsx (shadcn Dialog), open when phase === "needs_consent"; replaces Phase 3's temporary DEV buttons:
   - Title by reason: unavailable "Private mode isn't available on this device"; downloadable "Private mode needs a one-time download"; downloading "Private mode is still downloading"; device_error "The private model ran into a problem" (+ deviceError in muted text).
   - Body: "Nothing has been sent yet. To continue now, LetterLens will remove personal details and send the rest to Gemini in the cloud."
   - Removed-details summary from counts, e.g. "Removed: 1 name, 2 address lines, 1 IBAN, 2 reference numbers" (hide zero counts). If all counts are 0: "We didn't find personal details to remove. Check the text below before sending."
   - Collapsible "See exactly what will be sent" showing redactedText with every [PLACEHOLDER] visually highlighted.
   - Checkbox "Don't ask again until I reload".
   - Buttons: primary "Remove details & continue" → approveCloud({ rememberForSession }); secondary "Cancel" → cancel(). Only for downloadable: tertiary "Enable private mode instead" → useNano().enable() (click handler), then retryOnDevice() when status becomes "available".
   - Escape / overlay click / close = Cancel. Initial focus on the primary button; focus is trapped while open.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new npm dependencies. If you need another shadcn component, add it via the shadcn CLI and list it.
- No Explain more, checklist or Settings (Day 3). UI text in English.
- Accessibility: real buttons, visible focus, aria-pressed for the active field, tooltips reachable by keyboard, colour never the only signal.
- Never use alert(), confirm() or prompt(). Never console.log letter text, redacted text or extraction content.
</constraints>

<verification>
`npm test`, `npm run build`, `npx oxlint` pass.
</verification>

<output_format>
## Changes
## Manual check in the browser
Numbered steps covering: each of the 5 samples on Route A (or note "needs Nano machine"); each sample with ?nano=off → consent dialog → "See exactly what will be sent" contains no "Ayesha", "Khan", "Leopoldstraße", IBAN or Beitragsnummer → approve → cloud badge; Cancel → DevTools Network shows no request to *.googleapis.com; clicking every field highlights the right sentence; sample 03 shows "Please verify" with the calculated-date reason; 375 px layout.
## Screens to capture for the README later (list)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** the "See exactly what will be sent" text for all 5 samples. If any personal detail survives, paste it into the Part D debugging prompt before moving on. Commit.

---

### Phase 5 — Calendar buttons, Firestore deadlines, Deadlines page, rules

Use **plan mode**.

````text
<context>
Day 2 of LetterLens, Phase 5 of 6 (plan tasks D2.6 UI and D2.7; fixes Part A findings 7, 8, 9). Read CLAUDE.md first and follow it. Re-read src/lib/firebase.ts, calendar.ts, validate.ts, labels.ts, dates.ts, redact.ts, profile.ts, src/components/ResultCard.tsx, src/pages/Deadlines.tsx, firebase.json and firestore.rules (if present). Plan §4.6 describes the Firestore model; this prompt supersedes it where they differ.
Privacy rule: Firestore stores deadline METADATA ONLY. Never OCR text, images, redaction maps, explanations, sourceQuotes, summaries, actions or piiSpans.
</context>

<task>
1. src/lib/deadlines.ts
   - Data model at users/{uid}/deadlines/{id}:
       title: string (≤ 120)          letterType: one of the schema's letterType enum
       senderName: string (≤ 100)     dueDateIso: "YYYY-MM-DD"  (source of truth for display; finding 7)
       dueDate: Timestamp             (12:00 UTC of dueDateIso; used only for ordering)
       amount: { value: number; currency: string } | null
       status: "open" | "done"        inferenceSource: "on_device" | "in_cloud"   (finding 8)
       createdAt: Timestamp (serverTimestamp)
   - PURE (no Firebase import, unit-tested): toDeadlineData({ deadline, extraction, source, profile }) → every field above except dueDate and createdAt. Title from buildEventText(...).title; senderName trimmed and passed through redact(...).redacted; amount = first amount with value > 0, else null. deadlineId(data) → `${dueDateIso}_${letterType}_${fnv1a(title)}`, so saving the same deadline twice overwrites instead of duplicating.
   - Firebase layer: a FirestoreDataConverter; saveDeadline(uid, data) (adds dueDate + createdAt, setDoc with the deterministic id); watchDeadlines(uid, onChange, onError) → unsubscribe (onSnapshot, orderBy("dueDateIso")); setStatus(uid, id, status); deleteDeadline(uid, id) returning the deleted data for undo; restoreDeadline(uid, id, data), which writes a NEW createdAt via serverTimestamp() because a restore is a create under the rules.
   - src/lib/deadlines.test.ts: output keys are exactly the allow-list; an IBAN or "Beitragsnummer 512 345 678" inside `what` never reaches title; id is stable for equal input and differs for a different date; amount null when there are no amounts.

2. firestore.rules (finding 9). Ownership + schema validation; everything else denied:
   - read, delete: request.auth.uid == uid.
   - create: owner AND data.keys().hasOnly([allow-list]) AND hasAll([all fields except amount]) AND types/enums/lengths as in the model AND dueDateIso matches '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND (amount == null OR (amount.keys().hasOnly(['value','currency']) AND amount.value is number AND amount.value > 0 AND amount.currency is string)) AND createdAt == request.time.
   - update: same validation on request.resource.data AND createdAt unchanged.
   - Header comment: "Metadata only. Letter text, images, redaction maps and explanations cannot be stored: hasOnly() rejects any other field."
3. firebase.json: add "firestore": { "rules": "firestore.rules" } without changing the hosting config. Show the diff in the report.

4. src/components/CalendarButtons.tsx({ deadline, extraction, profile }):
   - "Download .ics" → Blob(type "text/calendar;charset=utf-8") with icsFileName; revoke the object URL after the click.
   - "Google Calendar" → opens googleCalendarUrl in a new tab (rel="noopener noreferrer"), with a muted hint underneath: "Sends only the title and date to Google."
   - Both are disabled for deadlines with date_unparseable.
5. src/components/SaveDeadlineButton.tsx: ensureSignedIn() → saveDeadline. Then: toast "Saved to Deadlines" with a "View" action (navigate to /deadlines); the button becomes "Saved ✓" (disabled). If the deadline isn't ok: toast "Saved. Remember to verify the date." Errors: permission-denied → "Couldn't save. Please reload the page."; other → toUserError().
6. Wire both into ResultCard's deadlineActions slot.

7. src/pages/Deadlines.tsx (replaces the placeholder):
   - Live list via watchDeadlines; Skeleton while loading; empty state with a link to Home.
   - Sections "Open" (date ascending) and "Done". Each item: formatDe + relativeLabel (red overdue, amber ≤ 7 days), title, sender, formatAmount, letter-type chip, small RouteBadge, Checkbox to toggle done, .ics button, delete button.
   - Delete removes immediately and shows a toast with "Undo" → restoreDeadline. No confirm dialogs.
   - Footer: "Saved anonymously in this browser. Only the date, title, sender and amount are stored — never the letter."
   - Optional, if it stays small: open-deadline count next to "Deadlines" in the nav.

8. Dev Lab (DEV builds only): a "Firestore rules self-test" button that tries to write a deadline document with an extra field `ocrText: "test"` and shows "permission-denied ✓" when the write is rejected, or "RULES NOT DEPLOYED ✗" when it succeeds (then deletes the test doc).
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- Do NOT run firebase deploy. I deploy the rules and hosting myself.
- No new dependencies. No Firestore offline persistence today (Day 3).
- The only code that writes to Firestore is src/lib/deadlines.ts (plus the DEV-only self-test).
</constraints>

<verification>
`npm test`, `npm run build`, `npx oxlint` pass.
</verification>

<output_format>
## Changes
## firestore.rules (full file) and firebase.json diff
## My steps after this phase (exact commands + what to click; include the rules self-test and a check in the Firebase console that a saved doc has only the allowed fields)
## Plan §4.6 corrections to copy into LetterLens-5-Day-Plan.md
## Suggested commit message (do not run it)
</output_format>
````

**Then you:** `firebase deploy --only firestore:rules` → `/dev` → rules self-test shows **permission-denied ✓** → save a sample deadline → reload 3× (same uid, deadline still there) → commit.

---

### Phase 6 — Privacy audit, build check, end-of-day report

Use **plan mode**.

````text
<context>
End of Day 2 of LetterLens, Phase 6 of 6 (plan tasks D2.8 preparation and D2.9). Read CLAUDE.md first and follow it. Tonight I deploy to Firebase Hosting and test both routes on the hosted URL. Before that, verify the privacy promise in the code itself.
</context>

<task>
1. Privacy audit. For each rule, give file:line evidence and PASS / FAIL:
   a. Every path to extractInCloudRoute goes through approveCloud and redact() (list each call site).
   b. No extraction model uses PREFER_ON_DEVICE or PREFER_IN_CLOUD (grep src/).
   c. No console.* call outputs letter text, redacted text, a RedactionMap, an extraction or piiSpans (grep `console\.` across src/ and check each hit).
   d. localStorage / sessionStorage hold only the profile and the nano override (grep both).
   e. Firestore writes happen only in src/lib/deadlines.ts (plus the DEV-only self-test), using the toDeadlineData allow-list; firestore.rules enforces hasOnly().
   f. The Google Calendar URL is built only from buildEventText output.
   g. The redaction map never leaves useLetterAnalysis' ref and is cleared after each run.
   h. The App Check debug token is enabled only on localhost; `git ls-files` (read-only) shows no .env / .env.local / token files.
   i. RouteBadge reads result.source, not the intended route.
   Fix a FAIL directly only if the fix is under ~10 lines; otherwise stop and describe it.
2. Production build: `npm run build`; report the size of each JS chunk. Confirm the Dev Lab and Tesseract are in separate chunks (not in the main bundle). If the main chunk is > 800 kB, propose (don't implement) the next split.
3. README: add a short "Testing on one machine" section: `?nano=off` forces the no-Nano path (consent + redaction + cloud); `?nano=on` turns it off. Change nothing else in the README.
4. Write my end-of-day report.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- Do not run firebase deploy.
- No new dependencies. No refactors beyond audit fixes.
</constraints>

<verification>
`npm test`, `npm run build`, `npx oxlint` pass.
</verification>

<output_format>
## Privacy audit (table: rule | evidence | PASS/FAIL | fix)
## Build (chunk sizes)
## Day 2 status vs plan (table D2.1–D2.9: done / partial / not done + one-line note)
## Progress log entry (one paragraph for plan §19)
## Decisions log rows (markdown rows for plan §16)
## Carry-over to Day 3 (bullets; note anything that affects D3.1 redaction layer 2 and D3.2 RedactionPreview)
## Suggested commit message (do not run it)
</output_format>
````

**Then you:** `npm run build` → `firebase deploy --only hosting` → run **Part E** on the hosted URL → `git add .` → `git commit -m "<suggested message>"` → `git push` → update the plan (Part F).

---

## Part D — Reusable prompts

### D1. Debugging (any time something breaks)

````text
<context>
LetterLens, Day 2, Phase [N], task [D2.x]. Read CLAUDE.md and follow it.
</context>

<problem>
What I did: [steps, incl. route (A / B / ?nano=off) and which sample]
What I expected: [expected]
What happened: [actual]
Error text (full, with tokens/keys removed): [paste]
Files I think are involved: [optional]
</problem>

<task>
1. List the 2–3 most likely causes, most likely first, with the evidence for each (file:line).
2. Propose the smallest fix. Show the plan and wait for my "go" before editing.
3. After the fix, run npm test, npm run build and npx oxlint.
</task>

<constraints>
Never run git write commands. Don't refactor unrelated code. Don't add dependencies without asking. Never weaken a privacy rule to make something work. If the fix touches redaction, consent or Firestore, say so explicitly.
</constraints>
````

### D2. UI fix from a screenshot

Drag the screenshot into the Claude Code terminal, then:

````text
<context>
LetterLens, Day 2. Read CLAUDE.md and follow it. The attached screenshot shows [page / component] at [width] px.
</context>

<problem>
[What looks wrong, e.g. "badge wraps under the sender on mobile", "highlight panel doesn't scroll to the mark"]
</problem>

<task>
Find the component and Tailwind classes responsible, propose the smallest change (show the diff), wait for my "go", then apply it and run npm run build and npx oxlint.
</task>

<constraints>
Never run git write commands. shadcn + Tailwind only; no new dependencies; don't restyle unrelated components.
</constraints>
````

---

## Part E — End-of-day test matrix (hosted URL)

Run this on `https://letterlens-xxxx.web.app`. Route A needs the Nano machine; Route B uses `?nano=off` (any machine). Record ✅ / ❌.

| # | Check | Route A | Route B |
|---|---|---|---|
| 1 | Samples 01, 02, 04: correct deadline with ✓ "Found in letter" | | |
| 2 | Sample 03: date shown with ⚠ "Please verify" (calculated date) | | |
| 3 | Sample 05: reply date 31.01.2027 listed; amount 40,00 € | | |
| 4 | Clicking each deadline/amount highlights the right sentence | | |
| 5 | Badge: 🔒 On-device / ☁ Cloud · details removed, tooltip correct | | |
| 6 | DevTools → Network, filter `googleapis`: **no AI request** during Route A extraction | | n/a |
| 7 | Consent dialog appears; "See exactly what will be sent" has no Ayesha / Khan / Leopoldstraße / IBAN / reference no. | n/a | |
| 8 | Cancel in consent dialog → no AI request in Network | n/a | |
| 9 | Paste-text input works | | |
| 10 | Real phone photo of a printed sample reads correctly | | |
| 11 | `.ics` imports into Google Calendar / Outlook at 9:00 with a 3-day reminder | | |
| 12 | Google Calendar link opens with the right date at 9:00 | | |
| 13 | Save → appears on Deadlines; reload 3× → still there | | |
| 14 | Toggle done; delete + Undo | | |
| 15 | Fresh Chrome profile with no flags (judge view): sample works via consent → cloud | n/a | |
| 16 | 375 px width readable (DevTools device toolbar) | | |
| 17 | `/dev` rules self-test (localhost): permission-denied ✓ | | |

**Exit criteria (plan §7):** rows 1–8 and 13 pass on both routes.

---

## Part F — Plan updates for tonight

Paste these into `LetterLens-5-Day-Plan.md`.

**§4.6 correction:** `inferenceSource: "on_device" | "in_cloud"`; add `dueDateIso: string` (source of truth) and note `dueDate` = 12:00 UTC Timestamp, used for ordering only. Rules now validate the schema with `hasOnly()`.

**§16 Decisions log rows:**

| Date | Decision | Why |
|---|---|---|
| 27 Nov | Redaction layer 1 also covers name parts + names after Frau/Herr/Herrn | Route B has no local model, so layer 2 never runs there |
| 27 Nov | Cloud results are `restore()`d before validation | Quotes from redacted text would never match the original |
| 27 Nov | Validation checks the date and amount *inside* the quote; computed dates are always "Please verify" | Catches the most common small-model errors |
| 27 Nov | `.ics` written by hand (floating 9:00, 3-day alarm); `ics` package dropped | One less dependency, fully tested |
| 27 Nov | Google Calendar link carries metadata only | The link sends its text to Google |
| 27 Nov | Firestore stores `dueDateIso` + noon-UTC Timestamp | Avoids off-by-one dates across time zones |
| 27 Nov | Firestore rules enforce a metadata-only schema | The privacy promise is enforced server-side |
| 27 Nov | `?nano=off` test switch | Flags and the model are shared across Chrome profiles; the switch can only force the more cautious path |
| 27 Nov | Route A errors never fall through to the cloud | Every cloud call needs consent |

**§18 Status board:** D2 → ✅ (or 🟨 + note). **§19 Progress log:** paste Phase 6's entry.
