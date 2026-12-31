# Meal logging statecharts

How logging a meal behaves today, as implemented in `hooks/useFoodEntryForm.ts` (form),
`hooks/TrackingContext.tsx` (save) and `lib/trackingService.ts` (storage). Each transition has an
ID; the tables say what covers it. `lib/__tests__/statechart.test.ts` fails when an ID lacks a row or
a quoted test no longer exists.

The same form serves the Food tab (new entry) and the edit modal. Only the Food tab can analyse a photo.

## Meal form

"Applying nutrition" covers a food search or barcode result filling one ingredient row. It is
instant, so there is nothing to wait for.

```mermaid
stateDiagram-v2
    [*] --> Idle: F1 open Food tab
    [*] --> Editing: F2 open edit modal, pre-filled
    Idle --> Editing: F3 change any field
    Editing --> ApplyingNutrition: F4 pick search or barcode result
    ApplyingNutrition --> Editing: F5 row filled
    Editing --> Validating: F6 press Add or Save
    Validating --> Editing: F7 name, category or ingredient missing
    Validating --> Saving: F8 valid
    Saving --> Saved: F9 persisted
    Saving --> SaveError: F10 upload or database failure
    SaveError --> Editing: F11 dismiss alert, input kept
    Saved --> Idle: F12 new entry, form cleared
    Saved --> [*]: F13 edit, modal closes
```

## Photo analysis

This runs **alongside** the form, not as a step in it: the form stays editable and can be saved
while a photo is being analysed.

```mermaid
stateDiagram-v2
    [*] --> NotAnalysing
    NotAnalysing --> Analysing: A1 press Analyse, photo present
    Analysing --> Analysing: A2 press again, ignored
    Analysing --> ResultsApplied: A3 ingredients detected
    Analysing --> NothingDetected: A4 empty result
    Analysing --> AnalysisFailed: A5 network or function error
    ResultsApplied --> NotAnalysing: A6 blank rows filled, extra rows added
    NothingDetected --> NotAnalysing: A7 alert, rows unchanged
    AnalysisFailed --> NotAnalysing: A8 alert, rows unchanged
```

## Photo

"Encrypting" and "Uploading" happen only when the entry is saved. The database row is written after
the upload.

```mermaid
stateDiagram-v2
    [*] --> NoPhoto
    NoPhoto --> Picked: P1 camera or library
    Picked --> Picked: P2 replace
    Picked --> NoPhoto: P3 remove
    Picked --> Encrypting: P4 save entry
    Encrypting --> Uploading: P5 AES-256-GCM on device
    Encrypting --> Picked: P6 read or encrypt fails, save fails
    Uploading --> Stored: P7 upload succeeds
    Uploading --> Picked: P8 upload fails on edit, save aborted
    Uploading --> NoPhoto: P9 upload fails on new entry, saved without photo
    Stored --> Picked: P10 replace while editing
    Stored --> NoPhoto: P11 remove, then save
    Stored --> [*]: P12 entry deleted, object removed
```

## Coverage

Jest tests are quoted as `file`: "test name". E2E flows are in `e2e/flows/`. "None" means nothing
exercises the transition.

### Form

| ID | Jest | E2E |
|----|------|-----|
| F1 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "starts empty" | 02, 03 |
| F2 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "pre-fills the form from the entry" | 02 |
| F3 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "adds, edits and removes ingredient rows" | 02 |
| F4 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "fills a row from a lookup result and records its source" | 03 |
| F5 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "fills a row from a lookup result and records its source" | 03 |
| F6 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "saves a processed entry with totals, then clears the form and tells the user" | 02, 03 |
| F7 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "refuses to submit without a meal name", "refuses to submit without a category", "refuses to submit without a complete ingredient" | None |
| F8 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "ignores a second submit while the first is still saving" | 02, 03 |
| F9 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "updates the entry under its original id rather than adding a new one" | 02, 03 |
| F10 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "keeps what the user typed and shows an error when saving fails", "shows an error and stays on the form when the update fails" | None |
| F11 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "keeps what the user typed and shows an error when saving fails" | None |
| F12 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "saves a processed entry with totals, then clears the form and tells the user" | 02 |
| F13 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "updates the entry under its original id rather than adding a new one" | 02 |

### Photo analysis

| ID | Jest | E2E |
|----|------|-----|
| A1 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "does not start a second analysis while one is running" | 03 |
| A2 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "does not start a second analysis while one is running" | None |
| A3 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "fills blank rows first, keeps typed rows, and appends the overflow" | 03 |
| A4 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "tells the user when nothing was detected and leaves the ingredients alone" | None |
| A5 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "shows the failure message and stops the spinner when analysis throws" | None |
| A6 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "writes to ingredients only and never touches the photo" | 03 |
| A7 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "tells the user when nothing was detected and leaves the ingredients alone" | None |
| A8 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "shows the failure message and stops the spinner when analysis throws" | None |

### Photo

| ID | Jest | E2E |
|----|------|-----|
| P1 | `components/__tests__/forms/PhotoInput.test.tsx`: "calls onPhotoSelect with the URI when a library photo is picked" | 02, 03 |
| P2 | None | 02 |
| P3 | `hooks/__tests__/useFoodEntryForm.test.tsx`: "attaches and removes a photo independently of the ingredients" | None |
| P4 | `hooks/__tests__/TrackingContext.test.tsx`: "uploads a newly picked local photo and persists the storage path" | 02 |
| P5 | `utils/__tests__/photoEncryption.test.ts`: "decrypted output matches original plaintext" | 02 |
| P6 | None | None |
| P7 | `hooks/__tests__/TrackingContext.test.tsx`: "uploads a newly picked local photo and persists the storage path" | 02 |
| P8 | `hooks/__tests__/TrackingContext.test.tsx`: "does not save when the photo upload fails" | None |
| P9 | None | None |
| P10 | `lib/__tests__/integration/trackingService.integration.test.ts`: "replaces the stored photo when an entry is edited with a new one" | 02 |
| P11 | `hooks/__tests__/TrackingContext.test.tsx`: "removes the stored photo when it is cleared" | None |
| P12 | None | 02 |

## Gaps the charts expose

These are current behaviour, recorded here rather than fixed.

- **Late analysis results.** Saving a new entry while analysis is running clears the form, then the
  results land in the empty form. Removing the photo mid-analysis does not cancel it either.
- **P9 loses the photo silently.** A failed upload on a new entry saves it without the photo and
  reports success. On edit the same failure aborts the save (P8).
- **Edit overwrites before it commits.** A replacement photo is uploaded to the entry's existing
  path, so if the row update then fails, the old photo is already gone.
- **Stored photos are not displayed.** The edit modal puts the storage path into the preview, which
  cannot render it ([issue 50](https://github.com/jamundie/FoodTrackerApp/issues/50)).
