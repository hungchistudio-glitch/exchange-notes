import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useStandingEgg } from "@/components/family/useStandingEgg";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

/* One place beside Yumi, and two that stand an egg there: the one ready to be
   opened (EggAtHome.tsx) and the one still being looked after (EggInCare.tsx).
   As the last word goes in, one takes over from the other within a frame; on
   2026-12-31 the ready egg went with the one in care, and a new reader was
   asked to tap an egg that was not there. */

type Beside = Parameters<NonNullable<YumiSceneHandle["setBeside"]>>[0];

let beside: Beside = null;
let frames: FrameRequestCallback[] = [];
const layer = document.createElement("div");
const canvas = layer.appendChild(document.createElement("canvas"));
/** Her scene: what was asked for last stands there, and is drawn from then on. */
const scene = {
  setBeside: (next: Beside) => { beside = next; },
  besideBox: () => (beside ? { canvas, left: 10, top: 20, width: 58, height: 78 } : null),
} as unknown as YumiSceneHandle;
const herScene = () => scene;
const nothing = () => {};

function Egg({ name, standing, size }: { name: string; standing: boolean; size?: number }) {
  const { keyRef, inScene } = useStandingEgg({ standing, shown: true, scene: herScene, size, onPress: nothing });
  return standing && inScene ? <button ref={keyRef} type="button" data-egg={name} /> : null;
}
/** In the order the homes have them (HomeFamily.tsx), or the other way about. */
const Home = ({ ready, turned = false }: { ready: boolean | null; turned?: boolean }) => {
  const both = [<Egg key="ready" name="ready" standing={ready === true} />, <Egg key="care" name="care" standing={ready === false} size={0.86} />];
  return <>{turned ? both.reverse() : both}</>;
};
const pass = (count = 4) => { for (let i = 0; i < count; i++) act(() => { const now = frames; frames = []; for (const each of now) each(performance.now()); }); };
const key = (name: string) => document.querySelector<HTMLElement>(`[data-egg=${name}]`);

beforeEach(() => {
  beside = null;
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (each: FrameRequestCallback) => frames.push(each));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => { frames[id - 1] = () => {}; });
  return () => vi.unstubAllGlobals();
});

describe.each([["as the homes have them", false], ["the other way about", true]])("the egg beside her, %s", (_, turned) => {
  it("stays as its last word goes in", () => {
    const { rerender } = render(<Home ready={false} turned={turned} />);
    pass();
    expect(beside).toMatchObject({ size: 1.2 * 0.86 });
    expect(key("care")?.style.visibility).toBe("visible");

    rerender(<Home ready turned={turned} />);
    pass();
    expect(beside).toMatchObject({ size: 1.2 });
    expect(key("care")).toBeNull();
    expect(key("ready")?.style.visibility).toBe("visible");
  });

  it("is taken away once it has hatched, and another can stand there", () => {
    const { rerender, unmount } = render(<Home ready turned={turned} />);
    pass();
    rerender(<Home ready={null} turned={turned} />);
    pass();
    expect(beside).toBeNull();
    rerender(<Home ready={false} turned={turned} />);
    pass();
    expect(key("care")?.style.visibility).toBe("visible");
    unmount();
    expect(beside).toBeNull();
  });
});
