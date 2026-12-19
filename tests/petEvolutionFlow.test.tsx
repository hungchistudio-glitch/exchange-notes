import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { doneSpeaking, resetSpeakingForTests, startSpeaking } from "@/lib/home/speaking";
import { familyForPreview, formOf } from "@/lib/shop/family";
import type { GrowthStage } from "@/lib/shop/growth";
import { wearForPreview } from "@/lib/shop/wornOutfit";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";
import { Gathering, shake, tremor } from "@/lib/yumi3d/ripe";

/* From the word a pet was waiting for to its evolution (Chi, 2026-12-15:
   進化膠囊 · 保持尚未進化的樣子 · 點牠才進化): its capsule on any page, the pet
   waiting as it is on the home, and the tap that starts it. */

const page = vi.hoisted(() => ({ path: "/vocabulary", push: vi.fn(), coach: 99, still: false, film: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path, useRouter: () => ({ push: page.push }) }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useReducedMotion", () => ({ default: () => page.still }));
vi.mock("@/lib/home/tutorialCoach", async original => ({ ...(await original<typeof import("@/lib/home/tutorialCoach")>()), COACH_FINISHED: 99, getCoachStep: () => page.coach }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/components/family/EvolutionStage", () => ({
  default: (props: { id: string; from: number; to: number; onCovered: () => Promise<unknown>; onSeen: () => void; onLeft: () => void; onDone: (played: boolean) => void }) => {
    page.film(props);
    return (
      <div data-testid="film" data-film={`${props.id} ${props.from}-${props.to}`}>
        <button onClick={() => { void props.onCovered(); }}>covered</button><button onClick={props.onSeen}>named</button>
        <button onClick={props.onLeft}>left</button><button onClick={() => props.onDone(true)}>played</button><button onClick={() => props.onDone(false)}>could not</button>
      </div>
    );
  },
}));

const family = (words: number, seen: GrowthStage, id = "pal-fox") =>
  familyForPreview({ companions: { [id]: { since: Date.now(), words } }, seen: { [id]: { stage: seen, day: 1 } } });

beforeEach(() => {
  window.localStorage.clear();
  resetSpeakingForTests();
  Object.assign(page, { path: "/vocabulary", coach: 99, still: false });
  page.push.mockReset();
  page.film.mockReset();
  wearForPreview({ neck: "pal-fox" });
  family(40, 1);
});
afterEach(() => { vi.useRealTimers(); });

describe("its capsule", () => {
  const big = () => document.querySelector("[data-evolution-capsule=big]");
  const small = () => document.querySelector("[data-evolution-capsule=small]");
  async function capsule() {
    vi.useFakeTimers();
    const { default: EvolutionCapsule } = await import("@/components/family/EvolutionCapsule");
    return render(<EvolutionCapsule />);
  }
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  it("comes once the word's own has gone, says who, and leads home", async () => {
    await capsule();
    expect(big()).toBeNull();
    await pass(1_300);
    expect(big()).toHaveAttribute("data-element", "fire");
    expect(screen.getByText("The fox is ready to evolve!")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Go home to evolve" }));
    expect(page.push).toHaveBeenCalledExactlyOnceWith("/home");
  });

  it("shrinks when left alone, waits, and is not told a second time", async () => {
    const first = await capsule();
    await pass(1_300);
    await pass(10_100);
    await pass(500);
    expect(big()).toBeNull();
    expect(small()).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /ready to evolve/ }));
    expect(page.push).toHaveBeenCalledWith("/home");
    first.unmount();
    await capsule();
    await pass(5_000);
    expect(big()).toBeNull();
    expect(small()).not.toBeNull();
    // Its evolution was watched: nothing waits any more.
    act(() => family(40, 2));
    expect(small()).toBeNull();
  });

  it("is never over a dialog, in the middle of the tour, or where the whole screen is one thing", async () => {
    page.coach = 1;
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    document.body.append(dialog);
    const shown = await capsule();
    await pass(4_500);
    expect(big()).toBeNull();
    page.coach = 99;
    await pass(3_100);
    expect(big()).toBeNull();
    dialog.remove();
    await pass(3_100);
    expect(big()).not.toBeNull();
    shown.unmount();
    page.path = "/capture";
    await capsule();
    await pass(5_000);
    expect(big() ?? small()).toBeNull();
  });

  /* The 2026-12-17 audit (Chi chose all of it): one note at a time, none
     during the tour, told only once it has been seen. */
  it("waits, small one too, until the tour is over", async () => {
    page.coach = 2;
    await capsule();
    await pass(6_000);
    expect(big() ?? small()).toBeNull();
    page.coach = 99;
    await pass(1_500);
    expect(big()).not.toBeNull();
  });

  it("comes after a note already being said, not over it", async () => {
    startSpeaking("family-note");
    await capsule();
    await pass(4_000);
    expect(big()).toBeNull();
    act(() => doneSpeaking("family-note"));
    await pass(1_500);
    expect(big()).not.toBeNull();
  });

  it("is not told when it was gone before it could be seen", async () => {
    const first = await capsule();
    await pass(1_300);
    expect(big()).not.toBeNull();
    await pass(1_000);
    first.unmount();
    await capsule();
    await pass(1_300);
    expect(big()).not.toBeNull();
  });

  it("gets out of the way of a dialog that opens over it", async () => {
    await capsule();
    await pass(1_300);
    expect(big()).not.toBeNull();
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    await act(async () => { document.body.append(dialog); });
    await pass(1_000);
    expect(big()).toBeNull();
    dialog.remove();
  });
});

