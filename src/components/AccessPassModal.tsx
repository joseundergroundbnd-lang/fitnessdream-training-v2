import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  DoorOpen,
  Nfc,
  ShieldAlert,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import type { MemberProfile } from '../types/gym';
import {
  evaluateTurnstileAccess,
  formatDateEsFromIso,
  getMembershipExpirationAlert,
  isMembershipExpiredByDate,
  resolveEffectiveFeeStatus,
} from '../utils/gymLogic';
import {
  buildMemberQrPayload,
  generateMemberCodeFromUid,
  sanitizeMemberCode,
} from '../utils/qrPass';
import { BrandLogo } from './BrandLogo';
import { RealQrCode } from './RealQrCode';

interface AccessPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: MemberProfile;
  authUserUid?: string | null;
  onCheckIn?: () => void;
  isCloudSynced?: boolean;
}

export const AccessPassModal: React.FC<AccessPassModalProps> = ({
  isOpen,
  onClose,
  profile,
  authUserUid = null,
  isCloudSynced = false,
}) => {
  const [alarmTriggered, setAlarmTriggered] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setAlarmTriggered(false);
    }
  }, [isOpen]);

  const effectiveFeeStatus = resolveEffectiveFeeStatus(
    profile.feeStatus,
    profile.paidUntilDateIso
  );

  useEffect(() => {
    if (effectiveFeeStatus === 'al-dia') {
      setAlarmTriggered(false);
    }
  }, [effectiveFeeStatus]);

  if (!isOpen) return null;

  const memberUid = authUserUid || profile.memberId || 'current-user';
  const rawCode = profile.founderNumber?.trim() || '';
  const memberCode =
    authUserUid && (!rawCode || rawCode === '#0042' || rawCode === 'FD-0042')
      ? generateMemberCodeFromUid(authUserUid)
      : sanitizeMemberCode(rawCode);
  const qrPayload = buildMemberQrPayload(memberUid, memberCode);
  const accessEvaluation = evaluateTurnstileAccess(
    profile.feeStatus,
    profile.paidUntilDateIso,
    undefined,
    {
      qrBlocked: profile.qrBlocked,
      qrBlockedReason: profile.qrBlockedReason,
    }
  );
  const isQrBlocked = Boolean(profile.qrBlocked);
  const expirationAlert = getMembershipExpirationAlert(profile.feeStatus, profile.paidUntilDateIso);
  const isExpiringSoon = !isQrBlocked && expirationAlert.kind === 'expiring-soon';
  const isOverdue = !accessEvaluation.allowed;
  const isExpiredByDate = isMembershipExpiredByDate(profile.paidUntilDateIso);
  const formattedPaidUntil = formatDateEsFromIso(profile.paidUntilDateIso);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="access-pass-title"
    >
      <div
        className={`w-full max-w-md rounded-2xl bg-[#0D121B] overflow-hidden border-2 transition-colors ${
          alarmTriggered || isOverdue ? 'border-red-500' : 'border-white/12'
        }`}
      >
        {/* Top bar */}
        <div
          className={`flex items-center justify-between px-5 py-4 border-b ${
            alarmTriggered || isOverdue
              ? 'bg-red-950/80 border-red-500/40'
              : 'border-white/8'
          }`}
        >
          <div className="flex items-center gap-3">
            <BrandLogo variant="mark" size={44} />
            <div>
              <h2
                id="access-pass-title"
                className="text-xl font-bold tracking-[0.01em] text-white leading-none"
              >
                Control de Acceso
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                FitnessDreams Benidorm · Pase QR Oficial
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar pase de acceso"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/6 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Member identity with registered photo */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={profile.avatarUrl}
                alt={`Foto de ${profile.name}`}
                referrerPolicy="no-referrer"
                className={`w-11 h-11 rounded-full object-cover border-2 shrink-0 ${
                  isOverdue ? 'border-red-500' : 'border-[#00A8FF]'
                }`}
              />
              <div className="min-w-0">
                <p className="font-semibold text-white text-sm truncate">{profile.name}</p>
                <p className="text-xs text-[#33C1FF] font-mono tabular-nums">
                  {profile.tier} · {memberCode}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-slate-400">
                {formattedPaidUntil ? 'Próximo pago' : 'Estado cuota'}
              </p>
              <p
                className={`text-xs font-bold ${
                  isOverdue ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {isQrBlocked
                  ? 'Bloqueado · Admisión'
                  : isOverdue
                    ? isExpiredByDate && formattedPaidUntil
                      ? `Vencida (${formattedPaidUntil})`
                      : 'Pendiente de pago'
                    : formattedPaidUntil
                      ? `Al día · Hasta ${formattedPaidUntil}`
                      : 'Al día · Verde'}
              </p>
            </div>
          </div>

          {/* Read-only payment synchronization badge (QR never toggles manually) */}
          <div className="rounded-xl bg-[#06080D] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-300 flex items-center gap-1.5">
              {isCloudSynced ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-[#00A8FF] shrink-0" />
              )}
              QR sincronizado automáticamente con tus pagos en TPV
            </span>
            <span className="font-mono text-[#33C1FF] shrink-0">{memberCode}</span>
          </div>

          {/* AMBER 3-DAY EXPIRATION WARNING BANNER (FOR ALL MEMBERSHIPS) */}
          {!isOverdue && isExpiringSoon && (
            <div
              role="alert"
              className="rounded-xl bg-amber-500/15 border-2 border-amber-400/60 p-3.5 space-y-1.5"
            >
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>{expirationAlert.title}</span>
              </div>
              <p className="text-xs text-amber-100 leading-relaxed">
                {expirationAlert.message}
              </p>
            </div>
          )}

          {/* RED ALARM BANNER WHEN TURNSTILE BLOCKS OVERDUE MEMBER */}
          {(alarmTriggered || isOverdue) && (
            <div
              role="alert"
              className="rounded-xl bg-red-600/20 border-2 border-red-500 p-4 space-y-2"
            >
              <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>{accessEvaluation.title}</span>
              </div>
              <p className="text-xs text-red-100 leading-relaxed">
                {accessEvaluation.message}
              </p>
            </div>
          )}

          {/* Real ISO-Standard Scannable QR Container */}
          <div
            className={`rounded-2xl bg-white p-4 flex flex-col items-center border-4 transition-colors ${
              alarmTriggered || isOverdue
                ? 'border-red-500 shadow-[0_0_24px_rgba(239,68,68,0.4)]'
                : 'border-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.35)]'
            }`}
          >
            <RealQrCode
              value={qrPayload}
              size={208}
              fgColor="#06080D"
              label={`Código QR de acceso ${memberCode}`}
            />

            <div className="mt-2.5 flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className="font-bold text-slate-800">{memberCode}</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span
                className={`font-bold ${
                  isOverdue ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {isQrBlocked
                  ? 'BLOQUEADO · Derecho de admisión'
                  : isOverdue
                    ? isExpiredByDate && formattedPaidUntil
                      ? `BLOQUEADO · Venció ${formattedPaidUntil}`
                      : 'BLOQUEADO · Pendiente de pago'
                    : formattedPaidUntil
                      ? `QR VERDE · Válido hasta ${formattedPaidUntil}`
                      : 'QR VERDE · Listo para el lector'}
              </span>
            </div>
          </div>

          {/* NFC & Hours */}
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span className="flex items-center gap-1.5">
              <Nfc className="w-4 h-4 text-[#00A8FF]" />
              Muestra este QR al lector del torno
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#00A8FF]" />
              Aforo: 42 / 140
            </span>
          </div>

          {/* Turnstile Status (Read-only, strictly synced with recorded payments) */}
          {profile.checkedInToday && !isOverdue ? (
            <div className="rounded-xl bg-[#00A8FF]/12 border border-[#00A8FF]/30 px-4 py-3.5 flex items-center gap-2.5">
              <Check className="w-5 h-5 text-[#33C1FF] shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Entrada validada en torno</p>
                <p className="text-xs text-slate-300">
                  Hoy a las {profile.lastCheckInTime} · Racha activa: {profile.streakDays} días
                </p>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-xl px-4 py-3.5 border flex items-center gap-2.5 ${
                isOverdue
                  ? 'bg-red-950/45 border-red-500/40 text-red-100'
                  : 'bg-[#00A8FF]/10 border-[#00A8FF]/30 text-slate-200'
              }`}
            >
              {isOverdue ? (
                <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />
              ) : (
                <DoorOpen className="w-5 h-5 text-[#33C1FF] shrink-0" />
              )}
              <div className="text-xs leading-relaxed">
                {isQrBlocked ? (
                  <>
                    <p className="font-bold text-red-300">
                      Acceso bloqueado por Dirección (Derecho de admisión)
                    </p>
                    <p className="text-red-100/85">
                      {profile.qrBlockedReason?.trim()
                        ? `Motivo: ${profile.qrBlockedReason.trim()}. Acude a Dirección para más información.`
                        : 'Tu QR está bloqueado por incumplimiento de normas del centro. Solo Dirección puede reactivarlo.'}
                    </p>
                  </>
                ) : isOverdue ? (
                  <>
                    <p className="font-bold text-red-300">Acceso pendiente de validación</p>
                    <p className="text-red-100/85">
                      Pasa por mostrador de Dirección o recepción para regularizar tu cuota y reactivar tu pase.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-white">Pase QR oficial activo</p>
                    <p className="text-slate-300">
                      Muéstralo en recepción o al Coach para registrar tu entrada y sumar tu hábito diario.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
