// Turns the plan into geometry. Every vertex carries aC = (wall direction, base height, seed, drop stage),
// so walls can be lowered, raised brick by brick or dropped into place by the shader without rebuilding.
import * as T from 'three';
import { S, W, D, NF, X, Z, FB, STOREY, CLEAR, BASE, TX, TI, TYPES, PAINT, own, inn, open, room, runs, edgesOf, doorstep, kind, kinds, stairs, hasFloor, topFloor, cells, bigRect, land } from './plan.js';

// Diffuse skylight comes from lights we control (so it can be shadowed), never from the reflection map.
T.ShaderChunk.lights_fragment_maps = T.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '');

export const U = { uCut: { value: new Float32Array(19).fill(99) }, uRise: { value: new Float32Array(3).fill(99) }, uDrop: { value: new Float32Array(10).fill(1) }, uIn: { value: new T.Vector2(.6, .5) }, uTime: { value: 0 }, uLit: { value: 0 }, uLawn: { value: 1 }, uAge: { value: 0 }, uDirt: { value: null } };
// Age: a coarse 3D map of what has been cleaned (red) and glazed (green), used by the rescue game.
export const VOX = { n: [54, 30, 48], min: [-9, -.6, -8], size: [18, 14, 16] };
{ const d = new Uint8Array(VOX.n[0] * VOX.n[1] * VOX.n[2] * 2).fill(255), t = new T.Data3DTexture(d, ...VOX.n); t.format = T.RGFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uDirt.value = t; }

const CUT = `{int d=int(aC.x+.5);bool hide=false;
if(d<18){int f=d/6;float fb=${BASE}+${STOREY}.*float(f);float rise=uRise[f];
#ifdef IS_CAP
rise-=.075;
#endif
float top=fb+min(uCut[d],rise);if(aC.y>top-.004)hide=true;else transformed.y=min(transformed.y,top);}
else if(d==18)transformed.y=min(transformed.y,uCut[18]);
int k=int(aC.w+.5);if(k>0){float t=clamp((uDrop[k]*1.5-aC.z)*2.,0.,1.);if(t<=0.)hide=true;
#ifndef IS_TILE
transformed.y+=(1.-t*t)*(k==4?.8:5.);
#endif
}
if(hide)transformed=vec3(0.,-60.,0.);}
`;
const CUTP = 'attribute vec4 aC;uniform float uCut[19];uniform float uRise[3];uniform float uDrop[10];varying vec3 vWP;varying vec4 vC;\n';
const UVFIX = `vWP=transformed;vC=aC;if(abs(normal.y)<.3){vec2 uv2=uv;uv2.y+=clamp(transformed.y-position.y,-4.,0.);
#ifdef USE_MAP
vMapUv=(mapTransform*vec3(uv2,1.)).xy;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv=(normalMapTransform*vec3(uv2,1.)).xy;
#endif
}
`;
const NOISE = `float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 a=i.xy+i.z*vec2(37.,17.);return mix(mix(mix(h21(a),h21(a+vec2(1,0)),f.x),mix(h21(a+vec2(0,1)),h21(a+vec2(1,1)),f.x),f.y),mix(mix(h21(a+vec2(37,17)),h21(a+vec2(38,17)),f.x),mix(h21(a+vec2(37,18)),h21(a+vec2(38,18)),f.x),f.y),f.z);}
vec2 ageAt(vec3 p){return texture(uDirt,(p-vec3(${VOX.min.map(v => v.toFixed(2))}))/vec3(${VOX.size.map(v => v.toFixed(2))})).rg;}
`;
const GRIME = `if(uAge>.001&&vC.w<8.5){float dz=uAge*(1.-smoothstep(.25,.8,ageAt(vWP).r));if(dz>.004){float a=n3(vWP*1.3+4.)*.55+n3(vWP*4.1)*.3+n3(vWP*13.)*.15,st=n3(vec3(vWP.xz*5.,vWP.y*.5));float g=dz*smoothstep(.24,.66,a*.75+st*.3+.10);vec3 gr=mix(vec3(.075,.066,.05),vec3(.105,.125,.045),smoothstep(.42,.66,n3(vWP*.8+9.)));diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),vec3(.62,.57,.48),dz),gr,g*.86);roughnessFactor=mix(roughnessFactor,.98,dz);}}`;
const add = (sh, ...n) => n.forEach(k => sh.uniforms[k] = U[k]);
export function patch(m, o = {}) {
  m.onBeforeCompile = sh => {
    add(sh, 'uCut', 'uRise', 'uDrop', 'uIn', 'uLit', 'uAge', 'uDirt');
    let head = '';
    if (o.cap) head += '#define IS_CAP\n'; if (o.tile) head += '#define IS_TILE\n';
    if (o.cut) sh.vertexShader = head + CUTP + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + CUT + UVFIX);
    let f = sh.fragmentShader, pre = 'uniform vec2 uIn;uniform float uLit;' + (o.cut ? 'varying vec3 vWP;varying vec4 vC;uniform float uRise[3];uniform float uDrop[10];uniform float uAge;uniform highp sampler3D uDirt;' : '') + '\nfloat h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' + (o.cut ? NOISE : '');
    if (o.brick) f = f.replace('#include <map_fragment>', `#include <map_fragment>
{int d=int(vC.x+.5);if(d<18){int fl=d/6;float r=uRise[fl];if(r<3.2){float y=(vWP.y-${BASE}-3.*float(fl))/.075,c=floor(y+.001);if(c>=floor(r/.075)-1.){float id=floor(vMapUv.x*8.+.5*mod(c,2.));if(h21(vec2(id,c))>fract(r/.075)+(floor(r/.075)-c)*.5)discard;}}}}`);
    if (o.tile) f = f.replace('#include <map_fragment>', `#include <map_fragment>
{float v=vC.z>0.?(vC.y/vC.z):0.;vec2 id=floor(vMapUv*vec2(8.,10.));if(v+h21(id)*.09>uDrop[4]*1.12)discard;if(uAge>0.&&h21(id+.37)<.34*(1.-ageAt(vWP).r)*uAge)discard;}`);
    if (o.ao) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
{float h=mod(vWP.y-${BASE},3.);float a=mix(.66,1.,smoothstep(0.,.55,h))*mix(.74,1.,smoothstep(0.,.5,2.75-h));reflectedLight.indirectDiffuse*=a;reflectedLight.directDiffuse*=mix(1.,a,.45);}`);
    if (o.cut) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
${GRIME}`);
    if (o.ao) f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(vec3(.36,.345,.32)*(.9+.2*h21(floor(vWP.yy*vec2(4.65,0.)+vec2(0.,1.)))),diffuseColor.rgb,smoothstep(0.,.7,uDrop[5]));');
    if (o.inner) f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=uIn.x;reflectedLight.indirectSpecular*=uIn.y;');
    if (o.lit) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uLit;');
    sh.fragmentShader = pre + f;
  };
  m.customProgramCacheKey = () => JSON.stringify(o);
  return m;
}
export const depthMat = (() => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.onBeforeCompile = sh => { add(sh, 'uCut', 'uRise', 'uDrop'); sh.vertexShader = CUTP + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + CUT); }; return m; })();

