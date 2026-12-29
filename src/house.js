// Turns the house data into a few merged meshes, plus boxes for tapping things.
import * as T from 'three';
import { MATS, WALLS, OPENINGS, ITEMS, COLOURS, LEVELS, LEVEL_H, WALL_H, PLINTH, baseY, GLOWS, FESTS, LIGHTSETS } from './catalog.js';
import { Bin, piece, tris, BEVEL } from './geom.js';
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

// cells of one level that can be reached from the open air without passing a full-height wall
function outdoorCells(h, l) {
  const block = new Set(), out = new Set(), q = [], f = h.floors[l], open = h.open[l] || {};
  for (const w of h.walls) {
    if (w.l !== l || WALLS[w.k].h < 1.5) continue;
    if (horiz(w)) for (let x = w.x1; x < w.x2; x++) block.add('h' + x + ',' + w.z1); else for (let z = w.z1; z < w.z2; z++) block.add('v' + w.x1 + ',' + z);
  }
  const solid = (x, z) => { const m = f[key(x, z)]; return m && !(MATS[m] && MATS[m].g === 'ground') && !open[key(x, z)]; };
  const seed = (x, z) => { const k = key(x, z); if (!out.has(k)) { out.add(k); q.push([x, z]); } };
  for (let x = 0; x < h.w; x++) for (let z = 0; z < h.d; z++) {
    if (!solid(x, z)) seed(x, z);
    else if ((x === 0 && !block.has('v0,' + z)) || (x === h.w - 1 && !block.has('v' + h.w + ',' + z)) || (z === 0 && !block.has('h' + x + ',0')) || (z === h.d - 1 && !block.has('h' + x + ',' + h.d))) seed(x, z);
  }
  while (q.length) {
    const [x, z] = q.pop();
    if (x > 0 && !block.has('v' + x + ',' + z)) seed(x - 1, z);
    if (x < h.w - 1 && !block.has('v' + (x + 1) + ',' + z)) seed(x + 1, z);
    if (z > 0 && !block.has('h' + x + ',' + z)) seed(x, z - 1);
    if (z < h.d - 1 && !block.has('h' + x + ',' + (z + 1))) seed(x, z + 1);
  }
  return out;
}

// rooms: groups of inside cells shut in by full walls, as [x, y, z, area] in world units, for warm lamps at night
function roomsOf(h, l, outdoor, X, Z) {
  const block = new Set(), seen = new Set(), rooms = [], f = h.floors[l] || {};
  for (const w of h.walls) {
    if (w.l !== l || WALLS[w.k].h < 1.5) continue;
    if (horiz(w)) for (let x = w.x1; x < w.x2; x++) block.add('h' + x + ',' + w.z1); else for (let z = w.z1; z < w.z2; z++) block.add('v' + w.x1 + ',' + z);
  }
  for (let x0 = 0; x0 < h.w; x0++) for (let z0 = 0; z0 < h.d; z0++) {
    const k0 = key(x0, z0); if (seen.has(k0) || outdoor.has(k0) || !f[k0]) continue;
    let n = 0, sx = 0, sz = 0; const q = [[x0, z0]], cells = new Set(); seen.add(k0);
    while (q.length) {
      const [x, z] = q.pop(); n++; sx += x + 0.5; sz += z + 0.5; cells.add(key(x, z));
      const go = (nx, nz, wall) => { const k = key(nx, nz); if (nx < 0 || nz < 0 || nx >= h.w || nz >= h.d || block.has(wall) || seen.has(k) || outdoor.has(k) || !f[k]) return; seen.add(k); q.push([nx, nz]); };
      go(x - 1, z, 'v' + x + ',' + z); go(x + 1, z, 'v' + (x + 1) + ',' + z); go(x, z - 1, 'h' + x + ',' + z); go(x, z + 1, 'h' + x + ',' + (z + 1));
    }
    if (n >= 4) rooms.push([X(sx / n), baseY(l) + 2.1, Z(sz / n), n, cells, l]);
  }
  return rooms;
}

