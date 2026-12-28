"use client";

import { BookOpen, HeartHandshake, House, Sparkles, Undo2, Volume2, ZoomIn } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useSpeaker } from "@/components/landing/listen";
import { GHOST_PRESS } from "@/components/landing/sections/sectionLife";
import useCosmicMode from "@/hooks/useCosmicMode";
import useReducedMotion from "@/hooks/useReducedMotion";
import { track } from "@/lib/analytics/track";
import type { InterfaceLanguage } from "@/lib/appPreferences";
import { fill, plural } from "@/lib/i18n/format";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { readyLazy } from "@/lib/readyLazy";
import { createFormChange, type FormChange } from "@/lib/landing/formChange";
import { metPet, rememberMetPet } from "@/lib/landing/metPet";
import type { PetHome } from "@/lib/landing/petHome";
import type { PetStage } from "@/lib/landing/petStage";
import { CAPSULES_A_FORM, feastFor, petWordsFor, type PetWord } from "@/lib/landing/petWords";
import { INTERFACE_LANGUAGE_CODE, getInterfaceLanguageMeta, getLanguage } from "@/lib/languages";
import { EGG_CLUES, HATCHLING_ITEMS, littleName, sentence } from "@/lib/shop/companionCollection";
import { ELEMENT_ACCENT, ELEMENT_DAY, elementOf } from "@/lib/shop/elements";
import type { formName as FormName } from "@/lib/shop/formNames";
import { petShadow } from "@/lib/shop/petShadows";
import { GROWS_AT, LAST_STAGE, stageFrom, stageOf, wordsToGrow, type GrowthStage } from "@/lib/shop/growth";

import styles from "./PetShowcase.module.css";
import WordFeeder from "./WordFeeder";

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
   (lib/landing/petHome.ts); a tap brings the camera up to it. What is raised
   here is only a try: nothing of it goes into the account but who it was.

   Under it, one thing at a time (Chi, 2026-12-26: 一個畫面的操作台). The
   capsules, the forms and the asking used to lie one below the other, and by
   the time a finger was on them the pet had gone off the top of the phone.
   Now they are three tabs in one tray, and stage and tray fit one screen
   (PetShowcase.module.css, .stage): whatever is pressed, it is seen
   happening to it.
   - Feed: a word is kept, becomes a capsule and is eaten (WordFeeder.tsx).
     Three to a form; at 9, 33, 99 and 333 words it asks to be tapped and
     evolves in the app's own film (components/family/EvolutionStage.tsx).
   - Evolve: any of the five forms, changed into where it stands
     (lib/landing/formChange.ts), alive, to be turned and touched.
   - Listen: it asks a word in its own voice.

   It is always the fawn (Chi, 2026-12-26: 小鹿當主角): one visitor used to
   meet a dragon and the next a whale, and neither was told there were others.
   Now the page has one face, and under it stand the shadows of the other six.

   Having met it is remembered for a week and it waits in the reader's first
   egg (lib/landing/metPet.ts), which is what the last key says.
   ========================================================= */

type Phase = "egg" | "opening" | "met";
type Talk = "idle" | "asked" | "remembered" | "forgot";
type Tab = "feed" | "forms" | "talk";

/** Who is in the egg here, always (Chi, 2026-12-26: 將小鹿作為hero頁的介紹寵物): the fawn, whose face is Honey's, Chi's own dog. */
const GUIDE = "hatch-forest-fawn";
/** The other six, as shadows, once it is out (還有六隻在等你). */
const OTHERS = HATCHLING_ITEMS.filter(item => item.id !== GUIDE);
/** In the form their shadows are told apart by at a glance: a hatchling is still half its egg and its ring. */
const GUESSED: GrowthStage = 2;

const TABS: readonly Tab[] = ["feed", "forms", "talk"];

