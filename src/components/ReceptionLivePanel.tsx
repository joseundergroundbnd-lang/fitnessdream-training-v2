import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  CreditCard,
  FileText,
  Hash,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Wifi,
  X,
} from 'lucide-react';
import { BOOTSTRAPPED_OWNER_EMAIL, OFFICIAL_GYM_EMAIL } from '../firebase';
import { COACH_TEAM } from '../data/seedData';
import type {
  ActivityPack,
  ClubOperationsConfig,
  FeeStatus,
  GuestPass,
  GymClassSession,
  MemberPrivacyConsents,
  MembershipTier,
  OnDutyCoachId,
  PaymentMethod,
  PrivacyArcoRequest,
} from '../types/gym';
import {
  ARCO_RIGHT_LABELS,
  buildPrintableRgpdConsentSheetHtml,
  createPrivacyConsentsRecord,
  formatShortSpanishDateFromIso,
} from '../utils/privacyCompliance';
import { printHtmlDocument } from '../utils/invoiceTemplate';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import {
  buildClubOperationalAlerts,
  computeNextMemberNumber,
  extractNumberFromMemberCode,
  formatMembershipDisplay,
  formatSequentialMemberCode,
  getOnDutyCoachDisplayLabel,
  isLikelyNonGoogleEmail,
} from '../utils/direccionLogic';
import { resolveEffectiveFeeStatus } from '../utils/gymLogic';
import {
  getStaffRoleLabel,
  type AuthorizedStaffRecord,
  type AuthorizedStaffRole,
} from '../utils/staffAuth';
import type { LiveAccessLog, LiveGymMember } from '../services/liveGymService';
import { GuestPassesReceptionCard } from './GuestPassesReceptionCard';
import { MemberAvatar, MemberPhotoCaptureModal } from './MemberPhotoTools';

export interface WalkInMemberCreateInput {
  name: string;
  alias?: string;
  avatarUrl?: string;
  phone: string;
  email?: string;
  tier: MembershipTier;
  monthlyFee?: number;
  feeStatus: FeeStatus;
  billingDay?: number;
  assignedCoach: string;
  activityPacks?: ActivityPack[];
  memberNumber?: number;
  paymentMethod?: PaymentMethod;
  isFamilyOrCouple?: boolean;
  initialPaidAmountEur?: number;
  privacyConsents?: MemberPrivacyConsents;
}

interface ReceptionLivePanelProps {
  authUser: User | null;
  isLiveAdmin: boolean;
  isSigningIn: boolean;
  authorizedStaff: AuthorizedStaffRecord[];
  onAddAuthorizedStaff: (input: {
    email: string;
    label: string;
    role: AuthorizedStaffRole;
  }) => Promise<{ savedToCloud: boolean; record: AuthorizedStaffRecord }>;
  onRemoveAuthorizedStaff: (staffId: string) => Promise<void>;
  onSignInGoogle: (loginHintEmail?: string) => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  liveMembers: LiveGymMember[];
  localDemoMembers: LiveGymMember[];
  liveAccessLogs: LiveAccessLog[];
  classes: GymClassSession[];
  atRiskMembersCount: number;
  clubOperationsConfig: ClubOperationsConfig;
  onSelectOnDutyCoach: (onDutyCoachId: OnDutyCoachId, shiftNote?: string) => Promise<void> | void;
  onCreateWalkInMember: (
    input: WalkInMemberCreateInput
  ) => Promise<{ savedToCloud: boolean; member: LiveGymMember }>;
  onSyncRealRosterToCloud?: (
    deleteOthers: boolean
  ) => Promise<{ createdOrUpdated: number; deletedCount: number; savedToCloud: boolean }>;
  onRefreshLiveMembers?: () => Promise<{ count: number; error?: string }>;
  isRefreshingMembers?: boolean;
  onOpenTurnstileScanner: () => void;
  onNavigateTab: (tab: 'usuarios' | 'estadisticas' | 'fichajes' | 'gestion') => void;
  onGoToMembershipsPos?: (memberId?: string) => void;
  onEditMemberFromReception?: (memberId: string) => void;
  onDeleteMember?: (memberId: string) => Promise<void>;
  onRenumberMembersCorrelatively?: () => Promise<{
    updatedCount: number;
    nextMemberNumber: number;
    savedToCloud: boolean;
  }>;
  privacyRequests?: PrivacyArcoRequest[];
  onUpdatePrivacyRequestStatus?: (params: {
    requestId: string;
    status: 'pendiente' | 'en-proceso' | 'completada';
    resolutionNote?: string;
  }) => Promise<void>;
  guestPasses?: GuestPass[];
  onMarkGuestPassEmailSent?: (passId: string) => Promise<void> | void;
  onConsumeGuestPassOnce?: (passId: string) => Promise<void> | void;
  onConvertGuestPassToMember?: (
    pass: GuestPass
  ) => Promise<{ awardedPoints: number } | void> | void;
  focusStaffAccountsNonce?: number;
}

