-- Avatars: seen by their address, not listed (Chi, 2026-12-27: 大頭貼儲存區上鎖).
--
-- The bucket is public, so a picture opens from its address with no policy at
-- all. "Public can view avatars" added one thing to that: anybody, signed out
-- included, could list the bucket, and its folders are named after accounts'
-- ids. A reader now sees their own folder only, which is what replacing one's
-- own picture (an upsert) needs.
--
-- And the bucket takes pictures only, five megabytes at most: what both upload
-- screens already say, now said by the server too. HEIC stays, because an
-- iPhone can hand one over on the sign-up screen; SVG does not, because it can
-- carry a script.
--
-- Safe for the code that is live before this deploys: it uploads to
-- <user id>/profile.*, pictures under five megabytes, and reads by address.

drop policy if exists "Public can view avatars" on storage.objects;

drop policy if exists "Readers see their own avatar files" on storage.objects;
create policy "Readers see their own avatar files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  );

update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif', 'image/avif']
 where id = 'avatars';
