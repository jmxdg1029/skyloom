// Builds the painted, skinned rat warlord from WARLORD_DATA. Faces +z, feet at y = 0, about 2.4 units tall before scaling.
// Returns { g, b, mats, anim(t, w, mv), pose(name) }, the same shape as the other Skyloom bosses.
function makeWarlord(THREE, DATA) {
  const { meta, bin, tex } = DATA, raw = Uint8Array.from(atob(bin), c => c.charCodeAt(0)).buffer;
  const V = a => new THREE.Vector3(...a), J = meta.bones, mir = a => [-a[0], a[1], a[2]];
  const kept = DATA.kept || (DATA.kept = { geo: [] }), map = kept.map || (kept.map = new THREE.Texture()); map.encoding = THREE.sRGBEncoding; map.flipY = false; map.anisotropy = 16;
  const img = kept.img || new Image(); const ready = kept.ready || (kept.ready = new Promise(r => { img.onload = () => { map.image = img; map.needsUpdate = true; r(); }; })); if (!kept.img) { kept.img = img; img.src = tex; }
  const ramp = new THREE.DataTexture(new Uint8Array([70, 118, 176, 226, 255]), 5, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true;
  const eye = { value: 1 }, blaze = { value: 0 };
  const mat = new THREE.MeshToonMaterial({ map, gradientMap: ramp });
  mat.onBeforeCompile = s => { // the eyes and whiskers are marked per vertex; the eyes ignore the lighting and glow
    s.uniforms.uEye = eye; s.uniforms.uBlaze = blaze; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mark; varying float vMark;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark = mark;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMark; uniform float uEye, uBlaze;').replace('#include <output_fragment>', 'if (vMark > .9) outgoingLight = mix(vec3(1., .42, .08), vec3(1., .93, .7), smoothstep(-.1, .75, dot(normal, normalize(vViewPosition)))) * uEye; float rimL = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.); outgoingLight += diffuseColor.rgb * rimL * .35; outgoingLight += vec3(.25, 1., 1.15) * uBlaze * smoothstep(.12, .3, diffuseColor.g - diffuseColor.r);\n#include <output_fragment>');
  };
  const ink = new THREE.MeshBasicMaterial({ color: 0x020101, side: THREE.BackSide }), inkW = { value: .0062 };
  ink.onBeforeCompile = s => { s.uniforms.inkW = inkW; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mark; uniform float inkW;').replace('#include <begin_vertex>', 'vec3 transformed = position + normal * inkW * (1. - step(.3, mark));'); };
  const geo = k => {
    if (kept.geo[k]) return kept.geo[k];
    const e = meta.groups[k], n = e.n, o = e.o, g = new THREE.BufferGeometry(), q = new Uint16Array(raw, o[0], n * 3), p = new Float32Array(n * 3);
    for (let i = 0; i < p.length; i++) p[i] = q[i] / 65535 * e.s + e.lo[i % 3];
    const at = (name, A, i, sz, nm) => g.setAttribute(name, new THREE.BufferAttribute(new A(raw, o[i], n * sz), sz, nm));
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); at('normal', Int8Array, 1, 3, true); at('uv', Uint16Array, 2, 2, true); at('skinIndex', Uint8Array, 3, 4, false); at('skinWeight', Uint8Array, 4, 4, true); at('mark', Uint8Array, 5, 1, true);
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(raw, o[6], e.i), 1)); g.userData.keep = true; return kept.geo[k] = g;
  };
  // skeleton: every bone starts unrotated, so a pose is just a set of rotations
  const T = meta.tail, L = ['hips', 'spine', 'chest', 'head', 'jaw', 'armL', 'foreL', 'handL', 'thighL', 'shinL', 'footL', 'armR', 'foreR', 'handR', 'thighR', 'shinR', 'footR', 't0', 't1', 't2', 't3', 't4', 't5'];
  const at = { hips: [0, .95, 0], spine: [0, 1.12, -.06], chest: [0, 1.42, -.08], head: [0, 1.93, .08], jaw: [0, 2.0, .33], armL: J.SH, foreL: J.EL, handL: J.WR, thighL: J.HP, shinL: J.KN, footL: J.AN };
  for (const k of ['arm', 'fore', 'hand', 'thigh', 'shin', 'foot']) at[k + 'R'] = mir(at[k + 'L']); T.slice(0, 6).forEach((p, i) => at['t' + i] = p);
  const up = { spine: 'hips', chest: 'spine', head: 'chest', jaw: 'head', t0: 'hips' }; for (const s of 'LR') Object.assign(up, { ['arm' + s]: 'chest', ['fore' + s]: 'arm' + s, ['hand' + s]: 'fore' + s, ['thigh' + s]: 'hips', ['shin' + s]: 'thigh' + s, ['foot' + s]: 'shin' + s }); for (let i = 1; i < 6; i++) up['t' + i] = 't' + (i - 1);
  const B = {}; L.forEach(k => { B[k] = new THREE.Bone(); B[k].name = k; }); L.forEach(k => { const p = V(at[k]); if (up[k]) { p.sub(V(at[up[k]])); B[up[k]].add(B[k]); } B[k].position.copy(p); B[k].userData.p = p.clone(); });
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b); b.add(B.hips); B.hips.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(L.map(k => B[k])), body = geo(0);
  for (const m of [mat, ink]) { const s = new THREE.SkinnedMesh(body, m); s.frustumCulled = false; s.castShadow = s.receiveShadow = m === mat; b.add(s); s.bind(sk, new THREE.Matrix4()); }
  const rig = k => { const o = new THREE.Group(), ge = geo(k); for (const m of [mat, ink]) { const s = new THREE.Mesh(ge, m); s.castShadow = s.receiveShadow = m === mat; o.add(s); } return o; };
  const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  // axe: through the right fist, haft along the finger row, blade out past the knuckles
  const axe = rig(1), F = V(mir(J.f)), G = V(mir(J.g)), M = V(mir(J.m)); B.handR.add(axe); axe.position.copy(V(mir(J.HC)).sub(V(at.handR))).addScaledVector(F, .055).addScaledVector(M, -.02);
  const axeQ = a => { const z = F.clone().applyAxisAngle(G, a).normalize(), y = G.clone(), x = new THREE.Vector3().crossVectors(y, z); return basis(x, y, z); }; axe.quaternion.copy(axeQ(0));
  const shield = rig(2), Fo = V(J.f), Mo = V(J.m); B.foreL.add(shield); shield.scale.setScalar(.86);
  const seat = (out, fwd, along) => { const z = Mo.clone().applyAxisAngle(Fo, fwd).normalize(); shield.quaternion.copy(basis(new THREE.Vector3().crossVectors(Fo.clone().negate(), z).normalize(), Fo.clone().negate(), z)); shield.position.copy(Fo).multiplyScalar(along).addScaledVector(z, out); }; seat(.17, -.35, .22);
  const sword = rig(3), back = new THREE.Group(); B.chest.add(back); back.add(sword); sword.position.set(.5, .44, -.40); sword.rotation.set(-.1, 0, -.62);
  const R = (k, x = 0, y = 0, z = 0) => B[k].rotation.set(x, y, z), cl = x => Math.max(0, Math.min(1, x));
  // poses: [x, y, z] turns per bone
  const P = {
    rest: {},
    guard: { hips: [.02, .0, 0], spine: [.2, 0, 0], chest: [.2, -.12, .03], head: [-.3, -.3, 0], jaw: [.22, 0, 0], thighR: [-.42, -.12, -.12], shinR: [.62, 0, 0], footR: [-.2, 0, .1], thighL: [-.3, .12, .14], shinL: [.55, 0, 0], footL: [-.25, 0, -.1], armR: [-1.08, -.29, .42], foreR: [-.27, -.38, 0], handR: [.24, -.29, .08], roll: -.51, armL: [1.09, -.39, .87], foreL: [-.64, -.22, 0], y: -.075 },
    up: { hips: [-.06, 0, 0], spine: [-.12, 0, 0], chest: [-.18, .1, 0], head: [.1, -.1, 0], jaw: [.5, 0, 0], thighR: [-.3, 0, -.12], shinR: [.4, 0, 0], footR: [-.1, 0, .1], thighL: [-.3, 0, .14], shinL: [.45, 0, 0], footL: [-.15, 0, -.1], armR: [-1.96, .21, .52], foreR: [-.44, -.06, 0], handR: [.75, -.47, 0], roll: .01, armL: [.75, -.4, .9], foreL: [-1, -.2, 0], y: -.04 },
    down: { hips: [.18, 0, 0], spine: [.22, 0, 0], chest: [.2, .2, 0], head: [-.35, -.2, 0], jaw: [.42, 0, 0], thighR: [-.85, 0, -.15], shinR: [.95, 0, 0], footR: [-.35, 0, .1], thighL: [-.75, 0, .2], shinL: [.95, 0, 0], footL: [-.45, 0, -.1], armR: [-.16, 1.13, -.47], foreR: [-1.5, -1.2, 0], handR: [.8, -.8, .12], roll: -.6, armL: [.9, -.3, .9], foreL: [-.6, -.2, 0], y: -.2 },
    back: { hips: [.05, -.35, 0], spine: [.12, -.35, 0], chest: [.15, -.4, 0], head: [-.2, .8, 0], jaw: [.35, 0, 0], thighR: [-.4, .1, -.15], shinR: [.6, 0, 0], footR: [-.2, 0, .1], thighL: [-.35, .1, .15], shinL: [.6, 0, 0], footL: [-.25, 0, -.1], armR: [-1.5, -.53, .69], foreR: [0, -.85, 0], handR: [.29, -.33, .11], roll: .5, armL: [1.48, .12, -.04], foreL: [-1.17, -.7, 0], y: -.08 },
    swing: { hips: [.1, .35, 0], spine: [.15, .4, 0], chest: [.15, .45, 0], head: [-.25, -.8, 0], jaw: [.5, 0, 0], thighR: [-.55, 0, -.15], shinR: [.65, 0, 0], footR: [-.1, 0, .1], thighL: [-.25, 0, .15], shinL: [.6, 0, 0], footL: [-.35, 0, -.1], armR: [.2, -.16, .17], foreR: [-1.16, -.37, 0], handR: [.8, .15, .8], roll: .3, armL: [1.09, -.39, .87], foreL: [-.64, -.22, 0], y: -.1 }
,
    xup: { hips: [0, .25, 0], spine: [-.02, .3, 0], chest: [-.05, .35, 0], head: [-.05, -.75, 0], jaw: [.45, 0, 0], thighR: [-.45, 0, -.12], shinR: [.6, 0, 0], footR: [-.15, 0, .1], thighL: [-.15, 0, .16], shinL: [.35, 0, 0], footL: [-.2, 0, -.1], armR: [-1.35, -.19, .67], foreR: [-.81, 1.2, 0], handR: [.8, -.42, -.8], roll: -.13, armL: [1.09, -.39, .87], foreL: [-.64, -.22, 0] },
    xdown: { hips: [.15, -.25, 0], spine: [.2, -.3, 0], chest: [.2, -.3, 0], head: [-.35, .7, 0], jaw: [.5, 0, 0], thighR: [-.75, 0, -.2], shinR: [.85, 0, 0], footR: [-.25, 0, .1], thighL: [-.35, 0, .2], shinL: [.7, 0, 0], footL: [-.5, 0, -.1], armR: [-1.53, .43, 1.09], foreR: [0, -.8, 0], handR: [.8, -.45, -.3], roll: -.16, armL: [1.4, -.1, .3], foreL: [-1, -.3, 0] },
    whirl: { hips: [.1, 0, .05], spine: [.1, -.15, .05], chest: [.12, -.2, .08], head: [-.2, .3, -.1], jaw: [.55, 0, 0], thighR: [-.35, 0, -.25], shinR: [.55, 0, 0], footR: [-.3, 0, .2], thighL: [-.55, 0, .25], shinL: [.75, 0, 0], footL: [-.3, 0, -.2], armR: [-.43, .3, -.31], foreR: [-1.5, -1.11, 0], handR: [.8, -.8, .19], roll: .8, armL: [1.09, -.39, .87], foreL: [-.64, -.22, 0] },
    crouch: { hips: [.3, 0, 0], spine: [.25, 0, 0], chest: [.2, 0, 0], head: [-.55, 0, 0], jaw: [.15, 0, 0], thighR: [-1.25, 0, -.25], shinR: [1.5, 0, 0], footR: [-.55, 0, .15], thighL: [-1.25, 0, .25], shinL: [1.5, 0, 0], footL: [-.55, 0, -.15], armR: [.19, -.76, .46], foreR: [-1.5, -.76, 0], handR: [.31, -.72, .37], roll: -.5, armL: [.88, -.26, 1.28], foreL: [-1.84, -.44, 0] },
    air: { hips: [-.12, 0, 0], spine: [-.15, 0, 0], chest: [-.18, 0, 0], head: [.05, 0, 0], jaw: [.65, 0, 0], thighR: [-.9, 0, -.25], shinR: [1.4, 0, 0], footR: [.3, 0, 0], thighL: [-.5, 0, .25], shinL: [1.3, 0, 0], footL: [.3, 0, 0], armR: [-2.36, .33, .73], foreR: [0, -.72, 0], handR: [.49, -.2, -.07], roll: -.1, armL: [-1.86, -.45, -.56], foreL: [-1.04, .82, 0] },
    land: { hips: [.32, 0, 0], spine: [.3, 0, 0], chest: [.25, 0, 0], head: [-.6, 0, 0], jaw: [.6, 0, 0], thighR: [-1.2, -.1, -.4], shinR: [1.35, 0, 0], footR: [-.45, 0, .2], thighL: [-1.2, .1, .4], shinL: [1.35, 0, 0], footL: [-.45, 0, -.2], armR: [.2, 1.03, -.55], foreR: [-1.5, -.39, 0], handR: [.8, -.8, .58], roll: -.58, armL: [1.1, -.18, 1.5], foreL: [-1.74, -.14, 0] }
  };
  const qa = new THREE.Quaternion(), qc = new THREE.Quaternion(), eu = new THREE.Euler(), O = [0, 0, 0];
  const put = (a, c, u) => { for (const k of L) B[k].quaternion.copy(qa.setFromEuler(eu.set(...(a[k] || O)))).slerp(qc.setFromEuler(eu.set(...(c[k] || O))), u); axe.quaternion.copy(axeQ((a.roll || 0) * (1 - u) + (c.roll || 0) * u)); plant(); };
  // stand the lower foot on the ground, whatever the pose does with the hips and knees
  const plant = () => { B.hips.position.y = B.hips.userData.p.y; let lo = 9; for (const k of 'LR') { const v = new THREE.Vector3(); for (const q of ['foot', 'shin', 'thigh']) v.applyQuaternion(B[q + k].quaternion).add(B[q + k].position); v.applyQuaternion(B.hips.quaternion); lo = Math.min(lo, v.y + B.hips.position.y - J.AN[1]); } B.hips.position.y -= lo; };
  const tail = (t, k = 1) => { for (let i = 0; i < 6; i++) B['t' + i].rotation.set((i ? .03 : .1) + Math.sin(t * 2 - i * .55) * .035, -(i > 0 ? .2 : .32) * (i > 3 ? -.6 : 1) + Math.sin(t * 2.7 - i * .7) * .09 * k, 0); };
  const extras = t => { const s = Math.sin(t * 3.2); B.chest.scale.setScalar(1 + s * .007); B.spine.rotation.x += s * .012; B.head.rotation.x -= s * .015; tail(t); };
  // Each attack is a timeline in seconds: [time, pose, { up: jump height, go: step forward, yaw: body spin, hard: snap into it }]. `hits` are the moments that connect, `hold` is where he stays while he is out of breath.
  const MOVES = {
    slam: { hits: [.34], hold: .5, end: .86, keys: [[0, 'guard'], [.22, 'up', { go: -.12 }], [.27, 'up', { go: -.12 }], [.34, 'down', { go: .4, hard: 1 }], [.52, 'down', { go: .4 }], [.86, 'guard']] },
    sweep: { hits: [.3], hold: .66, end: .92, trail: [.22, .58], keys: [[0, 'guard'], [.18, 'back', { yaw: -.75 }], [.22, 'whirl', { yaw: -.6 }], [.56, 'whirl', { yaw: 6.28, go: .15, lin: 1 }], [.66, 'swing', { yaw: 6.45, go: .15 }], [.92, 'guard', { yaw: 6.2832 }]] },
    slam3: { hits: [.24, .52, .8], hold: .94, end: 1.24, keys: [[0, 'guard'], [.17, 'up'], [.24, 'down', { go: .2, hard: 1 }], [.3, 'down', { go: .2 }], [.44, 'xup', { go: .3 }], [.52, 'xdown', { go: .45, hard: 1 }], [.57, 'xdown', { go: .45 }], [.72, 'up', { go: .5, up: .28 }], [.8, 'down', { go: .7, hard: 1 }], [.94, 'down', { go: .7 }], [1.24, 'guard']] },
    ring: { hits: [.56], hold: .8, end: 1.12, keys: [[0, 'guard'], [.16, 'crouch'], [.21, 'crouch'], [.38, 'air', { up: 1.05 }], [.46, 'air', { up: 1.1 }], [.56, 'land', { hard: 1 }], [.8, 'land'], [1.12, 'guard']] }
  };
  const seek = (mv, u) => { // place the whole body at time u of an attack
    const m = MOVES[mv], K = m.keys; let i = 0; while (i < K.length - 2 && u >= K[i + 1][0]) i++; const [t0, a, o = {}] = K[i], [t1, c, q = {}] = K[i + 1], x = cl((u - t0) / (t1 - t0)), e = q.hard ? x * x : q.lin ? x : x * x * (3 - 2 * x), l = k => (o[k] || 0) * (1 - e) + (q[k] || 0) * e;
    put(P[a], P[c], e); b.position.set(0, l('up'), l('go')); b.rotation.y = l('yaw');
  };
  const api = { g, b, mats: [mat], heads: [], bones: B, axe, shield, sword, back, inkW, eye, ready, seat, axeQ, P,
    MOVES, blaze,
    attack(t, mv, u) { seek(mv, u); tail(t * 1.6, 2); const m = MOVES[mv]; blaze.value = mv === 'ring' ? Math.max(0, 1 - Math.abs(u - m.hits[0]) / .5) * 1.6 : 0; return u >= m.end; },
    pant(t, k, bend = 1) { const s = Math.sin(t * 5.2); B.chest.scale.setScalar(1 + (.02 + s * .022) * k); B.spine.rotation.x += (.12 * bend + s * .05) * k; B.head.rotation.x += (.3 - s * .1) * k; B.jaw.rotation.x += (.12 + s * .1) * k; }, // heaving for breath, head hanging
    pose(n, t = 0) { b.position.set(0, 0, 0); b.rotation.y = 0; blaze.value = 0; put(P[n], P[n], 0); extras(t); },
    recover(t, mv, u) { put(mv === 'sweep' ? P.swing : P.down, P.guard, u * u * (3 - 2 * u)); extras(t); }, // back to the ready stance after a hit
    anim(t, w, mv, act = 0, strike = 0) { b.position.set(0, 0, 0); b.rotation.y = 0; blaze.value = 0; // w: walk 0..1, act: wind-up 0..1, strike: follow-through 0..1
      const sw = mv === 'sweep', a = sw ? P.back : P.up, d = sw ? P.swing : P.down, e = x => x * x * (3 - 2 * x);
      if (strike > 0) put(a, d, e(cl(strike))); else put(P.guard, a, e(cl(act)));
      if (w > 0) { const s = Math.sin(t * 9) * w; for (const [k, q] of [['L', 1], ['R', -1]]) { B['thigh' + k].rotation.x -= s * q * .42; B['shin' + k].rotation.x += Math.max(0, s * q) * .5; B['foot' + k].rotation.x -= Math.max(0, s * q) * .1; } B.hips.position.y += Math.abs(Math.cos(t * 9)) * .035 * w; B.chest.rotation.y += s * .08; B.armL.rotation.x += s * .12; }
      extras(t);
    } };
  B.head.scale.set(1.17, 1.17, 1.04); api.pose('guard'); return api;
}
