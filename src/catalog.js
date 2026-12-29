// Everything the player can choose: materials, wall kinds, doors and windows, roofs, sites and items.

export const LEVEL_H = 3.0;      // floor to floor
export const WALL_H = 2.85;      // floor to underside of the slab above
export const PLINTH = 0.3;       // ground floor sits on a plinth
export const LEVELS = 4;      // ground, first, second, and a top level for the terrace
export const baseY = l => PLINTH + l * LEVEL_H;

// c: colour used when textures are off (and as tint for flat colours). t: texture file in tex/. s: metres per texture repeat.
export const MATS = {
  // walls
  plaster_white: { n: 'White', c: '#f1eee6', g: 'wall' },
  plaster_cream: { n: 'Cream', c: '#ecdcb8', g: 'wall' },
  plaster_yellow: { n: 'Turmeric', c: '#eec865', g: 'wall' },
  plaster_terra: { n: 'Terracotta', c: '#c66e49', g: 'wall' },
  plaster_pink: { n: 'Rose', c: '#e3a7a4', g: 'wall' },
  plaster_blue: { n: 'Sky blue', c: '#93bdd6', g: 'wall' },
  plaster_teal: { n: 'Peacock', c: '#2f7f80', g: 'wall' },
  plaster_mint: { n: 'Mint', c: '#b2d8bd', g: 'wall' },
  plaster_lav: { n: 'Lavender', c: '#bdb2d8', g: 'wall' },
  plaster_grey: { n: 'Grey', c: '#a6a9a5', g: 'wall' },
  plaster_saffron: { n: 'Saffron', c: '#e8893a', g: 'wall' },
  plaster_indigo: { n: 'Indigo', c: '#46558f', g: 'wall' },
  plaster_lime: { n: 'Lime green', c: '#c2d36a', g: 'wall' },
  brick_red: { n: 'Red brick', c: '#a1593f', t: 'brick_red', s: 2.0, g: 'wall' },
  brick_buff: { n: 'Buff brick', c: '#c4a275', t: 'brick_buff', s: 2.0, g: 'wall' },
  brick_white: { n: 'White brick', c: '#e2ddd5', t: 'brick_white', s: 2.0, g: 'wall' },
  brick_char: { n: 'Dark brick', c: '#4a4543', t: 'brick_char', s: 2.0, g: 'wall' },
  laterite: { n: 'Laterite', c: '#a65a3a', t: 'laterite', s: 1.6, g: 'wall' },
  stone: { n: 'Stone', c: '#c9c3b8', t: 'render', s: 2.5, g: 'wall' },
  timber: { n: 'Timber', c: '#8a6440', t: 'timber', s: 1.6, g: 'wall' },
  stone_clad: { n: 'Stone cladding', c: '#9d9283', t: 'p_stone', s: 2, g: 'wall' },
  wall_concrete: { n: 'Bare concrete', c: '#a5a39d', t: 'concrete', s: 2, g: 'wall' },
  // floors
  concrete: { n: 'Concrete', c: '#9a9893', t: 'concrete', s: 2, g: 'floor' },
  marble: { n: 'Marble', c: '#ebe7e1', t: 'marble', s: 2, g: 'floor' },
  marble_green: { n: 'Green marble', c: '#3f6b57', t: 'marble_green', s: 1.5, g: 'floor' },
  onyx: { n: 'Onyx', c: '#d9cbb0', t: 'onyx', s: 1.5, g: 'floor' },
  kota: { n: 'Kota stone', c: '#6f8079', g: 'floor' },
  redoxide: { n: 'Red oxide', c: '#8e3a2b', g: 'floor' },
  granite: { n: 'Black granite', c: '#2c2c30', g: 'floor' },
  athangudi: { n: 'Athangudi tile', c: '#b08f69', t: 'athangudi', s: 1.2, g: 'floor' },
  oak: { n: 'Oak', c: '#b88d5d', t: 'oak', s: 1.6, g: 'floor' },
  walnut: { n: 'Walnut', c: '#5e3d27', t: 'walnut', s: 1.6, g: 'floor' },
  herring: { n: 'Parquet', c: '#9a7853', t: 'herring', s: 1.2, g: 'floor' },
  chess: { n: 'Chettinad checks', c: '#8f8b84', t: 'p_chess', s: 1.2, g: 'floor' },
  terra_tile: { n: 'Terracotta tiles', c: '#b4613d', t: 'p_terra', s: 1.2, g: 'floor' },
  mosaic: { n: 'Mosaic', c: '#c9b9a3', t: 'p_mosaic', s: 1.5, g: 'floor' },
  // garden ground
  lawn: { n: 'Lawn', c: '#5d8a3a', t: 'grass', s: 4, g: 'ground' },
  path: { n: 'Paving', c: '#9a958d', t: 'paving', s: 2, g: 'ground' },
  soil: { n: 'Soil', c: '#6e5236', t: 'soil', s: 3, g: 'ground' },
  gravel: { n: 'Gravel', c: '#b9b2a3', g: 'ground' },
  pool: { n: 'Pool water', c: '#3aa3d4', g: 'ground' },
  sand: { n: 'Sand', c: '#d8c08c', g: 'ground' },
  flowerbed: { n: 'Flower bed', c: '#6e5236', t: 'p_flowers', s: 1.5, g: 'ground' },
  // roofs
  roof_clay: { n: 'Clay tiles', c: '#a0482f', t: 'roof_clay', s: 1.6, g: 'roof' },
  roof_mangalore: { n: 'Mangalore tiles', c: '#b4542f', t: 'roof_mangalore', s: 1.6, g: 'roof' },
  roof_slate: { n: 'Slate', c: '#4d545c', t: 'roof_slate', s: 1.6, g: 'roof' },
  roof_green: { n: 'Green metal', c: '#3f6e4f', t: 'roof_green', s: 1.6, g: 'roof' },
  roof_concrete: { n: 'Concrete', c: '#a5a39d', t: 'concrete', s: 2, g: 'roof' },
  thatch: { n: 'Thatch', c: '#b39657', g: 'roof' },
  // fixed materials used by parts
  plinth: { n: 'Plinth', c: '#7d7870' },
  glass: { n: 'Glass', c: '#a9cfe0' },
  glow: { n: 'Lamp', c: '#ffe7b0' },
  steel: { n: 'Steel', c: '#b9bdc0' },
  black: { n: 'Black', c: '#222326' },
  white: { n: 'White', c: '#f4f3ef' },
  gold: { n: 'Brass', c: '#c99a3a' },
  leaf: { n: 'Leaves', c: '#3f7a35' },
  leaf2: { n: 'Leaves', c: '#5b9a3e' },
  bark: { n: 'Bark', c: '#6b4e36' },
  water: { n: 'Water', c: '#3f8fbf' },
  rug_cream: { n: 'Cream rug', c: '#d9ccb0', t: 'rug_cream', s: 2.4 },
  rug_green: { n: 'Green rug', c: '#4d6b4a', t: 'rug_green', s: 2.4 },
  rug_rust: { n: 'Rust rug', c: '#9a4a32', t: 'rug_rust', s: 2.4 },
  rangoli: { n: 'Rangoli', c: '#ccb391', t: 'rangoli', s: 1.2 },
  // festive and decor: ctr means the picture is centred on the item, not tiled
  rangoli2: { n: 'Rangoli', c: '#d9603b', t: 'p_rangoli', s: 1.4, ctr: 1 },
  kolam: { n: 'Kolam', c: '#8e3a2b', t: 'p_kolam', s: 1.4, ctr: 1 },
  pookalam: { n: 'Pookalam', c: '#f0a12c', t: 'p_pookalam', s: 1.8, ctr: 1 },
  clay: { n: 'Clay', c: '#a5562f' },
  flame: { n: 'Flame', c: '#ffcf5e' },
  marigold: { n: 'Marigold', c: '#f2911b' },
  marigold2: { n: 'Marigold', c: '#f7c531' },
  silk: { n: 'Silk', c: '#c22a35' },
  paper: { n: 'Paper', c: '#f2a93b' },
  pine: { n: 'Pine', c: '#24553a' },
  cane: { n: 'Sugarcane', c: '#6f4a6e' },
  banana: { n: 'Banana leaf', c: '#5fa03a' },
  hide: { n: 'Hide', c: '#e8e2d6' },
  hide2: { n: 'Hide', c: '#9a6a43' },
  // string light bulbs: always bright, glow at night
  bulb_red: { n: 'Red', c: '#ff5a4f', bulb: 1 },
  bulb_green: { n: 'Green', c: '#5bea78', bulb: 1 },
  bulb_blue: { n: 'Blue', c: '#5aa8ff', bulb: 1 },
  bulb_yellow: { n: 'Yellow', c: '#ffd84a', bulb: 1 },
  bulb_pink: { n: 'Pink', c: '#ff7fc8', bulb: 1 },
  bulb_warm: { n: 'Warm white', c: '#ffd9a0', bulb: 1 },
  bulb_gold: { n: 'Gold', c: '#ffb937', bulb: 1 },
  bulb_white: { n: 'Cool white', c: '#eef6ff', bulb: 1 },
};
// materials that glow at night, with the colour of their halo
export const GLOWS = { glow: '#ffcf86', flame: '#ffa63d', ...Object.fromEntries(Object.entries(MATS).filter(([, v]) => v.bulb).map(([k, v]) => [k, v.c])) };
export const matsOf = g => Object.keys(MATS).filter(k => MATS[k].g === g);

