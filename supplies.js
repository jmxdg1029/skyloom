'use strict';
/* Potions and food: what there is, what it does, what it costs and from which level a shop sells it. Loaded before city.js.
   A potion heals at once. All potions share one cooldown. A food heals little by little, also while you fight, one food at a time.
   Both heal a fixed amount of health, so as your health grows with your level an old potion does less for you and it is time for a stronger one.
   What you carry is in the save as S.sup = { tonic: 3 }. Every number is in LIST, CAP and COOL. */
window.SUPPLIES = (() => {
const LIST = [ // heal: health in all. secs: how long a food takes to give it. shop: who in the city sells it (Tam sells every potion and the food marked tam)
  { id: 'tonic', kind: 'potion', name: 'Tonic', heal: 45, cost: 15, lvl: 1, shop: 'potion' },
  { id: 'tonic2', kind: 'potion', name: 'Strong Tonic', heal: 95, cost: 40, lvl: 5, shop: 'potion' },
  { id: 'tonic3', kind: 'potion', name: 'Greater Tonic', heal: 150, cost: 85, lvl: 9, shop: 'potion' },
  { id: 'tonic4', kind: 'potion', name: 'Grand Tonic', heal: 190, cost: 160, lvl: 13, shop: 'potion' },
  { id: 'loaf', kind: 'food', name: 'Honey Loaf', heal: 40, secs: 25, cost: 10, lvl: 1, shop: 'bread', tam: 1 },
  { id: 'stew', kind: 'food', name: 'Hot Stew', heal: 80, secs: 25, cost: 25, lvl: 4, shop: 'food' },
  { id: 'pie', kind: 'food', name: 'Meat Pie', heal: 125, secs: 25, cost: 50, lvl: 7, shop: 'bread' },
  { id: 'roast', kind: 'food', name: 'Hunter\'s Roast', heal: 160, secs: 25, cost: 90, lvl: 11, shop: 'food' },
];
const CAP = { potion: 5, food: 5 }, COOL = 10; // how many of each one you can carry, and the seconds between two potions
const BY = Object.fromEntries(LIST.map(q => [q.id, q])), is = id => typeof id === 'string' && !!BY[id], get = id => BY[id], count = (S, id) => S.sup[id] || 0, cap = id => CAP[BY[id].kind];
const effect = q => q.kind === 'potion' ? `Restores ${q.heal} health at once` : `Restores ${q.heal} health over ${q.secs} seconds`;
const clean = s => { // the supplies of a save. One from before this had only tonics
  const o = {}, from = s.sup && typeof s.sup === 'object' ? s.sup : { tonic: s.tonic }; LIST.forEach(q => { const n = Math.floor(+from[q.id]); if (n > 0) o[q.id] = Math.min(99, n); }); return o; };
const add = (S, id, n = 1) => { const k = Math.max(0, Math.min(n, cap(id) - count(S, id))); if (k) S.sup[id] = count(S, id) + k; return k; }; // how many still fitted
const prize = (S, floor) => LIST.filter(q => q.kind === 'potion').filter((q, i) => i <= floor && (q.lvl <= S.lvl || !i)).pop().id; // the potion you find on a floor: never one you couldn't buy yet
const ware = (S, id, act) => { const q = BY[id], n = count(S, id), room = cap(id) - n, low = S.lvl < q.lvl; // one line in a shop. act: the action that buys it
  return { id: act, tab: 'use', name: q.name, pic: id, type: q.kind === 'potion' ? 'Potion' : 'Food', info: effect(q) + (q.kind === 'food' ? ', also while you fight.' : '.'), cost: q.cost, lvl: q.lvl, lock: low, max: Math.max(1, Math.min(room, Math.floor(S.coin / q.cost))), ok: !low && room > 0 && S.coin >= q.cost, why: low ? 'Needs level ' + q.lvl : room < 1 ? `You carry ${n}, which is all you can hold` : 'Not enough coins', note: `You carry ${n} of ${cap(id)}` }; };
const buy = (S, id, n = 1) => { const q = BY[id]; if (!q || S.lvl < q.lvl) return 0; n = Math.min(Math.max(1, Math.floor(n) || 1), cap(id) - count(S, id), Math.floor(S.coin / q.cost)); if (n < 1) return 0; S.coin -= q.cost * n; return add(S, id, n); };

/* ---------- Using them. K (from game.js): S, hp, max, heal(n), at(kind, q) for sound and light, say(text) ---------- */
let K = null, cd = 0, meal = null; // meal: { q, left, tick }
const why = id => { const q = BY[id]; if (!q || !count(K.S, id)) return `You have no ${q ? q.name : 'more'} left.`; if (q.kind === 'potion') return cd > 0 ? 'soon' : K.hp >= K.max ? 'Your health is full.' : ''; return meal ? `You are still eating your ${meal.q.name}.` : ''; };
const use = id => { const no = why(id); if (no) { K.no(no === 'soon' ? '' : no); return false; } const q = BY[id]; K.S.sup[id]--; if (!K.S.sup[id]) delete K.S.sup[id]; if (q.kind === 'potion') { cd = COOL; K.heal(q.heal); } else meal = { q, left: q.secs, tick: 0, owed: 0 }; K.at(q.kind, q); return true; };
const tick = dt => { if (cd > 0) cd = Math.max(0, cd - dt); if (!meal) return; const m = meal, t = Math.min(dt, m.left); m.left -= t; m.tick += t; m.owed += m.q.heal / m.q.secs * t; if (m.tick >= 1 || m.left <= 0) { m.tick = 0; const n = m.left <= 0 ? Math.round(m.owed) : Math.floor(m.owed); m.owed -= n; if (n > 0) K.heal(n, true); } if (m.left <= 0) meal = null; };
const wait = id => { const q = BY[id]; return q.kind === 'potion' ? cd / COOL : meal ? meal.left / meal.q.secs : 0; }; // 0 ready, 1 just used
const reset = () => { cd = 0; meal = null; };
return { LIST, CAP, COOL, is, get, count, cap, effect, clean, add, prize, ware, buy, init: k => { K = k; }, use, why, tick, wait, reset, get meal() { return meal; } };
})();
