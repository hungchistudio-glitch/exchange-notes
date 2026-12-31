"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Languages } from "lucide-react";

import Link from "next/link";
import { useRouter } from "next/navigation";
import ExchangeNotesLogo from "@/components/brand/ExchangeNotesLogo";
import InlineScript from "@/components/foundation/InlineScript";
import YumiOriginStory from "@/components/landing/story/YumiOriginStory";
import { playLoginExit } from "@/components/landing/loginTransition";
import HeroQuickCard from "@/components/landing/trial/HeroQuickCard";
import HeroTrial from "@/components/landing/trial/HeroTrial";
import dynamic from "next/dynamic";
import HeroJourney, { HeroPlainLine, HeroTitle, heroJourneyScript } from "@/components/landing/HeroJourney";
import ExchangeShowcase from "@/components/landing/sections/ExchangeShowcase";
import { FocusWords, SectionsLife } from "@/components/landing/sections/sectionLife";
import { SECTION_TITLE_WORDS, type SectionTitleKey } from "@/components/landing/sections/titleWords";
import type { WatermarkStyle } from "@/components/landing/sections/watermark";
import LensShowcase from "@/components/landing/sections/LensShowcase";
import PetShowcase from "@/components/landing/sections/PetShowcase";
import NotesShowcase from "@/components/landing/sections/NotesShowcase";
import YumiShowcase from "@/components/landing/sections/YumiShowcase";
import useTranslation from "@/hooks/i18n/useTranslation";
import { track } from "@/lib/analytics/track";
import {
  setInterfaceLanguage,
  type InterfaceLanguage,
} from "@/lib/appPreferences";
import { loadTranslations } from "@/lib/i18n";
import type { TranslationDictionary } from "@/lib/i18n/types";
import {
  INTERFACE_LANGUAGE_CODE,
  getInterfaceLanguageMeta,
  learningLanguageList,
} from "@/lib/languages";
import { markChosenBeforeSignIn } from "@/lib/preferences/pendingChoices";

import styles from "./LandingPage.module.css";
import ActText from "@/components/motion/ActText";

type LandingCopy = TranslationDictionary["landing"];

// Every ordinary entry uses the branded Google button on the login page.
// The Supabase redirect button is reserved for that page's recovery flow.
function LandingLoginLink({
  label,
  analyticsEvent,
  analyticsSource,
  className,
  eye = false,
}: {
  label: string;
  analyticsEvent: "landing_primary_cta_click" | "landing_final_cta_click";
  analyticsSource: "navigation" | "hero" | "pets" | "story" | "final";
  className: string;
  /** Yumi's eye on the key, alive on the first screen (heroLife.ts). */
  eye?: boolean;
}) {
  const router = useRouter();
  return (
    <Link
      href="/login"
      // Sign-in is fetched from the first touch, so the eye never waits on it.
      onPointerEnter={() => router.prefetch("/login")}
      onPointerDown={() => router.prefetch("/login")}
      onFocus={() => router.prefetch("/login")}
      onClick={(event) => {
        track(analyticsEvent, { source: analyticsSource });
        track("start_pressed");
        // A new tab or window is the browser's to open, untouched.
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        // Through Yumi's eye into sign-in (components/landing/loginTransition.ts).
        const eye = analyticsSource === "story"
          ? event.currentTarget.closest("[data-story-screen]")?.querySelector<HTMLElement>("[data-story-eye][data-ready]")
          : null;
        // The school flashes as the eye takes over.
        window.dispatchEvent(new Event("landing-start"));
        playLoginExit(event.currentTarget, () => router.push("/login"), eye);
      }}
      className={`flex min-h-12 w-full items-center justify-center rounded-full bg-black px-5 text-sm font-medium text-white transition-opacity hover:opacity-85 ${className}`}
      data-act="start"
    >
      {eye ? (
        <span className={styles.ctaEye} data-life-eye="" aria-hidden="true">
          <span className={styles.ctaIris} data-life-iris="" />
        </span>
      ) : null}
      <ActText text={label} />
    </Link>
  );
}

/* The school of fish of light behind the whole landing, the Earth at the
   first screen (components/landing/school/FishSchool.tsx), on its own so
   three.js never holds up the page. */
