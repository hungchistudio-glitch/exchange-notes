/*
 * Whether a review round is on screen (Chi, 2026-12-29: 複習時底列讓開).
 *
 * The four grades stand at the foot of the screen, where the dock does, so
 * the dock steps aside for as long as a card is up (ProtectedNav), and a pet
 * ready to evolve waits until the round is over (EvolutionCapsule): one
 * thing at a time, as in a game or a conversation. Those are told by their
 * address; a round has none of its own, so the page says it here.
 */
let inRound = false;
const listeners = new Set<() => void>();

export function setInRound(next: boolean) {
  if (inRound === next) return;
  inRound = next;
  for (const listener of listeners) listener();
}

export function subscribeToRound(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getInRound = () => inRound;
/** The page opens on its landing, never on a card. */
export const getServerInRound = () => false;
