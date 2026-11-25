# LetterLens — Day 1 Step-by-Step Guide (Thu 26 Nov)

> Companion to **LetterLens-5-Day-Plan.md**. Task IDs match the plan.
> To consult Claude: paste this file and say e.g. *"Stuck on Step 6.3, error: …"*

**Day 1 goal:** a sample letter image → OCR text → valid JSON **on-device**, with
**≥ 4/5 samples** returning the correct deadline in the Dev Lab.

**What's already done for you (in `letterlens-day1-starter.zip`):**
- Vite + React 19 + TypeScript project with Tailwind v4 and the `@/` path alias (shadcn-ready)
- `firebase.ts`, `schema.ts`, `models.ts`, `nano.ts`, `ocr.ts`, `extract.ts`, `types.ts`
- A **Dev Lab** page that runs the smoke test, checks Nano, and tests all 5 samples
- **5 SAMPLE German letters** (PNG) + `samples.json` (the expected answers)
- `.env.example`, `.gitignore`, `README.md`
- Verified: `npm run build` passes (type-check + production build)

That saves ~3 hours (old D1.1, D1.7, most of D1.5/D1.8/D1.9). Use the time on prompt tuning.

---

## Plan corrections (checked against the installed packages today)

| Plan said | Actually | Fix in plan |
|---|---|---|
| React 18 | `npm create vite` now gives **React 19, Vite 8, TypeScript 7** | Fine, starter uses these |
| `inferenceSource` values `ON_DEVICE` / `IN_CLOUD` | Values are lowercase **`"on_device"` / `"in_cloud"`**; it lives on **`result.response.inferenceSource`** (`EnhancedGenerateContentResponse`) | **Closes open question D1.6.** Firestore field stores `"on_device"`/`"in_cloud"` |
| Tesseract data self-hosted on Day 1 | Day 1 uses Tesseract's **default CDN** (needs internet). Self-hosting moves to **D3.6** (offline mode) | Less setup today |
| `firebase` "13.x" | **13.4.0** installed; `tesseract.js` **7.0.0** | — |
| System prompt for on-device | Passed via `onDeviceParams.createOptions.initialPrompts` (role `system`); cloud uses `inCloudParams.systemInstruction` | Already in `models.ts` |

---

## Timeline at a glance

| # | Step | Time | Plan ID |
|---|---|---|---|
| 1 | Machine check + Nano download | 30 m (+ download) | D0.1–D0.4 |
| 2 | Unzip, install, run starter | 20 m | D1.1 |
| 3 | GitHub repo + license | 15 m | D1.2 |
| 4 | Firebase project + products | 60 m | D1.3 |
| 5 | App Check (reCAPTCHA Enterprise + debug token) | 30 m | D1.4 |
| 6 | Smoke test + sign-in check | 20 m | D1.5–D1.6 |
| 7 | Review samples | 15 m | D1.7 |
| 8 | OCR check | 20 m | D1.8 |
| 9 | Route A extraction + prompt tuning | 2–3 h | D1.9 |
| 10 | shadcn init + deploy + commit + log | 30 m | D1.10 |

---

## Step 1 — Machine check & Gemini Nano (do this FIRST; the download is slow)

1.1 **RAM:** `Ctrl + Shift + Esc` → Performance → Memory → note total (need **16 GB** for CPU path).
1.2 **Disk:** File Explorer → This PC → C: free space (need **≥ 22 GB**).
1.3 **Chrome:** open `chrome://settings/help` → update → note version (need **≥ 149** for German).
1.4 **Flag:** open `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → **Enabled** → **Relaunch**.
1.5 Open any page (e.g. `https://example.com`), press `F12` → Console, paste:
```js
await LanguageModel.availability({
  expectedInputs:  [{ type: "text", languages: ["en", "de"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
})
```
| Result | Do this |
|---|---|
| `"available"` | ✅ Ready. Go to Step 2 |
| `"downloadable"` | Run `await LanguageModel.create()` in the console, then keep Chrome open while you do Steps 2–8. Check progress at `chrome://on-device-internals` |
| `"downloading"` | Wait; continue with Step 2 |
| `"unavailable"` or `LanguageModel is not defined` | Check `chrome://on-device-internals` → **Model Status / Device info** for the reason. Most likely RAM < 16 GB → follow the **fallback** in Step 9 and arrange a borrowed machine |

