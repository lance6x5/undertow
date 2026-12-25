/**
 * The hose: a taut line from the boat to the diver that wraps around the corners of solids.
 * `nodes[0]` is the boat. Later nodes are corners, in order. The diver is not a node.
 */
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/** Corner points a hose can catch on, just outside each solid. Seams where two solids meet are not corners. */
export function cornersOf(solids, radius) {
  const out = [], e = 0.05, solid = (x, y, not) => solids.some(o => o !== not && x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1);
  for (const b of solids) for (const [cx, sx] of [[b.x0, -1], [b.x1, 1]]) for (const [cy, sy] of [[b.y0, -1], [b.y1, 1]]) {
    if (solid(cx + sx * e, cy + sy * e, b) || solid(cx - sx * e, cy + sy * e, b) || solid(cx + sx * e, cy - sy * e, b)) continue;
    out.push({ x: cx + sx * radius, y: cy + sy * radius, sx, sy });
  }
  return out;
}

export const createHose = (x, y) => ({ nodes: [{ x, y }] });

/** Bends the line around every corner swept while its free end moves from `a` to `b`. */
function sweep(hose, corners, a, b, skip = null) {
  for (let guard = 0; guard < 24; guard++) {
    const o = hose.nodes.at(-1), turn = Math.sign(cross(o, a, b));
    if (!turn) return;
    let hit = null;
    for (const c of corners) {
      if (c === o.c || c === skip) continue;
      // Inside the triangle o, a, b, edges included. The solid must be on the inner side of the turn.
      if (cross(o, a, c) * turn < -1e-9 || cross(o, c, b) * turn <= 1e-9 || cross(a, b, c) * turn < -1e-9) continue;
      if ((c.x - o.x) * -c.sy * turn - (c.y - o.y) * -c.sx * turn <= 0) continue;
      // The first one touched is the one nearest in angle to the old line, then the nearest to the anchor.
      const d = hit ? cross(o, hit, c) * turn : -1;
      if (d < -1e-9 || (Math.abs(d) <= 1e-9 && dist(o, c) < dist(o, hit))) hit = c;
    }
    if (!hit) return;
    // Where the old line, turned as far as the corner, meets the end's path.
    const p = cross(o, hit, a), q = cross(o, hit, b), k = p === q ? 0 : p / (p - q);
    hose.nodes.push({ x: hit.x, y: hit.y, c: hit, turn });
    a = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    skip = null;
  }
}

/** Follows the diver from `a` to `b`: wraps new corners, then lets go of any that no longer bend the line. */
export function moveHose(hose, corners, a, b) {
  sweep(hose, corners, a, b);
  while (hose.nodes.length > 1) {
    const last = hose.nodes.at(-1), o = hose.nodes.at(-2);
    if (cross(o, last, b) * last.turn > 0) break;
    hose.nodes.pop();
    const k = dist(o, b) / dist(o, last), out = { x: o.x + (last.x - o.x) * k, y: o.y + (last.y - o.y) * k };
    const n = hose.nodes.length;
    sweep(hose, corners, out, b, last.c);
    if (hose.nodes.length > n) break;
  }
}

/**
 * Length in meters, and each bend with its angle in degrees, middle point and first node.
 * Points closer together than `join` that turn the same way are one bend: the end of a wall or floor is one corner to the eye.
 */
export function measure(hose, end, join) {
  const pts = [...hose.nodes, end], bends = [];
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += dist(pts[i - 1], pts[i]);
  for (let i = 1; i < hose.nodes.length; i++) {
    const [a, n, b] = pts.slice(i - 1, i + 2), last = bends.at(-1);
    const degrees = Math.abs(Math.atan2(cross(a, n, b), (n.x - a.x) * (b.x - n.x) + (n.y - a.y) * (b.y - n.y))) * 180 / Math.PI;
    if (last?.turn === n.turn && dist(pts[last.from], n) < join) { last.degrees += degrees; last.x = (pts[last.from].x + n.x) / 2; last.y = (pts[last.from].y + n.y) / 2; }
    else bends.push({ from: i, turn: n.turn, degrees, x: n.x, y: n.y });
  }
  return { length, bends };
}

/** Lays the hose again along its old line. Used when a wall or floor has gone. */
export function relay(hose, corners, end) {
  const old = [...hose.nodes, end], fresh = createHose(old[0].x, old[0].y);
  for (let i = 1; i < old.length; i++) moveHose(fresh, corners, old[i - 1], old[i]);
  hose.nodes = fresh.nodes;
}
