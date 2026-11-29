# LetterLens — Day 4 summary (Sun 29 Nov)

For teammates joining the `feat/day4` branch. Read this first, then `CLAUDE.md` (the project rules).
Plan reference: `docs/LetterLens-5-Day-Plan.md` §9 (tasks D4.1–D4.7). Detailed prompts: `docs/LetterLens-Day4-Prompts.md`.

---

## 1. Where things stand

| | |
|---|---|
| **Branch** | `feat/day4` — 7 commits on top of `main` (not merged yet) |
| **Checks** | `npm test` 200 tests (14 files) · `npm run build` passes · `npx oxlint` clean |
| **Browser testing** | ⚠️ **Not done yet.** Everything below was checked by reading code, unit tests and build output. No Day 3 or Day 4 feature has been confirmed in a real Chrome. Run `docs/TEST-MATRIX.md` before trusting anything. |
| **Hosting** | ⚠️ **Not deployed yet.** The project is linked (`.firebaserc`, still uncommitted), but no `firebase deploy` has been run. See §6. |
| **Not done today** | Phase 8 (fix confusions from user sessions — no sessions held yet), Phase 9 (end-of-day audit), user quotes, video recording |

**In one sentence:** Day 4 made LetterLens feel like a product (onboarding, error states, polish, faster start-up), closed two privacy gaps (dates of birth, checklist placeholders), turned the privacy audit into automatic tests, and wrote the test, video and Devpost documents.

---

## 2. The 7 commits

| # | Commit | Phase / plan task | What it does |
|---|---|---|---|
| 1 | `fccd1c7` | — | Adds `docs/LetterLens-Day4-Prompts.md` (the Day 4 prompt pack). Docs only. (The commit title is generic; this is all it contains.) |
| 2 | `986be29` | Phase 2 · Day 3 carry-over | Dates of birth and maiden names are redacted; checklist items show real details instead of `[ID_1]`; privacy invariant tests R1–R9 |
| 3 | `13d2631` | Phase 3 · D4.1 | First-run welcome card with one-click sample, "How it works" page, "Take a photo" button, header link |
| 4 | `dc6244e` | Phase 4 · D4.2 | Shared error/empty-state component, error boundary, 404 page, Cancel + "Still working…" hint, input kept after errors, service-worker update toast |
| 5 | `d865fa0` | Phase 5 · D4.3 | Accent colour, shared chip styles, heading scale, skip link + footer, page metadata + Open Graph tags, new favicon, OG image design |
| 6 | `185e02d` | Phase 6 · finding 16 | Firestore and three pages load on demand: startup JavaScript 1,234 kB → 747 kB |
| 7 | `3af2c6b` | Phase 7 · D4.4, D4.6 | `TEST-MATRIX.md`, `VIDEO-SCRIPT.md`, `DEMO-RUNBOOK.md`, `DEVPOST-DRAFT.md`. Docs only. |

Phase 1 (triage of the Day 3 test results) produced no commit: the only fix was a local `npm ci` (see §7, "Packages").

---

## 3. What changed, phase by phase

### Phase 2 — Privacy hardening (`986be29`)
- **Dates of birth → `[DOB_n]`.** Only a date directly after `geb.`, `geb. am`, `geboren am`, `Geburtsdatum`, `Geb.-Datum` or `Geburtstag` is replaced. **No other date is ever redacted** (deadlines, letter dates and periods must survive for the explanation). Rule in `src/lib/redact.ts` (`DOB_RE`).
- **Maiden names:** `geb. Malik` → `geb. [NAME_n]`.
- New placeholder kind `dob`; the consent/preview summary says "1 date of birth". The Explain prompt mentions `[DOB_1]` (in `src/lib/prompts.ts` **and** `remoteconfig.template.json`).
- **Checklist restore:** new hook `src/hooks/useChecklist.ts` keeps the checklist's redaction map in a ref for one run and puts real values back into the items on the device. `buildChecklistInput()` still returns exactly the same text sent to the model.
- **Privacy invariant tests** `src/privacy.invariants.test.ts` (see §5). Type-checked via `tsconfig.node.json` (needs Node types), excluded from `tsconfig.app.json`.

