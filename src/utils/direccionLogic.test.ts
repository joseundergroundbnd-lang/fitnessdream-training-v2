import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClubOperationalAlerts,
  buildMonthlyStaffAttendanceCsv,
  buildStaffQrPayload,
  buildToroActivityPack,
  calculatePurchasePoints,
  computeCorrelativeMemberRenumbering,
  computeNextMemberNumber,
  computeShiftMinutes,
  formatMinutesAsHours,
  formatSequentialMemberCode,
  getLowDemandClasses,
  getTopDemandedClasses,
  isEndOfMonthAttendanceReminder,
  isLikelyNonGoogleEmail,
  parseStaffQrPayload,
} from './direccionLogic';
import type { GymClassSession, StaffTimeLog } from '../types/gym';

test('sequential member numbering formats codes cleanly and stays correlative from active members', () => {
  assert.equal(formatSequentialMemberCode(1), 'FD-0001');
  assert.equal(formatSequentialMemberCode(42), 'FD-0042');
  assert.equal(
    computeNextMemberNumber(
      [{ memberCode: 'FD-0004', memberNumber: 4 }, { memberCode: 'FD-0019' }],
      12
    ),
    20
  );
  // Ignores stale oversized configuredNext when active members exist
  assert.equal(
    computeNextMemberNumber(
      [{ memberCode: 'FD-0001', memberNumber: 1 }, { memberCode: 'FD-0006', memberNumber: 6 }],
      79
    ),
    7
  );
  assert.equal(computeNextMemberNumber([], 5), 5);
});

test('correlative renumbering puts Jose Martinez Cervera at #1 (FD-0001) and closes gaps', () => {
  const result = computeCorrelativeMemberRenumbering([
    { id: 'real_jose_hernandez', name: 'Jose Hernandez', memberNumber: 1, memberCode: 'FD-0001' },
    { id: 'real_jose_cervera', name: 'Jose Martinez Cervera', memberNumber: 8, memberCode: 'FD-0008' },
    { id: 'walkin_jesus', name: 'Jesus Perez', memberNumber: 79, memberCode: 'FD-0079' },
  ]);
  assert.deepEqual(
    result.assignments.map((a) => [a.id, a.memberNumber, a.memberCode]),
    [
      ['real_jose_cervera', 1, 'FD-0001'],
      ['real_jose_hernandez', 2, 'FD-0002'],
      ['walkin_jesus', 3, 'FD-0003'],
    ]
  );
  assert.equal(result.nextMemberNumber, 4);

  assert.equal(isLikelyNonGoogleEmail('usuario@hotmail.com'), true);
  assert.equal(isLikelyNonGoogleEmail('usuario@outlook.es'), true);
  assert.equal(isLikelyNonGoogleEmail('usuario@gmail.com'), false);
});

test('staff QR payloads round-trip cleanly and reject member QR strings', () => {
  const qr = buildStaffQrPayload('emp-javi', 'Javi Busta');
  assert.equal(qr, 'FD:STAFF:emp-javi|Javi Busta');
  const parsed = parseStaffQrPayload(qr);
  assert.deepEqual(parsed, { employeeId: 'emp-javi', employeeName: 'Javi Busta' });
  assert.equal(parseStaffQrPayload('FD-0042'), null);
});

