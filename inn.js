// Guest house: the same builder, but the rooms earn. One day on screen stands for a month of trade.
import * as T from 'three';
import { Crowd, follow } from './people.js';
const START = { f: [[['guest', 1, 5, 4, 8], ['bath', 1, 2, 4, 4], ['kitchen', 5, 2, 9, 3], ['lobby', 5, 4, 9, 9], ['bath', 10, 2, 13, 4], ['guest', 10, 5, 13, 8], ['veranda', 5, 10, 9, 11]], []], style: { brick: 'rose', roof: 'mangalore', pitch: 'pitched', frame: 'green', trees: 'coast' }, fl: { lobby: 'athangudi', veranda: 'oxide' }, g: [['shrub', -5.6, 4.6], ['shrub', 4.6, 4.6], ['hedge', 5.2, 14.6], ['hedge', 7.3, 14.6], ['rangoli', -.5, 7.6]] };
const GOALS = [
  ['Host your first 3 guests', d => d.hosted >= 3, 4], ['Build a third guest room', (d, q) => q.rooms.length >= 3, 6], ['Reach 4 stars', d => d.rating >= 4 && d.reviews >= 4, 8], ['Open a café and serve 12 people', d => d.served >= 12, 10], ['Five guest rooms, three bathrooms', (d, q) => q.rooms.length >= 5 && q.baths >= 3, 12], ['Earn ₹8 L profit in one month', d => d.best >= 8, 15], ['Add a shop, a courtyard or a pool', (d, q) => q.shop || q.court || q.pool, 12], ['Eight guest rooms at 4.6 stars', (d, q) => q.rooms.length >= 8 && d.rating >= 4.6, 40]];
