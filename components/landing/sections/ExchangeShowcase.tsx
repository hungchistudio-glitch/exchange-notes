"use client";

import { Bookmark, Check, RotateCcw, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ListenButton, Said, speechTagFor, useSpeaker, type Speaker } from "@/components/landing/listen";
import type { TranslationDictionary } from "@/lib/i18n/types";

import styles from "./LandingSections.module.css";

type ExchangeCopy = TranslationDictionary["landing"]["exchange"];
type Stage = "idle" | "flying" | "sent" | "saved";
type Reply = "none" | "typing" | "said";

/* What Mia says back once the card has reached her: the same feeling, in her
   own language. The exchange, in one line. */
const REPLY = { text: "¡Me encanta! En español sería «agridulce».", lang: "es" };

const fill = (template: string, friend: string) => template.replace("{friend}", friend);

function WordCard({
  copy,
  speaker,
  id,
}: {
  copy: ExchangeCopy;
  speaker: Speaker;
  id: string;
}) {
  const speech = speechTagFor(copy.wordLang);
  return (
    <article className={styles.wordCard}>
      <div className={styles.wordCardHead}>
        <strong lang={copy.wordLang}><Said text={copy.word} speech={speech} /></strong>
        {speech ? (
          <ListenButton
            id={id}
            text={copy.word}
            speech={speech}
            speaker={speaker}
            play={copy.listen}
            playing={copy.playing}
            label={`${copy.listen}: ${copy.word}`}
            className={styles.iconButton}
            iconOnly
          />
        ) : null}
      </div>
      <span lang={copy.wordLang}>{copy.reading}</span>
      <p>{copy.meaning}</p>
    </article>
  );
}

/*
 * A word card, passed to one friend.
 *
 * What the app does in a conversation (WordCardMessage): the card arrives
 * whole, with its reading and meaning; the friend can hear it and save it
 * to their own words. The reader plays both sides here — sends it, then
 * saves it as Mia would — and it is the same word the note above kept.
 */
export default function ExchangeShowcase({ copy }: { copy: ExchangeCopy }) {
  const [stage, setStage] = useState<Stage>("idle");
  const [reply, setReply] = useState<Reply>("none");
  const speaker = useSpeaker();
  const friend = copy.friend;
  const rootRef = useRef<HTMLDivElement>(null);
  const mineRef = useRef<HTMLDivElement>(null);
  const theirsRef = useRef<HTMLDivElement>(null);

  /* Sent: the card folds into a packet of light that flies the route to
     Mia's side, lighting it, and opens there as the card (Chi, 2026-12-01:
     光封包飛過航道). Under reduced motion it is simply there. */
  function send() {
    const root = rootRef.current;
    const mine = mineRef.current;
    const theirs = theirsRef.current;
    if (!root || !mine || !theirs || typeof root.animate !== "function"
      || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setStage("sent");
      return;
    }
    setStage("flying");
    const box = root.getBoundingClientRect();
    const a = mine.getBoundingClientRect();
    const b = theirs.getBoundingClientRect();
    const from = { x: a.left + a.width / 2 - box.left, y: a.top + a.height / 2 - box.top };
    const to = { x: b.left + b.width / 2 - box.left, y: b.top + 70 - box.top };
    mine.animate(
      [
        { transform: "scale(1)", opacity: 1, filter: "blur(0)" },
        { transform: "scale(0.18)", opacity: 0, filter: "blur(4px)" },
      ],
      { duration: 360, easing: "cubic-bezier(0.55, 0, 0.75, 0)", fill: "forwards" },
    );
    const packet = document.createElement("span");
    packet.className = styles.packet;
    packet.setAttribute("aria-hidden", "true");
    root.appendChild(packet);
    const lift = Math.min(90, Math.abs(to.x - from.x) * 0.3);
    const flight = packet.animate(
      [
        { transform: `translate(${from.x}px, ${from.y}px) scale(0.4)`, opacity: 0 },
        { transform: `translate(${from.x}px, ${from.y}px) scale(1)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${(from.x + to.x) / 2}px, ${Math.min(from.y, to.y) - lift}px) scale(0.85)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(1.3)`, opacity: 1, offset: 0.92 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(2.2)`, opacity: 0 },
      ],
      { duration: 1_050, easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "forwards" },
    );
    const land = () => {
      packet.remove();
      setStage("sent");
    };
    flight.finished.then(land, land);
  }

  // Mia, once it reaches her: typing, and then a line of her own.
  useEffect(() => {
    if (stage !== "sent" && stage !== "saved") {
      const clear = window.setTimeout(() => setReply("none"), 0);
      return () => window.clearTimeout(clear);
    }
    if (reply !== "none") return;
    const typing = window.setTimeout(() => setReply("typing"), 900);
    const said = window.setTimeout(() => setReply("said"), 2_300);
    return () => {
      window.clearTimeout(typing);
      window.clearTimeout(said);
    };
    // Only on the way in; a reply once said stays said.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  return (
    <div ref={rootRef} className={styles.exchange} role="group" aria-label={copy.previewAriaLabel} data-stage={stage} data-life-card="">
      <div className={styles.pane}>
        <p className={styles.paneHead}>
          <span className={styles.avatar} data-tone="you" aria-hidden="true">
            {copy.you.charAt(0)}
          </span>
          {copy.you}
        </p>
        {stage === "idle" || stage === "flying" ? (
          <>
            <div ref={mineRef}>
              <WordCard copy={copy} speaker={speaker} id="mine" />
            </div>
            <button type="button" className={styles.primary} onClick={send} disabled={stage === "flying"} data-ghost-target="">
              <Send size={15} aria-hidden="true" />
              {fill(copy.send, friend)}
            </button>
          </>
        ) : (
          <p className={styles.sentNote}>
            <Check size={15} aria-hidden="true" /> {fill(copy.sent, friend)}
          </p>
        )}
      </div>

      <div className={styles.route} aria-hidden="true">
        <span />
      </div>

      <div ref={theirsRef} className={styles.pane} data-side="friend">
        <p className={styles.paneHead}>
          <span className={styles.avatar} data-tone="friend" aria-hidden="true">
            {friend.charAt(0)}
          </span>
          {friend}
        </p>
        {stage === "idle" || stage === "flying" ? (
          <p className={styles.waiting}>{copy.waiting}</p>
        ) : (
          <div className={styles.arrival}>
            <WordCard copy={copy} speaker={speaker} id="theirs" />
            <p className={styles.small}>{copy.arrived}</p>
            <button
              type="button"
              className={stage === "saved" ? styles.secondary : styles.primary}
              onClick={() => setStage("saved")}
              disabled={stage === "saved"}
            >
              {stage === "saved" ? <Check size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
              {stage === "saved" ? fill(copy.saved, friend) : copy.save}
            </button>
            {reply === "typing" ? (
              <p className={styles.typing} aria-hidden="true">
                <i />
                <i />
                <i />
              </p>
            ) : reply === "said" ? (
              <p className={styles.reply} lang={REPLY.lang}>
                {REPLY.text}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <div className={styles.exchangeFoot}>
        <p className="sr-only" role="status">
          {stage === "sent" ? fill(copy.sent, friend) : stage === "saved" ? fill(copy.saved, friend) : ""}
        </p>
        {stage === "sent" || stage === "saved" ? (
          <button type="button" className={styles.textButton} onClick={() => setStage("idle")}>
            <RotateCcw size={14} aria-hidden="true" /> {copy.again}
          </button>
        ) : null}
      </div>
    </div>
  );
}
