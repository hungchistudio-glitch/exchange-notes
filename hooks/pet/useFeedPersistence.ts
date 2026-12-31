"use client";

import { useCallback, useEffect, useRef } from "react";
import type { Dispatch, SetStateAction } from "react";

import { createClient } from "@/lib/supabase/client";
import { applyFedCookie, saveFedProgress } from "@/lib/pet/repository";
import type { Cookie, PetState } from "@/lib/pet/types";

/** One release told twice comes well within this; the same word is not a capsule again for ten minutes at the least. */
const SAME_RELEASE_MS = 2_000;

/*
 * Recording a fed cookie, at the speed a hand can actually feed them.
 *
 * Two things this has to get right that a plain `await feedCookie(...)` did
 * not, both of which only became reachable once the tray stopped locking
 * itself for the length of the chewing animation:
 *
 *   The tray has to empty *now*. The cookie has visibly gone into Yumi's
 *   mouth by the time this is called; waiting for a round trip before taking
 *   it out of the tray meant it reappeared in its slot for over a second,
 *   fully draggable, and could be fed a second time.
 *
 *   Writes have to be serialised, and each one has to carry the whole
 *   accumulated state rather than re-deriving it. Two overlapping
 *   read-modify-writes off the same snapshot lose one of the two words.
 *
 * The queue is a promise chain rather than anything cleverer because the
 * ordering requirement is exactly "one at a time, latest wins", and a rejected
 * link must not poison the ones behind it — hence the catch inside each step.
 *
 * She can be fed before her row has been read, since the capsules are the
 * words that are due and no longer wait for it (2026-12-30): those mouthfuls
 * are kept here, and counted once it has.
 */
export default function useFeedPersistence(
  petState: PetState | null,
  setPetState: Dispatch<SetStateAction<PetState | null>>,
) {
  const stateRef = useRef<PetState | null>(petState);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const eatenAt = useRef(new Map<string, number>());
  const early = useRef<string[]>([]);

  const count = useCallback(
    (ids: readonly string[]) => {
      const current = stateRef.current;
      if (!current) return;

      const next = ids.reduce(applyFedCookie, current);
      stateRef.current = next;
      setPetState(next);

      queueRef.current = queueRef.current.then(async () => {
        const pending = stateRef.current;
        if (!pending) return;

        try {
          const supabase = createClient();
          const saved = await saveFedProgress(supabase, pending);
          // A second cookie may already be in the optimistic state. An
          // older acknowledgement must not put it back into the tray.
          if (stateRef.current === pending) {
            stateRef.current = saved;
            setPetState(saved);
          }
        } catch {
          // The optimistic state stands. Growth just won't be remembered
          // next visit, which is the same trade the write path already made.
        }
      });
    },
    [setPetState],
  );

  useEffect(() => {
    stateRef.current = petState;
    if (petState && early.current.length) count(early.current.splice(0));
  }, [petState, count]);

  return useCallback(
    (cookie: Cookie) => {
      // Eaten this moment already — a duplicate release, or a replayed
      // accessibility activation. Nothing to show and nothing to write.
      const now = Date.now();
      if (now - (eatenAt.current.get(cookie.id) ?? -Infinity) < SAME_RELEASE_MS) return;
      eatenAt.current.set(cookie.id, now);

      if (stateRef.current) count([cookie.id]);
      else early.current.push(cookie.id);
    },
    [count],
  );
}
