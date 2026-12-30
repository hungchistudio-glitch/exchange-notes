-- The messages list in one answer (Chi, 2026-12-29: 照推薦做; the audit found
-- it asking twelve times, one after the other, before it showed anything).
--
-- The phone put the list together itself: friendships, then those friends'
-- profiles, then the reader's conversations, then who else is in them, then
-- the newest five hundred messages, then everything unread. Each question
-- waited for the one before. The database knows all of it at once.
--
-- Both functions are the reader's own (security invoker): what they may read
-- is still each table's policies and public_profiles, and nothing here widens
-- it.
--
-- Two small things come out better than they were put together:
--   - a message the reader took off their own screen (hidden_messages) is not
--     read out in the list any more;
--   - unread messages are counted by the database, so more than the thousand
--     the API hands over are counted too.
--
-- Additive: the code that is live before this deploys does not use it. It
-- goes in before the merge, or the messages list fails until it does.

-- One row for each person: a friend, written to or not, and someone who is no
-- longer a friend while there is a history to read (2026-10-24). Archived,
-- only what was archived.
create or replace function public.list_conversations(p_archived boolean default false)
returns table (
  id uuid,
  display_name text,
  exchange_id text,
  avatar_url text,
  native_language text,
  learning_language text,
  is_friend boolean,
  conversation_id uuid,
  last_read_at timestamptz,
  muted_at timestamptz,
  last_message jsonb,
  unread_count bigint,
  word_cards bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with friends as (
    select case when f.user_one_id = (select auth.uid()) then f.user_two_id else f.user_one_id end as person,
           min(f.created_at) as since
      from public.friendships f
     where f.user_one_id = (select auth.uid()) or f.user_two_id = (select auth.uid())
     group by 1
  ),
  -- A person has one conversation; if there were ever two, the one last written in.
  talks as (
    select distinct on (other.user_id)
           other.user_id as person, mine.conversation_id, mine.last_read_at, mine.muted_at, newest.said, newest.at
      from public.conversation_members mine
      join public.conversation_members other
        on other.conversation_id = mine.conversation_id and other.user_id <> mine.user_id
      left join lateral (
        select m.created_at as at,
               jsonb_build_object(
                 'body', m.body, 'created_at', m.created_at,
                 'sender_id', m.sender_id, 'attachment_type', m.attachment_type) as said
          from public.messages m
         where m.conversation_id = mine.conversation_id
           and not exists (
             select 1 from public.hidden_messages h
              where h.message_id = m.id and h.user_id = mine.user_id)
         order by m.created_at desc, m.id desc
         limit 1
      ) newest on true
     where mine.user_id = (select auth.uid())
       and (mine.hidden_at is not null) = p_archived
     order by other.user_id, newest.at desc nulls last, mine.conversation_id
  )
  select p.id, p.display_name, p.exchange_id, p.avatar_url, p.native_language, p.learning_language,
         friends.person is not null,
         talks.conversation_id, talks.last_read_at, talks.muted_at, talks.said,
         (select count(*)
            from public.messages m
           where m.conversation_id = talks.conversation_id
             and m.sender_id <> (select auth.uid())
             and m.created_at > coalesce(talks.last_read_at, '-infinity')),
         -- WORD_CARD_MARKER in lib/messages/wordCard.ts; tests/messagesHome.test.ts holds the two to each other.
         (select count(*)
            from public.messages m
           where m.conversation_id = talks.conversation_id
             and starts_with(m.body, '⟧EXCHANGE_NOTES_WORD⟨'))
    from talks
    full join friends on friends.person = talks.person
    join public.public_profiles p on p.id = coalesce(talks.person, friends.person)
   where case
           when friends.person is null then talks.at is not null
           else talks.person is not null or not p_archived
         end
   -- Written in last, first; then friends never written to, the oldest friend first.
   order by talks.at desc nulls last, friends.since, p.id;
$$;

-- What /messages opens with, as one moment of the database has it: the list,
-- who is asking to be a friend, and how many conversations are put away.
create or replace function public.messages_home()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'conversations', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.ordinality)
        from public.list_conversations(false) with ordinality c
    ), '[]'),
    'requests', coalesce((
      select jsonb_agg(
               jsonb_build_object('id', r.id, 'created_at', r.created_at, 'sender', to_jsonb(p))
               order by r.created_at desc, r.id)
        from public.friend_requests r
        join public.public_profiles p on p.id = r.sender_id
       where r.receiver_id = (select auth.uid()) and r.status = 'pending'
    ), '[]'),
    'archived', (
      select count(*) from public.conversation_members m
       where m.user_id = (select auth.uid()) and m.hidden_at is not null)
  );
$$;

revoke all on function public.list_conversations(boolean) from public, anon;
revoke all on function public.messages_home() from public, anon;
grant execute on function public.list_conversations(boolean) to authenticated;
grant execute on function public.messages_home() to authenticated;

comment on function public.list_conversations(boolean) is
  'The signed-in reader''s conversations, or the archived ones, with who they are with, the newest message, unread and shared words (lib/friends.ts).';
comment on function public.messages_home() is
  'Everything /messages opens with, in one answer: conversations, incoming friend requests and how many are archived (lib/friends.ts).';
