"use client";

import { ArrowUpRight, Minus, Plus, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import useVocabulary from "@/hooks/useVocabulary";
import { reducedMotion, takeFullArrival } from "@/lib/discover/newsWindDay";
import { deviceTilt, watchDeviceMotion } from "@/lib/home/deviceMotion";
import { fill, plural } from "@/lib/i18n/format";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { readOutbox, subscribeToOutbox } from "@/lib/offline/vocabulary";
import { scopeParam, scopedReviewCount, type ReviewScope } from "@/lib/review/scope";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { VocabularyItem } from "@/lib/types/app";
import { buildWordSculpture, matchesGroup, MAX_TILES, type SculptureGrouping } from "@/lib/vocabulary/wordSculpture";
import { reviewChanges, snapshotOf, type StatusSnapshot } from "@/lib/vocabulary/wordYumiReturn";
import type { Arrival, FrameInfo, SculptureScene, SculptureView } from "@/lib/yumi3d/wordSculpture";

import styles from "./WordSculpture.module.css";

/* =========================================================
   Word Yumi's screen (Chi, 2026-11-28: 詞語雕塑)

   See your own Yumi in your words, turn her, choose a word, hear and read
   it, review its group, and come back to the same place. The stage is
   lib/yumi3d/wordSculpture.ts (loaded with three.js only when this view
   opens); where each word sits is lib/vocabulary/wordSculpture.ts.

   Touch: a drag of more than 8px turns her and never opens a word on
   release; two fingers zoom and never choose a word; a tap chooses the
   card under it. Turning has limits and stops. Everything can also be done
   from the list below the stage, which holds every word of the view (not
   only the ones on stage) and is the keyboard's way through; where the
   stage cannot be drawn at all, the list is the view.

   The second pass (Chi, 2026-11-29: 更酷更科幻):
   - she arrives as a cyclone of her own words that condenses into her,
     the outside first and the eye last; the controls round the stage are
     let go by the same wind as she forms (once a day in full, then short;
     the way back from a review only settles, she is already standing);
   - a tap locks onto a word: a reticle closes on it, the camera turns and
     comes in, its neighbours step aside, lines grow to the rest of its
     group, and its card unfolds out of the little card on her body;
   - a scan passes down her when she forms and when the filter changes;
     in Cosmic it is read out (her parts, the scan's count, the angle);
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

   The chosen word is real text here, not the stage's picture of it: its
   two languages, its reading (SpokenText draws furigana and the rest), its
   part of speech and example when it has them (a plain "none yet" when it
   does not), its status, and a key to review its group.
   ========================================================= */

const DRAG_PX = 8;
const STATE_KEY = "exchange-notes:word-yumi";
const LIST_LIMIT = 60;
/** The pieces round the stage the cyclone's wind lets go of (list rows past these just appear). */
const CONDENSED_ROWS = 10;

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

const STATUS_NUMBER = { new: 0, learning: 1, mastered: 2 } as const;

/* Phones and narrow windows: the chosen word is a sheet, not a side column. */
const NARROW = "(max-width: 1023px)";
const watchNarrow = (change: () => void) => {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const isNarrow = () => window.matchMedia(NARROW).matches;
const byNewest = (a: VocabularyItem, b: VocabularyItem) => Date.parse(b.created_at) - Date.parse(a.created_at) || (a.id < b.id ? -1 : 1);

export default function WordSculpture({
  items,
  library,
  rows,
  learningLanguage,
  supportLanguage,
  from,
  cosmic,
  arrival: arrivalOverride,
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
  /** For the review page only: how she arrives, instead of today's choice. */
  arrival?: Arrival;
}) {
  const { t, locale } = useTranslation();
  const copy = t.wordYumi;
  const statuses = t.vocabulary.search.statuses;
  const { refresh } = useVocabulary();
  const owner = library[0]?.user_id ?? null;
  const saved = useMemo(() => readSaved(owner), [owner]);

  const [engine, setEngine] = useState<typeof import("@/lib/yumi3d/wordSculpture") | null>(null);
  const [fellBack, setFellBack] = useState(false);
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
  const [scopeChoice, setScopeChoice] = useState<string | null>(null);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  /* Set once the library has been read again after a review: the wave can run. */
  const [refreshedFor, setRefreshedFor] = useState<Saved | null>(null);
  const narrow = useSyncExternalStore(watchNarrow, isNarrow, () => false);
  /* The phone's sheet is pulled up for this word (a new word starts short). */
  const [expandedFor, setExpandedFor] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<SculptureScene | null>(null);
  /* Which cards the stage has drawn, and whether each was still waiting for the server. */
  const known = useRef<Map<string, boolean> | null>(null);
  const arrivalRef = useRef<Arrival | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const reticleInner = useRef<HTMLSpanElement | null>(null);
  const scanReadout = useRef<HTMLParagraphElement | null>(null);
  const angleReadout = useRef<HTMLParagraphElement | null>(null);
  const liveRef = useRef<HTMLParagraphElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef(new Map<string, HTMLButtonElement>());
  const hudRef = useRef<HTMLDivElement | null>(null);
  const keysRef = useRef<HTMLDivElement | null>(null);
  /* Where the names may not go (the readouts, the keys), and the stage's size: read once per size. */
  const layoutRef = useRef<{ width: number; height: number; keep: Array<{ l: number; r: number; t: number; b: number }> } | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const waved = useRef(false);
  const fallBack = useCallback(() => setFellBack(true), []);
  const fallbackRef = useRef(fallBack);

  /* three.js and the stage arrive with this view, never with the library. */
  useEffect(() => {
    let alive = true;
    import("@/lib/yumi3d/wordSculpture")
      .then((module) => alive && setEngine(module))
      .catch(() => alive && fallbackRef.current());
    return () => {
      alive = false;
    };
  }, []);

  /*
   * How she arrives, chosen before the first paint so the controls the
   * cyclone lets go of are not seen first: the way back from a review
   * settles, reduced motion has none, and otherwise today's first visit has
   * the full cyclone and the rest a short one.
   */
  useLayoutEffect(() => {
    const kind: Arrival =
      arrivalOverride ?? (saved ? "settle" : reducedMotion() ? "none" : takeFullArrival(new Date(), "word-yumi") ? "cyclone" : "cyclone-short");
    arrivalRef.current = kind;
    if (rootRef.current) rootRef.current.dataset.arrival = kind.startsWith("cyclone") ? "waiting" : "none";
    // Read once: how she arrived does not change while she stands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Words still waiting to reach the server are shown as such, never as saved. */
  useEffect(() => {
    let alive = true;
    const read = () =>
      void readOutbox()
        .then((mutations) => {
          if (!alive) return;
          const ids = new Set<string>();
          for (const mutation of mutations) if (mutation.kind === "insert") ids.add(mutation.item.id);
          setPending(ids);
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

  /* A word chosen in the list but past the stage's budget is brought onto it; nothing else re-lays on a tap. */
  const newestIds = useMemo(() => new Set([...items].sort(byNewest).slice(0, MAX_TILES).map((item) => item.id)), [items]);
  const include = selected && !newestIds.has(selected) ? selected : null;
  const sculpture = useMemo(
    () => (engine ? buildWordSculpture(items, learningLanguage, grouping, engine.YUMI_SHAPE, include) : null),
    [engine, items, learningLanguage, grouping, include],
  );
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const tileIndex = useMemo(() => new Map((sculpture?.tiles ?? []).map((tile, index) => [tile.id, index])), [sculpture]);

  /* ---- what the stage reports, written straight to the DOM (no render per frame) ---- */
  const hudCopy = useRef(copy.hud);
  const shownRef = useRef(0);
  const lastAngle = useRef("");
  useEffect(() => {
    hudCopy.current = copy.hud;
    shownRef.current = sculpture?.shown ?? 0;
  }, [copy.hud, sculpture]);
  const onFrame = useCallback((info: FrameInfo) => {
    const reticle = reticleRef.current;
    if (reticle) {
      if (info.lock) {
        reticle.dataset.on = "true";
        reticle.style.transform = `translate3d(${info.lock.x}px, ${info.lock.y}px, 0)`;
        reticle.style.setProperty("--lock-size", `${Math.round(info.lock.size + 14)}px`);
      } else reticle.dataset.on = "false";
    }
    if (info.scan && scanReadout.current) {
      scanReadout.current.textContent = fill(hudCopy.current.scan, { shown: String(info.scan.passed), total: String(shownRef.current) });
      scanReadout.current.dataset.scanning = info.scan.progress < 1 ? "true" : "false";
    }
    /* Each group's name, where the stage says, inside it, clear of the readouts
       and the keys, and never over a name already placed. */
    const stage = stageRef.current;
    if (stage && !layoutRef.current) {
      const keep = [hudRef.current, keysRef.current]
        .filter((element): element is HTMLDivElement => Boolean(element))
        .map((element) => ({ l: element.offsetLeft, r: element.offsetLeft + element.offsetWidth, t: element.offsetTop, b: element.offsetTop + element.offsetHeight }));
      layoutRef.current = { width: stage.clientWidth, height: stage.clientHeight, keep };
    }
    const layout = layoutRef.current;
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
      const box = { l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 };
      const covered = shown.some((other) => box.l < other.r + 4 && box.r > other.l - 4 && box.t < other.b + 2 && box.b > other.t - 2);
      const alpha = covered ? 0 : label.alpha;
      element.style.transform = `translate3d(${Math.round(box.l)}px, ${Math.round(box.t)}px, 0)`;
      element.style.opacity = alpha.toFixed(2);
      element.dataset.on = alpha > 0.4 ? "true" : "false";
      if (alpha > 0.05) shown.push(box);
    }
    for (const [key, element] of labelRefs.current) {
      if (seen.has(key)) continue;
      element.style.opacity = "0";
      element.dataset.on = "false";
    }
    if (angleReadout.current) {
      const text = fill(hudCopy.current.angle, {
        yaw: String(Math.round((info.view.yaw * 180) / Math.PI)),
        pitch: String(Math.round((info.view.pitch * 180) / Math.PI)),
        zoom: info.view.zoom.toFixed(1),
      });
      if (text !== lastAngle.current) {
        lastAngle.current = text;
        angleReadout.current.textContent = text;
      }
    }
  }, []);

  /* Landing sounds, gathered so a crowd of cards is a patter, not a din. */
  const landing = useRef({ count: 0, at: 0 });
  const onLand = useCallback(
    (count: number) => {
      const now = performance.now();
      landing.current.count += count;
      if (now - landing.current.at < 45) return;
      interfaceSounds.land(landing.current.count, cosmic);
      landing.current = { count: 0, at: now };
    },
    [cosmic],
  );
  /* The core bursts: a rush, and the cyclone's wind begins. */
  const onBurst = useCallback(() => {
    interfaceSounds.warp();
    interfaceSounds.whirl(arrivalRef.current === "cyclone" ? 2.8 : 1.5);
  }, []);
  /* She has formed: the shockwave (a thud, the stage shaking), then the scan. */
  const onFormed = useCallback(() => {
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
      sceneRef.current?.scan(1000);
      interfaceSounds.scan();
    }, 420);
  }, [cosmic]);
  const events = useRef({ onFrame, onLand, onFormed, onBurst });
  useEffect(() => {
    events.current = { onFrame, onLand, onFormed, onBurst };
  }, [onFrame, onLand, onFormed, onBurst]);

  /* The stage: made once three.js is here, again if the mode changes. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!engine || !canvas) return;
    const scene = engine.createWordSculptureScene(canvas, {
      cosmic,
      reducedMotion: reducedMotion(),
      onContextLost: () => fallbackRef.current(),
      onFrame: (info) => events.current.onFrame(info),
      onLand: (count) => events.current.onLand(count),
      onFormed: () => events.current.onFormed(),
      onBurst: () => events.current.onBurst(),
      onTurn: (count) => events.current.onLand(count),
    });
    if (!scene) {
      fallbackRef.current();
      return;
    }
    sceneRef.current = scene;
    scene.setSkeleton(buildWordSculpture([], learningLanguage, { collections: [], categoryNames: {} }, engine.YUMI_SHAPE).skeleton);
    if (saved?.view) scene.setView(saved.view, true);
    const observer = new ResizeObserver(() => {
      layoutRef.current = null;
      scene.resize();
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      scene.dispose();
      sceneRef.current = null;
      known.current = null;
    };
    // The saved view is read once, when the stage is made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, cosmic]);

  /* A place that arrived after the stage was made; and once used, it is spent. */
  useEffect(() => {
    if (!saved) return;
    if (saved.view) sceneRef.current?.setView(saved.view, true);
    try {
      window.sessionStorage.removeItem(STATE_KEY);
    } catch {
      // Nothing was kept.
    }
  }, [saved]);

  /* With nothing to draw on, the list is the view, and the controls are there at once. */
  useEffect(() => {
    if (fellBack && rootRef.current) rootRef.current.dataset.arrival = "none";
  }, [fellBack]);

  /* The cards. The first time, she arrives; after that, a word that joins
     settles into place once, and one still waiting for the server does not,
     until it is saved. */
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !sculpture) return;
    // Only when the cards themselves change: re-laying them lets go of the lock-on.
    scene.setTiles(sculpture.tiles);
    if (!known.current) {
      const kind = arrivalRef.current ?? "none";
      const cyclone = kind === "cyclone" || kind === "cyclone-short";
      scene.arrive(sculpture.tiles.length > 0 ? kind : "settle");
      const root = rootRef.current;
      if (root) {
        const ms = kind === "cyclone" ? 2800 : 1500;
        root.style.setProperty("--wy-ms", `${ms}ms`);
        root.dataset.arrival = cyclone && sculpture.tiles.length > 0 ? kind : "none";
        // Once she has formed, what mounts later (a filtered list) just appears.
        if (cyclone) window.setTimeout(() => root.isConnected && (root.dataset.arrival = "done"), ms + 900);
      }
      // The core gathering: a low hum rising (the wind starts at the burst).
      if (cyclone && sculpture.tiles.length > 0) interfaceSounds.scan();
      known.current = new Map(sculpture.tiles.map((tile) => [tile.id, pending.has(tile.id)]));
    }
    // Read only for the first arrival; later changes are the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sculpture]);

  /* Words joining, or reaching the server: settled into place once, without re-laying the rest. */
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !sculpture) return;
    const before = known.current;
    const now = new Map<string, boolean>();
    sculpture.tiles.forEach((tile, index) => {
      const waiting = pending.has(tile.id);
      now.set(tile.id, waiting);
      if (before && !waiting && (!before.has(tile.id) || before.get(tile.id))) scene.settle(index);
    });
    known.current = now;
    scene.setPending(sculpture.tiles.map((tile) => (pending.has(tile.id) ? 1 : 0)));
  }, [sculpture, pending]);

  /* The filter dims the rest in place, lifts what it keeps, and a scan passes to show them. */
  const filterSeen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !sculpture) return;
    scene.setMatch(
      sculpture.tiles.map((tile) => {
        const item = byId.get(tile.id);
        return item && matchesGroup(item, filter, grouping) ? 1 : 0;
      }),
      filter !== null,
    );
    if (filterSeen.current !== undefined && filterSeen.current !== filter) {
      scene.scan(700);
      interfaceSounds.scan();
    }
    filterSeen.current = filter;
  }, [sculpture, filter, byId, grouping]);

  /* Her eye follows the phone's tilt, where the reader turned that on in Settings (never asked for here). */
  useEffect(() => {
    if (!engine) return;
    const stop = watchDeviceMotion();
    const onTilt = () => {
      if (deviceTilt.live) sceneRef.current?.tilt(deviceTilt.x, deviceTilt.y);
    };
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    return () => {
      window.removeEventListener("deviceorientation", onTilt);
      stop();
    };
  }, [engine]);

  /* The lock-on. */
  const selectedIndex = selected ? tileIndex.get(selected) ?? null : null;
  useEffect(() => {
    sceneRef.current?.setSelected(selectedIndex);
  }, [selectedIndex, sculpture]);

  /* The reticle closes on the chosen card: from wide and turned, onto it. */
  useEffect(() => {
    const inner = reticleInner.current;
    if (!inner || selectedIndex === null || reducedMotion()) return;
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
  const remember = useCallback(() => {
    if (!owner) return;
    try {
      const view = sceneRef.current?.view() ?? saved?.view ?? { yaw: 0, pitch: 0, zoom: 1 };
      const state: Saved = { owner, filter, selected, view, at: Date.now(), statuses: snapshotOf(items, null) };
      window.sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Private mode: the way back opens the view fresh.
    }
  }, [owner, filter, selected, saved, items]);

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
    const scene = sceneRef.current;
    if (!scene || !sculpture || !refreshedFor?.statuses || waved.current) return;
    waved.current = true;
    const { changed, reviewed } = reviewChanges(refreshedFor.statuses, items);
    const changes = changed
      .map((entry) => ({ index: tileIndex.get(entry.id) ?? -1, from: STATUS_NUMBER[entry.from] }))
      .filter((entry) => entry.index >= 0);
    const pulses = reviewed.map((id) => tileIndex.get(id) ?? -1).filter((index) => index >= 0);
    scene.wave(changes, pulses);
    if (changes.length + pulses.length > 0) interfaceSounds.scan();
    if (liveRef.current && changed.length > 0) liveRef.current.textContent = plural(changed.length, locale, copy.waveOne, copy.wave);
  }, [refreshedFor, sculpture, items, tileIndex, locale, copy.wave, copy.waveOne]);

  /* ---- touch: drag turns, two fingers zoom, a tap chooses ---- */
  const gesture = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    startX: number;
    startY: number;
    moved: boolean;
    pinch: number | null;
    multi: boolean;
  }>({ pointers: new Map(), startX: 0, startY: 0, moved: false, pinch: null, multi: false });

  const choose = (id: string | null) => {
    if (id && id !== selected && tileIndex.has(id)) interfaceSounds.lock();
    setSelected(id);
    setScopeChoice(null);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gesture.current;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    g.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (g.pointers.size === 1) {
      g.startX = event.clientX;
      g.startY = event.clientY;
      g.moved = false;
      g.multi = false;
    } else {
      g.multi = true;
      const [a, b] = [...g.pointers.values()];
      g.pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gesture.current;
    // Her eye looks at the finger (or the mouse), pressed or not.
    const box = event.currentTarget.getBoundingClientRect();
    sceneRef.current?.lookAt({ x: event.clientX - box.left, y: event.clientY - box.top });
    const last = g.pointers.get(event.pointerId);
    if (!last) return;
    const scene = sceneRef.current;
    g.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (g.pointers.size >= 2) {
      const [a, b] = [...g.pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.pinch) scene?.zoomBy(distance / g.pinch);
      g.pinch = distance;
      g.moved = true;
      return;
    }
    if (!g.moved && Math.hypot(event.clientX - g.startX, event.clientY - g.startY) > DRAG_PX) g.moved = true;
    if (g.moved) scene?.rotateBy(event.clientX - last.x, event.clientY - last.y);
  };
  const onPointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gesture.current;
    if (event.pointerType !== "mouse") sceneRef.current?.lookAt(null);
    const wasTap = g.pointers.size === 1 && !g.moved && !g.multi;
    g.pointers.delete(event.pointerId);
    if (g.pointers.size < 2) g.pinch = null;
    if (!wasTap) return;
    const box = event.currentTarget.getBoundingClientRect();
    const index = sceneRef.current?.pick(event.clientX - box.left, event.clientY - box.top) ?? null;
    const tile = index === null ? null : sculpture?.tiles[index];
    choose(tile ? tile.id : null);
  };
  const onPointerCancel = (event: React.PointerEvent<HTMLCanvasElement>) => {
    gesture.current.pointers.delete(event.pointerId);
    gesture.current.pinch = null;
  };

  /* A wheel or trackpad zooms; it never scrolls the page under the stage. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      sceneRef.current?.zoomBy(Math.exp(-event.deltaY * 0.0015));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [engine]);

  const onStageKey = (event: React.KeyboardEvent<HTMLCanvasElement>) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const step = 40;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => scene.rotateBy(-step, 0),
      ArrowRight: () => scene.rotateBy(step, 0),
      ArrowUp: () => scene.rotateBy(0, -step),
      ArrowDown: () => scene.rotateBy(0, step),
      "+": () => scene.zoomBy(1.25),
      "=": () => scene.zoomBy(1.25),
      "-": () => scene.zoomBy(0.8),
      "0": () => engine && scene.setView(engine.HOME_VIEW),
    };
    const act = keys[event.key];
    if (act) {
      event.preventDefault();
      act();
    }
  };

  /* ---- the list, the counts and the chosen word ---- */
  const matching = useMemo(() => items.filter((item) => matchesGroup(item, filter, grouping)), [items, filter, grouping]);
  const shownMatching = (sculpture?.tiles ?? []).filter((tile) => {
    const item = byId.get(tile.id);
    return item ? matchesGroup(item, filter, grouping) : false;
  }).length;
  const found = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(locale);
    const newest = [...matching].sort(byNewest);
    if (!needle) return newest;
    return newest.filter((item) =>
      [item.word, item.translation, ...Object.values((item.texts as Record<string, string | undefined>) ?? {})]
        .some((text) => text?.toLocaleLowerCase(locale).includes(needle)),
    );
  }, [matching, query, locale]);

  const chosen = selected ? byId.get(selected) : undefined;
  const chosenTile = selected ? sculpture?.tiles[tileIndex.get(selected) ?? -1] : undefined;
  const offStage = Boolean(chosen && sculpture && !tileIndex.has(chosen.id));
  const texts = (chosen?.texts as Partial<Record<LanguageCode, string>> | undefined) ?? {};
  const examples = (chosen?.examples as Partial<Record<LanguageCode, string>> | undefined) ?? {};
  const wordLang = (chosenTile?.lang ?? (texts[learningLanguage] ? learningLanguage : chosen?.word_language ?? learningLanguage)) as LanguageCode;
  const word = chosen ? (texts[wordLang]?.trim() || chosen.word) : "";
  const meaning = chosen ? (texts[supportLanguage]?.trim() || (chosen.translation_language === supportLanguage ? chosen.translation : "")) : "";
  const example = chosen ? (examples[wordLang]?.trim() || (chosen.word_language === wordLang ? chosen.example_sentence : null)) : null;

  /* Its lines on the stage: the rest of its group there. */
  const linkGroup = chosenTile ? sculpture?.groups.find((group) => group.key === chosenTile.group) : undefined;
  const linkCount = chosenTile ? (sculpture?.tiles ?? []).filter((tile) => tile.group === chosenTile.group).length - 1 : 0;

  /* Its groups: each of its collections, or its kind when it has none. */
  const scopes = useMemo(() => {
    if (!chosen) return [] as Array<{ key: string; name: string; scope: ReviewScope; members: Set<string> | null }>;
    const inCollections = (rows?.collections ?? []).filter((collection) =>
      (rows?.members ?? []).some((member) => member.collection_id === collection.id && member.vocabulary_item_id === chosen.id),
    );
    if (inCollections.length > 0) {
      return inCollections.map((collection) => ({
        key: `c:${collection.id}`,
        name: `${collection.emoji ? `${collection.emoji} ` : ""}${collection.name}`,
        scope: { kind: "collection", id: collection.id } as ReviewScope,
        members: new Set((rows?.members ?? []).filter((member) => member.collection_id === collection.id).map((member) => member.vocabulary_item_id)),
      }));
    }
    const kind = chosen.category in copy.kinds ? chosen.category : "other";
    return [{ key: `k:${kind}`, name: (copy.kinds as Record<string, string>)[kind] ?? kind, scope: { kind: "category", category: kind } as ReviewScope, members: null }];
  }, [chosen, rows, copy.kinds]);
  // With several collections the reader chooses; it never depends on the order rows came back in.
  const scope = scopes.length === 1 ? scopes[0] : scopes.find((entry) => entry.key === scopeChoice) ?? null;
  const reviewCount = scope ? scopedReviewCount(library as unknown as Record<string, unknown>[], scope.scope, scope.members, learningLanguage) : 0;
  const door = from === "home" ? "word-yumi-home" : "word-yumi";
  const reviewHref = scope ? `/review?scope=${encodeURIComponent(scopeParam(scope.scope))}&lang=${learningLanguage}&from=${door}` : null;

  /* The card unfolds out of the little card on her body (or, chosen from the list, rises into place). */
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card || !chosen || reducedMotion() || typeof card.animate !== "function") return;
    const canvas = canvasRef.current;
    const point = selectedIndex !== null && canvas ? sceneRef.current?.project(selectedIndex) : null;
    const rect = card.getBoundingClientRect();
    let from = "translate3d(0, 14px, 0) scale(0.96)";
    if (point && canvas) {
      const stage = canvas.getBoundingClientRect();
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
    // On a phone, the stage is brought fully into view above the sheet.
    if (narrow) rootRef.current?.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
    // Once per word chosen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen?.id]);

  /* The sheet over the foot of the stage: the picture moves up so the word stays in sight. */
  const expanded = Boolean(chosen && expandedFor === chosen.id);
  useEffect(() => {
    const card = cardRef.current;
    const stage = stageRef.current;
    const root = rootRef.current;
    if (!narrow || !card || !stage || !root) {
      sceneRef.current?.setInset(0);
      root?.style.removeProperty("--sheet-h");
      return;
    }
    const measure = () => {
      const sheet = card.getBoundingClientRect();
      const box = stage.getBoundingClientRect();
      sceneRef.current?.setInset(Math.max(0, Math.min(box.height * 0.6, box.bottom - sheet.top)));
      root.style.setProperty("--sheet-h", `${Math.round(sheet.height)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    root.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      root.removeEventListener("scroll", measure);
      sceneRef.current?.setInset(0);
      root.style.removeProperty("--sheet-h");
    };
  }, [narrow, chosen?.id, expanded]);

  /* The sheet's grip: a tap pulls it up or lets it down; a drag down past a little closes it. */
  const grip = useRef<{ y: number; dy: number; id: number } | null>(null);
  const onGripDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    grip.current = { y: event.clientY, dy: 0, id: event.pointerId };
  };
  const onGripMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const g = grip.current;
    const card = cardRef.current;
    if (!g || !card || g.id !== event.pointerId) return;
    g.dy = event.clientY - g.y;
    card.style.transition = "none";
    card.style.transform = `translate3d(0, ${Math.max(-40, g.dy)}px, 0)`;
  };
  const onGripUp = () => {
    const g = grip.current;
    const card = cardRef.current;
    grip.current = null;
    if (!g || !card || !chosen) return;
    card.style.transition = "";
    card.style.transform = "";
    if (Math.abs(g.dy) < 6) setExpandedFor(expanded ? null : chosen.id);
    else if (g.dy < -30) setExpandedFor(chosen.id);
    else if (g.dy > 70) {
      if (expanded) setExpandedFor(null);
      else choose(null);
    }
  };

  const tag = getLanguage(wordLang).speechTag;
  const supportTag = getLanguage(supportLanguage).speechTag;
  const empty = items.length === 0;
  const parts = useMemo(() => {
    const counts = { U: 0, I: 0, O: 0 };
    for (const tile of sculpture?.tiles ?? []) counts[tile.part] += 1;
    return counts;
  }, [sculpture]);

  let condense = 0;
  const piece = () => ({ "data-condense": "", style: { "--i": condense++ } as React.CSSProperties });

  return (
    <div
      ref={rootRef}
      className={styles.view}
      data-cosmic={cosmic ? "true" : "false"}
      data-arrival="waiting"
      data-sheet={narrow && chosen ? "true" : "false"}
    >
      <div className={styles.filters} role="group" aria-label={copy.filterLabel}>
        <button type="button" className={styles.chip} aria-pressed={filter === null} onClick={() => setFilter(null)} {...piece()}>
          {copy.all}
        </button>
        {(sculpture?.groups ?? []).map((group) => (
          <button
            key={group.key}
            type="button"
            className={styles.chip}
            aria-pressed={filter === group.key}
            onClick={() => setFilter(filter === group.key ? null : group.key)}
            {...piece()}
          >
            {group.emoji ? `${group.emoji} ` : ""}
            {group.name}
          </button>
        ))}
      </div>

      <div className={styles.layout}>
        <div className={styles.stageColumn}>
          {fellBack ? (
            <p className={styles.fallback} role="status">{copy.fallback}</p>
          ) : (
            <div ref={stageRef} className={styles.stage} data-stage="">
              <canvas
                ref={canvasRef}
                className={styles.canvas}
                tabIndex={0}
                role="img"
                aria-label={fill(copy.stageLabel, { count: String(sculpture?.shown ?? 0) })}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
                onPointerLeave={() => sceneRef.current?.lookAt(null)}
                onKeyDown={onStageKey}
              />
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
                  onClick={() => setFilter(filter === group.key ? null : group.key)}
                >
                  {group.emoji ? <span aria-hidden="true">{group.emoji}</span> : null}
                  <span>{group.name}</span>
                  <i>{group.shown}</i>
                </button>
              ))}
              {/* The lock-on's reticle, placed by the stage on every frame. */}
              <div ref={reticleRef} className={styles.reticle} data-on="false" aria-hidden="true">
                <span ref={reticleInner} className={styles.reticleInner}>
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                {cosmic && chosen ? <span className={styles.reticleLabel}>{copy.hud.lock}</span> : null}
              </div>
              {/* Cosmic's readouts: her parts, the scan, the angle (Chi: 全像掃描). */}
              {cosmic && !empty ? (
                <div ref={hudRef} className={styles.hud} aria-hidden="true" {...piece()}>
                  <p>{fill(copy.hud.parts, { u: String(parts.U), i: String(parts.I), o: String(parts.O) })}</p>
                  <p ref={scanReadout}>{fill(copy.hud.scan, { shown: String(sculpture?.shown ?? 0), total: String(items.length) })}</p>
                  <p ref={angleReadout} className={styles.hudAngle} />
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
                <button type="button" className={styles.key} aria-label={copy.reset} title={copy.reset} onClick={() => engine && sceneRef.current?.setView(engine.HOME_VIEW)} {...piece()}>
                  <RotateCcw size={15} aria-hidden="true" />
                </button>
                <button type="button" className={styles.key} aria-label={copy.zoomOut} onClick={() => sceneRef.current?.zoomBy(0.8)} {...piece()}>
                  <Minus size={15} aria-hidden="true" />
                </button>
                <button type="button" className={styles.key} aria-label={copy.zoomIn} onClick={() => sceneRef.current?.zoomBy(1.25)} {...piece()}>
                  <Plus size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          <p className={styles.counts} {...piece()}>
            {shownMatching === matching.length
              ? fill(copy.countsAll, { total: String(matching.length) })
              : fill(copy.counts, { shown: String(shownMatching), total: String(matching.length) })}
          </p>
          {/* What a review changed, said for anyone not watching the wave. */}
          <p ref={liveRef} className={styles.live} role="status" aria-live="polite" />
        </div>

        <div className={styles.side}>
          {chosen ? (
            <section key={chosen.id} ref={cardRef} className={styles.card} aria-label={word} data-expanded={expanded || !narrow ? "true" : "false"}>
              {narrow ? (
                <button
                  type="button"
                  className={styles.grip}
                  aria-label={expanded ? copy.sheetLess : copy.sheetMore}
                  aria-expanded={expanded}
                  onPointerDown={onGripDown}
                  onPointerMove={onGripMove}
                  onPointerUp={onGripUp}
                  onPointerCancel={onGripUp}
                />
              ) : null}
              <div className={styles.cardHead}>
                <div className={styles.cardWords}>
                  <p className={styles.word} lang={tag}>
                    <SpokenText text={word} lang={tag} />
                  </p>
                  <p className={styles.meaning} lang={supportTag}>
                    {meaning ? <SpokenText text={meaning} lang={supportTag} /> : <span className={styles.missing}>{copy.noMeaning}</span>}
                  </p>
                </div>
                <SpeakKey text={word} lang={tag} iconSize={14} className={styles.key} />
                <button type="button" className={styles.key} aria-label={copy.closeCard} onClick={() => choose(null)}>
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <div className={styles.cardMore}>
              <dl className={styles.facts}>
                <div>
                  <dt>{copy.partOfSpeech}</dt>
                  <dd>{chosen.part_of_speech?.trim() || <span className={styles.missing}>{copy.noPartOfSpeech}</span>}</dd>
                </div>
                <div>
                  <dt>{copy.status}</dt>
                  <dd data-status={chosen.status}>{statuses[chosen.status]}{pending.has(chosen.id) ? ` · ${copy.pending}` : ""}</dd>
                </div>
              </dl>
              <p className={styles.example} lang={tag}>
                {example ? <SpokenText text={example} lang={tag} /> : <span className={styles.missing}>{copy.noExample}</span>}
              </p>
              {linkGroup && linkCount > 0 ? (
                <p className={styles.links}>
                  <span className={styles.linksMark} aria-hidden="true" />
                  {plural(linkCount, locale, copy.linksOne, copy.links, { name: `${linkGroup.emoji ? `${linkGroup.emoji} ` : ""}${linkGroup.name}` })}
                </p>
              ) : null}
              {offStage ? <p className={styles.note}>{fill(copy.notShown, { count: String(MAX_TILES) })}</p> : null}
              </div>

              {scopes.length > 1 ? (
                <div className={styles.scopes} role="group" aria-label={copy.chooseGroup}>
                  <p className={styles.note}>{copy.chooseGroup}</p>
                  {scopes.map((entry) => (
                    <button key={entry.key} type="button" className={styles.chip} aria-pressed={scopeChoice === entry.key} onClick={() => setScopeChoice(entry.key)}>
                      {entry.name}
                    </button>
                  ))}
                </div>
              ) : null}
              {scope && reviewHref ? (
                reviewCount > 0 ? (
                  <Link href={reviewHref} className={styles.review} onClick={remember}>
                    {fill(copy.review, { name: scope.name, count: String(reviewCount) })}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                ) : (
                  <p className={styles.note}>{fill(copy.reviewNone, { name: scope.name })}</p>
                )
              ) : null}
              <Link href={`/vocabulary?widgetAction=open-word&widgetWordId=${encodeURIComponent(chosen.id)}`} className={`${styles.open} ${styles.cardMoreLink}`}>
                {copy.openWord}
              </Link>
            </section>
          ) : null}

          <div className={styles.list}>
            <input
              type="search"
              className={styles.search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.search}
              aria-label={copy.search}
              {...piece()}
            />
            <ul aria-label={copy.listLabel}>
              {found.slice(0, LIST_LIMIT).map((item, row) => {
                const itemTexts = (item.texts as Partial<Record<LanguageCode, string>>) ?? {};
                const label = itemTexts[learningLanguage]?.trim() || item.word;
                const gloss = itemTexts[supportLanguage]?.trim() || item.translation;
                return (
                  <li key={item.id} {...(row < CONDENSED_ROWS ? piece() : {})}>
                    <button type="button" className={styles.row} aria-current={selected === item.id ? "true" : undefined} onClick={() => choose(item.id)}>
                      <span className={styles.dot} data-status={item.status} aria-hidden="true" />
                      <span className={styles.rowWord}>{label}</span>
                      <span className={styles.rowGloss}>{gloss}</span>
                      {pending.has(item.id) ? <span className={styles.rowPending}>{copy.pending}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
            {found.length > LIST_LIMIT ? <p className={styles.note}>{fill(copy.more, { count: String(found.length - LIST_LIMIT) })}</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
