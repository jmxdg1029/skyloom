// Spinning diamonds above everyone's head: green for townspeople, traders and companions, red for enemies and whoever you are duelling.
// All of them are one instanced mesh, so a full plaza costs a single draw call. Sizes and heights are in metres.
(() => {
const GREEN = [.1, .78, .22], RED = [.73, .03, .07], W = .08, HT = .11, HB = .25, MAX = 200, TOPS = { warlord: 5.35, ox: 5.35, horns: 7.2, crown: 6.9 }; // how tall each guardian stands
const HEADS = { boar: 2.1, wolf: 2.04, lizard: 2.25, bones: 2.22 }, PERSON = 1.78; // top of the head above the feet. A guard's helmet adds a little
let crown, T, mesh, pos, tint, v, was = 0; const mem = new WeakMap();
const VS = `attribute vec4 spot; attribute vec4 tint; attribute vec3 fn; varying vec3 n, c; varying float g;
void main() {
  if (projectionMatrix[3][3] > .5 || spot.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } // the map's photo from above leaves them out
  float s = sin(tint.w), k = cos(tint.w); mat3 r = mat3(k, 0., -s, 0., 1., 0., s, 0., k);
  vec3 w = spot.xyz + r * position * spot.w; n = r * fn; c = tint.rgb; g = position.y > 0. ? position.y / ${HT.toFixed(3)} : -position.y / ${HB.toFixed(3)}; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`, FS = `varying vec3 n, c; varying float g;
void main() { float l = .5 + .5 * dot(normalize(n), normalize(vec3(.5, .62, .6))); gl_FragColor = vec4(mix(c, vec3(.96) + c * .04, pow(clamp(g, 0., 1.), 1.7) * .82) * mix(.8, 1.12, l), 1.); } // strong colour across the widest part, fading to nearly white at both tips
`;
// Quest givers share two camera-facing icons. Keep depth testing so walls hide them.
const questIcons = [];
let questMaterials;
const questSymbol = (npc, save) => {
  if (!npc || !save) return '';
  const q = save.gear?.q || {};
  const step = CITY.tutorialStep(save);
  switch (npc.id) {
    case 'linnet': return ['guide','inventory'].includes(step) && !q.inventory ? '!' : '';
    case 'osric': return step === 'inn' && !q.inn ? '!' : '';
    case 'nan': return step === 'loaf' && !q.loaf ? '!' : '';
    case 'pell': return q.loaf === 1 ? '?' : '';
    case 'aldric':
      if (step !== 'boar' && step !== 'lord') return '';
      if (q.boar === undefined) return '!';
      if (q.boar >= 0) return save.kills[0] - q.boar >= 5 ? '?' : '';
      return !q.lord && save.open >= 1 ? '?' : '';
    default: return '';
  }
};
const questMaterial = symbol => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  // Draw the condensed glyphs on the same grid as the frame to keep their
  // square corners and stroke weights independent of installed fonts.
  const badge = new Path2D();
  badge.rect(28, 10, 72, 9);
  badge.rect(28, 19, 9, 52);
  badge.rect(91, 19, 9, 52);
  badge.rect(42, 76, 44, 9);
  badge.moveTo(42, 91);
  badge.lineTo(86, 91);
  badge.lineTo(64, 121);
  badge.closePath();
  if (symbol === '!') {
    badge.rect(59, 26, 10, 30);
  } else {
    badge.addPath(new Path2D('M48 37 V29 L51 26 H77 L80 29 V47 L77 50 H68 V56 H60 V43 H72 V33 H56 V37 Z'));
  }
  badge.rect(59, 61, 10, 10);
  ctx.shadowColor = 'rgba(12,17,25,.95)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#543905';
  ctx.stroke(badge);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#ffdf19';
  ctx.fill(badge);
  return new T.SpriteMaterial({ map: new T.CanvasTexture(canvas), depthWrite: false, toneMapped: false, fog: false });
};
const init = k => {
  T = k.T;
  questMaterials = { '!': questMaterial('!'), '?': questMaterial('?') };
  crown = new T.Vector3(); v = new T.Vector3(); const p = [], fn = [], ring = [[W, 0], [0, W], [-W, 0], [0, -W]];
  for (let i = 0; i < 4; i++) [1, -1].forEach(u => { // eight facets
    const a = ring[i], b = ring[(i + 1) % 4], t = [[0, u > 0 ? HT : -HB, 0], [a[0], 0, a[1]], [b[0], 0, b[1]]]; if (u > 0) t.reverse();
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(x, z), H = u > 0 ? HT : HB, q = Math.hypot(H, l); t.forEach(c => { p.push(...c); fn.push(x / l * H / q, u * l / q, z / l * H / q); });
  });
  const g = new T.InstancedBufferGeometry(), at = (n, a) => g.setAttribute(n, new T.Float32BufferAttribute(a, 3)); at('position', p); at('fn', fn);
  pos = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); tint = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); [pos, tint].forEach(a => a.setUsage(T.DynamicDrawUsage)); g.setAttribute('spot', pos); g.setAttribute('tint', tint); g.instanceCount = 0;
  mesh = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, toneMapped: false, side: T.DoubleSide })); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; k.scene.add(mesh);
};
const seen = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
// top of the head, in the character's own space
const head = (c, foe) => foe && !c.duel && !c.foe ? c.boss ? TOPS[c.B.top] || c.tall : HEADS[c.k] || c.tall : PERSON + (c.name === 'Guard' ? .1 : 0);
// where the diamond's lower tip goes: just over the head, or resting on the name or health bar while one shows. Both are pulled down close to the head too
const lift = (c, foe) => {
  let h = head(c, foe);
  const scale = c.g.scale.y || 1;
  if (!foe && c.markerHead) {
    // The chin follows hip height, seated poses, leaning and child scale.
    c.markerHead.updateWorldMatrix(true,false);
    crown.set(0,.27 + (c.name === 'Guard' ? .10 : 0),0).applyMatrix4(c.markerHead.matrixWorld);
    h = (crown.y-v.y)/scale;
    v.x=crown.x; v.z=crown.z;
  }
  if (c.bar && c.bar.b.visible) c.bar.b.position.y = h + .14;
  if (c.tag && c.tag.visible) { const k = c.tag.scale.y / .3375; c.tag.position.y = h + .05 + .15 * k; return (c.tag.position.y + .12 * k + (foe ? 0 : .065)) * scale; }
  return (c.bar && c.bar.b.visible ? h + .27 : h + (foe ? .08 : .145)) * (foe ? (c.small || 1) : scale);
};
const tick = o => { // o: time, cam, folk, npcs, party, foes, tam, talking, cine
  if (!mesh) return;
  let used = 0;
  const showQuest = (symbol, x, y, z, d, far = 44) => {
    if (!o.cam.isPerspectiveCamera || d >= far) return;
    let icon = questIcons[used++];
    if (!icon) {
      icon = new T.Sprite(questMaterials[symbol]);
      questIcons.push(icon);
      o.scene.add(icon);
    }
    icon.material = questMaterials[symbol];
    icon.visible = true;
    const size = Math.max(.64, d * .082) * Math.min(1, (far - d) / 4);
    icon.scale.setScalar(size);
    icon.position.set(x, y + size * .5 + .035 * Math.sin(o.time * 3), z);
  };
  for (const icon of questIcons) icon.visible = false;
  const dt = Math.min(.1, Math.max(0, o.time - was)), cp = o.cam.position; was = o.time; let n = 0; mesh.visible = !o.cine; if (o.cine) return;
  const put = (c, foe, on) => {
    const symbol = !foe && questSymbol(c?.npc, o.save);
    if (!symbol && !foe && c && (c.entityType === 'NPC Player' || c.cityWeapon || c.d?.weapon || c.d?.kit?.sword || /Adventurer|Veteran/.test(c.tagN || c.role || ''))) return;
    if (n >= MAX || !c || !c.g || !seen(c.g)) return; const p = c.g.position; if (c.g.parent && c.g.parent !== o.scene && c.deep) c.g.getWorldPosition(v); else { v.x = p.x; v.y = p.y; v.z = p.z; }
    const d = Math.hypot(v.x - cp.x, v.z - cp.z, v.y + 2 - cp.y), far = foe ? c.boss ? 90 : 50 : 34; if (d > far) return;
    const y = lift(c, foe); let m = mem.get(c); if (!m) mem.set(c, m = { y, s: on ? 1 : 0, a: n * 1.7 }); const k = Math.min(1, dt * 9); m.y += (y - m.y) * k; if (!foe) m.y = Math.max(m.y,y-.015); m.s += ((on ? 1 : 0) - m.s) * Math.min(1, dt * 12); if (m.s < .02) return;
    if (symbol) {
      if (!on || !o.cam.isPerspectiveCamera) return;
      const clearance = c.npc.id === 'aldric' ? .48 : .17;
      showQuest(symbol, v.x, v.y + m.y + clearance, v.z, d, far);
      return;
    }
    const near = Math.min(1, Math.max(0, (d - .5) / 1.2)), s = m.s * near * Math.min(1, (far - d) / 6) * Math.min(1.35, Math.max(1, d / 14)) * (c.boss ? 3.2 : foe ? 1.15 : .35 * (c.small || 1)), i = n++ * 4, q = foe ? RED : GREEN;
    pos.array[i] = v.x; pos.array[i + 1] = v.y + m.y + HB * s + Math.sin(o.time * 2.2 + m.a) * .02 * s; pos.array[i + 2] = v.z; pos.array[i + 3] = s; tint.array[i] = q[0]; tint.array[i + 1] = q[1]; tint.array[i + 2] = q[2]; tint.array[i + 3] = o.time * 1.7 + m.a;
  };
  const free = c => c !== o.talking && !(c.bubble && c.bubble.visible);
  o.foes.forEach(c => put(c, true, c.hp > 0)); o.party.forEach(c => put(c, false, !c.out && free(c))); o.npcs.forEach(c => put(c, false, !c.kneel && free(c))); if (o.tam) { o.tam.deep = true; put(o.tam, false, free(o.tam)); } o.folk.forEach(c => put(c, !!c.foe, c.hp !== 0 && free(c))); // red while a guard is after you
  if (o.doors) {
    for (const npc of CITY.CAST) {
      if (!npc.shop) continue;
      const symbol = questSymbol(npc, o.save);
      const destination = npc.id === 'perrin' && CITY.tutorialStep(o.save) === 'gear'
        || npc.id === 'osric' && CITY.tutorialStep(o.save) === 'inn';
      if (!symbol && !destination) continue;
      const door = INDOORS.doorOf(npc.shop);
      const x = door.x + Math.sin(door.ry) * -.45;
      const z = door.z + Math.cos(door.ry) * -.45;
      const y = CITY.height(x, z) + 1.35;
      showQuest(symbol || '!', x, y, z, Math.hypot(x - cp.x, y - cp.y, z - cp.z));
    }
  }
  mesh.geometry.instanceCount = n; pos.needsUpdate = tint.needsUpdate = true;
};
const lockAt = e => (e.boss && !e.duel && TOPS[e.B.top] || e.tall || 2) * .55; // the lock-on sign sits on the body, so it never covers the diamond
const questImage = symbol => questMaterials[symbol].map.image;
window.MARKERS = { init, tick, questImage, questSymbol, lift: lockAt, get count() { return mesh ? mesh.geometry.instanceCount : 0; } };
})();
