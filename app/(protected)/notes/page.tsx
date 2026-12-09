import NotesLibrary from "@/components/notes/NotesLibrary";
import { pageTitle } from "@/lib/metadata/pageTitle";

/* The page's name in the tab, in the reader's language (lib/metadata/pageTitle.ts). */
export async function generateMetadata() {
  return pageTitle((t) => t.navigation.notes);
}

export default function NotesPage() {
  return <NotesLibrary />;
}
