import * as THREE from 'three';

const TAU = Math.PI * 2, mod = (a, b) => ((a % b) + b) % b;
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Repeatable random number from 0 to 1 for scenery. */
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

const grids = new Map();
/** Random values for one noise scale, kept so each is worked out once. */
function gridFor(per) {
  let g = grids.get(per);
  if (!g) { g = new Float32Array(per * per); for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) g[j * per + i] = hash(i, j + per * 57); grids.set(per, g); }
  return g;
}
/** Noise that tiles: u and v run from 0 to 1 and wrap at `per` cells. */
function noise(u, v, per) {
  per = Math.round(per);
  const G = gridFor(per);
  const x = u * per, y = v * per, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  const i0 = mod(i, per), i1 = mod(i + 1, per), j0 = mod(j, per) * per, j1 = mod(j + 1, per) * per;
  return lerp(lerp(G[j0 + i0], G[j0 + i1], a), lerp(G[j1 + i0], G[j1 + i1], a), b);
}
function fbm(u, v, per = 4, octaves = 4) {
  let sum = 0, amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) { sum += amp * noise(u, v, per); total += amp; amp *= 0.5; per *= 2; }
  return sum / total;
}

const tint = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)], blend = (a, b, k) => { k = clamp(k); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; };

/** One height function gives color, bump and wetness maps, so light and surface always agree. `metres` is the size of one repeat. */
function surface(fn, { size = 256, metres = 1, bump = 2, side } = {}) {
  const N = size, H = new Float32Array(N * N), layers = [0, 1, 2].map(() => new Uint8Array(N * N * 4));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = fn(x / N, y / N), i = y * N + x;
    H[i] = o.h;
    const [color, , wet] = layers, k = i * 4;
    color[k] = o.c[0]; color[k + 1] = o.c[1]; color[k + 2] = o.c[2]; color[k + 3] = 255;
    wet[k + 1] = clamp(o.r) * 255; wet[k + 2] = (o.m ?? 0) * 255; wet[k + 3] = 255;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = (H[y * N + mod(x - 1, N)] - H[y * N + mod(x + 1, N)]) * bump * N / 128, ny = (H[mod(y - 1, N) * N + x] - H[mod(y + 1, N) * N + x]) * bump * N / 128, m = 1 / Math.sqrt(nx * nx + ny * ny + 1), k = (y * N + x) * 4, normal = layers[1];
    normal[k] = (nx * m * 0.5 + 0.5) * 255; normal[k + 1] = (ny * m * 0.5 + 0.5) * 255; normal[k + 2] = (m * 0.5 + 0.5) * 255; normal[k + 3] = 255;
  }
  const [map, normalMap, rough] = layers.map((data, i) => {
    const t = new THREE.DataTexture(data, N, N);
    Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
    if (i === 0) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.setScalar(1 / metres);
    return t;
  });
  return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, side: side ?? THREE.FrontSide });
}

const time = { value: 0 }, caustic = { value: null }, glow = { value: 1 }, grime = { value: null };
/** Shared clock and strength of the light that ripples down from the surface. */
export const ripple = { time, caustic, glow };

/**
 * Adds moving light from the surface to a material, on whatever faces up.
 * `age` is how much silt and weed has settled on it, from 0 to 1.
 */
