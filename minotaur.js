// Builds the painted, skinned minotaur from MINOTAUR_DATA. Faces +z, hooves at y = 0, about 2.9 units to the horn tips before scaling.
// A pose says where the hammer, the hooves and the body are; the arms and legs are then solved to reach them, so both fists stay on the haft.
// Returns { g, b, mats, anim(t, w, mv), pose(name), attack(t, move, u) }, the same shape as the other Skyloom bosses.
function makeMinotaur(THREE, DATA) {
  const { meta, bin } = DATA, raw = Uint8Array.from(atob(bin), c => c.charCodeAt(0)).buffer, J = meta.at, V3 = THREE.Vector3, Q4 = THREE.Quaternion;
  const V = a => new V3(a[0], a[1], a[2]), mir = a => [-a[0], a[1], a[2]], cl = x => Math.max(0, Math.min(1, x)), wait = [];
  const tex = (src, srgb) => { const t = new THREE.Texture(), i = new Image(); t.flipY = false; t.anisotropy = 16; if (srgb) t.encoding = THREE.sRGBEncoding; wait.push(new Promise(r => { i.onload = () => { t.image = i; t.needsUpdate = true; r(); }; })); i.src = src; return t; };
  const map = tex(DATA.tex, true), aux = tex(DATA.aux), glow = { value: 1 }, blaze = { value: 0 };
  // aux: red is metal, green is height, blue glows
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: aux, bumpScale: .012, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    s.uniforms.uGlow = glow; s.uniforms.uBlaze = blaze;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow, uBlaze;').replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replace(/\)\.x/g, ').y'))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nvec4 ax = texture2D(bumpMap, vUv); roughnessFactor = mix(.95, .36, ax.r); metalnessFactor = ax.r * .25;')
      .replace('#include <output_fragment>', `vec3 vd = normalize(vViewPosition), rf = reflect(-vd, normal); float up = rf.y * .5 + .5, nv = max(dot(normal, vd), 0.);
        vec3 sky = mix(vec3(.10, .09, .08), vec3(.42, .56, .72), smoothstep(.35, .95, up)); sky += vec3(1., 1.03, 1.08) * smoothstep(.80, .97, dot(rf, normalize(vec3(-.35, .62, .70)))) * 1.1 + vec3(.5, .65, .85) * smoothstep(.86, .98, dot(rf, normalize(vec3(.85, .35, .1)))) * .8;
        outgoingLight += sky * ax.r * (.10 + diffuseColor.rgb * 1.7) * .6; float rim = pow(1. - nv, 3.2); outgoingLight += (diffuseColor.rgb * .8 + .004) * vec3(.62, .82, 1.05) * rim * (.45 + .4 * normal.y);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(2.1, 1.7, 1.4) * (uGlow + uBlaze), ax.b);
        #include <output_fragment>`);
  };
  const geo = k => {
    const e = meta.groups[k], n = e.n, o = e.o, g = new THREE.BufferGeometry(), q = new Uint16Array(raw, o[0], n * 3), p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = q[i] / 65535 * e.s + e.lo[i % 3];
    const at = (name, A, i, sz, nm) => g.setAttribute(name, new THREE.BufferAttribute(new A(raw, o[i], n * sz), sz, nm)); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); at('normal', Int8Array, 1, 3, true); at('uv', Uint16Array, 2, 2, true); at('skinIndex', Uint8Array, 3, 4, false); at('skinWeight', Uint8Array, 4, 4, true); g.setIndex(new THREE.BufferAttribute(new Uint32Array(raw, o[5], e.i), 1)); return g;
  };
  // skeleton: every bone starts unrotated
  const NM = meta.bones, at = { hips: [0, 1.27, 0], spine: [0, 1.42, -.04], chest: [0, 1.66, -.06], neck: [0, 2.12, .05], head: [0, 2.32, .34], jaw: [0, 2.27, .46], armL: J.SH, foreL: J.EL, handL: J.WR, padL: J.PC, thighL: J.HP, shinL: J.KN, cannL: J.HK, hoofL: J.FT, skF: [0, 1.28, .30], skF2: [0, .92, .34], skB: [0, 1.28, -.28], skB2: [0, .95, -.34], cp0: [0, 2.05, -.46], cp1: [0, 1.72, -.58], cp2: [0, 1.38, -.64], cp3: [0, 1.04, -.66] };
  const up = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', skF: 'hips', skF2: 'skF', skB: 'hips', skB2: 'skB', cp0: 'chest', cp1: 'cp0', cp2: 'cp1', cp3: 'cp2' };
  for (const s of 'LR') Object.assign(up, { ['arm' + s]: 'chest', ['pad' + s]: 'chest', ['fore' + s]: 'arm' + s, ['hand' + s]: 'fore' + s, ['thigh' + s]: 'hips', ['shin' + s]: 'thigh' + s, ['cann' + s]: 'shin' + s, ['hoof' + s]: 'cann' + s });
  for (const k of ['arm', 'fore', 'hand', 'pad', 'thigh', 'shin', 'cann', 'hoof']) at[k + 'R'] = mir(at[k + 'L']);
  const B = {}, R = {}; NM.forEach(k => { B[k] = new THREE.Bone(); B[k].name = k; R[k] = V(at[k]); }); NM.forEach(k => { B[k].position.copy(R[k]); if (up[k]) { B[k].position.sub(R[up[k]]); B[up[k]].add(B[k]); } });
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b); b.add(B.hips); B.hips.updateMatrixWorld(true);
  const body = new THREE.SkinnedMesh(geo(0), mat); body.frustumCulled = false; body.castShadow = body.receiveShadow = true; b.add(body); body.bind(new THREE.Skeleton(NM.map(k => B[k])), new THREE.Matrix4());
  const hammer = new THREE.Mesh(geo(1), mat); hammer.frustumCulled = false; hammer.castShadow = hammer.receiveShadow = true; b.add(hammer);
  const mA = new THREE.Matrix4(), basis = (x, z) => { const X = x.clone().normalize(), Z = z.clone().addScaledVector(X, -z.dot(X)).normalize(), Y = new V3().crossVectors(Z, X); return new Q4().setFromRotationMatrix(mA.makeBasis(X, Y, Z)); };
  const F = { L: V(J.f), R: V(mir(J.f)) }, G = { L: V(J.g), R: V(mir(J.g)) }, M = { L: V(J.m), R: V(mir(J.m)) }, HC = { L: V(J.HC), R: V(mir(J.HC)) }, inv = q => q.clone().invert();
  const GRIP = {}, HB = {}, AB = {}, FB = {}, TB = {}, SB = {}, NA = {}, NL = {}; for (const s of 'LR') {
    GRIP[s] = HC[s].clone().addScaledVector(F[s], .076).addScaledVector(M[s], -.024).sub(R['hand' + s]); HB[s] = inv(basis(F[s], G[s]));
    const u = R['fore' + s].clone().sub(R['arm' + s]), f = R['hand' + s].clone().sub(R['fore' + s]); NA[s] = new V3().crossVectors(u, f); AB[s] = inv(basis(u, NA[s])); FB[s] = inv(basis(f, NA[s]));
    const t = R['shin' + s].clone().sub(R['thigh' + s]), h = R['cann' + s].clone().sub(R['shin' + s]); NL[s] = new V3().crossVectors(t, h); TB[s] = inv(basis(t, NL[s])); SB[s] = inv(basis(h, NL[s]));
  }
  const len = (a, c) => R[a].distanceTo(R[c]), LA = len('armL', 'foreL'), LF = len('foreL', 'handL'), LT = len('thighL', 'shinL'), LS = len('shinL', 'cannL');
  const fk = (k, o = { p: new V3(), q: new Q4() }) => { const c = []; for (let n = k; n; n = up[n]) c.push(n); o.p.set(0, 0, 0); o.q.identity(); while (c.length) { const n = B[c.pop()]; o.p.add(n.position.clone().applyQuaternion(o.q)); o.q.multiply(n.quaternion); } return o; };
  const setQ = (k, q, pq) => B[k].quaternion.copy(inv(pq)).multiply(q);
  const reach = (S, T, a, c, pole) => { const d = T.clone().sub(S), D = d.length(), m = (a + c) * .996, l = Math.max(Math.abs(a - c) * 1.05 + .02, Math.min(m, D)); d.normalize(); const x = (l * l + a * a - c * c) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return { e: S.clone().addScaledVector(d, x).addScaledVector(p, h), t: S.clone().addScaledVector(d, l), over: D - l }; };

  /* poses: hip [x, y, z], turns [x, y, z] for hips/spine/chest/neck/head, jaw (0 is wide open, -.55 shut), right-hand grip point `gp`, haft direction `gd` towards the hammer head,
     `gu` where the ember side points, `lg` how far up the haft the left fist sits, `wl` 0 lets it go to `lh`, hooves [x, height, z, turn, tilt] */
  const base = { hip: [.12, 1.22, -.06], hr: [.06, -.10, 0], sp: [.10, -.08, .02], ch: [.12, -.10, .05], nk: [.08, -.16, 0], hd: [-.34, -.28, .08], jaw: .06, gp: [-.80, 1.10, .58], gd: [1, .20, .10], gu: [0, 1, .42], lg: 1.30, wl: 1, lh: [.9, 1.3, .5], hL: [.98, 0, -.12, .42, 0], hR: [-.66, 0, .18, -.30, 0] };
  const P = { guard: base, rest: { hip: [0, 1.27, 0], hr: [0, 0, 0], sp: [0, 0, 0], ch: [0, 0, 0], nk: [0, 0, 0], hd: [0, 0, 0], gp: [-1.29, 1.17, .2], gd: [0, .1, 1], wl: 0, lh: [1.25, 1.15, .2], hL: [.44, 0, 0, 0, 0], hR: [-.44, 0, 0, 0, 0] },
    stand: { hip: [0, 1.18, -.02], hr: [.04, 0, 0], sp: [.08, 0, 0], ch: [.12, -.05, .02], nk: [0, -.05, 0], hd: [-.12, -.1, 0], jaw: -.38, hL: [.50, 0, -.04, .25, 0], hR: [-.50, 0, .08, -.25, 0], gp: [-.72, 1.12, .60] },
    up: { hip: [.05, 1.18, -.12], hr: [-.12, 0, 0], sp: [-.16, 0, 0], ch: [-.18, .05, 0], nk: [.05, -.05, 0], hd: [-.02, -.05, 0], jaw: .06, gp: [-.80, 2.40, .36], gd: [.16, .80, -.58], gu: [1, 0, 0], lg: .62, wl: 0, lh: [.86, 1.72, .72] },
    down: { hip: [.05, .98, .08], hr: [.30, 0, 0], sp: [.30, .05, 0], ch: [.26, .10, 0], nk: [-.1, 0, 0], hd: [-.45, -.05, 0], jaw: .05, gp: [-.12, .98, .92], gd: [.06, -.36, 1], gu: [1, 0, 0], lg: .62, hR: [-.60, 0, .42, -.2, 0] },
    back: { hip: [.16, 1.06, -.12], hr: [.08, .35, 0], sp: [.12, .35, 0], ch: [.14, .45, 0], nk: [0, -.35, 0], hd: [-.15, -.55, 0], jaw: -.2, gp: [.18, 1.42, .62], gd: [.86, .10, -.62], lg: .62 },
    mid: { hip: [.04, 1.0, .06], hr: [.14, -.05, 0], sp: [.18, -.05, 0], ch: [.2, -.10, 0], nk: [-.05, 0, 0], hd: [-.25, .1, 0], jaw: .05, gp: [-.10, 1.18, .82], gd: [.25, -.10, 1], lg: .62 },
    wrap: { hip: [-.10, 1.04, .02], hr: [.12, -.45, 0], sp: [.14, -.40, 0], ch: [.14, -.45, 0], nk: [0, .35, 0], hd: [-.18, .55, 0], jaw: .05, gp: [-.62, 1.30, .28], gd: [-.92, .16, .30], lg: .62 },
    low: { hip: [.18, 1.0, -.16], hr: [.22, .4, 0], sp: [.22, .3, 0], ch: [.2, .4, .12], nk: [0, -.3, 0], hd: [-.3, -.5, 0], jaw: -.25, gp: [.22, 1.10, .60], gd: [.78, -.42, -.55], gu: [.3, .8, .4], lg: .62 },
    scoop: { hip: [.05, .95, .06], hr: [.26, 0, 0], sp: [.24, 0, 0], ch: [.24, 0, 0], nk: [-.05, 0, 0], hd: [-.4, 0, 0], jaw: -.1, gp: [-.05, 1.06, .82], gd: [.10, -.42, .95], gu: [1, 0, 0], lg: .62, hR: [-.60, 0, .40, -.2, 0] },
    high: { hip: [-.02, 1.20, .06], hr: [-.10, -.1, 0], sp: [-.12, -.15, 0], ch: [-.16, -.2, 0], nk: [.05, 0, 0], hd: [.02, .15, 0], jaw: .08, gp: [-.34, 1.86, .86], gd: [-.30, .92, .28], gu: [1, 0, 0], lg: .50, hR: [-.60, 0, .40, -.2, 0] },
    rear: { hip: [-.30, 1.26, -.14], hr: [-.18, 0, -.10], sp: [-.18, 0, -.05], ch: [-.20, -.10, 0], nk: [.05, 0, 0], hd: [-.30, 0, 0], jaw: .10, gp: [-.70, 1.60, .55], gd: [1, .62, .05], lg: 1.18, hL: [.52, .62, .34, .1, .5] },
    stomp: { hip: [.20, .92, .06], hr: [.30, .05, .05], sp: [.24, 0, 0], ch: [.2, -.1, 0], nk: [-.05, 0, 0], hd: [-.5, 0, 0], jaw: .10, gp: [-.66, 1.10, .70], gd: [1, .30, .10], lg: 1.25, hL: [.62, 0, .46, .2, 0] },
    paw: { hip: [0, 1.0, -.20], hr: [.42, 0, 0], sp: [.28, 0, 0], ch: [.22, 0, 0], nk: [.12, 0, 0], hd: [.42, 0, 0], jaw: -.45, gp: [-.86, 1.02, .22], gd: [1, .05, -.08], gu: [0, 1, 0], lg: 1.45, hL: [.56, 0, -.42, .2, 0], hR: [-.44, .16, .30, 0, .4] },
    paw2: { hip: [0, .97, -.24], hr: [.46, 0, 0], sp: [.28, 0, 0], ch: [.22, 0, 0], nk: [.12, 0, 0], hd: [.48, 0, 0], jaw: -.45, gp: [-.86, 1.0, .20], gd: [1, .05, -.08], gu: [0, 1, 0], lg: 1.45, hL: [.56, 0, -.42, .2, 0], hR: [-.44, .02, -.45, 0, .7] },
    runA: { hip: [0, 1.04, .10], hr: [.50, .08, 0], sp: [.28, 0, 0], ch: [.20, 0, 0], nk: [.10, 0, 0], hd: [.40, 0, 0], jaw: -.3, gp: [-.86, 1.05, .36], gd: [1, .05, -.10], lg: 1.45, hL: [.34, .04, .62, 0, -.1], hR: [-.34, .34, -.50, 0, .9] },
    runB: { hip: [0, 1.04, .10], hr: [.50, -.08, 0], sp: [.28, 0, 0], ch: [.20, 0, 0], nk: [.10, 0, 0], hd: [.40, 0, 0], jaw: -.3, gp: [-.86, 1.05, .36], gd: [1, .05, -.10], lg: 1.45, hL: [.34, .34, -.50, 0, .9], hR: [-.34, .04, .62, 0, -.1] },
    gore: { hip: [0, 1.16, .16], hr: [.05, 0, 0], sp: [-.05, 0, 0], ch: [-.18, 0, 0], nk: [-.25, 0, 0], hd: [-.45, 0, 0], jaw: .10, gp: [-.80, 1.10, .50], gd: [1, .10, -.05], lg: 1.4, hL: [.46, 0, .50, .1, 0], hR: [-.50, 0, -.35, -.1, 0] } };
  for (const k in P) P[k] = { ...base, ...P[k] };
  const aimQ = p => { const y = V(p.gd).normalize(), x = V(p.gu); x.addScaledVector(y, -x.dot(y)).normalize(); return new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new V3().crossVectors(x, y))); };
  const prep = p => ({ ...p, q: p.q || aimQ(p) }); for (const k in P) P[k] = prep(P[k]);
  const mix = (a, c, u) => { const o = { q: a.q.clone().slerp(c.q, u) }; for (const k in base) if (k !== 'gd' && k !== 'gu') o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => x + (c[k][i] - x) * u) : a[k] + (c[k] - a[k]) * u; return o; };
  const eu = new THREE.Euler(), UP = new V3(0, 1, 0), wind = { x: 0, z: 0 };
  let last = P.guard; const put = p => {
    last = p; B.hips.position.set(...p.hip); for (const [k, n] of [['hips', 'hr'], ['spine', 'sp'], ['chest', 'ch'], ['neck', 'nk'], ['head', 'hd']]) B[k].quaternion.setFromEuler(eu.set(p[n][0], p[n][1], p[n][2], 'YXZ')); B.jaw.rotation.set(p.jaw, 0, 0);
    // legs
    const H = fk('hips'); for (const s of 'LR') {
      const [x, y, z, yaw, tilt] = p['h' + s], sg = s === 'L' ? 1 : -1, qy = new Q4().setFromAxisAngle(UP, yaw), qt = new Q4().setFromAxisAngle(new V3(1, 0, 0), tilt), qh = qy.clone().multiply(qt), ft = new V3(x, y + at.hoofL[1], z), can = R['cann' + s].clone().sub(R['hoof' + s]), S = R['thigh' + s].clone().sub(R.hips).applyQuaternion(H.q).add(H.p);
      let hk, r, qc, lean = 0; for (let i = 0; i < 8; i++) { qc = qh.clone().multiply(new Q4().setFromAxisAngle(new V3(0, 0, 1), sg * lean)); hk = can.clone().applyQuaternion(qc).add(ft); r = reach(S, hk, LT, LS, new V3(sg * .42, 0, 1).applyQuaternion(qy)); if (r.over < .002) break; lean += .12; }
      const u = r.e.clone().sub(S), f = r.t.clone().sub(r.e), n = new V3().crossVectors(u, f), qT = basis(u, n).multiply(TB[s]), qS = basis(f, n).multiply(SB[s]); setQ('thigh' + s, qT, H.q); setQ('shin' + s, qS, qT); setQ('cann' + s, qc, qS); setQ('hoof' + s, qh, qc);
    }
    // arms: the right fist holds the hammer, the left one finds the haft
    const C = fk('chest'), d = new V3(0, 1, 0).applyQuaternion(p.q), gp = V(p.gp); const arm = (s, grip, along, wrist) => {
      const sg = s === 'L' ? 1 : -1, S = R['arm' + s].clone().sub(R.chest).applyQuaternion(C.q).add(C.p), pole = new V3(sg * .75, -.55, -.55); let f = grip.clone().sub(S).normalize(), qH, r, T;
      for (let i = 0; i < 4; i++) { qH = basis(f, along).multiply(HB[s]); T = grip.clone().sub(GRIP[s].clone().applyQuaternion(qH)); r = reach(S, T, LA, LF, pole); f = r.t.clone().sub(r.e).normalize(); }
      return { S, r, qH, off: T.clone().sub(r.t) };
    };
    const set = (s, a) => { const u = a.r.e.clone().sub(a.S), f = a.r.t.clone().sub(a.r.e), n = new V3().crossVectors(u, f), qA = basis(u, n).multiply(AB[s]), qF = basis(f, n).multiply(FB[s]); const rel = inv(qF).multiply(a.qH), t = F[s], w = rel.x * t.x + rel.y * t.y + rel.z * t.z; let an = 2 * Math.atan2(w, rel.w); if (an > Math.PI) an -= 6.2832; if (an < -Math.PI) an += 6.2832; qF.multiply(new Q4().setFromAxisAngle(t, an * .6)); setQ('arm' + s, qA, C.q); setQ('fore' + s, qF, qA); setQ('hand' + s, a.qH, qF); B['pad' + s].quaternion.identity().slerp(B['arm' + s].quaternion, .24); };
    let a = arm('R', gp, d); if (a.off.length() > .004) { gp.sub(a.off); a = arm('R', gp, d); } set('R', a); hammer.position.copy(gp); hammer.quaternion.copy(p.q);
    let best = null, bl = 0; const free = V(p.lh); for (let i = 0; i < 9; i++) { const l = Math.max(.24, Math.min(1.42, p.lg + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .13)), c = arm('L', gp.clone().addScaledVector(d, l).lerp(free, 1 - p.wl), d); const e = c.off.length() + Math.abs(l - p.lg) * .02; if (!best || e < bl - .004) { best = c; bl = e; } if (c.off.length() < .004) break; } set('L', best); api.slip = best.off.length();
  };
  const cloth = (t, k = 1) => { // cape and skirt sway, and hang back when he leans or runs
    const lean = eu.setFromQuaternion(fk('chest').q, 'YXZ').x, hl = eu.setFromQuaternion(B.hips.quaternion, 'YXZ').x; const s = i => Math.sin(t * 2.1 - i * .8) * .05 * k + Math.sin(t * 3.7 - i * 1.3) * .025 * k; B.cp0.rotation.set(Math.max(-.2, -lean * .55) + .05 + s(0) + wind.z * .4, 0, .06 + s(2) * .4); B.cp1.rotation.set(-lean * .15 + s(1) + wind.z * .3, 0, .10 + s(3) * .5); B.cp2.rotation.set(s(2) * 1.3 + wind.z * .2, 0, .14 + s(4) * .6); B.skF.rotation.set(-hl * .9 + s(1) * .6 + wind.z * .25, 0, s(2) * .4); B.skF2.rotation.set(s(3) * 1.2 + wind.z * .2, 0, s(4) * .5); B.skB.rotation.set(-hl * .6 + .1 + s(2) * .6 + wind.z * .3, 0, 0); B.skB2.rotation.set(s(3) + wind.z * .2, 0, 0); };
  const breathe = t => { const s = Math.sin(t * 2.6); B.chest.scale.setScalar(1 + s * .008); return s; };
  /* attacks: [time, pose, { up: jump, go: step forward, yaw: spin, hard: snap into it, lin: even speed }]; `hits` are the moments that connect */
  const MOVES = {
    slam: { hits: [.42], end: 1.02, keys: [[0, 'guard'], [.26, 'up', { go: -.15 }], [.33, 'up', { go: -.18 }], [.42, 'down', { go: .35, hard: 1 }], [.64, 'down', { go: .35 }], [1.02, 'guard']] },
    sweep: { hits: [.36], end: 1.0, trail: [.27, .50], keys: [[0, 'guard'], [.22, 'back', { go: -.1 }], [.28, 'back', { go: -.12 }], [.36, 'mid', { go: .2, hard: 1 }], [.46, 'wrap', { go: .3, lin: 1 }], [.62, 'wrap', { go: .3 }], [1.0, 'guard']] },
    fan: { hits: [.40], end: 1.08, trail: [.30, .52], keys: [[0, 'guard'], [.24, 'low', { go: -.1 }], [.30, 'low', { go: -.1 }], [.40, 'scoop', { go: .2, hard: 1 }], [.52, 'high', { go: .3, lin: 1 }], [.72, 'high', { go: .3 }], [1.08, 'guard']] },
    ring: { hits: [.50], end: 1.15, trail: [9, 9], keys: [[0, 'guard'], [.28, 'rear'], [.41, 'rear'], [.50, 'stomp', { hard: 1 }], [.80, 'stomp'], [1.15, 'guard']] },
    charge: { hits: [.92], end: 1.75, trail: [9, 9], keys: [[0, 'guard'], [.16, 'paw'], [.26, 'paw2'], [.34, 'paw'], [.44, 'paw2'], [.54, 'runA', { go: .3 }], [.64, 'runB', { go: 1.0, lin: 1 }], [.74, 'runA', { go: 1.8, lin: 1 }], [.84, 'runB', { go: 2.6, lin: 1 }], [.92, 'gore', { go: 3.0, hard: 1 }], [1.15, 'gore', { go: 3.0 }], [1.75, 'guard', { go: 0 }]] }
  };
  const seek = (mv, u) => { const K = MOVES[mv].keys; let i = 0; while (i < K.length - 2 && u >= K[i + 1][0]) i++; const [t0, a, o = {}] = K[i], [t1, c, q = {}] = K[i + 1], x = cl((u - t0) / (t1 - t0)), e = q.hard ? x * x : q.lin ? x : x * x * (3 - 2 * x), l = k => (o[k] || 0) * (1 - e) + (q[k] || 0) * e; put(mix(P[a], P[c], e)); b.position.set(0, l('up'), l('go')); b.rotation.y = l('yaw'); };
  const api = { g, b, mats: [mat], bones: B, axe: hammer, hammer, P, MOVES, blaze, glow, ready: null, put, slip: 0, hy: meta.hy,
    attack(t, mv, u) { seek(mv, u); breathe(t); wind.z = mv === 'charge' && u > .5 && u < .95 ? 1.6 : 0; cloth(t * 1.8, 2.2); const h = MOVES[mv].hits[0]; blaze.value = Math.max(0, 1 - Math.abs(u - h) / .4) * .9; return u >= MOVES[mv].end; },
    pose(n, t = 0) { b.position.set(0, 0, 0); b.rotation.y = 0; blaze.value = 0; wind.z = 0; const s = breathe(t), p = P[n]; put({ ...p, hip: [p.hip[0], p.hip[1] + s * .008, p.hip[2]], hd: [p.hd[0] - s * .02, p.hd[1] + Math.sin(t * .7) * .04, p.hd[2]], jaw: p.jaw - .06 - s * .05, gp: [p.gp[0], p.gp[1] + s * .012, p.gp[2]] }); cloth(t); },
    recover(t, mv, u) { put(mix(P[mv === 'sweep' ? 'wrap' : mv === 'fan' ? 'high' : 'down'], P.guard, u * u * (3 - 2 * u))); cloth(t); },
    roar(t, e) { this.pose('guard', t); const g = P.guard; put({ ...g, hip: [g.hip[0], g.hip[1] - .04 * e, g.hip[2]], ch: [g.ch[0] - .22 * e, g.ch[1], g.ch[2]], hd: [g.hd[0] - .10 * e + Math.sin(t * 34) * .012 * e, g.hd[1] + .12 * e, g.hd[2]], jaw: g.jaw + .06 * e }); cloth(t, 1 + e); },
    walk(t, w = 1) { b.position.set(0, 0, 0); b.rotation.y = 0; blaze.value = 0; wind.z = .12 * w; const a = t * 5.2, o = mix(P.guard, P.stand, w), foot = (ph, x, yaw) => { const s = Math.sin(a + ph), c = Math.cos(a + ph), l = Math.max(0, c); return [x, l * .20, s * .44 + .06, yaw, l * .55 - Math.max(0, s) * .12]; }; o.hL = o.hL.map((v, i) => v + (foot(0, .38, .14)[i] - v) * w); o.hR = o.hR.map((v, i) => v + (foot(Math.PI, -.38, -.14)[i] - v) * w); const s = Math.sin(a), c2 = Math.cos(a * 2); o.hip = [o.hip[0] - Math.cos(a) * .05 * w, o.hip[1] - .02 * w + c2 * .025 * w, o.hip[2]]; o.hr = [o.hr[0], o.hr[1] - s * .12 * w, o.hr[2]]; o.ch = [o.ch[0], o.ch[1] + s * .16 * w, o.ch[2] + Math.cos(a) * .04 * w]; o.hd = [o.hd[0] - c2 * .03 * w, o.hd[1] - s * .06 * w, o.hd[2]]; o.gp = [o.gp[0], o.gp[1] + c2 * .02 * w, o.gp[2] - s * .05 * w]; put(o); breathe(t); cloth(t, 1.6); },
    anim(t, w, mv, act = 0) { if (mv > .01 || w > .01) this.walk(t, typeof mv === 'number' ? mv : w); else this.pose('guard', t); }
  };
  B.head.scale.setScalar(.87); api.ready = Promise.all(wait); api.pose('guard'); return api;
}
