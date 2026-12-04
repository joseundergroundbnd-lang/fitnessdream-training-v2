import type {
  LiveAccessLog,
  LiveClassBookingDoc,
  LiveWorkoutLogDoc,
} from '../services/liveGymService';
import type {
  ActivityPack,
  ClassDiscipline,
  CoachRoutine,
  GymClassSession,
  GymLocker,
  MuscleGroup,
} from '../types/gym';
import { findMemberRentedLockers } from './lockerLogic';
import type { DirectoryMemberWithSource } from './memberSync';
import { STRENGTH_MUSCLE_GROUPS } from './routineBuilder';

export interface MemberAttendanceDayItem {
  id: string;
  dayShort: string;
  dateLabel: string;
  detail: string;
  source: 'torno' | 'entreno';
}

export interface MemberWorkoutHistoryItem {
  id: string;
  dayShort: string;
  dateLabel: string;
  title: string;
  muscleGroups: MuscleGroup[];
  exercisesPreview: string[];
  totalSets: number;
  durationMin: number;
}

export interface MemberBookedClassItem {
  bookingId: string;
  classId: string;
  title: string;
  discipline: ClassDiscipline;
  day: GymClassSession['day'];
  time: string;
  isLive: boolean;
}

export interface MemberDossierSummary {
  member: DirectoryMemberWithSource;
  avatarUrl: string | null;
  isCurrentOnPayment: boolean;
  attendanceBadge: {
    status: 'activo' | 'irregular' | 'riesgo' | 'nuevo';
    label: string;
    summary: string;
  };
  attendedDays: MemberAttendanceDayItem[];
  recentWorkouts: MemberWorkoutHistoryItem[];
  recentMuscleGroupsToAvoid: MuscleGroup[];
  freshMuscleGroupsSuggested: MuscleGroup[];
  bookedClasses: MemberBookedClassItem[];
  assignedRoutinesCount: number;
  activityPacks: ActivityPack[];
  totalRemainingPackClasses: number;
  completedChallengesCount: number;
  monthlyAttendedCount: number;
  rentedLockers: GymLocker[];
}

export interface ClassRosterAttendee {
  id: string;
  memberId: string;
  name: string;
  alias?: string;
  memberCode: string;
  avatarUrl?: string;
  isLive: boolean;
}

export interface EnrichedClassDemandItem {
  session: GymClassSession;
  totalBooked: number;
  occupancyPct: number;
  attendees: ClassRosterAttendee[];
}

export interface WeeklyDayDemandBar {
  day: GymClassSession['day'];
  totalBooked: number;
  totalCapacity: number;
  occupancyPct: number;
  byDiscipline: Record<ClassDiscipline, number>;
}

export interface DisciplineDemandSummary {
  discipline: ClassDiscipline;
  sessionsCount: number;
  totalBooked: number;
  totalCapacity: number;
  occupancyPct: number;
}

export interface WeeklyClassDemandReport {
  totalWeeklyBookings: number;
  totalWeeklyCapacity: number;
  averageOccupancyPct: number;
  topClass: EnrichedClassDemandItem | null;
  topDiscipline: DisciplineDemandSummary | null;
  dailyBars: WeeklyDayDemandBar[];
  disciplineSummaries: DisciplineDemandSummary[];
  rankedClasses: EnrichedClassDemandItem[];
}

const WEEK_DAYS: GymClassSession['day'][] = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DAY_SHORT_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

interface DemoHistorySeed {
  attendedDays: MemberAttendanceDayItem[];
  recentWorkouts: MemberWorkoutHistoryItem[];
  bookedClassIds: string[];
}

