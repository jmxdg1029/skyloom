// Painted textures generated as PNG bytes (no canvas needed).
import zlib from 'node:zlib';
import { clamp, mix, smooth } from './sculpt.mjs';

const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function png(w, h, px) {
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = px(x, y); for (let i = 0; i < 3; i++) raw[y * (w * 3 + 1) + 1 + x * 3 + i] = clamp(Math.round(c[i]), 0, 255); }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
export const LOCKS = 4;
// Four lock variants side by side; v runs root -> tip. Brush strokes follow the hair.
export const furPng = () => png(512, 256, (x, y) => {
  const id = Math.floor(x / 128), u = ((x % 128) + 0.5) / 64 - 1, v = y / 255;
  const s = u * (1 + v * 0.5) + 0.12 * Math.sin(v * 3 + id * 2);
  let k = 0.84 + 0.34 * (noise(s * 9 + id * 31, v * 2.2) - 0.5) + 0.3 * (noise(s * 24 + id * 57, v * 4) - 0.5);
  if (noise(s * 14 + id * 91, v * 1.4) > 0.74) k -= 0.2;                 // dark parting strokes
  if (noise(s * 18 + id * 13, v * 1.8 + 7) > 0.8) k += 0.17;             // light strands
  k += u > 0 ? 0.05 : -0.05;                                            // one lit side, one shaded side
  k *= 1 - 0.38 * smooth(0.78, 1, Math.abs(u));                          // inked edge
  k *= mix(0.72, 1.06, smooth(0, 0.4, v));
  const warm = clamp((k - 0.6) * 0.5, 0, 0.12);
  return [255 * k * (1 + warm * 0.35), 255 * k, 255 * k * (1.03 - warm * 0.35)];
});
export const eyePng = () => png(128, 128, (x, y) => {
  const u = (x - 63.5) / 64, v = (y - 63.5) / 64, r = Math.hypot(u, v);
  const rim = 1 - smooth(0.45, 0.95, r), core = 1 - smooth(0.12, 0.5, r), pupil = 1 - smooth(0.09, 0.15, Math.hypot(u * 1.5, v * 0.8));
  const c = [80 + 175 * rim, 4 * rim + 58 * core, 4 * rim + 26 * core];
  return c.map((q) => q * (1 - 0.85 * pupil));
});
// Ivory: long growth lines with fine scratches; u wraps around the tusk, v runs base -> tip.
export const ivoryPng = () => png(256, 512, (x, y) => {
  const a = (x / 256) * Math.PI * 2, v = y / 512, cx = Math.cos(a), cy = Math.sin(a);
  const n = (f, g, o) => noise(cx * f + o + v * g * 0.15, cy * f + o * 2 + v * g);
  let k = 0.9 + 0.2 * (n(3, 3, 11) - 0.5) + 0.16 * (n(9, 6, 41) - 0.5);
  if (n(12, 5, 77) > 0.72) k -= 0.09; if (n(16, 9, 23) > 0.8) k -= 0.08; if (n(7, 26, 5) > 0.84) k -= 0.06;
  return [255 * k, 255 * k * (0.985 - 0.03 * (1 - k)), 255 * k * (0.96 - 0.12 * (1 - k))];
});
// Sleek short coat for the haunches: fine strokes running along v, seamless in both directions.
export const peltPng = () => png(512, 512, (x, y) => {
  const u = x / 512, v = y / 512;
  const f = (a, b) => { const s = a + 0.035 * Math.sin(b * Math.PI * 2);
    let k = 0.9 + 0.24 * (noise(s * 30, b * 3 + 3) - 0.5) + 0.3 * (noise(s * 70 + 9, b * 5) - 0.5);
    if (noise(s * 38 + 50, b * 4.5) > 0.78) k -= 0.2; if (noise(s * 44 + 90, b * 5 + 8) > 0.82) k += 0.15; return k; };
  const edge = (t) => smooth(0.8, 1, t), row = (b) => mix(f(u, b), f(u - 1, b), edge(u));
  const k = mix(row(v), row(v - 1), edge(v)); return [255 * k, 255 * k * 0.99, 255 * k];
});