### Phase 3 — Onboarding, How it works, camera (`13d2631`)
- **Welcome card** (`src/components/Welcome.tsx`) at the top of Home on first visit. Inline, never a modal. **Try a sample letter** runs sample 01 in one click; **Use my own letter** and **Skip** close it. Stored as `letterlens.onboarded.v1` in localStorage (`src/lib/onboarding.ts`).
- Step 3 of the card depends on the device (it must always be true): "Private on this device" only when Gemini Nano is ready; otherwise "Your letter stays private" / "Private mode needs a one-time download".
- **How it works** page `/how-it-works` (`src/pages/HowItWorks.tsx`): plain-language table + collapsible "Under the hood (for developers and judges)".
- **Take a photo** (`capture="environment"`, opens the phone camera) next to **Choose a file** in the Photo tab.

### Phase 4 — Error and empty states (`dc6244e`)
- `src/components/StateMessage.tsx`: one look for every inline state (info / warning / error / empty, title + sentence + actions).
- `src/components/ErrorBoundary.tsx` around every page: a crash shows "Something went wrong on this page." + Reload / Go to Home. It **never shows or logs the error** (it can contain letter text).
- 404 page (`src/pages/NotFound.tsx`).
- **Cancel** while reading/understanding; "Still working…" hint after 30 s.
- **Input is kept:** the upload panel stays mounted (just hidden) during a run, so after an error **Change the letter** shows the same photo/text.
- Better messages: OCR failures no longer say "Cloud mode needs internet"; an unreadable model answer → "The answer came back in a format we couldn't read." (and the error **no longer carries model output**); "not an official letter" hint; Settings warns when the browser blocks storage instead of falsely saying "Saved".
- **Service-worker update:** verified in the plugin source that the app is **never reloaded automatically**. A toast "A new version is ready." with **Reload** appears instead.

### Phase 5 — Visual polish and metadata (`d865fa0`)
- One accent colour (deep blue `#26529c`) and darker muted text, set **once** in `src/index.css` tokens. All contrast pairs ≥ 4.5:1.
- `src/lib/chip.ts`: one chip style for every badge/tag (success / info / warning / danger / neutral).
- Heading scale, one primary button per view (Save deadline on the result view), skip link, `<main>` landmark, footer.
- `index.html`: title, description, theme colour, Open Graph + Twitter tags using `%VITE_PUBLIC_URL%`.
- New favicon (`public/favicon.svg`, envelope + lens). Removed Vite's unused `public/icons.svg`.
- OG image design `design/og-image.svg` (1200×630). The PNG (`public/og-image.png`) **still has to be rendered** (§6, step 5). It's excluded from the service-worker precache.

### Phase 6 — Bundle split (`185e02d`)
- Firestore moved out of `src/lib/firebase.ts` into `src/lib/db.ts`, imported only by `deadlines.ts` and the dev-only `rulesSelfTest.ts`.
- **Save deadline** loads `deadlines.ts` on click (`await import(...)`); Deadlines, Settings and How it works are lazy routes with a skeleton fallback.
- App Check, Auth and AI are still initialised at startup, **before** any Firebase call (unchanged order).
- Result: startup JS **1,234 kB → 747 kB** (gzip 385 → 240 kB); main chunk 412 kB. Precache 31 entries (all lazy chunks included, so pages still open offline).

### Phase 7 — Documents (`3af2c6b`)
- `docs/TEST-MATRIX.md` — 66 rows (T01–T57, O1–O9) with exact UI labels, Network checks and priorities (30 × P0).
- `docs/VIDEO-SCRIPT.md` — 6 scenes, 367 words, with a claims check (every claim → file:line).
- `docs/DEMO-RUNBOOK.md` — recording setup, take order, fallbacks.
- `docs/DEVPOST-DRAFT.md` — full Devpost text with `[QUOTE 1]` / `[QUOTE 2]` placeholders.

---

## 4. Set up on your machine

1. **Chrome 149+** on desktop. Other browsers (Edge, Firefox) are not supported for the on-device path.
2. **Node.js 22+**, then in the repo:
   ```bash
   git switch feat/day4
   npm ci          # NOT npm install; restores exactly the locked versions (incl. vite-plugin-pwa 2.0.0)
   ```
3. **`.env.local`** in the project root (ask Asjad privately; never commit it). It needs every key in `.env.example`, **including the new one**:
   ```
   VITE_PUBLIC_URL=https://letterlens-1d31c.web.app
   ```
   (no trailing slash). Without it the dev server prints `%VITE_PUBLIC_URL% is not defined…` warnings (harmless, but the link-preview tags stay broken). **Restart `npm run dev` after editing `.env.local`.**
