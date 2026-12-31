// The city watch, and what happens when you raise your sword against people in the city. Loaded before game.js.
//   Sword out in the city: a guard comes over and warns you. Still out after WARN seconds: the guards attack until you put it away.
//   Hit anyone: the guards attack until you die or lose them. Armed adults fight back. Unarmed shopkeepers, quest givers and guides are protected, and children cannot be hit.
//   A person in the city is one of CITY.folk. While held is set, this file moves them instead of city.js. foe is set while a guard is after you.
//   With friends: whoever the guards are after runs them (held) and tells the others about them (pack). There they only follow along (by, mirror, echo).
window.WATCH = (() => {
  const WARN = 20, LOSE = 12, SIGHT = 30, FOLK_BACK = 75, GUARD_BACK = 14; // seconds of warning; seconds unseen before they give up; how far they see (m); seconds until someone else takes a fallen person's place
  const barCount = level => Math.min(4, 1 + Math.floor(level / 10));
  const HP = l => 110 + 22 * l, DMG = l => 14 + 2 * l, RUN = 6.1; // each health bar and a guard's blows follow the guard's own level (lvl in city.js, 20). You run at 7.2, so you can outrun them
  const LINES = {
    warn: ['You there! Put that sword away!', 'Swords stay sheathed in the city. Put it away, now.'], last: ['Last warning. Put it away!'], blade: ['That is it! Guards, to me!'], blood: ['Drop your weapon! Guards, to me!'], down: ['Good. Now keep it there.'], lost: ['We lost them. Back to your posts.'], join: ['Stop right there!'],
    help: ['Help! Guards! Help!', 'Please, stop! Please!'],
  };
  let K = null, P, mode = 'calm', why = '', left = WARN, bare = 0, warden = null, lost = 0, seen = 0, call = 0, slain = 0, gap = 0, el = null, told = 0, aid = 0, news = []; // mode: calm, warn, hunt. why: 'blade' (only the sword) or 'blood' (somebody was hit)
  const rnd = (a, b) => a + (b - a) * Math.random(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), diff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), one = l => l[Math.random() * l.length | 0], folk = () => K && K.CITY ? K.CITY.folk : [];
  const isGuard = c => !!c.npc && /^guard/.test(c.npc.id), safe = c => !!c.npc && !isGuard(c) || c.tagN === 'Stall keeper', can = c => !c.small && !c.gone; // can: a blade can touch them
  const armed = c => can(c) && !!c.cityWeapon;
  const foes = () => mode === 'hunt' ? folk().filter(c => c.foe && c.hp > 0) : [], marks = () => K && K.inTown() ? folk().filter(c => !c.foe && can(c) && c.g.visible && far(c, P) < 9) : [];
  const shout = (c, k, own) => { const t = own || one(LINES[k]); if (!t) return; if (!own) tell('s', c, [k, LINES[k].indexOf(t)]); K.says(c, t, 1.4 + t.length * .055); K.voice(c, t); };

  /* ---------- the same for friends ---------- */
  const at = c => folk().indexOf(c), r2 = v => Math.round(v * 100) / 100, KEYS = ['', 'art0', 'art1', 's3'];
  const tell = (k, c, v) => { if (!c.by && K.mates().length) news.push([k, at(c), v]); }, quiet = () => { news = []; };
  const pack = () => { // everyone you have set running, fighting or lying down, and what happened since the last time
    const l = []; folk().forEach((c, i) => { if (c.held && !c.by) l.push([i, r2(c.x), r2(c.z), r2(c.face), Math.round(c.hp), (c.foe ? 1 : 0) | (c.gone ? 2 : 0) | (c.held === 'flee' ? 4 : 0) | (c.held === 'flee' && !(c.spd > .3) ? 8 : 0) | (c.held === 'home' ? 16 : 0), r2(c.spd), r2(Math.max(0, c.wind)), r2(c.w0 || 1), r2(Math.max(0, c.sw || 0)), Math.max(0, KEYS.indexOf(c.key)), r2(Math.max(0, c.stag))]); });
    const e = news.splice(0, 40); return l.length || e.length || mode === 'hunt' ? { m: mode === 'hunt' ? why : '', l, e } : null; };
  const let2 = c => { c.by = null; c.hot = c.echo = 0; if (c.gone || c.ko) revive(c); else free(c); };
  const mirror = (q, g) => { // a friend's report
    const F = folk(), ids = new Set(), me = K.me(); if (g && Array.isArray(g.l)) for (const l of g.l) {
      if (!Array.isArray(l) || l.length !== 12 || !l.every(Number.isFinite)) continue; const c = F[l[0]], b = l[5]; if (!c || c.away) continue;
      if (c.held && !c.by) { if (q.id > me) continue; if (warden === c) warden = null; K.clear(c); c.foe = false; } else if (c.by && c.by !== q && c.by.id < q.id && K.mates().includes(c.by)) continue; // both after the same person: the one who came first decides
      const fresh = c.by !== q; hold(c, 'mate'); c.by = q; ids.add(c); c.foe = false; c.hot = b & 1; if (fresh && !(b & 2)) { c.low = c.hp <= c.max / c.bars ? 1 : 0; }
      if (l[4] < c.hp - 1 && !fresh && !(b & 2)) { c.fl = 1; c.flash = .12; } if (!(c.mute > K.time()) || l[4] < c.hp) c.hp = Math.max(b & 2 ? 0 : 1, l[4]); if (b & 1 && c.hp > c.max / c.bars) c.low = 0;
      if (b & 2 && !c.gone) { c.hp = 0; c.gone = .001; c.ko = .001; c.bar.b.visible = false; if (fresh) { c.x = l[1]; c.z = l[2]; } K.drop(c); K.faint(c); } else if (!(b & 2) && c.gone) { K.revive(c); c.gone = c.ko = 0; c.g.visible = true; }
      if (l[7] > 0) { c.wind = l[7]; c.w0 = l[8] || 1; } else if (l[9] > 0 && c.wind > 0) { c.wind = 0; K.sfx.swing(); } else c.wind = 0; c.sw = l[9]; c.key = KEYS[l[10]] || 'art0'; c.stag = l[11]; c.echo = { x: l[1], z: l[2], face: l[3], spd: l[6], cower: b & 8, home: b & 16 }; }
    for (const c of F) if (c.by === q && !ids.has(c)) let2(c); const m = g ? g.m : '';
    if (m && m !== q.hunted) { if (far(q, P) < 60) { K.alarm(); K.note('The guards are after ' + q.name + '.', 3); if (m === 'blood') F.forEach(c => { if (!c.held && !c.gone && !isGuard(c) && far(c, q) < 22) { K.quiet(c); c.scare = 8 + Math.random() * 3; } }); } } q.hunted = m;
    if (g && Array.isArray(g.e)) for (const [k, i, v] of g.e) { const c = F[i]; if (!c || c.by !== q && k !== 's') continue; if (k === 'x') K.clear(c); if (k === 's' && v && LINES[v[0]] && LINES[v[0]][v[1]]) { K.says(c, LINES[v[0]][v[1]], 1.4 + LINES[v[0]][v[1]].length * .055); K.voice(c, LINES[v[0]][v[1]]); }
      if (k === 'z' && v && /^(cone|lane)$/.test(v.k) && K.time) K.hazard(Object.assign({}, v, { src: c })); } };
  const echo = (c, dt) => { // someone a friend runs
    if (!K.mates().includes(c.by)) return let2(c); if (c.gone) { c.gone += dt; c.ko = Math.min(1, c.ko + dt * 1.9); if (c.gone < 2.2) { c.spd = 0; c.g.position.set(c.x, c.y = K.height(c.x, c.z), c.z); c.pose(0, dt, { ko: c.ko }); K.flash(c, dt); } else c.g.visible = false; return; }
    const e = c.echo, jump = far(c, e) > 6, k = jump ? 1 : Math.min(1, dt * 9); c.x += (e.x - c.x) * k; c.z += (e.z - c.z) * k; c.face += diff(e.face, c.face) * (jump ? 1 : Math.min(1, dt * 10)); c.spd += (e.spd - c.spd) * Math.min(1, dt * 9);
    if (c.stag > 0) { c.stag -= dt; return show(c, dt, { flinch: 1.2, land: c.stag > .5 }); } if (c.wind > 0) { c.wind -= dt; return show(c, dt, K.swing(c.key, .2 * clamp(1 - c.wind / c.w0, 0, 1))); } if (c.sw > 0) { c.sw -= dt; return show(c, dt, K.swing(c.key, 1 - clamp(c.sw - profile(c).recovery + .4, 0, .4) / .4 * .75)); }
    show(c, dt, e.cower ? { do: K.cower } : (isGuard(c) || c.hot) && !e.home ? { combat: 1 } : {}); };
  const felt = (l, q) => { const c = folk()[l[0]]; if (c && c.held && !c.by && c.hp > 0 && l[1] > 0) K.struck(c, Math.min(l[1], 1e5), l[2], l[3], q); }, shaken = (l, q) => { const c = folk()[l[0]]; if (c && c.held && !c.by && c.hp > 0) K.shake(c, Math.min(l[1], 999)); }; // a friend's blade on someone you run

  /* ---------- getting ready to fight ---------- */
  const arm = c => { if (c.folk) return c; const g = isGuard(c), fighter = armed(c); c.b = c.g; Object.assign(c, { folk: 1, k: 'folk', rad: .4, tall: 2, poise: 0, poiseM: g || c.fullArmor ? 95 : fighter ? 52 : 1e9, stag: 0, wind: 0, cd: 1, kx: 0, kz: 0, col: 0xcfe6f8, flash: 0, fl: 0, hx: c.x, hz: c.z, bar: K.bar(c.g, 2.3) }); c.bars = fighter || g ? barCount(c.lvl) : 1; c.max = c.hp = c.bars * (g ? HP(c.lvl) : fighter ? Math.round((64 + 14 * c.lvl) * (c.fullArmor ? 1.5 : 1)) : 26 + 9 * c.lvl); if (c.bars > 1) layers(c.bar, c.bars); return c; };
  const layers = (q, count) => {
    const colors = [0xea3942, 0xffa814, 0x75dc91, 0x7fc8ff];
    q.colors = colors.slice(0, count).map(color => {
      const material = q.c.material.clone();
      material.color.set(color);
      return material;
    });
    q.under = q.c.clone();
    q.under.position.z = .006;
    q.b.add(q.under);
    q.n = q.colors.map((_, i) => {
      const label = K.CITY.label('x' + (i + 1), '');
      label.scale.set(2.6, .65, 1);
      label.position.set(.98, -.08, .02);
      q.b.add(label);
      return label;
    });
  };
  const hold = (c, m) => { arm(c); if (!c.held) { K.quiet(c); c.way = null; c.re = 0; c.stuck = 0; c.avoidTime = 0; c.avoidAngle = 0; } c.held = m; c.eye = null; c.scare = 0; if (c.tag) c.tag.visible = false; if (c.spot) c.spot.r = -9; };
  const nearestNode = c => { const N = K.CITY.nodes; let b = 0, m = 1e9; N.forEach((n, i) => { const d = n.ok && n.to.length ? Math.hypot(n.x - c.x, n.z - c.z) : 1e9; if (d < m) { m = d; b = i; } }); return b; };
  const free = c => { // back to everyday life
    c.held = 0; c.burstUntil = 0; c.by = null; c.hot = 0; c.foe = false; c.wind = c.stag = c.poise = 0; c.gone = 0; c.hp = c.max; if (c.bar) c.bar.b.visible = false; c.spd = 0; if (c.walk) { c.at2 = nearestNode(c); c.from = -1; } else { c.x = c.hx; c.z = c.hz; if (c.spot) c.spot.r = c.spot.r0; } };
  const revive = c => { K.revive(c); c.ko = 0; c.g.visible = true; c.pose(0, 0, {}); free(c); };

  /* ---------- finding a way through the streets ---------- */
  const open = (a, b) => { const d = far(a, b), n = Math.ceil(d / .7), sx = (b.z - a.z) / (d || 1) * .32, sz = -(b.x - a.x) / (d || 1) * .32; for (let i = 1; i < n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = K.height(x, z) + .15; if (K.CITY.blocked(x + sx, z + sz, y) || K.CITY.blocked(x - sx, z - sz, y)) return false; } return true; };
  const route = (c, to) => { // shortest walk over the street network
    const N = K.CITY.nodes, a = nearestNode(c), b = nearestNode(to), D = new Float64Array(N.length).fill(1e9), from = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length); D[a] = 0;
    for (;;) { let i = -1, m = 1e9; for (let k = 0; k < N.length; k++) if (!done[k] && D[k] < m) { m = D[k]; i = k; } if (i < 0 || i === b) break; done[i] = 1; for (const j of N[i].to) if (N[j].ok) { const d = m + far(N[i], N[j]); if (d < D[j]) { D[j] = d; from[j] = i; } } }
    if (a !== b && from[b] < 0) return []; const l = []; for (let i = b; i >= 0; i = from[i]) l.unshift(N[i]); return l; };
  const go = (c, to, v, dt) => { // one step towards a place. Returns the distance left
    const d = far(c, to); c.re -= dt; if (c.re <= 0) { c.re = rnd(.5, .8); if (d < 45 && open(c, to)) c.way = null; else { if (!c.way || !c.way.length || far(c.aim, to) > 7) { c.way = route(c, to); c.aim = { x: to.x, z: to.z }; } while (c.way.length > 1 && open(c, c.way[1])) c.way.shift(); } }
    let q = to; if (c.way && c.way.length) { q = c.way[0]; if (far(c, q) < 1) { c.way.shift(); q = c.way[0] || to; } }
    c.spd += (v - c.spd) * Math.min(1, dt * 6); c.avoidTime = Math.max(0, (c.avoidTime || 0) - dt); const a = Math.atan2(q.x - c.x, q.z - c.z) + (c.avoidTime > 0 ? c.avoidAngle : 0), x = c.x, z = c.z;
    c.face += diff(a, c.face) * Math.min(1, dt * 9); c.x += Math.sin(a) * c.spd * dt; c.z += Math.cos(a) * c.spd * dt; K.collide(c, .3);
    c.stuck = Math.hypot(c.x - x, c.z - z) < c.spd * dt * .3 ? c.stuck + dt : Math.max(0, c.stuck - dt * .5); if (c.stuck > .5 && c.avoidTime <= 0) { c.avoidTime = .55; c.avoidAngle = Math.random() < .5 ? 1.35 : -1.35; c.way = null; c.re = .6; }
    return d; };
  const show = (c, dt, act) => { // puts them where they now are
    if (c.kx || c.kz) { c.x += c.kx * dt * .6; c.z += c.kz * dt * .6; const k = Math.exp(-9 * dt); c.kx *= k; c.kz *= k; if (Math.abs(c.kx) + Math.abs(c.kz) < .05) c.kx = c.kz = 0; K.collide(c, .3); }
    c.y = K.height(c.x, c.z); c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.face; c.g.visible = true; c.fl = Math.max(0, c.fl - dt * 4); if (c.fl > 0) act.flinch = Math.max(act.flinch || 0, c.fl); act.drawWeapon = !!(c.foe || c.hot || c.prey); c.pose(c.spd, dt, act); K.flash(c, dt);
    const b = c.bar; b.b.visible = c.hp > 0 && (c.hunterNPC ? !!(c.prey || c.foe) : c.hp < c.max || !!c.foe || !!c.hot); if (c.tag) { c.tag.visible = c.held !== 'home' && far(c, P) < 16 && (!c.foe || far(c, P) > 2.9); const k = clamp(far(c, P) / 7, .5, 1.5); c.tag.scale.set(1.35 * k, .3375 * k, 1); c.tag.position.y = 2.36 + .2 * k; }
    if (b.b.visible) { let f = clamp(c.hp / c.max, 0, 1); if (b.n) {
      const remaining = f * c.bars;
      const index = Math.min(c.bars - 1, Math.max(0, Math.ceil(remaining) - 1));
      f = remaining - index;
      b.under.visible = index > 0;
      if (index > 0) b.under.material = b.colors[index - 1];
      b.n.forEach((label, i) => { label.visible = i === index; });
      b.c.material = b.colors[index];
      if (c.foe && index === 0 && !c.low) {
        c.low = 1; c.wind = 0; c.stag = Math.max(c.stag, .9); K.clear(c); K.broke(c);
      }
    } b.c.scale.x = 1.24 * f + .001; b.c.position.x = -.62 * (1 - f); b.b.rotation.y = K.yaw() - c.face; b.b.scale.setScalar(.7 * clamp(far(c, P) / 6, .3, 1)); } };

  /* ---------- the watch ---------- */
  const spare = () => folk().filter(c => isGuard(c) && !c.away && !c.park && !c.gone && !c.foe && !c.by).sort((a, b) => far(a, P) - far(b, P));
  const muster = n => { // keeps n guards on you
    let have = foes().filter(isGuard).length;
    for (const c of spare()) {
      if (have >= n) break;
      enlist(c);
      have++;
    }
  };
  const enlist = c => { hold(c, 'hunt'); c.foe = true; c.low = 0; c.hp = c.max; c.cd = rnd(.5, 1.1); };
  const wanted = () => why === 'blade' ? 2 : slain > 1 ? 4 : 3;
  const hunt = (w, from) => { const fresh = mode !== 'hunt'; if (!fresh && why === 'blood') return; why = w; mode = 'hunt'; lost = 0; seen = 5; if (warden && !warden.foe) enlist(warden); warden = null; muster(wanted()); call = 5; if (!fresh) return;
    K.alarm(); const l = foes().sort((a, b) => far(a, P) - far(b, P))[0]; if (l) shout(l, w); };
  const calm = say => { const l = foes().sort((a, b) => far(a, P) - far(b, P))[0] || warden; mode = 'calm'; why = ''; bare = 0; lost = 0; slain = 0; warden = null; folk().forEach(c => { if ((isGuard(c) || c.held === 'hunt') && c.held && !c.by && !c.gone) { K.clear(c); K.drop(c); c.foe = false; c.held = 'home'; c.wind = c.stag = 0; c.way = null; } }); if (say && l && far(l, P) < 40) shout(l, say); };
  const panic = (r, t) => { let n = 0; folk().forEach(c => { if (c.gone || c.held || isGuard(c) || far(c, P) > r) return; K.quiet(c); c.scare = t + Math.random() * 3; if (c.walk) c.turnBack && c.turnBack(); else if (!safe(c) && far(c, P) < 12 && n++ < 6) flee(c); }); K.menace(t + 10); };
  const flee = c => { hold(c, 'flee'); const l = K.CITY.nodes.filter(n => n.ok && n.to.length && far(n, c) < 45 && far(n, P) > far(c, P) + 14); c.run = l.length ? one(l) : { x: c.x * 2 - P.x, z: c.z * 2 - P.z }; c.scared = 9; };
  const crime = c => { K.S; const fresh = mode !== 'hunt' || why !== 'blood'; panic(22, 8); hunt('blood', c); if (fresh || aid <= 0) { aid = 4; const l = folk().filter(q => q !== c && !q.npc && !q.small && !q.gone && !safe(q) && far(q, P) < 16).sort((a, b) => far(a, P) - far(b, P))[0]; if (l) shout(l, 'help'); } };

  /* ---------- called by the game when a blade lands ---------- */
  const struck = (c, from) => { // false when the blow does nothing
    arm(c);
    if (from !== P) return !!c.foe;
    if (c.hunterNPC) {
      if (c.prey) c.prey.hunter = null;
      c.prey = null;
      c.foe = true;
      c.mode = 'hostile';
      c.stag = Math.max(c.stag, .3);
      c.g.rotation.set(0,c.face,0);
      return true;
    }
    if (armed(c) && !c.by) {
      if (!c.foe) enlist(c);
      crime(c);
      return true;
    }
    if (safe(c)) { if (K.time() > (c.no || 0)) { c.no = K.time() + .8; K.ward(c); const s = K.armed(c); if (s && K.time() > (c.said || 0)) { c.said = K.time() + 6; shout(c, '', s); } crime(c); } return false; }
    if (!isGuard(c) && !c.held) flee(c); crime(c); return true; };
  // Cap burst damage so an overleveled hit or multi-hit skill gives armed NPCs time to react.
  const limitDamage = (c, damage, addPunish = true) => {
    if (!can(c)) return damage;
    const now = K.time();
    if (!(now < c.burstUntil)) {
      c.burstUntil = now + .8;
      c.burstDamage = 0;
    }
    const allowed = Math.max(0, Math.floor(c.max * .4) - c.burstDamage);
    const punish = addPunish && c.foe && c.sw > 0 ? Math.round(damage * 1.25) : damage;
    const applied = Math.min(punish, allowed);
    c.burstDamage += applied;
    return applied;
  };
  const fell = c => {
    if (c.hunterNPC) {
      if (c.prey) c.prey.hunter = null;
      c.prey = null; c.foe = false; c.hp = 0; c.out = 1;
      c.bar.b.visible = false; K.clear(c);
      return;
    } if (c.by) { c.hp = 1; c.mute = K.time() + .6; return; } hold(c, 'dead'); c.hp = 0; c.foe = false; c.gone = .001; c.ko = .001; c.bar.b.visible = false; K.clear(c); K.drop(c); K.faint(c); if (isGuard(c)) { slain++; call = Math.min(call, 3); } panic(24, 12); };
  const cry = () => {}; // people have no recorded grunts
  const infront = a => { let b = null, m = 1; for (const c of marks()) { const d = far(c, P); if (d > 3) continue; const q = Math.abs(diff(Math.atan2(c.x - P.x, c.z - P.z), a)); if (q < m) { m = q; b = c; } } return b; };

  const attacks = {
    spear: { key: 'art1', wind: .66, recovery: .95, range: 4, shape: { k: 'lane', w: .6, r: 4.6 } },
    sword: { key: 'art0', wind: .72, recovery: .9, range: 2.8, shape: { k: 'cone', half: 1.05, r: 3.2 } },
    great: { key: 's3', wind: .98, recovery: 1.25, range: 3.1, shape: { k: 'cone', half: .82, r: 3.65 } },
    hammer: { key: 's3', wind: .94, recovery: 1.2, range: 2.55, shape: { k: 'cone', half: .75, r: 3 } },
  };
  const profile = c => attacks[c.cityWeapon] || attacks.sword;
  /* ---------- a guard in a fight ---------- */
  const fight = (c, dt) => {
    const attack = profile(c);
    const d = far(c, P), a = Math.atan2(P.x - c.x, P.z - c.z), on = K.state() === 'play'; let act = { combat: 1 }; c.cd -= dt; c.sw = (c.sw || 0) - dt;
    if (c.stag > 0) { c.stag -= dt; c.spd = 0; return show(c, dt, { flinch: 1.2, land: c.stag > .5 }); }
    if (c.wind > 0) { c.wind -= dt; c.spd = 0; act = K.swing(c.key, .2 * clamp(1 - c.wind / c.w0, 0, 1)); if (c.wind <= 0) { c.sw = attack.recovery; K.sfx.swing(); if (c.key === 'art1') { c.kx = Math.sin(c.face) * 7; c.kz = Math.cos(c.face) * 7; } } return show(c, dt, act); }
    if (c.sw > 0) { c.spd = 0; return show(c, dt, K.swing(c.key, 1 - clamp(c.sw - attack.recovery + .4, 0, .4) / .4 * .75)); }
    if (!on) { c.spd = 0; return show(c, dt, act); }
    if (!c.hunterNPC && !K.inTown()) { const post = { x: clamp(P.x, -3, 3), z: 150 }; if (far(c, post) > 3) go(c, post, RUN, dt); else { c.spd = 0; c.face += diff(a, c.face) * Math.min(1, dt * 6); } return show(c, dt, act); }
    if (d > attack.range || !open(c, P)) { go(c, P, d > 30 ? RUN + 1.5 : RUN, dt); }
    else { c.face += diff(a, c.face) * Math.min(1, dt * 9);
      if (c.cd <= 0 && gap <= 0) { gap = .5; c.key = attack.key; c.wind = c.w0 = attack.wind; c.cd = c.wind + attack.recovery + rnd(.35, .7); c.face = a; c.spd = 0; const h = { x: c.x, z: c.z, a, src: c, dmg: Math.round((isGuard(c) ? DMG(c.lvl) : 8 + 1.6 * c.lvl) * (c.fullArmor && !isGuard(c) ? 1.25 : 1)), t: c.w0 }; K.hazard(Object.assign(h, attack.shape)); }
      else { if (Math.random() < dt * .6) c.turn = -(c.turn || 1); const b = d < 1.9 ? a + Math.PI : a + (c.turn || 1) * 1.57, v = d < 1.9 ? 2.4 : 1.5; c.spd = v; c.x += Math.sin(b) * v * dt; c.z += Math.cos(b) * v * dt; K.collide(c, .3); } }
    for (const o of folk()) if (o !== c && o.foe) { const q = far(o, c); if (q < 1.2 && q > .01) { c.x += (c.x - o.x) / q * (1.2 - q) * .3; c.z += (c.z - o.z) / q * (1.2 - q) * .3; } }
    show(c, dt, act); };
  const move = (c, dt) => {
    if (c.by) return echo(c, dt);
    if (c.gone) { c.gone += dt; c.ko = Math.min(1, c.ko + dt * 1.9); if (c.gone < 2.2) { c.spd = 0; c.pose(0, dt, { ko: c.ko }); K.flash(c, dt); } else c.g.visible = false; if (c.gone > (isGuard(c) ? GUARD_BACK : FOLK_BACK)) { const s = c.walk ? null : { x: c.hx, z: c.hz }; if (s ? far(s, P) > 40 || !K.inTown() : 1) { if (c.walk) K.CITY.send(c, 42, 76); revive(c); c.g.visible = false; } } return; }
    if (c.held === 'hunt') return c.foe ? fight(c, dt) : (c.held = 'home', 0);
    if (c.held === 'warn') { const d = far(c, P); if (d > 4.2 || !open(c, P)) go(c, P, d > 9 ? RUN : 2.6, dt); else { c.spd = 0; c.face += diff(Math.atan2(P.x - c.x, P.z - c.z), c.face) * Math.min(1, dt * 7); } return show(c, dt, { combat: 1 }); }
    if (c.held === 'home') { c.fl = 0; if (c.walk) { c.g.visible = true; return free(c); } const h = { x: c.hx, z: c.hz }; if (far(c, h) < .6 || far(c, P) > 60 && far(h, P) > 60 || c.stuck > 2 && far(c, P) > 25) return free(c); go(c, h, 2.6, dt); return show(c, dt, {}); }
    if (c.held === 'flee') { c.scared -= dt; const d = far(c, P); if (c.scared < 0 && c.walk && d > 12) return free(c); if (!c.walk && c.scared < 0 && d > 40 && far({ x: c.hx, z: c.hz }, P) > 40) return free(c);
      if (c.scared > 0 && far(c, c.run) > 1.5) { go(c, c.run, 4.3, dt); return show(c, dt, {}); } c.spd = 0; if (d < 9 && c.scared < 0) flee(c); return show(c, dt, { do: K.cower }); } };

  /* ---------- the warning ---------- */
  const hud = () => { if (!el) return; const warn = mode === 'warn', on = (warn || mode === 'hunt') && K.state() === 'play', t = on ? warn ? 'Put your sword away' : 'The guards are after you' : '', n = !on ? '' : warn ? String(Math.ceil(left)) : lost > .5 ? 'Losing them' : why === 'blade' ? 'Put your sword away' : 'Get out of their sight', f = warn ? left / WARN : 1 - lost / LOSE;
    if (el.hidden !== !on) el.hidden = !on; if (!on) return; el.className = warn ? left < 6 ? 'hot' : '' : 'hot'; const [b, i, s] = el.children; if (b.textContent !== t) b.textContent = t; if (s.textContent !== n) s.textContent = n; i.firstChild.style.transform = `scaleX(${clamp(f, 0, 1).toFixed(3)})`; };
  const tick = dt => {
    if (!K) return; gap -= dt; aid -= dt; const town = K.inTown(), play = K.state() === 'play', out = !K.sheathed();
    if (play && mode !== 'hunt') {
      if (town && out) { bare += dt; if (mode === 'calm' && bare > .8) { if (!warden || warden.gone) { const l = spare(), c = l.find(q => far(q, P) < 34) || l.find(q => q.walk) || l[0]; if (c) { hold(c, 'warn'); warden = c; } }
          if (warden && (far(warden, P) < 13 && open(warden, P) || bare > 5)) { mode = 'warn'; told = 0; shout(warden, 'warn'); K.sfx.no(); } }
        if (mode === 'warn') { left -= dt; if (left < 8 && !told) { told = 1; if (warden) shout(warden, 'last'); } if (left <= 0) { left = WARN; hunt('blade'); } } }
      else { bare = 0; if (mode === 'warn' || warden) calm(mode === 'warn' && town ? 'down' : ''); left = Math.min(WARN, left + dt); }
    }
    if (mode === 'hunt' && play) {
      const l = foes(); let m = 1e9; l.forEach(c => { m = Math.min(m, far(c, P)); }); if (town && m < SIGHT) { lost = 0; seen = 5; } else { lost += dt; seen -= dt; }
      if (why === 'blade' && !out) calm('down'); else if (lost > LOSE) { calm('lost'); K.banner('You lost the guards', '', 2.4); } else if ((call -= dt) < 0) { call = 4; if (town && seen > 0) { const n = l.length; muster(wanted()); const c = foes().find(q => !l.includes(q)); if (c && foes().length > n) shout(c, 'join'); } }
    }
    if (mode === 'hunt' && play && town && lost < 1 && foes().filter(isGuard).length < 5) { const c = spare().find(q => far(q, P) < (why === 'blood' ? 18 : 10) && open(q, P)); if (c) { enlist(c); shout(c, 'join'); } } // whoever you run past joins in
    if (K.near()) for (const c of folk()) if (c.held) move(c, dt); hud(); };
  const reset = () => { if (!K) return; mode = 'calm'; why = ''; left = WARN; bare = lost = slain = 0; warden = null; folk().forEach(c => { if (c.held) { K.drop(c); revive(c); } c.scare = 0; }); hud(); };

  const CSS = '#watch{position:absolute;left:50%;top:86px;transform:translateX(-50%);display:grid;justify-items:center;gap:5px;color:#fff;text-align:center;white-space:nowrap;text-shadow:0 0 3px rgba(20,26,32,.95),0 1px 3px rgba(20,26,32,.9)}#watch[hidden]{display:none}#watch b{font-size:20px;font-weight:600}#watch i{display:block;width:210px;height:4px;background:var(--ui-track,rgba(188,212,240,.4));overflow:hidden}#watch i u{display:block;height:100%;background:var(--ui-gold,#ffd23c);transform-origin:0 50%}#watch.hot i u{background:var(--ui-red,#f0221c)}#watch span{font-size:16px}.cine #watch{visibility:hidden}@media(max-width:700px){#watch{top:178px}#watch b{font-size:17px}#watch i{width:150px}}@media(max-height:500px){#watch{top:58px}}';
  const init = k => { K = k; P = k.P; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); el = document.createElement('div'); el.id = 'watch'; el.hidden = true; el.setAttribute('role', 'status'); el.innerHTML = '<b></b><i><u></u></i><span></span>'; k.root.append(el); };
  return { arm, show, fight, pack, mirror, quiet, felt, shaken, at, told: (k, c, v) => tell(k, c, v), theirs: () => folk().filter(c => c.hot && c.hp > 0), init, tick, reset, struck, limitDamage, fell, cry, foes, marks, infront, LINES, WARN, get mode() { return mode; }, get why() { return why; }, get left() { return left; }, set left(v) { left = v; }, get lost() { return lost; }, get warden() { return warden; }, get hot() { return mode === 'hunt'; }, isGuard, safe };
})();
