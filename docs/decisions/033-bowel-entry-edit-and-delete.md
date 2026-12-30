## TDR-033: Bowel Entry Edit and Delete
**Date**: 2026-12-30
**Status**: Accepted
**Context**: Food and water entries supported insert, update and delete, but bowel entries only supported insert and list. The asymmetry was a pattern agents would copy, and a mistyped bowel entry could not be corrected (issue #29, epic #48). `bowel_entries` also had no UPDATE RLS policy (`002_bowel_entries.sql` created select/insert/delete only), so an update would have matched zero rows without erroring.
**Decision**: Bring bowel to parity with food and water.
- Migration `012_bowel_update_policy.sql` adds the update policy (`auth.uid() = user_id`).
- `updateBowelEntry` (with `expectRows`) and `deleteBowelEntry` in `trackingService.ts`; insert and update share one `bowelEntryFields` column mapping.
- `TrackingContext` gains `updateBowelEntry` and `deleteBowelEntry`, both via `runMutation` (TDR-032). The photo handling used by food edit is shared: `withEditedPhoto` uploads a new local photo and aborts the save if the upload fails; `removeReplacedPhoto` deletes the previous stored photo after an edit that replaced or cleared it, and after deleting an entry. Deleting a food entry now also removes its stored photo, which previously leaked.
- `useBowelEntryForm(initialEntry?, onSuccess?)` follows `useWaterEntryForm`: pre-fills from the entry, keeps the entry's date and time (default-time refresh disabled), updates under the original id, and does not reset after an edit.
- `EditBowelEntryModal` and edit/delete icons in `BowelEntriesList` match the food and water cards, including the confirm-then-delete alert and a failure alert.
**Consequences**:
- The migration must be applied before bowel edits work; the CI migration workflow does this on merge to main.
- Edit forms pre-fill `photoUri` with the stored storage path (as the food edit form does), so saving without touching the photo keeps it. The path is not a displayable image, so the preview in edit forms is blank or broken until stored photos are decrypted for display. That is the open question on `useSignedPhotoUrl` in #31.
