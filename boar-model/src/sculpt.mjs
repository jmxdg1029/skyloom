// Shape of the boar as signed distance fields, plus the mesher that turns them into triangles.
// Units: metres-ish. Y up, the boar faces +Z, hooves rest on y = 0.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  x -= cx; y -= cy; z -= cz;
  const k0 = Math.hypot(x / rx, y / ry, z / rz);
  const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
function cone(x, y, z, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
}

// ---------- body ----------
export const J = { // joint positions, right side (+x); mirrored for the left
  hips: [0, 1.35, -1.0], spine: [0, 1.5, -0.4], chest: [0, 1.55, 0.2], neck: [0, 1.7, 0.7], head: [0, 1.5, 1.1],
  fUpper: [0.52, 1.4, 0.38], fLower: [0.8, 0.86, 0.24], fHoof: [0.93, 0.34, 0.46],
  hThigh: [0.42, 1.25, -1.05], hShin: [0.62, 0.86, -0.86], hCannon: [0.68, 0.62, -1.36], hHoof: [0.72, 0.3, -1.3],
  tail: [0, 1.6, -1.62],
};

export function torsoD(x, y, z) {
  let d = ell(x, y, z, 0, 1.72, 0.22, 0.84, 0.84, 0.82);                // shoulder hump
  d = smin(d, ell(x, y, z, 0, 1.22, 0.3, 0.6, 0.56, 0.68), 0.3);        // brisket
  d = smin(d, ell(x, y, z, 0, 1.42, -0.5, 0.62, 0.58, 0.8), 0.35);      // barrel
  d = smin(d, ell(x, y, z, 0, 1.4, -1.12, 0.55, 0.52, 0.56), 0.3);      // rump
  d = smin(d, cone(x, y, z, [0, 1.8, 0.45], [0, 1.5, 1.08], 0.62, 0.44), 0.3); // neck
  return d;
}
export function foreD(ax, y, z) {
  let d = ell(ax, y, z, 0.56, 1.45, 0.36, 0.34, 0.5, 0.42);
  d = smin(d, cone(ax, y, z, J.fUpper, J.fLower, 0.38, 0.3), 0.15);
  d = smin(d, cone(ax, y, z, J.fLower, J.fHoof, 0.3, 0.21), 0.1);
  d = smin(d, cone(ax, y, z, J.fHoof, [0.94, 0.32, 0.48], 0.2, 0.18), 0.08);
  return d;
}
export function hindD(ax, y, z) {
  let d = ell(ax, y, z, 0.42, 1.18, -1.05, 0.25, 0.48, 0.42);
  d = smin(d, cone(ax, y, z, J.hThigh, J.hShin, 0.31, 0.21), 0.16);
  d = smin(d, cone(ax, y, z, J.hShin, J.hCannon, 0.19, 0.12), 0.1);
  // separate muscle bellies joined with a tight blend, so the furrows between them stay visible
  const K = 0.03;
  d = smin(d, cone(ax, y, z, [0.4, 1.6, -0.98], [0.57, 1.38, -1.24], 0.24, 0.17), K);   // glute
  d = smin(d, cone(ax, y, z, [0.59, 1.38, -0.75], [0.71, 0.96, -0.71], 0.19, 0.135), K);    // quadriceps
  d = smin(d, cone(ax, y, z, [0.64, 1.3, -1.06], [0.76, 0.95, -0.97], 0.165, 0.11), K);    // outer thigh
  d = smin(d, cone(ax, y, z, [0.52, 1.28, -1.4], [0.71, 0.92, -1.2], 0.185, 0.105), K);     // hamstring
  d = smin(d, ell(ax, y, z, 0.71, 0.82, -1.1, 0.125, 0.17, 0.15), K);                    // calf
  d = smin(d, cone(ax, y, z, J.hCannon, J.hHoof, 0.145, 0.15), 0.07);
  d = smin(d, cone(ax, y, z, J.hHoof, [0.73, 0.28, -1.29], 0.15, 0.15), 0.06);
  return d;
}
export function bodyD(x, y, z) {
  const ax = Math.abs(x);
  let d = torsoD(x, y, z);
  d = smin(d, foreD(ax, y, z), 0.16);
  d = smin(d, hindD(ax, y, z), 0.16);
  return d;
}

