import { headers } from "next/headers";

/* =========================================================
   Where the AI may not be offered (Chi, 2026-12-21: 先對這些地區關閉 AI)

   Google's terms for the Gemini API (effective 2026-03-23) allow only its
   paid services for people in the European Economic Area, Switzerland and
   the United Kingdom, and this app's key is on the unpaid tier. So a reader
   there gets the rest of the app — the dictionary, reviews, the games, the
   news, Yumi — and every request that would reach Gemini on their behalf
   stops before it is sent.

   Two places ask, and both must stay:
     consumeDailyQuota  every reader-facing route passes through it before it
                        spends anything, so the screen gets the same answer
                        it knows how to show for a used-up allowance;
     generateJson       every call to the model does, so a route that is
                        added without a quota still cannot leak one.

   The country is Vercel's reading of the address (x-vercel-ip-country),
   which it sets itself and a visitor cannot. It is used for this answer and
   not stored. No header, as in development, a test or the nightly news job,
   means no restriction.

   To lift this once billing is on: set GEMINI_PAID_TIER=1.
   ========================================================= */

const PAID_TIER_ONLY = new Set([
  // The European Union, with the parts of it that have codes of their own.
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE",
  "AX", "GF", "GP", "MF", "MQ", "RE", "YT",
  // The rest of the EEA.
  "IS", "LI", "NO",
  // And the two named beside it.
  "CH", "GB",
]);

export function isPaidTierOnly(country: string | null | undefined): boolean {
  if (process.env.GEMINI_PAID_TIER === "1") return false;
  return !!country && PAID_TIER_ONLY.has(country.toUpperCase());
}

/** Whether the request being answered comes from one of those places. */
export async function aiOffHere(): Promise<boolean> {
  try {
    return isPaidTierOnly((await headers()).get("x-vercel-ip-country"));
  } catch {
    /* Not answering a request at all. */
    return false;
  }
}

export class AiRegionError extends Error {
  constructor() {
    super("AI features are not offered in this region.");
    this.name = "AiRegionError";
  }
}
