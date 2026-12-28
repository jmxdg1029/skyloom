// Skeleton and animation clips. Legs are solved with IK and baked, so hooves stay planted.
import { Object3D, Vector3, Quaternion } from 'three';
import { J, HEAD_POS, headToWorld, clamp, smooth, sub } from './sculpt.mjs';

const at = (p, s) => [p[0] * s, p[1], p[2]];
export const BONES = [
  { name: 'root', at: [0, 0, 0] }, { name: 'hips', parent: 'root', at: J.hips }, { name: 'spine', parent: 'hips', at: J.spine },
  { name: 'chest', parent: 'spine', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head },
  { name: 'jaw', parent: 'head', at: headToWorld([0, -0.25, 0.15]) },
  { name: 'tail', parent: 'hips', at: J.tail },
  ...[['L', 1], ['R', -1]].flatMap(([k, s]) => [
    { name: 'ear' + k, parent: 'head', at: headToWorld([0.29 * s, 0.27, -0.04]) },
    { name: 'foreUpper' + k, parent: 'chest', at: at(J.fUpper, s) }, { name: 'foreLower' + k, parent: 'foreUpper' + k, at: at(J.fLower, s) }, { name: 'foreHoof' + k, parent: 'foreLower' + k, at: at(J.fHoof, s) },
    { name: 'hindThigh' + k, parent: 'hips', at: at(J.hThigh, s) }, { name: 'hindShin' + k, parent: 'hindThigh' + k, at: at(J.hShin, s) },
    { name: 'hindCannon' + k, parent: 'hindShin' + k, at: at(J.hCannon, s) }, { name: 'hindHoof' + k, parent: 'hindCannon' + k, at: at(J.hHoof, s) },
  ]),
];
const O = Object.fromEntries(BONES.map((b) => [b.name, new Object3D()])), REST = {};
for (const b of BONES) { REST[b.name] = b.parent ? sub(b.at, BONES.find((q) => q.name === b.parent).at) : b.at; if (b.parent) O[b.parent].add(O[b.name]); }
const ang = (y, z) => Math.atan2(z, y); // rotation about +X carries +Y toward +Z

function twoBone(S, a, b, F) { // S, F in the parent's frame as [y, z]; a, b rest vectors
  const la = Math.hypot(a[1], a[2]), lb = Math.hypot(b[1], b[2]);
  const D = [F[0] - S[0], F[1] - S[1]], d = clamp(Math.hypot(...D), Math.abs(la - lb) + 0.02, la + lb - 0.004);
  const ra = ang(a[1], a[2]), rb = ang(b[1], b[2]), sg = Math.sign(Math.sin(ra - ang(a[1] + b[1], a[2] + b[2])));
  const A = ang(...D) + sg * Math.acos(clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1));
  const E = [S[0] + la * Math.cos(A), S[1] + la * Math.sin(A)], base = ang(...D), Fx = [S[0] + d * Math.cos(base), S[1] + d * Math.sin(base)];
  const t1 = A - ra; return [t1, ang(Fx[0] - E[0], Fx[1] - E[1]) - rb - t1];
}
const Q = () => new Quaternion(), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
function solveLegs(feet) { // feet[key] = {dx, dy, dz, hoof, cannon} offsets from the rest stance
  O.root.updateMatrixWorld(true);
  for (const s of ['L', 'R']) for (const front of [true, false]) {
    const f = feet[(front ? 'F' : 'H') + s], par = O[front ? 'chest' : 'hips'], n = front ? ['foreUpper', 'foreLower', 'foreHoof'] : ['hindThigh', 'hindShin', 'hindCannon', 'hindHoof'];
    const rest = BONES.find((b) => b.name === n.at(-1) + s).at, h = f.hoof ?? 0, c = f.cannon ?? 0;
    // pivot about the toe so a tipping hoof does not sink into the ground
    const toe = [-rest[1], front ? 0.42 : 0.365], r = [toe[0] * Math.cos(h) - toe[1] * Math.sin(h), toe[0] * Math.sin(h) + toe[1] * Math.cos(h)];
    const T = new Vector3(rest[0] + (f.dx ?? 0), rest[1] + f.dy + (toe[0] - r[0]), rest[2] + f.dz + (toe[1] - r[1]));
    if (!front) T.sub(new Vector3(...REST['hindHoof' + s]).applyAxisAngle(X, c));
    par.worldToLocal(T).sub(new Vector3(...REST[n[0] + s]));
    // swing the leg's plane sideways to reach the target, then bend it within that plane
    const xr = REST[n[1] + s][0] + REST[n[2] + s][0], hh = -Math.sqrt(Math.max(1e-4, T.x * T.x + T.y * T.y - xr * xr)), roll = Math.atan2(T.y, T.x) - Math.atan2(hh, xr);
    const [t1, t2] = twoBone([0, 0], REST[n[1] + s], REST[n[2] + s], [hh, T.z]);
    O[n[0] + s].quaternion.setFromAxisAngle(Z, roll).multiply(Q().setFromAxisAngle(X, t1)); O[n[1] + s].rotation.x = t2;
    O[n[0] + s].updateMatrixWorld(true);
    const aim = (name, angle) => { O[name].quaternion.copy(O[name].parent.getWorldQuaternion(Q()).invert().multiply(Q().setFromAxisAngle(X, angle))); O[name].updateMatrixWorld(true); };
    if (!front) aim(n[2] + s, c);
    aim(n.at(-1) + s, h);
  }
}
function bake(name, dur, frames, pose, extra = {}) {
  const c = { name, times: [], tracks: {}, ...extra };
  for (let i = 0; i <= frames; i++) {
    for (const b of BONES) { O[b.name].position.set(...REST[b.name]); O[b.name].rotation.set(0, 0, 0); }
    const t = i / frames, feet = { FL: { dy: 0, dz: 0 }, FR: { dy: 0, dz: 0 }, HL: { dy: 0, dz: 0 }, HR: { dy: 0, dz: 0 } };
    pose(t, O, feet); solveLegs(feet); c.times.push(t * dur);
    for (const b of BONES) { const o = O[b.name]; (c.tracks[b.name + '.rotation'] ??= []).push(...o.quaternion.toArray()); if (b.name === 'hips') (c.tracks['hips.translation'] ??= []).push(...o.position.toArray()); }
  }
  return c;
}
const TAU = Math.PI * 2, sin = (t, p = 0) => Math.sin(TAU * (t + p));
const bump = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));

