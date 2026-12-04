import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Gift,
  Hash,
  KeyRound,
  Lock,
  Printer,
  QrCode,
  Receipt,
  ShieldAlert,
  Ticket,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BULL_AVATAR_URL, LOYALTY_REWARDS } from '../data/seedData';
import type {
  AccountingTransaction,
  GymLocker,
  LoyaltyReward,
  MemberInvoice,
  MemberProfile,
} from '../types/gym';
import { formatLockerLabel, getLockerZone } from '../utils/lockerLogic';
import {
  formatDateEsFromIso,
  isMembershipExpiredByDate,
  resolveEffectiveFeeStatus,
} from '../utils/gymLogic';
import { getDisplayAlias } from '../utils/memberExperience';
import {
  extractNumberFromMemberCode,
  formatMembershipDisplay,
  formatSequentialMemberCode,
} from '../utils/direccionLogic';
import { computeMemberPaymentSummary, formatEur } from '../utils/accountingLogic';
import {
  buildInvoiceHtmlDocument,
  downloadInvoiceDocument,
  downloadReceiptTicketDocument,
  printHtmlDocument,
} from '../utils/invoiceTemplate';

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
  rentedLockers?: GymLocker[];
  onSaveProfile: (updates: {
    name: string;
    alias: string;
    email: string;
    phone: string;
    memberNumberInput?: string;
    goal: string;
    avatarUrl: string;
  }) => MemberProfileSaveResult | void | Promise<MemberProfileSaveResult | void>;
  onRedeemReward: (reward: LoyaltyReward) => { success: boolean; message: string };
  onOpenQrPass: () => void;
}

