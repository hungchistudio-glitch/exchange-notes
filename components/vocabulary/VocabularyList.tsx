"use client";

import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  BookOpen,
  FolderPlus,
  LoaderCircle,
  Search,
  SearchX,
  Trash2,
} from "lucide-react";

import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import { EmptyState } from "@/components/foundation-legacy";
import { getLanguageName, type LanguageCode } from "@/lib/languages";
import { insertValues } from "@/lib/utils";
import SwipeActionRow from "@/components/foundation/interaction/SwipeActionRow";
import VocabularyCard from "@/components/vocabulary/VocabularyCard";
import useTranslation from "@/hooks/i18n/useTranslation";
import type {
  VocabularyItem,
  VocabularyStatus,
} from "@/lib/types/app";
import type { VocabularyViewMode } from "@/lib/vocabulary/viewMode";
import { fillLanguage } from "@/lib/i18n/format";



type CardInteraction = Parameters<
  NonNullable<ComponentProps<typeof VocabularyCard>["onInteract"]>
>[1];

type VocabularyListProps = {
  loading: boolean;
  totalItemCount: number;
  items: VocabularyItem[];
  query: string;
  updatingId: string | null;
  expandedItemId: string | null;
  viewMode: VocabularyViewMode;
  /** Which languages the list is limited to. Empty means all of them. */
  languageFilter: readonly LanguageCode[];
  /**
   * Hands a query to the Universal Search.
   *
   * This list used to look the word up itself and render the answer inline,
   * which meant the vocabulary screen carried a second copy of the result
   * card, the save button and the duplicate check — three things that could
   * disagree with the sheet showing the same word one tap away. It hands over
   * now, and the one sheet answers.
   *
   * An empty string opens the search with nothing in it, for the two empty
   * states where there is no query yet.
   */
  onLookUpQuery: (query: string) => void;
  onChangeStatus: (
    item: VocabularyItem,
    status: VocabularyStatus,
  ) => void | Promise<void>;
  onDeleteItem: (item: VocabularyItem) => void | Promise<void>;
  onOpenDetail: (item: VocabularyItem) => void;
  onToggleExpanded: (item: VocabularyItem) => void;
  onOpenCollections: (item: VocabularyItem) => void;
  onSendToPartner: (item: VocabularyItem) => void;
  onInteract: (item: VocabularyItem, type: CardInteraction) => void;
};

