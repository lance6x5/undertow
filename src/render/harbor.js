import { rod } from './shapes.js';
import { rnd } from './surfaces.js';
import { createPlace, isFloor, BACK, FRONT } from './world.js';

/** Dive 1: a boathouse, a pier and a sunken ship. */
export function buildHarbor(state, scans, M, low) {
  const { solids, rooms } = state, place = createPlace(state, scans, M, low), { group, ground, wood, plaster, put, blocks, beam, farWall, frame, boards, slates, ship, loose } = place;
  for (const b of solids) {
    if (isFloor(b)) continue;
    const w = b.x1 - b.x0, h = b.y1 - b.y0;
    if (b.by) blocks(b, loose(b.by));
    else if (w < 1) blocks(b);
    else if (h > 2) { // The big rock
      const cx = (b.x0 + b.x1) / 2; put('namaqualand_boulder_04', cx, ground - 0.4, -0.6, 0.5, 1).scale.set(w / 2.35, (h + 0.55) / 1.88, 2.1); put('namaqualand_boulder_04', cx + 2.4, ground - 0.7, -3.6, 2.6, 1.5); put('namaqualand_boulder_04', cx - 2.8, ground - 0.8, -4.4, 4.4, 1.25);
    } else if (b.x0 < 0) { // The pier
      const g = scans.model('modular_wooden_pier', k => /^section_0[1-4]/.test(k)); g.scale.set(2, 1, w / 12.36); g.rotation.y = Math.PI / 2; g.position.set(b.x0 + 11.97 * w / 12.36, b.y1 - 2.67, -2); if (low) g.traverse(m => { m.castShadow = false; }); group.add(g);
      for (let x = b.x1 - 0.5; x > b.x0 + 1; x -= 3.1) for (const z of [0.35, -4.1]) { const k = rnd(x + z); wood.add(rod([x, ground - 0.5, z + (k - 0.5) * 0.3], [x + (k - 0.5) * 0.3, b.y0 + 0.5, z], 0.17, 0.14, 9)); }
      beam([b.x1 - 0.5, ground + 0.6, -4.1], [b.x1 - 3.4, b.y0, -4.1], 0.16); beam([b.x1 - 3.8, b.y0, -4.2], [b.x1 - 6.6, ground + 0.8, -4.2], 0.16);
    } else { // The boathouse roof: beams, a deck of planks, and slates sloping up behind
      boards(b);
      beam([b.x0 - 0.25, b.y0 + 0.24, FRONT - 0.1], [b.x1 + 0.2, b.y0 + 0.2, FRONT - 0.1], 0.36, 0.3);
      slates(b);
      for (const x of [b.x0 + 0.1, b.x1 - 0.1]) beam([x, b.y1, BACK - 0.6], [x, b.y1 + 2.8, BACK - 0.6], 0.25);
    }
  }

  // The boathouse's far wall, with windows you can see the ship through
  const house = rooms.find(r => r.x0 > 0);
  if (house) {
    const z = BACK - 0.1, holes = [[house.x0 + 2.2, house.y0 + 2.5, 1.5, 1.9], [house.x0 + 6.8, house.y0 + 2.5, 1.5, 1.9]];
    farWall(house, plaster, holes, (x, y) => Math.hypot(x - house.x1 + 0.6, y - house.y1 + 0.2) - 1.8); holes.forEach(a => frame(a));
    for (const x of [house.x0 + 1.1, house.x0 + 5.5, house.x1 - 1.1]) beam([x, house.y0 - 0.3, z + 0.18], [x, house.y1, z + 0.18], 0.28, 0.24);
    const y = ground; put('GothicCabinet_01', house.x0 + 4.7, y - 0.12, BACK + 0.75, 0.06, 0.95, 0.03, -0.05); put('vintage_grandfather_clock_01', house.x0 + 9.5, y - 0.15, BACK + 0.6, -0.2, 1, -0.13); put('WoodenTable_01', house.x0 + 7.3, y - 0.05, BACK + 1.5, 0.12, 1.25, 0.05); put('antique_ceramic_vase_01', house.x0 + 6.8, y + 0.62, BACK + 1.5, 1, 0.9); put('metal_jug', house.x0 + 7.7, y + 0.68, BACK + 1.6, 2, 0.9); put('WoodenChair_01', house.x0 + 8.8, y + 0.28, BACK + 2.3, 0.9, 0.62, 1.42); put('wine_barrel_01', house.x0 + 1.5, y - 0.1, BACK + 0.9, 0, 1.05); put('wine_barrel_01', house.x0 + 2.4, y - 0.06, BACK + 1.1, 1.2, 1, 0.1); put('wooden_crate_02', house.x0 + 1.9, y + 0.82, BACK + 1, 1.45, 0.9, 0.06); put('wooden_crate_01', house.x1 - 1.4, y - 0.05, BACK + 1.3, 0.5, 1.3);
  }

  // The ship lies where it settled, leaning toward you
  ship(low ? '_mid' : undefined, 12, ground - 1.6, -19, 0.3, 0.16, 0.07); if (!low) { ship('hull_far', 66, ground - 4, -34, -0.35, 2.7, -0.1); ship('hull_far', -44, ground - 5, -36, 0.2, -0.5, 0.16); }
  put('cannon_01', 5.5, ground - 0.12, -6.4, 2.1, 1.3, 0.1); if (!low) put('cannon_01', 28, ground - 0.25, -5.6, -0.7, 1.3, -0.16); put('wooden_crate_02', 9.6, ground - 0.1, -3.4, 0.7, 1.1, 0.12); put('wooden_crate_01', 27.4, ground - 0.1, -3.2, -0.4, 1.4, 0.1); put('wine_barrel_01', -3.4, ground + 0.24, -3.9, 0.4, 1, 1.5); put('wine_barrel_01', 10.6, ground - 0.2, -4, 0, 1, 0.24); if (!low) put('brass_vase_01', 31.4, ground - 0.05, -2.6, 0, 0.8, 1.2);
  if (!low) for (const [x, z, turn] of [[-4.5, -5.6, 0.4], [30, -7, 2]]) put('wooden_barrels_01', x, ground - 0.02, z, turn, 1, 0, 0, k => k.startsWith('piece'));

  place.nature();
  return place.done();
}
