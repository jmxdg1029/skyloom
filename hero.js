// Skyloom's main character. Faces +z, feet at y = 0, about 1.8 units tall.
//   const h = makeHero(THREE, HERO_DATA); await h.ready; scene.add(h.g);
//   h.gear('start' | 'full')   level 1 clothes with the plain sword, or everything in the picture
//   h.face('calm' | 'grin' | 'shout' | 'shut')   h.update(dt, 'stand' | 'ready' | 'run' | 'slash')
//   h.follow(joints, info, dt)   game use: takes over the moves of the game's own jointed body
//   The armour can come later in a file of its own: h.armor(HERO_ARMOR), then h.gear('full')
function makeHero(THREE, DATA) {
  const { meta, tex } = DATA, J = meta.j, packs = [], unpack = D => packs.push({ groups: D.meta.groups, raw: Uint8Array.from(atob(D.bin), c => c.charCodeAt(0)).buffer }), C = J.CHIN, vec = a => new THREE.Vector3(...a), V = (x, y, z) => new THREE.Vector3(x, y, z), waits = [];
  const load = src => { const t = new THREE.Texture(), i = new Image(); t.encoding = THREE.sRGBEncoding; t.flipY = false; t.anisotropy = 8; waits.push(new Promise(r => { i.onload = () => { t.image = i; t.needsUpdate = true; r(); }; })); i.src = src; return t; };
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.flipY = false; t.anisotropy = 8; return t; };

  /* ---------- Face, painted flat and laid on from the front: 5120 px to the metre, chin near the bottom ---------- */
  const faceArt = mood => canvas(1024, 1024, x => {
    const X = m => 512 + m * 5120, Y = m => 1024 - (m + .01) * 5120, P = (...p) => { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 6) x.bezierCurveTo(...p.slice(i, i + 6)); }, ink = '#2a1613', line = '#8a4a36';
    x.fillStyle = '#f3c8a2'; x.fillRect(0, 0, 1024, 1024); x.lineCap = x.lineJoin = 'round';
    let g = x.createLinearGradient(0, Y(.137), 0, Y(.115)); g.addColorStop(0, 'rgba(176,98,76,.75)'); g.addColorStop(.55, 'rgba(196,118,90,.5)'); g.addColorStop(1, 'rgba(196,118,90,0)'); x.fillStyle = g; x.fillRect(0, Y(.18), 1024, Y(.115) - Y(.18)); // shade under the headband
    for (const s of [-1, 1]) { g = x.createRadialGradient(X(s * .044), Y(.062), 4, X(s * .044), Y(.062), 95); g.addColorStop(0, 'rgba(232,112,84,.05)'); g.addColorStop(1, 'rgba(232,112,84,0)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024); g = x.createLinearGradient(X(s * .070), 0, X(s * .092), 0); g.addColorStop(0, 'rgba(190,108,82,0)'); g.addColorStop(1, 'rgba(190,108,82,.55)'); x.fillStyle = g; x.fillRect(s > 0 ? 512 : 0, 0, 512, 1024); }
    const fierce = mood === 'shout', grin = mood === 'grin';
    for (const s of [-1, 1]) {
      x.save(); x.translate(X(s * .0440), Y(.0925)); x.scale(s, 1); // +x now runs to the outer corner
      const h = fierce ? .9 : grin ? .92 : 1;
      if (mood === 'shut') { x.strokeStyle = ink; x.lineWidth = 11; P(-88, 8, -40, 34, 30, 36, 92, 2); x.stroke(); x.lineWidth = 6; P(70, 16, 88, 14, 98, 6, 106, -4); x.stroke(); }
      else {
        x.save(); x.scale(1.10, 1.20 * h);
        const lid = () => { P(-90, 26, -76, -12, -44, -46, 6, -54, 50, -58, 84, -34, 98, 2, 88, 34, 58, 54, 18, 56, -26, 56, -66, 44, -90, 26); x.closePath(); };
        lid(); x.save(); x.clip(); g = x.createLinearGradient(0, -56, 0, 20); g.addColorStop(0, '#b9a6a8'); g.addColorStop(.6, '#fffaf4'); x.fillStyle = g; x.fillRect(-120, -80, 240, 160);
        const cx = -2, cy = -1; g = x.createLinearGradient(0, -56, 0, 56); g.addColorStop(0, '#2f1809'); g.addColorStop(.45, '#85500f'); g.addColorStop(1, '#dc9a2c'); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, 47, 56, 0, 0, 7); x.fill(); x.lineWidth = 9; x.strokeStyle = '#2c160b'; x.stroke();
        x.lineWidth = 3; x.strokeStyle = 'rgba(255,214,120,.75)'; for (let i = 0; i < 9; i++) { const a = .35 + i * .305; x.beginPath(); x.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 31); x.lineTo(cx + Math.cos(a) * 39, cy + Math.sin(a) * 47); x.stroke(); }
        x.fillStyle = '#25120b'; x.beginPath(); x.ellipse(cx, cy - 2, 19, 25, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(40,18,14,.38)'; x.fillRect(-120, -80, 240, 46);
        x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx - 17 * s, -24, 12, 14, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(cx + 19 * s, 24, 6, 7, 0, 0, 7); x.fill(); x.restore();
        x.fillStyle = ink; P(-98, 34, -86, -18, -50, -62, 4, -72, 52, -76, 88, -54, 104, -22, 108, -12, 109, -4, 108, 4, 106, 8, 102, 10, 98, 10, 92, -18, 60, -46, 14, -48, -34, -46, -70, -12, -98, 34); x.fill(); // upper lash
        x.strokeStyle = ink; x.lineWidth = 3.5; x.globalAlpha = .7; P(94, 20, 80, 42, 50, 58, 14, 59); x.stroke(); x.lineWidth = 3; x.globalAlpha = .55; P(14, 59, -18, 60, -46, 54, -66, 44); x.stroke(); x.strokeStyle = line; x.lineWidth = 5; x.globalAlpha = .8; P(-66, -62, -30, -90, 40, -98, 92, -62); x.stroke(); x.restore();
      }
      // brow: heavy near the nose, tapering out and up
      const b = fierce ? [44, -34] : grin ? [26, -30] : mood === 'shut' ? [10, -14] : s < 0 ? [16, -24] : [20, -30], by = -106;
      x.fillStyle = '#3a2119'; P(-116, by + 2 + b[0], -70, by - 18 + b[0] * .5, 10, by - 42 + b[1] * .8, 130, by - 8 + b[1] * .55, 64, by - 8 + b[1] * .5, -20, by + 12 + b[0] * .3, -106, by + 42 + b[0], -117, by + 36 + b[0], -120, by + 16 + b[0], -116, by + 2 + b[0]); x.fill();
      if (fierce) { x.strokeStyle = line; x.lineWidth = 6; x.globalAlpha = .7; P(-150, -96, -142, -74, -140, -56, -146, -36); x.stroke(); P(-96, 100, -60, 120, -20, 120, 16, 110); x.stroke(); x.globalAlpha = 1; }
      x.restore();
    }
    // nose: the light does the modelling, so only the nostrils are drawn
    x.fillStyle = 'rgba(110,48,38,.7)'; for (const q of [-1, 1]) { x.beginPath(); x.ellipse(X(q * .0040), Y(.0560), 9, 4, q * -.35, 0, 7); x.fill(); }
    if (!fierce && !grin) { // closed lips: a faint warm tint that fades out, no hard edge
      x.save(); x.translate(X(0), Y(.0325)); x.scale(1, .42); g = x.createRadialGradient(0, 0, 8, 0, 0, 74); g.addColorStop(0, 'rgba(190,96,78,.20)'); g.addColorStop(.6, 'rgba(190,96,78,.11)'); g.addColorStop(1, 'rgba(206,96,82,0)'); x.fillStyle = g; x.fillRect(-90, -90, 180, 180); x.restore();
    }
    // mouth
    x.lineWidth = 8; x.strokeStyle = '#6e2d24';
    const mouth = (pts, teeth) => { P(...pts); x.closePath(); x.save(); x.clip(); x.fillStyle = '#7c2a28'; x.fillRect(300, 600, 424, 424); if (teeth) teeth(); x.restore(); P(...pts); x.closePath(); x.stroke(); };
    if (grin) { mouth([X(-.0225), Y(.0385), X(-.010), Y(.0335), X(.012), Y(.0345), X(.0255), Y(.0435), X(.0245), Y(.030), X(.014), Y(.0215), X(.002), Y(.0215), X(-.011), Y(.0215), X(-.020), Y(.029), X(-.0225), Y(.0385)], () => { x.fillStyle = '#fffdf8'; x.fillRect(300, 600, 424, 424); x.strokeStyle = 'rgba(150,110,100,.6)'; x.lineWidth = 4; P(X(-.022), Y(.0290), X(-.006), Y(.0265), X(.012), Y(.0275), X(.025), Y(.034)); x.stroke(); x.strokeStyle = '#6e2d24'; x.lineWidth = 8; }); }
    else if (fierce) { mouth([X(-.0175), Y(.0395), X(-.008), Y(.0445), X(.008), Y(.0445), X(.0175), Y(.0395), X(.0215), Y(.024), X(.013), Y(.0125), X(0), Y(.0125), X(-.013), Y(.0125), X(-.0215), Y(.024), X(-.0175), Y(.0395)], () => { x.fillStyle = '#d9726a'; x.beginPath(); x.ellipse(512, Y(.0145), 66, 36, 0, 0, 7); x.fill(); x.fillStyle = '#fffdf8'; P(X(-.021), Y(.050), X(-.02), Y(.0345), X(.02), Y(.0345), X(.021), Y(.050)); x.fill(); x.fillRect(X(-.012), Y(.0148), 123, 30); }); }
    else { // one soft line, thickest in the middle, both corners lifted a little
      x.fillStyle = '#7a3529'; P(X(-.0142), Y(.0349), X(-.0095), Y(.0329), X(-.0040), Y(.0326), X(0), Y(.0330), X(.0040), Y(.0326), X(.0098), Y(.0330), X(.0150), Y(.0354), X(.0100), Y(.0319), X(.0045), Y(.0312), X(0), Y(.0315), X(-.0045), Y(.0312), X(-.0097), Y(.0318), X(-.0142), Y(.0349)); x.fill();
      for (const q of [-1, 1]) { g = x.createRadialGradient(X(q * .0152), Y(.0350), 1, X(q * .0152), Y(.0350), 15); g.addColorStop(0, 'rgba(150,72,54,.22)'); g.addColorStop(1, 'rgba(150,72,54,0)'); x.fillStyle = g; x.fillRect(X(q * .0152) - 16, Y(.0350) - 16, 32, 32); }
    }
    if (fierce || grin) { x.strokeStyle = line; x.globalAlpha = .18; x.lineWidth = 6; const ly = fierce ? .0065 : .0145; P(X(-.005), Y(ly), X(-.002), Y(ly - .0015), X(.003), Y(ly - .0015), X(.006), Y(ly)); x.stroke(); x.globalAlpha = 1; }
  });
  const faces = {}, faceTex = k => faces[k] || (faces[k] = faceArt(k));
  // hair: eight locks side by side, root at the top, tip at the bottom
  const hairMap = canvas(1024, 512, x => {
    let sd = 7; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 8; k++) { const x0 = k * 128, g = x.createLinearGradient(0, 0, 0, 512); [[0, '#33201a'], [.25, '#4c3126'], [.5, '#573729'], [.8, '#40281f'], [1, '#301d17']].forEach(a => g.addColorStop(...a)); x.fillStyle = g; x.fillRect(x0, 0, 128, 512); x.save(); x.beginPath(); x.rect(x0, 0, 128, 512); x.clip();
      x.fillStyle = 'rgba(38,20,16,.55)'; x.beginPath(); x.moveTo(x0 + 64, 0); x.lineTo(x0 + 128, 0); x.lineTo(x0 + 128, 512); x.lineTo(x0 + 64, 512); x.fill(); // underside of the lock
      for (let i = 0; i < 10; i++) { const a = x0 + r() * 128, w = 1.5 + r() * 3; x.strokeStyle = i % 3 ? `rgba(34,18,14,${.35 + r() * .4})` : `rgba(140,92,64,${.25 + r() * .3})`; x.lineWidth = w; x.beginPath(); x.moveTo(a, -5); x.quadraticCurveTo(a + (r() - .5) * 14, 256, a + (r() - .5) * 8, 520); x.stroke(); }
      for (let i = 0; i < 9; i++) { const a = x0 + 6 + i * 6.4 + r() * 3, t = 150 + r() * 60 + Math.abs(i - 4) * 9, l = 46 + r() * 70; x.fillStyle = `rgba(${188 + r() * 24 | 0},${132 + r() * 16 | 0},92,${.16 + r() * .26})`; x.beginPath(); x.moveTo(a, t); x.lineTo(a + 3.4, t + l * .45); x.lineTo(a, t + l); x.lineTo(a - 3.4, t + l * .45); x.fill(); } // sheen
      x.restore(); }
  });

  /* ---------- Materials ---------- */
  const ramp = new THREE.DataTexture(new Uint8Array([120, 138, 190, 244, 255, 255]), 6, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true;
  const glow = { value: 1 }, paint = (map, side) => { const m = new THREE.MeshToonMaterial({ map, gradientMap: ramp, side: side || THREE.FrontSide }); m.onBeforeCompile = s => { s.uniforms.uGlow = glow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <output_fragment>', 'float hot = smoothstep(.34, .6, diffuseColor.b - diffuseColor.r); outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.25, hot * uGlow); float rl = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.); outgoingLight += diffuseColor.rgb * rl * .22;\n#include <output_fragment>'); }; return m; };
  const mats = { head: paint(faceTex('calm')), hair: paint(hairMap), t0: paint(load(tex.t0)), t1: paint(load(tex.t1)), }; mats.starter = mats.t1; // the skin is lit smoothly, not in cartoon steps: a wide soft falloff that turns warm in the shade, painted shadows wrapped round the head, and a sheen
  { const m = mats.head, base = m.onBeforeCompile, relief = load(tex.face), n = 32, r2 = new THREE.DataTexture(new Uint8Array(Array.from({ length: n }, (_, i) => { const a = Math.max(0, i / (n - 1) * 2 - 1 + .25) / 1.25; return 255 * (.30 + .70 * Math.pow(a, .8)); })), n, 1, THREE.RedFormat); relief.encoding = THREE.LinearEncoding; relief.wrapS = THREE.RepeatWrapping; r2.minFilter = r2.magFilter = THREE.LinearFilter; r2.needsUpdate = true; m.gradientMap = r2;
    m.onBeforeCompile = s => { base(s); s.uniforms.relief = { value: relief }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D relief; varying vec3 vRest;').replace('#include <map_fragment>', `#include <map_fragment>
        float skin = smoothstep(.12, .3, diffuseColor.r) * smoothstep(.95, .7, diffuseColor.b); vec3 rel = textureLod(relief, vec2(atan(vRest.x, vRest.z + .01) / 6.2831853 + .5, (${(C + .2).toFixed(4)} - vRest.y) / .212), 0.).rgb; diffuseColor.rgb *= mix(mix(vec3(1.), rel, .6), rel, skin) * vec3(1.20, 1.17, 1.15);`)
        .replace('float hot =', `float lum = dot(outgoingLight, vec3(.33)) / max(dot(diffuseColor.rgb, vec3(.33)), .001); outgoingLight *= mix(vec3(1.04, .90, .84), vec3(1.), smoothstep(.35, 1., lum));
        #if NUM_DIR_LIGHTS > 0
          vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition)); float nh = max(dot(normal, hv), 0.); outgoingLight += (vec3(1., .86, .74) * pow(nh, 22.) * .10 + vec3(1.) * pow(nh, 90.) * .10) * rel.g;
        #endif
        float hot =`); }; m.customProgramCacheKey = () => 'heroface'; }
  const inkMat = new THREE.MeshBasicMaterial({ color: 0x1d1013, side: THREE.BackSide }); inkMat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'float od = -(modelViewMatrix * vec4(transformed, 1.)).z; transformed += normalize(objectNormal) * clamp(od * .00062, .0009, .0075);\n#include <project_vertex>').replace('#include <begin_vertex>', 'vec3 transformed = position;\n#ifndef USE_SKINNING\nvec3 objectNormal = normal;\n#endif').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>'); };

  /* ---------- Geometry and skeleton ---------- */
  unpack(DATA); const geo = k => { const { groups, raw } = packs.find(q => q.groups[k]), e = groups[k], n = e.n, o = e.o, g = new THREE.BufferGeometry(), q = new Uint16Array(raw, o[0], n * 3), p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = q[i] / 65535 * e.s + e.lo[i % 3]; const at = (name, A, i, sz, nm) => g.setAttribute(name, new THREE.BufferAttribute(new A(raw, o[i], n * sz), sz, nm)); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); at('normal', Int8Array, 1, 3, true); at('uv', Uint16Array, 2, 2, true); at('skinIndex', Uint8Array, 3, 4, false); at('skinWeight', Uint8Array, 4, 4, true); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(raw, o[5], e.i) : new Uint16Array(raw, o[5], e.i), 1)); return g; };
  const B = {}, up = { sp: 'hp', ch: 'sp', hd: 'ch', cmp: 'hp' }, rest = { hp: [0, .93, 0], sp: [0, 1.03, 0], ch: [0, 1.2, 0], hd: [0, 1.47, -.012], cmp: J.CMP };
  for (const s of 'LR') { const m = s === 'L' ? 1 : -1, f = a => [a[0] * m, a[1], a[2]]; rest['l' + s] = f(J.HIP); rest['k' + s] = f(J.KNEE); rest['f' + s] = f(J.ANK); Object.assign(up, { ['a' + s]: 'ch', ['e' + s]: 'a' + s, ['h' + s]: 'e' + s, ['l' + s]: 'hp', ['k' + s]: 'l' + s, ['f' + s]: 'k' + s }); rest['a' + s] = f(J.SH); }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { rest[`c${i}${j}`] = [(i - 1) * (.13 + .025 * j), 1.40 - .18 * j, -.10 - (j ? .055 + .012 * j : 0)]; up[`c${i}${j}`] = j ? `c${i}${j - 1}` : 'ch'; }
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { rest[`r${i}${j}`] = J.RIB[i][j]; up[`r${i}${j}`] = j ? `r${i}${j - 1}` : 'hd'; }
  J.BONES.forEach(k => { B[k] = new THREE.Bone(); B[k].name = k; }); J.BONES.forEach(k => { if (k[0] === 'e' || (k[0] === 'h' && k !== 'hp' && k !== 'hd')) B[k].position.set(0, k[0] === 'e' ? J.EY : J.WY - J.EY, 0); else { const p = vec(rest[k]); if (up[k]) p.sub(vec(rest[up[k]])); B[k].position.copy(p); } if (up[k]) B[up[k]].add(B[k]); B[k].userData.p = B[k].position.clone(); });
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b); b.add(B.hp); B.aL.rotation.z = J.ARM; B.aR.rotation.z = -J.ARM; B.hp.updateMatrixWorld(true); const skel = new THREE.Skeleton(J.BONES.map(k => B[k]));
  const parts = {}, skin = k => { const ge = geo(k), o = new THREE.Group(); for (const m of [mats[k], inkMat]) { const s = new THREE.SkinnedMesh(ge, m); s.frustumCulled = false; s.castShadow = m !== inkMat; s.receiveShadow = m !== inkMat && k !== 'head' && k !== 'hair'; o.add(s); s.bind(skel, new THREE.Matrix4()); } parts[k] = o; b.add(o); }; ['head', 'hair', 't0', 't1'].forEach(skin);
  const hold = {}, blades = {}; for (const s of 'LR') { const o = new THREE.Group(); o.position.set(J.G[0] * (s === 'L' ? 1 : -1), J.G[1] - J.WY, J.G[2]); o.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2)); B['h' + s].add(o); hold[s] = o; }
  const strip = k => { const e = geo(k); e.deleteAttribute('skinIndex'); e.deleteAttribute('skinWeight'); return e; }, weapon = (k, ge) => { const o = new THREE.Group(); for (const m of [mats[k], inkMat]) { const s = new THREE.Mesh(ge, m); s.castShadow = m !== inkMat; o.add(s); } return o; }, sg = strip('starter'); blades.S = weapon('starter', sg); hold.R.add(blades.S);
  const tips = {}; for (const [k, lo, hi] of [['start', .2, .74], ['full', .3, .985]]) { tips[k] = [lo, hi].map(y => { const q = new THREE.Object3D(); q.position.y = y; hold.R.add(q); return q; }); }
  let toned = [1, 1]; const armor = D => { if (parts.t2) return; if (D.meta.groups !== meta.groups) unpack(D); mats.t2 = mats.rune = paint(load(D.tex.t2)); mats.t2.color.setScalar(toned[0]); skin('t2'); const rg = strip('rune'); blades.L = weapon('rune', rg); blades.R = weapon('rune', rg); hold.L.add(blades.L); hold.R.add(blades.R); };
  if (meta.groups.t2) armor(DATA);

  /* ---------- Poses. Turns are [x, y, z] per bone; hands are placed by target: at (chest space), elbow hint, blade direction ---------- */
  const P = {
    standfull: { hp: [0, .10, .03], sp: [.0, .02, -.03], ch: [-.03, .06, -.02], hd: [.02, -.22, .05], lR: [.02, -.28, -.15], kR: [.06, 0, 0], fR: [0, 0, .12], lL: [-.12, .24, .15], kL: [.20, 0, 0], fL: [0, 0, -.12], R: { at: [-.315, 1.385, .13], el: [-.6, -1, -.1], bl: [.90, .30, -.40] }, L: { at: [.335, .905, .10], el: [.5, -.2, -1], bl: [-.80, -.46, .40] } },
    standstart: { hp: [0, .08, .03], sp: [0, 0, -.03], ch: [-.03, .04, -.01], hd: [.02, -.14, .04], lR: [.02, -.24, -.11], kR: [.05, 0, 0], fR: [0, 0, .08], lL: [-.10, .22, .11], kL: [.17, 0, 0], fL: [0, 0, -.09], R: { at: [-.30, .86, .07], el: [-.4, 0, -1], bl: [-.22, -.62, .74] }, L: { at: [.27, .85, .06], el: [.5, 0, -1], bl: [-.15, -.2, 1] } },
    readyfull: { hp: [.10, -.5, 0], sp: [.14, .1, 0], ch: [.12, .10, 0], hd: [-.22, .30, 0], lR: [.42, -.35, -.22], kR: [.62, 0, 0], fR: [0, 0, .16], lL: [-.95, .35, .20], kL: [.98, 0, 0], fL: [0, 0, -.14], R: { at: [-.27, 1.12, .24], el: [-1, -.6, -.3], bl: [.10, .72, .69] }, L: { at: [.20, 1.02, .34], el: [1, -.5, -.2], bl: [-.62, .30, .72] } },
    readystart: { hp: [.10, -.5, 0], sp: [.14, .1, 0], ch: [.12, .10, 0], hd: [-.22, .30, 0], lR: [.42, -.35, -.22], kR: [.62, 0, 0], fR: [0, 0, .16], lL: [-.95, .35, .20], kL: [.98, 0, 0], fL: [0, 0, -.14], R: { at: [-.10, 1.10, .32], el: [-1, -.6, -.2], bl: [.12, .70, .70] }, L: { at: [.27, 1.16, .20], el: [1, -.8, -.3], bl: [-.6, .5, .6] } },
    back: { hp: [.02, -.55, 0], sp: [0, -.15, 0], ch: [-.05, -.35, 0], hd: [-.05, .85, 0], lR: [.10, -.35, -.18], kR: [.62, 0, 0], fR: [0, 0, .12], lL: [-.62, .30, .16], kL: [.66, 0, 0], fL: [0, 0, -.12], R: { at: [-.27, 1.52, -.02], el: [-1, .2, -.3], bl: [-.25, .62, -.74] }, L: { at: [.18, 1.12, .32], el: [1, -.5, 0], bl: [-.5, .4, .76] } },
    cut: { hp: [.16, .35, 0], sp: [.20, .20, 0], ch: [.18, .35, 0], hd: [-.30, -.60, 0], lR: [.52, -.20, -.12], kR: [.42, 0, 0], fR: [0, 0, .1], lL: [-1.02, .15, .12], kL: [1.0, 0, 0], fL: [0, 0, -.1], R: { at: [.08, 1.06, .40], el: [-1, -.6, 0], bl: [.62, -.42, .66] }, L: { at: [.31, 1.10, .02], el: [.8, -.4, -1], bl: [.35, .25, .9] } }
  };
  const LIMB = ['hp', 'sp', 'ch', 'hd', 'aL', 'eL', 'hL', 'aR', 'eR', 'hR', 'lL', 'kL', 'fL', 'lR', 'kR', 'fR'], E = new THREE.Euler(), Q = () => new THREE.Quaternion(), M = new THREE.Matrix4();
  const basis = (y, z) => { const x = V(0, 0, 0).crossVectors(y, z).normalize(), z2 = V(0, 0, 0).crossVectors(x, y); return Q().setFromRotationMatrix(M.makeBasis(x, y, z2)); };
  const reach = (out, s, h) => { // two-bone reach, then turn the wrist so the grip lines up with the blade
    const S = vec(rest['a' + s]), T = vec(h.at), a = -J.EY, w = J.EY - J.WY, b2 = w + .067, d = T.clone().sub(S), L = Math.min(d.length(), a + b2 - .004); d.normalize(); const ca = (a * a + L * L - b2 * b2) / (2 * a * L), pole = vec(h.el); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const u = d.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - ca * ca))), el = S.clone().addScaledVector(u, a), f = S.clone().addScaledVector(d, L).sub(el).normalize(), bend = Math.acos(Math.max(-1, Math.min(1, u.dot(f)))), fz = f.clone().addScaledVector(u, -f.dot(u)); if (fz.lengthSq() < 1e-5) fz.set(0, 0, 1); fz.normalize();
    const qa = basis(u.clone().negate(), fz), qf = qa.clone().multiply(Q().setFromAxisAngle(V(1, 0, 0), -bend)), bl = vec(h.bl).normalize(), hy = f.clone().negate(); hy.addScaledVector(bl, -hy.dot(bl) * .9).normalize(); const zz = bl.clone().addScaledVector(hy, -bl.dot(hy)).normalize(), qh = basis(hy, zz);
    const rel = qf.clone().invert().multiply(qh); let tw = 2 * Math.atan2(rel.y, rel.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI; const qe = Q().setFromAxisAngle(V(1, 0, 0), -bend).multiply(Q().setFromAxisAngle(V(0, 1, 0), tw * .6));
    out['a' + s] = qa; out['e' + s] = qe; out['h' + s] = qa.clone().multiply(qe).invert().multiply(qh);
  };
  const solved = {}, solve = n => solved[n] || (solved[n] = (() => { const p = P[n], o = {}; for (const k of LIMB) o[k] = Q().setFromEuler(E.set(...(p[k] || [0, 0, 0]), 'YXZ')); reach(o, 'R', p.R); reach(o, 'L', p.L); return o; })());
  const run = (ph, full) => { const o = {}, s = Math.sin(ph), k = Math.cos(ph), q = (n, ...e) => o[n] = Q().setFromEuler(E.set(...e, 'YXZ')); q('hp', .16, -s * .16, 0); q('sp', .10, s * .14, 0); q('ch', .06, s * .22, 0); q('hd', -.26, -s * .16, 0); q('lR', -s * .85 - .28, 0, -.03); q('kR', .25 + 1.35 * Math.max(0, k), 0, 0); q('lL', s * .85 - .28, 0, .03); q('kL', .25 + 1.35 * Math.max(0, -k), 0, 0); q('fR', .1, 0, 0); q('fL', .1, 0, 0); q('aR', s * .75 + .25, 0, -.24); q('eR', -1.1, 0, 0); q('hR', full ? -.2 : -.1, .3, 0); q('aL', -s * .75 + .25, 0, .26); q('eL', -1.1, 0, 0); q('hL', -.2, -.3, 0); o.bob = Math.abs(k) * .05; return o; };
  let tier = 'full', mood = 'calm', t = 0, cur = null, wind = 0, lift = 0, act = '', ta = 0, forced = null; const ground = V(0, 0, 0), qq = Q(), ql = Q();
  // the lower foot stands on the floor and both soles lie flat
  const plant = (flat, bob) => { let lo = 9; for (const s of 'LR') { qq.copy(B.hp.quaternion).multiply(B['l' + s].quaternion).multiply(B['k' + s].quaternion); if (flat > 0) { E.setFromQuaternion(qq, 'YXZ'); ql.setFromEuler(E.set(0, E.y, 0, 'YXZ')); B['f' + s].quaternion.slerp(qq.clone().invert().multiply(ql), flat); } ground.set(0, 0, 0); for (const k of ['k', 'l']) ground.add(B[(k === 'k' ? 'f' : 'k') + s].position).applyQuaternion(B[k + s].quaternion); ground.add(B['l' + s].position).applyQuaternion(B.hp.quaternion); lo = Math.min(lo, ground.y); } B.hp.position.y = J.ANK[1] - lo + (bob || 0); };
  const cloth = dt => { // cape, headband tails and compass trail behind the movement
    const w = act === 'run' ? 1 : act === 'slash' ? .45 : act === 'ready' ? .28 : .10; wind += (w - wind) * Math.min(1, dt * 4); const lean = 2 * Math.asin(Math.max(-1, Math.min(1, B.hp.quaternion.x))) + 2 * B.sp.quaternion.x + 2 * B.ch.quaternion.x, sp = 2.2 + wind * 5;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { const f = Math.sin(t * sp - j * .95 + i * 1.3), k = j ? .5 + j * .12 : .4; B[`c${i}${j}`].rotation.set((j ? 0 : -lean * .55 + .07) + wind * (j ? .11 : .34) + f * (.03 + .13 * wind) * k, 0, (j ? .055 : .15) - wind * .02 + Math.sin(t * sp * .7 - j * .8) * (.018 + .05 * wind) * k); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { const f = Math.sin(t * (sp + 1) - j * 1.1 + i * 2), q = B[`r${i}${j}`]; q.rotation.set(f * (.05 + .12 * wind) + (j ? 0 : wind * .35), (j ? .05 : .1) + f * (.05 + .1 * wind) + (j ? 0 : wind * .7), (j ? -.06 : 0) * (1 - wind) + (i ? .12 : .02) * wind); }
    B.cmp.rotation.set(-lean * .8 + Math.sin(t * 2.3) * .03 - wind * .25, 0, Math.sin(t * 1.9) * .05 * (1 + wind * 3));
  };
  const show = o => { for (const k of LIMB) B[k].quaternion.copy(o[k]); }, blend = (a, c, u) => { const o = {}; for (const k of LIMB) o[k] = a[k].clone().slerp(c[k], u); return o; }, ez = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const feel = k => { if (k !== mood) { mood = k; mats.head.map = faceTex(k); } };
  /* ---------- In the game: standing, readiness and running are his own; every other move is copied from the game's jointed body ---------- */
  let mix = 0, tilt = 0, slow = null, flat0 = 1; const I = Q();
  const HOLD = hold.R.quaternion.clone(), grip = (qa, qe, bl) => { // point the blade along bl (chest space): the wrist bends up to 50 degrees, part of the turn comes from the forearm, and the handle tilts in the fist for the rest
    const qf = qa.clone().multiply(qe), f = V(0, -1, 0).applyQuaternion(qf), p = bl.clone().addScaledVector(f, -bl.dot(f)); if (p.lengthSq() < .003) p.set(0, 1, .2).addScaledVector(f, -f.y - .2 * f.z); p.normalize();
    const th = Math.atan2(bl.dot(p), bl.dot(f)), t2 = Math.max(.7, Math.min(2.44, th)), c = Math.cos(t2), n = Math.sin(t2), zz = f.clone().multiplyScalar(c).addScaledVector(p, n), hy = f.clone().multiplyScalar(-n).addScaledVector(p, c), qh = basis(hy, zz);
    const rel = qf.clone().invert().multiply(qh); let tw = 2 * Math.atan2(rel.y, rel.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI; const e2 = qe.clone().multiply(Q().setFromAxisAngle(V(0, 1, 0), tw * .6)); return [e2, qa.clone().multiply(e2).invert().multiply(qh), t2 - th];
  };
  // j: the game's joints. i: { ph, r, cb, move, fly, bend, mood, time, look, lean, flinch, jump, body }
  function follow(j, i, dt) {
    t = i.time; const own = blend(blend(solve('stand' + tier), solve('ready' + tier), i.cb), run(i.ph, tier === 'full'), i.r); slow = slow && dt ? blend(slow, own, 1 - Math.exp(-(i.r > .5 ? 24 : 12) * dt)) : own;
    mix += ((i.move ? 1 : 0) - mix) * (dt ? 1 - Math.exp(-(i.move ? 38 : 11) * dt) : 1); let o = slow;
    if (mix > .003) {
      const c = {}; for (const k of ['hp', 'hd', 'aL', 'eL', 'aR', 'eR', 'lL', 'kL', 'lR', 'kR']) c[k] = j[k].quaternion.clone(); c.sp = I.clone().slerp(j.sp.quaternion, .5); c.ch = c.sp.clone(); c.fL = I.clone(); c.fR = I.clone(); c.hL = I.clone();
      const bl = V(0, -1, 0).applyQuaternion(j.wp.quaternion).applyQuaternion(c.eR).applyQuaternion(c.aR); [c.eR, c.hR, tilt] = grip(c.aR, c.eR, bl);
      if (i.back) c['k' + i.back].slerp(I, .5); if (i.roll) { ql.setFromAxisAngle(V(1, 0, 0), .35 * Math.sin(i.roll * Math.PI)); c.sp.multiply(ql); c.ch.multiply(ql); c.hd.multiply(ql); }
      o = blend(slow, c, mix);
    }
    hold.R.quaternion.setFromAxisAngle(V(1, 0, 0), tilt * mix).multiply(HOLD); show(o); const k = 1 - mix, br = Math.sin(t * 1.9) * (1 - i.r), turn = (n, x, y, z) => B[n].quaternion.multiply(ql.setFromEuler(E.set(x, y, z, 'YXZ')));
    turn('ch', br * .014 * k - .38 * i.flinch * k, 0, 0); turn('hd', -br * .012 * k - .28 * i.flinch * k, (i.look * (1 - i.r * .4) + Math.sin(t * .55) * .18 * (1 - i.r) * (1 - i.cb)) * k, 0); if (i.flinch > .01) { turn('aL', 0, 0, .5 * i.flinch * k); turn('kL', .3 * i.flinch * k, 0, 0); turn('kR', .25 * i.flinch * k, 0, 0); }
    flat0 = i.fly ? 0 : 1 - .65 * i.r; plant(flat0, Math.abs(Math.cos(i.ph)) * .05 * i.r + i.jump); if (i.fly) B.hp.position.y = .93;
    b.rotation.set(0, 0, -i.lean); b.position.set(0, 0, 0); if (i.body) { b.rotation.copy(i.body.rotation); b.position.copy(i.body.position); if (i.roll) { const C = V(0, 1.12, .20), up = Math.sin(i.roll * Math.PI); b.position.copy(C).applyEuler(b.rotation).negate(); b.position.y += 1.0 - .50 * Math.sqrt(up); b.position.z += C.z; } } // roll around the middle of the curled body
    act = i.r > .5 || i.fly ? 'run' : i.move ? 'slash' : i.cb > .5 ? 'ready' : 'stand'; cloth(dt); glow.value = .9 + .1 * Math.sin(t * 2.6); feel(forced || i.mood || (t % 4.1 < .12 ? 'shut' : 'calm'));
  }
  const api = { g, b, mats: [...new Set(Object.values(mats))], bones: B, blades, parts, glow, P, solved, ready: Promise.all(waits), follow, get tier() { return tier; },
    armor, tips, gear(k) { if (!parts.t2) k = 'start'; tier = k; parts.t1.visible = blades.S.visible = k !== 'full'; if (parts.t2) parts.t2.visible = blades.L.visible = blades.R.visible = k === 'full'; cur = null; }, face(k) { forced = k; },
    tone(k, f = k) { toned = [k, f]; for (const n in mats) mats[n].color.setScalar(n === 'head' ? f : k); }, // darken to suit a bright scene
    update(dt, a = 'stand', at) {
      t = at === undefined ? t + dt : at; if (a !== act) { act = a; ta = t; } const u = t - ta; let o, flat = 1, bob = 0, m = 'calm';
      if (a === 'run') { o = run(t * 9.5, tier === 'full'); bob = o.bob; flat = .35; } else if (a === 'slash') { const c = u % 1.9, bk = solve('back'), ct = solve('cut'), rd = solve('ready' + tier); o = c < .55 ? blend(rd, bk, ez(c / .5)) : c < .72 ? blend(bk, ct, ez((c - .55) / .15)) : c < 1.15 ? ct : blend(ct, rd, ez((c - 1.15) / .5)); m = c > .5 && c < 1.2 ? 'shout' : 'calm'; } else o = solve(a + tier);
      if (cur && dt) { o = blend(cur, o, a === 'slash' ? 1 - Math.exp(-40 * dt) : 1 - Math.exp(-12 * dt)); } cur = o; show(o); const br = Math.sin(t * 1.9); if (a !== 'run') { ql.setFromAxisAngle(V(1, 0, 0), br * .012); B.ch.quaternion.multiply(ql); ql.setFromAxisAngle(V(1, 0, 0), -br * .012); B.hd.quaternion.multiply(ql); }
      plant(flat, bob); cloth(dt || 1); glow.value = .9 + .1 * Math.sin(t * 2.6); feel(forced || ((t % 4.1) < .12 && a !== 'slash' ? 'shut' : m));
    } };
  api.gear('full'); api.update(0, 'stand', 1); return api;
}
