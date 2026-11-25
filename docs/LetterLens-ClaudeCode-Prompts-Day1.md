# LetterLens — Claude Code Prompt Pack (Day 1)

Copy-paste prompts for **Claude Code**, one phase at a time, to start development of LetterLens.
They follow the Day 1 guide, fix the problems found in the review below, and keep **all git commits with you**.

---

## Part A — Review of the Day 1 guide and starter

| # | Finding | Severity | Fixed in |
|---|---|---|---|
| 1 | **Anonymous sign-in creates a new user on every reload.** `ensureSignedIn()` checks `auth.currentUser` before Firebase has restored the saved session, so it's always `null` at startup. React StrictMode also runs the effect twice, so two sign-ins can race. Result: saved deadlines "disappear" after reload on Day 2. Fix: `await auth.authStateReady()` + a single shared promise. | **Bug** | Phase 1 |
| 2 | **Dev Lab Route B sends unredacted text to the cloud**, which breaks rule 1 in `CLAUDE.md`. Claude Code will either refuse, or "fix" it in an unplanned way. Fix: pull redaction layer 1 (regex + user profile) forward from D2.5 and route Dev Lab Route B through it. | **Rule conflict** | Phase 2 |
| 3 | **On-device schema may be rejected.** The SDK passes `promptOptions` straight to Chrome's `session.prompt()`. A Firebase `Schema` serializes with a non-standard `"nullable": false` on every field. Chrome expects plain JSON Schema. Fix: build a plain JSON Schema for `responseConstraint` (keep `Schema` for the cloud). Not confirmed on a real Nano, so Phase 1 makes it switchable. | **Likely issue** | Phase 1 |
| 4 | Missing `.env.local` values fail with a vague Firebase error. Fix: check required env vars at startup and show a clear message. | Minor | Phase 1 |
| 5 | The guide doesn't mention `CLAUDE.md` and `.claude/settings.json`. Commit both in Step 3.2 so the no-commit rule travels with the repo. | Minor | Part B |
| 6 | `npx shadcn@latest init` is interactive, so Claude Code may hang on it. Fix: Claude checks `--help` first and uses the non-interactive flags. | Minor | Phase 5 |
| 7 | The guide has no automated tests. Redaction and validation are the parts judges will question, so add **Vitest** (one dev dependency) with unit tests for `redact.ts`. | Improvement | Phase 2 |

Everything else in the guide checks out against `firebase@13.4.0`: inference modes, `result.response.inferenceSource` (`"on_device"` / `"in_cloud"`), `initializeDeviceModel()` needing a click, and the model names.

---

## Part B — Before you start

**1. Put the rule files in the project root** (they're already in the updated starter zip):
- `CLAUDE.md`: project context + **"never commit/push"** rule
- `.claude/settings.json`: **hard-blocks** `git commit`, `git push`, `git add`, merge, rebase, reset, tag, `gh pr create`, and reading `.env.local`

**2. Verify the block works.** In Claude Code, in the project folder, run:
```
/permissions
```
The git commands must be listed under **Deny**. If they aren't, Claude Code isn't reading the settings file: make sure you started `claude` **inside** the `letterlens` folder.

**3. How to run each phase**
- Start Claude Code in the `letterlens` folder: `claude`
- For phases that change code (1, 2, 4, 5), press **Shift + Tab** until it shows **plan mode**, paste the prompt, read the plan, then approve.
- **One phase per message.** Wait for the report before pasting the next phase.
- After each phase **you** review the changes (`git diff`) and commit yourself, using the commit message Claude suggests.
- If the conversation gets long, run `/clear` between phases. Each prompt is written to work in a fresh session.

**4. Human-only steps** (Claude Code can't do these: they're browser/console work)

| When | You do | Guide step |
|---|---|---|
| Before Phase 0 | Chrome 149+, enable the flag, start the Nano download | Step 1 |
| Before Phase 0 | Node 20.19+ / 22.12+, unzip the starter, `npm install` | Step 2 |
| After Phase 2 | Create the GitHub repo, first commit + push, Apache-2.0 license | Step 3 |
| After Phase 2 | Firebase project, products, `.env.local`, `firebase init hosting` | Step 4 |
| After Phase 2 | reCAPTCHA Enterprise key, App Check, register the debug token | Step 5 |
| After Phase 5 | `firebase deploy --only hosting`, commit + push | Step 10 |

---

## Part C — The prompts

### Phase 0 — Orientation (read-only, no changes)

````text
<role>
You are a senior TypeScript/React engineer joining the LetterLens project for a 5-day hackathon. Today is Day 1.
</role>

<context>
LetterLens is a Chrome web app for the #BuildHybridAI hackathon. It reads official German letters for international students in Germany. Gemini Nano runs on-device through Firebase AI Logic hybrid inference; the cloud is used only after redaction and user consent.
The project rules are in CLAUDE.md. The 5-day plan is LetterLens-5-Day-Plan.md and today's guide is LetterLens-Day1-Guide.md (if those two files aren't in the repo, say so and continue with CLAUDE.md).
</context>