function VocabularyList({
  loading,
  totalItemCount,
  items,
  query,
  updatingId,
  expandedItemId,
  viewMode,
  languageFilter,
  onLookUpQuery,
  onChangeStatus,
  onDeleteItem,
  onOpenDetail,
  onToggleExpanded,
  onOpenCollections,
  onSendToPartner,
  onInteract,
}: VocabularyListProps) {
  const trimmedQuery = query.trim();
  const { t, language: interfaceLanguage } = useTranslation();
  const lookup = t.vocabulary.lookup;

  /* The way out of every empty state on this screen: one button, one sheet. */
  const searchAction = (query: string) => (
    <button
      type="button"
      onClick={() => onLookUpQuery(query)}
      className="mx-auto flex h-12 w-full max-w-sm items-center justify-center gap-2 rounded-full bg-black px-5 text-[0.8125rem] font-semibold text-white transition active:scale-[0.99]"
    >
      <Search size={15} strokeWidth={2} aria-hidden="true" />
      {query
        ? insertValues(lookup.lookUpWord, { word: query })
        : t.lexicon.open}
    </button>
  );

  if (loading) {
    return (
      <section
        aria-label={t.vocabulary.search.loadingVocabulary}
        aria-live="polite"
        className="mt-6 flex min-h-40 items-center justify-center rounded-[24px] bg-white shadow-md"
      >
        <div className="flex flex-col items-center gap-3 text-ink-faint">
          <LoaderCircle
            className="animate-spin"
            size={24}
            strokeWidth={1.8}
          />
          <span className="text-[0.75rem] font-medium">
            {t.vocabulary.search.loadingVocabulary}
          </span>
        </div>
      </section>
    );
  }

  if (totalItemCount === 0) {
    return (
      <EmptyState
        className="mt-6 rounded-[24px] py-8 shadow-md"
        icon={<Search size={23} strokeWidth={1.7} />}
        title={t.vocabulary.search.firstWordTitle}
        description={t.vocabulary.search.firstWordDescription}
        /* The camera used to be the only way out of an empty library, which
           made the first word conditional on having something to photograph.
           The search takes any of the four inputs, the camera among them. */
        action={searchAction("")}
      />
    );
  }

  /*
   * A language filter with nothing behind it gets its own answer.
   *
   * The generic "no words yet" is wrong here and misleading with it: the
   * library is not empty, this corner of it is, and the reader chose the
   * corner. Naming the language is the difference between "you have nothing"
   * and "you have nothing in Italian yet".
   *
   * Only when nothing else is narrowing the list. With a search term or a
   * status chip also active, the language is one of several reasons for the
   * emptiness and singling it out would be a guess.
   */
  if (items.length === 0 && languageFilter.length === 1 && !trimmedQuery) {
    const languageName = getLanguageName(languageFilter[0], interfaceLanguage);

    return (
      <div className="mt-6">
        <EmptyState
          className="rounded-[24px] py-8 shadow-md"
          icon={<LanguageOriginBadge language={languageFilter[0]} />}
          title={fillLanguage(t.vocabulary.language.emptyTitle, languageName, interfaceLanguage)}
          description={fillLanguage(t.vocabulary.language.emptyDescription, languageName, interfaceLanguage)}
          action={searchAction("")}
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState
          className="rounded-[24px] py-8 shadow-md"
          icon={
            trimmedQuery ? (
              <SearchX size={22} strokeWidth={1.7} />
            ) : (
              <BookOpen size={22} strokeWidth={1.7} />
            )
          }
          title={
            trimmedQuery
              ? lookup.unsavedTitle
              : lookup.noMatchingTitle
          }
          description={
            trimmedQuery
              ? lookup.unsavedDescription
              : lookup.noMatchingDescription
          }
          action={trimmedQuery ? searchAction(trimmedQuery) : undefined}
        />
      </div>
    );
  }

  return (
    <VirtualWordList
      label={t.vocabulary.search.yourWords}
      items={items}
      viewMode={viewMode}
      renderRow={(item) => (
        <SwipeActionRow
          disabled={updatingId === item.id}
          trailingAction={{
            label: t.vocabulary.detail.deleteWordAriaLabel,
            icon: <Trash2 size={22} strokeWidth={1.8} />,
            onAction: () => onDeleteItem(item),
          }}
          leadingAction={{
            label: t.vocabulary.detail.addToCollectionsAriaLabel,
            icon: <FolderPlus size={22} strokeWidth={1.8} />,
            onAction: () => onOpenCollections(item),
          }}
        >
          <VocabularyCard
            item={item}
            updating={updatingId === item.id}
            expanded={expandedItemId === item.id}
            viewMode={viewMode}
            onChangeStatus={onChangeStatus}
            onSendToPartner={onSendToPartner}
            onOpenDetail={onOpenDetail}
            onToggleExpanded={onToggleExpanded}
            onInteract={onInteract}
          />
        </SwipeActionRow>
      )}
    />
  );
}

/*
 * Only the rows on screen exist.
 *
 * The list rendered every word: 300 of them was 24,001 DOM nodes and a 2.5s
 * first render, and this is a library meant to grow into the thousands. The
 * rows are absolutely positioned against a spacer the height of the whole
 * list, so the scrollbar still describes the real thing.
 *
 * Heights are measured rather than assumed. A card is a different height
 * compact than detailed, and different again while expanded, so the estimate
 * below only has to be close enough to place the first frame — every row that
 * renders reports its real height back and the positions settle.
 */
const ROW_GAP: Record<VocabularyViewMode, number> = { compact: 8, cards: 12 };

/* =========================================================
   What a row is, before anybody has measured one

   ── These were half the real number, and it showed ─────────────────────

   Measured on production 2026-09-24, a 375px viewport, every row in a
   21-word library measured after scrolling the whole list:

     compact   125px, all twenty-one identical
     cards     299px for seventeen of them, 485px for four

   The estimates here were 76 + 8 and 132 + 12 — 84 and 144 against 125 and
   299. Cards were out by a factor of 2.1.

   An estimate that low is not a rounding error, because the virtualiser
   places every unmeasured row with it and corrects as each one reports its
   real height. Frame times through one scroll of the same list, same
   session, cards mode:

     cold (first scroll after load)    longest frame  616.3 ms
     warm (the same scroll again)      longest frame   17.7 ms

   Nothing about the second pass is cheaper except that the heights are
   already known. And while that first pass ran, the list grew 1,973px
   underneath the reader's thumb — the scrollbar and everything below the
   row being measured moving as it settled. Compact, whose rows are all
   exactly the same height, never stutters at all: its longest frame across
   two seconds of scrolling is 17.8ms.

   ── What these numbers are, and are not ────────────────────────────────

   They are the median measured row, gap included, minus the gap this file
   adds back. They are a placement hint and nothing else: every row still
   reports its real height and still corrects. What changes is that the
   correction is now small enough not to cascade.

   They are also one device at one width with one reader's words, and row
   height depends on both. If this stutters again on a much wider screen or
   a library full of long examples, the answer is not a bigger constant —
   it is to seed the estimate from `getTotalSize() / count` of the last time
   this list was measured, which costs no layout read and converges on
   whatever that reader's rows actually are.
   ========================================================= */
