// Small sounds made on the fly with Web Audio: no sound files to download.
let ctx = null, master = null, on = true, noiseBuf = null;

export function setSound(v) { on = v; if (master) master.gain.value = v ? 0.5 : 0; }
export const soundOn = () => on;

// browsers only allow sound after a tap, so this starts on the first one
export function wake() {
  if (ctx || typeof window === 'undefined') return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}
const ok = () => ctx && on && ctx.state !== 'closed' && (ctx.state === 'running' || (ctx.resume(), true));

function tone(f, dur, { type = 'sine', vol = 0.25, f2, delay = 0 } = {}) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.3, freq = 1200, q = 0.7, type = 'lowpass', delay = 0, attack = 0.005 } = {}) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

// steady rain: filtered noise that fades in and out
let rainNode = null;
export function rain(on) {
  if (!ctx) return;
  if (on && !rainNode && on) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.4; g.gain.value = 0.0001;
    s.connect(f); f.connect(g); g.connect(master); s.start(); g.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 1.5); rainNode = { s, g };
  } else if (!on && rainNode) { const r = rainNode; rainNode = null; r.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1); r.s.stop(ctx.currentTime + 1.1); }
}

export const sfx = {
  thunder() { if (!ok()) return; const d = 0.4 + Math.random() * 1.2; noise(2.6, { vol: 0.45, freq: 120, delay: d, attack: 0.15 }); noise(1.2, { vol: 0.2, freq: 400, delay: d + 0.05, attack: 0.05 }); },
  tap() { if (ok()) tone(660, 0.07, { type: 'triangle', vol: 0.08 }); },
  place() { if (ok()) { tone(520, 0.09, { type: 'triangle', vol: 0.14, f2: 780 }); } },
  wall() { if (ok()) { noise(0.12, { vol: 0.25, freq: 500 }); tone(150, 0.12, { type: 'sine', vol: 0.2, f2: 90 }); } },
  remove() { if (ok()) tone(500, 0.14, { type: 'triangle', vol: 0.1, f2: 220 }); },
  undo() { if (ok()) tone(440, 0.08, { type: 'sine', vol: 0.1, f2: 330 }); },
  chime() { if (ok()) [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.5, { type: 'sine', vol: 0.12, delay: i * 0.09 })); },
  bell() { if (ok()) { tone(1318, 1.4, { type: 'sine', vol: 0.12 }); tone(1975, 0.9, { type: 'sine', vol: 0.05 }); tone(659, 1.6, { type: 'sine', vol: 0.06 }); } },
  shutter() { if (ok()) { noise(0.05, { vol: 0.3, freq: 3000, type: 'bandpass', q: 1 }); noise(0.06, { vol: 0.25, freq: 1800, type: 'bandpass', q: 1, delay: 0.08 }); } },
  launch() { if (ok()) noise(0.7, { vol: 0.06, freq: 2600, type: 'bandpass', q: 3, attack: 0.3 }); },
  boom(kind) {
    if (!ok()) return;
    const far = 0.15 + Math.random() * 0.12;
    noise(1.4, { vol: 0.5, freq: 160, delay: far }); tone(70, 0.6, { vol: 0.35, f2: 38, delay: far });
    if (kind === 'willow' || kind === 'double') for (let i = 0; i < 14; i++) noise(0.04, { vol: 0.08, freq: 4000, type: 'highpass', delay: far + 0.5 + Math.random() * 0.9 });
  },
};
