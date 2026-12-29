// The house as plain data, with undo, redo and saving in the browser.
import { WALLS, OPENINGS, ITEMS, SIZES, LEVELS, MATS, RATE } from './catalog.js';

export const key = (x, z) => x + ',' + z;
export function newHouse(site = 'flat', size = 1, name = 'My house') {
  const sz = SIZES[size] || SIZES[1];
  return { v: 2, name, site, size, w: sz.w, d: sz.d, time: 16.75, weather: 'clear', fest: newFest(), floors: Array.from({ length: LEVELS }, () => ({})), open: Array.from({ length: LEVELS }, () => ({})), walls: [], opens: [], roofs: [], items: [], nid: 1 };
}

export const newFest = () => ({ on: false, f: 'diwali', lights: true, door: true, side: true, pal: 'fest' });
export function valid(h) {
  return h && h.v === 2 && Array.isArray(h.floors) && Array.isArray(h.walls) && Array.isArray(h.items) && h.w > 0 && h.d > 0;
}
export function repair(h) {
  while (h.floors.length < LEVELS) h.floors.push({});
  h.open = h.open || []; while (h.open.length < LEVELS) h.open.push({});
  h.opens = h.opens || []; h.roofs = h.roofs || []; h.fest = { ...newFest(), ...(h.fest || {}) }; if (!['clear', 'cloudy', 'rain'].includes(h.weather)) h.weather = 'clear';
  h.walls = h.walls.filter(w => WALLS[w.k]); h.items = h.items.filter(i => ITEMS[i.k]); h.opens = h.opens.filter(o => OPENINGS[o.k] && h.walls.some(w => w.id === o.w));
  return h;
}

// ---- walls
export const wallLen = w => Math.abs(w.x2 - w.x1) + Math.abs(w.z2 - w.z1);
export const horiz = w => w.z1 === w.z2;
function norm(x1, z1, x2, z2) { return (x1 > x2 || z1 > z2) ? [x2, z2, x1, z1] : [x1, z1, x2, z2]; }

// removes the part of existing collinear walls that a new wall covers, keeping openings that still fit
function carve(h, l, x1, z1, x2, z2) {
  const hz = z1 === z2, out = [];
  for (const w of h.walls) {
    if (w.l !== l || horiz(w) !== hz || (hz ? w.z1 !== z1 : w.x1 !== x1)) { out.push(w); continue; }
    const a0 = hz ? w.x1 : w.z1, a1 = hz ? w.x2 : w.z2, b0 = hz ? x1 : z1, b1 = hz ? x2 : z2;
    if (b1 <= a0 || b0 >= a1) { out.push(w); continue; }
    const os = h.opens.filter(o => o.w === w.id);
    h.opens = h.opens.filter(o => o.w !== w.id);
    const keep = (s, e) => {
      if (e - s < 1) return;
      const n = { ...w, id: h.nid++ };
      if (hz) { n.x1 = s; n.x2 = e; } else { n.z1 = s; n.z2 = e; }
      out.push(n);
      for (const o of os) { const at = a0 + o.t, half = OPENINGS[o.k].w / 2; if (at - half >= s + 0.1 && at + half <= e - 0.1) h.opens.push({ ...o, id: h.nid++, w: n.id, t: at - s }); }
    };
    keep(a0, b0); keep(b1, a1);
  }
  h.walls = out;
}

export function addWall(h, l, k, m, x1, z1, x2, z2, c) {
  x1 = clamp(x1, 0, h.w); x2 = clamp(x2, 0, h.w); z1 = clamp(z1, 0, h.d); z2 = clamp(z2, 0, h.d);
  if (x1 !== x2 && z1 !== z2) return null;
  [x1, z1, x2, z2] = norm(x1, z1, x2, z2);
  if (x1 === x2 && z1 === z2) return null;
  carve(h, l, x1, z1, x2, z2);
  const w = { id: h.nid++, l, k, m, x1, z1, x2, z2 }; if (c) w.c = c;
  h.walls.push(w); return w;
}

export function removeWall(h, id) { h.walls = h.walls.filter(w => w.id !== id); h.opens = h.opens.filter(o => o.w !== id); }

