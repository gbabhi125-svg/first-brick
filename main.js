import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as P from './plan.js';
import { S, W, D, NF, OUT, X, Z, FB, TYPES, PAINT, FLOORS, own, inn, room } from './plan.js';
import { U, M, tex, patch, build, house, makeMaterials, restyle, ROOF, WALLS, FRAMES } from './build.js';
import { KIT, CATS, F, models, make, makeFurnitureMaterials, furnish, furnishAll, footprint, roomAt, yOf } from './kit.js';
import * as V from './view.js';
import { cam, scene, light, lamps, pic, cv, R, phone } from './view.js';

const $ = i => document.getElementById(i), el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const Q = new URLSearchParams(location.search);

// ---- load, with real progress
const TEX = ['brick_red', 'brick_buff', 'brick_char', 'brick_white', 'brick_n', 'roof_slate', 'roof_clay', 'roof_green', 'slate_n', 'oak', 'oak_n', 'walnut', 'timber', 'timber_n', 'veneer', 'herring', 'herring_n', 'marble', 'marble_green', 'onyx', 'paving', 'paving_n', 'concrete', 'plaster_n', 'fabric_n', 'water_n', 'grass', 'grass_n', 'soil', 'rug_cream', 'rug_green', 'rug_rust', 'render', 'render_n', 'laterite', 'laterite_n', 'roof_mangalore', 'mangalore_n', 'athangudi', 'rangoli', 'leaf_palm'];
const TREES = ['oak', 'ash', 'aspen', 'bush'], GLB = ['sofa', 'armchair', 'plant', 'pouf', 'flowers', 'chair'];
let done = 0; const total = TEX.length + TREES.length * 3 + GLB.length, tick = () => { done++; $('bar').style.width = done / total * 100 + '%'; };
const ltex = n => new Promise((ok, no) => new T.TextureLoader().load(`tex/${n}.webp`, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (!/_n$/.test(n)) t.colorSpace = T.SRGBColorSpace; tick(); ok(t); }, undefined, () => no(Error('texture ' + n))));
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer; // models travel as text so every viewer can load them
async function load() {
  const got = r => { if (!r.ok) throw Error(r.url); return r; };
  const bm = self.createImageBitmap; try { self.createImageBitmap = undefined; } catch { }
  const gl = new GLTFLoader(); try { self.createImageBitmap = bm; } catch { }
  await Promise.all([...TEX.map(async n => { tex[n] = await ltex(n); }),
  ...TREES.map(async n => { const [h, l, k] = await Promise.all([fetch(`tree_${n}.json`).then(got).then(r => r.json()), ltex('leaf_' + n), ltex('bark_' + n)]); tick(); V.makeSpecies(n, h.head, bytes(h.data), l, k); }),
  ...GLB.map(async n => {
    const j = await fetch(`model_${n}.json`).then(got).then(r => r.json()); self.createImageBitmap = undefined; const g = await gl.parseAsync(bytes(j.data), ''); tick(); const o = g.scene; o.updateMatrixWorld(true);
    o.traverse(m => { if (!m.isMesh) return; const a = m.material, s = new T.MeshStandardMaterial({ name: a.name, color: a.color, map: a.map, normalMap: a.normalMap, roughness: a.roughness, metalness: a.metalness, roughnessMap: a.roughnessMap, metalnessMap: a.metalnessMap, aoMap: a.aoMap, alphaTest: a.alphaTest, side: a.side, transparent: a.transparent, opacity: a.opacity, envMapIntensity: .6 }); if (a.normalScale) s.normalScale.copy(a.normalScale); if (/GlassAlpha/.test(a.name)) { s.transparent = true; s.opacity = .25; s.name = 'glass'; } if (/velvet|navy/i.test(a.name) && n === 'sofa') s.color.set('#2c4a48'); if (/silk/.test(a.name)) s.color.set('#8a5a3a'); m.material = s; }); models[n] = o;
  })]);
  self.createImageBitmap = bm; V.makePalm(tex.leaf_palm);
}

// ---- the game being played: null is the free house builder; others are in their own files
let game = null;

// ---- furniture in the scene
const items = new T.Group(); scene.add(items, house.root); const mesh = new Map();
const seenMat = new Set(); const inner = o => o.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial && !seenMat.has(m.material) && !F[m.material.name]) { seenMat.add(m.material); patch(m.material, { inner: true }); } });
function place(i, g) { g.position.set(i.x, yOf(i), i.z); g.rotation.y = i.r; }
function syncItems() {
  const live = new Set(S.items.map(i => i.id)); for (const [id, g] of mesh) if (!live.has(id)) { items.remove(g); mesh.delete(id); }
  for (const i of S.items) { let g = mesh.get(i.id); if (g && g.userData.i.k !== i.k) { items.remove(g); g = null; } if (!g) { g = make(i.k, V.leafItem); if (!KIT[i.k].leaf) inner(g); g.userData.i = i; mesh.set(i.id, g); items.add(g); } g.userData.i = i; place(i, g); }
  showLevel();
}
let landed = ''; const refresh = (o = {}) => { if (landed !== S.site) { landed = S.site; V.shapeLand(); V.plantTrees(); } build(); syncItems(); V.makeYard(); if (o.grass !== false) V.makeGrass(); applyBuild(); labels(); money(); stale(); };

// ---- view levels: OUT is the whole house, otherwise that floor with the lid off
let level = OUT; const cut = new Float32Array(18).fill(9); let cutTarget = new Float32Array(18).fill(9), planView = false;
function showLevel() {
  const top = P.topFloor(); if (level < OUT && level > top) level = top;
  house.g.forEach((g, i) => { g.visible = level === OUT || i <= level; }); const doll = level < OUT;
  for (const [, g] of mesh) { const i = g.userData.i, k = KIT[i.k]; g.visible = k.out || level === OUT || i.f === level; }
  for (const g of house.g) g.children.forEach(m => { if (m.name === 'ceil') m.castShadow = !doll; });
  U.uIn.value.set(...(light.inside ? [.62, .22] : doll ? [.92, .55] : [.42, .5]));
  aimLamps(); game?.vis?.(); stale();
}
function cutaway() {
  const c = cutTarget; c.fill(9); if (level < OUT && !walk.on) { const a = level * 6, dx = cam.position.x - ctl.target.x, dz = cam.position.z - ctl.target.z, l = Math.hypot(dx, dz) || 1, s = [dx / l, -dx / l, dz / l, -dz / l]; const flat = cam.position.y - ctl.target.y > l * 4; for (let i = 0; i < 4; i++) c[a + i] = planView || flat ? .95 : s[i] > .3 ? .14 : 2.76; c[a + 4] = planView || flat ? .95 : Math.abs(dz) > Math.abs(dx) ? 1.05 : 2.1; c[a + 5] = planView || flat ? .95 : Math.abs(dx) > Math.abs(dz) ? 1.05 : 2.1; }
  let mv = false; for (let i = 0; i < 18; i++) { const d = c[i] - cut[i]; if (Math.abs(d) > .005) { cut[i] += d * .16; if (Math.abs(d) > 5) cut[i] = c[i] > 5 ? Math.min(cut[i] + 1, 3.2) : Math.min(cut[i], 3); if (c[i] > 5 && cut[i] >= 3.1) cut[i] = 9; mv = true; } else cut[i] = c[i]; }
  if (mv) { U.uCut.value.set(cut); stale(); }
}
function aimLamps() {
  const L = house.lights.filter(l => level === OUT || l.f === level).map(l => ({ x: l.x, y: l.y, z: l.z, a: Math.min(l.a, 22), c: '#ffbe80', d: 7.5, k: 1 })), fires = S.items.filter(i => KIT[i.k].fire && (level === OUT || i.f === level || KIT[i.k].out)).map(i => ({ x: i.x, y: yOf(i) + .75, z: i.z, a: 12, c: '#ff8b42', d: 6, k: .75, fire: 1 }));
  const p = walk.on ? walk.p : ctl.target; L.sort((a, b) => walk.on ? Math.hypot(a.x - p.x, a.z - p.z) + Math.abs(a.y - cam.position.y) * 4 - Math.hypot(b.x - p.x, b.z - p.z) - Math.abs(b.y - cam.position.y) * 4 : (level === OUT ? b.z * .6 + b.a * .2 - a.z * .6 - a.a * .2 : b.a - a.a));
  const all = [...fires.slice(0, 2), ...L].slice(0, lamps.length); lamps.forEach((l, i) => { const q = all[i]; if (!q) { l.userData.b = 0; l.intensity = 0; return; } l.position.set(q.x, q.y, q.z); l.color.set(q.c); l.distance = q.d; l.userData.b = (5 + q.a * .62) * q.k; l.userData.fire = q.fire; }); lampPower();
}
const lampPower = () => { const on = !game?.noLamps && (built.done || built.s >= LAST - 1) ? 1 : 0; lamps.forEach(l => l.intensity = (l.userData.b || 0) * on * (l.userData.fire ? .5 + light.lit * .5 : light.lit * (level === OUT && !walk.on ? 1.05 : 1)) * (walk.on ? .8 : 1)); };

