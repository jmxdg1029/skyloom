'use strict';
/* The air of the world: clouds with real depth, light you can see in the air, bloom, and every small thing that floats, falls or sparks.
   ATMOS.init(kit)      once, after the scene and the sky exist
   ATMOS.tick(dt)       every step of the game, moves the particles
   ATMOS.draw(...)      draws one picture: scene, then light in the air, then bloom, then the grade
   ATMOS.burst / puff / ring / pillar / shards   effects, called by game.js
   ATMOS.set(name)      auto, high, medium, low or classic (classic is the look from before this file)
   The clouds are marched into a round picture of the whole sky, a small tile each frame, so they cost the same on any screen size. */
window.ATMOS = (() => {
let T, K, ren, on = false, ok = false, deep = true, W = 0, H = 0; const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const TIERS = { // sky: side of the sky picture. steps: samples along each ray of light. half: how much smaller that picture is. many: share of the particles
  high: { sky: 1536, steps: 28, half: 2, many: 1, msaa: 4 }, medium: { sky: 1024, steps: 16, half: 3, many: .65, msaa: 4 }, low: { sky: 768, steps: 9, half: 4, many: .35, msaa: 2 }, classic: null };
const ORDER = ['high', 'medium', 'low'], KEY = 'skyloom-graphics'; let pick = 'auto', tier = 'high';

/* ---------- The mood of each place ---------- */
// cover: how much of the sky is cloud. mist: how thick the air is. low: metres the mist reaches up. shaft: strength of the light beams. glow: bloom. from: brightness where bloom starts
const MOOD = [
  { cover: .55, mist: .0065, low: 9, shaft: 1.0, glow: .62, from: 1.0, tint: 0xffffff },
  { cover: .52, mist: .0085, low: 8, shaft: 1.15, glow: .66, from: .95, tint: 0xffe6d0 },
  { cover: .64, mist: .0080, low: 7, shaft: .8, glow: .46, from: 1.35, tint: 0xf2f6ff },
  { cover: .57, mist: .0095, low: 10, shaft: 1.25, glow: .78, from: .85, tint: 0xffdfe8 },
], TOWN = { cover: .54, mist: .0032, low: 14, shaft: .7, glow: .55, from: 1.05, tint: 0xffffff }, CAVE = { cover: 0, mist: .024, low: 1.5, shaft: 0, glow: .7, from: .9, tint: 0xffffff }, ROOM = { cover: 0, mist: .02, low: 6, shaft: .55, glow: .6, from: .85, tint: 0xffffff };
const mood = {}; let where = '';

/* ---------- Shader parts ---------- */
const FSV = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const SAFE = 'vec3 ok3(vec3 c){ return c.r + c.g + c.b >= 0. ? min(c, vec3(24.)) : vec3(0.); }\n';
const pass = (fs, un, o = {}) => new T.ShaderMaterial(Object.assign({ vertexShader: FSV, fragmentShader: 'precision highp sampler3D;\n' + SAFE + fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false }, o));
const rt = (w = 4, h = 4, o = {}) => new T.WebGLRenderTarget(w, h, Object.assign({ type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }, o));
let quad, qs, qc; const draw = (m, t) => { quad.material = m; ren.setRenderTarget(t); ren.render(qs, qc); };
const SUNLIT = `uniform sampler2D sh; uniform mat4 shM; uniform float shOn;
float lit(vec3 p){ if (shOn < .5) return 1.; vec4 c = shM * vec4(p, 1.); vec3 q = c.xyz / c.w; vec2 e = abs(q.xy - .5) * 2.; float m = max(e.x, e.y); if (m > .99 || q.z > 1.) return OUT; float d = dot(texture2D(sh, q.xy), vec4(1. / 16777216., 1. / 65536., 1. / 256., 1.) * .99609375); return mix(step(q.z - .002, d), OUT, smoothstep(.82, .99, m)); }
`;

/* ---------- A block of 3D noise, drawn once by the graphics card ---------- */
let noise = null; const N3 = 64;
const makeNoise = () => {
  noise = new T.WebGL3DRenderTarget(N3, N3, N3, { depthBuffer: false }); const t = noise.texture; t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.generateMipmaps = false;
  const m = pass(`varying vec2 u; uniform float z;
    vec3 h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float per(vec3 p, float f){ p *= f; vec3 i = floor(p), q = fract(p), w = q * q * q * (q * (q * 6. - 15.) + 10.); float s = 0.; for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)), g = h3(mod(i + o, f) + 7.) * 2. - 1.; vec3 a = mix(1. - w, w, o); s += dot(g, q - o) * a.x * a.y * a.z; } return s; }
    float wor(vec3 p, float f){ p *= f; vec3 i = floor(p), q = fract(p); float d = 1.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z2 = -1; z2 <= 1; z2++) { vec3 o = vec3(float(x), float(y), float(z2)), r = o + h3(mod(i + o, f) + 3.) - q; d = min(d, dot(r, r)); } return 1. - sqrt(d); }
    void main(){ vec3 p = vec3(u, z); float a = (per(p, 4.) + per(p, 8.) * .5 + per(p, 16.) * .25) * .62 + .5, w = wor(p, 4.) * .6 + wor(p, 8.) * .28 + wor(p, 14.) * .12; gl_FragColor = vec4(clamp(a * .62 + w * .52 - .06, 0., 1.), wor(p, 6.) * .62 + wor(p, 12.) * .38, clamp(per(p, 3.) * .9 + per(p, 6.) * .45 + .5, 0., 1.), wor(p, 20.)); }`, { z: { value: 0 } });
  for (let i = 0; i < N3; i++) { m.uniforms.z.value = (i + .5) / N3; quad.material = m; ren.setRenderTarget(noise, i); ren.render(qs, qc); } ren.setRenderTarget(null); m.dispose();
};

/* ---------- Clouds ---------- */
// n: where you look. The sky picture is round: straight up is the middle, the horizon lies near the rim
const TILES = 8, SPREAD = 1.14; const C = { t: [], i: 0, cut: 0, mix: 0, fresh: true, seen: null };
let march, skyM, oldSky; const CL = { nz: { value: null }, a: { value: null }, b: { value: null }, s: { value: null }, sc: { value: null }, amb: { value: null }, cover: { value: .5 }, w: { value: 0 }, eye: { value: null }, tint: { value: null }, night: { value: 0 }, st: { value: 68 }, jt: { value: 0 } };
const CLOUD = `uniform highp sampler3D nz; uniform float cover, w; const float RE = 14000., Y0 = 330., Y1 = 1080.;
float puffy(vec3 p, float h, float fine){ vec3 q = p + vec3(w * 5., 0., w * 2.2); float big = texture(nz, vec3(q.xz * .00011, .31)).b, far = texture(nz, vec3(q.zx * .00037 + .4, .73)).b; float cv = clamp(cover + (big - .5) * 1.1 + (far - .5) * .55, 0., 1.); if (cv < .06) return 0.;
  float b = texture(nz, vec3(q.x, q.y * 1.15, q.z) * .00060 + vec3(0., w * .0004, 0.)).r; float top = mix(.34, 1., smoothstep(.35, .85, cv)), g = smoothstep(0., .07, h) * smoothstep(top, top * .38, h); float d = b * g - mix(.84, .34, cv); if (d <= 0.) return 0.; d = min(d * 3.9, 1.);
  if (fine > .5) { vec3 r = q * .0036 - vec3(0., w * .012, 0.); float e = 1. - (texture(nz, r).g * .6 + texture(nz, r * 2.7).g * .27 + texture(nz, r * 6.1).a * .13); d = clamp((d - e * mix(.8, 1.35, h) * (1. - d * .42)) * 3.2, 0., 1.); } return d; }
`;
const makeSky = () => {
  march = pass(CLOUD + `varying vec2 u; uniform vec3 a, b, s, sc, amb, eye, tint; uniform float night, st, jt;
    float high(vec3 p){ return length(p - vec3(0., -RE, 0.)) - RE; } float shell(vec3 d, float y){ float k = d.y * RE; return -k + sqrt(max(k * k + 2. * RE * y + y * y, 0.)); }
    float hg(float c, float g){ return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .0796; }
    void main(){ vec2 q = (u * 2. - 1.) * ${SPREAD}; float r2 = dot(q, q); if (r2 > 1.27) { gl_FragColor = vec4(0., 0., 0., 1.); return; } vec3 d = vec3(2. * q.x, 1. - r2, 2. * q.y) / (1. + r2);
      float t0 = shell(d, Y0), t1 = min(shell(d, Y1), t0 + 2600.), n = floor(mix(st, st * .62, clamp(d.y * 1.3, 0., 1.))), dt = (t1 - t0) / n, j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))) + jt) * .7 + .15, t = t0 + dt * j, c = dot(d, s), far = 0., fw = 0.;
      float ph = mix(hg(c, .62), hg(c, -.18), .5) * 5.2 + pow(max(c, 0.), 90.) * 1.6; vec3 L = vec3(0.); float Tr = 1.; vec3 o = vec3(eye.x, 0., eye.z);
      for (int i = 0; i < 80; i++) { if (float(i) >= n || Tr < .015) break; vec3 p = d * t, w0 = p + o; float al = high(p), h = (al - Y0) / (Y1 - Y0); w0.y = al; float e = puffy(w0, h, 1.);
        if (e > .004) { float od = 0., l = 34.; vec3 sp = w0; for (int k = 0; k < 5; k++) { sp += s * l; od += puffy(sp, (sp.y - Y0) / (Y1 - Y0), k < 2 ? 1. : 0.) * l; l *= 1.75; }
          float sun = exp(-od * .020) * .78 + exp(-od * .0045) * .22, pw = 1. - exp(-e * 5.), up = clamp(h, 0., 1.); vec3 S = sc * 1.12 * sun * mix(.55, 1., pw) * (.60 + ph * .8) + mix(a * 1.15, amb, .42) * mix(.40, .80, up) * tint; float sg = e * .021, x = exp(-sg * dt); L += S * (1. - x) * Tr; far += t * (1. - x) * Tr; fw += (1. - x) * Tr; Tr *= x; }
        t += dt; }
      if (fw > 0.) { far /= fw; float hz = 1. - exp(-pow(far / 4300., 1.7)); L = mix(L, mix(b, a, smoothstep(-.05, .6, d.y)) * (1. - Tr), hz * .8); } gl_FragColor = vec4(L, Tr); }`, CL);
  // the dome itself: colour, sun, stars' room, and the finished cloud pictures
  oldSky = K.skyM.fragmentShader; skyM = K.skyM; Object.assign(skyM.uniforms, { c0: { value: null }, c1: { value: null }, cm: { value: 0 }, fogc: { value: K.scene.fog.color } });
};
const DOME = `uniform vec3 a, b, s, fogc; uniform float k, cm; uniform sampler2D c0, c1; varying vec3 p;
  void main(){ vec3 n = normalize(p); float q = max(dot(n, s), 0.); vec3 c = mix(b, a, smoothstep(-.05, .6, n.y)), warm = mix(vec3(.55, .7, 1.), vec3(1., .84, .6), smoothstep(.2, .5, k)); float day = max(k, .35);
    c += warm * (smoothstep(.99955, .9998, q) * 16. * day + pow(q, 1400.) * 1.5 * day + pow(q, 90.) * .20 * day + pow(q, 7.) * .12 * k);
    vec2 m = n.xz / (1. + max(n.y, -.3)) / ${SPREAD} * .5 + .5; vec4 v = mix(texture2D(c0, m), texture2D(c1, m), cm); v = mix(vec4(0., 0., 0., 1.), v, smoothstep(-.07, .02, n.y)); c = c * v.a + v.rgb;
    c = mix(c, mix(b, fogc, .5), (1. - smoothstep(-.02, .13, n.y)) * .55); gl_FragColor = vec4(c, 1.);\n#include <encodings_fragment>\n}`;
const cloudTile = (target, i) => { const n = target.width / TILES, x = i % TILES * n, y = Math.floor(i / TILES) * n; target.scissorTest = true; target.scissor.set(x, y, n, n); target.viewport.set(0, 0, target.width, target.width); draw(march, target); target.scissorTest = false; };
const clouds = () => {
  const u = CL, k = K.sky.k.value, sd = K.sunDir, q = C.seen; u.a.value.copy(K.sky.a.value); u.b.value.copy(K.sky.b.value); u.s.value.copy(sd); u.sc.value.copy(K.sun.color).multiplyScalar(K.sun.intensity * lerp(.8, 1.0, clamp(k))); u.amb.value.copy(K.hemi.color).multiplyScalar(K.hemi.intensity * 1.25); u.eye.value.copy(K.cam.position); u.cover.value = mood.cover; u.tint.value.copy(mood.tint);
  // a sudden change of place or hour needs the whole sky at once. Usually that happens behind a loading screen
  if (C.fresh || !q || q.d.dot(sd) < .992 || Math.abs(q.k - k) > .16 || Math.abs(q.a.r - u.a.value.r) + Math.abs(q.a.g - u.a.value.g) + Math.abs(q.a.b - u.a.value.b) > .2) { C.fresh = false; for (let i = 0; i < TILES * TILES; i++) cloudTile(C.t[0], i); C.i = 1; C.cut = 0; C.flat = true; C.seen = { d: sd.clone(), k, a: u.a.value.clone() }; }
  // three pictures: two that you see blending into each other, one being drawn
  const build = C.t[C.i]; if (C.cut === 0) { u.w.value = K.time(); C.w = u.w.value; u.jt.value = (u.jt.value + .618) % 1; } u.w.value = C.w; cloudTile(build, C.cut++); const s = skyM.uniforms;
  const old = C.t[(C.i + 1) % 3], now = C.t[(C.i + 2) % 3]; s.c0.value = (C.flat ? now : old).texture; s.c1.value = now.texture; s.cm.value = C.cut / (TILES * TILES);
  if (C.cut >= TILES * TILES) { C.cut = 0; C.i = (C.i + 1) % 3; C.flat = false; C.seen = { d: sd.clone(), k, a: u.a.value.clone() }; }
};

/* ---------- Light in the air ---------- */
let vol, blurV, air = [], down, up, first, final, mips = []; const LAMPS = 6;
const makeAir = () => {
  const un = { dp: { value: null }, nz: { value: noise.texture }, sh: { value: null }, shM: { value: new T.Matrix4() }, shOn: { value: 0 }, iv: { value: new T.Matrix4() }, eye: { value: new T.Vector3() }, sd: { value: new T.Vector3() }, sc: { value: new T.Color() }, amb: { value: new T.Color() }, fogc: { value: new T.Color() }, w: { value: 0 }, mist: { value: .01 }, low: { value: 8 }, base: { value: 0 }, shaft: { value: 1 }, far: { value: 60 }, cover: { value: .5 }, out1: { value: 1 }, n: { value: 24 }, lp: { value: Array.from({ length: LAMPS }, () => new T.Vector4()) }, lc: { value: Array.from({ length: LAMPS }, () => new T.Color()) } };
  vol = pass('#define OUT .55\n' + SUNLIT + CLOUD + `varying vec2 u; uniform sampler2D dp; uniform mat4 iv; uniform vec3 eye, sd, sc, amb, fogc; uniform float mist, low, base, shaft, far, out1, n; uniform vec4 lp[${LAMPS}]; uniform vec3 lc[${LAMPS}];
    float thick(vec3 p){ float h = max(p.y - base, 0.); float v = texture(nz, p * vec3(.021, .034, .021) + vec3(w * .010, -w * .004, w * .006)).b; return mist * (.42 + exp(-h / low) * mix(.35, 2.1, smoothstep(.32, .72, v))); }
    void main(){ float z = texture2D(dp, u).r; vec4 q = iv * vec4(u * 2. - 1., z * 2. - 1., 1.); vec3 P = q.xyz / q.w, d = P - eye; float D = length(d); d /= D; bool sky = z > .99999; if (sky) D = 900.;
      vec2 g = floor(mod(gl_FragCoord.xy, 4.)); float j = fract((g.x * 4. + mod(g.y * 7. + g.x * 5., 16.)) / 16. + g.y * .1875 + .03125), R = min(D, far), S = 0., F = 0., t0 = 0., B = 0., A = 0.;
      for (int i = 0; i < 32; i++) { if (float(i) >= n) break; float x = (float(i) + 1.) / n, t1 = R * x * (.3 + .7 * x), dt = t1 - t0; vec3 p = eye + d * (t0 + dt * j); float k = thick(p) * dt; F += k; float l = lit(p); S += k * l * exp(-F * .5); B += k * l; A += k; t0 = t1; } float shade = 1. - B / max(A, 1e-5); S *= mix(.42, 3.4, smoothstep(.08, .7, shade)); /* beams show best where most of the air is in shadow */
      float rest = max(min(D, 420.) - R, 0.), co = clamp(dot(d, sd), -1., 1.), haze = mist * .42 * rest * exp(-max(eye.y + d.y * (R + rest * .4) - base, 0.) / 46.); if (sky) { S *= .45; haze *= .3; } S += haze * .16; F += haze * .4;
      float ph = .22 + .85 * pow(max(co, 0.), 3.5) + .8 * pow(max(co, 0.), 22.); float cs = 1.;
      if (out1 > .5) { vec3 c = (sky ? eye : P); float up = max(sd.y, .12); vec3 m = c + sd * ((Y0 + 150. - c.y) / up); m.xz += 0.; float v = puffy(vec3(m.x, Y0 + 150., m.z), .23, 0.); cs = 1. - .62 * smoothstep(.02, .5, v) * smoothstep(.05, .3, sd.y); S *= mix(1., cs, .7); }
      vec3 L = sc * S * ph * shaft + mix(amb, fogc, .5) * F * .15;
      for (int i = 0; i < ${LAMPS}; i++) { vec4 l = lp[i]; if (l.w <= 0.) continue; vec3 o = eye - l.xyz; float b = dot(d, o), c = dot(o, o), h2 = max(c - b * b, .0025), s = inversesqrt(h2), G = s * (atan((D + b) * s) - atan(b * s)); float fall = 1. - smoothstep(l.w * .25, l.w, sqrt(h2)); L += lc[i] * G * fall * fall; }
      float a = exp(-F * .55); if (!sky) a *= mix(1., cs, .55); float m = max(L.r, max(L.g, L.b)) / .62; L /= sqrt(1. + m * m); /* a beam never burns out to flat white */ gl_FragColor = vec4(L, a); }`, un);
  blurV = pass(`varying vec2 u; uniform sampler2D t, dp; uniform vec2 px, nf; float ln(float z){ return nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); }
    void main(){ float z = ln(texture2D(dp, u).r), w = 0.; vec4 s = vec4(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 p = u + (vec2(float(x), float(y)) - 1.5) * px; vec2 c = (floor(p / px) + .5) * px; float k = 1. / (.04 + abs(ln(texture2D(dp, c).r) - z) / z); s += texture2D(t, c) * k; w += k; } gl_FragColor = s / w; }`, { t: { value: null }, dp: { value: null }, px: { value: new T.Vector2() }, nf: { value: new T.Vector2(.1, 1500) } });
};

/* ---------- Bloom: five shrinking pictures, added back up from the smallest ---------- */
const makeBloom = () => {
  const TAP = 'vec3 s(vec2 o){ return ok3(texture2D(t, u + o * d).rgb); }';
  first = pass(`varying vec2 u; uniform sampler2D t, v; uniform vec2 d; uniform float from; ${TAP} vec3 cut(vec3 c){ float l = max(c.r, max(c.g, c.b)), k = clamp((l - from * .72) / (from * .75), 0., 1.); return c * k * k * (3. - 2. * k); } vec3 kr(vec3 c){ return c / (1. + max(c.r, max(c.g, c.b))); }
    void main(){ vec4 a = texture2D(v, u); vec3 c = kr(cut(s(vec2(-1., -1.)) * a.a + a.rgb)) + kr(cut(s(vec2(1., -1.)) * a.a + a.rgb)) + kr(cut(s(vec2(-1., 1.)) * a.a + a.rgb)) + kr(cut(s(vec2(1., 1.)) * a.a + a.rgb)); c *= .25; gl_FragColor = vec4(c / max(1. - max(c.r, max(c.g, c.b)), .06), 1.); }`, { t: { value: null }, v: { value: null }, d: { value: new T.Vector2() }, from: { value: 1 } });
  down = pass(`varying vec2 u; uniform sampler2D t; uniform vec2 d; ${TAP} void main(){ vec3 c = s(vec2(0.)) * .125 + (s(vec2(-2., -2.)) + s(vec2(2., -2.)) + s(vec2(-2., 2.)) + s(vec2(2., 2.))) * .03125 + (s(vec2(0., -2.)) + s(vec2(0., 2.)) + s(vec2(-2., 0.)) + s(vec2(2., 0.))) * .0625 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125; gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, d: { value: new T.Vector2() } });
  up = pass(`varying vec2 u; uniform sampler2D t; uniform vec2 d; uniform float k; ${TAP} void main(){ vec3 c = s(vec2(0.)) * .25 + (s(vec2(-1., 0.)) + s(vec2(1., 0.)) + s(vec2(0., -1.)) + s(vec2(0., 1.))) * .125 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .0625; gl_FragColor = vec4(c * k, 1.); }`, { t: { value: null }, d: { value: new T.Vector2() }, k: { value: 1 } }, { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  mips = Array.from({ length: 6 }, () => rt());
};
const makeFinal = () => { // the same lens, grade and vignette as before, plus the air and the new bloom
  final = pass(`varying vec2 u; uniform sampler2D t, v, dp, bm; uniform vec3 lo, hi; uniform vec4 k; uniform vec3 ln; uniform vec2 vs, nf; uniform float asp, foc, hz, glow, grain;
    vec3 px(vec2 p){ vec3 v = texture2D(t, p).rgb; if (v.r + v.g + v.b >= 0.) return v; v = texture2D(t, p + vec2(.003, 0.)).rgb; if (v.r + v.g + v.b >= 0.) return v; v = texture2D(t, p - vec2(.003, 0.)).rgb; return v.r + v.g + v.b >= 0. ? v : vec3(.1); }
    float zl(float z){ return nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); }
    vec4 airAt(vec2 p){ float z = zl(texture2D(dp, p).r); vec2 g = p * vs - .5, f = fract(g), b = (floor(g) + .5) / vs, o = 1. / vs; vec4 s = vec4(0.); float n = 0.; for (int i = 0; i < 4; i++) { vec2 e = vec2(float(i & 1), float(i >> 1)), c = b + e * o, m = mix(1. - f, f, e); float q = (m.x * m.y + .002) / (.02 + abs(zl(texture2D(dp, c).r) - z) / z); s += texture2D(v, c) * q; n += q; } return s / n; }
    vec2 lens(vec2 p){ vec2 q = p - .5, k = 4. * q * q; return .5 + q * (1. + ln.x * vec2(1., .45) * (1. - k) - ln.y * (1. - k) * k.yx); }
    void main(){ vec2 w0 = lens(u), q = u - .5; float r = dot(q * vec2(asp / 1.5, 1.), q * vec2(asp / 1.5, 1.)); vec3 c = px(w0); if (hz > .002) { vec2 o = vec2(.017, .004) * hz; c = mix(c, (px(w0 + o) + px(w0 - o)) * .5, hz * smoothstep(.004, .12, r)); }
      c = mix(c, (px(w0 + vec2(.0022, 0.)) + px(w0 - vec2(.0022, 0.)) + px(w0 + vec2(0., .0034)) + px(w0 - vec2(0., .0034)) + px(w0 + vec2(.0016, .0024)) + px(w0 - vec2(.0016, .0024))) / 6., foc * smoothstep(.06, .24, r));
      if (ln.z > .001 && hz < .02) { vec2 f = q * smoothstep(.10, .55, r) * .0028 * ln.z; c.r = mix(c.r, px(w0 + f).r, .85); c.b = mix(c.b, px(w0 - f).b, .85); }
      vec4 a = airAt(w0); if (grain > .5) c *= 0.; c = c * a.a + a.rgb; vec3 bl = texture2D(bm, w0).rgb; c += bl * glow;
      c *= k.y; c = c * (1. + c * .12) / (1. + c * .34); float l = dot(c, vec3(.25, .6, .15)); c = mix(vec3(l), c, k.x); c += lo * (1. - smoothstep(0., .3, l)) * .16; c *= mix(vec3(1.), hi * 1.12, smoothstep(.15, .8, l) * .75);
      c = mix(c, c * c * (3. - 2. * c), .42 * step(max(c.r, max(c.g, c.b)), 1.)); c *= 1. - k.z * smoothstep(.08, .55, r);
      if (ln.z > .001) { float e = smoothstep(.16, 1.5, dot(q * q, vec2(4.4, 2.6))); vec3 d = c * mix(vec3(1.), c * .35 + vec3(.40, .43, .49), e); c = mix(c, d, ln.z * .9); }
      c = clamp(c, 0., 1.); c = mix(c * 12.92, 1.055 * pow(c, vec3(.41667)) - .055, step(.0031308, c)); c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255.; gl_FragColor = vec4(c, 1.); }`,
    { t: { value: null }, v: { value: null }, dp: { value: null }, bm: { value: null }, lo: { value: new T.Color() }, hi: { value: new T.Color() }, k: { value: new T.Vector4() }, ln: { value: new T.Vector3() }, vs: { value: new T.Vector2() }, nf: { value: new T.Vector2(.1, 1500) }, asp: { value: 1.6 }, foc: { value: 0 }, hz: { value: 0 }, glow: { value: .6 }, grain: { value: 0 } });
};

/* ---------- Things that float around you. The graphics card moves them, so a thousand cost almost nothing ---------- */
// kinds: 0 dust that lights up in the sun, 1 leaf or petal, 2 snow, 3 ember, 4 firefly, 5 cave spore, 6 ice glitter
let drift = null, driftM = null, driftN = 0; const BOX = 26;
const FLOAT = [
  [[0, 520, 0xfff0c8], [1, 46, 0xf4e08a], [1, 40, 0xffd9e2], [1, 30, 0x9fc95a], [4, 190, 0xd8ff6a]],
  [[0, 380, 0xffd8a0], [1, 90, 0xd8552f], [1, 80, 0xf0a03a], [1, 40, 0x9a3a28], [3, 170, 0xff8a34], [4, 60, 0xffb060]],
  [[2, 900, 0xffffff], [6, 240, 0xdff4ff], [0, 120, 0xeaf4ff]],
  [[0, 260, 0xffd0dc], [1, 190, 0xff9ec0], [1, 60, 0xd6b0ff], [4, 150, 0xff8ad0], [4, 150, 0x6ff0e0]],
], AIR_TOWN = [[0, 420, 0xfff0d0], [1, 46, 0xffe0ea], [1, 24, 0xa8cc66], [4, 60, 0xffc873]], AIR_ROOM = [[0, 520, 0xfff0d8]];
const makeDrift = () => {
  driftM = new T.ShaderMaterial({ vertexShader: '#define OUT 1.\n' + SUNLIT + `attribute vec4 seed; attribute vec4 tint; uniform vec3 eye, sc, amb, sd; uniform float w, night, tall, room, ground, minw; uniform vec2 blow; varying vec4 vC; varying vec2 vU; varying float vK;
    void main(){ float k = tint.w, r = seed.w, fall = k < .5 ? -.05 : k < 1.5 ? .75 + r * .5 : k < 2.5 ? 1. + r * .9 : k < 3.5 ? -.9 - r * .8 : k < 5.5 ? -.12 : .35, B = room > .5 ? 11. : ${BOX}.; vec3 box = vec3(B, tall, B), c = vec3(eye.x, ground + tall * .5 - .3, eye.z), p = seed.xyz * box; float t = w + r * 60.;
      p.xz += blow * w * (k > .5 && k < 2.5 ? 1. : k > 3.5 && k < 5.5 ? .1 : .35) * (.7 + r * .6); p.y -= fall * w; p += vec3(sin(t * .9 + r * 40.), sin(t * .7 + r * 70.) * .4, cos(t * .8 + r * 90.)) * (k > .5 && k < 1.5 ? .7 : k > 3.5 && k < 4.5 ? 1.3 : .3);
      p = mod(p - c + box * .5, box) - box * .5 + c; vec3 e = p - eye; float d = length(e), S = 1., L = 1., al = 1.; vec3 col = tint.rgb; float s = .012;
      if (k < .5) { s = .009 + .010 * r; S = lit(p); float ph = .35 + 2.2 * pow(max(dot(e / d, sd), 0.), 4.); col *= sc * S * ph * 1.5 + amb * .10; al = .55; }
      else if (k < 1.5) { s = .026 + r * .026; S = lit(p); col = col * (sc * S * .85 + amb * .75); } else if (k < 2.5) { s = .014 + r * r * .032; S = lit(p); col = col * (sc * S * .75 + amb * .85); al = .9; }
      else if (k < 3.5) { s = .012 + r * .014; col *= 3.6 * (.55 + .45 * sin(t * 9. + r * 50.)); } else if (k < 4.5) { s = .022 + r * .02; al = pow(max(sin(t * (.8 + r) + r * 80.), 0.), 2.) * night; col *= 3.4; }
      else if (k < 5.5) { s = .016 + r * .022; col *= 1.5 + 1.3 * sin(t * 1.3 + r * 60.); } else { s = .016; al = pow(max(sin(t * 3.1 + r * 90.), 0.), 26.); col *= (sc * lit(p) * 6. + amb); }
      float edge = smoothstep(.5, .4, max(abs(e.x), abs(e.z)) / B) * smoothstep(.35, 1.4, d); al *= edge; vec4 q = viewMatrix * vec4(p, 1.); if (k < .5 || k > 1.5) { float m = -q.z * minw; al *= min(1., s * s / (m * m) + .12 * step(2.5, k)); s = max(s, m); }
      vec2 o = position.xy; if (k > .5 && k < 1.5) { float a = t * (1.3 + r) + r * 9., b = t * (1.7 + r * .8); vec3 X = vec3(cos(a), sin(a) * sin(b), sin(a) * cos(b)), Y = vec3(0., cos(b), -sin(b)); q = viewMatrix * vec4(p + (X * o.x * .62 + Y * o.y) * s, 1.); col *= .72 + .4 * abs(X.y + Y.y * .5); } else q.xy += o * s * (k > 2.5 && k < 4.5 ? 2.6 : 1.5);
      vC = vec4(col, al); vU = o; vK = k; gl_Position = al < .004 ? vec4(0., 0., 2., 1.) : projectionMatrix * q; }`,
    fragmentShader: `varying vec4 vC; varying vec2 vU; varying float vK; void main(){ float d = length(vU), a = vC.a, add = 1.; if (vK > .5 && vK < 1.5) { float y = vU.y * .5 + .5, h = sqrt(y) * (1. - y) * 2.5; if (abs(vU.x) > h) discard; add = 0.; a *= 1.; gl_FragColor = vec4(vC.rgb * (.82 + .25 * abs(vU.x)) * a, a); return; }
      if (d > 1.) discard; float g = 1. - d; a *= vK > 2.5 && vK < 4.5 ? g * g * .55 + smoothstep(.45, .25, d) : smoothstep(0., .7, g); add = vK > 1.5 && vK < 2.5 ? 0. : 1.; gl_FragColor = vec4(vC.rgb * a, a * (1. - add)); }`,
    uniforms: { w: { value: 0 }, eye: { value: new T.Vector3() }, sc: { value: new T.Color() }, amb: { value: new T.Color() }, sd: { value: new T.Vector3() }, night: { value: 0 }, tall: { value: 13 }, ground: { value: 0 }, room: { value: 0 }, minw: { value: .001 }, blow: { value: new T.Vector2(.7, .35) }, sh: { value: null }, shM: { value: new T.Matrix4() }, shOn: { value: 0 } },
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(2, 2); g.setAttribute('position', p.attributes.position); g.index = p.index; const N = 1300; g.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(N * 4).map(() => Math.random()), 4)); g.setAttribute('tint', new T.InstancedBufferAttribute(new Float32Array(N * 4), 4)); g.instanceCount = 0;
  drift = new T.Mesh(g, driftM); drift.frustumCulled = false; drift.renderOrder = 7; drift.onBeforeRender = () => shadeInto(driftM.uniforms); K.scene.add(drift);
};
const fillDrift = list => { const a = drift.geometry.attributes.tint, m = TIERS[tier] ? TIERS[tier].many : 0, c = new T.Color(); let n = 0; list.forEach(([k, q, h]) => { c.set(h); for (let i = 0; i < Math.round(q * m) && n < 1300; i++, n++) a.setXYZW(n, c.r, c.g, c.b, k); }); a.needsUpdate = true; drift.geometry.instanceCount = driftN = n; };
const shadeInto = u => { const m = K.sun.shadow.map; u.shOn.value = m && K.sun.castShadow ? 1 : 0; if (m) { u.sh.value = m.texture; u.shM.value.copy(K.sun.shadow.matrix); } };

/* ---------- Effects: sparks, glows, smoke, glass, rings and pillars of light, all in one draw ---------- */
const FN = 1800; let fxO = null, fxM = null, fi = 0, clock = 0, last = -9, dirty = [1e9, -1]; const A = {}, tc = { v: null };
const SPARK = 0, GLOW = 1, SMOKE = 2, SHARD = 3, RING = 4, PILLAR = 5, DROP = 6;
const makeFx = () => {
  const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(2, 2); g.setAttribute('position', p.attributes.position); g.index = p.index; ['at', 'go', 'tint', 'how', 'way'].forEach(k => { A[k] = new T.InstancedBufferAttribute(new Float32Array(FN * 4), 4); A[k].setUsage(T.DynamicDrawUsage); g.setAttribute(k, A[k]); }); for (let i = 0; i < FN; i++) A.at.array[i * 4 + 3] = -99; g.instanceCount = FN;
  // at: place, birth. go: speed, life. tint: colour, kind. how: size at birth, size at death, fall, drag. way: seed, strength, height of the floor it skips off, 1 if there is one
  fxM = new T.ShaderMaterial({ vertexShader: `attribute vec4 at, go, tint, how, way; uniform float w; uniform vec3 eye, sc, amb; varying vec4 vC; varying vec2 vU; varying float vK, vT, vS;
    void main(){ float t = w - at.w, T0 = t / max(go.w, .001), k = tint.w; if (T0 < 0. || T0 >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; } float dr = max(how.w, .001), e = (1. - exp(-dr * t)) / dr; vec3 p = at.xyz + go.xyz * e; p.y -= how.z * t * t * .5; vec3 v = go.xyz * exp(-dr * t); v.y -= how.z * t; if (way.w > .5 && p.y < way.z) { p.y = way.z + (way.z - p.y) * .22; v.y *= -.22; } vec2 o = position.xy; float s = mix(how.x, how.y, k > 3.5 && k < 4.5 ? 1. - pow(1. - T0, 3.) : T0), a = way.y; vec4 q; vec3 c = tint.rgb;
      if (k < .5 || k > 5.5) { vec3 d = normalize(cross(v, eye - p) + 1e-5), f = normalize(v + 1e-5); float l = s * (1. + min(length(v) * .32, 7.)); q = viewMatrix * vec4(p + d * o.x * s * .5 + f * o.y * l, 1.); a *= 1. - T0 * T0; }
      else if (k > 3.5 && k < 4.5) { q = viewMatrix * vec4(p + vec3(o.x * s, .0, o.y * s), 1.); a *= (1. - T0) * (1. - T0); } else if (k > 4.5) { vec3 x = normalize(vec3(eye.z - p.z, 0., p.x - eye.x)); q = viewMatrix * vec4(p + x * o.x * how.x * mix(1., .25, T0) + vec3(0., (o.y * .5 + .5) * how.y, 0.), 1.); a *= sin(min(T0 * 1.25, 1.) * 3.1416); }
      else if (k > 2.5) { float r = way.x * 6.283 + t * (3. + way.x * 6.), b = t * (4. + way.x * 5.); vec3 X = vec3(cos(r), sin(r) * sin(b), sin(r) * cos(b)), Y = vec3(0., cos(b), -sin(b)); q = viewMatrix * vec4(p + (X * o.x + Y * o.y) * s, 1.); a *= 1. - T0; c *= .7 + 1.2 * pow(abs(X.y), 3.); }
      else { q = viewMatrix * vec4(p, 1.); float r = way.x * 6.283 + (k > 1.5 ? t * (way.x - .5) * 1.4 : 0.); q.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * o * s; a *= k > 1.5 ? smoothstep(0., .18, T0) * (1. - T0) : (1. - T0) * (1. - T0); if (k > 1.5) c *= sc * .5 + amb; a *= smoothstep(.25, 1.3, -q.z); }
      vC = vec4(c, a); vU = o; vK = k; vT = T0; vS = way.x; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D nz; varying vec4 vC; varying vec2 vU; varying float vK, vT, vS; void main(){ float d = length(vU), a = vC.a, solid = 0.; vec3 c = vC.rgb;
      if (vK < .5) { float g = max(1. - d, 0.); a *= g * sqrt(g) * 1.6; c = mix(c, vec3(max(c.r, max(c.g, c.b))), smoothstep(.55, 1., 1. - abs(vU.x)) * .55); } else if (vK < 1.5) { float g = max(1. - d, 0.); a *= g * g * g; }
      else if (vK < 2.5) { float n = texture(nz, vec3(vU * .16 + vS, vS * 3. + vT * .22)).r; a *= smoothstep(1., .25, d + (n - .5) * .9); solid = 1.; } else if (vK < 3.5) { float y = vU.y; if (abs(vU.x) > (1. - y) * .5) discard; float e = min((1. - y) * .5 - abs(vU.x), y + 1.); a *= .34 + smoothstep(.16, .0, e) * 1.1; solid = .12; }
      else if (vK < 4.5) { float r = d; a *= smoothstep(.62, .93, r) * smoothstep(1., .95, r) + smoothstep(1., 0., r) * .05; } else if (vK < 5.5) { float x = 1. - abs(vU.x), y = vU.y * .5 + .5; a *= (x * x * .7 + pow(x, 14.) * 1.6) * smoothstep(1., .15, y) * smoothstep(0., .02, y); } else { a *= smoothstep(1., .2, abs(vU.x)) * smoothstep(1., .5, abs(vU.y)); solid = .3; }
      if (a < .003) discard; gl_FragColor = vec4(c * a, clamp(a, 0., 1.) * solid); }`,
    uniforms: { w: { value: 0 }, eye: { value: new T.Vector3() }, sc: { value: new T.Color() }, amb: { value: new T.Color() }, nz: { value: noise.texture } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  fxO = new T.Mesh(g, fxM); fxO.frustumCulled = false; fxO.renderOrder = 8; K.scene.add(fxO);
};
let hop = null; const emit = (kind, x, y, z, vx, vy, vz, life, s0, s1, col, gain = 1, fall = 0, drag = 0) => { if (!on || !fxO) return; const i = fi, c = tc.v.set(col), j = i * 4; fi = (fi + 1) % FN; A.at.array.set([x, y, z, clock], j); A.go.array.set([vx, vy, vz, life], j); A.tint.array.set([c.r * gain, c.g * gain, c.b * gain, kind], j); A.how.array.set([s0, s1, fall, drag], j); A.way.array.set([Math.random(), 1, hop ? hop[0] : 0, hop ? 1 : 0], j); dirty[0] = Math.min(dirty[0], i); dirty[1] = Math.max(dirty[1], i); last = Math.max(last, clock + life); };
const flush = () => { if (dirty[1] < 0) return; Object.values(A).forEach(a => { a.updateRange.offset = dirty[0] * 4; a.updateRange.count = (dirty[1] - dirty[0] + 1) * 4; a.needsUpdate = true; }); dirty = [1e9, -1]; };
const ball = f => { const a = rnd(TAU), y = rnd(1, -.35), r = Math.sqrt(Math.max(0, 1 - y * y)); return f(Math.cos(a) * r, y, Math.sin(a) * r); };
const WATER = 0xe6fbff;
// what every burst in the game becomes: bright streaks that fly out and fall, with one soft flash at the heart
const burst = (x, y, z, n, col, spd = 5, size = .13, up = 2) => {
  if (!on) return false; const m = TIERS[tier].many, wet = col === WATER, q = Math.max(1, Math.round(n * (n > 2 ? lerp(.7, 1.5, m) : 1)));
  if (wet) { for (let i = 0; i < q * 1.6; i++) ball((a, b, c) => emit(DROP, x, y, z, a * spd * rnd(.9, .2), Math.abs(b) * spd * .6 + up * rnd(1.4, .6), c * spd * rnd(.9, .2), rnd(.6, .35), rnd(.03, .014), .006, 0xdff6ff, .9, 11, .4)); if (n > 5) for (let i = 0; i < 3; i++) emit(SMOKE, x + rnd(.3, -.3), y + .1, z + rnd(.3, -.3), rnd(.6, -.6), rnd(.8, .3), rnd(.6, -.6), rnd(.8, .5), .18, .75, 0xeaf8ff, 1, 0, 1.5); emit(RING, x, y + .03, z, 0, 0, 0, .7, .1, .5 + n * .035, 0xdff6ff, .5); return true; }
  for (let i = 0; i < q; i++) ball((a, b, c) => { const s = rnd(spd * 1.15, spd * .3), one = n < 3; emit(one ? GLOW : SPARK, x, y, z, a * s, b * s + up, c * s, rnd(.85, .35), clamp(size * .55, .014, .07) * (one ? 2.6 : 1), .004, col, one ? 2.4 : 2.6, one ? 1.2 : 9, one ? .6 : 1.1); });
  if (n > 7) { emit(GLOW, x, y, z, 0, 0, 0, .26, clamp(spd * .16, .3, 2.2), clamp(spd * .24, .4, 3), col, .85); for (let i = 0; i < Math.min(12, q * .35); i++) ball((a, b, c) => emit(GLOW, x + a * .2, y + b * .2, z + c * .2, a * spd * .22, b * spd * .2 + .5, c * spd * .22, rnd(1.5, .7), rnd(.035, .018), .004, col, 2.4, -.5, 1.2)); } return true;
};
// a hammer on hot iron: a fan of sparks with bright heads that fly out, fall and skip off the floor
const strike = (x, y, z, floor) => {
  if (!on) return; const n = Math.round(lerp(26, 64, TIERS[tier].many)); hop = [floor + .015, 1];
  for (let i = 0; i < n; i++) { const a = rnd(TAU), u = rnd(1, .04), r = Math.sqrt(1 - u * u * .8), s = rnd(4.6, 1.3), v = [Math.cos(a) * r * s, u * s * .85 + .5, Math.sin(a) * r * s], t = rnd(1.05, .4), c = i % 3 ? 0xffc060 : 0xffe2a0; emit(SPARK, x, y, z, ...v, t, rnd(.015, .008), .003, c, 5, 9, 1.3); if (i % 2) emit(GLOW, x, y, z, ...v, t, rnd(.04, .022), .006, 0xffb050, 2.6, 9, 1.3); }
  hop = null; emit(GLOW, x, y + .02, z, 0, 0, 0, .2, .5, .75, 0xffb860, 1.5); for (let i = 0; i < 5; i++) emit(GLOW, x + rnd(.1, -.1), y, z + rnd(.05, -.05), rnd(.25, -.25), rnd(.7, .3), rnd(.25, -.25), rnd(2, 1.1), rnd(.022, .012), .004, 0xff8a34, 2.6, -.1, .4);
};
// drops of water (or crumbs) that leave a place, fall, and splash up once from what they land on. n may be a fraction: so many on average. o: wide (size of the place), wild (spread of the speed)
const shed = (x, y, z, vx, vy, vz, n, floor, o = {}) => {
  if (!on) return; n *= lerp(.5, 1.2, TIERS[tier].many); n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); const w = o.wide || 0, j = o.wild || 0; hop = [floor, 1];
  for (let i = 0; i < n; i++) { const u = Math.random() * .03; emit(o.kind === undefined ? DROP : o.kind, x + vx * u + rnd(w, -w), y + vy * u + rnd(w, -w), z + vz * u + rnd(w, -w), vx + rnd(j, -j), vy + rnd(j, -j), vz + rnd(j, -j), rnd(1.15, .85) * (o.life || .7), rnd(1.3, .7) * (o.size || .014), .004, o.col || 0xdff6ff, o.gain || .9, 9.8, .15); }
  hop = null;
};
const puff = (x, y, z, n, col, big = 1) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(1.3, .4) * big; emit(SMOKE, x + Math.cos(a) * .12, y + .06, z + Math.sin(a) * .12, Math.cos(a) * s, rnd(.55, .15), Math.sin(a) * s, rnd(.9, .5), .1 * big, rnd(.62, .34) * big, col, .55, 0, 2.2); } };
const ring = (x, y, z, r, col, k = 1.6, t = .55) => emit(RING, x, y + .06, z, 0, 0, 0, t, r * .12, r, col, k);
const pillar = (x, y, z, r, h, col, t = 1.3, k = 1.1) => emit(PILLAR, x, y, z, 0, 0, 0, t, r, h, col, k);
const shards = (x, y, z, n, col, spd = 4, size = .1) => { for (let i = 0; i < n; i++) ball((a, b, c) => { const s = rnd(spd, spd * .2); emit(SHARD, x + a * .3, y + b * .5, z + c * .3, a * s, b * s * .7 + 1, c * s, rnd(1.5, .7), size * rnd(1.4, .5), .01, col, 1.6, -.6, 2.2); }); };
// light that rises around someone: healing, levelling up, a finished teleport
const rise = (x, y, z, n, col, r = .8, h = 2.4) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), q = r * Math.sqrt(rnd()); emit(GLOW, x + Math.cos(a) * q, y + rnd(.6), z + Math.sin(a) * q, rnd(.2, -.2), h * rnd(1, .4), rnd(.2, -.2), rnd(1.5, .7), rnd(.05, .02), .004, col, 2.8, 0, .5); } };

/* ---------- Every step ---------- */
let spill = 0, fireT = 0, wayT = 0, stepT = 0, gash = null, chill = 0;
const settle = (dt, now) => { // which place are we in, and what is its air like
  const p = K.place(), m = p.room ? ROOM : p.cave ? CAVE : p.town > .999 ? TOWN : MOOD[p.isle], b = p.town > 0 && p.town <= .999 ? TOWN : null, key = [p.room ? 'room' : p.cave ? 'cave' : p.town > .5 ? 'town' : 'isle', p.isle, tier].join(); const kind = key.split(',')[0], from = where.split(',')[0], k = now || from !== kind && (from === '' || /room|cave/.test(from + kind)) ? 1 : Math.min(1, dt * 1.2);
  for (const q of ['cover', 'mist', 'low', 'shaft', 'glow', 'from']) { const v = b ? lerp(m[q], b[q], p.town) : m[q]; mood[q] = mood[q] === undefined ? v : lerp(mood[q], v, k); } const c = tc.v.set(m.tint); mood.tint = mood.tint || new T.Color(); mood.tint.lerp(c, k); mood.p = p;
  if (key !== where) { const was = where; where = key; if (!was || was.split(',')[1] !== key.split(',')[1]) C.fresh = true; fillDrift(p.room ? AIR_ROOM : p.cave ? [[5, 230, p.glow], [0, 160, 0xbfd0e6], [3, 50, p.glow]] : p.town > .5 ? AIR_TOWN : FLOAT[p.isle]); } };
const tick = dt => {
  if (!on) return; clock += dt; settle(dt); const P = K.P, p = mood.p, near = (x, z, r) => Math.hypot(x - P.x, z - P.z) < r, some = TIERS[tier].many;
  if (!p.room && !p.cave) { const f = K.fire(); if (f && near(f.x, f.z, 45) && (fireT -= dt) < 0) { fireT = .075 / some; emit(SMOKE, f.x + rnd(.15, -.15), f.y + .9, f.z + rnd(.15, -.15), .25, rnd(1.1, .7), .12, rnd(3.6, 2.2), .16, rnd(1.1, .7), 0x9a9088, .32, -.05, .15); if (Math.random() < .6) emit(GLOW, f.x + rnd(.25, -.25), f.y + .5, f.z + rnd(.25, -.25), rnd(.5, -.3), rnd(2.2, 1), rnd(.4, -.4), rnd(1.6, .8), rnd(.03, .014), .003, 0xff8a34, 4, -.3, .5); } }
  if (!p.room && !p.cave && (wayT -= dt) < 0) { wayT = .09 / some; const s = K.stone(); if (s && near(s.x, s.z, 40)) { const a = rnd(TAU), r = rnd(1.1, .5); emit(GLOW, s.x + Math.cos(a) * r, s.y + rnd(.5), s.z + Math.sin(a) * r, -Math.sin(a) * .35, rnd(1.1, .5), Math.cos(a) * .35, rnd(2.6, 1.4), rnd(.045, .02), .004, 0x9a8cff, s.lit ? 3 : 1.1, 0, .2); } }
  // the blade sheds light while a skill is running
  const t = K.trail(); if (t) { spill += dt * (t.art ? 210 : 46) * some; while (spill > 1) { spill--; const q = rnd(1, .25); emit(t.art ? SPARK : GLOW, lerp(t.a.x, t.b.x, q), lerp(t.a.y, t.b.y, q), lerp(t.a.z, t.b.z, q), rnd(1.1, -1.1), rnd(1.3, -.5), rnd(1.1, -1.1), rnd(.7, .25), rnd(.022, .009) * (t.near ? .4 : 1), .003, t.hue || (t.art ? 0xffb84a : 0x7fd8ff), t.art ? 3.4 : 1.9, t.art ? 3 : .8, 1.6); } } else spill = 0;
};

/* ---------- One picture ---------- */
const peekV = {};
let main = null; const depthTex = () => { const d = new T.DepthTexture(4, 4, T.UnsignedInt248Type); d.format = T.DepthStencilFormat; d.minFilter = d.magFilter = T.NearestFilter; return d; };
const size = (w, h) => { W = w; H = h; if (!ok) return; const q = TIERS[tier] || TIERS.low, z = (t, k) => t.setSize(on ? Math.max(2, W / k | 0) : 2, on ? Math.max(2, H / k | 0) : 2); if (main && main.samples !== q.msaa * soft) { main.dispose(); main.samples = q.msaa * soft; } z(main, 1); mips.forEach((t, i) => z(t, 2 << i)); air.forEach(t => z(t, q.half)); C.t.forEach(t => { const s = on ? q.sky : TILES; if (t.width !== s) { t.setSize(s, s); C.fresh = true; } }); };
let soft = 1; // 0 once smoothing had to be given up
const M = { iv: null, s: null };
const render = o => { // o: { scene, cam, view, grade, sun: how much the sun is in view, haze, focus, lens, exposure }
  const { scene, cam } = o, view = o.view, p = mood.p || K.place(), out = !view && !p.room && !p.cave, w = K.time();
  if (!view) { settle(0); if (out && K.skyO.visible) clouds(); const day = K.sun.color, L = K.sun.intensity; [driftM, fxM].forEach(m => { m.uniforms.eye.value.copy(cam.position); m.uniforms.sc.value.copy(day).multiplyScalar(L); m.uniforms.amb.value.copy(K.hemi.color).multiplyScalar(K.hemi.intensity); }); const u = driftM.uniforms; u.w.value = w; u.sd.value.copy(p.room ? K.sun.position : K.sunDir); if (p.room) u.sd.value.sub(K.sun.target.position).normalize(); u.night.value = p.isle === 3 ? .9 : p.night; u.ground.value = K.P.y; u.tall.value = p.room ? 4.4 : p.cave ? 9 : 13; u.room.value = p.room ? 1 : 0; u.minw.value = 1.1 * Math.tan(cam.fov * Math.PI / 360) / H * 1.6; fxM.uniforms.w.value = clock; flush(); drift.visible = driftN > 0; fxO.visible = last > clock; }
  ren.setRenderTarget(main); ren.render(scene, cam); const info = Object.assign({}, ren.info.render); let a = air[2];
  if (!view && deep) { const u = vol.uniforms, S = K.sun; M.iv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); u.iv.value.copy(M.iv); u.dp.value = main.depthTexture; shadeInto(u); u.eye.value.copy(cam.position); u.sd.value.copy(p.room ? M.s.copy(S.position).sub(S.target.position).normalize() : K.sunDir); u.sc.value.copy(S.color).multiplyScalar(S.intensity); u.amb.value.copy(K.hemi.color).multiplyScalar(K.hemi.intensity); u.fogc.value.copy(scene.fog.color); if (p.cave) { u.fogc.value.set(p.glow).multiplyScalar(.5); u.amb.value.multiplyScalar(.6); } u.w.value = w; u.mist.value = mood.mist; u.low.value = mood.low; u.base.value = K.P.y; u.shaft.value = mood.shaft * (p.cave ? 0 : lerp(3.6, 2.2, p.night)); u.far.value = p.room ? 14 : p.town > .2 ? 78 : 46; u.cover.value = mood.cover; u.out1.value = out ? 1 : 0; u.n.value = TIERS[tier].steps;
    const ls = K.lamps(LAMPS, cam.position), kl = p.room ? .012 : p.cave ? .022 : .045; for (let i = 0; i < LAMPS; i++) { const l = ls[i], q = u.lp.value[i]; if (l) { q.set(l.x, l.y, l.z, l.r); u.lc.value[i].copy(l.c).multiplyScalar(l.k * kl); } else q.set(0, 0, 0, 0); }
    draw(vol, air[0]); const b = blurV.uniforms; b.t.value = air[0].texture; b.dp.value = main.depthTexture; b.px.value.set(1 / air[0].width, 1 / air[0].height); b.nf.value.set(cam.near, cam.far); draw(blurV, air[1]); a = air[1]; }
  else if (!still) { ren.setRenderTarget(air[2]); const c = ren.getClearColor(new T.Color()).clone(), al = ren.getClearAlpha(); ren.setClearColor(0, 1); ren.clear(); ren.setClearColor(c, al); still = true; }
  first.uniforms.t.value = main.texture; first.uniforms.v.value = a.texture; first.uniforms.d.value.set(1 / W, 1 / H); first.uniforms.from.value = view ? 1.1 : mood.from; draw(first, mips[0]); for (let i = 1; i < 6; i++) { down.uniforms.t.value = mips[i - 1].texture; down.uniforms.d.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); draw(down, mips[i]); }
  const was = ren.autoClear; ren.autoClear = false; for (let i = 5; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.d.value.set(1 / mips[i].width, 1 / mips[i].height); up.uniforms.k.value = .82; draw(up, mips[i - 1]); } ren.autoClear = was;
  const f = final.uniforms, g = o.grade; f.t.value = main.texture; f.v.value = a.texture; f.dp.value = main.depthTexture; f.bm.value = mips[0].texture; f.vs.value.set(a.width, a.height); f.nf.value.set(cam.near, cam.far); f.lo.value.set(g[0]); f.hi.value.set(g[1]); f.k.value.set(g[2] * (1 - .45 * o.haze), g[3] * (!view && p.cave ? .80 : 1), .5 + .45 * o.haze, 0); f.asp.value = W / H; f.foc.value = o.focus; f.hz.value = o.haze; f.ln.value.fromArray(o.lens); f.glow.value = (view ? .4 : mood.glow) * .36; draw(final, null); return info;
};
let still = false;

// some graphics cards can't hand over the depth of a smoothed picture. Drawn small once, to know before it matters
const testDepth = () => { const sc = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial()), k = new T.PerspectiveCamera(60, 1, .1, 1500), o = rt(4, 4, { type: T.UnsignedByteType }), px = new Uint8Array(4), see = pass('varying vec2 u; uniform sampler2D t; void main(){ gl_FragColor = vec4(vec3(texture2D(t, u).r), 1.); }', { t: { value: null } }); m.position.z = -.2; sc.add(m); main.setSize(8, 8); while (ren.getContext().getError()); ren.setRenderTarget(main); ren.clear(); ren.render(sc, k); see.uniforms.t.value = main.depthTexture; draw(see, o); ren.readRenderTargetPixels(o, 1, 1, 1, 1, px); const e = ren.getContext().getError(); ren.setRenderTarget(null); m.geometry.dispose(); m.material.dispose(); see.dispose(); o.dispose(); return !e && px[0] > 110 && px[0] < 145; }; // the sheet stands at depth .5
const apply = () => { const was = on; tier = pick === 'auto' ? tier === 'classic' ? 'high' : tier : pick; on = ok && tier !== 'classic'; if (!ok) return; where = ''; C.fresh = true; if (skyM) { if (skyM.fragmentShader !== DOME) oldSky = skyM.fragmentShader; skyM.fragmentShader = on ? DOME : oldSky; skyM.needsUpdate = true; } drift.visible = fxO.visible = on; size(W || 8, H || 8); if (K.changed) K.changed(on, was); };
const init = k => { K = k; T = k.T; ren = k.ren; try { pick = localStorage.getItem(KEY) || 'auto'; } catch (e) {} if (!(pick in TIERS)) pick = 'auto'; tier = pick === 'auto' ? k.small ? 'low' : 'high' : pick; if (!ren.capabilities.isWebGL2 || !ren.extensions.get('EXT_color_buffer_float')) return false;
  try { quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs = new T.Scene(); qs.add(quad); qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); tc.v = new T.Color(); M.iv = new T.Matrix4(); M.s = new T.Vector3(); ['a', 'b', 'sc', 'amb', 'tint'].forEach(q => { CL[q].value = new T.Color(); }); ['s', 'eye'].forEach(q => { CL[q].value = new T.Vector3(); });
    main = rt(4, 4, { depthBuffer: true, stencilBuffer: true, samples: 4, depthTexture: depthTex() }); deep = testDepth(); if (!deep) { main.dispose(); main.samples = 0; soft = 0; deep = testDepth(); if (!deep) { main.dispose(); main.samples = 4; soft = 1; } }
    makeNoise(); CL.nz.value = noise.texture; makeSky(); makeAir(); air = [rt(), rt(), rt(2, 2)]; air[2].setSize = () => {}; C.t = [0, 1, 2].map(() => rt(TILES, TILES)); makeBloom(); makeFinal(); makeDrift(); makeFx(); ok = true; apply(); } catch (e) { console.warn('atmos', e); ok = on = false; if (skyM && oldSky) skyM.fragmentShader = oldSky; } return on; };
return { init, tick, render, size, burst, strike, shed, puff, ring, pillar, shards, rise, emit, apply,
  set: v => { pick = v in TIERS ? v : 'auto'; if (pick === 'auto') tier = 'high'; try { localStorage.setItem(KEY, pick); } catch (e) {} apply(); }, next: () => { const l = ['auto', 'high', 'medium', 'low', 'classic']; ATMOS.set(l[(l.indexOf(pick) + 1) % l.length]); },
  lower: () => { const i = ORDER.indexOf(tier); if (!on || pick !== 'auto' || i < 0 || i > 1) return false; tier = ORDER[i + 1]; apply(); return true; }, // one step down when the game runs slowly
  peek: at => { if (!on) return; const c = mood.cover, t = mood.tint, p = peekV.p || (peekV.p = new T.Vector3()), q = peekV.t || (peekV.t = new T.Color(TOWN.tint)); mood.cover = TOWN.cover; mood.tint = q; p.copy(K.cam.position); K.cam.position.set(at.x, 1.6, at.z); clouds(); K.cam.position.copy(p); mood.cover = c; mood.tint = t; }, // the sky over town, for the windows of the stores
  hide: v => { if (ok) { drift.visible = !v && on; fxO.visible = !v && on; } }, fresh: () => { C.fresh = true; }, get on() { return on; }, get able() { return ok; }, get pick() { return pick; }, get tier() { return tier; }, get deep() { return deep; }, get label() { const l = pick === 'auto' ? 'automatic' : pick; return l[0].toUpperCase() + l.slice(1); }, mood, MOOD, TOWN, CAVE, ROOM, C, get dbg() { return { main, air, mips, vol, final, march, noise, CL, driftM, fxM }; } };
})();
