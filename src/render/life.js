import * as THREE from 'three';
import { Shapes } from './shapes.js';
import { drown, rnd, clamp, lerp } from './surfaces.js';

const MAX = 900;
/** Bubbles, silt and sparks in one draw call. Kinds: 0 silt, 1 bubble, 2 spark, 3 streak, 4 upright streak. */
export function createParticles() {
  const list = Array.from({ length: MAX }, () => ({ life: 0 })), pos = new Float32Array(MAX * 3), data = new Float32Array(MAX * 3), color = new Float32Array(MAX * 3), g = new THREE.BufferGeometry(); let next = 0;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('data', new THREE.BufferAttribute(data, 3)); g.setAttribute('tone', new THREE.BufferAttribute(color, 3));
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 800 } },
    vertexShader: 'attribute vec3 data, tone; uniform float uH; varying vec3 vD, vT; void main(){ vD = data; vT = tone; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = data.x * uH / -p.z; }',
    fragmentShader: `varying vec3 vD, vT; void main(){ vec2 q = gl_PointCoord * 2. - 1.; if (vD.z > 3.5) q.x *= 26.; else if (vD.z > 2.5) q.y *= 26.; float r = length(q); if (r > 1.) discard;
      if (vD.z < .5) { float a = pow(1. - r, 1.6) * vD.y; gl_FragColor = vec4(vT * a, a); }
      else if (vD.z < 1.5) { float rim = smoothstep(.55, .93, r) * (1. - smoothstep(.93, 1., r)), hi = smoothstep(.34, 0., length(q - vec2(-.35, -.4))); gl_FragColor = vec4(vT * (rim * .8 + hi * 1.6 + .06) * vD.y, (rim * .5 + .05) * vD.y); }
      else if (vD.z < 2.5) { float a = pow(1. - r, 3.) * vD.y; gl_FragColor = vec4(vT * a * 1.7, 0.); } else { float a = (1. - r) * vD.y; gl_FragColor = vec4(vec3(.6, .85, .8) * a, a * .5); } }` });
  const mesh = new THREE.Points(g, material); mesh.frustumCulled = false; mesh.renderOrder = 5;
  const tones = { silt: [0.42, 0.46, 0.36], bubble: [0.8, 1, 0.95], gold: [1, 0.75, 0.32], red: [1, 0.3, 0.18], rust: [0.7, 0.34, 0.16] };
  const add = (kind, x, y, z, vx, vy, size, life, tone, alpha = 1) => { const p = list[next = (next + 1) % MAX]; Object.assign(p, { kind, x, y, z, vx, vy, vz: (Math.random() - 0.5) * 0.6, size, life, full: life, alpha, tone, seed: Math.random() * 9 }); };
  const R = () => Math.random() - 0.5;
  return {
    mesh, material,
    bubbles(x, y, n = 1, spread = 0.2, size = 0.09) { for (let i = 0; i < n; i++) add(1, x + R() * spread, y + R() * spread, 0.3 + R() * 0.8, R() * 0.7, 0.8 + Math.random() * 1.3, size * (0.35 + Math.random() ** 2 * 1.6), 1.6 + Math.random() * 1.6, tones.bubble); },
    silt(x, y, n = 10, speed = 1.5, size = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = Math.random() * speed; add(0, x + R() * 0.6, y + R() * 0.3, R() * 1.8, Math.cos(a) * v, Math.abs(Math.sin(a)) * v * 0.7, size * (0.5 + Math.random()), 1.2 + Math.random() * 1.4, tones.silt, 0.3); } },
    sparks(x, y, n = 14, tone = 'gold', speed = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = speed * (0.3 + Math.random()); add(2, x, y, 0.6, Math.cos(a) * v, Math.sin(a) * v, 0.1 + Math.random() * 0.16, 0.4 + Math.random() * 0.5, tones[tone]); } },
    /** Silt carried by a steady current, for as long as it takes to cross a doorway. */
    drift(x, y, vx, vy) { const k = 0.7 + Math.random() * 0.6; add(vy ? 4 : 3, x, y, R() * 3.4 - 0.6, vx * k, vy * k + R() * 0.2, 1 + Math.random() * 0.8, 0.8, tones.silt, 0.17); },
    streak(x, y, vx) { add(3, x, y, R() * 5 - 0.5, vx * (0.7 + Math.random() * 0.6), R() * 0.4, 1.4 + Math.random() * 2.6, 1.1, tones.silt, 0.26); },
    update(dt, height) {
      material.uniforms.uH.value = height;
      for (let i = 0; i < MAX; i++) {
        const p = list[i], o = i * 3; if (p.life <= 0) { data[o] = 0; continue; }
        p.life -= dt; const k = clamp(p.life / p.full), slow = Math.exp(-(p.kind === 2 ? 4 : p.kind === 0 ? 1.6 : 0.6) * dt);
        p.vx *= slow; p.vy = p.kind === 1 ? p.vy + (1.9 - p.vy) * dt * 1.5 : p.vy * slow; p.vz *= slow;
        p.x += (p.vx + (p.kind === 1 ? Math.sin(p.life * 7 + p.seed) * 0.35 : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        pos[o] = p.x; pos[o + 1] = p.y; pos[o + 2] = p.z; data[o] = p.size * (p.kind > 2 ? 1 : p.kind === 0 ? 1.6 - k * 0.8 : p.kind === 1 ? 1.15 - k * 0.3 : k); data[o + 1] = p.alpha * Math.min(1, k * 3); data[o + 2] = p.kind; color[o] = p.tone[0]; color[o + 1] = p.tone[1]; color[o + 2] = p.tone[2];
      }
      for (const k of ['position', 'data', 'tone']) g.attributes[k].needsUpdate = true;
    },
  };
}

