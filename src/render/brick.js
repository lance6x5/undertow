import * as THREE from 'three';
import { Shapes, lathe, rod } from './shapes.js';
import { rnd } from './surfaces.js';
import { ragged, wave, BACK, FRONT } from './world.js';

const box = size => { const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size, uv.getY(i) * size * 0.3); return g; };

/** Houses of the drowned town: brick walls, rooms you can see into, streets, lamps. Shared by every dive with a street. Call `done` before the place's own. */
export function createBrick(place, scans, low) {
  const { group, ground, own, shape, mesh, many, at, put, beam, frame } = place;
  const bright = new THREE.Color('#e8c4aa').multiplyScalar(3.6), brick = own(scans.surface('mossy_brick', { color: bright, side: THREE.DoubleSide }, 0.3)), broken = own(ragged(scans.surface('mossy_brick', { color: bright, side: THREE.DoubleSide }, 0.3))), roofing = own(scans.surface('roof_slates_02', { color: '#4a5254' }, 0.3)), iron = own(scans.surface('rusty_metal_02', { color: '#5a4c42' }, 0.4)), papers = ['#a9b39a', '#c2a583'].map(color => own(ragged(scans.surface('worn_mossy_plasterwall', { side: THREE.DoubleSide, color }, 0.4))));
  const loosely = own(scans.surface('worn_mossy_plasterwall', { color: '#a06f58' }, 0.3)), single = shape(box(0.2));
  const metal = new Shapes(), cores = new Shapes(), facade = new Shapes(), roof = new Shapes(), dark = new Shapes(), frames = new Shapes(), edges = [];
  const pot = () => lathe([[0.2, 0], [0.24, 0.1], [0.17, 0.7], [0.22, 0.76]], 14);

  return {
    brick, iron, loosely, metal, dark, frames, roof,
    /** A brick wall. Its near edge is broken off course by course. */
    wall(b, to = group) {
      const cx = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, core = to === group ? cores : new Shapes(); core.box(cx, (b.y0 + b.y1) / 2, (FRONT - 0.5 + BACK) / 2, w * 0.96, b.y1 - b.y0, FRONT - 0.5 - BACK); if (core !== cores) mesh(core.build(), brick, to);
      const list = to === group ? edges : [], n = Math.round((b.y1 - b.y0) / (low ? 0.22 : 0.15)), h = (b.y1 - b.y0) / n;
      for (let i = 0; i < n; i++) { const y = b.y0 + h * (i + 0.5), k = rnd(i * 1.7 + b.x0), deep = 0.36 + k * 0.3; for (const e of i % 2 ? [0] : [-1, 1]) list.push(at(cx + e * w * 0.25, y, FRONT - 0.62 + deep / 2 + (rnd(i + e * 5) - 0.5) * 0.1, i % 2 ? w * 1.03 : w * 0.49, h * 0.88, deep, 0, (k - 0.5) * 0.1, 0)); }
      if (list !== edges) many(single, loosely, list, to, true, 0.6);
    },
    /** The far side of a room: brick with what is left of the plaster, windows on each storey, posts and a chimney. `n` picks the plaster, `gone` is the x of the corner that fell. */
    room(r, n, storeys, gone, chimney, step = 4.2) {
      const w = r.x1 - r.x0, holes = []; storeys.forEach((y, s) => { for (let x = r.x0 + 1.9; x < r.x1 - 2.4; x += step) if (rnd(x + s * 3.3 + n) > 0.12) holes.push([x, y, 1.4, 2.1]); });
      const whole = (x, y) => Math.hypot(x - gone, y - r.y1 + 0.5) - 2.4, paper = (x, y) => Math.min(whole(x, y) - 0.5, (0.22 + (y - r.y0) / (r.y1 - r.y0) * 0.35 - wave(x * 3 + n * 9, y * 4)) * 1.6), cell = low ? 0.35 : 0.25;
      place.farWall(r, broken, holes, whole, BACK - 0.1, cell); place.farWall(r, papers[n], holes, paper, BACK - 0.03, cell); holes.forEach(h => frame(h));
      for (let x = r.x0 + 0.5; x < r.x1; x += w / 3 - 0.3) beam([x, r.y0 - 0.2, BACK + 0.08], [x, r.y1, BACK + 0.08], 0.24, 0.22);
      if (chimney === undefined) return;
      cores.box(chimney, (r.y0 + r.y1) / 2 + 2, BACK - 0.55, 1.7, r.y1 - r.y0 + 9, 1.2).box(chimney, r.y1 + 6.4, BACK - 0.55, 2, 0.3, 1.5); metal.add(pot(), chimney - 0.4, r.y1 + 6.5, BACK - 0.5).add(pot(), chimney + 0.4, r.y1 + 6.5, BACK - 0.5, [0, 0, 0.3]);
    },
    /** Furniture along a floor: [model, meters from x, z from the far wall, turn, size, tilt, lift]. */
    set(x, y, list) { list.forEach(([name, dx, z, turn, size, tilt = 0, dy = 0]) => low && name.includes('vase') || put(name, x + dx, y + dy, BACK + z, turn, size, tilt)); },
    /** A house front in the distance. */
    house(x, z, w, h, k) {
      const y = ground - 0.6, t = y + h, d = 6, rise = w * (0.42 + k * 0.2), hip = w * 0.5 + 0.35; facade.box(x, y + h / 2, z, w, h, d); roof.quad([x - hip, t - 0.2, z + d / 2 + 0.3], [x - hip, t - 0.2, z - d / 2], [x, t + rise, z - d / 2], [x, t + rise, z + d / 2 + 0.3], [-1, 1, 0]).quad([x + hip, t - 0.2, z + d / 2 + 0.3], [x + hip, t - 0.2, z - d / 2], [x, t + rise, z - d / 2], [x, t + rise, z + d / 2 + 0.3], [1, 1, 0]);
      const s = facade.positions.length / 3; facade.positions.push(x - w / 2, t, z + d / 2, x + w / 2, t, z + d / 2, x, t + rise - 0.15, z + d / 2); facade.normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1); facade.uvs.push(0, 0, w, 0, w / 2, rise); facade.indices.push(s, s + 1, s + 2);
      facade.box(x + w * 0.28, t + rise * 0.7, z, 1, rise, 1); const f = z + d / 2;
      for (let c = -1; c <= 1; c++) for (let v = y + 2.4; v < t - 0.8; v += 3) { const wx = x + c * w * 0.3; dark.box(wx, v, f + 0.02, w * 0.15, 1.7, 0.06); frames.box(wx, v - 0.95, f + 0.12, w * 0.2, 0.14, 0.34).box(wx, v + 0.95, f + 0.08, w * 0.19, 0.18, 0.2).box(wx, v, f + 0.07, 0.07, 1.7, 0.08).box(wx, v + 0.1, f + 0.07, w * 0.15, 0.06, 0.08); if (rnd(wx + v) > 0.6) frames.add(new THREE.BoxGeometry(w * 0.09, 1.7, 0.06), wx + w * 0.13, v - 0.1, f + 0.12, [0, 0, (rnd(v + c) - 0.5) * 0.4]); }
    },
    /** The church tower, seen from down the street. */
    spire(x, z) {
      const y = ground - 0.5; facade.box(x, y + 10, z, 5.4, 20, 5.4).box(x, y + 20.2, z, 6, 0.5, 6); const g = new THREE.ConeGeometry(4, 11, 4, 1); g.rotateY(Math.PI / 4); roof.add(g, x, y + 25.8, z); dark.box(x, y + 16.4, z + 2.72, 1.5, 3, 0.05).box(x, y + 5, z + 2.72, 1.8, 4, 0.05);
      metal.add(new THREE.TorusGeometry(1, 0.12, 8, 28), x, y + 12, z + 2.75).add(rod([x, y + 12, z + 2.8], [x + 0.5, y + 12.5, z + 2.8], 0.06)).add(rod([x, y + 12, z + 2.8], [x - 0.1, y + 12.8, z + 2.8], 0.05)).add(rod([x, y + 31, z], [x, y + 33.4, z], 0.07)).add(rod([x - 0.6, y + 32.6, z], [x + 0.6, y + 32.6, z], 0.06));
    },
    /** A street lamp. */
    lamp(x, z, lean) {
      const g = new Shapes().add(lathe([[0.3, 0], [0.3, 0.12], [0.18, 0.3], [0.13, 0.9], [0.08, 1.1], [0.065, 3.5], [0.11, 3.56], [0.05, 3.7]], 14)).add(rod([-0.35, 3.2, 0], [0.35, 3.2, 0], 0.03)).build(); metal.add(g, x, ground, z, [0, 0, lean]);
      put('Lantern_01', x - Math.sin(lean) * 3.66, ground + Math.cos(lean) * 3.66, z, 0.3, 2.8, lean).traverse(o => { o.castShadow = false; });
    },
    /** Fallen brick on the seabed near each x. */
    fallen(near, count) { const list = []; for (let i = 0; i < count; i++) { const close = rnd(i * 2.9) > 0.5, x = near[i % near.length] + (rnd(i) + rnd(i + 0.5) - 1) * 3.4, z = close ? 1.7 + rnd(i + 3) * 2.6 : -5.6 - rnd(i + 5) * 3; list.push(at(x, ground + 0.04 + rnd(i + 7) * 0.08, z, 0.34, 0.14, 0.17, rnd(i) * 0.8, rnd(i + 1) * 6, rnd(i + 2) * 0.7)); } many(single, loosely, list, group, false, 0.6); },
    done() {
      many(single, loosely, edges, group, !low, 0.6);
      const add = (s, m, shadow) => { if (s.positions.length) mesh(s.build(), m, group, shadow); };
      add(cores, brick, true); add(facade, brick, false); add(frames, place.planks, false); add(roof, roofing, false); add(dark, own(new THREE.MeshBasicMaterial({ color: '#010507' })), false); add(metal, iron, !low);
    },
  };
}
