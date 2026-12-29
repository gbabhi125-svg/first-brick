// Small geometry helpers. Every piece ends up non-indexed with position, normal and uv,
// with world-space box-mapped UVs, so pieces of the same material merge into one draw call.
import * as T from 'three';

const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), E = new T.Euler(), SC = new T.Vector3();
const unit = {
  b: new T.BoxGeometry(1, 1, 1).toNonIndexed(),
  c: new T.CylinderGeometry(0.5, 0.5, 1, 8, 1).toNonIndexed(),
  s: new T.SphereGeometry(0.5, 8, 6).toNonIndexed(),
  k: new T.ConeGeometry(0.5, 1, 8, 1).toNonIndexed(),
  o: new T.IcosahedronGeometry(0.5, 0), // a cheap ball for small things
};

// one piece: shape, centre, size, rotation (euler xyz)
export function piece(shape, cx, cy, cz, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const g = unit[shape].clone();
  E.set(rx, ry, rz); Q.setFromEuler(E); M.compose(V.set(cx, cy, cz), Q, SC.set(sx, sy, sz));
  g.applyMatrix4(M); return g;
}

// a flat polygon made of triangles given as arrays of [x,y,z] points, both faces
export function tris(list) {
  const pos = [];
  for (const [a, b, c] of list) pos.push(...a, ...b, ...c, ...a, ...c, ...b);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g;
}

// world-space box mapping: s metres per texture repeat
export function boxUV(g, s) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, uv = g.attributes.uv.array, k = 1 / s;
  for (let i = 0, j = 0; i < p.length; i += 3, j += 2) {
    const ax = Math.abs(n[i]), ay = Math.abs(n[i + 1]), az = Math.abs(n[i + 2]);
    if (ay >= ax && ay >= az) { uv[j] = p[i] * k; uv[j + 1] = p[i + 2] * k; }
    else if (ax >= az) { uv[j] = p[i + 2] * k; uv[j + 1] = p[i + 1] * k; }
    else { uv[j] = p[i] * k; uv[j + 1] = p[i + 1] * k; }
  }
  g.attributes.uv.needsUpdate = true; return g;
}

// a picture centred on one spot (rangoli, kolam): u, v from x, z around cx, cz across size metres
export function centredUV(g, cx, cz, size) {
  const p = g.attributes.position.array, uv = g.attributes.uv.array;
  for (let i = 0, j = 0; i < p.length; i += 3, j += 2) { uv[j] = (p[i] - cx) / size + 0.5; uv[j + 1] = (p[i + 2] - cz) / size + 0.5; }
  g.attributes.uv.needsUpdate = true; return g;
}

// box faces: for each of 6 faces, 6 vertices as corner signs, and the face normal
const FACES = [
  [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, -1, 1], [1, 1, -1], [1, 1, 1], 1, 0, 0],
  [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, -1, -1], [-1, 1, 1], [-1, 1, -1], -1, 0, 0],
  [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1], 0, 1, 0],
  [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, -1], [1, -1, 1], [-1, -1, 1], 0, -1, 0],
  [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, -1, 1], [1, 1, 1], [-1, 1, 1], 0, 0, 1],
  [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], 0, 0, -1],
];

// a growing float array
class Buf {
  constructor() { this.a = new Float32Array(4096); this.n = 0; }
  room(k) { if (this.n + k > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a.subarray(0, this.n)); this.a = b; } }
}

// collects triangles by material key, then makes one geometry per material
export class Bin {
  constructor() { this.m = new Map(); }
  get(key) { let a = this.m.get(key); if (!a) this.m.set(key, a = { p: new Buf(), n: new Buf() }); return a; }
  add(key, g) { if (!g) return; this.arrays(key, g.attributes.position.array, g.attributes.normal.array); g.dispose(); return g; }
  arrays(key, P, N) { const a = this.get(key); a.p.room(P.length); a.n.room(N.length); a.p.a.set(P, a.p.n); a.n.a.set(N, a.n.n); a.p.n += P.length; a.n.n += N.length; }
  // copies prepared arrays turned by angle r about y and moved to x, y, z
  placed(key, P, N, r, x, y, z) {
    const a = this.get(key), c = Math.cos(r), s = Math.sin(r);
    a.p.room(P.length); a.n.room(N.length); const pa = a.p.a, na = a.n.a; let j = a.p.n;
    for (let i = 0; i < P.length; i += 3, j += 3) {
      const px = P[i], pz = P[i + 2], nx = N[i], nz = N[i + 2];
      pa[j] = px * c + pz * s + x; pa[j + 1] = P[i + 1] + y; pa[j + 2] = -px * s + pz * c + z;
      na[j] = nx * c + nz * s; na[j + 1] = N[i + 1]; na[j + 2] = -nx * s + nz * c;
    }
    a.p.n = j; a.n.n = j;
  }
  box(key, cx, y0, cz, sx, sy, sz) {
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) return;
    const a = this.get(key), hx = sx / 2, hy = sy / 2, hz = sz / 2, cy = y0 + hy;
    a.p.room(108); a.n.room(108); const pa = a.p.a, na = a.n.a; let j = a.p.n;
    for (let f = 0; f < 6; f++) { const F = FACES[f]; for (let i = 0; i < 6; i++, j += 3) { const v = F[i]; pa[j] = cx + v[0] * hx; pa[j + 1] = cy + v[1] * hy; pa[j + 2] = cz + v[2] * hz; na[j] = F[6]; na[j + 1] = F[7]; na[j + 2] = F[8]; } }
    a.p.n = j; a.n.n = j;
  }
  // shade(key) returns a function of height giving a brightness, or null for none
  merge(scaleOf, shade) {
    const out = [];
    for (const [key, a] of this.m) {
      if (!a.p.n) continue;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(a.p.a.slice(0, a.p.n), 3)); g.setAttribute('normal', new T.BufferAttribute(a.n.a.slice(0, a.n.n), 3));
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(a.p.n / 3 * 2), 2));
      const at = key.indexOf('@');
      if (at > 0) centredUV(g, ...key.slice(at + 1).split(',').map(Number)); else boxUV(g, scaleOf(key));
      const f = shade && shade(key), P = g.attributes.position.array, col = new Float32Array(P.length);
      for (let i = 0; i < P.length; i += 3) { const v = f ? f(P[i + 1]) : 1; col[i] = col[i + 1] = col[i + 2] = v; }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      out.push([key, g]);
    }
    this.m.clear(); return out;
  }
}