const DEMO_MEMBER_HISTORY_SEEDS: Record<string, DemoHistorySeed> = {
  'demo-alex': {
    attendedDays: [
      { id: 'd-a1', dayShort: 'Vie', dateLabel: 'Vie · 18:15', detail: 'Acceso torno QR · Entreno completado', source: 'torno' },
      { id: 'd-a2', dayShort: 'Mié', dateLabel: 'Mié · 18:40', detail: 'Acceso torno QR · Entreno completado', source: 'torno' },
      { id: 'd-a3', dayShort: 'Lun', dateLabel: 'Lun · 17:55', detail: 'Acceso torno QR · Entreno completado', source: 'torno' },
    ],
    recentWorkouts: [
      {
        id: 'dw-a1',
        dayShort: 'Vie',
        dateLabel: 'Última sesión (Vie)',
        title: 'Empuje Telju · Pecho y Hombro',
        muscleGroups: ['Pecho', 'Hombro'],
        exercisesPreview: ['Press Pecho Convergente', 'Press Inclinado Mancuernas', 'Elevaciones Laterales'],
        totalSets: 14,
        durationMin: 58,
      },
      {
        id: 'dw-a2',
        dayShort: 'Mié',
        dateLabel: 'Hace 3 días (Mié)',
        title: 'Tirón Telju · Espalda y Brazos',
        muscleGroups: ['Espalda', 'Brazos'],
        exercisesPreview: ['Jalón Dorsal', 'Remo Gironda Polea', 'Curl Bíceps Barra Z'],
        totalSets: 15,
        durationMin: 62,
      },
    ],
    bookedClassIds: ['cls-2', 'cls-4'],
  },
  'demo-laura': {
    attendedDays: [
      { id: 'd-l1', dayShort: 'Jue', dateLabel: 'Hace 14 días', detail: 'Último acceso torno QR', source: 'torno' },
    ],
    recentWorkouts: [
      {
        id: 'dw-l1',
        dayShort: 'Jue',
        dateLabel: 'Hace 14 días',
        title: 'Tren Inferior & Glúteo',
        muscleGroups: ['Glúteo / Femoral', 'Cuádriceps'],
        exercisesPreview: ['Hip Thrust Telju', 'Prensa 45°', 'Curl Femoral Sentado'],
        totalSets: 12,
        durationMin: 50,
      },
    ],
    bookedClassIds: ['cls-5'],
  },
  'demo-sergio': {
    attendedDays: [
      { id: 'd-s1', dayShort: 'Jue', dateLabel: 'Jue · 19:20', detail: 'Acceso torno QR · Boxeo + Sala', source: 'torno' },
      { id: 'd-s2', dayShort: 'Mar', dateLabel: 'Mar · 19:05', detail: 'Acceso torno QR · Pierna', source: 'torno' },
    ],
    recentWorkouts: [
      {
        id: 'dw-s1',
        dayShort: 'Jue',
        dateLabel: 'Última sesión (Jue)',
        title: 'Pierna Fuerza Telju',
        muscleGroups: ['Cuádriceps', 'Glúteo / Femoral'],
        exercisesPreview: ['Hack Squat Telju', 'Prensa 45°', 'Peso Muerto Rumano'],
        totalSets: 16,
        durationMin: 64,
      },
    ],
    bookedClassIds: ['cls-3', 'cls-4'],
  },
  'demo-nuria': {
    attendedDays: [
      { id: 'd-n1', dayShort: 'Sáb', dateLabel: 'Sáb · 10:15', detail: 'Acceso torno QR · Jumping Fitness', source: 'torno' },
      { id: 'd-n2', dayShort: 'Mié', dateLabel: 'Mié · 18:10', detail: 'Acceso torno QR · Full Body', source: 'torno' },
    ],
    recentWorkouts: [
      {
        id: 'dw-n1',
        dayShort: 'Mié',
        dateLabel: 'Hace 2 días (Mié)',
        title: 'Full Body Tonificación & Core',
        muscleGroups: ['Glúteo / Femoral', 'Core / Funcional'],
        exercisesPreview: ['Patada Glúteo Polea', 'Remo Sentado', 'Plancha & Rueda Abdominal'],
        totalSets: 12,
        durationMin: 48,
      },
    ],
    bookedClassIds: ['cls-5', 'cls-6'],
  },
};

function isDemoMemberId(id: string): boolean {
  return id.startsWith('demo-') || id.startsWith('demo_') || id.startsWith('m-');
}

function formatDayShortFromMs(ms: number): string {
  const d = new Date(ms);
  return DAY_SHORT_NAMES[d.getDay()] ?? 'Hoy';
}

