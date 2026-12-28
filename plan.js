// The house as data: rooms painted on a 1 m grid, and the rules that turn them into walls, doors and windows.
export const W = 16, D = 12, NF = 3, OUT = 3, STOREY = 3, CLEAR = 2.75, BASE = 0.15, TX = 0.24, TI = 0.12;
export const X = x => x - W / 2, Z = y => y - D / 2, FB = f => BASE + f * STOREY;

// out: open to the air. trade: only offered in the guest house game.
export const TYPES = {
  living:  { n: 'Living room',  c: '#d98b5f', floor: 'herring', wall: 'cream', social: 1, min: 9 },
  dining:  { n: 'Dining room',  c: '#c9a14a', floor: 'herring', wall: 'cream', social: 1, min: 6 },
  kitchen: { n: 'Kitchen',      c: '#7fa08a', floor: 'marble',  wall: 'white', social: 1, min: 6 },
  hall:    { n: 'Hall',         c: '#a9a6a0', floor: 'marble',  wall: 'cream', min: 2 },
  stair:   { n: 'Stairs',       c: '#8d8a86', floor: 'marble',  wall: 'cream', min: 8 },
  master:  { n: 'Main bedroom', c: '#6f86ad', floor: 'oak',     wall: 'clay',  min: 9 },
  bed:     { n: 'Bedroom',      c: '#8fa6c9', floor: 'oak',     wall: 'sage',  min: 6 },
  bath:    { n: 'Bathroom',     c: '#6fb0b5', floor: 'marble',  wall: 'white', min: 2 },
  study:   { n: 'Study',        c: '#a07fa5', floor: 'walnut',  wall: 'forest', min: 4 },
  pooja:   { n: 'Pooja room',   c: '#e0a52e', floor: 'marble',  wall: 'turmeric', min: 1 },
  lobby:   { n: 'Reception',    c: '#c9765a', floor: 'marble',  wall: 'clay',  social: 1, min: 9, trade: 1 },
  guest:   { n: 'Guest room',   c: '#6f86ad', floor: 'oak',     wall: 'sage',  min: 9, trade: 1 },
  cafe:    { n: 'Café',         c: '#b98a4e', floor: 'herring', wall: 'forest', social: 1, min: 12, trade: 1 },
  shop:    { n: 'Shop',         c: '#8e6fa8', floor: 'oak',     wall: 'white', min: 9, trade: 1 },
  balcony: { n: 'Balcony',      c: '#86b3c9', floor: 'kota',    wall: 'white', out: 1, up: 1, min: 1 },
  veranda: { n: 'Verandah',     c: '#a9502f', floor: 'oxide',   wall: 'white', out: 1, ground: 1, min: 2 },
  court:   { n: 'Courtyard',    c: '#6f9a58', floor: 'kota',    wall: 'white', out: 1, ground: 1, min: 4 },
};
export const PAINT = { white: '#ece9e2', cream: '#ddd0ba', clay: '#c39a80', sage: '#a3ac94', turmeric: '#dcae55', rose: '#c98d80', forest: '#3f5148', navy: '#36465c', charcoal: '#48474a' };
export const FLOORS = { oak: 'Oak boards', herring: 'Herringbone', walnut: 'Walnut', marble: 'Marble', oxide: 'Red oxide', athangudi: 'Athangudi tile', kota: 'Kota stone', concrete: 'Concrete' };

