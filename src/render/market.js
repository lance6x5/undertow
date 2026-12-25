import * as THREE from 'three';
import { Shapes, lathe, rod } from './shapes.js';
import { rnd } from './surfaces.js';
import { createBrick } from './brick.js';
import { createPlace, isFloor, BACK, FRONT } from './world.js';

/** Dive 5: the bakery, the market hall with its stalls, and the inn, on a street no light reaches. */
export function buildMarket(state, scans, M, low) {
  const { solids, rooms } = state, place = createPlace(state, scans, M, low), { group, ground, own, mesh, put, beam, loose } = place, K = createBrick(place, scans, low);
  const [bakery, inn] = rooms, { metal, dark } = K, y = d => -d, plain = own(scans.surface('hessian_230', { color: '#b9b29a', side: THREE.DoubleSide }, 0.3)), dyed = own(scans.surface('hessian_230', { color: '#2f6a66', side: THREE.DoubleSide }, 0.3)), pale = new Shapes(), teal = new Shapes();

  /** A striped awning: cloth over a frame, with a scalloped edge that hangs down in front. */
  const awning = b => {
    const n = Math.round((b.x1 - b.x0) / 0.4), w = (b.x1 - b.x0) / n;
    for (let i = 0; i < n; i++) {
      const x = b.x0 + i * w, S = i % 2 ? pale : teal, sag = Math.sin((i + 0.5) / n * Math.PI) * 0.1, torn = rnd(i + b.x0) > 0.86; if (torn) continue;
      S.quad([x, b.y1 - sag, FRONT], [x + w, b.y1 - sag, FRONT], [x + w, b.y1 + 0.9, BACK + 1.2], [x, b.y1 + 0.9, BACK + 1.2], [0, 1, 0.2]);
      S.quad([x, b.y1 - sag, FRONT], [x + w, b.y1 - sag, FRONT], [x + w * 0.86, b.y0 - 0.12 - rnd(i) * 0.15, FRONT + 0.04], [x + w * 0.14, b.y0 - 0.12 - rnd(i) * 0.15, FRONT + 0.04], [0, 0, 1]);
    }
    for (const x of [b.x0 + 0.05, b.x1 - 0.05]) { beam([x, b.y1 - 0.12, FRONT - 0.05], [x, b.y1 + 0.8, BACK + 1.2], 0.09); beam([x, ground - 0.2, BACK + 1.25], [x, b.y1 + 0.85, BACK + 1.25], 0.13); beam([x, b.y1 - 1.6, BACK + 1.3], [x, b.y1 + 0.1, -1.6], 0.08); }
    beam([b.x0, b.y1 - 0.12, FRONT - 0.05], [b.x1, b.y1 - 0.12, FRONT - 0.05], 0.09);
  };
  for (const b of solids) {
    if (isFloor(b)) continue;
    const w = b.x1 - b.x0;
    if (w < 1) K.wall(b);
    else if (b.y1 - b.y0 < 0.45) awning(b);
    else if (b.by) { const s = new Shapes(); place.boards(b, s); mesh(s.build(), place.planks, loose(b.by)); }
    else { place.boards(b); if (b.x0 === 20.6) place.slates(b, 0.2, low ? 8 : 12); else if (rooms.some(r => Math.abs(r.y1 - b.y1) < 0.05)) { beam([b.x0 - 0.2, b.y0 + 0.24, FRONT - 0.1], [b.x1 + 0.2, b.y0 + 0.2, FRONT - 0.1], 0.36, 0.3); place.slates(b, b.x0 < 20 ? 0.75 : 0.3, 12); } }
  }

  // The market hall: iron columns and arches, and a turret for the clock
  const roof = y(61.6), cols = [21.2, 26.8, 32.4];
  for (const x of cols) for (const z of [-1.9, -4.7]) {
    metal.add(lathe([[0.34, 0], [0.34, 0.25], [0.17, 0.5], [0.13, 1.2], [0.11, 7.6], [0.24, 8], [0.28, 8.2]], low ? 10 : 16), x, ground, z).add(new THREE.CylinderGeometry(0.1, 0.1, roof - ground - 8, 8), x, (roof + ground + 8) / 2, z);
    for (const e of [-1, 1]) if (x + e * 5 > 20 && x + e * 5 < 33.6) metal.add(new THREE.TorusGeometry(1.9, 0.07, 6, 12, Math.PI / 2), x + e * 1.9, roof - 1.9, z, [0, e > 0 ? 0 : Math.PI, Math.PI / 2]).add(new THREE.TorusGeometry(0.42, 0.04, 6, 16), x + e * 0.62, roof - 0.62, z);
  }
  for (const z of [-1.9, -4.7]) metal.box(26.8, roof - 0.12, z, 12, 0.2, 0.16);
  { const t = y(61) + 0.1, z = -2.4; for (const e of [-0.95, 0.95]) for (const d of [-0.8, 0.8]) beam([27 + e, t, z + d], [27 + e, t + 3.1, z + d], 0.18); for (const h of [0.5, 2.9]) { beam([26, t + h, z + 0.8], [28, t + h, z + 0.8], 0.16); beam([26, t + h, z - 0.8], [28, t + h, z - 0.8], 0.16); } const g = new THREE.ConeGeometry(1.9, 2.4, 4, 1); g.rotateY(Math.PI / 4); K.roof.add(g, 27, t + 4.2, z); metal.add(rod([27, t + 5.3, z], [27, t + 6.4, z], 0.04)).add(new THREE.TorusGeometry(0.95, 0.1, 8, 28), 27, t + 1.7, z + 0.85); dark.add(new THREE.CircleGeometry(0.92, 28), 27, t + 1.7, z + 0.83); }

  // The stalls, still laid out for the morning
  K.set(20.6, ground, [['WoodenTable_01', 2.5, 2.6, 0, 1.5], ['wooden_crate_01', 1, 1.6, 0.4, 1.1], ['metal_jug', 2.1, 2.6, 1, 1, 0, 0.84], ['wooden_crate_02', 4.2, 2.3, 0.2, 1], ['antique_ceramic_vase_01', 3, 2.6, 0, 1, 0, 0.84]]);
  K.set(28, ground, [['WoodenTable_01', 2.4, 2.6, 0.05, 1.5], ['wine_barrel_01', 0.7, 2.2, 0, 1], ['wine_barrel_01', 4.6, 2, 1, 1.05], ['brass_vase_01', 1.9, 2.6, 0, 0.9, 0, 0.84], ['wooden_crate_01', 3.7, 1.3, 0.5, 1]]);

  // The bakery: a brick oven below, a bedroom above. The inn: a bar below, rooms above
  K.room(bakery, 0, [bakery.y0 + 7.8], bakery.x1 - 1, bakery.x0 + 2.6, 4); K.room(inn, 1, [inn.y0 + 5.6, inn.y0 + 11.4], inn.x0 + 1, inn.x1 - 3.6, 4.4);
  { const x = bakery.x0 + 5.4, z = BACK + 0.35; K.frames.box(x, ground + 0.5, z, 3.4, 1, 1); for (let i = 0; i <= 10; i++) { const a = i * Math.PI / 10; K.frames.add(new THREE.BoxGeometry(0.42, 0.36, 1), x + Math.cos(a) * 1.25, ground + 1.05 + Math.sin(a) * 1.15, z, [0, 0, a]); } dark.add(new THREE.CircleGeometry(1.08, 20, 0, Math.PI), x, ground + 1.05, z + 0.2); metal.add(new THREE.CircleGeometry(1, 20, 0, Math.PI), x + 1.9, ground + 1.05, z + 0.9, [0, -1.1, 0]); }
  K.set(bakery.x0, ground, [['WoodenTable_01', 9.2, 1.5, 0, 1.4], ['wooden_crate_02', 11.6, 1, 0.3, 1.1], ['metal_jug', 9.5, 1.5, 0, 0.9, 0, 0.78], ['wine_barrel_01', 1.5, 1.1, 0, 1.05]]);
  K.set(bakery.x0, y(65), [['GothicCabinet_01', 6, 0.7, 0, 1], ['WoodenChair_01', 8.6, 1.4, 0.7, 0.58], ['vintage_grandfather_clock_01', 11.6, 0.6, -0.1, 1, 0.05]]);
  { const bar = inn.x0 + 9.6; K.frames.box(bar, ground + 0.55, BACK + 1.7, 6, 1.1, 0.6).box(bar, ground + 1.14, BACK + 1.72, 6.3, 0.1, 0.85); for (let i = 0; i < 8; i++) K.frames.box(bar - 2.6 + i * 0.74, ground + 0.55, BACK + 2.03, 0.06, 0.95, 0.06); for (const h of [1.7, 2.5, 3.2]) K.frames.box(bar, ground + h, BACK + 0.3, 5, 0.07, 0.4); }
  K.set(inn.x0, ground, [['wine_barrel_01', 5.2, 1.2, 0, 1.1], ['wine_barrel_01', 4.1, 1, 1, 1.1], ['WoodenChair_01', 2.4, 1.8, 0.9, 0.6], ['metal_jug', 8.6, 1.7, 1, 0.9, 0, 1.18], ['Lantern_01', 11.2, 1.7, 0, 1.4, 0, 1.18]]);
  K.set(inn.x0, y(67.4), [['WoodenTable_01', 7.4, 1.3, 0, 1.2], ['WoodenChair_01', 9, 1.6, -1.2, 0.58], ['GothicCabinet_01', 12, 0.7, 0, 1]]);
  K.set(inn.x0, y(62), [['GothicCabinet_01', 3.2, 0.7, 0, 0.95], ['wooden_crate_01', 9.6, 1, 0.4, 1.1], ['vintage_grandfather_clock_01', 7.8, 0.6, 0, 1, 0.04]]);

  // Signs over the doors, and the bunting nobody took down
  for (const [x, d, e] of [[15, 66.2, 1], [39, 65.4, -1]]) { metal.add(rod([x, y(d), 0.2], [x + e * 1.5, y(d), 0.2], 0.035)).add(rod([x, y(d - 0.7), 0.2], [x + e * 1.1, y(d), 0.2], 0.02)); for (const s of [0.45, 1.25]) metal.add(rod([x + e * s, y(d), 0.2], [x + e * s, y(d + 0.3), 0.2], 0.012)); K.frames.add(new THREE.BoxGeometry(1.1, 0.75, 0.07), x + e * 0.85, y(d + 0.66), 0.2, [0, 0, 0.05]); }
  for (const [x0, y0, x1, y1] of [[15, y(59.4), 21, y(62.4)], [33, y(62.4), 39, y(59)], [3, y(57.4) + 3, -9, y(63)]]) for (let i = 0; i < 12; i++) { const at = k => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 1.1, -2.6], a = at(i / 12), b = at((i + 1) / 12), m = at((i + 0.5) / 12); metal.add(rod(a, b, 0.012, 0.012, 4)); if (rnd(i + x0) > 0.2) (i % 2 ? pale : teal).quad(a, b, [m[0] + 0.02, m[1] - 0.5, m[2] + 0.12], [m[0] - 0.02, m[1] - 0.5, m[2] + 0.12], [0, 0, 1]); }

  for (let i = 0; i < (low ? 5 : 11); i++) { const x = -34 + i * (low ? 20 : 9.4) + rnd(i + 3) * 2, near = i % 2; K.house(x, near ? -15 - rnd(i + 2) * 3 : -24 - rnd(i + 4) * 6, 6.5 + rnd(i + 5) * 3, 9 + rnd(i + 1) * 6, rnd(i + 8)); }
  K.spire(62, -34); for (const l of [[-2.6, -2.8, 0.06], [17.8, -3.6, -0.05], [36.2, -3.2, 0.09], [59, -3, -0.12]]) K.lamp(...l);
  K.fallen([1.6, 15.4, 38.6, 55.4], low ? 60 : 220);
  put('wooden_crate_02', 35, ground - 0.1, -3, 0.6, 1.2, 0.12); put('wine_barrel_01', 17, ground + 0.24, -2.6, 0.9, 1, 1.5); put('namaqualand_boulder_04', -7, ground - 0.8, -7, 1, 1.9);
  mesh(pale.build(), plain, group, !low); mesh(teal.build(), dyed, group, !low);
  place.nature(0.3); K.done();
  return place.done(K.loosely);
}