// a wall lies on the edge between two cells
export function wallBetween(h, l, ax, az, bx, bz) {
  if (ax !== bx) { const x = Math.max(ax, bx); return h.walls.some(w => w.l === l && !horiz(w) && w.x1 === x && w.z1 <= az && w.z2 >= az + 1 && WALLS[w.k].h > 1.5); }
  const z = Math.max(az, bz); return h.walls.some(w => w.l === l && horiz(w) && w.z1 === z && w.x1 <= ax && w.x2 >= ax + 1 && WALLS[w.k].h > 1.5);
}

// ---- openings: t is the distance of the centre from the wall's start
export function fitOpening(h, w, k, t, ignore) {
  const L = wallLen(w), half = OPENINGS[k].w / 2;
  if (WALLS[w.k].frame || WALLS[w.k].h < 1.5 && k !== 'gap') return null;
  if (L < half * 2 + 0.3) return null;
  t = Math.round(clamp(t, half + 0.15, L - half - 0.15) * 4) / 4;
  for (const o of h.opens) if (o.w === w.id && o.id !== ignore && Math.abs(o.t - t) < half + OPENINGS[o.k].w / 2 + 0.1) return null;
  return t;
}
export function addOpening(h, wid, k, t, c) {
  const w = h.walls.find(x => x.id === wid); if (!w) return null;
  const at = fitOpening(h, w, k, t); if (at == null) return null;
  const o = { id: h.nid++, w: wid, k, t: at }; if (c) o.c = c; h.opens.push(o); return o;
}

// ---- floors
export function paintRect(h, l, x0, z0, x1, z1, m) {
  const f = h.floors[l]; let n = 0;
  for (let x = Math.max(0, Math.min(x0, x1)); x <= Math.min(h.w - 1, Math.max(x0, x1)); x++)
    for (let z = Math.max(0, Math.min(z0, z1)); z <= Math.min(h.d - 1, Math.max(z0, z1)); z++) { if (m) f[key(x, z)] = m; else delete f[key(x, z)]; n++; }
  return n;
}
// fills the room under a cell: same material, not crossing walls
export function fillRoom(h, l, x, z, m) {
  const f = h.floors[l], from = f[key(x, z)]; if (!from || from === m) return 0;
  const seen = new Set([key(x, z)]), q = [[x, z]]; let n = 0;
  while (q.length && n < 2000) {
    const [a, b] = q.pop(); f[key(a, b)] = m; n++;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = a + dx, d = b + dz, k = key(c, d);
      if (seen.has(k) || f[k] !== from || wallBetween(h, l, a, b, c, d)) continue;
      seen.add(k); q.push([c, d]);
    }
  }
  return n;
}

