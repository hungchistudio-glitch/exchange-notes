"use client";

import { BookOpen, HeartHandshake, House, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { useSpeaker } from "@/components/landing/listen";
import { GHOST_PRESS } from "@/components/landing/sections/sectionLife";
import type { InterfaceLanguage } from "@/lib/appPreferences";
import { fill, plural } from "@/lib/i18n/format";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { metPet, rememberMetPet } from "@/lib/landing/metPet";
import type { PetStage } from "@/lib/landing/petStage";
import { petWordsFor } from "@/lib/landing/petWords";
import { INTERFACE_LANGUAGE_CODE, getInterfaceLanguageMeta, getLanguage } from "@/lib/languages";
import { EGG_CLUES, HATCHLING_ITEMS, littleName, sentence } from "@/lib/shop/companionCollection";
import type { formName as FormName } from "@/lib/shop/formNames";
import { GROWS_AT, type GrowthStage } from "@/lib/shop/growth";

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
   motion; the forms still to come are pictures always.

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
  const [asking, setAsking] = useState(0);
  /* The names of the forms bring the whole shop's catalogue: only once there is somebody to name. */
  const [formName, setFormName] = useState<typeof FormName | null>(null);
  useEffect(() => {
    if (phase !== "met") return;
    let gone = false;
    void import("@/lib/shop/formNames").then(module => { if (!gone) setFormName(() => module.formName); }, () => undefined);
    return () => { gone = true; };
  }, [phase]);
  /* What the stage has to catch up with, should it be ready late. */
  const now = useRef({ fed: 0, phase: "egg" as Phase });
  useEffect(() => { now.current = { fed: fed.length, phase }; });

  const met = useCallback((who: string) => {
    if (now.current.phase === "met") return;
    now.current.phase = "met";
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
    if (!near || !id || !canvas || stillness()) return;
    let gone = false;
    let stage: PetStage | null = null;
    /* On the screen, it moves; off it, nothing is drawn. */
    const seen = new IntersectionObserver(([entry]) => stage?.play(entry.isIntersecting));
    void Promise.all([import("@/lib/landing/petStage"), import("@/lib/sound/interfaceSounds")]).then(async ([{ createPetStage }, { interfaceSounds }]) => {
      if (gone) return;
      stage = createPetStage(canvas, id, {
        hatched: now.current.phase === "met",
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

  const wordAt = (turn: number) => words[fed[turn % words.length] ?? turn % words.length];

  function ask(turn: number) {
    if (!id) return;
    const word = wordAt(turn);
    setShown(0);
    setAsking(turn);
    setTalk("asked");
    stageRef.current?.touch(0.8);
    void import("@/lib/shop/petSpeech").then(({ sayAsPet }) => {
      sayAsPet(id, word.text, getLanguage(word.language).speechTag, {
        call: true,
        onSyllable: (strength, mouth) => stageRef.current?.speak(strength, mouth),
      });
    });
  }

  /* Looking at who it becomes puts an open question away. */
  function look(stage: GrowthStage) {
    setShown(stage);
    if (stage > 0) setTalk(current => (current === "asked" ? "idle" : current));
  }

  function answer(result: "remembered" | "forgot") {
    setTalk(result);
    if (result === "remembered") stageRef.current?.touch(1);
  }

  const item = HATCHLING_ITEMS.find(one => one.id === id) ?? null;
  const name = item ? littleName(item, language) : "";
  const asked = wordAt(asking);
  const left = words.length - fed.length;
  const takes = (stage: GrowthStage) => (stage === 0 ? copy.hatched : fill(copy.words, { count: String(GROWS_AT[stage - 1]) }));

  let status: string, more = "";
  if (phase === "egg") {
    status = fed.length === 0 ? copy.begin : plural(left, locale, family.eggLeftOne, family.eggLeftOther, { count: String(left) });
    more = fed.length === 1 ? copy.clueColour : fed.length === 2 ? copy.clueVoice : "";
  } else if (phase === "opening") {
    status = copy.opening;
  } else if (shown > 0 && id) {
    status = formName?.(id, shown, language) ?? family.stages[shown];
    more = `${family.stages[shown]} · ${takes(shown)}`;
  } else {
    status = sentence(fill(copy.met, { name }));
    more = talk === "remembered" ? sentence(fill(family.glad, { name }))
      : talk === "forgot" ? sentence(fill(family.kind, { name }))
        : talk === "asked" ? family.recall : copy.touchHint;
  }

  const still = phase === "met" && id ? picture(id, shown) : "/shop-thumbs/egg-yumi.webp";
  const asPicture = !live || shown > 0;
  const tone = id && (fed.length > 0 || phase === "met") ? EGG_CLUES[id].tone : "transparent";

  return (
    <div ref={rootRef} className={styles.pets} data-pet-phase={phase}>
      <div className={styles.card} data-life-card="" role="group" aria-label={copy.stageLabel}>
        <div className={styles.stage} style={{ "--pet-tone": tone } as CSSProperties}>
          <canvas key={visit} ref={canvasRef} className={styles.canvas} data-shown={!asPicture || undefined} aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element -- a small shipped picture, swapped as the forms are looked at */}
          <img key={still} src={still} alt="" className={styles.still} data-shown={asPicture || undefined} loading="lazy" decoding="async" />
          {phase === "met" ? (
            <button
              type="button"
              className={styles.touch}
              aria-label={fill(copy.touch, { name })}
              data-calling={(talk === "idle" && shown === 0) || undefined}
              onClick={() => ask(asking)}
            />
          ) : null}
          {phase === "met" && talk !== "idle" && shown === 0 ? (
            <p className={styles.bubble}>
              <strong lang={getLanguage(asked.language).htmlLang}>{asked.text}</strong>
              {talk === "asked" ? null : <span>{asked.meaning}</span>}
            </p>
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
            <div className={styles.answers}>
              {talk === "asked" ? (
                <>
                  <button type="button" className={styles.primary} onClick={() => answer("remembered")}>{family.remembered}</button>
                  <button type="button" className={styles.secondary} onClick={() => answer("forgot")}>{family.forgot}</button>
                </>
              ) : (
                <button type="button" className={talk === "idle" ? styles.primary : styles.secondary} onClick={() => ask(talk === "idle" ? asking : asking + 1)}>
                  {talk === "idle" ? family.listen : family.another}
                </button>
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
    </div>
  );
}
