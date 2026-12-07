import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFTERNOON_CLASS_TIMES,
  MORNING_CLASS_TIMES,
  WEEK_DAYS_MON_SAT,
  buildCoachAutoReplyMessage,
  buildMonthlyCalendarGrid,
  buildPreClassConfirmationMessage,
  buildStudentBookingMartialMessage,
  buildStudentConfirmAttendanceReply,
  computeClassAttendanceAnalytics,
  computeHoursUntilClassSession,
  generateFullWeeklyClassSchedule,
  getDisciplineCoachId,
  isMorningClassTime,
  reconcileRealClassBookings,
  shouldTriggerPreClassReminder,
} from './disciplineCoachLogic';
import { resolveStandaloneAppId } from './appIdentity';

test('generates full Mon-Sat schedule with 4 morning (09:00-13:00) and 5 afternoon (16:00-22:00) classes per day per discipline and 0 fake bookings', () => {
  const schedule = generateFullWeeklyClassSchedule();
  // 3 disciplines × 6 days × 9 classes/day = 162 classes
  assert.equal(schedule.length, 162);
  // Zero fictitious/demo bookings on initial launch
  assert.ok(schedule.every((c) => c.bookedCount === 0 && !c.isBookedByUser));

  const disciplines = ['Jiu-Jitsu', 'Boxeo', 'Jumping Fitness'] as const;
  for (const discipline of disciplines) {
    const discClasses = schedule.filter((c) => c.discipline === discipline);
    assert.equal(discClasses.length, 54);

    for (const day of WEEK_DAYS_MON_SAT) {
      const dayClasses = discClasses.filter((c) => c.day === day);
      assert.equal(dayClasses.length, 9);

      const morning = dayClasses.filter((c) => isMorningClassTime(c.time));
      const afternoon = dayClasses.filter((c) => !isMorningClassTime(c.time));
      assert.equal(morning.length, 4);
      assert.equal(afternoon.length, 5);
      assert.deepEqual(
        morning.map((c) => c.time),
        [...MORNING_CLASS_TIMES]
      );
      assert.deepEqual(
        afternoon.map((c) => c.time),
        [...AFTERNOON_CLASS_TIMES]
      );
    }
  }

  // Verify explicit instructors
  assert.ok(
    schedule
      .filter((c) => c.discipline === 'Jiu-Jitsu')
      .every((c) => c.instructor.includes('Sensei Pepe'))
  );
  assert.ok(
    schedule
      .filter((c) => c.discipline === 'Boxeo')
      .every((c) => c.instructor.includes('Diego Morales'))
  );
  assert.ok(
    schedule
      .filter((c) => c.discipline === 'Jumping Fitness')
      .every((c) => c.instructor.includes('Sofía Herrero'))
  );
});

test('reconcileRealClassBookings counts only confirmed real bookings and ignores legacy fake counts or cancellations', () => {
  const schedule = generateFullWeeklyClassSchedule().map((c) => ({
    ...c,
    bookedCount: 11, // simulated legacy fake value
  }));
  const targetId = schedule.find((c) => c.discipline === 'Jiu-Jitsu' && c.day === 'Lun' && c.time === '18:30')!.id;

  const reconciled = reconcileRealClassBookings(
    schedule,
    [
      { classId: targetId, memberId: 'u1', status: 'confirmada' },
      { classId: targetId, memberId: 'u2', status: 'confirmada' },
      { classId: targetId, memberId: 'u2', status: 'confirmada' }, // duplicate ignored
      { classId: targetId, memberId: 'u3', status: 'anulada' }, // cancelled ignored
    ],
    'u1'
  );

  const targetSession = reconciled.find((c) => c.id === targetId)!;
  assert.equal(targetSession.bookedCount, 2);
  assert.equal(targetSession.isBookedByUser, true);

  const otherSessions = reconciled.filter((c) => c.id !== targetId);
  assert.ok(otherSessions.every((c) => c.bookedCount === 0));
});

