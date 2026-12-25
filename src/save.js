const KEY = 'undertow', START = { money: 0, hose: 0, dive: 0, reached: 0, read: [], volume: 0.7, muted: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;

/** Money, gear, the furthest dive, which stories you have read, and settings. Bad or blocked storage falls back to a fresh start. */
export function createSave(dives, hoses) {
  let data = { ...START, read: [] }, kept = true;
  try {
    const old = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
    if (whole(old.money, 1e9)) data.money = old.money;
    if (whole(old.hose, hoses - 1)) data.hose = old.hose;
    if (whole(old.reached, dives - 1)) data.reached = old.reached;
    if (Array.isArray(old.read)) data.read = old.read.filter(n => typeof n === 'string').slice(0, 99);
    if (whole(old.dive, data.reached)) data.dive = old.dive;
    if (old.volume >= 0 && old.volume <= 1) data.volume = old.volume;
    if (typeof old.muted === 'boolean') data.muted = old.muted;
    if (typeof old.calm === 'boolean') data.calm = old.calm;
  } catch { kept = false; }
  // `locked` keeps a test link such as ?dive=3 from changing what is saved.
  let locked = false;
  return { data, lock() { locked = true; }, get kept() { return kept; }, write() { if (locked) return; try { localStorage.setItem(KEY, JSON.stringify(data)); kept = true; } catch { kept = false; } } };
}
