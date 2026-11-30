# LetterLens — demo recording runbook

For recording `docs/VIDEO-SCRIPT.md`. Record **scene by scene**, then edit. All letters are the fictional SAMPLE letters.

## Before the session (30 min)

### Machine checklist

- [ ] **Chrome 149+** (`chrome://settings/help`). Same Chrome profile as the Nano tests.
- [ ] `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` = **Enabled**.
- [ ] `chrome://on-device-internals` → the model is ready (status "available"). In LetterLens the header shows
      **Private mode on**. If it shows **Enable private mode**, click it and wait for *"Private mode ready"* (not on camera).
- [ ] **Warm up the model:** read one sample (**Try a sample** → **Rundfunkbeitrag reminder** → **Read sample letter**)
      before recording, so the first on-camera run isn't the slow cold start.
- [ ] **Hosted URL**, freshly deployed, opened **online** at least once in this profile (needed for the Wi-Fi-off scene:
      the service worker must already have cached the app and the reader).
- [ ] **Firestore App Check** enforced and T31–T33 passing (Save deadline works).
- [ ] Notifications off (Windows: Focus assist / macOS: Do Not Disturb). Close chat apps.
- [ ] Screen **1920×1080**, browser zoom **110 %** (readable on YouTube), bookmarks bar hidden (Ctrl+Shift+B),
      only one tab, no extensions icons pinned.
- [ ] **DevTools** docked **right**, about 480 px wide, **Network** tab, filter `generateContent`, "Preserve log" off,
      cleared (🚫) before each take. Close it for scenes that don't need it.
- [ ] **Settings** page: empty, or the fictional sample recipient (Ayesha Khan, Leopoldstraße 112, 80802 München).
      Never your real details. Sample letters always use the fictional recipient anyway.
- [ ] **Deadlines** list: delete old test entries, or keep 1–2 prepared sample deadlines (none needed on camera).
- [ ] **Onboarding:** for scene 2, the welcome card must show → DevTools → Application → **Clear site data** →
      reload → read nothing. (Clearing also removes the service worker and signs in as a **new anonymous user**, so
      earlier saved deadlines won't show. Wait until the page has fully loaded online before the next take.)
- [ ] Wi-Fi toggle reachable in one click (system tray / Control Center), visible in the recording area.
- [ ] Printed copy of the **Rundfunkbeitrag reminder** SAMPLE (`public/samples/01-rundfunkbeitrag.png`) for scene 1.
- [ ] OBS: 1080p, 30 fps, mic close, test 10 s and listen back.

## Take order

| # | Scene | Setup before the take | Reset after the take |
|---|---|---|---|
| 1 | 0:00 Story (paper letter) | Desk, printed SAMPLE letter, soft light | — |
| 2 | 0:24 On-device | Clear site data → reload online → wait 5 s. DevTools Network open + cleared | Deadlines: delete the saved entry if you retake |
| 3 | 1:03 Offline | Result from take 2 stays (you click **Read another letter**); DevTools closed. Sample 03 shows **Please verify** (T03) | Wi-Fi **on** again; wait until the offline banner is gone |
| 4 | 1:22 Explain more | A result on screen (sample 01), Wi-Fi on, DevTools Network open + cleared | Reload the page to clear the cached Urdu answer before a retake (otherwise no new request is made) |
| 5 | 1:59 Checklist | The result from take 4, header **Private mode on**, no `?nano=off` | **Read another letter** and read sample 01 again before a retake |
| 6 | 2:13 No Nano | Open `<hosted>/?nano=off` → amber test banner visible. Don't open the checklist here: its badge would say **On-device** | Open `<hosted>/?nano=on` afterwards (the switch lasts for the tab session) |
| 7 | 2:31 How it works | Nav **How it works**, scroll to top (diagram in view), "Under the hood" closed | — |
| 8 | End card | Logo + tagline slide | — |

Record 2–3 takes of each scene; keep the best. Read the voice-over separately if the clicks make you rush.

## Fallbacks

| Problem | What to do |
|---|---|
| **Nano slow** (on Asjad's laptop a sample was still running after 70 s on 30 Nov; "Still working…" appears at 30 s) | Plan for it: keep recording and cut the wait in the edit (show the timer briefly, then jump). Warm up again before the next take. If it fails, the app opens the consent dialog: **Cancel** and retake. |
| **Nano "available" disappears** | Check `chrome://on-device-internals`; restart Chrome; re-run a warm-up sample. Worst case: record scene 2 on the second (Nano) machine. |
| **Cloud 429** (*"The cloud model is busy. Try again in a minute."*) | Wait a minute and retake. If it repeats: Firebase console → Remote Config → change `explain_model` (or `extract_cloud_model`) to another current `gemini-*` model → **Publish**. Production fetches Remote Config at most once per hour, so then **Clear site data** in the recording profile (or use a fresh profile) and reload. Revert after recording. |
| **App Check error** (*"Security check failed…"*) | Localhost: register this profile's debug token (Clear site data creates a new one). Hosted: reload; if it repeats, check the reCAPTCHA key's allowed domains. **Run Explain once before recording.** |
| **Wi-Fi off breaks the page** | You probably opened it offline: turn Wi-Fi on, reload, wait until fully loaded, then turn Wi-Fi off **without reloading**. If the reader still fails offline, record scene 3 with DevTools → Network → **Offline** instead and say "no internet" (don't show the DevTools setting). |
| **"Reload the page to use cloud features"** after Wi-Fi on | The page was opened offline. Reload once online, then redo the scene. |
| **Sample 03 shows no deadline or no Please verify** | Retake once. If it stays, drop the sentence "And when a date was calculated…" and the caption's second half. |
| **Checklist badge isn't On-device** | Don't say "Here, it ran on my laptop". Check `chrome://on-device-internals` and retake, or read the badge out as it is. |
| **Explain answer shows placeholders** | Fine on camera (the app says so). Prefer a retake. |
| **Wrong badge / "Route mismatch — please report"** | Stop. Don't record it. Report with the bug template. |
| **Video longer than 3:00** | Cut in this order: the Copy click in scene 4, the "Arabic, Turkish and English work too" sentence, the amount-row click in scene 2, the Remote Config clause in scene 7. |

## After recording

- [ ] Watch the full cut with sound once; check every claim against the "Claims check" table in `VIDEO-SCRIPT.md`.
- [ ] No real personal data anywhere on screen (address bar history, autofill, other tabs, notifications).
- [ ] Length ≤ 3:00, English, subtitles, upload to YouTube as **Public**.
- [ ] Reset: `?nano=on`, revert any Remote Config change, clear test deadlines.
