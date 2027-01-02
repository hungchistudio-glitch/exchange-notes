"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { BELOW_OFFSET } from "@/hooks/home/useRiseClearOfCoach";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { callEvolution } from "@/components/family/evolveCall";
import { ENERGY_PER_REVIEWED_WORD } from "@/lib/shop/energy";
import { familyIsGrowing, metFriends, useFamily } from "@/lib/shop/family";
import { useBesideHer } from "@/lib/shop/besideHer";
import { useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import { useOptionalInterfaceMode } from "@/contexts/InterfaceModeContext";
import type { CSSProperties, ReactNode } from "react";

import TodaysWays from "@/components/home/TodaysWays";
import type { TodaysWays as Ways } from "@/hooks/home/useTodaysWays";
import PrecisionDial from "./PrecisionDial";
import { leaseInlineStyles } from "@/lib/ui/inlineStyleLease";
import {
  announceHomeMoment,
  dismissHomeSearch,
  onHomeReturnRequest,
} from "@/lib/home/homeMoments";
import { COACH_STEPS } from "@/components/tutorial/TutorialCoach";
import { getCoachStep, getShownTip } from "@/lib/home/tutorialCoach";
import { setYumiRingState } from "@/lib/home/yumiRing";
import { openMicGuide, voiceSignal, voiceStage } from "@/lib/voice/signal";
import { coveredWhole, makeHomeYumi, onRestingBeat, RESTLESS_EVENTS, RESTLESS_FOR_MS, sendAheadFor } from "@/lib/yumi3d/prepareWhenIdle";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";
import { createFloorFloat, rippleFloorUnder, tellLittleOnes, type FloorRippleDetail } from "@/lib/home/floorRipple";
import type { YumiFeeling } from "@/lib/home/yumiFeel";

type FeelModule = typeof import("@/lib/home/yumiFeel");
const CALM: YumiFeeling = { gaze: null, lean: 0, dizzy: false };
import {
  hasParkedYumiScene,
  parkYumiScene,
  relayedOptions,
  takeParkedYumiScene,
  type YumiSceneRelay,
} from "@/lib/yumi3d/sceneCache";


import styles from "./YumiRingOverlay.module.css";

/* Up close, the notes of her little ones, and the egg (Chi, 2026-12-10):
   after the home is drawn, never with it. Its code is sent for beside her
   scene's, when the home mounts (Chi, 2026-12-19: 程式一次載完); only drawing
   it waits for her first frame. */
const loadFamily = () => import("@/components/family/HomeFamily");
const HomeFamily = lazy(loadFamily);

/* =========================================================
   Yumi, and the ring she opens

   One fixed full-viewport canvas. At rest she sits in the home stage's
   figure slot and scrolls with it; pulling her eye flies her to the middle
   of the viewport at full size and opens the ring around her.

   Why a ring of seven and not the dock's six: the dock is 單字 / 訊息 /
   首頁 / 搜尋 / 探索 / 設定, and 首頁 is not here because Yumi is home —
   the dock is the only route to /home in the whole app, so whatever
   replaces it has to carry that. The two additions are the sections the
   app built and left with no key at all: 筆記, reachable only from one
   "view all" link on this very screen, and the pronunciation lab, eight
   routes deep behind a home module.

   This is Standard Mode only. Cosmic Mode keeps its Command Deck and its
   dock exactly as they are.
   ========================================================= */

type Spoke = {
  key: string;
  label: string;
  href?: string;
  /** Search is a sheet, not a route — see ProtectedNav for the same note. */
  action?: "search";
  badge?: number;
  name?: string;
  icon: React.ReactNode;
};

const ICON = {
  words: (
    <>
      <path d="M12 7.5v13" />
      <path d="M3 5h5.5A3.5 3.5 0 0 1 12 8.5 3.5 3.5 0 0 1 15.5 5H21v13h-5.5a3.5 3.5 0 0 0-3.5 3 3.5 3.5 0 0 0-3.5-3H3z" />
    </>
  ),
  notes: (
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M15 3v4h4" />
      <path d="M9.5 12.5h5M9.5 16h3" />
    </>
  ),
  speech: (
    <>
      <path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.4" />
      <path d="m20 20-4.4-4.4" />
    </>
  ),
  review: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v14.5H6.5A2.5 2.5 0 0 0 4 20z" />
      <path d="M9.2 8.6h5.6M9.2 12h3.4" />
    </>
  ),
  messages: <path d="M21 11.6a8.4 8.4 0 0 1-12.8 7.4L3 20.5l1.6-4.8A8.4 8.4 0 1 1 21 11.6z" />,
  discover: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="m14.8 9.2-1.9 4.4-4.4 1.9 1.9-4.4z" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5" />
    </>
  ),
} as const;

/**
 * Her radius on screen, in CSS pixels, at rest and with the ring open.
 *
 * At rest she was 96px across, inherited from the slot she used to occupy in
 * a stage with ten modules under it. She is the screen now, so she is sized
 * like it: 144 across, a little over a third of the narrowest phone's width.
 * The open radius is unchanged — that one is set against the ring's own
 * geometry, which is verified, and she does not need to be larger once seven
 * keys are out around her.
 */
const REST_RADIUS = 72;
/** The ice of the Standard paper's lacquer, in her reflection (warm gold until 2026-12-05). */
const STANDARD_LACQUER = 0xbfd6ec;
const OPEN_RADIUS = 86;

/*
 * Where she goes while she is answering, and how small she gets.
 *
 * A dictionary entry is 600px tall and the room under her at rest is 334 on a
 * 390-wide phone and 245 on a 375 — so at rest the answer's own save key sits
 * below the bottom of a screen that cannot scroll. Lifting her to a fifth of
 * the way down and taking her to a 48px radius turns that into 565px, which
 * is a page you can read rather than a card you can see the top of.
 *
 * She does not leave: she is the one being asked, and a question whose
 * listener walks off screen is a different screen.
 */
const ANSWER_HEIGHT = 0.2;
const ANSWER_RADIUS = 48;

/*
 * Reading down a long answer, she makes room (Chi, 2026-11-30: 往下滑看完整
 * 的翻譯時，上面 yumi 應該要變小). Over the column's first COLLAPSE_SCROLL
 * pixels of scroll she shrinks to READING_RADIUS and rises to READING_TOP,
 * the field and the answer rise with her, and the gap between her and the
 * field closes; all of it follows the finger, and scrolling back to the top
 * undoes it. The field stays, stuck to the column's top, a little smaller.
 */
const COLLAPSE_SCROLL = 120;
const READING_RADIUS = 24;
const READING_TOP = 78;
const READING_OFFSET = 46;
/* The search bar fades away over the same scroll (the field's form,
   YumiRingOverlay.module.css). */

/*
 * Where she sits while the reader is typing or reading an answer, in pixels
 * from the top of the layer.
 *
 * It was always 20% of the layer's height, and the layer is the *layout*
 * viewport, which does not shrink when a phone keyboard opens. With the
 * keyboard up on an 844px iPhone, 20% put her eye at 169px and the field
 * well below that — and the answer column ran on underneath the keyboard.
 *
 * So the height is taken from what is actually visible: never lower than
 * it used to be, and with a keyboard up, a quarter of the visible height —
 * floored at ANSWER_TOP_FLOOR so she clears the status bar and notch.
 */
const ANSWER_TOP_FLOOR = 120;

export function visibleBottom(layerHeight: number) {
  const viewport = typeof window !== "undefined" ? window.visualViewport : null;
  if (!viewport) return layerHeight;
  return Math.min(layerHeight, viewport.offsetTop + viewport.height);
}

export function answerAnchorY(
  layerHeight: number,
  visible = visibleBottom(layerHeight),
) {
  return Math.max(
    ANSWER_TOP_FLOOR,
    Math.min(layerHeight * ANSWER_HEIGHT, visible * 0.24),
  );
}

/*
 * One motion from rest to the search (Chi, 2026-10-02: "一次滑到定位").
 *
 * Recorded on an iPhone home-screen app: tapping the field pushed the whole
 * screen up — Yumi half off the top — and it then took nearly three seconds
 * to come back. Two things did that together.
 *
 * At rest the field sits where the keyboard is about to be, so iOS, seeing a
 * field it believes the keyboard will cover, scrolled the page to reveal it;
 * and the correction that put the page back was animated by the document's
 * `scroll-behavior: smooth` and restarted on every scroll event, so it
 * crawled. The correction is instant now (see the keyboard lock below). The
 * reveal is avoided rather than corrected: a tap on the field focuses a
 * stand-in input that is already in view, so the keyboard rises with nothing
 * to reveal; she and the column glide up together; and the real field takes
 * the focus once it is above where the keyboard will be (HANDOFF_MS).
 *
 * Her flight is an exponential ease at GLIDE_RATE (lib/yumi3d/scene.ts); the
 * column under her uses the same rate, so the field travels with her rather
 * than jumping ahead of her.
 */
const GLIDE_RATE = 7;
/** Where the field has cleared any keyboard: well inside her glide. */
const HANDOFF_MS = 200;
/*
 * What a phone keyboard leaves of the screen, for placing her before it has
 * arrived: about 56% on a 390x844 iPhone with the suggestion bar, a little
 * more on larger ones. Replaced by the real figure once it has settled.
 */
const KEYBOARD_VISIBLE_SHARE = 0.56;
/** How long the visible height must hold still before it counts. */
const VIEWPORT_SETTLE_MS = 180;
/** Air between the tour's card and the top of her, while she answers. */
const COACH_CLEARANCE = 10;
/** Going home from a search: the card's fade, then the whole return. */
const RETURN_FADE_MS = 140;
const RETURN_SETTLE_MS = 520;

/** The air under the page; her column's own offset below the eye is
 *  BELOW_OFFSET (hooks/home/useRiseClearOfCoach.ts, which needs it too). */
const BELOW_AIR = 24;


/**
 * How far the keys sit from her centre once the ring is out.
 *
 * 132 is the tuned value and it stands on any phone with room for it. What
 * follows is what happens when there is not.
 *
 * Eight equal steps put two keys on the horizontal axis, at exactly ±R, so
 * the ring is at its widest possible: 2R + a key = 326px. A 320px screen
 * cannot hold that. Seven was 319.4px, which is to say seven was already out
 * of room and nobody had measured it.
 *
 * Two things fix it together. Turning the whole ring an eighth of a turn
 * moves those two keys off the axis, taking the widest points to ±R·cos(π/8)
 * and the span to 306px. And the radius itself gives way on a narrow screen
 * rather than the layout breaking. MIN_RING_RADIUS is the floor where the
 * keys would start to crowd her open silhouette; at 375 — the narrowest phone
 * the app supports — the measured radius is 131.5, so the floor never binds.
 */
const RING_RADIUS = 132;

/** An eighth of a turn, so no key sits on the widest part of the circle. */
const RING_ROTATION = Math.PI / 8;

/**
 * Her open radius (86) plus half a key (31) plus air. Below this the keys
 * sit on her face. It is a floor, not a working value: above the panel
 * threshold the measured radius never reaches it.
 */
const MIN_RING_RADIUS = 123;

/** Room for a key on each side of the ring, plus a margin. */
const RING_MARGIN = 24;

