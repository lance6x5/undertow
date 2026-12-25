import * as THREE from 'three';
import { createFinish } from './finish.js';
import { createSurfaces, noiseTexture, ripple, clamp, lerp } from './surfaces.js';
import { createDiver } from './diver.js';
import { createEelBody } from './eel.js';
import { sway } from './world.js';
import { createBell, createHoseLine, createRelic, haloSprite } from './props.js';
import { chunk } from './shapes.js';
import { createCoins, createParticles, createShafts, createShoals, createSnow } from './life.js';
import { installMurk, WATER } from './murk.js';
import { loadScans } from './scans.js';
import { buildHarbor } from './harbor.js';
import { buildWreck } from './wreck.js';
import { buildTown } from './town.js';
import { buildEngine } from './engine.js';
import { buildMarket } from './market.js';
import { buildSeawall } from './seawall.js';
import { buildChurch } from './church.js';

const BUILD = { wood: buildHarbor, steel: buildWreck, brick: buildTown, engine: buildEngine, market: buildMarket, seawall: buildSeawall, church: buildChurch };

/** Light and color by depth: [at depth, fog, water above, water below, daylight, ripple]. */
const DEPTHS = [[20, '#0d5563', '#3aa59d', '#083640', 3.0, 1.0], [46, '#083a44', '#17686c', '#04222b', 1.0, 0.55], [68, '#052530', '#0b4550', '#02141c', 0.55, 0.25], [92, '#042734', '#0a4049', '#02121a', 0.52, 0.2]];