<task>
This phase is READ-ONLY. Do not create, edit or delete any file.
1. Read CLAUDE.md completely, then .claude/settings.json.
2. Read every file in src/, plus package.json, vite.config.ts, tsconfig*.json, .env.example, public/samples/samples.json.
3. Run: `node -v`, `npm run build`, `npx oxlint`. Do not run `npm run dev`.
4. Run `git status` (read-only) to see the repo state.
</task>

<constraints>
- Follow CLAUDE.md exactly. In particular: never run git commit, git push, git add or any other git write command. These are also blocked in .claude/settings.json; do not try workarounds.
- Do not read .env.local or .env.
- Do not install or upgrade packages.
</constraints>

<output_format>
Reply with exactly these sections:
## 1. Rules I will follow
Restate the git rules and the six privacy rules from CLAUDE.md in your own words, one line each.
## 2. Project state
Node version, build result, lint result, git status summary.
## 3. Code map
One line per file in src/: what it does.
## 4. Problems I noticed
Bullet list with file:line and why it matters. Include anything that conflicts with CLAUDE.md.
## 5. Questions
Anything unclear. If nothing, write "None".
</output_format>

<success_criteria>
No files changed. The report is complete and every problem references a real file and line.
</success_criteria>
````

**You check:** section 1 says it won't commit. Section 4 should catch at least the auth reload issue and the Route B privacy conflict. If it misses them, that's fine: Phases 1 and 2 fix them anyway.

---

### Phase 1 — Fix the review findings (auth, schema, env check)

Use **plan mode**.

````text
<context>
Day 1 of LetterLens. Read CLAUDE.md first and follow it. A review of the starter code found three problems in files you have already seen (re-read them if this is a fresh session: src/lib/firebase.ts, src/lib/schema.ts, src/lib/models.ts, src/pages/DevLab.tsx).
</context>

<task>
Fix exactly these three problems. Nothing else.

<fix id="1" file="src/lib/firebase.ts">
Problem: ensureSignedIn() reads auth.currentUser before Firebase restores the persisted session, so it is null on every page load and a NEW anonymous user is created on each reload. React StrictMode also runs the effect twice, so two sign-ins can race.
Required behaviour:
- Wait for `await auth.authStateReady()` before checking auth.currentUser.
- Only call signInAnonymously(auth) if there is still no user.
- Use one module-level promise so concurrent callers share a single sign-in.
- Return the User.
Acceptance: reloading the Dev Lab 3 times shows the same uid every time.
</fix>

