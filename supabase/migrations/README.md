# Migrations

One rule, and it is the one that has already been broken once: **the
filename's version must equal the version the database recorded.**

`supabase db push` decides what to apply by comparing the leading timestamp
of each file against `supabase_migrations.schema_migrations.version`. A file
whose version is not in that table is, as far as the CLI is concerned,
unapplied — and it will be replayed.

## How the drift happened

Applying through the Supabase MCP's `apply_migration` stamps the table with a
version generated *at apply time*. Committing the SQL afterwards under a
timestamp chosen by hand produces two different versions for one migration.
Five of them drifted that way before this was noticed:

| was committed as | the database recorded |
| --- | --- |
| `20260819120000_daily_news_pool` | `20260819135439` |
| `20260822210000_pronunciation_lab` | `20260823001230` |
| `20260823100000_word_phonetics_cache` | `20260823131423` |
| `20260823120000_text_translations_cache` | `20260823150634` |
| `20260823160000_vocabulary_language_identity` | `20260823222407` |

It happened twice more with the Notes work, found on 2026-08-30 while checking
parity after applying `vocabulary_media`, and fixed the same way:

| was committed as | the database recorded |
| --- | --- |
| `20260829041644_multilingual_social_notes` | `20260829044233` |
| `20260829044312_notes_least_privilege_grants` | `20260829044342` |

And three more, found on 2026-09-04 while checking parity before applying
`ai_quota_local_day` — the same cause each time, an MCP `apply_migration`
stamping its own version:

| was committed as | the database recorded |
| --- | --- |
| `20260831225716_ai_quota_refund` | `20260831232428` |
| `20260902005607_public_profiles_read_only` | `20260902005619` |
| `20260902012506_repair_rows_without_texts` | `20260902012558` |

`ai_quota_local_day` was committed as `20260904165110` and recorded as
`20260904173633`, and has been renamed on the same pass. All four files now
match their rows, and the two sets are exactly equal at 66 each.

And twice more, found on 2026-09-11 while checking parity before applying the
landing-page branch's five migrations:

| was committed as | the database recorded |
| --- | --- |
| `20260910190000_ai_quota_server_only` | `20260910192557` |
| `20260910190100_ai_quota_drop_client_callable` | `20260910193025` |

That pass also turned up the other direction of the same problem — SQL applied
to production that was never committed at all:

| recorded in the database | where the file was |
| --- | --- |
| `20260909130734_schedule_yumi_reminders` | open on PR #116, unmerged |
| `20260909130947_move_pg_net_out_of_public` | open on PR #116, unmerged |

Both are committed now, verbatim from that branch, having been checked
statement-for-statement against
`supabase_migrations.schema_migrations.statements`. **Applying from a branch
and merging it are two separate acts, and production only ever saw the first
one.**

The lesson keeps being the same one: **read the recorded version back
immediately after applying, and rename the file to match before committing.**

The first of those would have failed a replay rather than merely repeating it:
it has nine `create policy` statements and only five `drop policy if exists`
guards, so four of them would have raised `42710` against policies that are
already there.

Nothing was lost — the counts matched, so it was a pure renaming drift — but
`db push` would have tried to replay all five, and four of them would have
failed on `create policy`, which has no `if not exists` form and raises
`42710 duplicate_object` against a policy that is already there. Each
migration runs in its own transaction, so those would have rolled back
cleanly rather than half-applying. The files have been renamed to the
recorded versions and the two sets now match exactly.

And five more the same day, applying this branch's own migrations — recorded
here as it happened rather than discovered later:

| was committed as | the database recorded |
| --- | --- |
| `20260910120000_secure_web_push_endpoints` | `20260911185850` |
| `20260910121000_review_queue_not_null` | `20260911185858` |
| `20260910122000_lock_down_social_graph` | `20260911190150` |
| `20260911114625_message_analysis_language_pair` | `20260911190225` |
| `20260911114734_atomic_review_save` | `20260911190333` |

The two second-half migrations were renumbered on the same pass — to
`20260911192656` and `20260911192708` — because the renames above moved their
first halves past them, and a second half that sorts before its first half is
a replay that cannot work. Applied after the deploy, they drifted in their
turn and were renamed again:

| was committed as | the database recorded |
| --- | --- |
| `20260911192656_lock_down_social_graph_grants` | `20260911192656` |
| `20260911192708_message_analysis_pair_key` | `20260911192708` |

On 2026-10-17 the Station 33 collection and its prices in threes, applied
before the merge (it only adds pieces and re-prices existing ones):

