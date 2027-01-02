'use strict';
/* The living forests: where hills, water, trees, animals, jump courses and the hidden cave stand on each floor, and how you move among them.
   flora.js draws the plants and the water. game.js calls plan() when a floor is chosen, build() when it is built, and tick() and frame() while you play.
   Everything is laid out from the direction of the floor's cave (S.den), so a saved game always finds its forest unchanged. */
window.WILDS = (() => {
let T, K; const FL = window.FLORA, TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); }, hyp = Math.hypot;
const JUMP = 7.7, GRAV = 20, DESCENT_GRAVITY = 1.4; // how you jump: about 1.5 metres up and 5 metres far at a run
const LOOKS = [ // grass: usual, sunny, deep. tip: the ends of the blades. leaf: the trees' colours. kinds: which trees grow, more often if listed twice
  { grass: [0x63a32f, 0x92c23c, 0x3f8230], tip: 0xc9e85a, dirt: 0xa98f5e, moss: 0x6f9f35, rock: 0x8b8779, bark: 0x80664d, leaf: [0x4f9a3a, 0x68ad3e, 0x3f8a3c, 0x86b93f], gold: [0xd9c83a, 0xb9cc3e], pine: [0x3f8440, 0x4e9446, 0x38743c], shrub: [0x4f9a3a, 0x72ac3c], fern: [0x4f9f3f, 0x3c8a40], bloom: [0xffffff, 0xffe070, 0xa9c8ff, 0xffb8c8], kinds: ['oak0', 'oak1', 'oak2', 'tall0', 'tall1', 'spruce0', 'spruce1'], tex: 'leaf', fog: 0xbfe3b4, haze: .5, vine: [0x5aa03c, 0x3f8a3a], deep: 0x0f5f5a, pale: 0x62bfa0, fly: [0xfff3b0, 0xffffff, 0x9fd0ff, 0xffb060], beam: .2 },
  { grass: [0xb08f38, 0xd3ac48, 0x8a8a38], tip: 0xf6dc7a, dirt: 0xa8845a, moss: 0xa3923a, rock: 0x84695c, bark: 0x6b4d3c, leaf: [0xd8552f, 0xeb8a35, 0xb63f38, 0xe6b040, 0xc96a2c], gold: [0xf2c23a, 0xf0a030], pine: [0x5f7a3a, 0x7a8238], shrub: [0xd87a35, 0xc9a040], fern: [0xb9923a, 0x9a8a38], bloom: [0xffb25a, 0xff8a5a, 0xfff0c0], kinds: ['oak0', 'oak1', 'oak2', 'tall0', 'tall1', 'oak0', 'spruce0'], tex: 'maple', fog: 0xf6cf9a, haze: .35, vine: [0xc8702f, 0xb98a35], deep: 0x2f5a58, pale: 0x9fb48a, fly: [0xffd070, 0xff9a50], beam: .17 },
  { grass: [0x9cc4b8, 0xc6ded8, 0x76aaa2], tip: 0xf6ffff, dirt: 0xa9bcc4, moss: 0xe6f1f5, rock: 0x7f9db5, bark: 0x6b5a50, leaf: [0xd4f2f6, 0xf0ffff, 0xb4e0ec], gold: [0xffffff, 0xd8f6ff], pine: [0xa8d0d0, 0xc4e6e8, 0x8cbabc], shrub: [0xd6ecec, 0xb4d8d8], fern: [0xa6d0c8, 0xc8e4e0], bloom: [0xffffff, 0xbfe0ff, 0xd8c8ff], kinds: ['spruce0', 'spruce1', 'spruce1', 'spruce0', 'tall0', 'oak1'], tex: 'leaf', snow: 1, fog: 0xdde6f0, haze: .2, vine: [0xc8ecec, 0xa4d4dc], deep: 0x2a6a92, pale: 0xa6dcea, fly: [0xffffff, 0xbfe6ff], beam: .12 },
  { grass: [0x2f8478, 0x57a88c, 0x3a5f8c], tip: 0x9ff2d2, dirt: 0x8a7a88, moss: 0x3f9a86, rock: 0x4d5674, bark: 0x6d5570, leaf: [0xe46a8e, 0xf0a0a8, 0xd05a9a, 0x9a78d8], gold: [0x7fe0d0, 0xa8f0e0], pine: [0x3a7f8c, 0x35688c], shrub: [0x5fc0b0, 0xd070a0], fern: [0x3fa890, 0x4f88b0], bloom: [0xff9ec0, 0xc9b0ff, 0xffffff, 0x8ff0ff], kinds: ['oak0', 'oak1', 'oak2', 'tall0', 'tall1', 'oak2', 'spruce0'], tex: 'bloom', fog: 0x8f7f9f, haze: .2, vine: [0x4fb8a0, 0x5a9ac0], deep: 0x1f3f7a, pale: 0x6fc0d0, fly: [0x8ff6ff, 0xff9ee0, 0xc8a0ff], beam: .24 },
];
if (FL.HUES) LOOKS.forEach((q, i) => Object.assign(q, FL.HUES[i])); // the plants' own colours and kinds, see flora.js
const GIANT = 1.55; // how much bigger the ancient tree is than its model
let L = null, key = '', fld = null, root = null, crowds = [], moving = [], decks = [], trials = [], stems = [], critters = [], grid = new Map(), shown = true, night = 0, air = 0, soft = 1;

/* ---------- The lay of the land ---------- */
const local = (b, x, z) => { const dx = x - b.x, dz = z - b.z; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; }; // [sideways, in front]
const world = (b, a, f) => [b.x + a * b.c + f * b.s, b.z - a * b.s + f * b.c];
const bluff = (x, z, face, kind, h, w, more = {}) => Object.assign({ x, z, face, s: Math.sin(face), c: Math.cos(face), kind, h, w }, more);
const lip = (b, a) => 4.6 * Math.min(1.25, (a / b.w) ** 2) + Math.sin(a * .9 + b.x) * .35 * smooth((Math.abs(a) - 3) / 3); // the rock wall curves forward at both ends
const brow = (b, a) => b.h * smooth(1 - (Math.abs(a) - b.w * .55) / (b.w * 1.2)) * (1 + .1 * Math.sin(a * .45 + b.z)); // height of the wall above its foot, b.y
const LAY = window.LAND, shore = LAY.shore;
const course = (pts, w, l0, l1, bend = 0, ph = 0, still = -99) => { // a stream through these points, sampled every metre and a half
  const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), out = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], n = Math.max(2, Math.ceil(hyp(c[0] - b[0], c[1] - b[1]) / 1.5)); for (let k = 0; k < n; k++) out.push([cat(a[0], b[0], c[0], d[0], k / n), cat(a[1], b[1], c[1], d[1], k / n)]); } out.push(pts[pts.length - 1].slice());
  const n = out.length, off = out.map((q, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(n - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, k = bend * smooth((Math.min(i, n - 1 - i) - 6) / 18) * smooth((Math.abs(i / n - still) * n - 9) / 14) * (Math.sin(i * .115 + ph) + .45 * Math.sin(i * .27 + ph * 2)); return [q[0] - (b[1] - a[1]) / l * k, q[1] + (b[0] - a[0]) / l * k]; }); // it winds, but runs straight under the bridge
  return { w, p: off.map((q, i) => [q[0], q[1], lerp(l0, l1, i / (out.length - 1)), w * (1 + .22 * Math.sin(i * .31))]) }; };
const pool = (x, z, r, lv, dp, r0, more) => { const a = r0(6), c = r0(1, .3), s = Math.sqrt(1 - c * c); return Object.assign({ x, z, r, lv, dp, ph: a, ca: a > 3 ? -c : c, sa: s }, more); }; // ca, sa: which way its bays point
const LOW = [-12, -8, -10, -9]; // how deep the lake of each floor lies below the place where you arrive
/* Places of interest. SITES (sites.js) says what there is and how wide it is, this says where such a thing belongs. up: how far it should stand out of the land. road, shore: metres to the next road or lake it likes best. look: it wants to be seen from where you arrive */
const FIT = [[/tower|beacon|spire/, { up: 9, look: 1 }], [/circle|stones|menhir|cairn|barrow|monolith/, { up: 5 }], [/keep|castle|abbey|fort|temple/, { up: 4, look: 1, road: 40 }], [/jetty|pier|dock/, { jetty: 1 }], [/farm|cottage|village|mill|barn/, { road: 26, shore: 60 }], [/shrine|pillars|arch|obelisk|statue/, { up: 3 }], [/ruin|chapel|well/, { road: 20, look: 1 }]], fitOf = k => (FIT.find(f => f[0].test(k)) || [0, { road: 40 }])[1];
const STAND = [['watchtower', 7.5, 1, 1], ['circle', 9, 1, 1], ['ruin', 10, 2, 1], ['pillars', 4, 1, 0], ['farm', 14, 1, 1], ['camp', 4, 1, 0], ['wall', 7, 2, 0], ['cart', 2, 1, 0]].map(([kind, r, weight, big]) => ({ kind, r, weight, big: !!big, hill: kind === 'watchtower', road: /wall|cart/.test(kind) })); // until sites.js is there
const along = z => { const F = K.F; return F.x + K.roadX(z); };
const plan = () => {
  const i = K.S.isle, R = K.R, F = K.F, M = K.MOUTH, C = K.CAMP, k = [i, R, M.x.toFixed(1), M.z.toFixed(1)].join(); if (k === key && L) return L; key = k; fld = null; grid.clear(); L = null;
  const den = Math.atan2(M.z - F.z, M.x - F.x), city = K.joined(), fwd = city ? 1 : -1, A = city ? [0, 178] : [C.x, C.z - 6], low = LOW[i]; let best = null, bestS = -1e9;
  for (let go = 0; go < 60 && bestS < 0; go++) { // tries layouts until everything has room
    const r = FL.seeded(i * 31.7 + den * 10.13 + 2 + go * 5.77), keep = [[M.x, M.z, 26], [C.x, C.z, 22]]; let bad = 0; const q = { isle: i, bluffs: [], ponds: [], streams: [], small: [], trees: [], keep, den };
    const polar = (a, d) => [F.x + Math.cos(a) * d, F.z + Math.sin(a) * d], room = (x, z, rad, road = 5) => { let s = 9; keep.forEach(o => { s = Math.min(s, hyp(x - o[0], z - o[1]) - o[2] - rad); }); s = Math.min(s, K.roadD(x, z) - rad - road, K.inland(x, z) - Math.min(rad, 16)); if (city) s = Math.min(s, hyp(x, z) - 224 - rad); return s; };
    const find = (f, rad, road, tries = 90) => { let b = null, bs = -1e9; for (let n = 0; n < tries; n++) { const p = f(), s = room(p[0], p[1], rad, road); if (s > bs) { bs = s; b = p; } if (s >= 0) break; } bad += Math.min(0, bs); keep.push([b[0], b[1], rad]); return b; };
    // where you arrive you look down on the lake. The great waterfall feeds it from the other side of the road, and the high tor stands behind it all
    const sd = M.x - F.x > 0 ? -1 : 1, rl = r(43, 37), lake = find(() => [along(A[1] + fwd * 200) - sd * r(108, 58), A[1] + fwd * r(255, 165)], rl + 12, 5), W = find(() => [F.x + sd * r(.62, .36) * R, lake[1] + r(80, -80)], 38, 14); let zc = lerp(W[1], lake[1], .5) + r(12, -12); if (city) zc = Math.max(zc, 290); if (Math.abs(zc - C.z) < 40) zc = C.z + fwd * 44; const X = [along(zc), zc], face = Math.atan2(X[0] - W[0], X[1] - W[1]);
    const main = bluff(W[0], W[1], face, 'fall', 18, 22, { y: low + [8.5, 7, 10, 8][i], main: 1 }); q.bluffs.push(main); const p1 = pool(W[0] + main.s * 14, W[1] + main.c * 14, 13, main.y - .15, 1.3, r, { main: 1 }), p2 = pool(lake[0], lake[1], rl, low, 1.15, r, { lake: 1 }); q.ponds.push(p1, p2);
    const mid = (a, b, j) => [lerp(a[0], b[0], .5) + r(j, -j), lerp(a[1], b[1], .5) + r(j, -j)], s1 = course([[p1.x, p1.z], mid([p1.x, p1.z], X, 14), [X[0] + sd * 10, X[1]], X, [X[0] - sd * 10, X[1]], mid(X, lake, 8), lake], 2.3, p1.lv, p2.lv, 8, r(6), hyp(X[0] - p1.x, X[1] - p1.z) / (hyp(X[0] - p1.x, X[1] - p1.z) + hyp(X[0] - lake[0], X[1] - lake[1]))); q.streams.push(s1); q.cross = X;
    let la = Math.atan2(lake[1] - F.z, lake[0] - F.x); if (Math.abs(Math.atan2(Math.sin(la - den), Math.cos(la - den))) < .5) la += Math.sin(la - den) > 0 ? .3 : -.3; const rim = polar(la, K.edge(la) + 2.5); q.rim = [rim, la]; const s2 = course([lake, mid(lake, rim, 12), polar(la, K.edge(la) - 9), rim], 2.6, p2.lv, p2.lv - 1.6, 7, r(6)); q.streams.push(s2);
    [s1, s2].forEach(s => s.p.forEach((o, n) => { if (hyp(o[0] - M.x, o[1] - M.z) < 32) bad -= 1; if (hyp(o[0] - C.x, o[1] - C.z) < 24) bad -= 1; if (n % 5 === 0) keep.push([o[0], o[1], 6]); })); if (Math.abs(X[1] - s2.p[0][1]) > 0) s2.p.forEach(o => { if (K.roadD(o[0], o[1]) < 9) bad -= 1; });
    const tor = find(() => [along(A[1] + fwd * 380) + sd * r(120, -120), A[1] + fwd * r(470, 340)], 58, -30); q.tor = [tor[0], tor[1], 100, [46, 38, 62, 48][i]];
    // the rock walls near the edge all look alike. One of them hides the cave, behind falling water or hanging vines
    const veil = r() < .5 ? 'fall' : 'vine', edgeWall = (a, kind, more) => { const d = K.edge(a) - 15, [x, z] = polar(a, d); return bluff(x, z, Math.atan2(-Math.cos(a), -Math.sin(a)), kind, 9.5, 14, Object.assign({ y: Math.round(low + r(17, 7)) }, more)); }, cave = edgeWall(den, veil, { cave: 1 }); Object.assign(cave, { x: M.x, z: M.z, face: M.face, s: Math.sin(M.face), c: Math.cos(M.face) }); q.bluffs.push(cave);
    ['fall', 'vine', 'vine', veil, 'vine', 'fall', 'vine'].forEach(kind => { let b = null, bs = -1e9; for (let n = 0; n < 60; n++) { const a = r(TAU), [x, z] = polar(a, K.edge(a) - 15), s = room(x, z, 24, 6); if (s > bs) { bs = s; b = a; } if (s >= 0) break; } if (bs > -4) { const w = edgeWall(b, kind); q.bluffs.push(w); keep.push([w.x, w.z, 24]); } else bad -= .2; });
    q.bluffs.filter(b => b.kind === 'fall' && b !== main).forEach(b => { q.ponds.push(pool(b.x + b.s * 7.6, b.z + b.c * 7.6, 7, b.y - .15, .75, r)); });
    for (let n = 0; n < 8; n++) { const o = find(() => polar(r(TAU), Math.sqrt(r()) * R * .85), 14, 4, 60); q.ponds.push(pool(o[0], o[1], r(8.5, 5), low + r(13, 5), .9, r)); }
    q.seed = r(1000); if (bad > bestS) { bestS = bad; best = q; }
  }
  const q = L = best; q.fit = bestS; q.R = R; q.F = F; q.inland = K.inland; q.view = [A, [q.ponds[1].x, q.ponds[1].z, low + .6]]; const r = FL.seeded(q.seed + 71), lake = q.ponds[1];
  { const s = q.streams[0], X = q.cross; let b = 0, bd = 1e9; s.p.forEach((p, k) => { const d = hyp(p[0] - X[0], p[1] - X[1]); if (d < bd) { bd = d; b = k; } }); const z = X[1], dx = K.roadX(z + 1) - K.roadX(z - 1), a = Math.atan2(dx, 2); q.bridge = { x: X[0], z, s: Math.sin(a), c: Math.cos(a), a, len: 6.9, w: 2.35, lv: s.p[b][2] }; }
  // the main road: down from where you arrive, over the bridge, and up again to the far end
  const Z0 = F.z + K.ROAD[0], Z1 = F.z + K.ROAD[1], zb = q.bridge.z, yb = q.bridge.lv + .5, here = city ? .4 : low + [0, 16, 18, 17][i], there = low + r(24, 15), ends = city ? [here, there] : [there, here], prof = [[Z0, ends[0]], [lerp(Z0, zb, .5), lerp(ends[0], yb, .5) + r(3, 0)], [zb - 14, yb], [zb + 14, yb], [lerp(zb, Z1, .5), lerp(ends[1], yb, .5) + r(3, 0)], [Z1, ends[1]]];
  q.road = []; for (let z = Z0; z <= Z1; z += 2.4) { let n = 0; while (n < prof.length - 2 && z > prof[n + 1][0]) n++; const [a, b] = [prof[n], prof[n + 1]]; q.road.push([along(z), z, lerp(a[1], b[1], smooth((z - a[0]) / (b[0] - a[0] || 1)))]); }
  q.flats = city ? [] : [[C.x, C.z, 17, here]]; q.camp = here; q.town = city ? townSide : null; const E = q.E = LAY.coarse(q);
  // what stands where: the ancient tree and the sky stones first, then the places of interest
  const keep = q.keep = q.keep.filter(o => o[2] !== 58), clear = (x, z, rad, road) => { let s = K.inland(x, z) - rad - 7; if (s < 0) return s; keep.forEach(o => { s = Math.min(s, hyp(x - o[0], z - o[1]) - o[2] - rad); }); s = Math.min(s, K.roadD(x, z) - rad - road, -Math.max(shore(lake, x, z), shore(q.ponds[0], x, z)) - rad); if (city) s = Math.min(s, hyp(x, z) - 226 - rad); return s; };
  const eyeY = LAY.peek(E, A[0], A[1]) + 1.7, seenAt = (x, z, h) => LAY.sees(E, A[0], A[1], eyeY, x, z, h) > 0, pads = q.pads = [];
  const seek = (rad, w, n = 240) => { let b = null, bs = -1e9; for (let k = 0; k < n; k++) { const a = r(TAU), d = Math.sqrt(r()) * R * .92, x = F.x + Math.cos(a) * d, z = F.z + Math.sin(a) * d; if (clear(x, z, rad, 2.5) < 0) continue; const p = LAY.place(E, x, z, rad); let v = -p.slope * 14 + r(1.5); if (w.up) v += Math.min(p.up, w.up) * .9; if (w.road) v -= Math.min(40, Math.abs(K.roadD(x, z) - rad - w.road)) * .09; if (w.shore) v -= Math.min(60, Math.abs(-shore(lake, x, z) - rad - w.shore)) * .09; if (w.look && v > bs - 4 && seenAt(x, z, p.h + 7)) v += 4; if (w.near) v -= hyp(x - w.near[0], z - w.near[1]) * .03; if (w.apart) { let m = 110; q.sites.forEach(o => { m = Math.min(m, hyp(x - o.x, z - o.z)); }); v += m * .055; } if (v > bs) { bs = v; b = [x, z, p.h]; } } return b; };
  const top = (() => { let b = [q.tor[0], q.tor[1], -1e9]; for (let y = -34; y <= 34; y += 4) for (let x = -34; x <= 34; x += 4) { const h = LAY.peek(E, q.tor[0] + x, q.tor[1] + y); if (h > b[2] && K.roadD(q.tor[0] + x, q.tor[1] + y) > 14 && K.inland(q.tor[0] + x, q.tor[1] + y) > 24) b = [q.tor[0] + x, q.tor[1] + y, h]; } return b; })();
  const got = (rad, w, soft) => { const p = seek(rad, w) || seek(rad * .7, {}, 900) || [q.tor[0] + 60, q.tor[1], 0]; keep.push([p[0], p[1], rad + 6]); pads.push([p[0], p[1], rad, p[2], soft]); return p; }; keep.push([top[0], top[1], 17]); q.oak = got(14, { up: 4, look: 1, near: [lake.x, lake.z] }, 9); q.high = got(12, { up: 7, near: q.tor }, 9);
  { const z = city ? Z1 - 16 : Z0 + 16, s = K.roadX(z + 1) - K.roadX(z - 1), e = r() < .5 ? 1 : -1, x = along(z) + e * 6.4; q.far = { x, z: z - e * s * 3.2 }; keep.push([x, q.far.z, 7]); pads.push([x, q.far.z, 3.4, LAY.peek(E, along(z), z), 5]); } // the second waystone, at the other end of the road
  const all = window.SITES ? SITES.LIST(i) : STAND, list = all.filter(s => !s.road && s.kind !== 'sign' && !/bridge/.test(s.kind)), many = 20; q.sites = []; const used = {}, set = (s, p, face, more) => { q.sites.push(Object.assign({ kind: s.kind, x: p[0], z: p[1], y: p[2], face, seed: Math.floor(r(1e6)), r: s.r }, more)); used[s.kind] = (used[s.kind] || 0) + 1; }, faceTo = (x, z, X, Z) => Math.atan2(X - x, Z - z);
  if (list.length) { const l = list.filter(s => s.hill || fitOf(s.kind).up >= 9), s = l.length ? l[Math.floor(r(l.length)) % l.length] : list[0]; pads.push([top[0], top[1], Math.min(s.r, 12) + 1.5, top[2] - .8, 8]); set(s, [top[0], top[1], top[2] - .8], faceTo(top[0], top[1], A[0], A[1]), { tor: 1 });
    for (let n = 1; n < many; n++) { let s = null, bs = 1e9; list.forEach(o => { const v = ((used[o.kind] || 0) + r(.8)) / (o.weight || 1) * (o.big ? .6 : 1); if (v < bs) { bs = v; s = o; } }); const w = fitOf(s.kind);
      if (s.water || w.jetty) { let b = null, bs = -1e9; for (let k = 0; k < 40; k++) { const a = r(TAU), c = Math.cos(a), e = Math.sin(a); let d = lake.r * 1.4; while (shore(lake, lake.x + c * d, lake.z + e * d) < -.4) d -= .4; const x = lake.x + c * d, z = lake.z + e * d; let v = r(2) - Math.min(60, K.roadD(x, z)) * .04; keep.forEach(o => { if (o[2] === 6 && hyp(x - o[0], z - o[1]) < 16) v -= 20; if (o[2] > 6 && hyp(x - o[0], z - o[1]) < o[2] - 8 && hyp(o[0] - lake.x, o[1] - lake.z) > 1) v -= 9; }); if (v > bs) { bs = v; b = [x, z, lake.lv + .35, Math.atan2(-c, -e)]; } } set(s, b, b[3], { lv: lake.lv, water: 1 }); keep.push([b[0], b[1], s.r + 8]); used[s.kind] += 3; continue; }
      const p = seek(s.r + 1, Object.assign({ apart: 1 }, w), 200); if (!p) { used[s.kind] = (used[s.kind] || 0) + .5; continue; } keep.push([p[0], p[1], s.r + 30]); pads.push([p[0], p[1], s.r + 1, p[2], 7]); const z = clamp(p[1], Z0, Z1); set(s, p, faceTo(p[0], p[1], along(z), z), { big: s.big }); } }
  // trails to all of them, and to the pool under the waterfall and the shore of the lake
  const p1 = q.ponds[0], b0 = q.bluffs[0], a0 = Math.atan2(F.x - lake.x, F.z - lake.z), goals = [...q.sites.map(s => [s.x + Math.sin(s.face) * (s.water ? -4 : 0), s.z + Math.cos(s.face) * (s.water ? -4 : 0), s.r, s.water ? null : s.y]), [q.oak[0], q.oak[1], 12, q.oak[2]], [q.high[0], q.high[1], 11, q.high[2]], [p1.x + b0.s * 16 + b0.c * 5, p1.z + b0.c * 16 - b0.s * 5, 3, null], (() => { let d = lake.r; while (shore(lake, lake.x + Math.sin(a0) * d, lake.z + Math.cos(a0) * d) > -4) d += 1; return [lake.x + Math.sin(a0) * d, lake.z + Math.cos(a0) * d, 3, null]; })()].map(g => { const d = K.roadD(g[0], g[1]); return Object.assign(g, { d }); }).sort((a, b) => a.d - b.d);
  const shut = (x, z) => { if (K.inland(x, z) < 11 || (city && hyp(x, z) < 226)) return 1; for (const p of q.ponds) if (shore(p, x, z) > -2.5) return 1; for (const b of q.bluffs) { const [a, f] = local(b, x, z); if (Math.abs(a) < b.w * 1.3 && f < lip(b, a) + 3 && f > -34) return 1; } for (const s of q.streams) for (let k = 0; k < s.p.length; k += 3) { const o = s.p[k]; if (hyp(o[0] - x, o[1] - z) < o[3] + 3) return hyp(x - q.cross[0], z - q.cross[1]) < 12 ? 1 : 12; } return 0; };
  const rd = LAY.level(q.road.map(p => [p[0], p[1], Math.abs(p[1] - zb) < 12 ? yb : LAY.peek(E, p[0], p[1])]), null, null, 16); q.road = rd; q.paths = [{ p: rd, w: 2.1, main: 1 }]; const joinY = (x, z) => { let b = null, bd = 9; q.paths.forEach(o => o.p.forEach(p => { const d = hyp(p[0] - x, p[1] - z); if (d < bd) { bd = d; b = p; } })); return b && b[2]; };
  const ways = LAY.trails(q, E, goals.map(g => [g[0], g[1], g[2]]), shut); ways.forEach(p => { const e = p[p.length - 1], g = goals.find(g => hyp(g[0] - e[0], g[1] - e[1]) < .1); q.paths.push({ p: LAY.level(p, joinY(p[0][0], p[0][1]), g && g[3] !== null && g[3] !== undefined ? g[3] : null, 9), w: 1.15 }); });
  // signposts where trails leave the road, and small things people left beside the ways
  const free = (x, z, rad) => { if (K.inland(x, z) < rad + 6 || (city && hyp(x, z) < 226 + rad) || hyp(x - C.x, z - C.z) < 20 + rad) return false; for (const s of q.sites) if (hyp(x - s.x, z - s.z) < s.r + rad + 3) return false; for (const o of [[q.oak, 14], [q.high, 15], [q.cross, 14], [[q.far.x, q.far.z], 7], [[M.x, M.z], 26]]) if (hyp(x - o[0][0], z - o[0][1]) < o[1] + rad) return false; for (const p of q.ponds) if (shore(p, x, z) > -rad - 2) return false; for (const s of q.streams) for (let k = 0; k < s.p.length; k += 3) if (hyp(s.p[k][0] - x, s.p[k][1] - z) < s.p[k][3] + rad + 2) return false; for (const b of q.bluffs) { const [a, f] = local(b, x, z); if (Math.abs(a) < b.w * 1.4 + rad && f < 14 && f > -32) return false; } return true; }, offD = (x, z) => { let b = 99; q.paths.forEach(({ p, w }) => { for (let k = 0; k < p.length; k++) { const d = hyp(p[k][0] - x, p[k][1] - z) - w; if (d < b) b = d; } }); return b; };
  const sign = all.find(s => s.kind === 'sign'), road = all.filter(s => s.road && s.kind !== 'sign'); q.forks = []; q.paths.slice(1).forEach(({ p }) => { if (p.length < 14) return; const n = 3, dx = p[n][0] - p[0][0], dz = p[n][1] - p[0][1], l = hyp(dx, dz) || 1; for (const e of [1, -1]) { const x = p[0][0] + dx / l * 4.4 + e * dz / l * 2.6, z = p[0][1] + dz / l * 4.4 - e * dx / l * 2.6; if (offD(x, z) < .5 || !free(x, z, .6)) continue; q.forks.push([x, z]); if (sign) set(sign, [x, z, LAY.peek(E, x, z)], Math.atan2(p[0][0] - x, p[0][1] - z), { small: 1 }); return; } });
  if (road.length) q.paths.forEach(({ p, w, main }) => { let next = r(14, 6); for (let k = 3; k < p.length - 4; k++) { if ((next -= 2.4) > 0) continue; next = r(main ? 34 : 60, main ? 17 : 30); let s = null, bs = 1e9; road.forEach(o => { const v = ((used[o.kind] || 0) + r(2.2)) / (o.weight || 1); if (v < bs) { bs = v; s = o; } }); const dx = p[k + 1][0] - p[k - 1][0], dz = p[k + 1][1] - p[k - 1][1], l = hyp(dx, dz) || 1, e = r() < .5 ? 1 : -1, long = s.r > 5, d = w + (long ? 1.7 : s.r + .9) + r(.8), x = p[k][0] + e * dz / l * d, z = p[k][1] - e * dx / l * d; if (offD(x, z) < (long ? 1.2 : s.r * .7 + .3) || !free(x, z, Math.min(s.r, 3)) || (long && LAY.place(E, x, z, 6).slope > .42) || LAY.place(E, x, z, 2).slope > .5) { next = 5; continue; } if (long && offD(x + dx / l * 5, z + dz / l * 5) < .7 | offD(x - dx / l * 5, z - dz / l * 5) < .7) { next = 5; continue; } if (q.sites.some(o => o.small && hyp(o.x - x, o.z - z) < o.r + s.r + 2)) continue;
    set(s, [x, z, LAY.peek(E, x, z)], Math.atan2(-e * dz, e * dx), { small: 1 }); } });
  q.bins = new Map(); q.streams.forEach(s => s.p.forEach((p, k) => { const id = Math.floor(p[0] / 8) * 1000 + Math.floor(p[1] / 8); if (!q.bins.has(id)) q.bins.set(id, []); q.bins.get(id).push([s, k]); })); return L;
};
const townSide = (x, z) => { // the city is built once, so the land next to it is the same in every game
  const C = K.CAMP, d = hyp(x, z), n = K.noise(x * .05 + 9, z * .05 + 9) * .62 + K.noise(x * .13, z * .13) * .2, w = n * K.ISLES[0].bump * .4 * smooth((hyp(x - C.x, z - C.z) - 11) / 34) * lerp(.22, 1, smooth((K.roadD(x, z) - 3) / 22)); if (d >= 212) return w; const k = smooth((d - 175) / 19) * Math.max(smooth(K.inland(x, z) / 10), smooth((d - 196) / 18)); return k >= 1 ? w : lerp(K.city(x, z), w, k); };