function formatDateBadgeFromMs(ms: number, timeLabel?: string): string {
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dayShort = DAY_SHORT_NAMES[d.getDay()] ?? 'Hoy';
  const hhmm = timeLabel ? timeLabel.slice(0, 5) : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${dayShort} ${dd}/${mm} · ${hhmm}`;
}

export function buildMemberDossierSummary(params: {
  member: DirectoryMemberWithSource;
  accessLogs: LiveAccessLog[];
  workoutLogs: LiveWorkoutLogDoc[];
  classBookings: LiveClassBookingDoc[];
  classes: GymClassSession[];
  coachRoutines: CoachRoutine[];
  currentMemberUid?: string | null;
  currentMemberAvatarUrl?: string | null;
  currentMemberPacks?: ActivityPack[];
  currentMemberCompletedChallenges?: number;
  gymLockers?: GymLocker[];
}): MemberDossierSummary {
  const { member, accessLogs, workoutLogs, classBookings, classes, coachRoutines } = params;
  const memberKeys = new Set(
    [member.id, member.uid, member.memberCode]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.toLowerCase())
  );

  const isLocalCurrentUserPreview = !member.isCloud && member.id === 'current-user';
  const isCurrentSignedInSelf =
    isLocalCurrentUserPreview ||
    (Boolean(params.currentMemberUid) &&
      (member.id === params.currentMemberUid || member.uid === params.currentMemberUid));

  const avatarUrl =
    member.avatarUrl ||
    (isCurrentSignedInSelf && params.currentMemberAvatarUrl ? params.currentMemberAvatarUrl : null);

  // 1. Live turnstile check-ins for this member
  const memberAccessLogs = accessLogs
    .filter(
      (log) =>
        log.allowed &&
        (memberKeys.has(log.memberId.toLowerCase()) ||
          memberKeys.has(log.memberUid.toLowerCase()) ||
          memberKeys.has(log.memberCode.toLowerCase()))
    )
    .slice(0, 8);

  // 2. Live completed workout logs for this member
  const memberWorkoutsLive = workoutLogs
    .filter((w) => memberKeys.has(w.memberId.toLowerCase()))
    .slice(0, 8);

  // 3. Live confirmed class bookings for this member
  const memberBookingsLive = classBookings.filter(
    (b) => b.status === 'confirmada' && memberKeys.has(b.memberId.toLowerCase())
  );

  const demoSeed = !member.isCloud
    ? isDemoMemberId(member.id)
      ? DEMO_MEMBER_HISTORY_SEEDS[member.id]
      : isLocalCurrentUserPreview
        ? DEMO_MEMBER_HISTORY_SEEDS['demo-alex']
        : undefined
    : undefined;

  const attendedDays: MemberAttendanceDayItem[] = [];
  const seenDayKeys = new Set<string>();

  for (const log of memberAccessLogs) {
    const dayShort = formatDayShortFromMs(log.createdAtMs);
    const label = formatDateBadgeFromMs(log.createdAtMs, log.createdAtLabel);
    const key = `${dayShort}-${label.slice(0, 9)}`;
    if (!seenDayKeys.has(key)) {
      seenDayKeys.add(key);
      attendedDays.push({
        id: log.id,
        dayShort,
        dateLabel: label,
        detail: `Torno QR (${log.scannerLabel})`,
        source: 'torno',
      });
    }
  }

  for (const wk of memberWorkoutsLive) {
    const dayShort = wk.dayLabel.split(' ')[0] || formatDayShortFromMs(wk.createdAtMs);
    const key = `${dayShort}-${wk.dateIso}`;
    if (!seenDayKeys.has(key)) {
      seenDayKeys.add(key);
      attendedDays.push({
        id: `att-${wk.id}`,
        dayShort,
        dateLabel: wk.dayLabel,
        detail: `Entreno: ${wk.title}`,
        source: 'entreno',
      });
    }
  }

  if (attendedDays.length === 0 && demoSeed) {
    attendedDays.push(...demoSeed.attendedDays);
  }

  const recentWorkouts: MemberWorkoutHistoryItem[] =
    memberWorkoutsLive.length > 0
      ? memberWorkoutsLive.map((wk) => ({
          id: wk.id,
          dayShort: wk.dayLabel.split(' ')[0] || formatDayShortFromMs(wk.createdAtMs),
          dateLabel: wk.dayLabel || formatDateBadgeFromMs(wk.createdAtMs),
          title: wk.title,
          muscleGroups: wk.muscleGroups,
          exercisesPreview: wk.exerciseNames.slice(0, 4),
          totalSets: wk.totalSets,
          durationMin: wk.durationMin,
        }))
      : demoSeed
        ? demoSeed.recentWorkouts
        : [];

  // Determine muscles trained in the most recent 2 sessions to warn coach not to repeat
  const avoidSet = new Set<MuscleGroup>();
  recentWorkouts.slice(0, 2).forEach((wk) => {
    wk.muscleGroups.forEach((mg) => avoidSet.add(mg));
  });
  const recentMuscleGroupsToAvoid = Array.from(avoidSet);
  const freshMuscleGroupsSuggested = STRENGTH_MUSCLE_GROUPS.filter((mg) => !avoidSet.has(mg));

  // Booked classes (real Firestore bookings first, then demo seed if demo member)
  const bookedClasses: MemberBookedClassItem[] = memberBookingsLive.map((b) => ({
    bookingId: b.id,
    classId: b.classId,
    title: b.classTitle,
    discipline: b.discipline,
    day: b.day,
    time: b.time,
    isLive: true,
  }));

  if (bookedClasses.length === 0 && isCurrentSignedInSelf) {
    classes
      .filter((c) => c.isBookedByUser)
      .forEach((c) => {
        bookedClasses.push({
          bookingId: `local-${c.id}`,
          classId: c.id,
          title: c.title,
          discipline: c.discipline,
          day: c.day,
          time: c.time,
          isLive: false,
        });
      });
  } else if (bookedClasses.length === 0 && demoSeed) {
    demoSeed.bookedClassIds.forEach((cid) => {
      const cls = classes.find((c) => c.id === cid);
      if (cls) {
        bookedClasses.push({
          bookingId: `demo-${member.id}-${cid}`,
          classId: cls.id,
          title: cls.title,
          discipline: cls.discipline,
          day: cls.day,
          time: cls.time,
          isLive: false,
        });
      }
    });
  }

  // Attendance status badge
  let attendanceBadge: MemberDossierSummary['attendanceBadge'];
  if (member.totalCheckIns === 0 && attendedDays.length === 0) {
    attendanceBadge = {
      status: 'nuevo',
      label: 'Sin accesos registrados',
      summary: member.lastCheckInLabel || 'Aún no ha pasado el QR por el torno',
    };
  } else if (member.daysSinceLastVisit >= 10) {
    attendanceBadge = {
      status: 'riesgo',
      label: `Sin venir hace ${member.daysSinceLastVisit} días`,
      summary: `Última visita: ${member.lastCheckInLabel || 'Hace más de 10 días'}`,
    };
  } else if (member.daysSinceLastVisit >= 4) {
    attendanceBadge = {
      status: 'irregular',
      label: `Hace ${member.daysSinceLastVisit} días sin venir`,
      summary: `${member.totalCheckIns} entradas totales · Racha ${member.streakDays}d`,
    };
  } else {
    attendanceBadge = {
      status: 'activo',
      label: 'Viniendo con regularidad',
      summary: `${Math.max(member.totalCheckIns, attendedDays.length)} entradas · Racha ${member.streakDays}d`,
    };
  }

  const assignedRoutinesCount = coachRoutines.filter(
    (r) =>
      r.targetMemberId &&
      r.targetMemberId !== 'all' &&
      memberKeys.has(r.targetMemberId.toLowerCase())
  ).length;

  const demoFallbackPacks: ActivityPack[] =
    member.id === 'demo-alex'
      ? [
          {
            discipline: 'Jiu-Jitsu',
            packName: 'Bono Toro Jiu-Jitsu (8 clases)',
            totalClasses: 8,
            usedClasses: 3,
            avatarUrl: '/avatar-jiujitsu-kimono.png',
          },
        ]
      : member.id === 'demo-sergio'
        ? [
            {
              discipline: 'Boxeo',
              packName: 'Bono Toro Boxeo (8 clases)',
              totalClasses: 8,
              usedClasses: 5,
              avatarUrl: '/avatar-boxeo-guantes.png',
            },
          ]
        : member.id === 'demo-nuria'
          ? [
              {
                discipline: 'Jumping Fitness',
                packName: 'Bono Toro Jumping (8 clases)',
                totalClasses: 8,
                usedClasses: 2,
                avatarUrl: '/avatar-jumping-elastica.png',
              },
            ]
          : [];

  const activityPacks: ActivityPack[] =
    member.activityPacks && member.activityPacks.length > 0
      ? member.activityPacks
      : isCurrentSignedInSelf && params.currentMemberPacks && params.currentMemberPacks.length > 0
        ? params.currentMemberPacks
        : demoFallbackPacks;

  const totalRemainingPackClasses = activityPacks.reduce(
    (acc, pack) => acc + Math.max(0, pack.totalClasses - pack.usedClasses),
    0
  );

  const completedChallengesCount =
    typeof member.completedChallengesCount === 'number'
      ? member.completedChallengesCount
      : isCurrentSignedInSelf && typeof params.currentMemberCompletedChallenges === 'number'
        ? params.currentMemberCompletedChallenges
        : member.id === 'demo-alex'
          ? 4
          : member.id === 'demo-sergio'
            ? 3
            : member.id === 'demo-nuria'
              ? 2
              : 0;

  const monthlyAttendedCount = Math.max(attendedDays.length, Math.min(member.totalCheckIns, 26));
  const rentedLockers = findMemberRentedLockers(params.gymLockers ?? [], {
    id: member.id,
    uid: member.uid,
    memberCode: member.memberCode,
    memberNumber: member.memberNumber,
    lockerNumber: member.lockerNumber,
  });

  return {
    member,
    avatarUrl,
    isCurrentOnPayment: member.feeStatus === 'al-dia',
    attendanceBadge,
    attendedDays,
    recentWorkouts,
    recentMuscleGroupsToAvoid,
    freshMuscleGroupsSuggested,
    bookedClasses,
    assignedRoutinesCount,
    activityPacks,
    totalRemainingPackClasses,
    completedChallengesCount,
    monthlyAttendedCount,
    rentedLockers,
  };
}

const BASELINE_DEMO_CLASS_ATTENDEES: Record<ClassDiscipline, Array<{ id: string; name: string; alias: string; code: string }>> = {
  'Jiu-Jitsu': [
    { id: 'demo-alex', name: 'Alex Navarro', alias: 'ToroAlex', code: 'FD-042' },
    { id: 'demo-sergio', name: 'Sergio Vidal', alias: 'SergioBJJ', code: 'FD-033' },
    { id: 'demo-oscar', name: 'Óscar Poveda', alias: 'OscarP', code: 'FD-064' },
    { id: 'demo-patricia', name: 'Patricia Llorens', alias: 'PatriFit', code: 'FD-022' },
  ],
  Boxeo: [
    { id: 'demo-sergio', name: 'Sergio Vidal', alias: 'SergioBox', code: 'FD-033' },
    { id: 'demo-alex', name: 'Alex Navarro', alias: 'ToroAlex', code: 'FD-042' },
    { id: 'demo-laura', name: 'Laura Gómez', alias: 'LauraG', code: 'FD-051' },
    { id: 'demo-oscar', name: 'Óscar Poveda', alias: 'OscarP', code: 'FD-064' },
  ],
  'Jumping Fitness': [
    { id: 'demo-nuria', name: 'Nuria Alcaraz', alias: 'NuriaJump', code: 'FD-078' },
    { id: 'demo-laura', name: 'Laura Gómez', alias: 'LauraG', code: 'FD-051' },
    { id: 'demo-patricia', name: 'Patricia Llorens', alias: 'PatriFit', code: 'FD-022' },
    { id: 'demo-alex', name: 'Alex Navarro', alias: 'ToroAlex', code: 'FD-042' },
  ],
};

export function computeWeeklyClassDemand(params: {
  classes: GymClassSession[];
  liveBookings: LiveClassBookingDoc[];
  directoryMembers?: DirectoryMemberWithSource[];
}): WeeklyClassDemandReport {
  const { classes, liveBookings, directoryMembers = [] } = params;
  const memberAvatarMap = new Map<string, string>();
  directoryMembers.forEach((m) => {
    if (m.avatarUrl) {
      memberAvatarMap.set(m.id, m.avatarUrl);
      memberAvatarMap.set(m.uid, m.avatarUrl);
    }
  });

  const confirmedBookings = liveBookings.filter((b) => b.status === 'confirmada');

  const enriched: EnrichedClassDemandItem[] = classes.map((session) => {
    const liveForClass = confirmedBookings.filter((b) => b.classId === session.id);
    const seenMemberIds = new Set<string>();
    const attendees: ClassRosterAttendee[] = [];

    // Real cloud bookings always appear first
    for (const b of liveForClass) {
      if (seenMemberIds.has(b.memberId)) continue;
      seenMemberIds.add(b.memberId);
      attendees.push({
        id: b.id,
        memberId: b.memberId,
        name: b.memberName,
        alias: b.memberAlias,
        memberCode: b.memberCode,
        avatarUrl: b.memberAvatarUrl || memberAvatarMap.get(b.memberId),
        isLive: true,
      });
    }

    // Fill representative club roster names for baseline class capacity (clearly marked non-live)
    const demoPool = BASELINE_DEMO_CLASS_ATTENDEES[session.discipline] || [];
    for (const demoPerson of demoPool) {
      if (attendees.length >= Math.min(session.bookedCount, 5)) break;
      if (seenMemberIds.has(demoPerson.id)) continue;
      seenMemberIds.add(demoPerson.id);
      attendees.push({
        id: `base-${session.id}-${demoPerson.id}`,
        memberId: demoPerson.id,
        name: demoPerson.name,
        alias: demoPerson.alias,
        memberCode: demoPerson.code,
        isLive: false,
      });
    }

    const totalBooked = Math.min(
      session.capacity,
      Math.max(session.bookedCount, liveForClass.length)
    );
    const occupancyPct =
      session.capacity > 0 ? Math.round((totalBooked / session.capacity) * 100) : 0;

    return {
      session,
      totalBooked,
      occupancyPct,
      attendees,
    };
  });

  const dailyBars: WeeklyDayDemandBar[] = WEEK_DAYS.map((day) => {
    const dayItems = enriched.filter((item) => item.session.day === day);
    const byDiscipline: Record<ClassDiscipline, number> = {
      'Jiu-Jitsu': 0,
      Boxeo: 0,
      'Jumping Fitness': 0,
    };
    let totalBooked = 0;
    let totalCapacity = 0;
    for (const item of dayItems) {
      totalBooked += item.totalBooked;
      totalCapacity += item.session.capacity;
      byDiscipline[item.session.discipline] += item.totalBooked;
    }
    return {
      day,
      totalBooked,
      totalCapacity,
      occupancyPct: totalCapacity > 0 ? Math.round((totalBooked / totalCapacity) * 100) : 0,
      byDiscipline,
    };
  });

  const disciplines: ClassDiscipline[] = ['Jiu-Jitsu', 'Boxeo', 'Jumping Fitness'];
  const disciplineSummaries: DisciplineDemandSummary[] = disciplines
    .map((discipline) => {
      const items = enriched.filter((e) => e.session.discipline === discipline);
      const totalBooked = items.reduce((acc, i) => acc + i.totalBooked, 0);
      const totalCapacity = items.reduce((acc, i) => acc + i.session.capacity, 0);
      return {
        discipline,
        sessionsCount: items.length,
        totalBooked,
        totalCapacity,
        occupancyPct: totalCapacity > 0 ? Math.round((totalBooked / totalCapacity) * 100) : 0,
      };
    })
    .sort((a, b) => b.totalBooked - a.totalBooked || b.occupancyPct - a.occupancyPct);

  const rankedClasses = [...enriched].sort(
    (a, b) => b.occupancyPct - a.occupancyPct || b.totalBooked - a.totalBooked
  );

  const totalWeeklyBookings = enriched.reduce((acc, i) => acc + i.totalBooked, 0);
  const totalWeeklyCapacity = enriched.reduce((acc, i) => acc + i.session.capacity, 0);
  const averageOccupancyPct =
    totalWeeklyCapacity > 0 ? Math.round((totalWeeklyBookings / totalWeeklyCapacity) * 100) : 0;

  return {
    totalWeeklyBookings,
    totalWeeklyCapacity,
    averageOccupancyPct,
    topClass: rankedClasses[0] ?? null,
    topDiscipline: disciplineSummaries[0] ?? null,
    dailyBars,
    disciplineSummaries,
    rankedClasses,
  };
}