export const M = {};
export const tex = {};
const lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
export function makeMaterials() {
  const t = (n, m, rot) => { const q = tex[n].clone(); q.repeat.set(1 / m, 1 / m); if (rot) q.rotation = rot; q.needsUpdate = true; return q; };
  const std = (n, p, o) => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...p }); if (p.ns) { m.normalScale.set(p.ns, p.ns); } delete m.ns; m.name = n; M[n] = patch(m, { cut: true, ...o }); return m; };
  const N = (p) => { const { ns, ...r } = p; if (ns) r.normalScale = new T.Vector2(ns, ns); return r; };
  std('brick', N({ map: t('brick_red', 1.8), normalMap: t('brick_n', 1.8), ns: 1.15, roughness: .92, envMapIntensity: .5 }), { brick: true });
  std('tile', N({ map: t('roof_slate', 2), normalMap: t('slate_n', 2), ns: 1.3, color: '#eee6d8', roughness: .66, envMapIntensity: .6 }), { tile: true });
  std('plaster', N({ normalMap: t('plaster_n', .9), ns: .13, roughness: .93, envMapIntensity: .3 }), { inner: true, ao: true });
  std('ceil', { roughness: .95, envMapIntensity: .2 }, { inner: true });
  std('trim', { color: '#e9e6df', roughness: .5, envMapIntensity: .5 }, { inner: true });
  std('cap', { color: '#2b2a29', roughness: .8 }, { cap: true });
  std('stone', { map: t('concrete', 1.6), color: '#d9d3c8', roughness: .8 });
  std('ashlar', N({ map: t('paving', 2.4), normalMap: t('paving_n', 2.4), color: '#cdbfa9', ns: 1.3, roughness: .95, envMapIntensity: .2 }));
  std('concrete', { map: t('concrete', 5.3), roughness: .9 });
  std('timber', N({ map: t('timber', 1.6), normalMap: t('timber_n', 1.6), ns: .6, roughness: .7 }));
  std('soffit', N({ map: t('timber', 1.4), normalMap: t('timber_n', 1.4), ns: .6, roughness: .6 }));
  std('door', { map: t('veneer', 1.1), color: '#8f8078', roughness: .45 });
  std('frame', { color: '#17181a', roughness: .42, metalness: .35 });
  std('metal', { color: '#8d8578', roughness: .3, metalness: .9 });
  std('deck', N({ map: t('paving', 2.4), normalMap: t('paving_n', 2.4), roughness: .85 }));
  std('oak', N({ map: t('oak', 1.35), normalMap: t('oak_n', 1.35), ns: .8, roughness: .42, envMapIntensity: .7 }), { inner: true });
  std('walnut', N({ map: t('walnut', 1.35), normalMap: t('oak_n', 1.35), ns: .8, roughness: .38, envMapIntensity: .7 }), { inner: true });
  std('herring', N({ map: t('herring', 2.4, Math.PI / 4), normalMap: t('herring_n', 2.4, Math.PI / 4), ns: .8, roughness: .36, envMapIntensity: .75 }), { inner: true });
  std('marble', { map: t('marble', 2.4), roughness: .13, envMapIntensity: .8 }, { inner: true });
  std('oxide', { map: t('concrete', 2.2), color: '#a63f28', roughness: .2, envMapIntensity: .75 }, { inner: true });
  std('kota', N({ map: t('paving', 2.4), normalMap: t('paving_n', 2.4), color: '#a9b8a2', ns: .5, roughness: .5, envMapIntensity: .5 }));
  std('athangudi', { map: t('athangudi', 1.2), roughness: .28, envMapIntensity: .7 }, { inner: true });
  std('tank', { color: '#1d1e20', roughness: .5, envMapIntensity: .6 });
  std('polished', { map: t('concrete', 2.6), color: '#cfc9c0', roughness: .3, envMapIntensity: .7 }, { inner: true });
  std('lit', { color: '#1b130a', emissive: '#ffb765', emissiveIntensity: 5, roughness: 1 }, { lit: true });
  std('loft', { color: '#5a4431', emissive: '#ffae62', emissiveIntensity: .85, roughness: 1, envMapIntensity: .1 }, { lit: true });
  const g = std('glass', { color: '#1b2628', roughness: .04, metalness: 0, transparent: true, opacity: .2, envMapIntensity: 1.7, side: T.DoubleSide, depthWrite: false });
  g.onBeforeCompile = (o => sh => { o(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);diffuseColor.a=mix(diffuseColor.a,.92,fr);\n#include <opaque_fragment>'); })(g.onBeforeCompile);
  const g0 = g.onBeforeCompile; g.onBeforeCompile = sh => { g0(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'if(uAge>0.&&ageAt(vWP).g<.5)discard;\n#include <map_fragment>'); };
  g.customProgramCacheKey = () => 'glass';
  // windows of buildings seen only from outside: some rooms have their lamps on after dark
  const w = std('glassLit', { color: '#1b2628', roughness: .05, transparent: true, opacity: .34, envMapIntensity: 1.5, side: T.DoubleSide, depthWrite: false, emissive: '#ff9d48', emissiveIntensity: .75 }), w0 = w.onBeforeCompile;
  w.onBeforeCompile = sh => { w0(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat on=smoothstep(.2,.7,uLit)*step(.3,h21(floor(vWP.xz*.34+3.)+floor(vWP.y/3.)*7.));totalEmissiveRadiance*=on;diffuseColor.a=mix(diffuseColor.a,.9,on);'); }; w.customProgramCacheKey = () => 'glassLit';
}
// outside walls: brick, laterite block, or painted lime render
export const WALLS = { red: 'brick_red', buff: 'brick_buff', white: 'brick_white', char: 'brick_char', laterite: 'laterite', lime: '#f0ebdf', ochre: '#dba850', rose: '#cf8d78', blue: '#7f9fb0' };
export const FRAMES = { black: '#141517', white: '#e4e1da', oak: '#9a6a42', bronze: '#4a3524', green: '#2f5a46' };
const swaps = {}, swap = (n, r) => swaps[n + r] ||= (() => { const q = tex[n].clone(); q.repeat.set(r, r); q.needsUpdate = true; return q; })();
function dress(brick, tile, frame, s) {
  const w = WALLS[s.brick] || 'brick_red', flat = w[0] === '#'; brick.map = swap(flat ? 'render' : w, 1 / 1.8); brick.normalMap = swap(flat ? 'render_n' : w === 'laterite' ? 'laterite_n' : 'brick_n', 1 / 1.8); brick.color.set(flat ? w : '#fff'); brick.roughness = flat ? .95 : .92;
  tile.map = swap('roof_' + s.roof, 1 / 2); tile.normalMap = swap(s.roof === 'mangalore' ? 'mangalore_n' : 'slate_n', 1 / 2); tile.color.set(s.roof === 'mangalore' ? '#fff' : '#eee6d8');
  frame.color.set(FRAMES[s.frame]); frame.metalness = s.frame === 'bronze' ? .7 : s.frame === 'black' ? .3 : 0;
}
export const restyle = () => dress(M.brick, M.tile, M.frame, S.style);
const looks = {}; // separate materials for buildings that stand side by side in different finishes
export function look(style) { const k = style.brick + style.roof + style.frame; if (looks[k]) return looks[k]; const o = {}; for (const n of ['brick', 'tile', 'frame']) { const m = M[n].clone(); m.onBeforeCompile = M[n].onBeforeCompile; m.customProgramCacheKey = M[n].customProgramCacheKey; o[n] = m; } dress(o.brick, o.tile, o.frame, style); return looks[k] = o; }

export class Geo {
  constructor() { this.b = {}; }
  quad(b, p, n, ac, col, uv) {
    const q = this.b[b] ||= { p: [], n: [], u: [], a: [], c: [], i: [] }, k = q.p.length / 3, c4 = Array.isArray(col?.[0]);
    for (let i = 0; i < p.length; i++) {
      const v = p[i]; q.p.push(...v); q.n.push(...n); q.a.push(...(Array.isArray(ac[0]) ? ac[i] : ac)); q.c.push(...(c4 ? col[i] : col || [1, 1, 1]));
      if (uv) q.u.push(...uv[i]); else Math.abs(n[1]) > .7 ? q.u.push(v[0], -v[2]) : Math.abs(n[0]) > Math.abs(n[2]) ? q.u.push(v[2] * -Math.sign(n[0]), v[1]) : q.u.push(v[0] * Math.sign(n[2]), v[1]);
    }
    for (let i = 2; i < p.length; i++) q.i.push(k, k + i - 1, k + i);
  }
  // Eight corners indexed x + 2y + 4z. faces: bucket name, null to skip, or [bucket, colour]; order +x -x +y -y +z -z
  hexa(b, c, ac, col, faces) {
    faces ||= {};
    const F = [['px', 1, 3, 7, 5], ['nx', 4, 6, 2, 0], ['py', 2, 6, 7, 3], ['ny', 0, 1, 5, 4], ['pz', 5, 7, 6, 4], ['nz', 0, 2, 3, 1]];
    for (const [k, ...ix] of F) {
      let f = faces[k]; if (f === null) continue; const bb = Array.isArray(f) ? f[0] || b : f || b, cc = Array.isArray(f) ? f[1] : col, p = ix.map(i => c[i]);
      const a = p[0], e = p[1], g = p[2], ux = e[0] - a[0], uy = e[1] - a[1], uz = e[2] - a[2], vx = g[0] - a[0], vy = g[1] - a[1], vz = g[2] - a[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1; this.quad(bb, p, n.map(v => v / l), ac, cc);
    }
  }
  // a round column, straight or tapered
  tube(b, x, z, y0, y1, r0, r1, ac = [19, 0, 0, 0], col, n = 12) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = (i + 1) / n * 6.2832, p = (t, r, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r], N = [Math.cos((a + c) / 2), 0, Math.sin((a + c) / 2)]; this.quad(b, [p(a, r0, y0), p(a, r1, y1), p(c, r1, y1), p(c, r0, y0)], N, ac, col, [[a * r0, y0], [a * r0, y1], [c * r0, y1], [c * r0, y0]]); this.quad(b, [[x, y1, z], p(c, r1, y1), p(a, r1, y1)], [0, 1, 0], ac, col); }
  }
  box(b, x0, y0, z0, x1, y1, z1, ac = [19, 0, 0, 0], col, faces, tf) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const c = []; for (let i = 0; i < 8; i++) { let p = [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]; c.push(tf ? tf(p) : p); }
    this.hexa(b, c, ac, col, faces);
  }
  meshes(group) {
    for (const k in this.b) {
      const q = this.b[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(q.a, 4)); g.setIndex(q.i);
      const m = new T.Mesh(g, M[k]); m.name = k; m.frustumCulled = false; m.userData.k = k; m.castShadow = k !== 'glass' && k !== 'lit' && k !== 'loft'; m.receiveShadow = k !== 'glass'; m.customDepthMaterial = depthMat; if (k === 'glass') m.renderOrder = 5; group.add(m);
    }
  }
}
const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 5.3) * 43758.5453; return s - Math.floor(s); };
const FLOORMAT = { oak: 'oak', walnut: 'walnut', herring: 'herring', marble: 'marble', concrete: 'polished', oxide: 'oxide', kota: 'kota', athangudi: 'athangudi' };

