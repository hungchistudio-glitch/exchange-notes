/* Between what asks a pet to evolve (a tap on it on either home, its capsule
   on every page, the close-up) and the home's HomeFamily, which plays its
   evolution. No React and no family here: the homes' first load has this. */

type Answer = (id: string) => boolean;
let answer: Answer | null = null;

/** Asked to evolve: true if it was ready and has begun. False for one that is not, and where no home is showing. */
export const callEvolution = (id: string): boolean => answer?.(id) ?? false;
export function onEvolveCalled(next: Answer) {
  answer = next;
  return () => { if (answer === next) answer = null; };
}

let evolving: string | null = null;
const listeners = new Set<() => void>();
/** Whose evolution is playing now, if any. */
export const evolvingNow = () => evolving;
export function setEvolving(id: string | null) {
  if (evolving === id) return;
  evolving = id;
  for (const listener of listeners) listener();
}
export function onEvolving(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