export const S = { v: 2, site: 'flat', floors: [], ov: {}, items: [], style: { brick: 'red', roof: 'slate', pitch: 'pitched', frame: 'black', trees: 'autumn' }, brief: 0, n: 1 };
// ---- the lie of the land. Floor level is y = 0; the hill drops away in front, the river runs across the front.
const h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const RIVER = -1.15; // water level
export function land(x, z, site = S.site) {
  if (site === 'flat') return 0; const r = Math.hypot(x, z), far = sm(46, 210, r) * (10 + 46 * n2(x * .011 + 3, z * .011 + 8)), bump = sm(14, 30, r) * (n2(x * .07, z * .07) - .5) * 2.4;
  if (site === 'hill') { const s = z < -7 ? (-7 - z) * .34 * sm(0, 10, -7 - z) : z < 8 ? -(z + 7) * .235 : -3.525 - (z - 8) * .2; return s * (z < 0 ? 1 - .3 * sm(60, 160, r) : 1 - .75 * sm(60, 200, r)) + bump + far * (z < 0 ? 1 : .55) - .06; }
  const c = 21 + Math.sin(x * .035) * 5 + Math.sin(x * .013 + 1) * 9 * sm(30, 120, Math.abs(x)), w = 9.5 + 2 * Math.sin(x * .05 + 2), d = Math.abs(z - c) - w, bank = z < c ? sm(1.6, -3.2, d) : sm(3, -4, d); return bump * sm(-1, 9, d) * .8 + far * sm(4, 70, d) - bank * 3.1 - (z > 7.4 ? .0 : 0);
}
const blank = () => ({ own: new Array(W * D).fill(0), rooms: {} }), blanks = () => Array.from({ length: NF }, blank);
export const own = (f, x, y) => x < 0 || y < 0 || x >= W || y >= D || !S.floors[f] ? 0 : S.floors[f].own[y * W + x];
export const room = (f, id) => S.floors[f]?.rooms[id];
export const open = (f, id) => !!TYPES[room(f, id)?.t]?.out;
export const inn = (f, x, y) => { const i = own(f, x, y); return i && !open(f, i) ? i : 0; }; // only rooms with walls
export const hasFloor = f => !!S.floors[f] && S.floors[f].own.some((v, i) => v && !open(f, v)) && (f === 0 || hasFloor(f - 1));
export const topFloor = () => hasFloor(2) ? 2 : hasFloor(1) ? 1 : 0;
export function cells(f, id) { const o = []; S.floors[f].own.forEach((v, i) => { if (v === id) o.push([i % W, i / W | 0]); }); return o; }

export function paint(f, t, x0, y0, x1, y1) {
  const F = S.floors[f], id = S.n++;
  if (t === 'stair') for (const k in S.floors[0].rooms) if (S.floors[0].rooms[k].t === 'stair') erase(0, +k);
  F.rooms[id] = { t, floor: f && t === 'hall' ? 'oak' : TYPES[t].floor, wall: TYPES[t].wall };
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) F.own[y * W + x] = id;
  sync(); return id;
}
export function erase(f, id) {
  const F = S.floors[f]; F.own = F.own.map(v => v === id ? 0 : v); delete F.rooms[id];
  S.items = S.items.filter(i => i.room !== id); sync();
}
const sweep = F => { const live = new Set(F.own); for (const k in F.rooms) if (!live.has(+k)) { delete F.rooms[k]; S.items = S.items.filter(i => i.room !== +k); } };
// Drop empty rooms, and keep the landings upstairs in step with the stairs below.
export function sync() {
  S.floors.forEach(sweep); const st = stairs();
  if (st) for (let f = 1; f < NF; f++) {
    const B = S.floors[f]; if (!B.own.some((v, i) => v && B.rooms[v].t !== 'stair')) { if (B.own.some(Boolean)) { B.own.fill(0); sweep(B); } continue; }
    let id = Object.keys(B.rooms).find(k => B.rooms[k].t === 'stair'); if (!id) { id = S.n++; B.rooms[id] = { t: 'stair', floor: 'oak', wall: 'cream' }; }
    B.own = B.own.map(v => v === +id ? 0 : v); for (const [x, y] of st.cells) B.own[y * W + x] = +id; sweep(B);
  }
}
// One straight flight per storey against the side of the stair room, stacked, with a step-off cell at the top.
export function stairs() {
  const F = S.floors[0]; if (!F) return null;
  const id = Object.keys(F.rooms).find(k => F.rooms[k].t === 'stair'); if (!id) return null;
  const c = cells(0, +id); if (c.length < 4) return null;
  const xs = c.map(p => p[0]), ys = c.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const alongZ = y1 - y0 >= x1 - x0, L = (alongZ ? y1 - y0 : x1 - x0) + 1, n = Math.min(4, Math.max(2, L - 1));
  return { id: +id, cells: c, alongZ, n, x0, y0, x1, y1, on: hasFloor(1), up: topFloor(),
    isVoid: (x, y) => alongZ ? x === x0 && y >= y1 - n + 1 && y <= y1 : y === y0 && x >= x0 && x < x0 + n, // climbs towards the back (-z) or towards +x
    isFoot: (x, y) => alongZ ? x === x0 && y === y1 : y === y0 && x === x0,
    height(wx, wz) { const t = alongZ ? (Z(y1 + 1) - wz) / n : (wx - X(x0)) / n; return Math.max(0, Math.min(1, t)) * STOREY; } };
}

