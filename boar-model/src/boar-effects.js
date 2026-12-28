// Impact effects for the boar's Attack clip: ground shake, dust, flying debris, shock ring and ground cracks.
// Nothing here depends on the review page. In a game loop:
//   const fx = createBoarEffects({ scene, boar, clips: gltf.animations });
//   mixer.update(dt); fx.update(dt, currentAction);
//   camera.position.add(fx.shakeOffset); renderer.render(scene, camera); camera.position.sub(fx.shakeOffset);
import * as THREE from 'three';

const rand = (a, b) => a + (b - a) * Math.random();
const DUST = 220, ROCKS = 70, GRAVITY = 13;

export function createBoarEffects({ scene, boar, clips, shake = 1, dustColor = 0xd8c6a2, dirtColor = 0x5f4a33 }) {
  const group = new THREE.Group(); group.name = 'BoarEffects'; scene.add(group);
  const events = clips.find((c) => c.name === 'Attack')?.userData.events ?? { slam: 0.61, rip: 0.83 };

  // --- dust: soft camera-facing puffs ---
  const dust = Array.from({ length: DUST }, () => ({ life: 0 })), dg = new THREE.BufferGeometry();
  const A = { position: 3, aLook: 4, aTint: 1 }; // aLook = size, opacity, spin, seed
  for (const k in A) dg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(DUST * A[k]), A[k]).setUsage(THREE.DynamicDrawUsage));
  const dm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uScale: { value: 500 }, uLight: { value: new THREE.Color(dustColor) }, uDark: { value: new THREE.Color(dirtColor) } },
    vertexShader: `attribute vec4 aLook; attribute float aTint; varying vec4 vLook; varying float vTint; uniform float uScale;
      void main(){ vLook=aLook; vTint=aTint; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(aLook.x*uScale/-m.z, 512.); }`,
    fragmentShader: `varying vec4 vLook; varying float vTint; uniform vec3 uLight,uDark;
      float puff(vec2 p,vec2 c,float r){ return smoothstep(r,r*.25,length(p-c)); }
      void main(){ vec2 p=gl_PointCoord*2.-1.; float up=-p.y; float c=cos(vLook.z),s=sin(vLook.z); p=mat2(c,-s,s,c)*p; float k=vLook.w;
        float a=max(max(puff(p,vec2(.0,.0),.72),puff(p,vec2(.34+.1*k,.2),.55)),max(puff(p,vec2(-.32,.26-.2*k),.55),puff(p,vec2(.05,-.38),.52)));
        a*=smoothstep(1.,.7,length(p))*vLook.y; if(a<.004) discard;
        vec3 col=mix(uDark,uLight,clamp(vTint+up*.22,0.,1.)); gl_FragColor=vec4(col,a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(dg, dm); points.frustumCulled = false; points.renderOrder = 3; group.add(points);
  const size = new THREE.Vector2(); points.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(size); dm.uniforms.uScale.value = size.y * cam.projectionMatrix.elements[5] * 0.5; };

  // --- debris: chunky dirt and stone that tumble and bounce ---
  const rg = new THREE.DodecahedronGeometry(1, 0), rp = rg.attributes.position; // same nudge for shared corners keeps chunks closed
  for (let i = 0; i < rp.count; i++) { const k = 1 + 0.28 * Math.sin(rp.getX(i) * 9.1 + rp.getY(i) * 5.3 + rp.getZ(i) * 7.7); rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * 0.8, rp.getZ(i) * k); }
  rg.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), ROCKS); rocks.castShadow = true; rocks.frustumCulled = false; group.add(rocks);
  const chunk = Array.from({ length: ROCKS }, (_, i) => { rocks.setColorAt(i, new THREE.Color([dirtColor, 0x7a624a, 0x857c76][i % 3])); return { life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: 0 }; });

  // --- flat ground marks ---
  const flat = (frag, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -order * 2, polygonOffsetUnits: -order * 2, uniforms: { t: { value: 0 }, seed: { value: 0 }, col: { value: new THREE.Color(order > 1 ? dustColor : 0x241a12) } }, vertexShader: 'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: frag })); m.renderOrder = order; m.visible = false; group.add(m); return m; };
  const ring = flat(`varying vec2 p; uniform float t,seed; uniform vec3 col; void main(){ float r=length(p), e=1.-pow(1.-t,3.), a=atan(p.y,p.x); float w=.06+.1*t; float n=.7+.3*sin(a*9.+seed)*sin(a*5.-seed);
    float k=smoothstep(w,0.,abs(r-e*.88))*n*(1.-t)*.75; gl_FragColor=vec4(col*1.15,k);
    #include <colorspace_fragment>
    }`, 2);
  const cracks = [0, 1].map(() => flat(`varying vec2 p; uniform float t,seed; uniform vec3 col; float h(float n){ return fract(sin(n*91.7+seed)*4375.5); }
    void main(){ float r=length(p), a=atan(p.y,p.x), k=0.; for(int i=0;i<9;i++){ float f=float(i), reach=.45+.5*h(f+3.); float dir=6.2832*(f+.7*h(f))/9.-3.1416;
      float bend=dir+.16*sin(r*11.+f*4.)+.08*sin(r*27.+f*9.); float d=abs(atan(sin(a-bend),cos(a-bend)))*r; k=max(k,smoothstep(.06*(1.-r/reach)+.014,.0,d)*step(r,reach*min(1.,t*16.))); }
      k=max(k,smoothstep(.2,.02,r)*.75); gl_FragColor=vec4(col,k*.85*smoothstep(1.,.55,t));
    #include <colorspace_fragment>
    }`, 1));
  const marks = [[ring, 0.6], ...cracks.map((c) => [c, 2.2])].map(([mesh, dur]) => ({ mesh, dur, age: dur }));
  const mark = (m, at, radius) => { m.age = 0; m.mesh.visible = true; m.mesh.position.copy(at); m.mesh.position.y += 0.012; m.mesh.scale.setScalar(radius); m.mesh.material.uniforms.seed.value = rand(0, 9); };

  let dn = 0, rn = 0, trauma = 0, clock = 0, prev = 0, prevAction = null, unit = 1, floor = 0;
  const puff = (p, v, s, life, tint, alpha) => { Object.assign(dust[dn++ % DUST], { p: p.clone(), v, s, life, max: life, tint, alpha, r: rand(0, 6.3), w: rand(-0.8, 0.8), k: Math.random() }); };
  const rock = (p, v, s) => { const c = chunk[rn++ % ROCKS]; c.life = rand(1.3, 2); c.p.copy(p); c.v.copy(v); c.s = s; c.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); };
  const dirIn = new THREE.Vector3(), world = new THREE.Quaternion(), tmp = new THREE.Vector3();
  const heading = (x, y, z) => dirIn.set(x, y, z).applyQuaternion(boar.getWorldQuaternion(world)).multiplyScalar(unit).clone();
  const begin = () => { boar.updateWorldMatrix(true, true); unit = boar.getWorldScale(tmp).y; floor = boar.getWorldPosition(tmp).y; };

  const fx = {
    enabled: true, shake, events, shakeOffset: new THREE.Vector3(),
    slam() { // forehooves hit the ground
      begin(); trauma = 1; const mid = new THREE.Vector3();
      ['L', 'R'].forEach((s, i) => { const at = boar.getObjectByName('foreHoof' + s).getWorldPosition(new THREE.Vector3()); at.y = floor; mid.addScaledVector(at, 0.5); mark(marks[1 + i], at, 1.25 * unit);
        for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2 + rand(-0.1, 0.1), sp = rand(1.4, 3.4); puff(at.clone().add(heading(Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3)), heading(Math.cos(a) * sp, rand(0.2, 1.1), Math.sin(a) * sp), rand(0.4, 0.85) * unit, rand(0.6, 1.15), rand(0.6, 0.95), 0.6); }
        for (let k = 0; k < 9; k++) { const a = rand(0, 6.3), sp = rand(1, 2.8); rock(at, heading(Math.cos(a) * sp, rand(2.4, 5), Math.sin(a) * sp), rand(0.035, 0.09) * unit); } });
      mark(marks[0], mid, 3.6 * unit);
    },
    rip() { // tusks tear a spray of earth up and forward
      begin(); trauma = Math.max(trauma, 0.75); const at = boar.localToWorld(new THREE.Vector3(0, 0, 2.1));
      for (let k = 0; k < 44; k++) { const up = rand(1.6, 6.4); puff(at.clone().add(heading(rand(-0.75, 0.75), 0.08, rand(-0.3, 0.35))), heading(rand(-1.1, 1.1), up, rand(0.2, 2.2)), rand(0.28, 0.72) * unit, rand(0.55, 1.15), rand(0.15, 0.8), 0.55); }
      for (let k = 0; k < 34; k++) rock(at.clone().add(heading(rand(-0.8, 0.8), 0.05, rand(-0.2, 0.3))), heading(rand(-2, 2), rand(3.4, 7.6), rand(0.3, 3.4)), rand(0.035, 0.125) * unit);
    },
    clear() { trauma = 0; prev = 0; prevAction = null; dust.forEach((d) => (d.life = 0)); chunk.forEach((c) => (c.life = 0)); marks.forEach((m) => { m.age = m.dur; m.mesh.visible = false; }); },
    update(dt, action) {
      clock += dt; const on = action?.getClip().name === 'Attack';
      if (on) { const now = action.time; if (action !== prevAction) prev = 0; for (const n of ['slam', 'rip']) { const e = events[n]; if (now >= prev ? prev < e && now >= e : now >= e || prev < e) if (fx.enabled) fx[n](); } prev = now; }
      prevAction = on ? action : null;

      dust.forEach((d, i) => { const L = dg.attributes.aLook, P = dg.attributes.position; if (d.life <= 0) { L.setXYZW(i, 0, 0, 0, 0); return; }
        d.life -= dt; const age = 1 - Math.max(d.life, 0) / d.max, drag = Math.exp(-3.2 * dt); d.v.multiplyScalar(drag); d.v.y -= 0.9 * unit * dt; d.p.addScaledVector(d.v, dt); d.p.y = Math.max(d.p.y, floor + d.s * (1 + 1.9 * Math.sqrt(age)) * 0.3); d.r += d.w * dt;
        P.setXYZ(i, d.p.x, d.p.y, d.p.z); L.setXYZW(i, d.s * (1 + 1.9 * Math.sqrt(age)), d.alpha * Math.min(1, age * 14) * (1 - age) ** 1.3, d.r, d.k); dg.attributes.aTint.setX(i, d.tint); });
      for (const k in A) dg.attributes[k].needsUpdate = true;

      const M = new THREE.Matrix4(), S = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion();
      chunk.forEach((c, i) => { if (c.life > 0) { c.life -= dt; c.v.y -= GRAVITY * unit * dt; c.p.addScaledVector(c.v, dt); c.q.premultiply(Q.setFromEuler(E.set(c.w.x * dt, c.w.y * dt, c.w.z * dt)));
        if (c.p.y < floor + c.s * 0.6 && c.v.y < 0) { c.p.y = floor + c.s * 0.6; c.v.y *= Math.abs(c.v.y) > 0.8 * unit ? -0.32 : 0; c.v.x *= 0.55; c.v.z *= 0.55; c.w.multiplyScalar(0.45); } }
        rocks.setMatrixAt(i, M.compose(c.p, c.q, S.setScalar(c.life > 0 ? c.s * Math.min(1, c.life * 4) : 0))); });
      rocks.instanceMatrix.needsUpdate = true;

      for (const m of marks) { m.age = Math.min(m.dur, m.age + dt); m.mesh.visible = m.age < m.dur; m.mesh.material.uniforms.t.value = m.age / m.dur; }
      trauma = Math.max(0, trauma - dt * 1.9); const j = trauma * trauma * 0.17 * unit * fx.shake, n = (f, o) => Math.sin(clock * f + o) * 0.6 + Math.sin(clock * f * 1.7 + o * 3) * 0.4;
      fx.shakeOffset.set(n(61, 1) * j, n(73, 2) * j * 1.3, n(57, 4) * j * 0.6);
    },
    dispose() { scene.remove(group); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); rocks.dispose(); },
  };
  return fx;
}
