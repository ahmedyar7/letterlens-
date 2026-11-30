# LetterLens — Claude Code Prompt Pack (Day 4 · Sun 29 Nov)

Copy-paste prompts for **Claude Code**, one phase at a time, covering Day 4 of the plan (D4.1–D4.7) plus the Day 3 carry-over.
Same workflow as Days 2–3: plan mode, one phase per message, **you review `git diff` and commit yourself. Claude never commits.**

**Day 4 goal (plan §9):** it feels like a product, not a prototype, and you can prove it works.
**Exit criteria for today:**
1. Every **P0** row of the consolidated test matrix passes on the **hosted URL**, on both Route A (Nano machine) and Route B (`?nano=off` / judge view).
2. Lighthouse Accessibility ≥ 95 on the hosted URL.
3. The video script is rehearsed once with a timer and fits in **≤ 3:00**.
4. At least 2 real user quotes are collected.
5. Everything is committed, pushed and deployed.

Save this file as `docs/LetterLens-Day4-Prompts.md` (next to the Day 3 pack). The prompts read Part A from it.

---

## Part A — Review: Day 4 plan vs. the Day 3 report

I checked plan §9 (D4.1–D4.7), §14 and §15 against the Day 3 end-of-day report (`main` at `8b9fc49` plus 54 uncommitted files, 172 tests). The prompts below fix these findings.

