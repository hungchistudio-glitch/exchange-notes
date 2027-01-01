"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import YumiRingOverlay from "@/components/home/yumi/YumiRingOverlay";
import { HomeFloor } from "@/components/home/yumi/YumiHomeStage";
import ExchangeNotesMark from "@/components/ui/ExchangeNotesMark";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import CommandDeck from "@/components/cosmic/CommandDeck";
import type { DeckLibrary } from "@/components/cosmic/DeckCapsules";
import ModeTransitionStage from "@/components/cosmic/ModeTransitionStage";
import HomeModePortal from "./HomeModePortal";
import HomeOpening from "./HomeOpening";
import HomeHangyumiKey from "./HomeHangyumiKey";
import HomeShopKey from "./HomeShopKey";
import HomeWordYumiKey from "./HomeWordYumiKey";
import { InterfaceModeProvider, useInterfaceMode } from "@/contexts/InterfaceModeContext";
import { LexiconSearchProvider, useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";

import FloatingCookieField from "./yumi/FloatingCookieField";
import HomeGatherStar from "./yumi/HomeGatherStar";
import { reviewWords } from "./yumi/reviewWords";
import useCapsuleQuestion, { type SaveAnswer } from "@/components/pet/useCapsuleQuestion";
import useCapsules from "@/hooks/pet/useCapsules";
import { FLOATING } from "@/lib/pet/capsules";
import { nextReview } from "@/lib/review/schedule";
import homeStyles from "./StandardHome.module.css";
import { HomeOrbits } from "./StandardHome";
import { onHomeSearchDismiss } from "@/lib/home/homeMoments";
import TutorialCoach from "@/components/tutorial/TutorialCoach";
import { familyFromAddress } from "@/components/family/familyReview";
import type { VocabularyItem } from "@/lib/types/app";
import EggMoment from "@/components/family/EggMoment";
import EvolutionCapsuleMount from "@/components/family/EvolutionCapsuleMount";

/* Yumi's little ones, from the address (components/family/familyReview.ts). */
familyFromAddress();

function ReviewSearch({ onAnswerChange }: { onAnswerChange: (value: boolean) => void }) {
  const [query, setQuery] = useState("");
  useEffect(() => onHomeSearchDismiss(() => {
    setQuery("");
    onAnswerChange(false);
  }), [onAnswerChange]);
  return <>
    <form onSubmit={event => event.preventDefault()} data-coach-target="search-field">
    <input aria-label="Search preview" value={query} placeholder="Search or add a word"
      onChange={event => { setQuery(event.target.value); onAnswerChange(Boolean(event.target.value)); }}
      style={{ width: "100%", height: 60, padding: "0 24px", border: "1px solid #dce3ec", borderRadius: 35, background: "white", fontSize: 16 }} />
    </form>
    {query && <div data-home-search-results="" style={{ background: "white", borderRadius: 28, padding: 28, marginTop: 20, textAlign: "left" }}>
      <small>搜尋過場預覽</small><p style={{ fontSize: 28, marginTop: 12 }}>{query}</p>
      <p>輕點 Yumi 回到主頁；拖曳她仍可打開選單。</p>
      {/* Long enough to scroll, so Yumi's reading pose can be reviewed. */}
      {Array.from({ length: 6 }, (_, i) => (
        <p key={i} style={{ marginTop: 16, lineHeight: 1.7 }}>例句 {i + 1}：I have to finish this report before the deadline. 我必須在截止日期前完成這份報告。</p>
      ))}
    </div>}
  </>;
}

/** What else the day's words are good for (Chi, 2027-01-01). */
const WAYS = { story: { ready: false, words: 6 }, sort: 1124 };

/** No account here: an answer pays what the database would, and is kept nowhere. */
const saveNothing: SaveAnswer = async (word, grade) => ({ update: nextReview(word, grade), energy: 3 });

/** The words of this review, for whichever home is shown. */
function useReviewLibrary(): DeckLibrary {
  const [items, setItems] = useState(reviewWords);
  const updateItem = useCallback((item: VocabularyItem) => setItems(rows => rows.map(row => row.id === item.id ? item : row)), []);
  return { items, updateItem, save: saveNothing };
}

/** Local geometry and selection only; the review does not load an account. */
function StandardPreview({ library }: { library: DeckLibrary }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState("");
  const [fed, setFed] = useState<string[]>([]);
  /* Search opens the real sheet, as on Home, so the tour's steps in it can
     be reviewed; the other keys only say what was chosen. */
  const { openSearch } = useLexiconSearchSheet();
  const cookies = useCapsules(library.items, { places: FLOATING, learningLanguage: "es", supportLanguage: "zh-TW" });
  const { ask, question } = useCapsuleQuestion(library);
  return <>
        <div ref={stageRef} className={`${homeStyles.surface} ${homeStyles.centre}`} style={{ position: "relative", minHeight: "100svh" }}>
          <HomeOrbits />
          <YumiRingOverlay stageRef={stageRef}
            onChooseDestination={destination => destination.action === "search" ? openSearch() : setSelected(destination.label)}
            meta={{ greeting: "Good afternoon", place: "New York", date: "Thu, October 1", time: "4:05 PM" }}
            notices={{ unread: 0, friendRequests: 0, reviewDue: 12 }}
            ways={WAYS}
            field={({ onAnswerChange }) => <ReviewSearch onAnswerChange={onAnswerChange} />}
            lines={{ primary: fed.length ? `Yumi · ${fed.length} capsules` : "Yumi is curious.", secondary: "Preview" }}>
            <div data-yumi-figure style={{ position: "absolute", width: 144, height: 144, left: "calc(50% - 72px)", top: "calc(42svh - 72px)" }}>
              <ExchangeNotesMark />
            </div>
            {/* The floor under her, as the radar pad marks it on Home, with
                Home's gold horizon on it (YumiHomeStage.module.css). */}
            <span aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, height: 1, top: "calc(42svh + 75px)", pointerEvents: "none", visibility: "visible", background: "linear-gradient(90deg, #4a90c700, #4a90c799 18%, #5aa7e6e6 50%, #4a90c799 82%, #4a90c700)", boxShadow: "0 0 8px 1px #6bb9f940" }} />
            <HomeFloor style={{ top: "calc(42svh + 75px - 30px)" }} />
            <FloatingCookieField cookies={cookies} stageRef={stageRef} ask={ask} onFeed={cookie => setFed(previous => [...previous, cookie.id])} />
            {question}
          </YumiRingOverlay>
          <HomeGatherStar />
          {selected && <output aria-live="polite" style={{ position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", zIndex: 60, padding: "10px 18px", border: "1px solid #ffffffb8", borderRadius: 20, background: "#eef5feeb", color: "#19326d", whiteSpace: "nowrap", pointerEvents: "none" }}>
            已選擇：{selected} · 手勢預覽
          </output>}
        </div>
  </>;
}

function PreviewShell({ opening }: { opening: boolean }) {
  const { isCosmic, interfaceMode, setInterfaceMode, modeTransition } = useInterfaceMode();
  const { open: searchOpen, closeSearch } = useLexiconSearchSheet();
  const library = useReviewLibrary();
  return <>
    <HomeHangyumiKey /><HomeShopKey /><HomeModePortal /><HomeWordYumiKey />{opening ? <HomeOpening review /> : null}{isCosmic ? <CommandDeck reviewDue={12} reviewLibrary={library} reviewWays={WAYS} /> : <StandardPreview library={library} />}<ModeTransitionStage />
    {/* The tour's card over this home, as if on /home. Draws nothing unless
        this browser is mid-tour, so set `yumi-coach-step` (and
        `yumi-coach-track`) in localStorage to review a step. */}
    <TutorialCoach pathname="/home" interfaceMode={interfaceMode} switching={modeTransition !== null}
      searchOpen={searchOpen} onCloseSearch={closeSearch}
      onSetMode={mode => setInterfaceMode(mode, { home: true })} onNavigate={() => {}} />
  </>;
}

function Frame({ opening, cosmic }: { opening: boolean; cosmic: boolean }) {
  return <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
    <LearningLanguageProvider initialLearningLanguage="es" initialNativeLanguage="zh-TW">
      <VocabularyProvider><LexiconSearchProvider><PreviewShell opening={opening} /><EggMoment home /><EvolutionCapsuleMount /></LexiconSearchProvider></VocabularyProvider>
    </LearningLanguageProvider>
  </InterfaceModeProvider>;
}

/** `opening`: Home's arrival after the opening plays (window.__homeOpening() again). The egg's moment
    plays from the address too: `&egg=8&needed=9&next=1` keeps one more word after a moment
    (components/family/familyReview.ts), and `window.__eggWord()` keeps another. */
export default function StandardHomeReview({ frame, opening = false, cosmic = false }: { frame: boolean; opening?: boolean; cosmic?: boolean }) {
  const [size, setSize] = useState([390, 844]);
  if (frame) return <Frame opening={opening} cosmic={cosmic} />;
  return <main style={{ padding: 16, background: "#dbdee2", minHeight: "100vh" }}>
    <h1>Precision dial · 刻度環選單預覽</h1>
    <p>拖曳功能旋轉刻度環，放手吸附，再點功能進入。點空白收起。此預覽會顯示選取結果，方便反覆試用。</p>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBlock: 12 }}>
      {[[375, 667], [390, 844], [430, 932], [1280, 900]].map(([w, h]) =>
        <button type="button" key={w} onClick={() => setSize([w, h])} aria-pressed={size[0] === w}
          style={{ padding: 10, background: size[0] === w ? "#a9daf5" : "white" }}>{w} × {h}</button>)}
    </div>
    <iframe title="Precision dial preview" src="/standard-home-review?frame=1"
      style={{ display: "block", border: "1px solid #aaa", width: size[0], height: size[1], background: "#ecf2f9" }} />
  </main>;
}
