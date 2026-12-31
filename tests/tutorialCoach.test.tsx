import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   A tour that waits for the reader — three steps and a choice (Chi,
   2026-12-09: 三步核心 · 碰到時才提示 · 結尾讓人自己選; 2026-12-28:
   導覽第一步直接給字卡 · 存滿 3 個字當場孵化)

   The old one advanced when a button was pressed, which meant it could be
   finished without touching the app; the fifth walked twelve steps in three
   chapters. These are about what makes this one what it is: three steps,
   each satisfied by the thing actually happening (three words kept and
   the first egg opened; a word of their own looked up and kept; one
   reviewed); the choice of look at the end, from two pictures; and the
   rest said once, where it is first met.
   ========================================================= */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({
  default: () => "english",
}));
/* The word cards have tests of their own (coachWords.test.tsx). */
vi.mock("@/components/tutorial/CoachWords", () => ({
  default: ({ label, keys }: { label?: string; keys?: ReactNode }) => (
    <div data-test-words="">{label ? <p>{label}</p> : null}{keys}</div>
  ),
}));

const { announceHomeMoment } = await import("@/lib/home/homeMoments");
const { announceWordSaved } = await import("@/lib/pet/wordSaved");
const {
  COACH_EDITION,
  COACH_FINISHED,
  armCoach,
  getCoachStep,
  getCoachTrack,
  getShownTip,
  resetCoachCacheForTests,
  setCoachStep,
} = await import("@/lib/home/tutorialCoach");
const { default: TutorialCoach, COACH_STEPS, REFRESH_STEPS } = await import(
  "@/components/tutorial/TutorialCoach"
);
const { resetTipsForTests } = await import("@/components/tutorial/PageTip");
const { familyForPreview } = await import("@/lib/shop/family");

/* By name, so a step added to the tour does not silently retarget these. */
const stepOf = (key: string) => COACH_STEPS.findIndex((step) => step.key === key);

type Mode = "standard" | "yumi-cosmic";

function coach(
  pathname = "/home",
  interfaceMode: Mode = "standard",
  extra: { switching?: boolean } = {},
) {
  const onSetMode = vi.fn();
  const onNavigate = vi.fn();

  const view = render(
    <TutorialCoach
      pathname={pathname}
      interfaceMode={interfaceMode}
      switching={extra.switching}
      onSetMode={onSetMode}
      onNavigate={onNavigate}
    />,
  );

  const again = (
    nextPath: string,
    nextMode: Mode = interfaceMode,
    nextExtra: { switching?: boolean } = {},
  ) =>
    view.rerender(
      <TutorialCoach
        pathname={nextPath}
        interfaceMode={nextMode}
        switching={nextExtra.switching}
        onSetMode={onSetMode}
        onNavigate={onNavigate}
      />,
    );

  return { ...view, again, onSetMode, onNavigate };
}

beforeEach(() => {
  vi.useRealTimers();
  window.localStorage.removeItem("yumi-tips-seen");
  resetTipsForTests();
  setCoachStep(0);
});

