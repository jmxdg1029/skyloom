// Builds dist/boar.glb: mesh, colours, fur, skeleton and animation clips.
import fs from 'node:fs';
import { Document, NodeIO, PropertyType } from '@gltf-transform/core';
import { KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import * as S from './sculpt.mjs';
import { furPng, eyePng, ivoryPng, peltPng, noise, LOCKS } from './fur-texture.mjs';
import { BONES, makeClips } from './rig.mjs';
const { mix, smooth, clamp, add, sub, dot, len, norm, cross, J } = S;

// Detail level: 'review' is the full model; 'near' drops only triangles hidden under the fur; 'far' is for boars in the distance.
const LOD = process.argv[2] ?? 'review', FAR = LOD === 'far';
const D = { review: { body: 0, head: 0.029, hoof: 0.044, seg: 1 }, near: { body: 0.1, head: 0.033, hoof: 0.055, seg: 0.75 }, far: { body: 0.17, head: 0.062, hoof: 0.1, seg: 0.4 } }[LOD];
let seed = 7;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (h) => [16, 8, 0].map((s) => lin(((h >> s) & 255) / 255));
const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const mul = (a, k) => a.map((v) => v * k);

const C = { // palette read off the artwork
  furDark: hex(0x2c2833), furMid: hex(0x4f4852), furLight: hex(0x83797d), skin: hex(0x6a5f67), nose: hex(0x5a4f58),
  pit: hex(0x120c10), gum: hex(0x4a1a1c), hoofDark: hex(0x3d3439), hoof: hex(0x685a5b), hoofLight: hex(0x94817c),
  ivory: hex(0xe4d8be), ivoryDark: hex(0xb3a184), ivoryBase: hex(0x6f5c48), earIn: hex(0x584649), red: hex(0x9c1410),
};

// ---------- geometry buckets, one per material ----------
const B = {};
const bucket = (n) => (B[n] ??= { pos: [], nor: [], uv: [], col: [], jnt: [], wgt: [], idx: [] });
const bone = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
function vert(b, p, n, c, w, uv = [0, 0]) {
  b.pos.push(...p); b.nor.push(...norm(n)); b.uv.push(...uv); b.col.push(clamp(c[0]), clamp(c[1]), clamp(c[2]), 1);
  const top = w.filter((q) => q[1] > 0.01).sort((a, z) => z[1] - a[1]).slice(0, 4), sum = top.reduce((s, q) => s + q[1], 0);
  const by = top.map((q) => Math.round((q[1] / sum) * 255)); by[0] += 255 - by.reduce((a, z) => a + z, 0);
  for (let i = 0; i < 4; i++) { b.jnt.push(top[i] ? bone[top[i][0]] : 0); b.wgt.push(top[i] ? by[i] : 0); }
  return b.pos.length / 3 - 1;
}
function tri(b, a, c, d) { // winding always agrees with the vertex normals
  const P = (i) => b.pos.slice(i * 3, i * 3 + 3), N = (i) => b.nor.slice(i * 3, i * 3 + 3);
  const g = cross(sub(P(c), P(a)), sub(P(d), P(a))), n = add(add(N(a), N(c)), N(d));
  dot(g, n) < 0 ? b.idx.push(a, d, c) : b.idx.push(a, c, d);
}

// ---------- skin weights ----------
const segD = (p, a, b) => { const ab = sub(b, a), t = clamp(dot(sub(p, a), ab) / dot(ab, ab)); return len(sub(p, add(a, ab, t))); };
const chain = (p, items) => { const w = items.map(([n, a, b]) => [n, 1 / (segD(p, a, b) + 0.02) ** 5]); const s = w.reduce((q, v) => q + v[1], 0); return w.map(([n, v]) => [n, v / s]); };
function bodyW(p) {
  const ax = Math.abs(p[0]), z = p[2], side = p[0] > 0 ? 'L' : 'R', q = [ax, p[1], z]; // +X is the boar's left
  const a = smooth(-0.95, -0.45, z), b = smooth(-0.35, 0.2, z), c = smooth(0.6, 1.05, z);
  const torso = [['hips', 1 - a], ['spine', a * (1 - b)], ['chest', a * b * (1 - c)], ['neck', a * b * c]];
  const dT = S.torsoD(ax, p[1], z), front = z > -0.4;
  const near = front ? smooth(1.55, 1.05, p[1]) : smooth(1.6, 0.8, p[1]);
  const wl = smooth(-0.1, 0.2, dT) * Math.max(near, smooth(0.05, 0.25, dT)) * smooth(0.12, 0.35, ax);
  if (wl < 0.01) return torso;
  const legs = front
    ? chain(q, [['foreUpper', J.fUpper, J.fLower], ['foreLower', J.fLower, J.fHoof], ['foreHoof', J.fHoof, [0.94, 0, 0.5]]])
    : chain(q, [['hindThigh', J.hThigh, J.hShin], ['hindShin', J.hShin, J.hCannon], ['hindCannon', J.hCannon, J.hHoof], ['hindHoof', J.hHoof, [0.73, 0, -1.25]]]);
  return [...torso.map(([n, v]) => [n, v * (1 - wl)]), ...legs.map(([n, v]) => [n + side, v * wl])];
}
const headW = (l) => {
  const k = smooth(-0.35, 0.0, l[2]), line = -0.315 - 0.14 * (l[2] - 0.45);
  const j = smooth(line + 0.01, line - 0.03, l[1]) * smooth(0.05, 0.45, l[2]);
  return [['head', k * (1 - j)], ['jaw', k * j], ['neck', 1 - k]];
};

// ---------- solid parts ----------
function surface(f, m, name, paint, weights, place = (p) => p, placeN = (n) => n, minAO = 0) {
  const b = bucket(name), ids = m.pos.map((p, i) => {
    const n = m.nor[i], ao = Math.max(minAO, clamp(0.45 + 0.55 * (f(...add(p, n, 0.09)) / 0.09)) * clamp(0.65 + 0.35 * (f(...add(p, n, 0.3)) / 0.3)));
    return vert(b, place(p), placeN(n), mul(paint(p, n), ao), weights(p));
  });
  for (let i = 0; i < m.tri.length; i += 3) tri(b, ids[m.tri[i]], ids[m.tri[i + 1]], ids[m.tri[i + 2]]);
}

const body = S.mesh(S.bodyD, [-1.35, 0.05, -1.95], [1.35, 2.75, 1.7], 0.06);
// How far onto the haunch a point is, and light/dark that picks out the muscles there.
const haunch = (p) => smooth(-0.46, -0.68, p[2]) * smooth(0.2, 0.36, Math.abs(p[0])) * smooth(0.5, 0.62, p[1]) * smooth(1.85, 1.6, p[1]);
const relief = (p, n) => mix(0.34, 1.22, smooth(0.4, 1.0, S.bodyD(...add(p, n, 0.16)) / 0.16));
const under = D.body ? S.mesh(S.bodyD, [-1.35, 0.05, -1.95], [1.35, 2.75, 1.7], D.body) : body;
const paintBody = (p, n) => { const h = haunch(p); return mul(lerp3(lerp3(C.furDark, C.furMid, 0.35 + 0.35 * n[1]), lerp3(C.furMid, C.furLight, 0.12 + 0.3 * n[1]), h), mix(0.8, relief(p, n), h)); };
surface(S.bodyD, body, 'skin', paintBody, bodyW);
{ // the haunch becomes its own surface with a sleek coat; hair runs down and slightly back
  const from = B.skin, to = bucket('pelt'), keep = [], map = new Map();
  const copy = (i) => { if (!map.has(i)) { const p = from.pos.slice(i * 3, i * 3 + 3), a = -0.9 * p[1] - 0.42 * p[2], c = -0.42 * p[1] + 0.9 * p[2];
    map.set(i, to.pos.length / 3); to.pos.push(...p); to.nor.push(...from.nor.slice(i * 3, i * 3 + 3)); to.uv.push(c * 2.1, a * 1.7 + 0.5 * Math.abs(p[0]));
    for (const k of ['col', 'jnt', 'wgt']) to[k].push(...from[k].slice(i * 4, i * 4 + 4)); } return map.get(i); };
  for (let i = 0; i < from.idx.length; i += 3) { const t = from.idx.slice(i, i + 3);
    t.every((v) => haunch(from.pos.slice(v * 3, v * 3 + 3)) > 0.12) ? to.idx.push(...t.map(copy)) : keep.push(...t); }
  from.idx = keep;
  if (D.body) { // swap the hidden part for a coarser one, overlapping the haunch edge a little
    B.skin = undefined; surface(S.bodyD, under, 'skin', paintBody, bodyW); const c = B.skin, k = [];
    for (let i = 0; i < c.idx.length; i += 3) { const t = c.idx.slice(i, i + 3); if (FAR || t.some((v) => haunch(c.pos.slice(v * 3, v * 3 + 3)) < 0.2)) k.push(...t); }
    c.idx = k; if (FAR) delete B.pelt;
  }
}

const head = S.mesh(S.headD, [-0.62, -0.68, -0.6], [0.62, 0.62, 1.2], D.head);
surface(S.headD, head, 'skin', (p, n) => {
  const [x, y, z] = p, ax = Math.abs(x);
  const wn = S.headDir(n);
  let c = lerp3(C.furDark, C.furMid, 0.55 + 0.3 * wn[1]);
  const sn = smooth(0.36, 0.55, z);
  let skin = lerp3(C.skin, C.furLight, 0.45 * smooth(0.2, 0.9, wn[1]));
  skin = mul(skin, 0.86 + 0.3 * (noise(x * 26 + 9, z * 9 + y * 9) - 0.5));
  const wr = S.wrinkle(ax, z) * smooth(-0.16, 0.05, y) * smooth(0.42, 0.52, z) * (1 - smooth(0.86, 0.92, z));
  skin = mul(skin, 1 + 0.17 * wr);
  c = lerp3(c, skin, sn);
  c = lerp3(c, C.nose, smooth(0.93, 0.98, z));
  const nd = Math.hypot((ax - 0.082) / 0.05, (y + 0.147) / 0.06);
  if (z > 0.98) c = lerp3(c, C.pit, 1 - smooth(0.75, 1.15, nd));
  const md = Math.max(S.mouthD(ax, y, z), ax - 0.24);
  if (z > 0.4) c = lerp3(c, lerp3(C.pit, C.gum, 0.5), 1 - smooth(-0.004, 0.012, md));
  const e = S.eyeLocal(ax, y, z), ed = Math.hypot(e[0] / 0.1, e[1] / 0.055, e[2] / 0.14);
  c = lerp3(c, C.pit, 0.85 * (1 - smooth(0.9, 1.35, ed)));
  c = lerp3(c, C.red, 0.42 * (1 - smooth(1.0, 2.1, ed)));
  return c;
}, headW, S.headToWorld, S.headDir);

const FEET = [
  { n: 'foreHoof', at: [0.94, 0, 0.49], s: 1.0, yaw: 0.14 },
  { n: 'hindHoof', at: [0.73, 0, -1.27], s: 0.86, yaw: 0.14 },
];
const hoof = S.mesh(S.hoofD, [-0.36, -0.06, -0.4], [0.36, 0.56, 0.48], D.hoof);
for (const p of hoof.pos) if (p[1] < 0.03) p[1] = 0; // flat, clean sole
hoof.nor = hoof.nor.map((n, i) => (hoof.pos[i][1] < 0.06 && Math.hypot(n[0], n[2]) > 0.15 ? norm([n[0], Math.max(n[1], 0), n[2]]) : n));
for (const f of FEET) for (const sx of [1, -1]) {
  const c = Math.cos(f.yaw * sx), s = Math.sin(f.yaw * sx), rot = (v) => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
  surface(S.hoofD, hoof, 'hoof', (p, n) => {
    const a = Math.atan2(p[0] - Math.sign(p[0]) * 0.14, p[2]);
    let k = 0.42 + 0.7 * (noise(a * 7 + 20, p[1] * 3) - 0.5) + 0.3 * (noise(a * 19, p[1] * 5) - 0.5) + 0.35 * n[1];
    k += 0.18 * Math.sin(p[1] * 60 + 3 * noise(a * 3, 1)) * 0.5;
    const col = k < 0.5 ? lerp3(C.hoofDark, C.hoof, clamp(k * 2)) : lerp3(C.hoof, C.hoofLight, clamp(k * 2 - 1));
    return mul(col, mix(0.72, 1, smooth(0, 0.12, p[1])));
  }, () => [[f.n + (sx > 0 ? 'L' : 'R'), 1]], (p) => add(mul(rot(p), f.s), [f.at[0] * sx, 0, f.at[2]]), rot, 0.7);
}

// ---------- tusks, teeth ----------
function tube(name, pts, radius, segs, sides, color, w, grain = 1) {
  segs = Math.max(2, Math.round(segs * D.seg)); sides = Math.max(5, Math.round(sides * Math.sqrt(D.seg)));
  const b = bucket(name), P = (t) => { // Catmull-Rom
    const u = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = u - i;
    const g = (k) => pts[clamp(k, 0, pts.length - 1)], [p0, p1, p2, p3] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    return [0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * f + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * f * f + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * f ** 3));
  };
  let nrm = [0, 0, 1], prev;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = P(t), tg = norm(sub(P(Math.min(1, t + 0.01)), P(Math.max(0, t - 0.01))));
    nrm = norm(add(nrm, tg, -dot(nrm, tg))); const bi = cross(tg, nrm), row = [], r = radius(t), dr = (radius(Math.min(1, t + 0.02)) - radius(Math.max(0, t - 0.02))) / 0.04;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2, o = add(mul(nrm, Math.cos(a)), bi, Math.sin(a));
      row.push(vert(b, add(p, o, r), add(o, tg, -dr * 0.5), color(t, a, o), w, [j / sides, t * grain]));
    }
    if (prev) for (let j = 0; j < sides; j++) { tri(b, prev[j], row[j], row[j + 1]); tri(b, prev[j], row[j + 1], prev[j + 1]); }
    prev = row;
  }
}
const TUSK = [[0.15, -0.02, -0.14], [0.27, -0.09, -0.02], [0.47, -0.2, 0.1], [0.7, -0.14, 0.19], [0.83, 0.09, 0.2], [0.84, 0.35, 0.13], [0.7, 0.64, 0.02]];
const TUSK_AT = S.headToWorld([0, -0.13, 0.55]);
for (const s of [1, -1]) {
  tube('tusk', TUSK.map((p) => add(TUSK_AT, [p[0] * s, p[1], p[2]])),
    (t) => 0.128 * (1 + 0.16 * Math.sin(Math.min(1, t * 1.9) * Math.PI)) * Math.pow(Math.max(0, 1 - Math.max(0, t - 0.3) / 0.7), 0.72) + 0.003, 34, 18,
    (t, a, o) => {
      const c = lerp3(C.ivoryDark, C.ivory, clamp(0.6 + 0.4 * o[1]));
      return lerp3(C.ivoryBase, c, smooth(0.08, 0.3, t));
    }, [['head', 1]]);
  const H = (v) => S.headToWorld([v[0] * s, v[1], v[2]]);
  tube('tusk', [H([0.13, -0.42, 0.66]), H([0.2, -0.33, 0.72]), H([0.235, -0.2, 0.75]), H([0.225, -0.1, 0.75])], (t) => 0.036 * (1 - t) ** 0.7 + 0.002, 8, 8,
    (t) => lerp3(C.ivoryDark, C.ivory, t), [['jaw', 1]], 0.15);
  for (const [x, z, h] of [[0.025, 0.9, 0.04], [0.06, 0.875, 0.05], [0.09, 0.82, 0.045]])
    tube('tusk', [H([x, -0.42, z]), H([x * 1.05, -0.395 + h, z + 0.005])], (t) => 0.017 * (1 - t) + 0.001, 2, 6, () => mul(C.ivory, 0.9), [['jaw', 1]], 0.02);
}

