'use strict';
/* The air of the world: clouds with real depth, light you can see in the air, bloom, and every small thing that floats, falls or sparks.
   ATMOS.init(kit)      once, after the scene and the sky exist
   ATMOS.tick(dt)       every step of the game, moves the particles
   ATMOS.draw(...)      draws one picture: scene, then light in the air, then bloom, then the grade
   ATMOS.burst / puff / ring / pillar / shards   effects, called by game.js
   ATMOS.set(name)      auto, high, medium, low or classic (classic is the look from before this file)
   ATMOS.patch(T)       once, before any material exists: gives every lit material the far shadows and the shadows of the clouds
   ATMOS.LIGHT          sun, sky and grade of each floor
   ATMOS.GLSL_AIR       for shaders that draw far things without writing depth. See "For other shaders"
   The order of a picture: scene, depth at half size, contact shade, light beams, bloom, then one pass that adds the distance, the curve of the film and the grade.
   The clouds are marched into a round picture of the whole sky, a small tile each frame, so they cost the same on any screen size. */
window.ATMOS = (() => {
let T, K, ren, on = false, ok = false, deep = true, W = 0, H = 0; const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const TIERS = { // ao: slices of contact shade, 0 is none. far, near: sides of the two shadow pictures. sky: side of the sky picture. steps: samples along each ray of light. half: how much smaller that picture is. many: share of the particles
  ultra: { sky: 2048, steps: 24, half: 2, many: 1, msaa: 4, ao: 3, aoHalf: 1, far: 3072, near: 4096, mirror: .75 },
  high: { sky: 1536, steps: 20, half: 2, many: 1, msaa: 4, ao: 2, far: 2048, near: 3072, mirror: .5 }, medium: { sky: 1152, steps: 14, half: 3, many: .65, msaa: 4, ao: 1, far: 2048, near: 2048 }, low: { sky: 768, steps: 8, half: 4, many: .35, msaa: 2, ao: 0, far: 1024, near: 2048 }, classic: null };
const ORDER = ['ultra', 'high', 'lean', 'medium', 'low'], KEY = 'skyloom-graphics'; let pick = 'auto', tier = 'high';

// Automatic keeps full-resolution geometry, skies and foliage. Filter high
// contrast edges in the existing grading pass instead of multisampling HDR.
// It starts at 'high', fully multisampled, and only falls back to 'lean' on a computer that can't keep up.
const balanced = { ...TIERS.high, msaa: 0, near: 2048, steps: 16, half: 3, ao: 1, mirror: 0 }; TIERS.lean = balanced;
const balancedMedium = { ...TIERS.medium, msaa: 0 };
const quality = () => pick === 'auto' && deep && tier==='medium' ? balancedMedium : TIERS[tier];

/* ---------- The mood of each place ---------- */
// cover: how much of the sky is cloud. mist: how thick the air is. low: metres the mist reaches up. shaft: strength of the light beams. glow: bloom. from: brightness where bloom starts
const MOOD = [
  { cover: .41, mist: .0007, low: 8, shaft: .44, glow: .30, from: 2.1, tint: 0xffffff },
  { cover: .45, mist: .0014, low: 6, shaft: .5, glow: .38, from: 2.0, tint: 0xffffff },
  { cover: .52, mist: .0016, low: 6, shaft: .6, glow: .32, from: 2.1, tint: 0xffffff },
  { cover: .46, mist: .0021, low: 5, shaft: .7, glow: .62, from: 1.3, tint: 0xffffff },
], TOWN = { cover: .40, mist: .0006, low: 10, shaft: .42, glow: .30, from: 2.0, tint: 0xffffff }, CAVE = { cover: 0, mist: .024, low: 1.5, shaft: 0, glow: .7, from: .9, tint: 0xffffff }, ROOM = { cover: 0, mist: .02, low: 6, shaft: .55, glow: .6, from: .85, tint: 0xffffff };
/* The light of each floor. sun: [colour, strength, height in degrees, direction in degrees]. sky: overhead and at the horizon. ring: the glow around the sun. sky2: light from the sky, its strength. ground: light thrown back by the sunny ground
   air: [how much the distance fills in per metre, metres of height over which the air thins out, colour that gets lost on the way: red, green, blue]. grade: [exposure, contrast, saturation, white balance, tint of the shadows, tint of the light parts] */
const LIGHT = [
  { sun: [0xfff0d4, 2.25, 40, 55], sky: [0x1f6fdc, 0xbfe3fb], ring: [0xfff0d2, .34], sky2: [0xa9ceff, .80], ground: [0x8fa468, .8], air: [.00026, 420, .62, .92, 1.34], grade: [.91, 1.15, 1.17, [1.0, 1, 1.005], 0x183a78, 0xfffaf0], stars: 0 },
  { sun: [0xffc184, 2.25, 24, 38], sky: [0x2f6cc0, 0xffd3a0], ring: [0xffb46c, .86], sky2: [0xb2c4f0, .74], ground: [0xb07f4a, .8], air: [.00034, 380, .74, .98, 1.3], grade: [.92, 1.13, 1.13, [1.015, 1, .985], 0x22306a, 0xfff0d8], stars: 0 },
  { sun: [0xfff3e2, 1.45, 30, 62], sky: [0x1d62c8, 0xc4e2fa], ring: [0xfff2e0, .55], sky2: [0x9cc0f8, .54], ground: [0xa8bcd4, .72], air: [.00034, 460, .62, .95, 1.5], grade: [.84, 1.15, 1.08, [1.0, 1, 1.02], 0x10244c, 0xfff6ec], stars: 0 },
  { sun: [0xff9a80, 1.5, 14, 48], sky: [0x131f66, 0xa8609c], ring: [0xff7c62, 1.25], sky2: [0x94a2f4, .92], ground: [0x6464a0, .8], air: [.00048, 260, .9, 1.05, 1.2], grade: [1.04, 1.11, 1.10, [1.02, .98, 1.04], 0x1a1450, 0xffe0e4], stars: 1.7 },
];
const TOWNL = { ring: [0xffeccc, .36], air: [.00026, 400, .62, .92, 1.34], grade: [.91, 1.13, 1.16, [1.0, 1, 1.0], 0x1c3c78, 0xfffaf0], stars: 0 };
const mood = {}; let where = '';

/* ---------- Shader parts ---------- */
const FSV = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const SAFE = 'vec3 ok3(vec3 c){ return c.r + c.g + c.b >= 0. ? min(c, vec3(24.)) : vec3(0.); }\n';
const pass = (fs, un, o = {}) => new T.ShaderMaterial(Object.assign({ vertexShader: FSV, fragmentShader: 'precision highp sampler3D;\n' + SAFE + fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false }, o));
const rt = (w = 4, h = 4, o = {}) => new T.WebGLRenderTarget(w, h, Object.assign({ type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }, o));
let quad, qs, qc; const draw = (m, t) => { quad.material = m; ren.setRenderTarget(t); ren.render(qs, qc); };
const SUNLIT = `uniform sampler2D sh; uniform mat4 shM; uniform float shOn, farOn;
float lit(vec3 p){ if (shOn < .5) return 1.; vec4 c = shM * vec4(p, 1.); vec3 q = c.xyz / c.w; vec2 e = abs(q.xy - .5) * 2.; float m = max(e.x, e.y), k = q.z > 1. ? 1. : smoothstep(.82, .99, m), n = 1.; if (k < 1.) n = step(q.z - .002, dot(texture2D(sh, q.xy), vec4(1. / 16777216., 1. / 65536., 1. / 256., 1.) * .99609375)); if (k <= 0.) return n; float f = OUT; if (farOn > .5) { vec3 g = (farW * vec4(p, 1.)).xyz; if (max(max(abs(g.x - .5), abs(g.y - .5)), abs(g.z - .5)) < .495) f = step(g.z - .0008, texture2D(farSh, g.xy).r); } return mix(n, f, k); }
`;

const FAR_R = 176, CLOUD_R = 1100, FAR_D = 640; // half the width of the far shadow picture, of the cloud shadow picture, and how deep the far one reaches, in metres

/* ---------- For other shaders ---------- */
/* Everything that writes depth gets the air of the distance by itself, in the last pass. Shaders that draw far things without depth (cards of cloud or mist, glowing far things) do it like this:
     uniforms: Object.assign({ ...your own }, ATMOS.airU)     the same objects, kept up to date for you
     fragmentShader: ATMOS.GLSL_AIR + yours                    then: col = airOver(col, worldPosition);  col is linear light, before encodings_fragment
   airSky(direction) is the clear sky without sun disc and clouds. cloudShade(worldPosition) is 1 in the sun and less in the shadow of a cloud. farShade(worldPosition): the shadows of the land, single sample
   Only the camera of the game itself is meant. Never use airOver on something that also writes depth, or it gets the air twice. */
const GLSL_AIR = `
uniform vec3 airA, airB, airG, airS, airX, airE; uniform vec4 airK; uniform highp sampler2D farSh; uniform sampler2D cloudSh; uniform mat4 farW;
vec3 airSky(vec3 d){ float y = max(d.y, 0.), t = 1. - exp(-y * 3.6), c = clamp(dot(d, airS), -1., 1.), f = max(c, 0.), low = 1. - .75 * smoothstep(0., .7, y); vec3 s = mix(airB, airA, t) * (.90 + .10 * c); return s + airG * (pow(f, 5.) * .30 * low + pow(f, 48.) * .30 + pow(f, 420.) * .5); }
vec3 airOver(vec3 col, vec3 p){ vec3 d = p - airE; float D = length(d); if (D < .01) return col; float a = d.y * airK.y, h = exp(-clamp((airE.y - airK.z) * airK.y, -1., 8.)), thin = abs(a) < .001 ? 1. : (1. - exp(-clamp(a, -6., 30.))) / clamp(a, -6., 30.); vec3 T = exp(-airX * airK.x * D * h * thin); return col * T + airSky(d / D) * (1. - T); }
float cloudShade(vec3 p){ if (airK.w < .5) return 1.; vec2 q = (farW * vec4(p, 1.)).xy; return texture2D(cloudSh, (q - .5) * CLK + .5).r; }
float farShade(vec3 p){ vec3 g = (farW * vec4(p, 1.)).xyz; float m = max(max(abs(g.x - .5), abs(g.y - .5)), abs(g.z - .5)); return m > .495 ? 1. : mix(step(g.z - .0008, texture2D(farSh, g.xy).r), 1., smoothstep(.42, .49, m)); }
`.replace('CLK', () => (FAR_R / CLOUD_R).toFixed(5));

/* ---------- Shadows beyond the near ones ---------- */
/* The sun's own shadow picture covers the ground around you. A second one covers 350 metres. It is drawn a part at a time over some frames, only after you have moved or the sun has turned, and then shown at once.
   A third, small one holds the shadows of the clouds. Both lie in the same plane, square to the sun. */
const F = { patched: false, ready: false, jobs: [], cost: [], own: new Set(), pool: new Map() }, airU = {};
const patch = t => { T = t; if (F.patched || !T.DepthTexture) return; F.patched = true;
  const keep = o => { o.clone = () => o; return o; }, dt = () => { const d = new T.DepthTexture(4, 4, T.UnsignedShortType); d.format = T.DepthFormat; d.minFilter = d.magFilter = T.NearestFilter; return keep(d); }, rt0 = (n, o) => new T.WebGLRenderTarget(n, n, Object.assign({ minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }, o));
  [F.front, F.back] = [0, 1].map(() => rt0(4, { depthBuffer: true, format: T.RedFormat, depthTexture: dt(), minFilter: T.NearestFilter, magFilter: T.NearestFilter })); F.tex = F.front.depthTexture; F.cloud = rt0(256); keep(F.cloud.texture); F.ck = keep(new T.Vector4(0, FAR_R / CLOUD_R, 0, 0)); F.M = keep(new T.Matrix4()); F.W = keep(new T.Matrix4()); F.W0 = new T.Matrix4(); F.off = new T.Matrix4().set(0, 0, 0, -9, 0, 0, 0, -9, 0, 0, 0, -9, 0, 0, 0, 1); F.M.copy(F.off); F.W.copy(F.off);
  // three.js copies the uniforms of its own materials. Things whose clone() gives themselves back stay shared, so one change reaches every material
  Object.assign(airU, { airA: { value: new T.Color() }, airB: { value: new T.Color() }, airG: { value: new T.Color() }, airS: { value: new T.Vector3(0, 1, 0) }, airX: { value: new T.Vector3(1, 1, 1) }, airE: { value: new T.Vector3() }, airK: { value: new T.Vector4(0, .002, 0, 0) }, farSh: { value: F.tex }, farW: { value: F.W }, cloudSh: { value: F.cloud.texture } }); airU.farOn = { value: 0 };
  const k = 'shadowmap_pars_fragment', c = T.ShaderChunk; ['lambert', 'phong', 'standard', 'physical', 'toon', 'matcap'].forEach(n => { const q = T.ShaderLib[n]; if (q) Object.assign(q.uniforms, { farSh: { value: F.tex }, farM: { value: F.M }, cloudSh: { value: F.cloud.texture }, cloudK: { value: F.ck } }); });
  // a radius below 1 marks the sun of the open world and says where its near shadows start to hand over to the far ones; this kind of shadow has no other use for it
  c[k] = c[k].replace('float getShadow(', `uniform highp sampler2D farSh; uniform sampler2D cloudSh; uniform mat4 farM; uniform vec4 cloudK;
  float farLit(vec3 q){ float m = max(max(abs(q.x - .5), abs(q.y - .5)), abs(q.z - .5)); if (m > .495) return 1.; float N = float(textureSize(farSh, 0).x), e = 1. / N, z = q.z - .0007; vec2 t = q.xy * N, f = fract(t), b = (floor(t) + .5) * e; vec3 wx = vec3(1. - f.x, 1., f.x), wy = vec3(1. - f.y, 1., f.y); float s = 0.;
    for (int y = 0; y < 3; y++) { vec2 r = b + vec2(0., float(y - 1) * e); s += wy[y] * (step(z, texture2D(farSh, r - vec2(e, 0.)).r) * wx.x + step(z, texture2D(farSh, r).r) + step(z, texture2D(farSh, r + vec2(e, 0.)).r) * wx.z); } return mix(s * .25, 1., smoothstep(.42, .49, m)); }
  // The sun is not a point: a shadow is crisp at the foot of what throws it and melts with distance. Eight looks find how far away the caster is, then a turned spiral of sixteen soft looks fills that width
  float sunSoft(sampler2D map, vec2 size, vec3 q){ float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853, n = 0., far = 0.; vec2 e = 1. / size; float wide = size.x / 2048.;
    for (int i = 0; i < 8; i++) { float r = sqrt((float(i) + .5) / 8.) * 7. * wide, t = a + float(i) * 2.3999632; float d = unpackRGBAToDepth(texture2D(map, q.xy + vec2(cos(t), sin(t)) * r * e)); if (d < q.z - .0006) { far += d; n++; } }
    if (n < .5) return 1.; float w = clamp((q.z - far / n) * 129. * .62, .85, 6.5) * wide, s = 0.;
    for (int i = 0; i < 16; i++) { float r = sqrt((float(i) + .5) / 16.) * w, t = a + float(i) * 2.3999632; s += step(q.z - .00035 * r / wide, unpackRGBAToDepth(texture2D(map, q.xy + vec2(cos(t), sin(t)) * r * e))); } s *= .0625; return s * s * (3. - 2. * s); }
  float getShadow(`).replace('if ( frustumTest ) {', 'if (frustumTest && shadowRadius < 1.) shadow = sunSoft(shadowMap, shadowMapSize, shadowCoord.xyz);\n else if ( frustumTest ) {').replace('return shadow;', 'if (shadowRadius < 1.) { vec2 far2 = abs(shadowCoord.xy - .5) * 2.; float fk = shadowCoord.z > 1. ? 1. : smoothstep(shadowRadius, .97, max(far2.x, far2.y)); vec3 fq = (farM * vec4(shadowCoord.xyz, 1.)).xyz; if (fk > 0.) shadow = mix(shadow, farLit(fq), fk); if (cloudK.x > .5) shadow *= texture2D(cloudSh, (fq.xy - .5) * cloudK.y + .5).r; } return shadow;');
};
const stV = {}; const basis = sd => { stV.L = (stV.L || new T.Vector3()).copy(sd); stV.R = (stV.R || new T.Vector3()).set(sd.z, 0, -sd.x).normalize(); stV.U = (stV.U || new T.Vector3()).crossVectors(stV.L, stV.R); };
const solidOf = new Map(); let flatM = null; // what the shadow pictures are drawn with. Closed things show their back to the sun, so lit walls never shade themselves
const drawer = map => { if (!map) return flatM || (flatM = new T.MeshBasicMaterial({ side: T.BackSide, fog: false, toneMapped: false })); let m = solidOf.get(map); if (!m) { m = new T.MeshBasicMaterial({ map, alphaTest: .42, side: T.DoubleSide, fog: false, toneMapped: false }); solidOf.set(map, m); } return m; };
const isLand = o => o.receiveShadow && !o.isInstancedMesh && o.geometry.boundingSphere && o.geometry.boundingSphere.radius > 16; // hills throw shadows too
const big = (o, s) => { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return o.isInstancedMesh || g.boundingSphere.radius * s > .9; };
const sm = {}; const gather = () => { // everything that stands still and throws a shadow you could see from afar
  const out = F.jobs, cost = F.cost, c = F.c, w = window.WILDS, own = F.own; own.clear(); out.length = cost.length = 0;
  if (w && w.root && w.crowds) w.crowds.forEach(q => { (q.sh || []).forEach(o => own.add(o)); if (!q.shade || !q.cells || !q.M || !q.n) return; let e = F.pool.get(q); if (!e || e.n !== q.n) { let one = null; e = { n: q.n, l: q.shade.map(p => { const o = new T.InstancedMesh(p.g, drawer(p.depth && p.depth.map || null), one ? 0 : q.n); if (one) o.instanceMatrix = one.instanceMatrix; else { one = o; o.instanceMatrix.setUsage(T.DynamicDrawUsage); } o.frustumCulled = false; o.matrixAutoUpdate = false; return o; }) }; F.pool.set(q, e); }
    const M = e.l[0].instanceMatrix; let n = 0; for (const k of q.cells) { const dx = k.x - c.x, dy = k.y - c.y, dz = k.z - c.z, r = k.r + FAR_R; if (Math.abs(dx * stV.R.x + dz * stV.R.z) > r || Math.abs(dx * stV.U.x + dy * stV.U.y + dz * stV.U.z) > r) continue; M.array.set(q.M.subarray(k.i0 * 16, (k.i0 + k.n) * 16), n * 16); n += k.n; } if (!n) return; M.updateRange.count = n * 16; M.needsUpdate = true; e.l.forEach(o => { o.count = n; const g = o.geometry; out.push(o); cost.push(n * (g.index ? g.index.count : g.attributes.position.count) / 3); }); });
  const go = o => { if (!o.visible || own.has(o)) return; if (o.isMesh && !o.isSkinnedMesh && !o.userData.noFar && o.geometry.attributes.position) { const land = isLand(o), e = o.matrixWorld.elements, s = Math.hypot(e[0], e[1], e[2]); if (land && !o.castShadow && o.material.side === T.FrontSide) o.castShadow = true; if ((o.castShadow || land) && !o.material.transparent && big(o, s)) { sm.s = sm.s || new T.Sphere(); let ok = o.isInstancedMesh && !o.frustumCulled; if (!ok) { sm.s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); const d = sm.s.center.sub(c); ok = Math.abs(d.dot(stV.R)) < FAR_R + sm.s.radius && Math.abs(d.dot(stV.U)) < FAR_R + sm.s.radius; } if (ok) { let p = F.pool.get(o); const m = drawer(o.material.alphaTest > 0 ? o.material.map : null); if (!p || p.geometry !== o.geometry) { p = o.isInstancedMesh ? new T.InstancedMesh(o.geometry, m, 0) : new T.Mesh(o.geometry, m); p.frustumCulled = false; p.matrixAutoUpdate = false; F.pool.set(o, p); } p.matrixWorld.copy(o.matrixWorld); if (o.isInstancedMesh) { p.instanceMatrix = o.instanceMatrix; p.count = o.count; } out.push(p); cost.push((o.count || 1) * (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3); } } }
    for (const k of o.children) go(k); };
  K.scene.children.forEach(o => { if (o !== K.skyO && !o.isLight) go(o); });
};
const farShadow = all => { // one step of the far picture. all: everything at once, for a new place
  const cam = F.cam, sd = K.sunDir, eye = K.P;
  const root = window.WILDS && WILDS.root; if (F.root !== root) { F.root = root; F.pool.forEach(e => { if (e.l) e.l.forEach(o => o.dispose()); }); F.pool.clear(); F.busy = false; all = true; }
  if (!F.busy) {
    const moved = !F.c || Math.hypot(eye.x - F.px, eye.z - F.pz) > 12, turned = !F.d || F.d.dot(sd) < (quality()===balanced ? .999986 : .9999985); if (!all && !moved && !turned) return;
    basis(sd); F.d = (F.d || new T.Vector3()).copy(sd); F.px = eye.x; F.pz = eye.z; const g = FAR_R * 2 / F.back.width, a = Math.round((eye.x * stV.R.x + eye.z * stV.R.z) / g) * g, b = Math.round((eye.x * stV.U.x + eye.y * stV.U.y + eye.z * stV.U.z) / g) * g, l = eye.x * sd.x + eye.y * sd.y + eye.z * sd.z;
    F.c = (F.c || new T.Vector3()).set(0, 0, 0).addScaledVector(stV.R, a).addScaledVector(stV.U, b).addScaledVector(stV.L, l); cam.position.copy(F.c).addScaledVector(sd, FAR_D * .6); cam.up.set(0, 1, 0); cam.lookAt(F.c); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); F.W0.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    gather(); F.busy = true; F.clear = true; F.i = 0;
  }
  const was = ren.autoClear, budget = all ? 1e12 : TIERS[tier].many > .5 ? 90000 : 45000; let n = 0; while (F.sc.children.length) F.sc.children.pop().parent = null; while (F.i < F.jobs.length && (n === 0 || n + F.cost[F.i] < budget)) { const o = F.jobs[F.i]; n += F.cost[F.i++]; o.parent = F.sc; F.sc.children.push(o); }
  ren.autoClear = false; ren.setRenderTarget(F.back); if (F.clear) { ren.clear(); F.clear = false; } if (n) ren.render(F.sc, cam); 
  if (F.i >= F.jobs.length) { F.jobs.length = 0; quad.material = F.copy; ren.setRenderTarget(F.front); ren.clear(); ren.render(qs, qc); F.W.copy(F.W0); F.dl = (F.dl || new T.Vector3()).copy(F.d); F.cs = (F.cs || new T.Vector3()).copy(F.c); F.busy = false; F.ready = true; } ren.autoClear = was;
};
const makeFar = () => { F.cam = new T.OrthographicCamera(-FAR_R, FAR_R, FAR_R, -FAR_R, 0, FAR_D); F.sc = new T.Scene(); F.sc.matrixWorldAutoUpdate = false; F.sc.matrixAutoUpdate = false; F.copy = pass('varying vec2 u; uniform highp sampler2D t; void main(){ gl_FragColor = vec4(1.); gl_FragDepth = texture2D(t, u).r; }', { t: { value: F.back.depthTexture } }, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth });
  F.cl = pass(CLOUD + 'varying vec2 u; uniform vec3 at, R, U, L; uniform float dark; void main(){ vec2 q = (u - .5) * 2. * float(' + CLOUD_R + '); vec3 p = at + R * q.x + U * q.y; float y = Y0 + 150.; p += L * ((y - p.y) / max(L.y, .1)); p.y = y; float v = puffy(p, .22, 0.); gl_FragColor = vec4(vec3(1. - dark * smoothstep(.02, .55, v)), 1.); }', { nz: CL.nz, cover: CL.cover, w: { value: 0 }, at: { value: new T.Vector3() }, R: { value: new T.Vector3() }, U: { value: new T.Vector3() }, L: { value: new T.Vector3() }, dark: { value: .72 } }); };
