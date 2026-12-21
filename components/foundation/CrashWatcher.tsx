"use client";

import { useEffect } from "react";

import { reportCrash } from "@/lib/crash/report";

/** Listens for what nothing else caught, on every page (lib/crash/report.ts). Draws nothing. */
export default function CrashWatcher() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      /* A failed image or script lands here with no error; that is the network's. */
      if (event.error || event.message) reportCrash("error", event.error ?? event.message);
    };
    const onRejection = (event: PromiseRejectionEvent) => reportCrash("rejection", event.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
