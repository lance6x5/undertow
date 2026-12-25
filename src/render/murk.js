import * as THREE from 'three';

/** Color of open water in one direction: bright toward the surface and the sun, nearly black below. */
export const WATER = `vec3 openWater(vec3 base, vec3 dir){ dir = normalize(dir); float up = smoothstep(-.42, .62, dir.y), sun = pow(max(0., dot(dir, normalize(vec3(.28, .5, -1.)))), 7.);
  return base * mix(.16, 1.55, up * up) + base * vec3(1.1, 1.35, 1.2) * sun * 1.5; }`;

/**
 * Replaces the plain fog in every material. Water swallows red first, then green, then blue, so far things fade toward blue-green
 * and take on the color of the water behind them. Runs once, before any material is compiled.
 */
export function installMurk() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vMurk;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\nvMurk = mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor; varying vec3 vMurk; uniform float fogDensity;\n${WATER}\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG
    { float far = max(0., length(vMurk) - 9.); vec3 keep = exp(-far * fogDensity * vec3(3.4, 1.35, 1.2)); gl_FragColor.rgb = gl_FragColor.rgb * keep + openWater(fogColor, vMurk) * (1. - keep); }
  #endif`;
}
