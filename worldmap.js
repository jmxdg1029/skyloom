'use strict';
/* The full map (M, or a tap on the corner map) and the shop and quest icons on both maps.
   game.js passes in what it knows through init(). The city's own places come from CITY.marks(). */
window.SKYMAP = (() => {
const $ = id => document.getElementById(id), TAU = Math.PI * 2; let K = null;
const svg = d => new Path2D(d);
// glyphs are drawn in a box from -10 to 10
const GLYPH = {
  sword: svg('M7.500-8.500 8.500-7.500 7.500-4-1 4.500-4.500 1 4-7.500ZM-5.700.8-.8 5.700-2.200 7.100-3.700 5.600-6.400 8.300-8.300 6.400-5.600 3.700-7.100 2.200Z'),
  shield: svg('M0-8.500 7.500-6V0C7.500 4.500 4 7.300 0 9-4 7.300-7.500 4.500-7.500 0V-6Z'),
  coat: svg('M-3-8Q0-5 3-8L9-4.500 7 .5 4.800-.6V8.500H-4.800V-.6L-7 .5-9-4.500Z'),
  anvil: svg('M-9-5.500H8.500V-3Q4-2.500 3 1V3H6V7H-6V3H-3V1Q-3.500-1-6-1.500-9-2-9-5.500Z'),
  flask: svg('M-3-8.500H3V-6.500H2V-2.500L7 5Q8 8 5 8H-5Q-8 8-7 5L-2-2.500V-6.500H-3Z'),
  bread: svg('M-9 1Q-9-5.500 0-5.500 9-5.500 9 1 9 2.500 7.500 2.500V6H-7.500V2.500Q-9 2.500-9 1Z'),
  mug: svg('M-7-6H4V-4H6.500Q9-4 9-1.500V1.500Q9 4 6.500 4H4V7H-7ZM4-1.800V1.800H6.200Q6.800 1.800 6.800 1.200V-1.200Q6.800-1.800 6.200-1.800Z'),
  tent: svg('M0-8 9-1.500H7.500V7H2.500V1.500H-2.500V7H-7.500V-1.500H-9Z'),
  gate: svg('M-8 8V-1Q-8-8 0-8 8-8 8-1V8H4V-1Q4-4 0-4-4-4-4-1V8Z'),
  way: svg('M-3.500-9H3.500V-7H5.500V-4.500H3.500V4.500H5.500V6.500H7V9H-7V6.500H-5.500V4.500H-3.500V-4.500H-5.500V-7H-3.500ZM-1-3V-1H1V-3ZM-1 .8V2.800H1V.8Z'),
  duel: svg('M-8-8-5-7 8 6 6 8-7-5ZM8-8 7-5-6 8-8 6 5-7Z'),
  boss: svg('M0-8.500Q8-8.500 8-1.500 8 2 5 3.500V7.500H-5V3.500Q-8 2-8-1.500-8-8.500 0-8.500ZM-5-1.500A2 2 0 1 0-1-1.500 2 2 0 1 0-5-1.500ZM1-1.500A2 2 0 1 0 5-1.500 2 2 0 1 0 1-1.500Z'),
  clock: svg('M0-9 4-4.500V8.500H-4V-4.500ZM-1.700-2A1.700 1.700 0 1 0 1.700-2 1.700 1.700 0 1 0-1.700-2Z'),
  church: svg('M-1-9H1V-7H3V-5H1V-3L4 0H8V8H2V4H-2V8H-8V0H-4L-1-3V-5H-3V-7H-1Z'),
  tower: svg('M-6-9H-3.500V-7H-1.200V-9H1.200V-7H3.500V-9H6V-3.500L4.500-2V8.500H1.800V4.500Q1.800 2.600 0 2.600-1.800 2.600-1.800 4.500V8.500H-4.500V-2L-6-3.500Z'),
  ruin: svg('M-8.500 8.500V-3H-6.500V-6H-4V-8.500H-1.500V8.500ZM1.500 8.500V2H4V-1H6.500V-3.500H8.500V8.500Z'),
  house: svg('M0-8.500 9-.5H6.500V8H2V2.500H-2V8H-6.500V-.5H-9Z'),
  circle: svg('M-8.500 8V-1L-7-3-4.500-2V8ZM-2.500 6V-6L0-8.500 2.500-6V6ZM4.500 8V-3L6.500-4 8.500-1V8Z'),
  boat: svg('M-1-9H1V1H8.500L6 6.500H-6L-8.500 1H-1Z'),
  tree: svg('M0-9 6-1H3.500L7.500 5H1.500V8.500H-1.500V5H-7.500L-3.500-1H-6Z'),
  help: svg('M-1.800-8H1.800V-4.400H-1.800ZM-3-2H1.800V5H3.500V8H-3.500V5H-1.800V1H-3Z'),
};
const TONE = { shop: ['#123a63', '#ffd45a'], place: ['#123a63', '#e8f5ff'], gate: ['#0e5136', '#b5ffd0'], boss: ['#5e1018', '#ffd9d6'], duel: ['#6b3a12', '#ffe2c2'], way: ['#4a2a86', '#e6d2ff'] };
const badge = (c, x, y, r, q) => {
  const active = q === 'active';
  const radius = r * 1.16;
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.arc(0, 0, radius, 0, TAU);
  c.fillStyle = '#192636';
  c.fill();
  c.lineWidth = Math.max(1, r * .12);
  c.strokeStyle = '#ffde32';
  c.stroke();
  if (active) {
    c.rotate(Math.PI / 4);
    c.fillStyle = '#ffde32';
    c.fillRect(-r * .48, -r * .48, r * .96, r * .96);
  } else {
    const image = MARKERS.questImage(q === 'ready' ? '?' : '!');
    c.drawImage(image, -radius, -radius, radius * 2, radius * 2);
  }
  c.restore();
};
const icon = (c, m, x, y, r, sel) => { // m.icon picks the glyph; a person who only has a quest is just the quest sign
  if (!m.icon) return badge(c, x, y, r * .95, m.quest);
  const [bg, fg] = TONE[m.tone] || TONE.place; c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = bg; c.fill(); c.lineWidth = r * (sel ? .26 : .15); c.strokeStyle = sel ? '#fff' : fg; c.stroke(); c.scale(r * .066, r * .066); c.fillStyle = fg; c.fill(GLYPH[m.icon], 'evenodd'); c.restore();
  if (m.quest) badge(c, x + r * .78, y - r * .78, r * .78, m.quest);
};
// moves crowded icons apart a little so each one can be read
const spread = (l, gap) => { for (let n = 0; n < 12; n++) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; let x = b.px - a.px, y = b.py - a.py, d = Math.hypot(x, y); if (d >= gap) continue; if (d < .01) { x = 1; y = 0; d = 1; } const k = (gap - d) / 2 / d; a.px -= x * k; a.py -= y * k; b.px += x * k; b.py += y * k; } return l; };

/* ---------- What is on the map ---------- */
const isle = () => {
  const S = K.S, I = K.ISLES[S.isle], open = S.open > S.isle, shut = K.sealed(), when = `Its chamber opens at level ${I.boss.entry}. You are level ${S.lvl}`, jobs = K.CITY ? K.CITY.jobs(S) : [], tam = { id: 'tam', icon: 'tent', tone: 'shop', group: 'Shops', name: "Tam's stall", sub: 'Rest, tonics and travel', x: K.CAMP.x + 6, z: K.CAMP.z - 4 }, l = K.joined() ? [] : [tam]; // floor 1 has no camp
  const at = K.cave ? K.ARENA : K.MOUTH, lord = { id: 'boss', icon: open ? 'gate' : 'boss', tone: open ? 'gate' : 'boss', x: at.x, z: at.z, group: 'Quests' }, where = K.cave ? '' : ' In the hidden cave';
  if (open) Object.assign(lord, { name: S.isle < 3 ? 'Thread to ' + K.ISLES[S.isle + 1].name : 'The last thread home', sub: 'The way onward is open.' + where, quest: 'active' }); else Object.assign(lord, { name: I.boss.name, sub: `Level ${I.boss.lvl} guardian. ` + (shut ? when : 'Its chamber is open') + '.' + where, quest: 'active' });
  if (!K.found()) { delete lord.x; Object.assign(lord, { id: 'find', name: `Find the cave of ${I.boss.name}`, sub: K.CAVES.clue + (shut ? '. ' + when : '') }); } // not on the map until you have found it
  if (K.found() || K.cave || !K.joined() || ['lord','done'].includes(K.CITY.tutorialStep(S))) l.push(lord);
  jobs.forEach(j => { if (j.state === 'ready') { tam.quest = 'active'; tam.sub = `${j.name} done. Tam can take you back to ${j.who}`; if (K.joined()) { delete tam.quest; tam.sub = 'Rest, tonics and travel'; } } else if (S.isle === 0 && j.id === 'boar' && !K.joined()) l.push({ id: 'job', quest: 'active', group: 'Quests', name: j.name, sub: j.text + '. They are the red dots' }); });
  K.npcs.forEach((n, i) => l.push({ id: 'npc' + i, icon: 'duel', tone: 'duel', group: 'Fighters', name: n.name, sub: 'Win a duel and they can join you', x: n.x, z: n.z })); return l;
};
const exit = () => ({ id: 'exit', icon: 'gate', tone: 'gate', group: 'Exits', name: 'Way out', sub: 'Back to ' + K.ISLES[K.S.isle].name, x: 0, z: K.CAVES.CAVE_Z + 4 });
const marks = () => { if (K.cave) return isle().filter(m => m.id === 'boss').concat(exit()); const l = K.joined() ? K.CITY.marks(K.S).concat(isle()) : isle(); WILDS.sights(K.S).forEach(q => l.push(q)); K.stones.forEach(w => l.push({ id: 'way' + w.id, icon: 'way', tone: 'way', group: 'Waystones', name: (w.id === 'town' ? K.CITY.NAME : w.id >= 10 ? 'Far ' + K.ISLES[w.id - 10].name : K.ISLES[w.id].name) + ' waystone', sub: w.lit ? 'Unlocked. Teleport to others from here' : 'Click it to unlock', x: w.x, z: w.z })); return l; };
const arrow = (c, x, y, face, r) => { c.save(); c.translate(x, y); c.rotate(-face + Math.PI); c.fillStyle = '#fff'; c.strokeStyle = '#17383d'; c.lineWidth = r * .22; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * .68, r * .75); c.lineTo(0, r * .4); c.lineTo(-r * .68, r * .75); c.closePath(); c.stroke(); c.fill(); c.restore(); };

