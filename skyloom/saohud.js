/* SAO-style health display, developed from the SAOUI package (SAOHUD.js): your own stepped HP gauge at the top left,
   with the party's smaller gauges under it. It is a plain script, so the game still opens straight from disk, and it is
   fed from the game's own state every frame through sync(), updating the bars in place so they can animate. */
window.SAOHUD = class {
  constructor({ root = document.body, showParty = true } = {}) {
    this.root = root; this.showParty = showParty; this.rows = new Map(); this.prev = new Map();
    root.insertAdjacentHTML('beforeend', `
      <section class="sao-hud" id="sao" aria-label="Party and status"><div class="sao-stack">
        <div class="sao-me">
          <div class="sao-plate"><span class="sao-name"></span><div class="sao-gauge"><div><i class="sao-hp-fill"></i></div></div></div>
          <div class="sao-under"><div class="sao-thin"><i class="sao-en-fill"></i></div><div class="sao-tab"><span class="sao-hp-text"></span><span class="sao-level"></span></div></div>
          <div class="sao-extra"><span class="sao-xp-text"></span><span class="sao-purse"></span></div>
        </div>
        <button class="sao-panel-heading" type="button"><span>Party</span><span class="sao-party-count"></span><span class="sao-chevron"></span></button>
        <div class="sao-party-list"></div>
      </div></section>`);
    const q = s => root.querySelector('.sao-hud ' + s);
    this.heading = q('.sao-panel-heading'); this.list = q('.sao-party-list'); this.count = q('.sao-party-count'); this.chevron = q('.sao-chevron');
    this.me = { e: q('.sao-me'), name: q('.sao-name'), hp: q('.sao-hp-fill'), en: q('.sao-en-fill'), num: q('.sao-hp-text'), lvl: q('.sao-level'), xp: q('.sao-xp-text'), purse: q('.sao-purse') };
    this.heading.onclick = () => { this.toggleParty(); this.heading.blur(); }; this.toggleParty(showParty);
  }
  static text(e, v) { v = String(v); if (e.textContent !== v) e.textContent = v; }
  static width(e, v, max) { const w = (max > 0 ? Math.max(0, Math.min(100, v / max * 100)) : 0).toFixed(1) + '%'; if (e.dataset.w !== w) { e.dataset.w = w; e.style.width = w; } }
  toggleParty(force) {
    this.showParty = typeof force === 'boolean' ? force : !this.showParty; this.list.hidden = !this.showParty;
    this.heading.setAttribute('aria-expanded', String(this.showParty)); this.chevron.textContent = this.showParty ? '\u25be' : '\u25b8';
  }
  row(id) {
    let r = this.rows.get(id); if (r) return r; const e = document.createElement('div'); e.className = 'sao-party-member';
    e.innerHTML = '<div class="sao-plate"><span class="sao-name"></span><div class="sao-gauge"><div><i class="sao-hp-fill"></i></div></div></div><div class="sao-tab"><span class="sao-hp-text"></span><span class="sao-level"></span></div>';
    const q = s => e.querySelector(s); r = { e, name: q('.sao-name'), hp: q('.sao-hp-fill'), num: q('.sao-hp-text'), lvl: q('.sao-level') }; this.rows.set(id, r); return r;
  }
  flash(e, kind) { e.classList.remove('sao-damage-flash', 'sao-heal-flash'); void e.offsetWidth; e.classList.add(`sao-${kind}-flash`); }
  gauge(r, m) { // green, then yellow at half health, then red
    const t = window.SAOHUD.text, f = m.hp / m.maxHp; t(r.name, m.name); t(r.lvl, 'LV: ' + m.level); t(r.num, m.down ? 'Down' : `${Math.ceil(m.hp)} / ${m.maxHp}`); window.SAOHUD.width(r.hp, m.hp, m.maxHp);
    r.hp.classList.toggle('is-half', f <= .5 && f > .2); r.hp.classList.toggle('is-low', f <= .2); r.e.classList.toggle('is-down', !!m.down);
    const was = this.prev.get(m.id); this.prev.set(m.id, m.hp); if (was === undefined) return; const d = m.hp - was; // slow healing over time does not flash
    if (d <= -1 || d >= 3) this.flash(r.e, d < 0 ? 'damage' : 'heal');
  }
  /* members: [{ id, name, level, hp, maxHp, down }], player first. The player also has en, xp, need and purse. */
  sync(members) {
    const t = window.SAOHUD.text, me = members[0], mates = members.slice(1);
    this.gauge(this.me, me); window.SAOHUD.width(this.me.en, me.en, 100); t(this.me.xp, `XP ${me.xp} / ${me.need}`); t(this.me.purse, me.purse);
    this.heading.hidden = !mates.length; this.list.hidden = !this.showParty || !mates.length; t(this.count, mates.length);
    for (const [id, r] of this.rows) if (!mates.some(m => m.id === id)) { r.e.remove(); this.rows.delete(id); this.prev.delete(id); }
    mates.forEach((m, i) => { const r = this.row(m.id); if (this.list.children[i] !== r.e) this.list.insertBefore(r.e, this.list.children[i] || null); this.gauge(r, m); });
  }
};
