// Speech, guardian roars and creature sounds. Every clip is a small MP3 stored as text in voices/<who>.js, so it also works when index.html is opened straight from disk.
// Speech is found by its words: say('wren', text) plays the clips whose text makes up that line. If a line is reworded without a new clip, that part stays silent.
window.SKYVOX = (() => {
  const packs = {}, wait = {}, bufs = {}, last = {}; let AC = null, out = null, wild = null, on = true, cur = null, turn = 0;
  const clean = t => String(t).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const add = (who, d) => { packs[who] = d; if (wait[who]) wait[who].done(); };
  const load = who => {
    if (wait[who]) return wait[who].p; let done; const p = new Promise(r => { done = r; }); wait[who] = { p, done };
    if (packs[who]) done(); else { const s = document.createElement('script'); s.src = 'voices/' + who + '.js'; s.onerror = () => { delete wait[who]; s.remove(); done(); }; document.head.append(s); } return p;
  };
  const init = (ctx, dest, creatures = dest) => { AC = ctx; out = dest; wild = creatures; }; // speech and creature sounds have their own volumes
  const clip = (who, k) => { // decoded once, then kept
    const id = who + '|' + k; if (bufs[id]) return bufs[id]; const s = atob(packs[who][k]), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i);
    return bufs[id] = new Promise((ok, no) => { const p = AC.decodeAudioData(a.buffer, ok, no); if (p && p.catch) p.catch(no); }).catch(() => { delete bufs[id]; return null; });
  };
  const split = (who, text) => { // the longest matching clip at each point of the line
    const P = packs[who], t = clean(text), got = []; if (!P) return got; const ks = Object.keys(P).sort((a, b) => b.length - a.length);
    for (let i = 0; i < t.length;) { const k = ks.find(q => t.startsWith(q, i)); if (k) { got.push(k); i += k.length; } else i++; } return got;
  };
  const play = (b, at, v, rate = 1, to = out) => { const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(to); s.start(at); return { s, g }; };
  const fade = (l, d) => { const t = AC.currentTime; l.forEach(n => { try { n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(0, t + d); n.s.stop(t + d + .02); } catch (e) {} }); };
  const hush = () => { turn++; if (cur && AC) fade(cur.l, .08); cur = null; };
  // begins(seconds) is told how long the line will be heard, so the subtitle can stay up with it. A line that could not load in time is dropped.
  const say = (who, text, o = {}) => {
    if (!AC || !on || !who) return; const id = who + '|' + clean(text); if (cur && cur.id === id && AC.currentTime < cur.end) return; hush(); const me = turn, t0 = performance.now();
    load(who).then(async () => {
      const ks = split(who, text); if (!ks.length) return; const bs = (await Promise.all(ks.map(k => clip(who, k)))).filter(Boolean); if (me !== turn || !on || !bs.length || performance.now() - t0 > 4000) return;
      let at = Math.max(AC.currentTime + .02, AC.currentTime + (o.delay || 0) - (performance.now() - t0) / 1000); const s0 = at, l = bs.map((b, i) => { const n = play(b, at, 1.5, o.rate || 1); at += b.duration / (o.rate || 1) + (/,$/.test(ks[i]) ? .04 : .2); return n; });
      cur = { id, l, end: at }; if (window.SKYMUSIC && SKYMUSIC.duck) SKYMUSIC.duck(at - AC.currentTime); if (o.begins) o.begins(at - AC.currentTime, s0);
    }).catch(() => {});
  };
  // Overheard small talk (chatter.js). Several conversations can be heard at once: each has its own channel (ch), placed left or right, duller and
  // quieter with distance. The more of them there are, the softer each one gets, and all of them dip while somebody speaks to the player.
  const by = new Map(); let crowd = null;
  const room = () => { if (crowd) return crowd; const g = AC.createGain(), c = AC.createDynamicsCompressor(); c.threshold.value = -26; c.knee.value = 14; c.ratio.value = 5; c.attack.value = .01; c.release.value = .25; g.connect(c); c.connect(out); return crowd = g; };
  const settle = () => { if (!crowd) return; const t = AC.currentTime; let n = 0; by.forEach((b, k) => { if (t > b.end) by.delete(k); else if (b.n) n += b.far ? .25 : 1; }); crowd.gain.setTargetAtTime((cur && t < cur.end ? .3 : 1) / Math.sqrt(Math.max(1, n)), t, .15); };
  const shush = ch => { const b = by.get(ch); if (ch === undefined) by.forEach((_, k) => shush(k)); else if (b) { b.off = 1; if (b.n) fade([b.n], .2); by.delete(ch); } };
  const volume = (v, ch, pan = 0) => { const b = by.get(ch), t = AC && AC.currentTime; if (!b || !b.n) return; b.n.g.gain.setTargetAtTime(v * 1.05, t, .12); b.lp.frequency.setTargetAtTime(b.far ? 900 : 1400 + 12000 * v * v, t, .12); if (b.pan) b.pan.pan.setTargetAtTime(pan, t, .12); };
  const aside = (who, text, o = {}) => {
    if (!AC || !on) return; const ch = o.ch || 'one'; shush(ch); const me = { end: AC.currentTime + 1.5, far: o.far }, t0 = performance.now(); by.set(ch, me);
    load(who).then(async () => { const k = split(who, text)[0], b = k && await clip(who, k); if (!b || me.off || !on || performance.now() - t0 > 1200) { if (by.get(ch) === me) by.delete(ch); return; }
      const r = o.rate || 1, v = o.v === undefined ? 1 : o.v, lp = me.lp = AC.createBiquadFilter(), pan = me.pan = AC.createStereoPanner ? AC.createStereoPanner() : null; lp.type = 'lowpass'; lp.frequency.value = o.far ? 900 : 1400 + 12000 * v * v; if (pan) { pan.pan.value = o.pan || 0; lp.connect(pan); pan.connect(room()); } else lp.connect(room());
      me.n = play(b, AC.currentTime + .02, v * 1.05, r, lp); me.end = AC.currentTime + b.duration / r; me.n.s.onended = () => { lp.disconnect(); if (pan) pan.disconnect(); }; settle(); if (o.begins) o.begins(b.duration / r); }).catch(() => {});
  };
  // Guardians and regular enemies. kind: roar, rage, death, stag, growl, alert, atk or hurt. Numbered takes are never repeated twice in a row.
  const live = {}, TRIM = { 'boss-warlord': .45 }; // per sound pack: the Crimson Warlord was too loud
  const cry = (p, kind, v = 1) => {
    if (!AC || v < .06) return; const who = p, t0 = performance.now(), big = kind === 'roar' || kind === 'rage' || kind === 'death' || kind === 'stag' || kind === 'charge';
    load(p).then(async () => {
      if (!packs[p]) return; const ks = Object.keys(packs[p]).filter(k => k.replace(/\d+$/, '') === kind); if (!ks.length) return; let k = ks[Math.random() * ks.length | 0]; if (ks.length > 1 && k === last[p + kind]) k = ks[(ks.indexOf(k) + 1) % ks.length]; last[p + kind] = k;
      const b = await clip(p, k), now = AC.currentTime; if (!b || performance.now() - t0 > (big ? 1500 : 350)) return; const c = live[who]; if (c && now < c.end) { if (c.big && !big) return; fade([c.n], .06); }
      const r = big ? 1 : .94 + Math.random() * .12; live[who] = { n: play(b, now + .01, v * (big ? 1.5 : 1.25) * (TRIM[p] || 1), r, wild), end: now + b.duration / r * .8, big };
      if (big) for (const q in packs[p]) clip(p, q); // a roar opens the fight, so get the grunts ready behind it
    }).catch(() => {});
  };
  const quiet = () => { shush(); for (const k in live) { fade([live[k].n], .15); delete live[k]; } };
  return { add, load, init, say, aside, shush, volume, settle, get heard() { return by.size; }, cry, hush, quiet, split, packs, get on() { return on; }, set on(v) { on = v; if (!v) { hush(); shush(); } }, get cur() { return cur; } };
})();
