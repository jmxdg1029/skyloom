'use strict';
// Sword cuts, hit flashes and the glass shatter, for any character in the game. Loaded before boar.js and game.js.
//   A character is { g, b, x, z }: g is its root group and b the body inside it. Nothing has to be set up per character, so new enemies work straight away.
//   IMPACT.hit(e, from, big, key, blade)  a blow lands      IMPACT.die(e, dt)  topple and shatter an enemy, true once it is gone
//   IMPACT.faint(c, at)  shatter a person where they fell   IMPACT.revive(c)  put them back      IMPACT.heal(c)  fade their cuts away
window.IMPACT = (() => {
  const T = window.THREE; if (!T) return null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + (b - a) * Math.random(), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let K; const CUTS = 8, clock = { value: 0 };

  /* ---------- Which parts of a body count: solid ones, not outlines, faces, wings or our own overlays ---------- */
  const solid = o => o.isMesh && !o.isInstancedMesh && !o.userData.fx && o.material && !Array.isArray(o.material) && !o.material.transparent && o.material.side !== T.BackSide;
  const S1 = new T.Sphere(), partsOf = (e, skip) => { // visible solid parts with their size in the world
    const out = []; let sum = 0; e.g.updateMatrixWorld(true);
    e.b.traverseVisible(o => { if (!solid(o)) return; for (let p = o; skip && p && p !== e.b; p = p.parent) if (p === skip) return; const q = o.geometry; if (!q.boundingSphere) q.computeBoundingSphere(); S1.copy(q.boundingSphere).applyMatrix4(o.matrixWorld); if (o.isSkinnedMesh) o.skeleton.update(); sum += S1.radius * S1.radius; out.push({ o, at: S1.center.clone(), r: S1.radius, sum }); });
    return out;
  };
  const pickPart = L => { const k = Math.random() * L[L.length - 1].sum; let a = 0, b = L.length - 1; while (a < b) { const m = (a + b) >> 1; L[m].sum < k ? a = m + 1 : b = m; } return L[a].o; };
  const skinPoint = (o, j, v) => { v.fromBufferAttribute(o.geometry.attributes.position, j); if (o.isSkinnedMesh) o.boneTransform(j, v); return v.applyMatrix4(o.matrixWorld); };

  /* ---------- Sword cuts: glowing red slits with frayed thread ends ---------- */
  const cutU = () => ({ cutA: { value: Array.from({ length: CUTS }, () => new T.Vector4()) }, cutB: { value: Array.from({ length: CUTS }, () => new T.Vector4(1, 0, 0, 1)) }, cutD: { value: Array.from({ length: CUTS }, () => new T.Vector4(0, 0, 1, .1)) }, cutN: { value: 0 }, deep: { value: .75 }, last: { value: 0 }, now: clock }); // last: seconds a cut stays, 0 for good
  const cutGLSL = `uniform vec4 cutA[${CUTS}], cutB[${CUTS}], cutD[${CUTS}]; uniform float cutN, now, deep, last; // A: middle, time made. B: direction, half length. D: way in, width
      vec4 slit(vec3 p, vec3 n){ float px = length(fwidth(p)), glow = 0., core = 0., seam = 0., heat = 0.; // n: surface normal, so a cut never shows on the far side
        for (int i = 0; i < ${CUTS}; i++) { if (float(i) >= cutN) break; vec3 r = p - cutA[i].xyz; float L = cutB[i].w, u = dot(r, cutB[i].xyz) / L, into = dot(r, cutD[i].xyz), age = now - cutA[i].w; if (abs(u) > 1. || into > deep || into < -1.4 * deep || dot(n, cutD[i].xyz) > .4 || (u + 1.) * .5 > age / .08 || (last > 0. && age > last)) continue;
          float id = float(i), s = abs(dot(r, cross(cutB[i].xyz, cutD[i].xyz)) + L * (.093 * u * u + .004 * sin(u * 13. + id * 3.))), w = max(cutD[i].w * pow(1. - u * u, .75) * (.93 + .07 * sin(u * 23. + id)), min(px * .6, cutD[i].w * .5)), h = exp(-age * 2.2);
          float stay = last > 0. ? 1. - smoothstep(last * .35, last, age) : 1., thread = (1. - smoothstep(.02, .05, abs(fract(u * 3.5 + id * .37) - .5))) * (1. - smoothstep(w * 1.4, w * 2.4, s)) * step(abs(u), .75);
          core = max(core, stay * max(1. - smoothstep(w * .6, w, s), thread * .5)); seam = max(seam, stay * (1. - smoothstep(0., w * .5, s))); glow = max(glow, stay * pow(1. - smoothstep(w * .6, w * 3.6, s), 2.)); heat = max(heat, h * (1. - smoothstep(0., w * 1.3, s))); }
        float beat = .88 + .12 * sin(now * 3.4); return vec4(vec3(.24, .006, .008) * glow * beat * (1. - core) + (vec3(1.15, .03, .035) + vec3(1.3, .42, .26) * seam) * beat * core + vec3(1.5, 1.05, .9) * heat, 1. - (1. - .55 * glow) * (1. - core)); }
      vec3 wounds(vec3 p, vec3 base){ vec4 c = slit(p, vec3(0.)); return base * (1. - c.a) + c.rgb; }
      `;
  // Draws the cuts of one body part as a thin layer over it. The part's place at its first cut becomes the frame its cuts live in, so they move with it.
  const layer = (e, o) => {
    if (o.userData.cut) return o.userData.cut; const U = cutU(), bind = new T.Matrix4().copy(o.matrixWorld); e.fade = e.fade || { value: 1 };
    const m = new T.ShaderMaterial({ side: o.material.side, transparent: true, depthWrite: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: Object.assign(U, { bind: { value: bind }, fade: e.fade }),
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        uniform mat4 bind; varying vec3 R, N;
        void main(){ R = (bind * vec4(position, 1.)).xyz; N = mat3(bind) * normal;
          #include <skinbase_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          #include <project_vertex>
        }`,
      fragmentShader: cutGLSL + `uniform float fade; varying vec3 R, N; void main(){ vec4 c = slit(R, normalize(N)) * fade; if (c.a < .003) discard; gl_FragColor = c;
        #include <encodings_fragment>
        }` });
    const q = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, m) : new T.Mesh(o.geometry, m); if (o.isSkinnedMesh) q.bind(o.skeleton, o.bindMatrix); q.userData.fx = 1; q.renderOrder = 1; q.frustumCulled = o.frustumCulled; o.add(q); return o.userData.cut = { U, bind, q, next: 0 };
  };
  const setCut = (U, i, p, ax, dir, len, wide) => { U.cutA.value[i].set(p.x, p.y, p.z, clock.value); U.cutB.value[i].set(ax.x, ax.y, ax.z, len); U.cutD.value[i].set(dir.x, dir.y, dir.z, wide); };
  const wipe = e => { const gone = []; e.b.traverse(o => { if (o.userData.cut) { gone.push(o.userData.cut.q); delete o.userData.cut; } }); gone.forEach(q => { q.parent.remove(q); q.material.dispose(); }); e.fade = null; };
  const PEOPLE = 2.6; let healing = [], marked = []; const heal = e => { if (e.fade && !healing.includes(e)) healing.push(e); };

  /* ---------- Hit flashes: a streak along the blade's path, star glints and flying slivers ---------- */
  const STREAKS = 200, STILL = new T.Vector3(); let streak, sn = 0;
  const makeStreaks = () => {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, n] of [['mid', 4], ['axis', 4], ['fly', 4], ['hue', 3]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(STREAKS * n).fill(k === 'mid' ? -99 : 0), n).setUsage(T.DynamicDrawUsage));
    streak = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { now: clock },
      vertexShader: `attribute vec4 mid, axis, fly; attribute vec3 hue; uniform float now; varying vec3 H; varying vec2 q; varying float k;
        void main(){ float a = now - mid.w; k = a / fly.w; q = position.xy; H = hue; if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec3 at = mid.xyz + fly.xyz * a, eye = normalize(cameraPosition - at), side = normalize(cross(axis.xyz, eye) + 1e-5); float far = distance(cameraPosition, at), z = clamp(far / 5., .24, 1.); at += eye * min(.9, far * .3) + (axis.xyz * position.x * (.55 + .45 * smoothstep(0., .25, k)) + side * position.y * axis.w * (1. - k * k)) * z; // pulled towards the camera so the body never hides it
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`,
      fragmentShader: `varying vec3 H; varying vec2 q; varying float k; void main(){ float edge = pow(max(1. - q.x * q.x, 0.), 1.6), d = abs(q.y) / max(edge, .001), core = 1. - smoothstep(.1, .3, d), halo = pow(max(1. - d, 0.), 2.2); float sweep = smoothstep(-1.1, -.9, k * 9. - q.x - 1.); gl_FragColor = vec4((H * halo * .75 + vec3(1.5, 1.6, 1.7) * core) * (1. - k) * (1. - k * .5) * sweep, 1.);
        #include <encodings_fragment>
        }` })); streak.frustumCulled = false; streak.renderOrder = 4; K.scene.add(streak);
  };
  const ray = (p, ax, len, wide, vel, life, hue, wait = 0) => { const A = streak.geometry.attributes, i = sn++ % STREAKS; A.mid.setXYZW(i, p.x, p.y, p.z, clock.value + wait); A.axis.setXYZW(i, ax.x * len, ax.y * len, ax.z * len, wide); A.fly.setXYZW(i, vel.x, vel.y, vel.z, life); A.hue.setXYZ(i, ...hue); };
  const TILT = { s1: .42, s2: -.42, s3: 1.3, heavy: 1.3, art0: .08, art1: -.12, art2: .2, art3: 1.5 };
  const hit = (e, from, big, key, blade) => { // called for every blow that lands
    const dir = new T.Vector3(e.x - from.x, 0, e.z - from.z); if (dir.lengthSq() < 1e-4) dir.set(Math.sin(from.face || 0), 0, Math.cos(from.face || 0)); dir.normalize();
    e.wound = null; const rad = e.rad || .5, tall = e.tall || 2, tilt = (TILT[key] ?? rand(-1.2, 1.2)) + rand(-.16, .16), right = new T.Vector3(-dir.z, 0, dir.x), ax = right.clone().multiplyScalar(Math.cos(tilt)).add(new T.Vector3(0, Math.sin(tilt), 0));
    const base = e.g.position.y, up = Math.min(tall * rand(.36, .66), rand(1, 2.1)), off = rand(-.42, .42) * rad;
    // where the blade meets the body: of a sample of surface points near its path, the one closest to the attacker (not counting shields held out in front)
    const L = partsOf(e, e.tip && e.tip.parent), v = new T.Vector3(), w = new T.Vector3(e.x, base + up, e.z), rest = new T.Vector3(); let best = 1e9, on = null; if (!L.length) return;
    for (let n = 0; n < 420; n++) { const o = e.farSkin || pickPart(L), j = Math.random() * o.geometry.attributes.position.count | 0; skinPoint(o, j, v); const dx = v.x - e.x, dz = v.z - e.z, s = dx * right.x + dz * right.z - off, score = Math.max(dx * dir.x + dz * dir.z, -rad * .55) + 2.6 * Math.hypot(s, v.y - base - up); if (score < best) { best = score; w.copy(v); on = o; rest.fromBufferAttribute(o.geometry.attributes.position, j); } }
    if (blade) {
      const len = clamp(.2 + rad * .42, .36, 1.05) * rand(.88, 1.15) * (key === 'art1' ? .7 : 1) * (big ? 1.25 : 1), wide = clamp(.012 + rad * .026, .022, .07) * (big ? 1.3 : 1), M = new T.Matrix4();
      if (e.cuts) { M.copy(on.matrixWorld).invert(); const k = 1 / on.getWorldScale(v).x, U = e.cuts; setCut(U, U.next++ % CUTS, rest, ax.clone().transformDirection(M), dir.clone().transformDirection(M), len * k, wide * k); U.cutN.value = Math.min(CUTS, U.next); } // drawn by the character's own material
      else for (const { o, at, r } of L) { const t = clamp(v.copy(at).sub(w).dot(ax), -len, len); if (v.copy(w).addScaledVector(ax, t).distanceTo(at) > r) continue;
        const c = layer(e, o), p = w.clone(); if (o.isSkinnedMesh) { if (o !== on) continue; p.copy(rest).applyMatrix4(c.bind); M.copy(c.bind).multiply(new T.Matrix4().copy(o.matrixWorld).invert()); } else p.applyMatrix4(M.copy(o.matrixWorld).invert().premultiply(c.bind));
        c.U.last.value = e.pose ? PEOPLE : 0; c.U.deep.value = clamp(rad * 1.3, .5, 1.9); setCut(c.U, c.next++ % CUTS, p, ax.clone().transformDirection(M), dir.clone().transformDirection(M), len, wide); c.U.cutN.value = Math.min(CUTS, c.next); }
    }
    if (blade && e.pose) { e.cutEnd = clock.value + PEOPLE; if (!marked.includes(e)) marked.push(e); } // people (anyone made by makeFolk) lose their cuts after a moment, mobs keep them
    const blue = [.35, .62, 1.9], cross = new T.Vector3().crossVectors(ax, dir), s = clamp(.55 + rad * .45, .72, 1.35) * (big ? 1.4 : 1); ray(w, ax, 1.75 * s, .13 * s, STILL, big ? .34 : .26, blue);
    ray(w, cross, .62 * s, .1 * s, STILL, .3, blue, .03); const p = w.clone().addScaledVector(ax, rand(.5, .8) * s); ray(p, cross.clone().addScaledVector(ax, .35).normalize(), .4 * s, .07, STILL, .26, blue, .06); ray(p, ax, .3 * s, .06, STILL, .26, blue, .06);
    for (let n = 0; n < (big ? 14 : 8); n++) { const a = ax.clone().multiplyScalar(rand(-.3, 1)).addScaledVector(cross, rand(-.7, .7)).addScaledVector(dir, rand(-.7, .1)).normalize(); ray(w, a, rand(.08, .3) * s, rand(.018, .04), a.clone().multiplyScalar(rand(3, 9)), rand(.2, .48), Math.random() < .3 ? [1.7, .2, .15] : blue, rand(0, .04)); }
    for (const k in streak.geometry.attributes) if (k !== 'position') streak.geometry.attributes[k].needsUpdate = true; e.wound = { p: w.clone(), dir: dir.clone(), ax: ax.clone(), big }; return w; // where it landed
  };

  /* ---------- The shatter: the body turns to glowing glass, then breaks into shards from the top down ---------- */
  const LIFE = 1.7, SHARDS = 1600, NONE = cutU(); let bursts, halo;
  const glass = (D, m, cuts) => new T.ShaderMaterial({ side: T.DoubleSide, vertexColors: !!m.vertexColors, uniforms: Object.assign({ tint: { value: m.color ? m.color.clone() : new T.Color(1, 1, 1) } }, D.U, { cutA: cuts.cutA, cutB: cuts.cutB, cutD: cuts.cutD, cutN: cuts.cutN, deep: cuts.deep, last: cuts.last, now: clock }),
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      uniform mat4 toBody; varying vec3 C, R, Q, V, W;
      void main(){ R = position;
        #ifdef USE_COLOR
          C = color.rgb;
        #else
          C = vec3(1.);
        #endif
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        V = mvPosition.xyz; vec4 wp = modelMatrix * vec4(transformed, 1.); W = wp.xyz; Q = (toBody * wp).xyz; }`,
    fragmentShader: cutGLSL + `uniform vec3 tint; uniform float glow, crack, cut, size; varying vec3 C, R, Q, V, W;
      float wedge(vec3 p, out float line){ // three slanted sets of planes slice the body into triangular pieces
        p += .035 * sin(p.yzx * 3.1 + 1.7); vec3 q = vec3(dot(p, vec3(.92, .31, .24)), dot(p, vec3(-.38, .87, .32)), dot(p, vec3(.12, -.45, .88))), f = abs(fract(q) - .5), w = fwidth(q); vec3 l = smoothstep(.5 - .02 - w * 1.2, vec3(.5), f);
        line = max(l.x, max(l.y, l.z)) * (1. - smoothstep(.25, .7, max(w.x, max(w.y, w.z)))); return fract(sin(dot(floor(q), vec3(12.99, 78.23, 37.72))) * 43758.55); }
      void main(){ float line, id = wedge(Q * 4.4 / size, line), h = W.y + (id - .5) * .5 * size; if (h > cut) discard;
        vec3 n = normalize(cross(dFdx(V), dFdy(V))); float lit = .5 + .5 * n.y, rim = pow(1. - abs(n.z), 2.);
        vec3 hide = C * tint * (.35 + .75 * lit), ice = mix(vec3(.005, .13, .5), vec3(.04, .62, 1.1), lit * .6 + .4 * id) + rim * vec3(.05, .3, .4);
        ice = mix(ice, mix(vec3(.0, .035, .2), vec3(1.1, 1.75, 1.95), smoothstep(1., 1.3, crack)), line * min(crack, 1.) * .85); // the cracks light up just before a mob bursts
        ice += vec3(.35, .95, 1.05) * smoothstep(.12 * size, 0., cut - h) * crack; // bright where it is breaking
        gl_FragColor = vec4(wounds(R, mix(hide, ice, glow)), 1.);
        #include <encodings_fragment>
      }` });
  const makeShards = () => {
    const tri = new Float32Array([-.5, -.36, 0, .5, -.3, 0, -.08, .62, 0]);
    bursts = Array.from({ length: 6 }, () => {
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(tri, 3)); for (const [k, n] of [['from', 4], ['push', 4], ['turn', 4]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(SHARDS * n), n).setUsage(T.DynamicDrawUsage)); g.instanceCount = 0;
      const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: 0 }, boom: { value: 0 }, low: { value: 0 } },
        vertexShader: `attribute vec4 from, push, turn; uniform float t, boom, low; varying float B, L, A; varying vec2 E;
          void main(){ float a = t - from.w, life = push.w, k = clamp(a / life, 0., 1.), drag = (1. - exp(-2.6 * max(a, 0.))) / 2.6, s = turn.w * smoothstep(0., mix(.05, .008, boom), a) * (1. - smoothstep(.55, 1., k));
            vec3 ax = normalize(turn.xyz), p = position * vec3(1., .75 + .5 * fract(turn.x * 7.3), 1.) * s; E = position.xy; A = a; float w = turn.y * 5. + a * (2. + 5. * abs(turn.z)) * sign(turn.x), c = cos(w), q = sin(w); p = p * c + cross(ax, p) * q + ax * dot(ax, p) * (1. - c);
            vec3 at = from.xyz + push.xyz * drag + vec3(sin(a * 2. + turn.x * 9.) * .12, .16 * a * a, cos(a * 1.7 + turn.z * 9.) * .12) * step(0., a);
            if (boom > .5) { float heavy = step(.3, fract(turn.x * 13.7)); at = from.xyz + push.xyz * drag * 1.55; at.y += a > 0. ? mix(.35 * a * a, -4.6 * a * a, heavy) : 0.; if (at.y < low + .03) { at.y = low + .03; } } // blown apart: most pieces drop, the rest float off as light
            vec3 n = ax * ax.z * (1. - c) + vec3(0., 0., c) + cross(ax, vec3(0., 0., 1.)) * q; B = abs(dot(n, normalize(cameraPosition - at))); L = k; gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.); }`,
        fragmentShader: `uniform float boom; varying float B, L, A; varying vec2 E; void main(){ vec3 c = mix(vec3(.04, .62, 1.05), vec3(.55, 1.32, 1.42), smoothstep(.1, .9, B)) * (1.05 - .4 * L);
          if (boom > .5) { float r = min(min(E.y + .36 - .06 * (E.x + .5), (.62 - E.y) * .4 + (E.x + .08) * .93), (.62 - E.y) * .52 - (E.x + .08) * .85 + .0), rim = 1. - smoothstep(.0, .085, r); c = c * (.34 + .30 * B) + vec3(.40, .85, 1.0) * rim * .75 + vec3(1.6, 1.8, 1.9) * pow(max(B, 0.), 18.) * .8 + vec3(.35, .75, .95) * exp(-max(A, 0.) * 14.); } // cut glass: bright edges, a glint when a face turns to you
          gl_FragColor = vec4(c, 1.);
          #include <encodings_fragment>
          }` })); m.frustumCulled = false; m.visible = false; K.scene.add(m); return { m, t: 99, end: 0, size: 1 };
    });
    const px = new Uint8Array(64 * 64 * 4); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const r = clamp(1 - Math.hypot(x - 31.5, y - 31.5) / 31, 0, 1), i = (y * 64 + x) * 4; px[i] = px[i + 1] = px[i + 2] = 255 * r * r * (3 - 2 * r); px[i + 3] = 255; }
    const map = new T.DataTexture(px, 64, 64, T.RGBAFormat); map.encoding = T.sRGBEncoding; map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true;
    halo = bursts.map(() => { const s = new T.Sprite(new T.SpriteMaterial({ map, color: 0x2fb4e6, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; K.scene.add(s); return s; });
  };
  const shatter = (e, D) => { // shards start on the surface of the body, in the pose it fell in
    const i = bursts.reduce((a, b, n) => (b.t - b.end > bursts[a].t - bursts[a].end ? n : a), 0), b = bursts[i], g = b.m.geometry, { from, push, turn } = g.attributes, size = D.size, n = Math.min(SHARDS, 1100 * Math.max(.75, size)) * (K.view().lite ? .5 : 1) | 0, L = partsOf(e), v = new T.Vector3(), pts = []; let lo = 1e9, hi = -1e9; if (!L.length) return [0, 1];
    for (let k = 0; k < n; k++) { const o = e.farSkin || pickPart(L); skinPoint(o, Math.random() * o.geometry.attributes.position.count | 0, v); pts.push(v.x, v.y, v.z); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
    const mid = (lo + hi) / 2, f = Math.sqrt(size); let cx = 0, cz = 0; for (let k = 0; k < n; k++) { cx += pts[k * 3] / n; cz += pts[k * 3 + 2] / n; }
    const W = D.boom && e.wound, u = b.m.material.uniforms; u.boom.value = D.boom ? 1 : 0; u.low.value = K.height(cx, cz);
    if (D.boom) { // it bursts from the place you struck, away from you
      const o = W ? W.p.clone() : new T.Vector3(cx, mid, cz), dir = W ? W.dir : new T.Vector3(); o.lerp(v.set(cx, mid, cz), .35); if (W) o.addScaledVector(dir, -.25 * size);
      for (let k = 0; k < n; k++) { v.set(pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2]); const x = v.x, y = v.y, z = v.z; v.sub(o); const l = v.length() || .1, big = Math.random() < .10, s = (big ? rand(3, 6.5) : rand(2.5, 12) * rand(.5, 1)) * f; v.divideScalar(l); v.x += rand(-.45, .45); v.y += rand(-.25, .6); v.z += rand(-.45, .45); v.multiplyScalar(s); const back = v.dot(dir); if (back < 0) v.addScaledVector(dir, -back * .45); v.addScaledVector(dir, 2.4 * f);
        from.setXYZW(k, x, Math.max(y, u.low.value + .04), z, Math.min(.02, l * .009)); push.setXYZW(k, v.x, v.y + 1.4 * f, v.z, rand(.55, LIFE - .1)); turn.setXYZW(k, rand(-1, 1) || .1, rand(-1, 1), rand(-1, 1), (big ? rand(.17, .30) : rand(.045, .14)) * f); }
    } else for (let k = 0; k < n; k++) { const x = pts[k * 3], y = pts[k * 3 + 1], z = pts[k * 3 + 2], far = Math.random() < .14 ? 2.1 : 1;
      from.setXYZW(k, x, Math.max(y, K.height(x, z) + .04), z, clamp((hi - y) / (hi - lo || 1), 0, 1) * D.brk * .92 + rand(0, .07)); push.setXYZW(k, ((x - cx) * .75 + rand(-.7, .7) * f) * far, (rand(.5, 2.3) * f + (y - mid) * .4) * (far > 1 ? 1.2 : 1), ((z - cz) * .75 + rand(-.7, .7) * f) * far, rand(.75, LIFE - .05));
      turn.setXYZW(k, rand(-1, 1) || .1, rand(-1, 1), rand(-1, 1), rand(.06, .155) * f); }
    from.needsUpdate = push.needsUpdate = turn.needsUpdate = true; g.instanceCount = n; b.t = D.boom ? .012 : 0; b.end = D.brk + LIFE; b.size = size; b.boom = D.boom; b.m.visible = true; halo[i].position.set(cx, mid + .35, cz); return [lo, hi];
  };
  // Everything a defeat needs, made once and kept: samples of the glass and the cuts for each kind of body among these characters. Hand them to SMOOTH.prime.
  const kept = new Map(), D0 = { U: { glow: { value: 0 }, crack: { value: 0 }, cut: { value: 1e5 }, size: { value: 1 }, toBody: { value: new T.Matrix4() } } };
  const warm = (list, lamps) => { // lamps: how many are lit, since that is built into each shader
    const out = []; list.forEach(e => e.b.traverse(o => { if (!solid(o)) return; const m = o.material, c = o.geometry.attributes.color, k = [!!o.isSkinnedMesh, !!m.vertexColors, c ? c.itemSize : 0, m.side, lamps].join(); let q = kept.get(k);
      if (!q) { const f = {}, t = new T.Mesh(o.geometry, m); t.updateMatrixWorld(); layer(f, t); q = [glass(D0, m, NONE), t.userData.cut.q.material]; kept.set(k, q); }
      if (out.some(s => s.userData.k === k)) return; q.forEach(mat => { const s = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, mat) : new T.Mesh(o.geometry, mat); if (o.isSkinnedMesh) s.bind(o.skeleton, o.bindMatrix); s.castShadow = mat === q[0]; s.userData.k = k; s.position.y = -300; out.push(s); }); }));
    return out;
  };
  const begin = (e, o) => e.dying = Object.assign({ t: 0, swaps: [], U: { glow: { value: 0 }, crack: { value: 0 }, cut: { value: 1e5 }, size: { value: o.size }, toBody: { value: new T.Matrix4() } } }, o);
  const advance = (e, D, dt) => { // runs one shatter; true once the body is gone
    D.t += dt;
    if (!D.m && D.t > D.turn) { // every solid part becomes glass; outlines, faces and wings vanish
      D.m = new Map(); const all = []; e.b.traverse(q => { if ((q.isMesh || q.isSprite) && !q.userData.fx) all.push(q); });
      for (const q of all) { D.swaps.push([q, q.material, q.visible, q.castShadow]); if (!solid(q)) { q.visible = false; if (!D.keep && !Array.isArray(q.material)) q.material.dispose(); continue; } if (!D.m.has(q.material)) { D.m.set(q.material, glass(D, q.material, e.cuts || NONE)); if (!D.keep) q.material.dispose(); } q.material = D.m.get(q.material); }
    }
    e.b.updateWorldMatrix(true, false); D.U.toBody.value.copy(e.b.matrixWorld).invert(); D.U.glow.value = D.boom ? .45 + .55 * smooth(0, D.at, D.t) : smooth(D.turn, D.turn + .31, D.t); D.U.crack.value = D.boom ? .5 + 1. * smooth(0, D.at, D.t) : smooth(D.at - .2, D.at, D.t); if (e.fade) e.fade.value = 1 - D.U.glow.value;
    if (D.t >= D.at && !D.span) { D.span = shatter(e, D); K.glass(e, D); }
    if (D.span && D.boom) { D.U.cut.value = -1e5; e.b.visible = !!D.keep; } else if (D.span) { const [lo, hi] = D.span, k = (D.t - D.at) / D.brk; D.U.cut.value = hi + .25 * D.size - k * (hi - lo + .55 * D.size); if (k > .45 && !D.dark) { D.dark = 1; D.swaps.forEach(([q]) => { q.castShadow = false; }); } }
    return D.t >= D.at + D.brk;
  };
  const die = (e, dt) => { // enemies: the last blow turns them to cracked glass for the blink the blade is stuck in them, then they burst. Bosses topple first
    if (!e.boss) { let D = e.dying; if (!D) { D = begin(e, { boom: 1, turn: -1, at: .14, brk: .05, size: clamp((e.tall || 2) / 2.25, .75, 1.6) }); D.rx = e.b.rotation.x; D.rz = e.b.rotation.z; D.y0 = e.b.position.y; if (e.bar) e.bar.b.visible = false; }
      const q = 1 - (1 - clamp(D.t / D.at, 0, 1)) ** 2, a = e.fs || 0, j = K.calm ? 0 : .022; e.b.rotation.x = D.rx - Math.cos(a) * .30 * q; e.b.rotation.z = D.rz + Math.sin(a) * .30 * q; e.b.position.y = D.y0 + .10 * q; e.b.position.x = rand(-j, j); e.b.position.z = rand(-j, j); e.b.scale.setScalar(1 + .05 * q); return advance(e, D, K.raw && K.raw() || dt); } // its clock runs through the frozen moment
    const D = e.dying || begin(e, Object.assign({ turn: .07, y0: e.b.position.y, lift: e.boss ? .5 : e.lift || e.rad * .35 }, e.boss ? { fall: 1.15, at: 1.3, brk: 1.3, size: 2.2 } : { fall: .42, at: .5, brk: .8, size: clamp((e.tall || 2) / 2.25, .75, 1.6) }));
    const f = clamp((D.t + dt) / D.fall, 0, 1), q = f * f * (1 + .12 * Math.sin(f * Math.PI)); if (e.bar) e.bar.b.visible = false;
    if (e.boss) e.b.rotation.x = q * 1.45; else e.b.rotation.z = q * 1.5 * (e.fall || 1); e.b.position.y = mix(D.y0, D.lift, q); if (f >= 1 && !D.thud) { D.thud = 1; K.thud(e); }
    return advance(e, D, dt);
  };
  let people = [];
  const faint = c => { if (c.dying) return; begin(c, { keep: 1, turn: .25, at: .68, brk: .85, size: .9 }); people.push(c); }; // people: their own pose does the falling
  const revive = c => { const D = c.dying; wipe(c); healing = healing.filter(q => q !== c); if (!D) return; D.swaps.forEach(([q, m, vis, sh]) => { q.material = m; q.visible = vis; q.castShadow = sh; }); if (D.m) D.m.forEach(m => m.dispose()); c.b.visible = true; c.dying = null; people = people.filter(q => q !== c); };

  const tick = dt => {
    clock.value += dt; people = people.filter(c => { if (!advance(c, c.dying, dt)) return true; c.b.visible = false; return false; });
    marked = marked.filter(e => { if (clock.value < e.cutEnd) return true; wipe(e); return false; });
    healing = healing.filter(e => { if (!e.fade) return false; e.fade.value -= dt / 1.4; if (e.fade.value > 0) return true; wipe(e); return false; });
    bursts.forEach((b, i) => { const s = halo[i]; b.t += dt; b.m.visible = s.visible = b.t < b.end; b.m.material.uniforms.t.value = b.t; const k = b.end ? b.t / b.end : 1; s.material.opacity = b.boom ? .42 * Math.exp(-b.t * 16) + .10 * (1 - smooth(.2, .8, k)) : .3 * smooth(0, .12, k) * (1 - smooth(.35, .95, k)); s.scale.setScalar((b.boom ? 2.2 + 3.4 * (1 - Math.exp(-b.t * 9)) : 4.2 + 2 * k) * b.size); if (s.visible) s.position.y += dt * .25; });
  };
  const clear = () => { bursts.forEach((b, i) => { b.t = 99; b.end = 0; b.m.visible = halo[i].visible = false; }); streak.geometry.attributes.mid.array.fill(-99); streak.geometry.attributes.mid.needsUpdate = true; };
  const init = kit => { K = kit; makeStreaks(); makeShards(); };
  return { init, warm, hit, die, faint, revive, heal, tick, clear, cutU, cutGLSL, clock };
})();
