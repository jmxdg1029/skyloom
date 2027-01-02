'use strict';
/* How the forests look: grass blades, trees, leaves, ferns, vines and water, and the shaders that draw them.
   Everything here is lit per corner instead of per pixel, so that a whole forest stays cheap to draw.
   wilds.js decides where things stand; this file only knows how to make and draw them. */
window.FLORA = (() => {
let T, K; const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const seeded = s => { s = (Math.abs(Math.floor(s * 7919)) % 2147483645) + 1; return (a = 1, b = 0) => { s = s * 16807 % 2147483647; return b + s / 2147483647 * (a - b); }; };
const U = {}; // shared by every shader below, refreshed once per frame in light()

/* ---------- Shader parts ---------- */
const LIT = `uniform float w, shOn, fogN, fogF; uniform vec3 sunC, sunD, hemA, hemB, eye; uniform float gain; uniform sampler2D sh; uniform mat4 shM; uniform highp sampler2D farSh; uniform sampler2D cloudSh; uniform mat4 farW; uniform float farOn, deepSh;
// near shadows, further away the far ones, and over both the shadows of the clouds. See atmos.js
float lit(vec3 p){ float s = 1., k = 1., far = 1.; if (shOn > .5) { vec4 c = shM * vec4(p, 1.); vec3 q = c.xyz / c.w; float e = max(abs(q.x - .5), abs(q.y - .5)) * 2.; if (e < .97 && q.z < 1.) { k = smoothstep(.72, .97, e); s = step(q.z - .0022, dot(texture2D(sh, q.xy), vec4(1. / 16777216., 1. / 65536., 1. / 256., 1.) * .99609375)); } }
  if (farOn > .5) { vec3 q = (farW * vec4(p, 1.)).xyz; if (k > 0.) { float m = max(max(abs(q.x - .5), abs(q.y - .5)), abs(q.z - .5)); if (m < .495) far = mix(step(q.z - .0008, texture2D(farSh, q.xy).r), 1., smoothstep(.42, .49, m)); } s = mix(s, far, k) * texture2D(cloudSh, (q.xy - .5) * .16 + .5).r; } else s = mix(s, 1., k); return mix(deepSh, 1., s); }
vec3 glow(vec3 n, float s){ return sunC * smoothstep(-.35, .95, dot(n, sunD)) * s + mix(hemB, hemA, n.y * .5 + .5); }
vec3 through(vec3 p, float s){ return sunC * pow(max(dot(normalize(p - eye), sunD), 0.), 4.) * s; }
float haze(vec3 p){ return smoothstep(fogN, fogF, -(viewMatrix * vec4(p, 1.)).z); }
vec2 gust(vec2 p){ float a = sin(dot(p, vec2(.11, .07)) - w * 1.35) * .5 + sin(dot(p, vec2(.043, -.09)) - w * .8 + 2.) * .5; return vec2(a * .5 + .5, sin(dot(p, vec2(.9, 1.3)) - w * 3.1)); }
`;
// Nothing swaps or pops up while you walk. Two shapes of the same tree melt into each other (span: where it comes and goes), and small plants rise out of the ground one by one (reach: how far they stand).
// whole: 1 while the map's picture is taken, when everything stands. near: 1, or less on slow computers
const MELT = `uniform vec4 span; uniform float grow, near, whole; uniform vec3 eye; varying vec2 vMelt;
float melt(vec2 o){ float d = distance(o, eye.xz) / near; vMelt = whole > .5 ? vec2(1.) : vec2(span.y > 0. ? smoothstep(span.x, span.y, d) : 1., span.w > 0. ? 1. - smoothstep(span.z, span.w, d) : 1.); float r = fract(sin(dot(floor(o * 8.), vec2(12.9898, 78.233))) * 43758.5453), g = grow * mix(.72, .97, r); return whole > .5 || grow <= 0. ? 1. : 1. - smoothstep(g * .86, g, d); }
`, MELTED = `uniform vec3 fogC; varying vec2 vMelt; void meltAway(){ if (vMelt.x > .999 && vMelt.y > .999) return; float h = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))); if (h >= vMelt.y || h < 1. - vMelt.x) discard; }
`;
const spanOf = (o = {}) => ({ span: { value: new T.Vector4(...(o.span || [0, 0, 0, 0])) }, grow: { value: o.grow || 0 } }), idOf = o => (o.span ? '~' + o.span.join() : '') + (o.grow ? '^' + o.grow : '');
// the same for stone and bark, which use the game's own materials
const melting = (m, o) => { const was = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), un = spanOf(o), k0 = key(); m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); Object.assign(sh.uniforms, un, { near: U.near, whole: U.whole, eye: U.eye }); sh.vertexShader = MELT + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= melt((modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xz);'); sh.fragmentShader = MELTED.replace('uniform vec3 fogC; ', '') + sh.fragmentShader.replace('void main() {', 'void main() {\nmeltAway();'); }; m.customProgramCacheKey = () => 'melt|' + k0; return m; };
const END = 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, vF);\n#include <encodings_fragment>\n';
const shader = (vs, fs, o = {}, un = {}) => new T.ShaderMaterial(Object.assign({ vertexShader: LIT + vs, fragmentShader: 'uniform vec3 fogC;\n' + fs, uniforms: Object.assign({}, U, un) }, o));

const mats = {}, G = window.GREENERY ? window.GREENERY({ U, LIT, MELT, MELTED, END, spanOf, idOf, seeded, mats }) : null; // trees and undergrowth from plants.js

/* ---------- Paintings: leaves and other cut-outs, in greys that take the plant's own colour ---------- */
const texes = {}, tex = (k, f, N = 256) => texes[k] || (texes[k] = (() => {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }), r = seeded(k.length * 13 + 5); f(x, N, r); const px = x.getImageData(0, 0, N, N).data; let m = [0, 0, 0], n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { for (let q = 0; q < 3; q++) m[q] += px[i + q]; n++; } for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 8) for (let q = 0; q < 3; q++) px[i + q] = m[q] / (n || 1);
  const t = new T.DataTexture(new Uint8Array(px), N, N, T.RGBAFormat); t.encoding = T.sRGBEncoding; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; })());
const grey = (l, b = 0) => `rgb(${clamp(l * 255 + b, 0, 255) | 0},${clamp(l * 255, 0, 255) | 0},${clamp(l * 232 - b, 0, 255) | 0})`;
const PAINT = {
  leaf: (x, N, r) => { for (let i = 0; i < 190; i++) { const a = r(TAU), d = 106 * Math.sqrt(r()), s = r(19, 11), l = .46 + .54 * i / 190 * r(1.05, .8); x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(a + 1.57 + r(.9, -.9)); x.fillStyle = grey(l, r(12, -8)); x.beginPath(); x.moveTo(0, -s); x.quadraticCurveTo(s * .78, -s * .1, 0, s); x.quadraticCurveTo(-s * .78, -s * .1, 0, -s); x.fill(); x.strokeStyle = grey(Math.min(1, l * 1.2)); x.lineWidth = 1; x.beginPath(); x.moveTo(0, -s * .8); x.lineTo(0, s * .8); x.stroke(); x.restore(); } },
  spruce: (x, N, r) => { x.save(); x.scale(N / 256, N / 256); x.lineCap = 'round'; const twig = (ax, ay, a, len, w) => { const bend = r(.35, -.35); let px = ax, py = ay, b = a; const n = Math.round(len / 1.5), P = []; for (let i = 0; i < n; i++) { b = a + bend * i / n; px += Math.sin(b) * 1.5; py += Math.cos(b) * 1.5; P.push([px, py, b, i / n]); }
      const l0 = r(.86, .5); P.forEach(([X, Y, c, t]) => { for (const q of [-1, 1]) { const l = r(15, 8) * (1 - t * .5), e = c + q * r(1.15, .35); x.strokeStyle = grey(l0 * r(1.18, .72) + t * .14, -14); x.lineWidth = r(1.9, 1); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.sin(e) * l, Y + Math.cos(e) * l); x.stroke(); } }); x.strokeStyle = '#6b5a48'; x.lineWidth = w; x.beginPath(); x.moveTo(ax, ay); P.forEach(q => x.lineTo(q[0], q[1])); x.stroke(); };
    for (let i = 0; i < 13; i++) for (const q of [-1, 1]) twig(128, 10 + i * 16 + r(5, -5), q * (r(1.25, .85) - i * .035), 100 * (1 - i / 15) * r(1.1, .75), 1.6); twig(128, 4, 0, 232, 3); x.restore(); },
  frost: (x, N, r) => { PAINT.spruce(x, N, r); x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 420; i++) { x.globalAlpha = r(.5, .15); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(r(N), r(N), r(17, 5), r(8, 2), r(3), 0, 7); x.fill(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; },
  fern: (x, N, r) => { for (let i = 0; i < 30; i++) { const t = i / 30, y = 6 + t * 240, l = 96 * Math.pow(Math.sin(Math.PI * (.12 + t * .86)), .8) * (1 - t * .35); for (const q of [-1, 1]) { x.fillStyle = grey(r(1, .62)); x.beginPath(); x.moveTo(128, y - 3); x.quadraticCurveTo(128 + q * l * .5, y - 5, 128 + q * l, y + 15); x.quadraticCurveTo(128 + q * l * .5, y + 11, 128, y + 6); x.fill(); } } x.strokeStyle = grey(.5); x.lineWidth = 4; x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 250); x.stroke(); },
  vine: (x, N, r) => { for (let k = 0; k < 9; k++) { const bx = 14 + k * 28 + r(9, -9), L = N * r(1, .72); let px = bx; x.lineWidth = 3; for (let y = N * r(.16); y < L; y += 7) { const nx = bx + Math.sin(y * .03 + k) * 9; x.strokeStyle = grey(.42, 8); x.beginPath(); x.moveTo(px, N - y); x.lineTo(nx, N - y - 7); x.stroke(); px = nx; for (const q of [-1, 1]) { if (r() < .2) continue; const s = r(15, 9) * (1 - y / L * .35), l = r(1, .5); x.save(); x.translate(nx, N - y); x.rotate(q * r(2.4, 1.2)); x.fillStyle = grey(l, r(10, -8)); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * .8, -s * .6, 0, -s * 1.7); x.quadraticCurveTo(-s * .8, -s * .6, 0, 0); x.fill(); x.restore(); } } } },
  bloom: (x, N, r) => { for (let i = 0; i < 15; i++) { const px = r(230, 26), py = r(236, 110), b = 128 + (px - 128) * .35; x.strokeStyle = '#6f9a55'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(b, 0); x.quadraticCurveTo(b, py * .6, px, py); x.stroke(); const s = r(22, 13); for (let k = 0; k < 5; k++) { const a = k * 1.257 + i; x.fillStyle = grey(r(1, .86)); x.beginPath(); x.ellipse(px + Math.cos(a) * s * .5, py + Math.sin(a) * s * .5, s * .48, s * .32, a, 0, 7); x.fill(); } x.fillStyle = '#f0c64e'; x.beginPath(); x.arc(px, py, s * .2, 0, 7); x.fill(); } },
  soft: (x, N) => { const g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); [[0, 1], [.3, .55], [.65, .14], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, N, N); },
};
const paint = k => tex(k, PAINT[k], k === 'spruce' || k === 'frost' ? 512 : 256);

