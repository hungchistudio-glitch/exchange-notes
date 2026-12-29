"use client";

import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

import useTranslation from "@/hooks/i18n/useTranslation";
import { setTutorialPending } from "@/lib/appPreferences";
import { markSignInArrival } from "@/lib/auth/signInArrival";
import { armCoach } from "@/lib/home/tutorialCoach";
import { createClient } from "@/lib/supabase/client";
import {
  DEFAULT_LEARNING_PAIR,
  INTERFACE_LANGUAGE_CODE,
  readLanguageCode,
  type LanguageCode,
} from "@/lib/languages";

import NameStep from "./steps/NameStep";
import LanguagesStep from "./steps/LanguagesStep";

type Step = "languages" | "name";

/*
 * Two pages (Chi, 2026-11-30: "過於繁複…應該能簡化但是又保留該問的問題").
 *
 * It was five: the app's language, a welcome, the name, the two languages,
 * and a page that read it all back. Every question is still asked — the app's
 * language rides along on the languages page, following the one you speak —
 * but there is no page that only says hello or only says "looks good".
 * Languages come first because they are what changes the screen you are
 * reading; the name finishes it, with the username already filled in.
 */
const PROGRESS_STEPS: Step[] = ["languages", "name"];

type OnboardingFlowProps = {
  userId: string;
  initialDisplayName: string;
  initialExchangeId: string;
  initialAvatarUrl: string | null;
  initialNativeLanguage: unknown;
  initialLearningLanguage: unknown;
  initialStep: string | null;
};

export default function OnboardingFlow({
  userId,
  initialDisplayName,
  initialExchangeId,
  initialAvatarUrl,
  initialNativeLanguage,
  initialLearningLanguage,
  initialStep,
}: OnboardingFlowProps) {
  const router = useRouter();
  const { t, language: interfaceLanguage } = useTranslation();
  const copy = t.onboarding;

  /* A reader who saved their languages in an earlier visit has only the
     name left. */
  const [step, setStep] = useState<Step>(initialStep === "name" ? "name" : "languages");

  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [exchangeId, setExchangeId] = useState(initialExchangeId);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl);

  /* The language they speak starts as the one the screen is already in —
     the landing's choice, or the device's. */
  const [nativeLanguage, setNativeLanguage] = useState<LanguageCode>(
    () =>
      readLanguageCode(initialNativeLanguage) ??
      INTERFACE_LANGUAGE_CODE[interfaceLanguage] ??
      DEFAULT_LEARNING_PAIR[1],
  );
  const [learningLanguage, setLearningLanguage] = useState<LanguageCode>(() => {
    const stored = readLanguageCode(initialLearningLanguage);
    if (stored) return stored;

    const native =
      readLanguageCode(initialNativeLanguage) ??
      INTERFACE_LANGUAGE_CODE[interfaceLanguage] ??
      DEFAULT_LEARNING_PAIR[1];
    return native === DEFAULT_LEARNING_PAIR[0]
      ? DEFAULT_LEARNING_PAIR[1]
      : DEFAULT_LEARNING_PAIR[0];
  });

  const [savingLanguages, setSavingLanguages] = useState(false);
  const [languagesError, setLanguagesError] = useState("");
  const [completing, setCompleting] = useState(false);
  const [nameError, setNameError] = useState("");

  async function handleLanguagesContinue() {
    setSavingLanguages(true);
    setLanguagesError("");

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        native_language: nativeLanguage,
        learning_language: learningLanguage,
        onboarding_step: "name",
      })
      .eq("id", userId);

    setSavingLanguages(false);

    if (error) {
      console.error(error);
      setLanguagesError(
        error.code === "23514"
          ? copy.languages.sameLanguageHint
          : copy.languages.completeError,
      );
      return;
    }

    setStep("name");
  }

  async function handleStart() {
    setCompleting(true);
    setNameError("");
    /* Home's first card, the words that hatch the first egg: ahead of time. */
    void import("@/components/tutorial/CoachWords").catch(() => undefined);

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: displayName.trim(),
        exchange_id: exchangeId,
        native_language: nativeLanguage,
        learning_language: learningLanguage,
        interface_mode: "standard",
        onboarding_completed: true,
        onboarding_step: null,
      })
      .eq("id", userId);

    if (error) {
      console.error(error);
      setCompleting(false);
      // 23505 = unique_violation — someone else claimed this username
      // in the moment between the live-availability check and save.
      setNameError(
        error.code === "23505" ? copy.name.idTaken : copy.name.saveError,
      );
      return;
    }

    setTutorialPending(false);
    armCoach();
    /* Home welcomes them in, rather than back (SignInRelay). */
    markSignInArrival("first");

    router.replace("/home");
    router.refresh();
  }

  function goBack() {
    if (step === "name") setStep("languages");
  }

  const progressIndex = PROGRESS_STEPS.indexOf(step);

  return (
    <main className="flex min-h-[100dvh] flex-col bg-surface text-black">
      <div
        className="flex shrink-0 items-center justify-between px-5"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 1rem)" }}
      >
        {step !== "languages" ? (
          <button
            type="button"
            onClick={goBack}
            aria-label={copy.back}
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-black/[0.05] hover:text-black"
          >
            <ChevronLeft size={20} strokeWidth={1.8} />
          </button>
        ) : (
          <span className="h-9 w-9" />
        )}

        {progressIndex >= 0 ? (
          <div className="flex items-center gap-1.5">
            {PROGRESS_STEPS.map((progressStep, index) => (
              <span
                key={progressStep}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                  index === progressIndex
                    ? "w-5 bg-black"
                    : index < progressIndex
                      ? "w-1.5 bg-black/40"
                      : "w-1.5 bg-black/15"
                }`}
              />
            ))}
          </div>
        ) : (
          <span />
        )}

        <span className="h-9 w-9" />
      </div>

      <div className="flex flex-1 flex-col px-6 pb-10 pt-4 sm:px-8">
        {step === "languages" && (
          <LanguagesStep
            nativeLanguage={nativeLanguage}
            learningLanguage={learningLanguage}
            onChangeNativeLanguage={setNativeLanguage}
            onChangeLearningLanguage={setLearningLanguage}
            onContinue={() => void handleLanguagesContinue()}
            saving={savingLanguages}
            error={languagesError}
          />
        )}

        {step === "name" && (
          <NameStep
            userId={userId}
            displayName={displayName}
            exchangeId={exchangeId}
            avatarUrl={avatarUrl}
            initialExchangeId={initialExchangeId}
            saving={completing}
            error={nameError}
            ctaLabel={copy.confirm.cta}
            note={copy.confirm.note}
            onChangeDisplayName={setDisplayName}
            onChangeExchangeId={setExchangeId}
            onChangeAvatarUrl={setAvatarUrl}
            onContinue={() => void handleStart()}
          />
        )}
      </div>
    </main>
  );
}
