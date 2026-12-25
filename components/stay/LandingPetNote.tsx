"use client";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { HATCHLING_ITEMS, littleName, sentence } from "@/lib/shop/companionCollection";

import useMoment from "./useMoment";
import YumiNote from "./YumiNote";

const STAYS_MS = 14_000;

/** Whoever was met on the landing page is in the reader's first egg (Chi, 2026-12-25: 孵出的夥伴等你回家). Said once. */
export default function LandingPetNote({ id, left, onOver }: { id: string; left: number; onOver: () => void }) {
  const { t, language, locale } = useTranslation();
  const { up, finish } = useMoment("landing-pet", true, 1_200);
  const item = HATCHLING_ITEMS.find((one) => one.id === id);
  if (!up || !item) return null;
  return (
    <YumiNote
      kind="landing-pet"
      title={sentence(fill(t.stay.petTitle, { name: littleName(item, language) }))}
      line={plural(left, locale, t.stay.petOne, t.stay.petOther, { count: left.toLocaleString(locale) })}
      stays={STAYS_MS}
      onGone={() => { finish(); onOver(); }}
    />
  );
}
