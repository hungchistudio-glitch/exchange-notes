"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { cameFrom } from "@/lib/analytics/source";
import { findProfileByExchangeId } from "@/lib/friends";
import { friendStanding, requestFriendship } from "@/lib/hello/friendState";
import { forgetGift, giftFrom, rememberGift, saveGift } from "@/lib/hello/keptWord";
import type { OutsideWay } from "@/lib/hello/outside";
import { rememberRecentHello } from "@/lib/hello/recent";
import type { HelloLookup, HelloSense, HelloSide } from "@/lib/hello/types";
import { helloJoinPath } from "@/lib/hello/url";
import type { LanguageCode } from "@/lib/languages";
import { toLearningPair } from "@/lib/profile/languagePair";
import { createClient } from "@/lib/supabase/client";

import HelloActions, { type FriendState, type HelloViewer } from "./HelloActions";
import HelloInvitation, { HelloGone, senderName } from "./HelloInvitation";
import HelloKeep, { type KeepState } from "./HelloKeep";
import styles from "./Hello.module.css";

/* =========================================================
   /hello/<id>, in the browser

   The hello itself arrives from the server, already readable. What this
   adds is who is looking, worked out here because it is the visitor's own
   session that may say:

     signed out       → make your own Yumi / meet the sender, via sign-in
     the sender       → it is theirs
     anyone else      → their standing with the sender, and the one button

   Until that is known the actions are left out, rather than showing a
   signed-in reader the buttons for a guest. The key that takes the word is
   there from the start, as it is the same for everyone but its sender;
   pressed early, it waits for the answer. And a signed-out visitor's
   visit is remembered on this device (lib/hello/recent.ts), so one who
   takes longer to sign up than the sign-in can carry it still finds the
   way back.
   ========================================================= */

type Resolved =
  | { kind: "guest" }
  | { kind: "own" }
  | { kind: "member"; me: string; them: string | null; friend: FriendState };

export default function HelloPage({ lookup, test, outside = null }: { lookup: HelloLookup; test: boolean; outside?: OutsideWay | null }) {
  const { t } = useTranslation();
  const copy = t.hello;
  // Whoever goes on from here came by a friend, whatever app the hello was opened in.
  useEffect(() => cameFrom("friend"), []);

  if (lookup.status !== "active") {
    return (
      <HelloGone
        status={lookup.status}
        action={
          <Link className={styles.primary} href="/">
            {copy.openApp}
          </Link>
        }
      />
    );
  }

  return <ActiveHello hello={lookup.hello} test={test} outside={outside} />;
}

