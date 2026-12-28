/* Party panel (top left) and character cards (bottom left), developed from the SAOUI package (SAOHUD.js).
   It is a plain script, so the game still opens straight from disk, and it is fed from the game's own state every
   frame through sync(), updating the bars in place so they can animate. */
window.SAOHUD = class {
  constructor({ root = document.body, showParty = true } = {}) {
    this.showParty = showParty; this.rows = new Map(); this.prev = new Map();
    root.insertAdjacentHTML('beforeend', `
      <section class="sao-hud" id="sao" aria-label="Party and status">
        <aside class="sao-party-panel" aria-label="Party status">
          <button class="sao-panel-heading" type="button"><span>Party</span><span class="sao-party-count"></span></button>
          <div class="sao-party-box"><div class="sao-party-list"></div><div class="sao-chevron" aria-hidden="true"></div></div>
        </aside>
        <aside class="sao-roster" aria-label="Character status"><div class="sao-purse"></div></aside>
      </section>`);
    const q = s => root.querySelector('.sao-hud ' + s);
    this.panel = q('.sao-party-panel'); this.heading = q('.sao-panel-heading'); this.list = q('.sao-party-list'); this.count = q('.sao-party-count'); this.roster = q('.sao-roster'); this.purse = q('.sao-purse');
    this.panel.onclick = () => { this.toggleParty(); this.heading.blur(); }; this.toggleParty(showParty);
  }
  static text(e, v) { v = String(v); if (e.textContent !== v) e.textContent = v; }
  static width(e, v, max) { const w = (max > 0 ? Math.max(0, Math.min(100, v / max * 100)) : 0).toFixed(1) + '%'; if (e.dataset.w !== w) { e.dataset.w = w; e.style.width = w; } }
  static num(v) { return Math.ceil(v).toLocaleString('en-US'); }
  toggleParty(force) {
    this.showParty = typeof force === 'boolean' ? force : !this.showParty; this.list.hidden = !this.showParty;
    this.heading.setAttribute('aria-expanded', String(this.showParty)); this.panel.classList.toggle('is-open', this.showParty);
  }
  row(m, mine) {
    let r = this.rows.get(m.id); if (r) return r; const make = (cls, html) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; return e; };
    const face = `<img class="sao-face" alt="" src="${m.face || 'data:,'}">`, top = '<div class="sao-line"><span class="sao-name"></span><span class="sao-level"></span></div>', bar = k => `<div class="sao-track"><i class="sao-${k}-fill"></i></div>`;
    const a = make('sao-party-member', `${face}<div>${top}${bar('hp')}<div class="sao-hp-text"></div></div>`);
    const b = make('sao-character-card' + (mine ? ' is-player' : ''), `${face}<div>${top}<div class="sao-stat">${bar('hp')}<span class="sao-hp-num"></span></div><div class="sao-stat">${mine ? `<small>EN</small>${bar('en')}<span class="sao-en-num"></span>` : '<small class="sao-role"></small>'}</div></div>`);
    r = { a, b, both: s => [a.querySelector(s), b.querySelector(s)], en: b.querySelector('.sao-en-fill'), enN: b.querySelector('.sao-en-num'), role: b.querySelector('.sao-role') };
    r.names = r.both('.sao-name'); r.lvls = r.both('.sao-level'); r.hps = r.both('.sao-hp-fill'); r.t = a.querySelector('.sao-hp-text'); r.n = b.querySelector('.sao-hp-num'); this.rows.set(m.id, r); return r;
  }
  flash(e, kind) { e.classList.remove('sao-damage-flash', 'sao-heal-flash'); void e.offsetWidth; e.classList.add(`sao-${kind}-flash`); }
  /* members: [{ id, name, level, hp, maxHp, down, face, role }], player first. The player also has en and purse. */
  sync(members) {
    const { text: t, width: w, num } = window.SAOHUD; t(this.purse, members[0].purse); t(this.count, members.length);
    for (const [id, r] of this.rows) if (!members.some(m => m.id === id)) { r.a.remove(); r.b.remove(); this.rows.delete(id); this.prev.delete(id); }
    members.forEach((m, i) => {
      const r = this.row(m, !i), f = m.hp / m.maxHp, hp = `${num(m.hp)} / ${num(m.maxHp)}`;
      if (this.list.children[i] !== r.a) this.list.insertBefore(r.a, this.list.children[i] || null); if (this.roster.children[i + 1] !== r.b) this.roster.insertBefore(r.b, this.roster.children[i + 1] || null);
      r.names.forEach(e => t(e, m.name)); r.lvls.forEach(e => t(e, 'Lv. ' + m.level)); t(r.t, m.down ? 'Down' : 'HP ' + hp); t(r.n, m.down ? 'Down' : hp);
      r.hps.forEach(e => { w(e, m.hp, m.maxHp); e.classList.toggle('is-half', f <= .5 && f > .2); e.classList.toggle('is-low', f <= .2); }); [r.a, r.b].forEach(e => e.classList.toggle('is-down', !!m.down));
      if (i) t(r.role, m.role); else { w(r.en, m.en, 100); t(r.enN, `${Math.floor(m.en)} / 100`); }
      const was = this.prev.get(m.id); this.prev.set(m.id, m.hp); if (was === undefined) return; const d = m.hp - was; // slow healing over time does not flash
      if (d <= -1 || d >= 3) [r.a, r.b].forEach(e => this.flash(e, d < 0 ? 'damage' : 'heal'));
    });
  }
};
