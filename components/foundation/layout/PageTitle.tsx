"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { decodeElement } from "@/lib/motion/pageArrival";
import Phrased from "@/components/foundation/text/Phrased";

/**
 * Where a back arrow goes: a page (a link) or a step back within one.
 */
export type PageTitleBack =
  | { href: string; label: string }
  | { onClick: () => void; label: string };

type PageTitleProps = {
  title: string;
  /** The small caps above the title. */
  eyebrow?: string;
  subtitle?: ReactNode;
  /** A feature's mark before the title, where Yumi's key lands (FeatureMark). */
  mark?: ReactNode;
  back?: PageTitleBack;
  /** Sits to the right of the title: a count, a control, a language chip. */
  action?: ReactNode;
  /**
   * No side padding of its own, for a page whose column already has it
   * (Discover's news runs at 22px).
   */
  flush?: boolean;
};

/*
 * The one heading every main page wears (Chi, 2026-11-13: 統一成大標題).
 *
 * There were five. Review, the Pronunciation Lab and Messages had a large
 * title in three different sizes; Notes, Discover and Settings had the
 * sticky 17.5px bar (AppHeader), and Discover had a second, larger "Daily
 * News" under its own. This is the Lab's, which had the most parts: the back
 * arrow at 44px, the small caps, the title with a feature's mark, a line
 * under it and a control to its right. AppHeader stays for the screens one
 * level down (a note, Settings' Devices), where a slim bar that stays put
 * is the right thing.
 */
export const PAGE_TITLE_CLASS =
  "text-[1.75rem] font-bold leading-tight tracking-[-0.025em] sm:text-[1.875rem]";

const BACK_CLASS =
  "-ml-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-black/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black";

/**
 * A title that runs its letters into place each time it appears (Chi,
 * 2026-11-15: 進入每一頁都要有跑字母定位的動畫): on a page change, on the first
 * page the app opens on, and when a title arrives after its data. It runs
 * itself as it mounts, so no page can miss it; the real text stays for a
 * screen reader under the scramble (decodeElement, lib/motion/pageArrival).
 * Used by PageTitle and by the themed signs that keep their own look.
 */
export function TitleText({
  text,
  className,
  clipped = false,
}: {
  text: string;
  className?: string;
  /**
   * For gilt lettering, a background clipped to the text (the signs of the
   * games and the shop). The real text sits in `[data-title-real]` and is
   * set aside while the scramble runs. Paint the gilt on that run and on the
   * scramble (`[data-title-decode]`) themselves, not on a parent: iOS Safari
   * does not repaint a parent's text clip when the name comes back, and the
   * sign was left blank (2026-11-21). A parent's clip still works elsewhere;
   * the scramble then copies it (paintLike in lib/motion/pageArrival.ts).
   */
  clipped?: boolean;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !text.trim()) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    return decodeElement(element);
  }, [text]);
  return (
    <span ref={ref} className={className} data-title-text="" data-title-clipped={clipped ? "" : undefined}>
      {/* A gilt name stays one run of text: iOS Safari does not repaint a
          clipped background over a child (see `clipped` above). */}
      {clipped ? <span data-title-real="">{text}</span> : <Phrased text={text} />}
    </span>
  );
}

export default function PageTitle({
  title,
  eyebrow,
  subtitle,
  mark,
  back,
  action,
  flush = false,
}: PageTitleProps) {
  return (
    <header
      className={flush ? "" : "px-4 sm:px-6"}
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 1.25rem)" }}
    >
      {back ? (
        "href" in back ? (
          <Link href={back.href} aria-label={back.label} className={BACK_CLASS} data-act="back">
            <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" data-act-icon="" />
          </Link>
        ) : (
          <button type="button" onClick={back.onClick} aria-label={back.label} className={BACK_CLASS} data-act="back">
            <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" data-act-icon="" />
          </button>
        )
      ) : null}

      {/* The key stands beside the title while that leaves it ten rems and its
          longest word, and under it when it does not: "Mis invitaciones de
          Yumi" ran into its own key at 360 px, and four keys left "Notizie del
          giorno" a word to a line (Chi, 2026-12-29). */}
      <div className={`${back ? "mt-2" : ""} flex flex-wrap items-start justify-between gap-x-4 gap-y-2`}>
        <div className="min-w-min flex-1 basis-40">
          {/* The small caps read as a HUD's: a status light before them and
              a hairline after, to the edge (Chi, 2026-11-14: 更科幻風格). */}
          {eyebrow ? (
            <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-ink-faint">
              <span className="hud-led" aria-hidden="true" />
              <span className="min-w-0">{eyebrow}</span>
              <span className="hud-rule" aria-hidden="true" />
            </p>
          ) : null}

          <h1 className={`mt-1 flex items-center gap-2.5 ${PAGE_TITLE_CLASS}`}>
            {mark}
            <TitleText text={title} className="min-w-0" />
          </h1>

        </div>

        {action ? <div className="shrink-0 pt-1">{action}</div> : null}
      </div>

      {/* Under the title and its keys, across the whole width: beside the
          news page's keys it was squeezed into a column a few words wide at
          the large font (the 2026-12-17 audit). */}
      {subtitle ? (
        <p className="mt-1.5 text-[0.9375rem] leading-6 text-ink-soft">{typeof subtitle === "string" ? <Phrased text={subtitle} /> : subtitle}</p>
      ) : null}
    </header>
  );
}
