'use strict';
/* The shop screen, laid out after Jm's shop picture. city.js and game.js hand it a list of goods; what a purchase does stays with them.
   show({ name, coins, items: [{ id, tab, name, pic, type, info, cost, word, max, ok, why, note }], act(id, quantity) }) */
window.SKYSHOP = (() => {
const $ = id => document.getElementById(id), TABS = [['all', 'All'], ['use', 'Consumables'], ['gear', 'Equipment'], ['mat', 'Materials'], ['misc', 'Misc.']], ART = window.GEAR_ART || {}, coin = () => window.SAOHUD.COIN, num = v => v.toLocaleString('en-US');
const LOCK = '<svg class="shK" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.500 11V8a4.500 4.500 0 0 1 9 0v3"/><rect x="4.500" y="11" width="15" height="10" rx="1.500"/></svg>';
const pic = p => ART[p] ? `<img alt="" src="${ART[p]}">` : p ? `<img class="face" alt="" src="${p}">` : '';
const tone = i => window.DROPS && i.tab === 'gear' && /^[wa]\d+$/.test(i.pic || '') ? ` style="color:${DROPS.RARITY[DROPS.rarity(i.pic)].tint}"` : ''; // the color of its rarity
let D = null, open = false, tab = 'all', pick = '', qty = 1, K = null;
const list = () => D.items.filter(i => tab === 'all' || i.tab === tab), item = () => D.items.find(i => i.id === pick), price = i => i.cost ? num(i.cost) : i.free || 'Free';
const draw = () => { const l = list(); if (!l.some(i => i.id === pick)) { pick = l.length ? l[0].id : ''; qty = 1; } const it = item(), top = $('shL').scrollTop; if (it) qty = Math.max(1, Math.min(qty, it.lock ? 1 : it.max || 1));
  $('shS').textContent = `${D.name}. ${D.sub || 'Purchase items and equipment.'}`; $('shC').textContent = num(D.coins);
  $('shT').innerHTML = TABS.map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}" ${k === 'all' || D.items.some(i => i.tab === k) ? '' : 'disabled'}>${t}</button>`).join('');
  $('shL').innerHTML = l.map(i => `<button class="shI${i.ok ? '' : ' no'}${i.lock ? ' lock' : ''}" data-it="${i.id}" aria-pressed="${i.id === pick}"><span class="shP">${pic(i.pic)}</span><span class="shN"${tone(i)}>${i.name}</span>${i.lock ? `<i></i><span class="shV">${LOCK}Level ${i.lvl}</span>` : `${i.cost ? coin() : '<i></i>'}<span class="shV">${price(i)}</span>`}</button>`).join(''); $('shL').scrollTop = top;
  $('shD').innerHTML = it ? `<h3${tone(it)}>${it.name}</h3><div class="shA"><div class="shBig">${pic(it.pic)}</div><div><p>${tone(it) ? DROPS.tag(it.pic, 1) + ' ' + it.type.toLowerCase() : it.type}</p><p>${it.info}</p></div></div>
    <dl><div><dt>Price</dt><dd>${it.cost ? coin() : ''}<span>${it.cost ? num(it.cost * qty) : price(it)}</span></dd></div><div><dt>Quantity</dt><dd><button data-q="-1" aria-label="One less" ${qty > 1 ? '' : 'disabled'}></button><output>${qty}</output><button data-q="1" aria-label="One more" ${qty < (it.lock ? 1 : it.max || 1) ? '' : 'disabled'}></button></dd></div></dl><p class="shW${it.ok ? '' : ' no'}">${it.ok ? it.note || '' : (it.lock ? LOCK : '') + it.why}</p>` : '';
  $('shB').disabled = !it || !it.ok; $('shBt').textContent = it ? it.lock ? 'Locked' : it.word || 'Buy' : 'Buy'; bar(); };
const bar = () => { const l = $('shL'), b = $('shR'), k = l.clientHeight / l.scrollHeight; b.firstChild.style.height = Math.min(1, k) * 100 + '%'; b.firstChild.style.top = l.scrollTop / l.scrollHeight * 100 + '%'; };
const seen = f => { const b = $('shL').querySelector('[aria-pressed=true]'); if (b) { b.scrollIntoView({ block: 'nearest' }); if (f) b.focus({ preventScroll: true }); } bar(); };
const sel = id => { if (id !== pick) { pick = id; qty = 1; } draw(); seen(1); }, move = d => { const l = list(), i = l.findIndex(q => q.id === pick); if (l.length) sel(l[(i + d + l.length) % l.length].id); };
const setTab = k => { tab = k; draw(); seen(); }, more = d => { qty += d; draw(); seen(1); };
const buy = () => { const it = item(); if (!it || !it.ok) return K && K.no(); const n = qty; qty = 1; D.act(it.id, n); };
const show = d => { const fresh = !open || !D || D.name !== d.name; D = d; open = true; if (fresh) { tab = 'all'; pick = ''; qty = 1; $('shL').scrollTop = 0; const w = d.items.find(i => i.ok && i.cost) || d.items.find(i => i.ok); if (w) pick = w.id; } $('shop').hidden = false; document.body.classList.add('shopOn'); draw(); seen(1); };
const hide = () => { if (!open) return; open = false; $('shop').hidden = true; document.body.classList.remove('shopOn'); };
const key = e => { const c = e.code; if (e.repeat && !/^Arrow/.test(c)) return; const t = TABS.map(q => q[0]).filter(k => k === 'all' || D.items.some(i => i.tab === k));
  if (c === 'Escape' || c === 'KeyP') { e.preventDefault(); return K.close(c !== 'Escape'); } if (c === 'KeyE') { e.preventDefault(); return buy(); }
  const f = { ArrowDown: () => move(1), KeyS: () => move(1), ArrowUp: () => move(-1), KeyW: () => move(-1), ArrowLeft: () => more(-1), ArrowRight: () => more(1), KeyA: () => setTab(t[(t.indexOf(tab) + t.length - 1) % t.length]), KeyD: () => setTab(t[(t.indexOf(tab) + 1) % t.length]) }[c]; if (f) { e.preventDefault(); f(); } };
const init = k => { K = k; $('shB').onclick = buy; $('shX').onclick = () => K.close(true); $('shL').onscroll = bar; addEventListener('resize', () => open && bar());
  $('shT').onclick = e => { const b = e.target.closest('[data-tab]'); if (b && !b.disabled) setTab(b.dataset.tab); }; $('shL').onclick = e => { const b = e.target.closest('[data-it]'); if (b) sel(b.dataset.it); }; $('shL').ondblclick = e => { if (e.target.closest('[data-it]')) buy(); }; $('shD').onclick = e => { const b = e.target.closest('[data-q]'); if (b && !b.disabled) more(+b.dataset.q); }; };
return { init, show, hide, key, get isOpen() { return open; } };
})();