// ---- camera
const ctl = new OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = .09; ctl.maxPolarAngle = 1.53; ctl.minDistance = 4; ctl.maxDistance = 58; ctl.rotateSpeed = .62; ctl.zoomSpeed = .9; ctl.target.set(0, 3, 0);
let still = 0, held = false, fly = null; const stale = () => { still = 0; }; ctl.addEventListener('change', stale);
const portrait = () => innerWidth / innerHeight < .8;
function go(pos, tgt, ms = 1300, then) { fly = { a: cam.position.clone(), b: pos, c: ctl.target.clone(), d: tgt, t: performance.now(), ms, then }; if (Q.has('lo')) { cam.position.copy(pos); ctl.target.copy(tgt); fly = null; ctl.update(); then?.(); } }
const orbit = (az, el, d, t) => new T.Vector3(t.x + Math.sin(az) * Math.cos(el) * d, t.y + Math.sin(el) * d, t.z + Math.cos(az) * Math.cos(el) * d);
function bounds() { let a = 99, b = -99, c = 99, d = -99; for (let f = 0; f < NF; f++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) if (own(f, x, y)) { a = Math.min(a, x); b = Math.max(b, x + 1); c = Math.min(c, y); d = Math.max(d, y + 1); } return a > b ? { x: 0, z: 0, w: W, d: D } : { x: (X(a) + X(b)) / 2, z: (Z(c) + Z(d)) / 2, w: b - a, d: d - c }; }
const reach = (k, wide) => { const b = bounds(), r = wide || Math.max(b.w, b.d * 1.1, P.topFloor() * 3.2 + 6.5), hf = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect); return r * k / 2 / Math.tan(hf); };
function home(ms) { const b = bounds(), top = P.topFloor(), t = new T.Vector3(b.x, portrait() ? 2.6 + top * .4 : 3 + top * .85, b.z); level = OUT; planView = false; showLevel(); const sx = S.site === 'river' ? [.3, -.012, 1.5] : S.site === 'hill' ? [.62, .0, 1.12] : [.5, portrait() ? .13 : .05, 1]; if (S.site === 'hill') t.y -= .9; if (S.site === 'river') t.y = 1.7 + top * .8; go(orbit(sx[0], sx[1], clamp(reach(portrait() ? 1.75 : 2.05) * sx[2], 16, 56), t), t, ms); }
function overhead(f, plan) { const b = plan ? { x: 0, z: 0, w: W, d: D } : bounds(); level = f; planView = !!plan; showLevel(); const t = new T.Vector3(b.x, FB(f), b.z + (portrait() ? .2 : .4)); go(plan ? orbit(0, 1.5, clamp(reach(1.09, W), 14, 52), t) : orbit(.42, .92, clamp(reach(portrait() ? 1.42 : 1.7), 14, 50), t), t); }

// ---- inside
const walk = { on: false, p: new T.Vector3(), yaw: 0, pitch: 0, f: 0, vx: 0, vz: 0 }, keys = {};
function enter(f, id) {
  const c = P.centre(f, id), t = room(f, id).t; if (!c) return; sel(null); let best = [c.x, c.z, 0], bs = -9; // stand where the longest clear view is
  const st0 = P.stairs(); walk.fl = -1; for (const [x, y] of P.cells(f, id)) { if (st0?.on && t === 'stair' && st0.isVoid(x, y)) continue; const wx = X(x + .5), wz = Z(y + .5); if (blocked(wx, wz, f)) continue; for (let a = 0; a < 6.28; a += .5236) { let d = 0; while (d < 9 && roomAt(f, wx - Math.sin(a) * d, wz - Math.cos(a) * d) && P.TYPES && seeThrough(f, wx, wz, a, d)) d += .4; const n = S.items.filter(i => i.room === id && !KIT[i.k].flat && Math.cos(Math.atan2(-(i.x - wx), -(i.z - wz)) - a) > .62).length, near = S.items.filter(i => i.room === id && KIT[i.k].tall && Math.hypot(i.x - wx, i.z - wz) < 2.1 && Math.cos(Math.atan2(-(i.x - wx), -(i.z - wz)) - a) > .2).length, s = Math.min(d, 6.5) + n * .8 - near * 3.5; if (s > bs) { bs = s; best = [wx, wz, a]; } } }
  walk.on = true; light.inside = !P.open(f, id); walk.f = f; walk.yaw = best[2]; walk.pitch = -.06; walk.p.set(best[0], FB(f), best[1]); level = OUT; ctl.enabled = false; fly = null; V.fovs.h = portrait() ? 56 : 74; V.fovs.v = 50; V.fov(); cam.near = .06; cam.updateProjectionMatrix(); document.body.classList.add('in'); measure(); showLevel(); pose(); hud();
}
const seeThrough = (f, x, z, a, d) => { const x0 = x - Math.sin(a) * d, z0 = z - Math.cos(a) * d, x1 = x0 - Math.sin(a) * .4, z1 = z0 - Math.cos(a) * .4, A = roomAt(f, x0, z0), B = roomAt(f, x1, z1); return A === B || (TYPES[room(f, A)?.t]?.social && TYPES[room(f, B)?.t]?.social); };
function leave() { walk.on = light.inside = false; ctl.enabled = true; V.fovs.h = 44; V.fovs.v = 42; cam.near = .3; V.fov(); document.body.classList.remove('in'); measure(); tab === 'view' && lastLevel < OUT ? overhead(Math.min(lastLevel, P.topFloor())) : home(); }
let lastLevel = OUT;
function pose() { cam.position.set(walk.p.x, walk.p.y + 1.58, walk.p.z); cam.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ'); stale(); }
function blocked(x, z, f, fx, fz) {
  const st = P.stairs(), cx = Math.floor(x - X(0)), cy = Math.floor(z - Z(0)), r = .24;
  for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) {
    for (const [o, x0, z0, x1, z1] of [['h', X(i), Z(j), X(i + 1), Z(j)], ['v', X(i), Z(j), X(i), Z(j + 1)]]) { const a = o === 'h' ? inn(f, i, j - 1) : inn(f, i - 1, j), b = inn(f, i, j); if (a === b || P.PASS[P.kind(f, o, i, j)]) continue; const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1); if (Math.hypot(dx, dz) < r) return true; }
  }
  if (f > 0 && !own(f, cx, cy) && !inn(f - 1, cx, cy)) return true;
  if (f === 0 && S.site !== 'flat' && fx !== undefined) { const at = (a, b) => own(0, Math.floor(a - X(0)), Math.floor(b - Z(0))) ? P.BASE : V.yardY(a, b), y1 = at(x, z), y0 = at(fx, fz); if (Math.abs(y1 - y0) > .5 || (S.site === 'river' && y1 < P.RIVER - .25)) return true; }
  if (st?.on && fx !== undefined) { // on and off the stairs only at the foot and the head
    const px = Math.floor(fx - X(0)), py = Math.floor(fz - Z(0)), a = walk.fl >= 0, b = st.isVoid(cx, cy);
    if (a !== b) { const vx = b ? cx : px, vy = b ? cy : py, ox = b ? px : cx, oy = b ? py : cy, h = b ? st.height(x, z) : st.height(fx, fz), along = st.alongZ ? ox === vx : oy === vy, head = along && (st.alongZ ? oy < vy : ox > vx);
      if (head) { if (b ? f < 1 : h < 2.1) return true; } else if (!st.isFoot(vx, vy) || h > .95 || (b && f >= st.up)) return true; }
  }
  for (const i of S.items) { if (i.f !== f && !KIT[i.k].out) continue; const k = KIT[i.k]; if (k.flat || k.hang || k.leaf === 'oak') continue; if (k.out && f) continue; const [w, d] = footprint(i); const near = (a, b) => Math.abs(a - i.x) < w / 2 + .06 && Math.abs(b - i.z) < d / 2 + .06; if (near(x, z) && !(fx !== undefined && near(fx, fz))) return true; }
  return false;
}
function step(dt) {
  const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + -walk.vz, r = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + walk.vx, tr = (keys.arrowleft ? 1 : 0) - (keys.arrowright ? 1 : 0); if (tr) { walk.yaw += tr * dt * 1.8; pose(); }
  if (Math.abs(f) + Math.abs(r) < .05) return; const sp = 2.5 * dt, s = Math.sin(walk.yaw), c = Math.cos(walk.yaw), dx = (-s * f + c * r) * sp, dz = (-c * f - s * r) * sp, ox = walk.p.x, oz = walk.p.z;
  if (!blocked(walk.p.x + dx, walk.p.z, walk.f, walk.p.x, walk.p.z)) walk.p.x += dx; if (!blocked(walk.p.x, walk.p.z + dz, walk.f, walk.p.x, walk.p.z)) walk.p.z += dz;
  const st = P.stairs(), cx = Math.floor(walk.p.x - X(0)), cy = Math.floor(walk.p.z - Z(0)); let y;
  if (st?.on && st.isVoid(cx, cy)) { const h = st.height(walk.p.x, walk.p.z); if (walk.fl < 0) walk.fl = h > 1.5 ? walk.f - 1 : walk.f; walk.f = h > 1.5 ? walk.fl + 1 : walk.fl; y = FB(walk.fl) + h; }
  else { if (walk.fl >= 0) { walk.f = st.height(ox, oz) > 1.5 ? walk.fl + 1 : walk.fl; walk.fl = -1; } y = own(walk.f, cx, cy) || walk.f ? FB(walk.f) : V.yardY(walk.p.x, walk.p.z); }
  walk.p.y += (y - walk.p.y) * Math.min(1, dt * 12); const id = !!inn(walk.f, cx, cy); if (light.inside !== id) { light.inside = id; showLevel(); } pose(); hud();
}
function hud() { const id = roomAt(walk.f, walk.p.x, walk.p.z), t = id && room(walk.f, id)?.t, deg = Math.round(((-walk.yaw * 180 / Math.PI) % 360 + 360) % 360); $('where').textContent = t ? TYPES[t].n : 'Garden'; $('deg').textContent = deg + '°'; $('needle').style.transform = `rotate(${deg}deg)`; }

