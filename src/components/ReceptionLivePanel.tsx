import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Hash,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Ticket,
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
  ClassDiscipline,
  ClubOperationsConfig,
  FeeStatus,
  GymClassSession,
  MembershipTier,
  OnDutyCoachId,
  PaymentMethod,
} from '../types/gym';
import { buildTurnstileScannerUrl, resolveDirectPublicUrl } from '../utils/pwaUtils';
import { buildMemberQrPayload } from '../utils/qrPass';
import {
  buildGymAccessToroPack,
  formatEur,
  getTierBasePriceEur,
  roundEur,
} from '../utils/accountingLogic';
import {
  buildClubOperationalAlerts,
  buildToroActivityPack,
  computeNextMemberNumber,
  extractNumberFromMemberCode,
  formatMembershipDisplay,
  formatSequentialMemberCode,
  getOnDutyCoachDisplayLabel,
  isLikelyNonGoogleEmail,
  MEMBERSHIP_PLAN_CATALOG,
  TORO_PACK_CATALOG,
} from '../utils/direccionLogic';
import {
  getStaffRoleLabel,
  type AuthorizedStaffRecord,
  type AuthorizedStaffRole,
} from '../utils/staffAuth';
import type { LiveAccessLog, LiveGymMember } from '../services/liveGymService';
import { MemberAvatar, MemberPhotoCaptureModal } from './MemberPhotoTools';
import { RealQrCode } from './RealQrCode';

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
  onNavigateTab: (tab: 'usuarios' | 'estadisticas' | 'fichajes') => void;
  onEditMemberFromReception?: (memberId: string) => void;
  onDeleteMember?: (memberId: string) => Promise<void>;
  onRenumberMembersCorrelatively?: () => Promise<{
    updatedCount: number;
    nextMemberNumber: number;
    savedToCloud: boolean;
  }>;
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
  onEditMemberFromReception,
  onDeleteMember,
  onRenumberMembersCorrelatively,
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
  const [selectedTier, setSelectedTier] = useState<
    'Normal' | 'Trimestral' | 'Pase 1 Día' | 'Pase 1 Semana' | 'Premium' | 'Solo Bonos'
  >('Normal');
  const [billingDay, setBillingDay] = useState<number>(5);
  const [feeStatus, setFeeStatus] = useState<FeeStatus>('al-dia');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tarjeta');
  const [isFamilyOrCouple, setIsFamilyOrCouple] = useState<boolean>(false);
  const [selectedPacks, setSelectedPacks] = useState<
    Record<ClassDiscipline, { enabled: boolean; count: number }>
  >({
    'Jiu-Jitsu': { enabled: false, count: 8 },
    Boxeo: { enabled: false, count: 8 },
    'Jumping Fitness': { enabled: false, count: 8 },
  });

  const altaBasePriceEur = useMemo(() => getTierBasePriceEur(selectedTier), [selectedTier]);
  const altaFinalPriceEur = useMemo(() => {
    if (altaBasePriceEur <= 0) return 0;
    return isFamilyOrCouple ? roundEur(altaBasePriceEur * 0.9) : altaBasePriceEur;
  }, [altaBasePriceEur, isFamilyOrCouple]);

  const [creating, setCreating] = useState(false);
  const [formNotice, setFormNotice] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
    createdMember?: LiveGymMember;
  } | null>(null);

  const [shiftNoteDraft, setShiftNoteDraft] = useState(clubOperationsConfig.shiftNote ?? '');
  const [coachSwitchNotice, setCoachSwitchNotice] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<'scanner' | 'client' | null>(null);
  const [previewQrMember, setPreviewQrMember] = useState<LiveGymMember | null>(null);
  const [showStaffAccounts, setShowStaffAccounts] = useState(false);

  const [staffEmailInput, setStaffEmailInput] = useState('');
  const [staffLabelInput, setStaffLabelInput] = useState('');
  const [staffRoleInput, setStaffRoleInput] = useState<AuthorizedStaffRole>('gym-main');
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffNotice, setStaffNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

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

  const filteredQuickMembers = useMemo(() => {
    const q = quickMemberSearch.trim().toLowerCase();
    if (!q) return displayedMembers;
    return displayedMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.alias ?? '').toLowerCase().includes(q) ||
        (m.email ?? '').toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        String(m.memberNumber ?? '').includes(q)
    );
  }, [displayedMembers, quickMemberSearch]);

  const nextMemberNumber = useMemo(
    () => computeNextMemberNumber(displayedMembers, clubOperationsConfig.nextMemberNumber),
    [clubOperationsConfig.nextMemberNumber, displayedMembers]
  );

  const nextMemberCode = useMemo(
    () => formatSequentialMemberCode(nextMemberNumber),
    [nextMemberNumber]
  );

  const clientAppUrl = useMemo(() => {
    if (typeof window === 'undefined') return resolveDirectPublicUrl();
    return resolveDirectPublicUrl(window.location.origin);
  }, []);

  const scannerUrl = useMemo(() => buildTurnstileScannerUrl(clientAppUrl), [clientAppUrl]);

  const pendingFeesCount = useMemo(
    () => displayedMembers.filter((m) => m.feeStatus === 'pendiente').length,
    [displayedMembers]
  );

  const operationalAlerts = useMemo(
    () =>
      buildClubOperationalAlerts({
        atRiskMembersCount,
        pendingFeesCount,
        classes,
      }),
    [atRiskMembersCount, classes, pendingFeesCount]
  );

  const handleCopy = async (text: string, key: 'scanner' | 'client') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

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

    const activePacks: ActivityPack[] = (
      Object.entries(selectedPacks) as Array<[ClassDiscipline, { enabled: boolean; count: number }]>
    )
      .filter(([, cfg]) => cfg.enabled)
      .map(([discipline, cfg]) => buildToroActivityPack(discipline, cfg.count));

    if (selectedTier === 'Pase 1 Día') {
      activePacks.unshift(buildGymAccessToroPack('pase-dia'));
    } else if (selectedTier === 'Pase 1 Semana') {
      activePacks.unshift(buildGymAccessToroPack('pase-semana'));
    }

    const assignedCoachName =
      clubOperationsConfig.onDutyCoachId === 'coach-joel' ? 'Joel' : 'Javi Busta';

    setCreating(true);
    setFormNotice(null);
    try {
      const result = await onCreateWalkInMember({
        name: fullName,
        alias: alias.trim() || undefined,
        avatarUrl: memberPhotoUrl || undefined,
        phone: phone.trim() || '600 000 000',
        email: email.trim() || undefined,
        tier: selectedTier,
        monthlyFee: altaFinalPriceEur,
        feeStatus,
        billingDay,
        assignedCoach: assignedCoachName,
        activityPacks: activePacks,
        memberNumber: nextMemberNumber,
        paymentMethod,
        isFamilyOrCouple,
        initialPaidAmountEur: feeStatus === 'al-dia' ? altaFinalPriceEur : 0,
      });

      const paymentSummary =
        feeStatus === 'al-dia' && altaFinalPriceEur > 0
          ? ` · Cobro ${formatEur(altaFinalPriceEur)} (${
              paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'
            }) enviado a Gestión`
          : '';

      setFormNotice({
        tone: result.savedToCloud ? 'ok' : 'warn',
        text: result.savedToCloud
          ? `Alta completada: ${fullName} · Nº Socio ${result.member.memberCode} (${formatMembershipDisplay(
              selectedTier,
              altaFinalPriceEur
            ).planLabel}${
              activePacks.length > 0 ? ` + ${activePacks.length} bono(s) Toro` : ''
            })${paymentSummary}. Sincronizado con Gestión, Coaches y Torno QR.`
          : `Alta guardada localmente: ${fullName} · Nº Socio ${result.member.memberCode}${paymentSummary}.`,
        createdMember: result.member,
      });

      setFirstName('');
      setLastName('');
      setAlias('');
      setEmail('');
      setPhone('');
      setMemberPhotoUrl('');
      setSelectedPacks({
        'Jiu-Jitsu': { enabled: false, count: 8 },
        Boxeo: { enabled: false, count: 8 },
        'Jumping Fitness': { enabled: false, count: 8 },
      });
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
            <p className="text-sm font-bold text-white">Ambos en sala</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Javi Busta y Joel disponibles a la vez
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
                  Registrar Socio, Membresía y Bonos Toro
                </h2>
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
                <span className="text-xs font-semibold text-slate-300">
                  Correo electrónico (cuenta de Google / Gmail recomendada)
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ej. carlos.mendoza@gmail.com"
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                {isLikelyNonGoogleEmail(email) && (
                  <p className="rounded-lg bg-amber-950/55 border border-amber-400/50 px-3 py-2 text-[11px] text-amber-200 leading-snug">
                    Aviso: el acceso a la App de Socio usa inicio con Google. Los correos{' '}
                    <strong>@hotmail / @outlook / @yahoo</strong> no funcionan salvo que estén
                    vinculados a una cuenta de Google; usa preferiblemente un{' '}
                    <strong>@gmail.com</strong>.
                  </p>
                )}
              </label>
            </div>

            {/* Membresía Selector (Mensual 44€ / Trimestral 115€ / 1 Día 10€ / 1 Semana 25€ / Premium / Solo Bonos) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Tarifa / Membresía (se sincroniza con Gestión)
                </span>
                <button
                  type="button"
                  aria-pressed={isFamilyOrCouple}
                  onClick={() => setIsFamilyOrCouple((v) => !v)}
                  className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    isFamilyOrCouple
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#06080D] border-white/15 text-slate-300'
                  }`}
                >
                  {isFamilyOrCouple ? '✓ Pareja / Familia -10%' : 'Aplicar -10% Pareja/Familia'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {MEMBERSHIP_PLAN_CATALOG.map((plan) => {
                  const isSelected = selectedTier === plan.tier;
                  return (
                    <button
                      key={plan.tier}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedTier(plan.tier)}
                      className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        isSelected
                          ? 'bg-amber-400/15 border-amber-400 text-white'
                          : 'bg-[#06080D] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{plan.tier}</p>
                        <p className="text-[11px] font-semibold text-amber-300 mt-0.5">
                          {plan.priceLabel}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{plan.summary}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bonos Toro (Jiu-Jitsu, Boxeo, Jumping) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5" />
                  Añadir Bonos Toro (Opcional · Precio por definir)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {TORO_PACK_CATALOG.map((item) => {
                  const state = selectedPacks[item.discipline];
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 space-y-2.5 transition-all ${
                        state.enabled
                          ? 'bg-amber-400/12 border-amber-400/60'
                          : 'bg-[#06080D] border-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={state.enabled}
                        onClick={() =>
                          setSelectedPacks((prev) => ({
                            ...prev,
                            [item.discipline]: {
                              ...prev[item.discipline],
                              enabled: !prev[item.discipline].enabled,
                            },
                          }))
                        }
                        className="w-full flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <img
                          src={item.avatarUrl}
                          alt={item.packTitle}
                          className={`w-10 h-10 rounded-lg object-cover border shrink-0 ${
                            state.enabled
                              ? 'border-amber-400 opacity-100'
                              : 'border-white/15 opacity-70'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{item.packTitle}</p>
                          <p className="text-[10px] text-amber-300">{item.priceLabel}</p>
                        </div>
                      </button>

                      {state.enabled && (
                        <div className="flex items-center gap-1 pt-1 border-t border-white/10">
                          {item.availableCounts.map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() =>
                                setSelectedPacks((prev) => ({
                                  ...prev,
                                  [item.discipline]: { enabled: true, count: cnt },
                                }))
                              }
                              className={`flex-1 min-h-[28px] rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
                                state.count === cnt
                                  ? 'bg-amber-400 text-[#04070D]'
                                  : 'bg-[#0D121B] text-slate-300 border border-white/10'
                              }`}
                            >
                              {cnt} cl.
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cobro (Metálico / Tarjeta) + Estado + Submit */}
            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'efectivo'}
                    onClick={() => setPaymentMethod('efectivo')}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      paymentMethod === 'efectivo'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#06080D] border-white/15 text-slate-300'
                    }`}
                  >
                    Cobro Metálico
                  </button>
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'tarjeta'}
                    onClick={() => setPaymentMethod('tarjeta')}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      paymentMethod === 'tarjeta'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#06080D] border-white/15 text-slate-300'
                    }`}
                  >
                    Cobro Tarjeta
                  </button>
                </div>

                <span className="text-xs font-mono font-bold tabular-nums text-amber-300">
                  Importe alta: {formatEur(altaFinalPriceEur)}
                  {isFamilyOrCouple && altaBasePriceEur > 0 ? ' (-10%)' : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={billingDay}
                    onChange={(e) => setBillingDay(Number(e.target.value))}
                    aria-label="Día de cobro mensual"
                    className="min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                  >
                    {[1, 5, 10, 15, 20, 25].map((d) => (
                      <option key={d} value={d}>
                        Cobro día {d}
                      </option>
                    ))}
                  </select>

                  <select
                    value={feeStatus}
                    onChange={(e) => setFeeStatus(e.target.value as FeeStatus)}
                    aria-label="Estado inicial de cuota"
                    className="min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="al-dia">Cuota al día (Registra cobro en Gestión)</option>
                    <option value="pendiente">Cuota pendiente (Sin cobro aún)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="min-h-[46px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#04070D] text-sm font-black flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {creating
                    ? 'Registrando alta...'
                    : `Dar de Alta (${nextMemberCode}${altaFinalPriceEur > 0 && feeStatus === 'al-dia' ? ` · ${formatEur(altaFinalPriceEur)}` : ''})`}
                </button>
              </div>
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
                    onClick={() => setPreviewQrMember(formNotice.createdMember!)}
                    className="min-h-[34px] px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Probar QR ahora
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
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-amber-300" />
                    Socios Registrados ({displayedMembers.length}) · Editar o Eliminar
                  </h3>
                  <p className="text-xs text-slate-400">
                    Números correlativos desde el #1 (José Martínez Cervera = FD-0001). Corrige o
                    borra un socio aquí para darle de alta de nuevo.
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
                          text: `Numeración correlativa aplicada (#1 José Martínez Cervera = FD-0001). Próxima alta: ${formatSequentialMemberCode(res.nextMemberNumber)}.`,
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
                    {renumberingQuick ? 'Ordenando...' : 'Ordenar #1, #2, #3…'}
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={quickMemberSearch}
                  onChange={(e) => setQuickMemberSearch(e.target.value)}
                  placeholder="Buscar socio por nombre, correo o número (ej. 1, FD-0001)..."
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
                  const num =
                    typeof m.memberNumber === 'number' && m.memberNumber >= 1
                      ? m.memberNumber
                      : extractNumberFromMemberCode(m.memberCode);
                  const confirming = confirmQuickDeleteId === m.id;
                  const busy = deletingQuickId === m.id;
                  return (
                    <div
                      key={m.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="min-w-[34px] h-[28px] px-1.5 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-200 font-mono font-black text-xs flex items-center justify-center shrink-0">
                          #{num ?? '—'}
                        </span>
                        <MemberAvatar
                          name={m.name}
                          avatarUrl={m.avatarUrl}
                          size="xs"
                          accent={m.feeStatus === 'pendiente' ? 'gold' : 'emerald'}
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
              <div className="divide-y divide-white/8 border-t border-white/8 max-h-72 overflow-y-auto">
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
        </div>

        {/* Right 5 cols: Lector QR Móvil (Altas + Puntos Tienda/Bar + Fichaje) & Authorized Staff */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[#0D121B] border border-amber-400/35 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/45 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <p className="text-xs font-bold text-amber-300">
                  Lector Dual · Acceso + Puntos Tienda/Bar
                </p>
                <h3 className="text-lg font-bold text-white">Usar un móvil como Lector QR</h3>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Escanea este QR con el móvil de mostrador para{' '}
              <strong className="text-white">probar el QR de cada alta nueva</strong>,{' '}
              <strong className="text-white">fichar empleados</strong> o{' '}
              <strong className="text-amber-200">
                sumar puntos por compras en Tienda, Suplementación o Fit Café
              </strong>
              .
            </p>

            <div className="rounded-xl bg-white p-3.5 flex flex-col items-center">
              <RealQrCode
                value={scannerUrl}
                size={148}
                label="Código QR para abrir el Lector QR Dual en el móvil de mostrador"
              />
              <p className="mt-2 text-[11px] font-mono text-slate-700 break-all text-center">
                {scannerUrl}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenTurnstileScanner}
                className="min-h-[42px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                Abrir Lector aquí
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(scannerUrl, 'scanner')}
                className="min-h-[42px] px-3 rounded-xl bg-[#131B28] hover:border-amber-400 border border-white/12 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'scanner' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-amber-300" />
                    Copiar enlace Lector
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Authorized Google Accounts Card */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-4 space-y-3">
            <button
              type="button"
              onClick={() => setShowStaffAccounts((v) => !v)}
              aria-expanded={showStaffAccounts}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-300" />
                Cuentas Google autorizadas ({authorizedStaff.length})
              </span>
              <span className="text-[11px] text-amber-300 font-semibold">
                {showStaffAccounts ? 'Ocultar' : 'Gestionar'}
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

              return (
                <div
                  key={alert.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${toneClass}`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider ${badgeColor}`}>
                        {alert.category === 'impagos'
                          ? 'Impago'
                          : alert.category === 'riesgo'
                            ? 'Socios en riesgo'
                            : alert.category === 'clases-llenas'
                              ? 'Aforo alto'
                              : alert.category === 'clases-baja-demanda'
                                ? 'Baja demanda (<20%)'
                                : 'Control horario legal'}
                      </span>
                      <span className="text-xs font-mono font-bold text-white/80">
                        {alert.count}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white">{alert.title}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{alert.detail}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigateTab(alert.actionTab)}
                    className="self-start min-h-[34px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{alert.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Scannable QR Preview Modal for New Registration Testing */}
      {previewQrMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pase QR de ${previewQrMember.name}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#0D121B] border border-amber-400/50 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-amber-300">Probar QR de alta nueva</p>
                <h3 className="text-xl font-bold text-white">{previewQrMember.name}</h3>
                <p className="text-xs font-mono text-slate-400">
                  Nº {previewQrMember.memberCode} · {previewQrMember.tier}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewQrMember(null)}
                aria-label="Cerrar ventana QR"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-white p-4 flex flex-col items-center">
              <RealQrCode
                value={buildMemberQrPayload(previewQrMember.id, previewQrMember.memberCode)}
                size={200}
                label={`Pase QR oficial de ${previewQrMember.name}`}
              />
              <p className="mt-2 text-xs font-mono font-bold text-slate-900">
                {previewQrMember.memberCode}
              </p>
            </div>

            <p className="text-xs text-slate-300 text-center">
              Apunta el móvil con el <strong className="text-white">Lector QR</strong> a este
              código para comprobar que el alta funciona al instante.
            </p>
          </div>
        </div>
      )}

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
