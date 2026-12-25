import * as THREE from 'three';
import { Shapes, lathe, rod } from './shapes.js';
import { rnd, lerp } from './surfaces.js';
import { createBrick } from './brick.js';
import { createPlace, isFloor, BACK, FRONT } from './world.js';

/** Dive 6: the granite wall that kept the sea out, the gap where it broke, and the warden's house behind it. */
export function buildSeawall(state, scans, M, low) {
  const { solids, rooms } = state, place = createPlace(state, scans, M, low), { group, ground, own, shape, mesh, many, at, put, beam, loose, rough } = place, K = createBrick(place, scans, low), { metal, dark } = K, y = d => -d;
  const granite = own(place.shuffled(scans.surface('worn_mossy_plasterwall', { color: '#8b9691' }, 0.6))), core = own(new THREE.MeshStandardMaterial({ color: '#0b1514', roughness: 1 })), canvas = own(scans.surface('hessian_230', { color: '#a39677' }, 0.7)), fill = new Shapes(), blocks = [], far = [];

  /** Granite laid in courses along the faces you can see: the cut end, both sides and the top. */
  const masonry = (b, to = blocks, z0 = FRONT, z1 = BACK, size = low ? 1.5 : 0.95, solid = fill) => {
    const w = b.x1 - b.x0, rows = Math.max(1, Math.round((b.y1 - b.y0) / size)), h = (b.y1 - b.y0) / rows;
    solid.box((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (z0 + z1) / 2 - 0.35, w - 0.3, b.y1 - b.y0 - 0.2, z0 - z1 - 0.6);
    for (let r = 0; r < rows; r++) {
      const cy = b.y0 + h * (r + 0.5), n = Math.max(1, Math.round(w / (size * 1.75))), l = w / n, half = r % 2 && n > 1;
      for (let i = 0; i < n + (half ? 1 : 0); i++) { const a = b.x0 + (half ? Math.max(0, i - 0.5) : i) * l, e = b.x0 + (half ? Math.min(n, i + 0.5) : i + 1) * l, k = rnd(r * 9 + i + b.x0); to.push(at((a + e) / 2, cy, z0 - 0.5 + (k - 0.5) * 0.3, (e - a) * 1.02, h * 1.03, 1, 0, (k - 0.5) * 0.05, (k - 0.5) * 0.02)); }
      const m = Math.round((z0 - z1 - 1) / (size * 1.9)), d = (z0 - z1 - 1) / m;
      for (let i = 0; i < m; i++) for (const e of w > 1.5 ? [0, 1] : [0.5]) { const k = rnd(r * 5 + i * 3 + e + b.x0); to.push(at(w > 1.5 ? lerp(b.x0 + 0.45, b.x1 - 0.45, e) : (b.x0 + b.x1) / 2, cy, z0 - 1 - d * (i + 0.5), w > 1.5 ? 0.95 + k * 0.08 : w * 1.02, h * 1.03, d * 1.02, 0, (k - 0.5) * 0.04, 0)); }
      if (r === rows - 1) for (let x = b.x0 + 1.4, i = 0; x < b.x1 - 0.8; x += 1.5, i++) for (let j = 0; j < m; j++) { const k = rnd(i * 7 + j); to.push(at(Math.min(x, b.x1 - 1.2), cy + (k - 0.5) * 0.04, z0 - 1 - d * (j + 0.5), 1.5, h * 1.02, d)); }
    }
  };
  for (const b of solids) {
    if (isFloor(b)) continue;
    const w = b.x1 - b.x0, tall = b.y1 - b.y0;
    if (b.by) { const g = loose(b.by); if (w < 1) { const list = [], S = new Shapes(); masonry(b, list, FRONT, BACK, 0.85, S); many(rough, granite, list, g, true, 0.5); mesh(S.build(), core, g); } else { const s = new Shapes(); place.boards(b, s); mesh(s.build(), place.planks, g); } }
    else if (b.x0 < 34 || b.x0 >= 60) masonry(b);
    else if (w < 1) K.wall(b);
    else { place.boards(b); if (tall < 0.7 && b.y1 > y(63)) { beam([b.x0 - 0.2, b.y0 + 0.24, FRONT - 0.1], [b.x1 + 0.2, b.y0 + 0.2, FRONT - 0.1], 0.36, 0.3); place.slates(b, 0.62, 12); } }
  }

  // The wall itself runs along behind, and stops at a gap you could sail through
  const face = -11, top = y(61), broken = x => { const gap = Math.max(Math.abs(x - 27) - 8, 0); return x > 19 && x < 35 ? y(79.2) + rnd(x) : Math.min(top, y(77) + gap * 2.1 + rnd(Math.round(x)) * 1.6); }, u = low ? 2.4 : 1.7, v = low ? 1.5 : 1.05;
  for (let r = 0, cy = ground + v / 2; cy < top + v; r++, cy += v) for (let x = low ? -30 : -46; x < (low ? 74 : 92); x += u) { const cx = x + (r % 2) * u / 2, h = broken(cx); if (cy > h) continue; const k = rnd(r * 13 + x), loosened = cy > h - v * 2 ? 1 : 0; far.push(at(cx + loosened * (k - 0.5) * 0.4, cy, face - r * 0.07 + (k - 0.5) * 0.12, u * 1.01, v * 1.02, 1.4, 0, loosened * (k - 0.5) * 0.4, loosened * (k - 0.5) * 0.12)); }
  for (const [x0, x1] of [[-46, 15.5], [38.5, 92]]) fill.box((x0 + x1) / 2, (ground + y(66)) / 2, face - 1.7, x1 - x0, y(66) - ground, 1.2);
  for (const [x0, x1] of [[-46, 6], [48, 92]]) { fill.box((x0 + x1) / 2, top - 2.6, face - 1.9, x1 - x0, 5, 1); metal.add(rod([x0, top + 1.6, face], [x1, top + 1.6, face], 0.05, 0.05, 6)); for (let x = x0; x < x1; x += 2.4) metal.add(rod([x, top + 0.4, face], [x, top + 1.6, face], 0.05, 0.05, 6)); }
  // What the sea carried through: blocks thrown down in a fan
  for (let i = 0; i < (low ? 22 : 70); i++) { const k = rnd(i * 1.9), z = lerp(-14, -2.6, rnd(i * 2.7)), s = 0.6 + rnd(i + 3) * 1.1; const x = 27 + (k - 0.5) * (12 + (z + 14) * 2.4); if (z > -5.6 && rooms.some(r => x > r.x0 - 1.4 && x < r.x1 + 1.4)) continue; blocks.push(at(x, ground + s * 0.18 + (i % 5 ? 0 : 0.5), z, s * 1.5, s, s * 1.1, rnd(i) * 1.2, rnd(i + 1) * 6, rnd(i + 2) * 1.2)); }
  for (let i = 0; i < (low ? 6 : 16); i++) blocks.push(at(-8 + rnd(i * 3.3) * 66, ground - 0.05, 2.6 + rnd(i + 5) * 3, 0.9, 0.5, 0.7, rnd(i), i, rnd(i + 2)));

  // Two arches with sluice gates: the first stands open, the last is rusted half shut
  for (const [r, up] of [[rooms[0], 2.6], [rooms[3], 0.9]]) {
    const cx = (r.x0 + r.x1) / 2, w = r.x1 - r.x0 - 1.4, z = BACK + 0.4; dark.box(cx, (r.y0 + r.y1) / 2, BACK - 0.5, w + 2, r.y1 - r.y0, 0.1);
    for (const e of [-1, 1]) metal.box(cx + e * (w / 2 + 0.2), (r.y0 + r.y1) / 2, z, 0.4, r.y1 - r.y0, 0.6); metal.box(cx, r.y0 + up + 1.5, z, w, 3, 0.16);
    for (let i = 0; i < 4; i++) metal.box(cx, r.y0 + up + 0.3 + i * 0.8, z + 0.14, w, 0.14, 0.24); for (const e of [-0.3, 0.3]) metal.box(cx + e * w, r.y0 + up + 1.5, z + 0.16, 0.16, 3, 0.2);
    metal.add(rod([cx, r.y0 + up + 3, z], [cx, r.y1, z], 0.09)); for (let i = 0; i < 6; i++) metal.add(rod([r.x1 - 0.5, r.y0 + 0.4 + i * 0.6, -0.9], [r.x1 - 0.5, r.y0 + 0.4 + i * 0.6, -1.6], 0.03, 0.03, 5));
  }
  { const [a, b] = [solids.find(s => s.x0 === 2), solids.find(s => s.x0 === 62)]; for (const s of [a, b]) for (const z of [-0.6, -4.2]) { const x = s.x0 + 0.7; metal.add(lathe([[0.16, 0], [0.16, 0.1], [0.07, 0.2], [0.06, 1.1], [0.11, 1.16], [0, 1.26]], 12), x, s.y1, z).add(lathe([[0.16, 0], [0.16, 0.1], [0.07, 0.2], [0.06, 1.1], [0.11, 1.16], [0, 1.26]], 12), s.x1 - 0.7, s.y1, z); if (z < -4) for (const h of [0.55, 1.05]) metal.add(rod([x, s.y1 + h, z], [s.x1 - 0.7, s.y1 + h - (s === a ? 0.2 : 0), z], 0.035)); } }

  // Sandbags: the last line, in front of the house and under the fallen road
  { const g = new THREE.CapsuleGeometry(0.2, 0.42, low ? 2 : 4, low ? 7 : 10); g.rotateZ(Math.PI / 2); const bags = [], pile = (x, z, wide, rows) => { for (let r = 0; r < rows; r++) for (let i = 0; i < wide - r; i++) { const k = rnd(r * 7 + i + x); bags.push(at(x + (i - (wide - r) / 2) * 0.74, ground + 0.14 + r * 0.27, z + (k - 0.5) * 0.2, 1, 0.72, 1.15, 0, (k - 0.5) * 0.5, (k - 0.5) * 0.16)); } }; pile(20, -3.4, 8, 4); pile(22.6, -2.2, 3, 1); pile(31, -2.8, 6, 3); pile(41, -3.6, 9, 3); if (!low) pile(54.5, -2.8, 7, 4); pile(12, -3.6, 5, 2); many(shape(g), canvas, bags, group, !low, 0.35); }
  put('cannon_01', 12.6, ground - 0.1, -6.2, 1.9, 1.35, 0.06); put('wooden_crate_02', 28.6, ground - 0.1, -3.6, 0.5, 1.2, 0.1); put('wine_barrel_01', 57.4, ground + 0.2, -3.8, 0.6, 1, 1.5); put('wooden_crate_01', -3, ground - 0.15, -3.4, 0.8, 1.3, 0.14);

  // The warden's house
  const house = rooms[2]; K.room(house, 0, [house.y0 + 1.6, house.y0 + 11.6], house.x1 - 1, house.x0 + 3, 4.2);
  K.set(house.x0, ground, [['WoodenTable_01', 7.4, 1.4, 0, 1.4], ['WoodenChair_01', 9, 1.7, -1, 0.6], ['Lantern_01', 7, 1.4, 0, 1.5, 0, 0.78], ['GothicCabinet_01', 11.6, 0.7, 0, 1], ['wooden_crate_01', 1.9, 1.2, 0.4, 1.1]]);
  K.set(house.x0, y(70.4), [['vintage_grandfather_clock_01', 6.2, 0.6, 0, 1, 0.05], ['WoodenTable_01', 10.6, 1.2, 0.1, 1.2], ['WoodenChair_01', 12.3, 1.5, -1.3, 0.58], ['metal_jug', 10.4, 1.2, 0, 0.9, 0, 0.66]]);
  for (let i = 0; i < 7; i++) { const x = house.x0 + 8.4 + i * 0.7; K.frames.box(x, y(66.6), BACK + 0.12, 0.5, 0.7, 0.03); }
  for (let i = 0; i < (low ? 3 : 6); i++) K.house(-24 + i * (low ? 40 : 19) + rnd(i) * 3, -27 - rnd(i + 4) * 5, 7 + rnd(i + 3) * 3, 14 + rnd(i + 5) * 5, rnd(i + 6));
  for (const l of [[-6, -3.4, 0.08], [51.5, -3.6, -0.2]]) K.lamp(...l);
  K.fallen([33.4, 50, 36], low ? 40 : 120);

  many(rough, granite, blocks, group, !low, 0.5); many(shape(new THREE.BoxGeometry(1, 1, 1)), granite, far, group, false, 0.5); mesh(fill.build(), core, group, true);
  place.nature(0.8); K.done();
  return place.done(granite);
}
