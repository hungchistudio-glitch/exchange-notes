-- Blocking and reporting people (Chi, 2026-12-21: 封鎖與檢舉使用者).
--
-- Ending a friendship already stops messages: "Members can send messages"
-- requires one, and so does sharing a note. What was missing is that the
-- other person could simply ask again. A block ends the friendship and keeps
-- it ended until the person who blocked lifts it.
--
-- The blocked person is told nothing. They find no such Exchange ID and can
-- send no request, which is also what they would see had the account gone.
--
-- Additive: the live code calls none of this, and the two functions it does
-- call answer as before for everyone who is not blocked.

create table public.person_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

comment on table public.person_blocks is
  'Who has blocked whom. Readable only by the one who blocked; written only through public.block_person and public.unblock_person.';

create index person_blocks_blocked on public.person_blocks (blocked_id);

alter table public.person_blocks enable row level security;
revoke all on public.person_blocks from anon, authenticated;
grant select on public.person_blocks to authenticated;
create policy "Readers see their own blocks" on public.person_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));

create or replace function public.block_person(p_person_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_person_id is null or p_person_id = v_actor
     or not exists (select 1 from public.profiles where id = p_person_id) then
    return false;
  end if;

  -- The same lock a request, an answer and a removal take for this pair, so
  -- none of them can slip a friendship in behind the block.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'social-pair:' || least(v_actor::text, p_person_id::text) || ':' || greatest(v_actor::text, p_person_id::text), 0));

  insert into public.person_blocks (blocker_id, blocked_id)
  values (v_actor, p_person_id)
  on conflict do nothing;

  -- The friendship, and the notes shared either way.
  perform public.remove_friend(p_person_id);

  delete from public.friend_requests
  where (sender_id = v_actor and receiver_id = p_person_id)
     or (sender_id = p_person_id and receiver_id = v_actor);

  return true;
end;
$function$;

-- Lifting a block does not bring the friendship back; either may ask again.
create or replace function public.unblock_person(p_person_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_removed integer := 0;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  delete from public.person_blocks where blocker_id = v_actor and blocked_id = p_person_id;
  get diagnostics v_removed = row_count;
  return v_removed > 0;
end;
$function$;

-- The reader's own list. A function because public_profiles stops showing
-- someone once no request, friendship or conversation connects the two.
create or replace function public.list_blocked_people()
returns table (
  id uuid,
  display_name text,
  exchange_id text,
  avatar_url text,
  native_language text,
  learning_language text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.exchange_id, p.avatar_url, p.native_language, p.learning_language
    from public.person_blocks b
    join public.profiles p on p.id = b.blocked_id
   where b.blocker_id = (select auth.uid())
   order by b.created_at desc;
$$;

-- As in 20261122163138, less anyone who has blocked the reader.
create or replace function public.find_profile_by_exchange_id(p_exchange_id text)
returns table (
  id uuid,
  display_name text,
  exchange_id text,
  avatar_url text,
  native_language text,
  learning_language text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.exchange_id, p.avatar_url, p.native_language, p.learning_language
  from public.profiles p
  where (select auth.uid()) is not null
    and p.exchange_id = pg_catalog.lower(pg_catalog.ltrim(pg_catalog.btrim(coalesce(p_exchange_id, '')), '@'))
    and not exists (
      select 1 from public.person_blocks b
      where b.blocker_id = p.id and b.blocked_id = (select auth.uid())
    )
  limit 1;
$$;

-- As in 20260911190150, with the two block checks after the lock.
create or replace function public.send_friend_request(p_receiver_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_receiver_id is null then
    raise exception 'A receiver is required' using errcode = '22023';
  end if;

  if p_receiver_id = v_actor then
    return 'self';
  end if;

  if not exists (select 1 from public.profiles where id = p_receiver_id) then
    raise exception 'Profile not found' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'social-pair:'
        || least(v_actor::text, p_receiver_id::text)
        || ':'
        || greatest(v_actor::text, p_receiver_id::text),
      0
    )
  );

  -- Blocked by them: the same answer as an account that does not exist.
  if exists (
    select 1 from public.person_blocks where blocker_id = p_receiver_id and blocked_id = v_actor
  ) then
    raise exception 'Profile not found' using errcode = '22023';
  end if;

  -- Blocked by the reader, who has to lift it first.
  if exists (
    select 1 from public.person_blocks where blocker_id = v_actor and blocked_id = p_receiver_id
  ) then
    return 'blocked';
  end if;

  if exists (
    select 1
    from public.friendships
    where (
      user_one_id = v_actor and user_two_id = p_receiver_id
    ) or (
      user_one_id = p_receiver_id and user_two_id = v_actor
    )
  ) then
    return 'already-friends';
  end if;

  if exists (
    select 1
    from public.friend_requests
    where status = 'pending'
      and (
        (sender_id = v_actor and receiver_id = p_receiver_id)
        or (sender_id = p_receiver_id and receiver_id = v_actor)
      )
  ) then
    return 'already-pending';
  end if;

  delete from public.friend_requests
  where status <> 'pending'
    and (
      (sender_id = v_actor and receiver_id = p_receiver_id)
      or (sender_id = p_receiver_id and receiver_id = v_actor)
    );

  insert into public.friend_requests (sender_id, receiver_id, status)
  values (v_actor, p_receiver_id, 'pending');

  return 'sent';
end;
$function$;

revoke all on function public.block_person(uuid) from public, anon, authenticated;
revoke all on function public.unblock_person(uuid) from public, anon, authenticated;
revoke all on function public.list_blocked_people() from public, anon, authenticated;
grant execute on function public.block_person(uuid) to authenticated;
grant execute on function public.unblock_person(uuid) to authenticated;
grant execute on function public.list_blocked_people() to authenticated;

-- A report can be about a person now ("person": their account id and the
-- name they go by). Widening only.
alter table public.content_reports drop constraint content_reports_surface_check;
alter table public.content_reports
  add constraint content_reports_surface_check
  check (surface in ('word', 'news', 'game', 'lab', 'device', 'person'));
