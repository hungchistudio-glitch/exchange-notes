"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { readSignInArrival, spendSignInArrival } from "@/lib/auth/signInArrival";
import { playSignInRelay } from "@/lib/home/signInRelay";
import { isLaunching, isLaunchingOnServer, subscribeToLaunching } from "@/lib/launchState";

/**
 * After a sign-in, once the opening has finished and Home is on screen,
 * the relay from the sign-in card plays once (lib/home/signInRelay.ts;
 * lib/auth/signInArrival.ts for when). Anywhere else, it waits for Home.
 */
export default function SignInRelay({ name }: { name: string | null }) {
  const pathname = usePathname();
  const launching = useSyncExternalStore(subscribeToLaunching, isLaunching, isLaunchingOnServer);
  const { t } = useTranslation();
  const copy = t.auth.login;

  useEffect(() => {
    if (pathname !== "/home" || launching) return;
    const kind = readSignInArrival();
    if (!kind) return;
    let stop: (() => void) | null = null;
    // A beat for Home to lay itself out; spent only when it plays, so
    // React's development double mount does not lose it.
    const timer = window.setTimeout(() => {
      spendSignInArrival();
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      const who = name?.trim().slice(0, 24) ?? "";
      const greeting =
        kind === "first"
          ? who ? copy.welcomeFirst.replace("{name}", who) : copy.welcomeFirstPlain
          : who ? copy.welcomeBack.replace("{name}", who) : copy.welcomeBackPlain;
      stop = playSignInRelay({ greeting });
    }, 380);
    return () => {
      window.clearTimeout(timer);
      stop?.();
    };
  }, [copy, launching, name, pathname]);

  return null;
}