/* ---------- Building shapes ---------- */
const maker = () => {
  const p = [], n = [], u = [], c = [], ix = [], X = new T.Vector3(), Y = new T.Vector3(), t = new T.Vector3();
  const M = {
    quad: (o, a, b, m, s0, s1 = s0) => { const k = p.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => { p.push(o.x + a.x * i + b.x * j, o.y + a.y * i + b.y * j, o.z + a.z * i + b.z * j); n.push(m.x, m.y, m.z); u.push(i * .5 + .5, j * .5 + .5); const s = j < 0 ? s0 : s1; c.push(s, s, s); }); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); },
    // a round, tapering tube through [x, y, z, radius]. knob(angle, t) bends its outline, tint(t) colours it
    tube: (l, sides, tint = () => [1, 1, 1], knob = () => 1) => { const base = p.length / 3; let fx = new T.Vector3(1, 0, 0); l.forEach((q, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); X.copy(fx).addScaledVector(t, -fx.dot(t)).normalize(); fx = X.clone(); Y.crossVectors(t, X); const f = i / (l.length - 1); for (let k = 0; k <= sides; k++) { const an = k / sides * TAU, r = q[3] * knob(an, f, q), dx = Math.cos(an), dy = Math.sin(an); p.push(q[0] + (X.x * dx + Y.x * dy) * r, q[1] + (X.y * dx + Y.y * dy) * r, q[2] + (X.z * dx + Y.z * dy) * r); n.push(X.x * dx + Y.x * dy, X.y * dx + Y.y * dy, X.z * dx + Y.z * dy); u.push(k / sides, f); c.push(...tint(f, q, an)); if (i && k < sides) { const e = base + (i - 1) * (sides + 1) + k; ix.push(e, e + 1, e + sides + 1, e + 1, e + sides + 2, e + sides + 1); } } }); },
    ball: (x, y, z, rx, ry, rz, tint, a = 8, b = 6) => { const base = p.length / 3; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const v = j / b * Math.PI, h = i / a * TAU, dx = Math.sin(v) * Math.cos(h), dy = Math.cos(v), dz = Math.sin(v) * Math.sin(h); p.push(x + dx * rx, y + dy * ry, z + dz * rz); const m = Math.hypot(dx / rx, dy / ry, dz / rz); n.push(dx / rx / m, dy / ry / m, dz / rz / m); u.push(i / a, j / b); c.push(...(typeof tint === 'function' ? tint(dx, dy, dz) : tint)); if (j < b && i < a) { const e = base + j * (a + 1) + i; ix.push(e, e + 1, e + a + 1, e + 1, e + a + 2, e + a + 1); } } },
    strip: (rows, s = 1) => { const base = p.length / 3; rows.forEach(([l, r, m, v, k], i) => { [l, r].forEach((q, j) => { p.push(q.x, q.y, q.z); n.push(m.x, m.y, m.z); u.push(j, v); c.push(k * s, k * s, k * s); }); if (i) { const e = base + i * 2 - 2; ix.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } }); },
    done: () => { const g = new T.BufferGeometry(); [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]].forEach(([k, a, s]) => g.setAttribute(k, new T.Float32BufferAttribute(a, s))); g.setIndex(ix); g.computeBoundingSphere(); g.userData.keep = true; return g; },
  }; return M;
};
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rgb = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };

/* ---------- Trees. Each kind comes as [near, middle, far], each { bark, leaf } ---------- */
const crown = (blobs, mid, per, size, r, lift = .35) => { const m = maker(), up = v3(0, 1, 0); blobs.forEach(q => { const n = Math.max(2, Math.round(per * (q[3] / 1.6) ** 1.4)); for (let i = 0; i < n; i++) {
  const y = 1 - 1.65 * (i + .5) / n, a = i * 2.4 + q[0] * 3, d = v3(Math.cos(a) * Math.sqrt(1 - Math.min(1, y * y)), y, Math.sin(a) * Math.sqrt(1 - Math.min(1, y * y))).normalize(), c = v3(q[0], q[1], q[2]).add(v3(d.x * q[3], d.y * q[3] * .78, d.z * q[3]).multiplyScalar(r(1.04, .7))), t = d.clone().add(v3(r(1, -1), r(1, -1), r(1, -1)).multiplyScalar(.5)).normalize();
  const X = v3(r(1, -1), r(1, -1), r(1, -1)).cross(t).normalize(), Y = t.clone().cross(X), s = size * r(1.15, .82), nn = d.clone().multiplyScalar(.85).addScaledVector(c.clone().sub(mid).normalize(), .5).addScaledVector(up, lift).normalize(), sh = clamp(.62 + d.y * .26 + (c.y - mid.y) * .035, .34, 1.08) * r(1.07, .9);
  m.quad(c, X.multiplyScalar(s), Y.multiplyScalar(s), nn, sh); } }); return m.done(); };
const MOSS = [.55, .85, .35], bark = (f, y) => { const g = clamp(1 - y / 1.7) * .75, d = lerp(.62, 1, clamp(y / 1.2)); return [lerp(1, MOSS[0], g) * d, lerp(1, MOSS[1], g) * d, lerp(1, MOSS[2], g) * d]; };
const limbs = (o, r) => { // the skeleton: trunk and boughs as point lists, and where the leaves gather
  const H = o.h, B = [], L = [], a0 = r(TAU), bend = o.bend, trunk = []; for (let i = 0; i <= 9; i++) { const t = i / 9, y = t * H * o.stem; trunk.push([Math.sin(t * 2.6 + a0) * bend * t, y - (i ? 0 : .5), Math.cos(t * 2.1 + a0 * 2) * bend * t - (i ? 0 : 0), o.r * (i === 0 ? 1.25 : lerp(1, .34, Math.pow(t, .8)))]); } B.push(trunk);
  const at = t => { const k = clamp(t) * 9, i = Math.min(8, Math.floor(k)), f = k - i; return trunk[i].map((v, q) => lerp(v, trunk[i + 1][q], f)); };
  for (let i = 0; i < o.n; i++) { const t = lerp(o.low, .98, i / (o.n - 1 || 1)), s = at(t), a = a0 + i * 2.4 + r(.4, -.4), len = o.spread * lerp(1, .55, i / o.n) * r(1.12, .85), rise = lerp(o.rise, 1.3, i / o.n), pts = []; for (let k = 0; k <= 5; k++) { const f = k / 5, d = len * f; pts.push([s[0] + Math.cos(a + Math.sin(f * 3 + i) * .22) * d, s[1] + rise * len * .5 * (f * f * .6 + f * .4), s[2] + Math.sin(a + Math.sin(f * 3 + i) * .22) * d, Math.max(.035, s[3] * .62 * Math.pow(1 - f, .75) + .03)]); } B.push(pts);
    const e = pts[5], R = o.puff * r(1.12, .85); L.push([e[0], e[1] + R * .25, e[2], R]); const m = pts[3], b = a + (i % 2 ? .8 : -.8), l2 = len * .45, q = [m[0] + Math.cos(b) * l2, m[1] + l2 * .5, m[2] + Math.sin(b) * l2]; B.push([[m[0], m[1], m[2], m[3] * .8], [lerp(m[0], q[0], .5), lerp(m[1], q[1], .4), lerp(m[2], q[2], .5), m[3] * .5], [...q, .03]]); L.push([q[0], q[1] + R * .2, q[2], R * .78]); }
  const top = at(1); L.push([top[0], top[1] + o.puff * .7, top[2], o.puff * 1.15]); return { B, L, H };
};
const wood = (B, sides, o, lod) => { const m = maker(); B.forEach((l, i) => { if (lod === 2 && i) return; if (lod && l.length < 4) return; const n = i ? Math.max(3, sides - 4) : sides, q = lod === 2 ? [l[0], l[1], l[5], l[9]] : lod ? l.filter((_, k) => k % 2 === 0 || k === l.length - 1 || k === 1) : l;
    m.tube(q, n, (f, p) => bark(f, p[1]), i ? undefined : (a, f, p) => { const g = Math.max(0, 1 - Math.max(0, p[1] + .1) / (o.r * 2.4)); return 1 + g * g * (.55 + .75 * Math.max(0, Math.sin(a * 5 + 1)) ** 2) + (lod ? 0 : .06 * Math.sin(a * 7 + p[1])); }); });
  if (!lod && o.roots) for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3, R = o.r; m.tube([[Math.cos(a) * R * .7, R * 1.1, Math.sin(a) * R * .7, R * .38], [Math.cos(a) * R * 1.5, R * .45, Math.sin(a) * R * 1.5, R * .32], [Math.cos(a + .2) * R * 2.4, R * .1, Math.sin(a + .2) * R * 2.4, R * .2], [Math.cos(a + .3) * R * 3.4, -R * .3, Math.sin(a + .3) * R * 3.4, R * .08]], 6, (f, p) => bark(f, p[1])); }
  return m.done(); };
