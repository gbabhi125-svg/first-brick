// Turns the house data into a few merged meshes, plus boxes for tapping things.
import * as T from 'three';
import { MATS, WALLS, OPENINGS, ITEMS, COLOURS, LEVELS, LEVEL_H, WALL_H, PLINTH, baseY } from './catalog.js';
import { Bin, piece, tris } from './geom.js';
import { key, wallLen, horiz } from './state.js';

const scaleOf = k => (MATS[k] && MATS[k].s) || 2;
export const colourKey = c => (c && COLOURS[c]) ? 'c:' + c : c; // item colours become material keys

// height of the surface an item stands on
export function surfaceY(h, l, x, z) {
  if (l > 0) return baseY(l);
  const m = h.floors[0][key(Math.floor(x), Math.floor(z))];
  if (!m) return 0;
  return MATS[m] && MATS[m].g === 'ground' ? 0.03 : PLINTH;
}
const isPlinth = (h, x, z) => { const m = h.floors[0][key(x, z)]; return m && !(MATS[m] && MATS[m].g === 'ground'); };

// cells under stairs: the floor above them is left open
function stairHoles(h) {
  const holes = Array.from({ length: LEVELS }, () => new Set());
  for (const i of h.items) {
    const d = ITEMS[i.k]; if (!d || !d.stair || i.l + 1 >= LEVELS) continue;
    const a = i.r * Math.PI / 4, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    const hw = (d.w * c + d.d * s) / 2, hd = (d.w * s + d.d * c) / 2;
    for (let x = Math.floor(i.x - hw + 0.05); x < Math.ceil(i.x + hw - 0.05); x++) for (let z = Math.floor(i.z - hd + 0.05); z < Math.ceil(i.z + hd - 0.05); z++) holes[i.l + 1].add(key(x, z));
  }
  return holes;
}