// ---------- eyes ----------
for (const s of [1, -1]) {
  const b = bucket('eye'), N = FAR ? 7 : 14, M = FAR ? 3 : 8, rows = [], T = 0.42, c = Math.cos(T), q = Math.sin(T);
  for (let i = 0; i <= M; i++) { const row = []; for (let j = 0; j <= N; j++) {
    const th = (i / M) * Math.PI * 0.5, ph = (j / N) * Math.PI * 2, n = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
    const e = [n[0] * 0.108, n[1] * 0.064, n[2] * 0.06 - 0.028];
    const l = [(S.EYE[0] + e[0] * c - e[1] * q) * s, S.EYE[1] + e[0] * q + e[1] * c, S.EYE[2] + e[2]];
    row.push(vert(b, S.headToWorld(l), S.headDir([n[0] * s, n[1], n[2]]), [1, 1, 1], [['head', 1]], [clamp(0.5 + e[0] * 7 + 0.05), clamp(0.5 - e[1] * 7)]));
  } rows.push(row); }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { tri(b, rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]); if (i) tri(b, rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]); }
}

// ---------- fur locks: ridged, pointed blades layered over the body like the painted tufts ----------
let lockCount = 0;
function lock(p, n, dir, L, W, lift, color, w, { bend = 0.7, sleek = 0, twist = 0, sink = 0.006 + 0.05 * L } = {}) {
  const b = bucket('fur'); lockCount++; if (FAR) W *= 1.7;
  dir = norm(add(dir, n, -dot(dir, n)));
  const side0 = norm(cross(n, dir)), side = norm(add(side0, n, twist)), v0 = Math.floor(rnd() * LOCKS), flip = rnd() < 0.5;
  const T = FAR ? [0, 0.45, 1] : [0, 0.3, 0.64, 1], WD = FAR ? [0.7, 1, 0] : [0.62, 1, 0.68, 0], tip = T.length - 1, sway = rr(-0.18, 0.18);
  let q = add(p, n, -sink), last = 0, rows = [];
  T.forEach((t, i) => {
    const a = lift * (1 - bend * t), d = norm(add(add(mul(dir, Math.cos(a)), n, Math.sin(a)), side0, sway * t));
    q = add(q, d, L * (t - last)); last = t;
    const up = norm(add(add(n, d, -dot(n, d)), side, 0)), hw = W * 0.5 * WD[i];
    const soft = (o) => norm(add(mul(n, 0.75 + 3 * sleek), norm(add(up, side, o * 0.75))));
    const U = (u) => [(v0 + 0.5 + (flip ? -u : u) * 0.47) / LOCKS, 0.02 + t * 0.96];
    const c = mul(color, mix(0.7, 1.05, smooth(0, 0.5, t)) * (1 - 0.12 * smooth(0.75, 1, t)));
    if (i === tip) rows.push([vert(b, q, soft(0), c, w, U(0))]);
    else if (FAR) rows.push([vert(b, add(q, side, -hw), soft(-0.6), c, w, U(-1)), vert(b, add(q, side, hw), soft(0.6), c, w, U(1))]);
    else rows.push([vert(b, add(q, side, -hw), soft(-1), c, w, U(-1)), vert(b, add(q, up, hw * 0.42), soft(0), c, w, U(0)), vert(b, add(q, side, hw), soft(1), c, w, U(1))]);
  });
  if (FAR) { const [r0, r1, r2] = rows; tri(b, r0[0], r1[0], r1[1]); tri(b, r0[0], r1[1], r0[1]); tri(b, r1[0], r2[0], r1[1]); return; }
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const [a, c] = [rows[i], rows[i + 1]]; tri(b, a[j], c[j], c[j + 1]); tri(b, a[j], c[j + 1], a[j + 1]); }
  tri(b, rows[2][0], rows[3][0], rows[2][1]); tri(b, rows[2][1], rows[3][0], rows[2][2]);
}

