"use client";

import { Flag } from "lucide-react";
import { useState } from "react";

import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import ReportForm from "@/components/reports/ReportForm";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { ReportSurface } from "@/lib/reports";

/* =========================================================
   Report a problem (Chi, 2026-11-16: 回報問題)

   A small flag beside a word, a news story or a game's word. It opens a
   sheet showing what the report is about, takes an optional note, and
   sends it to /api/reports; the app's owner reads them on /reports.
   ========================================================= */

type ReportProblemProps = {
  surface: ReportSurface;
  /** Which thing: "ko:도서관", a news card's id, "hangyumi:ja:旅行". */
  itemKey: string;
  /** What the reader was looking at, shown in the sheet and sent with it. */
  quoted: string;
  language?: string | null;
  className?: string;
};

export default function ReportProblem({ surface, itemKey, quoted, language = null, className = "" }: ReportProblemProps) {
  const { t } = useTranslation();
  const copy = t.reports;
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
        className={`hit-44 relative inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2 text-[0.75rem] font-medium text-ink-faint transition-colors hover:text-ink-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${className}`}
        data-report-surface={surface}
      >
        <Flag size={13} strokeWidth={1.8} aria-hidden="true" />
        {copy.button}
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)} title={copy.title} description={copy.description} maxHeight="min(34rem, 88dvh)">
        {/* Mounted with the sheet, so a sent report's thanks is not shown again the next time. */}
        <ReportForm surface={surface} itemKey={itemKey} quoted={quoted} language={language} />
      </BottomSheet>
    </>
  );
}