4. `npm run dev` → `http://localhost:5173` → DevTools console → copy the **App Check debug token** → send it to Asjad privately → he registers it in Firebase console → Security → App Check → Apps → Manage debug tokens. Each Chrome profile has its own token.
5. **Gemini Nano:** `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → Enabled → Relaunch → check `chrome://on-device-internals` → in the app click **Enable private mode** until the header shows **Private mode on**. Needs ≥ 22 GB free disk and a GPU with > 4 GB VRAM or 16 GB RAM + 4 cores.
6. **Test without Nano on the same machine:** add `?nano=off` (amber test banner); `?nano=on` turns it off. Chrome profiles share the flag and the model, so a second profile doesn't help.

| Command | Use |
|---|---|
| `npm run dev` | Dev server, `localhost:5173` (no service worker) |
| `npm run build && npm run preview` | Production build, `localhost:4173` (service worker, offline tests). Cloud features may fail here: real reCAPTCHA doesn't allow localhost. |
| `npm test` | 200 unit tests incl. privacy invariants |
| `npx oxlint` | Lint |
| `localhost:5173/dev` | Dev Lab (dev server only): cloud smoke test, Firestore rules self-test |

---

## 5. Be careful about — privacy rules

These are binding (`CLAUDE.md`). Breaking one breaks the core promise of the project.

