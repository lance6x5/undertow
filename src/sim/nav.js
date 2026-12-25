const KEY = (i, j) => i * 4096 + j;

/** A grid of where a body of this half-size fits. Works out each cell once. */
export function createNav(solids, w, h, cell) {
  const seen = new Map();
  return { cell, open(i, j) {
    if (Math.abs(i) > 400 || Math.abs(j) > 400) return false;
    const k = KEY(i, j), x = i * cell, y = j * cell;
    if (!seen.has(k)) seen.set(k, y < -1 && !solids.some(b => x + w > b.x0 && x - w < b.x1 && y + h > b.y0 && y - h < b.y1));
    return seen.get(k);
  } };
}

/** The shortest way from a to within `near` of b, as points, or null. Looks at `most` cells at the most. */
export function route(nav, a, b, near = 1.2, most = 9000) {
  const { cell } = nav, cost = new Map(), from = new Map(), heap = [], i0 = Math.round(a.x / cell), j0 = Math.round(a.y / cell);
  let s = null, best = Infinity;
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) { const d = Math.hypot((i0 + x) * cell - a.x, (j0 + y) * cell - a.y); if (d < best && nav.open(i0 + x, j0 + y)) { best = d; s = [i0 + x, j0 + y]; } }
  if (!s) return null;
  const rest = (i, j) => Math.hypot(i * cell - b.x, j * cell - b.y);
  const push = (i, j, c) => { heap.push([c + rest(i, j), i, j]); let n = heap.length - 1; while (n && heap[(n - 1) >> 1][0] > heap[n][0]) { const p = (n - 1) >> 1; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let n = 0; ;) { let m = n; for (const c of [2 * n + 1, 2 * n + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
  cost.set(KEY(...s), 0); push(...s, 0);
  while (heap.length && most--) {
    const [, i, j] = pop(), c = cost.get(KEY(i, j));
    if (rest(i, j) < near) { const out = []; for (let at = [i, j]; at; at = from.get(KEY(...at))) out.push({ x: at[0] * cell, y: at[1] * cell }); return out.reverse(); }
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
      if ((!x && !y) || !nav.open(i + x, j + y) || (x && y && !(nav.open(i + x, j) && nav.open(i, j + y)))) continue;
      const n = c + cell * Math.hypot(x, y), k = KEY(i + x, j + y);
      if (n < (cost.get(k) ?? Infinity) - 1e-9) { cost.set(k, n); from.set(k, [i, j]); push(i + x, j + y, n); }
    }
  }
  return null;
}

/** Whether a straight line between two points is free of solids. */
export function clear(solids, a, b) {
  return !solids.some(o => {
    let lo = 0, hi = 1;
    for (const [d, p, q] of [[b.x - a.x, o.x0 - a.x, o.x1 - a.x], [b.y - a.y, o.y0 - a.y, o.y1 - a.y]]) {
      if (Math.abs(d) < 1e-9) { if (p > 0 || q < 0) return false; continue; }
      lo = Math.max(lo, Math.min(p / d, q / d)); hi = Math.min(hi, Math.max(p / d, q / d));
    }
    return hi > lo;
  });
}
