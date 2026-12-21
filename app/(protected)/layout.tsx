import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/currentUser";

import NativePushRegister from "@/app/components/NativePushRegister";
import ServiceWorkerRegister from "@/app/components/ServiceWorkerRegister";
import AccountPreferencesSync from "@/components/foundation/AccountPreferencesSync";
import PocketKeySync from "@/components/pocket/PocketKeySync";
import PocketPreferencesSync from "@/components/pocket/PocketPreferencesSync";
import AppUpdateWatcher from "@/components/foundation/AppUpdateWatcher";
import DeviceTimeZoneSync from "@/components/foundation/DeviceTimeZoneSync";
import RouteStage from "@/components/foundation/layout/RouteStage";
import InlineScript from "@/components/foundation/InlineScript";
import ModeTransitionStage from "@/components/cosmic/ModeTransitionStage";
import OfflineBanner from "@/components/foundation/OfflineBanner";
import ProtectedNav from "@/components/foundation/layout/ProtectedNav";
import AppViewport from "@/components/foundation/layout/AppViewport";
import SplashGate from "@/components/ui/SplashGate";
import SignInRelay from "@/components/home/SignInRelay";
import EnergyRewardObserver from "@/components/shop/EnergyRewardObserver";
import SoulWorldSync from "@/components/shop/SoulWorldSync";
import EggMoment from "@/components/family/EggMoment";
import EvolutionCapsuleMount from "@/components/family/EvolutionCapsuleMount";
import StayMount from "@/components/stay/StayMount";
import { AppTutorialCoach } from "@/components/tutorial/TutorialCoach";
import OnDeviceVisionWarmup from "@/components/foundation/OnDeviceVisionWarmup";
import TrialWordCarry from "@/components/foundation/TrialWordCarry";
import FontWarmup from "@/components/foundation/FontWarmup";
import OfflinePageKeeper from "@/components/foundation/OfflinePageKeeper";
import MicGuideMount from "@/components/voice/MicGuideMount";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import { LexiconSearchProvider } from "@/contexts/LexiconSearchContext";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import { isInterfaceMode } from "@/lib/appPreferences";
import { getServerInterfaceMode } from "@/lib/preferences/serverPreferences";
import { askTwice, withSignal } from "@/lib/supabase/retry";
import { createClient } from "@/lib/supabase/server";

type ProtectedLayoutProps = {
  children: ReactNode;
};

