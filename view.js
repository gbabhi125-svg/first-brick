// Light, sky, garden and the picture itself. When nothing moves, each new frame samples the sun and sky
// from a slightly different angle and is averaged in, so the image settles into soft, natural light.
import * as T from 'three';
import { U, M, Geo, depthMat, house } from './build.js';
import { S, W, D, X, Z, BASE, own, threshold, hasFloor, land, RIVER } from './plan.js';
import { KIT, footprint, yOf } from './kit.js';

export const phone = matchMedia('(pointer:coarse)').matches;
const Q = new URLSearchParams(location.search);
export const cv = document.getElementById('c');
export const R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.info.autoReset = true;
export const plot = new T.Group(); // the building plot: road, path, lawn, trees
export const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .3, 420);
scene.fog = new T.Fog('#fff', 70, 300);
export const sun = new T.DirectionalLight('#fff', 4), sky = new T.DirectionalLight('#fff', 1), hemi = new T.HemisphereLight('#fff', '#444', 1);
for (const [l, r] of [[sun, phone ? 2048 : 3072], [sky, 1024]]) { l.castShadow = true; l.shadow.mapSize.set(r, r); const c = l.shadow.camera; c.left = c.bottom = -19; c.right = c.top = 19; c.near = 1; c.far = 95; l.shadow.bias = l === sky ? -.0012 : -.0005; l.shadow.normalBias = l === sky ? .11 : .045; l.shadow.radius = 1.6; scene.add(l, l.target); l.target.position.set(0, 2, 0); }
scene.add(hemi, plot);
export function reach(r, d = 46) { for (const l of [sun, sky]) { const c = l.shadow.camera; if (c.right === r) continue; c.left = c.bottom = -r; c.right = c.top = r; c.far = d * 2 + 4; c.updateProjectionMatrix(); l.shadow.normalBias = (l === sky ? .11 : .045) * (r > 19 ? 1.7 * r / 19 : 1); l.shadow.bias = (l === sky ? -.0012 : -.0005) * (r > 19 ? 1.6 : 1); } shade.r = r; shade.d = d; }
export const shade = { r: 19, d: 46, at: new T.Vector3(0, 2, 0) };
export const lamps = Array.from({ length: phone ? 5 : 8 }, () => { const l = new T.PointLight('#ffbf80', 0, 8, 1.7); scene.add(l); return l; });

// ---- sky
const skyU = { uSun: { value: new T.Vector3(0, 1, 0) }, uZ: { value: new T.Color() }, uH: { value: new T.Color() }, uS: { value: new T.Color() }, uN: { value: 0 }, uG: { value: new T.Color() } };
const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 vD;uniform vec3 uSun,uZ,uH,uS;uniform vec3 uG;uniform float uN;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uH,uZ,pow(smoothstep(0.,.62,y),.62));float sd=max(dot(d,uSun),0.);
float az=dot(normalize(d.xz+1e-4),normalize(uSun.xz))*.5+.5;c+=uG*(exp(-y*7.5)*(.22+.95*az*az)+.05);
c+=uS*(pow(sd,6.)*.10+pow(sd,60.)*.22+smoothstep(.9994,.9998,sd)*9.);
if(d.y>.015){vec2 p=d.xz/(d.y+.16)*1.15;float q=fbm(p+vec2(3.1,1.7)),k=smoothstep(.50,.80,q+.10*fbm(p*3.3));float th=smoothstep(.5,.95,fbm(p+vec2(3.1,1.7)+uSun.xz*.16));vec3 lit=uS*(.34+.5*pow(sd,5.))+uG*(.12+.5*az*exp(-y*2.))+uH*.62,dk=mix(uZ,uH,.62)*.9;vec3 cl=mix(lit,dk,th*.8);c=mix(c,cl,k*.86*smoothstep(.015,.16,d.y));}
if(uN>.01){vec2 p=d.xz/(abs(d.y)+.4)*90.;float s=h(floor(p));vec2 f=fract(p)-.5;c+=uN*step(.985,s)*smoothstep(.22,.0,length(f))*vec3(.5,.55,.7)*step(.04,d.y);}

