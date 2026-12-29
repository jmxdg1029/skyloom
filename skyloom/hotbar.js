'use strict';
/* Skills: the Skills page of the character menu (menu.js shows it next to Character, Bag and Companions) and the hotbar on it.
   Drag a learned skill onto a slot, from slot to slot, or off the bar to take it away. Picking a skill and then clicking a slot
   (or pressing the slot's key) does the same without dragging.
   What is on the bar lives in the save as S.bar: for each of KEYS, the skill's number or null. It starts empty. game.js draws the bar
   shown while playing (drawArts). KEYS are original key codes, see controls.js. */
window.HOTBAR = (() => {
  const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyR'], FAR = 7, $ = id => document.getElementById(id); let K, pick = 0, grab = null, quiet = false, note = '';
  const empty = () => KEYS.map(() => null), at = i => K.S.bar.indexOf(i), pct = v => Math.round(v * 100) + '%';
  const clean = (bar, skills) => { const b = Array.isArray(bar) ? bar : []; return KEYS.map((k, n) => Number.isInteger(b[n]) && skills[b[n]] > 0 && b.indexOf(b[n]) === n ? b[n] : null); };
  const put = (i, n) => { // a skill sits in one slot only. If it came from another slot, the two trade places
    const b = K.S.bar; if (!K.S.skills[i] || !(n in KEYS) || b[n] === i) return false; const was = at(i); if (was >= 0) b[was] = b[n]; b[n] = i; return true;
  };
  const off = n => { if (K.S.bar[n] === null) return false; K.S.bar[n] = null; return true; };
  const icon = i => `<svg class="ski" viewBox="0 0 24 24" aria-hidden="true">${K.ICONS[i]}</svg>`;

  /* ---------- The page. ui: menu.js's own pane(), line() and btn() ---------- */
  const view = ({ pane, line, btn }) => { const S = K.S, A = K.ARTS, n = K.points(), a = A[pick], r = S.skills[pick], can = K.canLearn(pick), any = S.skills.some(q => q);
    const X = q => (q.at[0] * 2 + 1) / 6 * 100, Y = q => q.at[1] / 3 * 100, on = i => { const s = at(i); return s < 0 ? '' : `<em>${K.label(KEYS[s])}</em>`; };
    const tree = `<div class="skT"><svg aria-hidden="true">${A.map(q => q.after.map(k => `<line x1="${X(A[k])}%" y1="${Y(A[k])}%" x2="${X(q)}%" y2="${Y(q)}%" class="${S.skills[k] ? 'lit' : ''}"/>`).join('')).join('')}</svg>${A.map((q, i) => `<button class="skN${S.skills[i] ? ' has' : K.canLearn(i) ? ' can' : ''}" data-a="node-${i}" aria-pressed="${i === pick}" style="left:${X(q)}%;top:${Y(q)}%"><i>${icon(i)}${on(i)}</i><span>${q.name}</span><small>${S.skills[i] || !K.canLearn(i) ? `${S.skills[i]} / ${K.RANKS}` : 'Can learn'}</small></button>`).join('')}</div>`;
    const bar = `<div class="skB" role="group" aria-label="Your hotbar">${KEYS.map((k, s) => { const i = S.bar[s], key = K.label(k); return `<button class="${i === null ? 'none' : 'has'}" data-a="slot-${s}"${i === null ? '' : ` aria-pressed="${i === pick}"`} aria-label="Slot ${key}: ${i === null ? 'empty' : A[i].name}${r ? i === pick ? ', take off' : `, put ${a.name} here` : ''}">${i === null ? '' : icon(i)}<em>${key}</em></button>`; }).join('')}</div><p>${note || (any ? 'Drag a skill onto a slot. Drag it off to take it away.' : 'Learn a skill, then drag it onto your hotbar.')}</p>`;
    const d = (t, f) => r && r < K.RANKS && f(r) !== f(r + 1) ? line(t, `${f(r)} <span class="to">to</span> <span class="up">${f(r + 1)}</span>`) : line(t, f(r || 1)), miss = a.after.filter(k => !S.skills[k]).map(k => A[k].name), link = pick === 4;
    const why = r >= K.RANKS ? 'Fully ranked' : miss.length ? `Learn ${miss.join(' and ')} first` : n < 1 ? 'No skill points' : r ? `Upgrade to rank ${r + 1}` : 'Learn';
    note = ''; return [pane('Skills', tree, `<em>${n} skill point${n === 1 ? '' : 's'}</em>`, bar),
      pane(a.name, `<div class="big skP">${icon(pick)}</div><p class="kind">${r ? `Skill, rank ${r} of ${K.RANKS}` : 'Skill, not learned yet'}</p><p>${a.info}</p><dl>${d('Damage', q => pct(K.power(q)))}${link ? d('Health recovered', q => pct(K.linkHeal(q))) : d('Cooldown', q => +K.cdOf(pick, q).toFixed(1) + 's') + d('Stamina', () => a.cost)}</dl>${n < 1 && r < K.RANKS && !miss.length ? '<p class="dim">You earn a skill point each time you level up.</p>' : ''}`, '', btn('learn-' + pick, `<i>${r >= K.RANKS ? '✓' : ''}</i>${why}`, can, can))]; };
  const fresh = () => { const i = K.ARTS.findIndex((a, q) => K.canLearn(q)); pick = Math.max(0, i); note = ''; }; // each time the page opens
  const press = (k, v) => { // a click on the page. Says whether it was one of ours
    if (k === 'node') { pick = v; K.demo(v); return true; } if (k === 'learn') { K.learn(v); return true; } if (k !== 'slot') return false;
    const i = K.S.bar[v]; if (i === pick) { off(v); K.changed(); } else if (put(pick, v)) K.changed(); else if (i !== null) pick = i; else no(); return true;
  };
  const key = c => { const n = KEYS.indexOf(c); if (n < 0) return false; if (put(pick, n)) K.changed(); else if (K.S.bar[n] !== pick) no(); return true; };
  const no = () => { K.no(); if (!K.S.skills[pick]) note = `Learn ${K.ARTS[pick].name} first, then put it on your hotbar.`; };

  /* ---------- Dragging ---------- */
  const slots = () => document.querySelectorAll('.skB button');
  const slotAt = (x, y) => { // a little forgiving around the edges
    let best = -1, d = 1e9; slots().forEach((e, n) => { const r = e.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), q = Math.hypot(dx, dy) + Math.abs(x - (r.left + r.right) / 2) * .01; if (q < d && Math.hypot(dx, dy) < 16) { d = q; best = n; } }); return best;
  };
  const stop = () => { if (!grab) return; if (grab.ghost) grab.ghost.remove(); slots().forEach(e => e.classList.remove('over')); document.body.classList.remove('skDrag'); grab = null; };
  const start = e => {
    quiet = false; if (grab || e.button) return; const b = e.target.closest && e.target.closest('.skN,.skB button'); if (!b) return; const [k, v] = b.dataset.a.split('-'), from = k === 'slot' ? +v : -1, i = from < 0 ? +v : K.S.bar[from]; if (i === null) return;
    grab = { id: e.pointerId, i, from, x: e.clientX, y: e.clientY, el: b, ghost: null };
  };
  const move = e => {
    if (!grab || e.pointerId !== grab.id) return; const g = grab; if (!g.el.isConnected) return stop();
    if (!g.ghost) { if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < FAR) return; quiet = true; if (!K.S.skills[g.i]) { stop(); pick = g.i; no(); return K.refresh(); }
      g.ghost = document.createElement('div'); g.ghost.className = 'skG'; g.ghost.innerHTML = icon(g.i); document.body.append(g.ghost); document.body.classList.add('skDrag'); }
    e.preventDefault(); g.ghost.style.transform = `translate(${e.clientX - 30}px,${e.clientY - 30}px)`; const n = slotAt(e.clientX, e.clientY); slots().forEach((s, k) => s.classList.toggle('over', k === n));
  };
  const end = e => { if (!grab || e.pointerId !== grab.id) return; const g = grab; setTimeout(() => { quiet = false; }, 60); const drop = g.ghost && e.type === 'pointerup', n = drop ? slotAt(e.clientX, e.clientY) : -1; stop(); if (!drop) return; if (n >= 0 ? put(g.i, n) : g.from >= 0 && off(g.from)) { pick = g.i; K.changed(); K.refresh(); } };
  const init = k => {
    K = k; const p = $('cmenu'); p.addEventListener('pointerdown', start); addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('blur', stop);
    p.addEventListener('click', e => { if (quiet) { quiet = false; e.stopPropagation(); } }, true); p.addEventListener('dragstart', e => e.preventDefault()); // the click that ends a drag is not a click
  };
  return { init, KEYS, empty, clean, put, off, view, fresh, press, key, stop, slot: code => KEYS.indexOf(code) };
})();
