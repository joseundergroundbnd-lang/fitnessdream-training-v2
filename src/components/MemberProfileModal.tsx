import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Gift,
  KeyRound,
  Lock,
  MessageCircle,
  Printer,
  QrCode,
  Receipt,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BULL_AVATAR_URL, LOYALTY_REWARDS } from '../data/seedData';
import type {
  AccountingTransaction,
  CompletedWorkout,
  GymClassSession,
  GymLocker,
  LoyaltyReward,
  MemberInvoice,
  MemberPrivacyConsents,
  MemberProfile,
  PrivacyArcoRequest,
  PrivacyArcoRightType,
} from '../types/gym';
import { formatLockerLabel, getLockerZone } from '../utils/lockerLogic';
import {
  formatDateEsFromIso,
  getMembershipExpirationAlert,
  isMembershipExpiredByDate,
  resolveEffectiveFeeStatus,
} from '../utils/gymLogic';
import { getDisplayAlias } from '../utils/memberExperience';
import { formatMembershipDisplay } from '../utils/direccionLogic';
import { computeMemberPaymentSummary, formatEur } from '../utils/accountingLogic';
import {
  buildInvoiceHtmlDocument,
  buildReceiptTicketHtmlDocument,
  buildReceiptTicketWhatsAppUrl,
  downloadInvoiceDocument,
  downloadReceiptTicketDocument,
  printHtmlDocument,
} from '../utils/invoiceTemplate';
import {
  ARCO_RIGHT_LABELS,
  PRIVACY_CONTROLLER_EMAIL,
  buildMemberDataPortabilityExport,
  createPrivacyConsentsRecord,
  downloadMemberDataPortabilityJson,
  formatShortSpanishDateFromIso,
  isRealUploadedMemberPhoto,
} from '../utils/privacyCompliance';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';

export interface MemberProfileSaveResult {
  savedToCloud: boolean;
  memberCode?: string;
  error?: string;
}

interface MemberProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: MemberProfile;
  authUser?: User | null;
  onSignInGoogle?: () => Promise<void>;
  onSignOutGoogle?: () => Promise<void>;
  paymentHistory?: AccountingTransaction[];
  invoices?: MemberInvoice[];
  issuerCif?: string;
  onRefreshPayments?: () => void;
  rentedLockers?: GymLocker[];
  completedWorkouts?: CompletedWorkout[];
  classes?: GymClassSession[];
  privacyRequests?: PrivacyArcoRequest[];
  onSaveProfile: (updates: {
    name: string;
    alias: string;
    email: string;
    phone: string;
    memberNumberInput?: string;
    goal: string;
    avatarUrl: string;
  }) => MemberProfileSaveResult | void | Promise<MemberProfileSaveResult | void>;
  onUpdatePrivacyConsents?: (params: {
    consents: MemberPrivacyConsents;
    clearRealPhoto?: boolean;
  }) => Promise<{ savedToCloud: boolean; error?: string }> | void;
  onSubmitArcoRequest?: (params: {
    rightType: PrivacyArcoRightType;
    details: string;
  }) => Promise<{ savedToCloud: boolean; request?: PrivacyArcoRequest; error?: string }>;
  onRedeemReward: (reward: LoyaltyReward) => { success: boolean; message: string };
  onOpenQrPass: () => void;
}

