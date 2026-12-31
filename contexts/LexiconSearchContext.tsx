"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useInterfaceMode } from "@/contexts/InterfaceModeContext";
import {
  isLaunching,
  isLaunchingOnServer,
  subscribeToLaunching,
} from "@/lib/launchState";

/*
 * This is the heaviest global overlay in the protected shell: camera/image
 * lookup, voice capture, results, save and friend sharing all live behind it.
 * Keeping it out of the route bundle means every ordinary page can become
 * interactive without first parsing a search experience that is still
 * closed. Once opened, useSheetMotion owns the complete exit and calls the
 * provider only after the closing animation has finished, so conditionally
 * mounting it does not cut that motion short.
 */
const loadLexiconSearchSheet = () =>
  import("@/components/lexicon/LexiconSearchSheet");

const LexiconSearchSheet = dynamic(
  loadLexiconSearchSheet,
  {
    /* Nothing to be seen: the sheet grows out of the key that was tapped, and
       this was a white screen that came and went before it (until 2026-12-30).
       It keeps a second tap off the page until the sheet is here. */
    loading: () => (
      <div
        className="fixed inset-0 z-[130] touch-none overscroll-none"
        aria-hidden="true"
      />
    ),
  },
);

/* =========================================================
   Search, from anywhere

   Mounted once in the protected layout, so the dock's centre key opens the
   same sheet on the Vocabulary screen, in a conversation, on Discover. The
   alternative — a sheet per screen — is how an app ends up with a search
   that works in three places and is missing in the other five, and with
   three copies of the save button to keep in step.

   The provider owns only "is it open, and with what". Everything the sheet
   does with a query lives in the engine (hooks/lexicon/useLexiconSearch),
   which is what makes this file short and keeps it that way.
   ========================================================= */

type OpenOptions = {
  /** Pre-fills the field. */
  query?: string;
  /** Looks it up immediately rather than waiting for a submit. */
  autoSubmit?: boolean;
  /**
   * Opens straight onto the camera, with the sheet underneath to show what
   * it reads (the library's Capture key). Closing the camera without reading
   * anything closes the sheet too.
   */
  camera?: boolean;
};

type LexiconSearchContextType = {
  open: boolean;
  openSearch: (options?: OpenOptions) => void;
  closeSearch: () => void;
};

const LexiconSearchContext = createContext<LexiconSearchContextType | null>(
  null,
);

/**
 * The query param a camera hand-off comes back on.
 *
 * The capture screen owns recognition and hands back text; the lexicon owns
 * understanding. Rather than teach capture how to render a lexicon result,
 * it navigates home with the word it read and this reopens the sheet on it.
 * One result model, one save pipeline, and the camera stays a camera.
 */
const QUERY_PARAM = "lexicon";

/**
 * Reads the hand-off param, and nothing else.
 *
 * Its own component behind its own Suspense boundary because
 * `useSearchParams` opts every route that renders it out of static
 * rendering — and this provider wraps the whole protected app. Isolating the
 * hook here means one empty div is the dynamic part, rather than every
 * screen in the product.
 */
function LexiconHandoff({
  open,
  onQuery,
}: {
  open: boolean;
  onQuery: (query: string) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const incoming = searchParams.get(QUERY_PARAM);

  /*
   * Opening and cleaning the URL are two effects, in that order, and the
   * order is the whole point.
   *
   * They used to be one: hand the word over, then immediately rewrite the
   * URL. On a warm navigation that worked. On a cold load it did not — the
   * rewrite landed close enough to hydration to take the just-set state with
   * it, so the param vanished and no sheet ever opened. A camera hand-off
   * that silently does nothing is worse than one that is slow.
   *
   * Split, the failure cannot happen: nothing touches the URL until the sheet
   * is actually open, so a lost state update leaves the param in place and
   * this effect simply runs again. It is self-healing rather than
   * correctly-ordered, which is the only kind of fix worth having against a
   * race nobody can see.
   */
  useEffect(() => {
    if (!incoming || open) return;

    onQuery(incoming);
  }, [incoming, onQuery, open]);

  /*
   * `replace` rather than `push`, so the back button does not walk the reader
   * into reopening a search they just closed — and so a reload does not
   * reopen it either.
   */
  useEffect(() => {
    if (!incoming || !open) return;

    const next = new URLSearchParams(searchParams);
    next.delete(QUERY_PARAM);

    const queryString = next.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
      scroll: false,
    });
  }, [incoming, open, pathname, router, searchParams]);

  return null;
}

