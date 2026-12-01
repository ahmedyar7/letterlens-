# LetterLens audit fixes — progress log

Source: `AUDIT_REPORT.md`. Pick up from here after a session reset.

**Workflow:** CLAUDE.md forbids the assistant to run `git checkout`, `git add`, or `git commit`. So every change is left in the
working tree, and each finding also has a patch in `audit-patches/` so the owner can make one commit per finding (see
"How to commit" below). The patches apply cleanly in order on top of `0e92d60` (checked).

Gate after every finding: `npm run build`, `npx oxlint`, `npx vitest run` all pass.

## Phase 1: privacy and trust (done; waiting for the owner's browser test)

| ID | Status | Patch | Tests added |
|---|---|---|---|
| LL-002 | Fixed | `audit-patches/01-LL-002.patch` | 2 (validate.test.ts) |
| LL-001 | Fixed (pattern layer; see limits) | `audit-patches/02-LL-001.patch` | 50 (redact.recipient.test.ts) |
| LL-004 | Fixed | `audit-patches/03-LL-004.patch` | 6 (sessionConsent.test.ts) |
| LL-007 | Fixed | `audit-patches/04-LL-007.patch` | 6 (calendar.test.ts, deadlines.test.ts) |

Tests went from 217 to 283; all pass.

### LL-002: wrong date or amount shown as "Found in letter"
- `src/lib/validate.ts`: dates and amounts are now checked against `letterSlice()`, which is the matched OCR span widened
  to whole tokens (a fuzzy span can begin or end in the middle of `16.12.2026`). They are no longer checked against the
  model's own `sourceQuote`. A field without a span is still reported as `quote_not_found`.
- Tests: the audit's reproductions (15.12 vs 16.12, and 56,08 vs 55,08) failed on the old code and pass now.

### LL-001: redaction missed the recipient, the address and labelled numbers
- `src/lib/redact.ts`, new rules:
  - Address block: a line that is only `12345 City`, plus up to 3 non-empty lines above it. Skipped when one of those
    lines is an organisation or a contact line (Tel/Mail/@). Names found there are also replaced elsewhere in the text,
    such as in a greeting or a private landlord's sign-off.
  - Name after `An` on the same line, and after a greeting (`Hallo`, `Liebe`, `Guten Tag`, `Moin`).
  - Labelled numbers of any length (Kunden-, Versicherungs-, Vertrags-, Mitglieds-, Steuer-ID, Aktenzeichen,
    Mietkonto, …). The rule stops before a date or an amount.
  - Steuernummer `12/345/67890` and `123/4567/89012`, with or without a label.
  - IBAN is case-insensitive, needs ≥ 10 digits, and runs before the phone rule.
- `src/lib/orgs.ts` (new): `looksLikeOrganisation()`, shared with LL-007.
- `src/components/ProfilePrompt.tsx` (new) + `ConsentDialog.tsx`: when Settings is empty (and the letter isn't a sample),
  the dialog asks for name and address and opens the preview by default. After saving, `refreshRedaction()` in
  `useLetterAnalysis.ts` redacts again with the new profile.
- `profile.ts`: `cleanName`, `cleanAddress`, `NAME_MAX` and `ADDRESS_MAX` moved here from `Settings.tsx` so the dialog
  form can share them.
- Corrected the claims in `Settings.tsx`, `README.md`, `HowItWorks.tsx` and `RedactionPreview.tsx`.
- Tests: the audit's reproduction block (every value removed), 6 fictional recipient blocks, and all 6 letters in
  `docs/test-letters/` plus `TEST_LETTER`. For each letter, every deadline date, amount and currency survives
  redaction, and the recipient doesn't. 35 of these tests failed on the old code.
- Known limits:
  - Other people's names in the body (not in an address block, not after Frau/Herr/An or a greeting) still need Nano or
    Settings. Example: "Jonas Schäfer" in letter 06.
  - An unlabelled number with fewer than 9 digits can still slip through.
  - The address-block rule could over-redact a body line that sits directly above a lone `12345 City` line.

### LL-004: "Don't ask again" skipped the preview for every later letter
- `src/lib/sessionConsent.ts` (new): the approval is in memory only and tied to a fingerprint of the Settings profile.
  It is never granted while the profile is empty, it is dropped when the profile changes, and it is never used for
  `device_error`.
- `useLetterAnalysis.ts` uses it. When the dialog is skipped, it sets `autoSent` (the original and redacted text plus
  counts, but not the map).
- `src/components/AutoSentNotice.tsx` (new): shows the toast "Sent to cloud", with the action "View what was sent" that
  opens the side-by-side preview.
- `ConsentDialog.tsx`: the checkbox is hidden for `device_error` and while Settings is empty. Its label now says
  "until I reload or change my Settings".

### LL-007: calendar and Firestore sent more than the UI said
- `src/lib/calendar.ts`: `safeSenderName()` uses the letter-type label for `rent` or for any sender that isn't clearly
  an organisation. `buildEventText()` uses it and leaves out "From:" when the sender is the label.
  `googleDisclosure()` builds the note under the Google Calendar button from the fields actually sent.
- `deadlineModel.ts`: Firestore `senderName` goes through `safeSenderName()`, and `storedToEvent()` doesn't repeat the
  label.
- `CalendarButtons.tsx`: shows `googleDisclosure(event())`.
- Already-saved deadlines keep their old `senderName`. There is no migration.

### Conflicts between CLAUDE.md and the code or plan (no changes made to CLAUDE.md yet; that is LL-012, Phase 3)
- The CLAUDE.md git rules forbid branches and commits by the assistant, while the fix plan asked for branch
  `audit-fixes` with one commit per finding. The patches are used instead.
- CLAUDE.md says Explain uses `gemini-3.7-flash`; the code and README use `gemini-3.5-flash-lite`.

## How to commit (owner runs this)
```
git checkout -b audit-fixes
mv audit-patches FIX_LOG.md ..    # keep them outside the repo for a moment
git stash -u                      # park the Phase 1 changes; the tree is back to 0e92d60
git apply ../audit-patches/01-LL-002.patch && git add src && git commit -m "fix(LL-002): check dates and amounts against the matched letter text"
git apply ../audit-patches/02-LL-001.patch && git add src README.md && git commit -m "fix(LL-001): redact recipient block, labelled numbers, Steuernummer; ask for profile before cloud"
git apply ../audit-patches/03-LL-004.patch && git add src && git commit -m "fix(LL-004): limit 'don't ask again'; toast with what was sent"
git apply ../audit-patches/04-LL-007.patch && git add src && git commit -m "fix(LL-007): no private sender names in Firestore/Calendar; accurate disclosure"
git status                        # should be clean: the 4 patches rebuild exactly the stashed state
git stash drop
mv ../FIX_LOG.md . && git add FIX_LOG.md && git commit -m "docs: add FIX_LOG.md"
```
Simpler alternative: stay on the current working tree, run `git checkout -b audit-fixes`, and make one commit with all
of Phase 1.

## Next: Phase 2
LL-003 + LL-016, LL-005, LL-006, LL-008. Not started.
