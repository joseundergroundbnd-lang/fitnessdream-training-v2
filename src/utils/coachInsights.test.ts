import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMemberDossierSummary, computeWeeklyClassDemand } from './coachInsights';
import type { DirectoryMemberWithSource } from './memberSync';
import type { GymClassSession } from '../types/gym';

const sampleClasses: GymClassSession[] = [
  {
    id: 'cls-bjj-1',
    discipline: 'Jiu-Jitsu',
    title: 'Jiu-Jitsu Técnico',
    instructor: 'Sensei Marco',
    day: 'Lun',
    time: '19:00',
    durationMin: 60,
    capacity: 20,
    bookedCount: 16,
    isBookedByUser: false,
    level: 'Todos los niveles',
    description: 'Grappling y técnica.',
  },
  {
    id: 'cls-box-1',
    discipline: 'Boxeo',
    title: 'Boxeo Saco & Técnica',
    instructor: 'Coach Joel',
    day: 'Mar',
    time: '20:00',
    durationMin: 55,
    capacity: 18,
    bookedCount: 17,
    isBookedByUser: false,
    level: 'Todos los niveles',
    description: 'Sacos y manoplas.',
  },
  {
    id: 'cls-jmp-1',
    discipline: 'Jumping Fitness',
    title: 'Jumping Power',
    instructor: 'Laura',
    day: 'Mié',
    time: '18:30',
    durationMin: 45,
    capacity: 16,
    bookedCount: 12,
    isBookedByUser: false,
    level: 'Todos los niveles',
    description: 'Camas elásticas.',
  },
];

const realCloudMember: DirectoryMemberWithSource = {
  id: 'uid-nieve',
  uid: 'uid-nieve',
  memberCode: 'FD-9012',
  name: 'Nieve García',
  alias: 'NieveFit',
  avatarUrl: 'https://example.com/nieve.jpg',
  tier: 'Socio Fundador',
  goal: 'Tonificación y glúteo',
  feeStatus: 'pendiente',
  monthlyFee: 34.9,
  billingDay: 5,
  loyaltyPoints: 180,
  streakDays: 6,
  totalCheckIns: 12,
  lastCheckInLabel: 'Hoy 18:10',
  daysSinceLastVisit: 0,
  outreachStatus: 'pendiente',
  assignedCoach: 'Javi Busta',
  isRealMember: true,
  isCloud: true,
};

test('buildMemberDossierSummary aggregates payment status, photo, attendance days, trained muscles to avoid, and booked classes for a real cloud member', () => {
  const dossier = buildMemberDossierSummary({
    member: realCloudMember,
    accessLogs: [
      {
        id: 'acc-1',
        memberId: 'uid-nieve',
        memberUid: 'uid-nieve',
        memberName: 'Nieve García',
        memberCode: 'FD-9012',
        feeStatus: 'al-dia',
        allowed: true,
        reason: 'Acceso permitido',
        scannerLabel: 'Torno Principal',
        scannedByUid: 'admin-1',
        createdAtLabel: '18:10:00',
        createdAtMs: new Date('2026-11-27T18:10:00Z').getTime(),
      },
    ],
    workoutLogs: [
      {
        id: 'wk-1',
        memberId: 'uid-nieve',
        memberName: 'Nieve García',
        title: 'Empuje Pecho y Hombro',
        dateIso: '2026-11-27',
        dayLabel: 'Vie 27/11',
        muscleGroups: ['Pecho', 'Hombro'],
        exerciseNames: ['Press Telju', 'Elevaciones Laterales'],
        totalSets: 12,
        totalVolumeKg: 4200,
        durationMin: 55,
        createdAtMs: new Date('2026-11-27T19:05:00Z').getTime(),
      },
    ],
    classBookings: [
      {
        id: 'cls-bjj-1__uid-nieve',
        classId: 'cls-bjj-1',
        classTitle: 'Jiu-Jitsu Técnico',
        discipline: 'Jiu-Jitsu',
        day: 'Lun',
        time: '19:00',
        memberId: 'uid-nieve',
        memberName: 'Nieve García',
        memberAlias: 'NieveFit',
        memberCode: 'FD-9012',
        status: 'confirmada',
        createdAtMs: Date.now(),
      },
    ],
    classes: sampleClasses,
    coachRoutines: [],
  });

  assert.equal(dossier.avatarUrl, 'https://example.com/nieve.jpg');
  assert.equal(dossier.isCurrentOnPayment, false);
  assert.equal(dossier.attendanceBadge.status, 'activo');
  assert.ok(dossier.attendedDays.length >= 1);
  assert.deepEqual(dossier.recentMuscleGroupsToAvoid, ['Pecho', 'Hombro']);
  assert.equal(dossier.freshMuscleGroupsSuggested.includes('Pecho'), false);
  assert.equal(dossier.freshMuscleGroupsSuggested.includes('Espalda'), true);
  assert.equal(dossier.bookedClasses.length, 1);
  assert.equal(dossier.bookedClasses[0].title, 'Jiu-Jitsu Técnico');
});

test('computeWeeklyClassDemand ranks most demanded classes and places real cloud bookings at the top of rosters', () => {
  const report = computeWeeklyClassDemand({
    classes: sampleClasses,
    liveBookings: [
      {
        id: 'cls-box-1__uid-nieve',
        classId: 'cls-box-1',
        classTitle: 'Boxeo Saco & Técnica',
        discipline: 'Boxeo',
        day: 'Mar',
        time: '20:00',
        memberId: 'uid-nieve',
        memberName: 'Nieve García',
        memberAlias: 'NieveFit',
        memberCode: 'FD-9012',
        status: 'confirmada',
        createdAtMs: Date.now(),
      },
    ],
    directoryMembers: [realCloudMember],
  });

  assert.equal(report.dailyBars.length, 6);
  assert.equal(report.topClass?.session.id, 'cls-box-1');
  assert.equal(report.topClass?.occupancyPct, 94);
  assert.equal(report.topClass?.attendees[0]?.name, 'Nieve García');
  assert.equal(report.topClass?.attendees[0]?.isLive, true);
  assert.equal(report.topClass?.attendees[0]?.avatarUrl, 'https://example.com/nieve.jpg');
  assert.equal(report.topDiscipline?.discipline, 'Boxeo');
});
