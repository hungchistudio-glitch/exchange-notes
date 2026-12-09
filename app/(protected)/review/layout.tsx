import type { ReactNode } from "react";

import { pageTitle } from "@/lib/metadata/pageTitle";

/* Only the page's name in the tab, in the reader's language (lib/metadata/pageTitle.ts). */
export async function generateMetadata() {
  return pageTitle((t) => t.navigation.review);
}

export default function ReviewLayout({ children }: { children: ReactNode }) {
  return children;
}
