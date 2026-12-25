import * as THREE from 'three';
import { Shapes } from './shapes.js';
import { clamp, lerp, rnd } from './surfaces.js';

const RINGS = 56, SIDES = 18, LENGTH = 5.4, calm = new THREE.Color('#ffe2a8'), hunt = new THREE.Color('#ff4a2c');

/** A long skull with a brow, a snout and hollows behind the jaw. It faces +x. `lower` makes the jaw. */
function skullShape(lower) {
  const g = new THREE.SphereGeometry(1, 36, 24), p = g.attributes.position, uv = g.attributes.uv, tone = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (x + 1) / 2, taper = lerp(1, 0.62, k ** 1.5) * (1 + 0.5 * k ** 6), brow = Math.exp(-((k - 0.52) ** 2) * 60) * Math.max(0, y) * Math.abs(z) * 1.1, cheek = Math.exp(-((k - 0.3) ** 2) * 40) * Math.abs(z) * 0.16, ridge = Math.sin(k * 26) * 0.012 * Math.max(0, y);
    const flat = lower ? (y > 0 ? 0.15 : 0.62) : (y < 0 ? 0.24 : 1), wide = 0.235 * taper + cheek * 0.2;
    p.setXYZ(i, lerp(lower ? 0 : -0.2, lower ? 0.64 : 0.69, k), (y * taper * 0.21 + brow * 0.09 + ridge) * flat + (lower ? 0 : 0.03 + k * k * -0.03), z * wide); uv.setXY(i, k * 1.2, uv.getY(i) * 0.6);
    const dark = lower ? clamp(0.75 - y * 0.6) : clamp(0.55 - y * 0.5); tone.set([lerp(0.45, 1.6, dark), lerp(0.5, 1.5, dark), lerp(0.5, 1.25, dark)], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(tone, 3)); g.computeVertexNormals(); return g;
}