export function drown(material, age = 0) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uT: time, uC: caustic, uG: glow, uN: grime, uAge: { value: age } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 w4 = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        w4 = instanceMatrix * w4;
      #endif
      vW = (modelMatrix * w4).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uC, uN; uniform float uT, uG, uAge;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 wn = inverseTransformDirection(normal, viewMatrix); float gn = texture2D(uN, vW.xz * .23 + vW.y * .17).r * .6 + texture2D(uN, vW.xz * .9 + vW.y * vec2(.8, .5)).g * .4;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))) * vec3(.86, 1., .82), uAge * .45);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.25, .22, .15), vec3(.12, .125, .06), smoothstep(.45, .62, gn)), uAge * smoothstep(.35, .95, wn.y * .75 + gn * .75));
        vec2 cq = vW.xz * .16 + vW.y * vec2(.05, .03);
        float ca = min(texture2D(uC, cq + uT * vec2(.013, .021)).r, texture2D(uC, cq * 1.27 - uT * vec2(.017, .011)).r);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(.55, 1., .9) * ca * uG * (max(wn.y, 0.) + .12); }`);
  };
  return material;
}

/** The bright web that ripples make, from distances between random points. */
function causticTexture() {
  const N = 256, P = 8, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * P, v = y / N * P; let a = 9, b = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = Math.floor(u) + i, cy = Math.floor(v) + j, d = Math.hypot(cx + hash(mod(cx, P), mod(cy, P)) - u, cy + hash(mod(cx, P) + 31, mod(cy, P) + 17) - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const k = (y * N + x) * 4; data[k] = clamp(1 - (b - a) * 1.9) ** 3 * 255; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N);
  return Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
}

/** Every material below the surface. All of them come from the same noise. */
export function createSurfaces(size = 512) {
  caustic.value ??= causticTexture();
  grime.value ??= noiseTexture();
  const metal = (a, rust, amount, o) => surface((u, v) => { const n = fbm(u, v, 8, 5), m = smooth(1 - amount - 0.12, 1 - amount + 0.12, fbm(u + 0.37, v, 4, 5)), g = noise(u, v, 90); return { h: n * 0.16 + m * (0.25 + g * 0.35), c: tint(blend(a, blend(rust, tint(rust, 0.45), noise(u, v, 40)), m), 0.7 + n * 0.55), r: clamp(lerp(0.28 + n * 0.22, 0.92, m)), m: 1 - m * 0.9 }; }, o);
  const rough = (a, b, per, r0, r1, o) => surface((u, v) => { const n = fbm(u, v, per, 5), g = noise(u, v, 128); return { h: n * 0.8 + g * 0.2, c: blend(a, b, n * 1.5 - 0.25 + (g - 0.5) * 0.3), r: lerp(r0, r1, n) }; }, o);
  const cloth = (a, metres) => surface((u, v) => { const w = Math.sin(u * TAU * 48) * Math.sin(v * TAU * 48), n = fbm(u, v, 6, 4); return { h: w * 0.16 + n * 0.4, c: tint(a, 0.55 + n * 0.75 + w * 0.09), r: 0.8 + n * 0.2 }; }, { size: 256, metres, bump: 1.6, side: THREE.DoubleSide });
  // Riveted plate: seams, rivets and rust that runs down from them.
  const plate = surface((u, v) => {
    const R = 3, C = 2, row = Math.floor(v * R), x = u * C + (row % 2) * 0.5, col = Math.floor(x), fx = x - col, fy = v * R - row, id = hash(mod(col, C) + 3, row), n = fbm(u, v, 8, 5), seam = Math.min(fx * 1.5, (1 - fx) * 1.5, fy, 1 - fy);
    const near = seam < 0.1 ? 1 : 0, rv = Math.hypot(((seam === fy || seam === 1 - fy ? fx * 14 : fy * 10) % 1) - 0.5, (seam - 0.055) * 12), rivet = near * smooth(0.34, 0.2, rv), rust = smooth(0.3, 0.66, fbm(u + 0.37, v * 0.5, 5, 5) + (0.16 - Math.min(seam, 0.16)) * 1.2), pit = noise(u, v, 90);
    return { h: smooth(0, 0.03, seam) * 0.35 + rivet * 0.5 + n * 0.2 + rust * pit * 0.4, c: tint(blend(tint([74, 92, 92], 0.8 + id * 0.3), blend([138, 72, 38], [58, 32, 22], pit), rust), 0.6 + n * 0.65), r: lerp(0.36 + n * 0.2, 0.92, rust), m: 0.85 - rust * 0.75 };
  }, { size, metres: 4, bump: 2.6 });
  const planks = surface((u, v) => { const B = 7, x = u * B, i = Math.floor(x), f = x - i, id = hash(i, 5), line = noise(u, v, 128) * 0.5 + noise(u, v * 0.125, 64) * 0.5, n = fbm(u, v, 8, 4), gap = smooth(0, 0.06, Math.min(f, 1 - f)), slime = smooth(0.52, 0.72, fbm(u, v + 0.4, 4, 4)); return { h: gap * 0.5 + line * 0.35 + n * 0.25, c: tint(blend(blend([112, 86, 60], [56, 44, 34], line * 0.8 + id * 0.5 - 0.1), [62, 78, 46], slime * 0.6), gap * 0.75 + 0.25), r: lerp(0.5, 0.95, n) }; }, { size, metres: 2, bump: 2.4 });
  const bricks = surface((u, v) => { const R = 16, C = 8, row = Math.floor(v * R), x = u * C + (row % 2) * 0.5, col = Math.floor(x), fx = x - col, fy = v * R - row, k = smooth(0.05, 0.17, Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy) + (fbm(u, v, 32, 2) - 0.5) * 0.12), id = hash(mod(col, C), row), n = fbm(u, v, 16, 4), slime = smooth(0.5, 0.75, fbm(u, v, 3, 4)); return { h: k * (0.55 + id * 0.16) + n * 0.25, c: tint(blend(blend([88, 92, 84], tint(blend([134, 78, 58], [92, 56, 46], id), 0.62 + n * 0.6), k), [54, 76, 56], slime * 0.6), 0.7 + n * 0.5), r: 0.62 + n * 0.3 }; }, { size, metres: 2.4, bump: 2.2 });
  const all = {
    wood: planks, steel: plate, brick: bricks,
    sand: surface((u, v) => { const n = fbm(u, v, 6, 5), r = Math.sin((v * 14 + fbm(u, v, 4, 3) * 4) * TAU) * 0.5 + 0.5; return { h: r * 0.35 + n * 0.6, c: blend([84, 86, 68], [162, 152, 116], n * 0.8 + r * 0.25), r: 0.95 }; }, { size, metres: 7, bump: 2 }),
    rock: rough([72, 82, 74], [32, 42, 42], 7, 0.7, 1, { metres: 2.5, bump: 4 }),
    rust: metal([70, 82, 80], [128, 64, 34], 0.6, { size: 256, metres: 1.4, bump: 2.2 }),
    copper: metal([214, 126, 72], [64, 122, 102], 0.3, { size: 256, metres: 1, bump: 1 }),
    brass: metal([214, 164, 82], [70, 104, 80], 0.26, { size: 256, metres: 0.8, bump: 1 }),
    lead: metal([88, 92, 96], [62, 58, 50], 0.4, { size: 128, metres: 0.6 }),
    clay: rough([166, 104, 70], [104, 70, 52], 8, 0.6, 0.95, { size: 128, metres: 1, bump: 2 }),
    canvas: cloth([170, 144, 102], 0.7), net: cloth([104, 90, 62], 0.35),
    skin: surface((u, v) => { const n = fbm(u, v, 10, 4), s = smooth(0.55, 0.7, noise(u, v, 22)); return { h: n * 0.6 + s * 0.3, c: blend([34, 46, 48], [92, 98, 76], n * 0.8 + s * 0.3 - 0.2), r: 0.28 + n * 0.25 }; }, { size: 256, metres: 1.2, bump: 1.6 }),
  };
  for (const m of Object.values(all)) drown(m);
  all.rubber = drown(new THREE.MeshStandardMaterial({ color: '#2b2521', roughness: 0.55 }));
  all.glass = new THREE.MeshStandardMaterial({ color: '#04181c', roughness: 0.08, metalness: 0.6 });
  return all;
}

/** Tileable noise for the sky and the dark, so shaders read a texture instead of computing it per pixel. */
export function noiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4; data[k] = fbm(x / N, y / N, 4, 6) * 255; data[k + 1] = fbm(x / N + 0.31, y / N, 9, 4) * 255; data[k + 3] = 255; }
  const t = new THREE.DataTexture(data, N, N);
  return Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
}
