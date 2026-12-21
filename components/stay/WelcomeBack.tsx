"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { plural } from "@/lib/i18n/format";
import { isDue } from "@/lib/review/analytics";
import { EASY_CARDS } from "@/lib/review/scope";

import useMoment from "./useMoment";
import YumiNote, { NoteKey } from "./YumiNote";

/** After days away: hello, and the three easiest cards rather than the pile (lib/review/away.ts). */
export default function WelcomeBack({ here }: { here: boolean }) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const vocabulary = useOptionalVocabulary();
  const [now] = useState(() => Date.now());
  const [said, setSaid] = useState(false);
  const due = (vocabulary?.items ?? []).filter((item) => isDue(item, now)).length;
  const { up, finish } = useMoment("welcome-back", here && due > 0 && !said, 1_800);

  if (!up) return null;
  const cards = Math.min(EASY_CARDS, due);
  return (
    <YumiNote
      kind="welcome"
      title={t.stay.welcomeTitle}
      line={plural(cards, locale, t.stay.welcomeOne, t.stay.welcomeOther, { count: cards.toLocaleString(locale) })}
      onGone={() => { setSaid(true); finish(); }}
      keys={(leave) => (
        <NoteKey onClick={() => { leave(); router.push("/review?scope=easy"); }}>{t.stay.welcomeKey}</NoteKey>
      )}
    />
  );
}