const key = (f, o, x, y) => f + o + x + '_' + y;
export function runs(f, all) { // walls between different owners; with all, open rooms count as part of the house
  const R = [], at = all ? own : inn, add = (o, x, y, a, b) => { const p = R[R.length - 1]; if (p && p.o === o && p.a === a && p.b === b && (o === 'h' ? p.y === y && p.x + p.len === x : p.x === x && p.y + p.len === y)) p.len++; else R.push({ o, x, y, a, b, len: 1 }); };
  for (let y = 0; y <= D; y++) for (let x = 0; x < W; x++) { const a = at(f, x, y - 1), b = at(f, x, y); if (a !== b) add('h', x, y, a, b); }
  for (let x = 0; x <= W; x++) for (let y = 0; y < D; y++) { const a = at(f, x - 1, y), b = at(f, x, y); if (a !== b) add('v', x, y, a, b); }
  return R;
}
export const edgesOf = (f, r) => Array.from({ length: r.len }, (_, i) => r.o === 'h' ? [r.x + i, r.y] : [r.x, r.y + i]);
// edges where a walled room meets an open one
export function doorstep(f, id) { const E = []; for (const [x, y] of cells(f, id)) for (const [o, ex, ey, nx, ny, out] of [['h', x, y, x, y - 1, 1], ['h', x, y + 1, x, y + 1, -1], ['v', x, y, x - 1, y, 1], ['v', x + 1, y, x + 1, y, -1]]) { const r = inn(f, nx, ny); if (r) E.push({ o, x: ex, y: ey, r, t: room(f, r).t, out }); } return E; }

