/**
 * Fills `{name}` placeholders in a translated string.
 *
 * Dictionary strings carry placeholders rather than being assembled from
 * fragments, because word order is not the same in every language — a
 * sentence built by concatenating "of" between two numbers is a sentence
 * that can only be English. The translator moves the placeholder; the
 * caller passes the same values either way.
 *
 * An unmatched placeholder is left as written rather than blanked, so a
 * missing value shows up as `{count}` in the UI instead of disappearing
 * into a gap nobody notices.
 */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(SLOT, (whole, key: string, closing = "", particle = "") =>
    key in values ? `${values[key]}${closing}${particle && particleAfter(String(values[key]), particle)}` : whole,
  );
}

/*
 * A Korean particle goes by the sound the word before it ends on, and that
 * word is only known here: a dictionary writes both, 을(를), and the right one
 * is chosen as the word is put in (여우를, 곰을). After a word whose last sound
 * cannot be read off it, a Latin one above all, both stay, as Koreans write it.
 */
const SLOT = /\{(\w+)\}(?:(['’"”)]?)(을\(를\)|이\(가\)|은\(는\)|와\(과\)|\(으\)로))?/g;
/** After a consonant, after a vowel. */
const PARTICLES: Record<string, readonly [string, string]> = {
  "을(를)": ["을", "를"], "이(가)": ["이", "가"], "은(는)": ["은", "는"], "와(과)": ["과", "와"], "(으)로": ["으로", "로"],
};
/** What the digits end on, read aloud (영 일 이 삼 사 오 육 칠 팔 구): a vowel, ㄹ, or another consonant. */
const DIGIT_ENDS = "clvcvvcllv";

function particleAfter(word: string, both: string): string {
  const last = word.charCodeAt(word.length - 1);
  const syllable = last - 0xac00;
  const end = syllable >= 0 && syllable < 11_172
    ? (syllable % 28 === 0 ? "v" : syllable % 28 === 8 ? "l" : "c")
    : last >= 48 && last <= 57 ? DIGIT_ENDS[last - 48] : null;
  if (!end) return both;
  // ㄹ takes 로, as a vowel does, and every other particle as a consonant.
  return PARTICLES[both][end === "v" || (end === "l" && both === "(으)로") ? 1 : 0];
}

/**
 * Fills a sentence that names a language, `{language}`, with the name as it
 * is written there.
 *
 * The language table holds each name as a label ("Inglés", "Anglais",
 * "Inglese"), which is right on a menu or a badge. Spanish, French and
 * Italian write a language's name in lower case inside a sentence ("en
 * inglés", "en anglais", "in inglese"), so a name that does not open the
 * sentence loses its capital there; the other four languages keep theirs.
 * The 2026-12-17 audit found "Du Anglais" and "Pronunciación en Inglés".
 */
const LOWER_CASE_NAMES: ReadonlySet<string> = new Set(["spanish", "french", "italian"]);
const OPENS_WITH_LANGUAGE = /^[\s¿¡«"“]*\{language\}/;

export function languageInSentence(
  template: string,
  name: string,
  displayIn: string,
): string {
  if (!LOWER_CASE_NAMES.has(displayIn) || OPENS_WITH_LANGUAGE.test(template)) return name;
  return name.charAt(0).toLocaleLowerCase() + name.slice(1);
}

export function fillLanguage(
  template: string,
  name: string,
  displayIn: string,
  values: Record<string, string | number> = {},
): string {
  return fill(template, { ...values, language: languageInSentence(template, name, displayIn) });
}

/**
 * The form of a counted phrase that this language uses for this number.
 *
 * English picks the singular for 1 and nothing else; French picks it for 0
 * and 1, and Chinese has no plural at all. Asking `count === 1` writes
 * "0 mots" in French, so the choice goes through the language's own rule.
 * Only "one" takes the singular template; every other category ("many" for a
 * French million included) takes the plural one.
 *
 * Takes the locale rather than the interface language so this file stays
 * free of imports (tests/routeImportWeight).
 */
export function plural(
  count: number,
  locale: string,
  one: string,
  other: string,
  values: Record<string, string | number> = {},
): string {
  let category: string;

  try {
    category = new Intl.PluralRules(locale).select(count);
  } catch {
    category = count === 1 ? "one" : "other";
  }

  return fill(category === "one" ? one : other, { count, ...values });
}

/**
 * When something comes back, in the reader's own clock and language: a time
 * today, or a weekday and time when it is not today.
 *
 * Lives beside `fill` (moved from components/lexicon/LexiconResults.tsx) so
 * the camera can say when Google's AI is likely back without importing a
 * screen — or adding a module to Home's graph (tests/routeImportWeight).
 */
export function formatResetTime(at: number, locale: string, now = Date.now()) {
  const when = new Date(at);
  const today = new Date(now);
  const sameDay = when.toDateString() === today.toDateString();

  try {
    return new Intl.DateTimeFormat(
      locale,
      sameDay
        ? { hour: "numeric", minute: "2-digit" }
        : { weekday: "short", hour: "numeric", minute: "2-digit" },
    ).format(when);
  } catch {
    return when.toLocaleTimeString();
  }
}
