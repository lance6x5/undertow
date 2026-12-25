import * as THREE from 'three';
import { Shapes, lathe, rod } from './shapes.js';
import { clamp, lerp, rnd } from './surfaces.js';

const ball = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h), ring = (r, t, s = 8, n = 28) => new THREE.TorusGeometry(r, t, s, n), FLAT = [Math.PI / 2, 0, 0];

/** Heavy cloth around a limb: a tube from the origin down, with folds that bunch up toward both ends. */
let around = 20, along = 24;
function sleeve(length, r1, r2, seed, squash = 1) {
  const g = new THREE.CylinderGeometry(1, 1, 1, around, along, true), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const h = 0.5 - p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), ends = Math.max(Math.exp(-h * 5.5), Math.exp(-(1 - h) * 5)), round = Math.sqrt(clamp(1 - Math.max(0, h * length < 0.05 ? 1 - h * length / 0.05 : 0) ** 2, 0.1));
    const fold = Math.sin(h * 34 + Math.sin(a * 2 + seed) * 1.7 + seed) * (0.25 + ends * 0.75) + Math.sin(h * 19 - Math.cos(a + seed * 2) * 2.6) * 0.6, r = lerp(r1, r2, h) * round * (1 + fold * 0.055 + Math.sin(a * 3 + h * 5 + seed) * 0.03 + Math.sin(h * Math.PI) * 0.06);
    p.setXYZ(i, Math.cos(a) * r, -h * length, Math.sin(a) * r * squash); uv.setXY(i, uv.getX(i) * r1 * 6.3, h * length);
  }
  g.computeVertexNormals(); return g;
}