const RANK = { hall: 0, stair: 0, lobby: .5, living: 1, cafe: 1.5, shop: 1.6, dining: 2, kitchen: 3, pooja: 3.5, study: 4, master: 4, bed: 4, guest: 4, bath: 6 };
export let K = {}, front = null; // edge kinds, and where the front door is
export function kinds() {
  K = {}; front = null;
  for (let f = 0; f < S.floors.length; f++) {
    if (!hasFloor(f)) continue;
    const R = runs(f), T = id => room(f, id)?.t, set = (r, i, k) => { const e = edgesOf(f, r)[i]; K[key(f, r.o, e[0], e[1])] = k; }, st = stairs();
    for (const r of R) for (let i = 0; i < r.len; i++) set(r, i, 'wall');
    // Living, dining and kitchen flow into each other, and so do hall and stairs.
    const flows = r => (TYPES[T(r.a)].social && TYPES[T(r.b)].social) || (RANK[T(r.a)] === 0 && RANK[T(r.b)] === 0);
    for (const r of R) if (r.a && r.b && flows(r)) for (let i = 0; i < r.len; i++) set(r, i, 'open');
    // One door to every other room, reached from the hall or stairs first.
    const ids = Object.keys(S.floors[f].rooms).map(Number).filter(i => !open(f, i)).sort((a, b) => RANK[T(a)] - RANK[T(b)]), seen = new Set(ids.slice(0, 1));
    while (seen.size < ids.length) {
      let best = null;
      for (const r of R) if (r.a && r.b && seen.has(r.a) !== seen.has(r.b)) {
        const from = T(seen.has(r.a) ? r.a : r.b), to = T(seen.has(r.a) ? r.b : r.a);
        let c = RANK[from] * 10 + RANK[to]; if (to === 'bath' && ['master', 'bed', 'guest'].includes(from)) c = 25; c -= Math.min(r.len, 4) * .1;
        if (!best || c < best.c) best = { c, r };
      }
      if (!best) { seen.add(ids.find(i => !seen.has(i))); continue; }
      const r = best.r;
      if (!flows(r)) {
        const wide = (T(r.a) === 'hall' || T(r.b) === 'hall') && (T(r.a) === 'living' || T(r.b) === 'living') && r.len > 2;
        let m = wide || r.len < 3 ? r.len >> 1 : 0;
        if (st && (T(r.a) === 'stair' || T(r.b) === 'stair')) { // keep doors off the flight itself
          const ok = edgesOf(f, r).map((e, i) => { const c = r.o === 'h' ? (T(r.a) === 'stair' ? [e[0], e[1] - 1] : e) : (T(r.a) === 'stair' ? [e[0] - 1, e[1]] : e); return st.isVoid(c[0], c[1]) ? -1 : i; }).filter(i => i >= 0);
          if (ok.length) m = ok[ok.length >> 1]; else { R.splice(R.indexOf(r), 1); continue; }
        }
        set(r, m, wide ? 'open' : 'door'); if (wide) set(r, m - 1, 'open');
      }
      seen.add(r.a); seen.add(r.b);
    }
    // Windows, by what the room behind them is for.
    const outer = runs(f).filter(r => !r.a || !r.b);
    for (const r of outer) {
      const t = T(r.a || r.b), L = r.len, mid = L >> 1;
      if (t === 'bath' || t === 'pooja') set(r, mid, 'slot');
      else if (['bed', 'study', 'guest'].includes(t)) { const n = Math.min(2, Math.max(1, L - 1)), s = (L - n) >> 1; for (let i = 0; i < n; i++) set(r, s + i, 'win'); }
      else if (t === 'hall' || t === 'stair') { if (L > 1) set(r, mid, 'win'); }
      else if (t === 'kitchen') { const n = Math.max(1, Math.min(3, L - 2)), s = (L - n) >> 1; for (let i = 0; i < n; i++) set(r, s + i, 'win'); }
      else if (L === 1) set(r, 0, 'win');
      else { const n = L < 3 ? L - 1 : L - 2, s = (L - n) >> 1; for (let i = 0; i < n; i++) set(r, s + i, 'glass'); if (r.b && !r.a && f === 0 && r.o === 'h' && t === 'living') set(r, s + (n >> 1), 'slide'); }
    }
    // Courtyards open into the house; balconies get a glass door.
    let sit = null; const put = (e, k) => { K[key(f, e.o, e.x, e.y)] = k; };
    for (const id of Object.keys(S.floors[f].rooms).map(Number)) if (open(f, id)) {
      const t = T(id), E = doorstep(f, id); if (!E.length) continue;
      if (t === 'court') { const by = {}; for (const e of E) { put(e, ['bath', 'pooja'].includes(e.t) ? 'slot' : ['bed', 'master', 'study', 'guest'].includes(e.t) ? 'win' : 'open'); (by[e.r + e.o] ||= []).push(e); } for (const l of Object.values(by)) if (['bed', 'master', 'study', 'guest'].includes(l[0].t)) put(l[l.length >> 1], 'slide'); }
      else { const by = {}; for (const e of E) (by[e.r + e.o + (e.o === 'h' ? e.y : e.x)] ||= []).push(e); const L = Object.values(by).filter(l => l[0].t !== 'bath').sort((p, q) => t === 'veranda' ? RANK[p[0].t] - RANK[q[0].t] || q.length - p.length : q.length - p.length); if (!L.length) continue;
        if (t === 'veranda' && f === 0 && !sit) sit = L[0][L[0].length >> 1]; else { L[0].forEach(e => put(e, 'glass')); put(L[0][L[0].length >> 1], 'slide'); } }
    }
    if (f === 0) { // front door: off the verandah, or the hall's wall nearest the road, or the living room's
      if (sit) { put(sit, 'front'); front = { o: sit.o, x: sit.x, y: sit.y, out: sit.out < 0 ? -1 : 1 }; }
      else {
        const late = t => RANK[t] + (t === 'stair' ? 2 : 0), cand = outer.filter(r => r.o === 'h' && r.a && !r.b).sort((p, q) => (late(T(p.a)) - late(T(q.a))) * 20 + q.y - p.y)[0] || outer[0];
        if (cand) { const i = cand.len >> 1, e = edgesOf(f, cand)[i]; set(cand, i, 'front'); front = { o: cand.o, x: e[0], y: e[1], out: cand.b ? -1 : 1 }; }
      }
    }
    for (const r of runs(f)) for (const e of edgesOf(f, r)) { const k = key(f, r.o, e[0], e[1]); if (S.ov[k]) K[k] = S.ov[k]; }
  }
}
export const kind = (f, o, x, y) => K[key(f, o, x, y)];
export const setKind = (f, o, x, y, k) => { S.ov[key(f, o, x, y)] = k; };
export const PASS = { door: 1, open: 1, slide: 1, front: 1 };
// where the garden path should start: the door, or the edge of the verandah in front of it
export function threshold() { if (!front || front.o !== 'h' || front.out < 0) return null; let y = front.y; while (own(0, front.x, y)) y++; return { x: X(front.x) + .5, z: Z(y), deep: y - front.y }; }

