import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOCKER_PRICE_EUR,
  TOTAL_GYM_LOCKERS,
  buildFullLockerBoard,
  canRentLocker,
  findMemberRentedLockers,
  formatLockerId,
  formatLockerLabel,
  formatLockerMemberNumberShort,
  getLockerAvailabilityStats,
  getLockerZone,
  normalizeMemberEmailKey,
  resolveLockerMemberNumber,
} from './lockerLogic';
import type { GymLocker } from '../types/gym';

test('buildFullLockerBoard always generates 50 numbered lockers, 5€ default price, and chicos (1-25) / chicas (26-50) zones', () => {
  const stored: GymLocker[] = [
    {
      lockerId: 'taquilla_01',
      lockerNumber: 1,
      status: 'alquilada',
      memberId: 'uid_jose',
      memberCode: 'FD-0001',
      memberName: 'José Martínez Cervera',
      monthlyPriceEur: 5,
      billingMonthKey: '2026-12',
    },
    {
      lockerId: 'taquilla_26',
      lockerNumber: 26,
      status: 'alquilada',
      memberId: 'uid_ana',
      memberCode: 'FD-0002',
      memberName: 'Ana Pérez',
      monthlyPriceEur: 5,
      billingMonthKey: '2026-12',
    },
  ];

  const board = buildFullLockerBoard(stored);
  assert.equal(DEFAULT_LOCKER_PRICE_EUR, 5);
  assert.equal(getLockerZone(1), 'chicos');
  assert.equal(getLockerZone(25), 'chicos');
  assert.equal(getLockerZone(26), 'chicas');
  assert.equal(getLockerZone(50), 'chicas');
  assert.equal(board.length, TOTAL_GYM_LOCKERS);
  assert.equal(board[0].lockerId, formatLockerId(1));
  assert.equal(board[49].lockerId, 'taquilla_50');
  assert.equal(formatLockerLabel(7), 'Taquilla #07');

  const stats = getLockerAvailabilityStats(board);
  assert.equal(stats.total, 50);
  assert.equal(stats.rentedCount, 2);
  assert.equal(stats.availableCount, 48);
  assert.equal(stats.boysAvailableCount, 24);
  assert.equal(stats.boysRentedCount, 1);
  assert.equal(stats.girlsAvailableCount, 24);
  assert.equal(stats.girlsRentedCount, 1);
  assert.equal(stats.isSoldOut, false);
  assert.equal(stats.firstAvailableNumber, 2);
  assert.equal(board[1].monthlyPriceEur, 5);
});

test('canRentLocker automatically blocks new sales at 50/50 and allows re-selling once a locker is released', () => {
  const allFiftyRented: GymLocker[] = Array.from({ length: 50 }, (_, idx) => ({
    lockerId: formatLockerId(idx + 1),
    lockerNumber: idx + 1,
    status: 'alquilada',
    memberId: `member_${idx + 1}`,
    memberName: `Socio ${idx + 1}`,
    monthlyPriceEur: 10,
  }));

  const statsFull = getLockerAvailabilityStats(allFiftyRented);
  assert.equal(statsFull.isSoldOut, true);
  assert.equal(statsFull.availableCount, 0);
  assert.equal(statsFull.firstAvailableNumber, null);

  // Blocked for new client when 50/50 full
  assert.equal(canRentLocker(allFiftyRented, 12).ok, false);
  // Out of bounds blocked
  assert.equal(canRentLocker(allFiftyRented, 51).ok, false);
  // Same member can renew their own locker #12
  assert.equal(
    canRentLocker(allFiftyRented, 12, { allowRenewalForMemberId: 'member_12' }).ok,
    true
  );

  // Release locker #12 (client does not renew this month) -> becomes available to sell again!
  const afterRelease = allFiftyRented.map((l) =>
    l.lockerNumber === 12
      ? { ...l, status: 'disponible' as const, memberId: undefined, memberName: undefined }
      : l
  );
  const statsAfter = getLockerAvailabilityStats(afterRelease);
  assert.equal(statsAfter.isSoldOut, false);
  assert.equal(statsAfter.availableCount, 1);
  assert.equal(statsAfter.firstAvailableNumber, 12);
  assert.equal(canRentLocker(afterRelease, 12).ok, true);
});

test('normalizeMemberEmailKey matches Firestore lower().replace([^a-z0-9], _) exactly', () => {
  assert.equal(
    normalizeMemberEmailKey('  Carlos.Fit+Benidorm@Gmail.COM '),
    'carlos_fit_benidorm_gmail_com'
  );
});

test('resolveLockerMemberNumber & findMemberRentedLockers resolve member numbers and match across roles', () => {
  const lockers: GymLocker[] = [
    {
      lockerId: 'taquilla_03',
      lockerNumber: 3,
      status: 'alquilada',
      memberId: 'pilot_unai',
      memberCode: 'FD-0003',
      memberNumber: 3,
      memberName: 'Unai',
      monthlyPriceEur: 5,
      billingMonthKey: '2026-12',
    },
    {
      lockerId: 'taquilla_27',
      lockerNumber: 27,
      status: 'alquilada',
      memberId: 'uid_laura',
      memberCode: 'FD-0014',
      memberName: 'Laura',
      monthlyPriceEur: 5,
    },
    {
      lockerId: 'taquilla_10',
      lockerNumber: 10,
      status: 'disponible',
      monthlyPriceEur: 5,
    },
  ];

  // Explicit memberNumber and fallback parsing from FD-0014
  assert.equal(resolveLockerMemberNumber(lockers[0]), 3);
  assert.equal(formatLockerMemberNumberShort(lockers[0]), 'Nº 3');
  assert.equal(resolveLockerMemberNumber(lockers[1]), 14);
  assert.equal(formatLockerMemberNumberShort(lockers[1]), 'Nº 14');
  assert.equal(resolveLockerMemberNumber(lockers[2]), null);
  assert.equal(formatLockerMemberNumberShort(lockers[2]), null);

  // Match by memberCode / memberNumber even when claimed UID differs from reception pilot ID
  const unaiMatches = findMemberRentedLockers(lockers, {
    id: 'uid_unai_google',
    uid: 'uid_unai_google',
    memberCode: 'FD-0003',
    memberNumber: 3,
  });
  assert.equal(unaiMatches.length, 1);
  assert.equal(unaiMatches[0].lockerNumber, 3);

  // Match by mirrored lockerNumber fallback when gymLockers list has not loaded yet
  const mirroredFallback = findMemberRentedLockers([], {
    id: 'uid_carlos',
    memberCode: 'FD-0008',
    memberNumber: 8,
    lockerNumber: 19,
  });
  assert.equal(mirroredFallback.length, 1);
  assert.equal(mirroredFallback[0].lockerNumber, 19);
  assert.equal(mirroredFallback[0].lockerId, 'taquilla_19');
  assert.equal(mirroredFallback[0].memberNumber, 8);
});