export const ROOF = NF; // index of the roof group
export const house = { root: new T.Group(), g: [], lights: [], windows: [] };
let H = house, lite = false;
export function build(h = house, light) {
  kinds(); H = h; lite = !!light;
  h.root.traverse(o => o.geometry?.dispose()); h.root.clear(); h.g = []; h.lights = []; h.windows = []; h.ridge = 0; h.blocks = [];
  const top = topFloor(), G = Array.from({ length: NF + 1 }, () => new Geo()), st = stairs(), up = f => f === top ? ROOF : f + 1;
  // plinth and pad; on a slope the plinth becomes a stone base that reaches the ground
  if (S.site !== 'flat' && !lite) for (const r of runs(0, 1)) if (!r.a || !r.b) for (const [x, y] of edgesOf(0, r)) { const h = r.o === 'h', o = r.b ? -1 : 1, x0 = X(x), z0 = Z(y), g = Math.min(land(x0, z0), land(h ? x0 + 1 : x0 + o, h ? z0 + o : z0 + 1), land(x0 + 1, z0 + 1)); if (g < -.3) h ? G[0].box('ashlar', x0 - .26, g - .7, z0 - .2 * o, x0 + 1.26, -.1, z0 + .26 * o, [18, 0, 0, 0]) : G[0].box('ashlar', x0 - .2 * o, g - .7, z0 - .26, x0 + .26 * o, -.1, z0 + 1.26, [18, 0, 0, 0]); }
  for (const r of runs(0, 1)) if (!r.a || !r.b) wallBand(G[0], r, -.4, BASE - .008, [18, 0, 0, 0], 'stone');
  for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) if (own(0, x, y)) G[0].box('concrete', X(x), -.4, Z(y), X(x + 1), BASE - .012, Z(y + 1), [18, 0, 0, 0], null, { px: null, nx: null, pz: null, nz: null, ny: null });

  for (let f = 0; f <= top; f++) {
    if (!hasFloor(f)) continue; const R = runs(f), g = G[f], fb = FB(f), slab = f === 2 ? 2 : 1;
    for (const r of R) wall(g, f, r);
    // floors with soft contact shading along the walls, ceilings above
    const solid = []; for (const r of R) for (const e of edgesOf(f, r)) if (kind(f, r.o, ...e) !== 'open') solid.push(r.o === 'h' ? [X(e[0]), Z(e[1]), X(e[0] + 1), Z(e[1])] : [X(e[0]), Z(e[1]), X(e[0]), Z(e[1] + 1)]);
    const N = lite ? 1 : 4, ao = (x, z) => { let d = 9; for (const s of solid) { const dx = Math.max(s[0] - x, 0, x - s[2]), dz = Math.max(s[1] - z, 0, z - s[3]); if (dx < .8 && dz < .8) d = Math.min(d, Math.hypot(dx, dz)); } const t = Math.min(1, d / .75); return .56 + .44 * t * (2 - t); };
    for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
      const id = own(f, x, y); if (!id) continue; const rm = room(f, id), air = open(f, id), hole = f > 0 && st?.on && !air && st.isVoid(x, y), over = f < top && st?.on && !air && st.isVoid(x, y);
      const vals = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) vals.push(lite ? .8 : ao(X(x + i / N), Z(y + j / N)));
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const xa = X(x + i / N), xb = X(x + (i + 1) / N), za = Z(y + j / N), zb = Z(y + (j + 1) / N), v = (a, b) => { const q = vals[b * (N + 1) + a]; return [q, q, q]; }, c = [v(i, j + 1), v(i + 1, j + 1), v(i + 1, j), v(i, j)], s = rnd(x, y) * .9;
        if (!hole) g.quad(FLOORMAT[rm.floor], [[xa, fb, zb], [xb, fb, zb], [xb, fb, za], [xa, fb, za]], [0, 1, 0], [19, 0, s, 5], c);
        if (!over && !air) { const h = fb + CLEAR; G[up(f)].quad('ceil', [[xa, h, za], [xb, h, za], [xb, h, zb], [xa, h, zb]], [0, -1, 0], [19, 0, s, 5], [c[3], c[2], c[1], c[0]].map(q => q.map(w => w * .93))); }
      }
      if (f > 0 && !hole) g.box(air ? 'concrete' : 'timber', X(x), fb - .2, Z(y), X(x + 1), fb - .02, Z(y + 1), [19, 0, x / W * .9, slab], null, { px: null, nx: null, pz: null, nz: null });
      if (f > 0 && air) edges(g, f, x, y, true);
      if (f < top && !air && !own(f + 1, x, y)) { G[f + 1].box('deck', X(x), fb + STOREY - .05, Z(y), X(x + 1), fb + STOREY + .02, Z(y + 1), [19, 0, .6, f + 1], null, { px: null, nx: null, pz: null, nz: null, ny: null }); edges(G[f + 1], f, x, y, false); }
    }
    for (const id of Object.keys(S.floors[f].rooms).map(Number)) { const t = room(f, id).t; if (t === 'veranda') veranda(G[up(f)], G[up(f)], f, id); else if (t === 'court') cloister(G[up(f)], f, id); else if (!open(f, id) && !lite) roomLights(G[up(f)], f, id); }
    if (f > 0 && st?.on) well(g, st, f, top);
  }
  if (st?.on) for (let f = 0; f < top; f++) flight(G[f], st, f);
  if (hasFloor(top)) ({ flat: flatRoof, terrace: terraceRoof }[S.style.pitch] || pitched)(G[ROOF], top);
  G.forEach((g, i) => { const n = new T.Group(); g.meshes(n); h.g[i] = n; h.root.add(n); });
  if (h === house) restyle(); return h;
}

function wallBand(g, r, y0, y1, ac, b) { // plinth along an outside run
  const o = r.b ? -1 : 1, e = .16; if (r.o === 'h') g.box(b, X(r.x) - e, y0, Z(r.y) - .1 * o, X(r.x + r.len) + e, y1, Z(r.y) + e * o, ac); else g.box(b, X(r.x) - .1 * o, y0, Z(r.y) - e, X(r.x) + e * o, y1, Z(r.y + r.len) + e, ac);
}

