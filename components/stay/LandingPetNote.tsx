"use client";

import { useEffect } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { whoCameHomeWasSaid } from "@/lib/landing/metPet";
import { eggNeeds, HATCHLING_ITEMS, littleName, sentence } from "@/lib/shop/companionCollection";
import { useFamily } from "@/lib/shop/family";

import useMoment from "./useMoment";
import YumiNote from "./YumiNote";

const STAYS_MS = 14_000;

/**
 * Whoever was met on the landing page is in the reader's first egg (Chi,
 * 2026-12-25: 孵出的夥伴等你回家). Said once, and not to someone the tour's
 * first step has told over the egg itself (2026-12-28), nor once that egg
 * has its words: by then it says so, or it has been opened.
 */
export default function LandingPetNote({ id, left, onOver }: { id: string; left: number; onOver: () => void }) {
  const { t, language, locale } = useTranslation();
  const { egg, told } = useFamily();
  const waits = !told || (egg?.needed === eggNeeds(0) && egg.words < egg.needed);
  const { up, finish } = useMoment("landing-pet", waits, 1_200);
  const item = HATCHLING_ITEMS.find((one) => one.id === id);
  const needless = up && (!waits || !item || whoCameHomeWasSaid());
  useEffect(() => {
    if (!needless) return;
    finish();
    onOver();
  }, [needless, finish, onOver]);
  if (!up || needless || !item) return null;
  const more = told && egg ? egg.needed - egg.words : left;
  return (
    <YumiNote
      kind="landing-pet"
      title={sentence(fill(t.stay.petTitle, { name: littleName(item, language) }))}
      line={plural(more, locale, t.stay.petOne, t.stay.petOther, { count: more.toLocaleString(locale) })}
      stays={STAYS_MS}
      onGone={() => { finish(); onOver(); }}
    />
  );
}
