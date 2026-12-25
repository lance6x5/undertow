import { TUNING, HOSES } from '../../data/tuning.js';
import { DIVES } from '../../data/dives.js';
import { cornersOf, createHose, moveHose, relay, measure } from './hose.js';
import { createEel, stepEel } from './eel.js';

/** Nothing pressed. `x` is right, `y` is up, each from -1 to 1. */
export const IDLE = Object.freeze({ x: 0, y: 0, push: false, drop: false, winch: false });

const box = ([x0, d0, x1, d1]) => ({ x0, x1, y0: -d1, y1: -d0 });
const inside = (b, p) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1;

/** What a relic pays at the bell. */
export const relicValue = (T, weight, depth) => Math.round(T.valueBase * weight * (1 + depth / T.valueDepth));
/** Change of helmet air per second with this many corners on the hose. */
export const airRate = (T, corners) => T.airRates[Math.min(corners, T.airRates.length - 1)];
/** Swimming speed with this much in the bag. */
export const swimSpeed = (T, weight) => T.speed / (1 + T.weightDrag * weight);
export const bagWeight = state => state.bag.reduce((n, r) => n + r.weight, 0);
export const bagValue = state => state.bag.reduce((n, r) => n + r.value, 0) + state.coinsHeld * state.T.coinValue;
export const atBell = state => Math.hypot(state.p.x - state.bell.x, state.p.y - state.bell.y) < state.T.bellReach;

/** How fast the winch pulls. A huge relic slows it. */
export const winchRate = state => (state.bag.some(r => r.weight > state.T.huge) ? state.T.hugeWinch : state.T.winchSpeed);
/** Whether a relic can go in the bag. A huge one leaves room for almost nothing else. */
export function fits(state, relic) {
  const all = [...state.bag, relic], big = Math.max(...all.map(r => r.weight));
  return big <= state.T.huge || all.reduce((n, r) => n + r.weight, 0) - big <= state.T.hugeSpare;
}

/** Air it takes to ride the winch home from here. */
export function winchNeed(state) {
  const { T, hose, bends, p } = state, pts = [...hose.nodes, p];
  const speed = winchRate(state);
  let need = 0, left = bends.length, live = state.corners;
  for (let i = pts.length - 1; i > 0; i--) {
    need += Math.max(0, -airRate(T, live)) * Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) / speed;
    if (left && bends[left - 1].from === i - 1) { if (bends[left - 1].degrees >= T.cornerDegrees) { need += T.winchCost; live--; } left--; }
  }
  return need;
}

/** A new dive. The same dive, hose and inputs always give the same result. */
export function createDive({ dive = 0, hose = HOSES[0].length, tuning = TUNING, level = DIVES[dive] } = {}) {
  const falls = level.falls.map(([by, r]) => ({ by, ...box(r) }));
  // A wall that will fall is cut out of the one it belongs to, so the rest can stay up.
  const solids = level.solids.map(box).flatMap(b => {
    const f = falls.find(f => f.x0 >= b.x0 - 1e-9 && f.x1 <= b.x1 + 1e-9 && f.y0 >= b.y0 - 1e-9 && f.y1 <= b.y1 + 1e-9);
    if (!f) return [b];
    return [{ ...b, x1: f.x0 }, { ...b, x0: f.x1 }, { x0: f.x0, x1: f.x1, y0: b.y0, y1: f.y0 }, { x0: f.x0, x1: f.x1, y0: f.y1, y1: b.y1 }, f].filter(o => o.x1 - o.x0 > 0.01 && o.y1 - o.y0 > 0.01);
  });
  const bell = { x: level.bell[0], y: -level.bell[1] };
  const state = {
    T: level.keen ? { ...tuning, eel: { ...tuning.eel, ...tuning.keen } } : tuning, level, dive, t: 0, status: 'diving', cause: null, solids, rooms: level.rooms.map(box), currents: (level.currents ?? []).map(([a, b, c, d, x, y]) => ({ ...box([a, b, c, d]), x, y })), flow: { x: 0, y: 0 }, bell, shape: 0,
    points: cornersOf(solids, tuning.hoseRadius), hose: createHose(bell.x, bell.y), max: hose, out: 0, bends: [], corners: 0, taut: false,
    p: { x: bell.x, y: bell.y - 1, vx: 0, vy: 0, face: 1, grounded: false }, air: tuning.airMax, grace: null,
    push: null, cool: 0, buffer: 0, winch: 0, riding: false, home: true, ring: 0, ringReady: false, warned: false, tooMuch: false,
    bag: [], lost: [], brought: [], coinsHeld: 0, banked: 0, streak: 0,
    relics: level.relics.map(([name, x, depth, weight], id) => ({ id, name, x, y: -depth, weight, value: relicValue(tuning, weight, depth), wait: false })),
    coins: level.coins.flatMap(([x0, d0, x1, d1, n]) => Array.from({ length: n }, (_, i) => ({ x: x0 + (x1 - x0) * i / Math.max(1, n - 1), y: -(d0 + (d1 - d0) * i / Math.max(1, n - 1)) }))),
    surge: { phase: 'calm', left: tuning.surgeFirst, dir: 1 }, eels: level.eels.map(createEel), nav: null, falling: [], rubble: [], sheltered: true, deepest: -bell.y, events: [],
  };
  survey(state);
  return state;
}

