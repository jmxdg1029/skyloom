// What a hit on the player feels like. Loaded before game.js.
//   Every enemy blow is one of three kinds: 'light' (most mobs), 'heavy' (bosses) or 'stun'. It throws you back, takes your controls for a
//   moment and then hands them back with faster attacks. Whatever you press while staggered happens the instant you recover.
//   An attack can choose its own kind: hazard({ ..., hit: 'light' | 'heavy' | 'stun' }). Otherwise kind() below decides.
//   HITS.init(kit)  HITS.land(h, src, guarded: true, or 'broken' when the block gave way)  HITS.tick(dt) true while staggered  HITS.hold(what)  HITS.rate()  HITS.frame(dt)  HITS.cam(cam)
window.HITS = (() => {
  const KIND = { // out: seconds without control. push: metres. stop: frozen moment on contact
    light: { out: .22, push: 1.4, stop: .05, shake: .35, lean: 1, kick: .6 },
    heavy: { out: .34, push: 2.8, stop: .085, shake: .6, lean: 1.15, kick: 1 },
    stun: { out: .75, push: 3.8, stop: .12, shake: .85, lean: 1.25, kick: 1.35 },
  };
  const SAFE = .45, QUICK = 1.2, RATE = 1.35, REST = 6, FADE = 7; // safe after recovering; how long and how much faster you attack; seconds between stuns; how quickly the push dies out
  let K, P, broke = false, t = 0, quick = 0, rest = 0, vx = 0, vz = 0, wish = null, now = 'light', daze = 0, spin = 0, stars = null, dir = [0, 0]; const k = { p: 0, r: 0, vp: 0, vr: 0 };
  const kind = (h, src) => {
    let r = h && h.hit; if (!r) { if (!src) r = 'light'; else if (src.duel) r = h && h.big ? 'stun' : 'light'; else if (src.boss) r = h && (h.k === 'circle' && src.mv === 'slam' || h.k === 'lane') ? 'stun' : 'heavy'; else r = Math.random() < (src.k === 'boar' || src.k === 'golem' ? .3 : .18) ? 'stun' : 'light'; }
    return r === 'stun' && rest > 0 ? (src && src.boss ? 'heavy' : 'light') : KIND[r] ? r : 'light';
  };
  const away = (h, src) => { // which way the blow throws you
    if (h && h.k === 'shot') return Math.atan2(h.vx, h.vz); if (h && h.k === 'lane') return h.a;
    const o = h && h.k === 'ring' ? h : src || h; if (!o) return P.face + Math.PI; const x = P.x - o.x, z = P.z - o.z; return Math.hypot(x, z) < .2 ? P.face + Math.PI : Math.atan2(x, z);
  };
  const shove = (a, m) => { vx = Math.sin(a) * m * FADE; vz = Math.cos(a) * m * FADE; };
  const jolt = (a, n) => { if (K.calm) return; const q = a - K.yaw(); k.vp += -Math.cos(q) * 1.0 * n; k.vr += -Math.sin(q) * 1.5 * n; };
  const land = (h, src, guarded, forcedStun = 0) => { // called by hurt() once the damage is taken
    if (P.hp <= 0) return clear(); const a = away(h, src), f = a - P.face; dir = [Math.sin(f), Math.cos(f)];
    if (guarded === 'broken') { now = 'stun'; broke = true; t = forcedStun || window.BLOCK.STUN; rest = REST; daze = 1; quick = 0; wish = null; P.mv = null; P.queue = P.dodge = P.guard = P.combo = 0; P.inv = 1; shove(a, 2.2); jolt(a, 1.2); K.jar(.12, .8); K.thump(2); K.word('Block broken'); return; }
    if (broke && forcedStun && !guarded) t = Math.max(t, forcedStun);
    if (broke) { const q = KIND[src && src.boss ? 'heavy' : 'light']; shove(a, q.push * .6); jolt(a, q.kick); K.jar(q.stop, q.shake); K.thump(0); P.inv = Math.max(P.inv, q.out + SAFE); return; } // the long stun runs its full time
    if (guarded) { shove(a, .8); jolt(a, .35); K.thump(0); return; }
    now = forcedStun ? 'stun' : kind(h, src); const q = KIND[now], duration = forcedStun || q.out, skill = P.mv && !/^s\d$/.test(P.key), firm = now === 'light' && (quick > 0 || skill); // skills and quick counterattacks push through ordinary mob hits
    shove(a, firm ? .5 : q.push); jolt(a, firm ? .4 : q.kick); K.jar(q.stop, firm ? .25 : q.shake); K.thump(now === 'stun' ? 2 : now === 'heavy' ? 1 : 0); K.spark(P.x - Math.sin(a) * .4, P.y + 1.25, P.z - Math.cos(a) * .4, now);
    P.inv = Math.max(P.inv, firm ? .5 : duration + SAFE); if (firm) return;
    t = duration; quick = 0; wish = P.queue ? 'slash' : null; P.mv = null; P.queue = 0; P.dodge = 0; P.guard = 0; P.combo = 0;
    if (now === 'stun') { rest = REST; daze = 1; K.word('Stunned'); }
  };
  const clear = () => { t = quick = vx = vz = daze = 0; wish = null; broke = false; };
  const tick = dt => { // runs while you are in control of the hero, before he moves
    rest = Math.max(0, rest - dt); quick = Math.max(0, quick - dt);
    const v = Math.hypot(vx, vz); if (v > .15) { const e = Math.exp(-FADE * dt), g = (1 - e) / FADE, n = Math.ceil(v * g / .25); for (let i = 0; i < n; i++) { P.x += vx * g / n; P.z += vz * g / n; K.collide(P, .35); } if (v > 5 && Math.random() < dt * 30) K.dust(P.x, P.z); vx *= e; vz *= e; } else vx = vz = 0;
    if (t <= 0) return false; P.hop = Math.max(0, P.hop - dt * 9); P.spd = 0; t -= dt; if (t > 0) return true;
    t = 0; broke = false; quick = QUICK; const w = wish; wish = null; if (w !== null) K.act(w); return false;
  };
  const hold = w => { if (t <= 0 || !K.on()) return false; if (!broke || t < .5) wish = w; return true; }; // pressed while staggered: kept for the moment you recover
  const frame = dt => { // looks only
    const on = t > 0 && now === 'stun'; daze = on && !broke ? 1 : on ? Math.max(.3, daze - dt * .6) : Math.max(0, daze - dt * 2.2); spin += dt * 5;
    for (let i = 0; i < 2; i++) { const h = Math.min(dt, .05) / 2; k.vp += (-150 * k.p - 17 * k.vp) * h; k.vr += (-150 * k.r - 17 * k.vr) * h; k.p += k.vp * h; k.r += k.vr * h; }
    if (!stars && K.T) { const T = K.T, g = stars = new T.Group(), m = new T.MeshBasicMaterial({ color: 0xffd23c, fog: false }), w = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? .04 : .095; w[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } const o = new T.ShapeGeometry(w); for (let i = 0; i < 5; i++) g.add(new T.Mesh(o, m)); K.scene.add(g); }
    if (stars) { stars.visible = on && !K.fp() && !K.dead(); if (stars.visible) { stars.position.set(P.x, P.y + P.hop + 1.78, P.z); stars.children.forEach((s, i) => { const a = spin + i * 1.2566; s.position.set(Math.cos(a) * .42, Math.sin(a * 2) * .05, Math.sin(a) * .42); s.quaternion.copy(K.cam().quaternion); }); } }
  };
  const sway = () => K.calm ? 0 : Math.sin(spin * .55) * .035 * daze;
  return { init(kit) { K = kit; P = kit.P; }, land, tick, hold, free(w) { if (wish === w) wish = null; }, clear, frame, rate: () => quick > 0 ? RATE : 1, act: () => ({ x: dir[0], z: dir[1], k: KIND[now].lean, slide: Math.hypot(vx, vz) > 1.5, daze: t > 0 && now === 'stun' ? 1 : 0 }),
    cam(c) { c.rotateX(k.p * .5); c.rotateZ(k.r + sway()); }, get pitch() { return -k.p; }, get roll() { return k.r + sway(); }, get daze() { return K && !K.calm ? daze : 0; }, get out() { return t; }, get quick() { return quick; }, get kind() { return now; }, get rest() { return rest; }, set rest(v) { rest = v; }, KIND };
})();
