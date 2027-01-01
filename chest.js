'use strict';
/* Treasure chests: one waits in every boss chamber once its guardian is beaten. Four looks, one per floor.
   This file holds the 3D chest, how it appears and opens, what is inside, the "Open Chest" sign and the reward window.
   game.js only says where the chamber is and when. S.chests lists the floors whose chest has been emptied.
   The gear inside is one roll from the guardian's own pool, see drops.js. Beside an emptied chest you can call the guardian back; beating it again fills the chest. */
window.CHESTS = (() => {
// Coins and potions per floor, on top of the drop. After the first time: a quarter of the coins and one potion. Which potion: SUPPLIES.prize. A piece you already own turns into the coins a shopkeeper would pay for it (trade.js).
const LOOT = [{ coin: 120, n: 2 }, { coin: 280, n: 2 }, { coin: 550, n: 3 }, { coin: 1200, n: 4 }], D = window.DROPS;
const LOOK = [ // panel, metal, inlay (crystal corners), light of the sign and sparks
  { wood: 0xa8653c, metal: 0x666a76, dark: 0x1d1512, glow: 0xffc27a, planks: 1 },
  { wood: 0x3f6bc4, metal: 0xc3cbdb, dark: 0x141a30, glow: 0x9cc8ff, planks: 1 },
  { wood: 0xc23c42, metal: 0xe6ab54, dark: 0x2c1110, glow: 0xffb75e, planks: 1, gem: .55 },
  { wood: 0xeeebf7, metal: 0xe9b164, dark: 0x4a2f1c, glow: 0x5fc0ff, gem: 1, fine: 1 },
];
const SIZE = 1.28, HW = .6, HD = .37, SEAM = .6, FACETS = 5, OPEN = -1.78, TAU = Math.PI * 2; // the model is about 1.3 wide and 1 high before SIZE
let T, K, mats = null, built = {}, now = null, t = 0;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), back = k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2, out = k => 1 - (1 - k) ** 3;

/* ---------- Paint ---------- */
const paint = (N, f) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); let s = 7; f(x, N, () => (s = s * 16807 % 2147483647) / 2147483647); const q = new T.CanvasTexture(c); q.wrapS = q.wrapT = T.RepeatWrapping; q.encoding = T.sRGBEncoding; q.anisotropy = 8; return q; };
const wash = (x, N, r, n, a, lo, hi) => { for (let i = 0; i < n; i++) { const X = r() * N, Y = r() * N, R = N * lerp(lo, hi, r()), g = x.createRadialGradient(X, Y, 0, X, Y, R), c = r() < .5 ? '255,255,255' : '60,50,90'; g.addColorStop(0, `rgba(${c},${a * r()})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; [-N, 0, N].forEach(u => [-N, 0, N].forEach(v => { if (X + u + R < 0 || X + u - R > N || Y + v + R < 0 || Y + v - R > N) return; x.save(); x.translate(u, v); x.fillRect(-u, -v, N, N); x.restore(); })); } }; // wraps around, so there is no seam
const TEX = {
  metal: (x, N, r) => { x.fillStyle = '#e2e2e2'; x.fillRect(0, 0, N, N); wash(x, N, r, 60, .3, .06, .3); for (let i = 0; i < 26; i++) { const X = r() * N, w = 6 + r() * 34; x.save(); x.translate(X, r() * N); x.rotate(-.9); x.fillStyle = `rgba(255,255,255,${.06 + r() * .16})`; x.fillRect(-N * .2, 0, N * (.1 + r() * .3), w); x.restore(); } for (let i = 0; i < 70; i++) { x.strokeStyle = r() < .6 ? 'rgba(70,45,40,.28)' : 'rgba(255,255,255,.5)'; x.lineWidth = .8 + r() * 1.4; const X = r() * N, Y = r() * N, a = r() * TAU, l = 4 + r() * 20; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); } },
  wood: (x, N, r) => { x.fillStyle = '#dedede'; x.fillRect(0, 0, N, N); wash(x, N, r, 40, .26, .08, .3); for (let i = 0; i < 190; i++) { const Y = r() * N, X = r() * N, l = N * (.1 + r() * .5), d = r() < .72; x.strokeStyle = d ? `rgba(48,24,30,${.08 + r() * .22})` : `rgba(255,255,255,${.1 + r() * .22})`; x.lineWidth = .8 + r() * 2.4; const b = (r() - .5) * 9; [0, -N].forEach(o => { x.beginPath(); x.moveTo(X + o, Y); x.bezierCurveTo(X + o + l * .3, Y + b, X + o + l * .6, Y - b, X + o + l, Y + b * .4); x.stroke(); }); } },
  plain: (x, N, r) => { x.fillStyle = '#ededf0'; x.fillRect(0, 0, N, N); wash(x, N, r, 60, .13, .1, .45); },
};
// Lambert light with some of the paint's own colour kept in the shade, so that it reads like a drawing in dark caves too
const skin = (map, own = .3) => { const m = new T.MeshLambertMaterial({ map, vertexColors: true }); m.emissive.setScalar(own); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb;'); }; return m; };
const soft = () => paint(128, (x, N) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [.25, .55], [.55, .16], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, N, N); });
const beamT = () => paint(128, (x, N) => { const im = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = 1 - j / N, a = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 1.5) * Math.pow(1 - v, 1.6) * (.72 + .28 * Math.sin(u * 34 + Math.sin(u * 11) * 3)); im.data.set([255, 255, 255, a * 255], (j * N + i) * 4); } x.putImageData(im, 0, 0); });
const light = (c, k, map = null, side = T.DoubleSide) => new T.MeshBasicMaterial({ color: new T.Color(c).convertSRGBToLinear().multiplyScalar(k), map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side, fog: false });

/* ---------- Shapes: everything is a cut-out plate with bevelled edges, coloured per corner and merged ---------- */
const shapeOf = p => { const s = new T.Shape(); p.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); s.closePath(); return s; };
const rect = (w, h, c = 0) => c ? [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]] : [[-w, -h], [w, -h], [w, h], [-w, h]];
const plate = (p, d, b = .012, hole) => { // centred on z, so that the front is at d / 2
  const s = shapeOf(p); if (hole) s.holes.push(new T.Path(hole.map(q => new T.Vector2(q[0], q[1])))); const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, d - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -d / 2 + b); const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals();
  const n = q.attributes.normal, e = new Float32Array(n.count); for (let i = 0; i < n.count; i++) { const z = Math.abs(n.getZ(i)); e[i] = b > 0 && z > .05 && z < .97 ? 1 : 0; } q.setAttribute('edge', new T.BufferAttribute(e, 1)); return q;
};
const brick = (w, h, d, b) => plate(rect(w / 2, h / 2), d, b);
const arc = (e, up = 0) => Array.from({ length: FACETS + 1 }, (_, i) => { const a = i / FACETS * Math.PI; return [(HD + e) * Math.cos(a), up + (.37 + e) * Math.sin(a)]; }); // the lid's outline seen from the side, front to back
const maker = L => { // collects the plates of one half of the chest
  const bins = {}, hull = [], M = new T.Matrix4(), v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3(), E = new T.Euler(), Q = new T.Quaternion();
  const put = (kind, g, col, x, y, z, rx = 0, ry = 0, rz = 0, line = 1, tone = 1) => {
    M.compose(v.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new T.Vector3(1, 1, 1)); nm.getNormalMatrix(M); const b = bins[kind] = bins[kind] || { p: [], n: [], c: [], u: [] }, P = g.attributes.position, N = g.attributes.normal, e = g.attributes.edge, base = new T.Color(col).convertSRGBToLinear(), c = new T.Color(), warm = new T.Color(1, .97, .9), cool = new T.Color(.62, .55, .74), pts = [], shift = (x * 3.7 + y * 5.1 + z * 2.3) % 1;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); pts.push(v.x, v.y, v.z); b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z);
      const Y = v.y + L.y0, edge = e && e.getX(i), k = tone * (edge ? n.y > -.2 ? 1.42 : .7 : 1) * lerp(.74, 1, clamp(Y / .42)) * (n.y < -.5 ? .6 : 1); c.copy(base).multiplyScalar(k); if (edge && n.y > -.2) c.lerp(warm, .16); if (k < .9) c.multiply(cool.clone().lerp(new T.Color(1, 1, 1), clamp((k - .5) / .4))); b.c.push(c.r, c.g, c.b);
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); ax > ay && ax > az ? b.u.push(v.z + shift, v.y + shift) : ay > az ? b.u.push(v.x + shift, v.z + shift) : b.u.push(v.x + shift, v.y + shift);
    }
    if (line) { // the ink line: the same plate a little bigger, seen only from behind
      const key = i => pts.slice(i * 3, i * 3 + 3).map(q => Math.round(q * 2000)).join(), sum = {}, tri = new T.Vector3(); for (let i = 0; i < P.count; i++) { tri.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); const k = key(i), s = sum[k] = sum[k] || []; if (!s.some(q => q.dot(tri) > .99)) s.push(tri.clone()); }
      for (let i = 0; i < P.count; i++) { const s = sum[key(i)].reduce((a, q) => a.add(q), new T.Vector3()).normalize(); hull.push(pts[i * 3] + s.x * .0075, pts[i * 3 + 1] + s.y * .0075, pts[i * 3 + 2] + s.z * .0075); }
    }
  };
  const done = parent => { const all = []; Object.entries(bins).forEach(([kind, b]) => { const g = new T.BufferGeometry(); [['position', b.p, 3], ['normal', b.n, 3], ['color', b.c, 3], ['uv', b.u, 2]].forEach(([k, a, s]) => g.setAttribute(k, new T.Float32BufferAttribute(a, s))); const m = new T.Mesh(g, mats[kind]); m.castShadow = m.receiveShadow = true; parent.add(m); all.push(...b.p); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(hull, 3)); parent.add(new T.Mesh(g, L.ink)); const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(all, 3)); const ghost = new T.Mesh(s, L.ghost); ghost.scale.setScalar(1.004); ghost.visible = false; parent.add(ghost); return ghost; };
  return { put, done };
};
const crystalGeo = (w, h, d, lo = 1) => { // a cut stone: four sides rising to a ridge, each a different blue
  const p = [], c = [], A = [0, h], B = [w, 0], C = [0, -h * lo], D = [-w, 0], k = .42, col = [0x9fe9ff, 0x35b4ff, 0x1a78e8, 0x5fd0ff], mid = [[0, h * k], [w * k, 0], [0, -h * k * lo], [-w * k, 0]], tri = (a, b, e, q, l) => { [a, b, e].forEach(o => p.push(o[0], o[1], o[2] || 0)); const x = new T.Color(q).convertSRGBToLinear().multiplyScalar(l); for (let i = 0; i < 3; i++) c.push(x.r, x.g, x.b); }, o = [A, B, C, D], m = mid.map(q => [...q, d]), tip = [0, 0, d * 1.25];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, q = [col[1], col[2], col[3], col[0]][i]; tri(o[i], m[i], o[j], q, 1); tri(m[i], m[j], o[j], q, 1.12); tri(m[i], tip, m[j], q, 1.5); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
};

/* ---------- The chest ---------- */
const DIA = (w, h) => [[0, h], [w * .52, h * .36], [w, 0], [w * .52, -h * .36], [0, -h], [-w * .52, -h * .36], [-w, 0], [-w * .52, h * .36]].map(([x, y]) => [x, y]), RHOMB = (w, h) => [[0, h], [w, 0], [0, -h], [-w, 0]];
const make = i => {
  if (built[i]) return built[i]; const L = Object.assign({ y0: 0 }, LOOK[i]), g = new T.Group(), body = new T.Group(), lid = new T.Group(), gem = []; g.add(body); body.add(lid); lid.position.set(0, SEAM, -HD);
  L.ink = new T.MeshBasicMaterial({ color: new T.Color(L.dark).convertSRGBToLinear(), side: T.BackSide }); L.ghost = light(0x59c4ff, .62, null, T.FrontSide); const P = L.planks ? 'wood' : 'plain', b = maker(L), W = L.wood, M = L.metal, IN = 0x7a5136;
  const four = f => [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([x, z]) => f(x, z)), blue = (o, w, h, d, x, y, z, ry = 0, rz = 0, lo = 1) => { const m = new T.Mesh(crystalGeo(w, h, d, lo), mats.gem); m.position.set(x, y, z); m.rotation.set(0, ry, rz, 'YXZ'); o.add(m); gem.push(m); return m; };
  // walls: planks, or one smooth panel
  const wall = (w, x, z, ry) => { const n = L.planks ? 3 : 1, h = .5 / n; for (let k = 0; k < n; k++) b.put(P, brick(w, h - (n > 1 ? .004 : 0), .04, n > 1 ? .009 : 0), W, x, .06 + h * (k + .5), z, 0, ry, 0, n > 1, [1.02, .93, 1][k]); };
  wall(HW * 2, 0, HD - .02, 0); wall(HW * 2, 0, -HD + .02, Math.PI); wall(HD * 2 - .04, HW - .02, 0, Math.PI / 2); wall(HD * 2 - .04, -HW + .02, 0, -Math.PI / 2);
  [[0, HD - .05, 0, HW * 2 - .06], [0, -HD + .05, 0, HW * 2 - .06], [HW - .05, 0, Math.PI / 2, HD * 2 - .06], [-HW + .05, 0, Math.PI / 2, HD * 2 - .06]].forEach(([x, z, ry, w]) => b.put('wood', brick(w, .5, .02, 0), IN, x, .32, z, 0, ry, 0, 0, .8)); b.put('wood', brick(HW * 2, HD * 2, .03, 0), IN, 0, .1, 0, -Math.PI / 2, 0, 0, 0, .7);
  // frame
  [1, -1].forEach(s => { const f = s > 0 ? 0 : Math.PI, r = s * Math.PI / 2;
    b.put('metal', brick(HW * 2 + .05, .1, .09, .014), M, 0, .055, s * (HD + .005), 0, f); b.put('metal', brick(HD * 2 + .05, .1, .09, .014), M, s * (HW + .005), .055, 0, 0, r);
    b.put('metal', brick(HW * 2 + .05, .075, .085, .012), M, 0, .55, s * (HD + .0), 0, f); b.put('metal', brick(HD * 2 + .05, .075, .085, .012), M, s * HW, .55, 0, 0, r);
    b.put('metal', brick(.115, .43, .06, .012), M, 0, .31, s * (HD + .005), 0, f); if (L.fine) { b.put('metal', plate([[-.105, 0], [.105, 0], [.058, .07], [-.058, .07]], .05, .008), M, 0, .1, s * (HD + .006), 0, f); } });
  four((x, z) => { const f = z > 0 ? 0 : Math.PI, r = x * Math.PI / 2;
    b.put('metal', brick(.135, .5, .135, .014), M, x * (HW - .035), .32, z * (HD - .035)); b.put('metal', brick(.19, .13, .19, .016), M, x * (HW - .04), .065, z * (HD - .04)); b.put('metal', brick(.165, .09, .165, .014), M, x * (HW - .035), .548, z * (HD - .035));
    if (L.fine) { const tri = plate([[0, 0], [.075, 0], [0, .085]], .03, .006), m = plate([[0, 0], [-.075, 0], [0, .085]], .03, .006), fx = x * z; [[.11], [.51]].forEach(([y], q) => { const g1 = fx > 0 ? m : tri, g2 = fx > 0 ? tri : m, fl = q ? Math.PI : 0; // little brackets in the corners of the panels
        b.put('metal', q ? (fx > 0 ? tri : m) : g1, M, x * (HW - .098), y, z * (HD + .002), 0, f, fl); b.put('metal', q ? (fx > 0 ? m : tri) : g2, M, x * (HW + .002), y, z * (HD - .098), 0, r, fl); }); }
    if (L.fine) [[.135, 0, .13, .05], [.503, Math.PI, .1, .042]].forEach(([y, rz, h, w]) => { blue(body, w, h, .016, x * (HW - .035), y, z * (HD + .034), f, rz, .06); blue(body, w, h, .016, x * (HW + .034), y, z * (HD - .035), r, rz, .06); }); });
  // under the big stone, or the lock
  if (L.fine) [1, -1].forEach(s => { const f = s > 0 ? 0 : Math.PI; b.put('metal', plate([[-.075, .09], [-.14, .035], [-.145, -.035], [-.09, -.06], [-.058, -.1], [0, -.2], [.058, -.1], [.09, -.06], [.145, -.035], [.14, .035], [.075, .09]], .05, .013), M, 0, .5, s * (HD + .045), 0, f); blue(body, .036, .07, .016, 0, .475, s * (HD + .07), f); });
  else { const e = i === 2, p = e ? [[-.1, -.11], [-.05, -.15], [.05, -.15], [.1, -.11], [.1, .07], [.115, .1], [.05, .12], [0, .19], [-.05, .12], [-.115, .1], [-.1, .07]] : rect(.1, .125, .025); b.put('metal', plate(p, .06, .014), M, 0, .555, HD + .06, 0, 0, 0, 1, 1.06); b.put('metal', plate(e ? rect(.066, .08, .02) : rect(.07, .092, .02), .02, .006), M, 0, .55, HD + .088, 0, 0, 0, 1, .82);
    const hole = new T.Shape(); hole.absarc(0, .018, .022, -.9, Math.PI + .9, false); hole.lineTo(-.022, -.05); hole.lineTo(.022, -.05); const m = new T.Mesh(new T.ShapeGeometry(hole, 10), new T.MeshBasicMaterial({ color: 0x07060a })); m.position.set(0, .555, HD + .0995); body.add(m); }
  // lid. Its own zero is the hinge, so everything is moved by (0, 0, HD)
  const l = maker(Object.assign({}, L, { y0: SEAM })), y0 = .035, side = (g, x) => { g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g; };
  const slab = (r, x0, x1, col, kind, e, th, line, tone = 1) => { const A = arc(e, y0); for (let k = 0; k < FACETS; k++) { const [z1, y1] = A[k], [z2, y2] = A[k + 1], len = Math.hypot(z2 - z1, y2 - y1), an = Math.atan2(y2 - y1, z1 - z2); l.put(kind, brick(x1 - x0, len + (line ? .001 : .004), th, r), col, (x0 + x1) / 2, (y1 + y2) / 2 - Math.cos(an) * th / 2, HD + (z1 + z2) / 2 - Math.sin(an) * th / 2, an - Math.PI / 2, 0, 0, line, tone * [1, .97, 1.03, .95, 1][k]); } };
  slab(L.planks ? .008 : .002, -HW + .02, HW - .02, W, P, 0, .035, L.planks ? 1 : 0); slab(0, -HW + .04, HW - .04, IN, 'wood', -.036, .012, 0, .85);
  [1, -1].forEach(s => { const cap = [...arc(-.012, y0), [-HD + .012, 0], [HD - .012, 0]].map(([z, y]) => [-s * z, y]); if (s < 0) cap.reverse(); l.put(P, plate(s > 0 ? cap.reverse() : cap.reverse(), .035, .004), W, s * (HW - .015), 0, HD, 0, s * Math.PI / 2, 0, 0, .96); l.put('wood', plate(cap, .008, 0), IN, s * (HW - .04), 0, HD, 0, s * Math.PI / 2, 0, 0, .8);
    const o = [[HD + .05, 0], ...arc(.05, y0), [-HD - .05, 0]], n = [[-HD + .075, 0], ...arc(-.075, y0).reverse(), [HD - .075, 0]], band = [...o, ...n].map(([z, y]) => [-s * z, y]); l.put('metal', plate(s > 0 ? band.slice().reverse() : band, .05, .012), M, s * (HW + .022), 0, HD, 0, s * Math.PI / 2, 0); slab(.012, s > 0 ? HW - .125 : -HW - .035, s > 0 ? HW + .035 : -HW + .125, M, 'metal', .05, .05, 1);
    if (L.fine) [1, 3].forEach(k => { const A = arc(.022, y0), z = (A[k][0] + A[k + 1][0]) / 2, y = (A[k][1] + A[k + 1][1]) / 2, an = Math.atan2(A[k + 1][1] - A[k][1], A[k][0] - A[k + 1][0]), q = plate([[0, -.14], [.035, -.06], [.115, 0], [.035, .06], [0, .14]].map(([X, Y]) => [-s * X, Y]).sort(() => 0), .03, .008); l.put('metal', s > 0 ? q : q, M, s * (HW - .12), y - .02, HD + z, an - Math.PI / 2, 0, 0); }); });
  slab(L.planks ? .012 : .006, -.052, .052, L.planks ? M : W, L.planks ? 'metal' : P, L.planks ? .03 : .012, .03, 1, L.planks ? 1 : 1.02);
  [1, -1].forEach(s => { const f = s > 0 ? 0 : Math.PI; l.put('metal', brick(HW * 2 + .07, .075, .1, .014), M, 0, .042, HD + s * (HD + .008), 0, f); l.put('metal', brick(HD * 2 + .07, .075, .1, .014), M, s * (HW + .008), .042, HD, 0, s * Math.PI / 2); });
  four((x, z) => { const f = z > 0 ? 0 : Math.PI; l.put('metal', brick(.18, .092, .18, .016), M, x * (HW - .025), .044, HD + z * (HD - .025), 0, 0, 0, 1, L.fine ? 1.12 : 1); if (L.gem) { const w = .036, h = .085 + .045 * L.gem, d = .007, q = .064; blue(lid, w, h, d, x * (HW - .025 + q), .044, HD + z * (HD + .066), f, x * z * Math.PI / 2, .06); blue(lid, w, h, d, x * (HW + .066), .044, HD + z * (HD - .025 + q), x * Math.PI / 2, -x * z * Math.PI / 2, .06); } });
  if (L.fine) [1, -1].forEach(s => { const f = s > 0 ? 0 : Math.PI, z = HD + s * (HD + .078); l.put('metal', plate(DIA(.15, .235), .062, .016, RHOMB(.098, .172)), 0xf3dcc0, 0, .07, z, 0, f); l.put('metal', plate(RHOMB(.112, .19), .02, 0), 0x2a5fa8, 0, .07, z - s * .012, 0, f, 0, 0); blue(lid, .1, .176, .036, 0, .07, z + s * .004, f).userData.big = 1; });
  else l.put('metal', brick(.115, .1, .05, .012), M, 0, .05, HD * 2 + .05);
  const ghosts = [b.done(body), l.done(lid)];
  // light: a glow around the fine one, the bright inside, and the rays that come out
  const aura = new T.Mesh(new T.PlaneGeometry(2.7, 2.3), light(L.glow, L.fine ? 1.35 : .22, mats.soft)); aura.position.y = .5; aura.renderOrder = -1; g.add(aura);
  const pool = new T.Mesh(new T.PlaneGeometry(HW * 2 - .1, HD * 2 - .1), light(0xffd873, 2.6)); pool.rotation.x = -Math.PI / 2; pool.position.y = .5; body.add(pool); const rays = new T.Group(), rm = light(0xffcf6a, 1.15, mats.beam); body.add(rays); rays.position.y = .5;
  for (let k = 0; k < 5; k++) { const q = new T.PlaneGeometry(1, 1.5, 1, 1), p = q.attributes.position; q.translate(0, .75, 0); for (let j = 0; j < 4; j++) p.setX(j, p.getX(j) * (p.getY(j) > .1 ? 2 : 1.05)); const m = new T.Mesh(q, rm); m.rotation.set(lerp(-.5, .32, k / 4), 0, 0); m.position.z = lerp(-.22, .22, k / 4); rays.add(m); }
  const halo = new T.Mesh(new T.PlaneGeometry(2.4, 1.8), light(0xffc860, 1, mats.soft)); halo.position.y = .62; body.add(halo);
  g.scale.setScalar(SIZE); g.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; }); [aura, pool, halo, ...rays.children, ...ghosts].forEach(o => { o.castShadow = o.receiveShadow = false; });
  return built[i] = { i, g, body, lid, gem, ghosts, aura, pool, rays, halo, L };
};
const prep = k => { T = k.T; if (mats) return; mats = { metal: skin(paint(512, TEX.metal)), wood: skin(paint(512, TEX.wood)), plain: skin(paint(512, TEX.plain), .46), gem: new T.MeshBasicMaterial({ vertexColors: true }), soft: soft(), beam: beamT() }; };
// how the model looks at a moment. lid 0 shut to 1 open, shine 0 to 1 the gold light inside
const pose = (c, { hue = [1, .673, .238], lid = 0, shine = 0, time = 0, cam = null, glow = 1 }) => {
  c.lid.rotation.x = OPEN * lid; c.pool.visible = c.halo.visible = c.rays.visible = shine > .01; c.pool.material.color.setRGB(...hue).multiplyScalar(2.6 * shine); if (shine > 0) { c.halo.material.color.setRGB(...hue); c.rays.children[0].material.color.setRGB(...hue).multiplyScalar(1.15); } c.halo.material.opacity = shine * .75; const r = c.rays.children[0].material; r.opacity = shine * (.5 + .08 * Math.sin(time * 5)); c.rays.scale.y = .3 + .7 * shine;
  c.aura.visible = glow > .01; c.aura.material.opacity = glow * (.8 + .2 * Math.sin(time * 2.2)); if (cam) { const a = Math.atan2(cam.position.x - c.g.position.x, cam.position.z - c.g.position.z) - c.g.rotation.y; c.aura.rotation.y = c.halo.rotation.y = a; c.aura.position.x = -Math.sin(a) * .75; c.aura.position.z = -Math.cos(a) * .75; }
};

/* ---------- In the game: waiting, appearing, opening ---------- */
const AT = [-5.2, 2.4], FACE = .55; // from the middle of the chamber, out of the way of the thread that leads on
let isle = 0, up = 0, ot = -1, shown = false, item = null, shards = null, lamp = null, el = null, won = null, windowOn = false, shut = 0, dummy = null, sparkT = 0;
const pending = () => K.S.bossLoot?.[isle];
const taken = () => K.S.chests.includes(isle), beaten = () => K.S.open > isle, here = () => K.cave() && shown;
const load = S => { S.chests = (Array.isArray(S.chests) ? S.chests : []).filter((q, i, l) => LOOT[q] && l.indexOf(q) === i); S.wins = [0, 1, 2, 3].map(i => Math.max(S.chests.includes(i) ? 1 : 0, Math.floor(+(S.wins || [])[i]) || 0)); S.hard = [0, 1, 2, 3].map(i => (S.hard || [])[i] ? 1 : 0); }; // hard: guardians beaten a second time, in the harder fight. They never come back
const init = k => {
  K = k; prep(k); dummy = new T.Object3D(); lamp = new T.PointLight(0xffc860, 0, 7, 1.5); lamp.visible = false; k.scene.add(lamp);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, .1, 0, -.07, -.05, 0, .08, -.06, 0], 3)); shards = new T.InstancedMesh(g, light(0x8fdcff, 1.7), 90); shards.frustumCulled = false; shards.visible = false; k.scene.add(shards);
  item = new T.Mesh(new T.PlaneGeometry(.95, .95), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })); item.visible = false; item.renderOrder = 3; k.scene.add(item);
  dom();
};
const place = i => { // on arriving at a floor: the model is made while the loading screen is up
  if (now) K.scene.remove(now.g); isle = i; now = make(i); now.g.position.set(K.ARENA.x + AT[0], 0, K.ARENA.z + AT[1]); now.g.rotation.y = FACE; K.scene.add(now.g); shown = beaten(); up = 9; ot = shown && (taken() || pending()) ? 99 : -1; shut = 0; won = null; item.visible = shards.visible = false;
  now.ghosts.forEach(q => { q.visible = false; }); hue = GOLD; settle();
};
const GOLD = [1, .673, .238]; let hue = GOLD; // the color of the light inside
const rise = id => { const src = (window.GEAR_ART || {})[id], c = new T.Color(D.RARITY[D.rarity(id)].glow).convertSRGBToLinear(), m = Math.max(c.r, c.g, c.b); hue = D.rarity(id) ? [c.r / m, c.g / m, c.b / m] : GOLD; // what floats up out of the chest
  if (src) { const im = new Image(); im.onload = () => { if (item.material.map) item.material.map.dispose(); const x = item.material.map = new T.Texture(im); x.encoding = T.sRGBEncoding; x.needsUpdate = true; item.material.needsUpdate = true; }; im.src = src; }
};
const settle = () => {
  now.body.visible = shown; now.g.visible = false; lamp.position.set(now.g.position.x, 1.3, now.g.position.z);
};
const spot = () => now.g.position;
const push = (o, rad) => { if (!now || !shown) return; const q = spot(), dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz), m = .86 + rad; if (d < m && d > .001) { o.x = q.x + dx / d * m; o.z = q.z + dz / d * m; } };
const empty = () => ot >= 0 && !K.S.hard[isle] && !windowOn && (won ? shut > .9 : ot > 90) && !K.boss();
const near = () => here() && up > 1.4 && !windowOn && (ot < 0 || pending() || empty()) && Math.hypot(K.P.x - spot().x, K.P.z - spot().z) < 2.7;
const chime = (l, gap, v = .1) => l.forEach((f, i) => { K.tone(f, .9, 'sine', v, f, i * gap); K.tone(f * 2, .5, 'triangle', v * .35, f * 2, i * gap); });
const appear = () => { if (taken()) { up = 9; ot = 99; shown = true; now.body.visible = true; return; } /* already emptied: it just stands there again */ up = 0; shown = true; now.g.visible = true; now.body.visible = false; chime([523, 659, 784, 1047, 1319], .13, .07); K.noise(1.1, 3200, .06, .6); if (Math.hypot(K.P.x - spot().x, K.P.z - spot().z) < 30) K.play('chestUp', { x: spot().x, z: spot().z, tall: 1.3 }, 2.5); };
const spark = () => won && won.id ? D.RARITY[won.r].glow : 0xffd873;
const fanfare = () => { // the rarer, the louder
  const r = won ? won.r : 0, q = spot(); if (r < 2) return; const c = D.RARITY[r].glow; for (let i = 0; i < r - 1; i++) K.burst(q.x, 1.1, q.z, 26, c, 7 + i * 2, .055, 5); chime([1047, 1319, 1568, 2093, 2637].slice(0, r), .11, .1); if (r > 3) { K.sfx.level(); chime([523, 659, 784, 1047, 1319, 1568, 2093], .16, .12); K.noise(1.6, 2600, .09, 1.2); }
};
const tick = dt => {
  if (!now) return; t += dt; const cv = K.cave(); if (!shown && cv && beaten() && !K.boss() && K.state() === 'play') appear(); now.g.visible = cv && shown; if (!now.g.visible) { lamp.visible = item.visible = shards.visible = false; return; }
  const q = spot(), L = now.L; up += dt; if (ot >= 0) ot += dt; if (won && !windowOn && ot > 2.4) shut += dt;
  // appearing: blue splinters fly together, a shape of light, then the chest itself
  const u = up; shards.visible = u < 1.35; if (shards.visible) { for (let i = 0; i < 90; i++) { const a = i * 2.399 + u * 2.2, k = clamp((u - (i % 9) * .035) / 1.05), r = (1 - out(k)) * (2 + i % 5 * .45), y = (i * 7 % 23) / 23, tx = ((i * 13 % 29) / 29 - .5) * 1.5, tz = ((i * 5 % 17) / 17 - .5) * .9; dummy.position.set(q.x + tx + Math.cos(a) * r, .1 + y * 1.25 + (1 - k) * 1.1, q.z + tz + Math.sin(a) * r); dummy.rotation.set(i + u * 5, i * 2 + u * 4, i); dummy.scale.setScalar((.5 + i % 4 * .3) * Math.sin(clamp(k * 1.05) * Math.PI) + .001); dummy.updateMatrix(); shards.setMatrixAt(i, dummy.matrix); } shards.instanceMatrix.needsUpdate = true; }
  if (u >= .75 && u - dt < .75) { now.body.visible = true; K.sfx.parry(); K.burst(q.x, .8, q.z, 34, L.glow, 5, .09, 2); } const gh = u < .75 ? ease(clamp((u - .15) / .5)) : 1 - ease(clamp((u - .85) / .7)); now.ghosts.forEach(o => { o.visible = gh > .01 && u < 1.6; o.material.opacity = gh * .85; });
  if (u < .75) { now.body.visible = u > .15; now.body.children.concat(now.lid.children).forEach(o => { if (o !== now.lid && !now.ghosts.includes(o)) o.userData.hid === undefined && (o.userData.hid = o.visible, o.visible = false); }); } else now.body.children.concat(now.lid.children).forEach(o => { if (o.userData.hid !== undefined) { o.visible = o.userData.hid; delete o.userData.hid; } });
  // opening: it rattles, the lid swings up, light comes out and the best thing inside rises
  let lid = 0, shine = 0; if (ot >= 0) { lid = ot > 9 ? 1 : ot < .4 ? 0 : back(clamp((ot - .4) / .62)); shine = ot > 90 ? 0 : ease(clamp((ot - .42) / .5)) * (1 - ease(clamp(shut / .9))); const rat = ot < .4 ? Math.sin(ot * 62) * .028 * Math.sin(ot / .4 * Math.PI) : 0; now.body.rotation.z = rat; now.body.position.y = Math.abs(rat) * .6; if (ot < .4) lid = Math.abs(rat) * .7; }
  if (ot >= .4 && ot - dt < .4) { K.noise(.22, 700, .4); K.tone(160, .3, 'triangle', .3, 70); } if (ot >= .62 && ot - dt < .62) { chime([784, 988, 1175, 1568], .09, .1); K.burst(q.x, 1, q.z, 46, spark(), 6, .08, 4.5); fanfare(); }
  pose(now, { hue, lid, shine, time: t, cam: K.cam, glow: u < .75 ? 0 : ot >= 0 ? L.fine ? .5 * (1 - lid * .6) : 0 : Math.min(1, (u - .75) * 2) });
  if (shine > .3 && (sparkT -= dt) < 0) { sparkT = .07; K.burst(q.x + (Math.random() - .5) * .9, .85, q.z + (Math.random() - .5) * .5, 1, spark(), .7, .045, 3.6); } else if (L.fine && ot < 0 && u > 2 && Math.random() < dt * 5) K.burst(q.x + (Math.random() - .5) * 1.8, .2 + Math.random(), q.z + (Math.random() - .5) * 1.3, 1, 0x7fd0ff, .3, .035, 2.4);
  const r = won ? out(clamp((ot - .75) / .9)) * (1 - ease(clamp(shut / .5))) : 0; item.visible = r > .01 && !!item.material.map; if (item.visible) { item.position.set(q.x, .75 + r * .95 + Math.sin(t * 2.1) * .03, q.z); item.scale.setScalar(.25 + r * .75); item.material.opacity = Math.min(1, r * 1.6); const c = K.cam.position; item.rotation.y = Math.atan2(c.x - q.x, c.z - q.z); }
  lamp.visible = true; lamp.intensity = shine * 1.5 + (L.fine && ot < 0 && u > .75 ? .4 : 0); shine > .02 ? lamp.color.setRGB(...hue) : lamp.color.set(0x6fc4ff);
};
const frameShot = (c, p, shot, aim, w, h) => { // the camera for both moments. Leaves room for the reward window beside the chest, or below it on a tall screen
  const q = spot(), e = ease(p), tall = w < h, a = FACE + (c.k === 'chestUp' ? lerp(.75, .4, e) : lerp(.62, .46, e)), d = (c.k === 'chestUp' ? lerp(6.4, 5.2, e) : lerp(5.6, 5, e)) * (tall ? 1.15 : 1), side = c.k === 'chestUp' || tall ? 0 : lerp(.2, .72, e);
  shot.set(q.x + Math.sin(a) * d, lerp(2.1, 2.25, e), q.z + Math.cos(a) * d); aim.set(q.x + Math.cos(a) * side, tall && c.k === 'chest' ? lerp(.8, -.1, e) : .95, q.z - Math.sin(a) * side); shot.x += Math.cos(a) * side; shot.z -= Math.sin(a) * side;
};
const open = () => {
  if(!near())return;
  if(pending())return show();
  if(ot>=0)return ask();
  const S=K.S, first=!S.wins[isle], hard=!!S.hard[isle];
  const reward=first||hard?LOOT[isle]:{coin:Math.round(LOOT[isle].coin/4),n:1};
  const id=Array.from({length:1+2*(K.tier?.()||0)},()=>D.drop(isle,api.rnd||Math.random,hard))
    .sort((a,b)=>D.rarity(b)-D.rarity(a))[0];
  const items=[{kind:'gear',id,amount:1},{kind:'coin',amount:reward.coin},
    {kind:'supply',id:SUPPLIES.prize(S,isle),amount:reward.n}];
  if(first)items.push({kind:'point',amount:1});
  S.bossLoot ||= {};
  S.bossLoot[isle]={items,hard};
  K.store();
  rise(id);
  won={id,r:D.rarity(id)};
  ot=0;
  shut=0;
  el.p.hidden=true;
  const q=spot();
  K.stand(q.x,q.z,FACE);
  K.play('chest',{x:q.x,z:q.z,tall:1.3},2.5,()=>{ot=Math.max(ot,2.5);show();});
};

/* ---------- The sign and the reward window ---------- */
const COIN = '<svg class="pic" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="#c98514"/><circle cx="24" cy="23" r="18" fill="#ffd34d"/><circle cx="24" cy="23" r="13.500" fill="#f2b32a" stroke="#c98514" stroke-width="1.500"/><path d="M24 13.500 26.800 20l7 .6-5.300 4.600 1.600 6.900-6.100-3.700-6.100 3.700 1.600-6.900-5.300-4.600 7-.6Z" fill="#ffe99a"/></svg>';
const POINT = '<svg class="pic" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 44 24 24 44 4 24Z" fill="#1d62ad" stroke="#bfe6ff" stroke-width="2"/><path d="M24 12l3.300 8.700L36 24l-8.700 3.300L24 36l-3.300-8.700L12 24l8.700-3.300Z" fill="#fff"/></svg>';
const pic = k => { const a = (window.GEAR_ART || {})[k]; return a ? `<img class="pic" alt="" src="${a}">` : '<span class="pic"></span>'; }, key = k => k === 'E' ? `<kbd data-k="KeyE">${CTRL.label('KeyE')}</kbd>` : `<kbd>${k}</kbd>`;
const dom = () => {
  const css = document.createElement('style'); css.textContent = `#chP{position:absolute;inset:0;pointer-events:none;--c:#7fd8ff}#chP svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;fill:none;stroke:var(--c);stroke-width:1.5;filter:drop-shadow(0 0 4px #38a8ff)}#chP circle{fill:#dff6ff;stroke:none}#chP .v{stroke-opacity:.55}
#chP button{position:absolute;left:0;top:0;display:flex;align-items:center;gap:16px;min-height:54px;padding:8px 30px 8px 18px;font-size:21px;white-space:nowrap;color:#fff;pointer-events:auto;border:0;border-image:none;background:none;filter:drop-shadow(0 0 7px rgba(56,168,255,.6))}#chP button::before,#chP button::after{content:"";position:absolute;inset:0;z-index:-1;clip-path:polygon(9px 0,calc(100% - 9px) 0,100% 9px,100% calc(100% - 9px),calc(100% - 9px) 100%,9px 100%,0 calc(100% - 9px),0 9px)}#chP button::before{background:linear-gradient(180deg,#b9ecff,#6fd0ff)}#chP button::after{inset:2px;background:linear-gradient(180deg,#3d7fd0,#2459a8 55%,#2f6cc0)}#chP button:hover::after{background:linear-gradient(180deg,#4f95e6,#2f6cc0)}
#chP kbd,#chL kbd{display:inline-grid;place-items:center;min-width:28px;height:28px;padding:0 7px;font:600 17px/1 var(--font);color:var(--ui-key-ink,#2c4468);background:var(--ui-key-bg,#f1f6fc);border:0;border-radius:4px;box-shadow:0 1px 3px rgba(4,16,40,.5)}.tch #chP kbd,.tch #chL kbd{display:none}.tch #chP button{padding-left:26px}.cine #chP{visibility:hidden}.chOn #hud,.chOn #touch{visibility:hidden}
#chL{position:fixed;inset:0;z-index:3;display:grid;align-items:center;justify-items:end;padding:24px max(6vw,24px);color:#fff;overflow:auto;touch-action:pan-y}#chL>div{position:relative;width:min(440px,100%);background:linear-gradient(rgba(20,40,80,.42),rgba(20,36,70,.5)),var(--ui-glass,rgba(44,82,146,.62));backdrop-filter:blur(5px);text-shadow:var(--ui-shadow,0 1px 3px rgba(5,16,31,.7));border:1px solid var(--ui-line,rgba(232,242,255,.9));box-shadow:0 0 22px rgba(70,160,255,.28);animation:chIn .32s cubic-bezier(.2,.8,.2,1)}@keyframes chIn{from{opacity:0;transform:translateX(26px)}}@media(prefers-reduced-motion:reduce){#chL>div{animation:none}}
#chL>div::before,#chL>div::after{content:"";position:absolute;left:-1px;right:-1px;height:9px;pointer-events:none;--k:linear-gradient(#fff,#fff);background:linear-gradient(135deg,#dff2ff 6px,transparent 6.5px) 0 0/9px 9px no-repeat,linear-gradient(225deg,#dff2ff 6px,transparent 6.5px) 100% 0/9px 9px no-repeat}#chL>div::before{top:-1px}#chL>div::after{bottom:-1px;transform:scaleY(-1)}
#chL h2{padding:18px 24px 0;font-size:27px;font-weight:500}#chL h2+p{display:flex;align-items:baseline;gap:9px;margin:3px 24px 0;padding-bottom:13px;font-size:16px;color:#d5e6fa;border-bottom:1px solid rgba(214,234,255,.7)}#chL h2+p b{font-weight:600;color:var(--k)}
#chL li.loot-row{display:block;padding:0}
#chL .loot-row button{width:100%;display:grid;grid-template-columns:54px minmax(0,1fr) auto;gap:14px;align-items:center;text-align:left;padding:8px;border:1px solid transparent;border-image:none;border-radius:3px;color:inherit}
#chL .loot-row button:hover,#chL .loot-row button[aria-pressed="true"]{background:#345786;border-color:#9cd5ff}
#chL .loot-status{min-height:1.4em;margin:0 24px;padding:4px 0;color:#bed4eb;font-size:14px}
#chL ul{margin:0;padding:4px 0;list-style:none}#chL li{display:grid;grid-template-columns:54px minmax(0,1fr) auto;gap:14px;align-items:center;margin:0 24px;padding:9px 0;font-size:19px;line-height:1.25;border-top:1px solid rgba(190,216,250,.28)}#chL li:first-child{border-top:0}#chL li.top{margin:8px 12px;padding:9px 12px;border:1px solid #9be3ff;background:linear-gradient(90deg,rgba(74,160,240,.75),rgba(54,120,205,.55));box-shadow:0 0 12px rgba(80,190,255,.45)}#chL .pic{display:block;width:54px;height:54px;object-fit:contain}#chL li>svg.pic{padding:7px}#chL small{display:block;font-size:15px;color:#d5e6fa}#chL li>b{font-weight:500;font-size:20px;font-variant-numeric:tabular-nums}
#chL .rar{font-weight:600}#chL>.ask{width:min(700px,100%)}#chL .n{width:64px;font-variant-numeric:tabular-nums}#chL .o{color:#d5e6fa}#chL table{width:calc(100% - 48px);margin:8px 24px 12px;border-collapse:collapse;text-align:left;font-size:17px;line-height:1.2}#chL tr+tr>*{border-top:1px solid rgba(190,216,250,.28)}#chL th,#chL td{padding:7px 10px 7px 0;font-weight:400;color:var(--k);vertical-align:top}#chL th{width:104px;font-weight:600}#chL .hd>*{font-weight:600;color:#fff}#chL th small,#chL td small{font-weight:400;font-size:14px}
#chL footer{display:flex;flex-wrap:wrap;gap:8px 12px;justify-content:flex-end;padding:12px 18px;background:rgba(14,28,58,.5);border-top:1px solid rgba(214,234,255,.5)}#chL footer button{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 12px;font-size:18px;color:#fff;border:0;border-image:none;background:none}#chL footer button:hover{background:rgba(120,190,255,.28)}
@media(max-aspect-ratio:1/1){#chL{align-items:end;justify-items:center;padding:16px}#chL li{padding:6px 0}#chL .pic{width:46px;height:46px}}@media(max-height:460px){#chL{padding:8px max(16px,env(safe-area-inset-right))}#chL h2{padding-top:9px;font-size:21px}#chL h2+p{padding-bottom:7px}#chL li{padding:4px 0;font-size:17px}#chL li.top{margin:4px 12px;padding:4px 12px}#chL .pic{width:38px;height:38px}#chL li{grid-template-columns:38px minmax(0,1fr) auto}#chL footer{padding:4px 12px}}`; document.head.append(css);
  const p = document.createElement('div'); p.id = 'chP'; p.hidden = true; p.innerHTML = `<svg aria-hidden="true"><path class="v"/><path class="l"/><circle r="4"/></svg><button>${key('E')}<span>Open Chest</span></button>`; document.getElementById('hud').append(p); const l = document.createElement('section'); l.id = 'chL'; l.hidden = true; l.setAttribute('role', 'dialog'); l.setAttribute('aria-label', 'Treasure chest'); document.body.append(l);
  el = { p, l, t: p.querySelector('button span'), b: p.querySelector('button'), v: p.querySelector('.v'), line: p.querySelector('.l'), c: p.querySelector('circle') }; el.b.onclick = () => K.interact(); l.onclick = e => {
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.item!==undefined)selectLoot(Number(b.dataset.item));
    else if(b.dataset.a==='take')takeLoot();
    else if(b.dataset.a==='fight')fight();
    else if(b.dataset.a==='close')close();
  };
  l.ondblclick = e => {
    const b=e.target.closest('[data-item]');
    if(b)takeLoot(Number(b.dataset.item));
  };
};
const hud = (on, w, h) => { // the sign hangs beside the chest, joined to it by a thin line
  el.p.hidden = !on; if (!on) return; const word = ot < 0 || pending() ? 'Open Chest' : 'Fight Again'; if (el.t.textContent !== word) el.t.textContent = word; const v = hud.v || (hud.v = new T.Vector3()), q = spot(); v.set(q.x + Math.sin(FACE) * .55, .8, q.z + Math.cos(FACE) * .55).project(K.cam); if (window.FPV) FPV.unbend(v); const off = v.z > 1, sm = w < 700, bw = el.b.offsetWidth, bh = el.b.offsetHeight, x = off ? w / 2 : clamp((v.x + 1) * w / 2, 24, w - 24), y = off ? h * .6 : clamp((1 - v.y) * h / 2, 90, h - 60);
  let bx = x + (sm ? 40 : 128), s = 1; if (bx + bw > w - 16) { s = -1; bx = x - (sm ? 40 : 128) - bw; } bx = clamp(bx, 12, w - bw - 12); const by = clamp(y - (sm ? 96 : 84), 70, h - bh - 170), ex = s > 0 ? bx : bx + bw, ey = by + bh / 2; el.b.style.transform = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`;
  const mx = ex - s * Math.min(34, Math.abs(ex - x) * .4); el.line.setAttribute('d', off ? '' : `M${x} ${y}L${mx} ${ey}H${ex - s * 4}`); el.v.setAttribute('d', off ? '' : `M${x} ${y - 46}V${y + 38}`); el.c.setAttribute('cx', x); el.c.setAttribute('cy', y); el.c.style.display = off ? 'none' : '';
};
const about = (k, a) => k === 'w' ? `+${a.atk} attack` : [a.def && `Takes ${Math.round(a.def * 100)}% off every hit`, a.hp && `+${a.hp} health`].filter(Boolean).join(', ');
const show = () => {
  const S=K.S, stash=pending(), floor=isle;
  if(!stash)return;
  cache({title:'Treasure Chest',name:K.boss1(floor),items:stash.items,take:K.takeChestLoot,
    changed:()=>{
      if(stash.items.length)return;
      delete S.bossLoot[floor];
      S.wins[floor]++;
      if(!S.chests.includes(floor))S.chests.push(floor);
      K.earned();
    }
  });
};
// beside an emptied chest: what this guardian can drop, and calling it back for the second and last fight
let asking = false;
const ask = () => { const g = K.gear(), name = K.boss1(isle), li = D.pool(isle).map(({ r, ids }) => { const q = D.RARITY[r]; return `<tr style="--k:${q.tint}"><th>${q.name}</th><td class="n">${D.rate(r, 1)}</td><td class="n o">${D.rate(r)}</td>${ids.map(id => { const has = g[id[0]].includes(+id.slice(1)); return `<td>${r === 5 && !has ? '???' : D.item(id).name}${has ? '<small>In your bag</small>' : ''}</td>`; }).join('')}</tr>`; }).join('');
  el.l.innerHTML = `<div class="ask"><h2>One last fight?</h2><p><span>${name} returns once more, stronger: level ${K.lvl1(isle)}, with an extra health bar and faster, harder hits. Win and the chest holds one of these, at better odds. If you fall you can try again. Once you win, it is gone for good.</span></p><table><tr class="hd"><th>Rarity</th><td class="n">Now</td><td class="n">Before</td><td>Weapon</td><td>${D.SETS[isle]}</td></tr>${li}</table><footer><button data-a="fight">${key('E')}Fight again</button><button data-a="close">${key('Esc')}Not now</button></footer></div>`; asking = true; el.l.hidden = false; windowOn = true; document.body.classList.add('chOn'); K.hold(); el.l.querySelector('button').focus({ preventScroll: true }); };
const hide = () => { shown = false; won = null; ot = -1; shut = 0; item.visible = false; el.p.hidden = true; settle(); }; // the guardian is back, so the chest goes
const fight = () => { close(); K.again(); };
let lootPanel=null, selectedLoot=null;
function describeLoot(item){
  switch(item.kind){
    case 'gear': {
      const gear=D.item(item.id), rarity=D.RARITY[D.rarity(item.id)];
      const owned=K.gear()[item.id[0]].includes(+item.id.slice(1));
      return {art:pic(item.id), name:gear.name, tint:rarity.tint,
        detail:owned?'Already owned · converts to '+TRADE.price(item.id)+' coins':rarity.name+' · '+about(item.id[0],gear)};
    }
    case 'trait':
      return {art:POINT,name:K.traitName(item.id)+' trait',detail:'Adds one rank to your skill tree'};
    case 'point':
      return {art:POINT,name:'Skill point',detail:'Spend it in the skill tree'};
    case 'supply': {
      const supply=SUPPLIES.get(item.id);
      return {art:pic(item.id),name:supply.name,detail:SUPPLIES.effect(supply)};
    }
    default:
      return {art:COIN,name:'Coins'};
  }
}
function renderLoot(message=''){
  const {title,name,items}=lootPanel;
  const rows=items.map((item,i)=>{
    const {art,name,detail,tint}=describeLoot(item);
    return `<li class="loot-row"><button type="button" data-item="${i}" aria-pressed="false">${art}<span style="color:${tint||'inherit'}">${name}${detail?`<small>${detail}</small>`:''}</span><b>+${item.amount.toLocaleString()}</b></button></li>`;
  });
  el.l.innerHTML=`<div><h2>${title}</h2><p><b style="--k:#ffcd78">${name}</b>${items.length?' Select a reward to take':''}</p><ul>${rows.join('')}</ul><p class="loot-status" role="status">${message||(!items.length?'Chest emptied.':'')}</p><footer><button data-a="take" disabled>Add to Bag</button><button data-a="close">${key('Esc')}Leave Chest</button></footer></div>`;
  selectedLoot=null;
  el.l.querySelector('[data-item], [data-a="close"]').focus({preventScroll:true});
}
function selectLoot(index){
  if(!lootPanel?.items[index])return;
  selectedLoot=index;
  el.l.querySelectorAll('[data-item]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.item)===index)));
  el.l.querySelector('[data-a="take"]').disabled=false;
}
function takeLoot(index=selectedLoot){
  const item=lootPanel?.items[index];
  if(!item)return;
  const count=lootPanel.take(item);
  if(!count){
    el.l.querySelector('.loot-status').textContent='Your bag is full for this item.';
    return;
  }
  item.amount-=count;
  if(item.amount<=0)lootPanel.items.splice(index,1);
  lootPanel.changed();
  K.store();
  K.sfx.coin();
  renderLoot(item.amount>0?'Added what fits. The rest is still in the chest.':'Reward collected.');
}
function cache(panel){
  lootPanel=panel;
  el.l.hidden=false;
  windowOn=true;
  document.body.classList.add('chOn');
  K.hold();
  renderLoot();
}
const close = (grab = true) => { if (!windowOn) return; lootPanel=null;selectedLoot=null;windowOn = asking = false; el.l.hidden = true; document.body.classList.remove('chOn'); K.resume(grab); };
const key2 = e => { if (e.repeat) return; if (e.code === 'KeyE') { e.preventDefault(); if (asking) return fight(); if(lootPanel)takeLoot(); } else if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); close(e.code !== 'Escape'); } };
const api = { cache, hide, refill: i => { K.S.chests = K.S.chests.filter(q => q !== i); if (now && i === isle) hide(); }, LOOT, LOOK, SIZE, prep, make, pose, init, load, place, push, near, tick, open, hud, shot: frameShot, key: key2, close, waiting: () => !!now && beaten() && !taken(), get isOpen() { return windowOn; }, get at() { return now && spot(); }, get dbg() { return { up, ot, shown, won, shut, asking }; } }; return api;
})();
