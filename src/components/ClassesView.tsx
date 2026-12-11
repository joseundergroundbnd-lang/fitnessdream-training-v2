import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  COACH_BOXEO_AVATAR,
  DISCIPLINE_COACH_PROFILES,
  PEPE_SENSEI_AVATAR,
  SINEGO_LOGO_URL,
  TORO_BOXEO_AVATAR,
  TORO_JIUJITSU_AVATAR,
  TORO_JUMPING_AVATAR,
} from '../data/seedData';
import type {
  AccountingTransaction,
  ClassCancellationRecord,
  ClassDiscipline,
  DirectMessage,
  GymClassSession,
  MemberProfile,
} from '../types/gym';
import { evaluateMemberClassDisciplineAccess } from '../utils/accountingLogic';
import {
  WEEK_DAYS_MON_FRI,
  buildStudentConfirmAttendanceReply,
  getCurrentWeekDatesMonSat,
  getDayLabelFromDate,
  isMorningClassTime,
} from '../utils/disciplineCoachLogic';
import type { NotificationPermissionState } from '../utils/notifications';
import { CoachMessageThread, type SendDirectMessageResult } from './CoachMessageThread';

interface ClassesViewProps {
  classes: GymClassSession[];
  profile: MemberProfile;
  paymentHistory: AccountingTransaction[];
  cancellationHistory: ClassCancellationRecord[];
  onBookClass: (classId: string) => string | null;
  onCancelClass: (classId: string, reason: string) => string | null;
  directMessages: DirectMessage[];
  onSendDirectMessage: (
    msg: Omit<DirectMessage, 'id' | 'timestampLabel'>
  ) => Promise<SendDirectMessageResult | void> | SendDirectMessageResult | void;
  authUser?: User | null;
  onSignInGoogle?: () => Promise<void>;
  notificationPermission?: NotificationPermissionState;
  onRequestNotificationPermission?: () => Promise<void>;
  onTestNotification?: () => Promise<void>;
}

const DISCIPLINE_CARDS: {
  discipline: ClassDiscipline;
  subtitle: string;
  coachLabel: string;
  avatar: string;
  coachAvatar?: string;
  coachChatId?: 'coach-jiujitsu' | 'coach-boxeo';
  academyLogo?: string;
  isSchedulePending?: boolean;
}[] = [
  {
    discipline: 'Jiu-Jitsu',
    subtitle: 'SIN EGO BJJ · Lun–Vie (4 mañana + 4 tarde)',
    coachLabel: 'Sensei Pepe',
    avatar: TORO_JIUJITSU_AVATAR,
    coachAvatar: PEPE_SENSEI_AVATAR,
    coachChatId: 'coach-jiujitsu',
    academyLogo: SINEGO_LOGO_URL,
  },
  {
    discipline: 'Boxeo',
    subtitle: 'Horarios y clases por confirmar',
    coachLabel: 'Por confirmar',
    avatar: TORO_BOXEO_AVATAR,
    isSchedulePending: true,
  },
  {
    discipline: 'Jumping Fitness',
    subtitle: 'Horarios y clases por confirmar',
    coachLabel: 'Por confirmar',
    avatar: TORO_JUMPING_AVATAR,
    isSchedulePending: true,
  },
];

const CANCEL_REASON_PRESETS = [
  'Horario / trabajo',
  'Lesión o molestia',
  'Imprevisto personal',
  'Cambio a otro día',
];

const DAY_ORDER: Record<GymClassSession['day'], number> = {
  Lun: 1,
  Mar: 2,
  Mié: 3,
  Jue: 4,
  Vie: 5,
  Sáb: 6,
};