1. **Raw letter text never goes to the cloud.** Only Gemini Nano (`ONLY_ON_DEVICE`) gets unredacted text.
2. **Cloud calls only with redacted text and after the user approved it.** Extraction: consent dialog. Explain more: preview + approval **every time** (it never uses the extraction's "Don't ask again").
3. **Never switch extraction to `PREFER_ON_DEVICE`.** On a device without Nano it would silently send the unredacted letter to the cloud. `PREFER_ON_DEVICE` is allowed **only** in the checklist model, whose input has no letter text.
4. **`ONLY_ON_DEVICE` alone doesn't stop cloud calls** when Chrome's Prompt API is missing (SDK behaviour). The app checks Nano readiness before every on-device call — don't remove `assertOnDeviceReady()`.
5. **Firestore stores deadline metadata only** (9 fields). The rules reject anything else (`hasOnly`). Never store OCR text, images, redaction maps, explanations, quotes or summaries.
6. **Redaction maps live only in a hook ref** (extraction, Explain, checklist) and are cleared after use. Never in state, props, storage, Firestore or logs.
7. **Every model output goes through `validate()`** before display. Failed fields are shown with "Please verify", never hidden, never shown as confirmed.
8. **Allowed browser storage keys:** `letterlens.profile.v1`, `letterlens.nanoOverride`, `letterlens.onboarded.v1`. Nothing else.
9. **No `console.log`** of letter text, redacted text, maps, explanations or checklist content. Error messages shown to users are fixed sentences, never the raw error (it can quote the letter).
10. **Dates are never redacted**, except dates of birth after the `geb.` triggers. Deadlines must survive.
11. **User-facing privacy claims must match the code.** Say "**your letter** never leaves your device without your approval", **not** "nothing leaves your device": the checklist may use the cloud (with extracted facts only), and sign-in, App Check and Remote Config always talk to Google.

### The privacy invariant tests (`src/privacy.invariants.test.ts`)
They scan `src/` and fail with a clear message if a rule is broken. **They are tripwires, not proof.** If one fails, a **human** decides whether the new code is safe — **never just add your file to an allow-list to make it pass.**

| Rule | Checks |
|---|---|
| R1 | `PREFER_*` (and the SDK's raw `"prefer_on_device"` strings) only inside `getChecklistModel()`; `HowItWorks.tsx` may name the modes in text only |
| R2 | No `runtimeCaching` in `vite.config.ts`; `/__/` URLs never served from the cache |
| R3 | localStorage/sessionStorage only in `profile.ts`, `nano.ts`, `onboarding.ts`, with the 3 allowed keys |
| R4 | Firestore writes only in `deadlines.ts` (+ dev-only `rulesSelfTest.ts`) |
| R5 | No `console.log` outside the Dev Lab; other console calls only in audited files |
| R6 | No `dangerouslySetInnerHTML` / `innerHTML` / `outerHTML` |
| R7 | Cloud functions imported only by their hooks (`extractInCloudRoute` → `useLetterAnalysis`, `explainInCloud` → `useExplain`, `runChecklist` → `useChecklist`) |
| R8 | `firestore.rules` uses `keys().hasOnly(` for deadlines |
| R9 | A redaction map is never passed to state, dispatch, storage, Firestore or the console |

---

## 6. Hosting — not done yet (step by step)

The repo is prepared (`firebase.json` has hosting, routing and cache headers). **Do not run `firebase init hosting`** — it would overwrite `firebase.json`.

1. `firebase login` → `firebase projects:list` shows `letterlens-1d31c`.
2. `firebase use --add` → `letterlens-1d31c` → alias `default`. (Already done: `.firebaserc` exists — commit it, it only holds the project ID.)
3. **reCAPTCHA domains (easy to miss):** Google Cloud console → Security → reCAPTCHA → the website key → add `letterlens-1d31c.web.app` and `letterlens-1d31c.firebaseapp.com`. Without this, every AI call on the hosted site fails ("App Check token is invalid"). Also check Firebase console → App Check → Apps (provider reCAPTCHA Enterprise, same key) and Authentication → Settings → Authorized domains.
4. `VITE_PUBLIC_URL` in `.env.local` (§4).
5. Optional: render `public/og-image.png` — open `design/og-image.svg` in Chrome → F12 → Ctrl+Shift+M → Responsive 1200 × 630 → ⋮ → Capture screenshot → save as `public/og-image.png` → commit.
6. `npm ci && npm run build` (no errors, no `%VITE_PUBLIC_URL%` warning).
7. Firestore must exist (console → Firestore Database → Create database, production mode, e.g. `europe-west3`; the location can't be changed later). Then `firebase deploy --only firestore:rules`.
8. `firebase deploy --only hosting` → `https://letterlens-1d31c.web.app`.
9. Optional: `firebase deploy --only remoteconfig` — ⚠️ **replaces the whole Remote Config template.** Check the console for manual edits first and copy them into `remoteconfig.template.json`.
10. Verify: welcome card loads; sample on device; `?nano=off` → consent → **Cloud · details removed** (proves step 3); Save deadline; phone.
11. Then turn on Firestore App Check enforcement (console → App Check → APIs → Cloud Firestore → Enforce), wait ~15 min, re-test saving on hosted **and** localhost.

From then on: `npm run build && firebase deploy --only hosting`.

---

## 7. Be careful about — practical gotchas

- **Packages:** after pulling, always `npm ci`. This morning the build failed because `vite-plugin-pwa` was in `package.json` but not installed. **Never run `npm audit fix --force`**: it can change the `firebase` version the app is built on. The 4 high audit findings come from `@grpc/grpc-js` (Firestore's Node.js transport) and are **not in the browser bundle**; the 4 moderate ones are build-time only (`workbox-build` → `glob`/`minimatch`).
- **`.env.local` is never committed, read by tools or pasted in chats.** Same for the App Check debug token (treat it like a password).
- **Restart the dev server** after editing `.env.local`.
- **Service worker only in production builds.** Offline tests need `npm run preview` or the hosted URL, not `npm run dev`. The page must be **loaded online once** before offline works. A page **opened** offline needs a reload before cloud features work (App Check limitation).
- **`?nano=off` sticks for the whole tab session.** Use `?nano=on` to go back.
- **Clear site data** resets the welcome card, but also removes the service worker and signs you in as a **new anonymous user** (your saved deadlines seem to vanish — they belong to the old user).
- **Remote Config is fetched at most once per hour** in production. A console change only reaches an open browser after "Clear site data" (or an hour). It may change model names and prompt text only, never where data goes.
- **Remote Config prompt copies:** the Explain prompt exists in `src/lib/prompts.ts` **and** `remoteconfig.template.json`. Once published, the console value wins over the code.
- **Gemini 1.x / 2.x models are shut down** — config rejects them. Current: `gemini-3.5-flash-lite` (extraction), `gemini-3.7-flash` (Explain).
- **`initializeDeviceModel()` needs a click** (user gesture). Don't call it on page load.
- **Lazy chunks after a deploy:** an open old page can fail to load a new chunk → the error boundary shows Reload. That's expected; the update toast also offers Reload.
- **Settings name/address:** never enter real personal data while recording or testing on shared screens; use the fictional sample recipient or nothing. Sample letters always use the fictional recipient anyway.
- **Samples in `public/samples/` are fictional SAMPLE letters.** Never add real letters or real personal data to the repo.
- **Git:** one person (the Driver, Asjad) commits and pushes. Claude Code never commits; it suggests commit messages.

---

## 8. How to test

1. `npm test`, `npm run build`, `npx oxlint` — all must pass.
2. Follow `docs/TEST-MATRIX.md`. Columns: **A** hosted + Nano, **B** hosted + `?nano=off`, **F** fresh Chrome profile (judge view), **Ph** phone. Every **P0** row must pass on hosted before recording the video or submitting.
3. Privacy rows need DevTools → Network, filter `generateContent` (all AI requests go to `firebasevertexai.googleapis.com/…:generateContent`). Click the request → Payload: it must never contain `Ayesha`, `Khan`, `Leopoldstraße`, `80802`, the IBAN, the Beitragsnummer, a `geb.` date, or your Settings details.
4. Minimum before the video: T01–T08, T13–T16, T19, T22–T25, T31–T32, T38, T40–T41, plus O3 and O5.
5. Report failures with the bug template (Day 4 prompt pack, Part D3): test ID, where, steps, expected, actual, console error with keys removed, severity.

---

## 9. Known limitations (honest list)

- Nothing in Day 3–4 has been verified in a real Chrome yet (§1).
- The 375 px phone layout couldn't be checked automatically — test T53 by hand.
- A page opened offline needs a reload before cloud features work.
- Heavy OCR damage can stop a quote from matching → "Please verify" instead of a highlight.
- Other people's names not after Frau/Herr/Herrn are only caught by Gemini Nano's suggestions (on-device route).
- In the redaction preview, the boundary between two neighbouring removed values can be off by a word.
- "Try again" after an error re-runs from the start (OCR) and asks for consent again — on purpose, because keeping the redaction map after a request isn't allowed.
- Cancel can't stop a model call that has started; its answer is ignored.
- Startup JavaScript is 747 kB (React and Firebase Auth/App Check must load at start); the 500 kB target was met for the main chunk only.
- Firestore App Check enforcement not yet confirmed (T38).
- The "~20 s without a GPU" and 30 s hint thresholds are estimates.

---

## 10. Still open

| Item | Who / when |
|---|---|
| Commit `.firebaserc`; render + commit `public/og-image.png` | Driver, now |
| Deploy rules + hosting (§6), reCAPTCHA domains, then Firestore App Check enforcement | Driver, tonight |
| Run all P0 rows of `docs/TEST-MATRIX.md` on hosted | Tester, tonight |
| User sessions (Day 4 pack, Part E) → quotes into `DEVPOST-DRAFT.md` | Story teammate |
| Phase 8: fix the top 2 confusions from the sessions | Driver + Claude Code, after sessions |
| Phase 9: end-of-day privacy audit + report | Driver + Claude Code |
| Rehearse `docs/VIDEO-SCRIPT.md` once with a timer (≤ 3:00) | Everyone |
| Merge `feat/day4` into `main` after P0 passes | Driver |
| Plan updates (Day 4 pack, Part G): §4.5 `[DOB_n]`, §10 Devpost deadline + time zone, §11 → `VIDEO-SCRIPT.md`, §16 decisions, §18 status | Driver |
| CLAUDE.md additions (Part G): DOB rule, maps in refs, invariant tests, allowed storage keys, claim wording | Driver |
| **Confirm the Devpost deadline and time zone** (plan §10 is still blank) | Everyone, ASAP |

---

## 11. Where things live

| Path | Contents |
|---|---|
| `src/lib/redact.ts`, `pii.ts` | Redaction layer 1 (incl. dates of birth) and layer 2 (Nano's suggestions); `redactForCloud()` is the single entry point for cloud-bound text |
| `src/lib/validate.ts`, `textmatch.ts`, `dates.ts` | Validation of every model answer |
| `src/lib/models.ts`, `extract.ts`, `explain.ts`, `checklist.ts`, `checklistRun.ts` | Models and inference modes (the privacy-critical files) |
| `src/hooks/useLetterAnalysis.ts`, `useExplain.ts`, `useChecklist.ts` | The only places that call the cloud; they hold consent and the redaction maps |
| `src/lib/firebase.ts`, `db.ts`, `deadlines.ts`, `deadlineModel.ts` | Firebase setup, Firestore (lazy), deadline metadata |
| `src/lib/config.ts`, `prompts.ts` | Remote Config (validated) and prompt defaults |
| `src/lib/onboarding.ts`, `profile.ts`, `nano.ts` | The only browser-storage users |
| `src/components/`, `src/pages/` | UI (`Welcome`, `StateMessage`, `ErrorBoundary`, `HowItWorks`, `NotFound` are new today) |
| `src/privacy.invariants.test.ts` | Privacy tripwires R1–R9 |
| `firestore.rules`, `firebase.json`, `.firebaserc`, `remoteconfig.template.json` | Firebase config |
| `vite.config.ts` | Build + service worker (no runtime caching) |
| `design/og-image.svg` | Source of the link-preview image |
| `docs/` | Plan, day prompt packs, Day 3 report, this summary, test matrix, video script, runbook, Devpost draft |