// opts: { top: highest level shown, cut: level whose walls are drawn low, roofs: show roofs at levels below this }
export function buildHouse(h, opts = {}) {
  const top = opts.top ?? LEVELS - 1, cut = opts.cut ?? -1, roofTop = opts.roofs ?? LEVELS, only = opts.only, skip = opts.skip;
  const X = gx => gx - h.w / 2, Z = gz => gz - h.d / 2;
  const bin = new Bin(), picks = [];
  const holes = stairHoles(h);

  // floors: runs of the same material along x, merged into strips
  for (let l = 0; l <= (only ? -1 : top); l++) {
    const f = h.floors[l];
    for (let z = 0; z < h.d; z++) {
      let x = 0;
      while (x < h.w) {
        const m = f[key(x, z)];
        if (!m || holes[l].has(key(x, z))) { x++; continue; }
        let e = x + 1; while (e < h.w && f[key(e, z)] === m && !holes[l].has(key(e, z))) e++;
        const cx = X((x + e) / 2), cz = Z(z + 0.5), len = e - x, g = MATS[m] && MATS[m].g;
        if (l === 0) {
          if (g === 'ground') bin.box(m, cx, 0, cz, len, 0.03, 1);
          else { bin.box('plinth', cx, 0, cz, len, PLINTH - 0.02, 1); bin.box(m, cx, PLINTH - 0.02, cz, len, 0.02, 1); }
        } else { const y = baseY(l); bin.box('plaster_white', cx, y - 0.15, cz, len, 0.13, 1); bin.box(m, cx, y - 0.02, cz, len, 0.02, 1); }
        x = e;
      }
    }
  }

  // walls with their doors and windows
  for (const w of only ? [] : h.walls) {
    if (w.l > top) continue;
    const K = WALLS[w.k]; if (!K) continue;
    const hz = horiz(w), L = wallLen(w), ox = X(w.x1), oz = Z(w.z1);
    const solid = w.k === 'full' || w.k === 'half' || w.k === 'compound';
    let plinthUnder = false;
    if (w.l === 0) {
      const m = Math.floor(hz ? (w.x1 + w.x2) / 2 : (w.z1 + w.z2) / 2);
      plinthUnder = hz ? isPlinth(h, m, w.z1 - 1) || isPlinth(h, m, w.z1) : isPlinth(h, w.x1 - 1, m) || isPlinth(h, w.x1, m);
    }
    const yf = w.l === 0 ? (plinthUnder || w.k === 'full' ? PLINTH : 0) : baseY(w.l); // floor the openings are measured from
    const yb = w.l === 0 && solid ? 0 : yf;                                              // bottom of the wall
    let Hh = K.h; const low = w.l === cut && Hh > 1.3; if (low) Hh = 1.1;
    const along = (u, v0, len, hgt, th, m, off = 0) => { // a box along the wall from u, v0 above the floor
      if (len <= 0.001 || hgt <= 0.001) return;
      const cu = u + len / 2;
      if (hz) bin.box(m, ox + cu, yf + v0, oz + off, len, hgt, th); else bin.box(m, ox + off, yf + v0, oz + cu, th, hgt, len);
    };
    const ext = solid ? K.t / 2 : 0, vb = yb - yf;
    if (solid) {
      const os = h.opens.filter(o => o.w === w.id).sort((a, b) => a.t - b.t);
      let u = -ext;
      for (const o of os) {
        const O = OPENINGS[o.k], a = o.t - O.w / 2, b = o.t + O.w / 2, s = Math.min(O.s, Hh), tp = Math.min(O.s + O.h, K.h);
        along(u, vb, a - u, Hh - vb, K.t, w.m);
        along(a, vb, O.w, s - vb, K.t, w.m);
        if (tp < Hh) along(a, tp, O.w, Hh - tp, K.t, w.m);
        if (o.k === 'arch' && tp - O.w / 2 < Hh) { // fill the corners above the arch
          const n = 8, r = O.w / 2, cy = tp - r;
          for (let i = 0; i < n; i++) { const uu = (i + 0.5) / n * O.w - r, ay = cy + Math.sqrt(Math.max(0, r * r - uu * uu)); along(a + i / n * O.w, ay, O.w / n, Math.min(tp, Hh) - ay, K.t, w.m); }
        }
        if (s < Hh) leaf(o, O, a, s, Math.min(tp, Hh));
        u = b;
      }
      along(u, vb, L + ext - u, Hh - vb, K.t, w.m);
      if (w.k === 'compound' && !low) along(-ext - 0.03, Hh, L + ext * 2 + 0.06, 0.08, K.t + 0.08, 'stone');
    } else framedWall(w, K, Hh, along, L);
    const y0 = yb, y1 = yf + Hh;
    picks.push({ t: 'wall', id: w.id, pri: 1.5, box: hz ? new T.Box3(new T.Vector3(ox - ext, y0, oz - 0.2), new T.Vector3(ox + L + ext, y1, oz + 0.2)) : new T.Box3(new T.Vector3(ox - 0.2, y0, oz - ext), new T.Vector3(ox + 0.2, y1, oz + L + ext)) });

    function leaf(o, O, a, s, tp) {
      const fc = colourKey(o.c || (O.s === 0 ? 'teak' : 'white')), ft = 0.07, th = K.t + 0.02, hgt = tp - s;
      if (O.leaf !== 'none') { // frame
        along(a, s, ft, hgt, th, fc); along(a + O.w - ft, s, ft, hgt, th, fc); if (o.k !== 'arch') along(a, tp - ft, O.w, ft, th, fc);
        if (s > 0) along(a - 0.05, s - 0.05, O.w + 0.1, 0.05, K.t + 0.12, 'stone');
      }
      if (O.leaf === 'win' || O.leaf === 'glass') {
        along(a + ft, s + ft, O.w - ft * 2, hgt - ft * 2, 0.02, 'glass');
        along(a + O.w / 2 - 0.025, s, 0.05, hgt, 0.06, fc);
        if (O.leaf === 'win' && hgt > 0.8) along(a, s + hgt * 0.62, O.w, 0.05, 0.06, fc);
      } else if (O.leaf === 'jaali') {
        for (let x = a + 0.15; x < a + O.w - 0.1; x += 0.15) along(x - 0.015, s, 0.03, hgt, 0.05, fc);
        for (let y = s + 0.15; y < tp - 0.1; y += 0.15) along(a, y - 0.015, O.w, 0.03, 0.05, fc);
      } else if (O.leaf === 'door' || O.leaf === 'door2') {
        const n = O.leaf === 'door2' ? 2 : 1, lw = (O.w - ft * 2) / n, ang = 1.25, inw = o.in ? -1 : 1, lh = hgt - ft;
        for (let i = 0; i < n; i++) {
          const hinge = i === 0 ? a + ft : a + O.w - ft, dir = i === 0 ? 1 : -1;
          const du = dir * Math.cos(ang) * lw / 2, dn = inw * Math.sin(ang) * lw / 2;
          const yaw = Math.atan2(dn, du); // leaf direction in (u, n) space
          const g = piece('b', 0, 0, 0, lw, lh, 0.05, 0, hz ? -yaw : Math.atan2(-du, dn), 0);
          const cu = hinge + du;
          g.translate(hz ? ox + cu : ox + dn, yf + s + lh / 2, hz ? oz + dn : oz + cu); bin.add(fc, g);
        }
      }
      const c = hz ? new T.Vector3(ox + o.t, yf + s + hgt / 2, oz) : new T.Vector3(ox, yf + s + hgt / 2, oz + o.t);
      picks.push({ t: 'open', id: o.id, box: new T.Box3().setFromCenterAndSize(c, hz ? new T.Vector3(O.w, hgt, 0.45) : new T.Vector3(0.45, hgt, O.w)), pri: 1 });
    }
  }

  function framedWall(w, K, H, along, L) {
    const fc = colourKey(w.c || (w.k === 'fence' ? 'teak' : w.k === 'jaali' ? 'plaster_terra' : 'black')), b = 0;
    const posts = Math.max(1, Math.round(L / (w.k === 'fence' ? 1.5 : 1.2)));
    for (let i = 0; i <= posts; i++) along(i / posts * L - 0.04, b, 0.08, H, 0.08, fc);
    if (w.k === 'glass') { along(0, b + 0.05, L, H - 0.1, 0.02, 'glass'); along(0, b, L, 0.06, 0.08, fc); along(0, b + H - 0.06, L, 0.06, 0.08, fc); }
    else if (w.k === 'jaali') {
      for (let y = b + 0.2; y < b + H - 0.05; y += 0.2) along(0, y - 0.02, L, 0.04, K.t, fc);
      for (let u = 0.1; u < L; u += 0.2) along(u - 0.02, b, 0.04, H, K.t, fc);
    } else if (w.k === 'rail') {
      along(-0.02, b + H - 0.05, L + 0.04, 0.05, 0.08, fc); along(0, b + 0.08, L, 0.03, 0.04, fc);
      for (let u = 0.12; u < L - 0.05; u += 0.13) along(u - 0.012, b + 0.08, 0.025, H - 0.12, 0.025, fc);
    } else if (w.k === 'fence') {
      along(0, b + 0.3, L, 0.06, 0.04, fc); along(0, b + H - 0.3, L, 0.06, 0.04, fc);
      for (let u = 0.1; u < L; u += 0.16) along(u - 0.04, b, 0.08, H - 0.05, 0.025, fc);
    }
  }

  // roofs
  for (const r of only ? [] : h.roofs) {
    if (r.l > top || r.l >= roofTop) continue;
    const y = baseY(r.l) + WALL_H, x1 = X(r.x1), x2 = X(r.x2), z1 = Z(r.z1), z2 = Z(r.z2), o = 0.45, m = r.m;
    let ymax = y + 0.3;
    if (r.k === 'flat') {
      const hole = h.open[r.l] || {};
      for (let gz = r.z1; gz < r.z2; gz++) for (let gx = r.x1; gx < r.x2; gx++) {
        if (hole[key(gx, gz)]) continue;
        bin.box('plaster_white', X(gx + 0.5), y, Z(gz + 0.5), 1, 0.13, 1); bin.box(m, X(gx + 0.5), y + 0.13, Z(gz + 0.5), 1, 0.02, 1);
      }
      const pt = 0.15, ph = 0.8;
      bin.box('plaster_white', (x1 + x2) / 2, y + 0.15, z1 + pt / 2, x2 - x1, ph, pt); bin.box('plaster_white', (x1 + x2) / 2, y + 0.15, z2 - pt / 2, x2 - x1, ph, pt);
      bin.box('plaster_white', x1 + pt / 2, y + 0.15, (z1 + z2) / 2, pt, ph, z2 - z1 - pt * 2); bin.box('plaster_white', x2 - pt / 2, y + 0.15, (z1 + z2) / 2, pt, ph, z2 - z1 - pt * 2);
      ymax = y + 0.95;
    } else if (r.k === 'gable') {
      const alongX = r.dir % 2 === 0, span = alongX ? z2 - z1 : x2 - x1, len = (alongX ? x2 - x1 : z2 - z1) + o * 2, ang = 0.5;
      const half = span / 2 + o, rise = (span / 2) * Math.tan(ang), sl = half / Math.cos(ang), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
      for (const side of [-1, 1]) {
        const g = alongX ? piece('b', 0, 0, 0, len, 0.08, sl, side * ang, 0, 0) : piece('b', 0, 0, 0, sl, 0.08, len, 0, 0, -side * ang);
        const yc = y + rise - (half / 2) * Math.tan(ang) + 0.06;
        g.translate(alongX ? cx : cx + side * half / 2, yc, alongX ? cz + side * half / 2 : cz);
        bin.add(m, g);
      }
      // the triangular gable ends take the finish of the wall under them
      const endMat = (gx, gz) => { const w = h.walls.find(w => w.l === r.l && (alongX ? (!horiz(w) && w.x1 === gx && w.z1 < r.z2 && w.z2 > r.z1) : (horiz(w) && w.z1 === gz && w.x1 < r.x2 && w.x2 > r.x1)) && !WALLS[w.k].frame); return w ? w.m : 'plaster_white'; };
      if (alongX) for (const [xe, gx] of [[x1, r.x1], [x2, r.x2]]) bin.add(endMat(gx), tris([[[xe, y, z1], [xe, y, z2], [xe, y + rise, cz]]]));
      else for (const [ze, gz] of [[z1, r.z1], [z2, r.z2]]) bin.add(endMat(0, gz), tris([[[x1, y, ze], [x2, y, ze], [cx, y + rise, ze]]]));
      ymax = y + rise + 0.2;
    } else if (r.k === 'hip') {
      const a = x1 - o, b = x2 + o, c = z1 - o, d = z2 + o, sx = b - a, sz = d - c, ang = 0.5;
      const rise = Math.min(sx, sz) / 2 * Math.tan(ang), yt = y + rise, yb = y - o * Math.tan(ang) * 0.6;
      let p1, p2; const cx = (a + b) / 2, cz = (c + d) / 2;
      if (sx >= sz) { p1 = [a + sz / 2, yt, cz]; p2 = [b - sz / 2, yt, cz]; } else { p1 = [cx, yt, c + sx / 2]; p2 = [cx, yt, d - sx / 2]; }
      const A = [a, yb, c], Bp = [b, yb, c], Cp = [b, yb, d], D = [a, yb, d];
      const list = sx >= sz ? [[A, Bp, p2], [A, p2, p1], [D, p1, p2], [D, p2, Cp], [A, p1, D], [Bp, Cp, p2]] : [[A, D, p2], [A, p2, p1], [Bp, p1, p2], [Bp, p2, Cp], [A, p1, Bp], [D, Cp, p2]];
      bin.add(m, tris(list)); ymax = yt + 0.2;
    } else if (r.k === 'shed') {
      const dir = r.dir % 4, alongX = dir % 2 === 0, span = alongX ? z2 - z1 : x2 - x1, len = (alongX ? x2 - x1 : z2 - z1) + o * 2, ang = 0.26;
      const run = span + o, sl = run / Math.cos(ang), drop = run * Math.tan(ang);
      // dir 0: high at back (z1), 1: high at right (x2), 2: high at front (z2), 3: high at left (x1)
      const sgn = (dir === 0 || dir === 3) ? 1 : -1;
      const g = piece('b', 0, 0, 0, alongX ? len : sl, 0.08, alongX ? sl : len);
      g.applyMatrix4(new T.Matrix4().makeRotationAxis(alongX ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1), alongX ? sgn * ang : -sgn * ang));
      const mid = alongX ? (z1 + z2) / 2 + sgn * o / 2 : (x1 + x2) / 2 + sgn * o / 2;
      g.translate(alongX ? (x1 + x2) / 2 : mid, y + drop / 2 - (o / run) * drop + 0.06, alongX ? mid : (z1 + z2) / 2);
      bin.add(m, g); ymax = y + drop + 0.2;
    }
    picks.push({ t: 'roof', id: r.id, box: new T.Box3(new T.Vector3(x1 - o, y - 0.2, z1 - o), new T.Vector3(x2 + o, ymax, z2 + o)), pri: 3 });
  }

  // items and stairs
  for (const i of h.items) {
    if (i.l > top || (only && i.id !== only) || i.id === skip) continue;
    const d = ITEMS[i.k]; if (!d) continue;
    const y = surfaceY(h, i.l, i.x, i.z), wx = X(i.x), wz = Z(i.z), rot = i.r * Math.PI / 4;
    let box;
    if (d.stair) {
      const m4 = new T.Matrix4().makeRotationY(rot).setPosition(wx, y, wz); box = new T.Box3();
      const add = (mk, g) => { g.applyMatrix4(m4); g.computeBoundingBox(); box.union(g.boundingBox); bin.add(mk, g); };
      const n = 15, rise = (baseY(i.l + 1) - y) / n, run = d.d / n;
      for (let s = 0; s < n; s++) add('kota', piece('b', 0, (s + 1) * rise / 2, d.d / 2 - (s + 0.5) * run, d.w, (s + 1) * rise, run));
      for (let s = 0; s <= n; s += 3) add('c:black', piece('b', d.w / 2 - 0.03, s * rise + 0.5, d.d / 2 - s * run, 0.03, 1.0, 0.03));
      add('c:black', piece('b', d.w / 2 - 0.03, 0, 0, 0.04, 0.04, Math.hypot(d.d, n * rise), Math.atan2(n * rise, d.d), 0, 0).translate(0, n * rise / 2 + 1.0, 0));
    } else {
      const P = itemParts(i.k, i.c);
      for (const [mk, pos, nor] of P.list) bin.placed(mk, pos, nor, rot, wx, y, wz);
      box = P.box.clone().applyMatrix4(new T.Matrix4().makeRotationY(rot).setPosition(wx, y, wz));
    }
    picks.push({ t: 'item', id: i.id, box, pri: d.flat ? 2 : 0 });
  }

  const group = new T.Group(); group.name = 'house';
  return { meshes: bin.merge(k => scaleOf(k.startsWith('c:') ? 'x' : k)), picks, group };
}

