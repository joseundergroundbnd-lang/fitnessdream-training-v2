import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarCheck,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Dumbbell,
  Flame,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  VideoOff,
} from 'lucide-react';
import type { AccountingTransaction, MuscleGroup } from '../types/gym';
import type { MemberDossierSummary } from '../utils/coachInsights';
import { formatMembershipDisplay } from '../utils/direccionLogic';
import { formatDateEsFromIso } from '../utils/gymLogic';
import { formatLockerLabel, getLockerZone } from '../utils/lockerLogic';
import { MemberAvatar, MemberPhotoLightbox } from './MemberPhotoTools';

interface CoachMemberDossierCardProps {
  dossier: MemberDossierSummary;
  compact?: boolean;
  accentTheme?: 'blue' | 'gold';
  onSelectMuscleGroup?: (muscle: MuscleGroup) => void;
  receptionActions?: React.ReactNode;
  onRequestChangePhoto?: () => void;
  memberTransactions?: AccountingTransaction[];
}

export const CoachMemberDossierCard: React.FC<CoachMemberDossierCardProps> = ({
  dossier,
  compact = false,
  accentTheme = 'blue',
  onSelectMuscleGroup,
  receptionActions,
  onRequestChangePhoto,
  memberTransactions = [],
}) => {
  const [expanded, setExpanded] = useState(!compact);
  const [photoLightboxOpen, setPhotoLightboxOpen] = useState(false);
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
    activityPacks,
    completedChallengesCount,
    monthlyAttendedCount,
    rentedLockers,
  } = dossier;

  const isGold = accentTheme === 'gold';
  const membershipDisplay = formatMembershipDisplay(member.tier, member.monthlyFee);
  const paidUntilFormatted = formatDateEsFromIso(member.paidUntilDateIso);

  const activePaidTxs = memberTransactions.filter((tx) => tx.status === 'cobrada');
  const latestPremiumTx = activePaidTxs.find(
    (tx) => tx.category === 'premium' || tx.concept.toLowerCase().includes('premium')
  );
  const latestPremiumText = `${latestPremiumTx?.concept ?? ''} ${latestPremiumTx?.notes ?? ''}`.toLowerCase();

  const hasJiuJitsu =
    member.tier === 'Jiu-Jitsu' ||
    (member.tier === 'Premium' && latestPremiumText.includes('jiu')) ||
    activePaidTxs.some(
      (tx) =>
        tx.category === 'jiu-jitsu' ||
        (tx.category === 'premium' && `${tx.concept} ${tx.notes ?? ''}`.toLowerCase().includes('jiu'))
    ) ||
    activityPacks.some(
      (p) => p.discipline === 'Jiu-Jitsu' && Math.max(0, p.totalClasses - p.usedClasses) > 0
    );

  const hasBoxeo =
    member.tier === 'Boxeo' ||
    (member.tier === 'Premium' && latestPremiumText.includes('boxeo')) ||
    activePaidTxs.some(
      (tx) =>
        tx.category === 'boxeo' ||
        (tx.category === 'premium' && `${tx.concept} ${tx.notes ?? ''}`.toLowerCase().includes('boxeo'))
    ) ||
    activityPacks.some(
      (p) => p.discipline === 'Boxeo' && Math.max(0, p.totalClasses - p.usedClasses) > 0
    );

  const attendanceToneClass =
    attendanceBadge.status === 'activo'
      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
      : attendanceBadge.status === 'riesgo'
        ? 'bg-rose-950/55 border-rose-500/45 text-rose-200'
        : attendanceBadge.status === 'irregular'
          ? 'bg-amber-950/50 border-amber-500/45 text-amber-200'
          : 'bg-slate-900/80 border-white/15 text-slate-300';

  const outerBorder = isGold ? 'border-amber-400/40' : 'border-[#00A8FF]/35';
  const aliasColor = isGold ? 'text-amber-300' : 'text-[#33C1FF]';
  const iconAccent = isGold ? 'text-amber-300' : 'text-[#33C1FF]';

  return (
    <section
      aria-label={`Ficha completa del socio ${member.name}`}
      className={`rounded-2xl bg-[#070B12] border ${outerBorder} overflow-hidden`}
    >
      <MemberPhotoLightbox
        isOpen={photoLightboxOpen}
        name={member.name}
        alias={member.alias}
        memberCode={member.memberCode}
        subtitle={membershipDisplay.planLabel}
        avatarUrl={avatarUrl}
        onClose={() => setPhotoLightboxOpen(false)}
        onRequestChangePhoto={onRequestChangePhoto}
      />

      {/* Top Identity Strip: Photo + Name/Alias/Nº Socio + Payment + Attendance + Packs + Challenges */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0D1624] via-[#0B121D] to-[#080D16] border-b border-white/8 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <MemberAvatar
                name={member.name}
                avatarUrl={avatarUrl}
                size="lg"
                accent={isGold ? 'gold' : 'blue'}
                onClick={() => setPhotoLightboxOpen(true)}
                title={`Pulsa para ampliar la foto de ${member.name}`}
              />
              {onRequestChangePhoto && (
                <button
                  type="button"
                  onClick={onRequestChangePhoto}
                  title="Hacer o cambiar foto con cámara / QR móvil"
                  aria-label={`Cambiar foto de ${member.name}`}
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] border-2 border-[#0B121D] flex items-center justify-center shadow-md cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-base sm:text-lg font-bold text-white truncate">
                  {member.name}
                </h4>
                {member.alias && (
                  <span className={`text-xs font-mono font-semibold ${aliasColor}`}>
                    @{member.alias}
                  </span>
                )}
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-white/10 text-white">
                  Nº {member.memberCode}
                </span>
              </div>

              <p className="text-xs text-slate-300 mt-0.5 truncate">
                <strong className="text-white">{membershipDisplay.planLabel}</strong> ·{' '}
                {membershipDisplay.priceText} · Día cobro{' '}
                <span className="font-mono text-white">{member.billingDay ?? 5}</span>
                {member.phone ? ` · Tel. ${member.phone}` : ''}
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

                {/* Membership Plan & Combat Disciplines (Jiu-Jitsu / Boxeo) */}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D121B] border border-amber-400/35 text-xs font-bold text-amber-200">
                  <Dumbbell className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>{membershipDisplay.planLabel}</span>
                </span>

                {hasJiuJitsu && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-950/60 border border-sky-400/50 text-xs font-bold text-sky-200">
                    <Swords className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <span>Jiu-Jitsu</span>
                  </span>
                )}

                {hasBoxeo && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-950/60 border border-rose-400/50 text-xs font-bold text-rose-200">
                    <Swords className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                    <span>Boxeo</span>
                  </span>
                )}

                {/* Completed Challenges */}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D121B] border border-white/12 text-xs font-semibold text-slate-200">
                  <Trophy className={`w-3.5 h-3.5 ${iconAccent} shrink-0`} />
                  <span>
                    {completedChallengesCount}{' '}
                    {completedChallengesCount === 1 ? 'reto cumplido' : 'retos cumplidos'}
                  </span>
                </span>

                {/* Gym Locker Status & Assigned Number */}
                {rentedLockers.length > 0 ? (
                  rentedLockers.map((locker) => {
                    const isBoys = getLockerZone(locker.lockerNumber) === 'chicos';
                    return (
                      <span
                        key={locker.lockerId}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 text-xs font-mono font-black ${
                          isBoys
                            ? 'bg-[#041824] border-[#00E5FF] text-[#7CF5FF] shadow-[0_0_10px_rgba(0,229,255,0.45)]'
                            : 'bg-[#240417] border-[#FF2E93] text-[#FF85C2] shadow-[0_0_10px_rgba(255,46,147,0.45)]'
                        }`}
                      >
                        <KeyRound className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {formatLockerLabel(locker.lockerNumber)} ({isBoys ? 'Chicos' : 'Chicas'})
                        </span>
                      </span>
                    );
                  })
                ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D121B] border border-white/10 text-xs font-medium text-slate-400">
                      <KeyRound className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>Sin taquilla</span>
                    </span>
                  )}

                  {/* RGPD / LO 1/1982 Social Media Image Consent Indicator for Staff & Coaches */}
                  {member.privacyConsents?.socialMediaImageConsent ? (
                    <span
                      title="El socio ha autorizado explícitamente aparecer en fotos/vídeos de Redes Sociales del club (LO 1/1982)."
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/45 text-xs font-bold text-emerald-200"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>RRSS: Imagen autorizada</span>
                    </span>
                  ) : (
                    <span
                      title="Este socio NO ha autorizado cesión de imagen para Redes Sociales. No grabar ni publicar en Instagram/Reels (RGPD / LO 1/1982)."
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-950/75 border border-rose-500/65 text-xs font-black text-rose-200"
                    >
                      <VideoOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span>NO GRABAR · Sin cesión RRSS</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

          {compact && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="self-start sm:self-center min-h-[36px] px-3 rounded-xl bg-[#0D121B] hover:border-amber-400 border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>{expanded ? 'Ocultar ficha' : 'Ver historial, membresía y clases'}</span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {receptionActions && (
          <div className="pt-3 border-t border-white/8">{receptionActions}</div>
        )}
      </div>

      {/* Expandable 360 Detail Grid */}
      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Anti-repeat Muscle Group Guide (Critical when designing a routine) */}
          <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Dumbbell className={`w-3.5 h-3.5 ${iconAccent}`} />
                <span>Control de grupos musculares (para no repetir)</span>
              </p>
              <span className="text-[11px] font-mono text-slate-400">
                {monthlyAttendedCount} días este mes · {assignedRoutinesCount} rutinas ·{' '}
                {member.loyaltyPoints ?? 0} pts QR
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Column 1: Days Attended at the Gym */}
            <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <CalendarDays className={`w-3.5 h-3.5 ${iconAccent}`} />
                  <span>Días asistidos este mes</span>
                </p>
                <span className="text-[11px] font-mono text-slate-300 font-bold">
                  {monthlyAttendedCount} días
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
                  <span>Qué grupos entrenó</span>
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

            {/* Column 3: Booked & Contracted Group Classes + Payment */}
            <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <CalendarCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Clases contratadas</span>
                </p>
                <span className="text-[11px] font-mono text-slate-400">
                  {bookedClasses.length} res.
                </span>
              </div>

              <p className="text-[11px] text-slate-400">{membershipDisplay.includesClassesLabel}</p>

              {bookedClasses.length > 0 ? (
                <ul className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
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
                  Cobro día {member.billingDay ?? 5}
                </span>
                <span
                  className={`font-bold ${
                    isCurrentOnPayment ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {isCurrentOnPayment ? 'Al día' : 'Pendiente'}
                </span>
              </div>
            </div>

            {/* Column 4: Membresía contratada, Jiu-Jitsu / Boxeo y Retos */}
            <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5 text-amber-300" />
                  <span>Membresía y Actividades</span>
                </p>
                <span className="text-[11px] font-mono text-amber-300 font-bold">
                  {membershipDisplay.priceText}
                </span>
              </div>

              <div className="rounded-lg bg-[#06080D] border border-amber-400/25 px-3 py-2 space-y-0.5">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Tipo de membresía
                </p>
                <p className="text-xs font-black text-white">{membershipDisplay.planLabel}</p>
                <p className="text-[11px] text-slate-400">
                  {paidUntilFormatted
                    ? `Vigente hasta ${paidUntilFormatted}`
                    : `Día de cobro habitual: día ${member.billingDay ?? 5}`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div
                  className={`rounded-lg px-2.5 py-2 border flex items-center justify-between gap-1.5 ${
                    hasJiuJitsu
                      ? 'bg-sky-950/45 border-sky-400/50 text-sky-100'
                      : 'bg-[#06080D] border-white/8 text-slate-400'
                  }`}
                >
                  <span className="text-xs font-bold">Jiu-Jitsu</span>
                  <span
                    className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${
                      hasJiuJitsu
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    {hasJiuJitsu ? 'Sí' : 'No'}
                  </span>
                </div>

                <div
                  className={`rounded-lg px-2.5 py-2 border flex items-center justify-between gap-1.5 ${
                    hasBoxeo
                      ? 'bg-rose-950/45 border-rose-400/50 text-rose-100'
                      : 'bg-[#06080D] border-white/8 text-slate-400'
                  }`}
                >
                  <span className="text-xs font-bold">Boxeo</span>
                  <span
                    className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${
                      hasBoxeo
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    {hasBoxeo ? 'Sí' : 'No'}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-white/8 flex items-center justify-between text-[11px]">
                <span className="text-slate-400 inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-300" />
                  Retos cumplidos
                </span>
                <span className="font-mono font-bold text-white">
                  {completedChallengesCount} · {member.loyaltyPoints ?? 0} pts
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
