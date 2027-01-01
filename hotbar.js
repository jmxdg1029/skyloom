'use strict';
/* The hotbar, and the Skills page of the character menu (menu.js shows it next to Character, Bag and Companions).
   The bar holds skills, potions and food in any mix: no slot is set aside for anything. The same strip stands under the Skills page and
   under the Bag. Drag a learned skill, a potion or a food onto a slot, from slot to slot, or off the bar to take it away. Picking one and
   then clicking a slot (or pressing the slot's key) does the same without dragging.
   What is on the bar lives in the save as S.bar: for each of KEYS a skill's number, a supply's id (see supplies.js) or null. It starts empty.
   A supply keeps its slot when you run out. game.js draws the bar shown while playing (drawArts). KEYS are original key codes, see controls.js. */
window.HOTBAR = (() => {
  const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyQ', 'KeyR'], FAR = 7, $ = id => document.getElementById(id); let K, pick = 0, grab = null, quiet = false, note = '', sel = 0, choose = () => {}; // pick: the skill open on the Skills page. sel: what a click on a slot puts there, null when it can't go on the bar
  const empty = () => KEYS.map(() => null), at = i => K.S.bar.indexOf(i), pct = v => Math.round(v * 100) + '%';
  const isSup = e => !!window.SUPPLIES && SUPPLIES.is(e), known = (e, skills) => Number.isInteger(e) ? skills[e] > 0 : isSup(e), nameOf = e => isSup(e) ? SUPPLIES.get(e).name : K.ARTS[e].name;
  const clean = (bar, skills) => { // the bar of a save. Older ones had five slots for skills and a tonic that always sat on Q
    let b = Array.isArray(bar) ? bar : [null, null, null, null, null]; if (b.length === 5) b = [b[0], b[1], b[2], b[3], null, 'tonic', b[4]];
    return KEYS.map((k, n) => known(b[n], skills) && b.indexOf(b[n]) === n ? b[n] : null); };
  const put = (e, n) => { // it sits in one slot only. If it came from another slot, the two trade places
    const b = K.S.bar; if (!known(e, K.S.skills) || !(n in KEYS) || b[n] === e) return false; const was = at(e); if (was >= 0) b[was] = b[n]; b[n] = e;
    if (e === K.S.tutorials.skillDrag) delete K.S.tutorials.skillDrag;
    if (isSup(e) && SUPPLIES.get(e).kind === 'potion') K.S.tutorials.potionSlot = true;
    return true;
  };
  const off = n => { if (K.S.bar[n] === null) return false; K.S.bar[n] = null; return true; };
  const icon = i => `<svg class="ski" viewBox="0 0 24 24" aria-hidden="true">${K.ICONS[i]}</svg>`;
  const slotIcon = e => { if (!isSup(e)) return icon(e); const A = window.GEAR_ART || {}, src = A[e] || A[SUPPLIES.get(e).kind === 'potion' ? 'tonic' : 'loaf']; return src ? `<img class="ski" alt="" draggable="false" src="${src}">` : '<span class="ski"></span>'; };
  const strip = (e, hint) => { // the bar as it stands under the Skills page and the Bag. e: what is picked there, or null when that can't go on it
    sel = e; fixed = false; const can = e !== null && known(e, K.S.skills), h = `<div class="skB" role="group" aria-label="Your hotbar">${KEYS.map((k, s) => { const i = K.S.bar[s], key = K.label(k), n = isSup(i) ? SUPPLIES.count(K.S, i) : -1; return `<button class="${i === null ? 'none' : 'has'}${n === 0 ? ' out' : ''}" data-a="slot-${s}"${i === null ? '' : ` title="${nameOf(i)}" aria-pressed="${i === e}"`} aria-label="Slot ${key}: ${i === null ? 'empty' : nameOf(i) + (n < 0 ? '' : ', ' + n)}${can ? i === e ? ', take off' : `, put ${nameOf(e)} here` : ''}">${i === null ? '' : slotIcon(i)}${n < 0 ? '' : `<b>${n}</b>`}<em>${key}</em></button>`; }).join('')}</div><p>${note || hint}</p>`;
    note = ''; return h; };

  /* ---------- The page. ui: menu.js's own pane(), line() and btn() ----------
     One tab for each of TREES in game.js: 'char' holds TRAITS, which are always on, every other tab the ARTS of that weapon. */
  let tree = 'char', trait = 0, fixed = false; // the tab and the character skill on show. fixed: that tab is open, so there is no hotbar under it
  const mine = t => K.ARTS.map((a, i) => i).filter(i => K.ARTS[i].tree === t), svg = p => `<svg class="ski" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, count = () => { const n = K.points(); return `<em>${n} skill point${n === 1 ? '' : 's'}</em>`; };
  const tabs = () => `<div class="skTabs" role="group" aria-label="Skill trees">${K.TREES.map((t, i) => `<button data-a="tree-${i}" aria-pressed="${t.id === tree}">${svg(t.icon)}<span>${t.name}</span></button>`).join('')}</div>`;
  const chart = (kind, list, all, rank, max, can, sel, tag, pic) => { const X = q => (q.at[0] * 2 + 1) / 6 * 100, rows = Math.max(...list.map(i => all[i].at[1])) + 1, Y = q => q.at[1] / rows * 100;
    return `<div class="skT" style="--rows:${rows}"><svg aria-hidden="true">${list.map(i => all[i].after.map(k => `<line x1="${X(all[k])}%" y1="${Y(all[k])}%" x2="${X(all[i])}%" y2="${Y(all[i])}%" class="${rank[k] ? 'lit' : ''}"/>`).join('')).join('')}</svg>${list.map(i => `<button class="skN${rank[i] ? ' has' : can(i) ? ' can' : ''}" data-a="${kind}-${i}" aria-pressed="${i === sel}" style="left:${X(all[i])}%;top:${Y(all[i])}%"><i>${pic(i)}${tag(i)}</i><span>${all[i].name}</span><small>${rank[i] || !can(i) ? `${rank[i]} / ${max}` : 'Can learn'}</small></button>`).join('')}</div>`; };
  const reason = (r, max, miss) => r >= max ? 'Fully ranked' : miss.length ? `Learn ${miss.join(' and ')} first` : K.points() < 1 ? 'No skill points' : r ? `Upgrade to rank ${r + 1}` : 'Learn';
  const HOW = '<p class="dim">You earn a skill point each time you level up. Some chests hold one too.</p>';
  const charPage = ({ pane, line, btn }) => { const S = K.S, A = K.TRAITS, max = K.TRAIT_RANKS, a = A[trait], r = S.traits[trait], can = K.canGrow(trait), miss = a.after.filter(k => !S.traits[k]).map(k => A[k].name), v = K.now()[a.id]; sel = null; fixed = true;
    const show = q => a.step < 1 && a.id !== 'rest' ? pct(q) : a.id === 'rest' ? (+q.toFixed(1)).toString() : Math.round(q).toLocaleString('en-US'), next = a.id === 'def' ? 1 - (1 - v) * (1 - (r + 1) * a.step) / (1 - r * a.step) : a.id === 'rest' ? v * (1 + (r + 1) * a.step) / (1 + r * a.step) : v + a.step, gain = q => '+' + (a.step < 1 ? pct(q * a.step) : q * a.step);
    const step = (t, x, y) => line(t, r < max ? `${x} <span class="to">to</span> <span class="up">${y}</span>` : x), foot = `<p>${note || 'Character skills are always on, with any weapon.'}</p>`; note = '';
    return [pane('Skills', tabs() + chart('trait', A.map((q, i) => i), A, S.traits, max, K.canGrow, trait, () => '', i => svg(A[i].icon)), count(), foot),
      pane(a.name, `<div class="big skP">${svg(a.icon)}</div><p class="kind">${r ? `Character skill, rank ${r} of ${max}` : 'Character skill, not learned yet'}</p><p>${a.info}</p><dl>${step('Bonus from this skill', gain(r), gain(r + 1))}${step(a.stat, show(v), show(next))}</dl>${K.points() < 1 && r < max && !miss.length ? HOW : ''}`, '', btn('grow-' + trait, `<i>${r >= max ? '✓' : ''}</i>${reason(r, max, miss)}`, can, can))]; };
  const view = ui => { if (tree === 'char') return charPage(ui); fixed = false; const { pane, line, btn } = ui, S = K.S, A = K.ARTS, n = K.points(), a = A[pick], r = S.skills[pick], can = K.canLearn(pick), any = S.skills.some(q => q), on = i => { const s = at(i); return s < 0 ? '' : `<em>${K.label(KEYS[s])}</em>`; };
    const bar = strip(pick, any ? 'Drag a skill onto a slot. Drag it off to take it away.' : 'Learn a skill, then drag it onto your hotbar.');
    const d = (t, f) => r && r < K.RANKS && f(r) !== f(r + 1) ? line(t, `${f(r)} <span class="to">to</span> <span class="up">${f(r + 1)}</span>`) : line(t, f(r || 1)), miss = a.after.filter(k => !S.skills[k]).map(k => A[k].name), link = pick === 4, name = K.TREES.find(t => t.id === tree).name;
    return [pane('Skills', tabs() + chart('node', mine(tree), A, S.skills, K.RANKS, K.canLearn, pick, on, icon), count(), bar),
      pane(a.name, `<div class="big skP">${icon(pick)}</div><p class="kind">${r ? `${name} skill, rank ${r} of ${K.RANKS}` : `${name} skill, not learned yet`}</p><p>${a.info}</p><dl>${d('Damage', q => pct(K.power(q)))}${link ? d('Health recovered', q => pct(K.linkHeal(q))) : d('Cooldown', q => +K.cdOf(pick, q).toFixed(1) + 's') + d('Stamina', () => a.cost)}</dl>${n < 1 && r < K.RANKS && !miss.length ? HOW : ''}`, '', btn('learn-' + pick, `<i>${r >= K.RANKS ? '✓' : ''}</i>${reason(r, K.RANKS, miss)}`, can, can))]; };
  const turnTo = t => { tree = t; if (t !== 'char' && K.ARTS[pick].tree !== t) { const l = mine(t); pick = l.find(i => K.canLearn(i)) ?? l[0]; } };
  const fresh = () => { const l = mine(tree), i = l.find(q => K.canLearn(q)), t = K.TRAITS.findIndex((a, q) => K.canGrow(q)); if (l.length) pick = i ?? l[0]; trait = Math.max(0, t); note = ''; }; // each time the page opens. It opens on the tab you last looked at
  const press = (k, v) => { // a click on the page. Says whether it was one of ours
    if (k === 'tree') { turnTo(K.TREES[v].id); return true; } if (k === 'trait') { trait = v; return true; } if (k === 'grow') { K.grow(v); return true; } if (k === 'node') { pick = v; K.demo(v); return true; } if (k === 'learn') { K.learn(v); return true; } if (k !== 'slot') return false;
    const i = K.S.bar[v]; if (sel !== null && i === sel) { off(v); K.changed(); } else if (sel !== null && put(sel, v)) K.changed(); else if (i !== null) { select(i); note = nameOf(i) + ' is on this slot. Drag it off to take it away.'; } else no(); return true;
  };
  const select = e => { if (isSup(e)) choose(e); else { pick = e; tree = K.ARTS[e].tree; } };
  const key = c => { const n = KEYS.indexOf(c); if (n < 0) return false; if (sel !== null && put(sel, n)) K.changed(); else if (sel === null || K.S.bar[n] !== sel) no(); return true; };
  const no = (e = sel) => { K.no(); note = fixed ? 'Character skills are always on. They don\'t need a slot.' : typeof e === 'number' ? `Learn ${nameOf(e)} first, then put it on your hotbar.` : 'Only skills, potions and food go on the hotbar.'; };

  /* ---------- Dragging ---------- */
  const slots = () => document.querySelectorAll('.skB button');
  const slotAt = (x, y) => { // a little forgiving around the edges
    let best = -1, d = 1e9; slots().forEach((e, n) => { const r = e.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), q = Math.hypot(dx, dy) + Math.abs(x - (r.left + r.right) / 2) * .01; if (q < d && Math.hypot(dx, dy) < 16) { d = q; best = n; } }); return best;
  };
  const stop = () => { if (!grab) return; if (grab.ghost) grab.ghost.remove(); slots().forEach(e => e.classList.remove('over')); document.body.classList.remove('skDrag'); grab = null; };
  const start = e => {
    quiet = false; if (grab || e.button) return; const b = e.target.closest && e.target.closest('.skN[data-a^=node],.skB button,button.slot'); if (!b) return; const [k, v] = b.dataset.a.split('-'), from = k === 'slot' ? +v : -1, i = from >= 0 ? K.S.bar[from] : k === 'node' ? +v : isSup(v) ? v : null; if (i === null && (from >= 0 || e.pointerType === 'touch')) return; // a finger on armor scrolls the bag
    grab = { id: e.pointerId, i, from, x: e.clientX, y: e.clientY, el: b, ghost: null };
  };
  const move = e => {
    if (!grab || e.pointerId !== grab.id) return; const g = grab; if (!g.el.isConnected) return stop();
    if (!g.ghost) { if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < FAR) return; quiet = true; if (g.i === null || !known(g.i, K.S.skills)) { stop(); if (g.i !== null) pick = g.i; no(g.i); return K.refresh(); }
      g.ghost = document.createElement('div'); g.ghost.className = 'skG'; g.ghost.innerHTML = slotIcon(g.i); document.body.append(g.ghost); document.body.classList.add('skDrag'); }
    e.preventDefault(); g.ghost.style.transform = `translate(${e.clientX - 30}px,${e.clientY - 30}px)`; const n = slotAt(e.clientX, e.clientY); slots().forEach((s, k) => s.classList.toggle('over', k === n));
  };
  const end = e => { setTimeout(() => { quiet = false; }, 60); if (!grab || e.pointerId !== grab.id) return; const g = grab; const drop = g.ghost && e.type === 'pointerup', n = drop ? slotAt(e.clientX, e.clientY) : -1; stop(); if (!drop) return; if (n >= 0 ? put(g.i, n) : g.from >= 0 && off(g.from)) { select(g.i); K.changed(); K.refresh(); } };
  const init = k => {
    K = k; const p = $('cmenu'); p.addEventListener('pointerdown', start); addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('blur', stop);
    p.addEventListener('click', e => { if (quiet) { quiet = false; e.stopPropagation(); } }, true); p.addEventListener('dragstart', e => e.preventDefault()); // the click that ends a drag is not a click
  };
  const firstLesson = () => { tree = K.TREES.find(t => t.id !== 'char').id; fresh(); };
  return { firstLesson, init, KEYS, empty, clean, put, off, strip, slotIcon, onChoose: f => { choose = f; }, view, fresh, press, key, stop, slot: code => KEYS.indexOf(code) };
})();
