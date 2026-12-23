import { makeGlobe } from './globe.js';
import { CITIES } from './places.js';
import { OFFICE, STEPS, bestStep, daylight, googleLink, invite, kind, midnight, sun, wall } from './zones.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text != null) n.textContent = text; return n; };
$('cities').append(...Object.keys(CITIES).map((c) => new Option(c)));

const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const lookup = (text) => { const q = plain(text); if (!q) return null; const names = Object.keys(CITIES); return names.find((c) => plain(c) === q) ?? names.find((c) => plain(c).startsWith(q)) ?? null; };
const localISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const clock = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const dayName = (day) => new Date(day * 864e5).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const names = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]);

// ---------- everything is kept in the address, so a link shares it ----------
const link = new URLSearchParams(location.hash.slice(1)), given = (link.get('h') || '').split(',');
const s = {
  people: (link.get('c') || '').split(',').map((text, i) => { const city = lookup(text), [a, b] = (given[i] || '').split('-').map(Number); return city && { city, hours: a >= 0 && b <= 24 && a < b ? [a, b] : [...OFFICE] }; }).filter(Boolean),
  date: /^\d{4}-\d\d-\d\d$/.test(link.get('d') || '') && !Number.isNaN(Date.parse(link.get('d'))) ? link.get('d') : localISO(),
  step: link.has('t') ? Math.min(STEPS - 1, Math.max(0, Math.round(Number(link.get('t'))) || 0)) : null, open: null,
};
s.people = s.people.filter((p, i) => s.people.findIndex((q) => q.city === p.city) === i);
if (!s.people.length) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, all = Object.keys(CITIES), here = plain(zone.split('/').pop().replaceAll('_', ' '));
  const mine = all.find((c) => CITIES[c][0] === zone && plain(c) === here) ?? all.find((c) => CITIES[c][0] === zone);
  s.people = [...new Set([mine, 'London', 'New York', 'Singapore'].filter(Boolean))].slice(0, 4).map((city) => ({ city, hours: [...OFFICE] }));
}

const zones = () => s.people.map((p) => CITIES[p.city][0]), hours = () => s.people.map((p) => p.hours);
const start = () => midnight(s.date, zones()[0]), moment = () => start() + s.step * 18e5;

let globe = null;
try { globe = makeGlobe($('globe'), $('tags')); } catch (e) { console.error(e); document.body.classList.add('flat'); }

function rows() {
  const from = start();
  $('rows').replaceChildren(...s.people.map((p, i) => {
    const row = el('div', 'row'), head = el('div', 'head'), name = el('b', '', p.city), time = el('span', 'time'), set = el('button', 'set', `Works ${clock(p.hours[0])} to ${clock(p.hours[1])}`), drop = el('button', 'x', '×');
    set.type = drop.type = 'button'; set.setAttribute('aria-expanded', s.open === p.city); drop.setAttribute('aria-label', `Remove ${p.city}`); drop.hidden = s.people.length < 2;
    set.addEventListener('click', () => { s.open = s.open === p.city ? null : p.city; rows(); times(); });
    drop.addEventListener('click', () => { s.people.splice(i, 1); all(); });
    const [zone, lat, lng] = CITIES[p.city], sunny = daylight(midnight(new Date(wall(from + 12 * 36e5, zone).day * 864e5).toISOString().slice(0, 10), zone), lat, lng, zone);
    const day = el('span', 'sun', sunny === 'never' ? 'No daylight' : sunny === 'always' ? 'Light all day' : `Light ${clock(sunny.up)} to ${clock(sunny.down)}`);
    head.append(name, time, day, set, drop); row.append(head);
    if (s.open === p.city) {
      const box = el('div', 'hours'), pick = (n, label) => { const l = el('label', '', `${label} `), sel = el('select'); for (let h = n ? p.hours[0] + 0.5 : 0; n ? h <= 24 : h < p.hours[1]; h += 0.5) sel.append(new Option(clock(h), h, false, h === p.hours[n])); sel.addEventListener('change', () => { p.hours[n] = Number(sel.value); rows(); times(); }); l.append(sel); return l; };
      box.append(pick(0, 'Starts'), pick(1, 'Finishes'), day.cloneNode(true)); row.append(box);
    }
    const strip = el('div', 'strip');
    for (let n = 0; n < STEPS; n++) { const { hour } = wall(from + n * 18e5, zones()[i]), c = el('i', kind(hour, p.hours) + (hour < 0.5 ? ' newday' : '')); if (hour % 3 === 0) c.textContent = hour; strip.append(c); }
    row.append(strip); return row;
  }));
}

/** What everyone else is up to, across every city in the list */
function world(at) {
  const all = Object.values(CITIES), n = { night: 0, work: 0, other: 0 }; for (const [zone] of all) { const { hour, day } = clocks.get(zone) ?? clocks.set(zone, wall(at, zone)).get(zone); n[hour < 6 || hour >= 23 ? 'night' : hour >= 9 && hour < 17.5 && (day + 3) % 7 < 5 ? 'work' : 'other'] += 1; }
  clocks.clear(); const share = (k) => Math.round((n[k] / all.length) * 100); return `Across ${all.length} cities, ${share('night')}% are asleep and ${share('work')}% are at work.`;
}
const clocks = new Map();

