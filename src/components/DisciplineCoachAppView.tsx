import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  QrCode,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BOXEO_BANNER_URL,
  BULL_AVATAR_URL,
  COACH_BOXEO_AVATAR,
  DISCIPLINE_COACH_PROFILES,
  JIUJITSU_BANNER_URL,
  PEPE_SENSEI_AVATAR,
  SINEGO_LOGO_URL,
  TORO_BOXEO_AVATAR,
  TORO_JIUJITSU_AVATAR,
} from '../data/seedData';
import type {
  DirectMessage,
  GymClassSession,
  StaffEmployee,
  StaffTimeLog,
} from '../types/gym';
import type { LiveClassBookingDoc, LiveGymMember } from '../services/liveGymService';
import {
  LiquidGlassBottomTabBar,
  LiquidGlassDockBar,
} from './ui/liquid-glass-nav';
import {
  DISCIPLINE_REMINDER_HOUR_OPTIONS,
  WEEK_DAYS_MON_FRI,
  buildCoachAutoReplyMessage,
  buildMonthlyCalendarGrid,
  buildPreClassConfirmationMessage,
  getCurrentWeekDatesMonSat,
  getDayLabelFromDate,
  isMorningClassTime,
  loadDisciplineCoachSettings,
  saveDisciplineCoachSettings,
  shouldTriggerPreClassReminder,
  type DisciplineCoachSettings,
  type MartialCoachDiscipline,
} from '../utils/disciplineCoachLogic';
import { buildStaffQrPayload, formatMinutesAsHours } from '../utils/direccionLogic';
import { BrandLogo } from './BrandLogo';
import { ClassAttendanceAnalyticsPanel } from './ClassAttendanceAnalyticsPanel';
import { RealQrCode } from './RealQrCode';
import { PWAInstallButton } from './PWAInstallPrompt';
import type { SendDirectMessageResult } from './CoachMessageThread';

type CoachTab = 'inicio' | 'calendario' | 'alumnos' | 'chat' | 'ajustes';

interface DisciplineCoachAppViewProps {
  discipline: MartialCoachDiscipline;
  classes: GymClassSession[];
  liveClassBookings: LiveClassBookingDoc[];
  liveMembers: LiveGymMember[];
  currentMemberProfile: {
    id: string;
    name: string;
    avatarUrl?: string;
    memberCode: string;
  };
  directMessages: DirectMessage[];
  onSendDirectMessage: (
    msg: Omit<DirectMessage, 'id' | 'timestampLabel'>
  ) => Promise<SendDirectMessageResult | void> | SendDirectMessageResult | void;
  staffEmployees: StaffEmployee[];
  staffTimeLogs: StaffTimeLog[];
  onManualStaffClock: (employee: StaffEmployee) => Promise<void> | void;
  authUser: User | null;
  isLiveAdmin: boolean;
  isSigningIn: boolean;
  onSignInGoogle: () => Promise<void>;
}

