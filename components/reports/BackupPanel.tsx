"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import StatusMessage from "@/components/foundation/feedback/StatusMessage";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { BackupState } from "@/lib/backup/state";
import { fill } from "@/lib/i18n/format";
import { INTERFACE_LANGUAGE_CODE } from "@/lib/languages";

/* =========================================================
   The backups, for the owner (Chi, 2026-12-29: 每晚自動加密備份, 你要做的
   兩件事: 開儲存空間, 收好還原金鑰)

   Two things only the owner can do, one after the other: open a private
   store in Vercel, and make the restore key. The key is made here, in this
   browser, shown once, and kept by the owner; what goes to the server is the
   half that closes. Then the nights as they come, and the key tried on the
   newest of them, in this browser too, because a key nobody has tried may
   not be the right one.
   ========================================================= */

const card = "hud-panel rounded-3xl border border-black/[0.06] bg-white p-4";
const quiet =
  "ob-key inline-flex min-h-[44px] items-center justify-center rounded-full border border-line px-5 text-[0.875rem] font-semibold text-ink-strong disabled:opacity-40";
const main = "ob-slab ob-key inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-black px-5 text-[0.9375rem] font-semibold text-white disabled:opacity-40";
const FILE_NAME = "exchange-notes-restore-key.txt";

type Note = { tone: "success" | "danger"; text: string } | null;

