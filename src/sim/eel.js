import { createNav, route, clear } from './nav.js';

/**
 * The Lantern Eel swims its loop until it sees your lamp, then hunts. It coils before it strikes, so a push off dodges it.
 * Modes: patrol, notice, chase, windup, lunge, miss, retreat.
 */
export const createEel = loop => ({ loop: loop.map(([x, d]) => ({ x, y: -d })), next: 1, x: loop[0][0], y: -loop[0][1], vx: 0, vy: 0, mode: 'patrol', left: 0, unseen: 0, way: null, think: 0, aim: null });

const NEXT = { notice: 'chase', miss: 'chase', lunge: 'miss', retreat: 'patrol' };

/** Moves one eel. Calls `bite(eel)` when a strike lands. */
export function stepEel(state, eel, dt, bite) {
  const { p, solids, bell } = state, E = state.T.eel, d = Math.hypot(p.x - eel.x, p.y - eel.y), safe = Math.hypot(p.x - bell.x, p.y - bell.y) < E.bellFear;
  const sees = !safe && d < E.see && clear(solids, eel, p), say = type => state.events.push({ type, eel });
  const set = (mode, left = 0) => { eel.mode = mode; eel.left = left; eel.way = null; eel.think = 0; };
  eel.unseen = sees ? 0 : eel.unseen + dt;
  eel.left -= dt; eel.think -= dt;

  if (eel.mode === 'patrol') { if (sees) { set('notice', E.notice); say('seen'); } }
  else if (eel.mode === 'chase') {
    if (safe || eel.unseen > E.forget) { set('patrol'); say('forgot'); }
    else if (sees && d < E.near) { set('windup', E.windup); say('windup'); }
  } else if (eel.mode === 'windup') {
    if (eel.left <= 0) { const k = 1 / (d || 1); eel.aim = { x: (p.x - eel.x) * k, y: (p.y - eel.y) * k }; set('lunge', E.lungeTime); say('lunge'); }
  } else if (eel.left <= 0) set(NEXT[eel.mode], eel.mode === 'lunge' ? E.miss : 0);

  let vx = 0, vy = 0;
  if (eel.mode === 'lunge') {
    vx = eel.aim.x * E.lunge; vy = eel.aim.y * E.lunge;
    if (d < E.bite && !safe) { set('retreat', E.retreat); bite(eel); }
  } else if (eel.mode === 'patrol' || eel.mode === 'chase' || eel.mode === 'retreat') {
    const hunting = eel.mode === 'chase', goal = hunting ? p : eel.loop[eel.next];
    if (!hunting && Math.hypot(goal.x - eel.x, goal.y - eel.y) < 1.6) { eel.next = (eel.next + 1) % eel.loop.length; eel.way = null; }
    // Looks again every so often even on patrol, and tries the next point if there is no way to this one.
    if (!eel.way || eel.think <= (hunting || !eel.way.length ? 0 : -2)) { state.nav ??= createNav(solids, 0.5, 0.5, 1); eel.way = route(state.nav, eel, goal, 1.5, 3000) ?? []; eel.think = 0.4; if (!hunting && !eel.way.length) eel.next = (eel.next + 1) % eel.loop.length; }
    while (eel.way.length > 1 && Math.hypot(eel.way[0].x - eel.x, eel.way[0].y - eel.y) < 0.9) eel.way.shift();
    const to = hunting && sees ? p : eel.way[0];
    if (to) { const k = (hunting ? E.chase : eel.mode === 'retreat' ? E.chase : E.patrol) / (Math.hypot(to.x - eel.x, to.y - eel.y) || 1); vx = (to.x - eel.x) * k; vy = (to.y - eel.y) * k; }
    if (eel.way.length === 1 && Math.hypot(eel.way[0].x - eel.x, eel.way[0].y - eel.y) < 0.9) eel.way = null;
  } else if (eel.mode === 'windup') { vx = (eel.x - p.x) * 0.3; vy = (eel.y - p.y) * 0.3; }
  const ease = eel.mode === 'lunge' ? 1 : 1 - Math.exp(-6 * dt);
  eel.vx += (vx - eel.vx) * ease; eel.vy += (vy - eel.vy) * ease;
  const x = eel.x + eel.vx * dt, y = eel.y + eel.vy * dt, hit = (px, py) => solids.some(b => px + 0.3 > b.x0 && px - 0.3 < b.x1 && py + 0.3 > b.y0 && py - 0.3 < b.y1);
  if (!hit(x, eel.y)) eel.x = x; else eel.vx = 0;
  if (!hit(eel.x, y)) eel.y = y; else eel.vy = 0;
}
