import test from 'node:test';
import assert from 'node:assert/strict';
import {
  layoutFor,
  poseFolder,
  restState,
  stepFolderMotion,
} from './frostedFolderMath';

test('desktop layout keeps all 4 fanned cards inside stage bounds', () => {
  const L = layoutFor(1120, 620, 4);
  assert.equal(L.compact, false);
  assert.equal(L.cards.length, 4);
  assert.ok(L.fw >= 260 && L.fh >= 350, `Expected bold notebook cover, got ${L.fw}x${L.fh}`);
  assert.ok(L.pw >= 180 && L.ph >= 245, `Expected legible video sheets, got ${L.pw}x${L.ph}`);

  for (const card of L.cards) {
    assert.ok(card.x - L.pw / 2 >= 0, 'Card left edge must stay within stage');
    assert.ok(card.x + L.pw / 2 <= L.W, 'Card right edge must stay within stage');
    assert.ok(card.y - L.ph / 2 >= 0, 'Card top edge must stay within stage');
    assert.ok(card.y + L.ph / 2 <= L.H, 'Card bottom edge must stay within stage');
  }
});

test('mobile compact layout arranges 4 sheets cleanly in a 2x2 grid inside 358x540', () => {
  const L = layoutFor(358, 540, 4);
  assert.equal(L.compact, true);
  assert.equal(L.cards.length, 4);

  // Two distinct rows on mobile
  assert.ok(L.cards[2].y > L.cards[0].y + L.ph * 0.8);
  for (const card of L.cards) {
    assert.ok(card.x - L.pw / 2 >= 0);
    assert.ok(card.x + L.pw / 2 <= L.W);
    assert.ok(card.y - L.ph / 2 >= 0);
    assert.ok(card.y + L.ph / 2 <= L.H - 24);
  }
});

test('spring physics converge cleanly from closed to open and back to closed', () => {
  const L = layoutFor(1120, 620, 4);
  const S = restState(4, false);

  const closedPose = poseFolder(L, S, 0);
  assert.equal(closedPose.front, true);
  assert.equal(closedPose.angle, 0);

  let settledOpen = false;
  for (let i = 0; i < 400; i++) {
    if (stepFolderMotion(S, true, 16)) {
      settledOpen = true;
      break;
    }
  }
  assert.equal(settledOpen, true, 'Folder should settle open within 6.4s');
  assert.equal(S.cover, 1);
  assert.equal(S.clip, 1);
  assert.deepEqual(S.prints, [1, 1, 1, 1]);

  const openPose = poseFolder(L, S, 0);
  assert.equal(openPose.front, false);
  assert.equal(openPose.angle, 180);

  let settledClosed = false;
  for (let i = 0; i < 400; i++) {
    if (stepFolderMotion(S, false, 16)) {
      settledClosed = true;
      break;
    }
  }
  assert.equal(settledClosed, true, 'Folder should settle closed within 6.4s');
  assert.equal(S.cover, 0);
  assert.equal(S.clip, 0);
  assert.deepEqual(S.prints, [0, 0, 0, 0]);
});
