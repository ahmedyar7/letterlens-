# LetterLens — Devpost draft

**Title:** LetterLens
**Tagline:** Don't just translate the letter. Know what to do.
**Platform:** Web (Chrome on desktop) · **Category:** Best Web/Chrome App
**Built with:** firebase-ai-logic, gemini-nano, gemini, chrome-built-in-ai, firebase-app-check, firebase-auth,
cloud-firestore, firebase-remote-config, firebase-hosting, react, typescript, vite, tailwindcss, shadcn-ui, tesseract.js

> Before submitting: hosted URL, video URL, repo URL, screenshots (`docs/screenshots/` + result and Explain from real runs).
> [QUOTE 1] and [QUOTE 2] only if sessions were really held, with permission; **otherwise delete those lines**.
> Claims that must be seen working on the hosted site first: offline reading (O3, O5), Explain (T22–T25), the badge (T07–T08).

---

## Inspiration

Ayesha, our illustrative persona, moved from Lahore to Munich to study. Official
letters arrive in German: the broadcast fee office, the Ausländerbehörde, the health insurance, the landlord. One
looked like advertising, so she ignored it, and later paid a late fee. Translating it wasn't the problem. Knowing
**what it wanted from her, and by when**, was. And she didn't want to paste her name, address, date of birth and
bank details into a chatbot to find out.

> [QUOTE 1]
>
> [QUOTE 2]

## What it does

- **Reads the letter on your device.** Take a photo, paste the text or try a fictional sample. OCR runs in the browser,
  and **Gemini Nano in Chrome** extracts the letter type, sender, deadlines, amounts and next steps.
- **Shows where each answer comes from.** Click a deadline or amount and the exact sentence lights up in the letter.
  Every field is checked against the letter text: **Found in letter**, or **Please verify** with the reason (for example,
  a date that was calculated from "within 14 days" rather than printed).
- **Your letter never leaves your device without your approval.** Without a local model, LetterLens asks first,
  removes personal details, and shows exactly what would be sent.
- **Explain more:** a plain explanation in Urdu, Arabic, Turkish or English (right-to-left where needed) plus a polite
  German reply draft. It runs in the cloud, so it shows the redacted text side by side with your letter and asks every
  time. Your details are put back into the answer on your device.
- **Checklist** of next steps, made on the device when possible.
- **Deadlines:** add to your calendar (.ics or Google Calendar) and save to a private list. Only the date, title,
  sender, amount and letter type are stored, never the letter.
- **Works offline** after the first visit: the letter is still read with OCR and Gemini Nano with Wi-Fi off.
- **Honest about where things ran:** an **On-device** / **Cloud · details removed** badge comes from the SDK itself.

## How we built it

Everything runs client-side through Firebase. No backend server, no Cloud Functions.

**Firebase AI Logic hybrid inference, with an explicit route per task:**

| Task | Inference mode | What the model sees |
|---|---|---|
| Understanding the letter (on device) | `ONLY_ON_DEVICE` (Gemini Nano) | The OCR text, on the device |
| Understanding the letter (no Nano) | `ONLY_IN_CLOUD` (`gemini-3.5-flash-lite`) | The redacted letter, after the user approves |
| Explain more + German reply | `ONLY_IN_CLOUD` (`gemini-3.5-flash-lite`) | The redacted letter, after the user sees it and approves, every time |
| Checklist | `PREFER_ON_DEVICE` (automatic hybrid) | Only letter type, dates, amounts and actions, redacted; never letter text |

We deliberately **don't** use `PREFER_ON_DEVICE` for reading the letter: on a device without the model it would
silently send the unredacted letter to the cloud. We also found that `ONLY_ON_DEVICE` alone doesn't stop a cloud call
when Chrome's Prompt API is missing, so the app checks that Nano is ready before every on-device call and treats any
on-device error as "ask the user", never as an automatic fallback. The badge reads `inferenceSource` from each
response, so it shows where the answer was really made.

