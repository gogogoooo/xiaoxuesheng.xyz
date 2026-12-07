import assert from 'node:assert/strict';
import test from 'node:test';
import {beamStrength, echoTimes, beamAngle} from '../lib/radio-waves.ts';

test('one antenna has equal strength in every illustrated direction', () => {
  assert.equal(beamStrength(1, 0, 45), 1);
});
test('the formation demonstration lights both sensors for one antenna and favors the center for five', () => {
  assert.equal(beamStrength(1, 0, 0), beamStrength(1, 0, 45));
  assert.equal(beamStrength(5, 0, 0), 1);
  assert.ok(beamStrength(5, 0, 45) < .1);
});
test('staggered emission swaps the stronger receiver from center to diagonal', () => {
  const phase = 180 * Math.sin(Math.PI / 4);
  assert.ok(beamStrength(5, phase, 45) > .99);
  assert.ok(beamStrength(5, phase, 0) < .1);
});
test('phase progression steers the strongest direction both ways', () => {
  for (const phase of [-120, 0, 120]) {
    const angle = beamAngle(phase);
    assert.ok(Math.abs(beamStrength(5, phase, angle) - 1) < 1e-12);
    assert.ok(beamStrength(5, phase, angle + 25) < .7);
  }
});
test('reflection starts halfway through the round trip and farther echoes take longer', () => {
  assert.deepEqual(echoTimes(240), {hit:2, returnAt:4});
  assert.deepEqual(echoTimes(360), {hit:3, returnAt:6});
});
