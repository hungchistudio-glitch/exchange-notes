import "@testing-library/jest-dom/vitest";

/*
 * jsdom has no IndexedDB, and the offline layer is built on it. This is a
 * real implementation rather than a stub — the tests below assert on what
 * actually survives a transaction, which is the whole point of testing a
 * store that has to keep a reader's words through a closed app.
 */
import "fake-indexeddb/auto";

/*
 * The five dictionaries, in the cache before anything renders.
 *
 * The app fetches only the language it needs (lib/i18n/index.ts), and
 * In the app the root Server Component supplies the active dictionary; a
 * component test has no root layout, so the shared cache is primed here.
 *
 * Priming is the honest fix rather than mocking the module: these are the
 * real dictionaries, so tests that assert on real strings keep asserting on
 * real strings.
 */
import { primeTranslations } from "@/lib/i18n";
import english from "@/lib/i18n/en";
import spanish from "@/lib/i18n/es";
import french from "@/lib/i18n/fr";
import italian from "@/lib/i18n/it";
import japanese from "@/lib/i18n/ja";
import korean from "@/lib/i18n/ko";
import traditionalChinese from "@/lib/i18n/zh-TW";

primeTranslations("english", english);
primeTranslations("traditional-chinese", traditionalChinese);
primeTranslations("spanish", spanish);
primeTranslations("french", french);
primeTranslations("italian", italian);
primeTranslations("japanese", japanese);
primeTranslations("korean", korean);

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

/*
 * jsdom lays nothing out, so it has no elementFromPoint: nothing is under any
 * point. The shop's cards ask a moment after the page opens (LiveCards), which
 * a slow machine reaches while a test is still running, and the throw was
 * reported against whichever test that was.
 */
if (typeof document !== "undefined") document.elementFromPoint ??= () => null;

/*
 * jsdom draws no 3D, so it has not the class a home asks for before it sends
 * for Yumi's scene (makeHomeYumi, lib/yumi3d/prepareWhenIdle.ts). The tests
 * that put a scene of their own there are of a phone that has it.
 */
if (typeof window !== "undefined" && !("WebGL2RenderingContext" in window)) Object.assign(window, { WebGL2RenderingContext: class {} });

/*
 * jsdom implements no audio and no speech, and every screen in the
 * Pronunciation Lab touches both. These are stubs rather than fakes: they
 * exist so a render does not throw, and no test asserts anything about what
 * they did — a test that passed because a stub returned a plausible score
 * would be exactly the dishonesty the analyzer is built to avoid.
 */

class SilentAudio {
  currentTime = 0;
  playbackRate = 1;
  play() {
    return Promise.resolve();
  }
  pause() {}
  addEventListener() {}
  removeEventListener() {}
}

vi.stubGlobal("Audio", SilentAudio);

vi.stubGlobal("speechSynthesis", {
  speak: () => {},
  cancel: () => {},
  getVoices: () => [],
  addEventListener: () => {},
  removeEventListener: () => {},
  speaking: false,
  pending: false,
});

vi.stubGlobal(
  "SpeechSynthesisUtterance",
  class {
    lang = "";
    rate = 1;
    pitch = 1;
    voice: unknown = null;
    constructor(public text: string) {}
  },
);

/*
 * jsdom has no ResizeObserver, and components that measure themselves rather
 * than assume a size depend on one. A stub that never fires is honest here:
 * a test asserting on a measured layout should set the measurement itself
 * rather than wait for a fake observer to invent one.
 */
if (!("ResizeObserver" in window)) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

afterEach(cleanup);