#ifdef ENV
if(d.y<0.)c=mix(c,(uH+uG*.25)*vec3(.34,.36,.24),smoothstep(0.,-.12,d.y));
#else
c=mix(c,(uH+uG*.4)*.82,smoothstep(.03,-.012,d.y));
#endif
gl_FragColor=vec4(c,1.);}` });
const dome = new T.Mesh(new T.SphereGeometry(1, 48, 32), skyMat); dome.frustumCulled = false; dome.renderOrder = -9; scene.add(dome);
const envScene = new T.Scene(); { const m = new T.Mesh(new T.SphereGeometry(10, 32, 24), skyMat.clone()); m.material.uniforms = skyU; m.material.defines = { ENV: 1 }; m.material.vertexShader = 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; envScene.add(m); }
const pm = new T.PMREMGenerator(R); let envRT = null, envAt = -9;
export const light = { t: 16, dir: new T.Vector3(), night: 0, lit: .2, exp: 1, inside: false, step: .12 };
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
let skyI = 1, hemiI = 1; const warm = new T.Color(), cool = new T.Color();
export function setTime(t, force) {
  light.t = t; const a = Math.PI * (t - 6) / 12.5, v = new T.Vector3(Math.cos(a), Math.sin(a) * .92, .82).normalize(), e = Math.sin(a) < 0 ? Math.min(v.y, -.02) : v.y;
  const day = ss(-.06, .3, e), gold = Math.exp(-(((e - .07) / .17) ** 2)) * ss(-.22, -.02, e), night = 1 - ss(-.24, .02, e);
  const zen = mix3([.004, .007, .018], [.12, .285, .68], day).map((q, i) => q + gold * [.035, .03, .055][i]), hor = mix3([.012, .018, .038], [.5, .64, .82], day), gld = [.78, .3, .085].map(q => q * gold);
  skyU.uSun.value.copy(v); skyU.uZ.value.setRGB(...zen); skyU.uH.value.setRGB(...hor); skyU.uN.value = night; skyU.uG.value.setRGB(...gld); const sc = mix3([1, .4, .13], [1, .94, .84], ss(.0, .5, e)); skyU.uS.value.setRGB(...sc.map(q => q * ss(-.12, .12, e) * 1.6));
  if (e > -.035) { light.dir.copy(v); if (light.dir.y < .05) light.dir.y = .05; light.dir.normalize(); sun.color.setRGB(...sc); sun.intensity = 5.2 * ss(-.03, .16, e); } else { light.dir.set(.5, .72, .48).normalize(); sun.color.setRGB(.5, .64, 1); sun.intensity = .95 * ss(.0, .3, night); }
  const av = mix3(zen, hor, .42).map((q, i) => q + gld[i] * .2); hemi.color.setRGB(...av.map(q => q + .003)); hemi.groundColor.setRGB(...av.map((q, i) => q * [.42, .4, .28][i] + sun.intensity * sc[i] * .012)); sky.color.setRGB(...av); cool.copy(hemi.color); { const l = av[0] * .3 + av[1] * .5 + av[2] * .2 + sun.intensity * .02 * day; warm.setRGB(l * 1.12, l * .98, l * .82); }
  hemiI = Math.PI * 1.12; skyI = Math.PI * 1.12; scene.fog.color.setRGB(...hor.map((q, i) => (q + gld[i] * .4) * .82));
  light.night = night; light.lit = Math.max(.1, ss(.3, -.02, e)); U.uLit.value = light.lit; light.expT = 1.75 / (0.62 + .72 * day + .3 * gold) * (1 + .25 * night);
  if (force || Math.abs(t - envAt) > light.step) { envAt = t; const o = envRT; envRT = pm.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; o?.dispose(); }
}

// ---- picture
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(quad); quad.frustumCulled = false;
const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', mat = (u, f, o) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false, ...o });
const half = { type: T.HalfFloatType, depthBuffer: false };
let rt, acc, bl = [], w = 2, h = 2; export const pic = { dpr: Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.5), n: 0, max: phone ? 90 : 140, dof: 0, ao: 1, samples: 4 };
if (Q.has('lo')) { pic.samples = 0; pic.dpr = +Q.get('lo') || 1; }
const accM = mat({ tC: { value: null }, tD: { value: null }, uP: { value: new T.Matrix4() }, uI: { value: new T.Matrix4() }, uA: { value: 1 }, uK: { value: 1 }, uS: { value: 0 }, uR: { value: new T.Vector2() } }, `varying vec2 v;uniform sampler2D tC,tD;uniform mat4 uP,uI;uniform float uA,uK,uS;uniform vec2 uR;
vec3 pos(vec2 u){vec4 p=uI*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 c=min(texture2D(tC,v).rgb,vec3(40.));if(uK>0.){float d=texture2D(tD,v).r;if(d<1.){vec3 p=pos(v);vec2 px=1./uR;vec3 a=pos(v+vec2(px.x,0.))-p,b=p-pos(v-vec2(px.x,0.)),e=pos(v+vec2(0.,px.y))-p,f=p-pos(v-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f));
float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+uS)),rad=.55,o=0.;float sr=min(rad*uP[1][1]*.5/-p.z,.16);for(int i=0;i<9;i++){float t=(float(i)+g)/9.,an=(float(i)*2.399+g*6.283);vec2 q=v+vec2(cos(an)*uR.y/uR.x,sin(an))*t*sr;vec3 s=pos(q)-p;float l=length(s);o+=max(0.,dot(n,s)/(l+.001)-.06)*smoothstep(rad*2.,rad*.4,l);}
c*=mix(1.,clamp(1.-o/9.*2.1,0.,1.),uK*smoothstep(120.,40.,-p.z));}}gl_FragColor=vec4(c,uA);}`, { transparent: true });
const blM = mat({ t: { value: null }, d: { value: new T.Vector2() }, k: { value: 0 } }, 'varying vec2 v;uniform sampler2D t;uniform vec2 d;uniform float k;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(t,v+vec2(x,y)*d).rgb*(x==0?2.:1.)*(y==0?2.:1.);c/=16.;if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(k,k*2.4,l);}gl_FragColor=vec4(c,1.);}');
const addM = blM.clone(); addM.blending = T.AdditiveBlending; addM.transparent = true;
const outM = mat({ t: { value: null }, b: { value: null }, e: { value: 1 }, k: { value: .1 }, s: { value: 0 } }, `varying vec2 v;uniform sampler2D t,b;uniform float e,k,s;
vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return a/b;}
void main(){vec3 c=texture2D(t,v).rgb+texture2D(b,v).rgb*k;vec2 q=v-.5;c*=1.-dot(q,q)*.55;c*=e;
c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=rrt(c);c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;c=clamp(c,0.,1.);
c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+s,vec2(12.9898,78.233)))*43758.5453)-.5)/160.;gl_FragColor=vec4(c,1.);}`);
export function resize() {
  const W_ = innerWidth, H_ = innerHeight; R.setPixelRatio(pic.dpr); R.setSize(W_, H_, false); w = Math.max(2, Math.floor(W_ * pic.dpr)); h = Math.max(2, Math.floor(H_ * pic.dpr)); cam.aspect = W_ / H_; fov();
  rt?.dispose(); acc?.dispose(); bl.forEach(b => b.dispose()); rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: pic.samples }); rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); acc = new T.WebGLRenderTarget(w, h, half); bl = [2, 4, 8, 16, 32].map(k => new T.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), half)); pic.n = 0;
}
// a light copy of a tree, for places with hundreds of them
export function lodTree(n, keep = 9, grow = 2.5) {
  const sp = species[n], L = sp.l.attributes, q = L.position.count / 4 | 0, P = [], N = [], V = [], I = []; if (n === 'palm') return { b: sp.b, l: sp.l };
  for (let i = 0; i < q; i += keep) { const o = i * 4, c = [0, 0, 0]; for (let j = 0; j < 4; j++) for (let k = 0; k < 3; k++) c[k] += L.position.array[(o + j) * 3 + k] / 4; const b = P.length / 3; for (let j = 0; j < 4; j++) { for (let k = 0; k < 3; k++) { P.push(c[k] + (L.position.array[(o + j) * 3 + k] - c[k]) * grow); N.push(L.normal.array[(o + j) * 3 + k]); } V.push(L.uv.array[(o + j) * 2], L.uv.array[(o + j) * 2 + 1]); } const a = sp.l.index.array, s = i * 6; for (let k = 0; k < 6; k++) I.push(a[s + k] - o + b); }
  const l = new T.BufferGeometry(); l.setAttribute('position', new T.Float32BufferAttribute(P, 3)); l.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); l.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); l.setIndex(I); const b = sp.b.clone(); b.setIndex(new T.BufferAttribute(sp.b.index.array.slice(0, Math.floor(sp.b.index.count * .3 / 3) * 3), 1)); return { b, l };
}
export { HUES, leafPatch };
export const fovs = { h: 44, v: 42 };
export function fov() { const v = 2 * Math.atan(Math.tan(fovs.h * Math.PI / 360) / cam.aspect) * 180 / Math.PI; cam.fov = Math.min(66, Math.max(fovs.v, v)); cam.updateProjectionMatrix(); }
const pass = (m, to, clear) => { quad.material = m; R.setRenderTarget(to); R.autoClear = clear !== false; R.render(qs, qc); R.autoClear = true; };
let seq = 0; const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };
const T1 = new T.Vector3(), T2 = new T.Vector3(), basePos = new T.Vector3();
export function aim(l, d) { l.target.position.copy(shade.at); l.position.copy(shade.at).addScaledVector(d, shade.d); l.updateMatrixWorld(); l.target.updateMatrixWorld(); }
let beat = 0, lift = 0; pic.lift = 0; // moves the picture up so the house sits above the tool panel
export function frame(still) {
  if (Math.abs(pic.lift - lift) > .5) { lift += (pic.lift - lift) * (Q.has('lo') ? 1 : .16); still = false; } else lift = pic.lift;
  pic.n = still ? pic.n + 1 : 1; const n = pic.n, k = Math.min(1, (n - 1) / 12), ins = light.inside; seq = still ? n : 0;
  sky.shadow.autoUpdate = still && n > 1; if (!sky.shadow.autoUpdate && (++beat % 10 === 1 || pic.jolt)) sky.shadow.needsUpdate = true; pic.jolt = false;
  // direct skylight share grows as samples accumulate
  hemi.intensity = hemiI * (ins ? .85 : .5); hemi.color.copy(ins ? warm : cool); sky.intensity = skyI * (ins ? 1.5 : 1.05) * (still && n > 1 ? 1 : .55);
  if (still && n > 1) {
    const u = halton(seq, 2), v = halton(seq, 3), a = u * 6.2832, y = .06 + .94 * v, r = Math.sqrt(1 - y * y); aim(sky, T1.set(Math.cos(a) * r, y, Math.sin(a) * r));
    const b = halton(seq, 5) * 6.2832, q = Math.sqrt(halton(seq, 7)) * .02; T1.set(-light.dir.z, 0, light.dir.x).normalize(); T2.crossVectors(light.dir, T1); aim(sun, T2.multiplyScalar(Math.sin(b) * q).addScaledVector(T1, Math.cos(b) * q).add(light.dir).normalize());
    cam.setViewOffset(w, h, halton(seq, 2) - .5, halton(seq, 3) - .5 + lift * pic.dpr, w, h);
  } else { aim(sun, light.dir); aim(sky, T1.set(.12, 1, .1).normalize()); cam.setViewOffset(w, h, 0, lift * pic.dpr, w, h); }
  basePos.copy(cam.position); const qk = cam.quaternion.clone();
  if (pic.dof && still && n > 1) { const a = halton(seq, 5) * 6.2832, r = Math.sqrt(halton(seq, 11)) * pic.dof.r; cam.getWorldDirection(T1); T2.copy(cam.position).addScaledVector(T1, pic.dof.d); cam.translateX(Math.cos(a) * r); cam.translateY(Math.sin(a) * r); cam.lookAt(T2); }
  const e = light.expT * (ins ? 1 + .95 * (1 - light.night) : 1); light.exp += (e - light.exp) * (still ? .25 : .12); if (Math.abs(e - light.exp) < .004 || Q.has('lo')) light.exp = e;
  const wet = water && plot.visible; if (wet) mirror(); R.shadowMap.autoUpdate = !wet; R.setRenderTarget(rt); R.render(scene, cam); R.shadowMap.autoUpdate = true;
  cam.position.copy(basePos); cam.quaternion.copy(qk);
  const u = accM.uniforms; u.tC.value = rt.texture; u.tD.value = rt.depthTexture; u.uP.value.copy(cam.projectionMatrix); u.uI.value.copy(cam.projectionMatrixInverse); u.uA.value = 1 / n; u.uK.value = pic.ao; u.uS.value = (n * .618) % 1; u.uR.value.set(w, h); pass(accM, acc, false);
  let src = acc; bl.forEach((b, i) => { blM.uniforms.t.value = src.texture; blM.uniforms.d.value.set(1 / src.width, 1 / src.height); blM.uniforms.k.value = i ? 0 : 1.5; pass(blM, b); src = b; });
  for (let i = bl.length - 1; i > 0; i--) { addM.uniforms.t.value = bl[i].texture; addM.uniforms.d.value.set(1 / bl[i].width, 1 / bl[i].height); pass(addM, bl[i - 1], false); }
  outM.uniforms.t.value = acc.texture; outM.uniforms.b.value = bl[0].texture; outM.uniforms.e.value = light.exp; outM.uniforms.k.value = .045 + .05 * light.night; outM.uniforms.s.value = n; pass(outM, null);
}

// ---- garden
// ---- the river: a mirror pass bent by ripples, shallow and clear at the edge
const mir = { cam: new T.PerspectiveCamera(), rt: null, m: new T.Matrix4() }, waterU = { tR: { value: null }, uM: { value: mir.m }, tN: { value: null }, uT: U.uTime, uS: skyU.uSun, uC: skyU.uS, uH: skyU.uH, uZ: skyU.uZ, uE: { value: new T.Vector3() }, uL: { value: 1 } };
function makeRiver() {
  const g = new T.PlaneGeometry(1, 1, 150, 46); g.rotateX(-Math.PI / 2); const p = g.attributes.position, d = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, x = Math.sign(u) * (Math.abs(u) * 40 + Math.abs(u) ** 3 * 230), z = 21 + p.getZ(i) * 60; p.setXYZ(i, x, RIVER, z); d[i] = RIVER - land(x, z); } g.setAttribute('d', new T.BufferAttribute(d, 1)); waterU.tN.value = TX_.water_n;
  water = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, uniforms: waterU, vertexShader: 'attribute float d;uniform mat4 uM;varying float vD;varying vec3 vP;varying vec4 vR;void main(){vD=d;vP=position;vR=uM*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `varying float vD;varying vec3 vP;varying vec4 vR;uniform sampler2D tR,tN;uniform float uT,uL;uniform vec3 uS,uC,uH,uZ,uE;
