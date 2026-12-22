import { STEPS, bestStep, kind, midnight, wall } from './zones.js';

const $ = (id) => document.getElementById(id);
// Names people type that aren't how time zones are listed
const EXTRA = {
  'San Francisco': 'America/Los_Angeles', 'Los Angeles': 'America/Los_Angeles', Seattle: 'America/Los_Angeles', Austin: 'America/Chicago', Miami: 'America/New_York', Boston: 'America/New_York', 'Washington DC': 'America/New_York', Montreal: 'America/Toronto',
  Lagos: 'Africa/Lagos', 'Cape Town': 'Africa/Johannesburg', Munich: 'Europe/Berlin', Barcelona: 'Europe/Madrid', Milan: 'Europe/Rome', Edinburgh: 'Europe/London', Manchester: 'Europe/London', Geneva: 'Europe/Zurich', 'São Paulo': 'America/Sao_Paulo', 'Rio de Janeiro': 'America/Sao_Paulo',
  Mumbai: 'Asia/Kolkata', Delhi: 'Asia/Kolkata', Bangalore: 'Asia/Kolkata', Beijing: 'Asia/Shanghai', Bali: 'Asia/Makassar', 'Abu Dhabi': 'Asia/Dubai', Osaka: 'Asia/Tokyo', Hanoi: 'Asia/Bangkok', Canberra: 'Australia/Sydney', Reykjavik: 'Atlantic/Reykjavik', Wellington: 'Pacific/Auckland',
};
const zoneNames = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['Europe/London', 'America/New_York', 'Asia/Tokyo', 'Asia/Singapore', 'Australia/Sydney', 'Europe/Paris', 'Asia/Dubai'];
const CITIES = { ...Object.fromEntries(zoneNames.filter((z) => z.includes('/') && !z.startsWith('Etc')).map((z) => [z.split('/').pop().replaceAll('_', ' '), z])), ...EXTRA };
delete CITIES['Sao Paulo'];
$('cities').append(...Object.keys(CITIES).sort((a, b) => a.localeCompare(b)).map((c) => new Option(c)));

const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const lookup = (text) => { const q = plain(text); if (!q) return null; const names = Object.keys(CITIES); return names.find((c) => plain(c) === q) ?? names.find((c) => plain(c).startsWith(q)) ?? null; };

const localISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const link = new URLSearchParams(location.hash.slice(1));
const s = {
  cities: (link.get('c') || '').split(',').map(lookup).filter(Boolean),
  date: /^\d{4}-\d\d-\d\d$/.test(link.get('d') || '') && !Number.isNaN(Date.parse(link.get('d'))) ? link.get('d') : localISO(),
  step: link.has('t') ? Math.min(STEPS - 1, Math.max(0, Number(link.get('t')) || 0)) : null,
};
s.cities = [...new Set(s.cities)];
if (!s.cities.length) {
  const mine = Object.keys(CITIES).find((c) => CITIES[c] === Intl.DateTimeFormat().resolvedOptions().timeZone);
  s.cities = [...new Set([mine, 'London', 'New York', 'Singapore'].filter(Boolean))].slice(0, 4);
}

const zones = () => s.cities.map((c) => CITIES[c]);
const start = () => midnight(s.date, zones()[0]);
const clock = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const dayName = (day) => new Date(day * 864e5).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

function rows() {
  const from = start();
  $('rows').replaceChildren(...s.cities.map((city, i) => {
    const row = document.createElement('div'); row.className = 'row';
    const head = document.createElement('div'); head.className = 'head';
    const name = document.createElement('b'); name.textContent = city;
    const time = document.createElement('span'); time.className = 'time';
    const drop = document.createElement('button'); drop.type = 'button'; drop.className = 'x'; drop.textContent = '×'; drop.setAttribute('aria-label', `Remove ${city}`);
    drop.hidden = s.cities.length < 2;
    drop.addEventListener('click', () => { s.cities.splice(i, 1); all(); });
    head.append(name, time, drop);
    const strip = document.createElement('div'); strip.className = 'strip';
    for (let n = 0; n < STEPS; n++) {
      const { hour } = wall(from + n * 18e5, zones()[i]), c = document.createElement('i');
      c.className = kind(hour) + (hour < 0.5 ? ' newday' : '');
      if (hour % 3 === 0) c.textContent = hour;
      strip.append(c);
    }
    row.append(head, strip); return row;
  }));
}

function times() {
  const at = start() + s.step * 18e5, list = zones().map((z) => wall(at, z)), base = list[0].day;
  $('slider').value = s.step;
  $('grid').style.setProperty('--at', (s.step + 0.5) / STEPS);
  document.querySelectorAll('.time').forEach((n, i) => {
    const shift = list[i].day - base;
    n.textContent = clock(list[i].hour) + (shift ? ` ${shift > 0 ? '+' : '−'}${Math.abs(shift)} day` : '');
    n.className = `time ${kind(list[i].hour)}`;
  });
  const kinds = list.map((w) => kind(w.hour)), asleep = s.cities.filter((_, i) => kinds[i] === 'night'), edge = s.cities.filter((_, i) => kinds[i] === 'edge');
  const names = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]);
  $('summary').textContent = asleep.length ? `${names(asleep)} would be asleep.` : edge.length ? `Early or late for ${names(edge)}.` : 'Everyone’s at work. Book it.';
  $('slider').setAttribute('aria-valuetext', s.cities.map((c, i) => `${c} ${clock(list[i].hour)}`).join(', '));
  history.replaceState(null, '', `#${new URLSearchParams({ c: s.cities.join(','), d: s.date, t: s.step })}`);
  return s.cities.map((c, i) => `${c}: ${dayName(list[i].day)}, ${clock(list[i].hour)}`).join('\n');
}

function all() { $('date').value = s.date; if (s.step == null) s.step = bestStep(start(), zones()); rows(); times(); }

$('slider').addEventListener('input', (e) => { s.step = Number(e.target.value); times(); });
$('date').addEventListener('change', (e) => { if (e.target.value) { s.date = e.target.value; all(); } });
$('best').addEventListener('click', () => { s.step = bestStep(start(), zones()); times(); });
$('copy').addEventListener('click', async (e) => {
  const text = times();
  try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { prompt('Copy these times:', text); }
  setTimeout(() => { e.target.textContent = 'Copy times'; }, 1600);
});
$('add').addEventListener('submit', (e) => {
  e.preventDefault();
  const city = lookup($('city').value);
  $('msg').textContent = !city ? 'I don’t know that one. Try the nearest big city.' : s.cities.includes(city) ? `${city} is already there.` : '';
  if (!city || s.cities.includes(city)) return;
  s.cities.push(city); $('city').value = ''; all();
});
all();
