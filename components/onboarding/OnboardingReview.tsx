"use client";

import { useEffect, useState } from "react";

import TutorialCoach, { COACH_STEPS } from "@/components/tutorial/TutorialCoach";
import { setCoachBreak, setCoachStep } from "@/lib/home/tutorialCoach";
import type { LanguageCode } from "@/lib/languages";

import LanguagesStep from "./steps/LanguagesStep";
import NameStep from "./steps/NameStep";

/** The screens of /onboarding-review, with nothing saved anywhere. */
export default function OnboardingReview({ page }: { page: string }) {
  const [native, setNative] = useState<LanguageCode>("zh-TW");
  const [learning, setLearning] = useState<LanguageCode>("ja");
  const [name, setName] = useState("陳小明");
  const [handle, setHandle] = useState("user_9f2a1c");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (page === "rest" || page === "bookmark") {
      setCoachStep(COACH_STEPS.findIndex((step) => step.chapter === "pages"));
      setCoachBreak(page === "rest" ? "rest" : "paused");
    }
    setReady(true);
  }, [page]);

  if (page === "rest" || page === "bookmark") {
    return ready ? (
      <main className="min-h-[100dvh] bg-surface">
        <TutorialCoach
          pathname="/home"
          interfaceMode="standard"
          onSetMode={() => {}}
          onNavigate={() => {}}
        />
      </main>
    ) : null;
  }

  return (
    <main className="flex min-h-[100dvh] flex-col bg-surface px-6 pb-10 pt-16 text-black">
      {page === "name" ? (
        <NameStep
          userId="review"
          displayName={name}
          exchangeId={handle}
          avatarUrl={null}
          initialExchangeId="user_9f2a1c"
          saving={false}
          error=""
          ctaLabel="Start learning"
          note="You can change these anytime in Settings."
          onChangeDisplayName={setName}
          onChangeExchangeId={setHandle}
          onChangeAvatarUrl={() => {}}
          onContinue={() => {}}
        />
      ) : (
        <LanguagesStep
          nativeLanguage={native}
          learningLanguage={learning}
          onChangeNativeLanguage={setNative}
          onChangeLearningLanguage={setLearning}
          onContinue={() => {}}
        />
      )}
    </main>
  );
}
