import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Dumbbell,
  Flame,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { MuscleGroup } from '../types/gym';
import type { MemberDossierSummary } from '../utils/coachInsights';

interface CoachMemberDossierCardProps {
  dossier: MemberDossierSummary;
  compact?: boolean;
  onSelectMuscleGroup?: (muscle: MuscleGroup) => void;
}

function getMemberInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'FD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const CoachMemberDossierCard: React.FC<CoachMemberDossierCardProps> = ({
  dossier,
  compact = false,
  onSelectMuscleGroup,
}) => {
  const [expanded, setExpanded] = useState(!compact);
  const {
    member,
    avatarUrl,
    isCurrentOnPayment,
    attendanceBadge,
    attendedDays,
    recentWorkouts,
    recentMuscleGroupsToAvoid,
    freshMuscleGroupsSuggested,
    bookedClasses,
    assignedRoutinesCount,
  } = dossier;

  const attendanceToneClass =
    attendanceBadge.status === 'activo'
      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
      : attendanceBadge.status === 'riesgo'
        ? 'bg-rose-950/55 border-rose-500/45 text-rose-200'
        : attendanceBadge.status === 'irregular'
          ? 'bg-amber-950/50 border-amber-500/45 text-amber-200'
          : 'bg-slate-900/80 border-white/15 text-slate-300';

  return (
    <section
      aria-label={`Ficha completa del socio ${member.name}`}
      className="rounded-2xl bg-[#070B12] border border-[#00A8FF]/35 overflow-hidden"
    >
      {/* Top Identity Strip: Photo + Name/Alias + Payment Status + Attendance */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0D1624] via-[#0B121D] to-[#080D16] border-b border-white/8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`Foto de perfil de ${member.name}`}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl object-cover object-top border-2 border-[#00A8FF]/60 shrink-0 bg-[#06080D]"
              />
            ) : (
              <div
                aria-hidden="true"
                className="w-14 h-14 rounded-2xl bg-[#00A8FF]/18 border-2 border-[#00A8FF]/50 text-[#33C1FF] font-black text-lg flex items-center justify-center shrink-0"
              >
                {getMemberInitials(member.name)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-base sm:text-lg font-bold text-white truncate">
                  {member.name}
                </h4>
                {member.alias && (
                  <span className="text-xs font-mono text-[#33C1FF]">@{member.alias}</span>
                )}
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/8 text-slate-300">
                  {member.memberCode}
                </span>
              </div>

              <p className="text-xs text-slate-400 mt-0.5 truncate">
                {member.tier} ({member.monthlyFee.toFixed(2)} €/mes · Día cobro{' '}
                {member.billingDay ?? 5}) · Objetivo: {member.goal || 'Fuerza y salud'}
              </p>

              <div className="flex flex-wrap items-center gap-2 mt-2">
                {/* Payment status */}
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${
                    isCurrentOnPayment
                      ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-200'
                      : 'bg-rose-950/70 border-rose-500/60 text-rose-200'
                  }`}
                >
                  {isCurrentOnPayment ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                  <span>
                    {isCurrentOnPayment ? 'Al corriente de pago' : 'Cuota pendiente'}
                  </span>
                </span>

                {/* Attendance status */}
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${attendanceToneClass}`}
                >
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span>{attendanceBadge.label}</span>
                </span>

                {/* Booked classes quick count */}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D121B] border border-white/12 text-xs font-semibold text-slate-200">
                  <CalendarCheck className="w-3.5 h-3.5 text-[#33C1FF] shrink-0" />
                  <span>
                    {bookedClasses.length}{' '}
                    {bookedClasses.length === 1 ? 'clase reservada' : 'clases reservadas'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {compact && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="self-start sm:self-center min-h-[36px] px-3 rounded-xl bg-[#0D121B] hover:border-[#00A8FF] border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>{expanded ? 'Ocultar ficha' : 'Ver historial y clases'}</span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Expandable 360 Detail Grid */}
      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Anti-repeat Muscle Group Guide (Critical when designing a routine) */}
          <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Dumbbell className="w-3.5 h-3.5 text-[#33C1FF]" />
                <span>Control de grupos musculares (para no repetir)</span>
              </p>
              <span className="text-[11px] font-mono text-slate-400">
                {assignedRoutinesCount} rutinas enviadas · {attendanceBadge.summary}
              </span>
            </div>

            {recentMuscleGroupsToAvoid.length > 0 ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1 mr-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Entrenado recientemente (evitar repetir):
                  </span>
                  {recentMuscleGroupsToAvoid.map((mg) => (
                    <span
                      key={mg}
                      className="px-2 py-0.5 rounded-md bg-amber-500/18 border border-amber-400/45 text-[11px] font-bold text-amber-200"
                    >
                      {mg}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1 mr-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    Grupos descansados hoy:
                  </span>
                  {freshMuscleGroupsSuggested.map((mg) =>
                    onSelectMuscleGroup ? (
                      <button
                        key={mg}
                        type="button"
                        onClick={() => onSelectMuscleGroup(mg)}
                        className="px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 cursor-pointer transition-colors"
                      >
                        + {mg}
                      </button>
                    ) : (
                      <span
                        key={mg}
                        className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200"
                      >
                        {mg}
                      </span>
                    )
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Sin entrenamientos recientes registrados todavía. Todos los grupos musculares están
                disponibles para planificar hoy.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Column 1: Days Attended at the Gym */}
            <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-[#33C1FF]" />
                  <span>Días que ha venido al gym</span>
                </p>
                <span className="text-[11px] font-mono text-slate-400">
                  {attendedDays.length} reg.
                </span>
              </div>

              {attendedDays.length > 0 ? (
                <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {attendedDays.slice(0, 6).map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg bg-[#06080D] border border-white/8 px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {item.dateLabel}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">{item.detail}</p>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                          item.source === 'torno'
                            ? 'bg-emerald-500/18 text-emerald-300'
                            : 'bg-[#00A8FF]/18 text-[#33C1FF]'
                        }`}
                      >
                        {item.source === 'torno' ? 'QR' : 'Sala'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Sin entradas registradas todavía en el torno QR ni sesiones guardadas.
                </p>
              )}
            </div>

            {/* Column 2: What They Trained Those Days */}
            <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-300" />
                  <span>Qué entrenó esos días</span>
                </p>
                <span className="text-[11px] font-mono text-slate-400">
                  {recentWorkouts.length} ses.
                </span>
              </div>

              {recentWorkouts.length > 0 ? (
                <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {recentWorkouts.slice(0, 4).map((wk) => (
                    <li
                      key={wk.id}
                      className="rounded-lg bg-[#06080D] border border-white/8 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white truncate">{wk.title}</p>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {wk.dateLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {wk.muscleGroups.map((mg) => (
                          <span
                            key={`${wk.id}-${mg}`}
                            className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 text-[10px] font-bold"
                          >
                            {mg}
                          </span>
                        ))}
                      </div>
                      {wk.exercisesPreview.length > 0 && (
                        <p className="text-[11px] text-slate-400 truncate">
                          {wk.exercisesPreview.join(' · ')}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Aún no ha completado ningún entrenamiento desde la app de socio.
                </p>
              )}
            </div>

            {/* Column 3: Booked Group Classes & Payment Summary */}
            <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <CalendarCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Clases reservadas</span>
                </p>
                <span className="text-[11px] font-mono text-slate-400">
                  {bookedClasses.length} activas
                </span>
              </div>

              {bookedClasses.length > 0 ? (
                <ul className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                  {bookedClasses.map((cls) => (
                    <li
                      key={cls.bookingId}
                      className="rounded-lg bg-[#06080D] border border-white/8 px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{cls.title}</p>
                        <p className="text-[11px] text-[#33C1FF]">
                          {cls.discipline} · {cls.day} {cls.time}
                        </p>
                      </div>
                      {cls.isLive && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/18 text-emerald-300 shrink-0">
                          Live
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Sin clases dirigidas reservadas esta semana.
                </p>
              )}

              <div className="pt-2 border-t border-white/8 flex items-center justify-between text-[11px]">
                <span className="text-slate-400 inline-flex items-center gap-1">
                  <CreditCard className="w-3 h-3" />
                  Estado de cuota
                </span>
                <span
                  className={`font-bold ${
                    isCurrentOnPayment ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {isCurrentOnPayment ? 'Al día' : 'Pendiente de pago'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