function scatter(m, tries, params, put) { // dart throwing: spacing follows each lock's own width
  const cum = []; let A = 0;
  for (let i = 0; i < m.tri.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => m.pos[m.tri[i + k]]); A += len(cross(sub(b, a), sub(c, a))) / 2; cum.push(A); }
  const grid = new Map(), G = 0.12, key = (p) => p.map((v) => Math.floor(v / G));
  for (let t = 0; t < tries; t++) {
    const r = rnd() * A; let lo = 0, hi = cum.length - 1; while (lo < hi) { const q = (lo + hi) >> 1; cum[q] < r ? (lo = q + 1) : (hi = q); }
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const id = [0, 1, 2].map((k) => m.tri[lo * 3 + k]), P = id.map((k) => m.pos[k]), N = id.map((k) => m.nor[k]);
    const p = [0, 1, 2].map((k) => P[0][k] * (1 - u - v) + P[1][k] * u + P[2][k] * v), n = norm([0, 1, 2].map((k) => N[0][k] * (1 - u - v) + N[1][k] * u + N[2][k] * v));
    const f = params(p, n); if (!f) continue;
    const R = f.W * (f.gap ?? 0.62) * (FAR ? 1.75 : 1), k = key(p); let ok = true;
    for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2 && ok; b++) for (let c = -2; c <= 2 && ok; c++)
      for (const o of grid.get(`${k[0] + a},${k[1] + b},${k[2] + c}`) ?? []) if (len(sub(o, p)) < R) { ok = false; break; }
    if (!ok) continue;
    const s = k.join(); grid.has(s) ? grid.get(s).push(p) : grid.set(s, [p]);
    put(p, n, f);
  }
}
const furColor = (up, p, extra = 0) => {
  const k = clamp(0.46 + 0.36 * up + 0.12 * (p[1] - 1.2) + extra + rr(-0.17, 0.17));
  return k < 0.5 ? lerp3(C.furDark, C.furMid, k * 2) : lerp3(C.furMid, C.furLight, k * 2 - 1);
};

