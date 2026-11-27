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

All letters in `public/samples/` are fictional SAMPLE letters.