1.6 Write results into the plan's **Day 0 results** line.

---

## Step 2 — Unzip, install, run the starter (D1.1)

Prerequisite: **Node.js 20.19+ or 22.12+** (`node -v`). If older, install Node 22 LTS from nodejs.org.

```bash
# unzip letterlens-day1-starter.zip somewhere like C:\dev\
cd letterlens
npm install
copy .env.example .env.local        # Windows (PowerShell: Copy-Item .env.example .env.local)
npm run dev
```
Open `http://localhost:5173` in **Chrome**. You'll see the **Dev Lab**. It will show
Firebase errors until Steps 4–5 are done — that's expected.

Open the project in VS Code: `code .`

---

## Step 3 — GitHub repo + Apache-2.0 license (D1.2)

3.1 github.com → **New repository** → name `letterlens` → **Public** → do **not** tick README/.gitignore/license → Create.
3.2 In the project folder:
```bash
git init
git add .
git commit -m "Day 1: starter (Vite + React + Firebase AI Logic hybrid, Dev Lab, samples)"
git branch -M main
git remote add origin https://github.com/asjadkashif2004/letterlens.git
git push -u origin main
```
3.3 On GitHub: **Add file → Create new file** → type `LICENSE` → click **Choose a license template** → **Apache License 2.0** → fill year/name → **Review and submit** → commit.
3.4 Repo home → ⚙️ next to **About** → description: *"Private-by-default AI that turns official German letters into clear next steps. Firebase AI Logic hybrid inference (Gemini Nano + Gemini)."* → topics: `firebase`, `gemini-nano`, `hybrid-ai`, `chrome-ai`, `buildhybridai` → Save.
3.5 ✅ Check: "Apache-2.0 license" now shows in the About panel.
3.6 `git pull` locally to get the LICENSE file.

> ⚠️ Never commit `.env.local` (already ignored via `*.local`).

---

## Step 4 — Firebase project & products (D1.3)

4.1 `console.firebase.google.com` → **Create a project** → name `letterlens` → Google Analytics **off** → Create.
4.2 **AI Services › AI Logic** → **Get started** → choose **Gemini Developer API** (free tier, no billing) → follow the workflow. This enables the APIs **and enforces App Check for AI Logic**.
4.3 Project Overview → **Add app → Web (`</>`)** → nickname `letterlens-web` → tick **Also set up Firebase Hosting** → Register.
4.4 Copy the `firebaseConfig` values into `.env.local`:
```
VITE_FB_API_KEY=...
VITE_FB_AUTH_DOMAIN=letterlens-xxxx.firebaseapp.com
VITE_FB_PROJECT_ID=letterlens-xxxx
VITE_FB_STORAGE_BUCKET=letterlens-xxxx.firebasestorage.app
VITE_FB_MESSAGING_SENDER_ID=...
VITE_FB_APP_ID=1:...:web:...
```
4.5 **Build › Authentication** → Get started → Sign-in method → enable **Anonymous** and **Google**.
4.6 **Build › Firestore Database** → Create database → location **eur3 (europe-west)** (your users are in Germany) → **production mode**.
4.7 **Run › Remote Config** → open it once so it's enabled (we add keys on Day 3).
4.8 Install the CLI and connect the folder:
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
#  → Use an existing project → letterlens-xxxx
#  → public directory: dist
#  → single-page app: Yes
#  → GitHub automatic deploys: No
#  → overwrite dist/index.html: No (if asked)
```

---

## Step 5 — App Check (D1.4)

5.1 **Create a reCAPTCHA Enterprise key:** `console.cloud.google.com` → select the same project → search **"reCAPTCHA"** → enable the API if asked → **Create key** → type **Website** → domains: `letterlens-xxxx.web.app` and `letterlens-xxxx.firebaseapp.com` (**do not add `localhost`**) → Create → copy the **site key (ID)**.
5.2 Put it in `.env.local`: `VITE_RECAPTCHA_ENTERPRISE_KEY=...`
5.3 Firebase console → **Security › App Check** → **Apps** tab → your web app → **reCAPTCHA Enterprise** → paste the site key → Save.
5.4 Restart `npm run dev`, reload the Dev Lab, open DevTools Console. Find the line:
`App Check debug token: xxxxxxxx-xxxx-... You will need to add it to your app's App Check settings`
5.5 App Check → Apps → your app → **⋮ → Manage debug tokens → Add debug token** → name `asjad-laptop` → paste → Save.
5.6 Check **App Check › APIs**: **Firebase AI Logic** should show **Enforced** (set by Step 4.2). Leave Firestore **unenforced** for now (enforce on Day 4 after testing).