function stride(f, t, duty, len, lift, hind) {
  t = ((t % 1) + 1) % 1;
  if (t < duty) { const k = t / duty; f.dz = len * (0.5 - k); f.hoof = 0.35 * smooth(0.82, 1, k); f.cannon = hind ? 0.35 * smooth(0.45, 1, k) - 0.12 * (1 - k) : 0; }
  else { const k = (t - duty) / (1 - duty), e = smooth(0, 1, k); f.dz = len * (e - 0.5); f.dy = lift * Math.sin(Math.PI * k) ** 1.2; f.hoof = 0.35 * (1 - k) + 0.55 * Math.sin(Math.PI * k) * (1 - k); f.cannon = hind ? 0.35 * (1 - k) - 0.12 * k + 0.45 * Math.sin(Math.PI * k) : 0; }
}

export function makeClips() {
  const W = { T: 1.25, duty: 0.66, len: 0.62 }, R = { T: 0.52, duty: 0.4, len: 0.95 };
  return [
    bake('Idle', 3.6, 48, (t, o) => {
      o.hips.position.y += 0.012 * sin(t * 2) - 0.02; o.chest.rotation.x = 0.014 * sin(t * 2, 0.1); o.chest.rotation.z = 0.012 * sin(t);
      o.neck.rotation.x = 0.03 * sin(t * 2, -0.12); o.head.rotation.set(0.03 * sin(t * 2, -0.2), 0.09 * sin(t), 0.03 * sin(t, 0.2));
      o.tail.rotation.z = 0.25 * sin(t * 3);
      o.earL.rotation.z = -0.25 * bump(t, 0.3, 0.33, 0.35, 0.4); o.earR.rotation.z = 0.25 * (bump(t, 0.62, 0.65, 0.67, 0.71) + bump(t, 0.72, 0.75, 0.77, 0.82));
    }),
    bake('Threat', 3.2, 40, (t, o, f) => { // the pose in the artwork: low, braced wide, head turned to stare
      const br = sin(t * 2);
      o.hips.position.y += -0.1 + 0.01 * br; o.hips.rotation.y = 0.05; o.chest.rotation.set(0.07 + 0.014 * br, 0.1, -0.03); o.neck.rotation.set(0.02 + 0.02 * br, 0.3, 0);
      o.head.rotation.set(-0.02 + 0.02 * sin(t * 2, -0.2), 0.27 + 0.025 * sin(t), 0.02 * sin(t, 0.2)); o.jaw.rotation.x = 0.03 + 0.02 * br;
      Object.assign(f.FR, { dx: -0.26, dz: 0.3 }); Object.assign(f.FL, { dx: 0.05, dz: 0.05 }); Object.assign(f.HL, { dx: 0.14, dz: -0.2 }); Object.assign(f.HR, { dx: -0.06, dz: 0.1 });
      o.tail.rotation.z = 0.12 * sin(t * 2);
    }),
    bake('Walk', W.T, 40, (t, o, f) => {
      o.hips.position.y += 0.022 * sin(t * 2) - 0.05; o.hips.rotation.z = 0.03 * sin(t); o.spine.rotation.z = -0.03 * sin(t); o.chest.rotation.z = 0.035 * sin(t, 0.25); o.chest.rotation.y = 0.03 * sin(t, 0.1);
      o.neck.rotation.x = 0.045 * sin(t * 2, 0.2); o.head.rotation.set(0.04 * sin(t * 2, 0.1), 0.03 * sin(t, 0.35), 0);
      o.tail.rotation.z = 0.3 * sin(t); o.earL.rotation.z = 0.05 * sin(t * 2); o.earR.rotation.z = -0.05 * sin(t * 2);
      stride(f.HL, t, W.duty, W.len, 0.15, true); stride(f.FL, t + 0.75, W.duty, W.len, 0.16); stride(f.HR, t + 0.5, W.duty, W.len, 0.15, true); stride(f.FR, t + 0.25, W.duty, W.len, 0.16);
    }, { speed: W.len / (W.T * W.duty) }),
    bake('Charge', R.T, 28, (t, o, f) => {
      o.hips.position.y += 0.05 * sin(t, 0.1) - 0.06; o.hips.rotation.x = 0.08 * sin(t, 0.3); o.spine.rotation.x = -0.06 * sin(t, 0.35); o.chest.rotation.x = 0.05 * sin(t, 0.55);
      o.neck.rotation.x = 0.08 + 0.06 * sin(t, 0.7); o.head.rotation.x = -0.05 + 0.07 * sin(t, 0.8);
      o.tail.rotation.x = 0.9 + 0.2 * sin(t); o.earL.rotation.set(-0.3, 0, -0.25); o.earR.rotation.set(-0.3, 0, 0.25);
      stride(f.HL, t, R.duty, R.len, 0.17, true); stride(f.HR, t + 0.88, R.duty, R.len, 0.17, true); stride(f.FL, t + 0.52, R.duty, R.len, 0.28); stride(f.FR, t + 0.4, R.duty, R.len, 0.28);
    }, { speed: R.len / (R.T * R.duty) }),
    bake('Attack', 1.7, 68, (t, o, f) => { // rear up, slam the forehooves down, then rip upward with the tusks
      const rear = bump(t, 0, 0.23, 0.27, 0.36), hit = bump(t, 0.33, 0.38, 0.41, 0.54), dip = bump(t, 0.3, 0.42, 0.45, 0.56), up = bump(t, 0.45, 0.57, 0.64, 0.97);
      o.hips.position.y += -0.05 * rear - 0.1 * hit; o.hips.position.z += -0.14 * rear - 0.04 * hit + 0.16 * up;
      o.hips.rotation.x = -0.24 * rear + 0.05 * hit; o.spine.rotation.x = -0.08 * rear; o.chest.rotation.x = -0.06 * rear + 0.09 * dip - 0.1 * up;
      o.neck.rotation.x = -0.06 * rear + 0.14 * dip - 0.3 * up; o.head.rotation.set(0.2 * rear + 0.1 * dip - 0.5 * up, 0.22 * dip - 0.28 * up, 0.16 * dip - 0.22 * up);
      o.jaw.rotation.x = 0.2 * rear + 0.3 * up; o.earL.rotation.z = -0.3 * (rear + up); o.earR.rotation.z = 0.3 * (rear + up); o.tail.rotation.x = 0.5 * rear + 0.5 * up;
      const late = bump(t, 0.02, 0.25, 0.28, 0.36);
      Object.assign(f.FL, { dy: 0.5 * rear, dz: 0.16 * rear, hoof: 0.75 * rear }); Object.assign(f.FR, { dy: 0.42 * late, dz: 0.06 * late, hoof: 0.75 * late });
    }, { events: { slam: 0.36 * 1.7, rip: 0.49 * 1.7 } }),
  ];
}