// ---- construction
const STAGES = [['Pour the footings', 1.8], ['Lay the ground-floor walls', 6], ['Cast the first floor', 1.8], ['Raise the upper walls', 5], ['Cast the second floor', 1.8], ['Raise the top walls', 4], ['Frame the roof', 2.4], ['Finish the roof', 3.4], ['Fit windows and doors', 2.6], ['Floors, stairs and furniture', 3.2], ['Plant the garden, lights on', 3]], LAST = STAGES.length;
const built = { s: LAST, p: 1, done: true }, act = i => i === 2 || i === 3 ? P.topFloor() > 0 : i === 4 || i === 5 ? P.topFloor() > 1 : true;
function applyBuild() {
  const q = i => built.done || built.s > i ? 1 : built.s === i ? built.p : 0, d = U.uDrop.value, top = P.topFloor();
  U.uCut.value[18] = built.done || built.s > 0 ? 9 : lerp(-.42, P.BASE + .01, q(0)); const rise = v => v >= 1 ? 99 : Math.floor(v * 3.06 / .075 * 8) / 8 * .075;
  U.uRise.value[0] = rise(q(1)); U.uRise.value[1] = top ? rise(q(3)) : 99; U.uRise.value[2] = top > 1 ? rise(q(5)) : 99; d[1] = q(2); d[2] = q(4); d[3] = q(6); d[4] = q(7); for (let f = 0; f < 3; f++) d[6 + f] = q(8) >= 1 ? 1 : clamp(q(8) * (1 + top * .4) - f * .4, 0, 1); d[5] = q(9); d[9] = q(10); U.uLawn.value = q(10);
  const n = S.items.length; let k = 0; for (const i of S.items) { const g = mesh.get(i.id); if (!g) continue; const v = q(KIT[i.k].out ? 10 : 9), t = clamp(v * 2.2 - .2 - (k++ / n), 0, 1), e = t >= 1 ? 1 : 1 - (1 - t) ** 3; g.position.y = yOf(i) + (1 - e) * 1.6; g.scale.setScalar(t <= 0 ? .001 : .55 + .45 * e); }
  for (const g of house.g) g.children.forEach(m => { if (m.name === 'tile') m.castShadow = q(7) > .6; if (m.name === 'timber') m.visible = !built.done || g !== house.g[ROOF] || U.uAge.value > 0; });
  lampPower();
}
const flyN = 110, bricks = new T.InstancedMesh(new T.BoxGeometry(.215, .065, .102), new T.MeshStandardMaterial({ roughness: .9, envMapIntensity: .3 }), flyN), fb = Array.from({ length: flyN }, () => ({ t: 9 })); bricks.castShadow = true; bricks.frustumCulled = false; bricks.count = 0; scene.add(bricks); let spots = [], fi = 0, owe = 0;
const dustN = 220, dp = new Float32Array(dustN * 3).fill(-50), da = new Float32Array(dustN), dv = []; const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); dg.setAttribute('a', new T.BufferAttribute(da, 1)); let di = 0;
const dust = new T.Points(dg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color('#cbb8a2') }, h: { value: 800 } }, vertexShader: 'attribute float a;varying float v;uniform float h;void main(){v=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(200.,(1.4-a)*.42*h/-p.z);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float v;uniform vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c,v*.34*smoothstep(1.,.0,d));}' })); dust.frustumCulled = false; scene.add(dust);
const puff = (x, y, z, n = 1) => { while (n--) { dp.set([x + (Math.random() - .5) * .2, y, z + (Math.random() - .5) * .2], di * 3); da[di] = 1; dv[di] = [(Math.random() - .5) * .7, .15 + Math.random() * .4, (Math.random() - .5) * .7]; di = (di + 1) % dustN; } };
const HUE = { red: ['#8f4431', '#9e5039', '#7e3a2c'], buff: ['#c2a981', '#cfb78f', '#b19a74'], char: ['#403f43', '#4a484b', '#35363a'], white: ['#dad5cb', '#e2ddd3', '#ccc6ba'], slate: ['#454b56', '#3b434e', '#525862'], clay: ['#a4573a', '#b26443', '#934c34'], green: ['#4a5b50', '#54655a', '#3f5045'], mangalore: ['#a2543a', '#b36540', '#8a4530'], laterite: ['#a1552f', '#b0683a', '#8c4530'] }; for (const k of ['lime', 'ochre', 'rose', 'blue']) HUE[k] = ['#b9b2a6', '#a89f92', '#c4beb3'];
function targets() {
  const s = built.s; if (s === 1 || s === 3 || s === 5) { const f = (s - 1) / 2, L = []; for (const r of P.runs(f)) if (!r.a || !r.b) for (const e of P.edgesOf(f, r)) L.push([r.o, X(e[0]), Z(e[1])]); if (!L.length) return null; const e = L[Math.random() * L.length | 0], u = Math.random(), y = FB(f) + Math.min(built.p * 3.06, 3); return { p: new T.Vector3(e[1] + (e[0] === 'h' ? u : 0), y, e[2] + (e[0] === 'h' ? 0 : u)), r: e[0] === 'h' ? 0 : Math.PI / 2, tilt: 0, hue: HUE[S.style.brick] }; }
  if (s === 7 && S.style.pitch === 'pitched') { const b = house.blocks[Math.random() * house.blocks.length | 0], half = (b.z ? b.w : b.d) / 2, side = Math.random() < .5 ? -1 : 1, v = clamp(built.p * 1.1, 0, 1), c = side * half * (1 - v), y = FB(P.topFloor()) + 3.2 + half * .82 * v, a = Math.random(); return { p: b.z ? new T.Vector3((X(b.x0) + X(b.x1)) / 2 + c, y, lerp(Z(b.y0), Z(b.y1), a)) : new T.Vector3(lerp(X(b.x0), X(b.x1), a), y, (Z(b.y0) + Z(b.y1)) / 2 + c), r: b.z ? Math.PI / 2 : 0, tilt: (b.z ? -side : side) * .69, hue: HUE[S.style.roof] }; }
  return null;
}
const m4 = new T.Matrix4(), q4 = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3(), s3 = new T.Vector3(1, 1, 1), col = new T.Color();
function buildTick(dt) {
  let live = false;
  if (held && !built.done) {
    built.p += dt / STAGES[built.s][1] * (Q.has('fast') ? 4 : 1); live = true;
    if (built.p >= 1) { built.s++; while (built.s < LAST && !act(built.s)) built.s++; built.p = 0; thud(); if (built.s >= LAST) finish(); }
    if (!built.done) { applyBuild(); buildUI(); owe += dt * 58; while (owe > 1) { owe--; const t = targets(); if (t) { const b = fb[fi]; b.to = t.p; b.r = t.r; b.tl = t.tilt; b.t = 0; const a = Math.random() * 6.28; b.from = new T.Vector3(t.p.x + Math.cos(a) * 3.4, t.p.y + 1.6 + Math.random() * 2, t.p.z + Math.sin(a) * 3.4); b.sp = [Math.random() * 9 - 4, Math.random() * 9 - 4]; bricks.setColorAt(fi, col.set(t.hue[Math.random() * 3 | 0])); bricks.instanceColor.needsUpdate = true; fi = (fi + 1) % flyN; } } }
    if ([0, 2, 4, 6, 8, 9].includes(built.s) && Math.random() < dt * 7) { knock(); const b = bounds(); puff(b.x + (Math.random() - .5) * b.w, [.2, 0, 3, 0, 6, 0, 6.2, 0, 1, 3][built.s] || .2, b.z + b.d / 2 * (Math.random() - .3) * 2, 2); }
    if (!built.done) shot(dt);
  }
  bricks.count = flyN; fb.forEach((b, i) => { if (b.t < 1) { live = true; b.t += dt * 2.3; const t = Math.min(b.t, 1), e = 1 - (1 - t) ** 2; v3.lerpVectors(b.from, b.to, e); v3.y += Math.sin(t * Math.PI) * .7; q4.setFromEuler(eu.set(b.tl + b.sp[0] * (1 - e), b.r + b.sp[1] * (1 - e), b.sp[0] * .5 * (1 - e), 'YXZ')); bricks.setMatrixAt(i, m4.compose(v3, q4, s3)); if (b.t >= 1) { b.t = 1.5; puff(b.to.x, b.to.y, b.to.z); clink(); } } else if (b.t < 5) { if (b.t < 1.9) { b.t += dt; live = true; } else { b.t = 9; bricks.setMatrixAt(i, m4.makeTranslation(0, -60, 0)); live = true; } } }); bricks.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < dustN; i++) if (da[i] > 0) { live = true; da[i] = Math.max(0, da[i] - dt * 1.15); const v = dv[i]; dp[i * 3] += v[0] * dt; dp[i * 3 + 1] += v[1] * dt; dp[i * 3 + 2] += v[2] * dt; } dg.attributes.position.needsUpdate = dg.attributes.a.needsUpdate = true;
  return live;
}
for (let i = 0; i < flyN; i++) { bricks.setMatrixAt(i, m4.makeTranslation(0, -60, 0)); bricks.setColorAt(i, col.set('#944')); }
// the camera works its way round the site, close to the first bricks and wide for the finished house
const SHOT = [[.75, .5, 1.25, 1], [.62, .1, .62, 1.6], [.2, .55, 1.05, 3], [-.45, .16, .8, 4.6], [-.2, .5, 1.05, 6], [.3, .2, .9, 7.5], [-.7, .42, 1, 5.5], [-.35, .62, 1.02, 6], [.2, .12, .82, 3], [.42, .5, .95, 3], [.5, .15, 1.35, 2.9]];
function shot(dt) { const b = bounds(), a = SHOT[built.s], n = SHOT[Math.min(LAST - 1, built.s + 1)], t = ease(built.p), k = i => lerp(a[i], n[i], t), top = [.62, 1, 1.3][P.topFloor()], tg = new T.Vector3(b.x + Math.sin(k(0)) * (1.4 - k(2)) * 5, k(3) * top, b.z + (1.35 - k(2)) * 5), to = orbit(k(0), k(1), clamp(reach(k(2)), 7, 46), tg), e = 1 - Math.exp(-dt * 2.6); cam.position.lerp(to, Q.has('lo') ? 1 : e); ctl.target.lerp(tg, Q.has('lo') ? 1 : e); }
function startBuild() { sel(null); if (walk.on) leave(); level = OUT; planView = false; showLevel(); Object.assign(built, { s: 0, p: 0, done: false }); applyBuild(); setTab('build'); const b = bounds(), t = new T.Vector3(b.x, 1, b.z); go(orbit(.75, .5, clamp(reach(1.25), 12, 46), t), t, 900); stale(); }
function finish() { Object.assign(built, { s: LAST, p: 1, done: true }); held = false; applyBuild(); buildUI(); chord(); home(2400); toast('Built. The lights are on, go and look inside.'); setTimeout(() => setTab('view'), 700); }