function wall(g, f, r) {
  const ext = !r.a || !r.b, out = r.b ? -1 : 1, h = r.o === 'h', fb = FB(f), P0 = h ? X(r.x) : Z(r.y), line = h ? Z(r.y) : X(r.x);
  const dir = f * 6 + (ext ? (h ? (out > 0 ? 2 : 3) : (out > 0 ? 0 : 1)) : h ? 4 : 5);
  const cA = r.a ? lin(PAINT[room(f, r.a).wall]) : null, cB = r.b ? lin(PAINT[room(f, r.b).wall]) : null, cIn = ext ? (cA || cB) : null;
  // u runs along the wall, w across it (+w is +z or +x)
  const bx = (b, u0, u1, y0, y1, w0, w1, o = {}) => {
    if (w0 > w1) [w0, w1] = [w1, w0]; const ac = [o.dir ?? dir, y0, o.seed ?? 0, o.drop ?? 0], q = o.f || {}, m = {};
    if (h) { m.px = q.u1; m.nx = q.u0; m.pz = q.w1; m.nz = q.w0; } else { m.pz = q.u1; m.nz = q.u0; m.px = q.w1; m.nx = q.w0; } m.py = q.top; m.ny = q.bot;
    for (const k in m) if (m[k] === undefined) delete m[k];
    h ? g.box(b, u0, y0, line + w0, u1, y1, line + w1, ac, o.col, m, o.tf) : g.box(b, line + w0, y0, u0, line + w1, y1, u1, ac, o.col, m, o.tf);
  };
  const at = (i, side) => h ? own(f, r.x + i, r.y + (side > 0 ? 0 : -1)) : own(f, r.x + (side > 0 ? 0 : -1), r.y + i);
  let e0o = 0, e0i = 0, e1o = 0, e1i = 0; const q = TX / 2;
  if (ext) for (const [end, i] of [[0, -1], [1, r.len]]) { const inn = at(i, -out), ou = at(i, out), cv = !inn, rf = ou; if (end) { e1o = cv ? q : 0; e1i = !cv && rf ? q : 0; } else { e0o = cv ? q : 0; e0i = !cv && rf ? q : 0; } }
  else { const e = TI / 2; e0o = at(-1, 1) !== at(-1, -1) && at(-1, 1) && at(-1, -1) ? 0 : e; e1o = at(r.len, 1) !== at(r.len, -1) && at(r.len, 1) && at(r.len, -1) ? 0 : e; }
  const hgt = STOREY, yT = fb + (ext ? hgt : CLEAR + .02);
  const solid = (u0, u1, y0, y1, a, b) => { // a, b: this piece reaches the start or end of the run
    if (ext) {
      bx('brick', u0 - (a ? e0o : 0), u1 + (b ? e1o : 0), y0, y1, 0, q * out, { f: { top: 'cap' } });
      bx('plaster', u0 - (a ? e0i : 0), u1 + (b ? e1i : 0), y0, Math.min(y1, fb + CLEAR + .02), -q * out, 0, { col: cIn, f: { top: 'cap' } });
    } else bx('plaster', u0 - (a ? e0o : 0), u1 + (b ? e1o : 0), y0, y1, -TI / 2, TI / 2, { col: cA, f: { w1: ['plaster', cB], top: 'cap' } });
  };
  const skirt = (u0, u1) => { if (lite) return; for (const s of ext ? [-out] : [-1, 1]) { const t = (ext ? q : TI / 2) * s; bx('trim', u0, u1, fb, fb + .11, t, t + .016 * s); } };
  const glazed = (u0, u1, y0, y1, w, sd, slide) => {
    const n = Math.max(1, Math.round((u1 - u0) / 1.05)), b = .05, d = .045, o = { seed: sd, drop: 6 + f };
    bx('frame', u0, u1, y0, y0 + b, w - d, w + d, o); bx('frame', u0, u1, y1 - b, y1, w - d, w + d, o);
    for (let i = 0; i <= n; i++) { const c = u0 + (u1 - u0) * i / n, a = i ? (i === n ? c - b : c - b / 2) : c; bx('frame', a, a + b, y0 + b, y1 - b, w - d, w + d, o); }
    if (y1 - y0 > 2) bx('frame', u0 + b, u1 - b, y0 + (y1 - y0) * .8, y0 + (y1 - y0) * .8 + .035, w - d * .8, w + d * .8, o);
    bx('glass', u0 + b, u1 - b, y0 + b, y1 - b, w - .006, w + .006, { ...o, f: { u0: null, u1: null, top: null, bot: null, w0: null } });
    if (slide !== undefined) for (const s of [-1, 1]) bx('metal', slide + .06, slide + .085, y0 + .8, y0 + 1.5, w + s * d, w + s * (d + .04), o);
  };
  // merge neighbouring edges of one kind
  const es = edgesOf(f, r), ks = es.map(e => kind(f, r.o, ...e)); let i = 0;
  while (i < r.len) {
    let k = ks[i], j = i + 1; const grp = k === 'slide' ? 'glass' : k; while (j < r.len && (ks[j] === k || (grp === 'glass' && (ks[j] === 'glass' || ks[j] === 'slide'))) && k !== 'door' && k !== 'front') j++;
    const u0 = P0 + i, u1 = P0 + j, mid = (u0 + u1) / 2, a = i === 0, b = j === r.len, sd = rnd(r.x + i, r.y + f * 9) * .8, wf = ext ? .035 * out : 0;
    let slideAt; for (let n = i; n < j; n++) if (ks[n] === 'slide') slideAt = P0 + n + .1;
    if (grp === 'wall') { solid(u0, u1, fb, yT, a, b); skirt(u0, u1); }
    else {
      // openings that meet a corner keep a pier so the corner stays whole
      const p0 = u0 + (a ? .24 : 0), p1 = u1 - (b ? .24 : 0); if (a) solid(u0, p0, fb, yT, true, false); if (b) solid(p1, u1, fb, yT, false, true);
      const y0 = { win: .85, slot: 1.45, jaali: .42 }[grp] || 0, y1 = { win: 2.35, slot: 2.25, jaali: 2.32, glass: 2.45, open: 2.5, door: 2.1, front: 2.25 }[grp];
      solid(p0, p1, fb + y1, yT, false, false); if (y0) { solid(p0, p1, fb, fb + y0, false, false); skirt(p0, p1); }
      if (grp === 'win' || grp === 'slot' || grp === 'glass') {
        glazed(p0, p1, fb + y0 + .01, fb + y1, wf, sd, slideAt); if (ext) H.windows.push({ f, x: h ? mid : line, z: h ? line : mid, y: fb + (y0 + y1) / 2, w: p1 - p0, h: y1 - y0, o: r.o, out, room: r.a || r.b });
        if (ext && S.style.pitch === 'terrace' && !own(f, h ? r.x + i : out > 0 ? r.x : r.x - 1, h ? (out > 0 ? r.y : r.y - 1) : r.y + i)) bx('stone', p0 - .22, p1 + .22, fb + y1 + .17, fb + y1 + .25, q * out, (q + .52) * out);
        if (ext) { bx('stone', p0 - .08, p1 + .08, fb + y1, fb + y1 + .15, q * out, (q + .012) * out); bx('stone', p0 - .06, p1 + .06, fb + y0 - .06, fb + y0 + .012, .06 * out, (q + .06) * out, y0 ? {} : { seed: .1, drop: 6 + f }); if (y0) bx('trim', p0 - .03, p1 + .03, fb + y0 - .02, fb + y0 + .012, -.0 * out, -(q + .05) * out); }
      }
      if (grp === 'jaali') { // a carved screen: two sets of diagonal ribs in a frame
        const Y0 = fb + y0, Y1 = fb + y1, wd = p1 - p0, ht = Y1 - Y0, pz = .175, o = { seed: sd, drop: 6 + f, col: [1, .86, .74] }, M_ = 'door', tk = ext ? .05 : .035;
        bx(M_, p0, p1, Y0, Y0 + .07, -tk - .02, tk + .02, o); bx(M_, p0, p1, Y1 - .07, Y1, -tk - .02, tk + .02, o); for (let u = p0; u < p1 + .01; u += Math.max(.5, wd / Math.max(1, Math.round(wd)))) bx(M_, Math.min(u, p1 - .06), Math.min(u, p1 - .06) + .06, Y0, Y1, -tk - .02, tk + .02, o);
        if (lite) bx(M_, p0, p1, Y0, Y1, -.01, .01, o); else for (const s of [-1, 1]) for (let c = pz / 2; c < wd + ht; c += pz) { const a = [Math.min(c, wd), Math.max(0, c - wd)], b = [Math.max(0, c - ht), Math.min(c, ht)], q = [a, b].map(([u, y]) => [s > 0 ? p0 + u : p1 - u, Y0 + y]), L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); if (L < .05) continue; const nx = -(q[1][1] - q[0][1]) / L * .017, ny = (q[1][0] - q[0][0]) / L * .017, C = []; for (let i = 0; i < 8; i++) { const e = q[i & 4 ? 1 : 0], v = i & 2 ? 1 : -1, w = (i & 1 ? 1 : -1) * tk * .6 + s * .004; const u = e[0] + nx * v, y = e[1] + ny * v; C.push(h ? [u, y, line + w] : [line + w, y, u]); } g.hexa(M_, fix(C), [dir, Y0, sd, 6 + f], [1, .86, .74]); }
      }
      if (grp === 'door' || grp === 'open') { const t = (ext ? q : TI / 2) + .012, c = grp === 'door' ? .055 : .03; bx('trim', p0, p0 + c, fb, fb + y1, -t, t); bx('trim', p1 - c, p1, fb, fb + y1, -t, t); bx('trim', p0, p1, fb + y1 - c, fb + y1, -t, t); }
      if (grp === 'door') { // a leaf standing open into the room
        const s = RANKS(room(f, r.b)?.t) > RANKS(room(f, r.a)?.t) ? 1 : -1, px = p0 + .06, L = p1 - p0 - .12, an = 1.36, ca = Math.cos(an), sa = Math.sin(an) * s;
        const tf = p => { const du = (h ? p[0] : p[2]) - px, dw = (h ? p[2] : p[0]) - line, uu = px + du * ca - dw * sa, ww = line + s * TI / 2 + du * sa + dw * ca; return h ? [uu, p[1], ww] : [ww, p[1], uu]; };
        bx('door', px, px + L, fb + .01, fb + y1 - .06, -.02, .02, { seed: sd, drop: 6 + f, tf }); for (const z of [-1, 1]) bx('metal', px + L - .16, px + L - .05, fb + 1, fb + 1.025, z * .02, z * .06, { seed: sd, drop: 6 + f, tf });
      }
      if (grp === 'front') {
        const o = { seed: sd, drop: 6 + f }; bx('frame', p0, p0 + .06, fb, fb + y1, -.06, .06, o); bx('frame', p1 - .06, p1, fb, fb + y1, -.06, .06, o); bx('frame', p0, p1, fb + y1 - .06, fb + y1, -.06, .06, o);
        bx('door', p0 + .06, p1 - .06, fb + .01, fb + y1 - .06, -.028, .028, o); bx('metal', p1 - .2, p1 - .17, fb + .7, fb + 1.7, .028 * out, .09 * out, o);
        for (let n = 1; n < 5; n++) bx('frame', p0 + .06 + (p1 - p0 - .12) * n / 5 - .004, p0 + .06 + (p1 - p0 - .12) * n / 5 + .004, fb + .05, fb + y1 - .1, .028 * out, .031 * out, o);
        if (ext) { bx('frame', p0 - .55, p1 + .55, fb + 2.42, fb + 2.52, q * out, 1.35 * out, { ...o, f: { bot: 'soffit' } }); bx('stone', p0 - .4, p1 + .4, -.05, BASE - .03, q * out, 1.3 * out, { dir: 18 }); for (const s of [p0 - .3, p1 + .2]) bx('lit', s, s + .1, fb + 1.6, fb + 1.95, q * out, (q + .07) * out, o); }
      }
    }
    i = j;
  }
}
const RANKS = t => ({ hall: 0, stair: 0, living: 1, dining: 2, kitchen: 3 }[t] ?? 5);

