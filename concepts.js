(() => {
const { T, sculpt, S_M, ball, rbox, hero, ren } = dbg, vc = S_M(0xffffff, { vertexColors: true, side: T.DoubleSide });
let n = 0; const lerp = (a, b, t) => a + (b - a) * t;
const mk = (p, f) => { const o = new T.Mesh(sculpt('cx' + Math.random() + n++, f), vc); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const put = (p, g, c, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, o) => { const m = new T.Mesh(g, S_M(c, o)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
const glowM = c => ({ emissive: c, emissiveIntensity: .9 });
const TR = [[.85, 0, .38, .32], [1.05, .05, .5, .45], [1.3, .08, .55, .5], [1.6, .04, .61, .43], [1.85, -.02, .56, .36], [2.02, -.02, .32, .27], [2.14, .05, .22, .22]];
const surf = (a, y) => { let i = 0; while (i < TR.length - 2 && TR[i + 1][0] < y) i++; const t = (y - TR[i][0]) / (TR[i + 1][0] - TR[i][0]), q = k => lerp(TR[i][k], TR[i + 1][k], t); return [Math.sin(a) * q(2) * 1.01, y, q(1) + Math.cos(a) * q(3) * 1.01]; };
const brute = (p, c, lt, hands, hoof) => mk(p, ({ loft, ell }) => {
  loft(TR.map(r => [0, r[0], r[1], r[2], r[3]]), c, lt, 32, 5);
  [-1, 1].forEach(q => {
    ell(q * .25, 1.68, .31, .28, .18, .16, lt); ell(q * .6, 1.86, -.01, .27, .25, .26, c); ell(q * .3, 2.0, -.04, .28, .15, .2, c);
    const h = hands[q < 0 ? 0 : 1], e = [q * .92, 1.38, .02];
    loft([[q * .62, 1.86, 0, .19, .2], [q * .8, 1.6, 0, .21, .22], [...e, .15, .155], [lerp(e[0], h[0], .35), lerp(e[1], h[1], .35), lerp(e[2], h[2], .35), .185, .185], [lerp(e[0], h[0], .85), lerp(e[1], h[1], .85), lerp(e[2], h[2], .85), .115, .115], [...h, .1, .1]], c, lt, 18, 4);
    ell(h[0], h[1] - .02, h[2] + .04, .15, .14, .15, c); for (let k = 0; k < 4; k++) ell(h[0] - .09 + k * .06, h[1] - .03, h[2] + .16, .037, .085, .055, lt); ell(h[0] - q * .13, h[1] + .02, h[2] + .1, .045, .05, .09, lt);
    loft([[q * .22, 1, 0, .25, .28], [q * .29, .78, .05, .25, .27], [q * .34, .5, .08, .165, .18], [q * .35, .3, -.02, .16, .17], [q * .35, .1, 0, .12, .14]], c, lt, 18, 4);
    if (hoof) { [-1, 1].forEach(k => loft([[q * .35 + k * .075, .16, .0, .08, .13], [q * .35 + k * .08, .08, .05, .095, .17], [q * .35 + k * .085, 0, .07, .1, .2]], 0x2b2326, 0x2b2326, 14)); }
    else { loft([[q * .35, .1, -.17, .08, .07], [q * .35, .1, 0, .15, .12], [q * .36, .07, .2, .17, .08], [q * .36, .05, .3, .14, .05]], c, lt, 16); for (let k = 0; k < 4; k++) { ell(q * .36 - .12 + k * .08, .05, .33, .048, .045, .08, lt); ell(q * .36 - .12 + k * .08, .06, .4, .03, .025, .03, 0x3a2c2a); } }
  });
});
const ring = (p, y, w, d, z, c, r, k) => { for (let i = 0; i < k; i++) { const a = i / k * 6.283; put(p, sculptRing(), c, Math.sin(a) * w, y, z + Math.cos(a) * d, r, r, r * 1.2, i % 2 ? 1.57 : .3, a, 0); } };
const sculptRing = (g => () => g)(new T.TorusGeometry(1, .28, 10, 20));
const tatters = (f, k, x0, x1, y, z, len, col, out) => { for (let i = 0; i < k; i++) { const t = i / (k - 1), x = lerp(x0, x1, t), l = len * (.78 + .22 * Math.sin(i * 2.3)); f.loft([[x * .8, y, z, .03, .015], [x * .9, y - l * .1, z + out * .15, Math.abs(x1 - x0) / k * .72, .022], [x * 1.05, y - l * .6, z + out * .75, Math.abs(x1 - x0) / k * .74, .02], [x * 1.12, y - l, z + out, .02, .008]], col[i % col.length], col[i % col.length], 10); } };

const tusk = p => { // 1. the Red Tusk King
  const c = 0x9e2420, lt = 0xc24a38, iron = 0x4a4d55, bk = 0x1f1a1f; brute(p, c, lt, [[-1.02, 1.0, .42], [1.0, .98, .4]], true);
  const h = new T.Group(); h.position.set(0, 2.14, .3); h.scale.setScalar(1.12); h.rotation.x = .12; p.add(h);
  mk(h, ({ loft, ell, lock }) => {
    loft([[0, 0, -.35, .28, .3], [0, .05, -.05, .33, .33], [0, -.02, .22, .27, .26], [0, -.12, .5, .185, .18], [0, -.16, .74, .165, .155], [0, -.165, .82, .165, .155]], c, lt, 24, 5); ell(0, -.155, .82, .18, .165, .05, 0x6e3a38); [-1, 1].forEach(q => ell(q * .065, -.14, .868, .032, .046, .015, bk));
    loft([[0, -.2, -.05, .2, .13], [0, -.31, .3, .16, .085], [0, -.33, .62, .11, .06], [0, -.31, .72, .05, .04]], c, lt);
    [-1, 1].forEach(q => { loft([[q * .27, .2, -.05, .05, .05], [q * .2, .2, .16, .07, .05], [q * .1, .1, .32, .03, .03]], c, c, 12); loft([[q * .24, .2, -.2, .06, .05], [q * .38, .32, -.24, .12, .045], [q * .5, .42, -.2, .08, .03], [q * .58, .46, -.14, .01, .01]], c, 0x6e3a38); });
    loft([[.13, -.28, .56, .065, .065], [.28, -.25, .68, .06, .06], [.38, -.08, .74, .05, .05], [.38, .06, .73, .042, .042]], 0xf4e4c2, 0xf4e4c2, 14); loft([[.385, .03, .735, .055, .055], [.375, .12, .725, .05, .05], [.35, .26, .7, .004, .004]], iron, 0x7d828c, 14);
    loft([[-.13, -.28, .56, .065, .065], [-.28, -.25, .68, .06, .06], [-.36, -.13, .73, .052, .052], [-.375, -.07, .735, .035, .03]], 0xf4e4c2, 0xf4e4c2, 14);
    for (let i = 0; i < 36; i++) { const t = i / 35, q = Math.sin(i * 2.4); lock(q * .1, .42 - t * .06 - Math.abs(q) * .03, .16 - t * .6, q * .6, 1, -.55 - (i % 3) * .3, .24 + (i * 7 % 5) * .05, .055, bk, 0x5a3030); }
  });
  [-1, 1].forEach(q => put(h, ball(), 0xffb52e, q * .205, .12, .24, .045, .035, .05, 0, 0, 0, glowM(0xff8a1e)));
  mk(p, f => { for (let i = 0; i < 40; i++) { const t = i / 39, q = i % 5 - 2; f.lock(q * .13, 2.12 - t * .35, -.22 - t * .13, q * .3, .3, -1, .3, .07, bk, 0x4a2a2a); } tatters(f, 9, -.62, .62, 1.98, -.3, 1.75, [0xb98a2e, 0xa3772a, 0x3c4a63], -.35); tatters(f, 6, -.4, .4, 1.04, .42, .62, [0x3a2a26, 0x4a352e], .1); tatters(f, 6, -.42, .42, 1.04, -.36, .62, [0x3a2a26, 0x4a352e], -.1);
    [-1, 1].forEach(q => f.loft([[q * .97, 1.24, .17, .17, .17], [q * .99, 1.12, .28, .165, .165], [q * 1.0, 1.05, .34, .14, .14]], iron, 0x6b6f7a, 18)); });
  ring(p, 1.04, .53, .47, .05, 0x7d828c, .062, 26); [-.5, .5].forEach(x => put(p, ball(), 0xb98a2e, x, 2.05, -.12, .1, .1, .06));
  const m = new T.Group(); m.position.set(-1.03, 1.0, .5); m.rotation.set(.1, 0, .1); p.add(m); mk(m, ({ loft }) => { loft([[0, -.75, 0, .05, .05], [0, 1.15, 0, .055, .055]], 0x5a3d2b, 0x6e4c35, 14); loft([[0, -.8, 0, .075, .075], [0, -.7, 0, .07, .07]], iron); loft([[0, -.25, 0, .066, .066], [0, .25, 0, .066, .066]], 0x2f2624); });
  // crescent war axe: dark iron head, bright edge, tusk spike on the back
  const plate = (pts, d, c, z = 0) => { const q = new T.Shape(); q.moveTo(...pts[0]); pts.slice(1).forEach(a => a.length > 2 ? q.quadraticCurveTo(...a) : q.lineTo(...a)); const g = new T.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .025, bevelSegments: 3, curveSegments: 20 }).translate(0, 0, -d / 2); return put(m, g, c, 0, .98, z, 1, 1, 1); };
  plate([[.02, .2], [-.25, .2, -.5, .6], [-.8, .05, -.5, -.5], [-.25, -.16, .02, -.2]], .09, iron);
  plate([[-.5, .6], [-.8, .05, -.5, -.5], [-.56, -.6], [-1.08, .05, -.56, .7]], .035, 0xc3c8d0);
  plate([[-.14, .1], [-.42, .1, -.5, .28], [-.62, .05, -.5, -.2], [-.42, -.06, -.14, -.08]], .125, 0x8e3a2c);
  mk(m, ({ loft, ell }) => { loft([[.03, .98, 0, .13, .11], [.2, 1.0, 0, .1, .09], [.4, 1.09, 0, .065, .06], [.54, 1.25, 0, .005, .005]], 0xf4e4c2, 0xd9c39a, 16, 4); [.76, 1.2].forEach(y => loft([[0, y - .05, 0, .085, .085], [0, y, 0, .1, .1], [0, y + .05, 0, .085, .085]], 0xb98a2e, 0xd9b05a, 20)); ell(0, 1.28, 0, .075, .1, .075, iron, 0x7d828c); });
  // war-helm: riveted bowl, brass rim, nose guard and cheek plates; ears and mane pass through
  mk(h, ({ loft, ell }) => {
    loft([[0, .02, -.44, .12, .14], [0, .03, -.36, .315, .335], [0, .07, -.12, .372, .372], [0, .06, .06, .352, .352], [0, .055, .09, .345, .345]], iron, 0x6b6f7a, 32, 5);
    loft([[0, .055, .06, .35, .35], [0, .05, .09, .372, .372], [0, .045, .12, .35, .35]], 0xb98a2e, 0xd9b05a, 32, 4);
    loft([[0, .43, -.05, .05, .03], [0, .39, .12, .06, .035], [0, .265, .26, .055, .035], [0, .1, .47, .065, .03], [0, .06, .53, .02, .015]], iron, 0x8a8f99, 14, 4);
    [-1, 1].forEach(q => { loft([[q * .33, .02, .07, .035, .1], [q * .3, -.1, .16, .035, .12], [q * .25, -.22, .22, .03, .07], [q * .22, -.29, .24, .01, .01]], iron, 0x8a8f99, 14, 4); for (let k = 0; k < 4; k++) { const a = .5 + k * .42; ell(q * Math.sin(a) * .375, .05 + Math.cos(a) * .375, .09, .024, .024, .03, 0xe8c66a); } });
  });
};
const ogre = p => { // 2. the Ember Ogre
  const c = 0xa03a26, lt = 0xc75f3e, iron = 0x4d5058, hot = 0xff9a2e; brute(p, c, lt, [[-1.02, .98, .38], [1.02, 1.02, .42]], false);
  const h = new T.Group(); h.position.set(0, 2.24, .16); h.scale.setScalar(1.15); p.add(h);
  mk(h, ({ loft, ell }) => {
    loft([[0, -.1, 0, .2, .2], [0, .02, .02, .27, .26], [0, .18, 0, .255, .26], [0, .32, -.03, .17, .18], [0, .38, -.04, .03, .03]], c, lt, 24, 4); loft([[0, -.06, .02, .26, .12], [0, -.11, .2, .25, .11], [0, -.1, .34, .17, .085], [0, -.09, .39, .06, .05]], c, lt, 20); ell(0, .06, .29, .075, .06, .075, lt); loft([[-.22, .16, .15, .04, .04], [-.1, .165, .27, .05, .045], [0, .135, .3, .045, .04], [.1, .165, .27, .05, .045], [.22, .16, .15, .04, .04]], c, c, 12); loft([[-.17, -.02, .24, .012, .012], [0, -.035, .345, .014, .014], [.17, -.02, .24, .012, .012]], 0x3a1614, 0x3a1614, 8);
    [-1, 1].forEach(q => { loft([[q * .12, -.05, .33, .035, .035], [q * .135, .04, .355, .03, .03], [q * .13, .13, .345, .003, .003]], 0xf4e4c2, 0xf4e4c2, 10); loft([[q * .25, .08, .0, .04, .05], [q * .36, .11, -.04, .065, .025], [q * .47, .14, -.07, .006, .006]], c, lt, 12);
      const s = []; for (let i = 0; i < 13; i++) { const t = i / 12, a = -.6 + t * 5.4, r = .24 - t * .11; s.push([q * (.15 + t * .36), .07 + Math.cos(a) * r, -.1 - Math.sin(a) * r, .085 * (1 - t) + .008, .085 * (1 - t) + .008]); } loft(s, 0x4a3b34, 0x8a7360, 14, 3); });
  });
  [-1, 1].forEach(q => put(h, ball(), 0xffd04a, q * .1, .105, .272, .034, .024, .03, 0, 0, 0, glowM(hot)));
  const cracks = [[[-.5, 1.75], [-.3, 1.58], [-.36, 1.42], [-.1, 1.3], [-.16, 1.15]], [[-.3, 1.58], [-.05, 1.54], [.1, 1.42]], [[.55, 1.8], [.42, 1.62], [.55, 1.46], [.38, 1.3], [.48, 1.14]], [[.42, 1.62], [.2, 1.6]], [[-.95, 1.6], [-.8, 1.4], [-.95, 1.2]], [[.95, 1.5], [.82, 1.32], [.95, 1.12]]];
  const g = new T.Mesh(sculpt('crk' + n++, ({ loft }) => cracks.forEach(k => loft(k.map((q, i) => { const s = surf(q[0], q[1]), pec = Math.abs(q[0]) < .75 && q[1] > 1.5 ? .075 : .0, w = i === k.length - 1 ? .004 : .02; return [s[0], s[1], s[2] + pec, w, w]; }), hot, hot, 8, 4))), S_M(hot, glowM(hot))); p.add(g);
  mk(p, f => { tatters(f, 9, -.5, .5, 1.05, .4, .6, [0x6b4a33, 0x56392a], .12); tatters(f, 9, -.5, .5, 1.05, -.34, .62, [0x6b4a33, 0x56392a], -.1); f.loft([[0, .98, .05, .5, .44], [0, 1.04, .05, .53, .48], [0, 1.1, .055, .52, .47]], 0x3a2a24, 0x4a352c, 30); f.ell(0, 1.03, .52, .13, .11, .04, iron, 0x7d828c);
    f.loft([[.44, 2.2, -.02, .06, .2], [.62, 2.17, 0, .13, .34], [.86, 2.0, 0, .13, .36], [1.0, 1.74, 0, .06, .3]], iron, 0x7d828c, 22, 4); [[.55, 2.28, .1], [.76, 2.2, .1], [.93, 2.02, .1]].forEach((s, i) => f.loft([[s[0], s[1], s[2], .07, .07], [s[0] + .06 + i * .04, s[1] + .14 - i * .03, s[2], .045, .045], [s[0] + .12 + i * .07, s[1] + .3 - i * .08, s[2], .003, .003]], 0xc9ccd2, 0x7d828c, 12)); });
  const m = new T.Group(); m.position.set(-1.02, .98, .46); m.rotation.set(2.0, 0, .28); p.add(m); mk(m, ({ loft, ell }) => { loft([[0, -.32, 0, .07, .07], [0, .1, 0, .075, .075], [0, .5, .01, .13, .12], [0, .95, 0, .21, .2], [0, 1.25, .01, .24, .23], [0, 1.42, 0, .2, .2], [0, 1.45, 0, .12, .12]], 0x4a3425, 0x6e5038, 16, 4); [.62, 1.0, 1.28].forEach((y, i) => { const r = [.165, .235, .255][i]; loft([[0, y - .05, 0, r, r * .96], [0, y, 0, r + .012, r], [0, y + .05, 0, r, r * .96]], iron, 0x7d828c, 22); for (let k = 0; k < 8; k++) { const a = k * .785; ell(Math.sin(a) * r, y, Math.cos(a) * r, .035, .035, .035, 0xc9ccd2); } }); });
};
const gate = p => { // 3. the Gatebreaker
  const c = 0xb02a24, lt = 0xcf5a42, iron = 0x54575f, il = 0x8a8f99, wd = 0x6e4c33; brute(p, c, lt, [[-1.04, 1.0, .36], [.86, 1.12, .55]], true);
  const h = new T.Group(); h.position.set(0, 2.14, .3); h.rotation.x = .22; h.scale.setScalar(1.12); p.add(h);
  mk(h, ({ loft, ell, lock }) => {
    loft([[0, 0, -.3, .25, .28], [0, .09, -.05, .28, .28], [0, .06, .16, .235, .235], [0, -.03, .38, .165, .18], [0, -.08, .56, .175, .165], [0, -.09, .66, .14, .13], [0, -.09, .69, .06, .06]], c, lt, 24, 5); ell(0, -.05, .635, .165, .1, .07, 0x3c2526); [-1, 1].forEach(q => ell(q * .075, -.05, .695, .032, .028, .018, 0x120c0d)); loft([[0, -.17, 0, .15, .1], [0, -.23, .3, .12, .065], [0, -.23, .54, .1, .05], [0, -.21, .6, .03, .03]], c, lt);
    [-1, 1].forEach(q => { loft([[q * .27, .17, .0, .04, .04], [q * .2, .21, .14, .06, .045], [q * .11, .13, .27, .03, .03]], c, c, 12); loft([[q * .26, .12, -.12, .05, .05], [q * .4, .08, -.15, .09, .035], [q * .55, .02, -.14, .008, .008]], c, 0x7a3a36, 12); loft([[q * .16, .27, -.06, .1, .1], [q * .38, .33, -.05, .1, .1], [q * .6, .42, .03, .075, .075], [q * .7, .62, .1, .042, .042], [q * .68, .8, .14, .003, .003]], 0xe8d8b8, 0xb59e7c, 16, 4); });
    for (let i = 0; i < 26; i++) lock((i % 5 - 2) * .055, .33, .06 - (i / 5 | 0) * .07, (i % 5 - 2) * .3, .5, i < 10 ? .8 : -.6, .17, .045, 0x3a1a1a, 0x5c2a26); [[.05, .3], [.09, .42], [.13, .5]].forEach(s => loft([[-.13 + s[0], .16 - s[1] * .28, s[1] - .03, .01, .01], [-.02 + s[0], .23 - s[1] * .36, s[1], .012, .012], [.05 + s[0], .16 - s[1] * .3, s[1] + .04, .003, .003]], 0xe9a08c, 0xe9a08c, 6));
  });
  put(h, sculptRing(), 0xb98a2e, 0, -.2, .69, .075, .085, .05); [-1, 1].forEach(q => put(h, ball(), 0xffe08a, q * .185, .12, .19, .036, .028, .04, 0, 0, 0, glowM(0xffb52e)));
  mk(p, f => { // broken yoke, breastplate, kilt, greaves
    f.loft([[-1.12, 2.1, -.24, .02, .02], [-1.05, 2.12, -.24, .1, .11], [-.4, 2.28, -.26, .12, .13], [0, 2.22, -.28, .12, .13], [.4, 2.28, -.26, .12, .13], [.66, 2.22, -.25, .11, .12], [.72, 2.2, -.25, .07, .09]], wd, 0x8f6747, 18, 4); [[.72, 2.26, .12], [.72, 2.18, .2], [.72, 2.13, .1]].forEach(s => f.loft([[s[0] - .06, s[1], -.25, .035, .035], [s[0] + s[2], s[1] - .02, -.25, .002, .002]], 0xc09a6c, 0xc09a6c, 8)); [-.85, -.42, .42].forEach(x => f.loft([[x - .055, 2.2 + (Math.abs(x) < .5 ? .075 : -.03), -.25, .135, .145], [x + .055, 2.2 + (Math.abs(x) < .5 ? .075 : -.02), -.25, .135, .145]], iron, il, 20));
    f.loft([[0, 1.02, .05, .53, .48], [0, 1.12, .06, .55, .51], [0, 1.2, .07, .56, .52]], iron, il, 32); f.loft([[-.42, 1.9, .2, .1, .03], [-.2, 1.6, .47, .1, .03], [.1, 1.36, .57, .1, .03], [.35, 1.18, .46, .1, .03]], iron, il, 14, 4); f.ell(-.04, 1.47, .57, .11, .11, .05, 0xb98a2e, 0xd9b05a); tatters(f, 7, -.44, .44, 1.06, .46, .62, [0x2f3f52, 0x3c5068], .1); tatters(f, 7, -.46, .46, 1.06, -.4, .62, [0x2f3f52, 0x3c5068], -.1);
    [-1, 1].forEach(q => f.loft([[q * .345, .52, .07, .19, .2], [q * .35, .36, 0, .18, .19], [q * .35, .2, 0, .15, .165]], iron, il, 20)); f.loft([[-.96, 1.25, .13, .19, .19], [-1.0, 1.12, .25, .185, .185], [-1.02, 1.05, .31, .15, .15]], iron, il, 18); });
  const d = new T.Group(); d.position.set(.92, 1.02, .82); d.rotation.set(-.04, .16, -.07); p.add(d); const pl = [1.6, 1.86, 1.96, 1.86, 1.6]; pl.forEach((l, i) => put(d, rbox(), i % 2 ? 0x7d583c : wd, (i - 2) * .2, l / 2 - .92, 0, .215, l, .15)); [-.55, .1, .62].forEach(y => put(d, rbox(), iron, 0, y, .055, 1.06, .13, .12)); for (const y of [-.55, .1, .62]) for (let i = 0; i < 5; i++) put(d, ball(), 0xb8bcc5, (i - 2) * .2, y, .125, .035, .035, .03); put(d, sculptRing(), 0xb98a2e, .26, -.2, .14, .11, .11, .07); [-.6, .66].forEach(y => put(d, rbox(), il, -.56, y, 0, .14, .22, .2));
};
const S = new T.Scene(), C = new T.PerspectiveCamera(32, innerWidth / innerHeight, .1, 100), R = ren.render.bind(ren); S.background = new T.Color(0xf3dfb8); S.add(new T.HemisphereLight(0xfff4e0, 0x9a6f52, .3));
const k = new T.DirectionalLight(0xfff0d8, .62); k.position.set(-4, 8, 7); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -7, right: 7, top: 7, bottom: -4 }); k.shadow.normalBias = .03; S.add(k); const rim = new T.DirectionalLight(0x9fd6e8, .3); rim.position.set(5, 5, -6); S.add(rim);
const fl = new T.Mesh(new T.CircleGeometry(30, 48), new T.MeshLambertMaterial({ color: 0xe9cf9f })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl); S.fog = new T.Fog(0xf3dfb8, 13, 30);
const bs = [tusk, ogre, gate].map(f => { const g = new T.Group(); f(g); g.scale.setScalar(2.05); S.add(g); return g; }); S.add(hero.g); hero.g.position.set(3.1, 0, 1.3); hero.g.rotation.y = -.35; hero.pose(0, 0);
document.querySelectorAll('#hud,#panel,#title,#touch').forEach(e => e.style.display = 'none'); const L = document.createElement('div'); L.style.cssText = 'position:fixed;left:36px;top:26px;font:46px Gabriela,serif;color:#5a1f1a'; document.body.append(L);
ren.render = () => { hero.g.visible = true; hero.g.position.set(3.3, 0, 1.4); hero.g.rotation.set(0, -.35, 0); R(S, C); };
window.concept = i => { bs.forEach((g, j) => { g.visible = i === j; g.rotation.y = -.28; }); L.textContent = ['The Red Tusk King', 'The Ember Ogre', 'The Gatebreaker'][i]; C.aspect = innerWidth / innerHeight; C.updateProjectionMatrix(); C.position.set(.4, 3.4, 13.6); C.lookAt(.45, 2.75, 0); ren.render(); return innerWidth; };
})();