// ---- sound, made on the spot
let ac, nb, mute = false, lastC = 0; const au = () => { if (!ac) try { ac = new (self.AudioContext || self.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { } ac?.resume?.(); };
function hitS(f, q, g, len, lo) { if (!ac || mute) return; const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b).connect(a).connect(ac.destination); s.start(t, Math.random() * .1); s.stop(t + len); if (lo) { const o = ac.createOscillator(), h = ac.createGain(); o.frequency.setValueAtTime(lo, t); o.frequency.exponentialRampToValueAtTime(lo * .5, t + len); h.gain.setValueAtTime(g * .8, t); h.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(h).connect(ac.destination); o.start(t); o.stop(t + len); } }
const clink = () => { const n = performance.now(); if (n - lastC < 45) return; lastC = n; hitS(1500 + Math.random() * 1900, 5, .16, .07, 260 + Math.random() * 80); }, knock = () => hitS(700 + Math.random() * 500, 3, .2, .1, 150), thud = () => hitS(180, 1, .6, .28, 90), chord = () => { if (!ac || mute) return; [261.6, 329.6, 392, 523.3].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .09; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .03); g.gain.exponentialRampToValueAtTime(.0008, t + 1.6); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.7); }); };

// ---- money and briefs (figures are for play)
const RATE = { oak: .02, herring: .05, walnut: .07, marble: .06, oxide: .02, athangudi: .05, kota: .02, concrete: .01 };
function cost() { let c = 0; for (let f = 0; f < NF; f++) { if (!hasAny(f)) continue; for (const v of S.floors[f].own) if (v) c += (P.open(f, v) ? .14 : .3) + RATE[room(f, v).floor]; for (const r of P.runs(f)) for (const e of P.edgesOf(f, r)) c += { glass: .32, slide: .4, win: .14, slot: .1, door: .12, front: .5 }[P.kind(f, r.o, ...e)] || 0; } for (const i of S.items) c += KIT[i.k].p; return c; }
const hasAny = f => S.floors[f]?.own.some(Boolean);
const rs = l => l >= 100 ? '₹' + (l / 100).toFixed(2) + ' Cr' : '₹' + l.toFixed(1) + ' L', rooms = () => S.floors.flatMap((F_, f) => Object.entries(F_.rooms).map(([id, r]) => ({ f, id: +id, t: r.t, a: P.cells(f, +id).length }))), count = (...t) => rooms().filter(r => t.includes(r.t)).length, has = k => S.items.some(i => i.k === k);
const furnished = () => rooms().length > 0 && rooms().filter(r => !['hall', 'stair', 'balcony', 'court', 'veranda'].includes(r.t)).every(r => S.items.some(i => i.room === r.id));
const lit = () => count('bed', 'master', 'living') > 0 && rooms().filter(r => ['bed', 'master', 'living'].includes(r.t)).every(r => P.runs(r.f).some(q => (q.a === r.id || q.b === r.id) && (!q.a || !q.b) && P.edgesOf(r.f, q).some(e => ['win', 'glass', 'slide'].includes(P.kind(r.f, q.o, ...e)))));
const BRIEFS = [
  { n: 'Free build', d: 'No client, no limits.', cap: 0, c: [] },
  { n: 'The first home', d: 'A couple with one child and careful savings.', cap: 40, c: [['Living room and kitchen', () => count('living') && count('kitchen')], ['Two bedrooms', () => count('bed', 'master') >= 2], ['A bathroom', () => count('bath') >= 1], ['Daylight in every bedroom and living room', lit], ['Every room furnished', furnished]] },
  { n: 'Three generations', d: 'Grandparents, parents and two teenagers under one roof.', cap: 135, c: [['Two storeys joined by stairs', () => P.hasFloor(1) && count('stair') >= 2], ['Four bedrooms', () => count('bed', 'master') >= 4], ['A bedroom on the ground floor', () => rooms().some(r => r.f === 0 && ['bed', 'master'].includes(r.t))], ['Two bathrooms', () => count('bath') >= 2], ['A study', () => count('study') >= 1], ['Every room furnished', furnished]] },
  { n: 'Thotti mane', d: 'A Mysuru family wants a house around an open courtyard.', cap: 95, c: [['A courtyard of 9 m² or more', () => rooms().some(r => r.t === 'court' && r.a >= 9)], ['A verandah', () => count('veranda') >= 1], ['A pooja room', () => count('pooja') >= 1], ['Three bedrooms', () => count('bed', 'master') >= 3], ['Tiled, sloping roof', () => S.style.pitch === 'pitched' && ['mangalore', 'clay'].includes(S.style.roof)], ['Every room furnished', furnished]] },
  { n: 'Three levels in the city', d: 'A tight plot, so the only way is up.', cap: 170, c: [['Three storeys', () => P.hasFloor(2)], ['No wider than 9 m', () => bounds().w <= 9 && S.floors[0].own.some(Boolean)], ['Two balconies', () => count('balcony') >= 2], ['Three bedrooms', () => count('bed', 'master') >= 3], ['Three bathrooms', () => count('bath') >= 3], ['Every room furnished', furnished]] },
  { n: 'The weekend villa', d: 'Friends who like to host, outdoors when they can.', cap: 160, c: [['Living room over 25 m²', () => rooms().some(r => r.t === 'living' && r.a > 25)], ['A fire lounge', () => has('lounge')], ['A swimming pool', () => has('pool')], ['Main bedroom over 15 m²', () => rooms().some(r => r.t === 'master' && r.a > 15)], ['Garden fire pit or table', () => has('firepit') || has('outdine')], ['Every room furnished', furnished]] },
];
let won = false; const bar = () => { $('bname').textContent = game.name; $('tick').textContent = game.badge?.() || ''; $('cost').textContent = game.line?.() || ''; $('cost').classList.remove('over'); };
function money() { if (game) { game.money?.(cost()); bar(); return { ok: [], c: cost(), under: true }; } const b = BRIEFS[S.brief] || BRIEFS[0], c = cost(), ok = b.c.map(q => !!q[1]()), all = b.c.length && ok.every(Boolean), under = !b.cap || c <= b.cap; $('cost').textContent = rs(c) + (b.cap ? ' of ' + rs(b.cap) : ''); $('cost').classList.toggle('over', !under); $('bname').textContent = b.n; $('tick').textContent = b.c.length ? ok.filter(Boolean).length + '/' + b.c.length : ''; if (all && under && !won) { won = true; chord(); toast('Brief met, on budget. The family can move in.'); } if (!all || !under) won = false; return { ok, c, under }; }

// ---- save and undo
const past = []; const keep = () => { past.push(P.snapshot()); if (past.length > 40) past.shift(); $('undo').disabled = false; }; let st_;
const slot = () => game ? game.slot : 'firstbrick1', put = (k, v) => { try { localStorage.setItem(k, v); } catch { } }, get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const saveNow = () => { clearTimeout(st_); if (!game) put('firstbrick1', P.snapshot()); else game.save?.(); }, save = () => { clearTimeout(st_); st_ = setTimeout(saveNow, 400); };
const undo = () => { const j = past.pop(); if (!j) return; P.restore(j); $('undo').disabled = !past.length; sel(null); pick = null; refresh(); panel(); save(); };
const did = o => { refresh(o); save(); panel(); };
let tt; function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3400); }