const broad = (o, seed) => { const r = seeded(seed), s = limbs(o, r), mid = v3(), out = l => { l.trunk = s.B[0]; return l; }; s.L.forEach(q => mid.add(v3(q[0], q[1], q[2]))); mid.multiplyScalar(1 / s.L.length); mid.y -= o.puff * .5;
  return out([[o.per, o.card, 11], [o.per * .36, o.card * 1.62, 7], [o.per * .13, o.card * 2.5, 4]].map(([per, size, sides], lod) => ({ bark: wood(s.B, sides, o, lod), leaf: crown(s.L, mid, per, size, seeded(seed + 1)) }))); };
const spruce = (h, seed) => [[17, 9, 2, 1], [11, 7, 1, 1.35], [6, 5, 1, 2.1]].map(([tiers, per, twice, fat], lod) => { const r = seeded(seed), m = maker(), b = maker(); for (let t = 0; t < tiers; t++) { const f = t / tiers, y = h * (.2 + f * .75), R = h * .235 * Math.pow(1 - f, .8) + .22; for (let k = 0; k < per; k++) for (let z = 0; z < twice; z++) {
    const a = (k + (t % 2) * .5) / per * TAU + r(.22, -.22) + z * .35, o = v3(Math.cos(a), -.42 - z * .2 - r(.14), Math.sin(a)).normalize(), l = R * r(1.1, .86) * .5, tw = z ? r(.9, -.9) : r(.25, -.25), side = v3(-Math.sin(a), tw, Math.cos(a)).normalize(); m.quad(o.clone().multiplyScalar(l).add(v3(0, y, 0)), side.multiplyScalar(l * .62 * fat), o.clone().multiplyScalar(l), v3(Math.cos(a) * .75, .62, Math.sin(a) * .75).normalize(), .4 + f * .2, .92 + f * .16); } }
  b.tube([[0, -.5, 0, h * .034], [0, .5, 0, h * .024], [0, h * .5, 0, h * .014], [0, h * .97, 0, .03]], [9, 6, 4][lod], (f, p) => bark(f, p[1])); return { bark: b.done(), leaf: m.done() }; });
const poplar = (h, seed) => [[1, 20, .5], [1, 8, .82], [1, 4, 1.15]].map(([, per, size], lod) => { const r = seeded(seed), l = []; for (let i = 0; i < 6; i++) { const f = i / 5; l.push([r(.16, -.16), h * (.24 + f * .64), r(.16, -.16), h * .135 * Math.sin(Math.PI * (.24 + f * .62)) + .1]); } const b = maker(); b.tube([[0, -.4, 0, .16], [0, h * .3, 0, .1], [0, h * .85, 0, .03]], [7, 5, 3][lod], (f, p) => bark(f, p[1])); return { bark: b.done(), leaf: crown(l, v3(0, h * .45, 0), per * 1.9, size, r) }; });
const TREES = {
  oak0: () => broad({ h: 10.5, stem: .62, r: .46, bend: .8, n: 6, low: .42, spread: 3.7, rise: .55, puff: 1.95, per: 30, card: .78, roots: 1 }, 3), oak1: () => broad({ h: 9, stem: .6, r: .4, bend: 1.2, n: 5, low: .4, spread: 3.9, rise: .4, puff: 1.9, per: 30, card: .78, roots: 1 }, 11), oak2: () => broad({ h: 12, stem: .66, r: .54, bend: .9, n: 7, low: .44, spread: 3.8, rise: .7, puff: 1.95, per: 28, card: .8, roots: 1 }, 23),
  tall0: () => broad({ h: 17, stem: .82, r: .5, bend: 1.5, n: 6, low: .56, spread: 3.5, rise: .5, puff: 1.75, per: 27, card: .8, roots: 1 }, 31), tall1: () => broad({ h: 20, stem: .84, r: .62, bend: 2, n: 7, low: .52, spread: 4, rise: .4, puff: 1.85, per: 26, card: .84, roots: 1 }, 47),
  giant: () => broad({ h: 25, stem: .7, r: 1.35, bend: 1.2, n: 9, low: .48, spread: 8.6, rise: .5, puff: 3.4, per: 34, card: 1.3, roots: 1 }, 59), spruce0: () => spruce(13, 5), spruce1: () => spruce(17, 9), poplar: () => poplar(7, 7),
};
/* small plants */
const SMALL = {
  fern: () => { const m = maker(), r = seeded(3); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r(.3), l = r(1.05, .75), h = r(.62, .42), rows = []; for (let k = 0; k <= 3; k++) { const f = k / 3, d = l * f, y = h * Math.sin(f * 2.35) * 1.05, s = v3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.23), o = v3(Math.cos(a) * d, y, Math.sin(a) * d); rows.push([o.clone().sub(s), o.clone().add(s), v3(Math.cos(a) * .35, .9, Math.sin(a) * .35).normalize(), f, lerp(.5, 1.05, f)]); } m.strip(rows); } return m.done(); },
  shrub: () => crown([[0, .7, 0, .82], [.7, .5, .3, .62], [-.6, .48, -.4, .66], [.1, .45, -.7, .55]], v3(0, .3, 0), 34, .36, seeded(5)),
  bloom: () => { const m = maker(); for (let k = 0; k < 3; k++) { const a = k * 1.047; m.quad(v3(0, .95, 0), v3(Math.cos(a), 0, Math.sin(a)), v3(0, 1, 0), v3(0, 1, 0), .7, 1.1); } return m.done(); },
  reed: () => { const m = maker(), r = seeded(8); for (let i = 0; i < 11; i++) { const a = r(TAU), d = r(.35), h = r(1.7, .9), b = r(.35, .05), x = Math.cos(a) * d, z = Math.sin(a) * d, rows = []; for (let k = 0; k <= 3; k++) { const f = k / 3, w = .035 * (1 - f * .85), q = v3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(w), o = v3(x + Math.cos(a) * b * f * f, h * f, z + Math.sin(a) * b * f * f); rows.push([o.clone().sub(q), o.clone().add(q), v3(0, 1, 0), .5, lerp(.45, 1.1, f)]); } m.strip(rows); } return m.done(); },
  cap: () => { const m = maker(), red = (x, y) => y > 0 ? [.9, .9, .9] : [1.3, 1.25, 1.1]; [[0, 0, 1], [.32, .18, .62], [-.22, .28, .48]].forEach(([x, z, s]) => { m.tube([[x, -.05, z, .07 * s], [x, .28 * s, z, .05 * s]], 7, () => [1.5, 1.45, 1.25]); m.ball(x, .28 * s, z, .2 * s, .13 * s, .2 * s, (a, y) => red(a, y + .2), 10, 6); }); return m.done(); },
  lily: () => { const m = maker(), n = v3(0, 1, 0); for (let i = 0; i < 9; i++) { const a = .3 + i / 9 * 5.7, b = .3 + (i + 1) / 9 * 5.7, o = v3(0, .02, 0), p = v3(Math.cos(a), .03, Math.sin(a)), q = v3(Math.cos(b), .03, Math.sin(b)); m.strip([[o, o, n, .5, .75], [q, p, n, .5, 1.1]]); } return m.done(); },
};
/* Rocks: a ball cut flat by random planes. top cuts it level, so that you can stand on it */
const rock = (seed, o = {}) => { const g = new T.IcosahedronGeometry(1, o.fine || 4), p = g.attributes.position, r = seeded(seed), pl = [], v = v3(); for (let i = 0; i < (o.cuts || 15); i++) { const y = 1 - 2 * (i + .5) / 15, a = i * 2.4 + seed; pl.push([Math.cos(a) * Math.sqrt(1 - y * y), y * .85, Math.sin(a) * Math.sqrt(1 - y * y), o.crisp ? r(.92, .5) : r(.95, .66)]); } if (o.top) pl.push([0, 1, 0, o.top]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let R = 1.02; pl.forEach(q => { const d = v.x * q[0] + v.y * q[1] + v.z * q[2]; if (d > .05) R = Math.min(R, q[3] / d); }); R += (o.crisp ? .006 : .02) * Math.sin(v.x * 9 + v.y * 5 + seed) * Math.sin(v.z * 8); p.setXYZ(i, v.x * R, v.y * R * (o.tall || 1), v.z * R); }
  g.computeVertexNormals(); if (o.crisp) { g.userData.keep = true; return g; } const n = g.attributes.normal, m = {}, key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 1e3)).join(); for (let i = 0; i < p.count; i++) { const k = key(i), q = m[k] || (m[k] = v3()); q.x += n.getX(i); q.y += n.getY(i); q.z += n.getZ(i); } const f = i => { const q = m[key(i)], l = q.length() || 1; return [q.x / l, q.y / l, q.z / l]; }; const nn = []; for (let i = 0; i < p.count; i++) nn.push(...f(i)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
  const at = {}, P = [], N = [], I = []; for (let i = 0; i < p.count; i++) { const k = key(i); if (at[k] === undefined) { at[k] = P.length / 3; P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2]); } I.push(at[k]); } // corners that meet are stored once: a sixth of the work
  const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); q.setIndex(I); q.userData.keep = true; return q; };
