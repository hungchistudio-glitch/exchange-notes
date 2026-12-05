"use client";

import { useEffect } from "react";

import ExchangeNotesMark from "@/components/ui/ExchangeNotesMark";
import { playSignInRelay } from "@/lib/home/signInRelay";

/**
 * A stand-in Home with the parts the relay touches, each by the attribute
 * the real Home carries, so the relay can be watched without signing in.
 */
export default function SignInRelayReview({ cosmic, first }: { cosmic: boolean; first: boolean }) {
  useEffect(() => {
    document.documentElement.dataset.interfaceMode = cosmic ? "yumi-cosmic" : "standard";
    const greeting = first ? "Welcome, Chi" : "Welcome back, Chi";
    let stop = () => {};
    const timer = window.setTimeout(() => {
      stop = playSignInRelay({ greeting });
    }, 600);
    const again = () => {
      stop();
      stop = playSignInRelay({ greeting });
    };
    window.addEventListener("keydown", again);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", again);
      stop();
    };
  }, [cosmic, first]);

  const ink = cosmic ? "#e4ecee" : "#0d1b2e";
  const panel = cosmic ? "#101820" : "#f7f9fc";
  const key = { width: 40, height: 40, borderRadius: 20, background: panel, border: `1px solid ${cosmic ? "#34444e" : "#d3dce7"}` };

  return (
    <main style={{ position: "relative", minHeight: "100svh", background: cosmic ? "#05080c" : "#e9eef4", color: ink, overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 16, right: 16, display: "flex", gap: 10 }}>
        <span data-home-word-yumi-key="" style={key} />
        <span data-home-hangyumi-key="" style={key} />
        <span data-home-shop-key="" style={key} />
        <span data-home-mode-portal="" style={{ ...key, width: 56 }} />
      </div>
      <div data-yumi-figure="" style={{ position: "absolute", width: 144, height: 144, left: "calc(50% - 72px)", top: "calc(42svh - 72px)" }}>
        <ExchangeNotesMark cosmic={cosmic} />
      </div>
      <span data-floating-cookie="" style={{ position: "absolute", left: "18%", top: "64svh", width: 46, height: 46, borderRadius: 23, background: "#8bc4df33", border: "1px solid #8bc4df" }} />
      <div
        data-coach-target="search-field"
        style={{ position: "absolute", left: 20, right: 20, bottom: 40, height: 56, borderRadius: 28, background: panel, border: `1px solid ${cosmic ? "#34444e" : "#d3dce7"}` }}
      />
    </main>
  );
}