/** Reads length and corners off the hose. The gauge and the air use the same count. */
function survey(state) {
  const { T } = state, m = measure(state.hose, state.p, T.cornerJoin), before = state.corners;
  state.out = m.length; state.bends = m.bends;
  state.corners = m.bends.filter(b => b.degrees >= T.cornerDegrees).length;
  if (state.corners !== before) state.events.push({ type: state.corners > before ? 'corner' : 'clear' });
}

function end(state, status, cause = null) {
  state.status = status; state.cause = cause;
  if (status === 'lost') { state.lost.push(...state.bag); state.bag = []; state.coinsHeld = 0; }
  state.events.push({ type: status });
}

function breathe(state, by) { state.air = Math.max(0, Math.min(state.T.airMax, state.air + by)); }

const E = 1e-6; // Touching is not overlapping.
const hits = (T, b, x, y) => x + T.halfWidth > b.x0 + E && x - T.halfWidth < b.x1 - E && y + T.halfHeight > b.y0 + E && y - T.halfHeight < b.y1 - E;
const blocked = (state, x, y) => state.solids.some(b => hits(state.T, b, x, y));

/** Moves one axis at a time and stops at solids. A corner clipped by a hand's width slides past instead. */
function slide(state, axis, by) {
  const { T, p } = state, other = axis === 'x' ? 'y' : 'x', from = p[axis];
  p[axis] += by;
  if (!by || !blocked(state, p.x, p.y)) return;
  for (const side of [1, -1]) {
    const x = other === 'x' ? p.x + side * T.slip : p.x, y = other === 'y' ? p.y + side * T.slip : p.y, nudge = side * Math.abs(by) * 0.8;
    if (blocked(state, x, y)) continue;
    const nx = axis === 'x' ? from : p.x + nudge, ny = axis === 'y' ? from : p.y + nudge;
    if (!blocked(state, nx, ny)) { p.x = nx; p.y = ny; return; }
  }
  for (const b of state.solids) {
    if (!hits(T, b, p.x, p.y)) continue;
    if (axis === 'x') { p.x = by > 0 ? b.x0 - T.halfWidth : b.x1 + T.halfWidth; p.vx = 0; }
    else { if (by < 0) p.grounded = true; p.y = by > 0 ? b.y0 - T.halfHeight : b.y1 + T.halfHeight; p.vy = 0; }
  }
}

function swim(state, input, dt) {
  const { T, p, surge } = state, from = { x: p.x, y: p.y }, size = Math.hypot(input.x, input.y), k = size > 1 ? 1 / size : 1, speed = swimSpeed(T, bagWeight(state));
  let x = input.x * k * speed, y = input.y * k * speed;
  if (Math.abs(input.x) > 0.1) p.face = Math.sign(input.x);
  if (input.push) state.buffer = T.buffer;
  if (state.buffer > 0 && state.cool <= 0) {
    state.push = { left: T.pushTime, ...(size > 0.1 ? { x: input.x / size, y: input.y / size } : { x: p.face, y: 0 }) };
    state.cool = T.pushCool; state.buffer = 0;
    breathe(state, -T.pushCost);
    state.events.push({ type: 'push' });
  }
  state.buffer -= dt; state.cool -= dt;
  if (state.push) { x = p.vx = state.push.x * speed * T.pushSpeed; y = p.vy = state.push.y * speed * T.pushSpeed; if ((state.push.left -= dt) <= 0) state.push = null; }
  else if (size < 0.1 && !state.home) y -= T.sink;
  const ease = 1 - Math.exp(-T.grip * dt);
  p.vx += (x - p.vx) * ease; p.vy += (y - p.vy) * ease;
  state.sheltered = state.rooms.some(r => inside(r, p));
  const swept = surge.phase === 'rush' && !state.sheltered ? surge.dir * T.surgeSpeed * state.level.surge : 0;
  // Currents take hold and let go over a hand's width of time, so a doorway pulls instead of jerking.
  const { flow } = state, run = state.currents.filter(c => inside(c, p)), hold = 1 - Math.exp(-T.flowGrip * dt);
  flow.x += (run.reduce((n, c) => n + c.x, 0) - flow.x) * hold; flow.y += (run.reduce((n, c) => n + c.y, 0) - flow.y) * hold;
  p.grounded = false;
  slide(state, 'x', (p.vx + swept + flow.x) * dt); slide(state, 'y', (p.vy + flow.y) * dt);
  if (p.y > -1.2) { p.y = -1.2; p.vy = Math.min(0, p.vy); }
  moveHose(state.hose, state.points, from, p);

  // At full length the diver leans on the hose and slides around it, but goes no further.
  const over = measure(state.hose, p, 0).length - state.max, was = state.taut;
  state.taut = over > -0.05;
  if (over > 0) {
    const n = state.hose.nodes.at(-1), d = Math.hypot(p.x - n.x, p.y - n.y), pull = Math.min(1, over / d), at = { x: p.x, y: p.y };
    slide(state, 'x', (n.x - at.x) * pull); slide(state, 'y', (n.y - at.y) * pull);
    moveHose(state.hose, state.points, at, p);
  }
  if (state.taut && !was) state.events.push({ type: 'taut' });
}