// ---- selected furniture
let picked = null; const ring = new T.LineLoop(new T.BufferGeometry().setFromPoints([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(p => new T.Vector3(p[0], 0, p[1]))), new T.LineBasicMaterial({ color: '#ff5a2c', depthTest: false, transparent: true })); ring.visible = false; ring.renderOrder = 20; scene.add(ring);
function sel(i) { picked = i; ring.visible = !!i; if (i) { const [w, d] = KIT[i.k].s; ring.scale.set(w + .08, 1, d + .08); ring.position.set(i.x, yOf(i) + .06, i.z); ring.rotation.y = i.r; } $('acts').hidden = !i; if (i) { $('aname').textContent = KIT[i.k].n; } stale(); }
const ray = new T.Raycaster(), nd = new T.Vector2(), pl = new T.Plane(new T.Vector3(0, 1, 0), 0);
const cast = e => { nd.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(nd, cam); return ray; };
const ground = (e, y) => { pl.constant = -y; return cast(e).ray.intersectPlane(pl, new T.Vector3()); };
function snap(i) { // turn to face away from a wall it is pushed against
  const k = KIT[i.k]; i.x = Math.round(i.x * 20) / 20; i.z = Math.round(i.z * 20) / 20; if (k.out) return; const cx = Math.floor(i.x - X(0)), cy = Math.floor(i.z - Z(0)), me = own(i.f, cx, cy); if (!me) return; i.room = me; if (!k.wall) return; let b = null;
  for (const [dx, dy, r] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]]) { let n = 0; while (own(i.f, cx + dx * (n + 1), cy + dy * (n + 1)) === me) n++; const w = dx ? X(cx + (dx > 0 ? n + 1 : -n)) : Z(cy + (dy > 0 ? n + 1 : -n)), d = Math.abs(w - (dx ? i.x : i.z)); if (!b || d < b.d) b = { d, r, w, dx, dy }; }
  if (b && b.d < k.s[1] / 2 + .55) { i.r = b.r; const o = k.s[1] / 2 + .14; if (b.dx) i.x = b.w - b.dx * o; else i.z = b.w - b.dy * o; }
}
function addItem(k) { if (game?.canAdd && !game.canAdd(k)) return;
  keep(); const d = KIT[k], p = new T.Vector3(); let e = { clientX: innerWidth / 2, clientY: innerHeight * .42 }; if (d.out && level < OUT) { level = OUT; home(900); } const q = ground(e, d.out ? 0 : FB(level === OUT ? 0 : level)) || p; const i = { id: S.n++, k, f: d.out ? 0 : level === OUT ? 0 : level, x: clamp(q.x, -15, 15), z: clamp(q.z, -9, 14), r: 0, room: 0 };
  if (d.out) { const b = bounds(); if (Math.abs(i.x - b.x) < b.w / 2 + 1 && Math.abs(i.z - b.z) < b.d / 2 + 1) { i.z = b.z + b.d / 2 + d.s[1] / 2 + 1.2; i.x = b.x - b.w / 4; } }
  else if (!own(i.f, Math.floor(i.x - X(0)), Math.floor(i.z - Z(0)))) { const r = rooms().filter(r => r.f === i.f)[0]; if (!r) { toast('Draw a room first'); past.pop(); return; } const c = P.centre(i.f, r.id); i.x = c.x; i.z = c.z; }
  S.items.push(i); snap(i); if (d.out && S.site !== 'flat') V.makeYard(); syncItems(); if (d.out) V.makeGrass(); applyBuild(); sel(i); money(); save();
}

