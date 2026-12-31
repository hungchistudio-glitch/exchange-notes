"use client";

import { useEffect, useRef, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { setInterfaceLanguage, type InterfaceLanguage } from "@/lib/appPreferences";
import { loadTranslations } from "@/lib/i18n";
import { markChosenBeforeSignIn } from "@/lib/preferences/pendingChoices";
import {
  INTERFACE_LANGUAGE_CODE,
  changeProfileLanguagePair,
  getInterfaceLanguageMeta,
  getLanguage,
  getLearningLanguages,
  interfaceLanguageForCode,
  type LanguageCode,
} from "@/lib/languages";

import styles from "./LanguagesGreeting.module.css";
import { GREETING_TITLES, greetingOrder, playGreeting } from "./languagesGreeting";
import StepFoot from "./StepFoot";

/* =========================================================
   The first page: your languages, all three questions on one screen

   It used to be three screens — the app's language, then a welcome, then
   two long lists of cards for the languages you know and study (Chi,
   2026-11-30: "過於繁複"). The questions were right; the pages were not.

   So: two rows of chips, "I speak" and "I'm learning". The app's own
   language follows the one you speak, because that is nearly always the
   answer, and the line under the rows says which it is with a quiet way
   to change it — still asked, never in the way.

   It opens by saying hello in seven languages (Chi, 2026-12-01: 七語打招呼;
   languagesGreeting.ts): the question in every language, landing on the
   reader's; the chips popping in, each name decoding; Continue last.
   ========================================================= */

type LanguagesStepProps = {
  nativeLanguage: LanguageCode;
  learningLanguage: LanguageCode;
  onChangeNativeLanguage: (value: LanguageCode) => void;
  onChangeLearningLanguage: (value: LanguageCode) => void;
  onContinue: () => void;
  saving?: boolean;
  error?: string;
};

const LANGUAGE_OPTIONS = getLearningLanguages().map((meta) => ({
  value: meta.code,
  label: meta.endonym,
}));

const INTERFACE_OPTIONS = (Object.keys(INTERFACE_LANGUAGE_CODE) as InterfaceLanguage[])
  .filter((value) => getInterfaceLanguageMeta(value).availableAsInterface)
  .map((value) => ({ value, label: getInterfaceLanguageMeta(value).endonym }));

function Chips<T extends string>({
  label,
  options,
  value,
  onSelect,
  greet = false,
}: {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onSelect: (value: T) => void;
  /** Part of the opening greeting: each chip pops in and decodes. */
  greet?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="mt-3 flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(option.value)}
            data-greet-chip={greet ? "" : undefined}
            className={`min-h-11 rounded-full border px-4 text-[0.9375rem] font-medium transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.97] ${
              selected
                ? "border-black bg-black text-white"
                : "border-black/[0.1] bg-white text-black hover:border-black/30"
            }`}
          >
            <span data-greet-label="">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function LanguagesStep({
  nativeLanguage,
  learningLanguage,
  onChangeNativeLanguage,
  onChangeLearningLanguage,
  onContinue,
  saving = false,
  error = "",
}: LanguagesStepProps) {
  const { t, language: interfaceLanguage } = useTranslation();
  const copy = t.onboarding.languages;

  const [choosingInterface, setChoosingInterface] = useState(false);
  /* Once the reader picks the app's language themself, it stops following. */
  const [interfacePinned, setInterfacePinned] = useState(false);
  const [loadError, setLoadError] = useState(false);

  async function switchInterface(value: InterfaceLanguage) {
    if (value === interfaceLanguage) return;
    setLoadError(false);
    try {
      await loadTranslations(value);
      setInterfaceLanguage(value);
      /* Onboarding sits outside the protected layout, so this reaches the
         account the way the landing page's choice does. */
      markChosenBeforeSignIn("interfaceLanguage");
    } catch (failure) {
      setLoadError(true);
      console.error("Could not load the selected interface language.", failure);
    }
  }

  function handlePickNative(value: LanguageCode) {
    const [nextLearning, nextNative] = changeProfileLanguagePair(
      [learningLanguage, nativeLanguage],
      "native",
      value,
    );
    onChangeNativeLanguage(nextNative);
    if (nextLearning !== learningLanguage) onChangeLearningLanguage(nextLearning);

    const follows = interfaceLanguageForCode(nextNative);
    if (!interfacePinned && follows) void switchInterface(follows);
  }

  function handlePickLearning(value: LanguageCode) {
    const [nextLearning, nextNative] = changeProfileLanguagePair(
      [learningLanguage, nativeLanguage],
      "learning",
      value,
    );
    onChangeLearningLanguage(nextLearning);
    if (nextNative !== nativeLanguage) onChangeNativeLanguage(nextNative);
  }

  /* The greeting, once, as the page first opens. */
  const stageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const ownCode = INTERFACE_LANGUAGE_CODE[interfaceLanguage];
  const [greetOrder] = useState(() =>
    greetingOrder(ownCode, getLearningLanguages().map((meta) => meta.code)),
  );
  useEffect(() => {
    const stage = stageRef.current;
    const title = titleRef.current;
    if (!stage || !title) return;
    return playGreeting(stage, title, greetOrder);
  }, [greetOrder]);

  const learningLabel = getLanguage(learningLanguage).endonym;
  const interfaceLabel = getInterfaceLanguageMeta(interfaceLanguage).endonym;

  return (
    <div ref={stageRef} className={`flex flex-1 flex-col ${styles.stage}`} data-greet="wait">
      <div className="flex-1">
        <h1 className="text-[1.5rem] font-bold tracking-[-0.03em] text-black">
          {/* Read as one heading; what is seen may be another language for a
              moment, so it is hidden from reading and the title said once. */}
          <span className="sr-only">{copy.title}</span>
          <span className={styles.title} aria-hidden="true">
            {greetOrder.map((code) => (
              <span key={code} className={styles.ghost} lang={GREETING_TITLES[code].lang}>
                {GREETING_TITLES[code].text}
              </span>
            ))}
            <span ref={titleRef} lang={GREETING_TITLES[ownCode].lang}>
              {copy.title}
            </span>
          </span>
        </h1>

        <section className="mt-7">
          <p className="text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            {copy.nativeLabel}
          </p>
          <Chips
            label={copy.nativeLabel}
            options={LANGUAGE_OPTIONS}
            value={nativeLanguage}
            onSelect={handlePickNative}
            greet
          />
        </section>

        <section className="mt-7">
          <p className="text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            {copy.learningLabel}
          </p>
          <Chips
            label={copy.learningLabel}
            options={LANGUAGE_OPTIONS}
            value={learningLanguage}
            onSelect={handlePickLearning}
            greet
          />
          <p className="mt-3 text-[0.8125rem] leading-5 text-ink-soft">
            {copy.previewPrimary.replace("{language}", learningLabel)}
          </p>
        </section>

        <section className="mt-7 rounded-2xl bg-black/[0.035] px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[0.8125rem] text-ink-soft">
              {t.onboarding.confirm.appLanguageLabel}
              <span className="mx-1.5 text-ink-faint">·</span>
              <span className="font-semibold text-black">{interfaceLabel}</span>
            </p>
            <button
              type="button"
              aria-expanded={choosingInterface}
              onClick={() => setChoosingInterface((open) => !open)}
              className="min-h-11 rounded-full px-3 text-[0.8125rem] font-semibold text-black underline-offset-4 hover:underline"
            >
              {choosingInterface ? t.common.close : t.common.edit}
            </button>
          </div>

          {choosingInterface ? (
            <Chips
              label={t.onboarding.confirm.appLanguageLabel}
              options={INTERFACE_OPTIONS}
              value={interfaceLanguage}
              onSelect={(value) => {
                setInterfacePinned(true);
                void switchInterface(value);
              }}
            />
          ) : null}

          {loadError ? (
            <p role="alert" className="mt-2 text-xs leading-5 text-red-600">
              {t.onboarding.appLanguage.loadError}
            </p>
          ) : null}
        </section>

        {error ? (
          <p role="alert" className="mt-4 text-xs leading-5 text-red-600">
            {error}
          </p>
        ) : null}
      </div>

      <StepFoot>
        <button
          type="button"
          onClick={onContinue}
          disabled={saving}
          data-greet-key=""
          className="flex h-13 min-h-12 w-full shrink-0 items-center justify-center rounded-full bg-black px-6 text-[0.9375rem] font-semibold text-white transition active:scale-[0.98] disabled:opacity-40"
        >
          {t.onboarding.continue}
        </button>
      </StepFoot>
    </div>
  );
}
