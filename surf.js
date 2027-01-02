'use strict';
/* The surfaces of the world: rock, soil, grass, bark, stone walls, roofs. Every surface is a picture of colour plus relief, worn edges and shine.
   All of them live in two stacks of pictures on the graphics card, so one material can use any of them and even melt several into each other.
   surf-art.js holds the pictures (window.SURF_ART), made by tools/surfaces/.
     await SURF.load(ren)           once, before anything is drawn
     SURF.mat({ layer, ... })       a finished material, see mat() below
     SURF.wear(material, { ... })   puts a surface on a MeshLambertMaterial you already have
     SURF.ground({ isle, control, field })  the land of a floor
     SURF.GLSL + SURF.un            for your own shaders: surfTri(), surfUV(), surfFlat()
   Numbers: size is how many metres one picture covers. */
window.SURF = (() => {
let T = null, ready = false, side = 1024;
// The order is the picture's place in the stack. Only add at the end.
const LAYERS = ['turf', 'meadow', 'soil', 'litter', 'path', 'gravel', 'cliff', 'boulder', 'snow', 'sand', 'autumn', 'moss', 'cobble', 'slab', 'ashlar', 'rubble', 'tile', 'slate', 'plaster', 'plank', 'beam', 'oak', 'pine', 'birch'];
const at = k => { const i = typeof k === 'number' ? k : LAYERS.indexOf(k); if (i < 0) throw new Error('no surface called ' + k); return i; };
const un = { sfA: { value: null }, sfB: { value: null }, sfMean: { value: null }, sfRich: { value: 1 }, sfCell: { value: null }, sfCau: { value: null }, sfTm: { value: 0 } }; // sfRich: 1 all detail, 0 on slow computers
// sfA: colour (sRGB) and height. sfB: roughness, bend y, shade in the cracks, bend x (this order packs best; surfTap puts them right)
const GLSL = `
precision highp sampler2DArray; uniform sampler2DArray sfA, sfB; uniform vec3 sfMean[${LAYERS.length}]; uniform float sfRich;
struct Surf { vec3 col; vec3 n; float rough, ao, h; }; // col: true colour, linear. n: normal in the space of the point you gave
Surf surfMix(Surf a, Surf b, float t){ return Surf(mix(a.col, b.col, t), normalize(mix(a.n, b.n, t)), mix(a.rough, b.rough, t), mix(a.ao, b.ao, t), mix(a.h, b.h, t)); }
// t: how much of b you want, 0 to 1. The higher one of the two pictures wins, so stones stick out of the soil instead of fading into it
float surfOver(float ha, float hb, float t){ float k = .18, a = ha + (1. - t) * 1.4, b = hb + t * 1.4, m = max(a, b) - k; a = max(a - m, 0.); b = max(b - m, 0.); return t <= 0. ? 0. : t >= 1. ? 1. : b / max(a + b, 1e-4); }
void surfTap(vec2 uv, vec2 dx, vec2 dy, float layer, out vec4 a, out vec4 b){ vec3 q = vec3(uv, layer); a = textureGrad(sfA, q, dx, dy); b = textureGrad(sfB, q, dx, dy); a.rgb *= a.rgb * (a.rgb * .305306 + .682171) + .012523; b = b.agrb; b.xy = b.xy * 2. - 1.; b.xy /= sqrt(max(1. - dot(b.xy, b.xy), .16)); }
// laid flat on level ground: q = position in metres / size
Surf surfFlat(vec2 q, vec3 n, float layer, float bump){ vec4 a, b; surfTap(q, dFdx(q), dFdy(q), layer, a, b); return Surf(a.rgb, normalize(n + vec3(b.x, 0., b.y) * bump), b.z, b.w, a.a); }
// seen from three sides at once, for rocks, cliffs and anything without its own mapping. q: world position / size, n: world normal. The grain runs up and down
Surf surfTri(vec3 q, vec3 n, float layer, float bump){ vec3 w = pow(abs(n), vec3(5.)); w = max(w / (w.x + w.y + w.z) - .06, 0.); w /= w.x + w.y + w.z; vec3 dx = dFdx(q), dy = dFdy(q), g = vec3(0.); vec4 A = vec4(0.), B = vec4(0.), a, b;
  if (w.x > 0.) { surfTap(q.zy + .37, dx.zy, dy.zy, layer, a, b); A += a * w.x; B += b * w.x; g += vec3(0., b.y, b.x) * w.x; }
  if (w.y > 0.) { surfTap(q.xz, dx.xz, dy.xz, layer, a, b); A += a * w.y; B += b * w.y; g += vec3(b.x, 0., b.y) * w.y; }
  if (w.z > 0.) { surfTap(q.xy + .71, dx.xy, dy.xy, layer, a, b); A += a * w.z; B += b * w.z; g += vec3(b.x, b.y, 0.) * w.z; }
  return Surf(A.rgb, normalize(n + g * bump), B.z, B.w, A.a); }
// with the shape's own mapping. pos: any smooth position in the same space as n
Surf surfUV(vec2 uv, vec3 pos, vec3 n, float layer, float bump){ vec2 du = dFdx(uv), dv = dFdy(uv); vec4 a, b; surfTap(uv, du, dv, layer, a, b); vec3 e = dFdx(pos), f = dFdy(pos), r1 = cross(f, n), r2 = cross(n, e); float det = dot(e, r1); vec3 t = r1 * du.x + r2 * dv.x, s = r1 * du.y + r2 * dv.y; float k = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-20)) * sign(det); return Surf(a.rgb, normalize(n + (t * b.x + s * b.y) * k * bump), b.z, b.w, a.a); }
`;
// The shine of the sun and a little of the sky on a surface. n, v, l in view space
const SHINE = `
float sfGGX(vec3 n, vec3 v, vec3 l, float r){ vec3 h = normalize(v + l); float a = r * r, a2 = a * a, nh = max(dot(n, h), 0.), nl = max(dot(n, l), 0.), nv = max(dot(n, v), .02), lh = max(dot(l, h), .05), d = nh * nh * (a2 - 1.) + 1.; return nl * a2 / (d * d * lh * lh * (r + .5) * 4.) ; }
`;
// What every surface needs at the end of its shader: its own bend, dark cracks, shine. Expects a Surf called sfS. k: how strong the shine is
// Close to the eye the pictures run out of detail, so fine grain is worked out on the card: pores, chips and threads, with their own small bend and roughness.
// Next to a lake or the moat (sfCau: x, z, radius, level. radius < 0: the ring of the moat) the waves throw their moving net of light on walls, trunks and stones
const FINE = `
uniform sampler2D sfCell; uniform vec4 sfCau; uniform float sfTm;
float fnH(vec3 p){ p = fract(p * .3183099 + vec3(.71, .113, .419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec4 fnN(vec3 x){ vec3 i = floor(x), f = fract(x), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f); float a = fnH(i), b = fnH(i + vec3(1., 0., 0.)), c = fnH(i + vec3(0., 1., 0.)), d = fnH(i + vec3(1., 1., 0.)), e = fnH(i + vec3(0., 0., 1.)), g = fnH(i + vec3(1., 0., 1.)), h = fnH(i + vec3(0., 1., 1.)), j = fnH(i + vec3(1.));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = -a + b + c - d + e - g - h + j; return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z, du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y)); }
float fine(inout Surf s, vec3 p, float far){ float k = (1. - smoothstep(3.5, 11., far)) * sfRich * smoothstep(.1, .3, s.rough); if (k < .01) return 1.; p = mod(p, 64.); vec4 a = fnN(p * 31.), b = fnN(p * 83. + 4.7); float g = (a.x - .5) * .6 + (b.x - .5) * .4; vec3 d = a.yzw * .11 + b.yzw * .09; s.n = normalize(s.n - (d - dot(d, s.n) * s.n) * k); s.rough = clamp(s.rough + g * .22 * k, .05, 1.); s.ao *= 1. - smoothstep(-.05, -.4, g) * .35 * k; return 1. + g * .30 * k; }
float cauA(vec2 q, float t){ vec2 r = vec2(q.x * .819 - q.y * .574, q.x * .574 + q.y * .819) * 1.13; float m = smoothstep(.16, .66, min(texture2D(sfCell, q + t * vec2(.018, .011)).r, texture2D(sfCell, r - t * vec2(.013, .019)).r)); return m * m; }
vec3 cauOn(vec3 p, vec3 n, float far){ float up = p.y - sfCau.w; if (abs(sfCau.z) < .01 || up < -1.2 || up > 5.5 || far > 60.) return vec3(0.); float d = sfCau.z < 0. ? abs(length(p.xz) - 157.25) + sfCau.z : length(p.xz - sfCau.xy) - sfCau.z, k = smoothstep(5.5, .3, d) * smoothstep(5.5, .4, up) * (1. - smoothstep(40., 60., far)); if (k < .01) return vec3(0.);
  float side = up < 0. ? 1. : 1. - max(n.y, 0.) * .85; vec2 q = (abs(n.y) > .7 ? p.xz : vec2(p.x * abs(n.z) + p.z * abs(n.x), p.y * .8) + p.xz * .06) * .17; vec2 o = vec2(.0025, .002); return vec3(cauA(q - o, sfTm), cauA(q, sfTm), cauA(q + o, sfTm)) * k * side; }
`;
const glow = (fs, k, own) => fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\ndiffuseColor.rgb *= fine(sfS, vSp, length(vViewPosition)); normal = normalize((viewMatrix * vec4(sfS.n, 0.)).xyz);')
  .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= sfS.ao; reflectedLight.directDiffuse *= mix(1., sfS.ao, .35);')
  .replace('#include <output_fragment>', `{ vec3 vv = normalize(vViewPosition), dc = max(diffuseColor.rgb, vec3(.004)); float ro = clamp(sfS.rough, .06, 1.), fl = 1. - ro;
      #if NUM_DIR_LIGHTS > 0
        float sl = dot(normal, directionalLights[0].direction); if (sl > 0.) outgoingLight += .04 * sfGGX(normal, vv, directionalLights[0].direction, ro) * ${k} * (reflectedLight.directDiffuse / (dc * max(sl, .02))) * mix(1., sfS.ao, .5);
      #endif
      float sr = pow(1. - max(dot(normal, vv), 0.), 5.); outgoingLight += reflectedLight.indirectDiffuse / dc * (.04 + (1. - .04) * sr) * fl * fl * ${k};
      ${own ? '' : `#if NUM_DIR_LIGHTS > 0
        outgoingLight += dc * directionalLights[0].color * smoothstep(.0, .25, directionalLights[0].direction.y + .2) * cauOn(vSp, sfS.n, length(vViewPosition)) * .55;
      #endif
`} }
      #include <output_fragment>`);
/* o: layer      name, or a second one with blend
      size       metres one picture covers (3)
      bump       how deep the relief looks (1)
      tint       0: the picture's own colours. 1: only its light and dark, coloured by the material's colour. (1)
      from       'world' (three sides, stays put), 'own' (three sides, moves with the thing), 'uv' (the shape's own mapping, uv times o.uv)
      shine      strength of the reflections (1)   wet: 0 to 1, darker and glossier
      top        { layer, size, tint: 0x.., from: .5, to: .8 }  another surface on whatever faces up: moss, snow, leaves
      far        a second look at the same picture this many times larger, hides the repeat (5) */
const wear = (m, o = {}) => {
  const q = Object.assign({ layer: 'cliff', size: 3, bump: 1, tint: 1, from: 'world', shine: 1, wet: 0, far: 5, uv: 1 }, o), was = m.onBeforeCompile, key0 = m.customProgramCacheKey.bind(m), top = q.top, U = m.userData.surf = Object.assign({ sfL: { value: at(q.layer) }, sfP: { value: new T.Vector4(1 / q.size, q.bump, q.tint, q.shine) }, sfQ: { value: new T.Vector4(q.wet, q.far, q.uv, 0) } }, top ? { sfT: { value: new T.Vector4(at(top.layer), 1 / (top.size || 3), top.from === undefined ? .5 : top.from, top.to === undefined ? .8 : top.to) }, sfTC: { value: new T.Color(top.tint === undefined ? 0xffffff : top.tint) }, sfTK: { value: top.tint === undefined ? 0 : 1 } } : {});
  const def = ['sf', q.from, top ? 'top' : ''].join(); m.onBeforeCompile = (sh, r) => {
    if (was) was.call(m, sh, r); Object.assign(sh.uniforms, un, U);
    sh.vertexShader = 'varying vec3 vSp, vSn;' + (q.from === 'uv' ? 'attribute vec2 uv2x; varying vec2 vSu;'.replace('attribute vec2 uv2x; ', '') : '') + '\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { mat4 sm = modelMatrix;
      #ifdef USE_INSTANCING
        sm = modelMatrix * instanceMatrix;
      #endif
      vSp = ${q.from === 'own' ? 'mat3(sm) * transformed' : '(sm * vec4(transformed, 1.)).xyz'}; vec3 sc = vec3(dot(sm[0].xyz, sm[0].xyz), dot(sm[1].xyz, sm[1].xyz), dot(sm[2].xyz, sm[2].xyz)); vSn = mat3(sm) * (objectNormal / sc); ${q.from === 'uv' ? 'vSu = uv;' : ''} }`);
    sh.fragmentShader = glow(GLSL + SHINE + FINE + `varying vec3 vSp, vSn; ${q.from === 'uv' ? 'varying vec2 vSu;' : ''} uniform float sfL; uniform vec4 sfP, sfQ; ${top ? 'uniform vec4 sfT; uniform vec3 sfTC; uniform float sfTK;' : ''} Surf sfS; float dv;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 wn = normalize(vSn) * (float(gl_FrontFacing) * 2. - 1.); int li = int(sfL + .5);
        sfS = ${q.from === 'uv' ? 'surfUV(vSu * sfQ.z, vSp, wn, sfL, sfP.y)' : 'surfTri(vSp * sfP.x, wn, sfL, sfP.y)'};
        vec3 own = sfS.col, rel = own / sfMean[li]; if (li == ${at('plank')}) { rel = pow(max(rel, 1e-3), vec3(.58)); own = rel * sfMean[li]; } // old stains, but not as dark as in the picture
        if (sfRich > .5 && sfQ.y > 0.) { ${q.from === 'uv' ? 'vec2 fq = vSu * sfQ.z / sfQ.y + .37;' : 'vec2 fq = (abs(wn.y) > .7 ? vSp.xz : abs(wn.x) > abs(wn.z) ? vSp.zy : vSp.xy) * sfP.x / sfQ.y + .37;'} float fl = dot(texture(sfA, vec3(fq, sfL)).rgb, vec3(.33)); fl = fl * fl / max(dot(sfMean[li], vec3(.33)), .01); float fk = mix(1., clamp(fl, .55, 1.6), .5); rel *= fk; own *= fk; }
        diffuseColor.rgb *= mix(own, rel, sfP.z); dv = sfS.h;
        ${top ? `float tk = surfOver(sfS.h, .5, smoothstep(sfT.z, sfT.w, wn.y * .7 + sfS.n.y * .3 + (sfS.h - .5) * .25)); if (tk > .003) { Surf t2 = surfFlat(vSp.xz * sfT.y, wn, sfT.x, sfP.y); vec3 tc = mix(t2.col, t2.col / sfMean[int(sfT.x + .5)] * sfTC, sfTK); tk = surfOver(sfS.h, t2.h, tk); diffuseColor.rgb = mix(diffuseColor.rgb, tc, tk); sfS = surfMix(sfS, t2, tk); }` : ''}
        diffuseColor.rgb *= mix(1., .55, sfQ.x); sfS.rough = mix(sfS.rough, sfS.rough * .3 + .05, sfQ.x); }`), 'sfP.w', q.from === 'own');
  }; m.customProgramCacheKey = () => def + '|' + (was && was !== T.Material.prototype.onBeforeCompile ? key0() : ''); return m;
};
const mat = (o = {}) => wear(new T.MeshLambertMaterial(Object.assign({ color: o.color === undefined ? 0xffffff : o.color, vertexColors: !!o.vertexColors, side: o.side || T.FrontSide }, o.more)), o);

/* ---------- The land ----------
   SURF.ground({ isle, control, field: { x0, z0, S }, mid }) -> the material of a floor's land. Give it world-sized meshes with position, normal and colour.
     control  picture over the whole field (RGBA, 8 bit, linear filter). R trodden path, G bare earth or leaf litter under trees, B wet shore, A how much grass grows. What none of them claims is bare earth
     mid      the vertex colour that means "leave it as it is" ([.5, .5, .5]). Darker and lighter vertex colours tint the ground softly
     more     changes to the floor's look, see LAND
   A floor's look: six places [surface, metres, relief, colour] in this order: grass, second grass, bare, second bare, path, shore, cliff. puddle, frost 0..1. bright: all of it */
const LAND = [
  { set: [['turf', 2.1, .48, 0xfff9dc], ['meadow', 2.7, .45, 0xf6fac6], ['litter', 2.3, .9, 0xd4dccc], ['soil', 2.2, 1, 0xe4ecdc], ['path', 2.6, 1.1, 0xf0f2e4], ['gravel', 1.9, 1, 0xf0f0f0], ['cliff', 4.6, 1.1, 0xffffff]], puddle: .5, frost: 0 },
  { set: [['meadow', 2.7, .8, 0xffe0a8], ['autumn', 2.4, .9, 0xe8e0d8], ['autumn', 2.4, .9, 0xffffff], ['litter', 2.3, .9, 0xf0e0d0], ['path', 2.6, 1.1, 0xffeedd], ['gravel', 1.9, 1, 0xfff0e0], ['cliff', 4.6, 1.1, 0xffe8d0]], puddle: .35, frost: 0 },
  { set: [['snow', 3.4, 1, 0xffffff], ['snow', 5.3, 1.2, 0xf4f8ff], ['soil', 2.2, 1, 0xd8dce4], ['gravel', 2.2, 1, 0xd8dee8], ['path', 2.6, 1.1, 0xccd0dc], ['gravel', 1.9, 1, 0xc8d0dc], ['cliff', 5.2, 1.1, 0xd8e0ee]], puddle: 0, frost: 1 },
  { set: [['moss', 2., .9, 0xb4d4e8], ['turf', 2.1, .8, 0xa8c4e8], ['litter', 2.3, .9, 0x8c90dc], ['soil', 2.2, 1, 0x9c9ce0], ['path', 2.6, 1.1, 0x9c9ce0], ['gravel', 1.9, 1, 0xb8c0f0], ['cliff', 4.6, 1.1, 0xb8bcf0]], puddle: .55, frost: 0, bright: 1.25 },
];
let blots = null; const blotch = () => { if (blots) return blots; const S = 128, d = new Uint8Array(S * S * 4), smooth = t => t * t * (3 - 2 * t); let h = 7; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647; // four soft cloudy patterns that repeat
  for (let k = 0; k < 4; k++) { const v = new Float32Array(S * S); let amp = 1; for (let f = 4; f <= 64; f *= 2, amp *= .56) { const g = Float32Array.from({ length: f * f }, rnd); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S * f, y = j / S * f, a = Math.floor(x), b = Math.floor(y), u = smooth(x - a), w = smooth(y - b), A = (a + 1) % f, B = (b + 1) % f; v[j * S + i] += amp * ((g[b * f + a] * (1 - u) + g[b * f + A] * u) * (1 - w) + (g[B * f + a] * (1 - u) + g[B * f + A] * u) * w); } }
    const o = Float32Array.from(v).sort(), lo = o[Math.floor(S * S * .02)], hi = o[Math.floor(S * S * .98)]; for (let i = 0; i < S * S; i++) d[i * 4 + k] = Math.max(0, Math.min(1, (v[i] - lo) / (hi - lo))) * 255; }
  blots = new T.DataTexture(d, S, S, T.RGBAFormat); blots.wrapS = blots.wrapT = T.RepeatWrapping; blots.magFilter = T.LinearFilter; blots.minFilter = T.LinearMipmapLinearFilter; blots.generateMipmaps = true; blots.needsUpdate = true; return blots; };
const GROUND = `varying vec3 vSp, vSn; uniform sampler2D gdC, gdN; uniform vec4 gdF, gdP; uniform vec3 gdM, gdT[7]; uniform vec4 gdL[7]; Surf sfS; float gdWet;
// one kind of ground, near and far: far away the same picture is laid four times larger, so its repeat never shows
Surf gdTap(int i, vec2 p, vec2 dx, vec2 dy, vec3 n, float far){ vec4 L = gdL[i], a, b; if (far < .999) surfTap(p * L.y, dx * L.y, dy * L.y, L.x, a, b); if (far > .001) { mat2 r = mat2(.213, .16, -.16, .213) * L.y; vec4 c, d; surfTap(r * p + .31, r * dx, r * dy, L.x, c, d); d.xy = d.xy * mat2(.8, .6, -.6, .8); a = far < .999 ? mix(a, c, far) : c; b = far < .999 ? mix(b, d, far) : d; } return Surf(a.rgb * gdT[i], normalize(n + vec3(b.x, 0., b.y) * L.z), b.z, b.w, a.a); }
Surf gdSide(vec3 p, vec3 n, float far){ vec4 L = gdL[6], a, b, A = vec4(0.), B = vec4(0.); float k = L.y * mix(1., .29, step(.5, far)); vec3 q = p * k, dx = dFdx(p) * k, dy = dFdy(p) * k, g = vec3(0.); float w = smoothstep(.36, .64, abs(n.x) / max(abs(n.x) + abs(n.z), 1e-3)); if (w > .01) { surfTap(q.zy + .37, dx.zy, dy.zy, L.x, a, b); A += a * w; B += b * w; g += vec3(0., b.y, b.x) * w; } if (w < .99) { w = 1. - w; surfTap(q.xy + .71, dx.xy, dy.xy, L.x, a, b); A += a * w; B += b * w; g += vec3(b.x, b.y, 0.) * w; } return Surf(A.rgb * gdT[6], normalize(n + g * L.z), B.z, B.w, A.a); }
`;
const GROUNDED = `#include <color_fragment>
{ vec3 wn = normalize(vSn); vec2 p = vSp.xz; float dist = length(vViewPosition), rich = step(.5, sfRich); vec4 c = texture(gdC, (p - gdF.xy) * gdF.z), n2 = texture(gdN, mat2(.0862, .064, -.064, .0862) * p), n1 = texture(gdN, p * .0137 + .4), n0 = texture(gdN, mat2(.0019, .0012, -.0012, .0019) * p + .2);
  vec2 dx = dFdx(p), dy = dFdy(p); float w[6], steep = 1. - wn.y, cl = smoothstep(.36, .5, steep + (n2.g - .5) * .16);
  float path = smoothstep(.3, .68, c.r + (n2.r - .5) * .42 * smoothstep(0., .3, c.r)), shore = smoothstep(.25, .7, c.b + (n2.g - .5) * .35 * smoothstep(0., .25, c.b)) * (1. - path), rest = (1. - path) * (1. - shore), bare = smoothstep(.34, .66, max(c.g, 1. - c.a - c.r - c.b) + (n2.b - .5) * .55 + smoothstep(.2, .36, steep) * .3), two = smoothstep(.3, .7, n1.r * .6 + n2.a * .4), too = smoothstep(.36, .64, n1.g * .55 + n2.r * .45);
  w[0] = rest * (1. - bare) * (1. - two); w[1] = rest * (1. - bare) * two; w[2] = rest * bare * (1. - too); w[3] = rest * bare * too; w[4] = path; w[5] = shore;
  int ia = 0, ib = 1; float wa = -1., wb = -1., wc = -1.; for (int i = 0; i < 6; i++) { if (w[i] > wa) { wc = wb; wb = wa; ib = ia; wa = w[i]; ia = i; } else if (w[i] > wb) { wc = wb; wb = w[i]; ib = i; } else if (w[i] > wc) wc = w[i]; } wa -= wc; wb -= wc; // the two strongest, and nothing jumps where the third takes over
  float fa = smoothstep(16., 44., dist) * rich; Surf G = Surf(vec3(.1), wn, .9, 1., .5); if (cl < .995) { G = gdTap(ia, p, dx, dy, wn, fa); float t = wb / max(wa + wb, 1e-4); if (t > .04) { Surf q = gdTap(ib, p + 3.7, dx, dy, wn, step(.5, fa)); G = surfMix(G, q, surfOver(G.h, q.h, smoothstep(.04, .96, t))); } }
  float col0 = mix(.78, 1.22, n1.b * .55 + n0.r * .45) * mix(.9, 1.1, n2.a); vec3 hue = mix(vec3(1.1, 1., .84), vec3(.9, 1.01, 1.08), n0.g * .6 + n1.a * .4), tint = clamp(vColor / gdM, .35, 1.7); tint = mix(vec3(1.), tint, gdP.w * (1. - path * .55)); G.col *= col0 * hue * tint;
  // The meadow continues underneath the blades at the far fade.
  float meadow = rest*(1.-bare)*(1.-cl)*(1.-gdP.y);
  // Carry the field's light and dark swathes through the blade fade and over distant slopes.
  float fieldFade = smoothstep(14.,105.,dist);
  float ripple = smoothstep(.28,.74,n2.g*.43+n1.r*.39+n0.b*.18);
  vec3 tuftTint = mix(vec3(.87,1.02,.94),vec3(1.48,1.36,.79),ripple);
  G.col = mix(G.col,vColor*col0*tuftTint*(1.07+.25*fieldFade),(.56+.32*fieldFade)*meadow);
  G.n = normalize(mix(G.n,wn,.28*meadow));
  float snow = gdP.y * smoothstep(.34, .62, G.h * .55 + n2.b * .5 + n1.r * .25 - path * .24 - shore * .5) * smoothstep(.45, .8, G.n.y); G.col = mix(G.col, vec3(.8, .84, .9) * col0, snow * .92 * (1. - rest * (1. - bare)));
  gdWet = smoothstep(.12, .6, c.b + (n2.a - .5) * .25); float level = smoothstep(.985, .995, wn.y) * path * gdP.x * smoothstep(.56, .74, n1.b * .5 + n2.g * .5 + .08), pool = smoothstep(.0, .1, level * .62 - G.h * .6 + .02) * smoothstep(0., .1, level); gdWet = max(gdWet, smoothstep(0., .5, level) * .7);
  if (cl > .005) { Surf r = gdSide(vSp, wn, fa); r.col *= mix(1., col0, .7) * mix(vec3(1.), hue, .5); float led = smoothstep(.5, .85, r.n.y + (n2.b - .5) * .2); r.col = mix(r.col, vec3(.8, .84, .9), led * gdP.y * .95); float t = surfOver(G.h, r.h, cl * (1. - led * .35 * (1. - gdP.y))); if (cl >= .995) t = 1.; G = surfMix(G, r, t); gdWet *= 1. - t * .5; pool *= 1. - t; }
  G.col *= mix(1., .5, gdWet); G.rough = mix(min(1., G.rough + smoothstep(8., 60., dist) * .25), max(.34, G.rough * .55), gdWet); G.col = mix(G.col, G.col * .55, pool); G.rough = mix(G.rough, .05, pool); G.n = normalize(mix(G.n, wn, pool)); G.ao = mix(G.ao, 1., pool);
  sfS = G; diffuseColor.rgb = G.col * gdP.z; }`;
const ground = (o = {}) => { const L = Object.assign({}, LAND[o.isle || 0], o.more), f = o.field || { x0: 0, z0: 0, S: 1 }, m = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const U = m.userData.ground = { gdC: { value: o.control }, gdN: { value: blotch() }, gdF: { value: new T.Vector4(f.x0, f.z0, 1 / f.S, 0) }, gdP: { value: new T.Vector4(L.puddle, L.frost, L.bright || 1, o.tint === undefined ? .8 : o.tint) }, gdM: { value: new T.Vector3(...(o.mid || [.5, .5, .5])) }, gdL: { value: L.set.map(([k, s, b]) => new T.Vector4(at(k), 1 / s, b, 0)) }, gdT: { value: L.set.map(q => new T.Color(q[3]).convertSRGBToLinear()) } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, un, U); sh.vertexShader = 'varying vec3 vSp, vSn;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSp = (modelMatrix * vec4(transformed, 1.)).xyz; vSn = mat3(modelMatrix) * objectNormal;'); sh.fragmentShader = glow(GLSL + SHINE + FINE + GROUND + sh.fragmentShader.replace('#include <color_fragment>', GROUNDED), '1.'); }; m.customProgramCacheKey = () => 'sfground'; return m; };

/* ---------- Getting the pictures onto the graphics card ---------- */
// The card packs them itself, four dots by four, into its own small format (S3TC): a quarter of the memory and faster to read. Cards that can't do that get them plain.
const VS = '#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }', HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; ';
// sheet of four quarters: bend x, bend y / height, then roughness and shade at half size
const SPLIT = HEAD + `uniform sampler2D c, d; uniform float n; uniform int what; out vec4 o; float g(vec2 p, vec2 q, float s){ return textureLod(d, (clamp(p, .5 / n / s, 1. - .5 / n / s) * s + q) * .5, 0.).r; }
void main(){ vec2 u = gl_FragCoord.xy / n; u.y = 1. - u.y; if (what == 0) o = vec4(textureLod(c, u, 0.).rgb, g(u, vec2(0., 1.), 1.)); else o = vec4(g(u, vec2(1., 1.), .5), g(u, vec2(1., 0.), 1.), g(u, vec2(1.5, 1.), .5), g(u, vec2(0.), 1.)); }`;
const PACK = HEAD + `uniform sampler2D t; uniform int lod; uniform vec3 w; layout(location = 0) out highp uvec4 o;
uint c565(vec3 c){ uvec3 q = uvec3(clamp(c, 0., 1.) * vec3(31., 63., 31.) + .5); return q.r << 11 | q.g << 5 | q.b; } vec3 un(uint c){ return vec3(float(c >> 11), float(c >> 5 & 63u), float(c & 31u)) / vec3(31., 63., 31.); }
void main(){ ivec2 b = ivec2(gl_FragCoord.xy) * 4, m = textureSize(t, lod) - 1; vec4 p[16]; vec3 mid = vec3(0.), lo = vec3(1.), hi = vec3(0.); float a0 = 0., a1 = 1.; for (int i = 0; i < 16; i++){ p[i] = texelFetch(t, min(b + ivec2(i & 3, i >> 2), m), lod); mid += p[i].rgb; lo = min(lo, p[i].rgb); hi = max(hi, p[i].rgb); a0 = max(a0, p[i].a); a1 = min(a1, p[i].a); } mid /= 16.;
  mat3 cv = mat3(0.); for (int i = 0; i < 16; i++){ vec3 e = (p[i].rgb - mid) * w; cv += outerProduct(e, e); } vec3 ax = (hi - lo) * w + 1e-4; for (int i = 0; i < 6; i++){ ax = cv * ax; float l = length(ax); ax = l > 1e-9 ? ax / l : vec3(.577); }
  float t0 = 1e9, t1 = -1e9; for (int i = 0; i < 16; i++){ float k = dot((p[i].rgb - mid) * w, ax); t0 = min(t0, k); t1 = max(t1, k); } float in_ = (t1 - t0) / 20.; vec3 dr = ax / w; uint q0 = c565(mid + dr * (t1 - in_)), q1 = c565(mid + dr * (t0 + in_)); if (q0 < q1) { uint s = q0; q0 = q1; q1 = s; } vec3 e0 = un(q0), e1 = un(q1), D = (e1 - e0) * w; float dd = dot(D, D); uint ci = 0u; if (q0 != q1) for (int i = 0; i < 16; i++){ int k = int(clamp(dot((p[i].rgb - e0) * w, D) / dd, 0., 1.) * 3. + .5); ci |= uint(k == 0 ? 0 : k == 3 ? 1 : k + 1) << (2 * i); }
  uint A0 = uint(a0 * 255. + .5), A1 = uint(a1 * 255. + .5), lw = 0u, hw = 0u; if (A0 != A1) for (int i = 0; i < 16; i++){ int k = int(clamp((p[i].a - a1) / max(a0 - a1, 1e-5), 0., 1.) * 7. + .5); uint v = uint(k == 7 ? 0 : k == 0 ? 1 : 8 - k); int s = 3 * i; if (s < 16) lw |= v << (16 + s); if (s < 16 && s + 3 > 16) hw |= v >> (16 - s); if (s >= 16) hw |= v << (s - 16); }
  o = uvec4(A0 | A1 << 8 | lw, hw, q0 | q1 << 16, ci); }`;
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('a surface picture did not open')); i.src = src; });
let bytes = 0, packed = false;
 // Painted timber. Long tapered strokes and sparse knots follow the existing timber UVs.
 function paintedWood(planks){
   const canvas=n=>{const c=document.createElement('canvas');c.width=c.height=n;return c};
   const tile=canvas(1024),ctx=tile.getContext('2d'),pack=canvas(128),maps=pack.getContext('2d');
   let seed=planks?142:91;
   const random=()=>((seed=seed*16807%2147483647)/2147483647);
   ctx.fillStyle='#b67e54';ctx.fillRect(0,0,1024,1024);
   for(let i=0;i<180;i++){
     const u=random()*1024,v=random()*1024,w=i<42?10+random()*24:1+random()*5,len=65+random()*520;
     const bend=(random()-.5)*22,lit=random()<.46;
     ctx.fillStyle=lit?'#ffd997':'#622f20';ctx.globalAlpha=.07+.15*random();
     for(let x of [u,u-1024,u+1024])for(let y of [v,v-1024]){
       ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+w,y+len*.17,x+bend+w,y+len*.62,x+bend,y+len);
       ctx.bezierCurveTo(x+bend+w*.16,y+len*.64,x,y+len*.36,x,y);ctx.fill();
     }
   }
   for(let i=0;i<8;i++){
     const x=36+random()*952,y=90+random()*844;
     for(let j=0;j<3;j++){
       ctx.beginPath();ctx.ellipse(x+j*2,y,4+j*5,13+j*24,.04,.14,Math.PI*(j?1.45:2.1));
       ctx.globalAlpha=.31-j*.06;ctx.strokeStyle='#6c3222';ctx.lineWidth=3-j*.6;ctx.stroke();
     }
   }
   if(planks)for(let i=0;i<8;i++){
     ctx.fillStyle='#55281c';ctx.globalAlpha=.56;ctx.fillRect(i*128,0,4,1024);
     ctx.fillStyle='#ffe3aa';ctx.globalAlpha=.35;ctx.fillRect(i*128+4,0,3,1024);
   }
   maps.fillStyle='#808080';maps.fillRect(0,0,128,128);
   maps.fillStyle='#dbdbdb';maps.fillRect(64,64,32,32);
   maps.fillStyle='#fafafa';maps.fillRect(96,64,32,32);
   const result=[tile,pack];result.mean=new T.Vector3(.46,.205,.09);return result;
 }

const load = async (ren, o = {}) => { // o.side: 512 on slow computers and phones. o.plain: don't pack
  if (ready) return; const A = window.SURF_ART || {}, gl = ren.getContext(), N = LAYERS.length, G = gl; const s3 = !o.plain && gl.getExtension('WEBGL_compressed_texture_s3tc'), an = gl.getExtension('EXT_texture_filter_anisotropic'); side = o.side || (Math.min(screen.width, screen.height) < 600 || !s3 ? 512 : 1024);
  const prog = fs => { const p = gl.createProgram(), sh = [[G.VERTEX_SHADER, VS], [G.FRAGMENT_SHADER, fs]].map(([k, t]) => { const s = gl.createShader(k); gl.shaderSource(s, t); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); if (!gl.getProgramParameter(p, G.LINK_STATUS)) throw new Error('surfaces: ' + sh.map(s => gl.getShaderInfoLog(s)).join(' ')); sh.forEach(s => gl.deleteShader(s)); return { p, u: k => gl.getUniformLocation(p, k) }; };
  const levels = Math.log2(side) + 1, mk = many => { const t = gl.createTexture(); gl.bindTexture(G.TEXTURE_2D_ARRAY, t); gl.texStorage3D(G.TEXTURE_2D_ARRAY, levels, s3 ? s3.COMPRESSED_RGBA_S3TC_DXT5_EXT : G.RGBA8, side, side, N); gl.texParameteri(G.TEXTURE_2D_ARRAY, G.TEXTURE_MIN_FILTER, G.LINEAR_MIPMAP_LINEAR); gl.texParameteri(G.TEXTURE_2D_ARRAY, G.TEXTURE_MAG_FILTER, G.LINEAR); gl.texParameteri(G.TEXTURE_2D_ARRAY, G.TEXTURE_WRAP_S, G.REPEAT); gl.texParameteri(G.TEXTURE_2D_ARRAY, G.TEXTURE_WRAP_T, G.REPEAT); if (an && many > 1) gl.texParameterf(G.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(many, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t; };
  const flat = (w, f, lv) => { const t = gl.createTexture(); gl.bindTexture(G.TEXTURE_2D, t); gl.texStorage2D(G.TEXTURE_2D, lv, f, w, w); gl.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, lv > 1 ? G.NEAREST_MIPMAP_NEAREST : G.NEAREST); gl.texParameteri(G.TEXTURE_2D, G.TEXTURE_MAG_FILTER, G.NEAREST); return t; };
  const start = () => { ren.resetState(); [G.BLEND, G.DEPTH_TEST, G.CULL_FACE, G.SCISSOR_TEST, G.STENCIL_TEST].forEach(k => gl.disable(k)); gl.colorMask(true, true, true, true); gl.bindVertexArray(va); gl.pixelStorei(G.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(G.UNPACK_COLORSPACE_CONVERSION_WEBGL, G.NONE); gl.pixelStorei(G.UNPACK_ALIGNMENT, 4); };
  const va = gl.createVertexArray(), split = prog(SPLIT), pk = s3 && prog(PACK), was = ren.getRenderTarget(), ta = mk(4), tb = mk(2), one = flat(side, G.RGBA8, levels), box = s3 && flat(side / 4, G.RGBA32UI, 1), fb = gl.createFramebuffer(), fp = s3 && gl.createFramebuffer(), buf = s3 && gl.createBuffer(), mean = [], cu = [split.u('c'), split.u('d'), split.u('n'), split.u('what')], pu = s3 && [pk.u('t'), pk.u('lod'), pk.u('w')];
  if (s3) { gl.bindBuffer(G.PIXEL_PACK_BUFFER, buf); gl.bufferData(G.PIXEL_PACK_BUFFER, side * side, G.STREAM_COPY); gl.bindBuffer(G.PIXEL_PACK_BUFFER, null); }
  const up = im => { const t = gl.createTexture(); gl.bindTexture(G.TEXTURE_2D, t); gl.texImage2D(G.TEXTURE_2D, 0, G.RGBA8, G.RGBA, G.UNSIGNED_BYTE, im); gl.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, G.LINEAR); gl.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_S, G.CLAMP_TO_EDGE); gl.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_T, G.CLAMP_TO_EDGE); return t; };
  const grab = i => { if(['beam','plank'].includes(LAYERS[i]))return paintedWood(LAYERS[i]==='plank'); const a = A[LAYERS[i]]; return a ? Promise.all([img(a.c), img(a.d)]) : null; }, ahead = []; // opens a few pictures at a time, all at once would take half a gigabyte
  for (let i = 0; i < N; i++) { for (let k = i; k < Math.min(N, i + 4); k++) if (!ahead[k]) ahead[k] = grab(k); const p = await ahead[i], a = A[LAYERS[i]]; ahead[i] = 1; mean.push(p && p.mean ? p.mean : a ? new T.Vector3(...a.mean) : new T.Vector3(.2, .2, .2)); start(); gl.activeTexture(G.TEXTURE0); const t = p ? p.map(up) : null;
    for (let w = 0; w < 2; w++) { gl.bindFramebuffer(G.FRAMEBUFFER, fb); gl.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0, G.TEXTURE_2D, one, 0); gl.viewport(0, 0, side, side); if (t) { gl.useProgram(split.p); gl.uniform1i(cu[0], 0); gl.uniform1i(cu[1], 1); gl.uniform1f(cu[2], side); gl.uniform1i(cu[3], w); gl.activeTexture(G.TEXTURE1); gl.bindTexture(G.TEXTURE_2D, t[1]); gl.activeTexture(G.TEXTURE0); gl.bindTexture(G.TEXTURE_2D, t[0]); gl.drawArrays(G.TRIANGLES, 0, 3); } else gl.clearBufferfv(G.COLOR, 0, w ? [.8, .5, 1, .5] : [.48, .48, .48, .5]);
      gl.bindTexture(G.TEXTURE_2D, one); gl.generateMipmap(G.TEXTURE_2D); const to = w ? tb : ta;
      for (let l = 0; l < levels; l++) { const s = side >> l; if (!s3) { gl.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0, G.TEXTURE_2D, one, l); gl.bindTexture(G.TEXTURE_2D_ARRAY, to); gl.copyTexSubImage3D(G.TEXTURE_2D_ARRAY, l, 0, 0, i, 0, 0, s, s); continue; }
        const q = Math.max(1, s >> 2); gl.bindFramebuffer(G.FRAMEBUFFER, fp); gl.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0, G.TEXTURE_2D, box, 0); gl.viewport(0, 0, q, q); gl.useProgram(pk.p); gl.bindTexture(G.TEXTURE_2D, one); gl.uniform1i(pu[0], 0); gl.uniform1i(pu[1], l); if (w) gl.uniform3f(pu[2], .3, 1, .4); else gl.uniform3f(pu[2], .7, 1, .5); gl.drawArrays(G.TRIANGLES, 0, 3);
        gl.bindBuffer(G.PIXEL_PACK_BUFFER, buf); gl.readPixels(0, 0, q, q, G.RGBA_INTEGER, G.UNSIGNED_INT, 0); gl.bindBuffer(G.PIXEL_PACK_BUFFER, null); gl.bindBuffer(G.PIXEL_UNPACK_BUFFER, buf); gl.bindTexture(G.TEXTURE_2D_ARRAY, to); gl.compressedTexSubImage3D(G.TEXTURE_2D_ARRAY, l, 0, 0, i, s, s, 1, s3.COMPRESSED_RGBA_S3TC_DXT5_EXT, q * q * 16, 0); gl.bindBuffer(G.PIXEL_UNPACK_BUFFER, null); } }
    if (t) t.forEach(x => gl.deleteTexture(x)); gl.bindFramebuffer(G.FRAMEBUFFER, null); ren.resetState(); ren.setRenderTarget(was); if (o.told) await o.told((i + 1) / N); }
  [one, box].forEach(t => t && gl.deleteTexture(t)); [fb, fp].forEach(f => f && gl.deleteFramebuffer(f)); if (buf) gl.deleteBuffer(buf); gl.deleteVertexArray(va); gl.deleteProgram(split.p); if (pk) gl.deleteProgram(pk.p); bytes = side * side * N * (s3 ? 1 : 4) * 2 * 4 / 3; packed = !!s3;
  const wrap = t => { const x = new T.DataArrayTexture(null, side, side, N); x.minFilter = T.LinearMipmapLinearFilter; x.magFilter = T.LinearFilter; x.wrapS = x.wrapT = T.RepeatWrapping; const p = ren.properties.get(x); p.__webglTexture = t; p.__webglInit = true; p.__version = x.version; return x; }; // three only binds them, it never fills them
  un.sfA.value = wrap(ta); un.sfB.value = wrap(tb); un.sfMean.value = mean; ready = true;
};
return { init: t => { T = t; un.sfMean.value = LAYERS.map(() => new T.Vector3(.2, .2, .2)); }, load, mat, wear, ground, LAND, at, LAYERS, GLSL, SHINE, un, get ready() { return ready; }, get side() { return side; }, get bytes() { return bytes; }, get packed() { return packed; } };
})();