function ActiveHello({ hello, test, outside }: { hello: Extract<HelloLookup, { status: "active" }>["hello"]; test: boolean; outside: OutsideWay | null }) {
  const router = useRouter();
  const [viewer, setViewer] = useState<Resolved | null>(null);
  const [sense, setSense] = useState<HelloSense>(hello.sense);
  const [retrying, setRetrying] = useState<ReadonlySet<LanguageCode>>(new Set());
  const name = senderName(hello);

  /* Who is looking, once it is known: the word's key may be pressed before. */
  const known = useRef<Promise<Resolved> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    known.current = (async (): Promise<Resolved> => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          rememberRecentHello({ id: hello.id, name });
          return { kind: "guest" };
        }
        const me = session.user.id;
        const { data: mine } = await supabase.from("public_profiles").select("exchange_id").eq("id", me).maybeSingle();
        if ((mine?.exchange_id ?? "").toLowerCase() === hello.sender.exchangeId.toLowerCase()) {
          return { kind: "own" };
        }
        const them = await findProfileByExchangeId(supabase, hello.sender.exchangeId);
        if (!them) {
          return { kind: "member", me, them: null, friend: "unavailable" };
        }
        const standing = await friendStanding(supabase, me, them.id);
        return { kind: "member", me, them: them.id, friend: standing };
      } catch {
        /* Unknown is safest as a guest: nothing is sent from there. */
        return { kind: "guest" };
      }
    })();
    void known.current.then((resolved) => { if (!cancelled) setViewer(resolved); });

    return () => {
      cancelled = true;
    };
  }, [hello.id, hello.sender.exchangeId, name]);

  const request = useCallback(async () => {
    if (viewer?.kind !== "member" || !viewer.them) return;
    const { me, them } = viewer;
    setViewer({ ...viewer, friend: "sending" });
    try {
      const standing = await requestFriendship(createClient(), me, them);
      setViewer({ kind: "member", me, them, friend: standing });
    } catch {
      setViewer({ kind: "member", me, them, friend: "failed" });
    }
  }, [viewer]);

  const [keep, setKeep] = useState<KeepState>({ is: "idle" });
  /* Into the library for a reader who has one. For anyone without an account,
     or who has not yet said which languages are theirs, it waits on the device
     and is brought in when they reach Home (foundation/TrialWordCarry.tsx). */
  const keepWord = useCallback(async () => {
    setKeep({ is: "keeping" });
    const gift = { ...giftFrom(hello, name), sense };
    const who = (await known.current) ?? { kind: "guest" as const };
    if (who.kind !== "member") {
      rememberGift(gift);
      router.push("/login");
      return;
    }
    try {
      const { data, error } = await createClient()
        .from("profiles")
        .select("native_language, learning_language, app_preferences, onboarding_completed")
        .eq("id", who.me)
        .maybeSingle();
      if (error) throw error;
      if (!data?.onboarding_completed) {
        rememberGift(gift);
        router.push("/home");
        return;
      }
      const [learning, support] = toLearningPair(
        data.learning_language,
        data.native_language,
        (data.app_preferences as { interfaceLanguage?: unknown } | null)?.interfaceLanguage,
      );
      const { outcome, word } = await saveGift({ gift, userId: who.me, learning, support });
      forgetGift();
      setKeep({ is: outcome === "saved" ? "kept" : "already", word });
    } catch (error) {
      console.error("The word could not be kept.", error);
      setKeep({ is: "failed" });
    }
  }, [hello, name, router, sense]);

  /* A language a visitor asked for that did not come: this time, or for good. */
  const [missingStatus, setMissingStatus] = useState<Partial<Record<LanguageCode, "failed" | "exhausted">>>({});

  const retryMissing = useCallback(
    async (language: LanguageCode) => {
      setRetrying(new Set([language]));
      let outcome: "filled" | "failed" | "exhausted" = "failed";
      try {
        const response = await fetch(`/api/hello/${encodeURIComponent(hello.id)}/fill`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ language }),
        });
        if (response.ok || response.status === 409) {
          const { side } = (await response.json()) as { side?: HelloSide };
          if (side?.text) {
            outcome = "filled";
            /* Only into the language asked for, and only if it is still the
               one missing: a late answer cannot overwrite anything. */
            setSense((current) => (current[language] ? current : { ...current, [language]: side }));
          }
        } else if (response.status === 410) {
          outcome = "exhausted";
        }
      } catch {
        /* Still missing; the button stays. */
      } finally {
        setRetrying(new Set());
        setMissingStatus((current) => {
          const next = { ...current };
          if (outcome === "filled") delete next[language];
          else next[language] = outcome;
          return next;
        });
      }
    },
    [hello.id],
  );

  const joinHref = helloJoinPath(hello.id);
  const actionsFor = (resolved: Resolved): HelloViewer => {
    /* Making their own Yumi is the app's own way in — sign-in, then Home,
       where a new reader is set up — not a trip back to this page. Meeting
       the sender returns here, where the friend button is theirs to press. */
    if (resolved.kind === "guest") return { kind: "guest", startHref: "/login", meetHref: joinHref };
    if (resolved.kind === "own") return { kind: "own", manageHref: "/invitations" };
    return {
      kind: "member",
      friend: resolved.friend,
      onRequest: () => void request(),
      chatHref: resolved.them ? `/messages/new?friend=${encodeURIComponent(resolved.them)}` : "/friends",
      friendsHref: "/friends",
    };
  };

  return (
    <HelloInvitation
      hello={{ ...hello, sense }}
      test={test}
      outside={outside}
      keep={viewer?.kind === "own" ? null : <HelloKeep state={keep} onKeep={() => void keepWord()} wordsHref="/vocabulary" />}
      actions={viewer ? <HelloActions viewer={actionsFor(viewer)} name={name} /> : null}
      onRetryMissing={retryMissing}
      retrying={retrying}
      missingStatus={missingStatus}
    />
  );
}