export const ClassesView: React.FC<ClassesViewProps> = ({
  classes,
  profile,
  paymentHistory,
  cancellationHistory,
  onBookClass,
  onCancelClass,
  directMessages,
  onSendDirectMessage,
  authUser,
  onSignInGoogle,
  notificationPermission,
  onRequestNotificationPermission,
  onTestNotification,
}) => {
  const [selectedDiscipline, setSelectedDiscipline] = useState<ClassDiscipline>('Jiu-Jitsu');
  const [selectedDay, setSelectedDay] = useState<GymClassSession['day'] | 'ALL'>(() => {
    const today = getDayLabelFromDate(new Date());
    return today === 'Dom' || today === 'Sáb' ? 'Lun' : today;
  });
  const [notice, setNotice] = useState<{
    text: string;
    isError?: boolean;
    chatCoachId?: 'coach-jiujitsu' | 'coach-boxeo';
  } | null>(null);

  // Independent martial-arts instructor chat modal (completely separate from Gym Coaches)
  const [activeCoachChatId, setActiveCoachChatId] = useState<
    'coach-jiujitsu' | 'coach-boxeo' | null
  >(null);

  // Cancellation modal state
  const [cancellingSession, setCancellingSession] = useState<GymClassSession | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>(CANCEL_REASON_PRESETS[0]);
  const [customReasonNote, setCustomReasonNote] = useState<string>('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const weekDates = useMemo(() => getCurrentWeekDatesMonSat(new Date()), []);

  const disciplineAccessMap = useMemo(() => {
    return {
      'Jiu-Jitsu': evaluateMemberClassDisciplineAccess({
        profile,
        discipline: 'Jiu-Jitsu',
        paymentHistory,
      }),
      Boxeo: evaluateMemberClassDisciplineAccess({
        profile,
        discipline: 'Boxeo',
        paymentHistory,
      }),
      'Jumping Fitness': evaluateMemberClassDisciplineAccess({
        profile,
        discipline: 'Jumping Fitness',
        paymentHistory,
      }),
    };
  }, [profile, paymentHistory]);

  const activeAccess = disciplineAccessMap[selectedDiscipline];
  const activeDisciplineCard =
    DISCIPLINE_CARDS.find((c) => c.discipline === selectedDiscipline) ?? DISCIPLINE_CARDS[0];

  const weeklyClassesForActivity = useMemo(() => {
    return classes
      .filter((c) => c.discipline === selectedDiscipline)
      .sort((a, b) => DAY_ORDER[a.day] - DAY_ORDER[b.day] || a.time.localeCompare(b.time));
  }, [classes, selectedDiscipline]);

  const isSelectedDisciplinePending =
    Boolean(activeDisciplineCard.isSchedulePending) || weeklyClassesForActivity.length === 0;

  const filteredSessions = useMemo(() => {
    if (selectedDay === 'ALL') return weeklyClassesForActivity;
    return weeklyClassesForActivity.filter((c) => c.day === selectedDay);
  }, [weeklyClassesForActivity, selectedDay]);

  const morningSessions = useMemo(
    () => filteredSessions.filter((s) => isMorningClassTime(s.time)),
    [filteredSessions]
  );

  const afternoonSessions = useMemo(
    () => filteredSessions.filter((s) => !isMorningClassTime(s.time)),
    [filteredSessions]
  );

  const myBookedCount = useMemo(
    () => classes.filter((c) => c.isBookedByUser).length,
    [classes]
  );

  const showNotice = (
    text: string,
    isError?: boolean,
    chatCoachId?: 'coach-jiujitsu' | 'coach-boxeo'
  ) => {
    setNotice({ text, isError, chatCoachId });
    window.setTimeout(() => setNotice(null), 6500);
  };

  const handleBook = (session: GymClassSession) => {
    const access = disciplineAccessMap[session.discipline];
    if (!access.allowed) {
      showNotice(access.reason, true);
      return;
    }
    const err = onBookClass(session.id);
    if (err) {
      showNotice(err, true);
    } else if (session.discipline === 'Jiu-Jitsu') {
      showNotice(
        `¡Plaza confirmada en ${session.title} (${session.day} ${session.time})! Aviso enviado a Sensei Pepe y respuesta automática «OK, let's fight!!!» en tu chat.`,
        false,
        'coach-jiujitsu'
      );
    } else if (session.discipline === 'Boxeo') {
      showNotice(
        `¡Plaza confirmada en ${session.title} (${session.day} ${session.time})! Aviso enviado a Coach Diego y respuesta automática «OK, let's fight!!!» en tu chat.`,
        false,
        'coach-boxeo'
      );
    } else {
      showNotice(
        `Plaza confirmada: ${session.title} (${session.day} ${session.time}). Ya aparece en tu Inicio.`
      );
    }
  };

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingSession) return;
    const finalReason = customReasonNote.trim()
      ? `${selectedReason}: ${customReasonNote.trim()}`
      : selectedReason;
    if (!finalReason.trim()) {
      setCancelError('Indica el motivo de la anulación.');
      return;
    }
    const err = onCancelClass(cancellingSession.id, finalReason);
    if (err) {
      setCancelError(err);
      return;
    }
    showNotice(`Clase anulada (${cancellingSession.title}). Plaza liberada correctamente.`);
    setCancellingSession(null);
    setCustomReasonNote('');
    setCancelError(null);
  };

  const renderSessionCard = (session: GymClassSession) => {
    const spotsLeft = Math.max(0, session.capacity - session.bookedCount);
    const isFull = spotsLeft === 0 && !session.isBookedByUser;
    const isLocked = !activeAccess.allowed && !session.isBookedByUser;
    const fillPct = Math.round((session.bookedCount / session.capacity) * 100);
    const isJiuJitsu = session.discipline === 'Jiu-Jitsu';
    const isBoxeo = session.discipline === 'Boxeo';
    const sessionCoachChatId: 'coach-jiujitsu' | 'coach-boxeo' | null = isJiuJitsu
      ? 'coach-jiujitsu'
      : isBoxeo
        ? 'coach-boxeo'
        : null;
    const sessionCoachPhoto = isJiuJitsu
      ? PEPE_SENSEI_AVATAR
      : isBoxeo
        ? COACH_BOXEO_AVATAR
        : null;

    return (
      <article
        key={session.id}
        className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-opacity ${
          isLocked
            ? 'bg-[#070A10] border-white/8 opacity-55'
            : session.isBookedByUser
              ? 'bg-[#0D121B] border-emerald-500/55'
              : 'bg-[#0D121B] border-white/10'
        }`}
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={`font-bold flex items-center gap-1.5 font-mono ${
                isLocked ? 'text-slate-400' : 'text-[#33C1FF]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {session.day} · {session.time} ({session.durationMin} min)
            </span>
            <span className="text-slate-400">{session.level}</span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className={`text-lg sm:text-xl font-bold ${isLocked ? 'text-slate-300' : 'text-white'}`}>
                {session.title}
              </h3>
              <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#33C1FF] shrink-0" />
                <span>
                  Monitor: <strong className="text-white">{session.instructor}</strong>
                </span>
              </p>
            </div>
            {sessionCoachPhoto && sessionCoachChatId && (
              <button
                type="button"
                onClick={() => setActiveCoachChatId(sessionCoachChatId)}
                title={`Abrir chat directo con ${session.instructor}`}
                aria-label={`Abrir chat directo con ${session.instructor}`}
                className="relative group shrink-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-400 cursor-pointer"
              >
                <img
                  src={sessionCoachPhoto}
                  alt={
                    isJiuJitsu
                      ? 'Sensei Pepe con kimono blanco de Jiu-Jitsu'
                      : 'Coach Diego Morales de Boxeo'
                  }
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover object-top border-2 border-red-500/60 group-hover:border-red-400 transition-colors"
                />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-red-600 border border-[#0D121B] flex items-center justify-center shadow"
                >
                  <MessageSquare className="w-2.5 h-2.5 text-white" />
                </span>
              </button>
            )}
          </div>

          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{session.description}</p>
        </div>

        <div className="space-y-3 pt-3 border-t border-white/8">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Plazas
              </span>
              <span className="font-mono tabular-nums text-slate-200">
                {session.bookedCount}/{session.capacity} (
                {isFull ? 'Completa' : `${spotsLeft} libres`})
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#131B28] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  isLocked
                    ? 'bg-slate-600'
                    : isFull
                      ? 'bg-amber-400'
                      : session.isBookedByUser
                        ? 'bg-emerald-400'
                        : 'bg-[#00A8FF]'
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
          </div>

          {session.isBookedByUser ? (
            <div className="flex items-center gap-2">
              <div className="flex-1 min-h-[44px] px-3 rounded-xl bg-emerald-950/45 border border-emerald-500/45 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4" />
                Plaza reservada
              </div>
              <button
                type="button"
                onClick={() => {
                  setCancellingSession(session);
                  setSelectedReason(CANCEL_REASON_PRESETS[0]);
                  setCustomReasonNote('');
                  setCancelError(null);
                }}
                aria-label={`Anular clase ${session.title} del ${session.day} ${session.time}`}
                className="min-h-[44px] px-3.5 rounded-xl bg-rose-600/18 hover:bg-rose-600/30 border border-rose-500/45 text-rose-200 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Anular
              </button>
            </div>
          ) : isLocked ? (
            <button
              type="button"
              onClick={() => handleBook(session)}
              aria-label={`Plan requerido para reservar ${session.title}`}
              className="w-full min-h-[46px] rounded-xl bg-[#111622] hover:bg-[#171E2E] border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4 text-amber-300 shrink-0" />
              Requiere plan {selectedDiscipline} o PREMIUM
            </button>
          ) : (
            <button
              type="button"
              disabled={isFull}
              onClick={() => handleBook(session)}
              aria-label={`Reservar plaza en ${session.title} (${session.day} ${session.time})`}
              className={`w-full min-h-[46px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                isFull
                  ? 'bg-[#131B28] text-slate-500 border border-white/10 cursor-not-allowed'
                  : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] cursor-pointer'
              }`}
            >
              {isFull ? (
                'Clase completa'
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Reservar plaza
                </>
              )}
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#33C1FF]">
            Jiu-Jitsu · Lunes a Viernes · 4 clases mañana y 4 clases tarde · Boxeo y Jumping por confirmar
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[0.01em] text-white mt-1">
            Clases Dirigidas
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Reserva plaza en las clases oficiales de Jiu-Jitsu con Sensei Pepe.
          </p>
        </div>

        <div className="rounded-xl bg-[#0D121B] border border-white/10 px-4 py-3 flex items-center gap-3 self-start">
          <CalendarCheck className="w-5 h-5 text-[#00A8FF]" />
          <div>
            <p className="text-xs text-slate-400">Reservas activas</p>
            <p className="text-base font-bold font-mono tabular-nums text-white">
              {myBookedCount} {myBookedCount === 1 ? 'clase' : 'clases'}
            </p>
          </div>
        </div>
      </div>

      {/* Step 1: Activity Selector Cards */}
      <div
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
        role="tablist"
        aria-label="Seleccionar actividad de clases dirigidas"
      >
        {DISCIPLINE_CARDS.map((card) => {
          const isSelected = selectedDiscipline === card.discipline;
          const access = disciplineAccessMap[card.discipline];
          const weeklyCount = classes.filter((c) => c.discipline === card.discipline).length;
          const isPending = Boolean(card.isSchedulePending) || weeklyCount === 0;
          const isLocked = !isPending && !access.allowed;

          return (
            <button
              key={card.discipline}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setSelectedDiscipline(card.discipline);
                if (isLocked) {
                  showNotice(access.reason, true);
                }
              }}
              className={`rounded-2xl p-4 border text-left transition-all cursor-pointer flex items-center gap-4 ${
                isPending
                  ? isSelected
                    ? 'bg-[#0C1018] border-amber-400/50 ring-1 ring-amber-400/20'
                    : 'bg-[#090C13] border-white/10 opacity-75 hover:opacity-95'
                  : isLocked
                    ? isSelected
                      ? 'bg-[#080B11] border-amber-400/50 opacity-85'
                      : 'bg-[#070A10] border-white/8 opacity-55 hover:opacity-75'
                    : isSelected
                      ? 'bg-[#00A8FF]/14 border-[#00A8FF] ring-1 ring-[#00A8FF]/30'
                      : 'bg-[#0D121B] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="relative shrink-0">
                <img
                  src={card.avatar}
                  alt={`Avatar Toro ${card.discipline}`}
                  referrerPolicy="no-referrer"
                  className={`w-16 h-16 rounded-xl object-cover border ${
                    isPending
                      ? 'opacity-65 border-amber-400/30'
                      : isLocked
                        ? 'grayscale opacity-50 border-white/15'
                        : 'border-[#00A8FF]/45'
                  }`}
                />
                {isLocked && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-[#0D121B] border border-amber-400/60 flex items-center justify-center"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-300" />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-base font-bold leading-tight ${
                      isLocked ? 'text-slate-300' : 'text-white'
                    }`}
                  >
                    {card.discipline}
                  </p>
                  {isLocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                </div>
                <p className="text-xs text-slate-300 font-medium truncate">
                  {isPending ? 'Horarios por confirmar' : `Monitor: ${card.coachLabel}`}
                </p>
                <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-mono">
                  {isPending ? (
                    <span className="text-amber-300 font-bold">Por confirmar</span>
                  ) : (
                    <>
                      <span
                        className={`whitespace-nowrap ${isLocked ? 'text-slate-500 font-semibold' : 'text-[#33C1FF] font-bold'}`}
                      >
                        {weeklyCount} clases/sem
                      </span>
                      <span className={`font-semibold truncate ${isLocked ? 'text-amber-300' : 'text-emerald-400'}`}>
                        {access.badgeText}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {isSelectedDisciplinePending ? (
        <section
          aria-label={`Horarios de ${selectedDiscipline} por confirmar`}
          className="rounded-2xl bg-[#0D121B] border border-amber-400/30 p-6 sm:p-8 text-center space-y-4"
        >
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-400/35 mx-auto flex items-center justify-center">
            <Clock className="w-8 h-8 text-amber-300" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Por confirmar
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Clases de {selectedDiscipline} · Horarios por confirmar
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Todavía estamos cerrando los horarios y monitores oficiales de {selectedDiscipline}.
              En cuanto dirección confirme el cuadrante definitivo aparecerán aquí para reservar.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setSelectedDiscipline('Jiu-Jitsu')}
              className="min-h-[46px] px-5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <CalendarCheck className="w-4 h-4" />
              Ver horarios reales de Jiu-Jitsu (Lun–Vie)
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Instructor & Academy Highlight Strip (Tap professor photo for independent chat) */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {activeDisciplineCard.coachChatId ? (
                <button
                  type="button"
                  onClick={() => setActiveCoachChatId(activeDisciplineCard.coachChatId!)}
                  aria-label={`Pulsa en la foto para chatear con ${activeDisciplineCard.coachLabel}`}
                  className="relative group shrink-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-400 cursor-pointer"
                >
                  <img
                    src={activeDisciplineCard.coachAvatar ?? activeDisciplineCard.avatar}
                    alt={`Monitor ${activeDisciplineCard.coachLabel}`}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover object-top border-2 border-red-500/75 group-hover:scale-105 transition-transform"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-red-600 border-2 border-[#0D121B] flex items-center justify-center shadow"
                  >
                    <MessageSquare className="w-3 h-3 text-white" />
                  </span>
                </button>
              ) : (
                <img
                  src={activeDisciplineCard.coachAvatar ?? activeDisciplineCard.avatar}
                  alt={`Monitor ${activeDisciplineCard.coachLabel}`}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover object-top border border-white/20 shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#33C1FF]">
                  SIN EGO Brazilian Jiu-Jitsu · FitnessDreams Benidorm
                </p>
                <h2 className="text-lg font-bold text-white leading-tight mt-0.5">
                  Monitor: {activeDisciplineCard.coachLabel}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Lunes a Viernes · 4 clases por la mañana y 4 clases por la tarde. Pulsa en su foto para abrir su chat privado.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {selectedDiscipline === 'Jiu-Jitsu' && (
                <img
                  src={SINEGO_LOGO_URL}
                  alt="Logo SIN EGO Brazilian Jiu-Jitsu"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-red-500/50 bg-white shrink-0"
                />
              )}
              {activeDisciplineCard.coachChatId && (
                <button
                  type="button"
                  onClick={() => setActiveCoachChatId(activeDisciplineCard.coachChatId!)}
                  className="min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-4 h-4" />
                  Chat con Sensei Pepe
                </button>
              )}
            </div>
          </div>

          {/* Discipline Access Banner */}
          {!activeAccess.allowed ? (
            <div
              role="alert"
              className="rounded-2xl bg-amber-950/35 border-2 border-amber-400/50 px-5 py-4 flex items-start gap-3"
            >
              <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-amber-200">
                  Acceso restringido a {selectedDiscipline} · Plan mensual requerido
                </p>
                <p className="text-xs text-amber-100/90 leading-relaxed">{activeAccess.reason}</p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#0D121B] border border-emerald-500/30 px-4 py-3 flex items-center gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-slate-200">
                <strong className="text-emerald-300">{activeAccess.badgeText}</strong> · Reserva cualquiera de las 8 clases diarias de {selectedDiscipline} (Lun–Vie: 4 mañana + 4 tarde).
              </span>
            </div>
          )}

          {notice && (
            <div
              role={notice.isError ? 'alert' : 'status'}
              className={`rounded-xl px-4 py-3 text-sm border flex flex-wrap items-center justify-between gap-3 ${
                notice.isError
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
                  : 'bg-[#00A8FF]/15 border-[#00A8FF]/40 text-white'
              }`}
            >
              <span>{notice.text}</span>
              {notice.chatCoachId && (
                <button
                  type="button"
                  onClick={() => setActiveCoachChatId(notice.chatCoachId!)}
                  className="min-h-[38px] px-3.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Abrir chat
                </button>
              )}
            </div>
          )}

          {/* Mon–Fri Day Selector Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-white">
                Horario semanal · {selectedDiscipline}
              </h2>
              <span className="text-xs text-slate-400 font-mono">
                {filteredSessions.length} clases mostradas
              </span>
            </div>

            <div
              className="grid grid-cols-3 sm:grid-cols-6 gap-2"
              role="tablist"
              aria-label="Filtrar clases por día de la semana"
            >
              {WEEK_DAYS_MON_FRI.map((day) => {
                const info = weekDates[day];
                const active = selectedDay === day;
                const dayBookedByMe = weeklyClassesForActivity.some(
                  (s) => s.day === day && s.isBookedByUser
                );
                return (
                  <button
                    key={day}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedDay(day)}
                    className={`min-h-[58px] rounded-xl border px-2 py-2 flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00A8FF] border-[#00A8FF] text-[#04070D]'
                        : 'bg-[#0D121B] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span className={`text-[11px] font-bold ${active ? 'text-[#04070D]' : 'text-slate-400'}`}>
                      {day}
                    </span>
                    <span className="text-base font-black font-mono leading-tight">
                      {info.dateNum}
                    </span>
                    {dayBookedByMe && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          active ? 'bg-[#04070D]' : 'bg-emerald-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                role="tab"
                aria-selected={selectedDay === 'ALL'}
                onClick={() => setSelectedDay('ALL')}
                className={`min-h-[58px] rounded-xl border px-2 py-2 flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  selectedDay === 'ALL'
                    ? 'bg-[#00A8FF] border-[#00A8FF] text-[#04070D]'
                    : 'bg-[#0D121B] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span className="text-[11px] font-bold">Semana</span>
                <span className="text-sm font-black font-mono leading-tight">Lun–Vie</span>
              </button>
            </div>
          </div>

          {/* Morning Block: 09:00–13:00 (4 clases) */}
          {morningSessions.length > 0 && (
            <section className="space-y-3" aria-label="Clases de mañana">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sun className="w-4 h-4 text-amber-300" />
                  Turno Mañana · 09:00 a 13:00
                </h3>
                <span className="text-xs font-mono text-slate-400">
                  {morningSessions.length} {morningSessions.length === 1 ? 'clase' : 'clases'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {morningSessions.map(renderSessionCard)}
              </div>
            </section>
          )}

          {/* Afternoon Block: 16:00–20:45 (4 clases) */}
          {afternoonSessions.length > 0 && (
            <section className="space-y-3" aria-label="Clases de tarde">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Moon className="w-4 h-4 text-[#33C1FF]" />
                  Turno Tarde · 16:00 a 20:45
                </h3>
                <span className="text-xs font-mono text-slate-400">
                  {afternoonSessions.length} {afternoonSessions.length === 1 ? 'clase' : 'clases'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {afternoonSessions.map(renderSessionCard)}
              </div>
            </section>
          )}
        </>
      )}

      {/* Recent Cancellations Log */}
      {cancellationHistory.length > 0 && (
        <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-slate-400" />
            Últimas clases anuladas
          </h3>
          <div className="divide-y divide-white/8 text-xs">
            {cancellationHistory.slice(0, 4).map((rec) => (
              <div key={rec.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-white">
                    {rec.classTitle} · {rec.dayTime}
                  </p>
                  <p className="text-slate-400">Motivo: {rec.reason}</p>
                </div>
                <span className="text-slate-500 font-mono">{rec.cancelledAt}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cancel Class With Reason Modal */}
      {cancellingSession && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Anular reserva de clase"
        >
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-md rounded-2xl bg-[#0D121B] border border-rose-500/40 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-rose-400">Anular clase</p>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  {cancellingSession.title} ({cancellingSession.day} {cancellingSession.time})
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Indica el motivo para liberar tu plaza y avisar al monitor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancellingSession(null)}
                aria-label="Cerrar diálogo de anulación"
                className="min-h-[44px] min-w-[44px] rounded-lg bg-white/6 hover:bg-white/12 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">Motivo principal</p>
              <div className="grid grid-cols-2 gap-2">
                {CANCEL_REASON_PRESETS.map((reason) => {
                  const active = selectedReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setSelectedReason(reason)}
                      aria-pressed={active}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border text-left cursor-pointer ${
                        active
                          ? 'bg-rose-500/20 border-rose-400 text-white'
                          : 'bg-[#06080D] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {reason}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="cancel-reason-note" className="block text-xs text-slate-400 mb-1.5">
                Detalle adicional (opcional)
              </label>
              <input
                id="cancel-reason-note"
                type="text"
                value={customReasonNote}
                onChange={(e) => setCustomReasonNote(e.target.value)}
                placeholder="Ej. Salgo tarde del trabajo, me apunto al jueves"
                className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-400"
              />
            </div>

            {cancelError && (
              <p role="alert" className="text-xs text-rose-400 font-medium">
                {cancelError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/8">
              <button
                type="button"
                onClick={() => setCancellingSession(null)}
                className="min-h-[44px] px-4 rounded-xl bg-white/8 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Mantener plaza
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar anulación
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Dedicated Independent Martial-Arts Coach Chat Modal (Separate from Gym Coaches) */}
      {activeCoachChatId && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Chat directo con ${DISCIPLINE_COACH_PROFILES[activeCoachChatId].name}`}
        >
          <div className="w-full max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-[#0D121B] border border-red-500/45 overflow-hidden flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-[#080B12] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={DISCIPLINE_COACH_PROFILES[activeCoachChatId].avatarUrl}
                  alt={DISCIPLINE_COACH_PROFILES[activeCoachChatId].name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover object-top border-2 border-red-500/75 shrink-0"
                />
                {activeCoachChatId === 'coach-jiujitsu' && (
                  <img
                    src={SINEGO_LOGO_URL}
                    alt="Logo SIN EGO Jiu-Jitsu"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover bg-white border border-red-500/50 shrink-0 hidden sm:block"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-red-400">
                    {activeCoachChatId === 'coach-jiujitsu'
                      ? 'Chat privado · SIN EGO Jiu-Jitsu'
                      : 'Chat privado · FitnessDreams Boxeo'}
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-white truncate">
                    {DISCIPLINE_COACH_PROFILES[activeCoachChatId].name}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    Independiente del chat de entrenadores de sala
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveCoachChatId(null)}
                aria-label="Cerrar chat del profesor"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Attendance Confirm Bar + Thread */}
            <div className="p-4 overflow-y-auto space-y-3 flex-1">
              <div className="rounded-xl bg-red-950/35 border border-red-500/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <p className="text-xs text-slate-200">
                  Aquí recibes el «OK, let&apos;s fight!!!» al reservar y los avisos de confirmación antes de clase.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const disc = activeCoachChatId === 'coach-jiujitsu' ? 'Jiu-Jitsu' : 'Boxeo';
                    void onSendDirectMessage({
                      coachId: activeCoachChatId,
                      memberId: 'current-user',
                      senderRole: 'member',
                      senderName: profile.name,
                      senderAvatar: profile.avatarUrl,
                      kind: 'text',
                      text: buildStudentConfirmAttendanceReply(disc),
                      topicTag: 'Seguimiento',
                    });
                    showNotice('¡Asistencia confirmada con tu monitor!');
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmo asistencia ✅
                </button>
              </div>

              <CoachMessageThread
                viewerRole="member"
                coach={DISCIPLINE_COACH_PROFILES[activeCoachChatId]}
                memberId="current-user"
                memberName={profile.name}
                memberAvatar={profile.avatarUrl}
                messages={directMessages}
                onSendMessage={onSendDirectMessage}
                isCloudConnected={Boolean(authUser)}
                onConnectGoogle={onSignInGoogle}
                notificationPermission={notificationPermission}
                onRequestNotificationPermission={onRequestNotificationPermission}
                onTestNotification={onTestNotification}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
