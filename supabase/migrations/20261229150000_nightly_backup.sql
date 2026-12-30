-- A copy of everything, every night (Chi, 2026-12-29: 每晚自動加密備份,
-- 存在 Vercel 的私人空間, 保留 14 天, 自動演練還原)
--
-- There was none: the free plan keeps no backups, so a bad migration or a
-- project lost would have taken every reader's words with it. The app's cron
-- route (app/api/cron/backup) reads the database through the two functions
-- here, seals what it read with a key only the owner can open, and puts it in
-- a private store away from this database (lib/backup/).
--
-- Both are the server's alone: security definer, because half the tables are
-- in `private` and the accounts in `auth`, and executable by service_role
-- only, which can already read every reader's rows. Neither writes.
--
--   backup_tables()  every table worth keeping, with its key and the tables
--                    it points at. Read from the catalogue, so a table added
--                    tomorrow is copied tomorrow night without a line here.
--   backup_page()    one table, a page at a time in the order of its key, as
--                    text: a row a line, as the database itself writes it.
--                    Text because a number longer than JavaScript can hold
--                    must come back as it was.
--   backup_structure()  what the tables, rules, functions and jobs are, a
--                    line each: [kind, name, what it says]. A restore compares
--                    it with the database it is about to fill, which is how a
--                    thing made by hand in the dashboard is noticed
--                    (20261229140000_made_by_hand). One value, not rows: of
--                    rows the API hands over a thousand and no more.
--
-- Sessions and one-time codes are left out: after a restore everybody signs
-- in again, with the account they had.

create or replace function public.backup_tables()
returns table (name text, key text[], parents text[])
language sql
stable
security definer
set search_path = ''
as $function$
  with kept as (
    select c.oid, n.nspname || '.' || c.relname as name
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
     where c.relkind = 'r'
       and (
         n.nspname in ('public', 'private')
         or (n.nspname = 'auth' and c.relname in ('users', 'identities'))
         or (n.nspname = 'storage' and c.relname in ('buckets', 'objects'))
       )
  )
  select
    k.name,
    coalesce((
      select array_agg(a.attname::text order by i.at)
        from pg_catalog.pg_index x
        cross join lateral unnest(x.indkey::smallint[]) with ordinality as i(attnum, at)
        join pg_catalog.pg_attribute a on a.attrelid = x.indrelid and a.attnum = i.attnum
       where x.indrelid = k.oid and x.indisprimary
    ), '{}'),
    coalesce((
      select array_agg(distinct p.name)
        from pg_catalog.pg_constraint f
        join kept p on p.oid = f.confrelid
       where f.conrelid = k.oid and f.contype = 'f' and f.confrelid <> k.oid
    ), '{}')
  from kept k
  order by k.name;
$function$;

