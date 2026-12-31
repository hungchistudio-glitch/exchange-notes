"use client";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";

import useMoment from "./useMoment";
import YumiNote from "./YumiNote";

const STAYS_MS = 10_000;

/**
 * The word a friend's Yumi brought, taken before there was an account, is in
 * the library now (foundation/TrialWordCarry.tsx). Said once: the page it was
 * taken on is behind them, and nothing on Home would show that it came along.
 */
export default function GiftWordNote({ from, word, onOver }: { from: string; word: string; onOver: () => void }) {
  const { t } = useTranslation();
  const { up, finish } = useMoment("gift-word", true, 1_200);
  if (!up) return null;
  return (
    <YumiNote
      kind="gift-word"
      title={fill(t.hello.giftKeptTitle, { name: from, word })}
      line={t.hello.giftKeptLine}
      stays={STAYS_MS}
      onGone={() => { finish(); onOver(); }}
    />
  );
}
