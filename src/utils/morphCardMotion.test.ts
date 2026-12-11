import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp01, inkCut, lead, lerp, ringOffset, seg, springStep } from './morphCardMotion';

test('morph motion easing and clamping stay within [0, 1]', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.5), 1);
  assert.equal(lerp(10, 30, 0.5), 20);
  assert.equal(seg(0.2, 0.4, 0.8), 0);
  assert.equal(seg(0.9, 0.4, 0.8), 1);
  assert.ok(Math.abs(seg(0.6, 0.4, 0.8) - 0.5) < 1e-12);
  assert.ok(lead(0.5, 3) > lead(0.5, 1.5));
});

test('critically damped spring approaches target without overshoot', () => {
  let x = 0;
  let v = 0;
  for (let i = 0; i < 180; i++) {
    [x, v] = springStep(x, v, 1, 6, 1 / 60);
    assert.ok(x <= 1.0001, `Spring overshot target: ${x}`);
  }
  assert.ok(Math.abs(x - 1) < 1e-3);
});

test('ringOffset wraps circularly across 5 Toro slides', () => {
  assert.equal(ringOffset(0, 0, 5), 0);
  assert.equal(ringOffset(4, 0, 5), -1);
  assert.equal(ringOffset(0, 4, 5), 1);
});

test('inkCut splits light and dark ink cleanly at frame bottom edge', () => {
  assert.deepEqual(inkCut(100, 40, 200), [0, 40]); // completely above edge -> all light
  assert.deepEqual(inkCut(220, 40, 200), [40, 0]); // completely below edge -> all dark
  assert.deepEqual(inkCut(185, 40, 200), [25, 15]); // crossing edge -> split cleanly
});