const shadows = (out,updateNear) => { // before each picture
  if (!F.patched || !F.cam) return; const S = K.sun, open = out && on; if (!open) { F.M.copy(F.off); F.ck.x = 0; airU.airK.value.w = 0; airU.farOn.value = 0; return; }
  if (F.fresh) { F.busy = false; F.fresh = false; F.d = null; farShadow(true); } else if (!updateNear || quality()!==balanced || F.delay) { F.delay=false; farShadow(false); } else F.delay=true;
  if(updateNear){ S.updateMatrixWorld(); S.target.updateMatrixWorld(); S.shadow.updateMatrices(S); } F.M.copy(S.shadow.matrix).invert().premultiply(F.W); airU.farOn.value = 1;
  const u = F.cl.uniforms, e = F.W.elements; u.w.value = K.time(); basis(F.dl); u.at.value.copy(F.cs); u.R.value.copy(stV.R); u.U.value.copy(stV.U); u.L.value.copy(stV.L); u.dark.value = .72 * clamp(K.sky.k.value * 1.4 - .1) * clamp(K.sunDir.y * 5 - .2, .35, 1); if (F.cloudTime===undefined || Math.abs(u.w.value-F.cloudTime)>.065 || F.cloudBasis!==F.front || !F.ck.x){
    draw(F.cl,F.cloud);F.cloudTime=u.w.value;F.cloudBasis=F.front;
  } F.ck.x = 1; airU.airK.value.w = 1;
};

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
let march, skyM, oldSky; const CL = { nz: { value: null }, s: { value: null }, sc: { value: null }, amb: { value: null }, cover: { value: .5 }, w: { value: 0 }, eye: { value: null }, tint: { value: null }, st: { value: 72 }, jt: { value: 0 } };
const CLOUD = `uniform highp sampler3D nz; uniform float cover, w; const float RE = 14000., Y0 = 330., Y1 = 1080.;
float puffy(vec3 p, float h, float fine){ vec3 q = p + vec3(w * 4., 0., w * 1.8); float big = texture(nz, vec3(q.xz * .000105, .31)).b, far = texture(nz, vec3(q.zx * .00034 + .4, .73)).b; float cv = clamp(cover + (big - .5) * 1.35 + (far - .5) * .6, 0., 1.); if (cv < .08) return 0.;
  float b = texture(nz, vec3(q.x, q.y * .9, q.z) * .00078 + vec3(0., w * .0004, 0.)).r, b2 = texture(nz, vec3(q.x, q.y, q.z) * .0021).r; float top = mix(.22, 1.05, smoothstep(.35, .95, cv)), x = clamp(h / top, 0., 1.4), g = smoothstep(0., .045, h) * (1. - x * x * .72) * smoothstep(1.25, .8, x); float d = (b * .74 + b2 * .26 + .06) * g - mix(.86, .36, cv); if (d <= 0.) return 0.; d = min(d * 5., 1.);
  if (fine > .5) { vec3 r = q * .0052 - vec3(0., w * .012, 0.); r += (b2 - .5) * .22; float e = 1. - (texture(nz, r).g * .58 + texture(nz, r * 2.6).g * .28 + texture(nz, r * 5.7).a * .14); e = mix(1. - e, e, clamp(h * 7., 0., 1.)); d = clamp((d - e * mix(.55, 1.05, h) * (1. - d * .55)) * 3.4, 0., 1.); } return d; }
`;
const makeSky = () => {
  Object.assign(CL, airU); march = pass(GLSL_AIR + CLOUD + `varying vec2 u; uniform vec3 s, sc, amb, eye, tint; uniform float st, jt;
    float high(vec3 p){ return length(p - vec3(0., -RE, 0.)) - RE; } float shell(vec3 d, float y){ float k = d.y * RE; return -k + sqrt(max(k * k + 2. * RE * y + y * y, 0.)); }
    float hg(float c, float g){ return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .0796; }
    void main(){ vec2 q = (u * 2. - 1.) * ${SPREAD}; float r2 = dot(q, q); if (r2 > 1.27) { gl_FragColor = vec4(0., 0., 0., 1.); return; } vec3 d = vec3(2. * q.x, 1. - r2, 2. * q.y) / (1. + r2);
      float t0 = shell(d, Y0), t1 = min(shell(d, Y1), t0 + 2600.), n = floor(mix(st, st * .62, clamp(d.y * 1.3, 0., 1.))), dt = (t1 - t0) / n, j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))) + jt) * .5 + .25, t = t0 + dt * j, c = dot(d, s), far = 0., fw = 0.;
      float p0 = mix(hg(c, .7), hg(c, -.2), .45) * 5.4 + pow(max(c, 0.), 70.) * 1.4, p1 = mix(hg(c, .35), hg(c, -.1), .5) * 5.4, p2 = .43; vec3 L = vec3(0.), low = airSky(vec3(s.x, 0., s.z) * .7) * .30 + airB * .12; float Tr = 1.; vec3 o = vec3(eye.x, 0., eye.z);
      for (int i = 0; i < 80; i++) { if (float(i) >= n || Tr < .015) break; vec3 p = d * t, w0 = p + o; float al = high(p), h = (al - Y0) / (Y1 - Y0); w0.y = al; float e = puffy(w0, h, 1.);
        if (e > .004) { float od = 0., l = 26.; vec3 sp = w0; for (int k = 0; k < 5; k++) { sp += s * l; od += puffy(sp, (sp.y - Y0) / (Y1 - Y0), k < 2 ? 1. : 0.) * l; l *= 1.8; }
          /* light that bounced once, a few times and many times inside the cloud: each reaches deeper and has less direction. Then the dark seams of thin edges seen with the sun behind you */
          float up = clamp(h, 0., 1.), pw = mix(1., 1. - exp(-(e * 9. + od * .02)), .55 * clamp(.6 - c * .6, 0., 1.)), sun = (exp(-od * .034) * p0 + exp(-od * .0125) * .62 * p1 + exp(-od * .0042) * .30 * p2) * pw; vec3 S = sc * sun * 1.05 + (amb * mix(.16, .92, sqrt(up)) + low * (1. - up) * .55) * mix(1., .72, e) * tint; float sg = e * .026, x = exp(-sg * dt); L += S * (1. - x) * Tr; far += t * (1. - x) * Tr; fw += (1. - x) * Tr; Tr *= x; }
        t += dt; }
      vec3 back = airSky(d); if (fw > 0.) { far /= fw; float hz = 1. - exp(-pow(far / 5200., 1.6)); L = mix(L, back * (1. - Tr), hz * .85); }
      if (Tr > .02 && d.y > .02) { /* thin ice clouds far above, combed out by the wind */ vec2 c2 = d.xz / (d.y + .16) * 1.5 + eye.xz * .00004 + vec2(w * .0011, w * .0004); vec2 wv = vec2(texture(nz, vec3(c2 * .21, .12)).b, texture(nz, vec3(c2 * .21, .62)).b) - .5; vec2 r = vec2(c2.x * .82 + c2.y * .57, c2.y * .82 - c2.x * .57) + wv * 1.1; float a = texture(nz, vec3(r.x * .16, r.y * .62, .4)).r, b1 = texture(nz, vec3(r.x * .5, r.y * 2.3, .9)).r, k = smoothstep(.44, .80, a * .62 + b1 * .38) * smoothstep(.40, .66, texture(nz, vec3(c2 * .11, .5)).b + cover * .12) * smoothstep(.03, .22, d.y) * .62; L += (sc * (.30 + p1 * .34) + amb * .30) * k * Tr * .8; Tr *= 1. - k * .85; }
      gl_FragColor = vec4(L, Tr); }`, CL);
  // the dome itself: colour, sun, stars' room, and the finished cloud pictures
  oldSky = K.skyM.fragmentShader; skyM = K.skyM; Object.assign(skyM.uniforms, airU, { stars: { value: 0 }, sunk: { value: new T.Color() }, tw: { value: 0 }, c0: { value: null }, c1: { value: null }, cm: { value: 0 }, fogc: { value: K.scene.fog.color } });
};
const DOME = GLSL_AIR + `uniform vec3 s, sunk; uniform float k, cm, stars, tw; uniform sampler2D c0, c1; varying vec3 p;
  vec3 h33(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
  void main(){ vec3 n = normalize(p); float q = max(dot(n, s), 0.); vec3 c = airSky(n);
    if (stars > .01 && n.y > 0.) { vec3 g = n * 90., i = floor(g), r = h33(i); vec3 o = g - i - (.2 + .6 * r); float b = pow(fract(r.x * 17.3 + r.y * 9.1), 7.), m = smoothstep(.0, .35, n.y); c += mix(vec3(.65, .8, 1.), vec3(1., .85, .7), r.z) * smoothstep(.07 + .07 * b, .0, length(o)) * (.10 + b * 2.2) * (.75 + .25 * sin(tw * (1.5 + r.x * 3.) + r.y * 40.)) * m * stars; }
    float disc = mix(smoothstep(.99955, .99972, q) * .9, smoothstep(.99985, .99991, q) * 14., smoothstep(.25, .5, k)); c += sunk * (disc + pow(q, 2600.) * 1.2);
    vec2 m = n.xz / (1. + max(n.y, -.3)) / ${SPREAD} * .5 + .5; vec4 v = vec4(0.); vec2 ct = 1. / vec2(textureSize(c1, 0)); /* three by three: the grain of the cloud picture repeats in that step and cancels out */ for (int i = 0; i < 9; i++) { vec2 o = m + vec2(float(i % 3) - 1., float(i / 3) - 1.) * ct; v += mix(texture2D(c0, o), texture2D(c1, o), cm) * (1. / 9.); } v = mix(vec4(0., 0., 0., 1.), v, smoothstep(-.02, .035, n.y)); c = c * v.a + v.rgb;
    gl_FragColor = vec4(c, 1.);\n#include <encodings_fragment>\n}`;
