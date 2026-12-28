import * as THREE from "three";

/* =========================================================
   Motion blur on a fast turn (Chi, 2026-11-22: 快速旋轉的動態模糊)

   When a finger flicks her round faster than a few degrees a frame, the
   frame is drawn several times along the turn it has just made and the
   draws are averaged: a 180° shutter, as a film camera's, so a fast spin
   smears as a filmed one does instead of strobing. Slow, it is one ordinary
   draw and costs nothing; the number of samples follows the speed, two to
   five.

   The samples go into a target of their own, are summed into a finer one,
   and the sum is written to the canvas once. Each sample is drawn exactly as
   the screen draws (2026-12-20): the sample target is marked as WebXR's, as
   the floor's reflection is (ground.ts), so three.js tone-maps into it and
   writes sRGB, premultiplied as the canvas holds it, with the screen's own
   programs. Drawn in linear light instead, as it was, every one of her
   materials needed a second program, and the first flick of a visit linked
   them all in the middle of the gesture (24 with three little ones: 0.7 to 3
   seconds frozen at a phone's speed, Chi 2026-12-20: 目前很卡). Averaged in
   display values rather than in light, the smear is a shade darker where it
   is thin; nobody sees that in a spin.

   It is also made of what the canvas is made of, to the bit
   (`likeTheCanvas`; 2026-12-28). It had been half floats: for those the
   graphics driver makes a pipeline of its own for every look she has, at the
   first draw, and the first flick on a device held the page for one and a
   half to three seconds. Now they are the ones she stands there with; and the
   two little programs that add up and write out are made ahead (`ready`),
   once nothing she puts on is waiting for the driver. A turn faster than that
   is drawn once, as it is.
   ========================================================= */

/** Radians a frame below which a turn is drawn once. */
const STILL = 0.035;
const MOST = 5;
/** More than this in one frame is a cut, not a flick. */
const JUMP = 1.2;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * A target the graphics driver cannot tell from the canvas: four samples, a
 * stencil beside the depth, as a browser makes a canvas's own buffers whether
 * they were asked for or not, eight bits a colour that nothing reads as light
 * (`RGBA8`, though its colours are sRGB), and three.js draws into it with the
 * screen's programs (`isXRRenderTarget`). So whatever has been drawn into the
 * one is no news to the driver in the other.
 */
export function likeTheCanvas(width: number, height: number): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(width, height, { samples: 4, stencilBuffer: true, colorSpace: THREE.SRGBColorSpace, internalFormat: "RGBA8" });
  (target as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  return target;
}

export function createSpinBlur(renderer: THREE.WebGLRenderer) {
  const floats = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
  /** What the samples are added up in: finer than the screen where it can be, or a thin smear would show its steps. */
  const summing = (width: number, height: number) =>
    new THREE.WebGLRenderTarget(width, height, { type: floats ? THREE.HalfFloatType : THREE.UnsignedByteType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
  let sample: THREE.WebGLRenderTarget | null = null;
  let sum: THREE.WebGLRenderTarget | null = null;
  const size = new THREE.Vector2();

  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const add = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, weight: { value: 1 } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float weight;
      varying vec2 vUv;
      void main() { gl_FragColor = texture2D(map, vUv) * weight; }
    `,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  /** The sum, already as the canvas holds it: tone mapped, sRGB, premultiplied. */
  const out = new THREE.ShaderMaterial({
    uniforms: { map: { value: null } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      varying vec2 vUv;
      void main() { gl_FragColor = texture2D(map, vUv); }
    `,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), add);
  quad.frustumCulled = false;
  quadScene.add(quad);
  /** The first of its own compiles, while it runs, and once it has. */
  let making: Promise<unknown> | null = null;
  let made = false;
  let disposed = false;

  function targets() {
    renderer.getDrawingBufferSize(size);
    if (sample && sample.width === size.x && sample.height === size.y) return;
    sample?.dispose();
    sum?.dispose();
    sample = likeTheCanvas(size.x, size.y);
    sum = summing(size.x, size.y);
  }

  const clear = new THREE.Color();
  const end = new THREE.Quaternion();
  const open = new THREE.Quaternion();

  return {
    /** Its own two programs, made and drawn once out of sight, so that the first fast turn finds them there. */
    ready(): Promise<unknown> {
      making ??= (async () => {
        const small = summing(8, 8), canvas = likeTheCanvas(8, 8), each = [[add, small], [out, canvas]] as const;
        /** Each as it will be drawn: three.js makes a program for what it is drawn into. */
        const into = <T>([material, target]: (typeof each)[number], work: () => T): T => {
          const before = renderer.getRenderTarget();
          quad.material = material;
          renderer.setRenderTarget(target);
          try { return work(); } finally { renderer.setRenderTarget(before); }
        };
        try {
          await Promise.all(each.map(one => into(one, () => renderer.compileAsync(quadScene, quadCamera))));
          if (!disposed) for (const one of each) into(one, () => renderer.render(quadScene, quadCamera));
        } catch {
          // Made at the first fast turn instead.
        } finally {
          made = true;
          small.dispose();
          canvas.dispose();
        }
      })();
      return making;
    },

    /**
     * Draws `scene` with `turning` blurred along the rotation it made since
     * `from` (its orientation last frame), about whatever axis. False when
     * the turn is slow enough for one ordinary draw, which the caller then
     * makes, or its own programs are still to come (`ready`).
     */
    render(scene: THREE.Scene, camera: THREE.Camera, turning: THREE.Object3D, from: THREE.Quaternion) {
      const speed = turning.quaternion.angleTo(from);
      /* Slow, or a jump (a pose set, a scene woken from parking): a cut,
         not a turn to smear. */
      if (!made || speed < STILL || speed > JUMP || !Number.isFinite(speed)) return false;
      const count = Math.min(MOST, 1 + Math.ceil(speed / STILL));
      targets();
      if (!sample || !sum) return false;

      end.copy(turning.quaternion);
      /* The shutter opens halfway through the frame's turn. */
      open.copy(from).slerp(end, 0.5);
      const before = renderer.getRenderTarget();
      const autoClear = renderer.autoClear;
      renderer.getClearColor(clear);
      const clearAlpha = renderer.getClearAlpha();
      renderer.setClearColor(0x000000, 0);

      renderer.setRenderTarget(sum);
      renderer.clear();
      quad.material = add;
      add.uniforms.weight.value = 1 / count;
      for (let i = 0; i < count; i++) {
        turning.quaternion.copy(open).slerp(end, i / (count - 1));
        turning.updateMatrixWorld();
        renderer.autoClear = true;
        renderer.setRenderTarget(sample);
        renderer.render(scene, camera);
        renderer.autoClear = false;
        renderer.setRenderTarget(sum);
        add.uniforms.map.value = sample.texture;
        renderer.render(quadScene, quadCamera);
      }
      turning.quaternion.copy(end);
      turning.updateMatrixWorld();

      renderer.autoClear = true;
      renderer.setRenderTarget(before);
      quad.material = out;
      out.uniforms.map.value = sum.texture;
      renderer.render(quadScene, quadCamera);

      renderer.autoClear = autoClear;
      renderer.setClearColor(clear, clearAlpha);
      return true;
    },

    dispose() {
      disposed = true;
      sample?.dispose();
      sum?.dispose();
      // Not under a compile that is still being asked for (AGENTS.md).
      void Promise.resolve(making).then(() => {
        add.dispose();
        out.dispose();
        quad.geometry.dispose();
      });
    },
  };
}