const hollow = (b, x, z) => { if (!b.cave) return 1; const [a, f] = local(b, x, z); return f < -13 ? 1 : Math.max(smooth((Math.abs(a) - 3.7) / 1.3), smooth((-f - 10) / 1.6)); }; // the passage behind the cave's way in
const ground = () => { // the finished ground. Made when it is first needed, because the plans of other floors are asked for as well
  if (fld || !L) return fld; const q = L; fld = LAY.survey(q, q.E, q.paths, q.pads, lip, brow, hollow); if (q.town) { const { n, x0, z0, H } = fld; for (let j = 0; j < n; j++) { const z = z0 + j; if (z > 228) break; for (let i = 0; i < n; i++) { const x = x0 + i, d = hyp(x, z); if (d < 228) { const o = j * n + i, k = smooth((d - 200) / 26); H[o] = lerp(townSide(x, z), H[o], k); } } } } return fld; };
const river = (x, z) => { // [how far inside the stream, its water level]
  let b = -99, lv = 0; const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) { const l = L.bins.get((i + p) * 1000 + j + q); if (l) for (const [s, k] of l) { const o = s.p[k], d = o[3] - hyp(x - o[0], z - o[1]); if (d > b) { b = d; lv = o[2]; } } } return [b, lv]; };
const spotOf = (x, z) => { const i = Math.round(x - fld.x0), j = Math.round(z - fld.z0); return i < 0 || j < 0 || i >= fld.n || j >= fld.n ? -1 : j * fld.n + i; };
const read = (A, x, z, out) => { const { n, x0, z0 } = fld, u = x - x0, v = z - z0, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return out; const a = u - i, b = v - j, o = j * n + i; return (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + n] * (1 - a) + A[o + n + 1] * a) * b; };
const wetAt = (x, z) => { if (fld) { const o = spotOf(x, z); return o < 0 ? [-99, 0] : [read(fld.wet, x, z, -99), fld.level[o]]; } let b = river(x, z), q = b[0], lv = b[1]; for (const p of L.ponds) { const d = shore(p, x, z); if (d > q) { q = d; lv = p.lv; } } return [q, lv]; };
const trailD = (x, z) => { if (!L || !L.paths) return 99; if (fld) return read(fld.path, x, z, 99) + 2.1; let b = 99; for (const { p, w } of L.paths) for (const o of p) { const d = hyp(o[0] - x, o[1] - z) - w; if (d < b) b = d; } return b + 2.1; }; // metres to the middle of the next road or trail, counted as if all were as wide as the main road
const open = (x, z, pad = 1.5) => { // dry, level ground with nothing special on it
  if (!L) return true; if (wetAt(x, z)[0] > -pad) return false; for (const b of L.bluffs) { const [a, f] = local(b, x, z); if (Math.abs(a) < b.w * 1.4 + pad && f < lip(b, a) + 1.5 + pad && f > -30) return false; } for (const s of L.sites) if (hyp(x - s.x, z - s.z) < (s.small ? s.r * .8 : s.r + 1) + pad) return false; return hyp(x - L.oak[0], z - L.oak[1]) > 10 + pad && hyp(x - L.high[0], z - L.high[1]) > 12.5 + pad; };
const slope = (x, z) => LAY.place(L.E, x, z, 2.5).slope, haunts = (x, z) => L.sites.filter(s => { if (s.small || s.water) return false; const d = hyp(s.x - x, s.z - z); return d > 34 && d < 118; }); // how steep it is here, and the places near enough for enemies to gather at
const steepAt = (x, z) => { const e = 1; return hyp((read(fld.H, x + e, z, 0) - read(fld.H, x - e, z, 0)) / 2 / e, (read(fld.H, x, z + e, 0) - read(fld.H, x, z - e, 0)) / 2 / e); };
const bridgeTop = (x, z) => { const b = L.bridge, dx = x - b.x, dz = z - b.z, a = dx * b.c - dz * b.s, f = dx * b.s + dz * b.c; if (Math.abs(a) > b.w || Math.abs(f) > b.len) return -99; return b.lv + .34 + 1.02 * Math.cos(f / b.len * Math.PI / 2) ** .8; };
const sample = (x, z) => read(fld.H, x, z, null);
const at = (x, z, raw) => { if (!L || (K.joined() && x * x + z * z < 30625)) return raw(x, z); ground(); const h = sample(x, z); return h === null ? 0 : Math.max(h, bridgeTop(x, z)); };

