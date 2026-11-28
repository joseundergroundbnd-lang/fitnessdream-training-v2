import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeConstancyPeriodStats,
  computeGymBroExerciseLeaderboard,
  consumeActivityPackToken,
  encodeGymBroQrPayload,
  getOnDutyCoachId,
  isNewDumbbellChallengeLeader,
  isNewStrengthLiftLeader,
  parseGymBroQrPayload,
  redeemLoyaltyPoints,
  refundActivityPackToken,
} from './memberExperience.ts';
import type { ActivityPack, ChallengeAttempt, PeerWorkoutChallenge, StrengthLiftAttempt } from '../types/gym.ts';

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
