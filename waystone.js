'use strict';
/* Waystones: a stepped stone pillar with runes. Dormant until you click it, then it glows and can be teleported to.
   One stands in the city and one on every isle. game.js decides where, and what clicking does. */
window.WAYSTONE = (() => {
let T, K, runes = null, dotT = null;
// width, height of each block from the ground up
const BLOCKS = [[1.66, .3, 0x6f7274], [1.42, .27, 0x5f6264], [1.2, .24, 0x696c69], [.96, 1.52, 0x53575a], [1.22, .17, 0x5f6264], [1.56, .27, 0x737673], [1.2, .23, 0x626567], [.88, .25, 0x6f7274]], HEIGHT = BLOCKS.reduce((s, b) => s + b[1], 0);
const block = (w, h) => K.G('way' + w + '|' + h, () => { const b = .028, r = w / 2 - b, s = new T.Shape(); s.moveTo(-r, -r); s.lineTo(r, -r); s.lineTo(r, r); s.lineTo(-r, r); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: h - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, steps: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return g; });
// square-cut letters on a 5 by 7 grid: each stroke is x, y, width, height
const LETTERS = [[[0, 0, 5, 1], [0, 0, 1, 3], [2, 3, 3, 1], [4, 3, 1, 4]], [[0, 0, 1, 7], [2, 2, 1, 1], [4, 0, 1, 5], [2, 5, 1, 2]], [[0, 0, 5, 1], [2, 0, 1, 4], [0, 6, 5, 1]], [[0, 1, 1, 1], [2, 0, 1, 4], [4, 1, 1, 1], [0, 5, 3, 1]], [[4, 0, 1, 7], [0, 0, 3, 1], [0, 3, 1, 4], [2, 5, 1, 1]], [[0, 0, 1, 4], [0, 4, 4, 1], [3, 6, 2, 1], [3, 0, 1, 2]], [[0, 0, 1, 1], [2, 0, 1, 1], [0, 3, 5, 1], [0, 3, 1, 4], [4, 5, 1, 2]], [[0, 6, 5, 1], [4, 2, 1, 5], [0, 0, 1, 4], [2, 2, 1, 1]]];
const runeTex = () => runes || (runes = [0, 1].map(f => { const c = document.createElement('canvas'); c.width = 256; c.height = 416; const x = c.getContext('2d'), u = 10; const put = (dx, dy, col) => { x.fillStyle = col; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) LETTERS[(r * 3 + q + f * 5) % LETTERS.length].forEach(s => x.fillRect(22 + q * 80 + s[0] * u + dx, 34 + r * 130 + s[1] * u + dy, s[2] * u, s[3] * u)); }; put(-3, -4, 'rgba(20,22,26,.75)'); put(0, 0, '#fff'); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }));
const make = (parent, x, y, z, lit) => {
  const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(1.12); parent.add(g); let h = 0; const top = [];
  BLOCKS.forEach(([w, t, c]) => { const m = new T.Mesh(block(w, t), K.stone(c)); m.position.y = h; m.castShadow = m.receiveShadow = true; g.add(m); top.push(h); h += t; });
  const mats = runeTex().map(t => new T.MeshLambertMaterial({ color: 0xc9cbd0, map: t, emissiveMap: t, emissive: 0, transparent: true, alphaTest: .05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  for (let i = 0; i < 4; i++) { const p = new T.Mesh(K.G('wayrune', () => new T.PlaneGeometry(.84, 1.365)), mats[i % 2]), a = i * Math.PI / 2; p.position.set(Math.sin(a) * .483, top[3] + .76, Math.cos(a) * .483); p.rotation.y = a; g.add(p); }
  const add = (geo, o) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial(Object.assign({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }, o))); g.add(m); return m; };
  const ring = add(K.G('wayring', () => new T.RingGeometry(1.28, 1.38, 48).rotateX(-Math.PI / 2)), { color: 0xb98cff }), beam = add(K.G('waybeam', () => { const q = new T.CylinderGeometry(.55, .9, 26, 28, 1, true); q.translate(0, 13, 0); const n = q.attributes.position, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) c.fill(Math.pow(1 - n.getY(i) / 26, 1.6), i * 3, i * 3 + 3); q.setAttribute('color', new T.BufferAttribute(c, 3)); return q; }), { color: 0xb98cff, vertexColors: true }); ring.position.y = .05; beam.visible = false;
  if (!dotT) { const c = document.createElement('canvas'); c.width = c.height = 16; const q = c.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(3, 3, 10, 10); dotT = new T.CanvasTexture(c); }
  const N = 16, pg = new T.BufferGeometry(), pos = new Float32Array(N * 3), seed = Array.from({ length: N }, (_, i) => [i * 2.4, .95 + (i * .37 % 1) * .6, i * .618 % 1]); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); const dots = new T.Points(pg, new T.PointsMaterial({ map: dotT, color: 0xc77dff, size: .1, transparent: true, depthWrite: false, alphaTest: .2 })); dots.frustumCulled = false; g.add(dots);
  let t = 0, k = lit ? 1 : 0, flash = 0; const o = { g, x, z, lit, wake: () => { o.lit = true; flash = 1; }, tick: dt => {
    t += dt; k += ((o.lit ? 1 : 0) - k) * Math.min(1, dt * 3); flash = Math.max(0, flash - dt * .7); const p = k * (1.5 + Math.sin(t * 1.7) * .25) + flash * 2; mats.forEach(m => m.emissive.setRGB(.72 * p, .42 * p, 1.25 * p));
    ring.visible = k > .02; ring.material.opacity = k * (.5 + Math.sin(t * 1.7) * .15); beam.visible = flash > 0; beam.material.opacity = flash * flash * .32; beam.scale.set(1 + (1 - flash) * .5, 1, 1 + (1 - flash) * .5);
    seed.forEach(([a, r, s], i) => { const u = (t * (.1 + s * .08) + s) % 1, on = o.lit || i < 4; pos[i * 3] = Math.cos(a + t * .3) * r; pos[i * 3 + 1] = on ? .2 + u * 3.3 : -50; pos[i * 3 + 2] = Math.sin(a + t * .3) * r; }); pg.attributes.position.needsUpdate = true;
  } }; o.tick(0); return o;
};
return { init: k => { K = k; T = k.T; }, make, HEIGHT };
})();