export const ReceptionLivePanel: React.FC<ReceptionLivePanelProps> = ({
  authUser,
  isLiveAdmin,
  isSigningIn,
  authorizedStaff,
  onAddAuthorizedStaff,
  onRemoveAuthorizedStaff,
  onSignInGoogle,
  onSignOutGoogle,
  liveMembers,
  localDemoMembers,
  liveAccessLogs,
  classes,
  atRiskMembersCount,
  clubOperationsConfig,
  onSelectOnDutyCoach,
  onCreateWalkInMember,
  onSyncRealRosterToCloud,
  onRefreshLiveMembers,
  isRefreshingMembers = false,
  onOpenTurnstileScanner,
  onNavigateTab,
  onGoToMembershipsPos,
  onEditMemberFromReception,
  onDeleteMember,
  onRenumberMembersCorrelatively,
  privacyRequests = [],
  onUpdatePrivacyRequestStatus,
  guestPasses = [],
  onMarkGuestPassEmailSent,
  onConsumeGuestPassOnce,
  onConvertGuestPassToMember,
  focusStaffAccountsNonce = 0,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [alias, setAlias] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [memberPhotoUrl, setMemberPhotoUrl] = useState<string>('');
  const [photoModalOpen, setPhotoModalOpen] = useState<boolean>(false);
  const [syncingSixReal, setSyncingSixReal] = useState<boolean>(false);
  const [sixRealNotice, setSixRealNotice] = useState<string | null>(null);

  // RGPD / LOPDGDD Reception Consent Checkboxes (ALL unchecked by default)
  const [rgpdInformedAccepted, setRgpdInformedAccepted] = useState(false);
  const [rgpdInternalPhotoConsent, setRgpdInternalPhotoConsent] = useState(false);
  const [rgpdSocialMediaConsent, setRgpdSocialMediaConsent] = useState(false);
  const [rgpdMarketingConsent, setRgpdMarketingConsent] = useState(false);
  const [privacyPolicyOpen, setPrivacyPolicyOpen] = useState(false);
  const [resolvingArcoId, setResolvingArcoId] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [formNotice, setFormNotice] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
    createdMember?: LiveGymMember;
  } | null>(null);

  const [shiftNoteDraft, setShiftNoteDraft] = useState(clubOperationsConfig.shiftNote ?? '');
  const [coachSwitchNotice, setCoachSwitchNotice] = useState<string | null>(null);

  const [showStaffAccounts, setShowStaffAccounts] = useState(focusStaffAccountsNonce > 0);
  const [highlightStaffAccounts, setHighlightStaffAccounts] = useState(false);
  const staffAccountsRef = useRef<HTMLDivElement | null>(null);

  const [staffEmailInput, setStaffEmailInput] = useState('');
  const [staffLabelInput, setStaffLabelInput] = useState('');
  const [staffRoleInput, setStaffRoleInput] = useState<AuthorizedStaffRole>('coach');
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffNotice, setStaffNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const jumpToStaffAccountsCard = () => {
    setShowStaffAccounts(true);
    setHighlightStaffAccounts(true);
    window.setTimeout(() => {
      staffAccountsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    window.setTimeout(() => {
      setHighlightStaffAccounts(false);
    }, 3500);
  };

  useEffect(() => {
    if (focusStaffAccountsNonce > 0) {
      jumpToStaffAccountsCard();
    }
  }, [focusStaffAccountsNonce]);

  const [quickMemberSearch, setQuickMemberSearch] = useState('');
  const [confirmQuickDeleteId, setConfirmQuickDeleteId] = useState<string | null>(null);
  const [deletingQuickId, setDeletingQuickId] = useState<string | null>(null);
  const [renumberingQuick, setRenumberingQuick] = useState(false);
  const [quickListNotice, setQuickListNotice] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  const displayedMembers = useMemo(() => {
    const base = isLiveAdmin && liveMembers.length > 0 ? liveMembers : localDemoMembers;
    return [...base].sort((a, b) => {
      const aNum =
        typeof a.memberNumber === 'number' && a.memberNumber >= 1
          ? a.memberNumber
          : (extractNumberFromMemberCode(a.memberCode) ?? Number.MAX_SAFE_INTEGER);
      const bNum =
        typeof b.memberNumber === 'number' && b.memberNumber >= 1
          ? b.memberNumber
          : (extractNumberFromMemberCode(b.memberCode) ?? Number.MAX_SAFE_INTEGER);
      if (aNum !== bNum) return aNum - bNum;
      return a.name.localeCompare(b.name, 'es');
    });
  }, [isLiveAdmin, liveMembers, localDemoMembers]);

  const correlativeIndexById = useMemo(() => {
    const map = new Map<string, number>();
    displayedMembers.forEach((m, index) => {
      map.set(m.id, index + 1);
    });
    return map;
  }, [displayedMembers]);

  const filteredQuickMembers = useMemo(() => {
    const q = quickMemberSearch.trim().toLowerCase();
    if (!q) return displayedMembers;
    return displayedMembers.filter((m) => {
      const idx = correlativeIndexById.get(m.id) ?? 0;
      const paddedIdx = String(idx).padStart(2, '0');
      return (
        m.name.toLowerCase().includes(q) ||
        (m.alias ?? '').toLowerCase().includes(q) ||
        (m.email ?? '').toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        String(m.memberNumber ?? '').includes(q) ||
        paddedIdx.includes(q)
      );
    });
  }, [correlativeIndexById, displayedMembers, quickMemberSearch]);

  const nextMemberNumber = useMemo(
    () => computeNextMemberNumber(displayedMembers, clubOperationsConfig.nextMemberNumber),
    [clubOperationsConfig.nextMemberNumber, displayedMembers]
  );

  const nextMemberCode = useMemo(
    () => formatSequentialMemberCode(nextMemberNumber),
    [nextMemberNumber]
  );

  const overdueMembers = useMemo(
    () =>
      displayedMembers.filter(
        (m) => resolveEffectiveFeeStatus(m.feeStatus, m.paidUntilDateIso) === 'pendiente'
      ),
    [displayedMembers]
  );

  const pendingFeesCount = overdueMembers.length;

  const operationalAlerts = useMemo(
    () =>
      buildClubOperationalAlerts({
        atRiskMembersCount,
        pendingFeesCount,
        classes,
      }),
    [atRiskMembersCount, classes, pendingFeesCount]
  );

  const handleCoachDutyChange = async (coachId: OnDutyCoachId) => {
    await onSelectOnDutyCoach(coachId, shiftNoteDraft.trim() || undefined);
    setCoachSwitchNotice(
      `Turno actualizado: ${getOnDutyCoachDisplayLabel(coachId)}. Los socios ya lo ven en su app.`
    );
    window.setTimeout(() => setCoachSwitchNotice(null), 3800);
  };

  const handleAddMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    if (!firstName.trim()) {
      setFormNotice({
        tone: 'err',
        text: 'Introduce al menos el nombre del nuevo socio para registrar el alta.',
      });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormNotice({
        tone: 'err',
        text: 'Introduce el correo Gmail del socio para vincular automáticamente su ficha cuando entre en la App de Socio.',
      });
      return;
    }

    if (!rgpdInformedAccepted) {
      setFormNotice({
        tone: 'err',
        text: 'Para cumplir con el RGPD/LOPDGDD, confirma que el socio ha sido informado de la Política de Privacidad (y edad ≥ 14 años o tutor) antes de guardar el alta.',
      });
      return;
    }
    if (memberPhotoUrl && !rgpdInternalPhotoConsent) {
      setFormNotice({
        tone: 'err',
        text: 'Has capturado una foto del socio: marca la casilla de autorización de foto interna o pulsa «Quitar» si el socio prefiere usar el Avatar Toro.',
      });
      return;
    }

    const privacyConsents = createPrivacyConsentsRecord({
      privacyPolicyAccepted: true,
      ageConfirmed14Plus: true,
      internalPhotoConsent: Boolean(rgpdInternalPhotoConsent),
      socialMediaImageConsent: Boolean(rgpdSocialMediaConsent),
      marketingConsent: Boolean(rgpdMarketingConsent),
      source: 'recepcion',
    });

    const assignedCoachName =
      clubOperationsConfig.onDutyCoachId === 'coach-joel'
        ? 'Joel'
        : clubOperationsConfig.onDutyCoachId === 'coach-miguel'
          ? 'Miguel'
          : 'Javi Busta';

    setCreating(true);
    setFormNotice(null);
    try {
      const result = await onCreateWalkInMember({
        name: fullName,
        alias: alias.trim() || undefined,
        avatarUrl: memberPhotoUrl && rgpdInternalPhotoConsent ? memberPhotoUrl : undefined,
        phone: phone.trim() || '600 000 000',
        email: cleanEmail,
        tier: 'Normal',
        monthlyFee: 0,
        feeStatus: 'pendiente',
        billingDay: 5,
        assignedCoach: assignedCoachName,
        activityPacks: [],
        memberNumber: nextMemberNumber,
        initialPaidAmountEur: 0,
        privacyConsents,
      });

      setFormNotice({
        tone: result.savedToCloud ? 'ok' : 'warn',
        text: result.savedToCloud
          ? `Alta vinculada por Gmail (${cleanEmail}) con registro RGPD: ${fullName} · Nº Socio ${result.member.memberCode}. Cuando el socio entre con ese Gmail en su App, se rellenarán sus datos automáticamente.`
          : `Alta guardada localmente con registro RGPD: ${fullName} · Nº Socio ${result.member.memberCode}. Pasa a «MEMBRESIAS y TPV» para cobrarle y activar su QR.`,
        createdMember: result.member,
      });

      setFirstName('');
      setLastName('');
      setAlias('');
      setEmail('');
      setPhone('');
      setMemberPhotoUrl('');
      setRgpdInformedAccepted(false);
      setRgpdInternalPhotoConsent(false);
      setRgpdSocialMediaConsent(false);
      setRgpdMarketingConsent(false);
    } catch (err) {
      setFormNotice({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo completar el alta. Revisa tu conexión e inténtalo de nuevo.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleAddStaffAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffNotice(null);
    if (!staffEmailInput.trim()) {
      setStaffNotice({
        tone: 'err',
        text: 'Escribe el correo de Google que quieres autorizar.',
      });
      return;
    }
    setSavingStaff(true);
    try {
      const res = await onAddAuthorizedStaff({
        email: staffEmailInput.trim(),
        label: staffLabelInput.trim() || 'Cuenta autorizada club',
        role: staffRoleInput,
      });
      setStaffNotice({
        tone: 'ok',
        text: res.savedToCloud
          ? `Cuenta «${res.record.email}» autorizada en la nube.`
          : `Cuenta «${res.record.email}» guardada en modo local.`,
      });
      setStaffEmailInput('');
      setStaffLabelInput('');
    } catch (err) {
      setStaffNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar el correo.',
      });
    } finally {
      setSavingStaff(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Live Cloud Sync Status Bar */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          isLiveAdmin
            ? 'bg-emerald-950/25 border-emerald-500/40'
            : 'bg-[#0D121B] border-amber-400/45'
        }`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Wifi
              className={`w-4 h-4 ${isLiveAdmin ? 'text-emerald-400' : 'text-amber-300'}`}
            />
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                isLiveAdmin ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {isLiveAdmin
                ? `RECEPCIÓN EN LA NUBE · ${liveMembers.length} socios reales sincronizados`
                : 'MODO LOCAL · Conecta Google para sincronizar con Coaches y Móviles'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isLiveAdmin ? (
              <>
                Conectado como <strong className="text-white">{authUser?.email}</strong>. Altas,
                coach de turno, cuotas, fichajes y puntos de tienda se sincronizan en tiempo real.
              </>
            ) : (
              <>
                Entra con <span className="font-mono text-amber-300">{OFFICIAL_GYM_EMAIL}</span> o{' '}
                <span className="font-mono text-amber-300">{BOOTSTRAPPED_OWNER_EMAIL}</span> para
                compartir socios y turnos en vivo entre PC, Mac, iPhone y Android.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {authUser && isLiveAdmin ? (
            <>
              {onRefreshLiveMembers && (
                <button
                  type="button"
                  disabled={isRefreshingMembers}
                  onClick={() => void onRefreshLiveMembers()}
                  className="min-h-[40px] px-3 rounded-xl bg-[#131B28] hover:border-amber-400 border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-amber-300 ${
                      isRefreshingMembers ? 'animate-spin' : ''
                    }`}
                  />
                  Sincronizar
                </button>
              )}
              {onSyncRealRosterToCloud && (
                <button
                  type="button"
                  disabled={syncingSixReal}
                  onClick={async () => {
                    setSyncingSixReal(true);
                    setSixRealNotice(null);
                    try {
                      const res = await onSyncRealRosterToCloud(true);
                      setSixRealNotice(
                        res.savedToCloud
                          ? `Listo en la nube: ${res.createdOrUpdated} socios reales cargados${
                              res.deletedCount > 0
                                ? ` y ${res.deletedCount} socios de relleno borrados`
                                : ''
                            }.`
                          : `Listo: ${res.createdOrUpdated} socios reales listos para editar desde cero.`
                      );
                    } catch (err) {
                      setSixRealNotice(
                        err instanceof Error ? err.message : 'No se pudo sincronizar la lista real.'
                      );
                    } finally {
                      setSyncingSixReal(false);
                    }
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                  {syncingSixReal ? 'Preparando...' : 'Cargar 6 socios reales'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSignOutGoogle()}
                className="min-h-[40px] px-3 rounded-xl bg-[#131B28] hover:bg-white/10 border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Cambiar cuenta
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void onSignInGoogle(OFFICIAL_GYM_EMAIL)}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                {isSigningIn ? 'Conectando...' : 'Conectar Google Club'}
              </button>
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void onSignInGoogle(BOOTSTRAPPED_OWNER_EMAIL)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#131B28] hover:border-amber-400 disabled:opacity-60 border border-amber-400/40 text-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                Entrar Propietario
              </button>
            </>
          )}

          <button
            type="button"
            onClick={jumpToStaffAccountsCard}
            className="min-h-[40px] px-3.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-amber-300" />
            Correos autorizados ({authorizedStaff.length})
          </button>

          <button
            type="button"
            onClick={onOpenTurnstileScanner}
            className="min-h-[40px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            Abrir Lector QR
          </button>
        </div>
      </div>

      {/* 2. COACH DE TURNO DISPONIBLE EN SALA (Visible al instante en la App de los Socios) */}
      <section
        aria-label="Seleccionar coach disponible en este horario"
        className="rounded-2xl bg-gradient-to-r from-[#0F1724] via-[#0D121B] to-[#0D121B] border border-amber-400/35 p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" />
              Coach Disponible en Este Horario · Sincronizado con App Socio
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              ¿Qué coach está disponible ahora para preparar rutinas?
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-200 self-start sm:self-center">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {getOnDutyCoachDisplayLabel(clubOperationsConfig.onDutyCoachId)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {COACH_TEAM.map((coach) => {
            const coachKey = coach.id as OnDutyCoachId;
            const isSelected = clubOperationsConfig.onDutyCoachId === coachKey;
            return (
              <button
                key={coach.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => void handleCoachDutyChange(coachKey)}
                className={`p-3.5 rounded-xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-amber-400/15 border-amber-400 text-white shadow-[0_0_20px_rgba(251,191,36,0.16)]'
                    : 'bg-[#06080D] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <img
                  src={coach.avatarUrl}
                  alt={coach.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover object-top border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{coach.name}</p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {isSelected ? 'Activo en App Socio' : 'Poner de turno'}
                  </p>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={clubOperationsConfig.onDutyCoachId === 'ambos'}
            onClick={() => void handleCoachDutyChange('ambos')}
            className={`p-3.5 rounded-xl border-2 text-left flex flex-col justify-center transition-all cursor-pointer ${
              clubOperationsConfig.onDutyCoachId === 'ambos'
                ? 'bg-emerald-500/15 border-emerald-400 text-white'
                : 'bg-[#06080D] border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <p className="text-sm font-bold text-white">Todos en sala</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Javi, Joel y Miguel disponibles a la vez
            </p>
          </button>

          <button
            type="button"
            aria-pressed={clubOperationsConfig.onDutyCoachId === 'ninguno'}
            onClick={() => void handleCoachDutyChange('ninguno')}
            className={`p-3.5 rounded-xl border-2 text-left flex flex-col justify-center transition-all cursor-pointer ${
              clubOperationsConfig.onDutyCoachId === 'ninguno'
                ? 'bg-slate-700/35 border-slate-400 text-white'
                : 'bg-[#06080D] border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <p className="text-sm font-bold text-white">Sin coach presencial</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Los socios dejan su solicitud para el siguiente turno
            </p>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <input
            type="text"
            value={shiftNoteDraft}
            onChange={(e) => setShiftNoteDraft(e.target.value)}
            placeholder="Nota opcional de horario (ej. Turno tarde 16:00–21:30 · Consultas rápidas en sala Telju)"
            aria-label="Nota opcional del turno del coach"
            className="flex-1 min-h-[40px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="button"
            onClick={() => void handleCoachDutyChange(clubOperationsConfig.onDutyCoachId)}
            className="min-h-[40px] px-4 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Guardar nota de turno
          </button>
        </div>

        {coachSwitchNotice && (
          <p
            role="status"
            className="text-xs font-semibold text-emerald-300 bg-emerald-950/45 border border-emerald-500/40 rounded-xl px-3.5 py-2"
          >
            {coachSwitchNotice}
          </p>
        )}
      </section>

      {/* 3. PRIMARY TWO-COLUMN GRID: ALTA DE NUEVO SOCIO (7 cols) + LECTOR QR MÓVIL & TORNO (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: HIGH-VISIBILITY ALTA DE NUEVO SOCIO */}
        <div className="lg:col-span-7 space-y-6">
          <form
            onSubmit={(e) => void handleAddMemberSubmit(e)}
            className="rounded-2xl bg-[#0D121B] border-2 border-amber-400/55 p-5 sm:p-6 space-y-5 shadow-[0_0_30px_rgba(251,191,36,0.08)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4" />
                  Alta Oficial de Nuevo Socio
                </p>
                <h2 className="text-2xl font-bold text-white tracking-[0.01em] mt-0.5">
                  Registrar Ficha del Nuevo Socio
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Crea primero la ficha aquí. Luego búscalo en{' '}
                  <strong className="text-amber-300">MEMBRESIAS y TPV</strong> para cobrar su tarifa,
                  bonos y comprobar su QR.
                </p>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/50 text-right">
                <p className="text-[10px] uppercase tracking-wider text-amber-200 font-bold">
                  Nº Socio asignado
                </p>
                <p
                  data-testid="next-member-number"
                  className="text-lg font-black font-mono text-amber-300"
                >
                  {nextMemberCode}
                </p>
              </div>
            </div>

            {sixRealNotice && (
              <div
                role="status"
                className="rounded-xl bg-emerald-950/50 border border-emerald-500/45 px-3.5 py-2.5 text-xs font-semibold text-emerald-200"
              >
                {sixRealNotice}
              </div>
            )}

            {/* Foto del Socio (Cámara directa o Cámara del móvil por QR) */}
            <div className="rounded-xl bg-[#06080D] border border-amber-400/35 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <MemberAvatar
                  name={`${firstName} ${lastName}`.trim() || 'Nuevo Socio'}
                  avatarUrl={memberPhotoUrl || undefined}
                  size="lg"
                  accent="gold"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-300">
                    Foto del Socio (Visible en Dirección, Coach y Chats)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {memberPhotoUrl
                      ? 'Foto capturada y lista para guardar en la ficha del socio.'
                      : 'Escanea el QR con tu móvil para hacerle la foto al socio o usa la cámara.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPhotoModalOpen(true)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{memberPhotoUrl ? 'Cambiar foto / QR' : 'Hacer foto (Cámara / QR móvil)'}</span>
                </button>
                {memberPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setMemberPhotoUrl('')}
                    className="min-h-[38px] px-3 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>

            {/* Datos personales */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">Nombre *</span>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ej. Carlos"
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">Apellidos *</span>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ej. Mendoza Ruiz"
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">
                  Alias (visible en rankings del club)
                </span>
                <input
                  type="text"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="Ej. ToroCarlos"
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">Teléfono *</span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej. 611 223 344"
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3.5 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-bold text-[#33C1FF] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  Gmail del socio * (vincula automáticamente su App de Socio)
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ej. carlos.mendoza@gmail.com"
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border-2 border-[#00A8FF]/55 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#33C1FF]"
                />
                <p className="text-[11px] text-slate-400 leading-snug">
                  Cuando el socio descargue la App y pulse <strong className="text-white">«Entrar con Google»</strong> usando este Gmail, sus datos y Nº de Socio (<strong className="font-mono text-amber-300">{nextMemberCode}</strong>) se rellenarán solos y <strong className="text-white">solo podrá añadir su foto</strong>.
                </p>
                {isLikelyNonGoogleEmail(email) && (
                  <p className="rounded-lg bg-amber-950/55 border border-amber-400/50 px-3 py-2 text-[11px] text-amber-200 leading-snug">
                    Aviso: el acceso a la App de Socio usa inicio con Google. Los correos{' '}
                    <strong>@hotmail / @outlook / @yahoo</strong> no funcionan salvo que estén
                    vinculados a una cuenta de Google; usa un{' '}
                    <strong>@gmail.com</strong>.
                  </p>
                )}
              </label>
            </div>

            {/* RGPD / LOPDGDD & LO 1/1982 Compliance Block in Reception Alta */}
            <div className="rounded-xl bg-[#06080D] border border-emerald-500/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Protección de Datos y Cesión de Imagen (RGPD / LOPDGDD / LO 1/1982)</span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPrivacyPolicyOpen(true)}
                    className="min-h-[32px] px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-bold text-[#33C1FF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Ver Política RGPD
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const html = buildPrintableRgpdConsentSheetHtml({
                        memberName: `${firstName} ${lastName}`.trim(),
                        memberCode: nextMemberCode,
                        memberEmail: email.trim(),
                        memberPhone: phone.trim(),
                        issuerCif: clubOperationsConfig.issuerCif,
                        internalPhotoConsent: rgpdInternalPhotoConsent,
                        socialMediaImageConsent: rgpdSocialMediaConsent,
                        marketingConsent: rgpdMarketingConsent,
                      });
                      printHtmlDocument(html);
                    }}
                    className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/30 border border-emerald-400/45 text-[11px] font-bold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir Hoja RGPD para firma
                  </button>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-300">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rgpdInformedAccepted}
                    onChange={(e) => setRgpdInformedAccepted(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-emerald-400 shrink-0 cursor-pointer"
                  />
                  <span>
                    <strong className="text-white">[Obligatorio]</strong> Socio informado de la
                    Política de Privacidad RGPD/LOPDGDD y confirma edad ≥ 14 años (o autorización de
                    tutor legal firmada en hoja).
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1.5 border-t border-white/10">
                  <label className="flex items-start gap-2 rounded-lg bg-[#0D121B] border border-white/10 p-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rgpdInternalPhotoConsent}
                      onChange={(e) => setRgpdInternalPhotoConsent(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-amber-400 shrink-0 cursor-pointer"
                    />
                    <span className="text-[11px] leading-snug">
                      <strong className="text-amber-300">[Opcional]</strong> Autoriza foto interna
                      de ficha/torno
                    </span>
                  </label>

                  <label className="flex items-start gap-2 rounded-lg bg-[#0D121B] border border-white/10 p-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rgpdSocialMediaConsent}
                      onChange={(e) => setRgpdSocialMediaConsent(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-amber-400 shrink-0 cursor-pointer"
                    />
                    <span className="text-[11px] leading-snug">
                      <strong className="text-amber-300">[Opcional]</strong> Autoriza imagen en
                      Redes Sociales / Reels
                    </span>
                  </label>

                  <label className="flex items-start gap-2 rounded-lg bg-[#0D121B] border border-white/10 p-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rgpdMarketingConsent}
                      onChange={(e) => setRgpdMarketingConsent(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-amber-400 shrink-0 cursor-pointer"
                    />
                    <span className="text-[11px] leading-snug">
                      <strong className="text-amber-300">[Opcional]</strong> Autoriza promos y
                      eventos comerciales
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {/* Submit Alta (Pendiente de cobro en MEMBRESIAS y TPV) */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-400">
                El QR quedará <strong className="text-amber-300">pendiente de pago</strong> hasta
                cobrar la tarifa en <strong className="text-white">MEMBRESIAS y TPV</strong>.
              </p>

              <button
                type="submit"
                disabled={creating}
                className="min-h-[46px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#04070D] text-sm font-black flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                {creating ? 'Registrando alta...' : `Dar de Alta Socio (${nextMemberCode})`}
              </button>
            </div>

            {formNotice && (
              <div
                role={formNotice.tone === 'err' ? 'alert' : 'status'}
                className={`rounded-xl px-4 py-3 border text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  formNotice.tone === 'err'
                    ? 'bg-rose-950/55 border-rose-500/50 text-rose-100'
                    : formNotice.tone === 'ok'
                      ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                      : 'bg-amber-950/50 border-amber-500/45 text-amber-100'
                }`}
              >
                <span>{formNotice.text}</span>
                {formNotice.createdMember && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onGoToMembershipsPos) {
                        onGoToMembershipsPos(formNotice.createdMember!.id);
                      } else {
                        onNavigateTab('gestion');
                      }
                    }}
                    className="min-h-[36px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    Cobrar en MEMBRESIAS y TPV
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </form>

          {/* Quick Member Directory inside Recepción y Altas: Edit / Delete / Correlative #1 */}
          {(onEditMemberFromReception || onDeleteMember) && (
            <div className="rounded-2xl bg-[#0D121B] border border-amber-400/25 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white flex flex-wrap items-center gap-2">
                    <UserCheck className="w-5 h-5 text-amber-300" />
                    <span>Socios Registrados · Editar o Eliminar</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/45 text-amber-200 font-mono text-xs font-black tabular-nums">
                      Total: {String(displayedMembers.length).padStart(2, '0')} socios
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Listado correlativo desde 01 hasta {String(Math.max(1, displayedMembers.length)).padStart(2, '0')} para saber siempre el total exacto de socios del club.
                  </p>
                </div>

                {onRenumberMembersCorrelatively && (
                  <button
                    type="button"
                    disabled={renumberingQuick}
                    onClick={async () => {
                      setRenumberingQuick(true);
                      setQuickListNotice(null);
                      try {
                        const res = await onRenumberMembersCorrelatively();
                        setQuickListNotice({
                          tone: 'ok',
                          text: `Numeración correlativa aplicada (01 = FD-0001). Próxima alta: ${formatSequentialMemberCode(res.nextMemberNumber)}.`,
                        });
                      } catch (err) {
                        setQuickListNotice({
                          tone: 'err',
                          text:
                            err instanceof Error
                              ? err.message
                              : 'No se pudo renumerar la lista.',
                        });
                      } finally {
                        setRenumberingQuick(false);
                      }
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-xs font-bold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Hash className="w-3.5 h-3.5" />
                    {renumberingQuick ? 'Ordenando...' : 'Ordenar 01, 02, 03…'}
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={quickMemberSearch}
                  onChange={(e) => setQuickMemberSearch(e.target.value)}
                  placeholder="Buscar socio por nombre, correo o número (ej. 01, FD-0001)..."
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              {quickListNotice && (
                <div
                  role={quickListNotice.tone === 'err' ? 'alert' : 'status'}
                  className={`rounded-xl px-3.5 py-2.5 border text-xs font-semibold flex items-center justify-between gap-2 ${
                    quickListNotice.tone === 'err'
                      ? 'bg-rose-950/55 border-rose-500/45 text-rose-100'
                      : 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                  }`}
                >
                  <span>{quickListNotice.text}</span>
                  <button
                    type="button"
                    onClick={() => setQuickListNotice(null)}
                    aria-label="Cerrar aviso"
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="divide-y divide-white/8 border-t border-white/8 max-h-80 overflow-y-auto">
                {filteredQuickMembers.map((m) => {
                  const correlativePos = correlativeIndexById.get(m.id) ?? 0;
                  const paddedPos = String(correlativePos).padStart(2, '0');
                  const confirming = confirmQuickDeleteId === m.id;
                  const busy = deletingQuickId === m.id;
                  return (
                    <div
                      key={m.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          title={`Socio #${paddedPos} de ${String(displayedMembers.length).padStart(2, '0')}`}
                          className="min-w-[36px] h-[28px] px-1.5 rounded-lg bg-amber-400/15 border border-amber-400/45 text-amber-200 font-mono font-black text-xs tabular-nums flex items-center justify-center shrink-0"
                        >
                          {paddedPos}
                        </span>
                        <MemberAvatar
                          name={m.name}
                          avatarUrl={m.avatarUrl}
                          size="xs"
                          accent={
                            resolveEffectiveFeeStatus(m.feeStatus, m.paidUntilDateIso) ===
                            'pendiente'
                              ? 'gold'
                              : 'emerald'
                          }
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">
                            {m.name}{' '}
                            <span className="font-mono text-[11px] font-normal text-amber-300">
                              · {m.memberCode}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {m.email || formatMembershipDisplay(m.tier, m.monthlyFee).planLabel}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {confirming ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                if (!onDeleteMember) return;
                                setDeletingQuickId(m.id);
                                setQuickListNotice(null);
                                try {
                                  await onDeleteMember(m.id);
                                  setConfirmQuickDeleteId(null);
                                  setQuickListNotice({
                                    tone: 'ok',
                                    text: `Socio «${m.name}» eliminado. Ya puedes registrarlo de nuevo arriba en el formulario de Alta.`,
                                  });
                                } catch (err) {
                                  setQuickListNotice({
                                    tone: 'err',
                                    text:
                                      err instanceof Error
                                        ? err.message
                                        : 'No se pudo eliminar el socio.',
                                  });
                                } finally {
                                  setDeletingQuickId(null);
                                }
                              }}
                              className="min-h-[32px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                            >
                              {busy ? 'Borrando...' : 'Confirmar borrar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmQuickDeleteId(null)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-white/10 text-[11px] text-slate-200 cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            {onGoToMembershipsPos && (
                              <button
                                type="button"
                                onClick={() => onGoToMembershipsPos(m.id)}
                                className="min-h-[32px] px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CreditCard className="w-3 h-3 text-amber-300" />
                                Cobrar / TPV
                              </button>
                            )}
                            {onEditMemberFromReception && (
                              <button
                                type="button"
                                onClick={() => onEditMemberFromReception(m.id)}
                                className="min-h-[32px] px-2.5 rounded-lg bg-[#131B28] hover:border-amber-400 border border-white/15 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3 text-amber-300" />
                                Editar
                              </button>
                            )}
                            {onDeleteMember && (
                              <button
                                type="button"
                                onClick={() => setConfirmQuickDeleteId(m.id)}
                                className="min-h-[32px] px-2.5 rounded-lg bg-rose-950/35 hover:bg-rose-600/35 border border-rose-500/40 text-[11px] font-semibold text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                Eliminar
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right 5 cols: Registro del Torno en Directo + Cuentas Google Autorizadas */}
        <div className="lg:col-span-5 space-y-5">
          {/* Live Turnstile Access Log Feed */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  Registro del Torno en Directo
                </h3>
                <p className="text-xs text-slate-400">
                  Últimos accesos QR validados desde el torno o el móvil lector
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400">
                {liveAccessLogs.length} registros
              </span>
            </div>

            {liveAccessLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 border-t border-white/8">
                Aún no hay pasos registrados hoy. Cuando escanees un socio desde el Lector QR
                aparecerá aquí en tiempo real.
              </p>
            ) : (
              <div className="divide-y divide-white/8 border-t border-white/8 max-h-80 overflow-y-auto">
                {liveAccessLogs.slice(0, 10).map((log) => (
                  <div
                    key={log.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {log.allowed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">
                          {log.memberName}{' '}
                          <span className="font-mono text-slate-400">· {log.memberCode}</span>
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {log.reason} · {log.scannerLabel}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`font-bold ${
                          log.allowed ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {log.allowed ? 'ENTRA' : 'BLOQUEADO'}
                      </span>
                      <p className="text-[11px] font-mono text-slate-500">{log.createdAtLabel}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>



          {/* Collapsible Authorized Google Accounts Card */}
          <div
            id="correos-autorizados"
            ref={staffAccountsRef}
            className={`rounded-2xl bg-[#0D121B] border p-4 space-y-3 transition-all ${
              highlightStaffAccounts
                ? 'border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_24px_rgba(251,191,36,0.22)]'
                : 'border-amber-400/30'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowStaffAccounts((v) => !v)}
              aria-expanded={showStaffAccounts}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-300" />
                Correos autorizados Google ({authorizedStaff.length})
              </span>
              <span className="text-[11px] text-amber-300 font-semibold">
                {showStaffAccounts ? 'Ocultar' : 'Abrir y añadir'}
              </span>
            </button>

            {showStaffAccounts && (
              <div className="space-y-3 pt-2 border-t border-white/8">
                <form onSubmit={(e) => void handleAddStaffAccount(e)} className="space-y-2">
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={staffEmailInput}
                      onChange={(e) => setStaffEmailInput(e.target.value)}
                      placeholder="correo@gmail.com"
                      aria-label="Nuevo correo Google autorizado"
                      className="w-full min-h-[38px] rounded-lg bg-[#06080D] border border-white/12 pl-9 pr-3 text-xs text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={staffLabelInput}
                      onChange={(e) => setStaffLabelInput(e.target.value)}
                      placeholder="Etiqueta (ej. Recepción)"
                      className="min-h-[38px] rounded-lg bg-[#06080D] border border-white/12 px-3 text-xs text-white"
                    />
                    <select
                      value={staffRoleInput}
                      onChange={(e) => setStaffRoleInput(e.target.value as AuthorizedStaffRole)}
                      className="min-h-[38px] rounded-lg bg-[#06080D] border border-white/12 px-2 text-xs text-white"
                    >
                      <option value="gym-main">Recepción</option>
                      <option value="coach">Coach</option>
                      <option value="owner">Dirección</option>
                      <option value="scanner">Lector QR</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={savingStaff}
                    className="w-full min-h-[36px] rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-bold cursor-pointer"
                  >
                    {savingStaff ? 'Guardando...' : 'Autorizar correo Google'}
                  </button>
                  {staffNotice && (
                    <p
                      className={`text-xs ${
                        staffNotice.tone === 'ok' ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      {staffNotice.text}
                    </p>
                  )}
                </form>

                <div className="divide-y divide-white/8">
                  {authorizedStaff.map((staff) => (
                    <div
                      key={staff.staffId}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-amber-200 truncate">{staff.email}</p>
                        <p className="text-[11px] text-slate-400">
                          {staff.label} · {getStaffRoleLabel(staff.role)}
                        </p>
                      </div>
                      {!staff.isBootstrappedOwner && (
                        <button
                          type="button"
                          onClick={() => void onRemoveAuthorizedStaff(staff.staffId)}
                          className="p-1.5 rounded-lg bg-red-600/15 hover:bg-red-600/30 text-red-300 cursor-pointer"
                          aria-label={`Quitar permiso a ${staff.email}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. LOWER PANEL: AVISOS Y ALERTAS DEL CLUB (Socios en riesgo, Impagos, Clases llenas, <20%, Fichaje) */}
      <section
        aria-label="Panel de avisos y alertas del club"
        data-testid="club-operational-alerts-panel"
        className="rounded-2xl bg-[#0D121B] border border-white/12 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              Panel de Avisos y Alertas del Club
            </p>
            <h2 className="text-xl font-bold text-white mt-0.5">
              Impagos, socios en riesgo, clases llenas, baja demanda y fichajes
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {operationalAlerts.length}{' '}
            {operationalAlerts.length === 1 ? 'aviso activo' : 'avisos activos'}
          </span>
        </div>

        {operationalAlerts.length === 0 ? (
          <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/30 p-4 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Todo bajo control: sin impagos, clases críticas ni incidencias pendientes.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {operationalAlerts.map((alert) => {
              const toneClass =
                alert.severity === 'critical'
                  ? 'bg-rose-950/35 border-rose-500/45'
                  : alert.severity === 'warning'
                    ? 'bg-amber-950/30 border-amber-400/45'
                    : 'bg-[#081524] border-[#00A8FF]/40';
              const badgeColor =
                alert.severity === 'critical'
                  ? 'text-rose-300'
                  : alert.severity === 'warning'
                    ? 'text-amber-300'
                    : 'text-[#33C1FF]';

              const isImpagosCard = alert.category === 'impagos';
              return (
                <div
                  key={alert.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${toneClass} ${
                    isImpagosCard && overdueMembers.length > 0 ? 'md:col-span-2' : ''
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider ${badgeColor}`}>
                        {alert.category === 'impagos'
                          ? 'Impago · Pulsa un socio para cobrar en TPV'
                          : alert.category === 'riesgo'
                            ? 'Socios en riesgo'
                            : alert.category === 'clases-llenas'
                              ? 'Aforo alto'
                              : alert.category === 'clases-baja-demanda'
                                ? 'Baja demanda (<20%)'
                                : 'Control horario legal'}
                      </span>
                      <span className="text-xs font-mono font-bold text-white/80 tabular-nums">
                        {alert.count}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white">{alert.title}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{alert.detail}</p>

                    {isImpagosCard && overdueMembers.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-rose-500/30 space-y-1.5 max-h-72 overflow-y-auto pr-1">
                        {overdueMembers.map((member) => {
                          const pos = correlativeIndexById.get(member.id) ?? 0;
                          const paddedPos = String(pos).padStart(2, '0');
                          const expiredLabel = member.paidUntilDateIso
                            ? `Venció ${member.paidUntilDateIso.split('-').reverse().join('/')}`
                            : 'Cuota pendiente de pago';
                          return (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => {
                                if (onGoToMembershipsPos) {
                                  onGoToMembershipsPos(member.id);
                                } else {
                                  onNavigateTab('gestion');
                                }
                              }}
                              className="w-full rounded-xl bg-[#070A10]/85 hover:bg-rose-950/75 border border-rose-500/30 hover:border-amber-400/70 px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="min-w-[30px] h-[26px] px-1.5 rounded-md bg-rose-500/20 border border-rose-400/45 text-rose-200 font-mono font-black text-[11px] tabular-nums flex items-center justify-center shrink-0">
                                  {paddedPos}
                                </span>
                                <MemberAvatar
                                  name={member.name}
                                  avatarUrl={member.avatarUrl}
                                  size="xs"
                                  accent="gold"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-white truncate">
                                    {member.name}{' '}
                                    <span className="font-mono text-[11px] font-normal text-amber-300">
                                      · {member.memberCode}
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-rose-200/85 truncate">
                                    {expiredLabel} ·{' '}
                                    {formatMembershipDisplay(member.tier, member.monthlyFee).planLabel}
                                  </p>
                                </div>
                              </div>
                              <span className="min-h-[32px] px-3 rounded-lg bg-amber-400 group-hover:bg-amber-300 text-[#04070D] text-[11px] font-black inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                                <CreditCard className="w-3.5 h-3.5" />
                                Cobrar en TPV
                                <ArrowRight className="w-3 h-3" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {!isImpagosCard && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(alert.actionTab)}
                      className="self-start min-h-[34px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{alert.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pases de Cortesía (QR de 1 Solo Uso) y Puntos por Referidos */}
      {onMarkGuestPassEmailSent && onConsumeGuestPassOnce && onConvertGuestPassToMember && (
        <GuestPassesReceptionCard
          guestPasses={guestPasses}
          loginHintEmail={authUser?.email || OFFICIAL_GYM_EMAIL}
          onMarkGuestPassEmailSent={onMarkGuestPassEmailSent}
          onConsumeGuestPassOnce={onConsumeGuestPassOnce}
          onConvertGuestPassToMember={onConvertGuestPassToMember}
        />
      )}

      {/* Registro de Solicitudes ARCO-POL (RGPD Art. 12.3 — Plazo máximo legal 30 días) */}
      {privacyRequests.length > 0 && (
        <section className="rounded-2xl bg-[#0D121B] border border-emerald-500/35 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Scale className="w-4 h-4 text-emerald-400" />
                <span>Registro RGPD · Solicitudes ARCO-POL de Socios</span>
              </h3>
              <p className="text-xs text-slate-400">
                Obligación legal: responder en máximo 30 días naturales (Art. 12.3 RGPD).
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono font-bold text-emerald-200">
              {privacyRequests.filter((r) => r.status !== 'completada').length} pendientes
            </span>
          </div>

          <div className="divide-y divide-white/8 rounded-xl bg-[#06080D] border border-white/10 px-3.5">
            {privacyRequests.slice(0, 12).map((req) => (
              <div
                key={req.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{req.memberName}</span>
                    <span className="font-mono text-[11px] text-amber-300">{req.memberCode}</span>
                    <span className="px-2 py-0.5 rounded bg-[#00A8FF]/18 text-[#33C1FF] text-[10px] font-bold">
                      {ARCO_RIGHT_LABELS[req.rightType]?.title ?? req.rightType}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      Límite legal: {formatShortSpanishDateFromIso(req.deadlineDateIso)}
                    </span>
                  </div>
                  <p className="text-slate-300">{req.details}</p>
                  {req.resolutionNote && (
                    <p className="text-[11px] text-emerald-300">Nota: {req.resolutionNote}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {req.status === 'completada' ? (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/45 text-emerald-300 font-bold text-[11px]">
                      Completada
                    </span>
                  ) : (
                    onUpdatePrivacyRequestStatus && (
                      <button
                        type="button"
                        disabled={resolvingArcoId === req.id}
                        onClick={async () => {
                          setResolvingArcoId(req.id);
                          try {
                            await onUpdatePrivacyRequestStatus({
                              requestId: req.id,
                              status: 'completada',
                              resolutionNote:
                                'Solicitud atendida y verificada por Dirección FitnessDreams Benidorm conforme al RGPD.',
                            });
                          } finally {
                            setResolvingArcoId(null);
                          }
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#04070D] text-[11px] font-black cursor-pointer"
                      >
                        {resolvingArcoId === req.id ? 'Guardando...' : 'Marcar atendida'}
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <PrivacyPolicyModal
        isOpen={privacyPolicyOpen}
        onClose={() => setPrivacyPolicyOpen(false)}
        issuerCif={clubOperationsConfig.issuerCif}
      />

      {/* Camera / Mobile QR Photo Capture Modal for New Member Registration */}
      <MemberPhotoCaptureModal
        isOpen={photoModalOpen}
        memberName={`${firstName} ${lastName}`.trim() || 'Nuevo Socio'}
        currentPhotoUrl={memberPhotoUrl || undefined}
        staffUid={authUser?.uid}
        isCloudAdmin={Boolean(authUser && isLiveAdmin)}
        onConfirmPhoto={(dataUrl) => setMemberPhotoUrl(dataUrl)}
        onClose={() => setPhotoModalOpen(false)}
      />
    </div>
  );
};
