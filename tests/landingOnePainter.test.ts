import { afterEach, describe, expect, it, vi } from "vitest";

/*
 * The landing's print, the card's word and every title's turns share one
 * canvas and one WebGL context (Chi, 2026-12-20: 登陸頁 3D 畫布合併): one film
 * at a time on it, hidden between films, freed by the last to let it go.
 */
const made: Array<{ disposed: boolean; cleared: number }> = [];
vi.mock("@/components/launch/materialMark", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/components/launch/materialMark")>();
  return {
    ...original,
    createMaterialMark: () => {
      const mark = { disposed: false, cleared: 0 };
      made.push(mark);
      return {
        draw() {},
        print() {},
        setField() {},
        setFieldRows() {},
        setScale() {},
        clear() {
          mark.cleared += 1;
        },
        resize() {},
        dispose() {
          mark.disposed = true;
        },
      };
    },
  };
});

const { leasePainter } = await import("@/components/landing/heroMaterial");

const colours = {
  dotA: [0, 0, 0], dotB: [0, 0, 0], dotC: [0, 0, 0], face: [1, 1, 1], layerHi: [1, 1, 1], layerLo: [0, 0, 0], line: [0, 0, 0],
  glassA: [0, 0, 0], glassB: [0, 0, 0], glassC: [0, 0, 0], glassD: [0, 0, 0], rim: [0, 0, 0], solid: [0, 0, 0],
} as unknown as Parameters<typeof leasePainter>[0];

afterEach(() => {
  made.length = 0;
});

describe("the landing's one materials canvas", () => {
  it("is one canvas and one context for everyone on the page", () => {
    const print = leasePainter(colours, { dotCss: 2.6 })!;
    const title = leasePainter(colours, { dotCss: 3 })!;
    const section = leasePainter(colours, { dotCss: 2.4 })!;
    expect(made).toHaveLength(1);
    expect(title.canvas).toBe(print.canvas);
    expect(section.canvas).toBe(print.canvas);
    print.release();
    title.release();
    section.release();
  });

  it("plays one film at a time, and is hidden once it is over", () => {
    const print = leasePainter(colours, {})!;
    const title = leasePainter(colours, {})!;
    document.body.append(print.canvas);
    expect(print.take()).toBe(true);
    expect(title.free()).toBe(false);
    expect(title.take()).toBe(false);
    print.rest();
    expect(print.canvas.style.display).toBe("none");
    expect(title.free()).toBe(true);
    expect(title.take()).toBe(true);
    expect(print.take()).toBe(false);
    title.release();
    expect(print.take()).toBe(true);
    print.release();
  });

  it("is freed by the last one to let it go, and made afresh after", () => {
    const print = leasePainter(colours, {})!;
    const title = leasePainter(colours, {})!;
    document.body.append(print.canvas);
    print.release();
    expect(made[0].disposed).toBe(false);
    expect(print.canvas.isConnected).toBe(true);
    title.release();
    expect(made[0].disposed).toBe(true);
    expect(print.canvas.isConnected).toBe(false);
    const again = leasePainter(colours, {})!;
    expect(made).toHaveLength(2);
    expect(again.canvas).not.toBe(print.canvas);
    again.release();
  });

  it("gives other colours a canvas of their own", () => {
    const landing = leasePainter(colours, {})!;
    const other = leasePainter({ ...colours, face: [0.5, 0.5, 0.5] } as typeof colours, {})!;
    expect(other.canvas).not.toBe(landing.canvas);
    expect(made).toHaveLength(2);
    other.release();
    landing.release();
  });
});
