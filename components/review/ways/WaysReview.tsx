"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { PAGE_TITLE_CLASS, TitleText } from "@/components/foundation/layout/PageTitle";
import Screen from "@/components/foundation/layout/Screen";
import ReviewFace from "@/components/review/ReviewFace";
import ReviewKeys from "@/components/review/ReviewKeys";
import useCardMotion, { NEXT_CARD, TURN_OVER } from "@/components/review/useCardMotion";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { primePhonetics } from "@/hooks/usePhonetics";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import type { ReviewWord } from "@/lib/review/getTodaysReview";
import { gradeOf, questionFor, type Answered, type ReviewWay } from "@/lib/review/question";
import { interfaceSounds, unlockInterfaceSounds } from "@/lib/sound/interfaceSounds";
import { canHear, unlockSpeech } from "@/lib/speech";

import ReviewQuestion from "./ReviewQuestion";
import WayChips from "./WayChips";

/* =========================================================
   A review round without an account (app/review-ways-review): the real chips,
   card and keys, over words made up for it. Nothing is saved, and after the
   last card it begins again. Every kind of word there is to ask: short, long,
   a phrase, accented, in Chinese, Japanese and Korean, in another form in its
   sentence, and one with no sentence at all.
   ========================================================= */

const WORDS: readonly (readonly [term: string, said: string, meaning: string, example: string, exampleMeaning: string, language?: LanguageCode])[] = [
  ["journey", "/ˈdʒɜːrni/", "旅程", "It was a long journey home, but we sang all the way.", "回家的旅程很長，但我們一路唱著歌。"],
  ["borrow", "/ˈbɑːroʊ/", "借入", "She borrowed my umbrella and forgot to bring it back.", "她借了我的雨傘，卻忘了還。"],
  ["take for granted", "/ˌteɪk fər ˈɡræntɪd/", "視為理所當然", "We take for granted what is always there.", "一直都在的東西，我們總視為理所當然。"],
  ["window", "/ˈwɪndoʊ/", "窗戶", "", ""],
  ["étoile", "/e.twal/", "星星", "Une étoile brille au-dessus du port.", "一顆星星在港口上方閃耀。", "fr"],
  ["経験", "けいけん", "經驗", "いい経験になりました。", "成了很好的經驗。", "ja"],
  ["도서관", "", "圖書館", "도서관에서 책을 읽었어요.", "我在圖書館讀了書。", "ko"],
  ["get the hang of something", "/ˌɡɛt ðə ˈhæŋ əv ˌsʌmθɪŋ/", "掌握做某件事的訣竅", "It took me a week to get the hang of the new coffee machine.", "我花了一星期才抓到新咖啡機的訣竅。"],
  ["counterintuitive", "/ˌkaʊntərɪnˈtuːɪtɪv/", "違反直覺的", "It sounds counterintuitive, but slowing down saved us time.", "聽起來違反直覺，但放慢反而省了時間。"],
  ["harbour", "/ˈhɑːrbər/", "港口", "The boats came back to the harbour at dusk.", "船在黃昏時回到港口。"],
  ["reluctant", "/rɪˈlʌktənt/", "不情願的；勉強的", "She was reluctant to leave before the last song.", "最後一首歌之前，她不願意離開。"],
  ["kitchen", "/ˈkɪtʃən/", "廚房", "The kitchen smells of bread.", "廚房裡有麵包香。"],
];

const words: ReviewWord[] = WORDS.map(([term, , translation, termExample, translationExample, termLanguage = "en"], at) => ({
  id: `sample-${at}`,
  term,
  termLanguage,
  translation,
  translationLanguage: "zh-TW",
  termExample: termExample || null,
  translationExample: translationExample || null,
}));

if (typeof window !== "undefined") {
  for (const [term, said, , , , language = "en"] of WORDS) if (said) primePhonetics(language, term, language === "ja" ? { kana: said } : { ipa: said });
}

