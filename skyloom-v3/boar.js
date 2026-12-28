'use strict';
// The boar: a sculpted, skinned model with its own animation clips and impact effects. Loaded before game.js, which calls:
//   BOAR.init({...})  once    BOAR.make(group)  per boar    BOAR.hit(e, ...)  when a blow lands    BOAR.slam(e)  when its hooves land    BOAR.die(e, dt)  while it is dead, true once gone    BOAR.tick(dt)  every step    BOAR.clear()  on a new isle
window.BOAR = (() => {
  const T = window.THREE, DATA = window.BOAR_DATA; if (!T || !DATA) return null;
  const SIZE = .75, HOLD = .85, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + (b - a) * Math.random();
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  let K, clips, geo, tex, slamT, ripT;

  /* ---------- Painted textures ---------- */
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  const paint = (w, h, px) => {
    const d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = px(x, y), o = (y * w + x) * 4; for (let i = 0; i < 3; i++) d[o + i] = clamp(Math.round(c[i]), 0, 255); d[o + 3] = 255; }
    const t = new T.DataTexture(d, w, h, T.RGBAFormat); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  };
  const furPx = (x, y) => { // four locks side by side, root to tip
    const id = Math.floor(x / 128), u = ((x % 128) + .5) / 64 - 1, v = y / 255, s = u * (1 + v * .5) + .12 * Math.sin(v * 3 + id * 2);
    let k = .84 + .34 * (noise(s * 9 + id * 31, v * 2.2) - .5) + .3 * (noise(s * 24 + id * 57, v * 4) - .5);
    if (noise(s * 14 + id * 91, v * 1.4) > .74) k -= .2; if (noise(s * 18 + id * 13, v * 1.8 + 7) > .8) k += .17;
    k += u > 0 ? .05 : -.05; k *= 1 - .38 * smooth(.78, 1, Math.abs(u)); k *= mix(.72, 1.06, smooth(0, .4, v)); const w = clamp((k - .6) * .5, 0, .12);
    return [255 * k * (1 + w * .35), 255 * k, 255 * k * (1.03 - w * .35)];
  };
  const peltPx = (x, y) => { // sleek coat over the haunch muscles, seamless
    const u = x / 512, v = y / 512, edge = t => smooth(.8, 1, t), f = (a, b) => { const s = a + .035 * Math.sin(b * Math.PI * 2); let k = .9 + .24 * (noise(s * 30, b * 3 + 3) - .5) + .3 * (noise(s * 70 + 9, b * 5) - .5); if (noise(s * 38 + 50, b * 4.5) > .78) k -= .2; if (noise(s * 44 + 90, b * 5 + 8) > .82) k += .15; return k; };
    const row = b => mix(f(u, b), f(u - 1, b), edge(u)), k = mix(row(v), row(v - 1), edge(v)); return [255 * k, 252 * k, 255 * k];
  };
  const ivoryPx = (x, y) => {
    const a = x / 256 * Math.PI * 2, v = y / 512, cx = Math.cos(a), cy = Math.sin(a), n = (f, g, o) => noise(cx * f + o + v * g * .15, cy * f + o * 2 + v * g);
    let k = .9 + .2 * (n(3, 3, 11) - .5) + .16 * (n(9, 6, 41) - .5); if (n(12, 5, 77) > .72) k -= .09; if (n(16, 9, 23) > .8) k -= .08; if (n(7, 26, 5) > .84) k -= .06;
    return [255 * k, 255 * k * (.985 - .03 * (1 - k)), 255 * k * (.96 - .12 * (1 - k))];
  };
  const eyePx = (x, y) => { const u = (x - 63.5) / 64, v = (y - 63.5) / 64, r = Math.hypot(u, v), rim = 1 - smooth(.45, .95, r), core = 1 - smooth(.12, .5, r), pu = 1 - smooth(.09, .15, Math.hypot(u * 1.5, v * .8)); return [80 + 175 * rim, 4 * rim + 58 * core, 4 * rim + 26 * core].map(q => q * (1 - .85 * pu)); };

  /* ---------- Unpacking ---------- */
  const init = kit => {
    K = kit; const H = DATA.head, raw = atob(DATA.bin), buf = new ArrayBuffer(raw.length), by = new Uint8Array(buf); for (let i = 0; i < raw.length; i++) by[i] = raw.charCodeAt(i); DATA.bin = '';
    const A = (C, [o, n]) => new C(buf, o, n), lin = new Uint16Array(256).map((_, i) => { const c = i / 255; return Math.round((c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * 65535); });
    const unpack = p => {
      const g = new T.BufferGeometry(), uv = A(Uint16Array, p.uv), set = (n, a, k, norm) => g.setAttribute(n, new T.BufferAttribute(a, k, norm));
      set('position', Float32Array.from(A(Int16Array, p.pos), v => v / 32767 * H.P), 3); set('normal', Float32Array.from(A(Int8Array, p.nor), v => v / 127), 3); set('uv', Float32Array.from(uv, (v, i) => p.uvLo[i % 2] + v / 65535 * p.uvSpan[i % 2]), 2);
      set('color', Float32Array.from(A(Uint8Array, p.col), v => lin[v] / 65535), 3); set('skinIndex', A(Uint8Array, p.jnt), 4); set('skinWeight', A(Uint8Array, p.wgt), 4, true);
      g.setIndex(new T.BufferAttribute(A(p.wide ? Uint32Array : Uint16Array, p.idx), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1.3, .2), 3.4); g.userData.keep = true; return g;
    };
    geo = { near: Object.fromEntries(Object.entries(H.near).map(([n, p]) => [n, unpack(p)])), far: unpack(H.far.all) };
    clips = Object.fromEntries(H.clips.map(c => { const time = A(Float32Array, c.times), clip = new T.AnimationClip(c.name, c.dur, c.tracks.map(([n, v]) => new (n.endsWith('position') ? T.VectorKeyframeTrack : T.QuaternionKeyframeTrack)(n, time, A(Float32Array, v)))); clip.speed = c.speed; if (c.events) { slamT = c.events.slam; ripT = c.events.rip; } return [c.name, clip]; }));
    tex = { fur: paint(512, 256, furPx), pelt: paint(512, 512, peltPx), tusk: paint(256, 512, ivoryPx), eye: paint(128, 128, eyePx) };
    makeFx(); makeShards(); makeStreaks();
  };

  /* ---------- Sword cuts: glowing red slits with frayed thread ends, kept in the model's rest pose so they move with the hide ---------- */
  const CUTS = 8, clock = { value: 0 };
  const cutU = () => ({ cutA: { value: Array.from({ length: CUTS }, () => new T.Vector4()) }, cutB: { value: Array.from({ length: CUTS }, () => new T.Vector4(1, 0, 0, 1)) }, cutD: { value: Array.from({ length: CUTS }, () => new T.Vector4(0, 0, 1, .1)) }, cutN: { value: 0 }, now: clock });
  const cutGLSL = `uniform vec4 cutA[${CUTS}], cutB[${CUTS}], cutD[${CUTS}]; uniform float cutN, now; // A: middle, time made. B: direction, half length. D: way in, width
      vec3 wounds(vec3 p, vec3 base){ float px = length(fwidth(p)), glow = 0., core = 0., seam = 0., heat = 0.;
        for (int i = 0; i < ${CUTS}; i++) { if (float(i) >= cutN) break; vec3 r = p - cutA[i].xyz; float u = dot(r, cutB[i].xyz) / cutB[i].w, into = dot(r, cutD[i].xyz), age = now - cutA[i].w; if (abs(u) > 1. || into > .75 || into < -1. || (u + 1.) * .5 > age / .08) continue;
          float id = float(i), s = abs(dot(r, cross(cutB[i].xyz, cutD[i].xyz)) + .07 * u * u + .003 * sin(u * 13. + id * 3.)), w = max(cutD[i].w * pow(1. - u * u, .75) * (.93 + .07 * sin(u * 23. + id)), min(px * .6, .02)), h = exp(-age * 2.2);
          float thread = (1. - smoothstep(.02, .05, abs(fract(u * 3.5 + id * .37) - .5))) * (1. - smoothstep(w * 1.4, w * 2.4, s)) * step(abs(u), .75);
          core = max(core, max(1. - smoothstep(w * .6, w, s), thread * .5)); seam = max(seam, 1. - smoothstep(0., w * .5, s)); glow = max(glow, pow(1. - smoothstep(w * .6, w * 3.6, s), 2.)); heat = max(heat, h * (1. - smoothstep(0., w * 1.3, s))); }
        float beat = .88 + .12 * sin(now * 3.4); base = base * (1. - .55 * glow) + vec3(.24, .006, .008) * glow * beat; return mix(base, (vec3(1.15, .03, .035) + vec3(1.3, .42, .26) * seam) * beat, core) + vec3(1.5, 1.05, .9) * heat; }
      `;
  const cuttable = (m, U) => { const inner = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { inner(sh, r); Object.assign(sh.uniforms, U); sh.vertexShader = 'varying vec3 vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position;'); sh.fragmentShader = 'varying vec3 vRest;\n' + cutGLSL + sh.fragmentShader.replace('#include <output_fragment>', 'outgoingLight = wounds(vRest, outgoingLight);\n#include <output_fragment>'); }; return m; };

  /* ---------- Hit flashes: a streak along the blade's path, star glints and flying slivers ---------- */
  const STREAKS = 160; let streak, sn = 0;
  const makeStreaks = () => {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, n] of [['mid', 4], ['axis', 4], ['fly', 4], ['hue', 3]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(STREAKS * n).fill(k === 'mid' ? -99 : 0), n).setUsage(T.DynamicDrawUsage));
    streak = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { now: clock },
      vertexShader: `attribute vec4 mid, axis, fly; attribute vec3 hue; uniform float now; varying vec3 H; varying vec2 q; varying float k;
        void main(){ float a = now - mid.w; k = a / fly.w; q = position.xy; H = hue; if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec3 at = mid.xyz + fly.xyz * a, eye = normalize(cameraPosition - at), side = normalize(cross(axis.xyz, eye) + 1e-5); at += eye * .9 + axis.xyz * position.x * (.55 + .45 * smoothstep(0., .25, k)) + side * position.y * axis.w * (1. - k * k); // pulled towards the camera so the body never hides it
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`,
      fragmentShader: `varying vec3 H; varying vec2 q; varying float k; void main(){ float edge = pow(max(1. - q.x * q.x, 0.), 1.6), d = abs(q.y) / max(edge, .001), core = 1. - smoothstep(.1, .3, d), halo = pow(max(1. - d, 0.), 2.2); float sweep = smoothstep(-1.1, -.9, k * 9. - q.x - 1.); gl_FragColor = vec4((H * halo * .75 + vec3(1.5, 1.6, 1.7) * core) * (1. - k) * (1. - k * .5) * sweep, 1.);
        #include <encodings_fragment>
        }` })); streak.frustumCulled = false; streak.renderOrder = 4; K.scene.add(streak);
  };
  const ray = (p, ax, len, wide, vel, life, hue, wait = 0) => { const A = streak.geometry.attributes, i = sn++ % STREAKS; A.mid.setXYZW(i, p.x, p.y, p.z, clock.value + wait); A.axis.setXYZW(i, ax.x * len, ax.y * len, ax.z * len, wide); A.fly.setXYZW(i, vel.x, vel.y, vel.z, life); A.hue.setXYZ(i, ...hue); };
  const TILT = { s1: .42, s2: -.42, s3: 1.3, art0: .08, art1: -.12, art2: .2, art3: 1.5 }, STILL = new T.Vector3();
  const hit = (e, from, big, key, blade) => { // called for every blow that lands
    const dir = new T.Vector3(e.x - from.x, 0, e.z - from.z); if (dir.lengthSq() < 1e-4) dir.set(Math.sin(from.face || 0), 0, Math.cos(from.face || 0)); dir.normalize();
    const tilt = (TILT[key] ?? rand(-1.2, 1.2)) + rand(-.16, .16), right = new T.Vector3(-dir.z, 0, dir.x), ax = right.clone().multiplyScalar(Math.cos(tilt)).add(new T.Vector3(0, Math.sin(tilt), 0)), up = rand(.75, 1.45), off = rand(-.45, .45);
    // where the blade meets the hide: of a sample of skin points near its path, the one closest to the attacker
    const src = e.farSkin, pos = src.geometry.attributes.position, v = new T.Vector3(), w = new T.Vector3(), rest = new T.Vector3(0, 1.4, .2); let best = 1e9; e.g.updateMatrixWorld(true); src.skeleton.update(); w.set(e.x, e.y + up, e.z);
    for (let n = 0; n < 420; n++) { const j = Math.random() * pos.count | 0; v.fromBufferAttribute(pos, j); src.boneTransform(j, v); v.applyMatrix4(src.matrixWorld); const dx = v.x - e.x, dz = v.z - e.z, s = dx * right.x + dz * right.z - off, y = v.y - e.y - up, score = dx * dir.x + dz * dir.z + 2.6 * Math.hypot(s, y); if (score < best) { best = score; w.copy(v); rest.fromBufferAttribute(pos, j); } }
    if (blade) { const U = e.cuts, i = U.next++ % CUTS, inv = new T.Matrix4().copy(src.matrixWorld).invert(), lx = ax.clone().transformDirection(inv), ld = dir.clone().transformDirection(inv);
      U.cutA.value[i].set(rest.x, rest.y, rest.z, clock.value); U.cutB.value[i].set(lx.x, lx.y, lx.z, (key === 'art1' ? .5 : rand(.62, .85)) * (big ? 1.25 : 1)); U.cutD.value[i].set(ld.x, ld.y, ld.z, big ? .054 : .041); U.cutN.value = Math.min(CUTS, U.next); }
    const blue = [.35, .62, 1.9], cross = new T.Vector3().crossVectors(ax, dir), s = big ? 1.4 : 1; ray(w, ax, 1.75 * s, .13 * s, STILL, big ? .34 : .26, blue);
    ray(w, cross, .62 * s, .1 * s, STILL, .3, blue, .03); const p = w.clone().addScaledVector(ax, rand(.5, .8) * s); ray(p, cross.clone().addScaledVector(ax, .35).normalize(), .4 * s, .07, STILL, .26, blue, .06); ray(p, ax, .3 * s, .06, STILL, .26, blue, .06);
    for (let n = 0; n < (big ? 14 : 8); n++) { const a = ax.clone().multiplyScalar(rand(-.3, 1)).addScaledVector(cross, rand(-.7, .7)).addScaledVector(dir, rand(-.7, .1)).normalize(); ray(w, a, rand(.08, .3) * s, rand(.018, .04), a.clone().multiplyScalar(rand(3, 9)), rand(.2, .48), Math.random() < .3 ? [1.7, .2, .15] : blue, rand(0, .04)); }
    for (const k in streak.geometry.attributes) if (k !== 'position') streak.geometry.attributes[k].needsUpdate = true;
  };

  /* ---------- One boar ---------- */
  const make = g => {
    const b = new T.Group(), root = new T.Group(), mats = [], bones = {}, cuts = cutU(); g.add(b); b.add(root); root.scale.setScalar(SIZE);
    const at = Object.fromEntries(DATA.head.bones.map(q => [q[0], q[2]])), inv = [], list = DATA.head.bones.map(([n, p, a]) => { const o = bones[n] = new T.Bone(); o.name = n; const q = p ? at[p] : [0, 0, 0]; o.position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); (p ? bones[p] : root).add(o); inv.push(new T.Matrix4().makeTranslation(-a[0], -a[1], -a[2])); return o; });
    const skel = new T.Skeleton(list, inv), near = new T.Group(), far = new T.Group(); root.add(near, far);
    const skin = (p, geometry, m) => { const o = new T.SkinnedMesh(geometry, m); o.castShadow = o.receiveShadow = true; o.bind(skel, new T.Matrix4()); p.add(o); return o; };
    const mat = (kind, o, lift = 2.1) => { const m = K.S_M(0xffffff, Object.assign({ vertexColors: true, kind, bp: 0, sc: 1.5, st: .22, rim: .16, fill: .1, gl: [14, .05] }, o)); m.color.setScalar(lift); mats.push(m); return cuttable(m, cuts); }; // lift: the game's light is dimmer than the studio light the colours were painted under
    const G = geo.near; skin(near, G.fur, mat('fur', { map: tex.fur, side: T.DoubleSide })); skin(near, G.pelt, mat('fur', { map: tex.pelt, st: .1, gl: [16, .09] })); skin(near, G.skin, mat('hide', { side: T.DoubleSide }));
    skin(near, G.hoof, mat('hide', { gl: [24, .12] })); skin(near, G.tusk, mat('hide', { map: tex.tusk, st: .08, gl: [36, .22] })).material.color.setRGB(1.75, 1.74, 1.95);
    const eye = new T.MeshBasicMaterial({ map: tex.eye }); eye.color.setRGB(1.9, 1.5, 1.4); skin(near, G.eye, eye).castShadow = false; // bright enough for the game's glow
    const farSkin = skin(far, geo.far, mat('fur', { side: T.DoubleSide })); far.visible = false;

    const mixer = new T.AnimationMixer(root), act = {}, W = { Idle: 1, Threat: 0, Walk: 0, Charge: 0, Attack: 0 }; for (const n in W) { act[n] = mixer.clipAction(clips[n]); act[n].play(); act[n].setEffectiveWeight(W[n]); act[n].time = rand(0, clips[n].duration); }
    let pt = null, px, pz, sp = 0, prevA = 0;
    cuts.next = 0; return { g, b, mats, farSkin, cuts, anim(t) { // reads the fight state straight off the enemy it belongs to
      const e = this, dt = pt === null ? 0 : clamp(t - pt, 0, .05), v = K.view(); pt = t;
      if (px !== undefined && dt > 0) { const f = ((e.x - px) * Math.sin(e.face) + (e.z - pz) * Math.cos(e.face)) / dt; sp = mix(sp, clamp(Math.abs(f), 0, 9), Math.min(1, dt * 9)); } px = e.x; pz = e.z;
      if (e.stag > 0) e.hold = 0;
      let want = 'Idle', rate = 9, a = null;
      if (e.stag > 0) want = 'Idle';
      else if (e.wind > 0) { want = 'Attack'; rate = 16; a = slamT * (1 - e.wind / e.w0); }
      else if (e.charge) { want = 'Charge'; rate = 26; }
      else if (e.hold > 0) { want = 'Attack'; rate = 20; a = .74 + (1 - e.hold / HOLD) * (clips.Attack.duration - .76); if (prevA < ripT && a >= ripT) rip(e); }
      else if (sp > 1.9) want = 'Charge'; else if (sp > .25) want = 'Walk';
      else { const q = Math.atan2(v.x - e.x, v.z - e.z) - e.face, s = Math.atan2(Math.sin(q), Math.cos(q)); if (!e.aggro && s > .15 && s < 1.3 && Math.hypot(v.x - e.x, v.z - e.z) < 24) want = 'Threat'; } // turns its head to stare you down
      if (a !== null) { act.Attack.time = a; prevA = a; } else prevA = 0;
      act.Walk.time = (act.Walk.time + dt * clamp(sp / (clips.Walk.speed * SIZE), .6, 2.3)) % clips.Walk.duration; act.Charge.time = (act.Charge.time + dt * (e.charge && e.wind <= 0 ? 2.1 : clamp(sp / (clips.Charge.speed * SIZE), .55, 1.6))) % clips.Charge.duration;
      act.Idle.time = (act.Idle.time + dt) % clips.Idle.duration; act.Threat.time = (act.Threat.time + dt) % clips.Threat.duration;
      let sum = 0; for (const n in W) sum += W[n] += ((n === want ? 1 : 0) - W[n]) * (1 - Math.exp(-dt * rate)); for (const n in W) act[n].setEffectiveWeight(W[n] / sum);
      mixer.update(0);
      const d = Math.hypot(v.x - e.x, v.z - e.z), lim = (v.lite ? 9 : 17) + (near.visible ? 1.5 : 0); near.visible = d < lim; far.visible = !near.visible;
    } };
  };

  /* ---------- Impact effects, shared by every boar ---------- */
  const DUST = 260, ROCKS = 90, GRAV = 13; let dust, chunk, marks, rocks, points, dg, dn = 0, rn = 0;
  const makeFx = () => {
    const G = new T.Group(); K.scene.add(G); dg = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['look', 4], ['tint', 3]]) dg.setAttribute(k, new T.BufferAttribute(new Float32Array(DUST * n), n).setUsage(T.DynamicDrawUsage));
    const dm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 500 } },
      vertexShader: 'attribute vec4 look; attribute vec3 tint; varying vec4 L; varying vec3 C; uniform float h; void main(){ L = look; C = tint; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(look.x * h / -m.z, 512.); }',
      fragmentShader: `varying vec4 L; varying vec3 C; float puff(vec2 p, vec2 c, float r){ return 1. - smoothstep(r * .25, r, length(p - c)); }
        void main(){ vec2 p = gl_PointCoord * 2. - 1.; float up = -p.y, c = cos(L.z), s = sin(L.z), k = L.w; p = mat2(c, -s, s, c) * p;
          float a = max(max(puff(p, vec2(0.), .72), puff(p, vec2(.34 + .1 * k, .2), .55)), max(puff(p, vec2(-.32, .26 - .2 * k), .55), puff(p, vec2(.05, -.38), .52)));
          a *= (1. - smoothstep(.7, 1., length(p))) * L.y; if (a < .004) discard; gl_FragColor = vec4(C * (1. + up * .2), a);
          #include <encodings_fragment>
        }` });
    points = new T.Points(dg, dm); points.frustumCulled = false; points.renderOrder = 3; const sz = new T.Vector2(); points.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(sz); dm.uniforms.h.value = sz.y * cam.projectionMatrix.elements[5] * .5; }; G.add(points);
    const rg = new T.DodecahedronGeometry(1, 0), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const k = 1 + .28 * Math.sin(rp.getX(i) * 9.1 + rp.getY(i) * 5.3 + rp.getZ(i) * 7.7); rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * .8, rp.getZ(i) * k); } rg.computeVertexNormals();
    rocks = new T.InstancedMesh(rg, new T.MeshLambertMaterial({ flatShading: true }), ROCKS); rocks.castShadow = true; rocks.frustumCulled = false; G.add(rocks);
    dust = Array.from({ length: DUST }, () => ({ life: 0 })); chunk = Array.from({ length: ROCKS }, (_, i) => { rocks.setColorAt(i, new T.Color([0x5f4a33, 0x7a624a, 0x857c76][i % 3])); return { life: 0, p: new T.Vector3(), v: new T.Vector3(), q: new T.Quaternion(), w: new T.Vector3(), s: 0 }; });
    const flat = (frag, order) => { const g = new T.PlaneGeometry(2, 2, 18, 18).rotateX(-Math.PI / 2), m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 * order, polygonOffsetUnits: -4 * order, uniforms: { t: { value: 0 }, seed: { value: 0 }, col: { value: new T.Color(0x241a12) } }, vertexShader: 'varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: frag })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; G.add(m); return m; };
    const ringF = `varying vec2 p; uniform float t, seed; uniform vec3 col; void main(){ float r = length(p), e = 1. - pow(1. - t, 3.), a = atan(p.y, p.x), w = .06 + .1 * t, n = .7 + .3 * sin(a * 9. + seed) * sin(a * 5. - seed); gl_FragColor = vec4(col, (1. - smoothstep(0., w, abs(r - e * .88))) * n * (1. - t) * .7);
      #include <encodings_fragment>
      }`, crackF = `varying vec2 p; uniform float t, seed; uniform vec3 col; float h(float n){ return fract(sin(n * 91.7 + seed) * 4375.5); }
      void main(){ float r = length(p), a = atan(p.y, p.x), k = 0.; for (int i = 0; i < 9; i++) { float f = float(i), reach = .45 + .5 * h(f + 3.), dir = 6.2832 * (f + .7 * h(f)) / 9. - 3.1416, bend = dir + .16 * sin(r * 11. + f * 4.) + .08 * sin(r * 27. + f * 9.), d = abs(atan(sin(a - bend), cos(a - bend))) * r;
        k = max(k, (1. - smoothstep(0., max(.004, .06 * (1. - r / reach) + .014), d)) * step(r, reach * min(1., t * 16.))); } k = max(k, (1. - smoothstep(.02, .2, r)) * .75); gl_FragColor = vec4(col, k * .8 * (1. - smoothstep(.55, 1., t)));
      #include <encodings_fragment>
      }`;
    marks = { ring: [0, 1, 2].map(() => ({ mesh: flat(ringF, 2), dur: .6, age: .6 })), crack: [0, 1, 2, 3, 4, 5].map(() => ({ mesh: flat(crackF, 1), dur: 2.2, age: 2.2 })) };
  };
  const mark = (kind, x, z, r, col) => { // drapes the mark over the hillside
    const m = marks[kind].reduce((a, b) => (b.age / b.dur > a.age / a.dur ? b : a)), p = m.mesh.geometry.attributes.position; m.age = 0; m.mesh.visible = true; if (!m.flat) m.flat = p.array.slice();
    for (let i = 0; i < p.count; i++) { const X = x + m.flat[i * 3] * r, Z = z + m.flat[i * 3 + 2] * r; p.setXYZ(i, X, K.height(X, Z) + .08, Z); } p.needsUpdate = true; m.mesh.material.uniforms.seed.value = rand(0, 9); if (col) m.mesh.material.uniforms.col.value.copy(col);
  };
  const puff = (x, y, z, vx, vy, vz, s, life, c, alpha) => Object.assign(dust[dn++ % DUST], { x, y, z, vx, vy, vz, s, life, max: life, c, alpha, r: rand(0, 6.3), w: rand(-.8, .8), k: Math.random() });
  const rock = (x, y, z, vx, vy, vz, s) => { const c = chunk[rn++ % ROCKS]; c.life = rand(1.1, 1.8); c.p.set(x, y, z); c.v.set(vx, vy, vz); c.s = s; c.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); };
  const tones = () => { const c = new T.Color(K.dirt()); return [c.clone().lerp(new T.Color(0xffffff), .25), c.clone().multiplyScalar(.55)]; };
  const place = (e, x, z) => { const s = Math.sin(e.face), c = Math.cos(e.face); return [e.x + (x * c + z * s) * SIZE, e.z + (z * c - x * s) * SIZE]; };
  const slam = e => { // forehooves hit the ground
    const [lo] = tones(); mark('ring', ...place(e, 0, .5), 2.7, lo);
    for (const q of [-1, 1]) { const [x, z] = place(e, q * .94, .6), y = K.height(x, z); mark('crack', x, z, 1.05);
      for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283 + rand(-.15, .15), v = rand(1.2, 2.8); puff(x + Math.cos(a) * .2, y + .1, z + Math.sin(a) * .2, Math.cos(a) * v, rand(.2, .9), Math.sin(a) * v, rand(.3, .6), rand(.45, .85), lo, .42); }
      for (let k = 0; k < 8; k++) { const a = rand(0, 6.283), v = rand(.9, 2.3); rock(x, y + .05, z, Math.cos(a) * v, rand(2.2, 4.4), Math.sin(a) * v, rand(.025, .07)); } }
    K.impact(e, .34);
  };
  const rip = e => { // tusks tear earth up and forward
    const [lo, dk] = tones(), s = Math.sin(e.face), c = Math.cos(e.face), go = (side, fwd) => [side * c + fwd * s, fwd * c - side * s];
    for (let k = 0; k < 24; k++) { const [x, z] = place(e, rand(-.75, .75), 2.1 + rand(-.3, .3)), [vx, vz] = go(rand(-.9, .9), rand(.2, 1.7)); puff(x, K.height(x, z) + .1, z, vx, rand(1.2, 4.8), vz, rand(.22, .52), rand(.45, .9), Math.random() < .5 ? lo : dk, .42); }
    for (let k = 0; k < 22; k++) { const [x, z] = place(e, rand(-.8, .8), 2.1 + rand(-.2, .3)), [vx, vz] = go(rand(-1.6, 1.6), rand(.3, 2.8)); rock(x, K.height(x, z) + .05, z, vx, rand(2.8, 6.2), vz, rand(.025, .095)); }
    K.impact(e, .22);
  };
  const M4 = new T.Matrix4(), S3 = new T.Vector3(), E3 = new T.Euler(), Q4 = new T.Quaternion();
  const tick = dt => { clock.value += dt; shardTick(dt);
    const L = dg.attributes.look, P = dg.attributes.position, C = dg.attributes.tint, drag = Math.exp(-3.2 * dt); let live = false;
    dust.forEach((d, i) => { if (d.life <= 0) { L.setXYZW(i, 0, 0, 0, 0); return; } live = true; d.life -= dt; const g = 1 - Math.max(d.life, 0) / d.max, s = d.s * (1 + 1.9 * Math.sqrt(g)); d.vx *= drag; d.vz *= drag; d.vy = d.vy * drag - .7 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.y = Math.max(d.y, K.height(d.x, d.z) + s * .3); d.r += d.w * dt;
      P.setXYZ(i, d.x, d.y, d.z); L.setXYZW(i, s, d.alpha * Math.min(1, g * 14) * (1 - g) ** 1.3, d.r, d.k); C.setXYZ(i, d.c.r, d.c.g, d.c.b); });
    points.visible = live; if (live) P.needsUpdate = L.needsUpdate = C.needsUpdate = true; live = false;
    chunk.forEach((c, i) => { if (c.life > 0) { live = true; c.life -= dt; c.v.y -= GRAV * dt; c.p.addScaledVector(c.v, dt); c.q.premultiply(Q4.setFromEuler(E3.set(c.w.x * dt, c.w.y * dt, c.w.z * dt))); const f = K.height(c.p.x, c.p.z) + c.s * .6; if (c.p.y < f && c.v.y < 0) { c.p.y = f; c.v.y *= c.v.y < -.8 ? -.32 : 0; c.v.x *= .55; c.v.z *= .55; c.w.multiplyScalar(.45); } }
      rocks.setMatrixAt(i, M4.compose(c.p, c.q, S3.setScalar(c.life > 0 ? c.s * Math.min(1, c.life * 4) : 0))); });
    rocks.visible = live; rocks.instanceMatrix.needsUpdate = true;
    for (const k in marks) for (const m of marks[k]) { m.age = Math.min(m.dur, m.age + dt); m.mesh.visible = m.age < m.dur; m.mesh.material.uniforms.t.value = m.age / m.dur; }
  };
  /* ---------- Death: the body turns to glowing glass, then breaks into shards from the top down ---------- */
  const FALL = .42, CRACK = .5, BREAK = .8, LIFE = 1.7, SHARDS = 1100; let bursts, halo;
  const glass = cuts => new T.ShaderMaterial({ side: T.DoubleSide, vertexColors: true, uniforms: { cutA: cuts.cutA, cutB: cuts.cutB, cutD: cuts.cutD, cutN: cuts.cutN, now: clock, glow: { value: 0 }, crack: { value: 0 }, cut: { value: 1e5 } },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      attribute vec3 color; varying vec3 C, R, V, W;
      void main(){ C = color; R = position;
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        V = mvPosition.xyz; W = (modelMatrix * vec4(transformed, 1.)).xyz; }`.replace('attribute vec3 color; ', ''),
    fragmentShader: cutGLSL + `uniform float glow, crack, cut; varying vec3 C, R, V, W;
      float wedge(vec3 p, out float line){ // three slanted sets of planes slice the body into triangular pieces
        p += .035 * sin(p.yzx * 3.1 + 1.7); vec3 q = vec3(dot(p, vec3(.92, .31, .24)), dot(p, vec3(-.38, .87, .32)), dot(p, vec3(.12, -.45, .88))) * 3.4, f = abs(fract(q) - .5), w = fwidth(q); vec3 l = smoothstep(.5 - .02 - w * 1.2, vec3(.5), f);
        line = max(l.x, max(l.y, l.z)) * (1. - smoothstep(.25, .7, max(w.x, max(w.y, w.z)))); return fract(sin(dot(floor(q), vec3(12.99, 78.23, 37.72))) * 43758.55); }
      void main(){ float line, id = wedge(R, line), h = W.y + (id - .5) * .5; if (h > cut) discard;
        vec3 n = normalize(cross(dFdx(V), dFdy(V))); float lit = .5 + .5 * n.y, rim = pow(1. - abs(n.z), 2.);
        vec3 hide = C * 2.1 * (.35 + .75 * lit), ice = mix(vec3(.005, .13, .5), vec3(.04, .62, 1.1), lit * .6 + .4 * id) + rim * vec3(.05, .3, .4);
        ice = mix(ice, vec3(.0, .035, .2), line * crack * .85); ice += vec3(.35, .95, 1.05) * smoothstep(.12, 0., cut - h) * crack; // bright where it is breaking
        gl_FragColor = vec4(wounds(R, mix(hide, ice, glow)), 1.);
        #include <encodings_fragment>
      }` });
  const makeShards = () => {
    const tri = new Float32Array([-.5, -.36, 0, .5, -.3, 0, -.08, .62, 0]);
    bursts = Array.from({ length: 5 }, () => {
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(tri, 3)); for (const [k, n] of [['from', 4], ['push', 4], ['turn', 4]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(SHARDS * n), n).setUsage(T.DynamicDrawUsage)); g.instanceCount = 0;
      const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: 0 } },
        vertexShader: `attribute vec4 from, push, turn; uniform float t; varying float B, L;
          void main(){ float a = t - from.w, life = push.w, k = clamp(a / life, 0., 1.), drag = (1. - exp(-2.6 * max(a, 0.))) / 2.6, s = turn.w * smoothstep(0., .05, a) * (1. - smoothstep(.55, 1., k));
            vec3 ax = normalize(turn.xyz), p = position * vec3(1., .75 + .5 * fract(turn.x * 7.3), 1.) * s; float w = turn.y * 5. + a * (2. + 5. * abs(turn.z)) * sign(turn.x), c = cos(w), q = sin(w); p = p * c + cross(ax, p) * q + ax * dot(ax, p) * (1. - c);
            vec3 at = from.xyz + push.xyz * drag + vec3(sin(a * 2. + turn.x * 9.) * .12, .16 * a * a, cos(a * 1.7 + turn.z * 9.) * .12) * step(0., a);
            vec3 n = ax * ax.z * (1. - c) + vec3(0., 0., c) + cross(ax, vec3(0., 0., 1.)) * q; B = abs(dot(n, normalize(cameraPosition - at))); L = k; gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.); }`,
        fragmentShader: `varying float B, L; void main(){ gl_FragColor = vec4(mix(vec3(.04, .62, 1.05), vec3(.55, 1.32, 1.42), smoothstep(.1, .9, B)) * (1.05 - .4 * L), 1.);
          #include <encodings_fragment>
          }` })); m.frustumCulled = false; m.visible = false; K.scene.add(m); return { m, t: 9 };
    });
    const map = paint(64, 64, (x, y) => { const r = clamp(1 - Math.hypot(x - 31.5, y - 31.5) / 31, 0, 1); return [255, 255, 255].map(v => v * r * r * (3 - 2 * r)); });
    halo = bursts.map(() => { const s = new T.Sprite(new T.SpriteMaterial({ map, color: 0x2fb4e6, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; K.scene.add(s); return s; });
  };
  const shatter = e => { // shards start on the skin of the fallen body, in the pose it died in
    const i = bursts.reduce((a, b, n) => (b.t > bursts[a].t ? n : a), 0), b = bursts[i], g = b.m.geometry, { from, push, turn } = g.attributes, src = e.farSkin, n = K.view().lite ? SHARDS >> 1 : SHARDS, N = src.geometry.attributes.position.count, v = new T.Vector3(), pts = [];
    e.g.updateMatrixWorld(true); src.skeleton.update(); let lo = 1e9, hi = -1e9;
    for (let k = 0; k < n; k++) { const j = Math.random() * N | 0; v.fromBufferAttribute(src.geometry.attributes.position, j); src.boneTransform(j, v); v.applyMatrix4(src.matrixWorld); pts.push(v.x, v.y, v.z); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
    const mid = (lo + hi) / 2; for (let k = 0; k < n; k++) { const x = pts[k * 3], y = pts[k * 3 + 1], z = pts[k * 3 + 2], dx = x - e.x, dz = z - e.z, far = Math.random() < .14 ? 2.1 : 1;
      from.setXYZW(k, x, Math.max(y, K.height(x, z) + .04), z, clamp((hi - y) / (hi - lo || 1), 0, 1) * BREAK * .92 + rand(0, .07)); push.setXYZW(k, (dx * .75 + rand(-.7, .7)) * far, (rand(.5, 2.3) + (y - mid) * .4) * (far > 1 ? 1.2 : 1), (dz * .75 + rand(-.7, .7)) * far, rand(.75, LIFE - .05));
      turn.setXYZW(k, rand(-1, 1) || .1, rand(-1, 1), rand(-1, 1), rand(.06, .155)); }
    from.needsUpdate = push.needsUpdate = turn.needsUpdate = true; g.instanceCount = n; b.t = 0; b.m.visible = true; halo[i].position.set(e.x, (lo + hi) / 2 + .35, e.z); return [lo, hi];
  };
  const die = (e, dt) => {
    if (!e.dying) { e.dying = { t: 0 }; }
    const D = e.dying; D.t += dt; const f = clamp(D.t / FALL, 0, 1), q = f * f * (1 + .12 * Math.sin(f * Math.PI)); if (e.bar) e.bar.b.visible = false;
    e.b.rotation.z = q * 1.5 * e.fall; e.b.position.y = q * .55;
    if (!D.m && D.t > .07) { // swap every part over to the glass material
      D.m = glass(e.cuts); e.b.traverse(o => { if (o.isSkinnedMesh) { o.material.dispose(); o.material = D.m; } });
    }
    if (D.m) D.m.uniforms.glow.value = smooth(.07, .38, D.t);
    if (f >= 1 && !D.thud) { D.thud = 1; K.thud(e); }
    if (D.t >= CRACK && !D.span) { D.span = shatter(e); K.glass(e); }
    if (D.m) D.m.uniforms.crack.value = smooth(FALL - .12, CRACK, D.t);
    if (D.span) { const [lo, hi] = D.span, k = (D.t - CRACK) / BREAK; D.m.uniforms.cut.value = hi + .25 - k * (hi - lo + .55); if (k > .45) e.b.traverse(o => { o.castShadow = false; }); }
    return D.t >= CRACK + BREAK;
  };
  const shardTick = dt => bursts.forEach((b, i) => { const s = halo[i], end = BREAK + LIFE; b.t += dt; b.m.visible = s.visible = b.t < end; b.m.material.uniforms.t.value = b.t; const k = b.t / end; s.material.opacity = .3 * smooth(0, .12, k) * (1 - smooth(.35, .95, k)); s.scale.setScalar(4.2 + 2 * k); if (s.visible) s.position.y += dt * .25; });

  const clear = () => { bursts.forEach((b, i) => { b.t = 99; b.m.visible = halo[i].visible = false; }); dust.forEach(d => { d.life = 0; }); chunk.forEach(c => { c.life = 0; }); for (const k in marks) marks[k].forEach(m => { m.age = m.dur; m.mesh.visible = false; }); };
  return { init, make, hit, slam, rip, die, tick, clear, HOLD };
})();
