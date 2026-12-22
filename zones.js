// Time zone sums using only what the browser already knows, daylight saving included.
export const STEPS = 48; // half hours in a day

const cache = new Map();
function formatter(zone) {
  if (!cache.has(zone)) cache.set(zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
  return cache.get(zone);
}

/** What the clock on the wall says in `zone` at a moment in time */
export function wall(ms, zone) {
  const p = Object.fromEntries(formatter(zone).formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return { day: Date.UTC(p.year, p.month - 1, p.day) / 864e5, hour: p.hour + p.minute / 60 };
}

/** The moment a date begins in `zone`. `date` is YYYY-MM-DD. */
export function midnight(date, zone) {
  const target = Date.parse(`${date}T00:00:00Z`);
  let ms = target;
  for (let i = 0; i < 3; i++) { const w = wall(ms, zone); ms += target - (w.day * 864e5 + w.hour * 36e5); }
  return ms;
}

export function kind(hour) {
  if (hour >= 9 && hour < 17.5) return 'work';
  if (hour >= 7 && hour < 22) return 'edge';
  return 'night';
}

/** How uncomfortable an hour is: 0 in working hours, rising towards 3am */
export function pain(hour) {
  const k = kind(hour);
  if (k === 'work') return 0;
  const gap = Math.min(Math.abs(hour - 9), Math.abs(hour - 17.5), Math.abs(hour + 24 - 17.5), Math.abs(hour - 24 - 9));
  return k === 'edge' ? 1 + gap * 0.5 : 8 + gap;
}

/** The half hour that suits everyone best, preferring the kindest worst case */
export function bestStep(start, zones) {
  let best = 0, score = Infinity;
  for (let i = 0; i < STEPS; i++) {
    const all = zones.map((z) => pain(wall(start + i * 18e5, z).hour));
    const middle = zones.reduce((t, z) => t + Math.abs(wall(start + i * 18e5, z).hour - 13), 0) / zones.length;
    const total = Math.max(...all) * 10 + all.reduce((a, b) => a + b, 0) + middle * 0.01;
    if (total < score) { score = total; best = i; }
  }
  return best;
}
