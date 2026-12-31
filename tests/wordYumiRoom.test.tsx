import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { VocabularyItem } from "@/lib/types/app";
import type { SceneEvents } from "@/lib/yumi3d/wordSculpture";

/* =========================================================
   Word Yumi's room, used (2026-12-31)

   Every test here is something that went wrong in a reader's hands and that
   no other check could see: an answer given by a second tap, a quiz closed
   half way that Home asked again, a room gone dark, the 3D said to be
   impossible for good. The stage is a stand-in that writes down what it is
   told; where she cannot be drawn at all, the list is the view.
   ========================================================= */

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  stage: { events: null as unknown, made: 0, draws: true },
  scene: {} as Record<string, ReturnType<typeof vi.fn>>,
}));
/** The library, as the app keeps it: an answer goes into it and is seen by every page. */
const library = vi.hoisted(() => {
  type Row = { id: string; next_review_at?: string | null };
  const watching = new Set<() => void>();
  const store = {
    now: {
      items: [] as Row[],
      loading: false,
      updateItem: (item: Row) => {
        store.kept.push(item.id);
        store.set({ items: store.now.items.map((one) => (one.id === item.id ? item : one)) });
      },
      refresh: async () => undefined,
    },
    kept: [] as string[],
    set: (next: { items?: Row[]; loading?: boolean }) => {
      store.now = { ...store.now, ...next };
      watching.forEach((look) => look());
    },
    watch: (look: () => void) => {
      watching.add(look);
      return () => void watching.delete(look);
    },
  };
  return store;
});
vi.mock("next/link", () => ({
  default: ({ children, href, onClick }: { children: ReactNode; href: string; onClick?: () => void }) => <a href={href} onClick={onClick}>{children}</a>,
}));
vi.mock("@/components/voice/VoiceSea", () => ({ default: () => null }));
vi.mock("@/contexts/VocabularyContext", async () => {
  const { useSyncExternalStore } = await import("react");
  const useVocabulary = () => useSyncExternalStore(library.watch, () => library.now);
  return { useOptionalVocabulary: useVocabulary, useVocabulary };
});
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "en", supportLanguage: "zh-TW" }) }));
vi.mock("@/hooks/useCosmicMode", () => ({ default: () => true }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => null }));
vi.mock("@/lib/speech", async (original) => ({ ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn(), stopSpeech: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: "reader" } } } }) },
    rpc: mocks.rpc,
    from: () => {
      const rows = { select: () => rows, eq: () => rows, order: () => rows, range: async () => ({ data: [], error: null }), then: (done: (answer: unknown) => void) => done({ data: [], error: null }) };
      return rows;
    },
  }),
}));
vi.mock("@/lib/yumi3d/wordSculpture", async (original) => ({
  ...(await original<typeof import("@/lib/yumi3d/wordSculpture")>()),
  createWordSculptureScene: (_canvas: HTMLCanvasElement, events: SceneEvents) => {
    mocks.stage.made += 1;
    mocks.stage.events = events;
    return mocks.stage.draws ? mocks.scene : null;
  },
}));

import WordYumiOverlay from "@/components/vocabulary/WordYumiOverlay";
import english from "@/lib/i18n/en";
import { STORES, clearStore } from "@/lib/offline/db";
import { nextReview } from "@/lib/review/schedule";
import { resetFirstAnswersForTests } from "@/lib/review/today";

