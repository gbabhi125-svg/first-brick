// The game: tools, touch and mouse, selection, walking, menus and saving.
import * as T from 'three';
import { MATS, matsOf, COLOURS, WALLS, OPENINGS, ROOFS, SITES, SIZES, CATS, ITEMS, LEVELS, LEVEL_H, WALL_H, PLINTH, baseY, isDoor, FESTS, LIGHTSETS } from './catalog.js';
import * as S from './state.js';
import { buildHouse, surfaceY } from './house.js';
import { build as describeBuild, EXAMPLES } from './describe.js';
import { World, TIERS } from './world.js';
import { swatch } from './proc.js';
import { sfx, wake, setSound, soundOn, rain } from './sound.js';
import * as Goals from './goals.js';

const $ = id => document.getElementById(id);
const el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let toastT = 0; const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); };

export function start(opts = {}) {
  const W = new World($('c'), opts.renderer);
  setSound(S.get('fb2.snd') !== '0');
  const store = new S.Store(S.newHouse());
  const ui = {
    tab: 'room', level: 0, sel: null, cut: null, top: false, walking: false,
    room: { mode: 'room', m: 'brick_red', f: 'marble', door: 'yes' }, fest: { k: 'diya' }, party: false, shot: false,
    floor: { m: 'marble' }, wall: { k: 'full', m: 'plaster_white', c: 'black' }, door: { k: 'door', c: 'teak' },
    roof: { k: 'gable', m: 'roof_mangalore' }, furn: { cat: 'living', k: 'sofa' }, garden: { k: 'palm' }, paint: { g: 'wall', m: 'plaster_cream' },
  };
  let picks = [], need = false, helper = null;
  const app = { W, store, ui, rebuild: () => rebuild(), get picks() { return picks; } };

  // ---------- rebuilding the 3D house from the data
  function viewOpts() {
    if (ui.film != null) { const st = STAGES[ui.film][0]; return { top: st === 'slab' ? 0 : LEVELS - 1, cut: -1, roofs: LEVELS, stage: st }; }
    if (ui.doll) return { top: ui.level, cut: -1, roofs: 0, noHang: true }; // the roof and the floors above lifted off
    const all = ui.tab === 'view' || ui.walking || ui.party || ui.shot;
    const auto = ui.tab === 'furn' || ui.tab === 'floor';
    const cut = all ? -1 : (ui.cut === null ? auto : ui.cut) ? ui.level : -1;
    return { top: all ? LEVELS - 1 : ui.level, cut, roofs: all ? LEVELS : ui.tab === 'roof' ? ui.level + 1 : ui.level };
  }
  let lastRooms = []; const SPIN = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  let drag = null; // the item being dragged is drawn on its own so the house need not rebuild each frame
  function rebuild() {
    need = false;
    const o = viewOpts(); if (drag) o.skip = drag.id; o.models = W.modelKinds(); o.bevel = W.tier >= 2;
    const r = buildHouse(store.h, o); lastRooms = r.rooms;
    if (o.stage === 'plan' || o.stage === 'shell') { r.roofFaces = []; r.contacts = { blobs: [], bands: [] }; }
    W.setHouse(r.meshes, r.lights); W.setRooms(r.rooms); W.setContacts(r.contacts); W.setModels(r.models); W.setRoofTiles(r.roofFaces); picks = r.picks; showSel(); stats();
  }
  function startDrag(it) {
    drag = { id: it.id, x: it.x, z: it.z, group: new T.Group() };
    const r = buildHouse(store.h, { ...viewOpts(), only: it.id });
    for (const [k, g] of r.meshes) drag.group.add(new T.Mesh(g, W.mat(k, true)));
    W.overlay.add(drag.group); rebuild();
  }
  function endDrag() {
    if (!drag) return; drag.group.traverse(m => m.geometry && m.geometry.dispose()); W.overlay.remove(drag.group); drag = null; rebuild();
  }
  const later = () => { if (!need) { need = true; requestAnimationFrame(rebuild); } };
  let goalT = 0;
  const goals = (extra = {}) => { clearTimeout(goalT); goalT = setTimeout(() => { const f = Goals.check(store.h, extra); if (f.length) { sfx.chime(); toast('Goal reached: ' + f.join(', ')); } }, extra.now ? 0 : 900); };
  store.on(why => { later(); if (why !== 'load') goals(); $('undo').disabled = !store.past.length; $('redo').disabled = !store.future.length; if (why === 'load' || why === 'undo') { if (ui.sel && !S.find(store.h, ui.sel)) select(null); if (W.weather !== (store.h.weather || 'clear')) { W.setWeather(store.h.weather || 'clear'); rain(store.h.weather === 'rain'); } } });
  W.onChange(w => { if (w === 'models') rebuild(); if (w === 'land') W.setSite(store.h.site, store.h.w, store.h.d); if (w === 'materials') { W.setSite(store.h.site, store.h.w, store.h.d); rebuild(); } });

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
  const dragTool = () => !ui.clean && ['room', 'floor', 'wall', 'roof'].includes(ui.tab);
  function setControlsFor(oneFingerFree) {
    W.ctl.touches.ONE = oneFingerFree ? (ui.top ? T.TOUCH.PAN : T.TOUCH.ROTATE) : null;
    W.ctl.touches.TWO = oneFingerFree ? T.TOUCH.DOLLY_PAN : T.TOUCH.DOLLY_ROTATE;
    W.ctl.mouseButtons.LEFT = oneFingerFree ? (ui.top ? T.MOUSE.PAN : T.MOUSE.ROTATE) : null;
    W.ctl.mouseButtons.RIGHT = dragTool() ? T.MOUSE.ROTATE : T.MOUSE.PAN;
  }
  // runs before the camera controls see the press
  document.addEventListener('pointerdown', e => {
    wake(); if (e.target === W.canvas) { ui.dollSpin = false; if (rendering) endRender(); } if ($('title').hidden && store.h.weather === 'rain') rain(true);
    if (e.target !== W.canvas || ui.walking) return;
    pointers.set(e.pointerId, e);
    if (pointers.size > 1 || e.button > 0) { if (g) { if (g.grab) { endDrag(); store.h = JSON.parse(g.before); rebuild(); } g = null; preview(null); } setControlsFor(!dragTool()); return; }
    let grab = false;
    if (ui.sel && ui.sel.t === 'item') { const p = pickAt(e, p => p.t === 'item'); grab = p && p.id === ui.sel.id; }
    // in the drawing tools, a finger that lands off the plot (on the land or the sky) draws nothing and leaves the view still
    const start = planeHit(e), h0 = store.h, off = !start || start.x < -0.4 || start.z < -0.4 || start.x > h0.w + 0.4 || start.z > h0.d + 0.4;
    const cam = dragTool() && !grab && off;
    setControlsFor(!(dragTool() || grab));
    g = { x: e.clientX, y: e.clientY, t: performance.now(), grab, start, moved: false, cam };
    if (grab) { g.before = JSON.stringify(store.h); const it = S.find(store.h, ui.sel); g.ix = it.x; g.iz = it.z; g.start = planeHit(e, surfaceY(store.h, it.l, it.x, it.z) + 0.1); }
  }, true);
  W.canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, e);
    if (!g || pointers.size > 1) return;
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) g.moved = true;
    if (!g.moved || g.cam) return;
    if (g.grab) return moveGrab(e);
    if (dragTool() && g.start) dragPreview(e);
  });
  const up = e => {
    if (!pointers.has(e.pointerId)) return; pointers.delete(e.pointerId);
    if (pointers.size) return;
    const was = g; g = null; setControlsFor(!dragTool());
    if (!was) return;
    if (was.cam) { if (!was.moved && performance.now() - was.t < 600) tap(e); return; }
    if (was.grab) { endDrag(); if (was.moved) { const now = JSON.stringify(store.h); if (now !== was.before) { store.past.push(was.before); store.future = []; store.emit('edit'); } } return; }
    if (dragTool() && was.start && was.moved) { finishDrag(e, was); preview(null); return; }
    preview(null);
    if (dragTool() && ui.tab === 'floor' && was.start) { const c = cellOf(was.start); if (c.cx >= 0 && c.cz >= 0 && c.cx < store.h.w && c.cz < store.h.d) store.change(h => { S.paintRect(h, ui.level, c.cx, c.cz, c.cx, c.cz, ui.floor.m === 'erase' ? null : ui.floor.m); }); return; }
    if (!was.moved && performance.now() - was.t < 600) {
      const now = performance.now(), d2 = lastTap && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y);
      if (lastTap && now - lastTap.t < 330 && d2 < 30 && ['view', 'edit', 'furn', 'garden', 'fest', 'door'].includes(ui.tab)) { lastTap = null; return focusAt(e); }
      lastTap = { t: now, x: e.clientX, y: e.clientY }; tap(e);
    }
  };
  let lastTap = null;
  // double tap: bring that spot to the middle of the view, a little closer
  function focusAt(e) {
    const p = pickAt(e), v = new T.Vector3(), r = rayAt(e);
    let tgt = p && r.intersectBox(p.box, v) ? v.clone() : null;
    if (!tgt) { const q = planeHit(e); if (!q) return; tgt = new T.Vector3(q.x - store.h.w / 2, gy(), q.z - store.h.d / 2); }
    const off = W.cam.position.clone().sub(W.ctl.target); off.setLength(Math.max(5, off.length() * 0.7));
    fly(tgt.clone().add(off), tgt, 420);
  }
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
      if (store.change(h => { S.addWall(h, l, ui.wall.k, ui.wall.m, ...w, K.frame ? ui.wall.c : undefined); })) sfx.wall();
      return;
    }
    const r = was.rect || rectBoxes(cellOf(was.start), cellOf(p));
    if (ui.tab === 'floor') { sfx.tap(); return store.change(h => { S.paintRect(h, l, r.x0, r.z0, r.x1, r.z1, ui.floor.m === 'erase' ? null : ui.floor.m); }); }
    if (ui.tab === 'roof') { sfx.wall(); if (ui.roof.k === 'erase') return store.change(h => { h.roofs = h.roofs.filter(o => !(o.l === l && o.x1 < r.x1 + 1 && o.x2 > r.x0 && o.z1 < r.z1 + 1 && o.z2 > r.z0)); }); return store.change(h => { S.addRoof(h, l, r.x0, r.z0, r.x1, r.z1, ui.roof.k, ui.roof.m); }); }
    if (ui.tab === 'room') {
      const R = ui.room;
      if (R.mode === 'balcony' && l === 0) return toast('Balconies go on an upper floor. Pick 1, 2 or 3 at the top.');
      sfx.wall();
      store.change(h => {
        if (R.mode === 'room') { S.addRoom(h, l, r.x0, r.z0, r.x1, r.z1, 'full', R.m, R.f); if (R.door === 'yes') S.frontDoor(h, l, r.x0, r.x1 + 1, r.z1 + 1); }
        else if (R.mode === 'verandah') S.addVerandah(h, l, r.x0, r.z0, r.x1, r.z1, R.f, R.p || 'woodpost', R.r || 'roof_mangalore');
        else if (R.mode === 'balcony') S.addBalcony(h, l, r.x0, r.z0, r.x1, r.z1, R.f);
        else if (R.mode === 'courtyard') S.addCourtyard(h, l, r.x0, r.z0, r.x1, r.z1, R.f);
      });
    }
  }

  // ---------- taps
  function tap(e) {
    const l = ui.level, h = store.h;
    if (ui.party || ui.shot) return;
    if (!$('dock').classList.contains('min') && (ui.tab === 'view' || ui.clean) && small()) foldDock(true);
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
      sfx.place();
      select({ t: 'open', id: o.id }); return;
    }
    if (ui.tab === 'furn' || ui.tab === 'garden' || ui.tab === 'fest') {
      const p = planeHit(e); if (!p || p.x < 0 || p.z < 0 || p.x > h.w || p.z > h.d) return toast('Tap inside your plot.');
      const wx = p.x - h.w / 2, wz = p.z - h.d / 2;
      const under = picks.filter(q => q.t === 'item' && levelOf(q) === l && wx >= q.box.min.x - 0.05 && wx <= q.box.max.x + 0.05 && wz >= q.box.min.z - 0.05 && wz <= q.box.max.z + 0.05)
        .sort((a, b) => (a.box.max.x - a.box.min.x) * (a.box.max.z - a.box.min.z) - (b.box.max.x - b.box.min.x) * (b.box.max.z - b.box.min.z))[0];
      if (under && !ITEMS[S.find(h, under).k].flat) return select({ t: 'item', id: under.id });
      const k = ui.tab === 'furn' ? ui.furn.k : ui.tab === 'fest' ? ui.fest.k : ui.garden.k, d = ITEMS[k];
      if (d.stair && l >= LEVELS - 1) return toast('Stairs go up from a lower floor.');
      const y = surfaceY(h, l, p.x, p.z), q = planeHit(e, y);
      const it = store.change(h2 => S.addItem(h2, k, l, q ? q.x : p.x, q ? q.z : p.z, ITEMS[k].stair ? 0 : facing()));
      if (it) { sfx.place(); select({ t: 'item', id: it.id }); }
      return;
    }
    if (ui.tab === 'paint') { sfx.tap(); return paint(e); }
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
  $('adel').onclick = () => { store.change(h => S.removeThing(h, ui.sel)); sfx.remove(); select(null); };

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
    fest: '<path d="M3 15h18c-1 4-5 6-9 6s-8-2-9-6zM12 3c2.4 3 2.4 6 0 9-2.4-3-2.4-6 0-9z"/>',
    edit: '<path d="m4 4 7 17 2-7 7-2z"/>',
  };
  const TABS = [['room', 'Rooms'], ['floor', 'Floor'], ['wall', 'Walls'], ['door', 'Doors'], ['roof', 'Roof'], ['furn', 'Furniture'], ['garden', 'Garden'], ['fest', 'Festive'], ['paint', 'Paint'], ['edit', 'Edit'], ['view', 'Look']];
  const HINT = {
    room: { room: 'Drag across the plot to draw a room. You get the floor and four walls.', verandah: 'Drag along a wall of your house to add a verandah with pillars and a sloping roof.', balcony: 'On an upper floor, drag out from a wall to add a balcony with a railing.', courtyard: 'Drag inside your house for an open courtyard with pillars and a tulsi katte.' },
    floor: 'Drag to lay floor. Pick Erase to take it up.', wall: 'Drag along the grid to build a wall. Use two fingers to turn and zoom.', door: 'Tap a wall to put the door or window there. Tap one to select it.',
    roof: 'Drag over the rooms to roof them. Turn a selected roof to change its direction.',
    fest: 'Pick a festival to decorate the whole house. Tap the plot to place lamps and rangoli.', furn: 'Tap the floor to place it. Tap something you placed to move, turn or delete it.',
    garden: 'Tap anywhere on your plot to plant or place it.', paint: 'Pick a colour, then tap a wall, floor, roof or piece of furniture.', edit: 'Tap anything to select it. Drag a selected item to move it. Double tap to look closer.',
    view: 'Drag to look around, pinch to zoom. Slide the sun to see it at night.',
  };
  function tabs() {
    const N = $('tabs'); N.innerHTML = '';
    for (const [id, n] of TABS) { const b = el(`<button aria-current="${ui.tab === id ? 'page' : 'false'}"><svg viewBox="0 0 24 24">${ICON[id]}</svg>${n}</button>`); b.onclick = () => { if (ui.tab === id) return foldDock(!$('dock').classList.contains('min')); setTab(id); }; N.append(b); }
  }
  // the options panel folds down to just the tabs, so the house can fill the screen
  const small = () => (innerHeight || 800) < 900 || (innerWidth || 1000) < 700;
  function foldDock(min) {
    $('dock').classList.toggle('min', !!min); $('dockh').setAttribute('aria-expanded', String(!min));
    requestAnimationFrame(() => document.documentElement.style.setProperty('--dock', $('dock').offsetHeight + 'px'));
  }
  // Dollhouse view: roof and upper floors lifted off, studio light on a clean backdrop, turning slowly until you touch it
  function dollhouse(on) {
    if (on && ui.tab !== 'view') { ui.tab = 'view'; tabs(); }
    if (on && ui.party) celebrate(false);
    if (!on) { leaveDoll(); aim(); return; }
    ui.doll = true; ui.dollSpin = true; W.setStudio(true); rebuild(); options();
    ['dock', 'cams'].forEach(i => $(i).hidden = true); $('dbar').hidden = false; $('dtime').value = W.time; clockDoll();
    const h = store.h, R = Math.max(h.w, h.d), t = new T.Vector3(0, gy() + 0.6, 0);
    fly(t.clone().add(new T.Vector3(R * 0.5, R * 0.88, R * 0.78)), t, 700);
    toast(store.h.walls.some(w => w.l > 0) ? 'Pick a floor at the top to look inside it.' : 'Drag to turn it, pinch to look closer.');
  }
  // ---------- watch it being built: plan, slab, walls, roof, finish, home. Hold the button to build the next part
  const STAGES = [
    ['plan', 'From the plans', 'to your home', 'Your house, drawn from its plan.'],
    ['slab', 'The slab', 'is poured', 'A concrete plinth and floor, ready for the walls.'],
    ['frame', 'The walls', 'go up', 'Brick walls, with gaps left for the doors and windows.'],
    ['shell', 'The roof', 'goes on', 'Concrete and rafters close the house in.'],
    ['finish', 'Plaster', 'and tile', 'Your colours, floors, glass and roof tiles.'],
    ['home', 'Welcome', 'home', 'Furniture, garden and lights. Ready to move in.'],
  ];
  function buildFilm(on) {
    if (!on) { leaveFilm(); aim(); return; }
    if (ui.doll) leaveDoll(); if (ui.party) celebrate(false); if (ui.shot) shotMode(false);
    if (ui.tab !== 'view') { ui.tab = 'view'; tabs(); }
    select(null); ui.dollSpin = true; ['dock', 'cams', 'top'].forEach(i => $(i).hidden = true); $('bbar').hidden = false;
    const h = store.h, R = Math.max(h.w, h.d), t = new T.Vector3(0, 1, 0);
    fly(t.clone().add(new T.Vector3(-R * 0.75, R * 0.7, R * 1.05)), t, 700);
    filmTo(0);
  }
  function filmTo(i) {
    ui.film = i; const [st, a, b, sub] = STAGES[i];
    W.setStage(st === 'home' ? null : st); rebuild();
    $('bstep').textContent = `${String(i + 1).padStart(2, '0')} of ${String(STAGES.length).padStart(2, '0')}`; $('bt1').textContent = a; $('bt2').textContent = b; $('bsub').textContent = sub;
    $('bhold').querySelector('span').textContent = i === STAGES.length - 1 ? 'Look inside' : 'Hold to build'; $('bprev').hidden = i === 0;
    const c = W.canvas; c.classList.remove('fadein'); void c.offsetWidth; c.classList.add('fadein'); if (i) sfx.place && sfx.place();
  }
  function leaveFilm() {
    if (ui.film == null) return;
    ui.film = null; ui.dollSpin = false; W.setStage(null); $('bbar').hidden = true; ['dock', 'cams', 'top'].forEach(i => $(i).hidden = false); rebuild(); options();
  }
  const filmNext = () => { if (ui.film == null) return; if (ui.film < STAGES.length - 1) filmTo(ui.film + 1); else { leaveFilm(); dollhouse(true); } };
  { const b = $('bhold'); let t0 = 0, raf = 0;
    const tick = () => { const f = Math.min(1, (performance.now() - t0) / 650); b.style.setProperty('--p', f * 360 + 'deg'); if (f >= 1) { stop(); filmNext(); } else raf = requestAnimationFrame(tick); };
    const stop = () => { globalThis.cancelAnimationFrame(raf); raf = 0; t0 = 0; b.style.setProperty('--p', '0deg'); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); ui.dollSpin = false; t0 = performance.now(); raf = requestAnimationFrame(tick); });
    b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
    b.addEventListener('click', e => { if (e.detail === 0) filmNext(); }); // keyboard
  }
  $('bprev').onclick = () => { if (ui.film > 0) filmTo(ui.film - 1); }; $('bdone').onclick = () => buildFilm(false);
  function leaveDoll() {
    if (!ui.doll) return;
    ui.doll = false; ui.dollSpin = false; $('dbar').hidden = true; ['dock', 'cams'].forEach(i => $(i).hidden = false);
    W.setStudio(false); W.setTime(store.h.time ?? 16); rebuild(); options();
  }
  const clockDoll = () => { const t = +$('dtime').value, hh = Math.floor(t), mm = Math.round((t - hh) * 60); $('dclock').textContent = `Light at ${(hh + 11) % 12 + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; };
  $('dtime').oninput = () => { clockDoll(); W.setTime(+$('dtime').value); };
  $('dwalk').onclick = () => startWalk(); $('drender').onclick = () => renderPic(); $('ddone').onclick = () => { leaveDoll(); aim(); };

  // ---------- Render: a still picture traced with real bouncing light, a few seconds, then saved
  let rendering = false, hidByRender = [];
  async function renderPic() {
    if (rendering || W.pt) return;
    if (!W.canRender()) { toast(W.mobile ? 'Render needs Balanced quality or higher on a phone. You can change it in Look, Quality.' : 'Render needs the Light quality level or higher. You can change it in Look, Quality.'); return; }
    rendering = true; select(null); ui.dollSpin = false; W.overlay.visible = false;
    hidByRender = ['dbar', 'shot', 'dock', 'cams', 'top'].filter(i => !$(i).hidden); hidByRender.forEach(i => $(i).hidden = true);
    $('rbar').hidden = false; $('rstop').hidden = false; $('rback').hidden = true; $('rtxt').textContent = 'Getting the light ready';
    let out = null, failed = false;
    try { out = await W.renderStill((f, n, comp) => { $('rtxt').textContent = comp || f === 0 ? 'Getting the light ready' : `Tracing the light, ${Math.round(f * 100)}%`; }); }
    catch (e) { failed = true; console.warn('render', e); }
    if (!out) { endRender(); if (failed) toast('This device could not trace the picture. Photo mode still works.'); return; }
    const x = out.getContext('2d'); if (x && ui.shot && $('scap').getAttribute('aria-pressed') === 'true') caption(x, out.width, out.height);
    out.toBlob(b => { if (b) showPhoto(b); }, 'image/jpeg', 0.95);
    $('rtxt').textContent = 'Your picture is ready'; $('rstop').hidden = true; $('rback').hidden = false;
    goals({ photo: true, now: true });
  }
  function endRender() {
    W.stopRender(); W.overlay.visible = true; rendering = false; $('rbar').hidden = true;
    hidByRender.forEach(i => $(i).hidden = false); hidByRender = [];
  }
  $('rstop').onclick = endRender; $('rback').onclick = endRender; $('srender').onclick = () => renderPic();
  function setTab(id) {
    if (ui.doll && id !== 'view') leaveDoll();
    if (ui.film != null && id !== 'view') leaveFilm();
    foldDock(id === 'view' && small());
    ui.tab = id; ui.cut = null; W.ambient = id === 'view'; W.dirty(); if (id !== 'edit' && id !== 'view' && id !== 'furn' && id !== 'garden' && id !== 'door') select(null);
    tabs(); options(); setControlsFor(!dragTool()); drawGrid(); rebuild(); $('cut').setAttribute('aria-pressed', String(viewOpts().cut >= 0));
  }
  const sw = k => {
    const d = MATS[k]; if (!d) return `background:${COLOURS[k] || k}`;
    if (d.t && d.t.startsWith('p_')) { const u = swatch(d.t); return u ? `background:${d.c} url(${u}) center/cover` : `background:${d.c}`; }
    return d.t ? `background:${d.c} url(tex/${d.t}.webp?v=3) center/180%` : `background:${d.c}`;
  };
  function row(label, items, value, set) {
    const r = el(`<div class="row"><div class="scroll"><span class="lab">${esc(label)}</span></div></div>`), sc = r.lastChild;
    for (const [id, n, swatch] of items) { const b = el(`<button class="chip" aria-pressed="${id === value}">${swatch ? `<i style="${swatch}"></i>` : ''}${esc(n)}</button>`); b.onclick = () => { set(id); options(); if (ui.tab === 'view' && small()) setTimeout(() => foldDock(true), 350); }; sc.append(b); }
    return r;
  }
  const matItems = gname => matsOf(gname).map(k => [k, MATS[k].n, sw(k)]);
  const colItems = () => Object.keys(COLOURS).map(k => [k, k[0].toUpperCase() + k.slice(1), sw(k)]);
  function options() {
    const O = $('opts'); O.innerHTML = '';
    const t = ui.tab;
    if (t === 'room') {
      const R = ui.room;
      const add = row('Add', [['room', 'Room'], ['verandah', 'Verandah'], ['balcony', 'Balcony'], ['courtyard', 'Courtyard']], R.mode, v => R.mode = v);
      if (R.mode === 'room') { const b = el(`<button class="chip" aria-pressed="${R.door === 'yes'}">With a front door</button>`); b.onclick = () => { R.door = R.door === 'yes' ? 'no' : 'yes'; options(); }; add.lastChild.append(b); }
      O.append(add);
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
    } else if (t === 'fest') {
      const F = store.h.fest, FD = FESTS[F.f] || FESTS.diwali;
      const flip = k => store.change(h => { h.fest[k] = !h.fest[k]; if (k !== 'on' && h.fest[k]) h.fest.on = true; });
      const fr = row('Festival', Object.entries(FESTS).map(([k, v]) => [k, v.n]), F.f, v => store.change(h => { h.fest.f = v; h.fest.on = true; ui.fest.k = FESTS[v].items[0]; }));
      const cel = el(`<button class="chip hot">${ui.party ? 'Stop the celebration' : 'Celebrate tonight'}</button>`); cel.onclick = () => celebrate(!ui.party); fr.lastChild.firstChild.after(cel);
      O.append(fr);
      const tg = el(`<div class="row"><div class="scroll"><span class="lab">Decorate</span></div></div>`), sc = tg.lastChild;
      const door = { toran: 'Toran on doors', wreath: 'Wreath on doors', flowers: 'Flowers on doors', lantern: 'Lanterns on doors' }[FD.door];
      const side = { diyas: 'Diyas by doors', cane: 'Sugarcane by doors', lamps: 'Lamps by doors', fanous: 'Lanterns by doors', stars: 'Gifts by doors' }[FD.side];
      for (const [k, n] of [['on', F.on ? 'Decorations on' : 'Decorations off'], ['lights', 'String lights'], ['door', door], ['side', side]]) {
        const b = el(`<button class="chip" aria-pressed="${k === 'on' ? F.on : F.on && F[k]}">${esc(n)}</button>`); b.onclick = () => { flip(k); sfx.tap(); options(); }; sc.append(b);
      }
      O.append(tg);
      O.append(row('Lights', Object.entries(LIGHTSETS).map(([k, v]) => [k, v.n, sw(((v.pal || FD.pal)[0]))]), F.pal, v => store.change(h => { h.fest.pal = v; h.fest.on = true; h.fest.lights = true; })));
      const mine = [...FD.items, ...Object.keys(ITEMS).filter(k => ITEMS[k].cat === 'fest' && !FD.items.includes(k))];
      if (!mine.includes(ui.fest.k)) ui.fest.k = mine[0];
      O.append(row('Place', mine.map(k => [k, ITEMS[k].n]), ui.fest.k, v => ui.fest.k = v));
    } else if (t === 'edit') {
      const fl = ui.level ? 'floor ' + ui.level : 'ground floor';
      O.append(row('This floor', [['up', ui.level + 1 < LEVELS ? 'Copy it to the floor above' : 'This is the top floor'], ['clear', 'Clear ' + fl]], null, v => {
        if (v === 'up') { if (ui.level + 1 >= LEVELS) return; if (store.change(h => S.copyFloorUp(h, ui.level))) { sfx.wall(); ui.level++; levels(); drawGrid(); rebuild(); aim(true); toast('Copied up. Roofs moved to the new top floor. Add stairs below to reach it.'); } else toast('There is nothing on this floor to copy.'); }
        else if (store.change(h => S.clearFloor(h, ui.level))) { sfx.remove(); select(null); toast('Cleared. Undo brings it back.'); }
      }));
    } else if (t === 'paint') {
      const P = ui.paint;
      O.append(row('Paint', [['wall', 'Walls'], ['floor', 'Floors'], ['roof', 'Roofs'], ['colour', 'Furniture and frames']], P.g, v => { P.g = v; P.m = v === 'colour' ? 'teak' : matsOf(v)[0]; }));
      O.append(row('Colour', P.g === 'colour' ? colItems() : P.g === 'floor' ? [...matItems('floor'), ...matItems('ground')] : matItems(P.g), P.m, v => P.m = v));
    } else if (t === 'view') {
      const r = el(`<div class="row"><div class="time"><span class="lab" style="padding:0">Time</span><span id="clock"></span><input type="range" min="5" max="21" step="0.25" aria-label="Time of day"></div></div>`);
      const inp = r.querySelector('input'); inp.value = store.h.time; const show = () => { const t = +inp.value, hh = Math.floor(t), mm = Math.round((t - hh) * 60); r.querySelector('#clock').textContent = `${(hh + 11) % 12 + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`; };
      inp.oninput = () => { show(); W.setTime(+inp.value); store.h.time = +inp.value; }; inp.onchange = () => store.emit('time'); show();
      O.append(r);
      O.append(row('Weather', [['clear', 'Clear'], ['cloudy', 'Cloudy'], ['rain', 'Monsoon rain']], store.h.weather, v => setWeather(v)));
      O.append(row('Quality', [['auto', 'Auto'], ...TIERS.map((q, i) => [String(i), q.n])], S.get('fb2.q') || 'auto', v => setQuality(v)));
      O.append(row('Show', [['party', ui.party ? 'Stop the celebration' : 'Celebrate tonight'], ['day', playing ? 'Stop the time-lapse' : 'Play the whole day'], ['doll', ui.doll ? 'Leave the dollhouse view' : 'Dollhouse view'], ['film', 'Watch it being built'], ['render', 'Render a picture'], ['shot', 'Photo mode'], ['walk', 'Walk inside']], null, v => v === 'party' ? celebrate(!ui.party) : v === 'day' ? playDay() : v === 'doll' ? dollhouse(!ui.doll) : v === 'render' ? renderPic() : v === 'film' ? buildFilm(true) : v === 'shot' ? shotMode(true) : startWalk()));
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
  // ---------- the knob in the rail: drag to turn and tilt (to move, in drone view). It eases in and out, so a pull is gentle.
  const pad = { tx: 0, ty: 0, vx: 0, vy: 0, id: null, zoom: 0, last: 0 }, orbit = $('orbit'), padKnob = orbit.querySelector('i');
  const curve = v => Math.sign(v) * Math.pow(Math.max(0, Math.abs(v) - 0.12) / 0.88, 1.8);
  const padAt = e => { const r = orbit.getBoundingClientRect(), R = 22; let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; const m = Math.hypot(dx, dy); if (m > R) { dx *= R / m; dy *= R / m; } pad.tx = curve(dx / R); pad.ty = curve(dy / R); padKnob.style.transform = `translate(${dx * 0.45}px,${dy * 0.45}px)`; W.busy(300); };
  orbit.addEventListener('pointerdown', e => { e.preventDefault(); wake(); pad.id = e.pointerId; orbit.setPointerCapture && orbit.setPointerCapture(e.pointerId); orbit.classList.add('on'); padAt(e); });
  orbit.addEventListener('pointermove', e => { if (e.pointerId === pad.id) padAt(e); });
  const padEnd = e => { if (e.pointerId !== pad.id) return; pad.id = null; pad.tx = pad.ty = 0; padKnob.style.transform = ''; orbit.classList.remove('on'); W.busy(600); };
  orbit.addEventListener('pointerup', padEnd); orbit.addEventListener('pointercancel', padEnd);
  for (const [id, dir] of [['zin', -1], ['zout', 1]]) {
    const b = $(id), stop = () => { pad.zoom = 0; };
    b.addEventListener('pointerdown', e => { e.preventDefault(); wake(); pad.zoom = dir; W.busy(300); });
    b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoomBy(dir > 0 ? 1.25 : 0.8); } });
  }
  // four small arrows: hold to slide the house that way on the screen (the view moves the other way)
  for (const [id, ax, ay] of [['mup', 0, -1], ['mdown', 0, 1], ['mleft', -1, 0], ['mright', 1, 0]]) {
    const b = $(id), stop = () => { pad.ax = 0; pad.ay = 0; };
    b.addEventListener('pointerdown', e => { e.preventDefault(); wake(); pad.ax = ax; pad.ay = ay; W.busy(300); });
    b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nudge(ax, ay); } });
  }
  function slideDirs() {
    const fwd = new T.Vector3(); W.cam.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-6) { fwd.set(0, 1, 0).applyQuaternion(W.cam.quaternion); fwd.y = 0; } fwd.normalize();
    return [new T.Vector3(-fwd.z, 0, fwd.x), fwd];
  }
  function slideBy(dx, dy) { // dx, dy in metres on screen: right and up
    const [right, fwd] = slideDirs(), R = Math.max(store.h.w, store.h.d) / 2 + 25;
    const mv = new T.Vector3().addScaledVector(right, -dx).addScaledVector(fwd, -dy), t = W.ctl.target.clone().add(mv);
    t.x = S.clamp(t.x, -R, R); t.z = S.clamp(t.z, -R, R); mv.subVectors(t, W.ctl.target);
    W.ctl.target.add(mv); W.cam.position.add(mv); W.ctl.update(); W.dirty();
  }
  function nudge(ax, ay) { const d = W.cam.position.distanceTo(W.ctl.target) * 0.12; slideBy(ax * d, -ay * d); }
  $('home').onclick = () => { if (ui.walking) return; setTop(false); aim(); };
  $('dockh').onclick = () => foldDock(!$('dock').classList.contains('min'));
  $('moreb').onclick = () => { const m = $('more'); m.hidden = !m.hidden; $('moreb').setAttribute('aria-expanded', String(!m.hidden)); $('moreb').setAttribute('aria-pressed', String(!m.hidden)); };
  // one tap hides every button for a clear view of the house; the small eye brings them back
  function clean(on) { ui.clean = on; document.body.classList.toggle('clean', on); setControlsFor(!dragTool()); if (on) { select(null); toast('Clear view. Tap the eye to bring the buttons back.'); } W.dirty(); }
  $('hideui').onclick = () => clean(true); $('showui').onclick = () => clean(false);
  const sph = new T.Spherical();
  function zoomBy(k) { const d = W.cam.position.clone().sub(W.ctl.target); d.setLength(S.clamp(d.length() * k, W.ctl.minDistance, W.ctl.maxDistance)); W.cam.position.copy(W.ctl.target).add(d); W.ctl.update(); W.dirty(); }
  function padFrame(now) {
    const dt = Math.min(0.05, (now - (pad.last || now)) / 1000); pad.last = now;
    let kx = 0, ky = 0, kz = 0;
    if (!ui.walking && !ui.party && keys.size && document.activeElement && document.activeElement.tagName !== 'INPUT') {
      kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0); ky = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0);
      kz = (keys.has('-') || keys.has('_') ? 1 : 0) - (keys.has('=') || keys.has('+') ? 1 : 0);
    }
    // ease toward the target speed, so starting and stopping are smooth
    const ease = Math.min(1, dt * 5);
    pad.vx += ((pad.tx || kx * 0.6) - pad.vx) * ease; pad.vy += ((pad.ty || ky * 0.6) - pad.vy) * ease; pad.vz = (pad.vz || 0) + (((pad.zoom || kz) * 1) - (pad.vz || 0)) * Math.min(1, dt * 8);
    pad.sx = (pad.sx || 0) + ((pad.ax || 0) - (pad.sx || 0)) * ease; pad.sy = (pad.sy || 0) + ((pad.ay || 0) - (pad.sy || 0)) * ease;
    if (Math.abs(pad.sx) < 0.002 && Math.abs(pad.sy) < 0.002) pad.sx = pad.sy = 0;
    if (!ui.walking && (pad.sx || pad.sy)) { const sp = W.cam.position.distanceTo(W.ctl.target) * 0.28 * dt; slideBy(pad.sx * sp, -pad.sy * sp); W.busy(150); }
    if (Math.abs(pad.vx) < 0.002 && Math.abs(pad.vy) < 0.002 && Math.abs(pad.vz) < 0.002) { pad.vx = pad.vy = pad.vz = 0; return; }
    if (ui.walking) return;
    const off = W.cam.position.clone().sub(W.ctl.target);
    if (ui.top) { // drone view: the knob slides the view over the land
      const fwd = new T.Vector3(); W.cam.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize();
      const right = new T.Vector3(-fwd.z, 0, fwd.x), sp = off.length() * 0.5 * dt, R = Math.max(store.h.w, store.h.d) / 2 + 25;
      const t = W.ctl.target.clone().addScaledVector(right, pad.vx * sp).addScaledVector(fwd, -pad.vy * sp); t.x = S.clamp(t.x, -R, R); t.z = S.clamp(t.z, -R, R); W.ctl.target.copy(t);
    } else { sph.setFromVector3(off); sph.theta -= pad.vx * 0.9 * dt; sph.phi = S.clamp(sph.phi + pad.vy * 0.75 * dt, 0.001, W.ctl.maxPolarAngle); off.setFromSpherical(sph); }
    if (pad.vz) off.setLength(S.clamp(off.length() * Math.exp(pad.vz * 1.1 * dt), W.ctl.minDistance, W.ctl.maxDistance));
    W.cam.position.copy(W.ctl.target).add(off); W.ctl.update(); W.busy(150);
  }
  // drone view: straight down from above; one finger and the knob then slide the view instead of turning it
  function setTop(on, flyTo = true) {
    ui.top = on; $('topv').setAttribute('aria-pressed', String(on)); orbit.classList.toggle('pan', on);
    orbit.setAttribute('aria-label', on ? 'Drag to move over the land' : 'Drag to turn and tilt the view'); setControlsFor(!dragTool());
    if (!flyTo) return;
    const t = W.ctl.target.clone(), R = Math.max(store.h.w, store.h.d);
    if (on) { t.y = gy(); fly(t.clone().add(new T.Vector3(0, R * 1.5 + 6, 0.001)), t); toast('Drone view. Slide one finger to move, pinch to zoom.'); }
    else fly(t.clone().add(new T.Vector3(R * 0.9, R * 0.95, R * 1.25)), t);
  }
  $('topv').onclick = () => setTop(!ui.top);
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
    if (ui.party) celebrate(false);
    if (ui.doll) leaveDoll(); if (ui.film != null) leaveFilm();
    if (ui.shot) shotMode(false);
    ui.walking = true; select(null); $('walk').hidden = false; ['dock', 'cams', 'top'].forEach(i => $(i).hidden = true); W.ctl.enabled = false;
    const h = store.h; walk.pos = new T.Vector3(0, 0, h.d / 2 + 3); walk.y = groundAt(0, walk.pos.z, 0); walk.yaw = walk.tyaw = 0; walk.pitch = walk.tpitch = -0.05; walk.vel = new T.Vector2(); walk.phase = 0; walk.saved = [W.cam.position.clone(), W.ctl.target.clone()];
    W.cam.fov = 70; W.cam.updateProjectionMatrix(); drawGrid(); rebuild(); walk.last = performance.now(); roomTabs();
  }
  // rooms named by what is in them, to step straight into
  function roomList() {
    const h = store.h, count = {}, out = [], order = ['Living room', 'Dining', 'Kitchen', 'Bedroom', 'Kids room', 'Study', 'Pooja room', 'Bathroom', 'Utility', 'Room'];
    for (const r of lastRooms) {
      const [x, , z, n, cells, l] = r; if (!cells) continue;
      const ks = new Set(h.items.filter(i => i.l === l && cells.has(S.key(Math.floor(i.x), Math.floor(i.z)))).map(i => i.k)), has = (...a) => a.some(k => ks.has(k));
      const nm = has('bed', 'bed1') ? 'Bedroom' : has('bunk') ? 'Kids room' : has('stove', 'sink', 'counter', 'fridge', 'hood') ? 'Kitchen' : has('toilet', 'shower', 'tub', 'basin') ? 'Bathroom' : has('mandir') ? 'Pooja room' : has('dining4', 'dining6') ? 'Dining' : has('sofa', 'tv', 'diwan', 'armchair', 'piano', 'swingchair') ? 'Living room' : has('desk') ? 'Study' : has('washer') ? 'Utility' : 'Room';
      count[nm] = (count[nm] || 0) + 1; out.push({ nm, x, z, l, n });
    }
    out.sort((a, b) => a.l - b.l || order.indexOf(a.nm) - order.indexOf(b.nm) || b.n - a.n);
    const seen = {};
    out.forEach(o => { seen[o.nm] = (seen[o.nm] || 0) + 1; o.name = count[o.nm] > 1 ? `${o.nm} ${seen[o.nm]}` : o.nm; if (o.l > 0 && store.h.walls.some(w => w.l > 0)) o.name += o.l === 1 ? ', upstairs' : `, floor ${o.l}`; });
    return out;
  }
  function roomTabs() {
    const box = $('wrooms'); box.innerHTML = ''; const list = roomList(); box.hidden = !list.length;
    list.forEach(o => { const b = el(`<button>${o.name}</button>`); b.onclick = () => { goRoom(o); box.querySelectorAll('button').forEach(x => x.removeAttribute('aria-pressed')); b.setAttribute('aria-pressed', 'true'); }; box.append(b); });
  }
  function goRoom(o) {
    const len = Math.hypot(o.x, o.z), ax = len > 0.5 ? o.x / len : 0, az = len > 0.5 ? o.z / len : -1, back = Math.min(1.3, Math.sqrt(o.n) * 0.38);
    walk.pos.set(o.x - ax * back, 0, o.z - az * back); walk.y = groundAt(walk.pos.x, walk.pos.z, baseY(o.l) + (o.l ? 0.3 : 1));
    walk.yaw = walk.tyaw = Math.atan2(-ax, -az); walk.pitch = walk.tpitch = -0.1; if (walk.vel) walk.vel.set(0, 0); W.busy(400);
    $('walkhint').hidden = true;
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
  function moveStick(e) { const r = stick.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, m0 = Math.min(1, Math.hypot(dx, dy) / 50), m = m0 < 0.12 ? 0 : (m0 - 0.12) / 0.88, a = Math.atan2(dy, dx); walk.v.set(Math.cos(a) * m, Math.sin(a) * m); knob.style.transform = `translate(${Math.cos(a) * m * 34}px,${Math.sin(a) * m * 34}px)`; }
  W.canvas.addEventListener('pointerdown', e => { if (ui.walking && e.pointerId !== walk.stick) walk.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  W.canvas.addEventListener('pointermove', e => { if (!ui.walking || !walk.look || e.pointerId !== walk.look.id) return; walk.tyaw = (walk.tyaw ?? walk.yaw) - (e.clientX - walk.look.x) * 0.0045; walk.tpitch = S.clamp((walk.tpitch ?? walk.pitch) - (e.clientY - walk.look.y) * 0.0035, -1.1, 0.9); walk.look.x = e.clientX; walk.look.y = e.clientY; W.busy(200); });
  const endLook = e => { if (walk.look && e.pointerId === walk.look.id) walk.look = null; };
  W.canvas.addEventListener('pointerup', endLook); W.canvas.addEventListener('pointercancel', endLook);
  const keys = new Set();
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys.add(e.key.toLowerCase()); if (!ui.walking && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? store.redo() : store.undo(); } if (!ui.walking && (e.key === 'Delete' || e.key === 'Backspace') && ui.sel) $('adel').click(); });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  W.onFrame = now => {
    if (anim) anim(now);
    if (timeAnim) timeAnim(now);
    padFrame(now);
    if (ui.top && !anim) { sph.setFromVector3(W.cam.position.clone().sub(W.ctl.target)); if (sph.phi > 0.45) setTop(false, false); }
    if ((ui.doll || ui.film != null) && ui.dollSpin && !anim && !pointers.size && !W.pt) { const dt = Math.min(0.05, (now - (walk.spin || now)) / 1000), d = SPIN.copy(W.cam.position).sub(W.ctl.target); walk.spin = now; d.applyAxisAngle(UP, dt * 0.1); W.cam.position.copy(W.ctl.target).add(d); W.ctl.update(); W.busy(100); } else walk.spin = 0;
    if (ui.party && !ui.shot && !anim && !pointers.size && !ui.walking) { const dt = Math.min(0.05, (now - (walk.spin || now)) / 1000), d = W.cam.position.clone().sub(W.ctl.target); d.applyAxisAngle(new T.Vector3(0, 1, 0), dt * 0.07); W.cam.position.copy(W.ctl.target).add(d); }
    walk.spin = now;
    if (!ui.walking) return;
    const dt = Math.min(0.05, (now - walk.last) / 1000); walk.last = now;
    let fx = walk.v.x, fz = walk.v.y;
    if (keys.has('w') || keys.has('arrowup')) fz -= 1; if (keys.has('s') || keys.has('arrowdown')) fz += 1; if (keys.has('a') || keys.has('arrowleft')) fx -= 1; if (keys.has('d') || keys.has('arrowright')) fx += 1;
    // smooth: the view turns toward where you dragged, and steps speed up and slow down gently
    const lk = Math.min(1, dt * 14); walk.yaw += ((walk.tyaw ?? walk.yaw) - walk.yaw) * lk; walk.pitch += ((walk.tpitch ?? walk.pitch) - walk.pitch) * lk;
    const fm = Math.hypot(fx, fz), run = fm > 0.95 && walk.stick != null ? 1.5 : 1; if (fm > 1) { fx /= fm; fz /= fm; }
    walk.vel = walk.vel || new T.Vector2(); const vk = Math.min(1, dt * 7); walk.vel.x += (fx * 2.2 * run - walk.vel.x) * vk; walk.vel.y += (fz * 2.2 * run - walk.vel.y) * vk;
    if (Math.abs(walk.vel.x) < 0.01 && Math.abs(walk.vel.y) < 0.01 && !fm) walk.vel.set(0, 0);
    fx = walk.vel.x; fz = walk.vel.y;
    const sp = dt, c = Math.cos(walk.yaw), s = Math.sin(walk.yaw);
    const mx = (fx * c + fz * s) * sp, mz = (-fx * s + fz * c) * sp, p = walk.pos;
    if (mx && !blocked(p.x + mx + Math.sign(mx) * 0.1, p.z, walk.y)) p.x += mx;
    if (mz && !blocked(p.x, p.z + mz + Math.sign(mz) * 0.1, walk.y)) p.z += mz;
    const R = Math.max(store.h.w, store.h.d) / 2 + 20; p.x = S.clamp(p.x, -R, R); p.z = S.clamp(p.z, -R, R);
    const gyv = groundAt(p.x, p.z, walk.y); walk.y += (gyv - walk.y) * Math.min(1, dt * 12);
    const speed = Math.hypot(fx, fz); walk.phase = (walk.phase || 0) + speed * dt * 4.2;
    const bob = Math.sin(walk.phase * 2) * 0.03 * Math.min(1, speed / 2), sway = Math.sin(walk.phase) * 0.006 * Math.min(1, speed / 2);
    W.cam.position.set(p.x, walk.y + 1.6 + bob, p.z);
    W.cam.rotation.set(walk.pitch, walk.yaw, sway, 'YXZ');
    if (fx || fz || Math.abs((walk.tyaw ?? walk.yaw) - walk.yaw) > 0.001 || Math.abs((walk.tpitch ?? walk.pitch) - walk.pitch) > 0.001) W.busy(150);
  };

  // ---------- weather and the whole day as a time-lapse
  function setWeather(v) { store.change(h => { h.weather = v; }, 'weather'); W.setWeather(v); rain(v === 'rain'); if (v === 'rain') toast('Monsoon rain. Thunder now and then.'); }
  W.onThunder = () => sfx.thunder();
  let playing = false;
  function playDay() {
    if (playing) { playing = false; timeAnim = null; options(); return; }
    playing = true; const back = W.time; timeTo(5, 900);
    const step = () => { if (!playing) return; if (timeAnim) return requestAnimationFrame(step); if (W.time < 20.9) { timeTo(21, 22000); requestAnimationFrame(step); } else { playing = false; timeTo(back, 1500); options(); } };
    setTimeout(() => requestAnimationFrame(step), 950); options();
  }

  // ---------- celebrating: night falls, lights twinkle, fireworks and flower pots
  let timeAnim = null, partyPrev = 16;
  function timeTo(t1, ms = 1500) {
    const t0 = W.time, s0 = performance.now();
    timeAnim = n => { const k = Math.min(1, (n - s0) / ms), e = k * k * (3 - 2 * k); W.setTime(t0 + (t1 - t0) * e); if (k >= 1) { timeAnim = null; store.h.time = t1; } };
    W.busy(ms + 120);
  }
  function celebrate(on) {
    if (on === ui.party) return;
    const h = store.h, FD = FESTS[h.fest.f] || FESTS.diwali;
    ui.party = on;
    if (on) {
      if (ui.walking) stopWalk();
      if (!h.fest.on) store.change(h2 => { h2.fest.on = true; });
      partyPrev = W.time; select(null);
      ['dock', 'top'].forEach(i => $(i).hidden = true); $('party').hidden = false; $('ptitle').textContent = FD.greet;
      drawGrid(); rebuild(); timeTo(19.7);
      const R = Math.max(h.w, h.d), top = picks.reduce((m, p) => Math.max(m, p.box.max.y), 3), fz = h.d / 2 - 0.6;
      fly(new T.Vector3(R * 0.85, top * 0.45 + 3.5, R * 1.65 + 6), new T.Vector3(0, top * 0.55 + 4, 0), 1200);
      const fountains = [-1, 1].map(sd => { const gx = h.w / 2 + sd * h.w / 4; return new T.Vector3(sd * h.w / 4, surfaceY(h, 0, gx, h.d - 0.6), fz); });
      W.celebrate(true, { colours: FD.sky, centre: new T.Vector3(0, 0, 0), span: R, top, fountains, onBoom: k => k === 'launch' ? sfx.launch() : sfx.boom(k) });
      sfx.bell(); goals({ party: true, now: true });
    } else {
      W.celebrate(false); $('party').hidden = true; ['dock', 'top'].forEach(i => $(i).hidden = false);
      timeTo(partyPrev); drawGrid(); rebuild();
    }
    options();
  }
  $('partyb').onclick = () => celebrate(!ui.party); $('pstop').onclick = () => celebrate(false); $('pshot').onclick = () => shotMode(true);

  // ---------- photo mode: no buttons in the way, any time of day, an optional caption
  function shotMode(on) {
    ui.shot = on; select(null);
    if (on) { ['dock', 'top', 'cams', 'party'].forEach(i => $(i).hidden = true); $('shot').hidden = false; $('stime').value = W.time; clockShot(); }
    else { $('shot').hidden = true; $('cams').hidden = false; if (ui.party) $('party').hidden = false; else ['dock', 'top'].forEach(i => $(i).hidden = false); }
    drawGrid(); rebuild();
  }
  const clockShot = () => { const t = +$('stime').value, hh = Math.floor(t), mm = Math.round((t - hh) * 60); $('sclock').textContent = `${(hh + 11) % 12 + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`; };
  $('stime').oninput = () => { clockShot(); W.setTime(+$('stime').value); store.h.time = +$('stime').value; };
  $('photob').onclick = () => shotMode(true); $('sclose').onclick = () => shotMode(false);
  $('scap').onclick = () => { const b = $('scap'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); };
  $('snap').onclick = capture;
  function capture() {
    sfx.shutter(); const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    const r = W.r, cw = W.canvas.clientWidth || innerWidth, ch = W.canvas.clientHeight || innerHeight;
    const pr = Math.min(3, Math.max(r.getPixelRatio ? r.getPixelRatio() : 1, 2048 / Math.max(cw, ch)));
    W.overlay.visible = false; W.resize(pr); W.draw();
    const out = document.createElement('canvas'); out.width = W.canvas.width; out.height = W.canvas.height;
    const x = out.getContext && out.getContext('2d');
    if (x) x.drawImage(W.canvas, 0, 0);
    W.overlay.visible = true; W.resize(); W.dirty();
    const src = x ? out : W.canvas;
    if (x && $('scap').getAttribute('aria-pressed') === 'true') caption(x, out.width, out.height);
    src.toBlob(b => { if (!b) return toast('This browser would not take the photo.'); showPhoto(b); }, 'image/jpeg', 0.92);
    goals({ photo: true, now: true });
  }
  function caption(x, w, h) {
    const g = x.createLinearGradient(0, h * 0.7, 0, h); g.addColorStop(0, 'rgba(10,8,6,0)'); g.addColorStop(1, 'rgba(10,8,6,.7)'); x.fillStyle = g; x.fillRect(0, h * 0.7, w, h * 0.3);
    const u = Math.min(w, h) / 100, F = store.h.fest, fest = F && F.on ? (FESTS[F.f] || FESTS.diwali).greet + '  ·  ' : '';
    x.fillStyle = '#ffffff'; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = u;
    x.font = `800 ${Math.round(u * 6.5)}px "Schibsted Grotesk", system-ui, sans-serif`; x.fillText(store.h.name, u * 5, h - u * 10);
    x.font = `600 ${Math.round(u * 2.8)}px "Schibsted Grotesk", system-ui, sans-serif`; x.fillText(fest + 'Built in First Brick', u * 5, h - u * 5);
  }
  function showPhoto(b) {
    const url = URL.createObjectURL(b), file = typeof File === 'function' ? new File([b], 'first-brick.jpg', { type: 'image/jpeg' }) : null;
    const box = el(`<div><img src="${url}" alt="Your photo" style="width:100%;border-radius:10px;display:block"><div style="display:flex;gap:8px;margin-top:12px"><button class="big" style="flex:1">Save</button><button class="sec" style="flex:1;background:var(--fill);color:var(--ink)">Share</button></div></div>`);
    const [save, share] = box.querySelectorAll('button');
    save.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = (store.h.name || 'first-brick').replace(/[^\w -]/g, '') + '.jpg'; a.click(); toast('Photo saved'); };
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) share.onclick = () => navigator.share({ files: [file], title: store.h.name }).catch(() => {}); else share.hidden = true;
    openSheet('Your photo', box);
  }
  // a small picture of the house for the list of saved houses
  function thumb() {
    try {
      W.overlay.visible = false; W.draw(); W.overlay.visible = true; W.dirty();
      const c = document.createElement('canvas'); c.width = 240; c.height = 150; const x = c.getContext('2d'); if (!x) return undefined;
      const sw2 = W.canvas.width, sh2 = W.canvas.height, k = Math.max(240 / sw2, 150 / sh2), w = 240 / k, hh = 150 / k;
      x.drawImage(W.canvas, (sw2 - w) / 2, (sh2 - hh) / 2, w, hh, 0, 0, 240, 150); return c.toDataURL('image/jpeg', 0.72);
    } catch { return undefined; }
  }
  function goalsSheet() {
    const d = Goals.done(), box = el(`<div><p class="note">${d.size} of ${Goals.GOALS.length} done. Goals count across all your houses.</p><div class="list goals"></div></div>`), L = box.querySelector('.goals');
    for (const [id, n, t] of Goals.GOALS) L.append(el(`<div class="${d.has(id) ? 'got' : ''}"><b aria-hidden="true">${d.has(id) ? '✓' : ''}</b><span>${esc(n)}<small>${esc(t)}</small></span></div>`));
    openSheet('Goals', box);
  }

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
      if (!changeOnly) {
        const ways = el('<div class="ways"><button aria-pressed="true"><strong>Build it myself</strong><span>Start with empty land and place every wall and chair</span></button><button aria-pressed="false"><strong>Describe it</strong><span>Type the home you want and it gets built for you</span></button></div>');
        ways.lastChild.onclick = () => describeSheet(); box.append(ways);
      }
      box.append(el('<h3>Where do you want to build?</h3>'));
      const pick = el('<div class="pick"></div>');
      for (const [k, v] of Object.entries(SITES)) { const b = el(`<button aria-pressed="${k === site}"><b style="background:linear-gradient(160deg,${v.g},${k === 'beach' ? '#4aa3cf' : k === 'river' || k === 'lake' ? '#3f8fbf' : k === 'estate' ? '#2f5a22' : k === 'city' ? '#c9c4b8' : k === 'hill' ? '#3d6b2f' : k === 'himalaya' ? '#4b6a4a' : '#a7c46a'})"></b><strong>${esc(v.n)}</strong><span>${esc(v.d)}</span></button>`); b.onclick = () => { site = k; draw(); }; pick.append(b); }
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
  // type the home you want; describe.js reads the words and builds it, then everything stays editable
  function describeSheet(text = '') {
    const box = el('<div></div>');
    box.append(el('<p class="note" style="margin-top:0">Say what kind of home, how many bedrooms and bathrooms, which rooms, the style, colours, furniture, the place (beach, hills, Himalayas, village, city) and any festival.</p>'));
    const ta = el('<textarea class="field" maxlength="600" aria-label="Describe your home" placeholder="A 3BHK Kerala style house with a pooja room, a verandah and a car, near the beach"></textarea>'); ta.value = text; box.append(ta);
    box.append(el('<h3>Or try one of these</h3>'));
    const ex = el('<div class="list"></div>'); EXAMPLES.forEach(t => { const b = el(`<div><span>${esc(t)}</span><button>Use</button></div>`); b.querySelector('button').onclick = () => { ta.value = t; ta.focus(); }; ex.append(b); }); box.append(ex);
    const go = el('<button class="big" style="width:100%;margin-top:14px">Build my home</button>');
    go.onclick = () => {
      const t = ta.value.trim(); if (!t) { toast('Type a few words about your home first.'); ta.focus(); return; }
      let r; try { r = describeBuild(t); } catch (err) { console.error(err); toast('Something went wrong building that. Try saying it another way.'); return; }
      store.load(r.h); begin(); setTab('view'); sfx.chime();
      const done = el('<div></div>'); done.append(el('<p style="margin:0 0 6px">Here is what I built. Everything is yours to change: move, recolour or delete any piece.</p>'));
      const ul = el('<ul class="said"></ul>'); r.said.forEach(s => ul.append(el(`<li>${esc(s)}</li>`))); done.append(ul);
      const row2 = el('<div style="display:flex;gap:8px;flex-wrap:wrap"></div>'), ok = el('<button class="big">Show me</button>'), again = el('<button class="sec">Change the words</button>'), walkIn = el('<button class="sec">Walk inside</button>');
      ok.onclick = () => { sheet.close(); buildFilm(true); }; again.onclick = () => describeSheet(t); walkIn.onclick = () => { sheet.close(); startWalk(); };
      row2.append(ok, walkIn, again); done.append(row2); openSheet('Your home is ready', done);
    };
    box.append(go);
    openSheet('Describe your dream home', box); setTimeout(() => ta.focus && ta.focus(), 50);
  }
  function homesSheet() {
    const box = el('<div></div>'), list = S.slots();
    const save = el('<button class="big" style="width:100%">Save this house</button>');
    save.onclick = () => { if (S.saveSlot(store.h, thumb())) { sfx.chime(); toast('Saved as ' + store.h.name); } else toast('Saving is blocked in this browser.'); homesSheet(); };
    if (!$('title').hidden) save.hidden = true;
    box.append(save);
    box.append(el(`<h3>${list.length ? 'Saved houses' : 'No saved houses yet'}</h3>`));
    const L = el('<div class="list"></div>');
    for (const s of list) {
      const r = el(`<div>${s.pic ? `<img class="thumb" alt="" src="${esc(s.pic)}">` : ''}<span>${esc(s.name)}</span><button>Open</button><button>Delete</button></div>`);
      const bt = r.querySelectorAll('button'); r.children[s.pic ? 2 : 1].onclick = () => { if (!S.valid(s.data)) return toast('That save could not be read.'); store.load(JSON.parse(JSON.stringify(s.data))); begin(); sheet.close(); };
      bt[1].onclick = () => { S.deleteSlot(s.name); homesSheet(); };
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

  function setQuality(k) {
    S.put('fb2.q', k);
    if (k === 'auto') { W.lock = false; W.setTier(W.mobile ? 0 : 1); W.benchmark(W.mobile ? 2 : 4).then(() => { if (ui.tab === 'view') options(); }); }
    else { W.auto = false; W.setTier(+k); toast(TIERS[+k].n + (+k >= 3 ? ': glow, moving leaves and water, warm lamps at night' : +k === 0 ? ': fastest' : '')); }
  }
  function qualitySheet() {
    const box = el('<div></div>'), cur = S.get('fb2.q') || 'auto';
    box.append(el(`<p class="note">Showing: ${TIERS[W.tier].n}. Auto starts light and goes sharper when your device keeps up${W.dropped ? '. It stepped down once because things got slow.' : '.'}</p>`));
    const r = el('<div class="scroll" style="padding:0;flex-wrap:wrap"></div>');
    [['auto', 'Auto'], ...TIERS.map((t, i) => [String(i), t.n])].forEach(([k, n]) => { const b = el(`<button class="chip" aria-pressed="${k === cur}">${n}</button>`); b.onclick = () => { S.put('fb2.q', k); if (k === 'auto') { W.lock = false; W.setTier(W.mobile ? 0 : 1); W.benchmark(W.mobile ? 2 : 4).then(() => qualitySheet()); } else { W.auto = false; W.setTier(+k); } qualitySheet(); }; r.append(b); });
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
<li><b>Camera</b>: in the slim bar on the right, hold the four small arrows to slide the house up, down, left or right on the screen. Pinch to zoom, or use + and −. The small knob there turns and tilts gently. The drone button looks straight down; then one finger slides the view. The house button resets it.</li>
<li><b>Walk</b>: the walking button on the right takes you inside. Stairs carry you up.</li>
<li><b>Festive</b>: pick Diwali, Christmas, Sankranti, Onam or Eid. String lights, a toran or wreath and lamps go on every outside wall and door. Tap the plot to add diyas, rangoli, kandils and more.</li>
<li><b>Celebrate</b>: the sparkle button turns the evening on, with fireworks and flower pots. Take a photo while it lasts.</li>
<li><b>Photo mode</b>: the camera button hides the buttons, lets you pick the time of day, and saves a picture with your house's name.</li>
<li><b>Edit</b>: copy a whole floor to the one above, or clear a floor. Double tap anywhere to look closer.</li>
<li>Your house saves itself in this browser as you build. Use My houses to keep several.</li></ol>`));
  }
  function menuSheet() {
    const box = el('<div class="menu"></div>');
    const items = [
      ['New house', () => newHouseSheet(false)], ['Describe a new home', () => describeSheet()], ['My houses and saving', homesSheet], ['Rename this house', renameSheet], ['Change the land around it', () => newHouseSheet(true)],
      ['Photo mode', () => { sheet.close(); shotMode(true); }], ['Celebrate tonight', () => { sheet.close(); celebrate(true); }],
      [`Goals (${Goals.done().size} of ${Goals.GOALS.length})`, goalsSheet], ['Picture quality', qualitySheet], [`Sound: ${soundOn() ? 'on' : 'off'}`, () => { setSound(!soundOn()); S.put('fb2.snd', soundOn() ? '1' : '0'); menuSheet(); }],
      ['How to build', helpSheet], ['Credits', credits],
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
  $('menu').onclick = menuSheet; $('info').onclick = renameSheet;
  $('undo').onclick = () => { if (store.undo()) sfx.undo(); }; $('redo').onclick = () => { if (store.redo()) sfx.undo(); };

  // ---------- starting
  function begin() {
    $('title').hidden = true; ['top', 'dock', 'cams'].forEach(i => $(i).hidden = false);
    const h = store.h; W.setSite(h.site, h.w, h.d); W.setWeather(h.weather || 'clear'); W.setTime(h.time ?? 16); rain(h.weather === 'rain');
    ui.level = 0; select(null); levels(); setTab(h.walls.length ? 'furn' : 'room'); aim();
    if (!h.walls.length) toast('Your plot is ready. Drag across it to draw your first room.');
  }
  app.walk = walk; app.blocked = blocked; app.begin = begin; app.setTab = setTab; app.tap = tap; app.select = select; app.startWalk = startWalk; app.stopWalk = stopWalk; app.newHouseSheet = newHouseSheet; app.describeSheet = describeSheet; app.homesSheet = homesSheet; app.menuSheet = menuSheet;

  $('newb').onclick = () => newHouseSheet(false);
  $('descb').onclick = () => describeSheet();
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
  if (q === 'auto') { W.setTier(W.mobile ? 0 : 1); setTimeout(() => W.benchmark(W.mobile ? 2 : 4), 600); } else { W.auto = false; W.setTier(+q); }
  return app;
}

if (typeof window !== 'undefined' && !window.__FB_TEST__) window.FB = start();