const FishSchool = dynamic(() => import("@/components/landing/school/FishSchool"), { ssr: false });

const LANGUAGE_OPTIONS = (
  Object.keys(INTERFACE_LANGUAGE_CODE) as InterfaceLanguage[]
)
  .filter((value) => getInterfaceLanguageMeta(value).availableAsInterface)
  .map((value) => ({ value, meta: getInterfaceLanguageMeta(value) }));

/*
 * One chip, not seven (Chi, 2026-11-21: 語言選單收成一顆). The seven
 * languages took about two fifths of a phone's first screen, above the
 * title; now the chip says which one is on and opens the rest.
 */
function LandingLanguagePicker({
  copy,
  language,
}: {
  copy: LandingCopy["languagePicker"];
  language: InterfaceLanguage;
}) {
  const requestRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const [switchingTo, setSwitchingTo] = useState<InterfaceLanguage | null>(null);
  const [loadError, setLoadError] = useState(false);
  const current = getInterfaceLanguageMeta(language);

  // Closed by a tap anywhere else, or by Escape, which hands focus back.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function selectLanguage(value: InterfaceLanguage) {
    if (value === language) {
      setOpen(false);
      return;
    }

    const request = ++requestRef.current;
    setSwitchingTo(value);
    setLoadError(false);

    try {
      /*
       * The setting dispatches synchronously. Fetch the small dictionary
       * chunk first so the whole introduction changes in one paint rather
       * than briefly suspending after the reader chooses a language.
       */
      await loadTranslations(value);
      if (request !== requestRef.current) return;
      setInterfaceLanguage(value);
      /*
       * This page is only ever rendered signed out — a signed-in reader is
       * redirected to /home before it — so a pick here is unambiguously a
       * choice made before signing in, and the account sync must not quietly
       * replace it with whatever was stored last time.
       */
      markChosenBeforeSignIn("interfaceLanguage");
      setOpen(false);
    } catch (error) {
      if (request === requestRef.current) setLoadError(true);
      console.error("Could not load the selected interface language.", error);
    } finally {
      if (request === requestRef.current) setSwitchingTo(null);
    }
  }

  return (
    <div ref={rootRef} className={styles.languagePicker}>
      <button
        ref={toggleRef}
        type="button"
        className={styles.languageToggle}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${copy.label}: ${current.badge} ${current.endonym}`}
        onClick={() => setOpen(value => !value)}
      >
        <Languages size={15} strokeWidth={1.8} aria-hidden="true" />
        <span className={styles.languageBadge} aria-hidden="true">{current.badge}</span>
        <span lang={current.htmlLang}>{current.endonym}</span>
        <ChevronDown size={14} strokeWidth={2} aria-hidden="true" className={styles.languageChevron} />
      </button>
      {open ? (
        <div id={menuId} className={styles.languageMenu} role="group" aria-label={copy.ariaLabel}>
          {LANGUAGE_OPTIONS.map(({ value, meta }) => {
            const selected = value === language;
            const switching = value === switchingTo;

            return (
              <button
                key={value}
                type="button"
                lang={meta.htmlLang}
                dir={meta.direction}
                aria-pressed={selected}
                aria-busy={switching || undefined}
                onPointerEnter={() => void loadTranslations(value).catch(() => undefined)}
                onFocus={() => void loadTranslations(value).catch(() => undefined)}
                onClick={() => void selectLanguage(value)}
                className={styles.languageOption}
              >
                <span aria-hidden="true">{meta.badge}</span>
                {meta.endonym}
              </button>
            );
          })}
        </div>
      ) : null}
      {loadError ? (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {copy.loadError}
        </p>
      ) : null}
    </div>
  );
}

/** A section title's word that turns into the other languages, in the reader's (sections/titleWords.ts). */
function titleWord(key: SectionTitleKey, language: InterfaceLanguage) {
  const own = SECTION_TITLE_WORDS[key][language];
  return own ? { text: own.word, lang: own.lang } : undefined;
}

function SectionHeading({
  eyebrow,
  title,
  description,
  id,
  watermark,
  words,
  language,
}: {
  eyebrow: string;
  title: string;
  description: string;
  id: string;
  /** How its words come as they are scrolled to (sections/watermark.ts). */
  watermark: WatermarkStyle;
  /** Its word that turns into the other languages (sections/titleLife.ts). */
  words: SectionTitleKey;
  language: InterfaceLanguage;
}) {
  return (
    <div className={styles.sectionCopy}>
      <p className={styles.eyebrow} data-life-rule="" data-watermark={watermark}>{eyebrow}</p>
      <h2 id={id} className={styles.sectionTitle} data-watermark={watermark} data-title-life="" data-title-words={words}>
        <FocusWords text={title} word={titleWord(words, language)} />
      </h2>
      <p className={styles.sectionDescription} data-life-fade="" data-watermark={watermark}>{description}</p>
    </div>
  );
}

export default function LandingPage() {
  const viewTrackedRef = useRef(false);
  const pageRef = useRef<HTMLElement | null>(null);
  const { t, language } = useTranslation();
  const copy = t.landing;
  const interfaceLang = getInterfaceLanguageMeta(language).htmlLang;

  useEffect(() => {
    if (viewTrackedRef.current) return;
    viewTrackedRef.current = true;
    track("landing_view");
  }, []);

  return (
    /* The wind's attributes are written onto <main> by the script below
       before the first paint, so the server's HTML cannot match them. */
    <main id="top" ref={pageRef} className={styles.page} data-landing-page="" suppressHydrationWarning>
      {/* InlineScript: About's link home builds this page in the browser, where a script never runs and React warns. */}
      <InlineScript html={heroJourneyScript} />
      {/* The first screen's print: the ground over what is not yet inked, and the head (heroPrintClock.ts). */}
      <div className={styles.printCover} data-hero-cover="" aria-hidden="true" />
      <i className={styles.printHead} data-hero-head="" aria-hidden="true" />
      <FishSchool />
      <nav className={styles.nav} aria-label={copy.navigation.ariaLabel}>
        <a
          href="#top"
          className={styles.brand}
          aria-label={copy.navigation.homeAriaLabel}
        >
          <span className={styles.logoBox} data-journey-logo="">
            <ExchangeNotesLogo className={styles.logo} decorative />
          </span>
          <span>Exchange Notes</span>
        </a>
        <div className={styles.navCta}>
          <LandingLoginLink
            label={copy.navigation.start}
            analyticsEvent="landing_primary_cta_click"
            analyticsSource="navigation"
            className={styles.navButton}
          />
        </div>
      </nav>

      <section
        className={styles.hero}
        aria-labelledby="landing-hero-title"
        data-hero=""
      >
        <div className={styles.heroCopy}>
          <div data-journey="lead-chip">
            <LandingLanguagePicker
              copy={copy.languagePicker}
              language={language}
            />
          </div>
          <p className={styles.eyebrow} data-journey="lead-eyebrow">
            {copy.hero.eyebrow}
          </p>
          {/* The About page's own first line, which is what this app is for. */}
          <HeroTitle id="landing-hero-title" title={copy.hero.title} language={language} />
          {/* What it is for, in plain words, under the poem (Chi, 2026-11-21). */}
          <HeroPlainLine className={styles.plainLine} text={copy.hero.plainLine} />
          <div data-journey="keep">
            <HeroQuickCard copy={copy.hero} trialId="hero-trial" />
          </div>
          <p className={styles.heroIntro} data-journey="rest">
            {copy.hero.intro}
          </p>
          <div className={styles.heroCta} data-journey="rest">
            <LandingLoginLink
              label={copy.hero.cta}
              analyticsEvent="landing_primary_cta_click"
              analyticsSource="hero"
              className={styles.primaryButton}
              eye
            />
          </div>
          <p className={styles.heroPromise} data-journey="rest">
            {copy.hero.promise}
          </p>
        </div>
        <div data-journey="share" className={styles.heroTrialPiece}>
          <HeroTrial id="hero-trial" copy={copy.hero} language={language} />
        </div>
      </section>
      <HeroJourney stageRef={pageRef} />

      {/* The little ones the words hatch (Chi, 2026-12-25), before the film: something to do first. */}
      <section
        className={styles.storySection}
        aria-labelledby="landing-pets-title"
        data-life-section=""
      >
        <SectionHeading
          eyebrow={copy.pets.eyebrow}
          id="landing-pets-title"
          title={copy.pets.title}
          description={copy.pets.description}
          watermark="b"
          words="pets"
          language={language}
        />
        <PetShowcase
          copy={copy.pets}
          family={t.family}
          language={language}
          cta={
            <LandingLoginLink
              label={copy.pets.takeHome}
              analyticsEvent="landing_primary_cta_click"
              analyticsSource="pets"
              className={styles.primaryButton}
            />
          }
        />
      </section>

      <YumiOriginStory
        copy={copy.story}
        journey={copy.hero.journey}
        language={language}
        cta={
          <LandingLoginLink
            label={copy.story.endAction}
            analyticsEvent="landing_primary_cta_click"
            analyticsSource="story"
            className=""
          />
        }
      />

      <section
        className={`${styles.storySection} ${styles.storySectionFirst}`}
        aria-labelledby="landing-notes-title"
        data-life-section=""
      >
        <SectionHeading
          eyebrow={copy.notes.eyebrow}
          id="landing-notes-title"
          title={copy.notes.title}
          description={copy.notes.description}
          watermark="c"
          words="notes"
          language={language}
        />
        <NotesShowcase copy={copy.notes} />
      </section>

      <section
        className={`${styles.storySection} ${styles.storyReverse}`}
        aria-labelledby="landing-exchange-title"
        data-life-section=""
      >
        <SectionHeading
          eyebrow={copy.exchange.eyebrow}
          id="landing-exchange-title"
          title={copy.exchange.title}
          description={copy.exchange.description}
          watermark="d"
          words="exchange"
          language={language}
        />
        <ExchangeShowcase copy={copy.exchange} />
      </section>

      <section
        className={styles.storySection}
        aria-labelledby="landing-yumi-title"
        data-life-section=""
      >
        <SectionHeading
          eyebrow={copy.yumi.eyebrow}
          id="landing-yumi-title"
          title={copy.yumi.title}
          description={copy.yumi.description}
          watermark="a"
          words="yumi"
          language={language}
        />
        <YumiShowcase copy={copy.yumi} interfaceLang={interfaceLang} />
      </section>

      <section
        className={styles.moodSection}
        aria-labelledby="landing-lens-title"
        data-life-section=""
      >
        <div className={styles.moodHeading}>
          <p className={styles.eyebrow} data-life-rule="" data-watermark="b">{copy.lens.eyebrow}</p>
          <h2 id="landing-lens-title" data-watermark="b" data-title-life="" data-title-words="lens">
            <FocusWords text={copy.lens.title} word={titleWord("lens", language)} />
          </h2>
          <p data-life-fade="" data-watermark="b">{copy.lens.subtitle}</p>
        </div>
        <LensShowcase copy={copy.lens} />
      </section>

      <section
        className={styles.closing}
        aria-labelledby="landing-closing-title"
        data-life-section=""
      >
        <div className={styles.closingMark} data-closing-mark="">
          <ExchangeNotesLogo className={styles.closingLogo} decorative />
        </div>
        <h2 id="landing-closing-title" data-watermark="c" data-title-life="" data-title-words="closing">
          <FocusWords text={copy.closing.title} second={copy.closing.titleSecond} secondClassName={styles.closingSecond} word={titleWord("closing", language)} />
        </h2>
        <p data-life-fade="" data-watermark="c">{copy.closing.description}</p>
        <div className={styles.finalCta} data-life-fade="">
          <LandingLoginLink
            label={copy.closing.cta}
            analyticsEvent="landing_final_cta_click"
            analyticsSource="final"
            className={styles.primaryButton}
          />
        </div>
      </section>

      <SectionsLife language={language} />

      <footer className={styles.footer}>
        <span>Exchange Notes</span>
        {/* Google's consent screen links this footer's two pages, and its
            brand review checks the home page links them back. */}
        <div className={styles.footerLinks}>
          <Link href="/privacy">{t.info.nav.privacy}</Link>
          <Link href="/terms">{t.info.nav.terms}</Link>
        </div>
        <span>{learningLanguageList()}</span>
      </footer>
    </main>
  );
}
