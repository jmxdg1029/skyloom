import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createBoarEffects } from './boar-effects.js';
import glb from '../dist/boar.glb';
import refUrl from './reference.webp';

const $ = (s) => document.querySelector(s);
$('#ref img').src = refUrl;
const stage = $('#stage'), renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
// three.js default output (no tone mapping), so colours here match a game that leaves it at the default
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100), ctl = new OrbitControls(cam, renderer.domElement);
ctl.enableDamping = true; ctl.minDistance = 2.5; ctl.maxDistance = 22; ctl.maxPolarAngle = 1.62;

// daylight close to the artwork: warm sun from the upper right, blue sky fill
scene.background = new THREE.Color(0xa9bfd8); scene.fog = new THREE.Fog(0xa9bfd8, 16, 46);
scene.add(new THREE.HemisphereLight(0xdbe2f4, 0x8a8078, 1.9));
const sun = new THREE.DirectionalLight(0xffeeda, 2.5); sun.position.set(5, 8, 4.5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.035; sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 20 }); scene.add(sun);
const rim = new THREE.DirectionalLight(0xc9d4f2, 1.2); rim.position.set(-5, 4, -5); scene.add(rim);
const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9b8862, roughness: 1 }));
ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(60, 60, 0x6d5f45, 0x857452); grid.position.y = 0.002; grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);

const VIEWS = { art: [[3.95, 0.85, 4.9], [0.12, 1.3, 0]], front: [[0, 1.4, 8.6], [0, 1.3, 0]], side: [[9, 1.6, 0], [0, 1.3, 0]], back: [[-4.5, 2.6, -7.5], [0, 1.3, 0]], face: [[0.9, 1.15, 4.6], [0, 1.1, 1.4]], game: [[5, 6.5, 8.5], [0, 1, 0]] };
const view = (n) => { const [p, t] = VIEWS[n]; const k = Math.max(1, 1.25 / cam.aspect); ctl.target.set(...t); cam.position.set(...t).lerp(new THREE.Vector3(...p), k); ctl.update(); };

const buf = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
new GLTFLoader().parse(buf, '', (g) => {
  const boar = g.scene; let tris = 0; const mats = new Set();
  boar.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; tris += o.geometry.index.count / 3; mats.add(o.material); } });
  scene.add(boar);
  const mixer = new THREE.AnimationMixer(boar), acts = Object.fromEntries(g.animations.map((c) => [c.name, mixer.clipAction(c)])); let cur, speed = 0;
  const play = (n) => { const nx = acts[n]; if (nx !== cur) { nx.reset().fadeIn(0.2).play(); cur?.fadeOut(0.2); cur = nx; } speed = g.animations.find((c) => c.name === n).userData.groundSpeed || 0; mark('#clips', n); };
  const mark = (s, n) => document.querySelectorAll(s + ' button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === n));
  const buttons = (s, names, fn) => names.forEach(([v, label]) => { const b = document.createElement('button'); b.textContent = label; b.dataset.v = v; b.onclick = () => fn(v); $(s).append(b); });
  buttons('#clips', Object.keys(acts).map((n) => [n, n]), play);
  buttons('#views', [['art', 'Match art'], ['front', 'Front'], ['side', 'Side'], ['back', 'Back'], ['face', 'Face'], ['game', 'Game camera']], (v) => { spin.checked = false; if (v === 'art') play('Threat'); view(v); });
  // the shake respects a reduced-motion setting; dust and debris still play
  const fx = createBoarEffects({ scene, boar, clips: g.animations, shake: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1 });
  $('#fx').onchange = (e) => { fx.enabled = e.target.checked; };
  const spin = $('#spin'), wire = $('#wire'), rf = $('#showref');
  wire.onchange = () => mats.forEach((m) => (m.wireframe = wire.checked));
  rf.onchange = () => { document.body.classList.toggle('noref', !rf.checked); resize(); };
  $('#stats').textContent = `${Math.round(tris / 1000)}k triangles · ${mats.size} materials · ${(buf.byteLength / 1e6).toFixed(1)} MB`;
  play('Threat'); view('art');
  let last = performance.now();
  const frame = (dt) => { mixer.update(dt); grid.position.z = (grid.position.z - speed * dt) % 1; ctl.autoRotate = spin.checked; ctl.update();
    fx.update(dt, cur); cam.position.add(fx.shakeOffset); renderer.render(scene, cam); cam.position.sub(fx.shakeOffset); };
  renderer.setAnimationLoop(() => { const now = performance.now(); frame(Math.min((now - last) / 1000, 0.05)); last = now; });
  // hook used for checking poses at an exact time
  window.review = { fx, seek(n, t) { renderer.setAnimationLoop(null); mixer.stopAllAction(); cur = null; play(n); acts[n].stopFading().setEffectiveWeight(1); fx.clear(); for (let i = 0; i < Math.round(t * 60); i++) frame(1 / 60); }, view, play, cam, ctl, boar, still(n, t) { renderer.setAnimationLoop(null); mixer.stopAllAction(); cur = null; play(n); acts[n].stopFading().setEffectiveWeight(1); acts[n].time = t; mixer.update(0); boar.updateMatrixWorld(true); renderer.render(scene, cam); } };
}, (e) => { $('#stats').textContent = 'Model failed to load: ' + e.message; });

function resize() { const r = stage.getBoundingClientRect(); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(r.width, r.height); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage); resize();
