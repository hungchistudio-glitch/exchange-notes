"use client";

import { ArrowUpRight, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill, plural } from "@/lib/i18n/format";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { scopeParam, scopedReviewCount, type ReviewScope } from "@/lib/review/scope";
import type { VocabularyCategory, VocabularyItem } from "@/lib/types/app";
import type { WordSides } from "@/lib/vocabulary/wordSides";

import styles from "./WordSculpture.module.css";

/* =========================================================
   The word chosen on Word Yumi, as real text, not the stage's picture of
   it: its two languages, its reading (SpokenText draws furigana and the
   rest), its part of speech and example when it has them (a plain "none
   yet" when it does not), its status, and a key to review its group.
   ========================================================= */

type Rows = {
  collections: Array<{ id: string; name: string; emoji: string | null }>;
  members: Array<{ collection_id: string; vocabulary_item_id: string }>;
};

type Group = { key: string; name: string; scope: ReviewScope; members: Set<string> | null };

const named = (group: { name: string; emoji?: string | null }) => `${group.emoji ? `${group.emoji} ` : ""}${group.name}`;

/** Its groups: each of its collections, or its kind when it has none. */
function groupsOf(item: VocabularyItem, rows: Rows | null, kinds: Record<string, string>): Group[] {
  const members = rows?.members ?? [];
  const collections = (rows?.collections ?? []).filter((collection) => members.some((member) => member.collection_id === collection.id && member.vocabulary_item_id === item.id));
  if (collections.length > 0) {
    return collections.map((collection) => ({
      key: `c:${collection.id}`,
      name: named(collection),
      scope: { kind: "collection", id: collection.id },
      members: new Set(members.filter((member) => member.collection_id === collection.id).map((member) => member.vocabulary_item_id)),
    }));
  }
  const kind = (item.category in kinds ? item.category : "other") as VocabularyCategory;
  return [{ key: `k:${kind}`, name: kinds[kind] ?? kind, scope: { kind: "category", category: kind }, members: null }];
}

export default function WordYumiWord({
  item,
  sides,
  library,
  rows,
  learningLanguage,
  supportLanguage,
  waiting,
  linked,
  door,
  grip,
  tools,
  onClose,
  onLeave,
}: {
  item: VocabularyItem;
  sides: WordSides;
  library: readonly VocabularyItem[];
  rows: Rows | null;
  learningLanguage: LanguageCode;
  supportLanguage: LanguageCode;
  /** It has not reached the server yet. */
  waiting: boolean;
  /** Its lines on the stage: the rest of its group there, and that group. */
  linked: { count: number; group: { name: string; emoji?: string } } | null;
  /** The door a review started here comes back to. */
  door: string;
  /** The phone's grip, and the listen tour's keys while it is on. */
  grip?: ReactNode;
  tools?: ReactNode;
  onClose: () => void;
  /** A key that leads out of the room was pressed. */
  onLeave: () => void;
}) {
  const { t, locale } = useTranslation();
  const copy = t.wordYumi;
  const [choice, setChoice] = useState<string | null>(null);
  const groups = useMemo(() => groupsOf(item, rows, copy.kinds), [item, rows, copy.kinds]);
  // With several collections the reader chooses; it never depends on the order rows came back in.
  const group = groups.length === 1 ? groups[0] : groups.find((entry) => entry.key === choice) ?? null;
  const count = useMemo(
    () => (group ? scopedReviewCount(library as unknown as Record<string, unknown>[], group.scope, group.members, learningLanguage) : 0),
    [library, group, learningLanguage],
  );
  const tag = getLanguage(sides.wordLang).speechTag;
  const supportTag = getLanguage(supportLanguage).speechTag;

  return (
    <>
      {grip}
      {tools}
      <div className={styles.cardHead}>
        <div className={styles.cardWords}>
          <p className={styles.word} lang={tag} data-scramble-word="">
            <SpokenText text={sides.word} lang={tag} />
          </p>
          <p className={styles.meaning} lang={supportTag} data-scramble-meaning="">
            {sides.meaning ? <SpokenText text={sides.meaning} lang={supportTag} /> : <span className={styles.missing}>{copy.noMeaning}</span>}
          </p>
        </div>
        <SpeakKey text={sides.word} lang={tag} iconSize={14} className={styles.key} />
        <button type="button" className={styles.key} aria-label={copy.closeCard} onClick={onClose}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.cardMore}>
        <dl className={styles.facts}>
          <div>
            <dt>{copy.partOfSpeech}</dt>
            <dd>{item.part_of_speech?.trim() || <span className={styles.missing}>{copy.noPartOfSpeech}</span>}</dd>
          </div>
          <div>
            <dt>{copy.status}</dt>
            <dd className={styles.fact}>
              <span className={styles.dot} data-status={item.status} aria-hidden="true" />
              {t.vocabulary.search.statuses[item.status]}{waiting ? ` · ${copy.pending}` : ""}
            </dd>
          </div>
        </dl>
        <p className={styles.example} lang={tag}>
          {sides.example ? <SpokenText text={sides.example} lang={tag} /> : <span className={styles.missing}>{copy.noExample}</span>}
        </p>
        {linked && linked.count > 0 ? (
          <p className={styles.links}>
            <span className={styles.linksMark} aria-hidden="true" />
            {plural(linked.count, locale, copy.linksOne, copy.links, { name: named(linked.group) })}
          </p>
        ) : null}
      </div>

      {groups.length > 1 ? (
        <div className={styles.scopes} role="group" aria-label={copy.chooseGroup}>
          <p className={styles.note}>{copy.chooseGroup}</p>
          {groups.map((entry) => (
            <button key={entry.key} type="button" className={styles.chip} aria-pressed={choice === entry.key} onClick={() => setChoice(entry.key)}>
              {entry.name}
            </button>
          ))}
        </div>
      ) : null}
      {group && count > 0 ? (
        <Link
          href={`/review?scope=${encodeURIComponent(scopeParam(group.scope))}&lang=${learningLanguage}&from=${door}`}
          className={styles.review}
          onClick={onLeave}
        >
          {fill(copy.review, { name: group.name, count: String(count) })}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      ) : group ? (
        <p className={styles.note}>{fill(copy.reviewNone, { name: group.name })}</p>
      ) : null}
      <Link
        href={`/vocabulary?widgetAction=open-word&widgetWordId=${encodeURIComponent(item.id)}`}
        className={`${styles.open} ${styles.cardMoreLink}`}
        onClick={onLeave}
      >
        {copy.openWord}
      </Link>
    </>
  );
}
