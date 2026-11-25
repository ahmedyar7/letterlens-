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

All letters in `public/samples/` are fictional SAMPLE letters.
