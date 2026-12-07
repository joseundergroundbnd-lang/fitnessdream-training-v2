import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REFERRAL_CONVERSION_POINTS,
  buildGuestPassQrPayload,
  buildReceptionGuestPassAutoReply,
  buildReferralPointsAwardedReply,
  countGuestPassesInMonth,
  evaluateGuestPassScan,
  findMatchingReferralGuestPass,
  parseGuestPassQrPayload,
  validateGuestPassRequest,
} from './guestPassLogic';
import type { GuestPass } from '../types/gym';

test('buildGuestPassQrPayload and parseGuestPassQrPayload handle standard and HID-corrupted QR scans', () => {
  const payload = buildGuestPassQrPayload('fd-cor-482910');
  assert.equal(payload, 'FD:GUEST:FD-COR-482910');

  const parsed = parseGuestPassQrPayload(payload);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.passCode, 'FD-COR-482910');

  // Spanish HID layout turns ':' into 'Ñ' and '-' into "'"
  const corrupted = parseGuestPassQrPayload("FDÑGUESTÑFD'COR'482910");
  assert.equal(corrupted.valid, true);
  assert.equal(corrupted.passCode, 'FD-COR-482910');

  // Member QR must NOT parse as guest pass
  const memberQr = parseGuestPassQrPayload('FD:MEMBER:uid_123|FD-0001');
  assert.equal(memberQr.valid, false);
});

test('validateGuestPassRequest enforces full name, valid email, monthly limit of 2, and duplicate prevention', () => {
  const existing: GuestPass[] = [
    {
      id: 'gp-1',
      code: 'FD-COR-111111',
      guestName: 'Carlos Pérez',
      guestEmail: 'carlos@example.com',
      createdAt: 'Hoy',
      monthKey: '2026-12',
      status: 'activo',
    },
  ];

  // Missing surname
  const badName = validateGuestPassRequest({
    guestName: 'Ana',
    guestEmail: 'ana@example.com',
    existingPasses: existing,
    monthKey: '2026-12',
  });
  assert.equal(badName.ok, false);

  // Invalid email
  const badEmail = validateGuestPassRequest({
    guestName: 'Ana Gómez',
    guestEmail: 'no-es-correo',
    existingPasses: existing,
    monthKey: '2026-12',
  });
  assert.equal(badEmail.ok, false);

  // Duplicate active email same month
  const dup = validateGuestPassRequest({
    guestName: 'Carlos Pérez',
    guestEmail: 'CARLOS@example.com',
    existingPasses: existing,
    monthKey: '2026-12',
  });
  assert.equal(dup.ok, false);

  // Valid second pass
  const okSecond = validateGuestPassRequest({
    guestName: 'Ana Gómez Ruiz',
    guestEmail: 'Ana.Gomez@Example.com',
    existingPasses: existing,
    monthKey: '2026-12',
  });
  assert.equal(okSecond.ok, true);
  assert.equal(okSecond.cleanGuestEmail, 'ana.gomez@example.com');

  // Exceeds 2/month limit
  const twoPasses: GuestPass[] = [
    ...existing,
    {
      id: 'gp-2',
      code: 'FD-COR-222222',
      guestName: 'Ana Gómez Ruiz',
      guestEmail: 'ana.gomez@example.com',
      createdAt: 'Hoy',
      monthKey: '2026-12',
      status: 'usado',
    },
  ];
  assert.equal(countGuestPassesInMonth(twoPasses, '2026-12'), 2);
  const third = validateGuestPassRequest({
    guestName: 'Luis Torres',
    guestEmail: 'luis@example.com',
    existingPasses: twoPasses,
    monthKey: '2026-12',
  });
  assert.equal(third.ok, false);
});

test('evaluateGuestPassScan strictly allows 1 single entry and blocks subsequent scans', () => {
  const activePass: GuestPass = {
    id: 'gp-1',
    code: 'FD-COR-999111',
    guestName: 'Laura Martín',
    guestEmail: 'laura@example.com',
    inviterName: 'José Martínez',
    createdAt: 'Hoy',
    status: 'activo',
  };

  const firstScan = evaluateGuestPassScan(activePass);
  assert.equal(firstScan.allowed, true);
  assert.equal(firstScan.nextStatus, 'usado');

  const secondScan = evaluateGuestPassScan({ ...activePass, status: 'usado' });
  assert.equal(secondScan.allowed, false);

  const convertedScan = evaluateGuestPassScan({ ...activePass, status: 'convertido' });
  assert.equal(convertedScan.allowed, false);
});

test('findMatchingReferralGuestPass matches unconverted pass by email or full name and skips awarded passes', () => {
  const passes: GuestPass[] = [
    {
      id: 'gp-awarded',
      code: 'FD-COR-100001',
      guestName: 'Pedro Ruiz',
      guestEmail: 'pedro@example.com',
      createdAt: 'Ayer',
      status: 'convertido',
      pointsAwarded: true,
    },
    {
      id: 'gp-used',
      code: 'FD-COR-100002',
      guestName: 'María López García',
      guestEmail: 'maria.lopez@gmail.com',
      inviterUid: 'uid_jose',
      inviterName: 'José Martínez',
      createdAt: 'Hoy',
      status: 'usado',
      pointsAwarded: false,
    },
  ];

  const byEmail = findMatchingReferralGuestPass(passes, {
    email: 'MARIA.LOPEZ@gmail.com',
    name: 'Otra Cosa',
  });
  assert.equal(byEmail?.id, 'gp-used');

  const byName = findMatchingReferralGuestPass(passes, {
    email: 'nuevo@gmail.com',
    name: 'Maria Lopez Garcia',
  });
  assert.equal(byName?.id, 'gp-used');

  const alreadyAwarded = findMatchingReferralGuestPass(passes, {
    email: 'pedro@example.com',
    name: 'Pedro Ruiz',
  });
  assert.equal(alreadyAwarded, null);
});

test('automatic reception replies include thank-you message, pass code, email, and referral points', () => {
  const reply = buildReceptionGuestPassAutoReply({
    memberName: 'José Martínez Cervera',
    guestName: 'María López García',
    guestEmail: 'maria@gmail.com',
    passCode: 'FD-COR-551122',
  });
  assert.match(reply, /José/);
  assert.match(reply, /FD-COR-551122/);
  assert.match(reply, /maria@gmail\.com/);
  assert.match(reply, new RegExp(`\\+${REFERRAL_CONVERSION_POINTS}`));

  const rewardMsg = buildReferralPointsAwardedReply({
    memberName: 'José Martínez Cervera',
    guestName: 'María López García',
  });
  assert.match(rewardMsg, /María López García/);
  assert.match(rewardMsg, new RegExp(`\\+${REFERRAL_CONVERSION_POINTS}`));
});