scatter(body, 90000, (p, n) => {
  const [x, y, z] = p, ax = Math.abs(x); let L0 = 1; const h0 = haunch(p);
  if (S.headD(...S.worldToHead(p)) < 0.05) return null;
  const dT = S.torsoD(ax, y, z), dF = S.foreD(ax, y, z), dH = S.hindD(ax, y, z), front = z > -0.4;
  const leg = smooth(0.0, 0.22, dT) * smooth(1.5, 1.1, y);
  if (y < 0.2) return null;
  const hump = smooth(-1.0, 0.3, z), crest = smooth(0.42, 0.1, ax) * smooth(0.1, 0.55, n[1] + 0.5 * hump * smooth(0.5, 1, z)) * smooth(-1.75, -1.3, z);
  const face = smooth(0.45, 0.95, z) * smooth(1.25, 1.75, y);      // the part of the mane that rises behind the head
  const belly = smooth(-0.35, -0.8, n[1]) * (1 - leg);
  // direction: back and down over the flanks, up and back along the crest, down on legs and chest
  let d = [Math.sign(x) * 0.12, -0.42 + 0.35 * crest, -1];
  d = lerp3(d, [Math.sign(x) * 0.55 * smooth(0.05, 0.4, ax), 0.95, -0.55], face * smooth(0.0, 0.35, n[2] + crest));
  d = lerp3(d, [Math.sign(x) * 0.1, -1, front ? -0.22 : -0.3], Math.max(leg, smooth(1.5, 1.1, y) * (front ? 0.75 : 0.35)));
  const chest = smooth(0.2, 0.45, n[2]) * smooth(1.75, 1.5, y);         // front of chest and shoulder: hangs down and outward
  d = lerp3(d, [Math.sign(x) * 0.55 * smooth(0.15, 0.5, ax), -1, 0.1], chest);
  if (chest > 0.5 && y > 1.2) L0 = 1.25;
  const cuff = leg * smooth(front ? 0.62 : 0.56, 0.42, y), shoulder = smooth(-0.5, 0.2, z);
  let L = mix(0.2, 0.31, shoulder), lift = 0.3;
  L = mix(L, mix(0.26, 0.54, hump), crest); lift = mix(lift, mix(0.42, 0.66, hump), crest);
  L = mix(L, 0.42, face * (1 - crest)); lift = mix(lift, 0.55, face * (1 - crest));
  L = mix(L, front ? 0.25 : 0.17, leg); lift = mix(lift, front ? 0.36 : 0.28, leg);
  L = mix(L, 0.32, belly * shoulder); lift = mix(lift, 0.3, belly);
  L = mix(L, front ? 0.27 : 0.21, cuff); lift = mix(lift, 0.36, cuff);
  if (front && leg > 0.4 && n[2] < -0.2) { L *= 1.35; lift += 0.2; }     // feathering behind the forelegs
  lift = mix(lift, 0.42, chest);
  const crease = (1 - h0) * smooth(0.95, 0.5, S.bodyD(...add(p, n, 0.2)) / 0.2); lift += 0.55 * crease; // stand up out of folds instead of sinking into them
  const j = L0 * rr(0.75, 1.3) * (crest > 0.5 && rnd() < 0.3 ? 1.3 : 1);
  const h = haunch(p) * (1 - crest); if (h > 0.55 + rr(-0.3, 0.3)) return null; L = mix(L, 0.13, h); lift = mix(lift, 0.13, h);
  return { d, h, L: Math.min(L * j, mix(0.42, 0.68, smooth(1.0, 0.5, z))), W: clamp(L * mix(0.4, 0.44, crest), mix(0.08, 0.066, h), 0.23) * rr(0.85, 1.15), lift: lift * rr(0.7, 1.25), crest, gap: mix(0.6, 0.46, crest) };
}, (p, n, f) => lock(p, n, add(f.d, [rr(-0.2, 0.2), rr(-0.15, 0.15), rr(-0.15, 0.15)]), f.L, f.W, f.lift, mul(furColor(n[1], p, 0.06 * f.crest + 0.06 * f.h), mix(1, relief(p, n), f.h)), bodyW(p), { bend: mix(0.75, 0.5, f.crest), sleek: f.h }));

