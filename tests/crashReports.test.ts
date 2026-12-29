import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { browserFamily, forgetSentForTests, isWorthReporting, parseCrash, reportCrash, scrubMessage, scrubPage, scrubStack } from "@/lib/crash/report";
import { isFunnelEvent } from "@/lib/analytics/funnel";
import { forgetCountedForTests, track } from "@/lib/analytics/track";

/* Chi, 2026-12-21: 匿名漏斗數字, 當機自動回報. What leaves the device names
   nobody and quotes nothing. */

describe("what a crash says about itself", () => {
  it("drops everything a message might quote", () => {
    expect(scrubMessage(`Unexpected token in "my secret note" at me@example.com`)).toBe("Unexpected token in <text> at <email>");
    expect(scrubMessage("Cannot read 台南的午後 of undefined")).toBe("Cannot read <text> of undefined");
    expect(scrubMessage("Failed at https://x.test/a?word=hola 1234567")).toBe("Failed at <url> <n>");
    expect(scrubMessage("Cannot read properties of undefined (reading 'map')")).toBe("Cannot read properties of undefined (reading <text>)");
  });

  it("keeps where it happened, without hosts or queries", () => {
    const stack = "TypeError: secret\n    at draw (https://site.test/_next/static/chunks/a1.js?dpl=9:12:34)\nnothing here";
    expect(scrubStack(stack)).toBe("at draw (/_next/static/chunks/a1.js:12:34)");
    expect(scrubPage("/messages/6f1c2b1a-0000-4000-8000-000000000000?x=1")).toBe("/messages/:id");
  });

  it("leaves out what is not the app breaking", () => {
    for (const message of ["Script error.", "Failed to fetch", "Load failed", "ResizeObserver loop completed with undelivered notifications."]) {
      expect(isWorthReporting("", message, "")).toBe(false);
    }
    expect(isWorthReporting("TypeError", "x is not a function", "at chrome-extension://abc/a.js:1:2")).toBe(false);
    expect(isWorthReporting("TypeError", "x is not a function", "at /a.js:1:2")).toBe(true);
  });

  it("names a kind of browser, not a device", () => {
    expect(browserFamily("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari · iOS");
  });

  it("is scrubbed again on the server, which trusts nobody", () => {
    expect(parseCrash({ kind: "nope", message: "x" })).toBeNull();
    const crash = parseCrash({ kind: "error", message: `bad "word"`, stack: "", page: "/a?b=c", version: "abc123<script>", browser: "Safari · iOS<b>" });
    expect(crash).toMatchObject({ message: "bad <text>", page: "/a", version: "abc123c" });
    expect(crash!.browser).not.toContain("<");
  });
});

describe("what is sent", () => {
  const send = vi.fn(async (...args: [string, RequestInit]) => {
    void args;
    return new Response(null, { status: 204 });
  });
  beforeEach(() => {
    forgetSentForTests();
    forgetCountedForTests();
    send.mockClear();
    vi.stubGlobal("fetch", send);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends a crash once, without cookies", () => {
    const broken = new TypeError("x is not a function");
    broken.stack = "at /_next/a.js:1:2";
    reportCrash("error", broken);
    reportCrash("error", broken);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBe("/api/crashes");
    expect(send.mock.calls[0][1].credentials).toBe("omit");
  });

  it("counts only the steps on the list, once an opening, and never their properties", () => {
    track("landing_view", { source: "hero" });
    track("landing_view");
    track("notes.created", { noteId: "n1" });
    expect(send).toHaveBeenCalledTimes(1);
    // The place is the visit's own (lib/analytics/source.ts, since 2026-12-29), not the "hero" it was handed.
    expect(JSON.parse(String(send.mock.calls[0][1].body))).toEqual({ event: "landing_view", language: "en", source: "direct", arrived: true });
    expect(isFunnelEvent("notes.created")).toBe(false);
  });
});
