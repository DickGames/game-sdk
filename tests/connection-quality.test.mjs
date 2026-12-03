import test from 'node:test';
import assert from 'node:assert/strict';
import { quality } from '../sdk/connection-quality.js';
test('the same RTT has different consequences for rallies, timers and turns', () => {
  assert.deepEqual(
    ['realtime', 'timed', 'turn'].map((p) => quality(p, [310, 300, 320]).level),
    [1, 2, 3],
  );
  assert.equal(quality('realtime', [30, 35, 37]).level, 3);
  assert.equal(quality('turn', [1300, 1500]).level, 1);
});
test('ignore isolated latency spikes, downgrade repeated spikes and expire stale readings', () => {
  assert.equal(quality('realtime', [30, 40, 450, 35]).level, 3);
  assert.equal(quality('realtime', [30, 40, 450, 35, 400]).level, 2);
  assert.equal(quality('turn', [35, null]).level, 2);
  assert.equal(quality('turn', [35, null, null]).level, 0);
});
