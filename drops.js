'use strict';
/* What the guardians drop. Every boss chest gives one piece from its own guardian's pool, a weapon or armor, rolled by rarity.
   Loaded right after city.js: the pieces join CITY.WEAPONS and CITY.ARMOR from number 100 up (100 + floor * 6 + rarity), so shop gear can still be added below that.
   RATES are percent and must add up to 100: rate for the first fight, again for the harder second one, which is also the last. Every guardian has an armor set of its own (gear/b0.js to b3.js): one model per guardian whose pieces are added with rarity, painted in that rarity's colors. Swords are shop models or the two drop-only ones (gear/x0.js, gear/x1.js) in new colors. */
window.DROPS = (() => {
const RARITY = [ // tint is for dark panels, ink for light ones, glow for the light out of the chest
  { name: 'Common', rate: 55, again: 25, tint: '#e6ecf4', ink: '#5b6167', glow: 0xffd873 },
  { name: 'Uncommon', rate: 28, again: 32, tint: '#8ee67c', ink: '#24720d', glow: 0x6fe05a },
  { name: 'Rare', rate: 12.87, again: 28.7, tint: '#7cc0ff', ink: '#1b5fc0', glow: 0x3f9bff },
  { name: 'Epic', rate: 4, again: 13, tint: '#d7a4ff', ink: '#7a2cc4', glow: 0xa552ff },
  { name: 'Legendary', rate: .1, again: 1, tint: '#ffc44d', ink: '#a35c00', glow: 0xffa21f },
  { name: 'Secret', rate: .03, again: .3, tint: '#ff7a94', ink: '#bd123f', glow: 0xff2450 },
];
// one row per floor, from common to secret: [sword, armor]
const POOL = [
  [['Gnawed Longsword', 'Burrow Leathers'], ['Raider\'s Longsword', 'Raider\'s Hides'], ['Redfang Broadsword', 'Redfang Cuirass'], ['Warlord\'s Edge', 'Warlord\'s Plate'], ['Crimson Oath', 'Crimson Regalia'], ['Nightgnaw', 'Shroud of the Burrow King']],
  [['Cinder Longsword', 'Soot-Stained Apron'], ['Forgehand Longsword', 'Forgehand\'s Apron'], ['Embersteel Broadsword', 'Embersteel Cuirass'], ['Kilnheart\'s Edge', 'Kilnheart\'s Plate'], ['Everflame', 'Everflame Regalia'], ['Heart of the Dead Star', 'Ashborn Armor']],
  [['Frostbitten Longsword', 'Snowdrift Coat'], ['Icewalker\'s Longsword', 'Icewalker\'s Furs'], ['Rimesteel Broadsword', 'Rimesteel Scales'], ['Rimehorn\'s Edge', 'Rimehorn\'s Plate'], ['Winter\'s Crown', 'Winter King\'s Regalia'], ['Absolute Zero', 'Armor of the Long Night']],
  [['Frayed Longsword', 'Threadbare Wraps'], ['Weaver\'s Longsword', 'Weaver\'s Robe'], ['Knotsteel Broadsword', 'Knotsteel Cuirass'], ['Unraveller\'s Edge', 'Unraveller\'s Mantle'], ['Skysplitter', 'Skybound Regalia'], ['The Last Thread', 'The First Thread']],
];
/* Stats come from the guardian's level and the rarity, nothing else. LEVEL is each guardian's level (the same as in ISLES in game.js).
   A Legendary is about as good as the next guardian's Rare, a Secret about as good as its Epic, so gear from an early guardian never outgrows the later floors. */
const LEVEL = [5, 8, 12, 16], MIGHT = [1, 1.15, 1.35, 1.65, 2.1, 2.6], GUARD = [1, 1.07, 1.16, 1.3, 1.5, 1.7];
const stats = (floor, r) => { const l = LEVEL[floor]; return { atk: Math.round((2.25 * l - 1) * MIGHT[r]), def: Math.round((.095 + .012 * l) * GUARD[r] * 100) / 100, hp: Math.round((6 * l - 10) * MIGHT[r]) }; };
const WORTH = [40, 80, 160, 400, 5000, 15000], MORE = [1, 1.5, 2.2, 3]; // coins for a piece you already own
// colors per floor. m metal, g trim, l leather, c cloth, e what glows
const HUE = [
  { m: ['#a08a86', '#b08a88', '#b0605c', '#7a2c30', '#d3bdb8', '#2a1a20'], g: ['#7a5a44', '#a87a4a', '#d8a860', '#f0b452', '#ffc84a', '#a8202e'], l: ['#5e3a30', '#6e3028', '#5a2024', '#401418', '#5a1420', '#1c1014'], c: ['#7a3a30', '#8a2c2c', '#a01c28', '#b0101e', '#c8142a', '#3a0a16'], e: ['#d06a50', '#e0583c', '#ff4a36', '#ff3a30', '#ff5040', '#ff1838'] },
  { m: ['#9a9088', '#b09c88', '#b0805c', '#6a4438', '#d8c6a8', '#2a221e'], g: ['#7a5a3a', '#b0804a', '#e09a40', '#ffae34', '#ffcf50', '#c85a10'], l: ['#4e4038', '#5e4030', '#50301e', '#3a2018', '#6a3414', '#1e1612'], c: ['#6a4a38', '#8a4a24', '#b05018', '#c8480c', '#e8640c', '#3a1a0a'], e: ['#d08a4a', '#f09038', '#ff8a20', '#ff7a18', '#ffa428', '#ff6a08'] },
  { m: ['#a8b4be', '#a8c0d0', '#8cb8dc', '#4a78a8', '#c4d4de', '#141c2c'], g: ['#7c8a96', '#a8b8c4', '#d4e2ec', '#c8e8ff', '#ffe08a', '#3a86b8'], l: ['#58656e', '#4a5e70', '#38506e', '#243a58', '#3a5678', '#0e1520'], c: ['#6a8494', '#4a7c9c', '#2c70ac', '#1c5a9c', '#3aa0e0', '#0c1c38'], e: ['#8ac0d8', '#6cc8f0', '#50ccff', '#3ec4ff', '#7ae4ff', '#28d0ff'] },
  { m: ['#a49cae', '#a896bc', '#9474c0', '#4c3478', '#d2c4d8', '#18121f'], g: ['#8a7480', '#b08ca0', '#e0a0c0', '#f4b4c8', '#ffd070', '#8a2cb0'], l: ['#564a5c', '#4e3c62', '#3e2a5c', '#2a1a44', '#4a2c70', '#120c18'], c: ['#6e5678', '#704690', '#7c30a8', '#6a1c98', '#a83cd8', '#240c38'], e: ['#c08ad0', '#d080f0', '#e060ff', '#ff5fb0', '#ff8ae0', '#c838ff'] },
];
const SRC = ['w2', 'w2', 'w3', 'w4', 'x0', 'x1'], SETS = ['Crimson Warlord set', 'Kilnheart set', 'Rimehorn set', 'Unraveller set'];
const at = (floor, r) => 100 + floor * 6 + r, isDrop = i => i >= 100 && i < 124, W = window.CITY ? CITY.WEAPONS : [], A = window.CITY ? CITY.ARMOR : [];
POOL.forEach((l, f) => l.forEach(([w, a], r) => { const { atk, def, hp } = stats(f, r), cost = Math.round(WORTH[r] * MORE[f]); W[at(f, r)] = { name: w, atk, cost, lvl: 1, drop: 1, floor: f }; A[at(f, r)] = { name: a, def, hp, en: 0, cost, lvl: 1, drop: 1, floor: f }; }));
const SHOP = { w: [0, 0, 1, 2, 2], a: [0, 0, 0, 1, 0, 1, 2] }; // the shops' own gear on the same scale
const rarity = id => { const i = +id.slice(1); return isDrop(i) ? (i - 100) % 6 : (SHOP[id[0]] || [])[i] || 0; };
const odds = (r, again) => RARITY[r][again ? 'again' : 'rate'], roll = (rnd = Math.random, again = false) => { let q = rnd() * 100; for (let r = RARITY.length; r--;) if ((q -= odds(r, again)) < 0) return r; return 0; }; // rarest first
const drop = (floor, rnd = Math.random, again = false) => { const r = roll(rnd, again); return (rnd() < .5 ? 'w' : 'a') + at(floor, r); };
const pool = floor => RARITY.map((q, r) => ({ r, ids: ['w' + at(floor, r), 'a' + at(floor, r)] }));
const item = id => (id[0] === 'w' ? W : A)[+id.slice(1)];
const rate = (r, again) => odds(r, again) + '%', sort = k => (a, b) => (k[b].drop && 1 || 0) - (k[a].drop && 1 || 0) || (k[b].atk || k[b].def || 0) - (k[a].atk || k[a].def || 0) || b - a;

/* ---------- New colors for a model's paint ---------- */
const look = id => { const i = +id.slice(1); if (!isDrop(i)) return null; const r = (i - 100) % 6, f = Math.floor((i - 100) / 6), h = HUE[f]; return { src: id[0] === 'w' ? SRC[r] : 'b' + f, r, glow: h.e[r], col: { m: h.m[r], g: h.g[r], l: h.l[r], c: h.c[r], e: h.e[r] } }; };
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255), step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const table = q => { // every color of the old paint and what it becomes. The fourth number is how much it shines by itself
  const N = 48, out = new Uint8ClampedArray(N * N * N * 4), C = Object.fromEntries(Object.entries(q.col).map(([k, v]) => [k, rgb(v)])), REF = { m: .68, g: .78, l: .46, c: .5, e: .86 }, res = [0, 0, 0];
  const put = (k, w, v) => { if (w <= 0) return; const t = v / REF[k], c = C[k]; for (let i = 0; i < 3; i++) res[i] += w * (t <= 1 ? c[i] * t : c[i] + (1 - c[i]) * Math.min(1, (t - 1) * 1.5)); };
  for (let R = 0; R < N; R++) for (let G = 0; G < N; G++) for (let B = 0; B < N; B++) {
    const r = R / (N - 1), g = G / (N - 1), b = B / (N - 1), v = Math.max(r, g, b), d = v - Math.min(r, g, b), s = v ? d / v : 0; let h = d ? v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4 : 0; h *= 60; res[0] = res[1] = res[2] = 0;
    const lit = h > 170 && h < 215 && v > .93 ? step(.04, .1, s) : 0, col = Math.max(step(.19, .34, s), lit), blue = step(165, 178, h) * (1 - step(240, 250, h)), gold = step(30, 35, h) * (1 - step(58, 66, h)), hide = step(9, 14, h) * (1 - step(30, 35, h)), cloth = Math.max(0, 1 - blue - gold - hide);
    put('m', 1 - col, v); put('g', col * gold, v); put('l', col * hide, v); put('c', col * cloth, v); put('e', col * blue, v);
    const o = (R * N * N + G * N + B) * 4; for (let i = 0; i < 3; i++) out[o + i] = res[i] * 255; out[o + 3] = 255 * col * blue * step(.5, .82, v) * (q.r > 1 ? 1 : .4); } return { N, out }; };
const paint = (img, id, glow = true) => { // the repainted picture as a canvas. With glow, see-through means shining: hero-gear.js reads it that way
  const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const im = x.getImageData(0, 0, c.width, c.height), p = im.data, { N, out } = table(look(id)), k = (N - 1) / 255;
  for (let i = 0; i < p.length; i += 4) { const r = p[i] * k, g = p[i + 1] * k, b = p[i + 2] * k, n = (i >> 2) * 7 % 13 / 13; /* spread the rounding, so that soft shades stay soft */ const o = (Math.min(N - 1, Math.floor(r + n)) * N * N + Math.min(N - 1, Math.floor(g + n)) * N + Math.min(N - 1, Math.floor(b + n))) * 4; p[i] = out[o]; p[i + 1] = out[o + 1]; p[i + 2] = out[o + 2]; if (glow) p[i + 3] = 255 - out[o + 3] * .5; }
  x.putImageData(im, 0, 0); return c; };
const tag = (id, dark) => { const q = RARITY[rarity(id)]; return `<span class="rar" style="color:${dark ? q.tint : q.ink}">${q.name}</span>`; };
return { RARITY, POOL, SETS, LEVEL, stats, SHOP, at, isDrop, rarity, roll, drop, pool, item, rate, sort, look, paint, tag };
})();
