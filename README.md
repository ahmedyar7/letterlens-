# LetterLens

**Don't just translate the letter. Know what to do.**

LetterLens turns an official German letter into a deadline, an amount and a next step. Gemini Nano in Chrome reads the
letter on your device. The cloud is used only after your personal details are removed and you approve what is sent.

Built for #BuildHybridAI with **Firebase AI Logic hybrid inference** · Category: Best Web/Chrome App

**Live demo:** https://letterlens-1d31c.web.app · **Video:** _link added at submission_

![LetterLens home page with a fictional sample letter and the deadline found in it](docs/screenshots/01-home.png)

## The problem

Ayesha (an illustrative persona) moves from Lahore to Munich to study. Official letters arrive in German. One looks like
advertising, so she ignores it and later pays a late fee. Translating it isn't enough: she needs to know **what it wants
from her, and by when**, without pasting her name, address and bank details into a chatbot.

LetterLens is for **international students in Germany**.

## What it does

- **Reads a letter** from a photo, pasted text or a fictional sample. Text recognition runs in the browser.
- **Finds the deadline, amount and next steps**, and highlights the exact sentence each one comes from.
- **Checks every answer** against the letter text: _Found in letter_, or _Please verify_ with the reason.
- **Asks before using the cloud**, and shows your letter next to exactly what would be sent.
- **Explain more:** a plain explanation in Urdu, Arabic, Turkish or English, plus a polite German reply draft.
- **Checklist, calendar and saved deadlines.** Only the deadline's facts are stored, never the letter.
- **Offline reading** after the first visit, on a device with Gemini Nano.

![Approval preview: the letter on this device next to the redacted text that would be sent](docs/screenshots/02-approval-preview.png)

## How it uses Firebase AI Logic hybrid inference

The inference mode is chosen **per task, by how sensitive its input is** ([`src/lib/models.ts`](src/lib/models.ts)):

| Task | Inference mode | What the model sees |
|---|---|---|
| Understand the letter, device has Gemini Nano | `ONLY_ON_DEVICE` | The letter text, on the device |
| Understand the letter, no Gemini Nano | `ONLY_IN_CLOUD` (`gemini-3.5-flash-lite`) | The redacted letter, after approval |
| Explain more + German reply | `ONLY_IN_CLOUD` (`gemini-3.5-flash-lite`) | The redacted letter, after preview and approval, every time |
| Checklist | `PREFER_ON_DEVICE` (automatic hybrid) | Letter type, dates, amounts and actions, redacted. Never the letter |

```mermaid
flowchart LR
  subgraph device["Your device"]
    A["Photo or text"] --> B["OCR<br/>Tesseract, self-hosted"]
    B --> C{"Gemini Nano<br/>ready?"}
    C -- yes --> D["Extract<br/>ONLY_ON_DEVICE"]
    D --> V["Validate every field<br/>against the letter text"]
    V --> R["Result + source highlight"]
    C -- no --> G
    R -- "Explain more" --> G
    G["Redact, preview,<br/>ask for approval"]
    P["Put details back<br/>map in memory only"]
  end
  subgraph cloud["Gemini in the cloud"]
    X["Extract<br/>ONLY_IN_CLOUD"]
    E["Explain + reply<br/>ONLY_IN_CLOUD"]
  end
  G -- "approved, redacted" --> X --> P
  G -- "approved, redacted" --> E --> P
  P --> V
  P --> S["Explanation + reply"]
  R -- "redacted facts only" --> K["Checklist<br/>PREFER_ON_DEVICE"]
  R -- "deadline facts only" --> F[("Firestore")]
```

**Why reading the letter never uses `PREFER_ON_DEVICE`.** On a device without the model it would silently send the
unredacted letter to the cloud. We also found that `ONLY_ON_DEVICE` alone doesn't prevent that: when Chrome's Prompt API
is missing, the SDK has no on-device adapter and calls the cloud. So the app checks that Nano is ready before every
on-device call ([`src/lib/nano.ts`](src/lib/nano.ts)), and any on-device error asks the user instead of falling back.
The On-device / Cloud badge shows the SDK's `inferenceSource`, so it reports where the answer was really made.

### Firebase products

| Product | Used for |
|---|---|
| AI Logic | All model calls, on-device and cloud |
| App Check (reCAPTCHA Enterprise) | Required for every cloud AI call |
| Authentication | Anonymous sign-in, so a judge needs no account |
| Cloud Firestore | Deadline facts only, enforced by rules (`keys().hasOnly([...])`) |
| Remote Config | Model names and prompt text (validated). It can't change where data goes |
| Hosting | The web app |

## Privacy

| | |
|---|---|
| **Stays on the device** | The photo, the letter text, the redaction map (memory only), your name and address from Settings |
| **Sent only after approval** | The letter with personal details removed |
| **Sent without the letter** | Checklist facts (redacted), when Nano isn't available |
| **Stored in Firestore** | Title, letter type, sender, date, amount, status and route of a saved deadline |

Redaction has two layers. Layer 1 is deterministic: your Settings details, the recipient address block (the name, street
and postcode/city lines), names after Frau/Herr/An or a greeting, IBANs (also lower-case or with OCR errors), a
Steuernummer, numbers after labels such as Kundennummer, Aktenzeichen, Versicherungsnummer or Mietkonto, emails, phone
numbers, and dates of birth after "geb.". Layer 2 adds the details Gemini Nano found, checked against the letter. No
pattern is perfect, which is why you see the exact text before you approve it. If your Settings are empty, LetterLens
asks for your name and address and opens the preview before the first cloud send.

