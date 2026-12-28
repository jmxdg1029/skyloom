// Packs both detail levels, the skeleton and the clips into one script the game can load: ../skyloom/boar-data.js
import fs from 'node:fs';
import { BONES, makeClips } from './rig.mjs';
const chunks = []; let at = 0;
const put = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4, o = at; chunks.push(b, Buffer.alloc(pad)); at += b.length + pad; return [o, arr.length]; };
const srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const P = 3.4; // positions span +-P
function part(b) {
  const n = b.pos.length / 3, lo = [0, 1].map((k) => { let m = Infinity; for (let i = k; i < b.uv.length; i += 2) m = Math.min(m, b.uv[i]); return m; }), hi = [0, 1].map((k) => { let m = -Infinity; for (let i = k; i < b.uv.length; i += 2) m = Math.max(m, b.uv[i]); return m; });
  const wide = n > 65535, col = []; b.col.forEach((v, i) => i % 4 < 3 && col.push(Math.round(srgb(v) * 255)));
  return { n, wide, uvLo: lo, uvSpan: hi.map((v, k) => v - lo[k] || 1),
    pos: put(Int16Array.from(b.pos, (v) => Math.round((v / P) * 32767))), nor: put(Int8Array.from(b.nor, (v) => Math.round(v * 127))),
    uv: put(Uint16Array.from(b.uv, (v, i) => Math.round(((v - lo[i % 2]) / (hi[i % 2] - lo[i % 2] || 1)) * 65535))), col: put(Uint8Array.from(col)),
    jnt: put(Uint8Array.from(b.jnt)), wgt: put(Uint8Array.from(b.wgt)), idx: put(wide ? Uint32Array.from(b.idx) : Uint16Array.from(b.idx)) };
}
const read = (l) => JSON.parse(fs.readFileSync(`dist/${l}.json`)), near = read('near'), far = read('far');
const one = { pos: [], nor: [], uv: [], col: [], jnt: [], wgt: [], idx: [] }; // the distant boar is a single mesh with no textures
for (const [n, b] of Object.entries(far)) { const o = one.pos.length / 3; for (const k of ['pos', 'nor', 'uv', 'jnt', 'wgt']) for (const v of b[k]) one[k].push(v); for (const i of b.idx) one.idx.push(i + o);
  b.col.forEach((v, i) => one.col.push(n === 'eye' ? [1, 0.03, 0.02, 1][i % 4] : n === 'fur' && i % 4 < 3 ? v * 0.72 : v)); }
const clips = makeClips().map((c) => ({ name: c.name, dur: c.times.at(-1), speed: c.speed ?? 0, events: c.events, times: put(Float32Array.from(c.times)),
  tracks: Object.entries(c.tracks).filter(([k, v]) => { const s = k.endsWith('rotation') ? 4 : 3; return k.startsWith('hips.t') || v.some((x, i) => Math.abs(x - [0, 0, 0, 1][i % s]) > 1e-5); }).map(([k, v]) => [k.replace('rotation', 'quaternion').replace('translation', 'position'), put(Float32Array.from(v))]) }));
const head = { P, bones: BONES.map((b) => [b.name, b.parent ?? null, b.at.map((v) => +v.toFixed(5))]), near: Object.fromEntries(Object.entries(near).map(([n, b]) => [n, part(b)])), far: { all: part(one) }, clips };
fs.writeFileSync('../skyloom/boar-data.js', `// Boar model for Skyloom: mesh, skeleton and animation clips, read by boar.js. Generated file.\nwindow.BOAR_DATA = {\nhead: ${JSON.stringify(head)},\nbin: [\n${Buffer.concat(chunks).toString('base64').match(/.{1,4000}/g).map((l) => `'${l}'`).join(',\n')}\n].join('')};\n`);
console.log('boar-data.js', (fs.statSync('../skyloom/boar-data.js').size / 1e6).toFixed(2), 'MB; far tris', one.idx.length / 3);
