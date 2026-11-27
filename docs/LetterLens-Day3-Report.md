# LetterLens — Day 3 end-of-day report (Sat 28 Nov)

Phase 7 of `docs/LetterLens-Day3-Prompts.md` (plan task D3.7 preparation). Code state: `main` at `8b9fc49` plus the
uncommitted Day 3 work (54 changed or new files). `npm test` (172 tests), `npm run build` and `npx oxlint` all pass.
Checked by reading code, running tests and checking servers with `curl`; nothing has been run in a real Chrome yet.

## Privacy audit

| Rule | Evidence | Result | Fix |
|---|---|---|---|
| **a.** Cloud call sites go through approval and redaction | **Route B:** only app caller is `useLetterAnalysis.ts:103` (`runCloud`). It sends text redacted at `:119–120`, only after approval (`approveCloud`, `:205`) or the extraction's "Don't ask again" option, which still redacts. **Explain:** only caller is `useExplain.ts:124` (`approve`). It sends exactly the `redactForCloud()` text from `:84` that was shown in the preview, only for the current request (`:114–118`). **Checklist:** only caller is `ChecklistCard.tsx:68` → `runChecklist()` (`checklistRun.ts:16`), which accepts only the `ChecklistInput` type made by `buildChecklistInput()` (`ChecklistCard.tsx:67`). **Dev Lab** (`DevLab.tsx:48,57`) is redacted, dev server only, and not in `dist/` | PASS | — |
| **b.** `PREFER_*` only in the checklist model | The only `PREFER_` mode is `models.ts:98` in `getChecklistModel()`. All other modes are `ONLY_*` (`:20,:40,:58,:80,:117`). No `PREFER_IN_CLOUD` | PASS | — |
| **c.** Remote Config can't change an inference mode | `AppConfig` (`config.ts`) has only prompt text, model names, hints and languages. Modes are fixed values in `models.ts`, and the letter is added by code (`extract.ts:8`, `explain.ts`). `config.test.ts` checks the field and key names, and a compile-time list makes adding a config field a deliberate change | PASS | — |
| **d.** No console call outputs sensitive content | 5 calls. `useLetterAnalysis.ts:76` and `useExplain.ts:128` print the route only. `config.ts:157` is a fixed text. `main.tsx:19` only fires if the app fails to start, before any letter exists (the missing-config error has key names only). `DevLab.tsx:219` is reached only from the Nano model download (`:120`), dev server only | PASS | — |
| **e.** Browser storage | localStorage: `letterlens.profile.v1` (`profile.ts:6`). sessionStorage: `letterlens.nanoOverride` (`nano.ts:24`).<br>IndexedDB, created by the SDKs (names checked in `node_modules`): `firebaseLocalStorageDb` (Auth, anonymous user), `firebase-app-check-database` (App Check token), `firebase-installations-database` (Installations ID for Remote Config), `firebase_remote_config` (last activated config), `firebase-heartbeat-database` (SDK heartbeat), and Tesseract's `keyval-store` (the German language data only).<br>Cache Storage: `workbox-precache-v2-…` (build files). Firestore uses the in-memory cache, nothing on disk | PASS | — |
| **f.** Redaction maps live in a hook ref and are cleared | **Extraction:** `useLetterAnalysis.ts` `pendingRef` (`:54`): set at `:120`; cleared on send (`:98`), new run (`:160`), cancel (`:217`), reset (`:222`), private-mode retry (`:235`) and unmount (`:67`).<br>**Explain:** `useExplain.ts` `pendingRef` (`:48`): set at `:89`; cleared on send (`:118`), new request (`:69`), cancel (`:141`) and unmount (`:60`).<br>Dialogs only get the texts and counts. The other `redact()` callers (`checklist.ts:63`, `calendar.ts:36`, `deadlineModel.ts:53`, `DevLab.tsx:57`) keep only `.redacted`, so the map never leaves the function | PASS | — |
| **g.** Explanations and checklists never stored | They live only in `useExplain` and `ChecklistCard` state. No other storage calls. `firestore.rules:24` limits documents to a fixed list of metadata fields | PASS | — |
| **h.** Service worker | `vite.config.ts` has no `runtimeCaching`. The built `sw.js` has only the page-fallback route, with exclusion `[/^\/__\//]`. Precache is 26 entries: 15 app files, 6 sample files, 5 Tesseract files; nothing unexpected | PASS | — |
| **i.** Firestore writes only in `deadlines.ts` (+ dev self-test) | `deadlines.ts:80,103,110,118` and `rulesSelfTest.ts:28–39` (Dev Lab only) | PASS | — |
| Extra checks | Debug token only on the dev server (`firebase.ts:44`). Only `.env.example` is tracked in git. No `dangerouslySetInnerHTML` or `innerHTML`, so model text is always plain text. Explain never reads `sessionConsent` (only `useLetterAnalysis.ts:33,121,205`) | PASS | — |

