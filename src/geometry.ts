/**
 * geometry.ts - procedural INDEXED geometry.
 *
 * Every function returns a Geometry: flat vertex arrays plus an index list.
 * Vertices are stored once and referenced through the index list; that list is
 * drawn with gl.drawElements as TRIANGLES, LINES or POINTS (see mesh.ts).
 * Triangles are wound counter-clockwise when seen from outside.
 */

interface Geometry {
  positions: number[];   // x, y, z per vertex
  normals?: number[];    // x, y, z per vertex (lit meshes)
  colors?: number[];     // r, g, b per vertex (lines and points)
  indices: number[];
}

// ----------------------------------------------------------------- TRIANGLES

/** Unit cube centered at the origin (-0.5..0.5). 24 vertices (4 per face, flat normals), 36 indices. */
function createBox(): Geometry {
  // [normal, u, v] per face, with cross(u, v) == normal so the quads are CCW from outside
  const faces: [Vec3, Vec3, Vec3][] = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  ];
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (const [n, u, v] of faces) {
    const base = positions.length / 3;
    for (const [su, sv] of corners) {
      for (let k = 0; k < 3; k++) positions.push(0.5 * (n[k] + su * u[k] + sv * v[k]));
      normals.push(...n);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { positions, normals, indices };
}

/** UV sphere of radius 1. Vertices are shared between neighbouring triangles. */
function createSphere(slices = 32, stacks = 20): Geometry {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let i = 0; i <= stacks; i++) {
    const phi = (i / stacks) * Math.PI;              // 0 at the north pole .. PI at the south pole
    for (let j = 0; j <= slices; j++) {
      const theta = (j / slices) * 2 * Math.PI;
      const p: Vec3 = [Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta)];
      positions.push(...p);
      normals.push(...p);                             // unit sphere: normal == position
    }
  }
  for (let i = 0; i < stacks; i++) {
    for (let j = 0; j < slices; j++) {
      const a = i * (slices + 1) + j;                 // current ring
      const b = a + slices + 1;                       // ring below
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions, normals, indices };
}

/** Closed cylinder of radius 1 from y = 0 to y = 1 (side + top/bottom caps). */
function createCylinder(slices = 32): Geometry {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  // side: a bottom ring (0..slices) and a top ring (slices+1 .. 2*slices+1)
  for (const y of [0, 1]) {
    for (let j = 0; j <= slices; j++) {
      const t = (j / slices) * 2 * Math.PI;
      positions.push(Math.sin(t), y, Math.cos(t));
      normals.push(Math.sin(t), 0, Math.cos(t));
    }
  }
  for (let j = 0; j < slices; j++) {
    const b = j, t = slices + 1 + j;
    indices.push(b, b + 1, t, t, b + 1, t + 1);
  }
  // caps: a center vertex plus a ring with a flat normal
  for (const [y, ny] of [[1, 1], [0, -1]] as const) {
    const center = positions.length / 3;
    positions.push(0, y, 0);
    normals.push(0, ny, 0);
    for (let j = 0; j <= slices; j++) {
      const t = (j / slices) * 2 * Math.PI;
      positions.push(Math.sin(t), y, Math.cos(t));
      normals.push(0, ny, 0);
    }
    for (let j = 0; j < slices; j++) {
      const a = center + 1 + j;
      if (ny > 0) indices.push(center, a, a + 1);
      else indices.push(center, a + 1, a);
    }
  }
  return { positions, normals, indices };
}

/** Square in the XZ plane, facing +Y, side length `size`. 4 vertices, 2 triangles. */
function createPlane(size: number): Geometry {
  const h = size / 2;
  return {
    positions: [-h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h],
    normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    indices: [0, 2, 1, 0, 3, 2],
  };
}

// --------------------------------------------------------------------- LINES

/**
 * Grid of (divisions+1)^2 lattice points in the XZ plane. Each lattice point is stored
 * once and reused by up to four line segments through the index buffer.
 */
function createGrid(size: number, divisions: number, color: Vec3 = [0.42, 0.42, 0.45]): Geometry {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const n = divisions + 1, step = size / divisions, h = size / 2;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      positions.push(-h + j * step, 0, -h + i * step);
      colors.push(...color);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n - 1; j++) {
      indices.push(i * n + j, i * n + j + 1);         // segment along X
      indices.push(j * n + i, (j + 1) * n + i);       // segment along Z
    }
  }
  return { positions, colors, indices };
}

/** X (red), Y (green), Z (blue) axes from the origin. */
function createAxes(length: number): Geometry {
  return {
    positions: [0, 0, 0, length, 0, 0, 0, 0, 0, 0, length, 0, 0, 0, 0, 0, 0, length],
    colors: [1, 0.2, 0.2, 1, 0.2, 0.2, 0.2, 1, 0.2, 0.2, 1, 0.2, 0.3, 0.4, 1, 0.3, 0.4, 1],
    indices: [0, 1, 2, 3, 4, 5],
  };
}

/** Circle of radius 1 in the XZ plane drawn as line segments; the last index wraps to vertex 0. */
function createCircle(segments: number, color: Vec3): Geometry {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * 2 * Math.PI;
    positions.push(Math.cos(t), 0, Math.sin(t));
    colors.push(...color);
    indices.push(i, (i + 1) % segments);
  }
  return { positions, colors, indices };
}

// -------------------------------------------------------------------- POINTS

/** `count` points on a wavy ring of radius 1, colored by angle. */
function createPointRing(count: number): Geometry {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * 2 * Math.PI;
    positions.push(Math.cos(t), 0.08 * Math.sin(6 * t), Math.sin(t));
    colors.push(0.6 + 0.4 * Math.cos(t), 0.6 + 0.4 * Math.cos(t - 2.094), 0.6 + 0.4 * Math.cos(t + 2.094));
    indices.push(i);
  }
  return { positions, colors, indices };
}

/** A single point (used to show where the light is). */
function createPoint(color: Vec3): Geometry {
  return { positions: [0, 0, 0], colors: [...color], indices: [0] };
}
