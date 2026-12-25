import * as THREE from 'three';
import { rod } from './shapes.js';
import { drown, rnd } from './surfaces.js';
import { createPlace, BACK } from './world.js';
import { createSteel } from './steel.js';

/** The name on the bow, worn thin. */
function nameplate(text) {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 160 }), x = c.getContext('2d');
  x.font = '132px "Saira Stencil One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, 512, 86, 1000);
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.globalAlpha = rnd(i) * 0.7; x.beginPath(); x.arc(rnd(i + 0.2) * 1024, rnd(i + 0.6) * 160, 1 + rnd(i + 0.8) ** 4 * 13, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Dive 2: the steamer Corrigan, sitting upright with her near side torn away. */
export function buildWreck(state, scans, M, low) {
  const { solids, rooms } = state, place = createPlace(state, scans, M, low), { group, ground, own, mesh, put } = place;
  const hull = rooms[0], bridge = rooms[1], K = createSteel(place, scans, low, hull), { steel, side, trim, ring, line, pipe, shell, skin } = K;

  K.decks(solids);

  // The far side, seen from within: portholes and rents open to the sea
  K.lining([[3.1, 6.2, 3.4], [7.9, 3.4, 3.4], [13, 3.4, 3.4]], [[15.6, 6.2, 2.7], [-5.5, 12.6, 2.1], [3, 11.6, 1.7], [-9.5, 1.4, 1.5]]);

  const top = hull.y1, bow = shell(-1, hull.x0 + 0.2, 10, 3.6, 0.75), stern = shell(1, hull.x1 - 0.2, 8, 3.2, 0.5);
  K.ends([bow, stern]);
  const name = nameplate('CORRIGAN'), paint = own(drown(new THREE.MeshStandardMaterial({ map: name, transparent: true, color: '#c9c4ae', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), 0.15)); mesh(skin(bow, 0.3, 0.86, 0.79, 0.88, 24, 3, 1, 0.12), paint, group, false);
  { const a = bow(0.34, 0.72); trim.add(ring(0.3, 0.09, 8, 18), a[0], a[1], a[2] + 0.12).add(rod([a[0], a[1], a[2] + 0.25], [a[0], a[1] - 2.2, a[2] + 0.4], 0.1)).add(ring(0.85, 0.12, 8, 18, Math.PI), a[0], a[1] - 1.5, a[2] + 0.42, [0, 0, Math.PI]).add(rod([a[0] - 0.7, a[1] - 0.3, a[2] + 0.4], [a[0] + 0.7, a[1] - 0.3, a[2] + 0.4], 0.07)); }
  K.screw();

  // On deck: rails, a mast with its boom, the funnel and vents
  for (let x = hull.x0; x < hull.x1; x += 1.5) { if (x > bridge.x0 - 1.4 && x < bridge.x1 || rnd(x * 3) > 0.88) continue; trim.add(rod([x, top, BACK + 0.1], [x + (rnd(x) - 0.5) * 0.16, top + 1.1, BACK + 0.1], 0.035, 0.03, 6)); for (const y of [0.4, 0.75, 1.08]) if (rnd(x + y * 7) > 0.15) trim.add(rod([x, top + y, BACK + 0.1], [x + 1.5, top + y - (rnd(x * y) > 0.88 ? 0.35 : 0), BACK + 0.1], 0.024, 0.024, 5)); }
  const mast = [12.4, top + 11.5, -4.4]; trim.add(rod([12, top - 0.2, -4.2], mast, 0.26, 0.13, 12)).add(rod([12.05, top + 1.5, -4], [22.6, top + 6.4, -3.4], 0.14, 0.09, 10)).box(12.3, top + 8, -4.3, 2.2, 0.12, 0.3); line(mast, [22.6, top + 6.4, -3.4], 0.2); line(mast, [bow(0.1, 1)[0], bow(0.1, 1)[1], -6.5], 0.8); line(mast, [16.5, top + 1, BACK + 0.1], 0.2); line(mast, [8.6, top + 1, BACK + 0.1], 0.2); line(mast, [bridge.x0 + 1, bridge.y1, -4.6], 1.4); line([22.6, top + 6.4, -3.4], [23.6, top + 0.8, -3.2], 0.05);
  K.funnel(42); line([43.4, top + 6.4, -3.4], [48, top + 1, -4.4], 0.3); line([43.2, top + 6.4, -3.2], [bridge.x1, bridge.y1, -4], 0.2);
  for (const [x, zz, s, turn] of [[10.1, -3.4, 1, 0.4], [28.2, -4, 1.15, -0.5]]) { const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 1.1, 0], [0.06, 1.5, 0.1], [0.2, 1.72, 0.42]].map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(curve, 14, 0.26, 16); trim.add(g.scale(s, s, s), x, top, zz, [0, turn, 0]).add(ring(0.36 * s, 0.05, 8, 20), x + 0.2 * s, top + 1.74 * s, zz + 0.44 * s, [-0.7, turn, 0]); }

  // The bridge, with its windows gone
  { const w = [[bridge.x0 + 1, bridge.y0 + 3, 2.2, 1.7], [bridge.x0 + 3.9, bridge.y0 + 3, 2.2, 1.7], [bridge.x0 + 6.8, bridge.y0 + 3, 2.2, 1.7]]; place.farWall(bridge, side, w, (x, y) => Math.hypot(x - bridge.x1, y - bridge.y0) - 1.6); w.forEach(h => place.frame(h)); put('GothicCabinet_01', bridge.x0 + 1.8, bridge.y0 - 0.05, BACK + 0.6, 0.05, 0.85, 0.05); put('WoodenTable_01', bridge.x0 + 4.4, bridge.y0, BACK + 1.2, 0.1, 1.2); put('Lantern_01', bridge.x0 + 4.1, bridge.y0 + 0.66, BACK + 1.2, 0.4, 1.5); }

  // Below: pipes, a boiler, the engine, and what the crew left
  pipe(-36.7, 9, 27, 0.13, -4.3); pipe(-37.05, 9, 21, 0.08, -4.2); pipe(-42, 24.5, 43, 0.16, -4.2); pipe(-31.5, 15, 43, 0.12, -4.3); pipe(-31.85, 22, 43, 0.07, -4.2);
  if (!low) for (const [x, y, s] of [[15.5, -38.7, 1.5], [22.4, -44.2, 1.6], [33.4, -38.5, 1.4], [41.8, -38.6, 1.5]]) put('modular_industrial_pipes_01', x, y, BACK + 0.35, 0, s);
  K.boiler(30.2);
  K.engine(37.2, -3.6);
  const cargo = (x, y, list) => list.forEach(([n, dx, dy, zz, turn, size, tilt = 0]) => put(n, x + dx, y + dy, BACK + zz, turn, size, tilt));
  cargo(9, ground, [['wine_barrel_01', 5.6, -0.1, 1, 0.3, 1.1], ['wine_barrel_01', 6.6, -0.05, 1.2, 1.4, 1.05, 0.12], ['wooden_crate_01', 9.6, -0.1, 1.2, 0.3, 1.5], ['wooden_crate_02', 9.7, 0.72, 1.1, 1.3, 1], ['wooden_crate_02', 11.2, -0.05, 1.7, 0.5, 1.2, 0.08], ['wine_barrel_01', 12.8, 0.24, 1.6, 0.5, 1, 1.5]]);
  cargo(9, -40.6, [['WoodenTable_01', 3.2, 0, 1.1, 0.1, 1.2], ['metal_jug', 2.9, 0.65, 1.1, 1, 0.9], ['WoodenChair_01', 5.1, 0, 1.3, -0.7, 0.55], ['GothicCabinet_01', 7.6, -0.05, 0.7, 0, 0.9, -0.04], ['wine_barrel_01', 11.8, 0, 1, 0, 1], ['wooden_crate_01', 20.7, 0, 1.2, 0.7, 1.3], ['WoodenTable_01', 24.6, 0, 1.2, -0.1, 1.2], ['vintage_grandfather_clock_01', 27.6, 0, 0.6, 0.1, 0.95, 0.1], ['wooden_crate_02', 31.6, 0, 1.1, 0.4, 1.2]]);
  cargo(12.4, -35.4, [['wooden_crate_01', 2.3, 0, 1.1, 0.4, 1.4], ['wooden_crate_02', 3.7, 0, 1.3, 1.2, 1.1], ['wine_barrel_01', 8.2, 0, 1, 0, 1.05], ['wooden_crate_01', 22.4, 0, 1.2, -0.3, 1.3], ['wine_barrel_01', 24.8, 0, 1, 0, 1]]);
  cargo(8, top, [['wooden_crate_02', 10.6, 0, 1.4, 0.3, 1.2]]);

  // Around her: plates that fell off, boulders, and an older wreck in the murk
  K.litter();
  for (const [x, zz, s, t] of [[-9, -9, 2.6, 1], [59, -10, 3, 2], ...(low ? [] : [[-14, -6, 1.5, 3], [64, -6, 1.7, 5], [-22, -15, 4.2, 4], [72, -17, 4.6, 0.6]])]) put('namaqualand_boulder_04', x, ground - s * 0.35, zz, t, s);
  if (!low) place.ship('hull_far', -34, ground - 4, -30, 0.3, 0.5, 0.12);
  K.done();
  place.nature(0.7);
  const world = place.done(steel), dispose = world.dispose; world.dispose = () => { name.dispose(); dispose(); }; return world;
}
