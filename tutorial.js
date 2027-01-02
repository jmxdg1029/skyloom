'use strict';
/* What a new player sees once, all in the blue look of Jm's tutorial picture:
     hello   full screen slides at the first new game: what Skyloom is about, then the six steps from the first mob to floor 100
     fight   two pages at the first attack: the moves, and what happens when your block breaks. Then a small list ticks off each move as you try it
     town    a small window the first time you walk into a town: its picture, what it is, what you can do there. It shows any town that has a CARD (see CARD in city.js), once per town
     char, skills   the first time those pages of the character menu open: points at one part after the other
   The pictures are in tutorial-art.js. Progress belongs to the current character.
   game.js freezes the game, calls show('hello') or show('fight'), and gets it going again in close(). menu.js calls page(tab). */
window.TUTOR = (() => {
  const ART = window.TUTOR_ART || {}, key = k => `<kbd data-k="${k}">${window.CTRL ? CTRL.label(k) : k}</kbd>`;
  const STEPS = [
    ['welcome', 'Welcome to Skyloom', () => 'One hundred floors float above this meadow, and a boss guards the way to each one.<br>Fight, grow stronger, and climb from floor to floor.<br>Your journey begins now.'],
    ['mobs', 'Fight the mobs', () => 'Leave the town through the south gate. Every mob you beat gives you experience and coins.'],
    ['level', 'Level up', t => `Each level raises your health, attack and stamina, and earns you a skill point. ${t ? 'Spend it on the Skills page.' : `Press ${key('KeyK')} to spend it.`}`],
    ['gear', 'Buy gear', () => 'Spend your coins in the town shops. Better swords hit harder, and better armor keeps you standing. Every shopkeeper also buys what you no longer need.'],
    ['forge', 'Enhance your weapon', () => 'Dorn can hone your sword at his forge. Each step adds attack, up to +6.'],
    ['boss', 'Fight the floor boss', () => 'Every floor hides a cave. Find it, reach the level its chamber asks for, and defeat the boss inside.'],
    ['tower', 'Reach floor 100', () => 'Beating a boss opens the way to the next floor. Get stronger, keep climbing, and make it to the top.'],
  ], GOAL = 'Fight your way up to the 100th floor.';
  const MOVES = [
    ['slash', 'Slash', t => t ? 'Tap Slash' : '<kbd>Left click</kbd>', 'Three in a row make a combo. The third hits hardest.'],
    ['heavy', 'Heavy attack', t => t ? 'Hold Slash, then let go' : 'Hold <kbd>Left click</kbd>', 'Let go to strike. The longer you hold, the harder it hits.'],
    ['block', 'Block', t => t ? 'Hold Block' : `Hold <kbd>Right click</kbd> or ${key('KeyF')}`, 'Raise your sword before a hit lands.'],
    ['dodge', 'Dodge', t => t ? 'Tap Dodge' : key('KeyG'), 'A colored lane shows where an enemy will strike. Get out of it.'],
  ];
  const stun = window.BLOCK ? BLOCK.STUN : 7, BREAK = [
    ['block', 'BLOCK', 100, '#9fe0ff', 'Hold your block', 'While your sword is up, hits do much less damage.'],
    ['worn', 'BLOCK', 34, '#fbc457', 'Every hit wears it down', 'Each hit you block empties the Block bar. Bosses empty it faster.'],
    ['stun', `BROKEN ${stun} s`, 0, '#d8402f', 'Empty bar, you get stunned', `Your block breaks and you can't move or attack for ${stun} seconds. Enemies can still hit you.`],
  ];
  // [what to point at, title, words]. The hotbar only shows on a weapon's tab of the skill tree, so tabFor opens it for that step, and the first tab for the others
  const GUIDE = {
    bag: ['Bag', [
      ['#cmL .chips', 'Find your items', () => 'Filter your bag by item type, or choose All to see everything you carry.'],
      ['#cmL .grid', 'Choose an item', () => 'Select a sword, armor or supplies to inspect them. The E badge marks equipped gear.'],
      ['#cmR', 'Equip or use', () => 'Compare gear here before equipping it. Drag food or potions from your bag to the hotbar for quick access.']
    ]],
    char: ['Character', [['#cmL', 'Your equipment', () => 'This is what you are wearing. Click your armor or weapon to change it.'], ['#cmR .who~.mt', 'Your level and health', () => 'Fill the experience bar to level up. Attacks, dodges and sprinting use stamina.', '#cmR .who,#cmR .mt'], ['#cmR dl', 'Your stats', () => 'They grow when you level up, wear better gear, and hone your sword.'], ['#cmT', 'More pages', t => t ? 'Your bag, companions and skills are here.' : `Your bag, companions and skills are here. ${key('KeyC')}, ${key('KeyI')} and ${key('KeyK')} open them while you play.`]]],
    skills: ['Skill tree', [['#cmL h2', 'Skill points', () => 'You earn one each time you level up. Some chests hold one too.'], ['.skTabs', 'Two kinds of skills', () => 'Character skills are always on and make you stronger. The other tab holds attacks for your weapon.'], ['.skT', 'Choose a skill', () => 'Start at the top. Learning a skill opens the ones it leads to.'], ['#cmR', 'Learn it', () => 'Read what it does, then spend a point on the button below. More points raise its rank.'], ['.skB', 'Put attacks on your hotbar', t => `Drag a weapon skill you learned onto a slot. ${t ? 'Tap that slot in a fight to use it.' : 'In a fight, press the key on that slot to use it.'}`]]],
  };
  let K = null, place1 = null, el = null, at = 0, kind = '', list = null, eye = 0;
  const progress = () => K.progress();
  const mark = k => { progress()[k] = 1; K.save(); }, touch = () => document.body.classList.contains('tch');
  const DIA = '<i class="dia" aria-hidden="true"></i>', RULE = `<div class="rule">${DIA}</div>`, img = k => `<img src="${ART[k] || ''}" alt="" draggable="false">`;
  const townCard = () => { const { NAME, SUB, CARD: c } = place1; return `<div class="town box" role="dialog" aria-modal="true" aria-labelledby="tutH" tabindex="-1"><div class="pic">${img(c.pic)}<div><h2 id="tutH">${NAME}</h2><span>${SUB}</span></div></div><p class="about">${c.about}</p><h3>What you can do here</h3><ul>${c.todo.map(([i, t, h, s]) => `<li><canvas width="88" height="88" data-i="${i}" data-o="${t}" aria-hidden="true"></canvas><div><b>${h}</b><span>${s}</span></div></li>`).join('')}</ul><footer><p>${touch() ? 'Open the map to find these signs.' : `Press ${key('KeyM')} to find these signs on your map.`}</p><button class="hex" data-t="next">Explore</button></footer></div>`; };
  const signs = () => el.querySelectorAll('canvas').forEach(c => SKYMAP.icon(c.getContext('2d'), { icon: c.dataset.i, tone: c.dataset.o }, 44, 44, 38)); // the same signs as on the map
  const pages = () => kind === 'field' ? 2 : kind === 'boss' ? 4 : kind === 'town' ? 1 : kind === 'hello' ? STEPS.length : kind === 'fight' ? 2 : GUIDE[kind][1].length;
  const body = () => {
    if(kind==='field'){
      const {floor,target,boss,level}=place1;
      const map=touch()?'Tap the minimap':'Press '+key('KeyM');
      const caption=at?'The path beneath the vines':'The entrance from the field';
      const copy=at?
        `Defeat <b>${target} field mobs on Floor ${floor}</b> to reveal the entrance. Check your kills below your quests. ${map} to see the marker. The boss chamber opens at <b>level ${level}</b>.`:
        `<b>${boss}</b> waits inside a hidden cave. Look for a dark opening behind vines or falling water. Walk up to it to mark your world map immediately, even with zero kills.`;
      return ['step fieldGuide',`<div class="bg"><img src="entrance${at+1}.jpg" alt=""></div>
        <div class="mid"><h2 id="tutH">${at?'Or reveal it by hunting':'Find the boss entrance'}</h2>${RULE}
        <figure><img src="entrance${at+1}.jpg" alt="${caption}"><figcaption>Floor 1 &nbsp; ◇ &nbsp; ${caption}</figcaption></figure>
        <p>${copy}</p></div>`];
    }
    if (kind === 'boss') {
      const card = (title, content) => ['step', `<div class="bg">${img('boss')}</div><div class="mid"><h2 id="tutH">${title}</h2>${RULE}<div style="max-height:52vh;overflow:auto;width:min(92vw,760px);display:grid;justify-items:center;gap:8px">${content}</div></div>`];
      if (!at) return card('The guardian’s chamber', '<p>Watch the ground for attack warnings. Dodge out of the marked area, then strike while the guardian recovers.</p><p>Keep enough stamina for another dodge. Defeat the guardian to open the portal.</p>');
      if (at === 1) {
        const count = place1.bars - place1.phase + 1;
        return card('Reading the health bars', `<div style="display:flex;align-items:center;gap:12px;font-size:22px;font-weight:bold"><span style="width:min(52vw,340px);height:16px;border:2px solid white;transform:skew(-20deg);background:linear-gradient(90deg,#95dc45 62%,#edaa39 62%);box-shadow:0 2px 10px #091935"></span>×${count}</div>
          <p>×${count} counts the current bar${count > 1 ? ' plus ' + (count - 1) + ' more' : ' alone'}. Empty a bar and the number drops by one. The guardian hits harder with each new phase.</p><p>At ×1, empty the last bar to win.</p>`);
      }
      if (at === 2) return card('Challenge the guardian again', '<p>Open the treasure chest after your first victory. Collect your loot and skill point, then interact with the empty chest and choose <b>Fight again</b>.</p><p>The guardian returns stronger and faster. You can retry if you fall. Win once more to refill the chest for the final time.</p>');
      const d = window.DROPS;
      const rows = d.pool(place1.floor).map(({r,ids}) => `<tr><th scope="row" style="color:${d.RARITY[r].tint};text-align:left">${d.RARITY[r].name}</th><td>${d.rate(r,false)}</td><td>${d.rate(r,true)}</td><td>${r === 5 ? '???' : ids.map(id => d.item(id).name).join(' / ')}</td></tr>`).join('');
      return card('Floor ' + (place1.floor + 1) + ' treasure', `<p>Each chest rolls one sword or armor piece, plus coins and supplies. The rematch improves your odds of rare gear. Duplicate gear converts to coins.</p>
        <table style="width:100%;font-size:clamp(13px,2vh,17px);line-height:1.35;background:#081b39e8;border-spacing:8px 4px;text-align:center"><thead><tr><th>Rarity</th><th>First win</th><th>Rematch</th><th>Sword / Armor</th></tr></thead><tbody>${rows}</tbody></table>`);
    }
    if (kind === 'hello') { const [k, h, f] = STEPS[at], one = !at; return [one ? 'first' : 'step', `<div class="bg">${img(k)}</div><div class="mid"><h2 id="tutH">${h}</h2>${RULE}<p>${f(touch())}</p></div>${one ? `<div class="goal box">${DIA}<b>Objective</b><span>${GOAL}</span></div>` : ''}`]; }
    if (!at) return ['fight', `<div class="bg"></div><div class="cards"><h2 id="tutH">Your first fight</h2>${RULE}<div class="row4" style="--n:4">${MOVES.map(([k, h, f, t]) => `<div class="mv box">${img(k)}<h3>${h}</h3><div class="how">${f(touch())}</div><p>${t}</p></div>`).join('')}</div><div class="tip box">${DIA}<p>Attacking, dodging and sprinting use stamina, the blue line under your health. Ease off and it refills.</p></div></div>`];
    return ['fight', `<div class="bg"></div><div class="cards"><h2 id="tutH">Don't let your block break</h2>${RULE}<div class="row4 three" style="--n:3">${BREAK.map(([k, w, v, c, h, t]) => `<div class="mv box">${img(k)}<div class="bar${v ? '' : ' bad'}"><span>${w}</span><i style="--v:${v}%;--bc:${c}"></i></div><h3>${h}</h3><p>${t}</p></div>`).join('')}</div><div class="tip box">${DIA}<p>Lower your sword between hits. The Block bar starts to refill after a second.</p></div></div>`];
  };
  const LAST = { field:'Explore the field', boss: 'Enter battle', bag: 'Got it', hello: 'Start playing', fight: 'Start fighting', char: 'Got it', skills: 'Got it' };
  const draw = () => { const n = pages(), last = at === n - 1, next = `<button class="hex" data-t="next">${last ? LAST[kind] : 'Next'}${last ? '' : '<i aria-hidden="true"></i>'}</button>`, back = `<button data-t="back" ${at ? '' : 'hidden'}>Back</button>`, skip = `<button data-t="close" ${last ? 'hidden' : ''}>Skip</button>`;
    if (kind === 'town') { el.innerHTML = townCard(); signs(); return; }
    if (GUIDE[kind]) { const [h, l] = GUIDE[kind], q = l[at]; if (kind === 'skills') tabFor(q[0] === '.skB' ? 1 : 0); el.innerHTML = `<div class="spot"></div><div class="say box" role="dialog" aria-modal="true" aria-labelledby="tutH" tabindex="-1"><header>${DIA}<h2 id="tutH" style="font-size:inherit">${q[1]}</h2><span>${at + 1} / ${n}</span></header><p>${q[2](touch())}</p><footer>${skip}${back}${next}</footer></div>`; const t = document.querySelector(q[0]); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'nearest' }); place(); return; }
    const [c, h] = body(); el.innerHTML = `<div class="${c}" role="dialog" aria-modal="true" aria-labelledby="tutH" tabindex="-1">${h}<div class="top"><div class="name">${DIA}<span>Tutorial</span></div><div class="cnt">${at + 1} / ${n}</div></div><div class="nav"><span>${back}</span>${next}<span>${skip}</span></div></div>`; };
  const tabFor = i => { const b = document.querySelector(`.skTabs [data-a=tree-${i}]`); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); };
  const place = () => { // the light goes around the thing meant, the words go where there is the most room
    if (!el || !GUIDE[kind]) return; const q = GUIDE[kind][1][at], rs = [...document.querySelectorAll(q[3] || q[0])].slice(0, q[3] ? 9 : 1).map(e => e.getBoundingClientRect()).filter(r => r.width); if (!rs.length) return; const W = innerWidth, H = innerHeight, g = 7;
    const cr = document.querySelector(q[0]).closest('#cmL,#cmR'), cb = cr ? cr.getBoundingClientRect() : { top: 0, bottom: H }, x0 = Math.max(3, Math.min(...rs.map(r => r.left)) - g), x1 = Math.min(W - 3, Math.max(...rs.map(r => r.right)) + g), y0 = Math.max(3, cb.top - g, Math.min(...rs.map(r => r.top)) - g), y1 = Math.min(H - 3, cb.bottom + g, Math.max(...rs.map(r => r.bottom)) + g);
    const s = el.querySelector('.spot').style, b = el.querySelector('.say'), w = b.offsetWidth, h = b.offsetHeight, m = 22, mid = (a, z, n, N) => Math.max(12, Math.min(N - n - 12, (a + z - n) / 2)); s.left = x0 + 'px'; s.top = y0 + 'px'; s.width = x1 - x0 + 'px'; s.height = y1 - y0 + 'px';
    const o = [[W - x1 - m - w, x1 + m, mid(y0, y1, h, H)], [x0 - m - w, x0 - m - w, mid(y0, y1, h, H)], [H - y1 - m - h, mid(x0, x1, w, W), y1 + m], [y0 - m - h, mid(x0, x1, w, W), y0 - m - h]].filter(p => p[0] >= 0), p = o[0] || [0, mid(x0, x1, w, W), y0 > H - y1 ? 12 : H - h - 12]; b.style.left = p[1] + 'px'; b.style.top = p[2] + 'px'; };
  const focus = () => { const d = el.querySelector('[role=dialog]'); if (d) d.focus({ preventScroll: true }); };
  const id = (k, t) => k === 'town' ? 'town:' + t.CARD.id : k === 'boss' && t.floor ? 'boss:' + t.floor : k; // the boss guide comes once per floor. Floor 1 keeps the plain name, which older saves have
  const show = (k, t) => { if (el) return; kind = k; place1 = t; at = 0; el = document.createElement('section'); el.id = 'tut'; if (GUIDE[k]) { el.className = 'point'; eye = setInterval(place, 120); } document.body.append(el); document.body.classList.add('tutOn'); draw(); mark(id(k, t)); el.onclick = click; focus(); K.sound('open'); };
  const page = k => { if (K && GUIDE[k] && !progress()[k]) show(k); }; // from menu.js, when a page of the character menu opens
  const hide = () => { if (!el) return; clearInterval(eye); el.remove(); el = null; document.body.classList.remove('tutOn'); };
  const close = grab => { const k = kind; hide(); K.sound('ok'); if (GUIDE[k]) { if (k === 'skills') tabFor(0); const b = document.querySelector('#cmT [aria-selected=true]'); return b && b.focus({ preventScroll: true }); } if (k === 'fight') practice(); if (k === 'hello' && K.town()) return; /* a new game starts inside a town, so its window comes next */ K.close(grab); };
  const turn = d => { const n = at + d; if (n >= pages()) return close(true); if (n < 0) return; at = n; draw(); focus(); K.sound('tick'); };
  const click = e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) ({ close: () => close(true), next: () => turn(1), back: () => turn(-1) })[b.dataset.t](); };
  const press = e => { const c = e.code; if (e.repeat) return; if (c === 'Escape') { e.preventDefault(); return close(false); } if (/^(Enter|NumpadEnter|Space)$/.test(c) && e.target.closest && e.target.closest('#tut button')) return; // the button in focus takes it
    if (c === 'Tab') { e.preventDefault(); const l = [...el.querySelectorAll('button:not([hidden])')], i = l.indexOf(document.activeElement); return l[(i + (e.shiftKey ? l.length - (i < 0 ? 0 : 1) : 1)) % l.length].focus(); }
    if (/^(ArrowRight|Enter|NumpadEnter|Space)$/.test(c)) { e.preventDefault(); if (c === 'ArrowRight' && at === pages() - 1) return; turn(1); } else if (c === 'ArrowLeft') { e.preventDefault(); turn(-1); } };
  /* the list: waits while you are inside the city walls, where a swinging sword brings the guards */
  const practice = () => { list = { n: { slash: 0, heavy: 0, block: 0, dodge: 0 }, mv: null, dodge: 0, end: 0, box: null }; };
  const rows = () => { const b = document.querySelector('.sao-list'); if (b) list.box.style.top = Math.max(b.getBoundingClientRect().bottom, document.querySelector('.sao-coins') && touch() && innerHeight <= 500 ? 62 : 0) + 12 + 'px'; const n = list.n, t = touch(), row = (k, s, h, done) => `<div class="${done ? 'ok' : ''}"><i></i><span>${s}</span>${h}</div>`; list.box.innerHTML = `<b>${list.end ? 'You know the basics' : 'Try your moves'}</b>` + row('slash', `Slash ${Math.min(3, n.slash)} / 3`, '<kbd>Click</kbd>', n.slash > 2) + row('heavy', 'Heavy attack', '<kbd>Hold click</kbd>', n.heavy) + row('block', 'Block', `<kbd>${CTRL.label('KeyF')}</kbd>`, n.block) + row('dodge', 'Dodge', `<kbd>${CTRL.label('KeyG')}</kbd>`, n.dodge); };
  const tick = (P, dt, town) => { if (!list) return; const n = list.n; if (town) { if (list.box) list.box.hidden = true; return; } if (!list.box) { list.box = document.createElement('div'); list.box.id = 'tutL'; document.getElementById('hud').append(list.box); rows(); } list.box.hidden = false;
    if (list.end) { if ((list.end -= dt) < .5) list.box.classList.add('out'); if (list.end <= 0) { list.box.remove(); list = null; } return; }
    const was = JSON.stringify(n); if (P.mv && P.mv !== list.mv) { if (/^s\d$/.test(P.key)) n.slash++; if (P.key === 'heavy') n.heavy = 1; } list.mv = P.mv; if (P.guard) n.block = 1; if (P.dodge > 0) n.dodge = 1;
    if (JSON.stringify(n) === was) return; if (n.slash > 2 && n.heavy && n.block && n.dodge) { list.end = 3; K.sound('done'); } else if (n.slash < 4) K.sound('tick'); rows(); };
  return { init: k => { K = k; }, resetPractice() { list?.box?.remove(); list = null; }, show, page, hide, key: press, tick, seen: (k, t) => !!progress()[id(k, t)], skip: k => mark(k), get isOpen() { return !!el; } };
})();
