'use strict';
/* The floors: how big each one is, where its hidden cave lies, and the cave dungeon itself with the boss chamber at the end.
   A cave is drawn far south of the land (CAVE_Z), and you are moved there when you walk into its mouth. */
window.FLOORS = (() => {
let T, K; const TAU = Math.PI * 2, CAVE_Z = 1400, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
// a: direction of the cave from the middle of the floor (0 = east, 1.57 = south). game.js draws a new one for every new game; the ones here are for games saved before that. at: where the tunnel runs, as x, z, half width, height
const PLAN = [
  { R: 425, a: .88, clue: d => `Boars keep away from the cliffs in the far ${d}. Look for a dark opening among falling water and hanging vines`, rock: 0x7b7068, at: [[0, 3, 3.8, 5.6], [-2, -15, 3.6, 5.6], [10, -31, 9.8, 9], [15, -50, 3.8, 6], [2, -67, 10.4, 9.5], [-5, -84, 4, 6.4], [0, -114, 24, 16.5]] },
  { R: 425, a: -2.3, clue: d => `Warm air blows from the cliffs in the far ${d}. Look for a dark opening among falling water and hanging vines`, rock: 0x744a3e, at: [[0, 3, 3.8, 5.6], [4, -14, 3.8, 5.6], [-9, -30, 10, 9.5], [-17, -48, 3.8, 6], [-6, -66, 9.6, 9], [3, -83, 4, 6.4], [0, -114, 24, 16.5]] },
  { R: 425, a: .02, clue: d => `Frost never settles on one of the ${d}ern cliffs. Look for a dark opening among falling water and hanging vines`, rock: 0x7f9ab0, at: [[0, 3, 3.8, 5.6], [0, -17, 3.6, 5.8], [-12, -33, 10.4, 9.5], [2, -48, 3.8, 6], [13, -64, 9.6, 9], [5, -84, 4, 6.4], [0, -114, 24, 16.5]] },
  { R: 425, a: -1.95, clue: d => `Every loose thread drifts toward the ${d}ern edge. Look for a dark opening among falling water and hanging vines`, rock: 0x474a68, at: [[0, 3, 3.8, 5.6], [-5, -14, 3.8, 5.6], [8, -29, 10.4, 9.5], [18, -46, 3.8, 6], [6, -65, 10, 9], [-6, -83, 4, 6.4], [0, -114, 24, 16.5]] },
];
const HOME = PLAN.map(p => p.a), WIND = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'], wind = a => WIND[(Math.round(a / (Math.PI / 4)) % 8 + 8) % 8];
let plan = PLAN[0], ground = [], lamps = [], lights = [], glow = 0xffffff, segs = [], pic = null;
const use = (i,run) => {
  if(!run && plan.run?.floor===i)return plan;
  plan=run?{...PLAN[i],run,at:run.at}:PLAN[i];
  segs=run?run.links.map(([a,b])=>[plan.at[a],plan.at[b]]):plan.at.slice(1).map((b,k)=>[plan.at[k],b]);
  pic=null;return plan;
};
const wob = (x, z) => (K.noise(x * .3 + 50, z * .3 + 50) - .5) * 1.5;
// the widest shape at this point: [distance to the wall, roof height]. Rooms are circles, tunnels taper between them
const probe = (x, z) => {
  const X = x, Z = z - CAVE_Z; let d = -9, h = 0; const w = wob(X, Z), put = (q, r, H) => { const e = r - q + (r > 20 ? w * .5 : w); if (e > d) d = e; if (e > 0) { const t = 1 - Math.min(1, e / r); h = Math.max(h, H * Math.sqrt(1 - t * t)); } };
  plan.at.forEach(p => put(Math.hypot(X - p[0], Z - p[1]), p[2], p[3]));
  segs.forEach(([a, b]) => { const bx = b[0] - a[0], bz = b[1] - a[1], t = clamp(((X - a[0]) * bx + (Z - a[1]) * bz) / (bx * bx + bz * bz), 0, 1), r = Math.min(a[2], b[2]), H = Math.min(a[3], b[3]); put(Math.hypot(X - a[0] - bx * t, Z - a[1] - bz * t), r, H); });
  return [d, h];
};
const collide = (o, rad) => {
  for (const s of ground) { const dx = o.x - s[0], dz = o.z - s[1], d = Math.hypot(dx, dz), m = s[2] + rad; if (d < m && d > .001) { o.x = s[0] + dx / d * m; o.z = s[1] + dz / d * m; } }
  for (let n = 0; n < 4; n++) { const m = rad + .75, d = probe(o.x, o.z)[0]; if (d >= m) break; const e = .4, gx = probe(o.x + e, o.z)[0] - probe(o.x - e, o.z)[0], gz = probe(o.x, o.z + e)[0] - probe(o.x, o.z - e)[0], l = Math.hypot(gx, gz); if (l < 1e-4) { o.x += (plan.at[1][0] - o.x) * .02; break; } o.x += gx / l * (m - d); o.z += gz / l * (m - d); }
  if (o.z > CAVE_Z + 5.4) o.z = CAVE_Z + 5.4;
};
const camDist = (x, y, z, dx, dy, dz, d) => { for (let t = .6; t < d; t += .3) { const q = probe(x + dx * t, z + dz * t); if (q[0] < .45 || y + dy * t > q[1] - .35) return Math.max(1.1, t - .35); } return d; };
// true when nothing but open cave lies between two places
const clear = (a, b) => { const x = b.x - a.x, z = b.z - a.z, n = Math.ceil(Math.hypot(x, z) / .6); for (let i = 1; i < n; i++) if (probe(a.x + x * i / n, a.z + z * i / n)[0] <= 0) return false; return true; };
const rooms = () => [plan.at[2], plan.at[4]].map(p => ({ x: p[0], z: p[1] + CAVE_Z, r: p[2] })), boss = () => { const p = plan.at[6]; return { x: p[0], z: p[1] + CAVE_Z }; };

/* ---------- Building ---------- */
const merge = l => { // many small shapes into one: [geometry, matrix]
  const p = [], n = [], v = new T.Vector3(), nm = new T.Matrix3(); l.forEach(([g, m]) => { const a = g.attributes.position, b = g.attributes.normal, ix = g.index; if (m) nm.getNormalMatrix(m); for (let k = 0, c = ix ? ix.count : a.count; k < c; k++) { const i = ix ? ix.getX(k) : k; v.fromBufferAttribute(a, i); if (m) v.applyMatrix4(m); p.push(v.x, v.y, v.z); v.fromBufferAttribute(b, i); if (m) v.applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g;
};
const weld = (g, skip) => { // everything that never moves is drawn in a few pieces instead of hundreds
  const by = new Map(), gone = []; g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(); g.traverse(o => { if (!o.isMesh || skip.includes(o) || o.material.vertexColors || o.material.side === T.DoubleSide) return; const k = o.material.uuid + o.castShadow, e = by.get(k) || { m: o.material, s: o.castShadow, l: [] }; by.set(k, e); e.l.push([o.geometry, inv.clone().multiply(o.matrixWorld)]); gone.push(o); });
  gone.forEach(o => o.parent.remove(o)); by.forEach(e => { const o = new T.Mesh(merge(e.l), e.m); o.castShadow = e.s; o.receiveShadow = true; g.add(o); });
};
const crystal = (g, x, y, z, s, m, tilt = 0) => { for (let i = 0; i < 4; i++) { const a = i * 1.9 + x, r = i ? .34 * s : 0, h = s * (i ? .8 + .25 * (i % 2) : 1.7); const o = K.add(g, K.G('shard', () => { const q = new T.CylinderGeometry(.55, 1, 1, 6, 1); const t = new T.ConeGeometry(.55, .5, 6); t.translate(0, .75, 0); return merge([[q], [t]]); }), m, x + Math.cos(a) * r, y + h * .42, z + Math.sin(a) * r, s * .17, h * .75, s * .17, Math.sin(a) * (i ? .42 : .06) + tilt, 0, -Math.cos(a) * (i ? .42 : .06)); o.castShadow = false; } };
const flame = (g, x, y, z) => { const o = K.add(g, K.G('caveflame', () => { const q = new T.SphereGeometry(1, 10, 10), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const h = p.getY(i); if (h > 0) { p.setY(i, h * 2.1); p.setX(i, p.getX(i) * (1 - h * .55)); p.setZ(i, p.getZ(i) * (1 - h * .55)); } } return q; }), new T.MeshBasicMaterial({ color: new T.Color(2.1, 1.05, .35) }), x, y, z, .13, .17, .13); o.castShadow = false; return o; };
let flames = [];
// the cave as you see it: rock, water, wood and crystals come from rocks.js, this says where. What you bump into is probe() and ground, as before
const carve = (isle, B) => {
  use(isle); ground = []; lamps = []; flames = []; pic = null; glow = B.glow; const g = new T.Group(), rnd = (() => { let s = (plan.run?.seed || isle * 77 + 5)%2147483646+1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(), arena = plan.at[6], inArena = (x, z) => Math.hypot(x - arena[0], z - arena[1]) < 24;
  const R = ROCKS.cave({ plan, probe, CAVE_Z, segs, noise: K.noise, glow, isle, rnd }), wall = (x, z, a) => { for (let t = 0; t < 26; t += .2) { const X = x + Math.cos(a) * t, Z = z + Math.sin(a) * t; if (probe(X, Z + CAVE_Z)[0] < .72) return [X, Z]; } return null; }, torch = (w, k) => { R.torch(w[0], w[1] + CAVE_Z, k); flames.push(flame(g, w[0], 2.28, w[1] + CAVE_Z)); };
  segs.forEach(([p, q], k) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), dir = Math.atan2(q[1] - p[1], q[0] - p[0]); for (let t = 4, n = k; t < L - 2; t += 7.5, n++) { const x = lerp(p[0], q[0], t / L), z = lerp(p[1], q[1], t / L); if (inArena(x, z)) continue; const s = n % 2 ? 1 : -1, w = wall(x, z, dir + s * 1.57), v = wall(x, z, dir - s * 1.4); if (w) { torch(w, dir); lamps.push([w[0], 2.6, w[1] + CAVE_Z, 0xff9a4a, 1.5]); } if (v && n % 2) { R.gem(v[0], 0, v[1] + CAVE_Z, 1 + rnd() * .5); lamps.push([v[0], 1.6, v[1] + CAVE_Z, glow, .9]); } } });
  rooms().forEach((q, k) => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + k + .6, w = wall(q.x, q.z - CAVE_Z, a); if (!w) continue; if (i % 2) { R.gem(w[0], 0, w[1] + CAVE_Z, 1.8); lamps.push([w[0], 2, w[1] + CAVE_Z, glow, 1.1]); } else { torch(w, a); lamps.push([w[0], 2.7, w[1] + CAVE_Z, 0xff9a4a, 1.7]); } const v = wall(q.x, q.z - CAVE_Z, a + .8); if (v) R.pillar(lerp(v[0], q.x, .02), lerp(v[1], q.z - CAVE_Z, .02), .42, 6.4, i + k); } });
  // the lair at the end: great pillars all round, crystals between them, and a heart of crystal under the roof
  for (let i = 0; i < (plan.run?.pillars||12); i++) { const a = i / (plan.run?.pillars||12) * TAU + (plan.run?.angle??.26), x = arena[0] + Math.cos(a) * 21.2, z = arena[1] + Math.sin(a) * 21.2; if (Math.abs(x - arena[0]) < 7 && z > arena[1]) continue; R.pillar(x, z, i % 2 ? .95 : 1.2, 12.5, i); const X = arena[0] + Math.cos(a + .1) * 20.3, Z = arena[1] + Math.sin(a + .1) * 20.3; R.gem(X, 0, Z + CAVE_Z, i % 2 ? 1.5 : 2.3); ground.push([x, z + CAVE_Z, 1.3]); if (i % 3 === 0) lamps.push([lerp(arena[0], x, .9), 3.4, arena[1] + (z - arena[1]) * .9 + CAVE_Z, glow, 1.5]); }
  { const day = new T.Mesh(new T.PlaneGeometry(9, 8), new T.MeshBasicMaterial({ color: new T.Color(1.5, 1.6, 1.6), side: T.DoubleSide, fog: false })); day.position.set(plan.at[0][0], 3, CAVE_Z + 7); g.add(day); } // daylight where you came in
  lights = [0, 1, 2, 3].map(() => { const l = new T.PointLight(0xffffff, 0, 17, 1.4); g.add(l); return l; }); const big = new T.PointLight(new T.Color(glow).lerp(new T.Color(0xffffff), .45), .95, 46, 1.1); big.position.set(arena[0], 10.5, arena[1] + CAVE_Z); g.add(big);
  g.add(R.done()); g.visible = false; return g;
};
const build = (isle, B) => {
  if (window.ROCKS && ROCKS.ok) return carve(isle, B);
  use(isle); ground = []; lamps = []; flames = []; pic = null; glow = B.glow; const g = new T.Group(), C = 1, xs = plan.at.map(p => p[0]), zs = plan.at.map(p => p[1]), x0 = Math.min(-25, ...xs) - 11, x1 = Math.max(25, ...xs) + 11, z0 = Math.min(...zs) - 27, z1 = 9, nx = Math.ceil((x1 - x0) / C), nz = Math.ceil((z1 - z0) / C);
  const H = [], D = [], roof = [], base = [], rc = [], bc = [], ri = [], bi = [], c = new T.Color(), rock = new T.Color(plan.rock), tint = new T.Color(glow), dirt = new T.Color(plan.rock).lerp(new T.Color(0xb39a7c), .45);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * C, z = z0 + j * C + CAVE_Z, [d, h] = probe(x, z), n = K.noise(x * .45, z * .45), n2 = K.noise(x * 1.3 + 9, z * 1.3); D.push(d); H.push(h); roof.push(x + (n - .5) * .7, h > 0 ? h * (.86 + n * .28) : -.4, z + (n2 - .5) * .7); base.push(x, 0, z);
    const up = clamp(h / 9, 0, 1); c.copy(rock).multiplyScalar(lerp(.95, .5, up) * (.78 + n2 * .44)); const near = Math.hypot(x - plan.at[6][0], z - CAVE_Z - plan.at[6][1]); if (near < 30) c.lerp(tint, .09); rc.push(c.r, c.g, c.b); c.copy(dirt).multiplyScalar((.55 + n * .4) * (d < 1.6 ? .62 : 1)); bc.push(c.r, c.g, c.b); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, e = a + nx + 1, f = e + 1; if (!(H[a] || H[b] || H[e] || H[f])) continue; ri.push(a, b, e, b, f, e); if(!(plan.run?.pits.some(pit=>z0+j+.5>pit.north && z0+j+.5<pit.south))) bi.push(a, e, b, b, e, f); }
  const mk = (p, q, ix) => { const m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(p, 3)); m.setAttribute('color', new T.Float32BufferAttribute(q, 3)); m.setIndex(ix); m.computeVertexNormals(); return m; };
  const r = new T.Mesh(mk(roof, rc, ri), K.stone(0xffffff, .3, { vertexColors: true })), b = new T.Mesh(mk(base, bc, bi), K.stone(0xffffff, .35, { vertexColors: true })); b.receiveShadow = true; r.receiveShadow = false; g.add(r, b);
  // things along the walls: torches in the tunnels, glowing crystals everywhere, stone teeth above and below
  const gem = new T.MeshBasicMaterial({ color: new T.Color(glow).multiplyScalar(1.35) }), stone = K.stone(plan.rock, .5), wood = new T.MeshLambertMaterial({ color: 0x4a3424 }), rnd = (() => { let s = (plan.run?.seed || isle * 77 + 5)%2147483646+1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(), arena = plan.at[6], inArena = (x, z) => Math.hypot(x - arena[0], z - arena[1]) < 24;
  const wall = (x, z, a) => { for (let t = 0; t < 26; t += .2) { const X = x + Math.cos(a) * t, Z = z + Math.sin(a) * t; if (probe(X, Z + CAVE_Z)[0] < .85) return [X, Z]; } return null; };
  segs.forEach(([p, q], k) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), dir = Math.atan2(q[1] - p[1], q[0] - p[0]); for (let t = 4, n = k; t < L - 2; t += 7.5, n++) { const x = lerp(p[0], q[0], t / L), z = lerp(p[1], q[1], t / L); if (inArena(x, z)) continue; const s = n % 2 ? 1 : -1, w = wall(x, z, dir + s * 1.57), v = wall(x, z, dir - s * 1.4);
    if (w) { K.add(g, K.cyl(), wood, w[0], 1.05, w[1] + CAVE_Z, .06, 2.1, .06); flames.push(flame(g, w[0], 2.22, w[1] + CAVE_Z)); lamps.push([w[0], 2.6, w[1] + CAVE_Z, 0xff9a4a, 1.5]); } if (v && n % 2) { crystal(g, v[0], 0, v[1] + CAVE_Z, 1.1 + rnd() * .6, gem); lamps.push([v[0], 1.6, v[1] + CAVE_Z, glow, .9]); } } });
  rooms().forEach((q, k) => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + k + .6, w = wall(q.x, q.z - CAVE_Z, a); if (!w) continue; if (i % 2) { crystal(g, w[0], 0, w[1] + CAVE_Z, 1.9, gem); lamps.push([w[0], 2, w[1] + CAVE_Z, glow, 1.1]); } else { K.add(g, K.cyl(), wood, w[0], 1.05, w[1] + CAVE_Z, .06, 2.1, .06); flames.push(flame(g, w[0], 2.22, w[1] + CAVE_Z)); lamps.push([w[0], 2.7, w[1] + CAVE_Z, 0xff9a4a, 1.7]); } } });
  for (let i = 0; i < 260; i++) { const x = lerp(x0, x1, rnd()), z = lerp(z0, z1 - 6, rnd()), [d, h] = probe(x, z + CAVE_Z); if (d < .5) continue; if (d < 1.1) { const s = .5 + rnd() * .9; K.add(g, K.cone(), stone, x, s * .8, z + CAVE_Z, s * .42, s * 2, s * .42); } else if (d > 1.6 && h > 4.5) { const s = .5 + rnd() * (h > 10 ? 2.2 : .9); K.add(g, K.cone(), stone, x, h * .97 - s * .7, z + CAVE_Z, s * .34, s * 1.9, s * .34, Math.PI).castShadow = false; } }
  for (let i = 0; i < (plan.run?.pillars||12); i++) { const a = i / (plan.run?.pillars||12) * TAU + (plan.run?.angle??.26), x = arena[0] + Math.cos(a) * 21.2, z = arena[1] + Math.sin(a) * 21.2; if (Math.abs(x - arena[0]) < 7 && z > arena[1]) continue; K.add(g, K.crag(), stone, x, .5, z + CAVE_Z, 1.7, 1.5, 1.7, 0, i); crystal(g, x, .9, z + CAVE_Z, 2.7, gem); ground.push([x, z + CAVE_Z, 1.3]); if (i % 3 === 0) lamps.push([lerp(arena[0], x, .9), 3.4, arena[1] + (z - arena[1]) * .9 + CAVE_Z, glow, 1.5]); }
  { const day = new T.Mesh(new T.PlaneGeometry(9, 8), new T.MeshBasicMaterial({ color: new T.Color(1.5, 1.6, 1.6), side: T.DoubleSide, fog: false })); day.position.set(plan.at[0][0], 3, CAVE_Z + 7); g.add(day); } // daylight where you came in
  lights = [0, 1, 2, 3].map(() => { const l = new T.PointLight(0xffffff, 0, 17, 1.4); g.add(l); return l; }); const big = new T.PointLight(new T.Color(glow).lerp(new T.Color(0xffffff), .45), .95, 46, 1.1); big.position.set(arena[0], 10.5, arena[1] + CAVE_Z); g.add(big);
  weld(g, flames); g.visible = false; return g;
};
let t = 0; const tick = (dt, P) => {
  t += dt; if (window.ROCKS) { ROCKS.clockU.value = t; WATER.drip(t); } flames.forEach((f, i) => { f.scale.set(.13, .17 * (1 + Math.sin(t * 11 + i * 2) * .16), .13); });
  const l = lamps.map(q => [q, Math.hypot(q[0] - P.x, q[2] - P.z)]).filter(q => q[1] < 26).sort((a, b) => a[1] - b[1]); lights.forEach(o => { if (!l.some((q, i) => i < 4 && q[0] === o.userData.q)) o.userData.free = 1; else o.userData.free = 0; });
  l.slice(0, 4).forEach(([q]) => { if (lights.some(o => o.userData.q === q)) return; const o = lights.find(o => o.userData.free && o.intensity < .06); if (o) { o.userData.q = q; o.userData.free = 0; o.position.set(q[0], q[1], q[2]); o.color.set(q[3]); } });
  lights.forEach((o, i) => { const q = o.userData.q, want = q && !o.userData.free ? q[4] * (q[3] === 0xff9a4a ? 1 + Math.sin(t * 12 + i * 4) * .07 : 1) : 0; o.intensity += (want - o.intensity) * Math.min(1, dt * (o.userData.free ? 9 : 5)); });
};
const NORTH = CAVE_Z - 260; // everything south of this line is cave, and the land ends well before it
const SPAN = 278, MID = CAVE_Z - 112, // the part of the south the map shows: how wide, and its middle
  picture = () => { if (pic) return pic; const N = 512; pic = document.createElement('canvas'); pic.width = pic.height = N; const x = pic.getContext('2d'), im = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = probe((i / N - .5) * SPAN, (j / N - .5) * SPAN + MID)[0], o = (j * N + i) * 4, v = d > 0 ? d < .9 ? [214, 236, 252] : [92, 122, 152] : [22, 34, 52], f = d > 0 ? 1 : clamp(1 + d / 7, 0, 1); im.data.set([v[0], v[1], v[2], f * 255], o); } x.putImageData(im, 0, 0);
  if(plan.run){
    const {pits,gates}=plan.run, scale=N/SPAN;
    x.translate(N/2,N/2+(CAVE_Z-MID)*scale);x.scale(scale,scale);
    for(const pit of pits){
    x.fillStyle='#101726';x.fillRect(pit.x-5.5,pit.north,11,pit.south-pit.north);
    x.fillStyle='#75faff';for(const p of pit.steps)x.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d);
    }
    x.fillStyle='#ffbb64';for(const g of gates)x.fillRect(g.x-4,g.z-.5,8,1);
  }
  return pic; };
return { init: k => { K = k; T = k.T; }, PLAN, CAVE_Z, SPAN, MID, NORTH, use, build, probe, clear, collide, camDist, rooms, boss, tick, picture, get plan() { return plan; }, HOME, wind, get clue() { return plan.clue(wind(plan.a)); } };
})();
