import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";

import OrbitField from "@/components/foundation/ambience/OrbitField";
import PressFeedback from "@/components/foundation/interaction/PressFeedback";
import { DevicePreferencesProvider } from "@/contexts/DevicePreferencesContext";
import { COLOR_SCHEME, THEME_COLOR, rootFontSizeFor } from "@/lib/appPreferences";
import { aiOffHere } from "@/lib/ai/region";
import { getInterfaceLanguageMeta } from "@/lib/languages";
import { loadTranslations } from "@/lib/i18n";
import {
  getServerAppFontSize,
  getServerDailyGoalWords,
  getServerInterfaceLanguage,
  getServerInterfaceMode,
} from "@/lib/preferences/serverPreferences";

import "./globals.css";
import KeyActs from "@/components/motion/KeyActs";
import CrashWatcher from "@/components/foundation/CrashWatcher";
import FrameBridge from "@/components/foundation/FrameBridge";
import { SITE_ORIGIN } from "@/lib/site";
import { FONT_STYLESHEET_ORDER, FONT_STYLESHEETS as SHEETS } from "@/lib/fonts/selfHostedFonts";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/*
 * In the reader's display language: the description is what a pasted link
 * previews, and the manifest is the one an install prompt reads (see
 * lib/pwa/webManifest.ts for why each language has its own).
 */
/*
 * The app's type: its one family in every language (Chi, 2026-11-30), Noto
 * Sans for Latin and Noto Sans TC / JP / KR, plus the Pronunciation Lab's
 * Zhuyin subset. Since 2026-12-04 the app's own copy (Chi: 字型改由 App 自
 * 己提供): the files Google's CDN used to send, byte for byte, with the
 * same @font-face rules in the same order, served from this site and kept
 * by the service worker (lib/fonts/selfHostedFonts.ts says why). Not
 * next/font: its family would be renamed, and the canvases
 * (lib/share/hud.ts, lib/fonts/cjkFaces.ts) ask for "Noto Sans" by name;
 * and the slices by unicode-range, which keep a page to the scripts it
 * shows, are Google's.
 *
 * No IPA subset of Noto Sans: the full family has IPA (latin-ext) and θ
 * (greek). A `text=` subset declared its own 400 and 700 faces, which the
 * browser preferred to the 300–700 face for those weights, so every
 * character outside the subset (capitals, digits, c q x y, ’ and —) fell
 * through to Noto Sans TC: a full-width apostrophe in "I’m" (Chi,
 * 2026-12-01). The Zhuyin subset names its characters in a unicode-range,
 * so it is used for those alone.
 */
const FONT_STYLESHEETS = FONT_STYLESHEET_ORDER.map((href) => ({ href }));

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerInterfaceLanguage();

  return {
    /* The site's own address, for the absolute links a preview needs
       (the landing's opengraph-image.png, a hello's card). */
    metadataBase: new URL(SITE_ORIGIN),
    /* A page that names itself is "<name> · Exchange Notes"
       (lib/metadata/pageTitle.ts); one that does not is the app's name. */
    title: { default: "Exchange Notes", template: "%s · Exchange Notes" },
    description: (await loadTranslations(language)).meta.appDescription,
    manifest: `/manifest/${language}`,
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Exchange Notes",
    },
    /*
     * Google's OAuth brand verification asks for the app's domain to be
     * verified in Search Console. exchange-notes-app.vercel.app has no DNS
     * of its own to put a record in, so it is verified as a URL-prefix
     * property with this tag: set GOOGLE_SITE_VERIFICATION in Vercel to the
     * token Search Console gives you and redeploy. Unset, nothing is
     * rendered. See docs/reviews/2026-10-14-google-branding-handoff.md.
     */
    verification: process.env.GOOGLE_SITE_VERIFICATION
      ? { google: process.env.GOOGLE_SITE_VERIFICATION }
      : undefined,
  };
}

/*
 * Per-mode rather than a constant, because this is the colour iOS paints
 * behind the status bar and around the safe areas of an installed PWA. Left
 * at the warm neutral, Cosmic Mode would run a cream band along the top of a
 * deep-space screen on exactly the device this app is mostly used on.
 */
