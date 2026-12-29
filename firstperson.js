/* First-person view. You see your own arms, sword and legs: they are the hero's own model, with his chest carried by the camera.
   FPV.init(kit) once; FPV.on = you chose this view; FPV.live = it is showing right now (cutscenes, talks and falling in battle use the outside view).
   Arm targets below are in the hero's own space: +z ahead, +x to his left, eyes at EYE. */
window.FPV = (() => {
  let K, T, on = false, live = false, built = null, phase = 0, cur = null, kick = 0, dip = 0, tilt = 0, sway = [0, 0], last = [0, 0], eyeY, legs = true, arrows = [], seenFl = 0, away = false, swapT = 0, hung = null; const swap = [];
  try { on = localStorage.getItem('skyloom-view') === 'first'; } catch (e) {}
  const EYE = [0, 1.60, .05], $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ez = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  // a pose: right hand xyz, blade direction, left hand xyz, left palm direction, camera [pitch, roll]
  const p = (r, b, l, c = [0, 0], lb = [-.5, .7, .5]) => [...r, ...b, ...l, ...lb, ...c], LOW = [.34, 1.06, .22];
  const REST = p([-.25, 1.375, .49], [.20, .86, .34], LOW), FIGHT = p([-.20, 1.39, .50], [.26, .78, .50], [.27, 1.20, .36]), GUARD = p([-.23, 1.38, .46], [.93, .34, .12], [.21, 1.42, .47], [0, 0], [-.7, .7, .1]);
  const CHEER = p([-.26, 1.66, .46], [.10, .98, .10], [.32, 1.45, .42]), ROLL = p([-.16, 1.30, .36], [.75, .55, .30], [.17, 1.30, .36]), HURT = p([-.30, 1.22, .36], [.40, .60, .50], [.26, 1.26, .36]);
  // putting the sword away: down across the body to the left hip, let go, then both hands hang free. EMPTY hands only come into view when you run
  const HIP = p([.0, 1.40, .50], [.93, .20, .30], [.30, 1.20, .30], [0, .01]), DOWN = p([.10, 1.30, .46], [.62, -.72, .30], [.30, 1.22, .36], [.02, .02]), HILT = p([.13, 1.08, .32], [.30, -.78, -.55], [.27, 1.08, .30], [.03, .02]), EMPTY = p([-.34, 1.04, .22], [-.10, .40, .90], [.34, 1.04, .22], [0, 0], [.10, .40, .90]), SWAP = .8;
  // each move: [time, pose]. The blade crosses the middle of the view at the moment the move lands its hit
  const M = {
    s1: [[0, p([-.36, 1.48, .30], [-.45, .85, -.10], [.24, 1.22, .36], [0, -.01])], [.08, p([-.37, 1.50, .34], [-.50, .80, -.25], [.22, 1.24, .38], [.0, -.022])], [.17, p([-.05, 1.44, .58], [-.10, .16, .98], [.32, 1.14, .24], [.008, .012])], [.24, p([.22, 1.34, .46], [.93, -.06, .36], LOW, [.012, .024])], [.36, p([.24, 1.30, .38], [.97, -.12, .02], LOW, [.004, .01])], [.52, FIGHT]],
    s2: [[0, p([.22, 1.28, .36], [.94, -.10, -.10], LOW, [0, .01])], [.08, p([.24, 1.24, .30], [.88, -.25, -.35], LOW, [.004, .022])], [.17, p([-.02, 1.42, .59], [.14, .10, .98], [.30, 1.18, .28], [0, -.012])], [.24, p([-.36, 1.52, .46], [-.90, .30, .32], [.27, 1.22, .34], [-.010, -.024])], [.36, p([-.42, 1.55, .34], [-.88, .45, -.05], [.27, 1.22, .34], [-.004, -.01])], [.52, FIGHT]],
    s3: [[0, p([-.22, 1.66, .34], [-.05, .95, -.10], [.20, 1.40, .40], [-.01, 0])], [.13, p([-.12, 1.76, .42], [.02, .62, -.78], [.0, 1.68, .43], [-.035, 0])], [.21, p([-.09, 1.76, .44], [.02, .88, -.40], [.02, 1.68, .45], [-.03, 0])], [.27, p([-.04, 1.50, .58], [0, .22, .97], [.05, 1.42, .54], [.03, 0])], [.34, p([-.02, 1.20, .52], [.05, -.55, .83], [.07, 1.14, .46], [.05, 0])], [.50, p([-.02, 1.18, .46], [.08, -.50, .85], [.12, 1.12, .40], [.02, 0])], [.70, FIGHT]],
    art0: [[0, p([-.40, 1.46, .26], [-.80, .45, -.10], [.20, 1.30, .42], [0, -.02])], [.13, p([-.46, 1.48, .12], [-.85, .20, -.50], [.12, 1.34, .46], [0, -.05])], [.22, p([-.04, 1.44, .60], [-.05, .04, 1], [.32, 1.20, .28], [.01, .02])], [.30, p([.26, 1.40, .44], [.98, .04, .15], LOW, [.012, .055])], [.44, p([.26, 1.38, .36], [.95, .05, -.25], LOW, [.004, .03])], [.64, FIGHT]],
    art1: [[0, p([-.28, 1.38, .22], [.06, .10, 1], [.16, 1.40, .48], [0, 0])], [.05, p([-.28, 1.40, .14], [.08, .08, 1], [.14, 1.42, .50], [-.01, 0])], [.12, p([-.07, 1.46, .64], [.04, .03, 1], [.33, 1.18, .22], [.012, 0])], [.36, p([-.07, 1.46, .64], [.04, .03, 1], [.33, 1.18, .22], [.008, 0])], [.52, FIGHT]],
    art3: [[0, p([-.20, 1.60, .36], [0, .98, 0], [.12, 1.48, .40], [-.02, 0])], [.18, p([-.10, 1.77, .42], [0, .66, -.75], [.02, 1.69, .43], [-.05, 0])], [.60, p([-.10, 1.77, .43], [0, .76, -.64], [.02, 1.69, .44], [.24, 0])], [.74, p([-.03, 1.42, .56], [0, .0, 1], [.05, 1.34, .52], [.12, 0])], [.80, p([-.02, 1.14, .50], [.04, -.65, .76], [.07, 1.10, .44], [.09, 0])], [.95, p([-.02, 1.14, .46], [.04, -.60, .80], [.08, 1.10, .42], [.04, 0])], [1.12, FIGHT]],
  };
  const chain = (list, o = []) => { for (const [t0, k, cut] of list) M[k].forEach(([t, q]) => { if (t <= cut) o.push([t0 + t, q]); }); return o; };
  M.art2 = chain([[-.02, 's1', .24], [.21, 's2', .24], [.44, 's1', .24], [.64, 'art0', .64]]); M.link = chain([[.13, 's1', .24], [.43, 's2', .24], [.65, 's3', .7]]); M.link.unshift([0, REST]);
  const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
  const sample = (k, t) => { const c = M[k]; if (!c) return FIGHT; if (t <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (t < c[i][0]) { const a = c[i - 1], b = c[i], g = j => { const o = c[clamp(j + 1, 0, c.length - 1)], q = c[clamp(j - 1, 0, c.length - 1)], d = o[0] - q[0] || 1; return o[1].map((x, n) => (x - q[1][n]) / d); }, h = b[0] - a[0], u = (t - a[0]) / h, ga = g(i - 1), gb = g(i), u2 = u * u, u3 = u2 * u; return a[1].map((x, n) => (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * ga[n] + (3 * u2 - 2 * u3) * b[1][n] + (u3 - u2) * h * gb[n]); } return c[c.length - 1][1]; };

  /* ---------- What is drawn: only arms and legs, cut out of the same meshes. The whole body stays as a shadow ---------- */
  const ghost = () => ghost.m || (ghost.m = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), ARM = /^[aeh][LR]$/, LEG = /^(hp|sp|[lkf][LR])$/;
  const cutOut = (mesh, names, re, min) => { const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, keep = new Uint8Array(si.count), out = []; const get = (a, v, c) => a.array[v * a.itemSize + c];
    for (let v = 0; v < si.count; v++) { let w = 0, all = 0; for (let c = 0; c < 4; c++) { const q = get(sw, v, c); all += q; if (re.test(names[get(si, v, c)])) w += q; } keep[v] = w > all * min ? 1 : 0; }
    for (let i = 0; i < ix.count; i += 3) { const a = ix.array[i], b = ix.array[i + 1], c = ix.array[i + 2]; if (keep[a] && keep[b] && keep[c]) out.push(a, b, c); } if (!out.length) return null;
    const n = new T.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(new T.BufferAttribute(new ix.array.constructor(out), 1)); return n; };
  const build = h => { // runs again if new clothes were added
    built = built || { h, seen: new Set(), list: [] }; for (const k in h.parts) { if (built.seen.has(k)) continue; built.seen.add(k); const part = h.parts[k], src = part.children.slice(), names = src[0] && src[0].skeleton ? src[0].skeleton.bones.map(b => b.name) : null; if (!names) continue;
      const geos = k === 'head' || k === 'hair' ? {} : { arm: cutOut(src[0], names, ARM, .5), leg: cutOut(src[0], names, LEG, .75) }, cuts = [];
      for (const m of src) for (const w in geos) if (geos[w]) { const s = new T.SkinnedMesh(geos[w], m.material); s.frustumCulled = false; s.receiveShadow = m.receiveShadow; s.bind(m.skeleton, m.bindMatrix); cuts.push([s, w]); }
      built.list.push({ part, src, cuts }); } };
  const body = whole => { // true: the normal hero. false: arms and legs only
    const hero = K.hero(), h = hero.model; if (!h) { hero.b.visible = whole; return; }
    if (whole) { swap.splice(0).forEach(([m, mat, vis]) => { m.material = mat; m.visible = vis; }); if (built) built.list.forEach(q => q.cuts.forEach(c => c[0].removeFromParent())); h.bones.ch.position.copy(h.bones.ch.userData.p); return; }
    build(h); for (const q of built.list) { for (const m of q.src) { if (swap.some(s => s[0] === m)) continue; swap.push([m, m.material, m.visible]); if (m.castShadow) m.material = ghost(); else m.visible = false; } q.cuts.forEach(c => { if (c[0].parent !== q.part) q.part.add(c[0]); c[0].visible = c[1] === 'arm' || legs; }); } };

  /* ---------- The sword on his hip. Works in both views ---------- */
  const hang = h => { // copies of the blades, worn on the belt while the real ones leave the hand
    hung = hung || {}; for (const k in h.blades) { const look = h.blades[k].userData.look; if (hung[k] && hung[k].userData.look === look) continue; if (hung[k]) hung[k].removeFromParent(); const o = h.blades[k].clone(), m = k === 'R' ? -1 : 1; o.visible = false; o.position.set(m * .175, .085, .075); o.quaternion.setFromUnitVectors(v3([0, 1, 0]), v3([m * .16, -.72, -.68]).normalize()); h.bones.hp.add(o); hung[k] = o; } };
  const holster = () => { const h = K.hero().model; if (!h) return; hang(h); const hip = swapT > 0 ? away === swapT < SWAP * (away ? .32 : .68) : away; for (const k in h.blades) { const worn = (k === 'S') === (h.tier !== 'full'); h.blades[k].visible = worn && !hip; hung[k].visible = worn && hip; } };
  const sheathe = (v, quick) => { if (v === away) return; away = v; swapT = quick ? 0 : SWAP; if (T) holster(); };

  /* ---------- Arms ---------- */
  let V, HOLD, tw = { L: 0, R: 0 }; const v3 = a => new T.Vector3(...a), quat = () => new T.Quaternion();
  const basis = (y, z) => { const x = new T.Vector3().crossVectors(y, z).normalize(), z2 = new T.Vector3().crossVectors(x, y); return quat().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z2)); };
  const grip = (h, s) => { const b = h.blades[s] || (s === 'R' && h.blades.S); return b && b.parent || h.bones['h' + s].children.find(c => !c.isBone); };
  const arm = (h, s, at, bl0) => { // same two-bone reach the hero uses: elbow low and out, then the wrist, forearm and grip share the turn to the blade
    const B = h.bones, m = s === 'L' ? 1 : -1, A = B['a' + s].userData.p.clone().add(v3([0, 1.2, 0])), a = -B['e' + s].userData.p.y, lo = -B['h' + s].userData.p.y + .067, d = v3(at).sub(A), L = clamp(d.length(), .14, a + lo - .004); d.normalize();
    const ca = (a * a + L * L - lo * lo) / (2 * a * L), pole = v3([m * (at[1] > 1.5 ? .55 + (at[1] - 1.5) * 5 : .55), -1, -.25]); pole.addScaledVector(d, -pole.dot(d)).normalize(); const u = d.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - ca * ca))), f = d.clone().multiplyScalar(L).addScaledVector(u, -a).normalize(), bend = Math.acos(clamp(u.dot(f), -1, 1)), fz = f.clone().addScaledVector(u, -f.dot(u)).normalize(), X = v3([1, 0, 0]);
    const qa = basis(u.clone().negate(), fz), qe = quat().setFromAxisAngle(X, -bend), qf = qa.clone().multiply(qe), bl = v3(bl0).normalize(), pp = bl.clone().addScaledVector(f, -bl.dot(f)); if (pp.lengthSq() < .003) pp.set(0, 1, .2).addScaledVector(f, -f.y - .2 * f.z); pp.normalize();
    const th = Math.atan2(bl.dot(pp), bl.dot(f)), t2 = clamp(th, .7, 2.44), c = Math.cos(t2), n = Math.sin(t2), qh = basis(f.clone().multiplyScalar(-n).addScaledVector(pp, c), f.clone().multiplyScalar(c).addScaledVector(pp, n)), rel = qf.clone().invert().multiply(qh);
    let w = 2 * Math.atan2(rel.y, rel.w); while (w - tw[s] > Math.PI) w -= 2 * Math.PI; while (w - tw[s] < -Math.PI) w += 2 * Math.PI; if (Math.abs(w) > 4.4) w = wrap(w); tw[s] = w; qe.multiply(quat().setFromAxisAngle(v3([0, 1, 0]), w * .6));
    B['a' + s].quaternion.copy(qa); B['e' + s].quaternion.copy(qe); B['h' + s].quaternion.copy(qa.clone().multiply(qe).invert().multiply(qh)); const g = grip(h, s); if (g) g.quaternion.setFromAxisAngle(X, t2 - th).multiply(HOLD); };
  const wear = (h, cam, q) => { // carry the chest with the camera, then place both hands
    const B = h.bones, look = cam.quaternion.clone().multiply(quat().setFromAxisAngle(v3([0, 1, 0]), Math.PI)), at = v3([0 - EYE[0], 1.2 - EYE[1], -EYE[2]]).applyQuaternion(look).add(cam.position), par = B.ch.parent; h.g.parent.updateMatrixWorld(true);
    const pq = par.getWorldQuaternion(quat()); B.ch.position.copy(par.worldToLocal(at)); B.ch.quaternion.copy(pq.invert().multiply(look)); arm(h, 'R', q.slice(0, 3), q.slice(3, 6)); arm(h, 'L', q.slice(6, 9), q.slice(9, 12)); h.g.parent.updateMatrixWorld(true); };

  /* ---------- The headset: a lens that stretches the sides, drawn in the last pass (makePost in game.js) ---------- */
  const LENS = [.25, .13, 1], lens = [0, 0, 0]; let worn = 0; // side stretch, bend, dark surround
  const wearLens = (dt, calm) => { worn = live ? Math.min(1, worn + (dt || 0) * 2.8) : 0; const u = ez(worn), k = calm ? 0 : u; lens[0] = LENS[0] * k; lens[1] = LENS[1] * k; lens[2] = LENS[2] * u; };
  const unbend = v => { // screen point (-1..1) before the lens -> where you see it
    if (!lens[0] || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return v; const X = v.x, Y = v.y; for (let i = 0; i < 6; i++) { const a = v.x * v.x, b = v.y * v.y; v.x = X / (1 + lens[0] * (1 - a) - lens[1] * (1 - a) * b); v.y = Y / (1 + lens[0] * .45 * (1 - b) - lens[1] * (1 - b) * a); } return v; };

  /* ---------- Each frame ---------- */
  const swapping = () => { const t = 1 - swapT / SWAP, u = away ? t : 1 - t; const k = [[0, REST], [.24, HIP], [.44, DOWN], [.66, HILT], [1, EMPTY]]; let i = 1; while (i < 4 && u > k[i][0]) i++; return mix(k[i - 1][1], k[i][1], ez((u - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); };
  const sync = dt => { swapT = Math.max(0, swapT - (dt || 0)); holster(); const want = on && K.can(); if (!want) { live && (worn = 0); lens.fill(0); } if (want === live) { if (live && K.hero().model) body(false); return live; } live = want; document.body.classList.toggle('fp', live); body(!live); const c = K.cam(); c.near = live ? .06 : .1; c.updateProjectionMatrix(); cur = null; eyeY = undefined; tw = { L: 0, R: 0 }; if (!live) K.back(); return live; };
  const frame = (dt, s) => { // s: P, yaw, pitch, combat, shake, calm, fov, vw, vh. Sets the camera and the arms
    wearLens(dt, s.calm); const { P, calm } = s, cam = K.cam(), h = K.hero().model, e = r => 1 - Math.exp(-r * dt), mv = P.mv ? P.key : ''; if (eyeY === undefined) eyeY = P.y;
    eyeY += (P.y - eyeY) * e(18); if (Math.abs(P.y - eyeY) > 1) eyeY = P.y; const r = clamp(P.spd / 7.2, 0, 1); phase = (phase + dt * P.spd / 2.75) % 1; const ph = phase * Math.PI * 2, roll = P.dodge > 0 ? 1 - P.dodge / .5 : 0;
    if (P.fl > seenFl + .3) kick = 1; seenFl = P.fl || 0; kick *= Math.exp(-9 * dt); dip += ((P.dodge > 0 ? Math.sin(roll * Math.PI) * .62 : P.land > 0 ? .30 : P.ko ? 1.0 : 0) - dip) * e(P.dodge > 0 ? 30 : 11);
    const side = P.dodge > 0 && !P.back ? Math.sin(wrap(P.da - s.yaw - Math.PI)) : 0; tilt += ((calm ? 0 : -side * .16 * Math.sin(roll * Math.PI) + (P.ko ? .35 : 0)) - tilt) * e(16);
    let goal = mv ? sample(mv, P.mt) : P.dodge > 0 ? ROLL : P.guard ? GUARD : P.cheer > 0 && P.spd < .5 ? CHEER : swapT > 0 ? swapping() : away ? EMPTY : s.combat ? FIGHT : REST; if (P.par > 0 && !mv) goal = mix(goal, p([-.16, 1.46, .60], [.90, .42, .10], [.18, 1.40, .52]), ez(P.par / .4)); if (kick > .02 && !mv && !P.guard) goal = mix(goal, HURT, kick);
    if (!cur) cur = goal.slice(); const f = e(mv ? 48 : swapT > 0 ? 34 : P.guard ? 60 : P.dodge > 0 ? 22 : 11); cur = cur.map((x, i) => x + (goal[i] - x) * f);
    const bob = calm ? 0 : r * (mv || P.dodge > 0 ? 0 : 1), pump = away && !swapT && !mv && !(P.dodge > 0) ? r : 0, up = -Math.abs(Math.sin(ph)) * .035 * bob + .018 * bob, sh = calm ? 0 : s.shake * .10, rnd = () => (Math.random() * 2 - 1) * sh, a = s.yaw + Math.PI, fx = Math.sin(a), fz = Math.cos(a);
    cam.position.set(P.x + fx * .10 + Math.cos(ph) * .012 * bob * -fz + rnd(), eyeY + (P.hop || 0) * .6 + 1.62 + up - dip + rnd(), P.z + fz * .10 + Math.cos(ph) * .012 * bob * fx + rnd()); const floor = K.height(cam.position.x, cam.position.z) + .32; if (cam.position.y < floor) cam.position.y = floor;
    const m = calm ? 0 : 1; cam.rotation.set(-s.pitch - cur[12] * m + kick * .05 * m, s.yaw, tilt + (s.roll || 0) + cur[13] * m + Math.cos(ph) * .003 * bob, 'YXZ'); cam.updateMatrixWorld();
    if (Math.abs(cam.fov - s.fov) > .05) { cam.fov += (s.fov - cam.fov) * (Math.abs(cam.fov - s.fov) > 12 ? 1 : e(8)); cam.updateProjectionMatrix(); }
    // the arms trail a little behind a quick turn and swing with your steps
    const ty = dt ? clamp(wrap(s.yaw - last[0]) / dt, -6, 6) : 0, tp = dt ? clamp((s.pitch - last[1]) / dt, -5, 5) : 0; last = [s.yaw, s.pitch]; sway[0] += (ty * .010 - sway[0]) * e(10); sway[1] += (tp * .008 - sway[1]) * e(10);
    const t = s.time, q = cur.slice(), wk = .4 + .6 * bob, free = mv ? .25 : 1; for (const i of [0, 6]) { const k = i ? -1 : 1; q[i] += (-sway[0] + Math.cos(ph) * .020 * bob) * free; q[i + 1] += (sway[1] + Math.sin(t * 1.9) * .005 * wk + (Math.abs(Math.cos(ph)) * .022 - .012) * bob + k * Math.cos(ph) * .010 * bob) * free; q[i + 2] += k * Math.cos(ph) * .025 * bob * free; } if (pump) for (const i of [0, 6]) { const k = i ? -1 : 1, c = k * Math.cos(ph) * (calm ? .3 : 1); q[i] += k * .06 * pump; q[i + 1] += (.25 + c * .10) * pump; q[i + 2] += (.20 + c * .12) * pump; } q[3] -= sway[0] * 1.5 * free; q[4] -= r * .18 * free * (P.guard ? 0 : 1); q[5] += r * .12 * free;
    if (!mv && !P.guard) q[0] += clamp((1.2 - cam.aspect) * .2, 0, .13); // keep the hand in sight on a tall phone screen
    if (h) { legs = !(P.dodge > 0) && !(P.hop > .05) && !P.ko && Math.abs(h.b.rotation.x) < .12; body(false); wear(h, cam, q); } };
  const threats = (list, yaw, P, W, H) => { // a red mark points at anything winding up an attack outside your view
    const box = $('fpT'); let n = 0; if (live) for (const e of list) { const a = -wrap(Math.atan2(e.x - P.x, e.z - P.z) - yaw - Math.PI), half = Math.atan(Math.tan(K.cam().fov * Math.PI / 360) * W / H) * .92; if (Math.abs(a) < half || n > 5) continue; const el = arrows[n] || (arrows[n] = box.appendChild(document.createElement('i'))); el.style.display = ''; el.style.transform = `rotate(${a}rad) translateY(${-Math.min(W, H) * .30}px)`; n++; } for (; n < arrows.length; n++) arrows[n].style.display = 'none'; };
  const set = v => { on = v; try { localStorage.setItem('skyloom-view', v ? 'first' : 'third'); } catch (e) {} };
  return { lens, LENS, unbend, init(k) { K = k; T = k.T; HOLD = quat().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)).multiply(quat().setFromAxisAngle(v3([0, 1, 0]), Math.PI / 2)); }, get on() { return on; }, get live() { return live; }, set, sync, sheathe, get away() { return away; }, frame, threats, whole() { if (live) { live = false; document.body.classList.remove('fp'); body(true); const c = K.cam(); c.near = .1; c.updateProjectionMatrix(); cur = null; eyeY = undefined; } }, M };
})();
