// Everyone in Skyloom except the main character: bodies, clothes, hair and faces made in Blender (folk-data.js), shaded like a drawing (cel.js, face.js).
//   FOLK.body(T, o, light)      one geometry with everything this person wears, on the joints below (light: the version for crowds)
//   FOLK.cloth(T)  FOLK.skin(T, o, light)  FOLK.headGeo(T, o, light)  FOLK.tex(T, o, mood, light)
//   A look may name its own clothes: wear: 'ranger' (see WEAR), cut: 'long' (hair), colors: { cape: 0x... }, face: { eyeShape, brow, age, scar, stubble... }
window.FOLK = window.FOLK_DATA && window.CEL && window.FACE && window.heroFace ? (() => {
  const { meta } = FOLK_DATA, S = meta.S, raw = Uint8Array.from(atob(FOLK_DATA.bin), c => c.charCodeAt(0)).buffer; FOLK_DATA.bin = '';
  const JO = ['hp', 'sp', 'hd', 'aL', 'eL', 'aR', 'eR', 'lL', 'kL', 'fL', 'lR', 'kR', 'fR', 'tL', 'tR'];
  const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; h ^= h >>> 13; return Math.imul(h, 0x5bd1e995) >>> 8; };
  const tone = x => [16, 8, 0].reduce((a, s) => a | Math.round(255 * Math.pow((x >> s & 255) / 255, .74)) << s, 0); // the game's skin colours, a little lighter
  const shoulder = o => .150 - (o.lash ? .013 : 0) + .15 * Math.max(-.05, (o.wide || 1) - 1), css = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
  // the clothes. A piece can name the parts of it that are used: 'hipbelt:belt,buckle'
  const HIP = 'hipbelt:belt,buckle,prong,pouch,flap,stud,loop-1,loop1', M = {
    ranger: 'hand_gloved shirt_under trousers_cut belt strap longcoat gloves boots', // long coat over a shirt
    plate: 'hand_gloved tunic sleeve trousers_cut belt hipbelt chestplate pauldron bracers gloves boots',
    guard: 'hand_gloved tunic sleeve trousers_cut belt chestplate halfcape bracers gloves boots',
    scout: 'hand_gloved tunic sleeve trousers_cut belt hipbelt strap_over bracers gloves boots',
    cloak: 'hand tunic sleeve trousers_cut belt halfcape boots',
    tunic: 'hand tunic sleeve trousers_cut belt boots', tunic2: 'hand tunic sleeve trousers_cut belt hipbelt boots',
    vest: 'hand forearm shirt sleeve_rolled vest trousers belt shoes', coat: 'hand shortcoat trousers shoes', gent: 'hand shirt_under trousers_cut belt longcoat boots',
    duel: 'hand_gloved tunic sleeve trousers_cut belt hipbelt strap_over pauldron gloves boots', smith: 'hand_gloved shortcoat trousers_cut halfcape bracers gloves boots',
    apron: 'hand forearm shirt sleeve_rolled vest apron trousers shoes',
    kplate: 'hand_gloved tunic sleeve trousers_cut belt chestplate bracers gloves boots', khide: 'hand_gloved tunic sleeve trousers_cut belt hipbelt chestplate bracers gloves boots', kmail: 'hand_gloved shirt sleeve vest trousers_cut belt hipbelt strap_over bracers gloves boots'
  }, W = {
    sword: 'hands blouse sleeve_full breastplate skirt_short leggings_cut boots_tall belt hipbelt cape cape_collar',
    plate: 'gloves:glove tunic sleeve_slim breastplate pauldron bracers trousers_cut boots_tall belt ' + HIP,
    scout: 'gloves tunic sleeve_slim cape_half cape_collar leggings_cut boots_tall belt ' + HIP,
    mage: 'hands tunic sleeve_full cape hood leggings_cut boots_tall belt',
    kplate: 'gloves:glove tunic sleeve_slim breastplate bracers leggings_cut boots_tall belt', khide: 'gloves:glove tunic sleeve_slim breastplate bracers trousers_cut boots_tall belt ' + HIP, kmail: 'gloves:glove blouse_cut sleeve_full bodice bracers skirt_short leggings_cut boots_tall belt hipbelt',
    maid: 'hands blouse_cut sleeve_roll bodice skirt_long leggings boots_ankle', apron: 'hands blouse_cut sleeve_roll bodice skirt_long leggings boots_ankle apron',
    cloak: 'hands blouse sleeve_full skirt_long leggings boots_ankle belt hipbelt cape hood', travel: 'hands tunic sleeve_slim trousers_cut boots_tall belt ' + HIP,
    teacher: 'hands tunic sleeve_full cape_half cape_collar leggings_cut boots_tall belt hipbelt',
    dress: 'hands tunic sleeve_full skirt_long leggings boots_ankle belt', short: 'hands blouse_cut sleeve_full bodice skirt_short leggings_cut boots_tall'
  };
  const OWN = { wren: 'scout', bram: 'plate', sorrel: 'duel', odile: 'teacher', ilka: 'sword', fenn: 'smith', maren: 'plate', 'cast-aldric': 'guard', 'cast-guard0': 'guard', 'cast-guard1': 'guard', 'cast-hilda': 'plate', 'cast-perrin': 'scout', 'cast-mirelle': 'dress', 'cast-linnet': 'short', 'cast-maud': 'cloak' };
  const wears = o => { const h = hash(o.id), f = !!o.lash, fighter = !!o.weapon || !!o.kit; const own = o.wear || OWN[o.id]; if (own && (f ? W : M)[own]) return own; if (o.apron) return 'apron'; if (o.kit) { const k = o.kit.chest; return k === 'plate' ? 'kplate' : k === 'mail' ? 'kmail' : 'khide'; } if (fighter) return o.pad ? 'plate' : f ? 'sword' : 'ranger'; if (o.pad) return f ? 'plate' : 'scout';
    return f ? ['maid', 'travel', 'cloak', 'short', 'dress', 'maid'][h % 6] : ['vest', 'tunic', 'coat', 'cloak', 'tunic2', 'gent', 'vest'][h % 7]; };
  const CUT = { short: ['short', 'tousle', 'swept', 'shaggy'], tousle: ['tousle'], bob: ['shaggy', 'knot'], tail: ['knot'], bun: ['knot'] }, CUTF = { tail: ['tail'], bun: ['bun', 'braid'], bob: ['bob', 'long', 'wavy', 'twin'], short: ['bob'], tousle: ['wavy'] };
  const cutOf = o => { const l = (o.lash ? CUTF : CUT)[o.style || 'tousle'] || ['tousle']; return o.cut || l[(hash(o.id) >> 3) % l.length]; };
  const SWAP = [0, 1, 2, 5, 6, 3, 4, 10, 11, 12, 7, 8, 9, 14, 13]; // the same piece on the other side
  const bodies = {}, far1 = (k, light) => meta.sets[k + (light ? 1 : 0)] || meta.sets[k + '0'];
  const body = (T, o, light) => {
    const key = o.id + (light ? 1 : 0); if (bodies[key]) return bodies[key];
    const f = !!o.lash, h = hash(o.id), lea = o.leather || [0x5a3826, 0x6b4a33, 0x4a3226, 0x70452c][h % 4], c = new T.Color(), t = new T.Color(), mul = (x, k) => c.set(x).multiplyScalar(k).getHex(), wide = Math.max(-.05, (o.wide || 1) - 1), dx = .15 * wide, w = wears(o), cream = [0xe6dac0, 0xefe6d4, 0xd8ccb0][(h >> 4) % 3], coat = o.coat, second = o.lining || [0x7c2436, 0x2f4a6a, 0x4b5a34, 0x5a3a5e][(h >> 6) % 4];
    const plain = w === 'tunic' || w === 'plate' || w === 'guard' || w === 'scout' || w === 'cloak' && !f || w === 'travel' || w === 'dress' && (h & 1), work = w === 'vest' || w === 'apron' && !f;
    const col = Object.assign({ skin: tone(o.skin), hair: o.hair, coat: work ? cream : coat, sleeve: work || f && !plain ? cream : (h >> 5) % 3 && !o.pad ? (f ? coat : cream) : mul(coat, .72), cream: work ? mul(lea, 1.25) : cream, legs: o.legs, skirt: f && plain ? mul(coat, .8) : second === coat ? o.legs : [second, o.legs, mul(coat, .7)][(h >> 7) % 3], cape: o.lining ? coat : mul(coat, .85), panel: second, lining: second, belt: lea, lea: work ? coat : mul(lea, .9), boot: mul(lea, .82), metal: o.pad > 1 || o.weapon ? 0xaeb8c4 : 0xc2a060, trim: o.trim || (o.kit || {}).trim || 0xc79a4a, lace: 0xd8c8a0 }, o.kit && { metal: o.kit.chest === 'leather' ? o.kit.hide || 0x5a3a2a : o.kit.metal || 0xb8c2cc, panel: o.kit.cape || second, lining: o.kit.cape || second }, !f && (w === 'guard' || w === 'smith' || w === 'cloak') && { lining: mul(coat, .72) }, o.colors);
    if (f && (w === 'sword' || w === 'cloak' || w === 'mage' && 0)) col.coat = coat;
    const P = [], N = [], C = [], TR = [], U = [], KD = [], SI = [], SW = [], I = []; let base = 0;
    const take = (name, on, flip) => { for (const r of far1(name, light) || []) {
      if (on && r.p && !on.includes(r.p)) continue; const p = new Int16Array(raw, r.o[0], r.n * 3), n = new Int8Array(raw, r.o[1], r.n * 3), u = new Uint16Array(raw, r.o[2], r.n * 2), si = new Uint8Array(raw, r.o[3], r.n * 4), sw = new Uint8Array(raw, r.o[4], r.n * 4), ix = new Uint16Array(raw, r.o[5], r.i), hair = name[0] === 'h';
      c.set(col[r.c] === undefined ? 0xff00ff : col[r.c]).convertSRGBToLinear(); t.set(col[r.t || 'trim']).convertSRGBToLinear();
      for (let i = 0; i < r.n; i++) {
        let x = p[i * 3] / S, y = p[i * 3 + 1] / S, z = p[i * 3 + 2] / S;
        if (!hair && wide) { const s = Math.sign(x), up = smooth(.86, 1.02, y); x += s * dx * smooth(0, .15, Math.abs(x)) * up + x * wide * .5 * (1 - up); if (Math.abs(x) < .24) z *= 1 + wide * .8 * smooth(.8, 1, y) * smooth(1.42, 1.25, y); if (wide > .1 && z > 0 && Math.abs(x) < .18) z += (wide - .06) * .35 * Math.exp(-Math.pow((y - 1.03) / .13, 2)) * smooth(0, .08, z); }
        P.push(flip ? -x : x, y, z); N.push((flip ? -1 : 1) * n[i * 3] / 127, n[i * 3 + 1] / 127, n[i * 3 + 2] / 127); C.push(c.r, c.g, c.b); TR.push(t.r, t.g, t.b); U.push(u[i * 2] / 65535, u[i * 2 + 1] / 65535); KD.push(r.k); for (let j = 0; j < 4; j++) { SI.push(flip ? SWAP[si[i * 4 + j]] : si[i * 4 + j]); SW.push(sw[i * 4 + j] / 255); }
      }
      for (let i = 0; i < r.i; i++) I.push(ix[flip && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i] + base); base += r.n;
    } };
    take(f ? 'w/skin' : 'm/neck'); (f ? W : M)[w].split(' ').forEach(e => { let [k, on] = e.split(':'); if (f && o.weapon && (k === 'hands' || k === 'gloves')) k += '_grip'; if (k === 'pauldron' && f && o.pad < 2) on = 'lame0_L,lame1_L,lame2_L,stud_L'; take((f ? 'w/' : 'm/') + k, on && on.split(',')); });
    if (o.kit && o.kit.pads) for (const q of o.kit.pads > 1 ? [0, 1] : [0]) f ? take('w/pauldron', 'lame0_L,lame1_L,lame2_L,stud_L', q) : take('m/pauldron', q && ['pauldron'], q); take('h/' + cutOf(o)); if (o.beard) take('h/' + (o.beard > 1 || o.id.length % 3 === 1 ? 'beard_long' : 'beard'));
    const g = new T.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new T.Float32BufferAttribute(a, n)); A('position', P, 3); A('normal', N, 3); A('color', C, 3); A('trim', TR, 3); A('uv', U, 2); A('kd', KD, 1); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); A('skinWeight', SW, 4); g.setIndex(I); if (window.WALK) WALK.toes(T, g, JO);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.4); g.boundingBox = new T.Box3(new T.Vector3(-1, 0, -1), new T.Vector3(1, 2.2, 1)); g.userData.keep = true;
    return bodies[key] = g;
  };
  // where each joint sat while the body was modelled (arms held out to the side)
  const rest = (T, o) => { const M = (x, y, z, r) => { const m = new T.Matrix4().makeRotationZ(r || 0); m.setPosition(x, y, z); return m; }, X = shoulder(o), out = {}; out.hp = M(0, .9, 0); out.sp = M(0, 1, 0); out.hd = M(0, 1.47, 0); for (const [n, s] of [['L', 1], ['R', -1]]) { out['a' + n] = M(s * X, 1.362, -.012, s * .72); out['e' + n] = out['a' + n].clone().multiply(M(0, -.262, 0)); out['l' + n] = M(s * .088, .9, 0); out['k' + n] = M(s * .088, .49, 0); out['f' + n] = M(s * .088, .085, 0); out['t' + n] = M(s * .088, .028, .1); } return JO.map(n => out[n].invert()); };
  const heads = {}, pics = {};
  // the head: one mesh per sex; lids, brows' skin, mouth and jaw have a place for every mood
  const headGeo = (T, o, light, mood) => { const id = (o.lash ? '1' : '0') + (light ? '1' : '0'), r = meta.heads[id], md = r.m[mood], k = id + (md ? mood : ''); if (heads[k]) return heads[k];
    const g = new T.BufferGeometry(), p = Float32Array.from(new Int16Array(raw, r.o[0], r.n * 3), v => v / S), n = Float32Array.from(new Int8Array(raw, r.o[1], r.n * 3), v => v / 127);
    if (md) { const ix = new Uint16Array(raw, md[1], md[0]), q = new Int16Array(raw, md[2], md[0] * 3), m = new Int8Array(raw, md[3], md[0] * 3), b = headGeo(T, o, light).attributes; ix.forEach((i, j) => { for (let c = 0; c < 3; c++) { p[i * 3 + c] = q[j * 3 + c] / S; n[i * 3 + c] = m[j * 3 + c] / 127; } }); ['uv', 'skinIndex', 'skinWeight'].forEach(a => g.setAttribute(a, b[a])); g.setIndex(headGeo(T, o, light).index); }
    else { g.setAttribute('uv', new T.BufferAttribute(Float32Array.from(new Uint16Array(raw, r.o[2], r.n * 2), v => v / 65535), 2)); g.setAttribute('skinIndex', new T.BufferAttribute(Uint16Array.from(new Uint8Array(raw, r.o[3], r.n * 4)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(Float32Array.from(new Uint8Array(raw, r.o[4], r.n * 4), v => v / 255), 4)); g.setIndex(new T.BufferAttribute(new Uint16Array(raw, r.o[5], r.i), 1)); }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.4); g.boundingBox = new T.Box3(new T.Vector3(-1, 0, -1), new T.Vector3(1, 2.2, 1)); g.userData.keep = true; return heads[k] = g; };
  const MOOD = { open: 'calm', shut: 'shut', hurt: 'shut', happy: 'grin', fierce: 'shout' };
  const faceOf = o => { const h = hash(o.id), grey = [0x9a9088, 0xd9d4c8].includes(o.hair); return Object.assign({ sex: o.lash ? 1 : 0, skin: css(tone(o.skin)), hair: css(o.hair), eye: css(o.eye), eyeShape: o.lash ? h % 3 : 1 + h % 2, brow: (h >> 2) % 3, age: grey ? 'old' : 'adult', stubble: !o.lash && !o.beard && (h >> 5) % 4 === 0 ? .7 : 0, freckles: (h >> 7) % 6 === 0 }, o.face); };
  const moodOf = (o, mood) => { const m = MOOD[mood] || 'calm'; return m === 'calm' && (o.mood || o.weapon || o.kit) ? o.mood || 'stern' : m; };
  const tex = (T, o, mood, light) => { const m = moodOf(o, mood), k = o.id + m, N = light ? 512 : 1024; if (pics[k]) return pics[k]; const cv = document.createElement('canvas'); cv.width = cv.height = N; FACE.paint(cv.getContext('2d'), N, Object.assign(faceOf(o), { mood: m })); const t = new T.CanvasTexture(cv); t.flipY = false; t.encoding = T.sRGBEncoding; t.anisotropy = 16; return pics[k] = t; };
  const skin = (T, o, light) => { const m = FACE.mat(T, { sex: o.lash ? 1 : 0, size: 8, blank: 1 }); m.map.dispose(); m.map = tex(T, o, 'open', light); FACE.mood(m, moodOf(o, 'open')); return m; };
  const feel = (T, o, mood, light, m, meshes) => { m.map = tex(T, o, mood, light); const k = moodOf(o, mood), g = headGeo(T, o, light, k); FACE.mood(m, k); meshes.forEach(q => { q.geometry = g; }); };
  // the two meshes of a head (skin, thin outline), bound to the same joints as the body
  const head = (T, o, light, m) => { const g = headGeo(T, o, light, moodOf(o, 'open')), l = [new T.SkinnedMesh(g, m)]; l[0].castShadow = l[0].receiveShadow = true; if (!light) l.push(new T.SkinnedMesh(g, headLine(T))); return l; };
  let hLine = null; const headLine = T => hLine = hLine || FACE.ink(T, .8, 0xa06a50);
  let sheet = null; const pic = T => { if (sheet) return sheet; sheet = new T.Texture(); sheet.flipY = false; sheet.anisotropy = 16; const i = new Image(); i.onload = () => { sheet.image = i; sheet.needsUpdate = true; }; i.src = PEOPLE_SHEET; return sheet; };
  const cloth = T => CEL.mat(T, { sheet: pic(T), kind: 'all' });
  // the same pieces for the main character, whose own skeleton has a few more joints (hero.js). list: names of pieces, bones: the names of his joints
  const pieces = (T, list, col, bones) => {
    const P = [], N = [], C = [], TR = [], U = [], KD = [], SI = [], SW = [], I = [], c = new T.Color(), t = new T.Color(), at = n => bones.indexOf(n); let base = 0;
    for (const name of list) for (const r of far1(name, 0)) {
      const p = new Int16Array(raw, r.o[0], r.n * 3), n = new Int8Array(raw, r.o[1], r.n * 3), u = new Uint16Array(raw, r.o[2], r.n * 2), si = new Uint8Array(raw, r.o[3], r.n * 4), sw = new Uint8Array(raw, r.o[4], r.n * 4), ix = new Uint16Array(raw, r.o[5], r.i);
      c.set(col[r.c] === undefined ? 0xff00ff : col[r.c]).convertSRGBToLinear(); t.set(col[r.t || 'trim']).convertSRGBToLinear();
      for (let i = 0; i < r.n; i++) {
        const x = p[i * 3] / S, y = p[i * 3 + 1] / S, z = p[i * 3 + 2] / S, w = {}, add = (k, v) => { if (v > .002) w[k] = (w[k] || 0) + v; }, up = smooth(1.06, 1.26, y), along = -(Math.abs(x) - .162) * Math.sin(.72) + (y - 1.362) * Math.cos(.72), hand = smooth(-.488, -.512, along);
        for (let j = 0; j < 4; j++) { const v = sw[i * 4 + j] / 255, k = JO[si[i * 4 + j]]; if (k === 'sp') { add('ch', v * up); add('sp', v * (1 - up)); } else if (k[0] === 'e') { add('h' + k[1], v * hand); add(k, v * (1 - hand)); } else add(k, v); }
        const l = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = l.reduce((a, b) => a + b[1], 0); for (let j = 0; j < 4; j++) { SI.push(l[j] ? at(l[j][0]) : 0); SW.push(l[j] ? l[j][1] / sum : 0); }
        P.push(x, y, z); N.push(n[i * 3] / 127, n[i * 3 + 1] / 127, n[i * 3 + 2] / 127); C.push(c.r, c.g, c.b); TR.push(t.r, t.g, t.b); U.push(u[i * 2] / 65535, u[i * 2 + 1] / 65535); KD.push(r.k);
      }
      for (let i = 0; i < r.i; i++) I.push(ix[i] + base); base += r.n;
    }
    const g = new T.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new T.Float32BufferAttribute(a, n)); A('position', P, 3); A('normal', N, 3); A('color', C, 3); A('trim', TR, 3); A('uv', U, 2); A('kd', KD, 1); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); A('skinWeight', SW, 4); g.setIndex(I); return window.WALK ? WALK.toes(T, g, bones) : g;
  };
  const lines = {}, line = (T, w = 1, c) => lines[w + '/' + c] = lines[w + '/' + c] || CEL.ink(T, w, c);
  return { head, headLine, feel, pieces, cloth, line, body, rest, headGeo, tex, skin, shoulder, joints: JO, HR: meta.HR };
})() : null;
