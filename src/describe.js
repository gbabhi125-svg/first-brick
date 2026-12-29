// Type what you want, get a house. No AI service: it reads the words and numbers it knows
// (rooms, how many, floors, style, colours, floors, furniture, land, festival) and lays out
// rooms row by row from the road. Everything it builds is ordinary pieces you can then edit.
import * as S from './state.js';
import { SIZES, WALLS, ITEMS, MATS, FESTS } from './catalog.js';

const NUM = { one: 1, single: 1, a: 1, an: 1, two: 2, double: 2, three: 3, triple: 3, four: 4, five: 5, six: 6 };
const nums = t => t.replace(/\b(one|two|three|four|five|six|single|double|triple)\b/g, m => NUM[m]);
const has = (t, re) => re.test(t);
const countOf = (t, re) => { const m = t.match(re); return m ? Math.min(8, +m[1]) : 0; };

const SITE_WORDS = [
  ['himalaya', /himalay|snow|manali|shimla|kashmir|ladakh|sikkim|darjeeling|mountain|pine|deodar|leh\b|uttarakhand|kedarnath|cold place/],
  ['beach', /beach|sea\b|seaside|sea side|coast|ocean|goa|shore/],
  ['estate', /coffee|estate|coorg|chikmagalur|plantation|tea garden|munnar/],
  ['lake', /lake/],
  ['river', /river|stream/],
  ['hill', /hill|slope|valley|ooty|kodaikanal/],
  ['village', /village|farm|paddy|rural|countryside|field/],
  ['city', /city|street|town|urban|bangalore|bengaluru|mumbai|delhi|chennai|hyderabad|pune|apartment/],
];
const WALL_WORDS = [
  ['brick_red', /exposed brick|red brick|brick wall|bricks?\b/], ['stone_clad', /stone wall|stone house|stone\b/], ['laterite', /laterite/],
  ['wall_concrete', /concrete|cement/], ['plaster_white', /white/], ['plaster_cream', /cream|beige|ivory/], ['plaster_yellow', /yellow/],
  ['plaster_pink', /pink/], ['plaster_blue', /blue/], ['plaster_teal', /teal|turquoise/], ['plaster_mint', /mint|green/],
  ['plaster_lav', /lavender|purple|violet/], ['plaster_grey', /grey|gray/], ['plaster_saffron', /saffron|orange/], ['plaster_terra', /terracotta|terra cotta|brown/],
  ['plaster_indigo', /indigo/],
];
const FLOOR_WORDS = [['marble', /marble/], ['granite', /granite/], ['oak', /wood(en)? floor|wooden|parquet|hardwood/], ['kota', /kota/], ['redoxide', /red oxide|redoxide/],
  ['athangudi', /athangudi|chettinad/], ['mosaic', /mosaic/], ['terra_tile', /terracotta floor|clay tile/], ['chess', /checker|chess|black and white/]];
