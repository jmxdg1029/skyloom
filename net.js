'use strict';
/* Playing with friends: up to four players in one room, joined with a code. Loaded before game.js, which gives it a kit (K) through init().
   The room server (server/) only passes messages on. What the game does with them:
   - Everyone moves their own hero, takes their own hits and keeps their own level, loot and progress.
   - In every area (a floor's open land, or its cave) one player runs the enemies and tells the others about them ten times a second. The server picks who (own).
     If that player opens a menu, falls or leaves, somebody else takes over where they stopped. MATES.mine says whether it is you here.
   - The others see those enemies a moment later (LAG), smoothly between two reports. Their hits are sent to the one who runs them.
   - The people in the streets are led by the first player nearby (fed), and whoever is chased by the city's guards runs those guards and the people they hurt (guards.js).
   - A menu doesn't stop the world: the same player keeps running the enemies, which leave you alone until you are back (K.live).
   - You have a character of its own for this, see crew in game.js.
   - The world's layout (where caves and companions are) is that of whoever opened the room. A guest's own layout comes back when they leave. */
window.MATES = (() => {
  const SERVER = window.SKYLOOM_ROOMS || 'wss://skyloom-rooms.skyloom-rooms.workers.dev'; // the address of the room server, wss://...
  let seeds;
  const VERSION = 1, MAX = 4, STEP = 100, SOON = 45, LAG = 170, NAME = 'skyloom-name', HUES = ['#8fe3ff', '#ffd76a', '#ff9ec4', '#a8f08a'];
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', KEY = Math.random().toString(36).slice(2, 14);
  const r2 = v => Math.round(v * 100) / 100, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, now = () => performance.now();
  let K = null, sock = null, on = false, id = 0, code = '', name = '', guest = false, home = null, own = {}, area = '', up = -1, mine = true, mates = new Map(), told = 0, toldF = 0, beat = 0, news = [], acks = {}, mark = 0, sent = [], seq = 0, bossT = 0, busy = false, tries = 0, open = false, wrong = '', moved = false, sure = false, feedT = 0, lead1 = null;
  try { name = localStorage.getItem(NAME) || ''; } catch (e) {}

  /* ---------- The line to the room ---------- */
  const send = t => { if (sock && sock.readyState === 1) sock.send(t); };
  const WHY = { none: 'There is no room with that code. Check it with your friend.', full: 'That room is full. Four players is the most.', taken: '', old: 'The game was updated. Reload the page and try again.', line: 'Could not reach the room server. Check your connection and try again.' };
  const dial = (make, again) => new Promise((ok, no) => {
    let s, done = false; const fail = why => { if (done) return; done = true; try { s && s.close(); } catch (e) {} no(why); };
    try { s = window.SKYLOOM_LINE ? window.SKYLOOM_LINE(code) : new WebSocket(SERVER + '/r/' + code); } catch (e) { return fail('line'); }
    const late = setTimeout(() => fail('line'), 9000);
    s.onopen = () => s.send(JSON.stringify({ t: 'hi', v: VERSION, name, key: KEY, make: make ? 1 : 0, world: make ? K.plan() : null }));
    s.onerror = () => fail('line'); s.onclose = () => { clearTimeout(late); if (!done) return fail('line'); if (sock === s) lost(); };
    s.onmessage = e => { const m = String(e.data); if (!done) { const o = JSON.parse(m); if (o.t === 'no') { clearTimeout(late); return fail(o.why); } if (o.t !== 'in') return; clearTimeout(late); done = true; sock = s; enter(o, make, again); return ok(); } if (sock === s) hear(m); };
  });
  const enter = (o, make, again) => {
    seeds=o.world?.seeds; on = true; id = o.id; name = o.name; own = o.own || {}; area = ''; up = -1; mine = true; tries = 0; clear(); (o.mates || []).forEach(add);
    if (!again) { moved = K.crew(); guest = !make; home = guest ? K.world() : null; if (guest) K.dress(o.world); K.bench(true); }
    where();
  };
  const connect = async (make, c) => {
    if (busy || on) return; if (!SERVER && !window.SKYLOOM_LINE) throw 'Playing with friends isn\'t open yet.'; busy = true;
    try { for (let k = 0; ; k++) { code = make ? Array.from({ length: 5 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join('') : c; try { await dial(make); break; } catch (why) { if (why === 'taken' && k < 5) continue; throw WHY[why] || WHY.line; } } } finally { busy = false; }
  };
  const lost = async () => { // the line dropped: you play on alone while it tries to get back in
    sock = null; clear(); own = {}; take(); K.note('Connection lost. Trying to get back to your friends.', 4);
    while (on && tries++ < 5) { await new Promise(q => setTimeout(q, 700 * tries)); if (!on) return; try { await dial(false, true); K.note('You are back with your friends.', 3); return paint(); } catch (e) {} }
    if (on) { leave(true); K.note('Could not get back to the room. Press Esc to join again.', 6); }
  };
  const leave = quiet => { if (!on) return; const s = sock; sock = null; on = false; if (s) try { s.close(); } catch (e) {} clear(); own = {}; take(); const back = guest ? home : null; home = null; guest = false; if (back) K.dress(back); else K.bench(false); if (!quiet) return K.home(); K.left(!!back, quiet); paint(); };
  addEventListener('pagehide', () => { if (sock) try { sock.close(); } catch (e) {} });

  /* ---------- What arrives ---------- */
  const hear = m => {
    const k = m[0];
    if (k === '{') { const o = JSON.parse(m); if (o.t==='cache') return K.grantCache(o); if (o.t === 'own') { own = o.own; const was = mine; mine = !(own[area] > 0) || own[area] === id; if (mine && !was) take(); else if (!mine && was) give(); }
      if (o.t === 'join') { add(o); K.note(`${o.name} joined.${harder()}`, 4); K.ding(); paint(); } if (o.t === 'bye') { const q = mates.get(o.id); if (q) { gone(q); K.note(`${q.name} left.${harder()}`, 4); paint(); } } return; }
    const i = m.indexOf('|'), q = mates.get(+m.slice(1, i)); if (!q) return; let o; try { o = JSON.parse(m.slice(i + 1)); } catch (e) { return; } if (!o || typeof o !== 'object') return;
    if (k === 'e') return ask(q, o); if (!Number.isFinite(o.T)) return;
    const d = now() - o.T; q.off = q.off === undefined || d < q.off ? d : q.off + (d - q.off) * .003; const l = k === 's' ? q.qs : q.qf; if (l.length && l[l.length - 1].T >= o.T) return; l.push(o); if (l.length > 60) l.splice(0, l.length - 60);
    if (k === 's') { q.isle = o.i; q.cave = !!o.c; q.room = o.r || ''; q.area = o.i + ':' + (o.c ? 1 : 0); q.up = !!o.u; q.arenaState = {x:o.x,z:o.z,alive:o.h>0 && !(o.b & 16)}; q.open = o.o; q.lvl = o.l; if (o.q !== undefined) K.clock(o.q); }
  };
  const find = n => K.foes.find(e => e.nid === n);
  const ask = (q, o) => { // something a friend wants from you, since you run the enemies here
    if (o.w) return WATCH.felt(o.w, q); if (o.wp) return WATCH.shaken(o.wp, q);
    if (o.innRest && typeof o.innRest === 'object') {
      const event = o.innRest;
      if (!Number.isFinite(event.started) || !Number.isFinite(event.until) ||
          event.until <= event.started || event.until-event.started > 905000 ||
          Math.abs(Date.now()-event.started)>15000) return;
      K.partyRest(event);
      return;
    }
    if (o.tod !== undefined) return lead() ? K.clock(o.tod, true) : undefined; if (!mine || q.area !== area) return;
    if (o.h) { const [n, d, heavy, block, s] = o.h, e = find(n); acks[q.id] = s; if (e && d > 0) K.struck(e, Math.min(d, 1e5), heavy, block, q); }
    if (o.p) { const e = find(o.p[0]); if (e) K.poise(e, Math.min(o.p[1], 999), q); } if (o.boss) K.recall();
  };

  /* ---------- Friends in the world ---------- */
  const add = o => { if (mates.has(o.id)) gone(mates.get(o.id)); const q = { id: o.id, name: o.name, hue: HUES[(o.id - 1) % 4], qs: [], qf: [], x: 0, y: 0, z: 0, face: 0, hp: 1, max: 1, lvl: 1, isle: -1, cave: false, room: '', area: '', up: false, open: 0, rad: .35, tall: 2, fl: 0, ko: 0, spd: 0, mate: true }; mates.set(o.id, q); };
  const gone = q => { mates.delete(q.id); if (q.g) K.drop(q.g); q.g = null; K.foes.forEach(e => { if (e.prey === q) e.prey = null; }); };
  const clear = () => { [...mates.values()].forEach(gone); news = []; acks = {}; sent = []; };
  const plate = q => { // the name over a friend's head
    const T = K.T, c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.font = '600 58px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = 'rgba(6,20,40,.85)'; x.strokeText(q.name, 256, 50); x.fillStyle = q.hue; x.fillText(q.name, 256, 50);
    const m = new T.CanvasTexture(c); m.encoding = T.sRGBEncoding; const s = new T.Sprite(new T.SpriteMaterial({ map: m, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.scale.set(1.6, .3, 1); s.position.y = 2.36; return s; };
  const body = q => { if (q.g) return; Object.assign(q, K.body()); q.tag = plate(q); q.g.add(q.tag); q.bar = K.bar(q.g, 2.12); K.scene.add(q.g); };
  const here = q => q.isle === K.S.isle && q.cave === K.cave && q.room === K.room && q.qs.length > 0;
  const pose = (q, dt) => {
    const A = q.qs[0], B = q.qs[1]; if (!A) return; const show = here(q); if (q.g) q.g.visible = show; if (!show) { q.x = A.x; q.y = A.y; q.z = A.z; q.hp = A.h; q.max = A.m; return; }
    body(q); q.g.visible = true; const rt = now() - q.off - LAG, far = B && Math.hypot(B.x - A.x, B.z - A.z) > 9, k = B && !far ? clamp((rt - A.T) / (B.T - A.T), 0, 1) : 0, C = B && !far ? B : A, f0 = q.face, b = A.b;
    q.x = lerp(A.x, C.x, k); q.y = lerp(A.y, C.y, k); q.z = lerp(A.z, C.z, k); q.face = A.f + K.angDiff(C.f, A.f) * k; q.spd = lerp(A.v, C.v, k); if (A.h < q.hp - 1) q.fl = 1; q.fl = Math.max(0, q.fl - dt * 3.6); q.hp = A.h; q.max = A.m;
    q.ko = b & 16 ? Math.min(1, q.ko + dt * 1.9) : 0; const t = (A.t || 0) + clamp((rt - A.T) / 1000, 0, .4), m = A.k && K.MOVES[A.k], live = m && t < m.dur, roll = A.d > 0 ? A.d - (rt - A.T) / 1000 : 0, s = live ? K.smooth(m.spin ? t / m.dur : (t - m.dur * .2) / (m.dur * .42)) : 0;
    q.g.position.set(q.x, q.y, q.z); q.g.rotation.y = q.face + (live && m.spin ? s * Math.PI * 2 * m.spin : 0); K.wear(q, A.a, A.w);
    const act = live ? { arm: m.a.map((v, i) => lerp(v, m.b[i], s)), k: s, alt: A.k === 's2', dash: !!m.dash, key: A.k, t, spin: m.spin || 0 } : {};
    Object.assign(act, { guard: b & 1 ? 1 : 0, roll: roll > 0 ? 1.001 - roll / .5 : 0, back: b & 64, ko: q.ko, air: b & 2 ? 1 : 0, cheer: !!(b & 32), sit: b & 4 ? 'bench' : b & 8 ? 'floor' : undefined, parry: b & 128 ? .3 : 0, combat: b & 256 ? 1 : 0, flinch: q.fl, turn: clamp(K.angDiff(q.face, f0) / (dt || 1), -6, 6) });
    if (q.pose(q.spd, dt, act)) K.dust(q.x, q.z, 1);
    const h = clamp(q.hp / q.max, 0, 1); q.bar.b.visible = h < .995 && h > 0; q.bar.c.scale.x = 1.24 * h + .001; q.bar.c.position.x = -.62 * (1 - h); q.bar.b.rotation.y = K.yaw - q.g.rotation.y; q.tag.position.y = q.bar.b.visible ? 2.36 : 2.24;
  };

  /* ---------- Enemies ---------- */
  // Difficulty follows the number of players in the room, wherever they are, and changes the moment someone joins or leaves. An enemy that is already hurt keeps the same share of its health
  const MORE = { foe: .5, boss: .6, blow: .15 }; // added for each player after the first: health of enemies and guards, health of guardians, damage of every blow
  let size = 1; const crew = () => on ? sock ? mates.size + 1 : size : 1, tough = (e, n) => 1 + (e.boss ? MORE.boss : MORE.foe) * (n - 1);
  const fit = (e, n, hp) => { const was = e.many || 1; if (was === n || !(e.hp > 0) || e.duel) return; const b = e.bars || 1, k = tough(e, n); if (e.base === undefined || e.max !== e.fitted) e.base = e.max / tough(e, was); if (e.poise0 === undefined) e.poise0 = e.poiseM;
    const m = Math.round(e.base * k / b) * b; if (hp) e.hp = e.hp >= e.max ? m : Math.max(1, Math.ceil(e.hp / e.max * m - 1e-6)); e.max = e.fitted = m; e.poiseM = e.poise0 * k; e.many = n; };
  const tune = () => { size = crew(); if (!on || mine) K.foes.forEach(e => { if (!e.folk && (!on || ours(e))) fit(e, size, true); }); K.folk.forEach(c => { if (c.folk && WATCH.isGuard(c)) fit(c, size, !c.by); }); };
  const pct = v => Math.round(v * (size - 1) * 100) + '%', harder = () => { size = crew(); return size > 1 ? ` Enemies are now set for ${size} players.` : ' Enemies are back to normal.'; };
  const calmed = e => { e.wind = 0; e.charge = 0; e.chD = 0; e.then = null; e.yell = null; e.hold = 0; if (e.boss) { e.plan = []; e.next = []; } };
  const ours = e => !e.duel && !e.folk && !!e.den === K.cave;
  const take = () => { mine = true; sent = []; K.foes.forEach(e => { if (e.hp > 0 && ours(e)) { calmed(e); e.cd = Math.max(e.cd || 0, .5 + Math.random() * .6); } }); };
  const give = () => { mine = false; sent = []; news = []; K.foes.forEach(e => { if (e.hp > 0 && ours(e)) calmed(e); }); };
  const tag = e => e.nid || (e.nid = id * 1e6 + ++mark);
  const line = e => { const b = (e.aggro ? 1 : 0) | (e.den ? 2 : 0) | (e.called ? 4 : 0) | (e.rose ? 8 : 0) | (e.down > 0 ? 16 : 0) | (e.boss ? 32 : 0), w = e.wind > 0, o = [tag(e), e.boss ? '' : e.k, r2(e.x), r2(e.z), r2(e.face), Math.round(e.hp), b, w ? r2(e.wind) : 0, w ? r2(e.w0) : 0, w && e.charge ? r2(e.charge.d0 || e.charge.d) : 0, e.stag > 0 ? r2(e.stag) : 0];
    if (e.boss) o.push([e.mv || '', e.phase, e.guard ? 1 : 0, r2(Math.max(0, e.shift)), r2(Math.max(0, e.tired)), e.raged ? 1 : 0, e.awake ? 1 : 0, e.max, e.rerun ? 1 : 0]); else if(e.packId!==undefined)o.push(null,e.packId); return o; };
  const read = (q, A) => { // one report from whoever runs the enemies here
    if (mine || own[area] !== q.id || A.p !== area) return; const ids = new Set([...A.f.map(l => l[0]), ...(A.e || []).filter(v => v[0] === 'k').map(v => v[1])]); /* the ones that just fell are still needed below */ if (A.a && A.a[id]) sent = sent.filter(h => h[2] > A.a[id]);
    K.cut(e => ours(e) && e.hp > 0 && !ids.has(e.nid));
    for (const l of A.f) {
      let e = find(l[0]); const b = l[6], X = l[11]; if (!e) { e = b & 32 ? K.guardian(!!X[8]) : K.birth(l[1], l[2], l[3], !!(b & 2)); if (!e) continue; if(l[12]!==undefined) K.pack(e,l[12]); e.nid = l[0]; e.x = l[2]; e.z = l[3]; e.face = l[4]; e.hp = l[5]; if (b & 32) { e.awake = !!X[6]; e.phase = X[1]; } } if (e.slain) continue; if (A.n > 0 && A.n < 9 && e.many !== A.n) { fit(e, A.n, true); e.nhp = undefined; }
      if (X) { e.max = e.fitted = X[7]; e.base = X[7] / tough(e, e.many || 1); e.mv = X[0] || e.mv; e.guard = !!X[2]; e.shift = X[3]; e.tired = X[4]; e.raged = X[5]; if (X[6] && !e.awake) K.rouse(e); if (X[1] > e.phase) { e.phase = X[1]; K.phase(e); } }
      const owed = sent.reduce((s, h) => s + (h[0] === e.nid ? h[1] : 0), 0), hp = l[5] - owed; if (hp < e.hp - 1 && e.nhp !== undefined && l[5] < e.nhp - owed - 1) { e.flash = .1; e.fl = 1; } e.nhp = l[5]; e.hp = Math.max(e.boss ? K.low(e) : 1, hp);
      if (b & 1 && !e.aggro) { e.alert = .45; } e.aggro = b & 1; e.called = b & 4 ? 1 : e.called; if (b & 8) e.rose = 1; if (b & 16 && !(e.down > 0)) e.down = 1.7;
      if (l[7] > 0) { e.wind = l[7]; e.w0 = l[8] || 1; e.chD = l[9]; e.charge = 0; } else if (e.wind > .15) { e.wind = 0; e.chD = 0; } e.stag = l[10];
    }
    for (const v of A.e || []) { const e = find(v[1]); if (!e) continue;
      if (v[0] === 'z' && (K.awake || K.live)) { const h = Object.assign({}, v[2], { src: e }), late = (A.T - v[3]) / 1000; if (h.t !== undefined) h.t = Math.max(.05, h.t - late); if (h.near) h.hit = h.met1 = Math.hypot(K.P.x - e.x, K.P.z - e.z) < 3.4 ? 1 : 0; K.hazard(h); }
      if (v[0] === 'x') K.clearHaz(e); if (v[0] === 'c') K.cry(e, v[2]); if (v[0] === 'k' && !e.slain) { e.hp = 0; K.kill(e); } }
  };
  const spots = A => A.map || (A.map = new Map(A.f.map(l => [l[0], l])));
  const follow = (e, dt) => { // moves an enemy that somebody else runs. Returns whether it is walking
    if (e.stag > 0) e.stag -= dt; else if (e.charge && !(e.wind > 0)) { e.charge.d -= dt; if (Math.random() < dt * 30) K.dust(e.x, e.z, 2); if (e.charge.d <= 0) { e.charge = 0; e.rel = 1; if (e.k === 'boar' && K.BOAR) e.hold = K.BOAR.HOLD; } } else if (e.hold > 0) e.hold -= dt;
    else if (e.wind > 0) { e.wind -= dt; if (e.wind <= 0) { if (e.k === 'boar' && K.BOAR) K.BOAR.slam(e); if (e.chD) { e.charge = { d: e.chD, d0: e.chD, a: e.face, v: 0 }; e.chD = 0; } else { e.rel = 1; if (!e.boss) K.swing(e); } } }
    if (e.boss) { if (e.shift > 0) e.shift -= dt; if (e.tired > 0) e.tired -= dt; }
    const q = mates.get(own[area]); if (!q || !q.qf.length) return 0; const A = q.qf[0], B = q.qf[1], a = spots(A).get(e.nid), b = B && spots(B).get(e.nid); if (!a) return 0;
    const k = b ? clamp((now() - q.off - LAG - A.T) / (B.T - A.T), 0, 1) : 0, c = b || a, x = lerp(a[2], c[2], k), z = lerp(a[3], c[3], k), jump = Math.hypot(x - e.x, z - e.z), g = jump > 4 ? 1 : Math.min(1, dt * 25), v = b ? Math.hypot(b[2] - a[2], b[3] - a[3]) / (B.T - A.T) * 1000 : 0;
    e.x += (x - e.x) * g; e.z += (z - e.z) * g; e.face += K.angDiff(a[4] + K.angDiff(c[4], a[4]) * k, e.face) * Math.min(1, dt * 18); return v > .4 && !(e.wind > 0) ? 1 : 0;
  };
  const near = () => area !== K.S.isle + ':' + (K.cave ? 1 : 0) ? [] : [...mates.values()].filter(q => q.area === area && !q.room), crowd = () => on && near().length > 0;
  const tell = (...v) => { if (mine && crowd()) news.push(v); };
  const all = () => [...(K.awake && !K.room ? [K.P] : []), ...near().filter(q => q.up)];
  const prey = (e, near = () => true) => { // who an enemy goes for: whoever is closest, and it stays on them unless someone else is clearly closer. A guardian picks again after every attack
    if (!on || !mates.size) return K.P; const l = all().filter(near); if (!l.length) return K.P; if (l.length === 1) return e.prey = l[0]; const d = q => Math.hypot(q.x - e.x, q.z - e.z), best = l.reduce((a, b) => d(b) < d(a) ? b : a);
    if (e.boss && e.pick && !(e.wind > 0)) { const l2 = l.filter(q => d(q) < 24); if (l2.length) e.prey = l2[Math.random() * l2.length | 0]; } else if (!l.includes(e.prey) || (!e.boss && d(best) * 1.35 + 1.5 < d(e.prey)) || (e.boss && d(e.prey) > 24)) e.prey = best; return e.prey; };
  const closest = (x, z) => { let d = Math.hypot(x - K.P.x, z - K.P.z); if (on) for (const q of near()) d = Math.min(d, Math.hypot(x - q.x, z - q.z)); return d; };

  /* ---------- What goes out ---------- */
  const lead = () => ![...mates.keys()].some(k => k < id); // the first player in the room keeps the clock
  const where = () => { if (!on) return; const a = K.S.isle + ':' + (K.cave ? 1 : 0), u = (K.awake || K.live) && !K.room && !document.hidden ? 1 : 0; if (a === area && u === up) return;
    if (a !== area) { area = a; news = []; sent = []; mine = !(own[a] > 0) || own[a] === id; if (!mine) K.cut(ours); bossT = 0; } up = u; beat = now(); send(JSON.stringify({ t: 'at', area, up })); };
  const feed = l => { const t = now(), near = l.filter(q => q.id > id && Math.hypot(q.x - K.P.x, q.z - K.P.z) < 90 && !q.room && !q.cave); if (!near.length || t - feedT < 280) return; feedT = t; const o = []; K.folk.forEach((c, i) => { if (c.walk && !c.rare && !c.life && !c.held && !(c.park > 0) && !c.away && near.some(q => Math.hypot(q.x - c.x, q.z - c.z) < 100)) o.push([i, Math.round(c.x * 10) / 10, Math.round(c.z * 10) / 10, r2(c.face), Math.round(c.spd * 10) / 10]); }); return o; }; // the people walking in the streets
  const choose = () => { const t = now(); lead1 = null; if (K.streets) for (const q of mates.values()) if (q.id < id && q.fedAt > t - 1500 && here(q) && Math.hypot(q.x - K.P.x, q.z - K.P.z) < 85 && (!lead1 || q.id < lead1.id)) lead1 = q; };
  const fed = c => { if (!lead1) return 0; if (c.ix === undefined) K.folk.forEach((o, i) => { o.ix = i; }); return lead1.fed.get(c.ix) || 2; };
  const heard = (q, A) => { if (A.g || q.watched) { q.watched = !!A.g; WATCH.mirror(q, A.g || null); } if (Array.isArray(A.n)) { q.fed = new Map(A.n.filter(l => Array.isArray(l) && l.length === 5 && l.every(Number.isFinite)).map(l => [l[0], l.slice(1)])); q.fedAt = now(); } };
  const mineNow = () => { const P = K.P, q = K.S.gear || {}, b = (P.guard ? 1 : 0) | (P.jump ? 2 : 0) | (P.sit ? P.sit.bench ? 4 : 8 : 0) | (P.ko ? 16 : 0) | (P.cheer > 0 ? 32 : 0) | (P.back ? 64 : 0) | (P.par > 0 ? 128 : 0) | (K.fighting ? 256 : 0);
    const o = { T: Math.round(now()), i: K.S.isle, c: K.cave ? 1 : 0, x: r2(P.x), y: r2(P.y + P.hop), z: r2(P.z), f: r2(P.face), v: r2(P.spd), h: Math.round(P.hp), m: K.maxHp(), l: K.S.lvl, o: K.S.open, b, u: up && K.awake ? 1 : 0, a: q.ai || 0, w: q.wi || 0 }; if (K.room) o.r = K.room; if (K.streets) { const l = [...mates.values()].filter(q => q.area === '0:0'), g = l.length && WATCH.pack(); if (g) o.g = g; const n = l.length && feed(l); if (n) o.n = n; } else WATCH.quiet(); if (P.mv) { o.k = P.key; o.t = r2(P.mt); } if (P.dodge > 0) o.d = r2(P.dodge); if (lead()) o.q = Math.round(K.tod * 1e4) / 1e4; return 's' + JSON.stringify(o); };
  const report = () => { tune(); const l = near(), t = Math.round(now()), f = K.foes.filter(e => ours(e) && e.hp > 0 && (e.packId!==undefined || e.boss || l.some(q => Math.hypot(q.x - e.x, q.z - e.z) < 155))).map(line), o = { T: t, p: area, f, a: acks, n: size }; if (news.length) o.e = news.splice(0, 60); send('f' + JSON.stringify(o)); };
  const pump = () => { if (!on || !sock) return; const t = now(); where(); if (t - beat > 40000) { beat = t; send(JSON.stringify({ t: 'at', area, up })); } if (!mates.size) { news.length = 0; return; }
    const close = [...mates.values()].some(here); if (t - told >= (close ? STEP : STEP * 3)) { told = t; send(mineNow()); }
    if (mine) { if (!crowd()) news.length = 0; else if (t - toldF >= STEP || (news.length && t - toldF >= SOON)) { toldF = t; report(); } } };
  setInterval(() => { if (document.hidden || (K && !K.awake)) pump(); }, 250); document.addEventListener('visibilitychange', pump);

  const run = (l, rt, f) => { while (l.length > 1 && l[1].T <= rt) { if (!l[0].done) { l[0].done = 1; if (f) f(l[0]); } l.shift(); } if (l.length && !l[0].done && l[0].T <= rt) { l[0].done = 1; if (f) f(l[0]); } };
  const frame = () => { // every picture, also while a menu is open
    if (!on) return; if (!guest && moved && K.awake && !mates.size) { moved = false; setTimeout(() => { if (on) K.note(`Your room code is ${code}. You also find it in the pause menu.`, 9); }, 1500); } pump(); for (const q of [...mates.values()]) { if (q.off === undefined) continue; const rt = now() - q.off - LAG; run(q.qs, rt, A => { try { heard(q, A); } catch (e) { console.warn(e); } }); run(q.qf, rt, A => { try { read(q, A); } catch (e) { console.warn(e); } }); if (!q.g || q.g.visible !== here(q)) pose(q, 0); }
    if (!K.awake && !K.live && !mine) K.clearHaz(); choose();
  };
  const tick = dt => { tune(); if (!on) return; mates.forEach(q => pose(q, dt)); // with the world
    if (mine && K.cave && (bossT += dt) > 1) { bossT = 0; if (K.sinceBoss() > 6 && !K.foes.some(e => e.boss) && [{ open: K.S.open }, ...near()].some(q => q.open <= K.S.isle)) K.guardian(); } }; // a friend who hasn't beaten this guardian still gets to

  const num = v => typeof v === 'number' ? r2(v) : v;
  const haz = h => { const f = h.src && h.src.folk; if (!on || !h.src || h.src.duel || h.src.by || (!f && !mine) || !crowd()) return; const o = {}; ['k', 'x', 'z', 'y', 'a', 'half', 'r', 't', 'w', 'vx', 'vz', 'v', 'max', 'dmg', 'big', 'col', 's'].forEach(k => { if (h[k] !== undefined) o[k] = num(h[k]); }); if (h.k === 'ring') { delete o.r; if (h.hit !== undefined) o.near = 1; } if (f) return WATCH.told('z', h.src, o); news.push(['z', tag(h.src), o, Math.round(now())]); };

  /* ---------- The window for it ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), asked = () => { const m = /[#&]room=([A-Za-z2-9]{5})\b/.exec(location.hash); return m ? m[1].toUpperCase() : ''; }, web = () => location.protocol === 'https:' && !window.SKYLOOM_LINE;
  const own2 = () => { const i = K.crewInfo(); return i && i.on ? '' : `<div class="mtR mtY"><small><b>${i ? `Your multiplayer character: level ${i.lvl}` : 'You start with a new multiplayer character'}</b><br>${sure ? 'This erases it for good.' : 'It has its own level, gear and progress. Your single player character stays as it is.'}</small>${i ? sure ? '<button data-mt="wipe">Erase it and start over</button><button data-mt="keep">Keep it</button>' : '<button data-mt="new">New character</button>' : ''}</div>`; };
  const form = at => `<div class="mtF"><label>Your name<input data-mt="name" maxlength="14" autocomplete="nickname" spellcheck="false" value="${esc(name)}" placeholder="Shown over your head"></label><div data-mt="who">${own2()}</div>
    <div class="mtR"><button class="go" ${at}="m-make">Start a room</button><small>You get a code to give to up to three friends. They play in your world.</small></div>
    <div class="mtR"><input data-mt="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code" placeholder="Code" value="${asked()}"><button ${at}="m-join">Join</button><small>Got a code from a friend? Type it here.</small></div><p class="mtW" role="status">${esc(wrong)}</p></div>`;
  const place = q => q.isle < 0 ? 'Arriving' : K.placeName(q);
  const inside = () => `<div class="mtC"><small>Room code</small><b>${code}</b>${web() ? '<button data-a="m-copy">Copy invite link</button>' : ''}</div><div class="mtL"><div><i style="background:${HUES[(id - 1) % 4]}"></i><span>${esc(name)}<small>You</small></span></div>${[...mates.values()].map(q => `<div><i style="background:${q.hue}"></i><span>${esc(q.name)}<small>Level ${q.lvl}, ${place(q)}</small></span><button data-a="m-go-${q.id}" ${K.canGo(q) ? '' : 'disabled'}>Go there</button></div>`).join('')}</div>
    <p>${mates.size ? 'You fight the same enemies, and everyone gets their own experience and loot.' : 'Give the code to your friends. They choose Play with friends in the main menu.'}${mates.size ? ` With ${crew()} players, enemies have ${pct(MORE.foe)} more health, guardians ${pct(MORE.boss)} more, and every blow hurts ${pct(MORE.blow)} more.` : ' Enemies get stronger with every friend who joins.'} The game goes on while you are in a menu, and enemies leave you alone there. Leaving takes you to the main menu. Your character is saved.</p><div class="row"><button class="go" data-a="resume">Keep playing</button><button data-a="m-leave">Leave the room</button></div>`;
  const wire = el => { const w = el.querySelector('[data-mt=who]'), draw = s => { sure = s; w.innerHTML = own2(); const b = w.querySelector(s ? '[data-mt=keep]' : '[data-mt=new]') || el.querySelector('[data-mt=name]'); b.focus(); }; sure = false; if (w) { w.innerHTML = own2(); w.onclick = e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const k = b.dataset.mt; if (k === 'wipe') K.crewWipe(); K.ding(); draw(k === 'new'); }; } fields(el); };
  const fields = el => el.querySelectorAll('input[data-mt]').forEach(i => { i.onkeydown = e => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); const b = el.querySelector(i.dataset.mt === 'code' || el.querySelector('[data-mt=code]').value ? '[data-a=m-join],[data-t=m-join]' : '[data-a=m-make],[data-t=m-make]'); b.click(); } }; i.onkeyup = e => e.stopPropagation(); if (i.dataset.mt === 'code') i.oninput = () => { i.value = i.value.toUpperCase().replace(/[^A-Z2-9]/g, ''); }; });
  const show = () => { open = true; K.panel('Play with friends', on ? inside() : form('data-a') + '<div class="row"><button data-a="paused">Back</button></div>'); wire(K.box); }, paint = () => { if (open && K.panelOpen('Play with friends')) show(); else open = false; };
  const go = async (what, el) => { // Start a room or Join, from the pause menu or the main menu. True once you are in
    const f = k => el.querySelector(`[data-mt=${k}]`), warn = t => { wrong = t; const w = el.querySelector('.mtW'); if (w) w.textContent = t; }, c = f('code').value.trim().toUpperCase(); name = f('name').value.trim().slice(0, 14); try { localStorage.setItem(NAME, name); } catch (e) {}
    if (what === 'm-join' && c.length !== 5) { warn('Type the five letters and numbers of the code first.'); f('code').focus(); return false; } warn(what === 'm-join' ? 'Joining' : 'Opening a room'); try { await connect(what === 'm-make', c); wrong = ''; return true; } catch (e) { warn(String(e)); return false; }
  };
  const act = async a => { if (a === 'mates') { wrong = ''; return show(); } if (a === 'm-make' || a === 'm-join') { if (await go(a, K.box)) { if (guest || moved) K.together(); else show(); } return; }
    if (a === 'm-copy') { try { await navigator.clipboard.writeText(location.origin + location.pathname + '#room=' + code); K.note('Invite link copied.', 2); K.box.querySelector('[data-a=m-copy]').textContent = 'Copied'; } catch (e) {} return; }
    if (a === 'm-leave') return leave(); if (a.startsWith('m-go-')) { const q = mates.get(+a.slice(5)); if (q && K.canGo(q)) K.goTo(q); } };
  const css = document.createElement('style'); css.textContent = `.mtF{display:grid;gap:14px;margin:0 0 14px}.mtF label{display:grid;gap:5px;font-size:15px}.mtF input{box-sizing:border-box;width:100%;min-height:42px;padding:0 12px;border:1px solid var(--line,rgba(170,215,250,.5));border-radius:0;background:rgba(12,34,64,.75);color:#fff;font:inherit;font-size:18px}.mtF input::placeholder{color:rgba(214,232,250,.6)}.mtF input:focus-visible{outline:2px solid var(--mp,#58c0ff);outline-offset:1px}.mtR{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding-top:14px;border-top:1px solid rgba(170,215,250,.25)}.mtR small,.mtL small,.mtC small{font-size:14.5px;line-height:1.3;color:var(--dim,#cfe0f2)}.mtR small{flex:1 1 200px}.mtY{padding-top:0;border-top:0}.mtY b{color:#fff;font-weight:600}.mtF .mtR input{width:120px;letter-spacing:.14em;text-transform:uppercase}.mtF .mtR input::placeholder{letter-spacing:0;text-transform:none}.card .mtW,.mtW{min-height:1.3em;margin:0;font-size:15px;color:#ffd9a0}
.mtC{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;margin:0 0 14px}.mtC b{font-size:34px;font-weight:600;letter-spacing:.16em;line-height:1;color:#fff}.mtC small{width:100%}.mtL{display:grid;margin:0 0 14px;border-top:1px solid rgba(170,215,250,.25)}.mtL>div{display:flex;align-items:center;gap:12px;min-height:50px;border-bottom:1px solid rgba(170,215,250,.25)}.mtL i{flex:none;width:10px;height:10px;transform:rotate(45deg)}.mtL span{flex:1;min-width:0}.mtL small{display:block}`; document.head.append(css);

  return { get seeds(){return on?seeds:null}, claim: (floor,seed,id)=>send(JSON.stringify({t:'cache',floor,seed,id})), init: k => { K = k; }, fed, frame, tick, follow, prey, closest, haz, connect, leave, act, go, form, wire, asked, show, ready: () => !!SERVER || !!window.SKYLOOM_LINE,
    get on() { return on; }, get name() { return name; }, get size() { return crew(); }, get force() { return 1 + MORE.blow * (crew() - 1); }, get mine() { return !on || mine; }, get guest() { return on && guest; }, get home() { return home; }, get code() { return code; }, get id() { return id; }, get list() { return [...mates.values()]; }, get own() { return own; }, get area() { return area; },
    pick: P => { if (!on || !mates.size) return P; const l = all(); return l.length ? l[Math.random() * l.length | 0] : P; }, ghosts: () => [...mates.values()].filter(q => q.g && q.g.visible), beside: r => on ? near().filter(q => q.hp > 0 && Math.hypot(q.x - K.P.x, q.z - K.P.z) < r).length : 0, around: () => on ? near().length : 0,
    arenaSurvivor: (arena,radius) => near().some(q => {
      const a=q.arenaState;
      return a?.alive && Math.hypot(a.x-arena.x,a.z-arena.z)<radius;
    }),
    members: () => [...mates.values()].map(q => ({ id: 'mate' + q.id, name: q.name, level: q.lvl, hp: q.hp, maxHp: q.max || 1, down: q.ko > 0 })),
    hit: (e, d, heavy, block) => { if (e.by) return send(`e${e.by.id}|` + JSON.stringify({ w: [WATCH.at(e), d, heavy ? 1 : 0, block ? 1 : 0] })); if (!e.nid) return; sent.push([e.nid, d, ++seq]); send(`e${own[area]}|` + JSON.stringify({ h: [e.nid, d, heavy ? 1 : 0, block ? 1 : 0, seq] })); }, poise: (e, n) => { if (e.by) return send(`e${e.by.id}|` + JSON.stringify({ wp: [WATCH.at(e), n] })); if (e.nid) send(`e${own[area]}|` + JSON.stringify({ p: [e.nid, n] })); }, recall: () => send(`e${own[area]}|{"boss":1}`),
    restParty: event => {
      if (!on) return;
      for (const mate of mates.values()) send('e' + mate.id + '|' + JSON.stringify({innRest:event}));
    },
    slept: () => { if (on && !lead()) send(`e${Math.min(...mates.keys())}|` + JSON.stringify({ tod: K.tod })); }, killed: e => tell('k', tag(e)), cried: (e, k) => tell('c', tag(e), k), cleared: e => { if (e.folk) return WATCH.told('x', e); if (e.nid) tell('x', e.nid); } };
})();
