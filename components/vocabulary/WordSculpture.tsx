"use client";

import { Headphones, History, Lasso, Minus, Plus, RotateCcw, Zap } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
} from "react";

import useSheetBodyDrag from "@/components/foundation/overlays/useSheetBodyDrag";
import WordYumiFinder from "@/components/vocabulary/WordYumiFinder";
import WordYumiList from "@/components/vocabulary/WordYumiList";
import { GrowthBar, LassoBar, QuizDone, QuizPanel, TourBar } from "@/components/vocabulary/WordYumiStudy";
import WordYumiWord from "@/components/vocabulary/WordYumiWord";
import useTranslation from "@/hooks/i18n/useTranslation";
import useListenTour from "@/hooks/useListenTour";
import useMinuteTick from "@/hooks/useMinuteTick";
import useQuickQuiz, { reviewable } from "@/hooks/useQuickQuiz";
import useVoiceInput from "@/hooks/useVoiceInput";
import useVocabulary from "@/hooks/useVocabulary";
import useWordYumiStage from "@/hooks/useWordYumiStage";
import { reducedMotion, takeFullArrival } from "@/lib/discover/newsWindDay";
import { deviceTilt, watchDeviceMotion } from "@/lib/home/deviceMotion";
import { fill, plural } from "@/lib/i18n/format";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { searchPersonal, spellAhead } from "@/lib/lexicon/personal";
import { decodeElement, decodeElements } from "@/lib/motion/pageArrival";
import { readOutbox, subscribeToOutbox } from "@/lib/offline/vocabulary";
import { sortedAs } from "@/lib/review/quickSort";
import { ROUND_CARDS } from "@/lib/review/today";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { stopSpeech } from "@/lib/speech";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";
import type { VocabularyItem, VocabularyStatus } from "@/lib/types/app";
import { addItemsToCollection, createCollection } from "@/lib/vocabulary/collections";
import { memoryOf } from "@/lib/vocabulary/wordLight";
import { buildWordSculpture, FIRST_PLACES, layAlike, matchesGroup, MAX_TILES, type SculptureGrouping } from "@/lib/vocabulary/wordSculpture";
import { sidesOf } from "@/lib/vocabulary/wordSides";
import { placeCallout } from "@/lib/vocabulary/wordYumiCallout";
import { STATUS_COLOURS } from "@/lib/vocabulary/wordYumiColours";
import { reviewChanges, snapshotOf, type StatusSnapshot } from "@/lib/vocabulary/wordYumiReturn";
import { voiceSignal, voiceStage } from "@/lib/voice/signal";
import type { Arrival, FrameInfo, SculptureScene, SculptureView } from "@/lib/yumi3d/wordSculpture";

import styles from "./WordSculpture.module.css";

/* The sea that listens (components/voice/VoiceSea.tsx), as under the
   library's search: loaded only when the room is. */
const VoiceSea = dynamic(() => import("@/components/voice/VoiceSea"), { ssr: false });

/* =========================================================
   Word Yumi's screen (Chi, 2026-11-28: 詞語雕塑)

   See your own Yumi in your words, turn her, choose a word, hear and read
   it, review its group, and come back to the same place. The stage is
   lib/yumi3d/wordSculpture.ts (loaded with three.js only when this view
   opens, held by hooks/useWordYumiStage.ts); where each word sits is
   lib/vocabulary/wordSculpture.ts.

   Touch: a drag of more than 8px turns her and never opens a word on
   release; two fingers zoom about the point between them and never choose a
   word; once near, a drag moves along her; a tap chooses the card under it.
   Turning has limits and stops. Everything can also be done from the list
   below the stage, which holds every word of the view and is the keyboard's
   way through; where the stage cannot be drawn, the list is the view, and
   the quiz and the listen tour are still there.

   The second pass (Chi, 2026-11-29: 更酷更科幻):
   - she arrives as a cyclone of her own words that condenses into her,
     the outside first and the eye last; the controls round the stage are
     let go by the same wind as she forms (once a day in full, then short;
     the way back from a review only settles, she is already standing);
   - a tap locks onto a word: a reticle closes on it, the camera turns and
     comes in, its neighbours step aside, lines grow to the rest of its
     group, and its card unfolds out of the little card on her body;
   - a scan passes down her when she forms and when the filter changes;
   - back from a review, what the review changed turns over in a wave from
     her eye, and is said in words for anyone not watching;
   - and it is heard, where the interface's sounds are on.

   The third pass (Chi, the same day: 我覺得可以做的更好; chose 材質與光,
   手機版面, 進場更震撼, the eye following the finger and the tilt, every
   effect on phones too):
   - the arrival gathers into a core of light and bursts out onto the
     cyclone; when she forms, a shockwave runs out and the stage shakes;
   - her eye looks at the reader's finger, or follows the phone's tilt
     where the reader turned that on (Settings; lib/home/deviceMotion.ts
     never asks for it);
   - each group's name floats beside her while she is seen whole; a tap on
     it filters by it;
   - on a phone the chosen word is a sheet risen from the foot of the
     screen, short until it is pulled up, and the stage keeps the word in
     sight above it; nothing has to be scrolled to.

   The fourth (Chi, 2026-12-31: 第一個字就有完整的 Yumi · 亮度就是記憶 · 所有
   的字都在她身上, with what a look over the room had found):
   - under her stands how many of her places are lit, how many words are
     remembered well and how many are fading; it took the place of the
     readouts nobody could read (U 228 · I 17 · O 55, the angle);
   - the keys that filter carry the colours of how far a word has come, and
     are their legend: one set of colours on her, in the keys, in the list
     and in the word's panel (lib/vocabulary/wordYumiColours.ts);
   - the search stands at the top and is never covered; while a phone's
     keyboard is up, what it finds are keys under it, and the word's sheet
     waits;
   - the quiz (hooks/useQuickQuiz.ts) asks today's cards as every other
     screen counts them, lights each word up as it is answered, and keeps
     every answer at once: until then, closing the room half way had Home
     ask the same words again;
   - the listen tour (hooks/useListenTour.ts) goes on from the last word
     heard, through all of them;
   - Esc goes back one step at a time (`back`), and out of the room only
     when nothing is open in it.
   ========================================================= */

const DRAG_PX = 8;
const STATE_KEY = "exchange-notes:word-yumi";
/** What a phone's search finds, as keys under it. */
const FOUND_KEYS = 12;
/** The filter for words due today, beside the groups'. */
const DUE = "due";
const STATUSES: readonly VocabularyStatus[] = ["new", "learning", "mastered"];
const STATUS_NUMBER = { new: 0, learning: 1, mastered: 2 } as const;

type Rows = {
  collections: Array<{ id: string; name: string; emoji: string | null }>;
  members: Array<{ collection_id: string; vocabulary_item_id: string }>;
};

type Saved = {
  owner: string;
  filter: string | null;
  selected: string | null;
  view: SculptureView;
  at: number;
  /** How the view's words stood when the reader left for a review: for the status wave. */
  statuses?: StatusSnapshot;
};

/** What the window round the room asks of it. */
export type WordYumiHandle = {
  /** One step back out of what is open in the room; false when nothing is. */
  back(): boolean;
};

type LassoState = {
  selected: string[];
  busy: boolean;
  error: boolean;
  done: string | null;
  /** The collection just made for them: a second try after a failure puts them in this one, not in another of its name. */
  made: { id: string; name: string } | null;
};

function readSaved(owner: string | null): Saved | null {
  if (!owner || typeof window === "undefined") return null;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(STATE_KEY) ?? "null") as Saved | null;
    // Another account's place is never restored, and an old one is not either.
    if (!saved || saved.owner !== owner || Date.now() - saved.at > 2 * 60 * 60 * 1000) {
      window.sessionStorage.removeItem(STATE_KEY);
      return null;
    }
    return saved;
  } catch {
    return null;
  }
}

/** Scrambled in (lib/motion/pageArrival.ts), unless reduced motion asks for nothing to move. */
const scramble = (element: Element | null, delayMs = 0, text?: string) => {
  if (!(element instanceof HTMLElement) || reducedMotion()) return;
  decodeElement(element, { delayMs, text });
};
/** Whether a point is inside a polygon (the lasso). */
const inside = (x: number, y: number, polygon: ReadonlyArray<readonly [number, number]>) => {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) hit = !hit;
  }
  return hit;
};

