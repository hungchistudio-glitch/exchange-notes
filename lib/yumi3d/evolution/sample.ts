import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";

/* =========================================================
   A form as grains (evolution/)

   An evolution breaks the old form into grains and builds the new one out
   of them, so each form is read as so many points on its surface: where,
   which way the surface faces, and its colour there (the material's, its
   picture's where the picture can be read, and its own light). Shared out
   by surface area, so a big body gets more than an eye.

   What is no part of its body is left out: light, motes and lines, fur's
   shells (the skin under them is coloured as the fur is), parts hidden
   and parts that are all but clear.
   ========================================================= */

export type Grains = {
  count: number;
  /** xyz per grain, in the root's own frame. */
  position: Float32Array;
  normal: Float32Array;
  /** Linear rgb per grain. */
  color: Float32Array;
  centre: THREE.Vector3;
  /** Half its largest extent. */
  radius: number;
  /** Its lowest and highest y. */
  low: number;
  high: number;
};

type Part = { mesh: THREE.Mesh; area: number; material: THREE.Material | null };

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();

function worldArea(mesh: THREE.Mesh, matrix: THREE.Matrix4): number {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute("position");
  if (!position) return 0;
  const index = geometry.index;
  const faces = index ? index.count / 3 : position.count / 3;
  // A sample of the faces is enough to weigh one part against another.
  const step = Math.max(1, Math.floor(faces / 600));
  let area = 0;
  for (let f = 0; f < faces; f += step) {
    const i0 = index ? index.getX(f * 3) : f * 3;
    const i1 = index ? index.getX(f * 3 + 1) : f * 3 + 1;
    const i2 = index ? index.getX(f * 3 + 2) : f * 3 + 2;
    tmpA.fromBufferAttribute(position, i0).applyMatrix4(matrix);
    tmpB.fromBufferAttribute(position, i1).applyMatrix4(matrix);
    tmpC.fromBufferAttribute(position, i2).applyMatrix4(matrix);
    area += tmpB.sub(tmpA).cross(tmpC.sub(tmpA)).length() / 2;
  }
  return area * step;
}

const firstMaterial = (mesh: THREE.Mesh): THREE.Material | null =>
  (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) ?? null;

function isBody(mesh: THREE.Mesh, material: THREE.Material | null): boolean {
  /* A pet's one skin (skin/) is read as it rests: a form is built fresh for
     its evolution, so its bones are where they were bound. The parts it was
     made of are its bones now, drawn by no camera. */
  if (mesh instanceof THREE.InstancedMesh || mesh.layers.mask === 0) return false;
  if (mesh.name === "fur" || mesh.name.startsWith("life-")) return false;
  if (!material || !material.visible || material.colorWrite === false) return false;
  if (material.transparent && material.opacity < 0.12) return false;
  if (material.blending === THREE.AdditiveBlending) return false;
  return true;
}

/** Pixels of a picture that can be read here (a painted canvas or a data texture), cached by texture. */
const readable = new WeakMap<THREE.Texture, { data: Uint8ClampedArray | Uint8Array; width: number; height: number } | null>();
function pixelsOf(texture: THREE.Texture | null | undefined) {
  if (!texture) return null;
  if (readable.has(texture)) return readable.get(texture) ?? null;
  let found: { data: Uint8ClampedArray | Uint8Array; width: number; height: number } | null = null;
  const image = texture.image as unknown;
  try {
    if (image && typeof image === "object" && "data" in image && "width" in image && "height" in image) {
      const { data, width, height } = image as { data: unknown; width: number; height: number };
      if ((data instanceof Uint8Array || data instanceof Uint8ClampedArray) && data.length >= width * height * 4) found = { data, width, height };
    } else if (typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement) {
      const context = image.getContext("2d", { willReadFrequently: true });
      if (context && image.width && image.height) found = { data: context.getImageData(0, 0, image.width, image.height).data, width: image.width, height: image.height };
    }
  } catch {
    found = null;
  }
  readable.set(texture, found);
  return found;
}

