import { TUNING as T, HOSES } from '../data/tuning.js';
import { DIVES } from '../data/dives.js';
import { STORIES } from '../data/stories.js';
import { createDive, step, IDLE, airRate, swimSpeed, relicValue, winchNeed, bagValue } from '../src/sim/sim.js';
import { cornersOf, createHose, moveHose, measure } from '../src/sim/hose.js';
import { wayTo, follow, playBot } from './bot.js';

const results = [], near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
const part = new URLSearchParams(location.search).get('part') ?? 'rules', queue = [];
const job = (group, name, fn) => { if (group === part) queue.push([name, fn]); };
const test = (name, fn) => job('rules', name, fn);
/** Steps until `done`, for a minute of play at the most. `input` may be a function. */
const until = (s, done, input = IDLE) => { for (let i = 0; i < 60 / T.dt && !done(s); i++) step(s, typeof input === 'function' ? input(s) : input); return s; };
const press = o => ({ ...IDLE, ...o });
/** Open water with only what is given. The bell is at 0, 10 m down. */
const bare = (level = {}, o = {}) => createDive({ level: { name: '', target: 1, bell: [0, 10], solids: [], rooms: [], relics: [], coins: [], falls: [], eels: [], surge: 0, ...level }, hose: 400, ...o });
const run = (s, input, seconds) => { for (let i = 0; i < seconds / T.dt; i++) step(s, input); return s; };
const put = (s, x, d) => { const from = { x: s.p.x, y: s.p.y }; s.p.x = x; s.p.y = -d; s.p.vx = s.p.vy = 0; moveHose(s.hose, s.points, from, s.p); step(s); return s; };
const quiet = dive => { const s = createDive({ dive, hose: 400 }); s.T = { ...T, day: 1e9, airRates: [0, 0, 0, 0] }; s.eels = []; s.level = { ...s.level, surge: 0 }; return s; };
const wall = [[5, 8, 5.6, 30]];
function rng(a) { return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const cuts = (a, b, o) => { let lo = 0, hi = 1; for (const k of ['x', 'y']) { const d = b[k] - a[k], p = o[k + '0'] + 0.02, q = o[k + '1'] - 0.02; if (Math.abs(d) < 1e-12) { if (a[k] < p || a[k] > q) return false; continue; } const t1 = (p - a[k]) / d, t2 = (q - a[k]) / d; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); } return hi - lo > 1e-6; };
const through = s => { const pts = [...s.hose.nodes, s.p]; for (let k = 1; k < pts.length; k++) if (s.solids.some(b => cuts(pts[k - 1], pts[k], b))) return true; return false; };

test('formulas match the GDD', () => airRate(T, 0) === 6 && airRate(T, 1) === 0 && airRate(T, 2) === -1 && airRate(T, 3) === -2 && airRate(T, 9) === -2 && near(swimSpeed(T, 6), 4.62) && relicValue(T, 3, 60) === 132);

test('the hose wraps a corner on the way in and lets go on the way out', () => {
  const pts = cornersOf([{ x0: 5, x1: 6, y0: -30, y1: -10 }], T.hoseRadius), h = createHose(0, 0), seen = [];
  let a = { x: 0, y: -1 };
  for (const [x, y] of [[0, -35], [12, -35], [12, -20], [12, -35], [0, -35], [0, -5]]) { const s = a; for (let i = 1; i <= 200; i++) { const b = { x: s.x + (x - s.x) * i / 200, y: s.y + (y - s.y) * i / 200 }; moveHose(h, pts, a, b); a = b; } seen.push(h.nodes.length - 1); }
  return { ok: seen.join() === '0,1,2,1,0,0', note: seen.join(' ') };
});

job('fuzz', 'random dives with winch rides, falls and pushes: the hose and the diver never pass through a wall', () => {
  let steps = 0, rides = 0, fell = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const r = rng(seed), dive = seed % DIVES.length, s = quiet(dive); let way = null, riding = 0, wait = 0;
    for (let i = 0; i < 6000; i++) {
      if ((!way || way.length < 2) && wait-- <= 0) { wait = 60; const g = r() < 0.3 ? { x: s.bell.x + (r() - 0.5) * 60, y: s.bell.y - r() * 20 } : DIVES[dive].relics.map(q => ({ x: q[1], y: -q[2] }))[Math.floor(r() * 6)]; way = wayTo(s, g, 1.4, 4000); }
      if (riding <= 0 && r() < 0.002) { riding = 5 + r() * 170; rides++; }
      const ride = riding-- > 0; if (ride) way = null;
      step(s, ride ? press({ winch: !s.home }) : { ...(way ? follow(s, way) : press({ x: r() - 0.5, y: r() - 0.5 })), push: r() < 0.005 }); steps++;
      fell += s.events.filter(e => e.type === 'fall').length;
      if (s.status !== 'diving') return { ok: false, note: `ended ${s.status}` };
      if (i % 6 === 0 && through(s)) return { ok: false, note: `hose through a wall, seed ${seed}, step ${i}, at ${s.p.x.toFixed(1)}, ${s.p.y.toFixed(1)}, riding ${s.riding}` };
      if (!s.riding && s.solids.some(b => s.p.x > b.x0 && s.p.x < b.x1 && s.p.y > b.y0 && s.p.y < b.y1)) return { ok: false, note: `diver in a wall, seed ${seed}` };
    }
  }
  return { ok: rides > 100 && fell > 9, note: `${steps} steps, ${rides} rides, ${fell} falls` };
});

