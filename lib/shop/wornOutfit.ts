"use client";

import { useEffect, useSyncExternalStore } from "react";

import type { ShopSlot, YumiOutfit } from "./catalog";
import { skinsFor } from "@/lib/yumi3d/skin/baked";

import { keptSizes, tellFamily } from "./family";

/* =========================================================
   What Yumi has on, everywhere she appears

   The shop writes it; the homes' Yumi reads it. Kept here, outside either
   screen, so buying a scarf and going home shows her in it without a second
   request, and so the home screen does not wait on the shop's database to
   draw her.

   A copy is kept on the device, so a reader who dressed her yesterday sees
   her dressed from the first frame today rather than changing clothes once
   the network answers. The server copy wins as soon as it arrives.

   This sits on the home screen's first render, so it carries nothing it
   does not need there: not the catalogue (the 3D chunk checks each piece
   when it puts it on, lib/yumi3d/outfit.ts) and not the database client,
   which arrives with the request that needs it.
   ========================================================= */

const STORAGE_KEY = "exchange-notes:yumi-outfit";

/** Every slot she can wear something in, in the order the homes read them. */
export const WORN_SLOTS: readonly ShopSlot[] = ["material", "pupil", "iris", "eyewear", "head", "neck", "pin", "mouth", "charm", "earrings", "brow", "necklace"];

let outfit: YumiOutfit = {};
let hydrated = false;
let fetched = false;
/* Whether what she wears is known: kept on this device, told by the server,
   or the server could not be asked. Until then a screen that must show her
   as the reader's own (the news page's key) holds her back. */
let known = false;
let revision = 0;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

/** Slots and strings only; whether a piece exists is the 3D chunk's to check. */
function readOutfit(value: unknown): YumiOutfit {
  const next: YumiOutfit = {};
  if (!value || typeof value !== "object") return next;
  for (const slot of WORN_SLOTS) {
    const id = (value as Record<string, unknown>)[slot];
    if (typeof id === "string" && id) next[slot] = id;
  }
  return next;
}

function same(a: YumiOutfit, b: YumiOutfit) {
  return WORN_SLOTS.every(slot => (a[slot] ?? null) === (b[slot] ?? null));
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    outfit = raw ? readOutfit(JSON.parse(raw)) : {};
    known = raw !== null;
  } catch {
    outfit = {};
  }
}

export function getWornOutfit(): YumiOutfit {
  hydrate();
  return outfit;
}

const NOTHING: YumiOutfit = {};
function getServerWornOutfit(): YumiOutfit {
  return NOTHING;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function setWornOutfit(next: YumiOutfit) {
  hydrate();
  revision += 1;
  const clean = readOutfit(next);
  const wasKnown = known;
  known = true;
  if (same(clean, outfit)) {
    if (!wasKnown) notify();
    return;
  }
  outfit = clean;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Private browsing or a full disk: the server copy still holds it.
  }
  notify();
}

/**
 * A review screen's wardrobe (it has no account to ask): worn in memory
 * only, never kept on the device, and the server is not asked this session.
 */
export function wearForPreview(next: YumiOutfit) {
  hydrate();
  fetched = true;
  known = true;
  revision += 1;
  outfit = readOutfit(next);
  notify();
}

/** Once per session, ask the server what she is wearing. Failures change nothing. */
function refreshWornOutfit() {
  if (fetched || typeof window === "undefined") return;
  fetched = true;
  const startedAt = revision;
  void Promise.all([import("./wallet"), import("@/lib/supabase/client")])
    .then(([{ createSupabaseWallet }, { createClient }]) => createSupabaseWallet(createClient()).load())
    .then(state => {
      // A home request started before a shop save must not undress Yumi.
      if (revision === startedAt) setWornOutfit(state.outfit);
      // Who lives with her, how far they have grown, and the egg.
      tellFamily(state);
    })
    .catch(() => {
      // The shop is not open yet, the network is away, or there is no
      // session (a review screen, a test): she wears what the device kept.
      if (!known) {
        known = true;
        notify();
      }
    });
}

/** What she has on as far as this device knows, for something that draws
 * nothing (SoulWorldSync, on every page): the server is not asked for it. */
export function useKeptOutfit(): YumiOutfit {
  return useSyncExternalStore(subscribe, getWornOutfit, getServerWornOutfit);
}

function getKnown() {
  hydrate();
  return known;
}

/**
 * What Yumi has on, for a screen that draws her. The identity only changes
 * when the outfit does, so a frame loop can compare it cheaply and dress her
 * only when something changed.
 */
export function useWornOutfit({ skins = true }: { skins?: boolean } = {}): YumiOutfit {
  const worn = useSyncExternalStore(subscribe, getWornOutfit, getServerWornOutfit);
  useEffect(() => { refreshWornOutfit(); }, []);
  // Her little ones' skins, sent for before her scene's own code has come (skin/baked.ts).
  // The homes send for only those beside her (besideHer.ts).
  useEffect(() => { if (skins) void skinsFor(worn, keptSizes()); }, [worn, skins]);
  return worn;
}

/**
 * Whether what she wears is known yet: true at once where the device kept
 * a copy, else once the server has answered or could not.
 */
export function useWornOutfitKnown(): boolean {
  const isKnown = useSyncExternalStore(subscribe, getKnown, () => false);
  useEffect(() => { refreshWornOutfit(); }, []);
  return isKnown;
}
