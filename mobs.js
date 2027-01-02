// The monsters that were modelled in Blender (tools/models). mobs-data.js holds them, packed; cel.js shades them.
// MOBS.has(type)   MOBS.make(type, far) -> { g, b, mats, anim(time, windup, walk, { rel, ch }) }   type: wolf, lizard, bones, or a guardian by its crest: horns, crown.   far: the light version for distant crowds
// MOBS.from(() => the eye's place) lets each one switch to its light version by itself
window.MOBS = (() => {
  const T = window.THREE, DATA = window.MOB_DATA; if (!T || !DATA || !window.CEL) return null;
  const geo = {}, bytes = s => { const r = atob(s), b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; };
  const unpack = (d, flip) => {
    const n = d.n, b = bytes(d.v), dv = new DataView(b.buffer), P = new Float32Array(n * 3), N = new Int8Array(n * 3), C = new Float32Array(n * 3), A = new Uint8Array(n), K = new Float32Array(n), I = new Float32Array(n), g = new T.BufferGeometry(), x = flip ? -1 : 1;
    for (let i = 0; i < n; i++) { const o = i * 14; for (let k = 0; k < 3; k++) { P[i * 3 + k] = dv.getInt16(o + k * 2, true) / 32767 * d.s; N[i * 3 + k] = dv.getInt8(o + 6 + k); const c = b[o + 10 + k] / 255; C[i * 3 + k] = c * c; } P[i * 3] *= x; N[i * 3] *= x; A[i] = b[o + 9]; K[i] = b[o + 13] >> 4; I[i] = (b[o + 13] & 15) / 15; }
    const ib = bytes(d.i), ix = new Uint16Array(ib.buffer, 0, ib.length >> 1); if (flip) for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('shade', new T.BufferAttribute(A, 1, true)); g.setAttribute('kd', new T.BufferAttribute(K, 1)); g.setAttribute('ik', new T.BufferAttribute(I, 1)); g.setIndex(new T.BufferAttribute(ix, 1));
    g.computeBoundingSphere(); g.userData.keep = true; return g;
  };
  const part = (type, name, far, flip) => { const k = [type, name, far, flip].join(); return geo[k] = geo[k] || unpack(DATA[type][name][far && DATA[type][name].far ? 'far' : 'near'], flip); };
  const mats = (w = 1) => { const m = CEL.mat(T, { kind: 'all', ao: true }); m.side = T.FrontSide; return [m, CEL.ink(T, w, undefined, true)]; };
  const hang = (p, type, name, [skin, ink], far, flip) => { const g = part(type, name, far, flip), o = new T.Mesh(g, skin); o.castShadow = o.receiveShadow = true; p.add(o); if (!far) { const l = new T.Mesh(g, ink); l.userData.fx = 1; l.castShadow = l.receiveShadow = false; p.add(l); } return o; };

  /* ---------- Rigs ---------- */
  const group = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; }, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sin = Math.sin, cos = Math.cos, abs = Math.abs;
  let eye = null; // where you look from. Set by game.js: MOBS.from(() => position)
  const begin = (type, far) => {
    const g = new T.Group(), b = group(g), m = mats(), all = [], put = (p, name, flip) => { const o = hang(p, type, name, m, far, flip); all.push({ o, line: far ? null : p.children[p.children.length - 1], near: o.geometry, name, flip }); return p; }; let small = far, seen = new T.Vector3();
    // far away the light version takes over and the drawn outline goes
    const lod = () => { if (far || !eye || !DATA[type][all[0].name].far) return; const d = g.getWorldPosition(seen).distanceTo(eye()), now = d > (small ? 19 : 22); if (now === small) return; small = now; for (const q of all) { q.o.geometry = now ? part(type, q.name, true, q.flip) : q.near; if (q.line) q.line.visible = !now; } };
    return { g, b, mats: [m[0]], put, lod };
  };
  // four legs with two joints each. f: in front, h: behind
  const trot = (L, t, mv, w, sp, run = 0) => L.forEach(([u, l], i) => { const s = sin(t * sp * (1 + run * .5) + (run > .3 ? (i < 2 ? i * .5 : Math.PI + i * .4) : i === 0 || i === 3 ? 0 : Math.PI)) * mv * (1 + run * .5); u.rotation.x = s * .55 + (i < 2 ? -w * .3 : w * .3); l.rotation.x = (i < 2 ? 1 : -1) * Math.max(0, -s) * .6 + (i < 2 ? w * .25 : -w * .15); });
  const RIG = {
    wolf: far => { const { g, b, mats, put, lod } = begin('wolf', far); put(b, 'body'); const h = put(group(b, 0, 1.6, .9), 'head'), jaw = put(group(h, 0, -.1, .2), 'jaw'), tail = put(group(b, 0, 1.27, -.95), 'tail');
      const L = [[-.2, .34, 1], [.2, .34, 1], [-.2, -.72, 0], [.2, -.72, 0]].map(([x, z, fr]) => { const u = put(group(b, x, 1.08, z), fr ? 'fu' : 'hu', x < 0); return [u, put(group(u, 0, fr ? -.5 : -.48, fr ? -.03 : -.1), fr ? 'fl' : 'hl', x < 0)]; });
      return { g, b, mats, anim(t, w, mv, x) { lod(); // coils down on its haunches, springs, snaps its jaws shut on landing
        const lp = x.ch ? sin(x.ch * Math.PI) : 0, pant = abs(sin(t * 7)) * .10 * (1 - w); trot(L, t, mv, w * 1.7, 12, mv * .8); if (x.ch) L.forEach(([u, l], i) => { u.rotation.x = i < 2 ? -1.15 : 1.05; l.rotation.x = i < 2 ? .35 : -.25; });
        b.position.y = -w * .3 + abs(sin(t * 12)) * .1 * mv + lp * .75; b.position.z = -w * .45; b.rotation.x = (x.ch ? lerp(-.5, .35, x.ch) : w * .1) + sin(t * 12) * .07 * mv; b.rotation.y = sin(t * 24) * .03 * w; b.scale.y = 1 + sin(t * 2.3) * .008 * (1 - mv);
        h.rotation.x = .1 - w * .25 + sin(t * 2.3) * .05 + x.rel * .3; h.rotation.y = sin(t * .8) * .35 * (1 - w) * (1 - mv); h.rotation.z = x.rel * sin(t * 34) * .22 + sin(t * .47) * .06 * (1 - w); jaw.rotation.x = .04 + pant + w * .42 + (x.ch ? .55 : 0) - x.rel * .25; tail.rotation.set(-.4 + w * .75 - lp * .5, sin(t * (3.2 + mv * 4)) * .32, sin(t * 1.9) * .1); } }; },
    lizard: far => { const { g, b, mats, put, lod } = begin('lizard', far), u = put(group(b, 0, .98, 0), 'torso'), h = put(group(u, 0, 1.1, .1), 'head'), aR = put(group(u, -.33, .52, .02), 'arm', true), aL = put(group(u, .33, .52, .02), 'arm'); put(group(aR, 0, -.64, .12), 'cleaver'); const sh = put(group(aL, .02, -.56, .2), 'shield');
      const tl = []; let p = group(b, 0, .9, -.1); for (let i = 0; i < 4; i++) { tl.push(put(p, 'tail' + i)); p = group(p, 0, 0, -.33); } const L = [-.15, .15].map(x => put(group(b, x, .9, 0), 'leg', x < 0));
      return { g, b, mats, anim(t, w, mv, x) { lod(); // circles behind the shield, winds up over the shoulder, cuts through with the hips
        const s = sin(t * 9) * mv, q = x.rel, br = sin(t * 2.2) * .03, st = Math.max(w, q); L[0].rotation.x = s * .6 + st * .35; L[1].rotation.x = -s * .6 - st * .45; L[0].rotation.y = -.16 - st * .2; L[1].rotation.y = .16 + st * .2; b.position.y = abs(cos(t * 9)) * .06 * mv - st * .07; b.position.z = -w * .18 + q * .5; b.rotation.y = sin(t * 9) * .06 * mv;
        u.rotation.set(.1 + br - w * .16 + q * .42, w * -.75 + q * .8, sin(t * 9) * .05 * mv); h.rotation.set(-.05 - q * .25, w * .6 - q * .6 + sin(t * 1.3) * .18 * (1 - w), sin(t * 1.7) * .08 * (1 - w)); aR.rotation.set(-.35 - w * 2.4 - q * .75 + br, q * .5, -.2 - w * .35); aL.rotation.set(-.95 + w * .7 + q * .5 - br, w * .5 - .45, .1 + q * .3); sh.rotation.x = .95 - w * .7;
        tl.forEach((q, i) => q.rotation.set(i ? .1 : -.6, sin(t * (2.2 + mv * 4) - i * .7) * (.20 + w * .1), 0)); } }; },
    bones: far => { const { g, b, mats, put, lod } = begin('bones', far), u = put(put(group(b, 0, .98, 0), 'ribs'), 'coat'), h = put(group(u, 0, .94, .02), 'skull'), jaw = put(group(h, 0, -.022, .005), 'jaw'), aR = put(group(u, -.36, .64, 0), 'arm', true), aL = put(group(u, .36, .64, 0), 'arm'); put(group(aR, 0, -.705, .05), 'sword'); const sh = put(group(aL, .03, -.56, .13), 'shield'), L = [-.11, .11].map(x => put(group(b, x, .95, 0), 'leg', x < 0));
      return { g, b, mats, anim(t, w, mv, x) { lod(); // loose, rattling walk that suddenly snaps tight for the cut
        const s = sin(t * 9) * mv, q = x.rel, st = Math.max(w, q), rt = sin(t * 31) * .025 * (mv + w); L[0].rotation.x = s * .7 + st * .4; L[1].rotation.x = -s * .7 - st * .45; L[0].rotation.y = -.14; L[1].rotation.y = .14; b.position.y = abs(cos(t * 9)) * .07 * mv - st * .06; b.position.z = -w * .15 + q * .55; b.rotation.z = sin(t * 9) * .07 * mv + sin(t * 1.1) * .03;
        u.rotation.set(.08 - w * .2 + q * .45, w * -.9 + q * .95, sin(t * 3) * .05 + rt); h.rotation.set(-q * .2, w * .7 - q * .7 + sin(t * .8) * .3 * (1 - w) * (1 - mv), sin(t * 2.1) * .14 + rt * 2); jaw.rotation.x = .04 + abs(sin(t * 6)) * .12 + w * .3 + q * .2; aR.rotation.set(-.5 - w * 2.2 - q * .7, q * .55, -.15 - w * .55); aL.rotation.set(-1.05 + w * .5 + q * .6 + rt, -.35, .1 + q * .4); sh.rotation.x = 1.05 - w * .5; } }; },
    // The guardians live in dim caves, so their colours are drawn brighter
    // Rimehorn: every step shakes him, his breath lifts the whole mantle, and he brings both fists down
    horns: () => { const { g, b, mats, put } = begin('rimehorn'); mats[0].color.setScalar(1.4); const hip = put(group(b, 0, 2.3, 0), 'hips'), t1 = put(group(hip, 0, .2, 0), 'torso'), h = put(group(t1, 0, 2.25, .75), 'head'), jaw = put(group(h, 0, -.25, .3), 'jaw');
      const ar = [-1, 1].map(q => { const a = put(group(t1, q * 1.45, 1.75, .05), 'arm', q < 0); return [a, put(group(a, q * .4, -1.3, -.05), 'fore', q < 0)]; }), lg = [-1, 1].map(q => { const l = put(group(hip, q * .62, .05, 0), 'thigh', q < 0); return [l, put(group(l, q * .1, -1.1, .12), 'shin', q < 0)]; }); let ws = 0;
      return { g, b, mats, anim(t, w, mv, x = {}) { const q = x.rel || 0, ch = x.ch ? 1 : 0, go = Math.max(mv, ch), p = t * (ch ? 9 : 4), br = sin(t * 1.5), st = Math.max(w, q); ws += (w - ws) * .25;
        hip.position.y = 2.3 + br * .025 - abs(sin(p)) * .10 * go - st * .16 - ch * .15; hip.position.z = -w * .25 + q * .45; hip.rotation.set(ch * .35, sin(p) * .10 * go, cos(p) * .045 * go);
        t1.rotation.set(.10 + br * .022 - w * .34 + q * .62 + ch * .30, -sin(p) * .14 * go + sin(t * .6) * .05 * (1 - go), 0); h.rotation.set(-.08 + br * .03 + w * .28 - q * .35 - ch * .1 + sin(t * .9) * .03, sin(t * .7) * .22 * (1 - st) * (1 - go), sin(t * .53) * .05); jaw.rotation.x = .05 + w * .42 + q * .2 + (br + 1) * .025 + ch * .3;
        ar.forEach(([a, f], i) => { const k = i ? 1 : -1, s = sin(p + (i ? 0 : Math.PI)); a.rotation.set(-.10 + s * .42 * go - w * 2.35 - q * .55 + ch * .5, 0, k * (.13 + br * .02 + w * .26)); f.rotation.set(-.42 - abs(s) * .25 * go - w * .55 + q * .30 - ch * .4, -k * .2, 0); });
        lg.forEach(([l, c], i) => { const s = sin(p + (i ? Math.PI : 0)); l.rotation.set(-s * .46 * go - .10 - st * .22 - hip.rotation.x * .9, (i ? 1 : -1) * .14, 0); c.rotation.x = .16 + Math.max(0, s) * .55 * go + st * .34; }); } }; },
    // The Unraveller floats. Her lower hands never stop weaving, the wheel behind her turns, and every ribbon has a mind of its own
    crown: () => { const { g, b, mats, put } = begin('unraveller'); mats[0].color.setScalar(1.8); const fl = group(b), robe = put(group(fl, 0, 2.6, 0), 'robe'), t1 = put(group(fl, 0, 2.9, 0), 'torso'), h = put(group(t1, 0, 1.95, .2), 'head'), halo = put(group(t1, 0, 2.25, -.35), 'halo');
      const ar = [-1, 1].map(q => { const a = put(group(t1, q * .78, 1.4, 0), 'arm', q < 0); return [a, put(group(a, q * .57, -1.05, .05), 'fore', q < 0)]; }), low = [-1, 1].map(q => put(group(t1, q * .5, .82, .1), 'low', q < 0)), cut = put(group(ar[0][1], -.02, -1.12, .18), 'shears'); cut.rotation.x = -.75;
      const rib = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 6.283 + .3, r = group(robe, sin(a) * .55, .3, cos(a) * .5); r.userData.a = a; return put(r, 'strip', i % 2 > 0); });
      return { g, b, mats, anim(t, w, mv, x = {}) { const q = x.rel || 0, ch = x.ch ? 1 : 0, go = Math.max(mv, ch), br = sin(t * 1.1);
        fl.position.y = .42 + br * .16 + w * .45 - q * .35; fl.rotation.set(.05 * br * .5 + go * .22 - w * .14 + q * .2, 0, sin(t * .7) * .035); robe.rotation.set(-go * .26 + sin(t * 1.3) * .03, sin(t * .5) * .08, 0); robe.scale.set(1 + br * .02 + w * .06, 1, 1 + br * .02 + w * .06);
        t1.rotation.set(-w * .12 + q * .28, sin(t * .6) * .10 * (1 - w) + q * .25, 0); h.rotation.set(.08 + br * .03 - w * .2, sin(t * .8) * .2 * (1 - w), sin(t * .45) * .09 + w * .1); halo.rotation.z = t * (.14 + w * 1.6); halo.scale.setScalar(1 + w * .18 + sin(t * 2.2) * .012);
        ar.forEach(([a, f], i) => { const k = i ? 1 : -1, s = sin(t * .9 + i * 1.7); a.rotation.set(-.28 + s * .10 - w * 1.5 - q * 1.1 - ch * .3, 0, k * (.24 + s * .05 + w * .95 - q * .15)); f.rotation.set(-.75 - s * .16 + w * .35 + q * .55, -k * (.25 - w * .2), k * .06); }); low.forEach((a, i) => { a.rotation.set(sin(t * 3.1 + i * 2.4) * .12 - w * .3, cos(t * 2.7 + i * 1.9) * .15, 0); });
        rib.forEach((r, i) => { const a = r.userData.a; r.rotation.set(cos(a) * (-.30 - w * .5 - br * .04) + sin(t * 1.4 + i * 1.3) * .09 + go * .35, 0, sin(a) * (.30 + w * .5 + br * .04) + cos(t * 1.1 + i * 2.1) * .09); }); } }; },
  };
  const NAMES = { horns: 'rimehorn', crown: 'unraveller' }, has = t => !!DATA[NAMES[t] || t];
  return { has, part, mats, hang, make: (t, far) => RIG[t](far), from: f => { eye = f; } };
})();