const ROW_ESTIMATE: Record<VocabularyViewMode, number> = {
  compact: 117,
  cards: 287,
};

/*
 * Enough to cover a tall phone before anything has been measured.
 *
 * This was a flat twelve, on the grounds that there is nothing to calculate
 * from yet — the viewport has not been found, which is the whole reason
 * this pass exists. True of the viewport; not true of the row. Twelve is
 * about a screen and a half of compact rows and nearly four screens of
 * cards, so the mode that costs the most to build was the one building the
 * most of it, for a pass a reader is not supposed to see.
 *
 * Measured against the estimate instead, with a tall phone as the target
 * and a floor of six so a short list still fills the screen if this pass
 * ever is seen. At the numbers above that is twelve compact rows — exactly
 * what it was — and six cards instead of twelve.
 */
const FIRST_PAINT_VIEWPORT = 1000;

/** Rows built either side of the screen once the page has arrived. */
const WARM_OVERSCAN = 8;
/** The library's arrival, from its stage letting go to its last card. */
const ARRIVAL_MS = 1_600;

/** How far down its scroller an element starts, scrolled or not. */
function offsetIn(element: Element, scroller: HTMLElement) {
  return (
    element.getBoundingClientRect().top -
    scroller.getBoundingClientRect().top +
    scroller.scrollTop
  );
}

function firstPaintRows(estimatedRowHeight: number) {
  return Math.max(6, Math.ceil((FIRST_PAINT_VIEWPORT * 1.5) / estimatedRowHeight));
}

/*
 * The first pass's rows: none inside the app's scroller, where the next
 * pass (before any paint) builds exactly the rows on the screen; a screenful
 * elsewhere, as before. On the server there is no document, and no words.
 */
function firstRows(estimatedRowHeight: number) {
  if (typeof document !== "undefined" && document.querySelector("[data-app-scroll-viewport]")) return 0;
  return firstPaintRows(estimatedRowHeight);
}

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

