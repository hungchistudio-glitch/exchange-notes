import type { InterfaceLanguage } from "@/lib/appPreferences";
import { homeStructuredData } from "@/lib/landing/homeMetadata";

/** What the app is, for a search engine. A server component: nothing of it reaches the browser's bundle. */
export default async function StructuredData({ language }: { language: InterfaceLanguage }) {
  const data = JSON.stringify(await homeStructuredData(language)).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data }} />;
}
