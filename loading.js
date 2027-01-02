'use strict';
/* The loading bar. Every number on it is work that is really done: bytes that have arrived, scripts that have run, then the steps of building the world.
   The game's files are listed as ordinary script tags inside <template id="files"> in index.html, where the browser leaves them alone. This file fetches them all at once,
   counts the bytes, and runs them in that order. Opened straight from disk nothing can be counted by the byte, so each file counts when it is in. To add a file, add its tag to the template.
   game.js calls await SKYLOAD.step(.5) as it builds; 0 to 1 there is the last part of the bar. */
window.SKYLOAD = (() => {
  const $ = id => document.getElementById(id), box = $('tLoad'), fill = box.firstElementChild, num = $('tPct'), FILES = .5, RUN = .08; let at = 0;
  // roughly how big the large files are, in KB, so that a big one moves the bar more than a small one. A size that is out of date only makes the bar a little less even
  const KB = { 'folk-data.js': 11680, 'mobs-data.js': 7096, 'warlord-data.js': 4716, 'hero-data.js': 2807, 'boar-data.js': 2568, 'drop-art.js': 813, 'three.min.js': 600, 'game.js': 299, 'gear-art.js': 297, 'tutorial-art.js': 961, 'city.js': 141, 'interiors.js': 135, 'hero.js': 78, 'wilds.js': 75, 'supply-art.js': 67 }, SMALL = 25;
  const paint = () => new Promise(q => { let done = false; const go = () => { if (!done) { done = true; q(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); }); // lets the bar show before the next long piece of work, also in a tab nobody is looking at
  const set = v => { v = Math.min(1, v); if (v <= at) return; at = v; fill.style.transform = `scaleX(${v})`; const p = Math.floor(v * 100 + 1e-6); num.textContent = p + '%'; box.setAttribute('aria-valuenow', p); };
  const step = v => { set(FILES + RUN + (1 - FILES - RUN) * v); return paint(); };
  const tags = [...$('files').content.querySelectorAll('script')], jobs = tags.map(t => { const src = t.getAttribute('src'), name = src ? src.split('/').pop().split('?')[0] : ''; return { src, text: t.textContent, name, kb: src ? KB[name] || SMALL : 0, part: 0, blob: null }; });
  const all = jobs.reduce((a, j) => a + j.kb, 0) || 1, count = () => set(FILES * jobs.reduce((a, j) => a + j.kb * j.part, 0) / all), byByte = location.protocol !== 'file:' && !!window.ReadableStream;
  const get = async j => { if (!j.src || !byByte) return; try { const r = await fetch(j.src); if (!r.ok || !r.body) throw 0; const rd = r.body.getReader(), bits = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); n += value.length; j.part = Math.min(.99, n / 1024 / j.kb); count(); } bits.push(`\n//# sourceURL=${new URL(j.src, location.href).href}`); j.blob = new Blob(bits, { type: 'text/javascript' }); j.part = 1; count(); } catch (e) { j.part = 0; } };
  const tag = src => new Promise(q => { const s = document.createElement('script'); s.async = false; s.onload = () => q(true); s.onerror = () => q(false); s.src = src; document.body.append(s); });
  const run = async j => { if (!j.src) { const s = document.createElement('script'); s.textContent = j.text; document.body.append(s); return; }
    if (j.blob) { const u = URL.createObjectURL(j.blob), ok = await tag(u); URL.revokeObjectURL(u); j.blob = null; if (ok) return; } await tag(j.src); j.part = 1; count(); }; // the plain way, when the file could not be fetched above
  (async () => { const got = jobs.map(get); let n = 0, t = performance.now(); if (byByte) await Promise.all(got);
    for (const j of jobs) { const last = j === jobs[jobs.length - 1]; if (last || performance.now() - t > 90) { await paint(); t = performance.now(); } if (last) set(FILES + RUN); await run(j); if (byByte || !j.src) set(FILES + RUN * ++n / jobs.length); } })();
  return { set, step, paint, get at() { return at; } };
})();
