# CLAUDE.md — LetterLens

## Git rules (highest priority — never override)

- **NEVER run `git commit`, `git push`, `git merge`, `git rebase`, `git tag`, `git reset --hard`, or `gh pr create`.** The owner (Asjad) makes every commit and push himself.
- Also never run `git init`, `git checkout`, `git restore`, `git stash` or `git clean`.
- **Never create commits on any branch**, including "WIP" or "checkpoint" commits, and never amend existing commits.
- You **may** run read-only git commands: `git status`, `git diff`, `git log`, `git show`, `git branch`.
- You may stage nothing: do not run `git add` either. Leave the working tree changed and let the owner review.
- When a task is done, **stop and report**: list the files you changed and suggest a commit message, e.g.
  `Suggested commit: "D2.3: add validation layer with Please-verify tags"`. Do not run it.
- If the user asks you to commit or push, remind them of this rule and give them the command to run themselves instead.

## Project

LetterLens started as a #BuildHybridAI (Devpost) hackathon entry and is now developed further on its own (no deadline). It turns official German letters into clear next steps for international students in Germany — **private by default**. Gemini Nano in Chrome reads the letter on-device; the cloud is only used after redaction and user consent.

- Platform: **Web, Chrome on Desktop** only.
- Current work follows `docs/IMPROVEMENT_PLAN.md` (item IDs like `P-08`). Ask before adding features that aren't in it.
- `docs/LetterLens-5-Day-Plan.md` is the original design doc: code comments cite it ("plan §3", task IDs like `D2.3`).

## Stack

Node 22.13+ · Vite 8 + React 19 + TypeScript 7 · Tailwind v4 (`@tailwindcss/vite`) · shadcn/ui · lucide-react · react-router-dom 7 · `firebase` 13.x (`firebase/ai`, `app-check`, `auth`, `firestore`, `remote-config`) · tesseract.js 7 (German `deu`) · date-fns · fastest-levenshtein · Firebase Hosting.

No backend server, no Cloud Functions. Everything runs client-side through Firebase.

## Commands

```bash
npm run dev      # http://localhost:5173 (open in Chrome 149+)
npm run build    # tsc -b && vite build — must pass before you report a task done
npx oxlint       # lint
npx vitest run   # unit + hook tests — must pass
npm run test:rules   # Firestore rules in the emulator (needs Java 21+; not part of vitest run)
firebase deploy --only hosting   # only when the user asks
```

## Architecture rules (privacy — do not break these)

1. **Raw letter text (OCR output) must never be sent to the cloud.** Only `extractOnDevice` (`InferenceMode.ONLY_ON_DEVICE`) may receive unredacted text.
2. Cloud calls (`extractInCloud`, `makeExplainModel`) only receive text that went through `redact()` **and** after the user approved it in the consent / redaction-preview dialog.
3. **Do not change extraction to `PREFER_ON_DEVICE`.** It would silently fall back to the cloud with unredacted text. `PREFER_ON_DEVICE` is only allowed for PII-free input (e.g. the checklist built from extracted JSON).
   Explain in English may run on-device (`getExplainOnDevice`, `ONLY_ON_DEVICE`) without a preview, but it gets the **redacted** text too, and a failure never falls back to the cloud by itself.
4. Firestore stores **deadline metadata only** (`users/{uid}/deadlines/{id}`). Never store OCR text, images, redaction maps or explanations.
5. The redaction map lives in memory only — never in `localStorage`, Firestore or logs.
6. Every model output is checked by `validate.ts` before display (date range, `sourceQuote` found in OCR text). Never show unvalidated deadlines as confirmed.

## Firebase AI Logic facts (checked against firebase 13.4.0)

- Modes: `InferenceMode.PREFER_ON_DEVICE | ONLY_ON_DEVICE | PREFER_IN_CLOUD | ONLY_IN_CLOUD`.
- ONLY_ON_DEVICE does NOT stop cloud calls when the Prompt API is missing (no ChromeAdapter is created). Always guard with nanoStatus() before on-device calls.
- Which model ran: `result.response.inferenceSource` → `"on_device"` or `"in_cloud"`.
- On-device structured output: `onDeviceParams.promptOptions.responseConstraint`; system prompt via `onDeviceParams.createOptions.initialPrompts` (role `system`).
- Cloud structured output: `inCloudParams.generationConfig.responseMimeType: "application/json"` + `responseSchema`; system prompt via `inCloudParams.systemInstruction`.
- On-device limits: 9,216 tokens, single-shot only (no chat, no function calling), JPEG/PNG images only, input languages `en`/`de`, output `en`. Urdu/Arabic output → cloud only.
- `initializeDeviceModel()` must be called from a user gesture (click).
- Cloud models: `gemini-3.5-flash-lite` for both extraction and Explain (defaults in `src/lib/config.ts`, overridable by Remote Config). Gemini 2.5 models are shut down — never use them.
- App Check is required. Localhost uses the debug token (`self.FIREBASE_APPCHECK_DEBUG_TOKEN = true` in DEV only).

## Code conventions

- Files: `src/lib/*.ts` for logic, `src/components/*.tsx` for UI, `src/pages/*.tsx` for routes. Import with the `@/` alias.
- TypeScript strict; `verbatimModuleSyntax` is on → use `import type` for types. No TS `enum` (`erasableSyntaxOnly`); use string unions.
- Small focused functions; no new dependencies without asking. Dev-only test deps: `@testing-library/react`, `jsdom` (29.x; 30+ needs Node 22.22+), `@firebase/rules-unit-testing`.
- Never use `alert()`, `confirm()` or `prompt()` — use shadcn Dialog / Sonner toast.
- Keep prompt text in `src/lib/prompts.ts` (Remote Config can override it via `config.ts`); `models.ts` only builds the models. Wrap letter text with `wrapLetter()`. Don't scatter prompt strings across components.
- Letter types and urgencies come from `LETTER_TYPES` / `URGENCIES` in `src/types.ts`; never write the list out again (tests check the schemas and `firestore.rules`).
- Tests: `src/**/*.test.ts` run in Node; hook tests add `// @vitest-environment jsdom` and use `@testing-library/react`. Firestore rules tests live in `tests/rules/` and run only via `npm run test:rules`.

## Secrets & data

- Never read, print or edit `.env.local`. Never commit or log the App Check debug token, API keys or reCAPTCHA keys.
- `public/samples/` contains only fictional SAMPLE letters. Never add real personal data anywhere in the repo.

## When you finish a task

1. Run `npm run build` (and `npx oxlint`) and fix errors.
2. Report: what changed, which plan task ID it completes, anything you couldn't verify (e.g. needs Gemini Nano in a real Chrome).
3. Suggest a commit message. **Do not commit.**