const cloudTile = (target, i) => { const n = target.width / TILES, x = i % TILES * n, y = Math.floor(i / TILES) * n; target.scissorTest = true; target.scissor.set(x, y, n, n); target.viewport.set(0, 0, target.width, target.width); draw(march, target); target.scissorTest = false; };
const clouds = (defer = false) => {
  const u = CL, k = K.sky.k.value, sd = K.sunDir, q = C.seen; const a = airU.airB.value; u.s.value.copy(sd); u.sc.value.copy(K.sun.color).multiplyScalar(K.sun.intensity); u.amb.value.copy(K.hemi.color).multiplyScalar(K.hemi.intensity * 1.15).lerp(K.sky.b.value, .35); u.eye.value.copy(K.cam.position); u.cover.value = mood.cover; u.tint.value.copy(mood.tint);
  // Spread expensive updates over adjacent frames. Never delay a new sky.
  if (defer && !C.deferred && !C.fresh && q && q.d.dot(sd)>.99999 && Math.abs(q.k-k)<.02) {
    C.deferred=true;
    return;
  }
  C.deferred=false;
  // a sudden change of place or hour needs the whole sky at once. Usually that happens behind a loading screen
  if (C.fresh || !q || q.d.dot(sd) < .992 || Math.abs(q.k - k) > .16 || Math.abs(q.a.r - a.r) + Math.abs(q.a.g - a.g) + Math.abs(q.a.b - a.b) > .2) { C.fresh = false; for (let i = 0; i < TILES * TILES; i++) cloudTile(C.t[0], i); C.i = 1; C.cut = 0; C.flat = true; C.seen = { d: sd.clone(), k, a: a.clone() }; }
  // three pictures: two that you see blending into each other, one being drawn
  const build = C.t[C.i]; if (C.cut === 0) { u.w.value = K.time(); C.w = u.w.value; u.jt.value = (u.jt.value + .618) % 1; } u.w.value = C.w; cloudTile(build, C.cut++); const s = skyM.uniforms;
  const old = C.t[(C.i + 1) % 3], now = C.t[(C.i + 2) % 3]; s.c0.value = (C.flat ? now : old).texture; s.c1.value = now.texture; s.cm.value = C.cut / (TILES * TILES);
  if (C.cut >= TILES * TILES) { C.cut = 0; C.i = (C.i + 1) % 3; C.flat = false; C.seen = { d: sd.clone(), k, a: a.clone() }; }
};