// ---- macros: rooms, verandahs, balconies, courtyards. They only place ordinary pieces you can then edit.
export function addRoom(h, l, x0, z0, x1, z1, k, m, fm) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1) + 1, c = Math.min(z0, z1), d = Math.max(z0, z1) + 1;
  if (fm) paintRect(h, l, a, c, b - 1, d - 1, fm);
  addWall(h, l, k, m, a, c, b, c); addWall(h, l, k, m, a, d, b, d); addWall(h, l, k, m, a, c, a, d); addWall(h, l, k, m, b, c, b, d);
}
function edgeHasWall(h, l, x1, z1, x2, z2) {
  const hz = z1 === z2;
  return h.walls.some(w => w.l === l && horiz(w) === hz && WALLS[w.k].h > 1.5 && (hz ? w.z1 === z1 && Math.min(w.x2, x2) - Math.max(w.x1, x1) >= (x2 - x1) / 2 : w.x1 === x1 && Math.min(w.z2, z2) - Math.max(w.z1, z1) >= (z2 - z1) / 2));
}
const edges = (a, b, c, d) => [[a, c, b, c, 0], [b, c, b, d, 1], [a, d, b, d, 2], [a, c, a, d, 3]]; // back, right, front, left
export function addVerandah(h, l, x0, z0, x1, z1, fm = 'kota', pillar = 'woodpost', roofM = 'roof_mangalore') {
  const a = Math.min(x0, x1), b = Math.max(x0, x1) + 1, c = Math.min(z0, z1), d = Math.max(z0, z1) + 1;
  paintRect(h, l, a, c, b - 1, d - 1, fm);
  const E = edges(a, b, c, d), byWall = E.map(e => edgeHasWall(h, l, ...e.slice(0, 4)));
  const high = byWall.indexOf(true);
  const pts = new Set();
  E.forEach((e, i) => {
    if (byWall[i]) return; const [p, q, r, s] = e, len = Math.abs(r - p) + Math.abs(s - q), n = Math.max(1, Math.round(len / 3));
    for (let j = 0; j <= n; j++) { const t = j / n; pts.add((p + (r - p) * t).toFixed(2) + ',' + (q + (s - q) * t).toFixed(2)); }
  });
  for (const p of pts) { let [x, z] = p.split(',').map(Number); x = clamp(x, a + 0.2, b - 0.2); z = clamp(z, c + 0.2, d - 0.2); h.items.push({ id: h.nid++, k: pillar, l, x, z, r: 0 }); }
  h.roofs.push({ id: h.nid++, l, k: 'shed', m: roofM, x1: a, z1: c, x2: b, z2: d, dir: high < 0 ? 0 : high });
}
export function addBalcony(h, l, x0, z0, x1, z1, fm = 'kota', rail = 'black') {
  const a = Math.min(x0, x1), b = Math.max(x0, x1) + 1, c = Math.min(z0, z1), d = Math.max(z0, z1) + 1;
  paintRect(h, l, a, c, b - 1, d - 1, fm);
  edges(a, b, c, d).forEach(e => { if (!edgeHasWall(h, l, ...e.slice(0, 4))) addWall(h, l, 'rail', 'plaster_white', ...e.slice(0, 4), rail); });
}
export function addCourtyard(h, l, x0, z0, x1, z1, fm = 'kota') {
  const a = Math.min(x0, x1), b = Math.max(x0, x1) + 1, c = Math.min(z0, z1), d = Math.max(z0, z1) + 1;
  paintRect(h, l, a, c, b - 1, d - 1, fm);
  for (let x = a; x < b; x++) for (let z = c; z < d; z++) h.open[l][key(x, z)] = 1;
  for (const [x, z] of [[a, c], [b, c], [a, d], [b, d]]) h.items.push({ id: h.nid++, k: 'column', l, x: clamp(x, a + 0.2, b - 0.2), z: clamp(z, c + 0.2, d - 0.2), r: 0 });
  h.items.push({ id: h.nid++, k: 'tulsi', l, x: (a + b) / 2, z: (c + d) / 2, r: 0 });
}

// ---- whole floors
// copies the floor, walls, doors and windows of level l onto the level above, and lifts its roofs to the new top
export function copyFloorUp(h, l) {
  if (l + 1 >= LEVELS) return false;
  const up = l + 1, f = h.floors[l]; let n = 0;
  for (const k in f) if (!(MATS[f[k]] && MATS[f[k]].g === 'ground')) { h.floors[up][k] = f[k]; n++; }
  const walls = h.walls.filter(w => w.l === l && w.k !== 'compound' && w.k !== 'fence');
  for (const w of walls) {
    const nw = addWall(h, up, w.k, w.m, w.x1, w.z1, w.x2, w.z2, w.c); if (!nw) continue; n++;
    for (const o of h.opens.filter(o => o.w === w.id)) { const k = o.k === 'door2' || o.k === 'slide' || o.k === 'arch' ? 'wide' : o.k; addOpening(h, nw.id, OPENINGS[k] ? k : o.k, o.t, o.c); }
  }
  for (const r of h.roofs) if (r.l === l) r.l = up;
  for (const k in h.open[l] || {}) h.open[up][k] = 1;
  return n > 0;
}
export function clearFloor(h, l) {
  const ids = new Set(h.walls.filter(w => w.l === l).map(w => w.id));
  h.walls = h.walls.filter(w => w.l !== l); h.opens = h.opens.filter(o => !ids.has(o.w));
  h.floors[l] = {}; h.open[l] = {}; h.roofs = h.roofs.filter(r => r.l !== l); h.items = h.items.filter(i => i.l !== l);
}
// a door in the middle of a room's front wall (the side facing the road)
export function frontDoor(h, l, a, b, d) {
  const mid = (a + b) / 2, w = h.walls.find(w => w.l === l && horiz(w) && w.z1 === d && w.x1 <= mid - 0.6 && w.x2 >= mid + 0.6 && !WALLS[w.k].frame);
  return w ? addOpening(h, w.id, 'door', mid - w.x1) : null;
}

