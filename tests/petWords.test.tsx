import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BroughtWord } from "@/lib/shop/petWordLevels";
import type { VocabularyItem } from "@/lib/types/app";

/* The words Yumi's little ones say, bring and keep (Chi, 2026-12-11):
   挑你自己較難的字 · 寵物帶新字來 · 忘記的字牠幫你收著 · 牠今天想學 ·
   牠的單字日記. */

const services = vi.hoisted(() => ({
  items: [] as unknown[],
  grade: vi.fn(),
  spoken: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
}));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "it", supportLanguage: "en" }) }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => ({ items: services.items, updateItem: services.update }) }));
vi.mock("@/lib/review/saveReviewResult", () => ({ saveReviewResult: services.grade }));
vi.mock("@/lib/spokenWords", async original => ({ ...(await original<typeof import("@/lib/spokenWords")>()), playSpoken: services.spoken, stopSpoken: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: "me" } } }) } }) }));
vi.mock("@/lib/vocabulary/createEntry", async original => ({ ...(await original<typeof import("@/lib/vocabulary/createEntry")>()), createVocabularyEntry: services.create }));

const DAY = 86_400_000;
const word = (id: string, over: Partial<VocabularyItem> = {}) => ({
  id, user_id: "me", word: `parola-${id}`, translation: `word-${id}`, language: "it", word_language: "it", translation_language: "en",
  next_review_at: new Date(Date.now() - DAY).toISOString(), created_at: new Date(0).toISOString(), ...over,
}) as unknown as VocabularyItem;
const brought = (term: string, level: BroughtWord["level"] = "B1"): BroughtWord => ({
  term, translation: `meaning of ${term}`, termLanguage: "it", translationLanguage: "en", partOfSpeech: "noun", category: "objects", level,
});

beforeEach(async () => {
  services.items = [];
  for (const spy of [services.grade, services.spoken, services.update, services.create]) spy.mockReset();
  const { petWordsForPreview, broughtForPreview } = await import("@/lib/shop/petWords");
  petWordsForPreview({});
  broughtForPreview(null);
});

describe("which of the reader's own words it says", () => {
  it("ranks them by the reader's own trouble with them, and their length", async () => {
    const { hardness } = await import("@/lib/shop/companionWords");
    const easy = word("e", { review_count: 6, correct_count: 6 });
    expect(hardness(word("x", { review_lapses: 3, review_count: 6, correct_count: 3 }), "casa")).toBeGreaterThan(hardness(easy, "casa"));
    expect(hardness(easy, "sovrapprezzo")).toBeGreaterThan(hardness(easy, "casa"));
    // A character carries more than a letter.
    expect(hardness(easy, "蝴蝶")).toBeGreaterThan(hardness(easy, "ab"));
  });

  it("passes over the easiest quarter as a baby, more with each form, three quarters at its last", async () => {
    const { wordToSay } = await import("@/lib/shop/companionWords");
    // Eight due words, w0 the easiest and w7 the hardest.
    const items = Array.from({ length: 8 }, (_, i) => word(`w${i}`, { review_lapses: i, review_count: 8, correct_count: 8 - i }));
    const all = (stage: 0 | 1 | 2 | 3 | 4, easier = false) => {
      const seen = new Set<string>();
      for (let r = 0; r < 1; r += 0.05) {
        const one = wordToSay(items, "it", "en", new Set(), Date.now(), () => r, { stage, easier });
        if (one) seen.add(one.item.id);
      }
      return [...seen].sort();
    };
    expect(all(0)).toEqual(["w2", "w3", "w4", "w5", "w6", "w7"]);
    expect(all(1)).toEqual(["w3", "w4", "w5", "w6", "w7"]);
    expect(all(2)).toEqual(["w4", "w5", "w6", "w7"]);
    expect(all(3)).toEqual(["w5", "w6", "w7"]);
    expect(all(4)).toEqual(["w6", "w7"]);
    // Only when nothing harder is waiting and it has nothing to bring.
    expect(all(4, true)).toEqual(["w0", "w1", "w2", "w3", "w4", "w5"]);
  });

  it("asks a word it kept for the reader first, due or not", async () => {
    const { wordToSay } = await import("@/lib/shop/companionWords");
    const items = [word("due"), word("kept", { next_review_at: new Date(Date.now() + DAY).toISOString() })];
    expect(wordToSay(items, "it", "en", new Set(), Date.now(), () => 0, { held: ["kept"] })?.item.id).toBe("kept");
    expect(wordToSay(items, "it", "en", new Set(["kept"]), Date.now(), () => 0, { held: ["kept"] })?.item.id).toBe("due");
  });
});