// frame and item colours
export const COLOURS = {
  teak: '#8a5a33', walnut: '#5e3d27', white: '#f4f3ef', black: '#26272a', green: '#2f6b4f',
  blue: '#2f5d8a', red: '#b33a2c', mustard: '#d1a13a', grey: '#8f9396', pink: '#d98a9a', cream: '#e9dcc0', navy: '#2c3b5c',
};

export const WALLS = {
  full: { n: 'Wall', h: WALL_H, t: 0.2 },
  half: { n: 'Low wall', h: 1.0, t: 0.15 },
  compound: { n: 'Compound wall', h: 1.6, t: 0.2 },
  jaali: { n: 'Jaali wall', h: WALL_H, t: 0.1, frame: true },
  glass: { n: 'Glass wall', h: WALL_H, t: 0.08, frame: true },
  rail: { n: 'Railing', h: 1.0, t: 0.06, frame: true },
  fence: { n: 'Fence', h: 1.2, t: 0.06, frame: true },
};

// w width, h height, s sill height. leaf: what fills it.
export const OPENINGS = {
  door: { n: 'Door', w: 1.0, h: 2.1, s: 0, leaf: 'door' },
  door2: { n: 'Double door', w: 1.6, h: 2.2, s: 0, leaf: 'door2' },
  arch: { n: 'Arch', w: 1.2, h: 2.3, s: 0, leaf: 'arch' },
  slide: { n: 'Glass door', w: 2.0, h: 2.2, s: 0, leaf: 'glass' },
  gap: { n: 'Opening', w: 1.2, h: 99, s: 0, leaf: 'none' },
  win: { n: 'Window', w: 1.2, h: 1.2, s: 0.9, leaf: 'win' },
  wide: { n: 'Wide window', w: 2.0, h: 1.3, s: 0.8, leaf: 'win' },
  tall: { n: 'Tall window', w: 0.9, h: 2.0, s: 0.3, leaf: 'win' },
  jaali: { n: 'Jaali window', w: 1.2, h: 1.6, s: 0.6, leaf: 'jaali' },
  grill: { n: 'Window with grill', w: 1.5, h: 1.3, s: 0.8, leaf: 'grill' },
  bay: { n: 'Long window', w: 3.0, h: 1.4, s: 0.75, leaf: 'win' },
  vent: { n: 'Ventilator', w: 0.6, h: 0.45, s: 2.15, leaf: 'win' },
};
export const isDoor = k => OPENINGS[k] && OPENINGS[k].s === 0;

export const ROOFS = {
  flat: { n: 'Flat terrace' },
  gable: { n: 'Pitched' },
  hip: { n: 'Hipped' },
  shed: { n: 'Sloping' },
  pergola: { n: 'Pergola' },
};

// Sites. size options are Indian plot sizes in feet, with the grid in metres.
export const SITES = {
  flat: { n: 'Flat plot', d: 'Open land with a road in front', g: '#6f9a45' },
  hill: { n: 'Hillside', d: 'A level terrace on a green slope', g: '#5b8a3c' },
  river: { n: 'Riverside', d: 'A river runs along one side', g: '#6a9a48' },
  beach: { n: 'Beach', d: 'Sand, palms and the sea in front', g: '#d8c08c' },
  village: { n: 'Village', d: 'Paddy fields and coconut trees', g: '#7aa24a' },
  city: { n: 'City street', d: 'Neighbours on both sides', g: '#8c8f86' },
  estate: { n: 'Coffee estate', d: 'Rolling hills, coffee bushes and tall shade trees', g: '#4f7d36' },
  lake: { n: 'Lakeside', d: 'A calm lake behind, hills beyond', g: '#6d9c4a' },
  himalaya: { n: 'Himalayas', d: 'A mountain meadow with pines, rocks and snowy peaks', g: '#e9eef4' },
};
export const SIZES = [
  { n: '30 × 40 ft', w: 9, d: 12 },
  { n: '40 × 60 ft', w: 12, d: 18 },
  { n: '50 × 80 ft', w: 15, d: 24 },
  { n: 'Farm house', w: 22, d: 30 },
];

// ---- items. Parts: [shape, x, y, z, sx, sy, sz, material]. y is the bottom of the part.
// shape: b box, c cylinder (sx = diameter), s sphere, k cone. 'P' is the item's chosen colour.
const B = (x, y, z, w, h, d, m) => ['b', x, y, z, w, h, d, m];
const C = (x, y, z, dia, h, m) => ['c', x, y, z, dia, h, dia, m];
const S = (x, y, z, dia, m, h = dia) => ['s', x, y, z, dia, h, dia, m];
const K = (x, y, z, dia, h, m) => ['k', x, y, z, dia, h, dia, m];
const KD = (x, y, z, dia, h, m) => ['k', x, y, z, dia, h, dia, m, [Math.PI, 0, 0]]; // cone pointing down
const R = (p, rx, ry, rz) => { const q = p.slice(0, 8); q[8] = [rx, ry, rz]; return q; }; // any part, turned
const ring = (n, r, y, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * Math.PI * 2) * r, y, Math.sin(i / n * Math.PI * 2) * r, i));
const pole = (h = 2.6, arm = 0.6) => [C(0, 0, 0, 0.28, 0.05, 'stone'), C(0, 0, 0, 0.05, h, 'bark'), B(arm / 2, h - 0.05, 0, arm, 0.04, 0.04, 'bark'), C(arm - 0.05, h - 0.45, 0, 0.01, 0.42, 'black')];
const legs = (w, d, h, m, t = 0.05) => [B(-w / 2 + t / 2, 0, -d / 2 + t / 2, t, h, t, m), B(w / 2 - t / 2, 0, -d / 2 + t / 2, t, h, t, m), B(-w / 2 + t / 2, 0, d / 2 - t / 2, t, h, t, m), B(w / 2 - t / 2, 0, d / 2 - t / 2, t, h, t, m)];
const chair = (x, z, r, m = 'teak') => {
  const p = [B(0, 0.42, 0, 0.44, 0.05, 0.44, m), ...legs(0.44, 0.44, 0.42, m, 0.04), B(0, 0.47, -0.2, 0.44, 0.5, 0.04, m)];
  return p.map(q => { const o = q.slice(); const c = Math.cos(r), s = Math.sin(r); const X = q[1], Z = q[3]; o[1] = x + X * c + Z * s; o[3] = z - X * s + Z * c; if (Math.abs(Math.sin(r)) > .5) { o[4] = q[6]; o[6] = q[4]; } return o; });
};
const books = () => { const out = [], cols = ['#9a3b2e', '#2f5d8a', '#d1a13a', '#2f6b4f', '#e9dcc0']; for (let s = 0; s < 4; s++) for (let i = 0; i < 6; i++) out.push(B(-0.33 + i * 0.13, 0.08 + s * 0.48, 0, 0.1, 0.3 + (i * 7 % 3) * 0.04, 0.24, cols[(i + s) % 5])); return out; };
const frond = (a, len, y) => { const out = []; for (let i = 1; i <= 4; i++) { const t = i / 4; out.push(S(Math.cos(a) * len * t, y + 0.2 - t * t * 0.9, Math.sin(a) * len * t, 0.55 - t * 0.12, 'leaf', 0.18)); } return out; };

export const CATS = [
  ['living', 'Living'], ['bed', 'Bedroom'], ['kitchen', 'Kitchen'], ['bath', 'Bath'],
  ['pooja', 'Pooja and decor'], ['build', 'Pillars and stairs'], ['garden', 'Garden'], ['fest', 'Festive'],
];

