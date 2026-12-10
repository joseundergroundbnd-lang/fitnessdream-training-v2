import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHourlyTrafficAnalysis,
  computeLiveOccupancy,
  resolveSmartScanDirection,
  type AccessLogRecord,
} from './gymOccupancyAnalytics';
import { matchMemberForQrPayload, parseMemberQrPayload } from './qrPass';

const BASE_DAY = new Date(2026, 11, 10, 18, 0, 0).getTime(); // Dec 10, 2026 18:00 local

function makeLog(overrides: Partial<AccessLogRecord>): AccessLogRecord {
  return {
    id: `log_${Math.random().toString(36).slice(2, 7)}`,
    memberId: 'u1',
    memberUid: 'u1',
    memberName: 'Javi Busta',
    memberCode: 'FD-3986',
    allowed: true,
    direction: 'entrada',
    createdAtLabel: '18:00:00',
    createdAtMs: BASE_DAY,
    ...overrides,
  };
}

test('parseMemberQrPayload & matchMemberForQrPayload match bare number 3986 to FD-3986', () => {
  const parsed = parseMemberQrPayload('3986');
  assert.equal(parsed.valid, true);
  assert.equal(parsed.memberCode, 'FD-3986');

  const members = [
    { id: 'uid_javi', uid: 'uid_javi', memberCode: 'FD-3986', memberNumber: 3986 },
    { id: 'uid_jon', uid: 'uid_jon', memberCode: 'FD-0055', memberNumber: 55 },
  ];
  const matchedJavi = matchMemberForQrPayload(parsed, members);
  assert.equal(matchedJavi?.id, 'uid_javi');

  const matchedJon = matchMemberForQrPayload(parseMemberQrPayload('55'), members);
  assert.equal(matchedJon?.id, 'uid_jon');
});

test('resolveSmartScanDirection toggles Entrada -> Salida -> Entrada for same member QR in auto mode', () => {
  const firstDir = resolveSmartScanDirection({
    mode: 'auto',
    memberId: 'uid_javi',
    memberCode: 'FD-3986',
    recentLogs: [],
    nowMs: BASE_DAY,
  });
  assert.equal(firstDir, 'entrada');

  const logsAfterEntry = [
    makeLog({
      memberId: 'uid_javi',
      memberCode: 'FD-3986',
      direction: 'entrada',
      createdAtMs: BASE_DAY - 30 * 60_000,
    }),
  ];
  const secondDir = resolveSmartScanDirection({
    mode: 'auto',
    memberId: 'uid_javi',
    memberCode: 'FD-3986',
    recentLogs: logsAfterEntry,
    nowMs: BASE_DAY,
  });
  assert.equal(secondDir, 'salida');

  const logsAfterExit = [
    ...logsAfterEntry,
    makeLog({
      memberId: 'uid_javi',
      memberCode: 'FD-3986',
      direction: 'salida',
      createdAtMs: BASE_DAY - 5 * 60_000,
    }),
  ];
  const thirdDir = resolveSmartScanDirection({
    mode: 'auto',
    memberId: 'uid_javi',
    memberCode: 'FD-3986',
    recentLogs: logsAfterExit,
    nowMs: BASE_DAY,
  });
  assert.equal(thirdDir, 'entrada');

  // Dedicated door modes always override auto
  assert.equal(
    resolveSmartScanDirection({
      mode: 'entrada',
      memberId: 'uid_javi',
      memberCode: 'FD-3986',
      recentLogs: logsAfterEntry,
      nowMs: BASE_DAY,
    }),
    'entrada'
  );
  assert.equal(
    resolveSmartScanDirection({
      mode: 'salida',
      memberId: 'uid_javi',
      memberCode: 'FD-3986',
      recentLogs: [],
      nowMs: BASE_DAY,
    }),
    'salida'
  );
});

test('computeLiveOccupancy counts active members inside and subtracts exits & expired stays', () => {
  const logs: AccessLogRecord[] = [
    // Javi entered 45 min ago (still inside)
    makeLog({
      memberId: 'u_javi',
      memberCode: 'FD-3986',
      memberName: 'Javi',
      direction: 'entrada',
      createdAtMs: BASE_DAY - 45 * 60_000,
    }),
    // Jon entered 90 min ago and exited 10 min ago (outside)
    makeLog({
      memberId: 'u_jon',
      memberCode: 'FD-0055',
      memberName: 'Jon',
      direction: 'entrada',
      createdAtMs: BASE_DAY - 90 * 60_000,
    }),
    makeLog({
      memberId: 'u_jon',
      memberCode: 'FD-0055',
      memberName: 'Jon',
      direction: 'salida',
      createdAtMs: BASE_DAY - 10 * 60_000,
    }),
    // Maria entered 6 hours ago without scanning out (auto-expired > 4h)
    makeLog({
      memberId: 'u_maria',
      memberCode: 'FD-0020',
      memberName: 'Maria',
      direction: 'entrada',
      createdAtMs: BASE_DAY - 6 * 60 * 60_000,
    }),
    // Blocked entry does not count towards occupancy
    makeLog({
      memberId: 'u_blocked',
      memberCode: 'FD-0099',
      memberName: 'Bloqueado',
      allowed: false,
      direction: 'entrada',
      createdAtMs: BASE_DAY - 5 * 60_000,
    }),
  ];

  const summary = computeLiveOccupancy(logs, { nowMs: BASE_DAY, maxCapacity: 100 });
  assert.equal(summary.currentCount, 1);
  assert.equal(summary.currentlyInside[0]?.memberCode, 'FD-3986');
  assert.equal(summary.todayEntriesCount, 3);
  assert.equal(summary.todayExitsCount, 1);
  assert.equal(summary.todayDeniedCount, 1);
});

test('computeHourlyTrafficAnalysis identifies critical peak hours for staffing', () => {
  const makeAtHour = (hour: number, memberCode: string) =>
    makeLog({
      memberId: memberCode,
      memberCode,
      direction: 'entrada',
      createdAtMs: new Date(2026, 11, 10, hour, 15, 0).getTime(),
    });

  const logs: AccessLogRecord[] = [
    makeAtHour(9, 'FD-0001'),
    makeAtHour(18, 'FD-0002'),
    makeAtHour(18, 'FD-0003'),
    makeAtHour(18, 'FD-0004'),
    makeAtHour(18, 'FD-0005'),
    makeAtHour(19, 'FD-0006'),
    makeAtHour(19, 'FD-0007'),
    makeAtHour(19, 'FD-0008'),
  ];

  const analysis = computeHourlyTrafficAnalysis(logs, { range: 'hoy', nowMs: BASE_DAY });
  assert.equal(analysis.busiestHour?.hour, 18);
  assert.equal(analysis.busiestHour?.severity, 'critica');
  assert.equal(analysis.topCriticalHours[0]?.hour, 18);
  assert.equal(analysis.topCriticalHours[1]?.hour, 19);
  assert.equal(analysis.totalEntriesInRange, 8);
});

test('normalizeHardwareQrScan heals macOS Spanish keyboard mangled or dropped dead-key pipe', async () => {
  const { normalizeHardwareQrScan } = await import('./qrScannerHid.ts');
  assert.equal(
    normalizeHardwareQrScan("FDÑMEMBERÑuid_javi_01FD'3986"),
    'FD:MEMBER:uid_javi_01|FD-3986'
  );
  assert.equal(
    normalizeHardwareQrScan("FDÑMEMBERÑuid_javi_01*FD'3986"),
    'FD:MEMBER:uid_javi_01|FD-3986'
  );
});