void main(){if(vD<-.03)discard;vec3 V=uE-vP;float L=length(V);V/=L;vec2 q=vP.xz;vec3 a=texture2D(tN,q*.11+vec2(uT*.020,uT*.006)).xyz*2.-1.,b=texture2D(tN,q*.31+vec2(uT*.045,-uT*.012)).xyz*2.-1.,c=texture2D(tN,q*.045-vec2(uT*.008,0.)).xyz*2.-1.;vec2 n=(a.xy*.5+b.xy*.35+c.xy*.6)*mix(.34,.10,smoothstep(10.,80.,L));vec3 N=normalize(vec3(n.x,1.,n.y));
vec2 uv=vR.xy/vR.w+n*vec2(.055,.16)*clamp(12./L,.25,1.);vec3 r=texture2D(tR,uv).rgb;float f=.03+.97*pow(1.-max(dot(N,V),0.),4.2);f=clamp(f,.05,.92);
vec3 deep=(uZ*.10+uH*.05)+vec3(.018,.042,.034)*uL,sh=vec3(.12,.11,.07)*uL;vec3 col=mix(sh,deep,smoothstep(0.,1.3,vD));col=mix(col,r,f);vec3 H_=normalize(V+uS);col+=uC*pow(max(dot(N,H_),0.),420.)*9.;
float fo=smoothstep(.13,.0,vD+n.x*.12)*.35;col=mix(col,vec3(.75,.74,.68)*uL,fo);gl_FragColor=vec4(col,mix(.35,.97,smoothstep(-.02,.75,vD))+fo*.4);}` })); water.frustumCulled = false; water.renderOrder = 2; plot.add(water);
  const G = new T.IcosahedronGeometry(1, 3), a = G.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + .16 * Math.sin(x * 3.1 + 1) * Math.cos(z * 2.7) + .09 * Math.sin(y * 6 + x * 4); a.setXYZ(i, x * k * 1.25, y * k * .68, z * k); } G.computeVertexNormals();
  const t = TX_.concrete.clone(); t.repeat.set(2, 2); t.needsUpdate = true; const n = 420; rocks = new T.InstancedMesh(G, new T.MeshStandardMaterial({ map: t, roughness: .62, envMapIntensity: .5 }), n); const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(); let k = 0; for (let i = 0; k < n && i < 9000; i++) { const x = (rr(i * 1.7) - .5) * (i % 3 ? 70 : 190), z = 6 + rr(i * 2.9 + 4) * 34, y = land(x, z), d = y - RIVER; if (d > .55 || d < -.6 || (Math.abs(x - (threshold()?.x ?? 0)) < 2.6 && z < 20)) continue; const s = .1 + rr(i + 8) ** 3 * .95; rocks.setMatrixAt(k, m4.compose(T1.set(x, y + s * .12, z), q.setFromEuler(e.set(rr(i) * .6, rr(i + 1) * 6.3, rr(i + 2) * .6)), T2.set(s, s * (.7 + rr(i + 5) * .5), s))); rocks.setColorAt(k++, c.set(['#8b8377', '#6f6a62', '#9a8f7e', '#5e5a54'][i % 4]).multiplyScalar(d < .1 ? .62 : 1)); } rocks.count = k; rocks.castShadow = rocks.receiveShadow = true; rocks.frustumCulled = false; plot.add(rocks);
}
const mN = new T.Vector3(0, 1, 0), mP = new T.Plane(), mV = new T.Vector4(), mQ = new T.Vector4(), mR = new T.Matrix4(), mL = new T.Vector3(), mT = new T.Vector3();
function mirror() { // render the world as the water sees it
  const c = mir.cam, y = RIVER; if (cam.position.y < y + .05) return; const W2 = Math.max(2, w >> 1), H2 = Math.max(2, h >> 1); if (!mir.rt || mir.rt.width !== W2 || mir.rt.height !== H2) { mir.rt?.dispose(); mir.rt = new T.WebGLRenderTarget(W2, H2, { type: T.HalfFloatType }); }
  cam.updateMatrixWorld(); mR.extractRotation(cam.matrixWorld); mL.set(0, 0, -1).applyMatrix4(mR).add(cam.position); mT.set(mL.x, 2 * y - mL.y, mL.z); c.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z); c.up.set(0, 1, 0).applyMatrix4(mR).reflect(mN); c.lookAt(mT); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
  mir.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); mP.setFromNormalAndCoplanarPoint(mN, mT.set(0, y, 0)).applyMatrix4(c.matrixWorldInverse); mV.set(mP.normal.x, mP.normal.y, mP.normal.z, mP.constant); const e = c.projectionMatrix.elements; mQ.set((Math.sign(mV.x) + e[8]) / e[0], (Math.sign(mV.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); mV.multiplyScalar(2 / mV.dot(mQ)); e[2] = mV.x; e[6] = mV.y; e[10] = mV.z + 1 - .003; e[14] = mV.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  water.visible = false; R.setRenderTarget(mir.rt); R.render(scene, c); water.visible = true; waterU.tR.value = mir.rt.texture; waterU.uE.value.copy(cam.position); waterU.uL.value = sun.intensity * .22 + .06;
}
let groundMesh, roadG, water, rocks, TX_;
const GN = 190, warp = u => Math.sign(u) * (Math.abs(u) * 44 + Math.abs(u) ** 4 * 760);
export function shapeLand() { // bend the ground to the chosen site
  const g = groundMesh.geometry, p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i))); p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); const site = S.site; roadG.visible = site === 'flat'; groundMesh.material.userData.site.value = site === 'river' ? 1 : site === 'hill' ? .5 : 0;
  if (water) { plot.remove(water, rocks); water.geometry.dispose(); rocks.dispose(); water = rocks = null; } if (site === 'river') makeRiver();
}
export function makeGround(tex) {
  TX_ = tex; const g = new T.PlaneGeometry(2, 2, GN, GN); g.rotateX(-Math.PI / 2); { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = warp(p.getX(i)), z = warp(p.getZ(i)); p.setXYZ(i, x, 0, z); u.setXY(i, x / 420, -z / 420); } } const t = (n, m) => { const q = tex[n].clone(); q.repeat.set(420 / m, 420 / m); q.needsUpdate = true; return q; };
  const m = new T.MeshStandardMaterial({ map: t('grass', 3.1), normalMap: t('grass_n', 3.1), roughness: 1, envMapIntensity: .15 }), soil = tex.soil; m.userData.site = { value: 0 };
  m.onBeforeCompile = s => { s.uniforms.uLawn = U.uLawn; s.uniforms.tS = { value: soil }; s.uniforms.tR = { value: tex.paving }; s.uniforms.uSite = m.userData.site; s.vertexShader = 'varying vec3 vP;varying vec3 vGn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vGn=normal;'); s.fragmentShader = `varying vec3 vP;varying vec3 vGn;uniform float uLawn,uSite;uniform sampler2D tS,tR;float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{float a=nn(vP.xz*.16)*.6+nn(vP.xz*.55)*.4;diffuseColor.rgb*=mix(vec3(.82,.86,.72),vec3(1.12,1.06,.92),a);vec4 b=texture2D(map,vMapUv*.37+.31);diffuseColor.rgb=mix(diffuseColor.rgb,b.rgb*mix(.9,1.1,a),.38);
float r=length(vP.xz*vec2(.8,1.))+nn(vP.xz*.7)*3.-1.5,k=smoothstep(12.5,15.,r);float lw=smoothstep(r-1.,r+1.,uLawn*17.);vec3 so=texture2D(tS,vP.xz*.35).rgb*mix(.8,1.1,nn(vP.xz*2.));diffuseColor.rgb=mix(so,diffuseColor.rgb,max(k,lw));if(uSite>.1){float st=smoothstep(.90,.72,normalize(vGn).y+(nn(vP.xz*.6)-.5)*.12);diffuseColor.rgb=mix(diffuseColor.rgb,so*vec3(.86,.84,.78),st*.8);if(uSite>.8){float wl=vP.y-(${RIVER.toFixed(2)}),sh=smoothstep(.9,.12,wl+(nn(vP.xz*1.3)-.5)*.5);vec3 pb=texture2D(tS,vP.xz*.9).rgb*mix(vec3(.62,.58,.52),vec3(1.05,.98,.88),nn(vP.xz*6.));diffuseColor.rgb=mix(diffuseColor.rgb,pb,sh);diffuseColor.rgb*=mix(1.,.45,smoothstep(.16,-.05,wl));}}}`); };
  const o = groundMesh = new T.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; scene.add(o);
  const road = new T.Mesh(new T.PlaneGeometry(900, 5.4).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#4b4a49', roughness: .95, envMapIntensity: .2 })); road.position.set(0, .012, 19.4); road.receiveShadow = true;
  const kerb = new T.Mesh(new T.BoxGeometry(900, .12, 1.7), new T.MeshStandardMaterial({ map: (() => { const q = tex.concrete.clone(); q.repeat.set(430, .8); q.needsUpdate = true; return q; })(), roughness: .9, envMapIntensity: .2 })); kerb.position.set(0, .02, 15.8); kerb.receiveShadow = true; roadG = new T.Group(); roadG.add(road, kerb); plot.add(roadG);
}
const leafPatch = (m, mul = 2.5) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb=diffuse*dot(sampledDiffuseColor.rgb,vec3(.3,.6,.1))*${mul.toFixed(2)};`).replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('#include <aomap_fragment>', `#include <aomap_fragment>
#if NUM_DIR_LIGHTS>0
{float bk=max(0.,dot(-normal,directionalLights[0].direction)*.6+.4)*max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)*.5+.5);reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*bk*.09;}
#endif`); }; m.customProgramCacheKey = () => 'leaf' + mul; return m; };
export const species = {};
export function makeSpecies(name, hd, buf, leaf, bark) {
  let o = 0; const read = (n, C, k) => { const a = new C(buf.slice(o, o + n * k * C.BYTES_PER_ELEMENT)); o += n * k * C.BYTES_PER_ELEMENT; return a; }, out = {};
  for (const n of ['b', 'l']) { const q = hd[n], p = read(q.v, Int16Array, 4), nn = read(q.v, Int8Array, 4), u = read(q.v, Int16Array, 2), ix = read(q.i, Uint32Array, 1), g = new T.BufferGeometry(), P = new Float32Array(q.v * 3), N = new Float32Array(q.v * 3), V = new Float32Array(q.v * 2); for (let i = 0; i < q.v; i++) { for (let j = 0; j < 3; j++) { P[i * 3 + j] = p[i * 4 + j] / 16000; N[i * 3 + j] = nn[i * 4 + j] / 127; } if (n === 'l') { const x = P[i * 3], y = P[i * 3 + 1] - .52, z = P[i * 3 + 2], l = Math.hypot(x, y, z) || 1; N[i * 3] = N[i * 3] * .3 + x / l; N[i * 3 + 1] = N[i * 3 + 1] * .3 + y / l + .25; N[i * 3 + 2] = N[i * 3 + 2] * .3 + z / l; } V[i * 2] = u[i * 2] / 32000 * q.w; V[i * 2 + 1] = u[i * 2 + 1] / 32000 * q.w; } g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(V, 2)); g.setIndex(new T.BufferAttribute(ix, 1)); if (n === 'l') g.normalizeNormals(); out[n] = g; }
  bark.wrapS = bark.wrapT = T.RepeatWrapping; bark.repeat.set(1, 3);
  out.lm = leafPatch(new T.MeshStandardMaterial({ map: leaf, alphaTest: .45, side: T.DoubleSide, roughness: .85, envMapIntensity: .15, vertexColors: false })); out.bm = new T.MeshStandardMaterial({ map: bark, roughness: 1, envMapIntensity: .15, color: '#b7aa9c' });
  out.dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leaf, alphaTest: .45, side: T.DoubleSide }); species[name] = out;
}
// a coconut palm: a leaning trunk and a crown of drooping fronds
export function makePalm(leaf) {
  const bend = t => [.10 * t * t, t * .8, .03 * Math.sin(t * 3)], P = [], N = [], V = [], C = [], n = 22, k = 9; let ix = [];
  for (let i = 0; i <= n; i++) { const t = i / n, c = bend(t), r = (.021 - .009 * t + .012 * Math.exp(-t * 14)) * (i % 2 ? 1.07 : .97); for (let j = 0; j <= k; j++) { const a = j / k * 6.2832; P.push(c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r); N.push(Math.cos(a), 0, Math.sin(a)); V.push(j / k * 2, t * 9); if (i < n && j < k) { const q = i * (k + 1) + j; ix.push(q, q + k + 1, q + 1, q + 1, q + k + 1, q + k + 2); } } }
  const mk = (p, m, v, x) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(m, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(v, 2)); g.setIndex(x); return g; }, b = mk(P, N, V, ix);
  const p = [], m = [], v = [], x = [], top = bend(1), F_ = 24, S_ = 8;
  for (let f = 0; f < F_; f++) { const a = f * 2.39996, up = 1.12 - f / F_ * 1.35, L = .36 + rr(f + 4) * .08, ca = Math.cos(a), sa = Math.sin(a); let r = 0, y = top[1], an = up; const o = p.length / 3; for (let i = 0; i <= S_; i++) { const t = i / S_, w = .085 * (1 - .25 * t), dr = -.05 - .045 * t; for (const s of [-1, 0, 1]) { p.push(top[0] + ca * r - sa * s * w, y + (s ? dr * .6 : 0), top[2] + sa * r + ca * s * w); m.push(-sa * s * .5 + ca * .2, .85, ca * s * .5 + sa * .2); v.push(t * .985 + .005, .5 + s * .5); } if (i < S_) for (const s of [0, 1]) { const q = o + i * 3 + s; x.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } r += Math.cos(an) * L / S_; y += Math.sin(an) * L / S_; an -= .22 + .05 * i; } }
  const l = mk(p, m, v, x); l.normalizeNormals(); const lm = leafPatch(new T.MeshStandardMaterial({ map: leaf, alphaTest: .4, side: T.DoubleSide, roughness: .6, envMapIntensity: .25 }), 2.3);
  species.palm = { b, l, lm, bm: new T.MeshStandardMaterial({ color: '#8d7f6c', roughness: 1, envMapIntensity: .15 }), dm: new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leaf, alphaTest: .4, side: T.DoubleSide }) };
}
const HUES = { coast: ['#6d8c3c', '#7d9a45', '#5f7f36', '#87a04c', '#6a8a42'], autumn: ['#c9772e', '#d79a3c', '#b6592c', '#a99642', '#7f8a43', '#d08a34'], green: ['#6f8f41', '#7f9a4a', '#5f8038', '#8aa052', '#66883f'], blossom: ['#e2a9ad', '#e8c0bf', '#7f9a4a', '#dc979d', '#8aa052'] };
const rr = s => { const v = Math.sin(s * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
export const trees = new T.Group(); plot.add(trees);
export function plantTrees() {
  trees.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); trees.clear(); const hue = HUES[S.style.trees] || HUES.green, coast = S.style.trees === 'coast', near = [], far = [];
  for (let i = 0, k = 0; k < (phone ? 22 : 30) && i < 400; i++) { const a = rr(i) * 6.283, r = 15 + rr(i + 50) * 17, x = Math.cos(a) * r, z = Math.sin(a) * r * .95; if (z > 4 && Math.abs(x) < 15 + z * .3) continue; if (Math.abs(x) < 10.4 && Math.abs(z) < 9.6) continue; if (-x * .72 + z * .69 > 0 && Math.abs(x * .69 + z * .72) < 14) continue; if (S.site === 'river' && land(x, z) < RIVER + 1) continue; if (near.some(p => Math.hypot(p.x - x, p.z - z) < 4.2)) continue; near.push({ x, z, k, s: 7 + rr(i + 9) * 5.5, r: rr(i + 3) * 6.283 }); k++; }
  const kinds = coast ? ['palm', 'ash', 'palm'] : ['oak', 'ash', 'aspen'], m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), c = new T.Color();
  kinds.forEach((n, j) => { const L = near.filter(p => coast ? (p.k % 4 < 3 ? j === 0 : j === 1) : p.k % 5 < 2 ? j === 0 : p.k % 5 < 4 ? j === 1 : j === 2), sp = species[n]; if (!L.length || !sp) return; for (const [g, m, leaf] of [[sp.b, sp.bm, 0], [sp.l, sp.lm, 1]]) { const I = new T.InstancedMesh(g, m, L.length); L.forEach((p, i) => { q.setFromAxisAngle(up, p.r); I.setMatrixAt(i, m4.compose(T1.set(p.x, land(p.x, p.z) - .12, p.z), q, T2.set(p.s, p.s, p.s))); if (leaf) I.setColorAt(i, c.set(hue[(p.k * 7) % hue.length]).multiplyScalar(.85 + rr(p.k) * .3)); }); I.castShadow = true; I.receiveShadow = true; I.frustumCulled = false; if (leaf) I.customDepthMaterial = sp.dm; trees.add(I); } });
  // far trees are pictures of the near ones
  for (let i = 0; i < (S.site === 'flat' ? 210 : 420); i++) { const a = rr(i + 700) * 6.283, r = (i > 209 ? 92 : 40) + rr(i + 900) ** .8 * 62, x = Math.cos(a) * r, z = Math.sin(a) * r; if (S.site === 'flat' && Math.abs(z - 19.4) < 6) continue; if (S.site === 'river' && land(x, z) < RIVER + .5) continue; far.push({ x, z, k: i, s: 9 + rr(i + 20) * 8 }); }
  kinds.slice(0, 2).forEach((n, j) => { const L = far.filter(p => p.k % 2 === j), t = shot(n), g = new T.PlaneGeometry(1.1, 1.1); g.translate(0, .5, 0); const nA = g.attributes.normal, pA = g.attributes.position; for (let i = 0; i < 4; i++) { const v = new T.Vector3(pA.getX(i) * 1.2, pA.getY(i) - .3, .55).normalize(); nA.setXYZ(i, v.x, v.y, v.z); } const m = leafPatch(new T.MeshStandardMaterial({ map: t, alphaTest: .4, roughness: 1, envMapIntensity: .1, side: T.DoubleSide }), 2.4), I = new T.InstancedMesh(g, m, L.length); L.forEach((p, i) => { q.setFromAxisAngle(up, Math.atan2(-p.x, -p.z)); I.setMatrixAt(i, m4.compose(T1.set(p.x, land(p.x, p.z) - .3, p.z), q, T2.set(p.s, p.s, p.s))); I.setColorAt(i, c.set(hue[(p.k * 5) % hue.length]).multiplyScalar(.7 + rr(p.k) * .25)); }); I.frustumCulled = false; trees.add(I); });
}
// a belt of distant woodland made of tree pictures
export function farRing(parent, n, r0, r1) { ['oak', 'ash'].forEach((k, j) => { const g = new T.PlaneGeometry(1.1, 1.1).translate(0, .5, 0), nA = g.attributes.normal; for (let i = 0; i < 4; i++) nA.setXYZ(i, 0, .8, .6); const m = leafPatch(new T.MeshStandardMaterial({ map: shot(k), alphaTest: .4, roughness: 1, envMapIntensity: .1, side: T.DoubleSide }), 2.4), I = new T.InstancedMesh(g, m, n), M4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), c = new T.Color(); let i = 0; for (; i < n; i++) { const a = rr(i * 2 + j) * 6.283, r = r0 + rr(i * 3 + j + 9) * (r1 - r0), x = Math.cos(a) * r, z = Math.sin(a) * r, s = 9 + rr(i + 4) * 7; q.setFromAxisAngle(up, .62 + (rr(i) - .5) * .8); I.setMatrixAt(i, M4.compose(T1.set(x, -.2, z), q, T2.set(s, s, s))); I.setColorAt(i, c.set(HUES.green[i % 5]).multiplyScalar(.75 + rr(i + 2) * .25)); } I.frustumCulled = false; parent.add(I); }); }
const shots = {}; function shot(n) {
  if (shots[n]) return shots[n]; const s = new T.Scene(), sp = species[n], c = new T.OrthographicCamera(-.55, .55, 1.05, -.05, .1, 5); c.position.set(n === 'palm' ? .05 : 0, 0, 2); s.add(new T.Mesh(sp.b, new T.MeshBasicMaterial({ color: '#4d4338' })));
  const lm = new T.MeshBasicMaterial({ map: sp.lm.map, alphaTest: .4, side: T.DoubleSide }); lm.onBeforeCompile = q => { q.vertexShader = 'varying vec3 vq;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvq=position;'); q.fragmentShader = 'varying vec3 vq;\n' + q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=.45+.75*smoothstep(-.45,.45,vq.z)*(.6+.6*vq.y);'); }; s.add(new T.Mesh(sp.l, lm));
  const t = new T.WebGLRenderTarget(512, 512, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); t.texture.colorSpace = T.NoColorSpace; const a = R.getClearAlpha(), cc = R.getClearColor(new T.Color()); R.setClearColor('#6b6b50', 0); R.setRenderTarget(t); R.clear(); R.render(s, c); R.setRenderTarget(null); R.setClearColor(cc, a); return shots[n] = t.texture;
}
export function leafItem(d) {
  const g = new T.Group(); if (d.leaf === 'oak' && S.style.trees === 'coast') d = { ...d, leaf: 'palm', hgt: 8.5 };
  if (d.leaf === 'hedge') {
    const [w_, d_] = d.s, H = .85, P = [], N = [], V = [], I = []; let k = 0; const n = 420, sp = species.ash; for (let i = 0; i < n; i++) { const f = rr(i + .3), u = rr(i + 11) - .5, v = rr(i + 23), s = .13 + rr(i + 5) * .1; let p, m; if (f < .42) { const z = rr(i + 7) > .5 ? 1 : -1; p = [u * w_, v * H, z * d_ / 2]; m = [0, .3, z]; } else if (f < .55) { const z = rr(i + 7) > .5 ? 1 : -1; p = [z * w_ / 2, v * H, (rr(i + 31) - .5) * d_]; m = [z, .3, 0]; } else { p = [u * w_, H, (v - .5) * d_]; m = [0, 1, .1]; } const a = rr(i + 77) * 6.28, b = (rr(i + 78) - .5) * 1.4, ax = new T.Vector3(Math.cos(a), Math.sin(a) * .7, b).normalize().multiplyScalar(s), ay = new T.Vector3(-Math.sin(a), Math.cos(a), b * .5).normalize().multiplyScalar(s); for (const [q, r, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { P.push(p[0] + ax.x * q + ay.x * r, p[1] + ax.y * q + ay.y * r, p[2] + ax.z * q + ay.z * r); N.push(...m); V.push(uu, vv); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); q.setIndex(I); const m = sp.lm.clone(); leafPatch(m); m.color.set('#54713a'); const c = new T.Mesh(new T.BoxGeometry(w_ - .06, H - .04, d_ - .06).translate(0, H / 2 - .02, 0), new T.MeshStandardMaterial({ color: '#1f2b16', roughness: 1, envMapIntensity: .05 })), l = new T.Mesh(q, m); l.customDepthMaterial = sp.dm; g.add(c, l);
  } else { const sp = species[d.leaf], m = sp.lm.clone(); leafPatch(m); m.color.set(d.leaf === 'bush' ? '#6d8a45' : (HUES[S.style.trees] || HUES.green)[0]); const l = new T.Mesh(sp.l, m); l.customDepthMaterial = sp.dm; g.add(new T.Mesh(sp.b, sp.bm), l); g.children.forEach(o => o.scale.setScalar(d.hgt)); }
  return g;
}
export const paths = []; export const yardY = (x, z) => { let y = S.site === 'flat' ? .04 : land(x, z); for (const p of paths) if (p[4] !== undefined && x > p[0] && x < p[2] && z > p[1] && z < p[3]) y = Math.max(y, p[4]); return y; }; const yard = new T.Group(); plot.add(yard); let tufts;
export function makeYard() { // paving from the front door to the pavement
  yard.traverse(o => o.geometry?.dispose()); yard.clear(); paths.length = 0; const g = new Geo();
  const th = hasFloor(0) && threshold();
  if (th) {
    const x = th.x, z0 = th.z + .14, put = (x0, z0_, x1, z1) => { if (z1 <= z0_) return; paths.push([x0, z0_, x1, z1]); const n = Math.ceil((z1 - z0_) / .8), m = Math.ceil((x1 - x0) / 1.2); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.box('deck', x0 + (x1 - x0) * j / m, -.1, z0_ + (z1 - z0_) * i / n, x0 + (x1 - x0) * (j + 1) / m, .045, z0_ + (z1 - z0_) * (i + 1) / n, [19, 0, i / n * .9, 9], null, { ny: null }); };
    if (S.site === 'flat') { if (th.deep) g.box('stone', x - .9, -.1, z0, x + .9, .09, z0 + .55, [19, 0, .2, 9]); put(x - 1.1, z0 + (th.deep ? .55 : 1.1), x + 1.1, 15); if (x > -6) put(x - 3.1, Math.min(11.4, Math.max(z0 + 3.2, 8)), x - 1.1, 15); else put(x + 1.1, 11.4, x + 3.1, 15); }
    else { // steps down to the slope, or a ghat into the water
      let z = z0, y = .02, i = 0; const end = S.site === 'river' ? RIVER - .25 : -1e9, floor_ = (a, b) => Math.min(land(x - 1, a), land(x + 1, a), land(x, b)); while (i < 60) { const run = .36, gd = land(x, z + run / 2); if (S.site === 'river' ? y < end : y <= gd + .06 && i > 0) break; if (S.site === 'river' && gd > -.12) { g.box('stone', x - 1.2, gd - .4, z, x + 1.2, gd + .06, z + .8, [19, 0, .1, 9]); paths.push([x - 1.2, z, x + 1.2, z + .8, gd + .06]); y = gd + .06; z += .8; i++; continue; } const wd = 1.2 + (S.site === 'river' ? Math.min(1.4, i * .07) : 0); g.box('stone', x - wd, floor_(z, z + run) - .5, z, x + wd, y, z + run, [19, 0, .1 + i / 70, 9]); paths.push([x - wd, i ? z : z - .4, x + wd, z + run, y]); y -= .165; z += run; i++; }
      if (S.site === 'hill') for (let k = 0; z < 24; k++) { const y1 = land(x, z + .4) + .05; g.box('deck', x - 1.1, y1 - .6, z, x + 1.1, y1, z + .8, [19, 0, .5, 9]); paths.push([x - 1.1, z, x + 1.1, z + .8, y1]); z += .8; }
    }
  }
  if (S.site !== 'flat') for (const i of S.items) { const k = KIT[i.k]; if (!k.out || k.leaf || k.flat) continue; const [a, b] = footprint(i), y = yOf(i), lo = Math.min(land(i.x - a / 2, i.z - b / 2), land(i.x + a / 2, i.z - b / 2), land(i.x - a / 2, i.z + b / 2), land(i.x + a / 2, i.z + b / 2)); if (y - lo > .12 && i.k !== 'boulders') g.box('ashlar', i.x - a / 2 - .15, lo - .4, i.z - b / 2 - .15, i.x + a / 2 + .15, y + .01, i.z + b / 2 + .15, [19, 0, .4, 9]); }
  g.meshes(yard); yard.traverse(o => { if (o.isMesh) o.castShadow = false; });
}
export function makeGrass() {
  if (tufts) { plot.remove(tufts); tufts.dispose(); tufts.geometry.dispose(); }
  const P = [], N = [], C = [], n = 7; for (let i = 0; i < n; i++) { const a = rr(i + 1) * 6.28, r = rr(i + 2) * .09, x = Math.cos(a) * r, z = Math.sin(a) * r, H = .055 + rr(i + 4) * .075, lx = Math.cos(a * 2.3) * H * .55, lz = Math.sin(a * 2.3) * H * .55, wx = -Math.sin(a) * .0065, wz = Math.cos(a) * .0065; P.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + lx, H, z + lz); for (let j = 0; j < 3; j++) { N.push(0, 1, 0); const k = j === 2 ? 1 : .42; C.push(.27 * k, .34 * k, .115 * k); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide, envMapIntensity: .1 }); m.onBeforeCompile = s => { s.uniforms.uLawn = U.uLawn; s.vertexShader = 'uniform float uLawn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{float r=length(instanceMatrix[3].xz*vec2(.8,1.));transformed*=smoothstep(r,r+3.,uLawn*20.);}'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  const max = phone ? 15000 : 34000, I = new T.InstancedMesh(g, m, max), m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), c = new T.Color(); let k = 0; const outs = S.items.filter(i => KIT[i.k].out && !KIT[i.k].leaf).map(i => { const [a, b] = footprint(i); return [i.x - a / 2, i.z - b / 2, i.x + a / 2, i.z + b / 2]; });
  const no = (x, z) => own(0, Math.floor(x + W / 2 + .2), Math.floor(z + D / 2)) || own(0, Math.floor(x + W / 2 - .2), Math.floor(z + D / 2)) || own(0, Math.floor(x + W / 2), Math.floor(z + D / 2 + .2)) || own(0, Math.floor(x + W / 2), Math.floor(z + D / 2 - .2)) || paths.some(p => x > p[0] - .03 && x < p[2] + .03 && z > p[1] - .03 && z < p[3] + .03) || outs.some(p => x > p[0] && x < p[2] && z > p[1] && z < p[3]);
  for (let i = 0; k < max && i < max * 2; i++) { const x = (rr(i * 1.31) - .5) * 34, z = rr(i * 2.17 + 7) * 24.5 - 9.6; if (no(x, z)) continue; const gy = land(x, z); if (S.site === 'river' && gy < RIVER + .75) continue; const s = .75 + rr(i + .7) * .7; q.setFromAxisAngle(up, rr(i + .1) * 6.28); I.setMatrixAt(k, m4.compose(T1.set(x, gy - .01, z), q, T2.set(s, s, s))); I.setColorAt(k, c.setHSL(.2 + rr(i + 3.3) * .05, .45, .5 + rr(i + 8.1) * .25)); k++; }
  I.count = k; I.receiveShadow = true; I.frustumCulled = false; tufts = I; plot.add(I);
}