function VirtualWordList({
  label,
  items,
  viewMode,
  renderRow,
}: {
  label: string;
  items: VocabularyItem[];
  viewMode: VocabularyViewMode;
  renderRow: (item: VocabularyItem) => ReactNode;
}) {
  const sectionRef = useRef<HTMLElement>(null);

  /*
   * Three answers, not two: undefined is "not looked yet", null is "looked
   * and there is no scroller", an element is the scroller.
   *
   * This was a plain `HTMLElement | null` starting at null, and null carried
   * both meanings at once — so the first render of every visit took the
   * no-scroller branch below and built every word in the library, which the
   * layout effect then threw away one render later. The list scrolled
   * beautifully and took seconds to arrive, because virtualisation only ever
   * applied from the second render onwards. Arriving is the common case.
   */
  const [scrollElement, setScrollElement] = useState<
    HTMLElement | null | undefined
  >(undefined);

  /*
   * Where the list starts in the scroller, for the virtualiser (2026-12-04).
   *
   * It was never told, so it took the list to start at the top of the
   * scroller: in the library, under Yumi, today's focus, the word book and
   * the search, about a thousand pixels down, it counted the first seven
   * rows as on the screen and built them with eight more, fifteen rows
   * nobody could see, in the middle of the page's arrival (Chi, 2026-12-04:
   * the library 卡卡的 on the iPhone).
   */
  const [margin, setMargin] = useState(0);

  /*
   * The app's one scroller, found by walking up rather than threaded down.
   * AppViewport marks it deliberately — see data-app-scroll-viewport there.
   * Layout effect so it is known before the first paint and the reader never
   * sees the placeholder below.
   */
  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const scroller = section?.closest<HTMLElement>("[data-app-scroll-viewport]") ?? null;
    // Where the list starts, known with the scroller (below), so the first
    // rows built are the right ones.
    if (section && scroller) setMargin(offsetIn(section, scroller));
    setScrollElement(scroller);
  }, []);

  const gap = ROW_GAP[viewMode];
  const estimatedRowHeight = ROW_ESTIMATE[viewMode] + gap;

  /*
   * Rows off the screen are built once the page has arrived, not while it
   * arrives: until then only what is on the screen (and a row either side),
   * then enough either side that a fast flick does not outrun the render.
   * The library's arrival holds its page under `data-stones` and plays for
   * about a second and a half once it lets go; the reader sees no
   * difference, and by the time they scroll the rows are there.
   */
  const [ahead, setAhead] = useState(1);
  useEffect(() => {
    if (!scrollElement) return;
    const run = window as Window & {
      requestIdleCallback?: (run: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    let timer = 0;
    let idle = 0;
    const warm = () => setAhead(WARM_OVERSCAN);
    const later = () => {
      timer = window.setTimeout(() => {
        if (run.requestIdleCallback) idle = run.requestIdleCallback(warm, { timeout: 1_000 });
        else warm();
      }, ARRIVAL_MS);
    };
    const stage = sectionRef.current?.closest("[data-stones]");
    let watch: MutationObserver | null = null;
    if (stage && typeof MutationObserver === "function") {
      watch = new MutationObserver(() => {
        if (stage.hasAttribute("data-stones")) return;
        watch?.disconnect();
        later();
      });
      watch.observe(stage, { attributes: true, attributeFilter: ["data-stones"] });
    } else {
      later();
    }
    return () => {
      watch?.disconnect();
      window.clearTimeout(timer);
      if (idle) run.cancelIdleCallback?.(idle);
    };
  }, [scrollElement]);

  /*
   * Kept current as what is above the list grows or shrinks. A resize
   * observer's callback comes after layout, so the reads cost none.
   */
  useEffect(() => {
    const section = sectionRef.current;
    if (!scrollElement || !section || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => {
      const top = offsetIn(section, scrollElement);
      setMargin((last) => (Math.abs(last - top) < 1 ? last : top));
    });
    if (section.parentElement) observer.observe(section.parentElement);
    if (scrollElement.firstElementChild) observer.observe(scrollElement.firstElementChild);
    return () => observer.disconnect();
  }, [scrollElement]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollElement ?? null,
    estimateSize: () => estimatedRowHeight,
    getItemKey: (index) => items[index].id,
    overscan: ahead,
    scrollMargin: margin,
  });

  /*
   * Switching view mode throws the measurements away.
   *
   * The virtualiser remembers the height it measured for every row, keyed by
   * the word's id — and the id does not change when the reader switches
   * between compact and cards. So every row it had already measured kept its
   * compact height while rendering as a card: the spacer was sized for the
   * wrong list, rows overlapped or left gaps, and the scroll position pointed
   * somewhere else entirely. Only the handful of rows on screen corrected
   * themselves, because only those re-measure.
   *
   * `measure()` drops the cache so every row is re-derived from the estimate
   * for the mode it is actually in, and re-measured as it comes into view.
   * A layout effect, so it happens before the browser paints the new mode.
   */
  useIsomorphicLayoutEffect(() => {
    virtualizer.measure();
  }, [virtualizer, viewMode]);

  /*
   * The first render, before anything has been measured.
   *
   * A screenful of real rows, laid out exactly as the virtualiser will lay
   * them out, against a spacer the height of the whole list. The scroller is
   * found in the layout effect above and React flushes that before the
   * browser paints, so this pass is normally never seen — but "normally" is
   * not a thing worth promising a reader about whether their words are on
   * screen, and a dozen rows costs nothing to be sure.
   *
   * This branch used to render *every* row, which is why arriving at a large
   * library took seconds: virtualisation only ever applied from the second
   * render onwards, so every visit paid for the whole list and then threw it
   * away. 2,000 words built 188,003 DOM nodes to show twelve.
   *
   * Not where it is a page's own list in the app's scroller, which is known
   * before this pass is painted (2026-12-04): the words come from the device,
   * never the server, and the virtualiser below builds only the rows on the
   * screen, so a dozen built here were a dozen thrown away as the library
   * arrived. `firstRows` says how many.
   */
  if (scrollElement === undefined) {
    return (
      <section ref={sectionRef} aria-label={label} className="mt-5">
        <div
          style={{
            height: items.length * estimatedRowHeight,
            position: "relative",
          }}
        >
          {items.slice(0, firstRows(estimatedRowHeight)).map((item, index) => (
            <div
              key={item.id}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${index * estimatedRowHeight}px)`,
                paddingBottom: gap,
              }}
            >
              {renderRow(item)}
            </div>
          ))}
        </div>
      </section>
    );
  }

  /*
   * No scroller found — a test, or this list mounted somewhere without the
   * app frame around it. Render the lot rather than render nothing: the
   * failure mode has to be "slow", never "the reader's words are missing".
   */
  if (scrollElement === null) {
    return (
      <section
        ref={sectionRef}
        aria-label={label}
        className={viewMode === "compact" ? "mt-5 space-y-2" : "mt-5 space-y-3"}
      >
        {items.map((item) => (
          <div key={item.id}>{renderRow(item)}</div>
        ))}
      </section>
    );
  }

  return (
    <section ref={sectionRef} aria-label={label} className="mt-5">
      <div
        style={{ height: virtualizer.getTotalSize(), position: "relative" }}
      >
        {virtualizer.getVirtualItems().map((row) => {
          const item = items[row.index];

          return (
            <div
              key={row.key}
              data-index={row.index}
              ref={virtualizer.measureElement}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${row.start - margin}px)`,
                paddingBottom: gap,
              }}
            >
              {renderRow(item)}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default memo(VocabularyList);