const copy = english.wordYumi;
const DAY = 86_400_000;
const WORDS = ["harbor", "lantern", "ladder", "island", "orchard", "whisper"];
const GLOSSES = ["港口", "燈籠", "梯子", "島", "果園", "低語"];
/** Six words: two met and due (the ladder waiting longest), two new, one remembered well and one new kept long ago. */
const sixWords = () => WORDS.map((text, n) => {
  const [every, ago] = [[6, 7], [0, 0], [6, 30], [0, 0], [24, 1], [0, 0]][n];
  const met = every > 0;
  return {
    id: text, user_id: "reader", word: text, translation: GLOSSES[n], word_language: "en", translation_language: "zh-TW", texts: { en: text, "zh-TW": GLOSSES[n] },
    examples: { en: `The ${text} is far.` }, category: "objects", status: met ? "learning" : "new", created_at: new Date(Date.now() - (n + 1) * DAY).toISOString(),
    review_ease: 2.5, review_repetitions: met ? 2 : 0, review_interval: every, review_count: met ? 2 : 0, correct_count: met ? 2 : 0, review_lapses: 0, last_review_grade: met ? "good" : null,
    last_reviewed_at: met ? new Date(Date.now() - ago * DAY).toISOString() : null, next_review_at: new Date(Date.now() + (met ? every - ago : -(n + 1)) * DAY).toISOString(),
  } as unknown as VocabularyItem;
});

const onClose = vi.fn();
const App = ({ open = true }: { open?: boolean }) => <><button type="button">behind</button>{open ? <WordYumiOverlay onClose={onClose} /> : null}</>;
const row = (id: string) => library.now.items.find((item) => item.id === id) as VocabularyItem;

let narrow = false;
beforeEach(async () => {
  vi.clearAllMocks();
  // jsdom scrolls nothing.
  Element.prototype.scrollTo = () => {};
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetFirstAnswersForTests();
  await clearStore(STORES.outbox);
  library.kept.length = 0;
  library.set({ items: sixWords(), loading: false });
  Object.assign(mocks.stage, { made: 0, draws: true });
  for (const call of ["setLights", "setMatch", "setSelected", "setPending", "settle", "arrive", "scan", "wave", "lookAt", "setVoice", "tilt", "setInset", "setExtras", "setGrowth", "setLassoed", "setTileStatus", "rotateBy", "panBy", "zoomBy", "setView", "resize", "dispose"]) mocks.scene[call] = vi.fn();
  mocks.scene.setTiles = vi.fn(() => true);
  mocks.scene.view = vi.fn(() => ({ yaw: 0, pitch: 0, zoom: 1 }));
  mocks.scene.near = vi.fn(() => false);
  mocks.scene.pick = vi.fn(() => null);
  mocks.scene.project = vi.fn(() => ({ x: 0, y: 0 }));
  mocks.scene.projectAll = vi.fn(() => []);
  mocks.rpc.mockImplementation(async (name: string, given: { p_item_id: string; p_grade: "good" }) => {
    if (name !== "save_review_answer") return { data: null, error: null, status: 200 };
    return { data: { ...nextReview(row(given.p_item_id), given.p_grade), energy: 3 }, error: null, status: 200 };
  });
  narrow = false;
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query.includes("max-width: 1023px") ? narrow : false, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }));
});
afterEach(() => { vi.restoreAllMocks(); });

const quizKey = () => screen.findByRole("button", { name: /^Quick quiz/ });
const reveal = () => screen.getByRole("button", { name: copy.quiz.reveal });
const grade = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });
const asked = () => document.querySelector("[data-quiz-word]")?.textContent ?? null;
/** The words of the list. A word on its way in has its scramble beside it (decodeElements), so only its own text is read. */
const list = () => within(screen.getByRole("list", { name: copy.listLabel })).queryAllByRole("button").map((key) => key.querySelector("[lang]")!.firstChild!.textContent);
const filterKey = (name: RegExp) => within(screen.getByRole("group", { name: copy.filterLabel })).getByRole("button", { name });
/** A finger on it, at that time (performance.now()). */
const tap = (on: Element, at: number) => {
  const down = new Event("pointerdown", { bubbles: true });
  Object.defineProperty(down, "timeStamp", { value: at });
  fireEvent(on, down);
  fireEvent.click(on);
};
async function answer(name: string, next: string | null) {
  fireEvent.click(reveal());
  tap(grade(name), performance.now() + 5_000);
  await waitFor(() => expect(asked()).toBe(next), { timeout: 3_000 });
}