function compressImageDataUrl(rawDataUrl: string, maxDim = 320, quality = 0.78): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = Math.min(maxDim, Math.max(img.width, img.height) || maxDim);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export const MemberProfileModal: React.FC<MemberProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  authUser = null,
  onSignInGoogle,
  onSignOutGoogle,
  paymentHistory = [],
  invoices = [],
  issuerCif = '',
  onRefreshPayments,
  rentedLockers = [],
  completedWorkouts = [],
  classes = [],
  privacyRequests = [],
  onSaveProfile,
  onUpdatePrivacyConsents,
  onSubmitArcoRequest,
  onRedeemReward,
  onOpenQrPass,
}) => {
  const [section, setSection] = useState<'datos' | 'pagos' | 'puntos' | 'privacidad'>('datos');
  const [privacyPolicyOpen, setPrivacyPolicyOpen] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [privacyNotice, setPrivacyNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [arcoRightType, setArcoRightType] = useState<PrivacyArcoRightType>('supresion');
  const [arcoDetails, setArcoDetails] = useState('');
  const [submittingArco, setSubmittingArco] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(
    null
  );
  const [rewardNotice, setRewardNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  // Keep avatar freshly hydrated whenever modal opens or profile updates from cloud/Dirección
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    setAvatarUrl(profile.avatarUrl || BULL_AVATAR_URL);
  }, [isOpen, profile.avatarUrl]);

  // Refresh member payment tickets automatically when opening Perfil or switching to Pagos
  useEffect(() => {
    if (!isOpen) return;
    if (section === 'datos' || section === 'pagos') {
      onRefreshPayments?.();
    }
  }, [isOpen, section, onRefreshPayments]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const paymentSummary = useMemo(
    () => computeMemberPaymentSummary(paymentHistory),
    [paymentHistory]
  );

  if (!isOpen) return null;

  const effectiveFeeStatus = resolveEffectiveFeeStatus(
    profile.feeStatus,
    profile.paidUntilDateIso
  );
  const expirationAlert = getMembershipExpirationAlert(
    profile.feeStatus,
    profile.paidUntilDateIso
  );
  const isExpiringSoon = expirationAlert.kind === 'expiring-soon';
  const isQrBlocked = Boolean(profile.qrBlocked);
  const isOverdue = effectiveFeeStatus === 'pendiente';
  const isAccessBlocked = isQrBlocked || isOverdue;
  const isExpiredByDate = isMembershipExpiredByDate(profile.paidUntilDateIso);
  const formattedPaidUntil = formatDateEsFromIso(profile.paidUntilDateIso);
  const latestActiveTicket =
    paymentHistory.find((tx) => tx.status !== 'anulada') ?? paymentHistory[0] ?? null;

  const handleStartCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setCameraError('No pudimos abrir la cámara directa. Puedes subir tu foto desde la galería.');
      fileInputRef.current?.click();
    }
  };

  const handleCaptureCameraFrame = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    const size = 320;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const vw = videoRef.current.videoWidth || size;
    const vh = videoRef.current.videoHeight || size;
    const minDim = Math.min(vw, vh);
    const sx = (vw - minDim) / 2;
    const sy = (vh - minDim) / 2;
    ctx.drawImage(videoRef.current, sx, sy, minDim, minDim, 0, 0, size, size);
    setAvatarUrl(canvas.toDataURL('image/jpeg', 0.8));
    stopCamera();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void compressImageDataUrl(reader.result, 320, 0.78).then((compressed) => {
          setAvatarUrl(compressed);
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveNotice(null);
    stopCamera();
    try {
      const result = await onSaveProfile({
        name: profile.name,
        alias: profile.alias || getDisplayAlias(profile.alias, profile.name),
        email: profile.email || authUser?.email || '',
        phone: profile.phone || '',
        goal: profile.goal || 'Hipertrofia y Fuerza',
        avatarUrl,
      });

      if (result && result.savedToCloud) {
        setSaveNotice({
          tone: 'ok',
          text: 'Foto de perfil actualizada y sincronizada con Dirección.',
        });
      } else if (result && result.error) {
        setSaveNotice({
          tone: 'warn',
          text: `Foto guardada en tu móvil, pero sin sincronización en la nube: ${result.error}`,
        });
      } else {
        setSaveNotice({
          tone: 'ok',
          text: 'Foto de perfil actualizada.',
        });
      }
    } catch (err) {
      setSaveNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar tu foto de perfil.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRedeem = (reward: LoyaltyReward) => {
    const res = onRedeemReward(reward);
    setRewardNotice({ ok: res.success, text: res.message });
    window.setTimeout(() => setRewardNotice(null), 4000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Mi Perfil de Socio FitnessDreams"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#06080D] border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={avatarUrl}
              alt={`Foto de ${profile.name}`}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#00A8FF] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#33C1FF] truncate">
                @{getDisplayAlias(profile.alias, profile.name)} · {profile.founderNumber}
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-white truncate">
                Mi Perfil de Socio
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Mi Perfil"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/6 hover:bg-white/12 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div
          className="px-5 pt-3 pb-2 bg-[#06080D]/60 border-b border-white/8 flex items-center gap-2 overflow-x-auto shrink-0"
          role="tablist"
          aria-label="Secciones de Mi Perfil"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'datos'}
            onClick={() => setSection('datos')}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              section === 'datos'
                ? 'bg-[#00A8FF] text-[#04070D]'
                : 'bg-[#131B28] text-slate-300 hover:text-white'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            Datos y Alias
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'pagos'}
            onClick={() => setSection('pagos')}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              section === 'pagos'
                ? 'bg-[#00A8FF] text-[#04070D]'
                : 'bg-[#131B28] text-slate-300 hover:text-white'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Pagos y Facturas ({paymentHistory.length + invoices.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'puntos'}
            onClick={() => setSection('puntos')}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              section === 'puntos'
                ? 'bg-[#00A8FF] text-[#04070D]'
                : 'bg-[#131B28] text-slate-300 hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            Puntos ({profile.loyaltyPoints})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'privacidad'}
            onClick={() => setSection('privacidad')}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              section === 'privacidad'
                ? 'bg-emerald-400 text-[#04070D]'
                : 'bg-[#131B28] text-emerald-300 hover:text-white border border-emerald-500/25'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Privacidad y RGPD
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* TAB 1: DATOS PERSONALES, ALIAS Y PAGOS (READ-ONLY) */}
          {section === 'datos' && (
            <div className="space-y-5">
              {/* Read-Only Membership & Payment Status Card (Set by Reception) */}
              <div
                className={`rounded-2xl p-4 border space-y-3 ${
                  isAccessBlocked
                    ? 'bg-rose-950/35 border-rose-500/45'
                    : isExpiringSoon
                      ? 'bg-amber-950/25 border-amber-400/55'
                      : 'bg-[#06080D] border-[#00A8FF]/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#33C1FF]" />
                    <span className="text-xs font-semibold text-slate-300">
                      Tu membresía y estado de cuota
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                      isAccessBlocked
                        ? 'text-rose-400'
                        : isExpiringSoon
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {isQrBlocked ? (
                      <>
                        <ShieldAlert className="w-4 h-4" />
                        QR Bloqueado · Derecho de admisión
                      </>
                    ) : isOverdue ? (
                      <>
                        <ShieldAlert className="w-4 h-4" />
                        {isExpiredByDate && formattedPaidUntil
                          ? `Cuota vencida (${formattedPaidUntil}) · QR en rojo`
                          : 'Cuota pendiente · QR en rojo'}
                      </>
                    ) : isExpiringSoon ? (
                      <>
                        <AlertTriangle className="w-4 h-4" />
                        Caduca {expirationAlert.daysLeft === 1 ? 'mañana' : `en ${expirationAlert.daysLeft} días`} ({formattedPaidUntil})
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        {formattedPaidUntil
                          ? `QR Verde · Pagado hasta ${formattedPaidUntil}`
                          : 'Al corriente de pago'}
                      </>
                    )}
                  </span>
                </div>

                {isQrBlocked && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-500/15 border border-rose-500/55 px-3.5 py-2.5 flex items-start gap-2.5"
                  >
                    <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <div className="text-xs leading-relaxed">
                      <p className="font-bold text-rose-200">
                        Acceso QR bloqueado por Dirección (Derecho de admisión)
                      </p>
                      <p className="text-rose-100/90 mt-0.5">
                        {profile.qrBlockedReason?.trim()
                          ? `Motivo: ${profile.qrBlockedReason.trim()}. Acude a Dirección para más información.`
                          : 'Tu acceso está bloqueado temporalmente por Dirección por incumplimiento de normas del centro.'}
                      </p>
                    </div>
                  </div>
                )}

                {!isAccessBlocked && isExpiringSoon && (
                  <div
                    role="alert"
                    className="rounded-xl bg-amber-500/15 border border-amber-400/50 px-3.5 py-2.5 flex items-start gap-2.5"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <div className="text-xs leading-relaxed">
                      <p className="font-bold text-amber-200">{expirationAlert.title}</p>
                      <p className="text-amber-100/90 mt-0.5">{expirationAlert.message}</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/8">
                  <div>
                    <p className="text-[11px] text-slate-400">Tipo de membresía</p>
                    <p className="text-sm font-bold text-white mt-0.5">
                      {formatMembershipDisplay(profile.tier, profile.monthlyFee).planLabel}
                    </p>
                    <p className="text-[11px] font-mono text-[#33C1FF]">
                      {formatMembershipDisplay(profile.tier, profile.monthlyFee).priceText}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">
                      {formattedPaidUntil ? 'Próximo pago / Fin periodo pagado' : 'Día de cobro'}
                    </p>
                    <p
                      className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                        formattedPaidUntil
                          ? isOverdue
                            ? 'text-rose-300'
                            : isExpiringSoon
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                          : 'text-white'
                      }`}
                    >
                      {formattedPaidUntil || `Día ${profile.billingDay} de cada mes`}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formattedPaidUntil
                        ? isOverdue
                          ? 'QR en rojo hasta renovar en Recepción'
                          : 'QR verde hasta esta fecha · Cambio automático a rojo al vencer'
                        : 'Gestionado por Recepción'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Nº Socio oficial</p>
                    <p
                      data-testid="member-profile-number"
                      className="text-sm font-black font-mono text-amber-300 mt-0.5"
                    >
                      {profile.founderNumber}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{profile.email}</p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
                  {rentedLockers.length > 0 ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        {rentedLockers.map((l) => {
                          const isBoys = getLockerZone(l.lockerNumber) === 'chicos';
                          return (
                            <span
                              key={l.lockerId}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 text-xs font-mono font-black ${
                                isBoys
                                  ? 'bg-[#041824] border-[#00E5FF] text-[#7CF5FF] shadow-[0_0_10px_rgba(0,229,255,0.45)]'
                                  : 'bg-[#240417] border-[#FF2E93] text-[#FF85C2] shadow-[0_0_10px_rgba(255,46,147,0.45)]'
                              }`}
                            >
                              <KeyRound className="w-3.5 h-3.5 shrink-0" />
                              {formatLockerLabel(l.lockerNumber)} ({isBoys ? 'Chicos' : 'Chicas'})
                            </span>
                          );
                        })}
                      </div>
                      <span className="text-[11px] font-mono text-slate-300">
                        {rentedLockers[0]?.billingMonthKey
                          ? `Alquilada · ${rentedLockers[0].billingMonthKey}`
                          : 'Taquilla activa'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-medium text-slate-400 inline-flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                        Taquilla: <strong className="text-slate-300">Sin taquilla alquilada</strong>
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Alquiler 5,00 €/mes en Recepción
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Quick summary + latest ticket directly in Profile */}
              <div
                aria-label="Resumen de pagos y facturas del socio"
                className="rounded-2xl bg-[#06080D] border border-white/12 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-white flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-[#33C1FF]" />
                      Mis Tickets de Pago y Facturas
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {paymentSummary.paymentsCount}{' '}
                      {paymentSummary.paymentsCount === 1 ? 'ticket' : 'tickets'} ({formatEur(paymentSummary.totalPaidEur)}) ·{' '}
                      {invoices.length} {invoices.length === 1 ? 'factura oficial' : 'facturas oficiales'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('pagos')}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#00A8FF]/15 hover:bg-[#00A8FF]/25 border border-[#00A8FF]/40 text-xs font-bold text-[#33C1FF] cursor-pointer"
                  >
                    Ver historial completo
                  </button>
                </div>

                {latestActiveTicket && (
                  <div className="rounded-xl bg-[#0D121B] border border-[#00A8FF]/25 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Último ticket recibido · {latestActiveTicket.receiptNumber}
                      </p>
                      <p className="text-xs font-semibold text-white truncate mt-0.5">
                        {latestActiveTicket.concept}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {latestActiveTicket.dateIso} · {latestActiveTicket.timeLabel} ·{' '}
                        <strong className="text-white">
                          {formatEur(latestActiveTicket.finalAmountEur)}
                        </strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          printHtmlDocument(
                            buildReceiptTicketHtmlDocument(latestActiveTicket, { issuerCif })
                          )
                        }
                        className="min-h-[34px] px-2.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-slate-100 flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#33C1FF]" />
                        Imprimir
                      </button>
                      <a
                        href={buildReceiptTicketWhatsAppUrl(latestActiveTicket, { issuerCif })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/45 text-[11px] font-bold text-emerald-200 flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          downloadReceiptTicketDocument(latestActiveTicket, { issuerCif })
                        }
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#131B28] hover:bg-[#1b273a] border border-white/15 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#33C1FF]" />
                        Descargar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Google Account Connection / Switcher Bar */}
              {onSignInGoogle && (
                <div
                  className={`rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
                    authUser
                      ? 'bg-emerald-950/30 border-emerald-500/40'
                      : 'bg-amber-950/25 border-amber-400/45'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {authUser
                        ? `Sincronizado con la nube · ${authUser.email}`
                        : 'Sin cuenta Google conectada (solo guardado local)'}
                    </p>
                    <p className="text-[11px] text-slate-300">
                      {authUser
                        ? 'Los cambios que guardes aquí se actualizan al instante en Dirección y Coach.'
                        : 'Conecta tu cuenta Google para que tus datos coincidan con tu ficha de Dirección.'}
                    </p>
                  </div>
                  {authUser ? (
                    onSignOutGoogle && (
                      <button
                        type="button"
                        onClick={() => void onSignOutGoogle()}
                        className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
                      >
                        Cambiar cuenta Google
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => void onSignInGoogle()}
                      className="min-h-[38px] px-3.5 rounded-lg bg-white hover:bg-slate-100 text-[#04070D] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
                    >
                      Conectar con Google
                    </button>
                  )}
                </div>
              )}

              {/* Profile Photo Form + Strictly Read-Only Personal Data (Editable only in Dirección/Usuarios) */}
              <form onSubmit={(e) => void handleSubmitPhoto(e)} className="space-y-4">
                <div className="rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <img
                      src={avatarUrl}
                      alt="Tu foto de perfil"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover border-2 border-[#00A8FF] shrink-0"
                    />
                    <div className="flex-1 space-y-2">
                      <p className="text-xs font-semibold text-white">Foto de perfil</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleStartCamera()}
                          className="min-h-[38px] px-3 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Hacer foto
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[38px] px-3 rounded-lg bg-[#131B28] hover:border-[#00A8FF] border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#33C1FF]" />
                          Subir de galería
                        </button>
                        <button
                          type="button"
                          onClick={() => setAvatarUrl(BULL_AVATAR_URL)}
                          className="min-h-[38px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
                        >
                          Toro Dream
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          aria-label="Subir foto de perfil"
                          className="hidden"
                        />
                      </div>
                    </div>
                  </div>

                  {cameraError && <p className="text-xs text-amber-300">{cameraError}</p>}

                  {cameraActive && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <div className="relative rounded-xl overflow-hidden bg-black aspect-square max-w-[220px] mx-auto border border-[#00A8FF]/50">
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={handleCaptureCameraFrame}
                          className="min-h-[38px] px-4 rounded-lg bg-[#00A8FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          Capturar foto
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="min-h-[38px] px-3 rounded-lg bg-white/10 text-slate-300 text-xs cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/8">
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full min-h-[44px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-50 text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      {saving ? 'Guardando foto...' : 'Guardar mi foto de perfil'}
                    </button>
                  </div>
                </div>

                {saveNotice && (
                  <div
                    role={saveNotice.tone === 'err' ? 'alert' : 'status'}
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
                      saveNotice.tone === 'err'
                        ? 'bg-rose-950/60 border-rose-500/50 text-rose-100'
                        : saveNotice.tone === 'warn'
                          ? 'bg-amber-950/55 border-amber-400/50 text-amber-100'
                          : 'bg-emerald-950/55 border-emerald-500/50 text-emerald-100'
                    }`}
                  >
                    {saveNotice.text}
                  </div>
                )}

                {/* Read-only member details (only Dirección / Usuarios can edit) */}
                <div className="rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/8">
                    <p className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                      Ficha oficial de socio (solo lectura)
                    </p>
                    <span className="text-[11px] text-slate-400">
                      Modificación exclusiva en Dirección / Usuarios
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-[#0D121B] border border-white/6 px-3 py-2.5">
                      <dt className="text-[11px] text-slate-400">Nombre y apellidos</dt>
                      <dd className="text-sm font-semibold text-white mt-0.5">
                        {profile.name || '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#0D121B] border border-white/6 px-3 py-2.5">
                      <dt className="text-[11px] text-slate-400">Alias en el club</dt>
                      <dd className="text-sm font-semibold text-[#33C1FF] mt-0.5">
                        @{getDisplayAlias(profile.alias, profile.name)}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#0D121B] border border-white/6 px-3 py-2.5">
                      <dt className="text-[11px] text-slate-400">Nº de Socio oficial</dt>
                      <dd className="text-sm font-mono font-bold text-amber-300 mt-0.5">
                        {profile.founderNumber || '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#0D121B] border border-white/6 px-3 py-2.5">
                      <dt className="text-[11px] text-slate-400">Correo electrónico</dt>
                      <dd className="text-sm text-white truncate mt-0.5">
                        {profile.email || authUser?.email || '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#0D121B] border border-white/6 px-3 py-2.5">
                      <dt className="text-[11px] text-slate-400">Teléfono móvil</dt>
                      <dd className="text-sm font-mono text-white mt-0.5">
                        {profile.phone || '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#0D121B] border border-white/6 px-3 py-2.5">
                      <dt className="text-[11px] text-slate-400">Objetivo principal</dt>
                      <dd className="text-sm text-white mt-0.5">
                        {profile.goal || 'Entrenamiento General'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </form>
            </div>
          )}

          {/* TAB 2: HISTORIAL DE PAGOS, TICKETS Y FACTURAS OFICIALES */}
          {section === 'pagos' && (
            <div className="space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-[#06080D] border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Total abonado
                  </p>
                  <p className="text-base sm:text-lg font-mono font-black tabular-nums text-white mt-0.5">
                    {formatEur(paymentSummary.totalPaidEur)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#06080D] border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Pagos / Tickets
                  </p>
                  <p className="text-base sm:text-lg font-mono font-black tabular-nums text-[#33C1FF] mt-0.5">
                    {paymentSummary.paymentsCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[#06080D] border border-amber-400/25 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                    Facturas PDF
                  </p>
                  <p className="text-base sm:text-lg font-mono font-black tabular-nums text-amber-200 mt-0.5">
                    {invoices.length}
                  </p>
                </div>
              </div>

              {/* Official Invoices Section */}
              <section
                aria-label="Mis facturas oficiales"
                className="rounded-2xl bg-[#06080D] border border-amber-400/30 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-300" />
                    <h3 className="text-sm font-bold text-white">Mis Facturas Oficiales</h3>
                  </div>
                  <span className="text-[11px] font-mono text-amber-200">
                    {invoices.length} {invoices.length === 1 ? 'factura' : 'facturas'}
                  </span>
                </div>

                {invoices.length === 0 ? (
                  <p className="text-xs text-slate-400 pt-2 border-t border-white/8">
                    Todavía no tienes facturas emitidas. Si necesitas una factura oficial con IVA
                    desglosado, pídela en Recepción y aparecerá aquí lista para descargar.
                  </p>
                ) : (
                  <div className="divide-y divide-white/8 border-t border-white/8">
                    {invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono font-black text-amber-300">
                              {inv.invoiceNumber}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {inv.dateIso}
                            </span>
                            {inv.sentToEmail && (
                              <span className="text-[10px] font-semibold text-emerald-300">
                                · Enviada por email
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-white mt-0.5 truncate">
                            {inv.concept}
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                            Base {formatEur(inv.subtotalBaseEur)} + IVA {inv.taxRatePct}% (
                            {formatEur(inv.taxAmountEur)}) ={' '}
                            <strong className="text-white">{formatEur(inv.totalEur)}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => printHtmlDocument(buildInvoiceHtmlDocument(inv))}
                            className="min-h-[36px] px-2.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Imprimir
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadInvoiceDocument(inv)}
                            className="min-h-[36px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Descargar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Complete Payment & Ticket History */}
              <section
                aria-label="Historial de pagos y tickets de compra"
                className="rounded-2xl bg-[#06080D] border border-white/12 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#33C1FF]" />
                    <h3 className="text-sm font-bold text-white">
                      Historial de Pagos y Tickets
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Fecha, concepto y justificante
                  </span>
                </div>

                {paymentHistory.length === 0 ? (
                  <p className="text-xs text-slate-400 pt-2 border-t border-white/8">
                    Aún no hay pagos registrados en tu cuenta. Cada cuota, pase o compra en
                    Recepción quedará guardada aquí y recibirás el ticket en tus mensajes.
                  </p>
                ) : (
                  <div className="divide-y divide-white/8 border-t border-white/8">
                    {paymentHistory.map((tx) => {
                      const voided = tx.status === 'anulada';
                      return (
                        <div
                          key={tx.id}
                          className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                            voided ? 'opacity-50 line-through' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">{tx.concept}</p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {tx.dateIso} · {tx.timeLabel} · {tx.receiptNumber} ·{' '}
                              <span
                                className={
                                  tx.paymentMethod === 'efectivo'
                                    ? 'text-emerald-300'
                                    : 'text-sky-300'
                                }
                              >
                                {tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'}
                              </span>
                              {tx.discountPct > 0 ? ` · -${tx.discountPct}%` : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                            <div className="text-left sm:text-right mr-1">
                              <p className="font-mono font-bold tabular-nums text-white">
                                {formatEur(tx.finalAmountEur)}
                              </p>
                              <p
                                className={`text-[10px] font-semibold ${
                                  voided ? 'text-rose-400' : 'text-emerald-400'
                                }`}
                              >
                                {voided ? 'Anulado' : 'Pagado'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                printHtmlDocument(buildReceiptTicketHtmlDocument(tx, { issuerCif }))
                              }
                              className="min-h-[34px] px-2.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-slate-100 flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5 text-[#33C1FF]" />
                              Imprimir
                            </button>
                            <a
                              href={buildReceiptTicketWhatsAppUrl(tx, { issuerCif })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/45 text-[11px] font-bold text-emerald-200 flex items-center gap-1"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => downloadReceiptTicketDocument(tx, { issuerCif })}
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#131B28] hover:bg-[#1b273a] border border-white/15 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 text-[#33C1FF]" />
                              Descargar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: PUNTOS ACUMULADOS POR COMPRAS CON QR */}
          {section === 'puntos' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-[#06080D] border border-[#00A8FF]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#33C1FF]">
                    Club Puntos FitnessDreams
                  </p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-white mt-1">
                    {profile.loyaltyPoints}{' '}
                    <span className="text-sm font-sans font-medium text-slate-400">pts</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Enseña tu QR al comprar suplementos, Fit Café o ropa deportiva para sumar puntos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenQrPass();
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  <QrCode className="w-4 h-4" />
                  Enseñar mi QR
                </button>
              </div>

              {rewardNotice && (
                <div
                  role="status"
                  className={`rounded-xl px-4 py-3 text-xs font-semibold border ${
                    rewardNotice.ok
                      ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                      : 'bg-amber-950/50 border-amber-500/45 text-amber-100'
                  }`}
                >
                  {rewardNotice.text}
                </div>
              )}

              {/* Rewards Catalog */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#00A8FF]" />
                  Canjear puntos en el club
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {LOYALTY_REWARDS.map((reward) => {
                    const canAfford = profile.loyaltyPoints >= reward.pointsCost;
                    return (
                      <div
                        key={reward.id}
                        className="rounded-xl bg-[#06080D] border border-white/10 p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <p className="text-[11px] text-[#33C1FF] font-semibold">
                            {reward.category}
                          </p>
                          <p className="text-sm font-bold text-white mt-0.5">{reward.title}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{reward.detail}</p>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                          <span className="text-xs font-mono font-bold text-white">
                            {reward.pointsCost} pts
                          </span>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleRedeem(reward)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-35 disabled:cursor-not-allowed text-[#04070D] text-xs font-bold cursor-pointer"
                          >
                            Canjear
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Redeemed Vouchers */}
              {profile.redeemedVouchers.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-white">Vales canjeados</h3>
                  <div className="divide-y divide-white/8 rounded-xl bg-[#06080D] border border-white/10 px-3.5">
                    {profile.redeemedVouchers.map((v) => (
                      <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{v.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {v.createdAt} · -{v.pointsSpent} pts
                          </p>
                        </div>
                        <span className="font-mono text-xs font-bold text-emerald-400 shrink-0">
                          {v.code}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Points History */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-white">Últimos movimientos</h3>
                <div className="divide-y divide-white/8 rounded-xl bg-[#06080D] border border-white/10 px-3.5">
                  {profile.pointsHistory.slice(0, 6).map((ev) => (
                    <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="text-slate-200 truncate">{ev.label}</p>
                        <p className="text-[11px] text-slate-500">
                          {ev.category} · {ev.dateLabel}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          ev.pointsDelta >= 0 ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {ev.pointsDelta >= 0 ? `+${ev.pointsDelta}` : ev.pointsDelta} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PRIVACIDAD, CONSENTIMIENTOS Y DERECHOS ARCO-POL (RGPD / LOPDGDD / LO 1/1982) */}
          {section === 'privacidad' && (() => {
            const currentConsents = profile.privacyConsents ?? createPrivacyConsentsRecord({
              privacyPolicyAccepted: true,
              ageConfirmed14Plus: true,
              internalPhotoConsent: isRealUploadedMemberPhoto(profile.avatarUrl),
              socialMediaImageConsent: false,
              marketingConsent: false,
              source: 'app-socio',
            });
            const hasRealPhoto = isRealUploadedMemberPhoto(avatarUrl);

            const handleToggleConsent = async (
              field: 'internalPhotoConsent' | 'socialMediaImageConsent' | 'marketingConsent',
              nextValue: boolean
            ) => {
              const updated = createPrivacyConsentsRecord({
                privacyPolicyAccepted: currentConsents.privacyPolicyAccepted,
                ageConfirmed14Plus: currentConsents.ageConfirmed14Plus,
                internalPhotoConsent:
                  field === 'internalPhotoConsent' ? nextValue : currentConsents.internalPhotoConsent,
                socialMediaImageConsent:
                  field === 'socialMediaImageConsent'
                    ? nextValue
                    : currentConsents.socialMediaImageConsent,
                marketingConsent:
                  field === 'marketingConsent' ? nextValue : currentConsents.marketingConsent,
                existingAcceptedAtIso: currentConsents.acceptedAtIso,
                source: 'app-socio',
              });
              const shouldClearPhoto = field === 'internalPhotoConsent' && !nextValue;
              if (shouldClearPhoto) {
                setAvatarUrl(BULL_AVATAR_URL);
              }
              setSavingPrivacy(true);
              setPrivacyNotice(null);
              try {
                const res = await onUpdatePrivacyConsents?.({
                  consents: updated,
                  clearRealPhoto: shouldClearPhoto,
                });
                setPrivacyNotice({
                  tone: res && !res.savedToCloud ? 'warn' : 'ok',
                  text: shouldClearPhoto
                    ? 'Consentimiento de foto revocado: tu fotografía real se ha eliminado y sustituido por el Avatar Toro.'
                    : field === 'socialMediaImageConsent'
                      ? nextValue
                        ? 'Consentimiento de imagen en Redes Sociales activado. Puedes revocarlo en cualquier momento.'
                        : 'Cesión de imagen en Redes Sociales revocada: tu ficha muestra ahora «NO GRABAR · Sin cesión RRSS».'
                      : 'Preferencia de privacidad actualizada y registrada conforme al Art. 7.3 RGPD.',
                });
              } catch (err) {
                setPrivacyNotice({
                  tone: 'err',
                  text: err instanceof Error ? err.message : 'No se pudo actualizar tu preferencia.',
                });
              } finally {
                setSavingPrivacy(false);
              }
            };

            const handleDownloadMyData = () => {
              const payload = buildMemberDataPortabilityExport({
                member: profile,
                completedWorkouts,
                classes,
                transactions: paymentHistory,
                invoices,
              });
              downloadMemberDataPortabilityJson(payload);
              setPrivacyNotice({
                tone: 'ok',
                text: 'Copia completa de tus datos personales descargada en formato JSON (Art. 15 y 20 RGPD).',
              });
            };

            const handleArcoSubmit = async (e: React.FormEvent) => {
              e.preventDefault();
              if (!arcoDetails.trim() || arcoDetails.trim().length < 5) {
                setPrivacyNotice({
                  tone: 'err',
                  text: 'Describe brevemente tu solicitud (al menos 5 caracteres) para registrarla.',
                });
                return;
              }
              setSubmittingArco(true);
              setPrivacyNotice(null);
              try {
                const res = await onSubmitArcoRequest?.({
                  rightType: arcoRightType,
                  details: arcoDetails.trim(),
                });
                setArcoDetails('');
                setPrivacyNotice({
                  tone: res && !res.savedToCloud ? 'warn' : 'ok',
                  text: res?.request
                    ? `Solicitud registrada (plazo máximo legal: ${formatShortSpanishDateFromIso(res.request.deadlineDateIso)}). Dirección la atenderá conforme al RGPD.`
                    : `Solicitud registrada localmente. También puedes escribir a ${PRIVACY_CONTROLLER_EMAIL}.`,
                });
              } catch (err) {
                setPrivacyNotice({
                  tone: 'err',
                  text: err instanceof Error ? err.message : 'No se pudo registrar la solicitud.',
                });
              } finally {
                setSubmittingArco(false);
              }
            };

            return (
              <div className="space-y-4">
                {/* Summary header */}
                <div className="rounded-2xl bg-[#06080D] border border-emerald-500/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>Centro de Privacidad · RGPD / LOPDGDD / LO 1/1982</span>
                    </p>
                    <p className="text-[11px] text-slate-300 mt-1">
                      Política versión <strong className="font-mono text-white">{currentConsents.policyVersion}</strong>
                      {' · '}Aceptada: <strong className="font-mono text-white">{formatShortSpanishDateFromIso(currentConsents.acceptedAtIso)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrivacyPolicyOpen(true)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#33C1FF]" />
                    Ver Política Completa
                  </button>
                </div>

                {privacyNotice && (
                  <div
                    role={privacyNotice.tone === 'err' ? 'alert' : 'status'}
                    className={`rounded-xl px-3.5 py-2.5 border text-xs font-semibold ${
                      privacyNotice.tone === 'err'
                        ? 'bg-rose-950/55 border-rose-500/50 text-rose-100'
                        : privacyNotice.tone === 'warn'
                          ? 'bg-amber-950/50 border-amber-500/45 text-amber-100'
                          : 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                    }`}
                  >
                    {privacyNotice.text}
                  </div>
                )}

                {/* Live Consent Toggles (Revocable in 1 click - Art. 7.3 RGPD) */}
                <section className="rounded-2xl bg-[#06080D] border border-white/12 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">
                    Mis Consentimientos Voluntarios (revocables en 1 clic)
                  </h3>

                  <div className="space-y-2.5 text-xs">
                    <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-white">Foto real para identificación interna</p>
                        <p className="text-[11px] text-slate-400">
                          Si lo desactivas, borramos tu foto real al instante y usamos el Avatar Toro.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingPrivacy}
                        onClick={() =>
                          void handleToggleConsent('internalPhotoConsent', !currentConsents.internalPhotoConsent)
                        }
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-black cursor-pointer shrink-0 ${
                          currentConsents.internalPhotoConsent
                            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                            : 'bg-white/8 border border-white/15 text-slate-300'
                        }`}
                      >
                        {currentConsents.internalPhotoConsent ? 'Autorizada' : 'Desactivada'}
                      </button>
                    </div>

                    <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-white">Cesión de imagen en Redes Sociales / Web (LO 1/1982)</p>
                        <p className="text-[11px] text-slate-400">
                          Si está desactivada, tu ficha muestra «NO GRABAR · Sin cesión RRSS» a Coaches y Dirección.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingPrivacy}
                        onClick={() =>
                          void handleToggleConsent(
                            'socialMediaImageConsent',
                            !currentConsents.socialMediaImageConsent
                          )
                        }
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-black cursor-pointer shrink-0 ${
                          currentConsents.socialMediaImageConsent
                            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                            : 'bg-rose-950/60 border border-rose-500/50 text-rose-200'
                        }`}
                      >
                        {currentConsents.socialMediaImageConsent ? 'Autorizada' : 'NO GRABAR'}
                      </button>
                    </div>

                    <div className="rounded-xl bg-[#0D121B] border border-white/10 p-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-white">Comunicaciones comerciales / promociones</p>
                        <p className="text-[11px] text-slate-400">
                          Avisos promocionales y eventos especiales del club (LSSI-CE).
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingPrivacy}
                        onClick={() =>
                          void handleToggleConsent('marketingConsent', !currentConsents.marketingConsent)
                        }
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-black cursor-pointer shrink-0 ${
                          currentConsents.marketingConsent
                            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                            : 'bg-white/8 border border-white/15 text-slate-300'
                        }`}
                      >
                        {currentConsents.marketingConsent ? 'Activadas' : 'Desactivadas'}
                      </button>
                    </div>
                  </div>
                </section>

                {/* Instant Actions: Portability Download + Immediate Photo Erasure */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadMyData}
                    className="min-h-[46px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Descargar todos mis datos (JSON)
                  </button>

                  <button
                    type="button"
                    disabled={savingPrivacy || !hasRealPhoto}
                    onClick={() => void handleToggleConsent('internalPhotoConsent', false)}
                    className="min-h-[46px] px-4 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 disabled:opacity-45 border border-rose-500/50 text-rose-100 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    {hasRealPhoto ? 'Eliminar mi foto real ahora' : 'Sin foto real (Avatar Toro)'}
                  </button>
                </div>

                {/* Formal ARCO-POL Request Form (Art. 15-22 RGPD) */}
                <form
                  onSubmit={handleArcoSubmit}
                  className="rounded-2xl bg-[#06080D] border border-white/12 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-amber-300" />
                    <h3 className="text-sm font-bold text-white">
                      Ejercer Derechos ARCO-POL / Solicitar Supresión o Baja
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Tu solicitud queda registrada con plazo legal máximo de 30 días (Art. 12.3 RGPD).
                    Nota fiscal: las facturas emitidas deben conservarse bloqueadas 4–6 años por ley.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-300">Tipo de derecho</span>
                      <select
                        value={arcoRightType}
                        onChange={(e) => setArcoRightType(e.target.value as PrivacyArcoRightType)}
                        className="w-full min-h-[40px] rounded-xl bg-[#0D121B] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-[#00A8FF]"
                      >
                        {(Object.keys(ARCO_RIGHT_LABELS) as PrivacyArcoRightType[]).map((key) => (
                          <option key={key} value={key}>
                            {ARCO_RIGHT_LABELS[key].title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="rounded-xl bg-[#0D121B] border border-white/8 p-2.5 text-[11px] text-slate-400 flex items-center">
                      {ARCO_RIGHT_LABELS[arcoRightType].summary}
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">Detalle de tu solicitud</span>
                    <textarea
                      rows={2}
                      value={arcoDetails}
                      onChange={(e) => setArcoDetails(e.target.value)}
                      placeholder="Ej. Solicito la supresión completa de mi cuenta y datos personales tras causar baja..."
                      className="w-full rounded-xl bg-[#0D121B] border border-white/15 p-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={submittingArco}
                    className="min-h-[40px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#04070D] text-xs font-black cursor-pointer"
                  >
                    {submittingArco ? 'Registrando solicitud...' : 'Enviar solicitud RGPD a Dirección'}
                  </button>
                </form>

                {/* Member's Own ARCO-POL Request History */}
                {privacyRequests.length > 0 && (
                  <div className="rounded-2xl bg-[#06080D] border border-white/10 p-4 space-y-2">
                    <h4 className="text-xs font-bold text-white">Tus solicitudes RGPD registradas</h4>
                    <div className="divide-y divide-white/8">
                      {privacyRequests.map((req) => (
                        <div key={req.id} className="py-2.5 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-white">
                              {ARCO_RIGHT_LABELS[req.rightType]?.title ?? req.rightType}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                req.status === 'completada'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : req.status === 'en-proceso'
                                    ? 'bg-amber-500/20 text-amber-200'
                                    : 'bg-sky-500/20 text-sky-200'
                              }`}
                            >
                              {req.status} · Límite {formatShortSpanishDateFromIso(req.deadlineDateIso)}
                            </span>
                          </div>
                          <p className="text-slate-400">{req.details}</p>
                          {req.resolutionNote && (
                            <p className="text-emerald-300 text-[11px]">
                              Respuesta Dirección: {req.resolutionNote}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      <PrivacyPolicyModal
        isOpen={privacyPolicyOpen}
        onClose={() => setPrivacyPolicyOpen(false)}
      />
    </div>
  );
};
