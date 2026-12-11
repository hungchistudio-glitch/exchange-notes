"use client";

import { useEffect, useMemo, useState } from "react";

import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { ENERGY_LANDED_EVENT } from "@/lib/shop/energy";
import { familyIsGrowing, tellFamily } from "@/lib/shop/family";
import { eggIsWaiting, tellWeather } from "@/lib/shop/soulSigns";
import { readShopWeather } from "@/lib/shop/useShopWeather";
import { useKeptOutfit } from "@/lib/shop/wornOutfit";
import { keptToday } from "@/lib/shop/keptToday";
import { tellSouls } from "@/lib/yumi3d/souls/world";

/** The home's first requests and Yumi's scene go first. */
const AFTER_MS = 4_000;

/**
 * Tells Yumi's pieces about the reader's day, wherever she stands in the app
 * (Chi, 2026-12-10: 跟著你學習, 跟著真實世界): how many words were kept
 * today and in which languages, the last of them for the word locket, the
 * weather outside, and how far an egg has come. Draws nothing. The weather is asked for only while
 * she wears something, at most once a quarter hour (useShopWeather.ts), and
 * the family's words (the egg's, and the companions still growing) only after
 * one lands.
 */
export default function SoulWorldSync() {
  const items = useOptionalVocabulary()?.items;
  const { learningLanguage } = useDisplayLanguages();
  const outfit = useKeptOutfit();
  const dressed = Object.keys(outfit).length > 0;

  /* The app stays open on a phone for days: a new day starts its count again,
     at midnight and when the reader comes back. */
  const [date, setDate] = useState(() => new Date().toDateString());
  useEffect(() => {
    const read = () => setDate(new Date().toDateString());
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const timer = window.setTimeout(read, midnight - now.getTime() + 1_000);
    document.addEventListener("visibilitychange", read);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", read);
    };
  }, [date]);

  const day = useMemo(() => keptToday(items ?? [], learningLanguage, new Date(date)), [items, learningLanguage, date]);
  useEffect(() => { tellSouls({ wordsToday: day.count, word: day.word, tongues: day.tongues }); }, [day]);

  useEffect(() => {
    if (!dressed) return;
    let cancelled = false;
    const look = () => {
      if (cancelled || document.hidden || !navigator.onLine) return;
      void readShopWeather().then(weather => { if (!cancelled) tellWeather(weather); });
    };
    const timer = window.setTimeout(look, AFTER_MS);
    document.addEventListener("visibilitychange", look);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [dressed]);

  useEffect(() => {
    let timer = 0;
    let cancelled = false;
    const landed = () => {
      if (!eggIsWaiting() && !familyIsGrowing()) return;
      window.clearTimeout(timer);
      // Several words close together are asked about once.
      timer = window.setTimeout(() => {
        void Promise.all([import("@/lib/shop/wallet"), import("@/lib/supabase/client")])
          .then(([{ createSupabaseWallet }, { createClient }]) => createSupabaseWallet(createClient()).load())
          .then(state => { if (!cancelled) tellFamily(state); })
          .catch(() => undefined);
      }, 1_500);
    };
    window.addEventListener(ENERGY_LANDED_EVENT, landed);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener(ENERGY_LANDED_EVENT, landed);
    };
  }, []);

  return null;
}
