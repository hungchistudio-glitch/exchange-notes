"use client";

import { useCallback, useEffect, useState } from "react";

import BackupPanel from "@/components/reports/BackupPanel";
import CrashList from "@/components/reports/CrashList";
import FunnelView from "@/components/reports/FunnelView";
import StatusMessage from "@/components/foundation/feedback/StatusMessage";
import SegmentedControl from "@/components/foundation/forms/SegmentedControl";
import PageTitle from "@/components/foundation/layout/PageTitle";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { INTERFACE_LANGUAGE_CODE } from "@/lib/languages";
import { matterLines, type OwnerWatch } from "@/lib/owner/matters";
import type { ContentReport } from "@/lib/reports";

/* =========================================================
   The owner's page (Chi, 2026-11-16: 回報問題; 2026-12-21: 匿名漏斗數字,
   當機自動回報; 2026-12-29: 每晚自動加密備份)

   Four things only the owner reads: every open report from a reader, what
   broke on readers' screens, the app's own daily totals, and the nightly
   copies. Above them, whether anything is wrong now, in the words of the
   notice that says so (lib/owner/watch.ts). Only the owner gets here
   (app/(protected)/reports/page.tsx), and each route checks again.
   ========================================================= */

const TABS = ["reports", "crashes", "numbers", "backup"] as const;
type Tab = (typeof TABS)[number];

export default function ReportsReview({ start, watch }: { start?: unknown; watch: OwnerWatch | null }) {
  const { t } = useTranslation();
  const copy = t.reports;
  const [tab, setTab] = useState<Tab>(TABS.find((value) => value === start) ?? "reports");
  const subtitle = {
    reports: copy.reviewSubtitle,
    crashes: copy.crashesSubtitle,
    numbers: copy.numbersSubtitle,
    backup: copy.backupSubtitle,
  }[tab];

  return (
    <main className="mx-auto w-full max-w-xl pb-28">
      <PageTitle title={copy.reviewTitle} subtitle={subtitle} back={{ href: "/profile", label: t.settings.title }} />
      <div className="mt-6 space-y-3 px-4 sm:px-6">
        {watch ? <HowThingsStand {...watch} /> : null}
        <SegmentedControl<Tab>
          fill
          groupLabel={copy.tabs.label}
          value={tab}
          onChange={setTab}
          options={TABS.map((value) => ({
            value,
            content: copy.tabs[value],
            label: copy.tabs[value],
          }))}
        />
        {tab === "reports" ? <ReportList /> : null}
        {tab === "crashes" ? <CrashList /> : null}
        {tab === "numbers" ? <FunnelView /> : null}
        {tab === "backup" ? <BackupPanel /> : null}
      </div>
    </main>
  );
}

function HowThingsStand({ matters, devices }: OwnerWatch) {
  const { t, language } = useTranslation();
  const copy = t.reports.watch;
  const locale = INTERFACE_LANGUAGE_CODE[language];
  const lines = matterLines(matters, t.reports, locale);

  return (
    <StatusMessage tone={lines.length ? "danger" : "info"}>
      {lines.length ? lines.map((line) => <p key={line}>{line}</p>) : <p>{copy.fine}</p>}
      <p className="mt-1 text-[0.8125rem] font-normal">
        {devices ? plural(devices, locale, copy.devicesOne, copy.devicesOther) : fill(copy.noDevice, { settings: t.settings.title })}
      </p>
    </StatusMessage>
  );
}

function ReportList() {
  const { t, language } = useTranslation();
  const copy = t.reports;
  const [reports, setReports] = useState<ContentReport[] | null>(null);
  const [failed, setFailed] = useState(false);

  /* The open reports, read once on arrival and again if closing one fails. */
  const read = useCallback((signal?: AbortSignal) => {
    fetch("/api/reports", { cache: "no-store", signal })
      .then(async (response) => {
        const body = (await response.json()) as { reports?: ContentReport[] };
        if (!response.ok || !body.reports) throw new Error("unavailable");
        setReports(body.reports);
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
    setReports((current) => current?.filter((report) => report.id !== id) ?? null);
    const response = await fetch("/api/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, resolved: true }),
    }).catch(() => null);
    if (!response?.ok) read();
  }

  const when = new Intl.DateTimeFormat(INTERFACE_LANGUAGE_CODE[language], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <>
      {failed ? <StatusMessage tone="danger">{copy.failed}</StatusMessage> : null}
      {reports && reports.length === 0 ? <StatusMessage>{copy.reviewEmpty}</StatusMessage> : null}
      {reports?.map((report) => (
        <article key={report.id} className="hud-panel rounded-3xl border border-black/[0.06] bg-white p-4" data-report-id={report.id}>
          <div className="flex items-baseline justify-between gap-3 text-[0.75rem] text-ink-faint">
            <span className="font-semibold">
              {copy.surfaces[report.surface]}
              {report.language ? ` · ${report.language}` : ""}
            </span>
            <time dateTime={report.createdAt}>{when.format(new Date(report.createdAt))}</time>
          </div>
          <p className="font-cjk mt-2 break-words text-[0.9375rem] font-semibold text-ink-strong" lang={report.language ?? undefined}>
            {report.quoted || report.itemKey}
          </p>
          {report.note ? <p className="font-cjk mt-2 whitespace-pre-wrap break-words text-sm text-ink-soft">{report.note}</p> : null}
          <div className="mt-3 flex items-center justify-between gap-3">
            <code className="truncate text-[0.6875rem] text-ink-faint">
              {report.itemKey}
              {report.page ? ` · ${report.page}` : ""}
            </code>
            <button
              type="button"
              onClick={() => void resolve(report.id)}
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
