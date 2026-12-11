import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import SoulWorldSync from "@/components/shop/SoulWorldSync";
import { soulWorld } from "@/lib/yumi3d/souls/world";

const kept = { items: [{ created_at: new Date(2026, 11, 10, 21).toISOString(), word: "mare", word_language: "it", texts: { it: "mare" } }] };
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => kept }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "it" }) }));
vi.mock("@/lib/shop/wornOutfit", () => ({ useKeptOutfit: () => ({}) }));

afterEach(() => { vi.useRealTimers(); });

describe("the app left open overnight", () => {
  it("starts the day's words again at midnight, and keeps the last one in the locket", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 10, 23, 30) });
    render(<SoulWorldSync />);
    expect(soulWorld().study).toBeCloseTo(1 / 9);
    act(() => { vi.advanceTimersByTime(31 * 60_000); });
    expect(soulWorld()).toMatchObject({ study: 0, word: "mare" });
  });
});
