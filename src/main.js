import { createDive, step, winchNeed } from './sim/sim.js';
import { createView } from './render/view.js';
import { createInput } from './input/input.js';
import { createAudio } from './audio/audio.js';
import { createSave } from './save.js';
import { createUI } from './ui/ui.js';
import { DIVES } from '../data/dives.js';
import { STORIES, ENDING } from '../data/stories.js';
import { HOSES, MOMENTS } from '../data/tuning.js';

const canvas = document.getElementById('game'), root = document.getElementById('ui'), asked = Math.trunc(Number(new URLSearchParams(location.search).get('dive')));
const save = createSave(DIVES.length, HOSES.length), audio = createAudio(), D = save.data;
if (asked >= 1 && asked <= DIVES.length) { save.lock(); D.dive = asked - 1; D.reached = Math.max(D.reached, D.dive); D.hose = Math.max(D.hose, DIVES[D.dive].gear); }
const make = () => createDive({ dive: D.dive, hose: HOSES[D.hose].length });
let state = make(), mode = 'title', view, last = 0, owed = 0, moment = 0, cut = true, before = { ...state.p }, back = null, reach = null, tale = null, rung = false;
const learned = {};

const ui = createUI(root, {
  start: play, resume, pause, retry: play, buy,
  next: () => { D.dive = (D.dive + 1) % DIVES.length; play(); },
  dive: i => { D.dive = i; save.write(); state = make(); cut = true; ui.title(DIVES); },
  drop: () => input.press('drop'), winch: on => input.holdWinch(on),
  volume: v => { const notch = Math.round(v * 10) !== Math.round(D.volume * 10); D.volume = v; D.muted = false; loud(); if (notch) audio.play('click'); }, mute: on => { D.muted = on; loud(); }, settings, back: leaveSettings, calm: on => { D.calm = on; still(); save.write(); },
}, save);
const input = createInput(canvas, key);
function loud() { audio.set(D.muted ? 0 : D.volume); save.write(); }
loud();
function still() { root.classList.toggle('calm', D.calm); }
still();

/** Settings open over the title or the pause screen, and close back to it. */
function settings() { back = mode === 'title' ? () => ui.title(DIVES, true) : () => ui.paused(state, true); ui.settings(); }
function leaveSettings() { const to = back; back = null; to?.(); }

// From the title the camera glides down the hose to the diver; a retry cuts straight there.
function play() { cut = mode !== 'title'; state = make(); before = { ...state.p }; owed = 0; rung = false; reach = back = null; ui.clear(); audio.hush(); save.write(); resume(); }
function resume() { mode = 'play'; input.clear(); ui.hide(); ui.playing(true); document.activeElement?.blur(); }
function pause() { if (mode !== 'play') return; mode = 'paused'; input.clear(); ui.playing(false); audio.hush(); ui.paused(state); }
const purse = () => ({ money: D.money, length: HOSES[D.hose].length, next: HOSES[D.hose + 1] }), ending = () => { const story = state.status === 'surfaced' && home() ? ENDING : null; return { met: !!story || state.banked >= state.level.target, last: D.dive === DIVES.length - 1, story }; };
function buy() { const h = HOSES[D.hose + 1]; if (!h || D.money < h.cost) return; D.money -= h.cost; D.hose++; save.write(); audio.play('bank', { value: 200 }); ui.over(state, purse(), ending(), longest(), tale); }
/** Keys that belong to the screens. Returns true when the key was used. */
function key(e) {
  audio.unlock();
  if (back) { if (e.code !== 'Escape' && e.code !== 'KeyP') return false; leaveSettings(); return true; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'paused') resume(); else return false; return true; }
  if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && mode !== 'title') { play(); return true; }
  return false;
}

/** The one line worth saying now, and whether it is urgent. */
function tip() {
  const { p, air, bag } = state, winch = ui.touch ? 'Hold Winch' : 'Hold F', hunted = state.eels.find(e => e.mode === 'windup' || e.mode === 'lunge');
  if (state.grace !== null) return [`No air! ${winch}`, true];
  if (hunted && !learned.dodge) return [ui.touch ? 'Tap to dodge!' : 'Space to dodge!', true];
  if (!state.home && air < winchNeed(state) + 3) return [`${winch} now`, true];
  if (state.surge.phase === 'warn' && !state.sheltered) return ['Surge coming. Get inside', true];
  if (state.t > state.T.day - state.T.dayWarn && !state.home) return ['Tobias tugs twice. Last trip', true];
  if (state.ring > 0) return ['Keep holding to go up'];
  if (state.tooMuch) return [`Too heavy with all that in the bag. ${ui.touch ? 'Tap Drop' : 'Press Q'} or bank it first`];
  if (state.taut) return [purse().next && D.hose < DIVES[D.dive].gear ? 'That is all your hose. Buy more after a dive' : 'That is all your hose'];
  if (!learned.flow && !state.riding && state.flow.x * state.p.vx + state.flow.y * state.p.vy < -4) return [ui.touch ? 'The current is against you. Tap to push off' : 'The current is against you. Space to push off'];
  if (state.home && state.ringReady && state.banked >= state.level.target) return [`Target met. ${winch} here to go up, or go out again`];
  if (!learned.take && state.t < 12) return [ui.touch ? 'Drag to swim. Touch anything gold to take it' : 'WASD or hold the mouse to swim. Touch anything gold to take it'];
  if (!learned.bank && !state.riding && (bag.length > 1 || state.t > 9)) return [`${winch} to ride your hose back to the bell`];
  if (state.corners > 1 && (learned.pinch ?? 0) < 6) return ['Two corners pinch your air. Pull back around one'];
  return [''];
}

