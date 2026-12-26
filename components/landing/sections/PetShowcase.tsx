"use client";

import { BookOpen, HeartHandshake, House, Sparkles, Undo2, Volume2, ZoomIn } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useSpeaker } from "@/components/landing/listen";
import { GHOST_PRESS } from "@/components/landing/sections/sectionLife";
import useCosmicMode from "@/hooks/useCosmicMode";
import useReducedMotion from "@/hooks/useReducedMotion";
import type { InterfaceLanguage } from "@/lib/appPreferences";
import { fill, plural } from "@/lib/i18n/format";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { readyLazy } from "@/lib/readyLazy";
import { metPet, rememberMetPet } from "@/lib/landing/metPet";
import type { PetHome } from "@/lib/landing/petHome";
import type { PetStage } from "@/lib/landing/petStage";
import { CAPSULES_A_FORM, feastFor, petWordsFor, type PetWord } from "@/lib/landing/petWords";
import { INTERFACE_LANGUAGE_CODE, getInterfaceLanguageMeta, getLanguage } from "@/lib/languages";
import { EGG_CLUES, HATCHLING_ITEMS, littleName, sentence } from "@/lib/shop/companionCollection";
import type { formName as FormName } from "@/lib/shop/formNames";
import { GROWS_AT, LAST_STAGE, stageFrom, stageOf, wordsToGrow, type GrowthStage } from "@/lib/shop/growth";

import CapsuleRack from "./CapsuleRack";
import styles from "./PetShowcase.module.css";

/* =========================================================
   Hatch one here (Chi, 2026-12-25: 現場孵一顆 · 親手試一次)

   The landing said nothing of the little ones, and they are what a reader
   comes back for. So a visitor hatches one: three words, each heard as it
   goes into the egg, and the shell cracks a word further as it does in the
   app: whoever is inside shows their colour, is heard, and comes out. Then
   the one thing worth learning about living with them is tried by hand: a
   touch, a word in their own voice, and whether it is remembered. Under it,
   the five forms they grow through and the words each takes, and in four
   small cards the rest of what they do.

   The egg and whoever hatches are the app's own, alive (lib/landing/petStage.ts,
   made as the section comes near and let go when it is far). Pictures of the
   same stand in until it is drawn, where it cannot be, and under reduced
   motion.

   Then it lives here as it does in the app (Chi, 2026-12-26: 照著真正寵物
   app 裡的模樣): it moves onto Yumi, on the homes' own stage
   (lib/landing/petHome.ts); a tap brings the camera up to it; letter
   capsules thrown to it (CapsuleRack.tsx) raise it through 9, 33, 99 and 333
   words, and at each it asks to be tapped and evolves in the app's own film
   (components/family/EvolutionStage.tsx). Any of the five forms can be put
   on it at once, alive, to be turned and touched. What is raised here is
   only a try: nothing of it goes into the account but who it was.

   Who was met is remembered for a week and waits in the reader's first egg
   (lib/landing/metPet.ts), which is what the last key says.
   ========================================================= */

type Phase = "egg" | "opening" | "met";
type Talk = "idle" | "asked" | "remembered" | "forgot";

const STAGES: readonly GrowthStage[] = [0, 1, 2, 3, 4];
const picture = (id: string, stage: GrowthStage) => `/landing-pets/${id}-${stage}.webp`;
const stillness = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
/** Were the egg never to open, whoever is in it is shown all the same. */
const LATE_MS = 7_000;
/** Out of the egg, it is itself for this long before it goes to Yumi. */
const GREETS_MS = 2_800;
/** The two stages change over in this long (PetShowcase.module.css, .canvas). */
const CHANGE_OVER_MS = 420;
const NONE_GONE: readonly boolean[] = Array.from({ length: CAPSULES_A_FORM }, () => false);

const { Part: EvolutionStage, load: loadFilm } = readyLazy(() => import("@/components/family/EvolutionStage"));
const EvolutionArrival = lazy(() => import("@/components/family/EvolutionArrival"));
const PetBubble = lazy(() => import("@/components/family/PetBubble").then(module => ({ default: module.PetBubble })));