/** Reads the state and draws it. Never changes it. `onStep` hears how much has loaded, from 0 to 1. */
export async function createView(canvas, settings, onStep) {
  installMurk();
  const low = matchMedia('(pointer: coarse)').matches || innerWidth < 700, renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  const M = createSurfaces(low ? 256 : 512), scans = await loadScans(onStep), noise = noiseTexture(), finish = createFinish(renderer, noise), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(44, 1, 0.1, 220), halo = haloSprite();
  // Scans stand in for the generated cloth and metal
  Object.assign(M, { canvas: scans.surface('hessian_230', { color: '#c9a874', side: THREE.DoubleSide, normalScale: new THREE.Vector2(1.4, 1.4) }, 0.12), rust: scans.surface('rusty_metal_02', { color: '#8f7a68' }, 0.4), lead: scans.surface('green_metal_rust', { color: '#8d9490' }, 0.3), rubber: scans.surface('worn_mossy_plasterwall', { color: '#4a3524', roughness: 0.75 }, 0) });
  scene.fog = new THREE.FogExp2('#0c444c', 0.028);

  // Something for brass and copper to reflect
  { const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), ball = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; void main(){ vec3 c = mix(vec3(.01, .05, .06), vec3(.05, .2, .22), smoothstep(-1., .2, p.y)); c = mix(c, vec3(.45, 1.1, 1.), smoothstep(.3, 1., p.y)); c += vec3(2.4, 1.5, .7) * smoothstep(.9, .99, dot(p, normalize(vec3(.4, .1, 1.)))); gl_FragColor = vec4(c, 1.); }' })); s.add(ball); scene.environment = pm.fromScene(s, 0.02).texture; scene.environmentIntensity = 0.85; ball.geometry.dispose(); ball.material.dispose(); pm.dispose(); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 260), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { base: { value: scene.fog.color }, t: { value: 0 }, N: { value: noise } }, vertexShader: 'varying vec3 v; varying vec2 w; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); v = p.xyz; w = position.xy; gl_Position = projectionMatrix * p; }', fragmentShader: `varying vec3 v; varying vec2 w; uniform vec3 base; uniform float t; uniform sampler2D N; ${WATER} void main(){ float n = texture2D(N, w * .005 + t * .002).r * .6 + texture2D(N, w * .017 - t * .003).g * .4; gl_FragColor = vec4(openWater(base, v) * (.72 + n * .56), 1.); }` })); water.renderOrder = -10; water.frustumCulled = false; scene.add(water);

  const sky = new THREE.HemisphereLight('#7fd8cc', '#0a2a2c', 1), sun = new THREE.DirectionalLight('#b9f5e6', 2); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  const torch = new THREE.SpotLight('#ffedc4', 62, 26, 0.5, 0.65, 1), fill = new THREE.PointLight('#ffe2b0', 7, 7, 1.6); torch.castShadow = !low; torch.shadow.mapSize.setScalar(1024); torch.shadow.bias = -0.002; torch.shadow.normalBias = 0.04;
  const front = new THREE.DirectionalLight('#a8d4cc', 0.5); scene.add(front, front.target);
  scene.add(sky, sun, sun.target, torch, torch.target, fill);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 3.4, 10, 72, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying float d; varying vec3 n, e; void main(){ d = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float d; varying vec3 n, e; uniform float k; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 2.2); gl_FragColor = vec4(vec3(1., .86, .58) * f * pow(max(0., d), 2.6) * .15 * k, 1.); }' })); cone.geometry.translate(0, -5, 0); cone.renderOrder = 3; scene.add(cone);

  const diver = createDiver(M, low), bell = createBell(M, halo), hose = createHoseLine(M), bits = createParticles(), coins = createCoins(M, low), shoals = createShoals(low), snow = createSnow(low), shafts = createShafts(low);
  M.copper.side = THREE.DoubleSide; 
  // Phones draw shadows only for the big shapes
  const light = o => { if (o.material !== M.canvas && o.material !== M.copper) o.castShadow = false; }; if (low) { bell.group.traverse(o => { o.castShadow = false; }); diver.root.traverse(light); }
  scene.add(diver.root, bell.group, hose.mesh, bits.mesh, coins.mesh, shoals.group, shafts.mesh, snow.mesh);
  const eels = [createEelBody(M, halo, low), createEelBody(M, halo, low)]; scene.add(...eels.map(e => e.root));
  const clampGeo = new THREE.TorusGeometry(0.2, 0.045, 8, 22), clampMat = new THREE.MeshBasicMaterial({ color: '#fff' }), clamps = Array.from({ length: 8 }, () => { const g = new THREE.Group(), h = halo.clone(); h.material = halo.material.clone(); h.scale.setScalar(1.8); g.add(new THREE.Mesh(clampGeo, clampMat), h); g.halo = h; scene.add(g); return g; });
  const rubbleMesh = Array.from({ length: 3 }, () => { const m = new THREE.Group(); for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(chunk(0.35 + (i % 3) * 0.3, 0.25 + (i % 2) * 0.2, 0.5, i), M.rust); b.position.set((i % 3 - 1) * 0.6, (i % 2) * 0.4, (i % 4 - 1.5) * 0.7); b.rotation.set(i, i * 2, i * 3); b.castShadow = true; m.add(b); } scene.add(m); return m; });

  let state0 = null, world = null, relics = new Map(), look = new THREE.Vector3(), kick = 0, time = 0, hurt = 0, stop = 0, leak = 0, puff = 0, aim = new THREE.Vector3(1, -0.35, 0), push = 0, zoom = 1, ratio = 1, slow = 0, wide = 1, fresh = false, lift = 0, rise = 0, lamp = 46;
  const v = new THREE.Vector3(), q = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), red = new THREE.Color('#ff5a40'), amber = new THREE.Color('#f0c46a'), A = new THREE.Color(), B = new THREE.Color();

  function relic(r) { let o = relics.get(r.id); if (!o) { o = createRelic(r, M, halo, scans); relics.set(r.id, o); scene.add(o.group); if (low) o.group.traverse(light); } return o; }
  function enter(state) {
    const same = state0?.level === state.level; state0 = state; lift = rise = 0;
    // Diving again keeps the place and its relics, so a retry is instant.
    if (same) return;
    for (const r of relics.values()) { scene.remove(r.group); r.dispose(); } relics.clear();
    if (world) { scene.remove(world.group); world.dispose(); }
    world = BUILD[state.level.look](state, scans, M, low); scene.add(world.group);
    const depth = -world.ground, i = depth < 46 ? 0 : depth <= 68 ? 1 : 2, dim = 1 - (state.level.dark ?? 0) * 0.75, a = DEPTHS[i], b = DEPTHS[i + 1], k = clamp((depth - a[0]) / (b[0] - a[0])), mix = n => A.set(a[n]).lerp(B.set(b[n]), k);
    scene.fog.color.copy(mix(1)).multiplyScalar(dim);
    const day = lerp(a[4], b[4], k) * dim; lamp = 46 + (1 - dim) * 60; sun.intensity = day; sky.intensity = 0.3 * dim + day * 0.2; front.intensity = 0.15 * dim + day * 0.24; snow.u.tone.value.copy(mix(2)); ripple.glow.value = lerp(a[5], b[5], k) * dim; scene.environmentIntensity = 0.4 + day * 0.2; shafts.material.uniforms.k.value = 0.35 + day * 0.35; shafts.place(state.bell.x, state.bell.y + 8, world.ground);
    bell.group.position.set(state.bell.x, state.bell.y, -0.9);
    eels.forEach((e, n) => { e.root.visible = !!state.eels[n]; });
    rubbleMesh.forEach(m => m.children.forEach(b => { b.material = world.stuff; }));
    state.relics.forEach(relic); fresh = true;
  }

  function resize() {
    const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, low ? 1.25 : 1.5) * ratio;
    renderer.setPixelRatio(r); renderer.setSize(w, h, false); finish.resize(Math.round(w * r), Math.round(h * r), low ? 2 : 4);
    camera.aspect = w / h; camera.updateProjectionMatrix(); wide = Math.max(1, 0.86 / camera.aspect); scene.fog.density = 0.028 / wide;
  }
  /** Draws everything once, hidden things too, so nothing is prepared for the first time in the middle of a dive. */
  function warm() { const restore = unhide(); finish.render(scene, camera); restore(); fresh = false; }
  /** Shows everything for a moment. Eels stay hidden: each carries a light, and one light more means other shaders. */
  function unhide() { const hidden = []; scene.traverse(o => { if (!o.visible && !eels.some(e => e.root === o)) { hidden.push(o); o.visible = true; } }); return () => hidden.forEach(o => { o.visible = false; }); }
  /** Lowers the cost when frames are slow for two seconds: resolution first, then shadows. */
  function pace(dt) { slow = dt > 0.021 ? slow + dt : Math.max(0, slow - dt * 2); if (slow < 2) return; slow = 0; if (ratio > 0.65) { ratio *= 0.8; resize(); } else if (sun.castShadow) { sun.castShadow = torch.castShadow = false; } }

  return {
    resize,
    /** Builds the place this dive starts in. Wait for it before the first `draw`, or that frame has to do all the work. */
    async prepare(state) { enter(state); const restore = unhide(), done = finish.compile(scene, camera); restore(); await done; },
    /** Direction from the diver to a screen point, full strength beyond 1.5 m. */
    toward(point, state) {
      v.set(point.x / innerWidth * 2 - 1, 1 - point.y / innerHeight * 2, 0.5).unproject(camera).sub(camera.position);
      const k = -camera.position.z / v.z, dx = camera.position.x + v.x * k - state.p.x, dy = camera.position.y + v.y * k - state.p.y, d = Math.max(1.5, Math.hypot(dx, dy));
      return { x: dx / d, y: dy / d };
    },
    /** Where a point of the world is on the screen, in CSS pixels. */
    project(x, y) { v.set(x, y, 0).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; },
    /** Answers one event of the rules with light, particles and shake. */
    event(e, state) {
      const { p } = state, shake = n => { if (!settings.calm) kick = Math.max(kick, n); };
      if (e.type === 'push') { bits.silt(p.x, p.y - 0.6, 20, 2.4, 0.6); bits.bubbles(p.x - p.vx * 0.05, p.y - p.vy * 0.05, 10, 0.5); }
      else if (e.type === 'coin') bits.sparks(p.x, p.y + 0.2, 5, 'gold', 2.4);
      else if (e.type === 'take') { bits.sparks(e.relic.x, e.relic.y, 22, 'gold', 4.5); bits.silt(e.relic.x, e.relic.y - 0.3, 14, 2); stop = 0.04; }
      else if (e.type === 'corner') { shake(0.07); bits.sparks(state.bends.at(-1)?.x ?? p.x, state.bends.at(-1)?.y ?? p.y, 8, 'rust', 2); }
      else if (e.type === 'tear') { shake(0.12); bits.bubbles(e.at.x, e.at.y, 16, 0.4, 0.12); }
      else if (e.type === 'winch') { bits.bubbles(p.x, p.y, 14, 0.6); zoom = 1.12; }
      else if (e.type === 'bank') { bits.sparks(state.bell.x, state.bell.y - 0.6, 46, 'gold', 6); shake(0.05); }
      else if (e.type === 'bite') { shake(0.3); stop = 0.09; hurt = 1; bits.silt(p.x, p.y, 16, 4); bits.bubbles(p.x, p.y, 26, 0.8, 0.12); bits.sparks(p.x, p.y, 14, 'red', 5); }
      else if (e.type === 'hurt') { shake(0.24); hurt = 0.8; bits.silt(p.x, p.y, 14, 3); }
      else if (e.type === 'creak') shake(0.06);
      else if (e.type === 'fall') { shake(0.32); for (let k = 0; k < 5; k++) bits.silt(lerp(e.wall.x0, e.wall.x1, k / 4), lerp(e.wall.y0, e.wall.y1, k / 4), 14, 3, 1.6); }
      else if (e.type === 'surge-warn') shake(0.05);
      else if (e.type === 'surge-rush') shake(0.12);
      else if (e.type === 'lost') { bits.bubbles(p.x, p.y + 0.5, 40, 0.5, 0.13); stop = 0.15; }
    },
    /** True while a strong hit holds the picture still for a moment. */
    get held() { return stop > 0; },
    draw(state, before, k, dt, cut, mode) {
      if (state0 !== state) enter(state);
      stop = Math.max(0, stop - dt); pace(dt);
      const { p, surge } = state, sinking = mode === 'ending' && state.status === 'lost' && !settings.calm, still = mode === 'paused' ? dt * 0.15 : sinking ? (stop > 0 ? 0 : dt * 0.35) : dt; time += still;
      const x = lerp(before.x, p.x, k), y = lerp(before.y, p.y, k), t = time;
      ripple.time.value = sway.time.value = shafts.material.uniforms.t.value = water.material.uniforms.t.value = t;
      const blow = surge.phase === 'rush' ? surge.dir * state.level.surge : surge.phase === 'warn' ? -surge.dir * 0.28 : 0; push += (blow - push) * (1 - Math.exp(-3 * still)); sway.push.value = push;

      // Going up: the line snaps straight, everything holds still, then bell and diver rise through a curtain of bubbles.
      if (state.status === 'surfaced' && !settings.calm) {
        const was = lift; lift += dt; const u = Math.max(0, lift - 0.3); rise = Math.min(18, 20 * u * u);
        if (was < 0.3 && lift >= 0.3) kick = Math.max(kick, 0.14);
        if (u > 0 && u < 1) for (let i = 0; i < 4; i++) if (Math.random() < dt * 60) bits.bubbles(state.bell.x + (Math.random() - 0.5) * 3.4, state.bell.y + rise - 1.6, 2, 0.8, 0.15);
      }
      bell.group.position.y = state.bell.y + rise;

      const end = state.hose.nodes.at(-1), hx = end.x - x, hy = end.y - y, hd = Math.hypot(hx, hy) || 1;
      diver.root.position.set(x, y + 0.02 + rise, 0); diver.pose(state, still, t, { x: hx / hd, y: hy / hd }); diver.root.updateMatrixWorld(true);
      const speed = Math.hypot(p.vx, p.vy); q.set(speed > 0.8 ? p.vx / speed : p.face, speed > 0.8 ? p.vy / speed * 0.9 - 0.12 : -0.3, 0.02).normalize(); aim.lerp(q, 1 - Math.exp(-6 * still)).normalize();
      diver.lamp.getWorldPosition(v); torch.position.copy(v).addScaledVector(aim, 0.25); torch.target.position.copy(torch.position).addScaledVector(aim, 5); torch.target.updateMatrixWorld(); fill.position.set(x + p.face * 0.3, y + 0.5 + rise, 1.7);
      const flick = state.air < 6 && state.status === 'diving' ? 0.7 + 0.3 * Math.sin(t * 31) * Math.sin(t * 13) : 1; torch.intensity = lamp * flick; cone.position.copy(torch.position); cone.quaternion.setFromUnitVectors(down, aim); cone.material.uniforms.k.value = flick * 0.8;

      const valve = diver.valve(); hose.mesh.position.y = rise; hose.draw(state, { x: valve.x, y: valve.y - rise }, t, still);
      const cuts = state.bends.filter(b => b.degrees >= state.T.cornerDegrees); clampMat.color.copy(cuts.length > 1 ? red : amber).multiplyScalar(2.4 + Math.sin(t * 8));
      clamps.forEach((c, i) => { const b = cuts[i]; if (!(c.visible = !!b)) return; c.position.set(b.x, b.y, 0.35); c.rotation.z = t; c.scale.setScalar(1 + 0.16 * Math.sin(t * 8 + i)); c.halo.material.color.copy(cuts.length > 1 ? red : amber); c.halo.material.opacity = 0.6; });
      leak += still * cuts.length * 9; while (leak > 1) { leak--; const b = cuts[Math.floor(Math.random() * cuts.length)]; if (b) bits.bubbles(b.x, b.y, 1, 0.15, 0.06); }
      puff -= still * (state.riding ? 8 : 1); if (puff < 0 && state.status === 'diving') { puff = 1.5 - Math.min(0.9, speed * 0.12); bits.bubbles(valve.x, valve.y, state.riding ? 3 : 7, 0.16, 0.075); }
      if (Math.abs(push) > 0.3) for (let i = 0; i < 3; i++) if (Math.random() < still * 70) bits.streak(x - Math.sign(push) * (6 + Math.random() * 12) + Math.random() * 10, y + (Math.random() - 0.5) * 16, push * 17);
      // Currents never stop: silt and bubbles run through each one, so you can read a doorway before you enter it.
      for (const c of state.currents) if (Math.hypot((c.x0 + c.x1) / 2 - look.x, (c.y0 + c.y1) / 2 - look.y) < 20) for (let i = 0; i < 2; i++) if (Math.random() < still * 22) { const cx = lerp(c.x0, c.x1, c.x ? (Math.random() + (c.x < 0 ? 0.35 : -0.35)) : Math.random()), cy = lerp(c.y0, c.y1, c.y ? Math.random() * 0.7 : Math.random()); bits.drift(cx, cy, c.x * 1.5, c.y * 1.5); }
      if (Math.random() < still * 7) bits.silt(x + (Math.random() - 0.5) * 22, y + (Math.random() - 0.3) * 12, 1, 0.2, 0.16);
      if (!state.home && speed > 2 && y - world.ground < 1.6 && Math.random() < still * 22) bits.silt(x - p.vx * 0.08, world.ground + 0.1, 1, 1, 1.1);

      const seen = new Set();
      for (const r of state.relics) { seen.add(r.id); const o = relic(r); o.group.position.set(r.x, r.y + Math.sin(t * 1.3 + r.id) * 0.05, 0); o.model.rotation.y = Math.sin(t * 0.5 + r.id * 2) * 0.7; o.light.material.opacity = 0.34 + 0.12 * Math.sin(t * 2.4 + r.id); }
      for (const [id, o] of relics) o.group.visible = seen.has(id);
      coins.draw(state.coins, t);
      for (const [by, g] of world.walls) { const f = state.falling.find(f => f.wall.by === by), up = state.solids.some(b => b.by === by); g.visible = up; g.position.x = f && !settings.calm ? Math.sin(t * 70) * 0.04 : 0; if (f && Math.random() < still * 40) bits.silt(lerp(f.wall.x0, f.wall.x1, Math.random()), f.wall.y0, 1, 0.8, 0.6); }
      rubbleMesh.forEach((m, i) => { const r = state.rubble[i]; if (!(m.visible = !!r)) return; m.position.set(r.x, Math.max(world.ground + 0.2, r.y), 0); m.rotation.z = r.done ? m.rotation.z : r.y * 0.4; });
      state.eels.forEach((e, i) => eels[i].pose(e, still, t));
      bell.pose(t, state.status === 'diving' && (state.air < 8 || state.t > state.T.day - state.T.dayWarn) ? 1 : 0); shoals.draw(state, t, still); bits.update(still, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)));

      zoom += ((state.riding ? 1.12 : mode === 'title' ? 0.74 : 1) - zoom) * (cut ? 1 : 1 - Math.exp(-2.5 * dt)); kick *= Math.exp(-9 * dt);
      const threat = state.eels.find(e => e.mode !== 'patrol' && e.mode !== 'retreat' && Math.hypot(e.x - x, e.y - y) < 13), lead = settings.calm ? 0.25 : 0.42;
      v.set(x + p.vx * lead, y + p.vy * lead * 0.7 + (wide > 1 ? 2.2 : 0.3) + rise * 0.4, 0); if (threat) v.lerp(q.set((x + threat.x) / 2, (y + threat.y) / 2, 0), 0.4); if (mode === 'title') v.set(state.bell.x + (camera.aspect > 1 ? -2.6 : 0), state.bell.y + (camera.aspect > 1 ? 0.2 : -4.6), 0);
      if (mode !== 'title') v.y = Math.max(v.y, world.ground + (wide > 1 ? 4.6 : 3.3));
      look.lerp(v, cut ? 1 : 1 - Math.exp(-(state.riding ? 7 : 4.2) * dt));
      const D = 13 * zoom * wide, s = settings.calm ? 0 : 1; camera.position.set(look.x + Math.sin(t * 97) * kick + Math.sin(t * 0.3) * 0.25 * s, Math.max(world.ground + 1.1, look.y + D * 0.035) + Math.cos(t * 83) * kick, D); camera.lookAt(look.x + Math.sin(t * 0.3) * 0.1 * s, look.y, 0); camera.rotateZ(push * 0.012 * s);
      water.position.set(look.x, look.y, -75); sun.position.set(look.x + 8, look.y + 26, -7); sun.target.position.set(look.x, look.y, -1); sun.target.updateMatrixWorld(); front.position.set(look.x - 6, look.y + 7, 14); front.target.position.set(look.x, look.y, 0); front.target.updateMatrixWorld();
      hurt = Math.max(0, hurt - dt * 1.4); const U = finish.look; U.t.value = t % 60; U.sway.value = s * (1 + Math.abs(push) * 1.6); U.choke.value = state.status === 'surfaced' ? 0 : clamp(1 - state.air / 12); U.danger.value = Math.max(settings.calm ? hurt * 0.4 : hurt, threat ? 0.3 : 0);
      snow.u.t.value = t; snow.u.push.value += push * still * 5; snow.u.eye.value.copy(camera.position); snow.u.lamp.value.copy(torch.position); snow.u.aim.value.copy(aim); snow.u.uH.value = renderer.domElement.height;
      if (fresh) warm();
      renderer.info.reset(); finish.render(scene, camera);
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, ratio }),
  };
}
