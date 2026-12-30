import { readFileSync } from "node:fs";

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import SegmentedControl from "@/components/foundation/forms/SegmentedControl";
import FriendQrScanner from "@/components/friends/FriendQrScanner";
import MenuCamera from "@/components/scanner/MenuCamera";

/* =========================================================
   Keys that lie on the camera's own picture

   A page's colours are made for a page. The menu scanner's language keys
   took the page's soft ink onto a dark scrim and could hardly be seen in
   Standard, and Cosmic, which swaps white for obsidian, made the photo
   camera's shutter a black disc on whatever was behind it (Chi, 2026-12-29).
   What is over a lens is white on dark in both.
   ========================================================= */

const TOKEN = /\b(bg|text|border)-(white|black|ink-)/;

const options = [
  { value: "en", content: "EN", label: "English" },
  { value: "ja", content: "JA", label: "日本語" },
];

describe("a choice drawn over a picture", () => {
  it("is white on a dark scrim, and the chosen one the other way round, in colours no mode swaps", () => {
    render(<SegmentedControl options={options} value="en" onChange={vi.fn()} groupLabel="Language" overPhoto />);
    const group = screen.getByRole("radiogroup", { name: "Language" });
    expect(group).toHaveClass("bg-[#000000]/45");
    expect(screen.getByRole("radio", { name: "English" })).toHaveClass("bg-[#ffffff]", "text-[#000000]");
    expect(screen.getByRole("radio", { name: "日本語" })).toHaveClass("text-[#ffffff]");
    for (const part of [group, ...screen.getAllByRole("radio")]) expect(part.className).not.toMatch(TOKEN);
  });

  it("keeps the page's own colours everywhere else", () => {
    render(<SegmentedControl options={options} value="en" onChange={vi.fn()} groupLabel="Language" />);
    expect(screen.getByRole("radio", { name: "English" })).toHaveClass("bg-black", "text-white");
    expect(screen.getByRole("radio", { name: "日本語" })).toHaveClass("text-ink-soft");
  });

  it("is what the menu scanner draws its languages with", () => {
    render(
      <MenuCamera detected={false} targetLanguage="en" onTargetLanguageChange={vi.fn()} onDetectionChange={vi.fn()} onCaptured={vi.fn()} onClose={vi.fn()} />,
    );
    const keys = screen.getAllByRole("radio");
    expect(keys.length).toBeGreaterThanOrEqual(7);
    for (const key of keys) expect(key.className).not.toMatch(TOKEN);
  });
});

describe("Yumi Cosmic over a lens", () => {
  const value = (css: string, name: string) => css.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`))?.[1];

  it("gives white and black back Standard's paper and ink", () => {
    const rule = readFileSync("app/cosmic.css", "utf8").match(/html\[data-interface-mode="yumi-cosmic"\] \.over-lens \{([^}]*)\}/)?.[1] ?? "";
    const standard = readFileSync("app/tactile.css", "utf8");
    for (const name of ["--color-white", "--color-black"]) {
      expect(value(rule, name)).toBeTruthy();
      expect(value(rule, name)).toBe(value(standard, name));
    }
  });

  it("on the photo camera and on the friend scanner's frame", () => {
    expect(readFileSync("components/camera/TargetCamera.tsx", "utf8")).toMatch(/<section data-over-sheets="" className="over-lens /);
    expect(FriendQrScanner).toBeTypeOf("function");
    expect(readFileSync("components/friends/FriendQrScanner.tsx", "utf8")).toMatch(/className="over-lens [^"]*border-white\/80"/);
  });
});
