// Pictures drawn in the browser instead of downloaded: tiles, stone, rangoli, kolam, pookalam, and soft glows.
// Each returns a canvas, or null where the browser cannot draw (then plain colours are used).

const cache = new Map();
function make(w, h = w) {
  if (typeof document === 'undefined') return null;
  try { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); return x ? [c, x] : null; } catch { return null; }
}
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const DRAW = {
  // irregular stones with mortar
  p_stone(c, x, S) {
    x.fillStyle = '#6f675d'; x.fillRect(0, 0, S, S);
    const cols = ['#a89c8b', '#958976', '#b7ab98', '#8b8173', '#c2b6a2', '#9e917d'];
    for (let r = 0; r < 6; r++) {
      let u = -rnd() * 30;
      while (u < S) {
        const w = 40 + rnd() * 50, y = r * S / 6, h = S / 6;
        x.fillStyle = cols[Math.floor(rnd() * cols.length)];
        x.beginPath(); x.moveTo(u + 4 + rnd() * 5, y + 4); x.lineTo(u + w - 4, y + 3 + rnd() * 5); x.lineTo(u + w - 3 - rnd() * 5, y + h - 4); x.lineTo(u + 3, y + h - 3 - rnd() * 5); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(u + 6, y + 6, w - 14, 4);
        u += w;
      }
    }
  },
  // black and white Chettinad checks
  p_chess(c, x, S) {
    const n = 4, t = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? '#1f1f22' : '#efe9dd'; x.fillRect(i * t, j * t, t, t); }
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * t, 0); x.lineTo(i * t, S); x.moveTo(0, i * t); x.lineTo(S, i * t); x.stroke(); }
  },
  // terracotta squares
  p_terra(c, x, S) {
    const n = 4, t = S / n; x.fillStyle = '#d8c3a5'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = rnd() * 30 - 15; x.fillStyle = `rgb(${178 + k},${92 + k * 0.6},${58 + k * 0.4})`; x.fillRect(i * t + 3, j * t + 3, t - 6, t - 6); }
  },
  // broken tile mosaic
  p_mosaic(c, x, S) {
    x.fillStyle = '#d9d2c4'; x.fillRect(0, 0, S, S);
    const cols = ['#f1ece2', '#b9a88f', '#8e6c55', '#e7d9bd', '#cfc6b6', '#a14e3a', '#3f6b57'];
    for (let i = 0; i < 260; i++) { const px = rnd() * S, py = rnd() * S, r = 6 + rnd() * 12; x.fillStyle = cols[Math.floor(rnd() * cols.length)]; x.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + rnd(); x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.fill(); }
  },
  // garden bed with flowers
  p_flowers(c, x, S) {
    x.fillStyle = '#4d6b2c'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 500; i++) { x.fillStyle = ['#3d5a22', '#5f8a35', '#6e9a3a'][i % 3]; x.fillRect(rnd() * S, rnd() * S, 5, 9); }
    const cols = ['#f2911b', '#f7c531', '#e2457a', '#ffffff', '#c22a35', '#9b59d0'];
    for (let i = 0; i < 160; i++) { const px = rnd() * S, py = rnd() * S; x.fillStyle = cols[i % cols.length]; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(px + Math.cos(k * 1.257) * 3, py + Math.sin(k * 1.257) * 3, 2.6, 0, 7); x.fill(); } x.fillStyle = '#ffe066'; x.beginPath(); x.arc(px, py, 1.8, 0, 7); x.fill(); }
  },
  // round rangoli in bright powders
  p_rangoli(c, x, S) {
    const m = S / 2; x.fillStyle = '#7a3b2a'; x.fillRect(0, 0, S, S);
    const ringCols = ['#ffffff', '#e2236f', '#ff8c1a', '#ffd21a', '#21a35b', '#1e6fd9', '#8e2bc7', '#ffffff'];
    for (let i = ringCols.length; i > 0; i--) { x.fillStyle = ringCols[(i + 1) % ringCols.length]; x.beginPath(); x.arc(m, m, m * i / ringCols.length * 0.98, 0, 7); x.fill(); }
    const petal = (n, r0, r1, wd, col, rot = 0) => { x.fillStyle = col; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + rot; x.save(); x.translate(m, m); x.rotate(a); x.beginPath(); x.moveTo(r0, 0); x.quadraticCurveTo((r0 + r1) / 2, wd, r1, 0); x.quadraticCurveTo((r0 + r1) / 2, -wd, r0, 0); x.fill(); x.restore(); } };
    petal(16, m * 0.62, m * 0.95, m * 0.11, '#ffd21a'); petal(16, m * 0.66, m * 0.9, m * 0.05, '#e2236f');
    petal(12, m * 0.34, m * 0.64, m * 0.12, '#1e6fd9', 0.26); petal(12, m * 0.38, m * 0.6, m * 0.05, '#ffffff', 0.26);
    petal(8, m * 0.1, m * 0.36, m * 0.1, '#ff8c1a'); petal(8, m * 0.14, m * 0.32, m * 0.04, '#ffd21a');
    x.fillStyle = '#e2236f'; x.beginPath(); x.arc(m, m, m * 0.1, 0, 7); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(m, m, m * 0.04, 0, 7); x.fill();
    x.fillStyle = '#ffffff'; for (let k = 0; k < 48; k++) { const a = k / 48 * 6.283; x.beginPath(); x.arc(m + Math.cos(a) * m * 0.97, m + Math.sin(a) * m * 0.97, 3.5, 0, 7); x.fill(); }
  },
  // white kolam: a dot grid with loops, on red oxide
  p_kolam(c, x, S) {
    x.fillStyle = '#8e3a2b'; x.fillRect(0, 0, S, S);
    x.strokeStyle = '#f7f3ea'; x.fillStyle = '#f7f3ea'; x.lineWidth = S / 110; x.lineCap = 'round';
    const n = 6, g = S / (n + 1);
    for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) { x.beginPath(); x.arc(i * g, j * g, S / 120, 0, 7); x.fill(); }
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { if ((i + j) % 2) continue; x.beginPath(); x.ellipse((i + 0.5) * g, (j + 0.5) * g, g * 0.48, g * 0.48, Math.PI / 4, 0, 7); x.stroke(); }
    x.beginPath(); x.rect(g * 0.25, g * 0.25, S - g * 0.5, S - g * 0.5); x.stroke();
    for (let k = 0; k < 4; k++) { x.save(); x.translate(S / 2, S / 2); x.rotate(k * Math.PI / 2); x.beginPath(); x.arc(0, -S / 2 + g * 0.25, g * 0.4, 0, Math.PI); x.stroke(); x.restore(); }
  },
  // Onam flower carpet
  p_pookalam(c, x, S) {
    const m = S / 2; x.fillStyle = '#3f7a35'; x.fillRect(0, 0, S, S);
    const rings = ['#3f7a35', '#f2911b', '#ffd21a', '#c22a35', '#ffffff', '#9b59d0', '#f2911b', '#ffd21a', '#c22a35'];
    rings.forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(m, m, m * (1 - i / rings.length) * 0.99, 0, 7); x.fill(); });
    for (let k = 0; k < 10; k++) { x.save(); x.translate(m, m); x.rotate(k * 0.628); x.fillStyle = k % 2 ? '#ffffff' : '#e2457a'; x.beginPath(); x.moveTo(m * 0.18, 0); x.lineTo(m * 0.7, -m * 0.08); x.lineTo(m * 0.7, m * 0.08); x.fill(); x.restore(); }
    for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, r = rnd() * m * 0.98; x.fillStyle = 'rgba(255,255,255,' + rnd() * 0.18 + ')'; x.fillRect(m + Math.cos(a) * r, m + Math.sin(a) * r, 2, 2); }
    x.fillStyle = '#ffd21a'; x.beginPath(); x.arc(m, m, m * 0.12, 0, 7); x.fill();
  },
  // fine plaster grain, near white, so a wall keeps its own colour
  p_plaster(c, x, S) {
    x.fillStyle = '#eeeeee'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { const v = 205 + Math.floor(rnd() * 50); x.fillStyle = `rgba(${v},${v},${v},.55)`; const r = 1 + rnd() * 3.5; x.beginPath(); x.arc(rnd() * S, rnd() * S, r, 0, 7); x.fill(); }
    for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(150,150,150,.12)'; x.lineWidth = 6 + rnd() * 10; x.beginPath(); const y = rnd() * S; x.moveTo(0, y); x.bezierCurveTo(S * 0.3, y + rnd() * 30 - 15, S * 0.6, y + rnd() * 30 - 15, S, y); x.stroke(); }
  },
  // stone slabs (Kota, red oxide, granite): near white so the floor keeps its colour
  p_slab(c, x, S) {
    const n = 2, t = S / n; x.fillStyle = '#b8b8b8'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 222 + Math.floor(rnd() * 26); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * t + 2, j * t + 2, t - 4, t - 4); }
    for (let i = 0; i < 1600; i++) { const v = 190 + Math.floor(rnd() * 65); x.fillStyle = `rgba(${v},${v},${v},.35)`; x.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 1 + rnd() * 2); }
  },
  // ripples for water, as a normal map (bumps turned into slopes)
  p_ripple(c, x, S) {
    const hgt = new Float32Array(S * S);
    for (let k = 0; k < 6; k++) { const fx = (1 + Math.floor(rnd() * 4)) * 2 * Math.PI / S, fy = (1 + Math.floor(rnd() * 4)) * 2 * Math.PI / S, ph = rnd() * 6.28, a = 1 / (k + 1); for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) hgt[yy * S + xx] += a * Math.sin(xx * fx * (k + 1) + yy * fy + ph); }
    const img = x.createImageData(S, S), d = img.data;
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
      const i = yy * S + xx, dx = hgt[yy * S + (xx + 1) % S] - hgt[yy * S + (xx + S - 1) % S], dy = hgt[((yy + 1) % S) * S + xx] - hgt[((yy + S - 1) % S) * S + xx];
      const nx = -dx * 2, ny = -dy * 2, nz = 1, l = Math.hypot(nx, ny, nz);
      d[i * 4] = (nx / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (nz / l * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  },
  // a soft round glow, for lamps at night and fireworks
  glow(c, x, S) {
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.85)'); g.addColorStop(0.45, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
  },
  sun(c, x, S) {
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,250,1)'); g.addColorStop(0.09, 'rgba(255,252,235,1)'); g.addColorStop(0.14, 'rgba(255,236,190,.55)'); g.addColorStop(0.4, 'rgba(255,210,150,.14)'); g.addColorStop(1, 'rgba(255,200,140,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
  },
  moon(c, x, S) {
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(240,244,255,1)'); g.addColorStop(0.2, 'rgba(200,215,255,.3)'); g.addColorStop(1, 'rgba(180,200,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.fillStyle = 'rgba(170,180,200,.35)'; for (const [a, b, r] of [[0.46, 0.45, 0.035], [0.55, 0.53, 0.025], [0.5, 0.56, 0.018]]) { x.beginPath(); x.arc(a * S, b * S, r * S, 0, 7); x.fill(); }
  },
  // soft rounded shadow, darkest in the middle
  blob(c, x, S) {
    for (let i = 0; i < 18; i++) { const m = S * (0.02 + i * 0.012), r = S * 0.12; x.fillStyle = 'rgba(0,0,0,0.07)'; x.beginPath(); if (x.roundRect) x.roundRect(m, m, S - m * 2, S - m * 2, r); else x.rect(m, m, S - m * 2, S - m * 2); x.fill(); }
  },
  // contact shade along the foot of a wall: dark at the wall (top of the picture), clear 1 m out
  p_band(c, x, S) {
    const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.35, 'rgba(0,0,0,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
  },
  // roughness: mostly matt with smoother worn patches, so light catches surfaces unevenly like real materials
  p_rough(c, x, S) {
    x.fillStyle = 'rgb(225,225,225)'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 160; i++) { const v = 150 + Math.floor(rnd() * 90), r = 4 + rnd() * 18; const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${v},${v},${v},.55)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.save(); x.translate(rnd() * S, rnd() * S); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); x.restore(); }
    for (let i = 0; i < 900; i++) { const v = 170 + Math.floor(rnd() * 85); x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2); }
  },
  cloud(c, x, S, H) {
    for (let i = 0; i < 14; i++) {
      const px = S * (0.18 + rnd() * 0.64), py = H * (0.45 + rnd() * 0.2), r = H * (0.18 + rnd() * 0.22);
      const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
  },
};
const SIZE = { p_band: 64, p_rough: 128, p_ripple: 128, blob: 128, p_rangoli: 512, p_kolam: 512, p_pookalam: 512, glow: 64, sun: 128, moon: 128, cloud: 256 };

export function proc(name) {
  if (cache.has(name)) return cache.get(name);
  const S = SIZE[name] || 256, H = name === 'cloud' ? 128 : S, m = DRAW[name] ? make(S, H) : null;
  if (m) { seed = name.length * 977 + 13; DRAW[name](m[0], m[1], S, H); }
  const c = m ? m[0] : null; cache.set(name, c); return c;
}
// a small picture for the colour chips
const sw = new Map();
export function swatch(name) {
  if (sw.has(name)) return sw.get(name);
  const big = proc(name), m = big ? make(64) : null; let url = null;
  if (m) { try { m[1].drawImage(big, 0, 0, 64, 64); url = m[0].toDataURL('image/png'); } catch { url = null; } }
  sw.set(name, url); return url;
}