<fix id="2" files="src/lib/schema.ts, src/lib/models.ts">
Problem: the SDK passes onDeviceParams.promptOptions directly to Chrome's LanguageModel session.prompt(). A firebase `Schema` object serializes with a non-standard `"nullable": false` key on every node. Chrome's responseConstraint expects plain JSON Schema and may reject or ignore it.
Required behaviour:
- In schema.ts, keep `extractionSchema` (Firebase Schema, used for the cloud).
- Add `extractionJsonSchema`: a plain JSON Schema object with the same shape (type, properties, items, enum, required). No "nullable" keys. Every object lists all its properties in "required". Write it by hand or derive it with a small pure function that deep-copies JSON.parse(JSON.stringify(extractionSchema)) and deletes every "nullable" key. Your choice; explain which in the report.
- In models.ts, use `extractionJsonSchema` for onDeviceParams.promptOptions.responseConstraint. Keep `extractionSchema` for inCloudParams.generationConfig.responseSchema.
- Add a short comment explaining why the two differ.
Acceptance: `npm run build` passes; `console.log(JSON.stringify(extractionJsonSchema))` contains no "nullable".
</fix>

<fix id="3" file="src/lib/firebase.ts (+ src/pages/DevLab.tsx if needed)">
Problem: missing values in .env.local produce vague Firebase errors.
Required behaviour:
- Before initializeApp, check that all VITE_* keys listed in .env.example are non-empty.
- If any are missing, throw an Error whose message names the missing keys and says "copy .env.example to .env.local and fill it in".
- The Dev Lab must show this message on screen instead of a blank page (a simple error boundary or a try/catch around the import is fine; keep it minimal).
- Do NOT read .env.local yourself.
</fix>
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new dependencies.
- Do not change file names, exported function names or the Dev Lab layout beyond what the fixes need.
- TypeScript: verbatimModuleSyntax is on (use `import type` for types); no TS enums.
</constraints>

<verification>
Run `npm run build` and `npx oxlint`. Fix any errors you introduced.
</verification>

<output_format>
## Changes
Per fix: files changed and a 2–3 line description.
## Verification
Build and lint output (last lines).
## Needs a real browser
What I (the user) must check manually, with exact steps.
## Suggested commit message
One line. Do not run it.
</output_format>
````

**You check:** `git diff` looks right. Reload the Dev Lab 3 times after Phase 3's Firebase setup: the uid stays the same. Then commit yourself.

---

### Phase 2 — Redaction layer 1 + tests, and make Dev Lab Route B private

Use **plan mode**.

````text
<context>
Day 1 of LetterLens. Read CLAUDE.md first and follow it. Privacy rule 1 says raw letter text must never reach the cloud. Right now src/pages/DevLab.tsx Route B calls extractInCloudRoute(ocrText) with UNREDACTED text. That breaks the rule. We fix it by building redaction layer 1 now (planned task D2.5 in LetterLens-5-Day-Plan.md, section 4.5, pulled forward).
</context>

<task>
1. Create src/lib/redact.ts with:
   - `type PiiKind = "name" | "address" | "iban" | "id" | "email" | "phone"`
   - `type RedactionMap = Record<string, string>` (placeholder → original text)
   - `interface UserProfile { fullName?: string; address?: string }`
   - `redact(text: string, opts?: { profile?: UserProfile; extraSpans?: { text: string; kind: PiiKind }[] }): { redacted: string; map: RedactionMap; counts: Record<PiiKind, number> }`
   - `restore(text: string, map: RedactionMap): string`
2. Detection rules (layer 1, deterministic), applied in this order so longer matches win:
   a. profile.fullName and each line of profile.address, case-insensitive, whitespace-tolerant → [NAME_n] / [ADDRESS_n]
   b. extraSpans (exact text, case-insensitive) → placeholder by kind
   c. IBAN: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/g → [IBAN_n]
   d. Email: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g → [EMAIL_n]
   e. Phone: /(?:\+49|\b0)[\d\s/()-]{7,}\d/g → [PHONE_n]
   f. ID / reference numbers: 9–11 digits, allowing single spaces between digit groups (e.g. "512 345 678"), plus alphanumeric references like "K123456789" or "A-2026-48812" → [ID_n]
   - The same original value always gets the same placeholder.
   - Numbering starts at 1 per kind.
   - Never touch dates (dd.mm.yyyy) or money amounts (e.g. "55,08 Euro"); add guards so rule f doesn't eat them.
