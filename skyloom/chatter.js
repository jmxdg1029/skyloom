// Townspeople chatting with each other: speech bubbles above their heads, and voices when you are close enough to overhear them.
// Small talk only, never instructions. Lines alternate between the two people. New lines stay silent until they are recorded (see voice.js).
window.CHATTER = (() => {
  const TALKS = [ // any two townspeople. on: 'day' or 'night' when it only fits then
    ['Did you hear the bells this morning? They were late again.', 'They are never late. You were early.', 'I have never been early in my life.', 'Then the bells were right, and you were lost.'],
    ['I bought a new hat.', 'I can see that. Everyone can see that.', 'You don\'t like it?', 'I like it very much. From over here.'],
    ['My brother swears he saw a boar the size of a cart.', 'Your brother swears about everything.', 'He came home without his boots.', 'All right. Perhaps it was a big boar.'],
    ['Do you ever wonder who built the Great Spire?', 'Someone with a very long ladder.', 'I am being serious!', 'So am I. Think of the ladder.'],
    ['The cat got into the fish stall again.', 'Which cat?', 'All of them, I think.'],
    ['I am thinking of becoming an adventurer.', 'You are afraid of geese.', 'Geese are different. Geese mean it.'],
    ['They say the Crimson Warlord never sleeps.', 'Neither does my baby. Nobody sings songs about her.', 'Would you like to swap?', 'Ask me again tomorrow.'],
    ['You still owe me three coins.', 'I paid you back with soup.', 'It was not three coins of soup.', 'It was very good soup!'],
    ['How is your mother?', 'Better, thank you. She is shouting at the neighbours again.', 'Oh, that is wonderful news.'],
    ['Is it me, or is the fountain louder today?', 'It is you. You had four mugs at the Griffin last night.', 'Three. The last one was a bowl.'],
    ['I heard a traveler came through with a sword as long as I am.', 'That is not a very long sword.', 'That was unkind.', 'It was, a little. Sorry.'],
    ['My daughter wants to join the guard.', 'Good for her! How old is she?', 'She is only six.', 'Well, she is taller than Captain Aldric\'s patience.'],
    ['Look at those lamps. I never get tired of them.', 'You say that every single night.', 'And every single night, I am right.', 0, 'night'],
    ['We should be getting home. It\'s late.', 'One more walk around the plaza.', 'You said that two walks ago.', 0, 'night'],
  ].map(l => ({ l: l.filter((t, i) => t && i < 4), on: l[4] }));
  const MEET = { // a passer-by and somebody with a name; the passer-by speaks first
    garrick: ['Morning, Garrick. Is that one new?', 'New? She is my finest yet. Do not breathe on her.', 'I was only looking!'],
    hilda: ['Hilda, does that come in a lighter color?', 'It comes in steel.', 'Steel is nice.'],
    perrin: ['Those boots you sold me are still going strong.', 'Of course they are. I talk to the leather.', 'And does it answer?'],
    dorn: ['Working late again, Dorn?', 'The iron is hot. It does not care what time it is.', 'I will leave you two alone, then.'],
    mirelle: ['Mirelle, what does the blue one do?', 'If I told you, I would have to sell it to you.', 'Never mind. Lovely weather!'],
    nan: ['Is that honey bread I can smell, Nan?', 'It is, and you had two loaves yesterday, dear.', 'That was yesterday.'],
    osric: ['Any rooms left, Osric?', 'One. It has a view of the other rooms.', 'I will take my chances at home.'],
    aldric: ['Quiet day, Captain?', 'It was, until you said that.', 'Sorry, Captain.'],
    pell: ['Your hedge is looking well, Pell.', 'She has had a good spring. Do not tell her I said so.', 'Your secret is safe with me.'],
    linnet: ['You are cheerful today, Linnet.', 'I am cheerful every day! You are only here for some of them.', 'That is a fair point.'],
    maud: ['Do your arms ever get tired, Sister?', 'The bells do most of the work. I only remind them.', 'Remind them a little softer, please.'],
  };
  const heard = new Set(), EARS = 4; let mur = 1, murN = 0; // how many conversations can be heard at once
  let T, K, set = [], pool = [], pairs = [], wait = 1.5, used = [], near = null; const live = new Set();
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* bubbles */
  const W = 560, H = 300, FONT = '500 40px "Titillium Web",Bahnschrift,"Arial Narrow",Arial,sans-serif';
  const makeBubble = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.minFilter = T.LinearFilter; t.generateMipmaps = false; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 })); s.center.set(.5, 0); s.visible = false; s.renderOrder = 5; return { s, cv, t, who: null, on: 0 }; };
  const write = (b, text) => {
    const x = b.cv.getContext('2d'); x.clearRect(0, 0, W, H); x.font = FONT; const rows = ['']; text.split(' ').forEach(w => { const r = rows[rows.length - 1], q = r ? r + ' ' + w : w; if (r && x.measureText(q).width > W - 84) rows.push(w); else rows[rows.length - 1] = q; });
    const w = Math.max(120, ...rows.map(r => x.measureText(r).width)) + 60, h = rows.length * 46 + 34, l = (W - w) / 2, r = l + w, bot = H - 34, top = bot - h, q = 24, m = W / 2;
    x.beginPath(); x.moveTo(l + q, top); x.arcTo(r, top, r, bot, q); x.arcTo(r, bot, l, bot, q); x.lineTo(m + 17, bot); x.lineTo(m, H - 6); x.lineTo(m - 17, bot); x.arcTo(l, bot, l, top, q); x.arcTo(l, top, r, top, q); x.closePath();
    x.fillStyle = 'rgba(246,249,252,.95)'; x.fill(); x.lineWidth = 4; x.strokeStyle = 'rgba(38,62,90,.8)'; x.stroke(); x.fillStyle = '#1c2c40'; x.textAlign = 'center'; x.textBaseline = 'middle'; rows.forEach((t, i) => x.fillText(t, m, top + 17 + 46 * i + 25)); b.t.needsUpdate = true;
  };
  // the bubble sits on the person's own head, whatever model they have, or on the name above it
  const crown = c => {
    if (c.tag && c.tag.visible) return c.g.position.y + (c.tag.position.y + c.tag.scale.y * .42) * c.g.scale.y;
    if (c.crown === undefined) { // measured once, from the top of the hair
      let top = 0; const v = new T.Vector3(), b = c.body, k = b && b.skeleton; c.g.updateWorldMatrix(true, true);
      if (k) { const p = b.geometry.attributes.position, q = b.geometry.attributes.skinIndex; const M = k.bones.map((o, i) => new T.Matrix4().multiplyMatrices(o.matrixWorld, k.boneInverses[i])); for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(M[q.getX(i)]); if (v.y > top) top = v.y; } } else top = new T.Box3().setFromObject(c.g).max.y;
      c.crown = clamp((top - c.g.position.y) / c.g.scale.y, 1.3, 2.4) + .08;
    }
    return c.g.position.y + c.crown * c.g.scale.y;
  };
  const show = (c, text) => { const b = pool.find(b => !b.who) || pool.find(b => !b.on); if (!b) return null; if (b.who && b.who.bubble === b.s) b.who.bubble = null; b.who = c; b.on = 1; b.a = b.left = 0; write(b, text); c.bubble = b.s; return b; }; // c.bubble.visible: other markers above the head make room
  /* conversations */
  const voiceOf = c => c.npc ? c.npc.id : (c.lady ? 'folk-f' : 'folk-m') + (c.tone ? '2' : ''); // every person keeps one voice
  const pick = night => { const ok = TALKS.filter(t => !used.includes(t) && (!t.on || t.on === (night > .5 ? 'night' : 'day'))), t = ok[Math.random() * ok.length | 0]; used.push(t); if (used.length > 8) used.shift(); return t.l; };
  const begin = (a, b, lines) => { const v = { a, b, lines, i: -1, t: rnd(.2, .6) }; a.eye = b; b.eye = a; a.busy = b.busy = v; live.add(v); return v; };
  const end = (v, soon) => { live.delete(v); [v.a, v.b].forEach(c => { c.eye = c.busy = null; c.rest = soon ? 4 : c.walk ? rnd(18, 40) : c.npc ? rnd(18, 34) : rnd(6, 15); if (c.walk) c.talk = Math.min(c.talk || 0, .1); }); if (v.bub) v.bub.on = 0; if (v.mine) VOX().shush(v); };
  const VOX = () => window.SKYVOX && SKYVOX.aside ? SKYVOX : { aside() {}, shush() {}, volume() {}, settle() {}, on: false };
  const loud = d => clamp(1.08 - d / 17, 0, 1) ** 1.7;
  const side = (c, P) => { const d = gap(c, P); return d < .3 || !K.side ? 0 : clamp(K.side(c.x, c.z), -1, 1) * Math.min(.75, d / 7); }; // left or right of the camera
  const line = (v, P) => {
    v.i++; if (v.bub) v.bub.on = 0; v.bub = null; if (v.i >= v.lines.length) return end(v); const c = v.i % 2 ? v.b : v.a, text = v.lines[v.i]; v.c = c; v.bub = show(c, text); v.t = Math.max(1.9, 1 + text.length * .058); v.mine = 0;
    if (loud(gap(c, P)) > .03 && (v === near || heard.has(v))) { v.mine = 1; VOX().aside(voiceOf(c), text, { ch: v, v: loud(gap(c, P)), pan: side(c, P), rate: (c.small ? 1.14 : 1) * (c.npc ? 1 : c.pitch = c.pitch || rnd(.93, 1.07)), begins: d => { if (live.has(v)) v.t = Math.max(v.t, d + .25); } }); }
  };
  const free = c => !c.busy && !c.held && !(c.npc && c.walk) && !(c.rest > 0) && c.g.visible;
  const seek = (P, folk, night) => { // who could start talking near the player
    const o = []; pairs.forEach(([a, b]) => { if (free(a) && free(b) && gap(a, P) < 26) o.push([a, b, 0]); });
    const by = folk.filter(c => free(c) && (c.walk || c.npc && MEET[c.npc.id]) && !(c.talk > 0) && gap(c, P) < 26 && gap(c, P) > 1.7);
    by.forEach((a, i) => by.forEach((b, j) => { if (!a.walk || a === b || (b.npc ? a.tone : a.tone || !b.tone)) return; const d = gap(a, b); if (d > .85 && d < (b.npc ? 3.4 : 2.3) && !(a.small && b.npc)) o.push([a, b, b.npc]); }));
    if (!o.length) return; const q = o[Math.random() * o.length | 0]; begin(q[0], q[1], q[2] ? MEET[q[2].id] : pick(night));
  };
  // A low murmur of far voices under it all, too dull to make out. It follows how many people are around, and thins out at night.
  const murmur = (dt, P, folk, night) => {
    if ((mur -= dt) > 0) return; const l = folk.filter(c => c.g.visible && !c.npc && gap(c, P) > 6 && gap(c, P) < 48); mur = rnd(.7, 1.7) * clamp(12 / (l.length + 1), .8, 5) * (night > .5 ? 1.8 : 1); if (l.length < 3) return;
    const c = l[Math.random() * l.length | 0], t = TALKS[Math.random() * TALKS.length | 0].l, i = Math.random() * t.length | 0, g = (c.lady ? 'folk-f' : 'folk-m') + (i % 2 ? '2' : ''); VOX().aside(g, t[i], { ch: 'far' + (murN = (murN + 1) % 4), far: 1, v: rnd(.1, .17) * clamp(1.2 - gap(c, P) / 60, .4, 1), pan: side(c, P), rate: rnd(.92, 1.06) });
  };
  const tick = (dt, P, folk, night) => {
    if (!T) return; for (const c of folk) if (c.rest > 0) c.rest -= dt;
    if ((wait -= dt) < 0) { wait = rnd(.3, 1.1); if (live.size < 7) seek(P, folk, night); }
    const by = [...live].map(v => [Math.min(gap(v.a, P), gap(v.b, P)) - (v.mine ? 2 : 0), v]).filter(q => q[0] < 17).sort((a, b) => a[0] - b[0]).slice(0, EARS); heard.clear(); by.forEach(q => heard.add(q[1])); near = by[0] ? by[0][1] : null; // the closest few are heard over each other
    murmur(dt, P, folk, night); VOX().settle();
    live.forEach(v => {
      if (gap(v.a, P) > 32 || !v.a.g.visible || !v.b.g.visible || gap(v.a, v.b) > 5) return end(v, 1); [v.a, v.b].forEach(c => { if (c.walk) c.talk = Math.max(c.talk || 0, .3); });
      if (v.mine) VOX().volume(heard.has(v) ? loud(gap(v.c, P)) : 0, v, side(v.c, P)); if ((v.t -= dt) < 0) line(v, P);
    });
    // bubbles keep about the same size on screen near or far, and in first person
    pool.forEach(b => { if (!b.who) return; if (b.left && (b.left -= dt) <= 0) b.left = b.on = 0; b.a = clamp((b.a || 0) + (b.on ? dt * 6 : -dt * 7), 0, 1); const c = b.who, d = gap(c, P); if (!b.on && b.a <= 0 || !c.g.visible) { if (c.bubble === b.s) c.bubble = null; b.who = null; b.s.visible = false; return; } const y = crown(c), k = clamp(K.camD(c.x, y, c.z) / 7 * Math.tan((K.fov ? K.fov() : 44) * .00873) / .404, .3, 2.6); b.s.visible = true; b.s.position.set(c.x, y + .03, c.z); b.s.scale.set(1.6 * k * (.8 + .2 * b.a), 1.6 * H / W * k * (.8 + .2 * b.a), 1); b.s.material.opacity = b.a * clamp((30 - d) / 6, 0, 1); });
  };
  // the player speaks to somebody: they drop their own chat
  const stop = c => { if (c && c.busy) end(c.busy, 1); };
  const says = (c, text, t = 4) => { stop(c); pool.forEach(b => { if (b.who === c) b.on = 0; }); const b = show(c, text); if (b) b.left = t; }; // one line on its own, said to the player
  const call = (c, text, P, rate = 1) => { const v = loud(gap(c, P)); says(c, text, 2.2); if (v > .03) VOX().aside(voiceOf(c), text, { ch: 'call', v: v * .8, pan: side(c, P), rate }); }; // somebody shouts to a friend
  const start = (k, world, folk) => { K = k; T = k.T; live.clear(); heard.clear(); VOX().shush(); used = []; near = null; wait = 1.5; pool.forEach(b => { b.t.dispose(); b.s.material.dispose(); }); pool = Array.from({ length: 11 }, makeBubble); pool.forEach(b => world.add(b.s)); pairs = []; const s = folk.filter(c => c.chat); for (let i = 0; i + 1 < s.length; i += 2) pairs.push([s[i], s[i + 1]]); folk.filter(c => c.walk && !c.npc).forEach((c, i) => { c.tone = (i * 7 >> 2) % 2; }); s.forEach((c, i) => { c.tone = i % 2; c.rest = rnd(0, 5); }); };
  const hum = (dt, P, folk, night) => { if (!T) return; murmur(dt, P, folk, night); VOX().settle(); }; // the city goes on around you while you talk
  const quiet = () => { [...live].forEach(v => end(v, 1)); pool.forEach(b => { b.on = b.a = 0; if (b.who) b.who.bubble = null; b.who = null; b.s.visible = false; }); VOX().shush(); };
  return { quiet, start, tick, hum, stop, says, call, TALKS, MEET, voices: ['folk-m', 'folk-f', 'folk-m2', 'folk-f2'], get live() { return live; }, get pool() { return pool; } };
})();
