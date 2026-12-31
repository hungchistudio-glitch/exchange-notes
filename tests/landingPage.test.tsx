import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics/track", () => ({
  track: vi.fn(),
}));

/* The Start keys go to /login through the router, after Yumi's eye has
   closed over the page (components/landing/loginTransition.ts). */
const router = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import LandingPage from "@/components/landing/LandingPage";
import { track } from "@/lib/analytics/track";
import { setInterfaceLanguage } from "@/lib/appPreferences";
import * as i18n from "@/lib/i18n";
import { resetNotebookForTests } from "@/lib/landing/trialNotebook";
import { getInterfaceLanguageMeta } from "@/lib/languages";

/* One chip says which language is on and opens the seven (Chi, 2026-11-21).
   Its spoken name holds the letters drawn on it: "En English". */
function openPicker(current = "En English") {
  fireEvent.click(screen.getByRole("button", { name: `Interface language: ${current}` }));
  return screen.getByRole("group", { name: "Read this introduction in" });
}

describe("the pre-login product tour", () => {
  beforeEach(() => {
    vi.mocked(track).mockClear();
    router.push.mockClear();
    resetNotebookForTests();
    setInterfaceLanguage("english");
  });

  it("explains the real product before asking for sign-in", () => {
    render(<LandingPage />);

    // The About page's own first line: what the app is for.
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Exchange a phrase. Discover another way of seeing.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "A useful word can keep moving." }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Learning feels lighter with someone nearby.",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getAllByText("Start with one phrase — Continue with Google"),
    ).toHaveLength(2);
    expect(
      screen.getByText(/Keep the words that find you/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Free during the beta. No feed, no likes — only the people you choose."),
    ).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("landing_view");
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
  });

  it("offers every interface language before sign-in and changes the whole introduction", async () => {
    render(<LandingPage />);

    // The page's own picker: the note further down has a language view of
    // its own, with a button that is also called "English".
    // Folded into one chip until it is opened.
    expect(screen.queryByRole("group", { name: "Read this introduction in" })).not.toBeInTheDocument();
    const picker = openPicker();
    for (const name of ["English", "繁體中文", "Español", "Français", "Italiano", "日本語", "한국어"]) {
      expect(within(picker).getByRole("button", { name })).toBeInTheDocument();
    }

    fireEvent.click(within(picker).getByRole("button", { name: "Español" }));

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Intercambia una frase. Descubre otra forma de ver el mundo.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Empieza con una frase — Continuar con Google"),
    ).toHaveLength(2);
    expect(document.documentElement).toHaveAttribute("lang", "es");
  });

  it("keeps the current language when a dictionary chunk cannot load", async () => {
    const load = vi
      .spyOn(i18n, "loadTranslations")
      .mockRejectedValueOnce(new Error("offline"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      render(<LandingPage />);
      fireEvent.click(within(openPicker()).getByRole("button", { name: "Français" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "That language couldn't be loaded. Check your connection and try again.",
      );
      expect(document.documentElement).toHaveAttribute("lang", "en");
    } finally {
      load.mockRestore();
      consoleError.mockRestore();
    }
  });

  it("opens the hero on a trial of the app, with no autoplay and no decorative Yumi", () => {
    render(<LandingPage />);

    const trial = screen.getByRole("region", { name: "Try it with one word" });
    const tabs = within(trial).getAllByRole("tab");
    expect(tabs.map(tab => tab.textContent)).toEqual(["1Keep", "2Understand", "3Exchange", "4Review"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(within(trial).getByRole("heading", { name: "Keep it with its moment" })).toBeInTheDocument();
    expect(within(trial).queryByRole("button", { name: /Play tour|Pause tour/ })).not.toBeInTheDocument();
    // The only 3D Yumi near the top of the page is the film's.
    expect(trial.querySelector("canvas")).toBeNull();
  });

  it("shows every reader a phrase from a language that is not their own", async () => {
    render(<LandingPage />);

    // English readers meet Chinese (a dolphin, 海豚), marked as Chinese for speech and fonts.
    const trial = screen.getByRole("region", { name: "Try it with one word" });
    expect(within(trial).getByText("海豚")).toHaveAttribute("lang", "zh-Hant");
    fireEvent.click(within(trial).getByRole("tab", { name: /Exchange/ }));
    expect(within(trial).getByText("delfino", { selector: "mark" })).toHaveAttribute("lang", "it");

    fireEvent.click(within(openPicker()).getByRole("button", { name: "繁體中文" }));

    // Traditional Chinese readers meet Italian (delfino), and a Spanish friend's word.
    const zhTrial = await screen.findByRole("region", { name: "用一個字試試看" });
    expect(within(zhTrial).getAllByText("delfino")[0]).toHaveAttribute("lang", "it");
    expect(within(zhTrial).getByText("delfín", { selector: "mark" })).toHaveAttribute("lang", "es");
    expect(within(zhTrial).queryByText("海豚")).not.toBeInTheDocument();
  });

  it("keeps the journey's phrase foreign and its friend from elsewhere in every language", async () => {
    const pairs: Record<string, { phrase: string; friendLang: string }> = {};
    for (const language of i18n.TRANSLATION_LANGUAGES) {
      const journey = (await i18n.loadTranslations(language)).landing.hero.journey;
      const ui = getInterfaceLanguageMeta(language).htmlLang;
      expect(journey.phraseLang.slice(0, 2)).not.toBe(ui.slice(0, 2));
      expect(journey.exchange.replyLang.slice(0, 2)).not.toBe(ui.slice(0, 2));
      expect(journey.exchange.reply).toContain(journey.exchange.replyWord);
      pairs[language] = { phrase: journey.phrase, friendLang: journey.exchange.replyLang };
    }
    expect(Object.keys(pairs)).toHaveLength(i18n.TRANSLATION_LANGUAGES.length);
  });

  it("switches between the two things the camera can do", () => {
    render(<LandingPage />);

    // Opens on the menu scan.
    const menu = screen.getByRole("button", { name: /Translate a menu/ });
    const target = screen.getByRole("button", { name: /Focus on one thing/ });

    expect(menu).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Sliced pork with garlic sauce")).toBeInTheDocument();

    fireEvent.click(target);

    expect(target).toHaveAttribute("aria-pressed", "true");
    expect(menu).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("teacup")).toBeInTheDocument();
    expect(
      screen.queryByText("Sliced pork with garlic sauce"),
    ).not.toBeInTheDocument();
  });

  it("says which of the two only exists in Cosmic Mode", () => {
    // The menu scanner's only entry point is the Cosmic Mode Command Deck, so
    // a reader who goes looking for it in the standard app would not find it.
    // Target focus is on the ordinary capture screen and carries no badge.
    render(<LandingPage />);

    const menu = screen.getByRole("button", { name: /Translate a menu/ });
    const target = screen.getByRole("button", { name: /Focus on one thing/ });

    expect(menu).toHaveTextContent("Yumi Cosmic Mode");
    expect(target).not.toHaveTextContent("Yumi Cosmic Mode");
  });

  it("keeps hero and final conversion events distinct", () => {
    render(<LandingPage />);

    // The words are spelled out letter by letter for the key's act, with
    // the whole phrase once for screen readers; the link is around it.
    const ctas = screen
      .getAllByText("Start with one phrase — Continue with Google")
      .map((text) => text.closest("a") as HTMLElement);
    const navigation = screen.getByRole("link", { name: "Start" });
    const entries = [navigation, ...ctas];
    for (const entry of entries) {
      expect(entry).toHaveAttribute("href", "/login");
      // Keep the test in place while exercising the real click analytics.
      entry.addEventListener("click", (event) => event.preventDefault());
      fireEvent.click(entry);
    }
    expect(track).toHaveBeenCalledWith("landing_primary_cta_click", { source: "navigation" });
    expect(track).toHaveBeenCalledWith("landing_primary_cta_click", { source: "hero" });
    expect(track).toHaveBeenCalledWith("landing_final_cta_click", { source: "final" });
    expect(track).not.toHaveBeenCalledWith("google_auth_start", expect.anything());
    // Each goes on to sign-in through the router, after its transition
    // (none here: jsdom has no Web Animations, so it goes at once).
    expect(router.push).toHaveBeenCalledTimes(entries.length);
    expect(router.push).toHaveBeenCalledWith("/login");
  });

  it("says in plain words what the app is for, under the title", () => {
    render(<LandingPage />);
    expect(screen.getByText("See → keep → understand → share")).toBeInTheDocument();
  });

  /* Chi, 2026-11-21: 第一屏三下就懂. */
  it("lets a reader hear, open and keep the phrase on the first screen, into the trial's notebook", () => {
    render(<LandingPage />);
    const card = screen.getByRole("region", { name: "Try it in three taps" });
    const phrase = within(card).getByRole("button", { expanded: false });
    expect(phrase).toHaveTextContent("海豚");
    expect(within(card).getByRole("button", { name: "Listen: 海豚" })).toBeInTheDocument();

    fireEvent.click(phrase);
    expect(phrase).toHaveAttribute("aria-expanded", "true");
    expect(within(card).getByText(/Literally “sea pig”/)).toBeVisible();

    fireEvent.click(within(card).getByRole("button", { name: "Keep it" }));
    expect(within(card).getByRole("button", { name: "Kept" })).toHaveAttribute("aria-pressed", "true");
    expect(within(card).getByRole("status")).toHaveTextContent("In your notebook: 1");

    // The trial under it has it too: one notebook for the page.
    const trial = screen.getByRole("region", { name: "Try it with one word" });
    expect(within(trial).getByRole("button", { name: /Kept — it’s in your notebook/ })).toBeDisabled();
  });

  /* Chi, 2026-12-06: 點「海豚」就躍出. */
  it("calls the school's dolphin when the word is opened, not when it is closed", () => {
    const called = vi.fn();
    window.addEventListener("landing-word-tap", called);
    try {
      render(<LandingPage />);
      const card = screen.getByRole("region", { name: "Try it in three taps" });
      const phrase = within(card).getByRole("button", { expanded: false });
      fireEvent.click(phrase);
      expect(called).toHaveBeenCalledTimes(1);
      fireEvent.click(phrase);
      expect(phrase).toHaveAttribute("aria-expanded", "false");
      expect(called).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("landing-word-tap", called);
    }
  });
});