export default function BackupPanel() {
  const { t, language } = useTranslation();
  const copy = t.reports.backup;
  const [state, setState] = useState<BackupState | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [renewing, setRenewing] = useState(false);

  const when = new Intl.DateTimeFormat(INTERFACE_LANGUAGE_CODE[language], { dateStyle: "medium", timeStyle: "short" });
  const number = new Intl.NumberFormat(INTERFACE_LANGUAGE_CODE[language]);

  const failed = useCallback(
    (says?: string) => setNote({ tone: "danger", text: says ? fill(copy.storeSays, { reason: says }) : copy.failed }),
    [copy],
  );

  const read = useCallback(
    (signal?: AbortSignal) =>
      fetch("/api/backup", { cache: "no-store", signal })
        .then(async (response) => {
          const body = (await response.json()) as BackupState & { says?: string };
          if (response.ok) setState(body);
          else failed(body.says);
        })
        .catch(() => {
          if (!signal?.aborted) failed();
        }),
    [failed],
  );

  useEffect(() => {
    const controller = new AbortController();
    read(controller.signal);
    return () => controller.abort();
  }, [read]);

  /** Asks the server for one thing, then reads how it all stands. */
  async function ask(body: object, done: string): Promise<boolean> {
    setBusy(true);
    setNote(null);
    try {
      const response = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const said = (await response.json().catch(() => ({}))) as { says?: string; outcome?: string };
      if (!response.ok) {
        if (said.outcome === "unfinished") setNote({ tone: "danger", text: copy.nowMore });
        else failed(said.says);
        return false;
      }
      setNote({ tone: "success", text: done });
      await read();
      return true;
    } catch {
      failed();
      return false;
    } finally {
      setBusy(false);
    }
  }

  const last = state?.nights[0];

  return (
    <>
      {note ? <StatusMessage tone={note.tone}>{note.text}</StatusMessage> : null}

      {state && !state.store ? (
        <Card title={copy.storeTitle}>
          <ol className="mt-3 list-decimal space-y-2 ps-5 text-[0.875rem] leading-6 text-ink-soft">
            {copy.storeSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <button type="button" className={`${main} mt-4`} onClick={() => void read()}>
            {copy.storeAgain}
          </button>
        </Card>
      ) : null}

      {state?.store && (!state.sealed || renewing) ? (
        <MakeKey
          busy={busy}
          another={state.sealed}
          onUse={async (seal) => {
            if (await ask({ seal }, copy.keyDone)) setRenewing(false);
          }}
        />
      ) : null}

      {state?.store && state.sealed ? (
        <>
          <Card title={copy.nightsTitle}>
            <p className="mt-1 text-[0.875rem] leading-6 text-ink-soft">
              {last ? fill(copy.last, { date: when.format(new Date(last.takenAt)) }) : copy.none}
            </p>
            {last ? (
              <ul className="mt-3 divide-y divide-black/[0.06] text-[0.8125rem] text-ink-soft">
                {state.nights.map((night) => (
                  <li key={night.night} className="py-2" data-backup-night={night.night}>
                    <span className="font-semibold tabular-nums text-ink-strong">{when.format(new Date(night.takenAt))}</span>
                    <span className="block tabular-nums">
                      {fill(copy.night, {
                        rows: number.format(night.rows),
                        files: number.format(night.files),
                        size: number.format(Math.max(0.1, Math.round(night.bytes / 104_857.6) / 10)),
                      })}
                    </span>
                    {night.fell ? <span className="block text-red-700">{copy.fell}</span> : null}
                    {night.lost ? <span className="block">{fill(copy.lost, { count: night.lost })}</span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
            <button type="button" className={`${last ? quiet : main} mt-4`} disabled={busy} onClick={() => void ask({ now: true }, copy.nowDone)}>
              {busy ? copy.working : copy.now}
            </button>
          </Card>
          {last ? <TryKey night={last.night} date={when.format(new Date(last.takenAt))} /> : null}
          <button
            type="button"
            className="mx-auto block min-h-[44px] px-4 text-[0.8125rem] text-ink-faint underline underline-offset-4"
            onClick={() => setRenewing((was) => !was)}
          >
            {renewing ? copy.renewStop : copy.renew}
          </button>
        </>
      ) : null}
    </>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={card}>
      <h2 className="text-[0.9375rem] font-semibold text-ink-strong">{title}</h2>
      {children}
    </section>
  );
}

function MakeKey({ busy, another, onUse }: { busy: boolean; another: boolean; onUse: (seal: string) => Promise<void> }) {
  const { t, language } = useTranslation();
  const copy = t.reports.backup;
  const [made, setMade] = useState<{ key: string; seal: string; file: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [kept, setKept] = useState(false);

  /* The file waits on a link of its own: Safari refuses a download started after a wait. */
  const file = made?.file;
  useEffect(() => (file ? () => URL.revokeObjectURL(file) : undefined), [file]);

  async function make() {
    const { generateX25519Identity, identityToRecipient } = await import("age-encryption");
    const key = await generateX25519Identity();
    const date = new Intl.DateTimeFormat(INTERFACE_LANGUAGE_CODE[language], { dateStyle: "long" }).format(new Date());
    // Its other lines are comments, so `age -i` opens a copy with the file as it is.
    const text = fill(copy.fileText, { key, date });
    setMade({ key, seal: await identityToRecipient(key), file: URL.createObjectURL(new Blob([text], { type: "text/plain" })) });
  }

  return (
    <Card title={another ? copy.renew : copy.keyTitle}>
      <p className="mt-2 text-[0.875rem] leading-6 text-ink-soft">{copy.keyBody}</p>
      {another ? <p className="mt-2 text-[0.875rem] leading-6 text-ink-soft">{copy.renewBody}</p> : null}
      {made ? (
        <>
          <p className="mt-4 text-[0.875rem] font-semibold text-ink-strong">{copy.keyShown}</p>
          <code className="mt-2 block select-all break-all rounded-2xl bg-surface p-3 text-[0.8125rem] leading-6 text-ink-strong" data-restore-key="">
            {made.key}
          </code>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a className={quiet} href={made.file} download={FILE_NAME}>
              {copy.keySave}
            </a>
            <button
              type="button"
              className={quiet}
              onClick={() => void navigator.clipboard?.writeText(made.key).then(() => setCopied(true), () => setCopied(false))}
            >
              {copied ? copy.keyCopied : copy.keyCopy}
            </button>
          </div>
          <label className="mt-4 flex min-h-[44px] items-center gap-3 text-[0.875rem] text-ink-strong">
            <input type="checkbox" className="size-5 shrink-0 accent-black" checked={kept} onChange={(event) => setKept(event.target.checked)} />
            {copy.keyKept}
          </label>
          <button type="button" className={`${main} mt-2`} disabled={!kept || busy} onClick={() => void onUse(made.seal)}>
            {copy.keyUse}
          </button>
        </>
      ) : (
        <button type="button" className={`${main} mt-4`} onClick={() => void make()}>
          {copy.keyMake}
        </button>
      )}
    </Card>
  );
}

function TryKey({ night, date }: { night: string; date: string }) {
  const { t, language } = useTranslation();
  const copy = t.reports.backup;
  const [text, setText] = useState("");
  const [trying, setTrying] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const number = new Intl.NumberFormat(INTERFACE_LANGUAGE_CODE[language]);

  /** What opening the copy with this key says. */
  async function tried(): Promise<Note> {
    const [{ findRestoreKey, openWith }, { readCopy }] = await Promise.all([import("@/lib/backup/seal"), import("@/lib/backup/copy")]);
    const key = findRestoreKey(text);
    if (!key) return { tone: "danger", text: copy.tryNoKey };

    const response = await fetch(`/api/backup?night=${night}`, { cache: "no-store" });
    if (!response.ok) return { tone: "danger", text: copy.failed };
    const sealed = new Uint8Array(await response.arrayBuffer());
    const packed = await openWith(key, sealed).catch(() => null);
    if (!packed) return { tone: "danger", text: copy.tryWrong };

    try {
      const plain = new Response(packed as BodyInit).body!.pipeThrough(new DecompressionStream("gzip"));
      const whole = readCopy(await new Response(plain).text());
      return {
        tone: "success",
        text: fill(copy.tryGood, { date, tables: number.format(whole.tables.size), rows: number.format(whole.rows) }),
      };
    } catch {
      return { tone: "danger", text: copy.tryBroken };
    }
  }

  async function tryKey() {
    setTrying(true);
    setNote(null);
    const said = await tried().catch((): Note => ({ tone: "danger", text: copy.failed }));
    setNote(said);
    setTrying(false);
    // The key is not left lying on the screen once it has done its work.
    if (said?.tone === "success") setText("");
  }

  return (
    <Card title={copy.tryTitle}>
      <p className="mt-2 text-[0.875rem] leading-6 text-ink-soft">{copy.tryBody}</p>
      <input
        type="password"
        autoComplete="off"
        spellCheck={false}
        className="mt-3 h-12 w-full rounded-2xl border border-line bg-surface px-4 text-[0.9375rem] text-ink-strong"
        aria-label={copy.tryField}
        placeholder="AGE-SECRET-KEY-1…"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className={`${quiet} cursor-pointer focus-within:outline-2`}>
          <input
            type="file"
            accept=".txt,text/plain"
            className="sr-only"
            onChange={(event) => void event.target.files?.[0]?.text().then(setText)}
          />
          {copy.tryFile}
        </label>
        <button type="button" className={quiet} disabled={trying || !text.trim()} onClick={() => void tryKey()}>
          {trying ? copy.trying : copy.tryKey}
        </button>
      </div>
      {note ? (
        <StatusMessage tone={note.tone} className="mt-3">
          {note.text}
        </StatusMessage>
      ) : null}
    </Card>
  );
}
