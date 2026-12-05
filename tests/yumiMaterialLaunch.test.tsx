import { StrictMode } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ARM_ROOT, EYE_REST } from "@/lib/yumi3d/actor";
import { ARM_RADIUS, EYE_RADIUS, GAP_HALF, SHELL_RADIUS, TUBE_RADIUS } from "@/lib/yumi3d/anatomy";

/*
 * The shader is mocked: jsdom has no WebGL, and what this file asks is what
 * the film tells the shader to draw, frame by frame, not how it draws it.
 * The 3D Yumi is mocked to a canvas that says it is live when told to.
 */
const mark = vi.hoisted(() => ({
  available: true,
  draws: [] as { beat: number; time: number }[],
}));
vi.mock("@/components/launch/materialMark", async importOriginal => {
  const actual = await importOriginal<typeof import("@/components/launch/materialMark")>();
  return {
    ...actual,
    readMarkColours: () => ({}),
    createMaterialMark: () => mark.available
      ? {
        draw: (now: { beat: number }, _prev: unknown, time: number) => mark.draws.push({ beat: now.beat, time }),
        resize: () => {},
        dispose: () => {},
      }
      : null,
  };
});

const yumi = vi.hoisted(() => ({ goLive: null as null | (() => void) }));
vi.mock("@/components/launch/YumiPrismActor3D", () => ({
  default: ({ onLive }: { onLive?: () => void }) => {
    yumi.goLive = onLive ?? null;
    return <canvas data-testid="yumi-3d" />;
  },
}));

const sounds = vi.hoisted(() => ({ cut: vi.fn(), settle: vi.fn(), unlock: vi.fn(), wake: vi.fn() }));
vi.mock("@/lib/sound/interfaceSounds", () => ({
  interfaceSounds: { cut: sounds.cut, settle: sounds.settle },
  unlockInterfaceSounds: sounds.unlock,
  wakeInterfaceSoundsIfAllowed: sounds.wake,
}));

import YumiMaterialLaunch from "@/components/launch/YumiMaterialLaunch";
import { YUMI_FRONT, parseHex } from "@/components/launch/materialMark";
import {
  YUMI_MATERIAL_DURATION_MS,
  YUMI_MATERIAL_REDUCED_DURATION_MS,
} from "@/components/launch/yumiMaterialTimeline";

const originalAnimate = Object.getOwnPropertyDescriptor(Element.prototype, "animate");

type ControlledAnimation = { duration: number | undefined; cancelled: boolean; finish: () => void };

function installAnimations(throwAt?: number) {
  const created: ControlledAnimation[] = [];
  let calls = 0;
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    writable: true,
    value: (_frames: Keyframe[], options: KeyframeAnimationOptions) => {
      calls += 1;
      if (calls === throwAt) throw new Error("Animation setup failed");
      let resolve!: () => void;
      let reject!: (error: Error) => void;
      const finished = new Promise<void>((onResolve, onReject) => {
        resolve = onResolve;
        reject = onReject;
      });
      const record: ControlledAnimation = { duration: Number(options.duration), cancelled: false, finish: resolve };
      created.push(record);
      return {
        finished,
        currentTime: null,
        cancel() {
          record.cancelled = true;
          reject(new DOMException("Animation cancelled", "AbortError"));
        },
      } as unknown as Animation;
    },
  });
  return created;
}

function disableAnimations() {
  Object.defineProperty(Element.prototype, "animate", { configurable: true, writable: true, value: undefined });
}

async function finishAnimations(animations: ControlledAnimation[]) {
  await act(async () => {
    for (const animation of animations) animation.finish();
  });
}

/* Frames by hand: every callback queued so far runs at `now`. */
let queued: FrameRequestCallback[] = [];
function frame(now: number) {
  act(() => {
    const due = queued;
    queued = [];
    for (const callback of due) callback(now);
  });
}

beforeEach(() => {
  mark.available = true;
  mark.draws = [];
  yumi.goLive = null;
  queued = [];
  for (const fn of Object.values(sounds)) fn.mockReset();
  vi.stubGlobal("requestAnimationFrame", vi.fn((callback: FrameRequestCallback) => {
    queued.push(callback);
    return queued.length;
  }));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});