// guard rails, or a solid parapet on Indian terraces, wherever a deck or balcony ends in air
function edges(g, f, x, y, balcony) {
  const y1 = FB(balcony ? f : f + 1), lv = balcony ? f : f + 1, solid = S.style.pitch === 'terrace' && !balcony, dr = lv === 2 ? 2 : 1;
  const e = [[x - 1, y, X(x), Z(y), X(x), Z(y + 1), -1, 0], [x + 1, y, X(x + 1), Z(y), X(x + 1), Z(y + 1), 1, 0], [x, y - 1, X(x), Z(y), X(x + 1), Z(y), 0, -1], [x, y + 1, X(x), Z(y + 1), X(x + 1), Z(y + 1), 0, 1]];
  for (const [cx, cy, xa, za, xb, zb, nx, nz] of e) {
    if (balcony ? own(f, cx, cy) || (inn(f - 1, cx, cy) && hasFloor(f)) : inn(f, cx, cy) || own(f + 1, cx, cy)) continue;
    const ex = nx ? 0 : .13, ez = nz ? 0 : .13, t = balcony ? .1 : .15;
    g.box('stone', xa - t * (nx ? 1 : 0) - ex, balcony ? y1 - .22 : y1, za - t * (nz ? 1 : 0) - ez, xb + t * (nx ? 1 : 0) + ex, y1 + (solid ? .04 : .09), zb + t * (nz ? 1 : 0) + ez, [19, 0, .7, dr]);
    if (solid) { g.box('brick', xa - .1 * (nx ? 1 : 0) - ex, y1, za - .1 * (nz ? 1 : 0) - ez, xb + .1 * (nx ? 1 : 0) + ex, y1 + .95, zb + .1 * (nz ? 1 : 0) + ez, [19, 0, .75, dr]); g.box('stone', xa - .15 * (nx ? 1 : 0) - ex, y1 + .95, za - .15 * (nz ? 1 : 0) - ez, xb + .15 * (nx ? 1 : 0) + ex, y1 + 1.02, zb + .15 * (nz ? 1 : 0) + ez, [19, 0, .8, dr]); }
    else rail(g, xa, za, xb, zb, y1 + .09, .95, [19, 0, .5, 5]);
  }
}
const wood = [.92, .8, .7];
function pillar(g, x, z, y0, y1, ac) { g.box('stone', x - .17, y0, z - .17, x + .17, y0 + .34, z + .17, ac); g.tube('door', x, z, y0 + .34, y0 + .5, .13, .1, ac, wood); g.tube('door', x, z, y0 + .5, y1 - .34, .1, .085, ac, wood); g.tube('door', x, z, y1 - .34, y1 - .2, .085, .14, ac, wood); g.box('door', x - .3, y1 - .2, z - .08, x + .3, y1 - .1, z + .08, ac, wood); g.box('door', x - .08, y1 - .2, z - .3, x + .08, y1 - .1, z + .3, ac, wood); g.box('door', x - .13, y1 - .1, z - .13, x + .13, y1, z + .13, ac, wood); }
// a tiled lean-to on timber pillars, sloping away from the house
function veranda(g, gr, f, id) {
  const R = bigRect(f, id), fb = FB(f), side = { n: 0, s: 0, w: 0, e: 0 }; for (const e of doorstep(f, id)) side[e.o === 'h' ? (e.out > 0 ? 'n' : 's') : e.out > 0 ? 'w' : 'e']++;
  const at = Object.keys(side).sort((a, b) => side[b] - side[a])[0], ax = at === 'n' || at === 's', sg = at === 'n' || at === 'w' ? 1 : -1, x0 = X(R.x0), x1 = X(R.x1), z0 = Z(R.y0), z1 = Z(R.y1);
  const hi = ax ? (sg > 0 ? z0 : z1) : sg > 0 ? x0 : x1, lo = ax ? (sg > 0 ? z1 : z0) : sg > 0 ? x1 : x0, a0 = ax ? x0 : z0, a1 = ax ? x1 : z1, covered = own(f + 1, R.x0, R.y0) || own(f + 1, R.x1 - 1, R.y1 - 1), flat = S.style.pitch !== 'pitched';
  const P = (a, y, c) => ax ? [a, y, c] : [c, y, a], yH = fb + (covered || flat ? 2.72 : 2.78), yL = fb + (covered || flat ? 2.72 : 2.3), n = Math.max(1, Math.round((a1 - a0) / 2.4)), ac = [19, 0, .3, 3];
  const free = (a, c) => { const [px, , pz] = P(a, 0, c); return !inn(f, Math.floor(px - X(0)), Math.floor(pz - Z(0))) && !inn(f, Math.ceil(px - X(0)) - 1, Math.floor(pz - Z(0))) && !inn(f, Math.floor(px - X(0)), Math.ceil(pz - Z(0)) - 1); };
  for (let i = 0; i <= n; i++) { const a = a0 + .22 + (a1 - a0 - .44) * i / n, c = lo - sg * .22, [px, , pz] = P(a, 0, c); if (free(a0 + (a1 - a0) * i / n + (i ? .01 : -.01), lo + sg * .01) || (i && i < n)) pillar(g, px, pz, fb, yL - .1, ac); }
  { const p = P(a0 - .1, yL - .1, lo - sg * .3), q = P(a1 + .1, yL + .06, lo - sg * .14); g.box('door', ...p, ...q, ac, wood); }
  if (covered) return;
  if (flat) { const p = P(a0 - .25, fb + 2.72, hi), q = P(a1 + .25, fb + 2.9, lo + sg * .45); gr.box('stone', ...p, ...q, [19, 0, .5, 3]); return; }
  const tan = (yH - yL) / Math.abs(lo - hi), e = lo + sg * .5, yE = yL - .5 * tan + .1, yT = yH + .1, A0 = a0 - .25, A1 = a1 + .25, sl = Math.hypot(Math.abs(e - hi), yT - yE), nl = Math.hypot(1, tan), N = ax ? [0, 1 / nl, sg * tan / nl] : [sg * tan / nl, 1 / nl, 0];
  let p = [P(A0, yE, e), P(A1, yE, e), P(A1, yT, hi), P(A0, yT, hi)], c = [[19, 0, sl, 0], [19, 0, sl, 0], [19, sl, sl, 0], [19, sl, sl, 0]]; const flip = (ax ? sg : -sg) < 0; if (flip) { p = [p[1], p[0], p[3], p[2]]; c = [c[1], c[0], c[3], c[2]]; }
  gr.quad('tile', p, N, c, null, [[A0, 0], [A1, 0], [A1, sl], [A0, sl]]); const u = p.map(q => [q[0], q[1] - .1, q[2]]).reverse(); gr.quad('soffit', u, N.map(v => -v), [19, 0, .15, 4], [.8, .8, .8], u.map(q => ax ? [q[0], q[2]] : [q[2], q[0]]));
  { const q0 = P(A0, yE - .13, e - .015), q1 = P(A1, yE + .01, e + .015); gr.box('door', ...q0, ...q1, [19, 0, .8, 4], wood); }
  for (let a = a0 + .15; a < a1; a += .55) { const w = .03, k = [P(a - w, yE - .2, e), P(a + w, yE - .2, e), P(a - w, yE - .1, e), P(a + w, yE - .1, e), P(a - w, yT - .2, hi), P(a + w, yT - .2, hi), P(a - w, yT - .1, hi), P(a + w, yT - .1, hi)]; gr.hexa('door', fix(k), [19, 0, (a - a0) / (a1 - a0) * .9, 3], wood); }
}
// pillars around an open courtyard, and a stone lip at its edge
function cloister(g, f, id) {
  const R = bigRect(f, id), fb = FB(f), ac = [19, 0, .3, 3], E = doorstep(f, id).filter(e => kind(f, e.o, e.x, e.y) === 'open'), pts = new Set(); for (const e of E) { pts.add(e.x + '_' + e.y); pts.add(e.o === 'h' ? (e.x + 1) + '_' + e.y : e.x + '_' + (e.y + 1)); }
  for (const k of pts) { const [x, y] = k.split('_').map(Number); if ((x === R.x0 || x === R.x1) && (y === R.y0 || y === R.y1) || ((x - R.x0) % 2 === 0 && (y - R.y0) % 2 === 0)) pillar(g, X(x), Z(y), fb, fb + 2.5, ac); }
  for (const [a, b, c, d] of [[R.x0, R.y0, R.x1, R.y0], [R.x0, R.y1, R.x1, R.y1], [R.x0, R.y0, R.x0, R.y1], [R.x1, R.y0, R.x1, R.y1]]) { const v = a === c; g.box('stone', X(a) - (v ? .14 : .14), fb, Z(b) - (v ? .14 : .14), X(c) + .14, fb + .05, Z(d) + .14, [19, 0, .4, 5]); }
}
function rail(g, xa, za, xb, zb, y, h, ac) {
  const v = xa === xb; g.box('glass', xa - (v ? .006 : 0), y, za - (v ? 0 : .006), xb + (v ? .006 : 0), y + h, zb + (v ? 0 : .006), ac, null, { py: null, ny: null }); g.box('frame', xa - (v ? .025 : 0), y + h, za - (v ? 0 : .025), xb + (v ? .025 : 0), y + h + .035, zb + (v ? 0 : .025), ac);
}
function flight(g, st, f) {
  const BASE = FB(f), N = 16, rise = STOREY / N, go = st.n / N;
  for (let i = 0; i < N; i++) {
    const y1 = BASE + rise * (i + 1), a = go * i, ac = [19, 0, i / N * .8, 5];
    if (st.alongZ) { const z1 = Z(st.y1 + 1) - a; g.box('oak', X(st.x0) + .12, y1 - .05, z1 - go - .02, X(st.x0 + 1) - .02, y1, z1, ac); g.box('trim', X(st.x0) + .14, y1 - rise - .2, z1 - go, X(st.x0 + 1) - .05, y1 - .05, z1 - .015, ac); }
    else { const x0 = X(st.x0) + a; g.box('oak', x0, y1 - .05, Z(st.y0) + .12, x0 + go + .02, y1, Z(st.y0 + 1) - .02, ac); g.box('trim', x0 + .015, y1 - rise - .2, Z(st.y0) + .14, x0 + go, y1 - .05, Z(st.y0 + 1) - .05, ac); }
    if (i < N - 1 && i > 2) { const m = a + go * .5, ac2 = [19, 0, i / N * .8, 7]; if (st.alongZ) g.box('frame', X(st.x0 + 1) - .06, y1, Z(st.y1 + 1) - m - .009, X(st.x0 + 1) - .042, y1 + .9, Z(st.y1 + 1) - m + .009, ac2); else g.box('frame', X(st.x0) + m - .009, y1, Z(st.y0 + 1) - .06, X(st.x0) + m + .009, y1 + .9, Z(st.y0 + 1) - .042, ac2); }
  }
  const sl = STOREY / st.n, L = st.n - go, ac = [19, 0, .5, 7], tf = st.alongZ ? p => [p[0], p[1] + (Z(st.y1 + 1) - p[2]) * sl, p[2]] : p => [p[0], p[1] + (p[0] - X(st.x0)) * sl, p[2]], y = BASE + .95 + rise * .5, s0 = go * 3;
  if (st.alongZ) g.box('oak', X(st.x0 + 1) - .075, y, Z(st.y1 + 1) - L, X(st.x0 + 1) - .025, y + .045, Z(st.y1 + 1) - s0, ac, null, null, tf); else g.box('oak', X(st.x0) + s0, y, Z(st.y0 + 1) - .075, X(st.x0) + L, y + .045, Z(st.y0 + 1) - .025, ac, null, null, tf);
}
function well(g, st, f, top) { // the opening upstairs: edges and guard rail
  const y1 = FB(f), y0 = y1 - .25;
  for (const [x, y] of st.cells) if (st.isVoid(x, y)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = own(f, x + dx, y + dy); if (st.isVoid(x + dx, y + dy)) continue; const xa = X(x + (dx > 0 ? 1 : 0)), za = Z(y + (dy > 0 ? 1 : 0)), xb = dx ? xa : X(x + 1), zb = dy ? za : Z(y + 1);
    g.box('trim', xa - (dx ? .03 : 0), y0, za - (dy ? .03 : 0), xb + (dx ? .03 : 0), y1 + .005, zb + (dy ? .03 : 0), [19, 0, .4, 5]);
    const exit = st.alongZ ? dy < 0 : dx > 0; if (n === own(f, x, y) && !exit && !(f < top && st.isFoot(x, y))) rail(g, xa, za, xb, zb, y1, .92, [19, 0, .4, 7]);
  }
}
function roomLights(g, f, id) {
  const c = cells(f, id), y = FB(f) + CLEAR; let mx = 0, mz = 0; const st = stairs();
  for (const [x, z] of c) { mx += X(x + .5); mz += Z(z + .5); if ((x + z) % 2 === 0 && !(f < topFloor() && st?.on && st.isVoid(x, z))) { const q = .05, a = X(x + .5), b = Z(z + .5); g.quad('lit', [[a - q, y - .004, b - q], [a + q, y - .004, b - q], [a + q, y - .004, b + q], [a - q, y - .004, b + q]], [0, -1, 0], [19, 0, .9, 5]); } }
  H.lights.push({ f, id, x: mx / c.length, z: mz / c.length, y: FB(f) + 2.15, a: c.length });
}