/* ---------- Light in the air ---------- */
let vol, blurV, half, aoP, aoB, eyeP, tones = [],  air = [], down, up, first, final, mips = []; const LAMPS = 6;
const makeAir = () => {
  const un = { dp: { value: null }, nz: { value: noise.texture }, sh: { value: null }, shM: { value: new T.Matrix4() }, shOn: { value: 0 }, iv: { value: new T.Matrix4() }, eye: { value: new T.Vector3() }, sd: { value: new T.Vector3() }, sc: { value: new T.Color() }, amb: { value: new T.Color() }, fogc: { value: new T.Color() }, w: { value: 0 }, mist: { value: .01 }, low: { value: 8 }, base: { value: 0 }, shaft: { value: 1 }, far: { value: 60 }, cover: { value: .5 }, out1: { value: 1 }, n: { value: 24 }, lp: { value: Array.from({ length: LAMPS }, () => new T.Vector4()) }, lc: { value: Array.from({ length: LAMPS }, () => new T.Color()) } };
  Object.assign(un, { farSh: airU.farSh, farW: airU.farW, farOn: airU.farOn, open: { value: 0 }, cloudSh: airU.cloudSh });
  vol = pass('#define OUT .55\nuniform highp sampler2D farSh; uniform sampler2D cloudSh; uniform mat4 farW;\n' + SUNLIT + CLOUD + `varying vec2 u; uniform highp sampler2D dp; uniform float open; uniform mat4 iv; uniform vec3 eye, sd, sc, amb, fogc; uniform float mist, low, base, shaft, far, out1, n; uniform vec4 lp[${LAMPS}]; uniform vec3 lc[${LAMPS}];
    float thick(vec3 p){ float h = max(p.y - base, 0.); float v = texture(nz, p * vec3(.021, .034, .021) + vec3(w * .010, -w * .004, w * .006)).b; return mist * (.42 + exp(-h / low) * mix(.35, 2.1, smoothstep(.32, .72, v))); }
    void main(){ float z = texture2D(dp, u).r; vec4 q = iv * vec4(u * 2. - 1., z * 2. - 1., 1.); vec3 P = q.xyz / q.w, d = P - eye; float D = length(d); d /= D; bool sky = z > .9999999; if (sky) D = 900.;
      vec2 g = floor(mod(gl_FragCoord.xy, 4.)); float j = fract((g.x * 4. + mod(g.y * 7. + g.x * 5., 16.)) / 16. + g.y * .1875 + .03125), R = min(D, far), S = 0., F = 0., t0 = 0., B = 0., A = 0.;
      for (int i = 0; i < 32; i++) { if (float(i) >= n) break; float x = (float(i) + 1.) / n, t1 = R * x * (.3 + .7 * x), dt = t1 - t0; vec3 p = eye + d * (t0 + dt * j); float k = thick(p) * dt; F += k; float l = lit(p); S += k * l * exp(-F * .5); B += k * l; A += k; t0 = t1; } float shade = 1. - B / max(A, 1e-5); S *= mix(.42, 3.4, smoothstep(.08, .7, shade)); /* beams show best where most of the air is in shadow */
      float co = clamp(dot(d, sd), -1., 1.), ph, m2 = .15; vec3 L;
      if (open > .5) { /* out of doors: only beams, and a trace of mist low over the ground. The distance itself is added in the last pass */ ph = .10 + .55 * pow(max(co, 0.), 3.) + 1.1 * pow(max(co, 0.), 14.); if (sky) S *= .6; L = sc * S * ph * shaft + amb * F * .55; }
      else { float rest = max(min(D, 420.) - R, 0.), haze = mist * .42 * rest * exp(-max(eye.y + d.y * (R + rest * .4) - base, 0.) / 46.); if (sky) { S *= .45; haze *= .3; } S += haze * .16; F += haze * .4; ph = .22 + .85 * pow(max(co, 0.), 3.5) + .8 * pow(max(co, 0.), 22.); L = sc * S * ph * shaft + mix(amb, fogc, .5) * F * .15; }
      for (int i = 0; i < ${LAMPS}; i++) { vec4 l = lp[i]; if (l.w <= 0.) continue; vec3 o = eye - l.xyz; float b = dot(d, o), c = dot(o, o), h2 = max(c - b * b, .0025), s = inversesqrt(h2), G = s * (atan((D + b) * s) - atan(b * s)); float fall = 1. - smoothstep(l.w * .25, l.w, sqrt(h2)); L += lc[i] * G * fall * fall; }
      float a = exp(-F * .55); float m = max(L.r, max(L.g, L.b)) / .62; L /= sqrt(1. + m * m); /* a beam never burns out to flat white */ gl_FragColor = vec4(L, a); }`, un);
  half = pass('varying vec2 u; uniform highp sampler2D dp; uniform vec2 nf; uniform int step2; void main(){ float z = texelFetch(dp, min(ivec2(gl_FragCoord.xy) * step2 + step2 - 1, textureSize(dp, 0) - 1), 0).r; gl_FragColor = vec4(nf.x * nf.y / (nf.y - z * (nf.y - nf.x)), 0., 0., 1.); }', { dp: { value: null }, nf: { value: new T.Vector2(.1, 1500) }, step2: { value: 2 } });
  // contact shade, after Jimenez and others (GTAO): along a few lines on the screen it looks how high the surroundings stand up around each point. r: how open the point is, g: small shadows of the sun that no shadow picture is fine enough for, b: distance
  aoP = pass(SUNLIT.replace('uniform sampler2D sh', '#define OUT 1.\nuniform highp sampler2D farSh; uniform mat4 farW; uniform sampler2D sh') + `varying vec2 u; uniform highp sampler2D zh; uniform vec2 pj; uniform vec3 sv, eye; uniform float slices, rad, open; uniform mat4 cw; const float PI = 3.14159265;
    vec3 at(vec2 p){ float z = texture2D(zh, p).r; return vec3((p * 2. - 1.) * pj * z, -z); }
    void main(){ vec3 P = at(u); float z = -P.z; if (z > 120.) { gl_FragColor = vec4(1., 1., z, 1.); return; } vec2 px = 1. / vec2(textureSize(zh, 0)); vec3 a = at(u + vec2(px.x, 0.)) - P, b = P - at(u - vec2(px.x, 0.)), c = at(u + vec2(0., px.y)) - P, d = P - at(u - vec2(0., px.y)); vec3 dx = abs(a.z) < abs(b.z) ? a : b, dy = abs(c.z) < abs(d.z) ? c : d, N = normalize(cross(dx, dy)), V = normalize(-P);
      vec2 g = floor(mod(gl_FragCoord.xy, 4.)); float n1 = fract((g.x * 4. + mod(g.y * 7. + g.x * 5., 16.)) / 16. + .03125), n2 = fract(g.x * .5 + g.y * .25 + n1 * .25), R = rad * (1. + z * .03); vec2 ru = R / (2. * z * pj); ru *= min(1., .16 / ru.y); float ao = 0.;
      for (float s = 0.; s < slices; s++) { float f = (s + n1) * PI / slices; vec2 w = vec2(cos(f), sin(f)); vec3 D = vec3(w, 0.), O = D - dot(D, V) * V, ax = normalize(cross(O, V)), pn = N - ax * dot(N, ax); float ln = length(pn) + 1e-5, sg = sign(dot(O, pn)), cn = clamp(dot(pn, V) / ln, 0., 1.), n = sg * acos(cn), h0 = -1., h1 = -1.;
        for (float t = 0.; t < 4.; t++) { vec2 o = w * ru * pow((t + .25 + n2 * .75) / 4., 1.7) + w * px; vec3 A = at(u + o) - P, B = at(u - o) - P; float la = max(length(A), 1e-6), lb = max(length(B), 1e-6); h0 = max(h0, mix(-1., dot(A, V) / la, clamp((R - la) / (R * .65), 0., 1.))); h1 = max(h1, mix(-1., dot(B, V) / lb, clamp((R - lb) / (R * .65), 0., 1.))); }
        float a0 = n + max(-acos(clamp(h1, -1., 1.)) - n, -PI * .5), a1 = n + min(acos(clamp(h0, -1., 1.)) - n, PI * .5); ao += ln * ((cn + 2. * a0 * sin(n) - cos(2. * a0 - n)) + (cn + 2. * a1 * sin(n) - cos(2. * a1 - n))) * .25; }
      ao = mix(clamp(ao / slices, 0., 1.), 1., smoothstep(50., 120., z)); float sh1 = 1.;
      float face = dot(N, sv); if (open > .5 && z < 30. && face > .08) { float len = .10 + z * .022, bias = z * .004 + .004; for (float t = 0.; t < 6.; t++) { vec3 q = P + N * bias + sv * len * (t + .3 + n1 * .7) / 6.; vec2 s = q.xy / (-q.z * pj) * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) break; float dz = -q.z - texture2D(zh, s).r; if (dz > bias && dz < .10 + z * .03) { sh1 = 0.; break; } }
        if (sh1 < 1.) sh1 = mix(1., mix(.42, 1., smoothstep(14., 30., z)), lit((cw * vec4(P, 1.)).xyz) * smoothstep(.08, .35, face)); }
      // Reject invalid samples before the spatial filter can spread them across a tile.
      if (!(ao >= 0. && sh1 >= 0.)) { ao = 1.; sh1 = 1.; }
      gl_FragColor = vec4(ao, sh1, z, 1.); }`, { zh: { value: null }, pj: { value: new T.Vector2() }, sv: { value: new T.Vector3() }, eye: un.eye, slices: { value: 2 }, rad: { value: .9 }, open: un.open, cw: { value: new T.Matrix4() }, sh: un.sh, shM: un.shM, shOn: un.shOn, farSh: airU.farSh, farW: airU.farW, farOn: airU.farOn });
  aoB = pass('varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ float z = texture2D(t, u).b, w = 0.; vec2 s = vec2(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec3 q = texture2D(t, u + (vec2(float(x), float(y)) - 1.5) * px).rgb; float k = 1. / (.03 + abs(q.b - z) / z); s += q.rg * k; w += k; } gl_FragColor = vec4(s / w, 0., 1.); }', { t: { value: null }, px: { value: new T.Vector2() } });
  // the eye gets used to dark woods and bright snow, a little and slowly. One dot, 48 looks at the picture
  eyeP = pass(`varying vec2 u; uniform sampler2D t, was; uniform float k, top; void main(){ float s = 0., n = 0.; for (int y = 0; y < 6; y++) for (int x = 0; x < 8; x++) { vec2 p = (vec2(float(x), float(y)) + .5) / vec2(8., 6.); vec3 c = ok3(texture2D(t, p).rgb); float w = 1. - .6 * smoothstep(.5, 1., p.y); s += log2(clamp(dot(c, vec3(.25, .65, .1)), .02, 2.5)) * w; n += w; } float now = clamp(pow(.26 / exp2(s / n), .38), .80, top), old = texture2D(was, vec2(.5)).r; gl_FragColor = vec4(vec3(old > .1 ? mix(old, now, k) : now), 1.); }`, { t: { value: null }, was: { value: null }, k: { value: 1 }, top: { value: 1.4 } }); tones = [rt(1, 1), rt(1, 1)];
  blurV = pass(`varying vec2 u; uniform sampler2D t; uniform highp sampler2D zh; uniform vec2 px;
    void main(){ float z = texture2D(zh, u).r, w = 0.; vec4 s = vec4(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 p = u + (vec2(float(x), float(y)) - 1.5) * px; vec2 c = (floor(p / px) + .5) * px; float k = 1. / (.04 + abs(texture2D(zh, c).r - z) / z); s += texture2D(t, c) * k; w += k; } gl_FragColor = s / w; }`, { t: { value: null }, zh: { value: null }, px: { value: new T.Vector2() } });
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
/* The last pass. Out of doors: contact shade, then the air of the distance, beams and bloom, then exposure, the curve and the grade of the place.
   The curve is Uchimura's from Gran Turismo: straight through the middle, so painted colours stay what they are, with a toe that makes shade deep and a shoulder that keeps clouds and sun from burning out.
   Three parts of it run per colour, one part keeps the hue. Rooms, caves and the menu were lit for the older curve and keep it (old = 1). */
const makeFinal = () => {
  final = pass(GLSL_AIR + `varying vec2 u; uniform sampler2D t, v, bm, ao, ev; uniform highp sampler2D dp, zh; uniform vec3 lo, hi, wb, gr; uniform vec4 k; uniform vec3 ln; uniform vec2 vs, zs, nf, one, swing; uniform vec3 turnBlur; uniform vec4 bladeLine; uniform mat4 iv; uniform float asp, foc, hz, glow, far0, aoK, old, crisp, smoothEdges, lumaA;
    vec3 px(vec2 p){ vec3 v = texture2D(t, p).rgb; if (v.r + v.g + v.b >= 0.) return v; v = texture2D(t, p + vec2(.003, 0.)).rgb; if (v.r + v.g + v.b >= 0.) return v; v = texture2D(t, p - vec2(.003, 0.)).rgb; return v.r + v.g + v.b >= 0. ? v : vec3(.1); }
    float zl(float z){ return nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); }
    vec4 soft(sampler2D q, vec2 qs, vec2 p, float z){ vec2 g = p * qs - .5, f = fract(g), b = (floor(g) + .5) / qs, o = 1. / qs; vec4 s = vec4(0.); float n = 0.; for (int i = 0; i < 4; i++) { vec2 e = vec2(float(i & 1), float(i >> 1)), c = b + e * o, m = mix(1. - f, f, e); float w = (m.x * m.y + .002) / (.02 + abs(texture2D(zh, c).r - z) / z); s += texture2D(q, c) * w; n += w; } return s / n; }
    vec2 lens(vec2 p){ vec2 q = p - .5, k = 4. * q * q; return .5 + q * (1. + ln.x * vec2(1., .45) * (1. - k) - ln.y * (1. - k) * k.yx); }
    vec3 gt(vec3 x){ const float P = 1., a = 1., m = .22, l = .4, c = 1.36, b = 0.; const float l0 = (P - m) * l / a, S0 = m + l0, S1 = m + a * l0, C2 = a * P / (P - S1), CP = -C2 / P; vec3 w0 = 1. - smoothstep(0., m, x), w2 = step(m + l0, x), w1 = 1. - w0 - w2; return m * pow(max(x, 0.) / m, vec3(c)) * w0 + (m + a * (x - m)) * w1 + (P - (P - S1) * exp(CP * (x - S0))) * w2; }
    vec3 tm(vec3 c){ float l = c.r + c.g + c.b; return c / (1. + l * .5); }
    void main(){ vec2 w0 = lens(u), q = u - .5; float r = dot(q * vec2(asp / 1.5, 1.), q * vec2(asp / 1.5, 1.)); vec3 c = px(w0); if (hz > .002) { vec2 o = vec2(.017, .004) * hz; c = mix(c, (px(w0 + o) + px(w0 - o)) * .5, hz * smoothstep(.004, .12, r)); }
      // the sides of the picture are always a little soft, and much softer while somebody talks to you: a round lens, sixteen looks in a spiral
      float sf = foc * smoothstep(.06, .24, r); if (sf > .01) { vec3 b = c; float n = 1.; for (int i = 0; i < 16; i++) { float g = float(i) + .5, an = g * 2.39996; vec2 o = vec2(cos(an) / asp, sin(an)) * sqrt(g / 16.) * .0052; vec3 s = px(w0 + o); float k = 1. + dot(s, vec3(.3)) * .6; b += s * k; n += k; } c = mix(c, b / n, sf); }
      if (crisp > .01 && hz < .02) { /* sharper where there is little contrast, hardly where there is much already, so edges get no halo (the idea of AMD's CAS) */ vec3 n = tm(px(w0 + vec2(0., one.y))), s = tm(px(w0 - vec2(0., one.y))), e = tm(px(w0 + vec2(one.x, 0.))), w = tm(px(w0 - vec2(one.x, 0.))), m = tm(c); vec3 mn = min(m, min(min(n, s), min(e, w))), mx = max(m, max(max(n, s), max(e, w))); vec3 am = sqrt(clamp(min(mn, 1.6 - mx) / max(mx, 1e-3), 0., 1.)) * -crisp * (1. - sf); vec3 o = clamp((m + (n + s + e + w) * am) / (1. + 4. * am), mn * .85, mx * 1.12); if(smoothEdges > .5){
          vec3 y = vec3(.299,.587,.114);
          vec2 grad = vec2(dot(e-w,y),dot(n-s,y));
          float edge = smoothstep(.045,.19,dot(mx-mn,y));
          vec3 across = mix(n+s,e+w,smoothstep(-.08,.08,abs(grad.x)-abs(grad.y))) * .5;
          o = mix(o,mix(m,across,.38),edge);
        }
        c = max(c * (o + 1e-4) / (m + 1e-4), 0.); }
      if (ln.z > .001 && hz < .02) { vec2 f = q * smoothstep(.10, .55, r) * .0028 * ln.z; if (r > .10) { c.r = mix(c.r, px(w0 + f).r, .85); c.b = mix(c.b, px(w0 - f).b, .85); } }
      vec2 driftPx = turnBlur.xy + q * turnBlur.z;
      if (dot(swing,swing) > .04) {
        vec2 ab = bladeLine.zw - bladeLine.xy, ap = w0 - bladeLine.xy;
        float along = clamp(dot(ap,ab) / max(dot(ab,ab),1e-6),0.,1.);
        float distPx = length((ap - ab * along) / one);
        driftPx = mix(driftPx, swing, 1. - smoothstep(6.,25.,distPx));
      }
      if (dot(driftPx,driftPx) > .04) {
        vec2 shift = driftPx * one;
        c = mix(c, .5 * (px(w0-shift) + px(w0+shift)), .26);
      }
      float z0 = texture2D(dp, w0).r, z = zl(z0); bool sky = z0 > .9999999;
      if (aoK > .01 && !sky) { vec2 a = soft(ao, zs, w0, z).rg; float br = smoothstep(.15, 1.1, dot(c, vec3(.3, .6, .1))); vec3 m = mix(vec3(1.), vec3(a.r) + (1. - a.r) * min(c, .5) * .5, aoK * (1. - .45 * br)); c *= m * mix(1., a.g, aoK); }
      if (far0 > .5 && !sky) { vec4 p = iv * vec4(w0 * 2. - 1., z0 * 2. - 1., 1.); c = airOver(c, p.xyz / p.w); }
      vec4 a = soft(v, vs, w0, sky ? min(z, 4000.) : z); if (a.a >= 0. && all(greaterThanEqual(a.rgb, vec3(0.)))) c = c * a.a + a.rgb; vec3 bl = texture2D(bm, w0).rgb; c += bl * glow; float vg = 1. - k.z * smoothstep(.08, .55, r);
      if (old > .5) { c *= k.y; c = c * (1. + c * .12) / (1. + c * .34); float l = dot(c, vec3(.25, .6, .15)); c = mix(vec3(l), c, k.x); c += lo * (1. - smoothstep(0., .3, l)) * .16; c *= mix(vec3(1.), hi * 1.12, smoothstep(.15, .8, l) * .75); c = mix(c, c * c * (3. - 2. * c), .42 * step(max(c.r, max(c.g, c.b)), 1.)); c *= vg; }
      else { c *= gr.x * texture2D(ev, vec2(.5)).r * wb * vg; c = max(c, 0.); c = .20 * pow(c / .20, vec3(gr.y)); float m = max(c.r, max(c.g, c.b)) + 1e-5; c = mix(c * (gt(vec3(m)).r / m), gt(c), .78); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, gr.z), 0.); c += lo * (1. - smoothstep(0., .22, l)) * .10; c *= mix(vec3(1.), hi, smoothstep(.2, .85, l) * .6); }
      if (ln.z > .001) { float e = smoothstep(.16, 1.5, dot(q * q, vec2(4.4, 2.6))); vec3 d = c * mix(vec3(1.), c * .35 + vec3(.40, .43, .49), e); c = mix(c, d, ln.z * .9); }
      c = clamp(c, 0., 1.); c = mix(c * 12.92, 1.055 * pow(c, vec3(.41667)) - .055, step(.0031308, c)); c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255.; gl_FragColor = vec4(c, mix(1., dot(c, vec3(.299, .587, .114)), lumaA)); }`,
    Object.assign({ t: { value: null }, v: { value: null }, dp: { value: null }, zh: { value: null }, ao: { value: null }, ev: { value: null }, bm: { value: null }, lo: { value: new T.Color() }, hi: { value: new T.Color() }, wb: { value: new T.Vector3(1, 1, 1) }, gr: { value: new T.Vector3(1, 1, 1) }, k: { value: new T.Vector4() }, ln: { value: new T.Vector3() }, vs: { value: new T.Vector2() }, zs: { value: new T.Vector2() }, one: { value: new T.Vector2() }, iv: { value: new T.Matrix4() }, nf: { value: new T.Vector2(.1, 1500) }, asp: { value: 1.6 }, foc: { value: 0 }, turnBlur: { value: new T.Vector3() }, swing: { value: new T.Vector2() }, bladeLine: { value: new T.Vector4() }, hz: { value: 0 }, glow: { value: .6 }, far0: { value: 0 }, aoK: { value: 0 }, old: { value: 0 }, smoothEdges: { value: 0 }, lumaA: { value: 0 }, crisp: { value: 0 } }, airU));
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
  driftM = new T.ShaderMaterial({ vertexShader: '#define OUT 1.\nuniform highp sampler2D farSh; uniform mat4 farW;\n' + SUNLIT + `attribute vec4 seed; attribute vec4 tint; uniform vec3 eye, sc, amb, sd; uniform float w, night, tall, room, ground, minw; uniform vec2 blow; varying vec4 vC; varying vec2 vU; varying float vK;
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
    uniforms: { w: { value: 0 }, eye: { value: new T.Vector3() }, sc: { value: new T.Color() }, amb: { value: new T.Color() }, sd: { value: new T.Vector3() }, night: { value: 0 }, tall: { value: 13 }, ground: { value: 0 }, room: { value: 0 }, minw: { value: .001 }, blow: { value: new T.Vector2(.7, .35) }, sh: { value: null }, shM: { value: new T.Matrix4() }, shOn: { value: 0 }, farSh: airU.farSh, farW: airU.farW, farOn: airU.farOn },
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
  if (key !== where) { const was = where; where = key; if (!was || was.split(',')[1] !== key.split(',')[1]) C.fresh = F.fresh = true; fillDrift(p.room ? AIR_ROOM : p.cave ? [[5, 230, p.glow], [0, 160, 0xbfd0e6], [3, 50, p.glow]] : p.town > .5 ? AIR_TOWN : FLOAT[p.isle]); } };
const tick = dt => {
  if (!on) return; clock += dt; settle(dt); const P = K.P, p = mood.p, near = (x, z, r) => Math.hypot(x - P.x, z - P.z) < r, some = TIERS[tier].many;
  if (!p.room && !p.cave) { const f = K.fire(); if (f && near(f.x, f.z, 45) && (fireT -= dt) < 0) { fireT = .075 / some; emit(SMOKE, f.x + rnd(.15, -.15), f.y + .9, f.z + rnd(.15, -.15), .25, rnd(1.1, .7), .12, rnd(3.6, 2.2), .16, rnd(1.1, .7), 0x9a9088, .32, -.05, .15); if (Math.random() < .6) emit(GLOW, f.x + rnd(.25, -.25), f.y + .5, f.z + rnd(.25, -.25), rnd(.5, -.3), rnd(2.2, 1), rnd(.4, -.4), rnd(1.6, .8), rnd(.03, .014), .003, 0xff8a34, 4, -.3, .5); } }
  if (!p.room && !p.cave && (wayT -= dt) < 0) { wayT = .09 / some; const s = K.stone(); if (s && near(s.x, s.z, 40)) { const a = rnd(TAU), r = rnd(1.1, .5); emit(GLOW, s.x + Math.cos(a) * r, s.y + rnd(.5), s.z + Math.sin(a) * r, -Math.sin(a) * .35, rnd(1.1, .5), Math.cos(a) * .35, rnd(2.6, 1.4), rnd(.045, .02), .004, 0x9a8cff, s.lit ? 3 : 1.1, 0, .2); } }
  // the blade sheds light while a skill is running
  const t = K.trail(); if (t) { spill += dt * (t.art ? 210 : 46) * some; while (spill > 1) { spill--; const q = rnd(1, .25); emit(t.art ? SPARK : GLOW, lerp(t.a.x, t.b.x, q), lerp(t.a.y, t.b.y, q), lerp(t.a.z, t.b.z, q), rnd(1.1, -1.1), rnd(1.3, -.5), rnd(1.1, -1.1), rnd(.7, .25), rnd(.022, .009) * (t.near ? .4 : 1), .003, t.hue || (t.art ? 0xffb84a : 0x7fd8ff), t.art ? 3.4 : 1.9, t.art ? 3 : .8, 1.6); } } else spill = 0;
};

/* ---------- What the place looks like: air, glow around the sun, grade. In town it melts from one to the other ---------- */
let look = null; const sight = (p, cam) => {
  const c = tc.v, L = LIGHT[p.isle] || LIGHT[0], N = TOWNL, k = p.town, n = p.night; if (!look) look = { wb: new T.Vector3(), lo: new T.Color(), hi: new T.Color(), c: new T.Color() };
  airU.airA.value.copy(K.sky.a.value); airU.airB.value.copy(K.sky.b.value); airU.airS.value.copy(K.sunDir); airU.airE.value.copy(cam.position); const day = p.isle ? 1 : clamp(K.sky.k.value); // by night the moon has only a faint glow
  airU.airG.value.set(L.ring[0]).lerp(c.set(N.ring[0]), k); if (!p.isle) airU.airG.value.lerp(K.sun.color, .6); airU.airG.value.multiplyScalar(lerp(L.ring[1], N.ring[1], k) * lerp(.10, 1, day)); const low = p.isle ? 0 : clamp((.62 - K.sunDir.y) / .25) * day; airU.airG.value.multiplyScalar(1 + low * .9);
  airU.airK.value.set(lerp(L.air[0], N.air[0], k) * (1 + low * .5), 1 / lerp(L.air[1], N.air[1], k), 0, airU.airK.value.w); airU.airX.value.set(lerp(L.air[2], N.air[2], k), lerp(L.air[3], N.air[3], k), lerp(L.air[4], N.air[4], k));
  const g = L.grade, h = N.grade; look.exp = lerp(g[0], h[0], k) * lerp(1, 1.05, n); look.con = lerp(g[1], h[1], k); look.sat = lerp(g[2], h[2], k); look.wb.set(lerp(g[3][0], h[3][0], k), lerp(g[3][1], h[3][1], k), lerp(g[3][2], h[3][2], k)); look.lo.set(g[4]).lerp(c.set(h[4]), k); look.hi.set(g[5]).lerp(c.set(h[5]), k);
  // Low sun warms lit surfaces while the shadows retain a cool violet bounce.
  look.wb.x += .045*low; look.wb.z -= .035*low;
  look.lo.lerp(c.set(0x3c3474),.55*low); look.hi.lerp(c.set(0xffdcb0),.45*low);
  look.con -= .018*low;
  const s = skyM.uniforms; s.stars.value = p.isle ? L.stars : n * 1.1; s.tw.value = K.time(); s.sunk.value.copy(K.sun.color).multiplyScalar(K.sun.intensity * .55);
};

/* ---------- Smoothing the finished picture ---------- */
// Walks along every step it finds to both of its ends and blends by how far away they are, so that a slanted line turns into an even ramp (the idea of Timothy Lottes' FXAA).
// Single dots that stand out from all their neighbours, as in far leaves, are pulled towards them. t: the picture as you will see it, its brightness in alpha
const EDGES = `varying vec2 u; uniform sampler2D t; uniform vec2 one; uniform float sub; float L(vec2 p){ return texture2D(t, p).a; }
  void main(){ vec4 m = texture2D(t, u); float M = m.a, N = L(u + vec2(0., one.y)), S = L(u - vec2(0., one.y)), E = L(u + vec2(one.x, 0.)), W = L(u - vec2(one.x, 0.)); float hi = max(M, max(max(N, S), max(E, W))), lo = min(M, min(min(N, S), min(E, W))), r = hi - lo; if (r < max(.030, hi * .085)) { gl_FragColor = vec4(m.rgb, 1.); return; }
    float NW = L(u + vec2(-one.x, one.y)), NE = L(u + one), SW = L(u - one), SE = L(u + vec2(one.x, -one.y)); float eh = abs(NW + SW - 2. * W) + 2. * abs(N + S - 2. * M) + abs(NE + SE - 2. * E), ev = abs(NW + NE - 2. * N) + 2. * abs(W + E - 2. * M) + abs(SW + SE - 2. * S); bool flat1 = eh >= ev;
    float sc = clamp(abs((2. * (N + S + E + W) + NW + NE + SW + SE) / 12. - M) / r, 0., 1.); sc = sc * sc * (3. - 2. * sc); sc = sc * sc * sub; float len = flat1 ? one.y : one.x, l1 = flat1 ? S : W, l2 = flat1 ? N : E, g1 = abs(l1 - M), g2 = abs(l2 - M), gr = max(g1, g2) * .25; bool neg = g1 >= g2; float av = .5 * ((neg ? l1 : l2) + M); if (neg) len = -len;
    vec2 st = flat1 ? vec2(one.x, 0.) : vec2(0., one.y), p = u + (flat1 ? vec2(0., len * .5) : vec2(len * .5, 0.)), a = p - st, b = p + st; float da = L(a) - av, db = L(b) - av; bool ea = abs(da) >= gr, eb = abs(db) >= gr;
    for (int i = 0; i < 10; i++) { if (ea && eb) break; float k = i < 3 ? 1. : i < 4 ? 1.5 : i < 8 ? 2. : i < 9 ? 4. : 8.; if (!ea) { a -= st * k; da = L(a) - av; ea = abs(da) >= gr; } if (!eb) { b += st * k; db = L(b) - av; eb = abs(db) >= gr; } }
    float na = flat1 ? u.x - a.x : u.y - a.y, nb = flat1 ? b.x - u.x : b.y - u.y; bool left = na < nb; bool good = (left ? da : db) < 0. != (M - av) < 0.; float off = good ? .5 - min(na, nb) / (na + nb) : 0.; off = max(off, sc) * len; gl_FragColor = vec4(texture2D(t, u + (flat1 ? vec2(0., off) : vec2(off, 0.))).rgb, 1.); }`;

/* ---------- One picture ---------- */
const peekV = {};
let main = null, shown = null, edgeP = null, halfs = null, evN = 0; const depthTex = () => { const d = new T.DepthTexture(4, 4, T.UnsignedInt248Type); d.format = T.DepthStencilFormat; d.minFilter = d.magFilter = T.NearestFilter; return d; };
const size = (w, h) => { W = w; H = h; if (!ok) return; const q = quality() || TIERS.low, z = (t, k) => t.setSize(on ? Math.max(2, W / k | 0) : 2, on ? Math.max(2, H / k | 0) : 2); if (main && main.samples !== AA.samples(q)) { main.dispose(); main.samples = AA.samples(q); } z(main, 1); if (shown) { const k = on && AA.smooth ? 1 : 1e9; z(shown, k); } if (halfs) halfs.forEach(t => z(t, q.aoHalf || 2)); if (half) half.uniforms.step2.value = q.aoHalf === 1 ? 1 : 2; if (F.front && F.front.width !== q.far) { [F.front, F.back].forEach(t => t.setSize(q.far, q.far)); F.fresh = true; F.busy = false; } mips.forEach((t, i) => z(t, 2 << i)); air.forEach(t => z(t, q.half)); C.t.forEach(t => { const s = on ? q.sky : TILES; if (t.width !== s) { t.setSize(s, s); C.fresh = true; } }); };
let soft = 1; // 0 once smoothing had to be given up
const M = { iv: null, s: null };
const render = o => { // o: { scene, cam, view, grade, sun: how much the sun is in view, haze, focus, lens, exposure }
  const { scene, cam } = o, view = o.view, p = mood.p || K.place(), out = !view && !p.room && !p.cave, w = K.time(), q = quality(), FU = out && deep && window.FLORA && FLORA.U, fog = scene.fog, f0 = fog.near, f1 = fog.far; if (!view) sight(p, cam);
  if (out && deep) { fog.near = 1e6; fog.far = 2e6; if (FU && FU.fogN) { FU.fogN.value = 1e6; FU.fogF.value = 2e6; } } 
  // Keep full-size shadow maps. Reuse their exact projection between updates.
  const sh=K.sun.shadow, auto=sh.autoUpdate, now=performance.now();
  const reuse=out && !F.fresh && sh.map && !sh.needsUpdate && M.sunDir && M.sunDir.dot(K.sunDir)>.99999 &&
    M.eyeShadow.distanceToSquared(K.P)<(q===balanced ? .25 : .09) && now-M.shadowAt<1000/(q===balanced ? 25 : 38);
  if (!view) { settle(0); if (out && K.skyO.visible) clouds(q===balanced && !reuse); const day = K.sun.color, L = K.sun.intensity; [driftM, fxM].forEach(m => { m.uniforms.eye.value.copy(cam.position); m.uniforms.sc.value.copy(day).multiplyScalar(L); m.uniforms.amb.value.copy(K.hemi.color).multiplyScalar(K.hemi.intensity); }); const u = driftM.uniforms; u.w.value = w; u.sd.value.copy(p.room ? K.sun.position : K.sunDir); if (p.room) u.sd.value.sub(K.sun.target.position).normalize(); u.night.value = p.isle === 3 ? .9 : p.night; u.ground.value = K.P.y; u.tall.value = p.room ? 4.4 : p.cave ? 9 : 13; u.room.value = p.room ? 1 : 0; u.minw.value = 1.1 * Math.tan(cam.fov * Math.PI / 360) / H * 1.6; fxM.uniforms.w.value = clock; flush(); drift.visible = driftN > 0; fxO.visible = last > clock; }
  if(reuse) sh.autoUpdate=false;
  else if(out){
    M.eyeShadow=(M.eyeShadow||new T.Vector3()).copy(K.P);
    M.sunDir=(M.sunDir||new T.Vector3()).copy(K.sunDir);
    M.shadowAt=now;
  } else M.shadowAt=-Infinity;
  if (!view) { shadows(out,!reuse); if (window.FLORA && FLORA.U.shM) { FLORA.shade(K.sun); } } if (out && deep && window.WATER && WATER.reflect) { if (q.mirror) WATER.reflect({ ren, scene, cam, hide: [K.skyO, drift, fxO], W, H, k: q.mirror, sun: K.sun }); else WATER.un.mirOn.value = 0; } ren.setRenderTarget(main); // Cull whole character rigs before Three traverses their skinned meshes.
  // Leave participants in the sun's shadow volume alone on shadow updates.
  const hidden=M.hidden||(M.hidden=[]);
  if(out){
    const fr=M.visibleFrustum||(M.visibleFrustum=new T.Frustum());
    const sunFr=M.shadowFrustum||(M.shadowFrustum=new T.Frustum());
    const product=M.product||(M.product=new T.Matrix4());
    const ball=M.actorBall||(M.actorBall=new T.Sphere(new T.Vector3(),3.6));
    cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(product.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    if(!reuse)sunFr.setFromProjectionMatrix(product.multiplyMatrices(sh.camera.projectionMatrix,sh.camera.matrixWorldInverse));
    // Cull only during the draw. AI, network state and health bars retain
    // their normal visibility. Include weapons, animations and overhead tags.
    const cullRigs = (actors, radius) => {
      ball.radius=radius;
      for(const c of actors){
        if(!c.g.visible || c.stayIn || c.boss || c.hp<=0)continue;
        ball.center.copy(c.g.position);ball.center.y+=1.3;
        if(fr.intersectsSphere(ball)||(!reuse && sunFr.intersectsSphere(ball)))continue;
        c.g.visible=false;hidden.push(c.g);
      }
    };
    if(window.CITY && p.isle===0 && K.P.x*K.P.x+K.P.z*K.P.z<235*235)cullRigs(CITY.folk,3.6);
    cullRigs(K.mobs,5);
    cullRigs(K.hunters,3.6);
    if(window.WILDS && WILDS.root?.visible){
      // A shadow proxy never contributes colour. Skip material binding and
      // vertex submission altogether on frames that reuse the sun map.
      if(reuse)for(const batch of WILDS.crowds){
        if(!batch.sh)continue;
        for(const mesh of batch.sh)if(mesh.visible){
          mesh.visible=false;
          hidden.push(mesh);
        }
      }
      for(const t of WILDS.trials){
        const chest=t.c?.g;
        if(!chest?.visible)continue;
        ball.center.copy(chest.position); ball.radius=2.5;
        if((fr.intersectsSphere(ball) && ball.center.distanceToSquared(cam.position)<160*160) ||
           (!reuse && sunFr.intersectsSphere(ball)))continue;
        chest.visible=false;hidden.push(chest);
      }
    }
  }
  let batch;
  try {
    if(out && q===balanced)batch=K.batchDistant(cam.position,hidden);
    ren.render(scene, cam);
  } finally {
    if(batch)batch.visible=false;
    sh.autoUpdate=auto;
    for(const obj of hidden)obj.visible=true;
    hidden.length=0;
  } fog.near = f0; fog.far = f1; const info = Object.assign({}, ren.info.render); let a = air[2];
  if (deep) { half.uniforms.dp.value = main.depthTexture; half.uniforms.nf.value.set(cam.near, cam.far); draw(half, halfs[0]); M.iv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); }
  if (!view && deep) { const u = vol.uniforms, S = K.sun; u.open.value = out ? 1 : 0; u.iv.value.copy(M.iv); u.dp.value = main.depthTexture; shadeInto(u); u.eye.value.copy(cam.position); u.sd.value.copy(p.room ? M.s.copy(S.position).sub(S.target.position).normalize() : K.sunDir); u.sc.value.copy(S.color).multiplyScalar(S.intensity); u.amb.value.copy(K.hemi.color).multiplyScalar(K.hemi.intensity); u.fogc.value.copy(scene.fog.color); if (p.cave) { u.fogc.value.set(p.glow).multiplyScalar(.5); u.amb.value.multiplyScalar(.6); } u.w.value = w; u.mist.value = mood.mist; u.low.value = mood.low; u.base.value = K.P.y; u.shaft.value = mood.shaft * (p.cave ? 0 : lerp(3.6, 2.2, p.night)); u.far.value = p.room ? 14 : p.town > .2 ? 78 : 64; u.cover.value = mood.cover; u.out1.value = out ? 1 : 0; u.n.value = q.steps;
    const ls = K.lamps(LAMPS, cam.position), kl = p.room ? .012 : p.cave ? .022 : .045; for (let i = 0; i < LAMPS; i++) { const l = ls[i], q = u.lp.value[i]; if (l) { q.set(l.x, l.y, l.z, l.r); u.lc.value[i].copy(l.c).multiplyScalar(l.k * kl); } else q.set(0, 0, 0, 0); }
    draw(vol, air[0]); const b = blurV.uniforms; b.t.value = air[0].texture; b.zh.value = halfs[0].texture; b.px.value.set(1 / air[0].width, 1 / air[0].height); draw(blurV, air[1]); a = air[1];
    if (q.ao) { const o = aoP.uniforms, e = cam.projectionMatrix.elements; o.zh.value = halfs[0].texture; o.pj.value.set(1 / e[0], 1 / e[5]); o.sv.value.copy(u.sd.value).transformDirection(cam.matrixWorldInverse); o.slices.value = q.ao; o.rad.value = p.room ? .45 : .9; o.cw.value.copy(cam.matrixWorld); draw(aoP, halfs[1]); aoB.uniforms.t.value = halfs[1].texture; aoB.uniforms.px.value.set(1 / halfs[1].width, 1 / halfs[1].height); draw(aoB, halfs[2]); } }
  else if (!still) { ren.setRenderTarget(air[2]); const c = ren.getClearColor(new T.Color()).clone(), al = ren.getClearAlpha(); ren.setClearColor(0, 1); ren.clear(); ren.setClearColor(c, al); still = true; }
  if (out) { const e = eyeP.uniforms, c = cam.position, far = !M.e || M.e.distanceTo(c) > 9 || Math.abs(w - M.t) > 3; e.t.value = main.texture; e.was.value = tones[evN].texture; e.k.value = far ? 1 : 1 - Math.exp(-Math.min(.1, Math.max(0, w - M.t)) / .9); M.e = (M.e || new T.Vector3()).copy(c); M.t = w; e.top.value = lerp(1.4, 1, p.night); draw(eyeP, tones[1 - evN]); evN = 1 - evN; }
  first.uniforms.t.value = main.texture; first.uniforms.v.value = a.texture; first.uniforms.d.value.set(1 / W, 1 / H); first.uniforms.from.value = view ? 1.1 : mood.from; draw(first, mips[0]); for (let i = 1; i < 6; i++) { down.uniforms.t.value = mips[i - 1].texture; down.uniforms.d.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); draw(down, mips[i]); }
  const was = ren.autoClear; ren.autoClear = false; for (let i = 5; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.d.value.set(1 / mips[i].width, 1 / mips[i].height); up.uniforms.k.value = .82; draw(up, mips[i - 1]); } ren.autoClear = was;
  const f = final.uniforms, g = o.grade; f.t.value = main.texture; f.v.value = a.texture; f.dp.value = main.depthTexture; f.zh.value = halfs[0].texture; f.ao.value = halfs[2].texture; f.ev.value = tones[evN].texture; f.bm.value = mips[0].texture; f.vs.value.set(a.width, a.height); f.zs.value.set(halfs[0].width, halfs[0].height); f.one.value.set(1 / W, 1 / H); f.nf.value.set(cam.near, cam.far); f.iv.value.copy(M.iv); f.old.value = out ? 0 : 1; f.far0.value = out && deep ? 1 : 0; f.aoK.value = !view && deep && q.ao ? p.room ? .75 : p.cave ? .9 : 1 : 0; f.smoothEdges.value = 0; f.crisp.value = view ? 0 : q.many > .5 ? .064 : .04;
  if (out) { f.gr.value.set(look.exp, look.con, look.sat * (1 - .45 * o.haze)); f.wb.value.copy(look.wb); f.lo.value.copy(look.lo); f.hi.value.copy(look.hi); } else { f.lo.value.set(g[0]); f.hi.value.set(g[1]); }
  if (o.motion) {
    f.turnBlur.value.copy(o.motion.turn); f.swing.value.copy(o.motion.swing); f.bladeLine.value.copy(o.motion.line);
  } else { f.turnBlur.value.set(0,0,0); f.swing.value.set(0,0); }
  f.k.value.set(g[2] * (1 - .45 * o.haze), g[3] * (!view && p.cave ? .80 : 1), (out ? .34 : .5) + .45 * o.haze, 0); f.asp.value = W / H; f.foc.value = o.focus; f.hz.value = o.haze; f.ln.value.fromArray(o.lens); f.glow.value = (view ? .4 : mood.glow) * .36; if (on && AA.smooth) { f.lumaA.value = 1; draw(final, shown); edgeP.uniforms.one.value.set(1 / shown.width, 1 / shown.height); draw(edgeP, null); } else { f.lumaA.value = 0; draw(final, null); } return info;
};
let still = false;

// some graphics cards can't hand over the depth of a smoothed picture. Drawn small once, to know before it matters
const testDepth = () => { const sc = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial()), k = new T.PerspectiveCamera(60, 1, .1, 1500), o = rt(4, 4, { type: T.UnsignedByteType }), px = new Uint8Array(4), see = pass('varying vec2 u; uniform sampler2D t; void main(){ gl_FragColor = vec4(vec3(texture2D(t, u).r), 1.); }', { t: { value: null } }); m.position.z = -.2; sc.add(m); main.setSize(8, 8); while (ren.getContext().getError()); ren.setRenderTarget(main); ren.clear(); ren.render(sc, k); see.uniforms.t.value = main.depthTexture; draw(see, o); ren.readRenderTargetPixels(o, 1, 1, 1, 1, px); const e = ren.getContext().getError(); ren.setRenderTarget(null); m.geometry.dispose(); m.material.dispose(); see.dispose(); o.dispose(); return !e && px[0] > 110 && px[0] < 145; }; // the sheet stands at depth .5
const apply = () => { const was = on; tier = pick === 'auto' ? tier === 'classic' ? 'high' : tier : pick; on = ok && tier !== 'classic'; if (window.SURF) SURF.un.sfRich.value = tier === 'low' || tier === 'classic' ? 0 : 1; if (!ok) return; where = ''; C.fresh = true; F.fresh = true; if (!on && F.patched) { F.M.copy(F.off); F.ck.x = 0; airU.airK.value.w = 0; airU.farOn.value = 0; } if (skyM) { if (skyM.fragmentShader !== DOME) oldSky = skyM.fragmentShader; skyM.fragmentShader = on ? DOME : oldSky; skyM.needsUpdate = true; } drift.visible = fxO.visible = on; size(W || 8, H || 8); if (K.changed) K.changed(on, was); };
const init = k => { K = k; T = k.T; ren = k.ren; try { pick = localStorage.getItem(KEY) || 'auto'; } catch (e) {} if (!(pick in TIERS)) pick = 'auto'; tier = pick === 'auto' ? k.small ? 'low' : 'high' : pick; if (!ren.capabilities.isWebGL2 || !ren.extensions.get('EXT_color_buffer_float')) return false;
  try { quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs = new T.Scene(); qs.add(quad); qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); tc.v = new T.Color(); M.iv = new T.Matrix4(); M.s = new T.Vector3(); ['sc', 'amb', 'tint'].forEach(q => { CL[q].value = new T.Color(); }); ['s', 'eye'].forEach(q => { CL[q].value = new T.Vector3(); });
    shown = rt(4, 4, { type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); edgeP = pass(EDGES, { t: { value: shown.texture }, one: { value: new T.Vector2() }, sub: { value: .8 } });
    main = rt(4, 4, { depthBuffer: true, stencilBuffer: true, samples: 4, depthTexture: depthTex() }); deep = testDepth(); if (!deep) { main.dispose(); main.samples = 0; soft = 0; deep = testDepth(); if (!deep) { main.dispose(); main.samples = 4; soft = 1; } }
    halfs = [rt(4, 4, { type: T.FloatType, format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), rt(4, 4, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), rt(4, 4, { type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter })]; makeNoise(); CL.nz.value = noise.texture; makeSky(); makeFar(); makeAir(); air = [rt(), rt(), rt(2, 2)]; air[2].setSize = () => {}; C.t = [0, 1, 2].map(() => rt(TILES, TILES)); makeBloom(); makeFinal(); makeDrift(); makeFx(); ok = true; apply(); } catch (e) { console.warn('atmos', e); ok = on = false; if (skyM && oldSky) skyM.fragmentShader = oldSky; } return on; };
/* How finely the picture is drawn, as a multiple of the screen's own dots. Automatic uses every dot of a sharp screen and draws an ordinary one a quarter finer, then shrinks it, which is what makes edges look clean.
   RES.ratio(slow) is what three.js wants. game.js lowers it step by step on a computer that can't keep up, but only on Automatic. */
const RES = (() => { const K2 = 'skyloom-resolution', L = [['auto', 'Automatic'], ['1', 'Native'], ['1.25', 'HD+ (125%)'], ['1.5', 'Ultra HD (150%)'], ['2', 'Super HD (200%)'], ['.75', 'Fast (75%)']]; let p = 'auto'; try { p = localStorage.getItem(K2) || 'auto'; } catch (e) {} if (!L.some(q => q[0] === p)) p = 'auto';
  const ratio = small => { const d = devicePixelRatio || 1, px = innerWidth * innerHeight, most = Math.sqrt((p === 'auto' ? 8.3e6 : 1.9e7) / px); return p === 'auto' ? Math.max(1, Math.min(small ? Math.min(d, 1.75) : d < 1.25 ? 1.25 : Math.min(d, 2), most)) : Math.min(+p * d, most); };
  return { ratio, get auto() { return p === 'auto'; }, get label() { return L.find(q => q[0] === p)[1]; }, next: () => { p = L[(L.findIndex(q => q[0] === p) + 1) % L.length][0]; try { localStorage.setItem(K2, p); } catch (e) {} if (RES.changed) RES.changed(); } }; })();
/* Anti-aliasing. Two things work together: several samples for every dot (MSAA, also along the cut edges of leaves and grass), and a pass over the finished picture that finds
   the steps that are left, in leaves, reflections, glowing edges and thin lines, and smooths along them. Automatic takes as many samples as the graphics setting asks for. */
const AA = (() => { const K2 = 'skyloom-antialias', L = [['auto', 'Automatic'], ['max', 'Maximum (8×)'], ['high', 'High (4×)'], ['fast', 'Fast'], ['off', 'Off']]; let p = 'auto'; try { p = localStorage.getItem(K2) || 'auto'; } catch (e) {} if (!L.some(q => q[0] === p)) p = 'auto';
  return { samples: q => soft * (p === 'auto' ? q.msaa : p === 'max' ? Math.min(8, ren.capabilities.maxSamples || 4) : p === 'high' ? 4 : 0), get smooth() { return p !== 'off'; }, get mode() { return p; }, set mode(v) { if (L.some(q => q[0] === v)) { p = v; AA.keep(); } }, get label() { return L.find(q => q[0] === p)[1]; },
    keep: () => { try { localStorage.setItem(K2, p); } catch (e) {} if (RES.changed) RES.changed(); }, next: () => { AA.mode = L[(L.findIndex(q => q[0] === p) + 1) % L.length][0]; } }; })();
return { RES, AA, get samples() { return main ? main.samples : 0; }, get mirror() { const q = on && deep && quality(); return q && q.mirror || 0; }, // how large the picture in still water is, against the screen
 
  get shadowDue() { return quality()===balanced && performance.now()-M.shadowAt >= 39; },
  init, tick, render, size, burst, strike, shed, puff, ring, pillar, shards, rise, emit, apply,
  set: v => { pick = v in TIERS ? v : 'auto'; if (pick === 'auto') tier = 'high'; try { localStorage.setItem(KEY, pick); } catch (e) {} apply(); }, next: () => { const l = ['auto', 'ultra', 'high', 'medium', 'low', 'classic']; ATMOS.set(l[(l.indexOf(pick) + 1) % l.length]); },
  lower: () => { const i = ORDER.indexOf(tier); if (!on || pick !== 'auto' || i < 0 || i > ORDER.length - 2) return false; tier = ORDER[i + 1]; apply(); return true; }, // one step down when the game runs slowly
  peek: at => { if (!on) return; const c = mood.cover, t = mood.tint, p = peekV.p || (peekV.p = new T.Vector3()), q = peekV.t || (peekV.t = new T.Color(TOWN.tint)); mood.cover = TOWN.cover; mood.tint = q; p.copy(K.cam.position); K.cam.position.set(at.x, 1.6, at.z); clouds(); K.cam.position.copy(p); mood.cover = c; mood.tint = t; }, // the sky over town, for the windows of the stores
  hide: v => { if (ok) { drift.visible = !v && on; fxO.visible = !v && on; } }, dev: { TIERS, get dome() { return DOME; }, run: (t, k) => { T = t; K = k; noise = { texture: null }; tc.v = new T.Color(); patch(t); makeSky(); makeFar(); makeAir(); makeFinal(); return ATMOS.dev.all(); }, all: () => ({ march, sky: skyM, vol, aoP, aoB, final, eyeP, blurV, half, cl: F.cl }) }, TOWNL, fresh: () => { C.fresh = true; F.fresh = true; }, patch, LIGHT, GLSL_AIR, airU, F, get far() { return F.patched ? airU : null; }, get near() { return on && TIERS[tier] ? quality().near : 0; }, get on() { return on; }, get able() { return ok; }, get pick() { return pick; }, get tier() { return tier; }, get deep() { return deep; }, get label() { const l = pick === 'auto' ? 'automatic' : pick; return l[0].toUpperCase() + l.slice(1); }, mood, MOOD, TOWN, CAVE, ROOM, C, get dbg() { return { main, air, mips, vol, final, march, noise, CL, driftM, fxM }; } };
})();
