/* Holding a block: the block bar, and what happens when it breaks. Loaded before game.js, after hits.js.
     BLOCK.hit(h, src, floor) after a blocked blow: true when that blow broke the block.  BLOCK.tick(dt)  BLOCK.reset()  BLOCK.sync(P) draws the bar
   All numbers are here. A break stuns for STUN seconds (hits.js runs the stun); the bar fills up again over that time. */
window.BLOCK = (() => {
  const COST = { mob: [11, 1.5], duel: [16, 1.3], boss: [20, 1.25], big: 12 }; // taken off a bar of 100 for each blocked blow: a base, plus this much for every level the attacker has. big is added for slams and charges
  const FLOOR = [2, 5, 8, 12];                            // the level of the ordinary enemies and duelists on each floor. Guardians have their own (B.lvl); a foe with lvl set uses that
  const STUN = 7, WAIT = 1, FILL = 28;                    // seconds stunned; seconds after lowering the block before the bar refills; how much refills per second
  let v = 100, rest = 0, broke = 0, el = null, shown = -1, jolt = 0;
  const level = (src, floor) => src && (src.lvl || src.boss && src.B && src.B.lvl) || FLOOR[floor] || FLOOR[0];
  const heavy = (h, src) => !!h && !!src && (src.duel ? !!h.big : !!src.boss && (h.k === 'lane' || h.k === 'circle' && src.mv === 'slam'));
  const cost = (h, src, floor) => { const c = COST[src && src.duel ? 'duel' : src && src.boss ? 'boss' : 'mob']; return c[0] + c[1] * level(src, floor) + (heavy(h, src) ? COST.big : 0); };
  const hit = (h, src, floor) => { v = Math.max(0, v - cost(h, src, floor)); rest = WAIT; jolt = 1; if (v > 0) return false; broke = STUN; return true; };
  const tick = (dt, up) => { // up: the block is raised, so nothing refills
    if (broke > 0) { broke = Math.max(0, broke - dt); v = 100 * (1 - broke / STUN); return; }
    if (up) { rest = WAIT; return; } if ((rest -= dt) <= 0) v = Math.min(100, v + FILL * dt); };
  const reset = () => { v = 100; rest = broke = 0; };
  const make = () => { el = document.createElement('div'); el.id = 'blk'; el.setAttribute('role', 'img'); el.innerHTML = '<b><i>BLOCK</i></b><svg viewBox="-1 -1 502 10" aria-hidden="true"><path class="sb-back" d="M0 0H500L492 8H0Z"/><path class="blk-f"/><path class="sb-line" d="M0 0H500L492 8H0Z"/></svg><span></span>'; document.getElementById('hud').appendChild(el); };
  const sync = (up, dt) => { if (!el) make(); jolt = Math.max(0, jolt - (dt || 0) * 5); const q = Math.round(v * 5), s = broke > 0 ? 'bad' : v <= 35 ? 'low' : '', c = (up ? 'up ' : '') + s + (jolt > 0 ? ' hit' : ''); if (el.className !== c) el.className = c;
    if (q !== shown) { shown = q; el.querySelector('.blk-f').setAttribute('d', q < 8 ? '' : `M0 0H${q}L${q - 8} 8H0Z`); }
    const t = broke > 0 ? 'BROKEN ' + Math.ceil(broke) + ' s' : 'BLOCK', n = Math.ceil(v) + ' of 100', a = el.firstChild.firstChild, l = broke > 0 ? 'Block broken' : 'Block ' + n; if (a.textContent !== t) a.textContent = t; if (el.title2 !== l) el.setAttribute('aria-label', el.title2 = l); };
  return { hit, cost, tick, reset, sync, STUN, COST, get v() { return v; }, set v(x) { v = x; }, get broke() { return broke; } };
})();
