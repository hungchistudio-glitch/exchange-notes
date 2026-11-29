"use client";

import { ArrowUpRight, Minus, Plus, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { readOutbox, subscribeToOutbox } from "@/lib/offline/vocabulary";
import { scopeParam, scopedReviewCount, type ReviewScope } from "@/lib/review/scope";
import type { VocabularyItem } from "@/lib/types/app";
import { buildWordSculpture, matchesGroup, MAX_TILES, type SculptureGrouping } from "@/lib/vocabulary/wordSculpture";
import type { SculptureScene, SculptureView } from "@/lib/yumi3d/wordSculpture";

import styles from "./WordSculpture.module.css";

/* =========================================================
   Word Yumi's screen (Chi, 2026-11-28: 詞語雕塑)

   See your own Yumi in your words, turn her, choose a word, hear and read
   it, review its group, and come back to the same place. The stage is
   lib/yumi3d/wordSculpture.ts (loaded with three.js only when this view
   opens); where each word sits is lib/vocabulary/wordSculpture.ts.

   Touch: a drag of more than 8px turns her and never opens a word on
   release; two fingers zoom and never choose a word; a tap chooses the
   card under it. Turning has limits and stops; nothing spins on its own.
   Everything can also be done from the list below the stage, which holds
   every word of the view (not only the ones on stage) and is the keyboard's
   way through.

   The chosen word is real text here, not the stage's picture of it: its
   two languages, its reading (SpokenText draws furigana and the rest), its
   part of speech and example when it has them (a plain "none yet" when it
   does not), its status, and a key to review its group.
   ========================================================= */

const DRAG_PX = 8;
const STATE_KEY = "exchange-notes:word-yumi";
const LIST_LIMIT = 60;

type Rows = {
  collections: Array<{ id: string; name: string; emoji: string | null }>;
  members: Array<{ collection_id: string; vocabulary_item_id: string }>;
};

type Saved = { owner: string; filter: string | null; selected: string | null; view: SculptureView; at: number };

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

export default function WordSculpture({
  items,
  library,
  rows,
  learningLanguage,
  supportLanguage,
  from,
  cosmic,
  onFallback,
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
  /** The stage cannot be drawn (no WebGL, or it was lost): the star map instead. */
  onFallback: () => void;
}) {
  const { t, locale } = useTranslation();
  const copy = t.starMap.wordYumi;
  const statuses = t.vocabulary.search.statuses;
  const owner = library[0]?.user_id ?? null;
  const saved = useMemo(() => readSaved(owner), [owner]);

  const [engine, setEngine] = useState<typeof import("@/lib/yumi3d/wordSculpture") | null>(null);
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<SculptureScene | null>(null);
  /* Which cards the stage has drawn, and whether each was still waiting for the server. */
  const known = useRef<Map<string, boolean> | null>(null);
  const fallbackRef = useRef(onFallback);
  useEffect(() => { fallbackRef.current = onFallback; }, [onFallback]);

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
      categoryNames: t.starMap.kinds as Record<string, string>,
    }),
    [rows, t.starMap.kinds],
  );

  const sculpture = useMemo(
    () => (engine ? buildWordSculpture(items, learningLanguage, grouping, engine.YUMI_SHAPE, selected) : null),
    [engine, items, learningLanguage, grouping, selected],
  );
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const tileIndex = useMemo(() => new Map((sculpture?.tiles ?? []).map((tile, index) => [tile.id, index])), [sculpture]);

  /* The stage: made once three.js is here, again if the mode changes. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!engine || !canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = engine.createWordSculptureScene(canvas, { cosmic, reducedMotion: reduced, onContextLost: () => fallbackRef.current() });
    if (!scene) {
      fallbackRef.current();
      return;
    }
    sceneRef.current = scene;
    scene.setSkeleton(engine.YUMI_SHAPE ? buildWordSculpture([], learningLanguage, { collections: [], categoryNames: {} }, engine.YUMI_SHAPE).skeleton : []);
    if (saved?.view) scene.setView(saved.view, true);
    const observer = new ResizeObserver(() => scene.resize());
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

  /* The cards. A word that joins while the view is open settles into place
     once; a word still waiting for the server does not, until it is saved. */
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !sculpture) return;
    scene.setTiles(sculpture.tiles);
    const before = known.current;
    if (!before) scene.arrive();
    const now = new Map<string, boolean>();
    sculpture.tiles.forEach((tile, index) => {
      const waiting = pending.has(tile.id);
      now.set(tile.id, waiting);
      if (before && !waiting && (!before.has(tile.id) || before.get(tile.id))) scene.settle(index);
    });
    known.current = now;
    scene.setPending(sculpture.tiles.map((tile) => (pending.has(tile.id) ? 1 : 0)));
  }, [sculpture, pending]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !sculpture) return;
    scene.setMatch(sculpture.tiles.map((tile) => {
      const item = byId.get(tile.id);
      return item && matchesGroup(item, filter, grouping) ? 1 : 0;
    }));
  }, [sculpture, filter, byId, grouping]);

  useEffect(() => {
    sceneRef.current?.setSelected(selected ? tileIndex.get(selected) ?? null : null);
  }, [selected, tileIndex, sculpture]);

  /* Where the reader is, kept for the way back from a review. */
  const remember = useCallback(() => {
    if (!owner) return;
    try {
      const view = sceneRef.current?.view() ?? saved?.view ?? { yaw: 0, pitch: 0, zoom: 1 };
      const state: Saved = { owner, filter, selected, view, at: Date.now() };
      window.sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Private mode: the way back opens the view fresh.
    }
  }, [owner, filter, selected, saved]);

  /* ---- touch: drag turns, two fingers zoom, a tap chooses ---- */
  const gesture = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    startX: number;
    startY: number;
    moved: boolean;
    pinch: number | null;
    multi: boolean;
  }>({ pointers: new Map(), startX: 0, startY: 0, moved: false, pinch: null, multi: false });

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
    const wasTap = g.pointers.size === 1 && !g.moved && !g.multi;
    g.pointers.delete(event.pointerId);
    if (g.pointers.size < 2) g.pinch = null;
    if (!wasTap) return;
    const box = event.currentTarget.getBoundingClientRect();
    const index = sceneRef.current?.pick(event.clientX - box.left, event.clientY - box.top) ?? null;
    const tile = index === null ? null : sculpture?.tiles[index];
    setSelected(tile ? tile.id : null);
    setScopeChoice(null);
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
    const newest = [...matching].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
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
    const kind = chosen.category in t.starMap.kinds ? chosen.category : "other";
    return [{ key: `k:${kind}`, name: (t.starMap.kinds as Record<string, string>)[kind] ?? kind, scope: { kind: "category", category: kind } as ReviewScope, members: null }];
  }, [chosen, rows, t.starMap.kinds]);
  // With several collections the reader chooses; it never depends on the order rows came back in.
  const scope = scopes.length === 1 ? scopes[0] : scopes.find((entry) => entry.key === scopeChoice) ?? null;
  const reviewCount = scope ? scopedReviewCount(library as unknown as Record<string, unknown>[], scope.scope, scope.members, learningLanguage) : 0;
  const door = from === "home" ? "word-yumi-home" : "word-yumi";
  const reviewHref = scope ? `/review?scope=${encodeURIComponent(scopeParam(scope.scope))}&lang=${learningLanguage}&from=${door}` : null;

  const tag = getLanguage(wordLang).speechTag;
  const supportTag = getLanguage(supportLanguage).speechTag;
  const empty = items.length === 0;

  return (
    <div className={styles.view} data-cosmic={cosmic ? "true" : "false"}>
      <div className={styles.filters} role="group" aria-label={copy.filterLabel}>
        <button type="button" className={styles.chip} aria-pressed={filter === null} onClick={() => setFilter(null)}>
          {copy.all}
        </button>
        {(sculpture?.groups ?? []).map((group) => (
          <button key={group.key} type="button" className={styles.chip} aria-pressed={filter === group.key} onClick={() => setFilter(filter === group.key ? null : group.key)}>
            {group.emoji ? `${group.emoji} ` : ""}
            {group.name}
          </button>
        ))}
      </div>

      <div className={styles.layout}>
        <div className={styles.stageColumn}>
          <div className={styles.stage}>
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
              onKeyDown={onStageKey}
            />
            {empty ? (
              <div className={styles.empty}>
                <p>{copy.empty}</p>
                <Link href="/vocabulary?widgetAction=add-word" className={styles.emptyAction}>
                  {copy.emptyAction}
                </Link>
              </div>
            ) : null}
            <div className={styles.stageKeys}>
              <button type="button" className={styles.key} aria-label={copy.reset} title={copy.reset} onClick={() => engine && sceneRef.current?.setView(engine.HOME_VIEW)}>
                <RotateCcw size={15} aria-hidden="true" />
              </button>
              <button type="button" className={styles.key} aria-label={t.starMap.zoomOut} onClick={() => sceneRef.current?.zoomBy(0.8)}>
                <Minus size={15} aria-hidden="true" />
              </button>
              <button type="button" className={styles.key} aria-label={t.starMap.zoomIn} onClick={() => sceneRef.current?.zoomBy(1.25)}>
                <Plus size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
          <p className={styles.counts}>
            {shownMatching === matching.length
              ? fill(copy.countsAll, { total: String(matching.length) })
              : fill(copy.counts, { shown: String(shownMatching), total: String(matching.length) })}
          </p>
        </div>

        <div className={styles.side}>
          {chosen ? (
            <section key={chosen.id} className={styles.card} aria-label={word}>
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
                <button type="button" className={styles.key} aria-label={copy.closeCard} onClick={() => setSelected(null)}>
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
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
              {offStage ? <p className={styles.note}>{fill(copy.notShown, { count: String(MAX_TILES) })}</p> : null}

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
              <Link href={`/vocabulary?widgetAction=open-word&widgetWordId=${encodeURIComponent(chosen.id)}`} className={styles.open}>
                {t.starMap.openWord}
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
            />
            <ul aria-label={copy.listLabel}>
              {found.slice(0, LIST_LIMIT).map((item) => {
                const itemTexts = (item.texts as Partial<Record<LanguageCode, string>>) ?? {};
                const label = itemTexts[learningLanguage]?.trim() || item.word;
                const gloss = itemTexts[supportLanguage]?.trim() || item.translation;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={styles.row}
                      aria-current={selected === item.id ? "true" : undefined}
                      onClick={() => {
                        setSelected(item.id);
                        setScopeChoice(null);
                      }}
                    >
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