const islet = () => { // a piece of land in the air: level grass on top, ragged rock below. Its top is at 0, its edge at 1
  const g = new T.CylinderGeometry(1, .06, 1.25, 22, 7), p = g.attributes.position; g.translate(0, -.625, 0); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), e = Math.hypot(x, z), k = y > -.02 ? 1 : 1 + .24 * Math.sin(a * 5 + y * 9) + .16 * Math.sin(a * 11 - y * 14), f = y > -.02 ? 1 : Math.pow(clamp(1 + y / 1.3), .55) / Math.max(.06, 1 + y * .752); if (e > .01) { p.setX(i, x * k * f); p.setZ(i, z * k * f); } } g.computeVertexNormals(); g.userData.keep = true; return g; };

/* ---------- Materials ---------- */
// twigs from the plant pictures, for everything that used to be painted here
const REAL = { fern: { near: 1, soft: .9, push: 1, bare: .5, thin: .8 }, shrubL: { near: 1, soft: .45, push: 1, bare: .7 }, bloomL: { near: 1, soft: 1, push: 1, bare: .4 }, reedL: { near: 1, soft: .8, push: 1, bare: .4 }, vineL: { near: 1, soft: .12, rect: 'ivy', bare: .3 } };
const leafy = (k0, o = {}) => { if (G && G.ready && REAL[k0]) return G.leaf(Object.assign({}, REAL[k0], o.grow ? { grow: o.grow } : {})); const k = k0 + idOf(o); return mats[k] || (mats[k] = shader(MELT.replace('uniform vec3 eye; ', '') + `varying vec2 vU; varying vec3 vC; varying float vF, vN; uniform float sway;
  void main(){ vU = uv; mat4 m = modelMatrix * instanceMatrix; vec4 o = m[3]; vec3 q = position * melt(o.xz); float s = length(m[1].xyz); vec3 p = (m * vec4(q, 1.)).xyz; vec2 g = gust(o.xz); float hi = max(q.y * s - .3, 0.);
    p.xz += (vec2(.8, .55) * (g.x * .035 + .012) * hi * ${o.stiff ? '.25' : '1.'} + vec2(sin(w * 2.7 + p.x * 3. + p.y * 2.), cos(w * 2.3 + p.z * 3.)) * .022 * min(hi, 1.6)) * sway; p.y += sin(w * 2.1 + p.x * 2.3 + p.z) * .012 * sway * min(hi, 1.);
    vec3 n = normalize(mat3(m) * normal); float l = lit(p + n * .35); l = mix(l, 1., ${o.airy || '.12'}); vC = color * gain * ${o.plain ? 'vec3(1.)' : 'instanceColor'} * (glow(n, l) + through(p, l) * ${o.thru || '.55'}); vF = haze(p); vN = distance(p, eye); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  o.solid ? MELTED.replace('uniform vec3 fogC; ', '') + `varying vec2 vU; varying vec3 vC; varying float vF; void main(){ meltAway(); gl_FragColor = vec4(vC, 1.); ${END} }`
    : MELTED.replace('uniform vec3 fogC; ', '') + `varying vec2 vU; varying vec3 vC; varying float vF, vN; uniform sampler2D map; void main(){ meltAway(); if (vN < 3.4 && ${o.near || 'smoothstep(1.1, 3.4, vN)'} < fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584))))) discard; vec4 t = texture2D(map, vU); vec2 d = fwidth(vU) * 256.; if (t.a * (1. + clamp(log2(max(d.x, d.y)), 0., 4.) * .28) < .45) discard; gl_FragColor = vec4(t.rgb * vC, 1.); ${END} }`,
  { side: T.DoubleSide, vertexColors: true, extensions: { derivatives: true } }, Object.assign({ sway: { value: 1 } }, spanOf(o), o.solid ? {} : { map: { value: o.map || paint(o.tex) } }))); }; // vertexColors gives the shader its color attribute
const cutout = map => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: .42 });
// stone with moss on whatever faces up
let mossy = (color, sc, moss) => { const m = K.W_M(color, 'rock', sc), was = m.onBeforeCompile, un = { mossC: { value: new T.Color(moss) } }; m.userData.moss = un.mossC; m.onBeforeCompile = sh => { was(sh); sh.uniforms.mossC = un.mossC; sh.vertexShader = 'varying vec3 vUp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vUp = mat3(modelMatrix) * mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
    #else
      vUp = mat3(modelMatrix) * normal;
    #endif`); sh.fragmentShader = 'uniform vec3 mossC; varying vec3 vUp;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float ms = smoothstep(.42, .72, normalize(vUp).y + (dv - .5) * .7); diffuseColor.rgb = mix(diffuseColor.rgb, mossC * (.55 + dv * .9), ms);\n#include <normal_fragment_begin>'); }; m.customProgramCacheKey = () => 'mossy'; return m; };
{ const was = mossy; mossy = (c, size, moss) => window.ROCKS && ROCKS.ok ? ROCKS.mossy(c, size, moss) : was(c, size, moss); }

