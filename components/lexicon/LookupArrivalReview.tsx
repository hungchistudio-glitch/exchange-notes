"use client";

import { useEffect, useState } from "react";

import LexiconResults from "@/components/lexicon/LexiconResults";
import ExchangeNotesMark from "@/components/ui/ExchangeNotesMark";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import type { LexiconSearch } from "@/hooks/lexicon/useLexiconSearch";
import type useLexiconSave from "@/hooks/lexicon/useLexiconSave";

/* =========================================================
   Development only: a looked-up word arriving under Yumi
   (lib/lexicon/lookupArrival.ts), with a fixed answer and a keep key that
   saves after a moment. Any key looks it up again; ?mode=cosmic.
   ========================================================= */

const RESULT = {
  query: "mariposa",
  kind: "word",
  languages: {
    sourceLanguage: "es",
    queryLanguage: "es",
    glossLanguage: "zh-TW",
    confidence: 0.98,
    ambiguous: false,
    candidates: ["es"],
    chosen: false,
  },
  saved: [],
  entry: {
    term: "mariposa",
    translation: "蝴蝶",
    partOfSpeech: "noun",
    termExample: "Una mariposa azul se posó en la flor del jardín.",
    translationExample: "一隻藍色的蝴蝶停在花園的花上。",
    confidence: "high",
    category: "nature",
    termLanguage: "es",
    translationLanguage: "zh-TW",
  },
};

function Preview() {
  const [round, setRound] = useState(0);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  useEffect(() => {
    const again = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      setState("idle");
      setRound((n) => n + 1);
    };
    window.addEventListener("keydown", again);
    return () => window.removeEventListener("keydown", again);
  }, []);
  const search = {
    query: "mariposa",
    setQuery: () => {},
    status: "ready",
    result: RESULT,
    preview: null,
    error: null,
    retrying: false,
    savedMatches: [],
    kind: "word",
    submit: () => {},
    chooseLanguage: () => {},
    retry: () => {},
    reset: () => {},
    inputMode: "type",
  } as unknown as LexiconSearch;
  const save = {
    save: () => {
      setState("saving");
      window.setTimeout(() => setState("saved"), 400);
    },
    stateFor: () => state,
    duplicateFor: () => null,
  } as unknown as ReturnType<typeof useLexiconSave>;
  return (
    <main style={{ minHeight: "100svh", padding: "0 16px 40px" }}>
      <div data-yumi-figure="" style={{ width: 120, height: 120, margin: "40px auto 12px" }}>
        <ExchangeNotesMark />
      </div>
      <div style={{ height: 56, borderRadius: 28, border: "1px solid #dfe5d5", background: "white", padding: "0 22px", display: "flex", alignItems: "center", color: "#6b6b6b" }}>
        mariposa
      </div>
      <div className="mt-4" key={round}>
        <LexiconResults search={search} save={save} />
      </div>
    </main>
  );
}

export default function LookupArrivalReview({ cosmic }: { cosmic: boolean }) {
  return (
    <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage="es" initialNativeLanguage="zh-TW">
        <Preview />
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}
