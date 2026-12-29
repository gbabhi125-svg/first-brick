// Renderer, camera, light, sky, the land around the plot, and quality that adapts to the device.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MATS, COLOURS, SITES } from './catalog.js';
import { proc } from './proc.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SSRPass } from 'three/addons/postprocessing/SSRPass.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// real 3D models for some pieces (CC0 and CC BY 4.0 from the Khronos glTF sample assets), from Light quality up
const MODELS = { sofa: 'GlamVelvetSofa', armchair: 'SheenChair', chair: 'ChairDamaskPurplegold', plant: 'DiffuseTransmissionPlant', mango: '@broad', neem: '@oak', palm: '@palm' };
// real photographed surfaces (from the three.js examples): colour, bump and roughness pictures
const PHOTO = { brick_red: 'brick', brick_buff: 'brick', brick_white: 'brick', brick_char: 'brick', oak: 'oak' };
import { makeTree, makeRock, windy } from './nature.js';

export const TIERS = [
  { n: 'Lightest', pr: 0.75, tex: false, shadow: 0, std: false, grass: 1500 },
  { n: 'Light', pr: 1.5, tex: true, shadow: 1024, std: true, normal: true, sky: true, grass: 4000 },
  { n: 'Balanced', pr: 2, tex: true, shadow: 2048, std: true, normal: true, sky: true, wind: true, grass: 7000 },
  { n: 'High', pr: 2, tex: true, shadow: 2048, std: true, normal: true, sky: true, bloom: true, lamps: true, wind: true, grass: 9000 },
  { n: 'Ultra', pr: 2.5, tex: true, shadow: 4096, std: true, normal: true, sky: true, bloom: true, lamps: true, wind: true, grass: 14000, ao: true },
];

