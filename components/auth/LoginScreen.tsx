"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef } from "react";

import GoogleIdentityButton from "@/components/auth/GoogleIdentityButton";
import styles from "@/components/auth/LoginScreen.module.css";
import LoginKey from "@/components/auth/LoginKey";
import LoginYumi from "@/components/auth/LoginYumi";
import Phrased from "@/components/foundation/text/Phrased";
import { playLoginPrint } from "@/components/auth/loginPrint";
import { playLoginArrival } from "@/components/landing/loginTransition";
import useTranslation from "@/hooks/i18n/useTranslation";
import { track } from "@/lib/analytics/track";
import { markSignInArrival } from "@/lib/auth/signInArrival";
import { getLearningLanguages } from "@/lib/languages";

type LoginScreenProps = {
  /** The last sign-in came back refused; see app/auth/google. */
  initialError?: boolean;
};

/** The sign-in card. app/(public)/login/page.tsx decides who sees it. */
export default function LoginScreen({ initialError = false }: LoginScreenProps) {
  const { t } = useTranslation();
  const copy = t.auth.login;

  /*
   * The flag has been read into the button's error line by now. Dropped from
   * the address so a reload, or the app reopening on this page, does not
   * report a failure from earlier.
   */
  useEffect(() => track("login_view"), []);

  useEffect(() => {
    if (initialError) window.history.replaceState(null, "", "/login");
  }, [initialError]);

  /* The card is printed (Chi, 2026-12-05: 掃描列印; loginPrint.ts): a head
     runs down it and Yumi, the title and the key come up behind it in
     halftone, contour layers and liquid glass, then ink. Arrived from the
     landing page's Start key, the card comes out of the Yumi's eye the
     page closed into (components/landing/loginTransition.ts), and the
     line that wipes its night away is the head: the eye hands the print
     over. A sign-in page reached any other way has no eye, and prints at
     once. */
  const cardRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const print = playLoginPrint(card);
    const handed = playLoginArrival(card, (at) => print.start(at, true));
    if (!handed) print.start();
    /* Whoever signs in from here arrives: the opening plays again, then
       Home's relay from this card (lib/auth/signInArrival.ts). */
    markSignInArrival();
    return print.cancel;
  }, []);

  return (
    <main className="flex min-h-svh items-center justify-center bg-surface px-5 py-8 text-black">
      <section
        ref={cardRef}
        className={`${styles.card} w-full max-w-md rounded-3xl bg-white p-7 shadow-sm sm:p-8`}
        data-print="wait"
      >
        {/* What is printed: clipped to the ink while the print runs. */}
        <div data-print-content="">
          {/*
            Yumi herself, where the flat mark was (2026-10-24): she is who the
            landing page introduces, and the sign-in card was the one place a
            new reader met the logo instead. The orbit takes --yumi-mark, as the
            logo did, so it turns light with the card in Cosmic Mode.
          */}
          <div className="text-[color:var(--yumi-mark)]">
            <LoginYumi />
          </div>

          {/*
            The languages themselves, each in its own name, and deliberately
            not translated: this is the brand mark rather than UI copy, and a
            reader who arrives wanting Italian should see Italiano whatever the
            interface happens to be set to.

            Read from the language table. Written out by hand it said
            "English × 繁體中文" for as long as the app had five languages — on
            the one screen every new reader sees before anything else.
          */}
          <p className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] leading-5 text-black">
            {/* Each name whole and in its own language (the 2026-12-17 audit:
                at the large font 「한국／어」 and 「日本／語」 broke in two). */}
            {getLearningLanguages().map((language, index) => (
              <Fragment key={language.code}>
                {index > 0 ? "\u00A0· " : null}
                <span lang={language.htmlLang} className="whitespace-nowrap">
                  {language.endonym}
                </span>
              </Fragment>
            ))}
          </p>

          <h1 className="mt-3 text-4xl font-bold tracking-tight text-black" data-print-title="">
            {copy.title}
          </h1>

          <p className="mt-3 leading-7 text-neutral-700">
            <Phrased text={copy.googleSubtitle} />
          </p>

          <div className="mt-8" data-print-key="">
            <LoginKey>
              <GoogleIdentityButton initialError={initialError} />
            </LoginKey>
          </div>

          {/*
            Where a new reader agrees to the terms, so it names them and links
            them, and states the age the AI provider's terms require. It
            replaces a line that only said signing in with Google is secure.
          */}
          <p className="mt-6 text-center text-xs leading-5 text-ink-soft">
            {copy.legalNotice.split(/(\{terms\}|\{privacy\})/).map((part, index) =>
              part === "{terms}" ? (
                <Link key={index} href="/terms" className="underline underline-offset-2">
                  {t.info.nav.terms}
                </Link>
              ) : part === "{privacy}" ? (
                <Link key={index} href="/privacy" className="underline underline-offset-2">
                  {t.info.nav.privacy}
                </Link>
              ) : (
                <Fragment key={index}>{part}</Fragment>
              ),
            )}
          </p>
        </div>
      </section>
    </main>
  );
}