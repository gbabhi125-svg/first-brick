// Trees made of many soft clusters instead of one cone: a tapering, slightly bent trunk with branches,
// and a crown of lumpy leaf clusters, lighter on top and darker underneath. Built once, then drawn as instances.
import * as T from 'three';

let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// joins geometries (all non-indexed, with position, normal and color)
function join(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
  for (const g of list) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); C.set(g.attributes.color.array, o); o += g.attributes.position.array.length; g.dispose(); }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('color', new T.BufferAttribute(C, 3));
  out.computeBoundingSphere(); return out;
}
// colour each vertex with f(position)
function tint(g, f) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new T.Color();
  for (let i = 0; i < p.count; i++) { f(col, p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}
// a lumpy ball: an icosahedron pushed in and out a little
function lump(r, detail = 1) {
  const g = new T.IcosahedronGeometry(r, detail), p = g.attributes.position, v = new T.Vector3(), k = 0.5 + rnd();
  const bumps = new Map();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const key = v.x.toFixed(3) + v.y.toFixed(3) + v.z.toFixed(3);
    if (!bumps.has(key)) bumps.set(key, 0.82 + 0.3 * (0.5 + 0.5 * Math.sin(v.x * 3.1 * k + v.y * 2.3 + v.z * 4.7 * k)) * (0.7 + rnd() * 0.3));
    v.multiplyScalar(bumps.get(key)); p.setXYZ(i, v.x, v.y, v.z);
  }
  // smooth, rounded shading: each point faces out from the centre
  const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
// a trunk or branch from a to b, tapering, gently bent
function limb(a, b, r0, r1, bend, sides = 6) {
  const L = a.distanceTo(b), g = new T.CylinderGeometry(r1, r0, L, sides, 4, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + L / 2) / L; p.setX(i, p.getX(i) + Math.sin(t * Math.PI) * bend); }
  g.computeVertexNormals(); g.translate(0, L / 2, 0);
  const dir = b.clone().sub(a).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
  g.applyQuaternion(q); g.translate(a.x, a.y, a.z); return g;
}
const leafShade = (base, top, bottom) => (c, x, y) => { const k = Math.max(0, Math.min(1, (y - bottom) / (top - bottom))); c.set(base).multiplyScalar(0.62 + 0.5 * k); };
const barkShade = (c, x, y) => c.setRGB(0.24 + Math.min(0.1, y * 0.015), 0.16 + Math.min(0.07, y * 0.01), 0.1);