const WORDS = { bed: ['No proper bed in the room.', 'We slept on the floor, more or less.'], small: ['Lovely people, tiny room.', 'Could not open my suitcase flat.'], bare: ['Clean but very bare.', 'The room needs more than a bed.'], bath: ['Queued for the bathroom every morning.', 'Not enough bathrooms.'], wait: ['Waited too long at the desk.', 'Nobody at reception when we arrived.'], price: ['Too expensive for what it is.', 'Nice, but not at this price.'], good: ['Slept like a child. Coming back.', 'Warm light, good beds, kind staff.', 'Better than the photos.', 'My mother did not want to leave.'], cafe: ['The filter coffee alone is worth it.', 'Breakfast by the window was perfect.'], ok: ['Good stay, fair price.', 'Simple and pleasant.'] };
export default function (A) {
  const { P, S, V, KIT, $, el, chip, row, rs } = A, { X, Z, FB, W, D, own, inn, kind, PASS, room } = P;
  let d, crowd, open = false, speed = 1, seen = null, booked = new Map(), desk = [], wait = 0, report = null, lastC, nav, sign;
  const save = () => A.put('fb_inn', JSON.stringify({ ...d, plan: P.snapshot() }));
  // ---- walking routes over the plan, storeys joined by the stairs
  const id = (f, x, y) => (f * D + y) * W + x;
  function grid() {
    const st = P.stairs(), busy = new Set(); for (const i of S.items) { const k = KIT[i.k]; if (k.flat || k.hang || k.out) continue; const [w, h] = foot(i); for (let x = Math.floor(i.x - w / 2 - X(0) + .3); x <= Math.floor(i.x + w / 2 - X(0) - .3); x++) for (let y = Math.floor(i.z - h / 2 - Z(0) + .3); y <= Math.floor(i.z + h / 2 - Z(0) - .3); y++) busy.add(id(i.f, x, y)); }
    return { st, busy };
  }
  const foot = i => { const [w, h] = KIT[i.k].s, c = Math.abs(Math.cos(i.r)), s = Math.abs(Math.sin(i.r)); return [w * c + h * s, w * s + h * c]; };
  const free = (f, x, y) => own(f, x, y) && !(nav.st?.on && nav.st.isVoid(x, y));
  function route(a, b) { // cells [f,x,y] to [f,x,y]
    const dist = new Map([[id(...a), 0]]), from = new Map(), open_ = [[0, a]], goal = id(...b); let guard = 0;
    while (open_.length && guard++ < 4000) {
      let m = 0; for (let i = 1; i < open_.length; i++) if (open_[i][0] < open_[m][0]) m = i; const [c, [f, x, y]] = open_.splice(m, 1)[0], here = id(f, x, y); if (here === goal) break; if (c > dist.get(here)) continue;
      const go = (n, k, via) => { const t = id(...n), e = c + k + (nav.busy.has(t) && t !== goal ? 7 : 0); if (e < (dist.get(t) ?? 1e9)) { dist.set(t, e); from.set(t, [[f, x, y], via]); open_.push([e, n]); } };
      for (const [dx, dy, o, ex, ey] of [[1, 0, 'v', x + 1, y], [-1, 0, 'v', x, y], [0, 1, 'h', x, y + 1], [0, -1, 'h', x, y]]) { const nx = x + dx, ny = y + dy; if (!free(f, nx, ny)) continue; const p = inn(f, x, y), q = inn(f, nx, ny); if (p !== q && !PASS[kind(f, o, ex, ey)]) continue; go([f, nx, ny], 1); }
      const st = nav.st; if (st?.on) { const side = st.alongZ ? [st.x0 + 1, st.y1] : [st.x0, st.y0 + 1], head = st.alongZ ? [st.x0, st.y1 - st.n] : [st.x0 + st.n, st.y0]; if (x === side[0] && y === side[1] && f < st.up) go([f + 1, ...head], st.n + 2, 'up'); if (x === head[0] && y === head[1] && f > 0) go([f - 1, ...side], st.n + 2, 'down'); }
    }
    if (!dist.has(goal)) return null; const L = []; let n = b; while (id(...n) !== id(...a)) { const [p, via] = from.get(id(...n)); L.unshift([n, via, p]); n = p; }
    const pts = [], st = nav.st, pt = (f, x, y, j = 0) => ({ x: X(x + .5) + j, y: FB(f), z: Z(y + .5) + j }); const j = (Math.random() - .5) * .34;
    for (const [[f, x, y], via, [pf]] of L) { if (via) { const lowF = Math.min(f, pf), foot_ = st.alongZ ? { x: X(st.x0 + .5), y: FB(lowF), z: Z(st.y1 + 1) - .1 } : { x: X(st.x0) + .1, y: FB(lowF), z: Z(st.y0 + .5) }, head = st.alongZ ? { x: X(st.x0 + .5), y: FB(lowF + 1), z: Z(st.y1 + 1 - st.n) } : { x: X(st.x0 + st.n), y: FB(lowF + 1), z: Z(st.y0 + .5) }; pts.push(...(via === 'up' ? [foot_, head] : [head, foot_])); } pts.push(pt(f, x, y, j)); }
    return pts;
  }
  const door = () => { const f = P.front; return f ? [0, f.o === 'h' ? f.x : f.out > 0 ? f.x - 1 : f.x, f.o === 'h' ? (f.out > 0 ? f.y - 1 : f.y) : f.y] : null; };
  const near = i => { const fx = i.x + Math.sin(i.r) * (KIT[i.k].s[1] / 2 + .45), fz = i.z + Math.cos(i.r) * (KIT[i.k].s[1] / 2 + .45), c = [i.f, Math.floor(fx - X(0)), Math.floor(fz - Z(0))]; if (free(...c)) return c; let b = null; for (const [x, y] of P.cells(i.f, i.room)) { const e = Math.hypot(X(x + .5) - i.x, Z(y + .5) - i.z); if (free(i.f, x, y) && !nav.busy.has(id(i.f, x, y)) && (!b || e < b[1])) b = [[i.f, x, y], e]; } return b?.[0] || c; };
  // ---- what the building offers
  function quality() {
    const R = A.rooms(), of = t => R.filter(r => r.t === t), it = r => S.items.filter(i => i.room === r.id), baths = of('bath').length, q = { baths, shop: of('shop').length && S.items.some(i => i.k === 'goods'), cafe: of('cafe').length && S.items.some(i => i.k === 'counter'), seats: S.items.filter(i => i.k === 'cafeT').length * 2, court: of('court').length, pool: S.items.some(i => i.k === 'pool'), lobby: of('lobby').length, desk: S.items.find(i => i.k === 'recep') };
    q.rooms = of('guest').map(r => { const L = it(r), bed = L.find(i => ['bedK', 'bedS'].includes(i.k)), kinds = new Set(L.map(i => i.k)).size, view = P.runs(r.f).some(e => (e.a === r.id || e.b === r.id) && (!e.a || !e.b) && P.edgesOf(r.f, e).some(c => ['win', 'glass', 'slide'].includes(kind(r.f, e.o, ...c)))); let s = 0; const why = []; if (bed) s += .32; else why.push('bed'); if (r.a >= 16) s += .16; else if (r.a >= 12) s += .1; else why.push('small'); s += Math.min(kinds, 5) * .04; if (kinds < 3) why.push('bare'); if (view) s += .08; if (bed?.k === 'bedK') s += .06; const br = P.runs(r.f).some(e => { const o = e.a === r.id ? e.b : e.b === r.id ? e.a : 0; return o && room(r.f, o)?.t === 'bath'; }); if (br) s += .12; else if (baths * 2 < of('guest').length) why.push('bath'); return { ...r, bed, s, why }; });
    q.extra = (q.cafe ? .05 : 0) + (q.court ? .04 : 0) + (q.pool ? .06 : 0) + Math.min(S.items.filter(i => KIT[i.k].out).length, 10) * .003; return q;
  }
  const trim = () => d.price; // 1 modest, 2 fair, 3 premium
  const rate = r => (.5 + r.s * .7) * [0, .75, 1, 1.4][trim()];
  function guest(type) {
    const g = door(); if (!g) return; const x = X(g[1] + .5), a = crowd.add({ x: x + (Math.random() - .5) * 1.2 + (Math.random() < .5 ? -7 : 7), y: .05, z: 15.8, type, st: 'in', wait: 0 }); if (!a) return; const th = P.threshold(); a.path = [{ x: x + (Math.random() - .5) * .8, y: .05, z: 14.6 }, { x, y: .05, z: (th?.z ?? Z(D)) + 1 }, { x, y: FB(0), z: Z(g[2] + 1) + .1 }, { x, y: FB(0), z: Z(g[2] + .5) }]; a.cell = g; return a;
  }
  const send = (a, c, st) => { const r = route(a.cell, c); if (!r) return false; a.path = r; a.cell = c; a.st = st; return true; };
  const leave = a => { const g = door(); a.sit = 0; if (a.room) { booked.delete(a.room.id); a.room = null; } if (a.seat) { a.seat.n--; a.seat = null; } const r = g && route(a.cell, g), x = g ? X(g[1] + .5) : 0; a.path = [...(r || []), { x, y: FB(0), z: Z(g ? g[2] + 1 : D) + .3 }, { x, y: .05, z: 13 }, { x: x + (Math.random() < .5 ? -14 : 14), y: .05, z: 15.8 }]; a.st = 'out'; };
  function review(a, r) {
    let s = 1.7 + r.s * 3 + seen.extra * 4 - a.wait * .05 - [0, -.25, 0, .55][trim()] * (r.s < .75 ? 1 : .35) + (a.ate ? .25 : 0) + (Math.random() - .5) * .5; s = Math.max(1, Math.min(5, s)); d.rating = d.reviews ? d.rating + (s - d.rating) / Math.min(12, d.reviews + 1) : s; d.reviews++;
    const k = s >= 4.2 ? (a.ate ? 'cafe' : 'good') : a.wait > 14 ? 'wait' : r.why[0] || (trim() === 3 && s < 3.6 ? 'price' : 'ok'), L = WORDS[k]; d.last = { s: Math.round(s), t: L[Math.floor(Math.random() * L.length)] };
  }
  const pay = (n, k) => { d.cash += n; d.month[k] = (d.month[k] || 0) + n; };
  function think(a, dt) {
    const there = follow(a, dt * speed, 1.5); if (!there) return;
    if (a.st === 'in') { if (a.type === 'stay') { if (!seen.desk) { d.month.lost++; leave(a); return; } if (!desk.includes(a)) desk.push(a); const n = desk.indexOf(a), c = near(seen.desk); if (n === 0) { if (send(a, c, 'desk')) a.t = 2.2; else leave(a); } else { a.wait += dt * speed; a.go = 0; if (a.wait > 26) { desk.splice(n, 1); d.month.lost++; leave(a); } } }
      else if (a.type === 'cafe') { const t = seats().find(s => s.n < 2); if (!t) { leave(a); return; } t.n++; a.seat = t; const c = [t.i.f, Math.floor(t.i.x - X(0)), Math.floor(t.i.z - Z(0))]; if (!send(a, c, 'eat')) leave(a); else a.t = 9; }
      else { const g = S.items.filter(i => i.k === 'goods' || i.k === 'rack'); if (!g.length || !send(a, near(g[Math.floor(Math.random() * g.length)]), 'shop')) leave(a); else a.t = 4; } }
    else if (a.st === 'desk') { a.yaw = seen.desk.r + Math.PI; a.t -= dt * speed; if (a.t > 0) return; desk.shift(); const r = seen.rooms.filter(r => r.bed && !booked.has(r.id)).sort((p, q) => q.s - p.s)[0]; if (!r) { d.month.lost++; leave(a); return; } booked.set(r.id, a); a.room = r; if (!send(a, near(r.bed), 'stay')) { leave(a); return; } a.t = 14 + Math.random() * 8; A.clink(); }
    else if (a.st === 'stay') { if (seen.cafe && !a.ate && a.t < 9) { const t = seats().find(s => s.n < 2); if (t) { t.n++; a.seat = t; a.ate = 1; a.back = a.t; const c = [t.i.f, Math.floor(t.i.x - X(0)), Math.floor(t.i.z - Z(0))]; if (send(a, c, 'eat')) { a.t = 7; return; } t.n--; a.seat = null; } } a.t -= dt * speed; if (a.t <= 0) { pay(rate(a.room), 'rooms'); d.hosted++; review(a, a.room); leave(a); A.stale(); A.panel(); } }
    else if (a.st === 'eat') { const t = a.seat; if (!t) { leave(a); return; } const s = t.who?.[0] === a || !t.who?.[0] ? 0 : 1; (t.who ||= [])[s] = a; const g = s ? -1 : 1, r = t.i.r; a.x = t.i.x + Math.sin(r) * .52 * g; a.z = t.i.z + Math.cos(r) * .52 * g; a.y = FB(t.i.f); a.yaw = r + (g > 0 ? Math.PI : 0); a.sit = 1; a.t -= dt * speed; if (a.t <= 0) { a.sit = 0; t.who[s] = null; t.n--; a.seat = null; pay(.16, 'cafe'); d.served++; if (a.room) { if (!send(a, near(a.room.bed), 'stay')) leave(a); a.t = 3; } else leave(a); } }
    else if (a.st === 'shop') { a.t -= dt * speed; if (a.t <= 0) { pay(.22, 'shop'); leave(a); } }
    else crowd.drop(a);
  }
  let table = null; const seats = () => { const L = S.items.filter(i => i.k === 'cafeT'); if (!table || table.length !== L.length) table = L.map(i => ({ i, n: 0 })); return table; };
  function start_() { if (open) return; P.kinds(); nav = grid(); seen = quality(); table = null; booked.clear(); desk = []; if (!seen.desk) { A.toast('Add a reception desk first, in Furnish under Guest house.'); return; } if (!seen.rooms.some(r => r.bed)) { A.toast('You need a guest room with a bed.'); return; } if (!route(door(), near(seen.desk))) { A.toast('Guests cannot reach the desk. Check the doors.'); return; } open = true; d.month = { rooms: 0, cafe: 0, shop: 0, lost: 0 }; A.setLevel(0); if (V.light.t < 7.5 || V.light.t > 17) V.setTime(7.6, true); A.panel(); }
  function close() {
    open = false; const run = .35 + seen.rooms.length * .16 + (seen.cafe ? .5 : 0) + (seen.shop ? .3 : 0), m = d.month, take = m.rooms + m.cafe + m.shop, net = take - run; d.cash -= run; d.best = Math.max(d.best, net); d.n++; report = { ...m, run, net }; crowd.clear(); booked.clear(); goal(); save(); A.chord(); A.panel();
  }
  function goal() { const q = quality(); while (GOALS[d.goal] && GOALS[d.goal][1](d, q)) { const g = GOALS[d.goal]; d.cash += g[2]; d.goal++; A.toast(`Done: ${g[0].toLowerCase()}. ${rs(g[2])} from your backers.`); A.chord(); } }
  const stars = n => { const s = el('<span class="stars"></span>'); s.setAttribute('aria-label', n.toFixed(1) + ' stars'); s.style.setProperty('--n', n / 5 * 100 + '%'); return s; };
  const G = {
    name: 'Guest house', undo: 1, slot: 'fb_inn', cats: ['Guest house', 'Living', 'Dining', 'Kitchen', 'Bedroom', 'Bathroom', 'Indian', 'Garden'], nav: [['open', 'Open'], ['rooms', 'Rooms'], ['style', 'Style'], ['furnish', 'Furnish'], ['view', 'Look in']],
    types: k => !['living', 'master', 'bed', 'study', 'pooja'].includes(k), levels: t => t !== 'style',
    badge: () => d.reviews ? d.rating.toFixed(1) + ' ★' : '', line: () => rs(d.cash) + ' to spend',
    async start() {
      let j = null; try { j = JSON.parse(A.get('fb_inn')); } catch { } d = { cash: 14, n: 1, rating: 0, reviews: 0, hosted: 0, served: 0, best: 0, goal: 0, price: 2, last: null, ...(j || {}) }; delete d.plan; d.month = { rooms: 0, cafe: 0, shop: 0, lost: 0 };
      if (j?.plan) { P.restore(j.plan); A.fresh(false); } else { P.loadPlan(START); A.fresh(); } lastC = A.cost(); crowd = new Crowd(26, A.scene); V.light.step = .3; V.setTime(9, true); A.level = P.OUT; A.home(1); if (!j) A.toast('Two rooms, one desk, a little cash. Open the doors when you are ready.');
    },
    stop() { open = false; crowd.dispose(); V.light.step = .12; V.setTime(16, true); save(); },
    save: () => save(),
    money(c) { if (lastC !== undefined && Math.abs(c - lastC) > .001) { d.cash -= c - lastC; lastC = c; if (d.cash < 0) { A.toast(`That needs ${rs(-d.cash)} more. Host a few guests first.`); queueMicrotask(() => $('undo').click()); } else goal(); } lastC = c; if (open) { P.kinds(); nav = grid(); seen = quality(); table = null; } },
    tab(t, was) { if (t === 'open') { report = null; if (was !== 'open') { A.level = P.OUT; A.home(); } return true; } },
    labels(tab, level) { if (tab !== 'open') return null; G.ownLabels = 1; if (level === P.OUT) return []; const q = seen || quality(); return q.rooms.filter(r => r.f === level).map(r => { const c = P.centre(r.f, r.id); return [[rs(rate(r)), booked.has(r.id) ? 'Booked' : r.bed ? 'Free' : 'No bed'], c.x, FB(r.f) + 1.2, c.z, () => { A.enter(r.f, r.id); }, 'flat']; }); },
    panel(tab, p) {
      G.ownLabels = tab === 'open'; if (tab !== 'open') return false;
      const g = GOALS[d.goal], top = el('<div class="sum"></div>'); const cell = (k, v) => { const c = el('<div><b></b><span></span></div>'); if (v instanceof Node) c.firstChild.append(v); else c.firstChild.textContent = v; c.lastChild.textContent = k; top.append(c); }; cell(open ? 'Month ' + d.n : 'Next: month ' + d.n, open ? clock() : 'Closed'); cell('Rating', d.reviews ? d.rating.toFixed(1) + ' / 5' : 'New'); cell('In house', open ? booked.size + ' of ' + seen.rooms.length : quality().rooms.length + ' rooms'); p.append(top);
      if (report && !open) { const r = el('<p class="note"></p>'); r.textContent = `Month closed: rooms ${rs(report.rooms)}, café ${rs(report.cafe)}, shop ${rs(report.shop)}, wages and power ${rs(report.run)}. ${report.net >= 0 ? 'Profit' : 'Loss'} ${rs(Math.abs(report.net))}.${report.lost ? ` ${report.lost} left without a room.` : ''}`; p.append(r); } else if (d.last) { const r = el('<p class="note"></p>'); r.textContent = `“${d.last.t}” ${d.last.s}/5`; p.append(r); }
      if (g) { const r = el('<p class="note goal"></p>'); r.textContent = `Goal: ${g[0]}. Reward ${rs(g[2])}.`; p.append(r); }
      if (open) p.append(row('', ...[1, 2, 4].map(s => chip(s + '× speed', speed === s, () => { speed = s; A.panel(); })), chip('Close early', 0, close))); else { p.append(row('Room price', ...[[1, 'Modest'], [2, 'Fair'], [3, 'Premium']].map(([v, n]) => chip(n, d.price === v, () => { d.price = v; save(); A.panel(); })))); const b = el('<button class="big act">Open the doors</button>'); b.onclick = start_; p.append(b); }
      return true;
    },
    tick(dt) {
      if (!open || document.body.classList.contains('shot')) return false; V.setTime(V.light.t + dt * speed * .3); if (Math.floor(V.light.t * 4) !== G.q) { G.q = Math.floor(V.light.t * 4); if (A.tab === 'open') { const b = document.querySelector('.sum b'); if (b) b.textContent = clock(); const c = document.querySelectorAll('.sum b')[2]; if (c) c.textContent = booked.size + ' of ' + seen.rooms.length; A.labels(); A.bar(); } }
      wait -= dt * speed; if (wait <= 0 && V.light.t < 18.5) { const pull = d.reviews ? d.rating / 5 : .7, full = [0, 1.25, 1, .72][d.price], r = Math.random(), kinds = [['stay', 1], ['cafe', seen.cafe ? 1.1 : 0], ['shop', seen.shop ? .7 : 0]], s = kinds.reduce((a, k) => a + k[1], 0); let u = r * s, t = 'stay'; for (const [k, w] of kinds) { if (u < w) { t = k; break; } u -= w; } guest(t); wait = 5.2 / (pull * full * (.6 + Math.min(seen.rooms.length + (seen.cafe ? 3 : 0) + (seen.shop ? 2 : 0), 12) * .22)); }
      for (const a of [...crowd.list]) think(a, dt); crowd.list.forEach(a => { a.hide = A.level !== P.OUT && a.y > FB(A.level) + 2.4; }); crowd.draw(); if (V.light.t >= 21.2) { for (const a of crowd.list) if (a.room) { pay(rate(a.room), 'rooms'); d.hosted++; review(a, a.room); } close(); } return true;
    },
    sheet(b) { const m = el('<div class="help"></div>'); m.innerHTML = '<p>Every day on screen stands for a month. Guests check in, sleep, eat and leave a review. Bigger, better furnished rooms with their own bathroom earn more.</p>'; const u = el('<ul class="need"></ul>'); GOALS.forEach((g, i) => { const l = el('<li></li>'); l.textContent = g[0]; l.className = i < d.goal ? 'ok' : ''; u.append(l); }); const r = el('<button class="chip">Start a new guest house</button>'); r.onclick = () => { try { localStorage.removeItem('fb_inn'); } catch { } d = null; P.clearAll(); $('sheet').close(); const g = A.game; g.stop = () => { crowd.dispose(); }; g.save = () => { }; A.play('inn'); }; b.append(m, u, r); },
  };
  const clock = () => { const t = V.light.t, h = Math.floor(t), m = Math.floor((t - h) * 4) * 15; return `${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  G._ = { get d() { return d; }, get crowd() { return crowd; }, start_, close, get open() { return open; }, quality, set speed(v) { speed = v; } };
  return G;
}
