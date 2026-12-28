/* SAO-style party panel and character card, adapted from the SAOUI package (SAOHUD.js).
   Changes from the original: a plain script instead of a module, so the game still opens straight from disk;
   it is fed from the game's own state every frame through sync(); and it updates the bars in place instead of
   rebuilding them, so they can animate. */
window.SAOHUD = class {
  constructor({ root = document.body, showParty = true } = {}) {
    this.root = root; this.showParty = showParty; this.rows = new Map(); this.prev = new Map();
    root.insertAdjacentHTML('beforeend', `
      <section class="sao-hud" id="sao" aria-label="Party and status">
        <aside class="sao-party-panel" aria-label="Party status">
          <button class="sao-panel-heading" type="button"><span class="sao-heading-mark"></span><span>PARTY</span><span class="sao-party-count"></span><span class="sao-chevron"></span></button>
          <div class="sao-party-list"></div>
        </aside>
        <aside class="sao-roster" aria-label="Your status"></aside>
      </section>`);
    this.el = root.querySelector('.sao-hud'); this.heading = this.el.querySelector('.sao-panel-heading');
    this.list = this.el.querySelector('.sao-party-list'); this.roster = this.el.querySelector('.sao-roster');
    this.heading.onclick = () => { this.toggleParty(); this.heading.blur(); }; this.toggleParty(showParty);
  }
  static text(e, v) { v = String(v); if (e.textContent !== v) e.textContent = v; }
  static width(e, v, max) { const w = (max > 0 ? Math.max(0, Math.min(100, v / max * 100)) : 0).toFixed(1) + '%'; if (e.dataset.w !== w) { e.dataset.w = w; e.style.width = w; } }
  toggleParty(force) {
    this.showParty = typeof force === 'boolean' ? force : !this.showParty; this.list.hidden = !this.showParty;
    this.heading.setAttribute('aria-expanded', String(this.showParty)); this.el.querySelector('.sao-chevron').textContent = this.showParty ? '\u25be' : '\u25b8';
  }
  row(id) {
    let r = this.rows.get(id); if (r) return r; const e = document.createElement('div'); e.className = 'sao-party-member';
    e.innerHTML = '<div class="sao-party-line"><span class="sao-member-name"></span><span class="sao-member-level"></span></div><div class="sao-mini-track"><i class="sao-hp-fill"></i></div><div class="sao-party-numbers"></div>';
    const q = s => e.querySelector(s); r = { e, name: q('.sao-member-name'), lvl: q('.sao-member-level'), hp: q('.sao-hp-fill'), num: q('.sao-party-numbers') }; this.rows.set(id, r); return r;
  }
  buildCard(c) {
    const stat = s => `<div class="sao-stat-row"><span class="sao-stat-label">${s.label}</span><div class="sao-stat-track"><i class="sao-${s.kind}-fill"></i></div><span class="sao-stat-value"><b></b><small></small></span></div>`;
    this.roster.innerHTML = `<div class="sao-character-card"><div class="sao-avatar" aria-hidden="true"></div><div class="sao-character-info"><div class="sao-character-top"><span class="sao-character-name"></span><span class="sao-character-level"></span></div>${c.stats.map(stat).join('')}<div class="sao-purse"></div></div></div>`;
    const q = s => this.roster.querySelector(s); this.card = { e: q('.sao-character-card'), avatar: q('.sao-avatar'), name: q('.sao-character-name'), lvl: q('.sao-character-level'), purse: q('.sao-purse'),
      stats: [...this.roster.querySelectorAll('.sao-stat-row')].map(r => ({ fill: r.querySelector('i'), v: r.querySelector('b'), m: r.querySelector('small') })) };
  }
  flash(e, kind) { e.classList.remove('sao-damage-flash', 'sao-heal-flash'); void e.offsetWidth; e.classList.add(`sao-${kind}-flash`); }
  /* members: [{ id, name, level, role, hp, maxHp, down }], player first. The player also has stats: [{ label, kind, v, max }] and purse. */
  sync(members) {
    const t = window.SAOHUD.text, w = window.SAOHUD.width, me = members[0]; if (!this.card) this.buildCard(me);
    t(this.el.querySelector('.sao-party-count'), members.length);
    for (const [id, r] of this.rows) if (!members.some(m => m.id === id)) { r.e.remove(); this.rows.delete(id); this.prev.delete(id); }
    members.forEach((m, i) => {
      const r = this.row(m.id); if (this.list.children[i] !== r.e) this.list.insertBefore(r.e, this.list.children[i] || null);
      t(r.name, m.name); t(r.lvl, 'Lv. ' + m.level); w(r.hp, m.hp, m.maxHp); t(r.num, m.down ? 'Down' : `${Math.ceil(m.hp)} / ${m.maxHp} HP`);
      r.e.classList.toggle('is-down', !!m.down); r.hp.classList.toggle('is-low', m.hp / m.maxHp < .3);
      const was = this.prev.get(m.id); this.prev.set(m.id, m.hp); if (was === undefined) return; const d = m.hp - was; // slow healing over time does not flash
      if (d <= -1 || d >= 3) { const k = d < 0 ? 'damage' : 'heal'; this.flash(r.e, k); if (m === me) this.flash(this.card.e, k); }
    });
    const c = this.card; t(c.avatar, me.role.slice(0, 2).toUpperCase()); t(c.name, me.name); t(c.lvl, 'LV ' + me.level); t(c.purse, me.purse);
    me.stats.forEach((s, i) => { const q = c.stats[i]; w(q.fill, s.v, s.max); t(q.v, s.kind === 'hp' ? Math.ceil(s.v) : Math.floor(s.v)); t(q.m, '/' + s.max); }); c.stats[0].fill.classList.toggle('is-low', me.hp / me.maxHp < .3);
  }
};