create or replace function public.backup_page(
  p_table text,
  p_after text default null,
  p_limit integer default 2000
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_key text[];
  v_columns text;
  v_last text;
  v_from text;
  v_page jsonb;
begin
  select t.key into v_key from public.backup_tables() t where t.name = p_table;

  -- Names come from the catalogue, never from the caller.
  if v_key is null then
    raise exception 'Not a table that is copied' using errcode = '22023';
  end if;

  v_from := format('%I.%I', split_part(p_table, '.', 1), split_part(p_table, '.', 2));

  -- No key to read in the order of: the whole table at once.
  if cardinality(v_key) = 0 then
    execute format(
      'select jsonb_build_object(''rows'', count(*), ''lines'', coalesce(string_agg(to_jsonb(t)::text, E''\n''), ''''), ''last'', null) from %s t',
      v_from
    ) into v_page;
    return v_page;
  end if;

  select string_agg(format('t.%I', k), ', ' order by at),
         string_agg(format('%L, t.%I', k, k), ', ' order by at)
    into v_columns, v_last
    from unnest(v_key) with ordinality as u(k, at);

  execute format(
    $query$
      with page as (
        select to_jsonb(t)::text as line,
               jsonb_build_object(%1$s)::text as place,
               row_number() over (order by %2$s) as at
          from %3$s t
         where $1::jsonb is null
            or (%2$s) > (select %2$s from jsonb_populate_record(null::%3$s, $1::jsonb) t)
         order by %2$s
         limit $2
      )
      select jsonb_build_object(
        'rows', count(*),
        'lines', coalesce(string_agg(line, E'\n' order by at), ''),
        'last', case when count(*) = $2 then (array_agg(place order by at desc))[1] end
      )
      from page
    $query$,
    v_last, v_columns, v_from
  )
  into v_page
  using p_after, greatest(1, least(coalesce(p_limit, 2000), 5000));

  return v_page;
end;
$function$;

create or replace function public.backup_structure()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  with spaces as (
    select oid, nspname from pg_catalog.pg_namespace where nspname in ('public', 'private')
  ),
  tables as (
    select c.oid, c.relkind, c.relrowsecurity, s.nspname || '.' || c.relname as name
      from pg_catalog.pg_class c join spaces s on s.oid = c.relnamespace
     where c.relkind in ('r', 'v')
  ),
  lines (kind, name, says) as (
  select 'column', t.name || '.' || a.attname,
         concat_ws(' ', format_type(a.atttypid, a.atttypmod),
           case when a.attnotnull then 'not null' end,
           case a.attidentity when 'a' then 'identity always' when 'd' then 'identity' end,
           'default ' || pg_get_expr(d.adbin, d.adrelid))
    from tables t
    join pg_catalog.pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
    left join pg_catalog.pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
  union all
  select 'row security', t.name, t.relrowsecurity::text from tables t where t.relkind = 'r'
  union all
  select 'constraint', t.name || '.' || c.conname, pg_get_constraintdef(c.oid)
    from tables t join pg_catalog.pg_constraint c on c.conrelid = t.oid and c.contype <> 'n'
  union all
  select 'index', s.nspname || '.' || c.relname, pg_get_indexdef(c.oid)
    from pg_catalog.pg_class c join spaces s on s.oid = c.relnamespace where c.relkind = 'i'
  union all
  select 'policy', n.nspname || '.' || c.relname || '.' || p.polname,
         concat_ws(' ', p.polcmd::text,
           (select string_agg(r.rolname::text, ',' order by r.rolname) from pg_catalog.pg_roles r where r.oid = any (p.polroles)),
           'using ' || pg_get_expr(p.polqual, p.polrelid),
           'check ' || pg_get_expr(p.polwithcheck, p.polrelid))
    from pg_catalog.pg_policy p
    join pg_catalog.pg_class c on c.oid = p.polrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'private', 'storage', 'realtime')
  union all
  select 'trigger', n.nspname || '.' || c.relname || '.' || g.tgname, pg_get_triggerdef(g.oid)
    from pg_catalog.pg_trigger g
    join pg_catalog.pg_class c on c.oid = g.tgrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where not g.tgisinternal and n.nspname in ('public', 'private', 'auth')
  union all
  -- What a function does, whatever is said about it in its comments. One kind
  -- of comment at a time: in one expression with the others, a block comment
  -- would reach to the end of the last one, over the code between them.
  select 'function', s.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
         concat_ws(' ', pg_get_function_result(p.oid),
           case when p.prosecdef then 'definer' end,
           array_to_string(p.proconfig, ','),
           concat_ws(',',
             case when has_function_privilege('anon', p.oid, 'execute') then 'anon' end,
             case when has_function_privilege('authenticated', p.oid, 'execute') then 'authenticated' end,
             case when has_function_privilege('service_role', p.oid, 'execute') then 'service_role' end),
           md5(regexp_replace(regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '/\*.*?\*/', '', 'g'), '\s+', '', 'g')))
    from pg_catalog.pg_proc p join spaces s on s.oid = p.pronamespace
  union all
  select 'grant', t.name || ' ' || r.name,
         concat_ws(',',
           case when has_table_privilege(r.name, t.oid, 'select') then 'select' end,
           case when has_table_privilege(r.name, t.oid, 'insert') then 'insert' end,
           case when has_table_privilege(r.name, t.oid, 'update') then 'update' end,
           case when has_table_privilege(r.name, t.oid, 'delete') then 'delete' end)
    from tables t cross join (values ('anon'), ('authenticated'), ('service_role')) as r(name)
  union all
  select 'live updates', schemaname || '.' || tablename, pubname::text
    from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime'
  union all
  select 'bucket', b.id, concat_ws(' ', case when b.public then 'public' else 'private' end, b.file_size_limit, b.allowed_mime_types::text)
    from storage.buckets b
  union all
  select 'job', j.jobname::text, concat_ws(' ', j.schedule, j.command, case when j.active then 'on' else 'off' end)
    from cron.job j
  )
  select coalesce(jsonb_agg(jsonb_build_array(kind, name, says) order by kind, name), '[]') from lines;
$function$;

revoke all on function public.backup_tables() from public, anon, authenticated;
revoke all on function public.backup_page(text, text, integer) from public, anon, authenticated;
revoke all on function public.backup_structure() from public, anon, authenticated;
grant execute on function public.backup_tables() to service_role;
grant execute on function public.backup_page(text, text, integer) to service_role;
grant execute on function public.backup_structure() to service_role;

comment on function public.backup_page(text, text, integer) is
  'One page of one table for the nightly copy (lib/backup), service role only.';

-- ── Four knocks a night ──────────────────────────────────────────────────
--
-- 18:10 to 19:40 UTC, the small hours in Taiwan and before the night's news.
-- The first makes the copy; the others find it made and stop, or go on where
-- the first was cut off. Same bearer token as the reminders and the news. Its
-- answer is in net._http_response; whether last night was copied at all is
-- looked at by the other scheduler, Vercel's.

create or replace function private.dispatch_backup()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = 'yumi_reminders_cron_secret';

  if v_secret is null or pg_catalog.btrim(v_secret) = '' then
    raise warning
      'yumi_reminders_cron_secret is not in the vault; no backup was requested.';
    return;
  end if;

  perform net.http_get(
    url := 'https://exchange-notes-app.vercel.app/api/cron/backup',
    headers := pg_catalog.jsonb_build_object(
      'Authorization', 'Bearer ' || v_secret
    ),
    timeout_milliseconds := 120000
  );
end;
$$;

revoke all on function private.dispatch_backup() from public, anon, authenticated;

select cron.schedule(
  'nightly-backup',
  '10,40 18,19 * * *',
  $job$select private.dispatch_backup()$job$
);