/* ---------- Painting the ground, and the two pictures the grass reads: how high and what colour ---------- */
const N2 = 1024; const hues = () => LOOKS[L.isle], PN = LAY.pn;
const OLD = {}; const soil = shade => { OLD.a = OLD.a || new T.Color(); OLD.b = OLD.b || new T.Color(); // the first floor starts out in the colours of the city's meadow
  const Q = hues(), col = Q.grass.map(FL.rgb), dirt = FL.rgb(Q.dirt), rock = FL.rgb(Q.rock), I = K.ISLES[L.isle], px = new Uint8Array(N2 * N2 * 4), ct = new Uint8Array(N2 * N2 * 4), { n, H, path, wet: wa, S, x0, z0 } = fld, city = K.joined(), k = L.isle === 2 ? .82 : .62, den = L.bluffs.find(b => b.cave), us = (n - 1) / N2, F = K.F, reach = K.R + 2, by = v => v < 0 ? 0 : v > 1 ? 255 : v * 255; fld.cover = fld.cover || new Uint8Array(n * n);
  const near = (A, o, a, b) => (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + n] * (1 - a) + A[o + n + 1] * a) * b, litter = fld.cover;
  for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++) { const u = (i + .5) * us, v = (j + .5) * us, x = x0 + u, z = z0 + v, fx = x - F.x, fz = z - F.z; if (fx * fx + fz * fz > reach * reach) continue; const o = j * N2 + i, iu = u | 0, iv = v | 0, a0 = u - iu, b0 = v - iv, q0 = Math.min(iv, n - 2) * n + Math.min(iu, n - 2); if (!fld.land[q0]) continue; const dl = (o & 1) && i ? soil.dl : (soil.dl = K.inland(x, z));
    const h = near(H, q0, a0, b0), sx = H[q0 + 1] - H[q0], sz = H[q0 + n] - H[q0], sl = Math.sqrt(sx * sx + sz * sz), a = PN(x * .035 + 60, z * .035) * .5 + .5, b = PN(x * .16, z * .16 + 40) * .5 + .5, t = smooth((a - .3) / .45), e = smooth((PN(x * .02, z * .02 + 90) * .5) / .3), w = b * .3 + .85;
    let r = lerp(lerp(col[0][0], col[1][0], t), col[2][0], e * .8) * w, g = lerp(lerp(col[0][1], col[1][1], t), col[2][1], e * .8) * w, l = lerp(lerp(col[0][2], col[1][2], t), col[2][2], e * .8) * w, d = 1; const hc = city ? Math.sqrt(x * x + z * z) : 999, p = near(path, q0, a0, b0) + (b - .5) * 1.1, camp = city ? 99 : Math.sqrt((x - K.CAMP.x) ** 2 + (z - K.CAMP.z) ** 2) + (b - .5) * 2, nc = city ? 1 - smooth((hc - 184) / 24) : 0;
    const way = Math.max(smooth((lerp(.15, 1.2, nc) - p) / 1.3), smooth((8.5 - camp) / 3)), q = near(wa, q0, a0, b0), wet = smooth((q + 1) / 1.6), mix = (c, m) => { r = lerp(r, c[0], m); g = lerp(g, c[1], m); l = lerp(l, c[2], m); }; if (nc > 0) { const c = OLD.a.set(I.ground).lerp(OLD.b.set(I.high), clamp(h / I.bump * 1.2) * .8).multiplyScalar(.72 / k * (.92 + b * .16)); mix([c.r, c.g, c.b], nc); }
    const li = near(litter, q0, a0, b0) / 255; mix(dirt, way * .8); if (way < 1) mix([dirt[0] * .6, dirt[1] * .62, dirt[2] * .5], li * .45); d *= 1 - way; d *= 1 - smooth((q + .55) / .6); mix([dirt[0] * .55, dirt[1] * .62, dirt[2] * .6], wet * .85); const st = smooth((sl - .78) / .4); mix(rock, st * .8); d *= (1 - st) * (1 - li * .53) * smooth((dl - .5) / 1); if (city) d *= smooth((hc - 170 - b * 6) / 11);
    let s = 1 - shade[o] * .54, cave = 0; if (den) { const dx = x - den.x, dz = z - den.z; if (dx * dx + dz * dz < 400) { const [da, df] = local(den, x, z); if (df > -12 && df < 11 && Math.abs(da) < 4) { const m = smooth((lerp(2.5, 1.2, clamp(df / 9)) + (b - .5) * 1.3 - Math.abs(da)) / .8) * smooth((10 - df) / 5); if (q < 0) mix(dirt, m * .8); d *= 1 - m; cave = m; if (df < 0) d = 0; s *= lerp(.1, 1, smooth((df + 3.6) / 4)); } } }
    const f = k * s, y = o * 4, dd = clamp(d); px[y] = Math.sqrt(clamp(r * f)) * 255; px[y + 1] = Math.sqrt(clamp(g * f)) * 255; px[y + 2] = Math.sqrt(clamp(l * f)) * 255; px[y + 3] = dd * 255; ct[y] = by(Math.max(way, cave)); ct[y + 1] = by(Math.max(li, shade[o] * .5)); ct[y + 2] = by(smooth((q + 2.2) / 2.4)); ct[y + 3] = dd * 255; }
  // The moat banks are city meshes outside the island's planting mask.
  // Paint into the same world-space texture so wind, light and all grass
  // detail rings continue across the seam without an extra draw.
  if(city){
    const step=n*fld.g/N2;
    for(let j=0;j<N2;j++){
      const z=z0-fld.g*.5+(j+.5)*step;
      if(z<108 || z>205)continue;
      const center=along(z)*smooth((z-169)/15);
      const width=z<146 ? 7.4 : 5.2-1.9*smooth((z-171)/20);
      for(let i=0;i<N2;i++){
        const x=x0-fld.g*.5+(i+.5)*step, radius=Math.hypot(x,z);
        if(radius<135 || radius>204)continue;
        const o=4*(j*N2+i), grain=PN(x*.17,z*.17+40);
        const inside=radius<157;
        const bank=inside ? smooth((radius-136)/2)*smooth((148.5-radius)/1.4)
                          : smooth((radius-165.4)/1.35);
        const verge=smooth((Math.abs(x-center)-width-.45+grain*.22)/1.05);
        const density=bank*verge*(.94+.06*grain);
        const blend=smooth((z-108)/12)*(1-smooth((radius-189)/15));
        if(density>0){
          const tint=smooth(.53+PN(x*.045,z*.045)*.8);
          for(let k=0;k<3;k++){
            const green=Math.sqrt(lerp(col[0][k],col[1][k],tint)*(.56+.07*grain)*(1-shade[j*N2+i]*.45));
            px[o+k]=by(lerp(px[o+k]/255,green,blend*bank*verge));
          }
        }
        px[o+3]=by(lerp(px[o+3]/255,density,blend));
      }
    }
  }
  fld.C = px; { let c = 0; const m = [0, 0, 0]; for (let o = 0; o < px.length; o += 52) if (px[o + 3] > 200) { c++; for (let q = 0; q < 3; q++) m[q] += (px[o + q] / 255) ** 2; } fld.mid = m.map(v => v / Math.max(1, c)); } const hf = new Uint16Array(H.length); for (let i = 0; i < hf.length; i++) hf[i] = H[i] ? T.DataUtils.toHalfFloat(H[i]) : 0; const U = FL.U, old = [U.hm.value, U.cm.value, soil.ct], tx = (d, n, f, t, mip) => { const o = new T.DataTexture(d, n, n, f, t); o.magFilter = T.LinearFilter; o.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; o.generateMipmaps = !!mip; if (mip) o.anisotropy = 4; o.needsUpdate = true; return o; };
  // Inside the terrain join, root the blades on the actual city surface.
  if(city)for(let j=0;j<n && z0+j*fld.g<176;j++){
    const z=z0+j*fld.g;
    if(z<106)continue;
    for(let i=0;i<n;i++){
      const x=x0+i*fld.g;
      if(x*x+z*z<30600)hf[j*n+i]=T.DataUtils.toHalfFloat(CITY.height(x,z));
    }
  }
  // the height picture's first and last points sit on its border, so its texels are half a step in
  const { g } = fld; U.hm.value = tx(hf, n, T.RedFormat, T.HalfFloatType); U.cm.value = tx(px, N2, T.RGBAFormat, T.UnsignedByteType, true); fld.control = soil.ct = tx(ct, N2, T.RGBAFormat, T.UnsignedByteType, true); U.field.value.set(x0 - g / 2, z0 - g / 2, 1 / (n * g), 0); old.forEach(o => o && o.image && o.image.width > 1 && o.dispose()); U.tipC.value.set(hues().tip).multiplyScalar(L.isle === 2 ? .72 : .75);
};
/* The ground itself. One square net of 32 by 32 steps is laid out many times: small near you, wide far away, and each net eases into the next wider one before it is swapped, so nothing jumps and no gaps open (the way of Filip Strugar's CDLOD).
   The heights come from a picture, so the whole land is one single thing to draw. SURF.ground gives it its looks. */
const NET = 32, FAR = [112, 236, 480, 1e9]; let net = null;
const groundMat = () => { // what the ground is made of, until SURF.ground takes over
  const SF = window.SURF, o = { isle: L.isle, mid: fld.mid, control: fld.control, colour: FL.U.cm.value, normals: fld.normals, field: { x0: fld.x0, z0: fld.z0, S: fld.S, n: fld.n } }; if (SF && SF.ready && SF.ground) return SF.ground(o); const m = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }); if (!SF || !SF.ready) return m;
  const l = [['meadow', 'litter'], ['autumn', 'litter'], ['snow', 'gravel'], ['meadow', 'moss']][L.isle].map(SF.at), un = { gCt: { value: o.control }, gF: { value: new T.Vector4(o.field.x0, o.field.z0, 1 / o.field.S, 0) } }; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, SF.un, un); sh.vertexShader = 'varying vec3 vSp, vSn;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSp = transformed; vSn = objectNormal;');
    sh.fragmentShader = SF.GLSL + 'varying vec3 vSp, vSn; uniform sampler2D gCt; uniform vec4 gF; Surf gS;\n' + sh.fragmentShader.replace('#include <color_fragment>', `{ vec3 wn = normalize(vSn); vec4 c = texture2D(gCt, (vSp.xz - gF.xy) * gF.z); Surf a = surfFlat(vSp.xz / 2.6, wn, ${l[0]}., .8); vec3 k = mix(a.col, a.col / sfMean[${l[0]}] * vColor, .75); float t = c.g; if (t > .02) { Surf b = surfFlat(vSp.xz / 2.2, wn, ${l[1]}., .9); t = surfOver(a.h, b.h, t); k = mix(k, b.col, t); a = surfMix(a, b, t); }
      t = max(c.r, c.b * .7); if (t > .02) { Surf b = surfFlat(vSp.xz / 2.4, wn, ${SF.at('path')}., 1.); t = surfOver(a.h, b.h, t); k = mix(k, b.col * mix(1., .55, c.b), t); a = surfMix(a, b, t); } t = smoothstep(.66, .8, 1.32 - wn.y * .8 + (a.h - .5) * .1); t = smoothstep(.62, .78, 1. - wn.y + .42); if (t > .02) { Surf b = surfTri(vSp / 5., wn, ${SF.at('cliff')}., 1.1); t = surfOver(a.h, b.h, t); k = mix(k, b.col, t); a = surfMix(a, b, t); } diffuseColor.rgb *= k; gS = a; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(gS.n, 0.)).xyz);').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gS.ao; reflectedLight.directDiffuse *= mix(1., gS.ao, .35);'); }; m.customProgramCacheKey = () => 'soil' + L.isle; return m; };
const land = sinkAt => {
  const { n, g, x0, z0, H, S } = fld, F = K.F, hs = new Float32Array(H), nm = new Uint8Array(n * n * 4), city = K.joined(); if (city) for (let j = 0; j < Math.min(n, 230 - z0); j++) for (let i = 0; i < n; i++) hs[j * n + i] -= sinkAt(x0 + i, z0 + j);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, a = i ? o - 1 : o, b = i < n - 1 ? o + 1 : o, c = j ? o - n : o, d = j < n - 1 ? o + n : o, E = fld.land, sx = E[a] && E[b] ? (H[a] - H[b]) / 2 : 0, sz = E[c] && E[d] ? (H[c] - H[d]) / 2 : 0, l = 127 / Math.sqrt(sx * sx + sz * sz + 1); nm[o * 4] = 127.5 + sx * l; nm[o * 4 + 1] = 127.5 + sz * l; nm[o * 4 + 2] = fld.rock[o]; nm[o * 4 + 3] = 128; }
// A signed mask lets the landscape pick up blossom and maple litter with
  // no extra material, texture allocation or per-tree draw calls.
  for (const [x,,z,s,k] of L.specials) {
    const radius = (k==='sakura'?6.4:5.2)*s;
    const cx=x-x0+.65, cz=z-z0+.42;
    for(let j=Math.max(0,Math.floor(cz-radius));j<=Math.min(n-1,cz+radius);j++)
      for(let i=Math.max(0,Math.floor(cx-radius));i<=Math.min(n-1,cx+radius);i++){
        const d2=((i-cx)**2+(j-cz)**2)/(radius*radius);
        if(d2>=1)continue;
        const idx=(j*n+i)*4+3;
        const w=127*smooth(1-d2)*(.76+.24*PN(i*.46,j*.46));
        if(w>Math.abs(nm[idx]-128))nm[idx]=128+(k==='sakura'?w:-w);
      }
  }

  if (net) { net.ht.dispose(); net.nt.dispose(); net.m.dispose(); } const ht = new T.DataTexture(hs, n, n, T.RedFormat, T.FloatType); ht.minFilter = ht.magFilter = T.NearestFilter; ht.needsUpdate = true; const nt = fld.normals = new T.DataTexture(nm, n, n, T.RGBAFormat, T.UnsignedByteType); nt.minFilter = T.LinearMipmapLinearFilter; nt.magFilter = T.LinearFilter; nt.generateMipmaps = true; nt.anisotropy = 4; nt.needsUpdate = true;
  const m = groundMat(), was = m.onBeforeCompile, key0 = m.customProgramCacheKey.bind(m), base = key0(), un = { ldH: { value: ht }, ldN: { value: nt }, ldC: { value: FL.U.cm.value }, ldF: { value: new T.Vector4(x0, z0, n, S) }, ldE: { value: new T.Vector4(F.x, F.z, K.R, L.isle) }, ldEye: { value: new T.Vector3() } };
  m.onBeforeCompile = (sh, R) => { was.call(m, sh, R); Object.assign(sh.uniforms, un); sh.vertexShader = `attribute vec4 node; uniform highp sampler2D ldH; uniform vec4 ldF, ldE; uniform vec3 ldEye; varying vec2 vLd; vec2 ldP;
    float ldY(vec2 w){ vec2 q = clamp(w - ldF.xy, vec2(0.), vec2(ldF.z - 1.001)); ivec2 i = ivec2(q); vec2 f = q - vec2(i); return mix(mix(texelFetch(ldH, i, 0).r, texelFetch(ldH, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(ldH, i + ivec2(0, 1), 0).r, texelFetch(ldH, i + ivec2(1, 1), 0).r, f.x), f.y); }\n` + sh.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
      { vec2 gp = position.xz; float d = distance(node.xy + gp * node.z, ldEye.xz), k = clamp((d / node.w - .68) / .28, 0., 1.); gp -= fract(gp * .5) * 2. * k; ldP = node.xy + gp * node.z; vec2 q = ldP - ldE.xy; float r = length(q), a = atan(q.y, q.x), e = ldE.z * (.9 + .1 * sin(a * 3. + ldE.w) * cos(a * 2. + 1.)); if (r > e) ldP = ldE.xy + q * e / r; vLd = (ldP - ldF.xy + .5) / ldF.z; }`)
      .replace('#include <color_vertex>', '').replace('#include <beginnormal_vertex>', 'vec3 objectNormal; { float e = 1.; objectNormal = normalize(vec3(ldY(ldP - vec2(e, 0.)) - ldY(ldP + vec2(e, 0.)), 2. * e, ldY(ldP - vec2(0., e)) - ldY(ldP + vec2(0., e)))); }').replace('#include <begin_vertex>', 'vec3 transformed = vec3(ldP.x, ldY(ldP), ldP.y);');
    sh.fragmentShader = `uniform sampler2D ldN, ldC; varying vec2 vLd; vec3 ldNormal(){ vec2 q = texture2D(ldN, vLd).xy * 2.00787 - 1.; return normalize(vec3(q.x, sqrt(max(1. - dot(q, q), .02)), q.y)); }\n` + sh.fragmentShader
      .replace('#include <color_pars_fragment>', 'vec3 vColor;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nvColor = texture2D(ldC, vLd).rgb; vColor *= vColor;').split('normalize(vSn)').join('ldNormal()').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(ldNormal(), 0.)).xyz); vec3 geometryNormal = normal;'); };
  const prepare = m.onBeforeCompile;
  m.onBeforeCompile = (sh,renderer) => {
    prepare(sh,renderer);
    sh.fragmentShader = sh.fragmentShader.replace('G.n = normalize(mix(G.n,wn,.28*meadow));',`
      G.n = normalize(mix(G.n,wn,.28*meadow));
      // Signed canopy cover in the unused channel of the normal map.
      float drift=texture2D(ldN,vLd).a*2.-1.;
      float fleck=smoothstep(.44,.82,n2.g*.6+G.h*.4);
      vec3 fall=mix(vec3(.67,.22,.022),vec3(.88,.33,.46),step(0.,drift));
      G.col=mix(G.col,fall*(.47+.51*fleck),abs(drift)*rest*(1.-cl)*(.24+.60*fleck));
      float belt=sin(p.x*.055+sin(p.y*.12)*.86+p.y*.074)+.57*sin(p.x*.18-p.y*.112)+.21*sin(p.y*.57+p.x*.31);
      float silk=meadow*smoothstep(43.,139.,dist)*smoothstep(-.48,.69,belt)*smoothstep(.57,.96,c.a);
      G.col=mix(G.col,vec3(.55,.55,.45)*col0,silk*(.16+.26*n2.a));
    `);
  };
  m.customProgramCacheKey = () => 'land|' + base; const p = [], ix = []; for (let j = 0; j <= NET; j++) for (let i = 0; i <= NET; i++) { p.push(i, 0, j); if (i && j) { const o = j * (NET + 1) + i, a = o - NET - 2, b = o - NET - 1, c = o - 1; (i + j) % 2 ? ix.push(a, c, b, b, c, o) : ix.push(a, c, o, a, o, b); } }
  const q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(p.length), 3)); q.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(p.length).fill(1), 3)); q.setIndex(ix); const at = new T.InstancedBufferAttribute(new Float32Array(4 * 700), 4); at.setUsage(T.DynamicDrawUsage); q.setAttribute('node', at); q.instanceCount = 0; const o = new T.Mesh(q, m); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 2; root.add(o);
  // how high and low each square reaches, so that hidden ones can be left out
  const box = []; for (let l = 0; l < 4; l++) { const w = NET << l, c = Math.ceil(S / w), a = []; for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) { let lo = 1e9, hi = -1e9; if (!l) { for (let z = j * w; z <= Math.min(n - 1, j * w + w); z += 2) for (let x = i * w; x <= Math.min(n - 1, i * w + w); x += 2) { const k = z * n + x; if (!fld.land[k]) continue; const y = H[k]; if (y < lo) lo = y; if (y > hi) hi = y; } } else { const [cc, b] = box[l - 1]; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const X = i * 2 + x, Y = j * 2 + y; if (X < cc && Y < cc) { const v = b[Y * cc + X]; if (v) { lo = Math.min(lo, v[0]); hi = Math.max(hi, v[1]); } } } } a.push(lo > hi ? 0 : [lo - 1.5, hi + 1.5]); } box.push([c, a]); }
  net = { o, m, ht, nt, at, q, box, eye: un.ldEye }; return m;
};
const lay = (e, vis, all) => { // picks the squares to draw: a square is split into four while a part of it is closer than its finer net reaches
  if (!net) return 0; const { x0, z0 } = fld, { box, at, q } = net, A = at.array; let c = 0; net.eye.value.copy(e); const go = (l, i, j) => { const [n, b] = box[l]; if (i >= n || j >= n) return; const v = b[j * n + i]; if (!v || c > 690) return; const w = NET << l, x = x0 + i * w, z = z0 + j * w; if (!all && !vis(x + w / 2, z + w / 2, Math.hypot(w * .71, (v[1] - v[0]) / 2), (v[0] + v[1]) / 2)) return;
    const dx = Math.max(x - e.x, 0, e.x - x - w), dz = Math.max(z - e.z, 0, e.z - z - w); if (l && (all ? l > 1 : dx * dx + dz * dz < FAR[l - 1] * FAR[l - 1])) { for (let k = 0; k < 4; k++) go(l - 1, i * 2 + (k & 1), j * 2 + (k >> 1)); return; } const o = c++ * 4; A[o] = x; A[o + 1] = z; A[o + 2] = 1 << l; A[o + 3] = all ? 1e9 : FAR[l]; };
  const n = box[3][0]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) go(3, i, j); q.instanceCount = c; at.updateRange.count = c * 4; at.needsUpdate = true; return c; };

/* ---------- Planting ---------- */
const formsOf = (k, Q) => { if (FL.green) return FL.green.forms(k, L.isle); const t = Q.tex === 'leaf' ? FL.paint('leaf') : K.leafTex(Q.tex), pine = k.startsWith('spruce'), id = pine ? 'spruce' + (Q.snow ? 'S' : '') : 'crown' + Q.tex, map = pine ? FL.paint(Q.snow ? 'frost' : 'spruce') : t, dm = FL.mats[id + 'D'] || (FL.mats[id + 'D'] = FL.cutout(map)), g = formsOf[k] || (formsOf[k] = FL.TREES[k]()), far = k === 'giant' ? [70, 140] : [42, 98], w = [5, 9], gone = k === 'giant' ? 0 : 460, spans = [[0, 0, far[0] - w[0], far[0] + w[0]], [far[0] - w[0], far[0] + w[0], far[1] - w[1], far[1] + w[1]], [far[1] - w[1], far[1] + w[1], 0, 0]];
  const f = g.map((q, i) => ({ from: i ? spans[i][0] : 0, to: spans[i][3] || 1e9, parts: [{ g: q.leaf, m: FL.leafy(id, { map, span: spans[i], grow: i > 1 ? gone : 0 }) }, { g: q.bark, m: barkOf(spans[i]), recv: i < 1 }] })), s = g[k === 'giant' ? 0 : 1]; f.shade = [{ g: s.leaf, m: FL.leafy(id, { map }), depth: dm }, { g: s.bark, m: barkM }]; f.mapped = k === 'giant'; return f; };
