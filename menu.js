'use strict';
/* The character menu (C), the bag (I) and the companion sheets.
   game.js passes in what it knows through init(). The person on show stands on a small stage that is drawn on the
   game's own canvas behind the panels, so nothing here needs a second 3D view. */
window.SKYMENU = (() => {
const $ = id => document.getElementById(id), TABS = [['char', 'Character'], ['bag', 'Bag'], ['quests', 'Quests'], ['allies', 'Companions'], ['skills', 'Skills']], KINDS = [['all', 'All'], ['w', 'Weapons'], ['a', 'Armor'], ['s', 'Supplies']], SLOTS = 20;
let K = null, open = false, tab = 'char', kind = 'all', pick = '', ally = '', turn = 0, act = null, sure = '', stage = null, cam, light, floor, shade, glow, dark, shown = null, copies = {}, now = 0;
const pct = v => Math.round(v * 100) + '%', num = v => Math.ceil(v).toLocaleString('en-US'), one = v => (+v.toFixed(1)).toString();

/* ---------- Pictures (gear-art.js) and the round buttons' signs ---------- */
const ART = window.GEAR_ART || {}, img = k => ART[k] ? `<img class="pic" alt="" src="${ART[k]}">` : '<span class="pic"></span>';
const SIGN = { quests: '<path fill-rule="evenodd" d="M4 3h5V1h6v2h5v20H4zm2 2v16h12V5h-3v2H9V5zm2 5h8v2H8zm0 5h8v2H8z"/>', char: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2.500a8 6.500 0 0 1 16 0V21Z"/>', bag: '<path d="M8 8V6.500a4 4 0 0 1 8 0V8h3.500L21 21H3L4.500 8Zm2 0h4V6.500a2 2 0 0 0-4 0Z"/>', allies: '<circle cx="8.500" cy="8" r="3.600"/><circle cx="16.800" cy="9" r="2.900"/><path d="M1.500 20v-1.500a7 5.600 0 0 1 14 0V20ZM17 20v-1.500a8.400 8.400 0 0 0-1.700-5 5.600 5 0 0 1 7.200 4.700V20Z"/>',
  skills: '<path d="M20.500 2.500 10 12l2 2 9.500-10.500ZM8.500 11 6.500 13l2 2-5.500 5.500 1 1L9.500 16l2 2 2-2Z"/>', map: '<path fill-rule="evenodd" d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7Zm0 4.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400Z"/>' };
const sign = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${SIGN[k]}</svg>`;

/* ---------- What you own ---------- */
const armorInfo = a => [a.def && `Takes ${pct(a.def)} off every hit`, a.hp && `+${a.hp} health`, a.en && `stamina returns ${pct(a.en)} faster`].filter(Boolean).join(', ') || 'No protection';
const items = () => { const g = K.gear(), S = K.S, l = [];
  g.w.slice().sort(DROPS.sort(K.WEAPONS)).forEach(i => { const w = K.WEAPONS[i], rank = g.honing?.[i] || 0; l.push({ id: 'w' + i, kind: 'w', type: 'Weapon', name: w.name + (rank ? ' +' + rank : ''), pic: img('w' + i), on: g.wi === i, info: i ? `+${w.atk} attack` : 'The sword you arrived with', gear: w }); });
  g.a.slice().sort(DROPS.sort(K.ARMOR)).forEach(i => { const a = K.ARMOR[i]; l.push({ id: 'a' + i, kind: 'a', type: 'Armor', name: a.name, pic: img('a' + i), on: g.ai === i, info: armorInfo(a), gear: a }); });
  SUPPLIES.LIST.forEach(q => { const n = SUPPLIES.count(S, q.id); if (n) l.push({ id: q.id, kind: 's', type: q.kind === 'potion' ? 'Potion' : 'Food', name: q.name, pic: img(ART[q.id] ? q.id : q.kind === 'potion' ? 'tonic' : 'loaf'), n, info: SUPPLIES.effect(q) + (q.kind === 'food' ? ', also while you fight' : ''), sup: q }); });
  if (g.q.loaf === 1) l.push({ id: 'questloaf', kind: 's', type: 'Quest item', name: "Nan's loaf", pic: img('loaf'), info: 'For Old Pell, in the garden west of the plaza' });
  return l; };

/* ---------- Panels ---------- */
const btn = (a, t, go, ok = 1) => `<button ${go ? 'class="go" ' : ''}data-a="${a}" ${ok ? '' : 'disabled'}>${t}</button>`;
const pane = (t, body, side = '', foot = '') => `<h2><span>${t}</span>${side}</h2><div class="body">${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`, coins = () => `<em>${K.S.coin.toLocaleString('en-US')} coins</em>`;
const line = (k, v, note = '') => `<div class="st"><dt>${k}${note ? `<small>${note}</small>` : ''}</dt><dd>${v}</dd></div>`;
const meter = (k, v, max, cls) => `<div class="mt ${cls}"><span>${k}</span><b>${num(v)} / ${num(max)}</b><div><i style="width:${Math.max(0, Math.min(100, v / max * 100)).toFixed(1)}%"></i></div></div>`;
const head = (face, name, sub) => `<div class="who">${face ? `<img alt="" src="${face}">` : '<span class="unk" aria-hidden="true">?</span>'}<div><h3>${name}</h3><p>${sub}</p></div></div>`;
const rar = id => /^[wa]\d/.test(id) ? DROPS.RARITY[DROPS.rarity(id)].ink : ''; // the color of a piece's rarity
const slot = (a, label, name, info, pic, id) => `<button class="eq" data-a="${a}">${pic}<span><small>${label}, ${DROPS.tag(id)}</small><span style="color:${rar(id)}">${name}</span><small>${info}</small></span></button>`;

const charView = () => { const S = K.S, g = K.gear(), v = K.stats(), w = K.WEAPONS[g.wi], a = K.ARMOR[g.ai], pts = K.points(), meal = SUPPLIES.meal, rank = g.honing?.[g.wi] || 0;
  const L = pane('Equipment', slot('kind-a', 'Armor', a.name, armorInfo(a), img('a' + g.ai), 'a' + g.ai) + slot('kind-w', 'Weapon', w.name + (rank ? ' +' + rank : ''), w.atk ? `+${w.atk} attack` : 'The sword you arrived with', img('w' + g.wi), 'w' + g.wi)
    + (S.restedUntil > Date.now() ? '<div class="eq"><span><small>Well Rested</small>+5% attack · +5% XP<small>' + Math.ceil((S.restedUntil-Date.now())/60000) + ' minutes remaining</small></span></div>' : '')
    + `<div class="eq">${img('hone')}<span><small>Honing</small>${rank ? 'Blade +' + rank : 'Not honed yet'}<small>${rank ? `+${rank * 6} attack` : 'The blacksmith in the Town of Beginnings can hone your sword'}</small></span></div>`
    + `<div class="eq${meal ? '' : ' none'}">${img(meal && ART[meal.q.id] ? meal.q.id : 'meal')}<span><small>Food</small>${meal ? meal.q.name : 'Not eating'}<small>${meal ? `Restoring health, ${Math.ceil(meal.left)} seconds left` : 'Food restores health little by little'}</small></span></div>`, coins());
  const R = pane('Status', head(K.face('hero'), 'You', `Level ${S.lvl}`) + meter('Experience', S.xp, K.need(), 'xp') + meter('Health', v.hp, v.maxHp, 'hp') + meter('Stamina', v.en, v.maxEn, 'en') + meter('Link gauge', v.link, 100, 'lk')
    + `<h3 class="sec">Stats</h3><dl>${line('Attack', v.atk, `${v.atkLvl} from level, ${w.atk} from sword, ${rank * 6} from honing, ${v.up('atk')} from skills`)}${line('Maximum health', num(v.maxHp), `${100 + 18 * (S.lvl - 1)} from level, ${a.hp} from armor, ${v.up('hp')} from skills`)}${line('Protection', pct(v.prot(a.def)), `Taken off every hit. ${pct(a.def)} from armor, ${pct(v.up('def'))} from skills`)}${line('Critical hits', pct(v.crit), 'Chance to deal 1.6 times the damage')}${line('Maximum stamina', num(v.maxEn), `Grows with every level, ${v.up('en')} from skills. Attacks, dodges and skills use it`)}${line('Stamina recovery', one(v.enRate(a.en)) + ' per second', 'Starts a moment after your last attack or dodge, or after 2 seconds if you run out')}${line('Health recovery', one(v.maxHp * .035) + ' per second', 'Starts 7 seconds after your last hit')}</dl>`
    + `<h3 class="sec">Sword skills</h3><dl>${K.ARTS.map((q, i) => line(q.name, S.skills[i] ? `Rank ${S.skills[i]} of ${K.RANKS}` : 'Not learned')).join('')}</dl><div class="row">${btn('skills', pts ? `Spend ${pts} skill point${pts === 1 ? '' : 's'}` : 'Open skill tree', pts)}</div>`
    + `<h3 class="sec">Journey</h3><dl>${line('Enemies defeated', num(S.kills.reduce((x, y) => x + y, 0)))}${line('Guardians defeated', `${Math.min(4, S.open)} of 4`)}${line('Companions won over', `${S.beat.length} of ${Math.max(4, S.beat.length)}`)}${line('Waystones unlocked', `${S.way.length} of 9`)}</dl>`);
  return [L, R]; };

let questPick = '', guiding = false;
const potionOwned = () => SUPPLIES.LIST.find(o => o.kind === 'potion' && SUPPLIES.count(K.S, o.id));
const questView = () => {
  const done = K.S.tutorials.potionSlot;
  const jobs = CITY.jobs(K.S);
  const q = K.gear().q;
  const tasks = [{ id: 'inventory', name: 'Pack a potion', who: 'Inventory tutorial',
    state: q.inventory ? 'active' : 'available',
    text: done ? 'You assigned a potion to your hotbar.' : potionOwned()
      ? 'Drag a potion from your Bag to the hotbar. Use the slot key when you need to heal.'
      : 'Buy a potion from Mirelle in the east market, then return here.' }, ...jobs];
  const step = CITY.tutorialStep(K.S);
  if (step !== 'inventory') tasks.shift();
  if (step === 'guide') tasks.push({id:'guide',name:'Talk to Linnet',who:'Linnet · City Guide',state:'active',text:'Find Linnet near the clock tower. Follow her yellow quest marker, approach her, and interact to talk.'});
  if (step === 'gear') tasks.push({id:'gear', name:'Gear up', who:'Perrin · Light armour',
    state:'active', text:'Visit Perrin east of the clock tower. Buy the Padded Coat for 35 gold, or equip armour you already own at the shop. Getting equipped completes the quest.'});
  if (step === 'inn') tasks.push({id:'inn', name:'A night at the Griffin', who:'Osric · Sleeping Griffin', state:q.inn ? 'active' : 'available',
    text:CITY.goal(K.S)[0] + '. The inn is west of the plaza. Sleep in Room 2 at night for 15 minutes of +5% XP and +5% attack.'});
  if (!tasks.length && step === 'loaf') tasks.push({id:'loaf',name:'A loaf for Old Pell',who:'Nan Tully',state:'available',text:'Talk to Nan inside the bakery east of the clock tower.'});
  if (!tasks.length && step === 'boar') tasks.push({id:'boar',name:'Boar bounty',who:'Captain Aldric',state:'available',text:'Meet Captain Aldric beside the south gate.'});
  if (!tasks.length) return [pane('Quest list','<p>All tutorial quests completed.</p>'),pane('Free exploration','<p>Open the map to explore the next floor.</p>')];
  const selected = tasks.find(t => t.id === questPick) || tasks[0];
  const labels = { available:'Next quest', active: 'In progress', ready: 'Ready to turn in', complete: 'Completed' };
  const list = ['available','ready','active','complete'].map(state => {
    const group = tasks.filter(t => t.state === state);
    if (!group.length) return '';
    return `<h3 class="sec">${labels[state]}</h3>` + group.map(t =>
      `<button class="jobRow" data-a="job-${t.id}" aria-pressed="${t === selected}">${t.name}</button>`).join('');
  }).join('');
  const guide = selected.id === 'inventory' && !done && potionOwned();
  const detail = `<h3 class="sec">${selected.who}</h3><p>${selected.text}</p>` +
    (selected.state === 'ready' ? `<p>Talk to ${selected.who}.</p>` : '') +
    (guide ? '<div class="row">' + btn('practice',q.inventory ? 'Show me how' : 'Accept quest',true) + '</div>' : '');
  return [pane('Quest list',list), pane(selected.name,detail)];
};
const animateDrag = (source, target) => {
  source.classList.add('questHint');
  target.classList.add('questHint');
  const art = source.querySelector('img,svg');
  if (!art || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ghost = art.cloneNode(true);
  ghost.removeAttribute('id');
  ghost.setAttribute('aria-hidden','true');
  ghost.classList.add('potionDemo');
  source.append(ghost);
  const from = source.getBoundingClientRect(), to = target.getBoundingClientRect();
  const move = 'translate(' + (to.left + to.width/2 - from.left - from.width/2) + 'px,' +
    (to.top + to.height/2 - from.top - from.height/2) + 'px)';
  ghost.animate([{opacity:0},{opacity:.9,offset:.2,transform:'translate(0,0)'},{opacity:.9,offset:.78,transform:move},{opacity:0,transform:move}],{duration:2200,iterations:Infinity});
};
const guideSkill = () => {
  const id = K.S.tutorials.skillDrag;
  if (tab !== 'skills' || !Number.isInteger(id)) return;
  const source = $('cmL').querySelector('[data-a="node-' + id + '"]');
  const bar = $('cmL').querySelector('.skB');
  if (!source || !bar) return;
  const target = bar.querySelector('.none') || bar.querySelector('button');
  bar.nextElementSibling.textContent = 'Drag the highlighted skill onto the hotbar. Use the slot key in combat.';
  animateDrag(source, target);
};
const guidePotion = () => {
  if (!guiding || tab !== 'bag') return;
  const bar = $('cmL').querySelector('.skB');
  if (K.S.tutorials.potionSlot) {
    bar.nextElementSibling.textContent = 'Quest complete! Next, visit Nan at the bakery.';
    bar.nextElementSibling.setAttribute('role','status');
    guiding = false;
    return;
  }
  const potion = potionOwned();
  if (!potion) return;
  const source = $('cmL').querySelector('[data-a="item-' + potion.id + '"]');
  if (!source) return;
  const target = bar.querySelector('.none') || bar.querySelector('button');
  source.classList.add('questHint');
  target.classList.add('questHint');
  bar.nextElementSibling.textContent = 'Drag the highlighted potion here, or select it and tap a slot.' +
    (target.classList.contains('none') ? '' : ' This replaces the current shortcut.');
  animateDrag(source, target);
};
const bagView = () => { const all = items(), l = all.filter(i => kind === 'all' || i.kind === kind), S = K.S; let it = l.find(i => i.id === pick) || l[0]; pick = it ? it.id : '';
  const L = pane('Items', `<div class="chips" role="group" aria-label="Show">${KINDS.map(([k, t]) => `<button data-a="kind-${k}" aria-pressed="${k === kind}">${t}</button>`).join('')}</div><div class="grid">${l.map(i => `<button class="slot${i.on ? ' on' : ''}${i.gear ? ' rare' : ''}${i.sup ? ' sup' : ''}"${i.gear ? ` style="--r:${rar(i.id)}"` : ''} data-a="item-${i.id}" aria-pressed="${i === it}" aria-label="${i.name}${i.gear ? ', ' + DROPS.RARITY[DROPS.rarity(i.id)].name : ''}${i.n ? ', ' + i.n : ''}${i.on ? ', equipped' : ''}" title="${i.name}">${i.pic}${i.n ? `<b>${i.n}</b>` : ''}${i.on ? '<em>E</em>' : ''}</button>`).join('')}${'<span class="slot"></span>'.repeat(Math.max(0, SLOTS - l.length))}</div>`, coins(), HOTBAR.strip(it && it.sup ? it.id : null, all.some(i => i.sup) ? 'Drag a potion or food onto a slot. Drag it off to take it away.' : 'Buy potions and food in the city, then drag them here.'));
  if (!it) return [L, pane('Items', `<p class="dim">Nothing here yet. The shops east of the clock tower sell weapons, armor and potions.</p>`)];
  const g = K.gear(), v = K.stats(); let cmp = '', b = '';
  const d = (k, a, z, f = num) => a === z ? line(k, f(z)) : line(k, `${f(a)} <span class="to">to</span> <span class="${z > a ? 'up' : 'dn'}">${f(z)}</span>`);
  if (it.kind === 'w') cmp = d('Attack', v.atk, v.atk - K.WEAPONS[g.wi].atk + it.gear.atk);
  if (it.kind === 'a') { const c = K.ARMOR[g.ai], n = it.gear; cmp = d('Protection', v.prot(c.def), v.prot(n.def), pct) + d('Maximum health', v.maxHp, v.maxHp - c.hp + n.hp) + d('Stamina per second', v.enRate(c.en), v.enRate(n.en), one); }
  let tip = ''; if (it.sup) { const q = it.sup, no = SUPPLIES.why(q.id), left = Math.ceil(SUPPLIES.wait(q.id) * (q.kind === 'potion' ? SUPPLIES.COOL : q.secs)), up = SUPPLIES.LIST.filter(o => o.kind === q.kind && o.lvl <= S.lvl).pop();
    cmp = line('Your health', `${num(v.hp)} / ${num(v.maxHp)}`) + line('Restores', `${pct(Math.min(1, q.heal / v.maxHp))}`, `Share of your full health at level ${S.lvl}`) + (q.kind === 'food' ? line('Health per second', one(q.heal / q.secs)) : line('Wait between potions', SUPPLIES.COOL + ' seconds'));
    if (up && up.heal > q.heal) tip = `<p class="dim">At your level you can buy ${up.name}, which restores ${up.heal}.</p>`;
    b = btn('use-' + q.id, `<i></i>${!no ? q.kind === 'potion' ? 'Drink one' : 'Eat one' : no === 'soon' ? `Ready in ${left} second${left === 1 ? '' : 's'}` : q.kind === 'food' && SUPPLIES.meal ? `Still eating, ${Math.ceil(SUPPLIES.meal.left)} seconds left` : no.replace(/\.$/, '')}`, !no, !no); }
  if (it.gear) b = btn('use-' + it.id, `<i>${it.on ? 'E' : ''}</i>${it.on ? 'Equipped' : 'Equip'}`, !it.on, !it.on);
  const offer = !it.on && TRADE.goods(S).find(q => q.id === it.id);
  if (offer) {
    const label = num(offer.cost) + (offer.cost === 1 ? ' coin' : ' coins');
    if (sure === 'sell:' + it.id) {
      b = btn('cancel', 'Cancel') + btn('confirm-' + it.id, 'Sell for ' + label, true);
      tip += '<p class="dim">Sell ' + (it.sup ? 'one ' : '') + it.name + '?' + (it.gear && it.gear.drop ? ' Shops cannot replace this drop.' : '') + '</p>';
    } else b += btn('sell-' + it.id, (it.sup ? 'Sell one' : 'Sell') + ' · ' + label);
  } else if (it.gear && !it.on && !it.gear.cost) tip += '<p class="dim">Starter gear cannot be sold.</p>';
  return [L, pane(it.gear ? `<b style="font-weight:inherit;color:${rar(it.id)}">${it.name}</b>` : it.name, `<div class="big">${it.pic}</div><p class="kind">${it.gear ? DROPS.tag(it.id) + ' ' + it.type.toLowerCase() : it.type}${it.gear && it.gear.drop ? it.kind === 'a' ? `, ${DROPS.SETS[it.gear.floor]}` : `, dropped by ${K.ISLES[it.gear.floor].boss.name}` : ''}${it.sup ? `, you have ${it.n} of ${SUPPLIES.cap(it.id)}` : ''}</p><p>${it.info}.</p>${cmp ? `<dl>${cmp}</dl>` : ''}${tip}`, '', b)]; };

const WEAPON = { sword: ['Sword', 'Quick three-cut combos up close'], spear: ['Spear', 'Thrusts and sweeps from a step further back'], hammer: ['Hammer', 'Slower swings that hit hardest'] };
const status = d => { const S = K.S; return S.party.includes(d.id) ? 'in' : S.beat.includes(d.id) ? 'won' : d.isle <= S.open ? 'free' : 'hid'; };
const NOTE = { in: 'In your party', won: 'Won over', free: 'Not won over yet', hid: 'Not met yet' };
const allyView = () => { const S = K.S, order = { in: 0, won: 1, free: 2, hid: 3 }, l = K.ROSTER.filter(q => S.pals.includes(q.id) || S.party.includes(q.id) || S.beat.includes(q.id)).sort((a, b) => order[status(a)] - order[status(b)]), d = l.find(q => q.id === ally) || l[0], s = status(d), v = K.stats(), isle = K.ISLES[d.isle].name, w = WEAPON[d.weapon], heavy = d.weapon === 'hammer'; ally = d.id;
  const L = pane('Companions', `<div class="folk">${l.map(q => { const z = status(q); return `<button class="mate ${z}" data-a="ally-${q.id}" aria-pressed="${q === d}">${z === 'hid' ? '<span class="unk" aria-hidden="true">?</span>' : `<img alt="" src="${K.face(q.id)}">`}<span>${z === 'hid' ? 'Unknown' : q.name}<small>${NOTE[z]}</small></span></button>`; }).join('')}</div>`, `<em>Party ${S.party.length + 1} of ${K.PARTY_MAX}</em>`);
  if (s === 'hid') return [L, pane('Unknown', head('', 'Unknown', NOTE[s]) + `<p>Someone is waiting on ${isle}. Defeat the guardian of ${K.ISLES[d.isle - 1].name} to get there.</p>`)];
  const c = K.party().find(q => q.d.id === d.id), where = s === 'in' ? `If you disband them, they go home to ${isle}. You can invite them back there.` : S.party.length >= K.PARTY_MAX - 1 ? 'Your party is full. Disband someone to make room.' : s === 'won' && S.pals[d.isle] !== d.id && !S.party.includes(S.pals[d.isle]) ? `${K.ROSTER.find(q => q.id === S.pals[d.isle]).name} is waiting on ${isle} at the moment. ${d.name} comes back there once they join you.` : s === 'won' ? `Waiting on ${isle}. Talk to ${d.name} there to invite them back.` : `Find ${d.name} on ${isle} and win a duel to invite them.`;
  return [L, pane(d.name, head(K.face(d.id), d.name, `Level ${S.lvl}, ${NOTE[s].toLowerCase()}`) + (c ? meter('Health', c.out > 0 ? 0 : c.hp, v.maxHp, 'hp') : '') + (s === 'free' ? '' : `<blockquote>${d.win}</blockquote>`)
    + `<h3 class="sec">Equipment</h3><div class="eq">${img(d.weapon === 'sword' ? 'w2' : d.weapon)}<span>${w[0]}<small>${w[1]}</small></span></div>`
    + `<h3 class="sec">Stats${s === 'in' ? '' : ' in your party'}</h3><dl>${line('Attack', Math.round(v.atk * (heavy ? .55 : .38)), 'Grows with your level, sword, honing and Attack skill')}${line('Attack pace', heavy ? 'Every 2.2 seconds' : 'Every 1.7 seconds')}${line('Maximum health', num(v.maxHp), 'Always the same as yours')}${line('Gets back up', 'After 14 seconds', 'With 70% health')}</dl>`
    + `<h3 class="sec">Home</h3><p>${isle}</p><p class="dim">${where}</p>`, '', s !== 'in' ? '' : sure === d.id ? `<button data-a="keep"><i>←</i>Keep</button><button class="no" data-a="bye-${d.id}"><i>✕</i>Yes, disband</button>` : `<button class="no" data-a="part-${d.id}"><i>✕</i>Disband</button>`)]; };

const draw = () => { if (!open) return; const f = document.activeElement, a = f && f.dataset && $('cmenu').contains(f) ? f.dataset.a || f.dataset.t : '', [L, R] = { char: charView, bag: bagView, quests: questView, allies: allyView, skills: () => HOTBAR.view({ pane, line, btn }) }[tab](), top = $('cmR').scrollTop, topL = $('cmL').scrollTop, side = ($('cmL').querySelector('.folk') || {}).scrollLeft;
  $('cmenu').className = 'v-' + tab; $('cmL').innerHTML = L; $('cmR').innerHTML = R; $('cmL').scrollTop = topL; if (side) $('cmL').querySelector('.folk').scrollLeft = side; $('cmR').scrollTop = draw.key === tab + ally ? top : 0; draw.key = tab + ally;
  document.querySelectorAll('#cmT button').forEach(b => { const on = b.dataset.t === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  if (tab === 'skills' && !K.S.tutorials.firstSkill && K.points() > 0) {
    const learn = $('cmR').querySelector('[data-a^="learn-"]:not(:disabled),[data-a^="grow-"]:not(:disabled)');
    if (learn) {
      learn.classList.add('questHint');
      const hint = document.createElement('p');
      hint.textContent = 'Your first skill · Read the effect, then press Learn to spend 1 point.';
      hint.setAttribute('role','status');
      $('cmR').querySelector('.body').prepend(hint);
    }
  }
  wire(); guidePotion(); guideSkill(); if (a) { const b = $('cmenu').querySelector(`[data-a="${a}"]:not(:disabled),[data-t="${a}"]`) || $('cmenu').querySelector('#cmT [aria-selected=true]'); b && b.focus({ preventScroll: true }); } };

/* ---------- The stage ---------- */
const makeStage = () => { const T = K.T; stage = new T.Scene(); stage.fog = new T.Fog(0xffffff, 90, 100); cam = new T.PerspectiveCamera(30, 1, .1, 60);
  const cv = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; }, flat = (t, o) => new T.MeshBasicMaterial(Object.assign({ map: t, fog: false, depthWrite: false, transparent: true }, o));
  glow = new T.Mesh(new T.PlaneGeometry(5, 5), flat(cv(256, (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }))); glow.renderOrder = -1;
  floor = new T.Mesh(new T.CircleGeometry(1.2, 72), flat(cv(512, (x, n) => { const h = n / 2, ring = (r, w, a) => { x.lineWidth = w; x.strokeStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.arc(h, h, h * r, 0, 7); x.stroke(); }; x.fillStyle = 'rgba(240,246,250,.42)'; x.beginPath(); x.arc(h, h, h * .97, 0, 7); x.fill(); ring(.965, 9, .95); ring(.86, 3, .8); ring(.5, 3, .6); x.lineWidth = 14; x.strokeStyle = 'rgba(236,150,24,.95)'; [0, 1, 2].forEach(i => { x.beginPath(); x.arc(h, h, h * .91, i * 2.094 + .2, i * 2.094 + .9); x.stroke(); }); }))); floor.rotation.x = -Math.PI / 2;
  shade = new T.Mesh(new T.CircleGeometry(1.2, 48), new T.ShadowMaterial({ opacity: .38, fog: false })); shade.rotation.x = -Math.PI / 2; shade.receiveShadow = true; stage.add(shade);
  light = new T.DirectionalLight(0xfff4e4, 1); light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.0006; light.shadow.normalBias = .02; Object.assign(light.shadow.camera, { left: -2.2, right: 2.2, top: 2.8, bottom: -2.2, near: .5, far: 14 });
  dark = new T.MeshBasicMaterial({ color: 0x1c1b1a, fog: false }); stage.add(glow, floor, light, light.target, new T.HemisphereLight(0xf4f8ff, 0x9a9a98, .78)); };
const backdrop = () => { // one picture of the world as it was when the menu opened, blurred and a little faded
  const T = K.T, ren = K.ren, W = 384, H = Math.max(2, Math.round(W * innerHeight / innerWidth)), rt = () => new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); if (!blur || blur.H !== H) { if (blur) { blur.a.dispose(); blur.b.dispose(); blur.m.dispose(); blur.q.geometry.dispose(); } blur = null; } let a = blur ? blur.a : rt(), b = blur ? blur.b : rt(); const hid = [K.hero, ...K.party()].filter(c => c.g.visible); hid.forEach(c => { c.g.visible = false; }); ren.setRenderTarget(a); ren.clear(); ren.render(K.scene, K.cam); hid.forEach(c => { c.g.visible = true; });
  const m = blur ? blur.m : new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new T.Vector2() }, w: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec2 d; uniform float w; void main(){ vec3 c = vec3(0.); float s = 0.; for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) / 16.); c += min(texture2D(t, u + d * float(i)).rgb, vec3(1.)) * k; s += k; } c /= s; gl_FragColor = vec4(mix(c, c * .62 + vec3(.17, .185, .2), w), 1.); }' });
  const sc = blur ? blur.sc : new T.Scene(), q = blur ? blur.q : new T.Mesh(new T.PlaneGeometry(2, 2), m), o = blur ? blur.o : new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; if (!blur) sc.add(q);
  [[1, 0, 0], [0, 1, 0], [1.6, 0, 0], [0, 1.6, 1]].forEach(([x, y, w]) => { m.uniforms.t.value = a.texture; m.uniforms.d.value.set(x / W, y / H); m.uniforms.w.value = w; ren.setRenderTarget(b); ren.render(sc, o); [a, b] = [b, a]; }); ren.setRenderTarget(null); blur = { H, a, b, m, sc, q, o }; stage.background = a.texture; };
let blur = null, turnB = 0; const behind = () => { if (open && ++turnB % 2) backdrop(); }; // playing with friends: the world behind the menu goes on
/* Thin lines from the equipment list to what he is wearing, and the pointer from the panel to the round button. */
const wire = () => { const n = $('cmN').style, t = $('cmT').querySelector('[aria-selected=true]').getBoundingClientRect(), l = $('cmL').getBoundingClientRect(), tall = innerWidth <= 760 && innerHeight > innerWidth; n.display = tall ? 'none' : ''; n.left = l.left - 12 + 'px'; n.top = t.top + 26 - 12 + 'px';
  const W = $('cmW'); if (tab !== 'char' || tall || shown !== 'hero') { W.innerHTML = ''; return; } const T = K.T, v = new T.Vector3(), at = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) * innerWidth / 2, (1 - v.y) * innerHeight / 2]; }, p = K.hero.g.position, a = K.hero.base.getWorldPosition(new T.Vector3()).lerp(K.hero.tip.getWorldPosition(new T.Vector3()), .3); let h = '';
  [['kind-w', [a.x, a.y, a.z]], ['kind-a', [p.x, p.y + 1.22, p.z]]].forEach(([k, q]) => { const e = $('cmL').querySelector(`[data-a=${k}]`); if (!e) return; const b = e.getBoundingClientRect(), y = b.top + b.height / 2; if (y < l.top + 40 || y > l.bottom - 6) return; const [x2, y2] = at(...q), x1 = l.right, m = Math.min(x2 - 20, x1 + 46 + (k === 'kind-w' ? 0 : 16)); h += `<path d="M${x1} ${y.toFixed(1)}H${m.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="5"/>`; }); if (W.innerHTML !== h) W.innerHTML = h; };
const home = () => { if (shown === 'hero') { K.scene.add(K.hero.g); } else if (shown && copies[shown]) stage.remove(copies[shown].g); shown = null; };
const put = id => { if (shown === id) return; home(); const h = K.hero; if (id === 'hero') stage.add(h.g); else { const d = K.ROSTER.find(q => q.id === id); let c = copies[id]; if (!c) { c = copies[id] = K.makeFolk(d); if (status(d) === 'hid') c.g.traverse(m => { if (m.isMesh) { m.userData.was = m.material; m.material = dark; } }); } c.g.position.copy(h.g.position); c.g.rotation.y = 0; stage.add(c.g); c.pose(0, 0, {}); } shown = id; turn = .35; act = null; };
const frame = dt => { if (!open) return; now += dt; const id = tab === 'allies' ? ally : 'hero'; put(id); const c = id === 'hero' ? K.hero : copies[id], p = K.hero.g.position; let a = {}; if (act) { act.t += dt; if (act.t < act.dur) a = act.key ? { key: act.key, t: act.t, combat: 1 } : { cheer: 1 }; else act = null; }
  c.pose(0, dt, a); const T = K.T, r = $('cmS').getBoundingClientRect(), W = innerWidth, H = innerHeight, tall = Math.max(2.45, 2.0 * r.height / Math.max(60, r.width)), D = 6, y = p.y + 1.04, yaw = c.g.rotation.y + turn, sx = Math.sin(yaw), cz = Math.cos(yaw);
  cam.fov = 2 * Math.atan(tall * H / r.height / 2 / D) * 180 / Math.PI; cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - r.left - r.width / 2, H / 2 - r.top - r.height / 2, W, H); cam.position.set(p.x + sx * D, y + .55, p.z + cz * D); cam.lookAt(p.x, y, p.z); cam.updateMatrixWorld();
  floor.position.set(p.x, p.y + .004, p.z); shade.position.set(p.x, p.y + .008, p.z); glow.position.set(p.x - sx * 3, y + .1, p.z - cz * 3); glow.rotation.y = yaw; light.target.position.copy(p); light.position.set(p.x + sx * 5 - cz * 2.6, p.y + 5.5, p.z + cz * 5 + sx * 2.6); wire(); };

/* ---------- Opening, closing and input ---------- */
const show = (t = 'char') => { if (!stage) makeStage(); backdrop(); sure = ''; if (t === 'skills') HOTBAR.fresh(); if (t === 'firstskill') HOTBAR.firstLesson(); open = true; tab = t === 'firstskill' ? 'skills' : t === 'practice' ? 'quests' : t; turn = .35; act = null; $('cmenu').hidden = false; document.body.classList.add('menuOn'); if (t === 'practice') press('practice-now'); else draw(); $('cmT').querySelector('[aria-selected=true]').focus({ preventScroll: true }); if (window.TUTOR && t !== 'practice' && t !== 'firstskill') TUTOR.page(tab); };
const hide = () => { guiding = false; if (!open) return; HOTBAR.stop(); home(); for (const k in copies) { copies[k].g.traverse(m => { if (m.userData.was) m.material = m.userData.was; }); K.drop(copies[k].g); } copies = {}; open = false; $('cmenu').hidden = true; document.body.classList.remove('menuOn'); };
const go = t => { if (t === tab) return; guiding = false; HOTBAR.stop(); tab = t; sure = ''; if (t === 'skills') HOTBAR.fresh(); if (t === 'bag') { kind = 'all'; pick = ''; } draw(); if (window.TUTOR) TUTOR.page(tab); };
const press = a => { const [k, v] = a.split('-'); const previous = sure;
  if (k === 'job') { questPick = v; return draw(); }
  if (k === 'practice' && a !== 'practice-now') return K.inventoryLesson();
  if (k === 'practice') {
    const potion = potionOwned();
    if (!potion) return draw();
    K.gear().q.inventory = true;
    guiding = true;
    tab = 'bag';
    kind = 's';
    pick = potion.id;
    $('cmL').scrollTop = 0;
    return draw();
  }
  sure = k === 'part' ? v : '';
  if (tab === 'bag' && v === pick && (k === 'sell' || k === 'confirm')) {
    if (k === 'sell') sure = 'sell:' + v;
    else if (previous === 'sell:' + v) K.sell(v);
    return draw();
  } if (k === 'bye') K.part(v);
  if (k === 'kind') { kind = v; if (tab !== 'bag') { tab = 'bag'; const g = K.gear(); pick = v === 'w' ? 'w' + g.wi : 'a' + g.ai; } } if (k === 'item') pick = v; if (k === 'ally') ally = v; if (k === 'skills') return go('skills'); if (tab === 'skills' || k === 'slot') HOTBAR.press(k, +v);
  if (k === 'use' && K.use(v)) act = /^w\d/.test(v) ? { key: 's1', t: 0, dur: .47 } : { t: 0, dur: 1.3 };
  draw(); };
const key = e => { const c = e.code; if (e.repeat && !/^Arrow/.test(c)) return; if (c === 'Escape' || c === 'KeyP') { e.preventDefault(); return K.close(c !== 'Escape'); }
  const t = { KeyC: 'char', KeyL: 'quests', KeyI: 'bag', KeyK: 'skills' }[c]; if (t) return tab === t ? K.close(true) : go(t); if ((tab === 'skills' || tab === 'bag') && HOTBAR.key(c)) return draw(); if (c === 'KeyM') return K.map();
  const f = document.activeElement; if (/^Arrow/.test(c) && f && f.dataset.t) { const i = TABS.findIndex(q => q[0] === tab), n = TABS[(i + (c === 'ArrowLeft' || c === 'ArrowUp' ? TABS.length - 1 : 1)) % TABS.length][0]; go(n); $('cmT').querySelector(`[data-t=${n}]`).focus(); } };
const init = k => { K = k; HOTBAR.onChoose(id => { if (tab === 'bag' && SUPPLIES.count(K.S, id)) { sure = ''; if (kind !== 'all') kind = 's'; pick = id; } }); $('cmT').innerHTML = TABS.map(([i, t]) => `<button role="tab" data-t="${i}"><i>${sign(i)}</i>${t}</button>`).join(''); $('cmG').innerHTML = `<button data-g="map"><i>${sign('map')}</i>Map</button>`; $('cmT').onclick = e => { const b = e.target.closest('[data-t]'); if (b) go(b.dataset.t); }; $('cmG').onclick = e => { const b = e.target.closest('[data-g]'); if (b) K[b.dataset.g](); }; $('cmX').onclick = () => K.close(true); $('bagB').onclick = () => K.open('bag');
  $('cmL').onclick = $('cmR').onclick = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) press(b.dataset.a); };
  $('cmPrev').onclick = () => { turn -= .6; }; $('cmNext').onclick = () => { turn += .6; }; const s = $('cmS'); let x = null; s.onpointerdown = e => { if (e.target !== s) return; x = e.clientX; s.setPointerCapture(e.pointerId); }; s.onpointermove = e => { if (x === null) return; turn -= (e.clientX - x) * .011; x = e.clientX; }; s.onpointerup = s.onpointercancel = () => { x = null; }; };
return { init, show, hide, key, frame, behind, refresh: () => draw(), demo: (key, dur) => { act = { key, t: 0, dur }; }, get isOpen() { return open; }, get scene() { return stage; }, get cam() { return cam; } };
})();
