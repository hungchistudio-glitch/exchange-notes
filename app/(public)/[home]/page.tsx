import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HOME_ADDRESSES, languageOfAddress } from "@/lib/i18n/firstVisit";
import { buildHomeMetadata, canonicalHome } from "@/lib/landing/homeMetadata";
import picture from "../opengraph-image.png";
import LandingRoute from "../page";

/*
 * The landing page at each language's own address: /ja, /ko, /zh-tw …
 * (Chi, 2026-12-21: 七語各自的首頁網址).
 *
 * The page itself is the one at "/". What makes it Japanese is proxy.ts,
 * which reads the address and puts its language in the request before the
 * root layout renders <html lang> and every string from it; so there is no
 * language to pass down here, and no second way for the two to disagree. A
 * reader who has picked another language is sent to "/" before this runs.
 *
 * Only these seven names are addresses. Anything else at the top of the site
 * is still a 404, and it is said here: the landing reads the request, so it is
 * never prerendered, and a production build then lets every name through
 * dynamicParams. A development server does not, which is how it shipped.
 */
export { viewport } from "../page";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.values(HOME_ADDRESSES).map((address) => ({ home: address.slice(1) }));
}

export async function generateMetadata({ params }: { params: Promise<{ home: string }> }): Promise<Metadata> {
  const language = languageOfAddress(`/${(await params).home}`);
  if (!language) notFound();
  const metadata = await buildHomeMetadata(language, canonicalHome(language));
  /* "/" gets its picture from the opengraph-image.png beside it, which a page
     one folder down with an openGraph of its own does not inherit. */
  const images = [{ url: picture.src, width: picture.width, height: picture.height, alt: "Exchange Notes" }];
  return {
    ...metadata,
    openGraph: { ...metadata.openGraph, images },
    twitter: { ...metadata.twitter, images },
  };
}

export default async function HomeAtItsAddress({ params }: { params: Promise<{ home: string }> }) {
  if (!languageOfAddress(`/${(await params).home}`)) notFound();
  return <LandingRoute />;
}