/* ---------- Corner map: icons inside its circle; quests beyond it wait on the rim ---------- */
// the land under the corner map, always centered on you
const landPath = c => { const F = K.F; c.beginPath(); for (let a = 0; a < 6.29; a += .08) c.lineTo(F.x + Math.cos(a) * K.edge(a), F.z + Math.sin(a) * K.edge(a)); c.closePath(); };
// Only the terrain is static. Cache a padded patch around the player and
// redraw icons, enemies and town details independently as the camera moves.
const radar = {};
const paintRadar = (P,s) => {
  if (!radar.canvas) {
    radar.canvas=document.createElement('canvas');
    radar.canvas.width=radar.canvas.height=512;
  }
  const c=radar.canvas.getContext('2d');
  radar.floor=WILDS.L;
  radar.x=P.x; radar.z=P.z;
  c.clearRect(0,0,512,512);
  c.save();
  c.translate(256,256);
  c.scale(s,s);
  c.translate(-P.x,-P.z);
  landPath(c); c.fillStyle = 'rgba(80,165,190,.34)'; c.fill(); c.strokeStyle = 'rgba(150,215,255,.85)'; c.lineWidth = 1.4; c.stroke(); c.strokeStyle = 'rgba(200,232,250,.42)'; c.lineWidth = 4.4; c.lineCap = 'round'; c.beginPath(); for (let z = K.F.z + K.ROAD[0]; z <= K.F.z + K.ROAD[1]; z += 4) c.lineTo(K.F.x + K.roadX(z), z); c.stroke(); WILDS.drawMap(c);
  c.restore();
};
const radarScale = () => K.cave ? 4.6 : 1.8;
const caveCell = 2, caveSight = 12;
const surveys = new WeakMap();
function caveSurvey(){
  const run=K.CAVES.plan.run;
  if(!run)return null;
  if(!surveys.has(run))surveys.set(run,{seen:new Set(run.seen),cell:'',dirty:true,map:null});
  return surveys.get(run);
}
const caveCellId = (x,z) => Math.floor(x/caveCell)+','+Math.floor(z/caveCell);
function surveyCave(){
  const run=K.CAVES.plan.run, survey=caveSurvey(), {x,z,y}=K.P;
  if(!survey || y<-.25)return;
  const id=caveCellId(x,z);
  if(id===survey.cell)return;
  survey.cell=id;
  const [cx,cz]=id.split(',').map(Number);
  for(let row=cz-6;row<=cz+6;row++)for(let col=cx-6;col<=cx+6;col++){
    const key=col+','+row;
    if(survey.seen.has(key))continue;
    const dx=(col+.5)*caveCell-x,dz=(row+.5)*caveCell-z,d=Math.hypot(dx,dz);
    if(d>caveSight)continue;
    const samples=Math.max(1,Math.ceil(d));
    let visible=true;
    for(let sample=1;sample<=samples;sample++){
      const fraction=sample/samples;
      if(K.CAVES.probe(x+dx*fraction,z+dz*fraction)[0]<=0){
        visible=false;
        break;
      }
    }
    if(visible){survey.seen.add(key);run.seen?.push(key);survey.dirty=dirty=true;}
  }
}
function cavePicture(){
  const survey=caveSurvey(), base=K.CAVES.picture();
  if(!survey)return base;
  if(!survey.dirty && survey.map)return survey.map;
  const map=survey.map ||= document.createElement('canvas');
  map.width=map.height=base.width;
  const c=map.getContext('2d'),n=map.width;
  c.drawImage(cloudTexture(),0,0,n,n);
  c.fillStyle='rgba(20,33,53,.64)';
  c.fillRect(0,0,n,n);
  const span=K.CAVES.SPAN, left=-span/2, top=K.CAVES.MID-span/2;
  const pixels=n/span;
  c.save();
  c.beginPath();
  for(const id of survey.seen){
    const [col,row]=id.split(',').map(Number);
    const x=Math.round((col*caveCell-left)*pixels);
    const z=Math.round((row*caveCell-top)*pixels);
    c.rect(x,z,Math.round(((col+1)*caveCell-left)*pixels)-x,Math.round(((row+1)*caveCell-top)*pixels)-z);
  }
  c.clip();
  c.clearRect(0,0,n,n);
  c.fillStyle='#101b2b';
  c.fillRect(0,0,n,n);
  c.drawImage(base,0,0);
  c.restore();
  survey.dirty=false;
  return map;
}
const ground = (c, P) => {
  const s = radarScale(), dot = (q, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(132 + (q.x - P.x) * s, 132 + (q.z - P.z) * s, r, 0, TAU); c.fill(); }; c.save(); c.translate(132, 132); c.scale(s, s); c.translate(-P.x, -P.z);
  if (K.cave) { const n = K.CAVES.SPAN; c.drawImage(cavePicture(), -n / 2, K.CAVES.MID - n / 2, n, n); }
  else {
    const r = radar;
    if (!r.canvas || r.floor !== WILDS.L || Math.abs(P.x-r.x) > 64 || Math.abs(P.z-r.z) > 64)
      paintRadar(P,s);
    c.drawImage(r.canvas,r.x-256/s,r.z-256/s,512/s,512/s);
  }
  c.restore(); if (K.joined() && !K.cave) K.CITY.drawMap(c, P);
  K.foes.forEach(e => { if (!e.boss && e.hp > 0 && !!e.den === K.cave && (!K.cave || discovered(e))) dot(e, e.patrolGuard ? 7 : 5.5, e.patrolGuard ? '#ff2442' : '#ff7466'); }); K.standing().forEach(q => { if(!K.cave || discovered(q))dot(q, 5.5, '#8cf04a'); });
};
const corner = (c, P) => {
  const town = K.inTown(), s = radarScale(), ox = P.x, oz = P.z, small = $('map').clientWidth < 120, r = small ? 21 : 17, rim = 128 - r, l = [];
  marks().forEach(m => { if ((K.cave && !discovered(m)) || m.x === undefined || (m.group === 'Places' && !m.quest)) return; let x = (m.x - ox) * s, y = (m.z - oz) * s; const d = Math.hypot(x, y), far = d > rim; if (far) { if (!m.quest || (m.quest !== 'ready' && K.joined() && !K.cave && town !== (Math.hypot(m.x, m.z) < 172))) return; x *= rim / d; y *= rim / d; } l.push({ m: far && m.icon && m.tone !== 'gate' ? { quest: m.quest } : m, px: 132 + x, py: 132 + y }); });
  spread(l, r * 1.9).sort((a,b) => Number(!!a.m.quest) - Number(!!b.m.quest)).forEach(q => { const x = q.px - 132, y = q.py - 132, d = Math.hypot(x, y); if (d > rim) { q.px = 132 + x * rim / d; q.py = 132 + y * rim / d; } icon(c, q.m, q.px, q.py, q.m.tone === 'duel' ? r * .8 : r); });
};

