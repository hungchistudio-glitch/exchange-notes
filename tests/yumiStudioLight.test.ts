// @vitest-environment jsdom
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { hangStudioLight } from "@/lib/yumi3d/scene";

/* The studio's light is a picture in the graphics card's memory and nowhere
   else. After the card had been started again she stood there black
   (2026-12-27). */

afterEach(() => { vi.restoreAllMocks(); });

function studio() {
  const ink = new Proxy({}, { get: (_target, name) => (name === "createLinearGradient" || name === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ink as CanvasRenderingContext2D);
  vi.spyOn(THREE.PMREMGenerator.prototype, "compileEquirectangularShader").mockImplementation(() => {});
  vi.spyOn(THREE.PMREMGenerator.prototype, "dispose").mockImplementation(() => {});
  vi.spyOn(THREE.PMREMGenerator.prototype, "fromEquirectangular").mockImplementation(() => ({ texture: new THREE.Texture() }) as ReturnType<THREE.PMREMGenerator["fromEquirectangular"]>);
  const domElement = document.createElement("canvas"), scene = new THREE.Scene();
  return { domElement, scene, takeDown: hangStudioLight({ domElement } as THREE.WebGLRenderer, scene) };
}

describe("the studio's light", () => {
  it("is painted again when the browser gives the canvas back, and the lost one let go", () => {
    const { domElement, scene } = studio(), first = scene.environment!, gone = vi.fn();
    first.addEventListener("dispose", gone);
    domElement.dispatchEvent(new Event("webglcontextrestored"));
    expect(scene.environment).toBeInstanceOf(THREE.Texture);
    expect(scene.environment).not.toBe(first);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it("is let go when it is taken down, and not painted any more", () => {
    const { domElement, scene, takeDown } = studio(), last = scene.environment!, gone = vi.fn();
    last.addEventListener("dispose", gone);
    takeDown();
    expect(gone).toHaveBeenCalledTimes(1);
    domElement.dispatchEvent(new Event("webglcontextrestored"));
    expect(scene.environment).toBe(last);
  });
});