describe("what it keeps", () => {
  it("asks a missed word again only once a while has gone by, until it comes back", async () => {
    const { HOLD_MS, heldToAsk, holdWord, letGo } = await import("@/lib/shop/petWords");
    const now = Date.now();
    holdWord("pal-fox", "a", now);
    expect(heldToAsk("pal-fox", now + 60_000)).toEqual([]);
    expect(heldToAsk("pal-fox", now + HOLD_MS)).toEqual(["a"]);
    expect(heldToAsk("pal-owl", now + HOLD_MS)).toEqual([]);
    letGo("pal-fox", "a");
    expect(heldToAsk("pal-fox", now + HOLD_MS)).toEqual([]);
  });

  it("wishes for one word a day", async () => {
    const { makeWish, wishCameTrue, wishFor } = await import("@/lib/shop/petWords");
    const now = Date.now();
    makeWish("pal-fox", brought("farfalla"), now);
    expect(wishFor("pal-fox", now)?.word.term).toBe("farfalla");
    wishCameTrue("pal-fox");
    expect(wishFor("pal-fox", now)?.kept).toBe(true);
    expect(wishFor("pal-fox", now + DAY)).toBeNull();
  });
});

describe("on its close-up", () => {
  async function closeUp() {
    const { useRef, useState } = await import("react");
    const { default: CompanionWord } = await import("@/components/family/CompanionWord");
    const { DiaryKey, PetHandbook } = await import("@/components/family/PetWords");
    type Handle = import("@/components/family/CompanionWord").CompanionWordHandle;
    const glad = vi.fn(), kept = vi.fn();
    // The close-up's own wiring (PieceCloseUp): the word card, its diary key, its book.
    function Harness() {
      const ref = useRef<Handle>(null);
      const [book, setBook] = useState(false);
      return (
        <>
          <CompanionWord ref={ref} pet="pal-fox" stage={0} name="the fox" growth="32 more words and it grows" onGlad={glad} onKind={vi.fn()} onKept={kept} />
          <DiaryKey pet="pal-fox" open={book} onOpen={() => setBook(true)} />
          {book && <PetHandbook pet="pal-fox" name="the fox" onClose={() => setBook(false)} onAsk={line => ref.current?.ask(line) ?? false} />}
        </>
      );
    }
    render(<Harness />);
    await waitFor(() => undefined);
    return { glad, kept };
  }

  it("brings a new word of its size every third word, kept with one key, and says how far it is from growing", async () => {
    const { broughtForPreview } = await import("@/lib/shop/petWords");
    broughtForPreview([brought("farfalla")]);
    services.items = [word("a"), word("b")];
    services.grade.mockResolvedValue({ status: "learning" });
    services.create.mockResolvedValue({ item: word("farfalla") });
    const { glad, kept } = await closeUp();

    fireEvent.click(screen.getByRole("button", { name: /Hear a word/ }));
    fireEvent.click(screen.getByRole("button", { name: "Show the meaning" }));
    fireEvent.click(screen.getByRole("button", { name: "I remember" }));
    fireEvent.click(await screen.findByRole("button", { name: "Hear another" }));
    fireEvent.click(screen.getByRole("button", { name: "Show the meaning" }));
    fireEvent.click(screen.getByRole("button", { name: "Not yet" }));
    fireEvent.click(await screen.findByRole("button", { name: "Hear another" }));

    // The third: one it brought, its level in plain words and its code beside them.
    expect(services.spoken).toHaveBeenLastCalledWith(expect.objectContaining({ text: "farfalla" }));
    expect(screen.getByText("New word · A challenge")).toBeInTheDocument();
    expect(screen.getByText("B1")).toBeInTheDocument();
    expect(screen.queryByText("meaning of farfalla")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show the meaning" }));
    expect(screen.getByText("meaning of farfalla")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    await waitFor(() => expect(services.create).toHaveBeenCalledWith(expect.objectContaining({
      userId: "me", term: "farfalla", translation: "meaning of farfalla", status: "new",
      language: { pair: ["it", "en"], stated: { term: "it", translation: "en" } },
    })));
    expect(await screen.findByText(/in your library now/)).toBeInTheDocument();
    expect(screen.getByText("32 more words and it grows")).toBeInTheDocument();
    expect(kept).toHaveBeenCalledOnce();
    expect(glad).toHaveBeenCalledTimes(2);
  });

  it("keeps a handbook: a page a day, stamped and signed, where a word is heard or asked again", async () => {
    const { writeDiary, holdWord } = await import("@/lib/shop/petWords");
    services.items = [word("a"), word("b")];
    const now = Date.now();
    writeDiary("pal-fox", { kind: "remembered", text: "parola-a", meaning: "word-a", lang: "it", meaningLang: "en" }, now - 2 * DAY);
    writeDiary("pal-fox", { kind: "remembered", text: "parola-a", meaning: "word-a", lang: "it", meaningLang: "en" }, now - 2000);
    writeDiary("pal-fox", { kind: "forgot", text: "parola-b", meaning: "word-b", lang: "it", meaningLang: "en" }, now - 1000);
    writeDiary("pal-fox", { kind: "kept", text: "farfalla", meaning: "meaning of farfalla", lang: "it", meaningLang: "en", level: "B1" }, now);
    holdWord("pal-fox", "b", now - 1000);
    await closeUp();

    fireEvent.click(screen.getByRole("button", { name: /Its word diary/ }));
    const book = screen.getByRole("dialog", { name: "Its word diary" });
    // Today's page first: the newest at the top, each with its mark.
    const marks = [...book.querySelectorAll("li")].map(li => li.querySelector("button > span:last-child")?.firstChild?.textContent);
    expect(marks).toEqual(["Kept", "Kept for you", "Remembered"]);
    expect(screen.getByText("A challenge")).toBeInTheDocument();
    expect(screen.getByText("The fox is keeping 1 word for you")).toBeInTheDocument();
    // What it says about the day, signed, and never a sad word.
    expect(screen.getByText("You remembered 1 word!")).toBeInTheDocument();
    expect(screen.getByText("Kept 1 new word together.")).toBeInTheDocument();
    expect(screen.getByText("Keeping 1 word for you, to try again together.")).toBeInTheDocument();
    expect(screen.getByText("— the fox")).toBeInTheDocument();
    expect(book.querySelector('[data-kind="remembered"] svg[fill="currentColor"]')).not.toBeNull();
    expect(book.querySelector('[data-kind="forgot"] svg[fill="none"]')).not.toBeNull();

    // The day before is the page before.
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(screen.queryByText("farfalla")).toBeNull();
    fireEvent.keyDown(book, { key: "ArrowRight" });
    expect(screen.getByText("2 / 2")).toBeInTheDocument();

    // A word tapped: heard again, or asked again on the card, which closes the book.
    fireEvent.click(screen.getAllByText("parola-a")[0].closest("button")!);
    expect(screen.getByRole("button", { name: "Hear it again" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ask me again" }));
    expect(services.spoken).toHaveBeenLastCalledWith(expect.objectContaining({ text: "parola-a" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Show the meaning" })).toBeInTheDocument();
  });

  it("closes its book with Escape before anything behind it", async () => {
    await closeUp();
    fireEvent.click(screen.getByRole("button", { name: /Its word diary/ }));
    expect(screen.getByText(/Nothing written yet/)).toBeInTheDocument();
    const seen: boolean[] = [];
    const listen = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
    document.addEventListener("keydown", listen);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    document.removeEventListener("keydown", listen);
    expect(seen).toEqual([true]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says its words in its own voice, its call only before a word said anew, and hands over one not remembered", async () => {
    const { default: CompanionWord } = await import("@/components/family/CompanionWord");
    const { petVoice } = await import("@/lib/shop/petVoices");
    services.items = [word("a")];
    services.grade.mockResolvedValue({ status: "learning" });
    const attend = vi.fn(), kind = vi.fn();
    const { container } = render(<CompanionWord pet="pal-fox" name="the fox" onGlad={vi.fn()} onKind={kind} onAttend={attend} />);
    fireEvent.click(screen.getByRole("button", { name: /Hear a word/ }));
    const said = services.spoken.mock.lastCall![0];
    expect(said).toMatchObject({ text: "parola-a", tone: { pitch: petVoice("pal-fox")!.pitch, volume: petVoice("pal-fox")!.volume } });
    expect(said.prelude).toBeTypeOf("function");
    expect(attend).toHaveBeenLastCalledWith(true);

    // Heard again from its key: the same voice, no call.
    fireEvent.click(container.querySelector("[data-speak-key]")!);
    const again = services.spoken.mock.lastCall![0];
    expect(again).toMatchObject({ text: "parola-a", tone: said.tone });
    expect(again.prelude).toBeUndefined();

    fireEvent.click(screen.getByRole("button", { name: "Show the meaning" }));
    fireEvent.click(screen.getByRole("button", { name: "Not yet" }));
    await waitFor(() => expect(kind).toHaveBeenCalledWith(expect.objectContaining({ text: "parola-a", lang: "it" })));
    expect(kind.mock.lastCall![0].from).toBeDefined();
    await waitFor(() => expect(attend).toHaveBeenLastCalledWith(false));
  });

  it("asks the word it kept first, the next time", async () => {
    const { default: CompanionWord } = await import("@/components/family/CompanionWord");
    const { HOLD_MS, holdWord } = await import("@/lib/shop/petWords");
    services.items = [word("a"), word("b"), word("c")];
    holdWord("pal-fox", "c", Date.now() - HOLD_MS);
    render(<CompanionWord pet="pal-fox" name="the fox" onGlad={vi.fn()} onKind={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Hear a word/ }));
    expect(services.spoken).toHaveBeenLastCalledWith(expect.objectContaining({ text: "parola-c" }));
    expect(screen.getByText("Kept for you")).toBeInTheDocument();
  });

  it("wishes for a word of its size today in one row, opened to learn it with the reader", async () => {
    const { PetWish } = await import("@/components/family/PetWords");
    const { broughtForPreview } = await import("@/lib/shop/petWords");
    services.items = [word("a", { word: "farfalla" })];
    // The first is already in the library: it wishes for the next.
    broughtForPreview([brought("farfalla"), brought("arcobaleno", "A2")]);
    services.create.mockResolvedValue({ item: word("arcobaleno") });
    const glad = vi.fn(), kept = vi.fn();
    render(<PetWish pet="pal-fox" stage={0} name="the fox" growth="32 more words and it grows" onGlad={glad} onKept={kept} />);
    const row = await screen.findByRole("button", { name: /It wants to learn today/ });
    expect(row).toHaveTextContent("arcobaleno");
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("meaning of arcobaleno")).toBeNull();
    fireEvent.click(row);
    expect(screen.getByText("meaning of arcobaleno")).toBeInTheDocument();
    expect(screen.getByText("A little challenge")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Learn it together" }));
    await waitFor(() => expect(services.create).toHaveBeenCalledWith(expect.objectContaining({ term: "arcobaleno" })));
    expect(await screen.findByText(/Today’s wish came true. The fox is beaming!/)).toBeInTheDocument();
    expect(screen.getByText("32 more words and it grows")).toBeInTheDocument();
    expect(glad).toHaveBeenCalledOnce();
    expect(kept).toHaveBeenCalledOnce();
  });
});
