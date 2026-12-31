"use client";

import Link from "next/link";
import type { SpeechLanguage } from "@/lib/speech";
import {
  Check,
  Clock3,
  FolderPlus,
  Gift,
  Layers,
  Pencil,
  Send,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import useSheetMotion from "@/components/foundation/overlays/useSheetMotion";
import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";

import AppBadge from "@/components/ui/AppBadge";
import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import { languagePairSummary } from "@/components/vocabulary/detail/VocabularyLanguageSheet";
import AppButton from "@/components/ui/AppButton";
import PronunciationBlock from "@/components/pronunciation/PronunciationBlock";
import VocabularyCopyButton from "@/components/vocabulary/ui/VocabularyCopyButton";
import { getLanguage } from "@/lib/languages";
import { sortedAs } from "@/lib/review/quickSort";
import { getVocabularyCardSides } from "@/lib/vocabulary/cardSides";
import useTranslation from "@/hooks/i18n/useTranslation";
import { vocabularyImageUrl } from "@/lib/media/imageUrl";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { SpeakKey, SpokenText, WordByWordSwitch } from "@/components/speech/Spoken";
import { insertValues } from "@/lib/utils";
import { normalizePartOfSpeech } from "@/lib/vocabulary/partOfSpeech";
import type { VocabularyItem, VocabularyStatus } from "@/lib/types/app";
import { lazy, Suspense } from "react";

/* The word's other readings, when it has them — loaded when a card opens,
   not with the Vocabulary tab (tests/routeImportWeight.test.ts). */
const OtherReadings = lazy(() => import("@/components/pronunciation/OtherReadings"));
/* Report a problem (Chi, 2026-11-16: 回報問題), loaded with the sheet's other extras. */
const ReportProblem = lazy(() => import("@/components/reports/ReportProblem"));

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function SpeechRow({
  eyebrow,
  text,
  lang,
  size = "md",
  listenAriaLabel,
}: {
  eyebrow?: string;
  text: string;
  lang: SpeechLanguage;
  size?: "md" | "sm";
  listenAriaLabel: string;
}) {
  return (
    <div className="flex w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 text-left">
      <span className="min-w-0">
        {eyebrow && (
          <span className="block text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            {eyebrow}
          </span>
        )}
        <span
          className={`mt-0.5 block break-words ${
            size === "md" ? "text-[0.9375rem] font-medium" : "text-sm"
          } text-black`}
        >
          <SpokenText text={text} lang={lang} tapToStart />
        </span>
      </span>

      <SpeakKey
        text={text}
        lang={lang}
        label={listenAriaLabel}
        iconSize={13}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-ink-soft shadow-sm transition active:scale-90"
      />
    </div>
  );
}

export default function VocabularyDetailSheet({
  item,
  open,
  updating,
  onClose,
  onChangeStatus,
  onSendToPartner,
  shareCopied = false,
  onShare,
  onDelete,
  onOpenCollections,
  onEdit,
  onChangeLanguage,
  onSortAgain,
}: {
  item: VocabularyItem;
  open: boolean;
  updating: boolean;
  onClose: () => void;
  onChangeStatus: (status: VocabularyStatus) => void;
  onSendToPartner: () => void;
  /** The word was copied because there was no share sheet to hand it to. */
  shareCopied?: boolean;
  onShare: () => void;
  onDelete: () => void;
  onOpenCollections: () => void;
  onEdit: () => void;
  onChangeLanguage: () => void;
  /** Takes back what was said of the word in quick sort. */
  onSortAgain: () => void;
}) {
  const cardImage = vocabularyImageUrl(item);
  const { t, locale, language: interfaceLanguage } = useTranslation();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const sides = getVocabularyCardSides(item, learningLanguage, supportLanguage);
  const detail = t.vocabulary.detail;
  const sorted = sortedAs(item);
  const motion = useSheetMotion({ open, onClose });

  if (!motion.rendered) return null;

  return (
    <OverlayPortal>
      <div className="fixed inset-0 z-[80] flex items-end justify-center overflow-hidden overscroll-none">
      <button
        type="button"
        aria-label={detail.closeDetailsAriaLabel}
        onClick={motion.requestClose}
        className={`absolute inset-0 bg-black/35 backdrop-blur-[2px] ${motion.backdropClassName}`}
        {...motion.backdropProps}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label={insertValues(detail.dialogLabel, { word: item.word })}
        {...motion.panelProps}
        className={`${motion.panelClassName} relative z-10 max-h-[90dvh] w-full max-w-[640px] touch-pan-y overflow-y-auto overscroll-contain rounded-t-[32px] bg-surface px-4 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-sheet`}
      >
        <div
          className={`${motion.handleClassName} -mx-4 flex h-9 items-center justify-center`}
          {...motion.handleProps}
        >
          <span className="h-1.5 w-12 rounded-full bg-black/15" />
        </div>

        <div className="overflow-hidden rounded-[28px] bg-white shadow-md">
          {cardImage && (
            <div
              className="aspect-[16/10] w-full bg-cover bg-center"
              style={{ backgroundImage: `url(${cardImage})` }}
              role="img"
              aria-label={item.word}
            />
          )}

          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <AppBadge
                    tone={
                      item.status === "mastered"
                        ? "success"
                        : item.status === "learning"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {detail.levels[item.status]}
                  </AppBadge>
                  {item.part_of_speech && (
                    <AppBadge tone="neutral">
                      {detail.partOfSpeech[
                        normalizePartOfSpeech(item.part_of_speech)
                      ]}
                    </AppBadge>
                  )}

                  <LanguageOriginBadge language={sides.primary.language} />
                </div>

                <h2 className="mt-4 break-words text-[2.125rem] font-semibold leading-none tracking-[-0.05em]">
                  {sides.primary.text}
                </h2>
                <p className="mt-2 break-words text-[1.375rem] font-normal leading-tight text-ink-soft">
                  {sides.secondary.text}
                </p>

                <PronunciationBlock
                  entries={[
                    { text: sides.primary.text, language: sides.primary.language },
                    {
                      text: sides.secondary.text,
                      language: sides.secondary.language,
                    },
                  ]}
                  className="mt-3"
                />

                <Suspense fallback={null}>
                  <OtherReadings
                    className="mt-3"
                    text={sides.primary.text}
                    language={sides.primary.language}
                    partOfSpeech={item.part_of_speech}
                  />
                  <ReportProblem
                    surface="word"
                    itemKey={`${sides.primary.language}:${sides.primary.text}`}
                    quoted={`${sides.primary.text} — ${sides.secondary.text}`}
                    language={sides.primary.language}
                    className="-ml-2 mt-2"
                  />
                </Suspense>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <VocabularyCopyButton
                  text={sides.primary.text}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-white transition active:scale-90"
                />
                <button
                  type="button"
                  onClick={onEdit}
                  aria-label={detail.editWordAriaLabel}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-black/[0.055]"
                >
                  <Pencil size={17} strokeWidth={1.8} />
                </button>

                <button
                  type="button"
                  onClick={motion.requestClose}
                  aria-label={detail.closeAriaLabel}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-black/[0.055]"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {[sides.primary, sides.secondary].map((side) => (
                <SpeechRow
                  key={side.language}
                  eyebrow={getLanguage(side.language).endonym}
                  text={side.text}
                  lang={getLanguage(side.language).speechTag}
                  listenAriaLabel={insertValues(detail.listenAriaLabel, {
                    text: side.text,
                  })}
                />
              ))}
            </div>

            {(sides.primary.example || sides.secondary.example) && (
              <div className="mt-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-ink-faint">
                    {detail.example}
                  </p>
                  <WordByWordSwitch />
                </div>

                <div className="mt-2 space-y-2">
                  {[sides.primary, sides.secondary].map((side) =>
                    side.example ? (
                      <SpeechRow
                        key={`example-${side.language}`}
                        text={side.example}
                        lang={getLanguage(side.language).speechTag}
                        size="sm"
                        listenAriaLabel={insertValues(detail.listenAriaLabel, {
                          text: side.example,
                        })}
                      />
                    ) : null,
                  )}
                </div>
              </div>
            )}

            <div className="mt-5">
              <p className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-ink-faint">
                {detail.learningStatusLabel}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-[20px] bg-surface p-1.5">
                {(["new", "learning", "mastered"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    disabled={updating}
                    onClick={() => onChangeStatus(status)}
                    className={`min-h-[44px] rounded-[15px] px-2 text-[0.75rem] font-semibold transition disabled:opacity-40 ${
                      item.status === status
                        ? "bg-black text-white shadow-sm"
                        : "text-ink-soft"
                    }`}
                  >
                    {detail.levels[status]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 text-[0.75rem] text-ink-soft">
              <div className="flex items-center gap-2 rounded-[18px] bg-black/[0.035] p-3">
                <Clock3 size={15} />
                <span>
                  {insertValues(detail.addedLabel, {
                    date: formatDate(item.created_at, locale),
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-[18px] bg-black/[0.035] p-3">
                <Check size={15} />
                <span>
                  {insertValues(detail.confidenceLabel, {
                    confidence:
                      item.confidence === "high"
                        ? detail.confidenceHigh
                        : item.confidence === "low"
                          ? detail.confidenceLow
                          : detail.confidenceMedium,
                  })}
                </span>
              </div>
            </div>

            {/*
              The row's language identity, and the one door that changes it.

              It sits with the other facts about the row rather than with the
              actions, because that is what it mostly is: a statement of what
              this card is. The whole strip is the hit area, which is how a
              16px badge gets a 44pt target without a 44pt badge.
            */}
            <button
              type="button"
              onClick={onChangeLanguage}
              aria-label={insertValues(t.vocabulary.language.changeAriaLabel, {
                word: sides.primary.text || item.word,
              })}
              className="mt-2 flex min-h-[52px] w-full items-center gap-3 rounded-[18px] bg-black/[0.035] px-3 py-2.5 text-left transition active:scale-[0.99]"
            >
              <LanguageOriginBadge language={item.word_language} />

              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.75rem] text-ink-soft">
                  {languagePairSummary(
                    item.word_language,
                    item.translation_language,
                    t.vocabulary.language.savedAs,
                    interfaceLanguage,
                  )}
                </span>

                {item.needs_language_review ? (
                  <span className="mt-0.5 block text-[0.6875rem] font-semibold text-[var(--accent-amber-ink)]">
                    {t.vocabulary.language.unclear}
                  </span>
                ) : null}
              </span>

              <span className="shrink-0 text-[0.6875rem] font-semibold text-ink-soft">
                {t.vocabulary.language.change}
              </span>
            </button>

            {/* Never asked, but the reader has said how well they know it (Chi, 2026-12-31: 快速分類).
                Put aside, it comes out no more: this is the way back. */}
            {sorted ? (
              <button
                type="button"
                onClick={onSortAgain}
                data-word-sorted={sorted}
                className="mt-2 flex min-h-[52px] w-full items-center gap-3 rounded-[18px] bg-black/[0.035] px-3 py-2.5 text-left transition active:scale-[0.99]"
              >
                <Layers size={17} strokeWidth={1.8} aria-hidden="true" className="mx-1.5 shrink-0 text-ink-soft" />
                <span className="min-w-0 flex-1 text-[0.75rem] text-ink-soft">
                  <span className="font-semibold text-black">{t.quickSort.choices[sorted].label}</span>{` · ${t.quickSort.title}`}
                </span>{" "}
                <span className="shrink-0 text-[0.6875rem] font-semibold text-ink-soft">{t.quickSort.putBack}</span>
              </button>
            ) : null}

            <div className="mt-5 grid grid-cols-4 gap-2">
              <AppButton
                variant="secondary"
                size="icon"
                className="h-12 w-full"
                onClick={onOpenCollections}
                aria-label={detail.addToCollectionsAriaLabel}
              >
                <FolderPlus size={18} />
              </AppButton>

              <AppButton
                size="icon"
                className="h-12 w-full"
                onClick={onSendToPartner}
                aria-label={detail.sendToFriendAriaLabel}
              >
                <Send size={18} />
              </AppButton>

              <AppButton
                variant="secondary"
                size="icon"
                className="h-12 w-full"
                onClick={onShare}
                aria-label={
                  shareCopied ? detail.copiedAriaLabel : detail.shareWordAriaLabel
                }
              >
                {shareCopied ? <Check size={18} /> : <Share2 size={18} />}
              </AppButton>

              <AppButton
                variant="danger"
                size="icon"
                className="h-12 w-full"
                onClick={onDelete}
                aria-label={detail.deleteWordAriaLabel}
                data-act="delete"
              >
                <Trash2 size={18} data-act-icon="" />
              </AppButton>
            </div>

            {/* A public hello made from this word: components/hello/HelloEditor.tsx. */}
            <Link
              href={`/invitations/new?word=${encodeURIComponent(item.id)}`}
              className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[18px] border border-black/[0.08] bg-white text-[0.875rem] font-semibold text-ink-strong transition active:scale-[0.99]"
            >
              <Gift size={17} aria-hidden="true" />
              {t.hello.sendWithYumi}
            </Link>
          </div>
        </div>
      </section>
      </div>
    </OverlayPortal>
  );
}