// ---------- head: modelled looking straight down +Z, then pitched to the charging pose ----------
export const HEAD_POS = [0, 1.44, 1.3];
export const PITCH = (34 * Math.PI) / 180;
const cP = Math.cos(PITCH), sP = Math.sin(PITCH);
export const headDir = (v) => [v[0], v[1] * cP - v[2] * sP, v[1] * sP + v[2] * cP];
export const headToWorld = (v) => add(headDir(v), HEAD_POS);
export const worldToHeadDir = (v) => [v[0], v[1] * cP + v[2] * sP, -v[1] * sP + v[2] * cP];
export const worldToHead = (p) => worldToHeadDir(sub(p, HEAD_POS));

export const EYE = [0.215, 0.085, 0.4];
const EYE_TILT = 0.42; // outer corner higher: the angry slant

export function eyeLocal(ax, y, z) { // into eye frame (slanted)
  const dx = ax - EYE[0], dy = y - EYE[1], c = Math.cos(EYE_TILT), s = Math.sin(EYE_TILT);
  return [dx * c + dy * s, -dx * s + dy * c, z - EYE[2]];
}
export const mouthD = (ax, y, z) => {
  // a wedge that opens toward the front, curling up at the corners like the smirk in the art
  const lineY = -0.315 - 0.14 * (z - 0.45) + 0.55 * Math.max(0, ax - 0.1) ** 1.5;
  const open = 0.014 + 0.05 * smooth(0.45, 0.95, z);
  return Math.max(Math.abs(y - lineY) - open, 0.42 - z);
};
// uneven folds: they bunch up toward the brow and fade out toward the nose
export const wrinkle = (ax, z) => Math.sin(z * 50 + 9 * Math.sin(z * 7) + ax * ax * 75) * (0.55 + 0.45 * Math.sin(z * 23 + 1));
export function headD(x, y, z) {
  const ax = Math.abs(x);
  let d = ell(ax, y, z, 0, 0.06, -0.04, 0.4, 0.4, 0.46);
  d = smin(d, ell(ax, y, z, 0.27, -0.12, 0.08, 0.2, 0.26, 0.3), 0.15);                       // cheeks
  let sn = cone(ax * 0.96, y, z, [0, -0.04, 0.26], [0, -0.13, 0.92], 0.28, 0.148);           // snout
  sn = smin(sn, cone(ax, y, z, [0.13, -0.17, 0.42], [0.1, -0.2, 0.85], 0.15, 0.1), 0.07);    // lips
  d = smin(d, sn, 0.14);
  let jaw = cone(ax * 0.85, y, z, [0, -0.3, 0.1], [0, -0.475, 0.84], 0.24, 0.1);            // jaw
  d = smin(d, jaw, 0.05);
  d = smax(d, -Math.max(mouthD(ax, y, z), ax - 0.24), 0.025);
  d = smin(d, cone(ax, y, z, [0.05, 0.13, 0.5], [0.36, 0.3, 0.27], 0.075, 0.1), 0.06);       // brow ridge
  d = smin(d, cone(ax, y, z, [0.13, -0.05, 0.5], [0.3, -0.03, 0.36], 0.05, 0.07), 0.07);     // under-eye
  const e = eyeLocal(ax, y, z);
  d = smax(d, -ell(e[0], e[1], e[2], 0, 0, 0.05, 0.1, 0.052, 0.1), 0.03);                    // socket
  // nose disc, facing slightly up
  const nz = z - 1.0, ny = y + 0.135, tz = nz * 0.97 + ny * 0.2, ty = ny * 0.97 - nz * 0.2;
  const rr = (Math.hypot(ax / 0.186, ty / (ty > 0 ? 0.135 : 0.14)) - 1) * 0.14;
  d = smin(d, smax(rr, Math.abs(tz) - 0.05 - 0.012 * smooth(0.05, 0.15, Math.hypot(ax, ty)), 0.03), 0.035);
  d = smax(d, -ell(ax, ty, tz, 0.077, -0.008, 0.07, 0.045, 0.056, 0.075), 0.02);            // nostrils
  // wrinkles across the bridge and beside the nose
  const top = smooth(-0.16, 0.05, y), run = smooth(0.42, 0.52, z) * (1 - smooth(0.86, 0.92, z));
  d += 0.009 * top * run * wrinkle(ax, z);
  d += 0.012 * smooth(0.13, 0.03, ax) * smooth(0.0, 0.12, y) * smooth(0.3, 0.42, z) * (1 - smooth(0.5, 0.6, z)); // frown furrow
  return d;
}