describe("three steps, done on real screens", () => {
  it("draws no card on a page with no tip of its own once the tour is over", () => {
    setCoachStep(COACH_FINISHED);

    const { container } = coach("/review");

    expect(container).toBeEmptyDOMElement();
  });

  it("is three steps and a choice: the first words, one of the reader's own, one reviewed", async () => {
    expect(COACH_STEPS.map((step) => step.key)).toEqual(["words", "ask", "keep", "review", "choose"]);

    coach();

    expect(await screen.findByText("Getting started · 1/3")).toBeInTheDocument();
    /* Looking a word up and keeping it are one step of the three. */
    act(() => setCoachStep(stepOf("ask")));
    expect(screen.getByText("Getting started · 2/3")).toBeInTheDocument();
    act(() => setCoachStep(stepOf("keep")));
    expect(screen.getByText("Getting started · 2/3")).toBeInTheDocument();
  });

  it("starts with the word cards, in either look, and nothing to type (Chi, 2026-12-28)", async () => {
    for (const look of ["standard", "yumi-cosmic"] as const) {
      const { container, unmount } = coach("/home", look);

      expect(container.querySelector("[data-coach-card]")).toHaveAttribute("data-coach-step", "words");
      await waitFor(() => expect(container.querySelector("[data-test-words]")).not.toBeNull());
      expect(screen.queryByRole("button", { name: /Switch to/ })).toBeNull();
      expect(screen.getByRole("button", { name: "Skip this step" })).toBeInTheDocument();
      unmount();
    }
  });

  it.each(["egg-hatched", "words-kept"] as const)("goes on to the reader's own word once %s", async (moment) => {
    coach();

    vi.useFakeTimers();
    await act(async () => {
      announceHomeMoment(moment);
    });
    expect(screen.getByText("Good.")).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(getCoachStep()).toBe(stepOf("ask"));
    expect(screen.getByText(/Now one of your own: type a word you want to learn/)).toBeInTheDocument();
  });

  it("does not take a word kept, or looked up, for the egg being opened", async () => {
    coach();

    await act(async () => {
      announceWordSaved({ term: "lamp", duplicate: false });
      announceHomeMoment("word-answered");
    });

    expect(screen.queryByText("Good.")).toBeNull();
    expect(getCoachStep()).toBe(stepOf("words"));
  });

  it("offers no Next on a step that is waiting, only a way past that one step", async () => {
    setCoachStep(stepOf("ask"));
    coach();

    /* "Next" would read as the way on and make every instruction optional.
       Skip tour is always there — a tour nobody can leave is worse than one
       nobody finishes — and so is a quieter key past the one step, for a
       step that cannot be done right now (Chi, 2026-10-18). */
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(screen.getByRole("button", { name: "Skip tour" })).toBeInTheDocument();

    await act(async () => {
      screen.getByRole("button", { name: "Skip this step" }).click();
    });

    expect(getCoachStep()).toBe(stepOf("keep"));
    expect(screen.getByText(/Save it: the word goes into your Vocabulary/)).toBeInTheDocument();
  });

  it("does not count a word the reader already had as keeping one", async () => {
    setCoachStep(stepOf("keep"));

    coach();

    await act(async () => {
      announceWordSaved({ term: "lamp", duplicate: true });
    });

    expect(screen.queryByText("Good.")).toBeNull();

    await act(async () => {
      announceWordSaved({ term: "biblioteca", duplicate: false });
    });

    expect(screen.getByText("Good.")).toBeInTheDocument();
  });

  it("does not leave the reader stuck on keep when there was nothing to keep", async () => {
    setCoachStep(stepOf("ask"));

    coach();

    vi.useFakeTimers();
    await act(async () => {
      announceHomeMoment("word-unavailable");
    });
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(screen.getByText(/came back without a meaning/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();

    await act(async () => {
      announceHomeMoment("word-answered");
    });

    expect(screen.getByText(/Save it: the word goes into your Vocabulary/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  });

  it("looks a word up in Standard Mode, and offers the switch to a reader in Cosmic", () => {
    setCoachStep(stepOf("ask"));
    const { onSetMode } = coach("/home", "yumi-cosmic");

    expect(screen.getByText(/This part of the tour happens in Standard Mode/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Switch to Standard Mode" }));

    expect(onSetMode).toHaveBeenCalledWith("standard");
  });

  /* The floating cookies steer round [data-yumi-protected] and sit one layer
     below the card; unmarked, they drifted under it out of reach. */
  it("marks the card as something the cookies must keep out of", () => {
    coach();

    expect(
      screen.getByRole("status").querySelector("[data-yumi-protected]"),
    ).not.toBeNull();
  });
});

describe("the review step", () => {
  it("offers a door to the review page, and does not advance for following it", () => {
    setCoachStep(stepOf("review"));

    coach("/home");

    expect(screen.getByRole("link", { name: "Open Review" })).toHaveAttribute("href", "/review");
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(getCoachStep()).toBe(stepOf("review"));
  });

  it("waits for one card to be graded, in either look, then offers the choice", async () => {
    setCoachStep(stepOf("review"));

    const { container } = coach("/review", "yumi-cosmic");
    expect(screen.getByText("Getting started · 3/3")).toBeInTheDocument();
    expect(screen.getByText(/Last step: review/)).toBeInTheDocument();
    /* No change of look asked for: a review is a review in either. */
    expect(screen.queryByRole("button", { name: /Switch to/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();

    vi.useFakeTimers();
    await act(async () => {
      announceHomeMoment("review-graded");
    });
    expect(screen.getByText("Good.")).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(getCoachStep()).toBe(stepOf("choose"));
    expect(screen.getByText("Getting started · done")).toBeInTheDocument();
    expect(container.querySelector("[data-coach-card]")).toHaveAttribute("data-coach-step", "choose");
  });

  it("steps aside on screens the tour does not use", () => {
    setCoachStep(stepOf("keep"));

    const { container } = coach("/messages/some-conversation");

    expect(container).toBeEmptyDOMElement();
  });
});

describe("the choice of look at the end (Chi, 2026-12-09: 結尾讓人自己選)", () => {
  it("shows both looks as pictures, the current one marked, and no Skip", () => {
    setCoachStep(stepOf("choose"));

    const { container } = coach("/home");

    const standard = screen.getByRole("button", { name: "Start in Standard Mode" });
    const cosmic = screen.getByRole("button", { name: "Start in Yumi Cosmic Mode" });
    expect(standard).toHaveAttribute("data-current");
    expect(cosmic).not.toHaveAttribute("data-current");
    expect(container.querySelectorAll("[data-look] img")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Skip tour" })).toBeNull();
  });

  it("starts in the look tapped, and goes Home from the review page", () => {
    setCoachStep(stepOf("choose"));

    const { container, onSetMode, onNavigate } = coach("/review");
    fireEvent.click(screen.getByRole("button", { name: "Start in Yumi Cosmic Mode" }));

    expect(onSetMode).toHaveBeenCalledWith("yumi-cosmic");
    expect(onNavigate).toHaveBeenCalledWith("/home");
    expect(getCoachStep()).toBe(COACH_FINISHED);
    expect(container.querySelector("[data-coach-step]")).toBeNull();
  });

  it("keeps the look the reader is in without switching anything", () => {
    setCoachStep(stepOf("choose"));

    const { onSetMode, onNavigate } = coach("/home", "yumi-cosmic");
    fireEvent.click(screen.getByRole("button", { name: "Start in Yumi Cosmic Mode" }));

    expect(onSetMode).not.toHaveBeenCalled();
    expect(onNavigate).not.toHaveBeenCalled();
    expect(getCoachStep()).toBe(COACH_FINISHED);
  });
});

describe("first-visit tips, once the tour is over (Chi, 2026-12-01)", () => {
  type BridgeWindow = Window & { webkit?: unknown };

  afterEach(() => {
    delete (window as BridgeWindow).webkit;
    document.querySelectorAll("[data-test-capsule]").forEach((node) => node.remove());
    window.localStorage.removeItem("yumi-coach-armed-edition");
    resetCoachCacheForTests();
  });

  /* A reader who started the tour at this edition, and finished it. */
  function newcomer(seen: string[] = []) {
    window.localStorage.setItem("yumi-coach-armed-edition", String(COACH_EDITION));
    window.localStorage.setItem("yumi-coach-step", String(COACH_FINISHED));
    window.localStorage.setItem("yumi-coach-edition", String(COACH_EDITION));
    window.localStorage.setItem("yumi-tips-seen", JSON.stringify(seen));
    resetCoachCacheForTests();
    resetTipsForTests();
  }

  it("says a page's tip the first time it is opened, and not again once put away", async () => {
    setCoachStep(COACH_FINISHED);
    const { again, container } = coach("/messages");

    expect(container.querySelector("[data-page-tip]")).toHaveAttribute("data-page-tip", "share");
    expect(screen.getByText(/Messages: add a friend/)).toBeInTheDocument();
    await act(async () => {
      screen.getByRole("button", { name: "Got it" }).click();
    });
    expect(container).toBeEmptyDOMElement();

    /* Read fresh, as the next visit would. */
    resetTipsForTests();
    again("/notes");
    again("/messages");
    expect(container).toBeEmptyDOMElement();
  });

  it("gives a page with two tips the second on the next visit, not at once (Chi: 一次只出現一個)", async () => {
    setCoachStep(COACH_FINISHED);
    const { again, container } = coach("/profile");

    expect(screen.getByText(/Settings: change languages/)).toBeInTheDocument();
    await act(async () => {
      screen.getByRole("button", { name: "Got it" }).click();
    });
    expect(container).toBeEmptyDOMElement();

    again("/notes");
    again("/profile");
    expect(screen.getByText(/seven languages now/)).toBeInTheDocument();
  });

  it("explains the dial on Home only in Standard, and the halo on the library", () => {
    setCoachStep(COACH_FINISHED);
    const { again, container } = coach("/home");

    expect(screen.getByText("Tap me to open the dial")).toBeInTheDocument();
    again("/home", "yumi-cosmic");
    expect(container).toBeEmptyDOMElement();
    again("/vocabulary", "standard");
    expect(screen.getByText(/my halo opens/)).toBeInTheDocument();
  });

  it("says nothing while the tour is still running", () => {
    setCoachStep(stepOf("keep"));
    const { container } = coach("/messages");

    expect(container.querySelector("[data-page-tip]")).toBeNull();
  });

  it("tells the iPhone app about the pocket lookup, and a browser nothing", () => {
    setCoachStep(COACH_FINISHED);
    window.localStorage.setItem("yumi-tips-seen", JSON.stringify(["meet"]));
    resetTipsForTests();

    const { container, unmount } = coach("/home");
    expect(container).toBeEmptyDOMElement();
    unmount();

    (window as BridgeWindow).webkit = { messageHandlers: { yumiPocketKey: { postMessage() {} } } };
    coach("/home");
    expect(screen.getByText(/add the Exchange Notes widget/)).toBeInTheDocument();
  });

  /* What the fifth edition walked through, said where it is met instead
     (Chi, 2026-12-09: 碰到時才提示). */
  it("tells a newcomer about the shop and the games where they are", () => {
    newcomer();
    const { again } = coach("/shop");

    expect(screen.getByText(/Tap any piece and I’ll try it on for free/)).toBeInTheDocument();
    again("/games");
    expect(screen.getByText(/Three word games/)).toBeInTheDocument();
  });

  it("tells a reader who took an earlier tour none of them, having walked them already", () => {
    setCoachStep(COACH_FINISHED);
    const { container, again } = coach("/shop");

    expect(container).toBeEmptyDOMElement();
    again("/games");
    expect(container).toBeEmptyDOMElement();
  });

  /* 沒拿過蛋的舊帳號也補送 (Chi, 2026-12-28): how a reader whose tour is
     long over finds the first egg they were given. */
  describe("a first egg still waiting", () => {
    const waits = (words = 0, needed = 3) =>
      act(() => familyForPreview({ companions: {}, egg: { id: "e", words, needed } }));
    afterEach(() => act(() => familyForPreview({ companions: {}, egg: null })));

    it("comes before every other tip on Home, in either look", async () => {
      setCoachStep(COACH_FINISHED);
      waits();
      for (const look of ["standard", "yumi-cosmic"] as const) {
        const { container, unmount } = coach("/home", look);
        await waitFor(() => expect(container.querySelector("[data-page-tip]")).toHaveAttribute("data-page-tip", "egg"));
        await waitFor(() => expect(container.querySelector("[data-test-words]")).not.toBeNull());
        expect(getShownTip()).toBe("egg");
        unmount();
      }
    });

    it("can be put off, and does not ask again", async () => {
      setCoachStep(COACH_FINISHED);
      waits();
      const { container, unmount } = coach("/home");
      fireEvent.click(await screen.findByRole("button", { name: "Maybe later" }));
      expect(container).toBeEmptyDOMElement();
      unmount();

      resetTipsForTests();
      const next = coach("/home");
      await waitFor(() => expect(next.container.querySelector("[data-page-tip]")).toHaveAttribute("data-page-tip", "meet"));
    });

    it("is enough for one visit: nothing comes up as the egg opens, or after", async () => {
      setCoachStep(COACH_FINISHED);
      waits(3);
      const { container, again } = coach("/home");
      await waitFor(() => expect(container.querySelector("[data-page-tip]")).toHaveAttribute("data-page-tip", "egg"));

      /* Open: the account has no egg any more, and its reveal is still up. */
      act(() => familyForPreview({ companions: { "hatch-parrot": { since: 0, words: 0 } }, egg: null }));
      expect(container).toBeEmptyDOMElement();
      act(() => announceHomeMoment("egg-hatched"));
      expect(container).toBeEmptyDOMElement();
      expect(window.localStorage.getItem("yumi-tips-seen")).toContain("egg");

      again("/review");
      again("/home");
      expect(container.querySelector("[data-page-tip]")).toHaveAttribute("data-page-tip", "meet");
    });

    it("is not said of a later egg", () => {
      setCoachStep(COACH_FINISHED);
      waits(0, 9);
      const { container } = coach("/home");
      expect(container.querySelector("[data-page-tip]")).toHaveAttribute("data-page-tip", "meet");
    });
  });

  it("waits for a capsule to say how to feed Yumi, and lets the nudge show it", async () => {
    newcomer(["meet"]);
    const { again } = coach("/home");

    /* No capsule yet: the microphone's tip in the meantime. */
    expect(screen.getByText(/press the microphone in the search field/)).toBeInTheDocument();
    expect(getShownTip()).toBe("voice");
    await act(async () => {
      screen.getByRole("button", { name: "Got it" }).click();
    });

    const capsule = document.createElement("div");
    capsule.setAttribute("data-floating-cookie", "w1");
    capsule.setAttribute("data-test-capsule", "");
    document.body.append(capsule);

    again("/vocabulary");
    await act(async () => {
      screen.getByRole("button", { name: "Got it" }).click();
    });
    again("/home");
    expect(screen.getByText(/Drag one onto me, or tap it/)).toBeInTheDocument();
    expect(getShownTip()).toBe("feed");
  });

  /* Its Home had nothing to feed her until 2026-12-30: whoever has not had
     the words is told once, a reader of an earlier edition too. */
  it("says it once on Cosmic's Home, whichever edition a reader started with", async () => {
    setCoachStep(COACH_FINISHED);
    const core = document.createElement("button");
    core.setAttribute("data-yumi-cookie", "");
    core.setAttribute("data-test-capsule", "");
    document.body.append(core);
    const { container, again } = coach("/home", "yumi-cosmic");
    expect(container.querySelector("[data-page-tip]")).toHaveAttribute("data-page-tip", "feed");
    await act(async () => { screen.getByRole("button", { name: "Got it" }).click(); });
    again("/vocabulary", "yumi-cosmic");
    again("/home", "yumi-cosmic");
    expect(container.querySelector("[data-page-tip='feed']")).toBeNull();
  });
});

describe("what's new, for a reader who had finished the tour", () => {
  /* The device a reader brings from before editions were recorded: a
     finished tour, and no edition. */
  function finishedLastEdition() {
    window.localStorage.clear();
    window.localStorage.setItem("yumi-coach-step", String(COACH_FINISHED));
    resetCoachCacheForTests();
  }

  afterEach(() => {
    window.localStorage.clear();
    resetCoachCacheForTests();
  });

  /* A device that finished a recorded edition. */
  function finishedEdition(edition: number) {
    window.localStorage.clear();
    window.localStorage.setItem("yumi-coach-step", String(COACH_FINISHED));
    window.localStorage.setItem("yumi-coach-edition", String(edition));
    resetCoachCacheForTests();
  }

  it.each([5, 6])("is nothing for a reader of edition %i: the first words are for a new one", (edition) => {
    expect(REFRESH_STEPS).toEqual([]);

    finishedEdition(edition);
    const { container } = coach("/home");

    expect(getCoachTrack()).toBe("full");
    expect(getCoachStep()).toBe(COACH_FINISHED);
    expect(container.querySelector("[data-coach-step]")).toBeNull();
    expect(window.localStorage.getItem("yumi-coach-edition")).toBe(String(COACH_EDITION));
  });

  it("shows a reader who finished the fourth edition the review, and is then over", async () => {
    finishedEdition(4);

    const { again, container } = coach("/home");
    expect(getCoachTrack()).toBe("refresh");
    expect(screen.getByText("What’s new · 1/1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Review" })).toHaveAttribute("href", "/review");

    again("/review");
    vi.useFakeTimers();
    await act(async () => {
      announceHomeMoment("review-graded");
    });
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    /* No choice of look for a returning reader: they have one. */
    expect(container).toBeEmptyDOMElement();
    expect(getCoachStep()).toBe(COACH_FINISHED);
    expect(getCoachTrack()).toBe("full");

    /* Read fresh, as the next visit would: it does not come back. */
    resetCoachCacheForTests();
    expect(getCoachStep()).toBe(COACH_FINISHED);
  });

  it("tells a reader several editions behind what keeping does, rather than asking", () => {
    finishedLastEdition();

    coach("/home");

    /* keep, review. */
    expect(getCoachTrack()).toBe("refresh");
    expect(screen.getByText("What’s new · 1/2")).toBeInTheDocument();
    expect(screen.getByText(/Save it: the word goes into your Vocabulary/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
  });

  it("remembers on a later visit which edition the reader had finished", () => {
    finishedEdition(2);
    coach("/home").unmount();

    /* The next visit reads the device afresh. */
    resetCoachCacheForTests();
    coach("/home");

    /* review only. */
    expect(getCoachTrack()).toBe("refresh");
    expect(screen.getByText("What’s new · 1/1")).toBeInTheDocument();
  });

  it("starts a tour left mid-way under an earlier edition again from the top", async () => {
    window.localStorage.clear();
    window.localStorage.setItem("yumi-coach-step", "7");
    window.localStorage.setItem("yumi-coach-edition", "4");
    window.localStorage.setItem("yumi-coach-break", "paused");
    resetCoachCacheForTests();

    coach("/home");

    expect(getCoachStep()).toBe(0);
    expect(getCoachTrack()).toBe("full");
    expect(await screen.findByText("Getting started · 1/3")).toBeInTheDocument();
    expect(window.localStorage.getItem("yumi-coach-edition")).toBe(String(COACH_EDITION));
    /* The fifth edition's rest between chapters is gone. */
    expect(window.localStorage.getItem("yumi-coach-break")).toBeNull();
  });

  it("carries a sixth-edition tour on: from its first step to the words, from the others where it was", () => {
    for (const [left, at] of [["0", "words"], ["1", "keep"], ["2", "review"], ["3", "choose"]]) {
      window.localStorage.clear();
      window.localStorage.setItem("yumi-coach-step", left);
      window.localStorage.setItem("yumi-coach-edition", "6");
      resetCoachCacheForTests();
      expect(getCoachStep()).toBe(stepOf(at));
      expect(window.localStorage.getItem("yumi-coach-edition")).toBe(String(COACH_EDITION));
    }
  });

  it("carries a fifth-edition tour on from the same point", () => {
    window.localStorage.clear();
    /* The fifth edition's review (its sixth step), and its shop after it. */
    window.localStorage.setItem("yumi-coach-step", "5");
    window.localStorage.setItem("yumi-coach-edition", "5");
    resetCoachCacheForTests();
    expect(getCoachStep()).toBe(stepOf("review"));

    window.localStorage.setItem("yumi-coach-step", "6");
    window.localStorage.setItem("yumi-coach-edition", "5");
    resetCoachCacheForTests();
    expect(getCoachStep()).toBe(stepOf("choose"));
  });

  it("does not come back after being skipped", async () => {
    finishedLastEdition();

    coach("/home");
    await act(async () => {
      screen.getByRole("button", { name: "Skip tour" }).click();
    });

    resetCoachCacheForTests();
    expect(getCoachStep()).toBe(COACH_FINISHED);
    expect(window.localStorage.getItem("yumi-coach-edition")).toBe(String(COACH_EDITION));
  });

  it("waits quietly in Cosmic instead of asking for a change of look", () => {
    finishedLastEdition();

    const { container } = coach("/home", "yumi-cosmic");

    expect(getCoachTrack()).toBe("refresh");
    expect(container).toBeEmptyDOMElement();
  });

  it("is not shown to a reader who never began a tour", () => {
    window.localStorage.clear();
    resetCoachCacheForTests();
    resetTipsForTests();

    const { container } = coach("/home");

    expect(getCoachStep()).toBe(COACH_FINISHED);
    expect(getCoachTrack()).toBe("full");
    /* Only Home's own first-visit tip, never a step. */
    expect(container.querySelector("[data-coach-step]")).toBeNull();
  });

  it("gives a reader who starts the tour now the whole of it", async () => {
    finishedLastEdition();
    expect(getCoachTrack()).toBe("refresh");

    act(() => armCoach());
    coach("/home");

    expect(getCoachTrack()).toBe("full");
    expect(await screen.findByText("Getting started · 1/3")).toBeInTheDocument();
  });
});