const POPS = { take: e => [`+$${e.relic.value}`, 'gold'], bank: e => [`+$${e.value} banked`, 'gold big'], bite: s => [`-${s} s air`, 'bad'], tear: () => ['-2 s', 'bad'], hurt: () => ['-4 s air', 'bad'] };
function happened(e) {
  view.event(e, state);
  audio.play(e.type, e);
  if (e.type === 'push' && state.eels.some(o => o.mode === 'windup' || o.mode === 'lunge')) learned.dodge = true;
  if (e.type === 'push' && Math.hypot(state.flow.x, state.flow.y) > 1) learned.flow = true;
  if (e.type === 'take' || e.type === 'bank') learned[e.type] = true;
  if (e.type === 'bank') { D.money += e.value; unlock(); save.write(); }
  if (e.type === 'bank' && !rung && home()) { rung = true; audio.play('toll', {}); }
  if (POPS[e.type]) { const [value, kind] = POPS[e.type](e.type === 'bite' ? state.T.eel.air : e), at = e.type === 'tear' ? e.at : e.type === 'bank' ? state.bell : state.p; ui.pop(view.project(at.x, at.y + 1), value, kind); }
}

/** Meeting the target opens the next dive at once, even if you restart before going up. */
function unlock() { if (state.banked >= state.level.target) D.reached = Math.max(D.reached, Math.min(DIVES.length - 1, D.dive + 1)); }

/** The dive has ended. A still moment comes first, then the end screen. */
function finish() {
  tale = tell(); mode = 'ending'; owed = moment = 0; before = { x: state.p.x, y: state.p.y };
  if (home() && state.status === 'surfaced') audio.play('toll', { times: 3, wait: 1.4 });
  save.write(); ui.playing(false);
}
/** Whether the church bell is aboard. */
function home() { return state.brought.some(r => r.name === ENDING.relic); }
function over() { mode = 'over'; if (tale && !D.read.includes(tale.name)) { D.read.push(tale.name); save.write(); } ui.over(state, purse(), ending(), longest(), tale); }
/** The story of one relic you banked: the heaviest you have not read yet. */
function tell() {
  const r = state.brought.filter(r => STORIES[r.name] && !D.read.includes(r.name)).sort((a, b) => b.weight - a.weight)[0];
  return r ? { name: r.name, line: STORIES[r.name] } : null;
}
/** The hose the end screen draws: where the air ran out, or the longest one of the dive. */
const hoseNow = () => ({ out: state.out, nodes: state.hose.nodes.map(n => ({ x: n.x, y: n.y })), bends: state.bends.map(b => ({ ...b })), p: { x: state.p.x, y: state.p.y }, solids: state.solids, bell: state.bell });
const longest = () => (state.status === 'lost' || !reach ? hoseNow() : reach);

let place = null, moving = false;
/** Builds the place of the current dive behind a loading line, so the page never freezes. Time stands still until it is done. */
async function move() {
  if (moving) return;
  moving = true; const { level } = state;
  try { ui.loading(1); await view.prepare(state); place = level; ui.loading(null); moving = false; } catch (error) { failed(error); }
}
function failed(error) {
  console.error(error);
  root.textContent = /webgl/i.test(error?.message) ? 'Undertow needs WebGL, which could not start in this browser.' : 'Undertow could not load. Check your connection, then reload the page.';
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (place !== state.level) { move(); return; }
  const pad = input.menu(mode === 'play');
  if (pad.start && back) leaveSettings(); else if (pad.start) { if (mode === 'play') pause(); else if (mode === 'paused') resume(); }
  if (pad.choose && root.contains(document.activeElement)) document.activeElement.click();
  if (mode === 'play') {
    if (!view.held) owed += dt;
    if (owed >= state.T.dt) {
      const actions = input.sample(point => view.toward(point, state));
      while (owed >= state.T.dt && state.status === 'diving') {
        before = { x: state.p.x, y: state.p.y };
        step(state, actions);
        state.events.forEach(happened);
        if (state.out > (reach?.out ?? 0) + 0.5 && !state.riding) reach = hoseNow();
        if (state.corners > 1) learned.pinch = (learned.pinch ?? 0) + state.T.dt;
        actions.push = actions.drop = false;
        owed -= state.T.dt;
      }
    }
  }
  if (mode === 'ending' && (moment += dt) >= (D.calm ? MOMENTS.calm : MOMENTS[state.status])) over();
  view.draw(state, before, Math.min(1, owed / state.T.dt), dt, cut, mode);
  cut = false;
  if (mode !== 'paused') audio.follow(state, mode === 'play', dt);
  if (mode === 'play') { ui.update(state, ...tip().concat(false).slice(0, 2), view.project(state.p.x, state.p.y + 0.1), input.stick); if (state.status !== 'diving') finish(); }
}

try {
  view = await createView(canvas, D, ui.loading);
  view.resize();
  addEventListener('resize', view.resize);
  await move();
  addEventListener('blur', pause);
  for (const type of ['pointerdown', 'pointerup']) addEventListener(type, () => audio.unlock(), true);
  canvas.addEventListener('pointerdown', () => { if (mode === 'ending' && moment > 0.3) over(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.hush(); } });
  root.addEventListener('click', e => { if (e.target.closest('button')) audio.play('click'); });
  if (place) { ui.title(DIVES); requestAnimationFrame(frame); }
} catch (error) {
  failed(error);
}

/** Read-only view of the game for tests. */
window.undertow = { get state() { return state; }, get mode() { return mode; }, get money() { return D.money; }, get sound() { return audio.state; }, get loudness() { return audio.loudness; }, info: () => view.info() };