export function LexiconSearchProvider({ children }: { children: ReactNode }) {
  const { isCosmic } = useInterfaceMode();

  const [state, setState] = useState<{
    open: boolean;
    query: string;
    autoSubmit: boolean;
    camera: boolean;
    /** Changes on every open, so the sheet re-primes for a new query. */
    token: number;
  }>({ open: false, query: "", autoSubmit: false, camera: false, token: 0 });

  /*
   * Download the search chunk once the screen is actually quiet.
   *
   * This used to fire 900ms after mount, on the theory that the opening
   * animation gives most app starts a generous quiet window. It does not:
   * the opening is the busiest 2.8 seconds of the session — its own
   * per-frame timeline, a WebGL actor, and the whole app hydrating behind
   * it — so a chunk fetched at 900ms was parsed and compiled in the middle
   * of the one animation every reader sees every time they open the app.
   *
   * It waits for the opening to leave now, and takes its beat from there.
   * Nobody can reach Search before the home screen is on screen, so the
   * sheet is still warm before the first possible tap.
   *
   * A timer rather than requestIdleCallback because iOS Safari does not
   * expose it.
   */
  const launching = useSyncExternalStore(
    subscribeToLaunching,
    isLaunching,
    isLaunchingOnServer,
  );

  useEffect(() => {
    if (launching) return;

    const timer = window.setTimeout(
      () => void loadLexiconSearchSheet(),
      400,
    );

    return () => window.clearTimeout(timer);
  }, [launching]);

  const openSearch = useCallback((options?: OpenOptions) => {
    setState((current) => {
      const query = options?.query ?? "";
      const autoSubmit = options?.autoSubmit ?? false;
      const camera = options?.camera ?? false;

      /*
       * Idempotent, because the hand-off effect above may ask more than once
       * while it waits for the sheet to appear. Returning the same object
       * tells React there is nothing to do — without it, each retry would
       * bump the token and remount the sheet mid-lookup.
       */
      if (
        current.open &&
        current.query === query &&
        current.autoSubmit === autoSubmit &&
        current.camera === camera
      ) {
        return current;
      }

      return {
        open: true,
        query,
        autoSubmit,
        camera,
        token: current.token + 1,
      };
    });
  }, []);

  const closeSearch = useCallback(() => {
    setState((current) => ({ ...current, open: false }));
  }, []);

  /** A word arriving from the camera. */
  const handleHandoff = useCallback(
    (query: string) => openSearch({ query, autoSubmit: true }),
    [openSearch],
  );

  const value = useMemo<LexiconSearchContextType>(
    () => ({ open: state.open, openSearch, closeSearch }),
    [closeSearch, openSearch, state.open],
  );

  return (
    <LexiconSearchContext.Provider value={value}>
      {children}

      <Suspense fallback={null}>
        <LexiconHandoff open={state.open} onQuery={handleHandoff} />
      </Suspense>

      {state.open ? (
        <LexiconSearchSheet
          key={state.token}
          open
          onClose={closeSearch}
          initialQuery={state.query}
          autoSubmit={state.autoSubmit}
          startWithCamera={state.camera}
          tone={isCosmic ? "cosmic" : "warm"}
        />
      ) : null}
    </LexiconSearchContext.Provider>
  );
}

/** The sheet, where a provider holds it; null outside one (a test, a public page). */
export function useOptionalLexiconSearchSheet(): LexiconSearchContextType | null {
  return useContext(LexiconSearchContext);
}

export function useLexiconSearchSheet(): LexiconSearchContextType {
  const context = useContext(LexiconSearchContext);

  if (!context) {
    throw new Error(
      "useLexiconSearchSheet must be used inside LexiconSearchProvider.",
    );
  }

  return context;
}
