import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ListenMode from "@/components/listen/ListenMode";
import type { ListenItem } from "@/lib/listen/playlist";

/* =========================================================
   What to listen to is one choice of three

   It was two switches, both on, drawn like a choice: a reader who pressed
   "Words" to hear their words turned them off and heard only the news
   (2026-12-31). Pressing a kind now plays that kind.
   ========================================================= */

const { query } = vi.hoisted(() => ({ query: { current: "" } }));
const item = (kind: ListenItem["kind"], text: string): ListenItem => ({ id: `${kind}-${text}`, kind, parts: [{ text, lang: "en-US" }] }) as ListenItem;

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query.current), useRouter: () => ({ push: vi.fn(), back: vi.fn() }), usePathname: () => "/listen" }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@/hooks/useVocabulary", () => ({ default: () => ({ items: [], loading: false }) }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "en", supportLanguage: "zh-TW", pair: ["en", "zh-TW"] }) }));
vi.mock("@/lib/spokenWords", () => ({ playSpoken: vi.fn(), stopSpoken: vi.fn() }));
vi.mock("@/components/speech/Spoken", () => ({ SpokenText: ({ text }: { text: string }) => text }));
vi.mock("@/lib/listen/playlist", () => ({ MAX_NEWS: 6, wordItems: () => [item("word", "journey"), item("word", "lantern")], newsItems: () => [item("news", "Rain at last")] }));

const now = () => document.querySelector("[data-listen-now]")?.textContent;
const sources = () => within(screen.getByRole("group", { name: "What to listen to" }));

describe("What to listen to", () => {
  beforeEach(() => {
    query.current = "";
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ cards: [] }) })));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("plays the kind that is pressed, and everything to begin with", async () => {
    const user = userEvent.setup();
    render(<ListenMode />);

    await waitFor(() => expect(now()).toBe("journey"));
    expect(sources().getByRole("button", { name: "All (3)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 of 3")).toBeInTheDocument();

    await user.click(sources().getByRole("button", { name: "Words (2)" }));
    expect(now()).toBe("journey");
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    expect(sources().getAllByRole("button", { pressed: true })).toHaveLength(1);

    await user.click(sources().getByRole("button", { name: "News (1)" }));
    expect(now()).toBe("Rain at last");

    /* Pressed twice is still the news, not nothing. */
    await user.click(sources().getByRole("button", { name: "News (1)" }));
    expect(now()).toBe("Rain at last");
  });

  it("opens on the news from the news page", async () => {
    query.current = "from=news";
    render(<ListenMode />);
    await waitFor(() => expect(now()).toBe("Rain at last"));
    expect(sources().getByRole("button", { name: "News (1)" })).toHaveAttribute("aria-pressed", "true");
  });
});
