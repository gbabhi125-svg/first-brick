// A small crowd drawn in a handful of calls. Figures are simple, like an architect's scale people, but dressed.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const SKIN = ['#8d5a3b', '#a56b45', '#6f4530', '#c08a60', '#7d4f36'], TOP = ['#c1492f', '#2f5a7a', '#e0b04a', '#ece6da', '#6b8a54', '#8c3a5c', '#355a4a', '#d98a5a', '#4a4f66'], LEG = ['#2b2d33', '#3a4a63', '#6a5a48', '#d8d0c0', '#4b3a34'], HAIR = ['#17120f', '#241a14', '#0f0d0c', '#4a4440'];
const pick = (a, r) => a[Math.floor(r * a.length) % a.length];
export class Crowd {
  constructor(max, parent) {
    const m = () => new T.MeshStandardMaterial({ roughness: .85, envMapIntensity: .25 }), leg = new T.CylinderGeometry(.075, .055, .8, 10).translate(0, -.4, 0), foot = new T.BoxGeometry(.09, .06, .22).translate(0, -.79, .04), arm = new T.CylinderGeometry(.045, .035, .58, 8).translate(0, -.29, 0);
    const body = new T.CapsuleGeometry(.155, .32, 6, 16).scale(1.12, 1, .74).translate(0, 1.13, 0), skirt = new T.LatheGeometry([[.12, 1.08], [.17, .9], [.2, .6], [.23, .1], [.2, .06]].map(q => new T.Vector2(...q)), 18), head = new T.SphereGeometry(.105, 18, 14).scale(.92, 1.14, 1).translate(0, 1.6, 0), neck = new T.CylinderGeometry(.045, .05, .12, 10).translate(0, 1.47, 0), hair = new T.SphereGeometry(.116, 18, 12, 0, 6.3, 0, 1.75).scale(.95, 1.12, 1.04).rotateX(-.35).translate(0, 1.615, -.012);
    const mk = (g, n) => { const i = new T.InstancedMesh(g, m(), n); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; i.count = 0; parent.add(i); return i; };
    this.p = { leg: mk(mergeGeometries([leg.toNonIndexed(), foot.toNonIndexed()]), max * 2), arm: mk(arm, max * 2), body: mk(body, max), skirt: mk(skirt, max), head: mk(mergeGeometries([head, neck]), max), hair: mk(hair, max) }; this.max = max; this.list = [];
  }
  add(o) { if (this.list.length >= this.max) return null; const r = Math.random, a = { x: 0, y: 0, z: 0, yaw: 0, ph: r() * 6, go: 0, sit: 0, h: .93 + r() * .13, skirt: r() < .45, look: [pick(SKIN, r()), pick(TOP, r()), pick(LEG, r()), pick(HAIR, r()), pick(TOP, r())], ...o }; this.list.push(a); this.dye = true; return a; }
  drop(a) { const i = this.list.indexOf(a); if (i >= 0) this.list.splice(i, 1); this.dye = true; }
  clear() { this.list.length = 0; this.draw(); }
  draw() {
    const { leg, arm, body, skirt, head, hair } = this.p, M = this.M ||= new T.Matrix4(), B = this.B ||= new T.Matrix4(), L = this.L ||= new T.Matrix4(), q = this.q ||= new T.Quaternion(), e = this.e ||= new T.Euler(), v = this.v ||= new T.Vector3(), s = this.s ||= new T.Vector3(), c = this.c ||= new T.Color(), Zr = this.Z ||= new T.Matrix4().makeScale(0, 0, 0); const vis = this.list.filter(a => !a.hide).length; if (vis !== this.vis) { this.vis = vis; this.dye = true; } let n = 0;
    for (const a of this.list) { if (a.hide) continue;
      const w = Math.sin(a.ph) * .55 * a.go, bob = Math.abs(Math.cos(a.ph)) * .025 * a.go, sit = a.sit; B.compose(v.set(a.x, a.y + bob - sit * .4, a.z), q.setFromEuler(e.set(0, a.yaw, 0)), s.set(a.h, a.h, a.h));
      for (const d of [0, 1]) { const g = d ? -1 : 1; L.compose(v.set(g * .085, .82, sit * .02), q.setFromEuler(e.set(sit ? -1.45 * sit : w * g, 0, 0)), s.set(1, 1, 1)); leg.setMatrixAt(n * 2 + d, a.skirt && !sit ? Zr : M.multiplyMatrices(B, L)); L.compose(v.set(g * .195, 1.35, 0), q.setFromEuler(e.set(sit ? -.7 : -w * g * .85, 0, g * .1)), s.set(1, 1, 1)); arm.setMatrixAt(n * 2 + d, M.multiplyMatrices(B, L)); }
      body.setMatrixAt(n, B); head.setMatrixAt(n, B); hair.setMatrixAt(n, B); L.makeRotationX(w * .12); skirt.setMatrixAt(n, a.skirt && !sit ? M.multiplyMatrices(B, L) : Zr);
      if (this.dye) { const [sk, tp, lg, hr, dr] = a.look; for (const d of [0, 1]) { leg.setColorAt(n * 2 + d, c.set(lg)); arm.setColorAt(n * 2 + d, c.set(sk)); } body.setColorAt(n, c.set(tp)); skirt.setColorAt(n, c.set(a.skirt ? tp : dr)); head.setColorAt(n, c.set(sk)); hair.setColorAt(n, c.set(hr)); }
      n++;
    }
    for (const k in this.p) { const i = this.p[k]; i.count = k === 'leg' || k === 'arm' ? n * 2 : n; i.instanceMatrix.needsUpdate = true; if (this.dye && i.instanceColor) i.instanceColor.needsUpdate = true; } this.dye = false;
  }
  dispose() { for (const k in this.p) { this.p[k].parent?.remove(this.p[k]); this.p[k].dispose(); this.p[k].geometry.dispose(); } }
}
// walk a figure along points {x,y,z}; returns true on arrival
export function follow(a, dt, speed = 1.35) {
  const p = a.path; if (!p?.length) { a.go += (0 - a.go) * Math.min(1, dt * 8); return true; } let left = speed * dt; a.go += (1 - a.go) * Math.min(1, dt * 8); a.ph += dt * 7.2 * speed / 1.35;
  while (left > 0 && p.length) { const t = p[0], dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz), dy = t.y - a.y; if (d > .02) { const w = Math.atan2(dx, dz); let k = w - a.yaw; k = Math.atan2(Math.sin(k), Math.cos(k)); a.yaw += k * Math.min(1, dt * 9); } if (d <= left) { a.x = t.x; a.z = t.z; a.y = t.y; left -= d + .0001; p.shift(); } else { a.x += dx / d * left; a.z += dz / d * left; a.y += dy * left / d; left = 0; } }
  return !p.length;
}