interface RosterStudent {
  id: string;
  name: string;
  memberCode: string;
  avatarUrl: string;
  planLabel: string;
  bookedClassIds: string[];
  confirmedAttendance: boolean;
}

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAY_HEADERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export const DisciplineCoachAppView: React.FC<DisciplineCoachAppViewProps> = ({
  discipline,
  classes,
  liveClassBookings,
  liveMembers,
  currentMemberProfile,
  directMessages,
  onSendDirectMessage,
  staffEmployees,
  staffTimeLogs,
  onManualStaffClock,
  authUser,
  isLiveAdmin,
  isSigningIn,
  onSignInGoogle,
}) => {
  const isJiuJitsu = discipline === 'Jiu-Jitsu';
  const coachId = isJiuJitsu ? 'coach-jiujitsu' : 'coach-boxeo';
  const coachProfile = DISCIPLINE_COACH_PROFILES[coachId];
  const employeeId = isJiuJitsu ? 'emp-pepe' : 'emp-diego';
  const bannerUrl = isJiuJitsu ? JIUJITSU_BANNER_URL : BOXEO_BANNER_URL;
  const toroMascotUrl = isJiuJitsu ? TORO_JIUJITSU_AVATAR : TORO_BOXEO_AVATAR;
  const coachPortraitUrl = isJiuJitsu ? PEPE_SENSEI_AVATAR : COACH_BOXEO_AVATAR;
  const appId = isJiuJitsu ? 'coach-jiujitsu' : 'coach-boxeo';

  const staffEmployee: StaffEmployee = useMemo(() => {
    const found = staffEmployees.find((e) => e.id === employeeId);
    if (found) return found;
    return {
      id: employeeId,
      name: coachProfile.name,
      role: coachProfile.role,
      avatarUrl: coachPortraitUrl,
      defaultShiftLabel: '09:00 - 13:00 / 16:00 - 20:45',
    };
  }, [staffEmployees, employeeId, coachProfile.name, coachProfile.role, coachPortraitUrl]);

  const [activeTab, setActiveTab] = useState<CoachTab>('inicio');
  const [selectedDay, setSelectedDay] = useState<GymClassSession['day']>(() => {
    const today = getDayLabelFromDate(new Date());
    return today === 'Dom' || today === 'Sáb' ? 'Lun' : today;
  });
  const [calendarViewMode, setCalendarViewMode] = useState<'semanal' | 'mensual'>('semanal');
  const [calendarMonthDate, setCalendarMonthDate] = useState<Date>(() => new Date());
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedChatStudentId, setSelectedChatStudentId] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [clockBusy, setClockBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [manualConfirmedKeys, setManualConfirmedKeys] = useState<Record<string, boolean>>({});
  const [settings, setSettings] = useState<DisciplineCoachSettings>(() =>
    loadDisciplineCoachSettings(discipline)
  );

  // Deduplication set for automatic pre-class confirmation reminders
  const sentReminderKeysRef = useRef<Set<string>>(new Set());

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 4500);
  };

  useEffect(() => {
    setSettings(loadDisciplineCoachSettings(discipline));
  }, [discipline]);

  const handleUpdateSettings = (patch: Partial<DisciplineCoachSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveDisciplineCoachSettings(discipline, next);
      return next;
    });
  };

  const weekDates = useMemo(() => getCurrentWeekDatesMonSat(new Date()), []);

  // All classes belonging to this discipline
  const disciplineClasses = useMemo(
    () => classes.filter((c) => c.discipline === discipline),
    [classes, discipline]
  );

  // Active confirmed bookings for this discipline from Firestore
  const activeLiveBookings = useMemo(
    () =>
      liveClassBookings.filter(
        (b) => b.discipline === discipline && b.status === 'confirmada'
      ),
    [liveClassBookings, discipline]
  );

  // Live incoming reservation detector: notify Sensei/Coach immediately when a new booking arrives
  const seenBookingIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (seenBookingIdsRef.current === null) {
      seenBookingIdsRef.current = new Set(activeLiveBookings.map((b) => b.id));
      return;
    }
    const newlyArrived = activeLiveBookings.filter(
      (b) => !seenBookingIdsRef.current!.has(b.id)
    );
    activeLiveBookings.forEach((b) => seenBookingIdsRef.current!.add(b.id));
    if (newlyArrived.length > 0) {
      const latest = newlyArrived[0];
      showToast(
        `¡Nueva reserva en clase! ${latest.memberName} se ha apuntado a ${latest.classTitle} (${latest.day} ${latest.time}).`
      );
    }
  }, [activeLiveBookings]);

  // Build unified student directory for this discipline
  const disciplineStudents = useMemo<RosterStudent[]>(() => {
    const map = new Map<string, RosterStudent>();

    const upsert = (student: Omit<RosterStudent, 'bookedClassIds' | 'confirmedAttendance'>) => {
      if (!map.has(student.id)) {
        map.set(student.id, {
          ...student,
          bookedClassIds: [],
          confirmedAttendance: false,
        });
      }
    };

    // 1. Add all real members who have this discipline, Premium, or bookings
    liveMembers.forEach((m) => {
      const hasAccess =
        m.tier === discipline ||
        m.tier === 'Premium' ||
        activeLiveBookings.some((b) => b.memberId === m.id);
      if (hasAccess) {
        upsert({
          id: m.id,
          name: m.name,
          memberCode: m.memberCode,
          avatarUrl: m.avatarUrl || BULL_AVATAR_URL,
          planLabel: m.tier,
        });
      }
    });

    // 2. Add any member from live bookings (even if not in liveMembers yet)
    activeLiveBookings.forEach((b) => {
      upsert({
        id: b.memberId,
        name: b.memberName,
        memberCode: b.memberCode,
        avatarUrl: b.memberAvatarUrl || BULL_AVATAR_URL,
        planLabel: discipline,
      });
      const existing = map.get(b.memberId);
      if (existing && !existing.bookedClassIds.includes(b.classId)) {
        existing.bookedClassIds.push(b.classId);
      }
    });

    // 3. Add local current user if booked into any discipline class or has chat messages
    const currentUserBookedClasses = disciplineClasses.filter((c) => c.isBookedByUser);
    const hasCurrentUserChat = directMessages.some(
      (m) =>
        m.coachId === coachId &&
        (m.memberId === 'current-user' || m.memberId === currentMemberProfile.id)
    );
    if (currentUserBookedClasses.length > 0 || hasCurrentUserChat) {
      upsert({
        id: currentMemberProfile.id,
        name: currentMemberProfile.name,
        memberCode: currentMemberProfile.memberCode,
        avatarUrl: currentMemberProfile.avatarUrl || BULL_AVATAR_URL,
        planLabel: discipline,
      });
      const entry = map.get(currentMemberProfile.id)!;
      currentUserBookedClasses.forEach((c) => {
        if (!entry.bookedClassIds.includes(c.id)) {
          entry.bookedClassIds.push(c.id);
        }
      });
    }

    // 4. Also add anyone who has sent real messages to this coachId
    directMessages
      .filter((m) => m.coachId === coachId)
      .forEach((m) => {
        const targetId = m.memberId === 'current-user' ? currentMemberProfile.id : m.memberId;
        if (!map.has(targetId)) {
          upsert({
            id: targetId,
            name: m.senderRole === 'member' ? m.senderName : 'Socio FitnessDreams',
            memberCode: 'FD-SOCIO',
            avatarUrl: m.senderAvatar || BULL_AVATAR_URL,
            planLabel: discipline,
          });
        }
      });

    return Array.from(map.values());
  }, [
    liveMembers,
    activeLiveBookings,
    discipline,
    disciplineClasses,
    directMessages,
    coachId,
    currentMemberProfile,
  ]);

  // Helper to get enrolled students for a specific class session
  const getEnrolledStudentsForSession = (session: GymClassSession): RosterStudent[] => {
    const enrolled: RosterStudent[] = [];
    const seen = new Set<string>();

    // Real Firestore bookings for this class
    activeLiveBookings
      .filter((b) => b.classId === session.id)
      .forEach((b) => {
        if (seen.has(b.memberId)) return;
        seen.add(b.memberId);
        const dirEntry = disciplineStudents.find((s) => s.id === b.memberId);
        const key = `${session.id}_${b.memberId}`;
        const confirmedViaChat = directMessages.some(
          (msg) =>
            msg.coachId === coachId &&
            (msg.memberId === b.memberId ||
              (b.memberId === currentMemberProfile.id && msg.memberId === 'current-user')) &&
            msg.senderRole === 'member' &&
            (msg.text || '').toLowerCase().includes('confirmo')
        );
        enrolled.push({
          id: b.memberId,
          name: dirEntry?.name || b.memberName,
          memberCode: dirEntry?.memberCode || b.memberCode,
          avatarUrl: dirEntry?.avatarUrl || b.memberAvatarUrl || BULL_AVATAR_URL,
          planLabel: dirEntry?.planLabel || discipline,
          bookedClassIds: [session.id],
          confirmedAttendance:
            manualConfirmedKeys[key] !== undefined
              ? manualConfirmedKeys[key]
              : confirmedViaChat,
        });
      });

    // Local booking by current profile
    if (session.isBookedByUser && !seen.has(currentMemberProfile.id)) {
      seen.add(currentMemberProfile.id);
      const key = `${session.id}_${currentMemberProfile.id}`;
      const confirmedViaChat = directMessages.some(
        (msg) =>
          msg.coachId === coachId &&
          (msg.memberId === currentMemberProfile.id || msg.memberId === 'current-user') &&
          msg.senderRole === 'member' &&
          (msg.text || '').toLowerCase().includes('confirmo')
      );
      enrolled.push({
        id: currentMemberProfile.id,
        name: currentMemberProfile.name,
        memberCode: currentMemberProfile.memberCode,
        avatarUrl: currentMemberProfile.avatarUrl || BULL_AVATAR_URL,
        planLabel: discipline,
        bookedClassIds: [session.id],
        confirmedAttendance:
          manualConfirmedKeys[key] !== undefined ? manualConfirmedKeys[key] : confirmedViaChat,
      });
    }

    return enrolled;
  };

  // Automatic pre-class attendance confirmation reminder checker (runs every 60s)
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      disciplineClasses.forEach((session) => {
        const realBookingsForSession = activeLiveBookings.filter(
          (b) => b.classId === session.id
        );
        const targets: Array<{ id: string; name: string }> = realBookingsForSession.map((b) => ({
          id: b.memberId,
          name: b.memberName,
        }));
        if (
          session.isBookedByUser &&
          !targets.some((t) => t.id === currentMemberProfile.id)
        ) {
          targets.push({ id: currentMemberProfile.id, name: currentMemberProfile.name });
        }

        targets.forEach((student) => {
          const evalResult = shouldTriggerPreClassReminder({
            session,
            memberId: student.id,
            now,
            reminderHoursBefore: settings.reminderHoursBefore,
            sentKeys: sentReminderKeysRef.current,
          });
          if (evalResult.shouldSend) {
            sentReminderKeysRef.current.add(evalResult.dedupeKey);
            const text = buildPreClassConfirmationMessage(
              discipline,
              session,
              student.name,
              settings.reminderHoursBefore
            );
            void onSendDirectMessage({
              coachId,
              memberId: student.id,
              senderRole: 'coach',
              senderName: coachProfile.name,
              senderAvatar: coachPortraitUrl,
              kind: 'text',
              text,
              topicTag: 'Seguimiento',
            });
          }
        });
      });
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 60_000);
    return () => window.clearInterval(timer);
  }, [
    disciplineClasses,
    activeLiveBookings,
    currentMemberProfile.id,
    currentMemberProfile.name,
    settings.reminderHoursBefore,
    discipline,
    coachId,
    coachProfile.name,
    coachPortraitUrl,
    onSendDirectMessage,
  ]);

  // Day's classes split by morning (09:00–13:00) and afternoon (16:00–22:00)
  const daySessions = useMemo(
    () =>
      disciplineClasses
        .filter((c) => c.day === selectedDay)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [disciplineClasses, selectedDay]
  );

  const morningDaySessions = useMemo(
    () => daySessions.filter((s) => isMorningClassTime(s.time)),
    [daySessions]
  );

  const afternoonDaySessions = useMemo(
    () => daySessions.filter((s) => !isMorningClassTime(s.time)),
    [daySessions]
  );

  const selectedSession = useMemo(
    () => disciplineClasses.find((c) => c.id === selectedSessionId) ?? null,
    [disciplineClasses, selectedSessionId]
  );

  const selectedSessionRoster = useMemo(
    () => (selectedSession ? getEnrolledStudentsForSession(selectedSession) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSession, activeLiveBookings, disciplineStudents, manualConfirmedKeys, directMessages]
  );

  // Staff time clock status for this coach
  const coachTodayOpenShift = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return staffTimeLogs.find(
      (log) =>
        log.employeeId === staffEmployee.id &&
        log.dateIso === todayIso &&
        !log.clockOutIso
    );
  }, [staffTimeLogs, staffEmployee.id]);

  const coachRecentShifts = useMemo(
    () =>
      staffTimeLogs
        .filter((log) => log.employeeId === staffEmployee.id)
        .slice(0, 6),
    [staffTimeLogs, staffEmployee.id]
  );

  const staffQrPayload = useMemo(
    () => buildStaffQrPayload(staffEmployee.id, staffEmployee.name),
    [staffEmployee.id, staffEmployee.name]
  );

  const handleToggleClock = async () => {
    setClockBusy(true);
    try {
      await onManualStaffClock(staffEmployee);
      showToast(
        coachTodayOpenShift
          ? `Salida fichada para ${staffEmployee.name}. ¡Buen trabajo hoy!`
          : `Entrada fichada para ${staffEmployee.name}. ¡A entrenar!`
      );
    } finally {
      setClockBusy(false);
    }
  };

  // Monthly calendar cells (100% real reconciled bookings — no double counting)
  const monthlyCells = useMemo(
    () =>
      buildMonthlyCalendarGrid(
        calendarMonthDate.getFullYear(),
        calendarMonthDate.getMonth(),
        disciplineClasses
      ),
    [calendarMonthDate, disciplineClasses]
  );

  // Chat messages for this discipline coach
  const coachMessages = useMemo(
    () => directMessages.filter((m) => m.coachId === coachId),
    [directMessages, coachId]
  );

  // Default selected student for chat
  const activeChatStudent = useMemo(() => {
    if (selectedChatStudentId) {
      const exact = disciplineStudents.find((s) => s.id === selectedChatStudentId);
      if (exact) return exact;
    }
    return disciplineStudents[0] ?? null;
  }, [selectedChatStudentId, disciplineStudents]);

  const activeThreadMessages = useMemo(() => {
    if (!activeChatStudent) return [];
    return coachMessages.filter(
      (m) =>
        m.memberId === activeChatStudent.id ||
        (activeChatStudent.id === currentMemberProfile.id && m.memberId === 'current-user')
    );
  }, [coachMessages, activeChatStudent, currentMemberProfile.id]);

  const handleSendChatMessage = async (textOverride?: string) => {
    const text = (textOverride ?? chatDraft).trim();
    if (!text || !activeChatStudent) return;
    setIsSendingChat(true);
    try {
      await onSendDirectMessage({
        coachId,
        memberId: activeChatStudent.id,
        senderRole: 'coach',
        senderName: coachProfile.name,
        senderAvatar: coachPortraitUrl,
        kind: 'text',
        text,
        topicTag: 'Mensaje directo',
      });
      if (!textOverride) setChatDraft('');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleSendClassConfirmationPing = async (session: GymClassSession) => {
    const roster = getEnrolledStudentsForSession(session);
    const pendingStudents = roster.filter((s) => !s.confirmedAttendance);
    const recipients = pendingStudents.length > 0 ? pendingStudents : roster.slice(0, 3);
    if (recipients.length === 0) {
      showToast('No hay alumnos inscritos en esta clase todavía.');
      return;
    }
    for (const student of recipients) {
      const msg = buildPreClassConfirmationMessage(
        discipline,
        session,
        student.name,
        settings.reminderHoursBefore
      );
      await onSendDirectMessage({
        coachId,
        memberId: student.id,
        senderRole: 'coach',
        senderName: coachProfile.name,
        senderAvatar: coachPortraitUrl,
        kind: 'text',
        text: msg,
        topicTag: 'Seguimiento',
      });
    }
    showToast(
      `Aviso de confirmación enviado a ${recipients.length} ${
        recipients.length === 1 ? 'alumno' : 'alumnos'
      } de ${session.title} (${session.day} ${session.time}).`
    );
  };

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return disciplineStudents;
    return disciplineStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.memberCode.toLowerCase().includes(q) ||
        s.planLabel.toLowerCase().includes(q)
    );
  }, [disciplineStudents, studentSearch]);

  const totalDayBookings = useMemo(
    () => daySessions.reduce((sum, s) => sum + s.bookedCount, 0),
    [daySessions]
  );

  const navItems: Array<{ id: CoachTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'inicio', label: 'Inicio', icon: Home },
    { id: 'calendario', label: 'Calendario', icon: CalendarDays },
    { id: 'alumnos', label: 'Alumnos', icon: Users },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'ajustes', label: 'Ajustes', icon: Settings },
  ];

  const renderSessionCard = (session: GymClassSession) => {
    const roster = getEnrolledStudentsForSession(session);
    const confirmedCount = roster.filter((s) => s.confirmedAttendance).length;
    const totalShown = Math.max(session.bookedCount, roster.length);

    return (
      <button
        key={session.id}
        type="button"
        onClick={() => setSelectedSessionId(session.id)}
        className="w-full text-left rounded-2xl overflow-hidden bg-[#10131C] border border-white/10 hover:border-red-500/55 transition-all group cursor-pointer"
      >
        <div className="relative h-24 w-full overflow-hidden">
          <img
            src={bannerUrl}
            alt={`${session.title} · ${discipline}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#10131C] via-[#10131C]/55 to-transparent" />
          <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
            <span className="text-xs font-mono font-bold text-white bg-black/70 px-2.5 py-1 rounded-lg border border-white/15 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-red-400" />
              {session.time} · {session.durationMin}m
            </span>
            <span className="text-[11px] font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 px-2.5 py-1 rounded-lg">
              {totalShown} / {session.capacity} alumnos
            </span>
          </div>
          <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between gap-2">
            <h3 className="text-base sm:text-lg font-bold text-white leading-tight truncate">
              {session.title}
            </h3>
            <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
          </div>
        </div>

        <div className="p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center -space-x-2">
            {roster.length === 0 ? (
              <span className="text-xs text-slate-500">Sin reservas aún</span>
            ) : (
              <>
                {roster.slice(0, 4).map((st) => (
                  <img
                    key={st.id}
                    src={st.avatarUrl}
                    alt={st.name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border-2 border-[#10131C]"
                  />
                ))}
                {totalShown > 4 && (
                  <span className="w-8 h-8 rounded-full bg-[#192030] border-2 border-[#10131C] text-[10px] font-mono font-bold text-slate-200 flex items-center justify-center">
                    +{totalShown - 4}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            {roster.length > 0 && (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {confirmedCount} confirm.
              </span>
            )}
            <span className="text-red-400 font-bold">Ver lista</span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#07080C] text-[#F1F5F9] flex flex-col pb-28 lg:pb-8">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-[#07080C]/95 backdrop-blur-md border-b border-red-600/35">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3">
          {/* Brand Crest: SIN EGO + FitnessDreams + Toro */}
          <div className="flex items-center gap-2.5 min-w-0">
            {isJiuJitsu ? (
              <img
                src={SINEGO_LOGO_URL}
                alt="Logo SIN EGO Brazilian Jiu-Jitsu"
                referrerPolicy="no-referrer"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-red-500/80 bg-white shrink-0"
              />
            ) : (
              <img
                src={TORO_BOXEO_AVATAR}
                alt="Logo Toro Boxeo FitnessDreams"
                referrerPolicy="no-referrer"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-red-500/80 shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-black tracking-wide text-white truncate">
                {isJiuJitsu ? 'SIN EGO · JIU-JITSU' : 'FITNESSDREAMS · BOXEO'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {coachProfile.name} · FitnessDreams Benidorm
              </p>
            </div>
          </div>

          {/* Desktop Navigation (>= lg) in Liquid Glass Dock */}
          <div className="hidden lg:flex">
            <LiquidGlassDockBar
              items={navItems}
              activeId={activeTab}
              onSelect={(id) => setActiveTab(id)}
              tone="crimson"
              role="navigation"
              variant="header"
              ariaLabel="Navegación App Coach"
            />
          </div>

          {/* Right Action Cluster: Install App + QR Turnstile */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact appId={appId} />
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              aria-label="Abrir mi código QR de acceso y fichaje"
              className="min-h-[40px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>Mi QR</span>
            </button>
            <div className="hidden sm:block">
              <BrandLogo variant="mark" size={32} />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
        {toastMsg && (
          <div
            role="status"
            className="rounded-xl bg-emerald-950/90 border border-emerald-500/50 px-4 py-3 text-xs sm:text-sm text-emerald-100 flex items-center justify-between gap-3"
          >
            <span>{toastMsg}</span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-emerald-300 hover:text-white font-bold cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 1: INICIO / MIS CLASES                                         */}
        {/* ================================================================= */}
        {activeTab === 'inicio' && (
          <div className="space-y-5">
            {/* Coach Identity Hero Card (Pepe in Kimono + SIN EGO + FitnessDreams + Toro) */}
            <section className="rounded-2xl bg-gradient-to-br from-[#121621] via-[#0D1018] to-[#170A0D] border border-red-500/30 p-4 sm:p-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={coachPortraitUrl}
                    alt={
                      isJiuJitsu
                        ? 'Sensei Pepe con kimono de Jiu-Jitsu SIN EGO'
                        : 'Coach Diego Morales · FitnessDreams Boxeo'
                    }
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover object-top border-2 border-red-500/80 shadow-lg shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-red-400">
                        {isJiuJitsu ? 'SIN EGO BRAZILIAN JIU-JITSU' : 'FITNESSDREAMS BOXEO'}
                      </span>
                      <span className="text-xs text-slate-500">×</span>
                      <span className="text-xs font-bold text-[#33C1FF]">
                        FITNESSDREAMS BENIDORM
                      </span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                      {coachProfile.name}
                    </h1>
                    <p className="text-xs text-slate-300">
                      {daySessions.length} clases hoy ({selectedDay}) · {totalDayBookings}{' '}
                      {totalDayBookings === 1 ? 'plaza ocupada' : 'plazas ocupadas'} · Aviso{' '}
                      {settings.reminderHoursBefore}h antes
                    </p>
                  </div>
                </div>

                {/* Partner Logos + 1-Tap Shift Clock */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl px-2.5 py-2">
                    {isJiuJitsu && (
                      <img
                        src={SINEGO_LOGO_URL}
                        alt="Logo SIN EGO Jiu-Jitsu"
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover bg-white border border-red-500/50"
                      />
                    )}
                    <img
                      src={toroMascotUrl}
                      alt={isJiuJitsu ? 'Toro con kimono Jiu-Jitsu' : 'Toro con guantes Boxeo'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-xl object-cover border border-[#00A8FF]/50"
                    />
                    <img
                      src={BULL_AVATAR_URL}
                      alt="Logo FitnessDreams"
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-xl object-cover border border-white/20"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={clockBusy}
                    onClick={() => void handleToggleClock()}
                    className={`min-h-[46px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                      coachTodayOpenShift
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-200'
                        : 'bg-red-600 hover:bg-red-500 text-white'
                    }`}
                  >
                    {coachTodayOpenShift ? (
                      <>
                        <LogOut className="w-4 h-4" />
                        Fichar salida (desde {coachTodayOpenShift.clockInLabel})
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        Fichar entrada
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {disciplineClasses.length === 0 ? (
              <section className="rounded-2xl bg-[#10131C] border border-amber-400/35 p-6 sm:p-8 text-center space-y-2.5">
                <Clock className="w-8 h-8 text-amber-300 mx-auto" />
                <h2 className="text-xl font-bold text-white">
                  Horarios de {discipline} por confirmar
                </h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Las clases semanales de {discipline} todavía están pendientes de confirmación por dirección. En cuanto se confirmen aparecerán aquí automáticamente.
                </p>
              </section>
            ) : (
              <>
                {/* Mon–Fri Day Selector */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-bold text-white">Mis Clases · Lun–Vie</h2>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('calendario');
                          setCalendarViewMode('semanal');
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-red-600/20 hover:bg-red-600/35 border border-red-500/40 text-xs font-bold text-red-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5 text-red-400" />
                        Gráfica aforo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('calendario');
                          setCalendarViewMode('mensual');
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-white/6 hover:bg-white/12 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 text-red-400" />
                        Ver mes
                      </button>
                    </div>
                  </div>

                  <div
                    className="grid grid-cols-5 gap-2"
                    role="tablist"
                    aria-label="Seleccionar día de la semana"
                  >
                    {WEEK_DAYS_MON_FRI.map((day) => {
                      const info = weekDates[day];
                      const active = selectedDay === day;
                      return (
                        <button
                          key={day}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedDay(day)}
                          className={`min-h-[60px] rounded-2xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                            active
                              ? 'bg-red-600 border-red-500 text-white shadow-lg shadow-red-900/40'
                              : 'bg-[#10131C] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <span className={`text-[11px] font-semibold ${active ? 'text-red-100' : 'text-slate-400'}`}>
                            {day}
                          </span>
                          <span className="text-lg font-black font-mono leading-tight">
                            {info.dateNum}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Morning Block (09:00–13:00 · 4 clases) */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sun className="w-4 h-4 text-amber-300" />
                      Mañana · 09:00 a 13:00
                    </h3>
                    <span className="text-xs font-mono text-slate-400">
                      {morningDaySessions.length} clases
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {morningDaySessions.map(renderSessionCard)}
                  </div>
                </section>

                {/* Afternoon Block (16:00–20:45 · 4 clases) */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Moon className="w-4 h-4 text-[#33C1FF]" />
                      Tarde · 16:00 a 20:45
                    </h3>
                    <span className="text-xs font-mono text-slate-400">
                      {afternoonDaySessions.length} clases
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {afternoonDaySessions.map(renderSessionCard)}
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: CALENDARIO (SEMANAL + MENSUAL)                              */}
        {/* ================================================================= */}
        {activeTab === 'calendario' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-black text-white">Calendario de Reservas</h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Control semanal y mensual de alumnos inscritos en {discipline} (Lun–Vie).
                </p>
              </div>
              <div
                className="inline-flex p-1 rounded-xl bg-[#10131C] border border-white/10 self-start"
                role="tablist"
                aria-label="Cambiar vista semanal o mensual"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={calendarViewMode === 'semanal'}
                  onClick={() => setCalendarViewMode('semanal')}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-bold cursor-pointer ${
                    calendarViewMode === 'semanal'
                      ? 'bg-red-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Semanal
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={calendarViewMode === 'mensual'}
                  onClick={() => setCalendarViewMode('mensual')}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-bold cursor-pointer ${
                    calendarViewMode === 'mensual'
                      ? 'bg-red-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Mensual
                </button>
              </div>
            </div>

            {/* Live Attendance & Occupancy Bar Chart (Día / Semana / Mes) */}
            <ClassAttendanceAnalyticsPanel
              classes={disciplineClasses}
              liveBookings={activeLiveBookings}
              lockedDiscipline={discipline}
              accentTheme="crimson"
              title={`Asistencia y Aforo · ${discipline}`}
              subtitle="Compara asistencia real por día, semana o mes para detectar las clases con más y menos aforo."
            />

            {calendarViewMode === 'semanal' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {WEEK_DAYS_MON_FRI.map((day) => {
                  const sessions = disciplineClasses
                    .filter((c) => c.day === day)
                    .sort((a, b) => a.time.localeCompare(b.time));
                  const totalDay = sessions.reduce((acc, s) => acc + s.bookedCount, 0);
                  return (
                    <div
                      key={day}
                      className="rounded-2xl bg-[#10131C] border border-white/10 overflow-hidden"
                    >
                      <div className="px-4 py-3 bg-[#151926] border-b border-white/10 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-bold text-white">
                            {weekDates[day].fullDateLabel}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            4 mañana · 4 tarde
                          </p>
                        </div>
                        <span className="text-xs font-mono font-bold text-red-400">
                          {totalDay} alum.
                        </span>
                      </div>
                      <div className="divide-y divide-white/8">
                        {sessions.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSelectedSessionId(s.id)}
                            className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/5 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-mono font-bold text-[#33C1FF]">
                                {s.time}
                              </p>
                              <p className="text-xs font-semibold text-white truncate">
                                {s.title}
                              </p>
                            </div>
                            <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">
                              {s.bookedCount}/{s.capacity}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#10131C] border border-white/10 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonthDate(
                        (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                      )
                    }
                    aria-label="Mes anterior"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white/6 hover:bg-white/12 flex items-center justify-center text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-lg font-bold text-white">
                    {MONTH_NAMES_ES[calendarMonthDate.getMonth()]}{' '}
                    {calendarMonthDate.getFullYear()}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonthDate(
                        (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                      )
                    }
                    aria-label="Mes siguiente"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white/6 hover:bg-white/12 flex items-center justify-center text-white cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400">
                  {WEEKDAY_HEADERS.map((w) => (
                    <div key={w} className="py-1">
                      {w}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {monthlyCells.map((cell) => {
                    const isRestDay = cell.dayLabel === 'Dom' || cell.classCount === 0;
                    return (
                      <button
                        key={cell.dateIso}
                        type="button"
                        disabled={isRestDay}
                        onClick={() => {
                          if (!isRestDay && cell.dayLabel !== 'Dom') {
                            setSelectedDay(cell.dayLabel);
                            setActiveTab('inicio');
                          }
                        }}
                        className={`min-h-[62px] sm:min-h-[76px] rounded-xl border p-1.5 sm:p-2 flex flex-col items-center justify-between transition-colors ${
                          isRestDay
                            ? 'bg-[#090B10] border-white/5 opacity-35 cursor-default'
                            : cell.isToday
                              ? 'bg-red-600/25 border-red-500 text-white cursor-pointer'
                              : cell.isCurrentMonth
                                ? 'bg-[#0B0E15] border-white/10 hover:border-red-500/50 text-white cursor-pointer'
                                : 'bg-[#080A0F] border-white/5 opacity-45 cursor-pointer'
                        }`}
                      >
                        <span className="text-xs sm:text-sm font-mono font-bold">
                          {cell.dayNumber}
                        </span>
                        {!isRestDay && (
                          <div className="text-center leading-tight">
                            <p className="text-[10px] font-mono text-emerald-400 font-bold">
                              {cell.totalBooked} alum
                            </p>
                            <p className="hidden sm:block text-[9px] text-slate-400">
                              {cell.classCount} clases
                            </p>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: ALUMNOS (Matching Reference Mockup Screen 5)                */}
        {/* ================================================================= */}
        {activeTab === 'alumnos' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-black text-white">Alumnos de {discipline}</h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  {disciplineStudents.length} alumnos activos en tu disciplina.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Buscar alumno..."
                  aria-label="Buscar alumno"
                  className="w-full min-h-[44px] rounded-xl bg-[#10131C] border border-white/12 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-[#10131C] border border-white/10 divide-y divide-white/8 overflow-hidden">
              {filteredStudents.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <Users className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-200">
                    Sin alumnos registrados en {discipline} todavía
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Cuando los socios contraten tu plan o reserven clase desde su App Socio aparecerán aquí automáticamente.
                  </p>
                </div>
              ) : (
                filteredStudents.map((st) => {
                  const msgCount = coachMessages.filter(
                    (m) =>
                      m.memberId === st.id ||
                      (st.id === currentMemberProfile.id && m.memberId === 'current-user')
                  ).length;

                  return (
                    <div
                      key={st.id}
                      className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={st.avatarUrl}
                          alt={st.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover border border-white/15 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{st.name}</p>
                          <p className="text-xs text-slate-400 truncate">
                            {st.planLabel} · {st.memberCode}
                            {st.bookedClassIds.length > 0
                              ? ` · ${st.bookedClassIds.length} reserva(s)`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedChatStudentId(st.id);
                          setActiveTab('chat');
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-red-600/20 hover:bg-red-600 border border-red-500/45 text-red-200 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>Chat{msgCount > 0 ? ` (${msgCount})` : ''}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: CHAT CON ALUMNOS (Matching Reference Mockup Screen 4)       */}
        {/* ================================================================= */}
        {activeTab === 'chat' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Student Conversations List */}
            <aside className="lg:col-span-4 rounded-2xl bg-[#10131C] border border-white/10 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10">
                <h2 className="text-sm font-bold text-white">Chats con Alumnos</h2>
                <p className="text-[11px] text-slate-400">
                  Reservas automáticas y confirmaciones de asistencia
                </p>
              </div>
              <div className="max-h-[260px] lg:max-h-[520px] overflow-y-auto divide-y divide-white/8">
                {disciplineStudents.map((st) => {
                  const isActive = activeChatStudent?.id === st.id;
                  const thread = coachMessages.filter(
                    (m) =>
                      m.memberId === st.id ||
                      (st.id === currentMemberProfile.id && m.memberId === 'current-user')
                  );
                  const lastMsg = thread[thread.length - 1];

                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedChatStudentId(st.id)}
                      className={`w-full p-3.5 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                        isActive ? 'bg-red-600/20' : 'hover:bg-white/5'
                      }`}
                    >
                      <img
                        src={st.avatarUrl}
                        alt={st.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-white truncate">{st.name}</p>
                          {thread.length > 0 && (
                            <span className="text-[10px] font-mono text-red-400 font-bold">
                              {thread.length}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {lastMsg?.text || 'Sin mensajes todavía'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Active Chat Window */}
            <section className="lg:col-span-8 rounded-2xl bg-[#10131C] border border-white/10 flex flex-col min-h-[460px] max-h-[620px] overflow-hidden">
              {activeChatStudent ? (
                <>
                  <div className="px-4 py-3 bg-[#151926] border-b border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={activeChatStudent.avatarUrl}
                        alt={activeChatStudent.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border border-red-500/50 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          {activeChatStudent.name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {activeChatStudent.planLabel} · {activeChatStudent.memberCode}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-400 shrink-0">
                      Auto-respuesta: {settings.autoReplyEnabled ? 'Activa' : 'Manual'}
                    </span>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#080A0F]">
                    {activeThreadMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
                        <MessageSquare className="w-8 h-8 text-slate-600" />
                        <p className="text-sm font-semibold text-slate-300">
                          Aún no hay mensajes con {activeChatStudent.name}
                        </p>
                        <p className="text-xs text-slate-500 max-w-sm">
                          Cuando reserve clase recibirás aquí su aviso y se enviará automáticamente «OK, let&apos;s fight!!!».
                        </p>
                      </div>
                    ) : (
                      activeThreadMessages.map((msg) => {
                        const isMine = msg.senderRole === 'coach';
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[82%] rounded-2xl px-4 py-2.5 space-y-1 ${
                                isMine
                                  ? 'bg-red-700 text-white rounded-br-sm'
                                  : 'bg-[#191E2A] text-slate-100 border border-white/10 rounded-bl-sm'
                              }`}
                            >
                              <p className="text-[10px] font-bold opacity-80">
                                {msg.senderName}
                              </p>
                              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                                {msg.text}
                              </p>
                              <p className="text-[10px] opacity-70 text-right font-mono">
                                {msg.timestampLabel}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Quick Combat Replies */}
                  <div className="px-3 py-2 bg-[#121622] border-t border-white/8 flex items-center gap-2 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() =>
                        void handleSendChatMessage(
                          buildCoachAutoReplyMessage(
                            discipline,
                            activeChatStudent.name,
                            settings.autoReplyText
                          )
                        )
                      }
                      className="min-h-[36px] px-3 rounded-lg bg-red-600/20 hover:bg-red-600/40 border border-red-500/40 text-[11px] font-bold text-red-200 whitespace-nowrap cursor-pointer"
                    >
                      OK, let&apos;s fight!!! 🔥
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleSendChatMessage(
                          isJiuJitsu
                            ? `OSS ${activeChatStudent.name.split(' ')[0]}! ¿Confirmas asistencia para la clase de hoy en el tatami?`
                            : `¡Hola ${activeChatStudent.name.split(' ')[0]}! ¿Confirmas asistencia para la clase de boxeo de hoy?`
                        )
                      }
                      className="min-h-[36px] px-3 rounded-lg bg-white/8 hover:bg-white/14 text-[11px] font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
                    >
                      ¿Confirmas asistencia hoy?
                    </button>
                  </div>

                  {/* Composer */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendChatMessage();
                    }}
                    className="p-3 bg-[#10131C] border-t border-white/10 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      placeholder={`Escribe a ${activeChatStudent.name}...`}
                      aria-label="Escribe un mensaje al alumno"
                      className="flex-1 min-h-[44px] rounded-xl bg-[#07080C] border border-white/12 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                    />
                    <button
                      type="submit"
                      disabled={isSendingChat || !chatDraft.trim()}
                      aria-label="Enviar mensaje"
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-45 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              ) : (
                <div className="p-8 text-center text-sm text-slate-400">
                  Selecciona un alumno para ver el chat.
                </div>
              )}
            </section>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 5: AJUSTES, QR FICHAJE Y RECORDATORIOS                         */}
        {/* ================================================================= */}
        {activeTab === 'ajustes' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Card 1: Automatic Attendance Reminder Hours + Auto Reply */}
            <section className="rounded-2xl bg-[#10131C] border border-white/10 p-5 space-y-5">
              <div className="flex items-start gap-3">
                <BellRing className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Aviso Automático de Confirmación
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Define cuántas horas antes de cada clase la app enviará automáticamente el mensaje al alumno para confirmar asistencia.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-300">
                  Enviar aviso automático antes de la clase:
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {DISCIPLINE_REMINDER_HOUR_OPTIONS.map((hours) => {
                    const active = settings.reminderHoursBefore === hours;
                    return (
                      <button
                        key={hours}
                        type="button"
                        onClick={() => {
                          handleUpdateSettings({ reminderHoursBefore: hours });
                          showToast(
                            `Recordatorio configurado: ${hours} ${
                              hours === 1 ? 'hora' : 'horas'
                            } antes de cada clase.`
                          );
                        }}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold font-mono cursor-pointer transition-colors ${
                          active
                            ? 'bg-red-600 border-red-500 text-white'
                            : 'bg-[#07080C] border-white/12 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {hours}h
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-[#07080C] border border-white/10 p-3.5 space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-400">
                  Vista previa del mensaje automático ({settings.reminderHoursBefore}h antes):
                </p>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {buildPreClassConfirmationMessage(
                    discipline,
                    daySessions[0] ?? {
                      title: isJiuJitsu ? 'Gi Avanzado' : 'Boxeo Técnico',
                      day: selectedDay,
                      time: '18:30',
                    },
                    'Carlos',
                    settings.reminderHoursBefore
                  )}
                </p>
              </div>

              {/* Instant Auto-Reply Settings */}
              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-white">
                      Respuesta automática al reservar
                    </p>
                    <p className="text-xs text-slate-400">
                      Responde al instante cuando un alumno reserva tu clase.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.autoReplyEnabled}
                    onClick={() =>
                      handleUpdateSettings({ autoReplyEnabled: !settings.autoReplyEnabled })
                    }
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                      settings.autoReplyEnabled
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                        : 'bg-white/8 border border-white/15 text-slate-400'
                    }`}
                  >
                    {settings.autoReplyEnabled ? 'Activa' : 'Desactivada'}
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="coach-auto-reply-input"
                    className="block text-xs text-slate-400 mb-1.5"
                  >
                    Texto de respuesta automática
                  </label>
                  <input
                    id="coach-auto-reply-input"
                    type="text"
                    value={settings.autoReplyText}
                    onChange={(e) => handleUpdateSettings({ autoReplyText: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl bg-[#07080C] border border-white/12 px-3 text-xs text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>
            </section>

            {/* Card 2: Staff QR Access, Time Clock & App Install */}
            <section className="rounded-2xl bg-[#10131C] border border-white/10 p-5 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Mi QR de Entrada y Fichaje
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Escanea en el lector de entrada del gimnasio para acceder y fichar tu turno.
                  </p>
                </div>
                <QrCode className="w-5 h-5 text-red-400 shrink-0" />
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl bg-[#07080C] border border-white/10 p-4">
                <div className="bg-white rounded-xl p-2.5 shrink-0">
                  <RealQrCode
                    value={staffQrPayload}
                    size={132}
                    label={`QR de acceso y fichaje de ${staffEmployee.name}`}
                  />
                </div>
                <div className="space-y-2 text-center sm:text-left">
                  <p className="text-sm font-bold text-white">{staffEmployee.name}</p>
                  <p className="text-xs text-slate-400">{staffEmployee.role}</p>
                  <p className="text-[11px] font-mono text-red-300 break-all">
                    {staffQrPayload}
                  </p>
                  <button
                    type="button"
                    disabled={clockBusy}
                    onClick={() => void handleToggleClock()}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer ${
                      coachTodayOpenShift
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                        : 'bg-red-600 hover:bg-red-500 text-white'
                    }`}
                  >
                    {coachTodayOpenShift ? 'Fichar salida ahora' : 'Fichar entrada ahora'}
                  </button>
                </div>
              </div>

              {coachRecentShifts.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-300">Últimos fichajes</p>
                  <div className="divide-y divide-white/8 text-xs">
                    {coachRecentShifts.slice(0, 4).map((log) => (
                      <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-300">
                          {log.dateIso} · {log.clockInLabel}
                          {log.clockOutLabel ? ` → ${log.clockOutLabel}` : ' (En turno)'}
                        </span>
                        <span className="font-mono text-emerald-400 font-semibold">
                          {log.clockOutLabel ? formatMinutesAsHours(log.workedMinutes) : 'Activo'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sync & Standalone PWA Install (External Instructor — No Dirección Access) */}
              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-3">
                <PWAInstallButton appId={appId} />
                {!authUser ? (
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => void onSignInGoogle()}
                    className="min-h-[44px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold cursor-pointer"
                  >
                    {isSigningIn ? 'Conectando...' : 'Conectar cuenta Google'}
                  </button>
                ) : (
                  <span className="text-xs text-emerald-400 flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="w-4 h-4" />
                    Conectado ({authUser.email}){isLiveAdmin ? ' · Sincronizado' : ''}
                  </span>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Mobile Floating Liquid Glass Bottom Tab Bar (< lg) */}
      <LiquidGlassBottomTabBar
        items={navItems}
        activeId={activeTab}
        onSelect={(id) => setActiveTab(id)}
        tone="crimson"
        ariaLabel="Navegación inferior App Coach"
      />

      {/* ===================================================================== */}
      {/* MODAL: DETALLE DE CLASE (Matching Reference Mockup Screen 3)           */}
      {/* ===================================================================== */}
      {selectedSession && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalle de clase ${selectedSession.title}`}
        >
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#10131C] border border-white/15 overflow-hidden max-h-[90vh] flex flex-col shadow-2xl">
            <div className="relative h-36 shrink-0">
              <img
                src={bannerUrl}
                alt={selectedSession.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#10131C] via-[#10131C]/50 to-black/30" />
              <button
                type="button"
                onClick={() => setSelectedSessionId(null)}
                aria-label="Cerrar detalle de clase"
                className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-3 left-5 right-5">
                <p className="text-xs font-mono font-bold text-red-400">
                  {weekDates[selectedSession.day].fullDateLabel} · {selectedSession.time} ({selectedSession.durationMin} min)
                </p>
                <h2 className="text-xl font-black text-white mt-0.5">
                  {selectedSession.title}
                </h2>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 flex items-center gap-1.5 font-semibold">
                  <Users className="w-4 h-4 text-red-400" />
                  Alumnos inscritos ({Math.max(selectedSession.bookedCount, selectedSessionRoster.length)} / {selectedSession.capacity})
                </span>
                <button
                  type="button"
                  onClick={() => void handleSendClassConfirmationPing(selectedSession)}
                  className="min-h-[38px] px-3 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5 text-amber-300" />
                  Pedir confirmación ahora
                </button>
              </div>

              <div className="divide-y divide-white/8 rounded-2xl bg-[#090B10] border border-white/8 overflow-hidden">
                {selectedSessionRoster.length === 0 ? (
                  <div className="p-6 text-center space-y-1">
                    <p className="text-sm font-bold text-slate-200">
                      Sin alumnos inscritos en esta clase todavía
                    </p>
                    <p className="text-xs text-slate-400">
                      En cuanto un socio reserve esta hora desde su App Socio aparecerá aquí al instante.
                    </p>
                  </div>
                ) : (
                  selectedSessionRoster.map((st) => {
                    const confirmKey = `${selectedSession.id}_${st.id}`;
                    return (
                      <div
                        key={st.id}
                        className="p-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={st.avatarUrl}
                            alt={st.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">{st.name}</p>
                            <p className="text-[11px] text-slate-400">{st.memberCode}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setManualConfirmedKeys((prev) => ({
                                ...prev,
                                [confirmKey]: !st.confirmedAttendance,
                              }))
                            }
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                              st.confirmedAttendance
                                ? 'bg-emerald-600/25 border border-emerald-500/50 text-emerald-300'
                                : 'bg-white/8 border border-white/15 text-slate-300'
                            }`}
                          >
                            {st.confirmedAttendance ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Confirmado
                              </>
                            ) : (
                              'Pendiente'
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="p-4 border-t border-white/10 bg-[#0B0D14]">
              <button
                type="button"
                onClick={() => {
                  const first = selectedSessionRoster[0];
                  if (first) setSelectedChatStudentId(first.id);
                  setSelectedSessionId(null);
                  setActiveTab('chat');
                }}
                className="w-full min-h-[48px] rounded-2xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Chatear con los alumnos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: MI QR DE ACCESO Y FICHAJE                                       */}
      {/* ===================================================================== */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Código QR de acceso y fichaje"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#10131C] border border-red-500/50 p-6 text-center space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2 text-left">
              <div className="flex items-center gap-3">
                <img
                  src={coachPortraitUrl}
                  alt={staffEmployee.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover object-top border border-red-500/60"
                />
                <div>
                  <p className="text-xs font-bold text-red-400">Acceso y Fichaje Coach</p>
                  <h3 className="text-lg font-black text-white">{staffEmployee.name}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label="Cerrar código QR"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/8 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-white rounded-2xl p-4 inline-flex items-center justify-center">
              <RealQrCode
                value={staffQrPayload}
                size={210}
                label={`Código QR de entrada de ${staffEmployee.name}`}
              />
            </div>

            <p className="text-[11px] font-mono text-red-200 bg-black/50 border border-white/10 rounded-xl py-2 px-3 break-all">
              {staffQrPayload}
            </p>

            <button
              type="button"
              disabled={clockBusy}
              onClick={() => void handleToggleClock()}
              className={`w-full min-h-[48px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
                coachTodayOpenShift
                  ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200'
                  : 'bg-red-600 hover:bg-red-500 text-white'
              }`}
            >
              {coachTodayOpenShift
                ? `Fichar salida (entrada ${coachTodayOpenShift.clockInLabel})`
                : 'Fichar entrada ahora'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
