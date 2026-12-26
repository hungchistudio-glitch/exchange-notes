import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/**
 * `React.lazy` for a part whose code is fetched ahead of its first showing.
 * A plain `lazy` waits for its promise even when the code has long arrived,
 * and React shows nothing it has waited for within 300 ms of the fallback:
 * a pet tapped to evolve did nothing for a third of a second (2026-12-26).
 * Fetched by `load` before it is drawn, this one is there in the same commit.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- as `lazy` itself asks
export function readyLazy<T extends ComponentType<any>>(from: () => Promise<{ default: T }>): { Part: LazyExoticComponent<T>; load: () => Promise<{ default: T }> } {
  let ready: { default: T } | null = null;
  const load = () => from().then(made => (ready = made));
  const Part = lazy(() => {
    const made = ready;
    // Answered at once, not in a microtask: React then has nothing to wait for.
    return made ? ({ then: (tell: (value: { default: T }) => void) => tell(made) } as Promise<{ default: T }>) : load();
  });
  return { Part, load };
}
