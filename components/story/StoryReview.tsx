"use client";

import Link from "next/link";
import { useState } from "react";

import Screen from "@/components/foundation/layout/Screen";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import { LexiconSearchProvider, useOptionalLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { storySample, type StorySample } from "@/lib/story/samples";

import StoryView, { type Finish } from "./StoryView";
import StoryWriting from "./StoryWriting";

/** Today's story without an account (app/story-review): the real page over a story written for it, nothing asked and nothing saved. */
export default function StoryReview({ cosmic, sample, writing }: { cosmic: boolean; sample: StorySample; writing: boolean }) {
  const look = (other: boolean) => `/story-review?${new URLSearchParams({ ...(other ? { mode: "cosmic" } : {}), story: sample })}`;
  return (
    <InterfaceModeProvider key={String(cosmic)} initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage={storySample(sample).language} initialNativeLanguage="zh-TW">
        <VocabularyProvider>
          <LexiconSearchProvider>
            <Trial key={sample} sample={sample} writing={writing} />
            <Link href={look(!cosmic)} className="fixed right-1 top-1 z-[99999] rounded-md border border-line bg-white px-2 py-0.5 text-[0.625rem]">{cosmic ? "Standard" : "Cosmic"}</Link>
          </LexiconSearchProvider>
        </VocabularyProvider>
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}

function Trial({ sample, writing }: { sample: StorySample; writing: boolean }) {
  const { t } = useTranslation();
  const openSearch = useOptionalLexiconSearchSheet()?.openSearch;
  const story = storySample(sample);
  const count = story.words.length;
  const [finish, setFinish] = useState<Finish>({ is: "reading", words: count, energy: count * 3 });
  const back = { href: `/story-review?story=${sample}`, label: t.quickSort.backToReview };
  return (
    <Screen contentClassName="flex flex-col pb-0!">
      {writing ? (
        <StoryWriting writing words={story.words.map(({ id, term }) => ({ id, text: term, lang: story.language }))} line={t.story.writing} back={back} />
      ) : (
        <StoryView
          story={story}
          finish={finish}
          back={back}
          onLookUp={openSearch ? (word) => openSearch({ query: word, autoSubmit: true }) : undefined}
          onFinish={async () => {
            for (let done = 0; done < count; done += 1) {
              setFinish({ is: "saving", done, words: count });
              await new Promise((resolve) => setTimeout(resolve, 160));
              interfaceSounds.capsule();
            }
            setFinish({ is: "done", words: count, energy: count * 3 });
          }}
        />
      )}
    </Screen>
  );
}
