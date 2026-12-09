import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   A tour that waits for the reader — three steps and a choice (sixth
   edition, Chi, 2026-12-09: 三步核心 · 碰到時才提示 · 結尾讓人自己選)

   The old one advanced when a button was pressed, which meant it could be
   finished without touching the app; the fifth walked twelve steps in three
   chapters. These are about what makes this one what it is: three steps,
   each satisfied by the thing actually happening (look a word up, keep it,
   review it); the choice of look at the end, from two pictures; and the
   rest said once, where it is first met.
   ========================================================= */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({
  default: () => "english",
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

  it("is three steps and a choice, and counts only the three", () => {
    expect(COACH_STEPS.map((step) => step.key)).toEqual(["ask", "keep", "review", "choose"]);

    coach();

    expect(screen.getByText("Getting started · 1/3")).toBeInTheDocument();
  });

  it("starts straight from the search field, with no dial first (Chi, 2026-12-01)", () => {
    const { container } = coach();

    expect(container.querySelector("[data-coach-card]")).toHaveAttribute("data-coach-step", "ask");
    expect(screen.getByText(/Start here: type a word you want to learn/)).toBeInTheDocument();
    expect(screen.queryByText("Tap me to open the dial")).toBeNull();
  });

  it("offers no Next on a step that is waiting, only a way past that one step", async () => {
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

  it("starts in Standard Mode, and offers the switch to a reader in Cosmic", () => {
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
    expect(screen.getByText(/Drag one onto me to feed me/)).toBeInTheDocument();
    expect(getShownTip()).toBe("feed");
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

  it("is nothing for a reader of the fifth edition: the sixth only took steps away", () => {
    expect(REFRESH_STEPS).toEqual([]);

    finishedEdition(5);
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

  it("starts a tour left mid-way under an earlier edition again from the top", () => {
    window.localStorage.clear();
    window.localStorage.setItem("yumi-coach-step", "7");
    window.localStorage.setItem("yumi-coach-edition", "4");
    window.localStorage.setItem("yumi-coach-break", "paused");
    resetCoachCacheForTests();

    coach("/home");

    expect(getCoachStep()).toBe(0);
    expect(getCoachTrack()).toBe("full");
    expect(screen.getByText("Getting started · 1/3")).toBeInTheDocument();
    expect(window.localStorage.getItem("yumi-coach-edition")).toBe(String(COACH_EDITION));
    /* The fifth edition's rest between chapters is gone. */
    expect(window.localStorage.getItem("yumi-coach-break")).toBeNull();
  });

  it("carries a fifth-edition tour on from the same point in the sixth", () => {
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

  it("gives a reader who starts the tour now the whole of it", () => {
    finishedLastEdition();
    expect(getCoachTrack()).toBe("refresh");

    act(() => armCoach());
    coach("/home");

    expect(getCoachTrack()).toBe("full");
    expect(screen.getByText("Getting started · 1/3")).toBeInTheDocument();
  });
});