scatter(head, 26000, (p, n) => {
  const [x, y, z] = p, ax = Math.abs(x), sg = Math.sign(x);
  if (z < -0.42 || (z < -0.1 && y > 0.18)) return null; // the mane covers the back of the skull
  const e = S.eyeLocal(ax, y, z), ed = Math.hypot(e[0] / 0.13, (e[1] + 0.005) / 0.085);
  const edge = 0.36 + 0.16 * smooth(0.13, 0.2, y) + 0.06 * smooth(0.2, 0.0, ax) - 0.05 * smooth(-0.1, -0.35, y);
  if (z > edge + rr(-0.02, 0.06) || (ed < 1.05 && z > 0.2)) return null;
  if (Math.hypot(ax - 0.25, y + 0.17, z - 0.45) < 0.17) return null;              // leave the tusk sockets clear
  const brow = smooth(0.1, 0.2, y) * smooth(0.12, 0.3, z), cheek = smooth(0.1, -0.02, y) * smooth(0.14, 0.26, ax), chin = smooth(-0.3, -0.42, y);
  let d = [sg * 0.35 * smooth(0.02, 0.25, ax), 0.75, -0.75];
  d = lerp3(d, [sg * 1.0, 0.62, -0.5], brow * smooth(0.1, 0.24, ax));
  d = lerp3(d, [sg * 0.8, -0.5, -0.75], cheek);
  d = lerp3(d, [sg * 0.25, -0.8, -0.6], chin);
  const back = smooth(0.35, -0.2, z);
  let L = mix(0.24, 0.42, back); L = mix(L, mix(0.2, 0.38, back), cheek); L = mix(L, 0.2, chin); L *= 1 - 0.42 * brow * smooth(0.18, 0.3, ax);
  return { d, L: L * rr(0.8, 1.25), W: clamp(L * 0.35, 0.055, 0.16) * rr(0.85, 1.15), lift: mix(0.2, 0.32, back) * (1 - 0.35 * brow) * rr(0.7, 1.25), gap: 0.55 };
}, (p, n, f) => { const wp = S.headToWorld(p), wn = S.headDir(n); lock(wp, wn, S.headDir(add(f.d, [rr(-0.15, 0.15), rr(-0.15, 0.15), 0])), f.L, f.W, f.lift, furColor(wn[1], wp, 0.05), headW(p)); });

