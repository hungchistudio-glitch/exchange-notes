import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import nextConfig from "../next.config";

/*
 * Only this site may frame the app (the computer's phone-width column is the
 * site framing itself), and no file is read as a type it was not sent as
 * (Chi, 2026-12-09: 徹底檢查整個app).
 */
describe("security headers", () => {
  it("are sent with every answer", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const everything = rules.find((rule) => rule.source === "/:path*");
    const headers = Object.fromEntries((everything?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]));
    expect(headers["content-security-policy"]).toBe("frame-ancestors 'self'");
    expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("keep the column's shell from being framed at all, whichever address it answers", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    // next.config's headers replace a route's own: the shell's rule comes last.
    const shell = rules.at(-1);
    expect(shell?.source).toBe("/phone-frame");
    const headers = Object.fromEntries((shell?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]));
    expect(headers["content-security-policy"]).toBe("frame-ancestors 'none'");
    expect(headers["x-frame-options"]).toBe("DENY");
    // A page answered with the shell is matched on the page's own address.
    const proxy = readFileSync("proxy.ts", "utf8");
    expect(proxy).toContain(`response.headers.set("x-frame-options", "DENY")`);
    expect(proxy).toContain(`response.headers.set("content-security-policy", "frame-ancestors 'none'")`);
  });

  it("never take away the camera or the microphone from the phone-width column", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const keys = rules.flatMap((rule) => rule.headers.map((h) => h.key.toLowerCase()));
    expect(keys).not.toContain("permissions-policy");
  });
});
