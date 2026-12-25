const NS = 'http://www.w3.org/2000/svg', TURN = Math.PI * 1.5;
const svg = (tag, attrs, ...children) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...children); return n; };

/** The pump wheel: turn it by hand to set the volume. A hidden slider does the same for keys and screen readers. `change` gets 0 to 1. */
export function pumpWheel(value, change) {
  const ticks = Array.from({ length: 11 }, (_, i) => svg('line', { x1: 80, x2: 80, y1: 4, y2: 13, transform: `rotate(${i * 27 - 135} 80 80)` }));
  const spokes = Array.from({ length: 5 }, (_, i) => svg('line', { x1: 80, y1: 80, x2: 80, y2: 30, transform: `rotate(${i * 72} 80 80)` }));
  const turning = svg('g', { class: 'turning' }, svg('circle', { cx: 80, cy: 80, r: 50, class: 'rim' }), svg('g', { class: 'spokes' }, ...spokes), svg('circle', { cx: 80, cy: 80, r: 13, class: 'hub' }), svg('circle', { cx: 80, cy: 30, r: 10, class: 'grip' }));
  const range = Object.assign(document.createElement('input'), { type: 'range', id: 'volume', min: 0, max: 100, step: 5, value: Math.round(value * 100), oninput: e => set(e.target.value / 100) });
  const node = document.createElement('div'); node.className = 'wheel'; node.append(range, svg('svg', { viewBox: '0 0 160 160', 'aria-hidden': 'true' }, svg('g', { class: 'ticks' }, ...ticks), turning));
  let now = value, last = null;
  function show() { turning.style.transform = `rotate(${now * 270 - 135}deg)`; ticks.forEach((t, i) => t.classList.toggle('lit', i > 0 && i / 10 <= now + 0.001)); range.value = Math.round(now * 100); }
  function set(v) { now = Math.max(0, Math.min(1, v)); show(); change(now); }
  const angle = e => { const r = node.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  node.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); node.setPointerCapture(e.pointerId); last = angle(e); range.focus({ preventScroll: true }); });
  node.addEventListener('pointermove', e => { if (last === null) return; const a = angle(e), d = Math.atan2(Math.sin(a - last), Math.cos(a - last)); last = a; set(now + d / TURN); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(type, () => { last = null; });
  show();
  return { node, set: v => set(v), get value() { return now; } };
}
