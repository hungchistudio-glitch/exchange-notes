/**
 * Opens out the folds of a mesh, in place: in a crease (a brow on a skull) a
 * few points are pulled past each other, and their triangles face inward, so
 * a camera sees through the skin there. Each such point goes to the middle of
 * those round it, until none is left or it has been tried `rounds` times.
 * Returns how many are left.
 */
export function unfold(indices: Uint32Array, positions: Float32Array, normals: Float32Array, rounds = 40): number {
  const near = new Map<number, Set<number>>();
  const faces = new Map<number, number[]>();
  const normalOf = (i: number) => {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
  };
  let left = 0;
  for (let round = 0; round <= rounds; round += 1) {
    const bad = new Set<number>();
    left = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const n = normalOf(i);
      let along = 0;
      for (let k = 0; k < 3; k += 1) along += n[k] * (normals[indices[i] * 3 + k] + normals[indices[i + 1] * 3 + k] + normals[indices[i + 2] * 3 + k]);
      if (along < 0) { left += 1; for (let k = 0; k < 3; k += 1) bad.add(indices[i + k]); }
    }
    if (!bad.size || round === rounds) break;
    if (!near.size) for (let i = 0; i < indices.length; i += 3) for (let k = 0; k < 3; k += 1) {
      const a = indices[i + k], b = indices[i + ((k + 1) % 3)];
      if (!near.has(a)) near.set(a, new Set());
      if (!near.has(b)) near.set(b, new Set());
      near.get(a)!.add(b); near.get(b)!.add(a);
      const list = faces.get(a);
      if (list) list.push(i); else faces.set(a, [i]);
    }
    // Those beside them a little too, so one fold is not pushed on to the next.
    if (round > 4) for (const v of [...bad]) for (const o of near.get(v)!) bad.add(o);
    const moved = [...bad].map(v => {
      const round = near.get(v)!;
      const to = [0, 0, 0];
      for (const o of round) for (let k = 0; k < 3; k += 1) to[k] += positions[o * 3 + k] / round.size;
      return [v, to] as const;
    });
    for (const [v, to] of moved) for (let k = 0; k < 3; k += 1) positions[v * 3 + k] += (to[k] - positions[v * 3 + k]) * 0.7;
    for (const [v] of moved) {
      const sum = [0, 0, 0];
      for (const i of faces.get(v) ?? []) normalOf(i).forEach((value, k) => { sum[k] += value; });
      const l = Math.hypot(sum[0], sum[1], sum[2]);
      if (l > 0) for (let k = 0; k < 3; k += 1) normals[v * 3 + k] = sum[k] / l;
    }
  }
  return left;
}

/**
 * Puts right the points whose light is wrong, in place. Where a fillet fades
 * quickly (a short neck, a shoulder) the field's slope can point into the body
 * at a single point, which then shines like a chip out of the skin, and dark,
 * since the shade is read along it. Each such point takes the way its own
 * triangles face, and the place and the colour of those round it.
 * Returns how many there were.
 */
export function righted(indices: Uint32Array, positions: Float32Array, normals: Float32Array, colours: Float32Array, rounds = 4): number {
  const count = positions.length / 3, face = new Float32Array(count * 3);
  let found = 0;
  for (let round = 0; round < rounds; round += 1) {
    face.fill(0);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
      const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const v of [a, b, c]) { face[v] += nx; face[v + 1] += ny; face[v + 2] += nz; }
    }
    const wrong = new Map<number, number[]>();
    for (let v = 0; v < count; v += 1) {
      const x = face[v * 3], y = face[v * 3 + 1], z = face[v * 3 + 2], l = Math.hypot(x, y, z);
      if (l > 0 && x * normals[v * 3] + y * normals[v * 3 + 1] + z * normals[v * 3 + 2] < l * ASKEW) wrong.set(v, [0, 0, 0, 0, 0, 0, 0]);
    }
    if (!wrong.size) break;
    if (round === 0) found = wrong.size;
    for (let i = 0; i < indices.length; i += 1) {
      const into = wrong.get(indices[i]);
      if (!into) continue;
      const from = i - (i % 3);
      for (let k = 0; k < 3; k += 1) {
        const o = indices[from + k];
        if (wrong.has(o)) continue;
        for (let n = 0; n < 3; n += 1) { into[n] += positions[o * 3 + n]; into[3 + n] += colours[o * 3 + n]; }
        into[6] += 1;
      }
    }
    for (const [v, [x, y, z, r, g, b, n]] of wrong) {
      const l = Math.hypot(face[v * 3], face[v * 3 + 1], face[v * 3 + 2]);
      for (let k = 0; k < 3; k += 1) normals[v * 3 + k] = face[v * 3 + k] / l;
      if (!n) continue;
      [x, y, z].forEach((sum, k) => { positions[v * 3 + k] += (sum / n - positions[v * 3 + k]) * 0.6; });
      [r, g, b].forEach((sum, k) => { colours[v * 3 + k] = sum / n; });
    }
  }
  return found;
}

/** How far a point's light may lean from the way its triangles face (a cosine). */
const ASKEW = 0.5;
