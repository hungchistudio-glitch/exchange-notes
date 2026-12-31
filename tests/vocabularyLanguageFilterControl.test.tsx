import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LanguageCode } from "@/lib/languages";

/* =========================================================
   The control that opens the language filter

   Written after the pill shipped dead. The state flipped and nothing
   appeared: the vocabulary page mounts its overlay tree on demand, behind a
   hand-written list of "which overlays count as open" that lived in a
   different file from the props it described — so a new overlay was invisible
   to the thing that decides whether to load any overlay at all.

   The gate now sits beside the props in useVocabularyPage. These cover the
   two halves either side of it: the control reports the press, and the sheet
   does something with it.

   Since 2026-12-05 (Chi: 篩選、排序、收藏、檢視收成一顆鍵) the control is a row
   in the Organize sheet rather than a pill under the search field, and it
   reports the press once that sheet has closed, so two sheets never stand
   on top of each other.
   ========================================================= */

const preferences = vi.hoisted(() => ({ interfaceLanguage: "english" }));
const imageLookup = vi.hoisted(() => ({
  handleFile: vi.fn(),
  handleCapture: vi.fn(),
  openSearch: vi.fn(),
}));

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({
  default: () => preferences.interfaceLanguage,
}));

vi.mock("@/contexts/LearningLanguageContext", () => ({
  useLearningLanguageContext: () => ({
    learningLanguage: "it",
    nativeLanguage: "zh-TW",
  }),
}));

vi.mock("@/hooks/useVoiceInput", () => ({
  default: () => ({ supported: false, listening: false, toggle: () => {} }),
}));

vi.mock("@/contexts/LexiconSearchContext", () => ({
  useLexiconSearchSheet: () => ({ openSearch: imageLookup.openSearch }),
}));

vi.mock("@/hooks/lexicon/useLexiconImageLookup", () => ({
  default: () => ({
    reading: false,
    error: "",
    handleFile: imageLookup.handleFile,
    handleCapture: imageLookup.handleCapture,
  }),
}));

const { default: VocabularySearch } = await import(
  "@/components/vocabulary/VocabularySearch"
);
const { default: LanguageFilterSheet } = await import(
  "@/components/vocabulary/LanguageFilterSheet"
);
const { default: LibraryTidySheet } = await import(
  "@/components/vocabulary/LibraryTidySheet"
);

function renderSearch(
  overrides: Partial<React.ComponentProps<typeof VocabularySearch>> = {},
) {
  const onOpenTidy = vi.fn();

  const rendered = render(
    <VocabularySearch
      query=""
      quickFilter="all"
      quickFilters={[]}
      visibleCount={5}
      sortMode="new"
      onQueryChange={() => {}}
      onClear={() => {}}
      onOpenTidy={onOpenTidy}
      languageFilter={[]}
      {...overrides}
    />,
  );

  return { onOpenTidy, ...rendered };
}

function renderTidy(
  overrides: Partial<React.ComponentProps<typeof LibraryTidySheet>> = {},
) {
  const onOpenLanguageFilter = vi.fn();
  const onClose = vi.fn();

  const rendered = render(
    <LibraryTidySheet
      sortMode="new"
      onSortChange={() => {}}
      quickFilter="all"
      quickFilters={[]}
      onQuickFilterChange={() => {}}
      viewMode="cards"
      onToggleView={() => {}}
      languageCount={3}
      languageFilter={[]}
      onOpenLanguageFilter={onOpenLanguageFilter}
      onOpenCollections={() => {}}
      unsorted={null}
      onOpenQuickSort={() => {}}
      onClose={onClose}
      {...overrides}
    />,
  );

  return { onOpenLanguageFilter, onClose, ...rendered };
}

beforeEach(() => {
  imageLookup.handleFile.mockReset();
  imageLookup.handleCapture.mockReset();
  imageLookup.openSearch.mockReset();
});

