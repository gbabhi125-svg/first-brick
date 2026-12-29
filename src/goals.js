// Small goals to give a new builder something to aim for. Progress is kept in the browser.
import { ITEMS, OPENINGS, MATS } from './catalog.js';
import { get, put } from './state.js';

const count = (h, f) => h.items.filter(i => f(i, ITEMS[i.k] || {})).length;
const has = (h, ...ks) => h.items.some(i => ks.includes(i.k));
export const GOALS = [
  ['brick', 'First brick', 'Build your first room or wall', h => h.walls.length > 0],
  ['door', 'Come on in', 'Put a door in a wall', h => h.opens.some(o => OPENINGS[o.k].s === 0)],
  ['light', 'Let the light in', 'Add three windows', h => h.opens.filter(o => OPENINGS[o.k].s > 0).length >= 3],
  ['roof', 'A roof overhead', 'Put a roof on your house', h => h.roofs.length > 0],
  ['up', 'Going up', 'Build stairs and a room on the first floor', h => has(h, 'stair', 'stairw') && h.walls.some(w => w.l >= 1)],
  ['kitchen', 'Kitchen ready', 'Place a stove, a sink and a fridge', h => has(h, 'stove') && has(h, 'sink') && has(h, 'fridge')],
  ['pooja', 'Pooja corner', 'Place a mandir or a lamp', h => has(h, 'mandir', 'deepa', 'nilavilakku')],
  ['green', 'Green fingers', 'Plant five trees, bushes or flowers', h => count(h, (i, d) => d.cat === 'garden' && ['palm', 'mango', 'neem', 'bush', 'hedge', 'flowers', 'bougain'].includes(i.k)) >= 5],
  ['floors', 'Tiles and stone', 'Use three different floors', h => new Set(h.floors.flatMap(f => Object.values(f)).filter(m => MATS[m] && MATS[m].g === 'floor')).size >= 3],
  ['festive', 'Festival of lights', 'Turn on festive decorations', h => h.fest && h.fest.on],
  ['party', 'Celebrate', 'Light up the sky with fireworks', (h, x) => x.party],
  ['photo', 'Say cheese', 'Take a photo of your home', (h, x) => x.photo],
  ['big', 'Dream home', 'Build 120 m² of floor', h => h.floors.reduce((n, f) => n + Object.values(f).filter(m => MATS[m] && MATS[m].g !== 'ground').length, 0) >= 120],
];

export function done() { try { return new Set(JSON.parse(get('fb2.goals') || '[]')); } catch { return new Set(); } }
// returns goals finished just now
export function check(h, extra = {}) {
  const d = done(), fresh = [];
  for (const [id, n, , test] of GOALS) if (!d.has(id)) { let ok = false; try { ok = test(h, extra); } catch { ok = false; } if (ok) { d.add(id); fresh.push(n); } }
  if (fresh.length) put('fb2.goals', JSON.stringify([...d]));
  return fresh;
}