> ⚠️ The debug token is a secret. Never commit it or show it in the video.

---

## Step 6 — Smoke test (D1.5 + D1.6)

6.1 Reload the Dev Lab.
6.2 Top box: **"Signed in (anonymous) uid"** shows an ID → Auth works.
   - `auth/admin-restricted-operation` → Anonymous not enabled (4.5).
6.3 Section 1 → **Run**. Expected: a greeting + `[inferenceSource: in_cloud]`.

| Error | Cause → fix |
|---|---|
| `AppCheck` / `403` / `app-check-token-is-invalid` | Debug token not registered (5.5) or wrong site key (5.2/5.3). Hard-reload |
| `API not enabled` / `PERMISSION_DENIED` | AI Logic workflow not finished (4.2) |
| `model not found` | Model name changed → try `gemini-3.7-flash` in `models.ts` |
| `429` | Free-tier quota; wait a minute |

6.4 ✅ D1.6 is closed: `inferenceSource` is on `result.response`, values `"on_device"` / `"in_cloud"`.

---

## Step 7 — Review the sample letters (D1.7)

Open `public/samples/*.png`. All use the fictional recipient **Ayesha Khan, Leopoldstraße 112, München**,
fake IBAN/reference numbers, and a **SAMPLE** watermark.

| File | Letter | Expected deadline | Amount | Tests |
|---|---|---|---|---|
| 01-rundfunkbeitrag | Broadcast fee payment reminder | 2026-12-15 | 55.08 | explicit date, amount, IBAN |
| 02-auslaenderbehoerde | Residence permit appointment | 2026-12-09 | – | appointment as deadline, document list |
| 03-krankenkasse | Health insurance needs enrolment proof | **2026-12-04** | – | **relative date** ("within 14 days" of 20.11.2026) |
| 04-finanzamt | Tax office requests documents | 2026-12-31 | – | formal language |
| 05-mieterhoehung | Rent increase | 2027-01-31 (reply by) | 40.00 | **two dates** (reply 31.01, effective 01.02) |

Letter 03 is the hardest on purpose: small models often get relative dates wrong. That's exactly what
your Day 2 validation layer will catch, and it's a good "challenge" story for Devpost.

---

## Step 8 — OCR check (D1.8)