/* Phones and narrow windows: the chosen word is a sheet, not a side column. */
const NARROW = "(max-width: 1023px)";
const watchNarrow = (change: () => void) => {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const isNarrow = () => window.matchMedia(NARROW).matches;
/** A share of the stage a sheet, or a phone's keyboard, may take from her: the rest is hers. */
const MOST_COVERED = { sheet: 0.6, keyboard: 0.72 };
const byNewest = (a: VocabularyItem, b: VocabularyItem) => Date.parse(b.created_at) - Date.parse(a.created_at) || (a.id < b.id ? -1 : 1);

export default function WordSculpture({
  items,
  library,
  rows,
  learningLanguage,
  supportLanguage,
  from,
  cosmic,
  ready = true,
  loading = false,
  arrival: arrivalOverride,
  onCollectionsChanged,
  handle,
}: {
  /** The view's words: in the learning language or translated into it. */
  items: readonly VocabularyItem[];
  /** The whole library, for review counts (a review takes words by their own language). */
  library: readonly VocabularyItem[];
  rows: Rows | null;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
  /** Where the view was opened from: a review started here comes back to it. */
  from: "home" | "vocabulary";
  cosmic: boolean;
  /** The words and their collections are in: she is laid once, with all of it. */
  ready?: boolean;
  /** The library is still on its way: having no words says nothing yet. */
  loading?: boolean;
  /** For the review page only: how she arrives, instead of today's choice. */
  arrival?: Arrival;
  /** Words were added to a collection here (the lasso): read the collections again. */
  onCollectionsChanged?: () => void;
  handle?: Ref<WordYumiHandle>;
}) {
  const { t, locale } = useTranslation();
  const copy = t.wordYumi;
  const statuses = t.vocabulary.search.statuses;
  const { refresh, updateItem } = useVocabulary();
  const owner = library[0]?.user_id ?? null;
  const saved = useMemo(() => readSaved(owner), [owner]);

  const [filter, setFilter] = useState<string | null>(saved?.filter ?? null);
  const [selected, setSelected] = useState<string | null>(saved?.selected ?? null);
  /*
   * The way back from a review: the place remember() kept (filter, word,
   * angle), restored once. The reader's id may only be known after the view
   * opens (the library still loading, on a link from the review page), so
   * this follows `saved` rather than reading it only at the start.
   */
  const [restored, setRestored] = useState<Saved | null>(saved);
  if (saved && restored !== saved) {
    setRestored(saved);
    setFilter(saved.filter);
    setSelected(saved.selected);
  }
  const [query, setQuery] = useState("");
  /** The search field has the reader's fingers. */
  const [typing, setTyping] = useState(false);
  const [growth, setGrowth] = useState<{ value: number; playing: boolean } | null>(null);
  const [lasso, setLasso] = useState<LassoState | null>(null);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  /* Set once the library has been read again after a review: the wave can run. */
  const [refreshedFor, setRefreshedFor] = useState<Saved | null>(null);
  const narrow = useSyncExternalStore(watchNarrow, isNarrow, () => false);
  /* The phone's sheet is pulled up for this word (a new word starts short). */
  const [expandedFor, setExpandedFor] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fieldRef = useRef<HTMLInputElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const reticleInner = useRef<HTMLSpanElement | null>(null);
  /* The lock-on's callout (Chi, 2026-12-01: 準星連線＋側邊資訊框): a line of
     light from the locked card to a panel beside it, following it as she
     turns, so the word is always read where it is, never a blank strip. */
  const calloutRef = useRef<HTMLDivElement | null>(null);
  const calloutBoxRef = useRef<HTMLDivElement | null>(null);
  /** The panel's own size, told by the browser as it changes. */
  const calloutSize = useRef<{ width: number; height: number } | null>(null);
  const holdCalloutBox = useCallback((element: HTMLDivElement) => {
    calloutBoxRef.current = element;
    const observer = new ResizeObserver(() => {
      calloutSize.current = { width: element.offsetWidth, height: element.offsetHeight };
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      calloutBoxRef.current = null;
      calloutSize.current = null;
    };
  }, []);
  const leaderRef = useRef<SVGPathElement | null>(null);
  const leaderDotRef = useRef<SVGCircleElement | null>(null);
  const liveRef = useRef<HTMLParagraphElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef(new Map<string, HTMLButtonElement>());
  const keysRef = useRef<HTMLDivElement | null>(null);
  /* Where the names may not go (the keys), and the stage's size: read once per size. */
  const layoutRef = useRef<{ width: number; height: number; keep: Array<{ l: number; r: number; t: number; b: number }> } | null>(null);
  /** CSS px at the foot of the stage under the sheet or the keyboard. */
  const coveredRef = useRef(0);
  const waved = useRef(false);

  /* Words still waiting to reach the server are shown as such, never as saved. */
  useEffect(() => {
    let alive = true;
    const read = () =>
      void readOutbox()
        .then((mutations) => {
          if (!alive) return;
          const ids = new Set<string>();
          for (const mutation of mutations) if (mutation.kind === "insert") ids.add(mutation.item.id);
          setPending((now) => (now.size === ids.size && [...ids].every((id) => now.has(id)) ? now : ids));
        })
        .catch(() => {});
    read();
    const stop = subscribeToOutbox(read);
    return () => {
      alive = false;
      stop();
    };
  }, []);

  const grouping = useMemo<SculptureGrouping>(
    () => ({
      collections: (rows?.collections ?? []).map((collection) => ({
        key: collection.id,
        name: collection.name,
        emoji: collection.emoji ?? undefined,
        itemIds: (rows?.members ?? []).filter((member) => member.collection_id === collection.id).map((member) => member.vocabulary_item_id),
      })),
      categoryNames: copy.kinds as Record<string, string>,
    }),
    [rows, copy.kinds],
  );

  /* ---- the quick quiz, and the words as they stand with its answers on them ---- */
  const { quiz, words, byId, start: startRound, reveal, grade, close: closeQuiz } = useQuickQuiz({
    items,
    keep: updateItem,
    onAnswer: (to, was) => {
      if (to.status === "mastered" && was.status !== "mastered") interfaceSounds.reward();
      else interfaceSounds.tap();
    },
  });
  const asking = quiz !== null && !quiz.done;

  /* ---- what the stage reports, written straight to the DOM (no render per frame) ---- */
  const arrivalKind = useRef<Arrival>("none");
  const onFrame = (info: FrameInfo) => {
    const reticle = reticleRef.current;
    if (reticle) {
      if (info.lock) {
        reticle.dataset.on = "true";
        reticle.style.transform = `translate3d(${info.lock.x}px, ${info.lock.y}px, 0)`;
        reticle.style.setProperty("--lock-size", `${Math.round(info.lock.size + 14)}px`);
      } else reticle.dataset.on = "false";
    }
    /* Nothing is measured here once it is known: read after a write, it has the page laid out again on every frame. */
    const stage = stageRef.current;
    if (stage && !layoutRef.current) {
      const keep = [keysRef.current]
        .filter((element): element is HTMLDivElement => Boolean(element))
        .map((element) => ({ l: element.offsetLeft, r: element.offsetLeft + element.offsetWidth, t: element.offsetTop, b: element.offsetTop + element.offsetHeight }));
      layoutRef.current = { width: stage.clientWidth, height: stage.clientHeight, keep };
    }
    const layout = layoutRef.current;
    const callout = calloutRef.current;
    const box = calloutBoxRef.current;
    const panel = calloutSize.current;
    if (callout && box) {
      const place = info.lock && layout && panel ? placeCallout(info.lock, { width: layout.width, height: layout.height - coveredRef.current }, panel) : null;
      callout.dataset.on = place ? "true" : "false";
      if (place) {
        box.style.transform = `translate3d(${Math.round(place.x)}px, ${Math.round(place.y)}px, 0)`;
        leaderRef.current?.setAttribute("d", place.path);
        leaderDotRef.current?.setAttribute("cx", place.from[0].toFixed(1));
        leaderDotRef.current?.setAttribute("cy", place.from[1].toFixed(1));
      }
    }
    /* Each group's name, where the stage says, inside it, clear of the keys,
       and never over a name already placed. */
    const shown: Array<{ l: number; r: number; t: number; b: number }> = [...(layout?.keep ?? [])];
    const seen = new Set<string>();
    for (const label of [...info.labels].sort((a, b) => b.alpha - a.alpha)) {
      const element = labelRefs.current.get(label.key);
      if (!element) continue;
      seen.add(label.key);
      if (!element.dataset.w) {
        element.dataset.w = String(element.offsetWidth);
        element.dataset.h = String(element.offsetHeight);
      }
      const w = Number(element.dataset.w);
      const h = Number(element.dataset.h);
      const x = layout ? Math.min(Math.max(label.x, w / 2 + 6), layout.width - w / 2 - 6) : label.x;
      const y = layout ? Math.min(Math.max(label.y, h / 2 + 6), layout.height - h / 2 - 6) : label.y;
      const place = { l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 };
      const covered = shown.some((other) => place.l < other.r + 4 && place.r > other.l - 4 && place.t < other.b + 2 && place.b > other.t - 2);
      const alpha = covered ? 0 : label.alpha;
      element.style.transform = `translate3d(${Math.round(place.l)}px, ${Math.round(place.t)}px, 0)`;
      element.style.opacity = alpha.toFixed(2);
      element.dataset.on = alpha > 0.4 ? "true" : "false";
      if (alpha > 0.4 && !element.dataset.decoded) {
        element.dataset.decoded = "true";
        scramble(element.querySelector("[data-label-name]"));
      }
      if (alpha > 0.05) shown.push(place);
    }
    for (const [key, element] of labelRefs.current) {
      if (seen.has(key)) continue;
      element.style.opacity = "0";
      element.dataset.on = "false";
    }
  };

  /* Landing sounds, gathered so a crowd of cards is a patter, not a din. */
  const landing = useRef({ count: 0, at: 0 });
  const onLand = useCallback((count: number) => {
    const at = performance.now();
    landing.current.count += count;
    if (at - landing.current.at < 45) return;
    interfaceSounds.land(landing.current.count, cosmic);
    landing.current = { count: 0, at };
  }, [cosmic]);
  const sceneRef = useRef<SculptureScene | null>(null);
  const { engine, scene, state: drawn, canvasKey, retry } = useWordYumiStage({
    canvas: canvasRef,
    cosmic,
    view: saved?.view ?? null,
    events: {
      onFrame,
      onLand,
      onTurn: onLand,
      /* The core bursts: a rush, and the cyclone's wind begins. */
      onBurst: () => {
        interfaceSounds.warp();
        interfaceSounds.whirl(arrivalKind.current === "cyclone" ? 2.8 : 1.5);
      },
      /* She has formed: the shockwave (a thud, the stage shaking), then the scan. */
      onFormed: () => {
        interfaceSounds.formed(cosmic);
        interfaceSounds.thud(1);
        const stage = stageRef.current;
        if (stage && !reducedMotion() && typeof stage.animate === "function") {
          stage.animate(
            [
              { transform: "translate3d(0, 0, 0)" },
              { transform: "translate3d(-4px, 3px, 0)" },
              { transform: "translate3d(4px, -2px, 0)" },
              { transform: "translate3d(-3px, -2px, 0)" },
              { transform: "translate3d(2px, 2px, 0)" },
              { transform: "translate3d(-1px, 0, 0)" },
              { transform: "translate3d(0, 0, 0)" },
            ],
            { duration: 340, easing: "ease-out" },
          );
        }
        window.setTimeout(() => {
          if (!sceneRef.current) return;
          sceneRef.current.scan(1000);
          interfaceSounds.scan();
        }, 420);
      },
      onResize: () => {
        layoutRef.current = null;
      },
    },
  });
  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  /* ---- what goes by the clock: what is due, how bright each word is ---- */
  const minute = useMinuteTick();
  // minute: words fall due, and dim, while the room is open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { now, today, lights, strong, week } = useMemo(() => memoryOf(words, reviewable), [words, minute]);
  const dueIds = useMemo(() => new Set(today.cards.map((item) => item.id)), [today]);

  /* The filter: a group, how far a word has come, or the words due today. What a quiz
     is asking stays lit whatever its answers have made of it. */
  const asked = quiz?.words;
  const inRound = useMemo(() => new Set(asked), [asked]);
  const matches = useCallback(
    (item: VocabularyItem) => inRound.has(item.id) || (filter === DUE ? dueIds.has(item.id) : matchesGroup(item, filter, grouping)),
    [inRound, filter, dueIds, grouping],
  );
  const matching = useMemo(() => words.filter(matches), [words, matches]);
  /* A filter with nothing left in it lets go: the last word due was answered, its collection
     is gone. She went dark, with an empty list under her (2026-12-31). */
  if (filter !== null && ready && !quiz && matching.length === 0 && (rows !== null || !filter.startsWith("c:"))) setFilter(null);

  /* Where each word lies on her. An answer changes a word, not its place: laid out again only for other words. */
  const [laid, setLaid] = useState(words);
  if (laid !== words && !layAlike(laid, words, learningLanguage)) setLaid(words);
  /* A word past the stage's budget is brought onto it when it is chosen; nothing else re-lays on a tap. */
  const guest = laid.length > MAX_TILES ? selected : null;
  const sculpture = useMemo(
    () => (engine && ready ? buildWordSculpture(laid, learningLanguage, grouping, engine.YUMI_SHAPE, guest) : null),
    [engine, ready, laid, learningLanguage, grouping, guest],
  );
  const tileIndex = useMemo(() => new Map((sculpture?.tiles ?? []).map((tile, index) => [tile.id, index])), [sculpture]);

  /*
   * Standing already, on the way back from a review: the controls the
   * cyclone lets go of are there from the first paint. With nothing to draw
   * on, the list is the view, and they are there at once too.
   */
  useLayoutEffect(() => {
    if (rootRef.current && (saved || reducedMotion() || arrivalOverride === "none" || arrivalOverride === "settle")) rootRef.current.dataset.arrival = "none";
    // Read once: how she arrives is settled as she is laid.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (drawn !== "on" && rootRef.current) rootRef.current.dataset.arrival = "none";
  }, [drawn]);

  /* A place that arrived after the stage was made; and once used, it is spent. */
  useEffect(() => {
    if (!saved) return;
    if (saved.view) scene?.setView(saved.view, true);
    try {
      window.sessionStorage.removeItem(STATE_KEY);
    } catch {
      // Nothing was kept.
    }
    // Once for each place, not again for a stage built again: that one stands as the last did.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  /* Her cards. The first time, she arrives: chosen here, when all of her is known. The way
     back from a review settles, reduced motion has none, and otherwise today's first visit
     has the full cyclone and the rest a short one. Built again, she only settles. */
  const standing = useRef<{ scene: SculptureScene; words: ReadonlyMap<string, boolean> } | null>(null);
  const laidAnew = useRef(0);
  const arrived = useRef(false);
  const stopDecoding = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!scene || !sculpture) return;
    if (scene.setTiles(sculpture)) laidAnew.current += 1;
    if (standing.current?.scene === scene) return;
    standing.current = { scene, words: new Map(sculpture.tiles.map((tile) => [tile.id, pending.has(tile.id)])) };
    const again = arrived.current;
    arrived.current = true;
    const kind: Arrival = reducedMotion() ? "none"
      : again ? "settle"
        : arrivalOverride ?? (saved || sculpture.tiles.length === 0 ? "settle" : takeFullArrival(new Date(), "word-yumi") ? "cyclone" : "cyclone-short");
    arrivalKind.current = kind;
    scene.arrive(kind);
    const root = rootRef.current;
    if (!root || again) return;
    const cyclone = kind === "cyclone" || kind === "cyclone-short";
    const ms = kind === "cyclone" ? 2800 : 1500;
    root.style.setProperty("--wy-ms", `${ms}ms`);
    // The pieces round her are let go as the outside of her condenses: after the core and the first of the wind.
    const first = kind === "cyclone" ? 750 + ms * 0.42 : 360 + ms * 0.4;
    const step = kind === "cyclone" ? 38 : 22;
    root.style.setProperty("--wy-delay", `${Math.round(first)}ms`);
    // Below a phone's screen or past its side (the list, the far groups), a piece is there already:
    // nobody would see it come, and two thirds of them cost her frames as she forms.
    const away = (element: Element) => {
      const { left, top } = element.getBoundingClientRect();
      return left >= window.innerWidth || top >= window.innerHeight;
    };
    const orderOf = (piece: HTMLElement | null) => Number(piece?.style.getPropertyValue("--i") || 0);
    const pieces = Array.from(root.querySelectorAll<HTMLElement>("[data-condense]"));
    const still = new Set(pieces.filter(away));
    // Every word round her scrambled in as it arrives (Chi: 文字應該一樣要亂碼開場動畫), all measured
    // before any is put in (decodeElements), and before the wind has hold of the piece it is on.
    if (!reducedMotion()) {
      stopDecoding.current = decodeElements(Array.from(root.querySelectorAll<HTMLElement>("[data-scramble]")).filter((element) => !away(element)).map((element) => {
        const order = orderOf(element.closest<HTMLElement>("[data-condense]"));
        // In the cyclone nothing round her is on the screen before the wind lets go of it.
        return { element, delayMs: cyclone ? first + order * step + 90 : order * 18, unseen: cyclone };
      }));
    }
    still.forEach((piece) => { piece.style.animation = "none"; });
    root.dataset.arrival = cyclone ? kind : "none";
    if (!cyclone) return;
    // Once she has formed and the last piece is in, what mounts later (a filtered list) just appears.
    const last = Math.max(0, ...pieces.filter((piece) => !still.has(piece)).map(orderOf));
    window.setTimeout(() => root.isConnected && (root.dataset.arrival = "done"), Math.max(ms + 900, first + last * step + 700));
    // The core gathering: a low hum rising (the wind starts at the burst).
    interfaceSounds.scan();
    // Read only for the first arrival; later changes are the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, sculpture]);

  /* The reader has begun before the wind is over: what is still on its way is there at once. A row
     brought in by a filter, or moved by one, waited its turn unseen, and the list was empty for two seconds. */
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root?.dataset.arrival?.startsWith("cyclone")) return;
    root.dataset.arrival = "done";
    stopDecoding.current();
  }, [filter, query]);

  /* How far each word has come: a card whose word an answer brought further turns over, there and then. */
  const turned = useRef<{ scene: SculptureScene; sculpture: typeof sculpture; statuses: VocabularyStatus[] } | null>(null);
  useEffect(() => {
    if (!scene || !sculpture) return;
    const last = turned.current;
    const before = last?.scene === scene && last.sculpture === sculpture ? last.statuses : sculpture.tiles.map((tile) => tile.status);
    const now = sculpture.tiles.map((tile) => byId.get(tile.id)?.status ?? tile.status);
    now.forEach((status, index) => {
      if (status !== before[index]) scene.setTileStatus(index, STATUS_NUMBER[status], STATUS_NUMBER[before[index]]);
    });
    turned.current = { scene, sculpture, statuses: now };
  }, [scene, sculpture, byId]);

  /* Words joining, or reaching the server: settled into place once, without re-laying the rest. */
  useEffect(() => {
    if (!scene || !sculpture) return;
    const before = standing.current?.scene === scene ? standing.current.words : null;
    const now = new Map<string, boolean>();
    sculpture.tiles.forEach((tile, index) => {
      const waiting = pending.has(tile.id);
      now.set(tile.id, waiting);
      if (before && !waiting && (!before.has(tile.id) || before.get(tile.id))) scene.settle(index);
    });
    standing.current = { scene, words: now };
    scene.setPending(sculpture.tiles.map((tile) => (pending.has(tile.id) ? 1 : 0)));
  }, [scene, sculpture, pending]);

  /* How well each word is remembered now is how brightly it shines (Chi, 2026-12-31: 亮度就是記憶). */
  useEffect(() => {
    if (scene && sculpture) scene.setLights(sculpture.tiles.map((tile) => lights.get(tile.id) ?? 0));
  }, [scene, sculpture, lights]);

  /* When each was saved, for the growth timeline; and due today (a frame in the due colour). */
  const timeline = useMemo(() => {
    const times = words.map((item) => Date.parse(item.created_at) || 0).sort((a, b) => a - b);
    return { times, first: times[0] ?? 0, last: times[times.length - 1] ?? 0 };
  }, [words]);
  useEffect(() => {
    if (!scene || !sculpture) return;
    const span = timeline.last - timeline.first;
    scene.setExtras(
      sculpture.tiles.map((tile) => (dueIds.has(tile.id) ? 1 : 0)),
      sculpture.tiles.map((tile) => (span > 0 ? ((Date.parse(byId.get(tile.id)?.created_at ?? "") || 0) - timeline.first) / span : 1)),
    );
  }, [scene, sculpture, dueIds, byId, timeline]);

  /* The filter dims the rest in place, lifts what it keeps, and a scan passes to show them. */
  const filterSeen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!scene || !sculpture) return;
    scene.setMatch(
      sculpture.tiles.map((tile) => {
        const item = byId.get(tile.id);
        return item && matches(item) ? 1 : 0;
      }),
      filter !== null,
    );
    if (filterSeen.current !== undefined && filterSeen.current !== filter) {
      scene.scan(700);
      interfaceSounds.scan();
    }
    filterSeen.current = filter;
  }, [scene, sculpture, filter, byId, matches]);

  /* Her eye follows the phone's tilt, where the reader turned that on in Settings (never asked for here). */
  useEffect(() => {
    if (!scene) return;
    const stop = watchDeviceMotion();
    const onTilt = () => {
      if (deviceTilt.live) scene.tilt(deviceTilt.x, deviceTilt.y);
    };
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    return () => {
      window.removeEventListener("deviceorientation", onTilt);
      stop();
    };
  }, [scene]);

  /* ---- the listen tour ---- */
  const { tour, start: startListening, next: nextHeard, toggle: toggleTour, stop: stopTour } = useListenTour({
    owner,
    say: (id) => {
      const item = byId.get(id);
      if (!item) return null;
      const said = sidesOf(item, learningLanguage, supportLanguage);
      return [
        { text: said.word, lang: getLanguage(said.wordLang).speechTag },
        ...(said.answer ? [{ text: said.answer, lang: getLanguage(said.answerLang).speechTag }] : []),
      ];
    },
  });
  const touring = tour !== null;

  /* ---- the lock-on: what the quiz asks, what the tour says, or what the reader chose ---- */
  const current = asking ? quiz.words[quiz.index] : tour ? tour.words[tour.index] : selected;
  const selectedIndex = current ? tileIndex.get(current) ?? null : null;
  const locked = useRef<{ scene: SculptureScene; index: number | null; laid: number } | null>(null);
  useEffect(() => {
    if (!scene || !sculpture) return;
    // Only when it is another card, or she was laid anew: locked again, it would start over at every answer.
    const last = locked.current;
    if (last?.scene === scene && last.index === selectedIndex && last.laid === laidAnew.current) return;
    locked.current = { scene, index: selectedIndex, laid: laidAnew.current };
    if (selectedIndex !== null || last?.index !== null) scene.setSelected(selectedIndex);
  }, [scene, sculpture, selectedIndex]);

  /* The reticle closes on the chosen card: from wide and turned, onto it;
     on a phone the lock is felt too, a short tap (Android; iOS gives none). */
  useEffect(() => {
    const inner = reticleInner.current;
    if (!inner || selectedIndex === null || reducedMotion() || typeof inner.animate !== "function") return;
    navigator.vibrate?.(9);
    inner.getAnimations().forEach((animation) => animation.cancel());
    inner.animate(
      cosmic
        ? [
            { transform: "scale(2.6) rotate(45deg)", opacity: 0 },
            { transform: "scale(1.5) rotate(20deg)", opacity: 1, offset: 0.45 },
            { transform: "scale(1) rotate(0deg)", opacity: 1 },
          ]
        : [
            { transform: "scale(2.1)", opacity: 0 },
            { transform: "scale(0.92)", opacity: 1, offset: 0.7 },
            { transform: "scale(1)", opacity: 1 },
          ],
      { duration: cosmic ? 420 : 520, easing: cosmic ? "steps(6, end)" : "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
    );
  }, [selectedIndex, cosmic]);

  /* Where the reader is, kept for the way back from a review, with how each word stood. */
  const remember = () => {
    if (!owner) return;
    try {
      const view = scene?.view() ?? saved?.view ?? { yaw: 0, pitch: 0, zoom: 1 };
      const state: Saved = { owner, filter, selected, view, at: Date.now(), statuses: snapshotOf(words, null) };
      window.sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Private mode: the way back opens the view fresh.
    }
  };

  /* Back from a review: read the library again, then turn over what the review changed. */
  useEffect(() => {
    if (!saved?.statuses) return;
    let alive = true;
    void refresh()
      .catch(() => {})
      .finally(() => alive && setRefreshedFor(saved));
    return () => {
      alive = false;
    };
  }, [saved, refresh]);
  useEffect(() => {
    if (!scene || !sculpture || !refreshedFor?.statuses || waved.current) return;
    waved.current = true;
    const { changed, reviewed } = reviewChanges(refreshedFor.statuses, words);
    const changes = changed
      .map((entry) => ({ index: tileIndex.get(entry.id) ?? -1, from: STATUS_NUMBER[entry.from] }))
      .filter((entry) => entry.index >= 0);
    const pulses = reviewed.map((id) => tileIndex.get(id) ?? -1).filter((index) => index >= 0);
    scene.wave(changes, pulses);
    if (changes.length + pulses.length > 0) interfaceSounds.scan();
    if (liveRef.current && changed.length > 0) liveRef.current.textContent = plural(changed.length, locale, copy.waveOne, copy.wave);
  }, [refreshedFor, scene, sculpture, words, tileIndex, locale, copy.wave, copy.waveOne]);

  /* ---- the study tools (Chi, 2026-11-29: 真正能實用), one at a time ---- */
  const growthValue = useRef(1);
  const closeGrowth = () => {
    growthValue.current = 1;
    scene?.setGrowth(1);
    setGrowth(null);
  };
  const lassoPath = useRef<SVGPolylineElement | null>(null);
  const lassoPoints = useRef<Array<[number, number]>>([]);
  const drawLasso = () => lassoPath.current?.setAttribute("points", lassoPoints.current.map(([x, y]) => `${x},${y}`).join(" "));
  const closeLasso = () => {
    lassoPoints.current = [];
    drawLasso();
    scene?.setLassoed([]);
    setLasso(null);
  };
  /** One thing at a time: what is open gives way to what is being opened. */
  const putAway = () => {
    if (touring) stopTour();
    if (growth) closeGrowth();
    if (lasso) closeLasso();
  };
  const clear = () => {
    putAway();
    setSelected(null);
    setQuery("");
    fieldRef.current?.blur();
  };
  const choose = (id: string | null) => {
    if (id) putAway();
    if (id && id !== selected && tileIndex.has(id)) interfaceSounds.lock();
    setSelected(id);
  };

  const startQuiz = (ids: readonly string[]) => {
    stopSpeech();
    clear();
    startRound(ids);
  };

  /* Through all that is shown, in the order the words lie along her; those not on her come last. */
  const startTour = () => {
    clear();
    const along = (sculpture?.tiles ?? []).map((tile) => tile.id);
    const all = [...along, ...words.filter((item) => !tileIndex.has(item.id)).sort(byNewest).map((item) => item.id)];
    const kept = new Set(matching.map((item) => item.id));
    startListening(all.filter((id) => kept.has(id)), all);
  };

  const moveGrowth = (value: number) => {
    growthValue.current = value;
    scene?.setGrowth(value);
    setGrowth((now) => (now ? { value, playing: false } : now));
  };
  const playing = Boolean(growth?.playing);
  useEffect(() => {
    if (!playing || !scene) return;
    let raf = 0;
    let last = performance.now();
    let shown = last;
    if (growthValue.current >= 1) growthValue.current = 0;
    const step = (time: number) => {
      const value = Math.min(1, growthValue.current + (time - last) / 6000);
      last = time;
      growthValue.current = value;
      scene.setGrowth(value);
      if (time - shown > 90 || value >= 1) {
        shown = time;
        setGrowth((now) => (now ? { value, playing: value < 1 } : now));
      }
      if (value < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, scene]);
  const growthAt = timeline.first + (growth?.value ?? 1) * (timeline.last - timeline.first);

  /* The lasso: drawn round words, then put in a collection or quizzed. */
  const startLasso = () => {
    stopSpeech();
    clear();
    setLasso({ selected: [], busy: false, error: false, done: null, made: null });
  };
  const finishLasso = () => {
    const polygon = lassoPoints.current;
    lassoPoints.current = [];
    drawLasso();
    if (!scene || !sculpture || polygon.length < 3) return;
    const flags = scene.projectAll().map((place) => (place.facing && inside(place.x, place.y, polygon) ? 1 : 0));
    scene.setLassoed(flags);
    const picked = sculpture.tiles.filter((_, index) => flags[index]).map((tile) => tile.id);
    if (picked.length > 0) interfaceSounds.lock();
    setLasso((now) => (now ? { ...now, selected: picked, done: null, error: false } : now));
  };
  /** Puts what it caught in a collection: one there already, or a new one of this name. */
  const addLassoTo = async (collection: { id: string; name: string } | { create: string }) => {
    if (!lasso || lasso.busy) return;
    setLasso({ ...lasso, busy: true, error: false, done: null });
    try {
      const supabase = createClient();
      let into = "id" in collection ? collection : lasso.made?.name === collection.create ? lasso.made : null;
      if (!into && "create" in collection) {
        const user = await getSessionUser(supabase);
        if (!user) throw new Error("Not signed in.");
        const { id } = await createCollection(supabase, user.id, collection.create, "📚");
        const made = { id, name: collection.create };
        into = made;
        setLasso((now) => (now ? { ...now, made } : now));
      }
      if (!into) return;
      await addItemsToCollection(supabase, into.id, lasso.selected);
      const name = "create" in collection ? `📚 ${into.name}` : into.name;
      setLasso((now) => (now ? { ...now, busy: false, done: fill(copy.lasso.added, { count: String(lasso.selected.length), name }) } : now));
      onCollectionsChanged?.();
    } catch (error) {
      console.error(error);
      setLasso((now) => (now ? { ...now, busy: false, error: true } : now));
    }
  };

  /* ---- the search: a word typed, or said, is flown to ---- */
  const needle = query.trim();
  const found = useMemo(() => {
    if (!needle) return [...matching].sort(byNewest);
    // Out of all of them, best first; what the filter keeps before the rest.
    const hits = searchPersonal(words, needle, words.length);
    return filter === null ? hits : [...hits.filter(matches), ...hits.filter((item) => !matches(item))];
  }, [needle, matching, words, filter, matches]);
  /* Spelt out ahead, once she has come: the first letter is then answered as fast as the next. */
  useEffect(() => spellAhead(words, 4000), [words]);
  const flyToBest = useEffectEvent(() => {
    putAway();
    setSelected(found[0]?.id ?? null);
  });
  useEffect(() => {
    if (!needle) return;
    const timer = window.setTimeout(() => flyToBest(), 260);
    return () => window.clearTimeout(timer);
  }, [needle]);
  const search = useCallback(
    (text: string) => {
      stopTour();
      setQuery(text);
    },
    [stopTour],
  );
  const voice = useVoiceInput({ lang: getLanguage(learningLanguage).speechTag, onResult: search, onCaption: search });
  const onTyping = (on: boolean) => {
    setTyping(on);
    if (!on) return;
    stopTour();
    if (narrow) scrollRef.current?.scrollTo({ top: 0 });
  };
  /* A phone's fingers are on its keyboard, or its microphone is open: what is found is keys
     under the field, and she shows where it is; its sheet comes up once they are done. */
  const seeking = narrow && (typing || voice.listening);

  /*
   * She listens with the reader (Chi, 2026-11-29: 眼睛看麥克風＋字卡隨聲波動):
   * while the search's microphone is open, her eye turns to the key that
   * was pressed and the voice's level rings out over her cards. The level
   * is what the voice meters write every frame (lib/voice/signal.ts),
   * pulses per word heard on a phone.
   */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!scene || !canvas || !voice.listening) return;
    const box = canvas.getBoundingClientRect();
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const mic = voiceStage.mic ? { x: voiceStage.mic.x - box.left, y: voiceStage.mic.y - box.top } : null;
      scene.setVoice(voiceSignal.level, mic);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      scene.setVoice(null);
    };
  }, [voice.listening, scene]);

  /* ---- touch: a drag turns her, or moves along her once near; two fingers zoom; a tap chooses ---- */
  const gesture = useRef({
    pointers: new Map<number, { x: number; y: number }>(),
    from: { x: 0, y: 0 },
    moved: false,
    multi: false,
    drawing: false,
    /** This press only put the keyboard away. */
    leaving: false,
    hold: 0,
    pinch: null as { x: number; y: number; apart: number } | null,
  });
  const lassoOn = lasso !== null;
  /** Where a pointer is on the canvas (CSS px). */
  const onCanvas = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const pinchOf = (g: typeof gesture.current) => {
    const [a, b] = [...g.pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const g = gesture.current;
    const at = onCanvas(event);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    g.pointers.set(event.pointerId, at);
    if (g.pointers.size > 1) {
      window.clearTimeout(g.hold);
      g.drawing = false;
      g.multi = true;
      g.pinch = pinchOf(g);
      return;
    }
    g.from = at;
    g.moved = false;
    g.multi = false;
    g.leaving = typing;
    if (typing) fieldRef.current?.blur();
    if (lassoOn) {
      // Drawing round words: one finger draws, nothing turns.
      g.drawing = true;
      lassoPoints.current = [[at.x, at.y]];
      drawLasso();
    } else if (!quiz && !tour && !g.leaving) {
      // Held still for a moment: the lasso, drawn from here.
      window.clearTimeout(g.hold);
      g.hold = window.setTimeout(() => {
        if (g.moved || g.multi || g.pointers.size !== 1) return;
        navigator.vibrate?.(12);
        startLasso();
        g.drawing = true;
        lassoPoints.current = [[at.x, at.y]];
        drawLasso();
      }, 450);
    }
  };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const g = gesture.current;
    const at = onCanvas(event);
    // Her eye looks at the finger (or the mouse), pressed or not.
    scene?.lookAt(at);
    const last = g.pointers.get(event.pointerId);
    if (!last) return;
    g.pointers.set(event.pointerId, at);
    if (g.drawing && g.pointers.size === 1) {
      const previous = lassoPoints.current[lassoPoints.current.length - 1];
      if (!previous || Math.hypot(at.x - previous[0], at.y - previous[1]) > 4) {
        lassoPoints.current.push([at.x, at.y]);
        drawLasso();
      }
      g.moved = true;
      return;
    }
    if (g.pointers.size >= 2) {
      // What lies between the fingers stays between them, spread or carried along.
      const pinch = pinchOf(g);
      if (g.pinch) {
        scene?.zoomBy(pinch.apart / g.pinch.apart, pinch);
        scene?.panBy(pinch.x - g.pinch.x, pinch.y - g.pinch.y);
      }
      g.pinch = pinch;
      g.moved = true;
      return;
    }
    if (!g.moved && Math.hypot(at.x - g.from.x, at.y - g.from.y) > DRAG_PX) {
      g.moved = true;
      window.clearTimeout(g.hold);
    }
    if (!g.moved || !scene) return;
    if (scene.near()) scene.panBy(at.x - last.x, at.y - last.y);
    else scene.rotateBy(at.x - last.x, at.y - last.y);
  };
  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const g = gesture.current;
    window.clearTimeout(g.hold);
    if (event.pointerType !== "mouse") scene?.lookAt(null);
    const wasTap = g.pointers.size === 1 && !g.moved && !g.multi && !g.leaving;
    g.pointers.delete(event.pointerId);
    if (g.pointers.size < 2) g.pinch = null;
    if (g.drawing) {
      g.drawing = false;
      finishLasso();
      return;
    }
    // While the quiz or the tour runs, they choose the word.
    if (!wasTap || quiz || tour) return;
    const at = onCanvas(event);
    const index = scene?.pick(at.x, at.y) ?? null;
    choose(index === null ? null : sculpture?.tiles[index]?.id ?? null);
  };
  const onPointerCancel = (event: PointerEvent<HTMLCanvasElement>) => {
    const g = gesture.current;
    window.clearTimeout(g.hold);
    g.drawing = false;
    g.pointers.delete(event.pointerId);
    g.pinch = null;
  };

  /* A wheel or a trackpad zooms about the cursor; it never scrolls the page under the stage. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !scene) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = canvas.getBoundingClientRect();
      // Two fingers spread on a trackpad come as a wheel with ctrl, in much smaller steps.
      const rate = (event.ctrlKey ? 0.01 : 0.0015) * (event.deltaMode === 1 ? 16 : 1);
      scene.zoomBy(Math.exp(-event.deltaY * rate), { x: event.clientX - box.left, y: event.clientY - box.top });
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [scene]);

  const resetView = () => {
    if (engine) scene?.setView(engine.HOME_VIEW);
  };
  const onStageKey = (event: KeyboardEvent<HTMLCanvasElement>) => {
    if (!scene) return;
    const step = 40;
    const go = (dx: number, dy: number) => (scene.near() ? scene.panBy(-dx, -dy) : scene.rotateBy(dx, dy));
    const keys: Record<string, () => void> = {
      ArrowLeft: () => go(-step, 0),
      ArrowRight: () => go(step, 0),
      ArrowUp: () => go(0, -step),
      ArrowDown: () => go(0, step),
      "+": () => scene.zoomBy(1.25),
      "=": () => scene.zoomBy(1.25),
      "-": () => scene.zoomBy(0.8),
      "0": resetView,
    };
    const act = keys[event.key];
    if (!act || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    act();
  };

  /* ---- the word locked onto: its panel beside it, and its card ---- */
  const chosen = current ? byId.get(current) : undefined;
  const sides = useMemo(() => (chosen ? sidesOf(chosen, learningLanguage, supportLanguage) : null), [chosen, learningLanguage, supportLanguage]);
  const tile = selectedIndex !== null ? sculpture?.tiles[selectedIndex] : undefined;
  const linked = useMemo(() => {
    const group = tile && sculpture?.groups.find((entry) => entry.key === tile.group);
    return group ? { count: group.shown - 1, group } : null;
  }, [tile, sculpture]);
  /** The word whose card is open, a quiz's included: beside her, or on a phone over the foot of the stage. */
  const opened = chosen && !seeking ? chosen.id : null;
  const expanded = opened !== null && expandedFor === opened;

  const [card, setCard] = useState<HTMLElement | null>(null);
  /* Its panel on the stage: decoded, and its line drawn out to it. */
  useLayoutEffect(() => {
    const box = calloutBoxRef.current;
    if (!current || !box || reducedMotion() || typeof box.animate !== "function") return;
    scramble(box.querySelector("[data-callout-word]"), 40);
    scramble(box.querySelector("[data-callout-meaning]"), 120);
    box.animate(
      [
        { opacity: 0, clipPath: "inset(0 0 100% 0 round 14px)" },
        { opacity: 1, clipPath: "inset(0 0 0% 0 round 14px)" },
      ],
      { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    leaderRef.current?.animate([{ strokeDashoffset: 240 }, { strokeDashoffset: 0 }], { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [current]);
  /* Its card unfolds out of the little card on her body (or, chosen from the list, rises into
     place). One that stays from word to word, a tour's or a quiz's, only changes its words. */
  const unfolded = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const again = unfolded.current === card;
    unfolded.current = card;
    if (!card || !opened || reducedMotion() || typeof card.animate !== "function") return;
    scramble(card.querySelector("[data-quiz-word]"), 80);
    scramble(card.querySelector("[data-scramble-word]"), 60);
    scramble(card.querySelector("[data-scramble-meaning]"), 140);
    // On a phone, the stage is brought fully into view above the sheet.
    if (narrow) scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    if (again) return;
    const canvas = canvasRef.current;
    const point = selectedIndex !== null && canvas ? scene?.project(selectedIndex) : null;
    let from = "translate3d(0, 14px, 0) scale(0.96)";
    if (point && canvas) {
      const stage = canvas.getBoundingClientRect();
      const rect = card.getBoundingClientRect();
      const dx = stage.left + point.x - (rect.left + rect.width / 2);
      const dy = stage.top + point.y - (rect.top + rect.height / 2);
      from = `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0) scale(0.14)`;
    }
    card.animate(
      cosmic
        ? [
            { transform: from, opacity: 0, clipPath: "inset(0 0 0 0 round 22px)" },
            { transform: "none", opacity: 1, clipPath: "inset(47% 0 47% 0 round 22px)", offset: 0.5 },
            { transform: "none", opacity: 1, clipPath: "inset(0 0 0 0 round 22px)" },
          ]
        : [
            { transform: `perspective(900px) ${from} rotateX(70deg)`, opacity: 0 },
            { transform: "perspective(900px) translate3d(0, 0, 0) scale(1.02) rotateX(-8deg)", opacity: 1, offset: 0.62 },
            { transform: "perspective(900px) none", opacity: 1 },
          ],
      { duration: cosmic ? 460 : 560, easing: cosmic ? "cubic-bezier(0.2, 0.8, 0.2, 1)" : "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    // Once for each word opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, opened]);

  /* What lies over the foot of the stage, the phone's sheet or its keyboard: she moves up,
     and fits in what is left, so the word stays in sight. */
  useEffect(() => {
    const stage = stageRef.current;
    const root = rootRef.current;
    const scroller = scrollRef.current;
    if (!root || !scroller) return;
    const sheet = narrow ? card : null;
    const keyboard = narrow && typing ? window.visualViewport : null;
    const measure = () => {
      // Where the sheet rests, whatever is moving it just now.
      const sheetTop = sheet ? sheet.offsetTop : Infinity;
      const keyboardTop = keyboard ? keyboard.offsetTop + keyboard.height : Infinity;
      if (stage && scene) {
        const box = stage.getBoundingClientRect();
        const most = box.height * (keyboardTop < sheetTop ? MOST_COVERED.keyboard : MOST_COVERED.sheet);
        coveredRef.current = Math.max(0, Math.min(most, box.bottom - Math.min(sheetTop, keyboardTop)));
        scene.setInset(coveredRef.current);
      }
      root.style.setProperty("--sheet-h", `${sheet?.offsetHeight ?? 0}px`);
    };
    measure();
    if (!sheet && !keyboard) return;
    const observer = new ResizeObserver(measure);
    if (stage) observer.observe(stage);
    if (sheet) observer.observe(sheet);
    scroller.addEventListener("scroll", measure, { passive: true });
    keyboard?.addEventListener("resize", measure);
    keyboard?.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", measure);
      keyboard?.removeEventListener("resize", measure);
      keyboard?.removeEventListener("scroll", measure);
    };
  }, [scene, narrow, card, typing]);

  /* The sheet moves when the sheet is dragged, anywhere on it (Chi, 2026-11-29: 只要拉該視窗就可以展開):
     up to show all of the word, down to show less, then to let it go. Its grip is a tap. */
  const letGo = () => (touring ? stopTour() : choose(null));
  useSheetBodyDrag(card, {
    enabled: narrow && opened !== null && !quiz,
    canGrow: !expanded,
    onRelease: (step) => {
      if (step === "up") setExpandedFor(opened);
      else if (step === "down") {
        if (expanded) setExpandedFor(null);
        else letGo();
      }
    },
  });

  /* ---- one step back, for Esc (components/vocabulary/WordYumiOverlay.tsx) ---- */
  const back = () => {
    if (quiz) closeQuiz();
    else if (tour) stopTour();
    else if (growth) closeGrowth();
    else if (lasso) closeLasso();
    else if (query) setQuery("");
    else if (selected) setSelected(null);
    else return false;
    return true;
  };
  useImperativeHandle(handle, () => ({ back }));

  /* The list is drawn again only when its words are: what it calls stays the same. */
  const latestChoose = useRef(choose);
  useEffect(() => {
    latestChoose.current = choose;
  });
  const onRow = useCallback((id: string) => latestChoose.current(id), []);

  /* ---- what is said under her ---- */
  const number = (value: number) => value.toLocaleString(locale);
  const lit = sculpture?.shown ?? words.length;
  const places = Math.max(lit, FIRST_PLACES);
  const onHer = useMemo(() => found.filter((item) => !sculpture || tileIndex.has(item.id)).length, [found, sculpture, tileIndex]);
  const nextAt = chosen?.next_review_at ? Date.parse(chosen.next_review_at) : NaN;
  const putAside = chosen && sortedAs(chosen) === "later";
  const comesBackIn = putAside ? t.quickSort.choices.later.label
    : Number.isFinite(nextAt)
    ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(Math.max(0, Math.round((nextAt - now) / 86_400_000)), "day")
    : null;
  const accuracy = chosen && (chosen.review_count ?? 0) > 0 ? Math.round(((chosen.correct_count ?? 0) / (chosen.review_count ?? 1)) * 100) : null;
  const growthLabel = fill(copy.growth.at, {
    date: new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric" }).format(new Date(growthAt)),
    count: number(timeline.times.filter((time) => time <= growthAt + 1).length),
  });

  const empty = ready && !loading && words.length === 0;
  const round = Math.min(ROUND_CARDS, today.cards.length);
  const more = Math.min(ROUND_CARDS, quiz?.rest.length ?? 0);
  const colours = STATUS_COLOURS[cosmic ? "cosmic" : "standard"];
  let condense = 0;
  const piece = () => ({ "data-condense": "", style: { "--i": condense++ } as CSSProperties });
  const toggleFilter = (key: string) => setFilter(filter === key ? null : key);
  const tourBar = tour ? (
    <TourBar index={tour.index} total={tour.words.length} paused={tour.paused} onToggle={toggleTour} onNext={nextHeard} onStop={stopTour} />
  ) : null;

  return (
    <div
      ref={rootRef}
      className={styles.view}
      data-cosmic={cosmic ? "true" : "false"}
      data-arrival="waiting"
      data-sheet={narrow && card ? "true" : "false"}
      style={{ "--wy-new": colours.new, "--wy-learning": colours.learning, "--wy-mastered": colours.mastered, "--wy-due": colours.due } as CSSProperties}
    >
      {/* While the search listens, the sea at the foot of the screen moves with the voice. */}
      <VoiceSea phase={voice.phase} />
      {empty ? null : (
        <div className={styles.toolbar} inert={quiz !== null}>
          <WordYumiFinder
            query={query}
            onQuery={search}
            onTyping={onTyping}
            onDone={() => fieldRef.current?.blur()}
            voice={voice}
            cosmic={cosmic}
            field={fieldRef}
            piece={piece()}
          />
          {narrow && needle ? (
            <div className={styles.filters} role="group" aria-label={copy.matches} data-found="">
              {found.slice(0, FOUND_KEYS).map((item) => {
                const its = sidesOf(item, learningLanguage, supportLanguage);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={styles.chip}
                    aria-pressed={selected === item.id}
                    // The field is left by the tap itself, not by the press before it: that moved the key from under the finger.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      choose(item.id);
                      fieldRef.current?.blur();
                    }}
                  >
                    <span className={styles.dot} data-status={item.status} aria-hidden="true" />
                    <span lang={getLanguage(its.wordLang).speechTag}>{its.word}</span>
                    {its.answer ? <small className={styles.gloss} lang={getLanguage(its.answerLang).speechTag}>{its.answer}</small> : null}
                  </button>
                );
              })}
              {found.length === 0 ? <p className={styles.nothing} role="status">{fill(copy.nothingFound, { query: needle })}</p> : null}
            </div>
          ) : (
            <div className={styles.filters} role="group" aria-label={copy.filterLabel}>
              <button type="button" className={styles.chip} aria-pressed={filter === null} onClick={() => setFilter(null)} {...piece()}>
                <span data-scramble="">{copy.all}</span>
              </button>
              {dueIds.size > 0 ? (
                <button type="button" className={styles.chip} aria-pressed={filter === DUE} onClick={() => toggleFilter(DUE)} {...piece()}>
                  <span className={styles.dueDot} aria-hidden="true" />
                  <span data-scramble="">{fill(copy.due, { count: number(dueIds.size) })}</span>
                </button>
              ) : null}
              {/* How far a word has come, in the colours her cards have: they filter, and say what a colour means. */}
              {STATUSES.filter((status) => words.some((item) => item.status === status)).map((status) => (
                <button key={status} type="button" className={styles.chip} aria-pressed={filter === `s:${status}`} onClick={() => toggleFilter(`s:${status}`)} {...piece()}>
                  <span className={styles.dot} data-status={status} aria-hidden="true" />
                  <span data-scramble="">{statuses[status]}</span>
                </button>
              ))}
              {(sculpture?.groups ?? []).map((group) => (
                <button key={group.key} type="button" className={styles.chip} aria-pressed={filter === group.key} onClick={() => toggleFilter(group.key)} {...piece()}>
                  {group.emoji ? `${group.emoji} ` : ""}
                  <span data-scramble="">{group.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div ref={scrollRef} className={styles.scroll}>
        <div className={styles.layout}>
          <div className={styles.stageColumn}>
            {drawn === "none" ? (
              <div className={styles.fallback} role="status">
                <p>{copy.fallback}</p>
                <button type="button" className={styles.chip} onClick={retry}>{copy.retry}</button>
              </div>
            ) : (
              <div ref={stageRef} className={styles.stage} data-stage="" data-drawn={drawn}>
                <canvas
                  key={canvasKey}
                  ref={canvasRef}
                  className={styles.canvas}
                  tabIndex={0}
                  role="img"
                  aria-label={plural(lit, locale, copy.stageLabelOne, copy.stageLabel)}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerCancel}
                  onPointerLeave={() => scene?.lookAt(null)}
                  onKeyDown={onStageKey}
                />
                {/* Taken back by the system: the list is the view until it is given again. */}
                {drawn === "lost" ? (
                  <div className={styles.lost} role="status">
                    <p>{copy.lost}</p>
                    <button type="button" className={styles.chip} onClick={retry}>{copy.retry}</button>
                  </div>
                ) : null}
                {/* Each group's name beside her, placed by the stage on every frame; a tap filters by it. */}
                {(sculpture?.groups ?? []).map((group) => (
                  <button
                    key={group.key}
                    ref={(element) => {
                      if (element) labelRefs.current.set(group.key, element);
                      else labelRefs.current.delete(group.key);
                    }}
                    type="button"
                    className={styles.groupLabel}
                    data-on="false"
                    aria-pressed={filter === group.key}
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => toggleFilter(group.key)}
                  >
                    {group.emoji ? <span aria-hidden="true">{group.emoji}</span> : null}
                    <span data-label-name="">{group.name}</span>
                    <i>{group.shown}</i>
                  </button>
                ))}
                {lasso ? (
                  <svg className={styles.lassoLayer} aria-hidden="true">
                    <polyline ref={lassoPath} points="" />
                  </svg>
                ) : null}
                {/* The lock-on's reticle, placed by the stage on every frame. */}
                <div ref={reticleRef} className={styles.reticle} data-on="false" aria-hidden="true">
                  <span ref={reticleInner} className={styles.reticleInner}>
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                  {cosmic && chosen ? <span className={styles.reticleLabel}>{copy.lock}</span> : null}
                </div>
                {/* The callout: a line of light to a panel beside the locked word.
                    What it says the card says too, for a screen reader. A quiz has none: it would tell. */}
                {chosen && sides && !quiz ? (
                  <div ref={calloutRef} className={styles.callout} data-on="false" aria-hidden="true">
                    <svg className={styles.leader}>
                      <path ref={leaderRef} d="" />
                      <circle ref={leaderDotRef} r="2.5" />
                    </svg>
                    <div ref={holdCalloutBox} className={styles.calloutBox} data-status={chosen.status}>
                      <i className={styles.calloutCorner} />
                      <div key={chosen.id}>
                        <p className={styles.calloutWord} lang={getLanguage(sides.wordLang).speechTag} data-callout-word="">{sides.word}</p>
                        {sides.answer ? <p className={styles.calloutMeaning} lang={getLanguage(sides.answerLang).speechTag} data-callout-meaning="">{sides.answer}</p> : null}
                      </div>
                      <div className={styles.calloutFacts}>
                        <span className={styles.calloutStatus}>
                          <span className={styles.dot} data-status={chosen.status} />
                          {statuses[chosen.status]}
                        </span>
                        {comesBackIn ? <span>{comesBackIn}</span> : null}
                        {accuracy !== null ? (
                          <span className={styles.calloutRing} style={{ "--acc": accuracy } as CSSProperties}>
                            {accuracy}%
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}
                {empty ? (
                  <div className={styles.empty}>
                    <p>{copy.empty}</p>
                    <Link href="/vocabulary?widgetAction=add-word" className={styles.emptyAction}>
                      {copy.emptyAction}
                    </Link>
                  </div>
                ) : null}
                <div ref={keysRef} className={styles.stageKeys}>
                  <button type="button" className={styles.key} aria-label={copy.reset} title={copy.reset} onClick={resetView} {...piece()}>
                    <RotateCcw size={15} aria-hidden="true" />
                  </button>
                  <button type="button" className={styles.key} aria-label={copy.zoomOut} onClick={() => scene?.zoomBy(0.8)} {...piece()}>
                    <Minus size={15} aria-hidden="true" />
                  </button>
                  <button type="button" className={styles.key} aria-label={copy.zoomIn} onClick={() => scene?.zoomBy(1.25)} {...piece()}>
                    <Plus size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
            {/* How much of her is lit, and how much of that is remembered (Chi, 2026-12-31). */}
            <div className={styles.readouts} {...piece()}>
              <p className={styles.lit}>
                <span data-scramble="">
                  {lit < FIRST_PLACES ? fill(copy.lit, { count: number(lit), total: number(places) }) : fill(copy.litAll, { count: number(lit) })}
                </span>
                {lit < FIRST_PLACES ? <i className={styles.litBar} style={{ "--lit": lit / places } as CSSProperties} aria-hidden="true" /> : null}
              </p>
              {strong + today.review > 0 ? (
                <p className={styles.memory}>
                  <span data-light="strong">{fill(copy.strong, { count: number(strong) })}</span>
                  <span data-light="fading">{fill(copy.fading, { count: number(today.review) })}</span>
                </p>
              ) : null}
            </div>
            {/* The study tools (Chi, 2026-11-29: 真正能實用): one bar at a time. A phone's tour has its keys in the word's sheet, which lies over this. */}
            {empty ? null : quiz || (tour && narrow) ? <div className={styles.tools} /> : tour ? tourBar : growth ? (
              <GrowthBar
                value={growth.value}
                label={growthLabel}
                week={week}
                mastered={words.filter((item) => item.status === "mastered").length}
                playing={growth.playing}
                onChange={moveGrowth}
                onTogglePlay={() => setGrowth({ ...growth, playing: !growth.playing })}
                onClose={closeGrowth}
              />
            ) : lasso ? (
              <LassoBar
                count={lasso.selected.length}
                collections={rows?.collections ?? []}
                busy={lasso.busy}
                error={lasso.error}
                done={lasso.done}
                onAdd={(id) => {
                  const collection = rows?.collections.find((entry) => entry.id === id);
                  if (collection) void addLassoTo({ id, name: `${collection.emoji ? `${collection.emoji} ` : ""}${collection.name}` });
                }}
                onCreate={(name) => void addLassoTo({ create: name })}
                onQuiz={() => startQuiz(lasso.selected)}
                onCancel={closeLasso}
              />
            ) : (
              <div className={styles.tools} {...piece()}>
                <button type="button" className={`${styles.tool} ${styles.toolMain}`} disabled={round === 0} onClick={() => startQuiz(today.cards.map((item) => item.id))} data-quiz-start="">
                  <Zap size={14} aria-hidden="true" />
                  <span data-scramble="">{round > 0 ? fill(copy.quiz.start, { count: number(round) }) : copy.quiz.none}</span>
                </button>
                <button type="button" className={styles.tool} disabled={words.length === 0} onClick={startTour}>
                  <Headphones size={14} aria-hidden="true" />
                  <span data-scramble="">{copy.tour.start}</span>
                </button>
                {/* What is done on her needs her. */}
                {drawn === "on" ? (
                  <>
                    <button
                      type="button"
                      className={styles.tool}
                      onClick={() => {
                        clear();
                        setGrowth({ value: 1, playing: false });
                      }}
                    >
                      <History size={14} aria-hidden="true" />
                      <span data-scramble="">{copy.growth.open}</span>
                    </button>
                    <button type="button" className={styles.tool} onClick={startLasso}>
                      <Lasso size={14} aria-hidden="true" />
                      <span data-scramble="">{copy.lasso.start}</span>
                    </button>
                  </>
                ) : null}
              </div>
            )}
            {/* What a review changed, said for anyone not watching the wave. */}
            <p ref={liveRef} className={styles.live} role="status" aria-live="polite" />
          </div>

          <div className={styles.side}>
            {quiz || (opened && chosen && sides) ? (
              <section
                key={quiz ? `quiz-${quiz.id}` : touring ? "tour" : opened}
                ref={setCard}
                className={styles.card}
                aria-label={sides?.word ?? copy.quiz.finish}
                data-expanded={expanded || !narrow || quiz ? "true" : "false"}
              >
                {quiz?.done ? (
                  <QuizDone count={quiz.answered} mastered={quiz.mastered} more={more} onMore={() => startQuiz(quiz.rest)} onFinish={closeQuiz} />
                ) : quiz && chosen && sides ? (
                  <QuizPanel
                    key={quiz.index}
                    item={chosen}
                    sides={sides}
                    index={quiz.index}
                    total={quiz.words.length}
                    revealedAt={quiz.revealedAt}
                    saving={quiz.saving}
                    error={quiz.error}
                    onReveal={reveal}
                    onGrade={(given) => void grade(given)}
                    onStop={closeQuiz}
                  />
                ) : chosen && sides ? (
                  <WordYumiWord
                    item={chosen}
                    sides={sides}
                    library={library}
                    rows={rows}
                    learningLanguage={learningLanguage}
                    supportLanguage={supportLanguage}
                    waiting={pending.has(chosen.id)}
                    linked={linked}
                    door={from === "home" ? "word-yumi-home" : "word-yumi"}
                    grip={
                      narrow ? (
                        <button
                          type="button"
                          className={styles.grip}
                          aria-label={expanded ? copy.sheetLess : copy.sheetMore}
                          aria-expanded={expanded}
                          onClick={() => setExpandedFor(expanded ? null : opened)}
                        />
                      ) : null
                    }
                    tools={narrow ? tourBar : null}
                    onClose={letGo}
                    onLeave={remember}
                  />
                ) : null}
              </section>
            ) : null}

            {/* Its meanings would answer a quiz. */}
            {asking || empty ? null : (
              <WordYumiList
                words={found}
                shown={onHer}
                current={current}
                pending={pending}
                sought={needle}
                learningLanguage={learningLanguage}
                supportLanguage={supportLanguage}
                firstPiece={condense}
                onChoose={onRow}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