describe("the vocabulary camera key", () => {
  /*
   * Pressed, then waited for. The camera is a `next/dynamic` import as of
   * 2026-09-24 — it was sixteen files on this screen's first render for a
   * viewfinder behind a button — so it arrives a tick after the tap rather
   * than with the module. The key warms it on pointerdown, which is why a
   * reader does not experience that tick; these cases have to spell it out.
   */
  async function press() {
    const key = screen.getByRole("button", { name: "Scan" });
    fireEvent.pointerDown(key);
    fireEvent.click(key);
    /* findBy's default 1s is shorter than the first, cold import of that
       chunk under a full parallel run (1.96s measured on 2026-10-03), which
       failed the first case and passed the second, once it was warm. */
    await screen.findByRole("button", { name: "Capture photo" }, { timeout: 5000 });
  }

  it("opens this app's camera rather than the system picker", async () => {
    /*
     * This used to assert one inline file input, back when the key handed
     * straight to the platform sheet. It opens TargetCamera now — the same
     * camera the capture flow uses — so the field itself renders no picker
     * at all until the camera is up.
     */
    const { container } = renderSearch();

    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);

    await press();

    expect(
      screen.getByRole("button", { name: "Capture photo" }),
    ).toBeInTheDocument();
  });

  it("still reaches recognition from the photo library", async () => {
    renderSearch();

    await press();

    const picker = document.querySelector<HTMLInputElement>(
      'input[type="file"][accept="image/*"]',
    );
    const photo = new File(["photo"], "menu.jpg", { type: "image/jpeg" });

    fireEvent.change(picker!, { target: { files: [photo] } });

    expect(imageLookup.handleFile).toHaveBeenCalledWith(photo);
  });

  it("never links to the capture page", () => {
    // The key reads a photo in place; it does not navigate to a screen that
    // then opens a picker, which is what it used to do.
    const { container } = renderSearch();

    expect(container.querySelector('a[href^="/capture"]')).toBeNull();
    expect(screen.queryByLabelText("Identify from a photo")).toBeNull();
  });
});

describe("the Organize key", () => {
  it("reports the press", async () => {
    const { onOpenTidy } = renderSearch();

    await userEvent.click(screen.getByRole("button", { name: "Organize" }));

    expect(onOpenTidy).toHaveBeenCalledTimes(1);
  });
});

describe("the language row in Organize", () => {
  it("reports the press once the sheet has closed", async () => {
    const { onOpenLanguageFilter, onClose } = renderTidy();

    await userEvent.click(screen.getByRole("button", { name: /^Language/ }));

    await waitFor(() => expect(onOpenLanguageFilter).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("says which language is showing", () => {
    renderTidy({ languageFilter: ["fr"] });

    expect(screen.getByText("Français")).toBeInTheDocument();
  });

  it("says so when nothing is filtered", () => {
    renderTidy();

    expect(screen.getByText("All languages")).toBeInTheDocument();
  });

  it("is not there at all when the library speaks one language", () => {
    // A control that can only be set to the value it already has is furniture.
    renderTidy({ languageCount: 1 });

    expect(screen.queryByRole("button", { name: /^Language/ })).toBeNull();
  });
});

/* Chi, 2026-12-31: 快速分類. */
describe("the quick sort row in Organize", () => {
  it("says how many words there are to sort, and opens the page once the sheet has closed", async () => {
    const onOpenQuickSort = vi.fn();
    const { onClose } = renderTidy({ unsorted: 1018, onOpenQuickSort });

    await userEvent.click(screen.getByRole("button", { name: "Quick sort 1,018" }));

    await waitFor(() => expect(onOpenQuickSort).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays, without a number, while there are only words put aside", () => {
    renderTidy({ unsorted: 0 });
    expect(screen.getByRole("button", { name: "Quick sort" })).toBeInTheDocument();
  });

  it("is not there when there is nothing to sort", () => {
    renderTidy({ unsorted: null });
    expect(screen.queryByRole("button", { name: /Quick sort/ })).toBeNull();
  });
});

describe("the language filter sheet", () => {
  const counts = new Map<LanguageCode, number>([
    ["en", 62],
    ["fr", 24],
    ["it", 15],
  ]);

  it("lists every language the library holds, with its real count", () => {
    render(
      <LanguageFilterSheet
        open
        selected={[]}
        counts={counts}
        totalCount={101}
        onClose={() => {}}
        onChange={() => {}}
      />,
    );

    expect(screen.getByText("All languages")).toBeInTheDocument();
    expect(screen.getByText("101")).toBeInTheDocument();
    expect(screen.getByText("Français")).toBeInTheDocument();
    expect(screen.getByText("24")).toBeInTheDocument();
  });

  it("reports a choice as a list, and closes", async () => {
    const onChange = vi.fn();
    const onClose = vi.fn();

    render(
      <LanguageFilterSheet
        open
        selected={[]}
        counts={counts}
        totalCount={101}
        onClose={onClose}
        onChange={onChange}
      />,
    );

    await userEvent.click(screen.getByText("Français"));

    // A list, not a code: single-select is the interface, never the state.
    expect(onChange).toHaveBeenCalledWith(["fr"]);
    expect(onClose).toHaveBeenCalled();
  });

  it("clears back to every language", async () => {
    const onChange = vi.fn();

    render(
      <LanguageFilterSheet
        open
        selected={["fr"]}
        counts={counts}
        totalCount={101}
        onClose={() => {}}
        onChange={onChange}
      />,
    );

    await userEvent.click(screen.getByText("All languages"));

    expect(onChange).toHaveBeenCalledWith([]);
  });
});