export default async function ProtectedLayout({
  children,
}: ProtectedLayoutProps) {
  const supabase = await createClient();

  /*
   * Sends a genuinely signed-out visitor to /login, exactly as before, and
   * throws when the auth server could not be asked rather than treating "we
   * could not check" as "you are a stranger". See lib/auth/currentUser.
   */
  const user = await requireUser(supabase);

  // Every protected page funnels through here, so this is the single
  // choke point that catches a not-yet-onboarded account regardless of
  // how they arrived (OAuth callback, a bookmark, a deep link, etc.).
  // Also grabs learning_language here so LearningLanguageProvider can be
  // seeded server-side (no client fetch waterfall on first render) — this
  // drives which language is the visual hero on word cards app-wide.
  /*
   * The profile and optional preferences column are independent reads, so do
   * them in parallel. They used to add two database round trips in series to
   * every signed-in cold start, even though neither depends on the other.
   * Keeping app_preferences in its own query still preserves the important
   * deployment safety below: an older database may reject that column without
   * taking down the profile data every protected screen requires.
   *
   * The cookie read is local, but joins the same wait so the render has one
   * synchronization point rather than three.
   *
   * app_preferences is allowed to fail.
   *
   * app_preferences arrived in a later migration than this code path, and the
   * app and the database do not deploy together. Folding the column into the
   * main profile query would mean a missing column takes down every protected
   * page; asking for it on its own means the worst case is that settings do
   * not sync until the migration lands.
   */
  const [profileResult, preferencesResult, cookieInterfaceMode] =
    await Promise.all([
      askTwice((signal) =>
        withSignal(
          supabase
            .from("profiles")
            .select(
              "onboarding_completed, learning_language, native_language, interface_mode, display_name",
            )
            .eq("id", user.id),
          signal,
        ).maybeSingle(),
      ),
      askTwice((signal) =>
        withSignal(
          supabase
            .from("profiles")
            .select("app_preferences")
            .eq("id", user.id),
          signal,
        ).maybeSingle(),
      ),
      getServerInterfaceMode(),
    ]);

  const profile = profileResult.data;
  const preferencesRow = preferencesResult.data;
  /*
   * Not read is not empty. A profile that could not be read leaves the
   * language to be asked for again once the page is up, and settings that
   * could not be read are left for the client to read, never taken for an
   * account that has none (which would write this device's over them).
   */
  const profileUnread = Boolean(profileResult.error);
  const preferencesUnread = Boolean(preferencesResult.error);

  if (profile && !profile.onboarding_completed) {
    redirect("/onboarding");
  }

  // Passed through as stored. The provider reads either encoding, so this
  // does not need to know which one this row happens to carry.
  const initialLearningLanguage = profile?.learning_language ?? null;
  const initialNativeLanguage = profile?.native_language ?? null;

  // The cookie is what the root layout rendered from, and on this device it is
  // almost always already right. The profile is what makes the choice follow
  // the account — to a new phone, a new browser, a fresh login — so where the
  // two disagree the account wins.

  const interfaceMode = isInterfaceMode(profile?.interface_mode)
    ? profile.interface_mode
    : cookieInterfaceMode;

  return (
    <InterfaceModeProvider initialMode={interfaceMode}>
      <LearningLanguageProvider
        initialLearningLanguage={initialLearningLanguage}
        initialNativeLanguage={initialNativeLanguage}
        refreshOnMount={profileUnread}
      >
        {/*
          Only rendered on the rare disagreement above — a device that has not
          seen this account before. It runs while the browser is still parsing,
          so the cosmic tokens are correct on the first paint instead of a
          frame or two into it. See node_modules/next/dist/docs/01-app/
          02-guides/preventing-flash-before-hydration.md.
        */}
        {interfaceMode !== cookieInterfaceMode && (
          <InlineScript
            html={`document.documentElement.dataset.interfaceMode=${JSON.stringify(
              interfaceMode,
            )}`}
          />
        )}


        {/*
          Here rather than in the root layout so the opening only ever plays
          for a signed-in visitor, on the far side of the Google redirect.
          This is a layout, so it survives soft navigation between protected
          pages — the animation mounts once per app load, not once per route.
        */}
        <AccountPreferencesSync
          userId={user.id}
          stored={preferencesUnread ? undefined : (preferencesRow?.app_preferences ?? null)}
        />

        <PocketPreferencesSync />
        <PocketKeySync />
        <DeviceTimeZoneSync userId={user.id} />

        {/*
          Both services belong to the authenticated app runtime. Keeping them
          here means public product and review routes do not create an auth
          client, register a worker, or subscribe to native bridge events.
        */}
        <ServiceWorkerRegister />
        {/* Pages kept on the phone, so the app opens with no signal. */}
        <OfflinePageKeeper />
        <NativePushRegister />
        {/*
          Reloads onto a newer build when the app comes back from the
          background and nothing on screen would be lost (Chi, 2026-10-01).
        */}
        <AppUpdateWatcher />

        <SplashGate />
        {/* After a sign-in: the relay from the sign-in card, on Home. */}
        <SignInRelay name={profile?.display_name ?? null} />

        {/*
          The library, once for the whole app.

          It used to be mounted per route — the Vocabulary screen and the
          Pronunciation Lab each had their own — while the home screen and
          the Command Deck fetched the same rows separately by hand. Four
          copies of one list, three of them unable to see a word the fourth
          had just saved.

          Hoisting it here is what makes the Universal Search answerable from
          anywhere: "do I already have this word" is a question about the
          account, not about whichever screen happens to be open. It also
          costs one query per app load instead of one per screen, and brings
          the offline mirror to every route rather than two of them.
        */}
        <VocabularyProvider>
          {/* Cookies landing, wherever the reader earned them (components/shop). */}
          <EnergyRewardObserver key={user.id} userId={user.id} />
          {/* The word kept on the landing page, before there was an account. */}
          <TrialWordCarry userId={user.id} />
          {/* What Yumi's living pieces know of the reader's day (lib/yumi3d/souls). */}
          <SoulWorldSync />
          {/* The word that fills the egg flies into it, and its last words are counted down (components/family). */}
          <EggMoment />
          {/* A pet has had its words: its capsule says so and waits (components/family). */}
          <EvolutionCapsuleMount />
          <LexiconSearchProvider>
            {/*
              One physical viewport, with one deliberately scrollable layer.

              The document itself used to scroll while the dock tried to stay
              fixed above it. Mobile Safari can detach fixed descendants from
              the visual viewport after a long scroll, a sheet transition or
              a dynamic-toolbar resize; the screenshots then show the dock in
              the middle of the page and content continuing underneath it.

              Keeping the protected app at exactly 100dvh gives the chrome a
              stable coordinate system. Pages still scroll normally inside
              data-app-scroll-viewport, while the dock is its non-scrolling
              sibling and therefore cannot be carried away by page content.
            */}
            <AppViewport navigation={<ProtectedNav />}>
              <RouteStage>
                <OfflineBanner />
                {children}
              </RouteStage>
            </AppViewport>

            {/*
              The doing-tour, once for the whole app rather than on one home
              screen. Its steps walk Home, Vocabulary, Messages, Notes,
              Discover and Settings in order, in either interface mode, and
              it draws nothing at all unless a reader is mid-tour.
            */}
            <AppTutorialCoach />
            {/* The reminder offered, the welcome back, the first seven days (components/stay). */}
            <StayMount />
            <OnDeviceVisionWarmup />
            {/* The app's type for the reader's languages, kept on the phone. */}
            <FontWarmup />
            {/* Where to turn the microphone on, from a notice or from Yumi. */}
            <MicGuideMount />
          </LexiconSearchProvider>
        </VocabularyProvider>

        <ModeTransitionStage />
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}