const FEST_WORDS = [['diwali', /diwali|deepavali|deepawali/], ['christmas', /christmas|xmas/], ['onam', /onam/], ['sankranti', /sankranti|pongal|makar/], ['eid', /\beid\b|ramzan|ramadan/]];
// furniture or garden pieces asked for by name: [item, words, room it goes in]
const EXTRA_WORDS = [
  ['piano', /piano/, 'living'], ['aquarium', /aquarium|fish tank/, 'living'], ['chandelier', /chandelier/, 'living'], ['swingchair', /swing chair|hanging chair/, 'living'],
  ['oonjal', /oonjal|indoor swing|wooden swing/, 'living'], ['sofaL', /l[ -]?shaped? sofa|corner sofa|sectional/, 'living'], ['tv', /\btv\b|television/, 'living'],
  ['shelf', /book ?shelf|books|library/, 'study'], ['bunk', /bunk/, 'kids'], ['tub', /bath ?tub|\btub\b|jacuzzi/, 'mbath'], ['washer', /washing machine|washer|laundry/, 'utility'],
  ['almirah', /almirah|cupboard/, 'bedroom'], ['dining6', /six seater|6 seater|big dining|large dining/, 'dining'],
  ['jhoola', /swing|jhoola|jhula/, 'garden'], ['car', /\bcars?\b|parking|garage/, 'garden'], ['bike', /\bbikes?\b|motorbike|motorcycle|bullet/, 'garden'],
  ['scooter', /scooters?|activa/, 'garden'], ['bicycle', /bicycle|cycle\b/, 'garden'], ['well', /\bwell\b/, 'garden'], ['fountain', /fountain/, 'garden'],
  ['mango', /mangoe?s?\b|mango tree/, 'garden'], ['palm', /coconut|palm/, 'garden'], ['neem', /neem/, 'garden'], ['dog', /\bdogs?\b|puppy/, 'garden'], ['cow', /\bcows?\b/, 'garden'],
  ['tractor', /tractor/, 'garden'], ['hammock', /hammock/, 'garden'], ['slide', /slide|play ?ground/, 'garden'], ['bonfire', /bonfire|campfire|fire pit/, 'garden'],
  ['bench', /bench/, 'garden'], ['bougain', /bougainvillea/, 'garden'], ['solar', /solar/, 'roof'], ['tank', /water tank|sintex/, 'roof'], ['tulsi', /tulsi/, 'garden'],
];

