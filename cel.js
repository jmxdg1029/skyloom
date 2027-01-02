// Crisp two-tone anime shading for people. sheet: R = painted detail (value*1.3 multiplies the colour), G = shadow bias (.5 neutral, lower falls into shadow sooner, 1 never), B = trim mask (blends the vertex colour to the trim colour).
// CEL.mat(T, { sheet, kind: 'cloth'|'hair'|'skin', map })   vertex attributes: color (base), trim (vec3), uv      CEL.ink(T, w) the drawn outline
window.CEL = (() => {
  const SH = { cloth: [.50, .44, .56], hair: [.50, .42, .52], skin: [.86, .60, .54] };
  // Relief worked out on the card, in the rest pose, so that it stays on the cloth while the body moves. No pictures, no stretched texels:
  // celN: smooth noise with its slope. celBend: leans the normal by that slope. Cloth creases and shows its threads, hair parts into strands, skin stays smooth
  const RELIEF = `
  varying vec3 vRest, vRestN; float celGloss = 0., celRough = .8, celNear = 1.;
  float celH(vec3 p){ p = fract(p * .3183099 + vec3(.71, .113, .419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  vec4 celN(vec3 x){ vec3 i = floor(x), f = fract(x), u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
    float a = celH(i), b = celH(i + vec3(1., 0., 0.)), c = celH(i + vec3(0., 1., 0.)), d = celH(i + vec3(1., 1., 0.)), e = celH(i + vec3(0., 0., 1.)), g = celH(i + vec3(1., 0., 1.)), h = celH(i + vec3(0., 1., 1.)), j = celH(i + vec3(1.));
    float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = -a + b + c - d + e - g - h + j;
    return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z, du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y)); }
  // reptile skin: cells in space. x: way to the gap between two scales, y: which scale. d: away from its middle
  vec2 celScale(vec3 x, out vec3 d){ vec3 b = floor(x - .5), at = vec3(0.); float f1 = 9., f2 = 9., id = 0.; for (int i = 0; i < 8; i++) { vec3 c = b + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2)), q = c + .5 + (vec3(celH(c), celH(c + 17.3), celH(c + 41.9)) - .5) * .62 - x; float m = dot(q, q); if (m < f1) { f2 = f1; f1 = m; at = q; id = celH(c + 5.1); } else f2 = min(f2, m); } d = at; return vec2(sqrt(f2) - sqrt(f1), id); }
  vec3 celBend(vec3 n, vec3 g){ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1) * (gl_FrontFacing ? 1. : -1.); vec3 s = sign(det) * (dot(g, dFdx(vRest)) * r1 + dot(g, dFdy(vRest)) * r2); return normalize(abs(det) * n - s); }
  `;
  // kind: 1 cloth, 2 hair, 3 skin. sheen: what the painted sheet calls trim is thread of gold and polished leather
  const SHAPE = kind => `
  { float kd1 = ${kind}; celNear = 1. - smoothstep(5., 13., length(vViewPosition));
    if (celNear > .01 && kd1 < 1.5) { vec4 a = celN(vRest * vec3(17., 11., 17.)), b = celN(vRest * vec3(46., 30., 46.) + 7.3); vec3 g = a.yzw * vec3(17., 11., 17.) * .0030 + b.yzw * vec3(46., 30., 46.) * .00055; normal = celBend(normal, g * celNear);
      vec3 w = abs(vRestN); vec2 q = (w.x > w.y && w.x > w.z ? vRest.zy : w.y > w.z ? vRest.xz : vRest.xy) * 290.; float fine = 1. - smoothstep(.22, .62, max(fwidth(q.x), fwidth(q.y))); float tw = sin((q.x + q.y) * 3.1416) * .5 + .5, th = sin((q.x - q.y) * 3.1416 * .5) * .5 + .5;
      celGloss = (a.x - .5) * .10; vec3 dc1 = diffuseColor.rgb; float tone1 = dc1.b / max(dc1.r, .001), bare1 = smoothstep(.28, .42, dc1.r) * smoothstep(.11, .19, tone1) * (1. - smoothstep(.52, .64, tone1)); /* hands and arms are part of the same mesh: no threads on skin */ celWeave = (tw * .65 + th * .35 - .5) * fine * celNear * (1. - bare1) * .8; diffuseColor.rgb *= 1. + celWeave * .13 + (a.x * .6 + b.x * .4 - .5) * .10 * celNear; }
    else if (kd1 > 1.5 && kd1 < 2.5 && celNear > .01) { vec4 a = celN(vRest * vec3(150., 7., 150.)), b = celN(vRest * vec3(420., 9., 420.)); float fine = 1. - smoothstep(.3, .9, fwidth(vRest.x * 150.) + fwidth(vRest.z * 150.)); normal = celBend(normal, a.yzw * vec3(150., 7., 150.) * .00028 * celNear * fine); celWeave = (a.x * .65 + b.x * .35 - .5) * celNear * fine; diffuseColor.rgb *= 1. + celWeave * .20; } if (kd1 > 4.5 && kd1 < 5.5) { float fine = 1. - smoothstep(.25, .8, length(fwidth(vRest * 34.))); if (fine > .01) { vec3 d; vec2 c = celScale(vRest * vec3(34., 30., 34.), d); normal = celBend(normal, d * -.16 * fine); float gap = smoothstep(.02, .22, c.x); celWeave = (c.y - .5) * fine; diffuseColor.rgb *= mix(1., (.58 + .42 * gap) * (.90 + .24 * c.y), fine); } }
    else if (kd1 > 7.5 && celNear > .01) { vec4 a = celN(vRest * vec3(24., 9., 24.)), b = celN(vRest * 62.); diffuseColor.rgb *= 1. + ((a.x - .5) * .22 + (b.x - .5) * .16) * celNear; normal = celBend(normal, (a.yzw * vec3(24., 9., 24.) * .0011 + b.yzw * 62. * .00022) * celNear); }
    else if (kd1 > 3.5 && kd1 < 4.5 && celNear > .01) { vec4 a = celN(vRest * 13.), b = celN(vRest * vec3(90., 26., 90.)); celGloss = (a.x - .5) * .6 + (b.x - .5) * .35; diffuseColor.rgb *= 1. + celGloss * .18 * celNear; }
    else if (kd1 > 6.5 && kd1 < 7.5) { vec4 a = celN(vRest * 5.), b = celN(vRest * 17.); celGloss = a.x * .6 + b.x * .4; normal = celBend(normal, (a.yzw * 5. * .012 + b.yzw * 17. * .0022)); }
    celBase = diffuseColor.rgb; }`;
  const tint = S => 'vec3(' + S.map(x => (x / Math.max(...S)).toFixed(3)) + ')';
  const mat = (T, o) => {
    const all = o.kind === 'all', k = all ? 'cloth' : o.kind || 'cloth', m = new T.MeshLambertMaterial({ vertexColors: !o.map, map: o.map || null, side: T.DoubleSide }), S = SH[k];
    m.onBeforeCompile = s => {
      s.uniforms.sheet = { value: o.sheet || null }; s.uniforms.uNear = window.NEARSKIN || (window.NEARSKIN = { value: 0 }); if (all) { s.vertexShader = 'attribute float kd; varying float vK;' + (o.ao ? 'attribute float shade; varying float vAo;' : '') + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = kd;' + (o.ao ? 'vAo = shade;' : '')).replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nif (kd < .5) vColor.rgb = pow(vColor.rgb, vec3(2.1));\n#endif'); s.fragmentShader = 'varying float vK;' + (o.ao ? 'varying float vAo;' : '') + '\n' + s.fragmentShader; } const has = !!o.sheet;
      s.vertexShader = 'varying vec2 vS; varying vec3 vTrim, vRest, vRestN; attribute vec3 trim;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = uv; vTrim = trim; vRest = position; vRestN = normal;');
      s.fragmentShader = 'varying vec2 vS; varying vec3 vTrim; uniform sampler2D sheet; uniform float uNear; float celBias = 0., celLit = 0., celSun = 0., celWeave = 0., celTrim = 0.; vec3 celBase;\n' + s.fragmentShader.replace('void main() {', RELIEF + '\nvoid main() {').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SHAPE(all ? 'floor(vK + .5)' : k === 'skin' || o.metal ? '3.' /* a blade has no threads */ : k === 'hair' ? '2.' : '1.'))
        .replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );', 'float dotNL = smoothstep(-.012, .030, dot(geometry.normal, directLight.direction) + celBias); celLit = max(celLit, dotNL * step(.02, max(directLight.color.r, directLight.color.g)));\n#if NUM_DIR_LIGHTS > 0\nif (distance(directLight.direction, directionalLights[0].direction) < .001) celSun = max(celSun, clamp(dot(directLight.color, vec3(1.)) / max(dot(directionalLights[0].color, vec3(1.)), .001), 0., 1.));\n#endif\n'))
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${has ? 'vec4 ilm = texture2D(sheet, vS); diffuseColor.rgb = mix(diffuseColor.rgb, vTrim, smoothstep(.35, .65, ilm.b)) * (ilm.r * 1.3); celTrim = smoothstep(.35, .65, ilm.b); celBias = ilm.g > .97 ? 2. : (ilm.g - .5) * 2.2 - .10;' : 'celBias = -.05;' + (o.metal ? ' celTrim = .6;' : '')} ${o.ao ? 'celBias += (vAo - .78) * .75; diffuseColor.rgb *= mix(vec3(.52, .46, .60), vec3(1.), smoothstep(.15, .92, vAo));' : ''} celBase = diffuseColor.rgb;`)
        .replace('#include <output_fragment>', `
          outgoingLight *= .74; float lum = clamp(1.05 * .66 / .74 * (dot(outgoingLight, vec3(.33))) / max(dot(celBase, vec3(.33)), .002), 0., 1.2); // one flat shadow tone with a colour of its own, so shade never turns grey
          outgoingLight *= mix(${all ? `(vK > 2.5 && vK < 3.5 ? ${tint(SH.skin)} : vK > 1.5 && vK < 2.5 ? ${tint(SH.hair)} : ${tint(SH.cloth)})` : tint(S)}, vec3(1.), smoothstep(.45, .95, lum));
          ${all ? 'if (vK > 2.5 && vK < 3.5) outgoingLight *= mix(vec3(1.), vec3(1.38, 1.68, 1.78), uNear * (1. - smoothstep(.45, .95, lum))); // your own arms, seen up close, keep the colour of skin in the shade' : ''}
          vec3 vv = normalize(vViewPosition); float rim = 1. - max(dot(normal, vv), 0.);
          float kind1 = ${all ? 'floor(vK + .5)' : k === 'skin' ? '3.' : k === 'hair' ? '2.' : '1.'};
          #if NUM_DIR_LIGHTS > 0
            vec3 sunL = directionalLights[0].direction, sunC1 = directionalLights[0].color; float side = dot(normal, sunL);
            outgoingLight += sunC1 * smoothstep(.69, .78, rim) * smoothstep(.05, .35, side) * (${all ? '(vK > 3.5 ? vec2(.03, .26) : vK > 2.5 ? vec2(.01, .08) : vK > 1.5 ? vec2(.015, .30) : vec2(.03, .22))' : k === 'cloth' ? 'vec2(.03, .22)' : k === 'hair' ? 'vec2(.015, .30)' : 'vec2(.01, .08)'} * mat3x2(vec2(1., celBase.r), vec2(1., celBase.g), vec2(1., celBase.b))); ${all || k === 'hair' ? (all ? 'if (vK > 1.5 && vK < 2.5) ' : '') + '{ vec3 hv = normalize(directionalLights[0].direction + vv); outgoingLight += directionalLights[0].color * celBase * .30 * smoothstep(.66, .80, dot(normal, hv) + celWeave * .16) * smoothstep(.82, .93, ' + (has ? 'ilm.r' : '1.') + '); }' : ''}
            // light that goes into the body and comes out red beside the edge of the shade, and through thin parts against the sun
            vec3 sunS = sunC1 * mix(.25, 1., celSun) / max(1., max(sunC1.r, sunC1.g) / 1.7); // no sun in the room, no glow in the skin
            if (kind1 > 2.5) { float edge = smoothstep(-.42, -.02, side) * (1. - smoothstep(.02, .34, side)); outgoingLight += sunS * celBase * vec3(.30, .10, .06) * edge * .55; outgoingLight += sunS * celBase * vec3(.55, .18, .11) * pow(max(dot(-sunL, vv), 0.), 3.) * smoothstep(.45, .95, rim) * .8; }
            else outgoingLight += sunC1 * celBase * pow(max(dot(-sunL, vv), 0.), 4.) * smoothstep(.5, .98, rim) * (kind1 > 1.5 ? .55 : .22);
            // roughness: cloth answers with a broad soft sheen, its trim with a small bright one
            if (kind1 < 1.5 || kind1 > 7.5) { float bn = step(7.5, kind1); vec3 hv = normalize(sunL + vv); float nh = max(dot(normal, hv), 0.), bare = 1. - celTrim; outgoingLight += sunC1 * celLit * (celBase * (.10 * bare * pow(nh, 9.) * (1. + celWeave * 1.4 + celGloss * 4.)) + (celBase * .8 + .06) * celTrim * (smoothstep(.90, .97, nh + celGloss * .2) * .55 + pow(nh, 14.) * .22) + bn * (celBase * .5 + .05) * smoothstep(.93, .985, nh) * .6); }
            ${all ? `else if (kind1 > 3.5) { vec3 hv = normalize(sunL + vv); float nh = max(dot(normal, hv), 0.), lit1 = celLit;
              if (kind1 < 4.5) { vec3 rw = inverseTransformDirection(reflect(-vv, normal), viewMatrix); float up = rw.y + celGloss * .22; vec3 sk = vec3(.55, .66, .85), gr = vec3(.16, .13, .15);
                #if NUM_HEMI_LIGHTS > 0
                  sk = hemisphereLights[0].skyColor; gr = hemisphereLights[0].groundColor * .5;
                #endif
                vec3 env = mix(gr, sk, smoothstep(-.14, .10, up)) + sk * .8 * smoothstep(.10, .0, abs(up - .16)); outgoingLight = outgoingLight * .52 + celBase * env * .95 + sunC1 * lit1 * (celBase * .9 + .10) * (smoothstep(.945, .985, nh + celGloss * .03) * .95 + pow(nh, 22.) * .25); }
              else if (kind1 < 5.5) outgoingLight += sunC1 * lit1 * (celBase * .7 + .04) * (smoothstep(.86, .96, nh + celWeave * .10) * .34 + pow(nh, 12.) * .14);
              else if (kind1 < 6.5) outgoingLight = celBase * (1.55 + .75 * (1. - rim));
              else if (kind1 < 7.5) { float in1 = smoothstep(.35, .75, celGloss); outgoingLight = outgoingLight * .72 + celBase * (.22 + .34 * in1) * (sunC1 * .55 + vec3(.25)) + sunC1 * (smoothstep(.93, .97, nh) * .55 * lit1) + vec3(.50, .78, 1.) * (rim * rim) * .42 + sunC1 * celBase * pow(max(dot(-sunL, vv), 0.), 2.) * .5; } }` : ''}
          #endif
          // Fresnel: the sky lights the outline of everyone, from above and behind
          #if NUM_HEMI_LIGHTS > 0
            ${all ? 'if (kind1 < 5.5 || kind1 > 7.5) ' : ''}{ float fr = rim * rim * rim, up = dot(normal, hemisphereLights[0].direction) * .5 + .5; outgoingLight += hemisphereLights[0].skyColor * (celBase * .75 + (kind1 > 2.5 ? .03 : .085)) * fr * mix(.25, 1., up) * (kind1 > 2.5 ? .55 : .95); }
          #endif
          #include <output_fragment>`);
    };
    m.customProgramCacheKey = () => 'cel2' + (o.ao ? 'ao' : '') + (o.metal ? 'me' : '') + (all ? 'all' : k) + !!o.sheet + !!o.map; return m;
  };
  // outline: a thin dark line in a deep version of the piece's own colour
  const ink = (T, w = 1, c, own) => { const m = new T.MeshBasicMaterial({ color: c || 0xffffff, vertexColors: !c, side: T.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float od = -(modelViewMatrix * vec4(position, 1.)).z; transformed += normalize(normal) * clamp(od * .00075, .0008, .008) * ${w.toFixed(3)}${own ? ' * ik' : ''};${own ? ' vInk = ik;' : ''}`); if (own) { s.vertexShader = 'attribute float ik; varying float vInk;\n' + s.vertexShader; s.fragmentShader = 'varying float vInk;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if (vInk < .04) discard;\n#include <map_fragment>'); } s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = diffuseColor.rgb * vec3(.16, .12, .14) + vec3(.012, .006, .010);'); }; m.customProgramCacheKey = () => 'celink' + w + !c + !!own; return m; };
  return { mat, ink };
})();