3. Add Vitest (I approve this one dev dependency): `npm i -D vitest`, add script `"test": "vitest run"`.
4. Create src/lib/redact.test.ts with at least these cases:
   - IBAN "DE00 1234 5678 9012 3456 78" → [IBAN_1], and restore() gives the original back
   - "Beitragsnummer 512 345 678" → number becomes [ID_1]
   - Dates "15.12.2026" and amounts "55,08 Euro" are unchanged
   - profile { fullName: "Ayesha Khan", address: "Leopoldstraße 112\n80802 München" } → the full name and both address lines are replaced. A salutation like "Frau Khan" is NOT replaced by layer 1 (only the full name matches); add a test that documents this, and a comment saying layer 2 (model piiSpans, Day 3) covers it.
   - Same value twice → same placeholder
   - restore(redact(x).redacted, map) === x for a full sample letter text (write a short German test letter inline in the test)
5. Update src/pages/DevLab.tsx:
   - Route B must call extractInCloudRoute(redact(ocrText, { profile }).redacted). Never the raw text.
   - Use a hard-coded DEV profile { fullName: "Ayesha Khan", address: "Leopoldstraße 112\n80802 München" } (the fictional sample recipient) with a comment that Settings replaces it on Day 3.
   - Show the redaction counts per sample in the table (e.g. "IBAN 1, ID 2, NAME 1").
   - Add a "Show redacted text" toggle under Section 3 (paste text) so I can see exactly what would be sent.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- The redaction map lives in memory only: never write it to localStorage, Firestore or console logs.
- Pure functions in redact.ts: no React, no Firebase imports.
- Only new dependency allowed: vitest (dev).
</constraints>

<verification>
Run `npm test`, `npm run build`, `npx oxlint`. All must pass. If a regex makes a test fail, fix the regex, not the test, unless the test expectation is wrong; explain which.
</verification>

<output_format>
## Changes
## Test results (paste the summary)
## Known limitations of layer 1 (bullets: what it will miss)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** `npm test` passes. Read the limitations list: it's useful material for your Devpost "Challenges" section. Commit yourself.

**Now do the human steps:** Guide Steps 3, 4 and 5 (GitHub, Firebase, App Check). Then continue.

---

### Phase 3 — First live run: smoke test + OCR (debugging assistant)

No plan mode needed. Do Steps 4–5 of the guide first, then `npm run dev` in a separate terminal and open the Dev Lab in Chrome.

````text
<context>
Day 1 of LetterLens. Read CLAUDE.md and follow it. I have finished the Firebase console setup (AI Logic with Gemini Developer API, Anonymous + Google auth, Firestore, Remote Config, App Check with reCAPTCHA Enterprise and a registered debug token) and filled .env.local. The dev server is running and I am testing the Dev Lab in Chrome.
</context>

<results>
Nano status shown in Dev Lab: [paste]
Smoke test output (Section 1): [paste]
uid after 3 reloads (same or different?): [paste]
OCR confidence per sample (Section 2, Route B): [paste the table or console output]
Any errors from the DevTools console (full text, remove any tokens/keys): [paste]
</results>

<task>
1. For each result, say PASS or FAIL against these targets:
   - smoke test returns text and inferenceSource "in_cloud"
   - uid identical across reloads
   - OCR confidence ≥ 80 on all 5 samples, umlauts (ä ö ü ß) intact
2. For every FAIL, give the most likely cause and the exact fix. Tell me which fixes are in the Firebase console (I do those) and which are code changes (you may make them, but show me the plan first and wait for my "go").
3. Do not change code in this step unless I say "go".
</task>

<constraints>
- Follow CLAUDE.md. Never run git write commands. Never ask me to paste secrets: the debug token, API keys and reCAPTCHA keys stay out of the chat.
</constraints>

<output_format>
A table: Check | Result | Cause | Fix | Who (me / you). Then a short "Next step" line.
</output_format>
````