test('corners count from 35 degrees, and the gauge and the air agree', () => {
  const s = put(bare({ solids: wall }), 2, 34), seen = new Set(); s.air = 20;
  for (let i = 0; i < 900; i++) { const air = s.air; step(s, press(i < 250 ? { x: 1, y: 0.2 } : { y: 1 })); const n = measure(s.hose, s.p, T.cornerJoin).bends.filter(b => b.degrees >= 35).length; if (s.home) break; if (n !== s.corners || !near(s.air, Math.max(0, Math.min(T.airMax, air + airRate(T, n) * T.dt)), 1e-6)) return { ok: false, note: `${n} ${s.corners}` }; seen.add(n); }
  return { ok: seen.has(0) && seen.has(1), note: `saw ${[...seen].join(', ')} corners` };
});

test('one wall end is one corner', () => { const s = put(put(bare({ solids: wall }), 2, 34), 9, 34); put(s, 9, 14); return { ok: s.corners === 1 && s.hose.nodes.length === 3, note: `${s.corners} from ${s.hose.nodes.length - 1} points` }; });

test('every relic can be reached with a hose sold by then', () => { const bad = []; DIVES.forEach((d, dive) => { for (const g of d.relics) { const s = quiet(dive); s.max = HOSES[d.gear].length; const w = wayTo(s, { x: g[1], y: -g[2] }); let ok = false; if (w) for (let i = 0; i < 6000 && !ok; i++) { step(s, follow(s, w)); ok = s.bag.some(r => r.name === g[0]); } if (!ok) bad.push(`${g[0]} (${s.out.toFixed(0)} m)`); } }); return { ok: !bad.length, note: bad.join(', ') }; });

test('every coin can be reached, and none sits in a wall', () => { const bad = []; DIVES.forEach((d, dive) => { const s = quiet(dive); for (const c of s.coins) if (!wayTo(s, c, 1.1)) bad.push(`${dive + 1}: ${c.x.toFixed(0)}, ${c.y.toFixed(0)}`); }); return { ok: !bad.length, note: bad.join('; ') }; });

test('the winch mark is honest: with that much air the ride always gets home', () => {
  let n = 0, most = 0;
  for (const dive of DIVES.keys()) for (const g of DIVES[dive].relics) { const s = quiet(dive), w = wayTo(s, { x: g[1], y: -g[2] }); for (let i = 0; i < 6000 && !s.bag.some(r => r.name === g[0]); i++) step(s, follow(s, w)); s.T = { ...T, day: 1e9, fallAir: 0 }; most = Math.max(most, s.corners); s.air = winchNeed(s) + 0.4; n++; let choked = false; until(s, () => s.home || (choked ||= s.grace !== null), press({ winch: true })); if (choked || !s.home) return { ok: false, note: `${g[0]}, ${s.corners} corners, ${s.status}` }; }
  return { ok: true, note: `${n} rides, up to ${most} corners` };
});

test('swimming answers at once: over 80% of full speed in 0.15 s', () => { const s = put(bare(), 0, 30); run(s, press({ x: 1 }), 0.15); return { ok: s.p.vx > T.speed * 0.8, note: `${s.p.vx.toFixed(1)} m/s` }; });
test('push off: a burst on the next step, and an early press still counts', () => { const s = put(bare(), 0, 30); step(s, press({ x: 1, push: true })); const fast = s.p.vx > 12; run(s, press({ x: 1 }), T.pushCool - 0.08); step(s, press({ x: 1, push: true })); const early = !!s.push; run(s, press({ x: 1 }), 0.1); return fast && !early && !!s.push; });

test('relics are taken by touch, weigh you down, and a dropped one stays until you leave', () => {
  const s = put(bare({ relics: [['a', 6, 30, 2], ['b', 7, 30, 6]] }), 0, 30); run(s, press({ x: 1 }), 2.5); const both = s.bag.length === 2, slow = near(s.p.vx, swimSpeed(T, 8), 0.05);
  step(s, press({ drop: true })); step(s); const dropped = s.bag.length === 1 && s.bag[0].name === 'a'; run(s, press({ x: 1 }), 1); run(s, press({ x: -1 }), 1.2); return both && slow && dropped && s.bag.length === 2;
});