/** One step of the winch: along the hose, around each corner, to the bell. */
function ride(state, dt) {
  const { T, p, hose } = state, start = { x: p.x, y: p.y };
  state.flow.x = state.flow.y = 0;
  if (!state.riding) { state.riding = true; state.push = null; state.events.push({ type: 'winch' }); }
  let go = winchRate(state) * dt;
  while (go > 0) {
    const n = hose.nodes.at(-1), d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d > go) { p.x += (n.x - p.x) / d * go; p.y += (n.y - p.y) / d * go; break; }
    go -= d; p.x = n.x; p.y = n.y;
    if (hose.nodes.length === 1) break;
    hose.nodes.pop();
    const bend = state.bends.at(-1);
    if (bend?.from !== hose.nodes.length) continue;
    state.bends.pop();
    if (bend.degrees >= T.cornerDegrees) { breathe(state, -T.winchCost); state.events.push({ type: 'tear', at: { x: bend.x, y: bend.y } }); }
  }
  p.vx = (p.x - start.x) / dt; p.vy = (p.y - start.y) / dt;
  if (Math.abs(p.vx) > 1) p.face = Math.sign(p.vx);
}

/** The winch line runs closer to walls than a body can stand, so letting go steps the diver clear. */
function letGo(state) {
  const { p } = state, from = { x: p.x, y: p.y };
  state.riding = false;
  p.vx *= 0.5; p.vy *= 0.5;
  for (let r = 0; r < 2.2 && blocked(state, p.x, p.y); r += 0.1) for (let i = 0; i < 24; i++) {
    const x = from.x + Math.cos(i * Math.PI / 12) * r, y = from.y + Math.sin(i * Math.PI / 12) * r;
    if (blocked(state, x, y) || !open(state, from, { x, y })) continue;
    p.x = x; p.y = y; break;
  }
  moveHose(state.hose, state.points, from, p);
}
const open = (state, a, b) => { for (let i = 1; i < 12; i++) { const x = a.x + (b.x - a.x) * i / 12, y = a.y + (b.y - a.y) * i / 12; if (state.solids.some(o => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1)) return false; } return true; };

/** Drops the heaviest relic where the diver is. It can be taken again after swimming away from it. */
function drop(state, type) {
  if (!state.bag.length) return;
  const r = state.bag.reduce((a, b) => (b.weight > a.weight ? b : a));
  state.bag.splice(state.bag.indexOf(r), 1);
  Object.assign(r, { x: state.p.x, y: state.p.y - 0.3, wait: true });
  state.relics.push(r);
  state.events.push({ type, relic: r });
}

function gather(state) {
  const { T, p } = state;
  state.tooMuch = false;
  for (const r of state.relics.slice()) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (r.wait) { if (d > T.dropGap) r.wait = false; continue; }
    if (d > T.reach) continue;
    if (!fits(state, r)) { state.tooMuch = true; continue; }
    state.relics.splice(state.relics.indexOf(r), 1); state.bag.push(r);
    state.events.push({ type: 'take', relic: r });
    const f = state.solids.find(b => b.by === r.name);
    if (f && !state.falling.some(o => o.wall === f)) { state.falling.push({ wall: f, left: T.fallWarn }); state.events.push({ type: 'creak', wall: f }); }
  }
  const before = state.coins.length;
  state.coins = state.coins.filter(c => Math.hypot(c.x - p.x, c.y - p.y) > T.coinReach);
  for (let i = state.coins.length; i < before; i++) { state.coinsHeld++; state.streak++; state.events.push({ type: 'coin', n: state.streak }); }
}