/** The Lantern Eel: a body that follows its own head, a fin that ripples, jaws, and a lantern that copies yours. */
export function createEelBody(M, halo, low) {
  const root = new THREE.Group(), geometry = new THREE.BufferGeometry(), count = (RINGS + 1) * (SIDES + 1), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), tone = new Float32Array(count * 3), uv = new Float32Array(count * 2), index = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDES; j++) { uv.set([i / RINGS * LENGTH, j / SIDES * 1.2], (i * (SIDES + 1) + j) * 2); { const back = Math.cos(j / SIDES * Math.PI * 2), spot = rnd(Math.floor(i / 2) * 7.3 + Math.floor(j / 2) * 3.1) > 0.72 ? 0.55 : 1, band = 0.8 + 0.25 * Math.sin(i * 0.9), k = clamp(0.5 - back * 0.65); tone.set([lerp(0.42, 1.7, k) * spot * band, lerp(0.48, 1.55, k) * spot * band, lerp(0.48, 1.2, k) * spot * band], (i * (SIDES + 1) + j) * 3); } if (i < RINGS && j < SIDES) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; index.push(a, b, a + 1, b, b + 1, a + 1); } }
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geometry.setAttribute('color', new THREE.BufferAttribute(tone, 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geometry.setIndex(index);
  const skin = M.skin.clone(); skin.onBeforeCompile = M.skin.onBeforeCompile; skin.side = THREE.DoubleSide; skin.vertexColors = true; skin.roughness = 0.5;
  const body = new THREE.Mesh(geometry, skin); body.frustumCulled = false; body.castShadow = !low;
  const finPos = new Float32Array((RINGS + 1) * 6), finGeo = new THREE.BufferGeometry(), finIndex = []; for (let i = 0; i < RINGS; i++) finIndex.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  finGeo.setAttribute('position', new THREE.BufferAttribute(finPos, 3)); { const w = new Float32Array((RINGS + 1) * 6); for (let i = 0; i <= RINGS; i++) { const spine = i % 2 ? 1 : 0.45; w.set([0.35, 0.35, 0.35, spine, spine, spine], i * 6); } finGeo.setAttribute('color', new THREE.BufferAttribute(w, 3)); } finGeo.setIndex(finIndex);
  const finMat = new THREE.MeshBasicMaterial({ color: '#3a5a55', vertexColors: true, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }), fin = new THREE.Mesh(finGeo, finMat); fin.frustumCulled = false;
  // Glowing spots along the side
  const spots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff' }), 26); spots.frustumCulled = false;

  const head = new THREE.Group(), part = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = !low; head.add(o); return o; };
  part(skullShape(false), skin);
  const gills = new Shapes(); for (const z of [-1, 1]) for (let i = 0; i < 4; i++) gills.add(new THREE.TorusGeometry(0.1, 0.009, 5, 12, 2), -0.02 - i * 0.055, 0, z * (0.222 + i * 0.004), [0, z > 0 ? 0.2 : -0.2, 2.1]); part(gills.build(), new THREE.MeshStandardMaterial({ color: '#160c0a', roughness: 0.6 }));
  const throat = new THREE.SphereGeometry(1, 18, 12); throat.scale(0.25, 0.17, 0.17); throat.translate(-0.02, -0.03, 0); part(throat, new THREE.MeshStandardMaterial({ color: '#3a1210', roughness: 0.4 }));
  const jaw = new THREE.Group(), chin = skullShape(true), gum = new THREE.SphereGeometry(1, 18, 10); gum.scale(0.27, 0.03, 0.13); gum.translate(0.3, 0.025, 0); jaw.position.set(0.06, -0.08, 0); jaw.add(new THREE.Mesh(chin, skin), new THREE.Mesh(gum, new THREE.MeshStandardMaterial({ color: '#5c1f1c', roughness: 0.3 }))); head.add(jaw);
  const teeth = (y, dir) => { const s = new Shapes(); for (let i = 0; i < 10; i++) for (const z of [-1, 1]) { const r = rnd(i * 3.3 + z + dir), k = (i + r * 0.6) / 10.5, long = 0.045 + r ** 2 * 0.1 + (k > 0.75 ? 0.05 : 0); s.add(new THREE.ConeGeometry(0.008 + long * 0.045, long, 6), 0.12 + k * 0.5, y + dir * long * 0.42, z * 0.155 * Math.sqrt(1 - k * k * 0.86), [(dir > 0 ? 0 : Math.PI) + z * 0.16, 0, (r - 0.5) * 0.3 - 0.12]); } return s.build(); };
  const bone = new THREE.MeshStandardMaterial({ color: '#d8d2b8', roughness: 0.35 }); head.add(new THREE.Mesh(teeth(0, -1), bone)); jaw.add(new THREE.Mesh(teeth(0.02, 1), bone));
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fff' }), eyes = new Shapes().add(new THREE.SphereGeometry(0.036, 14, 10), 0.36, 0.105, 0.142).add(new THREE.SphereGeometry(0.036, 14, 10), 0.36, 0.105, -0.142).build(); head.add(new THREE.Mesh(eyes, eyeMat));
  const lids = new Shapes(); for (const z of [-1, 1]) lids.add(new THREE.TorusGeometry(0.042, 0.014, 6, 18), 0.36, 0.105, z * 0.152).add(new THREE.SphereGeometry(0.013, 8, 6), 0.366, 0.105, z * 0.174); part(lids.build(), new THREE.MeshStandardMaterial({ color: '#0d1413', roughness: 0.4 }));
  // Two fins behind the gills that paddle as it turns
  const paddles = [-1, 1].map(z => { const g = new THREE.CircleGeometry(0.3, 14, 0.9, 1.5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(Math.atan2(p.getY(i), p.getX(i)) * 14) * 0.012); g.computeVertexNormals(); const o = part(g, new THREE.MeshStandardMaterial({ color: '#33504a', roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); o.position.set(-0.24, -0.05, z * 0.2); return o; });
  const curve = new THREE.CatmullRomCurve3([[0.2, 0.18, 0], [0.32, 0.5, 0], [0.62, 0.68, 0], [0.92, 0.5, 0]].map(p => new THREE.Vector3(...p))); const stalk = new THREE.TubeGeometry(curve, 16, 0.018, 6); stalk.setAttribute('color', new THREE.BufferAttribute(new Float32Array(stalk.attributes.position.count * 3).fill(0.9), 3)); head.add(new THREE.Mesh(stalk, skin));
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff' }), bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), bulbMat); bulb.position.set(0.94, 0.44, 0); head.add(bulb);
  const flare = halo.clone(); flare.material = halo.material.clone(); flare.scale.setScalar(2.6); bulb.add(flare);
  const light = new THREE.PointLight('#fff', 20, 11, 1.7); bulb.add(light);
  root.add(body, fin, head, spots);

  const spine = []; let anger = 0, open = 0, wave = 0, facing = 1; const m = new THREE.Matrix4(), color = new THREE.Color();
  return {
    root,
    pose(eel, dt, t) {
      const head2 = { x: eel.x, y: eel.y };
      if (!spine.length || Math.hypot(spine[0].x - eel.x, spine[0].y - eel.y) > 6) { spine.length = 0; for (let i = 0; i <= RINGS; i++) spine.push({ x: eel.x - i * LENGTH / RINGS, y: eel.y }); }
      spine[0] = head2; const gap = LENGTH / RINGS;
      for (let i = 1; i <= RINGS; i++) { const a = spine[i - 1], b = spine[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; b.x = a.x + (b.x - a.x) / d * gap; b.y = a.y + (b.y - a.y) / d * gap; }
      const hot = eel.mode !== 'patrol' && eel.mode !== 'retreat', speed = Math.hypot(eel.vx, eel.vy);
      anger += ((hot ? 1 : 0) - anger) * (1 - Math.exp(-7 * dt)); open += ((eel.mode === 'windup' ? 0.75 : eel.mode === 'lunge' ? 1 : 0.12 + Math.sin(t * 1.7) * 0.05) - open) * (1 - Math.exp(-14 * dt));
      wave += dt * (3 + speed * 1.1);
      const coil = eel.mode === 'windup' ? 0.34 : 0.2;
      const at = i => { const a = spine[Math.max(0, i - 1)], b = spine[Math.min(RINGS, i + 1)], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, tx = (a.x - b.x) / d, ty = (a.y - b.y) / d, k = i / RINGS, s = Math.sin(wave - k * 9) * coil * Math.min(1, k * 2.2), z = Math.cos(wave * 0.7 - k * 7) * 0.35 * k - k * 0.7; return [spine[i].x - ty * s, spine[i].y + tx * s, z, tx, ty]; };
      for (let i = 0; i <= RINGS; i++) {
        const [x, y, z, tx, ty] = at(i), k = i / RINGS, r = 0.235 * (k < 0.12 ? lerp(0.82, 1, k / 0.12) : (1 - ((k - 0.12) / 0.88) ** 1.7 * 0.94)), up = tx >= 0 ? 1 : -1;
        for (let j = 0; j <= SIDES; j++) { const a = j / SIDES * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = (i * (SIDES + 1) + j) * 3; pos[o] = x - ty * c * r * 1.2; pos[o + 1] = y + tx * c * r * 1.2; pos[o + 2] = z + s * r * 0.8; nor[o] = -ty * c; nor[o + 1] = tx * c; nor[o + 2] = s; }
        const f = r * 1.1 + 0.26 * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * (0.7 + 0.3 * Math.sin(wave * 2 - i * 0.8)), o = i * 6; finPos.set([x - ty * r * up, y + tx * r * up, z, x - ty * f * up - tx * 0.12, y + tx * f * up - ty * 0.12, z + Math.sin(wave * 1.6 - i * 0.6) * 0.07], o);
        if (i > 3 && i < 30) { const q = i - 4, s = 0.6 + 0.5 * Math.sin(t * 5 - i * 0.5); m.makeScale(s, s, s).setPosition(x + ty * r * 0.25 * up, y - tx * r * 0.25 * up, z + r * 0.78); spots.setMatrixAt(q, m); }
      }
      geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = finGeo.attributes.position.needsUpdate = spots.instanceMatrix.needsUpdate = true;
      const a = spine[0], b = spine[3], angle = Math.atan2(a.y - b.y, a.x - b.x); facing = Math.cos(angle) >= -0.1 * facing ? 1 : -1;
      head.position.set(a.x, a.y, 0); head.rotation.set(0, 0, angle); head.scale.set(1.15, 1.15 * facing, 1.15);
      jaw.rotation.z = -open * 0.75; paddles.forEach((o, i) => { o.rotation.set((i ? 1 : -1) * (1.25 + Math.sin(wave * 1.3 + i) * 0.35), 0, 1.9); });
      const pulse = eel.mode === 'windup' ? 1.6 + Math.sin(t * 40) * 0.6 : 0.85 + 0.15 * Math.sin(t * 2.3);
      color.copy(calm).lerp(hunt, anger); light.color.copy(color); light.intensity = 24 * pulse * (1 + anger); bulbMat.color.copy(color).multiplyScalar(5 * pulse); eyeMat.color.copy(color).multiplyScalar(0.6 + anger * 4); spots.material.color.copy(color).multiplyScalar(0.5 + anger * 1.8);
      flare.material.color.copy(color); flare.material.opacity = clamp(0.5 * pulse); finMat.color.set('#3a5a55').lerp(hunt, anger * 0.35);
    },
  };
}
