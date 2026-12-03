import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExerciseSnapshotsFromActive,
  buildWeeklyRingSchedule,
  computeConstancyPeriodStats,
  computeGymBroExerciseLeaderboard,
  consumeActivityPackToken,
  encodeGymBroQrPayload,
  formatLocalDateIso,
  getCurrentWeekDateSlots,
  getMondayBasedDayIndex,
  getOnDutyCoachId,
  isNewDumbbellChallengeLeader,
  isNewStrengthLiftLeader,
  mergeMemberWorkoutsWithCloudLogs,
  parseGymBroQrPayload,
  redeemLoyaltyPoints,
  refundActivityPackToken,
} from './memberExperience.ts';
import type {
  ActiveExercise,
  ActivityPack,
  ChallengeAttempt,
  CompletedWorkout,
  PeerWorkoutChallenge,
  StrengthLiftAttempt,
} from '../types/gym.ts';

test('computeConstancyPeriodStats calculates semanal, mensual, and anual percentages accurately', () => {
  const profile = {
    weeklyCompletedSessions: 3,
    weeklyGoalSessions: 4,
    monthlyCompletedSessions: 12,
    monthlyGoalSessions: 16,
    annualCompletedSessions: 90,
    annualGoalSessions: 180,
  };

  const weekly = computeConstancyPeriodStats(profile, 'semanal');
  assert.equal(weekly.pct, 75);
  assert.equal(weekly.remaining, 1);

  const monthly = computeConstancyPeriodStats(profile, 'mensual');
  assert.equal(monthly.pct, 75);
  assert.equal(monthly.remaining, 4);

  const annual = computeConstancyPeriodStats(profile, 'anual');
  assert.equal(annual.pct, 50);
  assert.equal(annual.remaining, 90);
});

test('consumeActivityPackToken and refundActivityPackToken spend and restore tokens safely', () => {
  const packs: ActivityPack[] = [
    {
      discipline: 'Jiu-Jitsu',
      packName: 'Bono 8 Jiu-Jitsu',
      totalClasses: 8,
      usedClasses: 7,
      avatarUrl: '/test.jpg',
    },
  ];

  const first = consumeActivityPackToken(packs, 'Jiu-Jitsu');
  assert.equal(first.consumed, true);
  assert.equal(first.remaining, 0);
  assert.equal(first.updated[0].usedClasses, 8);

  const emptyAttempt = consumeActivityPackToken(first.updated, 'Jiu-Jitsu');
  assert.equal(emptyAttempt.consumed, false);
  assert.equal(emptyAttempt.remaining, 0);

  const refunded = refundActivityPackToken(first.updated, 'Jiu-Jitsu');
  assert.equal(refunded.refunded, true);
  assert.equal(refunded.remaining, 1);
  assert.equal(refunded.updated[0].usedClasses, 7);
});

test('redeemLoyaltyPoints blocks insufficient balance and deducts valid redemptions', () => {
  assert.deepEqual(redeemLoyaltyPoints(100, 120), { success: false, remainingPoints: 100 });
  assert.deepEqual(redeemLoyaltyPoints(340, 120), { success: true, remainingPoints: 220 });
});

test('getOnDutyCoachId selects Javi in morning and Joel in afternoon/evening', () => {
  const morning = getOnDutyCoachId(new Date(2026, 10, 28, 10, 0));
  assert.equal(morning.coachId, 'coach-javi');

  const afternoon = getOnDutyCoachId(new Date(2026, 10, 28, 18, 30));
  assert.equal(afternoon.coachId, 'coach-joel');
});

test('Gym Bro QR encoding and parsing round-trips cleanly', () => {
  const encoded = encodeGymBroQrPayload('FD-042', 'ToroAlex');
  assert.equal(encoded, 'FD-BRO:FD-042:ToroAlex');

  const parsed = parseGymBroQrPayload(encoded);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.memberCode, 'FD-042');
  assert.equal(parsed.alias, 'ToroAlex');

  const invalid = parseGymBroQrPayload('random-text');
  assert.equal(invalid.valid, false);
});

test('computeGymBroExerciseLeaderboard aggregates wins and points per exercise by alias', () => {
  const challenges: PeerWorkoutChallenge[] = [
    {
      id: '1',
      challengerName: 'Alex',
      opponentId: 'fr-1',
      opponentName: 'Dani',
      direction: 'enviado',
      exerciseName: 'Press Banca Olímpico',
      challengeMode: 'fuerza',
      workoutTitle: 'Press Banca',
      targetGoal: '4x8',
      stakeNote: '',
      status: 'completado',
      winnerAlias: 'ToroAlex',
      pointsAwarded: 100,
      createdAt: 'Hoy',
    },
    {
      id: '2',
      challengerName: 'Alex',
      opponentId: 'fr-2',
      opponentName: 'Elena',
      direction: 'enviado',
      exerciseName: 'Press Banca Olímpico',
      challengeMode: 'fuerza',
      workoutTitle: 'Press Banca',
      targetGoal: '4x8',
      stakeNote: '',
      status: 'completado',
      winnerAlias: 'ToroAlex',
      pointsAwarded: 100,
      createdAt: 'Ayer',
    },
  ];
  const board = computeGymBroExerciseLeaderboard(challenges, 'Press Banca Olímpico');
  assert.equal(board.length, 1);
  assert.equal(board[0].alias, 'ToroAlex');
  assert.equal(board[0].wins, 2);
  assert.equal(board[0].points, 200);
});

