"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { use, useState } from "react";

import PageTitle from "@/components/foundation/layout/PageTitle";
import StoneStage from "@/components/motion/StoneStage";
import AppPage from "@/components/ui/AppPage";
import useTranslation from "@/hooks/i18n/useTranslation";
import YumiCompanion from "@/components/vocabulary/pet/YumiCompanion";
import VocabularyMainContent from "@/components/vocabulary/sections/VocabularyMainContent";
import useVocabularyPage from "@/hooks/pages/useVocabularyPage";
import useVocabulary from "@/hooks/useVocabulary";
import { useInterfaceMode } from "@/contexts/InterfaceModeContext";

/* Word Yumi, opened by a link (Home's entry, or the way back from a review
   started in it). Loaded only then; the library's own key opens it too. */
const WordYumiOverlay = dynamic(() => import("@/components/vocabulary/WordYumiOverlay"), {
  ssr: false,
  loading: () => null,
});

const VocabularyOverlays = dynamic(
  () => import("@/components/vocabulary/sections/VocabularyOverlays"),
  {
    ssr: false,
    loading: () => null,
  },
);

type VocabularyPageProps = {
  searchParams: Promise<{
    widgetAction?: string | string[];
    widgetWordId?: string | string[];
    widgetNonce?: string | string[];
    view?: string | string[];
    from?: string | string[];
  }>;
};

const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value);

export default function VocabularyPage({ searchParams }: VocabularyPageProps) {
  const { t } = useTranslation();
  const { widgetAction, widgetWordId, widgetNonce, view, from } = use(searchParams);
  const router = useRouter();
  /*
   * ?view=word-yumi opens Word Yumi over the library; &from=home says its
   * close key goes back Home. Both are matched, never used as paths.
   */
  const wordYumiFromHome = first(from) === "home";
  const [wordYumiClosed, setWordYumiClosed] = useState(false);
  /* Word Yumi is Cosmic's alone (Chi, 2026-11-29): in Standard the link opens the library. */
  const { isCosmic } = useInterfaceMode();
  const wordYumiOpen = isCosmic && first(view) === "word-yumi" && !wordYumiClosed;
  const closeWordYumi = () => {
    setWordYumiClosed(true);
    router.replace(wordYumiFromHome ? "/home" : "/vocabulary", { scroll: false });
  };
  const normalizedWidgetAction = Array.isArray(widgetAction)
    ? widgetAction[0]
    : widgetAction;
  const normalizedWidgetWordId = Array.isArray(widgetWordId)
    ? widgetWordId[0]
    : widgetWordId;
  const addWordRequestId = Array.isArray(widgetNonce)
    ? widgetNonce[0]
    : widgetNonce;
  const openAddWord = normalizedWidgetAction === "add-word";
  const openWidgetWordId =
    normalizedWidgetAction === "open-word"
      ? normalizedWidgetWordId
      : undefined;

  /*
   * `overlaysOpen` comes from the hook that builds the props rather than
   * being re-derived here. The overlay tree is loaded on demand, so whatever
   * decides to mount it has to know about every overlay in it — and a list
   * kept in a different file from the props it describes is a list that goes
   * out of date silently. See useVocabularyPage.
   */
  const { loading: wordsLoading } = useVocabulary();
  const { yumiProps, mainContentProps, overlaysProps, overlaysOpen } =
    useVocabularyPage({
      openAddWord,
      addWordRequestId,
      openWidgetWordId,
      openWidgetWordRequestId: addWordRequestId,
    });

  return (
    <AppPage width="default">
      {/* The title every page wears, above Yumi's halo (Chi, 2026-11-15:
          單字庫加標題). The page's column is 21px in, and so is the title. */}
      <div className="px-[21px]">
        <PageTitle flush eyebrow={t.navigation.vocabulary} title={t.vocabulary.hero.library} />
      </div>

      {/* Thrown into place as stones, Yumi last (Chi, 2026-11-28: 像石頭般
          從四面八方到定位); the title keeps its own decode. */}
      <StoneStage place="vocabulary" ready={!wordsLoading}>
        <YumiCompanion {...yumiProps} />

        <VocabularyMainContent {...mainContentProps} />
      </StoneStage>

      {overlaysOpen ? <VocabularyOverlays {...overlaysProps} /> : null}

      {wordYumiOpen ? (
        <WordYumiOverlay
          from={wordYumiFromHome ? "home" : "vocabulary"}
          onClose={closeWordYumi}
        />
      ) : null}
    </AppPage>
  );
}