// each kind of item, in each colour, is prepared once
const partCache = new Map();
function itemParts(k, c) {
  const ck = k + '|' + (c || ''); let P = partCache.get(ck); if (P) return P;
  const d = ITEMS[k], by = new Map(), box = new T.Box3();
  for (const p of d.parts) {
    const [sh, x, py, z, sx, sy, sz, mk0] = p, mk = mk0 === 'P' ? colourKey(c || d.P) : (COLOURS[mk0] ? 'c:' + mk0 : mk0);
    const hgt = d.tall ? sy * (WALL_H / 2.85) : sy;
    let g;
    if (sh === 't') g = piece('b', x, py + sy / 2, z, sx, sy, sz, -0.45, 0, 0);
    else if (sh === 'cx') g = piece('c', x, py + sx / 2, z, sx, sy, sz, 0, 0, Math.PI / 2);
    else g = piece(sh, x, py + hgt / 2, z, sx, hgt, sz);
    g.computeBoundingBox(); box.union(g.boundingBox);
    let a = by.get(mk); if (!a) by.set(mk, a = { p: [], n: [] });
    a.p.push(...g.attributes.position.array); a.n.push(...g.attributes.normal.array); g.dispose();
  }
  P = { list: [...by].map(([mk, a]) => [mk, new Float32Array(a.p), new Float32Array(a.n)]), box };
  partCache.set(ck, P); return P;
}
