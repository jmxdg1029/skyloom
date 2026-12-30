'use strict';
/* The starting screen and the main menu, after Jm's picture. The landscape is title-art.js. It loads before everything else, so it shows while the game loads.
   game.js calls ready({ save, lvl, xp }) once it can start, and hands over what each button does through init(). */
window.SKYTITLE = (() => {
  const $ = id => document.getElementById(id), root = $('title'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches, BACK = 'skyloom-menu';
  const TIPS = { play: 'Continue your adventure.', fresh: 'Start a new adventure from level 1.', tPal: 'Up to four players in one world, with a character of its own.', tSet: 'Sound and screen.', tCtl: 'Change the keys and the look speed.', tQuit: 'Leave Skyloom.' };
  const rows = [...root.querySelectorAll('.tRow')]; let K = null, info = null, at = null, pane = '', mode = 'load', ended = false, skip = false;
  try { skip = sessionStorage.getItem(BACK) === '1'; sessionStorage.removeItem(BACK); } catch (e) {}
  const tip = t => { $('tTip').textContent = t; }, set = m => { mode = m; root.dataset.mode = m; };
  const pick = (b, quiet) => { if (!b || at === b) return; at = b; rows.forEach(r => r.classList.toggle('on', r === b)); if (!pane) tip(TIPS[b.id]); if (!quiet && K) K.tick(); };
  const hello = t => { $('tGo').textContent = t; };
  const open = () => { set('menu'); rows.forEach(r => { r.tabIndex = 0; }); pick(info.save ? $('play') : $('fresh'), 1); at.focus({ preventScroll: true }); if (window.MATES && MATES.ready() && MATES.asked() && !invited) { invited = true; pick($('tPal'), 1); show('tPal'); } }; let invited = false; // an invite link opens straight at the code
  // top right: the character for playing alone and the one for playing with friends
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const card = (what, o, name) => `<div class="tC${o ? '' : ' none'}">${o && K.face() ? `<img alt="" src="${K.face()}">` : '<i class="tNo" aria-hidden="true">?</i>'}<div><p>${what}${o && name ? `<small>${esc(name)}</small>` : ''}</p>${o ? `<div><b>Lv. ${Math.floor(+o.lvl) || 1}</b><span><i style="width:${Math.max(0, Math.min(1, +o.xp || 0)) * 100}%"></i></span></div>` : '<div>No character yet</div>'}</div></div>`;
  const cards = () => { $('tCard').innerHTML = card('Single player', info.save ? info : null) + (window.MATES && MATES.ready() ? card('Multiplayer', K.crew(), MATES.name) : ''); };
  const go = () => { if (mode === 'bye') { set('start'); K.wake(); return hello(coarse ? 'Tap to start' : 'Press any key'); } if (mode !== 'start') return; K.wake(); K.ok(); open(); };
  const PANES = {
    tPal: () => ['Play with friends', `<div class="tIn">${MATES.form('data-t')}</div><div class="row"><button data-t="close">Back</button></div>`],
    fresh: () => ['New Game', `<p>You've logged in to a world of drifting isles held up by thread. The guardians have tied the way out shut. Cut through all four to go home.</p><p>You start alone, but there are fighters scattered across the isles. Beat one in a duel and they'll join your party.</p>${info.save ? `<p class="tWarn">You already have a level ${info.lvl} single player adventure. Starting a new one erases it. Your character for playing with friends stays.</p>` : ''}<div class="row"><button class="go" data-t="begin">${info.save ? 'Erase it and start over' : 'Begin'}</button><button data-t="close">Back</button></div>`],
    tSet: () => ['Settings', `<div class="tIn">${K.sound.html()}<div class="tFull ctlR"><span id="tFs">Full screen<small>Hides the rest of your browser</small></span><button data-t="full" aria-labelledby="tFs"></button></div>${window.ATMOS && ATMOS.able ? `<div class="tFull ctlR"><span id="tGx">Graphics<small>Clouds, light beams, glow and particles. Lower is faster</small></span><button data-t="gfx" aria-describedby="tGx">${ATMOS.label}</button></div>` : ''}</div><div class="row"><button class="go" data-t="close">Done</button><button data-t="soundReset">Reset sound</button></div>`],
    tCtl: () => ['Controls', `<div class="tIn">${CTRL.html()}</div><div class="row"><button class="go" data-t="close">Done</button><button data-t="keyReset">Reset controls</button></div>`],
  };
  const full = () => { const b = root.querySelector('[data-t=full]'); if (!b) return; const on = !!document.fullscreenElement; b.textContent = on ? 'On' : 'Off'; b.setAttribute('aria-pressed', on); b.closest('.tFull').hidden = !document.fullscreenEnabled; };
  const show = id => { pane = id; const [h, b] = PANES[id](); $('tPane').innerHTML = `<h2>${h}</h2>${b}`; $('tPane').hidden = false; root.classList.add('paned'); tip(TIPS[id]); if (id === 'tSet') { K.sound.wire($('tPane'), K.sample); full(); } if (id === 'tPal') MATES.wire($('tPane')); if (id === 'tCtl') CTRL.wire($('tPane'), K.ok); (id === 'fresh' && info.save ? $('tPane').querySelector('[data-t=close]') : $('tPane').querySelector('.go')).focus({ preventScroll: true }); };
  const shut = () => { if (!pane) return; const b = $(pane); CTRL.done(); pane = ''; $('tPane').hidden = true; $('tPane').innerHTML = ''; root.classList.remove('paned'); at = null; pick(b, 1); b.focus({ preventScroll: true }); };
  const press = b => {
    pick(b, 1); if (b.id === 'play' && !info.save) { K.no(); return tip('No saved adventure yet. Choose New Game.'); } if (pane === b.id) { K.ok(); return shut(); } K.ok(); if (pane) shut();
    if (b.id === 'play') return K.begin(); if (PANES[b.id]) return show(b.id);
    if (b.id === 'tQuit') { set('bye'); rows.forEach(r => { r.tabIndex = -1; }); hello((info.save ? 'Your adventure is saved. ' : '') + (coarse ? 'You can close this page, or tap to come back.' : 'You can close this tab, or press any key to come back.')); K.hush(); setTimeout(() => { try { window.close(); } catch (e) {} }, 700); }
  };
  if (!(window.MATES && MATES.ready())) { const i = rows.findIndex(r => r.id === 'tPal'); if (i >= 0) rows.splice(i, 1)[0].remove(); }
  rows.forEach(b => { b.onpointerenter = e => { if (e.pointerType !== 'touch' && !pane) pick(b); }; b.onfocus = () => { if (!pane) pick(b, 1); }; b.onclick = e => { e.stopPropagation(); if (mode === 'menu') press(b); }; });
  $('tPane').addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t; if (t === 'soundReset') return K.sound.reset($('tPane')); if (t === 'm-make' || t === 'm-join') { K.ok(); MATES.go(t, $('tPane')).then(on => { if (on) K.friends(); }); return; } if (t === 'keyReset') return CTRL.reset($('tPane')); if (t === 'gfx') { ATMOS.next(); b.textContent = ATMOS.label; return K.ok(); }
    if (t === 'full') { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); return p && p.catch && p.catch(() => tip('Your browser didn\'t allow full screen here.')); } K.ok(); if (t === 'begin') return K.fresh(); shut(); });
  document.addEventListener('fullscreenchange', full);
  root.addEventListener('click', go);
  addEventListener('keydown', e => { if (ended || root.hidden || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code;
    if (mode === 'start' || mode === 'bye') { if (e.repeat || /^(Shift|Tab)/.test(c)) return; e.preventDefault(); return go(); } if (mode !== 'menu') return;
    if (c === 'Escape') { e.preventDefault(); if (pane) { K.ok(); shut(); } return; } if (pane) return;
    const d = c === 'ArrowDown' || c === 'KeyS' ? 1 : c === 'ArrowUp' || c === 'KeyW' ? -1 : 0; if (d) { e.preventDefault(); const b = rows[(rows.indexOf(at) + d + rows.length) % rows.length]; pick(b); b.focus({ preventScroll: true }); } });

  /* the landscape: the sky drifts, the grass sways, leaves blow past */
  const cv = $('tBg'), lf = $('tLf'), W = 1672, H = 941; let gl = null, U = null, W2 = 0, H2 = 0, x = null, leaves = [], raf = 0, t0 = 0;
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}', FS = `precision highp float;varying vec2 v;uniform sampler2D m;uniform vec4 c;uniform float t;
void main(){vec2 q=vec2(c.x+v.x*c.z,c.y+(1.-v.y)*c.w);float sky=1.-smoothstep(.34,.62,q.y),near=smoothstep(.70,1.,q.y),far=smoothstep(.70,.76,q.y)*(1.-near);
float gust=.6+.4*sin(t*.55-q.x*5.);vec2 d=vec2(sin(t*.05)*.010*sky,0.);
d.x+=gust*(near*(.0050*sin(t*1.5-q.x*9.+q.y*5.)+.0018*sin(t*2.9-q.x*31.+q.y*9.))+far*.0012*sin(t*2.1-q.x*40.+q.y*60.));d.y+=near*.0016*sin(t*1.5-q.x*9.+1.);
vec3 k=texture2D(m,clamp(q+d,.002,.998)).rgb;k+=far*.035*smoothstep(.55,1.,sin(t*.7-q.x*7.+q.y*22.));gl_FragColor=vec4(k,1.);}`;
  const paintBg = () => { try { gl = cv.getContext('webgl', { alpha: false, antialias: false }); if (!gl) return; const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); return o; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(P, 0, 'p'); const a = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); U = { c: gl.getUniformLocation(P, 'c'), t: gl.getUniformLocation(P, 't') }; } catch (e) { gl = null; } };
  const size = () => { const r = Math.min(devicePixelRatio || 1, 1.5); W2 = innerWidth; H2 = innerHeight; [cv, lf].forEach(c => { c.width = W2 * r; c.height = H2 * r; }); if (gl) gl.viewport(0, 0, cv.width, cv.height); x.setTransform(r, 0, 0, r, 0, 0); if (calm && leaves.length) draw(9e3); };
  const leaf = (first, i) => ({ x: first ? Math.random() * W2 : -40, y: H2 * (.15 + Math.random() * .6), s: [.4, .6, .85, 1.2][i % 4] * Math.max(.6, H2 / H) * (.85 + Math.random() * .3), a: Math.random() * 6, w: .5 + Math.random() * .9, p: Math.random() * 6 });
  const drawLeaf = (l, t) => { const turn = Math.sin(t * l.w + l.p), wide = .35 + .65 * Math.abs(Math.sin(t * l.w * .7 + l.p)); x.save(); x.translate(l.x, l.y + Math.sin(t * .8 + l.p) * 14); x.rotate(-.6 + turn * .55); x.scale(l.s, l.s * wide); x.beginPath(); x.moveTo(-38, 6); x.quadraticCurveTo(-14, -15, 36, -7); x.quadraticCurveTo(8, 13, -38, 6); x.fillStyle = '#2f7a30'; x.fill(); x.beginPath(); x.moveTo(-38, 6); x.quadraticCurveTo(-14, -15, 36, -7); x.quadraticCurveTo(0, -3, -38, 6); x.fillStyle = '#6fb045'; x.fill(); x.restore(); };
  const draw = ms => { const t = ms / 1000; if (gl) { const k = Math.max(W2 / W, H2 / H) * 1.012, w = W2 / (W * k), h = H2 / (H * k); gl.uniform4f(U.c, (1 - w) * (W2 < H2 ? .84 : .5), 1 - h - (1 - h) * .15, w, h); gl.uniform1f(U.t, calm ? 0 : t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const dt = Math.min(.05, t - t0); t0 = t; x.clearRect(0, 0, W2, H2); leaves.forEach((l, i) => { if (!calm) { l.x += dt * (34 + 30 * l.s); l.y += dt * 7 * l.w; } if (l.x > W2 + 60 || l.y > H2 + 40) Object.assign(l, leaf(false, i)); drawLeaf(l, calm ? l.p : t); }); };
  const loop = ms => { if (ended) return; raf = requestAnimationFrame(loop); if (!document.hidden && !root.hidden) draw(ms); };
  const pic = new Image(); pic.onload = () => { x = lf.getContext('2d'); paintBg(); size(); leaves = Array.from({ length: innerWidth < 700 ? 4 : 7 }, (_, i) => leaf(true, i)); if (calm) draw(9e3); addEventListener('resize', size); if (!calm) raf = requestAnimationFrame(loop); root.classList.add('lit'); if (!gl) root.style.backgroundImage = `url(${pic.src})`; }; pic.src = window.TITLE_ART || '';
  const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); removeEventListener('resize', size); CTRL.done(); if (gl) { const q = gl.getExtension('WEBGL_lose_context'); if (q) q.loseContext(); } cv.width = cv.height = lf.width = lf.height = 1; }; // hands the graphics card back to the game

  return { init: k => { K = k; }, fresh: () => K.fresh(), end, open, cards, get mode() { return mode; }, get still() { return mode !== 'load' && !ended; },
    ready: o => { info = o; $('play').disabled = false; $('play').setAttribute('aria-disabled', !o.save); cards(); if (skip) return open(); set('start'); hello(coarse ? 'Tap to start' : 'Press any key'); },
    fail: m => { set('fail'); hello(m); }, back: () => { try { sessionStorage.setItem(BACK, '1'); } catch (e) {} location.reload(); } };
})();
