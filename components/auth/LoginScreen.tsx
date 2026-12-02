"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef } from "react";

import GoogleIdentityButton from "@/components/auth/GoogleIdentityButton";
import styles from "@/components/auth/LoginScreen.module.css";
import LoginKey from "@/components/auth/LoginKey";
import LoginYumi from "@/components/auth/LoginYumi";
import { playLoginIgnition } from "@/components/auth/loginIgnition";
import { playLoginArrival } from "@/components/landing/loginTransition";
import useTranslation from "@/hooks/i18n/useTranslation";
import { markSignInArrival } from "@/lib/auth/signInArrival";
import { learningLanguageList } from "@/lib/languages";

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
  useEffect(() => {
    if (initialError) window.history.replaceState(null, "", "/login");
  }, [initialError]);

  /* Arrived from the landing page's Start key: the card comes forward out
     of the Yumi's eye the page closed into (components/landing/
     loginTransition.ts). A sign-in page reached any other way has no eye,
     and skips it. */
  const cardRef = useRef<HTMLElement>(null);
  useEffect(() => {
    playLoginArrival(cardRef.current);
    /* Whoever signs in from here arrives: the opening plays again, then
       Home's relay from this card (lib/auth/signInArrival.ts). */
    markSignInArrival();
  }, []);

  /* Then the card lights up from Yumi's orbit (Chi, 2026-12-02: 軌道點火;
     loginIgnition.ts), once it can be seen. */
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    return playLoginIgnition(card);
  }, []);

  return (
    <main className="flex min-h-svh items-center justify-center bg-surface px-5 py-8 text-black">
      <section
        ref={cardRef}
        className={`${styles.card} w-full max-w-md rounded-3xl bg-white p-7 shadow-sm sm:p-8`}
        data-ignite="wait"
      >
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
        <p
          className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] leading-5 text-black"
          data-ignite-langs=""
        >
          {learningLanguageList()}
        </p>

        <h1 className="mt-3 text-4xl font-bold tracking-tight text-black" data-ignite-title="">
          {copy.title}
        </h1>

        <p className="mt-3 leading-7 text-neutral-700" data-ignite-sub="">
          {copy.googleSubtitle}
        </p>

        <div className="mt-8" data-ignite-key="">
          <LoginKey>
            <GoogleIdentityButton initialError={initialError} />
          </LoginKey>
        </div>

        {/*
          Where a new reader agrees to the terms, so it names them and links
          them, and states the age the AI provider's terms require. It
          replaces a line that only said signing in with Google is secure.
        */}
        <p className="mt-6 text-center text-xs leading-5 text-ink-soft" data-ignite-legal="">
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
      </section>
    </main>
  );
}