test('isNewDumbbellChallengeLeader and isNewStrengthLiftLeader detect new #1 records accurately', () => {
  const attempts: ChallengeAttempt[] = [
    {
      id: 'c1',
      memberName: 'Dani',
      memberTag: 'FD-011',
      weightKg: 70,
      durationSec: 28,
      dateLabel: 'Hoy',
    },
  ];
  assert.equal(isNewDumbbellChallengeLeader(attempts, { weightKg: 70, durationSec: 32 }), true);
  assert.equal(isNewDumbbellChallengeLeader(attempts, { weightKg: 70, durationSec: 20 }), false);

  const lifts: StrengthLiftAttempt[] = [
    {
      id: 'l1',
      exercise: 'press-banca',
      memberName: 'Javi',
      memberTag: 'COACH',
      weightKg: 145,
      reps: 1,
      dateLabel: 'Hoy',
    },
  ];
  assert.equal(
    isNewStrengthLiftLeader(lifts, { exercise: 'press-banca', weightKg: 150, reps: 1 }),
    true
  );
  assert.equal(
    isNewStrengthLiftLeader(lifts, { exercise: 'press-banca', weightKg: 140, reps: 3 }),
    false
  );
});

test('getMondayBasedDayIndex and getCurrentWeekDateSlots map Monday=0 through Sunday=6', () => {
  // Wednesday Dec 2, 2026
  const wed = new Date(2026, 11, 2, 18, 0);
  assert.equal(getMondayBasedDayIndex(wed), 2);
  assert.equal(formatLocalDateIso(wed), '2026-12-02');

  // Sunday Dec 6, 2026
  const sun = new Date(2026, 11, 6, 10, 0);
  assert.equal(getMondayBasedDayIndex(sun), 6);

  const slots = getCurrentWeekDateSlots(wed);
  assert.equal(slots.length, 7);
  assert.equal(slots[0].shortLabel, 'L');
  assert.equal(slots[0].dateIso, '2026-11-30');
  assert.equal(slots[2].isToday, true);
  assert.equal(slots[2].fullLabel, 'Miércoles');
  assert.equal(slots[6].dateIso, '2026-12-06');
});

test('buildExerciseSnapshotsFromActive captures marked sets or falls back to all active sets', () => {
  const active: ActiveExercise[] = [
    {
      id: 'ex-1',
      machineCode: 'TJ-01',
      machineName: 'Press Pecho Telju',
      category: 'Máquinas Telju',
      trackingMode: 'strength',
      muscleGroup: 'Pecho',
      restSeconds: 90,
      sets: [
        { id: 's1', weightKg: 60, reps: 10, rir: 2, completed: false },
        { id: 's2', weightKg: 65, reps: 8, rir: 1, completed: false },
      ],
    },
  ];

  // None ticked -> includes all sets so 1-tap finish works smoothly
  const fallback = buildExerciseSnapshotsFromActive(active);
  assert.equal(fallback.snapshots.length, 1);
  assert.equal(fallback.effectiveCompletedSets, 2);
  assert.equal(fallback.effectiveVolumeKg, 60 * 10 + 65 * 8);
  assert.equal(fallback.muscleGroups[0], 'Pecho');

  // Tick only first set -> includes only completed set
  active[0].sets[0].completed = true;
  const ticked = buildExerciseSnapshotsFromActive(active);
  assert.equal(ticked.effectiveCompletedSets, 1);
  assert.equal(ticked.effectiveVolumeKg, 600);
});

test('mergeMemberWorkoutsWithCloudLogs deduplicates and buildWeeklyRingSchedule attaches workouts to exact day', () => {
  const wed = new Date(2026, 11, 2, 19, 30);
  const local: CompletedWorkout[] = [
    {
      id: 'cw-1',
      title: 'Pecho y Tríceps',
      dateLabel: 'Miércoles 02/12',
      dateIso: '2026-12-02',
      totalVolumeKg: 4200,
      totalSets: 12,
      durationMin: 48,
    },
  ];
  const cloud = [
    {
      id: 'wk_cloud_dup',
      memberId: 'uid-1',
      title: 'Pecho y Tríceps',
      dateIso: '2026-12-02',
      dayLabel: 'Mié 02/12',
      muscleGroups: ['Pecho'] as ('Pecho')[],
      exerciseNames: ['Press Pecho Telju'],
      totalSets: 12,
      totalVolumeKg: 4200,
      durationMin: 48,
    },
    {
      id: 'wk_cloud_mon',
      memberId: 'uid-1',
      title: 'Pierna Completa',
      dateIso: '2026-11-30',
      dayLabel: 'Lun 30/11',
      timeLabel: '18:10',
      muscleGroups: ['Cuádriceps'] as ('Cuádriceps')[],
      exerciseNames: ['Prensa 45°'],
      exerciseSummaries: ['Prensa 45° · 4 series · hasta 160 kg'],
      totalSets: 16,
      totalVolumeKg: 9800,
      durationMin: 55,
    },
  ];

  const merged = mergeMemberWorkoutsWithCloudLogs(local, cloud, 'uid-1');
  assert.equal(merged.length, 2);

  const schedule = buildWeeklyRingSchedule(merged, [false, false, false, false, false, false, false], wed);
  assert.equal(schedule[0].done, true);
  assert.equal(schedule[0].workouts[0].title, 'Pierna Completa');
  assert.equal(schedule[2].done, true);
  assert.equal(schedule[2].workouts[0].title, 'Pecho y Tríceps');
  assert.equal(schedule[3].done, false);
});