---

### Phase 4 — On-device extraction run + evaluation tools

Use **plan mode**. Needs Nano status **`available`** (or use the fallback in the prompt).

````text
<context>
Day 1 of LetterLens, task D1.9 (LetterLens-5-Day-Plan.md). Read CLAUDE.md and follow it. Goal for today: ≥ 4/5 sample letters return the correct deadline with Route A (ONLY_ON_DEVICE, inferenceSource "on_device"). The Dev Lab already runs all samples and compares them with public/samples/samples.json.
</context>

<task>
Improve the Dev Lab so prompt tuning is fast and measurable. Small, focused changes only:
1. Summary line above the table: deadlines correct X/5, types correct X/5, amounts correct X/5, average model ms, route used, and the count of results whose inferenceSource does not match the selected route (must be 0).
2. A "Copy results as Markdown" button that copies a compact table plus the summary line, so I can paste it into my progress log and into this chat. Use navigator.clipboard; show a short inline "Copied" text (no alert()).
3. A "Prompt version" text field (default "v1") included in the copied Markdown, so I can track which prompt produced which score.
4. Per-sample expandable row showing: OCR text, the model's raw JSON, and for each deadline whether its sourceQuote appears in the OCR text (simple normalized substring check: lowercase, collapse whitespace).
5. If Route A is selected but nanoStatus() is not "available", disable the Run button and show why ("Gemini Nano is <status>. Click Enable private mode or switch to Route B.").
6. In src/lib/extract.ts, if JSON.parse fails, include the first 300 characters of the raw output in the error and also try once to extract the first {...} block before giving up (small models sometimes add text around JSON).
</task>

<constraints>
- Follow CLAUDE.md. Never run git write commands.
- Keep EXTRACT_SYSTEM in src/lib/models.ts unchanged in this phase. Prompt tuning is Phase 4b.
- No new dependencies. Never use alert/confirm/prompt.
- Route B must keep using redact() from Phase 2.
</constraints>

<verification>
`npm test`, `npm run build`, `npx oxlint` pass.
</verification>

<output_format>
## Changes
## How I should run the evaluation (numbered steps in the browser)
## Suggested commit message (do not run it)
</output_format>
````

**Then run it:** Dev Lab → Route A → **Run all 5 samples** → **Copy results as Markdown**.

---

### Phase 4b — Prompt tuning loop (repeat until ≥ 4/5)

No plan mode. Paste your latest results each round.

````text
<context>
Day 1 of LetterLens, prompt tuning for on-device extraction (Route A, Gemini Nano in Chrome, 9,216-token limit, English output). Read CLAUDE.md and follow it. The prompt is EXTRACT_SYSTEM in src/lib/models.ts. Expected answers are in public/samples/samples.json. Sample 03 has a relative deadline ("innerhalb von 14 Tagen nach Datum dieses Schreibens", letter dated 20.11.2026 → 2026-12-04). Sample 05 has two dates (reply by 31.01.2027, effective 01.02.2027); the expected deadline is the reply date.
</context>

<results>
[paste the copied Markdown from the Dev Lab, including prompt version]
</results>

<task>
1. Diagnose each wrong field: what the model returned, what was expected, the most likely reason (prompt wording, OCR error, date arithmetic, schema, token length).
2. Propose ONE change to EXTRACT_SYSTEM, the one most likely to fix the most failures without breaking passing samples. Show the before/after diff of the prompt only.
3. After I reply "apply", make the change, bump nothing else, and tell me the new prompt version name (v2, v3, …).
4. If after 3 rounds the relative date in sample 03 still fails, stop tuning for it and say so. The Day 2 validation layer will flag it as "Please verify" instead.
</task>

<rules_for_prompt_changes>
- Keep the prompt short: every extra line costs on-device tokens and latency.
- Prefer one concrete example over abstract rules (e.g. "15.12.2026 → 2026-12-15").
- Never ask the model to invent missing data; "omit if not present" stays.
- Do not change the schema in this loop.
</rules_for_prompt_changes>

