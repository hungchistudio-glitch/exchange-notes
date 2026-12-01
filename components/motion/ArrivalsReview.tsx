"use client";

import { useEffect, useState } from "react";

import FlipArrival from "@/components/motion/FlipArrival";
import WaveArrival from "@/components/motion/WaveArrival";

/** /arrivals-review: the two arrivals over pages shaped like theirs. */
export default function ArrivalsReview({ page, cosmic }: { page: "review" | "speech"; cosmic: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.interfaceMode;
    root.dataset.interfaceMode = cosmic ? "yumi-cosmic" : "standard";
    const timer = window.setTimeout(() => setReady(true), 400);
    return () => {
      window.clearTimeout(timer);
      if (previous) root.dataset.interfaceMode = previous;
    };
  }, [cosmic]);

  const ink = cosmic ? "#e4ecee" : "#1c2a26";
  const surface = cosmic ? "#101820" : "#f7f9f8";
  const line = cosmic ? "#34444e" : "#d3ddd8";
  const slab = cosmic ? "#0b1117" : "#1c2a26";
  const card = { background: surface, border: `1px solid ${line}`, borderRadius: 26, padding: 20 } as const;

  return (
    <main style={{ minHeight: "100dvh", background: cosmic ? "#08090b" : "#e8eeeb", color: ink, padding: "24px 16px 120px" }}>
      <h1 style={{ fontSize: 30, fontWeight: 700, margin: "24px 0 20px" }}>{page === "review" ? "Review" : "Pronunciation Lab"}</h1>
      {page === "review" ? (
        <FlipArrival ready={ready}>
          <button data-flip="lead" style={{ display: "block", width: "100%", textAlign: "left", background: slab, color: "#fff", borderRadius: 28, padding: 24 }}>
            <small style={{ opacity: 0.6, letterSpacing: "0.14em" }}>TODAY</small>
            <p data-flip-count="" style={{ fontSize: 40, fontWeight: 700, marginTop: 12 }}>{ready ? 12 : "…"}</p>
            <small style={{ opacity: 0.6 }}>CARDS READY</small>
          </button>
          <div data-flip="" style={{ ...card, marginTop: 16 }}><strong>Free practice</strong><p style={{ opacity: 0.7, marginTop: 6 }}>Any of your 140 words.</p></div>
          <div data-flip="" data-flip-radar="" style={{ ...card, marginTop: 16, height: 200, display: "grid", placeItems: "center" }}>
            <span style={{ width: 150, height: 150, borderRadius: "50%", border: `1px solid ${line}` }} />
          </div>
          <div data-flip="" style={{ marginTop: 24 }}><small style={{ opacity: 0.6 }}>QUEUE</small><p style={{ marginTop: 8 }}>Ready · 12</p></div>
        </FlipArrival>
      ) : (
        <WaveArrival>
          <div data-wave-origin="" style={{ height: 96, display: "grid", placeItems: "center" }}><span style={{ width: 80, height: 80, borderRadius: 40, background: line }} /></div>
          <div data-wave="" data-wave-lit="" style={{ ...card, marginTop: 16 }}><small style={{ opacity: 0.6 }}>TODAY&apos;S TRAINING</small><p style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>dead · line</p></div>
          <section data-wave="" style={{ ...card, marginTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {["Sounds 64%", "Listening 7", "Speaking 5", "Rhythm 80%"].map((label) => (
              <div key={label} data-wave-bar="" style={{ background: cosmic ? "#0b1117" : "#e8eeeb", borderRadius: 16, padding: 12 }}>{label}</div>
            ))}
          </section>
          <nav style={{ marginTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {["Sounds", "Rhythm", "Speak", "Listen", "Words", "Readings"].map((name) => (
              <a key={name} data-wave="" style={{ ...card, minHeight: 116, borderRadius: 24 }}>{name}</a>
            ))}
          </nav>
        </WaveArrival>
      )}
    </main>
  );
}
