"use client";

import { ArrowUpRight, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { outsideHref, type OutsideWay } from "@/lib/hello/outside";

import styles from "./Hello.module.css";

/** How long the page waits to be left before it says how to leave it by hand. */
const STILL_HERE_MS = 1_600;

/**
 * Over the invitation when it was opened inside another app: where to go to
 * sign in, and a key that goes there (lib/hello/outside.ts). It is advice, so
 * it stands in nobody's way: the word is read, heard and turned as anywhere.
 */
export default function HelloOutside({ way }: { way: OutsideWay }) {
  const { t } = useTranslation();
  const copy = t.hello;
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const leave = () => {
    window.clearTimeout(timer.current);
    /* Out of sight means it worked. An app that asks first keeps the page in
       view, and then the line below the key is only one more way to do it. */
    timer.current = window.setTimeout(() => { if (!document.hidden) setHelp(true); }, STILL_HERE_MS);
    window.location.href = outsideHref(way, window.location.href);
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  };

  return (
    <aside className={styles.outside} data-hello-outside={way}>
      <div className={styles.outsideRow}>
        <p>{way === "android" ? copy.outsideAndroid : copy.outsideSafari}</p>
        <button type="button" className={styles.outsideKey} onClick={leave}>
          {copy.outsideOpen}
          <ArrowUpRight size={15} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
      <div role="status">
        {help ? (
          <div className={styles.outsideHelp}>
            <p>{copy.outsideHelp}</p>
            <button type="button" className={styles.outsideCopy} onClick={() => void copyLink()}>
              <Copy size={14} strokeWidth={2} aria-hidden="true" />
              {copied === "yes" ? copy.copied : copy.copyLink}
            </button>
            {copied === "failed" ? <p className={styles.outsideAddress}>{window.location.href}</p> : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
