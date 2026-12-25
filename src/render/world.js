import * as THREE from 'three';
import { Shapes } from './shapes.js';
import { rnd, clamp, lerp } from './surfaces.js';

export const BACK = -5, FRONT = 0.9, isFloor = b => b.x1 - b.x0 > 100;
const swayTime = { value: 0 }, swayPush = { value: 0 };
/** Shared clock and sideways push for everything soft that grows here. */
export const sway = { time: swayTime, push: swayPush };

/** Bends a plant more the higher it goes, with the surge. */
function soften(material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    before(shader);
    Object.assign(shader.uniforms, { uS: swayTime, uP: swayPush });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uS, uP;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float seed = 0.; 
      #ifdef USE_INSTANCING
        seed = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;
      #endif
      float h = position.y, b = h * h * .32; transformed.x += b * (sin(uS * 1.1 + h * 3.2 + seed) * .34 + uP * 1.5); transformed.z += b * cos(uS * .9 + h * 2.6 + seed) * .22; transformed.y -= b * abs(uP) * .5; }`);
  };
  return material;
}

/** Slow bumps for sand, drifts and patches, from about -1 to 1. */
export const wave = (x, z) => Math.sin(x * 0.31 + z * 0.17) * 0.5 + Math.sin(x * 0.13 - z * 0.37 + 2) * 0.5;
/** Height of the sand above the flat lane the diver walks on. */
const dune = (x, z) => {
  const far = clamp((-z - 4.6) / 10), near = clamp((z - 1.6) / 9);
  return far * (wave(x * 0.6, z) * 0.9 + Math.max(0, -z - 16) * 0.07) + near * (wave(x + 9, z) * 0.7 - near * 1.6) + (Math.abs(z) > 1.5 ? wave(x * 3.1, z * 2.7) * 0.07 : 0);
};

/** Gives every copy its own patch of the texture, so no two stones match. */
function shuffled(material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = s => { before(s); s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    #ifdef USE_INSTANCING
      { vec2 o = fract(instanceMatrix[3].xy * vec2(.713, .391) + instanceMatrix[3].z * .57); vMapUv += o; vNormalMapUv += o; vRoughnessMapUv += o; vMetalnessMapUv += o; }
    #endif`); };
  material.customProgramCacheKey = () => 'shuffled';
  return material;
}
/** Lets a second scan show through in patches. `plane` is the pair of axes the surface lies along. */
export function patchy(material, other, scale, plane = 'xz') {
  const before = material.onBeforeCompile, tex = other.map, p = plane === 'xz' ? 'vW.xz' : '(vW.xy + vW.zz * vec2(1., .13))';
  material.onBeforeCompile = s => { before(s); s.uniforms.uOther = { value: tex }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uOther;').replace('#include <map_fragment>', `#include <map_fragment>
    { float n = texture2D(uN, ${p} * .021).r * .65 + texture2D(uN, ${p} * .11).g * .35; vec3 b = texture2D(uOther, ${p} * ${scale.toFixed(3)}).rgb; diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + n * .6), b * vec3(.95, .86, .72), smoothstep(.56, .68, n + (b.g - .3) * .3)); }`); };
  material.customProgramCacheKey = () => `patchy ${plane} ${scale}`;
  return material;
}

/** Breaks a far wall off along an uneven edge, darker where it broke. Only for `farWall`. */
export function ragged(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = s => {
    before(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float keep; varying float vKeep;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKeep = keep;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKeep;').replace('#include <map_fragment>', `#include <map_fragment>
      { float e = vKeep + (texture2D(uN, vW.xy * .09).r - .5) * 1.5 + (texture2D(uN, vW.yx * .37).g - .5) * .6 + (texture2D(uN, vW.xy * 1.3).r - .5) * .16; if (e < 0.) discard; diffuseColor.rgb *= mix(.35, 1., smoothstep(0., .14, e)); }`);
  };
  material.customProgramCacheKey = () => `ragged ${key}`;
  return material;
}

/** A rough block, one unit each way, with worn edges. */
function block() {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const m = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)), l = v.length(); v.multiplyScalar(lerp(1, 0.62 / l, 0.2 * clamp((l / m - 1) * 1.4)));
    const w = Math.sin(v.x * 7.1 + v.y * 5.3) * Math.sin(v.z * 6.2 + v.y * 3.7) * 0.035; p.setXYZ(i, v.x * (1 + w), v.y * (1 + w), v.z * (1 + w));
  }
  g.computeVertexNormals(); return g;
}

/** Ribbons of kelp from one root: long, thin, ruffled, and one meter tall before scaling. */
function kelpGeometry(ribbons, seed, steps = 14) {
  const s = new Shapes(), colors = [];
  for (let n = 0; n < ribbons; n++) {
    const L = 0.55 + rnd(seed + n) * 0.45, w = 0.012 + rnd(seed + n * 3) * 0.012, lean = 0.12 + rnd(seed + n * 7) * 0.3, turn = n * 2.4 + rnd(seed + n), g = new THREE.PlaneGeometry(1, 1, 2, steps), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const h = p.getY(i) + 0.5, x = p.getX(i) * 2, wide = w * Math.min(1, h * 9 + 0.15) * Math.sqrt(Math.max(0.02, 1 - h ** 6)); p.setXYZ(i, x * wide + (lean * h * h * 0.5 + Math.sin(h * 5.5 + n * 1.9) * 0.05 * h) * L, h * L, Math.abs(x) ** 2 * Math.sin(h * 46 + x * 2 + n) * wide * 0.8 + Math.sin(h * 5 + n) * 0.03 * h); }
    g.computeVertexNormals(); const before = s.positions.length / 3; s.add(g, Math.cos(turn) * 0.012, 0, Math.sin(turn) * 0.012, [0, turn, 0]);
    for (let i = before; i < s.positions.length / 3; i++) { const k = clamp(s.positions[i * 3 + 1]); colors.push(lerp(0.32, 1.15, k), lerp(0.3, 1.1, k), lerp(0.2, 0.6, k)); }
  }
  const g = s.build(); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); return g;
}

/**
 * What every dive is made with: scanned materials, stone, boards, roofs, furniture, seabed and weed, placed around the same solids the rules use.
 * Call `done` last; it returns the finished place.
 */
export function createPlace(state, scans, M, low) {
  const { solids, rooms } = state, group = new THREE.Group(), ground = solids.find(isFloor).y1, walls = new Map(), geometries = [], materials = [], copies = [];
  const own = m => (materials.push(m), m), shape = g => (geometries.push(g), g), o = new THREE.Object3D(), tint = new THREE.Color();
  const stone = own(shuffled(scans.surface('worn_mossy_plasterwall', { color: '#b9ad98' }))), plaster = own(ragged(scans.surface('worn_mossy_plasterwall', { side: THREE.DoubleSide, color: '#c9c2b0' }))), planks = own(scans.surface('weathered_planks', { color: '#cdbfae' })), slate = own(shuffled(scans.surface('roof_slates_02', { color: '#4a5254' }, 0.3)));
  const sand = own(patchy(scans.surface('damp_sand', { color: '#c4b8a2', normalMap: M.sand.normalMap, metalness: 0, normalScale: new THREE.Vector2(1.5, 1.5) }, 0), scans.surface('coast_sand_rocks_02'), 0.2));
  sand.normalMap = sand.normalMap.clone(); sand.normalMap.repeat.setScalar(1 / 4.4);
  const mesh = (g, m, to = group, shadow = true) => { const x = new THREE.Mesh(shape(g), m); x.castShadow = shadow; x.receiveShadow = true; to.add(x); return x; };
  const many = (geometry, material, matrices, to = group, shadow = true, vary = 0) => { const m = new THREE.InstancedMesh(geometry, material, Math.max(1, matrices.length)); matrices.forEach((x, i) => { m.setMatrixAt(i, x); if (vary) { const k = 1 - rnd(i * 1.7 + matrices.length) * vary, warm = 1 + (rnd(i * 3.1) - 0.5) * vary * 0.35; m.setColorAt(i, tint.setRGB(k * warm, k, k / warm)); } }); m.count = matrices.length; m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); copies.push(m); to.add(m); return m; };
  const at = (x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.updateMatrix(); return o.matrix.clone(); };
  const put = (name, x, y, z, turn = 0, size = 1, tilt = 0, roll = 0, keep) => { const g = scans.model(name, keep); g.position.set(x, y, z); g.rotation.set(roll, turn, tilt); g.scale.setScalar(size); if (name.includes('pipes') || z < -6 || (low && (z < -2 || !name.includes('boulder')))) g.traverse(m => { m.castShadow = false; }); group.add(g); return g; };

  // Seabed
  { const g = new THREE.PlaneGeometry(170, 78, low ? 90 : 190, low ? 44 : 90); g.rotateX(-Math.PI / 2); g.translate(20, 0, -27); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, dune(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i), p.getZ(i)); } g.computeVertexNormals(); mesh(g, sand, group, false).position.y = ground; }

  // Stone walls: real blocks, so the cut edge is ragged
  const rough = shape(block()); { const uv = rough.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.75, uv.getY(i) * 0.45); }
  const blocks = (b, to = group, H = 0.42) => {
    const list = [], rows = Math.max(1, Math.round((b.y1 - b.y0) / H)), h = (b.y1 - b.y0) / rows, w = b.x1 - b.x0;
    for (let r = 0; r < rows; r++) for (let z = FRONT - (r % 2 ? 0 : 0.35), i = 0; z > BACK; i++) { const d = (0.55 + rnd(r * 7 + i + b.x0) * 0.45) * H / 0.42, k = rnd(r + i * 13 + b.x0); list.push(at((b.x0 + b.x1) / 2 + (k - 0.5) * 0.07, b.y0 + h * (r + 0.5), z - d / 2 + (i ? 0 : (k - 0.5) * 0.28), w * (0.98 + k * 0.12), h * 1.02, d * 1.01, (k - 0.5) * 0.05, (rnd(i + r) - 0.5) * 0.06, (k - 0.5) * 0.06)); z -= d; }
    many(rough, stone, list, to, true, 0.55);
  };
  const wood = new Shapes();
  /** A beam with some sag and turn, running from one point to another. */
  const beam = (a, b, w, h = w, S = wood) => { const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), l = from.distanceTo(to), g = new THREE.BoxGeometry(w, l, h, 1, 4, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.3 + a[0], uv.getY(i) * l + a[1]); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())); S.add(g, ...from.lerp(to, 0.5).toArray()); return S; };

  /**
   * The far wall of a room. Holes are real: [left, bottom, width, height] or [middle x, middle y, radius], or a function that says whether a point is inside.
   * `whole(x, y)` says how far a point is from a broken edge, in meters; below zero the wall is gone. Use a material made with `ragged`.
   */
  const farWall = (r, material, holes, whole, z = BACK - 0.1, cell = 0.25) => {
    const s = new Shapes(), keep = [], inHole = (x, y) => holes.some(hole => { if (typeof hole === 'function') return hole(x, y); const [a, b, w, h] = hole; return h === undefined ? Math.hypot(x - a, y - b) < w : x > a && x < a + w && y > b && y < b + h; }), f = (a, b) => [a, b, z + wave(a * 3, b * 3) * 0.05];
    for (let x = r.x0; x < r.x1 - 0.01; x += cell) for (let y = r.y0; y < r.y1 - 0.01; y += cell) { const edge = [whole(x, y), whole(x + cell, y), whole(x + cell, y + cell), whole(x, y + cell)]; if (inHole(x + cell / 2, y + cell / 2) || Math.max(...edge) < -0.8) continue; const i = s.positions.length / 3; s.quad(f(x, y), f(x + cell, y), f(x + cell, y + cell), f(x, y + cell), [0, 0, 1]); s.uvs.splice(i * 2, 8, x, y, x + cell, y, x + cell, y + cell, x, y + cell); keep.push(...edge); }
    const g = s.build(); g.setAttribute('keep', new THREE.Float32BufferAttribute(keep, 1)); return mesh(g, material);
  };
  /** A wooden window frame around a hole in the far wall. */
  const frame = ([a, b, w, h], z = BACK - 0.1) => { beam([a - 0.25, b - 0.08, z + 0.12], [a + w + 0.25, b - 0.08, z + 0.12], 0.16, 0.42); beam([a - 0.25, b + h + 0.1, z + 0.12], [a + w + 0.25, b + h + 0.1, z + 0.12], 0.22, 0.3); beam([a, b, z + 0.1], [a, b + h, z + 0.1], 0.12, 0.2); beam([a + w, b, z + 0.1], [a + w, b + h, z + 0.1], 0.12, 0.2); beam([a + w / 2, b, z + 0.08], [a + w / 2 + 0.05, b + h * 0.98, z + 0.08], 0.05); beam([a, b + h * 0.55, z + 0.08], [a + w, b + h * 0.52, z + 0.08], 0.05); };
  /** Boards on joists, with a ragged front edge. */
  const boards = (b, S = wood) => {
    for (let x = b.x0 + 0.1, i = 0; x < b.x1; x += 0.36, i++) { const k = rnd(i + 4); beam([x + 0.17, b.y1 - 0.06, FRONT + (k - 0.4) * 0.5], [x + 0.17, b.y1 - 0.06 + (k - 0.5) * 0.05, BACK], 0.33, 0.08, S); }
    for (let x = b.x0 + 0.5; x < b.x1; x += 1.9) beam([x, b.y0 + 0.16, FRONT + 0.15], [x, b.y0 + 0.16, BACK], 0.24, 0.34, S);
  };
  /** Slates that climb away behind the roof line, with a hole torn in them. `hole` is how far along, from 0 to 1. */
  const slates = (b, hole_ = 0.68, rows = 12) => {
    const w = b.x1 - b.x0;
    const tiles = [], tile = shape(new THREE.BoxGeometry(0.34, 0.035, 0.6, 1, 1, 1)); { const uv = tile.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.12, uv.getY(i) * 0.16); }
    for (let r = 0; r < rows; r++) for (let x = b.x0 - 0.3, i = 0; x < b.x1 + 0.3; x += 0.34, i++) { const k = rnd(r * 31 + i), hole = Math.hypot(x - b.x0 - w * hole_, (r - 7) * 0.7) < 1.9 + k * 0.7; if (k > 0.94 || hole) continue; const z = -1.2 - r * 0.4; tiles.push(at(x + (r % 2) * 0.17, b.y1 + 0.12 + r * 0.24 + k * 0.025, z, 1, 1, 1, 0.55 + (k - 0.5) * 0.08, (rnd(k * 90) - 0.5) * 0.12, (k - 0.5) * 0.05)); }
    many(tile, slate, tiles, group, true, 0.6);
    for (let x = b.x0 + 0.4; x < b.x1; x += 1.5) beam([x, b.y1 - 0.16, -1], [x, b.y1 - 0.16 + rows * 0.242, -1 - rows * 0.408], 0.12, 0.16);
  };
  const free = (x, z) => !(z > -1.7 && z < 1.6) && (z < BACK - 1 || z > 1.6 || !solids.some(b => !isFloor(b) && x > b.x0 - 0.9 && x < b.x1 + 0.9 && b.y0 < ground + 1) && !rooms.some(r => x > r.x0 - 0.6 && x < r.x1 + 0.6));
  /** Rocks, shells and weed all over the seabed. `lush` is how much weed grows, from 0 to 1. */
  const nature = (lush = 1) => {
  // Rocks, stones and shells, thicker in drifts
  const scatter = (part, n, seed, z0, z1, size, sink = 0.2, patch = 0) => { const list = []; for (let i = 0; i < n * 5 && list.length < n; i++) { const x = -40 + rnd(seed + i * 1.31) * 125, z = lerp(z0, z1, rnd(seed + i * 2.17 + 4)); if (!free(x, z) || (patch && wave(x * 1.7 + seed, z * 1.7) < patch)) continue; const s = lerp(size[0], size[1], rnd(seed + i * 3.7) ** 2.5); list.push(at(x, ground + dune(x, z) - s * sink, z, s, s * (0.8 + rnd(i) * 0.4), s, (rnd(i + 1) - 0.5) * 0.3, rnd(i + 2) * 6.3, (rnd(i + 3) - 0.5) * 0.3)); } many(part.geometry, part.material, list, group, !low && z0 < 0); };
  const centred = p => { const g = shape(p.geometry.clone().applyMatrix4(p.matrix)); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, 0, -c.z); return { geometry: g, material: p.material }; }, R = Object.values(scans.models.rock_moss_set_01).map(centred), B = Object.values(scans.models.namaqualand_boulders_01).map(centred), P = centred(scans.models.rock_09.rock_09_LOD0 ?? scans.models.rock_09.LOD0), L = centred(Object.values(scans.models.lambis_shell)[0]);
  R.forEach((p, i) => { scatter(p, low ? 3 : 8, 11 + i * 17, -1.9, -14, [0.22, 1.1]); scatter(p, low ? 2 : 5, 60 + i * 9, 4.2, 7.4, [0.25, 1], 0.3); });
  B.forEach((p, i) => scatter(p, low ? 16 : 80, 200 + i * 31, 3.5, -9, [0.35, 1.7], 0.05, 0.05)); scatter(P, low ? 36 : 150, 300, 4, -9, [1, 6], 0.01, -0.1); scatter(L, low ? 6 : 16, 400, 2.6, -3.5, [1.6, 2.6], 0);

  // Weeds
  const kelp = own(soften(scans.plain({ color: '#7d6c2a', vertexColors: true, roughness: 0.42, side: THREE.DoubleSide, emissive: '#1c1d06' }))), grass = own(soften(scans.plain({ color: '#4a5c30', vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: '#070d04' })));
  const plant = (g, material, n, seed, z0, z1, size, patch) => scatter({ geometry: shape(g), material }, n, seed, z0, z1, size, 0, patch);
  const bends = low ? 8 : 14;
  plant(kelpGeometry(low ? 8 : 11, 1, bends), kelp, (low ? 18 : 44) * lush, 500, -2.6, -13, [2.4, 7.5], 0.12); plant(kelpGeometry(6, 40, bends), kelp, (low ? 12 : 28) * lush, 540, -2.2, -10, [1.6, 5], 0.2); plant(kelpGeometry(low ? 6 : 9, 70, bends), kelp, (low ? 6 : 14) * lush, 580, 3.8, 6.5, [0.6, 1.15], 0.1);
  plant(kelpGeometry(low ? 6 : 10, 20, low ? 4 : 5), grass, (low ? 60 : 210) * lush, 620, 3.6, -8, [0.35, 1.1], 0.22);
  // Weed that hangs from the roof and the pier
  { const list = []; for (const b of solids) { if (isFloor(b) || b.by || b.x1 - b.x0 < 5) continue; for (let x = b.x0 + 0.3; x < b.x1; x += 0.5 + rnd(x) * 1.3) list.push(at(x, b.y0 + 0.1, FRONT - 0.1 - rnd(x + 2) * 3, 0.7, 0.3 + rnd(x + 5) * 1, 0.7, Math.PI, rnd(x) * 6, 0)); } many(shape(kelpGeometry(6, 90, 6)), grass, list, group, false); }
  };
  /** A sailing ship that went down long ago. */
  const ship = (detail, x, y, z, ...turn) => { const g = new THREE.Group(), m = scans.model('dutch_ship_large_02', detail && (k => k.endsWith(detail))); m.rotation.y = -Math.PI / 2; g.add(m); g.position.set(x, y, z); g.rotation.set(...turn); g.traverse(o => { o.castShadow = false; o.material?.color.set('#8a8374'); }); group.add(g); };
  /** A part of the place that falls when `name` is taken. */
  const loose = name => { const g = new THREE.Group(); group.add(g); walls.set(name, g); return g; };

  return {
    rough, shuffled, group, ground, low, stone, plaster, planks, slate, wood, own, shape, mesh, many, at, put, blocks, beam, farWall, frame, boards, slates, nature, ship, loose,
    /** `stuff` is what rubble is made of. */
    done(stuff = stone) {
      mesh(wood.build(), planks);
      return { group, walls, ground, stuff, dispose() { sand.normalMap.dispose(); geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); copies.forEach(m => m.dispose()); } };
    },
  };
}