const GOALS = [
  'Hipertrofia y Fuerza',
  'Perder Grasa y Recomposición',
  'Crear Hábito y Constancia',
  'Jiu-Jitsu, Boxeo y Rendimiento',
];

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
  rentedLockers = [],
  onSaveProfile,
  onRedeemReward,
  onOpenQrPass,
}) => {
  const isLockedByReception = Boolean(profile.registeredByReception);
  const [section, setSection] = useState<'datos' | 'pagos' | 'bonos' | 'puntos'>('datos');
  const [name, setName] = useState(profile.name);
  const [alias, setAlias] = useState(profile.alias || getDisplayAlias(profile.alias, profile.name));
  const [email, setEmail] = useState(profile.email || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [memberNumberInput, setMemberNumberInput] = useState(
    profile.memberNumber
      ? String(profile.memberNumber)
      : String(extractNumberFromMemberCode(profile.founderNumber) ?? '')
  );
  const [goal, setGoal] = useState(profile.goal || GOALS[0]);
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

  // Keep form fields freshly hydrated whenever modal opens or profile updates from cloud/Dirección
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    setName(profile.name || '');
    setAlias(profile.alias || getDisplayAlias(profile.alias, profile.name));
    setEmail(profile.email || authUser?.email || '');
    setPhone(profile.phone || '');
    const extracted =
      profile.memberNumber ?? extractNumberFromMemberCode(profile.founderNumber);
    setMemberNumberInput(extracted ? String(extracted) : profile.founderNumber || '');
    setGoal(profile.goal && GOALS.includes(profile.goal) ? profile.goal : GOALS[0]);
    setAvatarUrl(profile.avatarUrl || BULL_AVATAR_URL);
  }, [
    authUser?.email,
    isOpen,
    profile.alias,
    profile.avatarUrl,
    profile.email,
    profile.founderNumber,
    profile.goal,
    profile.memberNumber,
    profile.name,
    profile.phone,
  ]);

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

  const previewFormattedMemberCode = useMemo(() => {
    const raw = memberNumberInput.trim();
    if (!raw) return profile.founderNumber;
    const parsedNum = extractNumberFromMemberCode(raw);
    if (parsedNum && parsedNum >= 1) {
      return formatSequentialMemberCode(parsedNum);
    }
    return raw.toUpperCase().replace(/[^A-Z0-9-]/g, '') || profile.founderNumber;
  }, [memberNumberInput, profile.founderNumber]);

  if (!isOpen) return null;

  const effectiveFeeStatus = resolveEffectiveFeeStatus(
    profile.feeStatus,
    profile.paidUntilDateIso
  );
  const isOverdue = effectiveFeeStatus === 'pendiente';
  const isExpiredByDate = isMembershipExpiredByDate(profile.paidUntilDateIso);
  const formattedPaidUntil = formatDateEsFromIso(profile.paidUntilDateIso);
  const totalRemainingPackClasses = profile.activityPacks.reduce(
    (acc, p) => acc + Math.max(0, p.totalClasses - p.usedClasses),
    0
  );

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

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanAlias = alias.trim();
    const cleanEmail = email.trim();
    if (!cleanName) {
      setSaveNotice({ tone: 'err', text: 'Introduce tu nombre y apellidos para guardar los cambios.' });
      return;
    }
    if (!cleanAlias) {
      setSaveNotice({
        tone: 'err',
        text: 'Elige un alias para aparecer en los rankings y retos Gym Bro.',
      });
      return;
    }
    if (cleanEmail && !cleanEmail.includes('@')) {
      setSaveNotice({
        tone: 'err',
        text: 'El correo electrónico no parece válido. Revísalo antes de guardar.',
      });
      return;
    }

    setSaving(true);
    setSaveNotice(null);
    stopCamera();
    try {
      const result = await onSaveProfile({
        name: cleanName,
        alias: cleanAlias,
        email: cleanEmail || profile.email,
        phone: phone.trim() || profile.phone,
        memberNumberInput: memberNumberInput.trim(),
        goal,
        avatarUrl,
      });

      if (result && result.savedToCloud) {
        setSaveNotice({
          tone: 'ok',
          text: `Perfil actualizado y sincronizado con Dirección (${result.memberCode || previewFormattedMemberCode}). Tus datos ya coinciden en tiempo real.`,
        });
      } else if (result && result.error) {
        setSaveNotice({
          tone: 'warn',
          text: `Datos actualizados en tu móvil (${result.memberCode || previewFormattedMemberCode}), pero sin sincronización en la nube: ${result.error}`,
        });
      } else {
        setSaveNotice({
          tone: 'ok',
          text: `Perfil actualizado (${previewFormattedMemberCode}). En rankings aparecerás como @${cleanAlias}.`,
        });
      }
    } catch (err) {
      setSaveNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'No se pudieron guardar los cambios.',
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
            aria-selected={section === 'bonos'}
            onClick={() => setSection('bonos')}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              section === 'bonos'
                ? 'bg-[#00A8FF] text-[#04070D]'
                : 'bg-[#131B28] text-slate-300 hover:text-white'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            Mis Bonos ({totalRemainingPackClasses})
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
        </div>

        {/* Scrollable Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* TAB 1: DATOS PERSONALES, ALIAS Y PAGOS (READ-ONLY) */}
          {section === 'datos' && (
            <div className="space-y-5">
              {/* Read-Only Membership & Payment Status Card (Set by Reception) */}
              <div
                className={`rounded-2xl p-4 border space-y-3 ${
                  isOverdue
                    ? 'bg-rose-950/35 border-rose-500/45'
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
                      isOverdue ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {isOverdue ? (
                      <>
                        <ShieldAlert className="w-4 h-4" />
                        {isExpiredByDate && formattedPaidUntil
                          ? `Cuota vencida (${formattedPaidUntil}) · QR bloqueado`
                          : 'Cuota pendiente'}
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
                      {formattedPaidUntil ? 'Fin mes pagado / Próximo pago' : 'Día de cobro'}
                    </p>
                    <p
                      className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                        formattedPaidUntil
                          ? isOverdue
                            ? 'text-rose-300'
                            : 'text-emerald-300'
                          : 'text-white'
                      }`}
                    >
                      {formattedPaidUntil || `Día ${profile.billingDay} de cada mes`}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formattedPaidUntil
                        ? isOverdue
                          ? 'QR bloqueado hasta renovar en Dirección'
                          : `Día de cobro: día ${profile.billingDay}`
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

              {/* Quick summary link to dedicated Pagos y Facturas tab */}
              <div
                aria-label="Resumen de pagos y facturas del socio"
                className="rounded-2xl bg-[#06080D] border border-white/12 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-white flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#33C1FF]" />
                    Historial de Pagos y Facturas Oficiales
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {paymentSummary.paymentsCount}{' '}
                    {paymentSummary.paymentsCount === 1 ? 'pago' : 'pagos'} ({formatEur(paymentSummary.totalPaidEur)}) ·{' '}
                    {invoices.length} {invoices.length === 1 ? 'factura oficial' : 'facturas oficiales'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('pagos')}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#00A8FF]/15 hover:bg-[#00A8FF]/25 border border-[#00A8FF]/40 text-xs font-bold text-[#33C1FF] cursor-pointer"
                >
                  Ver tickets y facturas
                </button>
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

              {/* Editable Personal Info, Email, Phone & Official Nº de Socio (Matches Dirección) */}
              <form onSubmit={(e) => void handleSubmitProfile(e)} className="space-y-4">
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

                <div
                  className={`rounded-xl bg-[#06080D] border p-3.5 space-y-1 ${
                    isLockedByReception ? 'border-emerald-500/40' : 'border-[#00A8FF]/30'
                  }`}
                >
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    {isLockedByReception ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-emerald-400" />
                        Ficha vinculada con Dirección por Gmail · Solo puedes actualizar tu foto
                      </>
                    ) : (
                      'Edita tus datos para que coincidan con Dirección'
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {isLockedByReception
                      ? 'Tus datos personales y tu Nº de Socio se rellenaron automáticamente desde Recepción para garantizar que coincidan al 100%. Para modificar algún dato, solicítalo en mostrador.'
                      : 'Si te equivocaste al registrarte, puedes corregir aquí tu nombre, correo, teléfono y el Nº de Socio que te dieron en recepción.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="profile-name" className="block text-xs text-slate-300 font-semibold mb-1.5">
                      Nombre y apellidos (igual que en Dirección)
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={name}
                      readOnly={isLockedByReception}
                      disabled={isLockedByReception}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej. José Martínez Cervera"
                      className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm text-white focus:outline-none ${
                        isLockedByReception
                          ? 'border-white/10 opacity-75 cursor-not-allowed'
                          : 'border-white/15 focus:border-[#00A8FF]'
                      }`}
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-alias" className="block text-xs text-[#33C1FF] font-semibold mb-1.5">
                      Alias público (Rankings y Gym Bro)
                    </label>
                    <input
                      id="profile-alias"
                      type="text"
                      maxLength={24}
                      value={alias}
                      readOnly={isLockedByReception}
                      disabled={isLockedByReception}
                      onChange={(e) => setAlias(e.target.value)}
                      placeholder="Ej. ToroAlex"
                      className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm font-semibold text-white placeholder:text-slate-600 focus:outline-none ${
                        isLockedByReception
                          ? 'border-white/10 opacity-75 cursor-not-allowed'
                          : 'border-[#00A8FF]/45 focus:border-[#00A8FF]'
                      }`}
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-member-number" className="block text-xs text-amber-300 font-semibold mb-1.5 flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5" />
                      Nº de Socio oficial (Dirección)
                    </label>
                    <input
                      id="profile-member-number"
                      type="text"
                      value={memberNumberInput}
                      readOnly={isLockedByReception}
                      disabled={isLockedByReception}
                      onChange={(e) => setMemberNumberInput(e.target.value)}
                      placeholder="Ej. 1 (se guarda como FD-0001)"
                      className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm font-mono font-bold text-amber-200 placeholder:text-slate-600 focus:outline-none ${
                        isLockedByReception
                          ? 'border-white/10 opacity-75 cursor-not-allowed'
                          : 'border-amber-400/45 focus:border-amber-400'
                      }`}
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Código resultante:{' '}
                      <strong className="font-mono text-amber-300">{previewFormattedMemberCode}</strong>
                    </p>
                  </div>

                  <div>
                    <label htmlFor="profile-email" className="block text-xs text-slate-300 font-semibold mb-1.5">
                      Correo electrónico (Gmail)
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      readOnly={isLockedByReception}
                      disabled={isLockedByReception}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tuemail@gmail.com"
                      className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm text-white placeholder:text-slate-600 focus:outline-none ${
                        isLockedByReception
                          ? 'border-white/10 opacity-75 cursor-not-allowed'
                          : 'border-white/15 focus:border-[#00A8FF]'
                      }`}
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-phone" className="block text-xs text-slate-300 font-semibold mb-1.5">
                      Teléfono móvil
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      value={phone}
                      readOnly={isLockedByReception}
                      disabled={isLockedByReception}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="600 123 456"
                      className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm font-mono text-white focus:outline-none ${
                        isLockedByReception
                          ? 'border-white/10 opacity-75 cursor-not-allowed'
                          : 'border-white/15 focus:border-[#00A8FF]'
                      }`}
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-goal" className="block text-xs text-slate-300 font-semibold mb-1.5">
                      Objetivo principal
                    </label>
                    <select
                      id="profile-goal"
                      value={goal}
                      disabled={isLockedByReception}
                      onChange={(e) => setGoal(e.target.value)}
                      className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm text-white focus:outline-none ${
                        isLockedByReception
                          ? 'border-white/10 opacity-75 cursor-not-allowed'
                          : 'border-white/15 focus:border-[#00A8FF]'
                      }`}
                    >
                      {GOALS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[46px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-50 text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {saving
                    ? 'Guardando y sincronizando...'
                    : isLockedByReception
                      ? 'Guardar mi foto de perfil'
                      : 'Guardar cambios de mi perfil'}
                </button>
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
                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                            <div className="text-left sm:text-right">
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
                              onClick={() => downloadReceiptTicketDocument(tx)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#131B28] hover:bg-[#1b273a] border border-white/15 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 text-[#33C1FF]" />
                              Ticket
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

          {/* TAB 3: BONOS DE CLASES CON FICHAS AVATAR TORO */}
          {section === 'bonos' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Tus Bonos Toro (Clases y Pases Toro con Mancuernas)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Cada vez que reservas una clase o entras al gimnasio con un pase de 1 día (10 €)
                  o 1 semana (25 €) se descuenta una ficha Toro (pasa a blanco y negro). Las fichas
                  en color son las que te quedan disponibles.
                </p>
              </div>

              <div className="space-y-4">
                {profile.activityPacks.map((pack) => {
                  const remaining = Math.max(0, pack.totalClasses - pack.usedClasses);
                  return (
                    <div
                      key={pack.discipline}
                      className="rounded-2xl bg-[#06080D] border border-white/10 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-white">{pack.packName}</p>
                          <p className="text-xs text-slate-400">
                            {pack.discipline} · {pack.usedClasses} gastadas de {pack.totalClasses}
                          </p>
                        </div>
                        <span className="text-sm font-mono tabular-nums font-bold text-[#33C1FF]">
                          {remaining}/{pack.totalClasses} disponibles
                        </span>
                      </div>

                      {/* 8 Visual Toro Avatar Tokens (Color = Available, Grayscale = Spent) */}
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                        {Array.from({ length: pack.totalClasses }, (_, idx) => {
                          const isSpent = idx < pack.usedClasses;
                          return (
                            <div
                              key={`${pack.discipline}-token-${idx}`}
                              aria-label={`${pack.discipline} ficha ${idx + 1}: ${
                                isSpent ? 'gastada' : 'disponible'
                              }`}
                              className={`relative rounded-xl overflow-hidden aspect-square border transition-all ${
                                isSpent
                                  ? 'border-white/8 bg-[#0D121B]'
                                  : 'border-[#00A8FF]/70 bg-[#0D121B] ring-1 ring-[#00A8FF]/30'
                              }`}
                            >
                              <img
                                src={pack.avatarUrl}
                                alt={`Toro ${pack.discipline}`}
                                referrerPolicy="no-referrer"
                                className={`w-full h-full object-cover ${
                                  isSpent ? 'grayscale opacity-30' : ''
                                }`}
                              />
                              <span
                                className={`absolute bottom-0.5 right-0.5 px-1 rounded text-[9px] font-mono font-bold ${
                                  isSpent
                                    ? 'bg-black/80 text-slate-400'
                                    : 'bg-[#00A8FF] text-[#04070D]'
                                }`}
                              >
                                {isSpent ? '×' : idx + 1}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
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
        </div>
      </div>
    </div>
  );
};
