'use strict';
/* Selling. Every shopkeeper, and Tam, buys gear, potions and food you carry. Loaded after drops.js; shop.js shows the list and game.js passes it on.
   What they pay is in PAY: a share of the shop price, and a larger share of a guardian drop's worth (WORTH in drops.js), because no shop sells those.
   Not for sale: what you are wearing, the clothes and sword you arrived with, and quest items. */
window.TRADE = (() => {
const PAY = { gear: .25, drop: .5, supply: .25 };
const row = id => { const k = id[0], i = +id.slice(1); return k === 'w' ? CITY.WEAPONS[i] : CITY.ARMOR[i]; };
const price = id => SUPPLIES.is(id) ? Math.max(1, Math.round(SUPPLIES.get(id).cost * PAY.supply)) : (q => q && q.cost ? Math.max(1, Math.round(q.cost * (q.drop ? PAY.drop : PAY.gear))) : 0)(row(id));
const has = (S, id) => { if (SUPPLIES.is(id)) return SUPPLIES.count(S, id); const g = CITY.gearOf(S), k = id[0]; return g[k] && g[k].includes(+id.slice(1)) ? 1 : 0; };
const worn = (S, id) => { if (SUPPLIES.is(id)) return false; const g = CITY.gearOf(S); return g[id[0] + 'i'] === +id.slice(1); };
const info = a => [a.atk && `+${a.atk} attack`, a.def && `Takes ${Math.round(a.def * 100)}% off every hit`, a.hp && `+${a.hp} health`, a.en && `stamina returns ${Math.round(a.en * 100)}% faster`].filter(Boolean).join(', ') + '.';
const goods = S => { // lines for the shop screen: gear you can part with, then supplies, then what you are wearing
  const g = CITY.gearOf(S), l = [], piece = (k, L, type) => g[k].slice().sort((a, b) => a - b).forEach(i => { const o = L[i], id = k + i; if (!o || !o.cost) return; const on = worn(S, id);
    l.push({ id, tab: 'gear', name: o.name, pic: id, type, info: info(o), cost: price(id), max: 1, ok: !on, sure: 1, why: on ? 'You are wearing this. Equip something else first' : '', note: o.drop ? 'No shop sells this. Once sold, it is gone' : `A new one costs ${o.cost.toLocaleString('en-US')}`, last: on }); });
  piece('w', CITY.WEAPONS, 'Weapon'); piece('a', CITY.ARMOR, 'Armor');
  SUPPLIES.LIST.forEach(q => { const n = SUPPLIES.count(S, q.id); if (n) l.push({ id: q.id, tab: 'use', name: q.name, n, pic: q.id, type: q.kind === 'potion' ? 'Potion' : 'Food', info: SUPPLIES.effect(q) + '.', cost: price(q.id), max: n, ok: true, note: `You carry ${n}` }); });
  return l.sort((a, b) => !!a.last - !!b.last); };
const sell = (S, id, n = 1) => { // takes it away and pays. Returns the coins, 0 if it can't be sold
  const have = has(S, id), each = have ? price(id) : 0; if (!each || worn(S, id)) return 0; n = Math.max(1, Math.min(Math.floor(n) || 1, have));
  if (SUPPLIES.is(id)) { S.sup[id] -= n; if (S.sup[id] <= 0) delete S.sup[id]; } else { const g = CITY.gearOf(S), k = id[0]; g[k] = g[k].filter(i => i !== +id.slice(1)); }
  S.coin += each * n; return each * n; };
return { PAY, price, goods, sell };
})();
