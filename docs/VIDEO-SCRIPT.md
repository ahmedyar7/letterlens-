# LetterLens — demo video script (≤ 3:00)

Replaces plan §11. Record with `docs/DEMO-RUNBOOK.md`. Every label below is the exact text in the app (checked against
the code on 30 Nov, after the redesign). Ends at 2:55, so there are 5 seconds to spare.
Voice-over: 355 words at ≈ 140 words per minute. **Don't say a Rundfunkbeitrag amount out loud**
(the sample's 55,08 € is fictional and the real fee wasn't verified; it may be visible on screen, never spoken).

Ayesha is an illustrative persona; all letters shown are the fictional SAMPLE letters.

> **Before recording:** the site is deployed, Explain answers on the hosted site (T22–T25), and sample 03 shows
> **Please verify** on this laptop (T03). If any of these fails, don't record that scene's claim.

| Time | What's on screen (exact clicks and labels) | Voice-over (exact words) | Caption |
|---|---|---|---|
| **0:00–0:24** | Close-up of a printed SAMPLE letter on a desk (the **Rundfunkbeitrag reminder** sample, printed). Hand picks it up. | "Meet Ayesha. She moved from Lahore to Munich to study. Official letters keep arriving, in German. One looked like advertising, so she ignored it, and later paid a late fee. And she didn't want to paste her name, address and bank details into a chatbot to understand it. LetterLens is built for students like her." | *Official letters, in German, with your personal data* |
| **0:24–1:03** | Chrome, hosted URL, header **Private mode on**, home page with the marked letter in view. DevTools Network docked right, filter `generateContent`. Welcome card → **Try a sample letter**. Status *"Reading the letter…"* → *"Understanding it on your device…"* with its steps → **cut the wait** (small caption: *wait shortened*) → result: badge **On-device**, deadline **15.12.2026**, **Found in letter**. The deadline's sentence is **already** highlighted in **Letter text**: point at it, click the amount row → the highlight jumps to its line, click the deadline row → it jumps back. Point at the empty Network list. Click **Save deadline** → toast **Saved to Deadlines**. Click **Download .ics**. | "This is LetterLens. Gemini Nano, running in Chrome, reads the letter on my laptop. Here's the deadline, and here's exactly where the letter says so. It also finds the amount and the next steps. Every date and amount is checked against the letter text; anything it can't find says please verify. Look at the network panel: no AI request at all. My letter stays on my device. I save the deadline, and download it for my calendar." | *Read on-device with Gemini Nano · no AI request* |
| **1:03–1:22** | Turn Wi-Fi off on camera (system tray). Banner *"Offline: letters are still read on your device. Cloud features need internet."* Click **Read another letter** → tab **Try a sample** → choose **Health insurance – enrolment proof** → **Read sample letter** → **cut the wait** (*wait shortened*) → result with **Please verify** and *"This date isn't written in the letter — it was calculated."* | "Now I turn the Wi-Fi off and open another sample letter. No internet. It still works, still private. And when a date was calculated, not printed in the letter, LetterLens tells me: please verify." | *Works offline · flags calculated dates* |
| **1:22–1:59** | Wi-Fi on, result of **Rundfunkbeitrag reminder** on screen. Card **Explain more** → **اردو · Urdu** → **Explain in Urdu**. Dialog **Send this letter to Gemini to explain it?**: left **On your device**, right **What will be sent** with `[NAME_1]`, `[ADDRESS_1]`, `[ID_1]`. **Approve & send**. Network: click the new `generateContent` → Payload shows placeholders. Explanation in Urdu (right to left) + **Reply draft (German)** → **Copy**. | "When I need more, I choose Explain more and pick my language, Urdu. Arabic, Turkish and English work too. Only now can the letter's text go to the cloud, and first I see exactly what will be sent. My name, address and reference number are replaced on my device. Here's the request: placeholders only. Gemini answers in Urdu, with a German reply I can send, and my details are put back locally." | *You approve exactly what's sent, every time* |
| **1:59–2:13** | Same result. Card **Checklist** → **Make a checklist** → **cut the wait** (*wait shortened*) → items appear, badge **On-device**. Tick one item. Hold on the badge. | "The checklist is the one automatic hybrid step. It never gets the letter, only redacted facts, so it may run here or in the cloud. Here, it ran on my laptop." | *Automatic hybrid, only where it's safe* |
| **2:13–2:31** | Same laptop, URL with `?nano=off`. Amber banner *"Test mode: simulating a device without Gemini Nano"* visible. Tab **Try a sample** → **Read sample letter** → dialog **Private mode isn't available on this device** → **See exactly what will be sent** → **Remove details & continue** → **cut the wait** → badge **Cloud · details removed**. **Don't** open the checklist in this take (see the note below). | "Here I simulate a laptop without Gemini Nano. LetterLens doesn't silently fall back to the cloud. It asks first, removes my personal details, and the badge shows where the letter was really read." | *No local model? It asks first* |
| **2:31–2:55** | Nav **How it works** → hold on the diagram **One letter, two places, one gate** → scroll to the table → open **Under the hood (for developers and judges)**. End card: logo + tagline. | "Under the hood: Firebase AI Logic. My letter is read on-device, or in the cloud after redaction and approval. App Check, anonymous Auth, Firestore for deadline facts only, and Remote Config for models and prompts. LetterLens. Private by default, powerful when you need it. Don't just translate the letter. Know what to do." | *Private by default. Powerful when you need it.* |

