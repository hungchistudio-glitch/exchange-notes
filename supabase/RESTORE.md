# Putting a backup back

Every night the app copies its database and readers' files, sealed, into a
private Vercel Blob store, and keeps fourteen days of them (Chi, 2026-12-29;
`lib/backup/`, `app/api/cron/backup`). This is how a copy becomes an app again.
It takes an hour or so, most of it waiting.

What it needs, all of it the owner's:

- the **restore key** (`AGE-SECRET-KEY-1…`), made on `/reports` › Backups and
  kept by the owner alone. Without it nothing here works, and nobody can help;
- the Vercel account the store is in, and a Supabase account.

## Which trouble is it?

- **The project is gone, or its data is ruined.** Follow the steps below. They
  fill a **new** project. The tool refuses one with accounts in it, so nothing
  can be put on top of what is still there.
- **Only something is missing** (a few rows, one reader's words). Do not restore
  over the live app. Open the copy (last section), find the rows, and put those
  back by hand.

Either way the good copies are safe for a while: a night with less than half of
the rows of the night before says so, and copies are then kept 28 days.

## 1. A new project

In Supabase, make a project in the same region (Canada, Central). From its
**Connect** window take the *Session pooler* connection string, and from its API
settings the address, the publishable key and the service role key.

## 2. The store's token

In Vercel: Storage › the store › Projects › connect it again with **a read-write
token** ticked, then

```bash
npx vercel env pull .env.vercel --environment=production
```

`BLOB_READ_WRITE_TOKEN` is in that file. (Or download `nights/`, `files/` and
`forgotten/` from the store by hand into one folder, and use `RESTORE_FROM`.)
Delete the file and untick the token afterwards.

## 3. Write `.env.restore`

Git ignores it. Delete it, too, when you are done.

```
RESTORE_DATABASE_URL=postgres://postgres.<ref>:<password, percent-encoded>@<pooler host>:5432/postgres
RESTORE_SUPABASE_URL=https://<ref>.supabase.co
RESTORE_SERVICE_ROLE_KEY=
RESTORE_KEY_FILE=/path/to/exchange-notes-restore-key.txt
BLOB_READ_WRITE_TOKEN=
```

## 4. The structure, then the rows and files

The copy says which commit was live when it was made. Its migrations are the
ones its rows fit, so make the database from those:

```bash
node --env-file=.env.restore scripts/restore-backup.mjs    # says the commit; writes nothing
git checkout <that commit>
npx supabase db push --db-url "<RESTORE_DATABASE_URL>"
node --env-file=.env.restore scripts/restore-backup.mjs    # again: "made as the one copied was"
node --env-file=.env.restore scripts/restore-backup.mjs --apply
```

The first run stops at the database, which has nothing in it yet; the commit is
printed before that. If the network fails while files go up, the rows are in:
run it again with `--files`. An account deleted after the copy was made is
deleted again on the way.

Then go back to `main` and push whatever migrations came after that commit.

## 5. What no copy holds

- **The scheduler's password.** The nightly jobs read it from the vault:

  ```sql
  select vault.create_secret('<CRON_SECRET, as in Vercel>', 'yumi_reminders_cron_secret');
  ```

- **Sign-in.** Authentication › Providers › Google: on, with the client ID in
  `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and its secret. Authentication › URL
  Configuration: the app's address, and `/auth/callback` on it. In Google Cloud,
  the OAuth client's redirect addresses: add
  `https://<ref>.supabase.co/auth/v1/callback`.
- **The app's settings.** In Vercel, `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are the
  new project's. Redeploy.

## 6. Look

Sign in. Everybody has to, once: sessions are not copied. See that the words, a
picture, a conversation and Yumi's outfit are there, keep a word, and on
`/reports` › Backups make a copy now, so that tonight's is not the first.

## Opening a copy without the app

It is plain text, packed and sealed in formats any computer has tools for
([age](https://age-encryption.org) and gzip). `lib/backup/copy.ts` says what the
lines mean.

```bash
age -d -i exchange-notes-restore-key.txt copy.age | gunzip > copy.txt
```

Do it on a computer you trust, and delete `copy.txt`: it is every reader's words.

## How we know this works

`tests/backupRehearsal.test.ts` does it on every change: it makes the database
from `supabase/migrations`, fills it with made-up readers, copies, opens and
restores it with the code above, and holds the two databases to be the same line
for line. A migration that breaks the restore fails there. What the test cannot
see is the owner's key: `/reports` › Backups › *Try your key* opens the newest
copy with it, in the browser. Do that once after making it, and now and then.
