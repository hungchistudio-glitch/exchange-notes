"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";

import VocabularyMainContent from "@/components/vocabulary/sections/VocabularyMainContent";
import VocabularyOverlays from "@/components/vocabulary/sections/VocabularyOverlays";
import VocabularyList from "@/components/vocabulary/VocabularyList";

import { useLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import { warmTargetCamera } from "@/components/lexicon/LexiconImageMenu";
import useVocabularyController from "@/hooks/controllers/useVocabularyController";
import buildVocabularyHeroProps from "@/hooks/pages/builders/buildVocabularyHeroProps";
import buildVocabularySearchProps from "@/hooks/pages/builders/buildVocabularySearchProps";
import useVocabularySearchTracking from "@/hooks/useVocabularySearchTracking";
import useVisibleVocabularyItems from "@/hooks/useVisibleVocabularyItems";
import useVocabularyViewMode from "@/hooks/useVocabularyViewMode";

import { leftToSort, sortedRow } from "@/lib/review/quickSort";
import { recordInteraction } from "@/lib/vocabulary/helpers";
import { shareVocabularyItem } from "@/lib/vocabulary/share";
import {
  updateVocabularyFields,
  updateVocabularyLanguage,
} from "@/lib/vocabulary/repository";
import {
  correctedLanguageIdentity,
  relabelLanguage,
} from "@/lib/vocabulary/languageIdentity";
import type { LanguageCode } from "@/lib/languages";
import type { VocabularyItem } from "@/lib/types/app";
import type { VocabularyEditValues } from "@/components/vocabulary/detail/VocabularyEditModal";

/** Where Yumi's features lead from this page, and Daily Focus's review. */
export const FEATURE_PAGES = {
  review: "/review?from=vocabulary",
  pronunciation: "/pronunciation?from=vocabulary",
  collections: "/vocabulary/collections",
} as const;
/** Where Organize leads to sort the words never asked. */
const QUICK_SORT = "/review/sort?from=vocabulary";

type UseVocabularyPageOptions = {
  openAddWord?: boolean;
  addWordRequestId?: string;
  openWidgetWordId?: string;
  openWidgetWordRequestId?: string;
};

export default function useVocabularyPage({
  openAddWord = false,
  addWordRequestId,
  openWidgetWordId,
  openWidgetWordRequestId,
}: UseVocabularyPageOptions = {}) {
  const router = useRouter();
  const controller = useVocabularyController();

  /*
   * Looking a word up is not this screen's job any more.
   *
   * It owns the library — the list, the filters, the sort, the cards. The
   * question "what does this word mean" is asked the same way here as it is
   * from the dock or the home screen, and answered by the same sheet, so the
   * two can no longer give different answers about the same word.
   */
  const { openSearch } = useLexiconSearchSheet();

  /*
   * Which word the detail sheet is showing, not a copy of it.
   *
   * This held the item itself, and every action that changed a word then had
   * to remember to write the new version back here as well as into the
   * library — because the sheet was rendering from the copy, not from the
   * library. Two actions remembered. Changing the learning status did not,
   * so tapping New/Learning/Mastered wrote to the database and to the list
   * behind the sheet, and the sheet went on showing the status the word had
   * when it opened. It read as a control that did nothing.
   *
   * An id cannot go stale. The word is looked up below, so every change is
   * reflected by construction and no future action has to know about this.
   */
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [collectionsItem, setCollectionsItem] =
    useState<VocabularyItem | null>(null);
  const [editItem, setEditItem] = useState<VocabularyItem | null>(null);
  const [languageItem, setLanguageItem] = useState<VocabularyItem | null>(null);
  const [savingLanguage, setSavingLanguage] = useState(false);
  // Bumped every time a vocabulary card is opened, so Yumi can react with a
  // brief curious glance — a plain counter keeps the trigger self-contained
  // (no need to track *which* card, just "something happened").
  const [cardGlancePulse, setCardGlancePulse] = useState(0);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  // The word whose share just landed on the clipboard, for a moment. An
  // object rather than the id, so copying the same word again restarts it.
  const [shareCopied, setShareCopied] = useState<{ itemId: string } | null>(
    null,
  );
  const handledWidgetWordRequestRef = useRef<string | null>(null);
  const { viewMode, toggleViewMode } = useVocabularyViewMode();

  const {
    query,
    setQuery,
    quickFilter,
    setQuickFilter,
    languageFilter,
    setLanguageFilter,
    languageFilterOpen,
    setLanguageFilterOpen,
    sortMode,
    setSortMode,
    sortOpen,
    setSortOpen,
    filtersOpen,
    setFiltersOpen,
  } = controller.page;

  const {
    learningLanguage,
    loading,
    error,

    items,
    updateItem,

    filterSearch,
    setFilterSearch,
    alphabetizedItems,
    clearFilterSearch,
  } = controller;

  /*
   * The word the sheet is showing, as the library currently has it. Null once
   * it is gone — a deleted word closes its own sheet without anyone saying so.
   */
  const detailItem = useMemo(
    () =>
      detailItemId
        ? (items.find((item) => item.id === detailItemId) ?? null)
        : null,
    [detailItemId, items],
  );

  const {
    totalWords,
    learningWords,
    masteredWords,
    dailyGoal,
    dailyProgress,
    reviewStats,
    quickFilters,
    languageCounts,
  } = controller.stats;

  const { updatingId, changeStatus, deleteVocabularyItem } = controller.mutations;

  const {
    friendPickerItem,
    friends,
    friendsLoading,
    friendsError,
    sendingFriendId,
    handleSendToPartner,
    retryFriends,
    handleClosePicker,
    handlePickFriend,
  } = controller.friendPicker;

  /*
   * The widget's "add a word" shortcut, which is the same request as tapping
   * the dock's search key — so it opens the same sheet rather than a second
   * one that happens to live on this screen.
   */
  useEffect(() => {
    if (!openAddWord) return;

    openSearch();
  }, [addWordRequestId, openAddWord, openSearch]);

  useEffect(() => {
    if (!shareCopied) return;

    const timer = window.setTimeout(() => setShareCopied(null), 1600);
    return () => window.clearTimeout(timer);
  }, [shareCopied]);

  useEffect(() => {
    if (!openWidgetWordId || loading) return;

    const requestKey = `${openWidgetWordRequestId ?? "initial"}:${openWidgetWordId}`;

    if (handledWidgetWordRequestRef.current === requestKey) return;

    const matchingItem = items.find(
      (item) => item.id === openWidgetWordId,
    );

    if (!matchingItem) return;

    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      setQuery("");
      setQuickFilter("all");

      /*
       * The word, not the shelf it is on.
       *
       * This expanded the card in the list and scrolled to it, which is
       * where "open the saved word" landed you: the vocabulary page, with a
       * card open somewhere in it. Every caller of this link says the same
       * thing — the lexicon result card's "Open the saved word", the
       * Cosmic console, today's word, the search sheet, and the iOS widget —
       * and none of them mean "take me to the list".
       *
       * The card underneath still expands and still scrolls into view, so
       * closing the sheet leaves the reader on the word they were looking
       * at rather than at the top of the library.
       */
      setDetailItemId(matchingItem.id);
      setExpandedItemId(matchingItem.id);
      setCardGlancePulse((count) => count + 1);
      handledWidgetWordRequestRef.current = requestKey;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const card = document.getElementById(
            `vocabulary-card-${matchingItem.id}`,
          );
          card?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    loading,
    openWidgetWordId,
    openWidgetWordRequestId,
    setQuickFilter,
    setQuery,
    items,
  ]);

  useVocabularySearchTracking(items, query);

  const visibleItems = useVisibleVocabularyItems({
    items,
    query,
    quickFilter,
    languages: languageFilter,
    sortMode,
  });

  /**
   * Applies a language the reader has corrected by hand.
   *
   * The only path in the app that changes a saved row's language, and it
   * changes nothing else: the word, its translation, its examples and its
   * whole review history are carried through untouched. What moves is the
   * label — and the map key the headword sits under, which has to follow it
   * or the row goes on claiming the word is its own translation.
   */
  async function applyLanguageCorrection(
    item: VocabularyItem,
    language: LanguageCode,
  ) {
    if (savingLanguage) return;

    setSavingLanguage(true);

    try {
      const corrected = correctedLanguageIdentity(language, {
        translationLanguage: item.translation_language,
        pairAtCreation: item.language_pair_at_creation ?? {
          primary: item.word_language,
          secondary: item.translation_language,
        },
      });

      const fields = {
        word_language: corrected.termLanguage,
        translation_language: corrected.translationLanguage,
        language_source: corrected.source,
        language_confidence: corrected.confidence,
        needs_language_review: corrected.needsReview,
        texts: relabelLanguage(
          item.texts,
          item.word_language,
          corrected.termLanguage,
        ),
        examples: relabelLanguage(
          item.examples,
          item.word_language,
          corrected.termLanguage,
        ),
      };

      await updateVocabularyLanguage(item.id, fields);

      const next: VocabularyItem = {
        ...item,
        ...fields,
        language: corrected.termLanguage,
      };

      updateItem(next);
      setLanguageItem(null);
    } finally {
      setSavingLanguage(false);
    }
  }

  /**
   * Hands a query to the Universal Search.
   *
   * An empty string opens it blank, which is what the Yumi menu and the
   * empty states want; a word opens it already asking about that word, which
   * is what "I filtered my library and it is not in there" wants.
   */
  const openLexiconSearch = useCallback(
    (query: string) => {
      openSearch(query ? { query, autoSubmit: true } : undefined);
    },
    [openSearch],
  );

  const heroProps = buildVocabularyHeroProps({
    totalWords,
    learningWords,
    masteredWords,
    dailyGoal,
    dailyProgress,
    reviewStats,
  });

  const searchHasNoResults =
    query.trim().length > 0 && !loading && visibleItems.length === 0;

  /* Fetched while the sheet that leads there is read. */
  useEffect(() => {
    if (sortOpen) router.prefetch(QUICK_SORT);
  }, [sortOpen, router]);

  /* One destination, two doors: the search toolbar's folder button and the
     Command Halo's Collect node. Shared so they can never drift apart. */
  const openCollections = () => router.push(FEATURE_PAGES.collections);

  const yumiProps = {
    items,
    dailyGoal,
    dailyProgress,
    searchHasNoResults,
    cardGlancePulse,
    onStartReview: () => router.push(FEATURE_PAGES.review),
    onAddWord: () => openLexiconSearch(""),
    /* The search sheet opens straight onto its camera (Chi, 2026-12-05): a
       read is looked up over the library, a cancel closes both. */
    onOpenCamera: () => openSearch({ camera: true }),
    /* Nothing saved yet: Review is answered by Yumi in place. */
    needsFirstWord: !loading && items.length === 0,
    wordsLoading: loading,
    /*
     * The Pronunciation Lab's only other entry point is on the standard home
     * screen (see PronunciationHub), so before the Command Halo carried it,
     * switching to Cosmic Mode hid a whole room. Same destination, second
     * door — not a second lab.
     */
    onOpenPronunciation: () => router.push(FEATURE_PAGES.pronunciation),
    onOpenCollections: openCollections,
    /* The halo is open: fetch its pages now, so the one chosen lands while
       its key is in the air (lib/motion/featureFlight.ts). */
    onPrefetchFeatures: () => {
      for (const href of Object.values(FEATURE_PAGES)) router.prefetch(href);
      warmTargetCamera();
    },
  };

  const searchProps = buildVocabularySearchProps({
    totalWords,
    learningWords,
    masteredWords,
    query,
    quickFilter,
    quickFilters,
    visibleCount: visibleItems.length,
    sortMode,
    setQuery: (value: string) => {
      setExpandedItemId(null);
      setQuery(value);
    },
    setSortOpen,
    languageFilter,
  });

  /*
   * These two were written inline in the object below, which meant a new
   * function identity on every render of this hook — and this hook re-renders
   * for every mood tick Yumi has, every keystroke in the search field and
   * every card glance. `VocabularyCard` is wrapped in `memo`, so those two
   * props were the reason it had never once skipped a render: at 300 words a
   * re-render with nothing changed cost ~958ms and rebuilt all 300 cards.
   */
  const openDetail = useCallback((item: VocabularyItem) => {
    setDetailItemId(item.id);
    setCardGlancePulse((count) => count + 1);
  }, []);

  const toggleExpanded = useCallback((item: VocabularyItem) => {
    setExpandedItemId((current) => (current === item.id ? null : item.id));
    setCardGlancePulse((count) => count + 1);
  }, []);

  /*
   * And the object itself, for the same reason one level up: `VocabularyList`
   * is also wrapped in `memo`, and a fresh props object defeated that before
   * the cards were ever reached. Everything it depends on is already stable —
   * `visibleItems` is memoised, and the mutations come from useCallback — so
   * this genuinely holds still between renders now.
   */
  const listProps = useMemo(
    () =>
      ({
        loading,
        totalItemCount: totalWords,
        items: visibleItems,
        query,
        updatingId,
        expandedItemId,
        viewMode,
        languageFilter,
        onLookUpQuery: openLexiconSearch,
        onChangeStatus: changeStatus,
        onDeleteItem: deleteVocabularyItem,
        onOpenDetail: openDetail,
        onToggleExpanded: toggleExpanded,
        onOpenCollections: setCollectionsItem,
        onSendToPartner: handleSendToPartner,
        onInteract: recordInteraction,
      }) satisfies ComponentProps<typeof VocabularyList>,
    [
      loading,
      totalWords,
      visibleItems,
      query,
      updatingId,
      expandedItemId,
      viewMode,
      languageFilter,
      openLexiconSearch,
      changeStatus,
      deleteVocabularyItem,
      openDetail,
      toggleExpanded,
      setCollectionsItem,
      handleSendToPartner,
    ],
  );

  const mainContentProps = {
    error,
    searchProps,
    listProps,
  } satisfies ComponentProps<typeof VocabularyMainContent>;

  const overlaysProps = {
    /* Organize: status, sort, view, language and collections, behind the
       one key under the search field (Chi, 2026-12-05). */
    sortOpen,
    sortProps: {
      sortMode,
      onSortChange: setSortMode,
      quickFilter,
      quickFilters,
      onQuickFilterChange: (value) => {
        setExpandedItemId(null);
        setQuickFilter(value);
      },
      viewMode,
      onToggleView: toggleViewMode,
      languageCount: languageCounts.size,
      languageFilter,
      onOpenLanguageFilter: () => setLanguageFilterOpen(true),
      onOpenCollections: openCollections,
      unsorted: sortOpen ? leftToSort(items) : null,
      onOpenQuickSort: () => router.push(QUICK_SORT),
      onClose: () => setSortOpen(false),
    },

    filtersOpen,
    filterProps: {
      items: alphabetizedItems,
      search: filterSearch,
      onSearchChange: setFilterSearch,

      onClose: () => {
        setFiltersOpen(false);
        clearFilterSearch();
      },

      onSelect: (item) => {
        setQuery(item.word);
        setFiltersOpen(false);
        clearFilterSearch();
      },
    },

    friendPickerOpen: Boolean(friendPickerItem),
    friendPickerProps: {
      friends,
      loading: friendsLoading,
      errorMessage: friendsError,
      sendingFriendId,
      onClose: handleClosePicker,
      onPick: handlePickFriend,
      onRetry: retryFriends,
    },

    detailItem,
    detailProps: {
      updating: detailItem ? updatingId === detailItem.id : false,
      onClose: () => setDetailItemId(null),
      onChangeStatus: (status) => {
        if (detailItem) void changeStatus(detailItem, status);
      },
      onSendToPartner: () => {
        if (detailItem) void handleSendToPartner(detailItem);
      },
      shareCopied: detailItem ? shareCopied?.itemId === detailItem.id : false,
      onShare: () => {
        if (!detailItem) return;

        const itemId = detailItem.id;

        void shareVocabularyItem(detailItem).then((result) => {
          if (result === "copied") setShareCopied({ itemId });
        });
      },
      onDelete: () => {
        if (detailItem) {
          void deleteVocabularyItem(detailItem);
          setDetailItemId(null);
        }
      },
      onOpenCollections: () => {
        if (detailItem) setCollectionsItem(detailItem);
      },
      onEdit: () => {
        if (detailItem) setEditItem(detailItem);
      },
      onChangeLanguage: () => {
        if (detailItem) setLanguageItem(detailItem);
      },
      onSortAgain: () => {
        if (!detailItem) return;
        const now = Math.max(Date.now(), (Date.parse(detailItem.sorted_at ?? "") || 0) + 1);
        // Only a word that was sorted has this key: how one is saved comes with the press.
        void import("@/lib/review/saveSort")
          .then(({ saveSort }) => saveSort(detailItem.id, null, now))
          .then((kept) => {
            if (kept) updateItem(sortedRow(detailItem, null, now));
          }, () => undefined);
      },
    },

    collectionsItem,
    onCloseCollections: () => setCollectionsItem(null),

    languageFilterOpen,
    languageFilterProps: {
      open: languageFilterOpen,
      selected: languageFilter,
      counts: languageCounts,
      totalCount: totalWords,
      onClose: () => setLanguageFilterOpen(false),
      onChange: (languages) => {
        setExpandedItemId(null);
        setLanguageFilter(languages);
      },
    },

    languageItem,
    languageSheetProps: languageItem
      ? {
          open: true,
          word: languageItem.word,
          current: languageItem.word_language,
          saving: savingLanguage,
          onClose: () => setLanguageItem(null),
          onSelect: (language) => {
            void applyLanguageCorrection(languageItem, language);
          },
        }
      : null,

    editItem,
    editProps: editItem
      ? {
          open: true,
          item: editItem,
          onClose: () => setEditItem(null),
          onSave: async (values: VocabularyEditValues) => {
            const updated = await updateVocabularyFields(
              editItem.id,
              values,
              editItem,
            );
            updateItem(updated as VocabularyItem);
          },
        }
      : null,
  } satisfies ComponentProps<typeof VocabularyOverlays>;

  /*
   * Whether anything in the overlay tree is open.
   *
   * Computed here, beside the props themselves, rather than in the page —
   * which used to re-derive it by listing the overlays it knew about. That
   * list had to be kept in step with this object by hand and nothing checked
   * it, so adding the language filter mounted no sheet at all: the state flipped,
   * the gate did not know to look at it, and the button appeared dead.
   *
   * Every open-ness signal in overlaysProps is read here. A new overlay added
   * above is a new line here, in the same file, a few lines away.
   *
   * It cannot live with VocabularyOverlays, which would couple it to the prop
   * type even more tightly: that module is loaded on demand precisely so its
   * sheets are not in the first bundle, and importing a predicate out of it
   * would pull the whole tree back in — defeating the gate it feeds.
   */
  const overlaysOpen =
    overlaysProps.sortOpen ||
    overlaysProps.filtersOpen ||
    overlaysProps.languageFilterOpen ||
    overlaysProps.friendPickerOpen ||
    Boolean(overlaysProps.detailItem) ||
    Boolean(overlaysProps.languageItem) ||
    Boolean(overlaysProps.collectionsItem) ||
    Boolean(overlaysProps.editItem);

  return {
    heroProps,
    yumiProps,
    mainContentProps,
    overlaysProps,
    overlaysOpen,
    learningLanguage,
  };
}