const SHINY = new Set(['marble', 'marble_green', 'onyx', 'granite', 'kota', 'athangudi', 'mosaic', 'chess', 'redoxide', 'pool', 'water', 'oak', 'walnut']);
const NOISE = /* glsl */`
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }`;
export class World {
  constructor(canvas, makeRenderer) {
    this.canvas = canvas;
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.mobile = coarse;
    if (coarse && !TIERS.phone) {
      // phones: fewer pixels, smaller shadow maps, less grass, no constant animation below Ultra
      TIERS.phone = true;
      Object.assign(TIERS[0], { pr: 1 });
      Object.assign(TIERS[1], { pr: 1.25, shadow: 1024, normal: false, grass: 1800 });
      Object.assign(TIERS[2], { pr: 1.5, shadow: 1024, wind: false, grass: 3000 });
      Object.assign(TIERS[3], { pr: 1.75, shadow: 2048, wind: false, grass: 4500 });
      Object.assign(TIERS[4], { pr: 2, shadow: 2048, grass: 7000 });
    }
    this.r = makeRenderer ? makeRenderer(canvas) : new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.r.outputColorSpace = T.SRGBColorSpace;
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(50, 1, 0.1, 600);
    this.cam.position.set(16, 14, 22);
    this.ctl = new OrbitControls(this.cam, canvas);
    this.ctl.enableDamping = true; this.ctl.dampingFactor = 0.08; this.ctl.maxPolarAngle = 1.48; this.ctl.minPolarAngle = 0;
    this.ctl.rotateSpeed = coarse ? 0.5 : 0.75; this.ctl.panSpeed = 0.9; this.ctl.zoomSpeed = 0.9; this.ctl.minDistance = 3; this.ctl.maxDistance = 90; this.ctl.screenSpacePanning = false;
    this.ctl.addEventListener('change', () => this.dirty());
    this.hemi = new T.HemisphereLight('#cfe3ff', '#6b5a43', 1.1);
    this.sun = new T.DirectionalLight('#fff3df', 2.4); this.sun.target.position.set(0, 0, 0);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.scene.fog = new T.Fog('#bcd3e6', 75, 260);
    // warm lamps in the biggest rooms after dark (High and Ultra)
    this.lamps = [0, 1, 2, 3].map(() => { const l = new T.PointLight('#ffb766', 0, 9, 2); l.visible = false; this.scene.add(l); return l; });
    this.rooms = []; this.wind = { value: 0 };
    this.houseGroup = new T.Group(); this.land = new T.Group(); this.overlay = new T.Group();
    this.scene.add(this.land, this.houseGroup, this.overlay);
    this.mats = new Map(); this.tex = new Map(); this.loader = new T.TextureLoader();
    this.tier = 1; this.need = true; this.cont = 0; this.frames = []; this.listeners = [];
    this.night = 0; this.time = 16; this.landMats = [];
    this.weather = 'clear'; this.makeSky(); this.halos = new Halos(this); this.fx = new Fireworks(this); this.rain = new Rain(this);
    // a soft shadow under the house, for quality levels without real shadows
    const bm = ctex('blob'); this.blob = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#000000', map: bm, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.blob.visible = false; this.blob.renderOrder = 1; if (bm) this.scene.add(this.blob);
    this.resize(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
    if (typeof addEventListener === 'function') addEventListener('resize', () => { this.resize(); this.dirty(); });
  }
  dirty() { this.need = true; }
  // keep rendering every frame for a while (camera moving, walking)
  busy(ms = 400) { this.cont = Math.max(this.cont, performance.now() + ms); }
  resize(prOverride) {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    const T0 = TIERS[this.tier], dpr = (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1), pr = prOverride || Math.min(dpr, T0.pr);
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    if (this.composer) { this.composer.setPixelRatio(pr); this.composer.setSize(w, h); }
    this.cam.aspect = w / Math.max(1, h); this.cam.updateProjectionMatrix();
  }
  // draws one frame: with a soft glow (bloom) on High and Ultra
  draw() {
    const q = TIERS[this.tier];
    // soft shadows in corners and under furniture (ambient occlusion) on Ultra, and on High with a computer
    const ao = !!(q.ao || (q.bloom && !this.mobile)), ssr = !!(q.ao && !this.mobile && !this.noSsr), want = q.bloom ? (ssr ? 'ssr' : ao ? 'ao' : 'bloom') : '';
    if (want && this.r.isWebGLRenderer && this.composerKey !== want && !this.noBloom) {
      try {
        if (this.composer) this.composer.dispose();
        const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
        let rt; try { rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 }); } catch { rt = undefined; }
        this.composer = new EffectComposer(this.r, rt); this.ssr = null;
        if (ssr) {
          // screen space reflections on shiny floors, stone and water (Ultra, computers)
          try { const p = new SSRPass({ renderer: this.r, scene: this.scene, camera: this.cam, width: w, height: h, selects: this.shiny || [], groundReflector: null }); p.thickness = 0.06; p.infiniteThick = false; p.maxDistance = 6; p.opacity = 0.55; p.fresnel = true; p.distanceAttenuation = true; p.blur = true; this.composer.addPass(p); this.ssr = p; }
          catch { this.noSsr = true; this.composer.addPass(new RenderPass(this.scene, this.cam)); }
        } else this.composer.addPass(new RenderPass(this.scene, this.cam));
        if (ao) { const g = new GTAOPass(this.scene, this.cam, w, h); g.blendIntensity = 0.85; g.updateGtaoMaterial({ radius: 0.6, distanceExponent: 2, thickness: 1.2, scale: 1 }); g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 }); this.composer.addPass(g); }
        this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.3, 0.45, 0.95); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
        this.composerKey = want; this.resize(); this.setTime(this.time);
      } catch { this.composer = null; this.noBloom = true; }
    }
    if (q.bloom && this.composer && !this.noBloom) this.composer.render(); else this.r.render(this.scene, this.cam);
  }
  loop(t) {
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const moving = this.ctl.enabled && this.ctl.update();
    if (this.onFrame) this.onFrame(now);
    if (this.pt) { this.ptFrame(now); return; }
    if (this.ptHold) return; // the finished picture stays on screen until you move
    const dt = Math.min(0.05, (now - (this.tick || now)) / 1000); this.tick = now;
    if (this.weather === 'rain') { this.rain.update(dt, now); this.cont = Math.max(this.cont, now + 100); }
    if (this.party) { const alive = this.fx.update(dt, now); this.halos.animate(now); this.cont = Math.max(this.cont, now + 100); if (!alive) { this.party = false; this.halos.animate(0, true); } }
    if (this.atmo.visible) this.atmo.position.copy(this.cam.position);
    if (this.ambient && TIERS[this.tier].wind) this.cont = Math.max(this.cont, now + 100); // leaves and water move while looking around
    if (!(this.need || moving || now < this.cont)) { this.last = 0; return; }
    this.need = false;
    this.wind.value = now / 1000; this.vcU.uTime.value = this.wind.value; const rip = this.tex.get('#water_n'); if (rip) { rip.offset.x = now * 0.000012; rip.offset.y = now * 0.000007; }
    this.draw();
    if (this.last) { this.frames.push(now - this.last); if (this.frames.length > 90) this.frames.shift(); }
    this.last = now;
    this.watch(now);
  }
  // average frame time while rendering continuously
  fps(min = 20) { const f = this.frames.slice(-40); if (f.length < min) return 0; const s = f.slice().sort((a, b) => a - b); return 1000 / s[Math.floor(s.length * 0.6)]; }
  watch(now) {
    if (!this.auto || this.measuring) return;
    if (now - (this.checked || 0) < (this.mobile ? 1500 : 2500)) return;
    const f = this.fps(this.mobile ? 12 : 20); if (!f) return;
    this.checked = now;
    if (f < (this.mobile ? 40 : 30) && this.tier > 0) { this.setTier(this.tier - 1); this.dropped = true; this.frames = []; }
  }
  // measures a few frames at each tier, going up while it stays smooth
  async benchmark(maxTier, onStep) {
    this.auto = true; this.measuring = true;
    for (let tier = this.tier; ; ) {
      this.busy(900); await new Promise(r => setTimeout(r, 800)); // the first frames after a change include building shaders
      this.frames = []; this.busy(2000);
      await new Promise(r => setTimeout(r, 1900));
      const f = this.fps(8); if (onStep) onStep(tier, f);
      if (!f) break;
      if (f < 30 && tier > 0) { this.setTier(tier - 1); break; }
      if (f >= 55 && tier < maxTier) { tier++; this.setTier(tier); continue; }
      break;
    }
    this.measuring = false; this.frames = []; return this.tier;
  }
  setTier(t) {
    t = Math.max(0, Math.min(TIERS.length - 1, t)); const prev = TIERS[this.tier]; this.tier = t; const q = TIERS[t];
    // clean, true-colour whites like architectural renders (Khronos PBR Neutral), matched to the old brightness
    if (q.std) { this.r.toneMapping = T.NeutralToneMapping; this.r.toneMappingExposure = 1.5; } else { this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12; }
    this.resize();
    this.r.shadowMap.enabled = q.shadow > 0; this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.sun.castShadow = q.shadow > 0;
    if (q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    if (prev.std !== q.std || prev.tex !== q.tex || prev.normal !== q.normal) { this.mats.forEach(m => m.dispose()); this.mats.clear(); this.listeners.forEach(f => f('materials')); }
    if (this.clouds) this.clouds.visible = t > 0;
    if (prev.grass !== q.grass && this.site) this.listeners.forEach(f => f('land'));
    this.lamps.forEach(l => { l.visible = !!q.lamps; });
    if (this.blob) this.blob.visible = !q.shadow;
    this.applyShadows(); this.setTime(this.time); this.dirty();
  }
  onChange(f) { this.listeners.push(f); }

  texture(name, normal) {
    const k = name + (normal ? '_n' : '');
    if (this.tex.has(k)) return this.tex.get(k);
    if (name.startsWith('p_')) {
      const cv = proc(name); if (!cv) { this.tex.set(k, null); return null; }
      const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; if (!normal) t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = Math.min(8, this.r.capabilities ? this.r.capabilities.getMaxAnisotropy() : 1); this.tex.set(k, t); return t;
    }
    const t = this.loader.load('tex/' + k + '.webp?v=3', () => this.dirty(), undefined, () => {});
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = Math.min(8, this.r.capabilities ? this.r.capabilities.getMaxAnisotropy() : 1);
    if (!normal) t.colorSpace = T.SRGBColorSpace;
    this.tex.set(k, t); return t;
  }
  texData(name) {
    const k = '#' + name; if (this.tex.has(k)) return this.tex.get(k);
    const t = this.loader.load('tex/' + name + '.webp?v=3', () => this.dirty(), undefined, () => {});
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = this.r.capabilities ? this.r.capabilities.getMaxAnisotropy() : 1;
    this.tex.set(k, t); return t;
  }
  // materials by key: a MATS key, 'c:colour', or '#hex'
  // vc: the house's merged meshes carry soft shading in their vertex colours
  mat(key, vc = false) {
    const at = key.indexOf('@'); if (at > 0) key = key.slice(0, at);
    const ck = vc ? key + '|v' : key;
    let m = this.mats.get(ck); if (m) return m;
    const q = TIERS[this.tier];
    const d = MATS[key], col = key.startsWith('c:') ? COLOURS[key.slice(2)] : d ? d.c : key;
    if ((d && d.bulb) || key === 'flame') { m = new T.MeshBasicMaterial({ color: col, vertexColors: vc }); m.userData.key = key; this.mats.set(ck, m); return m; }
    const opt = { color: col || '#cccccc', vertexColors: vc };
    // plain painted walls and stone floors get a fine grain that keeps their own colour
    const grain = d && !d.t && q.tex ? (d.g === 'wall' ? 'p_plaster' : ['kota', 'redoxide', 'granite'].includes(key) ? 'p_slab' : null) : null;
    if (grain) { const gm = this.texture(grain); if (gm) { opt.map = gm; if (q.normal && d.g === 'wall') { opt.bumpMap = gm; opt.bumpScale = 0.45; } } }
    const map = d && d.t && q.tex ? this.texture(d.t) : null;
    if (map) {
      opt.map = map; opt.color = '#ffffff'; map.anisotropy = this.r.capabilities ? this.r.capabilities.getMaxAnisotropy() : 1;
      if (q.normal && ['laterite', 'herring', 'paving', 'roof_mangalore', 'timber'].includes(d.t)) opt.normalMap = this.texture(d.t === 'roof_mangalore' ? 'mangalore' : d.t, true);
      if (q.normal && PHOTO[d.t]) { const P = PHOTO[d.t]; opt.bumpMap = this.texData(P + '_b'); opt.bumpScale = P === 'brick' ? 4 : 1.5; if (q.std) opt.roughnessMap = this.texData(P + '_r'); }
    }
    if (key === 'glass') Object.assign(opt, { transparent: true, opacity: q.std ? 0.3 : 0.42, depthWrite: false });
    if (key === 'pool' || key === 'water') {
      Object.assign(opt, { transparent: true, opacity: 0.85 });
      if (q.std) { const n = this.texData('water_n'); n.repeat.set(1, 1); Object.assign(opt, { normalMap: n, normalScale: new T.Vector2(0.7, 0.7), color: key === 'pool' ? '#2f93c4' : '#24607d', opacity: 0.92 }); }
    }
    if (q.std) {
      const shiny = key === 'glass' || key === 'water' || key === 'pool' ? 0.05 : (key.startsWith('marble') || key === 'granite' || key === 'onyx' || key === 'chess') ? 0.22 : key === 'steel' || key === 'gold' ? 0.32 : ['oak', 'walnut', 'herring', 'kota', 'redoxide', 'mosaic', 'athangudi'].includes(key) ? 0.5 : 0.88;
      Object.assign(opt, { roughness: shiny, metalness: key === 'steel' || key === 'gold' ? 0.8 : key === 'glass' ? 0.2 : 0 });
      if (PHOTO[d && d.t] && opt.roughnessMap) opt.roughness = 1;
      else if (shiny >= 0.5 && key !== 'pool' && key !== 'water') { const rm = this.texture('p_rough', true); if (rm) { opt.roughnessMap = rm; opt.roughness = Math.min(1, shiny + 0.08); } }
      // polished stone on High and Ultra gets a clear lacquer-like shine
      m = q.bloom && ['marble', 'marble_green', 'granite', 'onyx', 'athangudi', 'chess', 'mosaic'].includes(key) ? new T.MeshPhysicalMaterial({ ...opt, clearcoat: 0.7, clearcoatRoughness: 0.12 }) : new T.MeshStandardMaterial(opt);
    }
    else m = new T.MeshLambertMaterial(opt);
    if (key === 'glass' || key === 'glow') { m.emissive = new T.Color(key === 'glow' ? '#ffcf7a' : '#ffb85c'); m.emissiveIntensity = key === 'glow' ? 0.15 + this.night * 1.4 : this.night * 0.85; }
    m.userData.key = key; this.mats.set(ck, m); return m;
  }

  // real 3D furniture models: from Light on computers, from Balanced on phones
  modelKinds() { return TIERS[this.tier].std && this.r.isWebGLRenderer && (!this.mobile || this.tier >= 2) ? new Set(Object.keys(MODELS)) : null; }
  model(k) {
    this.gltf = this.gltf || new Map(); if (this.gltf.has(k)) return this.gltf.get(k);
    if (MODELS[k][0] === '@') { // garden trees: the same rounded trees as the land, not a ball on a stick
      const t = makeTree(MODELS[k].slice(1), k.length + 4), leaf = this.mat('leaf', true).clone(), bark = this.mat('bark', true).clone(); leaf.color.set('#ffffff'); bark.color.set('#ffffff');
      if (TIERS[this.tier].wind) windy(leaf, this.wind);
      const s = new T.Group(); for (const [g, m] of [[t.wood, bark], [t.leaves, leaf]]) { const me = new T.Mesh(g, m); me.castShadow = me.receiveShadow = true; s.add(me); }
      const b = new T.Box3().setFromObject(s), sz = b.getSize(new T.Vector3()); b.min.x = -1.2; b.max.x = 1.2; b.min.z = -1.2; b.max.z = 1.2; if (k === 'palm') { b.min.x = b.min.z = -0.4; b.max.x = b.max.z = 0.4; } void sz;
      const p = Promise.resolve({ s, b }); this.gltf.set(k, p); return p;
    }
    if (!this.gl) { this.gl = new GLTFLoader(); this.gl.setMeshoptDecoder(MeshoptDecoder); }
    const p = this.gl.loadAsync('models/' + MODELS[k] + '.glb').then(g => {
      const s = g.scene; s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const b = new T.Box3().setFromObject(s); return { s, b };
    }).catch(() => null);
    this.gltf.set(k, p); return p;
  }
  setModels(list) {
    const gen = this.modelGen = (this.modelGen || 0) + 1;
    if (!this.modelGroup) { this.modelGroup = new T.Group(); this.scene.add(this.modelGroup); }
    if (!list || !list.length) { this.modelGroup.clear(); this.dirty(); return; }
    Promise.all(list.map(([k]) => this.model(k))).then(res => {
      if (gen !== this.modelGen) return;
      this.modelGroup.clear();
      res.forEach((m, i) => {
        if (!m) return; const [, x, y, z, rot, w, d] = list[i], sz = m.b.getSize(new T.Vector3()), c = m.b.getCenter(new T.Vector3());
        const k = Math.min(w / Math.max(0.01, sz.x), d / Math.max(0.01, sz.z)) * 1.05, o = m.s.clone(true), g = new T.Group();
        o.position.set(-c.x * k, -m.b.min.y * k, -c.z * k); o.scale.setScalar(k); g.add(o); g.position.set(x, y, z); g.rotation.y = rot; this.modelGroup.add(g);
      });
      this.dirty();
    });
  }
  // Mangalore and clay roofs: rows of real curved tiles laid over the slope (Light quality and up)
  setRoofTiles(faces) {
    if (this.tiles) { this.tiles.forEach(t => { this.scene.remove(t); t.dispose && t.dispose(); }); }
    this.tiles = [];
    if (!faces || !faces.length || this.tier < (this.mobile ? 3 : 1)) return;
    if (!this.tileGeo) {
      const pos = [], idx = [], N = 8, r = 0.15, th = 0.72, L = 0.4;
      for (let j = 0; j <= 1; j++) for (let i = 0; i <= N; i++) { const a = -th + (2 * th * i) / N; pos.push(Math.sin(a) * r, Math.cos(a) * r - Math.cos(th) * r, (j - 0.5) * L); }
      for (let i = 0; i < N; i++) { const a = i, b = i + 1, c2 = i + N + 1, d2 = i + N + 2; idx.push(a, c2, b, b, c2, d2); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); this.tileGeo = g;
    }
    const byMat = new Map(); for (const f of faces) { if (!byMat.has(f.m)) byMat.set(f.m, []); byMat.get(f.m).push(f); }
    const v3 = a => new T.Vector3(a[0], a[1], a[2]);
    for (const [m, list] of byMat) {
      const spots = [];
      for (const f of list) {
        const P = f.pts.map(v3), n = new T.Vector3().subVectors(P[1], P[0]).cross(new T.Vector3().subVectors(P[2], P[0])).normalize(); if (n.y < 0) n.negate(); if (n.y > 0.995) continue;
        const down = new T.Vector3(0, -1, 0).projectOnPlane(n).normalize(), along = new T.Vector3().crossVectors(n, down).normalize(), o = P[0];
        const uv = P.map(p => { const d = p.clone().sub(o); return [d.dot(along), d.dot(down)]; }), us = uv.map(a => a[0]), vs = uv.map(a => a[1]);
        const inside = (u, v) => { let c = false; for (let i = 0, j = uv.length - 1; i < uv.length; j = i++) { const [xi, yi] = uv[i], [xj, yj] = uv[j]; if ((yi > v) !== (yj > v) && u < (xj - xi) * (v - yi) / (yj - yi) + xi) c = !c; } return c; };
        const M = new T.Matrix4().makeBasis(along, n, down);
        for (let v = Math.min(...vs) + 0.2; v <= Math.max(...vs) - 0.1; v += 0.34) for (let u = Math.min(...us) + 0.13; u <= Math.max(...us) - 0.1; u += 0.235) {
          if (!inside(u, v) || !inside(u - 0.1, v) || !inside(u + 0.1, v)) continue;
          spots.push([o.clone().addScaledVector(along, u).addScaledVector(down, v).addScaledVector(n, 0.035), M]);
        }
      }
      if (!spots.length || spots.length > 12000) continue;
      const d = MATS[m], mat = new T.MeshStandardMaterial({ color: d.c, roughness: 0.82, side: T.DoubleSide, envMapIntensity: 0.8 });
      const rm = this.texture('p_rough', true); if (rm) mat.roughnessMap = rm;
      const im = new T.InstancedMesh(this.tileGeo, mat, spots.length), tilt = new T.Matrix4().makeRotationX(-0.07), S = new T.Matrix4(), c = new T.Color();
      let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      spots.forEach(([p, M], i) => { S.copy(M).multiply(tilt).setPosition(p); im.setMatrixAt(i, S); const k = 0.82 + rnd() * 0.3; c.setRGB(k, k * (0.97 + rnd() * 0.05), k * (0.95 + rnd() * 0.05)); if (rnd() < 0.05) c.multiply(new T.Color(0.75, 0.82, 0.62)); im.setColorAt(i, c); });
      im.castShadow = TIERS[this.tier].shadow > 0; im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im); this.tiles.push(im);
    }
    this.dirty();
  }
  // soft contact shadows: one batch of blobs under furniture and pillars, one of strips along the foot of walls
  setContacts(c) {
    for (const k of ['cBlobs', 'cBands']) if (this[k]) { this.scene.remove(this[k]); this[k].geometry.dispose(); this[k] = null; }
    if (!c) return;
    const mk = (list, tex, geo, op) => {
      if (!list.length) return null; const map = tex === 'blob' ? ctex('blob') : this.texture(tex); if (!map) return null;
      const m = this.cMats && this.cMats[tex] || new T.MeshBasicMaterial({ color: '#000000', map, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: true });
      this.cMats = this.cMats || {}; this.cMats[tex] = m;
      const im = new T.InstancedMesh(geo, m, list.length), M = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3(), up = new T.Vector3(0, 1, 0);
      list.forEach(([x, y, z, sx, sz, r], i) => im.setMatrixAt(i, M.compose(v.set(x, y, z), q.setFromAxisAngle(up, r), s.set(sx, 1, sz))));
      im.renderOrder = 1; im.frustumCulled = false; this.scene.add(im); return im;
    };
    this.cBlobs = mk(c.blobs, 'blob', new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0.6);
    this.cBands = mk(c.bands, 'p_band', new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), 0.7);
    this.dirty();
  }
  setHouse(meshes, lights) {
    if (lights) this.halos.set(lights);
    const bb = new T.Box3(); for (const [, g] of meshes) { g.computeBoundingBox(); if (g.boundingBox.min.y < 1) bb.union(g.boundingBox); }
    if (!bb.isEmpty()) { const sz = bb.getSize(new T.Vector3()), c = bb.getCenter(new T.Vector3()); this.blob.scale.set(sz.x + 2.4, 1, sz.z + 2.4); this.blob.position.set(c.x, 0.035, c.z); this.blob.userData.on = true; } else this.blob.userData.on = false;
    this.blob.visible = this.blob.userData.on && !TIERS[this.tier].shadow;
    for (const c of this.houseGroup.children) { c.geometry.dispose(); if (c.isLineSegments) c.material.dispose(); }
    this.houseGroup.clear();
    const st = this.stageMode;
    if (st === 'plan') {
      // the plan: white lines on blueprint blue
      for (const [, g] of meshes) {
        const e = new T.LineSegments(new T.EdgesGeometry(g, 28), new T.LineBasicMaterial({ color: '#eef6ff', transparent: true, opacity: 0.8, fog: false })); e.matrixAutoUpdate = false; this.houseGroup.add(e);
        g.dispose();
      }
      this.dirty(); return;
    }
    for (const [k, g] of meshes) {
      let key = k;
      if (st === 'slab' || st === 'frame' || st === 'shell') {
        // bare building site materials: concrete slab, red brick walls, concrete roof, no glass yet
        if (k === 'glass') { g.dispose(); continue; }
        const G = MATS[k] && MATS[k].g; key = G === 'wall' ? 'brick_red' : G === 'roof' ? 'roof_concrete' : G === 'floor' || k === 'plinth' ? 'concrete' : k;
      }
      const m = new T.Mesh(g, this.mat(key, true)); m.frustumCulled = false; m.matrixAutoUpdate = false; if (key === 'glass') m.renderOrder = 2; this.houseGroup.add(m);
    }
    this.shiny = this.houseGroup.children.filter(m => SHINY.has(m.material.userData.key)); if (this.ssr) this.ssr.selects = this.shiny;
    this.applyShadows(); this.dirty();
  }
  // building in stages: 'plan', 'slab', 'frame', 'shell', 'finish', or null for the finished home
  setStage(st) {
    const was = this.stageMode; this.stageMode = st || null;
    if (st === 'plan') { if (!this.fogKeep) this.fogKeep = this.scene.fog; this.land.visible = false; }
    else if (was === 'plan' && !this.studio) { this.land.visible = true; this.scene.fog = this.fogKeep || this.scene.fog; this.scene.background = null; this.rain.show(this.weather === 'rain'); }
    if (st === 'plan' || was === 'plan') this.setTime(this.time);
  }
  planLook() {
    if (!this.bpTex) {
      const c = typeof document !== 'undefined' && document.createElement('canvas'), x = c && c.getContext && c.getContext('2d');
      if (x) {
        c.width = c.height = 512; const g = x.createRadialGradient(256, 220, 40, 256, 256, 380); g.addColorStop(0, '#2f63b8'); g.addColorStop(1, '#173a78'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
        for (let i = 0; i <= 512; i += 16) { x.strokeStyle = i % 64 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(i + 0.5, 0); x.lineTo(i + 0.5, 512); x.moveTo(0, i + 0.5); x.lineTo(512, i + 0.5); x.stroke(); }
        this.bpTex = new T.CanvasTexture(c); this.bpTex.colorSpace = T.SRGBColorSpace;
      }
    }
    this.atmo.visible = false; this.sky.visible = false; this.clouds.visible = false; this.stars.visible = false; this.sunS.visible = false; this.moonS.visible = false; this.rain.lines.visible = false; this.vclouds.visible = false; this.motes.visible = false;
    this.scene.background = this.bpTex || new T.Color('#1f4a94'); this.scene.fog = null; this.halos.setNight(0);
    if (this.bloom) { this.bloom.strength = 0; }
  }
  applyShadows() {
    const on = TIERS[this.tier].shadow > 0;
    this.houseGroup.children.forEach(m => { m.castShadow = on && m.material.userData.key !== 'glass'; m.receiveShadow = on; });
    this.land.traverse(m => { if (m.isMesh) { m.receiveShadow = on; m.castShadow = on && !!m.userData.cast; } });
  }

  // ---- sky: a dome coloured by time of day, sun, moon, stars and clouds
  makeSky() {
    const g = new T.SphereGeometry(450, 32, 15); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    this.sky = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    // Light and up: a real sky, with the blue and the haze worked out from sunlight scattering in the air
    this.atmo = new Sky(); this.atmo.scale.setScalar(440); this.atmo.renderOrder = -10; this.atmo.frustumCulled = false; this.atmo.visible = false;
    this.skyGain = { value: 0.45 };
    this.atmo.material.onBeforeCompile = sh => { sh.uniforms.uGain = this.skyGain; sh.fragmentShader = 'uniform float uGain;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb *= uGain;\n#include <tonemapping_fragment>'); };
    this.atmo.material.customProgramCacheKey = () => 'first-brick-sky';
    this.scene.add(this.atmo);
    const sp = (name, size, add) => { const map = ctex(name); const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); s.scale.set(size, size, 1); s.renderOrder = -9; s.visible = !!map; s.userData.ok = !!map; this.scene.add(s); return s; };
    this.sunS = sp('sun', 90, true); this.moonS = sp('moon', 34, false);
    let k = 11; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    const sg = new T.BufferGeometry(), pos = [];
    for (let i = 0; i < 700; i++) { const a = rnd() * Math.PI * 2, y = 0.08 + rnd() * 0.92, r = Math.sqrt(1 - y * y); pos.push(Math.cos(a) * r * 420, y * 420, Math.sin(a) * r * 420); }
    sg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    this.stars = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -9; this.scene.add(this.stars);
    const cmap = ctex('cloud');
    // volumetric-looking clouds: a soft noise layer high above, shaded away from the sun (Balanced and up; High and up on phones)
    this.vcU = { uTime: { value: 0 }, uSun: { value: new T.Vector3(0, 1, 0) }, uCol: { value: new T.Color('#ffffff') }, uShade: { value: new T.Color('#8a96aa') }, uCover: { value: 0.5 }, uOp: { value: 0.9 } };
    this.vclouds = new T.Mesh(new T.PlaneGeometry(1100, 1100).rotateX(Math.PI / 2), new T.ShaderMaterial({
      uniforms: this.vcU, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide,
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: NOISE + `
        uniform float uTime, uCover, uOp; uniform vec3 uSun, uCol, uShade; varying vec3 vW;
        void main() {
          vec2 p = vW.xz * 0.0045 + vec2(uTime * 0.004, uTime * 0.0015);
          float n = fbm(p), d = smoothstep(uCover, uCover + 0.32, n);
          if (d < 0.01) discard;
          float n2 = fbm(p + normalize(uSun.xz + 1e-4) * 0.06), lit = clamp(0.55 + (n - n2) * 5.0, 0.0, 1.0);
          float fade = 1.0 - smoothstep(260.0, 540.0, length(vW.xz - cameraPosition.xz));
          gl_FragColor = vec4(mix(uShade, uCol, lit), d * fade * uOp);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.vclouds.position.y = 150; this.vclouds.renderOrder = -7; this.vclouds.frustumCulled = false; this.vclouds.visible = false; this.scene.add(this.vclouds);
    // drifting particles: specks of pollen in the sun by day, fireflies at night (where leaves move: Balanced and up on computers, Ultra on phones)
    { const n = 260, pos = new Float32Array(n * 3), ph = new Float32Array(n); for (let i = 0; i < n; i++) { pos[i * 3] = rnd() * 2 - 1; pos[i * 3 + 1] = 0.3 + rnd() * 5; pos[i * 3 + 2] = rnd() * 2 - 1; ph[i] = rnd() * 6.283; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aPh', new T.BufferAttribute(ph, 1));
      this.ptU = { uTime: this.wind, uNight: { value: 0 }, uS: { value: 12 }, uPR: { value: 1 } };
      this.motes = new T.Points(g, new T.ShaderMaterial({ uniforms: this.ptU, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
        vertexShader: `uniform float value, uNight, uS, uPR; attribute float aPh; varying float vA;
          void main() { float t = value; vec3 p = vec3(position.x * uS, position.y, position.z * uS) + vec3(sin(t * 0.21 + aPh) * 0.9, sin(t * 0.37 + aPh * 1.3) * 0.45, cos(t * 0.17 + aPh) * 0.9);
            vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
            vA = mix(0.35, 0.5 + 0.5 * sin(t * 2.2 + aPh * 3.0), uNight); gl_PointSize = mix(2.2, 5.0, uNight) * uPR * 18.0 / max(1.0, -mv.z); }`,
        fragmentShader: `uniform float uNight; varying float vA;
          void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; float a = smoothstep(0.5, 0.0, r) * vA; vec3 c = mix(vec3(1.0, 0.95, 0.82), vec3(1.0, 0.92, 0.45) * 2.2, uNight); gl_FragColor = vec4(c * a, a); }` }));
      this.ptU.value = this.wind; this.motes.material.uniforms.value = this.wind; this.motes.frustumCulled = false; this.motes.visible = false; this.scene.add(this.motes); }
    this.clouds = new T.Group(); this.cloudMat = new T.SpriteMaterial({ map: cmap, transparent: true, depthWrite: false, fog: false, opacity: 0.9 });
    if (cmap) for (let i = 0; i < 10; i++) { const s = new T.Sprite(this.cloudMat), a = i / 10 * Math.PI * 2 + rnd() * 0.5, r = 250 + rnd() * 110; s.position.set(Math.cos(a) * r, 55 + rnd() * 70, Math.sin(a) * r); const w = 90 + rnd() * 90; s.scale.set(w, w * 0.4, 1); s.renderOrder = -8; this.clouds.add(s); }
    this.scene.add(this.clouds);
  }
  paintSky(zen, hor, glow, sunDir, dusk) {
    const P = this.sky.geometry.attributes.position, C = this.sky.geometry.attributes.color, v = new T.Vector3(), c = new T.Color();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).normalize();
      const up = Math.max(0, v.y);
      c.copy(hor).lerp(zen, Math.pow(up, 0.55));
      if (v.y < 0) c.copy(hor).multiplyScalar(1 + v.y * 0.25);
      const s = Math.max(0, v.dot(sunDir)), k = dusk * (Math.pow(s, 6) * 0.9 + Math.pow(1 - up, 4) * 0.35);
      c.lerp(glow, Math.min(1, k));
      C.setXYZ(i, c.r, c.g, c.b);
    }
    C.needsUpdate = true;
  }

  // time of day, 5 to 21
  setTime(t) {
    this.time = t; if (!this.scene.fog && this.fogKeep) this.scene.fog = this.fogKeep;
    const cl = v => Math.max(0, Math.min(1, v));
    const a = (t - 6) / 12 * Math.PI, el = Math.sin(a), day = cl((el + 0.12) / 0.4);
    const dusk = day * cl(1 - el / 0.4) * cl((el + 0.15) / 0.15);
    this.night = 1 - day;
    const R = Math.max((this.size || 20) * 0.8 + 5, 14);
    const sunDir = new T.Vector3(Math.cos(a), el * 0.8, 0.55).normalize(), moonDir = new T.Vector3(-0.55, 0.7, -0.45).normalize();
    const lit = el > -0.06 ? new T.Vector3(Math.cos(a), Math.max(0.2, el * 0.8), 0.55).normalize() : moonDir;
    this.sun.position.copy(lit).multiplyScalar(R * 1.9);
    const warm = new T.Color('#ffb070'), noon = new T.Color('#fff4e2'), moon = new T.Color('#9fb6ff');
    this.sun.color.copy(warm).lerp(noon, cl(el * 1.6)).lerp(moon, cl((this.night - 0.5) * 2));
    this.sun.intensity = el > -0.06 ? 0.25 + day * 2.7 : 0.5;
    this.hemi.intensity = (0.3 + day * 0.85) * (TIERS[this.tier].std ? 0.45 : 1);
    this.hemi.color.set('#6c80c0').lerp(new T.Color('#9fcbea'), day); this.hemi.groundColor.set('#2b2721').lerp(new T.Color('#c2a887'), day);
    const zen = new T.Color('#050b1f').lerp(new T.Color('#3f7fcb'), day), hor = new T.Color('#1a2850').lerp(new T.Color('#c6dff0'), day);
    const glow = new T.Color('#ff9257'); hor.lerp(new T.Color('#f3a77c'), dusk * 0.75); zen.lerp(new T.Color('#5a5f9e'), dusk * 0.35);
    const wet = this.weather === 'rain' ? 1 : this.weather === 'cloudy' ? 0.55 : 0, grey = new T.Color('#8b939c').multiplyScalar(0.25 + day * 0.75);
    if (wet) { zen.lerp(grey.clone().multiplyScalar(0.85), wet); hor.lerp(grey, wet * 0.9); glow.lerp(grey, wet); this.sun.intensity *= 1 - wet * 0.6; this.hemi.intensity *= 1 + wet * 0.15; }
    const hima = this.site === 'himalaya';
    this.scene.fog.near = (hima ? 50 : 75) - wet * 40; this.scene.fog.far = (hima ? 560 : 260) - wet * 120;
    if (hima) { zen.lerp(new T.Color('#2f6fc4'), day * 0.5); hor.lerp(new T.Color('#dfe8f2'), day * 0.6); }
    this.paintSky(zen, hor, glow, sunDir, dusk);
    const real = !!TIERS[this.tier].sky && this.night < 0.6 && wet < 0.5;
    this.atmo.visible = real; this.sky.visible = !real;
    if (real) {
      const u = this.atmo.material.uniforms, hima = this.site === 'himalaya';
      u.sunPosition.value.copy(sunDir); u.turbidity.value = (hima ? 2.2 : 4.5) + wet * 6; u.rayleigh.value = (hima ? 0.9 : 1.4) + dusk * 1.6; u.mieCoefficient.value = 0.004 + dusk * 0.004; u.mieDirectionalG.value = 0.82;
      this.skyGain.value = 0.45 + (1 - day) * 0.4; // about the 0.5 exposure the sky model is tuned for
    }
    this.scene.background = hor; this.scene.fog.color.copy(hor);
    if (this.sunS.userData.ok) { this.sunS.position.copy(sunDir).multiplyScalar(400); this.sunS.visible = el > -0.1 && wet < 0.5 && !real; this.sunS.material.color.set('#ffb070').lerp(new T.Color('#ffffff'), cl(el * 2.5)); }
    if (this.moonS.userData.ok) { this.moonS.position.copy(moonDir).multiplyScalar(400); this.moonS.visible = this.night > 0.3 && wet < 0.5; this.moonS.material.opacity = cl((this.night - 0.3) / 0.5); }
    this.stars.material.opacity = cl((this.night - 0.45) / 0.45) * (1 - wet); this.stars.visible = this.stars.material.opacity > 0.01;
    this.cloudMat.color.set('#2e3854').lerp(new T.Color('#ffffff'), day).lerp(new T.Color('#ffb08a'), dusk * 0.65); this.cloudMat.opacity = Math.min(1, 0.35 + day * 0.55 + wet * 0.4); if (wet) this.cloudMat.color.lerp(grey, wet * 0.7);
    { const q = TIERS[this.tier], vc = !!(q.sky && (!this.mobile || this.tier >= 3)) && this.r.isWebGLRenderer;
      this.vclouds.visible = vc; if (vc) { this.clouds.visible = false; const u = this.vcU; u.uSun.value.copy(sunDir); u.uCol.value.copy(this.cloudMat.color); u.uShade.value.copy(this.cloudMat.color).multiplyScalar(0.55).lerp(new T.Color('#5d6f8f'), 0.3); u.uCover.value = 0.52 - wet * 0.3; u.uOp.value = this.cloudMat.opacity; } else this.clouds.visible = this.tier > 0;
      this.motes.visible = !!q.wind && wet < 0.5 && this.r.isWebGLRenderer; this.ptU.uNight.value = cl((this.night - 0.4) / 0.4); this.ptU.uS.value = Math.max(8, (this.size || 12) * 0.9); this.ptU.uPR.value = this.r.getPixelRatio ? this.r.getPixelRatio() : 1; }
    this.halos.setNight(this.night);
    if (this.bloom) { this.bloom.strength = 0.16 + this.night * 0.5; this.bloom.threshold = 1.05 - this.night * 0.25; }
    this.placeLamps();
    const s = this.sun.shadow.camera; s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = R * 5; s.updateProjectionMatrix(); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.03;
    for (const [ck, m] of this.mats) { const k = m.userData.key; if (k === 'glass' || k === 'glow') m.emissiveIntensity = k === 'glow' ? 0.15 + this.night * 1.4 : this.night * 0.85; }
    this.skyEnv(); if (this.studio) this.studioLight(); else if (this.stageMode === 'plan') this.planLook(); this.dirty();
  }
  // Dollhouse view: the land and sky give way to a clean studio backdrop, soft even light and a shadow on an unseen floor
  // ---------- Render: a still picture traced with real bouncing light (three-gpu-pathtracer, MIT)
  canRender() { return !!(TIERS[this.tier].std && (!this.mobile || this.tier >= 2) && this.r.isWebGLRenderer && this.r.capabilities && this.r.capabilities.isWebGL2 !== false); }
  async renderStill(onProgress) {
    if (this.pt) return;
    const lib = await import('three-gpu-pathtracer');
    const { FullScreenQuad } = await import('three/addons/postprocessing/Pass.js');
    if (!this.ptr) {
      const p = this.ptr = new lib.WebGLPathTracer(this.r);
      p.renderDelay = 0; p.minSamples = 1; p.fadeDuration = 250; p.rasterizeScene = false; p.dynamicLowRes = false;
      p.tiles.set(this.mobile ? 4 : 2, this.mobile ? 4 : 2); p.bounces = this.mobile ? 3 : 7; p.filterGlossyFactor = 0.5;
      if (p.textureSize) p.textureSize.set(this.mobile ? 256 : 1024, this.mobile ? 256 : 1024);
      p.renderScale = this.mobile ? 0.6 : 1;
      this.ptDenoise = new FullScreenQuad(new lib.DenoiseMaterial());
      this.ptLib = lib;
    }
    const lib2 = this.ptLib, R = Math.max(this.size || 12, 12), keep = { env: this.scene.environment, envI: this.scene.environmentIntensity, bg: this.scene.background, fog: this.scene.fog, hidden: [], added: [], sun: this.sun.intensity, ctl: this.ctl.enabled }, inst = [];
    // what the tracer cannot draw (sky shader, sprites, many-copy meshes) steps aside; it brings its own light
    this.scene.traverse(o => {
      if (!o.visible) return;
      const m = o.material, bad = o.isInstancedMesh || o.isPoints || o.isSprite || o.isLine || o === this.overlay || o === this.blob || o === this.catcher ||
        (o.isMesh && m && (m.isShaderMaterial || m.isShadowMaterial || m.side === T.BackSide || (m.isMeshBasicMaterial && m.transparent)));
      if (bad) { o.visible = false; keep.hidden.push(o); if (o.isInstancedMesh && !Array.isArray(m) && !m.isShaderMaterial) inst.push(o); }
    });
    // many-copy meshes (trees, roof tiles, rocks, grass) are copied out as plain meshes so they appear in the picture
    let budget = this.mobile ? 120000 : 700000;
    for (const o of inst) {
      const g0 = o.geometry, per = (g0.index ? g0.index.count : g0.attributes.position.count) / 3, n = o.count;
      if (!n || per * n > budget) continue; budget -= per * n;
      const base = g0.index ? g0.toNonIndexed() : g0.clone(), parts = [], M = new T.Matrix4();
      for (const k of Object.keys(base.attributes)) if (!['position', 'normal', 'uv'].includes(k)) base.deleteAttribute(k);
      for (let i = 0; i < n; i++) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); parts.push(base.clone().applyMatrix4(M)); }
      const merged = mergeGeometries(parts); parts.forEach(g => g.dispose()); base.dispose(); if (!merged) continue;
      const mesh = new T.Mesh(merged, o.material); mesh.castShadow = o.castShadow; mesh.receiveShadow = o.receiveShadow; mesh.userData.sharedMat = true;
      this.scene.add(mesh); keep.added.push(mesh);
    }
    if (this.studio) {
      const env = new lib2.GradientEquirectTexture(64); env.topColor.set('#ffffff'); env.bottomColor.set('#d8cab6'); env.exponent = 2; env.update();
      const soft = new T.RectAreaLight('#fff8ef', 2.2, R * 1.6, R * 1.6); soft.position.copy(this.sun.position).setLength(R * 2.4); soft.lookAt(0, 0, 0);
      this.scene.add(soft); keep.added.push(soft, env);
      this.scene.environment = env; this.scene.environmentIntensity = 0.3; this.sun.intensity = 0.6;
    } else {
      const day = 1 - this.night, sky = new lib2.GradientEquirectTexture(64); sky.topColor.set(day > 0.5 ? '#5f94cf' : '#16213a'); sky.bottomColor.set(day > 0.5 ? '#dfe9f2' : '#3a3550'); sky.update(); keep.added.push(sky);
      const rt = this.hdris && await this.hdris.get(this.hdriFor());
      this.scene.background = sky; this.scene.environment = rt && rt.raw ? rt.raw : sky; const nm = this.hdriFor(); this.scene.environmentIntensity = rt && rt.raw ? (nm === 'night' ? 0.25 : nm === 'dawn' ? 0.6 : 0.75) : 0.35;
    }
    this.scene.fog = null; this.ctl.enabled = false;
    this.pt = { keep, start: performance.now(), onProgress, goal: this.mobile ? 64 : 320, limit: this.mobile ? 20000 : 40000 };
    try { this.ptr.setScene(this.scene, this.cam); this.ptr.reset(); }
    catch (e) { this.stopRender(); throw e; }
    return new Promise(res => { this.pt.done = res; });
  }
  ptFrame(now) {
    const s = this.pt; if (!s) return;
    try { this.ptr.renderSample(); } catch (e) { const d = s.done; this.stopRender(); d(null); return; }
    const n = this.ptr.samples, t = now - s.start, f = Math.min(1, Math.max(n / s.goal, n >= 24 ? t / s.limit : 0));
    if (s.onProgress) s.onProgress(f, n, this.ptr.isCompiling);
    if (f < 1) return;
    // finish: a gentle edge-keeping denoise, then copy the picture before the screen is cleared
    const q = this.ptDenoise, u = q.material.uniforms; u.map.value = this.ptr.target.texture; u.sigma.value = 2.2; u.kSigma.value = 1.5; u.threshold.value = 0.06; u.opacity.value = 1;
    this.r.setRenderTarget(null); q.render(this.r);
    let out = null;
    try { out = document.createElement('canvas'); out.width = this.canvas.width; out.height = this.canvas.height; out.getContext('2d').drawImage(this.canvas, 0, 0); } catch { out = null; }
    const d = s.done; s.finished = true; this.pt = null; this.ptHold = s; d(out);
  }
  // back to the live view
  stopRender() {
    const s = this.pt || this.ptHold; this.pt = null; this.ptHold = null; if (!s) return;
    const k = s.keep;
    k.hidden.forEach(o => { o.visible = true; });
    k.added.forEach(o => { if (o.isObject3D) { this.scene.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material && !o.userData.sharedMat) o.material.dispose(); } else if (o.dispose) o.dispose(); });
    this.scene.environment = k.env; this.scene.environmentIntensity = k.envI; this.scene.background = k.bg; this.scene.fog = k.fog; this.sun.intensity = k.sun; this.ctl.enabled = k.ctl;
    if (s.done && !s.finished) s.done(null);
    this.dirty();
  }
  setStudio(on) {
    this.studio = on;
    if (!this.catcher) {
      this.catcher = new T.Mesh(new T.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.32 })); this.catcher.receiveShadow = true; this.catcher.position.y = 0.002; this.catcher.visible = false; this.scene.add(this.catcher);
      const c = typeof document !== 'undefined' && document.createElement('canvas'), x = c && c.getContext && c.getContext('2d');
      if (x) { c.width = 8; c.height = 256; const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#f6f1ea'); g.addColorStop(0.55, '#e9e0d4'); g.addColorStop(1, '#d6c9b8'); x.fillStyle = g; x.fillRect(0, 0, 8, 256); this.studioBg = new T.CanvasTexture(c); this.studioBg.colorSpace = T.SRGBColorSpace; }
      this.fogKeep = this.scene.fog;
    }
    this.catcher.visible = false; this.land.visible = !on;
    // a soft cream base under the house, with rounded edges, like a model on a stand
    if (this.plinth) { this.scene.remove(this.plinth); this.plinth.geometry.dispose(); this.plinth = null; }
    if (on) {
      const w = (this.plotW || this.size || 12) + 4, d = (this.plotD || this.size || 12) + 4, r = Math.min(w, d) * 0.18, sh = new T.Shape(), x0 = -w / 2, z0 = -d / 2;
      sh.moveTo(x0 + r, z0); sh.lineTo(x0 + w - r, z0); sh.quadraticCurveTo(x0 + w, z0, x0 + w, z0 + r); sh.lineTo(x0 + w, z0 + d - r); sh.quadraticCurveTo(x0 + w, z0 + d, x0 + w - r, z0 + d);
      sh.lineTo(x0 + r, z0 + d); sh.quadraticCurveTo(x0, z0 + d, x0, z0 + d - r); sh.lineTo(x0, z0 + r); sh.quadraticCurveTo(x0, z0, x0 + r, z0);
      const g = new T.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 12 }).rotateX(Math.PI / 2);
      g.translate(0, -0.14, 0); // the bevel stands 0.12 above the top face
      this.plinthMat = this.plinthMat || new T.MeshStandardMaterial({ color: '#ece3d7', roughness: 0.82 });
      this.plinth = new T.Mesh(g, this.plinthMat); this.plinth.receiveShadow = true; this.scene.add(this.plinth);
    }
    if (!on) { this.scene.fog = this.fogKeep; this.rain.show(this.weather === 'rain'); }
    this.setTime(this.time);
  }
  studioLight() {
    const R = Math.max(this.size || 12, 12);
    this.atmo.visible = false; this.sky.visible = false; this.clouds.visible = false; this.stars.visible = false; this.sunS.visible = false; this.moonS.visible = false; this.rain.lines.visible = false; this.vclouds.visible = false; this.motes.visible = false;
    this.scene.background = this.studioBg || new T.Color('#e9e0d4'); this.scene.fog = null;
    // the light follows the time of day, from soft morning to warm evening, always bright enough to see inside
    const a = Math.min(1, Math.max(0, (this.time - 6) / 12)) * Math.PI, up = Math.sin(a);
    this.sun.position.set(Math.cos(a) * R * 1.6, R * (0.7 + up * 1.5), R * 1.1); this.sun.color.set('#ffd6aa').lerp(new T.Color('#fff7ee'), up); this.sun.intensity = 1.7 + up * 0.7;
    this.hemi.color.set('#ffffff'); this.hemi.groundColor.set('#d9cfc3'); this.hemi.intensity = TIERS[this.tier].std ? 0.55 : 1.1;
    this.halos.setNight(0); this.night = 0;
    if (this.bloom) { this.bloom.strength = 0.1; this.bloom.threshold = 1; }
    if (TIERS[this.tier].std && this.r.isWebGLRenderer) { try { if (!this.pmrem) this.pmrem = new T.PMREMGenerator(this.r); if (!this.roomEnv) this.roomEnv = this.pmrem.fromScene(new RoomEnvironment(), 0.04); this.scene.environment = this.roomEnv.texture; this.scene.environmentIntensity = 0.95; } catch { /* plain light */ } }
    this.placeLamps();
  }
  // on High and Ultra, the sky lights and reflects off shiny things (marble, brass, glass, water)
  // Balanced and up: light and reflections come from a real photographed sky (CC0 HDRIs from Poly Haven), chosen by time of day
  hdriFor() { const t = this.time; return this.night > 0.75 ? 'night' : (t < 8 || t > 17) ? 'dawn' : this.site === 'himalaya' ? 'sky' : this.site === 'estate' ? 'forest' : 'park'; }
  hdri(name) {
    this.hdris = this.hdris || new Map();
    if (this.hdris.has(name)) return this.hdris.get(name);
    const p = new EXRLoader().loadAsync('hdri/' + name + '.exr').then(tex => {
      if (!this.pmrem) this.pmrem = new T.PMREMGenerator(this.r);
      tex.mapping = T.EquirectangularReflectionMapping; const rt = this.pmrem.fromEquirectangular(tex); rt.raw = tex; return rt;
    }).catch(() => null);
    this.hdris.set(name, p); return p;
  }
  skyEnv(now) {
    const q = TIERS[this.tier];
    if (!q.std || !this.r.isWebGLRenderer) { if (this.scene.environment) { this.scene.environment = null; this.hemiK = 1; } return; }
    if (this.mobile && this.tier < 3) {
      // phones below High: the light, built-in room light, no photographed sky to download and process
      try { if (!this.pmrem) this.pmrem = new T.PMREMGenerator(this.r); if (!this.roomEnv) this.roomEnv = this.pmrem.fromScene(new RoomEnvironment(), 0.04); this.scene.environment = this.roomEnv.texture; this.scene.environmentIntensity = 0.65 * (1 - this.night * 0.7); } catch { /* sky light only */ }
      return;
    }
    if (!this.noHdri) {
      const name = this.hdriFor();
      if (!this.scene.environment || this.scene.environment === (this.envRT && this.envRT.texture)) {
        try { if (!this.pmrem) this.pmrem = new T.PMREMGenerator(this.r); if (!this.roomEnv) this.roomEnv = this.pmrem.fromScene(new RoomEnvironment(), 0.04); this.scene.environment = this.roomEnv.texture; this.scene.environmentIntensity = 0.65 * (1 - this.night * 0.7); } catch { /* keeps the sky's own light */ }
      }
      this.hdri(name).then(rt => {
        if (!rt) { this.noHdri = true; this.skyEnv(); return; }
        if (!TIERS[this.tier].std || this.hdriFor() !== name || this.studio) return;
        this.scene.environment = rt.texture; this.scene.environmentIntensity = name === 'night' ? 0.25 : name === 'dawn' ? 0.6 : 0.75;
        this.scene.environmentRotation.y = 1.2; this.dirty();
      });
      return;
    }
    clearTimeout(this.envT);
    this.envT = setTimeout(() => {
      try {
        if (!this.pmrem) { this.pmrem = new T.PMREMGenerator(this.r); this.envScene = new T.Scene(); this.envScene.add(new T.Mesh(this.sky.geometry, this.sky.material)); this.envGround = new T.Mesh(new T.CircleGeometry(400, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#4d5a3a' })); this.envGround.position.y = -2; this.envScene.add(this.envGround); }
        this.envGround.material.color.set('#3c4a2c').multiplyScalar(0.25 + (1 - this.night) * 0.75);
        const rt = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 1000);
        if (this.envRT) this.envRT.dispose(); this.envRT = rt; this.scene.environment = rt.texture; this.scene.environmentIntensity = 0.55; this.dirty();
      } catch { this.scene.environment = null; }
    }, now ? 0 : 250);
  }

  // the lamps go to the biggest rooms on the floors that are showing
  setRooms(rooms) { this.rooms = rooms || []; this.placeLamps(); }
  placeLamps() {
    if (!this.lamps) return;
    const on = TIERS[this.tier].lamps, list = this.rooms.slice().sort((a, b) => b[3] - a[3]);
    this.lamps.forEach((l, i) => { const r = list[i]; l.visible = !!on; if (r) { l.position.set(r[0], r[1], r[2]); l.intensity = this.night * (3 + Math.min(5, r[3] * 0.25)); l.distance = 4 + Math.sqrt(r[3]) * 1.6; } else l.intensity = 0; });
  }
  setWeather(w) { this.weather = w; this.rain.show(w === 'rain'); this.setTime(this.time); }

  // celebration: fireworks, twinkling lights, continuous drawing while it lasts
  celebrate(on, opts) { if (on) { this.party = true; this.fx.start(opts); } else { this.fx.stop(); } this.dirty(); }

  // ---- the land around the plot
  setSite(site, w, d) {
    this.land.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    if (this.scatterG) { this.scatterG.userData.mat.dispose(); this.scatterG = null; }
    this.landMats.forEach(m => m.dispose()); this.landMats = [];
    this.land.clear(); this.size = Math.max(w, d); this.plotW = w; this.plotD = d; this.site = site;
    const S = SITES[site] || SITES.flat, R = 90, seg = ['hill', 'river', 'beach', 'estate', 'lake'].includes(site) ? 80 : site === 'himalaya' ? 110 : 48;
    const hx = w / 2 + 2, hz = d / 2 + 2;
    const height = (x, z) => {
      const dx = Math.max(0, Math.abs(x) - hx), dz = Math.max(0, Math.abs(z) - hz), out = Math.hypot(dx, dz), n = Math.sin(x * 0.11) * Math.cos(z * 0.13) + Math.sin(x * 0.05 + z * 0.07);
      if (site === 'hill') return z < 0 ? out * 0.55 + n * 1.5 * Math.min(1, out / 10) : -out * 0.32 + n * Math.min(1, out / 10);
      if (site === 'river') { const rx = x - (w / 2 + 9); return Math.abs(rx) < 5 ? -1.6 + Math.abs(rx) * 0.08 : Math.abs(rx) < 8 ? -1.2 * (8 - Math.abs(rx)) / 3 : n * 0.3 * Math.min(1, out / 8); }
      if (site === 'beach') { const sz = z - (d / 2 + 10); return sz > 0 ? -sz * 0.12 : n * 0.15 * Math.min(1, out / 8); }
      if (site === 'estate') return (n * 2.2 + Math.sin(x * 0.03) * 3) * Math.min(1, out / 12) + out * 0.06;
      if (site === 'himalaya') { const rid = 1 - Math.abs(Math.sin(x * 0.045 + Math.cos(z * 0.03) * 1.7) * Math.cos(z * 0.052 - x * 0.02)), k = Math.max(0, out - 6); return n * 0.5 * Math.min(1, out / 8) + Math.pow(k / 84, 1.6) * (38 + rid * 30) + rid * Math.min(1, k / 30) * 6; }
      if (site === 'lake') { const lz = -(z + d / 2 + 6); if (lz > 0 && lz < 45) return -1.4 * Math.min(1, lz / 4); if (lz >= 45) return Math.min(18, (lz - 45) * 0.7) + n * 2; return n * 0.25 * Math.min(1, out / 8); }
      return 0;
    };
    const g = new T.PlaneGeometry(R * 2, R * 2, seg, seg); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4);
    const groundKey = site === 'beach' ? '#d8c08c' : site === 'city' ? '#7b8f5e' : site === 'himalaya' ? '#ffffff' : 'lawn';
    // the ground is not one flat colour: greener and drier patches, worn earth near the plot, wet sand by the water
    const col = new Float32Array(p.count * 3), cc = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
      const n1 = Math.sin(x * 0.21 + Math.cos(z * 0.17) * 2) * Math.cos(z * 0.19 - x * 0.05), n2 = Math.sin(x * 0.67 + z * 0.41) * Math.sin(z * 0.73 - x * 0.29);
      const edge = Math.max(Math.abs(x) - w / 2, Math.abs(z) - d / 2), worn = edge < 3 ? (3 - Math.max(0, edge)) / 3 : 0;
      let r = 1 + n1 * 0.1 + n2 * 0.05, gg = 1 + n1 * 0.13 + n2 * 0.05, b = 1 + n1 * 0.05;
      if (n1 > 0.45) { r += 0.12; gg += 0.04; b -= 0.06; } // dry grass
      if (site !== 'beach' && site !== 'city') { r = r * (1 - worn * 0.25) + worn * 0.42; gg = gg * (1 - worn * 0.25) + worn * 0.3; b = b * (1 - worn * 0.25) + worn * 0.2; }
      if (y < -0.3) { const wet = Math.min(1, (-0.3 - y) * 1.5); r *= 1 - wet * 0.35; gg *= 1 - wet * 0.3; b *= 1 - wet * 0.25; }
      if (site === 'hill' || site === 'lake') { const hi = Math.min(1, Math.max(0, y - 6) / 10); r += hi * 0.12; gg -= hi * 0.06; b += hi * 0.05; }
      if (site === 'himalaya') { // meadow, then bare rock on steep ground, and snow up high
        const ny = g.attributes.normal.getY(i), steep = 1 - ny, line = 13 + n2 * 3 + n1 * 2;
        const grass = [0.15 + n2 * 0.03, 0.22 + n1 * 0.04, 0.08], rock = [0.2 + n2 * 0.03, 0.19 + n2 * 0.03, 0.18], snow = [0.86, 0.89, 0.93];
        const kr = Math.min(1, Math.max(0, (steep - 0.25) * 3, (y - 6) / 6)), ks = Math.min(1, Math.max(0, (y - line) / 3)) * (steep > 0.55 ? 0.45 : 1);
        const c3 = [0, 1, 2].map(j => (grass[j] * (1 - kr) + rock[j] * kr) * (1 - ks) + snow[j] * ks);
        if (worn) { c3[0] = c3[0] * (1 - worn * 0.5) + worn * 0.16; c3[1] = c3[1] * (1 - worn * 0.5) + worn * 0.12; c3[2] = c3[2] * (1 - worn * 0.5) + worn * 0.07; }
        r = c3[0]; gg = c3[1]; b = c3[2];
      }
      cc.setRGB(r, gg, b); col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const ground = new T.Mesh(g, seg > 1 || site !== 'city' ? this.mat(groundKey, true) : this.mat(groundKey)); ground.name = 'ground'; this.land.add(ground);
    // a wide plain beyond the land, so the edge of the world melts into the haze
    const skirt = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), this.mat(site === 'beach' ? 'water' : site === 'himalaya' ? '#7d8a86' : groundKey)); skirt.position.y = site === 'beach' ? -0.75 : -0.4; this.land.add(skirt);
    if (site === 'himalaya') this.peaks(); if (site === 'himalaya' || site === 'hill') this.rocks(site, w, d, height);
    const flat = (mat, x, z, sx, sz, y = 0.01) => { const m = new T.Mesh(new T.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), this.mat(mat)); m.position.set(x, y, z); this.land.add(m); return m; };
    // the plot boundary
    const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]].map(([x, z]) => new T.Vector3(x, 0.04, z));
    const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 })); this.land.add(line);
    const roadZ = d / 2 + 5;
    if (site === 'flat' || site === 'city' || site === 'village') flat(site === 'village' ? '#9c7b55' : '#46484b', 0, roadZ, R * 2, site === 'village' ? 4 : 7, 0.02);
    if (site === 'city' || site === 'flat') { flat('#b5b0a6', 0, d / 2 + 1, R * 2, 2, 0.03); }
    const water = (x, z, sx, sz, y) => { const m = flat('water', x, z, sx, sz, y), u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * sx / 4, u.getY(i) * sz / 4); return m; };
    if (site === 'river') water(w / 2 + 9, 0, 12, R * 2, -0.75);
    if (site === 'beach') water(0, d / 2 + 10 + 45, R * 2, 90, -0.6);
    if (site === 'lake') water(0, -(d / 2 + 6) - 24, R * 2, 46, -0.6);
    if (site === 'estate') this.coffee(w, d, height);
    if (site === 'himalaya') { const m = water(-(w / 2 + 16), d / 2 + 14, 9, 7, 0.02); m.scale.set(1, 1, 1); }
    if (site === 'village') { let s = 3; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 120, z = (rnd() - 0.5) * 120; if (Math.abs(x) < w / 2 + 6 && Math.abs(z) < d / 2 + 9) continue; flat(['#7fb446', '#9fc44f', '#6a9a3a', '#b7b25a'][i % 4], x, z, 10 + rnd() * 10, 8 + rnd() * 8, 0.015); } }
    if (site === 'city') this.neighbours(w, d);
    this.trees(site, w, d, height);
    this.scatter(site, w, d, height);
    this.ground = ground; this.applyShadows(); this.dirty();
  }
  // grass tufts and wild flowers around the plot (Balanced quality and above)
  scatter(site, w, d, height) {
    if (site === 'beach' || site === 'city') return;
    let k = 5; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    const ok = (x, z) => {
      if (Math.abs(x) < w / 2 + 1.2 && Math.abs(z) < d / 2 + 1.2) return false;
      if ((site === 'flat' || site === 'village') && Math.abs(z - (d / 2 + 5)) < (site === 'village' ? 2.5 : 4.5)) return false;
      if (site === 'flat' && Math.abs(z - (d / 2 + 1)) < 1.2) return false;
      const y = height(x, z); return y > -0.25 && (site !== 'himalaya' || y < 7);
    };
    const blade = [], b = 0.06, hh = 0.36;
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, c = Math.cos(a) * b, s2 = Math.sin(a) * b, lean = 0.05; blade.push(-c, 0, -s2, c, 0, s2, lean * Math.cos(a + 1), hh, lean * Math.sin(a + 1)); }
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(blade, 3)); tg.computeVertexNormals();
    // darker at the root, lighter at the tip, and normals pointing up so blades catch the sun like the lawn
    const tc = [], nrm = tg.attributes.normal; for (let i = 0; i < blade.length / 3; i++) { const t = blade[i * 3 + 1] / hh; tc.push(0.45 + t * 0.75, 0.5 + t * 0.7, 0.45 + t * 0.6); nrm.setXYZ(i, 0, 1, 0); }
    tg.setAttribute('color', new T.Float32BufferAttribute(tc, 3));
    const fg = new T.IcosahedronGeometry(0.06, 0).translate(0, 0.3, 0);
    const mat = new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide, vertexColors: true });
    const fgc = []; for (let i = 0; i < fg.attributes.position.count; i++) fgc.push(1, 1, 1); fg.setAttribute('color', new T.Float32BufferAttribute(fgc, 3));
    const dens = TIERS[this.tier].grass || 3500, nT = Math.round((site === 'estate' ? 0.4 : 1) * dens), nF = Math.round((site === 'estate' ? 0.06 : 0.2) * dens);
    const tufts = new T.InstancedMesh(tg, mat, nT), flowers = new T.InstancedMesh(fg, mat, nF);
    const M = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), c = new T.Color(), up = new T.Vector3(0, 1, 0);
    const place = (mesh, n, col) => {
      let i = 0;
      for (let tries = 0; i < n && tries < n * 6; tries++) {
        const a = rnd() * Math.PI * 2, r = 4 + Math.pow(rnd(), 0.7) * 48, x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (!ok(x, z)) continue;
        const s3 = 0.7 + rnd() * 0.9; q.setFromAxisAngle(up, rnd() * 6.28);
        mesh.setMatrixAt(i, M.compose(v.set(x, height(x, z), z), q, sc.set(s3, s3, s3))); mesh.setColorAt(i, col(c)); i++;
      }
      mesh.count = i;
    };
    place(tufts, nT, c2 => c2.setHSL(0.24 + rnd() * 0.07, 0.45 + rnd() * 0.2, 0.22 + rnd() * 0.12, T.SRGBColorSpace));
    const fc = ['#f2911b', '#f7c531', '#ffffff', '#e2457a', '#9b59d0', '#e8433a'];
    place(flowers, nF, c2 => c2.set(fc[Math.floor(rnd() * fc.length)]));
    this.scatterG = new T.Group(); this.scatterG.add(tufts, flowers); this.scatterG.visible = this.tier >= 1; this.scatterG.userData.mat = mat; this.land.add(this.scatterG);
  }
  // a ring of snowy peaks far away, softened by the haze
  peaks() {
    const seg = 160, rows = 9, pos = [], col = [], idx = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, t = j / rows, r = 150 + t * 270;
      const ridge = Math.pow(Math.abs(Math.sin(a * 3.1 + 0.7) * 0.6 + Math.sin(a * 7.3 + 2.1) * 0.3 + Math.sin(a * 17.9) * 0.1), 0.8);
      const hgt = Math.sin(t * Math.PI * 0.92) * (32 + ridge * 85) * (0.75 + 0.25 * Math.sin(a * 2 + 1)) - 4;
      pos.push(Math.cos(a) * r, hgt, Math.sin(a) * r);
      const sn = Math.min(1, Math.max(0, (hgt - 38 - Math.sin(a * 11) * 8) / 18)), rk = 0.17 + Math.sin(a * 31 + t * 5) * 0.03;
      col.push(rk * (1 - sn) + 0.9 * sn, rk * (1 - sn) + 0.92 * sn, (rk + 0.02) * (1 - sn) + 0.96 * sn);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true }); this.landMats.push(m);
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; this.land.add(mesh);
  }
  // boulders on the slopes
  rocks(site, w, d, height) {
    let s = 21; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const spots = []; for (let i = 0; i < 260 && spots.length < (site === 'himalaya' ? 70 : 30); i++) { const x = (rnd() - 0.5) * 150, z = (rnd() - 0.5) * 150; if (Math.abs(x) < w / 2 + 5 && Math.abs(z) < d / 2 + 9) continue; spots.push([x, height(x, z), z, 0.4 + Math.pow(rnd(), 2) * 2.2, rnd()]); }
    const m = new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true }); this.landMats.push(m);
    const im = new T.InstancedMesh(makeRock(3), m, spots.length), M = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), e = new T.Euler();
    spots.forEach(([x, y, z, k, r], i) => im.setMatrixAt(i, M.compose(v.set(x, y - k * 0.25, z), q.setFromEuler(e.set(r * 0.4, r * 6.28, 0)), sc.set(k, k * (0.6 + r * 0.3), k * (0.8 + r * 0.4)))));
    im.userData.cast = 1; this.land.add(im);
  }
  // rows of coffee bushes on the estate
  coffee(w, d, height) {
    const spots = [];
    for (let z = -72; z <= 72; z += 3) for (let x = -72; x <= 72; x += 2) {
      if ((Math.abs(x) < w / 2 + 4 && Math.abs(z) < d / 2 + 4) || Math.hypot(x, z) > 76) continue;
      const jx = x + Math.sin(z * 0.7) * 0.4; spots.push([jx, height(jx, z), z, 0.8 + ((x * 7 + z * 13) % 5) * 0.06]);
    }
    const g = new T.IcosahedronGeometry(0.75, 0).scale(1, 0.8, 1).translate(0, 0.55, 0), m = new T.InstancedMesh(g, this.mat('pine'), spots.length);
    const M = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
    spots.forEach(([x, y, z, k], i) => { m.setMatrixAt(i, M.compose(v.set(x, y, z), q, sc.set(k, k, k))); });
    this.land.add(m);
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
    const spots = [], n = site === 'city' ? 8 : site === 'flat' ? 30 : site === 'himalaya' ? 90 : 52;
    for (let i = 0; i < n * 3 && spots.length < n; i++) {
      const x = (rnd() - 0.5) * 130, z = (rnd() - 0.5) * 130;
      if (Math.abs(x) < w / 2 + 4 && Math.abs(z) < d / 2 + 8) continue;
      if ((site === 'flat' || site === 'city' || site === 'village') && Math.abs(z - (d / 2 + 5)) < 5) continue;
      if (site === 'river' && Math.abs(x - (w / 2 + 9)) < 8) continue;
      if (site === 'beach' && z > d / 2 + 9) continue;
      if (site === 'city' && Math.abs(z) < d / 2 + 26) continue;
      if (site === 'lake' && z < -(d / 2 + 5) && z > -(d / 2 + 52)) continue;
      if (site === 'himalaya' && height(x, z) > 11) continue;
      spots.push([x, height(x, z), z, 0.75 + rnd() * 0.55, rnd()]);
    }
    const palmy = site === 'beach' || site === 'village' || site === 'river';
    const kinds = site === 'himalaya' ? ['pine', 'pine', 'pine2'] : site === 'estate' ? ['oak', 'oak', 'broad'] : palmy ? ['palm', 'palm', 'broad'] : ['broad', 'broad', 'broad'];
    // three shapes of tree, each drawn as one batch of copies
    const q = TIERS[this.tier], leafMat = this.mat('leaf', true).clone(); leafMat.color.set('#ffffff');
    if (q.wind) windy(leafMat, this.wind);
    const barkMat = this.mat('bark', true).clone(); barkMat.color.set('#ffffff');
    this.landMats.push(leafMat, barkMat);
    for (let v = 0; v < 3; v++) {
      const mine = spots.filter((_, i) => i % 3 === v); if (!mine.length) continue;
      const g = makeTree(kinds[v], v + 1 + (site.length * 3));
      const a = new T.InstancedMesh(g.wood, barkMat, mine.length), b = new T.InstancedMesh(g.leaves, leafMat, mine.length);
      const m = new T.Matrix4(), qt = new T.Quaternion(), p = new T.Vector3(), sc = new T.Vector3();
      mine.forEach(([x, y, z, k, r], i) => { qt.setFromAxisAngle(new T.Vector3(0, 1, 0), r * 6.28); m.compose(p.set(x, y - 0.05, z), qt, sc.set(k, k * (0.9 + r * 0.2), k)); a.setMatrixAt(i, m); b.setMatrixAt(i, m); });
      a.userData.cast = b.userData.cast = 1; this.land.add(a, b);
    }
  }
}

// a canvas picture as a texture, or null where the browser cannot draw
const texCache = new Map();
function ctex(name) {
  if (texCache.has(name)) return texCache.get(name);
  const c = proc(name), t = c ? new T.CanvasTexture(c) : null; if (t) t.colorSpace = T.SRGBColorSpace;
  texCache.set(name, t); return t;
}

// soft glows around lamps, flames and string lights, seen after sunset
class Halos {
  constructor(W) {
    this.W = W; this.night = 0; const map = ctex('glow');
    this.sets = [0.5, 0.34, 1.5].map(size => {
      const m = new T.PointsMaterial({ size, map, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
      const p = new T.Points(new T.BufferGeometry(), m); p.frustumCulled = false; p.renderOrder = 5; p.visible = false; W.scene.add(p); return p;
    });
  }
  // list of [x, y, z, colour, kind]: kind 0 string light, 1 flame, 2 lamp
  set(list) {
    const caps = [1200, 300, 160];
    this.sets.forEach((p, kind) => {
      let mine = list.filter(l => l[4] === kind);
      if (mine.length > caps[kind]) { const step = mine.length / caps[kind]; mine = Array.from({ length: caps[kind] }, (_, i) => mine[Math.floor(i * step)]); }
      const pos = new Float32Array(mine.length * 3), col = new Float32Array(mine.length * 3), c = new T.Color();
      mine.forEach((l, i) => { pos.set([l[0], l[1], l[2]], i * 3); c.set(l[3]); col.set([c.r, c.g, c.b], i * 3); });
      p.geometry.dispose(); p.geometry = new T.BufferGeometry();
      p.geometry.setAttribute('position', new T.BufferAttribute(pos, 3)); p.geometry.setAttribute('color', new T.BufferAttribute(col, 3));
      p.userData.base = col.slice(); p.userData.n = mine.length;
    });
    this.setNight(this.night);
  }
  setNight(n) {
    this.night = n;
    this.sets.forEach((p, kind) => { const o = Math.max(0, Math.min(1, (n - 0.15) / 0.55)) * (kind === 2 ? 0.75 : 1); p.material.opacity = o; p.visible = o > 0.01 && p.userData.n > 0; });
  }
  // string lights chase and flames flicker during a celebration; reset puts them back
  animate(now, reset) {
    this.sets.forEach((p, kind) => {
      const b = p.userData.base, a = p.geometry.attributes.color; if (!b || !a || kind === 2) return;
      for (let i = 0, n = b.length / 3; i < n; i++) {
        const k = reset ? 1 : kind === 0 ? 0.3 + 0.7 * Math.max(0, Math.sin(now * 0.005 - i * 0.55)) : 0.72 + 0.28 * Math.sin(now * 0.021 + i * 2.7) * Math.sin(now * 0.013 + i);
        a.array[i * 3] = b[i * 3] * k; a.array[i * 3 + 1] = b[i * 3 + 1] * k; a.array[i * 3 + 2] = b[i * 3 + 2] * k;
      }
      a.needsUpdate = true;
    });
  }
}

// fireworks and flower pots (anar): one pool of sparks drawn in a single call
class Fireworks {
  constructor(W) {
    this.W = W; const N = this.max = 3000;
    this.P = new Float32Array(N * 3); this.V = new Float32Array(N * 3); this.C = new Float32Array(N * 3); this.L = new Float32Array(N); this.M = new Float32Array(N); this.K = new Uint8Array(N); this.n = 0;
    this.out = new Float32Array(N * 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.P, 3)); g.setAttribute('color', new T.BufferAttribute(this.out, 3)); g.setDrawRange(0, 0);
    this.points = new T.Points(g, new T.PointsMaterial({ size: 0.6, map: ctex('glow'), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 6; W.scene.add(this.points);
    this.on = false; this.timer = 0; this.c = new T.Color(); this.trail = new T.Color(1, 0.7, 0.35);
  }
  start({ colours = ['#ffcf4a', '#ff5a4f', '#5bea78', '#ffffff'], centre = new T.Vector3(), span = 12, top = 8, fountains = [], onBoom } = {}) {
    this.on = true; this.colours = colours.map(c => new T.Color(c)); this.centre = centre; this.span = span; this.top = top; this.fountains = fountains; this.onBoom = onBoom; this.timer = 0.3; this.points.visible = true;
    this.burstN = [55, 80, 120, 150, 190][this.W.tier] || 80;
  }
  stop() { this.on = false; }
  spawn(x, y, z, vx, vy, vz, col, life, kind = 0) {
    if (this.n >= this.max) return; const i = this.n++, j = i * 3;
    this.P[j] = x; this.P[j + 1] = y; this.P[j + 2] = z; this.V[j] = vx; this.V[j + 1] = vy; this.V[j + 2] = vz;
    this.C[j] = col.r; this.C[j + 1] = col.g; this.C[j + 2] = col.b; this.L[i] = this.M[i] = life; this.K[i] = kind;
  }
  burst(x, y, z) {
    const r = Math.random(), A = this.colours[Math.floor(Math.random() * this.colours.length)], B = this.colours[Math.floor(Math.random() * this.colours.length)];
    const kind = r < 0.4 ? 'peony' : r < 0.6 ? 'ring' : r < 0.8 ? 'willow' : 'double', n = this.burstN;
    const gold = new T.Color('#ffc65a');
    for (let i = 0; i < n; i++) {
      let dx, dy, dz;
      if (kind === 'ring') { const a = i / n * Math.PI * 2; dx = Math.cos(a); dy = Math.sin(a) * 0.25; dz = Math.sin(a); }
      else { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u); dx = s * Math.cos(a); dy = u; dz = s * Math.sin(a); }
      const sp = (kind === 'willow' ? 5 : 8) * (0.85 + Math.random() * 0.3) * (kind === 'double' && i % 2 ? 0.55 : 1);
      this.spawn(x, y, z, dx * sp, dy * sp, dz * sp, kind === 'willow' ? gold : kind === 'double' && i % 2 ? B : A, kind === 'willow' ? 2.6 : 1.4 + Math.random() * 0.5, kind === 'willow' ? 3 : 0);
    }
    if (this.onBoom) this.onBoom(kind);
  }
  update(dt, now) {
    const c = this.centre;
    if (this.on) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0.5 + Math.random() * 0.9;
        const x = c.x + (Math.random() - 0.5) * this.span, z = c.z + this.span * 0.55 + Math.random() * 6, h = this.top + 7 + Math.random() * 9;
        this.spawn(x, 0.3, z, (c.x - x) * 0.05, 17, (c.z - z) * 0.1, new T.Color('#ffd9a0'), h / 17, 1);
        if (this.onBoom) this.onBoom('launch');
      }
      for (const f of this.fountains) for (let k = 0; k < 4; k++) {
        const a = Math.random() * Math.PI * 2, s = Math.random() * 1.1;
        this.spawn(f.x, f.y + 0.15, f.z, Math.cos(a) * s, 3.6 + Math.random() * 2.2, Math.sin(a) * s, this.c.setHSL(0.09 + Math.random() * 0.05, 1, 0.55 + Math.random() * 0.3), 0.7 + Math.random() * 0.5, 2);
      }
    }
    const P = this.P, V = this.V;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3; this.L[i] -= dt;
      if (this.L[i] <= 0) {
        if (this.K[i] === 1) this.burst(P[j], P[j + 1], P[j + 2]);
        const l = --this.n, q = l * 3;
        if (i !== l) { P[j] = P[q]; P[j + 1] = P[q + 1]; P[j + 2] = P[q + 2]; V[j] = V[q]; V[j + 1] = V[q + 1]; V[j + 2] = V[q + 2]; this.C[j] = this.C[q]; this.C[j + 1] = this.C[q + 1]; this.C[j + 2] = this.C[q + 2]; this.L[i] = this.L[l]; this.M[i] = this.M[l]; this.K[i] = this.K[l]; i--; }
        continue;
      }
      const k = this.K[i], g = k === 1 ? 0 : k === 3 ? 2.6 : k === 2 ? 6 : 4.2, drag = k === 3 ? 0.97 : 0.985;
      V[j + 1] -= g * dt; V[j] *= drag; V[j + 1] *= drag; V[j + 2] *= drag;
      P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
      if (k === 1 && Math.random() < 0.6) this.spawn(P[j], P[j + 1] - 0.2, P[j + 2], (Math.random() - 0.5) * 0.6, -1, (Math.random() - 0.5) * 0.6, this.trail, 0.35, 0);
    }
    const out = this.out;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3, t = this.L[i] / this.M[i], tw = this.K[i] === 3 ? (0.6 + 0.4 * Math.sin(now * 0.05 + i)) : 1, f = Math.pow(t, 1.3) * tw;
      out[j] = this.C[j] * f; out[j + 1] = this.C[j + 1] * f; out[j + 2] = this.C[j + 2] * f;
    }
    const g = this.points.geometry; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.setDrawRange(0, this.n);
    if (!this.on && !this.n) { this.points.visible = false; return false; }
    return true;
  }
}

// monsoon rain: short falling streaks around the camera, and now and then a flash of lightning
class Rain {
  constructor(W) {
    this.W = W; this.n = 0; this.flash = 0;
    this.lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#c9d6e4', transparent: true, opacity: 0.5, depthWrite: false }));
    this.lines.frustumCulled = false; this.lines.visible = false; W.scene.add(this.lines);
  }
  show(on) {
    if (on && !this.n) {
      const n = this.n = [500, 900, 1400, 1800, 2200][this.W.tier] || 900, P = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 50, y = Math.random() * 30, z = (Math.random() - 0.5) * 50; P.set([x, y, z, x - 0.04, y - 0.55, z + 0.02], i * 6); }
      const g = this.lines.geometry; g.setAttribute('position', new T.BufferAttribute(P, 3));
    }
    this.lines.visible = on; this.W.dirty();
  }
  update(dt, now) {
    const c = this.W.cam.position, P = this.lines.geometry.attributes.position; if (!P) return;
    this.lines.position.set(Math.round(c.x / 10) * 10, 0, Math.round(c.z / 10) * 10);
    const a = P.array, fall = 15 * dt;
    for (let i = 0; i < a.length; i += 6) { a[i + 1] -= fall; a[i + 4] -= fall; a[i] -= fall * 0.07; a[i + 3] -= fall * 0.07; if (a[i + 4] < 0) { const x = (Math.random() - 0.5) * 50, z = (Math.random() - 0.5) * 50, y = 28 + Math.random() * 4; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = x - 0.04; a[i + 4] = y - 0.55; a[i + 5] = z + 0.02; } }
    P.needsUpdate = true;
    // lightning
    if (!this.flash && Math.random() < dt / 11) { this.flash = now; this.base = this.W.hemi.intensity; if (this.W.onThunder) this.W.onThunder(); }
    if (this.flash) {
      const t = (now - this.flash) / 1000, k = t < 0.08 ? 1 : t < 0.16 ? 0.2 : t < 0.26 ? 0.8 : 0;
      this.W.hemi.intensity = this.base + k * 2.2;
      if (t > 0.3) { this.W.hemi.intensity = this.base; this.flash = 0; }
    }
  }
}
