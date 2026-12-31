import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderInLab, resetHarness } from "./harness";

import ListenModule from "@/components/pronunciation/lab/ListenModule";
import ReadingsModule from "@/components/pronunciation/lab/ReadingsModule";
import { resetSpeakingForTests } from "@/lib/pronunciation/speaking";
import * as speech from "@/lib/speech";

/* =========================================================
   A question by ear does not show its own answer

   Yumi follows whatever the Lab plays, sound by sound over a trace of it.
   In a question by ear what plays is the answer, so ʃ iː p was written out
   above "Which one did you hear?", in a card tall enough to push the
   question off a phone's screen (2026-12-31).
   ========================================================= */

type Handlers = { onStart?: () => void; onEnd?: () => void };

describe("Questions by ear", () => {
  let handlers: Handlers = {};
  const traced = () => ({
    trace: screen.queryByRole("img", { name: "Pronunciation trace" }),
    place: screen.queryByRole("region", { name: "Pronunciation trace" }),
    moment: document.querySelector("[data-moment]"),
  });
  const nothing = { trace: null, place: null, moment: null };

  beforeEach(() => {
    resetHarness({ learningLanguage: "es" });
    resetSpeakingForTests();
    handlers = {};
    vi.spyOn(speech, "speak").mockImplementation((_text, _tag, callbacks) => { handlers = (callbacks ?? {}) as Handlers; });
  });
  afterEach(() => { vi.restoreAllMocks(); });

  it("Listen: only to listen while it plays, and the verdict once answered", async () => {
    const user = userEvent.setup();
    vi.spyOn(Math, "random").mockReturnValue(0);
    await renderInLab(<ListenModule />);
    await screen.findByText("Which one did you hear?");
    await waitFor(() => expect(speech.speak).toHaveBeenCalled());

    act(() => handlers.onStart?.());
    expect(screen.getByText("Listen closely, then choose.")).toBeInTheDocument();
    expect(traced()).toEqual(nothing);

    const [first] = screen.getAllByRole("button").filter((button) => button.closest(".grid"));
    await user.click(first);
    expect(screen.queryByText("Listen closely, then choose.")).not.toBeInTheDocument();
    expect(traced()).toEqual(nothing);
  });

  it("Readings: the trace is there to compare by, and gone in the quiz", async () => {
    const user = userEvent.setup();
    await renderInLab(<ReadingsModule />);

    await user.click(await screen.findByRole("button", { name: "Play “ella publicó”" }));
    act(() => handlers.onStart?.());
    expect(traced().trace).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Listen and choose" }));
    act(() => handlers.onStart?.());
    const question = await screen.findByRole("region", { name: "Listen and choose" });
    expect(within(question).getByText("Which reading did you hear?")).toBeInTheDocument();
    expect(screen.getByText("Listen closely, then choose.")).toBeInTheDocument();
    expect(traced()).toEqual(nothing);
  });
});