The rules are enforced by tests as well: [`src/privacy.invariants.test.ts`](src/privacy.invariants.test.ts) scans the
source and fails if, for example, a `PREFER_*` mode appears outside the checklist. Signing in, App Check and Remote
Config always talk to Google; they never include your letter.

## Try it as a judge

1. Open the [live demo](https://letterlens-1d31c.web.app) in Chrome on desktop and click **Try a sample letter**.
2. Without Gemini Nano you get the approval dialog: open **See exactly what will be sent**, then approve.
3. Click a deadline to see its sentence in the letter. Then try **Explain more**.
4. With Gemini Nano (below), the same sample is read on the device. Open DevTools → Network, filter `generateContent`:
   no AI request appears while the letter is read.

All letters in `public/samples/` are fictional SAMPLE letters.

### Enable Gemini Nano

- Chrome 149+ on desktop; `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → Enabled → restart.
- At least 22 GB free disk, and a GPU with more than 4 GB VRAM, or 16 GB RAM with 4+ CPU cores.
- In LetterLens, click **Enable private mode** and wait for **Private mode on**.
- Without a GPU a letter can take a minute or more.

`?nano=off` makes the tab read letters as if Nano were unavailable (a banner says so); `?nano=on` ends it. The switch can
only force the more cautious path: consent and redaction always apply. It doesn't affect the checklist, where the SDK
asks Chrome itself.

## Run locally

Node.js 22.13+ (see `engines` in `package.json`).

To run it against your own Firebase project instead of ours, do the checklist in
[Set up your own Firebase project](#set-up-your-own-firebase-project) first.

1. `npm ci`
2. Copy `.env.example` to `.env.local` and fill in your Firebase web config and reCAPTCHA Enterprise site key.
3. `npm run dev` → http://localhost:5173 in Chrome.
4. **App Check debug token.** Open the DevTools console and copy the token that App Check prints. Register it in Firebase
   console → Security → App Check → Apps → Manage debug tokens. Never commit or share it.

| Command | |
|---|---|
| `npm test` | Unit tests, including the privacy invariants and the hook state machines |
| `npm run test:rules` | Firestore rules tests in the local emulator (needs Java 21+ and the Firebase CLI) |
| `npm run build` | Type check and production build |
| `npx oxlint` | Lint |
| `npm run preview` | Production build on http://localhost:4173 (service worker; on-device route only) |

### Set up your own Firebase project

Every item is needed. A missing one usually shows up as "Security check failed" or a permission error.

1. **Create the project** in the [Firebase console](https://console.firebase.google.com), add a **Web app**, and copy its
   config into `.env.local` (`VITE_FB_*`). Point the CLI at it: `firebase use --add` (or edit `.firebaserc`).
2. **Authentication** → Sign-in method → enable **Anonymous**.
3. **Firestore** → create a database (production mode), then deploy the rules: `firebase deploy --only firestore:rules`.
4. **AI Logic** → Get started → choose the **Gemini Developer API**. The app uses `GoogleAIBackend`, so Vertex AI is not
   needed. The models are `gemini-3.5-flash-lite` (set in `src/lib/config.ts` / Remote Config).
5. **reCAPTCHA Enterprise** (Google Cloud console → Security → reCAPTCHA) → create a **Website** key. Add `localhost`
   and your hosting domains (`<project>.web.app`, `<project>.firebaseapp.com`). Put the key in
   `VITE_RECAPTCHA_ENTERPRISE_KEY`.
6. **App Check** → Apps → your web app → register **reCAPTCHA Enterprise** with that key. Then **enforce** App Check for
   **Firebase AI Logic** and **Cloud Firestore** (Enforcement tab). For localhost, register a debug token (step 4 above).
7. **Remote Config** (optional; the app has built-in defaults): `firebase deploy --only remoteconfig` publishes
   `remoteconfig.template.json`.
8. **Hosting**: `npm run build`, then `firebase deploy --only hosting`. Set `VITE_PUBLIC_URL` to the hosted URL first.
9. **Quotas** (recommended): in Google Cloud console → APIs & Services → Gemini API (Generative Language API) →
   Quotas, set a per-minute limit, and add a budget alert under Billing.

### "Security check failed"

Every cloud feature needs a valid App Check token, so one cause breaks all of them.

- **On localhost:** this browser profile's debug token isn't registered. Each profile has its own, and **Clear site data
  creates a new one**. Register it (step 4) and try again.
- **On the hosted site:** add the site's domains to the reCAPTCHA Enterprise key (Google Cloud console → Security →
  reCAPTCHA) and check the provider in Firebase console → App Check → Apps. An ad blocker can also stop reCAPTCHA.

### Offline mode

A service worker (production builds only) caches the app, the samples and the OCR engine, never AI answers or database
data. Load the page once online, then turn Wi-Fi off: reading still works with Gemini Nano, and cloud features say
"Needs internet". A page that was **opened** offline needs a reload before cloud features work, because App Check can't
start without the network.

## Known limitations

- Gemini Nano is slow without a GPU, and it needs Chrome on desktop.
- Heavy OCR damage can stop a quote from matching; the field then shows _Please verify_.
- Without Gemini Nano, other people's names in the body (not in the address block, not after Frau/Herr or a greeting)
  are only caught by your Settings. An unlabelled reference number with fewer than 9 digits, or one with a misread
  label, can slip past the patterns. Check the preview before approving.
- Explain more needs the cloud: Urdu and Arabic output isn't supported on-device.
- LetterLens explains letters. It doesn't give legal advice.

## What's next

More letter types, explanation languages, Android with Gemini Nano, and reminders before a deadline.

## License

[Apache-2.0](LICENSE). Tesseract.js, its core and the German language data are Apache-2.0 and self-hosted under
`public/tesseract`.
