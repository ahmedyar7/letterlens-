# LetterLens — 5-Day Implementation Plan (#BuildHybridAI)

> **How to use this file with Claude later:** paste the whole file (or just the
> "Status board" + "Progress log" sections) and say which task ID you're on,
> e.g. *"I'm on D2.3, the redaction preview is failing with X."*
> Tick boxes `[x]` as you go and add a line to the Progress log each evening.

---

## 0. Project summary (one paragraph for judges, README and Devpost)

**LetterLens** turns confusing official German letters into one clear next step —
privately. A student photographs a letter; Gemini Nano in Chrome reads it
**on-device** and extracts the sender, deadline, amount and required action,
highlighting the exact source sentence for each. Nothing leaves the device.
Only when the user taps **"Explain more"** does LetterLens remove personal details,
**show exactly what will be sent**, and ask a cloud Gemini model for a full
explanation in the user's own language (Urdu, Arabic, Turkish, English…) plus a
German reply draft. **Private by default. Powerful when you need it.**

- **Platform:** Web (Chrome on Desktop) — submission category: Best Web/Chrome App
- **Audience:** international students in Germany (narrow on purpose — the
  judging criteria reward a *specific* audience)
- **Tagline:** *"Don't just translate the letter. Know what to do."*

---

## 1. Key facts from the docs (verified 25 Nov 2026 — re-check if something breaks)

| Fact | Consequence |
|---|---|
| On-device inference needs Firebase AI Logic JS SDK **v12.5.0+** and **Chrome on Desktop v139+** | Install the latest `firebase` (13.x). No mobile Chrome |
| Built-in models support **English, Spanish, Japanese, German, French** from **Chrome 149** | German letters work on-device. **Urdu must be cloud** (fits our design) |
| Hardware: **≥22 GB free disk** + (GPU **>4 GB VRAM** OR **≥16 GB RAM and ≥4 CPU cores**) | Intel integrated graphics won't use the GPU path → needs 16 GB RAM for CPU path |
| Modes: `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_IN_CLOUD` | We use three of them deliberately (see §3) |
| `inferenceSource` returns `ON_DEVICE` / `IN_CLOUD` (SDK v12.5.0+) | Powers the badge. **Exact object it sits on: confirm in API reference (D1.6)** |
| On-device: JPEG/PNG image input only, **9,216 token limit**, no multi-turn chat, no function calling / grounding | Single-shot calls, small schema, short prompts |
| Structured output: on-device → `onDeviceParams.promptOptions.responseConstraint`; cloud → `inCloudParams.generationConfig.responseMimeType + responseSchema` | One shared `Schema` object |
| Default cloud model `gemini-3.5-flash-lite` (JS SDK v13+); `gemini-3.7-flash` available; **Gemini 2.5 shut down Oct 2026** | Don't copy old 2.5 samples |
| **App Check enforcement required from 2 Nov 2026**; debug tokens accepted in submissions | Set up App Check on Day 1 |
| Call `model.initializeDeviceModel(progressCb)` after a user click, before prompting | "Enable private mode" button with progress bar |
| Chrome flag: `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → Enabled | Document in README for judges |

Docs: <https://firebase.google.com/docs/ai-logic/hybrid/web/get-started> ·
<https://developer.chrome.com/docs/ai/prompt-api>

---

## 2. Tech stack (final — don't change mid-week)

| Layer | Choice | Package / service |
|---|---|---|
| Build | Vite + React 18 + TypeScript | `npm create vite@latest letterlens -- --template react-ts` |
| UI | Tailwind CSS + shadcn/ui (Button, Card, Dialog, Badge, Tabs, Progress, Sonner toast) | `tailwindcss`, `shadcn` CLI |
| Icons | lucide-react | `lucide-react` |
| AI | Firebase AI Logic (hybrid) | `firebase` (latest 13.x) → `firebase/ai` |
| OCR | Tesseract.js, German (`deu`), language data self-hosted in `/public/tesseract` | `tesseract.js` |
| Security | App Check — reCAPTCHA Enterprise (prod), debug token (localhost) | `firebase/app-check` |
| Auth | Anonymous (default, for judges) + Google sign-in (optional upgrade) | `firebase/auth` |
| DB | Cloud Firestore — deadline **metadata only** | `firebase/firestore` |
| Config | Remote Config — prompts, model names, flags | `firebase/remote-config` |
| Hosting | Firebase Hosting | `firebase-tools` |
| Offline | Service worker caching app shell + OCR data | `vite-plugin-pwa` |
| Calendar | `.ics` download + Google Calendar template link | `ics` |
| Dates | Parsing / validation / formatting | `date-fns` |
| Fuzzy match | Check `sourceQuote` exists in OCR text | `fastest-levenshtein` |
| Router | 3 pages | `react-router-dom` |
| Repo | GitHub, public, **Apache-2.0** | — |

**Deliberately excluded:** backend server, Cloud Functions, Flutter, Android/iOS,
push notifications, multi-country support.

---

## 3. Architecture

```
Photo / pasted text
      │
      ▼
