// What the hero wears and carries, as 3D pieces on his own skeleton. Each item is a file in gear/ that is only downloaded when it is first put on.
//   const G = HERO_GEAR(THREE, h); G.wear('a5', 'w2')   armor and sword by number, as in city.js; a0, null or a missing file keeps the clothes and sword he came with
// Every item is a part of its own in h.parts (a painted mesh and its ink outline), so the first-person view finds the sleeves. h.gear('full') still swaps it all for the look in the picture.
window.HERO_GEAR = (T, h) => {
  const DATA = window.HERO_GEAR_DATA = window.HERO_GEAR_DATA || {}, t1 = h.parts.t1, S = h.blades.S, sword = [...S.children], src = t1.children[0].material, ink = t1.children[1].material, skel = t1.children[0].skeleton, built = {}, coming = {}, body = t1.parent;
  const KEEP = { a1: ['boots', 'patch'], a2: ['boots', 'patch'], a3: [], a4: ['boots', 'patch'], a5: ['collar'], a6: [] }; // what stays on from the level 1 clothes
  const part = (k, g, m) => { const o = new T.Group(); o.visible = false; for (const q of [m, ink]) { const s = new T.SkinnedMesh(g, q); s.frustumCulled = false; s.castShadow = s.receiveShadow = q !== ink; s.bind(skel, new T.Matrix4()); o.add(s); } body.add(o); return h.parts[k] = o; };
  // the level 1 clothes, cut into pieces that can stay on by themselves
  const cut = {}, G0 = t1.children[0].geometry; { const p = G0.attributes.position, ix = G0.index.array, L = { boots: [], patch: [], belt: [], collar: [] }; for (let i = 0; i < ix.length; i += 3) { const y = p.getY(ix[i]); L[y < .3 ? 'boots' : y < .75 ? 'patch' : y < 1.2 ? 'belt' : 'collar'].push(ix[i], ix[i + 1], ix[i + 2]); }
    delete L.belt; for (const k in L) { const g = new T.BufferGeometry(); for (const a in G0.attributes) g.setAttribute(a, G0.attributes[a]); g.setIndex(new T.BufferAttribute(new Uint16Array(L[k]), 1)); cut[k] = part('keep-' + k, g, src); } }
  const fetch1 = k => DATA[k] ? Promise.resolve() : coming[k] || (coming[k] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'gear/' + k + '.js'; s.onload = ok; s.onerror = () => { coming[k] = null; s.remove(); no(new Error('no ' + k)); }; document.head.append(s); }));
  const build = k => { // unpack one item: a painted mesh and its ink outline, skinned for clothes and plain for a sword
    if (built[k]) return built[k]; const D = DATA[k], raw = Uint8Array.from(atob(D.bin), c => c.charCodeAt(0)).buffer, map = new T.Texture(), img = new Image(); map.encoding = T.sRGBEncoding; map.flipY = false; map.anisotropy = 8;
    const ready = new Promise(r => { img.onload = () => { map.image = img; map.needsUpdate = true; r(); }; img.onerror = r; }); img.src = D.tex;
    const mat = new T.MeshToonMaterial({ map, gradientMap: src.gradientMap }); mat.onBeforeCompile = src.onBeforeCompile; mat.color.copy(src.color); if (Array.isArray(h.mats)) h.mats.push(mat);
    const w = k[0] === 'w', e = D.groups[w ? 'sword' : 'body'], g = new T.BufferGeometry(), q = new Uint16Array(raw, e.o[0], e.n * 3), p = new Float32Array(e.n * 3); for (let i = 0; i < p.length; i++) p[i] = q[i] / 65535 * e.s + e.lo[i % 3];
    const at = (nm, A, i, z, u) => g.setAttribute(nm, new T.BufferAttribute(new A(raw, e.o[i], e.n * z), z, u)); g.setAttribute('position', new T.BufferAttribute(p, 3)); at('normal', Int8Array, 1, 3, true); at('uv', Uint16Array, 2, 2, true); if (!w) { at('skinIndex', Uint8Array, 3, 4, false); at('skinWeight', Uint8Array, 4, 4, true); }
    g.setIndex(new T.BufferAttribute(e.n > 65535 ? new Uint32Array(raw, e.o[5], e.i) : new Uint16Array(raw, e.o[5], e.i), 1)); D.bin = D.tex = null; const it = built[k] = { tip: D.tip, ready };
    if (w) it.set = [mat, ink].map(m => { const s = new T.Mesh(g, m); s.castShadow = m !== ink; s.visible = false; S.add(s); return s; }); else it.group = part('wear-' + k, g, mat); return it; };
  const on = { a: null, w: null }, want = { a: null, w: null }, base = h.tips.start.map(o => o.position.y);
  const show = () => { const plain = h.tier !== 'full', A = built[on.a], W = built[on.w]; t1.visible = plain && !A; for (const n in built) if (built[n].group) built[n].group.visible = plain && n === on.a; else built[n].set.forEach(m => { m.visible = n === on.w; });
    for (const n in cut) cut[n].visible = plain && !!A && KEEP[on.a].includes(n); sword.forEach(m => { m.visible = !W; }); h.tips.start.forEach((o, i) => { o.position.y = W && W.tip ? W.tip[i] : base[i]; }); S.userData.look = on.w; };
  const gear0 = h.gear; h.gear = k => { gear0(k); show(); };
  const put = async (s, k) => { want[s] = k; if (k) try { await fetch1(k); await build(k).ready; } catch (e) { if (want[s] === k) want[s] = null; k = null; } if (want[s] === k && on[s] !== k) { on[s] = k; show(); } };
  return { on, wear: (a, w) => Promise.all([put('a', a === 'a0' ? null : a || null), put('w', w || null)]) };
};