// festivals: string light colours, what goes over and beside each door, and the items to offer first
export const FESTS = {
  diwali: { greet: 'Happy Diwali!', n: 'Diwali', pal: ['bulb_red', 'bulb_yellow', 'bulb_green', 'bulb_blue', 'bulb_pink'], door: 'toran', side: 'diyas', sky: ['#ffcf4a', '#ff5a4f', '#5bea78', '#ff7fc8', '#ffffff'], items: ['diya', 'diyarow', 'kandil', 'rangoli2', 'kalash', 'marigoldarch'] },
  christmas: { greet: 'Merry Christmas!', n: 'Christmas', pal: ['bulb_red', 'bulb_green', 'bulb_warm', 'bulb_blue'], door: 'wreath', side: 'stars', sky: ['#ffffff', '#ff5a4f', '#5bea78', '#ffd84a'], items: ['xmastree', 'paperstar', 'gifts', 'snowman', 'bench'] },
  sankranti: { greet: 'Happy Sankranti!', n: 'Sankranti', pal: ['bulb_warm', 'bulb_yellow', 'bulb_red'], door: 'toran', side: 'cane', sky: ['#ffd84a', '#ff9a3c', '#ffffff'], items: ['pongalpot', 'sugarcane', 'kolam', 'cow', 'kalash'] },
  onam: { greet: 'Happy Onam!', n: 'Onam', pal: ['bulb_warm', 'bulb_gold'], door: 'flowers', side: 'lamps', sky: ['#ffd84a', '#ffb937', '#ffffff'], items: ['pookalam', 'nilavilakku', 'oonjal', 'bananaplant', 'urli'] },
  eid: { greet: 'Eid Mubarak!', n: 'Eid', pal: ['bulb_gold', 'bulb_white', 'bulb_green'], door: 'lantern', side: 'fanous', sky: ['#ffd84a', '#5bea78', '#ffffff'], items: ['fanous', 'crescent', 'diya', 'urli'] },
};
export const LIGHTSETS = {
  fest: { n: 'Festival colours' }, warm: { n: 'Warm white', pal: ['bulb_warm'] }, gold: { n: 'Gold', pal: ['bulb_gold'] },
  ice: { n: 'Blue and white', pal: ['bulb_white', 'bulb_blue'] }, rainbow: { n: 'Rainbow', pal: ['bulb_red', 'bulb_yellow', 'bulb_green', 'bulb_blue', 'bulb_pink'] },
};

