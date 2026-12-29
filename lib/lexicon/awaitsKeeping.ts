import type { LexiconSaveState } from "@/hooks/lexicon/useLexiconSave";
import type { LexiconSearch } from "@/hooks/lexicon/useLexiconSearch";

/**
 * Whether the reader is looking at an answer they may still keep. Kept, or
 * kept before, it wants nothing more; a sentence, or a word nothing could
 * translate, has nothing to keep.
 *
 * While it does, the tour's card steps aside (`data-coach-tuck`): both homes
 * ask this, so that neither forgets a case the other knows.
 */
export function awaitsKeeping({ status, result }: Pick<LexiconSearch, "status" | "result">, stateFor: (variant: "entry") => LexiconSaveState): boolean {
  const answer = status === "ready" ? result : null;
  return !!answer?.entry && answer.kind !== "sentence" && !answer.entry.translationUnavailable && ["idle", "saving", "error"].includes(stateFor("entry"));
}