function ringRadiusFor(width: number) {
  return Math.max(
    MIN_RING_RADIUS,
    Math.min(RING_RADIUS, (width - SPOKE_SIZE - RING_MARGIN * 2) / 2 / Math.cos(RING_ROTATION)),
  );
}

/**
 * The key's widest part — its label, not its disc.
 *
 * The disc is 62. The label under it is allowed to be wider, because
 * "Impostazioni" and "Vocabolario" do not fit inside 62 at any size a person
 * can read: clamped to the disc they broke mid-word into "Vocabolari / o".
 * The geometry has to reserve the wider number or the outermost keys run off
 * the screen.
 */
const SPOKE_SIZE = 84;

/*
 * There is no list form of this ring.
 *
 * One was written — eight keys stacking into a panel below 360px — and it
 * never worked for a single frame: it was applied on width alone rather than
 * only while the ring was out, so its panel chrome drew on the collapsed home
 * screen; its `!important` transform overrode the per-frame one that is the
 * only thing placing this element on her eye, so it sat in the viewport's
 * corner; and `.ring` is zero-height, which the panel never overrode, so the
 * box had no height to show anything in. Type-checked, linted, tested, and
 * broken on every phone narrower than 360px.
 *
 * It is gone rather than repaired because the width it existed for is not a
 * width the app supports: 375 is the narrowest phone in use, and at 375 the
 * measured radius comes out at 131.5 — the tuned value, untouched. The clamp
 * below is what remains, and it is a floor that never binds above 375.
 */



/* How long the scene gets before the dock is brought back as a rescue. Long
   enough that a slow phone finishes first and nobody sees a dock; short
   enough that a device which is never going to manage it is not left on a
   screen it cannot leave. */
const RING_GIVE_UP_MS = 8000;

/* Per device, not per account: the gesture is learned by a pair of hands. */
const HINT_KEY = "yumi-ring-hint-retired";

/*
 * Whether the pull has been learned on this device.
 *
 * Read through a store rather than an effect, which is what this shape is
 * for: an effect that calls setState on mount is a second render of the
 * whole screen to answer a question the browser could have answered during
 * the first one.
 *
 * The answer is cached because getSnapshot has to return the same value
 * between renders or React re-renders forever — and reading localStorage
 * fresh each time would also be a synchronous disk hit per frame.
 *
 * The server says "retired", so a reader who learned the gesture months ago
 * never watches a line they have finished with flash past on a cold load.
 * A new reader sees it a tick later, which costs nothing: the scene is not
 * live on the first frame either, and nothing in these columns is drawn
 * until it is.
 */
let hintRetiredCache: boolean | null = null;
const hintListeners = new Set<() => void>();

function subscribeToHint(listener: () => void) {
  hintListeners.add(listener);
  return () => {
    hintListeners.delete(listener);
  };
}

function getHintSnapshot(): boolean {
  if (hintRetiredCache === null) {
    try {
      hintRetiredCache = window.localStorage.getItem(HINT_KEY) === "1";
    } catch {
      /* Private windows and blocked site data land here. Keeping the hint on
         offer is the safe way to be wrong about this. */
      hintRetiredCache = false;
    }
  }

  return hintRetiredCache;
}

const getHintServerSnapshot = () => true;

function retireHint() {
  if (hintRetiredCache === true) return;
  hintRetiredCache = true;
  try {
    window.localStorage.setItem(HINT_KEY, "1");
  } catch {
    /* It simply stays on offer next time. */
  }
  for (const listener of hintListeners) listener();
}

/* She reaches occasionally, not rhythmically: a fixed interval reads as a
   machine ticking rather than as an animal noticing something. */
const LUNGE_MIN_MS = 8000;
const LUNGE_MAX_MS = 18000;

/*
 * How long the screen has to be left alone before she may reach.
 *
 * She used to reach whenever the ring was shut and nothing was being
 * answered — so the moment a reader saved a word and closed the answer, a
 * timer that had long since run out sent her straight at the new cookie,
 * before they were back on the home screen at all. Now every frame in which
 * the reader is busy here — the ring out, a field focused, an answer up, a
 * sheet or dialog open, the app in the background — pushes her next reach
 * to at least this far away.
 */
const SETTLE_MS = 3000;

/* The "feed me one" tip (PageTip.tsx) asks the *reader* to hand her a
   cookie; if she helps herself, the lesson is gone. */
const feedTipUp = () => getShownTip() === "feed";

function somethingElseIsUp() {
  if (typeof document === "undefined") return false;
  if (document.visibilityState !== "visible") return true;
  return Boolean(document.querySelector('[aria-modal="true"]'));
}

/*
 * How far above the screen her rest place and her floor must be before she
 * is not drawn: her shell is 72px round (REST_RADIUS), a hat stands over
 * it and her reflection lies under the floor line, so three of her.
 */
const AWAY_MARGIN = REST_RADIUS * 3;
/** How far from her eye, in px, something she wears can be at rest. */
const PIECE_REACH = REST_RADIUS * 3;

/*
 * Whether a sheet hides all of her (2026-12-04). Points round her, as far
 * as she reaches in any state (OPEN_RADIUS is her largest), and her floor;
 * each must land on something inside a modal whose own paint is opaque and
 * not faded, between that element and the modal. A scrim, a glass panel or
 * a sheet still sliding in is not opaque, and then she is drawn as always.
 * Read just after a frame, when hit-testing costs no layout.
 */
function hiddenUnderSheet(
  eye: { x: number; y: number },
  places: { rect: DOMRect; pad: DOMRect | null },
) {
  const { rect } = places;
  // Her eye is in the canvas's pixels; hit-testing is in the window's.
  const x0 = rect.left + eye.x;
  const y0 = rect.top + eye.y;
  const reach = OPEN_RADIUS * 2.4;
  const points = [
    [x0, y0],
    [x0 - reach * 0.7, y0],
    [x0 + reach * 0.7, y0],
    [x0, y0 - reach],
    [x0, y0 + reach],
  ];
  if (places.pad && places.pad.height > 0) {
    points.push([places.pad.left + places.pad.width / 2, places.pad.top + places.pad.height / 2]);
  }
  for (const [x, y] of points) {
    // Off the screen is not drawn anyway.
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue;
    if (!opaqueModalAt(x, y)) return false;
  }
  return true;
}

function opaqueModalAt(x: number, y: number) {
  const hit = document.elementFromPoint(x, y);
  const modal = hit?.closest('[aria-modal="true"]');
  if (!hit || !modal) return false;
  for (let element: Element | null = hit; element; element = element.parentElement) {
    const style = getComputedStyle(element);
    if (Number(style.opacity) < 1) return false;
    if (opaqueColour(style.backgroundColor) && style.backdropFilter === "none" && style.mixBlendMode === "normal") return true;
    if (element === modal) return false;
  }
  return false;
}

function opaqueColour(colour: string) {
  const match = colour.match(/rgba?\(([^)]+)\)/);
  if (!match) return false;
  const parts = match[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length === 3 || (parts.length === 4 && Number(parts[3]) >= 1);
}

function nextLungeDelay() {
  return LUNGE_MIN_MS + Math.random() * (LUNGE_MAX_MS - LUNGE_MIN_MS);
}

export type YumiRingOverlayProps = {
  /**
   * The 2D stage this replaces. Two data hooks inside it are all the
   * coupling there is: `[data-yumi-figure]` is where she sits while the
   * ring is shut, and `[data-yumi-cookie]` is what she reaches for. Both
   * are read from the DOM rather than threaded through as refs, because
   * the stage and the tray are shared with screens that have no 3D Yumi.
   */
  stageRef: React.RefObject<HTMLElement | null>;
  /** Fired when a reach lands, so the feeding sequence can take the bite. */
  onLungeArrive?: () => void;
  /** Review surfaces can inspect a selection without leaving their fixture. */
  onChooseDestination?: (destination: Pick<Spoke, "key" | "label" | "href" | "action">) => void;
  unreadCount?: number;
  /**
   * Her voice, from the stage underneath. Eleven moods, five languages, all
   * of it already written — the overlay says it rather than restating it.
   */
  lines?: { primary: string; secondary: string } | null;
  /**
   * Where and when the reader is. Null until the browser has answered: the
   * server has no clock and no time zone, and a guess at either is a
   * hydration mismatch over a line of decoration.
   */
  meta?: {
    greeting: string;
    place: string | null;
    date: string;
    time: string;
  } | null;
  /**
   * The three things that can be waiting, counted separately.
   *
   * Never summed. A message someone sent you, a person asking to be added
   * and a word due for review are three different asks, and one number
   * covering all of them is a number that means nothing. Null while the
   * library is still loading, which is not the same as nothing waiting —
   * showing a confident zero to a reader with forty words due is worse than
   * showing nothing at all.
   */
  notices?: {
    unread: number;
    friendRequests: number;
    reviewDue: number;
  } | null;
  /** What else today's words are good for: the story and the quick sort, in the review key's card. */
  ways?: Ways | null;
  /**
   * The one control that comes back to this screen.
   *
   * Ten modules came off the home because each was a second door to
   * somewhere the ring already went. A search field is the exception, and
   * not a grudging one: the ring's Search key opens a sheet, and a sheet you
   * open is not the same affordance as a field you type into. This one owns
   * the lexicon engine itself — type, speak or scan, and read the answer
   * without another view covering the page.
   *
   * It rides in the column under her so it moves with her, gets out of the
   * way when the ring is out, and cannot collide with the absolutely
   * positioned lines it shares that column with.
   *
   * A function rather than a node, because the field has to say when it is
   * showing an answer: that is what moves her, silences the idle lines and
   * gives the column a height to scroll inside. Passing the callback down is
   * what keeps that one piece of state here, on the screen it belongs to,
   * rather than split between this and its parent.
   */
  field?: (props: { onAnswerChange: (hasAnswer: boolean) => void }) => ReactNode;
  /** Rendered underneath while the scene is starting, or if it cannot. */
  children: React.ReactNode;
};

/* The review count's odometer, loaded after the home (tests/routeImportWeight). */
const RollingNumber = lazy(() => import("@/components/foundation/motion/RollingNumber"));

/**
 * Today's cards, one tap away (Chi, 2026-12-28: 首頁放明顯的複習鍵).
 *
 * It was a chip the size of the messages' one, "Review 12", and most of the
 * words kept were never asked. It is the width of the search now, the one dark
 * thing under her, and it says what answering pays and, while one of Yumi's
 * little ones is still growing, that it feeds them.
 */
function ReviewKey({ due }: { due: number }) {
  const { t, locale } = useTranslation();
  const growing = familyIsGrowing(useFamily());
  /* The sentence with its place for the number left open, for the wheels. */
  const [before, after = ""] = plural(due, locale, t.home.reviewKeyOne, t.home.reviewKeyOther, { count: "{count}" }).split("{count}");
  const pays = fill(t.home.reviewPays, { amount: ENERGY_PER_REVIEWED_WORD });
  return (
    <Link href="/review" className={styles.reviewKey} data-home-review="">
      <span className={styles.reviewWords}>
        <strong>
          {before}
          {/* Counts up on its wheels the first time this tab shows it, and
              rolls when it changes; loaded after the home, so until then it
              is the number itself. */}
          <Suspense fallback={due.toLocaleString(locale)}>
            <RollingNumber value={due} locale={locale} remember="home-review-due" fromZero />
          </Suspense>
          {after}
        </strong>
        <small>
          <i className={styles.reviewCapsule} aria-hidden="true" />
          {pays}
          {growing ? <span>{t.home.reviewFeeds}</span> : null}
        </small>
      </span>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="m9 5 7 7-7 7" />
      </svg>
    </Link>
  );
}

