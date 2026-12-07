import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  Check,
  Clock,
  Lock,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  TORO_BOXEO_AVATAR,
  TORO_JIUJITSU_AVATAR,
  TORO_JUMPING_AVATAR,
} from '../data/seedData';
import type {
  AccountingTransaction,
  ClassCancellationRecord,
  ClassDiscipline,
  GymClassSession,
  MemberProfile,
} from '../types/gym';
import { evaluateMemberClassDisciplineAccess } from '../utils/accountingLogic';

interface ClassesViewProps {
  classes: GymClassSession[];
  profile: MemberProfile;
  paymentHistory: AccountingTransaction[];
  cancellationHistory: ClassCancellationRecord[];
  onBookClass: (classId: string) => string | null;
  onCancelClass: (classId: string, reason: string) => string | null;
}

const DISCIPLINE_CARDS: {
  discipline: ClassDiscipline;
  subtitle: string;
  avatar: string;
}[] = [
  {
    discipline: 'Jiu-Jitsu',
    subtitle: 'Tatami · Técnica, grappling y sparring',
    avatar: TORO_JIUJITSU_AVATAR,
  },
  {
    discipline: 'Boxeo',
    subtitle: 'Sacos, manoplas y acondicionamiento',
    avatar: TORO_BOXEO_AVATAR,
  },
  {
    discipline: 'Jumping Fitness',
    subtitle: 'Camas elásticas · Cardio sin impacto',
    avatar: TORO_JUMPING_AVATAR,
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
}) => {
  const [selectedDiscipline, setSelectedDiscipline] = useState<ClassDiscipline>('Jiu-Jitsu');
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  // Cancellation modal state
  const [cancellingSession, setCancellingSession] = useState<GymClassSession | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>(CANCEL_REASON_PRESETS[0]);
  const [customReasonNote, setCustomReasonNote] = useState<string>('');
  const [cancelError, setCancelError] = useState<string | null>(null);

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

  const weeklyClassesForActivity = useMemo(() => {
    return classes
      .filter((c) => c.discipline === selectedDiscipline)
      .sort((a, b) => DAY_ORDER[a.day] - DAY_ORDER[b.day] || a.time.localeCompare(b.time));
  }, [classes, selectedDiscipline]);

  const myBookedCount = useMemo(
    () => classes.filter((c) => c.isBookedByUser).length,
    [classes]
  );

  const showNotice = (text: string, isError?: boolean) => {
    setNotice({ text, isError });
    window.setTimeout(() => setNotice(null), 5000);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#33C1FF]">
            Sala Multifunción · Reservas semanales con mensualidad activa
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[0.01em] text-white mt-1">
            Clases Dirigidas
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Reserva tus clases de Jiu-Jitsu, Boxeo o Jumping Fitness según tu mensualidad o plan PREMIUM.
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

      {/* Step 1: Activity Selector Cards (Darkened & Locked when not contracted) */}
      <div
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
        role="tablist"
        aria-label="Seleccionar actividad de clases dirigidas"
      >
        {DISCIPLINE_CARDS.map((card) => {
          const isSelected = selectedDiscipline === card.discipline;
          const access = disciplineAccessMap[card.discipline];
          const isLocked = !access.allowed;
          const weeklyCount = classes.filter((c) => c.discipline === card.discipline).length;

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
                isLocked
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
                    isLocked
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
                  <p className={`text-base font-bold leading-tight ${isLocked ? 'text-slate-300' : 'text-white'}`}>
                    {card.discipline}
                  </p>
                  {isLocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                </div>
                <p className="text-xs text-slate-400 truncate">{card.subtitle}</p>
                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-mono">
                  <span className={isLocked ? 'text-slate-500 font-semibold' : 'text-[#33C1FF] font-bold'}>
                    {weeklyCount} clases/sem
                  </span>
                  <span
                    className={`font-semibold ${
                      isLocked ? 'text-amber-300' : 'text-emerald-400'
                    }`}
                  >
                    {access.badgeText}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Discipline Access Banner (Locked or Included) */}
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
            <p className="text-xs text-amber-100/90 leading-relaxed">
              {activeAccess.reason}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0D121B] border border-emerald-500/30 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-slate-200">
              <strong className="text-emerald-300">{activeAccess.badgeText}</strong> · Puedes reservar libremente las sesiones de {selectedDiscipline} mientras tu mensualidad esté al día.
            </span>
          </div>
        </div>
      )}

      {notice && (
        <div
          role={notice.isError ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-sm border ${
            notice.isError
              ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
              : 'bg-[#00A8FF]/15 border-[#00A8FF]/40 text-white'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Step 2: All Weekly Sessions of the Selected Activity */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">
            Horario semanal de {selectedDiscipline} ({weeklyClassesForActivity.length} sesiones)
          </h2>
          <span className="text-xs text-slate-400">Lunes a Sábado</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {weeklyClassesForActivity.map((session) => {
            const spotsLeft = Math.max(0, session.capacity - session.bookedCount);
            const isFull = spotsLeft === 0 && !session.isBookedByUser;
            const isLocked = !activeAccess.allowed && !session.isBookedByUser;
            const fillPct = Math.round((session.bookedCount / session.capacity) * 100);

            return (
              <article
                key={session.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-opacity ${
                  isLocked
                    ? 'bg-[#070A10] border-white/8 opacity-55'
                    : session.isBookedByUser
                      ? 'bg-[#0D121B] border-[#00A8FF]/60'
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

                  <div>
                    <h3 className={`text-xl font-bold ${isLocked ? 'text-slate-300' : 'text-white'}`}>
                      {session.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Coach {session.instructor} · Sala Multifunción
                    </p>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed">{session.description}</p>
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
                        Anular clase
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
          })}
        </div>
      </div>

      {/* Recent Cancellations Log (if any) */}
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
                  Indica el motivo para liberar tu plaza y avisar al instructor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancellingSession(null)}
                aria-label="Cerrar diálogo de anulación"
                className="min-h-[38px] min-w-[38px] rounded-lg bg-white/6 hover:bg-white/12 text-slate-300 flex items-center justify-center cursor-pointer"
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
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border text-left cursor-pointer ${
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
                className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-400"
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
                className="min-h-[42px] px-4 rounded-xl bg-white/8 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Mantener plaza
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar anulación
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
