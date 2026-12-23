// Time zone sums using only what the browser already knows, daylight saving included.
export const STEPS = 48; // half hours in a day
export const OFFICE = [9, 17.5]; // usual working hours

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

/** 'work' in working hours, 'edge' from two hours before until four and a half after, otherwise 'night' */
export function kind(hour, [from, to] = OFFICE) {
  if (hour >= from && hour < to) return 'work';
  if (hour >= from - 2 && hour < to + 4.5) return 'edge';
  return 'night';
}

/** How uncomfortable an hour is: 0 in working hours, rising towards the middle of the night */
export function pain(hour, hours = OFFICE) {
  const k = kind(hour, hours), [from, to] = hours;
  if (k === 'work') return 0;
  const gap = Math.min(Math.abs(hour - from), Math.abs(hour - to), Math.abs(hour + 24 - to), Math.abs(hour - 24 - from));
  return k === 'edge' ? 1 + gap * 0.5 : 8 + gap;
}

/** The half hour that suits everyone best, preferring the kindest worst case. `hours` lines up with `zones`. */
export function bestStep(start, zones, hours = []) {
  let best = 0, score = Infinity;
  for (let i = 0; i < STEPS; i++) {
    const at = zones.map((z) => wall(start + i * 18e5, z).hour), all = at.map((h, n) => pain(h, hours[n]));
    const middle = at.reduce((t, h, n) => t + Math.abs(h - ((hours[n] ?? OFFICE)[0] + (hours[n] ?? OFFICE)[1]) / 2), 0) / zones.length;
    const total = Math.max(...all) * 10 + all.reduce((a, b) => a + b, 0) + middle * 0.01;
    if (total < score) { score = total; best = i; }
  }
  return best;
}

/** Where the sun is directly overhead, in degrees. Good to about a degree, which is plenty for a picture. */
export function sun(ms) {
  const day = ms / 864e5 + 2440587.5 - 2451545, g = ((357.529 + 0.98560028 * day) * Math.PI) / 180, q = 280.459 + 0.98564736 * day;
  const long = ((q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * Math.PI) / 180, tilt = (23.439 * Math.PI) / 180;
  const lat = Math.asin(Math.sin(tilt) * Math.sin(long)), right = Math.atan2(Math.cos(tilt) * Math.sin(long), Math.cos(long));
  const spin = 280.46062 + 360.98564737 * day, lng = ((((right * 180) / Math.PI - spin) % 360) + 540) % 360 - 180;
  return { lat: (lat * 180) / Math.PI, lng };
}

/** When the sun rises and sets on the day that begins at `start`, as hours on the local clock. Good to a few minutes. */
export function daylight(start, lat, lng, zone) {
  const middle = start + 12 * 36e5, turn = (((sun(middle).lng - lng + 540) % 360) - 180) / 360, noon = middle + turn * 864e5, tilt = (sun(noon).lat * Math.PI) / 180, l = (lat * Math.PI) / 180;
  const reach = (Math.sin(-0.0145) - Math.sin(l) * Math.sin(tilt)) / (Math.cos(l) * Math.cos(tilt)); // the edge of the sun shows a little before its middle does
  if (reach >= 1) return 'never'; if (reach <= -1) return 'always';
  const half = (Math.acos(reach) / (2 * Math.PI)) * 864e5; return { up: wall(noon - half, zone).hour, down: wall(noon + half, zone).hour };
}

const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
const tidy = (t) => t.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

/** A calendar invite that any calendar app can open */
export function invite(ms, minutes, title, notes) {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Overlap//EN', 'BEGIN:VEVENT', `UID:${stamp(ms)}-${Math.random().toString(36).slice(2)}@overlap`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(ms)}`, `DTEND:${stamp(ms + minutes * 6e4)}`, `SUMMARY:${tidy(title)}`, `DESCRIPTION:${tidy(notes)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
export function googleLink(ms, minutes, title, notes) {
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${stamp(ms)}/${stamp(ms + minutes * 6e4)}`, details: notes })}`;
}
