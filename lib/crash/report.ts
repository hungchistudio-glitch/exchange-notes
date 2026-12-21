import { sendAndForget } from "@/lib/http/sendAndForget";

/* =========================================================
   What a crash says about itself (Chi, 2026-12-21: 當機自動回報)

   Enough to find the line, and nothing a reader wrote. An error's message
   can quote what the code was holding — a word, a note, a message — so it is
   scrubbed here, before it leaves the device, and again by the server, which
   takes nobody's word for it.
   ========================================================= */

export type CrashKind = "error" | "rejection" | "render";

export type CrashReport = {
  kind: CrashKind;
  message: string;
  stack: string;
  page: string;
  version: string;
  browser: string;
};

const MESSAGE_MAX = 300;
const STACK_MAX = 1500;
const STACK_LINES = 8;

/** A message without anything it might have quoted. */
export function scrubMessage(raw: string): string {
  return raw
    .slice(0, 2000)
    .replace(/https?:\/\/\S+/gi, "<url>")
    .replace(/[^\s@]+@[^\s@]+/g, "<email>")
    .replace(/"[^"]*"|“[^”]*”|`[^`]*`|«[^»]*»|「[^」]*」|(?<![A-Za-z])'[^']*'/g, "<text>")
    .replace(/[^\x20-\x7E]+/g, "<text>")
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, "<id>")
    .replace(/\d{3,}/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MESSAGE_MAX);
}

/** Where it happened: our own files, lines and columns, no addresses' queries. */
export function scrubStack(raw: string): string {
  return raw
    .slice(0, 8000)
    .split("\n")
    .filter((line) => /:\d+:\d+/.test(line))
    .slice(0, STACK_LINES)
    .map((line) =>
      line
        .replace(/https?:\/\/[^/\s)]+/g, "")
        .replace(/\?[^:)\s]*/g, "")
        .replace(/[^\x20-\x7E]+/g, "")
        .trim(),
    )
    .join("\n")
    .slice(0, STACK_MAX);
}

/** A page's path with every id in it left out. */
export function scrubPage(raw: string): string {
  const path = raw.split(/[?#]/)[0];
  return path
    .split("/")
    .map((part) => (/^[a-z-]{1,30}$/.test(part) || part === "" ? part : ":id"))
    .join("/")
    .slice(0, 120);
}

export function browserFamily(userAgent: string): string {
  const system = /iPhone|iPad|iPod/.test(userAgent) ? "iOS"
    : /Android/.test(userAgent) ? "Android"
      : /Mac OS X/.test(userAgent) ? "Mac"
        : /Windows/.test(userAgent) ? "Windows" : "Other";
  const engine = /(?:Edg|EdgiOS)\//.test(userAgent) ? "Edge"
    : /(?:Firefox|FxiOS)\//.test(userAgent) ? "Firefox"
      : /(?:Chrome|CriOS)\//.test(userAgent) ? "Chrome"
        : /Safari\//.test(userAgent) ? "Safari" : "Web view";
  return `${engine} · ${system}`;
}

/*
 * Not the app breaking: a dropped connection, a request the app itself
 * stopped, a browser's note to itself, another script's error it will not
 * describe, and a page from before a deploy asking for a file that is gone
 * (AppUpdateWatcher's to answer).
 */
const NOT_A_CRASH =
  /ResizeObserver loop|^Script error\.?$|Failed to fetch|Load failed|NetworkError|network connection was lost|AbortError|aborted|NotAllowedError|ChunkLoadError|Loading (?:CSS )?chunk|dynamically imported module|Importing a module script failed/i;

export function isWorthReporting(name: string, message: string, stack: string): boolean {
  if (NOT_A_CRASH.test(`${name}: ${message}`) || NOT_A_CRASH.test(message)) return false;
  return !/(?:chrome|moz|safari(?:-web)?)-extension:\/\//.test(stack);
}

/** Different crashes a page may send; a loop is one crash. */
const MOST_PER_PAGE = 5;
const sent = new Set<string>();

export function reportCrash(kind: CrashKind, problem: unknown) {
  if (typeof window === "undefined" || process.env.NODE_ENV === "development") return;

  const error = problem instanceof Error ? problem : null;
  const message = error?.message ?? (typeof problem === "string" ? problem : "Unknown");
  const stack = error?.stack ?? "";
  if (navigator.webdriver || !isWorthReporting(error?.name ?? "", message, stack)) return;

  const report: CrashReport = {
    kind,
    message: scrubMessage(error?.name ? `${error.name}: ${message}` : message),
    stack: scrubStack(stack),
    page: scrubPage(window.location.pathname),
    version: process.env.NEXT_PUBLIC_APP_VERSION ?? "",
    browser: browserFamily(navigator.userAgent),
  };
  const key = `${report.message}\n${report.stack}`;
  if (sent.has(key) || sent.size >= MOST_PER_PAGE) return;
  sent.add(key);
  sendAndForget("/api/crashes", report);
}

export function forgetSentForTests() {
  sent.clear();
}

/** A crash as the server will keep it, or null when it is not one. */
export function parseCrash(body: Record<string, unknown>): CrashReport | null {
  const { kind } = body;
  if (kind !== "error" && kind !== "rejection" && kind !== "render") return null;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const message = scrubMessage(text(body.message));
  if (!message) return null;
  return {
    kind,
    message,
    stack: scrubStack(text(body.stack)),
    page: scrubPage(text(body.page)),
    version: text(body.version).replace(/[^0-9a-f]/gi, "").slice(0, 40),
    browser: text(body.browser).replace(/[^A-Za-z ·]/g, "").slice(0, 40),
  };
}