/** Fine drifting specks all through the water. They wrap around the camera, so they never run out. */
export function createSnow(low) {
  const n = low ? 700 : 2200, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), k = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = rnd(i) * 40; p[i * 3 + 1] = rnd(i + 0.3) * 26; p[i * 3 + 2] = rnd(i + 0.7) * 26; k[i] = rnd(i + 0.5); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, lamp: { value: new THREE.Vector3() }, aim: { value: new THREE.Vector3(1, 0, 0) }, tone: { value: new THREE.Color() }, uH: { value: 800 }, push: { value: 0 } },
    vertexShader: `attribute float k; uniform float t, uH, push; uniform vec3 eye, lamp, aim; varying float a, w; void main(){ vec3 box = vec3(40., 26., 26.), q = position + vec3(push + sin(t * .3 + k * 40.) * .5, -t * (.08 + k * .16), cos(t * .23 + k * 60.) * .4); q = mod(q - eye + box * vec3(.5, .5, .9), box) + eye - box * vec3(.5, .5, .9);
      vec4 v = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp((.012 + k * k * .035) * uH / -v.z, 1., 9.); vec3 l = q - lamp; float d = length(l); w = smoothstep(.86, .97, dot(l / max(d, .01), aim)) * exp(-d * .22) * 5.; a = (.12 + k * .25) * smoothstep(1., 4., -v.z) * smoothstep(26., 12., -v.z); }`,
    fragmentShader: 'uniform vec3 tone; varying float a, w; void main(){ float r = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4((tone + vec3(1., .85, .6) * w) * a * smoothstep(1., .2, r), 1.); }' });
  const mesh = new THREE.Points(g, material); mesh.frustumCulled = false; mesh.renderOrder = 5; return { mesh, u: material.uniforms };
}