// stone and bark that melt away with distance, and stone as a near and a far shape
const kin = {}, eco = m => { m.defines = Object.assign({}, m.defines, { ECO: '' }); return m; }, barkOf = s => kin['b' + s] || (kin['b' + s] = FL.melting(eco(K.W_M(0xffffff, 'bark', .9, { vertexColors: true })), { span: s })), rockOf = o => { const k = 'r' + [o.span, o.grow]; return kin[k] || (kin[k] = FL.melting(eco(FL.mossy(0xffffff, .42, 0xffffff)), o)); };
// stones: [shape, how far] from near to far. Lakes are ringed with them, so the far ones have to be simple. Their shadows come from the middle shape
const stones = (l, reach) => { const w = 5, f = l.map(([g, to], i) => { const a = i ? l[i - 1][1] : 0, end = i === l.length - 1; return { from: i ? a - w : 0, to: end ? 1e9 : to + w, parts: [{ g, m: rockOf({ span: [i ? a - w : 0, i ? a + w : 0, end ? 0 : to - w, end ? 0 : to + w], grow: end ? reach : 0 }), recv: 1 }] }; }); f.shade = [{ g: l[1][0], m: rockM }]; f.mapped = true; return f; };
let barkM = null, rockM = null, capM = null; const geos = {}, geo = (k, f) => geos[k] || (geos[k] = f());
const crowd = (forms, far, items, size, cell) => { const c = new FL.Crowd(root, forms, far); c.size = size; c.shade = forms.shade; c.mapped = forms.mapped; c.fill(items, cell); crowds.push(c); return c; };
const solid = (x, z, r, top = 1e9) => { const n = Math.ceil((r + 1.4) / 6), i = Math.floor(x / 6), j = Math.floor(z / 6); for (let p = -n; p <= n; p++) for (let q = -n; q <= n; q++) { const k = (i + p) * 4096 + j + q; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push([x, z, r, top]); } };
const NONE = [], near = (x, z) => grid.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6)) || NONE;
/* Where what grows. wood: how dense the trees stand, from 0 to 1, on the wide grid. Woods have an edge and clearings, meadows stay open, trees thin out high up and on steep ground, and the first look from where you arrive is kept free.
   heath: stony ground with low bushes. Both also drive bushes, flowers, stones and the litter under the trees */
const COVER = [{ thr: -.018, tree: 29, size: 118 }, { thr: -.012, tree: 42, size: 104 }, { thr: .024, tree: 21, size: 112 }, { thr: -.032, tree: 33, size: 96 }];
const cover = () => {
  const N = LAY.N, G = LAY.G, E = L.E, C = COVER[L.isle], r = FL.seeded(L.seed + 5), a = r(80), b = r(80), wood = new Float32Array(N * N), heath = new Float32Array(N * N), [V, W] = L.view, vx = W[0] - V[0], vz = W[1] - V[1], vl = hyp(vx, vz), lake = L.ponds[1], city = K.joined(), H = E.H, big = L.sites.filter(s => !s.small), tor = L.tor;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const x = E.x0 + i * G, z = E.z0 + j * G; if (K.inland(x, z) < 2) continue; const o = j * N + i, h = H[o], sx = (H[o + 1] - H[o - 1]) / 2 / G, sz = (H[o + N] - H[o - N]) / 2 / G, sl = Math.sqrt(sx * sx + sz * sz), wx = x + PN(x / 60 + a, z / 60) * 22, wz = z + PN(x / 60 + a + 30, z / 60) * 22, n = LAY.fbm(wx / C.size + a, wz / C.size + b, 3) + .14 * smooth(sl / .45) - .05;
    let f = smooth((n - C.thr) / .07) * (.72 + .28 * smooth((n - C.thr) / .3)); f *= 1 - smooth((PN(x / 27 + 5, z / 27 + b) - .34) / .1); f *= 1 - smooth((sl - .72) / .3); f *= 1 - smooth((h - C.tree) / 9);
    const dx = x - V[0], dz = z - V[1], t = (dx * vx + dz * vz) / vl, q = Math.abs(dx * vz - dz * vx) / vl; if (t > -14 && t < vl) f *= smooth((q - 8 - Math.max(0, t) * .16) / 16); const ls = -shore(lake, x, z); if (ls < 24) f *= smooth((ls - 7) / 14); if (city) f *= smooth((hyp(x, z) - 206) / 20); f *= smooth((K.roadD(x, z) - 6) / 7);
    { const d = hyp(x - tor[0], z - tor[1]) / tor[2]; if (d < .8) f *= smooth((d - .42) / .3); } for (const s of big) { const d = hyp(x - s.x, z - s.z) - s.r; if (d < 14) f *= smooth((d - 2) / 11); } wood[o] = f; heath[o] = clamp(smooth((sl - .42) / .3) + smooth((PN(x / 52 + b, z / 52 + 9) - .3) / .15) * .8) * (1 - f) * (1 - smooth((sl - .9) / .3)); }
  // leaves on the ground under the trees, on the fine grid
  const n = fld.n, c = fld.cover = new Uint8Array(n * n), at = (A, u, v) => { u /= G; v /= G; const i = Math.min(N - 2, u | 0), j = Math.min(N - 2, v | 0), a = u - i, b = v - j, o = j * N + i; return (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + N] * (1 - a) + A[o + N + 1] * a) * b; }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; if (!fld.land[o]) continue; const f = at(wood, i, j); if (f > .08) c[o] = 255 * clamp(f * 1.15 - .12 + PN(i / 7, j / 7) * .3); }
  L.sites.forEach(s => { if (s.small && s.r > 5) return; const R = Math.ceil(s.r * .95), x0 = Math.round(s.x - fld.x0), z0 = Math.round(s.z - fld.z0); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = hyp(i, j) / R, o = (z0 + j) * n + x0 + i; if (d < 1 && o >= 0 && o < c.length) c[o] = Math.max(c[o], 230 * clamp(smooth((1 - d) * 1.7) + PN((x0 + i) / 5, (z0 + j) / 5) * .4)); } });
  const of = A => (x, z) => { const u = (x - E.x0), v = (z - E.z0); return u < 0 || v < 0 || u >= LAY.S || v >= LAY.S ? 0 : at(A, u, v); }; L.woodAt = of(wood); L.heathAt = of(heath); };
const SMALLS = { // undergrowth: [shape, material, how far it is drawn, cell]. The plants' own shapes and materials are used when flora.js has them
  fern: ['fern', { tex: 'fern' }, 82], shrub: ['shrubL', { tex: 'leaf' }, 135], bloom: ['bloomL', { tex: 'bloom', airy: '.3' }, 95], reed: ['reedL', { solid: 1 }, 110], cap: ['capL', { solid: 1, stiff: 1 }, 58], lily: ['lilyL', { solid: 1, stiff: 1 }, 125] };
const plant = pal => {
  const Q = hues(), r = FL.seeded(L.seed + 3), F = K.F, R = K.R, city = K.joined(), W = K.way(), trees = {}, ferns = [], shrubs = [], blooms = [], caps = [], rocks = [[], [], []], reeds = [], lilies = [], slabs = [], extra = {}, shade = new Float32Array(N2 * N2), beam = [], small = [], H = (x, z) => sample(x, z) || 0; cover(); const { woodAt, heathAt } = L, den = L.bluffs.find(b => b.cave), falls = L.bluffs;
  const more = (k, e) => (extra[k] = extra[k] || []).push(e), has = k => FL.green && FL.SMALL[k];
  const dark = (x, z, rad, k) => { const s = N2 / fld.S, u = (x - fld.x0) * s, v = (z - fld.z0) * s, q = rad * s, m = Math.ceil(q); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const a = Math.floor(u + i), b = Math.floor(v + j), d = hyp(i, j) / q; if (d < 1 && a >= 0 && b >= 0 && a < N2 && b < N2) { const o = b * N2 + a; shade[o] = Math.min(1, shade[o] + (1 - d * d) * k); } } };
  const clearing = (x, z, pad) => { if (K.inland(x, z) < 2.5 + pad * .5 || trailD(x, z) < 3.2 + pad || hyp(x - K.CAMP.x, z - K.CAMP.z) < 14.5 + pad || hyp(x - pal[0], z - pal[1]) < 4.5 + pad || hyp(x - W.x, z - W.z) < 3 + pad || hyp(x - L.far.x, z - L.far.z) < 3.4 + pad || (city && (hyp(x, z) < 200 + pad || (z < 226 && Math.abs(x - 12) < 26)))) return false; const l = local(den, x, z); if (Math.abs(l[0]) < 4 && l[1] > 0 && l[1] < 22) return false; for (const b of falls) { const [a, f] = local(b, x, z); if (f > 0 && f < 17 && Math.abs(a) < 4 + pad) return false; } return true; };
  const free = (x, z, pad) => { for (const s of L.sites) { const d = (s.small ? s.r * .85 : s.r + .5) + pad; if ((x - s.x) * (x - s.x) + (z - s.z) * (z - s.z) < d * d) return false; } return true; };
  const G = 5.15, leafC = (a, k) => a[Math.floor(r(a.length)) % a.length], tint = (h, a = .03) => { const c = new T.Color(h); c.offsetHSL(r(.012, -.012), 0, r(a, -a)); return c.getHex(); };
// Keep each stand in one colour family. Fernreach opens onto blossoms on
  // the east bank and amber woods to the west, with evergreen breaks between.
  const specials = L.specials = [], groveColors = {
    sakura: [0xffadbf,0xf38eb0,0xffc2cc,0xf67fa5],
    amber: [0xffb01e,0xf3920e,0xffbf39,0xf57c11]
  };
  const species = (x,z,b) => {
    const q = PN(x/102+17,z/90+2) + .22*PN(x/27,z/31);
    if (L.isle===2 || b<.1) return null;
    if (L.isle===1) return q>-.16 ? 'amber' : null;
    if (L.isle===3) return q<.23 ? 'sakura' : null;
    if (z<305 && Math.abs(x-along(z))<52) return x>along(z) ? 'sakura':'amber';
    return q>.30 ? 'amber' : q<-.32 ? 'sakura' : null;
  };

  const tree = (k, x, z, s, young) => {
    const y = H(x,z), pine = /spruce|fir|pine/.test(k);
    // Change crown aspect without changing trunk radius, collisions or placement seeds.
    const stretch = groveColors[k] ? 1 + .15*Math.sin(x*3.9+z*.73) : 1;
    (trees[k] = trees[k] || []).push([x, y - .12, z, s, s * stretch * r(1.1, .92), s, r(.03, -.03), r(TAU), r(.03, -.03), tint(leafC(groveColors[k] || (young ? Q.gold : pine ? Q.pine : Q.leaf)))]); solid(x, z, young ? .25 : pine ? .42 * s : .52 * s); small.push([x, z]); if (groveColors[k]) specials.push([x,y,z,s,k,stretch]); dark(x, z, (young ? 1.6 : pine ? 3 : 4.3) * s, .57); dark(x,z,1.35*s,.42); return y; };
  for (let gz = -R; gz < R; gz += G) for (let gx = -R; gx < R; gx += G) {
    const x = F.x + gx + G * r(.82, .18), z = F.z + gz + G * r(.82, .18), a = r(), b = r(), s = r(1.26, .8), f = woodAt(x, z); if (K.inland(x, z) < 4) continue; const ht = heathAt(x, z), edge = f > .04 && f < .5, lone = f < .04 && a < .022; if (a > f * .86 && !lone && !(edge && a < f + .12)) continue; if (!clearing(x, z, 1.4) || !open(x, z, 1.6)) continue; if (lone && (ht > .5 || steepAt(x, z) > .5)) continue;
    const mixd = PN(x / 74 + 20, z / 74 + 33) * .5 + .5; let k = Q.kinds[Math.floor((mixd * 1.6 + b * .55) * Q.kinds.length) % Q.kinds.length]; const young = !lone && r() < (edge ? .34 : .09); if (young) k = 'poplar'; else if (FL.green) k = species(x,z,b) || k; const S = lone ? s * 1.12 : edge ? s * .86 : s, y = tree(k, x, z, S, young);
    if (f > .3 && r() < .8) { const n = 1 + Math.floor(r(2.6)); for (let i = 0; i < n; i++) { const q = r(TAU), d = r(3, .95), X = x + Math.cos(q) * d, Z = z + Math.sin(q) * d, e = r(1.25, .7); if (trailD(X, Z) > 2.4 && wetAt(X, Z)[0] < -.3) ferns.push([X, H(X, Z) - .04, Z, e, e, e, 0, r(TAU), 0, leafC(Q.fern)]); } } if (r() < .2) { const q = r(TAU), X = x + Math.cos(q) * .85 * S, Z = z + Math.sin(q) * .85 * S; caps.push([X, H(X, Z), Z, 1, 1, 1, 0, q, 0, leafC(L.isle === 3 ? [0x8ff0ff, 0xd8a0ff] : L.isle === 2 ? [0xbfe0ff, 0xffffff] : [0xd8452f, 0xe8b070, 0xc98a5a])]); } if (f > .6 && r() < .09 && beam.length < 110) beam.push([x + 2, y, z + 2, r(2.6, 1.2)]);
  }
