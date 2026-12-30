import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import InfoPage, { INFO_CONTACT_EMAIL, type InfoPageKind } from "@/components/info/InfoPage";
import HelpSettingsPage from "@/app/(protected)/profile/help/page";
import { getInterfaceLanguage, setInterfaceLanguage } from "@/lib/appPreferences";
import * as i18n from "@/lib/i18n";
import { KEPT_DAYS, KEPT_DAYS_AFTER_A_FALL } from "@/lib/backup/nightly";
import { formatEffective, LEGAL_EFFECTIVE_DATE, loadLegalCopy } from "@/lib/legal";
import { getInterfaceLanguageMeta } from "@/lib/languages";
import { buildSettingsSearchIndex, matchSettingsEntries } from "@/components/settings/settingsSearchIndex";
import { clearChosenBeforeSignIn, readChosenBeforeSignIn } from "@/lib/preferences/pendingChoices";

// French sets its marks off with a narrow no-break space (U+202F); the page's
// text is read with its spaces collapsed, so the expected text is too.
const byText = (text: string) => screen.getByText(text.replace(/\s+/g, " ").trim());

vi.mock("@/components/settings/TutorialSettingsButton", () => ({ default: () => <button>Tour</button> }));

beforeAll(async () => {
  await Promise.all(i18n.TRANSLATION_LANGUAGES.map((language) => loadLegalCopy(language)));
});

beforeEach(() => {
  setInterfaceLanguage("english");
  clearChosenBeforeSignIn();
});

/*
 * Twenty seconds rather than five: the privacy policy is the longest page in
 * the app and every paragraph is checked visible. Alone each language takes
 * a few hundred milliseconds; in the full suite on 2026-11-13 French took
 * 8.6s and Italian 6.9s, and failed only on the clock.
 */
