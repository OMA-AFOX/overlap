// Run with: node --test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestStep, kind, midnight, wall } from './zones.js';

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
