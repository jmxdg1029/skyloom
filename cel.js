// Crisp two-tone anime shading for people. sheet: R = painted detail (value*1.3 multiplies the colour), G = shadow bias (.5 neutral, lower falls into shadow sooner, 1 never), B = trim mask (blends the vertex colour to the trim colour).
// CEL.mat(T, { sheet, kind: 'cloth'|'hair'|'skin', map })   vertex attributes: color (base), trim (vec3), uv      CEL.ink(T, w) the drawn outline
window.CEL = (() => {
  const SH = { cloth: [.50, .44, .56], hair: [.50, .42, .52], skin: [.86, .60, .54] };
  const tint = S => 'vec3(' + S.map(x => (x / Math.max(...S)).toFixed(3)) + ')';
  const mat = (T, o) => {
    const all = o.kind === 'all', k = all ? 'cloth' : o.kind || 'cloth', m = new T.MeshLambertMaterial({ vertexColors: !o.map, map: o.map || null, side: T.DoubleSide }), S = SH[k];
    m.onBeforeCompile = s => {
      s.uniforms.sheet = { value: o.sheet || null }; s.uniforms.uNear = window.NEARSKIN || (window.NEARSKIN = { value: 0 }); if (all) { s.vertexShader = 'attribute float kd; varying float vK;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = kd;').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nif (kd < .5) vColor.rgb = pow(vColor.rgb, vec3(2.1));\n#endif'); s.fragmentShader = 'varying float vK;\n' + s.fragmentShader; } const has = !!o.sheet;
      s.vertexShader = 'varying vec2 vS; varying vec3 vTrim; attribute vec3 trim;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = uv; vTrim = trim;');
      s.fragmentShader = 'varying vec2 vS; varying vec3 vTrim; uniform sampler2D sheet; uniform float uNear; float celBias = 0., celLit = 0.; vec3 celBase;\n' + s.fragmentShader
        .replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );', 'float dotNL = smoothstep(-.012, .030, dot(geometry.normal, directLight.direction) + celBias); celLit = max(celLit, dotNL * step(.02, max(directLight.color.r, directLight.color.g)));'))
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${has ? 'vec4 ilm = texture2D(sheet, vS); diffuseColor.rgb = mix(diffuseColor.rgb, vTrim, smoothstep(.35, .65, ilm.b)) * (ilm.r * 1.3); celBias = ilm.g > .97 ? 2. : (ilm.g - .5) * 2.2 - .10;' : 'celBias = -.05;'} celBase = diffuseColor.rgb;`)
        .replace('#include <output_fragment>', `
          outgoingLight *= .74; float lum = clamp(1.05 * .66 / .74 * (dot(outgoingLight, vec3(.33))) / max(dot(celBase, vec3(.33)), .002), 0., 1.2); // one flat shadow tone with a colour of its own, so shade never turns grey
          outgoingLight *= mix(${all ? `(vK > 2.5 ? ${tint(SH.skin)} : vK > 1.5 ? ${tint(SH.hair)} : ${tint(SH.cloth)})` : tint(S)}, vec3(1.), smoothstep(.45, .95, lum));
          ${all ? 'if (vK > 2.5) outgoingLight *= mix(vec3(1.), vec3(1.38, 1.68, 1.78), uNear * (1. - smoothstep(.45, .95, lum))); // your own arms, seen up close, keep the colour of skin in the shade' : ''}
          vec3 vv = normalize(vViewPosition); float rim = 1. - max(dot(normal, vv), 0.);
          #if NUM_DIR_LIGHTS > 0
            float side = dot(normal, directionalLights[0].direction); outgoingLight += directionalLights[0].color * smoothstep(.72, .77, rim) * smoothstep(.05, .35, side) * (${all ? '(vK > 2.5 ? vec2(.01, .08) : vK > 1.5 ? vec2(.015, .30) : vec2(.03, .22))' : k === 'cloth' ? 'vec2(.03, .22)' : k === 'hair' ? 'vec2(.015, .30)' : 'vec2(.01, .08)'} * mat3x2(vec2(1., celBase.r), vec2(1., celBase.g), vec2(1., celBase.b))); ${all || k === 'hair' ? (all ? 'if (vK > 1.5 && vK < 2.5) ' : '') + '{ vec3 hv = normalize(directionalLights[0].direction + vv); outgoingLight += directionalLights[0].color * celBase * .30 * smoothstep(.66, .80, dot(normal, hv)) * smoothstep(.82, .93, ' + (has ? 'ilm.r' : '1.') + '); }' : ''}
          #endif
          #include <output_fragment>`);
    };
    m.customProgramCacheKey = () => 'cel' + (all ? 'all' : k) + !!o.sheet + !!o.map; return m;
  };
  // outline: a thin dark line in a deep version of the piece's own colour
  const ink = (T, w = 1, c) => { const m = new T.MeshBasicMaterial({ color: c || 0xffffff, vertexColors: !c, side: T.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float od = -(modelViewMatrix * vec4(position, 1.)).z; transformed += normalize(normal) * clamp(od * .00075, .0008, .008) * ${w.toFixed(3)};`); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = diffuseColor.rgb * vec3(.16, .12, .14) + vec3(.012, .006, .010);'); }; m.customProgramCacheKey = () => 'celink' + w + !c; return m; };
  return { mat, ink };
})();