test('the bell banks the bag, fills the air and straightens the hose', () => { const s = put(bare({ relics: [['a', 6, 30, 2]], coins: [[3, 30, 4, 30, 2]] }), 0, 30); run(s, press({ x: 1 }), 1.2); s.air = 5; const v = bagValue(s); until(s, () => s.home, press({ winch: true })); run(s, press({}), 0.7); return v === 64 + 10 && s.banked === v && !s.bag.length && s.air === T.airMax && s.hose.nodes.length === 1; });

test('arriving on the winch does not end the dive; a new hold at the bell does', () => { const s = put(bare({ relics: [['a', 1, 30, 1]] }), 0, 30); run(s, press({ winch: true }), 5); const still = s.status === 'diving' && s.banked > 0; step(s); run(s, press({ winch: true }), 0.8); return still && s.status === 'surfaced'; });
test('letting go stops the ride where you are', () => { const s = put(bare(), 0, 60); run(s, press({ winch: true }), 1); step(s); const y = s.p.y; run(s, press({}), 0.5); return y > -50 && y < -40 && Math.abs(s.p.y - y) < 1.5; });
test('no air: 4 s to get home, and a ride makes it', () => { const go = winch => { const s = put(bare({ relics: [['a', 1, 40, 3]] }), 0, 40); s.T = { ...T, airRates: [0] }; s.air = 0; return until(s, () => s.status !== 'diving' || s.home, press({ winch })); }; const a = go(false), b = go(true); return a.status === 'lost' && a.lost.length === 1 && !a.banked && b.banked > 0; });
test('reaching the bell on the frame air runs out counts as safe', () => { const s = put(bare(), 0, 11.82); s.home = false; s.air = 0; s.grace = T.dt / 2; step(s, press({ y: 1, push: true })); return s.status === 'diving' && s.air > 0; });
test('no dive outlasts daylight and the ride home', () => { const s = createDive({ dive: 1 }); s.eels = []; while (s.status === 'diving' && s.t < 300) step(s, press({ y: s.t < 1 ? -1 : 0, x: 0.3 })); return { ok: s.t < T.day + T.grace + 3, note: `${s.t.toFixed(1)} s, ${s.status}` }; });
test('the hose stops you at its full length', () => { const s = bare({}, { hose: 30 }); let most = 0; for (let i = 0; i < 2400; i++) { step(s, press({ x: 1, y: -0.5 })); most = Math.max(most, s.out); } return { ok: s.taut && most <= 30.05, note: `${most.toFixed(2)} m` }; });

test('a surge warns, then sweeps open water but not rooms', () => { const go = rooms => { const s = put(bare({ surge: 1, rooms }), 0, 30); let warned = 0, x = 0; until(s, () => { if (s.surge.phase === 'warn') warned += T.dt; return s.surge.phase === 'rush'; }); x = s.p.x; run(s, press({}), 1); return [warned, s.p.x - x]; }; const [w, out] = go([]), [, inn] = go([[-20, 20, 20, 60]]); return { ok: near(w, T.surgeWarn, 0.05) && out > 5 && Math.abs(inn) < 0.1, note: `${out.toFixed(1)} m outside, ${inn.toFixed(1)} m inside` }; });

test('a current carries you, slows you when you fight it, and lets go of the winch', () => {
  const go = (input, seconds = 1) => { const s = put(bare({ currents: [[-60, 25, 60, 35, 3, 0]] }), 0, 30); run(s, press({}), 0.5); const x = s.p.x; run(s, press(input), seconds); return s.p.x - x; };
  const drift = go({}), against = go({ x: -1 }), along = go({ x: 1 }), s = put(bare({ currents: [[-60, 25, 60, 35, 3, 0]] }), 0, 30); run(s, press({ winch: true }), 5);
  return { ok: near(drift, 3, 0.1) && against < -2 && against > -3.2 && along > 8 && s.home, note: `${drift.toFixed(1)} m idle, ${against.toFixed(1)} against, ${along.toFixed(1)} along` };
});
test('a huge relic needs an almost empty bag and slows the winch', () => {
  const s = put(bare({ relics: [['a', 4, 30, 3], ['big', 9, 30, 16]] }), 0, 30); run(s, press({ x: 1 }), 2); const refused = s.tooMuch && s.bag.length === 1;
  step(s, press({ drop: true })); run(s, press({}), 0.1); const taken = s.bag.length === 1 && s.bag[0].name === 'big'; const ahead = s.out / T.hugeWinch; until(s, () => s.home, press({ winch: true })); const t = s.t; return { ok: refused && taken && s.home && ahead > 2, note: `${t.toFixed(1)} s` };
});
test('the longer hoses are needed: each of the last three dives has a relic the hose before cannot reach', () => { const need = [4, 5, 6].map(dive => Math.max(...DIVES[dive].relics.map(g => { const s = quiet(dive), w = wayTo(s, { x: g[1], y: -g[2] }); for (let i = 0; i < 6000 && !s.bag.some(r => r.name === g[0]); i++) step(s, follow(s, w)); return s.out; }))); return { ok: need[0] > 60 && need[1] > 80 && need[2] > 100, note: need.map(n => `${n.toFixed(0)} m`).join(', ') }; });
test('every relic has a short story', () => { const names = DIVES.flatMap(d => d.relics.map(r => r[0])), bad = names.filter(n => !(STORIES[n]?.length <= 90)); return { ok: !bad.length && names.length === Object.keys(STORIES).length, note: bad.join(', ') || `${names.length} stories` }; });