/** Stable text nodes: the minute clock can update without restarting the reveal. */
function greetingGlyphs(text: string) {
  return typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), part => part.segment)
    : Array.from(text.normalize("NFC"));
}

const inkDelay = (index: number) => ({ "--ink-delay": `${220 + Math.min(index * 19, 520)}ms` }) as CSSProperties;

/**
 * Letter by letter, and a word in one piece: each letter is a box of its own,
 * and a line may break between any two of those, so a reader in Mexico City
 * was greeted from "Ciudad de Méxic", and an "o" under it (2026-12-29).
 */
function GreetingInk({ text, offset = 0 }: { text: string; offset?: number }) {
  // The space goes with the word before it, or the next line would begin with it.
  const words = (text.match(/\S+\s*/g) ?? []).map(greetingGlyphs);
  return words.map((glyphs, nth) => {
    const before = offset + words.slice(0, nth).flat().length;
    return (
      <span key={nth} className={styles.inkWord}>
        {glyphs.map((glyph, index) => (
          <span key={index} className={styles.inkGlyph} style={inkDelay(before + index)}>{glyph}</span>
        ))}
      </span>
    );
  });
}

export default function YumiRingOverlay({
  stageRef,
  onLungeArrive,
  onChooseDestination,
  unreadCount = 0,
  lines = null,
  meta = null,
  notices = null,
  ways,
  field,
  children,
}: YumiRingOverlayProps) {
  const dialAim = useRef({ x: 0, y: 0 });
  const router = useRouter();
  const mode = useOptionalInterfaceMode();
  const modeRef = useRef(mode);
  /* Arrived by switching modes rather than by opening the app: the greeting
     is already written when the veil lifts, instead of inking itself in
     again behind it. For this mount's whole life, because the ink is a
     one-time arrival and putting the animation back would replay it. */
  const [modeArrival] = useState(() => Boolean(mode?.homeModeTransition));
  /* While the veil is up over this home, nothing here eases into place: the
     veil's own fade is the only motion, and anything still settling when it
     lifts is the "jump" a reader sees. Dropped once it has lifted, which
     changes no value, so it starts no transition either. */
  const crossing = mode?.homeModeTransition?.target === "standard";
  const homeModeWaiting = crossing && mode?.homeModeTransition?.step === "waiting";
  const markHomeModeReady = mode?.markHomeModeReady;
  useEffect(() => { modeRef.current = mode; }, [mode]);
  const { t } = useTranslation();
  const { openSearch } = useLexiconSearchSheet();

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /* Where the canvas is put. The canvas itself is not React's: it is the
     one element that has to survive this screen unmounting, so it is made
     and moved by hand. See lib/yumi3d/sceneCache.ts. */
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<YumiSceneHandle | null>(null);
  /* What she feels of the phone's tilt and shake (lib/home/yumiFeel.ts),
     loaded with her scene. */
  const feelRef = useRef<ReturnType<FeelModule["createYumiFeel"]> | null>(null);
  const feelModuleRef = useRef<FeelModule | null>(null);
  /* At most three of her little ones here, the rest at home (lib/shop/besideHer.ts). */
  const home = useBesideHer();
  const outfit = home.outfit;
  const outfitRef = useRef(outfit);
  useEffect(() => { outfitRef.current = outfit; }, [outfit]);
  /* The souls of what she wears, and what friends do together, before she is dressed (sendAheadFor). */
  useEffect(() => { sendAheadFor(outfit); }, [outfit]);
  const cancelCanvasGestureRef = useRef<(() => void) | null>(null);
  /* The camera close to one piece she wears (components/family/PieceCloseUp.tsx):
     her canvas is that layer's meanwhile, and the same size there. */
  const [closePiece, setClosePiece] = useState<string | null>(null);
  const lentRef = useRef(false);
  /* Her scene, for the egg that stands beside her (components/family/EggAtHome.tsx). */
  const sceneNow = useCallback(() => sceneRef.current, []);
  const lendCanvas = useCallback((slot: HTMLElement) => {
    const canvas = canvasRef.current, handle = sceneRef.current;
    if (!canvas || !handle?.lookClosely) return null;
    cancelCanvasGestureRef.current?.();
    lentRef.current = true;
    slot.appendChild(canvas);
    return {
      handle,
      giveBack: () => {
        lentRef.current = false;
        // Unmounted meanwhile: the canvas is parked or gone with the screen.
        if (canvasRef.current === canvas) canvasHostRef.current?.appendChild(canvas);
      },
    };
  }, []);
  /* Already live when she was parked a moment ago: no fade-in from nothing
     for a scene that is already built. Client-only — a parked scene only
     exists after a client-side navigation, never during hydration. */
  const [live, setLive] = useState(() => hasParkedYumiScene());
  /* The cookie the current reach is for, so arriving can take that exact
     one rather than whichever is first in the tray a moment later. */
  const reachingFor = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);

  /*
   * Whether the field under her has something to show.
   *
   * Held here rather than inside the field because it is the screen's state,
   * not the field's: it moves her, it silences the idle lines, and it is what
   * gives the column a height to scroll inside. The ref is for the frame
   * loop, which runs outside React and reads it every frame — the same pair
   * `open` already keeps for the same reason.
   */
  const [hasAnswer, setHasAnswer] = useState(false);
  const handleAnswerChange = useCallback((next: boolean) => setHasAnswer(next), []);

  /*
   * Whether the reader is typing into the field under her.
   *
   * The screen moved her up and out of the way only once there was an
   * answer — a keystroke after the keyboard had already arrived and covered
   * the field. The keyboard arrives on focus, so the layout does too: a
   * focused field is treated exactly like an answer on screen.
   */
  const [typing, setTyping] = useState(false);
  const answering = hasAnswer || typing;
  const answeringRef = useRef(false);

  /* Mirrored in an effect rather than written by the callback: the callback
     is handed to the field during render, and a callback that writes a ref
     is a ref written during render as far as the compiler can tell. The
     effect commits before paint, and the loop reads it on the next frame. */
  useEffect(() => {
    answeringRef.current = answering;
  }, [answering]);

  /* The field's own box, for keeping it continuous when the column's
     contents change around it, and the stand-in the keyboard is opened on. */
  const fieldRef = useRef<HTMLDivElement>(null);
  const belowRef = useRef<HTMLDivElement>(null);
  /* How far into a long answer the reader has scrolled, 0 to 1. */
  const collapseRef = useRef(0);
  const proxyRef = useRef<HTMLInputElement>(null);
  /* Set by a tap on the field from a touch screen: a keyboard is on its way
     and has not arrived yet, so she is placed for it in advance. */
  const expectKeyboardRef = useRef(false);

  /*
   * Back home from a search (Chi, 2026-10-03: a tap on her, "柔順歸位").
   *
   * A tap on her used to open the ring whatever was on screen, so the only
   * way from an answer back to the resting home was the ring and out again.
   * Now a tap while she is answering is the way home, and a pull is still
   * the ring. The return is one motion in three beats, about half a second:
   * the card fades (RETURN_FADE_MS), then the field is emptied and she and
   * the column glide back on the springs that already move them, and the
   * cookies come back once she has arrived (RETURN_SETTLE_MS) — the stage
   * keeps saying "answering" until then, which is what holds them parked.
   *
   * The tour's feed step asks for the same return (lib/home/homeMoments.ts),
   * so the screen only ever goes home one way.
   */
  const [returningHome, setReturningHome] = useState(false);
  const returningHomeRef = useRef(false);
  const returnTimers = useRef<number[]>([]);
  /* Set when the return was asked for from the keyboard, so focus lands on
     the ring's key afterwards rather than on <body>. */
  const returnFocusRef = useRef(false);
  useEffect(() => {
    const timers = returnTimers;
    return () => timers.current.forEach(timer => window.clearTimeout(timer));
  }, []);

  const returnHome = useCallback((startedInSearch = false): boolean => {
    if (returningHomeRef.current) return true;
    if (openRef.current) return false;
    if (!answeringRef.current) {
      /*
       * Already on her way. A press on the canvas can take the focus off an
       * empty field before the finger lifts, and an empty focused field was
       * all that made her answer — so she has started home by herself.
       * Running the return now would hold the cookies back again a moment
       * after they reappeared. Only make sure nothing still running (the
       * microphone, a photograph) brings a card back.
       */
      if (startedInSearch) dismissHomeSearch();
      return startedInSearch;
    }

    returningHomeRef.current = true;
    setReturningHome(true);
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && rootRef.current?.contains(focused)) focused.blur();
    expectKeyboardRef.current = false;

    const clearAnswer = () => {
      dismissHomeSearch();
      setHasAnswer(false);
      setTyping(false);
      answeringRef.current = false;
      const column = fieldRef.current?.parentElement;
      if (column) column.scrollTop = 0;
      collapseRef.current = 0;
      if (rootRef.current) delete rootRef.current.dataset.drop;
    };
    const finish = () => {
      returningHomeRef.current = false;
      setReturningHome(false);
      returnTimers.current = [];
      if (returnFocusRef.current) {
        returnFocusRef.current = false;
        ringKeyRef.current?.focus();
      }
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      clearAnswer();
      finish();
    } else {
      returnTimers.current = [
        window.setTimeout(clearAnswer, RETURN_FADE_MS),
        window.setTimeout(finish, RETURN_SETTLE_MS),
      ];
    }
    return true;
  }, []);

  useEffect(() => onHomeReturnRequest(() => returnHome()), [returnHome]);

  /*
   * Review lives on her.
   *
   * It is the one destination this screen used to offer that the ring has no
   * door for, and the ring is seven keys because seven is the geometry that
   * was verified. So a long press goes straight there — and the count below
   * her is the key you can actually see, because a gesture nobody is told
   * about is not a route.
   *
   * A press that turned into a drag is a drag. She can be turned and her eye
   * can be pulled, and neither may end up somewhere else.
   */
  /*
   * How wide the screen is, for the ring's radius and for whether it should
   * be a ring at all. Measured rather than guessed with a media query,
   * because the radius is a number the layout loop needs, not a breakpoint.
   */
  const [viewport, setViewport] = useState(0);
  useEffect(() => {
    const read = () => setViewport(window.innerWidth);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  const ringRadius = viewport > 0 ? ringRadiusFor(viewport) : RING_RADIUS;

  /* Tapping her is the only way to the ring, and nobody is born knowing it,
     so the hint sits under her until the ring has been opened once. */
  const hintRetired = useSyncExternalStore(
    subscribeToHint,
    getHintSnapshot,
    getHintServerSnapshot,
  );




  /*
   * The ring is positioned from the eye's own projected point every frame,
   * not from a CSS percentage, so it stays on her while she flies to the
   * middle and while the band is stretched.
   */
  const ringRef = useRef<HTMLDivElement>(null);

  const spokes: Spoke[] = [
    { key: "words", label: t.navigation.vocabulary, href: "/vocabulary", icon: ICON.words },
    /* Review sits next to Vocabulary because they are two stages of one
       thing: the words you kept, and the words asking to be kept. It used to
       be a capsule under her and a 450ms press on her, and neither was a
       place a reader would look for it. */
    { key: "review", label: t.navigation.review, href: "/review", icon: ICON.review },
    { key: "notes", label: t.navigation.notes, href: "/notes", icon: ICON.notes },
    { key: "speech", label: t.navigation.pronunciation, href: "/pronunciation", icon: ICON.speech },
    { key: "search", label: t.navigation.search, action: "search", icon: ICON.search },
    { key: "messages", label: t.navigation.messages, href: "/messages", badge: unreadCount, name: unreadCount > 0 ? `${t.navigation.messages}, ${fill(t.messages.hub.unreadLabel, { count: unreadCount })}` : undefined, icon: ICON.messages },
    { key: "discover", label: t.navigation.discover, href: "/discover", icon: ICON.discover },
    { key: "settings", label: t.navigation.settings, href: "/profile", icon: ICON.settings },
  ];

  const close = useCallback(() => {
    cancelCanvasGestureRef.current?.();
    openRef.current = false;
    setOpen(false);
  }, []);

  /*
   * A key a keyboard can reach.
   *
   * The ring is the only navigation this screen has, and every way into it
   * was a pointer: a tap or a pull, both on a canvas, which is not focusable
   * and has no role. The spokes are tabIndex -1 while it is shut, so tabbing
   * through the home screen went past the review key and off the end without
   * ever meeting the menu.
   *
   * So there is a real button. It is off-screen until it takes focus and
   * then it is plainly visible, which is what a skip-link does and for the
   * same reason: it is for the reader who is already tabbing, and it must
   * not become furniture for the one who is not.
   */
  const ringKeyRef = useRef<HTMLButtonElement>(null);

  /* Whether the ring was opened from the keyboard, which is the one case
     where focus should follow it in. */
  const openedByKey = useRef(false);

  const openFromKey = useCallback(() => {
    if (returningHomeRef.current) return;
    openedByKey.current = true;
    openRef.current = true;
    setOpen(true);
    retireHint();
  }, []);

  /*
   * Focus follows the ring. Opening hands it to the first spoke, because a
   * menu that opens behind the focus is a menu a keyboard cannot use; closing
   * gives it back to the key it came from, rather than dropping it on <body>
   * and making the reader tab in from the top of the document again.
   */
  /*
   * Only for a keyboard, though. Opened by a pull or a tap, moving focus to
   * the first key made the browser draw its focus ring there — and with the
   * glass keys, the active-key highlight too — so 01 looked chosen before the
   * finger had gone anywhere, and closing put the skip-link key on screen.
   * A finger does not need focus handed to it.
   */
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      if (openedByKey.current) {
        ringRef.current?.querySelector<HTMLButtonElement>('[data-dial-item][aria-current="true"]')?.focus();
      }
    } else if (!open && wasOpen.current) {
      const focusInRing = rootRef.current?.contains(document.activeElement);
      if (openedByKey.current || focusInRing) ringKeyRef.current?.focus();
      openedByKey.current = false;
    }
    wasOpen.current = open;
  }, [open]);

  // ------------------------------------------------------------- the scene
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    /*
     * The scene from the last visit to this screen, if it is still parked
     * and its context survived; otherwise a fresh canvas to build one on.
     */
    const parked = takeParkedYumiScene();
    const canvas = parked?.canvas ?? document.createElement("canvas");
    canvas.className = styles.canvas;
    host.appendChild(canvas);
    canvasRef.current = canvas;

    let pointer: {
      id: number; blank: boolean; x: number; y: number; started: number; moved: boolean; answering: boolean;
    } | null = null;
    const cancelCanvasGesture = () => {
      const current = pointer;
      pointer = null;
      if (!current) return;
      if (!current.blank) sceneRef.current?.pointerCancel?.();
      if (canvas.hasPointerCapture?.(current.id)) canvas.releasePointerCapture(current.id);
    };
    cancelCanvasGestureRef.current = cancelCanvasGesture;
    const onCanvasDown = (event: PointerEvent) => {
      if (returningHomeRef.current) return;
      if (event.isPrimary === false || event.button !== 0 || pointer) return;
      // A second input must not dismiss a selection already being scrubbed.
      if (rootRef.current?.querySelector("[data-dial][data-dragging]")) return;
      const eye = sceneRef.current?.eyeScreenPosition();
      if (!eye) return;
      const far = Math.hypot(event.clientX - eye.x, event.clientY - eye.y);
      /* A hat or a charm stands further out than that: a press on the piece
         itself is on her too (Chi, 2026-12-10: 首頁靠近看). */
      const blank = far > 100 &&
        !(!openRef.current && !answeringRef.current && far < PIECE_REACH && sceneRef.current?.pieceUnder?.(event.clientX, event.clientY));
      if (blank && !openRef.current) return;
      pointer = { id: event.pointerId, blank, x: event.clientX, y: event.clientY, started: performance.now(), moved: false, answering: answeringRef.current };
      if (!blank) sceneRef.current?.pointerDown(event.clientX, event.clientY);
      canvas.setPointerCapture?.(event.pointerId);
    };
    const onCanvasMove = (event: PointerEvent) => {
      if (!pointer || pointer.id !== event.pointerId) return;
      pointer.moved ||= Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 8;
      if (!pointer.blank) sceneRef.current?.pointerMove(event.clientX, event.clientY);
    };
    const onCanvasUp = (event: PointerEvent) => {
      if (!pointer || pointer.id !== event.pointerId) return;
      // Cancellation events may report (0, 0); they must not turn Yumi.
      if (event.type === "pointerup") onCanvasMove(event);
      const current = pointer;
      pointer = null;
      const tap = !current.moved && performance.now() - current.started <= 450;
      if (event.type !== "pointerup" || (!current.moved && !tap)) {
        if (!current.blank) sceneRef.current?.pointerCancel?.();
      } else if (current.blank) {
        // The canvas covers the scrim, including the gaps between options.
        if (tap && openRef.current) close();
      } else if (tap && current.answering && !openRef.current) {
        // Home, not the ring. Judged by the state at the press, not at the
        // release: the press itself can blur the field (see returnHome).
        sceneRef.current?.pointerCancel?.();
        returnHome(true);
      } else {
        sceneRef.current?.pointerUp();
      }
      if (canvas.hasPointerCapture?.(current.id)) canvas.releasePointerCapture(current.id);
    };
    /*
     * A mouse over her says she can be pressed (Chi, 2026-11-13): the hand
     * cursor, a warm glow round her and a small "click me" beside her. A
     * first reader on a computer moved over her, saw nothing change, and did
     * not take her for something to press. The same 100px round her eye that
     * a press is judged by; only for a mouse, so a finger's tap does not
     * leave her lit. Written straight onto the layer, not into state: it
     * changes with every move, and nothing else on the screen depends on it.
     */
    let hovering = false;
    const setHover = (next: boolean) => {
      if (next === hovering) return;
      hovering = next;
      canvas.style.cursor = next ? "pointer" : "";
      if (next) rootRef.current?.setAttribute("data-yumi-hover", "true");
      else rootRef.current?.removeAttribute("data-yumi-hover");
    };
    const onCanvasHover = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const eye = sceneRef.current?.eyeScreenPosition();
      setHover(
        Boolean(eye) &&
          !openRef.current &&
          !returningHomeRef.current &&
          Math.hypot(event.clientX - eye!.x, event.clientY - eye!.y) <= 100,
      );
    };
    const onCanvasLeave = () => setHover(false);
    const onHidden = () => { if (document.hidden) cancelCanvasGesture(); };
    const onBite = () => {
      if (reachingFor.current) return;
      const eye = sceneRef.current?.eyeScreenPosition();
      if (eye) sceneRef.current?.lungeAt(eye.x + 42, eye.y);
    };
    let gazePoint: { x: number; y: number } | null = null;
    const onGaze = (event: Event) => { gazePoint = (event as CustomEvent).detail; };
    const stage = stageRef.current;
    stage?.addEventListener("yumi-cookie-gaze", onGaze);
    /* A capsule floating over one of her little ones gives way to it (Chi,
       2026-12-13: 點寵物時優先算點到寵物): a tap where the pet itself is
       under the finger brings the camera to it, not the capsule's word.
       The capsule asks (FloatingCookieField) and a drag still takes it. */
    const onPieceTap = (event: Event) => {
      if (openRef.current || answeringRef.current || returningHomeRef.current) return;
      const { x, y } = (event as CustomEvent<{ x: number; y: number }>).detail;
      const scene = sceneRef.current;
      const piece = scene?.lookClosely ? scene.petUnder?.(x, y) : null;
      if (!piece) return;
      event.preventDefault();
      // One ready to evolve does (components/family/HomeFamily.tsx); on any other the camera goes up to it.
      if (!callEvolution(piece)) setClosePiece(piece);
    };
    stage?.addEventListener("yumi-piece-tap", onPieceTap);
    /* A capsule crossing her floor line ripples it (lib/home/floorRipple.ts). */
    const onFloorRipple = (event: Event) => {
      const detail = (event as CustomEvent<FloorRippleDetail>).detail;
      const box = canvas.getBoundingClientRect();
      sceneRef.current?.rippleAt?.(detail.x - box.left, detail.strength);
    };

    stage?.addEventListener("yumi-cookie-bite", onBite);
    canvas.addEventListener("pointerdown", onCanvasDown);
    canvas.addEventListener("pointermove", onCanvasMove);
    canvas.addEventListener("pointermove", onCanvasHover);
    canvas.addEventListener("pointerleave", onCanvasLeave);
    canvas.addEventListener("pointerup", onCanvasUp);
    canvas.addEventListener("pointercancel", onCanvasUp);
    canvas.addEventListener("lostpointercapture", onCanvasUp);
    window.addEventListener("blur", cancelCanvasGesture);
    document.addEventListener("visibilitychange", onHidden);

    let handle: YumiSceneHandle | null = parked?.handle ?? null;
    let raf = 0;
    let cancelled = false;

    /* Counts what can move the page under her between frames (see
       readPlaces): a scroll of the page she sits on, a new window size. */
    let moved = 0;
    const onMoved = () => { moved += 1; };
    /* The last touch, scroll, wheel or key anywhere on the page: for a while
       after one she is drawn at every frame the screen shows. */
    let lastInput = Number.NEGATIVE_INFINITY;
    const onInput = () => { lastInput = performance.now(); };
    for (const type of RESTLESS_EVENTS) window.addEventListener(type, onInput, { capture: true, passive: true });
    /* The visible viewport's foot (visibleBottom), kept from its own events
       rather than read in the frame, where it was a style recalculation of
       its own; a keyboard on its way up reports each new height by them. */
    let viewportFoot = Number.POSITIVE_INFINITY;
    const readViewportFoot = () => {
      const viewport = window.visualViewport;
      viewportFoot = viewport ? viewport.offsetTop + viewport.height : Number.POSITIVE_INFINITY;
    };
    readViewportFoot();
    window.visualViewport?.addEventListener("resize", readViewportFoot);
    window.visualViewport?.addEventListener("scroll", readViewportFoot);
    window.addEventListener("resize", readViewportFoot);
    const scroller = stage?.closest<HTMLElement>("[data-app-scroll-viewport]") ?? null;
    if (scroller) scroller.addEventListener("scroll", onMoved, { passive: true });
    else document.addEventListener("scroll", onMoved, { capture: true, passive: true });
    window.addEventListener("resize", onMoved);
    window.visualViewport?.addEventListener("resize", onMoved);
    /* Runs once a frame has been drawn: a task posted from the frame. */
    const afterFrame = new MessageChannel();

    /* The dock is hidden on this screen on the strength of this ring
       existing, so every way of not existing has to say so. */
    setYumiRingState("pending");
    const giveUp = window.setTimeout(
      () => setYumiRingState("failed"),
      RING_GIVE_UP_MS,
    );
    let lungeAt = performance.now() + nextLungeDelay();

    /* The last whole-pixel eye position handed to the stage — see the write
       below for why it is worth remembering. NaN so the first frame always
       writes. */
    let lastEyeX = Number.NaN;
    let lastEyeY = Number.NaN;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* Dynamic, so three.js is a chunk this screen asks for after it has
       painted rather than weight on every route's first load. */
    /*
     * What the scene's callbacks do, for this mount of the screen. The scene
     * was created with a relay rather than with these, so a parked scene
     * taken back by a new mount calls the new mount's code.
     */
    const relay: YumiSceneRelay = parked?.relay ?? { current: {} };
    relay.current = {
          onPullOpen: () => {
            if (returningHomeRef.current) return;
            openRef.current = true;
            setOpen(true);
            retireHint();
          },
          onFriends: id => { metFriends(id); },
          onTap: piece => {
            if (returningHomeRef.current) return;
            /* In her earmuffs, the first tap is the way to turn the
               microphone on; after that she is the ring again. */
            if (!openRef.current && voiceStage.deaf && !voiceStage.deafTold) {
              openMicGuide();
              return;
            }
            if (!openRef.current && answeringRef.current) {
              returnHome();
              return;
            }
            /* On something she wears, the camera goes up to it. */
            if (piece && !openRef.current && handle?.lookClosely) {
              if (!callEvolution(piece)) setClosePiece(piece);
              return;
            }
            /* At rest a tap opens the ring, and once it is out it is the
               way back. A pull is the ring even while she is answering. */
            openRef.current = !openRef.current;
            setOpen(openRef.current);
            if (openRef.current) retireHint();
          },
          onLungeArrive: () => {
            /* What she reaches for by herself she only touches, and it gives
               way (FloatingCookieField). She used to eat it, unasked: feeding
               her is answering its word (Chi, 2026-12-30), and that is the
               reader's. */
            if (!openRef.current && !answeringRef.current && !somethingElseIsUp()) {
              reachingFor.current?.dispatchEvent(new CustomEvent("yumi-cookie-nudge", { bubbles: true }));
            }
            reachingFor.current = null;
            onLungeArrive?.();
          },
    };

    if (parked) {
      /* She may have been parked mid-gesture, and the viewport may have
         changed since. */
      parked.handle.pointerCancel?.();
      parked.handle.setFocusLevel(0);
      parked.handle.resetScreenAnchor?.();
      parked.handle.resize();
    }

    const ready: Promise<YumiSceneHandle | null> = parked
      ? Promise.resolve(parked.handle)
      : makeHomeYumi(canvas, relayedOptions(relay, reduced), "standard", () => !cancelled);
    void loadFamily().catch(() => {});

    void ready
      .then((created) => {
        if (cancelled || !created) {
          /* Unmounted while three.js was still loading: nothing to park.
             (And nothing comes only to a home already left.) */
          if (!parked) created?.dispose();
          return;
        }

        handle = created;
        sceneRef.current = handle;
        /* This canvas fills the window and changes size only with it
           (onResize below), so the scene need not measure it every frame:
           that read, after this loop's own, was a style recalculation per
           frame (2026-12-04). Put back when she is parked, for a screen
           that takes her and does measure (Cosmic's deck). */
        handle.setEmbedded?.(true);
        window.clearTimeout(giveUp);
        let firstPaint = true;
        let dressed: unknown = null;

        let lastRingTransform = "";
        let lastBelowRoom = "";
        let lastReading = "";
        /* The column's own eased position, at rest and while answering; null
           while the ring is out, which places it outright. */
        let column: { x: number; y: number } | null = null;
        let fieldOffset = Number.NaN;
        let lastFrame = 0;
        /* The visible height, and when it last changed: a keyboard on its
           way up reports a new height every frame, and following each one
           made the field drift for the length of the animation. */
        const viewportWatch = { value: Number.NaN, since: 0, settled: Number.NaN };
        /* The floor last told to the scene, in canvas px (null: none). */
        let groundFloor: number | null | undefined;
        let groundHorizon: number | null = null;
        const floorFloat = createFloorFloat();
        let littleOnesToldAt = 0;
        /*
         * Where things are on the page, read just after a frame is drawn
         * (Chi, 2026-12-04: 首頁 卡卡的, every look kept).
         *
         * She sits on the 2D figure, which floats on a CSS animation, so
         * where it is has to be known every frame. Read at the top of the
         * frame, before the browser has brought its animations up to date,
         * that was a style recalculation forced in the middle of every
         * frame on this screen, the one already drawing WebGL. Read once
         * the frame is drawn, the page is laid out and up to date and the
         * reads cost nothing; the next frame uses them. They are one frame
         * old, which for a float of a few pixels over 3.4 s is nothing to
         * see; while the page scrolls or the window changes they would
         * not be, so then the frame reads for itself, as it always did.
         */
        type Places = {
          rect: DOMRect;
          figure: DOMRect | null;
          pad: DOMRect | null;
          offset: number;
          answering: boolean;
          coach: DOMRect | null;
          moved: number;
        };
        const readPlaces = (): Places => {
          const answering = answeringRef.current;
          return {
            rect: canvas.getBoundingClientRect(),
            figure: stageRef.current?.querySelector("[data-yumi-figure]")?.getBoundingClientRect() ?? null,
            pad: stageRef.current?.querySelector("[data-yumi-floor]")?.getBoundingClientRect() ?? null,
            offset: fieldRef.current?.offsetTop ?? 0,
            answering,
            // Tucked away, it is still laid out where it stood: nothing to keep clear of.
            coach: answering && !document.querySelector("[data-coach-tuck]") ? document.querySelector("[data-coach-card]")?.getBoundingClientRect() ?? null : null,
            moved,
          };
        };
        let drawn: Places | null = null;
        /* Under a sheet that hides all of her, or not; read with the places. */
        let covered = false;
        afterFrame.port1.onmessage = () => {
          if (cancelled || !handle) return;
          drawn = readPlaces();
          covered = !lentRef.current && (coveredWhole() || (somethingElseIsUp() && hiddenUnderSheet(handle.eyeScreenPosition(), drawn)));
        };
        void import("@/lib/home/yumiFeel").then(module => {
          if (cancelled) return;
          feelModuleRef.current = module;
          feelRef.current = module.createYumiFeel(reduced);
          window.addEventListener(module.YUMI_FLOOR_RIPPLE, onFloorRipple);
        }).catch(() => {});
        const loop = (now: number) => {
          if (cancelled || !handle) return;
          /* Thirty frames a second while nothing is going on (Chi,
             2026-12-20: 靜止時每秒畫 30 張): nobody has touched the page for
             a moment, the dial and the answer are away, no microphone is
             listening, and she is resting (scene.ts, `resting`). The frame
             in between is skipped whole, her places read and all; a touch
             brings sixty back on the next frame. */
          const resting =
            now - lastInput > RESTLESS_FOR_MS &&
            !openRef.current && !answeringRef.current && !returningHomeRef.current &&
            voiceStage.phase !== "listening" &&
            (handle.resting?.() ?? false);
          if (resting && lastFrame && !onRestingBeat(now)) {
            raf = requestAnimationFrame(loop);
            return;
          }
          const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 1 / 30) : 0;
          lastFrame = now;

          // --- where she should be this frame
          const places =
            drawn && drawn.moved === moved && drawn.answering === answeringRef.current
              ? drawn
              : readPlaces();
          const rect = places.rect;

          const liveVisible = Math.min(rect.height, viewportFoot);
          if (liveVisible !== viewportWatch.value) {
            viewportWatch.value = liveVisible;
            viewportWatch.since = now;
          }
          if (
            Number.isNaN(viewportWatch.settled) ||
            now - viewportWatch.since >= VIEWPORT_SETTLE_MS
          ) {
            viewportWatch.settled = liveVisible;
          }
          /* A keyboard that has arrived and settled ends the prediction —
             not one still on its way up, whose half-height would put her
             back where she started for a moment. One that never comes (a
             hardware keyboard) ends it when the field is let go of. */
          if (expectKeyboardRef.current && viewportWatch.settled < rect.height * 0.9) {
            expectKeyboardRef.current = false;
          }
          const keyboardPending = expectKeyboardRef.current;
          /*
           * Clear of the tour's card, when one is up. On Home it stands at
           * the foot (TutorialCoach.module.css, .foot), so the answer column
           * ends above its top edge (`coachFloor`, used for --below-room
           * below). A card at the top — Cosmic's, or any card that is ever
           * put there again — instead pushes her answer position down below
           * its bottom edge, as it always did.
           */
          let answerY = answerAnchorY(
            rect.height,
            keyboardPending
              ? rect.height * KEYBOARD_VISIBLE_SHARE
              : viewportWatch.settled,
          );
          let coachFloor = Number.POSITIVE_INFINITY;
          if (answeringRef.current) {
            const coach = places.coach;
            if (coach && coach.height > 0) {
              if (coach.top - rect.top > rect.height / 2) {
                coachFloor = Math.round(coach.top - rect.top - COACH_CLEARANCE);
              } else {
                answerY = Math.max(
                  answerY,
                  Math.round(coach.bottom - rect.top + ANSWER_RADIUS + COACH_CLEARANCE),
                );
              }
            }
          }

          const collapse = answeringRef.current ? collapseRef.current : 0;
          if (collapse > 0) {
            answerY += (Math.min(answerY, READING_TOP) - answerY) * collapse;
          }
          const belowOffset = BELOW_OFFSET + (READING_OFFSET - BELOW_OFFSET) * collapse;

          let restPosition: { x: number; y: number } | null = null;
          if (openRef.current) {
            handle.setScreenAnchor(rect.width / 2, rect.height * 0.42, OPEN_RADIUS);
          } else if (answeringRef.current) {
            /* Up and smaller, so the answer has the page; smaller still as
               the reader scrolls down it. */
            handle.setScreenAnchor(
              rect.width / 2,
              answerY,
              ANSWER_RADIUS + (READING_RADIUS - ANSWER_RADIUS) * collapseRef.current,
            );
          } else {
            const anchor = places.figure;
            if (anchor) {
              restPosition = { x: anchor.left + anchor.width / 2 - rect.left, y: anchor.top + anchor.height / 2 - rect.top };
              handle.setScreenAnchor(
                anchor.left + anchor.width / 2 - rect.left,
                anchor.top + anchor.height / 2 - rect.top,
                REST_RADIUS,
              );
            }
          }

          /*
           * --- the occasional reach for a cookie
           *
           * Only while the screen is at rest. The cookies are hidden with
           * `opacity` in both of the other states, which keeps their boxes —
           * and a box is all the reachability test below can see. Without
           * this she reaches for a biscuit the reader cannot see while they
           * are reading a definition, which is a quieter version of the bug
           * that hid the tray in the first place.
           */
          /* Busy here means no reach for SETTLE_MS after it stops. */
          if (openRef.current || answeringRef.current) {
            lungeAt = Math.max(lungeAt, now + SETTLE_MS);
          }

          if (!openRef.current && !answeringRef.current && !reduced && now > lungeAt) {
            const cookies = Array.from(
              document.querySelectorAll<HTMLElement>("[data-yumi-cookie]"),
            );
            /* Only a cookie that is actually on screen and can still be
               taken. Reaching for one scrolled out of view, or for a
               disabled tray, is a reach into nothing. */
            const reachable = cookies.filter(element => {
              if (element.hasAttribute("disabled") || element.hasAttribute("data-out")) return false;
              const box = element.getBoundingClientRect();
              return box.width > 0 && box.bottom > 0 && box.top < window.innerHeight;
            });

            if (somethingElseIsUp() || stageRef.current?.dataset.cookiesPaused === "true" || document.querySelector("[data-floating-field][data-dragging], [data-floating-field][data-gathering]") || feedTipUp()) {
              /* A sheet, a dialog, the app in the background, or the tour
                 asking the reader to do the feeding: not now. */
              lungeAt = now + SETTLE_MS;
            } else if (reachable.length > 0) {
              const pick = reachable[Math.floor(Math.random() * reachable.length)];
              const box = pick.getBoundingClientRect();
              const started = handle.lungeAt(
                box.left + box.width / 2,
                box.top + box.height / 2,
              );
              if (started) reachingFor.current = pick;
              lungeAt = now + nextLungeDelay();
            } else {
              lungeAt = now + nextLungeDelay();
            }
          }

          // What she bought in the shop, put on before the frame that shows her.
          if (dressed !== outfitRef.current) {
            dressed = outfitRef.current;
            handle.setOutfit?.(outfitRef.current);
          }
          const gazeEye = handle.eyeScreenPosition();
          // Lit for Standard from her first frame here, not eased into it.
          handle.setCosmicLevel?.(0, firstPaint);
          /* The phone's tilt and shake, felt only when nothing else has her
             eye: not the dial, not a cookie she is watching, not an answer. */
          const feeling = feelRef.current?.step(now, dt || 1 / 60) ?? CALM;
          /* While a microphone listens she looks at the key that was
             pressed, and her pupil opens with the voice; with no
             microphone at all she wears earmuffs (Chi, 2026-11-27). */
          const listeningTo = voiceStage.phase === "listening" && !openRef.current ? voiceStage.mic : null;
          handle.setListening?.(voiceStage.phase === "listening" ? voiceSignal.level : null);
          handle.setEarmuffs?.(voiceStage.deaf);
          const lookAt = listeningTo ?? gazePoint;
          const free = !openRef.current && !answeringRef.current && !lookAt;
          const felt = free ? feeling.gaze : null;
          handle.setGaze?.(
            openRef.current && !reduced ? dialAim.current.x : lookAt && !reduced ? (lookAt.x - gazeEye.x) / 180 : felt?.x ?? 0,
            openRef.current && !reduced ? dialAim.current.y : lookAt && !reduced ? (lookAt.y - gazeEye.y) / 180 : felt?.y ?? 0,
          );
          // While the dial is out she looks at the key at the top and leans a little toward it.
          handle.setNavigationLean?.(openRef.current && !reduced ? dialAim.current.x * 0.045 : free ? feeling.lean : 0);
          /* Her reflection in the paper's lacquer (Chi, 2026-11-21: 全部統一像
             cosmic 一樣倒影): the radar pad is the floor she stands on, so
             its middle is the floor line, where YumiHomeStage draws the
             gold horizon. Read in the same layout as her figure above;
             told to the scene only when it moves. */
          const pad = places.pad;
          const floorY = pad && pad.height > 0 ? Math.round((pad.top + pad.height / 2 - rect.top) * 2) / 2 : null;
          /* The floor runs back to a horizon at her eye where she rests (the
             camera looks at her straight on): lib/yumi3d/floorWater.ts. */
          const figure = places.figure;
          const horizon = figure && figure.height > 0 ? Math.round((figure.top + figure.height / 2 - rect.top) * 2) / 2 : null;
          if (floorY !== groundFloor || horizon !== groundHorizon) {
            groundFloor = floorY;
            groundHorizon = horizon;
            /* Shorter than on obsidian: her own line sits just under the
               floor, and stays readable over it (Chi, 2026-11-22). Its
               rings run on across the whole floor, back to the horizon and
               off the screen (Chi, 2026-12-07: 透視無邊地面): a navy trough
               is what reads on the pale lacquer, with an ice crest. */
            handle.setGround?.(floorY === null ? null : {
              kind: "reflection", floorY, tint: STANDARD_LACQUER, strength: 0.95, shade: 0.42, reach: 1.05,
              endless: { horizon: horizon ?? floorY - 120, crest: 0xe4f4ff, trough: 0x0d1b2e, light: 0.6, shade: 0.42 },
              breathing: !reduced,
            });
          }
          handle.setRotationPaused?.(
            openRef.current || answeringRef.current || returningHomeRef.current ||
            somethingElseIsUp() || getCoachStep() < COACH_STEPS.length,
          );
          /*
           * Drawn only when some of her can be seen (2026-12-04): not when
           * the deck has carried her and her floor well above the screen,
           * and not under a sheet that covers all of her. She is still
           * stepped, so she comes back exactly where she would have been;
           * a reach, a pull or a flight is always drawn.
           */
          const state = handle.getState?.();
          const reaching = Boolean(state?.lunging || state?.dragging);
          const still =
            !openRef.current && !answeringRef.current && !returningHomeRef.current && !reaching;
          const eyeNow = handle.eyeScreenPosition();
          const away =
            still && !lentRef.current &&
            restPosition !== null &&
            Math.max(restPosition.y, eyeNow.y, floorY ?? Number.NEGATIVE_INFINITY) + AWAY_MARGIN < 0;
          handle.frame(now, !(away || (covered && !reaching)), resting);
          /* The dial's keys float on her floor's rings (Chi, 2026-12-07:
             周圍按鍵跟著浮起), only while the dial is out. */
          if (openRef.current && !reduced) floorFloat.step(ringRef.current, handle.floorWaveAt, rect.left);
          else floorFloat.settle();
          // Where her little ones are, for the letter capsules to keep off.
          if (now > littleOnesToldAt + 400) {
            littleOnesToldAt = now;
            tellLittleOnes((handle.littleOnesAt?.() ?? []).map(one => ({ ...one, x: one.x + rect.left, y: one.y + rect.top })));
          }

          /* --- the ring rides on the eye. Not while one of her little ones
             performs over the whole screen: the camera carries her about then,
             and each pixel of that had every style under the stage worked out
             again for a page nobody sees (2027-01-01). */
          if (ringRef.current && !handle.performing?.()) {
            const eye = handle.eyeScreenPosition();

            /*
             * Anchored while answering, tracked the rest of the time.
             *
             * Her eye is never still — she breathes, she blinks, she leans —
             * and this element rides on its projected point, which is exactly
             * what makes the greeting and her mood line feel attached to her.
             * The search field is in that same column, and a field you are
             * typing into must not move. Tracking her meant the input drifted
             * under the reader's finger on every frame, and jumped again each
             * time she flew.
             *
             * So while she is answering the column is placed on the anchor
             * she is flying to rather than on where she currently is. That
             * point is a constant — the same one setScreenAnchor is given
             * above — so the field is still from the first keystroke, and she
             * is free to keep breathing next to it. The spokes are the only
             * other thing in here and they are not on screen in this state.
             */
            /*
             * The field keeps its place on screen when the column's contents
             * change around it. Her mood line above it steps aside while she
             * answers and comes back after; the column is moved by the same
             * amount in the same frame, and the glide below takes it from
             * there — one motion, not a jump and then a slide.
             */
            const offset = places.offset;
            if (column && !Number.isNaN(fieldOffset) && offset !== fieldOffset) {
              column.y += fieldOffset - offset;
            }
            fieldOffset = offset;

            let ringTransform: string;
            if (openRef.current) {
              // Keep captured-pointer geometry stable while scrubbing the orbit.
              column = null;
              ringTransform = `translate(${rect.width / 2}px, ${rect.height * 0.42}px)`;
            } else {
              const target = answeringRef.current
                ? { x: rect.width / 2, y: answerY }
                : // A reach can cross the whole screen now; the search stays by her body.
                  { x: restPosition?.x ?? eye.x, y: restPosition?.y ?? eye.y };

              if (!column || reduced) {
                column = { ...target };
              } else {
                const k = Math.min(1, dt * GLIDE_RATE);
                column.x += (target.x - column.x) * k;
                column.y += (target.y - column.y) * k;
                /* Arrived: snap, so a settled screen stops writing. */
                if (Math.abs(target.x - column.x) < 0.25) column.x = target.x;
                if (Math.abs(target.y - column.y) < 0.25) column.y = target.y;
              }

              ringTransform = `translate(${column.x.toFixed(2)}px, ${column.y.toFixed(2)}px)`;
            }
            if (ringTransform !== lastRingTransform) {
              ringRef.current.style.transform = ringTransform;
              lastRingTransform = ringTransform;
            }

            /*
             * Where she is, for everything outside this element.
             *
             * The cookie tray lives in the 2D stage — it has to, because the
             * pet state, the feeding sequence and the widget bridge are all
             * in there — and the stage is a sibling of this layer, hidden
             * behind the live scene. Two custom properties are how it finds
             * her without either of them holding a reference to the other.
             *
             * Written on the stage element rather than on the document, so
             * the per-frame style invalidation is one small subtree and not
             * the whole page on the one screen already running WebGL.
             */
            const stage = stageRef.current;
            if (stage) {
              /*
               * Rounded, and only written when the rounded value moves.
               *
               * A custom property inherits, so setting one on the stage
               * invalidates the computed style of everything under it — the
               * 2D mark with its thirty animations, the tray, every cookie —
               * once per frame, on the one screen already running WebGL. Her
               * eye drifts by fractions of a pixel for most of that time, and
               * a fraction of a pixel is a style recalculation nobody can
               * see.
               *
               * Whole pixels are what the tray positions against anyway, so
               * the skipped frames cost nothing and the kept ones are
               * identical.
               */
              const x = Math.round(eye.x);
              const y = Math.round(eye.y);

              if (x !== lastEyeX) {
                lastEyeX = x;
                stage.style.setProperty("--yumi-x", `${x}px`);
              }

              if (y !== lastEyeY) {
                lastEyeY = y;
                stage.style.setProperty("--yumi-y", `${y}px`);
              }
            }

            /* Only while answering: this is the one state whose column needs
               a height, and a custom property written every frame on the idle
               screen would be a style invalidation nothing reads. */
            if (answeringRef.current) {
              /* From the anchor as well: a max-height recomputed off a
                 moving eye is the same jitter one property along. */
              const belowRoom = `${Math.round(Math.max(
                  0,
                  Math.min(liveVisible, coachFloor) - answerY - belowOffset - BELOW_AIR,
                ))}px`;
              if (belowRoom !== lastBelowRoom) {
                ringRef.current.style.setProperty("--below-room", belowRoom);
                lastBelowRoom = belowRoom;
              }
              const reading = collapse.toFixed(3);
              if (reading !== lastReading) {
                ringRef.current.style.setProperty("--reading", reading);
                ringRef.current.style.setProperty("--below-offset", `${belowOffset.toFixed(1)}px`);
                lastReading = reading;
              }
            }
          }

          /* Shown only once there is a frame to show: the canvas, the ring
             state that mounts the floating cookies, and (via the effect that
             watches `live`) the crossing's report all follow this draw. */
          if (firstPaint) {
            firstPaint = false;
            setYumiRingState("live");
            setLive(true);
          }
          afterFrame.port2.postMessage(null);
          raf = requestAnimationFrame(loop);
        };

        raf = requestAnimationFrame(loop);
      })
      .catch(() => {
        /* Neither her scene nor, on a device that draws no 3D, her photo
           (lib/home/stillYumi.ts). The 2D stage underneath is already correct
           and stays visible — but the dock has to come back, because the
           ring was what it stepped aside for. The stage and the corner tray
           are drawn, and no floating field will follow: a crossing may lift. */
        window.clearTimeout(giveUp);
        setLive(false);
        setYumiRingState("failed");
        modeRef.current?.markHomeModeReady?.("standard", "scene");
        modeRef.current?.markHomeModeReady?.("standard", "field");
      });

    const onResize = () => handle?.resize();
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      for (const type of RESTLESS_EVENTS) window.removeEventListener(type, onInput, { capture: true });
      afterFrame.port1.onmessage = null;
      afterFrame.port1.close();
      if (scroller) scroller.removeEventListener("scroll", onMoved);
      else document.removeEventListener("scroll", onMoved, { capture: true });
      window.removeEventListener("resize", onMoved);
      window.visualViewport?.removeEventListener("resize", onMoved);
      window.visualViewport?.removeEventListener("resize", readViewportFoot);
      window.visualViewport?.removeEventListener("scroll", readViewportFoot);
      window.removeEventListener("resize", readViewportFoot);
      window.clearTimeout(giveUp);
      window.removeEventListener("resize", onResize);
      cancelCanvasGesture();
      cancelCanvasGestureRef.current = null;
      sceneRef.current = null;
      stage?.removeEventListener("yumi-cookie-gaze", onGaze);
      stage?.removeEventListener("yumi-piece-tap", onPieceTap);
      if (feelModuleRef.current) window.removeEventListener(feelModuleRef.current.YUMI_FLOOR_RIPPLE, onFloorRipple);
      feelRef.current?.dispose();
      feelRef.current = null;
      stage?.removeEventListener("yumi-cookie-bite", onBite);
      canvas.removeEventListener("pointerdown", onCanvasDown);
      canvas.removeEventListener("pointermove", onCanvasMove);
      canvas.removeEventListener("pointermove", onCanvasHover);
      canvas.removeEventListener("pointerleave", onCanvasLeave);
      setHover(false);
      canvas.removeEventListener("pointerup", onCanvasUp);
      canvas.removeEventListener("pointercancel", onCanvasUp);
      canvas.removeEventListener("lostpointercapture", onCanvasUp);
      window.removeEventListener("blur", cancelCanvasGesture);
      document.removeEventListener("visibilitychange", onHidden);
      /* Parked, not disposed: the next visit to this screen takes her back
         rather than building her again. */
      handle?.setGround?.(null);
      handle?.setEmbedded?.(false);
      tellLittleOnes([]);
      if (handle) parkYumiScene({ canvas, handle, relay });
      canvas.remove();
      canvasRef.current = null;
      /* Leaving the screen leaves no opinion behind: the next screen's dock
         is not this screen's business. */
      setYumiRingState("pending");
    };
    // stageRef and the callbacks are refs/stable for this screen's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setFocusLevel(0);
  }, [open]);

  /* Her first frame is drawn and the class that shows it is committed. */
  useEffect(() => {
    if (live && homeModeWaiting) markHomeModeReady?.("standard", "scene");
  }, [live, homeModeWaiting, markHomeModeReady]);

  /* Announced here rather than at each of the three ways to open it — a
     pull, a tap and the keyboard key — so there is one place that is right
     rather than three that have to stay in step. */
  useEffect(() => {
    if (open) announceHomeMoment("ring-opened");
  }, [open]);

  /*
   * The same signal, as an attribute, for the things CSS has to decide.
   *
   * `.open` and `.answering` sit on this layer's own root, and the stage is
   * its sibling — so a rule inside the stage cannot see them. This is set on
   * state change rather than in the loop because an attribute written sixty
   * times a second to say the same word is sixty style recalculations for
   * nothing.
   */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.dataset.yumiMode = open
      ? "open"
      : answering || returningHome
        ? "answering"
        : live
          ? "rest"
          : "starting";
  }, [open, answering, returningHome, live, stageRef]);

  /* Keep keyboard correction immediate. The document normally scrolls
     smoothly; restarting that animation from a scroll listener made iOS
     spend seconds chasing the focused field. The answer's own scroller
     remains available, while its outer app scroller stays where it was. */
  useEffect(() => {
    const layer = rootRef.current;
    if (!layer) return;

    let releaseLock: (() => void) | null = null;
    const lock = () => {
      if (releaseLock) return;
      const root = document.documentElement;
      const scroller = layer.closest<HTMLElement>("[data-app-scroll-viewport]");
      const outerTop = scroller?.scrollTop ?? 0;
      const releaseRoot = leaseInlineStyles(root, { overflow: "hidden", "scroll-behavior": "auto" });
      const releaseOuter = scroller ? leaseInlineStyles(scroller, { "overflow-y": "hidden", "scroll-behavior": "auto" }) : null;
      const holdStill = () => {
        if (window.scrollY !== 0) window.scrollTo({ left: window.scrollX, top: 0, behavior: "instant" });
        if (scroller && scroller.scrollTop !== outerTop) scroller.scrollTop = outerTop;
      };
      window.addEventListener("scroll", holdStill, { passive: true });
      scroller?.addEventListener("scroll", holdStill, { passive: true });
      const viewport = window.visualViewport;
      viewport?.addEventListener("resize", holdStill);
      viewport?.addEventListener("scroll", holdStill);
      holdStill();
      releaseLock = () => {
        window.removeEventListener("scroll", holdStill);
        scroller?.removeEventListener("scroll", holdStill);
        viewport?.removeEventListener("resize", holdStill);
        viewport?.removeEventListener("scroll", holdStill);
        releaseRoot();
        releaseOuter?.();
        releaseLock = null;
      };
    };
    const unlock = () => releaseLock?.();

    /* Only a real text field, and only one of ours: the ring's keys take
       focus too, and they do not summon a keyboard. */
    const isOurField = (node: EventTarget | null) =>
      node instanceof HTMLElement &&
      layer.contains(node) &&
      (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement);

    const onFocusIn = (event: FocusEvent) => {
      if (isOurField(event.target)) {
        lock();
        answeringRef.current = true;
        setTyping(true);
      }
    };

    const onFocusOut = (event: FocusEvent) => {
      /* `relatedTarget` is where focus is going. Moving between two fields
         inside the layer must not flicker the lock off and on — the hand-off
         from the stand-in below to the real field is exactly that move. */
      if (isOurField(event.target) && !isOurField(event.relatedTarget)) {
        unlock();
        expectKeyboardRef.current = false;
        setTyping(false);
      }
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);

    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      unlock();
    };
  }, []);

  /*
   * A tap on the field from a touch screen opens the keyboard on a stand-in.
   *
   * See GLIDE_RATE for what this is for. The tap's own focus is cancelled
   * (preventDefault on touchend, which is where iOS would focus the field
   * and decide to scroll it into view); the stand-in, which sits well above
   * any keyboard and mirrors the field's keyboard settings, takes the focus
   * inside the same tap — the only place iOS will raise a keyboard for it —
   * and the real field takes it over HANDOFF_MS later, once the glide has
   * lifted it clear. Anything typed in between moves across with it; a
   * composition in progress (注音, pinyin) is waited out rather than cut.
   *
   * Mouse and keyboard focus are left alone: no software keyboard, nothing
   * to avoid.
   */
  useEffect(() => {
    const layer = rootRef.current;
    const proxy = proxyRef.current;
    if (!layer || !proxy) return;

    let tap: { id: number; x: number; y: number; field: HTMLInputElement } | null = null;
    let timer = 0;
    let composing = false;
    let pending: HTMLInputElement | null = null;

    const fieldInput = (node: EventTarget | null) =>
      node instanceof HTMLInputElement &&
      !node.disabled &&
      !node.readOnly &&
      Boolean(fieldRef.current?.contains(node))
        ? node
        : null;

    const handOff = () => {
      window.clearTimeout(timer);
      const field = pending;
      if (!field) return;
      /* Wait for the end of a composition rather than cutting it. */
      if (composing) return;
      pending = null;
      if (document.activeElement !== proxy || !field.isConnected) return;

      const typed = proxy.value;
      const selectionStart = proxy.selectionStart;
      const selectionEnd = proxy.selectionEnd;
      proxy.value = "";
      field.focus({ preventScroll: true });

      if (typed !== field.value) {
        /* Through the native setter, so React's controlled input hears it
           as typing rather than having its value changed under it. */
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set;
        setter?.call(field, typed);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }
      try {
        field.setSelectionRange(selectionStart, selectionEnd);
      } catch {
        /* Not every input type has a caret to place. */
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      const field = fieldInput(event.target);
      const touch = event.changedTouches[0];
      tap =
        field && touch && event.touches.length === 1 && document.activeElement !== field
          ? { id: touch.identifier, x: touch.clientX, y: touch.clientY, field }
          : null;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!tap) return;
      const touch = Array.from(event.changedTouches).find(t => t.identifier === tap?.id);
      if (touch && Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > 10) tap = null;
    };

    const onTouchEnd = (event: TouchEvent) => {
      const current = tap;
      tap = null;
      if (!current || !event.cancelable) return;
      if (!Array.from(event.changedTouches).some(t => t.identifier === current.id)) return;
      if (document.activeElement === current.field) return;

      event.preventDefault();

      /* Same keyboard as the field's, so nothing changes under the reader's
         thumbs when the field takes over. */
      const field = current.field;
      proxy.type = field.type === "search" ? "search" : "text";
      for (const name of [
        "inputmode",
        "enterkeyhint",
        "autocomplete",
        "autocapitalize",
        "autocorrect",
        "spellcheck",
        "lang",
      ]) {
        const value = field.getAttribute(name);
        if (value === null) proxy.removeAttribute(name);
        else proxy.setAttribute(name, value);
      }
      // Mirror the complete query: an early Backspace or clear must edit
      // the existing text, rather than an empty temporary field.
      proxy.value = field.value;
      proxy.setAttribute("aria-label", field.getAttribute("aria-label") ?? field.placeholder);
      proxy.removeAttribute("aria-hidden");

      expectKeyboardRef.current = true;
      pending = field;
      proxy.focus({ preventScroll: true });
      proxy.setSelectionRange(proxy.value.length, proxy.value.length);
      timer = window.setTimeout(handOff, HANDOFF_MS);
    };

    const onCompositionStart = () => { composing = true; };
    const onCompositionEnd = () => {
      composing = false;
      if (pending) window.setTimeout(handOff, 0);
    };
    /* Leaving the stand-in any other way — the app backgrounded, a tap
       elsewhere — cancels the hand-off. */
    const onProxyBlur = () => {
      window.clearTimeout(timer);
      pending = null;
      composing = false;
      proxy.value = "";
      proxy.setAttribute("aria-hidden", "true");
    };
    /* Search pressed before the hand-off: hand off, then submit the field's
       own form as if it had been pressed there. */
    const onProxyKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || composing || event.isComposing) return;
      event.preventDefault();
      const field = pending;
      handOff();
      /* After React has committed what was just handed over, so the form
         submits the text on screen and not the render before it. */
      window.setTimeout(() => field?.form?.requestSubmit(), 0);
    };

    layer.addEventListener("touchstart", onTouchStart, { passive: true });
    layer.addEventListener("touchmove", onTouchMove, { passive: true });
    layer.addEventListener("touchend", onTouchEnd, { passive: false });
    const onTouchCancel = () => { tap = null; };
    layer.addEventListener("touchcancel", onTouchCancel);
    proxy.addEventListener("compositionstart", onCompositionStart);
    proxy.addEventListener("compositionend", onCompositionEnd);
    proxy.addEventListener("blur", onProxyBlur);
    proxy.addEventListener("keydown", onProxyKey);

    return () => {
      window.clearTimeout(timer);
      layer.removeEventListener("touchstart", onTouchStart);
      layer.removeEventListener("touchmove", onTouchMove);
      layer.removeEventListener("touchend", onTouchEnd);
      layer.removeEventListener("touchcancel", onTouchCancel);
      proxy.removeEventListener("compositionstart", onCompositionStart);
      proxy.removeEventListener("compositionend", onCompositionEnd);
      proxy.removeEventListener("blur", onProxyBlur);
      proxy.removeEventListener("keydown", onProxyKey);
    };
  }, []);

  /*
   * The keyboard, while the ring is out.
   *
   * Escape closes, the way it closes every other overlay in the app. The
   * arrow keys turn the dial one detent at a time and wrap (PrecisionDial
   * handles them while focus is on a key): Down and Right go clockwise, Up
   * and Left go back, Home and End jump to the ends of the order.
   *
   * Tab is left alone deliberately — it steps through the keys in document
   * order, which is the same order, and taking it over would be replacing a
   * behaviour every reader already has with one only this screen knows.
   */
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        return;
      }
      /* Inside the dial its own handler steps the keys and stops the event,
         so this only sees a key pressed from outside it: the first one brings
         focus to the key at the top rather than doing nothing. */
      if (["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"].includes(event.key)) {
        const current = ringRef.current?.querySelector<HTMLButtonElement>('[data-dial-item][aria-current="true"]');
        if (!current) return;
        event.preventDefault();
        current.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, open]);

  function choose(spoke: Spoke) {
    /* The tour's first step ends on this: open, turn, and go in. */
    announceHomeMoment("dial-chosen");
    close();
    if (onChooseDestination) {
      onChooseDestination(spoke);
      return;
    }
    if (spoke.action === "search") {
      openSearch();
      return;
    }
    if (spoke.href) router.push(spoke.href);
  }

  return (
    <>
      {/* The 2D stage. It keeps the moods, the feeding and the widget
          bridge, and it is what shows until she stands here. */}
      <div className={live ? styles.replaced : undefined}>{children}</div>

      <div
        ref={rootRef}
        className={`${styles.root} ${modeArrival ? styles.modeArrival : ""} ${crossing ? styles.crossing : ""} ${open ? styles.open : ""} ${live ? styles.live : ""} ${
          answering ? styles.answering : ""
        } ${returningHome ? styles.returningHome : ""}`}
        data-yumi-ring-open={open ? "true" : "false"}
        data-yumi-answering={answering ? "true" : undefined}
        data-yumi-returning={returningHome ? "true" : undefined}
        /* For the tour's card, which shrinks to a strip while the reader
           types (TutorialCoach.module.css): it is mounted beside this screen,
           not inside it, so it can only see this through the document. */
        data-yumi-typing={typing ? "true" : undefined}
      >
        {/* The same way home for a reader without a pointer: a skip-link
            like the ring's key below, there only while she is answering. */}
        {answering && !open ? (
          <button
            type="button"
            className={styles.ringKey}
            disabled={returningHome}
            onClick={() => {
              returnFocusRef.current = true;
              if (!returnHome()) returnFocusRef.current = false;
            }}
          >
            {t.navigation.home}
          </button>
        ) : null}
        {/* The keyboard's way in. See openFromKey. */}
        <button
          ref={ringKeyRef}
          type="button"
          className={styles.ringKey}
          aria-expanded={open}
          onClick={openFromKey}
          tabIndex={open ? -1 : 0}
        >
          {t.navigation.primaryLabel}
        </button>

        {/* Dims the page so the ring is the only thing being decided on. */}
        <button
          type="button"
          className={styles.scrim}
          data-no-hover=""
          onClick={close}
          aria-label={t.common.close}
          aria-hidden={!open}
          tabIndex={open ? 0 : -1}
        />

        {/* The keyboard's stand-in for a tap on the field: see the hand-off
            effect. Invisible, above any keyboard, and out of every order. */}
        <input
          ref={proxyRef}
          className={styles.keyboardProxy}
          data-keyboard-proxy=""
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="off"
        />

        {/* The canvas goes here, by hand — see the scene effect. `contents`
            so the host adds no box: the canvas lays out as this layer's
            child, exactly as it did when React rendered it. */}
        <div ref={canvasHostRef} style={{ display: "contents" }} />

          {meta ? (
            <div className={styles.above} data-yumi-protected="">
              <p className={styles.greeting}>
                <span className={styles.inkReadable}>
                  {meta.greeting}{meta.place ? `, ${meta.place}` : ""}
                </span>
                <span aria-hidden="true">
                  <GreetingInk text={meta.greeting} />
                  {meta.place ? (
                    <>
                      <span className={`${styles.dot} ${styles.inkGlyph}`} style={inkDelay(greetingGlyphs(meta.greeting).length)}>
                        ·
                      </span>
                      <span className={styles.inkPlace}>
                        <GreetingInk text={meta.place} offset={greetingGlyphs(meta.greeting).length + 2} />
                      </span>
                    </>
                  ) : null}
                </span>
              </p>
              <p className={styles.when} data-home-when="">
                {meta.date}
                <span className={styles.dot} aria-hidden="true">
                  ·
                </span>
                {meta.time}
              </p>
            </div>
          ) : null}

        <div
          ref={ringRef}
          className={styles.ring}
          data-yumi-ring=""
        >
          {live ? (
            <Suspense fallback={null}>
              <HomeFamily
                outfit={outfit}
                home={home}
                piece={closePiece}
                onPiece={setClosePiece}
                lend={lendCanvas}
                scene={sceneNow}
                calm={!open && !answering && !returningHome && !crossing}
              />
            </Suspense>
          ) : null}
          {/* Lit while a mouse is over her (see onCanvasHover). */}
          <span className={styles.hoverGlow} aria-hidden="true" />
          <span className={styles.hoverTag} aria-hidden="true">
            {answering ? t.home.yumiHoverHome : t.home.yumiHover}
          </span>

          <PrecisionDial
            enabled={open}
            radius={ringRadius}
            items={spokes}
            onChoose={index => {
              /* A ring on her floor from under the key (Chi, 2026-12-07: 點功能按鍵時). */
              rippleFloorUnder(ringRef.current?.querySelector(`[data-dial-item="${index}"]`) ?? null);
              choose(spokes[index]);
            }}
            onAim={(x, y) => { dialAim.current = { x, y }; }}
            /* The tour's dial step waits for this (components/tutorial). */
            onTurn={() => announceHomeMoment("dial-turned")}
          />

          {/*
            Everything that is not her, placed from her.

            Both blocks live inside the ring element, which the frame loop
            already puts on her eye's projected point every frame — so they
            travel with her for free, and they stack in normal flow rather
            than at hand-counted offsets, which is what lets them grow with
            the reader's text size without colliding.

            Neither is in the stage underneath, because the stage is hidden
            the moment the scene goes live.
          */}
          <div
            ref={belowRef}
            className={styles.below}
            data-yumi-protected=""
            inert={open || !live || returningHome}
            onScroll={(event) => {
              const below = event.currentTarget;
              collapseRef.current = answeringRef.current
                ? Math.min(1, Math.max(0, below.scrollTop / COLLAPSE_SCROLL))
                : 0;
              /* Past half, mostly gone: not a field to tap. */
              const drop = collapseRef.current > 0.5 ? "drop" : "bar";
              if (rootRef.current && rootRef.current.dataset.drop !== drop) rootRef.current.dataset.drop = drop;
            }}
          >
            {lines?.primary ? (
              <p className={styles.voice} data-home-mood="">{lines.primary}</p>
            ) : null}

            {field ? (
              <div ref={fieldRef} className={styles.field}>
                {field({ onAnswerChange: handleAnswerChange })}
              </div>
            ) : null}

            {/* One card for what today's words ask: the review, and under it
                the story and the quick sort (Chi, 2027-01-01). */}
            {notices && (notices.reviewDue > 0 || ways) ? (
              <div className={styles.today} data-home-notice="" data-home-today="">
                {notices.reviewDue > 0 ? <ReviewKey due={notices.reviewDue} /> : null}
                {ways ? <TodaysWays ways={ways} /> : null}
              </div>
            ) : null}

          </div>
        </div>

        {/*
          The foot of the screen, between the key in each of its corners (the
          pets', components/family/HomeFamily.tsx, and the capsules' pause):
          who else is waiting, and the one gesture that is nowhere on screen.
          They were the end of the column under her, and with cards to review
          that column ended below an iPhone's screen and took them with it
          (2026-12-29). Outside the ring, whose transform would make "the
          foot" mean hers; always there, for useRiseClearOfFoot to measure.
        */}
        <div className={styles.foot} data-home-foot="" inert={open || !live || returningHome}>
          {notices && (notices.unread > 0 || notices.friendRequests > 0) ? (
            <div className={styles.notices} data-yumi-protected="">
              {notices.unread > 0 ? (
                <Link href="/messages" className={styles.notice} data-home-notice="">
                  <span>{t.navigation.messages}</span>
                  <i>{notices.unread}</i>
                </Link>
              ) : null}

              {notices.friendRequests > 0 ? (
                <Link href="/friends" className={styles.notice} data-home-notice="">
                  <span>{t.navigation.friends}</span>
                  <i>{notices.friendRequests}</i>
                </Link>
              ) : null}
            </div>
          ) : null}

          {hintRetired ? null : (
            <p className={styles.hint} data-yumi-protected="" data-home-hint="">{t.home.yumiHint}</p>
          )}
        </div>
      </div>
    </>
  );
}
