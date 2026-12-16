<div align="center">

<img src="public/favicon.svg" alt="LetterLens logo" width="72" height="72" />

# LetterLens

**Turn official letters into clear next steps: the deadline, the amount and what to do. Private by default.**

[![Live demo](https://img.shields.io/badge/Live%20demo-letterlens--1d31c.web.app-0f766e?logo=firebase&logoColor=white)](https://letterlens-1d31c.web.app)
[![Demo video](https://img.shields.io/badge/Demo%20video-YouTube-red?logo=youtube&logoColor=white)](https://youtu.be/03605B-Qe70)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![TypeScript 7](https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Firebase AI Logic](https://img.shields.io/badge/Firebase-AI%20Logic-ffca28?logo=firebase&logoColor=black)
![Gemini Nano](https://img.shields.io/badge/Gemini%20Nano-on--device-4285f4?logo=googlegemini&logoColor=white)
![Tests](https://img.shields.io/badge/tests-414%20unit%20%2B%209%20rules-16a34a)

[Live demo](https://letterlens-1d31c.web.app) · [Demo video](https://youtu.be/03605B-Qe70) · [How it works](#how-it-works) · [Privacy](#privacy-by-design) · [Getting started](#getting-started)

<br />

[![Watch the LetterLens demo video on YouTube](https://img.youtube.com/vi/03605B-Qe70/hqdefault.jpg)](https://youtu.be/03605B-Qe70)

</div>

---

## Contents

- [Overview](#overview)
- [The problem](#the-problem)
- [Features](#features)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Privacy by design](#privacy-by-design)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Set up your own Firebase project](#set-up-your-own-firebase-project)
- [Available scripts](#available-scripts)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Deployment](#deployment)
- [Limitations and known issues](#limitations-and-known-issues)
- [Roadmap](#roadmap)
- [Disclaimer](#disclaimer)
- [Contributing](#contributing)
- [Acknowledgments](#acknowledgments)
- [License](#license)

## Overview

LetterLens is a web app for international students in Germany, Austria, France, Spain, Italy and the Netherlands. Give it a photo of an official letter (one per page,
up to five pages), a PDF or the pasted text, and it tells you **what the letter wants from you and by when**.

- 🔒 **On your device first.** Gemini Nano in Chrome reads the letter locally. Nothing leaves the computer.
- ✋ **The cloud only with your approval.** Without Gemini Nano, personal details are removed on the device, you see
  exactly what would be sent, and nothing is sent until you approve it.
- ✅ **Every answer checked.** Each deadline and amount must be found in the letter itself, or it is marked
  _Please verify_.

LetterLens started as an entry for the #BuildHybridAI hackathon (Devpost) and is now developed further as an
independent project. It runs on **Chrome on desktop**.

| | |
|---|---|
| **Live app** | https://letterlens-1d31c.web.app |
| **Demo video** | https://youtu.be/03605B-Qe70 |
| **Interface languages** | English, German, Turkish, French, Spanish, Italian |
| **Explanation languages** | English, Turkish, Urdu, Arabic |
| **Letter types** | 12: broadcast fee, residence permit, health insurance, tax, rent, utilities, university, bank, debt collection, fine, Jobcenter, other |

## The problem

International students in Germany receive official letters from the broadcasting fee service, the immigration
office, health insurers, the tax office, banks and landlords. They are written in formal German legal language, and
some look like advertising. Many of them set a deadline, and missing it can mean late fees, a lost appointment or a
problem with a residence permit. A translation alone doesn't say what to do or by when. And pasting a letter with
your name, address and bank details into a chatbot is a privacy risk.

## Features

### Reading the letter

- **Any input:** a photo (JPEG, PNG or iPhone HEIC, up to 15 MB each; paste a screenshot with Ctrl+V), several photos
  for a multi-page letter (up to five), a PDF, pasted text, or one of the fictional sample letters (five per country).
- **Text recognition in the browser** with Tesseract.js (German, French, Spanish, Italian, Dutch). A PDF is opened on the device with pdf.js; if it
  has its own text on every page, that text is used and OCR is skipped.
- **The result:** deadlines, amounts and next steps, a short English summary, the letter type and an urgency level.

### Supported countries

Choose where the letter comes from on the home page ("Letter from"). Each country has its own rules for dates,
amounts, redaction, letter types and red flags (`src/lib/countries/`), and the choice is saved with each deadline.

| Country | Letter language | Text recognition | Notes |
| --- | --- | --- | --- |
| Germany | German | `deu`, cached for offline use | The original rule set. |
| Austria | German | `deu` | "Jänner", 4-digit postcodes, door numbers (`12/3/7`), SV-Nummer and Steuernummer, ORF-Beitrag, AMS. |
| France | French | `fra`, downloaded the first time | `15/01/2027`, "1er février", `1 234,56 €`, NIR, numéro fiscal, CAF/CPAM/préfecture. Private mode needs Chrome to accept French for Gemini Nano; otherwise French letters use the redacted cloud route. |
| Spain | Spanish | `spa`, downloaded the first time | `15 de enero de 2027`, `15-01-2027`, "1º de febrero", NIE/DNI, Seguridad Social number, Extranjería/TIE, Agencia Tributaria. "Días hábiles" skip weekends and national holidays. |
| Italy | Italian | `ita`, downloaded the first time | `15 gennaio 2027`, `15/01/2027`, "1° febbraio", codice fiscale, Questura/permesso di soggiorno, Agenzia delle Entrate. Italian isn't on Chrome's Prompt API language list yet, so Italian letters likely use the redacted cloud route. |
| Netherlands | Dutch | `nld`, downloaded the first time | `15-01-2027`, `15 januari 2027`, BSN, "binnen zes weken na dagtekening", IND/Belastingdienst/DUO, `1012 AB` postcodes. Dutch isn't on Chrome's Prompt API language list yet, so Dutch letters likely use the redacted cloud route. |

Each country has five fictional sample letters. The summary, steps and explanation are always in English (or the
language you choose for Explain more); the reply draft is written in the letter's language.

### Trust and checking

- **Found in letter:** every deadline and amount must be quoted from the letter text. LetterLens highlights the
  sentence it came from, or shows _Please verify_ with the reason.
- **Relative deadlines:** "innerhalb von 14 Tagen nach Datum dieses Schreibens" is calculated by LetterLens itself
  from the letter date. For deadlines that run from the day you received the letter, you enter that day.
- **Red flags:** wording that scam letters often use (a foreign IBAN, payment by voucher, crypto or cash transfer,
  threats of arrest) is pointed out, as a hint to check the sender, never as a verdict.
- **Letter type check:** a warning when the type the model chose contradicts the letter's own keywords.

### Privacy

- **Ask before the cloud:** the approval dialog shows your letter next to the redacted text that would be sent.
- **AI activity panel:** every AI request in this session, where it ran, how long it took, how many characters were
  sent and how many personal details were removed first. Memory only.

### Acting on it

- **Explain more:** a plain explanation in English (on the device when Gemini Nano is ready), Turkish, Urdu or Arabic,
  plus a short, polite reply draft in the letter's language. Each cloud request needs its own approval.
- **Checklist:** a short to-do list built from the extracted facts, never from the letter text.
- **Calendar:** an `.ics` file with a reminder 3 days before, or a pre-filled Google Calendar event.
- **Saved deadlines:** a personal list (anonymous sign-in, deadline facts only, never the letter). Optional **Sign in
  with Google** in Settings opens the same list on other devices.

### Everywhere

- **Interface in English, German, Turkish, French, Spanish or Italian**, chosen in the header and kept in this browser.
- **Installable PWA** that reads letters offline with Gemini Nano after the first visit.

## Screenshots

| Home | Approval preview |
|---|---|
| ![LetterLens home page: a fictional sample letter and the deadline found in it](docs/screenshots/01-home.png) | ![Approval preview: the letter on this device next to the redacted text that would be sent](docs/screenshots/02-approval-preview.png) |
| **How it works** | **On a phone** |
| ![How it works page: one letter, two places, one gate](docs/screenshots/03-how-it-works.png) | ![LetterLens on a narrow screen](docs/screenshots/04-phone.png) |

## How it works

```mermaid
flowchart TD
  A["Photo, pasted text or sample letter"] --> B["OCR in the browser<br/>Tesseract.js, the letter's language"]
  B --> C{"Gemini Nano<br/>available in Chrome?"}
  C -- "yes" --> D["Route A: extract on device<br/>ONLY_ON_DEVICE"]
  D -- "error or timeout" --> G
  C -- "no" --> G["Redact personal details<br/>on the device"]
  G --> H{"User reviews preview<br/>and approves?"}
  H -- "cancel" --> Z["Nothing is sent"]
  H -- "approve" --> E["Route B: extract in the cloud<br/>ONLY_IN_CLOUD, redacted text only"]
  E --> P["Put details back<br/>on the device"]
  D --> V["Validate: dates and amounts<br/>must be found in the letter"]
  P --> V
  V --> R["Result: deadlines, amounts, steps<br/>Found in letter / Please verify"]
  R --> X["Explain more<br/>redacted, preview, approve"]
  R --> K["Checklist<br/>extracted facts only"]
  R --> S["Save deadline / calendar"]
```

**Route A (on device)** is used when Chrome reports Gemini Nano as ready. The letter text goes only to Gemini Nano
inside Chrome. If the on-device call fails or takes longer than 90 seconds, LetterLens does not fall back to the cloud
on its own. It opens the approval dialog instead.

**Route B (cloud)** is used when Gemini Nano isn't available (not supported, not downloaded yet, or downloading). The
letter is redacted on the device first. You see what would be sent and approve it. Then the redacted text goes to
Gemini (`gemini-3.5-flash-lite`) with a 45-second time limit. The placeholders in the answer, like `[NAME_1]`, are
filled back in on your device.

The inference mode of each task is fixed in code ([`src/lib/models.ts`](src/lib/models.ts)). It is chosen by how
sensitive the task's input is:

| Task | Inference mode | What the model receives |
|---|---|---|
| Read the letter, Gemini Nano ready | `ONLY_ON_DEVICE` | The letter text (up to 12,000 characters), on the device |
| Read the letter, no Gemini Nano | `ONLY_IN_CLOUD` | The redacted letter, after approval |
| Explain more in English, Gemini Nano ready | `ONLY_ON_DEVICE` | The redacted letter (the same text the cloud would get), on the device. No reply draft |
| Explain more (other languages, the reply draft, or after an on-device failure) | `ONLY_IN_CLOUD` | The redacted letter, after preview and approval, for each language |
| Checklist | `PREFER_ON_DEVICE` | Redacted extracted facts. Never the letter text |

**Why reading the letter never uses `PREFER_ON_DEVICE`:** on a device without Gemini Nano it would send the
unredacted letter to the cloud without asking. `ONLY_ON_DEVICE` alone isn't enough either: in `firebase` 13.4, when
Chrome's Prompt API is missing, the SDK calls the cloud even in that mode. So LetterLens checks that Gemini Nano is
ready right before every on-device call ([`src/lib/nano.ts`](src/lib/nano.ts)). The _On-device_ / _Cloud_ badge shows
the SDK's `inferenceSource`, so it reports where the answer was really made.

## Privacy by design

### What leaves your device

| Feature | What is sent | Where it goes | When / with what consent |
|---|---|---|---|
| OCR (photo → text) | Nothing | Stays in the browser (self-hosted Tesseract.js) | Always local |
| Read the letter, Route A | Nothing | Gemini Nano inside Chrome | Automatic when Gemini Nano is ready |
| Read the letter, Route B | The letter text with personal details replaced by placeholders | Gemini API via Firebase AI Logic | Only after you approve the preview. Optional "Don't ask again until I reload or change my Settings" (see below) |
| Explain more in English, Gemini Nano ready | Nothing | Gemini Nano inside Chrome, from the redacted letter | Automatic. If it fails, nothing is sent: you can choose the cloud, which then asks for approval |
| Explain more (other languages, reply draft) | The redacted letter and the chosen language | Gemini API via Firebase AI Logic | Every time: preview, then approve. Each language is a separate request |
| Checklist | Letter type, deadline dates and tasks, amounts and actions, redacted. No letter text, no sender, no quotes | Gemini Nano if ready, otherwise Gemini API | When you click **Make a checklist**. No preview: the SDK decides on-device or cloud |
| Save deadline | Title, letter type, sender (or the letter type label, see below), due date, amount, status, which route was used, whether the date was verified, timestamps | Cloud Firestore, `users/{uid}/deadlines/{id}` | When you click **Save deadline**. An unverified date needs an extra confirmation |
| Google Calendar link | Date, title, and a note with the letter type, sender, amount and task (the note under the button lists exactly which) | Google Calendar, in a new tab | When you click the button |
| `.ics` download | Nothing | A file saved on your computer | When you click the button |
| Sign-in | An anonymous account ID | Firebase Authentication | On start |
| Google sign-in (optional) | Your Google account's name and email, linked to the account ID | Firebase Authentication, Google | When you click Sign in with Google in Settings |
| App Check | A reCAPTCHA Enterprise check of the browser | Google reCAPTCHA / Firebase App Check | On start, for every cloud request |
| Remote Config | A config fetch (no letter data) | Firebase Remote Config | On start |

**Stays on the device:** the photo, the letter text, the redaction map (in memory only, never saved), and your name and
address from Settings (stored in this browser's `localStorage`).

**Firestore rules** ([`firestore.rules`](firestore.rules)) only accept the allowed deadline fields
(`keys().hasOnly([...])`), so letter text, images or explanations can't be stored there. Only the signed-in owner can
read or write their deadlines.

**Sender names:** for a rent letter, or any sender that doesn't look like an organisation (for example a private
landlord), LetterLens stores and sends the letter type label (such as "Rent (Miete)") instead of the name.

**"Don't ask again":** after you approve one cloud read, you can skip the dialog for later letters in this page load.
It only works when your Settings name and address are filled in. It resets when you change them or reload. It never
applies when Gemini Nano failed on a letter (you expected that letter to stay on the device). When the dialog is
skipped, a toast says "Sent to cloud" with a link to view exactly what was sent.

### Redaction: what it catches and what it doesn't

Redaction runs on the device ([`src/lib/redact.ts`](src/lib/redact.ts), [`src/lib/pii.ts`](src/lib/pii.ts)):

1. **Your Settings details:** your full name, each part of it, and your address lines.
2. **Pattern rules:** the recipient address block (name, street and postcode/city lines), names after _Frau_, _Herr_,
   _An_ or a greeting such as _Hallo_ (and the same name anywhere else in the letter), a street address with house
   number inside a sentence (an office's address, after its name or in the letterhead, is kept), IBANs (also lower-case or with typical OCR errors), a Steuernummer, numbers
   after labels such as Kundennummer, Aktenzeichen, Versicherungsnummer or Mietkonto, other long reference numbers,
   email addresses, phone numbers, and a date of birth after _geb._ / _geboren am_.
3. **Gemini Nano's suggestions** (Route A only, for Explain more): personal details the on-device model found, each
   checked against the letter text before it is used.

Deadline dates, amounts and currencies are never removed, because the answer depends on them.

**Limits.** No pattern catches everything. Without Gemini Nano, other people's names in the body of the letter (not
in the address block and not after Frau/Herr or a greeting) are only removed if they match your Settings. A short
unlabelled reference number, or one with a misread label, can also get through, and so can a street named in a
sentence without a house number ("in der Hauptstraße"). That is why the preview is always
shown before the first send, and why it opens automatically when your Settings are empty. LetterLens also asks for
your name and address before the first cloud send.

### Validation: "Found in letter"

Every model answer is checked before it is shown ([`src/lib/validate.ts`](src/lib/validate.ts)):

- each deadline and amount must come with a quote that is found in the OCR text (small OCR differences are allowed);
- the date or amount itself must appear in the matched part of the letter, not only in the model's quote;
- dates must be real calendar dates between one year in the past and two years in the future;
- an action that names an IBAN that isn't in the letter is marked _Please verify_;
- _Red flags_ point out wording that scam letters often use: an IBAN from outside the letter's country, payment by voucher,
  crypto or cash transfer, and threats of arrest or deadlines counted in hours. It is a hint to check the sender, not
  proof that a letter is fake or genuine;
- a relative deadline ("innerhalb von 14 Tagen nach Datum dieses Schreibens") is calculated by LetterLens itself from
  the date printed on the letter, and marked _Calculated from letter_. A deadline that runs from the day you received
  the letter ("innerhalb eines Monats nach Bekanntgabe") gets an empty date field: you enter that day and LetterLens
  calculates the due date, marked _Calculated from your date_. Neither date is sent anywhere.

**AI activity.** At the bottom of every page, _AI activity this session_ lists each AI request: what it was for,
where it ran (on your device or in the cloud), how long it took, how many characters were sent and how many personal
details were removed first. A cloud request that failed is listed too, because its text may already have
been sent. It keeps only those numbers, in memory, and forgets them when you reload.

Failed fields are not hidden. They are shown with _Please verify_ and the reason. The letter type
is checked against the country's keywords per type (the same list the prompt uses): if the letter names another type,
for example "Krankenkasse" on a letter marked as a tax letter, the type shows _Please verify_. A letter with no
keywords at all is not flagged. The summary and urgency are shown as the model gave them.

The privacy rules are also enforced by tests. [`src/privacy.invariants.test.ts`](src/privacy.invariants.test.ts)
scans the source and fails, for example, if a `PREFER_*` mode appears outside the checklist, if a cloud function is
imported anywhere other than its hook, or if a redaction map is passed to state, storage, Firestore or the console.

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| UI | React 19, TypeScript 7, Vite 8 | Fast single-page app with strict types |
| Styling | Tailwind CSS v4, shadcn/ui, lucide-react | Accessible components, consistent design |
| Routing | react-router-dom 7 | Home, Deadlines, Settings, How it works |
| AI | Firebase AI Logic (`firebase/ai`), Gemini Nano via Chrome's Prompt API, `gemini-3.5-flash-lite` | Hybrid inference: on-device first, cloud only after redaction and consent |
| OCR | tesseract.js 7 (German, French, Spanish, Italian, Dutch), self-hosted | Text recognition in the browser, also offline |
| Security | Firebase App Check (reCAPTCHA Enterprise), Anonymous Auth, Firestore rules | Protects the AI endpoint; no account needed |
| Accounts | Firebase Auth, Google provider (optional) | Saved deadlines on other devices |
| Documents | pdf.js (`pdfjs-dist`), loaded only when a PDF is picked | PDF pages as images, plus their own text layer |
| i18n | Own typed dictionary (`src/lib/i18n.ts`), date-fns locales | Interface in six languages, no extra library |
| Data | Cloud Firestore | Saved deadline facts only |
| Config | Firebase Remote Config | Model names, prompt text, letter type keywords and Explain languages, validated in code. It can't change the inference mode |
| Matching | fastest-levenshtein, date-fns | Fuzzy quote matching, date parsing per country |
| Offline | vite-plugin-pwa (Workbox) | Precaches the app, samples and OCR engine |
| Hosting | Firebase Hosting | Static hosting with security headers (CSP) |
| Tests | Vitest, Testing Library, jsdom, `@firebase/rules-unit-testing` | Unit, hook and Firestore rules tests |

## Getting started

### Prerequisites

- **Node.js 22.13 or newer** (see `engines` in [`package.json`](package.json)).
- **Chrome on desktop.** Gemini Nano needs Chrome 149 or newer.
- **Firebase CLI** (`npm install -g firebase-tools`) for deploying rules, Remote Config and Hosting.
- **A Firebase project** set up as described in
  [Set up your own Firebase project](#set-up-your-own-firebase-project).
- Optional: **Java 21+**, only for the Firestore rules tests (`npm run test:rules`).

### Enable Gemini Nano (optional)

LetterLens works without Gemini Nano. It then uses the cloud route, always with redaction and your approval.

1. Use Chrome 149+ on desktop.
2. Open `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, set it to **Enabled**, and restart Chrome.
3. Check the hardware: at least 22 GB free disk space, and a GPU with more than 4 GB VRAM, or 16 GB RAM with 4 or more
   CPU cores.
4. In LetterLens, click **Enable private mode** and wait for **Private mode on**. The model download starts from this
   click.

Without a GPU, reading one letter can take a minute or more.

**Test the cloud route on a Gemini Nano machine:** open the app with `?nano=off`. The tab then behaves as if Gemini
Nano were unavailable, and a banner says so. `?nano=on` ends it. This switch can only force the more careful path
(redaction and approval). It does not affect the checklist, where the SDK asks Chrome itself.

### Install and run

```bash
git clone https://github.com/ahmedyar7/letterlens-.git
cd letterlens-
npm ci
cp .env.example .env.local      # then fill in the values (see the table below)
npm run dev                     # http://localhost:5173 — open it in Chrome
```

`npm run dev` and `npm run build` first copy the Tesseract worker and core files from `node_modules` to
`public/tesseract/` ([`scripts/copy-tesseract.mjs`](scripts/copy-tesseract.mjs)). The language data (German,
French, Spanish, Italian, Dutch) is committed; only German is precached for offline use.

**App Check debug token (localhost only).** In development, App Check prints a debug token in the DevTools console.
Register it in Firebase console → App Check → Apps → your web app → **Manage debug tokens**. Each Chrome profile has its
own token, and clearing site data creates a new one. Never commit or share it.

If a required value is missing, the app shows "LetterLens could not start" with the names of the missing keys.

### Environment variables

Put these in `.env.local` (git-ignored). Find the Firebase values in Firebase console → Project settings → Your apps →
Web app.

| Name | Required | Description | Example |
|---|---|---|---|
| `VITE_FB_API_KEY` | Yes | Firebase web API key | `your-firebase-api-key` |
| `VITE_FB_AUTH_DOMAIN` | Yes | Firebase Auth domain | `your-project.firebaseapp.com` |
| `VITE_FB_PROJECT_ID` | Yes | Firebase project ID | `your-project-id` |
| `VITE_FB_STORAGE_BUCKET` | Yes | Storage bucket from the web config (not used by the app, but checked at start) | `your-project.firebasestorage.app` |
| `VITE_FB_MESSAGING_SENDER_ID` | Yes | Sender ID from the web config | `123456789012` |
| `VITE_FB_APP_ID` | Yes | Firebase web app ID | `1:123456789012:web:abcdef123456` |
| `VITE_RECAPTCHA_ENTERPRISE_KEY` | Yes | reCAPTCHA Enterprise site key for App Check | `your-recaptcha-site-key` |
| `VITE_PUBLIC_URL` | No | Public URL of the hosted app, without a trailing slash. Used for link-preview images in `index.html`. The build prints a warning if it's empty | `https://your-project.web.app` |

## Set up your own Firebase project

Every step is needed unless marked optional. A missing step usually shows up as **"Security check failed"** (App Check)
or a permission error.

1. **Create the project** in the [Firebase console](https://console.firebase.google.com) and add a **Web app**. Copy
   its config into `.env.local`. Point the CLI at your project with `firebase use --add` (the committed
   [`.firebaserc`](.firebaserc) points at the original project).
2. **Authentication** → Sign-in method → enable **Anonymous**. Without it, saving deadlines fails. Also enable
   **Google** for "Sign in with Google" in Settings, and add your Hosting domain under Settings → Authorized domains.
3. **Firestore** → create a database in production mode. Then deploy the rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
   Without the rules, saving a deadline fails with a permission error.
4. **AI Logic** → Get started → choose the **Gemini Developer API**. The app uses `GoogleAIBackend`, so Vertex AI is not
   needed. The default model is `gemini-3.5-flash-lite` for both reading and Explain more
   ([`src/lib/config.ts`](src/lib/config.ts)).
5. **reCAPTCHA Enterprise** (Google Cloud console → Security → reCAPTCHA) → create a **Website** key. Add `localhost`
   and your hosting domains (`your-project.web.app`, `your-project.firebaseapp.com`) to its domain list. Put the key in
   `VITE_RECAPTCHA_ENTERPRISE_KEY`.
6. **App Check** → Apps → your web app → register **reCAPTCHA Enterprise** with that key. Then **enforce** App Check for **Firebase AI Logic** and **Cloud Firestore**. Optional: the app requests limited-use tokens for AI calls, so you can also enforce **replay protection** for Firebase AI Logic (each AI request then uses one reCAPTCHA Enterprise assessment). For localhost, register your debug token
   (see [Install and run](#install-and-run)).
7. **Remote Config** (optional; the app has built-in defaults):
   ```bash
   firebase deploy --only remoteconfig
   ```
   This publishes [`remoteconfig.template.json`](remoteconfig.template.json): model names, prompt text, letter type
   keywords and Explain languages. Bad values fall back to the built-in defaults.
8. **Hosting:** see [Deployment](#deployment).
9. **Quotas** (recommended): in Google Cloud console → APIs & Services → Gemini API (Generative Language API) →
   Quotas, set a per-minute limit, and set a budget alert under Billing.

**Billing:** the project behind the live demo runs on the free **Spark** plan. Free quotas apply to the Gemini
Developer API and to reCAPTCHA Enterprise assessments (one per AI request if you enforce replay protection), so check
them against the usage you expect.

<details>
<summary><strong>Troubleshooting: "Security check failed"</strong></summary>

Every cloud feature needs a valid App Check token, so one cause breaks all of them.

- **On localhost:** this Chrome profile's debug token isn't registered. Each profile has its own, and clearing site
  data creates a new one. Register it and try again.
- **On the hosted site:** add the site's domains to the reCAPTCHA Enterprise key, and check the provider in Firebase
  console → App Check → Apps. An ad blocker can also block reCAPTCHA.
- **A page opened while offline:** App Check can't start without the network. Reload the page once you're online.

</details>

## Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Copies the Tesseract files, then starts the Vite dev server on http://localhost:5173 |
| `npm run build` | Copies the Tesseract files, type-checks (`tsc -b`) and builds to `dist/` |
| `npm run preview` | Serves `dist/` on http://localhost:4173 with the same security headers as Firebase Hosting |
| `npm test` | Runs all unit and hook tests with Vitest |
| `npm run test:rules` | Runs the Firestore rules tests in the local emulator (needs Java 21+ and the Firebase CLI) |
| `npm run accuracy` | Reads the 30 sample letters offline (OCR + country rules, no Gemini) and prints a table; fails on any leak, or if redaction removes a date or the amount |
| `npm run lint` | Lints with oxlint |

`npm run preview` runs a production build: it uses the service worker and real reCAPTCHA (no debug token). For cloud
features to work there, `localhost` must be on your reCAPTCHA key's domain list.

## Project structure

<details>
<summary>Show the annotated tree</summary>

```text
letterlens/
├── public/
│   ├── samples/              # five fictional SAMPLE letters + samples.json (expected answers)
│   └── tesseract/lang/       # OCR language data, deu/fra/spa/ita/nld (worker + core are copied here at build time)
├── scripts/copy-tesseract.mjs  # copies the Tesseract worker/core from node_modules
├── src/
│   ├── main.tsx, App.tsx     # entry point and routes (/, /deadlines, /settings, /how-it-works)
│   ├── pages/                # Home, Deadlines, Settings, HowItWorks (DevLab: dev builds only)
│   ├── components/           # UploadPanel, ConsentDialog, RedactionPreview, ResultCard, ExplainPanel,
│   │                         # ChecklistCard, SaveDeadlineButton, CalendarButtons, … and ui/ (shadcn)
│   ├── hooks/
│   │   ├── useLetterAnalysis.ts   # the main flow: OCR → route → consent → extract → validate
│   │   ├── useExplain.ts          # Explain more: preview → approve → send
│   │   └── useChecklist.ts        # checklist run
│   ├── lib/
│   │   ├── models.ts         # every model and its fixed inference mode
│   │   ├── nano.ts           # Gemini Nano checks, ?nano=off, private-mode download
│   │   ├── extract.ts        # Route A / Route B calls, JSON checks, timeouts
│   │   ├── redact.ts, pii.ts # redaction layers and placeholder restore
│   │   ├── validate.ts       # "Found in letter" checks
│   │   ├── textmatch.ts      # fuzzy quote matching
│   │   ├── ocr.ts, image.ts  # Tesseract worker, image downscaling, HEIC via the browser
│   │   ├── pdf.ts            # PDF pages to images + text layer (pdf.js, lazy-loaded)
│   │   ├── i18n.ts           # interface text in six languages (en, de, tr, fr, es, it)
│   │   ├── explain.ts, checklist.ts, checklistRun.ts
│   │   ├── deadlines.ts, deadlineModel.ts, db.ts  # Firestore (deadline facts only)
│   │   ├── calendar.ts, download.ts  # .ics and Google Calendar links
│   │   ├── config.ts, prompts.ts     # Remote Config (validated) and prompt defaults
│   │   └── firebase.ts       # Firebase app, App Check, AI Logic, anonymous + Google auth
│   ├── types.ts              # shared types, LETTER_TYPES
│   └── privacy.invariants.test.ts  # source scan for the privacy rules
├── tests/rules/              # Firestore rules emulator tests
├── docs/
│   ├── screenshots/          # README images
│   └── test-letters/         # fictional letters as text, used in tests
├── firebase.json             # Hosting (SPA rewrite, security headers), Firestore, Remote Config
├── firestore.rules           # deadline field allow-list, owner-only access
├── remoteconfig.template.json
└── vite.config.ts            # PWA / service worker, preview headers
```

</details>

## Testing

```bash
npm test             # 519 tests in 42 files (Vitest)
npm run test:rules   # 10 Firestore rules tests in the emulator (needs Java 21+)
npm run accuracy     # offline OCR + rules check on all 30 sample letters (about 45 s)
npm run lint
```

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, build, the unit tests, `npm run accuracy`
and the rules tests on every push and pull request. It needs no secrets and deploys nothing.

The tests cover:

- **Privacy invariants** ([`src/privacy.invariants.test.ts`](src/privacy.invariants.test.ts)): a source scan with ten
  rules. For example: `PREFER_*` modes only in the checklist model; no runtime caching in the service worker; storage
  and Firestore writes only in allowed files; cloud functions imported only by their hooks; no `innerHTML`;
  `firestore.rules` uses an allow-list; a redaction map never reaches state, storage, Firestore or the console.
- **Redaction:** the patterns, a set of fictional recipient blocks, and the fictional test letters in
  `docs/test-letters/`. Deadline dates and amounts must survive redaction; the recipient must not.
- **Validation and matching:** wrong dates or amounts are flagged, fuzzy matching gives the same result as the plain
  search, and long texts stay fast.
- **Model output:** malformed JSON, missing fields and timeouts end in a clear error.
- **Hook state machines** (jsdom + Testing Library): nothing is sent before approval, cancel sends nothing, a double
  click sends once, an on-device failure never falls back to the cloud, and old results can't overwrite new ones.
- **Sync checks:** `firestore.rules` matches the stored fields and letter types; the on-device and cloud schemas
  match; the hosting headers allow every Firebase service the app uses.
- **Firestore rules** (emulator): owner-only access, the field allow-list, types and limits.

**Offline accuracy.** `npm run accuracy` reads all 30 fictional sample letters with Tesseract and checks, with each
country's rules and without Gemini, that the expected deadline and amount can be found in the text (so the app can
confirm them), that the letter-type keywords match, and that none of the recipient's details (`mustRedact` in
`samples.json`) survive redaction, while every date and the amount do. It fails on any leak or lost deadline. Last run: 30 of 30 pass on every check.

**Accuracy per route.** The unit tests can't call Gemini, so accuracy is measured by hand on the fictional
sample letters (`public/samples/samples.json` holds the expected type, deadline and amount). Run `npm run dev`, open
`/dev` (only in development), choose Route A or Route B and click **Run all samples**, then **Copy as Markdown table**.
"Verified" means the answer passed `validate()`, so the app showed _Found in letter_ or _Calculated from letter_.
Route B in this page sends the samples redacted, without the approval dialog (fictional letters only). Results:
not measured yet.

The rules tests use the demo project `demo-letterlens`, so they never touch a real project. They aren't part of
`npm test`.

## Deployment

```bash
npm run build
firebase deploy --only hosting
```

Set `VITE_PUBLIC_URL` in `.env.local` before building, so link previews use absolute image URLs. Deploy the Firestore
rules (and, if you use it, Remote Config) as described in
[Set up your own Firebase project](#set-up-your-own-firebase-project).

[`firebase.json`](firebase.json) rewrites all paths to `index.html` and sends security headers on every file: a
Content-Security-Policy, `X-Content-Type-Options: nosniff`, `Referrer-Policy` and `Permissions-Policy`. Use
`npm run preview` to test the headers locally before deploying.

**Offline mode:** in production builds, a service worker precaches the app, the sample letters and the OCR engine. It
never caches AI answers or database data. Load the page once while online. After that, reading a letter still works
offline with Gemini Nano, and cloud features say "Needs internet".

## Limitations and known issues

- **Chrome on desktop only.** Gemini Nano needs Chrome 149+ on desktop and capable hardware. Without a GPU it can take
  a minute or more per letter. Other browsers can use only the cloud route, and are not tested.
- **OCR quality:** blurry, dark or angled phone photos give worse text. Heavy OCR errors can stop a quote from
  matching, and the field then shows _Please verify_. HEIC photos are opened with the browser's own decoder; where
  Chrome can't decode them, the app asks for a JPEG. Opening a PDF needs internet the first time (pdf.js isn't
  cached for offline use), and password-protected PDFs aren't supported.
- **Relative deadlines:** periods in working days ("5 Werktage", "jours ouvrés", "días hábiles") skip weekends and
  each country's national public holidays; regional ones (German states, Spanish communities) are not known, so such a
  date can be a day early. Calendar periods are not moved off a weekend or holiday at the end (§193 BGB and its
  French, Austrian and Spanish equivalents don't cover every case, e.g. some payments), so they can be up to three
  days early, never late.
- **Long letters:** pasted text is limited to 20,000 characters. On the device, only the first 12,000 characters are
  read, and the result says so.
- **Redaction limits:** see [Redaction](#redaction-what-it-catches-and-what-it-doesnt). Always check the preview.
- **Not everything is validated:** the summary and urgency are shown as the model gave them. The letter type check
  only catches a clear contradiction with the keywords.
- **Saved deadlines are tied to an anonymous account in this browser** until you sign in with Google in Settings.
  Clearing site data, another browser profile or a new device starts with an empty list, and the old list can't be
  recovered. Use "Download all as .ics" to keep a copy. Signing in to a Google account that is already linked on
  another device copies this browser's deadlines into it; the anonymous copies stay behind, unreachable.
- **Merged deadlines:** a saved deadline's ID is built from the due date, letter type, sender and amount, so saving the
  same letter again updates the entry. Two different tasks from one sender with the same date and amount share one entry.
- **Explain more on the device is English only, without the reply draft:** Gemini Nano's output languages don't
  cover Urdu or Arabic, and the reply draft needs German, French, Spanish, Italian or Dutch output, so those use the cloud.
- **French, Spanish, Italian and Dutch letters are new:** these rules are tested on fictional letters only. Expect more _Please verify_
  fields than for German letters until they are tuned on real ones.

## Roadmap

Every item of the current [improvement plan](docs/IMPROVEMENT_PLAN.md) is done. Recently shipped:

- [x] Multi-page letters, PDF upload and iPhone HEIC photos
- [x] Relative deadlines calculated from the letter date or the day you received it
- [x] Red-flag hints for possible scam letters, without claiming to verify them
- [x] Explain in English on the device, with the redacted text
- [x] AI activity panel for every request in the session
- [x] Five more letter types: university, bank, debt collection, fine, Jobcenter
- [x] Optional Google sign-in, so saved deadlines move between devices
- [x] The interface in German and Turkish

Next ideas, not yet planned: measured accuracy per route (Dev Lab tables in this README), more interface languages,
and reordering pages of a multi-page upload.

## Disclaimer

LetterLens explains letters. It is **not legal or financial advice**. Always check the original letter, and the
dates and amounts in it, before you act. LetterLens **cannot tell whether a letter is genuine**. Before you pay, check
the sender and the bank details on the sender's official website. If you are unsure, ask your university's
international office or a counselling service.

All letters in `public/samples/` and `docs/test-letters/` are fictional samples.

## Contributing

Issues and pull requests are welcome: use [GitHub issues](https://github.com/ahmedyar7/letterlens-/issues) for
questions too. Before you open a pull request, run `npm run build`, `npm test` and
`npm run lint`. Never add real personal data to the repository. Sample and test letters must be fictional.

## Acknowledgments

- [Firebase AI Logic](https://firebase.google.com/docs/ai-logic) and Gemini Nano in Chrome
- [Tesseract.js](https://github.com/naptha/tesseract.js) and the Tesseract language data
- [shadcn/ui](https://ui.shadcn.com) and [lucide](https://lucide.dev)

## License

[Apache-2.0](LICENSE). Tesseract.js, its core and the language data are Apache-2.0 and are self-hosted under
`public/tesseract/`.