// ---------- ears ----------
for (const s of [1, -1]) {
  const base = S.headToWorld([0.29 * s, 0.27, -0.04]), ax = norm([0.86 * s, 0.66, -0.16]), face = norm(sub([0.18 * s, -0.1, 1], mul(ax, dot([0.18 * s, -0.1, 1], ax)))), side = cross(ax, face);
  const EI = FAR ? 4 : 12, EJ = FAR ? 4 : 10, L = 0.74, W = 0.2, w = [[s > 0 ? 'earL' : 'earR', 1]];
  for (const inner of [0, 1]) {
    const b = bucket(inner ? 'skin' : 'skin'), rows = [];
    for (let i = 0; i <= EI; i++) { const v = i / EI, hw = W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.24 + 0.76 * v)), 0.8) * (1 - 0.25 * v) + 0.002, row = [];
      for (let j = 0; j <= EJ; j++) { const u = (2 * j) / EJ - 1, cup = (1 - u * u) * hw * 0.85;
        const p = add(add(add(base, ax, v * L - 0.05), side, u * hw), face, -cup - 0.1 * v * v + (inner ? 0.022 * (1 - Math.abs(u) ** 3) * (1 - v) : 0));
        const nn = norm(add(mul(face, -1), side, u * 1.3 * (1)));
        const col = inner ? lerp3(C.pit, C.earIn, clamp(0.4 + 0.9 * Math.abs(u) + 0.3 * v)) : lerp3(C.furMid, C.furLight, 0.25 + 0.5 * noise(u * 6 + 4, v * 5));
        row.push(vert(b, p, inner ? mul(nn, -1) : nn, col, w)); }
      rows.push(row); }
    for (let i = 0; i < EI; i++) for (let j = 0; j < EJ; j++) { tri(b, rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]); tri(b, rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]); }
    if (!inner && !FAR) for (let i = 0; i < 11; i++) if (i < 8) for (const j of [2, 4, 5, 6, 8]) { // short hair on the back of the ear, breaking its outline
      const id = rows[i][j], p = b.pos.slice(id * 3, id * 3 + 3), n = b.nor.slice(id * 3, id * 3 + 3);
      lock(p, n, add(ax, side, (j - 5) * 0.05), rr(0.12, 0.18), 0.07, 0.1, furColor(0.3, p), w, { sink: 0.006 });
    }
  }
  for (let i = 0; i < 9; i++) { const u = rr(-0.8, 0.8), p = add(add(base, side, u * W * 0.8), face, -0.02); lock(p, face, add(ax, side, u * 0.4), rr(0.14, 0.24), 0.07, 0.2, furColor(0.2, p, -0.05), w); }
}

