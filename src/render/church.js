import * as THREE from 'three';
import { Shapes, lathe, rod } from './shapes.js';
import { rnd, lerp } from './surfaces.js';
import { createBrick } from './brick.js';
import { createPlace, isFloor, ragged, BACK, FRONT } from './world.js';

/** Dive 7: the church. The tower with its bell to the left, the nave under its beams, the graveyard to the right. */
export function buildChurch(state, scans, M, low) {
  const { solids, rooms } = state, place = createPlace(state, scans, M, low), { group, ground, own, shape, mesh, many, at, put, beam, blocks, loose, rough } = place, K = createBrick(place, scans, low), { metal, dark } = K, y = d => -d;
  const [tower, nave] = rooms, stone = own(scans.surface('worn_mossy_plasterwall', { color: '#a7a89a' }, 0.4)), wall = own(ragged(scans.surface('worn_mossy_plasterwall', { color: '#9aa094', side: THREE.DoubleSide }, 0.35))), lead = own(scans.surface('green_metal_rust', { color: '#78827f' }, 0.3)), trim = new Shapes(), pipes = new Shapes(), glass = new Shapes(), tones = [];

  for (const b of solids) {
    if (isFloor(b)) continue;
    const w = b.x1 - b.x0;
    if (w < 1 && b.x0 === 31) { const g = new Shapes(); for (const z of [0.2, -1.6, -3.4]) beam([31.3, b.y0, z], [31.3, b.y1, z - 0.2], 0.34, 0.34, g); beam([31.3, b.y0 + 0.4, FRONT - 0.2], [31.3, b.y0 + 0.5, BACK + 0.4], 0.4, 0.4, g); mesh(g.build(), place.planks); } // A roof truss that came down
    else if (w < 1) blocks(b, group, low ? 0.95 : 0.56);
    else if (b.by) { const s = new Shapes(); place.boards(b, s); mesh(s.build(), place.planks, loose(b.by)); }
    else { place.boards(b); if (b.x0 === 14 && w > 20) place.slates(b, 0.36, low ? 7 : 12); }
  }

  /** Height of a pointed arch, t meters from its middle. */
  const half = (w, t) => { const r = w * 1.05; return Math.sqrt(Math.max(0, r * r - (r - w / 2 + t) ** 2)); };
  const rib = (cx, foot, w, z, size, S = trim, steps = low ? 5 : 8) => { for (let i = 0; i < steps * 2; i++) { const p = k => { const t = lerp(-w / 2, w / 2, k); return [cx + t, foot + half(w, Math.abs(t)), z]; }, ease = k => 0.5 - Math.cos(k * Math.PI) / 2, a = p(ease(i / (steps * 2))), b = p(ease((i + 1) / (steps * 2))); beam(a, b, size, size, S); } };

  // Windows: tall and pointed, with the glass still in some of them
  const windows = [17.6, 23.6, 29.6, 35.6, 41.6].map(x => ({ x: x + 0.4, w: 2.3, foot: y(80.6), sill: y(86.4) })), inside = (x, h) => windows.some(o => Math.abs(x - o.x) < o.w / 2 && h > o.sill && h < o.foot + half(o.w, Math.abs(x - o.x)));
  place.farWall(nave, wall, [inside], (x, h) => Math.hypot(x - 32, h - nave.y1) - 2.6, BACK - 0.1, low ? 0.35 : 0.23);
  for (const o of windows) {
    const z = BACK + 0.02; rib(o.x, o.foot, o.w + 0.1, z, 0.26); for (const e of [-1, 1]) trim.box(o.x + e * (o.w / 2 + 0.05), (o.sill + o.foot) / 2, z, 0.26, o.foot - o.sill, 0.3); trim.box(o.x, o.sill - 0.12, z + 0.1, o.w + 0.7, 0.26, 0.5).box(o.x, (o.sill + o.foot + 1) / 2, z - 0.05, 0.12, o.foot - o.sill + 1.2, 0.14);
    for (const e of [-1, 1]) rib(o.x + e * o.w / 4, o.foot - 0.1, o.w / 2, z - 0.05, 0.1, trim, 4);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 14; j++) { const s = o.w / 6, x = o.x - o.w / 2 + s * i, h = o.sill + s * j * 1.35, k = rnd(i * 7 + j * 3 + o.x), out = Math.hypot(i - 1 - rnd(o.x) * 4, j - rnd(o.x + 1) * 12) < 2.1 + k; if (out || h + s * 1.35 > o.foot + half(o.w, Math.abs(x + s / 2 - o.x))) continue; const p = 0.03; glass.quad([x + p, h + p, z - 0.14], [x + s - p, h + p, z - 0.14], [x + s - p, h + s * 1.35 - p, z - 0.14], [x + p, h + s * 1.35 - p, z - 0.14], [0, 0, 1]); const c = [[0.02, 0.14, 0.15], [0.15, 0.1, 0.045], [0.025, 0.07, 0.1], [0.1, 0.035, 0.025]][Math.floor(k * 3.6)], edge = (i === 0 || i === 5) ? 1.2 : 0.8; for (let q = 0; q < 4; q++) tones.push(...c.map(v => v * edge)); }
  }
  { const g = glass.build(); g.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3)); mesh(g, own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), group, false); }

  // Pillars and pointed arches down the nave
  const cols = [15, 20.6, 26.6, 32.6, 38.6, 44.6, 49.2], cap = y(80);
  for (const x of cols) { trim.add(lathe([[0.62, 0], [0.62, 0.35], [0.46, 0.5], [0.4, 0.7], [0.4, cap - ground - 0.7], [0.46, cap - ground - 0.55], [0.6, cap - ground - 0.15], [0.62, cap - ground]], low ? 10 : 18), x, ground, -3.6); trim.add(rod([x, cap, -3.6], [x, nave.y1, -3.6], 0.2, 0.2, 8)); beam([x, y(77.4), -3.6], [x, nave.y1 - 0.1, -0.4], 0.24); }
  for (let i = 0; i < cols.length - 1; i++) { const a = cols[i], b = cols[i + 1]; rib((a + b) / 2, cap, b - a - 0.4, -3.6, 0.34); rib((a + b) / 2, cap + 0.1, b - a - 1.1, -3.6, 0.2); }

  // Pews, side on. Some floated and came down crooked
  { const pew = new Shapes(); pew.box(0, 0.5, 0, 0.5, 0.07, 2.6).box(-0.24, 0.8, 0, 0.07, 0.72, 2.6); for (const z of [-1.3, 1.3]) pew.box(-0.02, 0.5, z, 0.62, 1, 0.09).box(-0.2, 1.05, z, 0.24, 0.28, 0.11); const list = []; for (let x = 19, i = 0; x < 43; x += 1.65, i++) { const k = rnd(i * 5.3), off = k > 0.72; if (Math.abs(x - 32.6) < 0.7) continue; list.push(at(x, ground + (off ? 0.12 : -0.04), -2.6 - (off ? 0.5 : 0), 1, 1, 1, 0, off ? (k - 0.85) * 3 : 0, off ? 0.3 : 0)); } many(shape(pew.build()), place.planks, list, group, !low, 0.3); }
  // The pulpit, the altar, and the organ up on its gallery
  { const x = 45.4, z = -4; trim.box(x, ground + 0.15, z, 4.6, 0.3, 1.9).box(x, ground + 0.8, z - 0.1, 2.7, 1.1, 0.9).box(x, ground + 1.4, z - 0.1, 3.1, 0.14, 1.15); metal.box(x, ground + 2.3, BACK + 0.25, 0.1, 1.7, 0.1).box(x, ground + 2.6, BACK + 0.25, 0.9, 0.1, 0.1); }
  { const base = y(81.6), n = 17; K.frames.box(45.2, base + 0.55, -3.9, 7, 1.1, 1.1).box(45.2, base + 1.15, -3.5, 3, 0.1, 1.5); for (let i = 0; i < n; i++) { const e = Math.abs(i - (n - 1) / 2) / n * 2, x = 42 + i * 0.4, h = 3 + e * 1.9 + (i % 2) * 0.35, r = 0.15 + e * 0.03, tilt = rnd(i * 3.3) > 0.82 ? 0.14 : 0; if (i === 7 || i === 11) continue; pipes.add(rod([x, base + 1.1, -3.9], [x, base + 1.5, -3.9], 0.03, r, 10)).add(rod([x, base + 1.5, -3.9], [x + tilt * h, base + 1.1 + h, -3.9], r, r, low ? 7 : 12)); dark.box(x, base + 1.72, -3.9 + r, r * 1.2, 0.12, 0.03); } K.frames.box(45.2, base + 4.1, -3.72, 7, 0.14, 0.1); }
  for (const [x, top] of [[21, y(81.6)], [40.8, y(81.6)]]) { for (const z of [-0.2, -4.6]) beam([x + (x < 30 ? -0.3 : 0.3), ground - 0.2, z - 0.8], [x + (x < 30 ? -0.3 : 0.3), top - 0.5, z - 0.8], 0.26); beam([x, top + 1, -1.4], [x, top + 1, BACK], 0.12); for (let z = -1.6; z > BACK; z -= 0.5) beam([x, top, z], [x, top + 1, z], 0.06); }
  for (let x = 17.6; x < 49; x += 6) { beam([x, y(74.9), FRONT - 0.1], [x, y(74.9), BACK], 0.34); beam([x, y(75), 0.3], [x + 0.05, y(76.7), BACK + 0.2], 0.2); }

  // The tower: a clock face, louvres, the frame the bell hangs from and its rope
  { const cut = [[tower.x0 + 5, y(84.6), 1.25], [tower.x0 + 1.5, y(71), 2, 3.4], [tower.x0 + 5.6, y(71), 2, 3.4]]; place.farWall(tower, wall, cut, (x, h) => Math.hypot(x - tower.x0 - 0.5, h - y(77.5)) - 1.3, BACK - 0.1, low ? 0.35 : 0.25);
    const z = BACK; metal.add(new THREE.TorusGeometry(1.28, 0.1, 8, 30), 9, y(84.6), z).add(rod([9, y(84.6), z], [8.1, y(84.6), z], 0.05)).add(rod([9, y(84.6), z], [9, y(83.6), z], 0.04)); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; metal.add(rod([9 + Math.sin(a), y(84.6) + Math.cos(a), z], [9 + Math.sin(a) * 1.25, y(84.6) + Math.cos(a) * 1.25, z], 0.03, 0.03, 4)); }
    for (const a of cut.slice(1)) { trim.box(a[0] - 0.12, a[1] + 1.7, z, 0.26, 3.6, 0.34).box(a[0] + 2.12, a[1] + 1.7, z, 0.26, 3.6, 0.34).box(a[0] + 1, a[1] - 0.12, z + 0.05, 2.7, 0.26, 0.5).box(a[0] + 1, a[1] + 3.5, z, 2.6, 0.28, 0.4); for (let i = 0; i < 6; i++) if (rnd(i + a[0]) > 0.25) K.frames.add(new THREE.BoxGeometry(2, 0.05, 0.42), a[0] + 1, a[1] + 0.35 + i * 0.55, z, [0.7, 0, (rnd(i * 3 + a[0]) - 0.5) * 0.12]); }
    for (const zz of [-1.2, -3.4]) { beam([8, y(72), zz], [9.4, y(67.6), zz], 0.3); beam([13, y(72), zz], [12, y(67.6), zz], 0.3); beam([7.8, y(67.7), zz], [13.4, y(67.7), zz], 0.36); } beam([10.8, y(67.5), 0.2], [10.8, y(67.5), BACK], 0.36); metal.add(new THREE.TorusGeometry(1.35, 0.07, 6, 30), 12.6, y(69.4), -2.2, [0, Math.PI / 2, 0]);
    const cord = new Shapes(); let p = [12.7, y(72.7), -2.2]; for (let i = 1; i <= 14; i++) { const q = [12.7 + Math.sin(i * 0.9) * 0.1 - (i > 11 ? (i - 11) * 0.3 : 0), y(72.7 + Math.min(i, 13.2) * 1.42), -2.2 + (i > 11 ? 0.3 : 0)]; cord.add(rod(p, q, 0.045, 0.045, 6)); p = q; } mesh(cord.build(), M.canvas, group, false);
    for (let i = 0; i < 12; i++) K.frames.box(5.3, y(91.4) + i * 0.9, -4.4, 0.9, 0.06, 0.1); for (const e of [-0.45, 0.45]) beam([5.3 + e, ground, -4.4], [5.3 + e, y(80.4), -4.4], 0.1); }
  { const g = new THREE.ConeGeometry(7.7, 13, 4, 1); g.rotateY(Math.PI / 4); K.roof.add(g, 9, y(65.4) + 6.5, -2.6); metal.add(rod([9, y(52.8), -2.6], [9, y(49.8), -2.6], 0.09)).add(rod([8.2, y(50.9), -2.6], [9.8, y(50.9), -2.6], 0.07)); for (const x of [4.2, 13.8]) for (const z of [0.6, -5.6]) trim.add(lathe([[0.42, 0], [0.42, 1], [0.5, 1.1], [0, 2.8]], 4), x, y(65.4), z); }
  K.set(tower.x0, ground, [['wooden_crate_02', 4.7, 1, 0.2, 1.1], ['WoodenChair_01', 6.2, 1.5, 0.6, 0.6], ['Lantern_01', 4.7, 1, 0, 1.5, 0, 0.62]]); K.set(tower.x0, y(80), [['wooden_crate_01', 4.4, 1, 0.3, 1], ['WoodenChair_01', 2.4, 1.5, -0.4, 0.56]]);
  K.set(nave.x0, ground, [['GothicCabinet_01', 2.6, 0.8, 0, 1.05]]); K.set(nave.x0, y(81.6), [['WoodenTable_01', 4.6, 1.3, 0, 1.1]]);

  // The graveyard
  { const slab = new Shapes().box(0, 0.45, 0, 0.8, 0.9, 0.16); { const g = new THREE.CylinderGeometry(0.4, 0.4, 0.16, 16, 1, false, -Math.PI / 2, Math.PI); slab.add(g, 0, 0.9, 0, [Math.PI / 2, Math.PI, 0]); } const list = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const k = rnd(r * 11 + i * 3); if (k > 0.86) continue; list.push(at(52.6 + i * 2.5 + (r % 2) * 0.9 + k * 0.4, ground - 0.1 - k * 0.12, -2.4 - r * 2.3, 0.9 + k * 0.3, 0.9 + rnd(i + r) * 0.5, 1, (k - 0.5) * 0.3, (k - 0.5) * 0.3, (rnd(k * 50) - 0.5) * 0.36)); } many(shape(slab.build()), stone, list, group, !low, 0.45);
    for (const [x, z] of [[56.4, -3.6], [64, -5.2]]) trim.box(x, ground + 0.2, z, 0.9, 0.4, 0.7).box(x, ground + 1.3, z, 0.24, 2, 0.2).box(x, ground + 1.7, z, 1, 0.22, 0.2);
    for (let x = 51; x < 72; x += 0.42) if (rnd(x) > 0.12) metal.add(rod([x, ground, -11.4], [x + (rnd(x + 1) - 0.5) * 0.16, ground + 1.7, -11.4], 0.025, 0.012, 4)); for (const h of [0.3, 1.35]) metal.add(rod([51, ground + h, -11.4], [72, ground + h, -11.4], 0.03, 0.03, 4)); }
  // A bare tree over the graves
  { const limb = (a, dir, len, r, n) => { const b = [a[0] + Math.cos(dir) * len, a[1] + Math.sin(dir) * len, a[2] + (rnd(a[0] + len) - 0.5) * len * 0.5]; K.frames.add(rod(a, b, r, r * 0.65, n > 2 ? 9 : 5)); if (n) for (const e of [-1, 1]) limb(b, dir + e * (0.35 + rnd(b[0] + e) * 0.4), len * 0.74, r * 0.62, n - 1); }; limb([67.6, ground - 0.3, -7.6], 1.68, 3.2, 0.36, low ? 3 : 4); }

  const rubble = []; for (let i = 0; i < (low ? 24 : 60); i++) { const e = [4, 14.6, 49, 51][i % 4], near = i % 3; rubble.push(at(e + (rnd(i) - 0.5) * 4, ground + 0.08, near ? 1.9 + rnd(i + 2) * 2.4 : -6.2 - rnd(i + 2) * 3, 0.5 + rnd(i + 4) * 0.7, 0.3 + rnd(i + 5) * 0.3, 0.6, rnd(i), i * 2, rnd(i + 6) * 0.6)); } many(rough, place.stone, rubble, group, false, 0.5);
  for (let i = 0; i < (low ? 4 : 8); i++) K.house(-30 + i * (low ? 32 : 15) + rnd(i) * 3, -24 - rnd(i + 4) * 8, 6.5 + rnd(i + 3) * 3, 8 + rnd(i + 5) * 5, rnd(i + 6));
  for (const l of [[1, -3.2, -0.08], [73, -3.4, 0.12]]) K.lamp(...l);
  mesh(trim.build(), stone); mesh(pipes.build(), lead, group, !low); put('namaqualand_boulder_04', 80, ground - 0.8, -8, 2, 2.2);
  place.nature(0.35); K.done();
  return place.done();
}
