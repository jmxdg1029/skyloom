/* The heads-up display: your health bar and your companions' (top left) and the EXP bar (bottom middle).
   Laid out like the health bar in Sword Art Online: a notched end piece, the name on a clear plate, and a white framed bar that is
   thick first and thin after a slanted step, with the numbers and level on a small plate under the thin part. All shapes are drawn here.
   A plain script, fed from the game's own state every frame through sync() and exp(). */
window.SAOHUD = (() => {
const GOOD = ['#c9ec62', '#86c62a'], HALF = ['#fbe766', '#e3b61a'], LOW = ['#f4705c', '#cc2a1e'], EN = ['#9fdcff', '#2f95ea'], XP = ['#fbc457', '#e88f0c']; let gid = 0;
const text = (e, v) => { v = String(v); if (e.textContent !== v) e.textContent = v; }, num = v => Math.ceil(v).toLocaleString('en-US');
/* One bar: shape is its outline, x0 to x1 the way it fills. The front edge always leans the same way as the bar's own ends. */
class Bar {
  constructor(svg, shape, x0, x1, y0, y1, colors, cls = '') {
    const id = 'sb' + gid++; Object.assign(this, { x0, x1, y0, y1, v: 1, g: 1, at: 0 });
    svg.insertAdjacentHTML('beforeend', `<clipPath id="${id}c"><path d="${shape}"/></clipPath><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y0}" y2="${y1}"><stop/><stop offset="1"/></linearGradient><path class="sb-back" d="${shape}"/><g clip-path="url(#${id}c)"><path class="sb-lost"/><path class="sb-fill" fill="url(#${id}g)"/></g><path class="sb-line ${cls}" d="${shape}"/>`);
    const all = svg.querySelectorAll('.sb-fill'); this.fill = all[all.length - 1]; this.lost = this.fill.previousElementSibling; this.stops = svg.querySelectorAll(`#${id}g stop`); this.tint(colors);
  }
  tint(c) { if (this.c === c) return; this.c = c; this.stops.forEach((s, k) => s.setAttribute('stop-color', c[k])); }
  path(v) { if (v <= 0) return ''; const x = this.x0 + (this.x1 - this.x0) * v; return `M${this.x0 - 60} ${this.y0}H${x.toFixed(1)}L${(x - (this.y1 - this.y0)).toFixed(1)} ${this.y1}H${this.x0 - 60}Z`; }
  set(v, calm) { const now = performance.now(), dt = Math.min(.1, (now - this.at) / 1000), first = !this.at; this.at = now; v = Math.max(0, Math.min(1, v || 0)); const d = v - this.v;
    this.v = first || calm || Math.abs(d) < .001 ? v : this.v + d * Math.min(1, dt * 11); this.g = first || calm || this.g < this.v ? this.v : Math.max(this.v, this.g - dt * .28); // what you just lost stays pale for a moment
    const a = this.path(this.v), b = this.g - this.v > .004 ? this.path(this.g) : ''; if (this.a !== a) this.fill.setAttribute('d', this.a = a); if (this.b !== b) this.lost.setAttribute('d', this.b = b); }
}
const COIN = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#8a5a08"/><circle cx="12" cy="12" r="10" fill="#f0b81e"/><circle cx="12" cy="12" r="7.600" fill="#ffd94a" stroke="#c98a10" stroke-width="1.300"/><path d="m12 6.600 1.600 3.500 3.800.4-2.800 2.600.8 3.700-3.400-1.900-3.400 1.900.8-3.700-2.800-2.600 3.800-.4Z" fill="#fff3b0" stroke="#b87a0a" stroke-width=".8"/></svg>';
/* Drawn in units of a 480 wide picture: end piece 0 to 17, plate 20 to 476, bar 92 to 462. */
const CAP = 'M0 0H17V36H0V24H5L8 21V13L5 10H0Z', PLATE = 'M20 0H476L460 16H306L286 36H20Z', HP = 'M92 5H462L453.500 13.500H296L284.500 25H92Z', EN_ = 'M92 27.500H285L279 34H92Z', NUMS = 'M308 19.500H456V37.500H308Z';
return class {
  static get COIN() { return COIN; }
  constructor({ root = document.body, showParty = true } = {}) {
    this.rows = new Map(); this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    root.insertAdjacentHTML('beforeend', `<section class="sao-hud" id="sao" aria-label="Party and status"><div class="sao-list"></div><div class="sao-coins">${COIN}<span></span></div></section>
      <div id="warn" role="status" hidden><svg viewBox="0 0 16 14" aria-hidden="true"><path d="M8 0 16 14H0Z"/><path class="m" d="M7.1 4.6h1.8l-.3 4.6H7.400ZM7.1 10.400h1.8v1.8H7.1Z"/></svg><b></b></div>
      <div id="xp" role="img"><b>EXP</b><svg viewBox="-1 -1 502 10" aria-hidden="true"></svg><span></span></div>`);
    this.list = root.querySelector('.sao-list'); this.coins = root.querySelector('.sao-coins span'); this.xp = root.querySelector('#xp'); this.xpN = this.xp.querySelector('span'); this.xpB = new Bar(this.xp.querySelector('svg'), 'M0 0H500L492 8H0Z', 0, 500, 0, 8, XP); this.toggleParty(showParty); this.plate = root.querySelector('#warn'); this.note = null;
  }
  toggleParty(force) { this.showParty = typeof force === 'boolean' ? force : !this.showParty; this.list.parentNode.classList.toggle('solo', !this.showParty); }
  row(m, mine) {
    let r = this.rows.get(m.id); if (r) return r; const e = document.createElement('div'); e.className = 'ps' + (mine ? ' me' : ''); e.setAttribute('role', 'img');
    e.innerHTML = `<svg viewBox="-1 -1 479 ${mine ? 40 : 38}" aria-hidden="true"><path class="sb-plate" d="${CAP}"/><path class="sb-plate" d="${PLATE}"/>${mine ? `<path class="sb-plate num" d="${NUMS}"/><path class="sb-cut" d="M403 22.500V34.500"/>` : ''}<text class="ps-n" x="28" y="${mine ? 20 : 24}"></text>${mine ? '<text class="ps-s" x="28" y="33.500">STAMINA</text><text class="ps-h" x="396" y="33.500" text-anchor="end"></text><text class="ps-l" x="430" y="33.500" text-anchor="middle"></text>' : ''}</svg>`;
    const s = e.firstChild, q = k => s.querySelector(k); r = { e, n: q('.ps-n'), h: q('.ps-h'), l: q('.ps-l'), hp: new Bar(s, HP, 92, 462, 5, 25, GOOD), en: mine ? new Bar(s, EN_, 92, 285, 27.5, 34, EN, 'en') : null }; this.rows.set(m.id, r); return r;
  }
  /* members: [{ id, name, level, hp, maxHp, down }], player first. The player also has en and coins. */
  sync(members) {
    text(this.coins, members[0].coins.toLocaleString('en-US')); for (const [id, r] of this.rows) if (!members.some(m => m.id === id)) { r.e.remove(); this.rows.delete(id); }
    members.forEach((m, i) => { const r = this.row(m, !i), f = m.hp / m.maxHp; if (this.list.children[i] !== r.e) this.list.insertBefore(r.e, this.list.children[i] || null);
      text(r.n, m.name); r.hp.tint(f > .5 ? GOOD : f > .2 ? HALF : LOW); r.hp.set(f, this.calm); r.e.classList.toggle('down', !!m.down); const label = `${m.name}, level ${m.level}, health ${num(m.hp)} of ${num(m.maxHp)}`; if (r.t !== label) r.e.setAttribute('aria-label', r.t = label);
      if (!i) { if (m.winded && !this.spent) this.note = null; this.spent = !!m.winded; this.plateShow(); text(r.h, `${num(m.hp)} / ${num(m.maxHp)}`); text(r.l, 'LV ' + m.level); r.en.set(m.en / m.maxEn, this.calm); r.e.classList.toggle('tired', !!m.tired); const sl = `Stamina ${num(m.en)} of ${num(m.maxEn)}`; if (r.sl !== sl) r.e.setAttribute('aria-description', r.sl = sl); } });
  }
  /* The small warning low in the middle. warn() shows any short text for a few seconds. The newest message wins: running out of stamina replaces it. */
  warn(t, seconds = 2) { this.note = { t, until: performance.now() + seconds * 1000 }; this.plateShow(); }
  plateShow() { const n = this.note && performance.now() < this.note.until ? this.note.t : '', t = n || (this.spent ? 'Out of stamina' : ''), e = this.plate; if (t) text(e.lastChild, t); if (e.hidden === !!t) e.hidden = !t; e.classList.toggle('stam', !n); }
  exp(v, need) { const s = `${v.toLocaleString('en-US')} / ${need.toLocaleString('en-US')}`; if (this.xpN.textContent !== s) { this.xpN.textContent = s; this.xp.setAttribute('aria-label', 'Experience ' + s); } this.xpB.set(v / need, this.calm); }
};
})();