const CARE_ICONS = [HeartHandshake, Sparkles, BookOpen, House] as const;

export default function PetShowcase({ copy, family, language, cta }: {
  copy: TranslationDictionary["landing"]["pets"];
  /** The app's own words for them. */
  family: TranslationDictionary["family"];
  language: InterfaceLanguage;
  /** The key that takes them home: sign-in, the page's own. */
  cta: ReactNode;
}) {
  const words = petWordsFor(INTERFACE_LANGUAGE_CODE[language]);
  const locale = getInterfaceLanguageMeta(language).htmlLang;
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<PetStage | null>(null);
  const speaker = useSpeaker();

  const [id, setId] = useState<string | null>(null);
  const [near, setNear] = useState(false);
  /* Counted as it goes far: each visit has a canvas of its own, so a stage
     still being put away never shares one with the next. */
  const [visit, setVisit] = useState(0);
  const [live, setLive] = useState(false);
  const [fed, setFed] = useState<readonly number[]>([]);
  const [phase, setPhase] = useState<Phase>("egg");
  const [shown, setShown] = useState<GrowthStage>(0);
  const [talk, setTalk] = useState<Talk>("idle");
  const [asked, setAsked] = useState<PetWord | null>(null);
  const turns = useRef(0);

  const night = useCosmicMode();
  const reducedMotion = useReducedMotion();
  const homeCanvasRef = useRef<HTMLCanvasElement>(null);
  const homeRef = useRef<PetHome | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [homeReady, setHomeReady] = useState(false);
  const [atHome, setAtHome] = useState(false);
  /* When somebody came out of the egg here; never, for one met before. */
  const cameOut = useRef(-Infinity);
  const [onScreen, setOnScreen] = useState(false);
  const [close, setClose] = useState(false);
  /* What it has been given: words in all, which of this form's three
     capsules, and the last one it ate. `raised` is the form it has reached:
     the words may be in before its evolution has been watched. */
  const [kept, setKept] = useState(0);
  const [raised, setRaised] = useState<GrowthStage>(0);
  const [gone, setGone] = useState(NONE_GONE);
  const [ate, setAte] = useState<PetWord | null>(null);
  const [film, setFilm] = useState<{ from: GrowthStage; to: Exclude<GrowthStage, 0> } | null>(null);
  const [landing, setLanding] = useState<Exclude<GrowthStage, 0> | null>(null);
  const feast = useMemo(() => feastFor(INTERFACE_LANGUAGE_CODE[language]), [language]);
  const ripe = stageOf(kept) > raised;
  /* The names of the forms bring the whole shop's catalogue: only once there is somebody to name. */
  const [formName, setFormName] = useState<typeof FormName | null>(null);
  useEffect(() => {
    if (phase !== "met") return;
    let gone = false;
    void import("@/lib/shop/formNames").then(module => { if (!gone) setFormName(() => module.formName); }, () => undefined);
    return () => { gone = true; };
  }, [phase]);
  /* What the stage has to catch up with, should it be ready late. */
  const now = useRef({ fed: 0, phase: "egg" as Phase, shown: 0 as GrowthStage, close: false, night: false });
  useEffect(() => { now.current = { fed: fed.length, phase, shown, close, night }; });

  const met = useCallback((who: string) => {
    if (now.current.phase === "met") return;
    now.current.phase = "met";
    cameOut.current = performance.now();
    setPhase("met");
    rememberMetPet(who);
  }, []);

  /* Near: who it is is settled (somebody met this week is still here), and
     the stage is made. Far: it is let go. */
  const chosen = useRef<string | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver !== "function") return;
    const comes = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      if (!chosen.current) {
        const before = metPet();
        chosen.current = before ?? HATCHLING_ITEMS[Math.floor(Math.random() * HATCHLING_ITEMS.length)].id;
        if (before) {
          now.current.phase = "met";
          setPhase("met");
        }
        setId(chosen.current);
      }
      setNear(true);
    }, { rootMargin: "70% 0px" });
    const goes = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) return;
      setNear(false);
      setVisit(current => current + 1);
    }, { rootMargin: "220% 0px" });
    comes.observe(root);
    goes.observe(root);
    return () => { comes.disconnect(); goes.disconnect(); };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    // Somebody met before is already at home: there is no egg to make.
    if (!near || !id || !canvas || now.current.phase === "met" || stillness()) return;
    let gone = false;
    let stage: PetStage | null = null;
    /* On the screen, it moves; off it, nothing is drawn. */
    const seen = new IntersectionObserver(([entry]) => stage?.play(entry.isIntersecting));
    void Promise.all([import("@/lib/landing/petStage"), import("@/lib/sound/interfaceSounds")]).then(async ([{ createPetStage }, { interfaceSounds }]) => {
      if (gone) return;
      stage = createPetStage(canvas, id, {
        hatched: false,
        onKnock: interfaceSounds.knock,
        onHatched: () => {
          if (gone) return;
          interfaceSounds.hatched();
          met(id);
        },
      });
      if (!stage) return;
      seen.observe(canvas);
      const drawn = await stage.ready;
      if (gone || !drawn) return;
      stageRef.current = stage;
      stage.feed(now.current.fed);
      if (now.current.phase === "opening") stage.open();
      setLive(true);
    }).catch(() => undefined);
    return () => {
      gone = true;
      seen.disconnect();
      stage?.dispose();
      stageRef.current = null;
      setLive(false);
    };
  }, [near, id, met]);

  /* At home on Yumi. Made in a quiet moment from the first word on, so it is
     ready behind the egg by the time somebody is out of it, and shown once
     they have been seen for a moment where they hatched. */
  const wanted = near && !!id && (fed.length > 0 || phase === "met");
  useEffect(() => {
    const canvas = homeCanvasRef.current;
    if (!wanted || !id || !canvas || stillness()) return;
    let gone = false;
    let home: PetHome | null = null;
    let cancel = () => {};
    const seen = new IntersectionObserver(([entry]) => {
      home?.play(entry.isIntersecting);
      setOnScreen(entry.isIntersecting);
    });
    void import("@/lib/yumi3d/prepareWhenIdle").then(({ prepareWhenIdle }) => {
      if (gone) return;
      cancel = prepareWhenIdle(async () => {
        const { createPetHome } = await import("@/lib/landing/petHome");
        if (gone) return;
        home = createPetHome(canvas, id, { stage: now.current.shown, night: now.current.night, close: now.current.close });
        if (home && await home.ready && !gone) setMade(home);
      });
    }).catch(() => undefined);
    const setMade = (ready: PetHome) => {
      homeRef.current = ready;
      seen.observe(canvas);
      setHomeReady(true);
    };
    return () => {
      gone = true;
      cancel();
      seen.disconnect();
      home?.dispose();
      homeRef.current = null;
      setHomeReady(false);
      setAtHome(false);
    };
  }, [wanted, id, visit]);
  useEffect(() => {
    if (phase !== "met" || !homeReady) return;
    const timer = window.setTimeout(() => {
      setAtHome(true);
      homeRef.current?.greet();
    }, Math.max(0, cameOut.current + GREETS_MS - performance.now()));
    return () => window.clearTimeout(timer);
  }, [phase, homeReady]);
  // The egg's stage goes once the change-over is done: one at a time.
  useEffect(() => {
    if (!atHome) return;
    const timer = window.setTimeout(() => {
      stageRef.current?.dispose();
      stageRef.current = null;
      setLive(false);
    }, CHANGE_OVER_MS + 80);
    return () => window.clearTimeout(timer);
  }, [atHome]);
  useEffect(() => { homeRef.current?.night(night); }, [night, atHome]);
  useEffect(() => { homeRef.current?.closer(close); }, [close, atHome]);
  useEffect(() => { homeRef.current?.ripe(ripe && shown === raised && !film); }, [ripe, shown, raised, film, atHome]);
  useEffect(() => { homeRef.current?.attend(talk === "asked"); }, [talk, atHome]);

  /* Its next film made ahead while the page is quiet, from the first capsule
     of that form on (lib/yumi3d/evolution/prepare.ts). */
  const nearing = atHome && !reducedMotion && raised < LAST_STAGE && gone.some(Boolean);
  useEffect(() => {
    if (!nearing || !id) return;
    let cancel = () => {};
    let left = false;
    void import("@/lib/yumi3d/evolution/prepare").then(({ prepareEvolution }) => {
      if (!left) cancel = prepareEvolution(id, raised, raised + 1, () => homeRef.current?.scene() ?? null);
      return loadFilm();
    }).catch(() => undefined);
    return () => { left = true; cancel(); };
  }, [nearing, id, raised]);

  /* The page's demonstration finger only makes the egg stir: a word it fed
     would be one the visitor did not, and said aloud with nobody asking. */
  useEffect(() => {
    const root = rootRef.current;
    const stir = () => stageRef.current?.touch(0.6);
    root?.addEventListener(GHOST_PRESS, stir);
    return () => root?.removeEventListener(GHOST_PRESS, stir);
  }, []);

  /* However slow the phone, whoever is inside comes out. */
  useEffect(() => {
    if (phase !== "opening" || !id) return;
    const timer = window.setTimeout(() => met(id), stageRef.current ? LATE_MS : 900);
    return () => window.clearTimeout(timer);
  }, [phase, id, met]);

  function feed(index: number) {
    const word = words[index];
    const { speechTag } = getLanguage(word.language);
    const say = () => speaker.say(`pet-${index}`, word.text, speechTag);
    if (fed.includes(index) || phase !== "egg") {
      say();
      return;
    }
    const count = fed.length + 1;
    setFed([...fed, index]);
    stageRef.current?.feed(count);
    if (count === 2 && id) {
      // Whoever is inside is heard first; then the word.
      const { voice } = EGG_CLUES[id];
      void import("@/lib/sound/interfaceSounds").then(({ listenToEgg }) => listenToEgg(voice));
      window.setTimeout(say, 700);
    } else say();
    if (count === words.length) {
      setPhase("opening");
      stageRef.current?.open();
    }
  }

  /** One of those it has eaten, or the three it hatched from. */
  function nextWord(): PetWord {
    const eaten = feast.slice(0, raised * CAPSULES_A_FORM).concat(feast.slice(raised * CAPSULES_A_FORM, (raised + 1) * CAPSULES_A_FORM).filter((_, i) => gone[i]));
    const known = eaten.length ? eaten : fed.length ? fed.map(index => words[index]) : words;
    const word = known[turns.current % known.length];
    turns.current += 1;
    return word;
  }

  const say = (word: PetWord, call: boolean) => {
    if (!id) return;
    void import("@/lib/shop/petSpeech").then(({ sayAsPet }) => {
      sayAsPet(id, word.text, getLanguage(word.language).speechTag, {
        call,
        onSyllable: (strength, mouth) => (homeRef.current ?? stageRef.current)?.speak(strength, mouth),
      });
    });
  };
  const touch = (strength: number) => (homeRef.current ?? stageRef.current)?.touch(strength);

  function ask() {
    if (!id) return;
    // Touched again while it waits for an answer: the same word, once more.
    const word = talk === "asked" && asked ? asked : nextWord();
    const anew = word !== asked || talk !== "asked";
    setAsked(word);
    setAte(null);
    setTalk("asked");
    touch(0.8);
    if (anew) homeRef.current?.greet();
    say(word, anew);
  }

  function answer(result: "remembered" | "forgot") {
    setTalk(result);
    if (result === "remembered") {
      touch(1);
      homeRef.current?.greet();
    }
  }

  /* Any of its forms, put on it now. Looking at another puts an open
     question away; the last one asked for is the one that stays. */
  function look(stage: GrowthStage) {
    if (stage !== shown) void homeRef.current?.wear(stage).then(() => homeRef.current?.greet());
    setShown(stage);
    setAte(null);
    setTalk(current => (current === "asked" ? "idle" : current));
  }

  // ---------------------------------------------- raised on capsules
  const worth = raised < LAST_STAGE ? (GROWS_AT[raised as 0 | 1 | 2 | 3] - stageFrom(raised)) / CAPSULES_A_FORM : 0;
  const course = feast.slice(raised * CAPSULES_A_FORM, (raised + 1) * CAPSULES_A_FORM);

  function thrown() {
    // In the tap: its voice and the swallow are heard a moment later.
    void import("@/lib/sound/interfaceSounds").then(({ wakeForPetVoice }) => wakeForPetVoice());
    setTalk("idle");
    if (shown !== raised) look(raised);
    setClose(true);
  }
  const mouthOf = () => homeRef.current?.mouth() ?? null;
  const mouthNow = () => {
    const mouth = atHome ? homeRef.current?.mouth() : null;
    if (mouth) return mouth;
    const box = boxRef.current?.getBoundingClientRect();
    return box ? { x: box.left + box.width / 2, y: box.top + box.height * 0.45 } : null;
  };
  function eaten(index: number) {
    const word = course[index];
    setGone(before => before.map((had, i) => had || i === index));
    setKept(before => before + worth);
    setAte(word);
    if (homeRef.current) homeRef.current.gulp();
    else touch(0.6);
    void import("@/lib/sound/interfaceSounds").then(({ interfaceSounds }) => interfaceSounds.piece("crunch"));
    say(word, false);
  }

  const grown = useCallback((to: GrowthStage) => {
    setRaised(to);
    setShown(to);
    setGone(NONE_GONE);
    setAte(null);
  }, []);
  function evolve() {
    if (!ripe || film || raised >= LAST_STAGE) return;
    const to = (raised + 1) as Exclude<GrowthStage, 0>;
    if (reducedMotion || !atHome) {
      void homeRef.current?.wear(to);
      grown(to);
      return;
    }
    void import("@/lib/sound/interfaceSounds").then(({ wakeForPetVoice }) => wakeForPetVoice());
    if (shown !== raised) look(raised);
    setTalk("idle");
    setFilm({ from: raised, to });
  }
  function again() {
    setKept(0);
    if (shown !== 0) void homeRef.current?.wear(0).then(() => homeRef.current?.greet());
    grown(0);
  }

  // The key that was pressed goes (an eaten capsule, 進化, the film's skip): the next one to press has the
  // focus, for whoever is on a keyboard. Only when it was in here already.
  const focusHere = useRef(false);
  useEffect(() => {
    const now = document.activeElement;
    if (!focusHere.current || film || (now && now !== document.body && !(now as HTMLButtonElement).disabled)) return;
    const next = ripe ? "answers" : "feeding";
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-next="${next}"] button:not(:disabled)`)?.focus({ preventScroll: true });
  }, [ripe, raised, film]);

  // ---------------------------------------------- a finger on the stage
  const turned = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number; moved: number } | null>(null);
  const down = (event: ReactPointerEvent<HTMLElement>) => {
    if (drag.current || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0 };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    homeRef.current?.look(event.clientX, event.clientY);
    if (homeRef.current?.onIt(event.clientX, event.clientY)) homeRef.current.touch(0.4);
  };
  const move = (event: ReactPointerEvent<HTMLElement>) => {
    homeRef.current?.look(event.clientX, event.clientY);
    const one = drag.current;
    if (!one || one.id !== event.pointerId) return;
    const dx = event.clientX - one.x, dy = event.clientY - one.y;
    one.moved += Math.abs(dx) + Math.abs(dy);
    one.x = event.clientX;
    one.y = event.clientY;
    if (one.moved > 8) homeRef.current?.turn(dx, dy);
  };
  const up = (event: ReactPointerEvent<HTMLElement>) => {
    const one = drag.current;
    if (!one || one.id !== event.pointerId) return;
    drag.current = null;
    if (event.pointerType !== "mouse") homeRef.current?.look(null);
    // Dragged, it was turned: the click that follows is not a tap.
    turned.current = one.moved > 8;
  };
  const tapped = () => {
    if (turned.current) { turned.current = false; return; }
    if (ripe && shown === raised) evolve();
    else if (atHome && !close) setClose(true);
    else ask();
  };

  const item = HATCHLING_ITEMS.find(one => one.id === id) ?? null;
  const name = item ? littleName(item, language) : "";
  const left = words.length - fed.length;
  const takes = (stage: GrowthStage) => (stage === 0 ? copy.hatched : fill(copy.words, { count: String(GROWS_AT[stage - 1]) }));
  const toGrow = wordsToGrow(kept);

  let status: ReactNode, more = "";
  const told = (word: PetWord, meaning: boolean) => (
    <>
      <span lang={getLanguage(word.language).htmlLang}>{word.text}</span>
      {meaning ? <> · {word.meaning}</> : null}
    </>
  );
  if (phase === "egg") {
    status = fed.length === 0 ? copy.begin : plural(left, locale, family.eggLeftOne, family.eggLeftOther, { count: String(left) });
    more = fed.length === 1 ? copy.clueColour : fed.length === 2 ? copy.clueVoice : "";
  } else if (phase === "opening") {
    status = copy.opening;
  } else if (ripe && shown === raised) {
    status = sentence(fill(family.ripeCall, { name }));
    more = family.ripeHere;
  } else if (talk !== "idle" && asked) {
    status = told(asked, talk !== "asked");
    more = talk === "asked" ? family.recall : sentence(fill(talk === "remembered" ? family.glad : family.kind, { name }));
  } else if (ate) {
    status = told(ate, true);
    more = toGrow === null ? "" : plural(toGrow, locale, family.growOne, family.growOther, { count: String(toGrow) });
  } else if (shown > 0 && id) {
    status = formName?.(id, shown, language) ?? family.stages[shown];
    more = `${family.stages[shown]} · ${takes(shown)}`;
  } else {
    status = sentence(fill(copy.met, { name }));
    more = close ? family.lookHint : copy.touchHint;
  }

  const still = phase === "met" && id ? picture(id, shown) : "/shop-thumbs/egg-yumi.webp";
  const asPicture = !atHome && (!live || shown > 0);
  const tone = id && (fed.length > 0 || phase === "met") ? EGG_CLUES[id].tone : "transparent";

  return (
    <div
      ref={rootRef}
      className={styles.pets}
      data-pet-phase={phase}
      onFocusCapture={() => { focusHere.current = true; }}
      onBlurCapture={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) focusHere.current = false; }}
    >
      <div className={styles.card} data-life-card="" role="group" aria-label={copy.stageLabel}>
        <div ref={boxRef} className={styles.stage} style={{ "--pet-tone": tone } as CSSProperties} data-at-home={atHome || undefined}>
          <canvas key={`egg-${visit}`} ref={canvasRef} className={styles.canvas} data-shown={(!asPicture && !atHome) || undefined} aria-hidden="true" />
          <canvas key={`home-${visit}`} ref={homeCanvasRef} className={styles.homeCanvas} data-shown={atHome || undefined} aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element -- a small shipped picture, swapped as the forms are looked at */}
          <img key={still} src={still} alt="" className={styles.still} data-shown={asPicture || undefined} loading="lazy" decoding="async" />
          {phase === "met" ? (
            <button
              type="button"
              className={styles.touch}
              aria-label={fill(copy.touch, { name })}
              data-calling={(!close && talk === "idle" && !ate) || undefined}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onPointerLeave={() => { if (!drag.current) homeRef.current?.look(null); }}
              onClick={tapped}
            />
          ) : null}
          {atHome ? (
            <button type="button" className={styles.lens} data-close={close || undefined} onClick={() => setClose(!close)}>
              {close ? <Undo2 size={16} strokeWidth={2} aria-hidden="true" /> : <ZoomIn size={16} strokeWidth={2} aria-hidden="true" />}
              {close ? family.back : family.look}
            </button>
          ) : null}
        </div>

        <p className={styles.status} role="status">
          <strong>{status}</strong>
          <span>{more}</span>
        </p>

        {phase !== "met" ? (
          <div className={styles.words} role="group" aria-label={copy.wordsLabel}>
            {words.map((word, index) => (
              <button
                key={word.text}
                type="button"
                className={styles.word}
                aria-pressed={fed.includes(index)}
                data-ghost-target={index === 0 ? "show" : undefined}
                onClick={() => feed(index)}
              >
                <strong lang={getLanguage(word.language).htmlLang}>{word.text}</strong>
                <span>{word.meaning}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className={styles.answers} data-next="answers">
              {ripe && shown === raised ? (
                <button type="button" className={styles.primary} onClick={evolve}>{family.evolveKey}</button>
              ) : talk === "asked" ? (
                <>
                  <button type="button" className={styles.primary} onClick={() => answer("remembered")}>{family.remembered}</button>
                  <button type="button" className={styles.secondary} onClick={() => answer("forgot")}>{family.forgot}</button>
                </>
              ) : (
                <button type="button" className={styles.secondary} onClick={ask}>
                  <Volume2 size={16} strokeWidth={2} aria-hidden="true" />
                  {talk === "idle" ? family.listen : family.another}
                </button>
              )}
            </div>
            <div className={styles.feeding} data-next="feeding" role="group" aria-label={copy.feedTitle}>
              <h3>{raised === LAST_STAGE ? family.grown : copy.feedTitle}</h3>
              {raised === LAST_STAGE ? (
                <button type="button" className={styles.secondary} onClick={again}>{copy.again}</button>
              ) : (
                <>
                  <CapsuleRack
                    key={raised}
                    words={course}
                    gone={gone}
                    worth={worth}
                    label={copy.capsule}
                    still={reducedMotion}
                    target={mouthNow}
                    onThrow={thrown}
                    onPath={at => (at ? homeRef.current?.look(at.x, at.y) : homeRef.current?.look(null))}
                    onLanded={eaten}
                  />
                  <p>{fill(copy.feedHint, { count: String(worth) })}</p>
                </>
              )}
            </div>
            <div className={styles.growth}>
              <p>{copy.growth}</p>
              <div className={styles.forms} role="group" aria-label={family.formsLabel}>
                {STAGES.map(stage => (
                  <button
                    key={stage}
                    type="button"
                    aria-pressed={shown === stage}
                    aria-label={`${family.stages[stage]} · ${takes(stage)}`}
                    data-reached={stage <= raised || undefined}
                    style={{ "--reach": stage === 0 || stage <= raised ? 1 : stage === raised + 1 ? Math.min(1, (kept - stageFrom(raised)) / (GROWS_AT[raised as 0 | 1 | 2 | 3] - stageFrom(raised))) : 0 } as CSSProperties}
                    onClick={() => look(stage)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
                    {id ? <img src={picture(id, stage)} alt="" loading="lazy" decoding="async" /> : null}
                    <span>{family.stages[stage]}</span>
                    <b>{stage ? GROWS_AT[stage - 1] : "0"}</b>
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.home}>
              {cta}
              <p>{sentence(fill(copy.homeNote, { name }))}</p>
            </div>
          </>
        )}
      </div>

      <div className={styles.care}>
        <h3>{copy.careTitle}</h3>
        <ul>
          {copy.care.map(({ title, line }, index) => {
            const Icon = CARE_ICONS[index];
            return (
              <li key={title}>
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <strong>{title}</strong>
                <span>{line}</span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* The app's own bubble, from its mouth: over the page, where nothing tilts or clips it. */}
      {atHome && id ? createPortal(
        <div className={styles.bubbles} aria-hidden="true">
          <Suspense fallback={null}>
            <PetBubble id={id} stage={shown} mouthOf={mouthOf} hidden={!onScreen || !close || !!film} />
          </Suspense>
        </div>,
        document.body,
      ) : null}
      {film && id ? (
        <Suspense fallback={null}>
          <EvolutionStage
            key={film.to}
            id={id}
            from={film.from}
            to={film.to}
            scene={() => homeRef.current?.scene() ?? null}
            onCovered={() => homeRef.current?.wear(film.to) ?? Promise.resolve()}
            onHome={() => setLanding(film.to)}
            onDone={() => {
              // Skipped before it began, it is in its new form all the same.
              if (shown !== film.to) void homeRef.current?.wear(film.to);
              grown(film.to);
              setFilm(null);
            }}
          />
        </Suspense>
      ) : null}
      {landing && id ? (
        <Suspense fallback={null}>
          <EvolutionArrival
            key={landing}
            id={id}
            to={landing}
            stays={4_500}
            scene={() => homeRef.current?.scene() ?? null}
            onLanded={() => homeRef.current?.greet()}
            onGone={() => setLanding(null)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
