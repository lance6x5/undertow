import * as THREE from 'three';
import { Shapes, lathe, rod, chunk } from './shapes.js';
import { rnd } from './surfaces.js';
import { createPlace, BACK } from './world.js';
import { createSteel } from './steel.js';

/** Dive 4: the stern half of the Corrigan. Boilers to the left, the engine under its skylight, the shaft and the screw to the right. */
export function buildEngine(state, scans, M, low) {
  const { solids, rooms } = state, place = createPlace(state, scans, M, low), { group, ground, own, shape, mesh, many, at, put } = place;
  const hull = rooms[0], top = hull.y1, K = createSteel(place, scans, low, hull), { steel, trim, ring, rivet, line, pipe } = K;
  const brass = new Shapes(), dark = new Shapes(), deck = d => -d;

  K.decks(solids, b => b.x0 > 15 && b.x1 < 33.5);
  K.lining([[15.6, 4.4, 3.6], [11.4, 34.4, 3.6]], [[21.4, 13.4, 2.6], [-6.4, 4, 2.2], [3.4, 13.2, 1.5], [10.6, 6.6, 1.2]]);
  K.ends([K.shell(-1, hull.x0 + 0.2, 22, 3, 0.6), K.shell(1, hull.x1 - 0.2, 8, 3.2, 0.5)]); K.screw();

  // Two boilers, face on, with their fire doors open and coal still in the bunker
  for (const [x, turn] of [[5.4, 0], [10.4, 0.05]]) {
    const y = ground + 2.6, r = 2.2, front = -2.1;
    const body = lathe([[0, 0], [r, 0], [r, 2.6], [r * 0.93, 2.78], [0, 2.86]], low ? 24 : 40); body.rotateX(Math.PI / 2); body.rotateZ(turn); body.translate(x, y, front - 2.86); mesh(body, steel);
    for (const z of [-0.12, -1.3, -2.5]) trim.add(ring(r + 0.02, 0.08, 8, 40), x, y, front + z);
    for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14; rivet(x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88, front - 0.02); }
    for (const [dx, dy] of [[-1.15, -0.75], [0, -1.15], [1.15, -0.75]]) {
      trim.add(ring(0.5, 0.09, 8, 24), x + dx, y + dy, front + 0.04); dark.add(new THREE.CircleGeometry(0.48, 24), x + dx, y + dy, front + 0.03);
      for (let i = -2; i <= 2; i++) trim.add(rod([x + dx + i * 0.16, y + dy - 0.2, front + 0.06], [x + dx + i * 0.16, y + dy - 0.2, front - 0.3], 0.03, 0.03, 5));
      trim.add(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 24), x + dx + 0.72, y + dy, front + 0.42, [Math.PI / 2, 0, 1.15 + rnd(x + dx) * 0.3]);
    }
    brass.add(ring(0.27, 0.05, 8, 24), x, y + 0.75, front + 0.12).add(rod([x, y + 0.75, front + 0.14], [x + 0.13, y + 0.9, front + 0.14], 0.018)); dark.add(new THREE.CircleGeometry(0.26, 24), x, y + 0.75, front + 0.11);
    for (const e of [-0.62, 0.62]) brass.add(rod([x + e, y + 0.4, front + 0.14], [x + e, y + 1.1, front + 0.14], 0.035)).add(ring(0.12, 0.025, 6, 14), x + e, y + 0.36, front + 0.16);
    trim.box(x, y + r + 0.6, front - 1.4, 1.5, 2.6, 1.3).box(x, ground + 0.25, front - 1.3, 2.6, 0.5, 2.2);
  }
  { const lumps = [], g = shape(chunk(0.34, 0.26, 0.3, 3)), coal = own(scans.plain({ color: '#0c0f10', roughness: 0.4, metalness: 0.3 })); for (let i = 0; i < (low ? 70 : 170); i++) { const k = rnd(i * 1.7), x = 3 + k * 3.6, z = -1.7 - rnd(i + 0.4) * 0.5 - rnd(i * 2.3) * 0.4; lumps.push(at(x, ground + 0.08 + (1 - k) ** 1.4 * rnd(i * 3.1) * 1, z, 0.6 + rnd(i + 7) * 0.9, 0.6 + rnd(i + 8) * 0.8, 0.8, i, i * 2, i * 3)); } many(g, coal, lumps, group, false); }
  trim.add(rod([7.9, ground, -1.6], [8.5, ground + 1.7, -1.9], 0.03)).box(7.8, ground + 0.1, -1.55, 0.34, 0.05, 0.42);

  // The engine, two storeys high under its broken skylight
  K.engine(20.6, -3.3, 2.05);
  { // What ties the three cylinders into one machine: bed, frame, valve chests, slides, cranks and steam pipes
    const Z = -3.3, X = i => 20.6 + i * 3.485, y = h => ground + h, mid = X(1);
    trim.box(mid, y(0.35), Z, 11.4, 0.7, 3).box(mid, y(0.75), Z + 1.35, 11.6, 0.12, 0.4); for (let x = mid - 5.4; x < mid + 5.6; x += 0.6) rivet(x, y(0.5), Z + 1.52);
    for (const z of [-0.95, 0.95]) trim.box(mid, y(5.35), Z + z, 10.6, 0.5, 0.26).box(mid, y(5.08), Z + z, 10.6, 0.07, 0.5).box(mid, y(5.62), Z + z, 10.6, 0.07, 0.5);
    for (let i = 0; i < 3; i++) {
      const r = (0.46 + i * 0.12) * 2.05 * 1.12, x = X(i);
      for (const h of [5.98, 7.72]) brass.add(ring(r + 0.02, 0.055, 6, 36), x, y(h), Z, [Math.PI / 2, 0, 0]);
      for (let j = 0; j < 9; j++) { const a = j * Math.PI / 8; brass.add(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 6), x + Math.cos(a) * r * 0.86, y(8), Z + Math.sin(a) * r * 0.86); }
      trim.box(x - 0.32, y(3.8), Z + 0.75, 0.16, 2.5, 0.22).box(x + 0.32, y(3.8), Z + 0.75, 0.16, 2.5, 0.22); trim.box(x + (i - 1) * 0.12, y(3.1 + i * 0.35), Z + 0.62, 0.8, 0.5, 0.5);
      for (const e of [-0.5, 0.5]) trim.box(x + e, y(1.45 + (i - 1) * 0.32), Z, 0.24, 1.5, 0.7).add(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 24), x + e * 1.9, y(1.45), Z, [0, 0, Math.PI / 2]);
      trim.add(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 18), x, y(1.45 + (i - 1) * 0.62), Z, [0, 0, Math.PI / 2]);
      if (i < 2) { const gap = x + 1.74; trim.box(gap, y(6.75), Z + 0.35, 1.05, 1.7, 1.2); trim.box(gap, y(6.75), Z + 0.97, 0.8, 1.4, 0.06); for (const [a, b] of [[-0.3, -0.55], [0.3, -0.55], [-0.3, 0.55], [0.3, 0.55]]) brass.add(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), gap + a, y(6.75 + b), Z + 1.02, [Math.PI / 2, 0, 0]); trim.add(new THREE.TorusGeometry(1.1, 0.2, low ? 6 : 10, 18, Math.PI), gap, y(8.1), Z - 0.3).add(ring(0.3, 0.07, 6, 16), gap - 1.1, y(8.12), Z - 0.3, [Math.PI / 2, 0, 0]).add(ring(0.3, 0.07, 6, 16), gap + 1.1, y(8.12), Z - 0.3, [Math.PI / 2, 0, 0]).add(rod([gap, y(5.9), Z + 0.6], [gap - 0.5, y(1.7), Z + 0.5], 0.07)); }
    }
    for (const h of [5.75, 6.6]) brass.add(rod([mid - 5.3, y(h - 0.35), Z + 1.75], [mid + 5.3, y(h - 0.35), Z + 1.75], 0.028, 0.028, 6)); for (let x = mid - 5.3; x < mid + 5.4; x += 2.12) brass.add(rod([x, y(5.35), Z + 1.75], [x, y(6.25), Z + 1.75], 0.03, 0.03, 6)); trim.box(mid, y(5.33), Z + 1.5, 10.8, 0.06, 0.7);
  }
  for (const [x, y, s] of [[17.5, 3.1, 0.5], [31.7, 2.2, 0.42], [31.7, 3.6, 0.32]]) { brass.add(ring(s, 0.05, 8, 26), x, ground + y, -2.4); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; brass.add(rod([x, ground + y, -2.4], [x + Math.cos(a) * s, ground + y + Math.sin(a) * s, -2.4], 0.022, 0.022, 5)); } trim.add(rod([x, ground + y, -2.4], [x, ground + y, -4.9], 0.06)); }
  for (const x of [20, 26]) trim.box(x + (x < 23 ? -0.1 : 0.1), top + 0.35, -2, 0.16, 0.9, 5.8);
  trim.box(23, top + 0.35, BACK + 0.15, 6.2, 0.9, 0.16).add(rod([20, top + 2.3, -2.6], [26, top + 2.1, -2.6], 0.08));
  for (let i = 0; i <= 7; i++) { const x = 20 + i * 0.857, bent = rnd(i * 4.1) > 0.7 ? -0.9 : 0; trim.add(rod([x, top + 0.8, BACK + 0.15], [x + bent * 0.4, top + 2.3 + bent, -2.6], 0.045)); if (rnd(i + 2) > 0.45) trim.add(rod([x, top + 2.3, -2.6], [x, top + 1.5 + bent * 0.3, -1.4], 0.045)); }
  line([21.4, top, -3], [21.8, deck(43.5), -2.8], 0); line([24.8, top, -3], [24.6, deck(45), -3], 0); trim.add(ring(0.24, 0.05, 8, 14, Math.PI * 1.5), 24.6, deck(45.2), -3);

  // Steam lines, and the shaft that runs aft to the screw
  pipe(deck(39), 3, 15, 0.26, -4); pipe(deck(39.2), 15.6, 32.8, 0.26, -4); pipe(deck(40), 16, 33, 0.12, -4.3); pipe(deck(39.4), 34, 45, 0.1, -4.4); pipe(deck(50), 34, 45, 0.18, -4.3); pipe(deck(50.5), 34, 45, 0.09, -4.2);
  for (const x of [5.4, 10.4]) trim.add(rod([x, deck(47.4), -3.6], [x, deck(39.1), -4], 0.2));
  trim.add(rod([31.4, ground + 1.45, -3.3], [46.4, ground + 1.6, -3.6], 0.3, 0.3, 14)); for (let x = 34.6; x < 45; x += 3.4) trim.box(x, ground + 0.6, -3.4, 0.9, 1.3, 1.3).add(ring(0.42, 0.13, 8, 20), x, ground + 1.5, -3.4, [0, Math.PI / 2, 0]).add(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 20), x + 1.7, ground + 1.52, -3.45, [0, 0, Math.PI / 2]);
  if (!low) for (const [x, y, s] of [[13, deck(46.6), 1.5], [18.2, deck(43.4), 1.4], [35, deck(52.6), 1.5], [41.6, deck(52.8), 1.4]]) put('modular_industrial_pipes_01', x, y, BACK + 0.35, 0, s);

  // What the engineers left, by deck
  const cabin = deck(42), flat = deck(47.4);
  for (const [n, x, y, z, turn, size, tilt = 0] of [
    ['GothicCabinet_01', 44.3, cabin - 0.05, 0.7, -0.1, 0.85, -0.03], ['WoodenTable_01', 41.6, cabin, 1.2, 0.1, 1.2], ['WoodenChair_01', 40, cabin, 1.4, 0.8, 0.55], ['Lantern_01', 41.2, cabin + 0.66, 1.2, 0.4, 1.4], ['metal_jug', 42, cabin + 0.65, 1.2, 1, 0.9],
    ['wooden_crate_01', 35, flat, 1.1, 0.3, 1.3], ['wooden_crate_02', 36.6, flat, 1.3, 1.1, 1.1], ['wine_barrel_01', 40, flat, 1, 0, 1], ['wine_barrel_01', 4.2, flat, 1, 0, 1.05], ['wooden_crate_02', 8.8, flat, 1.2, 0.5, 1.2],
    ['wooden_crate_01', 39.4, ground - 0.1, 3.2, 0.5, 1.3, 0.1], ['wine_barrel_01', 43.8, ground + 0.2, 2.6, 0.4, 1, 1.5],
  ]) put(n, x, y, BACK + z, turn, size, tilt);

  // Her funnel and rails above, and the seabed around her
  K.funnel(9.6, -3.4); line([11, top + 6.4, -3.3], [19, top + 0.9, -4.6], 0.4); line([10.6, top + 6.2, -3.3], [-8, top + 2, -6], 0.9);
  for (let x = hull.x0; x < hull.x1; x += 1.5) { if ((x > 18.4 && x < 26.4) || rnd(x * 3.3) > 0.86) continue; trim.add(rod([x, top, BACK + 0.1], [x + (rnd(x) - 0.5) * 0.2, top + 1.1, BACK + 0.1], 0.035, 0.03, 6)); for (const y of [0.4, 0.75, 1.08]) if (rnd(x + y * 7) > 0.2) trim.add(rod([x, top + y, BACK + 0.1], [x + 1.5, top + y, BACK + 0.1], 0.024, 0.024, 5)); }
  K.litter();
  for (const [x, z, s, t] of [[-10, 3.4, 1.5, 1], [61, -9, 3, 2], ...(low ? [] : [[54, 3.6, 1.2, 4], [68, -14, 4.4, 0.6], [-26, -13, 4, 3]])]) put('namaqualand_boulder_04', x, ground - s * 0.35, z, t, s);
  mesh(brass.build(), M.brass, group, false); mesh(dark.build(), own(new THREE.MeshStandardMaterial({ color: '#04090a', roughness: 0.35 })), group, false);
  K.done();
  place.nature(0.5);
  return place.done(steel);
}