const sampleColour = new THREE.Color();
function colourAt(material: THREE.Material | null, uv: THREE.Vector2 | null, out: THREE.Color) {
  const m = material as THREE.MeshStandardMaterial | null;
  out.setRGB(0.8, 0.8, 0.8);
  if (m && "color" in m && m.color instanceof THREE.Color) out.copy(m.color);
  const pixels = uv ? pixelsOf(m?.map) : null;
  if (pixels && uv) {
    const x = Math.min(pixels.width - 1, Math.max(0, Math.floor((((uv.x % 1) + 1) % 1) * pixels.width)));
    const yUp = ((uv.y % 1) + 1) % 1;
    // A canvas is top down; a data texture is as its flipY says.
    const flip = m?.map?.flipY !== false;
    const y = Math.min(pixels.height - 1, Math.max(0, Math.floor((flip ? 1 - yUp : yUp) * pixels.height)));
    const i = (y * pixels.width + x) * 4;
    sampleColour.setRGB(pixels.data[i] / 255, pixels.data[i + 1] / 255, pixels.data[i + 2] / 255, THREE.SRGBColorSpace);
    out.multiply(sampleColour);
  }
  if (m && "emissive" in m && m.emissive instanceof THREE.Color) {
    const glow = Math.min(1.5, m.emissiveIntensity ?? 1) * 0.6;
    out.r += m.emissive.r * glow;
    out.g += m.emissive.g * glow;
    out.b += m.emissive.b * glow;
  }
}

/**
 * `count` grains over `root`'s visible body, in `root`'s own frame.
 * `random` makes it the same each time for the same seed.
 */
export function sampleGrains(root: THREE.Object3D, count: number, random: () => number = Math.random): Grains {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const parts: Part[] = [];
  root.traverseVisible(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const material = firstMaterial(child);
    if (!isBody(child, material)) return;
    const geometry = child.geometry as THREE.BufferGeometry;
    if (!geometry?.getAttribute("position")?.count) return;
    const matrix = new THREE.Matrix4().multiplyMatrices(toRoot, child.matrixWorld);
    const area = worldArea(child, matrix);
    if (area > 1e-7) parts.push({ mesh: child, area, material });
  });

  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const total = parts.reduce((sum, part) => sum + part.area, 0);
  const box = new THREE.Box3();
  if (!parts.length || total <= 0) {
    // Nothing to read: a soft ball, so the change still has something to change.
    for (let i = 0; i < count; i += 1) {
      const z = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
      normal.set([r * Math.cos(a), z, r * Math.sin(a)], i * 3);
      position.set([r * Math.cos(a) * 0.5, z * 0.5, r * Math.sin(a) * 0.5], i * 3);
      color.set([0.8, 0.8, 0.8], i * 3);
    }
    return { count, position, normal, color, centre: new THREE.Vector3(), radius: 0.5, low: -0.5, high: 0.5 };
  }

  // Shared out by area, the rounding's remainder to the largest parts.
  const shares = parts.map(part => Math.floor((part.area / total) * count));
  let left = count - shares.reduce((a, b) => a + b, 0);
  const byArea = parts.map((part, i) => [part.area, i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k = (k + 1) % byArea.length, left -= 1) shares[byArea[k][1]] += 1;

  const point = new THREE.Vector3(), facing = new THREE.Vector3(), tint = new THREE.Color(), uv = new THREE.Vector2(), painted = new THREE.Color();
  const normalMatrix = new THREE.Matrix3();
  let at = 0;
  parts.forEach((part, p) => {
    const share = shares[p];
    if (!share) return;
    const geometry = part.mesh.geometry as THREE.BufferGeometry;
    if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
    const sampler = new MeshSurfaceSampler(part.mesh);
    // The library has it; its published types do not yet.
    (sampler as MeshSurfaceSampler & { setRandomGenerator(random: () => number): MeshSurfaceSampler }).setRandomGenerator(random);
    sampler.build();
    const matrix = new THREE.Matrix4().multiplyMatrices(toRoot, part.mesh.matrixWorld);
    normalMatrix.getNormalMatrix(matrix);
    const hasUv = Boolean(geometry.getAttribute("uv"));
    // A skin is coloured in its vertices (skin/).
    const hasColour = Boolean(geometry.getAttribute("color")) && (part.material as THREE.MeshStandardMaterial | null)?.vertexColors === true;
    for (let i = 0; i < share; i += 1, at += 1) {
      sampler.sample(point, facing, hasColour ? painted : undefined, hasUv ? uv : undefined);
      point.applyMatrix4(matrix);
      facing.applyMatrix3(normalMatrix).normalize();
      colourAt(part.material, hasUv ? uv : null, tint);
      if (hasColour) tint.multiply(painted);
      position.set([point.x, point.y, point.z], at * 3);
      normal.set([facing.x, facing.y, facing.z], at * 3);
      color.set([tint.r, tint.g, tint.b], at * 3);
      box.expandByPoint(point);
    }
  });

  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  return { count, position, normal, color, centre, radius: Math.max(size.x, size.y, size.z) / 2 || 0.5, low: box.min.y, high: box.max.y };
}

/** A small, seeded random: the same evolution breaks the same way every time. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
