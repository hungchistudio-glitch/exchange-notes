"use client";

import ScrollUnroll from "@/components/messages/ScrollUnroll";

const PEOPLE = [
  ["Adrian", "See you at the station — 車站見！"],
  ["Mika", "ありがとう！明日の授業で使うね"],
  ["Jun", "그 단어 진짜 좋다 👍"],
  ["Lucía", "¿Cómo se dice «deadline» en chino?"],
  ["Élodie", "J'ai gardé ton mot du jour."],
  ["Marco", "Ci vediamo domani al mercato."],
  ["Chi", "海豚 — the dolphin word again"],
];

/** /messages-unroll-review: the paper and its rows, nothing an account owns. */
export default function MessagesUnrollReview({ cosmic }: { cosmic: boolean }) {
  const ink = cosmic ? "#e4ecee" : "#1c2a26";
  const surface = cosmic ? "#101820" : "#f7f9f8";
  const line = cosmic ? "#34444e" : "#d3ddd8";
  return (
    <main
      style={{ minHeight: "100dvh", background: cosmic ? "#08090b" : "#e8eeeb", color: ink, padding: "24px 16px 120px" }}
    >
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 96 }}>
          <h1 style={{ fontSize: 30, fontWeight: 700 }}>Messages</h1>
          <span style={{ width: 64, height: 64, borderRadius: 32, background: line }} />
        </header>
        <ScrollUnroll cosmic={cosmic}>
          <div style={{ marginTop: 28, border: `1px solid ${line}`, borderRadius: 999, padding: "12px 16px", background: surface }}>
            Search conversations
          </div>
          <div style={{ marginTop: 20, display: "grid", gap: 10 }}>
            {PEOPLE.map(([name, last]) => (
              <div key={name} data-unroll-row="">
                <div style={{ display: "flex", gap: 12, alignItems: "center", padding: 14, borderRadius: 20, background: surface, border: `1px solid ${line}` }}>
                  <span style={{ width: 44, height: 44, borderRadius: 22, background: line, flex: "none" }} />
                  <span>
                    <strong style={{ display: "block" }}>{name}</strong>
                    <span style={{ opacity: 0.7, fontSize: 14 }}>{last}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </ScrollUnroll>
      </div>
    </main>
  );
}