| # | Finding | Severity | Fixed in |
|---|---|---|---|
| 1 | **Day 3 has never run in Chrome.** Five features exist only as code and unit tests: the offline service worker, the Explain request payload, right-to-left layout, the checklist's route choice and the Remote Config model switch. Polishing on top of untested code wastes the day. Close Day 3 first. | **P0 risk** | Phase 0 + 1 |
| 2 | **54 files are uncommitted** and teammates did Day 3. One person commits all of Day 3 in one commit (the report warns that splitting by phase needs `git add -p` across shared files), pushes, and everyone else pulls before touching anything. | **P0 risk** | Phase 0 |
| 3 | **The Devpost deadline is still blank** (plan §10, §17). Day 5's schedule depends on it, including the time zone. If it's Monday morning in Pakistan, parts of Day 5 move into tonight. | **P0 risk** | Phase 0 |
| 4 | **`CLAUDE.md` is out of date in five places** (Day 3 carry-over: prompts now in `prompts.ts`, `PREFER_ON_DEVICE` only for the checklist, Explain approval every time, no runtime caching, Remote Config limits). Claude Code reads it first in every phase. A stale rule ("prompts in models.ts") causes wrong edits. | High | Phase 0 |
| 5 | **`firebase deploy --only remoteconfig` replaces the whole template.** If a teammate changed a parameter in the console, it's lost. Check the console first. | Medium | Phase 0 |
| 6 | **Firestore App Check enforcement was deferred to "Day 4 after testing"** (Day 1 guide, Step 5.6). Enforce it early today, so all of today's testing runs with the real security setup. It can take up to ~15 min to take effect. | Medium | Phase 0 |
| 7 | **Dates of birth are sent with Explain more** (Day 3 open question). Ausländerbehörde and Krankenkasse letters often print "geb. 12.03.2001". Fix: a narrow layer-1 rule for dates after `geb.` / `geboren am` / `Geburtsdatum` → `[DOB_n]`. Also, "geb. Malik" (maiden name) is a name → `[NAME_n]`. Deadlines are never touched. | **Privacy** | Phase 2 |
| 8 | **Checklist items can show raw placeholders** (Day 3 known limitation). On Route B the user can see "[ID_1]". Fix: keep the checklist's redaction map in a hook ref and restore the items locally, like Explain does. | Visible bug | Phase 2 |
| 9 | **The privacy guarantees are only checked by hand-run audits.** Today's polish (and tomorrow's rush) can break them silently. Turn the key audit rules into Vitest **invariant tests** that scan `src/`: `PREFER_` only in the checklist model, no `runtimeCaching`, an allow-list of storage keys, Firestore writes only in `deadlines.ts`, no `console.log`, no `innerHTML`, cloud functions called only from their hooks. | Improvement | Phase 2 |
| 10 | **`npm audit` reports 4 high** (from `firebase` → `@grpc/grpc-js`). That's Firestore's Node.js transport. It should not be in the browser bundle; verify that and document it. **Never run `npm audit fix --force`**: it can swap the `firebase` version the whole app is built on. | Medium | Phase 2 |
| 11 | **Onboarding (D4.1) must never slow a judge down.** No blocking modal. One click on "Try a sample letter" must run the full flow. The step-3 privacy text must be *true for this device*: "nothing is sent" is only true when Nano is available. It also adds a new localStorage key, which must go into the storage allow-list. | Design | Phase 3 |
| 12 | **Judges may open the app on a phone** (plan D4.3). There's no Nano on mobile, so the cloud path runs. The upload panel needs a **"Take a photo"** button (`capture="environment"`) next to "Choose a file". | UX gap | Phase 3 |
| 13 | **Judges reward clear use of hybrid inference,** but the app never explains its routes in plain words. A small **"How it works"** page (what stays on the device, what's sent and when, which inference mode does what) is cheap and helps judges and users alike. | Improvement | Phase 3 |
| 14 | **D4.2 lists five states, but three already exist** (low OCR confidence, no deadline, offline Explain). The real gap is a full **inventory** of every loading / error / empty state. Also missing: a route-level **ErrorBoundary** (a render crash is a blank page in front of a judge) and a 404 route. | Gap | Phase 4 |
| 15 | **`registerType: "autoUpdate"` can reload the page while someone is reading a result,** which loses the letter. Check the plugin's behaviour. If it reloads automatically, switch to a quiet "Update ready, reload when you're done" toast. | Bug risk | Phase 4 |
| 16 | **The main chunk is 964 kB (300 kB gzip) and loads at startup,** including Firestore. That's the first impression on a judge's phone. Lazy-loading routes and Firestore should get it well under 500 kB. Offline must still work afterwards. This one can be cut. | Performance | Phase 6 |
| 17 | **The video's claims must match the code.** "Nothing leaves your device" is false on Route B and for Explain, and Auth / App Check / Remote Config always talk to Google. Say "**your letter** never leaves without your approval". Other notes: scene 2:15 ("no Nano") on the Nano laptop needs `?nano=off`, and its test-mode banner will be on camera, so say so; scene 1:15 (Wi-Fi off) only works if the page was loaded online first; don't say a Rundfunkbeitrag amount out loud unless you verified it (plan §17). | Honesty | Phase 7 |

---

## Part B — Step by step for today

### B1. If you're working as a team

Only **one person** runs Claude Code and commits (the **Driver**). That avoids merge conflicts on a day with many small edits.

| Role | Who | Does |
|---|---|---|
| **Driver** | Whoever has the repo + Claude Code | Phase 0 (git, deploy), Phases 1–9, commits, deploys after Phases 1, 4, 6 and 9 |
| **Tester** | Ideally whoever has the **Nano machine** | Day 3 test matrix in Phase 0, then re-tests the hosted URL after each deploy, Lighthouse, real phone test. Reports bugs with the bug template (Part D3) |
| **Story** | Third teammate (or the Tester, if you're two) | User sessions (Part E), collects quotes, reviews the video script from Phase 7, sets up OBS, takes screenshots |

Each teammate who tests on **localhost** needs their **own App Check debug token** registered (Firebase console → App Check → Apps → Manage debug tokens). The hosted URL needs none.

### B2. Timeline (Sun 29 Nov)

| Time | Driver | Tester / Story |
|---|---|---|
| 10:30–11:30 | **Phase 0**: deadline, CLAUDE.md, commit, deploy | Run the Day 3 test matrix on hosted + local |
| 11:30–12:45 | **Phase 1**: triage the Day 3 results + fixes → deploy | Re-test the fixed rows |
| 12:45–13:45 | **Phase 2**: privacy hardening + invariant tests | Message 3–5 students for sessions at 15:00–17:30 (Part E) |
| 13:45–14:30 | Lunch | Lunch |
| 14:30–15:30 | **Phase 3**: onboarding, How it works, camera button | Prepare the session script (Part E) |
| 15:30–16:45 | **Phase 4**: error / empty states → deploy | **User sessions** start (hosted URL) |
| 16:45–18:00 | **Phase 5**: visual polish + meta + favicon/OG | Sessions continue; Lighthouse on hosted |
| 18:00–18:45 | **Phase 6** (optional): bundle split → deploy | Offline re-test after the split |
| 18:45–19:30 | **Phase 7**: test matrix doc, video script, demo runbook, Devpost draft | Review the video script against the app |
| 19:30–20:15 | **Phase 8**: fix the top 2 confusions from the sessions | Send the quotes to the Driver |
| 20:15–20:45 | **Phase 9**: audit + report → deploy → push | Full P0 matrix on hosted |
| 21:00–21:30 | Everyone: **rehearse the video script once with a timer** (D4.6) | |

### B3. Phase 0 — Close Day 3 (you, no Claude Code, ~60 min)

1. **Confirm the Devpost deadline,** including the time zone. Convert it to Pakistan time and write it into plan §10 (`⚠️ Confirm the exact deadline`). If it's before Monday 18:00 PKT, tell the Driver now: Phase 7's Devpost draft becomes P0.
2. **Update `CLAUDE.md`** with the five Day 3 rules (Day 3 pack, Part E) and the Phase 6 checklist rule text. Change "prompts live in models.ts" to `src/lib/prompts.ts`.
3. **Commit Day 3** (Driver):
   ```bash
   git status                     # expect ~54 changed/new files
   git status --ignored | grep -i env   # .env.local must be ignored, never staged
   git add -A
   git diff --cached --stat       # check: scripts/, public/tesseract/lang/deu.traineddata.gz,
                                  # remoteconfig.template.json, docs/ … no .env, no tokens
   git commit -m "Day 3: Explain more with per-request redaction preview, layer-2 redaction + Settings, offline mode (self-hosted Tesseract, PWA), Remote Config, hybrid checklist"
   git push
   ```
   If Day 3 was on a branch (`feat/day3`), merge it into `main` and push. Teammates: `git pull`.
4. **Save this file** as `docs/LetterLens-Day4-Prompts.md`, then commit and push it.
5. **Remote Config:** Firebase console → Remote Config. If anyone edited parameters there, copy the values into `remoteconfig.template.json` first. Then run:
   ```bash
   firebase deploy --only remoteconfig
   ```
6. **reCAPTCHA key:** Google Cloud console → reCAPTCHA → your key → domains must include `<project>.web.app` and `<project>.firebaseapp.com`.
7. **Deploy:**
   ```bash
   npm run build
   firebase deploy --only hosting,firestore:rules
   ```
8. **Tester:** run the **Day 3 test matrix** (Day 3 pack, Part C, both tables including the O-rows) and the Day 2 regression rows (Day 2 Part E rows 1–8 and 13) on the hosted URL. Write ✅ / ❌ / n/a and a one-line note for every ❌. Copy any console errors **with keys and tokens removed**. This is what you paste into Phase 1.
9. **Firestore App Check:** once save/load works on hosted → Firebase console → App Check → **APIs** → Cloud Firestore → **Enforce**. Wait ~15 min, then re-test: Save deadline, Deadlines page, reload. Do it on hosted and on localhost (debug token). If it breaks, un-enforce and note it for Phase 1.

### B4. How to run each Claude Code phase

1. Start `claude` **inside** the `letterlens` folder. Run `/permissions` once: the git write commands must be under **Deny**.
2. Phases 1–9: press **Shift + Tab** until the screen shows **plan mode** → paste the prompt (only the text between the ` ````text ` fences) → read the plan → approve.
3. **Fill in every `[bracket]`** before pasting (Phases 1 and 8 have result blocks).
4. When the report arrives: do its "Manual check" steps → `git diff` → `git add -A` → `git commit -m "<suggested message>"`.
5. Run `/clear` before the next phase. Every prompt re-reads what it needs.
6. **Deploy** (`npm run build && firebase deploy --only hosting`) after Phases 1, 4, 6 and 9, so the Tester always tests the latest version.

> **Cut rule for today** (in this order, stop as soon as you're back on schedule): Phase 6 (bundle split) → the "Under the hood" section of How it works → OG image (keep the title, meta and favicon) → Devpost draft in Phase 7 (unless the deadline is early) → Phase 8 (fix only one confusion).
> **Never cut:** Phase 1 fixes, the P0 test matrix on the hosted URL, the video script + rehearsal, the final deploy. Also never cut what Days 2–3 protected: on-device extraction, consent + redaction, validation tags, highlights, route badge, Explain preview.

---

## Part C — The prompts

### Phase 1 — Triage the Day 3 test results, then fix

Use **plan mode**. Paste after Phase 0 step 8. You can repeat this phase after any test run.

````text
<role>
You are a senior TypeScript/React engineer on LetterLens, a 5-day hackathon project. Today is Day 4 (Sun 29 Nov). Day 3 was built in other sessions; this prompt and the repository are your only context.
</role>

<context>
LetterLens is a Chrome web app for the #BuildHybridAI hackathon (Best Web/Chrome App). It turns official German letters into one clear next step for international students in Germany. Gemini Nano reads the letter on-device through Firebase AI Logic hybrid inference; the cloud is used only after redaction and explicit approval.
Read, in this order (find the files if the paths differ):
1. CLAUDE.md (binding; updated this morning)
2. docs/LetterLens-Day3-Report.md (Day 3 end-of-day report: privacy audit, known limitations, carry-over)
3. LetterLens-5-Day-Plan.md §8 (Day 3), §9 (Day 4), §14 (final checklist)
4. Part A of docs/LetterLens-Day4-Prompts.md
Day 3 passed 172 unit tests, the build and the linter, but had never run in Chrome. This morning we committed it, deployed hosting, Firestore rules and Remote Config, and ran the Day 3 test matrix. The results are below.
</context>

<day3_test_results>
Day 3 Part C, main table (rows 1–16, all columns, with a note on each ❌): [paste]
Day 3 Part C, offline table (O1–O8): [paste]
Day 2 regression (Day 2 Part E rows 1–8, 13) on hosted: [paste]
Console errors (full text, keys/tokens removed): [paste or "none"]
Test machine: Nano status [available / downloadable / unavailable], Chrome [version], OS [ ]
Firestore App Check: [enforced and working / enforced and broken: what fails / not enforced yet]
</day3_test_results>

<task>
STEP 1 — READ-ONLY. Do not edit files yet.
1. Run: npm test, npm run build, npx oxlint, git status, git log --oneline -5.
2. For every ❌, and every "n/a" that should have been testable, give: the most likely cause with file:line evidence, the smallest fix, who does it ("me" = console / deploy / browser, "you" = code), and a severity:
   P0 = blocks the demo, breaks a privacy rule or loses user data · P1 = visible bug · P2 = cosmetic.
3. For the five Day 3 features that had never run in Chrome (offline service worker, Explain request payload, right-to-left layout, checklist route choice, Remote Config model switch): say what the results prove and what is still unproven.
4. Check Part A findings 7–17 against the current code: applies yes / no / partly, with file:line.
5. Present a fix plan ordered by severity, then STOP and wait for my "go". If everything passed, say so and propose nothing.

STEP 2 — only after I reply "go" (or "go 1,3,4" for a subset):
6. Implement the approved fixes one at a time. For each logic fix, add a regression test that fails without the fix.
7. Don't change behaviour that the test results show is working.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any other git write command. They are blocked; don't look for workarounds.
- Do not read .env or .env.local. Never ask me to paste keys, tokens or the App Check debug token.
- Never weaken a privacy rule to make a test pass. If a fix touches redaction, consent, the service worker, Remote Config or Firestore, say so explicitly in the plan.
- No new dependencies without asking. TypeScript: import type for types, no enums, no any.
</constraints>

<verification>
After step 2: npm test, npm run build, npx oxlint all pass.
</verification>

<output_format>
STEP 1:
## Project state
## Triage (table: # | row | symptom | cause (file:line) | fix | who | severity)
## Day 3 features not yet proven in Chrome
## Part A check (table: finding | applies | evidence)
## Fix plan (ordered; P0 first) — then wait
STEP 2:
## Changes (per fix)
## Tests added
## Re-test for the Tester (exact rows to re-run, local vs hosted)
## Suggested commit message (one line; do not run it)
</output_format>
````

**You check:** all P0 rows are fixed, deployed and re-tested on the hosted URL before you start Phase 2.

---

### Phase 2 — Privacy hardening: date of birth, checklist restore, invariant tests, audit check

Use **plan mode**.

````text
<context>
Day 4 of LetterLens, Phase 2 of 9 (Day 3 carry-over; Part A findings 7, 8, 9, 10 in docs/LetterLens-Day4-Prompts.md). Read CLAUDE.md first and follow it. Re-read src/lib/redact.ts, src/lib/redact.test.ts, src/lib/pii.ts, src/lib/dates.ts, src/lib/labels.ts (removedSummary), src/lib/redactionView.ts, src/lib/checklist.ts, src/lib/checklistRun.ts, src/components/ChecklistCard.tsx, src/hooks/useExplain.ts, src/lib/models.ts, vite.config.ts, firestore.rules, and the privacy audit in docs/LetterLens-Day3-Report.md.
Goal: close the two Day 3 privacy gaps, and turn the hand-run privacy audit into automated tripwires so Day 4–5 polish can't break it silently.
</context>

<task>
<module id="1" file="src/lib/redact.ts (layer 1 addition)">
Date of birth (finding 7):
- Add PiiKind "dob" with placeholder [DOB_n]. Update everything that is keyed by PiiKind: the shared PLACEHOLDER_PATTERN / splitPlaceholders, counts, removedSummary ("1 date of birth"), redactionView alignment and restore(). Let the TypeScript Record<PiiKind, …> types point you to every place.
- Rule, applied before the generic number rules: a trigger ("geb.", "geb. am", "geboren am", "Geburtsdatum", "Geb.-Datum", "Geburtstag"; case-insensitive; optional ":" and whitespace) directly followed by a date in any format findGermanDates() recognises → only the date becomes [DOB_n]; the trigger word stays.
- Maiden name: "geb." followed by one or two capitalised words (not a date) → those words become [NAME_n] ("Ayesha Khan geb. Malik" → "… geb. [NAME_n]").
- No other date is ever redacted. Deadlines, letter dates and periods stay unchanged.
- Explain's system prompt already says to keep placeholders like [NAME_1]; check that the wording covers [DOB_1] (e.g. "placeholders like [NAME_1] or [DOB_1]"). Prompt text change only.
Tests: "geb. 12.03.2001" → "geb. [DOB_1]"; "Geburtsdatum: 12. März 2001" → "Geburtsdatum: [DOB_1]"; "geboren am 1.2.01"; "Ayesha Khan geb. Malik" with the sample profile → full name and maiden name both placeholders; "bis zum 15.12.2026" and "Datum: 20.11.2026" unchanged; same DOB twice → same placeholder; restore() round trip exact; alignRedaction round trip still exact.
</module>

<module id="2" file="checklist restore (finding 8)">
- buildChecklistInput() currently redacts and keeps only .redacted. Change it to return { input: string; map: RedactionMap }. The input string itself must be byte-identical to today's output (the Day 3 allow-list leak test must pass unchanged).
- New src/hooks/useChecklist.ts: owns the run (click → runChecklist → parseChecklist → restore each item with the map). The map lives ONLY in a useRef, keyed by a run id, and is cleared after the run, on a new run, on cancel and on unmount (same pattern as useExplain). ChecklistCard uses the hook; it never sees the map.
- Items with a placeholder that can't be restored keep it, and the card shows the same muted note as Explain ("Some details are still shown as placeholders like [NAME_1].").
Tests: restoreChecklistItems restores [ID_1] / [NAME_1]; leaves unknown placeholders; the leak test is unchanged and passes.
</module>

<module id="3" file="src/privacy.invariants.test.ts (finding 9)">
A Vitest file that reads the source tree with node:fs (fs.readdirSync(dir, { recursive: true }); no new dependency) and fails with a clear message naming the file and rule. Skip *.test.ts files and src/components/ui/. Each rule has a comment: "Tripwire, not proof. If this fails, a human decides whether the new code is safe and updates the allow-list."
  R1. "PREFER_ON_DEVICE" and "PREFER_IN_CLOUD" appear only in src/lib/models.ts, and only inside the checklist model factory.
  R2. vite.config.ts contains no "runtimeCaching"; navigateFallbackDenylist contains the /__/ rule.
  R3. localStorage / sessionStorage are used only in an allow-list of files, with only these literal keys: "letterlens.profile.v1", "letterlens.nanoOverride" (Phase 3 adds "letterlens.onboarded.v1"; leave a TODO comment there).
  R4. Firestore write calls (setDoc, addDoc, updateDoc, deleteDoc, writeBatch, runTransaction) appear only in src/lib/deadlines.ts and the DEV-only rulesSelfTest.ts.
  R5. No "console.log(" anywhere except DevLab.tsx; every other console.* call is in the allow-list of files from the Day 3 audit (row d).
  R6. No "dangerouslySetInnerHTML", ".innerHTML" or "outerHTML" anywhere in src/.
  R7. extractInCloudRoute is imported only by useLetterAnalysis.ts and DevLab.tsx; explainInCloud only by useExplain.ts; runChecklist only by useChecklist.ts.
  R8. firestore.rules contains "hasOnly(" for the deadlines match.
  R9. The redact / redactForCloud map is never passed to setState, localStorage, sessionStorage, Firestore or console (check the files that call redact(): the map variable may only be assigned to a ref's .current or returned from a pure function).
  For R9, keep it simple and documented: a regex check that's good enough as a tripwire. Don't try to build a parser.
Run it and make sure it passes on the current code. Then temporarily break R1 and R5 (add PREFER_ON_DEVICE to an extraction model; add a console.log) to confirm they fail, and revert. Report both failure messages.
</module>

<module id="4" file="dependency audit (finding 10) — read-only">
- Run npm audit --json, npm ls @grpc/grpc-js, and search the built dist/ for "grpc" (after npm run build).
- Report: each high/moderate advisory, which top-level package pulls it in, whether any of that code is in dist/, and whether it's build-time or run-time.
- Do NOT run npm audit fix, do NOT upgrade or downgrade packages.
- Draft a 3–5 line "Dependency advisories" paragraph for the README (text in the report only; don't edit the README).
</module>
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new npm dependencies. Pure logic in src/lib; the map stays in hook refs.
- Don't change the extraction or Explain flows beyond the placeholder list.
- Never log letter text, redacted text, maps, explanations or checklist content.
</constraints>

<verification>
npm test, npm run build, npx oxlint — all pass (including the new invariant tests).
</verification>

<output_format>
## Changes (file + 2–3 lines)
## Invariant rules (table: rule | what it checks | allow-list | failure message seen when broken)
## Dependency audit (table: advisory | severity | pulled in by | in dist/? | build/run time) + README paragraph draft
## Test results (Vitest summary)
## Manual check (pasted text with "geb. 12.03.2001" → Explain preview shows [DOB_1] and "1 date of birth"; checklist on ?nano=off shows restored values)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** paste a letter containing `geb. 12.03.2001` and a deadline → the Explain preview removes the birth date but keeps the deadline. Commit.

---

### Phase 3 — Onboarding, "How it works", camera button (D4.1)

Use **plan mode**.

````text
<context>
Day 4 of LetterLens, Phase 3 of 9 (plan task D4.1; Part A findings 11, 12, 13 in docs/LetterLens-Day4-Prompts.md). Read CLAUDE.md first and follow it. Re-read src/pages/Home.tsx, src/components/AppLayout.tsx, src/components/UploadPanel.tsx, src/hooks/useNano.ts, src/hooks/useLetterAnalysis.ts, src/lib/profile.ts, src/App.tsx, public/samples/samples.json, src/privacy.invariants.test.ts, and the shadcn components in src/components/ui.
Audience: an international student in Germany who just got a confusing letter, and a hackathon judge who will give the app about 60 seconds. Both must reach the "wow" (deadline + highlight + On-device badge) with one click.
</context>

<task>
1. First-run welcome (src/components/Welcome.tsx), shown at the top of Home when localStorage "letterlens.onboarded.v1" is not set:
   - An inline card, NOT a modal; the upload panel stays visible and usable underneath.
   - Three steps with lucide icons:
     1. "Snap or paste a letter" — "A photo of the letter, or its text."
     2. "See what to do" — "The deadline, the amount and the next step, each linked to the sentence in your letter."
     3. Privacy, depending on useNano().status (must be TRUE for this device):
        available → "Private on this device" — "Gemini Nano reads the letter on your computer. Your letter isn't sent anywhere."
        downloadable / downloading → "Private mode needs a one-time download" — "Until then, LetterLens asks before sending anything, with your personal details removed."
        unavailable → "Your letter stays private" — "This device can't run the private model, so LetterLens asks before sending anything, with your personal details removed."
   - Primary button "Try a sample letter" → analyzes sample 01 immediately (one click, no extra choice) and sets the flag.
   - Secondary "Use my own letter" → sets the flag and focuses the upload panel. A small "Skip" link → sets the flag.
   - Storage via a tiny module (src/lib/onboarding.ts: hasOnboarded / setOnboarded / resetOnboarding) in try/catch; if storage fails, show the card and don't crash.
   - Add "letterlens.onboarded.v1" to rule R3's allow-list in src/privacy.invariants.test.ts (and remove the TODO).
2. "How it works" page at /how-it-works, linked in the header (or footer on narrow screens) and from the Welcome card ("How LetterLens keeps your letter private").
   Plain-language section first, a short table with "What happens" | "Where" | "What's sent":
   - Reading the photo (OCR) | on your device | nothing
   - Understanding the letter | on your device with Gemini Nano; if your device can't, Gemini in the cloud after you approve | nothing on-device; otherwise the letter with personal details removed, after you approve
   - Explain more + German reply | Gemini in the cloud | the letter with personal details removed, after you see exactly what will be sent and approve — every time
   - Checklist | on your device when possible, otherwise the cloud | only the dates, amounts and actions, never the letter
   - Saving a deadline | your private list (Firestore) | the date, title, sender and amount; never the letter
   - Your name and address (Settings) | this browser only | never uploaded
   Then a collapsible "Under the hood (for developers and judges)": Firebase AI Logic hybrid inference — ONLY_ON_DEVICE for extraction (and why it's not PREFER_ON_DEVICE: it would silently send the unredacted letter to the cloud on devices without a model), ONLY_IN_CLOUD after redaction for Route B and Explain, PREFER_ON_DEVICE only for the checklist because its input contains no letter text; the inferenceSource badge shows where each answer was really made; App Check, anonymous Auth, Firestore rules that only accept metadata fields, Remote Config (model names and prompt text, never where data goes), offline service worker. Keep every claim consistent with CLAUDE.md and the code; if anything here is not true in the code, stop and tell me.
3. Upload panel (finding 12): in the Photo tab, two buttons: "Take a photo" (input type=file accept="image/jpeg,image/png" capture="environment") and "Choose a file" (no capture). Keep drag-and-drop for desktop. Both feed the same validation and prepareImage().
4. Header: a "How it works" link; keep the nav readable at 375 px (collapse into a compact menu or wrap; no new dependency).
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new npm dependencies (shadcn components via CLI are fine; list them).
- No blocking modals for onboarding. Never use alert/confirm/prompt.
- All user-facing copy in English, sentence case, no internal terms ("Route A", "inferenceSource", "piiSpans") outside the "Under the hood" section.
- Accessibility: real buttons and links, visible focus, headings in order.
</constraints>

<verification>
npm test (including privacy invariants), npm run build, npx oxlint — all pass.
</verification>

<output_format>
## Changes
## Copy review (every new user-facing sentence, so I can proofread it in one place)
## Manual check (clear site data → Welcome shows → "Try a sample letter" runs sample 01 in one click → reload: Welcome gone; DevTools → Application → Local Storage shows only allowed keys; /how-it-works on 375 px; phone: "Take a photo" opens the camera)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** clear the site data (DevTools → Application → Storage → Clear site data) → one click on "Try a sample letter" → deadline + badge. Proofread the copy review. Commit.

---

### Phase 4 — Error and empty states, everywhere (D4.2)

Use **plan mode**.

````text
<context>
Day 4 of LetterLens, Phase 4 of 9 (plan task D4.2; Part A findings 14, 15 in docs/LetterLens-Day4-Prompts.md). Read CLAUDE.md first and follow it. Re-read src/lib/analysis.ts (toUserError, reducer), src/hooks/useLetterAnalysis.ts, useExplain.ts, useChecklist.ts, useNano.ts, useOnline.ts, src/lib/ocr.ts, src/lib/config.ts, src/lib/deadlines.ts, src/pages/*.tsx, src/components/*.tsx, src/App.tsx, src/main.tsx, vite.config.ts, and node_modules/vite-plugin-pwa (how registerType "autoUpdate" and injectRegister "auto" behave on update).
Rule for every state: say what happened, and what the user can do next. Never a blank screen, never a raw error, never lost input.
</context>

<task>
1. INVENTORY FIRST (in the plan, before any edit). A table of every async or failure state in the app: area | trigger | what the user sees today (file:line) | gap | proposed message + action. At minimum:
   - OCR: progress; low confidence; too little text; worker or language data fails to load (first visit offline); image can't be decoded; unsupported file type; file too large.
   - Private mode: downloadable; downloading with progress; download fails; unavailable; Route A device error; Route A slower than 30 s ("Still working…" + Cancel).
   - Extraction: cloud quota 429; App Check failure; offline; bad JSON; timeout or hang; result with no deadline; every field "Please verify"; letter that isn't an official letter (no type, no deadline, no amount).
   - Explain: offline; quota; bad JSON; leftover placeholders; cancelled preview.
   - Checklist: device error; offline without Nano; leftover placeholders.
   - Deadlines: loading; empty; offline; permission-denied (App Check enforced but token failing); save fails.
   - Settings: empty profile; storage unavailable (private window).
   - Remote Config: silent fallback (should stay silent).
   - App: unknown route (404); render crash; offline start (App Check reload prompt from Day 3); service-worker update.
2. Shared component src/components/StateMessage.tsx: icon + title + one-sentence body + optional primary action (Retry / Reload / Go to Home) + optional secondary action. Variants: info, warning, error, empty. Use it for all inline states so wording and look are consistent. Toasts only for short-lived confirmations and background errors.
3. Route-level ErrorBoundary (src/components/ErrorBoundary.tsx) around each page's content: "Something went wrong on this page." + "Reload" + "Go to Home". Never show the error message or stack (they can contain letter text); no console output from the boundary (React already reports in dev).
4. 404 route: "This page doesn't exist." + "Go to Home".
5. Service-worker updates (finding 15): find out from the plugin's code whether "autoUpdate" reloads open pages. If it can reload while a result is on screen, switch to registerType "prompt" with the plugin's virtual register module and show a non-blocking toast "A new version is ready." with "Reload". Offline behaviour and precache must stay the same. Report what you found either way.
6. Never lose input: on any error, the pasted text or chosen image stays selected so "Try again" doesn't need re-uploading. Retry re-runs from the failed step where the hook supports it.
7. "Still working…" hint at 30 s for on-device extraction, with the existing Cancel.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new npm dependencies. No changes to routing decisions, redaction or consent; this phase changes only what the user sees.
- Error messages never include letter text, model output, keys or tokens.
- Privacy invariant tests must still pass.
</constraints>

<verification>
npm test, npm run build, npx oxlint — all pass.
</verification>

<output_format>
## State inventory (the table, with a "fixed in this phase" column)
## Service-worker update behaviour (what the plugin does, what you changed)
## Changes
## How to trigger each state for testing (DevTools tricks: Offline, request blocking of firebasevertexai.googleapis.com / generativelanguage.googleapis.com, a .pdf file, a 20 MB image, /nope, ?nano=off, clearing site data)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** use the "How to trigger each state" list. At least: offline, a blocked AI request, a `.pdf` upload, `/nope`. Commit, then **deploy** (`npm run build && firebase deploy --only hosting`).

---

### Phase 5 — Visual polish, metadata, favicon, OG image (D4.3)

Use **plan mode**.

````text
<context>
Day 4 of LetterLens, Phase 5 of 9 (plan task D4.3; Part A finding 13 for the OG image note in docs/LetterLens-Day4-Prompts.md). Read CLAUDE.md first and follow it. Re-read index.html, src/index.css (Tailwind v4 theme / shadcn CSS variables), src/components/AppLayout.tsx, every page and component, vite.config.ts (precache globs), .env.example, public/.
Direction: refine, don't redesign. Calm, trustworthy, "official letter made simple". One accent colour, generous whitespace, clear hierarchy. Judges will see it at 1280 px on a laptop and possibly at 375 px on a phone.
</context>

<task>
1. Consistency pass (show a before/after list in the plan):
   - One spacing scale for page padding, card padding and gaps; one heading scale (page title, section title, card title).
   - Exactly one primary button per view; others secondary/ghost.
   - Badges and check tags (Found in letter / Please verify / On-device / Cloud) use the same sizes and colour roles everywhere, with icons + text (colour never the only signal).
   - Loading skeletons match the final layout (no layout jump when results arrive).
   - Check 375 px, 768 px and 1280 px for: Home (idle, result, consent dialog, Explain panel, checklist), Deadlines, Settings, How it works. No horizontal scroll at 375 px.
2. Accessibility: html lang="en"; a "Skip to content" link; landmarks (header, nav, main, footer); visible focus everywhere; text contrast ≥ 4.5:1 on the amber/blue highlights; all icons decorative (aria-hidden) unless they carry meaning; dialogs labelled; RTL blocks keep correct lang/dir.
3. index.html metadata:
   - <title>LetterLens — understand German official letters, privately</title>
   - meta description (≤ 155 chars), theme-color, and Open Graph + Twitter card tags (og:title, og:description, og:type website, og:url, og:image 1200×630, twitter:card summary_large_image).
   - Absolute URLs via Vite's %VITE_PUBLIC_URL% HTML replacement. Add VITE_PUBLIC_URL to .env.example with a comment ("your https://<project>.web.app URL"). Don't read .env.local; tell me to add the value.
4. Favicon: public/favicon.svg (simple, recognisable at 16 px: a letter/envelope with a lens, in the accent colour), linked with type="image/svg+xml". Remove the default Vite favicon.
5. OG image: design design/og-image.svg (1200×630): app name, the tagline "Don't just translate the letter. Know what to do.", a small mock of a result card with an "On-device" badge, and a "SAMPLE" mark on anything letter-like. No real personal data, no third-party logos. The PNG must be rendered by me (social sites don't accept SVG): give exact steps (open the SVG in Chrome → DevTools device toolbar 1200×630 → "Capture screenshot") and the target path public/og-image.png. Exclude og-image.png from the service-worker precache (globIgnores).
6. Copy pass: sentence case everywhere; no internal terms in user-facing text outside "Under the hood"; the same name for the same thing everywhere (e.g. always "private mode", always "Explain more").
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new npm dependencies, no new fonts. Use the existing shadcn/Tailwind tokens; change token values in one place rather than per component.
- No behaviour changes. Privacy invariant tests must still pass.
</constraints>

<verification>
npm test, npm run build, npx oxlint — all pass.
</verification>

<output_format>
## Changes (grouped: layout, components, accessibility, metadata, assets)
## My steps (render og-image.png; add VITE_PUBLIC_URL to .env.local; Lighthouse on npm run preview AND on hosted: target Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90 — exact DevTools clicks)
## Screens to capture for README / Devpost (list with the exact state to show)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** render `og-image.png`, set `VITE_PUBLIC_URL`, run Lighthouse (DevTools → Lighthouse → Mobile + Desktop). Send any score below target to Part D1. Commit.

---

### Phase 6 — Bundle split (optional, cut first)

Use **plan mode**. Skip this phase if you're behind schedule.

````text
<context>
Day 4 of LetterLens, Phase 6 of 9 (Part A finding 16 in docs/LetterLens-Day4-Prompts.md). Read CLAUDE.md first and follow it. Re-read src/App.tsx, src/main.tsx, src/lib/firebase.ts, src/lib/deadlines.ts, src/lib/rulesSelfTest.ts, src/lib/config.ts, src/pages/*.tsx, src/components/ExplainPanel.tsx, src/components/ChecklistCard.tsx, vite.config.ts.
The main chunk App-*.js is 964 kB (300 kB gzip) and loads at startup, including Firestore. Target: startup JS under 500 kB (uncompressed) without changing behaviour, and offline must still work.
</context>

<task>
1. MEASURE FIRST: npm run build; list every chunk and what's in it (use the build output and, if needed, a temporary rollup-plugin-visualizer-free approach: inspect the chunk files for module names). Report the top 10 modules by size in the startup chunks.
2. Plan the smallest set of splits, for example:
   - React.lazy routes for Deadlines, Settings, How it works (with a Suspense fallback that uses the existing Skeleton).
   - Firestore: move getFirestore() out of startup into an async getDb() used by deadlines.ts (dynamic import("firebase/firestore")). App Check and Auth stay at startup (App Check must be initialised before any Firebase call).
   - React.lazy for ExplainPanel and ChecklistCard if they pull in large modules.
3. STOP RULE: if a split would change the order of App Check initialisation, the consent flow, the privacy routing or the redaction map handling, don't do it; report it instead.
4. Check that the service worker still precaches every new chunk (globPatterns covers **/*.js), so offline navigation to a lazy route works.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new dependencies. No behaviour changes. Privacy invariant tests must still pass (update R4 only if a Firestore write function moves within deadlines.ts; never add a new file to the allow-list without telling me).
</constraints>

<verification>
npm test, npm run build, npx oxlint — all pass. Report chunk sizes before/after and the precache entry count/size.
</verification>

<output_format>
## Before (chunks)
## Changes
## After (chunks; startup total)
## Re-test for me (offline O1–O5 on npm run preview; Deadlines save/load with App Check enforced; first load on a throttled "Fast 4G" profile)
## Suggested commit message (do not run it)
</output_format>
````

**You check:** the offline rows (Day 3 Part C, O1–O5) on `npm run preview`, and Deadlines save/load. Commit, then **deploy**.

---

### Phase 7 — Test matrix, video script, demo runbook, Devpost draft (D4.4, D4.6)

Use **plan mode**. This phase writes documentation only. No app code changes.

````text
<context>
Day 4 of LetterLens, Phase 7 of 9 (plan tasks D4.4 and D4.6; Part A finding 17 in docs/LetterLens-Day4-Prompts.md). Read CLAUDE.md first and follow it. Read LetterLens-5-Day-Plan.md §0, §11 (video script), §12 (README outline), §13 (Devpost outline), §14 (final checklist); the Day 2 prompt pack Part E, docs/LetterLens-Day3-Prompts.md Part C, and the plan's D4.4 matrix; then every page and component so you use the EXACT button labels and texts that are in the app now.
You can't run the browser tests yourself. Your job is to write precise documents a human can follow without guessing.
</context>

<task>
1. docs/TEST-MATRIX.md — one consolidated matrix replacing the Day 2, Day 3 and plan D4.4 tables.
   - Columns: ID (T01…) | Priority (P0 must pass before recording/submitting · P1 · P2) | Area | Steps (exact clicks and labels) | Expected | Hosted · Nano (Route A) | Hosted · ?nano=off | Fresh profile (judge view) | Phone | Notes.
   - Cover: the 5 samples (deadline, amount, check tags, highlights), paste text, photo + camera, consent + redaction preview (named things that must NOT appear), Explain in all 4 languages incl. RTL, caching, Explain always asks, date of birth redaction, checklist badge + payload, Save / Deadlines / done / delete + undo, calendar .ics + Google link, Settings, onboarding first run, How it works, every state from Phase 4, offline O-rows, Remote Config switch and blocking, App Check enforced, Lighthouse targets, 375 px.
   - Network checks are explicit: which request to look for (generateContent on firebasevertexai.googleapis.com or the AI endpoint the app really uses — check the SDK) and what the payload must or must not contain.
   - Top section: "Before you test" (clear site data, which Chrome profile, how to check Nano status) and a results summary line to fill in.
2. docs/VIDEO-SCRIPT.md — ≤ 3:00, based on plan §11, rewritten for the app as it is now:
   - Table: time | what's on screen (exact clicks and labels) | voice-over (exact words) | on-screen caption.
   - Voice-over total 360–400 words (≈ 140 words per minute). Give the word count per scene and in total.
   - Claims check (finding 17): list every privacy claim in the voice-over with the code that makes it true (file:line). Use "your letter never leaves your device without your approval", not "nothing leaves". Scene 2:15 uses ?nano=off on the Nano laptop: the test-mode banner is visible, so the voice-over says "here I simulate a laptop without Gemini Nano" (or record that scene on a second machine). Scene 1:15 (Wi-Fi off): the page must already be loaded online; say so in the runbook. Don't say a Rundfunkbeitrag amount out loud.
   - Show the Network tab once (Route A: no AI request; Explain: payload with placeholders only). That's the strongest proof for judges.
3. docs/DEMO-RUNBOOK.md — how to set up a recording session:
   - Machine checklist: Chrome version, Nano "available" (chrome://on-device-internals), model warmed up (run one sample before recording so the first run isn't slow), notifications off, 1920×1080, browser zoom, bookmarks bar hidden, DevTools docked and sized for the Network shot, Settings filled with the FICTIONAL sample recipient or empty, onboarding reset or dismissed, Deadlines list prepared, Wi-Fi toggle reachable.
   - Take order (record scene by scene; what to reset between takes).
   - Fallbacks: what to do if Nano is slow, the cloud returns 429 (switch explain_model via Remote Config), or Wi-Fi off breaks something.
4. docs/DEVPOST-DRAFT.md — following plan §13: Inspiration (Ayesha + placeholders [QUOTE 1], [QUOTE 2] for the real user quotes), What it does, How we built it (hybrid routes table, validation layer, two-layer redaction + date of birth, App Check, Auth, Firestore metadata-only rules, Remote Config, Hosting, offline), Challenges (from the Day 1–3 known limitations and test results), Accomplishments, What we learned, What's next. Every technical claim consistent with the code and with How it works.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- Documentation only: don't change any file under src/, public/ or config files.
- Use exact UI labels from the code. If a label in plan §11 doesn't exist in the app, use the real one and note the difference.
- No real personal data anywhere; samples are SAMPLE and the recipient is fictional.
</constraints>

<verification>
npm test passes (nothing should have changed). List any statement you couldn't verify in the code.
</verification>

<output_format>
## Files written (with row counts / word counts)
## Claims check (table: claim | where it's true in code | wording used)
## Unverified statements (or "None")
## Suggested commit message (do not run it)
</output_format>
````

**You check:** the Tester runs every **P0** row of `docs/TEST-MATRIX.md` on the hosted URL tonight. The Story teammate reads `VIDEO-SCRIPT.md` aloud with a timer. Commit.

---

### Phase 8 — Fix the top confusions from user testing (D4.5)

Use **plan mode**. Paste after the user sessions (Part E). Repeat if there's time.

````text
<context>
Day 4 of LetterLens, Phase 8 of 9 (plan task D4.5). Read CLAUDE.md first and follow it. We showed the hosted app to real users (international students; some on phones, so the cloud path). Below are our notes. Fix the top 2 confusions with the smallest changes.
</context>

<feedback>
Session 1: [who (anonymised, e.g. "Master's student, Munich, 4 months in Germany"), device, which letter/sample]
  Where they hesitated or got it wrong: [observations, in order]
  What they said (quote, with permission): "[ ]"
Session 2: [ ]
Session 3: [ ]
Our own top confusions (ranked): 1. [ ] 2. [ ] 3. [ ]
</feedback>

<task>
1. READ-ONLY first: for each confusion, the UI element responsible (file:line), why it confuses (wording, order, visibility, missing feedback), and the smallest fix. Estimate effort (S / M / L) and impact (how many sessions hit it).
2. Recommend the top 2 by impact ÷ effort. Show the exact before/after copy or layout change. Then STOP and wait for my "go".
3. After "go": implement only those 2. Copy changes go through the same wording rules (sentence case, no internal terms).
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command.
- No new dependencies. Never weaken consent, redaction or the preview to "reduce friction"; if a confusion is about the privacy steps, fix the explanation, not the step.
- Privacy invariant tests must still pass.
</constraints>

<verification>
npm test, npm run build, npx oxlint — all pass.
</verification>

<output_format>
## Diagnosis (table: confusion | element (file:line) | cause | fix | effort | impact)
## Top 2 with before/after — then wait
## After "go": Changes + Suggested commit message (do not run it)
</output_format>
````

**You check:** if possible, show the fixed version to one of the same testers again. Keep the quotes for Devpost. Commit.

---

### Phase 9 — End-of-day audit and report (D4.7)

Use **plan mode**.

````text
<context>
End of Day 4 of LetterLens, Phase 9 of 9 (plan task D4.7). Read CLAUDE.md first and follow it. Read docs/LetterLens-Day3-Report.md (yesterday's audit format), docs/TEST-MATRIX.md, and plan §10 (Day 5) and §14 (final submission checklist). Tomorrow is submission day. The Devpost deadline is [date, time, time zone → PKT].
</context>

<task>
1. Privacy audit — same rules as Day 3 (a–i), PASS / FAIL with file:line. For each rule, say whether an invariant test now covers it (Phase 2) or it's still manual. Plus new checks: DOB rule; checklist map lifecycle; onboarding storage key; How it works claims match the code; error messages contain no letter text or model output.
   Fix a FAIL directly only if it's under ~10 lines; otherwise stop and describe it.
2. npm run build: chunk sizes, startup total, precache count and size (compare with Day 3: 964 kB main chunk, 26 entries, 14.5 MiB).
3. Plan §14 final checklist: status of each item (done / to do tomorrow / needs a human), with evidence. Include: firebase/ai imported and called in src/lib/models.ts; no debug token committed; .env not tracked; samples marked SAMPLE; Apache-2.0 LICENSE present.
4. Write the end-of-day report as docs/LetterLens-Day4-Report.md AND reply with the same content.
</task>

<constraints>
- Follow CLAUDE.md. Never run git add, git commit, git push or any git write command. Do not run firebase deploy.
- No new dependencies. No refactors beyond audit fixes.
</constraints>

<verification>
npm test, npm run build, npx oxlint — all pass.
</verification>

<output_format>
## Privacy audit (table: rule | evidence | covered by invariant test? | PASS/FAIL | fix)
## Build (chunks, startup total, precache) vs Day 3
## Day 4 status vs plan (table D4.1–D4.7: done / partial / cut + note)
## Final submission checklist (plan §14) status
## Day 5 runbook (hour-by-hour from now to the deadline minus 3 hours, using plan §10: README, video recording + edit + upload, Devpost form, final checks; mark what can start tonight)
## Progress log entry (one paragraph for plan §19)
## Decisions log rows (for plan §16)
## Known limitations (final list for README / Devpost)
## Suggested commit message (do not run it)
</output_format>
````

**Then you:** `npm run build` → `firebase deploy --only hosting` → full P0 matrix on hosted → `git add -A && git commit -m "<suggested message>" && git push` → update the plan (Part G) → rehearse the video once with a timer.

---

## Part D — Reusable prompts

### D1. Debugging (any time something breaks)

````text
<context>
LetterLens, Day 4, Phase [N], task [D4.x]. Read CLAUDE.md and follow it.
</context>

<problem>
Where: [localhost:5173 / preview :4173 / hosted] · [?nano=on / off] · [online / offline] · [desktop / phone] · Firestore App Check [enforced / not]
What I did: [steps, which sample]
What I expected: [expected]
What happened: [actual]
Error text (full, keys/tokens removed): [paste]
Test matrix row: [T-ID, if any]
</problem>

<task>
1. List the 2–3 most likely causes, most likely first, with evidence (file:line).
2. Propose the smallest fix. Show the plan and wait for my "go" before editing.
3. After the fix, run npm test (incl. privacy invariants), npm run build and npx oxlint.
</task>

<constraints>
Never run git write commands. Don't refactor unrelated code. No new dependencies without asking. Never weaken a privacy rule to make something work. If the fix touches redaction, consent, the service worker, Remote Config or Firestore, say so explicitly.
</constraints>
````

### D2. UI fix from a screenshot

Drag the screenshot into the Claude Code terminal, then paste:

````text
<context>
LetterLens, Day 4. Read CLAUDE.md and follow it. The attached screenshot shows [page / component / state] at [width] px on [desktop / phone].
</context>

<problem>
[What looks wrong, e.g. "the Explain button wraps under the language picker at 375 px"]
</problem>

<task>
Find the component and classes responsible, propose the smallest change (show the diff), wait for my "go", then apply it and run npm run build and npx oxlint.
</task>

<constraints>
Never run git write commands. shadcn + Tailwind tokens only; no new dependencies; don't restyle unrelated components; no behaviour changes.
</constraints>
````

### D3. Bug report template (Tester → Driver)

```
T-ID / area:
Where: hosted / local · ?nano=on/off · online/offline · desktop/phone · Chrome version
Steps:
Expected:
Actual:
Screenshot / console error (keys and tokens removed):
Severity: P0 (demo/privacy/data loss) · P1 (visible bug) · P2 (cosmetic)
```

---

## Part E — User sessions guide (D4.5, for the Story teammate)

**Who:** 2–3 international students, ideally in Germany (from your D0.6 messages). A video call with screen share works.
**Length:** 10–15 minutes each. **Use the hosted URL.** Phones are welcome: they test the cloud path.
**Privacy:** ask them to use a **sample letter**. If they want to try a real letter, explain the consent step first, and never ask them to share it with you.

1. **Context (1 min):** "We're testing an app, not you. Think aloud. There are no wrong answers."
2. **Task 1 (3 min):** open the URL, no instructions. "You got this letter. Find out what you have to do and by when." Watch silently; note every hesitation and wrong click, in order.
3. **Task 2 (3 min):** "You don't understand the letter well. Get an explanation in your language." Watch whether they understand the preview ("What do you think this screen is for?").
4. **Task 3 (2 min):** "Make sure you don't forget the deadline." (Save / calendar.)
5. **Three questions (3 min):**
   - "What did you think happened to your letter? Where did it go?"
   - "What was confusing or surprising?"
   - "Would you use this for your next letter? Why / why not?"
6. **Quote permission:** "Can we quote you on our hackathon page as '[first name or initial], [study], [city]'?" Write the quote word for word.
7. Fill in the Phase 8 `<feedback>` block right after each session.

---

## Part F — Day 4 additions to the test matrix

Phase 7 merges these into `docs/TEST-MATRIX.md`. Until then, use this short list.

| # | Check | Priority |
|---|---|---|
| F1 | Clear site data → Welcome card → "Try a sample letter" → result in one click | P0 |
| F2 | Welcome step 3 text matches the device (Nano machine vs `?nano=off`) | P0 |
| F3 | How it works: every row matches what actually happens (Network tab) | P1 |
| F4 | Phone: "Take a photo" opens the camera; result readable at 375 px | P1 |
| F5 | "geb. 12.03.2001" → `[DOB_1]` in the Explain preview; deadlines unchanged | P0 |
| F6 | Checklist on `?nano=off` shows real values, not `[ID_1]` | P1 |
| F7 | Offline, blocked AI request, `.pdf` upload, `/nope`, render error: each shows a clear message with an action | P1 |
| F8 | A new deploy while a result is on screen doesn't reload the page | P1 |
| F9 | Firestore App Check enforced: save/load works on hosted and localhost | P0 |
| F10 | Lighthouse (hosted): Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90 | P1 |
| F11 | Sharing the hosted URL in WhatsApp/LinkedIn shows the OG image | P2 |
| F12 | `npm test` includes the privacy invariant tests and they pass | P0 |

---

## Part G — Plan and CLAUDE.md updates for tonight

**CLAUDE.md additions (paste yourself after Phase 9):**
- Dates of birth after `geb.` / `geboren am` / `Geburtsdatum` are redacted as `[DOB_n]`; no other date is ever redacted.
- Every redaction map (extraction, Explain, checklist) lives only in a hook ref and is cleared after use.
- `src/privacy.invariants.test.ts` is a tripwire: never change its allow-lists without a human decision.
- Allowed browser storage keys: `letterlens.profile.v1`, `letterlens.nanoOverride`, `letterlens.onboarded.v1`.
- User-facing privacy claims must match the code ("your letter never leaves without your approval", not "nothing leaves").

**Plan corrections:**
- §4.5: add `[DOB_n]`, the `geb.` rule and the maiden-name rule.
- §10: fill in the Devpost deadline (with time zone).
- §11: replace the script with `docs/VIDEO-SCRIPT.md`.
- §17: close "Exact Devpost submission deadline". Close the Rundfunkbeitrag question ("not said in the video").

**§16 Decisions log rows:**

| Date | Decision | Why |
|---|---|---|
| 29 Nov | Dates of birth redacted after `geb.` / `geboren am` / `Geburtsdatum`; maiden name after `geb.` | Common in Ausländerbehörde / Krankenkasse letters; no other dates touched |
| 29 Nov | Checklist map kept in a hook ref; items restored locally | Users saw raw placeholders on Route B |
| 29 Nov | Privacy audit rules turned into invariant tests | Polish and the final rush can't break them silently |
| 29 Nov | Onboarding is an inline card, one click to a sample; privacy text depends on the device | Judges have ~60 s; claims must be true on every device |
| 29 Nov | "How it works" page with plain-language routes + "Under the hood" | Makes hybrid inference visible to users and judges |
| 29 Nov | Service-worker update never reloads a page with a result on screen | Avoid losing the user's letter |
| 29 Nov | Firestore App Check enforced | Planned since Day 1, done after testing |
| 29 Nov | `npm audit fix` not run; advisories documented | They're in build-time / Node-only code; a forced fix could change the `firebase` version |

**§18 Status board:** D3 → ✅, D4 → ✅ (or 🟨 + note). **§19 Progress log:** paste Phase 9's entry.
