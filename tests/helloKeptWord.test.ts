import { beforeEach, describe, expect, it } from "vitest";

import { FIXTURE_LIBRARY, FIXTURE_STAR_COSMIC } from "@/lib/hello/fixtures";
import { forgetGift, giftFrom, giftSides, rememberGift, waitingGift } from "@/lib/hello/keptWord";
import { outsideHref, outsideWay } from "@/lib/hello/outside";

const KEY = "exchange-notes:hello:kept-word";
const DAY = 24 * 60 * 60 * 1000;

describe("the word waiting for its account", () => {
  beforeEach(() => window.localStorage.clear());
  const gift = giftFrom({ ...FIXTURE_LIBRARY, id: "walk-hello-3" }, "Chi");

  it("is what the page showed, and nothing about who sent it but the name on it", () => {
    rememberGift(gift);
    expect(waitingGift()).toMatchObject({ id: "walk-hello-3", from: "Chi", pair: ["en", "zh-TW"], sense: { fr: { text: "bibliothèque" } } });
    expect(window.localStorage.getItem(KEY)).not.toContain(FIXTURE_LIBRARY.sender.exchangeId);
    forgetGift();
    expect(waitingGift()).toBeNull();
  });

  it("waits a week, and no longer", () => {
    rememberGift(gift, 0);
    expect(waitingGift(6 * DAY)).not.toBeNull();
    expect(waitingGift(8 * DAY)).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it.each([
    ["not JSON", "library"],
    ["an id of another shape", JSON.stringify({ ...gift, id: "../home", at: Date.now() })],
    ["the same language twice", JSON.stringify({ ...gift, pair: ["en", "en"], at: Date.now() })],
    ["no word in it", JSON.stringify({ ...gift, sense: { en: { text: " " }, de: { text: "Bibliothek" } }, at: Date.now() })],
  ])("is dropped when it is %s", (_, raw) => {
    window.localStorage.setItem(KEY, raw);
    expect(waitingGift()).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
});

describe("the two sides it is saved as", () => {
  it("are the reader's own languages, whichever two the page showed", () => {
    expect(giftSides(FIXTURE_LIBRARY, "fr", "ko")).toMatchObject({ termLanguage: "fr", term: "bibliothèque", translationLanguage: "ko", translation: "도서관", partOfSpeech: "noun" });
  });

  it("fall back to one its sender chose, never filing a word under a language it is not in", () => {
    /* The star has no Italian; its pair is Spanish and French. */
    expect(giftSides(FIXTURE_STAR_COSMIC, "it", "es")).toMatchObject({ termLanguage: "fr", term: "étoile", translationLanguage: "es", translation: "estrella" });
    expect(giftSides(FIXTURE_STAR_COSMIC, "it", "en")).toMatchObject({ termLanguage: "es", term: "estrella", translationLanguage: "en", translation: "star" });
    expect(giftSides(FIXTURE_STAR_COSMIC, "es", "it")).toMatchObject({ termLanguage: "es", translationLanguage: "fr", translation: "étoile" });
  });
});

describe("out of another app's browser", () => {
  const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23B85";
  const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";

  it.each([
    [`${PHONE} Instagram 410.0.0.33.74 (iPhone17,1; iOS 26_1)`, "ios"],
    [`${PHONE} Barcelona 380.0.0.30.84 (iPhone17,1; iOS 26_1)`, "ios"],
    [`${PHONE} [FBAN/FBIOS;FBAV/530.0.0.42.70]`, "ios"],
    [`${PHONE} Safari Line/15.20.0`, "line"],
    [`${ANDROID.replace("Pixel 10", "Pixel 10; wv")} Line/15.20.0/IAB`, "line"],
    [`${ANDROID.replace("Pixel 10", "Pixel 10; wv")} Instagram 410.0.0.33.74 Android`, "android"],
    /* An app that does not say which: Android itself marks the page as inside one. */
    [ANDROID.replace("Pixel 10", "Pixel 10; wv"), "android"],
    [`${PHONE.replace("Mobile/23B85", "Version/26.1 Mobile/23B85 Safari/604.1")}`, null],
    [ANDROID, null],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36 Line/9.0", null],
    ["", null],
    [null, null],
  ])("%s → %s", (agent, way) => {
    expect(outsideWay(agent)).toBe(way);
  });

  it("each way keeps the page's address", () => {
    const page = "https://exchange-notes-app.vercel.app/a-word-to-invite-you/abc?x=1#top";
    expect(outsideHref("line", page)).toBe("https://exchange-notes-app.vercel.app/a-word-to-invite-you/abc?x=1&openExternalBrowser=1#top");
    expect(outsideHref("ios", page)).toBe("x-safari-https://exchange-notes-app.vercel.app/a-word-to-invite-you/abc?x=1");
    expect(outsideHref("android", page)).toBe("intent://exchange-notes-app.vercel.app/a-word-to-invite-you/abc?x=1#Intent;scheme=https;end");
  });
});
