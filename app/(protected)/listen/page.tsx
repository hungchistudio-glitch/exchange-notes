import { Suspense } from "react";

import ListenMode from "@/components/listen/ListenMode";
import { pageTitle } from "@/lib/metadata/pageTitle";

/* The page's name in the tab, in the reader's language (lib/metadata/pageTitle.ts). */
export async function generateMetadata() {
  return pageTitle((t) => t.listen.title);
}

/* Listening mode (Chi, 2026-11-15: 通勤收聽模式): components/listen/ListenMode. */
export default function ListenPage() {
  return (
    <Suspense fallback={null}>
      <ListenMode />
    </Suspense>
  );
}
