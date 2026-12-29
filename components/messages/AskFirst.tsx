"use client";

import useTranslation from "@/hooks/i18n/useTranslation";

/**
 * Where a friend's words go when Yumi reads them, said before the first time
 * (lib/messages/askFirst.ts). The same words over a message and in the Reply
 * Coach: either can be what a reader presses first.
 */
export default function AskFirst({ onAgree, onNotNow }: { onAgree: () => void; onNotNow: () => void }) {
  const copy = useTranslation().t.messages.decode.askFirst;
  const key = "min-h-11 rounded-full border px-4 text-[0.8125rem] font-semibold";

  return (
    <>
      <h3 className="text-[0.9375rem] font-bold leading-snug">{copy.title}</h3>
      <p className="mt-1.5 text-[0.8125rem] leading-[1.6]">{copy.body}</p>
      <p className="mt-1.5 text-[0.8125rem] leading-[1.6]" style={{ color: "var(--msg-ink-soft)" }}>
        {copy.caution}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onAgree}
          className={key}
          style={{ background: "var(--msg-accent)", borderColor: "transparent", color: "var(--msg-accent-ink)" }}
        >
          {copy.agree}
        </button>
        <button
          type="button"
          onClick={onNotNow}
          className={key}
          style={{ borderColor: "var(--msg-line)", color: "var(--msg-ink-soft)" }}
        >
          {copy.notNow}
        </button>
      </div>
    </>
  );
}