**Validation layer.** Every model output is checked before display: the date must be a real date in a sensible range,
the quoted sentence must be found in the OCR text (exact or within 10 % edit distance, with positions mapped back to
the original text for highlighting), the date must appear inside its quote, and the amount must appear inside its
quote in German or English notation. Failed fields are never hidden; they're marked **Please verify**.

**Two-layer redaction, on the device.** Layer 1 is deterministic: the user's own name and address from Settings
(stored only in this browser), every part of the name on its own, names after Frau/Herr/Herrn, IBANs (also with OCR errors), emails, phone
numbers, reference numbers, and dates of birth after "geb." / "geboren am" / "Geburtsdatum" (plus maiden names after
"geb."). No other date is ever removed, so deadlines survive. Layer 2 uses the personal details Gemini Nano found,
each checked against the OCR text first. Placeholders like `[NAME_1]` are filled back in locally; the redaction map
lives only in memory for one request.

**Firebase products:** App Check (reCAPTCHA Enterprise) for every AI call; anonymous Auth; Firestore with security
rules that accept **only** the metadata fields of a deadline (`keys().hasOnly([...])`), so letter text can't be stored
even by a bug; Remote Config for model names and prompt text (validated, never able to change where data goes);
Hosting with a service worker that caches only the app's own files and a self-hosted Tesseract, never AI answers or
database data.

**Privacy invariants as tests.** The privacy audit runs as automated tests that scan the source: `PREFER_*` only in the
checklist model, no runtime caching, an allow-list of storage keys, Firestore writes only in one module, no
`console.log`, no raw HTML, cloud calls only from their consent-holding hooks, and redaction maps never passed to state,
storage or logs. 217 unit tests in total.

## Challenges we ran into

- **Small models get dates wrong in plausible ways:** a real sentence paired with the letter date instead of the
  deadline, or "within 14 days" miscounted. Checking that the date is written inside its quote catches most of it, and
  calculated dates are always flagged.
- **Privacy vs. fallback.** The convenient hybrid mode would have sent unredacted letters to the cloud on devices
  without Nano. Explicit routing plus a readiness check fixed it.
- **Cloud answers quote the redacted text** ("Beitragsnummer [ID_1]"), so they never matched the original letter until
  we restored placeholders before validating.
- **Offline is tricky with App Check:** opened offline, its token requests hang for the whole page load, so cloud
  features ask for a reload instead of hanging.
- **Right-to-left text reverses spaced numbers.** In Urdu and Arabic, "512 345 678" was displayed as "678 345 512", a wrong
  payment reference. We isolate those numbers left to right.
- **OCR breaks patterns.** Our own sample's IBAN was read as "DEOO …" and slipped past the IBAN rule, so it now accepts
  the characters OCR confuses.
- **Redaction edge cases:** surnames without a local model, dates of birth that look like deadlines, and making sure the
  side-by-side preview works without ever handing the redaction map to the UI.

## Accomplishments that we're proud of

- The letter is read **with Wi-Fi off**, privately, with every field linked to its source sentence.
- **Your letter never leaves your device without your approval**, and you see exactly what would be sent first.
- The privacy rules aren't just documented: Firestore rules and invariant tests enforce them.
- One click from the first screen to a real result, for users and for judges.

## What we learned

- Hybrid inference is most useful when you choose the mode **per task and per data sensitivity**, not per app.
- A small on-device model is good at structure, but it needs a deterministic validation layer to be trustworthy.
- Showing people exactly what is sent changes how comfortable they feel using AI with personal documents.

## What's next

- More letter types and German states; more explanation languages.
- Android with Gemini Nano and iOS with Apple's on-device models, using the same routing and redaction.
- Reminders before deadlines, and sharing a deadline with a friend or advisor without the letter.

## Known limitations

- A page opened offline needs a reload before cloud features work.
- Heavy OCR damage can stop a quote from matching; the field then shows Please verify instead of a highlight.
- Other people's names that don't follow Frau/Herr/Herrn are only caught by Gemini Nano's suggestions (Route A).
- In the redaction preview, the boundary between two neighbouring removed values can be off by a word.
- Explain more needs the cloud (Urdu and Arabic output aren't supported on-device).