| was committed as | the database recorded |
| --- | --- |
| `20261017120000_yumi_shop_station33` | `20261017204433` |

On 2026-10-18 the five-minute keep-warm knock, applied before the merge (it
only schedules a request to /home and does not depend on any code):

| was committed as | the database recorded |
| --- | --- |
| `20261018180000_keep_app_warm` | `20261018174327` |

On 2026-10-19 Yumi's bilingual hello, applied before the merge (Chi: "套用
migration"). It adds a table, functions and a bucket, and widens
prepare_account_deletion to list hello posters; nothing the live code calls
changes shape:

| was committed as | the database recorded |
| --- | --- |
| `20261019120000_yumi_hello` | `20261019192626` |

On 2026-10-23 Station 33 Collection 04, the 333 expansion's 113 pieces,
applied before the merge (Chi: "那把它做完並上架"). It only inserts price rows
for ids the live code does not sell yet:

| was committed as | the database recorded |
| --- | --- |
| `20261023200000_yumi_shop_collection04` | `20261023220624` |

On 2026-10-24 two were applied from the database advisor's list — the
missing foreign-key indexes, then the 2026-08-31 backup table dropped on its
own — and written to files only after the versions were read back, so
nothing needed renaming: `20261024205753_index_unindexed_foreign_keys` and
`20261024205803_drop_vocabulary_examples_backup_20260831`. Applying first and
naming the file second is the order that cannot drift.

`20261024215615_yumi_save_word_three_cookies` (2026-10-24, three cookies a
saved word) was named the same way, from the version read back.

On 2026-10-25 Hangyumi's bank, rounds, awards and the ledger's `game` kind,
applied before the merge (everything is new; the widened ledger checks only
let one more kind in). Tested first inside a transaction that rolled back:

| was committed as | the database recorded |
| --- | --- |
| `20261025120000_hangyumi` | `20261025201516` |

`20261025202916_hangyumi_canonical_by_trigger`, a few minutes later, was named
from the version read back.
So was `20261025222501_hangyumi_hint_follows_display_language`, the next day's
change to the clue's language.

On 2026-10-26 Yumi Wordvault's streak chests and the 33 Mythic Vault
pieces, applied before the merge (Chi: "我授權你用 Supabase 套用"). Every
column and table is new, the 33 rows are unbuyable, and the four-argument
start the live pages call still plays Hangyumi:

| was committed as | the database recorded |
| --- | --- |
| `20261026200000_wordvault_chests_and_mythic_pieces` | `20261026184719` |

On 2026-10-26 a Wordvault chest paying the word's whole worth, applied
before the merge (Chi: "我授權你用 Supabase 套用"). It replaces
`private.hangyumi_guess` with the same arguments and the same answer:

| was committed as | the database recorded |
| --- | --- |
| `20261027000000_wordvault_chest_full_worth` | `20261026232328` |

On 2026-10-27 a word in play going on on any device, applied before the
merge (Chi: "我授權你用 Supabase 套用"). It replaces the five-argument
`private.hangyumi_start` with the same arguments and the same answer:

| was committed as | the database recorded |
| --- | --- |
| `20261027010000_hangyumi_resume_word_in_play` | `20261027000724` |

On 2026-11-11 Yumi Starweaver's voyages and relics, applied before the merge
(Chi: "套用並上線"). It adds `yumi_shop_items.reward_pool`, points
Wordvault's premium chest at `mythic_vault` by name, and adds three tables
and 17 unbuyable rows; the four-argument start the live pages call still plays
Hangyumi. It was first run on production inside a transaction that ended
with a deliberate `raise exception` (migration plus `supabase/tests/starweaver.sql`).
Afterwards, `md5(prosrc)` of the four functions and both constraints
matched a local database built from this file:

| was committed as | the database recorded |
| --- | --- |
| `20261110200000_starweaver` | `20261111124129` |

On 2026-11-11 Hangyumi's Nightscale pieces, applied just before the merge
(Chi: "套用並上線"), because the live pages play Hangyumi and a third win
would otherwise put a piece in a wardrobe the live pages do not show. It
adds the 'nightscale' pool, three tables and 24 unbuyable rows, and
replaces `hangyumi_round_state` and `hangyumi_guess` with the same
arguments and the same answer plus `nightscale`. It was first run on
production inside a transaction that ended with a deliberate `raise
exception` (migration plus `supabase/tests/nightscale.sql`), and afterwards
`md5(prosrc)` of the three functions and the pool's constraint matched a
local database built from this file:

| was committed as | the database recorded |
| --- | --- |
| `20261111200000_hangyumi_nightscale` | `20261111185814` |

On 2026-11-12 the games hub's progress row, applied before the merge (Chi:
"套用到資料庫"). It only adds `games_progress`, which reads; the live hub
does not call it, and the new one hides its row until it answers. It was
first run on production inside a transaction that ended with a deliberate
`raise exception` (migration plus `supabase/tests/games_progress.sql`), and
afterwards `md5(prosrc)` of both functions matched a local database built
from this file:

| was committed as | the database recorded |
| --- | --- |
| `20261111225945_games_progress` | `20261111235459` |

On 2026-11-12 Yumi Pocket Lookup's share-extension keys, applied before the
merge (Chi: "Apply the table"). It only adds `pocket_keys`, a server-only
table (RLS on, no policies, no client grants) that nothing live reads yet.
Afterwards the grants, RLS and the security advisors were read back: only
`service_role` holds privileges, and the advisors add only the expected INFO.

| was committed as | the database recorded |
| --- | --- |
| `20261112230000_pocket_keys` | `20261112223629` |

On 2026-12-07 the Living Specimens, the additive half, applied just before
the merge (Chi: 做完後再全部一起合併上線). The live client never reads
`yumi_shop_items` (only the purchase function checks a price there), so the
sixteen new rows are invisible to it; `private.hangyumi_guess` is replaced
with the same arguments and the same answer, its medium chest no longer
drawing an `lv-` skin. Production's function matched the Nightscale file
before (md5 `21f6a913dd908668165b9eb7ece1a5c3`), and afterwards matched
this file's body (`28cf88adcd7a4ea5a5c4639719779d30`). The restrictive half
(the 72 old skins off sale) waited for the deploy.

| was committed as | the database recorded |
| --- | --- |
| `20261207000000_yumi_shop_living_skins` | `20261208001524` |

Its restrictive half, `20261208002603_yumi_shop_retire_old_skins`, was
applied once the deploy of PR #347 was READY, and the file was named from
the version read back. It takes the 72 old skins off sale; afterwards 16
skins were on sale, all living, and 277 pieces in all, as the client's
catalogue holds. Owners still wear theirs: `private.wear_yumi_outfit` never
reads `available`.

**Twenty-five renames across eighteen occasions now. `apply_migration` always stamps its
own version; the filename it was given is never what lands.** Read the
version back and rename before committing, every time.

## Rebuilding from empty

`supabase start` against an empty database applies every file in this
directory in filename order. Until 2026-09-11 it stopped on the third one:
`20260713173000_add_shared_article` alters `public.messages`, and nothing
before it creates that table. Production had it — it was made in the
dashboard — so nothing noticed for two months.

Two files close that gap. They create what the chain had always assumed:

| | |
| --- | --- |
| `20260711000000_baseline_tables_created_outside_the_chain` | `vocabulary_items` and `notes`, which no migration ever created; the messaging tables, which `20260803022302` creates three weeks after the files that alter them; and `is_conversation_member()` |
| `20260816030300_baseline_policies_created_outside_the_chain` | the sixteen RLS policies `20260816030329` rewrites but nothing creates |

Both are entirely `if not exists` / `drop policy if exists`, so they are
no-ops against production and against any database built from the chain
since.

Verified by replaying all 79 files into an empty local database and comparing
the result to production column by column, at a moment when five of them had
not yet been applied there. Every difference was one of those five, plus
`ai_lessons` (created by `20260717100000_ai_coach` and since dropped from
production outside the chain) and `vocabulary_examples_backup_20260831` (made
by hand). All five have since been applied.

`tests/migrationChain.test.ts` holds the invariant statically, so the next
migration written against something no earlier one creates fails in CI rather
than two months later.

## Checking

```sql
select version, name from supabase_migrations.schema_migrations order by version;
```

against `ls supabase/migrations`. Every row should have a file, always.

Every file should have a row too, with one standing exception: the two
baselines above (`20260711000000` and `20260816030300`) are not recorded in
production and should not be. They are `if not exists` no-ops against a
database that already has those tables and policies, and their filenames have
to stay early or the chain stops replaying from empty. If `supabase db push`
ever runs against production it will apply them — harmlessly, since there is
nothing for them to create — and record them under those same early versions,
because the CLI uses the filename. It is `apply_migration`, not `db push`,
that invents a version.

## Writing one

