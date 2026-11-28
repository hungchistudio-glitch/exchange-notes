"use client";

import ComprehensionGauge from "@/components/discover/ComprehensionGauge";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import Image from "next/image";

import { DISCOVER_COLORS, categoryAccent, type DailyNewsCard } from "./types";

type CompactStoryRowProps = {
  card: DailyNewsCard;
  categoryText: string;
  formattedTime: string;
  isLast: boolean;
  showThumbnail: boolean;
  onOpen: () => void;
};

export default function CompactStoryRow({
  card,
  categoryText,
  formattedTime,
  isLast,
  showThumbnail,
  onOpen,
}: CompactStoryRowProps) {
  const { pair } = useDisplayLanguages();
  const { t } = useTranslation();
  /*
   * The two languages the reader chose, and only those. A card that cannot
   * lead in the language being learned is filtered out upstream rather than
   * shown in a language nobody asked for.
   */
  const [primaryLanguage, secondaryLanguage] = pair;

  const accent = categoryAccent(card.category);
  const hasThumbnail = showThumbnail && Boolean(card.imageUrl);

  return (
    <button
      type="button"
      onClick={onOpen}
      data-liquid-option=""
      data-wind-part="medium"
      className="block w-full py-[18px] text-left transition active:opacity-70"
      style={
        isLast
          ? undefined
          : { borderBottom: `1px solid ${DISCOVER_COLORS.dividerSoft}` }
      }
    >
      <div className={hasThumbnail ? "flex items-start gap-3" : undefined}>
        {showThumbnail && card.imageUrl ? (
          // ~38/62 split — thumbnail carries some of the context, so these
          // rows skip the summary line entirely (see the text column below).
          // width/height are the rendered size: the row is a fixed 108x84, so
          // the optimizer can serve exactly that instead of a full-size
          // Guardian thumbnail scaled down in the browser.
          <Image
            src={card.imageUrl}
            alt=""
            width={108}
            height={84}
            loading="lazy"
            onLoad={(event) => {
              event.currentTarget.style.opacity = "1";
            }}
            className="h-[84px] w-[108px] shrink-0 rounded-[15px] object-cover opacity-0 transition-opacity duration-500"
            style={{ backgroundColor: DISCOVER_COLORS.dividerSoft }}
          />
        ) : null}

        <div className="min-w-0 flex-1">
          <div data-wind-part="light" className="flex items-center gap-2">
            <span
              className="rounded-full px-2 py-[3px] text-[0.6875rem] font-semibold"
              style={{ color: accent, backgroundColor: `${accent}17` }}
            >
              {categoryText}
            </span>

            <span
              className="text-[0.65625rem]"
              style={{ color: DISCOVER_COLORS.textSecondary }}
            >
              {formattedTime}
            </span>

            <ComprehensionGauge
              text={`${card.titles[primaryLanguage] ?? ""} ${card.summaries[primaryLanguage] ?? ""}`}
              language={primaryLanguage}
              copy={t.discover.comprehension}
              size="sm"
            />
          </div>

          <h3
            data-wind-text=""
            className={`text-[1.0625rem] font-semibold leading-[1.35] tracking-[-0.01em] ${
              hasThumbnail ? "mt-1.5 line-clamp-2" : "mt-2"
            }`}
            style={{ color: DISCOVER_COLORS.text }}
          >
            {(card.titles[primaryLanguage] ?? "")}
          </h3>

          <p
            data-wind-text=""
            className="mt-0.5 line-clamp-1 text-[0.875rem] leading-[1.5]"
            style={{ color: DISCOVER_COLORS.textSecondary }}
          >
            {(card.titles[secondaryLanguage] ?? "")}
          </p>

          {hasThumbnail ? null : (
            <p
              className="mt-1.5 line-clamp-1 text-[0.84375rem] leading-[1.5]"
              style={{ color: DISCOVER_COLORS.textSecondary }}
            >
              {(card.summaries[primaryLanguage] ?? "")}
            </p>
          )}
        </div>
      </div>
    </button>
  );
}
