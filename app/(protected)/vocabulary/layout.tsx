import type { ReactNode } from "react";

import { pageTitle } from "@/lib/metadata/pageTitle";

/* The page's name in the tab, in the reader's language (lib/metadata/pageTitle.ts). */
export async function generateMetadata() {
  return pageTitle((t) => t.navigation.vocabulary);
}

/**
 * Nothing to add any more.
 *
 * This mounted VocabularyProvider until the library became app-wide — see
 * app/(protected)/layout.tsx. Mounting a second one here would give this
 * screen its own copy of the list, which is precisely the thing that made a
 * word saved from the search sheet invisible to the page underneath it.
 *
 * Kept as a pass-through rather than deleted so the route group keeps its
 * own segment boundary for loading and error UI.
 */
export default function VocabularyLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}</>;
}