test('computeClassAttendanceAnalytics aggregates day, week, and month bars and highlights highest/lowest attendance slots', () => {
  const base = generateFullWeeklyClassSchedule();
  const jjLun1830 = base.find((c) => c.discipline === 'Jiu-Jitsu' && c.day === 'Lun' && c.time === '18:30')!;
  const jjLun0900 = base.find((c) => c.discipline === 'Jiu-Jitsu' && c.day === 'Lun' && c.time === '09:00')!;
  const jjVie1945 = base.find((c) => c.discipline === 'Jiu-Jitsu' && c.day === 'Vie' && c.time === '19:45')!;

  const bookings = [
    { classId: jjLun1830.id, memberId: 'm1', discipline: 'Jiu-Jitsu' as const, day: 'Lun' as const, time: '18:30', status: 'confirmada' as const, updatedAtMs: Date.now() },
    { classId: jjLun1830.id, memberId: 'm2', discipline: 'Jiu-Jitsu' as const, day: 'Lun' as const, time: '18:30', status: 'confirmada' as const, updatedAtMs: Date.now() },
    { classId: jjLun1830.id, memberId: 'm3', discipline: 'Jiu-Jitsu' as const, day: 'Lun' as const, time: '18:30', status: 'confirmada' as const, updatedAtMs: Date.now() },
    { classId: jjLun0900.id, memberId: 'm4', discipline: 'Jiu-Jitsu' as const, day: 'Lun' as const, time: '09:00', status: 'confirmada' as const, updatedAtMs: Date.now() },
    { classId: jjVie1945.id, memberId: 'm5', discipline: 'Jiu-Jitsu' as const, day: 'Vie' as const, time: '19:45', status: 'confirmada' as const, updatedAtMs: Date.now() },
  ];
  const reconciled = reconcileRealClassBookings(base, bookings);

  const dayReport = computeClassAttendanceAnalytics({
    classes: reconciled,
    liveBookings: bookings,
    period: 'dia',
    discipline: 'Jiu-Jitsu',
    selectedDay: 'Lun',
  });
  assert.equal(dayReport.bars.length, 9);
  assert.equal(dayReport.totalBookings, 4);
  assert.equal(dayReport.highestSlot?.label, '18:30');
  assert.equal(dayReport.highestSlot?.booked, 3);
  assert.equal(dayReport.lowestSlot?.booked, 0);

  const weekReport = computeClassAttendanceAnalytics({
    classes: reconciled,
    liveBookings: bookings,
    period: 'semana',
    discipline: 'Jiu-Jitsu',
    selectedDay: 'Lun',
  });
  assert.equal(weekReport.bars.length, 6);
  assert.equal(weekReport.totalBookings, 5);
  assert.equal(weekReport.highestSlot?.label, 'Lun');
  assert.equal(weekReport.highestSlot?.booked, 4);

  const monthReport = computeClassAttendanceAnalytics({
    classes: reconciled,
    liveBookings: bookings,
    period: 'mes',
    discipline: 'Jiu-Jitsu',
    selectedDay: 'Lun',
  });
  assert.equal(monthReport.bars.length, 4);
  assert.equal(monthReport.totalBookings, 5);
});

