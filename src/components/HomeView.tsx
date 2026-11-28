import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  QrCode,
  ShieldAlert,
  Swords,
  UserCog,
} from 'lucide-react';
import type {
  CoachRoutine,
  ConstancyPeriod,
  GymClassSession,
  MainTab,
  MemberProfile,
  PeerWorkoutChallenge,
} from '../types/gym';
import {
  computeConstancyPeriodStats,
  getDisplayAlias,
} from '../utils/memberExperience';

interface HomeViewProps {
  profile: MemberProfile;
  latestCoachRoutine: CoachRoutine | undefined;
  onStartCoachRoutine: (routine: CoachRoutine) => void;
  bookedClasses: GymClassSession[];
  todayPeerChallenges: PeerWorkoutChallenge[];
  onNavigate: (tab: MainTab) => void;
  onOpenAccessPass: () => void;
  onOpenProfileModal: () => void;
}

const WEEK_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const PERIOD_OPTIONS: { id: ConstancyPeriod; label: string }[] = [
  { id: 'semanal', label: 'Semanal' },
  { id: 'mensual', label: 'Mensual' },
  { id: 'anual', label: 'Anual' },
];

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  latestCoachRoutine,
  onStartCoachRoutine,
  bookedClasses,
  todayPeerChallenges,
  onNavigate,
  onOpenAccessPass,
  onOpenProfileModal,
}) => {
  const [period, setPeriod] = useState<ConstancyPeriod>('semanal');
  const constancy = computeConstancyPeriodStats(profile, period);
  const displayAlias = getDisplayAlias(profile.alias, profile.name);
  const isOverdue = profile.feeStatus === 'pendiente';

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - constancy.pct / 100);

  return (
    <div className="space-y-6">
      {/* 1. Compact Greeting & Profile Access Bar */}
      <section className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#33C1FF]">
            App Socio · FitnessDreams Benidorm
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight truncate">
            Hola, @{displayAlias}
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenProfileModal}
          aria-label="Abrir Mi Perfil, bonos y puntos"
          className="min-h-[48px] flex items-center gap-3 rounded-2xl bg-[#0D121B] hover:bg-[#131B28] border border-white/12 hover:border-[#00A8FF]/50 px-3.5 py-2 transition-colors cursor-pointer"
        >
          <img
            src={profile.avatarUrl}
            alt={`Foto de ${displayAlias}`}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-[#00A8FF]"
          />
          <div className="text-left">
            <p className="text-xs font-bold text-white leading-tight">Mi Perfil</p>
            <p className="text-[11px] font-mono text-[#33C1FF] flex items-center gap-1 mt-0.5">
              <Award className="w-3 h-3" />
              {profile.loyaltyPoints} pts
            </p>
          </div>
          <UserCog className="w-4 h-4 text-slate-400 ml-1" />
        </button>
      </section>

      {/* 2. Primary Row: QR Gym Access (First!) + Aro de Constancia (Semanal / Mensual / Anual) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Acceso al Gym con QR */}
        <div
          className={`lg:col-span-6 rounded-2xl border p-6 flex flex-col justify-between gap-5 ${
            isOverdue
              ? 'bg-rose-950/30 border-rose-500/45'
              : 'bg-[#0D121B] border-[#00A8FF]/35'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#33C1FF] uppercase tracking-wider">
                Acceso al Gym
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  isOverdue ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {isOverdue ? (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    Cuota pendiente
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Al corriente
                  </>
                )}
              </span>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                {profile.checkedInToday
                  ? `Entrada registrada hoy (${profile.lastCheckInTime ?? 'ok'})`
                  : 'Pasa tu QR en el torno'}
              </h2>
              <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                Al entrar con tu QR tu sesión se suma directamente a tu Aro de Constancia. También
                puedes enseñarlo en tienda y Fit Café para acumular puntos.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onOpenAccessPass}
              className={`min-h-[48px] flex-1 px-5 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                isOverdue
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D]'
              }`}
            >
              <QrCode className="w-5 h-5" />
              {profile.checkedInToday ? 'Mostrar mi QR' : 'Abrir QR de Acceso'}
            </button>
            <div className="px-3.5 py-2 rounded-xl bg-[#06080D] border border-white/8 text-center sm:text-left">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Código Socio</p>
              <p className="text-sm font-mono font-bold text-white">{profile.founderNumber}</p>
            </div>
          </div>
        </div>

        {/* Right: Aro de Constancia (Semanal / Mensual / Anual) */}
        <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                {constancy.label}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {constancy.completed} de {constancy.goal} {constancy.unitLabel}
              </p>
            </div>

            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#06080D] border border-white/10"
              role="tablist"
              aria-label="Periodo del Aro de Constancia"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPeriod(opt.id)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#00A8FF] text-[#04070D]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-5 sm:gap-6">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg className="w-32 h-32 -rotate-90" viewBox="0 0 132 132" aria-hidden="true">
                <circle
                  cx="66"
                  cy="66"
                  r={ringRadius}
                  fill="none"
                  stroke="#1A2233"
                  strokeWidth="10"
                />
                <circle
                  cx="66"
                  cy="66"
                  r={ringRadius}
                  fill="none"
                  stroke="#00A8FF"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold font-mono tabular-nums text-white">
                  {constancy.pct}%
                </span>
                <span className="text-[11px] text-slate-400">Constancia</span>
              </div>
            </div>

            <div className="flex-1 space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">Racha activa</span>
                <span className="inline-flex items-center gap-1 text-sm font-mono tabular-nums font-bold text-[#33C1FF]">
                  <Flame className="w-4 h-4" />
                  {profile.streakDays} días
                </span>
              </div>

              {period === 'semanal' ? (
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEK_LABELS.map((day, idx) => {
                    const done = profile.weeklyDaysDone[idx];
                    return (
                      <div key={day} className="flex flex-col items-center gap-1">
                        <span className="text-[10px] text-slate-400 font-medium">{day}</span>
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono ${
                            done
                              ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                              : 'bg-[#131B28] text-slate-500 border border-white/8'
                          }`}
                          aria-label={`${day}: ${done ? 'completado' : 'pendiente'}`}
                        >
                          {done ? <Check className="w-3.5 h-3.5" /> : '·'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl bg-[#06080D] border border-white/8 p-3 space-y-1">
                  <p className="text-xs text-slate-300">
                    Llevas{' '}
                    <strong className="font-mono text-white">{constancy.completed}</strong>{' '}
                    {constancy.unitLabel}.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {constancy.remaining > 0
                      ? `Te faltan ${constancy.remaining} para cerrar tu objetivo ${period}.`
                      : `¡Objetivo ${period} completado!`}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Rutina del Coach recibida + Botón Iniciar Entrenamiento */}
      <section className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {latestCoachRoutine ? (
              <img
                src={latestCoachRoutine.coachAvatar}
                alt={`Coach ${latestCoachRoutine.coachName}`}
                referrerPolicy="no-referrer"
                className="w-14 h-16 rounded-xl object-cover object-top border border-[#00A8FF]/50 shrink-0"
              />
            ) : (
              <div className="w-14 h-16 rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 flex items-center justify-center shrink-0">
                <Dumbbell className="w-6 h-6 text-[#33C1FF]" />
              </div>
            )}

            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#33C1FF]">
                {latestCoachRoutine
                  ? `Rutina de Coach ${latestCoachRoutine.coachName} · ${latestCoachRoutine.sentAt}`
                  : 'Tu entrenamiento de hoy'}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-white truncate mt-0.5">
                {latestCoachRoutine ? latestCoachRoutine.title : 'Entrena por tu cuenta o con Coach'}
              </h2>
              {latestCoachRoutine && (
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  {latestCoachRoutine.exercises.length} ejercicios · {latestCoachRoutine.frequency} · Pulsa para abrir en Entreno
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {latestCoachRoutine && (
              <button
                type="button"
                onClick={() => onStartCoachRoutine(latestCoachRoutine)}
                className="min-h-[46px] px-5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Dumbbell className="w-4 h-4" />
                Abrir mi rutina
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('entreno')}
              className={`min-h-[46px] px-5 rounded-xl font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                latestCoachRoutine
                  ? 'bg-[#131B28] hover:border-[#00A8FF] border border-white/15 text-white'
                  : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D]'
              }`}
            >
              Iniciar entrenamiento
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. Clases Reservadas + Retos Gym Bro de Hoy */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Booked Classes (Right underneath training) */}
        <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-[#00A8FF]" />
              <h2 className="text-lg font-bold text-white">Tus Clases Reservadas</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('clases')}
              className="text-xs font-semibold text-[#33C1FF] hover:underline cursor-pointer"
            >
              Ver todas
            </button>
          </div>

          {bookedClasses.length === 0 ? (
            <div className="rounded-xl bg-[#06080D] border border-white/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Sin clases reservadas</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Reserva Jiu-Jitsu, Boxeo o Jumping Fitness con antelación.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('clases')}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#00A8FF]/18 hover:bg-[#00A8FF] text-[#33C1FF] hover:text-[#04070D] border border-[#00A8FF]/40 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Reservar clase
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/8 border-t border-white/8">
              {bookedClasses.map((session) => (
                <div
                  key={session.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#33C1FF]">{session.discipline}</p>
                    <p className="text-sm font-bold text-white truncate">{session.title}</p>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      {session.day} {session.time} · {session.durationMin} min · {session.instructor}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('clases')}
                    className="min-h-[36px] px-3 rounded-lg bg-[#131B28] hover:border-[#00A8FF] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
                  >
                    Gestionar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Today's Gym Bro Challenges */}
        <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Swords className="w-5 h-5 text-[#00A8FF]" />
              <h2 className="text-lg font-bold text-white">Retos Gym Bro de Hoy</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('club')}
              className="text-xs font-semibold text-[#33C1FF] hover:underline cursor-pointer"
            >
              Ir a Gym Bro
            </button>
          </div>

          {todayPeerChallenges.length === 0 ? (
            <div className="rounded-xl bg-[#06080D] border border-white/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Sin retos programados hoy</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Escanea el QR de un amigo en Club y rétale a un ejercicio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('club')}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#00A8FF]/18 hover:bg-[#00A8FF] text-[#33C1FF] hover:text-[#04070D] border border-[#00A8FF]/40 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Lanzar reto
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/8 border-t border-white/8">
              {todayPeerChallenges.map((duel) => {
                const opponentAlias = duel.opponentAlias || duel.opponentName;
                return (
                  <div
                    key={duel.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#33C1FF]">
                        vs @{opponentAlias} ·{' '}
                        <span className="text-amber-300">
                          {duel.status === 'pendiente' ? 'Pendiente' : 'Aceptado'}
                        </span>
                      </p>
                      <p className="text-sm font-bold text-white truncate">
                        {duel.exerciseName || duel.workoutTitle}
                      </p>
                      <p className="text-xs text-slate-400 truncate">{duel.targetGoal}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('club')}
                      className="min-h-[36px] px-3 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold cursor-pointer shrink-0"
                    >
                      Ver reto
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
