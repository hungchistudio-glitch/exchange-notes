import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { LanguageCode } from "@/lib/languages";
import type { LexiconResult, LexiconStatus } from "@/lib/lexicon/types";
import { draftVocabularyItem } from "@/lib/offline/vocabulary";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   Two layers, never merged

   "You saved this in March" and "here is what it means" are different kinds
   of answer, and only the first one is about the reader. Merging them into a
   single ranked list loses the only piece of information they could not have
   got anywhere else — so the view draws them as two labelled sections and
   this asserts it stays that way.
   ========================================================= */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({
  default: () => "english",
}));

vi.mock("@/contexts/LearningLanguageContext", () => ({
  useLearningLanguageContext: () => ({
    learningLanguage: "fr",
    nativeLanguage: "en",
  }),
}));

/*
 * usePhonetics returns a lookup function, and the real one reaches the
 * network for IPA. Stubbed to "nothing known yet", which is a state the
 * component already renders every time a word is first seen.
 */
vi.mock("@/hooks/usePhonetics", () => ({
  default: () => () => undefined,
}));

const { default: LexiconResults } = await import(
  "@/components/lexicon/LexiconResults"
);

function saved(
  id: string,
  word: string,
  translation: string,
  language: LanguageCode,
): VocabularyItem {
  return draftVocabularyItem({
    id,
    user_id: "u",
    word,
    translation,
    word_language: language,
    translation_language: language === "en" ? "zh-TW" : "en",
    texts: { [language]: word },
    created_at: "2026-08-23T00:00:00Z",
  } as never);
}

function result(overrides: Partial<LexiconResult> = {}): LexiconResult {
  return {
    query: "tondre",
    kind: "word",
    languages: {
      sourceLanguage: "fr",
      queryLanguage: "fr",
      glossLanguage: "en",
      confidence: 0.9,
      ambiguous: false,
      candidates: ["fr"],
      chosen: false,
    },
    saved: [],
    entry: {
      term: "tondre",
      translation: "to mow",
      partOfSpeech: "verb",
      termExample: "Il faut tondre la pelouse.",
      translationExample: "The lawn needs mowing.",
      confidence: "high",
      category: "actions",
      termLanguage: "fr",
      translationLanguage: "en",
    },
    degraded: false,
    offline: false,
    ...overrides,
  };
}

function harness({
  status = "ready" as LexiconStatus,
  value = result(),
  savedMatches = [] as VocabularyItem[],
  saveState = "idle" as
    | "idle"
    | "saving"
    | "saved"
    | "duplicate"
    | "error",
  duplicate = null as VocabularyItem | null,
}) {
  const search = {
    query: value.query,
    setQuery: vi.fn(),
    status,
    result: { ...value, saved: savedMatches },
    preview: null,
    error: "",
    savedMatches,
    kind: value.kind,
    submit: vi.fn(),
    chooseLanguage: vi.fn(),
    retry: vi.fn(),
    reset: vi.fn(),
    inputMode: "type" as const,
  };

  const save = {
    save: vi.fn(),
    stateFor: () => saveState,
    duplicateFor: () => duplicate,
  };

  return { search, save };
}

describe("the two shells", () => {
  /*
   * Standard Mode draws warm paper and the Command Deck draws instrumentation,
   * and that is the only difference there is allowed to be. Both run the same
   * engine and both render this component, so "the same word gives the same
   * answer in both modes" should be impossible to break — this is the test
   * that says so out loud.
   */
  function textOf(tone: "warm" | "cosmic") {
    const { search, save } = harness({
      savedMatches: [saved("01", "tondre", "割草", "fr")],
    });

    const { container, unmount } = render(
      <LexiconResults
        tone={tone}
        search={search as never}
        save={save as never}
        onOpenSaved={vi.fn()}
      />,
    );

    const text = container.textContent ?? "";
    const listeners = screen.getAllByRole("button", { name: "Play" }).length;
    const saveButtons = screen.queryAllByRole("button", {
      name: "Save to vocabulary",
    }).length;

    unmount();
    return { text, listeners, saveButtons };
  }

  it("says the same thing in both modes", () => {
    const warm = textOf("warm");
    const cosmic = textOf("cosmic");

    expect(cosmic.text).toBe(warm.text);
  });

  it("offers the same actions in both modes", () => {
    const warm = textOf("warm");
    const cosmic = textOf("cosmic");

    expect(cosmic.listeners).toBe(warm.listeners);
    expect(cosmic.saveButtons).toBe(warm.saveButtons);
    // Saved word, headword, meaning, and both halves of the example.
    expect(warm.listeners).toBe(5);
  });
});

