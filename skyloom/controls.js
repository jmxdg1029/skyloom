'use strict';
/* Controls: which key does what, the look speed, and the panel that changes them. Kept between visits in 'skyloom-controls'.
   The rest of the game keeps asking for its original keys. The listener below hears every key first and swaps in the original one,
   so a new action only needs a line in ACTS. Anything on screen that names a key uses CTRL.label('KeyE'), or data-k="KeyE" to stay current. */
window.CTRL = (() => {
  const KEY = 'skyloom-controls';
  const ACTS = [['Moving', [['KeyW', 'Forward'], ['KeyS', 'Back'], ['KeyA', 'Left'], ['KeyD', 'Right'], ['Space', 'Jump or dodge'], ['KeyZ', 'Sit or stand']]],
    ['Fighting', [['KeyJ', 'Slash'], ['KeyF', 'Block'], ['Tab', 'Lock target'], ['KeyX', 'Draw or put away sword'], ['Digit1', 'Hotbar slot 1'], ['Digit2', 'Hotbar slot 2'], ['Digit3', 'Hotbar slot 3'], ['Digit4', 'Hotbar slot 4'], ['Digit5', 'Hotbar slot 5'], ['KeyQ', 'Hotbar slot 6'], ['KeyR', 'Hotbar slot 7']]],
    ['Everything else', [['KeyE', 'Interact'], ['KeyV', 'Change view'], ['KeyM', 'Map'], ['KeyC', 'Character'], ['KeyI', 'Bag'], ['KeyK', 'Skill tree'], ['KeyN', 'Sound on or off']]]];
  const ALL = ACTS.flatMap(g => g[1]), NAME = Object.fromEntries(ALL), BAD = /^(Escape|Enter|NumpadEnter|CapsLock|F\d+|Control.*|Alt.*|Meta.*|ContextMenu|PrintScreen|Unidentified|)$/;
  let map = {}, look = 100, flip = false, back = {}, wait = null, playing = () => false; const heard = [], down = {};
  const index = () => { back = {}; ALL.forEach(([k]) => { back[map[k]] = k; }); };
  const fresh = () => { map = {}; ALL.forEach(([k]) => { map[k] = k; }); look = 100; flip = false; index(); };
  // The keys the player changed come first, then everything else keeps its own key. An action whose key is taken (one added after they made their changes) gets a key nobody uses.
  const settle = saved => { const m = {}, used = new Set(), take = (k, c) => { if (m[k] || used.has(c)) return; m[k] = c; used.add(c); }, old = saved && typeof saved === 'object' ? saved : {};
    ALL.forEach(([k]) => { const c = old[k]; if (typeof c === 'string' && c !== k && !BAD.test(c)) take(k, c); }); ALL.forEach(([k]) => take(k, k)); ALL.forEach(([k]) => { if (!m[k]) take(k, ALL.find(([c]) => !used.has(c))[0]); }); return m; };
  fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; map = settle(s.map); if (Number.isFinite(s.look)) look = Math.min(200, Math.max(20, s.look)); flip = !!s.flip; index(); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ map, look, flip })); } catch (e) {} };
  const WORD = { Space: 'Space', Tab: 'Tab', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', Backspace: 'Backspace', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`', Comma: ',', Period: '.', Slash: '/', PageUp: 'Page Up', PageDown: 'Page Down' };
  const word = c => WORD[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2'), label = k => word(map[k] || k);
  const paint = (root = document) => root.querySelectorAll('[data-k]').forEach(e => { const t = label(e.dataset.k); if (e.textContent !== t) e.textContent = t; });
  const changed = () => { index(); save(); paint(); heard.forEach(f => f()); };
  const bind = (act, code) => { if (BAD.test(code)) return false; const other = back[code]; if (other && other !== act) map[other] = map[act]; map[act] = code; changed(); return other && other !== act ? other : true; }; // a key already in use trades places
  const hear = e => {
    if (e.type === 'keydown' && wait) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) wait(e.code); return; }
    const c = e.code; let k = down[c];
    if (e.type === 'keydown') { if (!k || !e.repeat) k = /^Arrow/.test(c) && !playing() ? c : back[c] || (NAME[c] ? 'Unbound' : c); down[c] = k; if (k !== c && playing() && /^(Tab|Space|Arrow.*|Slash|Quote|Backspace)$/.test(c)) e.preventDefault(); } else { k = k || back[c] || c; delete down[c]; }
    if (k !== c) Object.defineProperty(e, 'code', { value: k });
  };
  addEventListener('keydown', hear, true); addEventListener('keyup', hear, true); addEventListener('blur', () => { for (const c in down) delete down[c]; });
  const html = () => `<div class="ctl"><div class="ctlR"><span id="ctl-look">Look speed<small>Mouse, or your finger on a phone</small></span><input type="range" min="20" max="200" step="10" aria-labelledby="ctl-look"><output></output></div>
    <div class="ctlR"><span id="ctl-flip">Flip up and down<small>Moving up looks down</small></span><button data-flip aria-labelledby="ctl-flip"></button></div>
    <div class="ctlK">${ACTS.map(([h, l]) => `<h3>${h}</h3><div>${l.map(([k, t]) => `<span>${t}<button data-bind="${k}" aria-label="${t}, change key"></button></span>`).join('')}</div>`).join('')}<p>Left click also slashes and holding right click also blocks. Esc always pauses, and the arrow keys look around.</p></div>
    <p class="ctlT">Left circle: move. Drag anywhere else: look around. The round buttons on the right slash, block, dodge and lock a target. Tap a hotbar slot to use the skill, potion or food on it.</p><p class="ctlM" role="status"></p></div>`;
  const wire = (el, ok = () => {}) => {
    const box = el.querySelector('.ctl'), i = box.querySelector('input'), f = box.querySelector('[data-flip]'), msg = t => { box.querySelector('.ctlM').textContent = t; };
    const show = () => { i.value = look; i.style.setProperty('--v', (look - 20) / 180); box.querySelector('output').textContent = look; f.textContent = flip ? 'On' : 'Off'; f.setAttribute('aria-pressed', flip); box.querySelectorAll('[data-bind]').forEach(b => { b.textContent = label(b.dataset.bind); b.classList.toggle('mine', map[b.dataset.bind] !== b.dataset.bind); }); };
    const stop = () => { box.querySelectorAll('.ask').forEach(b => b.classList.remove('ask')); wait = null; show(); };
    i.oninput = () => { look = +i.value; save(); show(); }; f.onclick = e => { e.stopPropagation(); flip = !flip; save(); show(); ok(); };
    box.addEventListener('click', e => { const b = e.target.closest('[data-bind]'); if (!b) return; e.stopPropagation(); const again = b.classList.contains('ask'); stop(); if (again) return; b.classList.add('ask'); b.textContent = 'Press a key'; msg('Press the new key, or Esc to leave it as it was.');
      wait = c => { if (!b.isConnected) { wait = null; return; } if (c === 'Escape') { stop(); return msg('Nothing changed.'); } const r = bind(b.dataset.bind, c); if (!r) return msg('That key can\'t be used. Try another one.'); stop(); ok(); msg(`${NAME[b.dataset.bind]} is now ${label(b.dataset.bind)}.` + (r === true ? '' : ` ${NAME[r]} moved to ${label(r)}.`)); }; });
    show(); box.stop = stop; box.reset = () => { fresh(); changed(); stop(); msg('Everything is back to how it started.'); };
  };
  const done = () => { wait = null; }, reset = el => { const b = el.querySelector('.ctl'); if (b) b.reset(); };
  addEventListener('pointerdown', e => { if (wait && !(e.target.closest && e.target.closest('[data-bind]'))) { const a = document.querySelector('.ctl .ask'); a ? a.closest('.ctl').stop() : done(); } }, true);
  const css = document.createElement('style'); css.textContent = `.ctlR{display:grid;grid-template-columns:minmax(0,1fr) 190px 40px;gap:4px 14px;align-items:center;padding:10px 0;border-top:1px solid rgba(170,215,250,.25)}.ctlR:first-child{border-top:0;padding-top:0}.ctlR small{display:block;font-size:14px;line-height:1.25;color:var(--dim)}.ctlR output{text-align:right;font-variant-numeric:tabular-nums}.ctlR button{grid-column:2/4;justify-self:end;width:76px;padding:0;min-height:36px;font-size:15px}.ctlR button[aria-pressed=true]{border-image:var(--go)}
.ctlR input{-webkit-appearance:none;appearance:none;width:100%;height:36px;margin:0;background:none;cursor:pointer;touch-action:pan-y}.ctlR input:focus-visible{outline:2px solid var(--mp);outline-offset:1px}.ctlR input::-webkit-slider-runnable-track{height:6px;border:1px solid var(--line);background:linear-gradient(90deg,var(--mp) calc(var(--v)*100%),rgba(12,34,64,.8) 0)}.ctlR input::-moz-range-track{height:4px;border:1px solid var(--line);background:linear-gradient(90deg,var(--mp) calc(var(--v)*100%),rgba(12,34,64,.8) 0)}.ctlR input::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;margin-top:-7px;background:#fff;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}.ctlR input::-moz-range-thumb{width:18px;height:18px;border:0;border-radius:0;background:#fff;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.ctlK{border-top:1px solid rgba(170,215,250,.25)}.ctlK h3{margin:14px 0 4px;font-size:15px;font-weight:500;color:var(--glow)}.ctlK div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 24px}.ctlK span{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:36px;font-size:15.5px;line-height:1.15}.ctlK button{flex:none;min-width:64px;min-height:32px;padding:0 9px;font-size:15px;white-space:nowrap}.ctlK button.mine{border-image:var(--go)}.ctlK button.ask{border-image:var(--btnH);animation:ctlA .9s infinite alternate}@keyframes ctlA{to{opacity:.55}}.card .ctl p,.ctl p{margin:12px 0 0;font-size:14.5px;line-height:1.35;color:var(--dim)}.ctl .ctlM{position:sticky;bottom:0;margin:10px 0 0;padding:8px 12px;color:#fff;background:#1583c4}.ctl .ctlM:empty{display:none}.ctlT{display:none}
.cMenu{max-height:min(620px,62vh);overflow:auto;padding-right:10px;scrollbar-width:thin;scrollbar-color:rgba(200,230,255,.6) transparent;touch-action:pan-y}@media(pointer:coarse){.ctlK{display:none}.card .ctl .ctlT,.ctl .ctlT{display:block}}@media(max-width:560px){.ctlR{grid-template-columns:minmax(0,1fr) 40px}.ctlR>span{grid-column:1/-1}.ctlR>button{grid-column:1/-1;justify-self:start}.ctlK div{grid-template-columns:minmax(0,1fr)}}@media(prefers-reduced-motion:reduce){.ctlK button.ask{animation:none}}`; document.head.append(css);
  return { label, paint, html, wire, reset, bind, done, get waiting() { return !!wait; }, onChange: f => heard.push(f), turn: (x, y) => [x * look / 100, y * look / 100 * (flip ? -1 : 1)], set playing(f) { playing = f; }, get map() { return map; }, KEY };
})();