describe("localized information pages", { timeout: 20_000 }, () => {
  for (const language of i18n.TRANSLATION_LANGUAGES) {
    for (const page of ["about", "community", "privacy", "terms"] as InfoPageKind[]) {
      it(`renders ${page} in ${language} with working contact and navigation`, async () => {
        setInterfaceLanguage(language);
        const copy = i18n.getTranslations(language)!.info;
        const legal = await loadLegalCopy(language);
        const htmlLang = getInterfaceLanguageMeta(language).htmlLang;
        render(<InfoPage page={page} />);
        expect(screen.getByRole("main")).toHaveAttribute("lang", htmlLang);
        expect(screen.getByRole("heading", { level: 1, name: copy.nav[page] })).toBeVisible();
        if (page === "about") {
          for (const paragraph of copy.about.story) expect(byText(paragraph)).toBeVisible();
          for (const feature of copy.about.features) expect(byText(feature.body)).toBeVisible();
          expect(byText(copy.about.greeting)).toBeVisible();
        } else if (page === "community") {
          for (const section of copy.community.rules) expect(byText(section.body)).toBeVisible();
        } else {
          const doc = legal[page];
          expect(byText(formatEffective(legal, htmlLang))).toBeVisible();
          expect(byText(doc.summaryTitle)).toBeVisible();
          for (const point of doc.summary) expect(byText(point)).toBeVisible();
          for (const section of doc.sections) {
            expect(screen.getByRole("heading", { level: 2, name: section.title })).toBeVisible();
            for (const text of [...(section.body ?? []), ...(section.points ?? []), ...(section.after ?? [])]) {
              expect(byText(text)).toBeVisible();
            }
          }
          expect(byText(doc.contact)).toBeVisible();
        }
        expect(screen.getByRole("link", { name: new RegExp(INFO_CONTACT_EMAIL) })).toHaveAttribute("href", `mailto:${INFO_CONTACT_EMAIL}`);
        const related = screen.getByRole("navigation", { name: copy.nav.related });
        for (const link of related.querySelectorAll("a")) expect(link.getAttribute("href")).toMatch(/^\/profile\/(about|community|privacy|terms)$/);
      });
    }
  }

  it("changes all page content through the real interface-language preference", async () => {
    render(<InfoPage page="privacy" publicView />);
    for (const language of ["traditional-chinese", "spanish", "french", "italian", "english"] as const) {
      fireEvent.change(screen.getByRole("combobox"), { target: { value: language } });
      const copy = i18n.getTranslations(language)!.info;
      await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.nav.privacy));
      const legal = await loadLegalCopy(language);
      await waitFor(() => expect(byText(legal.privacy.intro)).toBeVisible());
      expect(getInterfaceLanguage()).toBe(language);
    }
    expect(readChosenBeforeSignIn()).toContain("interfaceLanguage");
    for (const link of screen.getAllByRole("link", { name: i18n.getTranslations("english")!.info.nav.about })) {
      expect(link).toHaveAttribute("href", "/about");
    }
  });

  it("keeps the current language if loading a translation fails and permits retry", async () => {
    vi.spyOn(i18n, "loadTranslations").mockRejectedValueOnce(new Error("offline"));
    render(<InfoPage page="about" />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "french" } });
    await screen.findByRole("alert");
    expect(getInterfaceLanguage()).toBe("english");
    expect(screen.getByRole("combobox")).toHaveValue("english");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "french" } });
    await waitFor(() => expect(getInterfaceLanguage()).toBe("french"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(readChosenBeforeSignIn()).toEqual([]);
  });

  it("does not let a slower language request replace the latest choice", async () => {
    let finishFrench!: (value: i18n.TranslationDictionary) => void;
    vi.spyOn(i18n, "loadTranslations").mockImplementationOnce(() => new Promise((resolve) => { finishFrench = resolve; }));
    render(<InfoPage page="about" />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "french" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "italian" } });
    await waitFor(() => expect(getInterfaceLanguage()).toBe("italian"));
    await act(async () => finishFrench(i18n.getTranslations("french")!));
    expect(getInterfaceLanguage()).toBe("italian");
  });

  it("can cancel a pending switch by choosing the current language", async () => {
    let finishFrench!: (value: i18n.TranslationDictionary) => void;
    vi.spyOn(i18n, "loadTranslations").mockImplementationOnce(() => new Promise((resolve) => { finishFrench = resolve; }));
    render(<InfoPage page="about" />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "french" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "english" } });
    await act(async () => finishFrench(i18n.getTranslations("french")!));
    expect(getInterfaceLanguage()).toBe("english");
  });

  it("makes each information page reachable from Help and settings search", () => {
    render(<HelpSettingsPage />);
    const t = i18n.getTranslations("english")!;
    const index = buildSettingsSearchIndex(t);
    for (const page of ["about", "community", "privacy", "terms"] as const) {
      expect(screen.getByRole("link", { name: new RegExp(t.info.nav[page]) })).toHaveAttribute("href", `/profile/${page}`);
      expect(matchSettingsEntries(index, t.info.nav[page])).toContainEqual(expect.objectContaining({ id: `setting-${page}`, href: "/profile/help" }));
      expect(document.getElementById(`setting-${page}`)).toBeInTheDocument();
    }
  });
});

