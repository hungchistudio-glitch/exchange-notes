"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import { TitleText } from "@/components/foundation/layout/PageTitle";
import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";
import { holdPageBehind, isTopWindow } from "@/components/foundation/overlays/useSheetMotion";
import WordSculpture, { type WordYumiHandle } from "@/components/vocabulary/WordSculpture";
import useTranslation from "@/hooks/i18n/useTranslation";
import useCosmicMode from "@/hooks/useCosmicMode";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useVocabulary from "@/hooks/useVocabulary";
import { reducedMotion } from "@/lib/discover/newsWindDay";
import { decodeElement } from "@/lib/motion/pageArrival";
import { readAllRows } from "@/lib/supabase/allRows";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";

/* =========================================================
   Word Yumi's room: full screen, over the library (Chi, 2026-11-28)

   The library's own key opens it, and so do Home's small entries
   (/vocabulary?view=word-yumi&from=home). It was one of two views of the
   library's star map until 2026-11-29, when the star map went (Chi: star
   map 可以刪掉，專心把 word yumi 的細節做得更酷更科幻); the sculpture is
   components/vocabulary/WordSculpture.tsx.

   The room reads the collections once and the words from the library
   already in memory: opening it never reloads the library. She is laid when
   both are in, or the collections have taken a second and a half: laid from
   the words alone and then again with their collections, every card was
   placed twice as she arrived (2026-12-31).

   It is a window like any other: the page behind it is out of reach while
   it is open, the focus comes into it and goes back to the key that opened
   it. Esc goes one step back inside it (a quiz, a tour, a search, the
   chosen word), and closes it when there is none left to take.
   ========================================================= */

/** How long the collections are waited for. */
const COLLECTIONS_MS = 1500;

type CollectionRows = {
  collections: Array<{ id: string; name: string; emoji: string | null }>;
  members: Array<{ collection_id: string; vocabulary_item_id: string }>;
};

async function loadCollections(): Promise<CollectionRows> {
  const supabase = createClient();
  const user = await getSessionUser(supabase);
  if (!user) return { collections: [], members: [] };
  const [collections, members] = await Promise.all([
    supabase.from("vocabulary_collections").select("id, name, emoji").eq("user_id", user.id).order("created_at"),
    readAllRows<CollectionRows["members"][number]>(
      (from, to) => supabase
        .from("vocabulary_collection_items")
        .select("collection_id, vocabulary_item_id")
        .order("collection_id")
        .order("vocabulary_item_id")
        .range(from, to),
      (row) => `${row.collection_id} ${row.vocabulary_item_id}`,
    ).catch((): CollectionRows["members"] => []),
  ]);
  return {
    collections: (collections.data ?? []) as CollectionRows["collections"],
    members,
  };
}

export default function WordYumiOverlay({
  onClose,
  from = "vocabulary",
}: {
  onClose: () => void;
  /** Where it was opened from, so a review started in it comes back here. */
  from?: "home" | "vocabulary";
}) {
  const { t } = useTranslation();
  const copy = t.wordYumi;
  const { items, loading } = useVocabulary();
  const cosmic = useCosmicMode();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const [rows, setRows] = useState<CollectionRows | null>(null);
  const [revision, setRevision] = useState(0);
  const [waited, setWaited] = useState(false);
  const [ready, setReady] = useState(false);
  if (!ready && !loading && (rows !== null || waited)) setReady(true);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<WordYumiHandle | null>(null);
  const subtitleRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    let alive = true;
    loadCollections()
      .then((loaded) => alive && setRows(loaded))
      .catch(() => alive && setRows((current) => current ?? { collections: [], members: [] }));
    return () => {
      alive = false;
    };
  }, [revision]);
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), COLLECTIONS_MS);
    return () => window.clearTimeout(timer);
  }, []);
  /* Words were put in a collection in the room (its lasso): read them again. */
  const reloadRows = useCallback(() => setRevision((value) => value + 1), []);

  /* The subtitle scrambles in under the title (Chi, 2026-11-29: 文字應該一樣要亂碼開場動畫). */
  useEffect(() => {
    if (subtitleRef.current && !reducedMotion()) return decodeElement(subtitleRef.current, { delayMs: 140 });
  }, []);

  useEffect(() => (panelRef.current ? holdPageBehind(panelRef.current) : undefined), []);
  const onEscape = useEffectEvent((event: KeyboardEvent) => {
    // A window opened over this one, or a word still being composed, has the key first.
    if (event.key !== "Escape" || event.isComposing || event.defaultPrevented || !isTopWindow(panelRef.current)) return;
    event.preventDefault();
    if (!roomRef.current?.back()) onClose();
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => onEscape(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* The view's words: in the learning language, or translated into it. */
  const inLanguage = useMemo(
    () => items.filter((item) => item.word_language === learningLanguage || (item.texts as Record<string, string | undefined>)?.[learningLanguage]),
    [items, learningLanguage],
  );

  return (
    <OverlayPortal>
      <div
        ref={panelRef}
        tabIndex={-1}
        className="word-yumi-room fixed inset-0 z-[70] flex flex-col outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="word-yumi-title"
      >
        <header className="word-yumi-head flex items-start gap-3 px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]" data-word-yumi-head="">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] opacity-70" data-quiet="">
              <span className="hud-led" aria-hidden="true" />
              {copy.eyebrow}
            </p>
            <h2 id="word-yumi-title" className="mt-1 text-[1.5rem] font-bold tracking-[-0.02em]">
              <TitleText text={copy.title} />
            </h2>
            <p ref={subtitleRef} className="mt-0.5 text-[0.8125rem] opacity-75" data-quiet="">
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="word-yumi-key flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
          >
            <X size={18} />
          </button>
        </header>

        <WordSculpture
          items={inLanguage}
          library={items}
          rows={rows}
          learningLanguage={learningLanguage}
          supportLanguage={supportLanguage}
          from={from}
          cosmic={cosmic}
          ready={ready}
          loading={loading}
          onCollectionsChanged={reloadRows}
          handle={roomRef}
        />
      </div>
    </OverlayPortal>
  );
}