// Irregular stands frame the approach. Use the ordinary clearance and
  // collision tests so the bridge, trails and quest interactions stay free.
  if (FL.green && L.isle!==2) {
    const rng=FL.seeded(L.seed+813);
    for (let j=0;j<25;j++) for (const side of [-1,1]) {
      const z=(city?231:207)+(city?1:-1)*(j*8.3+rng(3,-3));
      const x=along(z)+side*rng(13,7);
      if (rng()<.21 || !clearing(x,z,1.6) || !open(x,z,2) || steepAt(x,z)>.62 ||
          near(x,z).some(t=>hyp(t[0]-x,t[1]-z)<5.4)) continue;
      const kind=L.isle===3?'sakura':L.isle===1?'amber':species(x,z,.6);
      if(kind) tree(kind,x,z,rng(1.12,.78),false);
    }
  }

  // Budget light shafts across the whole island, including the approach.
  const shafts = FL.seeded(L.seed+419);
  for (const [x,y,z,s] of specials) if (shafts()<.055)
    beam.push([x+3*s,y,z+1.8*s,shafts(1.65,.72)]);
  const scatter = (n, f) => { for (let i = 0; i < n; i++) { const a = r(TAU), d = Math.sqrt(r()) * R, x = F.x + Math.cos(a) * d, z = F.z + Math.sin(a) * d; if (K.inland(x, z) > 1.5 && !(city && hyp(x, z) < 192)) f(x, z, i); } }, dry = (x, z, w) => wetAt(x, z)[0] < -w;
  const bush = (x, z, s) => { shrubs.push([x, H(x, z) - .08, z, s, s * r(1, .75), s, 0, r(TAU), 0, leafC(Q.shrub)]); dark(x, z, 1.4 * s, .5); }, stone = (x, z, s, sink = .12) => { rocks[Math.floor(r(3)) % 3].push([x, H(x, z) + s * sink, z, s * r(1.25, .9), s * r(.95, .65), s, r(.3, -.3), r(TAU), 0, 0xffffff]); if (s > .6) { solid(x, z, s * .92, H(x, z) + s * .8); dark(x, z, s * 1.7, .5); } };
  // bushes line the woods and gather on the heath, always in groups
  scatter(2400, (x, z) => { const f = woodAt(x, z), h = heathAt(x, z), e = f > .02 && f < .55 ? .8 : f >= .55 ? .16 : .02 + h * .5; if (r() > e || !clearing(x, z, -.4) || !dry(x, z, 1)) return; const n = 1 + Math.floor(r(3.4)); for (let k = 0; k < n; k++) { const X = x + (k ? r(2.6, -2.6) : 0), Z = z + (k ? r(2.6, -2.6) : 0); if (clearing(X, Z, -.4) && dry(X, Z, 1) && free(X, Z, .3) && steepAt(X, Z) < .9) bush(X, Z, r(1, .5)); } });
  // flowers in drifts on the open meadow
  const r5 = FL.seeded(L.seed + 51), flower = (x, z) => { const c = Q.bloom[Math.floor((PN(x * .03, z * .03 + 200) * .5 + .5) * 1.6 * Q.bloom.length) % Q.bloom.length], n = 1 + Math.floor(r(4)); for (let k = 0; k < n; k++) { const X = x + r(1.6, -1.6), Z = z + r(1.6, -1.6), s = r(.34, .2); if (trailD(X, Z) > 2.2 && free(X, Z, 0)) blooms.push([X, H(X, Z) + .02, Z, s, s * r(1.35, .9), s, 0, r(TAU), 0, c]); }
    // the drift around them, from its own dice, so that stones and trees stay where they always were
    for (let k = 2 + Math.floor(r5(4)); k--;) { const X = x + r5(2.6, -2.6), Z = z + r5(2.6, -2.6), s = r5(.44, .22); if (trailD(X, Z) > 2.2 && free(X, Z, 0)) blooms.push([X, H(X, Z) + .02, Z, s, s * r5(1.45, 1), s, 0, r5(TAU), 0, r5() < .78 ? c : Q.bloom[Math.floor(r5() * Q.bloom.length)]]); } };
  scatter(3300, (x, z) => { if (woodAt(x, z) > .35 || PN(x * .045 + 11, z * .045 + 80) < .12 || !clearing(x, z, -1.2) || !dry(x, z, .6) || steepAt(x, z) > .6) return; flower(x, z); });
  // stones: broken from the steep places, lying below them and on the heath, in groups with one large one and many small
  scatter(1300, (x, z) => { const h = heathAt(x, z), st = steepAt(x, z), up = Math.max(steepAt(x + 5, z), steepAt(x - 5, z), steepAt(x, z + 5), steepAt(x, z - 5)), e = st > .85 ? 0 : clamp(h * .4 + (up > .8 ? .55 : 0) + .03); if (r() > e) return; const n = 1 + Math.floor(r(5)), S = r(2.1, .7) * (up > .8 ? 1.15 : .85); for (let k = 0; k < n; k++) { const s = k ? r(S * .5, .22) : S, d = k ? S + r(2.4, .2) : 0, a = r(TAU), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (clearing(X, Z, s) && open(X, Z, s * .6 + .4) && !(s > .6 && near(X, Z).some(o => hyp(o[0] - X, o[1] - Z) < o[2] + s + 1.1))) stone(X, Z, s); } });
  // most people look along the way, so its sides are the richest: tall grass, flowers, ferns, pebbles
  L.paths.forEach(({ p, w }) => { for (let k = 1; k < p.length - 1; k++) for (const e of [1, -1]) { const dx = p[k + 1][0] - p[k - 1][0], dz = p[k + 1][1] - p[k - 1][1], l = hyp(dx, dz) || 1, at = d => [p[k][0] + e * dz / l * d + r(.9, -.9), p[k][1] - e * dx / l * d + r(.9, -.9)], ok = (x, z) => K.inland(x, z) > 2 && dry(x, z, .5) && free(x, z, .1) && bridgeTop(x, z) < -9 && !(city && hyp(x, z) < 196) && hyp(x - K.CAMP.x, z - K.CAMP.z) > 13;
    if (r() < .55) { const [x, z] = at(w + r(.5, -.15)), s = r(.3, .08); if (ok(x, z)) stone(x, z, s, .02); } const g = PN(p[k][0] / 15 + e * 9, p[k][1] / 15) * .5 + .5, [x, z] = at(w + r(3.2, .9)); if (!ok(x, z) || trailD(x, z) < 2.6) continue; const f = woodAt(x, z); if (f > .3) { if (r() < .6) { const s = r(1.15, .65); ferns.push([x, H(x, z) - .04, z, s, s, s, 0, r(TAU), 0, leafC(Q.fern)]); } } else if (g > .56 && r() < .5) flower(x, z); else if (g < .4 && r() < .4 && trailD(x, z) > 3.4) bush(x, z, r(.75, .4)); } });
  // along the water: reeds, stones and lily pads
  L.ponds.forEach(p => { const n = Math.round(p.r * 6); for (let i = 0; i < n; i++) { const a = r(TAU), d = p.r * r(1.16, .8), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, q = shore(p, x, z); if (L.bluffs.some(b => { const [u, f] = local(b, x, z); return Math.abs(u) < b.w * 1.3 && (f < lip(b, u) + 1 || (Math.abs(u) < 3.2 && f < 16)); })) continue; if (q > -.7 && q < 1.4 && r() < .62) { const s = r(1.05, .6); reeds.push([x, H(x, z) - .05, z, s, s, s, 0, r(TAU), 0, leafC(Q.fern)]); } else if (q > -1.3 && q < 1.2) { const s = r(.8, .25); rocks[i % 3].push([x, H(x, z) + s * .1, z, s * 1.2, s * .8, s, 0, r(TAU), 0, 0xffffff]); } }
    if (p.main) return; for (let i = 0; i < p.r * 2.2; i++) { const a = r(TAU), d = p.r * r(.86, .45), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, s = r(.5, .24); if (shore(p, x, z) > .8 && !L.bluffs.some(b => { const [u, f] = local(b, x, z); return Math.abs(u) < 4 && f < 9 && f > -9; })) lilies.push([x, p.lv + .02, z, s, 1, s, 0, r(TAU), 0, L.isle === 2 ? 0x9fd0c8 : L.isle === 3 ? 0x4fc0b0 : 0x5f9f3a]); } });
  L.streams.forEach(s => s.p.forEach((o, i) => { [-1, 1].forEach(side => { if (r() > .5) return; const q = s.p[Math.min(s.p.length - 1, i + 1)], p = s.p[Math.max(0, i - 1)], l = hyp(q[0] - p[0], q[1] - p[1]) || 1, d = o[3] + r(.7, -.5), x = o[0] - (q[1] - p[1]) / l * d * side, z = o[1] + (q[0] - p[0]) / l * d * side; if (L.ponds.some(w => shore(w, x, z) > -.5) || bridgeTop(x, z) > -9 || K.inland(x, z) < 1) return; if (r() < .6) { const e = r(.72, .22); rocks[i % 3].push([x, H(x, z) + e * .15, z, e * 1.15, e * .8, e, 0, r(TAU), 0, 0xffffff]); } else { const e = r(.9, .5); reeds.push([x, H(x, z) - .05, z, e, e, e, 0, r(TAU), 0, leafC(Q.fern)]); } }); }));
  // where a trail wades through a stream there are flat stones to step on
  L.paths.forEach(({ p, main }) => { for (let k = 0; k < p.length; k++) { const q = wetAt(p[k][0], p[k][1]); if (q[0] < -.6 || bridgeTop(p[k][0], p[k][1]) > -9) continue; for (let e = 0; e < 2; e++) { const x = p[k][0] + r(.3, -.3) + (e ? (p[Math.min(p.length - 1, k + 1)][0] - p[k][0]) / 2 : 0), z = p[k][1] + r(.3, -.3) + (e ? (p[Math.min(p.length - 1, k + 1)][1] - p[k][1]) / 2 : 0), s = r(.72, .52); slabs.push([x, Math.max(H(x, z), q[1] - .06), z, s * r(1.15, .9), .5, s, 0, r(TAU), 0, 0xffffff]); } } });
  // Regeneration around mature trees. Run after the other scatter passes
  // so a saved seed keeps its original clearings, rocks and landmark views.
  const sapling = FL.seeded(L.seed+2441), parents=small.length;
  for(let i=0;i<parents;i++){
    const [px,pz]=small[i];
    if(sapling()>.67)continue;
    for(let j=0;j<2;j++){
      const a=sapling(TAU), d=sapling(10,4);
      const x=px+Math.cos(a)*d, z=pz+Math.sin(a)*d;
      const f=woodAt(x,z);
      if(f<.075 || !clearing(x,z,1.6) || !open(x,z,1.8) || steepAt(x,z)>.68 ||
         near(x,z).some(t=>hyp(t[0]-x,t[1]-z)<3.15+t[2]))continue;
      const young=sapling()<.26;
      const k=young?'poplar':(FL.green && species(x,z,sapling())) || Q.kinds[Math.floor(sapling(Q.kinds.length))];
      tree(k,x,z,sapling(1.03,.69),young);
      break;
    }
  }
  FL.mats.maple; Object.entries(trees).forEach(([k, l]) => crowd(formsOf(k, Q), 460, l, 14, 22)); trees.n = small.length;
  const lm = (id, tex, o = {}) => FL.leafy(id, Object.assign({ tex }, o)), one = (g, m, o = {}) => [{ from: 0, to: 1e9, parts: [Object.assign({ g, m }, o)] }]; const st = (k, i) => geo('rock' + i, () => FL.rock(3 + i * 7));
  if (window.ROCKS && ROCKS.ok) { rocks.forEach((l, i) => crowd(stones([0, 1, 2].map(s => [ROCKS.stones('rock', i, s), [15, 55][s]]), 190), 190, l, 1.4)); rocks.length = 0; crowd(stones([[ROCKS.stones('slab'), 14], [ROCKS.stones('slab', 0, 1), 84]], 84), 84, slabs, 1); slabs.length = 0; }
  { const den = L.bluffs.find(b => b.cave); [ferns, shrubs, blooms, caps, reeds].forEach(l => { for (let i = l.length; i--;) { const [a, f] = local(den, l[i][0], l[i][2]); if (Math.abs(a) < 3 && f > -10 && f < 8) l.splice(i, 1); } }); } crowd(one(geo('fern', FL.SMALL.fern), lm('fern', 'fern', { grow: 82 })), 82, ferns, 1); crowd(one(geo('shrub', FL.SMALL.shrub), lm('shrubL', 'leaf', { grow: 135 })), 135, shrubs, 1); crowd(one(geo('bloom', FL.SMALL.bloom), lm('bloomL', 'bloom', { airy: '.3', grow: 95 })), 95, blooms, 1, 14); crowd(one(geo('reed', FL.SMALL.reed), FL.leafy('reedL', { solid: 1, grow: 110 })), 110, reeds, 1.6); crowd(one(geo('cap', FL.SMALL.cap), FL.leafy('capL', { solid: 1, stiff: 1, grow: 58 })), 58, caps, .6); crowd(one(geo('lily', FL.SMALL.lily), FL.leafy('lilyL', { solid: 1, stiff: 1, grow: 125 })), 125, lilies, 1);
  rocks.forEach((l, i) => crowd(stones([[st('rock', i), 15], [geo('rockM' + i, () => FL.rock(3 + i * 7, { fine: 2 })), 55], [geo('rockF' + i, () => FL.rock(3 + i * 7, { fine: 1 }))]], 190), 190, l, 1.4)); crowd(one(geo('slab', () => FL.rock(29, { top: .55, fine: 3 })), rockOf({ grow: 84 }), { recv: 1 }), 84, slabs, 1);
  if (FL.green) FL.green.under({ isle: L.isle, seed: L.seed, F, R, Q, H, noise: K.noise, path: K.pathD, inland: (x, z) => city && hyp(x, z) < 204 ? 0 : K.inland(x, z), wet: (x, z) => wetAt(x, z)[0], open: (x, z, p) => open(x, z, p) && hyp(x - K.CAMP.x, z - K.CAMP.z) > 9 && hyp(x - W.x, z - W.z) > 3 && (city || hyp(x - pal[0], z - pal[1]) > 3) && !(l => Math.abs(l[0]) < 4 && l[1] > -10 && l[1] < 20)(local(L.bluffs.find(b => b.cave), x, z)), trees: small, solid, busy: (x, z) => near(x, z).some(o => hyp(o[0] - x, o[1] - z) < o[2] + 2.2) }).forEach(u => crowd(u.forms, u.far, u.items, u.size, 20)); // undergrowth, logs and stumps
  L.count = { stones: rocks.reduce((n, l) => n + l.length, 0), trees: small.length, ferns: ferns.length, blooms: blooms.length, shrubs: shrubs.length }; L.flowers = blooms; L.groves = small; return { shade, beam };
};

/* ---------- The cave's way in: an arch of stones, a passage that goes dark, and a little light deep inside ---------- */
const passage = () => { // seen from inside only. Rock near the opening, black at the end, warm where a torch burns out of sight
  const P = [], C = [], I = [], n = 16, m = 11, Q = hues(), rock = new T.Color(Q.rock), warm = new T.Color(0xff9a48); for (let j = 0; j <= m; j++) { const t = j / m, f = lerp(-.9, -7.6, t), w = lerp(2.75, 1.9, t), h = lerp(4.7, 3.3, t); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, k = 1 + (r01(.22) - .11) * (j ? 1 : .2), y = Math.pow(Math.sin(a), .72) * h * k; P.push(-Math.cos(a) * w * k + Math.sin(t * 2.4) * .8, i % n ? y : -.6, f);
    const sky = Math.pow(1 - t, 2.4) * .34, fire = Math.exp(-(((t - .6) / .19) ** 2)) * (.1 + .3 * (i / n) ** 1.5); C.push(rock.r * sky + warm.r * fire * .6, rock.g * sky + warm.g * fire * .56, rock.b * sky + warm.b * fire * .55); if (j && i) { const e = j * (n + 1) + i; I.push(e - n - 2, e - 1, e - n - 1, e - n - 1, e - 1, e); } } }
  const e = P.length / 3, l = m * (n + 1); P.push(.55, 1.4, -7.7); C.push(.012, .01, .01); for (let i = 0; i < n; i++) I.push(l + i, e, l + i + 1);
  const p = [], c = []; for (let i = 0; i < I.length; i += 3) { const l = r01(1.25, .7); for (let q = 0; q < 3; q++) { const v = I[i + q] * 3; p.push(P[v], P[v + 1], P[v + 2]); c.push(C[v] * l, C[v + 1] * l, C[v + 2] * l); } } // each facet a little lighter or darker, like broken rock
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return new T.Mesh(g, passage.m || (passage.m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))); };
const gate = (b, crags, r) => { // stones around the opening, wider than they are deep, and glowing crystals at its foot
  const put = (a, y, f, sx, sy, sz, tilt = 0) => { const [x, z] = world(b, a, f), l = r(1, .8); crags[Math.floor(r(3)) % 3].push([x, b.y + y, z, sx, sy, sz, r(.1, -.1), b.face + r(.25, -.25), tilt, new T.Color(l, l, l * .98).getHex()]); };
  [-1, 1].forEach(s => { put(s * 3.75, .7, -.9, 1.25, 1.35, 1.5); put(s * 3.7, 2.6, -1, 1.2, 1.3, 1.5, s * .12); put(s * 3.1, 4.3, -1, 1.25, 1.05, 1.5, s * .5); put(s * 4.7, 3.6, -2, 1.7, 1.6, 1.7); put(s * 4.8, 1.2, -2, 1.7, 1.7, 1.7); put(s * 1.6, 5.35, -.95, 1.35, .95, 1.6, s * .2); put(s * 2, 6.6, -2.6, 2, 1.7, 2); put(s * 1.7, 7, -5.4, 2.4, 1.6, 2.4); });
  put(0, 5.6, -.8, 1.3, .9, 1.7); put(0, 6.9, -2.2, 1.9, 1.5, 1.8); put(0, 7.4, -8, 2.6, 2, 2);
  if (b.kind === 'fall') [-2.7, -1.3, .1, 1.5, 2.8].forEach((a, i) => put(a, 4.95 + (i % 2) * .12, .95, 1.05, .34, 1.05));
  gems(b, root, 1); };
const gems = (b, to, place) => { const r = FL.seeded(L.seed + 90), m = FL.maker(), c = new T.Color(hues().fly[2]).lerp(new T.Color(0x9ff0ff), .5), lit = [c.r * .95, c.g * .95, c.b * .95], low = [c.r * .3, c.g * .34, c.b * .4]; [[-2.35, -.5], [2.3, -1.3], [2.62, -.2]].forEach(([a, f], q) => { for (let i = 0; i < 4; i++) { const h = r(.62, .24) * (q === 2 ? .7 : 1), dx = r(.18, -.18), dz = r(.18, -.18), x = a + dx, z = f + dz; m.tube([[x, -.1, z, .05], [x + dx * .5, h * .55, z + dz * .5, .075], [x + dx * 1.1, h, z + dz * 1.1, .004]], 5, y => (y === 0 ? low : lit)); } });
  const o = new T.Mesh(m.done(), gate.m || (gate.m = new T.MeshBasicMaterial({ vertexColors: true }))); if (place) { o.position.set(b.x, b.y, b.z); o.rotation.y = b.face; } to.add(o); };

/* ---------- Rock walls, vines and falling water ---------- */
const walls = () => {
  if (window.ROCKS && ROCKS.ok) return ROCKS.walls({ L, K, FL, root, crowd, stones, solid, lip, brow, world, sample, hues, wetAt, geo, way: b => { const o = ROCKS.way(b, hues().rock); gems(b, o); return o; } });
  const Q = hues(), r = FL.seeded(L.seed + 9), crags = [[], [], []], vines = [], sheets = [], mist = [], glow = []; const vm = FL.leafy('vineL', { tex: 'vine', stiff: 1, airy: '.25' });
  L.bluffs.forEach((b, bi) => { const out = b.face; for (let a = -b.w * 1.5; a <= b.w * 1.5; a += 2.05) { const top = brow(b, a); if (top < .9) continue; const f = lip(b, a), rows = Math.max(1, Math.round(top / 2.3)); for (let k = 0; k <= rows; k++) { const y = k / rows * (top - .9), hole = b.cave && Math.abs(a) < 4.1 && y < 4.7; if (hole) continue; const s = r(2.35, 1.6), [x, z] = world(b, a + r(.6, -.6), f - 1.75 + r(.4, -.4) - y * .05), lum = r(1.05, .74); crags[(k + Math.round(a * 3 + 900)) % 3].push([x, b.y + y + r(.3, -.2), z, s, s * r(1.05, .8), s * .95, r(.22, -.22), r(TAU), r(.18, -.18), new T.Color(lum, lum, lum * r(1.04, .97)).getHex()]); }
      if (b.cave && Math.abs(a) < 2.6) continue; const [sx, sz] = world(b, a, f - 1.5); solid(sx, sz, 1.75, b.y + top - .6); }
    if (b.cave) { [[-3.5, 1.9], [3.5, 1.9]].forEach(([a, s]) => { const [x, z] = world(b, a, lip(b, a) - 1.5); solid(x, z, 1.35, b.y + b.h - 1); }); const [x, z] = world(b, 0, -1.35), m = passage(); m.castShadow = true; m.position.set(b.x, b.y, b.z); m.rotation.y = out; root.add(m); const [u, v] = world(b, 0, -4.4); solid(u, v, .4, b.y + b.h - 1); gate(b, crags, r); }
    const hang = (a, f, y, w, h, c) => { const [x, z] = world(b, a, f); vines.push([x, b.y + y, z, w, h, 1, 0, out + r(.12, -.12), 0, c]); }, col = () => Q.vine[Math.floor(r(2)) % 2];
    // every wall carries the same curtains, so the one with a cave behind it does not stand out
    const vh = b.h / 9.5, veil = (c, wide, gap = 0) => { const h = col(), tint = () => '#' + new T.Color(h).offsetHSL(r(.02, -.02), 0, r(.05, -.05)).getHexString(); for (let l = 0; l < 3; l++) for (let a = -wide; a <= wide; a += 1.05) { const e = 1 - .35 * (a / (wide + .6)) ** 2; if (Math.abs(a) < gap) { if (l) hang(c + a + r(.25, -.25), lip(b, c + a) + .2 + l * .2, r(6.5, 5.9), r(1.2, .9), r(2.9, 1.9), tint()); continue; } hang(c + a + r(.25, -.25), lip(b, c + a) + .12 + l * .24, r(7, 5.6) * (.9 + e * .1) * vh, r(1.5, 1.1), r(6.6, 5.1) * e - l * .3, tint()); } }; if (b.kind === 'vine') veil(0, b.cave ? 3.6 : 2.9, b.cave ? 1.75 : 0); [-.62, .62].forEach(q => { if (r() < .8) veil(q * b.w + r(1, -1), r(1.9, 1)); }); for (let i = 0; i < 9; i++) { const a = r(b.w * 1.1, -b.w * 1.1), t = brow(b, a); if ((b.kind === 'fall' && Math.abs(a) < 3) || t < 3) continue; hang(a, lip(b, a) + r(.5, .15), t + .2, r(1.5, .9), Math.min(t, r(4.2, 2)), col()); }
    if (b.kind === 'fall') { const p = L.ponds.find(p => hyp(p.x - b.x, p.z - b.z) < 16), top = b.y + brow(b, 0), w = b.cave || b.h < 11 ? 2.9 : 4.6; if (b.cave) sheets.push([b, top, b.y + 5.25, 2.9, 0, 1], [b, b.y + 5.3, p.lv, 1.35, -1.95, 2], [b, b.y + 5.25, p.lv, .5, 2.55, 2]); else sheets.push([b, top, p.lv, w]); for (let i = 0; i < 20; i++) { const q = r(w, -w), [x, z] = world(b, b.cave ? q < .9 ? -2 + (q + 1) * .8 : 2.1 + (q - .9) * .4 : q, r(1.9, .6) + (b.cave ? 1 : 0)); mist.push([x, p.lv + r(.4), z, r(1, -1), r(), r(1, -1), 0]); } }
    if (b.cave) for (let i = 0; i < 6; i++) { const [x, z] = world(b, r(2.5, -2.5), r(5, 1.5)); glow.push([x, b.y + .2, z, r(1, -1), r(), r(1, -1), 1]); } });
  const one = (g, m, o = {}) => [{ from: 0, to: 1e9, parts: [Object.assign({ g, m }, o)] }]; crags.forEach((l, i) => crowd(stones([[5, 26], [3, 85], [2]].map(([fine, to]) => [geo('crag' + i + fine, () => FL.rock(41 + i * 5, { cuts: 13, fine, crisp: 1, tall: 1.45 })), to]), 0), 330, l, 2, 22));
  crowd(one(geo('vine', () => { const m = FL.maker(), n = new T.Vector3(0, .35, .94), rows = []; for (let k = 0; k <= 5; k++) { const f = k / 5, y = -f, c = Math.sin(f * 3) * .06; rows.push([new T.Vector3(-1, y, c), new T.Vector3(1, y, c), n, 1 - f, lerp(1.05, .6, f)]); } m.strip(rows); return m.done(); }), vm), 170, vines, 4, 22);
  // sheets of water, two deep, that arch over the lip
  const P = [], U = [], Y = [], I = []; const sheet = (pt, w, n, len, layer) => { const o = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= 4; i++) { P.push(...pt(j / n, (i / 4 - .5) * 2 * w)); U.push(i / 4, j / n); Y.push(layer); if (j && i) { const e = o + j * 5 + i; I.push(e - 6, e - 1, e - 5, e - 5, e - 1, e); } } };
  sheets.forEach(([b, top, lv, w, c = 0, part = 0]) => [0, 1].forEach(l => sheet((t, a) => { if (part === 2) { const [x, z] = world(b, c + a * (1 + t * .25), t < .1 ? lerp(1.1, 2.02, t / .1) : 2.02 + .4 * Math.sqrt(t - .1) + l * .2); return [x, t < .1 ? top + .05 : lerp(top + .05, Math.max(lv - .1, (sample(x, z) || 0) - .1), Math.pow((t - .1) / .9, 1.2)), z]; } const f = t < .12 ? lerp(-3.2, .1, t / .12) : .1 + 1.15 * Math.pow((t - .12) / .88, .55) + l * .3, y = t < .12 ? top + .22 - t * .8 : lerp(top + .12, lv - .1, Math.pow((t - .12) / .88, 1.25)), [x, z] = world(b, a * (1 + t * .12 + l * .06), f); return [x, y, z]; }, w * .92, 16, part ? top - lv : top, l)));
  { const [e, la] = L.rim, s = L.streams[1].p, q = s[s.length - 1], ox = Math.cos(la), oz = Math.sin(la), ex = K.F.x + ox * K.edge(la), ez = K.F.z + oz * K.edge(la); [0, 1].forEach(l => sheet((t, a) => [ex + ox * (.1 + 3.4 * Math.pow(t, .5) + l * .5) - oz * a, lerp(q[2] + .02, q[2] - 44, Math.pow(t, 1.3)), ez + oz * (.1 + 3.4 * Math.pow(t, .5) + l * .5) + ox * a], 2.5, 18, 44, l)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('layer', new T.Float32BufferAttribute(Y, 1)); g.setIndex(I); const o = new T.Mesh(g, FL.falls()); o.renderOrder = 4; o.frustumCulled = false; root.add(o); L.sheets = sheets;
  return { mist, glow };
};
const waters = () => { const P = [], W = [], U = [], I = [], put = (x, z, lv, run, u, v) => { P.push(x, lv, z); W.push(lv - (K.joined() && hyp(x, z) < 175 ? 9 : sample(x, z) || 0), run); U.push(u, v); };
  L.ponds.forEach(p => { const o = P.length / 3, n = 64, m = Math.max(6, Math.round(p.r / 1.3)); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, d = (LAY.rimAt(p, a) + .9) * Math.pow(j / m, .8); put(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, p.lv, 0, 0, 0); if (j && i) { const e = o + j * (n + 1) + i; I.push(e - n - 2, e - n - 1, e - 1, e - n - 1, e, e - 1); } } });
  L.streams.forEach(s => { const o = P.length / 3, l = s.p.filter(q => K.inland(q[0], q[1]) > -1); l.forEach((q, j) => { const a = l[Math.max(0, j - 1)], b = l[Math.min(l.length - 1, j + 1)], d = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, still = L.ponds.reduce((m, p) => Math.max(m, smooth((shore(p, q[0], q[1]) + 1.2) / 2.5)), 0); for (let i = 0; i <= 8; i++) { const w = (i / 4 - 1) * (q[3] + .7); put(q[0] + nx * w, q[1] + nz * w, q[2] - still * .04, 1 - still, w, j * 1.5); if (j && i) { const e = o + j * 9 + i; I.push(e - 10, e - 9, e - 1, e - 9, e, e - 1); } } }); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('wet', new T.Float32BufferAttribute(W, 2)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const deep = [], edge = []; for (let i = 0; i < I.length; i += 3) (Math.min(W[I[i] * 2], W[I[i + 1] * 2], W[I[i + 2] * 2]) > .72 ? deep : edge).push(I[i], I[i + 1], I[i + 2]);
  [[edge, false], [deep, true]].forEach(([ix, full]) => { if (!ix.length) return; const q = new T.BufferGeometry(), m = FL.water(full), o = new T.Mesh(q, m); Object.assign(q.attributes, g.attributes); q.setIndex(ix); o.renderOrder = full ? -1 : 3; o.frustumCulled = false; m.side = T.DoubleSide; root.add(o); }); };
const bridge = () => { const b = L.bridge, g = new T.Group(), top = f => bridgeTop(b.x + f * b.s, b.z + f * b.c), arch = (up, thick, w) => { const s = new T.Shape(), n = 18, len = b.len; s.moveTo(-len, top(-len * .999) + up); for (let i = 1; i <= n; i++) { const f = lerp(-len, len, i / n); s.lineTo(f, top(f * .999) + up); } if (thick) { s.lineTo(len, top(len * .999) - thick); s.lineTo(-len, top(len * .999) - thick); } else { s.lineTo(len, b.lv - 1.6); s.lineTo(2.9, b.lv - 1.6); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; s.lineTo(2.9 * Math.cos(a), b.lv - .5 + 1.2 * Math.sin(a)); } s.lineTo(-2.9, b.lv - 1.6); s.lineTo(-len, b.lv - 1.6); } const e = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1 }); e.translate(0, 0, -w / 2); return e; };
  const add = (e, off) => { const m = new T.Mesh(e, rockM); m.rotation.y = -Math.PI / 2; m.position.x = off; m.castShadow = m.receiveShadow = true; g.add(m); }; add(arch(-.03, 0, b.w * 2 + .3), 0); [-1, 1].forEach(s => { const e = arch(.62, 0, .34); add(e, s * (b.w + .1)); }); g.position.set(b.x, 0, b.z); g.rotation.y = b.a; root.add(g);
  [-1, 1].forEach(s => { for (let f = -b.len; f <= b.len; f += .9) { const x = b.x + s * (b.w + .1) * b.c + f * b.s, z = b.z - s * (b.w + .1) * b.s + f * b.c; solid(x, z, .22, top(f * .99) + .55); } }); };