const eelAt = (o = {}) => put(bare({ eels: [[[10, 30], [12, 30]]], relics: [['a', 0, 30, 4]], ...o }), 0, 30);
test('the eel hunts, warns before it strikes, and a bite costs air and the heaviest relic', () => { const s = eelAt(); let windup = 0, bit = null; for (let i = 0; i < 1800 && !bit; i++) { step(s); if (s.eels[0].mode === 'windup') windup += T.dt; bit = s.events.find(e => e.type === 'bite'); } return { ok: !!bit && near(windup, T.eel.windup, 0.05) && !s.bag.length && s.relics.length === 1, note: `bite at ${s.t.toFixed(1)} s` }; });
test('a push off sideways dodges the strike', () => { const s = eelAt(); until(s, () => s.eels[0].mode === 'windup'); run(s, press({}), 0.35); let bit = false; for (let i = 0; i < 90; i++) { step(s, press({ y: 1, push: i === 0 })); bit ||= s.events.some(e => e.type === 'bite'); } return !bit; });
test('the eel loses you behind a wall and will not come to the bell', () => { const s = eelAt({ solids: [[4, 20, 5, 90]] }); run(s, press({}), 6); const hid = s.eels[0].mode === 'patrol'; const b = bare({ eels: [[[7, 11], [9, 11]]] }); let bit = false; for (let i = 0; i < 1800; i++) { step(b, press({ y: 0.07 })); bit ||= b.events.some(e => e.type === 'bite'); } return hid && !bit; });

test('taking a marked relic brings the wall down after a warning, and the hose is laid again', () => { const s = quiet(1), w = wayTo(s, { x: 11.4, y: -45.2 }); let creak = 0, fall = 0; for (let i = 0; i < 6000 && !fall; i++) { step(s, creak ? press({ x: 0.6 }) : follow(s, w)); for (const e of s.events) { if (e.type === 'creak') creak = s.t; if (e.type === 'fall') fall = s.t; } } return { ok: near(fall - creak, T.fallWarn, 0.02) && !through(s) && !!wayTo(s, { x: 3, y: -44 }), note: `${(fall - creak).toFixed(2)} s` }; });
test('the same dive and inputs give the same result', () => { const go = () => { const s = createDive({ dive: 1 }); playBot(s); return JSON.stringify([s.t, s.p, s.air, s.banked, s.status]); }; return go() === go(); });

const kinds = [['careful', { carry: 3, margin: 8 }], ['steady', {}], ['bold', { carry: 11, margin: 2, flee: false }], ['bold, never dodges', { carry: 11, margin: 2, flee: false, react: 0 }], ['reckless', { carry: 99, margin: -99, react: 0, flee: false }]];
for (const dive of DIVES.keys()) for (const [name, o] of kinds) job(dive < 4 ? 'balance' : 'deep', `dive ${dive + 1}, ${name}`, () => {
  const s = createDive({ dive, hose: HOSES[DIVES[dive].gear].length }), log = playBot(s, o);
  // A steady diver has to meet every target with time to spare.
  return { ok: name !== 'steady' || (log.met !== null && log.met < 72), note: `${s.status}, banked ${s.banked} of ${s.level.target}${log.met === null ? '' : ` (met at ${log.met.toFixed(0)} s)`} in ${log.trips} trips, ${s.t.toFixed(0)} s, up to ${log.corners} corners, least air ${log.low.toFixed(0)}, ${log.bites} bites` };
});

for (const [name, fn] of queue) {
  const t = performance.now();
  console.log(`start ${name}`);
  await new Promise(r => setTimeout(r));
  try { const r = fn(); results.push({ name, ok: r === true || r?.ok === true, note: r?.note ?? '', ms: performance.now() - t }); } catch (e) { results.push({ name, ok: false, note: String(e.stack ?? e).slice(0, 300) }); }
}
window.results = results;