const noSubscription = () => () => undefined;

export default function WaysReview({ cosmic, begin, from }: { cosmic: boolean; begin: ReviewWay; from: number }) {
  return (
    <InterfaceModeProvider key={String(cosmic)} initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage="en" initialNativeLanguage="zh-TW">
        <VocabularyProvider>
          <Round begin={begin} from={from % words.length} />
          <Link href={`/review-ways-review?${new URLSearchParams({ ...(cosmic ? {} : { mode: "cosmic" }), way: begin })}`} className="fixed right-1 top-1 z-[99999] rounded-md border border-line bg-white px-2 py-0.5 text-[0.625rem]">
            {cosmic ? "Standard" : "Cosmic"}
          </Link>
        </VocabularyProvider>
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}

function Round({ begin, from }: { begin: ReviewWay; from: number }) {
  const { t } = useTranslation();
  const [way, setWay] = useState(begin);
  const [index, setIndex] = useState(from);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [revealedAt, setRevealedAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLParagraphElement>(null);
  const answerRef = useRef<HTMLParagraphElement>(null);
  const moveCard = useCardMotion(cardRef);
  const at = index % words.length;
  const word = words[at];
  // The server knows nothing of this device's voices.
  const hears = useSyncExternalStore(noSubscription, () => canHear(getLanguage(word.termLanguage).speechTag), () => true);
  const asking = useMemo(() => questionFor(word, way, words, hears, String(index)), [word, way, hears, index]);
  const asked = asking.question.way !== "flip";
  const revealed = revealedAt !== null;

  useEffect(() => {
    const wake = () => { unlockInterfaceSounds(); unlockSpeech(); };
    document.addEventListener("pointerup", wake, true);
    return () => document.removeEventListener("pointerup", wake, true);
  }, []);

  const turnOver = (how: Answered | null) => {
    if (!revealed) void moveCard(TURN_OVER, () => { setAnswered(how); setRevealedAt(Date.now()); });
  };
  const next = async () => {
    setBusy(true);
    interfaceSounds.capsule();
    await moveCard(NEXT_CARD, () => { setIndex((now) => now + 1); setRevealedAt(null); setAnswered(null); });
    setBusy(false);
  };

  return (
    <Screen contentClassName="flex flex-col pb-0!">
      <div className="px-4 pb-4" style={{ paddingTop: "calc(env(safe-area-inset-top) + 1.5rem)" }}>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-ink-faint">
              <span className="hud-led" aria-hidden="true" />
              {t.review.sessionEyebrow}
            </p>
            <h1 className={`mt-1 ${PAGE_TITLE_CLASS}`}><TitleText text={t.review.sessionTitle} /></h1>
          </div>
          <p className="shrink-0 pb-1 text-sm font-bold text-black">{at + 1} / {words.length}</p>
        </div>
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
          <div className="h-full w-full rounded-full bg-black transition-transform duration-500" style={{ transform: `translateX(${(at / words.length) * 100 - 100}%)` }} />
        </div>
        <WayChips way={way} onChoose={setWay} />
        <div ref={cardRef} className="mt-4 rounded-[28px] border border-line bg-white p-6 will-change-transform">
          {asked && !revealed ? (
            <ReviewQuestion key={`${index}:${asking.question.way}`} word={word} asking={asking} headingRef={promptRef} sayAfter={420} onAnswered={turnOver} />
          ) : (
            <ReviewFace word={word} revealed={revealed} answered={answered} instead={asking.instead} promptRef={promptRef} answerRef={answerRef} />
          )}
        </div>
      </div>

      <ReviewKeys
        word={word.schedule}
        revealedAt={revealedAt}
        busy={busy}
        error=""
        quiet={asked}
        suggested={answered ? gradeOf(answered) : undefined}
        onReveal={() => turnOver(asked ? "shown" : null)}
        onGrade={() => void next()}
      />
    </Screen>
  );
}
