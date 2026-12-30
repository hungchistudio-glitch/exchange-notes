import { isFunnelEvent } from "@/lib/analytics/funnel";
import { visitSource } from "@/lib/analytics/source";
import { isCrawler } from "@/lib/http/crawler";
import { INTERFACE_LANGUAGE_CODE } from "@/lib/languages";
import { sendAndForget } from "@/lib/http/sendAndForget";
import { getInterfaceLanguage } from "@/lib/appPreferences";

/*
 * The app's analytics seam.
 *
 * One function and a closed set of event names. Since 2026-12-21 (Chi:
 * 匿名漏斗數字) the steps before an account are added to the app's own
 * daily totals (lib/analytics/funnel.ts says what that is and is not). Every
 * other event still goes nowhere: it is visible in the console in
 * development, and in production the call does nothing. Their properties are
 * never sent, by either kind.
 */

/**
 * Every event the app emits.
 *
 * A union rather than a string, so a typo is a build error and the full list
 * is readable in one place. The radar's names are the brief's own (§41).
 */
export type AnalyticsEvent =
  | "landing_view"
  | "trial_kept"
  | "egg_opened"
  | "pet_fed"
  | "pet_evolved"
  | "start_pressed"
  | "login_view"
  | "google_pressed"
  | "landing_primary_cta_click"
  | "landing_final_cta_click"
  | "google_auth_start"
  | "google_auth_success"
  | "radar.tap"
  | "radar.long_press"
  | "radar.scan_started"
  | "radar.sync_completed"
  | "radar.scan_failed"
  | "radar.offline"
  | "radar.online_restored"
  | "radar.controls_opened"
  | "radar.control_changed"
  | "notes.composer_opened"
  | "notes.created"
  | "notes.opened"
  | "notes.searched"
  | "notes.language_view_changed"
  | "notes.interpretation_requested"
  | "notes.interpretation_completed"
  | "notes.shared"
  | "notes.share_revoked"
  | "notes.shared_copy_saved";

export type AnalyticsProperties = Record<
  string,
  string | number | boolean | null | undefined
>;

/**
 * Records that something happened.
 *
 * Never throws and never awaits: a call site must be able to emit an event on
 * the way to doing its actual work without having to think about what happens
 * if telemetry is broken. That is the whole contract.
 */
export function track(
  event: AnalyticsEvent,
  properties?: AnalyticsProperties,
): void {
  if (process.env.NODE_ENV === "development") {
    console.debug("[analytics]", event, properties ?? {});
  }

  if (typeof window === "undefined" || !isFunnelEvent(event)) return;
  /* A browser being driven (a test, a crawler, a screenshot) is no visitor. */
  if (navigator.webdriver || isCrawler(navigator.userAgent) || counted.has(event)) return;
  /* Where the visit came from is said with its first step, and again when it
     goes on to sign in: two totals a place, and nothing between them. */
  const arrived = counted.size === 0;
  const source = arrived || event === "google_pressed" ? visitSource() : null;
  counted.add(event);
  sendAndForget("/api/counts", {
    event,
    language: INTERFACE_LANGUAGE_CODE[getInterfaceLanguage()],
    ...(source ? { source, arrived } : {}),
  });
}

/* Once per opening of the page, and forgotten with it. */
const counted = new Set<AnalyticsEvent>();

export function forgetCountedForTests() {
  counted.clear();
}
