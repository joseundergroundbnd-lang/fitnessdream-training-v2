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
  computeHoursUntilClassSession,
  generateFullWeeklyClassSchedule,
  getDisciplineCoachId,
  isMorningClassTime,
  shouldTriggerPreClassReminder,
} from './disciplineCoachLogic';
import { resolveStandaloneAppId } from './appIdentity';

test('generates full Mon-Sat schedule with 4 morning (09:00-13:00) and 5 afternoon (16:00-22:00) classes per day per discipline', () => {
  const schedule = generateFullWeeklyClassSchedule();
  // 3 disciplines × 6 days × 9 classes/day = 162 classes
  assert.equal(schedule.length, 162);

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

test('monthly calendar grid aggregates Mon-Sat classes and leaves Sundays at 0 classes', () => {
  const jjClasses = generateFullWeeklyClassSchedule().filter(
    (c) => c.discipline === 'Jiu-Jitsu'
  );
  const cells = buildMonthlyCalendarGrid(2026, 11, jjClasses);
  assert.equal(cells.length, 42);

  const sundays = cells.filter((c) => c.dayLabel === 'Dom');
  assert.ok(sundays.length >= 4);
  assert.ok(sundays.every((c) => c.classCount === 0 && c.totalBooked === 0));

  const mondays = cells.filter((c) => c.dayLabel === 'Lun');
  assert.ok(mondays.every((c) => c.classCount === 9 && c.totalBooked > 0));
});

test('standalone app identity resolves coach-jiujitsu and coach-boxeo modes cleanly', () => {
  assert.equal(resolveStandaloneAppId('?mode=coach-jiujitsu'), 'coach-jiujitsu');
  assert.equal(resolveStandaloneAppId('?mode=jiujitsu'), 'coach-jiujitsu');
  assert.equal(resolveStandaloneAppId('?mode=coach-boxeo'), 'coach-boxeo');
  assert.equal(resolveStandaloneAppId('?mode=boxeo'), 'coach-boxeo');
});