/* ---------- Full map ---------- */
let open = false, list = [], sel = null, view = { x: 0, z: 0, k: 1 }, fit = 1, half = 200, pic = null, hits = [], w = 0, h = 0, pr = 1; const pics = {};
let mid = { x: 0, z: 0 };
const cellSize = 10, sight = 35, townRadius = 172;
let lastCell = '', lastSave = null, dirty = false, saveIn = 0;
const cellId = (x,z) => Math.round(x/cellSize) + ',' + Math.round(z/cellSize);
function explore(dt) {
  const save = K.S, floor = save.isle, {x,z} = K.P;
  if (!Number.isFinite(x+z)) return;
  if (lastSave !== save) {
    lastCell = '';
    lastSave = save;
    dirty = false;
    saveIn = 0;
  }
  const id = cellId(x,z);
  if (K.cave) surveyCave();
  else if (lastCell !== floor + '/' + id) {
    lastCell = floor + '/' + id;
    if (!K.joined() || Math.hypot(x,z) > townRadius) {
      save.explored ??= {};
      const visited = save.explored[floor] ??= {};
      if (!visited[id]) {
        visited[id] = true;
        dirty = true;
      }
    }
  }
  saveIn -= dt;
  if (dirty && saveIn <= 0) {
    K.save();
    saveIn = 5;
    dirty = false;
  }
}
function discovered(point) {
  if (point.x === undefined) return true;
  if (K.cave) return caveSurvey()?.seen.has(caveCellId(point.x,point.z)) ?? true;
  // Reveal only the entrance icon, leaving unexplored terrain fogged.
  if (point.id === 'boss' && K.found()) return true;
  if ((K.joined() && Math.hypot(point.x,point.z) <= townRadius)) return true;
  const visited = K.S.explored?.[K.S.isle];
  if (!visited) return false;
  const x = Math.round(point.x/cellSize), z = Math.round(point.z/cellSize);
  for (let i=x-4;i<=x+4;i++) for (let j=z-4;j<=z+4;j++) {
    if (visited[i+','+j] && Math.hypot(point.x-i*cellSize,point.z-j*cellSize) <= sight) return true;
  }
  return false;
}
let mist;
function cloudTexture() {
  if (!mist) {
    mist = document.createElement('canvas');
    mist.width = mist.height = 768;
    const brush = mist.getContext('2d');
    brush.fillStyle = '#a4b6c6';
    brush.fillRect(0,0,768,768);
    let seed = 47;
    const random = () => (seed = seed*16807%2147483647)/2147483647;
    for (let i=0;i<2100;i++) {
      const x=random()*768, y=random()*768, r=8+random()*65;
      const puff=brush.createRadialGradient(x,y,0,x,y,r);
      puff.addColorStop(0,i%4 ? 'rgba(244,249,253,.26)' : 'rgba(65,91,121,.26)');
      puff.addColorStop(1,'rgba(201,222,240,0)');
      brush.fillStyle=puff;
      brush.fillRect(x-r,y-r,r*2,r*2);
    }
  }
  return mist;
}
function foggedMap(base) {
  if(K.cave)return cavePicture();
  const fog=document.createElement('canvas');
  fog.width=fog.height=1024;
  const ctx=fog.getContext('2d');
  ctx.drawImage(cloudTexture(),0,0,1024,1024);
  ctx.globalCompositeOperation='destination-out';
  ctx.scale(512/half,512/half);
  ctx.translate(half-mid.x,half-mid.z);
  function clearArea(x,z,r) {
    const edge=r+10;
    const fade=ctx.createRadialGradient(x,z,r,x,z,edge);
    fade.addColorStop(0,'black');
    fade.addColorStop(1,'transparent');
    ctx.fillStyle=fade;
    ctx.fillRect(x-edge,z-edge,edge*2,edge*2);
  }
  if (K.joined()) clearArea(0,0,townRadius);
  for (const key of Object.keys(K.S.explored?.[K.S.isle] || {})) {
    const [x,z]=key.split(',').map(Number);
    clearArea(x*cellSize,z*cellSize,sight);
  }
  const result=document.createElement('canvas');
  result.width=result.height=base.width;
  const c=result.getContext('2d');
  c.drawImage(base,0,0);
  c.globalCompositeOperation='source-atop';
  c.drawImage(fog,0,0,result.width,result.height);
  return result;
}