// ---- roofs over a cell rectangle
export function addRoof(h, l, x0, z0, x1, z1, k, m) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1) + 1, c = Math.min(z0, z1), d = Math.max(z0, z1) + 1;
  const r = { id: h.nid++, l, k, m, x1: a, z1: c, x2: b, z2: d, dir: (b - a) >= (d - c) ? 0 : 1 }; h.roofs.push(r); return r;
}

// ---- items
export function addItem(h, k, l, x, z, r = 0, c) {
  const i = { id: h.nid++, k, l, x: clamp(snap(x), 0, h.w), z: clamp(snap(z), 0, h.d), r }; if (c) i.c = c; h.items.push(i); return i;
}
export const snap = v => Math.round(v * 4) / 4;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function removeThing(h, sel) {
  if (!sel) return;
  if (sel.t === 'wall') removeWall(h, sel.id);
  else if (sel.t === 'open') h.opens = h.opens.filter(o => o.id !== sel.id);
  else if (sel.t === 'roof') h.roofs = h.roofs.filter(o => o.id !== sel.id);
  else if (sel.t === 'item') h.items = h.items.filter(o => o.id !== sel.id);
}
export function find(h, sel) {
  if (!sel) return null;
  const list = { wall: h.walls, open: h.opens, roof: h.roofs, item: h.items }[sel.t];
  return list ? list.find(x => x.id === sel.id) : null;
}

// ---- totals
export function totals(h) {
  let area = 0, ground = 0, wallM = 0, roofM = 0;
  h.floors.forEach(f => { for (const k in f) (MATS[f[k]] && MATS[f[k]].g === 'ground') ? ground++ : area++; });
  h.walls.forEach(w => wallM += wallLen(w) * (WALLS[w.k].h / 2.85));
  h.roofs.forEach(r => roofM += (r.x2 - r.x1) * (r.z2 - r.z1));
  const cost = area * RATE.floor + ground * RATE.ground + wallM * RATE.wallM + roofM * RATE.roofM + h.items.length * RATE.item;
  return { area, cost, rooms: h.walls.length };
}
export function money(r) { return r >= 1e7 ? '₹' + (r / 1e7).toFixed(2) + ' crore' : '₹' + (r / 1e5).toFixed(1) + ' lakh'; }

// ---- store with undo and autosave
export class Store {
  constructor(h) { this.h = h; this.past = []; this.future = []; this.subs = []; this.t = 0; }
  on(f) { this.subs.push(f); }
  emit(why) { this.subs.forEach(f => f(why)); clearTimeout(this.t); this.t = setTimeout(() => this.autosave(), 700); }
  change(fn, why = 'edit') {
    const before = JSON.stringify(this.h); const r = fn(this.h);
    if (r === false) { this.h = JSON.parse(before); return false; }
    if (JSON.stringify(this.h) === before) return false;
    this.past.push(before); if (this.past.length > 80) this.past.shift(); this.future = []; this.emit(why); return r ?? true;
  }
  undo() { if (!this.past.length) return false; this.future.push(JSON.stringify(this.h)); this.h = JSON.parse(this.past.pop()); this.emit('undo'); return true; }
  redo() { if (!this.future.length) return false; this.past.push(JSON.stringify(this.h)); this.h = JSON.parse(this.future.pop()); this.emit('undo'); return true; }
  load(h) { this.h = repair(h); this.past = []; this.future = []; this.emit('load'); }
  autosave() { put('fb2.auto', JSON.stringify(this.h)); }
}

// ---- browser storage, safe inside iframes and private windows
export function put(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }
export function get(k) { try { return localStorage.getItem(k); } catch { return null; } }
export function slots() { try { return JSON.parse(get('fb2.slots') || '[]'); } catch { return []; } }
export function saveSlot(h, pic) {
  const all = slots().filter(s => s.name !== h.name); all.unshift({ name: h.name, t: Date.now(), data: h, pic });
  if (put('fb2.slots', JSON.stringify(all.slice(0, 12)))) return true;
  return put('fb2.slots', JSON.stringify(all.slice(0, 12).map(s => ({ ...s, pic: undefined })))); // storage full: keep the houses, drop the pictures
}
export function deleteSlot(name) { put('fb2.slots', JSON.stringify(slots().filter(s => s.name !== name))); }
export function autosaved() { try { const h = JSON.parse(get('fb2.auto')); return valid(h) ? repair(h) : null; } catch { return null; } }