export async function generateViewport(): Promise<Viewport> {
  const interfaceMode = await getServerInterfaceMode();

  return {
    themeColor: THEME_COLOR[interfaceMode],
    /*
     * This used to be the constant "light", on the grounds that the active
     * opening was a pure-white canvas in every interface mode. The opening
     * has a ground of its own now — obsidian in Cosmic Mode, after a 420ms
     * dissolve out of the manifest's white — so the constant described a
     * screen that no longer exists and left Cosmic Mode asking the browser
     * for light form controls and a light scrollbar over a deep-space app.
     *
     * It is safe for this to disagree with the opening's first frame: what
     * color-scheme actually decides here is UA-painted furniture, and the
     * opening has none of it. The canvas is settled separately, by the
     * inline background on <html> below.
     */
    colorScheme: COLOR_SCHEME[interfaceMode],
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Read here, on the server, rather than corrected on the client: the cosmic
  // token layer keys off this attribute, so anything later than the HTML
  // itself means painting the standard surface first and the deep-space one a
  // moment after. See lib/appPreferences.ts for why the mode is a cookie.
  const interfaceMode = await getServerInterfaceMode();

  /*
   * Read on the server for the same reason as the mode, and with more at
   * stake: this decides every translated string in the tree. Rendered from a
   * default while the browser knew better, React found a mismatch on the
   * first piece of text it hydrated, threw away the whole server tree and
   * rebuilt the page — an English app repainting into a Chinese one, on every
   * single load. See lib/preferences/serverPreferences.ts.
   */
  const interfaceLanguage = await getServerInterfaceLanguage();
  const interfaceTranslations = await loadTranslations(interfaceLanguage);

  /*
   * Two more the server has to answer, for the same reason and with the same
   * shape. Font size is the root font size, so a reader on "small" was
   * getting the whole interface laid out at 16px and relaid at 15px on every
   * load; the daily goal is rendered as a number, so a server that guessed
   * the default and a browser that knew better disagreed in text — which is
   * the mismatch that rebuilds the document.
   */
  const appFontSize = await getServerAppFontSize();
  const dailyGoalWords = await getServerDailyGoalWords();


  return (
    <html
      /*
       * From the language table rather than decided here, so a sixth
       * interface language needs a row and not another branch. It used to be
       * a hardcoded "en" that the client corrected after mount, which told
       * assistive technology and the browser's own text handling the wrong
       * language for the length of every page load.
       */
      lang={getInterfaceLanguageMeta(interfaceLanguage).htmlLang}
      data-interface-language={interfaceLanguage}
      data-app-font-size={appFontSize}
      /*
       * globals.css sets `scroll-behavior: smooth` on this element, for
       * in-page anchors. Next 15 and earlier quietly suspended that during a
       * route change; Next 16 stopped, and stopping is visible — a navigation
       * away from a long screen animates the whole page up to the top instead
       * of arriving there, which reads as the screen sliding under you rather
       * than as having gone somewhere.
       *
       * This attribute asks for the old behaviour back: auto during the
       * navigation, the stylesheet's smooth everywhere else. See
       * node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md,
       * "Scroll Behavior Override" — which is also the warning this silences,
       * logged on every page load until now.
       */
      data-scroll-behavior="smooth"
      data-interface-mode={interfaceMode}
      /* Read by the screens that explain it (lib/ai/regionClient.ts). */
      data-ai-off={(await aiOffHere()) ? "region" : undefined}
      /*
       * The attribute is written imperatively too, by InterfaceModeProvider,
       * the moment the mode changes — and that write is the one that must
       * stand. This element belongs to the root layout, whose payload is not
       * re-fetched on a soft navigation, so without this React can find the
       * cookie's answer in the DOM and the previous mode in its own tree and
       * try to "correct" the live one back to stale. Telling it the DOM wins
       * is the documented resolution for exactly this shape of state; see
       * node_modules/next/dist/docs/01-app/02-guides/
       * preventing-flash-before-hydration.md.
       */
      suppressHydrationWarning
      className={`${geistMono.variable} h-full antialiased`}
      /*
       * Inline, and on <html> rather than in a stylesheet, because the moment
       * this covers is the one before any stylesheet has applied. An attribute
       * on the element is in effect as the document is parsed; globals.css
       * arrives later.
       *
       * Pure white in both interface modes, which is not the same claim it
       * once was. The opening is no longer white throughout — in Cosmic Mode
       * it dissolves into obsidian — but it still *begins* white, because the
       * manifest splash the OS paints before this document exists is white
       * and a static manifest cannot follow a per-reader setting. So the
       * sequence is one colour handed forward twice: OS splash, this
       * attribute, the opening's first frame, and then a graded dissolve
       * inside the opening where the seam would otherwise be a flash.
       *
       * body's own background covers this the moment globals.css lands, in
       * whichever mode is active, so nothing downstream is affected.
       */
      /*
       * The font size is here for a different reason than the colour above:
       * it is the root size every rem in the app is measured against, and
       * until now it was only ever applied on the client. A reader on "small"
       * or "large" therefore got the whole interface laid out at the default
       * and relaid a moment later — a full reflow of every screen, on every
       * load. Rendered here it is right from the first paint, and
       * DevicePreferencesProvider only has to keep it in step afterwards.
       */
      style={{
        backgroundColor: "#ffffff",
        fontSize: rootFontSizeFor(appFontSize),
      }}
    >
      <head>
        {/* The five stylesheets of the app's type (FONT_STYLESHEETS),
            applied by this script so they never block the first paint
            (2026-10-24 audit); their faces are display=swap, drawn in the
            fallback until they land. Without JavaScript they apply as
            before (<noscript>).

            Since they come from this site (2026-12-04), when matters. On a
            phone that has them (a page the service worker controls: it
            keeps every font file it serves, and FontWarmup fetches the
            reader's ahead), all five apply at once, so the first layout
            finds every face on the phone. On a first visit, the large CJK
            ones wait for the page's own scripts (`load`): their slices,
            about a megabyte for a page of Chinese, would otherwise share
            the one connection with those scripts, and on a slow network
            the page came alive seconds later than with Google's (a 4G
            phone at a quarter speed: the library's last script 7.5 s → 10.9 s).
            The Latin family and the Zhuyin subset are a few kilobytes and
            go at once either way. The CJK sheets go in before the Zhuyin
            subset, so the order of the @font-face rules is the one Google's
            always was. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var d=document,h=d.head;function a(u,b){var l=d.createElement("link");l.rel="stylesheet";l.href=u;h.insertBefore(l,b||null);return l}a(${JSON.stringify(SHEETS.latin)});var z=a(${JSON.stringify(SHEETS.zhuyin)});function r(){${JSON.stringify([SHEETS.zh, SHEETS.ja, SHEETS.ko])}.forEach(function(u){a(u,z)})}var w=navigator.serviceWorker;if((w&&w.controller)||d.readyState==="complete")r();else addEventListener("load",r,{once:true})})()`,
          }}
        />
        <noscript>
          {FONT_STYLESHEETS.map(({ href }) => (
            <link key={href} rel="stylesheet" href={href} />
          ))}
        </noscript>
      </head>
      <body className="min-h-full flex flex-col">
        {/*
          The opening animation is deliberately not here. Mounted at the root
          it played over the sign-in page — the first thing a signed-out
          visitor saw was a 2.5s brand film in front of a login form, and by
          the time they were actually inside the app the session flag said it
          had already run. It lives in the protected layout instead, so the
          order is: sign in, opening, home.
        */}
        <OrbitField />
        <PressFeedback />
        {/* What breaks on a reader's screen, told to the owner without what they wrote. */}
        <CrashWatcher />
        {/* The phone-width column on a computer or tablet (lib/frame/phoneFrame.ts). */}
        <FrameBridge />
        {/* Keys whose icon acts out their word (lib/motion/keyActs.ts). */}
        <KeyActs />
        <DevicePreferencesProvider
          initial={{
            interfaceLanguage,
            interfaceTranslations,
            appFontSize,
            dailyGoalWords,
          }}
        >
          {children}
        </DevicePreferencesProvider>
      </body>
    </html>
  );
}
