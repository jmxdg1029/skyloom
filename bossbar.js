/* The guardian's health bars, from Jm's picture: a horned crest and one slanted bar. Each health bar has its own color, the next one shows
   behind the one you are emptying, grey behind it means the last one, and the count sits at the right end. Then
   five status signs and the list of phases. Fed every frame through sync(); shapes are only redrawn when the width changes. */
window.BOSSBAR = class {
  static COLORS = [['#ff5a4d', '#f0221c', '#b81018'], ['#ffd45e', '#ffa814', '#cf7600'], ['#8df07a', '#35c743', '#168a2c'], ['#74ccff', '#1f8cf5', '#1059bd'], ['#d6a0ff', '#9a4bf2', '#6420b8'], ['#ffb0e4', '#f04fb8', '#b01c80']]; // counted from the last bar: red, amber, green, blue, violet, pink
  static GREY = ['#8d949d', '#69717c', '#4d545e'];
  constructor(root) {
    this.root = root; this.w = 0; this.key = ''; this.lag = 1;
    const box = document.createElement('div'); box.id = 'boss'; box.hidden = true;
    const icon = (k, name, p) => `<span class="${k}" title="${name}"><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg></span>`;
    box.innerHTML = `<svg id="bossW" aria-hidden="true"></svg><div id="bossT"><span id="bossL"></span><span id="bossN"></span><i></i><span id="bossG"></span></div><div id="bossI">` +
      icon('danger', 'Attack coming', '<path d="M9.6 2h4.8l-1 13h-2.800zM9.900 17.500h4.200V22H9.900z"/>') +
      icon('frenzy', 'Frenzy: strings of attacks', '<path d="M12 2c6 0 10 4 10 9 0 4-3 7-6.500 7-3 0-5.200-2-5.200-4.600 0-2 1.500-3.400 3.300-3.400 1.200 0 2 .7 2.200 1.700.8-2.800-1.300-4.700-4-4.700C8.500 7 6 9.500 6 13c0 1.600.4 3 1.200 4.200C3.900 15.600 2 13 2 10.200 2 5.500 6.500 2 12 2zM8.500 18.600c1.500 1.300 3.600 2 6 1.700C13 21.500 11 22 9 21.600 6.500 21.100 4.600 19.800 3.500 18c1.600.8 3.300 1 5 .6z"/>') +
      icon('guard', 'Guard up: takes half damage', '<path fill-rule="evenodd" d="M12 1.500 21 4.500V11c0 5.500-3.700 9.500-9 11.500C6.700 20.500 3 16.500 3 11V4.500zM12 4 5.200 6.200V11c0 4.300 2.700 7.300 6.800 9z"/>') +
      icon('power', 'Hits harder', '<path d="M2.500 2.500 7 3.400l6.300 7.500-2.400 2.300L3.400 7zM21.500 2.500 17 3.400 5.700 16.300l-1.600-1.500-1.300 1.300 2 2L2.300 20.600l1.200 1.200L6 19.300l2 2L9.300 20l-1.500-1.600L20.600 7zM14.600 12.200l3.700 4.100 1.600-1.500 1.300 1.300-2 2 2.500 2.500-1.200 1.200-2.500-2.500-2 2-1.300-1.300 1.500-1.600-4-3.800z"/>') +
      icon('weak', 'Open: strike now', '<path d="M9.800 2h4.400v9.500l4.600-3v5L12 22l-6.800-8.500v-5l4.600 3z"/>') + '</div>';
    const list = document.createElement('div'); list.id = 'bossP'; list.hidden = true; root.append(box, list);
    Object.assign(this, { box, list, svg: box.querySelector('#bossW'), signs: [...box.querySelectorAll('#bossI span')], icons: box.querySelector('#bossI') });
    new ResizeObserver(() => { this.w = 0; }).observe(box);
  }
  /* one crest for each guardian, all cut from the same shards. Drawn around x = 0, y from 0 to 158 like the picture */
  static crest(kind) {
    const two = p => `<path d="${p}"/><path d="${p}" transform="scale(-1 1)"/>`;
    const face = two('M4 158 4 112 16 92 40 78 52 66 34 96 18 112 12 134ZM10 108 36 86 34 98 14 118ZM14 78 32 62 40 74 22 88Z') + '<path d="M0 50 7 66 0 82-7 66Z"/>';
    const horns = { ox: 'M14 0C22 20 44 26 38 46L62 64 36 66 24 74 28 54C34 38 16 26 14 0Z', warlord: 'M20 14 46 6 58 26 50 50 62 62 34 68 22 76 26 56 42 42 44 24 34 20 26 32Z', horns: 'M12 0 20 24 34 12 32 32 56 20 44 42 62 62 36 66 22 74 26 54 12 34Z', crown: 'M6 0 14 34 24 10 28 40 46 20 42 48 62 62 36 68 20 76 22 54 6 42Z' };
    return face + two(horns[kind] || horns.ox);
  }
  draw(b) { // everything below is in the picture's own units, scaled by s, with the right end pinned to the width we have
    const W = this.box.clientWidth, s = W < 420 ? .33 : W < 560 ? .41 : W < 690 ? .46 : .5, U = W / s, n = b.bars || 1, plain = !b.boss, many = n > 1; this.s = s;
    const pt = a => a.map(([x, y]) => (x * s).toFixed(1) + ' ' + (y * s).toFixed(1)).join('L'), L = plain ? 0 : 170, R = U, top = 61;
    const shape = (x0, x1, y0, y1, k = .6) => 'M' + pt([[x0 + (y1 - y0) * k, y0], [x1 + (y1 - y0) * k, y0], [x1, y1], [x0, y1]]) + 'Z';
    this.m = { a: L + 28, z: R - (many ? 156 : 108), y0: top + 11, y1: top + 41, shape, L, R };
    const m = this.m; const grad = (id, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".2" stop-color="${c[1]}"/><stop offset=".8" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`, B = window.BOSSBAR;
    let h = `<defs>${B.COLORS.map((c, i) => grad('bossC' + i, c)).join('')}${grad('bossC-', B.GREY)}</defs>`;
    if (!plain) h += `<path d="M${pt([[3, 2], [3, 104], [46, 150], [155, 150], [165, 134], [330, 134]])}" stroke-opacity=".9"/><g class="e" transform="translate(${105 * s} 0) scale(${s})">${window.BOSSBAR.crest(b.B.top)}</g>`;
    h += `<path class="g" d="M${pt([[L + 34, top], [R, top], [R - 42, top + 48], [R - 60, top + 58], [L, top + 58]])}Z"/><path class="p" d="${shape(R - (many ? 134 : 84), R - 40, top + 6, top + 46)}"/><path class="d" d="${shape(m.a, m.z, m.y0, m.y1)}"/><path class="next" d="${shape(m.a, m.z, m.y0, m.y1)}"/><path class="lag"/><path class="hp"/><path class="st"/><path id="bossF"/>`;
    h += `<path d="M${pt([[L + 34, top], [R, top], [R - 42, top + 48], [R - 48, top + 45], [R - 60, top + 58], [L, top + 58]])}Z"/>`;
    if (many) h += `<text id="bossX" x="${(R - 85) * s}" y="${(top + 26) * s}" font-size="${Math.max(13, 40 * s)}" text-anchor="middle" dominant-baseline="central"></text>`;
    this.svg.innerHTML = h; this.svg.setAttribute('width', W); this.svg.setAttribute('height', 10); this.box.style.height = (top + 58) * s + 'px';
    const q = c => this.svg.querySelector(c); this.hp = q('.d ~ .hp'); this.ghost = q('.lag'); this.stance = q('.st'); this.flash = q('#bossF'); this.next = q('.next'); this.count = q('#bossX'); this.layer = ''; this.flash.setAttribute('d', shape(m.a, m.z, m.y0, m.y1));
    this.box.querySelector('#bossT').style.left = (plain ? 40 : 195) * s + 'px'; this.last = '';
  }
  fill(e, f) { const m = this.m, d = f > .001 ? m.shape(m.a, m.a + (m.z - m.a) * f, m.y0, m.y1) : ''; if (e.dataset.d !== d) { e.dataset.d = d; e.setAttribute('d', d); } }
  /* b: the guardian or duelist, or null. o: { level, tag, signs, dt } */
  sync(b, o = {}) {
    this.box.hidden = !b; const many = !!(b && b.boss); this.list.hidden = !many; document.body.classList.toggle('bossOn', many); if (!b) { this.w = 0; this.who = null; return; }
    const n = b.bars || 1, ph = b.phase || 1, per = b.max / n, left = Math.max(0, b.hp - (n - ph) * per), f = Math.min(1, left / per);
    if (this.who !== b) { this.who = b; this.w = 0; this.lag = f; this.ph = ph; this.rows = null; }
    if (!this.w) { this.w = this.box.clientWidth; if (!this.w) return; this.draw(b); }
    const t = (id, v) => { const e = this.box.querySelector(id); if (e.textContent !== v) e.textContent = v; };
    t('#bossL', o.level ? 'Lv. ' + o.level : ''); t('#bossN', b.name); t('#bossG', o.tag || '');
    if (this.ph !== ph) { this.ph = ph; this.lag = 1; this.flash.classList.remove('on'); void this.box.offsetWidth; this.flash.classList.add('on'); }
    this.lag = this.lag > f ? Math.max(f, this.lag - (o.dt || .016) * Math.max(.12, (this.lag - f) * 1.6)) : f; this.fill(this.ghost, this.lag); this.fill(this.hp, f);
    { const m = this.m, q = Math.max(0, Math.min(1, b.stag > 0 ? b.stag / (b.boss ? 4 : 2.6) : b.poise / b.poiseM)), d = q > .005 ? m.shape(m.a - 4, m.a - 4 + (m.z - m.a) * q, m.y1 + 5, m.y1 + 11) : ''; if (this.last !== d) { this.last = d; this.stance.setAttribute('d', d); } }
    { const key = n + ':' + ph, left = n - ph; if (this.layer !== key) { this.layer = key; const C = window.BOSSBAR.COLORS.length; this.hp.style.fill = `url(#bossC${left % C})`; this.next.style.display = n > 1 ? '' : 'none'; this.next.style.fill = left > 0 ? `url(#bossC${(left - 1) % C})` : 'url(#bossC-)'; if (this.count) this.count.textContent = 'x' + (left + 1); } }
    this.icons.hidden = !many; if (!many) return;
    this.box.classList.toggle('shut', b.shift > 0); const y = 138 * this.s + 'px'; if (this.icons.style.top !== y) this.icons.style.top = y;
    this.signs.forEach(e => e.classList.toggle('on', !!o.signs[e.classList[0]]));
    const key = n + ':' + ph; if (this.rows !== key) { this.rows = key; const pc = k => Math.round(100 - k / n * 100) + '%'; this.list.innerHTML = '<h3>Boss Phases</h3>' + Array.from({ length: n }, (_, k) => `<div class="${k + 1 < ph ? 'done' : k + 1 === ph ? 'now' : k > ph ? 'far' : ''}">Phase ${k + 1} : ${pc(k)} – ${pc(k + 1)}</div>`).join(''); }
  }
};
