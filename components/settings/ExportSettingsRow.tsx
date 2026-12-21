"use client";

import { Download } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";

import SettingsRow from "@/components/foundation/rows/SettingsRow";
import useTranslation from "@/hooks/i18n/useTranslation";

const ExportSheet = dynamic(() => import("@/components/settings/ExportSheet"), { ssr: false });

/** Settings › Export my words and notes (Chi, 2026-12-21: 匯出我的單字). */
export default function ExportSettingsRow() {
  const { t } = useTranslation();
  const copy = t.settings.exportWords;
  const [open, setOpen] = useState(false);
  const [built, setBuilt] = useState(false);

  return (
    <>
      <SettingsRow
        title={copy.rowTitle}
        description={copy.rowDescription}
        icon={<Download size={16} strokeWidth={1.8} />}
        onClick={() => { setBuilt(true); setOpen(true); }}
      />
      {built ? <ExportSheet open={open} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
