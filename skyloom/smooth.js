// Keeps the game from freezing for a moment when something shows up for the first time. Loaded right after three.js.
//   The graphics card needs its shaders built before it can draw. Three.js builds them the first time something is seen, and throws them away
//   once nothing uses them, so every defeated enemy meant building the same ones again.
//   SMOOTH.init(T, ren, scene)   SMOOTH.hold()  after each frame: keep every shader that was built
//   SMOOTH.prime(cam, target, skip, extra)  draw the whole scene except skip once, seen or not, plus some samples, so that it is all ready
window.SMOOTH = (() => {
  const T = window.THREE; if (!T) return null;
  // Every lamp is noted down, because the number of lit lamps is built into each shader: one lamp more or less rebuilds them all.
  const lamps = []; T.PointLight = class extends T.PointLight { constructor(...a) { super(...a); lamps.push(new WeakRef(this)); } };
  let ren, scene, spare = [], held = 0;
  const lit = o => { for (; o; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; } return false; };
  // Unlit spare lamps top the number up, so that it is always 2 on the open floors and 6 in the city and the caves.
  const level = () => {
    let n = 0; for (let i = lamps.length; i--;) { const l = lamps[i].deref(); if (!l) lamps.splice(i, 1); else if (!spare.includes(l) && lit(l)) n++; }
    const want = (n <= 2 ? 2 : Math.max(6, n)) - n; spare.forEach((l, i) => { l.visible = i < want; });
  };
  const init = (r, s) => {
    ren = r; scene = s; spare = Array.from({ length: 6 }, () => { const l = new T.PointLight(0, 0, .01); l.position.set(0, -5000, 0); s.add(l); return l; });
    s.onBeforeRender = level; // also covers the picture taken for the map
  };
  // Custom shaders are left alone: three.js numbers those anew after each clean-up, so IMPACT.warm keeps its own alive instead.
  const hold = () => { const p = ren.info.programs; if (p.length === held) return; p.forEach(q => { if (!q.kept && q.name !== 'ShaderMaterial') { q.kept = true; q.usedTimes++; } }); held = p.length; };
  const prime = (cam, target, skip = [], extra = []) => {
    const back = [], box = new T.Group(); extra.forEach(o => box.add(o)); scene.add(box); const keep = o => back.push([o, o.visible, o.frustumCulled]);
    const own = lamps.map(l => l.deref()).filter(l => l && !spare.includes(l)).map(l => [l, l.visible, lit(l)]), all = o => { keep(o); if (skip.includes(o)) { o.visible = false; return; } o.visible = true; o.frustumCulled = false; o.children.forEach(all); }; scene.children.forEach(all); own.forEach(([l, , on]) => { l.visible = on; });
    const was = ren.getRenderTarget(); ren.setRenderTarget(target); try { ren.render(scene, cam); } finally { ren.setRenderTarget(was); back.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; }); own.forEach(([l, v]) => { l.visible = v; }); scene.remove(box); } hold();
  };
  const settle = () => { const g = ren.getContext(); ren.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); }; // waits until the graphics card is done
  return { init, hold, prime, settle };
})();
