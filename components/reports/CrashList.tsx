"use client";

import { useCallback, useEffect, useState } from "react";

import StatusMessage from "@/components/foundation/feedback/StatusMessage";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { INTERFACE_LANGUAGE_CODE } from "@/lib/languages";
import type { ClientCrash } from "@/lib/reports";

/** What broke on readers' screens, one card per distinct crash (Chi, 2026-12-21: 當機自動回報). */
export default function CrashList() {
  const { t, language } = useTranslation();
  const copy = t.reports;
  const [crashes, setCrashes] = useState<ClientCrash[] | null>(null);
  const [failed, setFailed] = useState(false);

  const read = useCallback((signal?: AbortSignal) => {
    fetch("/api/crashes", { cache: "no-store", signal })
      .then(async (response) => {
        const body = (await response.json()) as { crashes?: ClientCrash[] };
        if (!response.ok || !body.crashes) throw new Error("unavailable");
        setCrashes(body.crashes);
      })
      .catch(() => {
        if (!signal?.aborted) setFailed(true);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    read(controller.signal);
    return () => controller.abort();
  }, [read]);

  async function resolve(id: string) {
    setCrashes((current) => current?.filter((crash) => crash.id !== id) ?? null);
    const response = await fetch("/api/crashes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => null);
    if (!response?.ok) read();
  }

  const day = new Intl.DateTimeFormat(INTERFACE_LANGUAGE_CODE[language], { month: "short", day: "numeric" });

  return (
    <>
      {failed ? <StatusMessage tone="danger">{copy.failed}</StatusMessage> : null}
      {crashes && crashes.length === 0 ? <StatusMessage>{copy.crashesEmpty}</StatusMessage> : null}
      {crashes?.map((crash) => (
        <article key={crash.id} className="hud-panel rounded-3xl border border-black/[0.06] bg-white p-4" data-crash-id={crash.id}>
          <div className="flex items-baseline justify-between gap-3 text-[0.75rem] text-ink-faint">
            <span className="font-semibold">{fill(copy.crashTimes, { count: crash.count })}</span>
            <time dateTime={crash.lastSeen}>{day.format(new Date(crash.lastSeen))}</time>
          </div>
          <p className="mt-2 break-words text-[0.9375rem] font-semibold text-ink-strong" lang="en">{crash.message}</p>
          <p className="mt-1 text-[0.8125rem] text-ink-soft">
            {crash.page || "/"} · {crash.browser}
          </p>
          {crash.stack ? (
            <pre className="mt-2 max-h-40 overflow-auto rounded-2xl bg-black/[0.04] p-3 text-[0.6875rem] leading-5 text-ink-soft" lang="en">
              {crash.stack}
            </pre>
          ) : null}
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-[0.75rem] text-ink-faint">
              {fill(copy.crashFirstSeen, { date: day.format(new Date(crash.firstSeen)) })}
              {crash.version ? ` · ${crash.version.slice(0, 7)}` : ""}
            </span>
            <button
              type="button"
              onClick={() => void resolve(crash.id)}
              className="ob-key inline-flex min-h-[36px] shrink-0 items-center rounded-full border border-line px-4 text-[0.8125rem] font-semibold text-ink-strong"
            >
              {copy.resolve}
            </button>
          </div>
        </article>
      ))}
    </>
  );
}
