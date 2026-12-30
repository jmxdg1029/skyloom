/* How a guardian fights: several health bars, one phase for each. game.js calls these at a handful of points and keeps the
   moves, hazards and animation to itself. The bars on screen are in bossbar.js. */
window.BOSSES = (() => {
  // per floor. hp: total health against the base in ISLES. dmg: how hard it hits. guard: phases it starts with its guard up.
  // open: seconds it stays spent after each move, axe down and not turning, so there is time to step back in and strike. Without it a guardian is back on its feet at once
  const FLOORS = [
    { hp: 1, dmg: 1.7, guard: [2], call: { 2: 2 }, open: { slam: 1.8, sweep: 1.5, slam3: 2.3, ring: 2.1 } },
    { hp: .57, dmg: 1.5, guard: [2], call: { 3: 2 } },
    { hp: .62, dmg: 1.45, guard: [2, 4], call: { 2: 2, 4: 2 } },
    { hp: .53, dmg: 1.35, guard: [2, 4], call: { 3: 2, 5: 2 } }
  ];
  // the second and last fight with a guardian. lvl: levels added, which also gives it one more health bar. hp and dmg: times the first fight. quick: shorter wind-ups. rest: shorter breaks and openings
  const HARD = { lvl: 2, hp: 1.2, dmg: 1.05, quick: .93, rest: .9 };
  const barsAt = lvl => Math.max(1, Math.round(lvl / 4) + 1); // the higher a guardian's level, the more health bars: level 5 has 2, 8 has 3, 12 has 4, 16 has 5
  const ALLY = .08;        // extra boss health for each companion who walks in with you
  const GUARD = .6;        // share of a hit that gets through a raised guard
  const SHIFT = 2.3;       // seconds a guardian can't be hurt while it changes phase
  const STRING = .8;       // extra seconds of opening after a string of moves
  const RISE = .45;        // seconds from the end of an opening to the next wind-up
  const POWER = .05;       // added damage with every phase
  let K = null;
  const spec = i => FLOORS[i], bar = e => e.max / e.bars, last = e => e.phase >= e.bars;
  const setup = (e, i) => Object.assign(e, { floor: i, bars: barsAt(e.B.lvl), phase: 1, shift: 0, guard: false, plan: [], next: [], chain: 0, twice: 0, tired: 0, told: 0, dmg0: e.dmg, sized: 0 });
  const wake = (e, allies) => { if (e.sized) return; e.sized = 1; const f = 1 + ALLY * allies; e.max = Math.round(e.max * f / e.bars) * e.bars; e.hp = e.max; };
  const floorHp = e => (e.bars - e.phase) * bar(e); // where the current bar ends

  // every hit on a guardian passes through here. Returns the damage that counts: a hit never spills into the next bar
  const take = (e, d) => { if (e.shift > 0) return 0; if (e.guard && e.stag <= 0) d *= GUARD; const room = e.hp - floorHp(e); return Math.max(1, Math.min(Math.round(d), Math.ceil(room))); };
  const room = (e, d) => e.shift > 0 ? 0 : Math.max(0, Math.min(Math.round(d), Math.ceil(e.hp - floorHp(e)))); // the same limit for a friend's hit, whose guard was already counted
  const after = e => { if (e.hp <= 0 || last(e) || e.hp > floorHp(e) + .5) return; e.hp = floorHp(e); turn(e); };
  const broken = e => { e.tired = 0; if (e.guard) { e.guard = false; return true; } };

  const show = e => { const c = FLOORS[e.floor].call[e.phase]; // how it looks and sounds, for everyone who sees it
    K.burst(e.x, e.y + 3, e.z, 46, e.B.glow, 10, .22, 5); K.wave(e.x, e.z, 9, e.B.glow); K.shake(.6); K.cry(e, 'rage'); K.heavy(); K.drop(e);
    K.banner(last(e) ? 'Final phase' : 'Phase ' + e.phase, last(e) ? e.name + ' is giving everything' : e.guard ? 'Its guard is up. Break its stance' : c ? 'It calls for help' : 'It is getting faster', 2.4);
  };
  const turn = e => { // a bar is empty: it can't be hurt for a moment, winds up a shockwave, and comes back stronger
    e.phase++; e.shift = SHIFT; e.stag = 0; e.poise = 0; e.charge = 0; e.then = null; e.yell = null; e.plan = []; e.next = []; e.chain = 0; e.twice = 0; e.tired = 0; e.eye = null; K.clear(e); e.wind = 0; e.cd = 0;
    e.dmg = e.dmg0 * (1 + POWER * (e.phase - 1)); e.guard = FLOORS[e.floor].guard.includes(e.phase); if (e.phase > e.bars / 2) e.raged = 1;
    e.mv = 'ring'; e.wind = e.w0 = SHIFT - .15; e.cd = SHIFT + .9;
    e.then = () => { const n = Math.min(3, e.phase - 1); for (let i = 0; i < n; i++) e.plan.push([i * .8, () => ring(e, 11)]); K.heavy(); K.shake(.5); };
    const c = FLOORS[e.floor].call[e.phase]; if (c) e.plan.push([.9, () => K.call(e, c)]);
    show(e);
  };
  const tick = (e, dt) => { if (e.shift > 0) e.shift -= dt; if (e.plan.length) { const due = []; e.plan = e.plan.filter(q => (q[0] -= dt) > 0 || !due.push(q[1])); if (e.stag <= 0) due.forEach(f => f()); } };

  const ring = (e, v) => { const by = Math.hypot((K.me || K.P).x - e.x, (K.me || K.P).z - e.z) < 3.4 ? 1 : 0; /* right up against it, the wave starts behind you */ return K.hazard({ k: 'ring', x: e.x, z: e.z, v, hit: by, met1: by, max: 22, src: e, dmg: e.dmg * .6 }); };
  const spot = (e, x, z, r, t, m) => K.hazard({ k: 'circle', x, z, r, t, src: e, dmg: e.dmg * m, big: 1, col: e.B.glow });
  const chase = (e, n, gap, r = 2.3) => { for (let i = 0; i < n; i++) e.plan.push([i * gap, () => { const P = K.P; spot(e, P.x, P.z, r, .95, .55); }]); }; // keeps landing where you stand, so keep moving
  const cone = (e, a, half, r, t, m = .7) => K.hazard({ k: 'cone', x: e.x, z: e.z, a, half, r, t, src: e, dmg: e.dmg * m, big: 1, col: e.B.glow });

  // which move comes next. Later phases tie moves together, then leave a longer opening once the string ends
  const pick = e => { if (e.next.length) return e.next.shift(); const m = e.B.moves[e.n++ % e.B.moves.length];
    if (e.phase > 1 && !(e.n % (last(e) ? 2 : 3))) { const k = last(e) ? 2 : 1; for (let i = 0; i < k; i++) e.next.push(e.B.moves[(e.n + 1 + i * 2) % e.B.moves.length]); e.chain = 1; }
    return m; };
  const speed = e => (1 - .2 * Math.min(1, (e.phase - 1) / 2)) * (e.rerun ? HARD.quick : 1); // shorter wind-ups, never under four fifths of the first phase
  const rest = e => { if (e.next.length) return .12; const c = e.chain; e.chain = 0; return ((c ? 1.5 : 1.05) - .1 * Math.min(3, e.phase - 1)) * (e.rerun ? HARD.rest : 1); };
  // the opening after a move, counted from its first blow. tail: how long the rest of the move still lands
  const spend = e => { const o = FLOORS[e.floor].open; if (!o || e.next.length) return rest(e); const c = e.chain, p = e.phase, tail = { slam3: p > 1 ? .81 : .56, sweep: p > 1 ? .5 : 0, ring: .2 }[e.mv] || 0; e.chain = 0; e.tired = tail + (o[e.mv] + (c ? STRING : 0)) * (e.rerun ? HARD.rest : 1); return e.tired + RISE; };
  const tire = (e, dt) => { const was = e.tired; e.tired -= dt; if (!e.told && was > 0) { e.told = 1; K.say('He is catching his breath. Step in and strike!', 3); }
    if (e.tired <= 0) e.cd = RISE + Math.min(1.2, Math.max(0, Math.hypot(K.P.x - e.x, K.P.z - e.z) - 6.5) / 3.4); }; // walks after you first if you ran far
  // what a phase adds on top of the move itself. w: when the move lands
  const more = (e, mv, a, w) => { const p = e.phase, i = e.floor; if (p < 2) return;
    if (mv === 'slam') { e.plan.push([w, () => ring(e, 10)]); if (p > 2) chase(e, 2, .6); }
    if (mv === 'sweep') { cone(e, a + Math.PI, .95, 7.5, w + .5); if (p > 2) e.plan.push([w + .2, () => cone(e, a, .8, 9.5, .85)]); } // then behind it, then in front again
    if (mv === 'slam3') { const t = p > 2 ? [-.55, .55] : [p % 2 ? .5 : -.5]; t.forEach(q => { for (let k = 0; k < 3; k++) spot(e, e.x + Math.sin(a + q) * (4 + k * 4), e.z + Math.cos(a + q) * (4 + k * 4), 2.6, w + .25 + k * .28, .6); }); }
    if (mv === 'ring') chase(e, 1 + Math.min(3, p - 1), .6);
    if (mv === 'charge' && p > 2 && !e.twice) e.plan.push([w + .55, () => ring(e, 9)]);
    if (mv === 'charge' && last(e)) { if (e.twice) e.twice = 0; else { e.twice = 1; e.next.unshift('charge'); e.chain = 1; } } // turns and charges once more
    if (mv === 'fan' && p > 2) for (let k = 0; k < 6; k++) { const q = k / 6 * 6.283 + a; spot(e, e.x + Math.sin(q) * 5.5, e.z + Math.cos(q) * 5.5, 2.3, w + .7, .6); }
    if (mv === 'rain' && p > 2) e.plan.push([w * .6, () => cone(e, Math.atan2(K.P.x - e.x, K.P.z - e.z), .5, 13, .95)]);
  };
  // for the bar on screen
  const signs = (e, danger) => ({ danger, frenzy: last(e), guard: e.guard || e.shift > 0, power: e.phase > 1, weak: e.stag > 0 || e.tired > 0 && e.wind <= 0 });
  return { FLOORS, HARD, barsAt, setup, wake, take, room, low: floorHp, show, after, broken, tick, pick, speed, spend, tire, more, signs, spec, bar, init: k => { K = k; } };
})();