afterEach(() => {
  if (originalAnimate) Object.defineProperty(Element.prototype, "animate", originalAnimate);
  else Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Yumi Material production opening", () => {
  it("is decoration, runs every track on one clock and hands over once", async () => {
    vi.useFakeTimers();
    const animations = installAnimations();
    const onComplete = vi.fn();
    const { container } = render(<YumiMaterialLaunch launchId="normal" onComplete={onComplete} />);
    const root = container.firstElementChild as HTMLElement;

    expect(root).toHaveAttribute("data-launch-id", "normal");
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(animations.length).toBeGreaterThan(1);
    expect(animations.every(animation => animation.duration === YUMI_MATERIAL_DURATION_MS)).toBe(true);
    expect(sounds.wake).toHaveBeenCalledTimes(1);

    await finishAnimations(animations.slice(0, -1));
    expect(onComplete).not.toHaveBeenCalled();
    await finishAnimations(animations.slice(-1));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(root.style.getPropertyValue("--scene-opacity")).toBe("0");

    act(() => vi.advanceTimersByTime(10000));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("shows a readable static lockup and hands over within 650ms without WAAPI", () => {
    vi.useFakeTimers();
    disableAnimations();
    const onComplete = vi.fn();
    const { container } = render(<YumiMaterialLaunch launchId="fallback" onComplete={onComplete} />);
    const root = container.firstElementChild as HTMLElement;

    expect(root.style.getPropertyValue("--actor-opacity")).toBe("1");
    expect(root.style.getPropertyValue("--wordmark-opacity")).toBe("1");
    expect(root.style.getPropertyValue("--scene-opacity")).toBe("1");
    act(() => vi.advanceTimersByTime(650));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("cancels a partially created film and uses the short static fallback", async () => {
    vi.useFakeTimers();
    const animations = installAnimations(3);
    const onComplete = vi.fn();
    render(<YumiMaterialLaunch launchId="partial" onComplete={onComplete} />);

    expect(animations).toHaveLength(2);
    expect(animations.every(animation => animation.cancelled)).toBe(true);
    await act(async () => vi.advanceTimersByTime(650));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("survives StrictMode without ending the replacement film early", async () => {
    const animations = installAnimations();
    const onComplete = vi.fn();
    render(<StrictMode><YumiMaterialLaunch launchId="strict" onComplete={onComplete} /></StrictMode>);
    const cancelled = animations.filter(animation => animation.cancelled);
    const running = animations.filter(animation => !animation.cancelled);
    expect(cancelled.length).toBeGreaterThan(0);

    await finishAnimations(cancelled);
    expect(onComplete).not.toHaveBeenCalled();
    await finishAnimations(running);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("cancels on unmount and ignores late completion or safety timers", async () => {
    vi.useFakeTimers();
    const animations = installAnimations();
    const onComplete = vi.fn();
    const { unmount } = render(<YumiMaterialLaunch launchId="unmount" onComplete={onComplete} />);
    unmount();
    expect(animations.every(animation => animation.cancelled)).toBe(true);
    await finishAnimations(animations);
    act(() => vi.advanceTimersByTime(10000));
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("shows no control of its own, ends on Escape, and releases a stalled film", async () => {
    vi.useFakeTimers();
    installAnimations();
    const onComplete = vi.fn();
    const { queryByRole, unmount } = render(<YumiMaterialLaunch launchId="skip" onComplete={onComplete} />);
    expect(queryByRole("button")).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onComplete).toHaveBeenCalledTimes(1);
    unmount();

    const stalled = vi.fn();
    render(<YumiMaterialLaunch launchId="stalled" onComplete={stalled} />);
    act(() => vi.advanceTimersByTime(YUMI_MATERIAL_DURATION_MS));
    expect(stalled).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(250));
    expect(stalled).toHaveBeenCalledTimes(1);
  });

  it("runs the reduced-motion version on its shorter clock", async () => {
    const animations = installAnimations();
    const onComplete = vi.fn();
    const { container } = render(<YumiMaterialLaunch launchId="reduced" forceReducedMotion onComplete={onComplete} />);
    expect(container.firstElementChild).toHaveAttribute("data-reduced-motion", "true");
    expect(animations.every(animation => animation.duration === YUMI_MATERIAL_REDUCED_DURATION_MS)).toBe(true);
    await finishAnimations(animations);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("plays the whole film where neither the shader nor WebGL can start", async () => {
    mark.available = false;
    const animations = installAnimations();
    const onComplete = vi.fn();
    const { container } = render(<YumiMaterialLaunch launchId="no-webgl" onComplete={onComplete} />);
    frame(16);
    expect(container.textContent).toContain("Exchange Notes");
    await finishAnimations(animations);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  /*
   * The white the OS painted is graded away under the mark, not over it:
   * the first cut lands inside the dissolve and should be sharp. And it has
   * to sit above .ambient, which is opaque — Prism's curtain spent months
   * underneath its own and was never once on screen.
   */
  it("grades the OS white between the ground and the mark", () => {
    installAnimations();
    const { container } = render(<YumiMaterialLaunch launchId="order" showHandoffPreview />);
    const dawn = container.querySelector<HTMLElement>('[data-track="dawn"]')!;
    const scene = container.querySelector<HTMLElement>('[data-track="brandScene"]')!;
    expect(dawn.parentElement).toBe(scene);
    const siblings = [...scene.children];
    const ambient = siblings.findIndex(child => child !== dawn && !child.querySelector("canvas") && !child.textContent);
    const composition = siblings.findIndex(child => !!child.querySelector("canvas"));
    expect(siblings.indexOf(dawn)).toBeGreaterThan(ambient);
    expect(siblings.indexOf(dawn)).toBeLessThan(composition);
  });
});

describe("Yumi Material review", () => {
  const seek = (container: HTMLElement, time: number) => {
    fireEvent.change(container.querySelector('input[type="range"]')!, { target: { value: String(time) } });
  };

  it("draws each material on its beat and nothing over the 3D Yumi once she is live", () => {
    // jsdom lays nothing out; the shader draws only into a box with a size.
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(208);
    const { container } = render(<YumiMaterialLaunch launchId="beats" reviewMode />);
    const drawnAt = (time: number) => {
      seek(container, time);
      mark.draws = [];
      frame(5000 + time);
      return mark.draws.at(-1)?.beat;
    };

    expect(drawnAt(20)).toBe(-1);
    expect(drawnAt(270)).toBe(0);
    expect(drawnAt(690)).toBe(1);
    expect(drawnAt(1110)).toBe(2);
    // She is late: her mark stands in, solid, at the moment the film built to.
    expect(drawnAt(1500)).toBe(3);
    act(() => yumi.goLive?.());
    expect(drawnAt(1500)).toBe(-1);
    expect(drawnAt(1110)).toBe(2);
  });

  it("ticks on the cuts while playing, and stays silent for a seek", () => {
    const { container } = render(<YumiMaterialLaunch launchId="sounds" reviewMode />);
    // The review starts playing from 0: frames at 0, 70, 500.
    frame(1000);
    frame(1070);
    frame(1070);
    expect(sounds.cut).toHaveBeenCalledWith(0);
    frame(1500);
    frame(1500);
    expect(sounds.cut).toHaveBeenLastCalledWith(1);

    sounds.cut.mockReset();
    seek(container, 1000);
    frame(9000);
    frame(9000);
    expect(sounds.cut).not.toHaveBeenCalled();
  });

  it("wakes the sounds from the replay tap", () => {
    const { getByText } = render(<YumiMaterialLaunch launchId="tap" reviewMode />);
    fireEvent.click(getByText("重播開場 ↗"));
    expect(sounds.unlock).toHaveBeenCalled();
  });
});

/*
 * The shader draws Yumi from numbers it keeps itself, because importing
 * them would bring three.js into the opening's first bundle. These are
 * the numbers it copied; if she is ever rebuilt, this is what notices.
 */
describe("Yumi's front view in the shader", () => {
  it("matches the 3D scene's anatomy", () => {
    expect(YUMI_FRONT.shellRadius).toBe(SHELL_RADIUS);
    expect(YUMI_FRONT.tubeRadius).toBe(TUBE_RADIUS);
    expect((YUMI_FRONT.gapHalfDegrees * Math.PI) / 180).toBeCloseTo(GAP_HALF, 10);
    expect(YUMI_FRONT.armRadius).toBe(ARM_RADIUS);
    expect(YUMI_FRONT.eyeRadius).toBe(EYE_RADIUS);
    expect(YUMI_FRONT.armRootX).toBe(ARM_ROOT.x);
    expect(ARM_ROOT.y).toBe(0);
    expect(YUMI_FRONT.eyeX).toBe(EYE_REST.x);
    expect(EYE_REST.y).toBe(0);
  });
});

/* The build minifies #ffffff to #fff on the way to the page; a shader that
   only read six digits lost every colour and drew nothing (2026-12-05). */
describe("the shader's colour tokens", () => {
  it("reads three and six hex digits, and nothing else", () => {
    expect(parseHex("#fff")).toEqual([1, 1, 1]);
    expect(parseHex(" #0d1b2e ")).toEqual([0x0d / 255, 0x1b / 255, 0x2e / 255]);
    expect(parseHex("#ffffff80")).toBeNull();
    expect(parseHex("rgb(0, 0, 0)")).toBeNull();
    expect(parseHex("")).toBeNull();
  });
});