// ---------- tail ----------
for (let i = 0; i < 34; i++) {
  const t = i / 33, a = i * 2.4, c = [0, 1.6 - 0.62 * t, -1.6 - 0.16 * Math.sin(t * 2.2)], n = [Math.cos(a), 0.05, Math.sin(a) * 0.9 - 0.2];
  lock(add(c, n, 0.03), n, [0, -1, -0.15], mix(0.16, 0.34, t), 0.075, 0.2, furColor(0.1, c), [['tail', 1]]);
}

if (LOD !== 'review') { // game build: hand the raw buffers to build-game.mjs
  for (const b of Object.values(B)) { // drop vertices nothing points at any more
    const map = new Map(), out = { pos: [], nor: [], uv: [], col: [], jnt: [], wgt: [], idx: [] };
    for (const i of b.idx) { if (!map.has(i)) { map.set(i, map.size); for (const [k, n] of [['pos', 3], ['nor', 3], ['uv', 2], ['col', 4], ['jnt', 4], ['wgt', 4]]) out[k].push(...b[k].slice(i * n, i * n + n)); } out.idx.push(map.get(i)); }
    Object.assign(b, out);
  }
  fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync(`dist/${LOD}.json`, JSON.stringify(B));
  console.log(LOD, lockCount, Object.fromEntries(Object.entries(B).map(([n, b]) => [n, b.idx.length / 3])), Object.values(B).reduce((s, b) => s + b.idx.length / 3, 0)); process.exit(0);
}

