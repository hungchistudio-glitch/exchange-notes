"use client";

import { Pencil, X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

import type { LanguageCode } from "@/lib/languages";

import useTranslation from "@/hooks/i18n/useTranslation";
import useReducedMotion from "@/hooks/useReducedMotion";
import { fill, plural } from "@/lib/i18n/format";
import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { constellationIds, foundConstellations } from "@/lib/shop/constellations";
import { isLittleOne, sentence } from "@/lib/shop/companionCollection";
import { formOf, useFamily } from "@/lib/shop/family";
import { formName } from "@/lib/shop/formNames";
import { daysTogether, growthOf, GROWS_AT, LAST_STAGE, REVIEWS_A_WORD, stageFrom, stageOf, wordsToGrow } from "@/lib/shop/growth";
import { ELEMENT_ACCENT, ELEMENT_DAY, elementOf } from "@/lib/shop/elements";
import { bondLevel, careFor, careOf, getCare, movesOf, today, useCalled, useCare, type CareKind, type Move } from "@/lib/shop/petCare";
import { SITUATION, useDayThing } from "@/lib/shop/petSituations";
import { interfaceSounds, wakeForPetVoice } from "@/lib/sound/interfaceSounds";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";
import { loadSkin } from "@/lib/yumi3d/skin/baked";

import CompanionWord, { type CompanionWordHandle } from "./CompanionWord";
import { PetBubble } from "./PetBubble";
import PiecePicture from "./PiecePicture";
import { Favor, PetDoors } from "./PetDoors";
import { DiaryKey, PetHandbook, PetWish } from "./PetWords";
import { roomFor } from "./show/room";
import { usePetting } from "./usePetting";
import care from "./PetCare.module.css";
import styles from "./Family.module.css";

const PetMoves = lazy(() => import("./PetMoves"));
const fetchShow = () => import("./show/PetShow");
const PetShow = lazy(fetchShow);
const PetName = lazy(() => import("./PetName"));
const PetHelp = lazy(() => import("./PetHelp"));
const PostcardBook = lazy(() => import("./PostcardBook"));

/* =========================================================
   首頁靠近看 (Chi, 2026-12-10)

   A tap on a piece she wears on either home brings the camera up to it: the
   jellyfish, the hummingbird and the locket's letters are a fingertip wide
   on her. Her own canvas is lent to this layer while it is open (`lend`),
   so it is the same Yumi and the same creature in the middle of what it was
   doing, and the scene flies the camera there and back
   (lib/yumi3d/scene.ts, lookClosely).

   A drag beside it turns it, a finger to and fro on it strokes it
   (usePetting.ts; Chi, 2026-12-31), a tap on it wakes it. A companion or a hatchling also
   says how long it has been here, how it is growing, and, touched, a word
   that is due or one it brought (CompanionWord); the word it wants to
   learn today and its diary are around it (PetWords, 2026-12-11). The diary
   opens as a book over all of this (`book`): while it is open the rest is
   inert, the focus stays in the book, and Escape closes the book first.

   It says its words in its own voice (B, Chi approved the voices the same
   day): its call before a word said anew and its body on every syllable
   (petSpeech.ts, `speakPiece`); awake and looking at the reader while the
   word waits (`attendPiece`, `lookAt` its own middle); a hop when a word
   comes back or is kept; and a word not remembered flies into it, kept
   (`tuck`).

   Its moves (Chi, 2027-01-01: 1A 2A 3B 4A 5A 6A 7A) are shows: the card folds
   away, the camera goes back to the whole of it and Yumi steps aside, and
   the light, the words and the sounds are PetShow's (show/). One at a time;
   while one is on, a finger on the picture is for that and nothing else.

   Looking after it (Chi, 2026-12-31): the day's small thing is at the top of
   its card until it is done, and its moves, its name and a hand with that
   thing each take the card while they are open (`view`), so the card is
   never longer for them. Shown once there is somewhere to keep it
   (petCare.ts, `known`).
   ========================================================= */

export type Lent = {
  handle: YumiSceneHandle;
  /** Puts her canvas back where it was. */
  giveBack: () => void;
};

const SLOTS = ["head", "brow", "eyewear", "iris", "pupil", "earrings", "mouth", "pin", "neck", "necklace", "charm"] as const;

/** Pieces that can be come up to, from her head down: not her skin, which is all of her. */
export const piecesToSee = (outfit: YumiOutfit): string[] => SLOTS.map(slot => outfit[slot]).filter((id): id is string => !!id && !!shopItem(id));

/**
 * Where the piece goes on the screen, and how big half of it is: what the
 * stylesheet says (Family.module.css, `--piece-y`, `--piece-r`), read from
 * its probe, so the camera and the panel always agree. Without one (or a
 * page that lays nothing out), the same sum at the type's usual size.
 */
function place(width: number, height: number, probe?: HTMLElement | null) {
  const box = probe?.getBoundingClientRect();
  if (box && box.width > 0 && box.height > 0) return { x: width / 2, y: box.height, r: box.width };
  const room = Math.max(96, height - Math.min(28 * 16, height * 0.66) - 80);
  return { x: width / 2, y: 64 + room / 2, r: Math.min(width * 0.3, room * 0.46, 190) };
}

/** It sings with its mouth round and open. */
const SINGS = { shape: "round", lips: false, shut: false, ms: 420, open: 0.8, hold: false } as const;
/** What is said about it stays so long, ms. */
const TOLD_MS = 3_400;

export default function PieceCloseUp({ piece, outfit, lend, onGone, onEvolve, helping }: {
  piece: string;
  /** Come to for the day's small thing: a hand with it at once. */
  helping?: boolean;
  outfit: YumiOutfit;
  /** Hands her canvas to `slot` for as long as this is open; null if she is gone. */
  lend: (slot: HTMLElement) => Lent | null;
  /** All the way back: her canvas is home again. */
  onGone: () => void;
  /** One in here that is ready to evolve is asked to (Chi, 2026-12-15): it goes home and does. */
  onEvolve?: (id: string) => void;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.family;
  const family = useFamily();
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(piece);
  const [leaving, setLeaving] = useState(false);
  const [joy, setJoy] = useState(0);
  const [book, setBook] = useState(false);
  const keeps = useCare(), dayThing = useDayThing(), callIt = useCalled();
  const [view, setView] = useState<"all" | "moves" | "name" | "help">(helping && dayThing ? "help" : "all");
  const [helpKind, setHelpKind] = useState(helping && dayThing ? dayThing.kind : null);
  const [cards, setCards] = useState(false);
  /* What it is performing (`still`: one picture of it), and a move just learned, to be shown as soon as nothing is in the way. */
  const [show, setShow] = useState<{ move: Move; still: boolean; at: { x: number; y: number; r: number }; n: number } | null>(null);
  const [learned, setLearned] = useState<Move | null>(null);
  const [behind, setBehind] = useState<HTMLDivElement | null>(null);
  const cameFrom = useRef<HTMLElement | null>(null);
  const [told, setTold] = useState<{ text: string; hint: boolean; n: number } | null>(null);
  const [careLayer, setCareLayer] = useState<HTMLDivElement | null>(null);
  const heartsRef = useRef<HTMLDivElement>(null);
  const movesKeyRef = useRef<HTMLButtonElement>(null);
  /* Words kept here, before the database's count has come back: the bar
     and "N more words" move with the key (Chi, 2026-12-11: 也連到成長). */
  const [keptHere, setKeptHere] = useState<{ id: string; base: number; count: number } | null>(null);
  const diaryKeyRef = useRef<HTMLButtonElement>(null);
  /* A word not remembered, flying from the card into it (忘記的字牠幫你收著). */
  const [tuck, setTuck] = useState<{ text: string; lang: LanguageCode; from: DOMRect; to: { x: number; y: number }; n: number } | null>(null);
  /* Its word waits for an answer: its eyes rest on the reader, not on nothing. */
  const attending = useRef(false);
  const pieces = useMemo(() => piecesToSee(outfit), [outfit]);
  const slotRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lentRef = useRef<Lent | null>(null);
  const wordRef = useRef<CompanionWordHandle>(null);
  const shownKeyRef = useRef<HTMLButtonElement>(null);
  const nameId = useId();
  const latest = useRef({ lend, onGone });
  useEffect(() => { latest.current = { lend, onGone }; });

  /** Its own middle on the screen: what it looks at to look at the reader. */
  const middle = useCallback(() => {
    const slot = slotRef.current;
    if (!slot) return null;
    const box = slot.getBoundingClientRect(), at = place(slot.clientWidth, slot.clientHeight, probeRef.current);
    return { x: box.left + at.x, y: box.top + at.y };
  }, []);
  const restLook = useCallback(() => {
    const at = attending.current ? middle() : null;
    lentRef.current?.handle.lookAt?.(at ? at.x : null, at?.y);
  }, [middle]);

  const look = useCallback((id: string) => {
    const slot = slotRef.current;
    if (!slot) return false;
    return lentRef.current?.handle.lookClosely?.({ id, ...place(slot.clientWidth, slot.clientHeight, probeRef.current) }) ?? false;
  }, []);

  /* Her canvas comes here before the first paint, so she is never in two
     places or none, and goes home once the camera is all the way back. */
  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const lent = latest.current.lend(slot);
    if (!lent) { latest.current.onGone(); return; }
    lentRef.current = lent;
    return () => {
      lentRef.current = null;
      lent.handle.lookAt?.(null);
      lent.handle.lookClosely?.(null, true);
      lent.giveBack();
    };
  }, []);

  // The book closed: back to the key that opened it, once the panel is no longer inert.
  const hadBook = useRef(false);
  useEffect(() => {
    if (hadBook.current && !book) diaryKeyRef.current?.focus({ preventScroll: true });
    hadBook.current = book;
  }, [book]);

  // Its picture in the row, where it can be seen.
  useEffect(() => { shownKeyRef.current?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: reducedMotion ? "auto" : "smooth" }); }, [shown, reducedMotion]);

  useEffect(() => {
    if (leaving) return;
    if (!look(shown)) queueMicrotask(() => setLeaving(true));
    const resized = () => look(shown);
    window.addEventListener("resize", resized);
    return () => window.removeEventListener("resize", resized);
  }, [shown, leaving, look]);

  /* Come up to, a little one greets the reader once the camera is there
     (Chi, 2026-12-13: 說話前先有反應): a hop and its form's own gesture, a
     knight's salute, a guardian's wings (scene.ts, greetPiece). */
  useEffect(() => {
    if (leaving || !isLittleOne(shown)) return;
    let frame = 0;
    const started = performance.now();
    const wait = () => {
      const handle = lentRef.current?.handle;
      if (!handle) return;
      if ((handle.closeness?.() ?? 1) >= 0.85) { handle.greetPiece?.(shown); return; }
      if (performance.now() - started < 2_000) frame = requestAnimationFrame(wait);
    };
    frame = requestAnimationFrame(wait);
    return () => cancelAnimationFrame(frame);
  }, [shown, leaving]);

  useEffect(() => {
    if (!leaving) return;
    lentRef.current?.handle.lookAt?.(null);
    lentRef.current?.handle.lookClosely?.(null);
    let frame = 0;
    const started = performance.now();
    const wait = () => {
      const handle = lentRef.current?.handle;
      // However the scene is doing, the reader is not kept here.
      if (!handle || (handle.closeness?.() ?? 0) <= 0 || performance.now() - started > 1_600) { latest.current.onGone(); return; }
      frame = requestAnimationFrame(wait);
    };
    frame = requestAnimationFrame(wait);
    return () => cancelAnimationFrame(frame);
  }, [leaving]);

  // Its moves are open: what they are played with is here before one is asked for.
  useEffect(() => { if (view === "moves") void fetchShow().catch(() => {}); }, [view]);
  /* One thing on the card at a time; the way back from it is the key it came from. */
  const viewRef = useRef(view);
  useEffect(() => {
    const was = viewRef.current;
    viewRef.current = view;
    if (view === "all" && was !== "all") (movesKeyRef.current ?? closeRef.current)?.focus({ preventScroll: true });
  }, [view]);

  // ------------------------------------------------ looked after
  const shownItem = shopItem(shown), petCopy = t.petCare;
  const called = shownItem ? callIt(shownItem, language) : "";
  const tell = useCallback((text: string, hint = false) => setTold(now => ({ text, hint, n: (now?.n ?? 0) + 1 })), []);
  const toldOne = told?.n;
  useEffect(() => {
    if (!toldOne) return;
    const timer = window.setTimeout(() => setTold(null), TOLD_MS);
    return () => window.clearTimeout(timer);
  }, [toldOne]);

  const showRef = useRef(show), starting = useRef(false);
  /** One of the moves it has learned, from its beginning to its end; a second is not begun over the first. */
  const perform = useCallback((move: Move) => {
    if (showRef.current || starting.current) return;
    starting.current = true;
    wakeForPetVoice();
    const begin = (lit: boolean) => {
      starting.current = false;
      const handle = lentRef.current?.handle, slot = slotRef.current;
      if (!handle || !slot || showRef.current) return;
      // Its light could not be fetched (no signal, the first time): it does the small one it has always done.
      if (!lit) { handle.performPiece?.(shown, move); return; }
      const plays = handle.playShow?.(shown, move, roomFor(move, slot.clientWidth, slot.clientHeight)) ?? false;
      if (!plays && handle.still) handle.performPiece?.(shown, move);
      cameFrom.current = document.activeElement as HTMLElement | null;
      setTold(null);
      setShow(now => ({ move, still: !plays, at: place(slot.clientWidth, slot.clientHeight, probeRef.current), n: (now?.n ?? 0) + 1 }));
    };
    fetchShow().then(() => begin(true), () => begin(false));
  }, [shown]);
  useEffect(() => {
    const was = showRef.current;
    showRef.current = show;
    // Back to the key it was asked for by, now that the card is no longer inert.
    if (was && !show && cameFrom.current?.isConnected) cameFrom.current.focus({ preventScroll: true });
  }, [show]);
  const shownOut = (whole: boolean) => {
    setShow(null);
    if (!whole || show?.move !== "stars") return;
    const pets = getCare().pets, found = foundConstellations(Object.fromEntries(Object.entries(pets).map(([id, one]) => [id, one.bond])));
    if (found.includes(shown)) tell(sentence(fill(petCopy.skyLit, { name: called, found: found.length.toLocaleString(locale), total: constellationIds().length.toLocaleString(locale) })));
  };
  // Just learned: shown once what the reader is in the middle of (a word to keep, a postcard) is done with.
  const mayShow = !!learned && view !== "help" && !cards && !book && !show && !leaving;
  useEffect(() => {
    if (!mayShow || !learned) return;
    const timer = window.setTimeout(() => { setLearned(null); perform(learned); }, 1_900);
    return () => window.clearTimeout(timer);
  }, [mayShow, learned, perform]);

  /** Something done for it: said if the two are closer for it, and a move that comes with that is shown at once. */
  const grewCloser = useCallback((before: number, line: string) => {
    const now = careOf(getCare(), shown).bond, level = bondLevel(now);
    if (now <= before) return;
    if (level === bondLevel(before)) { tell(line); return; }
    const move = movesOf(now)[level - 1];
    tell(sentence(fill(petCopy.learned, { name: called, move: petCopy.moves[move] })));
    interfaceSounds.reward();
    setLearned(move);
  }, [shown, called, petCopy, tell]);
  const cared = useCallback((kind: CareKind, detail = "") => {
    if (!getCare().known) return;
    const { bond, spots } = careOf(getCare(), shown);
    if (!careFor(shown, kind, detail)) return;
    grewCloser(bond, kind === "spot" ? fill(petCopy.spotFound, { found: (spots.length + 1).toLocaleString(locale) }) : petCopy.closer);
  }, [shown, grewCloser, petCopy, locale]);
  const petting = usePetting({
    pet: shown,
    scene: () => lentRef.current?.handle ?? null,
    layer: heartsRef,
    reducedMotion,
    onStroked: () => cared("stroke"),
    onFound: spot => cared("spot", spot),
  });
  // Never stroked yet: said once, when the camera is there.
  const neverStroked = keeps.known && isLittleOne(shown) && !careOf(keeps, shown).stroked && view === "all" && !leaving;
  useEffect(() => {
    if (!neverStroked) return;
    const timer = window.setTimeout(() => tell(petCopy.strokeHint, true), 2_400);
    return () => window.clearTimeout(timer);
  }, [neverStroked, petCopy, tell]);
  const bondAtCards = useRef(0);
  const openCards = () => { bondAtCards.current = careOf(getCare(), shown).bond; setCards(true); };
  const closeCards = () => { setCards(false); grewCloser(bondAtCards.current, petCopy.closer); };

  /* A dialog: the focus comes in, stays in, and goes back. */
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      // The diary's book took it first.
      if (event.defaultPrevented || document.querySelector("[data-postcards]")) return;
      if (event.key === "Escape") { event.preventDefault(); if (viewRef.current === "all") setLeaving(true); else setView("all"); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const within = dialogRef.current.querySelector<HTMLElement>("[data-book], [data-pet-show]") ?? dialogRef.current;
      const stops = [...within.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input")];
      if (!stops.length) return;
      const first = stops[0], last = stops[stops.length - 1];
      const inside = within.contains(document.activeElement);
      if (event.shiftKey ? !inside || document.activeElement === first : !inside || document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  // ------------------------------------------------ a finger on it
  const drag = useRef<{ id: number; x: number; y: number; moved: number; on: boolean } | null>(null);
  /** The finger came down on the little one itself, or on its face: to and fro there strokes it. */
  const onIt = (x: number, y: number) => {
    const handle = lentRef.current?.handle;
    if (!isLittleOne(shown) || !handle?.strokePiece) return false;
    const head = handle.mouthOf?.(shown);
    return handle.petUnder?.(x, y) === shown || (!!head && Math.hypot(x - head.hx, y - head.hy) < head.r * 1.05);
  };
  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (leaving || drag.current || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0, on: onIt(event.clientX, event.clientY) };
    if (drag.current.on) petting.begin(event.clientX, event.clientY);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const handle = lentRef.current?.handle;
    // Its eyes follow a finger, or a mouse that is only passing.
    if (!leaving) handle?.lookAt?.(event.clientX, event.clientY);
    const held = drag.current;
    if (!held || held.id !== event.pointerId) return;
    const dx = event.clientX - held.x, dy = event.clientY - held.y;
    held.moved += Math.abs(dx) + Math.abs(dy);
    held.x = event.clientX;
    held.y = event.clientY;
    if (held.moved <= 8) return;
    if (held.on) petting.move(event.clientX, event.clientY);
    else handle?.turnClose?.(dx, dy);
  };
  const up = (event: ReactPointerEvent<HTMLDivElement>) => {
    const held = drag.current;
    if (!held || held.id !== event.pointerId) return;
    drag.current = null;
    if (held.on) petting.end();
    restLook();
    if (event.type !== "pointerup" || held.moved > 8 || leaving) return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = place(box.width, box.height, probeRef.current);
    // Beside it is the way out, as beside any sheet.
    if (Math.hypot(event.clientX - box.left - at.x, event.clientY - box.top - at.y) > at.r * 1.75) { setLeaving(true); return; }
    // A little one answers with a word, its call first; anything else is stirred.
    if (wordRef.current) wordRef.current.say();
    else lentRef.current?.handle.stirPiece?.(shown, 1);
  };

  /* The shadow of what it grows into next (Chi, 2026-12-13: 下一形態剪影),
     drawn by her scene once the camera has come and its greeting is under
     way, in a quiet moment, and kept for the visit (formShadow.ts). */
  const keptCount = (id: string, base: number) => Math.max(base, keptHere?.id === id ? keptHere.base + keptHere.count : 0);
  // It keeps the form it has until its evolution has been watched (lib/shop/family.ts, formOf), however many words it has had.
  const ahead = isLittleOne(shown) && family.companions[shown] ? formOf(shown) : LAST_STAGE;
  const nextKey = ahead < LAST_STAGE ? `${shown}@${ahead + 1}` : null;
  const [shadow, setShadow] = useState<{ key: string; url: string | null } | null>(null);
  useEffect(() => {
    // No scene to draw it in (lib/home/stillYumi.ts): its skin is not fetched for nothing.
    if (!nextKey || leaving || lentRef.current?.handle.still) return;
    const [id, at] = nextKey.split("@");
    // An idle callback's number and a timer's are counted apart: each is cancelled by its own kind,
    // or clearing one could stop somebody else's timer of the same number (the 2026-12-17 audit).
    let idle = 0;
    let soon = 0;
    void loadSkin(id, Number(at));
    const draw = () => setShadow({ key: nextKey, url: lentRef.current?.handle.formShadow?.(id, Number(at)) ?? null });
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(draw, { timeout: 1500 });
      else soon = window.setTimeout(draw, 0);
    }, 1600);
    return () => {
      window.clearTimeout(timer);
      if (idle && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      if (soon) window.clearTimeout(soon);
    };
  }, [nextKey, leaving]);
  const shadowUrl = shadow?.key === nextKey ? shadow.url : null;

  const item = shopItem(shown);
  if (!item) return null;
  const one = isLittleOne(item.id) ? family.companions[item.id] : undefined;
  const days = one ? daysTogether(one.since) : 0;
  // Its size is the database's; the count may run ahead of it by what was kept here.
  const stage = one ? formOf(item.id) : 0;
  const grownBy = one ? keptCount(item.id, growthOf(one)) : 0;
  const shownStage = stage;
  // Its words are in: ready, and waiting to be asked.
  const ready = !!one && stageOf(grownBy) > stage;
  const left = one && !ready ? wordsToGrow(grownBy) : null;
  const element = elementOf(item.id) ?? "divine";
  const from = stageFrom(shownStage);
  const number = (value: number) => value.toLocaleString(locale);
  const ownName = careOf(keeps, item.id).name;
  /* The day's small thing, if it is this one's and not done yet: it has the place its growth has. */
  const favor = one && keeps.known && dayThing?.id === item.id && dayThing.day === today() && careOf(keeps, item.id).helped !== dayThing.day ? dayThing.kind : null;
  const showing = one ? (view === "help" && !helpKind ? "all" : view) : "all";
  const growLine = ready ? copy.ripe : left === null ? null : plural(left, locale, copy.growOne, copy.growOther, { count: number(left) });
  const glad = () => {
    const handle = lentRef.current?.handle;
    handle?.stirPiece?.(item.id, 1);
    // A hop, and a smaller one after it.
    handle?.speakPiece?.(item.id, 1);
    window.setTimeout(() => lentRef.current?.handle.speakPiece?.(item.id, 0.6), 240);
    setJoy(count => count + 1);
  };
  const kind = (word?: { text: string; lang: LanguageCode; from: DOMRect }) => {
    const to = middle();
    if (!word || !to || reducedMotion) { tucked(); return; }
    setTuck(now => ({ ...word, to, n: (now?.n ?? 0) + 1 }));
  };
  // The word is in: a gulp, and the touch it makes.
  const tucked = () => {
    setTuck(null);
    lentRef.current?.handle.stirPiece?.(item.id, 0.3);
    lentRef.current?.handle.speakPiece?.(item.id, 0.35);
  };
  const attend = (waiting: boolean) => {
    attending.current = waiting;
    lentRef.current?.handle.attendPiece?.(waiting ? item.id : null);
    restLook();
  };
  const kept = () => {
    if (!one) return;
    setKeptHere(now => now?.id === item.id ? { ...now, count: now.count + 1 } : { id: item.id, base: growthOf(one), count: 1 });
  };
  const closeBook = () => setBook(false);
  /* Its sounds are made ready in this tap: a phone starts them only in one, and making them took a third of a second, which fell on the moment the reader's finger met its hand. */
  const openMoves = () => { wakeForPetVoice(); setView("moves"); };

  return createPortal(
    <div
      ref={dialogRef}
      className={styles.closeUp}
      role="dialog"
      aria-modal="true"
      aria-labelledby={nameId}
      data-leaving={leaving ? "true" : undefined}
      data-book-open={book ? "true" : undefined}
      data-piece-close-up={item.id}
    >
      <div className={styles.ground} aria-hidden="true" />
      <div ref={setBehind} aria-hidden="true" />
      <div ref={slotRef} className={styles.canvasSlot} aria-hidden="true" />
      <div ref={probeRef} className={styles.probe} aria-hidden="true" />
      <div className={styles.surface} inert={book} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { if (!drag.current) restLook(); }} />
      {joy > 0 && !reducedMotion && (
        <span key={joy} className={styles.joy} aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}
        </span>
      )}
      {one && show && !leaving && (
        <Suspense fallback={null}>
          <PetShow
            key={show.n}
            move={show.move}
            pet={item.id}
            name={called}
            still={show.still}
            at={show.at}
            behind={behind}
            sight={() => lentRef.current?.handle.showSight?.(item.id) ?? null}
            guide={what => lentRef.current?.handle.guideShow?.(item.id, what)}
            onBeat={strength => lentRef.current?.handle.speakPiece?.(item.id, strength, strength ? SINGS : null)}
            onEnd={shownOut}
          />
        </Suspense>
      )}
      <button ref={closeRef} type="button" className={styles.leave} inert={book} aria-label={copy.back} onClick={() => setLeaving(true)}>
        <X size={20} strokeWidth={2} aria-hidden="true" />
      </button>

      <div ref={heartsRef} className={`${care.layer} ${care.hearts}`} aria-hidden="true" />
      <div ref={setCareLayer} className={care.layer} />
      <div className={styles.foot}>
        {told && !leaving && !book && !show && <p key={`told:${told.n}`} className={care.told} data-hint={told.hint || undefined} role="status">{told.text}</p>}
        <div className={styles.panel} data-away={show ? "true" : undefined} inert={book || cards || !!show}>
          {/* A little one is called what its form is (Chi, 2026-12-13: 形態名稱), or by the name it was given (2026-12-31). */}
          <div className={showing === "all" ? care.titled : "sr-only"}>
            <h2 id={nameId} className={styles.name} key={`${item.id}@${one ? shownStage : 0}:${ownName ?? ""}`}>{one ? ownName ?? formName(item.id, shownStage, language) : item.names[language]}</h2>
            {one && keeps.known && showing === "all" && (
              <button type="button" className={care.rename} aria-label={ownName ? petCopy.renameKey : petCopy.nameKey} onClick={() => setView("name")}>
                <Pencil size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
          {one && showing !== "all" ? (
            <Suspense fallback={null}>
              {showing === "moves" && <PetMoves pet={item.id} care={careOf(keeps, item.id)} onPerform={perform} onStroke={petting.byItself} onBack={() => setView("all")} />}
              {showing === "name" && (
                <PetName pet={item.id} name={ownName} onBack={() => setView("all")} onNamed={name => {
                  setView("all");
                  if (name) { tell(fill(petCopy.nameLoved, { name })); glad(); }
                }} />
              )}
              {showing === "help" && helpKind && (
                <PetHelp
                  key={helpKind}
                  pet={item.id}
                  kind={helpKind}
                  scene={() => lentRef.current?.handle ?? null}
                  layer={careLayer}
                  onHelped={() => cared("help", SITUATION[helpKind].tool)}
                  onSyllable={(strength, mouth) => lentRef.current?.handle.speakPiece?.(item.id, strength, mouth)}
                  onGlad={() => setJoy(count => count + 1)}
                  onKept={kept}
                  onBack={() => setView("all")}
                />
              )}
            </Suspense>
          ) : one ? (
            <>
              <p className={styles.days}>
                {ownName && <span>{formName(item.id, shownStage, language)}</span>}
                <span>{days === 1 ? copy.dayOne : fill(copy.day, { count: number(days) })}</span>
                {!ownName && <span>{plural(one.words, locale, copy.wordsOne, copy.wordsOther, { count: number(one.words) })}</span>}
                {one.reviewed && !ownName ? <span>{plural(one.reviewed, locale, copy.reviewedOne, copy.reviewedOther, { count: number(one.reviewed) })}</span> : null}
              </p>
              {favor && <Favor kind={favor} onHelp={() => { setHelpKind(favor); setView("help"); }} />}
              {/* Its five forms, the way to the next filling as it grows, and
                  the next one a shadow of what it becomes (Chi, 2026-12-13). */}
              {(!favor || ready) && <div className={styles.growth}>
                <ol className={styles.ladder} aria-label={copy.formsLabel}>
                  {copy.stages.map((label, i) => {
                    const step = i < shownStage ? "past" : i === shownStage ? "now" : i === shownStage + 1 ? "next" : "later";
                    const reach = i <= shownStage ? 1 : step === "next" ? Math.min(1, (grownBy - from) / (GROWS_AT[shownStage as 0 | 1 | 2 | 3] - from)) : 0;
                    return (
                      <li key={label} data-step={step} aria-current={step === "now" ? "step" : undefined} style={{ "--reach": reach } as CSSProperties}>
                        <span className={styles.rung} aria-hidden="true">
                          {step === "next" && shadowUrl && <i className={styles.shadow} style={{ maskImage: `url(${shadowUrl})`, WebkitMaskImage: `url(${shadowUrl})` }} />}
                        </span>
                        <span className={styles.rungName}>{label}</span>
                        {step === "next" && <span className="sr-only">{copy.nextForm}</span>}
                      </li>
                    );
                  })}
                </ol>
                <span>{growLine ?? copy.grown}</span>
                {/* Reviewing feeds it too (Chi, 2026-12-28). */}
                {left !== null && <small className={styles.growsBy}>{fill(copy.growsByReview, { count: number(REVIEWS_A_WORD) })}</small>}
                {/* The database has counted them too: it may evolve now. */}
                {ready && onEvolve && stageOf(growthOf(one)) > stage && (
                  <button type="button" className={styles.evolveKey} style={{ "--element": ELEMENT_ACCENT[element], "--element-day": ELEMENT_DAY[element] } as CSSProperties} onClick={() => onEvolve(item.id)}>{copy.evolveKey}</button>
                )}
              </div>}
              {/* The word it is asking first, under it the wish in one row and the
                  way into its diary (Chi, 2026-12-11: A). */}
              <CompanionWord
                key={item.id}
                ref={wordRef}
                pet={item.id}
                stage={stage}
                name={called}
                growth={growLine}
                onSay={call => {
                  lentRef.current?.handle.attendPiece?.(item.id);
                  // A new word: it greets the reader first, as its call plays.
                  if (call) lentRef.current?.handle.greetPiece?.(item.id);
                }}
                onSyllable={(strength, mouth) => lentRef.current?.handle.speakPiece?.(item.id, strength, mouth)}
                onAttend={attend}
                onGlad={glad}
                onKind={kind}
                onKept={kept}
              />
              <PetWish key={`wish:${item.id}`} pet={item.id} stage={stage} name={called} growth={growLine} onSyllable={(strength, mouth) => lentRef.current?.handle.speakPiece?.(item.id, strength, mouth)} onGlad={glad} onKept={kept} />
              {keeps.known
                ? <PetDoors key={`doors:${item.id}`} pet={item.id} diaryOpen={book} diaryRef={diaryKeyRef} movesRef={movesKeyRef} onMoves={openMoves} onCards={openCards} onDiary={() => setBook(true)} />
                : <DiaryKey ref={diaryKeyRef} key={`diary:${item.id}`} pet={item.id} open={book} onOpen={() => setBook(true)} />}
            </>
          ) : <p className={styles.hint}>{sentence(copy.lookHint)}</p>}
          {pieces.length > 1 && showing === "all" && (
            <ul className={styles.pieces} aria-label={copy.pieces}>
              {pieces.map(id => (
                <li key={id}>
                  <button ref={id === shown ? shownKeyRef : undefined} type="button" aria-pressed={id === shown} aria-label={shopItem(id)!.names[language]} onClick={() => { setShown(id); setTold(null); setLearned(null); }}>
                    <PiecePicture id={id} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {one && (
        <PetBubble
          id={item.id}
          stage={shownStage}
          mouthOf={id => lentRef.current?.handle.mouthOf?.(id) ?? null}
          hidden={book || leaving || !!show}
        />
      )}
      {cards && <Suspense fallback={null}><PostcardBook onClose={closeCards} /></Suspense>}
      {tuck && <TuckedWord key={tuck.n} {...tuck} onDone={tucked} />}
      {book && one && (
        <PetHandbook
          key={`book:${item.id}`}
          pet={item.id}
          name={called}
          onClose={closeBook}
          onSyllable={(strength, mouth) => lentRef.current?.handle.speakPiece?.(item.id, strength, mouth)}
          onAsk={line => {
            lentRef.current?.handle.stirPiece?.(item.id, 1);
            return wordRef.current?.ask(line) ?? false;
          }}
        />
      )}
    </div>,
    document.body,
  );
}

/** A word not remembered, flying from the card in a small arc into the one keeping it. */
function TuckedWord({ text, lang, from, to, onDone }: { text: string; lang: LanguageCode; from: DOMRect; to: { x: number; y: number }; onDone: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useLayoutEffect(() => {
    const word = ref.current;
    if (!word?.animate) { done.current(); return; }
    const dx = to.x - (from.left + from.width / 2), dy = to.y - (from.top + from.height / 2);
    const flight = word.animate([
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 46}px) scale(0.74)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.16)`, opacity: 0 },
    ], { duration: 660, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
    flight.onfinish = () => done.current();
    return () => flight.cancel();
  }, [from, to]);
  return (
    <span ref={ref} className={styles.tucked} lang={lang} aria-hidden="true" style={{ left: from.left, top: from.top, minWidth: from.width, height: from.height }}>
      {text}
    </span>
  );
}
