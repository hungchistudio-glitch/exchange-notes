import type { VocabularyItem } from "@/lib/types/app";
import type { LanguageFill } from "@/lib/vocabulary/applyLanguageFill";
import { EXAMPLE_BATCH, lacksExample } from "@/lib/vocabulary/missingExample";

/* =========================================================
   One run of asking for the examples that are missing

   What hooks/useVocabularyExampleFill.ts does once its moment has come. A
   file of its own, fetched then, because no page needs any of it to open.

   A library where every word has its example asks for nothing at all.
   Whether the models have room to spare is the server's to say
   (app/api/vocabulary/examples), and one "not now" is enough for a visit.
   ========================================================= */

const BATCHES_A_RUN = 3;

/*
 * The words the model had no usable sentence for, and when it was asked.
 *
 * Asked again after a week and not before: the newest words go first, and a
 * few that never get an answer would stand in front of all the others.
 */
const ASKED_KEY = "exchange-notes:examples-asked";
const ASK_AGAIN_MS = 7 * 24 * 60 * 60_000;

function readAsked(): Record<string, number> {
  try {
    const kept = JSON.parse(window.localStorage.getItem(ASKED_KEY) ?? "{}") as Record<string, number>;
    const since = Date.now() - ASK_AGAIN_MS;
    return Object.fromEntries(Object.entries(kept).filter(([, at]) => at > since));
  } catch {
    return {};
  }
}

function remember(ids: string[]) {
  try {
    const now = Date.now();
    const asked = { ...readAsked(), ...Object.fromEntries(ids.map((id) => [id, now])) };
    window.localStorage.setItem(ASKED_KEY, JSON.stringify(asked));
  } catch {
    // No room to remember it: they are asked about once more.
  }
}

type Answer = { updated: LanguageFill[]; unanswered: string[]; later?: boolean };

async function ask(ids: string[]): Promise<Answer | null> {
  try {
    const response = await fetch("/api/vocabulary/examples", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });

    return response.ok ? ((await response.json()) as Answer) : null;
  } catch {
    return null;
  }
}

export async function askForExamples(
  items: VocabularyItem[],
  { onFilled, stopped }: { onFilled: (updated: LanguageFill[]) => void; stopped: () => boolean },
): Promise<void> {
  const asked = readAsked();
  const waiting = items
    .filter((item) => lacksExample(item) && !(item.id in asked))
    .slice(0, EXAMPLE_BATCH * BATCHES_A_RUN)
    .map((item) => item.id);

  while (waiting.length > 0 && !stopped()) {
    const answer = await ask(waiting.splice(0, EXAMPLE_BATCH));
    if (!answer) return;

    // Written already, so they are shown even if this has been stopped since.
    onFilled(answer.updated);
    // Not for an account that has signed out meanwhile (lib/offline/forgetDevice.ts).
    if (answer.unanswered.length > 0 && !stopped()) remember(answer.unanswered);
    if (answer.later) return;
  }
}
