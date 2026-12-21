"use client";

import { Ban, Flag } from "lucide-react";
import { useState } from "react";

import StatusMessage from "@/components/foundation/feedback/StatusMessage";
import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import ReportForm from "@/components/reports/ReportForm";
import useTranslation from "@/hooks/i18n/useTranslation";
import { blockPerson, type FriendProfile } from "@/lib/friends";
import { fill } from "@/lib/i18n/format";
import { createClient } from "@/lib/supabase/client";

/* =========================================================
   Report or block a person (Chi, 2026-12-21: 封鎖與檢舉使用者)

   One sheet, opened from a friend's row, a friend request and a
   conversation's menu. Two keys that say what each does before it is
   pressed; blocking asks once more, because it ends a friendship.
   ========================================================= */

type PersonSafetyProps = {
  open: boolean;
  onClose: () => void;
  person: FriendProfile;
  /** After the block is in the database. */
  onBlocked: (person: FriendProfile) => void;
};

export default function PersonSafety({ open, onClose, person, onBlocked }: PersonSafetyProps) {
  const { t } = useTranslation();
  const name = person.displayName ?? person.exchangeId;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.friends.safety.title}
      description={fill(t.friends.safety.description, { name })}
      maxHeight="min(36rem, 88dvh)"
    >
      {/* Mounted with the sheet: each opening starts at the two keys. */}
      <SafetySteps person={person} name={name} onClose={onClose} onBlocked={onBlocked} />
    </BottomSheet>
  );
}

function SafetySteps({ person, name, onClose, onBlocked }: Omit<PersonSafetyProps, "open"> & { name: string }) {
  const { t } = useTranslation();
  const copy = t.friends.safety;
  const [step, setStep] = useState<"choose" | "report" | "block">("choose");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function block() {
    setBusy(true);
    setFailed(false);
    try {
      await blockPerson(createClient(), person.id);
      onBlocked(person);
      onClose();
    } catch (error) {
      console.error("Could not block this person:", error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (step === "report") {
    return <ReportForm surface="person" itemKey={`person:${person.id}`} quoted={`${name} · @${person.exchangeId}`} />;
  }

  if (step === "block") {
    return (
      <div className="space-y-4 pb-1">
        <p className="text-[0.9375rem] leading-7 text-ink-strong">{fill(copy.confirm, { name })}</p>
        {failed ? <StatusMessage tone="danger">{copy.failed}</StatusMessage> : null}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setStep("choose")}
            disabled={busy}
            className="ob-key min-h-[48px] flex-1 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink-strong disabled:opacity-50"
          >
            {copy.cancel}
          </button>
          <button
            type="button"
            onClick={() => void block()}
            disabled={busy}
            className="min-h-[48px] flex-1 rounded-full bg-red-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? copy.blocking : copy.doBlock}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-1">
      <Choice icon={<Flag size={18} strokeWidth={1.8} />} title={copy.report} detail={fill(copy.reportDescription, { name })} onClick={() => setStep("report")} />
      <Choice icon={<Ban size={18} strokeWidth={1.8} />} title={copy.block} detail={fill(copy.blockDescription, { name })} onClick={() => setStep("block")} danger />
    </div>
  );
}

function Choice({ icon, title, detail, onClick, danger = false }: {
  icon: React.ReactNode;
  title: string;
  detail: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded-2xl border border-line bg-white p-4 text-left"
    >
      <span aria-hidden="true" className={`mt-0.5 shrink-0 ${danger ? "text-red-600" : "text-ink-soft"}`}>{icon}</span>
      <span className="min-w-0">
        <span className={`block text-[0.9375rem] font-semibold ${danger ? "text-red-600" : "text-ink-strong"}`}>{title}</span>
        <span className="mt-0.5 block text-[0.8125rem] leading-6 text-ink-soft">{detail}</span>
      </span>
    </button>
  );
}