// ---------- write the GLB ----------
const doc = new Document(), buf = doc.createBuffer();
doc.getRoot().getAsset().generator = 'boar-model';
const acc = (arr, type, normalized = false) => doc.createAccessor().setArray(arr).setType(type).setNormalized(normalized).setBuffer(buf);
const mat = (n, rough, extra = (m) => m) => extra(doc.createMaterial(n).setRoughnessFactor(rough).setMetallicFactor(0));
const tex = (n, png) => doc.createTexture(n).setMimeType('image/png').setImage(new Uint8Array(png));
const glow = doc.createExtension(KHRMaterialsEmissiveStrength);
const eyeT = tex('eye', eyePng());
const MATS = {
  pelt: mat('Boar_Pelt', 0.72, (m) => m.setBaseColorTexture(tex('pelt', peltPng()))),
  skin: mat('Boar_Skin', 0.82), hoof: mat('Boar_Hoof', 0.6), tusk: mat('Boar_Tusk', 0.5, (m) => m.setBaseColorTexture(tex('ivory', ivoryPng()))),
  fur: mat('Boar_Fur', 0.88, (m) => m.setBaseColorTexture(tex('fur', furPng())).setDoubleSided(true)),
  eye: mat('Boar_Eye', 0.25, (m) => m.setBaseColorTexture(eyeT).setEmissiveTexture(eyeT).setEmissiveFactor([1, 1, 1]).setExtension('KHR_materials_emissive_strength', glow.createEmissiveStrength().setEmissiveStrength(1.25))),
};
const meshN = doc.createMesh('Boar'); let tris = 0, verts = 0;
for (const [n, b] of Object.entries(B)) {
  tris += b.idx.length / 3; verts += b.pos.length / 3;
  const p = doc.createPrimitive().setMaterial(MATS[n]).setIndices(acc(b.pos.length / 3 > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx), 'SCALAR'))
    .setAttribute('POSITION', acc(new Float32Array(b.pos), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(b.nor), 'VEC3'))
    .setAttribute('COLOR_0', acc(new Uint16Array(b.col.map((v) => Math.round(v * 65535))), 'VEC4', true))
    .setAttribute('JOINTS_0', acc(new Uint8Array(b.jnt), 'VEC4')).setAttribute('WEIGHTS_0', acc(new Uint8Array(b.wgt), 'VEC4', true));
  if (n !== 'skin' && n !== 'hoof') p.setAttribute('TEXCOORD_0', acc(new Float32Array(b.uv), 'VEC2'));
  meshN.addPrimitive(p);
}
const nodes = BONES.map((b) => doc.createNode(b.name).setTranslation(b.parent ? sub(b.at, BONES[bone[b.parent]].at) : b.at));
BONES.forEach((b, i) => b.parent && nodes[bone[b.parent]].addChild(nodes[i]));
const ibm = new Float32Array(BONES.flatMap((b) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.at[0], -b.at[1], -b.at[2], 1]));
const skin = doc.createSkin('Boar_Rig').setSkeleton(nodes[0]).setInverseBindMatrices(acc(ibm, 'MAT4')); nodes.forEach((n) => skin.addJoint(n));
const meshNode = doc.createNode('Boar_Mesh').setMesh(meshN).setSkin(skin);
doc.createScene('Boar').addChild(doc.createNode('Boar').addChild(nodes[0]).addChild(meshNode));
for (const c of makeClips()) {
  const an = doc.createAnimation(c.name), time = acc(new Float32Array(c.times), 'SCALAR');
  if (c.speed) an.setExtras({ groundSpeed: +c.speed.toFixed(3) });
  if (c.events) an.setExtras({ events: c.events }); // seconds into the clip, read by boar-effects.js
  for (const [k, vals] of Object.entries(c.tracks)) {
    const [bn, path] = k.split('.'), s = doc.createAnimationSampler().setInput(time).setOutput(acc(new Float32Array(vals), path === 'rotation' ? 'VEC4' : 'VEC3')).setInterpolation('LINEAR');
    an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodes[bone[bn]]).setTargetPath(path).setSampler(s));
  }
}
fs.mkdirSync('dist', { recursive: true });
await new NodeIO().registerExtensions([KHRMaterialsEmissiveStrength]).write('dist/boar.glb', doc);
console.log({ tris, verts, lockCount, MB: +(fs.statSync('dist/boar.glb').size / 1e6).toFixed(2), parts: Object.fromEntries(Object.entries(B).map(([n, b]) => [n, b.idx.length / 3])) });