describe("the result view", () => {
  it("shows the reader's own words below the dictionary, each labelled", () => {
    const mine = saved("01", "tondre", "割草", "fr");
    const { search, save } = harness({ savedMatches: [mine] });

    render(
      <LexiconResults
        search={search as never}
        save={save as never}
        onOpenSaved={vi.fn()}
      />,
    );

    const yours = screen.getByText("Your vocabulary");
    const dictionary = screen.getByText("Dictionary");

    expect(yours).toBeInTheDocument();
    expect(dictionary).toBeInTheDocument();

    // Order matters (Chi, 2026-11-13): the answer to what was just asked
    // comes first, and the reader's own matches under it.
    expect(
      dictionary.compareDocumentPosition(yours) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("names the language the word is in, not the one being studied", () => {
    const { search, save } = harness({});

    render(<LexiconResults search={search as never} save={save as never} />);

    // The badge carries the language as its accessible name, so a flag is
    // never the only thing saying which language this is.
    expect(screen.getAllByLabelText(/French/).length).toBeGreaterThan(0);
  });

  it("says a word is already saved instead of offering to save it again", () => {
    const existing = saved("02", "tondre", "to mow", "fr");
    const { search, save } = harness({
      saveState: "duplicate",
      duplicate: existing,
    });

    render(
      <LexiconResults
        search={search as never}
        save={save as never}
        onOpenSaved={vi.fn()}
      />,
    );

    expect(screen.getByText("Already in your vocabulary")).toBeInTheDocument();
    expect(screen.queryByText("Save to vocabulary")).not.toBeInTheDocument();
  });

  /* Chi, 2026-12-29: 「存進單字庫」固定在看得到的地方. What keeps it in view is
     the strip (.lookup-keep), which has to hold whatever the key turns into,
     in a card that is not a scroller of its own. */
  it("keeps the save key, and what it says afterwards, on the strip that stays in view", () => {
    const { search, save } = harness({});
    const view = render(<LexiconResults search={search as never} save={save as never} />);
    const strip = () => view.container.querySelector<HTMLElement>("article [data-lookup-keep]")!;
    expect(within(strip()).getByRole("button", { name: "Save to vocabulary" })).toBeEnabled();
    expect(strip().closest("article")!.className).toContain("supports-[overflow:clip]:overflow-clip");

    const kept = harness({ saveState: "saved" });
    view.rerender(<LexiconResults search={kept.search as never} save={kept.save as never} />);
    expect(within(strip()).getByRole("link")).toHaveAttribute("href", "/vocabulary");

    const mine = saved("01", "tondre", "割草", "fr");
    const twice = harness({ saveState: "duplicate", duplicate: mine });
    view.rerender(<LexiconResults search={twice.search as never} save={twice.save as never} onOpenSaved={vi.fn()} />);
    expect(within(strip()).getByText("Already in your vocabulary")).toBeInTheDocument();
  });

  it("offers the choice when the language is genuinely unsettled", () => {
    const { search, save } = harness({
      value: result({
        languages: {
          sourceLanguage: "es",
          queryLanguage: "es",
          glossLanguage: "en",
          confidence: 0.5,
          ambiguous: true,
          candidates: ["es", "it"],
          chosen: false,
        },
      }),
    });

    render(<LexiconResults search={search as never} save={save as never} />);

    expect(screen.getByText("Which language is this?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Spanish/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Italian/ })).toBeInTheDocument();
  });

  it("lets a reader overrule a confident answer", () => {
    // The control used to re-run the lookup in the language it was already
    // in — a request, an identical card, and nothing on screen to show for
    // it. "Change language" has to offer a different language.
    const { search, save } = harness({});

    render(<LexiconResults search={search as never} save={save as never} />);

    fireEvent.click(screen.getByRole("button", { name: "Change language" }));

    expect(screen.getByText("Which language is this?")).toBeInTheDocument();

    // Every language the app teaches, because the reader is looking for the
    // one the detector did not propose.
    for (const name of ["English", "Spanish", "Italian", "Traditional Chinese"]) {
      expect(screen.getByRole("button", { name: new RegExp(name) })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("button", { name: /Italian/ }));

    expect(search.chooseLanguage).toHaveBeenCalledWith("it");
  });

  it("keeps the shortlist narrow when the app raised the question itself", () => {
    const { search, save } = harness({
      value: result({
        languages: {
          sourceLanguage: "es",
          queryLanguage: "es",
          glossLanguage: "en",
          confidence: 0.5,
          ambiguous: true,
          candidates: ["es", "it"],
          chosen: false,
        },
      }),
    });

    render(<LexiconResults search={search as never} save={save as never} />);

    // Two contenders, not all five: narrowing is the value of having noticed.
    expect(screen.queryByRole("button", { name: /French/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Spanish/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Italian/ })).toBeInTheDocument();
  });

  it("gives every example sentence its own voice", () => {
    // Two sentences in two languages: hearing one is not hearing the other.
    const { search, save } = harness({});

    render(<LexiconResults search={search as never} save={save as never} />);

    const listeners = screen.getAllByRole("button", { name: "Play" });

    // Headword, meaning, and both halves of the example.
    expect(listeners.length).toBe(4);
  });

  it("copies the primary learning-language word from the result card", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const { search, save } = harness({});

    render(<LexiconResults search={search as never} save={save as never} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy tondre" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("tondre"));
    // The key says so once the copy has resolved, a render later.
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("will not offer to keep a whole sentence as a card", () => {
    const { search, save } = harness({
      value: result({
        query: "I need to mow the lawn.",
        kind: "sentence",
        entry: {
          term: "I need to mow the lawn.",
          translation: "我需要割草。",
          partOfSpeech: "other",
          termExample: "I need to mow the lawn.",
          translationExample: "我需要割草。",
          confidence: "high",
          category: "actions",
          termLanguage: "en",
          translationLanguage: "zh-TW",
          kind: "sentence",
          highlight: {
            term: "mow the lawn",
            translation: "割草",
            partOfSpeech: "phrase",
          },
        },
      }),
    });

    render(<LexiconResults search={search as never} save={save as never} />);

    expect(screen.getByText("Worth keeping")).toBeInTheDocument();
    expect(screen.getByText("mow the lawn")).toBeInTheDocument();
    // The offer is for the phrase, never for the sentence itself.
    expect(
      screen.getByRole("button", { name: /Save “mow the lawn”/ }),
    ).toBeInTheDocument();
  });
});

/* =========================================================
   Out of quota is not the same as busy

   On the free tier each model has twenty requests a day, shared by
   everyone. When all of them are spent, "try again" is advice that cannot
   work until the reset — so the card says when it comes back instead.
   ========================================================= */

describe("when the day's AI allowance is spent", () => {
  function unavailable(overrides: Partial<LexiconResult> = {}) {
    const base = result();
    return result({
      degraded: true,
      entry: {
        ...base.entry!,
        translation: "",
        translationUnavailable: true,
      },
      ...overrides,
    });
  }

  it("says when it comes back, and offers no retry that cannot work", () => {
    const resets = Date.now() + 2 * 60 * 60 * 1000;
    const { search, save } = harness({
      value: unavailable({ quotaResetsAt: resets }),
    });

    render(<LexiconResults search={search as never} save={save as never} />);

    expect(
      screen.getByText("Today's free Google AI allowance is used up"),
    ).toBeInTheDocument();
    expect(screen.getByText(/It comes back at about/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("still offers a retry when the models were only busy", () => {
    const { search, save } = harness({ value: unavailable() });

    render(<LexiconResults search={search as never} save={save as never} />);

    expect(
      screen.queryByText("Today's free Google AI allowance is used up"),
    ).toBeNull();
    expect(screen.getByText(/Google.s AI is unavailable right now/)).toBeInTheDocument();
  });
});

describe("an answer from the dictionary, not the model", () => {
  const basic = /this is a basic translation/;
  /* A word kept without an example is given one later (Chi, 2026-12-30). */
  const later = "If you save it, the AI will add an example sentence when it has time.";
  const bare = { ...result().entry!, termExample: "", translationExample: "" };

  const show = (value: Partial<LexiconResult>) => {
    const { search, save } = harness({ value: result({ degraded: true, entry: bare, ...value }) });
    render(<LexiconResults search={search as never} save={save as never} />);
  };

  afterEach(() => document.documentElement.removeAttribute("data-ai-off"));

  it("says so, and that a word that is kept gets its example later", () => {
    show({});

    expect(screen.getByText(basic)).toBeInTheDocument();
    expect(screen.getByText(later)).toBeInTheDocument();
  });

  it("says it once the reader's own allowance is spent, and of the phone's own answer", () => {
    show({ dailyLimitReached: true });
    expect(screen.getByText(later)).toBeInTheDocument();
    expect(screen.queryByText(basic)).toBeNull();
    cleanup();

    show({ onDevice: "final", degraded: false });
    expect(screen.getByText(later)).toBeInTheDocument();
  });

  it.each<[string, Partial<LexiconResult>]>([
    ["of a whole sentence, which is not kept as a card", { kind: "sentence" }],
    ["while Yumi is still being asked", { onDevice: "pending", degraded: false }],
    ["of an answer that has one", { entry: result().entry }],
  ])("does not promise one %s", (_, value) => {
    show(value);

    expect(screen.queryByText(later)).toBeNull();
  });

  it("does not promise one where the AI may not be offered", () => {
    document.documentElement.setAttribute("data-ai-off", "region");
    show({ dailyLimitReached: true });

    expect(screen.getByText(/Our AI provider doesn.t let us/)).toBeInTheDocument();
    expect(screen.queryByText(later)).toBeNull();
  });
});

describe("a lookup that failed", () => {
  /*
   * The route's own sentence is English and for the logs. The reader gets
   * the one for the reason in their display language — and never a parser's
   * "Unexpected token" from a timed-out response.
   */
  it.each([
    ["sign-in", "Sign in to look up words."],
    ["too-long", "That's too long to look up. Keep it under 1,000 characters."],
    ["failed", "Couldn't look up that word. Try again."],
  ])("says why in the reader's language (%s)", (kind, sentence) => {
    const { search, save } = harness({
      status: "error",
      value: result({ entry: null }),
    });

    render(
      <LexiconResults
        search={{ ...search, error: kind } as never}
        save={save as never}
      />,
    );

    expect(screen.getByText(sentence)).toBeInTheDocument();
  });
});

/* =========================================================
   A first reader's feedback (Chi, 2026-11-13)

   He typed a word and thought the app had broken while it looked it up; he
   did not take the speaker for a button; he wanted to see each word as it
   was said and to hear a sentence one word at a time; he lost the words he
   had kept; and with no word in mind he had nowhere to start.
   ========================================================= */

const spokenWords = await import("@/lib/spokenWords");

type FakeUtterance = {
  text: string;
  onstart?: () => void;
  onend?: () => void;
  onboundary?: (event: { name?: string; charIndex: number }) => void;
};

function captureSpeech() {
  const said: FakeUtterance[] = [];
  const spy = vi
    .spyOn(window.speechSynthesis, "speak")
    .mockImplementation((utterance) => {
      said.push(utterance as unknown as FakeUtterance);
    });
  return { said, restore: () => spy.mockRestore() };
}

describe("a first reader's feedback", () => {
  it("says the word it is looking up, then that it is still going, then that it is slow", () => {
    vi.useFakeTimers();
    try {
      const { search, save } = harness({ status: "searching" });

      render(<LexiconResults search={search as never} save={save as never} />);

      expect(screen.getByText("I'm looking up “tondre”…")).toBeInTheDocument();

      act(() => vi.advanceTimersByTime(4_000));
      expect(screen.getByText("Still looking — almost there.")).toBeInTheDocument();

      act(() => vi.advanceTimersByTime(6_000));
      expect(screen.getByText(/taking longer than usual/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("names the key Play, says Stop while it plays, and lights the word being said", () => {
    const speech = captureSpeech();
    try {
      const { search, save } = harness({});
      const { container } = render(
        <LexiconResults search={search as never} save={save as never} />,
      );

      /* The example sentence's key: headword, meaning, then the two halves. */
      fireEvent.click(screen.getAllByRole("button", { name: "Play" })[2]);
      const example = speech.said.at(-1)!;
      expect(example.text).toBe("Il faut tondre la pelouse.");
      expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();

      act(() => example.onstart?.());
      expect(container.querySelector("[data-spoken-now]")?.textContent).toBe("Il");

      act(() => example.onboundary?.({ name: "word", charIndex: 8 }));
      expect(container.querySelector("[data-spoken-now]")?.textContent).toBe("tondre");

      act(() => example.onend?.());
      expect(container.querySelector("[data-spoken-now]")).toBeNull();
      expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
    } finally {
      spokenWords.stopSpoken();
      speech.restore();
    }
  });

  it("says an example one word at a time, lighting each as it is said", () => {
    vi.useFakeTimers();
    const speech = captureSpeech();
    try {
      const { search, save } = harness({});
      const { container } = render(
        <LexiconResults search={search as never} save={save as never} />,
      );
      const lit = () => container.querySelector("[data-spoken-now]")?.textContent;

      const toggle = screen.getByRole("switch", { name: "Word by word" });
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute("aria-checked", "true");

      fireEvent.click(screen.getAllByRole("button", { name: "Play" })[2]);

      /* One word at a time, each lit as it is said: they used to be queued
         all at once and lit by each one's own start, which an iPhone does
         not send for queued utterances (Chi, 2026-11-13). */
      expect(speech.said.map((utterance) => utterance.text)).toEqual(["Il"]);
      expect(lit()).toBe("Il");

      // Its end, then the pause, then the next.
      act(() => speech.said[0].onend?.());
      expect(speech.said).toHaveLength(1);
      act(() => vi.advanceTimersByTime(300));
      expect(speech.said.map((utterance) => utterance.text)).toEqual(["Il", "faut"]);
      expect(lit()).toBe("faut");

      // An end that never comes does not stop it: it goes on a little after
      // the word should have finished.
      act(() => vi.advanceTimersByTime(2_300));
      expect(speech.said[2].text).toBe("tondre");
      expect(lit()).toBe("tondre");
    } finally {
      spokenWords.stopSpoken();
      spokenWords.setWordByWord(false);
      speech.restore();
      vi.useRealTimers();
    }
  });

  it("names its play keys for a screen reader, with only the triangle on the card", () => {
    const { search, save } = harness({});
    render(<LexiconResults search={search as never} save={save as never} />);

    const key = screen.getAllByRole("button", { name: "Play" })[0];
    expect(key).toHaveTextContent("");
    expect(key).toHaveAttribute("title", "Play");
  });

  it("shows the way to the vocabulary page once a word is kept", () => {
    const { search, save } = harness({ saveState: "saved" });

    render(<LexiconResults search={search as never} save={save as never} />);

    expect(screen.getByRole("link", { name: "See my words" })).toHaveAttribute(
      "href",
      "/vocabulary",
    );
  });

  it("offers today's theme words when nothing has been asked, and looks one up", () => {
    const { search, save } = harness({ status: "idle" });

    render(<LexiconResults search={search as never} save={save as never} />);

    expect(screen.getByText(/^Try one · /)).toBeInTheDocument();
    const words = screen.getAllByRole("listitem");
    expect(words).toHaveLength(5);

    fireEvent.click(within(words[0]).getByRole("button"));
    expect(search.submit).toHaveBeenCalledWith(words[0].textContent, "type");
  });
});
