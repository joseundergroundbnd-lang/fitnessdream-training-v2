import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClubAnalyticsCsv,
  buildClubAnalyticsDataset,
  buildMemberAnalyticsDataset,
  clampScore,
  computeNiceAxisMax,
  escapeCsvCell,
  fillBarOffsetPct,
  type ClubAnalyticsScope,
} from './corbelAnalytics';
import {
  INITIAL_CLASSES,
  INITIAL_CLUB_MEMBERS,
  INITIAL_COMPLETED_WORKOUTS,
  INITIAL_HOURLY_OCCUPANCY,
  INITIAL_MEMBER_PROFILE,
} from '../data/seedData';

test('clampScore and fillBarOffsetPct handle edge cases safely', () => {
  assert.equal(clampScore(-12), 0);
  assert.equal(clampScore(130), 100);
  assert.equal(clampScore(Number.NaN), 0);
  assert.equal(clampScore(74.6), 75);

  assert.equal(fillBarOffsetPct(50, 100), 50);
  assert.equal(fillBarOffsetPct(0, 100), 100);
  assert.equal(fillBarOffsetPct(150, 100), 0);
  assert.equal(fillBarOffsetPct(10, 0), 100);
});

test('computeNiceAxisMax always produces a clean multiple of 4 above the max value', () => {
  const max1 = computeNiceAxisMax([20, 98, 122]);
  assert.ok(max1 >= 122);
  assert.equal(max1 % 4, 0);

  const maxEmpty = computeNiceAxisMax([]);
  assert.ok(maxEmpty >= 10);
});

test('buildClubAnalyticsDataset returns consistent metrics across all 4 scopes', () => {
  const scopes: ClubAnalyticsScope[] = ['general', 'sala', 'clases', 'ingresos'];
  for (const scope of scopes) {
    const data = buildClubAnalyticsDataset({
      scope,
      members: INITIAL_CLUB_MEMBERS,
      liveMembers: [],
      accountingTransactions: [
        {
          id: 'tx-1',
          receiptNumber: 'FD-2026-0001',
          dateIso: '2026-10-12',
          timeLabel: '10:00',
          memberId: 'm1',
          memberCode: 'FD-0001',
          memberName: 'Jose Martinez',
          category: 'mensualidad',
          concept: 'Mensualidad Gym',
          baseAmountEur: 39.9,
          discountPct: 0,
          finalAmountEur: 39.9,
          status: 'cobrada',
          source: 'renovacion',
          paymentMethod: 'tarjeta',
          recordedByName: 'Dirección',
          createdAtMs: Date.parse('2026-10-12T10:00:00.000Z'),
        },
      ],
      liveAccessLogs: [],
      classes: INITIAL_CLASSES,
      liveClassBookings: [],
      hourlyOccupancy: INITIAL_HOURLY_OCCUPANCY,
      liveInsideCount: 14,
    });

    assert.equal(data.scope, scope);
    assert.ok(data.healthScore.score >= 0 && data.healthScore.score <= 100);
    assert.equal(data.heatmap.matrix.length, 4);
    assert.equal(data.heatmap.matrix[0].length, 7);
    assert.equal(data.monthlyBars.length, 12);
    assert.ok(data.hourlyBars.length > 0);
    const partsSum = data.donut.parts.reduce((s, p) => s + p.value, 0);
    assert.equal(data.donut.total, partsSum);
  }
});

test('buildMemberAnalyticsDataset handles both populated and empty workout histories', () => {
  const full = buildMemberAnalyticsDataset({
    profile: INITIAL_MEMBER_PROFILE,
    completedWorkouts: INITIAL_COMPLETED_WORKOUTS,
    bookedClasses: [],
    todayPeerChallenges: [],
    activeExercisesCount: 3,
    period: 'semanal',
  });
  assert.ok(full.performanceScore.score >= 0 && full.performanceScore.score <= 100);
  assert.equal(full.weeklyBars.length, 7);
  assert.equal(full.heatmap.matrix.length, 4);
  assert.equal(full.heatmap.matrix[0].length, 7);
  assert.ok(full.donut.total > 0);

  const empty = buildMemberAnalyticsDataset({
    profile: { ...INITIAL_MEMBER_PROFILE, streakDays: 0, weeklyDaysDone: [false, false, false, false, false, false, false] },
    completedWorkouts: [],
    bookedClasses: [],
    todayPeerChallenges: [],
    activeExercisesCount: 0,
    period: 'anual',
  });
  assert.ok(empty.performanceScore.score >= 0 && empty.performanceScore.score <= 100);
  assert.equal(empty.kpis.totalVolumeKg, 0);
  assert.equal(empty.donut.parts.length, 4);
});

test('buildClubAnalyticsCsv escapes commas and quotes properly', () => {
  assert.equal(escapeCsvCell('Hola, "Toro"'), '"Hola, ""Toro"""');
  const dataset = buildClubAnalyticsDataset({
    scope: 'general',
    members: INITIAL_CLUB_MEMBERS,
    liveMembers: [],
    accountingTransactions: [],
    liveAccessLogs: [],
    classes: INITIAL_CLASSES,
    liveClassBookings: [],
    hourlyOccupancy: INITIAL_HOURLY_OCCUPANCY,
    liveInsideCount: 5,
  });
  const csv = buildClubAnalyticsCsv('FitnessDreams Benidorm', dataset);
  assert.ok(csv.includes('FitnessDreams Benidorm'));
  assert.ok(csv.includes('Índice Salud Club'));
});
