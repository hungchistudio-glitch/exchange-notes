"use client";

import { useEffect } from "react";

import { readPreferenceCookie, INTERFACE_LANGUAGE_COOKIE, isInterfaceLanguage } from "@/lib/appPreferences";
import { reportCrash } from "@/lib/crash/report";
import { ROUTE_ERROR_COPY } from "@/lib/crash/copy";
import { getInterfaceLanguageMeta } from "@/lib/languages";

/* =========================================================
   The last screen there is (Chi, 2026-12-21: 補上最外層的錯誤畫面)

   app/error.tsx catches a page that fails. This catches the root layout
   itself, which until now ended on the browser's own blank page. It stands
   in for the whole document, so it has no stylesheet, no provider and no
   font to lean on: plain elements, inline styles, and the same words as
   app/error.tsx in the language the cookie names.
   ========================================================= */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error("The app failed to render:", error);
    reportCrash("render", error);
  }, [error]);

  const stored = readPreferenceCookie(INTERFACE_LANGUAGE_COOKIE);
  const language = isInterfaceLanguage(stored) ? stored : "english";
  const copy = ROUTE_ERROR_COPY[language];

  return (
    <html lang={getInterfaceLanguageMeta(language).htmlLang}>
      <body
        // public/sw.js never keeps a page showing this screen.
        data-route-error=""
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#e9eef4",
          color: "#0d1b2e",
          fontFamily: '"Noto Sans", "Noto Sans TC", system-ui, sans-serif',
        }}
      >
        <main style={{ maxWidth: 360, padding: 28, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>{copy.title}</h1>
          <p style={{ fontSize: 16, lineHeight: 1.7 }}>{copy.body}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: 48,
              padding: "0 28px",
              border: 0,
              borderRadius: 999,
              background: "#0d1b2e",
              color: "#ffffff",
              font: "inherit",
              fontWeight: 600,
            }}
          >
            {copy.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
