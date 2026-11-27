# LetterLens

Turns confusing official German letters into one clear next step — privately.
Built with Firebase AI Logic hybrid inference (Gemini Nano in Chrome on-device, Gemini in the cloud).

> Work in progress for #BuildHybridAI. Day 1: Dev Lab test harness at `/`.

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Firebase web config + reCAPTCHA Enterprise site key.
3. `npm run dev` → open http://localhost:5173 in Chrome 149+.
4. Copy the App Check debug token printed in the DevTools console and register it in
   Firebase console → Security → App Check → Apps → Manage debug tokens.

### Enable Gemini Nano (on-device)
- Chrome 149+ on desktop, `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → Enabled, restart.
- Needs ≥ 22 GB free disk and either a GPU with > 4 GB VRAM or ≥ 16 GB RAM + 4 CPU cores.

### Testing on one machine
Chrome flags and the downloaded Gemini Nano model are shared by every Chrome profile, so a Nano machine can't
show the "no Nano" path on its own. Use the URL switch instead:
- `?nano=off` (e.g. `http://localhost:5173/?nano=off`) makes LetterLens behave as if Gemini Nano were unavailable
  for this tab: the consent dialog, redaction and the cloud route (Route B) run. A banner shows that test mode is on.
- `?nano=on` turns the switch off again.

The switch can only force the more cautious path. Consent and redaction always still apply.

### Offline mode
After one visit with internet, LetterLens reads letters with Wi-Fi off: a service worker caches the app, the
sample letters and the OCR engine (Tesseract worker, core and German language data, all self-hosted under
`/tesseract`), and Gemini Nano runs on the device. Cloud features (consent → cloud, Explain more, saving
deadlines, Google Calendar) show "Needs internet" instead. The service worker caches only LetterLens's own files,
never AI responses, Firestore or sign-in traffic.

If the page itself was opened offline, App Check can't start (its reCAPTCHA script needs the network), so after
reconnecting LetterLens asks you to reload before using cloud features. Reading letters keeps working.

**Test it** (Chrome on the Gemini Nano machine, private mode on):
1. The service worker only exists in production builds: `npm run build && npm run preview` → http://localhost:4173,
   or the hosted URL. `npm run preview` has no App Check debug token, so test only the on-device route there.
2. Load the page once online and read one sample letter.
3. DevTools → Application → Service workers: "activated and is running". Cache Storage → `workbox-precache-…`
   contains `/tesseract/…` files. DevTools → Network: no request to `cdn.jsdelivr.net`.
4. DevTools → Network → **Offline** (and untick "Bypass for network" under Application → Service workers) → reload
   → read a sample → the **On-device** badge and the deadline appear. An offline banner is shown.
5. Explain more, Save deadline and Google Calendar show "Needs internet"; Download .ics still works.
6. Repeat 4–5 with the real Wi-Fi off.
7. Back online without reloading: on a page that was loaded online, Explain more works right away. On a page that
   was opened offline, the banner asks for a reload first.

The OCR files are Apache-2.0 (tesseract.js, tesseract.js-core; German model from tessdata via
`@tesseract.js-data/deu`). `scripts/copy-tesseract.mjs` copies the worker and core from `node_modules` before
`npm run dev` / `npm run build`; only `public/tesseract/lang/deu.traineddata.gz` is committed.

All letters in `public/samples/` are fictional SAMPLE letters.