/** Coins that spin and wait. One draw call. */
export function createCoins(M, low) {
  const s = new Shapes().add(new THREE.CylinderGeometry(0.15, 0.15, 0.035, low ? 14 : 24), 0, 0, 0, [Math.PI / 2, 0, 0]).add(new THREE.TorusGeometry(0.148, 0.02, low ? 4 : 6, low ? 14 : 26)).build();
  const mesh = new THREE.InstancedMesh(s, new THREE.MeshStandardMaterial({ color: '#f0b84a', metalness: 0.7, roughness: 0.28, emissive: '#b06a14', emissiveIntensity: 0.38 }), 80), o = new THREE.Object3D(); mesh.frustumCulled = false;
  return { mesh, draw(coins, t) { mesh.count = Math.min(80, coins.length); for (let i = 0; i < mesh.count; i++) { const c = coins[i]; o.position.set(c.x, c.y + Math.sin(t * 1.8 + c.x) * 0.06, 0); o.rotation.y = t * 2.4 + c.x * 0.5; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); } mesh.instanceMatrix.needsUpdate = true; } };
}

/** Two shoals that part around the diver and scatter from the eel, and jellies that pulse up through the dark. */
export function createShoals(low) {
  // A herring: tapered body, forked tail, fins, dark back and pale belly.
  const n = low ? 80 : 200, g = new Shapes(), body = new THREE.SphereGeometry(1, 10, 8), bp = body.attributes.position;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), k = (x + 1) / 2, r = 0.052 * Math.sin(Math.PI * k ** 0.72) ** 0.8 + 0.006, l = Math.hypot(bp.getY(i), bp.getZ(i)) || 1; bp.setXYZ(i, x * 0.2, bp.getY(i) / l * r * (bp.getY(i) < 0 ? 1.15 : 0.95), bp.getZ(i) / l * r * 0.5); } body.computeVertexNormals(); g.add(body);
  const fin = pts => { const f = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))); g.add(f); }; fin([[-0.18, 0], [-0.29, 0.075], [-0.255, 0], [-0.29, -0.075]]); fin([[0.03, 0.04], [-0.02, 0.085], [-0.06, 0.036]]); fin([[-0.05, -0.045], [-0.09, -0.075], [-0.11, -0.03]]); fin([[0.09, -0.03], [0.03, -0.07], [0.05, -0.028]]);
  const fishG = g.build(), tone = new Float32Array(fishG.attributes.position.count * 3); for (let i = 0; i < tone.length / 3; i++) { const y = fishG.attributes.position.getY(i), k = clamp((y + 0.012) / 0.03); tone.set([lerp(0.75, 0.07, k), lerp(0.82, 0.13, k), lerp(0.8, 0.15, k)], i * 3); } fishG.setAttribute('color', new THREE.BufferAttribute(tone, 3));
  const mesh = new THREE.InstancedMesh(fishG, drown(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.32, side: THREE.DoubleSide })), n), o = new THREE.Object3D(); mesh.frustumCulled = false;
  const fish = Array.from({ length: n }, (_, i) => ({ shoal: i % 2, a: rnd(i) * 6.3, r: 0.8 + rnd(i + 5) * 3.4, z: -1.2 - rnd(i + 9) * 5, x: 0, y: 0, vx: 1, vy: 0, dx: 0, dy: 0, set: false }));
  const bellG = new THREE.SphereGeometry(0.42, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), jm = new THREE.MeshStandardMaterial({ color: '#cfe9ee', transparent: true, opacity: 0.5, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false }); jm.onBeforeCompile = c => { c.fragmentShader = c.fragmentShader.replace('#include <opaque_fragment>', 'float edge = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.4); diffuseColor.a = .05 + edge * .5; outgoingLight += vec3(.2, .38, .42) * edge;\n#include <opaque_fragment>'); };
  const jellies = new THREE.InstancedMesh(bellG, jm, 5); jellies.frustumCulled = false;
  const legs = new THREE.InstancedMesh(new Shapes().add(new THREE.PlaneGeometry(0.05, 1.3), -0.15, -0.6, 0).add(new THREE.PlaneGeometry(0.05, 1.5), 0.05, -0.7, 0.1).add(new THREE.PlaneGeometry(0.05, 1.2), 0.2, -0.55, -0.1).build(), jm, 5); legs.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh, jellies, legs);
  return { group, draw(state, t, dt) {
    const { bell, p } = state;
    fish.forEach((f, i) => {
      const cx = bell.x + (f.shoal ? 17 : -7) + Math.sin(t * 0.16 + f.shoal * 3) * 11, cy = bell.y - 2 + f.shoal * 1.5 + Math.sin(t * 0.23 + f.shoal) * 2.4, a = f.a + t * (0.5 + f.shoal * 0.1), x = cx + Math.cos(a) * f.r * 1.7, y = cy + Math.sin(a * 1.3) * f.r * 0.55;
      let fx = 0, fy = 0; for (const s of [p, ...state.eels]) { const dx = x + f.dx - s.x, dy = y + f.dy - s.y, d = Math.hypot(dx, dy) || 1; if (d < 3.4) { fx += dx / d * (3.4 - d) * 9; fy += dy / d * (3.4 - d) * 9; } }
      f.dx += (fx - f.dx * 1.4) * dt; f.dy += (fy - f.dy * 1.4) * dt;
      const nx = x + f.dx, ny = y + f.dy; if (f.set && dt > 0) { f.vx = lerp(f.vx, (nx - f.x) / dt, 0.15); f.vy = lerp(f.vy, (ny - f.y) / dt, 0.15); } f.x = nx; f.y = ny; f.set = true;
      o.position.set(nx, ny, f.z); o.rotation.set(0, (f.vx > 0 ? 0 : Math.PI) + Math.sin(t * 14 + i) * 0.22, clamp(f.vy * 0.12, -0.6, 0.6)); o.scale.setScalar(0.75 + rnd(i) * 0.5); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    }); mesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 5; i++) { const pulse = Math.sin(t * 2.2 + i * 1.9), x = bell.x - 26 + i * 14 + Math.sin(t * 0.2 + i) * 1.5, y = bell.y + 3 - ((i * 3.7 + 40 - t * 0.35) % 14 + 14) % 14, s = 0.5 + rnd(i) * 0.6; o.position.set(x, y, -4 - rnd(i + 4) * 7); o.rotation.set(0.1, 0, Math.sin(t * 0.5 + i) * 0.2); o.scale.set(s * (1 + pulse * 0.13), s * (1 - pulse * 0.16), s * (1 + pulse * 0.13)); o.updateMatrix(); jellies.setMatrixAt(i, o.matrix); o.scale.set(s, s * (1 + pulse * 0.2), s); o.updateMatrix(); legs.setMatrixAt(i, o.matrix); }
    jellies.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true;
  } };
}

