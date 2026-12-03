import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICT_LENGTH_METERS } from './constants';
import { DISTRICTS, getDistrictConfigById, getDistrictForDistance } from './districts';

test('getDistrictForDistance cycles cleanly through Neon Core, Dockyard, Skyway Spire, and Loop 2+', () => {
  const d0 = getDistrictForDistance(0);
  assert.equal(d0.id, 'neon_core');
  assert.equal(d0.loop, 1);
  assert.equal(d0.index, 0);

  const d1 = getDistrictForDistance(DISTRICT_LENGTH_METERS);
  assert.equal(d1.id, 'dockyard');
  assert.equal(d1.loop, 1);
  assert.equal(d1.index, 1);

  const d2 = getDistrictForDistance(DISTRICT_LENGTH_METERS * 2 + 40);
  assert.equal(d2.id, 'skyway_spire');
  assert.equal(d2.loop, 1);
  assert.equal(d2.index, 2);

  const dLoop2 = getDistrictForDistance(DISTRICT_LENGTH_METERS * 3 + 10);
  assert.equal(dLoop2.id, 'neon_core');
  assert.equal(dLoop2.loop, 2);
  assert.equal(dLoop2.index, 0);
});

test('all district configurations define distinct palettes and valid spawn weights', () => {
  assert.equal(DISTRICTS.length, 3);
  const fogHexes = new Set(DISTRICTS.map((d) => d.palette.fogHex));
  assert.equal(fogHexes.size, 3);
  for (const d of DISTRICTS) {
    assert.equal(getDistrictConfigById(d.id).name, d.name);
    assert.ok(d.spawns.droneWeight > 0 && d.spawns.droneWeight < 0.5);
    assert.ok(d.spawns.laserGateWeight > 0 && d.spawns.laserGateWeight < 0.5);
    assert.ok(d.spawns.turboPadChance > 0 && d.spawns.turboPadChance < 1);
    assert.ok(d.spawns.launchRampChance > 0 && d.spawns.launchRampChance < 1);
  }
});