// ---- pointer: draw rooms, choose walls, drag furniture, look around
let tab = 'view', brush = null, pick = null, dn = null; const ghost = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff5a2c', transparent: true, opacity: .42, depthTest: false })); ghost.visible = false; ghost.renderOrder = 19; scene.add(ghost);
const grid = new T.Group(); { const p = []; for (let x = 0; x <= W; x++) p.push(X(x), 0, Z(0), X(x), 0, Z(D)); for (let y = 0; y <= D; y++) p.push(X(0), 0, Z(y), X(W), 0, Z(y)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .34 })); grid.add(l); grid.visible = false; scene.add(grid); }
const mark = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#ff5a2c', transparent: true, opacity: .55, depthTest: false })); mark.visible = false; mark.renderOrder = 18; scene.add(mark);
const cell = p => [clamp(Math.floor(p.x - X(0)), 0, W - 1), clamp(Math.floor(p.z - Z(0)), 0, D - 1)];
cv.addEventListener('pointerdown', e => {
  au(); if (game?.down && !walk.on && game.down(e, tab)) { dn = { t: 'game', x: e.clientX, y: e.clientY }; ctl.enabled = false; return; } if (dn) { if (dn.t === 'room') { ghost.visible = false; $('size').hidden = true; ctl.enabled = true; dn = null; } return; } still = 0;
  if (walk.on) { dn = { t: 'look', x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); return; }
  if (tab === 'rooms' && brush && level < OUT) { const p = ground(e, FB(level)); if (p && Math.abs(p.x) < W / 2 + .6 && Math.abs(p.z) < D / 2 + .6) { ctl.enabled = false; dn = { t: 'room', k: brush, a: cell(p), b: cell(p) }; showGhost(); return; } }
  if (tab === 'furnish') { const h = cast(e).intersectObjects(items.children.filter(g => g.visible), true).find(h => h.object.material.name !== 'flame'); if (h) { let g = h.object; while (g.parent !== items) g = g.parent; const i = g.userData.i; if (picked === i) { const p = ground(e, yOf(i)); ctl.enabled = false; keep(); dn = { t: 'item', i, dx: i.x - p.x, dz: i.z - p.z, x: e.clientX, y: e.clientY }; return; } dn = { t: 'tap', i, x: e.clientX, y: e.clientY }; return; } }
  dn = { t: 'tap', x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', e => {
  if (!dn) return; if (dn.t === 'game') { game?.move?.(e, tab); return; } if (dn.t === 'look') { walk.yaw += (e.clientX - dn.x) * .0052; walk.pitch = clamp(walk.pitch + (e.clientY - dn.y) * .0042, -1.2, 1.2); dn.x = e.clientX; dn.y = e.clientY; pose(); hud(); }
  else if (dn.t === 'room') { const p = ground(e, FB(level)); if (p) { dn.b = cell(p); showGhost(); } }
  else if (dn.t === 'item') { const p = ground(e, yOf(dn.i)); if (p) { dn.i.x = p.x + dn.dx; dn.i.z = p.z + dn.dz; snap(dn.i); place(dn.i, mesh.get(dn.i.id)); sel(dn.i); } }
});
addEventListener('pointerup', e => {
  const d = dn; dn = null; if (!d) return; if (!walk.on) ctl.enabled = true;
  if (d.t === 'game') { game?.up?.(e, tab); return; }
  if (d.t === 'room') { ghost.visible = false; $('size').hidden = true; const x0 = Math.min(d.a[0], d.b[0]), x1 = Math.max(d.a[0], d.b[0]), y0 = Math.min(d.a[1], d.b[1]), y1 = Math.max(d.a[1], d.b[1]), n = (x1 - x0 + 1) * (y1 - y0 + 1); if (n < TYPES[d.k].min) { toast(`${TYPES[d.k].n} needs at least ${TYPES[d.k].min} m². Drag a bigger area.`); stale(); return; } drawRoom(d.k, x0, y0, x1, y1); return; }
  if (d.t === 'item') { if (S.site !== 'flat' && KIT[d.i.k].out) V.makeYard(); V.makeGrass(); money(); save(); return; }
  if (d.t === 'tap' && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) { if (game?.tap?.(e, tab)) return; if (tab === 'furnish') sel(d.i || null); else if (tab === 'rooms' && level < OUT) choose(ground(e, FB(level))); }
});
function drawRoom(t, x0, y0, x1, y1) {
  keep(); const f = level, was = {}; for (const r of rooms()) was[r.id] = r.a; const id = P.paint(f, t, x0, y0, x1, y1); P.kinds(); for (const r of rooms()) if (r.id === id || (was[r.id] && was[r.id] !== r.a) || (t === 'stair' && r.t === 'stair')) furnish(r.f, r.id); brush = null; pick = { id, f }; did(); toast(TYPES[t].n + ' added, ' + P.cells(f, id).length + ' m²');
}
function showGhost() { const x0 = Math.min(dn.a[0], dn.b[0]), x1 = Math.max(dn.a[0], dn.b[0]) + 1, y0 = Math.min(dn.a[1], dn.b[1]), y1 = Math.max(dn.a[1], dn.b[1]) + 1; ghost.visible = true; ghost.scale.set(x1 - x0, 1, y1 - y0); ghost.position.set((X(x0) + X(x1)) / 2, FB(level) + 1.1, (Z(y0) + Z(y1)) / 2); const s = $('size'), p = ghost.position.clone().project(cam); s.hidden = false; s.textContent = `${x1 - x0} × ${y1 - y0} m`; s.style.left = (p.x + 1) / 2 * innerWidth + 'px'; s.style.top = (1 - p.y) / 2 * innerHeight + 'px'; stale(); }
function choose(p) {
  pick = null; if (p) { const fx = p.x - X(0), fy = p.z - Z(0), rx = Math.round(fx), ry = Math.round(fy), cx = Math.floor(fx), cy = Math.floor(fy), dv = Math.abs(fx - rx), dh = Math.abs(fy - ry); const E = dv < dh ? ['v', rx, cy, dv] : ['h', cx, ry, dh]; const [o, x, y, d] = E, a = o === 'h' ? own(level, x, y - 1) : own(level, x - 1, y), b = own(level, x, y); if (d < .24 && a !== b) pick = { edge: [o, x, y], f: level, ext: !a || !b }; else if (own(level, cx, cy)) pick = { id: own(level, cx, cy), f: level }; }
  panel();
}
function marks() { mark.visible = false; if (tab === 'rooms' && pick?.edge && level < OUT) { const [o, x, y] = pick.edge; mark.visible = true; mark.scale.set(o === 'h' ? 1 : .3, 1, o === 'h' ? .3 : 1); mark.position.set(X(x) + (o === 'h' ? .5 : 0), FB(level) + .5, Z(y) + (o === 'h' ? 0 : .5)); } grid.visible = tab === 'rooms' && level < OUT; grid.position.y = FB(level) + .02; stale(); }

// ---- room labels on the open floor
let tags = []; function labels() { const L = $('labels'); L.textContent = ''; tags = []; if (game?.labels) { for (const [text, x, y, z, fn, cls] of game.labels(tab, level) || []) { const b = el('<button class="tag"></button>'); if (cls) b.className = 'tag ' + cls; b.innerHTML = ''; b.append(...(Array.isArray(text) ? text.map((t, i) => { const q = document.createElement(i ? 'span' : 'b'); q.textContent = t; return q; }) : [text])); b.onclick = fn; L.append(b); tags.push([b, new T.Vector3(x, y, z)]); } if (game.ownLabels) return; } L.classList.toggle('draw', !!brush); if (level === OUT || !['view', 'rooms'].includes(tab)) return; let n = 0; for (const r of rooms()) if (r.f === level && !(r.t === 'hall' && r.a < 5)) { const c = P.centre(r.f, r.id), b = el(`<button class="tag"><b>${++n}</b><span></span></button>`); b.lastChild.textContent = TYPES[r.t].n; b.setAttribute('aria-label', TYPES[r.t].n); if (tab === 'view') b.onclick = () => { lastLevel = level; enter(r.f, r.id); }; else { b.classList.add('flat'); b.querySelector('b').textContent = r.a + ' m²'; b.onclick = () => { pick = { id: r.id, f: r.f }; panel(); }; } L.append(b); tags.push([b, new T.Vector3(c.x, FB(r.f) + (tab === 'rooms' ? .1 : .9), c.z)]); } }
const tv = new T.Vector3(); function moveTags() { for (const [b, p] of tags) { tv.copy(p).project(cam); b.style.visibility = tv.z > 1 ? 'hidden' : ''; b.style.transform = `translate(${(tv.x + 1) / 2 * innerWidth}px,${(1 - tv.y) / 2 * innerHeight}px) translate(-50%,-50%)`; } }

// ---- panels
const chip = (t, on, fn, sw) => { const b = el('<button class="chip"></button>'); if (sw) { const i = el('<i></i>'); i.style.background = sw; b.append(i); } b.append(t); b.setAttribute('aria-pressed', !!on); b.onclick = fn; return b; };
const row = (label, ...k) => { const r = el('<div class="row"></div>'); if (label) { const s = el('<span class="lab"></span>'); s.textContent = label; r.append(s); } const s = el('<div class="scroll"></div>'); s.append(...k); r.append(s); return r; };
let cat = 'Living'; const thumbs = {};
const ICON = { view: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', rooms: '<path d="M3 4h18v16H3zM3 12h8M11 4v11M15 20v-8h6"/>', style: '<path d="M3 5h18v14H3zM3 9.7h18M3 14.400h18M12 5v4.700M7 9.700v4.700M17 9.700v4.700M12 14.400V19"/>', furnish: '<path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M3 12a2 2 0 0 1 4 0v3h10v-3a2 2 0 0 1 4 0v6H3zM5 18v2M19 18v2"/>', build: '<path d="M14 4 20 10l-3 3-6-6zM12.500 8.500 4 17l3 3 8.500-8.500"/>', open: '<path d="M4 10V20h16V10M2 10l2.500-6h15L22 10zM9 20v-6h6v6"/>', clear: '<path d="M5 7h14l-1.200 13H6.200zM9 7V4h6v3M10 11v5M14 11v5"/>', wash: '<path d="M4 20h10V11H4zM6 11V7h6v4M12 8h3M18 5l2-1M18 8h3M18 11l2 1"/>', glaze: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>', done: '<path d="M4 12.500 9.500 18 20 6.500"/>', road: '<path d="M8 3 5 21M16 3l3 18M12 4v3M12 11v3M12 18v3"/>', home: '<path d="M3 11.500 12 4l9 7.500M6 9.500V20h12V9.500M10 20v-6h4v6"/>', shop: '<path d="M4 9v11h16V9M3 9l2-5h14l2 5zM8 20v-6h4v6"/>', park: '<path d="M12 21v-7M12 14c-4 0-6-2.500-6-5.500S9 3 12 3s6 2.500 6 5.500-2 5.500-6 5.500z"/>' };
const NAV = [['view', 'View'], ['rooms', 'Rooms'], ['style', 'Style'], ['furnish', 'Furnish'], ['build', 'Build']];
function nav(list) { const n = document.querySelector('nav'); n.textContent = ''; for (const [t, l, ic] of list) { const b = el(`<button data-t="${t}"><svg viewBox="0 0 24 24">${ICON[ic || t]}</svg></button>`); b.append(l); b.setAttribute('aria-current', tab === t ? 'page' : 'false'); b.onclick = () => setTab(t); n.append(b); } n.hidden = list.length < 2; }
function setTab(t) {
  if (game?.tab) { if (walk.on) leave(); sel(null); brush = null; pick = null; const r = game.tab(t, tab); if (r !== undefined) { tab = t; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.t === t ? 'page' : 'false'); panel(); labels(); return; } }
  if (walk.on) leave(); if (tab === 'build' && t !== 'build' && !built.done) { Object.assign(built, { s: LAST, p: 1, done: true }); applyBuild(); showLevel(); } const was = tab; tab = t; brush = null; pick = null; sel(null); for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.t === t ? 'page' : 'false');
  if (t === 'rooms') overhead(level > 0 && level < OUT && P.hasFloor(level) ? level : 0, true); else if (t === 'furnish') overhead(level < OUT ? level : 0); else if (t === 'style' || (t === 'view' && was !== 'build')) home(); if (t === 'build' && built.done && was !== 'build') home(); panel(); labels();
}
function setLevel(l) { game?.level?.(l); sel(null); pick = null; if (l === OUT) home(); else overhead(l, tab === 'rooms'); panel(); labels(); }
function panel() {
  const p = $('panel'); p.textContent = ''; const lv = $('levels'); lv.textContent = ''; const tf = P.topFloor(), lab = tf || tab === 'rooms' ? [[OUT, 'Outside'], ...(tf > 1 || (tab === 'rooms' && tf > 0) ? [[2, 'Second']] : []), [1, tf > 1 || tab === 'rooms' ? 'First' : 'Upstairs'], [0, 'Ground']] : [[OUT, 'Outside'], [0, 'Inside']];
  if (game?.levels ? game.levels(tab) : ['view', 'rooms', 'furnish'].includes(tab)) for (const [l, n] of lab) if (!(tab === 'rooms' && l === OUT)) { const b = chip(n, level === l, () => setLevel(l)); lv.append(b); }
  if (game?.panel?.(tab, p)) { marks(); labels(); measure(); bar(); return; }
  if (tab === 'view') {
    const t = el('<label class="time"><span id="clock"></span><input id="sun" type="range" min="5" max="22" step="0.05" aria-label="Time of day"></label>'); p.append(t); const s = t.lastChild; s.value = light.t; const show = () => { const h = Math.floor(light.t), m = Math.floor((light.t - h) * 60 / 5) * 5; t.firstChild.textContent = `${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; }; show(); s.oninput = () => { V.setTime(+s.value); lampPower(); show(); stale(); }; s.onchange = () => { V.setTime(+s.value, true); stale(); };
    p.append(row('Walk into', ...rooms().filter(r => (level === OUT || r.f === level) && !(r.t === 'hall' && r.a < 5)).map((r, i) => chip((level === OUT ? '' : i + 1 + '  ') + TYPES[r.t].n, 0, () => { lastLevel = level; enter(r.f, r.id); }))));
  }
  if (tab === 'build') { p.append(el('<div class="stage"><strong id="sname"></strong><div class="steps" id="steps"></div></div>'), el('<button id="hold" class="big"></button>')); const h = $('hold'); h.onpointerdown = e => { au(); if (built.done) { startBuild(); return; } held = true; h.setPointerCapture(e.pointerId); h.classList.add('dn'); }; h.onpointerup = h.onpointercancel = () => { held = false; h.classList.remove('dn'); }; h.oncontextmenu = e => e.preventDefault(); h.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); au(); if (built.done) startBuild(); else held = true; } }; h.onkeyup = () => held = false; buildUI(); }
  if (tab === 'rooms') {
    if (pick?.edge) { const k = P.kind(pick.f, ...pick.edge), opt = pick.ext ? [['wall', 'Wall'], ['win', 'Window'], ['glass', 'Full glass'], ['slide', 'Glass door'], ['slot', 'High window'], ['jaali', 'Jaali screen'], ['front', 'Front door']] : [['wall', 'Wall'], ['door', 'Door'], ['open', 'Open'], ['jaali', 'Jaali screen']]; p.append(row(pick.ext ? 'Outside wall' : 'Inside wall', ...opt.map(([v, n]) => chip(n, k === v, () => { keep(); P.setKind(pick.f, ...pick.edge, v); did(); })))); }
    else if (pick?.id && room(pick.f, pick.id)) { const r = room(pick.f, pick.id); p.append(row(TYPES[r.t].n, chip('Furnish it for me', 0, () => { keep(); furnish(pick.f, pick.id); did(); }), chip('Empty it', 0, () => { keep(); S.items = S.items.filter(i => i.room !== pick.id); did(); }), chip('Remove room', 0, () => { keep(); P.erase(pick.f, pick.id); pick = null; did(); })), row('Floor', ...Object.entries(FLOORS).map(([k, n]) => chip(n, r.floor === k, () => { keep(); r.floor = k; did({ grass: false }); }))), row('Walls', ...Object.entries(PAINT).map(([k, c]) => chip(k[0].toUpperCase() + k.slice(1), r.wall === k, () => { keep(); r.wall = k; did({ grass: false }); }, c)))); }
    else { p.append(row('', ...Object.entries(TYPES).filter(([k, t]) => !(k === 'stair' && level > 0) && !(t.up && !level) && !(t.ground && level) && (game?.types ? game.types(k) : !t.trade)).map(([k, t]) => chip(t.n, brush === k, () => { brush = brush === k ? null : k; panel(); }, t.c)))); const h = el('<p class="hint"></p>'); h.textContent = brush ? `Drag on the grid to draw the ${TYPES[brush].n.toLowerCase()}.` : level > 0 && !P.hasFloor(level) ? (P.stairs() ? 'Nothing up here yet. Pick a room and draw it.' : 'Draw stairs on the ground floor first, so people can get up here.') : 'Pick a room to draw, or tap a room or wall to change it.'; p.append(h); }
  }
  if (tab === 'style') {
    const s = S.style, set = (k, v, full) => () => { keep(); s[k] = v; if (full) did({ grass: false }); else { restyle(); if (k === 'trees') { V.plantTrees(); for (const [id, g] of mesh) if (KIT[g.userData.i.k].leaf) { items.remove(g); mesh.delete(id); } syncItems(); applyBuild(); } save(); panel(); stale(); } };
    if (!game) p.append(row('Site', ...[['flat', 'Flat plot'], ['hill', 'Hillside'], ['river', 'Riverside']].map(([k, n]) => chip(n, S.site === k, () => { keep(); S.site = k; did(); home(1600); }))));
    p.append(row('Walls', ...[['red', 'Red brick', '#9a4a34'], ['buff', 'Buff brick', '#c7ad84'], ['white', 'White brick', '#dedad0'], ['char', 'Charcoal brick', '#434246'], ['laterite', 'Laterite', '#b0633a'], ['lime', 'Lime white', WALLS.lime], ['ochre', 'Ochre', WALLS.ochre], ['rose', 'Rose', WALLS.rose], ['blue', 'Indigo wash', WALLS.blue]].map(([k, n, c]) => chip(n, s.brick === k, set('brick', k), c))), row('Roof', ...[['pitched', 'Pitched'], ['flat', 'Flat'], ['terrace', 'Terrace']].map(([k, n]) => chip(n, s.pitch === k, set('pitch', k, 1))), ...[['slate', 'Slate', '#454c58'], ['clay', 'Clay', '#ad5f40'], ['mangalore', 'Mangalore tile', '#a5553a'], ['green', 'Moss', '#53645a']].map(([k, n, c]) => chip(n, s.roof === k, set('roof', k), c))), row('Frames', ...[['black', 'Black', '#17181a'], ['bronze', 'Bronze', '#4a3524'], ['oak', 'Oak', '#9a6a42'], ['green', 'Green', FRAMES.green], ['white', 'White', '#e4e1da']].map(([k, n, c]) => chip(n, s.frame === k, set('frame', k), c))), row('Trees', ...[['autumn', 'Autumn', '#c9772e'], ['green', 'Summer', '#6f8f41'], ['coast', 'Palms', '#5f7f36'], ['blossom', 'Blossom', '#e2a9ad']].map(([k, n, c]) => chip(n, s.trees === k, set('trees', k), c))));
  }
  if (tab === 'furnish') { const cats = game?.cats || CATS; if (!cats.includes(cat)) cat = cats[0]; p.append(row('', ...cats.map(c => chip(c, cat === c, () => { cat = c; panel(); })))); const s = el('<div class="scroll cards"></div>'); for (const k in KIT) if (KIT[k].c === cat) { const b = el('<button class="card"><canvas width="160" height="120"></canvas><span></span><em></em></button>'); b.children[1].textContent = KIT[k].n; b.children[2].textContent = rs(KIT[k].p); b.onclick = () => addItem(k); s.append(b); thumb(k, b.firstChild); } p.append(s); }
  marks(); labels(); measure();
}
function buildUI() { const h = $('hold'); if (!h) return; $('sname').textContent = built.done ? 'Finished' : STAGES[built.s][0]; h.firstChild ? h.firstChild.nodeValue = built.done ? 'Knock it down and rebuild' : 'Hold to build' : h.append(built.done ? 'Knock it down and rebuild' : 'Hold to build'); const s = $('steps'); if (!s.children.length) STAGES.forEach((_, i) => act(i) && s.append(el(`<i data-i="${i}"><b></b></i>`))); for (const i of s.children) i.firstChild.style.width = (built.done || built.s > +i.dataset.i ? 100 : built.s === +i.dataset.i ? built.p * 100 : 0) + '%'; }
const ts = new T.Scene(), tc = new T.PerspectiveCamera(26, 4 / 3, .1, 60); ts.add(new T.HemisphereLight('#fff', '#998', 2.4)); { const l = new T.DirectionalLight('#fff2de', 3.4); l.position.set(-2, 4, 3); ts.add(l); } let trt;
const queue = []; function thumb(k, c) { if (thumbs[k]) { c.getContext('2d').putImageData(thumbs[k], 0, 0); return; } queue.push([k, c]); }
function picture(g, k = 1) { // a small picture of any object
  trt ||= new T.WebGLRenderTarget(320, 240, { samples: 0 }); const b = new T.Box3().setFromObject(g), s = b.getSize(new T.Vector3()), m = b.getCenter(new T.Vector3()), r = Math.max(s.x * .62, s.y * .72, s.z * .55, .3) * 1.12 * k; if (b.min.y < -1) { m.y = b.max.y / 2; } ts.add(g); const d = r / Math.tan(13 * Math.PI / 180) / 1.05; tc.far = d * 3 + 60; tc.updateProjectionMatrix(); tc.position.set(m.x + d * .42, m.y + d * .42, m.z + d * .8); tc.lookAt(m); ts.environment = scene.environment; const a = U.uLit.value, i = U.uIn.value.clone(), age = U.uAge.value; U.uAge.value = 0; U.uLit.value = .5; U.uIn.value.set(1, .7); const e = R.getClearAlpha(); R.setClearColor(0, 0); R.setRenderTarget(trt); R.clear(); R.render(ts, tc); const px = new Uint8Array(320 * 240 * 4); R.readRenderTargetPixels(trt, 0, 0, 320, 240, px); R.setRenderTarget(null); R.setClearColor(0, e); U.uLit.value = a; U.uAge.value = age; U.uIn.value.copy(i); ts.remove(g);
  const im = new ImageData(160, 120), gm = v => 255 * Math.pow(Math.min(1, v / 255 * 1.15), 1 / 2.2); for (let y = 0; y < 120; y++) for (let x = 0; x < 160; x++) { const o = (y * 160 + x) * 4; let A = 0, B = [0, 0, 0]; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const p = ((239 - y * 2 - v) * 320 + x * 2 + u) * 4; A += px[p + 3]; for (let j = 0; j < 3; j++) B[j] += px[p + j]; } const w = A / 1020 || 1; for (let j = 0; j < 3; j++) im.data[o + j] = gm(Math.min(255, B[j] / 4 / w)); im.data[o + 3] = Math.min(255, A / 4); } return im;
}
function thumbTick() { const q = queue.shift(); if (!q) return; const [k, c] = q; thumbs[k] ||= picture(make(k, V.leafItem)); c.getContext('2d').putImageData(thumbs[k], 0, 0); }
function sheet(open) {
  const d = $('sheet'); if (!open) { d.close(); return; } if (game) { const b = $('sbody'); b.textContent = ''; $('shh').textContent = game.name; game.sheet?.(b); b.append(qrow()); d.showModal(); return; } $('shh').textContent = 'Choose what to build'; const b = $('sbody'); b.textContent = ''; const m = money(), cur = BRIEFS[S.brief];
  if (cur.c.length) { const u = el('<ul class="need"></ul>'); cur.c.forEach((c, i) => { const l = el('<li></li>'); l.textContent = c[0]; l.className = m.ok[i] ? 'ok' : ''; u.append(l); }); const l = el('<li></li>'); l.textContent = `Under ${rs(cur.cap)} (now ${rs(m.c)})`; l.className = m.under ? 'ok' : ''; u.append(l); const h = el('<h3></h3>'); h.textContent = cur.n; b.append(h, u); }
  const h1 = el('<h3>Take a brief</h3>'), g1 = el('<div class="pick"></div>'); BRIEFS.forEach((q, i) => { const c = el('<button><strong></strong><span></span><em></em></button>'); c.children[0].textContent = q.n; c.children[1].textContent = q.d; c.children[2].textContent = q.cap ? 'Budget ' + rs(q.cap) : 'Empty plot'; c.onclick = () => { keep(); P.clearAll(); S.brief = i; won = false; refresh(); d.close(); level = 0; setTab('rooms'); toast('Your plot is empty. Pick a room and drag to draw it.'); save(); }; g1.append(c); });
  const h2 = el('<h3>Open a show home</h3>'), g2 = el('<div class="pick"></div>'); P.HOMES.forEach((q, i) => { const c = el('<button><strong></strong><span></span></button>'); c.children[0].textContent = q.n; c.children[1].textContent = q.d; c.onclick = () => { keep(); S.brief = 0; openHome(i); d.close(); save(); }; g2.append(c); });
  const s = el('<label class="snd"><input type="checkbox" id="snd"> Building sounds</label>'); s.firstChild.checked = !mute; s.firstChild.onchange = e => mute = !e.target.checked; const cr = el('<p class="cred">Budgets are game money. Trees by EZ-Tree (MIT). Sofa, armchair, damask chair and pouf © Wayfair (Eric Chadwick), plant © Darmstadt Graphics Group (Eric Chadwick, Rico Cilliers), <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> or CC0 from the <a href="https://github.com/KhronosGroup/glTF-Sample-Assets">Khronos sample assets</a>, simplified and recoloured. Vase of flowers: CC0. Made with three.js (MIT).</p>'); b.append(h1, g1, h2, g2, s, qrow(), cr); d.showModal();
}
function qrow() { const r = row('Picture quality', ...['auto', '1080p', '2K', '4K'].map(q => chip(q === 'auto' ? 'Auto' : q, qual === q, () => { quality(q); r.replaceWith(qrow()); }))); r.style.margin = '8px -14px'; return r; }
function openHome(i) { P.loadHome(i); fresh(); setTab('view'); home(1400); }
function fresh(furnished_ = true) { P.kinds(); if (furnished_) furnishAll(); V.plantTrees(); for (const [, g] of mesh) items.remove(g); mesh.clear(); refresh(); }
const measure = () => { const h = $('dock').offsetHeight, b = document.body.classList; document.documentElement.style.setProperty('--dock', h + 'px'); pic.lift = b.contains('title') ? innerHeight * (innerWidth < 760 ? .3 : .2) : walk.on || b.contains('shot') || innerWidth >= 900 ? 0 : Math.max(0, h - 60) / 2; stale(); };

// ---- wiring
nav(NAV); $('menu').onclick = () => { if (walk.on) leave(); quit(); menu(true); };
$('brief').onclick = () => sheet(true); $('close').onclick = () => sheet(false); $('sheet').onclick = e => { if (e.target === $('sheet')) sheet(false); }; $('undo').onclick = undo; $('leave').onclick = leave;
$('photo').onclick = () => { document.body.classList.toggle('shot'); const on = document.body.classList.contains('shot'); measure(); const d = walk.on ? 3.4 : cam.position.distanceTo(ctl.target); pic.dof = on ? { r: walk.on ? .012 : level < OUT ? .16 : .07, d } : 0; pic.max = on ? 260 : phone ? 90 : 140; stale(); if (on) { toast('Hold still while the light settles. Tap to go back.'); setTimeout(() => cv.addEventListener('click', () => { document.body.classList.remove('shot'); measure(); pic.dof = 0; pic.max = phone ? 90 : 140; stale(); }, { once: true }), 50); } };
$('rot').onclick = () => { keep(); picked.r = (picked.r + Math.PI / 4) % (Math.PI * 2); place(picked, mesh.get(picked.id)); sel(picked); save(); }; $('dup').onclick = () => { keep(); const i = { ...picked, id: S.n++, x: picked.x + KIT[picked.k].s[0] * .6 + .3 }; S.items.push(i); syncItems(); applyBuild(); sel(i); money(); save(); }; $('del').onclick = () => { keep(); const o = KIT[picked.k].out; S.items = S.items.filter(i => i !== picked); sel(null); syncItems(); if (o) V.makeGrass(); money(); save(); };
addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; keys[e.key.toLowerCase()] = 1; if (e.key === 'Escape' && walk.on) leave(); if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } if (picked && e.key === 'Delete') $('del').click(); if (picked && e.key === 'r') $('rot').click(); }); addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; held = false; });
{ const s = $('stick'), k = s.firstElementChild; let id = null; const mv = e => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } walk.vx = x; walk.vz = y; k.style.transform = `translate(${x * 30}px,${y * 30}px)`; }; s.onpointerdown = e => { id = e.pointerId; s.setPointerCapture(id); mv(e); }; s.onpointermove = e => { if (e.pointerId === id) mv(e); }; s.onpointerup = s.onpointercancel = () => { id = null; walk.vx = walk.vz = 0; k.style.transform = ''; }; }
addEventListener('resize', () => { if (qual !== 'auto') quality(qual); else V.resize(); measure(); if (!walk.on && !fly) (level === OUT ? home(1) : overhead(level, tab === 'rooms')); stale(); });

// ---- loop: draw while anything moves, then let the picture settle, then rest
// picture size: follow the device, or fix the long side at 1080p, 2K or 4K
let qual = get('fb_quality') || 'auto'; const dpr0 = pic.dpr; function quality(q) { qual = q; put('fb_quality', q); const long = { '1080p': 1920, '2K': 2560, '4K': 3840 }[q]; pic.dpr = long ? long / Math.max(innerWidth, innerHeight) : dpr0; pic.ao = 1; const m = q === '4K' ? 4096 : phone && q !== '2K' ? 2048 : 3072; if (V.sun.shadow.mapSize.x !== m) { V.sun.shadow.mapSize.set(m, m); V.sun.shadow.map?.dispose(); V.sun.shadow.map = null; } V.resize(); stale(); }
let last = 0, slow = 0, seen = 0, sized = 0; function loop(t) {
  if (!Q.has('lo')) requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (document.hidden) return; tickAll(t, dt);
}
function tickAll(t, dt) {
  if (fly) { const k = clamp((t - fly.t) / fly.ms, 0, 1), e = ease(k); cam.position.lerpVectors(fly.a, fly.b, e); ctl.target.lerpVectors(fly.c, fly.d, e); stale(); if (k >= 1) { const f = fly.then; fly = null; f?.(); } }
  if (walk.on) step(dt); else { ctl.update(); if (S.site !== 'flat' && V.plot.visible) { const g = P.land(cam.position.x, cam.position.z) + 1.1; if (cam.position.y < Math.max(g, S.site === 'river' ? P.RIVER + .7 : -99)) { cam.position.y = Math.max(g, S.site === 'river' ? P.RIVER + .7 : -99); cam.lookAt(ctl.target); } } } cutaway(); if (buildTick(dt)) stale(); if (game?.tick?.(dt, t)) stale(); if (dn && dn.t !== 'tap') stale(); if (queue.length) { thumbTick(); }
  if (self.SKIP) return; still++; const rest = still > 9; if (rest && pic.n >= pic.max) return; if (!rest) { U.uTime.value += dt; F.water.normalMap.offset.set(U.uTime.value * .02, U.uTime.value * .013); }
  dust.material.uniforms.h.value = innerHeight * pic.dpr / 2 / Math.tan(cam.fov * Math.PI / 360) / 1; if (!self.NODRAW) V.frame(rest); moveTags();
  if (!rest && !fly && !Q.has('lo')) { seen++; if (dt > .034) slow++; if (seen > 50) { if (slow > 26 && sized < 3 && qual === 'auto') { sized++; pic.dpr = Math.max(.8, pic.dpr * .82); if (sized === 2) pic.ao = 0; V.resize(); } seen = slow = 0; } }
}

// ---- switching between games
const api = { S, P, V, U, F, M, KIT, T, house, walk, built, cam, ctl, scene, light, items, mesh, $, el, chip, row, rs, cost, toast, go, orbit, home, overhead, refresh, syncItems, applyBuild, setTab, setLevel, showLevel, panel, labels, measure, stale, keep, did, save, put, get, money, cast, ground, puff, clink, knock, thud, chord, hitS, bounds, reach, portrait, enter, leave, sheet, fresh, furnish, rooms, addItem, drawRoom, sel, bar, thumb, snap: picture, make, place, menu, quit, tickAll, startBuild, openHome, tex, play, get tab() { return tab; }, get level() { return level; }, set level(v) { level = v; }, set held(v) { held = v; }, still(n) { still = n; }, get game() { return game; }, set fly(v) { fly = v; }, plotOn(on) { house.root.visible = items.visible = V.plot.visible = on; } };
const GAMES = { home: null, rescue: './rescue.js', inn: './inn.js', town: './town.js', crane: './crane.js' };
function quit() { saveNow(); if (!game) return; const g = game; g.stop?.(); game = null; V.reach(19, 46); V.shade.at.set(0, 2, 0); ctl.minDistance = 4; ctl.maxDistance = 58; ctl.maxPolarAngle = 1.53; ctl.enabled = true; ctl.enableRotate = true; U.uAge.value = 0; api.plotOn(true); pic.dof = 0; P.clearAll(); Object.assign(S.style, P.HOMES[0].style); if (!mine()) { P.loadHome(0); P.kinds(); furnishAll(); } S.brief ||= 0; past.length = 0; $('undo').disabled = true; Object.assign(built, { s: LAST, p: 1, done: true }); for (const [, q] of mesh) items.remove(q); mesh.clear(); V.plantTrees(); level = OUT; tab = 'view'; nav(NAV); refresh(); panel(); }
const mine = () => { try { const j = localStorage.getItem('firstbrick1'); if (j) { P.restore(j); return true; } } catch { } return false; };
async function play(id) {
  au(); quit(); menu(false); if (id === 'home') { setTab('view'); return; }
  const m = await import(GAMES[id]); past.length = 0; $('undo').disabled = true; game = m.default(api); game.slot ||= 'fb_' + id; sel(null); tab = game.nav?.[0]?.[0] || 'view'; await game.start(); lampPower(); nav(game.nav || [['view', 'View']]); $('undo').hidden = !game.undo; panel(); bar(); stale();
}
function menu(on) { $('intro').hidden = !on; document.body.classList.toggle('title', on); $('undo').hidden = false; measure(); if (on) { level = OUT; planView = false; showLevel(); home(1200); } }
for (const b of document.querySelectorAll('[data-game]')) b.onclick = () => play(b.dataset.game);
self.G = api;

try {
  await load(); makeMaterials(); makeFurnitureMaterials(); V.makeGround(tex); V.resize(); V.setTime(16, true);
  if (!mine()) { P.loadHome(0); P.kinds(); furnishAll(); }
  V.plantTrees(); refresh(); if (qual !== 'auto' && !Q.has('lo')) quality(qual); setTab('view'); home(1); if (fly) { cam.position.copy(fly.b); ctl.target.copy(fly.d); fly = null; }
  $('load').hidden = true; document.body.classList.add('ready'); $('go').onclick = () => { menu(false); au(); startBuild(); }; if (Q.has('lo')) menu(false); else menu(true); self.READY = 1; requestAnimationFrame(loop);
} catch (e) { console.error(e); $('load').querySelector('p').textContent = 'The house could not load: ' + e.message + '. Reload the page to try again.'; }