/** Daylight falling through the ripples, as soft slanted sheets. */
export function createShafts(low) {
  const n = low ? 6 : 11, group = new THREE.Group(), material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 } },
    vertexShader: 'varying vec2 u; varying float s; void main(){ u = uv; s = instanceMatrix[3].x; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; varying float s; uniform float t, k; void main(){ float e = pow(max(0., sin(u.x * 3.1416)), 2.2), f = pow(max(0., u.y), 1.5) * smoothstep(1., .9, u.y), w = .55 + .45 * sin(t * .5 + s * 1.7), l = .75 + .25 * sin(u.x * 24. + t * .7 + s); gl_FragColor = vec4(vec3(.42, .95, .85) * e * f * w * l * k * .17, 1.); }' });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, n), o = new THREE.Object3D(); mesh.frustumCulled = false; mesh.renderOrder = 4; group.add(mesh);
  return { mesh: group, material, place(x, top, ground) { for (let i = 0; i < n; i++) { const h = top - ground + 12; o.position.set(x - 34 + i * 74 / n + rnd(i) * 4, ground + h / 2 - 1, -2 - rnd(i + 3) * 13); o.rotation.set(0, 0, 0.24); o.scale.set(3 + rnd(i + 6) * 5, h * 1.1, 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); } mesh.instanceMatrix.needsUpdate = true; } };
}