/* ---------- Grass: one patch of blades, drawn again and again around you ---------- */
let blades = [];
// Layers that lie over each other. A blade never makes way for another one: each stands in its own place, and walking only adds finer ones between them, one by one
// Blender ribbon profiles, from Meadow and Lantern.blend. X spans the blade, Y is height, Z is natural curl.
const meadowProfiles = [{"v":[[-1.0,0.0,0.0],[1.0,0.0,0.0],[0.0,1.0,0.09]],"i":[0,1,2]},{"v":[[-1.0,0.0,0.0],[1.0,0.0,0.0],[-0.83,0.56,0.02],[0.83,0.56,0.02],[0.0,1.0,0.15]],"i":[0,1,2,1,3,2,2,3,4]},{"v":[[-1.0,0.0,0.0],[1.0,0.0,0.0],[-0.94,0.39,0.026],[0.94,0.39,0.026],[-0.63,0.76,0.1],[0.63,0.76,0.1],[0.0,1.0,0.23]],"i":[0,1,2,1,3,2,2,3,4,3,5,4,4,5,6]}];
// Silvergrass. The same three Blender profiles cover close stems, middle
// sprays and distant seed heads. Root positions are stable in world space.
const silk = R => shader(`
 attribute vec4 blade, tuft;
 attribute vec2 off;
 uniform sampler2D hm, cm;
 uniform vec4 field;
 uniform vec3 foe;
 uniform float thick, near;
 varying float vF;
 varying vec3 vC, vSilk;
 void main(){
   vec2 g=off+blade.xy;
   vec2 uv0=(g-field.xy)*field.z;
   float d=distance(g,eye.xz), rn=blade.w, t=position.y;
   float reach=${R.b.toFixed(1)}*(.5+.5*near);
   float fade=(1.-smoothstep(.64*reach,reach,d))*${R.k===5?'smoothstep(16.,39.,d)':'1.'};
   float belt=sin(g.x*.055+sin(g.y*.12)*.86+g.y*.074)+.57*sin(g.x*.18-g.y*.112)+.21*sin(g.y*.57+g.x*.31);
   float patchiness=smoothstep(-.48,.69,belt);
   vec4 soil=texture2D(cm,uv0);
   float density=smoothstep(.57,.96,soil.a)*patchiness*patchiness*smoothstep(.05,.62,patchiness)*.86;
   if(rn>density*thick || fade<.001 || min(uv0.x,uv0.y)<0. || max(uv0.x,uv0.y)>1.){
     gl_Position=vec4(0.,0.,2.,1.); vSilk=vC=vec3(0.); vF=0.; return;
   }
   float gy=texture2D(hm,uv0).r;
   vec2 wind=gust(g), to=g-foe.xy;
   float r=fract(rn*81.134), seed=fract(tuft.x+sin(dot(off,vec2(.3,.82)))*8.), push=(1.-smoothstep(.1,1.,length(to)))*foe.z;
   vec2 bend=vec2(.8,.55)*(.04+(.54+.38*r)*wind.x+.08*wind.y)+tuft.zw*.24+push*to/max(.07,length(to));
   float h=(.67+.31*r+.29*seed)*(.69+.31*patchiness)*(1.-push*.48);
   vec2 right=normalize(vec2(eye.z-g.y,g.x-eye.x)+.0001);
   vec2 axis=g+bend*h*t*t+vec2(.8,.55)*position.z;
   axis+=right*(r-.5)*.34*smoothstep(.59,1.,t)*t;
   float scale=fade*smoothstep(0.,.14,density-rn+.055);
   float width=position.x*h*(.55+.33*seed+.012*d)*scale*mix(1.,mix(.46,.72,smoothstep(8.,40.,d)),smoothstep(.55,.66,t));
   vec3 p=vec3(axis.x,gy-.035+h*t*inversesqrt(1.+.62*dot(bend,bend)*t*t),axis.y);
   p.xz+=right*width;
   float light=lit(p+vec3(0.,.07,0.));
   float translucency=pow(max(0.,dot(normalize(p-eye),sunD)),3.);
   vec3 key=sunC*light*(.56+.28*sunD.y+.43*translucency+.12*wind.x);
   // warm silk: rose at the foot of the plume, cream and gold where the sun shines through the tip
   vec3 down=mix(mix(vec3(.56,.40,.36),vec3(.62,.50,.28),seed),mix(vec3(.78,.69,.53),vec3(.88,.70,.40),seed),smoothstep(.64,.9,t));
   vec3 hue=mix(soil.rgb*soil.rgb*.76,down,smoothstep(.61,.73,t));
   vC=hue*(key*.80+hemA*.60)*(.45+.55*t)*(.80+.22*r)+hue*vec3(1.35,.98,.55)*sunC*light*translucency*.55*smoothstep(.6,.9,t);
   vSilk=vec3(sign(position.x),t,r);
   vF=haze(p);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,`
 varying float vF;
 varying vec3 vC, vSilk;
 void main(){
   float x=abs(vSilk.x), t=vSilk.y;
   float barb=t-(.058+.055*vSilk.z)*x+.011*sin(t*42.+vSilk.z*19.)*x+.017*vSilk.x+vSilk.z;
   float fiber=sin(barb*183.)*.19+sin(barb*313.)*.14+sin(barb*757.)*.10;
   float detail=1.-smoothstep(.006,.044,fwidth(t));
   float fringe=.78+detail*(fiber+.085*sin(barb*957.+x*11.));
   if(t>.625 && x>fringe)discard;
   gl_FragColor=vec4(vC*(.88+detail*.38*fiber+.15*x+.065*vSilk.x),1.);
   ${END}
 }`,{side:T.DoubleSide});

// One instanced trail of spiralling petals per forest, attached to real crowns.
const driftLeaves = (crowd, trees, seed) => {
  if(!trees.length) return;
  const items=trees.map(([x,y,z,s,k,stretch])=>[x,y,z,s,s*stretch,s,0,(x+z)*1.57,0,k==='sakura'?0xffb4ce:0xffa42b]);
  if(!driftLeaves.geo){
    const r=seeded(692), a=[], b=[], verts=[], idx=[];
    for(let i=0;i<11;i++){
      const q=[r(3,-3),r(),r(3,-3),r(.087,.036)], cycle=r();
      for(let j=0;j<6;j++){ a.push(...q); b.push(cycle); }
      verts.push(0,1,0,-.62,.1,.22,-.31,-.7,0,0,-1,0,.55,-.35,.15,.57,.32,.29);
      for(const j of [0,1,5,1,2,5,2,4,5,2,3,4])idx.push(6*i+j);
    }
    const g=driftLeaves.geo=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setAttribute('spray',new T.Float32BufferAttribute(a,4));
    g.setAttribute('cycle',new T.Float32BufferAttribute(b,1));
    g.setIndex(idx);
  }
  const m=mats.driftLeaves || (mats.driftLeaves=shader(`
    uniform float whole,near; attribute vec4 spray; attribute float cycle; varying float vF; varying vec3 vC;
    void main(){
      vec4 at=instanceMatrix*vec4(spray.x,0.,spray.z,1.);
      at.w=length(instanceMatrix[1].xyz)*mix(9.,6.7,step(.25,instanceColor.b));
      vec4 life=vec4(spray.y,spray.w,0.,fract(cycle+instanceMatrix[3].x*.24));
      float d=distance(eye.xz,at.xz);
      d/=near;
      if(d>75. || whole>.5){gl_Position=vec4(0.,0.,2.,1.);vF=0.;vC=vec3(0.);return;}
      float t=fract(w*(.087+.046*life.w)+life.x), ph=w*2.3+life.w*41.;
      vec2 breeze=gust(at.xz);
      vec3 p=at.xyz;
      p.y+=at.w*(1.-t)+.16*sin(ph);
      p.xz+=vec2(.8,.55)*(t*5.3+breeze.x)+vec2(cos(ph*.71),sin(ph*.71))*.71;
      float size=life.y*(1.-smoothstep(45.,75.,d))*smoothstep(0.,.09,t)*(1.-smoothstep(.90,1.,t));
      vec3 ax=vec3(cos(ph),0.,sin(ph)),ay=vec3(-sin(ph)*sin(ph*1.4),cos(ph*1.4),cos(ph)*sin(ph*1.4));
      p+=size*(ax*position.x+ay*position.y+cross(ax,ay)*position.z);
      vC=instanceColor*(hemA*.83+sunC*lit(p)*.94);
      vF=haze(p);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `varying float vF; varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); ${END} }`,{side:T.DoubleSide}));
  crowd([{from:0,to:1e9,parts:[{g:driftLeaves.geo,m}]}],75,items,14,20);
};

