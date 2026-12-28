// The game: tools, touch and mouse, selection, walking, menus and saving.
import * as T from 'three';
import { MATS, matsOf, COLOURS, WALLS, OPENINGS, ROOFS, SITES, SIZES, CATS, ITEMS, LEVELS, LEVEL_H, WALL_H, PLINTH, baseY, isDoor } from './catalog.js';
import * as S from './state.js';
import { buildHouse, surfaceY } from './house.js';
import { World, TIERS } from './world.js';

const $ = id => document.getElementById(id);
const el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let toastT = 0; const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); };

export function start(opts = {}) {
  const W = new World($('c'), opts.renderer);
  const store = new S.Store(S.newHouse());
  const ui = {
    tab: 'room', level: 0, sel: null, cut: null, top: false, walking: false,
    room: { mode: 'room', m: 'brick_red', f: 'marble' },
    floor: { m: 'marble' }, wall: { k: 'full', m: 'plaster_white', c: 'black' }, door: { k: 'door', c: 'teak' },
    roof: { k: 'gable', m: 'roof_mangalore' }, furn: { cat: 'living', k: 'sofa' }, garden: { k: 'palm' }, paint: { g: 'wall', m: 'plaster_cream' },
  };
  let picks = [], need = false, helper = null;
  const app = { W, store, ui, rebuild: () => rebuild(), get picks() { return picks; } };

  // ---------- rebuilding the 3D house from the data
  function viewOpts() {
    const all = ui.tab === 'view' || ui.walking;
    const auto = ui.tab === 'furn' || ui.tab === 'floor';
    const cut = all ? -1 : (ui.cut === null ? auto : ui.cut) ? ui.level : -1;
    return { top: all ? LEVELS - 1 : ui.level, cut, roofs: all ? LEVELS : ui.tab === 'roof' ? ui.level + 1 : ui.level };
  }
  let drag = null; // the item being dragged is drawn on its own so the house need not rebuild each frame
  function rebuild() {
    need = false;
    const o = viewOpts(); if (drag) o.skip = drag.id;
    const r = buildHouse(store.h, o);
    W.setHouse(r.meshes); picks = r.picks; showSel(); stats();
  }
  function startDrag(it) {
    drag = { id: it.id, x: it.x, z: it.z, group: new T.Group() };
    const r = buildHouse(store.h, { ...viewOpts(), only: it.id });
    for (const [k, g] of r.meshes) drag.group.add(new T.Mesh(g, W.mat(k)));
    W.overlay.add(drag.group); rebuild();
  }
  function endDrag() {
    if (!drag) return; drag.group.traverse(m => m.geometry && m.geometry.dispose()); W.overlay.remove(drag.group); drag = null; rebuild();
  }
  const later = () => { if (!need) { need = true; requestAnimationFrame(rebuild); } };
  store.on(why => { later(); $('undo').disabled = !store.past.length; $('redo').disabled = !store.future.length; if (why === 'load' || why === 'undo') { if (ui.sel && !S.find(store.h, ui.sel)) select(null); } });
  W.onChange(w => { if (w === 'materials') { W.setSite(store.h.site, store.h.w, store.h.d); rebuild(); } });

  function stats() {
    const t = S.totals(store.h);
    $('hname').textContent = store.h.name; $('stats').textContent = `${t.area} m² · about ${S.money(t.cost)}`;
  }

  // ---------- grid on the current floor
  let grid = null;
  function drawGrid() {
    if (grid) { W.overlay.remove(grid); grid.geometry.dispose(); grid = null; }
    if (ui.tab === 'view' || ui.walking) return W.dirty();
    const h = store.h, y = gy() + 0.01, p = [];
    for (let x = 0; x <= h.w; x++) p.push(x - h.w / 2, y, -h.d / 2, x - h.w / 2, y, h.d / 2);
    for (let z = 0; z <= h.d; z++) p.push(-h.w / 2, y, z - h.d / 2, h.w / 2, y, z - h.d / 2);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    grid = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, depthWrite: false }));
    W.overlay.add(grid); W.dirty();
  }
  const gy = () => ui.level === 0 ? PLINTH : baseY(ui.level);

  // ---------- pointer to plot
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function rayAt(e) { const r = W.canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, W.cam); return ray.ray; }
  function planeHit(e, y = gy()) { const r = rayAt(e), p = new T.Vector3(); return r.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), p) ? { x: p.x + store.h.w / 2, z: p.z + store.h.d / 2 } : null; }
  function pickAt(e, filter) {
    const r = rayAt(e), v = new T.Vector3(); let best = null, bd = 1e9;
    for (const p of picks) { if (filter && !filter(p)) continue; if (!r.intersectBox(p.box, v)) continue; const d = v.distanceTo(r.origin) + p.pri * 0.35; if (d < bd) { bd = d; best = p; } }
    return best;
  }
  const levelOf = p => { const o = S.find(store.h, p); if (!o) return -1; if (p.t === 'open') { const w = store.h.walls.find(w => w.id === o.w); return w ? w.l : -1; } return o.l; };

  // ---------- previews
  const prevMat = new T.MeshBasicMaterial({ color: '#e8683f', transparent: true, opacity: 0.45, depthWrite: false });
  let prev = null;
  function preview(boxes, label, e) {
    if (prev) { W.overlay.remove(prev); prev.geometry.dispose(); prev = null; }
    if (boxes && boxes.length) {
      const gs = boxes.map(([x, y, z, sx, sy, sz]) => new T.BoxGeometry(sx, sy, sz).translate(x, y + sy / 2, z));
      const g = gs.length === 1 ? gs[0] : (() => { const m = new T.BufferGeometry(); const pos = [], idx = []; let off = 0; for (const q of gs) { pos.push(...q.attributes.position.array); idx.push(...q.index.array.map(i => i + off)); off += q.attributes.position.count; } m.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); m.setIndex(idx); return m; })();
      prev = new T.Mesh(g, prevMat); W.overlay.add(prev);
    }
    const s = $('size'); if (label && e) { s.textContent = label; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.hidden = false; } else s.hidden = true;
    W.dirty();
  }
  function rectBoxes(a, b) {
    const h = store.h, x0 = Math.max(0, Math.min(a.cx, b.cx)), x1 = Math.min(h.w - 1, Math.max(a.cx, b.cx)), z0 = Math.max(0, Math.min(a.cz, b.cz)), z1 = Math.min(h.d - 1, Math.max(a.cz, b.cz));
    return { x0, x1, z0, z1, box: [(x0 + x1 + 1) / 2 - h.w / 2, gy() - 0.05, (z0 + z1 + 1) / 2 - h.d / 2, x1 - x0 + 1, 0.25, z1 - z0 + 1] };
  }
  const cellOf = p => ({ cx: Math.floor(p.x), cz: Math.floor(p.z) });
  const ptOf = p => ({ gx: Math.round(p.x), gz: Math.round(p.z) });

  // ---------- gestures
  const pointers = new Map(); let g = null; // current one-finger gesture
  const dragTool = () => ['room', 'floor', 'wall', 'roof'].includes(ui.tab);
  function setControlsFor(oneFingerFree) {
    W.ctl.touches.ONE = oneFingerFree ? T.TOUCH.ROTATE : null;
    W.ctl.touches.TWO = oneFingerFree ? T.TOUCH.DOLLY_PAN : T.TOUCH.DOLLY_ROTATE;
    W.ctl.mouseButtons.LEFT = oneFingerFree ? T.MOUSE.ROTATE : null;
    W.ctl.mouseButtons.RIGHT = dragTool() ? T.MOUSE.ROTATE : T.MOUSE.PAN;
  }
  // runs before the camera controls see the press
  document.addEventListener('pointerdown', e => {
    if (e.target !== W.canvas || ui.walking) return;
    pointers.set(e.pointerId, e);
    if (pointers.size > 1 || e.button > 0) { if (g) { if (g.grab) { endDrag(); store.h = JSON.parse(g.before); rebuild(); } g = null; preview(null); } setControlsFor(!dragTool()); return; }
    let grab = false;
    if (ui.sel && ui.sel.t === 'item') { const p = pickAt(e, p => p.t === 'item'); grab = p && p.id === ui.sel.id; }
    setControlsFor(!(dragTool() || grab));
    g = { x: e.clientX, y: e.clientY, t: performance.now(), grab, start: planeHit(e), moved: false };
    if (grab) { g.before = JSON.stringify(store.h); const it = S.find(store.h, ui.sel); g.ix = it.x; g.iz = it.z; g.start = planeHit(e, surfaceY(store.h, it.l, it.x, it.z) + 0.1); }
  }, true);
  W.canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, e);
    if (!g || pointers.size > 1) return;
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) g.moved = true;
    if (!g.moved) return;
    if (g.grab) return moveGrab(e);
    if (dragTool() && g.start) dragPreview(e);
  });
  const up = e => {
    if (!pointers.has(e.pointerId)) return; pointers.delete(e.pointerId);
    if (pointers.size) return;
    const was = g; g = null; setControlsFor(!dragTool());
    if (!was) return;
    if (was.grab) { endDrag(); if (was.moved) { const now = JSON.stringify(store.h); if (now !== was.before) { store.past.push(was.before); store.future = []; store.emit('edit'); } } return; }
    if (dragTool() && was.start && was.moved) { finishDrag(e, was); preview(null); return; }
    preview(null);
    if (dragTool() && ui.tab === 'floor' && was.start) { const c = cellOf(was.start); if (c.cx >= 0 && c.cz >= 0 && c.cx < store.h.w && c.cz < store.h.d) store.change(h => { S.paintRect(h, ui.level, c.cx, c.cz, c.cx, c.cz, ui.floor.m === 'erase' ? null : ui.floor.m); }); return; }
    if (!was.moved && performance.now() - was.t < 600) tap(e);
  };
  addEventListener('pointerup', up); W.canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); if (g && g.grab) { endDrag(); store.h = JSON.parse(g.before); rebuild(); } g = null; preview(null); setControlsFor(!dragTool()); });

  function moveGrab(e) {
    const it = S.find(store.h, ui.sel); if (!it) return;
    const p = planeHit(e, surfaceY(store.h, it.l, it.x, it.z) + 0.1); if (!p || !g.start) return;
    it.x = S.clamp(S.snap(g.ix + p.x - g.start.x), 0, store.h.w); it.z = S.clamp(S.snap(g.iz + p.z - g.start.z), 0, store.h.d);
    if (!drag) startDrag(it);
    drag.group.position.set(it.x - drag.x, surfaceY(store.h, it.l, it.x, it.z) - surfaceY(store.h, it.l, drag.x, drag.z), it.z - drag.z);
    if (helper) { W.overlay.remove(helper); helper = null; }
    W.dirty();
  }
  function dragPreview(e) {
    const p = planeHit(e); if (!p) return; const h = store.h;
    if (ui.tab === 'wall') {
      const a = ptOf(g.start), b = ptOf(p), hz = Math.abs(b.gx - a.gx) >= Math.abs(b.gz - a.gz);
      const ex = S.clamp(hz ? b.gx : a.gx, 0, h.w), ez = S.clamp(hz ? a.gz : b.gz, 0, h.d), sx = S.clamp(a.gx, 0, h.w), sz = S.clamp(a.gz, 0, h.d);
      const len = Math.abs(ex - sx) + Math.abs(ez - sz), K = WALLS[ui.wall.k];
      g.wall = [sx, sz, ex, ez];
      preview(len ? [[(sx + ex) / 2 - h.w / 2, gy(), (sz + ez) / 2 - h.d / 2, hz ? len : 0.25, K.h, hz ? 0.25 : len]] : null, len + ' m', e);
    } else {
      const r = rectBoxes(cellOf(g.start), cellOf(p)); g.rect = r;
      const bx = [r.box];
      preview(bx, `${r.x1 - r.x0 + 1} × ${r.z1 - r.z0 + 1} m`, e);
    }
  }
  function finishDrag(e, was) {
    g = was; const p = planeHit(e) || was.start; dragPreview(e.clientX ? e : was); g = null;
    const l = ui.level;
    if (ui.tab === 'wall') {
      const w = was.wall; if (!w || (w[0] === w[2] && w[1] === w[3])) return;
      const K = WALLS[ui.wall.k];
      store.change(h => { S.addWall(h, l, ui.wall.k, ui.wall.m, ...w, K.frame ? ui.wall.c : undefined); });
      return;
    }
    const r = was.rect || rectBoxes(cellOf(was.start), cellOf(p));
    if (ui.tab === 'floor') return store.change(h => { S.paintRect(h, l, r.x0, r.z0, r.x1, r.z1, ui.floor.m === 'erase' ? null : ui.floor.m); });
    if (ui.tab === 'roof') { if (ui.roof.k === 'erase') return store.change(h => { h.roofs = h.roofs.filter(o => !(o.l === l && o.x1 < r.x1 + 1 && o.x2 > r.x0 && o.z1 < r.z1 + 1 && o.z2 > r.z0)); }); return store.change(h => { S.addRoof(h, l, r.x0, r.z0, r.x1, r.z1, ui.roof.k, ui.roof.m); }); }
    if (ui.tab === 'room') {
      const R = ui.room;
      if (R.mode === 'balcony' && l === 0) return toast('Balconies go on an upper floor. Pick 1, 2 or 3 at the top.');
      store.change(h => {
        if (R.mode === 'room') S.addRoom(h, l, r.x0, r.z0, r.x1, r.z1, 'full', R.m, R.f);
        else if (R.mode === 'verandah') S.addVerandah(h, l, r.x0, r.z0, r.x1, r.z1, R.f, R.p || 'woodpost', R.r || 'roof_mangalore');
        else if (R.mode === 'balcony') S.addBalcony(h, l, r.x0, r.z0, r.x1, r.z1, R.f);
        else if (R.mode === 'courtyard') S.addCourtyard(h, l, r.x0, r.z0, r.x1, r.z1, R.f);
      });
    }
  }

  // ---------- taps
  function tap(e) {
    const l = ui.level, h = store.h;
    if (ui.tab === 'view') { const p = pickAt(e); select(p ? { t: p.t, id: p.id } : null); return; }
    if (ui.tab === 'door') {
      const p = pickAt(e, p => (p.t === 'wall' || p.t === 'open') && levelOf(p) === l);
      if (!p) return toast('Tap on a wall on this floor.');
      if (p.t === 'open') return select({ t: 'open', id: p.id });
      const w = h.walls.find(w => w.id === p.id), hit = new T.Vector3(); rayAt(e).intersectBox(p.box, hit);
      const t = S.horiz(w) ? hit.x + h.w / 2 - w.x1 : hit.z + h.d / 2 - w.z1;
      if (WALLS[w.k].frame) return toast('Doors and windows go in solid walls.');
      const o = store.change(h2 => S.addOpening(h2, w.id, ui.door.k, t, ui.door.c) || false);
      if (!o) return toast('There is no room for that here. Try the middle of a longer wall.');
      select({ t: 'open', id: o.id }); return;
    }
    if (ui.tab === 'furn' || ui.tab === 'garden') {
      const p = planeHit(e); if (!p || p.x < 0 || p.z < 0 || p.x > h.w || p.z > h.d) return toast('Tap inside your plot.');
      const wx = p.x - h.w / 2, wz = p.z - h.d / 2;
      const under = picks.filter(q => q.t === 'item' && levelOf(q) === l && wx >= q.box.min.x - 0.05 && wx <= q.box.max.x + 0.05 && wz >= q.box.min.z - 0.05 && wz <= q.box.max.z + 0.05)
        .sort((a, b) => (a.box.max.x - a.box.min.x) * (a.box.max.z - a.box.min.z) - (b.box.max.x - b.box.min.x) * (b.box.max.z - b.box.min.z))[0];
      if (under && !ITEMS[S.find(h, under).k].flat) return select({ t: 'item', id: under.id });
      const k = ui.tab === 'furn' ? ui.furn.k : ui.garden.k, d = ITEMS[k];
      if (d.stair && l >= LEVELS - 1) return toast('Stairs go up from a lower floor.');
      const y = surfaceY(h, l, p.x, p.z), q = planeHit(e, y);
      const it = store.change(h2 => S.addItem(h2, k, l, q ? q.x : p.x, q ? q.z : p.z, ITEMS[k].stair ? 0 : facing()));
      if (it) select({ t: 'item', id: it.id });
      return;
    }
    if (ui.tab === 'paint') return paint(e);
    const p = pickAt(e, p => levelOf(p) <= l);
    select(p ? { t: p.t, id: p.id } : null);
    if (!p) toast(ui.tab === 'edit' ? 'Nothing there. Tap a wall, door, roof or item.' : 'Drag across the plot to draw. A tap selects what you built.');
  }
  // new items face the camera
  function facing() { const v = new T.Vector3(); W.cam.getWorldDirection(v); const a = Math.atan2(-v.x, -v.z); return ((Math.round(a / (Math.PI / 2)) * 2) % 8 + 8) % 8; }

  function paint(e) {
    const P = ui.paint, h = store.h, l = ui.level;
    if (P.g === 'wall') { const p = pickAt(e, p => p.t === 'wall' && levelOf(p) === l); if (!p) return toast('Tap a wall on this floor.'); const w = h.walls.find(w => w.id === p.id); if (WALLS[w.k].frame) return toast('Use Colours for railings, glass and jaali walls.'); return store.change(() => { w.m = P.m; }); }
    if (P.g === 'roof') { const p = pickAt(e, p => p.t === 'roof'); if (!p) return toast('Tap a roof. Roofs show when you pick the floor above them, or in Look.'); return store.change(() => { S.find(h, { t: 'roof', id: p.id }).m = P.m; }); }
    if (P.g === 'colour') {
      const p = pickAt(e, p => (p.t === 'item' || p.t === 'open' || p.t === 'wall') && levelOf(p) === l); if (!p) return toast('Tap furniture, a door, a window or a railing.');
      const o = S.find(h, p);
      if (p.t === 'wall' && !WALLS[o.k].frame) return toast('Pick Walls to paint a solid wall.');
      if (p.t === 'item' && !ITEMS[o.k].P) return toast('This one comes in one colour.');
      return store.change(() => { o.c = P.m; });
    }
    const q = planeHit(e); if (!q) return; const cx = Math.floor(q.x), cz = Math.floor(q.z);
    if (!h.floors[l][S.key(cx, cz)]) return toast('There is no floor there yet. Lay one with the Floor tool.');
    store.change(h2 => { S.fillRoom(h2, l, cx, cz, P.m); });
  }

  // ---------- selection
  function select(s) { ui.sel = s; showSel(); }
  function showSel() {
    if (helper) { W.overlay.remove(helper); helper = null; }
    const o = S.find(store.h, ui.sel), A = $('acts');
    if (!o) { ui.sel = null; A.hidden = true; W.dirty(); return; }
    const p = picks.find(p => p.t === ui.sel.t && p.id === ui.sel.id);
    if (p) { helper = new T.Box3Helper(p.box.clone().expandByScalar(0.04), '#ffb14a'); helper.material.depthTest = false; helper.renderOrder = 9; W.overlay.add(helper); }
    const t = ui.sel.t;
    $('aname').textContent = t === 'item' ? ITEMS[o.k].n : t === 'open' ? OPENINGS[o.k].n : t === 'roof' ? ROOFS[o.k].n + ' roof' : WALLS[o.k].n + (WALLS[o.k].frame ? '' : ', ' + (MATS[o.m] ? MATS[o.m].n : ''));
    $('arot').hidden = !(t === 'item' || t === 'roof' || (t === 'open' && isDoor(o.k)));
    $('arot').textContent = t === 'open' ? 'Flip' : 'Turn';
    $('acopy').hidden = t !== 'item';
    $('acol').hidden = !((t === 'item' && ITEMS[o.k].P) || t === 'open' || (t === 'wall' && WALLS[o.k].frame));
    A.hidden = false; W.dirty();
  }
  const cols = Object.keys(COLOURS);
  $('arot').onclick = () => store.change(h => { const o = S.find(h, ui.sel); if (!o) return false; if (ui.sel.t === 'item') o.r = ((o.r || 0) + (ITEMS[o.k].stair ? 2 : 1)) % 8; else if (ui.sel.t === 'roof') o.dir = ((o.dir || 0) + 1) % 4; else o.in = !o.in; });
  $('acopy').onclick = () => { let n; store.change(h => { const o = S.find(h, ui.sel); n = S.addItem(h, o.k, o.l, o.x + 0.75, o.z + 0.75, o.r, o.c); }); if (n) select({ t: 'item', id: n.id }); };
  $('acol').onclick = () => store.change(h => { const o = S.find(h, ui.sel); const def = ui.sel.t === 'item' ? ITEMS[o.k].P : ui.sel.t === 'open' ? (OPENINGS[o.k].s === 0 ? 'teak' : 'white') : 'black'; o.c = cols[(cols.indexOf(o.c || def) + 1) % cols.length]; });
  $('adel').onclick = () => { store.change(h => S.removeThing(h, ui.sel)); select(null); };

  // ---------- floors
  function levels() {
    const L = $('levels'); L.innerHTML = '';
    ['G', '1', '2', '3'].slice(0, LEVELS).forEach((n, i) => { const b = el(`<button aria-pressed="${i === ui.level}" aria-label="${i ? 'Floor ' + i : 'Ground floor'}">${n}</button>`); b.onclick = () => { ui.level = i; select(null); levels(); drawGrid(); rebuild(); aim(true); }; L.append(b); });
  }

  // ---------- the dock: tabs and options
  const ICON = {
    view: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    room: '<path d="M3 21V5h18v16M3 13h8v8M15 5v8h6"/>',
    floor: '<path d="M3 17 12 21l9-4-9-4zM3 12l9 4 9-4M12 3l9 4-9 4-9-4z"/>',
    wall: '<path d="M3 5h18v14H3zM3 10h18M3 15h18M9 5v5M15 10v5M9 15v4"/>',
    door: '<path d="M5 21V3h11v18M16 21h3M12 12h1"/>',
    roof: '<path d="M2 12 12 4l10 8M5 10v10h14V10"/>',
    furn: '<path d="M4 18v-6a2 2 0 0 1 4 0v2h8v-2a2 2 0 0 1 4 0v6zM6 18v2M18 18v2M8 12V8h8v4"/>',
    garden: '<path d="M12 22v-8M12 14c-5 0-7-3-7-7 4 0 7 2 7 7zM12 12c0-5 3-8 8-8 0 5-3 8-8 8z"/>',
    paint: '<path d="M4 4h12v5H4zM16 6h3v6h-7v3M12 15v6"/>',
    edit: '<path d="m4 4 7 17 2-7 7-2z"/>',
  };
  const TABS = [['room', 'Rooms'], ['floor', 'Floor'], ['wall', 'Walls'], ['door', 'Doors'], ['roof', 'Roof'], ['furn', 'Furniture'], ['garden', 'Garden'], ['paint', 'Paint'], ['edit', 'Edit'], ['view', 'Look']];
  const HINT = {
    room: { room: 'Drag across the plot to draw a room. You get the floor and four walls.', verandah: 'Drag along a wall of your house to add a verandah with pillars and a sloping roof.', balcony: 'On an upper floor, drag out from a wall to add a balcony with a railing.', courtyard: 'Drag inside your house for an open courtyard with pillars and a tulsi katte.' },
    floor: 'Drag to lay floor. Pick Erase to take it up.', wall: 'Drag along the grid to build a wall. Use two fingers to turn and zoom.', door: 'Tap a wall to put the door or window there. Tap one to select it.',
    roof: 'Drag over the rooms to roof them. Turn a selected roof to change its direction.', furn: 'Tap the floor to place it. Tap something you placed to move, turn or delete it.',
    garden: 'Tap anywhere on your plot to plant or place it.', paint: 'Pick a colour, then tap a wall, floor, roof or piece of furniture.', edit: 'Tap anything to select it. Drag a selected item to move it.',
    view: 'Drag to look around, pinch to zoom. Slide the sun to see it at night.',
  };
  function tabs() {
    const N = $('tabs'); N.innerHTML = '';
    for (const [id, n] of TABS) { const b = el(`<button aria-current="${ui.tab === id ? 'page' : 'false'}"><svg viewBox="0 0 24 24">${ICON[id]}</svg>${n}</button>`); b.onclick = () => setTab(id); N.append(b); }
  }
  function setTab(id) {
    ui.tab = id; ui.cut = null; if (id !== 'edit' && id !== 'view' && id !== 'furn' && id !== 'garden' && id !== 'door') select(null);
    tabs(); options(); setControlsFor(!dragTool()); drawGrid(); rebuild(); $('cut').setAttribute('aria-pressed', String(viewOpts().cut >= 0));
  }
  const sw = k => { const d = MATS[k]; if (d) return d.t ? `background:${d.c} url(tex/${d.t}.webp) center/180%` : `background:${d.c}`; return `background:${COLOURS[k] || k}`; };
  function row(label, items, value, set) {
    const r = el(`<div class="row"><div class="scroll"><span class="lab">${esc(label)}</span></div></div>`), sc = r.lastChild;
    for (const [id, n, swatch] of items) { const b = el(`<button class="chip" aria-pressed="${id === value}">${swatch ? `<i style="${swatch}"></i>` : ''}${esc(n)}</button>`); b.onclick = () => { set(id); options(); }; sc.append(b); }
    return r;
  }
  const matItems = gname => matsOf(gname).map(k => [k, MATS[k].n, sw(k)]);
  const colItems = () => Object.keys(COLOURS).map(k => [k, k[0].toUpperCase() + k.slice(1), sw(k)]);
  function options() {
    const O = $('opts'); O.innerHTML = '';
    const t = ui.tab;
    if (t === 'room') {
      const R = ui.room;
      O.append(row('Add', [['room', 'Room'], ['verandah', 'Verandah'], ['balcony', 'Balcony'], ['courtyard', 'Courtyard']], R.mode, v => R.mode = v));
      if (R.mode === 'room') O.append(row('Walls', matItems('wall'), R.m, v => R.m = v));
      if (R.mode === 'verandah') O.append(row('Pillars', [['woodpost', 'Carved wood'], ['column', 'Round'], ['pillar', 'Square']], R.p || 'woodpost', v => R.p = v));
      O.append(row('Floor', matItems('floor'), R.f, v => R.f = v));
      $('hint').textContent = HINT.room[R.mode];
    } else if (t === 'floor') {
      O.append(row('Floor', [['erase', 'Erase'], ...matItems('floor')], ui.floor.m, v => ui.floor.m = v));
      O.append(row('Garden ground', matItems('ground'), ui.floor.m, v => ui.floor.m = v));
    } else if (t === 'wall') {
      O.append(row('Kind', Object.entries(WALLS).map(([k, v]) => [k, v.n]), ui.wall.k, v => ui.wall.k = v));
      if (WALLS[ui.wall.k].frame) O.append(row('Colour', colItems(), ui.wall.c, v => ui.wall.c = v)); else O.append(row('Finish', matItems('wall'), ui.wall.m, v => ui.wall.m = v));
    } else if (t === 'door') {
      O.append(row('Doors and windows', Object.entries(OPENINGS).map(([k, v]) => [k, v.n]), ui.door.k, v => { ui.door.k = v; ui.door.c = OPENINGS[v].s === 0 ? 'teak' : 'white'; }));
      O.append(row('Frame', colItems(), ui.door.c, v => ui.door.c = v));
    } else if (t === 'roof') {
      O.append(row('Roof', [...Object.entries(ROOFS).map(([k, v]) => [k, v.n]), ['erase', 'Remove']], ui.roof.k, v => ui.roof.k = v));
      O.append(row('Covering', matItems('roof'), ui.roof.m, v => ui.roof.m = v));
    } else if (t === 'furn') {
      O.append(row('Room', CATS.filter(c => c[0] !== 'garden'), ui.furn.cat, v => { ui.furn.cat = v; ui.furn.k = Object.keys(ITEMS).find(k => ITEMS[k].cat === v); }));
      O.append(row('Item', Object.entries(ITEMS).filter(([, v]) => v.cat === ui.furn.cat).map(([k, v]) => [k, v.n]), ui.furn.k, v => ui.furn.k = v));
    } else if (t === 'garden') {
      O.append(row('Garden', Object.entries(ITEMS).filter(([, v]) => v.cat === 'garden').map(([k, v]) => [k, v.n]), ui.garden.k, v => ui.garden.k = v));
    } else if (t === 'paint') {
      const P = ui.paint;
      O.append(row('Paint', [['wall', 'Walls'], ['floor', 'Floors'], ['roof', 'Roofs'], ['colour', 'Furniture and frames']], P.g, v => { P.g = v; P.m = v === 'colour' ? 'teak' : matsOf(v)[0]; }));
      O.append(row('Colour', P.g === 'colour' ? colItems() : P.g === 'floor' ? [...matItems('floor'), ...matItems('ground')] : matItems(P.g), P.m, v => P.m = v));
    } else if (t === 'view') {
      const r = el(`<div class="row"><div class="time"><span class="lab" style="padding:0">Time</span><span id="clock"></span><input type="range" min="5" max="21" step="0.25" aria-label="Time of day"></div></div>`);
      const inp = r.querySelector('input'); inp.value = store.h.time; const show = () => { const t = +inp.value, hh = Math.floor(t), mm = Math.round((t - hh) * 60); r.querySelector('#clock').textContent = `${(hh + 11) % 12 + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`; };
      inp.oninput = () => { show(); W.setTime(+inp.value); store.h.time = +inp.value; }; inp.onchange = () => store.emit('time'); show();
      O.append(r);
    }
    if (t !== 'room') $('hint').textContent = HINT[t];
    requestAnimationFrame(() => document.documentElement.style.setProperty('--dock', $('dock').offsetHeight + 'px'));
  }

  // ---------- camera
  let anim = null;
  function aim(keep) {
    const h = store.h, R = Math.max(h.w, h.d), y = gy();
    const tgt = new T.Vector3(0, y, 0);
    if (keep) { const d = W.cam.position.clone().sub(W.ctl.target); fly(tgt.clone().add(d), tgt); return; }
    fly(new T.Vector3(R * 0.9, y + R * 0.95, R * 1.25), tgt);
  }
  function fly(pos, tgt, ms = 450) {
    const p0 = W.cam.position.clone(), t0 = W.ctl.target.clone(), s = performance.now();
    anim = n => { const k = Math.min(1, (n - s) / ms), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; W.cam.position.lerpVectors(p0, pos, e); W.ctl.target.lerpVectors(t0, tgt, e); W.ctl.update(); if (k >= 1) anim = null; };
    W.busy(ms + 100);
  }
  function turn(a) { const d = W.cam.position.clone().sub(W.ctl.target); d.applyAxisAngle(new T.Vector3(0, 1, 0), a); fly(W.ctl.target.clone().add(d), W.ctl.target.clone(), 350); }
  $('turnl').onclick = () => turn(Math.PI / 4); $('turnr').onclick = () => turn(-Math.PI / 4);
  $('topv').onclick = () => { ui.top = !ui.top; $('topv').setAttribute('aria-pressed', ui.top); const t = W.ctl.target.clone(), R = Math.max(store.h.w, store.h.d); fly(ui.top ? t.clone().add(new T.Vector3(0.01, R * 1.6, 0.6)) : t.clone().add(new T.Vector3(R * 0.9, R * 0.95, R * 1.25)), t); };
  $('cut').onclick = () => { const on = viewOpts().cut >= 0; ui.cut = !on; $('cut').setAttribute('aria-pressed', String(!on)); rebuild(); };

  // ---------- walking inside
  const walk = { yaw: 0, pitch: 0, v: new T.Vector2(), y: 0, last: 0, look: null, stick: null };
  function groundAt(x, z, cur) {
    const h = store.h, gx = x + h.w / 2, gz = z + h.d / 2; let best = 0;
    const cand = [surfaceY(h, 0, gx, gz)];
    for (let l = 1; l < LEVELS; l++) if (h.floors[l][S.key(Math.floor(gx), Math.floor(gz))]) cand.push(baseY(l));
    for (const i of h.items) { const d = ITEMS[i.k]; if (!d.stair) continue; const a = i.r * Math.PI / 4, dx = gx - i.x, dz = gz - i.z, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(lx) <= d.w / 2 && Math.abs(lz) <= d.d / 2) { const y0 = surfaceY(h, i.l, i.x, i.z); cand.push(y0 + (baseY(i.l + 1) - y0) * (d.d / 2 - lz) / d.d); } }
    for (const c of cand) if (c <= cur + 0.5 && c > best) best = c;
    return best;
  }
  function blocked(x, z, feet) {
    const h = store.h, gx = x + h.w / 2, gz = z + h.d / 2;
    for (const w of h.walls) {
      const K = WALLS[w.k], y0 = w.l === 0 ? 0 : baseY(w.l); if (feet + 0.2 < y0 || feet > y0 + K.h + 0.2) continue;
      const hz = S.horiz(w), u = hz ? gx - w.x1 : gz - w.z1, n = hz ? gz - w.z1 : gx - w.x1, L = S.wallLen(w);
      if (u < -0.2 || u > L + 0.2 || Math.abs(n) > 0.3) continue;
      const door = h.opens.some(o => o.w === w.id && isDoor(o.k) && Math.abs(o.t - u) < OPENINGS[o.k].w / 2 - 0.12);
      if (!door) return true;
    }
    return false;
  }
  function startWalk() {
    ui.walking = true; select(null); $('walk').hidden = false; ['dock', 'cams', 'top'].forEach(i => $(i).hidden = true); W.ctl.enabled = false;
    const h = store.h; walk.pos = new T.Vector3(0, 0, h.d / 2 + 3); walk.y = groundAt(0, walk.pos.z, 0); walk.yaw = 0; walk.pitch = -0.05; walk.saved = [W.cam.position.clone(), W.ctl.target.clone()];
    W.cam.fov = 70; W.cam.updateProjectionMatrix(); drawGrid(); rebuild(); walk.last = performance.now();
  }
  function stopWalk() {
    ui.walking = false; $('walk').hidden = true; ['dock', 'cams', 'top'].forEach(i => $(i).hidden = false); W.ctl.enabled = true;
    W.cam.fov = 50; W.cam.updateProjectionMatrix(); W.cam.position.copy(walk.saved[0]); W.ctl.target.copy(walk.saved[1]); W.ctl.update(); drawGrid(); rebuild();
  }
  $('walkb').onclick = startWalk; $('leave').onclick = stopWalk;
  const stick = $('stick'), knob = stick.firstChild;
  stick.addEventListener('pointerdown', e => { walk.stick = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === walk.stick) moveStick(e); });
  const endStick = e => { if (e.pointerId !== walk.stick) return; walk.stick = null; walk.v.set(0, 0); knob.style.transform = ''; };
  stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
  function moveStick(e) { const r = stick.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, m = Math.min(1, Math.hypot(dx, dy) / 50), a = Math.atan2(dy, dx); walk.v.set(Math.cos(a) * m, Math.sin(a) * m); knob.style.transform = `translate(${Math.cos(a) * m * 34}px,${Math.sin(a) * m * 34}px)`; }
  W.canvas.addEventListener('pointerdown', e => { if (ui.walking && e.pointerId !== walk.stick) walk.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  W.canvas.addEventListener('pointermove', e => { if (!ui.walking || !walk.look || e.pointerId !== walk.look.id) return; walk.yaw -= (e.clientX - walk.look.x) * 0.005; walk.pitch = S.clamp(walk.pitch - (e.clientY - walk.look.y) * 0.004, -1.2, 1.0); walk.look.x = e.clientX; walk.look.y = e.clientY; W.busy(200); });
  const endLook = e => { if (walk.look && e.pointerId === walk.look.id) walk.look = null; };
  W.canvas.addEventListener('pointerup', endLook); W.canvas.addEventListener('pointercancel', endLook);
  const keys = new Set();
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys.add(e.key.toLowerCase()); if (!ui.walking && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? store.redo() : store.undo(); } if (!ui.walking && (e.key === 'Delete' || e.key === 'Backspace') && ui.sel) $('adel').click(); });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  W.onFrame = now => {
    if (anim) anim(now);
    if (!ui.walking) return;
    const dt = Math.min(0.05, (now - walk.last) / 1000); walk.last = now;
    let fx = walk.v.x, fz = walk.v.y;
    if (keys.has('w') || keys.has('arrowup')) fz -= 1; if (keys.has('s') || keys.has('arrowdown')) fz += 1; if (keys.has('a') || keys.has('arrowleft')) fx -= 1; if (keys.has('d') || keys.has('arrowright')) fx += 1;
    const sp = 2.4 * dt, c = Math.cos(walk.yaw), s = Math.sin(walk.yaw);
    const mx = (fx * c + fz * s) * sp, mz = (-fx * s + fz * c) * sp, p = walk.pos;
    if (mx && !blocked(p.x + mx + Math.sign(mx) * 0.1, p.z, walk.y)) p.x += mx;
    if (mz && !blocked(p.x, p.z + mz + Math.sign(mz) * 0.1, walk.y)) p.z += mz;
    const R = Math.max(store.h.w, store.h.d) / 2 + 20; p.x = S.clamp(p.x, -R, R); p.z = S.clamp(p.z, -R, R);
    const gyv = groundAt(p.x, p.z, walk.y); walk.y += (gyv - walk.y) * Math.min(1, dt * 12);
    W.cam.position.set(p.x, walk.y + 1.6, p.z);
    W.cam.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
    if (fx || fz) W.busy(150);
  };

  // ---------- sheets
  const sheet = $('sheet');
  function openSheet(title, body) { $('shh').textContent = title; const b = $('sbody'); b.innerHTML = ''; b.append(body); if (!sheet.open) sheet.showModal(); }
  $('close').onclick = () => sheet.close();
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

  function newHouseSheet(changeOnly) {
    const h = store.h; let site = changeOnly ? h.site : 'flat', size = changeOnly ? h.size : 1;
    const box = el('<div></div>');
    const draw = () => {
      box.innerHTML = '';
      box.append(el('<h3>Where do you want to build?</h3>'));
      const pick = el('<div class="pick"></div>');
      for (const [k, v] of Object.entries(SITES)) { const b = el(`<button aria-pressed="${k === site}"><b style="background:linear-gradient(160deg,${v.g},${k === 'beach' ? '#4aa3cf' : k === 'river' ? '#3f8fbf' : k === 'city' ? '#c9c4b8' : k === 'hill' ? '#3d6b2f' : '#a7c46a'})"></b><strong>${esc(v.n)}</strong><span>${esc(v.d)}</span></button>`); b.onclick = () => { site = k; draw(); }; pick.append(b); }
      box.append(pick);
      if (!changeOnly) {
        box.append(el('<h3>Plot size</h3>'));
        const r = el('<div class="scroll" style="padding:0;flex-wrap:wrap"></div>');
        SIZES.forEach((s, i) => { const b = el(`<button class="chip" aria-pressed="${i === size}">${esc(s.n)} <span style="color:var(--soft)">${s.w}×${s.d} m</span></button>`); b.onclick = () => { size = i; draw(); }; r.append(b); });
        box.append(r);
        box.append(el('<h3>Name</h3>')); const nm = el('<input class="field" maxlength="40" value="My house" aria-label="House name">'); box.append(nm);
        box.append(el('<p class="note">Your plot starts empty. Everything on it is yours to build.</p>'));
        const go = el('<button class="big" style="width:100%;margin-top:10px">Start building</button>');
        go.onclick = () => { store.load(S.newHouse(site, size, nm.value.trim() || 'My house')); begin(); sheet.close(); };
        box.append(go);
      } else {
        const go = el('<button class="big" style="width:100%;margin-top:14px">Use this land</button>');
        go.onclick = () => { store.change(h2 => { h2.site = site; }); W.setSite(site, h.w, h.d); sheet.close(); };
        box.append(go);
      }
    };
    draw(); openSheet(changeOnly ? 'Change the land' : 'A new house', box);
  }
  function homesSheet() {
    const box = el('<div></div>'), list = S.slots();
    const save = el('<button class="big" style="width:100%">Save this house</button>');
    save.onclick = () => { if (S.saveSlot(store.h)) toast('Saved as ' + store.h.name); else toast('Saving is blocked in this browser.'); homesSheet(); };
    if (!$('title').hidden) save.hidden = true;
    box.append(save);
    box.append(el(`<h3>${list.length ? 'Saved houses' : 'No saved houses yet'}</h3>`));
    const L = el('<div class="list"></div>');
    for (const s of list) {
      const r = el(`<div><span>${esc(s.name)}</span><button>Open</button><button>Delete</button></div>`);
      r.children[1].onclick = () => { if (!S.valid(s.data)) return toast('That save could not be read.'); store.load(JSON.parse(JSON.stringify(s.data))); begin(); sheet.close(); };
      r.children[2].onclick = () => { S.deleteSlot(s.name); homesSheet(); };
      L.append(r);
    }
    box.append(L);
    box.append(el('<h3>Files</h3>'));
    const ex = el('<div class="list"><div><span>Keep a copy on this device, or open one</span><button>Download</button><button>Open file</button></div></div>');
    ex.querySelectorAll('button')[0].onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(store.h)], { type: 'application/json' })); a.download = (store.h.name || 'house').replace(/[^\w -]/g, '') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
    ex.querySelectorAll('button')[1].onclick = () => $('file').click();
    box.append(ex);
    openSheet('My houses', box);
  }
  $('file').onchange = async () => { const f = $('file').files[0]; $('file').value = ''; if (!f) return; try { const h = JSON.parse(await f.text()); if (!S.valid(h)) throw 0; store.load(h); begin(); sheet.close(); toast('Opened ' + store.h.name); } catch { toast('That file is not a First Brick house.'); } };

  function qualitySheet() {
    const box = el('<div></div>'), cur = S.get('fb2.q') || 'auto';
    box.append(el(`<p class="note">Showing: ${TIERS[W.tier].n}. Auto starts light and goes sharper when your device keeps up${W.dropped ? '. It stepped down once because things got slow.' : '.'}</p>`));
    const r = el('<div class="scroll" style="padding:0;flex-wrap:wrap"></div>');
    [['auto', 'Auto'], ...TIERS.map((t, i) => [String(i), t.n])].forEach(([k, n]) => { const b = el(`<button class="chip" aria-pressed="${k === cur}">${n}</button>`); b.onclick = () => { S.put('fb2.q', k); if (k === 'auto') { W.lock = false; W.setTier(1); W.benchmark(W.mobile ? 3 : 4).then(() => qualitySheet()); } else { W.auto = false; W.setTier(+k); } qualitySheet(); }; r.append(b); });
    box.append(r);
    box.append(el('<p class="note">If it ever feels slow, pick Light or Lightest.</p>'));
    openSheet('Picture quality', box);
  }
  function helpSheet() {
    openSheet('How to build', el(`<ol class="help">
<li><b>Rooms</b>: drag across the plot to draw a room with its floor and walls. Verandah, balcony and courtyard work the same way.</li>
<li><b>Walls</b>: drag along the grid for a single wall, low wall, compound wall, railing, fence, glass or jaali wall.</li>
<li><b>Doors</b>: pick a door, window, arch or jaali window and tap a wall. Tap it again to flip, recolour or delete it.</li>
<li><b>Floors</b>: pick G, 1, 2 or 3 at the top. Put stairs on the floor below, then build the next floor above them.</li>
<li><b>Roof</b>: drag over your rooms. Choose pitched, hipped, sloping or a flat terrace. Turn changes the direction.</li>
<li><b>Furniture and Garden</b>: tap to place. Tap a placed item, then drag it to move it or use Turn, Copy, Colour and Delete.</li>
<li><b>Camera</b>: one finger turns the view in Look, Doors, Furniture and Garden. In the drawing tools use two fingers to turn and zoom.</li>
<li><b>Walk</b>: the walking button on the right takes you inside. Stairs carry you up.</li>
<li>Your house saves itself in this browser as you build. Use My houses to keep several.</li></ol>`));
  }
  function menuSheet() {
    const box = el('<div class="menu"></div>');
    const items = [
      ['New house', () => newHouseSheet(false)], ['My houses and saving', homesSheet], ['Rename this house', renameSheet], ['Change the land around it', () => newHouseSheet(true)],
      ['Take a photo', photo], ['Picture quality', qualitySheet], ['How to build', helpSheet], ['Credits', credits],
    ];
    for (const [n, f] of items) { const b = el(`<button>${esc(n)}</button>`); b.onclick = f; box.append(b); }
    openSheet('Menu', box);
  }
  function renameSheet() {
    const box = el('<div></div>'), nm = el(`<input class="field" maxlength="40" aria-label="House name">`); nm.value = store.h.name; box.append(nm);
    const ok = el('<button class="big" style="width:100%;margin-top:12px">Save name</button>'); ok.onclick = () => { const v = nm.value.trim(); if (v) store.change(h => { h.name = v; }); sheet.close(); }; box.append(ok);
    openSheet('Rename', box);
  }
  function credits() { openSheet('Credits', el('<div><p class="note">3D with three.js (MIT licence). Text in Schibsted Grotesk (SIL Open Font Licence).</p><p class="note">First Brick is free to play. Your houses stay in your own browser.</p></div>')); }
  function photo() {
    sheet.close(); select(null);
    requestAnimationFrame(() => { W.r.render(W.scene, W.cam); W.canvas.toBlob(b => { if (!b) return toast('This browser would not take the photo.'); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'first-brick.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); toast('Photo saved'); }); });
  }
  $('menu').onclick = menuSheet; $('info').onclick = renameSheet;
  $('undo').onclick = () => store.undo(); $('redo').onclick = () => store.redo();

  // ---------- starting
  function begin() {
    $('title').hidden = true; ['top', 'dock', 'cams'].forEach(i => $(i).hidden = false);
    const h = store.h; W.setSite(h.site, h.w, h.d); W.setTime(h.time ?? 16);
    ui.level = 0; select(null); levels(); setTab(h.walls.length ? 'furn' : 'room'); aim();
    if (!h.walls.length) toast('Your plot is ready. Drag across it to draw your first room.');
  }
  app.walk = walk; app.blocked = blocked; app.begin = begin; app.setTab = setTab; app.tap = tap; app.select = select; app.startWalk = startWalk; app.stopWalk = stopWalk; app.newHouseSheet = newHouseSheet; app.homesSheet = homesSheet; app.menuSheet = menuSheet;

  $('newb').onclick = () => newHouseSheet(false);
  $('homesb').onclick = homesSheet;
  const saved = S.autosaved();
  if (saved) { $('cont').hidden = false; $('cont').onclick = () => { store.load(saved); begin(); }; }
  // the title screen shows an empty plot while the device is measured
  W.setSite(saved ? saved.site : 'flat', saved ? saved.w : 12, saved ? saved.d : 18); W.setTime(16);
  if (saved) { store.h = saved; rebuild(); }
  W.cam.position.set(18, 15, 26); W.ctl.target.set(0, 0, 0);
  $('bar').style.width = '100%';
  setTimeout(() => { $('load').hidden = true; $('title').hidden = false; document.body.classList.add('ready'); }, 150);
  let spin = true; const t0 = performance.now();
  const prevFrame = W.onFrame; W.onFrame = now => { if (spin && !$('title').hidden) { const a = (now - t0) / 9000; W.cam.position.set(Math.sin(a) * 28, 14, Math.cos(a) * 28); W.ctl.target.set(0, 0, 0); W.busy(100); } else spin = false; prevFrame(now); };
  const q = S.get('fb2.q') || 'auto';
  if (q === 'auto') { W.setTier(1); setTimeout(() => W.benchmark(W.mobile ? 3 : 4), 400); } else { W.auto = false; W.setTier(+q); }
  return app;
}

if (typeof window !== 'undefined' && !window.__FB_TEST__) window.FB = start();
