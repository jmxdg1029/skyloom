// Sound settings: volumes for everything, music, voices and effects, kept between visits, and the panel that changes them.
// 100 is the loudness the game was mixed at. Every sound goes through one of the three buses that init() returns, and those go through "all".
window.SKYSOUND = (() => {
  const KEY = 'skyloom-sound', ROWS = [['all', 'Everything', 'Press <span data-k="KeyN">N</span> while playing to turn all sound off or on'], ['music', 'Music', 'City, floors and boss fights'], ['voice', 'Voices', 'Companions, traders and townspeople'], ['fx', 'Effects', 'Swords, footsteps, bells, creatures and boss roars']];
  const TOP = .5, st = {}, bus = {}; let AC = null, changed = () => {};
  const fresh = () => ROWS.forEach(([k]) => { st[k] = { v: 100, on: true }; }), read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  fresh();
  if (read('skyloom-music') === 'off') st.music.on = false; if (read('skyloom-voices') === 'off') st.voice.on = false; // the older on/off buttons
  try { const s = JSON.parse(read(KEY)) || {}; ROWS.forEach(([k]) => { const q = s[k]; if (!q) return; if (Number.isFinite(q.v)) st[k].v = Math.min(100, Math.max(0, Math.round(q.v))); st[k].on = q.on !== false; }); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const gain = k => st[k].on ? (st[k].v / 100) ** 2 * (k === 'all' ? TOP : 1) : 0; // squared, so half way sounds about half as loud
  const apply = () => { if (AC) for (const k in bus) bus[k].gain.setTargetAtTime(gain(k), AC.currentTime, .02); changed(st); };
  const init = ctx => { AC = ctx; ROWS.forEach(([k]) => { bus[k] = AC.createGain(); bus[k].gain.value = gain(k); bus[k].connect(k === 'all' ? AC.destination : bus.all); }); return bus; };
  const set = (k, o) => { Object.assign(st[k], o); save(); apply(); };
  const html = () => `<div class="snd">${ROWS.map(([k, t, d]) => `<div class="sndR" data-k="${k}"><span id="snd-${k}">${t}<small${k === 'all' ? ' class="kb"' : ''}>${d}</small></span><button data-snd="${k}" aria-label="${t}"></button><input type="range" min="0" max="100" step="5" aria-labelledby="snd-${k}"><output></output></div>`).join('')}</div>`.replace('data-k="KeyN">N<', () => `data-k="KeyN">${window.CTRL ? CTRL.label('KeyN') : 'N'}<`);
  const show = el => el.querySelectorAll('.sndR').forEach(r => { const q = st[r.dataset.k], i = r.querySelector('input'), b = r.querySelector('button'); r.classList.toggle('off', !q.on); i.value = q.v; i.style.setProperty('--v', q.v / 100); r.querySelector('output').textContent = q.on ? q.v : 'Off'; b.textContent = q.on ? 'On' : 'Off'; b.setAttribute('aria-pressed', q.on); });
  // sample(k) plays an example once a change is finished. Moving the slider of something that is off turns it on.
  const wire = (el, sample) => { show(el); el.querySelectorAll('.sndR').forEach(r => { const k = r.dataset.k, i = r.querySelector('input');
    i.oninput = () => { set(k, { v: +i.value, on: true }); show(el); }; i.onchange = () => sample(k); r.querySelector('button').onclick = e => { e.stopPropagation(); set(k, { on: !st[k].on }); show(el); if (st[k].on) sample(k); }; }); };
  const reset = el => { fresh(); save(); apply(); show(el); };
  const css = document.createElement('style'); css.textContent = `.sndR{display:grid;grid-template-columns:minmax(0,1fr) 62px 190px 34px;gap:4px 14px;align-items:center;padding:11px 0;border-top:1px solid rgba(170,215,250,.25)}.sndR:first-child{border-top:0;padding-top:0}.tch .sndR .kb{display:none}.sndR small{display:block;font-size:14px;line-height:1.25;color:var(--dim)}
.sndR button{padding:0;min-height:36px;font-size:15px}.sndR button[aria-pressed=true]{border-image:var(--go)}.sndR output{text-align:right;font-variant-numeric:tabular-nums}.sndR.off output{color:var(--dim)}.sndR.off input{opacity:.45}
.sndR input{-webkit-appearance:none;appearance:none;width:100%;height:36px;margin:0;background:none;cursor:pointer;touch-action:pan-y}.sndR input:focus-visible{outline:2px solid var(--mp);outline-offset:1px}
.sndR input::-webkit-slider-runnable-track{height:6px;border:1px solid var(--line);background:linear-gradient(90deg,var(--mp) calc(var(--v)*100%),rgba(12,34,64,.8) 0)}.sndR input::-moz-range-track{height:4px;border:1px solid var(--line);background:linear-gradient(90deg,var(--mp) calc(var(--v)*100%),rgba(12,34,64,.8) 0)}
.sndR input::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;margin-top:-7px;background:#fff;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}.sndR input::-moz-range-thumb{width:18px;height:18px;border:0;border-radius:0;background:#fff;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
@media(max-width:560px){.sndR{grid-template-columns:minmax(0,1fr) 62px 34px}.sndR>span{grid-column:1/-1}.sndR input{grid-column:1;grid-row:2}.sndR button{grid-column:2;grid-row:2}.sndR output{grid-column:3;grid-row:2}}`; document.head.append(css);
  return { init, html, wire, reset, set, get st() { return st; }, get bus() { return bus; }, toggle: () => { set('all', { on: !st.all.on }); return st.all.on; }, onChange: f => { changed = f; f(st); } };
})();
