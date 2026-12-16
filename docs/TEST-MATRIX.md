# LetterLens — consolidated test matrix

Replaces the Day 2 Part E table, the Day 3 Part C tables (main + offline) and the plan's D4.4 table.
All sample letters are fictional (recipient "Ayesha Khan", Leopoldstraße 112, 80802 München, fake IBAN and numbers).

**Results summary (fill in):** Date ____ · Tester ____ · Chrome ____ · Hosted URL ____ ·
P0: ___ / 33 pass (29 main + 4 offline) · P1: ___ / 32 (28 + 4) · P2: ___ / 6 (5 + 1) · Blocking bugs: ____

**Pre-check on 30 Nov (localhost, built-in browser; doesn't replace any row):** T13, T14 and T22 behaved as expected with real OCR
and redaction of sample 01. With a canned model reply, the payloads of T16, T23 and T29 contained nothing from the NEVER list,
and T25's Urdu text was right-to-left with names restored. 375 px (T53): Home, result, How it works, Settings, empty Deadlines: no
horizontal scroll. **Cloud calls failed with App Check 403/401 in both tested browsers: register the debug token first.**
T38: Firestore App Check was **not** enforced.

---

## Before you test

1. **Which Chrome**
   - **Nano machine (Route A):** Chrome 149+, `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` = Enabled.
     Open `chrome://on-device-internals` → the model status must say it's ready. In LetterLens the header shows
     **Private mode on** (green).
   - **Route B on the same machine:** add `?nano=off` to the URL. An amber banner says
     *"Test mode: simulating a device without Gemini Nano (?nano=on to turn off)"*. `?nano=on` turns it off.
     It doesn't affect the **checklist** (T28–T30): there the SDK asks Chrome itself.
   - **Fresh profile (judge view):** a new Chrome profile with no flags (Chrome menu → Profiles → Add). The header
     shows **Private mode not available** or **Enable private mode**.
   - **Phone:** any phone browser on the hosted URL (there is no Nano on phones → cloud path).
2. **Clear site data** before a first-run test: DevTools (F12) → Application → Storage → **Clear site data**, then reload.
3. **DevTools Network, always open for privacy rows.** Filter: `generateContent`. Every AI request goes to
   `https://firebasevertexai.googleapis.com/v1beta/projects/<project>/models/<model>:generateContent`.
   Click the request → **Payload** tab → the `contents[0].parts[0].text` field is exactly what was sent.
   - Extraction (Route B): text starts with `Letter:` followed by the redacted letter.
   - Explain more: text starts with `Language: <name> (<code>)` then `Letter (redacted):`.
   - Checklist (cloud): a short list starting `Letter type:` with `Deadlines:` / `Amounts:` / `Actions:` only.
4. **Where:** "Hosted" = `https://<project>.web.app` (service worker active). Offline rows (O*) need a production
   build: hosted, or `npm run build && npm run preview` (localhost:4173). The dev server (5173) has no service worker.
5. **Record** ✅ / ❌ / n/a in each column. For every ❌ fill in the bug template (Day 4 prompt pack, Part D3).

**Priorities:** **P0** must pass before recording the video and before submitting · **P1** visible bug · **P2** cosmetic.

**Things that must NEVER appear in anything sent** (check every Payload): `Ayesha`, `Khan`, `Leopoldstraße`,
`80802`, the IBAN (`DE…`), the Beitragsnummer / reference numbers, `geb.` dates, your own Settings name/address.

---

## Main matrix

Columns: **A** = Hosted · Nano (Route A) · **B** = Hosted · `?nano=off` · **F** = Fresh profile (judge view) · **Ph** = Phone

### Samples and results

| ID | P | Area | Steps (exact clicks and labels) | Expected | A | B | F | Ph | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T01 | P0 | Sample 01 | Home → tab **Try a sample** → select **Rundfunkbeitrag reminder** → **Read sample letter** (B/F/Ph: dialog → **Remove details & continue**) | Deadline **15.12.2026** with **Found in letter**; amount **55,08 €** with **Found in letter**; badge **On-device** (A) / **Cloud · details removed** (B/F/Ph) | | | | | |
| T02 | P0 | Sample 02 | Same, **Residence permit appointment** | Deadline **09.12.2026**; no amount | | | | | |
| T03 | P0 | Sample 03 | Same, **Health insurance – enrolment proof** | Deadline **04.12.2026** with **Please verify** and the reason *"This date isn't written in the letter — it was calculated. Please check it."* | | | | | |
| T04 | P0 | Sample 04 | Same, **Tax office – request for information** | Deadline **31.12.2026** | | | | | |
| T05 | P0 | Sample 05 | Same, **Rent increase** | Deadline **31.01.2027** listed (reply date); amount **40,00 €** | | | | | |
| T06 | P0 | Highlights | On any result, click every deadline and amount row | The matching sentence is highlighted in **Letter text** and scrolled into view; a field without a match shows *"This field couldn't be found in the letter text — please verify it."* | | | | | |
| T07 | P0 | Route badge | Hover / Tab to the badge on a result | **On-device**: *"Gemini Nano read this letter on your device. Nothing was sent."* · **Cloud · details removed**: *"Your device couldn't run the private model…"* | | | | | |
| T08 | P0 | Route A sends nothing | A only: Network filter `generateContent`, read sample 01 | **No** request during reading/understanding | | n/a | n/a | n/a | |
| T09 | P1 | Paste text | Tab **Paste text** → paste a sample's text → **Read letter** | Same deadline as the photo; under 40 characters the button stays disabled | | | | | |
| T10 | P1 | Photo upload | Tab **Photo** → **Choose a file** (JPEG/PNG of a printed sample) → **Read letter** | Thumbnail shows; result as for the sample. Blurry photo → *"This photo is hard to read."* | | | | | |
| T11 | P1 | Camera | Phone: Tab **Photo** → **Take a photo** | The back camera opens; the photo goes through as T10 | n/a | n/a | n/a | | |
| T12 | P1 | Ctrl+V | Desktop: copy a screenshot of a letter, press Ctrl+V on Home (Photo tab) | The image is selected as if chosen | | | | n/a | |

### Consent and redaction (Route B)

| ID | P | Area | Steps | Expected | A | B | F | Ph | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T13 | P0 | Consent dialog | Read sample 01 without Nano | Dialog **Private mode isn't available on this device** (F may show **Private mode needs a one-time download**); text *"Nothing has been sent yet…"*; summary *"Removed: …"* | n/a | | | | |
| T14 | P0 | Redaction preview | In the dialog → **See exactly what will be sent** | Side by side **On your device** / **What will be sent** (tabs on narrow screens). "What will be sent" contains none of the NEVER list; placeholders like `[NAME_1]`, `[ADDRESS_1]`, `[IBAN_1]`, `[ID_1]` | n/a | | | | Check all 5 samples on B |
| T15 | P0 | Cancel sends nothing | In the dialog → **Cancel** (also Esc / ✕) | Back on Home with the sample still selected; Network: **no** `generateContent` | n/a | | | | |
| T16 | P0 | Approve sends redacted | **Remove details & continue** | Exactly **one** `generateContent`; Payload text = the "What will be sent" text; result names are real again (restored on device) | n/a | | | | |
| T17 | P1 | Don't ask again | Tick **Don't ask again until I reload** → approve → read another sample | No dialog the second time (still redacted: check Payload); after a reload the dialog is back | n/a | | | | |
| T18 | P1 | Enable private mode instead | F with "downloadable": **Enable private mode instead** | Progress shows; when ready, the same letter is read on-device (badge **On-device**) | n/a | n/a | | n/a | |
| T19 | P0 | Date of birth | **Paste text**: a letter containing `Frau Ayesha Khan, geb. 12.03.2001` and `bitte bis zum 09.12.2026` → result → **Explain more** → **Explain in …** | Preview "What will be sent": `geb. [DOB_1]`, summary includes *"1 date of birth"*; **09.12.2026 is still there** | | | | | |
| T20 | P1 | Maiden name | Add `geb. Malik` to the pasted text | Preview shows `geb. [NAME_n]` | | | | | |
| T21 | P1 | Settings profile | **Settings** → enter your name + address → **Save** → paste a text containing them → Explain preview | Both are removed; reload Settings → values still there; **Clear** → **Undo** works | | | | | |

### Explain more

| ID | P | Area | Steps | Expected | A | B | F | Ph | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T22 | P0 | Explain asks first | On a result → card **Explain more** → language **اردو · Urdu** → **Explain in Urdu** | Dialog **Send this letter to Gemini to explain it?**; focus starts on **Cancel**; nothing sent yet | | | | | |
| T23 | P0 | Explain payload | **Approve & send** | One `generateContent`; Payload starts `Language: Urdu (ur)` / `Letter (redacted):`; none of the NEVER list | | | | | |
| T24 | P0 | Explain cancel | **Cancel** in the Explain dialog | No request | | | | | |
| T25 | P0 | RTL + reply | Urdu and **العربية · Arabic** → explanation right-to-left; **Türkçe · Turkish** and **English** left-to-right | Under **Explanation (Urdu)** text is RTL; **Reply draft (German)** is LTR; names restored; **Copy** → toast *"Copied"* | | | | | |
| T26 | P1 | Caching | Explain in Urdu, switch to Turkish (asks again), back to Urdu | Turkish shows a new dialog; Urdu shows the saved answer with **no** new request | | | | | |
| T27 | P0 | Always asks | B: with "Don't ask again" ticked during extraction (T17) → Explain | Explain **still** shows its dialog | n/a | | | | |

### Checklist

| ID | P | Area | Steps | Expected | A | B | F | Ph | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T28 | P1 | Checklist badge | Card **Checklist** → **Make a checklist** | A: badge **On-device**, no `generateContent`. B on a Nano machine: **also On-device**, because the SDK asks Chrome itself and `?nano=off` doesn't reach it. Ph, or a computer without Gemini Nano: badge **Cloud · details removed** | | | | | F has the same result as A on a Nano machine |
| T29 | P0 | Checklist payload | **Ph, or a computer without Gemini Nano** (not `?nano=off` on a Nano machine: no request is made there): Payload of the checklist request | Starts `Letter type:`; only `Deadlines:` / `Amounts:` / `Actions:` lines; **no** letter sentences, summary or sender | n/a | n/a | | | On a phone, inspect from a computer with `chrome://inspect` |
| T30 | P1 | Checklist restored | Sample 01: **Make a checklist** on A, and on Ph or a computer without Gemini Nano | Items show real numbers / IBAN, not `[ID_1]` / `[IBAN_1]`, on both routes | | | | | |

### Saving and calendar

| ID | P | Area | Steps | Expected | A | B | F | Ph | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T31 | P0 | Save | On a deadline → **Save deadline** | Toast **Saved to Deadlines** (or *"Saved. Remember to verify the date."*), action **View**; button **Saved ✓** | | | | | |
| T32 | P0 | Deadlines list | **View** / nav **Deadlines**; reload 3× | Listed under **Open** with date, "in N days", title, sender, amount, letter type, route chip; still there after reloads | | | | | |
| T33 | P1 | Done / delete / undo | Tick the checkbox; then the trash icon → toast **Undo** | Moves to **Done**; delete removes it; **Undo** restores it | | | | | |
| T34 | P1 | Save twice | Save the same deadline again from the result | Still **one** entry | | | | | |
| T35 | P1 | .ics | **Download .ics** → import into Google Calendar / Outlook | Event on the due date **09:00–09:30**, reminder 3 days before | | | | | |
| T36 | P1 | Google link | **Google Calendar** | New tab with the right date, 9:00–9:30; title has no IBAN/number (placeholders instead) | | | | | |
| T37 | P0 | Firestore metadata only | Firebase console → Firestore → `users/<uid>/deadlines/<id>` | Exactly 9 fields: title, letterType, senderName, dueDateIso, dueDate, amount, status, inferenceSource, createdAt | | | | n/a | |
| T38 | P0 | App Check enforced | Firestore App Check **Enforced** (console) → T31–T33 on hosted and on localhost (debug token) | Save / load / delete work | | | | | |
| T39 | P0 | Rules self-test | `npm run dev` → `localhost:5173/dev` → **Run rules self-test** | *permission-denied ✓* | local | | n/a | n/a | |

### First run, pages, states

| ID | P | Area | Steps | Expected | A | B | F | Ph | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T40 | P0 | Onboarding one click | Clear site data → Home → **Try a sample letter** | Welcome card shows; one click runs sample 01 to a result; reload → card gone | | | | | |
| T41 | P0 | Welcome step 3 honest | Read step 3 | A: **Private on this device**. B/F: **Your letter stays private** (or **Private mode needs a one-time download**) | | | | | |
| T42 | P1 | Use my own / Skip | Clear site data → **Use my own letter**; again → **Skip** | Card closes; focus on the upload section | | | | | |
| T43 | P1 | How it works | Nav **How it works**; open **Under the hood (for developers and judges)** | Table rows match what the Network tab shows in T08/T16/T23/T29 | | | | | |
| T44 | P1 | Cancel + slow hint | Throttle to Slow 3G (B), approve; wait 30 s → **Cancel** | *"Still waiting for the cloud…"* after 30 s; Cancel returns to Home with the letter still selected | | | | | |
| T45 | P1 | Errors | (a) DevTools request blocking `firebasevertexai.googleapis.com` → approve; (b) upload a `.pdf`; (c) open `/nope`; (d) paste ~45 random characters | (a) *"You're offline. Cloud mode needs internet."* + **Try again** / **Change the letter**; (b) *"Please choose a JPEG or PNG photo of the letter."*; (c) *"This page doesn't exist."* + **Go to Home**; (d) *"We couldn't read enough text…"* + **Change the letter** keeps the text | | | | | |
| T46 | P2 | Not a letter | Paste a shopping list (60+ characters) | *"This doesn't look like an official letter we know."* | | | | | |
| T47 | P1 | Update toast | Deploy a new version while a result is on screen | Page does **not** reload; toast *"A new version is ready."* with **Reload** | | | | | |
| T48 | P2 | Settings blocked | Settings in a browser with site data blocked → **Save** | Warning *"This browser didn't let LetterLens save your details."* | | | | | |

### Remote Config, quality, devices

| ID | P | Area | Steps | Expected | A | B | F | Ph | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T49 | P1 | Remote Config switch | Console → Remote Config → change `explain_model` to another `gemini-*` model → Publish → reload hosted → Explain | Request URL contains the new model name | | | | n/a | Revert afterwards |
| T50 | P1 | Remote Config blocked | DevTools request blocking `firebaseremoteconfig.googleapis.com` → reload → read a sample + Explain | App works with defaults; no error shown | | | | n/a | |
| T51 | P1 | Privacy invariants | `npm test` | All pass, including `privacy.invariants.test.ts` (R1–R9) | local | | | | |
| T52 | P1 | Lighthouse | Hosted → DevTools → Lighthouse → Mobile, then Desktop | Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90 | | | | n/a | |
| T53 | P1 | 375 px | DevTools device toolbar **iPhone SE** (or a real phone): Home idle, result, consent dialog, Explain, checklist, Deadlines, Settings, How it works | No horizontal scroll; everything readable | | | | | |
| T54 | P1 | Keyboard | Tab through Home, a result and both dialogs | **Skip to content** first; visible focus; dialogs trap focus; Esc cancels | | | | n/a | |
| T55 | P2 | Link preview | Share the hosted URL in a chat app / opengraph.xyz | OG image with "Don't just translate the letter. Know what to do." | | | | | Needs VITE_PUBLIC_URL + og-image.png |
| T56 | P2 | Favicon + title | Look at the tab | Envelope-with-lens icon; title starts "LetterLens —" | | | | | |
| T57 | P2 | Lazy pages | Network → reload `/` | `deadlines-*.js` is **not** loaded until Deadlines or **Save deadline** | | | | | |

---

### Added on Day 5

| ID | P | Area | Steps | Expected | A | B | F | Ph | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T58 | P0 | RTL numbers | Sample 01 → Explain in Urdu and Arabic | The Beitragsnummer reads **512 345 678**, never 678 345 512 | | | | | |
| T59 | P0 | IBAN with OCR errors | B: sample 01 → consent dialog | *"Removed: 2 names, 2 address lines, 1 IBAN, 2 reference numbers"*; the line shows `IBAN: [IBAN_1]` | n/a | | | | |
| T60 | P0 | Security check message | Localhost with an unregistered debug token → approve | *"Security check failed: this browser's App Check debug token isn't registered…"* with **Try again**; after registering, it works without a reload | local | local | n/a | n/a | |
| T61 | P1 | Result position | Scroll down on Home, read a sample | The result opens at the top with its title visible | | | | | |
| T62 | P1 | Checklist Cancel | **Make a checklist** → **Cancel** while it runs; then make it again | Cancel returns to **Make a checklist** and no late answer appears; the second run works. If Chrome never answers: after about 8 s *"Chrome's built-in AI isn't answering…"* with **Try again** | | | | | |

---

## Offline matrix (production build, Nano machine, Nano "available")

| ID | P | Steps | Expected | Preview (4173) | Hosted |
|---|---|---|---|---|---|
| O1 | P0 | Load once **online** and read one sample | DevTools → Application → Service workers: **activated**; Cache Storage has `/tesseract/*`; no request to a CDN | | |
| O2 | P0 | Network → **Offline** (untick "Bypass for network") → reload | App loads; banner *"Offline: letters are still read on your device. Cloud features need internet."* | | |
| O3 | P0 | Read sample 01 | OCR + badge **On-device**, deadline 15.12.2026 | | |
| O4 | P1 | On that result: Explain more, **Save deadline**, **Google Calendar** | Each disabled with a *"Needs internet"* hint; **Download .ics** works | | |
| O5 | P0 | **Real Wi-Fi off** (not DevTools) → repeat O2–O3 | Same as O2–O3 | | |
| O6 | P1 | `?nano=off` offline → read a sample | Consent dialog; primary button disabled; no request attempted | | |
| O7 | P1 | Nav **Deadlines**, **Settings**, **How it works** while offline | Each page opens (lazy chunks are cached); Deadlines shows *"You're offline."* | | |
| O8 | P1 | Back online | Explain works without a reload; deadlines load | | |
| O9 | P2 | Open the page for the **first time** offline (fresh profile, never loaded) | Browser offline page (expected: nothing cached yet) | n/a | |

**Exit criteria:** every P0 row passes on the hosted URL on **A** and **B** (and **F** where filled), plus O1–O3 and O5.

---

## Countries and interface languages (added 2026-12-15, plan.md item 3)

Run on the **hosted URL**. A = Nano machine, B = `?nano=off`. Pick the country in **Letter from** before each row.
Dates show in the interface language's format (e.g. 15.01.2027 or 15/01/2027).

**Before you start (Nano machine, DevTools console, once):**
`for (const l of ["de","fr","es","it","nl"]) console.log(l, await LanguageModel.availability({expectedInputs:[{type:"text",languages:[l]}]}))`
Note each answer (`available` / `downloadable` / `unavailable`). A language that isn't `available` reads on route B only.
Result: de ____ fr ____ es ____ it ____ nl ____

### Samples per country (one row per country: read all 5 samples)

| ID | P | Country | Samples → expected deadline · amount | A | B | Notes |
|---|---|---|---|---|---|---|
| C1 | P0 | Germany | 01 → 15.12.2026 · 55,08 € · 02 → 09.12.2026 · 03 → 04.12.2026 · 04 → 31.12.2026 · 05 → 31.01.2027 · 40 € | | | |
| C2 | P0 | Austria (beta) | 06 → 15.01.2027 · 46,20 € · 07 → 12.01.2027 · 08 → 18.12.2026 · 09 → 29.01.2027 · 318 € · 10 → 31.01.2027 · 748,92 € | | | |
| C3 | P0 | France (beta) | 11 → 14.01.2027 · 12 → 15.01.2027 · 13 → 15.02.2027 · 1 248 € · 14 → 03.01.2027 · 15 → 01.02.2027 · 612,50 € | | | |
| C4 | P0 | Spain (beta) | 16 → 12.01.2027 · 17 → 20.01.2027 · 1.248 € · 18 → 19.12.2026 · 19 → 31.01.2027 · 742,30 € · 20 → 01.02.2027 · 685 € | | | |
| C5 | P0 | Italy (beta) | 21 → 13.01.2027 · 22 → 20.01.2027 · 1.248 € · 23 → 03.01.2027 · 24 → 31.01.2027 · 742,30 € · 25 → 01.02.2027 · 695 € | | | |
| C6 | P0 | Netherlands (beta) | 26 → 12.01.2027 · 27 → 20.01.2027 · 1.248 € · 28 → 18.12.2026 · 29 → 31.01.2027 · 742,30 € · 30 → 01.02.2027 · 845 € | | | |

For every sample in C1–C6, also expect: chip **Rules: {country}**; the deadline is **Found in letter** or, for
"within N days" letters, **Calculated from letter** (never a red "Please verify" on a sample); no red-flag alert;
no wrong-country alert. Write the sample number in Notes when anything differs.

### Per-country checks

| ID | P | Steps | Expected | A | B | Notes |
|---|---|---|---|---|---|---|
| C7 | P0 | Route B (`?nano=off`), one sample per country → **See exactly what will be sent** | Right side: no "Ayesha", "Khan", recipient street, postcode or reference numbers; the **letter date** and the deadline are still there (fixed 2026-12-15) | n/a | | |
| C8 | P0 | Same as C7, then DevTools Network → the `generateContent` request body | Same as C7: nothing from the recipient block | n/a | | |
| C9 | P1 | Save `<hosted URL>/samples/11-fr-prefecture.png`; Letter from **Spain**; upload it on the **Photo** tab | Alert suggests **France**; switching and reading again removes it | | | |
| C10 | P1 | Same with `samples/26-nl-ind.png` and Letter from **Germany** | Alert suggests **Netherlands** | | | |
| C11 | P1 | Non-German sample → Explain more → English, then **Get a reply draft** | Explanation readable; reply draft in the **letter's** language (French for FR, …) | | | |
| C12 | P1 | Non-German sample → **Save deadline** → Firestore console | Document has `country` = that country's code; no letter text | | | |
| C13 | P1 | First non-German letter on a fresh profile, then offline | Online: OCR language file downloads once (Network: `fra`/`spa`/`ita`/`nld.traineddata.gz`). Offline before that: *"needs internet the first time"* message, no crash | | | |

### Interface languages (Language picker in the header)

| ID | P | Steps | Expected | Pass | Notes |
|---|---|---|---|---|---|
| L1 | P0 | For each of Deutsch, Türkçe, Français, Español, Italiano: Home → read sample 01 → result | No English left on Home, the upload panel or the result (the AI summary stays English: expected) | | |
| L2 | P1 | Same languages: consent dialog (`?nano=off`), Deadlines, Settings, How it works | No English left; nothing cut off or overlapping | | |
| L3 | P1 | Same languages at 375 px width (DevTools device toolbar) | No horizontal scroll; buttons readable | | |
| L4 | P1 | Repeat C9 in each language | Wrong-country alert reads naturally (country names in parentheses in FR/ES/IT) | | |
| L5 | P2 | Reload after choosing a language | Language kept | | |
| L6 | P1 | Native speaker reads FR, ES, IT (and TR) screens | Note wording to change; then plan.md item 5 (remove "beta") per country | | |

**Exit criteria:** C1–C8 and L1 pass on the hosted URL. Send back the Nano answers, every Notes entry, and any red CI log.