// opts: { top: highest level shown, cut: level whose walls are drawn low, roofs: show roofs at levels below this }
export function buildHouse(h, opts = {}) {
  const top = opts.top ?? LEVELS - 1, cut = opts.cut ?? -1, roofTop = opts.roofs ?? LEVELS, only = opts.only, skip = opts.skip;
  const X = gx => gx - h.w / 2, Z = gz => gz - h.d / 2;
  BEVEL.on = !!opts.bevel;
  const bin = new Bin(), picks = [], lights = [], contacts = { blobs: [], bands: [] }, models = [], roofFaces = [];
  const tiled = m => m === 'roof_mangalore' || m === 'roof_clay';
  const holes = stairHoles(h);
  // is this cell inside the house? Inside means a floor shut in by full walls: a verandah, balcony or courtyard that
  // opens to the garden counts as outside, so lamps, torans and sunshades go on the right face of each wall
  const outdoor = Array.from({ length: LEVELS }, (_, l) => outdoorCells(h, l));
  const indoor = (l, x, z) => x >= 0 && z >= 0 && x < h.w && z < h.d && !outdoor[l].has(key(x, z));
  // which faces of a wall, at distance u along it, look outdoors: [low side, high side]
  const outSides = (w, u) => { const c = Math.floor((horiz(w) ? w.x1 : w.z1) + u); return horiz(w) ? [!indoor(w.l, c, w.z1 - 1), !indoor(w.l, c, w.z1)] : [!indoor(w.l, w.x1 - 1, c), !indoor(w.l, w.x1, c)]; };
  // festive decorations
  // a build in stages, as on a building site: the slab, the frame, the roof, the finish, then the furniture
  const stage = opts.stage, early = stage && stage !== 'home', noWalls = stage === 'slab', noRoof = stage === 'slab' || stage === 'frame';
  const F = h.fest && h.fest.on && !early ? h.fest : null, FD = F ? (FESTS[F.f] || FESTS.diwali) : null;
  const pal = F ? ((LIGHTSETS[F.pal] && LIGHTSETS[F.pal].pal) || FD.pal) : null;
  let nb = 0;
  const spacing = F ? Math.max(1, h.walls.reduce((n, w) => n + wallLen(w), 0) / 500) : 1; // big houses get fewer, wider-spaced bulbs
  const bulbAt = (x, y, z) => { const m = pal[nb++ % pal.length]; bin.box(m, x, y - 0.025, z, 0.05, 0.06, 0.05); lights.push([x, y, z, GLOWS[m], 0]); };
  // a string of bulbs from one point to another, sagging a little between hooks
  const bulbLine = (x1, y1, z1, x2, y2, z2, step = 0.3) => {
    if (!F || !F.lights) return;
    const L = Math.hypot(x2 - x1, y2 - y1, z2 - z1), n = Math.max(1, Math.round(L / (step * spacing))), hooks = Math.max(1, Math.round(L / 1.6));
    for (let i = 0; i <= n; i++) { const t = i / n, sag = Math.sin((t * hooks % 1) * Math.PI) * 0.09; bulbAt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - sag, z1 + (z2 - z1) * t); }
  };
  // an item's prepared parts dropped into the house, with its lamps and flames
  const putItem = (k, c, rot, wx, y, wz) => {
    const P = itemParts(k, c);
    for (const [mk, pos, nor] of P.list) bin.placed(mk.startsWith('@') ? mk.slice(1) + '@' + wx.toFixed(2) + ',' + wz.toFixed(2) + ',' + P.ctr : mk, pos, nor, rot, wx, y, wz);
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (const [x, gy, z, col, kind] of P.glows) lights.push([x * cs + z * sn + wx, gy + y, -x * sn + z * cs + wz, col, kind]);
    return P;
  };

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
  for (const w of only || noWalls ? [] : h.walls) {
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
    const toWorld = (u, v, n) => hz ? [ox + u, yf + v, oz + n] : [ox + n, yf + v, oz + u];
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
    // festive lights: under the eaves of outside walls, and along the top of low walls and railings
    if (F && F.lights && !low) {
      if (w.k === 'full') {
        const sd = outSides(w, L / 2);
        if (sd[0] !== sd[1]) { const n = (sd[1] ? 1 : -1) * (K.t / 2 + 0.05); bulbLine(...toWorld(-ext, Hh - 0.12, n), ...toWorld(L + ext, Hh - 0.12, n)); }
      } else if (w.k !== 'glass' && w.k !== 'jaali') { const v = Hh + (w.k === 'compound' ? 0.12 : 0.04); bulbLine(...toWorld(0, v, 0), ...toWorld(L, v, 0), 0.35); }
    }
    const y0 = yb, y1 = yf + Hh;
    picks.push({ t: 'wall', id: w.id, pri: 1.5, box: hz ? new T.Box3(new T.Vector3(ox - ext, y0, oz - 0.2), new T.Vector3(ox + L + ext, y1, oz + 0.2)) : new T.Box3(new T.Vector3(ox - 0.2, y0, oz - ext), new T.Vector3(ox + 0.2, y1, oz + L + ext)) });

    function leaf(o, O, a, s, tp) {
      const fc = colourKey(o.c || (O.s === 0 ? 'teak' : 'white')), ft = 0.07, th = K.t + 0.02, hgt = tp - s;
      if (O.leaf !== 'none') { // frame
        along(a, s, ft, hgt, th, fc); along(a + O.w - ft, s, ft, hgt, th, fc); if (o.k !== 'arch') along(a, tp - ft, O.w, ft, th, fc);
        if (s > 0) along(a - 0.05, s - 0.05, O.w + 0.1, 0.05, K.t + 0.12, 'stone');
      }
      const sd = outSides(w, o.t), outward = sd[0] !== sd[1] ? (sd[1] ? 1 : -1) : sd[0] ? 1 : 0;
      // a sunshade (chajja) over outside windows and doors
      if (!low && sd[0] !== sd[1] && O.leaf !== 'none' && o.k !== 'vent' && tp + 0.14 <= Hh) {
        const deep = s === 0 ? 0.75 : 0.5;
        along(a - 0.2, tp + 0.06, O.w + 0.4, 0.07, deep, 'plaster_white', outward * (K.t / 2 + deep / 2));
      }
      if (F && !low && s === 0 && O.leaf !== 'none' && outward) doorDecor(o, O, a, tp, outward);
      if (O.leaf === 'grill') {
        along(a + ft, s + ft, O.w - ft * 2, hgt - ft * 2, 0.02, 'glass');
        for (let x = a + 0.13; x < a + O.w - 0.08; x += 0.13) along(x - 0.012, s, 0.024, hgt, K.t + 0.05, fc);
        along(a, s + hgt * 0.5, O.w, 0.03, K.t + 0.05, fc);
      } else if (O.leaf === 'win' || O.leaf === 'glass') {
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

    // toran, wreath, garland or lantern over a door, and diyas or lamps beside it
    function doorDecor(o, O, a, tp, sg) {
      const n0 = sg * (K.t / 2 + 0.05), b = a + O.w, kind = FD.door;
      const add = (mk, sh, u, v, n, sx, sy, sz, rx = 0) => { const [x, y, z] = toWorld(u, v, n); const g = piece(sh, x, y, z, sx, sy, sz, rx, 0, 0); bin.add(mk, g); };
      if (F.door) {
        if (kind === 'toran' || kind === 'flowers') {
          along(a - 0.15, tp + 0.02, O.w + 0.3, 0.035, 0.035, kind === 'toran' ? 'leaf' : 'marigold', n0);
          const step = 0.13, cnt = Math.floor((O.w + 0.3) / step);
          const cube = (mk, u, v, sz, hh = sz) => { const [x, y, z] = toWorld(u, v, n0); bin.box(mk, x, y - hh / 2, z, sz, hh, sz); };
          for (let i = 0; i <= cnt; i++) {
            const u = a - 0.15 + i * step, mid = Math.sin(i / cnt * Math.PI);
            if (kind === 'toran' && i % 2 === 0) cube('leaf', u, tp - 0.01, 0.07, 0.2);
            else for (let j = 0; j < (kind === 'flowers' ? 2 + Math.round(mid * 3) : 3); j++) cube(j % 2 ? 'marigold2' : 'marigold', u, tp - 0.02 - j * 0.065, 0.065);
          }
        } else if (kind === 'wreath') {
          const cu = o.t, cv = tp * 0.62, r = Math.min(0.26, O.w * 0.2);
          for (let i = 0; i < 14; i++) { const t = i / 14 * Math.PI * 2; add('pine', 'o', cu + Math.cos(t) * r, cv + Math.sin(t) * r, n0 + sg * 0.04, 0.13, 0.13, 0.13); }
          for (let i = 0; i < 5; i++) { const t = i / 5 * Math.PI * 2 + 0.4; add('red', 'o', cu + Math.cos(t) * r, cv + Math.sin(t) * r, n0 + sg * 0.09, 0.05, 0.05, 0.05); }
          add('red', 's', cu, cv - r, n0 + sg * 0.1, 0.12, 0.08, 0.05);
        } else if (kind === 'lantern') {
          const [x, y, z] = toWorld(o.t, tp + 0.02, n0 + sg * 0.2);
          bin.box('gold', x, y - 0.25, z, 0.015, 0.25, 0.015); putItem('fanous', null, 0, x, y - 0.25 - 0.86, z);
        }
      }
      if (F.side && FD.side) {
        const k = { diyas: 'diya', cane: 'sugarcane', lamps: 'nilavilakku', fanous: 'fanous', stars: 'gifts' }[FD.side];
        const rot = hz ? (sg > 0 ? 0 : Math.PI) : (sg > 0 ? Math.PI / 2 : -Math.PI / 2);
        for (const [u, n] of k === 'diya' ? [[a - 0.3, 0.3], [a - 0.3, 0.6], [b + 0.3, 0.3], [b + 0.3, 0.6]] : [[a - 0.45, 0.35], [b + 0.45, 0.35]]) {
          const [x, , z] = toWorld(u, 0, sg * (K.t / 2 + n)), gx = x + h.w / 2, gz = z + h.d / 2;
          if (gx < 0 || gz < 0 || gx > h.w || gz > h.d) continue;
          const y = w.l === 0 ? surfaceY(h, 0, gx, gz) : (h.floors[w.l][key(Math.floor(gx), Math.floor(gz))] ? baseY(w.l) : -1);
          if (y >= 0) putItem(k, null, rot, x, y, z);
        }
      }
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
  for (const r of only || noRoof ? [] : h.roofs) {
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
      const yl = y + 0.99;
      bulbLine(x1, yl, z1, x2, yl, z1); bulbLine(x2, yl, z1, x2, yl, z2); bulbLine(x2, yl, z2, x1, yl, z2); bulbLine(x1, yl, z2, x1, yl, z1);
    } else if (r.k === 'pergola') {
      const tm = 'timber';
      bin.box(tm, (x1 + x2) / 2, y - 0.1, z1 + 0.08, x2 - x1 + 0.3, 0.18, 0.12); bin.box(tm, (x1 + x2) / 2, y - 0.1, z2 - 0.08, x2 - x1 + 0.3, 0.18, 0.12);
      for (let x = x1 + 0.1; x <= x2 - 0.05; x += 0.4) bin.box(tm, x, y + 0.08, (z1 + z2) / 2, 0.07, 0.1, z2 - z1 + 0.4);
      bulbLine(x1, y - 0.12, z1 + 0.02, x2, y - 0.12, z1 + 0.02); bulbLine(x1, y - 0.12, z2 - 0.02, x2, y - 0.12, z2 - 0.02);
      ymax = y + 0.2;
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
      // ridge tiles along the top, and lights along both eaves
      bin.box(m, cx, y + rise + 0.04, cz, alongX ? len : 0.22, 0.1, alongX ? 0.22 : len);
      if (tiled(m)) for (const sd of [-1, 1]) { // the two slopes, for rows of real curved tiles
        const yt = y + rise + 0.1, ye2 = y + 0.1 - o * Math.tan(ang);
        roofFaces.push({ m, pts: alongX ? [[cx - len / 2, yt, cz], [cx + len / 2, yt, cz], [cx + len / 2, ye2, cz + sd * half], [cx - len / 2, ye2, cz + sd * half]] : [[cx, yt, cz - len / 2], [cx, yt, cz + len / 2], [cx + sd * half, ye2, cz + len / 2], [cx + sd * half, ye2, cz - len / 2]] });
      }
      // timber rafter ends under the overhang, and a fascia board along each eave
      const tn = Math.tan(ang), ymid = y + 0.06 - (o / 2) * tn - 0.11;
      for (const sd of [-1, 1]) {
        const wl = alongX ? (sd > 0 ? z2 : z1) : (sd > 0 ? x2 : x1), from = (alongX ? x1 : z1) - o + 0.25, to = (alongX ? x2 : z2) + o - 0.25;
        for (let u = from; u <= to + 0.01; u += 0.6) bin.add('timber', alongX ? piece('b', 0, 0, 0, 0.07, 0.1, o + 0.2, sd * ang, 0, 0).translate(u, ymid, wl + sd * o / 2) : piece('b', 0, 0, 0, o + 0.2, 0.1, 0.07, 0, 0, -sd * ang).translate(wl + sd * o / 2, ymid, u));
        const ef = alongX ? cz + sd * half : cx + sd * half, fy = y + 0.06 - o * tn - 0.2;
        bin.box('timber', alongX ? cx : ef, fy, alongX ? ef : cz, alongX ? len : 0.05, 0.2, alongX ? 0.05 : len);
      }
      const ye = y - o * Math.tan(ang) - 0.02;
      if (alongX) for (const sd of [-1, 1]) bulbLine(cx - len / 2, ye, cz + sd * half, cx + len / 2, ye, cz + sd * half);
      else for (const sd of [-1, 1]) bulbLine(cx + sd * half, ye, cz - len / 2, cx + sd * half, ye, cz + len / 2);
      ymax = y + rise + 0.2;
    } else if (r.k === 'hip') {
      const a = x1 - o, b = x2 + o, c = z1 - o, d = z2 + o, sx = b - a, sz = d - c, ang = 0.5;
      const rise = Math.min(sx, sz) / 2 * Math.tan(ang), yt = y + rise, yb = y - o * Math.tan(ang) * 0.6;
      let p1, p2; const cx = (a + b) / 2, cz = (c + d) / 2;
      if (sx >= sz) { p1 = [a + sz / 2, yt, cz]; p2 = [b - sz / 2, yt, cz]; } else { p1 = [cx, yt, c + sx / 2]; p2 = [cx, yt, d - sx / 2]; }
      const A = [a, yb, c], Bp = [b, yb, c], Cp = [b, yb, d], D = [a, yb, d];
      const list = sx >= sz ? [[A, Bp, p2], [A, p2, p1], [D, p1, p2], [D, p2, Cp], [A, p1, D], [Bp, Cp, p2]] : [[A, D, p2], [A, p2, p1], [Bp, p1, p2], [Bp, p2, Cp], [A, p1, Bp], [D, Cp, p2]];
      bin.add(m, tris(list)); ymax = yt + 0.2;
      if (tiled(m)) for (const t of list) roofFaces.push({ m, pts: t.map(p => [p[0], p[1] + 0.02, p[2]]) });
      // rafter ends under the overhang on all four sides, and fascia boards round the edge
      const tn = Math.tan(ang), ry = yb + (o / 2) * tn - 0.1;
      for (let u = x1 + 0.2; u <= x2 - 0.2; u += 0.6) { bin.add('timber', piece('b', 0, 0, 0, 0.07, 0.1, o + 0.15, -ang, 0, 0).translate(u, ry, z1 - o / 2)); bin.add('timber', piece('b', 0, 0, 0, 0.07, 0.1, o + 0.15, ang, 0, 0).translate(u, ry, z2 + o / 2)); }
      for (let u = z1 + 0.2; u <= z2 - 0.2; u += 0.6) { bin.add('timber', piece('b', 0, 0, 0, o + 0.15, 0.1, 0.07, 0, 0, ang).translate(x1 - o / 2, ry, u)); bin.add('timber', piece('b', 0, 0, 0, o + 0.15, 0.1, 0.07, 0, 0, -ang).translate(x2 + o / 2, ry, u)); }
      const fy = yb - 0.19; bin.box('timber', cx, fy, c, sx + 0.05, 0.19, 0.05); bin.box('timber', cx, fy, d, sx + 0.05, 0.19, 0.05); bin.box('timber', a, fy, cz, 0.05, 0.19, sz); bin.box('timber', b, fy, cz, 0.05, 0.19, sz);
      const rl = Math.hypot(p2[0] - p1[0], p2[2] - p1[2]); if (rl > 0.05) bin.box(m, (p1[0] + p2[0]) / 2, yt - 0.02, (p1[2] + p2[2]) / 2, sx >= sz ? rl + 0.2 : 0.2, 0.08, sx >= sz ? 0.2 : rl + 0.2);
      const yl = yb - 0.03; bulbLine(a, yl, c, b, yl, c); bulbLine(b, yl, c, b, yl, d); bulbLine(b, yl, d, a, yl, d); bulbLine(a, yl, d, a, yl, c);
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
      // lights along the low edge
      const yl = y - (o / run) * drop + 0.02;
      if (dir === 0) bulbLine(x1 - o, yl, z2 + o, x2 + o, yl, z2 + o); else if (dir === 2) bulbLine(x1 - o, yl, z1 - o, x2 + o, yl, z1 - o);
      else if (dir === 1) bulbLine(x1 - o, yl, z1 - o, x1 - o, yl, z2 + o); else bulbLine(x2 + o, yl, z1 - o, x2 + o, yl, z2 + o);
    }
    picks.push({ t: 'roof', id: r.id, box: new T.Box3(new T.Vector3(x1 - o, y - 0.2, z1 - o), new T.Vector3(x2 + o, ymax, z2 + o)), pri: 3 });
  }

  // items and stairs
  for (const i of h.items) {
    if (i.l > top || (only && i.id !== only) || i.id === skip) continue;
    const d = ITEMS[i.k]; if (!d || (opts.noHang && d.hang)) continue;
    if (early && (noWalls || (d.cat !== 'build'))) continue;
    const y = surfaceY(h, i.l, i.x, i.z), wx = X(i.x), wz = Z(i.z), rot = i.r * Math.PI / 4;
    let box;
    if (d.stair) {
      const m4 = new T.Matrix4().makeRotationY(rot).setPosition(wx, y, wz); box = new T.Box3();
      const add = (mk, g) => { g.applyMatrix4(m4); g.computeBoundingBox(); box.union(g.boundingBox); bin.add(mk, g); };
      const n = 15, rise = (baseY(i.l + 1) - y) / n, run = d.d / n;
      for (let s = 0; s < n; s++) add('kota', piece('b', 0, (s + 1) * rise / 2, d.d / 2 - (s + 0.5) * run, d.w, (s + 1) * rise, run));
      for (let s = 0; s <= n; s += 3) add('c:black', piece('b', d.w / 2 - 0.03, s * rise + 0.5, d.d / 2 - s * run, 0.03, 1.0, 0.03));
      add('c:black', piece('b', d.w / 2 - 0.03, 0, 0, 0.04, 0.04, Math.hypot(d.d, n * rise), Math.atan2(n * rise, d.d), 0, 0).translate(0, n * rise / 2 + 1.0, 0));
    } else if (opts.models && opts.models.has(i.k) && !only) { // drawn by a real 3D model instead
      models.push([i.k, wx, y, wz, rot, d.w, d.d]);
      box = new T.Box3(new T.Vector3(-d.w / 2, 0, -d.d / 2), new T.Vector3(d.w / 2, i.k === 'plant' ? 1.1 : 0.9, d.d / 2)).applyMatrix4(new T.Matrix4().makeRotationY(rot).setPosition(wx, y, wz));
      contacts.blobs.push([wx, y + 0.012, wz, d.w * 1.15 + 0.35, d.d * 1.15 + 0.35, rot]);
    } else {
      const P = putItem(i.k, i.c, rot, wx, y, wz);
      if (!d.flat && !d.hang && !d.wall) contacts.blobs.push([wx, y + 0.012, wz, d.w * 1.15 + 0.35, d.d * 1.15 + 0.35, rot]);
      box = P.box.clone().applyMatrix4(new T.Matrix4().makeRotationY(rot).setPosition(wx, y, wz));
    }
    picks.push({ t: 'item', id: i.id, box, pri: d.flat ? 2 : 0 });
  }

  // soft dark shading where walls meet the floor or the ground, so nothing looks pasted on
  if (!only && !noWalls) for (const w of h.walls) {
    const W0 = WALLS[w.k]; if (w.l > top || W0.frame || W0.h < 0.9) continue;
    const hz = horiz(w), L = wallLen(w), f = h.floors[w.l] || {}, doors = h.opens.filter(o => o.w === w.id && OPENINGS[o.k] && OPENINGS[o.k].s === 0);
    for (let u = 0; u < L; u++) {
      if (doors.some(o => Math.abs(u + 0.5 - o.t) < OPENINGS[o.k].w / 2 + 0.3)) continue;
      const gx = hz ? w.x1 + u : w.x1, gz = hz ? w.z1 : w.z1 + u;
      for (const sd of [0, 1]) {
        const cx = hz ? gx : (sd ? gx : gx - 1), cz = hz ? (sd ? gz : gz - 1) : gz, m = f[key(cx, cz)], grd = m && MATS[m] && MATS[m].g === 'ground';
        let yy; if (m && !grd) yy = w.l ? baseY(w.l) : PLINTH; else if (w.l === 0) yy = grd ? 0.03 : 0; else continue;
        const off = W0.t / 2 + (w.l === 0 && !(m && !grd) ? 0 : 0), rotY = hz ? (sd ? 0 : Math.PI) : (sd ? Math.PI / 2 : -Math.PI / 2);
        const nx = hz ? 0 : (sd ? 1 : -1), nz = hz ? (sd ? 1 : -1) : 0;
        contacts.bands.push([X(hz ? gx + 0.5 : gx) + nx * off, yy + 0.014, Z(hz ? gz : gz + 0.5) + nz * off, 1.0, 0.55, rotY]);
      }
    }
  }
  const group = new T.Group(); group.name = 'house';
  const rooms = only ? [] : outdoor.slice(0, top + 1).flatMap((o, l) => roomsOf(h, l, o, X, Z));
  return { meshes: bin.merge(k => scaleOf(k.startsWith('c:') ? 'x' : k), shadeFor), picks, group, lights, rooms, contacts, models, roofFaces };
}

// soft shading: things darken a little toward the floor they stand on, as if the light gathers less there.
// Floors, roofs, glass and lights are left as they are.
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function floorUnder(y) { if (y < PLINTH - 0.005) return 0; const l = Math.min(LEVELS - 1, Math.floor((y - PLINTH + 0.005) / LEVEL_H)); return l ? baseY(l) : (y < PLINTH + 0.005 ? 0 : PLINTH); }
const shadeHeight = y => 0.76 + 0.24 * smooth((y - floorUnder(y)) / 1.3);
function shadeFor(key) {
  const k = key.split('@')[0], d = MATS[k];
  if (d && (d.g === 'floor' || d.g === 'ground' || d.g === 'roof' || d.bulb || d.ctr)) return null;
  if (['glass', 'glow', 'flame', 'water', 'pool', 'rangoli', 'plinth', 'kota'].includes(k)) return null;
  return shadeHeight;
}

// each kind of item, in each colour, is prepared once
const partCache = new Map();
function itemParts(k, c) {
  const ck = k + '|' + (c || ''); let P = partCache.get(ck); if (P) return P;
  const d = ITEMS[k], by = new Map(), box = new T.Box3(), glows = []; let ctr = 0;
  for (const p of d.parts) {
    const [sh, x, py, z, sx, sy, sz, mk0, rot] = p; let mk = mk0 === 'P' ? colourKey(c || d.P) : (COLOURS[mk0] ? 'c:' + mk0 : mk0);
    const hgt = d.tall ? sy * (WALL_H / 2.85) : sy;
    let g;
    if (sh === 't') g = piece('b', x, py + sy / 2, z, sx, sy, sz, -0.45, 0, 0);
    else if (sh === 'cx') g = piece('c', x, py + sx / 2, z, sx, sy, sz, 0, 0, Math.PI / 2);
    else g = piece(sh, x, py + hgt / 2, z, sx, hgt, sz, ...(rot || []));
    g.computeBoundingBox(); box.union(g.boundingBox);
    if (GLOWS[mk]) { const cc = g.boundingBox.getCenter(new T.Vector3()); glows.push([cc.x, cc.y, cc.z, GLOWS[mk], mk === 'glow' ? 2 : mk === 'flame' ? 1 : 0]); }
    if (MATS[mk] && MATS[mk].ctr) { ctr = Math.max(sx, sz); mk = '@' + mk; } // the picture is centred on the item when placed
    let a = by.get(mk); if (!a) by.set(mk, a = { p: [], n: [] });
    a.p.push(...g.attributes.position.array); a.n.push(...g.attributes.normal.array); g.dispose();
  }
  P = { list: [...by].map(([mk, a]) => [mk, new Float32Array(a.p), new Float32Array(a.n)]), box, glows, ctr };
  partCache.set(ck, P); return P;
}