describe("where these pages sit in the app", () => {
  /*
   * Signed in, a reader reaches all three from one row in Settings, so that
   * is where back belongs. This used to send them to About instead — a page
   * they had not been on, from a page they had reached from Help.
   */
  it.each(["about", "community", "privacy", "terms"] as const)(
    "sends %s back to Help & About inside Settings",
    (page) => {
      const copy = i18n.getTranslations("english")!.info;
      render(<InfoPage page={page} />);

      const back = screen.getByRole("link", { name: copy.nav.back });
      expect(back).toHaveAttribute("href", "/profile/help");
    },
  );

  it("sends the signed-out About page home, and the other two to About", () => {
    const copy = i18n.getTranslations("english")!.info;

    const { unmount } = render(<InfoPage page="about" publicView />);
    expect(screen.getByRole("link", { name: copy.nav.home })).toHaveAttribute("href", "/");
    unmount();

    for (const page of ["community", "privacy", "terms"] as const) {
      const view = render(<InfoPage page={page} publicView />);
      const back = view.container.querySelector("header a");
      expect(back).toHaveAttribute("href", "/about");
      expect(back).toHaveTextContent(copy.nav.about);
      view.unmount();
    }
  });

  /*
   * The privacy page's last sentence ends in a colon, so the address has to
   * be the next thing read. The footer used to open with the planet line.
   */
  it("puts the contact address before the sign-off on every page", () => {
    const copy = i18n.getTranslations("english")!.info;

    for (const page of ["about", "community", "privacy", "terms"] as const) {
      const view = render(<InfoPage page={page} />);
      const email = screen.getByRole("link", { name: new RegExp(INFO_CONTACT_EMAIL) });
      const planet = byText(copy.about.planet);

      expect(planet).toBeVisible();
      expect(
        email.compareDocumentPosition(planet) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      view.unmount();
    }
  });

  it("names Chi's service planet in every language", () => {
    for (const language of i18n.TRANSLATION_LANGUAGES) {
      const planet = i18n.getTranslations(language)!.info.about.planet;
      expect(planet).toMatch(/earth|tierra|terre|terra|地球|지구/i);
    }
  });
});

describe("the privacy policy and terms", () => {
  it("carry the same sections, in the same order, in every language", async () => {
    const english = await loadLegalCopy("english");
    for (const language of i18n.TRANSLATION_LANGUAGES) {
      const legal = await loadLegalCopy(language);
      for (const page of ["privacy", "terms"] as const) {
        const shape = (doc: typeof english.privacy) =>
          doc.sections.map((section) => [
            section.body?.length ?? 0,
            section.points?.length ?? 0,
            section.after?.length ?? 0,
          ]);
        expect(shape(legal[page])).toEqual(shape(english[page]));
        expect(legal[page].summary).toHaveLength(english[page].summary.length);
      }
      expect(legal.effective).toContain("{date}");
    }
  });

  it("name the operator, the AI provider's free tier and the minimum age in every language", async () => {
    for (const language of i18n.TRANSLATION_LANGUAGES) {
      const text = JSON.stringify((await loadLegalCopy(language)).privacy);
      expect(text).toContain("Hungchi Studio");
      expect(text).toMatch(/Gemini/);
      expect(text).toMatch(/18/);
      expect(text).toMatch(/Supabase/);
    }
  });

  /* hooks/useVocabularyLanguageFill.ts and hooks/useVocabularyExampleFill.ts:
     nobody presses anything for these, so the page has to say it. */
  it("says that kept words are sent in the background to be filled in, in every language", async () => {
    const background = /in the background|在背景|en segundo plano|en arrière-plan|in background|バックグラウンドで|백그라운드에서/;
    for (const language of i18n.TRANSLATION_LANGUAGES) {
      const { sections } = (await loadLegalCopy(language)).privacy;
      const ai = sections.find((section) => section.title.includes("Gemini"));
      expect(ai?.body?.filter((paragraph) => background.test(paragraph)), language).toHaveLength(1);
    }
  });

  it("says how long a nightly copy is kept, as the code keeps it, in every language", async () => {
    for (const language of i18n.TRANSLATION_LANGUAGES) {
      const { sections } = (await loadLegalCopy(language)).privacy;
      const copies = sections.flatMap((section) => section.points ?? []).filter((point) => new RegExp(`(?<!\\d)${KEPT_DAYS}(?!\\d)`).test(point));
      expect(copies, language).toHaveLength(1);
      expect(copies[0], language).toMatch(new RegExp(`(?<!\\d)${KEPT_DAYS_AFTER_A_FALL}(?!\\d)`));
      // What was deleted is gone from every copy within what the page promises.
      expect(KEPT_DAYS_AFTER_A_FALL).toBeLessThanOrEqual(30);
      expect(copies[0], language).toMatch(/30/);
    }
  });

  it("dates both documents from one constant", async () => {
    const legal = await loadLegalCopy("english");
    expect(formatEffective(legal, "en")).toContain(LEGAL_EFFECTIVE_DATE.slice(0, 4));
  });

  it("renders the public terms page from the loaded copy", async () => {
    render(<InfoPage page="terms" publicView />);
    expect(byText((await loadLegalCopy("english")).terms.intro)).toBeVisible();
  });
});