// ---- roofs. Each block of the plan with a constant depth gets its own ridge.
function blocks(f) {
  const col = []; for (let x = 0; x < W; x++) { const iv = []; let s = -1; for (let y = 0; y <= D; y++) { const o = inn(f, x, y); if (o && s < 0) s = y; if (!o && s >= 0) { iv.push([s, y]); s = -1; } } col.push(iv); }
  const out = []; let live = [];
  for (let x = 0; x <= W; x++) { const nx = []; for (const iv of col[x] || []) { const p = live.find(b => b.y0 === iv[0] && b.y1 === iv[1]); if (p) { p.x1 = x + 1; nx.push(p); } else { const b = { x0: x, x1: x + 1, y0: iv[0], y1: iv[1] }; out.push(b); nx.push(b); } } live = nx; }
  for (const b of out) { b.w = b.x1 - b.x0; b.d = b.y1 - b.y0; b.L = out.find(o => o.x1 === b.x0 && o.y0 < b.y1 && o.y1 > b.y0); b.R = out.find(o => o.x0 === b.x1 && o.y0 < b.y1 && o.y1 > b.y0); }
  const single = out.length === 1; for (const b of out) b.z = single ? b.d > b.w : b.w <= b.d && b.w <= 7 && [b.L, b.R].some(o => o && (b.y1 > o.y1 || b.y0 < o.y0));
  return out;
}
function pitched(g, f) {
  const P = FB(f) + STOREY, tan = .82, oh = .38, B = blocks(f); H.blocks = B;
  // a deep main roof runs right over a narrower wing at its end, and the wing's ridge dies into its slope
  for (const b of B) if (!b.z) for (const [k, far] of [['L', 'L'], ['R', 'R']]) { const w = b[k]; if (w?.z && !w[far] && w.y0 <= b.y0 && w.y1 >= b.y1 && b.d > w.w) { b['over' + k] = w; if (w.y0 === b.y0) w.from = Z(b.y0 + b.d / 2); if (w.y1 === b.y1) w.to = Z(b.y0 + b.d / 2); } }
  for (const b of B) {
    const ax = !b.z, c0 = ax ? Z(b.y0) : X(b.x0), c1 = ax ? Z(b.y1) : X(b.x1); let a0 = ax ? X(b.x0) : Z(b.y0), a1 = ax ? X(b.x1) : Z(b.y1); const half = (c1 - c0) / 2, cc = (c0 + c1) / 2;
    const at = (a, y, c) => ax ? [a, y, c] : [c, y, a], Yr = P + half * tan + .16, Ye = P - oh * tan + .16, th = .16, sl = Math.hypot(half + oh, Yr - Ye), nl = Math.hypot(1, tan);
    if (ax && b.overL) a0 = X(b.overL.x0); if (ax && b.overR) a1 = X(b.overR.x1); if (b.from) a0 = b.from; if (b.to) a1 = b.to;
    let v0 = b.from ? 0 : .22, v1 = b.to ? 0 : .22; const nL = ax && !b.overL && b.L, nR = ax && !b.overR && b.R, open0 = !nL && !b.from, open1 = !nR && !b.to;
    if (nL) v0 = nL.z ? nL.w / 2 : .02; if (nR) v1 = nR.z ? nR.w / 2 : .02;
    H.ridge = Math.max(H.ridge, Yr);
    const A0 = a0 - v0, A1 = a1 + v1;
    for (const s of [-1, 1]) {
      const ce = cc + s * (half + oh), N = ax ? [0, 1 / nl, s * tan / nl] : [s * tan / nl, 1 / nl, 0];
      let p = [at(A0, Ye, ce), at(A1, Ye, ce), at(A1, Yr, cc), at(A0, Yr, cc)], uv = [[A0, 0], [A1, 0], [A1, sl], [A0, sl]], ac = [[19, 0, sl, 0], [19, 0, sl, 0], [19, sl, sl, 0], [19, sl, sl, 0]];
      const flip = (ax ? s : -s) < 0; if (flip) { p = [p[1], p[0], p[3], p[2]]; ac = [ac[1], ac[0], ac[3], ac[2]]; uv = uv.map(q => q); }
      g.quad('tile', p, N, ac, null, uv);
      let u = [at(A0, Ye - th, ce), at(A1, Ye - th, ce), at(A1, Yr - th, cc), at(A0, Yr - th, cc)]; if (!flip) u.reverse(); else u = [u[0], u[1], u[2], u[3]]; g.quad('soffit', u, N.map(v => -v), [19, 0, .15, 4], [.8, .8, .8], u.map(q => ax ? [q[0], q[2]] : [q[2], q[0]]));
      // fascia, gutter, verges
      const fa = (a, y0, y1, ca, cb) => { const m = at(a[0], y0, ca), n = at(a[1], y1, cb); g.box('frame', m[0], y0, m[2], n[0], y1, n[2], [19, 0, .8, 4]); };
      fa([A0, A1], Ye - th - .03, Ye + .01, ce - .015, ce + .015); fa([A0, A1], Ye - .1, Ye - .01, ce, ce + s * .1);
      for (const [e, on, d] of [[A0, open0, -1], [A1, open1, 1]]) if (on) { const k = [at(e, Ye - th - .02, ce), at(e, Yr - th - .02, cc), at(e, Yr + .025, cc), at(e, Ye + .025, ce)], w = d * .03, k2 = k.map(q => ax ? [q[0] + w, q[1], q[2]] : [q[0], q[1], q[2] + w]); const c = [k[0], k2[0], k[3], k2[3], k[1], k2[1], k[2], k2[2]]; g.hexa('frame', fix(c), [19, 0, .8, 4]); }
      // rafters, seen while the roof is open
      for (let a = a0 + .1; a < a1; a += .6) { const y = .28, w = .025, c = [at(a - w, Ye - th - y * .4, ce), at(a + w, Ye - th - y * .4, ce), at(a - w, Ye - th, ce), at(a + w, Ye - th, ce), at(a - w, Yr - th - y, cc), at(a + w, Yr - th - y, cc), at(a - w, Yr - th, cc), at(a + w, Yr - th, cc)]; g.hexa('timber', fix(c), [19, 0, (a - a0) / (a1 - a0) * .9, 3]); }
      if (ax && s > 0 && b.w >= 4) for (const t of b.w > 5 ? [.3, .7] : [.5]) skylight(g, at, a0 + (a1 - a0) * t, cc, half, Yr, tan, s);
    }
    { const m = at(A0, Yr - .02, cc - .09), n = at(A1, Yr + .05, cc + .09); g.box('frame', m[0], m[1], m[2], n[0], n[1], n[2], [19, 0, .95, 4]); }
    for (const [e, d, shut, nb] of [[a0, -1, b.from, nL], [a1, 1, b.to, nR]]) {
      if (shut || (nb && nb.z)) continue; const pl = e + d * TX / 2, h2 = half + TX / 2, ya = P, yb = P + half * tan, big = half >= 1.9 && !nb && !(ax && b['over' + (d > 0 ? 'R' : 'L')]) && glassUnder(f, b, ax, d);
      const n = ax ? [d, 0, 0] : [0, 0, d], q = (a, y, c) => at(a, y, c), ac = [19, 0, .05, 3], tri = (bk, a, l, col, acx) => { const wnd = (ax ? -d : d) > 0 ? l : [...l].reverse(); g.quad(bk, wnd.map(([c, y]) => q(a, y, c)), n, acx || ac, col); };
      if (!big) tri('brick', pl, [[cc - h2, ya], [cc + h2, ya], [cc, yb + .1]]);
      else {
        const by = ya + .12, ty = yb - .72, hw = (ty - by) / tan, O = [[cc - h2, ya], [cc + h2, ya], [cc, yb + .1]], I = [[cc - hw, by], [cc + hw, by], [cc, ty]];
        for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; tri('brick', pl, [O[i], O[j], I[j], I[i]]); }
        tri('glass', pl - d * .08, I, null, [19, 0, .5, 7]); tri('loft', pl - d * .5, I, null, [19, 0, .5, 7]);
        const bar = (c0, y0, c1, y1, t = .035) => { const l = Math.hypot(c1 - c0, y1 - y0), dx = (c1 - c0) / l * t, dy = (y1 - y0) / l * t, a = pl - d * .1, z = pl + d * .015, Q = (aa, c, y) => q(aa, y, c), c = [Q(a, c0 + dy, y0 - dx), Q(z, c0 + dy, y0 - dx), Q(a, c0 - dy, y0 + dx), Q(z, c0 - dy, y0 + dx), Q(a, c1 + dy, y1 - dx), Q(z, c1 + dy, y1 - dx), Q(a, c1 - dy, y1 + dx), Q(z, c1 - dy, y1 + dx)]; g.hexa('frame', fix(c), [19, 0, .5, 7]); };
        for (let i = 0; i < 3; i++) bar(...I[i], ...I[(i + 1) % 3]); for (const t of hw > 1.6 ? [-.5, 0, .5] : [0]) bar(cc + hw * t, by, cc + hw * t, ty - Math.abs(hw * t) * tan, .025);
      }
    }
  }
  const m = B.filter(b => !b.z).sort((p, q) => q.w - p.w)[0] || B[0]; // chimney
  if (m) { const x = m.z ? X(m.x0 + m.w / 2) : X(m.R ? m.x0 + 1.4 : m.x1 - 1.4), z = m.z ? Z(m.y0 + 1.6) : Z(m.y0 + m.d / 2) - .5, y = P + (m.z ? m.w : m.d) / 2 * tan; g.box('brick', x - .42, y - 1.3, z - .3, x + .42, y + .95, z + .3, [19, 0, .7, 4]); g.box('stone', x - .5, y + .95, z - .38, x + .5, y + 1.05, z + .38, [19, 0, .75, 4]); for (const o of [-.2, .2]) g.box('soffit', x + o - .09, y + 1.05, z - .09, x + o + .09, y + 1.4, z + .09, [19, 0, .8, 4], [1.2, .7, .5]); }
}
// hexa() expects right-handed corners; mirror the order when a shape was described the other way round
function fix(c) { const s = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]], u = s(c[0], c[1]), v = s(c[0], c[2]), w = s(c[0], c[4]), det = u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]); return det >= 0 ? c : [c[1], c[0], c[3], c[2], c[5], c[4], c[7], c[6]]; }
function glassUnder(f, b, ax, d) { const o = ax ? 'v' : 'h', x = ax ? (d > 0 ? b.x1 : b.x0) : b.x0 + (b.w >> 1), y = ax ? b.y0 + (b.d >> 1) : (d > 0 ? b.y1 : b.y0), k = kind(f, o, x, y); return k === 'glass' || k === 'slide' || k === 'win'; }
function skylight(g, at, a, cc, half, Yr, tan, s) {
  const nl = Math.hypot(1, tan), P = (da, d, h) => at(a + da, Yr - d * tan / nl + h / nl, cc + s * (d / nl) + s * h * tan / nl), d0 = half * nl * .32, d1 = d0 + 1.15, w = .42, ac = [19, 0, .85, 4], b = (x0, x1, a0, a1, h1) => { const c = []; for (let i = 0; i < 8; i++) c.push(P(i & 1 ? x1 : x0, i & 4 ? a1 : a0, i & 2 ? h1 : -.05)); g.hexa('frame', fix(c), ac); };
  b(-w, w, d0, d0 + .07, .07); b(-w, w, d1 - .07, d1, .07); b(-w, -w + .07, d0, d1, .07); b(w - .07, w, d0, d1, .07);
  let q = [P(-w, d1, .05), P(w, d1, .05), P(w, d0, .05), P(-w, d0, .05)]; if (s < 0) q.reverse(); const n = at(0, 1 / nl, s * tan / nl); g.quad('frame', q.map(p => [p[0], p[1] - .02, p[2]]), n, ac, [.25, .3, .36]); g.quad('glass', q, n, ac);
}
function flatRoof(g, f) {
  const P = FB(f) + STOREY, B = blocks(f), o = .7; H.blocks = B; H.ridge = P + .5;
  for (const b of B) {
    const x0 = X(b.x0) - o, x1 = X(b.x1) + o, z0 = Z(b.y0) - o, z1 = Z(b.y1) + o;
    g.box('concrete', x0, P, z0, x1, P + .3, z1, [19, 0, .3, 3], [.95, .93, .9], { ny: null, px: 'frame', nx: 'frame', pz: 'frame', nz: 'frame' }); g.box('soffit', x0, P - .001, z0, x1, P + .02, z1, [19, 0, .3, 3], null, { py: null, px: null, nx: null, pz: null, nz: null });
    for (let x = b.x0; x < b.x1; x += 2) for (const [z, n] of [[z0 + .3, inn(f, x, b.y0 - 1)], [z1 - .3, inn(f, x, b.y1)]]) if (!n) { const a = X(x + .5), q = .05; g.quad('lit', [[a - q, P - .006, z - q], [a + q, P - .006, z - q], [a + q, P - .006, z + q], [a - q, P - .006, z + q]], [0, -1, 0], [19, 0, .8, 4]); }
  }
  for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) if (inn(f, x, y) && inn(f, x + 1, y) && rnd(x, y) > .93) g.box('stone', X(x) + .2, P + .3, Z(y) + .2, X(x) + 1.3, P + .5, Z(y) + 1.1, [19, 0, .9, 4]);
}
// a walk-on terrace: parapet, coping, water tank and solar water heater
function terraceRoof(g, f) {
  const P = FB(f) + STOREY; H.blocks = blocks(f); H.ridge = P + 1.4; let spot = null;
  for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) if (inn(f, x, y)) {
    g.box('concrete', X(x), P - .02, Z(y), X(x + 1), P + .12, Z(y + 1), [19, 0, x / W * .8, 3], [.93, .89, .83], { px: null, nx: null, pz: null, nz: null, ny: null }); if (!spot && inn(f, x + 1, y + 1) && inn(f, x + 2, y)) spot = [X(x) + 1, Z(y) + .95];
    for (const [cx, cy, xa, za, xb, zb, v] of [[x - 1, y, X(x), Z(y), X(x), Z(y + 1), 1], [x + 1, y, X(x + 1), Z(y), X(x + 1), Z(y + 1), 1], [x, y - 1, X(x), Z(y), X(x + 1), Z(y), 0], [x, y + 1, X(x), Z(y + 1), X(x + 1), Z(y + 1), 0]]) if (!inn(f, cx, cy)) { const t = .12, h = f === 2 ? .45 : .95; g.box('stone', xa - (v ? .5 : t), P - .02, za - (v ? t : .5), xb + (v ? .5 : t), P + .08, zb + (v ? t : .5), [19, 0, .3, 3]); g.box('brick', xa - t, P + .08, za - t, xb + t, P + h, zb + t, [19, 0, .7, 4]); g.box('stone', xa - .17, P + h, za - .17, xb + .17, P + h + .07, zb + .17, [19, 0, .8, 4]); }
  }
  if (spot && !lite) { const [x, z] = spot, ac = [19, 0, .9, 4]; for (const i of [-.4, .4]) for (const j of [-.4, .4]) g.box('concrete', x + i - .06, P + .1, z + j - .06, x + i + .06, P + 1, z + j + .06, ac); g.box('concrete', x - .62, P + 1, z - .62, x + .62, P + 1.1, z + .62, ac); g.tube('tank', x, z, P + 1.1, P + 2.05, .56, .56, ac, null, 24); g.tube('tank', x, z, P + 2.05, P + 2.25, .56, .2, ac, null, 24); g.tube('tank', x, z, P + 2.25, P + 2.32, .2, .18, ac, null, 16); H.ridge = P + 2.4; }
}

// A finished building as a list of plain meshes, for placing many copies around a town or a tower.
export function capture(style, floors) {
  const h = build({ root: new T.Group() }, true), L = look(style), out = [];
  h.g.forEach((g, i) => { if (floors && !floors.includes(i)) return; for (const m of g.children) out.push({ k: m.name, geometry: m.geometry, material: L[m.name] || M[m.name === 'glass' ? 'glassLit' : m.name], shadow: m.castShadow }); });
  return { parts: out, ridge: h.ridge };
}