**Waits.** Gemini Nano can need a minute or more on a laptop without a GPU (a sample was still running after 70 s on
30 Nov). Show the timer for a second or two, then jump, with the small caption *wait shortened*, so the edit stays honest.

**Checklist and `?nano=off`.** The switch makes the *app* behave as if Nano were missing. The checklist uses
`PREFER_ON_DEVICE`, where the *SDK* asks Chrome itself, so on a Nano laptop its badge says **On-device** even with
`?nano=off`. Never show or say that the checklist "switches to the cloud" in the simulated scene. To show that for real,
record it on a phone or a computer without Gemini Nano.

## Word count and timing

| Scene | Words | Slot | Speech at 140 wpm |
|---|---|---|---|
| 0:00–0:24 Story | 55 | 24 s | 24 s |
| 0:24–1:03 On-device | 77 | 39 s | 33 s |
| 1:03–1:22 Offline | 34 | 19 s | 15 s |
| 1:22–1:59 Explain more | 72 | 37 s | 31 s |
| 1:59–2:13 Checklist (automatic hybrid) | 31 | 14 s | 13 s |
| 2:13–2:31 No Nano | 33 | 18 s | 14 s |
| 2:31–2:55 Under the hood | 53 | 24 s | 23 s |
| **Total** | **355** | **2:55** | **2:32** |

The rest of each slot is for clicks, the Wi-Fi toggle and the Network shots. If a take runs long, shorten the pauses, not the claims; if it runs short, hold on the highlight and on the payload.

## Claims check

Every privacy or technical claim in the voice-over, with the code that makes it true.