// ---------- hoof, local: toes point +Z, ground at y = 0 ----------
export const HOOF_H = 0.36;
export function hoofD(x, y, z) {
  const ax = Math.abs(x), t = clamp(y / HOOF_H, -0.1, 1.15);
  const cx = mix(0.158, 0.105, t), hx = mix(0.142, 0.1, t), hz = mix(0.3, 0.17, t), cz = mix(0.09, -0.05, t);
  const zz = (z - cz) / hz;
  const pinch = 1 - 0.32 * smooth(0.1, 1, zz);                     // toes narrow toward the tip
  const q = (Math.pow(Math.abs((ax - cx + 0.03 * smooth(0, 1, zz)) / (hx * pinch)), 2.5) + Math.pow(Math.abs(zz), 2.5)) ** 0.4;
  let d = (q - 1) * hx * 0.8;
  d = smax(d, -y, 0.03);
  d = smax(d, y - HOOF_H, 0.06);
  d = smin(d, ell(ax, y, z, 0, 0.36, -0.06, 0.18, 0.15, 0.18), 0.05);           // pastern
  d = smin(d, ell(ax, y, z, 0.1, 0.24, -0.2, 0.05, 0.1, 0.055), 0.06);         // dewclaws
  return d;
}

// ---------- naive surface nets ----------
export function mesh(f, lo, hi, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const id = (i, j, k) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++)
    v[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const cell = new Int32Array(v.length).fill(-1), pos = [], tri = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, s = [0, 0, 0];
    const g = (a, b, cc) => v[id(i + a, j + b, k + cc)];
    const edge = (a, b) => {
      const va = g(...a), vb = g(...b);
      if (va < 0 !== vb < 0) { const t = va / (va - vb); for (let q = 0; q < 3; q++) s[q] += mix(a[q], b[q], t); c++; }
    };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge([0, a, b], [1, a, b]); edge([a, 0, b], [a, 1, b]); edge([a, b, 0], [a, b, 1]); }
    if (!c) continue;
    let p = [lo[0] + (i + s[0] / c) * h, lo[1] + (j + s[1] / c) * h, lo[2] + (k + s[2] / c) * h];
    for (let it = 0; it < 4; it++) { // pull onto the true surface so creases stay crisp
      const gr = grad(f, p, h * 0.2), st = clamp(f(...p), -h * 0.4, h * 0.4);
      p = add(p, gr, -st * 0.8);
    }
    cell[id(i, j, k)] = pos.length; pos.push(p);
  }
  const quad = (a, b, c, d, flip) => { if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = v[id(i, j, k)] < 0;
    if (a !== v[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !a);
    if (a !== v[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !a);
    if (a !== v[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !a);
  }
  return { pos, nor: pos.map((p) => grad(f, p, h * 0.35)), tri };
}
export function grad(f, p, e) {
  const [x, y, z] = p;
  return norm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
}
