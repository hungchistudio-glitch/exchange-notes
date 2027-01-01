import { Suspense } from "react";

import StoryPage from "@/components/story/StoryPage";
import { pageTitle } from "@/lib/metadata/pageTitle";

/* The page's name in the tab, in the reader's language (lib/metadata/pageTitle.ts). */
export async function generateMetadata() {
  return pageTitle((t) => t.story.title);
}

/* A short story a day out of the words that are due (Chi, 2026-12-31: 今天的小故事): components/story/StoryPage. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <StoryPage />
    </Suspense>
  );
}