/* ---------- Jump courses ---------- */
// a step: x, z, y (its top), r. thin ones can be jumped through from below; block: you bump into its sides. move: [dx, dy, dz, seconds]. sink: it dips when you stand on it
const reach = (a, b) => { const up = b.y - a.y, q = JUMP * JUMP - 2 * GRAV * up; if (q < 0) return -1; const far = 7.2 * (JUMP + Math.sqrt(q / DESCENT_GRAVITY)) / GRAV; return far + a.r * .6 + b.r * .5 - hyp(a.x - b.x, a.z - b.z); };
const isles3 = [], step = (t, o) => { const d = Object.assign({ h: .5, t, x0: o.x, y0: o.y, z0: o.z, dip: 0 }, o); decks.push(d); t.steps.push(d); return d; };
const trialsUp = () => {
  const r = FL.seeded(L.seed + 21), Q = hues(), oakT = geo('giantT', () => { const l = FL.TREES.giant(); return l; }); trials = []; decks = []; stems = []; moving = []; const put = (g, m, d, sx, sy, sz, y = 0, ry = 0, sh = true) => { const o = new T.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(d.x, d.y + y, d.z); o.rotation.y = ry; o.castShadow = sh; o.receiveShadow = true; root.add(o); d.o = o; d.oy = y; if (d.move || d.sink) moving.push(d); return o; };
  const isleG = geo('islet', FL.islet), stoneG = geo('stone', () => ROCKS.ok ? ROCKS.stones('stone') : FL.rock(17, { top: .62 })), shelfG = geo('shelf', () => { const m = FL.maker(); m.tube([[0, -.42, 0, .12], [0, -.3, 0, .55], [0, -.13, 0, .95], [0, -.04, 0, 1.02], [0, 0, 0, .96], [0, .001, 0, .5], [0, .002, 0, .01]], 20, (f, q) => q[1] < -.2 ? [1.25, 1.2, 1.05] : q[1] < -.02 ? [1.35, 1.3, 1.15] : [1, 1, 1].map((v, i) => v * lerp(.72, 1, q[3]))); return m.done(); }), G = (x, z) => sample(x, z) || 0;
  const grass = (d, n) => { for (let i = 0; i < n; i++) { const a = r(TAU), q = Math.sqrt(r()) * d.r * .8, s = r(.24, .14); isles3.push([d.x + Math.cos(a) * q, d.y - .02, d.z + Math.sin(a) * q, s, s, s, 0, r(TAU), 0, Q.bloom[i % Q.bloom.length]]); } };
  const chest = (t, d, face) => { t.end = d; t.cx = d.x; t.cy = d.y; t.cz = d.z; t.face = face; }; isles3.length = 0;
  // 1. up the ancient tree on shelves of fungus
  { const [cx, cz] = L.oak, y0 = G(cx, cz), t = { id: 0, name: 'The Ancient Tree', x: cx, z: cz, r: 18, steps: [] }, S = GIANT, tr = oakT.trunk, dir = r() < .5 ? 1 : -1; trials.push(t); L.giant = [cx, y0 - .3, cz, S, S, S, 0, 0, 0, Q.leaf[0]]; stems.push({ x: cx, z: cz, y0: y0 - .3, tr, S }); solid(cx, cz, 2.3, y0 + 2.2); let a = Math.atan2(K.F.z - cz, K.F.x - cx) + 1.2; const N = 13;
    for (let i = 0; i < N; i++) { const y = y0 + .75 + i * .95, [tx, tz, rr] = stem(stems[0], y), far = lerp(6.4, rr + .95, smooth(i / 4)), x = tx + Math.cos(a) * far, z = tz + Math.sin(a) * far, d = step(t, i < 3 ? { x, z, y: Math.max(y, G(x, z) + .75), r: 1.15, block: 1, h: 3 } : { x, z, y, r: 1.12 }); if (i < 3) put(stoneG, rockM, d, 1.35, 1.7, 1.3, -1.02, i * 2); else put(shelfG, capM, d, 1.18, 1.1, 1.18); a += dir * 3.05 / Math.max(far, 2.7); }
    const y = t.steps[N - 1].y + .8, [tx, tz, rr] = stem(stems[0], y), far = rr + 1.75, d = step(t, { x: tx + Math.cos(a + dir * .32) * far, z: tz + Math.sin(a + dir * .32) * far, y, r: 2.15 }); put(geo('deck', () => new T.CylinderGeometry(1, .96, .22, 18)), K.woodM, d, 2.2, 1, 2.2, -.11); for (let i = 0; i < 3; i++) { const b = a + dir * .32 + (i - 1) * .7, m = new T.Mesh(geo('prop', () => { const c = new T.CylinderGeometry(.09, .13, 1, 7); c.translate(0, .5, 0); return c; }), K.woodM); m.position.set(tx + Math.cos(b) * rr * .8, y - 2.3, tz + Math.sin(b) * rr * .8); m.scale.set(1, 2.6, 1); m.rotation.set(Math.sin(b) * .8, 0, -Math.cos(b) * .8); root.add(m); } chest(t, d, Math.atan2(Math.cos(a + dir * .32), Math.sin(a + dir * .32))); }
  // 2. stones and lily pads over the lake to a rock you can't climb from the water
  { const q = L.ponds[1], a = Math.atan2(K.F.z - q.z, K.F.x - q.x) + r(.5, -.5), ox = Math.cos(a), oz = Math.sin(a); let e0 = q.r * 1.3; while (shore(q, q.x + ox * e0, q.z + oz * e0) < 1.1) e0 -= .3; let d = 20.5; const p = { x: q.x + ox * (e0 - d), z: q.z + oz * (e0 - d), lv: q.lv }, t = { id: 1, name: 'The Lily Crossing', x: p.x, z: p.z, r: 23, steps: [] }; L.islet = p; trials.push(t); const n = 6, gap = (d - 5.6) / (n - 1); for (let i = 0; i < n; i++) { const e = d - i * gap, w = i ? (i % 2 ? 1 : -1) * r(1.7, 1.1) : 0, x = p.x + ox * e - oz * w, z = p.z + oz * e + ox * w, pad = i % 2 === 1, y = p.lv + (pad ? .1 : [.42, 0, .6, 0, .85, 0][i]) + (i === 5 ? .1 : 0), s = step(t, { x, z, y, r: pad ? 1.25 : 1.05, sink: pad ? .22 : 0, block: pad ? 0 : 1, h: 3 }); if (pad) put(geo('lilyB', FL.SMALL.lily), padM, s, 1.45, 1, 1.45, 0, i, false); else put(stoneG, rockM, s, 1.25, 1.5, 1.2, -.9, i * 2); }
    const s = t.steps[5]; s.move = [-oz * 1.5, 0, ox * 1.5, 5]; const top = step(t, { x: p.x, z: p.z, y: p.lv + 1.25, r: 3.3, block: 1, h: 4 }); put(isleG, islM, top, 3.45, 2.6, 3.45); grass(top, 12); chest(t, top, Math.atan2(ox, oz)); L.isletTree = [p.x - ox * 1.9, top.y - .1, p.z - oz * 1.9, .34, .34, .34, 0, 1, 0, Q.gold[0]]; }
  // 3. islands that hang in the air, two of them drifting
  { const [cx, cz] = L.high, y0 = G(cx, cz), t = { id: 2, name: 'The Sky Stones', x: cx, z: cz, r: 14, steps: [] }, N = 12, dir = r() < .5 ? 1 : -1; trials.push(t); let a = r(TAU); for (let i = 0; i < N; i++) { const R = 8.6, w = r(1.5, 1.2), x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, d = step(t, { x, z, y: Math.max(y0 + .8 + i * .98, i ? 0 : G(x, z) + .85), r: w }); if (i === 5 || i === 9) d.move = i === 5 ? [Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3, 4.6] : [0, .28, 0, 4]; put(isleG, islM, d, w * 1.06, w * (i ? 1.05 : .8), w * 1.06, 0, i); if (!d.move) grass(d, 3); a += dir * r(4.5, 4.1) / R; }
    const d = step(t, { x: cx, z: cz, y: t.steps[N - 1].y + .5, r: 4 }); put(isleG, islM, d, 4.15, 4.3, 4.15); grass(d, 16); const b = a - dir * .25; chest(t, d, Math.atan2(Math.cos(b), Math.sin(b))); L.skyTree = [cx - Math.cos(b) * 2.2, d.y - .1, cz - Math.sin(b) * 2.2, .42, .42, .42, 0, 2, 0, Q.leaf[1]]; }
  trials.forEach(t => { t.key = L.isle + '-' + t.id; t.got = K.S.hops.includes(t.key); if (!K.chest) return; const c = K.chest(L.isle, t.got); if (!c) return; c.g.position.set(t.cx, t.cy, t.cz); c.g.rotation.y = t.face; root.add(c.g); t.c = c; t.lid = t.got ? 1 : 0; t.ot = t.got ? 9 : -1; c.lid.rotation.x = -1.78 * t.lid; });
  // the way from one step to the next has to be possible: checked by the tests through this list
  L.hopsOk = trials.map(t => t.steps.map((s, i) => i ? +reach(t.steps[i - 1], s).toFixed(2) : 9));
};
const stem = (s, y) => { const h = (y - s.y0) / s.S, l = s.tr; let i = 1; while (i < l.length - 1 && l[i][1] < h) i++; const a = l[i - 1], b = l[i], t = clamp((h - a[1]) / (b[1] - a[1])); return [s.x + lerp(a[0], b[0], t) * s.S, s.z + lerp(a[2], b[2], t) * s.S, lerp(a[3], b[3], t) * s.S]; };

/* ---------- Animals ---------- */
let padM = null, islM = null, furM = null;
const beast = kind => { const deer = kind === 'deer', g = new T.Group(), b = new T.Group(), part = (f, x, y, z, p = b) => { const m = FL.maker(); f(m); const o = new T.Mesh(m.done(), furM); o.geometry.userData.keep = false; o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }; g.add(b); const I = L.isle, coat = FL.rgb(deer ? [0xa86a3c, 0xb5552c, 0xd6dce4, 0x8f7ad0][I] : [0x9a7a58, 0xb0703c, 0xf4f8ff, 0xa9a0e0][I]), pale = FL.rgb([0xf0dcc0, 0xf6d8b0, 0xffffff, 0xe8dcff][I]), dark = FL.rgb(0x2a2018), belly = (f, q, a) => Math.sin(a) > .35 ? pale : coat;
  if (deer) { part(m => { m.tube([[0, .92, -.62, .05], [0, .95, -.55, .2], [0, .98, -.25, .27], [0, .95, .1, .245], [0, .98, .38, .26], [0, 1.06, .56, .17], [0, 1.1, .64, .04]], 12, (f, q, a) => coat); m.ball(0, .8, .02, .19, .12, .42, pale); m.ball(0, 1.02, -.68, .07, .13, .07, pale); if (I !== 2) for (let i = 0; i < 14; i++) m.ball((i % 2 ? 1 : -1) * (.2 + (i % 3) * .015), 1.08 + (i % 3) * .045, -.45 + (i >> 1) * .13, .022, .022, .03, pale, 5, 4); }, 0, 0, 0);
    const n = new T.Group(); n.position.set(0, 1.06, .5); b.add(n); part(m => { m.tube([[0, -.08, 0, .16], [0, .2, .14, .115], [0, .48, .24, .09], [0, .58, .3, .06]], 10, () => coat); m.ball(0, .6, .36, .085, .1, .14, coat, 10, 8); m.tube([[0, .6, .4, .075], [0, .565, .56, .05], [0, .56, .61, .025]], 9, f => f > .7 ? dark : coat); [-1, 1].forEach(s => { m.ball(s * .075, .635, .42, .018, .024, .02, dark, 6, 5); m.tube([[s * .06, .67, .3, .03], [s * .15, .75, .26, .045], [s * .21, .8, .24, .01]], 6, () => coat); const h = FL.rgb(0xd9c29a); m.tube([[s * .035, .68, .3, .02], [s * .13, .86, .2, .017], [s * .2, 1.05, .22, .012], [s * .17, 1.2, .3, .005]], 6, () => h); m.tube([[s * .12, .85, .21, .014], [s * .13, .96, .33, .005]], 5, () => h); m.tube([[s * .19, 1.02, .22, .011], [s * .29, 1.13, .2, .004]], 5, () => h); }); }, 0, 0, 0, n);
    const legs = [[-.13, .4], [.13, .4], [-.13, -.45], [.13, -.45]].map(([x, z], i) => { const h = i > 1; return part(m => m.tube([[0, .08, 0, h ? .12 : .09], [0, -.2, h ? -.03 : .01, .06], [0, -.45, h ? .04 : 0, .036], [0, -.8, 0, .028], [0, -.93, .02, .034]], 7, f => f > .93 ? dark : coat), x, .93, z); }); return { g, b, n, legs, v: 8.2, scare: 11, r: .5, kind }; }
  part(m => { m.tube([[0, .16, -.2, .02], [0, .19, -.15, .105], [0, .2, 0, .125], [0, .185, .13, .085], [0, .18, .18, .02]], 9, () => coat); m.ball(0, .2, -.23, .05, .05, .045, pale, 7, 5); }, 0, 0, 0); const n = new T.Group(); n.position.set(0, .24, .15); b.add(n); part(m => { m.ball(0, .06, .05, .07, .07, .085, coat, 9, 7); m.ball(0, .035, .125, .03, .025, .02, pale, 6, 5); [-1, 1].forEach(s => { m.ball(s * .05, .08, .09, .012, .016, .012, dark, 5, 4); m.tube([[s * .025, .1, .02, .018], [s * .04, .2, -.02, .027], [s * .05, .28, -.05, .006]], 6, () => coat); }); }, 0, 0, 0, n); const legs = [[-.06, .1], [.06, .1], [-.075, -.1], [.075, -.1]].map(([x, z], i) => part(m => m.tube([[0, .03, 0, i > 1 ? .055 : .03], [0, -.07, .02, .025], [0, -.13, .05, .02]], 6, () => coat), x, .14, z)); return { g, b, n, legs, v: 6.6, scare: 7, r: .25, kind, hop: 1 }; };
