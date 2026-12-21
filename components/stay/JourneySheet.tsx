"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";

import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import { useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { useJourney } from "@/lib/journey/journey";
import { JOURNEY_HREF, JOURNEY_STEPS } from "@/lib/journey/steps";

import styles from "./Stay.module.css";

/** All seven: what is done, today's with its key, and what comes after. */
export default function JourneySheet({ open, onClose, onGift }: { open: boolean; onClose: () => void; onGift: () => void }) {
  const { t } = useTranslation();
  const copy = t.stay.journey;
  const router = useRouter();
  const { openSearch } = useLexiconSearchSheet();
  const { journey } = useJourney();
  if (!journey) return null;
  const { done, today, finished, opened } = journey;

  return (
    <BottomSheet open={open} onClose={onClose} title={copy.title} description={copy.intro}>
      <ol className={styles.steps}>
        {JOURNEY_STEPS.map((step, at) => {
          const state = at < done ? "done" : at === done ? (today ? "today" : "tomorrow") : "later";
          return (
            <li key={step} className={styles.step} data-state={state}>
              <span className={styles.mark} aria-hidden="true">{state === "done" ? <Check size={15} strokeWidth={2.6} /> : at + 1}</span>
              <span className={styles.stepText}>
                <strong>{copy.steps[step].title}</strong>
                <span>{copy.steps[step].line}</span>
              </span>
              {state === "today" ? (
                <button
                  type="button"
                  className="flex h-11 flex-none items-center rounded-full bg-black px-4 text-[0.8125rem] font-semibold text-white"
                  aria-label={`${copy.go}: ${copy.steps[step].title}`}
                  onClick={() => { onClose(); if (step === "save") openSearch(); else router.push(JOURNEY_HREF[step]); }}
                >
                  {copy.go}
                </button>
              ) : (
                <span className={styles.when}>{state === "done" ? copy.stepDone : state === "tomorrow" ? copy.stepTomorrow : copy.stepLater}</span>
              )}
            </li>
          );
        })}
      </ol>
      {finished && !opened ? (
        <button type="button" onClick={onGift} className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-black px-6 text-sm font-semibold text-white">
          {copy.openGift}
        </button>
      ) : null}
    </BottomSheet>
  );
}
