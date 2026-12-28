// House rescue: a ruin, a hose, new glass and some furniture. What has been cleaned lives in a coarse 3D map.
import * as T from 'three';
import { VOX } from './build.js';
const JOBS = [
  { h: 'cottage', n: 'The empty cottage', d: 'Shut for eleven years. The roof leaks and the garden has moved in.', pay: 18, seed: 3 },
  { h: 'court', n: 'Grandmother’s courtyard house', d: 'The family wants to be home by the festival.', pay: 32, seed: 8 },
  { h: 'family', n: 'The brick house on the hill', d: 'Two floors, twenty windows, one very patient owner.', pay: 48, seed: 14 },
  { h: 'city', n: 'The unfinished city house', d: 'Three levels left half done when the money ran out.', pay: 60, seed: 21 }];
const [NX, NY, NZ] = VOX.n;
export default function (A) {
  const { P, S, V, U, KIT, house, el, chip, row, rs } = A, { X, Z, FB, W, D, own, inn } = P;
  let d, job, data, dirt = U.uDirt.value, junk = new T.Group(), boards = new T.Group(), pts = [], prog = { all: 0, by: {} }, spray = null, moving = null, anim = [], sweepT = -1, before = false, keepData;
  const rnd = s => { const v = Math.sin(s * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
  const vx = (x, y, z) => { const i = Math.floor((x - VOX.min[0]) / VOX.size[0] * NX), j = Math.floor((y - VOX.min[1]) / VOX.size[1] * NY), k = Math.floor((z - VOX.min[2]) / VOX.size[2] * NZ); return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? -1 : ((k * NY + j) * NX + i) * 2; };
  const each = (x, y, z, r, fn) => { const s = VOX.size.map((v, i) => v / VOX.n[i]), lo = [x, y, z].map((v, i) => Math.max(0, Math.floor((v - r - VOX.min[i]) / s[i]))), hi = [x, y, z].map((v, i) => Math.min(VOX.n[i] - 1, Math.floor((v + r - VOX.min[i]) / s[i]))); for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) fn(((k * NY + j) * NX + i) * 2, VOX.min[0] + (i + .5) * s[0] - x, VOX.min[1] + (j + .5) * s[1] - y, VOX.min[2] + (k + .5) * s[2] - z); };
  const bits = c => { const n = data.length / 2, o = new Uint8Array(Math.ceil(n / 8)); for (let i = 0; i < n; i++) if (data[i * 2 + c] > 127) o[i >> 3] |= 1 << (i & 7); let s = ''; for (const b of o) s += String.fromCharCode(b); return btoa(s); };
  const unbits = (s, c) => { const o = atob(s); for (let i = 0; i < data.length / 2; i++) data[i * 2 + c] = o.charCodeAt(i >> 3) >> (i & 7) & 1 ? 255 : 0; };
  const save = () => { if (!d) return; A.put('fb_rescue', JSON.stringify({ ...d, plan: job ? P.snapshot() : null, r: job ? bits(0) : null })); };
  // ---- sample points over every surface that gets dirty
  function survey() {
    const seen = new Set(); pts = []; const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), q = new T.Vector3();
    house.g.forEach((g, f) => { for (const m of g.children) { if (!['brick', 'plaster', 'tile', 'oak', 'herring', 'walnut', 'marble', 'oxide', 'kota', 'athangudi', 'polished', 'deck'].includes(m.name)) continue; const p = m.geometry.attributes.position, ix = m.geometry.index.array; for (let t = 0; t < ix.length; t += 3) { a.fromBufferAttribute(p, ix[t]); b.fromBufferAttribute(p, ix[t + 1]); c.fromBufferAttribute(p, ix[t + 2]); const n = Math.min(14, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .9))); for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const u = (i + .33) / n, v = (j + .33) / n; q.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v); const o = vx(q.x, q.y, q.z); if (o < 0 || seen.has(o)) continue; const x = Math.floor(q.x - X(0)), y = Math.floor(q.z - Z(0)), lv = m.name === 'tile' || f === 3 || (m.name === 'brick') || !inn(Math.min(f, 2), x, y) ? 'Outside' : f; seen.add(o); pts.push([o, lv]); } } } });
  }
  function measure() { const by = {}; let n = 0; for (const [o, l] of pts) { const e = by[l] ||= [0, 0]; e[1]++; if (data[o] > 120) { e[0]++; n++; } } prog = { all: pts.length ? n / pts.length : 1, by }; }
  // ---- rubbish
  const hitBox = new T.BoxGeometry(1, 1, 1), hitMat = new T.MeshBasicMaterial({ visible: false }); // generous targets for fingers
  const MATS = {}; const mat = (n, p) => MATS[n] ||= new T.MeshStandardMaterial({ roughness: .95, envMapIntensity: .2, ...p });
  function heap(k, s) {
    const g = new T.Group(), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); }, R = i => rnd(s * 7.3 + i);
    if (k === 'rubble') { const m = mat('br', { color: '#8a5140' }), m2 = mat('br2', { color: '#a39a8c' }); add(new T.SphereGeometry(.55, 12, 6, 0, 6.3, 0, 1.3).scale(1, .42, .85), mat('dust', { color: '#7d7466' }), 0, -.03, 0); for (let i = 0; i < 26; i++) { const a = R(i) * 6.3, r = Math.sqrt(R(i + 40)) * .62; add(new T.BoxGeometry(.21, .07, .1), i % 4 ? m : m2, Math.cos(a) * r, .22 * (1 - r) + .05, Math.sin(a) * r, R(i + 80) * 3, R(i + 90) * 3, R(i + 70) * 3); } }
    if (k === 'planks') for (let i = 0; i < 9; i++) add(new T.BoxGeometry(1.1 + R(i) * .5, .03, .12), mat('pl' + i % 3, { color: ['#7a6650', '#8b7760', '#66543f'][i % 3] }), (R(i + 3) - .5) * .3, .03 + i * .028, (R(i + 5) - .5) * .5, (R(i + 8) - .5) * .25, R(i + 9) * 3, 0);
    if (k === 'crate') { const m = mat('cr', { color: '#7f6a4e' }); add(new T.BoxGeometry(.6, .5, .5), mat('crd', { color: '#3a3027' }), 0, .26, 0); for (const y of [.06, .26, .46]) for (const z of [-.26, .26]) add(new T.BoxGeometry(.66, .1, .02), m, 0, y, z); for (const y of [.06, .26, .46]) for (const x of [-.31, .31]) add(new T.BoxGeometry(.02, .1, .54), m, x, y, 0); add(new T.BoxGeometry(.7, .02, .5), m, .1, .54, .06, 0, .3, .12); }
    if (k === 'sacks') for (let i = 0; i < 4; i++) add(new T.SphereGeometry(.24, 14, 10).scale(1, .55, .72), mat('sk' + i % 2, { color: i % 2 ? '#a08f6d' : '#8d8068' }), (i % 2) * .3 - .15, .13 + (i > 1 ? .2 : 0), (i % 3) * .12 - .1, 0, R(i) * 3, 0);
    if (k === 'sheet') { const geo = new T.PlaneGeometry(1.5, 1.1, 18, 14).rotateX(-Math.PI / 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x) / .75, Math.abs(z) / .55); p.setY(i, (e < .72 ? .62 : .62 * Math.max(0, 1 - (e - .72) / .28)) + .03 * Math.sin(x * 14 + s) * Math.cos(z * 11)); } geo.computeVertexNormals(); add(geo, mat('sh', { color: '#c9c2b2', side: T.DoubleSide }), 0, .02, 0); }
    if (k === 'weeds') { const o = V.leafItem({ leaf: 'bush', hgt: .75 + R(1) * .55, s: [1, 1] }); o.children[1].material.color.set(['#7d8245', '#8f8748', '#6c7a3a'][s % 3]); g.add(o); }
    return g;
  }
  function scatter() {
    junk.clear(); let n = 0; const put = (k, f, x, z, out) => { const i = n++; if (d.gone.includes(i)) return; const g = heap(k, i + job.seed); g.position.set(x, out ? 0 : FB(f), z); g.rotation.y = rnd(i + 5) * 6; const hit = new T.Mesh(hitBox, hitMat); hit.scale.set(1.3, 1, 1.3); hit.position.y = .45; g.add(hit); g.userData = { i, f, out }; junk.add(g); };
    const b = A.bounds(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + rnd(i + job.seed) * .3, rx = b.w / 2 + 1 + rnd(i) * 1.9, rz = b.d / 2 + 1 + rnd(i + 3) * 1.9; put(['weeds', 'weeds', 'rubble', 'weeds', 'planks', 'weeds', 'sacks'][i % 7], 0, b.x + Math.cos(a) * rx, b.z + Math.sin(a) * rz, true); }
    for (const r of A.rooms()) { const c = P.cells(r.f, r.id), st = P.stairs(); for (let i = 0; i < Math.min(3, 1 + (r.a / 9 | 0)); i++) { const q = c[Math.floor(rnd(r.id * 3 + i * 7 + job.seed) * c.length)]; if (r.t === 'stair' || (st?.on && st.isVoid(...q))) continue; put(['sheet', 'rubble', 'crate', 'planks', 'sacks'][(r.id + i * 2) % 5], r.f, X(q[0] + .5), Z(q[1] + .5)); } }
    d.junk = n;
  }
  // ---- boarded windows
  function board() {
    boards.clear(); house.windows.forEach((w, i) => { if (d.glass.includes(i)) return; const g = new T.Group(), n = Math.max(2, Math.round(w.h / .42)); for (let j = 0; j < n; j++) { const m = new T.Mesh(new T.BoxGeometry(w.w + .3, .2, .035), mat('bd' + j % 3, { color: ['#8d7458', '#7b6349', '#9a8264'][j % 3] })); m.position.set((rnd(i * 5 + j) - .5) * .12, -w.h / 2 + (j + .5) * w.h / n, .02 * (j % 2)); m.rotation.z = (rnd(i * 3 + j + 9) - .5) * .2; m.castShadow = true; g.add(m); } const o = .17 * w.out; g.position.set(w.x + (w.o === 'v' ? o : 0), w.y, w.z + (w.o === 'h' ? o : 0)); if (w.o === 'v') g.rotation.y = Math.PI / 2; const hit = new T.Mesh(hitBox, hitMat); hit.scale.set(w.w + .3, w.h + .2, .1); g.add(hit); g.userData = { i, f: w.f }; boards.add(g); });
  }
  function glaze(w) { each(w.x, w.y, w.z, Math.max(w.w, w.h) / 2 + .5, (o, dx, dy, dz) => { const u = w.o === 'h' ? dx : dz, v = w.o === 'h' ? dz : dx; if (Math.abs(u) < w.w / 2 + .4 && Math.abs(dy) < w.h / 2 + .4 && Math.abs(v) < .55) data[o + 1] = 255; }); }
  const vis = () => { junk.children.forEach(g => g.visible = g.userData.out ? true : A.level === P.OUT ? false : g.userData.f === A.level); boards.children.forEach(g => g.visible = A.level === P.OUT || g.userData.f === A.level); };
  // ---- tools
  function wash(e) {
    const g = house.g.filter(g => g.visible).flatMap(g => g.children.filter(m => m.name !== 'glass' && m.name !== 'ceil')), cut = U.uCut.value, H = A.cast(e).intersectObjects(g, false);
    const h = H.find(h => { const c = h.object.geometry.attributes.aC, k = Math.round(c.getX(h.face.a)); return k >= 18 || h.point.y <= FB(k / 6 | 0) + cut[k] + .02; }); if (!h) return; const p = h.point, n = h.face.normal, r = 1.15; let hit = 0;
    each(p.x, p.y, p.z, r, (o, x, y, z) => { if (x * n.x + y * n.y + z * n.z < -.24) return; const q = 1 - Math.hypot(x, y, z) / r; if (q <= 0) return; const v = Math.min(255, data[o] + q * 420); if (v > data[o]) { if (data[o] <= 120 && v > 120) hit++; data[o] = v; } }); dirt.needsUpdate = true; for (let i = 0; i < 3; i++) A.puff(p.x + n.x * .15, p.y + n.y * .15, p.z + n.z * .15); hiss(hit); spray = performance.now(); A.stale();
  }
  let hT = 0; const hiss = n => { const t = performance.now(); if (t - hT > 70) { hT = t; A.hitS(3200 + Math.random() * 900, .7, .07, .13); } if (n > 6 && Math.random() < .2) A.hitS(900, 3, .05, .1); };
  function clear(e) { const H = A.cast(e).intersectObjects(junk.children.filter(g => g.visible), true); if (!H.length) return false; let g = H[0].object; while (g.parent !== junk) g = g.parent; if (g.userData.off) return true; g.userData.off = 1; d.gone.push(g.userData.i); A.puff(g.position.x, g.position.y + .3, g.position.z, 9); A.knock(); anim.push({ g, t: 0, k: 'junk' }); d.coins = +(d.coins + .05).toFixed(2); A.save(); A.stale(); A.panel(); return true; }
  function pry(e) { const H = A.cast(e).intersectObjects(boards.children.filter(g => g.visible), true); if (!H.length) return false; let g = H[0].object; while (g.parent !== boards) g = g.parent; fix(g); A.save(); A.panel(); return true; }
  function fix(g) { if (g.userData.off) return; g.userData.off = 1; d.glass.push(g.userData.i); glaze(house.windows[g.userData.i]); dirt.needsUpdate = true; anim.push({ g, t: 0, k: 'board' }); A.knock(); setTimeout(() => A.hitS(4200, 9, .12, .4), 160); }
  const bare = () => A.rooms().filter(r => !['hall', 'stair', 'balcony', 'court', 'veranda'].includes(r.t) && !S.items.some(i => i.room === r.id));
  const steps = () => { const rs_ = A.rooms().filter(r => !['hall', 'stair', 'balcony', 'court', 'veranda'].includes(r.t)).length; return [['clear', 'Clear the rubbish', d.gone.length, d.junk], ['wash', 'Wash and mend', Math.round(prog.all * 100), 100], ['glaze', 'New windows', d.glass.length, house.windows.length], ['furnish', 'Furnish the rooms', rs_ - bare().length, rs_]]; };
  const ready = () => steps().every(s => s[2] >= s[3]);
  async function open(i, saved) {
    job = JOBS[i]; const h = P.homeBy(job.h); if (!saved) { P.loadPlan({ ...h, g: [] }); S.items = []; Object.assign(d, { job: i, gone: [], glass: [], done: false }); } else P.restore(saved.plan);
    data.fill(0); if (saved?.r) unbits(saved.r, 0); before = false; U.uAge.value = d.done ? 0 : 1; U.uDirt.value = dirt; A.fresh(false); survey(); for (const g of d.glass) if (house.windows[g]) glaze(house.windows[g]); dirt.needsUpdate = true; measure(); scatter(); board(); V.setTime(d.done ? 17.4 : 10, true); A.level = P.OUT; A.showLevel(); vis(); A.home(1);
  }
  function hand() { d.done = true; d.paid ||= []; if (!d.paid.includes(d.job)) { d.paid.push(d.job); d.coins += job.pay; } U.uAge.value = 0; junk.clear(); boards.clear(); A.level = P.OUT; A.home(2200); let t = V.light.t; anim.push({ k: 'dusk', t: 0, a: t }); A.chord(); A.toast(`Keys handed over. The family paid ${rs(job.pay)}.`); A.save(); A.applyBuild(); A.panel(); }
  function compare(on) { if (before === on) return; before = on; if (on) { keepData = U.uDirt.value; const b = compare.t ||= (() => { const t = new T.Data3DTexture(new Uint8Array(NX * NY * NZ * 2), NX, NY, NZ); t.format = T.RGFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; })(); U.uDirt.value = b; U.uAge.value = 1; A.items.visible = false; } else { U.uDirt.value = keepData; U.uAge.value = d.done ? 0 : 1; A.items.visible = true; } A.applyBuild(); A.stale(); }
  const G = {
    name: 'House rescue', undo: 1, slot: 'fb_rescue', nav: [['clear', 'Clear'], ['wash', 'Wash'], ['glaze', 'Windows'], ['furnish', 'Furnish'], ['done', 'Finish']],
    levels: () => true, badge: () => job ? steps().filter(s => s[2] >= s[3]).length + '/4' : '', line: () => rs(d?.coins || 0) + ' earned',
    async start() {
      let j = null; try { j = JSON.parse(A.get('fb_rescue')); } catch { } d = { coins: 0, paid: [], job: 0, gone: [], glass: [], done: false, ...(j || {}) }; delete d.plan; delete d.r; const old = U.uDirt.value.image.data; data = old; data.fill(0); V.plot.parent.add(junk, boards); await open(d.job, j?.plan ? j : null); if (!j) setTimeout(() => A.toast('Tap the rubbish to clear it. Then wash, glaze and furnish.'), 400);
    },
    stop() { save(); U.uAge.value = 0; before && compare(false); data.fill(255); dirt.needsUpdate = true; U.uDirt.value = dirt; junk.removeFromParent(); boards.removeFromParent(); A.items.visible = true; job = null; }, save: () => save(), money() { },
    tab(t, was) { if (t === 'furnish') { A.level = A.level < P.OUT ? A.level : 0; A.overhead(A.level); return true; } if (t === 'done') { A.level = P.OUT; A.home(); } return true; },
    vis,
    down(e, tab) { if (d.done) return false; if (tab === 'wash') { const g = house.g.filter(g => g.visible).flatMap(g => g.children); if (!A.cast(e).intersectObjects(g, false).length) return false; wash(e); return true; } if (tab === 'clear') { const n = junk.children.some(g => g.visible) && A.cast(e).intersectObjects(junk.children.filter(g => g.visible), true).length; if (n) { clear(e); return true; } } if (tab === 'glaze') return pry(e); return false; },
    move(e, tab) { if (tab === 'wash') wash(e); else if (tab === 'clear') clear(e); else if (tab === 'glaze') pry(e); },
    up(e, tab) { if (tab === 'wash') { measure(); if (prog.all > .9 && prog.all < 1 && sweepT < 0) { sweepT = 0; A.toast('Nearly spotless. Finishing the corners for you.'); } A.save(); A.panel(); } },
    panel(tab, p) {
      if (!job) return true; if (tab === 'furnish') { const b = bare().filter(r => r.f === (A.level === P.OUT ? 0 : A.level)); if (b.length) p.append(row('Furnish for me', ...b.map(r => chip(P.TYPES[r.t].n, 0, () => { A.keep(); A.furnish(r.f, r.id); A.did({ grass: false }); A.knock(); })))); return false; }
      if (tab === 'done') {
        if (d.done) { const c = el('<button class="big act">Hold to see it before</button>'); c.onpointerdown = e => { c.setPointerCapture(e.pointerId); compare(true); }; c.onpointerup = c.onpointercancel = () => compare(false); c.oncontextmenu = e => e.preventDefault(); p.append(c, row('Next house', ...JOBS.map((j, i) => chip(j.n + (d.paid?.includes(i) ? ' ✓' : ''), d.job === i, () => { open(i).then(() => { A.setTab('clear'); A.save(); }); })))); return true; }
        const L = el('<ul class="need pad"></ul>'); for (const s of steps()) { const l = el('<li></li>'); l.textContent = `${s[1]}: ${s[2]}${s[3] === 100 ? '%' : ' of ' + s[3]}`; l.className = s[2] >= s[3] ? 'ok' : ''; L.append(l); } const b = el('<button class="big act">Hand over the keys</button>'); b.disabled = !ready(); b.onclick = hand; p.append(L, b); return true;
      }
      if (d.done) { const n = el('<p class="note">This one is finished. See it in Finish, or take the next house.</p>'); p.append(n); return true; }
      const s = steps().find(s => s[0] === tab), h = el('<div class="stage"><strong></strong><div class="steps"><i><b></b></i></div><p class="hint" style="padding:0"></p></div>'); h.children[0].textContent = `${s[1]}: ${s[2]}${tab === 'wash' ? '%' : ' of ' + s[3]}`; h.querySelector('b').style.width = s[2] / s[3] * 100 + '%';
      const left = l => tab === 'clear' ? junk.children.filter(g => !g.userData.off && (l === P.OUT ? g.userData.out : !g.userData.out && g.userData.f === l)).length : boards.children.filter(g => !g.userData.off && g.userData.f === l).length;
      const nm = l => l === P.OUT ? 'outside' : ['ground floor', 'first floor', 'second floor'][l]; h.children[2].textContent = s[2] >= s[3] ? 'All done here.' : tab === 'wash' ? 'Drag over walls, floors and roof. ' + Object.entries(prog.by).map(([k, v]) => `${k === 'Outside' ? 'outside' : nm(+k)} ${Math.round(v[0] / v[1] * 100)}%`).join(', ') + '.' : tab === 'clear' ? 'Tap what does not belong. Left: ' + [P.OUT, 0, 1, 2].filter(l => left(l)).map(l => `${left(l)} ${nm(l)}`).join(', ') + '.' : 'Tap the boards to fit new glass.'; p.append(h); return true;
    },
    tick(dt) {
      let live = false; for (const a of [...anim]) { a.t += dt; live = true; if (a.k === 'dusk') { V.setTime(Math.min(18.1, a.a + a.t * 1.6)); A.applyBuild(); if (a.t > 6 || V.light.t >= 18.1) anim.splice(anim.indexOf(a), 1); continue; } const k = a.t / (a.k === 'junk' ? .28 : .5); if (a.k === 'junk') a.g.scale.setScalar(Math.max(.01, 1 - k)); else { a.g.position.y -= dt * (1 + a.t * 14); a.g.rotation.x += dt * 2.2; } if (k >= 1) { a.g.removeFromParent(); anim.splice(anim.indexOf(a), 1); } }
      if (sweepT >= 0) { sweepT += dt; live = true; for (const [o] of pts) if (data[o] < 255 && Math.random() < dt * 3) each_(o); if (sweepT > 1.3) { data.forEach((v, i) => { if (!(i & 1)) data[i] = 255; }); sweepT = -1; measure(); A.chord(); A.save(); A.panel(); } dirt.needsUpdate = true; } return live;
    },
    sheet(b) { const g = el('<div class="pick"></div>'); JOBS.forEach((j, i) => { const c = el('<button><strong></strong><span></span><em></em></button>'); c.children[0].textContent = j.n; c.children[1].textContent = j.d; c.children[2].textContent = d.paid?.includes(i) ? 'Rescued' : 'Pays ' + rs(j.pay); c.onclick = () => { A.$('sheet').close(); open(i).then(() => { A.setTab('clear'); A.save(); }); }; g.append(c); }); b.append(g); },
  };
  const each_ = o => { data[o] = 255; };
  G._ = { get d() { return d; }, get prog() { return prog; }, junk, boards, wash, measure, steps, hand, finishAll() { data.fill(255); dirt.needsUpdate = true; measure(); d.gone = Array.from({ length: d.junk }, (_, i) => i); junk.clear(); d.glass = house.windows.map((_, i) => i); boards.clear(); }, compare };
  return G;
}