8.1 Dev Lab → Section 2 → select **Route B** first (cloud works even if Nano isn't ready) → **Run all 5 samples**.
8.2 First run downloads Tesseract's German data (~few MB) — wait.
8.3 Check the **OCR conf.** column: expect **≥ 80** on these clean PNGs.
8.4 Console → expand each sample's log → read `ocr.text`. Look for broken umlauts (`ä ö ü ß`) or merged lines.
   - If the watermark causes garbage: lower its opacity in the samples or re-export without it (keep the red footer).

---

## Step 9 — Route A extraction + prompt tuning (D1.9) — the main work of the day

9.1 Confirm Nano status in the Dev Lab shows **`available`** (click **refresh**). If `downloadable`, click **Enable private mode** and wait for 100 %.
9.2 Select **Route A (ONLY_ON_DEVICE)** → **Run all 5 samples**.
9.3 Read the table: ✅/❌ for type, deadline, amount; **Source** must say `on_device`; note **Model ms** (latency on your CPU).
9.4 Record a baseline in the Progress log, e.g. `Route A baseline: 3/5 deadlines, avg 18 s`.
9.5 **Tune the prompt** in `src/lib/models.ts` → `EXTRACT_SYSTEM` (Vite hot-reloads; click Run again). Change **one thing at a time**:

| Symptom | Try |
|---|---|
| Wrong date format (`15.12.2026`) | Add: `Convert German dates DD.MM.YYYY to YYYY-MM-DD. Example: 15.12.2026 → 2026-12-15.` |
| Relative date wrong (sample 03) | Add: `The letter date is the date next to the city at the top right. Add the number of days to it.` If still wrong, accept it — validation flags it on Day 2 |
| Picks the wrong date (period dates, letter date) | Add: `A deadline is a date by which the reader must act (pay, send, reply, attend). Ignore the letter date and billing periods.` |
| Amount `55.08` read as `5508` | Add: `German numbers use comma for decimals: 55,08 → 55.08.` |
| Empty or partial JSON | Shorten the system prompt; remove the letter-type hint line; make sure OCR text isn't huge |
| `NotSupportedError` | Languages mismatch: `deviceCreate` must use only `en`/`de` input and `en` output, and Chrome must be ≥ 149 |
| Very slow (> 30 s) | Strip header/footer lines before sending; it's CPU inference — note it, show a spinner later |

9.6 Use **Section 3 (Paste text)** for fast experiments: paste one letter's OCR text and iterate.
9.7 Run Route B on the same samples to compare quality — useful data for your Devpost "Challenges" section.

**Exit criteria:** ✅ **≥ 4/5 correct deadlines on Route A**, Source = `on_device`.

**Fallback if Nano is unavailable on your laptop:** do 9.2–9.6 with **Route B**, get the prompt good there,
commit, and run Route A on the borrowed machine on Day 2 (just open the hosted URL from Step 10 in its Chrome).

---

## Step 10 — shadcn, deploy, commit, log (D1.10)

10.1 shadcn (needed from Day 2):
```bash
npx shadcn@latest init          # choose defaults; it detects Vite + Tailwind v4 + @ alias
npx shadcn@latest add button card dialog badge tabs progress sonner
```
Run `npm run build` afterwards to make sure it still compiles.

10.2 Deploy so you have a URL for the borrowed machine / tomorrow:
```bash
npm run build
firebase deploy --only hosting
```
Open `https://letterlens-xxxx.web.app` → the smoke test should work **without** a debug token (reCAPTCHA Enterprise handles production).

10.3 Commit and push:
```bash
git add .
git commit -m "Day 1: Firebase wired, App Check, Route A extraction (X/5)"
git push
```
10.4 Update the 5-day plan: tick D0.1–D1.10, Status board **D1 ✅**, Progress log, e.g.
`26 Nov: Firebase + App Check done. Route A 4/5 (sample 03 relative date wrong), ~15 s/letter on CPU. Deployed. Next: D2.1.`

---

## End-of-day checklist
- [ ] Nano status recorded (available / not, RAM, Chrome version)
- [ ] Repo public with Apache-2.0 visible in About
- [ ] Smoke test returns text with `in_cloud`
- [ ] OCR confidence ≥ 80 on all samples
- [ ] Route A ≥ 4/5 deadlines correct (or Route B if Nano unavailable + borrowed machine arranged)
- [ ] shadcn installed, build passes
- [ ] Deployed to `*.web.app`
- [ ] Pushed to GitHub, plan file updated

## Files in the starter (for reference)
```
src/lib/firebase.ts   app, App Check (debug token on localhost), ai, auth, db, ensureSignedIn()
src/lib/schema.ts     extractionSchema (shared by on-device + cloud)
src/lib/models.ts     EXTRACT_SYSTEM prompt, deviceCreate, extractOnDevice (ONLY_ON_DEVICE),
                      extractInCloud (ONLY_IN_CLOUD), smokeCloud
src/lib/nano.ts       nanoStatus(), enablePrivateMode(onProgress)
src/lib/ocr.ts        runOcr(image) → { text, confidence, ms }  (Tesseract.js, German)
src/lib/extract.ts    extractOnDeviceRoute(text), extractInCloudRoute(redactedText) → { data, source, ms }
src/pages/DevLab.tsx  Day 1 test harness
src/types.ts          Extraction, ExtractionResult, SampleOracle
public/samples/       5 SAMPLE letters + samples.json (expected answers)
```
