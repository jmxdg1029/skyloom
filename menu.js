'use strict';
/* The character menu (C), the bag (I) and the companion sheets.
   game.js passes in what it knows through init(). The person on show stands on a small stage that is drawn on the
   game's own canvas behind the panels, so nothing here needs a second 3D view. */
window.SKYMENU = (() => {
const $ = id => document.getElementById(id), TABS = [['char', 'Character'], ['bag', 'Bag'], ['allies', 'Companions']], KINDS = [['all', 'All'], ['w', 'Weapons'], ['a', 'Armor'], ['s', 'Supplies']], SLOTS = 20;
let K = null, open = false, tab = 'char', kind = 'all', pick = '', ally = '', turn = 0, act = null, sure = '', stage = null, cam, light, floor, shade, glow, dark, shown = null, copies = {}, now = 0, snap = null;
const pct = v => Math.round(v * 100) + '%', num = v => Math.ceil(v).toLocaleString('en-US'), one = v => (+v.toFixed(1)).toString();

/* ---------- Pictures (gear-art.js) and the round buttons' signs ---------- */
const ART = window.GEAR_ART || {}, img = k => ART[k] ? `<img class="pic" alt="" src="${ART[k]}">` : '<span class="pic"></span>';
const SIGN = { char: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2.500a8 6.500 0 0 1 16 0V21Z"/>', bag: '<path d="M8 8V6.500a4 4 0 0 1 8 0V8h3.500L21 21H3L4.500 8Zm2 0h4V6.500a2 2 0 0 0-4 0Z"/>', allies: '<circle cx="8.500" cy="8" r="3.600"/><circle cx="16.800" cy="9" r="2.900"/><path d="M1.500 20v-1.500a7 5.600 0 0 1 14 0V20ZM17 20v-1.500a8.400 8.400 0 0 0-1.700-5 5.600 5 0 0 1 7.200 4.700V20Z"/>',
  skills: '<path d="M20.500 2.500 10 12l2 2 9.500-10.500ZM8.500 11 6.500 13l2 2-5.500 5.500 1 1L9.500 16l2 2 2-2Z"/>', map: '<path fill-rule="evenodd" d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7Zm0 4.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400Z"/>' };
const sign = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${SIGN[k]}</svg>`;

/* ---------- What you own ---------- */
const armorInfo = a => [a.def && `Takes ${pct(a.def)} off every hit`, a.hp && `+${a.hp} health`, a.en && `energy returns ${pct(a.en)} faster`].filter(Boolean).join(', ') || 'No protection';
const items = () => { const g = K.gear(), S = K.S, l = [];
  g.w.slice().sort((a, b) => b - a).forEach(i => { const w = K.WEAPONS[i]; l.push({ id: 'w' + i, kind: 'w', type: 'Weapon', name: w.name + (S.blade ? ' +' + S.blade : ''), pic: img('w' + i), on: g.wi === i, info: i ? `+${w.atk} attack` : 'The sword you arrived with', gear: w }); });
  g.a.slice().sort((a, b) => b - a).forEach(i => { const a = K.ARMOR[i]; l.push({ id: 'a' + i, kind: 'a', type: 'Armor', name: a.name, pic: img('a' + i), on: g.ai === i, info: armorInfo(a), gear: a }); });
  if (S.tonic) l.push({ id: 'tonic', kind: 's', type: 'Supply', name: 'Tonic', pic: img('tonic'), n: S.tonic, info: 'Restores nearly half your health. You can carry 9' });
  if (g.q.loaf === 1) l.push({ id: 'loaf', kind: 's', type: 'Quest item', name: "Nan's loaf", pic: img('loaf'), info: 'For Old Pell, in the garden west of the plaza' });
  return l; };

/* ---------- Panels ---------- */
const btn = (a, t, go, ok = 1) => `<button ${go ? 'class="go" ' : ''}data-a="${a}" ${ok ? '' : 'disabled'}>${t}</button>`;
const pane = (t, body, side = '', foot = '') => `<h2><span>${t}</span>${side}</h2><div class="body">${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`, coins = () => `<em>${K.S.coin.toLocaleString('en-US')} coins</em>`;
const line = (k, v, note = '') => `<div class="st"><dt>${k}${note ? `<small>${note}</small>` : ''}</dt><dd>${v}</dd></div>`;
const meter = (k, v, max, cls) => `<div class="mt ${cls}"><span>${k}</span><b>${num(v)} / ${num(max)}</b><div><i style="width:${Math.max(0, Math.min(100, v / max * 100)).toFixed(1)}%"></i></div></div>`;
const head = (face, name, sub) => `<div class="who">${face ? `<img alt="" src="${face}">` : '<span class="unk" aria-hidden="true">?</span>'}<div><h3>${name}</h3><p>${sub}</p></div></div>`;
const slot = (a, label, name, info, pic) => `<button class="eq" data-a="${a}">${pic}<span><small>${label}</small>${name}<small>${info}</small></span></button>`;

const charView = () => { const S = K.S, g = K.gear(), v = K.stats(), w = K.WEAPONS[g.wi], a = K.ARMOR[g.ai], pts = K.points();
  const L = pane('Equipment', slot('kind-a', 'Armor', a.name, armorInfo(a), img('a' + g.ai)) + slot('kind-w', 'Weapon', w.name + (S.blade ? ' +' + S.blade : ''), w.atk ? `+${w.atk} attack` : 'The sword you arrived with', img('w' + g.wi))
    + `<div class="eq">${img('hone')}<span><small>Honing</small>${S.blade ? 'Blade +' + S.blade : 'Not honed yet'}<small>${S.blade ? `+${S.blade * 6} attack` : 'The blacksmith in Loomhaven can hone your sword'}</small></span></div>`
    + `<div class="eq${g.meal ? '' : ' none'}">${img('meal')}<span><small>Meal</small>${g.meal ? 'Well fed' : 'Nothing eaten'}<small>${g.meal ? '+20 health until you next fall' : 'Eat at the inn or bakery for +20 health'}</small></span></div>`, coins());
  const R = pane('Status', head(K.face('hero'), 'You', `Level ${S.lvl}`) + meter('Experience', S.xp, K.need(), 'xp') + meter('Health', v.hp, v.maxHp, 'hp') + meter('Energy', v.en, 100, 'en') + meter('Link gauge', v.link, 100, 'lk')
    + `<h3 class="sec">Stats</h3><dl>${line('Attack', v.atk, `${v.atkLvl} from level, ${w.atk} from sword, ${S.blade * 6} from honing`)}${line('Maximum health', num(v.maxHp), `${100 + 18 * (S.lvl - 1)} from level, ${v.maxHp - 100 - 18 * (S.lvl - 1)} from armor and meals`)}${line('Protection', pct(a.def), 'Taken off every hit')}${line('Critical hits', '12%', 'Chance to deal 1.6 times the damage')}${line('Energy recovery', one(13 * (1 + a.en)) + ' per second')}${line('Health recovery', one(v.maxHp * .035) + ' per second', 'Starts 7 seconds after your last hit')}</dl>`
    + `<h3 class="sec">Skills</h3><dl>${K.ARTS.map((q, i) => line(q.name, S.skills[i] ? `Rank ${S.skills[i]} of ${K.RANKS}` : 'Not learned')).join('')}</dl><div class="row">${btn('skills', pts ? `Spend ${pts} skill point${pts === 1 ? '' : 's'}` : 'Open skill tree', pts)}</div>`
    + `<h3 class="sec">Journey</h3><dl>${line('Enemies defeated', num(S.kills.reduce((x, y) => x + y, 0)))}${line('Guardians defeated', `${Math.min(4, S.open)} of 4`)}${line('Companions won over', `${S.beat.length} of ${K.ROSTER.length}`)}${line('Waystones unlocked', `${S.way.length} of 5`)}</dl>`);
  return [L, R]; };

const bagView = () => { const all = items(), l = all.filter(i => kind === 'all' || i.kind === kind), S = K.S; let it = l.find(i => i.id === pick) || l[0]; pick = it ? it.id : '';
  const L = pane('Items', `<div class="chips" role="group" aria-label="Show">${KINDS.map(([k, t]) => `<button data-a="kind-${k}" aria-pressed="${k === kind}">${t}</button>`).join('')}</div><div class="grid">${l.map(i => `<button class="slot${i.on ? ' on' : ''}" data-a="item-${i.id}" aria-pressed="${i === it}" aria-label="${i.name}${i.n ? ', ' + i.n : ''}${i.on ? ', equipped' : ''}" title="${i.name}">${i.pic}${i.n ? `<b>${i.n}</b>` : ''}${i.on ? '<em>E</em>' : ''}</button>`).join('')}${'<span class="slot"></span>'.repeat(Math.max(0, SLOTS - l.length))}</div>`, coins());
  if (!it) return [L, pane('Items', `<p class="dim">Nothing here yet. The shops east of the clock tower sell weapons, armor and tonics.</p>`)];
  const g = K.gear(), v = K.stats(); let cmp = '', b = '';
  const d = (k, a, z, f = num) => a === z ? line(k, f(z)) : line(k, `${f(a)} <span class="to">to</span> <span class="${z > a ? 'up' : 'dn'}">${f(z)}</span>`);
  if (it.kind === 'w') cmp = d('Attack', v.atk, v.atk - K.WEAPONS[g.wi].atk + it.gear.atk);
  if (it.kind === 'a') { const c = K.ARMOR[g.ai], n = it.gear; cmp = d('Protection', c.def, n.def, pct) + d('Maximum health', v.maxHp, v.maxHp - c.hp + n.hp) + d('Energy per second', 13 * (1 + c.en), 13 * (1 + n.en), one); }
  if (it.id === 'tonic') cmp = line('Health', `${num(v.hp)} / ${num(v.maxHp)}`);
  if (it.gear) b = btn('use-' + it.id, `<i>${it.on ? 'E' : ''}</i>${it.on ? 'Equipped' : 'Equip'}`, !it.on, !it.on); else if (it.id === 'tonic') b = btn('use-tonic', `<i></i>${v.hp >= v.maxHp ? 'Health is full' : 'Drink one'}`, 1, v.hp < v.maxHp);
  return [L, pane(it.name, `<div class="big">${it.pic}</div><p class="kind">${it.type}${it.n ? `, you have ${it.n}` : ''}</p><p>${it.info}.</p>${cmp ? `<dl>${cmp}</dl>` : ''}`, '', b)]; };

const WEAPON = { sword: ['Sword', 'Quick three-cut combos up close'], spear: ['Spear', 'Thrusts and sweeps from a step further back'], hammer: ['Hammer', 'Slower swings that hit hardest'] };
const status = d => { const S = K.S; return S.party.includes(d.id) ? 'in' : S.beat.includes(d.id) ? 'won' : d.isle <= S.open ? 'free' : 'hid'; };
const NOTE = { in: 'In your party', won: 'Won over', free: 'Not won over yet', hid: 'Not met yet' };
const allyView = () => { const S = K.S, order = { in: 0, won: 1, free: 2, hid: 3 }, l = K.ROSTER.slice().sort((a, b) => order[status(a)] - order[status(b)]), d = l.find(q => q.id === ally) || l[0], s = status(d), v = K.stats(), isle = K.ISLES[d.isle].name, w = WEAPON[d.weapon], heavy = d.weapon === 'hammer'; ally = d.id;
  const L = pane('Companions', `<div class="folk">${l.map(q => { const z = status(q); return `<button class="mate ${z}" data-a="ally-${q.id}" aria-pressed="${q === d}">${z === 'hid' ? '<span class="unk" aria-hidden="true">?</span>' : `<img alt="" src="${K.face(q.id)}">`}<span>${z === 'hid' ? 'Unknown' : q.name}<small>${NOTE[z]}</small></span></button>`; }).join('')}</div>`, `<em>Party ${S.party.length + 1} of ${K.PARTY_MAX}</em>`);
  if (s === 'hid') return [L, pane('Unknown', head('', 'Unknown', NOTE[s]) + `<p>Someone is waiting on ${isle}. Defeat the guardian of ${K.ISLES[d.isle - 1].name} to get there.</p>`)];
  const c = K.party().find(q => q.d.id === d.id), where = s === 'in' ? `If you disband them, they go home to ${isle}. You can invite them back there.` : S.party.length >= K.PARTY_MAX - 1 ? 'Your party is full. Disband someone to make room.' : s === 'won' ? `Waiting on ${isle}. Talk to ${d.name} there to invite them back.` : `Find ${d.name} on ${isle} and win a duel to invite them.`;
  return [L, pane(d.name, head(K.face(d.id), d.name, `Level ${S.lvl}, ${NOTE[s].toLowerCase()}`) + (c ? meter('Health', c.out > 0 ? 0 : c.hp, v.maxHp, 'hp') : '') + (s === 'free' ? '' : `<blockquote>${d.win}</blockquote>`)
    + `<h3 class="sec">Equipment</h3><div class="eq">${img(d.weapon === 'sword' ? 'w2' : d.weapon)}<span>${w[0]}<small>${w[1]}</small></span></div>`
    + `<h3 class="sec">Stats${s === 'in' ? '' : ' in your party'}</h3><dl>${line('Attack', Math.round(v.atk * (heavy ? .55 : .38)), 'Grows with your level, sword and honing')}${line('Attack pace', heavy ? 'Every 2.2 seconds' : 'Every 1.7 seconds')}${line('Maximum health', num(v.maxHp), 'Always the same as yours')}${line('Gets back up', 'After 14 seconds', 'With 70% health')}</dl>`
    + `<h3 class="sec">Home</h3><p>${isle}</p><p class="dim">${where}</p>`, '', s !== 'in' ? '' : sure === d.id ? `<button data-a="keep"><i>←</i>Keep</button><button class="no" data-a="bye-${d.id}"><i>✕</i>Yes, disband</button>` : `<button class="no" data-a="part-${d.id}"><i>✕</i>Disband</button>`)]; };

const draw = () => { if (!open) return; const f = document.activeElement, a = f && f.dataset && $('cmenu').contains(f) ? f.dataset.a || f.dataset.t : '', [L, R] = { char: charView, bag: bagView, allies: allyView }[tab](), top = $('cmR').scrollTop, topL = $('cmL').scrollTop, side = ($('cmL').querySelector('.folk') || {}).scrollLeft;
  $('cmenu').className = 'v-' + tab; $('cmL').innerHTML = L; $('cmR').innerHTML = R; $('cmL').scrollTop = topL; if (side) $('cmL').querySelector('.folk').scrollLeft = side; $('cmR').scrollTop = draw.key === tab + ally ? top : 0; draw.key = tab + ally;
  document.querySelectorAll('#cmT button').forEach(b => { const on = b.dataset.t === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  wire(); if (a) { const b = $('cmenu').querySelector(`[data-a="${a}"]:not(:disabled),[data-t="${a}"]`) || $('cmenu').querySelector('#cmT [aria-selected=true]'); b && b.focus({ preventScroll: true }); } };

/* ---------- The stage ---------- */
const makeStage = () => { const T = K.T; stage = new T.Scene(); stage.fog = new T.Fog(0xffffff, 90, 100); cam = new T.PerspectiveCamera(30, 1, .1, 60);
  const cv = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; }, flat = (t, o) => new T.MeshBasicMaterial(Object.assign({ map: t, fog: false, depthWrite: false, transparent: true }, o));
  glow = new T.Mesh(new T.PlaneGeometry(5, 5), flat(cv(256, (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }))); glow.renderOrder = -1;
  floor = new T.Mesh(new T.CircleGeometry(1.2, 72), flat(cv(512, (x, n) => { const h = n / 2, ring = (r, w, a) => { x.lineWidth = w; x.strokeStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.arc(h, h, h * r, 0, 7); x.stroke(); }; x.fillStyle = 'rgba(240,246,250,.42)'; x.beginPath(); x.arc(h, h, h * .97, 0, 7); x.fill(); ring(.965, 9, .95); ring(.86, 3, .8); ring(.5, 3, .6); x.lineWidth = 14; x.strokeStyle = 'rgba(236,150,24,.95)'; [0, 1, 2].forEach(i => { x.beginPath(); x.arc(h, h, h * .91, i * 2.094 + .2, i * 2.094 + .9); x.stroke(); }); }))); floor.rotation.x = -Math.PI / 2;
  shade = new T.Mesh(new T.CircleGeometry(1.2, 48), new T.ShadowMaterial({ opacity: .38, fog: false })); shade.rotation.x = -Math.PI / 2; shade.receiveShadow = true; stage.add(shade);
  light = new T.DirectionalLight(0xfff4e4, 1); light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.0006; light.shadow.normalBias = .02; Object.assign(light.shadow.camera, { left: -2.2, right: 2.2, top: 2.8, bottom: -2.2, near: .5, far: 14 });
  dark = new T.MeshBasicMaterial({ color: 0x1c1b1a, fog: false }); stage.add(glow, floor, light, light.target, new T.HemisphereLight(0xf4f8ff, 0x9a9a98, .78)); };
const backdrop = () => { // one picture of the world as it was when the menu opened, blurred and a little faded
  const T = K.T, ren = K.ren, W = 384, H = Math.max(2, Math.round(W * innerHeight / innerWidth)), rt = () => new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); if (snap) snap.dispose(); let a = rt(), b = rt(); const hid = [K.hero, ...K.party()].filter(c => c.g.visible); hid.forEach(c => { c.g.visible = false; }); ren.setRenderTarget(a); ren.clear(); ren.render(K.scene, K.cam); hid.forEach(c => { c.g.visible = true; });
  const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new T.Vector2() }, w: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec2 d; uniform float w; void main(){ vec3 c = vec3(0.); float s = 0.; for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) / 16.); c += min(texture2D(t, u + d * float(i)).rgb, vec3(1.)) * k; s += k; } c /= s; gl_FragColor = vec4(mix(c, c * .62 + vec3(.17, .185, .2), w), 1.); }' });
  const sc = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), o = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; sc.add(q);
  [[1, 0, 0], [0, 1, 0], [1.6, 0, 0], [0, 1.6, 1]].forEach(([x, y, w]) => { m.uniforms.t.value = a.texture; m.uniforms.d.value.set(x / W, y / H); m.uniforms.w.value = w; ren.setRenderTarget(b); ren.render(sc, o); [a, b] = [b, a]; }); ren.setRenderTarget(null); b.dispose(); m.dispose(); q.geometry.dispose(); snap = a; stage.background = a.texture; };
/* Thin lines from the equipment list to what he is wearing, and the pointer from the panel to the round button. */
const wire = () => { const n = $('cmN').style, t = $('cmT').querySelector('[aria-selected=true]').getBoundingClientRect(), l = $('cmL').getBoundingClientRect(), tall = innerWidth <= 760 && innerHeight > innerWidth; n.display = tall ? 'none' : ''; n.left = l.left - 12 + 'px'; n.top = t.top + 26 - 12 + 'px';
  const W = $('cmW'); if (tab !== 'char' || tall || shown !== 'hero') { W.innerHTML = ''; return; } const T = K.T, v = new T.Vector3(), at = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) * innerWidth / 2, (1 - v.y) * innerHeight / 2]; }, p = K.hero.g.position, a = K.hero.base.getWorldPosition(new T.Vector3()).lerp(K.hero.tip.getWorldPosition(new T.Vector3()), .3); let h = '';
  [['kind-w', [a.x, a.y, a.z]], ['kind-a', [p.x, p.y + 1.22, p.z]]].forEach(([k, q]) => { const e = $('cmL').querySelector(`[data-a=${k}]`); if (!e) return; const b = e.getBoundingClientRect(), y = b.top + b.height / 2; if (y < l.top + 40 || y > l.bottom - 6) return; const [x2, y2] = at(...q), x1 = l.right, m = Math.min(x2 - 20, x1 + 46 + (k === 'kind-w' ? 0 : 16)); h += `<path d="M${x1} ${y.toFixed(1)}H${m.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="5"/>`; }); if (W.innerHTML !== h) W.innerHTML = h; };
const home = () => { if (shown === 'hero') { K.scene.add(K.hero.g); } else if (shown && copies[shown]) stage.remove(copies[shown].g); shown = null; };
const put = id => { if (shown === id) return; home(); const h = K.hero; if (id === 'hero') stage.add(h.g); else { const d = K.ROSTER.find(q => q.id === id); let c = copies[id]; if (!c) { c = copies[id] = K.makeFolk(d); if (status(d) === 'hid') c.g.traverse(m => { if (m.isMesh) { m.userData.was = m.material; m.material = dark; } }); } c.g.position.copy(h.g.position); c.g.rotation.y = 0; stage.add(c.g); c.pose(0, 0, {}); } shown = id; turn = .35; act = null; };
const frame = dt => { if (!open) return; now += dt; const id = tab === 'allies' ? ally : 'hero'; put(id); const c = id === 'hero' ? K.hero : copies[id], p = K.hero.g.position; let a = {}; if (act) { act.t += dt; if (act.t < act.dur) a = act.key ? { key: act.key, t: act.t, combat: 1 } : { cheer: 1 }; else act = null; }
  c.pose(0, dt, a); const T = K.T, r = $('cmS').getBoundingClientRect(), W = innerWidth, H = innerHeight, tall = Math.max(2.45, 2.0 * r.height / Math.max(60, r.width)), D = 6, y = p.y + 1.04, yaw = c.g.rotation.y + turn, sx = Math.sin(yaw), cz = Math.cos(yaw);
  cam.fov = 2 * Math.atan(tall * H / r.height / 2 / D) * 180 / Math.PI; cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - r.left - r.width / 2, H / 2 - r.top - r.height / 2, W, H); cam.position.set(p.x + sx * D, y + .55, p.z + cz * D); cam.lookAt(p.x, y, p.z); cam.updateMatrixWorld();
  floor.position.set(p.x, p.y + .004, p.z); shade.position.set(p.x, p.y + .008, p.z); glow.position.set(p.x - sx * 3, y + .1, p.z - cz * 3); glow.rotation.y = yaw; light.target.position.copy(p); light.position.set(p.x + sx * 5 - cz * 2.6, p.y + 5.5, p.z + cz * 5 + sx * 2.6); wire(); };

/* ---------- Opening, closing and input ---------- */
const show = (t = 'char') => { if (!stage) makeStage(); backdrop(); sure = ''; open = true; tab = t; turn = .35; act = null; $('cmenu').hidden = false; document.body.classList.add('menuOn'); draw(); $('cmT').querySelector('[aria-selected=true]').focus({ preventScroll: true }); };
const hide = () => { if (!open) return; home(); for (const k in copies) { copies[k].g.traverse(m => { if (m.userData.was) m.material = m.userData.was; }); K.drop(copies[k].g); } copies = {}; open = false; $('cmenu').hidden = true; document.body.classList.remove('menuOn'); };
const go = t => { if (t === tab) return; tab = t; sure = ''; if (t === 'bag') { kind = 'all'; pick = ''; } draw(); };
const press = a => { const [k, v] = a.split('-'); sure = k === 'part' ? v : ''; if (k === 'bye') K.part(v);
  if (k === 'kind') { kind = v; if (tab !== 'bag') { tab = 'bag'; const g = K.gear(); pick = v === 'w' ? 'w' + g.wi : 'a' + g.ai; } } if (k === 'item') pick = v; if (k === 'ally') ally = v; if (k === 'skills') return K.skills();
  if (k === 'use' && K.use(v)) act = v[0] === 'w' ? { key: 's1', t: 0, dur: .47 } : { t: 0, dur: 1.3 };
  draw(); };
const key = e => { const c = e.code; if (e.repeat && !/^Arrow/.test(c)) return; if (c === 'Escape' || c === 'KeyP') { e.preventDefault(); return K.close(c !== 'Escape'); }
  if (c === 'KeyC' || c === 'KeyI') { const t = c === 'KeyC' ? 'char' : 'bag'; return tab === t ? K.close(true) : go(t); } if (c === 'KeyK') return K.skills(); if (c === 'KeyM') return K.map();
  const f = document.activeElement; if (/^Arrow/.test(c) && f && f.dataset.t) { const i = TABS.findIndex(q => q[0] === tab), n = TABS[(i + (c === 'ArrowLeft' || c === 'ArrowUp' ? 2 : 1)) % 3][0]; go(n); $('cmT').querySelector(`[data-t=${n}]`).focus(); } };
const init = k => { K = k; $('cmT').innerHTML = TABS.map(([i, t]) => `<button role="tab" data-t="${i}"><i>${sign(i)}</i>${t}</button>`).join(''); $('cmG').innerHTML = `<button data-g="skills"><i>${sign('skills')}</i>Skills</button><button data-g="map"><i>${sign('map')}</i>Map</button>`; $('cmT').onclick = e => { const b = e.target.closest('[data-t]'); if (b) go(b.dataset.t); }; $('cmG').onclick = e => { const b = e.target.closest('[data-g]'); if (b) K[b.dataset.g](); }; $('cmX').onclick = () => K.close(true); $('bagB').onclick = () => K.open('bag');
  $('cmL').onclick = $('cmR').onclick = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) press(b.dataset.a); };
  $('cmPrev').onclick = () => { turn -= .6; }; $('cmNext').onclick = () => { turn += .6; }; const s = $('cmS'); let x = null; s.onpointerdown = e => { if (e.target !== s) return; x = e.clientX; s.setPointerCapture(e.pointerId); }; s.onpointermove = e => { if (x === null) return; turn -= (e.clientX - x) * .011; x = e.clientX; }; s.onpointerup = s.onpointercancel = () => { x = null; }; };
return { init, show, hide, key, frame, get isOpen() { return open; }, get scene() { return stage; }, get cam() { return cam; } };
})();
