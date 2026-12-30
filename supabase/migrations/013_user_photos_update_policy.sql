-- FoodTrackerApp — UPDATE RLS policy for the user-photos bucket.
-- uploadPhoto() upserts to {userId}/{entryId}.enc, so replacing the photo on an edited entry is an
-- UPDATE of an existing storage object. 004 only created insert / select / delete policies, so that
-- re-upload failed with "new row violates row-level security policy".

drop policy if exists "Users can update their own photos" on storage.objects;
create policy "Users can update their own photos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'user-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'user-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
