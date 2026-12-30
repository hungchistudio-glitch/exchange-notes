"use client";

import { useEffect, useState } from "react";

import StatusMessage from "@/components/foundation/feedback/StatusMessage";
import SegmentedControl from "@/components/foundation/forms/SegmentedControl";
import useTranslation from "@/hooks/i18n/useTranslation";
import { FUNNEL_EVENTS, type FunnelNumbers } from "@/lib/analytics/funnel";
import { SOURCE_NAMES } from "@/lib/analytics/source";
import { fill } from "@/lib/i18n/format";
import { INTERFACE_LANGUAGE_CODE, isLanguageCode } from "@/lib/languages";

type Period = "7" | "30" | "90";

/** Where newcomers stop, as totals (Chi, 2026-12-21: 匿名漏斗數字; lib/analytics/funnel.ts). */
export default function FunnelView() {
  const { t, language } = useTranslation();
  const copy = t.reports;
  const [period, setPeriod] = useState<Period>("30");
  const [numbers, setNumbers] = useState<FunnelNumbers | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/counts?days=${period}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("unavailable");
        setNumbers((await response.json()) as FunnelNumbers);
        setFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [period]);

  const names = new Intl.DisplayNames([INTERFACE_LANGUAGE_CODE[language]], { type: "language" });
  const accounts = numbers?.accounts;

  return (
    <>
      <SegmentedControl<Period>
        fill
        groupLabel={copy.tabs.numbers}
        value={period}
        onChange={setPeriod}
        options={(["7", "30", "90"] as const).map((value) => {
          const label = fill(copy.numbersDays, { count: value });
          return { value, content: label, label };
        })}
      />
      {failed ? <StatusMessage tone="danger">{copy.failed}</StatusMessage> : null}
      {numbers && accounts ? (
        <>
          <Steps
            title={copy.numbersBefore}
            rows={FUNNEL_EVENTS.map((event) => ({ label: copy.steps[event], count: numbers.steps[event] }))}
          />
          <p className="px-1 text-[0.8125rem] leading-6 text-ink-soft">{copy.numbersNote}</p>
          {numbers.sources.length > 0 ? (
            <>
              <Steps
                title={copy.numbersSources}
                rows={numbers.sources.map(({ source, visits, signIns }) => ({
                  label: { ...SOURCE_NAMES, ...copy.sources }[source as keyof typeof copy.sources] ?? source,
                  count: visits,
                  shown: fill(copy.numbersSource, { visits, signIns }),
                }))}
              />
              <p className="px-1 text-[0.8125rem] leading-6 text-ink-soft">{copy.numbersSourcesNote}</p>
            </>
          ) : null}
          <Steps
            title={copy.numbersAfter}
            rows={[
              { label: copy.accounts.created, count: accounts.created },
              { label: copy.accounts.onboarded, count: accounts.onboarded },
              { label: copy.accounts.keptWord, count: accounts.keptWord },
              { label: copy.accounts.cameBack, count: accounts.cameBack },
              {
                label: copy.accounts.stayedWeek,
                count: accounts.stayedWeek,
                /* Out of those who have had a week to stay. */
                shown: fill(copy.numbersOutOf, { count: accounts.stayedWeek, total: accounts.oldEnoughForWeek }),
              },
            ]}
          />
          {numbers.languages.length > 0 ? (
            <Steps
              title={copy.numbersLanguages}
              rows={numbers.languages.map((row) => ({
                label: isLanguageCode(row.language) ? names.of(row.language) ?? row.language : row.language,
                count: row.count,
              }))}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

function Steps({ title, rows }: { title: string; rows: Array<{ label: string; count: number; shown?: string }> }) {
  const most = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className="hud-panel rounded-3xl border border-black/[0.06] bg-white p-4">
      <h2 className="text-[0.9375rem] font-semibold text-ink-strong">{title}</h2>
      <dl className="mt-3 space-y-3">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex items-baseline justify-between gap-3 text-[0.875rem]">
              <dt className="min-w-0 text-ink-soft">{row.label}</dt>
              <dd className="shrink-0 font-semibold tabular-nums text-ink-strong">{row.shown ?? row.count}</dd>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[0.06]" aria-hidden="true">
              <div className="h-full rounded-full bg-black" style={{ width: `${(row.count / most) * 100}%` }} />
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
