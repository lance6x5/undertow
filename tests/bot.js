import { step, IDLE, winchNeed, bagWeight, winchRate, fits } from '../src/sim/sim.js';
import { createNav, route } from '../src/sim/nav.js';

/** Where a diver fits, for finding ways through a dive. Made again when a wall falls. */
export function mapOf(state) {
  if (state.botNav?.shape !== state.shape) state.botNav = Object.assign(createNav(state.solids, state.T.halfWidth + 0.08, state.T.halfHeight + 0.08, 0.5), { shape: state.shape });
  return state.botNav;
}
export const wayTo = (state, to, near, most = 40000) => route(mapOf(state), state.p, to, near, most);

/** Input that swims toward the next point of a way, dropping points once reached. */
export function follow(state, way) {
  const { p } = state;
  while (way.length > 1 && Math.hypot(way[0].x - p.x, way[0].y - p.y) < 0.6) way.shift();
  if (!way.length) return { ...IDLE };
  const dx = way[0].x - p.x, dy = way[0].y - p.y, d = Math.hypot(dx, dy) || 1;
  return { ...IDLE, x: dx / d, y: dy / d };
}

/**
 * Decides like a player: go for a relic, dodge the eel, winch home when loaded, short of air or hunted.
 * `carry` is the weight that sends it home, `margin` spare air it keeps, `react` seconds to answer a strike (0 never dodges).
 */
export function createBot({ carry = 5, margin = 5, react = 0.3, flee = true } = {}) {
  let way = null, target = null, shape = -1, home = false, struck = 0, since = 0;
  const skip = new Set();
  return state => {
    if (state.home) home = false;
    if (state.shape !== shape) { shape = state.shape; way = null; }
    const { p, T } = state, back = state.T.day - state.t < state.out / winchRate(state) + 4, hunted = state.eels.some(e => (e.mode === 'chase' || e.mode === 'windup') && Math.hypot(e.x - p.x, e.y - p.y) < 8);
    if (!state.home && (back || state.air < winchNeed(state) + margin || bagWeight(state) >= carry || (flee && hunted && state.bag.length))) home = true;
    if (home) { way = null; return { ...IDLE, winch: true }; }
    if (back && state.home) return { ...IDLE, winch: true };
    if (!way || !state.relics.includes(target) || !fits(state, target) || state.t - since > 25) {
      if (way && state.relics.includes(target)) skip.add(target.id);
      const best = state.relics.filter(r => !skip.has(r.id) && fits(state, r)).map(r => ({ r, w: wayTo(state, r) })).filter(o => o.w).sort((a, b) => (b.r.weight > T.huge) - (a.r.weight > T.huge) || a.w.length - b.w.length)[0];
      if (!best) { if (state.home) return { ...IDLE, winch: state.ringReady }; home = true; return { ...IDLE, winch: true }; }
      target = best.r; way = best.w; since = state.t;
    }
    if (state.taut) { skip.add(target.id); way = null; home = true; return { ...IDLE, winch: true }; }
    const input = follow(state, way), eel = state.eels.find(e => (e.mode === 'windup' || e.mode === 'lunge') && Math.hypot(e.x - p.x, e.y - p.y) < 7);
    struck = eel ? struck + T.dt : 0;
    if (react && eel && struck > react) { const d = Math.hypot(p.x - eel.x, p.y - eel.y) || 1; input.x = -(p.y - eel.y) / d; input.y = (p.x - eel.x) / d; input.push = state.cool <= 0; way = null; }
    return input;
  };
}

export function playBot(state, options) {
  const bot = createBot(options), log = { corners: 0, low: state.T.airMax, bites: 0, trips: 0, met: null };
  while (state.status === 'diving' && state.t < 400) {
    step(state, bot(state));
    if (log.met === null && state.banked >= state.level.target) log.met = state.t;
    log.corners = Math.max(log.corners, state.corners); log.low = Math.min(log.low, state.air);
    for (const e of state.events) { if (e.type === 'bite') log.bites++; if (e.type === 'bank') log.trips++; }
  }
  return log;
}