/** Ines Calder in standard dress: copper helmet and collar, heavy canvas, brass-toed boots, a lamp in her hand and a net bag. She faces +x. */
export function createDiver(M, low) {
  if (low) { around = 12; along = 16; }
  const root = new THREE.Group(), body = new THREE.Group(), turn = new THREE.Group();
  root.add(turn); turn.add(body);
  const mesh = (geometry, material, to = body) => { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const joint = (x, y, z, to = body) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };

  // Trunk: cloth, then harness, collar and belt over it
  const trunk = sleeve(0.72, 0.235, 0.215, 3, 1.12); trunk.translate(0, 0.33, 0); mesh(trunk, M.canvas); mesh(ball(0.215), M.canvas).position.y = -0.36;
  const belt = new Shapes().add(ring(0.245, 0.03, 8, 30), 0, -0.2, 0, FLAT).add(ring(0.245, 0.03, 8, 30), 0, -0.235, 0, FLAT);
  for (const z of [-0.17, 0.17]) belt.add(new THREE.TorusGeometry(0.27, 0.02, 6, 26, Math.PI * 1.1), 0, 0.03, z, [0, 0, -0.2]); mesh(belt.build(), M.rubber).scale.z = 1.08;
  const lead = new Shapes(); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; lead.add(new THREE.BoxGeometry(0.055, 0.115, 0.13), Math.cos(a) * 0.265, -0.22, Math.sin(a) * 0.285, [0, -a, 0]); } lead.add(new THREE.CylinderGeometry(0.1, 0.12, 0.06, 6), 0.27, 0.08, 0, [0, 0, Math.PI / 2]); mesh(lead.build(), M.lead);
  const collar = new Shapes().add(lathe([[0.16, 0.46], [0.19, 0.42], [0.23, 0.385], [0.29, 0.33], [0.315, 0.25], [0.31, 0.2], [0.285, 0.2]], 34, 22)).add(ring(0.3, 0.018, 8, 34), 0, 0.225, 0, FLAT); mesh(collar.build(), M.copper).scale.z = 1.08;
  const studs = new Shapes(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; studs.add(new THREE.CylinderGeometry(0.017, 0.02, 0.035, 6), Math.cos(a) * 0.295, 0.27, Math.sin(a) * 0.32); } studs.add(ring(0.19, 0.028, 8, 30), 0, 0.42, 0, FLAT).add(ring(0.185, 0.02, 8, 30), 0, 0.462, 0, FLAT); mesh(studs.build(), M.brass);

  // Helmet: four windows with guards, valves and the elbow the hose screws onto
  const helm = joint(0, 0.62, 0), shell = ball(0.225, 40, 28); shell.scale(1.02, 1.06, 1); mesh(shell, M.copper, helm);
  const rims = new Shapes(), glass = new Shapes(), window_ = (yaw, pitch, r) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, pitch, 'YZX')), add = (s, g, out) => { g.translate(0, 0, 0); g.rotateY(Math.PI / 2); g.translate(out, 0, 0); g.applyQuaternion(q); s.add(g); };
    add(rims, new THREE.CylinderGeometry(r * 1.12, r * 1.22, 0.05, 26, 1, true).rotateX(Math.PI / 2), 0.215); add(rims, ring(r * 1.08, 0.019, 8, 28), 0.242); add(glass, new THREE.CircleGeometry(r, 24), 0.226);
    for (const k of [-0.45, 0, 0.45]) { add(rims, new THREE.CylinderGeometry(0.007, 0.007, r * 2 * Math.sqrt(1 - k * k), 6).translate(k * r, 0, 0), 0.25); if (k) add(rims, new THREE.CylinderGeometry(0.007, 0.007, r * 2 * Math.sqrt(1 - k * k), 6).rotateZ(Math.PI / 2).translate(0, k * r, 0), 0.25); }
    for (let i = 0; i < 6; i++) add(rims, ball(0.012, 8, 6).translate(Math.cos(i * 1.047) * r * 1.16, Math.sin(i * 1.047) * r * 1.16, 0), 0.24);
  };
  window_(0, 0, 0.098); window_(1.25, 0, 0.072); window_(-1.25, 0, 0.072); window_(0, 0.98, 0.062);
  rims.add(ring(0.195, 0.026, 8, 32), 0, -0.155, 0, FLAT).add(new THREE.CylinderGeometry(0.036, 0.045, 0.1, 12), -0.17, 0.19, 0, [0, 0, 0.72]).add(ring(0.04, 0.012, 6, 14), -0.2, 0.225, 0, [Math.PI / 2, -0.72, 0]).add(new THREE.CylinderGeometry(0.03, 0.036, 0.07, 10), -0.05, 0.0, 0.235, FLAT).add(new THREE.CylinderGeometry(0.044, 0.044, 0.02, 8), -0.05, 0, 0.275, FLAT).add(rod([-0.19, -0.08, 0.1], [-0.23, 0.1, 0.05], 0.012));
  mesh(rims.build(), M.brass, helm); mesh(glass.build(), M.glass, helm);

  // Limbs
  const limb = (x, y, z, a, b, r, seed) => { const top = joint(x, y, z), low = joint(0, -a, 0, top); mesh(sleeve(a + 0.03, r, r * 0.86, seed), M.canvas, top); mesh(ball(r * 0.86, 16, 12), M.canvas, low); mesh(sleeve(b, r * 0.88, r * 0.62, seed + 5), M.canvas, low); return { top, low, end: joint(0, -b, 0, low) }; };
  const arms = [limb(0.02, 0.2, 0.27, 0.28, 0.27, 0.088, 1), limb(0.02, 0.2, -0.27, 0.28, 0.27, 0.088, 9)], legs = [limb(0, -0.36, 0.115, 0.37, 0.36, 0.122, 4), limb(0, -0.36, -0.115, 0.37, 0.36, 0.122, 13)];
  for (const a of arms) {
    const hand = new Shapes().add(new THREE.CapsuleGeometry(0.04, 0.045, 5, 12), 0, -0.05, 0); for (let i = 0; i < 4; i++) hand.add(new THREE.CapsuleGeometry(0.0145, 0.05, 4, 8), 0.028, -0.105 + Math.abs(i - 1.3) * 0.006, -0.036 + i * 0.024, [0, 0, 0.65]).add(new THREE.CapsuleGeometry(0.0135, 0.03, 4, 8), 0.062, -0.108, -0.036 + i * 0.024, [0, 0, 2.1]); hand.add(new THREE.CapsuleGeometry(0.016, 0.045, 4, 8), 0.035, -0.055, 0.045, [0.5, 0, 0.5]);
    mesh(hand.build(), M.rubber, a.end); mesh(ring(0.056, 0.014, 8, 20), M.brass, a.end).rotation.x = Math.PI / 2;
  }
  for (const l of legs) {
    const boot = new THREE.CapsuleGeometry(0.075, 0.15, 6, 16); boot.rotateZ(Math.PI / 2); boot.scale(1, 0.95, 1); mesh(new Shapes().add(boot, 0.055, -0.065, 0).add(new THREE.CylinderGeometry(0.082, 0.08, 0.13, 18), 0, 0.01, 0).build(), M.rubber, l.end);
    mesh(new Shapes().box(0.05, -0.143, 0, 0.32, 0.045, 0.155).build(), M.lead, l.end); const toe = new THREE.SphereGeometry(0.081, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); toe.rotateZ(-Math.PI / 2); toe.scale(1.15, 0.92, 1); mesh(new Shapes().add(toe, 0.125, -0.065, 0).add(ring(0.084, 0.012, 6, 20), 0, 0.05, 0, FLAT).build(), M.brass, l.end);
  }

  // Lamp
  const lamp = joint(0.03, -0.09, 0, arms[0].end);
  const cage = new Shapes().add(lathe([[0, 0], [0.05, 0], [0.055, 0.02], [0.055, 0.13], [0.075, 0.16], [0.098, 0.215], [0.104, 0.27], [0.09, 0.272]], 28)).add(ring(0.1, 0.011, 8, 28), 0, 0.27, 0, FLAT).add(new THREE.TorusGeometry(0.07, 0.01, 6, 18, Math.PI), -0.05, 0.08, 0, [0, 0, Math.PI / 2]); for (let i = 0; i < 3; i++) cage.add(ring(0.057, 0.005, 5, 20), 0, 0.045 + i * 0.03, 0, FLAT); for (let i = 0; i < 4; i++) cage.add(rod([Math.cos(i * 0.785) * 0.1, 0.285, Math.sin(i * 0.785) * 0.1], [-Math.cos(i * 0.785) * 0.1, 0.285, -Math.sin(i * 0.785) * 0.1], 0.004, 0.004, 5));
  mesh(cage.build(), M.brass, lamp);
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.088, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0c8').multiplyScalar(5), side: THREE.DoubleSide }));
  bulb.rotation.x = -Math.PI / 2; bulb.position.y = 0.262; lamp.add(bulb); lamp.rotation.z = Math.PI;
  // Net bag: a sack of cords with gold showing through
  const bag = joint(-0.24, -0.2, 0.14), cords = new Shapes(), R = h => Math.sin(Math.min(1, h * 1.08) * Math.PI) ** 0.6 * 0.19 + 0.012;
  for (let i = 0; i < 14; i++) for (const way of [1, -1]) { const pts = Array.from({ length: 9 }, (_, k) => { const h = k / 8, a = i * Math.PI / 7 + way * h * 1.5; return new THREE.Vector3(Math.cos(a) * R(h), -h * 0.5, Math.sin(a) * R(h)); }); cords.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 7 : 12, 0.0055, low ? 3 : 4)); }
  const sack = mesh(cords.build(), M.net, bag), loot = new Shapes(); for (let i = 0; i < (low ? 14 : 26); i++) { const a = rnd(i) * 6.3, r = Math.sqrt(rnd(i + 5)) * 0.13; loot.add(new THREE.CylinderGeometry(0.042, 0.042, 0.011, 14), Math.cos(a) * r, -0.24 - rnd(i + 9) * 0.19, Math.sin(a) * r, [rnd(i + 2) * 3, 0, rnd(i + 3) * 3]); } const gold = mesh(loot.build(), M.brass, bag);

  let phase = 0, lean = 0, yaw = 0, reach = 0, lag = 0;
  const v = new THREE.Vector3();
  return {
    root, lamp,
    /** Where the hose joins the helmet, in the world. */
    valve: () => helm.localToWorld(v.set(-0.2, 0.24, 0)),
    /** Moves every joint for this frame. `dir` is the way the hose pulls while riding. */
    pose(state, dt, t, dir) {
      const { p } = state, speed = Math.hypot(p.vx, p.vy), k = clamp(speed / 6), ease = s => 1 - Math.exp(-s * dt), over = state.status === 'lost';
      yaw += ((p.face > 0 ? 0 : Math.PI) - yaw) * ease(11); turn.rotation.y = yaw + 0.3 * Math.cos(yaw);
      const fwd = Math.cos(yaw) >= 0 ? 1 : -1, hx = state.riding ? dir.x : p.vx / 6 * 1.15, hy = state.riding ? dir.y + 0.15 : 0.62 + p.vy / 6 * 0.55;
      const want = over ? -1.2 : Math.max(-1.9, Math.min(1.9, Math.atan2(-hx, Math.max(state.riding ? -1 : 0.12, hy)))) * fwd;
      lean += (want - lean) * ease(state.riding ? 14 : 8); body.rotation.z = lean + Math.sin(t * 1.4) * 0.035; body.rotation.y = Math.sin(phase * 0.5) * 0.1 * (0.4 + k);
      body.position.y = Math.sin(t * 1.1) * 0.05 * (1 - k);
      phase += dt * (2.2 + k * 9 + (state.push ? 10 : 0));
      const kick = state.riding ? 0.12 : 0.16 + k * 0.55, drag = state.riding ? -0.35 : -0.12 - k * 0.2;
      legs.forEach((l, i) => { const s = Math.sin(phase + i * Math.PI); l.top.rotation.z = drag + s * kick; l.top.rotation.x = (i ? 1 : -1) * 0.09; l.low.rotation.z = -0.25 - k * 0.35 - Math.max(0, Math.cos(phase + i * Math.PI)) * kick * 0.9; l.end.rotation.z = -0.3 - k * 0.5; });
      reach += ((state.riding ? 1 : 0) - reach) * ease(10); lag += ((speed > 1 ? 1 : 0) - lag) * ease(4);
      // Front arm holds the lamp out; the other pulls through the water, or both reach up the rope.
      arms[0].top.rotation.set(-0.25, 0, lerp(1.25 - lean * 0.55, 1.1, reach) + Math.sin(phase * 0.5) * 0.08); arms[0].low.rotation.z = 0.35;
      arms[1].top.rotation.set(0.3 + lag * 0.35, 0, lerp(0.5 + Math.sin(phase * 0.5) * (0.35 + k * 0.75), 2.9, reach)); arms[1].low.rotation.z = lerp(0.7 + Math.cos(phase * 0.5) * 0.4, 0.15, reach);
      const w = state.bag.reduce((n, r) => n + r.weight, 0);
      bag.scale.setScalar(lerp(bag.scale.x, 0.6 + Math.min(1, w / 14) * 0.95, ease(9))); bag.rotation.z = -lean * 0.8 - p.vx * 0.03 * fwd + Math.sin(t * 2.1) * 0.06; gold.visible = w > 0 || state.coinsHeld > 0; sack.visible = true;
      const stretch = state.push ? 1.06 : 1; body.scale.set(2 - stretch, stretch, 2 - stretch);
      helm.rotation.z = -lean * 0.35;
    },
  };
}