| Claim (as spoken) | Where it's true in code | Notes |
|---|---|---|
| "Gemini Nano, running in Chrome, reads the letter on my laptop" | `src/lib/models.ts:40` (`InferenceMode.ONLY_ON_DEVICE`); `src/lib/extract.ts:30-31` (`assertOnDeviceReady()` before every on-device call); `src/lib/extract.ts:12` (`ON_DEVICE_ROUTE_LEAK` if the SDK reports anything else) | Only true with **Private mode on**; the badge proves it per result |
| "Here's exactly where the letter says so" / "Every date and amount is checked against the letter text; anything it can't find says please verify" | `src/lib/validate.ts:155` (`validate()`, run on the original OCR text for both routes: `src/hooks/useLetterAnalysis.ts` `finish`) | |
| "No AI request at all. My letter stays on my device." | Route A never calls `extractInCloudRoute`; the only app call site is `src/hooks/useLetterAnalysis.ts:104` (after consent). Invariant R7 in `src/privacy.invariants.test.ts` | Shown live in the Network panel |
| "Still works, still private" (offline) | Service worker precache `vite.config.ts` (globPatterns, no runtimeCaching); self-hosted Tesseract `src/lib/ocr.ts:20-22` | The page must have been loaded online first (runbook) |
| "When a date was calculated … please verify" | `src/lib/validate.ts:54` (`date_not_in_quote`) | |
| "Only now can the letter's text go to the cloud" (Explain) | `src/hooks/useExplain.ts:112` (`approve`, the only caller of `explainInCloud`, `:124`) | "The letter's text", not "anything": the checklist may also use the cloud, without letter text |
| "My name, address and reference number are replaced on my device" | `src/lib/pii.ts` `redactForCloud()` → `src/lib/redact.ts` (profile, salutations `:95`, IBAN `:70` and with OCR errors `:73`, dates of birth `:85`, Nano's validated spans) | Sample letters use the fictional recipient profile |
| "Here's the request: placeholders only" | `src/lib/explain.ts:28` builds `Language: … Letter (redacted): …` from the redacted text only | Shown live in Payload |
| "My details are put back locally" | `src/hooks/useExplain.ts:126` (`restoreExplanation` with the in-memory map) | |
| Caption "every time" | `src/hooks/useExplain.ts` never reads the extraction's session consent; a new request starts a new preview (`request`) | Cached languages show the saved answer without a request (not a new send) |
| "Doesn't silently fall back to the cloud. It asks first, removes my personal details" | `src/hooks/useLetterAnalysis.ts:120-122` (redact before the dialog), `:149` (any on-device error → consent), `:203` (`approveCloud`) | Uses wording "your letter never leaves your device without your approval" pattern, not "nothing leaves" |
| "The badge shows where the letter was really read" | `src/components/ResultCard.tsx:131` (`result.source`), set from the SDK's `inferenceSource` at `src/hooks/useLetterAnalysis.ts:83` | |
| "My letter is read on-device, or in the cloud after redaction and approval" | `src/lib/models.ts:40` / `:58` / `:80` | Invariant R1 |
| "The checklist is the one automatic hybrid step. It never gets the letter, only redacted facts, so it may run here or in the cloud" | `src/lib/models.ts:98`, the only `PREFER_*` mode; input allow-list `src/lib/checklist.ts:46` | Invariant R1 |
| "Here, it ran on my laptop" | `src/components/ChecklistCard.tsx:105`: the badge is the SDK's `inferenceSource` | Say it only if the badge in the take is **On-device** |
| "I save the deadline, and download it for my calendar" | `src/components/SaveDeadlineButton.tsx`, `src/components/CalendarButtons.tsx` | Both clicks are on screen |
| "Firestore for deadline facts only" | `firestore.rules:24` (`keys().hasOnly([...])`); `src/lib/deadlineModel.ts:44` | |
| "App Check, anonymous Auth" | `src/lib/firebase.ts:47` (`initializeAppCheck`), `:90` (`signInAnonymously`) | Firestore App Check enforcement: confirm T38 before recording |
| "Remote Config" | `src/lib/config.ts:110` (`validateConfig`: model names + prompt text only) | |

**Wording rules used:** "my letter stays on my device" only in the Route A scene; "only now **can** the letter's
text go to the cloud" in the Explain scene; never "nothing leaves your device". The test-mode banner in the no-Nano scene is acknowledged
("Here I simulate…"). Sign-in, App Check and Remote Config always talk to Google; the script doesn't claim otherwise.

## Differences from plan §11

- Plan "Upload sample" → the app's welcome button **Try a sample letter** (first run) and tab **Try a sample** → **Read sample letter**.
- Plan "redaction preview → approve" → dialog **Send this letter to Gemini to explain it?** → **Approve & send**.
- Plan "Normal Chrome (no Nano)" → `?nano=off` on the Nano laptop with the visible test banner (or record that scene on a
  second machine without Nano and drop "Here I simulate…").
- Plan "My name and IBAN never leave" → "My name, address and reference number are replaced on my device" (the
  Explain preview of sample 01 shows those; the IBAN is also removed but not named, so nothing is claimed that isn't on screen).
- Plan "Add to calendar" → **Save deadline** and **Download .ics**, both clicked on camera.
- New: the checklist scene (automatic hybrid), which the plan wanted on camera (D3.4).
