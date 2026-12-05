"use client";

import { useEffect } from "react";

import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useInterfaceLanguage from "@/hooks/preferences/useInterfaceLanguage";
import { isOnline, isWeakSignal } from "@/hooks/useOnline";
import { INTERFACE_LANGUAGE_CODE } from "@/lib/languages";
import { stylesheetsToWarm, warmFonts } from "@/lib/fonts/selfHostedFonts";

/*
 * Fetches the app's type for the reader's own languages ahead, once, and
 * keeps it on the phone (Chi, 2026-12-04: 字型改由 App 自己提供，一次到齊;
 * lib/fonts/selfHostedFonts.ts). With every slice already here, the words a
 * page change brings find their faces in the same moment, instead of
 * waiting on the network one slice at a time while the page arrives; and
 * with no signal the app keeps its own type.
 *
 * About 5 MB for a reader who reads Chinese (the Latin family and Noto Sans
 * TC), once per font version, on the same terms as the camera's model
 * (OnDeviceVisionWarmup): late and idle, so the screen's own requests and
 * Yumi's scene go first; only on a good signal (Chi, 2026-11-10: update only
 * on good signal), stopping when the signal weakens or the app goes to the
 * background, to finish on a later visit; never for a reader who asked the
 * browser to save data. The fonts a page needs are fetched when it needs
 * them whatever this does.
 */
const START_AFTER_MS = 8_000;

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

export default function FontWarmup() {
  const interfaceLanguage = useInterfaceLanguage();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const languages = [INTERFACE_LANGUAGE_CODE[interfaceLanguage], learningLanguage, supportLanguage].join(" ");

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;

    const idleWindow = window as IdleWindow;
    let idleHandle: number | null = null;
    let stopped = false;
    const keepGoing = () =>
      !stopped && isOnline() && !isWeakSignal() && document.visibilityState === "visible";

    const timer = window.setTimeout(() => {
      const start = () => {
        if (keepGoing()) void warmFonts(stylesheetsToWarm(languages.split(" ")), keepGoing).catch(() => {});
      };
      if (idleWindow.requestIdleCallback) {
        idleHandle = idleWindow.requestIdleCallback(start, { timeout: 10_000 });
      } else {
        start();
      }
    }, START_AFTER_MS);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      if (idleHandle !== null) idleWindow.cancelIdleCallback?.(idleHandle);
    };
  }, [languages]);

  return null;
}