describe("the quick quiz", () => {
  it("asks today's cards, those met before first, the longest waiting first", async () => {
    render(<App />);
    expect(await quizKey()).toHaveTextContent("5");
    expect(filterKey(/^To review/)).toHaveTextContent("5");
    fireEvent.click(await quizKey());
    // Not "lantern", the newest kept: that one is asked after the two waiting to come back.
    expect(asked()).toBe("ladder");
    await answer("Good", "harbor");
    await answer("Good", "lantern");
  });

  it("takes a second tap on the answer key for no answer", async () => {
    render(<App />);
    fireEvent.click(await quizKey());
    const at = reveal();
    fireEvent.click(at);
    const shown = performance.now();
    tap(grade("Again"), shown + 120);
    expect(document.querySelector("[data-picked]")).toBeNull();
    tap(grade("Good"), shown + 900);
    expect(document.querySelector("[data-picked]")).toHaveAttribute("data-grade", "good");
    await waitFor(() => expect(asked()).toBe("harbor"));
    expect(mocks.rpc.mock.calls.filter(([name]) => name === "save_review_answer").map(([, given]) => given.p_grade)).toEqual(["good"]);
  });

  it("keeps each answer as it is given: a room closed half way asks nothing again", async () => {
    const { rerender } = render(<App />);
    fireEvent.click(await quizKey());
    await answer("Good", "harbor");
    expect(library.kept).toEqual(["ladder"]);
    rerender(<App open={false} />);
    // What Home counts: the same rows.
    expect(Date.parse(row("ladder").next_review_at!)).toBeGreaterThan(Date.now());
    rerender(<App />);
    expect(await quizKey()).toHaveTextContent("4");
  });

  it("lights the word up at the tap, and puts it back where the answer could not be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<App />);
    await waitFor(() => expect(mocks.scene.setTiles).toHaveBeenCalled());
    const lights = () => mocks.scene.setLights.mock.lastCall![0] as number[];
    const tiles = (mocks.scene.setTiles.mock.lastCall![0] as { tiles: { id: string }[] }).tiles;
    const at = tiles.findIndex((tile) => tile.id === "lantern");
    fireEvent.click(await quizKey());
    await answer("Good", "harbor");
    await answer("Good", "lantern");
    const dim = lights()[at];

    let refuse = (error: unknown) => { void error; };
    mocks.rpc.mockImplementationOnce(() => new Promise((resolve) => { refuse = (error) => resolve({ data: null, error, status: 400 }); }));
    fireEvent.click(reveal());
    tap(grade("Good"), performance.now() + 5_000);
    // Before the database has said anything.
    await waitFor(() => expect(lights()[at]).toBeCloseTo(1));
    expect(mocks.scene.setTileStatus).toHaveBeenLastCalledWith(at, 1, 0);
    await act(async () => refuse({ code: "P0001", message: "no" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.quiz.saveError);
    expect(asked()).toBe("lantern");
    expect(lights()[at]).toBeCloseTo(dim);
    expect(mocks.scene.setTileStatus).toHaveBeenLastCalledWith(at, 0, 1);
    // An answer changes a word, not its place: she was laid once.
    expect(mocks.scene.setTiles).toHaveBeenCalledTimes(1);
  });

  it("lets go of the filter once nothing is left in it", async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /^To review/ }));
    expect(list()).toHaveLength(5);
    fireEvent.click(await quizKey());
    // The list would tell the answers.
    expect(screen.queryByRole("list", { name: copy.listLabel })).toBeNull();
    for (const next of ["harbor", "lantern", "island", "whisper", null]) await answer("Easy", next);
    fireEvent.click(screen.getByRole("button", { name: copy.quiz.finish }));
    expect(filterKey(/^All/)).toHaveAttribute("aria-pressed", "true");
    expect(list()).toHaveLength(6);
  }, 15_000);
});

