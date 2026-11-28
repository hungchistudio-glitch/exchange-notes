"use client";

import { useEffect, useState } from "react";

import { useReviewFeed } from "@/components/discover/reviewFeed";
import ListenMode from "@/components/listen/ListenMode";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import { unlockInterfaceSounds } from "@/lib/sound/interfaceSounds";

/** ListenMode over the news review's batch, with the full wind and the short gust to replay. */
export default function ListenWindReview({ cosmic }: { cosmic: boolean }) {
  useReviewFeed();
  const [round, setRound] = useState(0);
  const replay = (full: boolean) => {
    try {
      if (full) window.localStorage.removeItem("listen-wind-day-v1");
      else {
        const now = new Date();
        window.localStorage.setItem("listen-wind-day-v1", `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`);
      }
    } catch { /* Private mode. */ }
    setRound((value) => value + 1);
  };
  /* RouteStage wakes the interface's sounds on every press in the app;
     this page has no RouteStage, so it does the same, to hear the radio. */
  useEffect(() => {
    const onPress = () => unlockInterfaceSounds();
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  }, []);

  return (
    <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage="en" initialNativeLanguage="zh-TW">
        <VocabularyProvider>
          <div className="fixed right-2 top-2 z-[99999] flex gap-1.5">
            <button type="button" data-review="full" onClick={() => replay(true)} className="rounded-lg border border-black bg-white px-3 py-1 text-sm">full</button>
            <button type="button" data-review="short" onClick={() => replay(false)} className="rounded-lg border border-black bg-white px-3 py-1 text-sm">short</button>
          </div>
          <ListenMode key={round} />
        </VocabularyProvider>
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}
