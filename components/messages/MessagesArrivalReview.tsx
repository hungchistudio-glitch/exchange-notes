"use client";

import { useEffect, useRef, useState } from "react";

import MessagesReceive from "@/components/messages/MessagesReceive";

const PEOPLE = [
  ["Adrian", "See you at the station — 車站見！", 2],
  ["Mika", "ありがとう！明日の授業で使うね", 0],
  ["Jun", "그 단어 진짜 좋다 👍", 1],
  ["Lucía", "¿Cómo se dice «deadline» en chino?", 0],
  ["Élodie", "J'ai gardé ton mot du jour.", 0],
  ["Marco", "Ci vediamo domani al mercato.", 3],
  ["Chi", "海豚 — the dolphin word again", 0],
] as const;

/** /messages-arrival-review: rows like ConversationRow's, loaded late. */
export default function MessagesArrivalReview({ cosmic, count }: { cosmic: boolean; count: number }) {
  const rootRef = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.interfaceMode;
    root.dataset.interfaceMode = cosmic ? "yumi-cosmic" : "standard";
    // Conversations come after the page, as they do from the database.
    const timer = window.setTimeout(() => setLoaded(true), 450);
    return () => {
      window.clearTimeout(timer);
      if (previous) root.dataset.interfaceMode = previous;
    };
  }, [cosmic]);

  const ink = cosmic ? "#e4ecee" : "#1c2a26";
  const surface = cosmic ? "#101820" : "#f7f9f8";
  const line = cosmic ? "#34444e" : "#d3ddd8";
  const rows = Array.from({ length: count }, (_, i) => PEOPLE[i % PEOPLE.length]);

  return (
    <main ref={rootRef} style={{ height: "100dvh", overflowY: "auto", background: cosmic ? "#08090b" : "#e8eeeb", color: ink, padding: "24px 16px 120px" }}>
      <MessagesReceive rootRef={rootRef} />
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <header style={{ position: "relative", height: 96, display: "flex", alignItems: "center" }}>
          <h1 style={{ fontSize: 30, fontWeight: 700 }}>Messages</h1>
          <div data-receive-origin="" style={{ position: "absolute", left: "50%", top: 16, width: 64, height: 64, marginLeft: -32, borderRadius: 32, background: line }} />
        </header>
        <div style={{ marginTop: 28, border: `1px solid ${line}`, borderRadius: 999, padding: "12px 16px", background: surface }}>Search conversations</div>
        <div style={{ marginTop: 20, display: "grid", gap: 10 }}>
          {loaded && rows.length === 0 ? (
            <div data-receive-row="" style={{ marginTop: 20, padding: 28, borderRadius: 24, border: `1px solid ${line}`, background: surface, textAlign: "center" }}>
              <strong>Start a conversation</strong>
              <p style={{ opacity: 0.7, marginTop: 8 }}>Send a friend a word you kept today.</p>
            </div>
          ) : null}
          {loaded && rows.map(([name, last, unread], i) => (
            <div key={i} data-receive-row="">
              <div style={{ display: "flex", gap: 14, alignItems: "center", padding: 14, borderRadius: 20, background: surface, border: `1px solid ${line}` }}>
                <span data-receive-avatar="" style={{ position: "relative", width: 48, height: 48, borderRadius: 24, background: line, flex: "none" }} />
                <span style={{ minWidth: 0, flex: 1 }}>
                  <strong data-receive-name="" style={{ display: "block" }}>{name}</strong>
                  <span data-receive-line="" style={{ display: "block", opacity: 0.7, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{last}</span>
                </span>
                {unread ? <span data-receive-dot="" style={{ minWidth: 20, height: 20, borderRadius: 10, background: cosmic ? "#7ed6ff" : "#2f7d6b", color: cosmic ? "#08090b" : "#fff", fontSize: 11, display: "grid", placeItems: "center" }}>{unread}</span> : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