const RINGS = [
  {s:3.5,n:104,k:2,b:10}, {s:5.5,n:42,k:1,b:21}, {s:8,n:16,k:0,b:40},
  {s:9,n:6,k:0,b:68}, {s:15,n:2.85,k:0,b:114},
  // Sparse, broader tufts beyond the main field. The shader and tile culler share the same radius.
  {s:24,n:.78,k:0,b:188}, {s:42,n:.26,k:0,b:344},
  {s:5,n:5.4,k:3,b:28}, {s:10,n:1.8,k:4,b:65}, {s:20,n:.48,k:5,b:154}
];
// Blades stand in clumps: every blade leans to the middle of its clump, and the clump decides how tall, how pale and which way. tuft: [the clump's own number, how far out the blade stands, towards x, z]
const patch = R => { const r = seeded(R.s), N = Math.round(R.n * R.s * R.s), S = R.s, p = [], b = [], u = [], ix = [], mid = Array.from({ length: Math.round(S * S * Math.min(1.7,R.n*.35)) }, () => [r(S / 2, -S / 2), r(S / 2, -S / 2), r()]);
  for (let i = 0; i < N; i++) { let x = r(S / 2, -S / 2), z = r(S / 2, -S / 2), bd = 1e9, c = null; const a = r(TAU), h = (i + r()) / N, o = p.length / 3; for (const q of mid) { let dx = q[0] - x, dz = q[1] - z; dx -= Math.round(dx / S) * S; dz -= Math.round(dz / S) * S; const d = dx * dx + dz * dz; if (d < bd) { bd = d; c = [dx, dz, q[2]]; } } const pull = r(.55, .05); x += c[0] * pull; z += c[1] * pull; const l = Math.hypot(c[0], c[1]) * (1 - pull), ux = c[0] / (Math.hypot(c[0], c[1]) || 1), uz = c[1] / (Math.hypot(c[0], c[1]) || 1);
    // Alternate two close silhouettes. Middle and far rings keep simple tips.
    const profile=R.k>=3 ? GROVE_ART.silk[R.k-3] : meadowProfiles[R.k===2 ? (i%3===0 ? 2 : 1) : R.k===1 && i%3!==0 ? 0 : R.k];
    for(const v of profile.v){
      p.push(v[0],v[1],v[2]); b.push(x,z,a,h);
      u.push(c[2],Math.min(1,l*2),-ux,-uz);
    }
    for(const j of profile.i) ix.push(o+j);
  }
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('blade', new T.Float32BufferAttribute(b, 4)); g.setAttribute('tuft', new T.Float32BufferAttribute(u, 4)); g.setIndex(ix); const off = new T.InstancedBufferAttribute(new Float32Array(640), 2); off.setUsage(T.DynamicDrawUsage); g.setAttribute('off', off); g.instanceCount = 0; return { g, off, per: ix.length }; };
// What grows where comes from three slow noises: short lawn, meadow, tall grass gone to seed, dry straw. Patches are turned by quarters so that they never look alike
// The terrain textures are shared uniforms. Keep the ten reusable grass
// meshes across travel instead of rebuilding and recompiling every floor.
const grass = parent => {
  if (blades?.length) {
    for (const b of blades) { b.o.visible=true; parent.add(b.o); }
    return blades;
  }
  blades = RINGS.map((R, i) => { const q = patch(R), m = R.k>=3 ? silk(R) : shader(`attribute vec4 blade, tuft; attribute vec2 off; uniform sampler2D hm, cm, nz; uniform vec4 field; uniform vec3 foe, tipC, straw; uniform float thick, tall, near; varying vec3 vC, vG; varying float vF, vX;
    void main(){ vec2 ha = fract(sin(vec2(dot(off, vec2(12.99, 78.23)), dot(off, vec2(39.35, 11.14)))) * 43758.5); vec2 rt = ha.x < .25 ? vec2(1., 0.) : ha.x < .5 ? vec2(0., 1.) : ha.x < .75 ? vec2(-1., 0.) : vec2(0., -1.); mat2 tn = mat2(rt.x, rt.y, -rt.y, rt.x);
      vec2 g = off + tn * blade.xy, f = (g - field.xy) * field.z; float d = distance(g, eye.xz), t = position.y, rn = blade.w, r2 = fract(rn * 71.3), r3 = fract(rn * 313.7), r4 = fract(rn * 1571.9), cl = fract(tuft.x + ha.y);
      float end = ${R.b.toFixed(1)} * ${i>=5?'(.5+.5*near)':'near'} * mix(.78, 1., sqrt(fract(rn * 37.7))), fade = 1. - smoothstep(end * .72, end, d);
      // Reject empty terrain before sampling wind, shadow and variation maps.
      if (fade < .001 || r3 > thick || min(f.x,f.y)<0. || max(f.x,f.y)>1.) {
        gl_Position=vec4(0.,0.,2.,1.); vC=vG=vec3(0.); vF=vX=0.; return;
      }
      vec4 c=texture2D(cm,f);
      if (rn > c.a * 1.08) {
        gl_Position=vec4(0.,0.,2.,1.); vC=vG=vec3(0.); vF=vX=0.; return;
      }
      float n1 = texture2D(nz, g * .0065).r, n2 = texture2D(nz, g * .017 + .3).g, n3 = texture2D(nz, g * .011 + .6).b; float lush = smoothstep(.28, .58, n1 * .65 + n2 * .35), rank = smoothstep(.56, .68, n2 * .6 + n3 * .4) * lush, dry = smoothstep(.58, .76, n3 * .7 + cl * .3), bare = 1. - smoothstep(.40, .62, n1 * .4 + n2 * .3 + cl * .4);
      float on = step(rn, c.a * 1.08 * mix(1., .72, bare * (1. - lush) * .62)) * step(0., min(f.x, f.y)) * step(max(f.x, f.y), 1.);
      if (on < .5) { gl_Position = vec4(0., 0., 2., 1.); vC = vG = vec3(0.); vF = vX = 0.; return; }
      float gy=texture2D(hm,f).r; vec3 col=c.rgb*c.rgb;
      float stalk = step(.93 - rank * .16, r4) * smoothstep(.25, .6, lush), h = mix(.34, .574, lush) * mix(.6, 1.25, r2) * mix(.74, 1.24, cl) * (1. - tuft.y * .35) * (1. + rank * .49) * mix(1., 1.48, stalk) * mix(.5, 1., c.a) * fade * tall, a = blade.z;
      vec2 gu = gust(g), side = vec2(cos(a), sin(a)), out2 = tn * tuft.zw; vec2 lean = vec2(-side.y, side.x) * mix(.1, .55, r3) * (1. - stalk * .6) + out2 * tuft.y * .55 + vec2(cos(cl * 40.), sin(cl * 40.)) * .22;
      vec2 to = normalize(eye.xz - g + 1e-3), pr = vec2(-to.y, to.x); side = normalize(side + pr * sign(dot(side, pr) + 1e-3) * .55); // never quite edge-on
      vec2 bend = lean + vec2(.78, .5) * (gu.x * .61 + .032 + gu.y * .074) * (1. + rank * .4); vec2 pu = g - foe.xy; float pd = length(pu), pk = (1. - smoothstep(.25, 1.05, pd)) * foe.z; bend += pu / max(pd, .05) * pk * 1.5; float sag = inversesqrt(1. + dot(bend, bend) * t * t); h *= 1. - pk * .45;
      float wd = (.0134 + .00159 * max(d - 2.5, 0.)) * mix(.7, 1.3, r3) * mix(1., .55, stalk), shape = mix(1. - t * t * .38, .35 + 1.9 * smoothstep(.66, .74, t) * (1. - smoothstep(.86, 1., t)), stalk);
      vec3 p = vec3(g.x, gy - .025, g.y); p.xz += side * position.x * wd * shape + bend * h * t * t + out2 * (position.z * h); p.y += h * t * max(sag, .3);
      vec3 n = normalize(vec3(bend.x * .5 + lean.x * .7 * t, 1., bend.y * .5 + lean.y * .7 * t)); float l = lit(vec3(g.x, gy + .15, g.y)), deep = mix(.29, 1., smoothstep(.0, .68, t)); deep = mix(deep, .93, smoothstep(12., 82., d));
      vec3 hue = mix(vec3(1.), mix(vec3(.80, .93, .86), vec3(1.22, 1.06, .78), cl), .75) * mix(vec3(.9, .96, .92), vec3(1.12, 1.03, .96), r2); vec3 k = mix(col * 1.05, tipC, t * (.44 + .29 * r2) * (.7 + .3 * lush)) * hue; k = mix(k, straw * mix(.75, 1.15, r2), clamp(dry * (.08 + .34 * t) * step(.55, r4 + dry * .3) + stalk * smoothstep(.35, .7, t) * .7, 0., 1.)); k *= mix(.86, 1.1, fract(rn * 17.));
      k *= 1. + .22 * (gu.x - .45) * t; vec3 v = normalize(p - eye), hv = normalize(sunD - v); vec3 sky = mix(hemB, hemA, n.y * .5 + .5); float nl = clamp((dot(n, sunD) + .2) / 1.2, 0., 1.);
      vC = k * deep * (sky * mix(vec3(.76, .93, 1.07), vec3(1.13, 1.19, .91), t) + sunC * nl * l) + k * vec3(1.45, 1.19, .59) * sunC * l * t * (pow(max(dot(v, sunD), 0.), 4.) * 1.1 + .10); vec3 bn = normalize(vec3(lean.x, .35, lean.y) + 1e-3); vG = (sunC * l * pow(abs(dot(bn, hv)), 18.) * .13 + sky * .03) * t * (1. - stalk) * (1. - smoothstep(14., 45., d)) * (.6 + gu.x * .8);
      vX = position.x; vF = haze(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `varying vec3 vC, vG; varying float vF, vX; void main(){ float x = abs(vX); gl_FragColor = vec4(vC * (${R.k > 1 ? '1.10 - .30 * smoothstep(.0, .28, x) + .24 * x' : '1.'}) + vG, 1.); ${END} }`, { side: T.DoubleSide }, { nz: { value: K.TX('world') }, straw: U.straw }); q.g.userData.keep=true; const o = new T.Mesh(q.g, m); o.frustumCulled = false; o.renderOrder = 1; parent.add(o); return Object.assign({ R, o }, q); }); return blades; };
const lay = (eye, see, scale, city=false) => { let n = 0; blades.forEach(({ R, off, g, per }, i) => { const b = R.b * (i>=5 ? .5+.5*scale : scale), a = R.k===5 ? 16 : 0, S = R.s, k = Math.ceil(b / S), cx = Math.round(eye.x / S), cz = Math.round(eye.z / S), h = S * .71; let c = 0; for (let j = -k; j <= k; j++) for (let q = -k; q <= k; q++) { const x = (cx + q) * S, z = (cz + j) * S, d = Math.hypot(x - eye.x, z - eye.z); if ((city && x*x+z*z < (136-h)*(136-h)) || d - h > b || d + h < a || c >= off.count || !see(x, z, h + .6)) continue; off.array[c * 2] = x; off.array[c * 2 + 1] = z; c++; } g.instanceCount = c; off.updateRange.count = c * 2; off.needsUpdate = true; n += c * per / 3; }); return n; };

/* ---------- Crowds of plants: sorted into squares, each drawn near, middle or far depending on its distance ---------- */
class Crowd {
  constructor(parent, forms, far) { this.forms = forms; this.far = far; this.parent = parent; this.cells = []; this.n = 0; } // forms: [{ parts: [{ g, m, depth, shadow, recv }], from, to }]
  fill(items, cell = 18) { // item: x, y, z, sx, sy, sz, rx, ry, rz, colour
    this.clear(); const D = new T.Object3D(), c = new T.Color(), sq = {}; items.forEach(e => { const k = Math.floor(e[0] / cell) + '|' + Math.floor(e[2] / cell); (sq[k] = sq[k] || []).push(e); }); const n = this.n = items.length; if (!n) return this; this.M = new Float32Array(n * 16); this.C = new Float32Array(n * 3); let i = 0;
    this.cells = Object.values(sq).map(l => { const i0 = i; let x = 0, y = 0, z = 0; l.forEach(e => { D.position.set(e[0], e[1], e[2]); D.scale.set(e[3], e[4], e[5]); D.rotation.set(e[6] || 0, e[7] || 0, e[8] || 0, 'YXZ'); D.updateMatrix(); D.matrix.toArray(this.M, i * 16); c.set(e[9] === undefined ? 0xffffff : e[9]).toArray(this.C, i * 3); x += e[0]; y += e[1]; z += e[2]; i++; }); x /= l.length; y /= l.length; z /= l.length; let r = 0; const R = this.size || 1; l.forEach(e => { r = Math.max(r, Math.hypot(e[0] - x, e[2] - z) + R * Math.max(e[3], e[4])); }); return { x, y, z, r, i0, n: l.length }; });
    const make = parts => { let one = null; return parts.map(p => { const o = new T.InstancedMesh(p.g, p.m, one ? 0 : n); if (one) { o.instanceMatrix = one.instanceMatrix; o.instanceColor = one.instanceColor; } else { one = o; o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); o.instanceColor.setUsage(T.DynamicDrawUsage); } o.frustumCulled = false; o.receiveShadow = !!p.recv; if (p.depth) o.customDepthMaterial = p.depth; o.count = 0; this.parent.add(o); return o; }); }; // bark and leaves share one list of places
    this.forms.forEach(f => { f.o = make(f.parts); }); const s = this.shade; if (s) { this.sh = make(s); this.sh.forEach(o => { let was = 0; o.castShadow = true; o.onBeforeRender = () => { was = o.count; o.count = 0; }; o.onAfterRender = () => { o.count = was; }; }); } return this; }
  clear() { this.forms.forEach(f => { (f.o || []).forEach(o => { this.parent.remove(o); o.dispose(); }); f.o = null; }); (this.sh || []).forEach(o => { this.parent.remove(o); o.dispose(); }); this.sh = null; this.batches=null; this.cells = []; this.n = 0; }
  // The shader blends by trunk distance. Restrict each submission to that
  // same interval, keeping the larger crown radius only for frustum tests.
  drawTrees(eye, see, k, cast) {
    const forms=this.forms, M=this.M, C=this.C;
    if(!this.batches){
      this.batches=[...forms.map(f=>f.o),this.sh].map(parts=>({
        parts, ids:new Int32Array(this.n).fill(-1), count:0, dirty:false
      }));
    }
    const batches=this.batches, shadow=batches[forms.length];
    for(const b of batches){b.count=0;b.dirty=false;}
    const append=(b,i)=>{
      const j=b.count++;
      if(b.ids[j]===i)return;
      b.ids[j]=i; b.dirty=true;
      const obj=b.parts[0], dst=obj.instanceMatrix.array;
      for(let a=0;a<16;a++)dst[j*16+a]=M[i*16+a];
      if(b!==shadow){
        const rgb=obj.instanceColor.array;
        for(let a=0;a<3;a++)rgb[j*3+a]=C[i*3+a];
      }
    };
    const far=this.far*k+1;
    for(const c of this.cells){
      const dx=c.x-eye.x,dz=c.z-eye.z;
      const visible=dx*dx+dz*dz<(far+c.r)**2 && see(c.x,c.z,c.r,c.y);
      const inSun=!cast || cast(c.x,c.z,c.r);
      if(!visible && !inSun)continue;
      for(let i=c.i0;i<c.i0+c.n;i++){
        const m=i*16,x=M[m+12],y=M[m+13],z=M[m+14];
        const radius=this.size*Math.max(Math.abs(M[m+5]),Math.sqrt(M[m]**2+M[m+2]**2));
        if(inSun && (!cast || cast(x,z,radius)))append(shadow,i);
        if(!visible)continue;
        const d=Math.sqrt((x-eye.x)**2+(z-eye.z)**2);
        if(d>far || !see(x,z,radius,y))continue;
        for(let j=0;j<forms.length;j++){
          const f=forms[j];
          if(d>=f.from*k-.5 && d<=f.to*k+.5)append(batches[j],i);
        }
      }
    }
    for(const b of batches){
      for(const o of b.parts){o.count=b.count;o.visible=b.count>0;}
      if(!b.dirty)continue;
      const o=b.parts[0], m=o.instanceMatrix;
      m.updateRange.count=b.count*16; m.needsUpdate=true;
      if(b!==shadow){o.instanceColor.updateRange.count=b.count*3;o.instanceColor.needsUpdate=true;}
    }
  }
  // cast(x, z, r): does something here throw a shadow you could see? Shadows are drawn apart from the trees, also for the ones behind you
  draw(eye, see, k, all, cast) { if (!this.n) return;
    if(this.sh && this.forms.length===3 && !this.mapped){
      if(!all)return this.drawTrees(eye,see,k,cast);
      this.batches=null; // the atlas photo rewrites the same instance buffers
      for(const f of this.forms)f.o[0].userData.visibleCells=null;
    }
    const cs = this.cells, fill = (o, pick, tint) => { const M = o.instanceMatrix, C = tint && o.instanceColor; const ids = o.userData.visibleCells || (o.userData.visibleCells = new Int32Array(cs.length).fill(-1));
      let n=0, changed=false, j=0;
      for (const c of cs) {
        if (!pick(c)) continue;
        if(ids[j]!==c.i0) changed=true;
        ids[j++]=c.i0;
        if(changed){
          M.array.set(this.M.subarray(c.i0*16,(c.i0+c.n)*16),n*16);
          if(C) C.array.set(this.C.subarray(c.i0*3,(c.i0+c.n)*3),n*3);
        }
        n+=c.n;
      }
      if(j<ids.length)ids[j]=-1;
      if(n && changed){ M.updateRange.count=n*16; M.needsUpdate=true; if(C){ C.updateRange.count=n*3; C.needsUpdate=true; } }
      return n; };
    for (const c of cs) { c.d = Math.hypot(c.x - eye.x, c.z - eye.z); c.v = all || (c.d - c.r < this.far * k + .5 && see(c.x, c.z, c.r, c.y)); } const last = this.forms.length - 1;
    this.forms.forEach((f, q) => { const a = q ? f.from * k - .5 : -1e9, b = q === last ? 1e9 : f.to * k + .5, n = all && q !== Math.min(1, last) ? 0 : fill(f.o[0], c => c.v && (all || (c.d + c.r > a && c.d - c.r < b)), true); f.o.forEach(o => { o.count = n; o.visible = n > 0; }); });
    if (this.sh) { const n = all && !this.mapped ? 0 : fill(this.sh[0], c => all || !cast || cast(c.x, c.z, c.r), false); this.sh.forEach(o => { o.count = n; o.visible = n > 0; }); } }
}

/* ---------- Water ---------- */
// drawn by water.js. deep: the part you can't see through. It is drawn first and hides the ground below, so a lake costs about as much as the meadow around it
const wetKit = () => WATER.kit({ T, K, U, LIT, mats });
const water = (full = false) => WATER.mat(wetKit(), full), falls = () => WATER.falls(wetKit());
// soft puffs that rise and fade: mist at the foot of a waterfall, glowing motes, drifting pollen. at: place, seed: xyz spread, kind
const puffs = () => mats.puffs || (mats.puffs = shader(`attribute vec4 seed; attribute vec3 tint; varying vec4 vC; varying float vF; uniform float px; void main(){ float k = seed.w, t = fract(w * (k < 1. ? .22 : .06) + seed.x * 7.3 + seed.y); vec3 p = position; float size, a; if (k < 1.) { p += vec3(seed.x * (1.4 + t * 2.4), t * 2.6 * (.4 + seed.y), seed.z * (1. + t * 2.6)); size = mix(1.1, 3.4, t); a = sin(t * 3.1416) * .3; vC = vec4(vec3(.95, 1., 1.) * (hemA + sunC * .5), a); }
    else { p += vec3(sin(w * .5 + seed.x * 20.) * 1.6, .6 + seed.y * 2.2 + sin(w * .8 + seed.z * 17.) * .5, cos(w * .43 + seed.z * 23.) * 1.6); size = .13; a = .55 + .45 * sin(w * 2.6 + seed.x * 40.); vC = vec4(tint * 1.7, a * a); } vF = haze(p); vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = min(size * px / max(.5, -q.z), 300.); vC.a *= smoothstep(.6, 2.2, -q.z); }`,
  `varying vec4 vC; varying float vF; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = (1. - smoothstep(0., 1., d)); gl_FragColor = vec4(vC.rgb, vC.a * a * a); ${END} }`, { transparent: true, depthWrite: false }, { px: { value: 600 } }));
// sunlight between the trees: tall soft sheets that always lean along the sun and turn to face you
const beams = () => mats.beams || (mats.beams = shader(`attribute vec4 at; varying vec2 vU; varying float vA; void main(){ vec3 ax = normalize(sunD + vec3(0., .25, 0.)), c = at.xyz + ax * (uv.y * 19. - 1.), to = normalize(eye - c), s = normalize(cross(ax, to)); vec3 p = c + s * position.x * at.w * mix(1.25, .75, uv.y); vU = uv; float d = distance(eye.xz, at.xz); vA = smoothstep(2.5, 11., d) * (1. - smoothstep(55., 95., d)) * (.75 + .25 * sin(w * .5 + at.x)) * abs(dot(s, normalize(cross(ax, to)))) * smoothstep(.04, .3, sunD.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  `varying vec2 vU; varying float vA; uniform vec3 sunC; uniform sampler2D nz; uniform float power, w; void main(){ float x = sin(vU.x * 3.1416), s = texture2D(nz, vec2(vU.x * .5 + w * .004, .3)).r; float a = x * x * smoothstep(0., .22, vU.y) * smoothstep(1., .5, vU.y) * smoothstep(.3, .75, s) * vA * power; gl_FragColor = vec4(sunC * a, a); }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }, { nz: { value: K.TX('world') }, power: { value: .2 } }));
const wings = () => mats.wings || (mats.wings = shader(`attribute vec4 at; attribute vec4 way; attribute vec3 tint; varying vec3 vC; varying vec2 vU; varying float vF; void main(){ float bird = step(1.5, way.w), sp = mix(.55, .085, bird) * (.7 + way.z), t = w * sp + at.w * 6.283; vec3 c = at.xyz, q; vec2 dir;
    if (bird > .5) { c += vec3(cos(t) * way.x, sin(t * 2.1) * 2.5, sin(t) * way.y); dir = normalize(vec2(-sin(t) * way.x, cos(t) * way.y)); } else { c += vec3(sin(t) * way.x + sin(t * 2.7) * .5, sin(t * 3.1 + at.w * 9.) * .35 + sin(w * 6. + at.w * 50.) * .05, cos(t * 1.3) * way.y); dir = normalize(vec2(cos(t) * way.x + cos(t * 2.7) * 1.3, -sin(t * 1.3) * 1.3 * way.y)); }
    float fl = bird > .5 ? sin(w * 7. + at.w * 40.) * .55 * smoothstep(-.4, .5, sin(w * .7 + at.w * 30.)) + .1 : sin(w * 19. + at.w * 60.) * 1.05 + .35; vec3 p = position; float s = abs(p.x); p = vec3(sign(p.x) * s * cos(fl), p.y + s * sin(fl), p.z); q = c + vec3(dir.y, 0., -dir.x) * p.x + vec3(0., 1., 0.) * p.y + vec3(dir.x, 0., dir.y) * p.z; vU = uv; vC = tint * color * (hemA + sunC * .7); vF = haze(q); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
  `varying vec3 vC; varying vec2 vU; varying float vF; void main(){ gl_FragColor = vec4(vC, 1.); ${END} }`, { side: T.DoubleSide, vertexColors: true }));

/* ---------- The sky: painted clouds that drift ---------- */
const sky = m => { m.uniforms.w = U.w; m.uniforms.nz = { value: K.TX('world') }; m.uniforms.cl = { value: new T.Color(0xffffff) }; m.fragmentShader = `uniform vec3 a, b, s, cl; uniform float k, w; uniform sampler2D nz; varying vec3 p;
  float cloud(vec2 q){ return texture2D(nz, q * .11 + w * .0006).r * .52 + texture2D(nz, q * .27 - w * .0004).b * .3 + texture2D(nz, q * .71 + .4).r * .18; }
  void main(){ vec3 n = normalize(p); float q = max(dot(n, s), 0.); vec3 c = mix(b, a, smoothstep(-.05, .6, n.y)); if (n.y > .015) { vec2 u = n.xz / (n.y + .22); float d = cloud(u), e = cloud(u + s.xz * .16), f = smoothstep(.015, .16, n.y), t = smoothstep(.5, .6, d) * f; float up = clamp((d - e) * 5. + .62, 0., 1.); vec3 lt = mix(b, cl, .72) * mix(.42, 1.12, clamp(k, 0., 1.)); c = mix(c, mix(mix(a, b, .55) * .92, lt, up), t * .86); }
  c += mix(vec3(.55, .7, 1.), vec3(1., .82, .55), smoothstep(.2, .5, k)) * (pow(q, 500.) * 5. * max(k, .35) + pow(q, 60.) * .35 * k + pow(q, 7.) * .28 * k); gl_FragColor = vec4(c, 1.);\n#include <encodings_fragment>\n}`; m.needsUpdate = true; };

const init = k => { K = k; T = k.T; const b = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); b.needsUpdate = true; Object.assign(U, { w: K.windU, gain: { value: 1 }, sunC: { value: new T.Color() }, sunD: { value: new T.Vector3(0, 1, 0) }, hemA: { value: new T.Color() }, hemB: { value: new T.Color() }, eye: { value: new T.Vector3() }, fogC: { value: new T.Color() }, fogN: { value: 26 }, fogF: { value: 260 }, sh: { value: b }, shM: { value: new T.Matrix4() }, shOn: { value: 0 }, deepSh: { value: .3 },
  ...(({ farSh, farW, cloudSh, farOn }) => ({ farSh, farW, cloudSh, farOn }))(window.ATMOS && ATMOS.far || { farSh: { value: b }, farW: { value: new T.Matrix4() }, cloudSh: { value: b }, farOn: { value: 0 } }),
  hm: { value: b }, cm: { value: b }, field: { value: new T.Vector4() }, foe: { value: new T.Vector3() }, tipC: { value: new T.Color() }, straw: { value: new T.Color(0xb09a5c) }, thick: { value: 1 }, tall: { value: 1 }, near: { value: 1 }, whole: { value: 0 } }); };
const light = (sun, hemi, fog, dir, eye) => { if (G) { const d = window.ATMOS && ATMOS.on && ATMOS.dbg.main; G.aa.value = d && d.samples > 0 ? 1 : 0; } U.sunC.value.copy(sun.color).multiplyScalar(sun.intensity); U.hemA.value.copy(hemi.color).multiplyScalar(hemi.intensity); U.hemB.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity); U.sunD.value.copy(dir); U.eye.value.copy(eye); U.fogC.value.copy(fog.color); U.fogN.value = fog.near; U.fogF.value = fog.far;
  U.deepSh.value = window.ATMOS && ATMOS.on ? .2 : .3; };
const shade = sun => { const m = sun.shadow.map; U.shOn.value = m ? 1 : 0; if (m) { U.sh.value = m.texture; U.shM.value.copy(sun.shadow.matrix); } }; // called while drawing, after the shadows are done
// the colours of leaves and grass on each floor, laid over LOOKS in wilds.js. Real leaves are duller than you think: the light does the rest
const HUES = [
  { grass: [0x579036, 0x95bb45, 0x246743], tip: 0xc8db69, straw: 0xe7c977, leaf: [0x347c42, 0x5b9b35, 0x1e6548, 0x81a635], gold: [0x96ae37, 0x7a9e3f], pine: [0x40592f, 0x4a6236, 0x374f30], shrub: [0x587330, 0x6a7d36, 0x4c6a30], fern: [0x5a7d30, 0x4c7034], bloom: [0xfff6e4, 0xffc62e, 0x7a6cf0, 0xff6f9f, 0xff5a3c, 0x59a6ff], kinds: ['oak0', 'birch0', 'tall0', 'spruceP0', 'oak1', 'spruceP1', 'oak2', 'birch1', 'spruce1', 'tall1'] },
  { grass: [0xaa803a, 0xc99c50, 0x777335], tip: 0xf5ce75, straw: 0xc8a55e, leaf: [0xc64c1d, 0xdd8820, 0xad371e, 0xeba12a, 0xc86117], gold: [0xc79a2c, 0xc27a26], pine: [0x4a5a2c, 0x59622e], shrub: [0x9a5226, 0x8a7030, 0x6d6a30], fern: [0x9a6c2a, 0x7d6a2c], bloom: [0xff9a2e, 0xe8452c, 0xffdf8c, 0xd0418a], kinds: ['oak0', 'tall0', 'birch0', 'oak2', 'oak1', 'spruceP0', 'birch1', 'tall1', 'spruce0'] },
  { grass: [0x9fb0ae, 0xbccac8, 0x86a09c], tip: 0xd8e4e4, straw: 0xb0a88c, leaf: [0xa9b8bc, 0xb6c2c4, 0x98a9b2], gold: [0xb8c4c8, 0xaebcc4], pine: [0x4a625a, 0x587066, 0x3e5652], shrub: [0xa8b6ba, 0x94a6ac], fern: [0x8a9a86, 0xa0aa92], bloom: [0xf0f8ff, 0x7fb8ff, 0xb08cf0], kinds: ['spruce0', 'spruce1', 'spruceP0', 'spruce1', 'birch0', 'spruce0', 'spruceP1', 'spruce1', 'dead0'] },
  { grass: [0x2f7068, 0x4c8c7c, 0x35557a], tip: 0x97e0bc, straw: 0x8a7ab0, leaf: [0xd8618b, 0xe592ad, 0x985aa0, 0x7053a1], gold: [0x3f8f88, 0x5aa39a], pine: [0x2c5a60, 0x2c4c66, 0x3a5a70], shrub: [0x3f7f78, 0x7a4a7c], fern: [0x2f7a6c, 0x3a6480], bloom: [0xff62b0, 0x8f6cff, 0xe6d8ff, 0x46e0e6], kinds: ['oak0', 'tall0', 'oak1', 'birch0', 'oak2', 'tall1', 'spruce0', 'birch1', 'spruceP0'] },
];
const load = async (ren, t, o) => { if (!G) return; await G.load(ren, t, o); if (!G.ready) return; Object.assign(SMALL, G.SMALL); TREES.giant = () => G.tree('giant', 0); };
return { HUES, driftLeaves, load, get green() { return G && G.ready ? G : null; }, init, melting, light, shade, U, seeded, paint, maker, rgb, TREES, SMALL, rock, islet, leafy, cutout, mossy, grass, lay, Crowd, water, falls, puffs, beams, wings, sky, mats, get blades() { return blades; } };
})();
