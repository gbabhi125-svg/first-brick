// Renderer, camera, light, sky, the land around the plot, and quality that adapts to the device.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MATS, COLOURS, SITES } from './catalog.js';

export const TIERS = [
  { n: 'Lightest', pr: 0.75, tex: false, shadow: 0, std: false },
  { n: 'Light', pr: 1, tex: true, shadow: 0, std: false },
  { n: 'Balanced', pr: 1.5, tex: true, shadow: 1024, std: false },
  { n: 'High', pr: 2, tex: true, shadow: 2048, std: true },
  { n: 'Ultra', pr: 2.5, tex: true, shadow: 4096, std: true, normal: true },
];

export class World {
  constructor(canvas, makeRenderer) {
    this.canvas = canvas;
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.mobile = coarse;
    this.r = makeRenderer ? makeRenderer(canvas) : new T.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance', stencil: false });
    this.r.outputColorSpace = T.SRGBColorSpace;
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(50, 1, 0.1, 600);
    this.cam.position.set(16, 14, 22);
    this.ctl = new OrbitControls(this.cam, canvas);
    this.ctl.enableDamping = true; this.ctl.dampingFactor = 0.12; this.ctl.maxPolarAngle = 1.48; this.ctl.minDistance = 3; this.ctl.maxDistance = 90; this.ctl.screenSpacePanning = false;
    this.ctl.addEventListener('change', () => this.dirty());
    this.hemi = new T.HemisphereLight('#cfe3ff', '#6b5a43', 1.1);
    this.sun = new T.DirectionalLight('#fff3df', 2.4); this.sun.target.position.set(0, 0, 0);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.scene.fog = new T.Fog('#bcd3e6', 60, 220);
    this.houseGroup = new T.Group(); this.land = new T.Group(); this.overlay = new T.Group();
    this.scene.add(this.land, this.houseGroup, this.overlay);
    this.mats = new Map(); this.tex = new Map(); this.loader = new T.TextureLoader();
    this.tier = 1; this.need = true; this.cont = 0; this.frames = []; this.listeners = [];
    this.night = 0; this.time = 16;
    this.resize(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
    if (typeof addEventListener === 'function') addEventListener('resize', () => { this.resize(); this.dirty(); });
  }
  dirty() { this.need = true; }
  // keep rendering every frame for a while (camera moving, walking)
  busy(ms = 400) { this.cont = Math.max(this.cont, performance.now() + ms); }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    const T0 = TIERS[this.tier], dpr = (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
    this.r.setPixelRatio(Math.min(dpr, T0.pr)); this.r.setSize(w, h, false);
    this.cam.aspect = w / Math.max(1, h); this.cam.updateProjectionMatrix();
  }
  loop(t) {
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const moving = this.ctl.enabled && this.ctl.update();
    if (this.onFrame) this.onFrame(now);
    if (!(this.need || moving || now < this.cont)) { this.last = 0; return; }
    this.need = false;
    this.r.render(this.scene, this.cam);
    if (this.last) { this.frames.push(now - this.last); if (this.frames.length > 90) this.frames.shift(); }
    this.last = now;
    this.watch(now);
  }
  // average frame time while rendering continuously
  fps(min = 20) { const f = this.frames.slice(-40); if (f.length < min) return 0; const s = f.slice().sort((a, b) => a - b); return 1000 / s[Math.floor(s.length * 0.6)]; }
  watch(now) {
    if (!this.auto || this.measuring) return;
    if (now - (this.checked || 0) < 2500) return;
    const f = this.fps(); if (!f) return;
    this.checked = now;
    if (f < 30 && this.tier > 0) { this.setTier(this.tier - 1); this.dropped = true; this.frames = []; }
  }
  // measures a few frames at each tier, going up while it stays smooth
  async benchmark(maxTier, onStep) {
    this.auto = true; this.measuring = true;
    for (let tier = this.tier; ; ) {
      this.frames = []; this.busy(1200);
      await new Promise(r => setTimeout(r, 1200));
      const f = this.fps(4); if (onStep) onStep(tier, f);
      if (!f) break;
      if (f < 30 && tier > 0) { this.setTier(tier - 1); break; }
      if (f >= 55 && tier < maxTier) { tier++; this.setTier(tier); continue; }
      break;
    }
    this.measuring = false; this.frames = []; return this.tier;
  }
  setTier(t) {
    t = Math.max(0, Math.min(TIERS.length - 1, t)); const prev = TIERS[this.tier]; this.tier = t; const q = TIERS[t];
    this.resize();
    this.r.shadowMap.enabled = q.shadow > 0; this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.sun.castShadow = q.shadow > 0;
    if (q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    if (prev.std !== q.std || prev.tex !== q.tex || prev.normal !== q.normal) { this.mats.forEach(m => m.dispose()); this.mats.clear(); this.listeners.forEach(f => f('materials')); }
    this.applyShadows(); this.setTime(this.time); this.dirty();
  }
  onChange(f) { this.listeners.push(f); }

  texture(name, normal) {
    const k = name + (normal ? '_n' : '');
    if (this.tex.has(k)) return this.tex.get(k);
    const t = this.loader.load('tex/' + k + '.webp', () => this.dirty(), undefined, () => {});
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = Math.min(8, this.r.capabilities ? this.r.capabilities.getMaxAnisotropy() : 1);
    if (!normal) t.colorSpace = T.SRGBColorSpace;
    this.tex.set(k, t); return t;
  }
  // materials by key: a MATS key, 'c:colour', or '#hex'
  mat(key) {
    let m = this.mats.get(key); if (m) return m;
    const q = TIERS[this.tier];
    const d = MATS[key], col = key.startsWith('c:') ? COLOURS[key.slice(2)] : d ? d.c : key;
    const opt = { color: col || '#cccccc' };
    if (d && d.t && q.tex) { opt.map = this.texture(d.t); opt.color = '#ffffff'; if (q.normal && ['brick_red', 'brick_buff', 'brick_white', 'brick_char', 'laterite', 'oak', 'herring', 'paving', 'grass', 'roof_mangalore', 'timber'].includes(d.t)) opt.normalMap = this.texture(d.t === 'brick_buff' || d.t === 'brick_white' || d.t === 'brick_char' || d.t === 'brick_red' ? 'brick' : d.t === 'roof_mangalore' ? 'mangalore' : d.t, true); }
    if (key === 'glass') Object.assign(opt, { transparent: true, opacity: 0.42, depthWrite: false });
    if (key === 'pool' || key === 'water') Object.assign(opt, { transparent: true, opacity: 0.85 });
    if (q.std) { Object.assign(opt, { roughness: key === 'glass' ? 0.1 : (key.startsWith('marble') || key === 'granite' || key === 'onyx') ? 0.25 : key === 'steel' || key === 'gold' ? 0.35 : 0.85, metalness: key === 'steel' || key === 'gold' ? 0.8 : 0 }); m = new T.MeshStandardMaterial(opt); }
    else m = new T.MeshLambertMaterial(opt);
    if (key === 'glass' || key === 'glow') { m.emissive = new T.Color(key === 'glow' ? '#ffcf7a' : '#ffb85c'); m.emissiveIntensity = key === 'glow' ? 0.15 + this.night * 1.4 : this.night * 0.85; }
    m.userData.key = key; this.mats.set(key, m); return m;
  }

  setHouse(meshes) {
    for (const c of this.houseGroup.children) c.geometry.dispose();
    this.houseGroup.clear();
    for (const [k, g] of meshes) { const m = new T.Mesh(g, this.mat(k)); m.frustumCulled = false; m.matrixAutoUpdate = false; if (k === 'glass') m.renderOrder = 2; this.houseGroup.add(m); }
    this.applyShadows(); this.dirty();
  }
  applyShadows() {
    const on = TIERS[this.tier].shadow > 0;
    this.houseGroup.children.forEach(m => { m.castShadow = on && m.material.userData.key !== 'glass'; m.receiveShadow = on; });
    this.land.traverse(m => { if (m.isMesh) { m.receiveShadow = on; m.castShadow = on && !!m.userData.cast; } });
  }

  // time of day, 5 to 21
  setTime(t) {
    this.time = t;
    const a = (t - 6) / 12 * Math.PI, el = Math.sin(a), day = Math.max(0, Math.min(1, (el + 0.12) / 0.4));
    this.night = 1 - day;
    const R = Math.max(this.size || 20, 20);
    this.sun.position.set(Math.cos(a) * R * 1.6, Math.max(0.2, el) * R * 1.6 + 2, -R * 0.7);
    const warm = new T.Color('#ffb070'), noon = new T.Color('#fff4e2');
    this.sun.color.copy(warm).lerp(noon, Math.max(0, Math.min(1, el * 1.6)));
    this.sun.intensity = 0.2 + day * 2.4;
    this.hemi.intensity = 0.35 + day * 0.85;
    this.hemi.color.set(day > 0.5 ? '#cfe3ff' : '#8090c0');
    const sky = new T.Color('#0e1630').lerp(new T.Color(el < 0.25 ? '#f0b48a' : '#9cc6e8'), day);
    this.scene.background = sky; this.scene.fog.color.copy(sky);
    const s = this.sun.shadow.camera; s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = R * 5; s.updateProjectionMatrix(); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.03;
    for (const k of ['glass', 'glow']) { const m = this.mats.get(k); if (m) m.emissiveIntensity = k === 'glow' ? 0.15 + this.night * 1.4 : this.night * 0.85; }
    this.dirty();
  }

  // ---- the land around the plot
  setSite(site, w, d) {
    this.land.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.land.clear(); this.size = Math.max(w, d);
    const S = SITES[site] || SITES.flat, R = 70, seg = site === 'hill' || site === 'river' || site === 'beach' ? 70 : 1;
    const hx = w / 2 + 2, hz = d / 2 + 2;
    const height = (x, z) => {
      const dx = Math.max(0, Math.abs(x) - hx), dz = Math.max(0, Math.abs(z) - hz), out = Math.hypot(dx, dz), n = Math.sin(x * 0.11) * Math.cos(z * 0.13) + Math.sin(x * 0.05 + z * 0.07);
      if (site === 'hill') return z < 0 ? out * 0.55 + n * 1.5 * Math.min(1, out / 10) : -out * 0.32 + n * Math.min(1, out / 10);
      if (site === 'river') { const rx = x - (w / 2 + 9); return Math.abs(rx) < 5 ? -1.6 + Math.abs(rx) * 0.08 : Math.abs(rx) < 8 ? -1.2 * (8 - Math.abs(rx)) / 3 : n * 0.3 * Math.min(1, out / 8); }
      if (site === 'beach') { const sz = z - (d / 2 + 10); return sz > 0 ? -sz * 0.12 : n * 0.15 * Math.min(1, out / 8); }
      return 0;
    };
    const g = new T.PlaneGeometry(R * 2, R * 2, seg, seg); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4);
    const groundKey = site === 'beach' ? '#d8c08c' : site === 'city' ? '#7b8f5e' : 'lawn';
    const ground = new T.Mesh(g, this.mat(groundKey)); ground.name = 'ground'; this.land.add(ground);
    const flat = (mat, x, z, sx, sz, y = 0.01) => { const m = new T.Mesh(new T.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), this.mat(mat)); m.position.set(x, y, z); this.land.add(m); return m; };
    // the plot boundary
    const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]].map(([x, z]) => new T.Vector3(x, 0.04, z));
    const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 })); this.land.add(line);
    const roadZ = d / 2 + 5;
    if (site === 'flat' || site === 'city' || site === 'village') flat(site === 'village' ? '#9c7b55' : '#46484b', 0, roadZ, R * 2, site === 'village' ? 4 : 7, 0.02);
    if (site === 'city' || site === 'flat') { flat('#b5b0a6', 0, d / 2 + 1, R * 2, 2, 0.03); }
    const water = (x, z, sx, sz, y) => flat('water', x, z, sx, sz, y);
    if (site === 'river') water(w / 2 + 9, 0, 12, R * 2, -0.75);
    if (site === 'beach') water(0, d / 2 + 10 + 45, R * 2, 90, -0.6);
    if (site === 'village') { let s = 3; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 120, z = (rnd() - 0.5) * 120; if (Math.abs(x) < w / 2 + 6 && Math.abs(z) < d / 2 + 9) continue; flat(['#7fb446', '#9fc44f', '#6a9a3a', '#b7b25a'][i % 4], x, z, 10 + rnd() * 10, 8 + rnd() * 8, 0.015); } }
    if (site === 'city') this.neighbours(w, d);
    this.trees(site, w, d, height);
    this.ground = ground; this.applyShadows(); this.dirty();
  }
  neighbours(w, d) {
    const cols = ['#e7d7b8', '#cfe0e6', '#f0c9a6', '#d9d2e9', '#e9e4da', '#c9dbbf'];
    const geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const add = (x, z, sx, sy, sz, c) => { const m = new T.Mesh(geo, this.mat(c)); m.position.set(x, 0, z); m.scale.set(sx, sy, sz); m.userData.cast = 1; this.land.add(m); };
    let i = 0;
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const sx = 9, x = side * (w / 2 + 1.5 + sx / 2 + k * (sx + 2)); add(x, 0, sx, 6 + ((k + i) % 3) * 3, d * 0.8, cols[i++ % 6]); }
    for (let k = -3; k <= 3; k++) add(k * 13, d / 2 + 18, 11, 6 + Math.abs(k % 3) * 3, 10, cols[i++ % 6]);
  }
  trees(site, w, d, height) {
    let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const spots = [], n = site === 'city' ? 8 : site === 'flat' ? 26 : 48;
    for (let i = 0; i < n * 3 && spots.length < n; i++) {
      const x = (rnd() - 0.5) * 120, z = (rnd() - 0.5) * 120;
      if (Math.abs(x) < w / 2 + 4 && Math.abs(z) < d / 2 + 8) continue;
      if ((site === 'flat' || site === 'city' || site === 'village') && Math.abs(z - (d / 2 + 5)) < 5) continue;
      if (site === 'river' && Math.abs(x - (w / 2 + 9)) < 8) continue;
      if (site === 'beach' && z > d / 2 + 9) continue;
      if (site === 'city' && Math.abs(z) < d / 2 + 26) continue;
      spots.push([x, height(x, z), z, 0.7 + rnd() * 0.6, rnd()]);
    }
    const palm = site === 'beach' || site === 'village' || site === 'river';
    const trunk = palm ? new T.CylinderGeometry(0.12, 0.2, 7, 6).translate(0, 3.5, 0) : new T.CylinderGeometry(0.15, 0.25, 2.6, 6).translate(0, 1.3, 0);
    const crown = palm ? new T.ConeGeometry(2.4, 1.4, 7).translate(0, 7.1, 0) : new T.IcosahedronGeometry(2.1, 0).translate(0, 3.6, 0);
    const a = new T.InstancedMesh(trunk, this.mat('bark'), spots.length), b = new T.InstancedMesh(crown, this.mat(palm ? 'leaf2' : 'leaf'), spots.length);
    const m = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
    spots.forEach(([x, y, z, k, r], i) => { q.setFromAxisAngle(new T.Vector3(0, 1, 0), r * 6); m.compose(v.set(x, y, z), q, sc.set(k, k, k)); a.setMatrixAt(i, m); b.setMatrixAt(i, m); });
    a.userData.cast = b.userData.cast = 1; this.land.add(a, b);
  }
}