const animals = () => { const r = FL.seeded(L.seed + 40); critters = []; for (let i = 0; i < 15; i++) { const c = beast(i < 6 ? 'deer' : 'hare'); let x = 0, z = 0; for (let k = 0; k < 40; k++) { const a = r(TAU), d = Math.sqrt(r()) * K.R * .85; x = K.F.x + Math.cos(a) * d; z = K.F.z + Math.sin(a) * d; if (open(x, z, 3) && K.pathD(x, z) > 8 && !(K.joined() && hyp(x, z) < 225) && hyp(x - K.CAMP.x, z - K.CAMP.z) > 25) break; } const s = i < 6 ? r(1.12, .92) : r(1.25, .95); c.g.scale.setScalar(s); Object.assign(c, { x, z, hx: x, hz: z, face: r(TAU), t: r(9), wait: r(4), go: 0, spd: 0, turn: 0, ph: r(TAU), head: 0 }); root.add(c.g); critters.push(c); } };
const roam = (c, dt) => { const P = K.P, d = hyp(c.x - P.x, c.z - P.z); c.g.visible = d < 120; if (d > 120) return; c.t += dt; c.wait -= dt; if (d < c.scare * (c.go > 1 ? 1.7 : P.spd > 5 ? 1 : .62) && !K.cave) { c.go = 2; c.wait = r01(2.2, 1.2); c.turn = Math.atan2(c.x - P.x, c.z - P.z) + Math.sin(c.t * 2) * .5; } else if (c.wait < 0) { c.go = c.go || Math.random() < .5 ? 0 : 1; c.wait = r01(c.go ? 4 : 7, 2); const h = hyp(c.x - c.hx, c.z - c.hz) > 35; c.turn = h ? Math.atan2(c.hx - c.x, c.hz - c.z) : r01(TAU); }
  const want = c.go === 2 ? c.v : c.go ? c.hop ? 1.5 : 1.1 : 0; c.spd += (want - c.spd) * Math.min(1, dt * 5); const nx = c.x + Math.sin(c.face) * (c.r + c.spd * .35 + .6), nz = c.z + Math.cos(c.face) * (c.r + c.spd * .35 + .6); if (c.spd > .1 && (!open(nx, nz, .8) || K.inland(nx, nz) < 4 || (K.joined() && hyp(nx, nz) < 205))) c.turn = c.face + (c.side = c.side || (Math.random() < .5 ? 1 : -1)) * 1.6; else if (Math.random() < dt) c.side = 0;
  c.face += Math.atan2(Math.sin(c.turn - c.face), Math.cos(c.turn - c.face)) * Math.min(1, dt * (c.go === 2 ? 7 : 2.4)); c.x += Math.sin(c.face) * c.spd * dt; c.z += Math.cos(c.face) * c.spd * dt; for (const s of near(c.x, c.z)) { const dx = c.x - s[0], dz = c.z - s[1], q = hyp(dx, dz), m = s[2] + c.r; if (q < m && q > .01) { c.x = s[0] + dx / q * m; c.z = s[1] + dz / q * m; } }
  const y = K.height(c.x, c.z), run = clamp(c.spd / c.v), e = 1.2, y2 = K.height(c.x + Math.sin(c.face) * e, c.z + Math.cos(c.face) * e); c.ph += dt * (c.hop ? 7 + run * 9 : 3 + c.spd * 1.55) * (c.spd > .15 ? 1 : 0); c.g.position.set(c.x, y, c.z); c.g.rotation.y = c.face; const hop = c.hop || run > .5 ? Math.max(0, Math.sin(c.ph)) * (c.hop ? .12 + run * .22 : .3 * run) : 0; c.b.position.y = hop; c.b.rotation.x = -Math.atan2(y2 - y, e) * .8 + (c.spd > .2 ? Math.cos(c.ph) * (.05 + run * .13) : 0);
  const sw = clamp(c.spd / 1.1) * (.38 + run * .5); c.legs.forEach((l, i) => { l.rotation.x = c.spd < .12 ? 0 : run > .5 || c.hop ? Math.sin(c.ph + (i > 1 ? 1.9 : 0) + (i % 2) * .35) * sw : Math.sin(c.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * sw; }); const eat = c.go === 0 && !(d < c.scare * 1.8) && Math.sin(c.t * .5 + c.hx) > -.2; c.head += ((eat ? 1 : 0) - c.head) * Math.min(1, dt * 3); c.n.rotation.x = c.head * (c.hop ? .5 : 1.75) + Math.sin(c.t * 5) * .03 * c.head; c.n.rotation.y = eat ? 0 : Math.sin(c.t * .8) * .5 * (1 - run); };
const r01 = (a = 1, b = 0) => b + Math.random() * (a - b);
const flyers = () => { const r = FL.seeded(L.seed + 60), Q = hues(), at = [], way = [], tint = [], add = (x, y, z, a, b, c, d) => { at.push(x, y, z, r()); way.push(a, b, c, d); }, flowers = L.flowers; for (let i = 0; i < 90 && flowers.length; i++) { const f = flowers[Math.floor(r(flowers.length)) % flowers.length]; add(f[0], f[1] + r(1.5, .7), f[2], r(2.6, .9), r(2.6, .9), r(.7), 1); tint.push(...FL.rgb(Q.fly[i % Q.fly.length])); } const n = at.length / 4;
  for (let i = 0; i < 26; i++) { const a = r(TAU), d = Math.sqrt(r()) * K.R * .8; add(K.F.x + Math.cos(a) * d, r(34, 21), K.F.z + Math.sin(a) * d, r(34, 14), r(34, 14), r(.6), 2); tint.push(...FL.rgb([0xffffff, 0x5a4a40, 0xf4f8ff, 0x3f3a6a][L.isle])); }
  const make = (big, from, to) => { const m = FL.maker(), s = big ? .62 : .085; if (big) { m.ball(0, 0, 0, .07, .07, .26, [1, 1, 1], 6, 5); m.strip([[new T.Vector3(0, 0, .13), new T.Vector3(0, 0, -.12), new T.Vector3(0, 1, 0), 0, 1], [new T.Vector3(s * .5, 0, .16), new T.Vector3(s * .5, 0, -.07), new T.Vector3(0, 1, 0), 0, .95], [new T.Vector3(s, 0, .02), new T.Vector3(s, 0, -.02), new T.Vector3(0, 1, 0), 0, .8]]); m.strip([[new T.Vector3(0, 0, .13), new T.Vector3(0, 0, -.12), new T.Vector3(0, 1, 0), 0, 1], [new T.Vector3(-s * .5, 0, .16), new T.Vector3(-s * .5, 0, -.07), new T.Vector3(0, 1, 0), 0, .95], [new T.Vector3(-s, 0, .02), new T.Vector3(-s, 0, -.02), new T.Vector3(0, 1, 0), 0, .8]]); } else [-1, 1].forEach(q => { const v = (x, z) => new T.Vector3(q * x * s, 0, z * s), u = new T.Vector3(0, 1, 0); m.strip([[v(.05, .3), v(.05, -.2), u, 0, .45], [v(.6, 1), v(.55, -.15), u, 0, 1.2], [v(1.05, .75), v(.85, .1), u, 0, 1]]); m.strip([[v(.05, -.05), v(.05, -.5), u, 0, .45], [v(.7, -.1), v(.5, -.95), u, 0, 1.1], [v(.85, -.45), v(.7, -.85), u, 0, .9]]); });
    const g = m.done(), i = new T.InstancedBufferGeometry(); Object.assign(i.attributes, g.attributes); i.index = g.index; i.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(at.slice(from * 4, to * 4)), 4)); i.setAttribute('way', new T.InstancedBufferAttribute(new Float32Array(way.slice(from * 4, to * 4)), 4)); i.setAttribute('tint', new T.InstancedBufferAttribute(new Float32Array(tint.slice(from * 3, to * 3)), 3)); i.instanceCount = to - from; const o = new T.Mesh(i, FL.wings()); o.frustumCulled = false; root.add(o); return o; }; if (n) make(false, 0, n); make(true, n, at.length / 4); };
const drift = (mist, glow, beam) => { const r = FL.seeded(L.seed + 80), Q = hues(), cols = [[1, .95, .45], [1, .7, .3], [.8, .95, 1], [.6, 1, .95]][L.isle], spark = glow.map(g => g.slice()); for (let i = 0; i < 240 && L.groves.length; i++) { const t = L.groves[Math.floor(r(L.groves.length)) % L.groves.length], x = t[0] + r(3, -3), z = t[1] + r(3, -3); spark.push([x, sample(x, z) || 0, z, r(1, -1), r(), r(1, -1), 1]); }
  const pts = (l, k) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.flatMap(q => q.slice(0, 3)), 3)); g.setAttribute('seed', new T.Float32BufferAttribute(l.flatMap(q => q.slice(3, 7)), 4)); g.setAttribute('tint', new T.Float32BufferAttribute(l.flatMap(() => cols), 3)); const o = new T.Points(g, FL.puffs()); o.frustumCulled = false; o.renderOrder = 5; root.add(o); return o; }; pts(mist); L.sparks = pts(spark);
  const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(2, 1, 1, 6); Object.assign(g.attributes, p.attributes); g.index = p.index; g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(beam.flat()), 4)); g.instanceCount = beam.length; const o = L.beams = new T.Mesh(g, FL.beams()); FL.beams().uniforms.power.value = Q.beam; o.frustumCulled = false; o.renderOrder = 6; root.add(o); };
/* ---------- Finding places ---------- */
const TITLE = { watchtower: ['The Old Watchtower', 'Broken Tower', 'Signal Tower'], keep: ['The Fallen Keep', 'Lonely Hold', 'Ruined Castle'], farm: ['Hillside Farm', 'Quiet Homestead', 'Old Farm'], jetty: ["Fisher's Jetty", 'Old Landing'], pillars: ['Broken Pillars', 'Forgotten Hall'], graves: ['Old Graves', 'Quiet Graveyard'], crates: ['Left Supplies'], banners: ['Torn Banners'], circle: ['Standing Stones', 'Stone Circle'], ruin: ['Ruined House', 'Old Ruin'], camp: ['Empty Camp', "Traveler's Camp"], shrine: ['Wayside Shrine'], bridge: ['Old Bridge'] }, PIC = { watchtower: 'tower', keep: 'tower', farm: 'house', jetty: 'boat', pillars: 'ruin', graves: 'church', circle: 'circle', ruin: 'ruin', camp: 'tent', shrine: 'church' };
const nameOf = s => { const l = TITLE[s.kind] || [s.kind[0].toUpperCase() + s.kind.slice(1)], k = L.sites.filter(o => !o.small && o.kind === s.kind).indexOf(s); return l[k % l.length]; }, idOf = s => L.isle + '-' + Math.round(s.x) + '-' + Math.round(s.z);
const sights = S => L && L.isle === S.isle ? L.sites.filter(s => !s.small && (S.seen || []).includes(idOf(s))).map(s => ({ id: 'site' + idOf(s), icon: PIC[s.kind] || 'ruin', tone: 'place', group: 'Places', name: nameOf(s), sub: s.tor ? 'The highest point of this floor' : 'You found this place', x: s.x, z: s.z })) : [];
let siteT = 0; const discover = (dt, P) => { if ((siteT -= dt) > 0) return; siteT = .5; const S = K.S; if (!Array.isArray(S.seen)) S.seen = []; for (const s of L.sites) { if (s.small || hyp(P.x - s.x, P.z - s.z) > s.r + 9 || !K.calm()) continue; const id = idOf(s); if (S.seen.includes(id)) continue; S.seen.push(id); if (S.seen.length > 400) S.seen.shift(); K.store(); K.banner(nameOf(s), 'You found a place. It is on your map now', 2.6); break; } };

/* ---------- Places people built ---------- */
const roadside = [];
const places = () => { roadside.length = 0; L.built = []; if (!window.SITES || SITES.ready === false) return; L.sites.forEach(s => { const c = Math.cos(s.face), n = Math.sin(s.face), out = (x, z) => [s.x + x * c + z * n, s.z - x * n + z * c]; let b = null; try { b = SITES.build(s.kind, { isle: L.isle, seed: s.seed, low: K.lite, level: s.lv, height: (x, z) => { const q = out(x, z); return sample(q[0], q[1]) || 0; } }); } catch (e) { console.warn('place', s.kind, e.message); } if (!b) return;
    b.group.position.set(s.x, 0, s.z); b.group.rotation.y = s.face; root.add(b.group); if(s.small)roadside.push(b.group); (b.solids || []).forEach(([x, z, r, top]) => { const q = out(x, z); solid(q[0], q[1], r, top); }); (b.decks || []).forEach(d => { const [x, z] = out(d.x, d.z); decks.push({ h: .5, dip: 0, x, y: d.y, z, x0: x, y0: d.y, z0: z, r: d.r, h: d.h || .5, block: d.block }); }); L.built.push(s); }); };

/* ---------- The town's own trees, hedges and flower beds ---------- */
const townPlants = () => { const t = K.joined() && K.townGreen && K.townGreen(); if (!t || !FL.green) return; const Q = hues(), r = FL.seeded(5), by = {}, kinds = ['oak0', 'oak1', 'maple', 'birch', 'oak2'], add = (k, e) => (by[k] = by[k] || []).push(e), leaf = l => new T.Color(l[Math.floor(r(l.length)) % l.length]).offsetHSL(0, 0, r(.03, -.03)).getHex();
  t.trees.forEach(e => { const k = kinds[Math.floor(r(5)) % 5], s = e[3] * r(.62, .52); add(k, [e[0], e[1] - .06, e[2], s, s, s, 0, e[4], 0, leaf(Q.leaf)]); }); Object.entries(by).forEach(([k, l]) => crowd(formsOf(k, Q), 460, l, 8, 24));
  const low = (k, l) => { if (l.length) crowd(FL.green.small1(k), FL.green.FAR[k], l, 1.2, 20); };
  low('shrubB', t.shrubs.map(e => { const s = r(.98, .8); return [e[0] + r(.12, -.12), e[1], e[2] + r(.12, -.12), e[3] * s, e[4] * s, e[5] * s, 0, r(TAU), 0, leaf(Q.shrub)]; })); const beds = [[], []]; t.blooms.forEach((e, i) => { const s = r(.9, .6); beds[i % 3 ? 0 : 1].push([e[0], e[1], e[2], s, s, s, 0, r(TAU), 0, e[7]]); }); low('daisy', beds[0]); low('bell', beds[1]); };

/* ---------- Building a floor ---------- */
const clear = () => { if (!root) return; crowds.forEach(c => c.clear()); crowds = []; K.scene.remove(root); root.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); root = null; };
const build = ({ pal, sink }) => {
  clear(); ground(); root = new T.Group(); K.scene.add(root); grid.clear(); const Q = hues(); if (!barkM) { barkM = eco(K.W_M(0xffffff, 'bark', .9, { vertexColors: true })); rockM = eco(FL.mossy(0xffffff, .42, 0xffffff)); islM = eco(FL.mossy(0xffffff, .5, 0xffffff)); capM = K.M(0xffffff, { vertexColors: true, flatShading: false }); padM = K.M(0xffffff, { vertexColors: true, flatShading: false, side: T.DoubleSide }); furM = K.S_M(0xffffff, { vertexColors: true, kind: 'fur', st: .12 }); }
  FL.U.gain.value = [1.12, 1.15, 1.5, 1.2][L.isle]; barkM.color.set(Q.bark); rockM.color.set(Q.rock); islM.color.set(Q.rock); [rockM, islM].forEach(m => m.userData.moss.value.set(Q.moss).multiplyScalar(L.isle === 2 ? .85 : .62)); capM.color.set([0xe07a3c, 0xd05a30, 0x9fd8ee, 0xc070e0][L.isle]); padM.color.set(L.isle === 2 ? 0x9fd0c8 : L.isle === 3 ? 0x4fc0b0 : 0x6fae3c);
  if (FL.green) FL.green.season(L.isle);
  if (FL.U.straw) FL.U.straw.value.set(FL.HUES[L.isle].straw);
  trialsUp(); places(); const { shade, beam } = plant(pal); soil(shade); land(sink); waters(); const { mist, glow } = walls(); bridge();
  const giant = geo('giantT', FL.TREES.giant); formsOf.giant = giant; crowd(formsOf('giant', Q), 500, [L.giant], 40); crowd(formsOf('poplar', Q), 300, [L.isletTree, L.skyTree], 8); crowd([{ from: 0, to: 1e9, parts: [{ g: geo('bloom', FL.SMALL.bloom), m: FL.leafy('bloomL', { tex: 'bloom', airy: '.3' }) }] }], 90, isles3.slice(), 1);
  { const moss = rockM.userData.moss.value; Object.entries(kin).forEach(([k, m]) => { m.color.set(k[0] === 'b' ? Q.bark : Q.rock); if (k[0] === 'r') m.userData.moss.value.copy(moss); }); }
  FL.driftLeaves(crowd,L.specials,L.seed); townPlants(); animals(); flyers(); drift(mist, glow, beam); FL.grass(root); { const first = FL.blades[0].o; first.onBeforeRender = () => FL.shade(K.sun); first.renderOrder = -2; } frame(true);
};

/* ---------- Your feet ---------- */
const P0 = { water: 0 }; let splashT = 0, coyote = 0, wish = 0, apex = 0;
const under = (d, x, z, pad) => hyp(x - d.x, z - d.z) < d.r + pad;
let climb = 0; const slide = (P, dt) => { // uphill is slower, and where it is too steep to stand your feet slip back down
  climb = 0; if (P.jump || P.on || (K.joined() && hyp(P.x, P.z) < 200) || bridgeTop(P.x, P.z) > -9) { P0.x = P.x; P0.z = P.z; return; } const e = .9, gx = (read(fld.H, P.x + e, P.z, 0) - read(fld.H, P.x - e, P.z, 0)) / 2 / e, gz = (read(fld.H, P.x, P.z + e, 0) - read(fld.H, P.x, P.z - e, 0)) / 2 / e, s = hyp(gx, gz), vx = P.x - (P0.x === undefined ? P.x : P0.x), vz = P.z - (P0.z === undefined ? P.z : P0.z), v = hyp(vx, vz); if (v > .001 && v < 1) climb = clamp((vx * gx + vz * gz) / v, 0, 2);
  if (s > 1.25) { const k = Math.min(7, (s - 1.15) * 7) * dt / s, o = { x: P.x - gx * k, z: P.z - gz * k }; P.x = o.x; P.z = o.z; } P0.x = P.x; P0.z = P.z; };