test('shift minutes, end-of-month legal reminder, and monthly CSV export work accurately', () => {
  const mins = computeShiftMinutes('2026-11-30T08:00:00.000Z', '2026-11-30T16:30:00.000Z');
  assert.equal(mins, 510);
  assert.equal(formatMinutesAsHours(mins), '8h 30m');

  const lastDayNov = isEndOfMonthAttendanceReminder(new Date('2026-11-30T12:00:00Z'));
  assert.equal(lastDayNov.isLastDay, true);
  assert.equal(lastDayNov.isReminderWindow, true);
  assert.equal(lastDayNov.yearMonth, '2026-11');

  const midNov = isEndOfMonthAttendanceReminder(new Date('2026-11-15T12:00:00Z'));
  assert.equal(midNov.isLastDay, false);
  assert.equal(midNov.isReminderWindow, false);

  const logs: StaffTimeLog[] = [
    {
      id: 'st-1',
      employeeId: 'emp-javi',
      employeeName: 'Javi Busta',
      employeeRole: 'Head Coach',
      dateIso: '2026-11-28',
      clockInIso: '2026-11-28T09:00:00.000Z',
      clockInLabel: '09:00',
      clockOutIso: '2026-11-28T17:00:00.000Z',
      clockOutLabel: '17:00',
      workedMinutes: 480,
      source: 'qr',
    },
    {
      id: 'st-2',
      employeeId: 'emp-javi',
      employeeName: 'Javi Busta',
      employeeRole: 'Head Coach',
      dateIso: '2026-10-31',
      clockInIso: '2026-10-31T09:00:00.000Z',
      clockInLabel: '09:00',
      clockOutIso: '2026-10-31T13:00:00.000Z',
      clockOutLabel: '13:00',
      workedMinutes: 240,
      source: 'manual',
    },
  ];
  const csv = buildMonthlyStaffAttendanceCsv(logs, '2026-11');
  assert.ok(csv.startsWith('\uFEFFFecha;Empleado;'));
  assert.ok(csv.includes('2026-11-28;Javi Busta;Head Coach;09:00;17:00;480;8h 00m;QR Torno'));
  assert.ok(!csv.includes('2026-10-31'));
  assert.ok(csv.includes('RESUMEN MENSUAL (2026-11)'));
});

test('Toro pack builder and purchase points calculation return expected values', () => {
  const bjjPack = buildToroActivityPack('Jiu-Jitsu', 8);
  assert.equal(bjjPack.packName, 'Bono Toro Jiu-Jitsu (8 clases)');
  assert.equal(bjjPack.totalClasses, 8);
  assert.equal(bjjPack.usedClasses, 0);

  assert.equal(calculatePurchasePoints(12.5, 'Fit Café'), 125);
  assert.equal(calculatePurchasePoints(20, 'Merchandising'), 240);
  assert.equal(calculatePurchasePoints(0, 'Suplementación'), 0);
});

test('low-demand (<20%) classes and operational alerts surface critical operational risks', () => {
  const sampleClasses: GymClassSession[] = [
    {
      id: 'c-low',
      discipline: 'Jiu-Jitsu',
      title: 'Toro Jiu-Jitsu Mediodía',
      instructor: 'Prof. Tiago Silva',
      day: 'Mar',
      time: '13:30',
      durationMin: 60,
      capacity: 16,
      bookedCount: 2, // 13%
      isBookedByUser: false,
      level: 'Todos los niveles',
      description: 'Sesión mediodía.',
    },
    {
      id: 'c-full',
      discipline: 'Boxeo',
      title: 'Toro Boxeo Tarde',
      instructor: 'Diego Morales',
      day: 'Lun',
      time: '20:00',
      durationMin: 55,
      capacity: 18,
      bookedCount: 17, // 94%
      isBookedByUser: false,
      level: 'Todos los niveles',
      description: 'Sesión tarde.',
    },
  ];

  const low = getLowDemandClasses(sampleClasses, 20);
  assert.equal(low.length, 1);
  assert.equal(low[0].session.id, 'c-low');
  assert.equal(low[0].occupancyPct, 13);

  const top = getTopDemandedClasses(sampleClasses, 1);
  assert.equal(top[0].session.id, 'c-full');

  const alerts = buildClubOperationalAlerts({
    atRiskMembersCount: 3,
    pendingFeesCount: 2,
    classes: sampleClasses,
    referenceDate: new Date('2026-11-30T10:00:00Z'),
  });
  const categories = alerts.map((a) => a.category);
  assert.ok(categories.includes('impagos'));
  assert.ok(categories.includes('riesgo'));
  assert.ok(categories.includes('clases-llenas'));
  assert.ok(categories.includes('clases-baja-demanda'));
  assert.ok(categories.includes('fichaje-mensual'));
});