const listing = () => { const at = moment(); return s.people.map((p) => { const w = wall(at, CITIES[p.city][0]); return `${p.city}: ${dayName(w.day)}, ${clock(w.hour)}`; }).join('\n'); };

function times() {
  const at = moment(), list = zones().map((z) => wall(at, z)), base = list[0].day, kinds = list.map((w, i) => kind(w.hour, s.people[i].hours));
  $('slider').value = s.step; $('grid').style.setProperty('--at', (s.step + 0.5) / STEPS);
  document.querySelectorAll('.time').forEach((n, i) => { const shift = list[i].day - base; n.textContent = clock(list[i].hour) + (shift ? ` ${shift > 0 ? 'next day' : 'day before'}` : ''); n.className = `time ${kinds[i]}`; });
  const asleep = s.people.filter((_, i) => kinds[i] === 'night').map((p) => p.city), edge = s.people.filter((_, i) => kinds[i] === 'edge').map((p) => p.city);
  $('summary').textContent = asleep.length ? `${names(asleep)} would be asleep.` : edge.length ? `Early or late for ${names(edge)}.` : 'Everyone’s at work. Book it.';
  $('slider').setAttribute('aria-valuetext', s.people.map((p, i) => `${p.city} ${clock(list[i].hour)}`).join(', '));
  $('world').textContent = world(at);
  globe?.setTime(sun(at), kinds, list.map((w) => clock(w.hour)));
  const custom = s.people.some((p) => p.hours.join() !== OFFICE.join());
  history.replaceState(null, '', `#${new URLSearchParams({ c: s.people.map((p) => p.city).join(','), d: s.date, t: s.step, ...(custom ? { h: s.people.map((p) => p.hours.join('-')).join(',') } : {}) })}`);
  $('google').href = googleLink(at, Number($('length').value), 'Meeting', listing());
}

function all() {
  $('date').value = s.date; globe?.setCities(s.people.map((p) => ({ name: p.city, lat: CITIES[p.city][1], lng: CITIES[p.city][2] })));
  if (s.step == null) s.step = bestStep(start(), zones(), hours());
  rows(); times();
}

// Slides smoothly to a new time, so you can watch the daylight move
let slide = 0;
function glide(to) { cancelAnimationFrame(slide); const go = () => { if (s.step === to) return; s.step += Math.sign(to - s.step) * Math.max(1, Math.round(Math.abs(to - s.step) / 6)); times(); slide = requestAnimationFrame(go); }; go(); }

$('slider').addEventListener('input', (e) => { cancelAnimationFrame(slide); s.step = Number(e.target.value); times(); });
$('date').addEventListener('change', (e) => { if (e.target.value) { s.date = e.target.value; all(); } });
$('best').addEventListener('click', () => glide(bestStep(start(), zones(), hours())));
$('length').addEventListener('change', times);
$('now').addEventListener('click', () => { s.date = new Date(wall(Date.now(), zones()[0]).day * 864e5).toISOString().slice(0, 10); $('date').value = s.date; rows(); times(); glide(Math.min(STEPS - 1, Math.floor((Date.now() - start()) / 18e5))); });

// The strips themselves can be dragged too
let sweeping = false;
const sweep = (e) => { const r = $('rows').getBoundingClientRect(); cancelAnimationFrame(slide); s.step = Math.min(STEPS - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * STEPS))); times(); };
$('rows').addEventListener('pointerdown', (e) => { if (e.target.closest('.strip')) { sweeping = true; $('rows').setPointerCapture(e.pointerId); sweep(e); } });
$('rows').addEventListener('pointermove', (e) => { if (sweeping) sweep(e); });
for (const t of ['pointerup', 'pointercancel']) $('rows').addEventListener(t, () => { sweeping = false; });

const flash = (b, text) => { const was = b.dataset.was ??= b.textContent; b.textContent = text; setTimeout(() => { b.textContent = was; }, 1600); };
const copy = async (b, text) => { try { await navigator.clipboard.writeText(text); flash(b, 'Copied'); } catch { prompt('Copy this:', text); } };
$('copy').addEventListener('click', (e) => copy(e.currentTarget, listing()));
$('share').addEventListener('click', (e) => copy(e.currentTarget, location.href));
$('ics').addEventListener('click', () => { const a = el('a'), url = URL.createObjectURL(new Blob([invite(moment(), Number($('length').value), 'Meeting', listing())], { type: 'text/calendar' })); a.href = url; a.download = 'meeting.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); });
$('add').addEventListener('submit', (e) => {
  e.preventDefault(); const city = lookup($('city').value), there = s.people.some((p) => p.city === city);
  $('msg').textContent = !city ? 'I don’t know that one. Try the nearest big city.' : there ? `${city} is already there.` : s.people.length > 7 ? 'Eight cities is the most that fits.' : '';
  if ($('msg').textContent) return;
  s.people.push({ city, hours: [...OFFICE] }); $('city').value = ''; all();
});
all();
