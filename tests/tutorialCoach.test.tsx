import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   A tour that waits for the reader — in three chapters (fifth edition)

   The old one advanced when a button was pressed, which meant it could be
   finished without touching the app — and the page it spent describing the
   navigation described a dock that no longer exists.

   These are about the properties that make this one different: a step is
   satisfied by the thing actually happening; it follows the reader across
   the main screens; it teaches Standard first, has the reader make the
   switch to Cosmic themselves, and ends by asking which look to keep.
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

describe("chapter one: doing it on the home screen", () => {
  it("draws no card on a page with no tip of its own once the tour is over", () => {
    setCoachStep(COACH_FINISHED);

    const { container } = coach("/review");

    expect(container).toBeEmptyDOMElement();
  });

  it("says which chapter it is, and how far into it", () => {
    coach();

    expect(screen.getByText("Chapter 1 · Home · 1/4")).toBeInTheDocument();
  });

  it("starts straight from the search field, with no dial first (Chi, 2026-12-01)", async () => {
    const { container } = coach();

    expect(COACH_STEPS[0].key).toBe("ask");
    expect(container.querySelector("[data-coach-card]")).toHaveAttribute("data-coach-step", "ask");
    expect(screen.getByText(/Start here: type a word you want to learn/)).toBeInTheDocument();
    expect(screen.queryByText("Tap me to open the dial")).toBeNull();
  });

  it("ends chapter one on saying a word, done only when one is heard", async () => {
    setCoachStep(stepOf("voice"));
    coach();

    expect(screen.getByText("Chapter 1 · Home · 4/4")).toBeInTheDocument();
    expect(screen.getByText(/press the microphone in the search field and say a word/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();

    /* A typed lookup is not a spoken one. */
    await act(async () => {
      announceHomeMoment("word-answered");
    });
    expect(screen.queryByText("Good.")).toBeNull();

    vi.useFakeTimers();
    await act(async () => {
      announceHomeMoment("word-spoken");
    });
    expect(screen.getByText("Good.")).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    /* Then a rest before chapter two. */
    expect(getCoachStep()).toBe(stepOf("library"));
    expect(screen.getByText("Chapter 1 · Home · done")).toBeInTheDocument();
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
    expect(screen.getByText(/you get two things/)).toBeInTheDocument();
  });

  it("does not count a word the reader already had as keeping one", async () => {
    setCoachStep(stepOf("keep"));

    coach();

    expect(screen.getByText(/you get two things/)).toBeInTheDocument();

    await act(async () => {
      announceWordSaved({ term: "lamp", duplicate: true });
    });

    expect(screen.getByText(/you get two things/)).toBeInTheDocument();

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

    expect(screen.getByText(/you get two things/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  });

  it("starts in Standard Mode, and offers the switch to a reader in Cosmic", () => {
    const { onSetMode } = coach("/home", "yumi-cosmic");

    expect(screen.getByText(/This part of the tour happens in Standard Mode/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Switch to Standard Mode" }));

    expect(onSetMode).toHaveBeenCalledWith("standard");
  });
});

describe("the new home screen", () => {
  it("tells the reader how to feed a floating cookie", () => {
    setCoachStep(stepOf("feed"));

    coach();

    expect(screen.getByText(/drag a letter capsule onto me/)).toBeInTheDocument();
    expect(screen.getByText(/Feed Yumi/)).toBeInTheDocument();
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

describe("chapter two: coming back to review", () => {
  it("offers a door to the chapter's screen, and does not advance for following it", () => {
    setCoachStep(stepOf("library"));

    coach("/home");

    expect(screen.getByRole("link", { name: "Open Vocabulary" })).toHaveAttribute(
      "href",
      "/vocabulary",
    );
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  });

  it("shows the Daily Focus, then waits for one card to be reviewed", async () => {
    setCoachStep(stepOf("library"));

    const { again } = coach("/vocabulary");
    expect(screen.getByText("Chapter 2 · Coming back to review · 1/2")).toBeInTheDocument();
    expect(screen.getByText(/Each cell in Daily focus is one word due for review today/)).toBeInTheDocument();
    await act(async () => {
      screen.getByRole("button", { name: "Next" }).click();
    });

    expect(screen.getByRole("link", { name: "Open Review" })).toHaveAttribute("href", "/review");
    again("/review");
    expect(screen.getByText("Chapter 2 · Coming back to review · 2/2")).toBeInTheDocument();
    expect(screen.getByText(/today’s first one done/)).toBeInTheDocument();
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

    // The chapter ends in a rest, and the extras are named as optional.
    expect(screen.getByText("Chapter 2 · Coming back to review · done")).toBeInTheDocument();
    expect(getCoachStep()).toBe(stepOf("cookies"));
    await act(async () => {
      screen.getByRole("button", { name: "Chapter 3: Extras (optional)" }).click();
    });
    again("/home");
    expect(screen.getByText(/Saving a word for the first time earns 3 energy capsules/)).toBeInTheDocument();
  });

  it("lets the reader look around between chapters, and keeps their place with a bookmark", async () => {
    setCoachStep(stepOf("review"));
    const { again, container } = coach("/review");

    vi.useFakeTimers();
    await act(async () => {
      announceHomeMoment("review-graded");
    });
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();
    await act(async () => {
      screen.getByRole("button", { name: "Explore on my own" }).click();
    });

    /* Away from Home: nothing at all. */
    expect(container).toBeEmptyDOMElement();

    /* On Home: only the bookmark, and nothing is waited for. */
    again("/home");
    expect(container.querySelector("[data-coach-card]")).toBeNull();
    const bookmark = screen.getByRole("button", { name: /Continue the tour: chapter 3/ });

    resetCoachCacheForTests();
    again("/home");
    expect(screen.getByRole("button", { name: /Continue the tour: chapter 3/ })).toBeInTheDocument();

    await act(async () => {
      screen.getByRole("button", { name: /Continue the tour: chapter 3/ }).click();
    });
    expect(bookmark).not.toBeInTheDocument();
    expect(screen.getByText(/Saving a word for the first time earns 3 energy capsules/)).toBeInTheDocument();
  });

  it("steps aside on screens the tour does not use", () => {
    setCoachStep(stepOf("library"));

    const { container } = coach("/messages/some-conversation");

    expect(container).toBeEmptyDOMElement();
  });
});

describe("chapter three, the extras: Yumi's shop", () => {
  it("asks the reader to go in by the shop key, then waits for a try-on in the shop", async () => {
    setCoachStep(stepOf("cookies"));

    const { again, container } = coach("/home");
    expect(screen.getByText("Chapter 3 · Extras (optional) · 1/6")).toBeInTheDocument();
    expect(screen.getByText(/Tap the glowing bag at the top right to come in/)).toBeInTheDocument();
    /* The card names the step, which is what keeps the shop key in view
       (HomeShopKey.module.css) while the tour's glow rings it. */
    expect(container.querySelector("[data-coach-card]")).toHaveAttribute("data-coach-step", "cookies");
    /* Going in is the step: no Next, only a way past it. */
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(screen.getByRole("button", { name: "Skip this step" })).toBeInTheDocument();

    /* In through the bag: done. */
    vi.useFakeTimers();
    again("/shop");
    expect(screen.getByText("Good.")).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();
    expect(getCoachStep()).toBe(stepOf("tryOn"));

    /* In the shop: a try-on, told in the same breath how buying works,
       rather than made to spend. */
    again("/shop");
    expect(screen.getByText(/Tap any piece and I’ll try it on for free/)).toBeInTheDocument();
    expect(screen.getByText(/capsules are only spent once you confirm/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();

    vi.useFakeTimers();
    act(() => announceHomeMoment("shop-tried"));
    expect(screen.getByText("Good.")).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(getCoachStep()).toBe(stepOf("games"));
  });
});

describe("the extras: the games (2026-11-13)", () => {
  it("lights the games key on Home and is done by going in, then shows the way back", async () => {
    setCoachStep(stepOf("games"));

    const { again, container } = coach("/home");
    expect(screen.getByText("Chapter 3 · Extras (optional) · 3/6")).toBeInTheDocument();
    expect(screen.getByText(/The controller at the top opens three word games/)).toBeInTheDocument();
    expect(container.querySelector("[data-coach-card]")).toHaveAttribute("data-coach-step", "games");
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();

    vi.useFakeTimers();
    again("/games");
    expect(screen.getByText("Good.")).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    /* In the games, the next step is on Home: a door back, not silence. */
    expect(getCoachStep()).toBe(stepOf("modeSwitch"));
    again("/games");
    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/home");
  });
});

describe("first-visit tips, once the tour is over (Chi, 2026-12-01)", () => {
  type BridgeWindow = Window & { webkit?: unknown };

  afterEach(() => {
    delete (window as BridgeWindow).webkit;
  });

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

  it("gives Settings its two tips one visit at a time", async () => {
    setCoachStep(COACH_FINISHED);
    coach("/profile");

    expect(screen.getByText(/Settings: change languages/)).toBeInTheDocument();
    await act(async () => {
      screen.getByRole("button", { name: "Got it" }).click();
    });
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
    setCoachStep(stepOf("library"));
    const { container } = coach("/messages");

    expect(container.querySelector("[data-page-tip]")).toBeNull();
  });

  it("tells the iPhone app about the pocket lookup, and a browser nothing", async () => {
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
});

describe("the shop's way in (Chi, 2026-10-19)", () => {
  it("counts a reader already in the shop as in, rather than sending them back to Home", async () => {
    setCoachStep(stepOf("cookies"));
    vi.useFakeTimers();

    coach("/shop");

    expect(screen.getByText("Good.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Back to Home" })).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(getCoachStep()).toBe(stepOf("tryOn"));
    expect(screen.getByText(/Tap any piece and I’ll try it on for free/)).toBeInTheDocument();
  });

  it("leaves a door to the shop for a reader who passes the step on Home", async () => {
    setCoachStep(stepOf("cookies"));

    coach("/home");
    await act(async () => {
      screen.getByRole("button", { name: "Skip this step" }).click();
    });

    expect(getCoachStep()).toBe(stepOf("tryOn"));
    expect(screen.getByRole("link", { name: "Open the shop" })).toHaveAttribute("href", "/shop");
  });
});

describe("the extras: the other look", () => {
  it("teaches the switch on Home, and waits for it and for the crossing to finish", async () => {
    setCoachStep(stepOf("modeSwitch"));

    const { again, container } = coach("/home");

    expect(screen.getByText("Chapter 3 · Extras (optional) · 4/6")).toBeInTheDocument();
    expect(screen.getByText(/Tap the switch at the top right to go to Yumi Cosmic Mode/)).toBeInTheDocument();
    /* The card names the step, which is what lets the switch show itself
       (HomeModePortal.module.css) while every other step keeps it hidden. */
    expect(container.querySelector("[data-coach-card]")).toHaveAttribute("data-coach-step", "modeSwitch");
    /* The way on is the switch itself; there is no Next and no door. */
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();

    /* Mid-crossing: nothing drawn over it. */
    again("/home", "yumi-cosmic", { switching: true });
    expect(screen.queryByRole("status")).toBeNull();

    vi.useFakeTimers();
    again("/home", "yumi-cosmic");
    expect(screen.getByText("Good.")).toBeInTheDocument();
    /* Used: the switch stops being pointed at for the beat before "deck". */
    expect(container.querySelector("[data-coach-card]")).toHaveAttribute("data-coach-done", "");

    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(getCoachStep()).toBe(stepOf("deck"));
  });

  it("goes straight to the choice when the switch is passed, not to the Cosmic steps", async () => {
    setCoachStep(stepOf("modeSwitch"));

    coach("/home");

    await act(async () => {
      screen.getByRole("button", { name: "Skip this step" }).click();
    });

    /* Passing the switch means staying in Standard: the deck step would
       only ask for the switch again. */
    expect(getCoachStep()).toBe(stepOf("choose"));
    expect(screen.getByRole("button", { name: "Start in Standard Mode" })).toBeInTheDocument();
  });

  it("sends a reader who is elsewhere back to Home for the switch, not to Settings", () => {
    setCoachStep(stepOf("modeSwitch"));

    coach("/vocabulary");

    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/home");
  });

  it("counts a switch made some other way, such as in Settings", () => {
    vi.useFakeTimers();
    setCoachStep(stepOf("modeSwitch"));

    /* Settings is not a screen the tour speaks on now; the switch made
       there is counted on the next one it does. */
    const { again } = coach("/profile", "yumi-cosmic");
    again("/home", "yumi-cosmic");
    expect(screen.getByText("Good.")).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1_000); });
    vi.useRealTimers();

    expect(getCoachStep()).toBe(stepOf("deck"));
  });

  it("takes the reader to the deck by itself after the switch", () => {
    setCoachStep(stepOf("deck"));

    const { onNavigate } = coach("/profile", "yumi-cosmic");

    expect(onNavigate).toHaveBeenCalledWith("/home");
  });

  it("names the deck's parts exactly as the deck does", () => {
    setCoachStep(stepOf("deck"));

    coach("/home", "yumi-cosmic");

    /* The obsidian bridge (2026-11-12): the six fold into the orbit key,
       the search sits just under Yumi, and the core at the foot opens the
       rail (2026-11-13: no scanner on the deck any more, no dock). */
    expect(
      screen.getByText(/orbit key beside me\. Yumi OmniLexicon is just below: type, speak or take a photo.*Tap the core at the very foot/),
    ).toBeInTheDocument();
  });

  it("ends by asking which look to keep, and goes there", () => {
    setCoachStep(stepOf("choose"));

    const { onSetMode } = coach("/home", "yumi-cosmic");

    expect(screen.queryByRole("button", { name: "Skip tour" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Start in Standard Mode" }));

    expect(onSetMode).toHaveBeenCalledWith("standard");
    expect(getCoachStep()).toBe(COACH_FINISHED);
  });
});

describe("one word, two cookies (2026-10-18)", () => {
  it("says, at the save, that one word earns two different cookies", async () => {
    setCoachStep(stepOf("keep"));

    coach();

    expect(screen.getByText(/a letter capsule on Home to feed me, and \+3 energy capsules for the shop/)).toBeInTheDocument();

    vi.useFakeTimers();
    await act(async () => {
      announceWordSaved({ term: "biblioteca", duplicate: false });
    });
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    /* Then feeding, which says it spends none of the shop's. */
    expect(getCoachStep()).toBe(stepOf("feed"));
    expect(screen.getByText(/It costs no energy capsules/)).toBeInTheDocument();
  });
});

describe("what's new, for a reader who had finished the tour", () => {
  /* The device a reader brings from the last edition: a finished tour, and
     no edition recorded, because the last edition did not record one. */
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

  it("is only the steps this edition added, in tour order", () => {
    /* The fifth edition (2026-12-01): saying a word, and one card reviewed. */
    expect(REFRESH_STEPS.map((step) => step.key)).toEqual(["voice", "review"]);
  });

  it("shows a reader who finished the fourth edition the microphone, then a review", async () => {
    finishedEdition(4);

    const { again, container } = coach("/home");
    expect(getCoachTrack()).toBe("refresh");
    expect(screen.getByText("What’s new · 1/2")).toBeInTheDocument();
    expect(screen.getByText(/press the microphone in the search field/)).toBeInTheDocument();
    await act(async () => {
      screen.getByRole("button", { name: "Skip this step" }).click();
    });

    expect(screen.getByRole("link", { name: "Open Review" })).toHaveAttribute("href", "/review");
    again("/review");
    expect(screen.getByText("What’s new · 2/2")).toBeInTheDocument();

    vi.useFakeTimers();
    await act(async () => {
      announceHomeMoment("review-graded");
    });
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    vi.useRealTimers();

    expect(container).toBeEmptyDOMElement();
    expect(getCoachStep()).toBe(COACH_FINISHED);
    expect(getCoachTrack()).toBe("full");

    /* Read fresh, as the next visit would: it does not come back. */
    resetCoachCacheForTests();
    expect(getCoachStep()).toBe(COACH_FINISHED);
    expect(getCoachTrack()).toBe("full");
  });

  it("shows a reader several editions behind what all of them added", () => {
    finishedLastEdition();

    coach("/home");

    /* keep, voice, library, review, cookies, games. */
    expect(getCoachTrack()).toBe("refresh");
    expect(screen.getByText("What’s new · 1/6")).toBeInTheDocument();
    expect(screen.getByText(/you get two things/)).toBeInTheDocument();
  });

  it("remembers on a later visit which edition the reader had finished", () => {
    finishedEdition(2);
    coach("/home").unmount();

    /* The next visit reads the device afresh. */
    resetCoachCacheForTests();
    coach("/home");

    /* voice, library, review, games. */
    expect(getCoachTrack()).toBe("refresh");
    expect(screen.getByText("What’s new · 1/4")).toBeInTheDocument();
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
    expect(screen.getByText("Chapter 1 · Home · 1/4")).toBeInTheDocument();
    expect(window.localStorage.getItem("yumi-coach-edition")).toBe(String(COACH_EDITION));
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
    expect(screen.getByText("Chapter 1 · Home · 1/4")).toBeInTheDocument();
  });
});