[Tesseract.js OCR — in browser]  →  ocrText (never leaves device)
      │
      ▼
nanoStatus()  =  LanguageModel.availability(deviceCreate)
      │
 ┌────┴───────────────────────────┐
 "available"                       "unavailable" / no LanguageModel
 │                                 │
 ▼                                 ▼
ROUTE A — ONLY_ON_DEVICE           ROUTE B — consent dialog
extract JSON (schema §4.2)         "Your device can't run the private model.
                                    We'll remove personal details first."
                                   → redact(ocrText) (regex + user profile)
                                   → ONLY_IN_CLOUD extraction (flash-lite)
 │                                 │
 └───────────────┬─────────────────┘
                 ▼
     validate()  — dates parse & in range? sourceQuote found in ocrText?
                 ▼
     ResultCard: fields + highlights + "Please verify" tags + source badge
                 ▼
     Add to calendar (.ics / Google link)   ·   Save → Firestore (metadata only)
                 ▼
     CHECKLIST — PREFER_ON_DEVICE (input = extracted JSON, no PII → auto hybrid OK)
                 ▼
     [Explain more] → redact() → RedactionPreview dialog → user approves
                 → ROUTE C — ONLY_IN_CLOUD (gemini-3.7-flash)
                   explanation in chosen language + German reply draft
                 → restore placeholders locally → show
```

**Design decision to state in README/Devpost:** extraction does **not** use
`PREFER_ON_DEVICE`, because when no local model exists it would silently send the
**unredacted** letter to the cloud and break the privacy promise. Sensitive text
is routed explicitly; only PII-free work uses automatic hybrid fallback.

`"downloadable"` / `"downloading"` → show **"Enable private mode"** button →
`initializeDeviceModel()` with progress bar; meanwhile offer Route B.

---

## 4. Code contracts

### 4.1 Folder structure
```
letterlens/
├─ public/
│  ├─ samples/            # 5 SAMPLE letters (PNG) + samples.json
│  └─ tesseract/          # deu.traineddata.gz, worker, core (self-hosted)
├─ src/
│  ├─ lib/
│  │  ├─ firebase.ts      # app, appCheck, ai, auth, db, rc
│  │  ├─ schema.ts        # extractionSchema (shared)
│  │  ├─ models.ts        # extractOnDevice, extractInCloud, explainModel, checklistModel
│  │  ├─ nano.ts          # nanoStatus(), enablePrivateMode()
│  │  ├─ ocr.ts           # runOcr(file) → { text, confidence }
│  │  ├─ extract.ts       # extractLetter(ocrText, route) → Extraction
│  │  ├─ validate.ts      # validate(extraction, ocrText) → ValidatedExtraction
│  │  ├─ redact.ts        # redact(text, extraPii) → { redacted, map }; restore()
│  │  ├─ explain.ts       # explainLetter(redacted, lang) → { explanation, replyDe }
│  │  ├─ calendar.ts      # toIcs(), googleCalUrl()
│  │  ├─ deadlines.ts     # Firestore CRUD
│  │  └─ config.ts        # Remote Config defaults + getters
│  ├─ components/
│  │  ├─ UploadPanel.tsx  RouteBadge.tsx  ResultCard.tsx  SourceHighlighter.tsx
│  │  ├─ ConsentDialog.tsx  RedactionPreview.tsx  ExplainPanel.tsx
│  │  ├─ PrivateModeButton.tsx  ChecklistCard.tsx
│  ├─ pages/  Home.tsx  Deadlines.tsx  Settings.tsx
│  ├─ types.ts
│  └─ main.tsx  App.tsx
├─ firestore.rules  firebase.json  .env.example  LICENSE (Apache-2.0)  README.md
```

### 4.2 Extraction schema (`schema.ts`)
```ts
import { Schema } from "firebase/ai";

