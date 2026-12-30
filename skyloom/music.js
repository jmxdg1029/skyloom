// Background music: one recorded-instrument theme per place, in music/<place>.js. Each is an MP3 stored as text, so it also plays when index.html is opened straight from disk.
// The game calls want('town'), want('isle2') or want(null) every frame. Themes load the first time they are needed, crossfade, and loop with the last echoes ringing over the restart.
window.SKYMUSIC = (() => {
  const VOL = .42, packs = {}, wait = {}, failed = {}; let AC = null, bus = null, cur = null, key = null, turn = 0, on = true, duckT = 0;
  try { on = localStorage.getItem('skyloom-music') !== 'off'; } catch (e) {}
  const add = (k, loop, mp3) => { packs[k] = { loop, mp3 }; };
  const load = k => wait[k] || (wait[k] = new Promise(done => { if (packs[k]) return done(); const s = document.createElement('script'); if (k === 'menu') s.fetchPriority = 'high'; s.src = 'music/' + k + '.js'; s.onload = done; s.onerror = () => { s.remove(); delete wait[k]; done(); }; document.head.append(s); }));
  const decode = k => { const s = atob(packs[k].mp3), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return new Promise((ok, no) => { const p = AC.decodeAudioData(a.buffer, ok, no); if (p && p.catch) p.catch(no); }); };
  const ramp = (g, to, d) => { const t = AC.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + d); };
  const level = (d = .4) => { if (AC) ramp(bus.gain, !on || document.hidden ? 0 : AC.currentTime < duckT ? VOL * .45 : VOL, d); };
  const init = (ctx, dest) => { if (AC) return; AC = ctx; bus = AC.createGain(); bus.gain.value = 0; bus.connect(dest); level(); setInterval(feed, 1000); if (AC.addEventListener) AC.addEventListener('statechange', () => feed()); document.addEventListener('visibilitychange', () => level(.3)); };
  const feed = () => { // always keeps the next time round booked well ahead, so a busy or hidden page can't leave a gap
    const c = cur; if (!c || AC.state !== 'running') return; while (c.next < AC.currentTime + 75) { const s = AC.createBufferSource(); s.buffer = c.buf; s.connect(c.g); s.start(Math.max(c.next, AC.currentTime)); c.src.push(s); s.onended = () => { c.src = c.src.filter(q => q !== s); }; c.next += c.loop; }
  };
  const stop = d => { const c = cur; cur = null; if (!c) return; ramp(c.g.gain, 0, d); c.src.forEach(s => { try { s.stop(AC.currentTime + d + .05); } catch (e) {} }); setTimeout(() => c.g.disconnect(), d * 1000 + 300); };
  const start = k => {
    const me = ++turn; load(k).then(() => packs[k] ? decode(k) : null).then(buf => {
      if (me !== turn) return; if (!buf) { failed[k] = 1; return; }
      const g = AC.createGain(); g.gain.value = 0; g.connect(bus); cur = { k, buf, g, loop: packs[k].loop, next: AC.currentTime + .1, src: [] }; feed(); ramp(g.gain, 1, .6);
    }).catch(() => { if (me === turn) failed[k] = 1; });
  };
  // Returns false when there is no theme for this place, so the game can fall back to its own notes.
  const want = k => {
    if (!AC) return false; if (!on) return true;
    if (k !== key) { const night = k && key && k.split('-')[0] === key.split('-')[0]; key = k; turn++; stop(k ? night ? 4 : 1.6 : .8); if (k && !failed[k]) start(k); }
    return !!k && !failed[k];
  };
  const toggle = () => { on = !on; try { localStorage.setItem('skyloom-music', on ? 'on' : 'off'); } catch (e) {} if (AC) { level(.4); if (!on) { turn++; key = null; stop(.4); } } return on; };
  const duck = s => { if (!AC) return; duckT = Math.max(duckT, AC.currentTime + s); level(.25); setTimeout(() => { if (AC.currentTime >= duckT - .05) level(.9); }, s * 1000 + 60); };
  return { add, init, want, toggle, duck, get on() { return on; }, get now() { return cur && cur.k; }, get key() { return key; }, get info() { return cur && { k: cur.k, loop: cur.loop, dur: cur.buf.duration, booked: cur.src.length, ahead: cur.next - AC.currentTime, bus: bus.gain.value }; } };
})();