export const ITEMS = {
  // living
  sofa: { n: 'Sofa', cat: 'living', w: 2.0, d: 0.9, P: 'navy', parts: [...legs(1.9, 0.8, 0.1, 'black', 0.05), B(0, 0.1, 0, 2.0, 0.32, 0.88, 'P'), B(0, 0.42, -0.32, 2.0, 0.42, 0.24, 'P'), B(-0.9, 0.42, 0.04, 0.2, 0.2, 0.8, 'P'), B(0.9, 0.42, 0.04, 0.2, 0.2, 0.8, 'P'), B(-0.4, 0.42, 0.06, 0.76, 0.1, 0.62, 'cream'), B(0.4, 0.42, 0.06, 0.76, 0.1, 0.62, 'cream')] },
  armchair: { n: 'Armchair', cat: 'living', w: 0.9, d: 0.9, P: 'mustard', parts: [...legs(0.8, 0.8, 0.1, 'black'), B(0, 0.1, 0, 0.9, 0.32, 0.88, 'P'), B(0, 0.42, -0.32, 0.9, 0.42, 0.24, 'P'), B(-0.37, 0.42, 0.04, 0.16, 0.2, 0.8, 'P'), B(0.37, 0.42, 0.04, 0.16, 0.2, 0.8, 'P')] },
  diwan: { n: 'Diwan', cat: 'living', w: 1.9, d: 0.85, P: 'red', parts: [...legs(1.85, 0.8, 0.3, 'teak', 0.08), B(0, 0.3, 0, 1.9, 0.06, 0.85, 'teak'), B(0, 0.36, 0, 1.86, 0.14, 0.8, 'P'), C(-0.8, 0.5, 0, 0.22, 0.2, 'mustard'), C(0.8, 0.5, 0, 0.22, 0.2, 'mustard')] },
  coffee: { n: 'Coffee table', cat: 'living', w: 1.1, d: 0.6, parts: [B(0, 0.38, 0, 1.1, 0.05, 0.6, 'walnut'), ...legs(1.0, 0.5, 0.38, 'walnut')] },
  tv: { n: 'TV unit', cat: 'living', w: 1.8, d: 0.45, parts: [B(0, 0, 0, 1.8, 0.45, 0.45, 'walnut'), B(0, 0.45, 0, 0.3, 0.08, 0.2, 'black'), B(0, 0.53, 0, 1.3, 0.75, 0.05, 'black')] },
  shelf: { n: 'Bookshelf', cat: 'living', w: 0.9, d: 0.35, parts: [B(-0.43, 0, 0, 0.04, 2.0, 0.35, 'teak'), B(0.43, 0, 0, 0.04, 2.0, 0.35, 'teak'), B(0, 0, -0.16, 0.9, 2.0, 0.03, 'teak'), ...[0, 0.48, 0.96, 1.44, 1.96].map(y => B(0, y, 0, 0.86, 0.04, 0.35, 'teak')), ...books()] },
  rug: { n: 'Rug, cream', cat: 'living', w: 2.4, d: 1.6, flat: 1, parts: [B(0, 0, 0, 2.4, 0.015, 1.6, 'rug_cream')] },
  rug2: { n: 'Rug, green', cat: 'living', w: 2.4, d: 1.6, flat: 1, parts: [B(0, 0, 0, 2.4, 0.015, 1.6, 'rug_green')] },
  rug3: { n: 'Rug, rust', cat: 'living', w: 2.4, d: 1.6, flat: 1, parts: [B(0, 0, 0, 2.4, 0.015, 1.6, 'rug_rust')] },
  lamp: { n: 'Floor lamp', cat: 'living', w: 0.4, d: 0.4, parts: [C(0, 0, 0, 0.3, 0.03, 'black'), C(0, 0.03, 0, 0.03, 1.4, 'black'), K(0, 1.35, 0, 0.42, 0.32, 'glow')] },
  oonjal: { n: 'Swing (oonjal)', cat: 'living', w: 1.6, d: 0.7, parts: [B(0, 0.42, 0, 1.6, 0.06, 0.65, 'teak'), ...[-0.75, 0.75].flatMap(x => [C(x, 0.48, -0.28, 0.025, 2.37, 'gold'), C(x, 0.48, 0.28, 0.025, 2.37, 'gold')])] },
  plant: { n: 'Pot plant', cat: 'living', w: 0.5, d: 0.5, parts: [C(0, 0, 0, 0.42, 0.42, 'plaster_terra'), S(0, 0.4, 0, 0.62, 'leaf2'), S(0.12, 0.7, 0.05, 0.4, 'leaf')] },
  // bedroom
  bed: { n: 'Double bed', cat: 'bed', w: 1.7, d: 2.1, P: 'blue', parts: [B(0, 0, 0, 1.7, 0.32, 2.1, 'walnut'), B(0, 0.32, 0.03, 1.6, 0.2, 2.0, 'white'), B(0, 0.52, 0.3, 1.62, 0.04, 1.4, 'P'), B(-0.4, 0.52, -0.78, 0.6, 0.12, 0.35, 'white'), B(0.4, 0.52, -0.78, 0.6, 0.12, 0.35, 'white'), B(0, 0, -1.02, 1.7, 1.05, 0.08, 'walnut')] },
  bed1: { n: 'Single bed', cat: 'bed', w: 1.0, d: 2.0, P: 'pink', parts: [B(0, 0, 0, 1.0, 0.3, 2.0, 'teak'), B(0, 0.3, 0.03, 0.92, 0.18, 1.9, 'white'), B(0, 0.48, 0.3, 0.94, 0.04, 1.3, 'P'), B(0, 0.48, -0.75, 0.6, 0.12, 0.32, 'white'), B(0, 0, -0.97, 1.0, 0.9, 0.06, 'teak')] },
  wardrobe: { n: 'Wardrobe', cat: 'bed', w: 1.6, d: 0.6, P: 'walnut', parts: [B(0, 0, 0, 1.6, 2.1, 0.6, 'P'), B(-0.02, 0.1, 0.301, 0.01, 1.9, 0.01, 'black'), C(-0.1, 1.0, 0.31, 0.03, 0.2, 'gold'), C(0.06, 1.0, 0.31, 0.03, 0.2, 'gold')] },
  dresser: { n: 'Dresser', cat: 'bed', w: 1.0, d: 0.45, parts: [B(0, 0, 0, 1.0, 0.8, 0.45, 'teak'), B(0, 0.8, -0.2, 0.7, 0.9, 0.04, 'teak'), B(0, 0.85, -0.17, 0.6, 0.8, 0.01, 'glass')] },
  bedside: { n: 'Bedside table', cat: 'bed', w: 0.45, d: 0.4, parts: [B(0, 0, 0, 0.45, 0.5, 0.4, 'teak'), C(0, 0.5, 0, 0.12, 0.25, 'gold'), K(0, 0.68, 0, 0.26, 0.2, 'glow')] },
  desk: { n: 'Study desk', cat: 'bed', w: 1.2, d: 0.6, parts: [B(0, 0.72, 0, 1.2, 0.04, 0.6, 'oak'), ...legs(1.15, 0.55, 0.72, 'black', 0.04), B(0.3, 0.76, -0.1, 0.45, 0.3, 0.02, 'black'), ...chair(0, 0.55, Math.PI)] },
  chair: { n: 'Chair', cat: 'bed', w: 0.45, d: 0.45, parts: chair(0, 0, 0) },
  // kitchen
  counter: { n: 'Counter', cat: 'kitchen', w: 1.0, d: 0.6, P: 'white', parts: [B(0, 0, 0, 1.0, 0.86, 0.6, 'P'), B(0, 0.86, 0, 1.0, 0.04, 0.62, 'granite'), B(0, 0.1, 0.301, 0.01, 0.7, 0.01, 'black')] },
  stove: { n: 'Stove counter', cat: 'kitchen', w: 1.0, d: 0.6, P: 'white', parts: [B(0, 0, 0, 1.0, 0.86, 0.6, 'P'), B(0, 0.86, 0, 1.0, 0.04, 0.62, 'granite'), B(0, 0.9, 0, 0.7, 0.03, 0.45, 'black'), C(-0.17, 0.93, 0, 0.18, 0.02, 'steel'), C(0.17, 0.93, 0, 0.18, 0.02, 'steel'), C(0.17, 0.95, 0, 0.26, 0.16, 'steel')] },
  sink: { n: 'Sink counter', cat: 'kitchen', w: 1.0, d: 0.6, P: 'white', parts: [B(0, 0, 0, 1.0, 0.86, 0.6, 'P'), B(0, 0.86, 0, 1.0, 0.04, 0.62, 'granite'), B(0, 0.88, 0.02, 0.55, 0.03, 0.4, 'steel'), C(0, 0.9, -0.22, 0.04, 0.3, 'steel')] },
  fridge: { n: 'Fridge', cat: 'kitchen', w: 0.7, d: 0.7, P: 'steel', parts: [B(0, 0, 0, 0.7, 1.8, 0.7, 'P'), B(0, 1.2, 0.351, 0.68, 0.01, 0.01, 'black'), B(-0.28, 0.6, 0.36, 0.03, 0.5, 0.03, 'black')] },
  dining4: { n: 'Dining for 4', cat: 'kitchen', w: 1.6, d: 1.6, parts: [B(0, 0.74, 0, 1.2, 0.05, 0.8, 'teak'), ...legs(1.1, 0.7, 0.74, 'teak', 0.06), ...chair(-0.3, -0.62, 0), ...chair(0.3, -0.62, 0), ...chair(-0.3, 0.62, Math.PI), ...chair(0.3, 0.62, Math.PI)] },
  dining6: { n: 'Dining for 6', cat: 'kitchen', w: 2.2, d: 1.6, parts: [B(0, 0.74, 0, 1.8, 0.05, 0.9, 'walnut'), ...legs(1.7, 0.8, 0.74, 'walnut', 0.06), ...[-0.6, 0, 0.6].flatMap(x => [...chair(x, -0.66, 0, 'walnut'), ...chair(x, 0.66, Math.PI, 'walnut')])] },
  // bath
  toilet: { n: 'Toilet', cat: 'bath', w: 0.45, d: 0.7, parts: [C(0, 0, 0.08, 0.38, 0.4, 'white'), B(0, 0, -0.25, 0.45, 0.8, 0.18, 'white'), B(0, 0.4, 0.08, 0.4, 0.03, 0.45, 'white')] },
  basin: { n: 'Wash basin', cat: 'bath', w: 0.55, d: 0.45, parts: [C(0, 0, 0, 0.18, 0.8, 'white'), B(0, 0.78, 0, 0.55, 0.12, 0.45, 'white'), B(0, 1.2, -0.2, 0.5, 0.7, 0.02, 'glass'), C(0, 0.9, -0.15, 0.03, 0.15, 'steel')] },
  shower: { n: 'Shower', cat: 'bath', w: 0.9, d: 0.9, parts: [B(0, 0, 0, 0.9, 0.05, 0.9, 'white'), B(0, 0.05, 0.44, 0.9, 2.0, 0.02, 'glass'), B(0.44, 0.05, 0, 0.02, 2.0, 0.9, 'glass'), C(-0.35, 0.05, -0.4, 0.03, 2.0, 'steel'), C(-0.25, 2.0, -0.3, 0.22, 0.03, 'steel')] },
  tub: { n: 'Bathtub', cat: 'bath', w: 1.7, d: 0.75, parts: [B(0, 0, 0, 1.7, 0.55, 0.75, 'white'), B(0, 0.5, 0, 1.5, 0.06, 0.55, 'water')] },
  // pooja and decor
  mandir: { n: 'Pooja mandir', cat: 'pooja', w: 0.8, d: 0.5, parts: [B(0, 0, 0, 0.8, 0.7, 0.5, 'teak'), B(-0.36, 0.7, 0, 0.08, 0.7, 0.08, 'teak'), B(0.36, 0.7, 0, 0.08, 0.7, 0.08, 'teak'), B(0, 0.7, -0.23, 0.8, 0.7, 0.04, 'teak'), B(0, 1.4, 0, 0.84, 0.06, 0.54, 'teak'), K(0, 1.46, 0, 0.6, 0.5, 'gold'), C(0, 0.7, 0, 0.1, 0.18, 'gold'), S(0, 0.86, 0, 0.06, 'glow')] },
  deepa: { n: 'Brass lamp', cat: 'pooja', w: 0.3, d: 0.3, parts: [C(0, 0, 0, 0.22, 0.04, 'gold'), C(0, 0.04, 0, 0.05, 0.6, 'gold'), C(0, 0.64, 0, 0.2, 0.05, 'gold'), S(0, 0.7, 0, 0.06, 'glow', 0.1)] },
  tulsi: { n: 'Tulsi katte', cat: 'pooja', w: 0.7, d: 0.7, parts: [B(0, 0, 0, 0.7, 0.75, 0.7, 'plaster_terra'), B(0, 0.75, 0, 0.78, 0.06, 0.78, 'plaster_white'), S(0, 0.8, 0, 0.45, 'leaf2', 0.55)] },
  rangoli: { n: 'Rangoli', cat: 'pooja', w: 1.2, d: 1.2, flat: 1, parts: [B(0, 0, 0, 1.2, 0.01, 1.2, 'rangoli')] },
  urli: { n: 'Urli with flowers', cat: 'pooja', w: 0.7, d: 0.7, parts: [C(0, 0, 0, 0.7, 0.18, 'gold'), C(0, 0.12, 0, 0.62, 0.04, 'water'), S(-0.12, 0.16, 0.05, 0.1, 'red'), S(0.1, 0.16, -0.08, 0.1, 'mustard'), S(0.05, 0.16, 0.14, 0.1, 'pink')] },
  // pillars and stairs
  pillar: { n: 'Square pillar', cat: 'build', w: 0.3, d: 0.3, tall: 1, parts: [B(0, 0, 0, 0.36, 0.25, 0.36, 'plaster_white'), B(0, 0.25, 0, 0.28, 2.35, 0.28, 'plaster_white'), B(0, 2.6, 0, 0.36, 0.25, 0.36, 'plaster_white')] },
  column: { n: 'Round pillar', cat: 'build', w: 0.3, d: 0.3, tall: 1, parts: [B(0, 0, 0, 0.38, 0.2, 0.38, 'stone'), C(0, 0.2, 0, 0.28, 2.45, 'plaster_white'), B(0, 2.65, 0, 0.38, 0.2, 0.38, 'stone')] },
  woodpost: { n: 'Carved wood pillar', cat: 'build', w: 0.3, d: 0.3, tall: 1, parts: [B(0, 0, 0, 0.36, 0.3, 0.36, 'stone'), C(0, 0.3, 0, 0.22, 2.2, 'teak'), S(0, 0.9, 0, 0.3, 'teak', 0.22), S(0, 1.9, 0, 0.3, 'teak', 0.22), B(0, 2.5, 0, 0.5, 0.35, 0.3, 'teak')] },
  stair: { n: 'Stairs', cat: 'build', w: 1.0, d: 4.0, stair: 1, parts: [] },
  stairw: { n: 'Wide stairs', cat: 'build', w: 1.5, d: 4.0, stair: 1, parts: [] },
  tank: { n: 'Water tank', cat: 'build', w: 1.2, d: 1.2, parts: [C(0, 0, 0, 1.2, 1.2, 'black'), C(0, 1.2, 0, 0.4, 0.1, 'black')] },
  solar: { n: 'Solar panel', cat: 'build', w: 1.7, d: 1.1, parts: [B(-0.75, 0, 0.4, 0.05, 0.4, 0.05, 'steel'), B(0.75, 0, 0.4, 0.05, 0.4, 0.05, 'steel'), B(-0.75, 0, -0.4, 0.05, 0.9, 0.05, 'steel'), B(0.75, 0, -0.4, 0.05, 0.9, 0.05, 'steel'), ['t', 0, 0.62, 0, 1.7, 0.04, 1.0, 'navy']] },
  // garden
  palm: { n: 'Coconut palm', cat: 'garden', w: 1, d: 1, parts: [...[0, 1, 2, 3, 4, 5].map(i => C(i * i * 0.012, i * 1.0, 0, 0.3 - i * 0.02, 1.02, 'bark')), ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => frond(i * 0.9, 2.2, 6.0)), S(0.32, 5.7, 0, 0.5, 'bark')] },
  mango: { n: 'Mango tree', cat: 'garden', w: 3, d: 3, parts: [C(0, 0, 0, 0.35, 2.2, 'bark'), S(0, 2.0, 0, 3.4, 'leaf', 2.6), S(0.9, 2.6, 0.4, 2.0, 'leaf'), S(-0.8, 2.5, -0.5, 2.0, 'leaf2')] },
  neem: { n: 'Neem tree', cat: 'garden', w: 3, d: 3, parts: [C(0, 0, 0, 0.3, 3.0, 'bark'), S(0, 2.8, 0, 3.0, 'leaf2', 2.2), S(0.6, 3.6, 0.2, 1.8, 'leaf2'), S(-0.6, 3.3, -0.3, 1.8, 'leaf')] },
  bush: { n: 'Bush', cat: 'garden', w: 1, d: 1, parts: [S(0, 0, 0, 1.0, 'leaf', 0.8), S(0.25, 0.2, 0.1, 0.6, 'leaf2')] },
  hedge: { n: 'Hedge', cat: 'garden', w: 2.0, d: 0.6, parts: [B(0, 0, 0, 2.0, 1.0, 0.6, 'leaf')] },
  flowers: { n: 'Flower bed', cat: 'garden', w: 1.5, d: 0.6, parts: [B(0, 0, 0, 1.5, 0.2, 0.6, 'stone'), B(0, 0.2, 0, 1.4, 0.04, 0.5, 'soil'), ...[0, 1, 2, 3, 4, 5, 6].map(i => S(-0.6 + i * 0.2, 0.22, (i % 2) * 0.16 - 0.08, 0.2, ['red', 'mustard', 'pink', 'white'][i % 4]))] },
  lamppost: { n: 'Lamp post', cat: 'garden', w: 0.4, d: 0.4, parts: [C(0, 0, 0, 0.18, 0.3, 'black'), C(0, 0.3, 0, 0.07, 2.4, 'black'), B(0, 2.7, 0, 0.3, 0.35, 0.3, 'glow'), K(0, 3.05, 0, 0.42, 0.2, 'black')] },
  bench: { n: 'Bench', cat: 'garden', w: 1.5, d: 0.5, parts: [B(0, 0.42, 0, 1.5, 0.05, 0.45, 'teak'), ...legs(1.4, 0.4, 0.42, 'black'), B(0, 0.47, -0.2, 1.5, 0.4, 0.04, 'teak')] },
  well: { n: 'Well', cat: 'garden', w: 1.8, d: 1.8, parts: [C(0, 0, 0, 1.6, 0.8, 'stone'), C(0, 0.6, 0, 1.3, 0.22, 'water'), B(-0.85, 0.8, 0, 0.1, 1.4, 0.1, 'teak'), B(0.85, 0.8, 0, 0.1, 1.4, 0.1, 'teak'), ['cx', 0, 2.1, 0, 0.08, 1.7, 0.08, 'teak']] },
  car: { n: 'Car', cat: 'garden', w: 1.8, d: 4.2, P: 'red', parts: [B(0, 0.25, 0, 1.75, 0.6, 4.1, 'P'), B(0, 0.85, -0.2, 1.55, 0.55, 2.2, 'glass'), B(0, 1.38, -0.2, 1.5, 0.05, 2.0, 'P'), ...[[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.35], [0.8, -1.35]].map(([x, z]) => ['cx', x, 0, z, 0.62, 0.22, 0.62, 'black'])] },
  scooter: { n: 'Scooter', cat: 'garden', w: 0.7, d: 1.8, P: 'blue', parts: [['cx', 0, 0, 0.62, 0.42, 0.12, 0.42, 'black'], ['cx', 0, 0, -0.62, 0.42, 0.12, 0.42, 'black'], B(0, 0.22, -0.25, 0.4, 0.45, 0.9, 'P'), B(0, 0.67, -0.35, 0.34, 0.1, 0.6, 'black'), B(0, 0.22, 0.55, 0.14, 0.85, 0.12, 'P'), B(0, 1.05, 0.55, 0.6, 0.05, 0.05, 'black')] },
  gate: { n: 'Gate', cat: 'garden', w: 3.0, d: 0.2, P: 'black', parts: [B(-1.6, 0, 0, 0.3, 1.8, 0.3, 'stone'), B(1.6, 0, 0, 0.3, 1.8, 0.3, 'stone'), B(0, 1.45, 0, 2.9, 0.06, 0.05, 'P'), B(0, 0.15, 0, 2.9, 0.06, 0.05, 'P'), ...Array.from({ length: 15 }, (_, i) => B(-1.4 + i * 0.2, 0.15, 0, 0.03, 1.35, 0.03, 'P'))] },

  // more living, bedroom and kitchen
  sofaL: { n: 'Corner sofa', cat: 'living', w: 2.6, d: 1.8, P: 'grey', parts: [B(-0.3, 0.08, -0.45, 2.0, 0.34, 0.88, 'P'), B(-0.3, 0.42, -0.77, 2.0, 0.42, 0.24, 'P'), B(0.85, 0.08, 0.1, 0.9, 0.34, 1.8, 'P'), B(1.17, 0.42, 0.1, 0.26, 0.42, 1.8, 'P'), B(-1.2, 0.42, -0.4, 0.2, 0.2, 0.8, 'P'), B(0.85, 0.42, 0.92, 0.9, 0.2, 0.16, 'P'), B(-0.5, 0.42, -0.4, 1.1, 0.1, 0.62, 'cream'), B(0.75, 0.42, 0.15, 0.62, 0.1, 1.2, 'cream'), B(-0.3, 0, -0.45, 1.9, 0.08, 0.8, 'black'), B(0.85, 0, 0.1, 0.8, 0.08, 1.7, 'black')] },
  fan: { n: 'Ceiling fan', cat: 'living', w: 1.4, d: 1.4, hang: 1, P: 'white', parts: [C(0, 2.5, 0, 0.04, 0.35, 'P'), C(0, 2.36, 0, 0.24, 0.13, 'P'), C(0, 2.33, 0, 0.1, 0.04, 'gold'), ...[0, 1, 2].map(i => R(B(Math.cos(i * 2.094) * 0.42, 2.39, -Math.sin(i * 2.094) * 0.42, 0.68, 0.015, 0.13, 'P'), 0, i * 2.094, 0))] },
  chandelier: { n: 'Chandelier', cat: 'living', w: 1.0, d: 1.0, hang: 1, parts: [C(0, 2.3, 0, 0.02, 0.55, 'gold'), C(0, 2.12, 0, 0.8, 0.03, 'gold'), C(0, 1.9, 0, 0.12, 0.28, 'gold'), ...ring(6, 0.36, 2.15, (x, y, z) => C(x, y, z, 0.07, 0.07, 'gold')), ...ring(6, 0.36, 2.22, (x, y, z) => S(x, y, z, 0.09, 'glow', 0.13)), ...ring(8, 0.22, 1.98, (x, y, z) => S(x, y, z, 0.05, 'glass'))] },
  aquarium: { n: 'Aquarium', cat: 'living', w: 1.0, d: 0.45, parts: [B(0, 0, 0, 1.0, 0.75, 0.45, 'walnut'), B(0, 0.75, 0, 0.96, 0.5, 0.42, 'glass'), B(0, 0.77, 0, 0.92, 0.42, 0.38, 'water'), B(0, 1.25, 0, 1.0, 0.05, 0.45, 'walnut'), S(-0.2, 0.95, 0.05, 0.07, 'marigold', 0.04), S(0.18, 1.05, -0.05, 0.07, 'red', 0.04), S(0.05, 0.88, 0.1, 0.06, 'mustard', 0.035), S(-0.3, 0.78, -0.1, 0.14, 'leaf2', 0.25)] },
  bunk: { n: 'Bunk bed', cat: 'bed', w: 1.0, d: 2.0, P: 'red', parts: [...[[-0.47, -0.97], [0.47, -0.97], [-0.47, 0.97], [0.47, 0.97]].map(([x, z]) => B(x, 0, z, 0.06, 1.95, 0.06, 'oak')), B(0, 0.25, 0, 1.0, 0.08, 2.0, 'oak'), B(0, 0.33, 0, 0.92, 0.16, 1.9, 'white'), B(0, 0.49, 0.3, 0.94, 0.03, 1.3, 'P'), B(0, 1.25, 0, 1.0, 0.08, 2.0, 'oak'), B(0, 1.33, 0, 0.92, 0.16, 1.9, 'white'), B(0, 1.49, 0.3, 0.94, 0.03, 1.3, 'blue'), B(0, 1.6, 0.97, 1.0, 0.05, 0.04, 'oak'), B(0.53, 0.2, 0.6, 0.04, 1.4, 0.04, 'oak'), B(0.53, 0.2, 0.9, 0.04, 1.4, 0.04, 'oak'), ...[0.45, 0.75, 1.05].map(y => B(0.55, y, 0.75, 0.03, 0.03, 0.3, 'oak'))] },
  washer: { n: 'Washing machine', cat: 'kitchen', w: 0.6, d: 0.6, parts: [B(0, 0, 0, 0.6, 0.85, 0.6, 'white'), R(['c', 0, 0.42, 0.3, 0.38, 0.03, 0.38, 'black'], Math.PI / 2, 0, 0), R(['c', 0, 0.42, 0.31, 0.3, 0.03, 0.3, 'glass'], Math.PI / 2, 0, 0), B(0, 0.75, 0.301, 0.5, 0.06, 0.01, 'steel')] },
  nilavilakku: { n: 'Nilavilakku lamp', cat: 'pooja', w: 0.4, d: 0.4, parts: [C(0, 0, 0, 0.34, 0.05, 'gold'), C(0, 0.05, 0, 0.12, 0.1, 'gold'), C(0, 0.15, 0, 0.05, 0.7, 'gold'), S(0, 0.45, 0, 0.1, 'gold'), C(0, 0.85, 0, 0.3, 0.04, 'gold'), C(0, 0.89, 0, 0.06, 0.18, 'gold'), C(0, 1.06, 0, 0.12, 0.03, 'gold'), ...ring(5, 0.13, 0.89, (x, y, z) => S(x, y, z, 0.035, 'flame', 0.08)), S(0, 1.09, 0, 0.035, 'flame', 0.08)] },
  // festive
  diya: { n: 'Diya', cat: 'fest', w: 0.2, d: 0.2, parts: [C(0, 0, 0, 0.13, 0.045, 'clay'), C(0, 0.03, 0, 0.1, 0.016, 'gold'), S(0, 0.04, 0.02, 0.035, 'flame', 0.08)] },
  diyarow: { n: 'Plate of diyas', cat: 'fest', w: 0.6, d: 0.6, parts: [C(0, 0, 0, 0.55, 0.02, 'gold'), ...ring(6, 0.19, 0.02, (x, y, z) => C(x, y, z, 0.1, 0.04, 'clay')), ...ring(6, 0.19, 0.06, (x, y, z) => S(x, y, z, 0.03, 'flame', 0.07)), S(0, 0.02, 0, 0.1, 'marigold', 0.06), ...ring(5, 0.08, 0.02, (x, y, z) => S(x, y, z, 0.05, 'red', 0.04))] },
  kandil: { n: 'Akash kandil', cat: 'fest', w: 0.8, d: 0.4, tall: 1, P: 'red', parts: [...pole(), K(0.55, 1.83, 0, 0.42, 0.3, 'P'), KD(0.55, 1.5, 0, 0.42, 0.33, 'P'), S(0.55, 1.68, 0, 0.28, 'glow', 0.3), ...[-0.12, 0, 0.12].map(x => B(0.55 + x, 1.0, 0, 0.04, 0.5, 0.01, 'paper'))] },
  paperstar: { n: 'Paper star', cat: 'fest', w: 0.8, d: 0.4, tall: 1, P: 'red', parts: [...pole(), ...[0, 1, 2, 3, 4].map(i => R(KD(0.55 + Math.sin(i * 1.2566) * 0.17, 1.66 + Math.cos(i * 1.2566) * 0.17 - 0.12, 0, 0.13, 0.24, 'P'), 0, 0, -i * 1.2566)), S(0.55, 1.62, 0, 0.24, 'glow', 0.12), B(0.55, 1.1, 0, 0.03, 0.36, 0.01, 'paper'), B(0.5, 1.1, 0, 0.03, 0.32, 0.01, 'mustard')] },
  kalash: { n: 'Kalash', cat: 'fest', w: 0.5, d: 0.5, parts: [C(0, 0, 0, 0.2, 0.06, 'gold'), S(0, 0.04, 0, 0.32, 'gold', 0.3), C(0, 0.3, 0, 0.14, 0.08, 'gold'), ...ring(7, 0.1, 0.33, (x, y, z, i) => R(K(x, y, z, 0.07, 0.2, 'leaf'), z * 4, 0, -x * 4)), S(0, 0.38, 0, 0.17, 'bark', 0.2), S(0, 0.55, 0, 0.05, 'red', 0.05)] },
  rangoli2: { n: 'Rangoli, round', cat: 'fest', w: 1.4, d: 1.4, flat: 1, parts: [C(0, 0, 0, 1.4, 0.012, 'rangoli2')] },
  kolam: { n: 'Kolam', cat: 'fest', w: 1.4, d: 1.4, flat: 1, parts: [B(0, 0, 0, 1.4, 0.012, 1.4, 'kolam')] },
  pookalam: { n: 'Pookalam', cat: 'fest', w: 1.8, d: 1.8, flat: 1, parts: [C(0, 0, 0, 1.8, 0.014, 'pookalam')] },
  marigoldarch: { n: 'Flower arch', cat: 'fest', w: 2.0, d: 0.4, tall: 1, parts: [B(-0.9, 0, 0, 0.12, 2.0, 0.12, 'bark'), B(0.9, 0, 0, 0.12, 2.0, 0.12, 'bark'), ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return S(-Math.cos(a) * 0.9, 2.0 + Math.sin(a) * 0.45, 0, 0.16, i % 2 ? 'marigold2' : 'marigold'); }), ...Array.from({ length: 10 }, (_, i) => S(-0.9, 0.2 + i * 0.18, 0.05, 0.13, i % 2 ? 'marigold' : 'marigold2')), ...Array.from({ length: 10 }, (_, i) => S(0.9, 0.2 + i * 0.18, 0.05, 0.13, i % 2 ? 'marigold2' : 'marigold')), ...Array.from({ length: 7 }, (_, i) => KD(-0.6 + i * 0.2, 1.95 + Math.sin(Math.PI * (i + 3) / 12) * 0.4 - 0.1, 0.05, 0.08, 0.22, 'leaf'))] },
  xmastree: { n: 'Christmas tree', cat: 'fest', w: 1.2, d: 1.2, parts: [C(0, 0, 0, 0.5, 0.35, 'red'), C(0, 0.3, 0, 0.12, 0.4, 'bark'), K(0, 0.6, 0, 1.2, 0.9, 'pine'), K(0, 1.1, 0, 0.95, 0.8, 'pine'), K(0, 1.55, 0, 0.7, 0.7, 'pine'), S(0, 2.22, 0, 0.18, 'glow'), ...ring(7, 0.42, 0.85, (x, y, z, i) => S(x, y, z, 0.09, ['red', 'mustard', 'blue'][i % 3])), ...ring(6, 0.3, 1.35, (x, y, z, i) => S(x, y, z, 0.08, ['mustard', 'red', 'white'][i % 3])), ...ring(10, 0.5, 0.72, (x, y, z, i) => S(x, y, z, 0.04, ['bulb_warm', 'bulb_red', 'bulb_green'][i % 3])), ...ring(8, 0.34, 1.25, (x, y, z, i) => S(x, y, z, 0.04, ['bulb_warm', 'bulb_blue'][i % 2])), ...ring(6, 0.22, 1.7, (x, y, z) => S(x, y, z, 0.04, 'bulb_warm'))] },
  gifts: { n: 'Gift boxes', cat: 'fest', w: 0.8, d: 0.6, parts: [B(-0.15, 0, 0, 0.4, 0.3, 0.4, 'red'), B(-0.15, 0, 0, 0.42, 0.31, 0.06, 'mustard'), B(0.22, 0, 0.1, 0.3, 0.22, 0.3, 'blue'), B(0.22, 0, 0.1, 0.06, 0.23, 0.31, 'white'), B(-0.05, 0.3, 0.02, 0.24, 0.18, 0.24, 'green'), B(-0.05, 0.3, 0.02, 0.25, 0.19, 0.04, 'red')] },
  snowman: { n: 'Snowman', cat: 'fest', w: 0.7, d: 0.7, parts: [S(0, 0, 0, 0.7, 'white'), S(0, 0.55, 0, 0.5, 'white'), S(0, 0.95, 0, 0.34, 'white'), R(K(0, 1.1, 0.2, 0.06, 0.18, 'marigold'), Math.PI / 2, 0, 0), C(0, 1.22, 0, 0.36, 0.03, 'black'), C(0, 1.24, 0, 0.22, 0.2, 'black'), B(0, 0.88, 0, 0.38, 0.06, 0.38, 'red')] },
  pongalpot: { n: 'Pongal pot', cat: 'fest', w: 0.7, d: 0.6, parts: [...[[-0.18, 0, 0], [0.18, 0, 0], [0, 0, -0.18]].map(([x, , z]) => B(x, 0, z, 0.12, 0.22, 0.12, 'brick_red')), S(0, 0.18, 0, 0.42, 'clay', 0.4), C(0, 0.5, 0, 0.26, 0.06, 'clay'), S(0, 0.5, 0, 0.3, 'white', 0.16), ...ring(6, 0.16, 0.36, (x, y, z) => S(x, y, z, 0.06, 'mustard')), S(0.3, 0, 0.15, 0.12, 'leaf2', 0.3)] },
  sugarcane: { n: 'Sugarcane', cat: 'fest', w: 0.6, d: 0.4, tall: 1, parts: [...[-0.15, 0, 0.15].map((x, i) => R(C(x, 0, 0, 0.05, 2.2, 'cane'), 0, 0, -x * 0.5)), ...[-0.5, 0, 0.5].flatMap(x => [R(K(x * 0.9, 2.1, 0, 0.12, 0.6, 'banana'), 0.6, 0, -x * 1.5), R(K(x * 0.9, 2.05, 0.05, 0.1, 0.5, 'banana'), -0.6, 0, x)])] },
  fanous: { n: 'Fanous lantern', cat: 'fest', w: 0.4, d: 0.4, parts: [C(0, 0, 0, 0.32, 0.05, 'gold'), C(0, 0.05, 0, 0.26, 0.42, 'paper'), S(0, 0.1, 0, 0.18, 'glow', 0.32), C(0, 0.47, 0, 0.32, 0.04, 'gold'), K(0, 0.51, 0, 0.32, 0.22, 'gold'), C(0, 0.73, 0, 0.02, 0.1, 'gold'), C(0, 0.83, 0, 0.1, 0.02, 'gold')] },
  crescent: { n: 'Crescent light', cat: 'fest', w: 0.9, d: 0.4, tall: 1, parts: [...pole(2.6, 0.75), ...Array.from({ length: 11 }, (_, i) => { const a = 0.6 + i / 10 * 3.4; return S(0.7 + Math.cos(a) * 0.3, 1.75 + Math.sin(a) * 0.3, 0, 0.08, 'bulb_gold'); }), S(0.95, 1.8, 0, 0.1, 'bulb_white')] },
  bananaplant: { n: 'Banana plant', cat: 'fest', w: 1.2, d: 1.2, parts: [C(0, 0, 0, 0.22, 1.8, 'leaf2'), ...[0, 1.26, 2.5, 3.77, 5.03].map((a, i) => R(B(Math.cos(a) * 0.45, 1.65 + i * 0.06, -Math.sin(a) * 0.45, 0.9, 0.02, 0.32, 'banana'), 0, a, 0.5)), KD(0.12, 1.2, 0.1, 0.14, 0.3, 'silk')] },
  // garden
  fountain: { n: 'Fountain', cat: 'garden', w: 2.0, d: 2.0, parts: [C(0, 0, 0, 2.0, 0.45, 'stone'), C(0, 0.35, 0, 1.8, 0.06, 'water'), C(0, 0.45, 0, 0.25, 0.7, 'stone'), C(0, 1.1, 0, 0.9, 0.12, 'stone'), C(0, 1.18, 0, 0.8, 0.04, 'water'), C(0, 1.22, 0, 0.12, 0.35, 'stone'), S(0, 1.5, 0, 0.22, 'water', 0.3)] },
  jhoola: { n: 'Garden swing', cat: 'garden', w: 2.2, d: 1.2, tall: 1, parts: [...[-1.05, 1.05].flatMap(x => [R(B(x, 0, -0.35, 0.08, 2.3, 0.08, 'teak'), 0.28, 0, 0), R(B(x, 0, 0.35, 0.08, 2.3, 0.08, 'teak'), -0.28, 0, 0)]), B(0, 2.2, 0, 2.3, 0.1, 0.1, 'teak'), ...[-0.65, 0.65].map(x => C(x, 0.55, 0, 0.02, 1.65, 'black')), B(0, 0.5, 0, 1.4, 0.06, 0.55, 'teak'), B(0, 0.56, -0.25, 1.4, 0.45, 0.04, 'teak'), B(0, 0.56, 0.02, 1.3, 0.08, 0.45, 'red')] },
  pergola: { n: 'Pergola', cat: 'garden', w: 3.0, d: 3.0, tall: 1, parts: [...[[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].map(([x, z]) => B(x, 0, z, 0.15, 2.5, 0.15, 'teak')), B(0, 2.5, -1.4, 3.2, 0.15, 0.1, 'teak'), B(0, 2.5, 1.4, 3.2, 0.15, 0.1, 'teak'), ...Array.from({ length: 9 }, (_, i) => B(-1.5 + i * 0.375, 2.65, 0, 0.07, 0.1, 3.3, 'teak')), ...[-1.4, 1.4].flatMap(x => [S(x, 2.6, -1.0, 0.7, 'leaf2', 0.4), S(x, 2.6, 0.6, 0.6, 'leaf', 0.35)]), ...Array.from({ length: 8 }, (_, i) => S(-1.3 + i * 0.37, 2.78, -1.1 + (i % 3) * 0.9, 0.12, 'pink'))] },
  bougain: { n: 'Bougainvillea', cat: 'garden', w: 1.2, d: 1.2, P: 'pink', parts: [C(0, 0, 0, 0.5, 0.4, 'plaster_terra'), S(0, 0.35, 0, 1.1, 'leaf', 0.9), S(0.2, 0.75, 0.1, 0.7, 'leaf2'), ...ring(9, 0.45, 0.65, (x, y, z, i) => S(x, y + (i % 3) * 0.12, z, 0.26, 'P')), S(0, 1.1, 0, 0.3, 'P')] },
  auto: { n: 'Auto rickshaw', cat: 'garden', w: 1.4, d: 2.7, P: 'green', parts: [['cx', -0.6, 0, -0.75, 0.42, 0.12, 0.42, 'black'], ['cx', 0.6, 0, -0.75, 0.42, 0.12, 0.42, 'black'], ['cx', 0, 0, 1.05, 0.42, 0.12, 0.42, 'black'], B(0, 0.25, -0.5, 1.3, 0.5, 1.4, 'P'), B(0, 0.25, 0.7, 0.55, 0.45, 1.0, 'P'), B(0, 0.75, -0.45, 1.2, 0.08, 0.7, 'black'), B(0, 0.7, 0.35, 1.25, 0.8, 0.05, 'glass'), B(0, 1.5, -0.1, 1.35, 0.12, 1.75, 'mustard'), ...[[-0.63, -1.15], [0.63, -1.15], [-0.63, 0.33], [0.63, 0.33]].map(([x, z]) => B(x, 0.75, z, 0.05, 0.75, 0.05, 'black')), B(0, 0.95, -1.17, 1.3, 0.55, 0.04, 'mustard'), B(0, 1.0, 0.95, 0.5, 0.05, 0.05, 'black')] },
  dog: { n: 'Dog', cat: 'garden', w: 0.4, d: 0.9, P: 'mustard', parts: [...[[-0.1, -0.25], [0.1, -0.25], [-0.1, 0.22], [0.1, 0.22]].map(([x, z]) => B(x, 0, z, 0.07, 0.28, 0.07, 'P')), B(0, 0.26, 0, 0.26, 0.22, 0.6, 'P'), B(0, 0.42, 0.33, 0.2, 0.2, 0.2, 'P'), B(0, 0.43, 0.48, 0.1, 0.09, 0.12, 'P'), B(0, 0.48, 0.55, 0.04, 0.03, 0.02, 'black'), B(-0.09, 0.56, 0.3, 0.05, 0.12, 0.04, 'bark'), B(0.09, 0.56, 0.3, 0.05, 0.12, 0.04, 'bark'), R(B(0, 0.42, -0.36, 0.04, 0.04, 0.22, 'P'), -0.7, 0, 0), B(-0.06, 0.5, 0.43, 0.03, 0.03, 0.01, 'black'), B(0.06, 0.5, 0.43, 0.03, 0.03, 0.01, 'black')] },
  cow: { n: 'Cow', cat: 'garden', w: 0.8, d: 2.0, P: 'red', parts: [...[[-0.22, -0.6], [0.22, -0.6], [-0.22, 0.55], [0.22, 0.55]].map(([x, z]) => B(x, 0, z, 0.12, 0.72, 0.12, 'hide')), B(0, 0.7, 0, 0.6, 0.6, 1.45, 'hide'), B(0, 1.25, 0.45, 0.3, 0.2, 0.3, 'hide'), B(0, 0.95, 0.85, 0.32, 0.34, 0.42, 'hide'), B(0, 0.85, 1.07, 0.24, 0.16, 0.1, 'hide2'), R(K(-0.12, 1.25, 0.8, 0.07, 0.32, 'P'), 0, 0, 0.5), R(K(0.12, 1.25, 0.8, 0.07, 0.32, 'P'), 0, 0, -0.5), B(-0.2, 1.15, 0.85, 0.12, 0.06, 0.1, 'hide2'), B(0.2, 1.15, 0.85, 0.12, 0.06, 0.1, 'hide2'), C(0, 0.92, 0.62, 0.4, 0.06, 'marigold'), S(0, 0.82, 0.68, 0.1, 'gold'), R(C(0, 0.85, -0.78, 0.04, 0.6, 'hide2'), 0.25, 0, 0), B(0, 1.0, -0.2, 0.62, 0.02, 0.5, 'silk')] },

  // round two
  almirah: { n: 'Steel almirah', cat: 'bed', w: 1.0, d: 0.55, P: 'grey', parts: [B(0, 0, 0, 1.0, 1.95, 0.55, 'P'), B(0, 0.08, 0.276, 0.008, 1.8, 0.01, 'black'), B(-0.06, 0.95, 0.29, 0.03, 0.18, 0.03, 'steel'), B(0.06, 0.95, 0.29, 0.03, 0.18, 0.03, 'steel'), C(0, 1.25, 0.285, 0.05, 0.02, 'gold')] },
  swingchair: { n: 'Hanging cane chair', cat: 'living', w: 0.9, d: 0.9, hang: 1, parts: [C(0, 1.4, 0, 0.02, 1.45, 'black'), S(0, 0.35, 0, 0.9, 'paper', 1.05), S(0, 0.5, 0.12, 0.66, 'rug_cream', 0.6), B(0, 0.42, 0.05, 0.6, 0.12, 0.55, 'red')] },
  piano: { n: 'Piano', cat: 'living', w: 1.5, d: 0.6, parts: [B(0, 0, -0.05, 1.5, 1.25, 0.5, 'black'), B(0, 0.72, 0.25, 1.5, 0.06, 0.3, 'black'), B(0, 0.75, 0.3, 1.36, 0.03, 0.16, 'white'), ...Array.from({ length: 20 }, (_, i) => B(-0.64 + i * 0.07, 0.78, 0.26, 0.025, 0.025, 0.09, 'black')), B(0, 0, 0.62, 0.9, 0.45, 0.35, 'black')] },
  shoerack: { n: 'Shoe rack', cat: 'living', w: 0.9, d: 0.35, parts: [B(0, 0, 0, 0.9, 0.7, 0.35, 'teak'), ...[0.1, 0.36].flatMap(y => [B(-0.25, y, 0.05, 0.25, 0.08, 0.2, 'red'), B(0.05, y, 0.05, 0.25, 0.08, 0.2, 'black'), B(0.3, y, 0.05, 0.22, 0.07, 0.2, 'white')])] },
  hood: { n: 'Kitchen chimney', cat: 'kitchen', w: 0.9, d: 0.5, hang: 1, parts: [B(0, 1.75, 0, 0.9, 0.12, 0.5, 'steel'), K(0, 1.87, -0.05, 0.6, 0.3, 'steel'), B(0, 2.15, -0.1, 0.28, 0.7, 0.28, 'steel'), B(0, 1.74, 0.2, 0.5, 0.02, 0.05, 'black')] },
  purifier: { n: 'Water purifier', cat: 'kitchen', w: 0.35, d: 0.3, parts: [B(0, 1.0, 0, 0.32, 0.48, 0.25, 'white'), B(0, 1.2, 0.126, 0.24, 0.2, 0.01, 'blue'), C(0, 0.95, 0.08, 0.03, 0.08, 'steel')] },
  hammock: { n: 'Hammock', cat: 'garden', w: 3.2, d: 1.0, tall: 1, parts: [B(-1.5, 0, 0, 0.12, 1.8, 0.12, 'bark'), B(1.5, 0, 0, 0.12, 1.8, 0.12, 'bark'), ...Array.from({ length: 9 }, (_, i) => { const t = (i - 4) / 4; return B(t * 1.1, 0.75 + t * t * 0.45, 0, 0.26, 0.04, 0.8, i % 2 ? 'mustard' : 'red'); }), R(B(-1.32, 1.35, 0, 0.42, 0.02, 0.02, 'black'), 0, 0, -0.75), R(B(1.32, 1.35, 0, 0.42, 0.02, 0.02, 'black'), 0, 0, 0.75)] },
  slide: { n: 'Slide and swing', cat: 'garden', w: 3.0, d: 2.0, tall: 1, parts: [...[[-1.4, -0.4], [-0.6, -0.4], [-1.4, 0.4], [-0.6, 0.4]].map(([x, z]) => B(x, 0, z, 0.08, 1.6, 0.08, 'red')), B(-1.0, 1.2, 0, 0.9, 0.06, 0.9, 'mustard'), R(B(0.0, 0.62, 0, 1.6, 0.05, 0.6, 'blue'), 0, 0, -0.62), ...[-1.12, -0.88].map(x => R(B(x, 0.55, 0.62, 0.05, 1.3, 0.05, 'green'), 0.4, 0, 0)), B(1.2, 2.0, 0, 0.08, 0.08, 1.7, 'red'), ...[-0.8, 0.8].flatMap(z => [R(B(1.2, 0, z - 0.3 * Math.sign(z), 0.08, 2.1, 0.08, 'red'), z > 0 ? -0.15 : 0.15, 0, 0)]), C(1.2, 0.45, -0.25, 0.015, 1.55, 'black'), C(1.2, 0.45, 0.25, 0.015, 1.55, 'black'), B(1.2, 0.42, 0, 0.3, 0.04, 0.55, 'mustard')] },
  bonfire: { n: 'Bonfire', cat: 'garden', w: 1.2, d: 1.2, parts: [...ring(8, 0.45, 0, (x, y, z) => S(x, y, z, 0.28, 'stone', 0.2)), ...[0, 1.05, 2.1].map(a => R(B(0, 0.08, 0, 0.75, 0.1, 0.1, 'bark'), 0, a, 0.2)), K(0, 0.12, 0, 0.42, 0.55, 'flame'), K(0.08, 0.12, 0.05, 0.25, 0.4, 'marigold'), S(0, 0.25, 0, 0.2, 'glow')] },
  birdbath: { n: 'Bird bath', cat: 'garden', w: 0.7, d: 0.7, parts: [C(0, 0, 0, 0.4, 0.08, 'stone'), C(0, 0.08, 0, 0.14, 0.7, 'stone'), C(0, 0.78, 0, 0.7, 0.1, 'stone'), C(0, 0.85, 0, 0.6, 0.03, 'water'), S(0.18, 0.88, 0.05, 0.08, 'black', 0.08), S(0.23, 0.93, 0.05, 0.05, 'black')] },
  bicycle: { n: 'Bicycle', cat: 'garden', w: 0.5, d: 1.7, P: 'red', parts: [R(['c', 0, 0.29, 0.55, 0.62, 0.04, 0.62, 'black'], 0, 0, Math.PI / 2), R(['c', 0, 0.29, -0.55, 0.62, 0.04, 0.62, 'black'], 0, 0, Math.PI / 2), R(B(0, 0.4, -0.15, 0.04, 0.04, 0.85, 'P'), 0.35, 0, 0), R(B(0, 0.35, 0.3, 0.04, 0.6, 0.04, 'P'), -0.3, 0, 0), R(B(0, 0.3, -0.35, 0.04, 0.55, 0.04, 'P'), 0.25, 0, 0), B(0, 0.86, -0.4, 0.12, 0.05, 0.22, 'black'), B(0, 0.92, 0.42, 0.5, 0.03, 0.03, 'black'), B(0, 0.55, -0.75, 0.3, 0.03, 0.3, 'steel')] },
  bike: { n: 'Motorbike', cat: 'garden', w: 0.7, d: 2.0, P: 'black', parts: [['cx', 0, 0, 0.7, 0.6, 0.12, 0.6, 'black'], ['cx', 0, 0, -0.7, 0.6, 0.12, 0.6, 'black'], B(0, 0.4, 0, 0.3, 0.35, 0.9, 'steel'), B(0, 0.62, 0.2, 0.34, 0.24, 0.45, 'P'), B(0, 0.75, -0.3, 0.3, 0.1, 0.7, 'black'), B(0, 1.0, 0.62, 0.7, 0.04, 0.04, 'black'), B(0, 0.85, 0.68, 0.16, 0.16, 0.1, 'glow'), R(B(0, 0.3, 0.55, 0.06, 0.65, 0.06, 'steel'), 0.35, 0, 0), B(0.18, 0.3, -0.45, 0.08, 0.08, 0.6, 'steel')] },
  tractor: { n: 'Tractor', cat: 'garden', w: 1.8, d: 3.2, P: 'red', parts: [['cx', -0.75, 0, -0.8, 1.3, 0.38, 1.3, 'black'], ['cx', 0.75, 0, -0.8, 1.3, 0.38, 1.3, 'black'], ['cx', -0.62, 0, 1.0, 0.75, 0.22, 0.75, 'black'], ['cx', 0.62, 0, 1.0, 0.75, 0.22, 0.75, 'black'], B(0, 0.55, 0.65, 0.8, 0.7, 1.6, 'P'), B(0, 0.55, -0.6, 1.0, 0.45, 1.1, 'P'), B(0, 1.0, -0.6, 0.5, 0.3, 0.5, 'black'), B(0, 1.5, -0.95, 1.15, 0.06, 1.0, 'P'), ...[[-0.5, -1.35], [0.5, -1.35], [-0.5, -0.4], [0.5, -0.4]].map(([x, z]) => B(x, 1.0, z, 0.05, 0.52, 0.05, 'black')), C(0.25, 1.25, 1.2, 0.08, 0.6, 'black'), B(0, 1.05, -0.2, 0.35, 0.03, 0.35, 'black')] },
};

// cost estimate in rupees, for fun: per square metre of floor and per item
export const RATE = { floor: 22000, ground: 1500, wallM: 9000, roofM: 2500, item: 15000 };