describe("on the home", () => {
  const scene = { setRipe: vi.fn(), greetPiece: vi.fn(), catchUp: vi.fn(async () => {}) };
  beforeEach(() => { for (const spy of Object.values(scene)) spy.mockClear(); });
  async function home(onPiece = vi.fn()) {
    const { default: HomeFamily } = await import("@/components/family/HomeFamily");
    const handle = () => scene as unknown as YumiSceneHandle;
    render(<HomeFamily outfit={{ neck: "pal-fox" }} piece={null} onPiece={onPiece} lend={() => null} scene={handle} calm />);
    return import("@/components/family/evolveCall");
  }

  it("waits as it is, trembling, and evolves only when it is tapped", async () => {
    const { callEvolution, evolvingNow } = await home();
    expect(scene.setRipe).toHaveBeenLastCalledWith([expect.objectContaining({ id: "pal-fox" })]);
    expect(formOf("pal-fox")).toBe(1);
    expect(screen.queryByTestId("film")).toBeNull();
    // A pet that is not ready is not this home's business: the camera goes up to it as always.
    expect(callEvolution("pal-bat")).toBe(false);
    act(() => { expect(callEvolution("pal-fox")).toBe(true); });
    expect(await screen.findByTestId("film")).toHaveAttribute("data-film", "pal-fox 1-2");
    expect(evolvingNow()).toBe("pal-fox");
    expect(scene.setRipe).toHaveBeenLastCalledWith([]);
    expect(formOf("pal-fox")).toBe(1);
    // Dressed in the new one once the film hides her, and kept once it has been named.
    fireEvent.click(screen.getByText("covered"));
    expect(formOf("pal-fox")).toBe(2);
    expect(scene.catchUp).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText("named"));
    fireEvent.click(screen.getByText("played"));
    expect(formOf("pal-fox")).toBe(2);
    expect(scene.greetPiece).toHaveBeenCalledExactlyOnceWith("pal-fox");
    expect(callEvolution("pal-fox")).toBe(false);
  });

  it("is as it was when the film is left before its name", async () => {
    const { callEvolution } = await home();
    act(() => { callEvolution("pal-fox"); });
    fireEvent.click(await screen.findByText("covered"));
    fireEvent.click(screen.getByText("left"));
    expect(formOf("pal-fox")).toBe(1);
  });

  it("says it in a note, and changes, where nothing may move or the film cannot play", async () => {
    page.still = true;
    const { callEvolution } = await home();
    act(() => { callEvolution("pal-fox"); });
    expect(page.film).not.toHaveBeenCalled();
    await waitFor(() => expect(formOf("pal-fox")).toBe(2));
  });
});

describe("the trembling", () => {
  it("rises, stops at once, and holds still", () => {
    const at = Array.from({ length: 250 }, (_, i) => tremor(i / 100));
    expect(Math.max(...at)).toBeGreaterThan(0.8);
    expect(at[0]).toBe(0);
    expect(at.slice(150).every(one => one === 0)).toBe(true);
    expect(at[100]).toBeGreaterThan(at[50]);
  });

  it("moves it by very little, and not at all between", () => {
    const pet = new THREE.Object3D();
    shake(pet, 1, 0, 0.3);
    expect(pet.position.length()).toBe(0);
    shake(pet, 1, 1, 0.3);
    expect(pet.position.length()).toBeGreaterThan(0);
    expect(pet.position.length()).toBeLessThan(0.03);
  });

  it("has three draws of light, its own colour, and nothing flying under reduced motion", () => {
    const light = new Gathering({ id: "pal-fox", day: "#f0451f", night: "#ff8a4a" });
    expect(light.group.children).toHaveLength(3);
    light.place(new THREE.Vector3(1, 2, 0), 0.3, 0.8, 0);
    light.update(1.2, 0.5, 0, false);
    const specks = light.group.children[2] as THREE.InstancedMesh;
    expect(specks.visible).toBe(true);
    expect((specks.material as THREE.MeshBasicMaterial).color.getHexString()).toBe("f0451f");
    light.update(1.2, 0.5, 1, true);
    expect(specks.visible).toBe(false);
    expect((specks.material as THREE.MeshBasicMaterial).color.getHexString()).toBe("ff8a4a");
    const parent = new THREE.Group();
    parent.add(light.group);
    light.dispose();
    expect(parent.children).toHaveLength(0);
  });
});
