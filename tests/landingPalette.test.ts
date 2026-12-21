import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const landingCss = readFileSync(
  resolve(process.cwd(), "components/landing/LandingPage.module.css"),
  "utf8",
);

function channelToLinear(channel: number) {
  const srgb = channel / 255;
  return srgb <= 0.04045
    ? srgb / 12.92
    : ((srgb + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)
    ?.map((channel) => channelToLinear(Number.parseInt(channel, 16)));

  if (!channels || channels.length !== 3) {
    throw new Error(`Expected a six-digit hex colour, received ${hex}`);
  }

  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(foreground: string, background: string) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function landingPalette() {
  /* The navy-and-ice block is the last `.page` rule that sets the paper:
     it overrides the base for everyone (Chi, 2026-12-05; celadon before). */
  const block = [...landingCss.matchAll(/^\.page \{([\s\S]*?)\n\}/gm)]
    .map((match) => match[1])
    .filter((body) => body.includes("--landing-paper"))
    .at(-1);

  if (!block || !block.includes("--landing-paper: #e9eef4")) {
    throw new Error("The landing page has no navy-and-ice palette");
  }

  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(
      ([, name, value]) => [name, value.toLowerCase()],
    ),
  );
}

describe("the public landing page's navy-and-ice palette", () => {
  it("is navy and ice whatever the device appearance, without changing the signed-in mode", () => {
    expect(landingCss).toContain("color-scheme: light;");
    expect(landingCss).not.toContain("prefers-color-scheme");
  });

  it.each([
    ["landing-ink", "landing-paper"],
    ["landing-soft", "landing-paper"],
    ["landing-faint", "landing-paper"],
    ["landing-ink", "landing-card"],
    ["landing-soft", "landing-card"],
    ["landing-faint", "landing-card"],
    ["landing-on-ink", "landing-ink"],
    ["landing-recognition-ink", "landing-amber-wash"],
    ["landing-amber", "landing-paper"],
  ])("keeps %s readable on %s", (foregroundName, backgroundName) => {
    const palette = landingPalette();
    const foreground = palette[foregroundName];
    const background = palette[backgroundName];

    expect(foreground, `${foregroundName} should be a solid colour`).toBeDefined();
    expect(background, `${backgroundName} should be a solid colour`).toBeDefined();
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });
});

/* Yumi Cosmic clears <main>'s ground, so the landing lies on the night and
   its words on the sea take the --night-* tokens (Chi, 2026-12-20: 極光標題,
   after "很多地方看不清楚"). */
function cosmicPalette() {
  const block = landingCss.match(/^:global\(html\[data-interface-mode="yumi-cosmic"\]\) \.page \{([\s\S]*?)\n\}/m)?.[1];
  if (!block) throw new Error("The landing page has no Yumi Cosmic palette");
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6}|[\d.]+);/gi)].map(([, name, value]) => [name, value.toLowerCase()]),
  );
}

describe("the landing on Yumi Cosmic's night", () => {
  it("has its own ground: the paper by day, the night in Cosmic", () => {
    expect(landingPalette()["landing-ground"]).toBe(landingPalette()["landing-paper"]);
    expect(cosmicPalette()["landing-ground"]).toBe("#080b10");
  });

  it("draws the caustic light at half strength in Cosmic", () => {
    expect(landingCss).toMatch(/--landing-caustic: 1;/);
    expect(Number(cosmicPalette()["landing-caustic"])).toBe(0.5);
  });

  it.each([
    ["night-title", 7],
    ["night-title-top", 7],
    ["night-title-mid", 7],
    ["night-title-low", 7],
    ["night-body", 7],
    ["night-faint", 4.5],
    ["night-accent", 4.5],
  ])("keeps %s readable on the night", (name, least) => {
    const night = cosmicPalette();
    expect(night[name], `${name} should be a solid colour`).toMatch(/^#[0-9a-f]{6}$/);
    expect(contrast(night[name], night["landing-ground"])).toBeGreaterThanOrEqual(least);
  });

  it("puts no pseudo-element inside :is(), where it drops the whole rule", () => {
    for (const file of [
      "components/landing/LandingPage.module.css",
      "components/landing/story/YumiOriginStory.module.css",
      "components/landing/sections/LandingSections.module.css",
      "app/arrivals.css",
    ]) {
      const css = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(css, file).not.toMatch(/:is\([^)]*::/);
    }
  });
});