describe("one step back at a time", () => {
  const esc = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

  it("closes what is open in the room, and the room only when nothing is", async () => {
    render(<App />);
    fireEvent.click(await quizKey());
    esc();
    expect(asked()).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "lan" } });
    await waitFor(() => expect(screen.getByRole("region", { name: "lantern" })).toBeInTheDocument());
    esc();
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("region", { name: "lantern" })).toBeInTheDocument();
    esc();
    expect(screen.queryByRole("region", { name: "lantern" })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    esc();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("leaves the page behind it out of reach, and gives it back", async () => {
    const { rerender } = render(<App open={false} />);
    const behind = screen.getByRole("button", { name: "behind" });
    behind.focus();
    rerender(<App />);
    await quizKey();
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    expect(behind.closest("[inert]")).not.toBeNull();
    rerender(<App open={false} />);
    expect(behind.closest("[inert]")).toBeNull();
    expect(behind).toHaveFocus();
  });
});

describe("the search", () => {
  it("flies to the best of what is found, and says when there is nothing", async () => {
    render(<App />);
    await quizKey();
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "la" } });
    await waitFor(() => expect(screen.getByRole("region", { name: "lantern" })).toBeInTheDocument());
    expect(list()).toEqual(["lantern", "ladder", "island"]);
    fireEvent.change(field, { target: { value: "zz" } });
    await waitFor(() => expect(screen.queryByRole("region")).toBeNull());
    expect(screen.getByText("“zz” isn't among your words")).toBeInTheDocument();
  });

  it("shows what a phone's fingers find as keys, and the word's sheet once they are done", async () => {
    narrow = true;
    render(<App />);
    await quizKey();
    const field = screen.getByRole("searchbox");
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "la" } });
    const found = await screen.findByRole("group", { name: copy.matches });
    await waitFor(() => expect(within(found).getByRole("button", { name: /^lantern/ })).toHaveAttribute("aria-pressed", "true"));
    // Not over the field it is typed into.
    expect(screen.queryByRole("region")).toBeNull();
    fireEvent.click(within(found).getByRole("button", { name: /^ladder/ }));
    expect(field).not.toHaveFocus();
    expect(screen.getByRole("region", { name: "ladder" })).toBeInTheDocument();
  });
});