// kinds: broad (mango, neem, rain tree), oak (tall silver oak of the estates), palm (coconut)
export function makeTree(kind, s) {
  seed = s * 7919 + 17;
  const wood = [], leaves = [];
  if (kind === 'palm') {
    const top = new T.Vector3(0.6 + rnd() * 0.6, 6.6 + rnd() * 1.2, 0.2);
    wood.push(tint(limb(new T.Vector3(0, 0, 0), top, 0.22, 0.14, 0.35, 7), barkShade));
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + rnd() * 0.3, len = 2.4 + rnd() * 0.6, droop = 0.6 + rnd() * 0.5;
      for (let j = 0; j < 5; j++) {
        const t0 = j / 5, t1 = (j + 1) / 5, y = t => top.y + 0.25 - droop * t * t * 1.6 + t * 0.4;
        const p0 = new T.Vector3(top.x + Math.cos(a) * len * t0, y(t0), top.z + Math.sin(a) * len * t0), p1 = new T.Vector3(top.x + Math.cos(a) * len * t1, y(t1), top.z + Math.sin(a) * len * t1);
        const w = 0.55 * (1 - t0 * 0.7), g = new T.BoxGeometry(w, 0.04, p0.distanceTo(p1) + 0.05);
        g.lookAt(p1.clone().sub(p0)); g.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
        leaves.push(tint(g, c => c.set('#4f8f35').multiplyScalar(0.75 + t0 * 0.35)));
      }
    }
    leaves.push(tint(lump(0.35, 0), c => c.set('#6b4e2a')).translate(top.x, top.y - 0.1, top.z));
  } else if (kind === 'pine' || kind === 'pine2') {
    // a Himalayan pine or deodar: a straight trunk and layers of drooping branches, darker inside, frosted at the tips
    const h = (kind === 'pine' ? 9 : 6.5) + rnd() * 2.5, tiers = kind === 'pine' ? 7 : 5;
    wood.push(tint(limb(new T.Vector3(0, 0, 0), new T.Vector3(0, h, 0), 0.24, 0.05, 0.03, 7), barkShade));
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, y = h * (0.22 + t * 0.72), r = (kind === 'pine' ? 2.1 : 2.5) * (1 - t * 0.82) + 0.25, hh = h * 0.24 * (1 - t * 0.3);
      const g = new T.ConeGeometry(r, hh, 11, 2, false).translate(0, y, 0), p = g.attributes.position, v = new T.Vector3();
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const ang = Math.atan2(v.z, v.x), rr = Math.hypot(v.x, v.z); const j = 1 + 0.16 * Math.sin(ang * 5 + i * 1.7) + (rnd() - 0.5) * 0.12; p.setXYZ(k, v.x * j, v.y - (rr / r) * hh * 0.18, v.z * j); }
      g.computeVertexNormals();
      leaves.push(tint(g, (c, x, yy, z) => { const out = Math.min(1, Math.hypot(x, z) / r), top = Math.max(0, (yy - y) / hh + 0.5); c.set(kind === 'pine' ? '#27452a' : '#2f4d30').multiplyScalar(0.55 + out * 0.45 + top * 0.25); }));
    }
  } else if (kind === 'oak') {
    const h = 8 + rnd() * 2;
    wood.push(tint(limb(new T.Vector3(0, 0, 0), new T.Vector3(0.2, h, 0), 0.22, 0.08, 0.25, 6), barkShade));
    for (let i = 0; i < 5; i++) {
      const y = h * 0.45 + i * h * 0.13, r = 1.5 - i * 0.2, a = rnd() * 6.28;
      for (let j = 0; j < 3; j++) { const b = a + j * 2.1, g = lump(r * (0.7 + rnd() * 0.3), 1); g.scale(1, 0.75, 1); g.translate(Math.cos(b) * r * 0.55, y + rnd() * 0.4, Math.sin(b) * r * 0.55); leaves.push(tint(g, leafShade('#3f6e2c', h + 1, h * 0.4))); }
    }
  } else {
    const h = 2.4 + rnd() * 0.8, top = new T.Vector3((rnd() - 0.5) * 0.5, h, (rnd() - 0.5) * 0.5);
    wood.push(tint(limb(new T.Vector3(0, 0, 0), top, 0.3, 0.18, 0.18 + rnd() * 0.2, 7), barkShade));
    const crowns = [];
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + rnd(), end = new T.Vector3(top.x + Math.cos(a) * 1.3, h + 0.9 + rnd() * 0.6, top.z + Math.sin(a) * 1.3);
      wood.push(tint(limb(top.clone().setY(h - 0.3), end, 0.14, 0.06, 0.1, 5), barkShade)); crowns.push(end);
    }
    crowns.push(new T.Vector3(top.x, h + 1.6, top.z));
    const base = ['#3f7a35', '#46803a', '#3a6f31'][s % 3];
    for (const c of crowns) for (let k = 0; k < 2; k++) { const g = lump(1.05 + rnd() * 0.45, 1); g.scale(1, 0.82, 1); g.translate(c.x + (rnd() - 0.5) * 0.7, c.y + rnd() * 0.5, c.z + (rnd() - 0.5) * 0.7); leaves.push(tint(g, leafShade(base, h + 3.2, h - 0.2))); }
  }
  return { wood: join(wood), leaves: join(leaves) };
}

// leaves that sway gently in the wind (used on High and Ultra)
export function windy(mat, clock) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = clock;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  float windPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
#else
  float windPhase = 0.0;
#endif
  float windAmt = max(0.0, position.y - 1.5);
  transformed.x += sin(uWind * 1.3 + windPhase) * 0.03 * windAmt;
  transformed.z += cos(uWind * 1.05 + windPhase * 1.3) * 0.022 * windAmt;`);
  };
  mat.customProgramCacheKey = () => 'first-brick-wind';
  return mat;
}

// a lumpy boulder, lighter on top
export function makeRock(s) {
  seed = s * 104729 + 3;
  const g = lump(1, 1); g.computeVertexNormals();
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.75);
  g.computeVertexNormals();
  return tint(g, (c, x, y) => { const k = 0.22 + rnd() * 0.05 + Math.max(0, y) * 0.06; c.setRGB(k, k * 0.97, k * 0.93); });
}
