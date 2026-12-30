/* What your own sword looks like while you fight through his eyes: the arc of light behind the blade, the glow of a skill, crescents that fly
   off a heavy blow, the sparks when it bites, and the small kick you feel. Loaded before game.js.
   The arc is drawn from the same poses the arms use (FPV.sample), so it follows the blade exactly at any frame rate, and it is fixed to
   your eyes, so turning or stepping forward never tears it.
     BLADE.init(kit)      BLADE.start(key, k)  a move begins, k: charge of a heavy attack      BLADE.tick(dt, s)  every frame, after FPV.frame
     BLADE.strike(key)    the moment a move lands      BLADE.land(...)  it hit somebody      BLADE.scrape(...)  it hit a tree, a rock or a wall
     BLADE.clash(big)     your blade stops another one
   A new move: give it a line in LOOK. Without one it gets the plain look. */
window.BLADE = (() => {
  // hue: colour. out: how far the light reaches past the tip (1 = the tip). gain: brightness. hold: seconds the arc stays. kick: how hard you feel it
  const PLAIN = { hue: 0x58c8ff, out: 1.06, gain: 1, hold: .085, kick: .5 }, LOOK = {
    s3: { hue: 0x7ad4ff, out: 1.14, gain: 1.2, hold: .10, kick: .9 },
    heavy: { hue: 0xffa63a, out: 1.22, gain: 1.35, hold: .13, kick: 1.2, skill: 1 },
    art0: { hue: 0x2f86ff, out: 1.4, gain: 1.5, hold: .15, kick: 1.1, skill: 1 },
    art1: { hue: 0x5dffc0, out: 1.2, gain: 1.6, hold: .14, kick: .8, skill: 1 },
    art2: { hue: 0x8a42ff, out: 1.32, gain: 1.3, hold: .13, kick: .7, skill: 1 },
    art3: { hue: 0xff6a2a, out: 1.4, gain: 1.7, hold: .16, kick: 1.8, skill: 1 },
    link: { hue: 0xff7ac8, out: 1.4, gain: 1.6, hold: .14, kick: 1, skill: 1 },
  };
  const look = k => LOOK[k] || PLAIN, N = 44, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = (a = 1, b = 0) => b + (a - b) * Math.random(), ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  let K, T, arcs = [], waves = [], glow, rush, len = 1, clock = 0, heat = 0, heatC, full = 0, zoom = 0, fast = 0; const v1 = [], tmp = {};
  const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }`, END = `
        if (!(gl_FragColor.r + gl_FragColor.g + gl_FragColor.b + gl_FragColor.a >= 0.)) discard; // never a black hole: raising a number below zero to a power has no answer on many graphics cards
        #include <encodings_fragment>
      }`;
  const mat = (vs, fs, u, o = {}) => new T.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: NOISE + fs + END, uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }, o));
  const show = (geo, m, order) => { const q = new T.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = order; q.visible = false; q.userData.fx = 1; K.scene.add(q); return q; };

  const makeArc = () => { // a strip from the guard to past the tip. at: age, place along the blade, strength
    const g = new T.BufferGeometry(), ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('at', new T.BufferAttribute(new Float32Array(N * 6), 3).setUsage(T.DynamicDrawUsage)); for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    const m = mat(`attribute vec3 at; varying vec3 A; void main(){ A = at; gl_Position = projectionMatrix * vec4(position * .58, 1.); }`, // points are in front of the eye already. Drawn a little nearer than they are, so a body you cut through never hides the arc
      `varying vec3 A; uniform vec3 hue; uniform float gain, seed, tip; void main(){ float u = clamp(A.x, 0., 1.), v = A.y, s = A.z * smoothstep(0., .02, A.x); if (s < .004) discard;
        // the smear of a fast blade: a thin hard edge where the tip went and a smooth faint fan below it that narrows to a point. No streaks: they look like brush hairs
        float old = 1. - u, lo = mix(-.35, .86, pow(u, .6)), body = smoothstep(lo, 1., v) * smoothstep(1., .95, v), w = mix(.12, .02, u), rim = smoothstep(tip - w, tip - w * .25, v) * smoothstep(tip + .05, tip, v), soft = ns(vec2(v * 2.5 + seed, u * 1.5));
        float a = s * old * sqrt(old), wide = body * sqrt(body) * (.62 + .25 * soft);
        vec3 c = hue * wide * 1.1 * gain + mix(hue, vec3(1.), .8 / max(gain, 1.)) * rim * 2.3 + mix(hue, vec3(1.), .45) * wide * smoothstep(.45, 0., u) * .9;
        gl_FragColor = vec4(c * a, clamp((wide * .2 + rim * .5) * a, 0., .6));`, { hue: { value: new T.Color() }, gain: { value: 1 }, seed: { value: 0 }, tip: { value: 1 } });
    return { q: show(g, m, 5), key: '', t: 0, on: false }; };
  const makeWave = () => { // a crescent, or a whole ring when span is pi, lying in its own flat plane
    const g = new T.PlaneGeometry(2, 1, 56, 1), m = mat(`uniform float span, rad, thick; varying vec2 U; void main(){ U = vec2(position.x, position.y + .5); float a = position.x * span, w = span > 3. ? 1. : pow(max(1. - position.x * position.x, 0.), .6), r = rad - thick * w * (1. - U.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, 0., cos(a) * r, 1.); }`,
      `varying vec2 U; uniform vec3 hue; uniform float k, gain, spin, seed, span; void main(){ float n = ns(vec2(U.y * 9. + seed, U.x * 5. - spin)), tail = span > 3. && span < 3.145 ? smoothstep(-.1, 1., fract(U.x * .5 + .5 - spin * .16)) : 1., rim = smoothstep(.78, .92, U.y) * smoothstep(1., .95, U.y), body = smoothstep(k * .5, 1., U.y) * smoothstep(1., .93, U.y), a = (1. - k) * tail * smoothstep(0., .08, k + .03);
        vec3 c = hue * body * (.4 + 1.1 * n) * gain * 1.2 + mix(hue, vec3(1.), .4) * rim * 1.7; gl_FragColor = vec4(c * a, clamp((body * .6 + rim * .6) * a, 0., .8));`, { hue: { value: new T.Color() }, span: { value: 1 }, rad: { value: 1 }, thick: { value: .5 }, k: { value: 0 }, gain: { value: 1 }, spin: { value: 0 }, seed: { value: 0 } });
    return { q: show(g, m, 5), t: 9, life: 1, o: {} }; };
  const makeGlow = () => show(new T.PlaneGeometry(2, 2), mat(`uniform vec3 a, b; uniform float w; varying vec2 U; void main(){ U = position.xy; vec3 d = normalize(b - a), m = mix(a, b, U.y * .5 + .5) + d * U.y * w * .8, s = normalize(cross(d, normalize(m)) + 1e-5); gl_Position = projectionMatrix * vec4((m + s * U.x * w) * .94, 1.); }`,
    `varying vec2 U; uniform vec3 hue; uniform float k, now, run; void main(){ float x = abs(U.x), e = smoothstep(1., .78, abs(U.y)), n = ns(vec2(U.x * 3.5, U.y * 5. - now * 9.)), core = smoothstep(.20, .05, x) * .55, g = pow(max(1. - x, 0.), 2.6), lick = g * (.35 + 1.0 * n), glint = exp(-(U.y - run) * (U.y - run) * 49.) * g * 3.; float a = e * k; gl_FragColor = vec4((hue * (lick * 1.2 + core) + vec3(1.) * (core * .22 + glint)) * a, clamp((core * .35 + g * .16) * a, 0., .6));`,
    { a: { value: new T.Vector3() }, b: { value: new T.Vector3() }, w: { value: .12 }, hue: { value: new T.Color() }, k: { value: 0 }, now: { value: 0 }, run: { value: -9 } }), 6);
  const makeRush = () => show(new T.PlaneGeometry(2, 2), mat(`varying vec2 U; void main(){ U = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`, // streaks along the sides while you rush forward
    `varying vec2 U; uniform vec3 hue; uniform float k, now; void main(){ float r = length(U * vec2(1., .8)), a = atan(U.y, U.x), id = floor(a * 26.), q = h2(vec2(id, 3.)), line = smoothstep(.5, .08, abs(fract(a * 26.) - .5)) * step(.55, q), run = fract(log(r + .02) * .8 - now * (2.4 + q * 2.) + q * 9.), s = line * smoothstep(0., .5, run) * smoothstep(1., .82, run) * smoothstep(.5, 1.05, r); gl_FragColor = vec4(mix(hue, vec3(1.), .5) * s * k, s * k * .3);`,
    { hue: { value: new T.Color() }, k: { value: 0 }, now: { value: 0 } }, { depthTest: false }), 9);
  const init = kit => { K = kit; T = K.T; heatC = new T.Color(); arcs = [makeArc(), makeArc(), makeArc()]; waves = Array.from({ length: 7 }, makeWave); glow = makeGlow(); rush = makeRush(); flare = makeFlare(); for (let i = 0; i < 6; i++) v1.push(new T.Vector3()); tmp.q = new T.Quaternion(); tmp.e = new T.Euler(0, 0, 0, 'YXZ'); tmp.c = new T.Color(); };

  /* ---------- From a pose to a point in front of the eye ---------- */
  const E = () => FPV.EYE, spot = (q, far, out) => { const l = Math.hypot(q[3], q[4], q[5]) || 1, e = E(); return out.set(-(q[0] + q[3] / l * far - e[0]), q[1] + q[4] / l * far - e[1], -(q[2] + q[5] / l * far - e[2])); };
  const flight = (key, t) => { const a = spot(FPV.sample(key, t - .018), len, v1[3]), b = spot(FPV.sample(key, t + .018), len, v1[4]); return b.sub(a).applyQuaternion(K.cam().quaternion).normalize(); }; // which way the tip is moving, in the world
  const ahead = (d, up = 0, side = 0) => { const c = K.cam(), v = v1[5].set(side, up, -d).applyQuaternion(c.quaternion).add(c.position); return v; };
  const paint = (s, step) => { // fill one strip with where the blade has been for the last moments
    const L = look(s.key), g = s.q.geometry, p = g.attributes.position.array, at = g.attributes.at.array, out = len * (L.out + (s.k || 0) * .2), A = v1[0], B = v1[1], C = v1[2]; let any = 0, first = true; const m = FPV.M[s.key], till = m ? m.cut || m[m.length - 2][0] : 9; /* the way back to guard leaves no light */
    for (let i = 0; i < N; i++) { const u = i / (N - 1), t = s.t - u * L.hold, q = FPV.sample(s.key, Math.max(t, 0)); spot(q, len * .22, A); spot(q, out, B); let v = 0; if (!first) v = C.distanceTo(B) / (L.hold / (N - 1)); first = false; C.copy(B); const k = t <= s.t0 || t > s.end || t > till ? 0 : ease((v - 5) / 13) * step; if (i === 1) at[2] = at[5] = k; any = Math.max(any, k * (1 - u));
      p.set([A.x, A.y, A.z, B.x, B.y, B.z], i * 6); at.set([u, .22 / out * len, k, u, 1, k], i * 6); }
    g.attributes.position.needsUpdate = g.attributes.at.needsUpdate = true; const U = s.q.material.uniforms; U.hue.value.copy(tmp.c.set(L.hue)); U.gain.value = L.gain + (s.k || 0) * .8; U.tip.value = len / out; s.q.visible = any > .01; return any; };

  /* ---------- Crescents ---------- */
  const wave = o => { const w = waves.reduce((a, b) => b.t / b.life > a.t / a.life ? b : a), U = w.q.material.uniforms; Object.assign(w, { t: -(o.wait || 0), life: o.life || .3, o }); w.q.position.copy(o.at); w.q.quaternion.copy(o.turn); U.hue.value.set(o.hue); U.span.value = o.span || 1; U.thick.value = o.thick || .5; U.gain.value = o.gain || 1.3; U.seed.value = rnd(50); return w; };
  const facing = (tilt, lean = -.24) => { const c = K.cam(); tmp.e.setFromQuaternion(c.quaternion, 'YXZ'); return tmp.q.setFromEuler(new T.Euler(lean, tmp.e.y + Math.PI, tilt, 'YXZ')).clone(); }; // flat side leaning towards you, so that you see the whole crescent
  const send = (hue, tilt, r0, r1, life, thick, d = .5, gain) => { const c = K.cam(), f = new T.Vector3(0, 0, -1).applyQuaternion(c.quaternion); wave({ hue, at: c.position.clone().addScaledVector(f, d - r0 + .7).add(new T.Vector3(0, -.42, 0)), turn: facing(tilt), span: 1.05, thick, r0, r1, go: f.multiplyScalar(5), life, gain }); };

  /* ---------- Moments ---------- */
  const punch = (p, r) => { if (window.FPV) FPV.punch(p, r); };
  const start = (key, k = 0) => { const s = arcs.reduce((a, b) => a.on && !b.on ? b : a.on === b.on && b.t > a.t ? b : a); Object.assign(s, { key, t: key === 'heavy' ? .12 : 0, t0: key === 'heavy' ? .12 : 0, on: true, live: true, end: 9, k }); arcs.forEach(q => { if (q !== s && q.live) { q.live = false; q.end = q.t; } }); s.q.material.uniforms.seed.value = rnd(40); full = 0;
    if (key === 'art1' && FPV.live) { const c = K.cam(), f = new T.Vector3(0, 0, -1).applyQuaternion(c.quaternion); for (let i = 0; i < 3; i++) wave({ hue: LOOK.art1.hue, at: ahead(2.2 + i * 1.6, -.1).clone(), turn: facing(0, -Math.PI / 2 - .02), span: Math.PI, thick: .35, r0: .25, r1: 1.5 - i * .2, spin: 6, life: .34, wait: i * .06, gain: 1.2 }); } if (k >= 1) zoom = 9; }; // the rings: air you dash through
  const strike = (key, n, k = 0) => { // the frame a move lands, whether or not somebody is there
    const L = look(key); if (!FPV.live) return; const P = K.P;
    if (key === 'art0') { send(L.hue, .14, 1.2, 4.0, .36, 1.5); }
    if (key === 'heavy' && k > .25) send(L.hue, -1.0, .9, 2 + k * 1.6, .28, .45 + k * .35, .5, 1 + k * .6);
    if (key === 'heavy' && k >= 1) {  ring(P, 3.6, L.hue); }
    if (key === 'art2' || key === 'link') { const at = new T.Vector3(P.x, P.y + .95 + .16 * (n % 2), P.z); wave({ hue: L.hue, at, turn: new T.Quaternion().setFromEuler(new T.Euler(n % 2 ? .10 : -.12, rnd(6), n % 2 ? -.08 : .1)), span: Math.PI, thick: .9, r0: 1.5, r1: key === 'link' ? 6 : 3.7, spin: n % 2 ? 9 : -9, life: .38, stick: 1 }); }
    if (key === 'art3') { const at = new T.Vector3(P.x, P.y + .12, P.z); wave({ hue: L.hue, at, turn: new T.Quaternion(), span: Math.PI, thick: 1.4, r0: 1, r1: 6.5, spin: 3, life: .5, gain: 1.6 }); send(0xffa050, -1.05, 1, 3.6, .3, .9); quake(P); }
    punch(L.kick * (key[0] === 's' ? .35 : .55), 0); };
  const ring = (P, r, hue) => K.air('ring', P.x, P.y + .05, P.z, r, hue, 2.2, .5);
  const quake = P => { const d = ahead(2.2).clone(), y = K.height(d.x, d.z); for (let i = 0; i < 46; i++) { const a = rnd(6.283), s = rnd(7, 2); K.air('emit', 0, d.x, y + .08, d.z, Math.cos(a) * s, rnd(6, 1.5), Math.sin(a) * s, rnd(.9, .4), rnd(.05, .02), .004, i % 3 ? 0xff7a2a : 0xffd890, 4, 11, .8); } K.air('puff', d.x, y, d.z, 14, 0xb8a488, 2); K.air('pillar', d.x, y, d.z, .8, 5, 0xff8a3a, .45, .8); };
  // the blade bites: sparks and red slivers fly the way it was going. at: where. big: a heavy or lucky blow
  const land = (at, e, key, t, big, block) => {
    if (!at || !FPV.live) return; const L = look(key), f = flight(key, t).clone(), c = K.cam(), toMe = c.position.clone().sub(at).normalize(), many = big ? 1.7 : 1, p = at.clone().addScaledVector(toMe, .12), go = (s, j) => [f.x * s + rnd(j, -j) + toMe.x * s * .25, f.y * s + rnd(j, -j) + rnd(1.6, .2), f.z * s + rnd(j, -j) + toMe.z * s * .25];
    if (block) { clash(false, p); return; }
    for (let i = 0; i < 20 * many; i++) K.air('emit', 0, p.x, p.y, p.z, ...go(rnd(9, 2.5), 1.9), rnd(.5, .2), rnd(.026, .012), .003, i % 3 ? L.hue : 0xffffff, 4.2, 7, 1.6);
    for (let i = 0; i < 9 * many; i++) K.air('emit', 3, p.x + rnd(.12, -.12), p.y + rnd(.12, -.12), p.z + rnd(.12, -.12), ...go(rnd(4.5, 1), 1.3), rnd(1, .5), rnd(.055, .02), .01, i % 4 ? 0xff2a38 : 0xff8a7a, 2.6, 2.4, 1.6);
    K.air('emit', 1, p.x, p.y, p.z, 0, 0, 0, big ? .18 : .12, big ? .42 : .26, big ? .7 : .4, L.hue, big ? .8 : .6); K.air('emit', 1, p.x, p.y, p.z, 0, 0, 0, .08, big ? .17 : .11, .05, 0xffffff, 1.8);
    const side = v1[2].copy(f).applyQuaternion(tmp.q.copy(c.quaternion).invert()); const hard = big ? 1.7 : 1.15; punch(-side.y * 1.5 * hard * L.kick - .35, -side.x * 2.0 * hard * L.kick); FPV.jar(side.x * 2.3 * hard, -side.y * 2.3 * hard); zoom = big ? -7 : -3.5; // you feel it: the head snaps with the cut, the hands are thrown back, the view closes in
    wave({ hue: 0xffffff, at: p.clone(), turn: facing(0, -Math.PI / 2 + tmpPitch()), span: Math.PI, thick: big ? .30 : .18, r0: .06, r1: big ? 1.15 : .62, spin: 0, life: big ? .17 : .12, gain: .7 }); if (big) { const y = K.height(e.x, e.z); K.air('puff', e.x, y, e.z, 9, 0xb8a488, 1.3); } };
  const tmpPitch = () => { tmp.e.setFromQuaternion(K.cam().quaternion, 'YXZ'); return -tmp.e.x; };
  // steel on steel (or on bark, or stone), just ahead of you
  const parry = () => { // the full clash: your blade meets theirs and beats it aside
    const c = K.cam(), p = (tmp.mid && tmp.seen === clock ? v1[0].copy(tmp.mid).lerp(ahead(1.25, -.02), .35) : ahead(1, -.05)).clone(), Q = c.quaternion, out = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(Q);
    for (let i = 0; i < 90; i++) { const fan = i % 3, a = fan ? rnd(.55, -.55) + (fan > 1 ? 2.55 : .35) : rnd(6.283), s = rnd(fan ? 11 : 6, 2), v = out(Math.cos(a) * s, Math.sin(a) * s + .6, rnd(1.2, -2.4)); const o = rnd(.055, .012); K.air('emit', 0, p.x + v.x * o, p.y + v.y * o, p.z + v.z * o, v.x, v.y, v.z, rnd(.6, .18), rnd(.024, .008), .002, i % 4 ? 0xffb347 : 0xffffff, 5.5, 8, 1.4); } // two fans of sparks, off both edges
    K.air('strike', p.x, p.y, p.z, K.height(p.x, p.z)); // and heavy ones that fall and skip on the ground
    K.air('emit', 1, p.x, p.y, p.z, 0, 0, 0, .07, .13, .05, 0xffffff, 1.6); K.air('emit', 1, p.x, p.y, p.z, 0, 0, 0, .20, .30, .62, 0xffa94a, .4);
    star = { t: 0, p, a: rnd(.5, .2) }; const flat = facing(0, -Math.PI / 2 + tmpPitch()); wave({ hue: 0xffe2b0, at: p, turn: flat, span: 3.15, thick: .13, r0: .05, r1: 1.7, life: .24, gain: .6 }); wave({ hue: 0xffa84a, at: p, turn: flat, span: 3.15, thick: .09, r0: .05, r1: 2.6, life: .34, wait: .035, gain: .6 });
    heat = 1.25; heatC.set(0xffc070); zoom = -9; punch(-1.9, .9); FPV.jar(-1.6, 2.6); };
  let star = null; // the cross of light where the blades touch
  const twinkle = dt => { if (!star) { flare.visible = false; return; } star.t += dt; const k = star.t / .20, U = flare.material.uniforms; if (k >= 1) { star = null; flare.visible = false; return; } flare.visible = true; U.at.value.copy(star.p); U.k.value = 1 - k; U.size.value = .55 + .75 * (1 - (1 - k) * (1 - k)); U.tilt.value = star.a; };
  const makeFlare = () => show(new T.PlaneGeometry(2, 2), mat(`uniform vec3 at; uniform float size; varying vec2 U; void main(){ U = position.xy; vec4 c = viewMatrix * vec4(at, 1.); c.xy += position.xy * size * max(.6, -c.z) * .62; gl_Position = projectionMatrix * c; }`,
    `varying vec2 U; uniform float k, tilt; void main(){ float c = cos(tilt), s = sin(tilt); vec2 p = mat2(c, s, -s, c) * U; float r = length(U), e = max(1. - r, 0.); float a = exp(-abs(p.y) * 70.) * max(1. - abs(p.x), 0.), b = exp(-abs(p.x) * 90.) * max(1. - abs(p.y) * 1.7, 0.), g = exp(-r * 9.); vec3 col = vec3(1., .93, .8) * (a * a * 2.6 + b * b * 1.8) + vec3(1., .62, .25) * g * 1.5; gl_FragColor = vec4(col * k * k * e, 0.);`,
    { at: { value: new T.Vector3() }, k: { value: 0 }, size: { value: 1 }, tilt: { value: 0 } }, { depthTest: false }), 8); let flare;
  const clash = (big, at) => { if (!FPV.live) return; if (big) return parry(); const p = at || ahead(.95, -.12).clone(), c = K.cam(), n = big ? 46 : 18; for (let i = 0; i < n; i++) { const a = rnd(6.283), s = rnd(big ? 6.5 : 4, 1.2), v = new T.Vector3(Math.cos(a) * s, Math.sin(a) * s * .8 + 1, rnd(1.4, -.8)).applyQuaternion(c.quaternion); K.air('emit', 0, p.x, p.y, p.z, v.x, v.y, v.z, rnd(.7, .25), rnd(big ? .026 : .017, .009), .003, i % 3 ? 0xffb850 : 0xfff0c8, 5, 9, 1.2); }
    K.air('emit', 1, p.x, p.y, p.z, 0, 0, 0, big ? .2 : .12, big ? .5 : .26, big ? .8 : .4, 0xffd890, big ? 1.6 : 1.1); if (big) { send(0xffe6b0, 0, .3, 1.7, .26, .25, .45, 1.4); zoom = 5; } punch(big ? -1 : -.45, rnd(.5, -.5)); };
  const scrape = (at, kind, key, t) => { const f = flight(key, t).clone(), wood = kind === 'wood'; for (let i = 0; i < (wood ? 16 : 26); i++) { const s = rnd(4.5, 1); K.air('emit', wood ? 6 : 0, at.x, at.y, at.z, f.x * s + rnd(1.6, -1.6), f.y * s + rnd(2.6, .2), f.z * s + rnd(1.6, -1.6), rnd(.9, .35), wood ? rnd(.016, .006) : rnd(.014, .007), .004, wood ? (i % 3 ? 0x7a5230 : 0xc89a62) : i % 3 ? 0xffb050 : 0xfff0c0, wood ? .9 : 4.6, 9, 1); } if (wood) for (let i = 0; i < 3; i++) K.air('emit', 2, at.x, at.y, at.z, f.x * rnd(1, .2), rnd(.5), f.z * rnd(1, .2), rnd(.8, .4), .06, .34, 0xb89a70, .5, 0, 2); K.air('emit', 1, at.x, at.y, at.z, 0, 0, 0, .1, wood ? .15 : .28, .3, wood ? 0xffe0b0 : 0xffc870, wood ? .5 : 1.3); punch(.2, look(key).kick * (f.x > 0 ? .7 : -.7)); };
  const mow = (key, t) => { const f = flight(key, t).clone(), p = ahead(1.7).clone(), y = K.height(p.x, p.z); for (let i = 0; i < 12; i++) { const a = rnd(.9, -.9); K.air('emit', 6, p.x + f.x * a, y + rnd(.65, .35), p.z + f.z * a, f.x * rnd(3, .6) + rnd(.5, -.5), rnd(2.4, .8), f.z * rnd(3, .6) + rnd(.5, -.5), rnd(1.3, .6), rnd(.020, .009), .006, i % 3 ? 0x8fc24a : 0xc9e07a, .75, 4.5, 1.5); } }; // grass flies when you swing through it

  /* ---------- Each frame. s: { mv: the running move or '', t: its time, c: charge 0..1 or -1, rush: 0..1, blade: [base, tip] in the world, calm } ---------- */
  const tick = (dt, s) => {
    clock += dt; const live = FPV.live, cam = K.cam(); if (!live) { arcs.forEach(a => { a.on = false; a.q.visible = false; }); waves.forEach(w => { w.t = 9; w.q.visible = false; }); glow.visible = rush.visible = flare.visible = false; star = null; heat = zoom = fast = 0; return; }
    twinkle(dt); if (s.blade) { tmp.mid = (tmp.mid || new T.Vector3()).copy(s.blade[0]).lerp(s.blade[1], .55); tmp.seen = clock; } if (s.blade) len = clamp(s.blade[0].distanceTo(s.blade[1]) + .16, .6, 1.6);
    for (const a of arcs) { if (!a.on) continue; if (a.live && s.mv) a.t = s.t; else { if (a.live) a.end = a.t; a.live = false; a.t += dt; } // cut short: the light fades where the blade stopped
      if (!paint(a, 1) && a.t > .3 + look(a.key).hold && !a.live) { a.on = false; a.q.visible = false; } if (a.t > 2) { a.on = false; a.q.visible = false; } }
    for (const w of waves) { if (w.t >= w.life) { w.q.visible = false; continue; } w.t += dt; const k = clamp(w.t / w.life, 0, 1), o = w.o, U = w.q.material.uniforms; w.q.visible = w.t > 0 && k < 1; if (o.go) w.q.position.addScaledVector(o.go, dt * (1 - k)); if (o.stick) { w.q.position.x = K.P.x; w.q.position.z = K.P.z; } U.rad.value = o.r0 + (o.r1 - o.r0) * (1 - Math.pow(1 - k, 2.2)); U.k.value = k; U.spin.value = (o.spin || 1) * w.t * 3; }
    // the blade itself lights up: slowly while you charge, at once for a skill
    const L = look(s.mv), c = s.c >= 0 ? s.c : 0, want = s.c >= 0 ? .35 + .9 * c : s.mv ? L.skill ? 1.15 : .42 : 0; heat += (want - heat) * (1 - Math.exp(-(want > heat ? 26 : 7) * dt)); if (s.c >= 0 || s.mv) heatC.lerp(tmp.c.set(s.c >= 0 ? LOOK.heavy.hue : L.hue), 1 - Math.exp(-20 * dt));
    const U = glow.material.uniforms; glow.visible = heat > .02 && !!s.blade; if (glow.visible) { cam.updateMatrixWorld(); const inv = tmp.m = (tmp.m || new T.Matrix4()).copy(cam.matrixWorld).invert(); U.a.value.copy(s.blade[0]).applyMatrix4(inv); U.b.value.copy(s.blade[1]).applyMatrix4(inv); U.k.value = heat; U.hue.value.copy(heatC); U.now.value = clock; U.w.value = .085 + .07 * Math.min(1, c + (L.skill ? .8 : 0)); if (c >= 1 && !full) { full = clock; zoom = 3; const p = s.blade[1]; K.air('emit', 1, p.x, p.y, p.z, 0, 0, 0, .18, .12, .03, 0xffd080, .8); for (let i = 0; i < 18; i++) { const a = rnd(6.283); K.air('emit', 0, p.x, p.y, p.z, Math.cos(a) * 1.8, Math.sin(a) * 1.8, rnd(1, -1), .35, .010, .002, 0xffd890, 5, 1, 1); } } if (s.c < 0) full = 0; U.run.value = full ? -1.2 + (clock - full) * 9 : -9;
      if (s.c >= 0 && (tmp.g = (tmp.g || 0) + dt * (22 + 40 * c)) > 1) while (tmp.g > 1) { tmp.g--; const u = rnd(), a = rnd(6.283), r = rnd(.45, .25), x = v1[0].copy(s.blade[0]).lerp(s.blade[1], u), o = v1[1].set(Math.cos(a) * r, Math.sin(a) * r, rnd(.1, -.1)).applyQuaternion(cam.quaternion); K.air('emit', 1, x.x + o.x, x.y + o.y, x.z + o.z, -o.x * 2.6, -o.y * 2.6, -o.z * 2.6, .38, .012, .020, 0xffb850, 3.4); } } // light gathers on the blade
    fast += (((s.calm ? 0 : s.rush) || 0) - fast) * (1 - Math.exp(-14 * dt)); rush.visible = fast > .02; rush.material.uniforms.k.value = fast * .9; rush.material.uniforms.now.value = clock; rush.material.uniforms.hue.value.copy(heatC); zoom *= Math.exp(-9 * dt);
  };
   return { init, start, strike, land, scrape, clash, mow, tick, LOOK, look, get zoom() { return zoom; }, get heat() { return heat; }, dbg: { arcs: () => arcs, waves: () => waves } };
})();