// reads the words; returns what it understood
export function understand(text) {
  const t = ' ' + nums(String(text || '').toLowerCase()).replace(/[^a-z0-9+×x*\s'-]/g, ' ') + ' ', u = {};
  const bhk = t.match(/(\d)\s*-?\s*b\s*h\s*k/); u.bed = bhk ? +bhk[1] : countOf(t, /(\d+)\s*(?:big |large |small |master )?(?:bed ?rooms?|beds\b|br\b)/);
  if (!u.bed && has(t, /bed ?room/)) u.bed = 1;
  u.bath = countOf(t, /(\d+)\s*(?:attached |common )?(?:bath ?rooms?|baths\b|toilets?|washrooms?|restrooms?)/);
  u.floors = countOf(t, /(\d)\s*(?:floors?|storeys?|stories|storied|level)/) || (has(t, /g\s*\+\s*2|triplex/) ? 3 : has(t, /g\s*\+\s*1|duplex|first floor|upstairs/) ? 2 : has(t, /ground floor only|no stairs/) ? 1 : 0);
  u.floors = Math.min(3, u.floors);
  for (const [k, re] of SITE_WORDS) if (has(t, re)) { u.site = k; break; }
  const sz = t.match(/(\d{2})\s*(?:ft|feet)?\s*[x×*]\s*(\d{2})/);
  if (sz) { const area = +sz[1] * +sz[2]; u.size = area <= 1300 ? 0 : area <= 2500 ? 1 : area <= 4200 ? 2 : 3; }
  else if (has(t, /villa|mansion|farm ?house|palace|huge|bungalow|luxury/)) u.size = 3; else if (has(t, /\bbig\b|large|spacious/)) u.size = 2; else if (has(t, /small|compact|tiny|simple/)) u.size = 0;
  u.style = has(t, /kerala|nalukettu|tharavad|traditional|heritage/) ? 'kerala' : has(t, /modern|contemporary|minimal|glass house|luxury/) ? 'modern' : has(t, /chettinad|tamil/) ? 'chettinad' : has(t, /mud|eco|hut|cottage|thatch/) ? 'cottage' : has(t, /colonial|british/) ? 'colonial' : '';
  u.roof = has(t, /flat roof|terrace|roof ?top/) ? 'flat' : has(t, /thatch/) ? 'thatch' : has(t, /hip/) ? 'hip' : has(t, /slate/) ? 'slate' : has(t, /sloping|pitched|tiled roof|gable|mangalore/) ? 'gable' : '';
  for (const [k, re] of WALL_WORDS) if (has(t, re) && !has(t, new RegExp(re.source + '\\s+(?:floor|sofa|bed|door|car|tiles?)'))) { u.wall = k; break; }
  for (const [k, re] of FLOOR_WORDS) if (has(t, re)) { u.floor = k; break; }
  for (const [k, re] of FEST_WORDS) if (has(t, re)) { u.fest = k; break; }
  u.pooja = has(t, /pooja|puja|prayer|mandir|temple|god room|deva/); u.study = has(t, /study|office|work ?room|library/); u.kids = has(t, /kid|child|children|son|daughter/);
  u.guest = has(t, /guest/); u.theatre = has(t, /theat(er|re)|cinema|home theater|media room/); u.utility = has(t, /utility|store ?room|laundry|washing/);
  u.dining = has(t, /dining/) || u.bed >= 2; u.verandah = has(t, /verand|sit ?out|porch|front deck/); u.balcony = has(t, /balcon/); u.garden = has(t, /garden|lawn|trees|plants/);
  u.pool = has(t, /swimming|pool/); u.compound = has(t, /compound|boundary|gate|fence/); u.courtyard = has(t, /courtyard|nadumuttam|nalukettu/);
  u.extras = EXTRA_WORDS.filter(([, re]) => has(t, re)).map(([k, , room]) => [k, room]);
  const nm = String(text || '').match(/(?:called|named|name it|name is)\s+["']?([A-Za-z][\w '-]{1,30}?)["']?\s*(?:[.,!]|$)/i); if (nm) u.name = nm[1].trim();
  return u;
}

const ROOM = {
  living: { n: 'Living room', min: 4, wt: 5, dep: 5 }, lounge: { n: 'Family lounge', min: 3, wt: 3, dep: 5 }, theatre: { n: 'Home theatre', min: 4, wt: 4, dep: 5 },
  dining: { n: 'Dining room', min: 3, wt: 3.5, dep: 4 }, kitchen: { n: 'Kitchen', min: 3, wt: 3, dep: 4 }, pooja: { n: 'Pooja room', min: 2, wt: 1.6, dep: 4 },
  study: { n: 'Study', min: 3, wt: 3, dep: 4 }, utility: { n: 'Utility', min: 2, wt: 2, dep: 4 }, bath: { n: 'Bathroom', min: 2, wt: 2, dep: 4 },
  master: { n: 'Master bedroom', min: 4, wt: 5, dep: 4 }, bedroom: { n: 'Bedroom', min: 4, wt: 4, dep: 4 }, kids: { n: "Kids' room", min: 4, wt: 4, dep: 4 }, guest: { n: 'Guest room', min: 4, wt: 4, dep: 4 },
};
const BEDS = new Set(['master', 'bedroom', 'kids', 'guest']);

// rows of rooms, each row as wide as the house
function packRows(list, W) {
  const rows = []; let cur = [];
  const width = r => r.reduce((s, k) => s + ROOM[k].min, 0);
  for (const k of list) { if (cur.length && width([...cur, k]) > W) { rows.push(cur); cur = []; } cur.push(k); }
  if (cur.length) rows.push(cur);
  return rows;
}
function widths(row, W) {
  const tw = row.reduce((s, k) => s + ROOM[k].wt, 0); let out = row.map(k => Math.max(ROOM[k].min, Math.round(ROOM[k].wt / tw * W)));
  let diff = W - out.reduce((s, v) => s + v, 0);
  for (let i = 0; diff !== 0 && i < 200; i++) { const j = i % out.length; if (diff > 0) { out[j]++; diff--; } else if (out[j] > ROOM[row[j]].min) { out[j]--; diff++; } }
  return out;
}

// plans which rooms go on which floor, then checks the plot is deep enough
function plan(u, size, floors) {
  const sz = SIZES[size], W = sz.w - 2, front = (u.verandah || u.style === 'kerala' || u.extras.some(e => e[0] === 'car') ? 5 : 3), back = u.pool ? 5 : 1, Dz = sz.d - front - back;
  const beds = []; const nb = Math.max(1, u.bed || 2);
  for (let i = 0; i < nb; i++) beds.push(i === 0 ? 'master' : u.kids && i === 1 ? 'kids' : u.guest && i === nb - 1 ? 'guest' : 'bedroom');
  const ground0 = ['living', ...(u.pooja ? ['pooja'] : []), ...(u.study ? ['study'] : []), ...(u.theatre ? ['theatre'] : [])];
  const service = [...(u.dining ? ['dining'] : []), 'kitchen', ...(u.utility ? ['utility'] : []), 'bath'];
  const plans = [];
  if (floors === 1) plans.push([[...ground0], service, beds]);
  else { // bedrooms upstairs, one on the ground if there are many
    const down = beds.length > 3 && floors === 2 ? beds.slice(-1) : [], up = beds.slice(0, beds.length - down.length);
    const perUp = Math.ceil(up.length / (floors - 1)), ups = []; for (let f = 1; f < floors; f++) ups.push(['lounge', ...up.slice((f - 1) * perUp, f * perUp)]);
    plans.push([[...ground0], service, down], ...ups.map(x => [x]));
  }
  const out = [];
  for (const groups of plans) { const rows = []; for (const g of groups) if (g.length) rows.push(...packRows(g, W)); out.push(rows); }
  const depth = rows => rows.reduce((s, r) => s + Math.max(...r.map(k => ROOM[k].dep)), 0);
  const need = Math.max(...out.map(depth));
  if (out.some(rows => rows.some(r => r.reduce((s, k) => s + ROOM[k].min, 0) > W))) return null;
  if (need > Dz) return null;
  return { floors: out, W, Dz, front, back, need, sz };
}

export function build(text) {
  const u = understand(text);
  const site = u.site || 'flat';
  // the smallest plot and fewest floors that fit, keeping any plot size or floor count that was asked for
  let p = null, best = 1e9;
  for (const size of u.size != null ? [u.size, ...[0, 1, 2, 3].filter(s => s > u.size)] : [0, 1, 2, 3]) {
    for (const f of u.floors ? [u.floors, ...[1, 2, 3].filter(x => x > u.floors)] : [1, 2, 3]) {
      const q = plan(u, size, f); if (!q) continue;
      const score = (size - (u.size ?? 0)) * (u.size != null ? 5 : 2) + (u.floors ? Math.abs(f - u.floors) * 5 : (f - 1) * 2) + f * 0.1;
      if (score < best) { best = score; p = q; p.size = size; }
    }
  }
  if (!p) p = { ...plan({ ...u, bed: 2, pooja: false, study: false, theatre: false, utility: false }, 3, 2), size: 3 };
  const h = S.newHouse(site, p.size, u.name || 'My dream home');
  const style = u.style, wallM = u.wall || (style === 'kerala' ? 'plaster_white' : style === 'modern' ? 'plaster_white' : style === 'cottage' ? 'laterite' : style === 'chettinad' ? 'plaster_yellow' : site === 'himalaya' ? 'stone_clad' : 'plaster_cream');
  const floorM = u.floor || (style === 'kerala' ? 'redoxide' : style === 'chettinad' ? 'athangudi' : style === 'modern' ? 'marble' : style === 'cottage' ? 'terra_tile' : site === 'himalaya' ? 'oak' : 'kota');
  const roofK = u.roof === 'flat' ? 'flat' : u.roof === 'hip' || style === 'colonial' ? 'hip' : u.roof ? 'gable' : style === 'modern' ? 'flat' : (style === 'kerala' ? 'hip' : 'gable');
  const roofM = u.roof === 'thatch' || style === 'cottage' ? 'thatch' : u.roof === 'slate' || site === 'himalaya' ? 'roof_slate' : roofK === 'flat' ? 'roof_concrete' : style === 'kerala' || style === 'chettinad' ? 'roof_mangalore' : 'roof_clay';
  const x0 = 1, x1 = 1 + p.W, zf = h.d - p.front, zb = zf - Math.max(p.need, Math.min(p.Dz, p.need + 3));
  const winK = style === 'modern' ? 'wide' : style === 'kerala' || style === 'chettinad' ? 'grill' : 'win';
  const rooms = []; // {k, l, a, b, c, d}
  p.floors.forEach((rows, l) => {
    const deps = rows.map(r => Math.max(...r.map(k => ROOM[k].dep))); let extra = (zf - zb) - deps.reduce((s, v) => s + v, 0);
    for (let i = 0; extra > 0 && i < 50; i++) { deps[i % deps.length]++; extra--; }
    let z = zf;
    rows.forEach((row, ri) => {
      const ws = widths(row, p.W); let x = x0; const c = z - deps[ri];
      row.forEach((k, j) => { const a = x, b = x + ws[j]; S.addRoom(h, l, a, c, b - 1, z - 1, 'full', wallM, k === 'bath' ? 'chess' : floorM); rooms.push({ k, l, a, b, c, d: z, row: ri }); x = b; });
      z = c;
    });
  });
  const wallAt = (l, isH, at, mid) => h.walls.find(w => w.l === l && (w.z1 === w.z2) === isH && (isH ? w.z1 === at && w.x1 <= mid - 0.55 && w.x2 >= mid + 0.55 : w.x1 === at && w.z1 <= mid - 0.55 && w.z2 >= mid + 0.55) && !WALLS[w.k].frame && WALLS[w.k].h > 1.5);
  const open = (l, isH, at, mid, k = 'door') => { const w = wallAt(l, isH, at, mid); return w ? S.addOpening(h, w.id, k, mid - (isH ? w.x1 : w.z1)) : null; };
  // attached baths inside bedrooms, in the back right corner
  for (const r of rooms) if (BEDS.has(r.k) && r.b - r.a >= 4 && (r.k === 'master' || (u.bath || 99) > 1 || p.floors.length > 1)) {
    S.addRoom(h, r.l, r.b - 2, r.c, r.b - 1, r.c + 1, 'full', wallM, 'chess'); r.bath = { a: r.b - 2, b: r.b, c: r.c, d: r.c + 2 };
    open(r.l, true, r.c + 2, r.b - 1);
  }
  // doors: the front door into the living room, every other room to the room in front of it, or beside it
  const pref = ['dining', 'lounge', 'living', 'theatre', 'kitchen'];
  for (const r of rooms) {
    if (r.k === 'living' && r.l === 0) { const w = wallAt(0, true, r.d, (r.a + r.b) / 2); if (w) S.addOpening(h, w.id, style === 'modern' ? 'slide' : style === 'kerala' ? 'door2' : 'door', (r.a + r.b) / 2 - w.x1); continue; }
    if (r.row === 0) { const left = rooms.find(o => o.l === r.l && o.row === 0 && o.b === r.a); if (left) open(r.l, false, r.a, r.c + Math.min(1.2, (r.d - r.c) / 2)); continue; }
    const ahead = rooms.filter(o => o.l === r.l && o.c === r.d && Math.min(o.b, r.b) - Math.max(o.a, r.a) >= 1.3).sort((m, n) => (pref.indexOf(m.k) + 1 || 9) - (pref.indexOf(n.k) + 1 || 9))[0];
    if (ahead) { const lo = Math.max(ahead.a, r.a) + 0.6, hi = Math.min(ahead.b, r.b) - 0.6, mid = BEDS.has(r.k) ? lo : (lo + hi) / 2; if (!open(r.l, true, r.d, mid)) open(r.l, true, r.d, (lo + hi) / 2); }
    if (r.k === 'kitchen') { const d2 = rooms.find(o => o.l === r.l && o.k === 'dining' && (o.b === r.a || o.a === r.b) && o.c === r.c); if (d2) open(r.l, false, d2.b === r.a ? r.a : r.b, (r.c + r.d) / 2, 'arch'); }
  }
  // windows on every outside wall
  for (const r of rooms) {
    const wk = r.k === 'bath' ? 'vent' : r.k === 'living' && style === 'modern' ? 'bay' : winK;
    if (r.c === zb) open(r.l, true, r.c, r.bath ? (r.a + r.bath.a) / 2 : (r.a + r.b) / 2, wk);
    if (r.a === x0) open(r.l, false, r.a, (r.c + r.d) / 2, wk);
    if (r.b === x1) open(r.l, false, r.b, r.bath ? (r.bath.d + r.d) / 2 : (r.c + r.d) / 2, wk);
    if (r.d === zf && !(r.k === 'living' && r.l === 0)) open(r.l, true, r.d, (r.a + r.b) / 2, r.k === 'bath' ? 'vent' : wk === 'win' ? 'wide' : wk);
    if (r.d === zf && r.k === 'living' && r.l === 0 && r.b - r.a >= 6) { open(0, true, r.d, r.a + 1.3, winK); open(0, true, r.d, r.b - 1.3, winK); }
    if (r.bath && r.b === x1) open(r.l, false, r.b, r.c + 1, 'vent');
  }
  // stairs up from the living room, along its back wall, landing in the lounge
  const top = p.floors.length - 1;
  if (top > 0) for (let l = 0; l < top; l++) { const lv = rooms.find(r => r.l === l && (r.k === 'living' || r.k === 'lounge')); if (lv) S.addItem(h, 'stair', l, lv.a + 2.5, lv.c + 0.5, 2); }
  S.addRoof(h, top, x0, zb, x1 - 1, zf - 1, roofK, roofM);
  // a verandah or sit-out in front, a balcony above it
  const liv = rooms.find(r => r.k === 'living' && r.l === 0);
  if (p.front >= 5 && liv) S.addVerandah(h, 0, liv.a, zf, liv.b - 1, zf + 1, style === 'kerala' ? 'redoxide' : floorM === 'marble' ? 'granite' : 'kota', style === 'kerala' ? 'woodpost' : style === 'modern' ? 'pillar' : 'column', roofM === 'roof_concrete' ? 'roof_clay' : roofM);
  if (top > 0 && (u.balcony || true)) { const lg = rooms.find(r => r.l === 1 && r.row === 0 && BEDS.has(r.k)) || rooms.find(r => r.l === 1 && r.row === 0); if (lg && p.front >= 3) { S.addBalcony(h, 1, lg.a, zf, lg.b - 1, zf, 'kota', 'black'); open(1, true, zf, (lg.a + lg.b) / 2, style === 'modern' ? 'slide' : 'door'); } }
  // furniture, room by room
  const put = (k, l, x, z, r = 0) => { if (ITEMS[k]) S.addItem(h, k, l, x, z, r); };
  const extras = new Map(); for (const [k, room] of u.extras) { if (!extras.has(room)) extras.set(room, []); extras.get(room).push(k); }
  const take = room => extras.get(room) || [];
  for (const r of rooms) {
    const { l, a, b, c, d } = r, cx = (a + b) / 2, cz = (c + d) / 2;
    if (r.k === 'living' || r.k === 'lounge' || r.k === 'theatre') {
      const big = take('living').includes('sofaL') || r.k === 'theatre';
      put(big ? 'sofaL' : 'sofa', l, b - 1.0, cz + 0.4, 6); put('coffee', l, cx + 0.3, cz + 0.4, 2); put('rug', l, cx + 0.3, cz + 0.4, 2);
      put('tv', l, a + 0.35, cz + 0.6, 2); put('plant', l, b - 0.4, d - 0.4); put(r.k === 'living' && take('living').includes('chandelier') ? 'chandelier' : 'fan', l, cx, cz);
      if (r.k === 'living') { put('armchair', l, cx + 0.3, d - 0.8, 4); if (style === 'kerala') put('nilavilakku', l, a + 0.5, d - 0.5); }
      if (r.k === 'living') { const spots = [[a + 0.8, d - 0.8], [b - 0.8, c + 0.8], [cx, d - 1.7]]; take('living').filter(k => !['sofaL', 'chandelier', 'tv'].includes(k)).forEach((k, i) => { const sp = spots[i % spots.length]; put(k, l, sp[0], sp[1], 0); }); }
    } else if (r.k === 'dining') { put(take('dining').includes('dining6') || b - a >= 5 ? 'dining6' : 'dining4', l, cx, cz); put('fan', l, cx, cz); put('shelf', l, a + 0.3, cz, 2);
    } else if (r.k === 'kitchen') { let x = a + 0.5; for (const k of ['counter', 'stove', 'sink', 'counter']) { if (x > b - 0.5) break; put(k, l, x, c + 0.3, 0); x += 1; } put('hood', l, a + 1.5, c + 0.3); put('fridge', l, b - 0.4, d - 0.5, 6); put('purifier', l, a + 0.25, cz + 0.5, 2);
      take('utility').forEach(k => put(k, l, b - 0.4, cz - 0.4));
    } else if (r.k === 'pooja') { put('mandir', l, cx, c + 0.25); put('deepa', l, cx - 0.5, c + 0.4); put('rangoli', l, cx, cz + 0.4);
    } else if (r.k === 'study') { put('desk', l, cx, c + 0.35); put('chair', l, cx, c + 1.0, 4); put('shelf', l, a + 0.2, cz, 2); put('lamp', l, b - 0.4, c + 0.4);
    } else if (r.k === 'utility') { put('washer', l, a + 0.4, c + 0.4); put('shelf', l, b - 0.3, cz, 6);
    } else if (r.k === 'bath') { put('toilet', l, a + 0.4, c + 0.45); put('basin', l, b - 0.4, d - 0.35, 4); if (b - a >= 2) put('shower', l, b - 0.5, c + 0.5);
    } else if (BEDS.has(r.k)) {
      const room = r.bath ? r.bath.a : b, bx = (a + room) / 2;
      put(r.k === 'kids' && !take('kids').length ? 'bunk' : r.k === 'kids' ? 'bunk' : r.k === 'guest' ? 'bed1' : 'bed', l, bx, c + 1.1, 0);
      if (r.k !== 'kids') { put('bedside', l, bx - 1.15, c + 0.3); if (room - a > 3.5) put('bedside', l, bx + 1.15, c + 0.3); }
      put(r.k === 'master' ? 'wardrobe' : take('bedroom').includes('almirah') ? 'almirah' : 'wardrobe', l, b - 0.35, d - 1.1, 6); put('fan', l, bx, c + 1.6);
      if (r.k === 'kids' || r.k === 'master') { put('desk', l, a + 0.35, d - 1.0, 2); put('chair', l, a + 0.9, d - 1.0, 6); }
      if (r.k === 'master') put('dresser', l, a + 0.3, c + 2.6, 2);
      if (r.bath) { const B = r.bath; put('toilet', l, B.a + 0.4, B.c + 0.45); put('basin', l, B.b - 0.35, B.c + 0.35, 0); put(r.k === 'master' && take('mbath').includes('tub') ? 'tub' : 'shower', l, r.k === 'master' && take('mbath').includes('tub') ? B.a + 1 : B.b - 0.5, r.k === 'master' && take('mbath').includes('tub') ? B.c + 1.5 : B.c + 1.4); }
    }
  }
  // the garden: a path to the door, plants, and anything asked for
  if (liv) {
    const dx = (liv.a + liv.b) / 2; S.paintRect(h, 0, Math.floor(dx) - 1, zf + (p.front >= 5 ? 2 : 0), Math.floor(dx), h.d - 1, 'path');
    put('flowers', 0, 1.2, h.d - 0.5); put('flowers', 0, h.w - 1.2, h.d - 0.5);
    if (u.pooja || style === 'kerala') put('tulsi', 0, dx + 2.2, h.d - 1.6);
  }
  const yard = [[h.w - 2.5, h.d - 2], [2.5, h.d - 2], [h.w - 0.8, (zf + zb) / 2], [0.6, zb - 0.5], [h.w - 2, Math.max(1, zb - 2)], [3, Math.max(1, zb - 2.5)]];
  let yi = 0;
  for (const k of take('garden')) {
    if (k === 'car') { S.paintRect(h, 0, h.w - 6, h.d - 3, h.w - 1, h.d - 1, 'path'); put('car', 0, h.w - 3.5, h.d - 1.6, 2); continue; }
    const at = yard[yi++ % yard.length]; put(k, 0, at[0], at[1], k === 'bike' || k === 'scooter' || k === 'bicycle' ? 2 : 0);
  }
  for (const k of take('roof')) put(k, top, (x0 + x1) / 2 + (k === 'tank' ? -2 : 2), (zb + zf) / 2);
  if (!take('garden').length && (u.garden || site !== 'city')) { put(site === 'beach' || site === 'village' ? 'palm' : site === 'himalaya' ? 'bush' : 'mango', 0, h.w - 2.5, h.d - 2.2); put('bench', 0, 2.8, h.d - 1.5); }
  if (u.pool) { S.paintRect(h, 0, 2, 1, Math.min(h.w - 3, 8), Math.min(3, zb - 2), 'pool'); }
  if (u.compound) {
    const gx = liv ? (liv.a + liv.b) / 2 : h.w / 2;
    S.addWall(h, 0, 'compound', 'plaster_white', 0, 0, h.w, 0); S.addWall(h, 0, 'compound', 'plaster_white', 0, 0, 0, h.d); S.addWall(h, 0, 'compound', 'plaster_white', h.w, 0, h.w, h.d);
    S.addWall(h, 0, 'compound', 'plaster_white', 0, h.d, Math.floor(gx - 1.5), h.d); S.addWall(h, 0, 'compound', 'plaster_white', Math.ceil(gx + 1.5), h.d, h.w, h.d);
    put('gate', 0, gx, h.d, 0);
  }
  if (u.fest && FESTS[u.fest]) {
    h.fest = { ...S.newFest(), on: true, f: u.fest };
    const dx = liv ? (liv.a + liv.b) / 2 : h.w / 2, fi = { diwali: ['rangoli2', 'diyarow'], christmas: ['xmastree', 'gifts'], onam: ['pookalam', 'bananaplant'], sankranti: ['kolam', 'pongalpot'], eid: ['crescent', 'fanous'] }[u.fest];
    put(fi[0], 0, dx, h.d - 1.2); put(fi[1], 0, dx + 1.6, h.d - 0.8);
  }
  h.time = 16.75;
  return { h, u, said: summary(u, p, rooms, site, style, wallM, floorM, roofK) };
}

function summary(u, p, rooms, site, style, wallM, floorM, roofK) {
  const count = k => rooms.filter(r => r.k === k).length, beds = rooms.filter(r => BEDS.has(r.k)).length, attached = rooms.filter(r => r.bath).length;
  const parts = [`${beds} bedroom${beds === 1 ? '' : 's'}${attached ? ` (${attached} with ${attached === 1 ? 'its own bathroom' : 'their own bathrooms'})` : ''}`, 'living room', 'kitchen'];
  for (const k of ['dining', 'pooja', 'study', 'theatre', 'utility', 'lounge', 'bath']) if (count(k)) parts.push(ROOM[k].n.toLowerCase() + (k === 'bath' ? ' for guests' : ''));
  const floorsN = p.floors.length;
  const lines = [`${SIZES[p.size].n} plot on ${({ flat: 'flat land', hill: 'a hillside', river: 'a riverside', beach: 'the beach', village: 'a village', city: 'a city street', estate: 'a coffee estate', lake: 'a lakeside', himalaya: 'a Himalayan meadow' })[site]}, ${floorsN === 1 ? 'one floor' : floorsN + ' floors'}`,
    parts.join(', '),
    `${MATS[wallM].n} walls, ${MATS[floorM].n} floors, ${roofK === 'flat' ? 'a flat terrace roof' : roofK === 'hip' ? 'a hipped roof' : 'a sloping roof'}${style ? ', ' + style + ' style' : ''}`];
  const ex = u.extras.map(e => ITEMS[e[0]] && ITEMS[e[0]].n).filter(Boolean); if (ex.length) lines.push('Also: ' + ex.join(', '));
  if (u.fest) lines.push(FESTS[u.fest].n + ' lights and decorations');
  return lines;
}

export const EXAMPLES = [
  '3BHK Kerala style house with a pooja room, verandah and a car, on the beach',
  'Modern 2 floor villa in the Himalayas with a balcony, study and a piano',
  '2 bedroom cottage in a village with a swing, a cow and a well, decorated for Diwali',
];