/** Walls and floors that give way, and what falls from them. */
function crumble(state, dt) {
  const { T, p } = state;
  for (const f of state.falling.slice()) {
    if ((f.left -= dt) > 0) continue;
    state.falling.splice(state.falling.indexOf(f), 1);
    state.solids = state.solids.filter(b => b !== f.wall);
    state.points = cornersOf(state.solids, T.hoseRadius); state.nav = null; state.shape++;
    relay(state.hose, state.points, p);
    state.rubble.push({ x: (f.wall.x0 + f.wall.x1) / 2, y: (f.wall.y0 + f.wall.y1) / 2, w: f.wall.x1 - f.wall.x0, h: f.wall.y1 - f.wall.y0, v: 0, hit: false });
    state.events.push({ type: 'fall', wall: f.wall });
  }
  for (const r of state.rubble) {
    if (r.done) continue;
    r.v = Math.min(T.fallSpeed, r.v + 14 * dt); r.y -= r.v * dt;
    if (!r.hit && Math.abs(p.x - r.x) < r.w / 2 + 0.5 && Math.abs(p.y - r.y) < T.fallHit) { r.hit = true; breathe(state, -T.fallAir); state.events.push({ type: 'hurt' }); }
    if (state.solids.some(b => r.x > b.x0 && r.x < b.x1 && r.y - 0.3 < b.y1 && r.y > b.y0)) r.done = true;
  }
}

function surges(state, dt) {
  const { T, surge } = state;
  if (!state.level.surge || (surge.left -= dt) > 0) return;
  if (surge.phase === 'calm') { surge.phase = 'warn'; surge.left = T.surgeWarn; }
  else if (surge.phase === 'warn') { surge.phase = 'rush'; surge.left = T.surgeTime; }
  else { surge.phase = 'calm'; surge.left = (state.level.every ?? T.surgeEvery) - T.surgeWarn - T.surgeTime; surge.dir = -surge.dir; }
  state.events.push({ type: `surge-${surge.phase}` });
}

/** The bell fills your air, takes the bag and gives you a straight hose. Hold the winch there to go up. */
function visit(state, input, dt) {
  const { T, hose, bell } = state;
  if (!state.home) {
    state.home = true; state.ringReady = false;
    const value = bagValue(state);
    if (value) { state.banked += value; state.brought.push(...state.bag.splice(0)); state.events.push({ type: 'bank', value, coins: state.coinsHeld }); state.coinsHeld = 0; }
    state.streak = 0;
  }
  hose.nodes = [{ x: bell.x, y: bell.y }];
  breathe(state, T.bellFill * dt);
  if (!input.winch) { state.ringReady = true; state.ring = 0; }
  else if (state.ringReady && state.banked) { state.ring += dt; if (state.ring >= T.ringHold) end(state, 'surfaced'); }
}

/** Advances the dive by one fixed step. Events describe what happened in this step only. */
export function step(state, input = IDLE, dt = state.T.dt) {
  state.events = [];
  if (state.status !== 'diving') return state;
  const { T, p } = state;
  state.t += dt;
  const dark = state.t >= T.day;
  if (!state.warned && state.t >= T.day - T.dayWarn) { state.warned = true; state.events.push({ type: 'tug' }); }
  surges(state, dt);

  state.winch = input.winch || dark ? state.winch + dt : 0;
  if (state.winch > T.winchDelay && !state.home) ride(state, dt);
  else { if (state.riding) letGo(state); swim(state, input, dt); }
  if (input.drop) drop(state, 'drop');
  survey(state);
  gather(state);
  crumble(state, dt);
  survey(state);
  for (const eel of state.eels) stepEel(state, eel, dt, () => {
    breathe(state, -T.eel.air);
    const k = T.eel.knock / (Math.hypot(eel.vx, eel.vy) || 1); p.vx = eel.vx * k; p.vy = eel.vy * k;
    state.events.push({ type: 'bite' }); drop(state, 'torn');
  });
  state.deepest = Math.max(state.deepest, -p.y);

  // Reaching the bell counts even on the frame the air runs out.
  if (atBell(state)) { visit(state, input, dt); if (state.riding) letGo(state); survey(state); if (dark && state.status === 'diving') end(state, 'surfaced'); }
  else { state.home = false; state.ring = 0; breathe(state, airRate(T, state.corners) * dt); }
  if (state.status !== 'diving') return state;
  if (state.air > 0) state.grace = null;
  else {
    if (state.grace === null) { state.grace = T.grace; state.events.push({ type: 'choke' }); }
    if ((state.grace -= dt) <= 0) end(state, 'lost', 'air');
  }
  return state;
}
