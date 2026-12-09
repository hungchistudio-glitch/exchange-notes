import GamesPage from "@/components/games/GamesPage";
import { pageTitle } from "@/lib/metadata/pageTitle";

/* The page's name in the tab, in the reader's language (lib/metadata/pageTitle.ts). */
export async function generateMetadata() {
  return pageTitle((t) => t.games.title);
}

export default function Page() {
  return <GamesPage />;
}
