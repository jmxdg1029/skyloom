// How everyone in Skyloom walks: a skeleton of THREE.Bone and a walk that is calculated from it, up to about 2 metres a second. Above that run.js takes over.
// The feet are placed first, so a planted foot never slides; hips, knees and toes are solved to reach them.
//   WALK.folk(o, speed, phase)   joint turns for makeFolk in game.js, in the order of RUN.folk, then hips sideways, right toes, left toes. phase 0..1, 0: the right heel lands
//   WALK.hero(phase, speed)      hips, trunk, feet and toes for hero.js       WALK.step(o or 0, speed)   metres covered in one full cycle (0: the hero)
//   WALK.toes(T, geometry, names)   hands the front of the shoes to the toe joints tL and tR
window.WALK = (() => {
  // bone: [parent, x, y, z] from the parent, for the left side. The right side is mirrored
  const TREE = d => ({
    hips: [null, 0, d.hip[1], 0], spine: ['hips', 0, .10, 0], chest: ['spine', 0, .16, 0], neck: ['chest', 0, .225, -.012], head: ['neck', 0, 1.47 - d.hip[1] - .485, .012],
    clavicleL: ['chest', .035, .2, .01], upperArmL: ['clavicleL', d.shoulder - .035, d.hip[1] === .9 ? .002 : 0, -.022], foreArmL: ['upperArmL', 0, -.262, 0], handL: ['foreArmL', 0, -.238, 0],
    thighL: ['hips', d.hip[0], 0, 0], shinL: ['thighL', d.knee[0] - d.hip[0], d.knee[1] - d.hip[1], d.knee[2]], footL: ['shinL', d.ankle[0] - d.knee[0], d.ankle[1] - d.knee[1], d.ankle[2] - d.knee[2]], toesL: ['footL', 0, .028 - d.ankle[1], .1 - d.ankle[2]] });
  const ARM = .72; // at rest the arms hang this far out, so the shoulders bend evenly
  const HERO = { name: 'hero', shoulder: .162, hip: [.088, .9], knee: [.1, .49, 0], ankle: [.105, .085, -.02], skin: 0xf0c4a0, hair: 0x4a2a1e, coat: 0x2b55a8, trim: 0xd9a441, shirt: 0xe9e2d2, legs: 0x2c3550, boots: 0x6b4128, belt: 0x5a3520, band: 0xc93434, eye: 0xb8741e, ribbon: [[[.024, .105, -.112], [.047, -.008, -.037], [.047, -.042, -.063], [.047, -.038, -.080]], [[.024, .085, -.112], [.025, -.045, -.065], [.025, -.062, -.061], [.025, -.041, -.035]]],
    gait: { stride: 1.0, arm: 1.08, twist: 1.1, bounce: 1.1, sway: .85, lean: .03, width: .062, out: .10, chest: -.05 } };
  const NPC = { name: 'npc', shoulder: .150, hip: [.088, .9], knee: [.088, .49, 0], ankle: [.088, .085, 0], skin: 0xd9a27c, hair: 0x6b4226, coat: 0x7a5230, trim: 0xb98a4a, shirt: 0xe9dfc8, legs: 0x3a4a63, boots: 0x4a3022, belt: 0x3c2618, eye: 0x4f7a4a, sleeves: 1, vest: 1,
    gait: { stride: .95, arm: .82, twist: .8, bounce: .8, sway: 1.25, lean: .055, width: .07, out: .16, chest: .02 } };

  const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // from value a (leaving at speed va) to value b (arriving at speed vb), over a time d
  const join = (a, va, b, vb, d, t) => { const t2 = t * t, t3 = t2 * t; return a * (2 * t3 - 3 * t2 + 1) + va * d * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + vb * d * (t3 - t2); };

  /* ---------- The person ---------- */
  function make(T, look) {
    const o = look, G = o.gait, tree = TREE(o), bones = {}, list = [], V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ');
    const bone = (name, up, x, y, z) => { const b = new T.Bone(); b.name = name; b.position.set(x, y, z); b.rotation.order = 'YXZ'; if (up) bones[up].add(b); bones[name] = b; list.push(b); };
    for (const k in tree) { const [up, x, y, z] = tree[k]; bone(k, up, x, y, z); if (k.endsWith('L')) { const r = k.slice(0, -1) + 'R'; bone(r, up.endsWith('L') ? up.slice(0, -1) + 'R' : up, -x, y, z); } }
    if (o.ribbon) o.ribbon.forEach((r, i) => r.forEach((q, j) => bone(`ribbon${i}${j}`, j ? `ribbon${i}${j - 1}` : 'head', ...q))); // the loose ends of the headband
    const root = new T.Group(); root.add(bones.hips); bones.upperArmL.rotation.z = ARM; bones.upperArmR.rotation.z = -ARM; root.updateMatrixWorld(true);
    const skeleton = new T.Skeleton(list); // remembers this rest pose, so a SkinnedMesh can be bound to the same bones
    /* ---------- The walk ---------- */
    const leg = s => { const n = s > 0 ? 'L' : 'R', a = bones['shin' + n].position.clone(), b = bones['foot' + n].position.clone(); return { s, n, a, b, la: a.length(), lb: b.length(), ra: null, rb: null, hip: bones['thigh' + n].position.clone(), toe: bones['toes' + n].position.clone(), yaw: G.out * s }; }, M = new T.Matrix4();
    const basis = (down, front) => { const y = down.clone().normalize().negate(), x = V().crossVectors(y, front).normalize(), z = V().crossVectors(x, y); return Q().setFromRotationMatrix(M.makeBasis(x, y, z)); };
    const legs = [leg(-1), leg(1)]; for (const l of legs) { l.ra = basis(l.a, V(0, 0, 1)).invert(); l.rb = basis(l.b, V(0, 0, 1)).invert(); }
    const ankleH = o.ankle[1], STAND = .62, STRAIGHT = o.straight || .9965; // STAND: a foot is on the ground for 62% of a stride
    const strideOf = v => 1.06 * G.stride * Math.sqrt(Math.max(v, 0)); // people take longer steps as well as quicker ones
    // where the ankle is while the foot stands: it rolls over the heel, lies flat, then lifts off the ball
    const stand = (u, S, w, l) => { const tilt = -.34 * w * (1 - ease(0, .11, u)) + .76 * w * Math.pow(ease(.30, STAND + .07, u) / ease(.30, STAND + .07, STAND), 1.25) * ease(.30, .36, u), z = S * (STAND * .5 - .052 - u) + .012; const py = tilt < 0 ? -ankleH : l.toe.y, pz = tilt < 0 ? -.06 : l.toe.z, c = Math.cos(tilt), n = Math.sin(tilt); // turning point: heel, or the joint of the toes
      return [z, ankleH + py - (py * c - pz * n), tilt, pz - (py * n + pz * c)]; }; // along the road, height, tilt, and how far the ankle has rolled along the foot
    const path = (u, S, w, l) => { u -= Math.floor(u); if (u < STAND) { const p = stand(u, S, w, l); return [...p, p[2] > 0 ? -p[2] : 0]; }
      const d = 1 - STAND, t = (u - STAND) / d, h = .004, a = stand(STAND, S, w, l), a0 = stand(STAND - h, S, w, l), b = stand(0, S, w, l), b1 = stand(h, S, w, l), k = [0, 1, 2, 3].map(i => join(a[i], (a[i] - a0[i]) / h, b[i], (b1[i] - b[i]) / h * (i === 2 ? 0 : i ? .3 : 1), d, t)); k[1] += .035 * w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02)), 2); return [...k, -Math.max(0, k[2]) * (1 - ease(.15, .75, t)) - .10 * w * Math.sin(Math.PI * t)]; };
    const hq = Q(), hp = V(), tmp = V(), set = (n, x, y, z) => bones[n].rotation.set(x, y, z);
    let tall = {}, phase = o.name === 'npc' ? .37 : 0, clock = 0, vel = 0;
    const pelvis = (p, v, w, lift) => { const a = p * TAU; hp.set(-.024 * G.sway * w * Math.sin(a - .15), lift - clamp(.008 + .021 * (v - .8), .005, .024) * G.bounce * w * Math.cos(2 * a - .05), .006 * w * Math.sin(2 * a)); hq.setFromEuler(E.set(G.lean * w * .6, .10 * G.twist * w * Math.cos(a - .1), -.055 * G.sway * w * Math.sin(a + .25))); };
    const reachOf = (l, foot, w) => { tmp.copy(l.hip).applyQuaternion(hq).add(hp); return V(l.s * (l.hip.x * l.s * (1 - w) + G.width * w) + (1 - w) * l.s * .012 + Math.sin(l.yaw * .6) * foot[3], foot[1], foot[0] + Math.cos(l.yaw * .6) * foot[3]).sub(tmp); };
    // the highest the hips can ride at this speed without a leg being pulled straight
    const height = v => { const k = Math.round(v * 50); if (tall[k]) return tall[k]; const w = ease(0, .7, v), S = strideOf(v); let best = 9; for (let i = 0; i < 40; i++) { const p = i / 40; pelvis(p, v, w, 0); for (const l of legs) { const f = path(l.s < 0 ? p : p + .5, S, w, l), d = reachOf(l, f, w), R = (l.la + l.lb) * STRAIGHT, y = Math.sqrt(Math.max(0, R * R - d.x * d.x - d.z * d.z)) + d.y; best = Math.min(best, y); } } return tall[k] = best; };
    const wq = Q(), sq = Q(), fq = Q(), feet = {}, marks = {};
    function pose(p, v, t = clock) {
      const a = p * TAU, w = ease(0, .7, v), S = strideOf(v), k = v * 50, k0 = Math.floor(k) / 50, H = height(k0) + (height(k0 + .02) - height(k0)) * (k - Math.floor(k)), br = Math.sin(t * 1.75), calm = 1 - w * .65, pace = .72 + .28 * clamp(v / 1.35, 0, 1.4);
      pelvis(p, v, w, H - .001); hp.x += (1 - w) * .008 * Math.sin(t * .6); bones.hips.position.copy(hp); bones.hips.quaternion.copy(hq);
      // the trunk turns against the hips, one bone at a time, and the head stays on the road ahead
      const yaw = .10 * G.twist * w * Math.cos(a - .1), roll = -.055 * G.sway * w * Math.sin(a + .25), turn = -.13 * G.twist * w * pace * Math.cos(a - .35);
      set('spine', G.lean * w * .4 + .012 * br * calm, (turn - yaw) * .4, -roll * .7); set('chest', G.chest + G.lean * w * .3 + .018 * br * calm + .012 * w * Math.cos(2 * a), (turn - yaw) * .6, -roll * .55 + .02 * w * Math.sin(a)); set('neck', -G.chest * .5 + .02 * w - .01 * br * calm, -turn * .45, roll * .1); set('head', -G.chest * .5 - G.lean * w * 1.2 - .016 * w * Math.cos(2 * a - .5) - .012 * br * calm, -turn * .5 + (1 - w) * .10 * Math.sin(t * .43), roll * .1);
      if (o.ribbon) for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { const f = Math.sin((w > .3 ? 2 * a : t * 1.6) - j * .9 + i * 1.7); set(`ribbon${i}${j}`, [-.30, -.42, -.22, -.10][j] * (1.25 - .45 * w) + f * (.03 + .06 * w), (j ? 0 : .18 - .2 * i) + f * .05, 0); } // they trail behind, more the faster he goes
      // arms swing with the opposite leg. The elbow follows a little late, the wrist later still
      for (const [n, s, b] of [['R', -1, a], ['L', 1, a + Math.PI]]) { const A = G.arm * w * pace, c = Math.cos(b - .2), late = Math.cos(b - .62), last = Math.cos(b - 1.05), fwd = .5 - .5 * late;
        set('clavicle' + n, 0, s * .05 * A * c, s * (.012 * br * calm)); set('upperArm' + n, .40 * A * c - .03, s * (.04 - .04 * A * (.5 - .5 * c)), s * (.165 + .03 * A * c)); set('foreArm' + n, -(.20 + .06 * w) - .34 * A * fwd, s * -.05, s * -.03); set('hand' + n, .10 * A * last - .06, 0, s * -.04); }
      // legs: the feet are placed first, then hip and knee are solved to reach them
      for (const l of legs) { const f = path(l.s < 0 ? p : p + .5, S, w, l), d = reachOf(l, f, w), D = Math.min(d.length(), (l.la + l.lb) * .9995), hx = tmp.copy(l.hip).applyQuaternion(hq).add(hp).clone(), dir = d.clone().normalize(), pole = V(Math.sin(l.yaw), 0, Math.cos(l.yaw)); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
        const c = (l.la * l.la + D * D - l.lb * l.lb) / (2 * l.la * D), up = dir.clone().multiplyScalar(c).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - c * c))), low = dir.clone().multiplyScalar(D).addScaledVector(up, -l.la).normalize();
        wq.copy(basis(up, pole)).multiply(l.ra); bones['thigh' + l.n].quaternion.copy(hq).invert().multiply(wq); sq.copy(basis(low, pole)).multiply(l.rb); bones['shin' + l.n].quaternion.copy(wq).invert().multiply(sq); fq.setFromEuler(E.set(f[2], l.yaw * .6, 0)); bones['foot' + l.n].quaternion.copy(sq).invert().multiply(fq); bones['toes' + l.n].rotation.set(f[4], 0, 0); feet[l.n] = f; marks[l.n] = { x: d.x + hx.x, y: f[1], z: d.z + hx.z, yaw: l.yaw * .6, pitch: f[2], toe: f[4] }; }
    }
    const me = { root, bones, skeleton, look: o, feet, marks, pose, strideOf, onStep: null, get phase() { return phase; }, set phase(x) { phase = x; }, get speed() { return vel; },
      walk(dt, speed) { clock += dt; vel += clamp(speed - vel, -2.4 * dt, 2.4 * dt); const S = strideOf(vel), go = vel * dt, was = phase; if (S > .05) phase += go / S; if (me.onStep && vel > .15) { if (Math.floor(phase) > Math.floor(was)) me.onStep('R'); if (Math.floor(phase + .5) > Math.floor(was + .5)) me.onStep('L'); } phase -= Math.floor(phase); pose(phase, vel); return go; } };
    pose(phase, 0); return me; }
  const calm = { straight: .990 }, G = g => Object.assign({}, NPC, calm, { gait: Object.assign({}, NPC.gait, g) }), WAYS = [G({}), G({ stride: 1.02, arm: 1.05, twist: 1.05, bounce: 1.1, sway: .9, width: .064, out: .11, lean: .03 }), // men: easy, brisk
    G({ stride: .93, arm: .85, twist: 1.25, bounce: .9, sway: 1.45, width: .046, out: .07, lean: .02, chest: -.02 }), G({ stride: .98, arm: 1, twist: 1.15, bounce: 1.05, sway: 1.2, width: .05, out: .06, lean: .03, chest: -.03 }), // women: easy, brisk
    G({ stride: .80, arm: .55, twist: .6, bounce: .6, sway: 1.35, width: .080, out: .20, lean: .16, chest: .07 })]; // old
  const mine = new WeakMap(), way = o => { let k = mine.get(o); if (k === undefined) mine.set(o, k = [0x9a9088, 0xd9d4c8].includes(o.hair) && !o.weapon ? 4 : (o.lash ? 2 : 0) + (o.id.charCodeAt(o.id.length - 1) + o.id.length & 1)); return k; };
  // everyone but the hero looks the walk up in a table, so a whole crowd costs next to nothing
  const VS = [.25, .5, .8, 1.1, 1.4, 1.8, 2.3], NP = 64, tables = [];
  const table = k => tables[k] || (tables[k] = VS.map(v => { const T = THREE, me = make(T, WAYS[k]), B = me.bones, e = new T.Euler(0, 0, 0, 'YXZ'), q = new T.Quaternion(), get = (a, b) => { q.copy(a.quaternion); if (b) q.multiply(b.quaternion); e.setFromQuaternion(q, 'YXZ'); return [e.x, e.y, e.z]; }, f = n => get(B[n])[0];
    return Array.from({ length: NP }, (_, i) => { me.pose(i / NP, v, 0); return Float32Array.from([...get(B.hips), ...get(B.spine, B.chest), ...get(B.neck, B.head), ...get(B.clavicleR, B.upperArmR), f('foreArmR'), ...get(B.clavicleL, B.upperArmL), f('foreArmL'), ...get(B.thighR), f('shinR'), ...get(B.thighL), f('shinL'), f('footR'), f('footL'), B.hips.position.y - .9, B.hips.position.x, f('toesR'), f('toesL')]); }); }));
  const out = new Array(31), folk = (o, v, ph) => { const t = table(way(o)); v = clamp(v, VS[0], VS[VS.length - 1]); let j = 0; while (j < VS.length - 2 && v > VS[j + 1]) j++; const w = (v - VS[j]) / (VS[j + 1] - VS[j]), f = (ph - Math.floor(ph)) * NP, i = Math.floor(f) % NP, u = f - Math.floor(f), n = (i + 1) % NP, a = t[j][i], b = t[j][n], c = t[j + 1][i], d = t[j + 1][n];
    for (let k = 0; k < 31; k++) out[k] = (a[k] * (1 - u) + b[k] * u) * (1 - w) + (c[k] * (1 - u) + d[k] * u) * w; return out; };
  let him = null; const hero = (ph, v) => { him = him || make(THREE, Object.assign({}, HERO, calm, { ribbon: 0 })); him.pose(ph - Math.floor(ph), Math.min(v, 2.3), 0); return him; }, step = (o, v) => 1.06 * (o ? WAYS[way(o)] : HERO).gait.stride * Math.sqrt(Math.max(v, .06));
  const toes = (T, g, names) => { if (g.userData.toes) return g; g.userData.toes = 1; const p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, whole = sw.normalized; for (const s of 'LR') { const f = names.indexOf('f' + s), t = names.indexOf('t' + s); if (f < 0 || t < 0) continue;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (z < .082 || y > .12) continue; for (let j = 0; j < 4; j++) { const k = i * 4 + j, v = sw.array[k]; if (si.array[k] !== f || !v) continue; const u = ease(.082, .118, z) * ease(.12, .08, y); let free = -1; for (let q = 0; q < 4; q++) if (!sw.array[i * 4 + q]) free = i * 4 + q; if (u > .97 || free < 0) { if (u > .5) si.array[k] = t; } else { const a = whole ? Math.round(v * u) : v * u; si.array[free] = t; sw.array[free] = a; sw.array[k] = v - a; } break; } } } si.needsUpdate = sw.needsUpdate = true; return g; };
  return { folk, hero, step, toes, make, HERO, NPC };
})();
