"use client";

import { useReducer, type ReactNode } from "react";

import { TitleText } from "@/components/foundation/layout/PageTitle";
import useHelloSpeech from "@/hooks/hello/useHelloSpeech";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { initialViewerPair, viewerPairReducer } from "@/lib/hello/pairs";
import type { OutsideWay } from "@/lib/hello/outside";
import type { HelloSnapshot } from "@/lib/hello/types";
import type { LanguageCode } from "@/lib/languages";

import HelloAccountQr from "./HelloAccountQr";
import HelloCard from "./HelloCard";
import HelloHeld from "./HelloHeld";
import HelloOutside from "./HelloOutside";
import HelloYumi from "./HelloYumi";
import styles from "./Hello.module.css";

/* =========================================================
   The invitation

   Read top to bottom the way a visitor meets it. The first screen is all of
   it in short: whose Yumi this is, her with the word in her hands, and the
   key that takes it (Chi, 2026-12-31: 第一眼就是那個字; the word used to be
   two screens down, under her). Then the word in full, in two languages the
   visitor may change, and what else they can do.

   Everything but the two keys' parts is the hello itself, the same for every
   visitor; `keep` and `actions` depend on who is looking, and are handed in
   by the screen (HelloKeep, HelloActions).

   The visitor's two languages live here, for this visit only, and start
   as the sharer's: switching them never touches the hello, the sharer's
   settings or the visitor's own (lib/hello/pairs.ts).
   ========================================================= */

type HelloInvitationProps = {
  hello: HelloSnapshot;
  actions?: ReactNode;
  /** The key that takes the word, under Yumi. Absent in the sharer's own preview. */
  keep?: ReactNode;
  /** Opened inside another app: how to get out of it, said first. */
  outside?: OutsideWay | null;
  /** Made on a development or preview build, not the live site. */
  test?: boolean;
  /** Shown above everything on the review screen, so a sample is never
   *  mistaken for a reader's invitation. */
  banner?: ReactNode;
  onRetryMissing?: (language: LanguageCode) => void;
  retrying?: ReadonlySet<LanguageCode>;
  /** What a side not made yet says, where that is expected (the editor's preview). */
  missingNote?: string;
  /** A visitor's ask for a missing language that did not come: this time, or for good. */
  missingStatus?: Partial<Record<LanguageCode, "failed" | "exhausted">>;
  /** Inside another screen — the editor's preview — rather than a page. */
  embedded?: boolean;
};

/** The sender as a visitor knows them: nickname, else public Exchange ID. */
export function senderName(hello: HelloSnapshot): string {
  return hello.sender.name?.trim() || `@${hello.sender.exchangeId}`;
}

export default function HelloInvitation({
  hello,
  actions,
  keep,
  outside = null,
  test = false,
  banner,
  onRetryMissing,
  retrying,
  missingNote,
  missingStatus,
  embedded = false,
}: HelloInvitationProps) {
  const { t } = useTranslation();
  const copy = t.hello;
  const [pair, dispatch] = useReducer(viewerPairReducer, hello.pair, initialViewerPair);
  const speech = useHelloSpeech();
  const name = senderName(hello);
  /* A page is its own main landmark; a preview sits inside someone else's. */
  const Root = embedded ? "div" : "main";

  return (
    <Root className={styles.look} data-look={hello.yumi.mode} data-embedded={embedded ? "" : undefined}>
      {outside ? <HelloOutside way={outside} /> : null}
      <div className={styles.pass}>
        {banner}
        <article className={styles.sheet} aria-labelledby={`hello-${hello.id}`}>
          <header className={styles.header}>
            <span className={styles.led} aria-hidden="true" />
            <span className={styles.mark}>Station 33</span>
            <span className={styles.brand}>Exchange Notes</span>
          </header>

          <div className={styles.greeting}>
            {/* Decodes into place as the page arrives, as every title in the app does. */}
            <h1 id={`hello-${hello.id}`} className={styles.greetingLine}>
              <TitleText text={fill(copy.bringsWord, { name })} />
            </h1>
            {/* Who it is from, by the ID no one else can hold, beside any nickname (lib/hello/text.ts). */}
            {hello.sender.name ? <p className={styles.handle}>@{hello.sender.exchangeId}</p> : null}
          </div>

          <HelloYumi
            outfit={hello.yumi.outfit}
            complete={hello.yumi.complete}
            look={hello.yumi.mode}
            posterUrl={hello.yumi.posterUrl}
            label={fill(copy.yumiAlt, { name })}
            dragHint={copy.dragHint}
            held={<HelloHeld sense={hello.sense} pair={pair.current} speech={speech} />}
          />

          {keep}

          <div className={styles.arrive}>
            <HelloCard
              sense={hello.sense}
              pair={pair}
              onPair={dispatch}
              speech={speech}
              onRetryMissing={onRetryMissing}
              retrying={retrying}
              missingNote={missingNote}
              missingStatus={missingStatus}
            />
          </div>

          {test ? <p className={styles.testBadge}>{copy.testPage}</p> : null}

          {actions ? <div className={styles.actions}>{actions}</div> : null}

          <HelloAccountQr exchangeId={hello.sender.exchangeId} name={name} />

          <p className={styles.footnote}>{copy.privacyNote}</p>
        </article>
      </div>
    </Root>
  );
}

/** An invitation that cannot be shown: turned off, or not there. */
export function HelloGone({
  status,
  action,
}: {
  /** "checking" while the 404 page asks which of the two it is. */
  status: "revoked" | "missing" | "checking";
  action: ReactNode;
}) {
  const { t } = useTranslation();
  const copy = t.hello;
  return (
    <main className={styles.look} data-look="standard">
      <div className={styles.pass}>
        <section className={`${styles.sheet} ${styles.gone}`} aria-busy={status === "checking" || undefined}>
          <span className={styles.mark}>
            <span className={styles.led} aria-hidden="true" /> Station 33
          </span>
          <h1>{status === "revoked" ? copy.revokedTitle : status === "missing" ? copy.missingTitle : copy.loading}</h1>
          {status === "checking" ? null : <p>{status === "revoked" ? copy.revokedBody : copy.missingBody}</p>}
          {action}
        </section>
      </div>
    </main>
  );
}
