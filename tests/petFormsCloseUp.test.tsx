import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LANGUAGE_CODES } from "@/lib/languages";
import { toTraditional } from "@/lib/chinese/toTraditional";
import type { WardrobeState } from "@/lib/shop/wallet";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

/* =========================================================
   A little one close up, by its form (Chi, 2026-12-13: 三個都做):
   it is called what its form is, the panel shows its five forms with the
   next one as a shadow, and whatever it says comes out of its mouth in a
   bubble of its form's own shape.
   ========================================================= */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "it", supportLanguage: "en" }) }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => ({ items: [], updateItem: vi.fn() }) }));
vi.mock("@/lib/spokenWords", async original => ({ ...(await original<typeof import("@/lib/spokenWords")>()), playSpoken: vi.fn(), stopSpoken: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

const DAY = 86_400_000;
type Told = Pick<WardrobeState, "companions" | "friends" | "egg">;

afterEach(() => { vi.useRealTimers(); });

async function closeUp(id: string, words: number, handle: Partial<YumiSceneHandle> = {}, waiting?: { onEvolve: (id: string) => void }) {
  const { tellFamily, ripePets, heardNews } = await import("@/lib/shop/family");
  const told: Told = { companions: { [id]: { since: Date.now() - 34 * DAY, words } }, friends: [], egg: null };
  tellFamily(told);
  // Its evolutions have been watched, but for one that waits for it.
  if (!waiting) ripePets().forEach(one => heardNews(one));
  const { default: PieceCloseUp } = await import("@/components/family/PieceCloseUp");
  const her = { lookClosely: vi.fn(() => true), lookAt: vi.fn(), turnClose: vi.fn(), stirPiece: vi.fn(), closeness: vi.fn(() => 0), ...handle };
  const slot = (await import("@/lib/shop/catalog")).shopItem(id)!.slot;
  return render(<PieceCloseUp piece={id} outfit={{ [slot]: id }} lend={() => ({ handle: her as unknown as YumiSceneHandle, giveBack: vi.fn() })} onGone={vi.fn()} onEvolve={waiting?.onEvolve} />);
}

describe("what each form is called", () => {
  it("has a name for every form after the first, in all seven languages, the Chinese in Traditional characters", async () => {
    const { FORM_NAMES, formName } = await import("@/lib/shop/formNames");
    const { COMPANION_ITEMS, HATCHLING_ITEMS, isLittleOne } = await import("@/lib/shop/companionCollection");
    const little = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].map(item => item.id).filter(isLittleOne);
    expect(Object.keys(FORM_NAMES).sort()).toEqual([...little].sort());
    for (const id of little) {
      const names = FORM_NAMES[id];
      expect(names, id).toHaveLength(4);
      for (const language of Object.keys(names[0])) {
        const each = names.map(name => name[language as keyof typeof name]);
        expect(each.every(name => name.trim().length > 0), `${id} in ${language}`).toBe(true);
        expect(new Set(each).size, `${id}'s forms in ${language} are each their own`).toBe(4);
      }
      expect(Object.keys(names[0])).toHaveLength(LANGUAGE_CODES.length);
      for (const name of names) expect(toTraditional(name["traditional-chinese"])).toBe(name["traditional-chinese"]);
    }
    // As the preview sheet Chi approved names them; the first form is the shop's piece.
    expect(FORM_NAMES["pal-fox"].map(name => name["traditional-chinese"])).toEqual(["燈火小狐", "水晶狐", "狐火武士", "九尾天狐"]);
    expect(formName("pal-fox", 0, "english")).toBe((await import("@/lib/shop/catalog")).shopItem("pal-fox")!.names.english);
    expect(formName("pal-fox", 4, "japanese")).toBe("九尾の天狐");
  });
});

describe("its close-up", () => {
  it("is called what its form is, and shows the five forms with the next one's shadow", async () => {
    vi.useFakeTimers();
    const formShadow = vi.fn(() => "data:image/png;base64,AAAA");
    await closeUp("pal-fox", 40, { formShadow });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Crystal fox");
    const forms = screen.getByRole("list", { name: "How it grows" });
    const steps = [...forms.querySelectorAll("li")];
    expect(steps.map(step => step.dataset.step)).toEqual(["past", "past", "now", "next", "later"]);
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(steps[3]).toHaveTextContent("Next form");
    // Drawn once the camera has come, in a quiet moment: the form after this one.
    expect(formShadow).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(formShadow).toHaveBeenCalledWith("pal-fox", 3);
  });

  it("has nothing ahead of it at its last form", async () => {
    vi.useFakeTimers();
    const formShadow = vi.fn(() => null);
    await closeUp("pal-fox", 400, { formShadow });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Nine-tailed sky fox");
    expect([...screen.getByRole("list", { name: "How it grows" }).querySelectorAll("li")].map(step => step.dataset.step)).toEqual(["past", "past", "past", "past", "now"]);
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(formShadow).not.toHaveBeenCalled();
  });

  it("keeps the form it has while it waits to evolve, says it is ready, and can be asked to (Chi, 2026-12-15)", async () => {
    vi.useFakeTimers();
    const { familyForPreview } = await import("@/lib/shop/family");
    familyForPreview({ companions: { "pal-fox": { since: Date.now(), words: 40 } }, seen: { "pal-fox": { stage: 2, day: 34 } } });
    const onEvolve = vi.fn();
    await closeUp("pal-fox", 120, { formShadow: vi.fn(() => null) }, { onEvolve });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Crystal fox");
    const steps = [...screen.getByRole("list", { name: "How it grows" }).querySelectorAll("li")];
    expect(steps.map(step => step.dataset.step)).toEqual(["past", "past", "now", "next", "later"]);
    expect(steps[3].style.getPropertyValue("--reach")).toBe("1");
    expect(screen.getByText("Ready to evolve.")).toBeInTheDocument();
    act(() => { screen.getByRole("button", { name: "Evolve" }).click(); });
    expect(onEvolve).toHaveBeenCalledExactlyOnceWith("pal-fox");
  });

  it("says its words from its mouth, in its form's bubble, beside its head, and only its own", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { petSpoken } = await import("@/lib/shop/petSpeech");
    const mouthOf = vi.fn(() => ({ x: 200, y: 300, hx: 200, hy: 260, r: 60 }));
    await closeUp("pal-fox", 120, { mouthOf });
    const bubble = () => document.querySelector<HTMLElement>("[data-piece-close-up] [data-form]");
    expect(bubble()).toBeNull();

    // Another little one speaking is not this one.
    act(() => petSpoken("pal-bat", "ciao", "it-IT", { call: false }).onStart?.());
    expect(bubble()).toBeNull();

    const said = petSpoken("pal-fox", "farfalla", "it-IT", { call: false });
    act(() => said.onStart?.());
    expect(bubble()).toHaveTextContent("farfalla");
    expect(bubble()).toHaveAttribute("data-form", "3");
    expect(bubble()).toHaveAttribute("aria-hidden", "true");
    expect(mouthOf).toHaveBeenCalledWith("pal-fox");
    // Beside its head, level with its eyes, never over its face; the tail down to its mouth.
    const [, left, top] = bubble()!.style.transform.match(/translate3d\(([\d.]+)px, ([\d.]+)px/)!.map(Number);
    expect(left).toBeGreaterThanOrEqual(200 + 60 * 0.78);
    expect(top).toBeLessThan(260);
    expect(bubble()!.style.getPropertyValue("--tail-length")).toMatch(/px$/);

    // Kept a moment after the last syllable, then gone.
    act(() => said.onEnd?.());
    expect(bubble()).not.toBeNull();
    act(() => { vi.advanceTimersByTime(1400); });
    expect(bubble()).toHaveAttribute("data-going", "true");
    act(() => { vi.advanceTimersByTime(200); });
    expect(bubble()).toBeNull();
  });
});