describe("the stage", () => {
  it("lays her once, when the words are in", async () => {
    library.set({ items: [], loading: true });
    render(<App />);
    await waitFor(() => expect(mocks.stage.made).toBe(1));
    expect(mocks.scene.setTiles).not.toHaveBeenCalled();
    expect(screen.queryByText(copy.empty)).toBeNull();
    act(() => library.set({ items: sixWords(), loading: false }));
    await waitFor(() => expect(mocks.scene.setTiles).toHaveBeenCalledTimes(1));
    const { tiles, blanks } = mocks.scene.setTiles.mock.lastCall![0] as { tiles: unknown[]; blanks: unknown[] };
    // Whole from the first word on.
    expect([tiles.length, blanks.length]).toEqual([6, 94]);
    expect(screen.getByText("6 of 100 tiles lit")).toBeInTheDocument();
    await act(async () => { await new Promise((done) => setTimeout(done, 400)); });
    expect(mocks.scene.setTiles).toHaveBeenCalledTimes(1);
    expect(mocks.scene.arrive).toHaveBeenCalledTimes(1);
  });

  it("brings in only what is on the screen: the list under a phone's edge, and a group past its side, are there already", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const [left, top] = this.closest("li") ? [16, window.innerHeight + 22] : /^Things/.test(this.closest("button")?.textContent ?? "") ? [window.innerWidth, 40] : [16, 40];
      return { left, top, right: left + 60, bottom: top + 20, width: 60, height: 20, x: left, y: top, toJSON: () => ({}) };
    });
    render(<App />);
    await waitFor(() => expect(mocks.scene.arrive).toHaveBeenCalled());
    const pieces = Array.from(document.querySelectorAll<HTMLElement>("[data-condense]"));
    const still = pieces.filter((piece) => piece.style.animation.includes("none"));
    const rows = pieces.filter((piece) => piece.tagName === "LI");
    expect(rows).toHaveLength(6);
    expect(still).toEqual(expect.arrayContaining(rows));
    expect(still).toContain(filterKey(/^Things/));
    expect(still).toHaveLength(7);
    // The rest comes in on the wind, its words scrambled until its turn; none of the others is.
    const scrambled = Array.from(document.querySelectorAll("[data-decoding]"));
    expect(scrambled.length).toBeGreaterThan(0);
    expect(scrambled.some((element) => still.some((piece) => piece.contains(element)))).toBe(false);
    expect(filterKey(/^To review/).querySelector("[data-decoding]")).not.toBeNull();
  });

  it("has every row a tall screen shows come with the wind, none standing there before it", async () => {
    library.set({ items: Array.from({ length: 40 }, (_, n) => ({ ...sixWords()[n % 6], id: `word-${n}` })) });
    render(<App />);
    await waitFor(() => expect(mocks.scene.arrive).toHaveBeenCalled());
    const rows = within(screen.getByRole("list", { name: copy.listLabel })).getAllByRole("listitem");
    expect(rows).toHaveLength(40);
    // A screen 1,440 high shows twenty-six.
    const shown = rows.slice(0, 26);
    expect(shown.every((item) => item.hasAttribute("data-condense") && item.querySelectorAll("[data-decoding]").length === 2)).toBe(true);
    const turns = shown.map((item) => Number(item.style.getPropertyValue("--i")));
    expect(turns.every((turn, at) => at === 0 || turn > turns[at - 1])).toBe(true);
    expect(turns[25] - turns[0]).toBeLessThan(17);
  });

  it("has everything there at once when the reader begins before the wind is over", async () => {
    render(<App />);
    await waitFor(() => expect(mocks.scene.arrive).toHaveBeenCalledWith("cyclone"));
    const room = document.querySelector<HTMLElement>("[data-arrival]")!;
    expect(room.dataset.arrival).toBe("cyclone");
    const scrambled = () => document.querySelectorAll("[data-condense] [data-decoding]").length;
    expect(scrambled()).toBeGreaterThan(0);
    fireEvent.click(filterKey(/^To review/));
    expect(room.dataset.arrival).toBe("done");
    expect(scrambled()).toBe(0);
    expect(list()).toHaveLength(5);
  });

  it("comes back when the system gives the picture back, looked at from where she was", async () => {
    render(<App />);
    await waitFor(() => expect(mocks.stage.made).toBe(1));
    mocks.scene.view.mockReturnValue({ yaw: 0.4, pitch: 0.1, zoom: 2 });
    act(() => (mocks.stage.events as SceneEvents).onContextLost?.());
    expect(screen.getByText(copy.lost)).toBeInTheDocument();
    // What needs no picture is still there.
    expect(await quizKey()).toBeEnabled();
    expect(screen.queryByRole("button", { name: copy.growth.open })).toBeNull();
    act(() => { document.querySelector("canvas")!.dispatchEvent(new Event("webglcontextrestored")); });
    await waitFor(() => expect(mocks.stage.made).toBe(2));
    expect(screen.queryByText(copy.lost)).toBeNull();
    expect(mocks.scene.setView).toHaveBeenLastCalledWith({ yaw: 0.4, pitch: 0.1, zoom: 2 }, true);
    expect(screen.getByRole("button", { name: copy.growth.open })).toBeInTheDocument();
  });

  it("where she cannot be drawn, the list is the view, and there is a key to try again", async () => {
    mocks.stage.draws = false;
    render(<App />);
    expect(await screen.findByText(copy.fallback)).toBeInTheDocument();
    expect(list()).toHaveLength(6);
    fireEvent.click(await quizKey());
    await answer("Good", "harbor");
    fireEvent.click(screen.getByRole("button", { name: copy.quiz.stop }));
    mocks.stage.draws = true;
    fireEvent.click(screen.getByRole("button", { name: copy.retry }));
    await waitFor(() => expect(mocks.scene.setTiles).toHaveBeenCalled());
    expect(screen.queryByText(copy.fallback)).toBeNull();
  });
});
