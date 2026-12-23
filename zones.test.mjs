// Run with: node --test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CITIES } from './places.js';
import { bestStep, daylight, googleLink, invite, kind, midnight, sun, wall } from './zones.js';

test('midnight is right in winter, summer and half-hour zones', () => {
  assert.equal(new Date(midnight('2026-01-15', 'Europe/London')).toISOString(), '2026-01-15T00:00:00.000Z');
  assert.equal(new Date(midnight('2026-07-15', 'Europe/London')).toISOString(), '2026-07-14T23:00:00.000Z');
  assert.equal(new Date(midnight('2026-01-15', 'America/Sao_Paulo')).toISOString(), '2026-01-15T03:00:00.000Z');
  assert.equal(new Date(midnight('2026-01-15', 'Asia/Kolkata')).toISOString(), '2026-01-14T18:30:00.000Z');
  assert.equal(new Date(midnight('2026-01-15', 'Pacific/Auckland')).toISOString(), '2026-01-14T11:00:00.000Z');
});

test('daylight saving only in one place shifts the gap', () => {
  // The US changes its clocks on 8 March 2026, the UK on 29 March
  const gap = (date) => { const m = midnight(date, 'Europe/London') + 12 * 36e5; return wall(m, 'Europe/London').hour - wall(m, 'America/New_York').hour; };
  assert.equal(gap('2026-03-05'), 5);
  assert.equal(gap('2026-03-15'), 4);
  assert.equal(gap('2026-04-05'), 5);
});

test('the best time falls in working hours when there is an overlap', () => {
  const zones = ['Europe/London', 'America/Sao_Paulo', 'America/New_York'];
  const start = midnight('2026-01-15', zones[0]), at = start + bestStep(start, zones) * 18e5;
  for (const z of zones) assert.equal(kind(wall(at, z).hour), 'work', z);
});

test('changing someone’s hours changes the best time', () => {
  const zones = ['Europe/London', 'America/Los_Angeles'], start = midnight('2026-01-15', zones[0]);
  const at = start + bestStep(start, zones, [[12, 20], [9, 17]]) * 18e5;
  assert.equal(kind(wall(at, zones[0]).hour, [12, 20]), 'work'); assert.equal(kind(wall(at, zones[1]).hour, [9, 17]), 'work');
});

test('the sun is overhead where it should be', () => {
  const near = (a, b, d) => assert.ok(Math.abs(a - b) < d, `${a} is not near ${b}`);
  near(sun(Date.UTC(2026, 5, 21, 12)).lat, 23.4, 0.3); near(sun(Date.UTC(2026, 11, 21, 12)).lat, -23.4, 0.3); near(sun(Date.UTC(2026, 2, 20, 14, 46)).lat, 0, 0.3);
  near(sun(Date.UTC(2026, 3, 15, 12)).lng, 0, 1.5); near(sun(Date.UTC(2026, 3, 15, 18)).lng, -90, 1.5);
});

test('invites carry the right moment', () => {
  const ms = Date.UTC(2026, 0, 15, 14, 30), ics = invite(ms, 45, 'Hello, all', 'a\nb');
  assert.match(ics, /DTSTART:20260115T143000Z\r\n/); assert.match(ics, /DTEND:20260115T151500Z\r\n/); assert.match(ics, /SUMMARY:Hello\\, all\r\n/); assert.match(ics, /DESCRIPTION:a\\nb\r\n/);
  assert.ok(googleLink(ms, 45, 'x', 'y').includes('20260115T143000Z%2F20260115T151500Z'));
});

test('every city has a real time zone and place', () => {
  for (const [name, [zone, lat, lng]] of Object.entries(CITIES)) { assert.doesNotThrow(() => wall(0, zone), name); assert.ok(Math.abs(lat) <= 90 && Math.abs(lng) <= 180, name); }
  assert.ok(Math.abs(CITIES.London[1] - 51.5) < 0.2 && Math.abs(CITIES['New York'][2] + 74) < 0.2 && Math.abs(CITIES['São Paulo'][1] + 23.5) < 0.3);
});

test('sunrise and sunset are close to the almanac', () => {
  const at = (date, city) => { const [zone, lat, lng] = CITIES[city]; return daylight(midnight(date, zone), lat, lng, zone); }, near = (a, b) => assert.ok(Math.abs(a - b) < 0.12, `${a} is not near ${b}`);
  let d = at('2026-06-21', 'London'); near(d.up, 4 + 43 / 60); near(d.down, 21 + 21 / 60);
  d = at('2026-12-21', 'London'); near(d.up, 8 + 4 / 60); near(d.down, 15 + 53 / 60);
  d = at('2026-12-21', 'Sydney'); near(d.up, 5 + 41 / 60); near(d.down, 20 + 5 / 60);
  d = at('2026-12-21', 'New York'); near(d.up, 7 + 17 / 60); near(d.down, 16 + 32 / 60);
  assert.equal(daylight(midnight('2026-06-21', 'Europe/Oslo'), 78, 15, 'Europe/Oslo'), 'always'); assert.equal(daylight(midnight('2026-12-21', 'Europe/Oslo'), 78, 15, 'Europe/Oslo'), 'never');
});
