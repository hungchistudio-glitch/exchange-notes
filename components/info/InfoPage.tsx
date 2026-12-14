"use client";

import { PAGE_TITLE_CLASS, TitleText } from "@/components/foundation/layout/PageTitle";
import Link from "next/link";
import { useId } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Camera,
  Mail,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import InlineScript from "@/components/foundation/InlineScript";
import Yumi3DFigure from "@/components/yumi3d/Yumi3DFigure";
import useTranslation from "@/hooks/i18n/useTranslation";
import { formatEffective } from "@/lib/legal";
import { useLegalCopy, type InitialLegalCopy } from "@/lib/legal/useLegalCopy";
import { getInterfaceLanguageMeta } from "@/lib/languages";

import { SectionsLife } from "@/components/landing/sections/sectionLife";

import { AboutDetails, AboutOpening, AboutStory, MiniGlobe, SaidWords, WarnedText, aboutLifeScript } from "./AboutLife";
import InfoLanguagePicker from "./InfoLanguagePicker";
import styles from "./InfoPage.module.css";

/* =========================================================
   About, Community & Safety, the Privacy Policy and the Terms of Service —
   one component, two homes

   Each of these pages exists twice: once at /about for anyone who has not
   signed in, and once at /profile/about inside Settings. Same words, same
   layout; what differs is where "back" goes and whether a language chosen
   here has to be remembered across the sign-in boundary.

   Signed in, the parent of all four is Help & About, because that is the
   row a reader tapped to get here. Signed out there is no Help screen, so
   About's parent is the landing page and the other three belong to About.

   The policy and the terms are not in the interface dictionaries: they come
   from lib/legal, rendered on the server in the reader's language and loaded
   per language after that. See lib/legal/useLegalCopy.
   This used to send a reader who arrived from Help back to About instead,
   which is a different screen from the one they came from.
   ========================================================= */

export type InfoPageKind = "about" | "community" | "privacy" | "terms";

export const INFO_CONTACT_EMAIL = "hungchistudio@gmail.com";

const PAGES: InfoPageKind[] = ["about", "community", "privacy", "terms"];
const FEATURE_ICONS = [Camera, MessagesSquare, BookOpen] as const;

type InfoPageProps = {
  page: InfoPageKind;
  /** Rendered outside the signed-in app, at /about rather than /profile/about. */
  publicView?: boolean;
  /** The policy and terms as the server rendered them; see useLegalCopy. */
  legal?: InitialLegalCopy;
};