const STAGES: readonly GrowthStage[] = [0, 1, 2, 3, 4];
const picture = (id: string, stage: GrowthStage) => `/landing-pets/${id}-${stage}.webp`;
const stillness = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
/** Were the egg never to open, whoever is in it is shown all the same. */
const LATE_MS = 7_000;
/** Out of the egg, it is itself for this long before it goes to Yumi. */
const GREETS_MS = 2_800;
/** The two stages change over in this long (PetShowcase.module.css, .canvas). */
const CHANGE_OVER_MS = 420;
/** Seen on Yumi for this long, ms, before the camera goes up to it by itself: it is small from there. */
const COMES_UP_MS = 1900;
/** The page's bar, which stays over whatever is scrolled under it (PetShowcase.module.css, .card). */
const HEADER = 70;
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
  const [tab, setTab] = useState<Tab>("feed");
  /* Whether another form has been looked at yet: until then it is said how. */
  const [looked, setLooked] = useState(false);
  /* Inside the light: there is no mouth for its bubble to come from. */
  const [changing, setChanging] = useState(false);
  const [talk, setTalk] = useState<Talk>("idle");
  const [asked, setAsked] = useState<PetWord | null>(null);
  const turns = useRef(0);

  const night = useCosmicMode();
  const reducedMotion = useReducedMotion();
  const homeCanvasRef = useRef<HTMLCanvasElement>(null);
  const homeRef = useRef<PetHome | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef<HTMLCanvasElement>(null);
  const change = useRef<FormChange | null>(null);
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
  const [landing, setLanding] = useState<{ to: Exclude<GrowthStage, 0>; cardTop: number } | null>(null);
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
    track("egg_opened");
  }, []);

  /* Near: the stage is made, with the fawn out of its egg already if it was
     met here this week. Far: it is let go. */
  const chosen = useRef<string | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver !== "function") return;
    const comes = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      if (!chosen.current) {
        chosen.current = GUIDE;
        if (metPet() === GUIDE) {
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
     they have been seen for a moment where they hatched. Not while the egg's
     own stage is being made: each waited for the other in the driver, and the
     page for both (a second, in a browser new to them; 2026-12-27). */
  const wanted = near && !!id && ((fed.length > 0 && live) || phase === "met");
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
  /* The light it changes form in, in its element's colour. */
  useEffect(() => {
    const canvas = lightRef.current;
    if (!atHome || !id || !canvas || reducedMotion) return;
    const element = elementOf(id) ?? "divine";
    const light = createFormChange(canvas, { tint: night ? ELEMENT_ACCENT[element] : ELEMENT_DAY[element], night });
    change.current = light;
    return () => {
      light?.dispose();
      if (change.current === light) change.current = null;
    };
  }, [atHome, id, night, reducedMotion]);
  /* The other four forms made ready while there is nothing to see of it, from
     behind the egg on (Chi, 2026-12-26: 修掉第一次看成年和完全體時的停頓):
     the first time a device ever draws one, its driver takes a moment over
     each new material, and the change stood still in its light. Not while a
     word is on its way into the egg, while it opens, or while the light or
     the film is on. */
  const busyUntil = useRef(0);
  const quiet = useRef(false);
  useEffect(() => { quiet.current = phase !== "opening" && !changing && !film; }, [phase, changing, film]);
  useEffect(() => { busyUntil.current = performance.now() + (phase === "met" ? 1200 : 1500); }, [fed, phase, atHome]);
  useEffect(() => {
    if (!homeReady || reducedMotion) return;
    void homeRef.current?.meet(STAGES, () => quiet.current && performance.now() > busyUntil.current).catch(() => undefined);
  }, [homeReady, reducedMotion]);
  useEffect(() => { homeRef.current?.closer(close); }, [close, atHome]);
  /* Who is being fed has to be seen: once, the camera goes up to it. Sent back, it stays back. */
  const cameUp = useRef(false);
  useEffect(() => {
    if (!atHome || !onScreen || cameUp.current) return;
    const timer = window.setTimeout(() => {
      cameUp.current = true;
      setClose(true);
    }, COMES_UP_MS);
    return () => window.clearTimeout(timer);
  }, [atHome, onScreen]);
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
    setTab("talk");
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

  /* Any of its forms, changed into where it stands: the light closes round
     it, the new one is made ready under it, and it opens on it. The last one
     asked for is the one that stays. */
  const looks = useRef(0);
  const settled = useRef<Promise<unknown>>(Promise.resolve());
  function look(stage: GrowthStage) {
    setAte(null);
    if (stage === shown) return;
    if (stage > shown) track("pet_evolved");
    const from = shown, mine = ++looks.current, last = () => mine === looks.current;
    setShown(stage);
    const home = homeRef.current;
    if (!home || !id) return;
    const light = change.current;
    settled.current = (async () => {
      if (light) {
        setChanging(true);
        setClose(true);
        void import("@/lib/sound/interfaceSounds").then(({ interfaceSounds }) => { if (last()) interfaceSounds.dress(1); });
        await light.begin(picture(id, from), picture(id, stage));
        if (!last()) return;
      }
      await home.wear(stage, !!light).catch(() => undefined);
      if (!last()) return;
      if (light) {
        void import("@/lib/sound/interfaceSounds").then(({ interfaceSounds }) => { if (last()) interfaceSounds.formed(night); });
        await light.open();
        if (last()) setChanging(false);
      }
      if (last()) home.greet();
    })();
  }

  /* Stage and tray are one screen: were the page scrolled so that some of
     it is cut off, it is brought into view with what was pressed. */
  function bring() {
    const card = cardRef.current, stage = boxRef.current?.getBoundingClientRect();
    if (!card || !stage || !stage.height) return;
    const tray = card.querySelector("[data-tray]")?.getBoundingClientRect();
    if (stage.top >= HEADER - 8 && (!tray || tray.bottom <= window.innerHeight + 8)) return;
    card.scrollIntoView?.({ block: "start", behavior: reducedMotion ? "auto" : "smooth" });
  }

  function choose(next: Tab) {
    bring();
    if (next === tab) return;
    setTab(next);
    setTalk("idle");
    if (next !== "talk" && atHome) setClose(true);
    // Fed, it is in the form it has reached.
    if (next === "feed" && shown !== raised) look(raised);
    if (next === "talk") ask();
  }
  const tabKeys = (event: ReactKeyboardEvent<HTMLElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    choose(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus({ preventScroll: true });
  };

  // ---------------------------------------------- raised on capsules
  const worth = raised < LAST_STAGE ? (GROWS_AT[raised as 0 | 1 | 2 | 3] - stageFrom(raised)) / CAPSULES_A_FORM : 0;
  const course = feast.slice(raised * CAPSULES_A_FORM, (raised + 1) * CAPSULES_A_FORM);
  const goal = raised < LAST_STAGE ? GROWS_AT[raised as 0 | 1 | 2 | 3] : GROWS_AT[3];

  /** The word of this form it has not had yet. */
  const nextUp = gone.indexOf(false);
  function keepOne() {
    // In the tap: its voice and the swallow are heard a moment later.
    void import("@/lib/sound/interfaceSounds").then(({ interfaceSounds, wakeForPetVoice }) => { wakeForPetVoice(); interfaceSounds.capsule(); });
    bring();
    if (atHome) setClose(true);
    // Still on its way back to the form it has reached: its mouth is not there yet.
    return settled.current;
  }
  /* For its bubble, which lies over the page: not over the page's bar, once it has been scrolled under it. */
  const mouthOf = () => {
    const mouth = homeRef.current?.mouth() ?? null;
    return mouth && mouth.hy > HEADER + 24 ? mouth : null;
  };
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
    track("pet_fed");
    if (homeRef.current) homeRef.current.gulp();
    else touch(0.6);
    void import("@/lib/sound/interfaceSounds").then(({ interfaceSounds }) => interfaceSounds.piece("crunch"));
    say(word, false);
  }

  const grown = useCallback((to: GrowthStage) => {
    if (to > 0) track("pet_evolved");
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
    setTab("feed");
    setTalk("idle");
    // Were it still changing back into the form it has reached, that first.
    void settled.current.then(() => setFilm({ from: raised, to }));
  }
  function again() {
    setKept(0);
    look(0);
    grown(0);
  }

  // The key that was pressed goes (收下 after the third word, 進化, the film's skip): the next one to press has the
  // focus, for whoever is on a keyboard. Only when it was in here already.
  const focusHere = useRef(false);
  useEffect(() => {
    const now = document.activeElement;
    if (!focusHere.current || film || (now && now !== document.body && !(now as HTMLButtonElement).disabled)) return;
    rootRef.current?.querySelector<HTMLButtonElement>("[data-tray] [role=tabpanel] button")?.focus({ preventScroll: true });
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
  } else if (tab === "talk" && talk !== "idle" && asked) {
    status = told(asked, talk !== "asked");
    more = talk === "asked" ? family.recall : sentence(fill(talk === "remembered" ? family.glad : family.kind, { name }));
  } else if (tab === "forms" && !looked) {
    status = copy.formsTitle;
    more = copy.growth;
  } else if (ripe && shown === raised) {
    status = sentence(fill(family.ripeCall, { name }));
    more = family.ripeHere;
  } else if (tab === "feed" && ate) {
    status = told(ate, true);
    more = toGrow === null ? "" : plural(toGrow, locale, family.growOne, family.growOther, { count: String(toGrow) });
  } else if (shown > 0 && id) {
    status = formName?.(id, shown, language) ?? family.stages[shown];
    more = `${family.stages[shown]} · ${takes(shown)}`;
  } else {
    status = sentence(fill(copy.met, { name }));
    more = tab === "feed" ? copy.feedTitle : tab === "talk" ? copy.touchHint : `${family.stages[0]} · ${copy.hatched}`;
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
      <div ref={cardRef} className={styles.card} data-life-card="" role="group" aria-label={copy.stageLabel}>
        <div ref={boxRef} className={styles.stage} style={{ "--pet-tone": tone } as CSSProperties} data-at-home={atHome || undefined}>
          <canvas key={`egg-${visit}`} ref={canvasRef} className={styles.canvas} data-shown={(!asPicture && !atHome) || undefined} aria-hidden="true" />
          <canvas key={`home-${visit}`} ref={homeCanvasRef} className={styles.homeCanvas} data-shown={atHome || undefined} aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element -- a small shipped picture, swapped as the forms are looked at */}
          <img key={still} src={still} alt="" className={styles.still} data-shown={asPicture || undefined} loading="lazy" decoding="async" />
          <canvas ref={lightRef} className={styles.light} aria-hidden="true" />
          <span className={styles.turning} data-on={changing || undefined} aria-hidden="true"><i /><i /><i /></span>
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
            <button type="button" className={styles.lens} data-close={close || undefined} onClick={() => {
                cameUp.current = true;
                setClose(!close);
              }}>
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
            <div className={styles.tray} data-tray="">
              <div className={styles.tabs} role="tablist" aria-label={copy.tabsLabel} style={{ "--at": TABS.indexOf(tab) } as CSSProperties} onKeyDown={tabKeys}>
                {TABS.map(one => (
                  <button
                    key={one}
                    type="button"
                    role="tab"
                    id={`landing-pet-tab-${one}`}
                    data-tab={one}
                    aria-selected={tab === one}
                    aria-controls="landing-pet-panel"
                    tabIndex={tab === one ? 0 : -1}
                    onClick={() => choose(one)}
                  >
                    {copy.tabs[one]}
                  </button>
                ))}
              </div>
              <div key={tab} className={styles.panel} role="tabpanel" id="landing-pet-panel" aria-labelledby={`landing-pet-tab-${tab}`}>
                {tab === "feed" ? (
                  <>
                    {raised === LAST_STAGE ? (
                      <button type="button" className={styles.secondary} onClick={again}>{copy.again}</button>
                    ) : ripe ? (
                      <button type="button" className={styles.primary} data-evolve="" onClick={evolve}>{family.evolveKey}</button>
                    ) : (
                      <WordFeeder
                        key={raised}
                        word={course[nextUp]}
                        index={nextUp}
                        first={kept === 0}
                        still={reducedMotion}
                        keep={copy.keep}
                        keepLabel={fill(copy.keepWord, { word: course[nextUp].text })}
                        target={mouthNow}
                        onKeep={keepOne}
                        onWait={ms => homeRef.current?.gape(ms)}
                        onPath={at => (at ? homeRef.current?.look(at.x, at.y) : homeRef.current?.look(null))}
                        onLanded={() => eaten(nextUp)}
                      />
                    )}
                    <div className={styles.meter}>
                      <span className={styles.bar} aria-hidden="true"><i style={{ transform: `scaleX(${raised === LAST_STAGE ? 1 : Math.min(1, (kept - stageFrom(raised)) / (goal - stageFrom(raised)))})` }} /></span>
                      <b>{raised === LAST_STAGE ? family.grown : `${kept} / ${goal}`}</b>
                      {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
                      {raised < LAST_STAGE && id ? <img src={picture(id, (raised + 1) as GrowthStage)} alt="" loading="lazy" decoding="async" /> : null}
                    </div>
                    {raised < LAST_STAGE ? <p>{fill(copy.feedHint, { count: String(worth) })}</p> : null}
                  </>
                ) : tab === "forms" ? (
                  <div className={styles.forms} role="group" aria-label={family.formsLabel}>
                    {STAGES.map(stage => (
                      <button
                        key={stage}
                        type="button"
                        aria-pressed={shown === stage}
                        aria-label={`${family.stages[stage]} · ${takes(stage)}`}
                        onClick={() => {
                          bring();
                          setLooked(true);
                          look(stage);
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
                        {id ? <img src={picture(id, stage)} alt="" loading="lazy" decoding="async" /> : null}
                        <span>{family.stages[stage]}</span>
                        <b>{stage ? GROWS_AT[stage - 1] : "0"}</b>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className={styles.answers}>
                    {talk === "asked" ? (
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
                )}
              </div>
            </div>
            <div className={styles.home}>
              {cta}
              <p>{sentence(fill(copy.homeNote, { name }))}</p>
            </div>
          </>
        )}
      </div>

      {phase === "met" ? (
        <div className={styles.others}>
          <div aria-hidden="true">
            {OTHERS.map((other, index) => <i key={other.id} style={{ "--who": `url("${petShadow(other.id, GUESSED)}")`, "--tone": EGG_CLUES[other.id].tone, "--late": index } as CSSProperties} />)}
          </div>
          <h3>{copy.waiting}</h3>
          <p>{copy.waitingLine}</p>
        </div>
      ) : null}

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
            <PetBubble id={id} stage={shown} mouthOf={mouthOf} hidden={!onScreen || !close || !!film || changing} />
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
            onHome={() => {
              // Its record lies under it, over the words, not over its head.
              const under = boxRef.current?.getBoundingClientRect().bottom ?? 0;
              setLanding({ to: film.to, cardTop: Math.max(HEADER, Math.min(under + 6, window.innerHeight - 150)) });
            }}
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
            key={landing.to}
            id={id}
            to={landing.to}
            stays={4_500}
            cardTop={landing.cardTop}
            scene={() => homeRef.current?.scene() ?? null}
            onLanded={() => homeRef.current?.greet()}
            onGone={() => setLanding(null)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