Prefer statements that can be run twice, because a migration that has to be
re-run — a fresh environment, a recovered database, a version mismatch like
the one above — should not need a human to unpick it first:

- `create table if not exists`, `create index if not exists`,
  `alter table … add column if not exists`
- `drop constraint if exists` immediately before `add constraint`
- `drop policy if exists` immediately before `create policy` — there is no
  `create policy if not exists`
- `create or replace function`
- guard backfills with a `where` that stops matching once they have run, and
  give data inserts an `on conflict … do nothing`

Destructive statements — `drop table`, `drop column`, `truncate` — belong in
their own migration, after the code that stopped reading the thing has been
live for a while.

`20261120215045_content_reports` (2026-11-20, readers' reports; Chi:
回報問題) was applied before the merge, because it only adds a table the live
code does not read, and the file was named from the version read back. The
table is server-only: RLS is on with no policies, and anon and authenticated
hold no privileges, which was checked with `has_table_privilege` right after.


`20261122163138_find_profile_by_exchange_id` (2026-11-22; Chi: 收緊公開資料)
was applied before the merge, because it only adds a function, and the file
was named from the version read back. Its second half, which restricts
`public_profiles` to the reader's own people, waited for the deploy that
switched `findProfileByExchangeId` to the function (PR #271, production
READY), and was then applied the same day:

| was committed as | the database recorded |
| --- | --- |
| `20261122200000_public_profiles_own_people` | `20261122172638` |

Before anything was applied, the
second half was run against production inside a transaction that was rolled
back, as each of the 18 readers in turn: every one saw exactly themself,
their friends, request parties, conversation partners and note-share
partners (none missing, none extra), and every one still found a stranger by
exact Exchange ID. The same check, run again against the live view once
it was applied, gave the same result; anon cannot read the view and
authenticated cannot write to it.

`20261227120000_avatars_not_listed` (2026-12-27; Chi: 照推薦做, the avatars'
permissions named in the question) was applied before the merge, because the
live code uploads to the reader's own folder and reads by address, which it
leaves alone. It was run through `supabase db query` in one transaction with
its own row in `schema_migrations`, so the recorded version is the
filename's. First it was run with `supabase/tests/avatars.sql` in a
transaction that rolled back; afterwards the test passed again, a signed-out
listing of the bucket gave nothing (it had given the folders), and the four
pictures in it still opened by address.

Three of 2026-12-28 (Chi: 照推薦做, the production database's reward rules
named in the question) go in before the merge, one after another:

- `20261228120000_first_egg_for_everyone`: everyone's first egg is a gift. The
  page before it shows such an egg like any other that waits.
- `20261228130000_review_pays`: a word answered pays, and feeds the little
  ones. The answer only has two more fields, which the page before leaves
  alone.
- `20261228140000_games_deal_own_words`: the games deal the reader's own words
  first, and a word played is a word reviewed. Only a page that asks for them
  is dealt them; it uses what the one before it adds.

Their functions were written from production's own (`md5(prosrc)` of each is in
the file's header), and each file was first run on production with its test
(`supabase/tests/first_egg.sql`, `review_pays.sql`, `games_own_words.sql`) in a
transaction that rolled back. They are applied the way `avatars_not_listed` was:
`supabase db query`, one transaction, their own row in `schema_migrations`.

Nine of 2026-12-29 (Chi: 照推薦做; for the launch, 2026-12-30: 確認無誤後，做正式版及合併上線)
go in before the merge, in the order of their names. The page before them goes
on as it was:

- `20261229120000_late_reviews`: an answer given with no signal, sent when there
  is one. The two functions it widens still answer to the arguments they had.
- `20261229130000_message_meaning`: one column, null on every row there is.
- `20261229140000_made_by_hand`: what production had and this directory did not.
  There it changes nothing.
- `20261229150000_nightly_backup`: three functions only the server may call, and
  the job that knocks at the route the merge brings.
- `20261229160000_where_visits_come_from` and
  `20261229180000_messages_in_one_answer`: **the new pages need them there**, the
  owner's numbers the first and Messages the second.
- `20261229170000_owner_watch`: a table of the server's own.
- `20261229190000_clues_that_give_nothing_away` and
  `20261229200000_last_answer_known`: rows only. The second comes after
  `late_reviews`, or an answer given in between would be missing.

First all nine were run on production in one transaction that rolled back, and
what `public.backup_structure()` said of it there was compared with a database
made from this directory: not a line apart. That is the comparison to make from
now on. They are applied as those three were.
