import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Resort } from '../src/lib/types.ts';

const all = JSON.parse(readFileSync(new URL('../src/data/resorts.json', import.meta.url), 'utf8')) as Resort[];
const active = all.filter((r) => r.active);

test('every resort on the site has price, parking and ski pass facts', () => {
  for (const r of active) {
    assert.ok(r.passes, `${r.id}: passes missing`);
    const ticket = r.dayTicket;
    assert.ok(ticket && ticket.min > 20 && ticket.min < 150, `${r.id}: day ticket price missing`);
    assert.ok(ticket.max === null || ticket.max >= ticket.min, `${r.id}: highest price is below the lowest`);
    assert.ok(r.parking && r.parking.lots.length > 0, `${r.id}: parking missing`);
    assert.match(r.parking.checked, /^\d{4}-\d{2}-\d{2}$/);
    for (const lot of r.parking.lots) {
      assert.ok(lot.url.startsWith('https://'), `${r.id}: ${lot.name} needs a source`);
      if (!lot.geo) continue;
      // Catches mixed-up or mistyped positions: a car park is never far from its resort.
      const km = Math.hypot((lot.geo[0] - r.base.lat) * 111, (lot.geo[1] - r.base.lon) * 77);
      assert.ok(km < 12, `${r.id}: ${lot.name} is ${km.toFixed(0)} km away`);
    }
  }
});
test('Snowpass Valais is never shown for resorts in Vaud', () => {
  for (const r of active.filter((x) => x.region === 'vaud')) assert.ok(!r.passes!.includes('snowpass'), r.id);
});