const waterAt = (x, z) => {
  if (K.cave || !root) return [-9, 0];
  const radius = hyp(x, z);
  // The town's moat is rendered separately from the wild rivers and lakes.
  if (K.joined() && radius < 178) return [radius >= 147 && radius <= 167.5 ? 1 : -9, -1];
  return wetAt(x, z);
};
const resetFoot = () => {
  const P = K.P;
  P.jump = P.vy = P0.water = splashT = coyote = wish = climb = 0;
  P.on = null;
  P0.x = P.x;
  P0.z = P.z;
  apex = P.y;
};
const foot = dt => {
  const P = K.P;
  if (!K.cave && root) slide(P, dt);
  else climb = 0;
  let ground = K.height(P.x, P.z), on = null;
  if (!K.cave && root) {
    for (const d of decks) {
      if (d.y > ground && under(d, P.x, P.z, .22) && d.y <= P.y + (P.jump && P.vy > 0 ? .12 : .5)) {
        ground = d.y;
        on = d;
      }
    }
  }
  if(K.cave)ground=K.spanGround(P,ground);
  const beforeY=P.y;
  const impact = fly(P, ground, dt, on);
  if(K.cave && P.y>beforeY)K.spanCeiling(P,beforeY);
  if(K.cave&&!P.jump)K.onStone(P);
  if (P.on && P.on.move && !P.jump) { P.x += P.on.vx || 0; P.z += P.on.vz || 0; }
  const [wet, surface] = waterAt(P.x, P.z);
  const wasWet = P0.water > 0;
  const depth = wet > 0 ? surface - P.y : 0;
  P0.water = depth >= (wasWet ? .025 : .06) ? clamp(depth, 0, 1.2) : 0;

  if (P0.water && !wasWet) {
    const speed = impact ? impact.speed : P.jump ? Math.max(0, -P.vy) : 0;
    const force = clamp(speed / 16, 0, 1);
    WATER.ring(P.x, P.z, .65 + force * .3);
    K.burst(P.x, surface + .08, P.z, Math.round(16 + force * 22), 0xe6fbff, 3 + force * 3, .08, 2 + force * 3);
    K.noiseS(.2, 850 + force * 450, .09);
    splashT = .35;
  } else if (P0.water && P.spd > .5 && (splashT -= dt) <= 0) {
    splashT = .65 / (1 + P.spd * .3);
    K.burst(P.x, surface + .06, P.z, 6, 0xe6fbff, 2.4, .065, 1.5);
    K.noiseS(.1, 950, .06);
  }
  if (impact) {
    K.landed(impact.speed > 9, impact.drop, P0.water);
    if (wish > 0 && P.hp > 0) { wish = 0; spring(); }
  }
};
const fly = (P, ground, dt, on) => {
  wish = Math.max(0, wish - dt);
  coyote = Math.max(0, coyote - dt);
  if (P.jump) {
    P.vy -= GRAV * dt * (P.vy <= 0 ? DESCENT_GRAVITY : 1);
    P.y += P.vy * dt;
    apex = Math.max(apex, P.y);
    if (P.vy <= 0 && P.y <= ground) {
      const impact = { speed: -P.vy, drop: Math.max(0, apex - ground) };
      P.y = ground;
      P.jump = P.vy = 0;
      P.on = on;
      P.land = impact.speed > 9 ? .26 : .14;
      return impact;
    }
  } else if (P.y - ground > .6) {
    P.jump = 1;
    P.vy = 0;
    coyote = .12;
    apex = P.y;
    P.on = null;
  } else {
    P.y = ground;
    P.on = on;
  }
};
const spring = () => {
  apex = coyote > 0 ? Math.max(apex, K.P.y) : K.P.y;
  K.P.jump = 1;
  K.P.vy = JUMP;
  K.P.on = null;
  coyote = 0;
  K.hopped();
};
const leap = () => { const P = K.P; if (!P.jump || coyote > 0) spring(); else wish = .14; return true; }; // pressing just before you land, or just after a ledge, still counts
const aloft = () => !!root && !K.cave && K.P.y - K.height(K.P.x, K.P.z) > 1.5;
const waterDrag = (sprint = false) => 1 - (sprint ? .36 : .56) * clamp(P0.water / .55);
const drag = sprint => waterDrag(sprint) * (1 - .42 * smooth((climb - .35) / .9));
const collide = (o, rad) => { const me = o === K.P, y = me ? o.y : -1e9; for (const s of near(o.x, o.z)) { if (y > s[3] - .35) continue; const dx = o.x - s[0], dz = o.z - s[1], d = hyp(dx, dz), m = s[2] + rad; if (d < m && d > .001) { o.x = s[0] + dx / d * m; o.z = s[1] + dz / d * m; } }
  if (!root) return; const push = (x, z, m) => { const dx = o.x - x, dz = o.z - z, d = hyp(dx, dz); if (d < m && d > .001) { o.x = x + dx / d * m; o.z = z + dz / d * m; } }; if (!me) { for (const d of decks) if (d.block) push(d.x, d.z, d.r + rad * .8); return; }
  for (const d of decks) if (d.block && y < d.y - .5 && y + 1.5 > d.y - d.h) push(d.x, d.z, d.r + rad * .7); for (const s of stems) if (y > s.y0 + 1.6) { const [x, z, r] = stem(s, y + .6); push(x, z, r + rad * .7); } for (const t of trials) if (t.c && Math.abs(y - t.cy) < 1) push(t.cx, t.cz, .78 + rad * .7);
  if (L.bridge) { const b = L.bridge, dx = o.x - b.x, dz = o.z - b.z, a = dx * b.c - dz * b.s, f = dx * b.s + dz * b.c; if (Math.abs(a) < b.w + .5 && Math.abs(f) < 3 && y < b.lv + .1) { const q = (a < 0 ? -1 : 1) * (b.w + .5) - a; o.x += q * b.c; o.z -= q * b.s; } } };

/* ---------- While you play ---------- */
let told = null, nearT = null, birdT = 2, fishT = 4, snd = null, sndT = 0, clock = 0;
const REWARD = [[40, 1], [90, 1], [160, 2], [320, 2]], POINT = 2; // coins and potions in a jump course's chest, per floor. POINT: the course (its id) whose chest also holds a skill point, The Sky Stones. game.js counts it from S.hops
const tick = dt => {
  if (!root) return; clock += dt; const P = K.P; hear(dt); if (K.cave) return;
  for (const d of moving) { if (d.move) { const w = Math.sin(clock * TAU / d.move[3] + d.x0), x = d.x0 + d.move[0] * w, z = d.z0 + d.move[2] * w; d.vx = x - d.x; d.vz = z - d.z; d.x = x; d.z = z; d.y = d.y0 + d.move[1] * w; } const on = P.on === d && !P.jump; d.dip += ((on ? d.sink || 0 : 0) - d.dip) * Math.min(1, dt * 3); if (d.sink) d.y = d.y0 - d.dip + (d.move ? d.move[1] : 0); d.o.position.set(d.x, d.y + d.oy, d.z); }
  critters.forEach(c => roam(c, dt)); discover(dt, P); nearT = null;
  for (const t of trials) { const d = hyp(P.x - t.x, P.z - t.z); if (!t.got && d < t.r + 4 && told !== t && K.calm()) { told = t; K.banner(t.name, t.id === POINT ? 'Jump your way to the chest. It holds a skill point' : 'Jump your way to the chest', 3); } else if (told === t && d > t.r + 26) told = null; if (!t.c) continue; if (t.ot >= 0 && t.ot < 9) { t.ot += dt; const k = clamp((t.ot - .25) / .6), q = 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; t.c.lid.rotation.x = -1.78 * (t.ot < .25 ? 0 : q); if (t.ot < 2.2 && Math.random() < dt * 24) K.burst(t.cx + r01(.4, -.4), t.cy + .9, t.cz + r01(.3, -.3), 1, 0xffd873, .8, .05, 3.6); } else if (t.ot < 0 && hyp(P.x - t.cx, P.z - t.cz) < 2.3 && Math.abs(P.y - t.cy) < 1.2) nearT = t; }
  if ((fishT -= dt) < 0) { fishT = r01(7, 3); const p = L.ponds.filter(q => hyp(q.x - P.x, q.z - P.z) < q.r + 26 && q.r > 6)[0]; if (p) { const a = r01(TAU), d = r01(p.r * .6), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; leapFish(x, p.lv, z); } } if (fish.t < 1) { fish.t += dt * 1.25; const t = fish.t, o = fish.o; o.visible = t < 1; o.position.set(fish.x + fish.dx * t, fish.y + Math.sin(t * Math.PI) * .95 - .15, fish.z + fish.dz * t); o.rotation.set((t - .5) * 2.6, Math.atan2(fish.dx, fish.dz), 0); if (t >= 1) { K.burst(o.position.x, fish.y + .05, o.position.z, 9, 0xe6fbff, 2.2, .06, 2); K.noiseS(.14, 1200, .05); } }
};
const fish = { t: 9, o: null }; const leapFish = (x, y, z) => { if (!fish.o || !fish.o.parent) { const m = FL.maker(), c = FL.rgb([0xc9d8e0, 0xe8904a, 0xa8d0f0, 0xe0a0ff][L.isle]); m.tube([[0, 0, -.24, .01], [0, 0, -.15, .035], [0, 0, 0, .075], [0, 0, .14, .05], [0, 0, .2, .01]], 8, () => c); m.tube([[0, 0, -.2, .02], [0, .07, -.32, .035], [0, .1, -.36, .004]], 5, () => c); m.tube([[0, 0, -.2, .02], [0, -.07, -.32, .035], [0, -.1, -.36, .004]], 5, () => c); fish.o = new T.Mesh(m.done(), furM); fish.o.geometry.userData.keep = false; root.add(fish.o); } const a = r01(TAU); Object.assign(fish, { t: 0, x, y, z, dx: Math.cos(a) * 1.5, dz: Math.sin(a) * 1.5 }); K.burst(x, y + .05, z, 7, 0xe6fbff, 2, .06, 2); };
const take = () => { const t = nearT; if (!t) return; t.got = true; t.ot = 0; nearT = null; const [c, n] = REWARD[L.isle], S = K.S, id = SUPPLIES.prize(S, L.isle), q = SUPPLIES.get(id), k = SUPPLIES.add(S, id, n), coin = c + (n - k) * Math.round(q.cost / 2); S.hops.push(t.key); S.coin += coin; K.store(); K.won(t.cx, t.cy, t.cz); K.banner('Treasure found', [`${coin} coins`, k ? `${k} ${q.name}${k > 1 ? 's' : ''}` : '', t.id === POINT ? '1 skill point' : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1') + `. ${trials.filter(q => q.got).length} of ${trials.length} chests on this floor`, 3.6); return L.isle; };
// what you hear: falling water, the stream, wind in the leaves, birds by day and crickets by night
const hear = dt => { const A = K.audio(); if (!A.ac) return; if (!snd) { const ac = A.ac, len = ac.sampleRate * 3, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l = l * .86 + (Math.random() * 2 - 1) * .14; d[i] = l * 3; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[len - 4000 + i] * (1 - k); } const ch = (type, f, q) => { const s = ac.createBufferSource(), p = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (len - 4000) / ac.sampleRate; p.type = type; p.frequency.value = f; p.Q.value = q; g.gain.value = 0; s.connect(p); p.connect(g); g.connect(A.fx); s.start(0, Math.random() * 2); return g.gain; }; snd = { fall: ch('lowpass', 1500, .4), run: ch('bandpass', 1900, .8), wind: ch('lowpass', 420, .3) }; }
  if ((sndT -= dt) > 0) return; sndT = .2; const P = K.P, out = K.cave || (K.joined() && hyp(P.x, P.z) < 172), t = A.ac.currentTime, set = (g, v) => g.setTargetAtTime(v, t, .35); if (out || !shown) { set(snd.fall, 0); set(snd.run, 0); set(snd.wind, 0); return; }
  let f = 0; L.sheets.forEach(([b]) => { f = Math.max(f, clamp(1 - (hyp(P.x - b.x, P.z - b.z) - 4) / 46)); }); const q = river(P.x, P.z)[0]; set(snd.fall, f * f * .34); set(snd.run, clamp(1 + (q - 1) / 13) * .09); set(snd.wind, .05 + .035 * Math.sin(clock * .4)); if ((birdT -= .2) < 0) { birdT = r01(6, 1.6); if (night > .6) { for (let i = 0; i < 5; i++) K.tone(4300, .035, 'sine', .008, 4350, i * .06); return; } const v = r01(.022, .008), b = r01(3400, 2100), n = 2 + Math.floor(Math.random() * 4), k = Math.random(); for (let i = 0; i < n; i++) k < .5 ? K.tone(b * r01(1.12, .92), r01(.11, .06), 'sine', v, b * r01(1.35, .8), i * r01(.17, .11)) : K.tone(b, .16, 'sine', v, b * (i % 2 ? .82 : 1.16), i * .21); } };

/* ---------- Drawing ---------- */
const fr = {}, seen = {}; let force = true, allOn = false;
const see = (v, all = false) => { // The game polls visibility every 200ms. Reuse the lists until something changes.
  const changed = shown!==v || allOn!==all;
  shown = v; allOn = all; if (!root) return; root.visible = v;
  if (changed || all) force = true; FL.U.whole.value = all ? 1 : 0; if (v && all) { for(const item of roadside)item.visible=true; crowds.forEach(c => c.draw(K.P, () => true, 1, true)); FL.blades.forEach(b => { b.o.visible = false; }); [L.beams, L.sparks].forEach(o => { if (o) o.visible = false; }); } };
const frame = (now = false) => { // picks what to draw: called once per picture, after the camera has moved
  if (!root || !shown || (allOn && !now)) { if (!allOn) return; } const cam = K.cam, e = cam.position, f = K.scene.fog; FL.light(K.sun, K.hemi, f, K.sunDir, e); WATER.frame(K.sky, K.P, P0.water); if (window.ROCKS) ROCKS.cull(e); const air = window.ATMOS && ATMOS.on ? ATMOS.tier : 'high', aim = K.lite ? .62 : air === 'low' ? .78 : air === 'medium' ? .9 : 1, N = FL.U.near, H = FL.U.thick; if (Math.abs(N.value - aim) > .001) { N.value += clamp(aim - N.value, -.002, .002); H.value += clamp((K.lite ? .6 : 1) - H.value, -.004, .004); force = true; } const foe = FL.U.foe.value; foe.set(K.P.x, K.P.z, aloft() || K.P.jump ? 0 : 1); FL.puffs().uniforms.px.value = K.px() / Math.tan(cam.fov * Math.PI / 360) * .5; if (L.sparks) L.sparks.visible = true;
  cam.updateMatrixWorld(); const q = cam.quaternion;
  const sunMoved = !seen.sun || seen.sun.distanceToSquared(K.sunDir)>.000025;
  if (!now && !force && !sunMoved && seen.zoom === cam.zoom && seen.aspect === cam.aspect && seen.x !== undefined && hyp(e.x - seen.x, e.z - seen.z) < .2 && Math.abs(e.y - seen.y) < .5 && 1 - Math.abs(q.x * seen.q.x + q.y * seen.q.y + q.z * seen.q.z + q.w * seen.q.w) < 6e-6 && seen.fov === cam.fov) return; force = false;
  // Only small roadside props have this range. Landmarks, trees and
  // gameplay interactions stay independent of the detail culler.
  for(const item of roadside){
    const d2=item.position.distanceToSquared(e);
    item.visible=d2<(item.visible ? 192*192 : 182*182);
  }
  (seen.sun ||= new T.Vector3()).copy(K.sunDir);
  (seen.q ||= new T.Quaternion()).copy(q);
  Object.assign(seen, { x:e.x, y:e.y, z:e.z, fov:cam.fov, zoom:cam.zoom, aspect:cam.aspect }); FL.blades.forEach(b => { b.o.visible = true; }); [L.beams, L.sparks].forEach(o => { if (o) o.visible = true; });
  fr.m = fr.m || new T.Matrix4(); fr.f = fr.f || new T.Frustum(); fr.s = fr.s || new T.Sphere(); fr.f.setFromProjectionMatrix(fr.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const vis = (x, z, r, y) => { fr.s.center.set(x, y === undefined ? sample(x, z) || 0 : y, z); fr.s.radius = r + .8; return fr.f.intersectsSphere(fr.s); }; if (WATER.aim) WATER.aim(cam); const glass = WATER.plane && WATER.plane.seen, seenToo = glass ? (x, z, r, y) => vis(x, z, r, y) || (r > 2 && glass.intersectsSphere(fr.s)) : vis; const k = N.value, s = K.sunDir, sl = Math.hypot(s.x, s.z) || 1, ux = s.z / sl, uz = -s.x / sl, wide = K.sun.shadow.camera.right + 2, P = K.P;
  const cast = (x, z, r) => { const dx = x - P.x, dz = z - P.z; return Math.abs(dx * ux + dz * uz) < wide + r && Math.abs((dx * s.x + dz * s.z) / sl * s.y) < wide + r; }; crowds.forEach(c => c.draw(e, glass && c.size >= 3 ? seenToo : vis, k, false, cast)); L.blades = FL.lay(e, vis, k, K.joined()); L.nets = lay(e, vis); };
const photo = k => { if (!root) return; FL.light(K.sun, K.hemi, K.scene.fog, K.sunDir, k.position); FL.U.shOn.value = 0; lay(k.position, null, true); force = true; }; // before the map's picture is taken
const lite = () => { force = true; }; // frame() eases into it, so that nothing vanishes at once
// forest air: outside the city the light turns greener and the distance softer
const breathe = (n, fresh) => { night = n; if (!root || K.cave || (!fresh && !K.joined())) return; const Q = hues(), P = K.P, f = K.scene.fog, q = K.joined() ? smooth((hyp(P.x, P.z) - 176) / 50) : 1; fr.c = fr.c || new T.Color(); f.color.lerp(fr.c.set(Q.fog).multiplyScalar(K.joined() ? lerp(.9, .12, n) : 1), Q.haze * q); f.near = lerp(f.near, 22, q); f.far = lerp(f.far, 385, q); };
const tilt = (g, x, z, r = 2) => { // lays an attack marker along the slope
  if (K.cave || !root) return; const e = Math.min(3, Math.max(1, r * .6)), sx = (K.height(x + e, z) - K.height(x - e, z)) / 2 / e, sz = (K.height(x, z + e) - K.height(x, z - e)) / 2 / e; if (Math.abs(sx) + Math.abs(sz) > 1.6) return; const n = new T.Vector3(-sx, 1, -sz).normalize(); g.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n)); };
const drawMap = c => { if (!L) return; c.save(); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(214,232,240,.4)'; L.paths.forEach(({ p, main }) => { if (main) return; c.lineWidth = 2.4; c.beginPath(); p.forEach(q => c.lineTo(q[0], q[1])); c.stroke(); }); c.fillStyle = c.strokeStyle = 'rgba(120,215,255,.62)'; L.ponds.forEach(p => { c.beginPath(); for (let a = 0; a < 6.3; a += .3) { const d = LAY.rimAt(p, a); c.lineTo(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d); } c.closePath(); c.fill(); }); L.streams.forEach(s => { c.lineWidth = s.w * 2; c.beginPath(); s.p.forEach(q => { if (K.inland(q[0], q[1]) > 0) c.lineTo(q[0], q[1]); }); c.stroke(); }); c.restore(); };
const init = k => { K = k; T = k.T; FL.init({ T, W_M: k.W_M, TX: k.TX, windU: k.windU }); FL.sky(k.skyM); WATER.world = k; if (window.SITES) SITES.init({ T }); };
const aside = () => { const was = [L, key, fld, grid]; L = null; key = ''; grid = new Map(); return () => { [L, key, fld, grid] = was; }; }; // plan other floors for a moment without touching the one that stands
return { init, aside, plan, trailD, slope, haunts, sights, get far() { return L.far; }, at, open, build, clear, tick, frame, see, foot, resetFoot, leap, photo, aloft, drag, waterDrag, collide, lite, breathe, tilt, drawMap, take, near, LOOKS, REWARD, POINT, get at2() { return nearT; }, get L() { return L; }, get trials() { return trials; }, get decks() { return decks; }, get root() { return root; }, get field() { return fld; }, get crowds() { return crowds; }, get critters() { return critters; }, wetAt, sample };
})();
