import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

import { GET } from "@/app/phone-frame/route";
import { FRAME_ASKED_HEADER, FRAME_PATH, frameSource, shouldFrame } from "@/lib/frame/phoneFrame";
import { proxy } from "@/proxy";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: async () => ({}) } }),
}));

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";
const IPAD_CHROME = "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1";
const ANDROID_TABLET = "Mozilla/5.0 (Linux; Android 15; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const page = { method: "GET", path: "/home", dest: "document", userAgent: MAC, accept: "text/html,application/xhtml+xml" };

describe("every page in a phone's proportions", () => {
  it("frames a computer's page load", () => {
    expect(shouldFrame(page)).toBe(true);
  });

  it("frames a tablet, however it names itself", () => {
    expect(shouldFrame({ ...page, userAgent: IPAD_CHROME })).toBe(true);
    expect(shouldFrame({ ...page, userAgent: ANDROID_TABLET })).toBe(true);
  });

  it("never frames a phone", () => {
    expect(shouldFrame({ ...page, userAgent: IPHONE })).toBe(false);
    expect(shouldFrame({ ...page, userAgent: ANDROID })).toBe(false);
  });

  it("never frames a search engine, which the shell would tell to stay away", () => {
    for (const userAgent of [
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/140.0 Safari/537.36",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/140.0 Safari/537.36",
      "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)",
      "Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)",
    ]) {
      expect(shouldFrame({ ...page, path: "/", userAgent })).toBe(false);
    }
  });

  it("serves the column's own request, and anything not a page load, as it is", () => {
    expect(shouldFrame({ ...page, dest: "iframe" })).toBe(false);
    expect(shouldFrame({ ...page, dest: "empty" })).toBe(false);
    expect(shouldFrame({ ...page, dest: null })).toBe(false);
    expect(shouldFrame({ ...page, method: "POST" })).toBe(false);
    expect(shouldFrame({ ...page, accept: "text/x-component" })).toBe(false);
    expect(shouldFrame({ ...page, path: FRAME_PATH })).toBe(false);
    expect(shouldFrame({ ...page, path: "/standard-home-review" })).toBe(false);
  });

  it("goes by the service worker's word when the browser has none", async () => {
    const framed = async (headers: Record<string, string>) => {
      const answer = await proxy(new NextRequest("https://exchange-notes-app.vercel.app/home", {
        headers: { "user-agent": MAC, accept: "text/html", ...headers },
      }));
      return answer.headers.get("x-middleware-rewrite")?.includes(FRAME_PATH) ?? false;
    };
    expect(await framed({ "sec-fetch-dest": "document" })).toBe(true);
    expect(await framed({ "sec-fetch-dest": "empty", "x-exchange-notes-for": "document" })).toBe(true);
    expect(await framed({ "sec-fetch-dest": "empty", "x-exchange-notes-for": "iframe" })).toBe(false);
    // A page being kept for later (OfflinePageKeeper), and the frame's own page load.
    expect(await framed({ "sec-fetch-dest": "empty" })).toBe(false);
    expect(await framed({ "sec-fetch-dest": "iframe", "x-exchange-notes-for": "document" })).toBe(false);
  });

  it("only ever points the column at a page of this site", () => {
    expect(frameSource("/vocabulary?tab=due")).toBe("/vocabulary?tab=due");
    expect(frameSource("//evil.example/")).toBe("/");
    expect(frameSource("/\\evil.example")).toBe("/");
    expect(frameSource("https://evil.example/")).toBe("/");
    expect(frameSource(`${FRAME_PATH}?src=/`)).toBe("/");
    expect(frameSource(null)).toBe("/");
  });

  it("answers with a column the service worker will not keep, and that no one can frame", async () => {
    const response = GET(new Request(`http://localhost${FRAME_PATH}?src=%2Fhome&look=cosmic`));
    expect(response.headers.get("x-exchange-notes-frame")).toBe("1");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    const html = await response.text();
    expect(html).toContain('src="/home"');
    expect(html).toContain('data-look="cosmic"');
    expect(html).not.toContain('class="device"');
  });

  it("shows the page that was asked for, told of the rewritten address or only of the first one", async () => {
    const answer = await proxy(new NextRequest("http://localhost/vocabulary?tab=due", {
      headers: { "user-agent": MAC, accept: "text/html", "sec-fetch-dest": "document", cookie: "exchange-notes-interface-mode=yumi-cosmic" },
    }));
    const asked = answer.headers.get(`x-middleware-request-${FRAME_ASKED_HEADER}`)!;
    // On Vercel, and by `next start`.
    for (const request of [new Request(answer.headers.get("x-middleware-rewrite")!), new Request("http://localhost/vocabulary?tab=due", { headers: { [FRAME_ASKED_HEADER]: asked } })]) {
      const html = await GET(request).text();
      expect(html).toContain('src="/vocabulary?tab=due"');
      expect(html).toContain('data-look="cosmic"');
    }
  });

  it("escapes what it is given", async () => {
    const html = await GET(new Request(`http://localhost${FRAME_PATH}?src=${encodeURIComponent('/a"><script>x</script>')}`)).text();
    expect(html).not.toContain("<script>x</script>");
  });
});