export default function InfoPage({ page, publicView = false, legal }: InfoPageProps) {
  const { t, language } = useTranslation();
  const copy = t.info;
  const noticeId = useId();
  const htmlLang = getInterfaceLanguageMeta(language).htmlLang;
  const isLegal = page === "privacy" || page === "terms";
  const legalCopy = useLegalCopy(isLegal ? language : null, legal);
  const legalDoc = isLegal && legalCopy ? legalCopy[page] : null;
  const root = publicView ? "" : "/profile";

  const back = publicView
    ? page === "about"
      ? { href: "/", label: copy.nav.home }
      : { href: "/about", label: copy.nav.about }
    : { href: "/profile/help", label: copy.nav.back };

  return (
    <main
      className={styles.page}
      lang={htmlLang}
      // About tells its own arrival (AboutLife.tsx); its script hides the
      // opening before the first paint, so the server's HTML cannot match.
      data-own-arrival={page === "about" ? "" : undefined}
      suppressHydrationWarning
    >
      {/* InlineScript: a link here builds the page in the browser, where a script never runs and React warns. */}
      {page === "about" ? <InlineScript html={aboutLifeScript} /> : null}
      <div className={styles.shell}>
        <header className={styles.toolbar}>
          <Link href={back.href} className={styles.back}>
            <ArrowLeft size={18} aria-hidden="true" />
            <span>{back.label}</span>
          </Link>
          <InfoLanguagePicker publicView={publicView} />
        </header>

        <article className={styles.article}>
          <div className={styles.eyebrow}>
            <span aria-hidden="true" />
            Exchange Notes
          </div>
          {/* The same title every page wears, its letters running into place
              (Chi, 2026-11-15). */}
          <h1 className={PAGE_TITLE_CLASS}>
            <TitleText text={copy.nav[page]} />
          </h1>

          {page === "about" ? (
            <>
              {/*
                No aria-label here. It carried the tagline, which is also the
                heading inside it, so the whole hero was announced twice.
              */}
              <section className={styles.hero}>
                {/*
                  The 3D Yumi, the one the reader will meet in the app, and
                  not the old flat mark that used to blink here: there is
                  one Yumi (Chi, 2026-10-15). She turns on her own and does
                  not take a drag, because on a reading page a drag that
                  starts on her should still be a scroll.
                */}
                <div className={styles.yumi} aria-hidden="true" data-about-yumi="">
                  <Yumi3DFigure interactive={false} fill={0.4} />
                </div>
                <h2 className={styles.tagline}><SaidWords text={copy.about.tagline} mark="focus" /></h2>
                <p className={styles.greeting}><SaidWords text={copy.about.greeting} mark="say" /></p>
              </section>
              <AboutOpening />

              <AboutStory title={copy.about.storyTitle} paragraphs={copy.about.story} />

              <section className={styles.features} data-life-section="">
                <h2>{copy.about.featuresTitle}</h2>
                <div className={styles.featureGrid}>
                  {copy.about.features.map((feature, index) => {
                    const Icon = FEATURE_ICONS[index] ?? Sparkles;

                    return (
                      <div key={feature.title} className={styles.feature} data-life-card="" data-feature={index}>
                        {/* Each icon acts out what it stands for: the camera
                            scans, the voice sounds, the news turns its pages. */}
                        <span className={styles.featureIcon} aria-hidden="true">
                          <Icon size={22} strokeWidth={1.6} />
                          {index === 0 ? <i className={styles.iconScan} /> : null}
                          {index === 1 ? (
                            <span className={styles.iconWave}>
                              <i />
                              <i />
                              <i />
                              <i />
                            </span>
                          ) : null}
                        </span>
                        <h3>{feature.title}</h3>
                        <p>{feature.body}</p>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className={`${styles.prose} ${styles.ai}`} data-life-section="">
                <Sparkles size={22} aria-hidden="true" className={styles.aiSpark} />
                <h2>{copy.about.ai.title}</h2>
                <p><WarnedText text={copy.about.ai.body} /></p>
              </section>

              <p className={styles.closing} data-about-closing="">{copy.about.closing}</p>
              <SectionsLife />
              <AboutDetails />
            </>
          ) : page === "community" ? (
            <>
              <p className={styles.intro}>{copy.community.intro}</p>

              <div className={styles.sections}>
                {copy.community.rules.map((section, index) => (
                  <section key={section.title} className={styles.prose}>
                    <span className={styles.sectionNumber} aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h2>{section.title}</h2>
                    <p>{section.body}</p>
                  </section>
                ))}
              </div>

              <p className={styles.contactIntro}>{copy.community.contact}</p>
            </>
          ) : legalCopy && legalDoc ? (
            <>
              {/* Intl on the server and in the browser are different ICU
                  builds; a date they spell slightly differently is not a
                  reason to throw the page's hydration away. */}
              <p className={styles.effective} suppressHydrationWarning>
                {formatEffective(legalCopy, htmlLang)}
              </p>
              <p className={styles.intro}>{legalDoc.intro}</p>

              <aside className={styles.notice} aria-labelledby={noticeId}>
                <ShieldCheck size={22} aria-hidden="true" />
                <strong id={noticeId}>{legalDoc.summaryTitle}</strong>
                <ul>
                  {legalDoc.summary.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </aside>

              <div className={styles.sections}>
                {legalDoc.sections.map((section, index) => (
                  <section
                    key={section.title}
                    id={`section-${index + 1}`}
                    className={styles.prose}
                  >
                    <span className={styles.sectionNumber} aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h2>{section.title}</h2>
                    {section.body?.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                    {section.points ? (
                      <ul className={styles.points}>
                        {section.points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    ) : null}
                    {section.after?.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </section>
                ))}
              </div>

              {/*
                Ends in a colon, so the address has to be the next thing
                read. It was not, once: the footer opened with the planet
                line, and a reader met "contact:" followed by a joke about
                Earth.
              */}
              <p className={styles.contactIntro}>{legalDoc.contact}</p>
            </>
          ) : null}

          <footer className={styles.footer}>
            <a className={styles.email} href={`mailto:${INFO_CONTACT_EMAIL}`}>
              <Mail size={17} aria-hidden="true" />
              <span>
                <span className={styles.contactLabel}>{copy.nav.contact}</span>
                {INFO_CONTACT_EMAIL}
              </span>
            </a>

            <nav className={styles.related} aria-label={copy.nav.related}>
              {PAGES.filter((kind) => kind !== page).map((kind) => (
                <Link key={kind} href={`${root}/${kind}`}>
                  <span>{copy.nav[kind]}</span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              ))}
            </nav>

            <p className={styles.planet}>
              <MiniGlobe size={18} />
              {copy.about.planet}
            </p>
          </footer>
        </article>
      </div>
    </main>
  );
}
