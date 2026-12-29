import type { BroughtWord } from "@/lib/shop/petWordLevels";
import type { VocabularyItem } from "@/lib/types/app";

/**
 * A word the app offered (one of Yumi's little ones brought it, or it is on
 * a card in the tour's first step), into the library through the one door
 * every save uses (createEntry.ts): the same duplicate check, the same
 * capsules for a first save, and a `save` in the ledger, so it counts toward
 * an egg and toward growing up.
 *
 * True when it was saved now. Already there is as good as kept, and says so
 * (false): it earns nothing new.
 */
export async function keepBrought(word: BroughtWord, knownItems?: readonly VocabularyItem[]): Promise<boolean> {
  const [{ createVocabularyEntry, DuplicateVocabularyError }, { createClient }] = await Promise.all([
    import("@/lib/vocabulary/createEntry"),
    import("@/lib/supabase/client"),
  ]);
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) throw new Error("Not signed in.");
  try {
    await createVocabularyEntry({
      userId: user.id,
      term: word.term,
      translation: word.translation,
      partOfSpeech: word.partOfSpeech,
      confidence: "medium",
      category: word.category,
      status: "new",
      language: {
        pair: [word.termLanguage, word.translationLanguage],
        stated: { term: word.termLanguage, translation: word.translationLanguage },
      },
      knownItems,
    });
    return true;
  } catch (error) {
    if (!(error instanceof DuplicateVocabularyError)) throw error;
    return false;
  }
}
