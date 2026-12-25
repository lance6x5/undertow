import { Shapes } from './shapes.js';
import { rnd } from './surfaces.js';
import { createBrick } from './brick.js';
import { createPlace, isFloor, FRONT } from './world.js';

/** Dive 3: two brick houses and the street they stood on. */
export function buildTown(state, scans, M, low) {
  const { solids, rooms } = state, place = createPlace(state, scans, M, low), { group, ground, mesh, put, beam, loose } = place, K = createBrick(place, scans, low);
  const ceiling = b => rooms.find(r => Math.abs(b.y1 - r.y1) < 0.05 && b.x0 <= r.x0 && b.x1 >= r.x1);
  for (const b of solids) {
    if (isFloor(b)) continue;
    if (b.x1 - b.x0 < 1) K.wall(b, b.by ? loose(b.by) : group);
    else if (b.by) { const S = new Shapes(); place.boards(b, S); mesh(S.build(), place.planks, loose(b.by)); }
    else { place.boards(b); if (ceiling(b)) { beam([b.x0 - 0.2, b.y0 + 0.24, FRONT - 0.1], [b.x1 + 0.2, b.y0 + 0.2, FRONT - 0.1], 0.36, 0.3); place.slates(b, b.x0 < 20 ? 0.3 : 0.74, 13); } }
  }

  rooms.forEach((r, n) => K.room(r, n, n ? [r.y0 + 1.5, r.y0 + 8, r.y0 + 13.4] : [r.y0 + 1.7, r.y0 + 7.2, r.y0 + 12.1], n ? r.x0 + 1 : r.x1 - 1, n ? r.x1 - 3.4 : r.x0 + 2.9, n ? 4.4 : 4.1));

  // Rooms as they were left that night
  const [a, b] = rooms;
  K.set(a.x0, ground, [['WoodenChair_01', 1.1, 1.5, 0.8, 0.6], ['GothicCabinet_01', 5.1, 0.7, 0, 1], ['WoodenTable_01', 8, 1.6, 0.1, 1.3], ['antique_ceramic_vase_01', 7.7, 1.6, 0, 0.9, 0, 0.7], ['WoodenChair_01', 9.5, 1.9, -1.8, 0.6], ['wooden_crate_02', 12.2, 1, 0.3, 1.1]]);
  K.set(a.x0, -62, [['vintage_grandfather_clock_01', 1.1, 0.6, 0.1, 1, 0.06], ['GothicCabinet_01', 5.2, 0.7, 0, 0.95, -0.03], ['brass_vase_01', 8, 0.9, 0, 0.9]]);
  K.set(a.x0, -57, [['wooden_crate_01', 5.4, 1, 0.4, 1.2], ['WoodenTable_01', 7.9, 1.1, 0, 1.1], ['metal_jug', 8.2, 1.1, 2, 0.9, 0, 0.6], ['WoodenChair_01', 10, 1.4, 0.7, 0.55, 0.1]]);
  K.set(b.x0, ground, [['wine_barrel_01', 1.3, 1, 0, 1.1], ['wine_barrel_01', 2.3, 1.2, 1, 1, 0.1], ['GothicCabinet_01', 6, 0.7, 0, 1], ['WoodenTable_01', 11.6, 1.5, -0.1, 1.4], ['Lantern_01', 11.3, 1.5, 0, 1.5, 0, 0.76], ['WoodenChair_01', 13, 1.7, -0.9, 0.6], ['vintage_grandfather_clock_01', 16.6, 0.6, -0.1, 1.05, -0.05]]);
  K.set(b.x0, -61.8, [['WoodenTable_01', 6.2, 1.2, 0.1, 1.2], ['antique_ceramic_vase_01', 6.4, 1.2, 0, 0.8, 0, 0.64], ['WoodenChair_01', 7.8, 1.5, -1.2, 0.58], ['GothicCabinet_01', 10.5, 0.7, 0, 0.95], ['wooden_crate_02', 15.4, 1.1, 0.4, 1.1]]);
  K.set(b.x0, -56.2, [['GothicCabinet_01', 6.3, 0.7, 0, 0.95, 0.03], ['vintage_grandfather_clock_01', 9, 0.6, 0, 1, 0.05], ['WoodenChair_01', 11.2, 1.3, 0.5, 0.58], ['wooden_crate_01', 12.2, 1.1, 0.2, 1]]);

  // Down the street: houses, a church and lamp posts, fading into the dark
  for (let i = 0; i < (low ? 6 : 13); i++) { const x = -36 + i * (low ? 17 : 8.2) + rnd(i) * 2, near = i % 2; K.house(x, near ? -14 - rnd(i + 2) * 3 : -23 - rnd(i + 4) * 7, 6 + rnd(i + 3) * 3, 8 + rnd(i + 5) * 6, rnd(i + 6)); }
  K.spire(24.4, -26); for (const l of [[2.4, -2.6, 0.05], [22.6, -3.4, -0.07], [51, -2.8, 0.16], [-9, -4.5, -0.04]]) K.lamp(...l);

  // Fallen brick, and boulders the flood brought
  K.fallen([6.3, 19.7, 29.3, 46.7], low ? 70 : 260);
  for (const [x, z, s, t] of [[-5, -7, 1.8, 1], [55, -8, 2.4, 3], [25, -9, 1.3, 2]]) put('namaqualand_boulder_04', x, ground - s * 0.35, z, t, s);
  put('wooden_crate_01', 22.2, ground - 0.1, -2.6, 0.5, 1.3, 0.1); put('wine_barrel_01', 26.6, ground + 0.24, -2.8, 0.7, 1, 1.5);
  place.nature(0.45);
  K.done();
  return place.done(K.loosely);
}
