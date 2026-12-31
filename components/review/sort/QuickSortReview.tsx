"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import { LexiconSearchProvider } from "@/contexts/LexiconSearchContext";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { primePhonetics } from "@/hooks/usePhonetics";
import type { LanguageCode } from "@/lib/languages";
import { withSorts } from "@/lib/review/quickSort";
import { unlockInterfaceSounds } from "@/lib/sound/interfaceSounds";
import type { VocabularyItem } from "@/lib/types/app";

import QuickSort from "./QuickSort";

/* =========================================================
   Quick sort without an account: the real page over words made up for it
   (app/quick-sort-review). Nothing is saved, and every way back begins it
   again. Short and long ones, a phrase, two in Japanese and one in Korean,
   one with neither kind nor example. How each is said is written here too:
   the server tells it only to somebody signed in.
   ========================================================= */

const WORDS: readonly (readonly [word: string, said: string, kind: string, meaning: string, example: string, language?: LanguageCode])[] = [
  ["serendipity", "/ˌsɛrənˈdɪpəti/", "noun", "意外發現美好事物的運氣", "We met by pure serendipity on a night train."],
  ["window", "/ˈwɪndoʊ/", "noun", "窗戶", "Open the window; it is warm in here."],
  ["reluctant", "/rɪˈlʌktənt/", "adjective", "不情願的；勉強的", "She was reluctant to leave before the last song."],
  ["take for granted", "/ˌteɪk fər ˈɡræntɪd/", "phrase", "視為理所當然", "We take clean water for granted until the tap runs dry."],
  ["経験", "けいけん", "noun", "經驗", "いい経験になりました。", "ja"],
  ["borrow", "/ˈbɑːroʊ/", "verb", "借入", "May I borrow your pen for a minute?"],
  ["counterintuitive", "/ˌkaʊntərɪnˈtuːɪtɪv/", "adjective", "違反直覺的", "It sounds counterintuitive, but slowing down saved us time."],
  ["harbour", "/ˈhɑːrbər/", "noun", "港口", "The boats came back to the harbour at dusk."],
  ["도서관", "", "noun", "圖書館", "도서관에서 책을 읽었어요.", "ko"],
  ["yesterday", "/ˈjɛstərdeɪ/", "", "昨天", ""],
  ["get the hang of something", "/ˌɡɛt ðə ˈhæŋ əv ˌsʌmθɪŋ/", "phrase", "掌握做某件事的訣竅", "It took me a week to get the hang of the new coffee machine at work, but now everyone asks me to make theirs."],
  ["ephemeral", "/ɪˈfɛmərəl/", "adjective", "短暫的；轉瞬即逝的", "The ephemeral bloom lasted a single morning."],
  ["勉強", "べんきょう", "noun", "學習；用功", "毎晩一時間、日本語を勉強しています。", "ja"],
  ["kitchen", "/ˈkɪtʃən/", "noun", "廚房", "The kitchen smells of bread."],
  ["meticulous", "/məˈtɪkjələs/", "adjective", "一絲不苟的", "He keeps meticulous notes on every experiment."],
  ["bus", "/bʌs/", "noun", "公車", "The bus is late again."],
];

/* Before the first card is drawn: a card without its reading asks at once. */
if (typeof window !== "undefined") {
  for (const [word, said, , , , language = "en"] of WORDS) if (said) primePhonetics(language, word, language === "ja" ? { kana: said } : { ipa: said });
}

function madeUp(count: number): VocabularyItem[] {
  const start = Date.UTC(2026, 11, 1);
  return Array.from({ length: count }, (_, at) => {
    const [word, , kind, translation, example, language = "en"] = WORDS[at % WORDS.length];
    const again = Math.floor(at / WORDS.length);
    const text = again ? `${word} ${again + 1}` : word;
    return {
      id: `sample-${at}`,
      user_id: "sample",
      word: text,
      translation,
      language,
      word_language: language,
      translation_language: "zh-TW",
      texts: { [language]: text, "zh-TW": translation },
      examples: example ? { [language]: example } : {},
      part_of_speech: kind,
      example_sentence: example,
      category: "other",
      status: "new",
      favorite: false,
      review_count: 0,
      // The first in the list is the newest, and comes out first.
      created_at: new Date(start - at * 60_000).toISOString(),
      updated_at: new Date(start).toISOString(),
    } as unknown as VocabularyItem;
  });
}

const kept = async () => true;

type QuickSortReviewProps = { cosmic: boolean; /** Over and over, up to this many; every word once when not said. */ words: number | null; /** How many times it has been begun again. */ round: number };

export default function QuickSortReview({ cosmic, words, round }: QuickSortReviewProps) {
  const count = words ?? WORDS.length;
  const at = (look: boolean, again: number) => `/quick-sort-review?${new URLSearchParams({ ...(look ? { mode: "cosmic" } : {}), words: String(count), round: String(again) })}`;

  /* A reader comes to the real page with a tap, which woke the sounds, and with their
     language's type fetched ahead. Here both are seen to while the first card is read. */
  useEffect(() => {
    const wake = () => unlockInterfaceSounds();
    const made = window.setTimeout(wake, 700);
    void document.fonts?.load(`16px ${getComputedStyle(document.body).fontFamily}`, WORDS.flat().join(""))?.catch(() => undefined);
    document.addEventListener("pointerup", wake, true);
    return () => {
      window.clearTimeout(made);
      document.removeEventListener("pointerup", wake, true);
    };
  }, []);

  return (
    <InterfaceModeProvider key={String(cosmic)} initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage="en" initialNativeLanguage="zh-TW">
        <VocabularyProvider>
          <LexiconSearchProvider>
            <Trial key={`${count} ${round}`} count={count} again={at(cosmic, round + 1)} />
            <Link href={at(!cosmic, round + 1)} className="fixed right-1 top-1 z-[99999] rounded-md border border-line bg-white px-2 py-0.5 text-[0.625rem]">
              {cosmic ? "Standard" : "Cosmic"}
            </Link>
          </LexiconSearchProvider>
        </VocabularyProvider>
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}

function Trial({ count, again }: { count: number; again: string }) {
  const { t } = useTranslation();
  const samples = useMemo(() => madeUp(count), [count]);
  const [items, setItems] = useState(samples);
  return (
    <QuickSort
      items={items}
      loading={false}
      failed={false}
      onRetry={() => undefined}
      language={null}
      allHref={again}
      back={{ href: again, label: t.quickSort.backToReview }}
      save={kept}
      onLeave={(sorts) => setItems((rows) => withSorts(rows, sorts))}
    />
  );
}
