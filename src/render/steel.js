import * as THREE from 'three';
import { Shapes, lathe, rod } from './shapes.js';
import { rnd, clamp, lerp } from './surfaces.js';
import { isFloor, patchy, ragged, BACK, FRONT } from './world.js';

/** What the Corrigan is built from: plate, girders, rivets, portholes, pipes and engines. Shared by every dive inside her. `hull` is the room she encloses. */
export function createSteel(place, scans, low, hull) {
  const { group, ground, own, shape, mesh, many, at, beam, wood, loose } = place;
  const steel = own(patchy(scans.surface('rusty_metal_02', { color: '#a08a78', side: THREE.DoubleSide }, 0.35), scans.surface('green_metal_rust'), 0.42, 'xy')), iron = own(scans.surface('rusty_metal_02', { color: '#6f5d50', side: THREE.DoubleSide }, 0.45));
  const side = own(ragged(patchy(scans.surface('rusty_metal_02', { color: '#a08a78', side: THREE.DoubleSide }, 0.35), scans.surface('green_metal_rust'), 0.42, 'xy')));
  const ring = (r, tube, sides, steps, arc) => new THREE.TorusGeometry(r, tube, low ? 4 : sides, low ? Math.ceil(steps / 2) : steps, arc);
  const trim = new Shapes(), glass = new Shapes(), rivets = [], rivet = (x, y, z) => rivets.push(at(x, y, z, 0.045));

  /** Plate that was ripped, not cut: teeth of steel that curl off an edge. */
  const torn = (S, from, to, out) => { const n = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.17); for (let i = 0; i < n; i++) { const k = i / n, q = (i + 1) / n, r = rnd(i * 3.1 + from[0] + from[1]), l = 0.03 + r ** 3 * 0.26, a = [lerp(from[0], to[0], k), lerp(from[1], to[1], k), FRONT], b = [lerp(from[0], to[0], q), lerp(from[1], to[1], q), FRONT], m = (r - 0.5) * 0.2; S.quad(a, b, [b[0] + out[0] * l * 0.6 + m * out[1], b[1] + out[1] * l * 0.6, FRONT + l * 0.5], [a[0] + out[0] * l + m * out[1], a[1] + out[1] * l, FRONT + l * 0.35], [0, 0, 1]); } };
  /** A deck: plate, a girder along the cut, beams below, and what is left of the planking. */
  const board = low ? 0.4 : 0.24, all = [new Shapes(), new Shapes(), wood];
  const deck = (b, [S, T, W]) => {
    const w = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2, d = FRONT - BACK, cz = (FRONT + BACK) / 2, h = b.y1 - b.y0;
    S.box(cx, b.y1 - 0.2, cz, w, 0.24, d); T.box(cx, b.y0 + h / 2, FRONT - 0.35, w, h * 0.9, 0.07).box(cx, b.y0 + 0.04, FRONT - 0.35, w, 0.07, 0.34);
    for (let x = b.x0 + 0.7; x < b.x1 - 0.3; x += 1.2) T.box(x, b.y0 + 0.16, cz, 0.06, 0.34, d - 0.2).box(x, b.y0 + 0.01, cz, 0.2, 0.05, d - 0.2);
    torn(T, [b.x0, b.y1 - 0.12], [b.x1, b.y1 - 0.12], [0, -1]);
    for (let x = b.x0 + 0.12, i = 0; x < b.x1 - 0.1; x += board, i++) { const k = rnd(i * 1.7 + b.y0); if (k > 0.86) continue; const long = k > 0.6 ? 0.5 + k * 0.4 : 1; beam([x, b.y1 - 0.04, k < 0.3 ? FRONT - k * 1.6 : FRONT + 0.05], [x, b.y1 - 0.04 + (k - 0.5) * 0.03, lerp(FRONT, BACK, long)], board - 0.02, 0.09, W); }
    if (!b.by) for (let x = b.x0 + 0.2; x < b.x1; x += 0.4) rivet(x, b.y0 + h * 0.5, FRONT - 0.3);
  };
  /** A bulkhead: plate with stiffeners and a torn near edge. */
  const bulkhead = (b, [S, T]) => {
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, w = b.x1 - b.x0, h = b.y1 - b.y0, cz = (FRONT + BACK) / 2, d = FRONT - BACK;
    S.box(cx, cy, cz, w * 0.45, h, d); for (const e of [-1, 1]) for (let z = FRONT - 0.12; z > BACK; z -= 1.15) T.box(cx + e * w * 0.36, cy, z, w * 0.28, h, 0.07).box(cx + e * w * 0.49, cy, z, 0.05, h, 0.22);
    torn(T, [cx - 0.05, b.y0], [cx - 0.05, b.y1], [-0.7, 0]); torn(T, [cx + 0.05, b.y0], [cx + 0.05, b.y1], [0.7, 0]);
  };
  /** Every solid as a deck or a bulkhead. `grate(b)` picks the ones that are open gratings. */
  const decks = (solids, grate = () => false) => {
    for (const b of solids) if (!isFloor(b)) {
      const kit = b.by ? [new Shapes(), new Shapes(), new Shapes()] : all; (b.x1 - b.x0 < 1 ? bulkhead : grate(b) ? grating : deck)(b, kit);
      if (b.by) { const to = loose(b.by); kit.forEach((s, i) => { if (s.positions.length) mesh(s.build(), [steel, iron, place.planks][i], to); }); }
    }
    mesh(all[0].build(), steel); mesh(all[1].build(), iron);
  };
  /** An engine-room walkway: bars you can see through, on two girders, with a rail along the back. */
  const grating = (b, [, T]) => {
    const w = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2, cz = (FRONT + BACK) / 2, d = FRONT - BACK, y = b.y1 - 0.05;
    for (const z of [FRONT - 0.1, -1.6, BACK + 0.2]) T.box(cx, b.y0 + 0.24, z, w, 0.46, 0.1).box(cx, b.y0 + 0.04, z, w, 0.07, 0.26);
    for (let x = b.x0 + 0.08; x < b.x1; x += low ? 0.34 : 0.17) T.box(x, y, cz, 0.045, 0.1, d);
    for (let z = FRONT - 0.5; z > BACK; z -= 0.75) T.box(cx, y - 0.02, z, w, 0.05, 0.04);
    for (const x of [b.x0 + 0.15, cx, b.x1 - 0.15]) trim.add(rod([x, b.y1, BACK + 0.5], [x, b.y1 + 1.1, BACK + 0.5], 0.035, 0.035, 6));
    for (const h of [0.55, 1.08]) trim.add(rod([b.x0, b.y1 + h, BACK + 0.5], [b.x1, b.y1 + h, BACK + 0.5], 0.03, 0.03, 6));
  };

  /** The far side, seen from within: portholes and rents open to the sea. `levels` are [height above the floor, first x, step], `rents` are [x, y, radius] from the hull's lower left. */
  const lining = (levels, holes) => {
    const ports = levels.flatMap(([h, first, step]) => { const l = []; for (let x = hull.x0 + first; x < hull.x1 - 1.6; x += step) l.push([x, hull.y0 + h, 0.62]); return l; });
    const rents = holes.map(([a, b, r]) => [(a < 0 ? hull.x1 : hull.x0) + a, hull.y0 + b, r]), whole = (x, y) => Math.min(...rents.map(([a, b, r]) => Math.hypot((x - a) * 0.8, y - b) - r)), open = (x, y, more = 0) => whole(x, y) < more, z = BACK - 0.1;
    const windows = ports.filter(([x, y]) => !open(x, y, 1.5)); place.farWall(hull, side, windows, whole, z, 0.35);
    for (const [x, y] of windows) { trim.add(new THREE.RingGeometry(0.4, 0.96, 28), x, y, z + 0.09).add(ring(0.43, 0.075, 8, 28), x, y, z + 0.12); if (rnd(x + y) > 0.6) trim.add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), x + 0.62, y, z + 0.5, [Math.PI / 2, 0, 1.1]); for (let i = 0; i < 10; i++) rivet(x + Math.cos(i * 0.628) * 0.72, y + Math.sin(i * 0.628) * 0.72, z + 0.1); }
    for (let x = hull.x0 + 1.2; x < hull.x1; x += 1.7) for (let y = hull.y0; y < hull.y1; y += 0.8) if (!open(x, y + 0.4, 0.2) && !windows.some(p => Math.abs(p[0] - x) < 0.6 && Math.abs(p[1] - y - 0.4) < 1)) trim.box(x, y + 0.4, z + 0.2, 0.06, 0.82, 0.32).box(x, y + 0.4, z + 0.36, 0.2, 0.82, 0.05);
    for (let y = hull.y0 + 1.6; y < hull.y1; y += 1.55) for (let x = hull.x0; x < hull.x1; x += low ? 0.7 : 0.35) if (!open(x, y, 0.3)) { if (Math.round(x / 0.35) % 2) rivet(x, y, z + 0.06); }
  };

  const curve = (dir, x0, length, rake, blunt) => (k, v, side = 1) => { const wide = 4.5 * Math.sin(clamp(k) * Math.PI / 2) ** blunt * (0.3 + 0.7 * v ** 0.45); return [x0 + dir * (1 - k) * (length + rake * v), lerp(ground - 0.8, hull.y1 + 1.1 + (1 - k) ** 2 * 2.4, v), -6.5 + side * wide]; };
  /** The shell of bow or stern, which closes behind the lane you swim in. `k` runs from the tip to the cut, `v` from keel to rail. */
  const shell = (dir, ...form) => Object.assign(curve(dir, ...form), { dir });
  const skin = (f, k0, k1, v0, v1, nk, nv, side, lift = 0) => { const g = new THREE.PlaneGeometry(1, 1, nk, nv), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const k = lerp(k0, k1, uv.getX(i)), v = lerp(v0, v1, uv.getY(i)), q = f(k, v, side); p.setXYZ(i, q[0], q[1], q[2] + lift + (lift ? 0 : (Math.floor(v * 10) % 2) * 0.05 + Math.sin(k * 23 + v * 9) * 0.04)); if (!lift) uv.setXY(i, q[0], q[1]); } g.computeVertexNormals(); return g; };
  /** Draws shells: skin, rails, lapped plates and portholes. */
  const ends = shells => {
    for (const f of shells) {
      mesh(skin(f, 0, 1, 0, 1, low ? 18 : 36, low ? 20 : 40, 1), steel, group, !low); mesh(skin(f, 0, 1, 0, 1, 14, 10, -1), steel, group, false);
      for (const v of [0.35, 0.68, 0.93, 1]) for (let i = 0; i < 12; i++) trim.add(rod(f(i / 12, v), f((i + 1) / 12, v), v === 1 ? 0.09 : 0.05, v === 1 ? 0.09 : 0.05, 6));
      for (let i = 1; i <= 10; i++) { const a = f(i / 10, 1), b = f(i / 10, 1, -1); trim.add(rod(a, [a[0], a[1] + 0.95, a[2]], 0.03, 0.03, 5)); if (i > 1) for (const y of [0.5, 0.95]) { const c = f((i - 1) / 10, 1); if (rnd(i + y * 9) > 0.18) trim.add(rod([c[0], c[1] + y, c[2]], [a[0], a[1] + y - (rnd(i) > 0.8 ? 0.4 : 0), a[2]], 0.022, 0.022, 5)); const e = f((i - 1) / 10, 1, -1); wood.quad([c[0], c[1] - 0.35, c[2]], [a[0], a[1] - 0.35, a[2]], [b[0], b[1] - 0.35, b[2]], [e[0], e[1] - 0.35, e[2]], [0, 1, 0]); } }
    }
    // Lapped plates, rivets and portholes along the outside of the shell
    for (const f of shells) {
      for (let r = 0, n = 7; r < n; r++) for (let i = 1; i < 5; i++) { const k = (i + (r % 2) * 0.5) / 5; if (k < 0.98) trim.add(rod(f(k, r / n), f(k, (r + 1) / n), 0.035, 0.035, 4)); if (r) for (let j = 0; j < (low ? 3 : 8); j++) { const q = f(clamp(k + j / 40), r / n); rivet(q[0], q[1] + 0.1, q[2] + 0.05); } }
      for (const k of [0.45, 0.66, 0.87]) for (const v of [0.45, 0.62]) { const q = f(k, v), turn = Math.atan2(f(k + 0.05, v)[2] - f(k - 0.05, v)[2], Math.abs(f(k + 0.05, v)[0] - f(k - 0.05, v)[0])) * (f.dir < 0 ? -1 : 1); trim.add(new THREE.RingGeometry(0.34, 0.68, 24), q[0], q[1], q[2] + 0.09, [0, turn, 0]).add(ring(0.37, 0.07, 6, 24), q[0], q[1], q[2] + 0.12, [0, turn, 0]); glass.add(new THREE.CircleGeometry(0.36, 20), q[0], q[1], q[2] + 0.08, [0, turn, 0]); }
    }
    mesh(glass.build(), own(new THREE.MeshStandardMaterial({ color: '#0a1a1c', roughness: 0.15 })), group, false);
  };
  /** A rope or stay that hangs between two points. */
  const line = (a, b, sag = 0.4) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2], c = new THREE.QuadraticBezierCurve3(...[a, m, b].map(p => new THREE.Vector3(...p))); trim.add(new THREE.TubeGeometry(c, 10, 0.028, 4)); };
  const pipe = (y, x0, x1, r, zz) => { trim.add(rod([x0, y, zz], [x1, y - 0.25, zz], r, r, 10)); for (let x = x0 + 1; x < x1; x += 2.6) trim.add(new THREE.CylinderGeometry(r * 1.55, r * 1.55, 0.12, 12), x, lerp(y, y - 0.25, (x - x0) / (x1 - x0)), zz, [0, 0, Math.PI / 2]); };
  /** The screw and rudder, behind the stern. */
  const screw = () => { const x = hull.x1 + 8.6, y = ground + 2.3, zz = -6.5; trim.add(rod([x - 2.4, y, zz], [x + 0.4, y, zz], 0.24, 0.2)).box(x + 2, y + 1.2, zz, 1.5, 5.4, 0.16); for (let i = 0; i < 4; i++) { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(0.09, 0.95, 0.42); g.rotateY(0.6); g.translate(0, 1.15, 0); g.rotateX(i * Math.PI / 2 + 0.4); trim.add(g, x + 0.2, y, zz); } trim.add(new THREE.SphereGeometry(0.34, 14, 10), x + 0.2, y, zz); };
  /** A boiler lying on its side. */
  const boiler = x => { const b = new Shapes(), y = ground + 1.75, zz = -3.5; b.add(new THREE.CylinderGeometry(1.55, 1.55, 5, 36, 1), x, y, zz, [0, 0, Math.PI / 2]); mesh(b.build(), steel); for (const e of [-2.5, -0.85, 0.85, 2.5]) { trim.add(ring(1.56, 0.07, 8, 40), x + e, y, zz, [0, Math.PI / 2, 0]); for (let i = 0; i < 18; i++) rivet(x + e + 0.16, y + Math.sin(i * 0.35) * 1.56, zz + Math.cos(i * 0.35) * 1.56); } for (const e of [-1.7, 0, 1.7]) trim.add(ring(0.34, 0.07, 8, 22), x + e, y - 0.2, zz + 1.55).add(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 22), x + e, y - 0.2, zz + 1.53, [Math.PI / 2, 0, 0]).add(rod([x + e - 0.42, y - 0.1, zz + 1.62], [x + e + 0.3, y - 0.3, zz + 1.62], 0.03)); trim.add(rod([x - 1.2, y + 1.4, zz], [x - 1.2, y + 2.8, zz], 0.2)).box(x, ground + 0.12, zz, 4.6, 0.4, 2); };
  /** A triple-expansion engine: three cylinders on legs over their crankshaft. `x` is its first cylinder. */
  const engine = (x0, zz, size = 1) => { const E = new Shapes(); for (let i = 0; i < 3; i++) { const x = i * 1.7, r = 0.46 + i * 0.12; E.add(lathe([[0, 0], [r, 0], [r * 1.12, 0.06], [r * 1.12, 0.16], [r, 0.2], [r, 1], [r * 1.12, 1.04], [r * 1.12, 1.16], [r * 0.4, 1.3], [0, 1.3]], 22), x, 2.7, 0); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) E.add(rod([x + a * 0.62, 0, c * 0.6], [x + a * 0.34, 2.7, c * 0.3], 0.09, 0.07, 7)); E.add(rod([x, 2.7, 0], [x + (i - 1) * 0.12, 1.5, 0], 0.07)).add(rod([x + (i - 1) * 0.12, 1.5, 0], [x, 0.7 + (i - 1) * 0.3, 0], 0.09)); } E.add(rod([-1, 0.7, 0], [5.8, 0.7, 0], 0.13)).add(ring(0.95, 0.1, 10, 34), -0.9, 0.95, 0, [0, Math.PI / 2, 0]); const g = E.build(); g.scale(size, size, size); trim.add(g, x0, ground, zz); };
  /** A funnel that leans, broken off at the top. */
  const funnel = (x, z = -3.5) => { const f = lathe([[1.15, 0], [1.15, 5.4], [1.24, 5.45], [1.24, 5.9], [1.15, 5.95], [1.15, 7.4], [1.26, 7.45], [1.26, 7.6], [1.05, 7.6], [1.05, 5]], 30); f.applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.2)); f.translate(x, hull.y1 - 0.2, z); mesh(f, steel); };
  /** Plates that fell off and lie around her. */
  const litter = () => { const S = new Shapes(); for (let i = 0; i < (low ? 7 : 16); i++) { const x = -16 + rnd(i * 2.3) * 84, zz = rnd(i + 0.4) > 0.6 ? 2.4 + rnd(i) * 2.4 : -7 - rnd(i + 3) * 7; if (x > hull.x0 - 1 && x < hull.x1 + 1 && zz < 0) continue; const g = new THREE.PlaneGeometry(1.4 + rnd(i) * 2.2, 0.9 + rnd(i + 7) * 1.4, 6, 4), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * 1.6 + i) * 0.18 + (rnd(j + i * 9) - 0.5) * 0.07); g.computeVertexNormals(); S.add(g, x, ground + 0.12, zz, [-Math.PI / 2 + (rnd(i + 1) - 0.5) * 0.6, (rnd(i + 2) - 0.5) * 0.5, rnd(i) * 6]); } mesh(S.build(), iron); };
  const done = () => { if (!low) many(shape(new THREE.SphereGeometry(1, 5, 3)), iron, rivets, group, false); mesh(trim.build(), iron, group, !low); };
  return { steel, iron, side, trim, glass, ring, rivet, decks, lining, shell, skin, ends, line, pipe, screw, boiler, engine, funnel, litter, done };
}