<constraints>
Follow CLAUDE.md. Never run git write commands.
</constraints>

<output_format>
## Diagnosis (table: sample | field | got | expected | likely cause)
## Proposed change (one, with diff)
## Expected effect
</output_format>
````

**Fallback if Nano isn't available on your laptop:** run Phases 4 and 4b with **Route B**, get the prompt to ≥ 4/5 there, and re-run Route A on the borrowed machine on Day 2 using your hosted URL.

---

### Phase 5 — shadcn setup + end-of-day report

Use **plan mode**.

````text
<context>
End of Day 1 of LetterLens. Read CLAUDE.md and follow it. Day 2 builds the real UI with shadcn/ui on Tailwind v4 (the @/ alias is already configured in vite.config.ts and tsconfig).
</context>

<task>
1. Run `npx shadcn@latest init --help` first and choose the non-interactive flags. Then initialise shadcn with defaults (neutral base colour, CSS variables on). Do not let it overwrite vite.config.ts or the @ alias; if it wants to, stop and tell me.
2. Add components: button card dialog badge tabs progress sonner (check `npx shadcn@latest add --help` for the non-interactive flag).
3. Do NOT convert the Dev Lab to shadcn. It stays a plain test page.
4. Run `npm test`, `npm run build`, `npx oxlint`, and fix anything shadcn broke.
5. Write an end-of-day report for my progress log.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- Do not run `firebase deploy`. I deploy myself.
</constraints>

<output_format>
## Changes
## Checks (test / build / lint results)
## Day 1 status vs plan
Table of D1.1–D1.10: done / partial / not done, with one-line notes.
## Progress log entry
One paragraph I can paste into LetterLens-5-Day-Plan.md section 19.
## Carry-over to Day 2
Bullets.
## Suggested commit message (do not run it)
</output_format>
````

**Then you:** `npm run build` → `firebase deploy --only hosting` → review `git diff` → `git add .` → `git commit -m "<suggested message>"` → `git push`.

---

## Part D — Reusable debugging prompt (any time something breaks)

````text
<context>
LetterLens, Day [N], task [ID from the plan]. Read CLAUDE.md and follow it.
</context>

<problem>
What I did: [steps]
What I expected: [expected]
What happened: [actual]
Error text (full, with secrets removed): [paste]
Files I think are involved: [optional]
</problem>

<task>
1. Reproduce the reasoning: list the 2–3 most likely causes, most likely first, with the evidence for each.
2. Propose the smallest fix. Show the plan and wait for my "go" before editing.
3. After the fix, run npm test, npm run build and npx oxlint.
</task>

<constraints>
Never run git write commands. Don't refactor unrelated code. Don't add dependencies without asking.
</constraints>
````

---

## Part E — Why the prompts are written this way

| Technique | Where it shows up |
|---|---|
| **Role + context first** | Every prompt opens with what the project is and where the rules live (CLAUDE.md) |
| **XML tags** to separate context, task, constraints and output | Claude follows tagged sections reliably and doesn't mix them up |
| **One phase per prompt, small scope** | Each prompt has one goal, so mistakes are easy to spot in `git diff` |
| **Explicit acceptance criteria** | "same uid after 3 reloads", "no `nullable` in the schema", "≥ 4/5" |
| **Constraints stated positively and negatively** | "use `import type`", "never run git write commands", "no new dependencies" |
| **Verification built in** | Every coding phase ends with test, build and lint |
| **Fixed output format** | Reports are easy to scan and paste into the progress log |
| **Plan mode + "wait for go"** | You approve changes before they happen |
| **Defence in depth on git** | Rule in CLAUDE.md, repeated in every prompt, and **hard-blocked** in `.claude/settings.json` |
| **Secrets kept out** | Prompts never ask for tokens/keys; `.env.local` reads are blocked |
| **Iterative loop with a stop rule** | Phase 4b changes one thing at a time and stops after 3 failed rounds on sample 03 |