test('martial-arts booking messages, instant OK lets fight auto-reply, and confirmation reminders format cleanly', () => {
  assert.equal(getDisciplineCoachId('Jiu-Jitsu'), 'coach-jiujitsu');
  assert.equal(getDisciplineCoachId('Boxeo'), 'coach-boxeo');
  assert.equal(getDisciplineCoachId('Jumping Fitness'), null);

  const jjStudentMsg = buildStudentBookingMartialMessage('Jiu-Jitsu', {
    title: 'Gi Avanzado',
    day: 'Mié',
    time: '18:30',
  });
  assert.match(jjStudentMsg, /Sensei Pepe/i);
  assert.match(jjStudentMsg, /tatami/i);
  assert.match(jjStudentMsg, /Gi Avanzado/);

  const jjReply = buildCoachAutoReplyMessage('Jiu-Jitsu', 'Carlos García');
  assert.match(jjReply, /OK, let's fight!!!/i);
  assert.match(jjReply, /Carlos/);

  const boxReply = buildCoachAutoReplyMessage('Boxeo', 'Laura');
  assert.match(boxReply, /OK, let's fight!!!/i);
  assert.match(boxReply, /ring/i);

  const reminder = buildPreClassConfirmationMessage(
    'Jiu-Jitsu',
    { title: 'BJJ Fundamentos (Gi)', day: 'Lun', time: '18:30' },
    'Pepe Alumno',
    3
  );
  assert.match(reminder, /3 horas/);
  assert.match(reminder, /confirmas asistencia/i);

  const confirm = buildStudentConfirmAttendanceReply('Jiu-Jitsu');
  assert.match(confirm, /Confirmo asistencia/);
});

test('configurable pre-class reminder triggers only within defined hours window and deduplicates', () => {
  // Monday 2026-12-07 at 16:30 (2 hours before 18:30 class)
  const monday1630 = new Date(2026, 11, 7, 16, 30, 0, 0);
  const hoursLeft = computeHoursUntilClassSession(
    { day: 'Lun', time: '18:30' },
    monday1630
  );
  assert.equal(hoursLeft, 2);

  const sentKeys = new Set<string>();
  // When coach configured 1 hour before -> should NOT fire at 2h remaining
  const tooEarly = shouldTriggerPreClassReminder({
    session: { id: 'cls-jj-lun-1830', day: 'Lun', time: '18:30' },
    memberId: 'mem-1',
    now: monday1630,
    reminderHoursBefore: 1,
    sentKeys,
  });
  assert.equal(tooEarly.shouldSend, false);

  // When coach configured 2 hours before -> SHOULD fire at 2h remaining
  const onTime = shouldTriggerPreClassReminder({
    session: { id: 'cls-jj-lun-1830', day: 'Lun', time: '18:30' },
    memberId: 'mem-1',
    now: monday1630,
    reminderHoursBefore: 2,
    sentKeys,
  });
  assert.equal(onTime.shouldSend, true);

  // After marking sent -> MUST NOT fire again
  sentKeys.add(onTime.dedupeKey);
  const duplicate = shouldTriggerPreClassReminder({
    session: { id: 'cls-jj-lun-1830', day: 'Lun', time: '18:30' },
    memberId: 'mem-1',
    now: monday1630,
    reminderHoursBefore: 2,
    sentKeys,
  });
  assert.equal(duplicate.shouldSend, false);
});

test('monthly calendar grid aggregates Mon-Sat classes with 0 fake bookings by default and counts real bookings', () => {
  const jjClasses = generateFullWeeklyClassSchedule().filter(
    (c) => c.discipline === 'Jiu-Jitsu'
  );
  const emptyCells = buildMonthlyCalendarGrid(2026, 11, jjClasses);
  assert.equal(emptyCells.length, 42);

  const sundays = emptyCells.filter((c) => c.dayLabel === 'Dom');
  assert.ok(sundays.length >= 4);
  assert.ok(sundays.every((c) => c.classCount === 0 && c.totalBooked === 0));

  const mondaysEmpty = emptyCells.filter((c) => c.dayLabel === 'Lun');
  assert.ok(mondaysEmpty.every((c) => c.classCount === 9 && c.totalBooked === 0));

  const mondaySessionId = jjClasses.find((c) => c.day === 'Lun' && c.time === '18:30')!.id;
  const bookedClasses = reconcileRealClassBookings(jjClasses, [
    { classId: mondaySessionId, memberId: 'mem-real-1', status: 'confirmada' },
  ]);
  const populatedCells = buildMonthlyCalendarGrid(2026, 11, bookedClasses);
  const mondaysBooked = populatedCells.filter((c) => c.dayLabel === 'Lun');
  assert.ok(mondaysBooked.every((c) => c.classCount === 9 && c.totalBooked === 1));
});

test('standalone app identity resolves coach-jiujitsu and coach-boxeo modes cleanly', () => {
  assert.equal(resolveStandaloneAppId('?mode=coach-jiujitsu'), 'coach-jiujitsu');
  assert.equal(resolveStandaloneAppId('?mode=jiujitsu'), 'coach-jiujitsu');
  assert.equal(resolveStandaloneAppId('?mode=coach-boxeo'), 'coach-boxeo');
  assert.equal(resolveStandaloneAppId('?mode=boxeo'), 'coach-boxeo');
});
