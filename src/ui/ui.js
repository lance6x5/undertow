import { hoseChart } from './chart.js';
import { pumpWheel } from './wheel.js';
import { bagWeight, bagValue, winchNeed } from '../sim/sim.js';

const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const svg = (tag, attrs, ...children) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...children); return n; };
const money = n => `$${n.toLocaleString('en-US')}`, plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`, R = 44, AROUND = Math.PI * 2 * R;

/** HUD and screens. `actions`: start, resume, pause, retry, next, buy, drop, winch(on), dive(i), settings, back, volume(v), mute(on), calm(on). */
export function createUI(root, actions, save) {
  const button = (text, action, className = '') => el('button', { type: 'button', textContent: text, className, onclick: action });
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; }, cls = (node, value) => { if (node.className !== value) node.className = value; };
  const touch = matchMedia('(pointer: coarse)').matches;

  // The air ring sits around the diver, where your eyes already are.
  const arc = (name, extra = {}) => svg('circle', { cx: 60, cy: 60, r: R, class: name, 'stroke-dasharray': `${AROUND} ${AROUND}`, ...extra }), track = arc('track'), air = arc('air'), need = svg('line', { x1: 60, x2: 60, y1: 60 - R - 7, y2: 60 - R + 7, class: 'need' });
  const airNumber = el('span', { className: 'air-number' }), pinch = el('span', { className: 'pinch' }), ring = el('div', { className: 'ring' }, svg('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, track, air, need), airNumber, pinch);
  const goalFill = el('i'), goalText = el('strong'), goalOf = el('span'), dayFill = el('i'), dayText = el('span'), bagText = el('strong'), bagNote = el('span'), hoseText = el('span');
  const hud = el('div', { className: 'hud' },
    el('div', { className: 'card' }, el('div', { className: 'line' }, goalText, goalOf), el('div', { className: 'bar gold' }, goalFill)),
    el('div', { className: 'card mid' }, el('div', { className: 'line' }, dayText, hoseText), el('div', { className: 'bar' }, dayFill)),
    el('div', { className: 'card bag' }, bagText, bagNote));
  const tip = el('div', { className: 'tip', role: 'status', textContent: 'Undertow' }), pops = el('div', { className: 'pops' }), pause = button('', actions.pause, 'pause');
  pause.append(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M8 5v14M16 5v14' }))); pause.setAttribute('aria-label', 'Pause'); pause.hidden = true;
  const stick = el('div', { className: 'stick', hidden: true }, el('i')), winch = el('button', { type: 'button', className: 'winch', textContent: 'Winch' }), drop = el('button', { type: 'button', className: 'drop', textContent: 'Drop' }), hands = el('div', { className: 'hands', hidden: true }, drop, winch);
  winch.addEventListener('pointerdown', e => { e.preventDefault(); winch.setPointerCapture(e.pointerId); actions.winch(true); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) winch.addEventListener(type, () => actions.winch(false));
  drop.addEventListener('pointerdown', e => { e.preventDefault(); actions.drop(); });
  const screen = el('div', { className: 'screen', role: 'dialog', hidden: true }), hoseLine = el('div', { className: 'hose-strip', ariaHidden: 'true', hidden: true });
  root.append(ring, pops, hud, tip, stick, hands, pause, screen, hoseLine);

  const keys = touch ? [['Drag', 'swim'], ['Tap', 'push off, and dodge'], ['Hold Winch', 'ride your hose home']] : [['WASD or hold mouse', 'swim'], ['Space or click', 'push off, and dodge'], ['Hold F or right mouse', 'ride your hose home'], ['Q', 'drop the heaviest']];
  let waiting, last = null, bends = 0;
  // The HUD is drawn faintly from the start, so the browser has it ready when the dive begins.
  const away = (node, on) => { node.classList.toggle('away', on); node.setAttribute('aria-hidden', String(on)); };
  for (const node of [ring, hud, tip]) away(node, true);
  // Every screen hangs somewhere on the hose above the diver, and settings hang above the others. Screens slide along it: `up` moves toward the boat.
  const slide = (node, name) => { node.classList.remove('from-above', 'from-below'); if (name) node.classList.add(name); };
  function leave(up) {
    const old = screen.firstElementChild; if (screen.hidden || !old) return;
    const box = old.getBoundingClientRect(), ghost = el('div', { className: `${screen.className} ghost ${up ? 'to-below' : 'to-above'}`, inert: true }); ghost.setAttribute('aria-hidden', 'true');
    Object.assign(old.style, { position: 'absolute', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px` }); slide(old); ghost.append(old); root.append(ghost); setTimeout(() => ghost.remove(), 240);
  }
  const show = (kind, title, lines, buttons, { focusAfter = 0, up = true, aside = null, focus = 0 } = {}) => {
    const same = !screen.hidden && screen.classList.contains(kind), panel = el('div', { className: `along${same ? ' set' : ''}` }, el('div', { className: 'panel' }, el('h1', { textContent: title }), ...lines, el('div', { className: 'row' }, ...buttons)), ...(aside ? [aside] : []));
    if (!same) { leave(up); slide(panel, up ? 'from-above' : 'from-below'); hoseLine.style.setProperty('--run', up ? '-240px' : '240px'); hoseLine.hidden = true; void hoseLine.offsetWidth; }
    screen.replaceChildren(panel); hoseLine.hidden = false;
    screen.className = `screen ${kind}`; screen.setAttribute('aria-label', title); screen.hidden = false; screen.scrollTop = 0;
    // After a dive, focus waits so a late key press cannot skip the screen.
    clearTimeout(waiting);
    if (focusAfter) waiting = setTimeout(() => { if (!screen.hidden) buttons[0].focus({ preventScroll: true }); }, focusAfter); else (buttons[focus] ?? buttons[0]).focus({ preventScroll: true });
  };
  const p = (value, className = '') => el('p', { textContent: value, className });
  const list = (className, rows) => el('dl', { className }, ...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  const settings = () => {
    const level = el('output', { htmlFor: 'volume' }), mute = button('Mute', () => { actions.mute(!save.data.muted); say(); });
    const say = () => { const off = save.data.muted; level.textContent = off ? 'Muted' : `${Math.round(save.data.volume * 100)}%`; mute.setAttribute('aria-pressed', String(off)); wheel.node.classList.toggle('muted', off); };
    const wheel = pumpWheel(save.data.volume, v => { actions.volume(v); say(); }), turn = (sign, by, name) => { const b = button(sign, () => wheel.set(Math.round((wheel.value + by) * 10) / 10), 'small'); b.setAttribute('aria-label', name); return b; };
    const calm = el('input', { type: 'checkbox', id: 'calm', checked: save.data.calm, onchange: e => actions.calm(e.target.checked) });
    say();
    return [el('div', { className: 'pump' }, wheel.node, el('div', { className: 'pump-side' }, el('div', { className: 'line' }, el('label', { htmlFor: 'volume', textContent: 'Sound' }), level), el('div', { className: 'steps' }, turn('\u2212', -0.1, 'Quieter'), turn('+', 0.1, 'Louder'), mute))),
      el('label', { className: 'check', htmlFor: 'calm' }, calm, el('span', { textContent: 'Reduce motion' }))];
  };

  const wait = el('p', { className: 'loading', role: 'status' }, 'Going down.', el('span', { ariaHidden: 'true' }));
  return {
    touch,
    /** The line shown while a place loads. `share` runs from 0 to 1; null takes it away. */
    loading(share) { if (share === null) return wait.remove(); if (!wait.isConnected) root.append(wait); wait.lastChild.textContent = share < 1 ? ` ${Math.round(share * 100)}%` : ''; },
    title(dives, returning = false) {
      const pick = save.data.reached ? [el('div', { className: 'dives', role: 'group' }, ...dives.slice(0, save.data.reached + 1).map((d, i) => { const b = button(d.name, () => { actions.dive(i); }); b.setAttribute('aria-pressed', String(i === save.data.dive)); return b; }))] : [];
      show('title', 'Undertow', [p('A town went under in one night. Swim out on your air hose, take what it left, and get back to the bell.', 'lead'), ...pick, list('keys', keys)], [button('Dive', actions.start, 'main'), button('Settings', actions.settings)], { up: !returning, focus: returning ? 1 : 0 });
    },
    paused(state, returning = false) { show('pause-screen slate', 'Paused', [p(`${state.level.name}. ${state.level.goal}`), list('keys', keys)], [button('Resume', actions.resume, 'main'), button('Restart dive', actions.retry), button('Settings', actions.settings)], { up: !returning, focus: returning ? 2 : 0 }); },
    settings() { show('settings-screen slate', 'Settings', settings(), [button('Back', actions.back, 'main')]); },
    /** `purse`: money, hose length and the next hose on sale. `end`: whether the target was met, whether this was the last dive, and the ending if the story is over. `hose`: the hose to draw. `tale`: the story of a relic you brought up, if any. */
    over(state, purse, end, hose, tale) {
      const again = main => button(touch ? 'Dive again' : 'Dive again (R)', actions.retry, main ? 'main' : ''), buy = purse.next && el('button', { type: 'button', textContent: `Buy ${purse.next.length} m hose, ${money(purse.next.cost)}`, disabled: purse.money < purse.next.cost, onclick: e => { if (e.detail < 2) actions.buy(); } });
      const short = Math.max(0, state.level.target - state.banked), got = state.brought.length ? `Brought up: ${state.brought.map(r => r.name.toLowerCase()).join(', ')}.` : state.banked ? 'Nothing but coins this time.' : 'You came up with nothing.';
      const sum = el('div', { className: 'sum' }, el('strong', { textContent: money(state.banked) }), el('span', { textContent: end.story && short ? 'and the church bell' : end.met ? `of ${money(state.level.target)}. Target met` : `of ${money(state.level.target)}. ${money(short)} short` }));
      const lines = [sum, p(state.status === 'lost' ? (state.lost.length ? `Lost: ${state.lost.map(r => r.name.toLowerCase()).join(', ')}.` : 'Your bag was empty, so nothing was lost.') : got), ...(tale ? [el('p', { className: 'tale' }, el('strong', { textContent: `${tale.name}:` }), ` ${tale.line}`)] : []), ...(end.story ? [p(end.story.line, 'finale')] : []), p(`You have ${money(purse.money)} and ${purse.length} m of hose.`, 'quiet')];
      const cuts = hose.bends.filter(b => b.degrees >= state.T.cornerDegrees), out = `${Math.round(hose.out)} m of hose, ${cuts.length ? plural(cuts.length, 'corner') : 'no corners'}`;
      const chart = el('figure', {}, hoseChart(hose, cuts), el('figcaption', { textContent: state.status === 'lost' ? `Where the air ran out: ${out}` : `Your longest line: ${out}` }));
      const next = button(end.last ? 'Back to the first dive' : 'Next dive', actions.next, 'main');
      show(state.status === 'lost' ? 'lost' : 'won', state.status === 'lost' ? 'Out of air' : end.story ? end.story.title : end.met ? 'Back on deck' : 'Not enough yet', lines, [...(end.met ? [next, again(false)] : [again(true)]), ...(buy ? [buy] : [])], { focusAfter: 500, aside: chart });
    },
    hide() { leave(false); screen.hidden = hoseLine.hidden = true; },
    playing(on) { away(hud, !on); pause.hidden = !on; hands.hidden = !on || !touch; if (!on) { away(tip, true); away(ring, true); stick.hidden = true; } },
    /** A number that floats up from a point on the screen. */
    pop(at, value, kind = '') { const n = el('span', { textContent: value, className: kind }); n.style.left = `${at.x}px`; n.style.top = `${at.y}px`; pops.append(n); setTimeout(() => n.remove(), 1100); },
    clear() { pops.replaceChildren(); last = null; bends = 0; },
    update(state, message, urgent, at, thumb) {
      const { T } = state, share = state.air / T.airMax, mark = winchNeed(state) / T.airMax, low = state.grace !== null || state.air < winchNeed(state) + 3 && !state.home;
      ring.style.transform = `translate(${at.x}px, ${at.y}px)`;
      const calm = share > 0.995 && !state.corners; ring.setAttribute('aria-hidden', String(calm)); cls(ring, `ring${calm ? ' away' : ''}${low || state.corners > 1 ? ' bad' : state.corners ? ' warn' : ''}`);
      air.style.strokeDashoffset = AROUND * (1 - share); need.style.transform = `rotate(${mark * 360}deg)`; need.style.opacity = mark > 0.01 ? 1 : 0;
      text(airNumber, state.grace !== null ? String(Math.ceil(state.grace)) : String(Math.ceil(state.air)));
      if (state.corners) text(pinch, plural(state.corners, 'corner')); pinch.hidden = !state.corners;
      if (state.corners > bends) { pinch.classList.remove('bump'); void pinch.offsetWidth; pinch.classList.add('bump'); } bends = state.corners;
      text(goalText, money(state.banked)); text(goalOf, `of ${money(state.level.target)}`); goalFill.style.transform = `scaleX(${Math.min(1, state.banked / state.level.target)})`;
      const left = Math.max(0, T.day - state.t); text(dayText, `Daylight ${Math.ceil(left)} s`); dayFill.style.transform = `scaleX(${left / T.day})`; dayFill.parentNode.parentNode.classList.toggle('late', left < T.dayWarn);
      text(hoseText, `Hose ${Math.round(state.out)}/${state.max} m`); cls(hoseText, state.taut ? 'bad-text' : '');
      const value = bagValue(state), w = bagWeight(state); text(bagText, money(value)); text(bagNote, value ? `in the bag${w ? `, weight ${w}` : ''}` : 'Bag empty');
      if (last !== null && value > last) { bagText.classList.remove('bump'); void bagText.offsetWidth; bagText.classList.add('bump'); } last = value;
      drop.disabled = !state.bag.length;
      if (message) { text(tip, message); cls(tip, urgent ? 'tip urgent' : 'tip'); } away(tip, !message);
      stick.hidden = !thumb; if (thumb) { stick.style.transform = `translate(${thumb.from.x}px, ${thumb.from.y}px)`; const dx = thumb.now.x - thumb.from.x, dy = thumb.now.y - thumb.from.y, k = Math.min(1, 42 / (Math.hypot(dx, dy) || 1)); stick.firstChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`; }
    },
  };
}