const photo = () => {
  if (K.cave) { half = K.CAVES.SPAN / 2; mid = { x: 0, z: K.CAVES.MID }; return K.CAVES.picture(); }
  const J = K.joined(), id = 'floor' + K.S.isle, was = pics[id], seen = K.found(); const north = J ? -208 : K.F.z - K.radius - 8, south = K.F.z + K.radius + 8; half = (south - north) / 2; mid = { x: K.F.x, z: (south + north) / 2 }; if (was && was.world === K.world && was.seen === seen) return was;
  const cv = pics[id] = K.photo(half, J ? K.small() ? 1536 : 2560 : K.small() ? 1024 : 1536, mid.x, mid.z), n = cv.width, c = cv.getContext('2d'), m = document.createElement('canvas'); m.width = m.height = n; const x = m.getContext('2d'); // only the land is kept, with a soft rim of cloud
  x.scale(n / half / 2, n / half / 2); x.translate(half - mid.x, half - mid.z); x.lineJoin = 'round'; [[18, .12], [13, .16], [8, .25], [4, .4], [0, 1]].forEach(([w, a]) => { x.globalAlpha = a; [() => landPath(x), J && (() => { x.beginPath(); x.arc(0, 0, 197, 0, TAU); })].forEach(f => { if (!f) return; f(); x.fill(); if (w) { x.lineWidth = w; x.stroke(); } }); });
  c.globalCompositeOperation = 'destination-in'; c.drawImage(m, 0, 0); cv.world = K.world; cv.seen = seen; return cv;
};
const limit = () => { view.k = Math.max(fit, Math.min(fit * (half > 400 ? 22 : 16), view.k)); const mx = Math.max(0, half - w / 2 / view.k), mz = Math.max(0, half - h / 2 / view.k); view.x = Math.max(mid.x - mx, Math.min(mid.x + mx, view.x)); view.z = Math.max(mid.z - mz, Math.min(mid.z + mz, view.z)); };
const draw = () => {
  if (!open) return; const cv = $('wmC'), c = cv.getContext('2d'), k = view.k, X = x => (x - view.x) * k + w / 2, Y = z => (z - view.z) * k + h / 2, r = Math.min(w, h) < 420 ? 10.5 : 15;
  c.setTransform(pr, 0, 0, pr, 0, 0); c.fillStyle = '#0c2440'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(pic, X(mid.x - half), Y(mid.z - half), half * 2 * k, half * 2 * k);
  const dot = (o, q, f) => { c.beginPath(); c.arc(X(o.x), Y(o.z), q, 0, TAU); c.fillStyle = f; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#10151c'; c.stroke(); };
  K.foes.forEach(e => { if (!e.boss && e.hp > 0 && !!e.den === K.cave && discovered(e)) dot(e, 4.5, '#ff4a3d'); }); K.standing().filter(discovered).forEach(a => dot(a, 5, '#8cf04a'));
  hits = spread(list.filter(m => m.x !== undefined).map(m => ({ m, px: X(m.x), py: Y(m.z) })), r * 2.1);
  hits.forEach(q => { const x = X(q.m.x), y = Y(q.m.z); if (Math.hypot(q.px - x, q.py - y) > r * .7) { c.beginPath(); c.moveTo(q.px, q.py); c.lineTo(x, y); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.beginPath(); c.arc(x, y, 2.5, 0, TAU); c.fillStyle = '#fff'; c.fill(); } });
  hits.sort((a,b) => Number(!!a.m.quest) - Number(!!b.m.quest));
  hits.forEach(q => { if (q.m !== sel) icon(c, q.m, q.px, q.py, r); });
  // names, where there is room for them
  const used = hits.map(q => [q.px - r, q.py - r, q.px + r, q.py + r]); c.font = '600 14px "Barlow Semi Condensed",Bahnschrift,"Arial Narrow",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const name = (q, must) => { const tw = c.measureText(q.m.name).width / 2 + 4; for (const dy of [r + 11, -r - 12]) { const cx = Math.max(tw, Math.min(w - tw, q.px)), b = [cx - tw, q.py + dy - 9, cx + tw, q.py + dy + 9]; if (!must && (b[1] < 0 || b[3] > h || used.some(u => u[0] < b[2] && u[2] > b[0] && u[1] < b[3] && u[3] > b[1]))) continue; used.push(b); c.lineWidth = 4; c.strokeStyle = 'rgba(6,18,36,.92)'; c.strokeText(q.m.name, cx, q.py + dy); c.fillStyle = '#fff'; c.fillText(q.m.name, cx, q.py + dy); return; } };
  const on = hits.find(q => q.m === sel); if (on) { icon(c, on.m, on.px, on.py, r * 1.3, true); name(on, true); } [...hits].sort((a, b) => !!b.m.quest - !!a.m.quest).forEach(q => q !== on && name(q)); arrow(c, X(K.P.x), Y(K.P.z), K.P.face, r * 1.05);
};
const pick = (m, go) => { sel = m; $('wmL').querySelectorAll('button').forEach(b => { const on = list[+b.dataset.i] === m; b.setAttribute('aria-pressed', on); if (on && !go) b.scrollIntoView({ block: 'nearest' }); }); if (m && go && m.x !== undefined) { view.k = Math.max(view.k, fit * 2.2); view.x = m.x; view.z = m.z; limit(); } draw(); };
const zoom = (f, x = w / 2, y = h / 2) => { const a = view.x + (x - w / 2) / view.k, b = view.z + (y - h / 2) / view.k; view.k *= f; view.k = Math.max(fit, Math.min(fit * (half > 400 ? 22 : 16), view.k)); view.x = a - (x - w / 2) / view.k; view.z = b - (y - h / 2) / view.k; limit(); draw(); };
const measure = first => { const cv = $('wmC'), b = cv.parentElement.getBoundingClientRect(), z = view.k / fit; w = b.width; h = b.height; pr = Math.min(devicePixelRatio || 1, 2); cv.width = w * pr; cv.height = h * pr; fit = Math.min(w, h) / (half * 2); view.k = first ? fit : fit * z; limit(); draw(); };
const listing = () => { const box = $('wmL'); box.textContent = ''; ['Quests', 'Waystones', 'Shops', 'Fighters', 'Exits', 'Places'].forEach(g => { const l = list.filter(m => m.group === g || (g === 'Quests' && m.quest && m.group !== 'Quests')); if (!l.length) return; const t = document.createElement('h3'); t.textContent = g; box.append(t);
  l.forEach(m => { const b = document.createElement('button'), cv = document.createElement('canvas'), d = document.createElement('div'), s = document.createElement('small'), q = g === 'Quests' && m.quest; b.dataset.i = list.indexOf(m); cv.width = cv.height = 60; const c = cv.getContext('2d'); icon(c, q ? { quest: m.quest } : Object.assign({}, m, { quest: 0 }), 30, 30, q ? 21 : 24); d.textContent = q && m.job || m.name; s.textContent = q && m.jobSub || m.sub; d.append(s); b.append(cv, d); b.setAttribute('aria-pressed', false); b.onclick = () => pick(m, true); box.append(b); }); }); };
const show = () => { explore(5); pic = foggedMap(photo()); open = true; list = marks().filter(discovered); sel = null; $('wmT').textContent = K.cave ? 'Cave of ' + K.ISLES[K.S.isle].boss.name : `Floor ${K.S.isle + 1}: ` + (K.joined() ? K.CITY.NAME + ' and ' : '') + K.ISLES[K.S.isle].name; view = { x: mid.x, z: mid.z, k: 1 }; $('wmap').hidden = false; $('wmL').scrollTop = 0; listing(); measure(true); if (K.joined() && !K.cave) { view.k = fit * 2.2; view.x = 0; view.z = K.inTown() ? 10 : K.F.z - 20; limit(); draw(); } $('wmap').focus({ preventScroll: true }); };
const hide = () => { open = false; $('wmap').hidden = true; };
const key = e => { const k = e.code, step = 40 / view.k, mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (k === 'Tab' || k === 'Enter' || k === 'Space') return; e.preventDefault(); if ((k === 'KeyM' || k === 'Escape') && !e.repeat) return K.close(k !== 'Escape'); if (k === 'Equal' || k === 'NumpadAdd') zoom(1.4); if (k === 'Minus' || k === 'NumpadSubtract') zoom(1 / 1.4); if (mv) { view.x += mv[0] * step; view.z += mv[1] * step; limit(); draw(); } };
const init = k => {
  K = k; const cv = $('wmC'), pts = new Map(); let moved = 0; const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); if (!pts.size) moved = 0; pts.set(e.pointerId, at(e)); };
  cv.onpointermove = e => { const o = pts.get(e.pointerId); if (!o) return; const n = at(e); if (pts.size === 2) { const q = [...pts].find(p => p[0] !== e.pointerId)[1], d0 = Math.hypot(o[0] - q[0], o[1] - q[1]), d1 = Math.hypot(n[0] - q[0], n[1] - q[1]); moved = 99; pts.set(e.pointerId, n); if (d0 > 5) zoom(d1 / d0, (n[0] + q[0]) / 2, (n[1] + q[1]) / 2); return; } moved += Math.hypot(n[0] - o[0], n[1] - o[1]); pts.set(e.pointerId, n); if (moved < 6) return; view.x -= (n[0] - o[0]) / view.k; view.z -= (n[1] - o[1]) / view.k; limit(); draw(); };
  cv.onpointerup = e => { if (pts.delete(e.pointerId) && moved < 6 && !pts.size) { const p = at(e); let b = null, m = 26; hits.forEach(q => { const d = Math.hypot(q.px - p[0], q.py - p[1]); if (d < m) { m = d; b = q.m; } }); pick(b); } }; cv.onpointercancel = e => pts.delete(e.pointerId);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), ...at(e)); }, { passive: false });
  $('wmIn').onclick = () => zoom(1.6); $('wmOut').onclick = () => zoom(1 / 1.6); $('wmMe').onclick = () => { view.k = Math.max(view.k, fit * 2.2); view.x = K.P.x; view.z = K.P.z; limit(); draw(); }; $('wmX').onclick = () => K.close(true); $('map').onclick = $('mapB').onclick = () => K.open(); addEventListener('resize', () => open && measure());
};
return { init, explore, show, hide, key, corner, ground, arrow, icon, marks, get isOpen() { return open; }, get list() { return list; }, get hits() { return hits; }, get view() { return view; } };
})();
