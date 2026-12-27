-- Avatars are seen by their address and never listed. Rolls back.
--   supabase db query --linked -f supabase/tests/avatars.sql
begin;

do $$
declare
  mine constant uuid := '00000000-0000-4000-8000-0000000000a1';
  other constant uuid := '00000000-0000-4000-8000-0000000000a2';
  seen integer;
begin
  insert into storage.objects (bucket_id, name) values
    ('avatars', mine || '/profile.jpg'), ('avatars', other || '/profile.jpg');

  -- Signed out: nothing is listed.
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into seen from storage.objects where bucket_id = 'avatars';
  if seen <> 0 then raise exception 'a stranger lists % avatars', seen; end if;
  reset role;

  -- A reader: their own folder, and nobody else's.
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', mine)::text, true);
  set local role authenticated;
  select count(*) into seen from storage.objects where bucket_id = 'avatars';
  if seen <> 1 then raise exception 'a reader sees % avatar files, not their one', seen; end if;

  -- Replacing it, as both upload screens do (an upsert).
  insert into storage.objects (bucket_id, name) values ('avatars', mine || '/profile.jpg')
    on conflict (bucket_id, name collate "C") where archived_at is null do update set updated_at = now();
  begin
    insert into storage.objects (bucket_id, name) values ('avatars', other || '/new.jpg');
    raise exception 'a reader wrote into another folder';
  exception when insufficient_privilege then null;
  end;
  reset role;

  if not exists (
    select 1 from storage.buckets
     where id = 'avatars' and public and file_size_limit = 5242880
       and 'image/jpeg' = any(allowed_mime_types) and not 'image/svg+xml' = any(allowed_mime_types)
  ) then raise exception 'the avatars bucket has no size or type limit'; end if;
end;
$$;

rollback;
select 'avatars: ok' as result;
