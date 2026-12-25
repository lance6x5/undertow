const NS = 'http://www.w3.org/2000/svg', W = 520, H = 380, TOP = 44, BELL = 108;
const svg = (tag, attrs, ...children) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...children); return n; };

/**
 * Draws the hose of a dive to scale, from the boat to the helmet, with the walls it ran around and each corner that pinched it.
 * `hose`: { nodes, bends, p, solids, bell }. `corners`: the bends that cut air.
 */
export function hoseChart({ nodes, p, solids, bell }, corners) {
  const pts = [...nodes, p], xs = pts.map(q => q.x), ys = pts.map(q => q.y), left = Math.min(...xs), right = Math.max(...xs), low = Math.min(...ys);
  const s = Math.min(24, (W - 112) / Math.max(1, right - left), (H - BELL - 56) / Math.max(1, bell.y - low)), mid = (left + right) / 2;
  const X = x => W / 2 + (x - mid) * s, Y = y => BELL + (bell.y - y) * s, f = n => n.toFixed(1), bx = X(bell.x);
  const line = `M${f(bx)} ${TOP}L${pts.map(q => `${f(X(q.x))} ${f(Y(q.y))}`).join('L')}`, end = [f(X(p.x)), f(Y(p.y))];
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', 'aria-hidden': 'true' },
    svg('g', { class: 'walls' }, ...solids.map(b => svg('rect', { x: f(X(b.x0)), y: f(Y(b.y1)), width: f((b.x1 - b.x0) * s), height: f((b.y1 - b.y0) * s) }))),
    svg('path', { class: 'sea', d: `M0 ${TOP}${Array.from({ length: 13 }, () => 'q10 -6 20 0t20 0').join('')}` }),
    svg('path', { class: 'boat', d: `M${f(bx - 46)} ${TOP - 16}h92l-14 20h-64zM${f(bx - 14)} ${TOP - 16}v-14h24v14z` }),
    svg('path', { class: 'hose-line', d: line, pathLength: 1 }),
    svg('path', { class: 'bell', d: `M${f(bx - 13)} ${BELL + 8}v-6a13 13 0 0 1 26 0v6z` }),
    svg('g', { class: `corners${corners.length > 1 ? ' bad' : ''}` }, ...corners.map((b, i) => svg('g', { transform: `translate(${f(X(b.x))} ${f(Y(b.y))})` }, svg('circle', { r: 13 }), Object.assign(svg('text', { y: 6 }), { textContent: String(i + 1) })))),
    svg('g', { class: 'helmet', transform: `translate(${end[0]} ${end[1]})` }, svg('circle', { r: 12 }), svg('circle', { r: 5.5, class: 'glass' })));
}
