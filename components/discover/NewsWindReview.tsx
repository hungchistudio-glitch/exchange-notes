"use client";

import { useEffect, useState } from "react";

import DailyNews from "@/app/components/DailyNews";
import { DISCOVER_COLORS } from "@/components/discover/types";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import { LexiconSearchProvider } from "@/contexts/LexiconSearchContext";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import { wearForPreview } from "@/lib/shop/wornOutfit";
import { unlockInterfaceSounds } from "@/lib/sound/interfaceSounds";
import { useReviewFeed } from "@/components/discover/reviewFeed";

/* The reader's own Yumi has no account to come from here: she wears the
   games' review wardrobe (HangyumiGameReview's beret), in memory only, so
   the key shows her dressed as the signed-in page would. Put on when this
   module loads, before anything renders: from inside a render it would
   update the key's Yumi while this page renders (a hot reload did that). */
if (typeof window !== "undefined") wearForPreview({ head: "beret" });

export default function NewsWindReview({ cosmic }: { cosmic: boolean }) {
  useReviewFeed();
  const [round, setRound] = useState(0);
  /* RouteStage wakes the interface's sounds on every press in the app;
     this page has no RouteStage, so it does the same, to hear the radio. */
  useEffect(() => {
    const onPress = () => unlockInterfaceSounds();
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  }, []);
  const replay = (full: boolean) => {
    try {
      if (full) window.localStorage.removeItem("news-wind-day-v1");
      else {
        const now = new Date();
        window.localStorage.setItem("news-wind-day-v1", `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`);
      }
    } catch { /* Private mode. */ }
    setRound((value) => value + 1);
  };

  return (
    <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage="en" initialNativeLanguage="zh-TW">
        <VocabularyProvider>
          <LexiconSearchProvider>
            <div className="fixed right-2 top-2 z-[99999] flex gap-1.5">
              <button type="button" data-review="full" onClick={() => replay(true)} className="rounded-lg border border-black bg-white px-3 py-1 text-sm">full</button>
              <button type="button" data-review="short" onClick={() => replay(false)} className="rounded-lg border border-black bg-white px-3 py-1 text-sm">short</button>
            </div>
            <main className="min-h-dvh pb-24 pt-10" style={cosmic ? undefined : { backgroundColor: DISCOVER_COLORS.page }}>
              <div className="mx-auto w-full max-w-xl px-[22px]">
                <DailyNews key={round} />
              </div>
            </main>
          </LexiconSearchProvider>
        </VocabularyProvider>
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}