export const extractionSchema = Schema.object({
  properties: {
    letterType: Schema.enumString({ enum: [
      "broadcast_fee", "residence_permit", "health_insurance",
      "tax", "rent", "utility", "other"] }),
    senderName: Schema.string(),
    summaryEn:  Schema.string(),                 // max 2 sentences
    deadlines: Schema.array({ items: Schema.object({ properties: {
      dateIso: Schema.string(),                  // YYYY-MM-DD
      what: Schema.string(),
      sourceQuote: Schema.string(),              // exact German words
    }})}),
    amounts: Schema.array({ items: Schema.object({ properties: {
      value: Schema.number(), currency: Schema.string(), sourceQuote: Schema.string(),
    }})}),
    actions: Schema.array({ items: Schema.string() }),
    urgency: Schema.enumString({ enum: ["low", "medium", "high"] }),
    piiSpans: Schema.array({ items: Schema.object({ properties: {
      text: Schema.string(),
      kind: Schema.enumString({ enum: ["name","address","id_number","iban","other"] }),
    }})}),
  },
});
```

### 4.3 Models (`models.ts`)
```ts
import { getGenerativeModel, InferenceMode } from "firebase/ai";
import { ai } from "./firebase";
import { extractionSchema } from "./schema";

export const deviceCreate = {
  expectedInputs:  [{ type: "text", languages: ["en", "de"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};

export const extractOnDevice = getGenerativeModel(ai, {          // ROUTE A
  mode: InferenceMode.ONLY_ON_DEVICE,
  onDeviceParams: { createOptions: deviceCreate,
                    promptOptions: { responseConstraint: extractionSchema } },
});

export const extractInCloud = getGenerativeModel(ai, {           // ROUTE B
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: { model: "gemini-3.5-flash-lite",
    generationConfig: { responseMimeType: "application/json",
                        responseSchema: extractionSchema } },
});

export const makeExplainModel = (modelName: string) =>          // ROUTE C
  getGenerativeModel(ai, { mode: InferenceMode.ONLY_IN_CLOUD,
                           inCloudParams: { model: modelName } });

export const checklistModel = getGenerativeModel(ai, {           // AUTO HYBRID
  mode: InferenceMode.PREFER_ON_DEVICE,
  onDeviceParams: { createOptions: deviceCreate },
});
```

### 4.4 Validation rules (`validate.ts`)
1. `dateIso` parses with `parseISO` and is within **today −365 d … today +730 d**.
2. `sourceQuote` (normalized: lowercase, collapse whitespace) is a substring of
   normalized `ocrText`, **or** best sliding-window Levenshtein distance ≤ 10 % of quote length.
3. `amount.value > 0` and `currency` ∈ {EUR, €}.
4. Pass → green ✓. Fail → yellow **"Please verify"** + still shown.
5. Zero deadlines found → message "No deadline found — check the letter manually."

### 4.5 Redaction (`redact.ts`)
Layer 1 — deterministic (always runs):
| Kind | Pattern |
|---|---|
| IBAN | `\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b` |
| Email | `\b[\w.+-]+@[\w-]+\.[\w.-]+\b` |
| Phone | `(?:\+49|0)[\d\s/()-]{7,}\d` |
| Reference / ID numbers | `\b\d{9,11}\b` |
| User's own name + address | from Settings (`localStorage` only), case-insensitive |

Layer 2 — model `piiSpans` from Route A (when available).
Dates of birth after `geb.` / `geboren am` / `Geburtsdatum` / `Geburtstag` become `[DOB_n]`; a maiden name after `geb.` becomes
`[NAME_n]`. No other date is redacted. The IBAN rule also accepts OCR-confused characters (Day 5).
Placeholders: `[NAME_1]`, `[ADDRESS_1]`, `[IBAN_1]`, `[ID_1]`, `[EMAIL_1]`, `[PHONE_1]`, `[DOB_1]`.
`map` kept **in memory only**; `restore(text, map)` runs on the cloud answer.

### 4.6 Firestore
```
users/{uid}/deadlines/{id}
  title: string            letterType: string
  senderName: string       dueDate: Timestamp
  amount: { value: number, currency: string } | null
  status: "open" | "done"  inferenceSource: "ON_DEVICE" | "IN_CLOUD"
  createdAt: Timestamp
```
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid}/deadlines/{id} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
**Never store:** OCR text, letter image, redaction map, explanation.

### 4.7 Remote Config keys (with in-code defaults)
| Key | Default |
|---|---|
| `extract_prompt` | system instruction text (§4.8) |
| `explain_prompt` | explanation template (§4.8) |
| `explain_model` | `gemini-3.7-flash` |
| `extract_cloud_model` | `gemini-3.5-flash-lite` |
| `letter_type_hints` | JSON: `{"broadcast_fee":["Rundfunkbeitrag","Beitragsservice"], "residence_permit":["Ausländerbehörde","Aufenthaltstitel"], "health_insurance":["Krankenkasse","Versicherung"], "tax":["Finanzamt","Steuer"], "rent":["Miete","Vermieter"], "utility":["Stadtwerke","Strom"]}` |
| `explain_languages` | `["ur","ar","tr","en"]` |
| `enable_image_on_device` | `false` |

### 4.8 Prompts (starting versions — tune on D1.9)
**extract_prompt**
```
You read official German letters for international students.
Return ONLY JSON matching the schema.
- summaryEn: max 2 short sentences in plain English.
- deadlines/amounts: copy the exact German words into sourceQuote.
- dateIso: YYYY-MM-DD. If the letter says "within 14 days of this letter",
  compute from the letter date if present; otherwise omit the deadline.
- actions: short imperative sentences ("Register online", "Pay 55.08 EUR").
- piiSpans: the recipient's name, address, account/reference/ID numbers.
- Never invent data. Omit what is not in the letter.
Letter type hints: {{letter_type_hints}}
Letter:
"""{{ocrText}}"""
```
**explain_prompt**
```
You help an international student in Germany understand an official letter.
Personal details were replaced with placeholders like [NAME_1]; keep them unchanged.
1) Explain in {{language}}, simply: what this letter is, why they got it,
   what happens if they ignore it, what to do step by step.
2) Then write a short, polite reply in German they could send.
Return JSON: {"explanation": "...", "replyDe": "..."}
Letter (redacted):
"""{{redactedText}}"""
```

---

## 5. Day 0 — Today (Wed 25 Nov, evening, ~2 h)

- [ ] **D0.1** Check RAM (Task Manager → Performance → Memory) and free disk (≥22 GB). Record below.
- [ ] **D0.2** Update Chrome (`chrome://settings/help`) → need **≥149**.
- [ ] **D0.3** Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, restart.
- [ ] **D0.4** DevTools console: `await LanguageModel.availability({expectedInputs:[{type:"text",languages:["en","de"]}],expectedOutputs:[{type:"text",languages:["en"]}]})`
      → if `"downloadable"` run `await LanguageModel.create()` and leave it downloading overnight.
- [ ] **D0.5** If RAM < 16 GB → line up a friend's machine (16 GB+ RAM or GPU >4 GB VRAM) for D2 testing and D5 recording.
- [ ] **D0.6** Message 5 international students in Germany (WhatsApp/LinkedIn/NUST alumni):
      *"What official letters confused you most in your first months? Would you use an app that explains them privately?"*

**Day 0 results:** RAM: ____ GB · Free disk: ____ GB · Chrome: ____ · `availability()`: ________

---

## 6. Day 1 — Thu 26 Nov: Foundation + on-device extraction

**Goal by end of day:** a sample letter image → OCR text → valid JSON **on-device**, logged in the console.

- [ ] **D1.1** (30 m) Scaffold: Vite React-TS, Tailwind, shadcn init, react-router, lucide-react. Commit.
- [ ] **D1.2** (15 m) GitHub repo `letterlens` public; add **Apache-2.0 LICENSE**; set About description + topics (`firebase`, `gemini-nano`, `hybrid-ai`). Check license shows in About.
- [ ] **D1.3** (60 m) Firebase console: create project → **AI Services › AI Logic › Get started** → Gemini Developer API (this also enforces App Check) → register Web app → copy config into `.env` (`VITE_FB_*`). Enable **Anonymous** + **Google** auth, create **Firestore** (production mode), enable **Remote Config**, `firebase init hosting` (dist, SPA rewrite yes).
- [ ] **D1.4** (30 m) App Check: reCAPTCHA Enterprise key for your hosting domain; on localhost set `self.FIREBASE_APPCHECK_DEBUG_TOKEN = true`, copy token from console → **Security › App Check › Apps › Manage debug tokens**. Do **not** add localhost to reCAPTCHA domains.
- [ ] **D1.5** (30 m) `firebase.ts` + anonymous sign-in on load. Smoke test: `ONLY_IN_CLOUD` model, prompt "Say hi" → text.
- [ ] **D1.6** (15 m) Find in the `firebase/ai` API reference where `inferenceSource` lives; log it on the smoke test. Note: ________
- [ ] **D1.7** (90 m) Create **5 SAMPLE letters** as clean PNGs (write German text in Google Docs → export → screenshot). Fake names/IBANs, red "SAMPLE" watermark:
  1. Rundfunkbeitrag registration / payment reminder
  2. Ausländerbehörde — residence permit appointment + documents to bring
  3. Krankenkasse — proof of enrolment needed for university
  4. Finanzamt — tax ID letter / request for information
  5. Vermieter — rent increase (Mieterhöhung) with effective date
  Save to `public/samples/` + `samples.json` with the **expected** deadline/amount for each (your test oracle).
- [ ] **D1.8** (60 m) `ocr.ts` with Tesseract.js `createWorker("deu")`, language data self-hosted in `/public/tesseract`. Test on all 5 samples; log text + confidence.
- [ ] **D1.9** (90 m) `schema.ts`, `models.ts`, `nano.ts`, `extract.ts` (Route A). Run on all 5 samples; compare to `samples.json`. Iterate prompt.
- [ ] **D1.10** Commit + Progress log.

**Exit criteria:** ≥4/5 samples return the correct deadline on-device. If on-device can't run on your machine, do D1.9 with Route B and test Route A on the borrowed machine on D2.

---

## 7. Day 2 — Fri 27 Nov: The complete core loop

**Goal:** upload → result card with highlights + badge → calendar → saved deadline. Deployed.

- [ ] **D2.1** (60 m) `UploadPanel`: drag-drop / file picker (JPEG/PNG), "Paste text" tab, **"Try a sample letter"** dropdown.
- [ ] **D2.2** (90 m) `ResultCard`: letter type chip, sender, summary, deadlines (date + "in N days"), amounts, actions, urgency colour. `SourceHighlighter`: OCR text panel, click a field → its `sourceQuote` highlights + scrolls.
- [ ] **D2.3** (60 m) `validate.ts` (§4.4) → green ✓ / yellow "Please verify".
- [ ] **D2.4** (30 m) `RouteBadge`: "🔒 On-device" / "☁ Cloud" from `inferenceSource`; tooltip explains what that means.
- [ ] **D2.5** (60 m) Route B: `nanoStatus()` routing, `ConsentDialog`, `redact.ts` layer 1, `extractInCloud`. `PrivateModeButton` + progress bar for `downloadable`.
- [ ] **D2.6** (45 m) `calendar.ts`: `.ics` (event on due date, 9:00, reminder 3 days before) + Google Calendar URL (`https://calendar.google.com/calendar/render?action=TEMPLATE&text=…&dates=YYYYMMDD/YYYYMMDD&details=…`).
- [ ] **D2.7** (60 m) Firestore: `deadlines.ts`, "Save deadline" button, `Deadlines` page (sorted by date, toggle done, delete), deploy `firestore.rules`.
- [ ] **D2.8** (30 m) `npm run build && firebase deploy`. Test hosted URL in a **normal** Chrome profile (Route B) and in the Nano-enabled profile (Route A).
- [ ] **D2.9** Commit + Progress log.

**Exit criteria:** both routes work end-to-end on the hosted URL.

---

## 8. Day 3 — Sat 28 Nov: Explain more + offline + config

**Goal:** the full privacy story works, and the app works with Wi-Fi off.

- [ ] **D3.1** (90 m) `redact.ts` layer 2 (merge `piiSpans`), `restore()`. `Settings` page: user's name + address → `localStorage`.
- [ ] **D3.2** (60 m) `RedactionPreview` dialog: side-by-side original vs. what will be sent, placeholders highlighted, **Approve & send** / Cancel.
- [ ] **D3.3** (60 m) `explain.ts` + `ExplainPanel`: language picker (Urdu / Arabic / Turkish / English), explanation (RTL for ur/ar: `dir="rtl"`), German reply draft with Copy button.
- [ ] **D3.4** (45 m) `ChecklistCard` via `checklistModel` (`PREFER_ON_DEVICE`) from the extracted JSON; show its own badge — this proves automatic hybrid on camera.
- [ ] **D3.5** (60 m) `config.ts`: Remote Config defaults (§4.7), `fetchAndActivate()` on load, prompts + model names read from config. Publish values in console.
- [ ] **D3.6** (60 m) `vite-plugin-pwa`: precache app shell, `/samples/*`, `/tesseract/*`. **Test:** load once → DevTools Network "Offline" (and real Wi-Fi off) → reload → sample letter → Route A extraction works. If Firebase init errors offline, guard cloud-only calls with `navigator.onLine` and show "Explain more needs internet".
- [ ] **D3.7** Commit + deploy + Progress log.

**Exit criteria:** offline extraction works; Explain more works with redaction preview.

> **Cut rule:** anything not working by end of Day 3 gets cut (order: offline PWA → checklist → Remote Config extras → Firestore list).
> **Never cut:** on-device extraction, highlights, validation tags, badge, redaction preview.

---

## 9. Day 4 — Sun 29 Nov: Polish, hardening, real users

**Goal:** it feels like a product, not a prototype.

- [x] **D4.1** (60 m) Onboarding: 3-step first-run screen (1. Snap a letter → 2. See what to do → 3. Private by default) + "Try a sample" CTA.
- [x] **D4.2** (90 m) Error/empty states: OCR low confidence ("retake photo, flat and bright"), no deadline found, quota error (toast + retry), model downloading, offline + Explain more.
- [x] **D4.3** (60 m) Visual polish: consistent spacing, mobile-width layout still readable (judges may open on a phone → cloud path), favicon, page title, Open Graph image.
- [ ] **D4.4** (60 m) Test matrix — record pass/fail:

  | Case | Route A | Route B |
  |---|---|---|
  | 5 samples, correct deadline | | |
  | Paste text input | | |
  | Explain more (ur, ar, en) | | |
  | Placeholders restored correctly | | |
  | Calendar .ics opens in Google/Outlook | | |
  | Deadlines save/load/delete | | |
  | Offline extraction | | n/a |
  | Normal Chrome without flags (judge view) | n/a | |

- [ ] **D4.5** (60 m) Show the hosted app to 2–3 people (ideally students in Germany from D0.6). Collect one quote each; fix the top 2 confusions.
- [ ] **D4.6** (45 m) Write the video script (§11) and practise once with a timer.
- [ ] **D4.7** Commit + deploy + Progress log.

---

## 10. Day 5 — Mon 30 Nov: Submission

**Goal:** submitted at least 3 hours before the deadline. ⚠️ Confirm the exact deadline on Devpost: ________

- [ ] **D5.1** (90 m) README (§12 outline) with screenshots + architecture diagram. _Written; open: result + Explain screenshots from real runs, video link._
- [ ] **D5.2** (150 m) Record video (OBS Studio, 1080p, mic close). Edit (CapCut / DaVinci Resolve). Add English subtitles. Upload to **YouTube, Public**. Check length **≤ 3:00**.
- [ ] **D5.3** (60 m) Devpost form: title, tagline, description (§13), platform = **Web**, repo URL, hosted URL, video URL, screenshots, built-with tags.
- [ ] **D5.4** (30 m) Final checklist (§14). Submit. Screenshot the confirmation.

---

## 11. Demo video script (≤ 3:00)

> Replaced by `docs/VIDEO-SCRIPT.md` (Day 4). The table below is the original outline.

| Time | Visual | Voice-over (gist) |
|---|---|---|
| 0:00–0:30 | Envelope, German letter, drawer | Ayesha's story: moved from Lahore to Munich, ignored a letter, got a late fee. She couldn't tell it mattered — and didn't want to give a chatbot her personal details |
| 0:30–1:15 | Upload sample → 🔒 On-device badge → deadline, amount, actions → click field → highlight | "Gemini Nano reads it on my laptop. Here's the deadline — and here's exactly where it says so." Add to calendar |
| 1:15–1:35 | **Turn Wi-Fi off on camera**, second letter | "No internet. Still works. Still private." |
| 1:35–2:15 | Wi-Fi on → Explain more → redaction preview → approve → Urdu explanation + German reply | "Only now does anything go to the cloud — and I see exactly what's sent. My name and IBAN never leave." |
| 2:15–2:35 | Normal Chrome (no Nano) → consent → ☁ Cloud badge | "No local model? It asks first, removes personal data, then falls back to the cloud." |
| 2:35–3:00 | Architecture diagram, tagline | Firebase AI Logic hybrid, App Check, Firestore, Remote Config. "Private by default. Powerful when you need it." |

---

## 12. README outline
1. Title, tagline, hosted URL, video link, screenshot/GIF
2. The problem (Ayesha, 3 lines) + who it's for
3. What it does (bullets)
4. **How it uses Firebase AI Logic hybrid inference** — the 4 routes table + architecture diagram + *why extraction isn't PREFER_ON_DEVICE*
5. Firebase products used: AI Logic, App Check, Auth, Firestore, Remote Config, Hosting
6. Privacy: what stays on device, what's sent, what's stored
7. Run locally: Node version, `npm i`, `.env.example`, App Check debug token, Chrome 149+ + flag + model download steps
8. Try it as a judge: hosted URL → "Try a sample letter" (works without flags via cloud path)
9. Limitations & next steps (more countries, Android with Gemini Nano, iOS with Apple Foundation Models)
10. License: Apache-2.0

## 13. Devpost description outline
- **Inspiration** — Ayesha + interview quotes (real, anonymized)
- **What it does**
- **How we built it** — Firebase AI Logic hybrid: Route A/B/C + auto-hybrid checklist; validation layer; two-layer redaction; App Check, Auth, Firestore, Remote Config, Hosting
- **Challenges** — small-model date errors → validation; privacy vs. fallback → explicit routing
- **Accomplishments** — works offline; nothing personal leaves without consent
- **What we learned**
- **What's next** — Android (Gemini Nano) + iOS (Apple Foundation Models) using the same SDK

## 14. Final submission checklist
- [ ] Repo public, **Apache-2.0 visible in About**
- [ ] `firebase/ai` **imported and called** in `src/lib/models.ts` (judges check runtime use)
- [ ] App Check enabled; debug-token steps in README; no debug token committed
- [ ] `.env` not committed; `.env.example` present
- [ ] Hosted URL works in fresh Chrome profile (anonymous auth + cloud path)
- [ ] Samples clearly marked SAMPLE; no real personal data anywhere
- [ ] Video ≤ 3:00, public YouTube, English, shows app running on Web/Chrome
- [ ] Devpost: description covers Firebase AI Logic usage, features, value proposition; platform = Web
- [ ] Submitted ≥ 3 h before deadline

---

## 15. Risks & fallbacks

| Risk | Trigger | Fallback |
|---|---|---|
| Laptop can't run Nano (RAM < 16 GB) | D0.4 returns `unavailable` | Build on Route B; test Route A + record video on borrowed machine |
| Nano German extraction weak | < 3/5 samples correct on D1.9 | Shorter prompt, fewer fields, keyword hints; worst case on-device does classification + PII detection only, cloud (after redaction) does full extraction |
| Nano very slow on CPU | > 30 s per letter | Truncate OCR text to the body (skip header/footer), show progress, pre-warm session on page load |
| Bad OCR on photos | confidence < 60 | Clean PNG samples in demo; "Paste text" tab; tip to retake |
| Cloud quota errors | 429 responses | Switch `explain_model` to flash-lite via Remote Config |
| Offline breaks Firebase init | D3.6 | Lazy-load cloud-only modules; guard with `navigator.onLine` |
| Time overrun | end of D3 | Apply cut rule (§8) |

---

## 16. Decisions log
| Date | Decision | Why |
|---|---|---|
| 25 Nov | LetterLens, Web only, audience = international students in Germany | 4–5 days; hosted URL for judges; specific audience |
| 25 Nov | Extraction uses explicit routing, not PREFER_ON_DEVICE | Avoid silent unredacted cloud fallback |
| 25 Nov | Tesseract OCR before the model (image-to-Nano behind a flag) | Deterministic text for highlights + redaction |
| 29 Nov | Dates of birth redacted after `geb.` / `geboren am` / `Geburtsdatum`; maiden name after `geb.` | Common in Ausländerbehörde / Krankenkasse letters; no other dates touched |
| 29 Nov | Checklist map kept in a hook ref; items restored locally | Users saw raw placeholders on Route B |
| 29 Nov | Privacy audit rules turned into invariant tests | Polish and the final rush can't break them silently |
| 29 Nov | Onboarding is an inline card, one click to a sample; privacy text depends on the device | Judges have ~60 s; claims must be true on every device |
| 29 Nov | "How it works" page with plain-language routes + "Under the hood" | Makes hybrid inference visible to users and judges |
| 29 Nov | Service-worker update never reloads a page with a result on screen | Avoid losing the user's letter |
| 29 Nov | `npm audit fix` not run; advisories documented | They're in build-time / Node-only code; a forced fix could change the `firebase` version |
| 30 Nov | Error messages come from the HTTP status, not the SDK's error code | The SDK calls every failed answer `fetch-error` |
| 30 Nov | IBAN rule accepts OCR-confused characters | Sample 01's own IBAN was misread |
| 30 Nov | Spaced numbers isolated left-to-right in RTL text | A reversed reference number is a wrong number |
| 30 Nov | Nano check times out after 8 s to the cautious path | Never block reading a letter |
| 30 Nov | The checklist stops with a message if Chrome doesn't answer; it isn't sent to the cloud instead | The route stays the SDK's choice; the rest of the page works |
| 30 Nov | README screenshots show only real app screens | Canned answers must never look like results |

## 17. Open questions
- [ ] RAM / Nano availability on my laptop (D0)
- [x] Exact object holding `inferenceSource` (D1.6): `result.response.inferenceSource`
- [ ] Exact Devpost submission deadline (D5)
- [x] Current Rundfunkbeitrag amount for the story: not said in the video (the sample's amount is fictional)

---

## 18. Status board
| Day | Status | Notes |
|---|---|---|
| D0 | ⬜ | |
| D1 | ✅ | |
| D2 | ✅ | Built; hosted check open |
| D3 | ✅ | Built; hosted check open |
| D4 | 🟨 | P0 tests, user sessions, rehearsal and deploy open (`docs/LetterLens-Day4-Report.md`) |
| D5 | 🟨 | D5.1 mostly done; D5.2–D5.4 open |

(⬜ not started · 🟨 in progress · ✅ done · 🟥 blocked)

## 19. Progress log
<!-- One entry per evening: what's done, what broke, what's next. -->
- **25 Nov:** Plan written.
- **30 Nov (Day 5, morning):** Found that every cloud call fails because the App Check debug token isn't registered, not
  because of Explain. Fixed six bugs found by running the app for the first time: server errors shown as "offline", an
  IBAN rule that missed OCR errors, reversed reference numbers in Urdu/Arabic, two endless waits when Chrome doesn't
  answer the Nano check (reading, then the checklist), and a result page that hid its own title. Redesigned the UI, added the license, link-preview image,
  screenshots and a full README, and finished the Day 4 audit. Next: register the token, deploy, run P0 on hosted.