## Build

| Chunk | Size | gzip | Loaded |
|---|---|---|---|
| `App-*.js` | 964.04 kB | 299.75 kB | at startup (still over Vite's 500 kB warning) |
| `index-*.js` (entry + React) | 223.04 kB | 70.09 kB | at startup |
| `index.esm-CRa0…js` (shared Firebase core) | 29.81 kB | 10.13 kB | at startup |
| `index.esm-D7QgJ…js` (Remote Config + Installations) | 35.90 kB | 10.97 kB | later, in the background (its own chunk) |
| `firebase-*.js` (small wrapper for the background Firebase load) | 0.15 kB | — | later, in the background |
| CSS / fonts | 64.44 kB / 76.4 kB | — | at startup |

- **Dev Lab** isn't a separate chunk in production; it isn't built at all (`App.tsx:9` only includes it on the dev server).
- **Precache:** 26 entries, 14,818.65 KiB (15,174,301 bytes): Tesseract 13,146,132 bytes (5 files), app 1,409,055 bytes (15), samples 619,114 bytes (6).

## Day 3 status vs plan

None of Day 3 has been run in Chrome yet, which is why most rows say "browser check pending".

| Task | Status | Note |
|---|---|---|
| D3.1 Layer-2 redaction + `restore()` + Settings | ✅ done | Nano's suggestions are checked against the OCR text; `redactForCloud()` is the single entry point; `/settings` saves to localStorage; `restore()` already existed from Day 2 |
| D3.2 Redaction preview | ✅ done | Your letter and the text to be sent, side by side (tabs on narrow screens), built without the redaction map; reused in the consent dialog; new approval dialog with no "don't ask again" |
| D3.3 Explain more | ✅ done (browser check pending) | Cloud-only, preview and approval every time, results kept per language for this letter, right-to-left Urdu/Arabic, German reply with Copy, details restored on the device |
| D3.4 Checklist card | ✅ done (browser check pending) | `PREFER_ON_DEVICE` with extracted facts only, enforced by a type and a leak test; runs on a click; the badge shows where it really ran |
| D3.5 Remote Config | ✅ done; parameters **not yet published** | Model names and prompt text only, every value checked, never blocks start-up, loaded in the background; template and `firebase.json` entry ready |
| D3.6 Offline PWA | ✅ done (offline test in Chrome pending) | Self-hosted Tesseract, 14.5 MiB precached, "Needs internet" states, reload prompt after an offline start (App Check stall) |
| D3.7 Commit + deploy + progress log | 🟨 partial | Audit done (this report). **You:** commit, deploy hosting and Remote Config, run Part C, update the plan |

## Progress log entry (plan §19)

> **28 Nov (Day 3):** All six Day 3 tasks are built. They pass 172 unit tests, the build and the linter, and a privacy audit with no findings; testing in Chrome is still pending. Explain more (Urdu/Arabic/Turkish/English plus a German reply draft) runs only in the cloud and only after a side-by-side redaction preview that the user approves for every request. Redaction now also uses the personal details Gemini Nano finds, after checking each one against the OCR text, and a Settings page stores the user's own name and address in this browser. The app works offline after one visit: a service worker caches the app, the samples and a self-hosted Tesseract (14.5 MiB), so a letter is read with OCR and Gemini Nano with Wi-Fi off, and cloud features say "Needs internet". Testing found two SDK quirks: App Check hangs for good if the page is opened offline (handled with a reload prompt), and Vite serves `.gz` files with `Content-Encoding: gzip` (harmless, because Tesseract checks the gzip header itself). Remote Config can change model names and prompt text without blocking start-up, never the inference mode. A checklist card shows the automatic hybrid route (`PREFER_ON_DEVICE`) using extracted facts only. Still open tonight: commit, deploy hosting, publish Remote Config, and run the test matrix on the hosted URL.

## Decisions log rows (plan §16)

| Date | Decision | Why |
|---|---|---|
| 28 Nov | Nano's suggestions are matched to the actual OCR text; ones with dates or amounts, and lone placeholder words, are dropped | The model can be wrong or differ from the OCR text; dates and amounts must survive for the explanation; a word like "IBAN" would break `[IBAN_1]` |
| 28 Nov | `redactForCloud()` is the single entry point for cloud-bound text | One place to audit |
| 28 Nov | Explain more asks every time; results kept per language in memory only | New purpose and model; the preview is the core privacy moment; nothing is sent twice |
| 28 Nov | The preview highlights removed text by alignment, without the map | The redaction map never leaves its hook |
| 28 Nov | Checklist input built from an allow-list, redacted, enforced by a type; runs on a click | `PREFER_ON_DEVICE` can silently use the cloud |
| 28 Nov | Remote Config: model names and prompt text only, all checked, loaded in the background; modes and the letter stay in code | A config edit must never change where letter text goes |
| 28 Nov | Prompt defaults moved to `src/lib/prompts.ts` | Lets config be tested without Firebase (departs from CLAUDE.md's "prompts in models.ts") |
| 28 Nov | Tesseract self-hosted; 3 core files precached with a 5 MiB limit; no runtime caching | Offline OCR; no AI or Firestore data on disk |
| 28 Nov | Page opened offline → reload needed before cloud features | App Check's reCAPTCHA load has no error handler, so token requests would hang forever |
| 28 Nov | No Firestore offline cache; the Deadlines page shows an offline message | Simpler; deadlines are a secondary feature |
| 28 Nov | `vite-plugin-pwa` pinned at exactly 2.0.0 | Approved version; its `npm audit` findings are build-time only |

## Carry-over to Day 4

- **Commit:** all of Day 3 is uncommitted. Include the new folders and files: `scripts/`, `public/tesseract/lang/deu.traineddata.gz`, `remoteconfig.template.json`, `docs/LetterLens-Day3-Prompts.md`, this report.
- **Deploy and test tonight:**
  - Firestore rules (if D2.8 is still open), `firebase deploy --only hosting`, `firebase deploy --only remoteconfig` (this replaces the whole Remote Config template).
  - Then Part C on the hosted URL, including the offline rows.
  - Make sure the `.web.app` domains are on the reCAPTCHA key's allowed list.
- **Never run in Chrome yet:** the offline service worker, the Explain request payload, right-to-left layout, the checklist's route choice, and the Remote Config model switch.
- **CLAUDE.md updates (you):** prompts now live in `prompts.ts`; `PREFER_ON_DEVICE` only for the checklist (rule text in the Phase 6 report); Explain more needs approval for every request; the service worker has no runtime caching; Remote Config may change model names and prompt text, never inference modes.
- **Plan corrections:**
  - §4.3: models are built at call time.
  - §4.5: how Nano's suggestion types map to redaction types, and the drop rules.
  - §4.7: `enable_image_on_device` dropped; the default hints are the Day 1 values.
- **Open question:** should dates of birth (after "geb." / "Geburtsdatum") be redacted? Currently dates are never redacted.
- **Known limitations** (for README / Devpost):
  - A page opened offline needs a reload before cloud features work.
  - In the preview, the boundary between two neighbouring removed values can be off by a word.
  - A Nano suggestion containing a whole-number amount from the letter is dropped.
  - Placeholders in checklist items aren't restored.
  - Placeholders the model changed are flagged, not repaired.
  - The Explain language list doesn't refresh after the panel has loaded.
- **Day 4 plan items:** D4.1 onboarding, D4.2 error/empty states (offline is partly done), D4.3 polish, D4.4 test matrix, D4.5 test with users, D4.6 video script.
  - Bundle: 964 kB main chunk; loading Firestore only when needed is still planned.
  - Optional: recover App Check after an offline start without a reload.
- **Dependencies:** `npm audit` shows 4 moderate (from `vite-plugin-pwa`, build-time only) and 4 high (already there, `firebase` → `@grpc/grpc-js`). No action taken.

## Suggested commit message (do not run it)

```
Day 3: Explain more with per-request redaction preview, layer-2 redaction + Settings, offline mode (self-hosted Tesseract, PWA), Remote Config, hybrid checklist
```

Or one commit per phase, in this order: D3.1 → D3.2 → D3.3 → D3.6 → D3.5 → D3.4. Several files were changed by more than one phase, so splitting needs care with `git add -p`.
