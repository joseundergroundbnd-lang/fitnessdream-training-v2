import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMobilePhotoCaptureUrl,
  generatePhotoCaptureSessionId,
  getMemberInitials,
  isValidAvatarDataUrl,
  parseMobilePhotoCaptureParams,
} from './photoUtils.ts';

test('getMemberInitials returns two uppercase letters for full names', () => {
  assert.equal(getMemberInitials('Jose Hernandez'), 'JH');
  assert.equal(getMemberInitials('Nieve Martinez'), 'NM');
  assert.equal(getMemberInitials('Joel'), 'JO');
  assert.equal(getMemberInitials('   '), 'FD');
});

test('buildMobilePhotoCaptureUrl and parseMobilePhotoCaptureParams round-trip cleanly', () => {
  const sessionId = generatePhotoCaptureSessionId();
  assert.match(sessionId, /^foto_\d+_[a-z0-9]+$/);

  const url = buildMobilePhotoCaptureUrl(
    'https://fitnessdream-training.vercel.app/',
    sessionId,
    'Jose Cervera'
  );
  assert.ok(url.startsWith('https://fitnessdream-training.vercel.app/?'));
  const query = url.slice(url.indexOf('?'));
  const parsed = parseMobilePhotoCaptureParams(query);
  assert.equal(parsed.isPhotoMode, true);
  assert.equal(parsed.sessionId, sessionId);
  assert.equal(parsed.memberName, 'Jose Cervera');
});

test('parseMobilePhotoCaptureParams returns false for normal routes', () => {
  const parsed = parseMobilePhotoCaptureParams('?mode=direccion');
  assert.equal(parsed.isPhotoMode, false);
  assert.equal(parsed.sessionId, null);
});

test('isValidAvatarDataUrl validates image data URLs and rejects oversized or invalid strings', () => {
  assert.equal(isValidAvatarDataUrl('data:image/jpeg;base64,/9j/4AAQ'), true);
  assert.equal(isValidAvatarDataUrl('/assets/avatar.jpg'), true);
  assert.equal(isValidAvatarDataUrl('javascript:alert(1)'), false);
  assert.equal(isValidAvatarDataUrl(''), false);
  assert.equal(isValidAvatarDataUrl(`data:image/jpeg;base64,${'A'.repeat(130000)}`), false);
});