export function centre(f, id) { // a cell of the room nearest its middle, so labels sit inside L shapes
  const c = cells(f, id); if (!c.length) return null; let mx = 0, my = 0; for (const p of c) { mx += p[0]; my += p[1]; } mx /= c.length; my /= c.length;
  const span = i => Math.max(...c.map(p => p[i])) - Math.min(...c.map(p => p[i])) + 1;
  if (c.length === span(0) * span(1)) return { x: X(mx + .5), z: Z(my + .5), n: c.length };
  const b = c.sort((p, q) => Math.hypot(p[0] - mx, p[1] - my) - Math.hypot(q[0] - mx, q[1] - my))[0]; return { x: X(b[0] + .5), z: Z(b[1] + .5), n: c.length };
}
export function bigRect(f, id) { // largest rectangle inside a room, for laying out furniture
  let best = null; const c = cells(f, id);
  for (const [x, y] of c) { let w = 99; for (let h = 1; own(f, x, y + h - 1) === id; h++) { let k = 0; while (k < w && own(f, x + k, y + h - 1) === id) k++; w = k; if (!best || w * h > best.a) best = { x0: x, y0: y, x1: x + w, y1: y + h, a: w * h }; } }
  return best;
}

// f: floors of [type, x0, y0, x1, y1]; g: garden pieces [kind, x, z, turn]; o: grid offset
export const HOMES = [
  { k: 'family', n: 'Brick family home', d: 'Four bedrooms, glazed gable', o: [1, 1], f: [
    [['kitchen', 4, 1, 7, 3], ['hall', 3, 1, 3, 3], ['bath', 0, 1, 2, 3], ['study', 0, 4, 2, 8], ['stair', 3, 4, 4, 8], ['hall', 5, 4, 7, 8], ['dining', 8, 1, 12, 4], ['living', 8, 5, 12, 10]],
    [['bed', 0, 1, 2, 3], ['bed', 0, 4, 2, 8], ['bath', 3, 1, 4, 2], ['hall', 3, 3, 4, 3], ['bed', 5, 1, 7, 3], ['hall', 5, 4, 7, 8], ['bath', 8, 1, 12, 4], ['master', 8, 5, 12, 10]]], style: { brick: 'red', roof: 'slate', pitch: 'pitched', frame: 'black', trees: 'autumn' },
    g: [['hedge', -6.6, 5.9], ['hedge', -4.5, 5.9], ['shrub', -5.9, 4.6], ['shrub', -2.5, 4.55], ['shrub', 1.5, 6.6], ['hedge', 3.1, 14.6], ['hedge', 5.2, 14.6], ['hedge', 7.3, 14.6], ['hedge', 9.4, 14.6], ['shrub', 7.4, 6.7], ['firepit', -8.6, 9.7], ['tree', -10.6, -2.6]] },
  { k: 'court', n: 'Courtyard house', d: 'Open to the sky, tiled roof, deep verandah', f: [
    [['kitchen', 2, 1, 5, 3], ['pooja', 6, 1, 7, 3], ['bath', 8, 1, 9, 3], ['bed', 10, 1, 13, 3], ['dining', 2, 4, 5, 6], ['court', 6, 4, 9, 6], ['master', 10, 4, 13, 6], ['living', 2, 7, 5, 9], ['hall', 6, 7, 9, 9], ['bed', 10, 7, 13, 9], ['veranda', 2, 10, 13, 11]], []],
    style: { brick: 'lime', roof: 'mangalore', pitch: 'pitched', frame: 'oak', trees: 'coast' }, fl: { living: 'oxide', hall: 'oxide', dining: 'oxide', bed: 'oxide', master: 'oxide', court: 'kota', pooja: 'athangudi', veranda: 'oxide' },
    g: [['rangoli', 0, 7.6], ['urli', 1.6, 6.7], ['tree', -10.6, 2], ['shrub', -7.6, 7], ['shrub', 7.6, 7], ['hedge', 5.4, 14.6], ['hedge', 7.5, 14.6], ['hedge', -5.6, 14.6], ['hedge', -7.7, 14.6]] },
  { k: 'city', n: 'City house on a 30 by 40', d: 'Three levels, balconies, roof terrace', f: [
    [['bath', 3, 0, 4, 1], ['stair', 3, 2, 4, 6], ['kitchen', 5, 0, 8, 2], ['bed', 9, 0, 11, 3], ['dining', 5, 3, 8, 6], ['pooja', 9, 4, 11, 6], ['living', 5, 7, 11, 11], ['hall', 3, 7, 4, 8], ['veranda', 3, 9, 4, 11]],
    [['bed', 5, 0, 8, 2], ['bed', 9, 0, 11, 2], ['hall', 5, 3, 6, 6], ['bath', 7, 3, 8, 5], ['bath', 9, 3, 11, 5], ['master', 7, 6, 11, 10], ['study', 3, 7, 6, 9], ['balcony', 7, 11, 11, 11], ['balcony', 3, 10, 6, 11]],
    [['study', 5, 3, 8, 6]]], style: { brick: 'ochre', roof: 'mangalore', pitch: 'terrace', frame: 'bronze', trees: 'green' }, fl: { living: 'marble', dining: 'marble', bed: 'marble', master: 'walnut' },
    g: [['hedge', 5.2, 14.6], ['hedge', 7.3, 14.6], ['shrub', 5.4, 7], ['shrub', 5.6, 3], ['rangoli', -4, 7.2], ['tree', -10.4, -1], ['shrub', -6.6, 5.4]] },
  { k: 'coast', n: 'Laterite river house', d: 'Two bedrooms on the riverbank', site: 'river', f: [
    [['kitchen', 3, 2, 5, 4], ['dining', 6, 2, 7, 4], ['bath', 8, 2, 9, 3], ['hall', 8, 4, 9, 4], ['bed', 10, 2, 12, 4], ['living', 3, 5, 7, 8], ['hall', 8, 5, 8, 8], ['bed', 9, 5, 12, 8], ['veranda', 3, 9, 12, 10]], []],
    style: { brick: 'laterite', roof: 'mangalore', pitch: 'pitched', frame: 'oak', trees: 'coast' }, fl: { living: 'oxide', hall: 'oxide', dining: 'oxide', bed: 'oxide', veranda: 'oxide' },
    g: [['rangoli', .5, 6.6], ['shrub', -5.9, 5.4], ['shrub', 5.9, 5.4], ['lounger', 7.6, 6.6, .4], ['tree', -9.6, 1], ['boulders', -6.4, 8.6]] },
  { k: 'hill', n: 'Hillside duplex', d: 'Glass, balconies and a stone base on a slope', site: 'hill', f: [
    [['kitchen', 3, 2, 5, 4], ['dining', 6, 2, 8, 4], ['bath', 9, 2, 10, 4], ['stair', 11, 2, 12, 6], ['living', 3, 5, 8, 9], ['hall', 9, 5, 10, 9], ['hall', 11, 7, 12, 9], ['veranda', 9, 10, 12, 11]],
    [['bed', 3, 2, 5, 4], ['bath', 6, 2, 7, 4], ['hall', 8, 2, 10, 6], ['master', 3, 5, 7, 9], ['bath', 8, 7, 9, 9], ['bed', 10, 7, 12, 9], ['balcony', 3, 10, 9, 11]]],
    style: { brick: 'lime', roof: 'mangalore', pitch: 'flat', frame: 'bronze', trees: 'green' }, fl: { living: 'oak', dining: 'oak' }, g: [['shrub', -7.6, -1], ['shrub', 6.8, 1.5], ['tree', -10.4, 2], ['pergola', -9.4, -4.4]] },
  { k: 'villa', n: 'Poolside villa', d: 'One level, open plan, flat roof', o: [1, 1], f: [
    [['living', 0, 1, 5, 6], ['dining', 6, 1, 9, 3], ['kitchen', 10, 1, 13, 4], ['hall', 6, 4, 9, 6], ['master', 0, 7, 4, 10], ['bath', 5, 7, 6, 9], ['bed', 10, 7, 13, 10], ['bath', 10, 5, 13, 6]], []],
    style: { brick: 'white', roof: 'clay', pitch: 'flat', frame: 'oak', trees: 'green' },
    g: [['pool', -5.6, 9.5], ['lounger', -7.6, 12.6, Math.PI], ['lounger', -6.4, 12.6, Math.PI], ['firepit', 6.6, 9.9], ['shrub', -.8, 3.8], ['shrub', 2.4, 3.7], ['hedge', 5.6, 14.6], ['hedge', 7.7, 14.6]] },
  { k: 'cottage', n: 'First small home', d: 'Two bedrooms on 60 m²', o: [1, 1], f: [
    [['living', 2, 4, 6, 9], ['kitchen', 2, 2, 5, 3], ['hall', 7, 5, 8, 8], ['bath', 6, 2, 7, 4], ['bed', 9, 5, 11, 8], ['bed', 8, 2, 11, 4]], []], style: { brick: 'buff', roof: 'clay', pitch: 'pitched', frame: 'white', trees: 'green' },
    g: [['hedge', 4.6, 5.3], ['outdine', -5.6, 7.9, .3], ['shrub', 3, 4.8], ['shrub', -5.4, 5.1], ['hedge', 4.4, 14.6], ['hedge', 6.5, 14.6], ['tree', -8.6, -1.9]] },
];
export const homeBy = k => HOMES.find(h => h.k === k);
export function loadPlan(h) {
  S.floors = blanks(); S.ov = {}; S.items = []; S.n = 1; S.site = h.site || 'flat'; if (h.style) Object.assign(S.style, h.style); const [a, b] = h.o || [0, 0];
  h.f.forEach((rs, f) => rs.forEach(r => { const id = paint(f, r[0], r[1] + a, r[2] + b, r[3] + a, r[4] + b), rm = S.floors[f].rooms[id]; if (rm && h.fl?.[r[0]]) rm.floor = h.fl[r[0]]; }));
  for (let f = 1; f < NF; f++) for (const k in S.floors[f].rooms) { const r = S.floors[f].rooms[k]; if (r.t === 'stair' && h.fl?.hall) r.floor = h.fl.hall; }
  sync(); for (const [k, x, z, r] of h.g || []) S.items.push({ id: S.n++, k, f: 0, x, z, r: r || 0, room: 0 });
}
export const loadHome = i => loadPlan(HOMES[i]);
export function clearAll() { S.floors = blanks(); S.ov = {}; S.items = []; S.n = 1; S.site = 'flat'; }
export const snapshot = () => JSON.stringify(S);
export function restore(j) {
  const o = typeof j === 'string' ? JSON.parse(j) : j; if (!o?.floors?.[0]?.own) throw 0;
  if (!o.v) { // designs saved on the first version's 14 by 11 plot, two floors
    if (o.floors[0].own.length !== 154) throw 0;
    o.floors = o.floors.map(F => { const n = new Array(W * D).fill(0); F.own.forEach((v, i) => { n[((i / 14 | 0) + 1) * W + i % 14 + 1] = v; }); return { own: n, rooms: F.rooms }; });
    o.ov = Object.fromEntries(Object.entries(o.ov || {}).map(([k, v]) => { const m = /^(\d)([hv])(\d+)_(\d+)$/.exec(k); return [m[1] + m[2] + (+m[3] + 1) + '_' + (+m[4] + 1), v]; })); for (const i of o.items) i.z += .5; o.v = 2;
  }
  o.site ||= 'flat';
  if (o.floors[0].own.length !== W * D) throw 0; while (o.floors.length < NF) o.floors.push(blank()); Object.assign(S, o);
}
