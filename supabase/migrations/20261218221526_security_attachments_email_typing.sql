-- Security fixes from the 2026-12-17 audit (Chi, 2026-12-18: 私訊附件收緊,
-- email 欄位鎖住, 「正在輸入」改私有).

-- 1. Message attachments. Four policies let anyone list and download the
--    bucket, and any signed-in reader upload anything or delete anyone's
--    file; they were ORed over the members-only pair, which stays. The app
--    no longer writes to this bucket; the six July photos stay, for the
--    members of their conversations only.
drop policy if exists "Public views message attachments" on storage.objects;
drop policy if exists "Users view message attachments" on storage.objects;
drop policy if exists "Users upload message attachments" on storage.objects;
drop policy if exists "Users delete message attachments" on storage.objects;

update storage.buckets
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif']
where id = 'message-attachments';

-- 2. profiles: the client may write only what the app writes. With UPDATE on
--    every column a reader could set their email to someone else's, and that
--    person's first sign-in then failed on profiles_email_key for good. The
--    email comes from auth.users through handle_new_user (security definer),
--    which these grants do not touch.
revoke insert, update on table public.profiles from anon, authenticated;
grant update (
  display_name,
  exchange_id,
  avatar_url,
  app_preferences,
  interface_mode,
  learning_language,
  native_language,
  onboarding_completed,
  onboarding_step
) on public.profiles to authenticated;

-- 3. "Is typing" on a private Realtime channel, typing:<conversation id>:
--    only the conversation's members may hear it or send it. A topic that is
--    not typing:<uuid> matches nothing (the case, before any cast).
drop policy if exists "Members hear typing" on realtime.messages;
create policy "Members hear typing"
on realtime.messages
for select
to authenticated
using (
  realtime.messages.extension = 'broadcast'
  and public.is_conversation_member(
    case
      when (select realtime.topic()) ~ '^typing:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
        then substr((select realtime.topic()), 8)::uuid
    end
  )
);

drop policy if exists "Members send typing" on realtime.messages;
create policy "Members send typing"
on realtime.messages
for insert
to authenticated
with check (
  realtime.messages.extension = 'broadcast'
  and public.is_conversation_member(
    case
      when (select realtime.topic()) ~ '^typing:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
        then substr((select realtime.topic()), 8)::uuid
    end
  )
);
