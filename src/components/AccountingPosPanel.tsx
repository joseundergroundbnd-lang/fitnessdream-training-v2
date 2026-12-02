import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BarChart3,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Coins,
  CreditCard,
  Download,
  FileSpreadsheet,
  History,
  Mail,
  Plus,
  Receipt,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  AccountingSaleCategory,
  AccountingTransaction,
  CashDenominationCounts,
  DailyCashClosure,
  PaymentMethod,
} from '../types/gym';
import type { DirectoryMemberWithSource } from '../utils/memberSync';
import {
  DAY_PASS_PRICE_EUR,
  EMPTY_DENOMINATIONS,
  FIXED_CASH_FLOAT_EUR,
  MEMBERSHIP_PRICE_MONTHLY_EUR,
  MEMBERSHIP_PRICE_QUARTERLY_EUR,
  OFFICIAL_GYM_TARIFFS,
  SALE_CATEGORY_LABELS,
  TORO_MANCUERNAS_AVATAR_URL,
  WEEK_PASS_PRICE_EUR,
  buildCashRegisterHistoryDays,
  buildDailyRevenueChartSeries,
  buildExactDenominationsForAmount,
  buildNextReceiptNumber,
  buildZClosureNumber,
  calculateMembershipQuote,
  computeDailyCashSummary,
  computeDrawerTotalFromDenominations,
  formatEur,
  formatTimeHHmm,
  getLocalDateIso,
  isValidEmailAddress,
  roundEur,
  type CalculatorPlanId,
} from '../utils/accountingLogic';
import {
  buildClosureExcelArtifact,
  downloadClosureExcel,
} from '../utils/accountingExcel';
import { MemberAvatar, MemberPhotoLightbox } from './MemberPhotoTools';
import {
  authorizeGmailSendAccess,
  hasCachedGmailSendToken,
  sendZClosureEmailWithExcel,
} from '../services/gmailAccountingService';

interface AccountingPosPanelProps {
  authUser: User | null;
  isLiveAdmin: boolean;
  directoryMembers: DirectoryMemberWithSource[];
  transactions: AccountingTransaction[];
  closures: DailyCashClosure[];
  cloudClosureIds?: string[];
  emailRecipients: string[];
  onUpdateEmailRecipients: (next: string[]) => void;
  onRecordSale: (
    tx: AccountingTransaction,
    grantGymPass?: { memberId: string; passType: 'pase-dia' | 'pase-semana' }
  ) => Promise<{ savedToCloud: boolean }>;
  onVoidSale: (txId: string, reason: string) => Promise<void>;
  onSaveClosure: (closure: DailyCashClosure) => Promise<{ savedToCloud: boolean }>;
  onMarkClosureEmailSent: (
    closureId: string,
    recipients: string[],
    sentAtIso: string
  ) => Promise<void>;
}

interface PendingEmailConfirmation {
  mode: 'new-closure' | 'resend-closure';
  closure: DailyCashClosure;
  dayTransactions: AccountingTransaction[];
  recipients: string[];
  excelFilename: string;
}

const DENOMINATION_FIELDS: Array<{
  key: keyof CashDenominationCounts;
  label: string;
  unitEur: number;
}> = [
  { key: 'd50', label: '50 €', unitEur: 50 },
  { key: 'd20', label: '20 €', unitEur: 20 },
  { key: 'd10', label: '10 €', unitEur: 10 },
  { key: 'd5', label: '5 €', unitEur: 5 },
  { key: 'd2', label: '2 €', unitEur: 2 },
  { key: 'd1', label: '1 €', unitEur: 1 },
  { key: 'd050', label: '0,50 €', unitEur: 0.5 },
  { key: 'd020', label: '0,20 €', unitEur: 0.2 },
  { key: 'd010', label: '0,10 €', unitEur: 0.1 },
];

export const AccountingPosPanel: React.FC<AccountingPosPanelProps> = ({
  authUser,
  isLiveAdmin,
  directoryMembers,
  transactions,
  closures,
  cloudClosureIds,
  emailRecipients,
  onUpdateEmailRecipients,
  onRecordSale,
  onVoidSale,
  onSaveClosure,
  onMarkClosureEmailSent,
}) => {
  const todayIso = useMemo(() => getLocalDateIso(), []);
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [chartRangeDays, setChartRangeDays] = useState<7 | 14>(7);
  const [expandedHistoryDateIso, setExpandedHistoryDateIso] = useState<string | null>(todayIso);

  // TPV / Cash Register state
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [walkInName, setWalkInName] = useState<string>('');
  const [posConcept, setPosConcept] = useState<string>('Cuota Mensual');
  const [posCategory, setPosCategory] = useState<AccountingSaleCategory>('mensualidad');
  const [posBaseEur, setPosBaseEur] = useState<string>(String(MEMBERSHIP_PRICE_MONTHLY_EUR));
  const [posDiscountPct, setPosDiscountPct] = useState<number>(0);
  const [posDiscountLabel, setPosDiscountLabel] = useState<string>('');
  const [posNotes, setPosNotes] = useState<string>('');
  const [charging, setCharging] = useState(false);
  const [posNotice, setPosNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(
    null
  );

  // Membership & Discount Calculator state
  const [calcPlanId, setCalcPlanId] = useState<CalculatorPlanId>('mensual');
  const [calcPeople, setCalcPeople] = useState<number>(2);
  const [calcFamilyDiscount, setCalcFamilyDiscount] = useState<boolean>(true);
  const [calcExtraPct, setCalcExtraPct] = useState<string>('0');
  const [calcAddonEur, setCalcAddonEur] = useState<string>('0');

  // Cash Drawer Arqueo + Z Closure state
  const [denominations, setDenominations] = useState<CashDenominationCounts>(EMPTY_DENOMINATIONS);
  const [useManualCount, setUseManualCount] = useState<boolean>(false);
  const [manualCountInput, setManualCountInput] = useState<string>('');
  const [closureNotes, setClosureNotes] = useState<string>('');
  const [newRecipientEmail, setNewRecipientEmail] = useState<string>('');
  const [recipientError, setRecipientError] = useState<string | null>(null);
  const [closureStatusNotice, setClosureStatusNotice] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);

  // Mandatory Gmail Send Confirmation Modal
  const [pendingConfirm, setPendingConfirm] = useState<PendingEmailConfirmation | null>(null);
  const [sendingZ, setSendingZ] = useState<boolean>(false);
  const [sendingStep, setSendingStep] = useState<string>('');

  const cloudClosureIdSet = useMemo(() => new Set(cloudClosureIds ?? []), [cloudClosureIds]);
  const historyDays = useMemo(
    () => buildCashRegisterHistoryDays(transactions, closures),
    [closures, transactions]
  );

  const selectedMember = useMemo(
    () => directoryMembers.find((m) => m.id === selectedMemberId) ?? null,
    [directoryMembers, selectedMemberId]
  );

  const [lightboxMember, setLightboxMember] = useState<{
    name: string;
    memberCode?: string;
    subtitle?: string;
    avatarUrl?: string | null;
  } | null>(null);

  const findDirectoryMemberForTx = (tx: AccountingTransaction): DirectoryMemberWithSource | null => {
    const cleanName = tx.memberName.trim().toLowerCase();
    return (
      directoryMembers.find(
        (m) =>
          (tx.memberId && (m.id === tx.memberId || m.uid === tx.memberId)) ||
          (tx.memberCode && m.memberCode === tx.memberCode) ||
          (cleanName && m.name.trim().toLowerCase() === cleanName)
      ) ?? null
    );
  };

  const dayTransactions = useMemo(
    () =>
      transactions
        .filter((t) => t.dateIso === selectedDateIso)
        .sort((a, b) => b.createdAtMs - a.createdAtMs),
    [selectedDateIso, transactions]
  );

  const baseSummary = useMemo(
    () => computeDailyCashSummary(transactions, selectedDateIso, FIXED_CASH_FLOAT_EUR),
    [selectedDateIso, transactions]
  );

  // Sync default cash drawer count to expected amount whenever expected cash changes (unless user already counted manually)
  useEffect(() => {
    setDenominations(buildExactDenominationsForAmount(baseSummary.expectedDrawerCashEur));
    setManualCountInput(baseSummary.expectedDrawerCashEur.toFixed(2));
    setUseManualCount(false);
  }, [baseSummary.expectedDrawerCashEur, selectedDateIso]);

  const countedDrawerEur = useMemo(() => {
    if (useManualCount) {
      const parsed = Number.parseFloat(manualCountInput.replace(',', '.'));
      return Number.isFinite(parsed) && parsed >= 0 ? roundEur(parsed) : 0;
    }
    return computeDrawerTotalFromDenominations(denominations);
  }, [denominations, manualCountInput, useManualCount]);

  const liveSummary = useMemo(
    () =>
      computeDailyCashSummary(
        transactions,
        selectedDateIso,
        FIXED_CASH_FLOAT_EUR,
        countedDrawerEur
      ),
    [countedDrawerEur, selectedDateIso, transactions]
  );

  const chartData = useMemo(
    () => buildDailyRevenueChartSeries(transactions, chartRangeDays),
    [chartRangeDays, transactions]
  );

  const quote = useMemo(
    () =>
      calculateMembershipQuote({
        planId: calcPlanId,
        peopleCount: calcPeople,
        isFamilyOrCouple: calcFamilyDiscount,
        extraDiscountPct: Number.parseFloat(calcExtraPct.replace(',', '.')) || 0,
        extraAddonEur: Number.parseFloat(calcAddonEur.replace(',', '.')) || 0,
      }),
    [calcAddonEur, calcExtraPct, calcFamilyDiscount, calcPeople, calcPlanId]
  );

  const parsedPosBase = useMemo(() => {
    const num = Number.parseFloat(posBaseEur.replace(',', '.'));
    return Number.isFinite(num) && num >= 0 ? roundEur(num) : 0;
  }, [posBaseEur]);

  const posFinalEur = useMemo(() => {
    const discountAmt = roundEur(parsedPosBase * (posDiscountPct / 100));
    return roundEur(Math.max(0, parsedPosBase - discountAmt));
  }, [parsedPosBase, posDiscountPct]);

  const applyPosPreset = (preset: {
    concept: string;
    category: AccountingSaleCategory;
    priceEur: number;
  }) => {
    setPosConcept(preset.concept);
    setPosCategory(preset.category);
    setPosBaseEur(String(preset.priceEur));
    setPosDiscountPct(0);
    setPosDiscountLabel('');
    setPosNotice(null);
  };

  const handleLoadQuoteIntoPos = () => {
    const peopleText = quote.peopleCount > 1 ? ` ×${quote.peopleCount}` : '';
    const discountText =
      quote.appliedDiscountPct > 0 ? ` (${quote.discountLabel})` : '';
    setPosConcept(`${quote.plan.label}${peopleText}${discountText}`);
    setPosCategory(quote.plan.category);
    setPosBaseEur(String(roundEur(quote.subtotalEur + quote.extraAddonEur)));
    setPosDiscountPct(quote.appliedDiscountPct);
    setPosDiscountLabel(quote.appliedDiscountPct > 0 ? quote.discountLabel : '');
    setPosNotice({
      tone: 'ok',
      text: `Presupuesto cargado en el TPV: ${formatEur(quote.totalEur)}. Pulsa Metálico o Tarjeta para cobrar.`,
    });
  };

  const handleChargePos = async (method: PaymentMethod) => {
    if (posFinalEur <= 0) {
      setPosNotice({
        tone: 'err',
        text: 'Introduce un importe mayor que 0,00 € para registrar el cobro.',
      });
      return;
    }

    const memberDisplayName = selectedMember
      ? selectedMember.alias
        ? `${selectedMember.name} (@${selectedMember.alias})`
        : selectedMember.name
      : walkInName.trim() || 'Cliente mostrador';

    const now = new Date();
    const tx: AccountingTransaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      receiptNumber: buildNextReceiptNumber(selectedDateIso, transactions),
      dateIso: selectedDateIso,
      timeLabel: formatTimeHHmm(now),
      memberId: selectedMember?.id,
      memberCode: selectedMember?.memberCode,
      memberName: memberDisplayName,
      concept: posConcept.trim() || 'Cobro TPV',
      category: posCategory,
      paymentMethod: method,
      baseAmountEur: parsedPosBase,
      discountPct: posDiscountPct,
      discountLabel: posDiscountLabel || undefined,
      finalAmountEur: posFinalEur,
      status: 'cobrada',
      source: 'tpv',
      recordedByName: authUser?.displayName || 'Dirección FitnessDreams',
      notes: posNotes.trim() || undefined,
      createdAtMs: now.getTime(),
    };

    const grantGymPass =
      selectedMember && (posCategory === 'pase-dia' || posCategory === 'pase-semana')
        ? { memberId: selectedMember.id, passType: posCategory as 'pase-dia' | 'pase-semana' }
        : undefined;

    setCharging(true);
    setPosNotice(null);
    try {
      const res = await onRecordSale(tx, grantGymPass);
      const tokenNote = grantGymPass
        ? ` · Añadido Bono Toro con Mancuernas (${
            grantGymPass.passType === 'pase-semana' ? '7 fichas' : '1 ficha'
          }) a ${selectedMember?.name}.`
        : '';
      setPosNotice({
        tone: res.savedToCloud ? 'ok' : 'warn',
        text: `Cobro registrado (${tx.receiptNumber}) · ${formatEur(tx.finalAmountEur)} en ${
          method === 'efectivo' ? 'Metálico' : 'Tarjeta'
        } para ${memberDisplayName}.${tokenNote}${
          res.savedToCloud ? ' Guardado en la nube.' : ' Guardado en modo local.'
        }`,
      });
      setWalkInName('');
      setPosNotes('');
    } catch (err) {
      setPosNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'No se pudo registrar el cobro.',
      });
    } finally {
      setCharging(false);
    }
  };

  const buildCurrentDraftClosure = (): DailyCashClosure => {
    const now = new Date();
    const closureNumber = buildZClosureNumber(selectedDateIso, closures);
    return {
      id: `z_${selectedDateIso.replace(/-/g, '')}_${Date.now().toString(36)}`,
      closureNumber,
      dateIso: selectedDateIso,
      closedAtLabel: formatTimeHHmm(now),
      closedAtIso: now.toISOString(),
      closedByName: authUser?.displayName || authUser?.email || 'Dirección FitnessDreams',
      fixedFloatEur: FIXED_CASH_FLOAT_EUR,
      cashSalesEur: liveSummary.cashSalesEur,
      cardSalesEur: liveSummary.cardSalesEur,
      totalSalesEur: liveSummary.totalSalesEur,
      cashCount: liveSummary.cashCount,
      cardCount: liveSummary.cardCount,
      expectedDrawerCashEur: liveSummary.expectedDrawerCashEur,
      countedDrawerCashEur: liveSummary.countedDrawerCashEur,
      varianceEur: liveSummary.varianceEur,
      cashToWithdrawEur: liveSummary.cashToWithdrawEur,
      paidMembersSummary: liveSummary.paidMembersSummary,
      emailRecipients: [...emailRecipients],
      emailSent: false,
      notes: closureNotes.trim() || undefined,
    };
  };

  const handleDownloadCurrentExcel = () => {
    const draft = buildCurrentDraftClosure();
    const artifact = buildClosureExcelArtifact({
      closure: draft,
      dayTransactions,
      allClosures: closures,
    });
    downloadClosureExcel(artifact);
    setClosureStatusNotice({
      tone: 'ok',
      text: `Excel descargado: ${artifact.filename} (3 hojas: Resumen Caja Z, Cobros y Socios e Histórico).`,
    });
  };

  const handleOpenCloseZConfirmModal = () => {
    const draft = buildCurrentDraftClosure();
    const artifact = buildClosureExcelArtifact({
      closure: draft,
      dayTransactions,
      allClosures: closures,
    });
    setPendingConfirm({
      mode: 'new-closure',
      closure: draft,
      dayTransactions,
      recipients: [...emailRecipients],
      excelFilename: artifact.filename,
    });
  };

  const handleOpenResendConfirmModal = (closure: DailyCashClosure) => {
    const txsForDay = transactions.filter((t) => t.dateIso === closure.dateIso);
    const artifact = buildClosureExcelArtifact({
      closure,
      dayTransactions: txsForDay,
      allClosures: closures,
    });
    setPendingConfirm({
      mode: 'resend-closure',
      closure,
      dayTransactions: txsForDay,
      recipients:
        emailRecipients.length > 0 ? [...emailRecipients] : [...closure.emailRecipients],
      excelFilename: artifact.filename,
    });
  };

  const handleConfirmCloseAndSend = async (sendEmail: boolean) => {
    if (!pendingConfirm) return;
    const { closure, dayTransactions: txsForClosure, recipients, mode } = pendingConfirm;

    if (sendEmail && recipients.length === 0) {
      setClosureStatusNotice({
        tone: 'err',
        text: 'Añade al menos un correo destinatario para enviar el Excel por Gmail.',
      });
      setPendingConfirm(null);
      return;
    }

    setSendingZ(true);
    setClosureStatusNotice(null);

    // Step 1: Request Gmail OAuth popup FIRST synchronously within user click gesture
    // (awaiting Firestore first breaks user-gesture activation in Chrome/Safari and stalls popups)
    let preAuthorizedGmailToken: string | undefined;
    let gmailAuthErrorMsg: string | null = null;

    if (sendEmail && !hasCachedGmailSendToken()) {
      setSendingStep('Autorizando ventana de Google Gmail...');
      try {
        preAuthorizedGmailToken = await authorizeGmailSendAccess(authUser?.email ?? undefined);
      } catch (authErr) {
        gmailAuthErrorMsg =
          authErr instanceof Error
            ? authErr.message
            : 'No se pudo autorizar el envío de Gmail.';
      }
    }

    try {
      const artifact = buildClosureExcelArtifact({
        closure,
        dayTransactions: txsForClosure,
        allClosures: closures,
      });

      // Step 2: Always persist the Z closure in Firebase Cloud first (even if Gmail popup was cancelled)
      let savedToCloud = mode === 'resend-closure' ? cloudClosureIdSet.has(closure.id) : false;
      if (mode === 'new-closure') {
        setSendingStep('Guardando Cierre Z en la nube (Firebase)...');
        const saveRes = await onSaveClosure(closure);
        savedToCloud = saveRes.savedToCloud;
      }

      const cloudLabel = savedToCloud
        ? 'Guardado en la nube (Firebase) ✓'
        : 'Guardado localmente en este dispositivo';

      if (sendEmail) {
        if (gmailAuthErrorMsg) {
          downloadClosureExcel(artifact);
          setClosureStatusNotice({
            tone: 'warn',
            text: `Cierre ${closure.closureNumber}: ${cloudLabel} y Excel descargado (${artifact.filename}). No se envió por Gmail: ${gmailAuthErrorMsg}`,
          });
        } else {
          setSendingStep('Enviando Excel (.xlsx) por Gmail...');
          try {
            await sendZClosureEmailWithExcel({
              recipients,
              closure,
              dayTransactions: txsForClosure,
              excelArtifact: artifact,
              loginHintEmail: authUser?.email ?? undefined,
              accessToken: preAuthorizedGmailToken,
            });
            const sentAtIso = new Date().toISOString();
            await onMarkClosureEmailSent(closure.id, recipients, sentAtIso);
            downloadClosureExcel(artifact);
            setClosureStatusNotice({
              tone: 'ok',
              text: `Cierre ${closure.closureNumber}: ${cloudLabel} · Excel descargado y enviado por Gmail a ${recipients.join(', ')}.`,
            });
          } catch (gmailErr) {
            downloadClosureExcel(artifact);
            const reason =
              gmailErr instanceof Error
                ? gmailErr.message
                : 'No se pudo completar el envío por Gmail.';
            setClosureStatusNotice({
              tone: 'warn',
              text: `Cierre ${closure.closureNumber}: ${cloudLabel} y Excel descargado (${artifact.filename}). Gmail falló: ${reason}`,
            });
          }
        }
      } else {
        downloadClosureExcel(artifact);
        setClosureStatusNotice({
          tone: savedToCloud ? 'ok' : 'warn',
          text: `Cierre ${closure.closureNumber}: ${cloudLabel} y Excel descargado (${artifact.filename}).`,
        });
      }

      setExpandedHistoryDateIso(closure.dateIso);
      setPendingConfirm(null);
      setClosureNotes('');
    } catch (err) {
      setClosureStatusNotice({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo guardar el Cierre Z. Revisa tu conexión e inténtalo de nuevo.',
      });
      setPendingConfirm(null);
    } finally {
      setSendingZ(false);
      setSendingStep('');
    }
  };

  const handleAddRecipient = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newRecipientEmail.trim().toLowerCase();
    if (!isValidEmailAddress(clean)) {
      setRecipientError('Escribe un correo válido (ej. socio@gmail.com).');
      return;
    }
    if (emailRecipients.includes(clean)) {
      setRecipientError('Ese correo ya está en la lista de destinatarios.');
      return;
    }
    setRecipientError(null);
    onUpdateEmailRecipients([...emailRecipients, clean]);
    setNewRecipientEmail('');
  };

  const handleRemoveRecipient = (target: string) => {
    onUpdateEmailRecipients(emailRecipients.filter((e) => e !== target));
  };

  return (
    <div className="space-y-6">
      {/* TOP BAR: DATE SELECTOR + CLOUD STATUS + QUICK EXCEL */}
      <div className="rounded-2xl bg-[#0D121B] border border-amber-400/30 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Receipt className="w-4 h-4" />
            Contabilidad, TPV y Caja Registradora · FitnessDreams
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Gestión de Cobros, Cuadre Diario (Z) y Copia en la Nube
          </h2>
          <p className="text-xs text-slate-400">
            Todas las altas, cuotas, bonos Toro y pases diarios se registran aquí automáticamente.
            Fondo fijo diario en caja:{' '}
            <strong className="font-mono tabular-nums text-amber-200">
              {formatEur(FIXED_CASH_FLOAT_EUR)}
            </strong>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="flex items-center gap-2 rounded-xl bg-[#06080D] border border-white/15 px-3 min-h-[42px] text-xs text-slate-300">
            <span>Jornada:</span>
            <input
              type="date"
              value={selectedDateIso}
              onChange={(e) => setSelectedDateIso(e.target.value || todayIso)}
              aria-label="Seleccionar fecha contable"
              className="bg-transparent font-mono font-bold text-white focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={handleDownloadCurrentExcel}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#131B28] hover:border-amber-400 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            Excel Día (.xlsx)
          </button>

          <button
            type="button"
            onClick={handleOpenCloseZConfirmModal}
            className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Cerrar Caja Z
          </button>
        </div>
      </div>

      {/* KPI STRIP: METÁLICO | TARJETA | TOTAL Z | FONDO FIJO 200 € */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#0D121B] border border-emerald-500/35 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
            <span>Metálico ({selectedDateIso === todayIso ? 'Hoy' : selectedDateIso})</span>
            <Banknote className="w-4 h-4 shrink-0" />
          </div>
          <p
            data-testid="kpi-cash-sales"
            className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-white"
          >
            {formatEur(liveSummary.cashSalesEur)}
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            {liveSummary.cashCount} {liveSummary.cashCount === 1 ? 'cobro' : 'cobros'} en efectivo
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border border-sky-500/35 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-sky-300">
            <span>Tarjeta TPV</span>
            <CreditCard className="w-4 h-4 shrink-0" />
          </div>
          <p
            data-testid="kpi-card-sales"
            className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-white"
          >
            {formatEur(liveSummary.cardSalesEur)}
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            {liveSummary.cardCount} {liveSummary.cardCount === 1 ? 'cobro' : 'cobros'} con tarjeta
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border border-amber-400/50 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
            <span>Total Ventas (Caja Z)</span>
            <Sparkles className="w-4 h-4 shrink-0" />
          </div>
          <p
            data-testid="kpi-total-z"
            className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-amber-300"
          >
            {formatEur(liveSummary.totalSalesEur)}
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            Metálico + Tarjeta · {liveSummary.activeCount} tickets
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border border-white/15 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>Fondo Fijo Cambio</span>
            <Coins className="w-4 h-4 text-amber-300 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-white">
            {formatEur(FIXED_CASH_FLOAT_EUR)}
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            Cajón esperado: {formatEur(liveSummary.expectedDrawerCashEur)}
          </p>
        </div>
      </div>

      {/* ROW 2: TPV CAJA REGISTRADORA (7 cols) + CALCULADORA DE CUOTAS Y DESCUENTOS -10% (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* TPV REGISTER */}
        <section
          aria-label="TPV Caja Registradora"
          className="lg:col-span-7 rounded-2xl bg-[#0D121B] border border-amber-400/35 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                TPV · Caja Registradora Rápida
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                Cobrar cuota, pase Toro con Mancuernas o bono
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {isLiveAdmin ? 'Sincronizado en la nube' : 'Modo local'}
            </span>
          </div>

          {/* Preset tactile POS keys */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() =>
                applyPosPreset({
                  concept: 'Cuota Mensual',
                  category: 'mensualidad',
                  priceEur: MEMBERSHIP_PRICE_MONTHLY_EUR,
                })
              }
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                posCategory === 'mensualidad'
                  ? 'bg-amber-400/15 border-amber-400 text-white'
                  : 'bg-[#06080D] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              <p className="text-xs font-bold">Cuota Mensual</p>
              <p className="text-lg font-black font-mono tabular-nums text-amber-300 mt-0.5">
                44,00 €
              </p>
              <p className="text-[11px] text-slate-400">Acceso mes completo</p>
            </button>

            <button
              type="button"
              onClick={() =>
                applyPosPreset({
                  concept: 'Cuota Trimestral (3 meses)',
                  category: 'trimestral',
                  priceEur: MEMBERSHIP_PRICE_QUARTERLY_EUR,
                })
              }
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                posCategory === 'trimestral'
                  ? 'bg-amber-400/15 border-amber-400 text-white'
                  : 'bg-[#06080D] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              <p className="text-xs font-bold">Cuota Trimestral</p>
              <p className="text-lg font-black font-mono tabular-nums text-amber-300 mt-0.5">
                115,00 €
              </p>
              <p className="text-[11px] text-slate-400">3 meses completos</p>
            </button>

            <button
              type="button"
              onClick={() =>
                applyPosPreset({
                  concept: 'Pase 1 Día · 1 ficha Toro con Mancuernas',
                  category: 'pase-dia',
                  priceEur: DAY_PASS_PRICE_EUR,
                })
              }
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                posCategory === 'pase-dia'
                  ? 'bg-amber-400/15 border-amber-400 text-white'
                  : 'bg-[#06080D] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-xs font-bold">Pase 1 Día</p>
                <img
                  src={TORO_MANCUERNAS_AVATAR_URL}
                  alt="Toro con Mancuernas"
                  className="w-6 h-6 rounded-md object-cover border border-amber-400/50"
                />
              </div>
              <p className="text-lg font-black font-mono tabular-nums text-amber-300 mt-0.5">
                10,00 €
              </p>
              <p className="text-[11px] text-slate-400">1 Toro con Mancuernas</p>
            </button>

            <button
              type="button"
              onClick={() =>
                applyPosPreset({
                  concept: 'Pase 1 Semana · 7 fichas Toro con Mancuernas',
                  category: 'pase-semana',
                  priceEur: WEEK_PASS_PRICE_EUR,
                })
              }
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                posCategory === 'pase-semana'
                  ? 'bg-amber-400/15 border-amber-400 text-white'
                  : 'bg-[#06080D] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-xs font-bold">Pase 1 Semana</p>
                <img
                  src={TORO_MANCUERNAS_AVATAR_URL}
                  alt="Toro con Mancuernas"
                  className="w-6 h-6 rounded-md object-cover border border-amber-400/50"
                />
              </div>
              <p className="text-lg font-black font-mono tabular-nums text-amber-300 mt-0.5">
                25,00 €
              </p>
              <p className="text-[11px] text-slate-400">7 Toros con Mancuernas</p>
            </button>

            <button
              type="button"
              onClick={() =>
                applyPosPreset({
                  concept: 'Bono Clases Toro (Jiu-Jitsu / Boxeo / Jumping)',
                  category: 'bono-toro',
                  priceEur: 45,
                })
              }
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                posCategory === 'bono-toro'
                  ? 'bg-amber-400/15 border-amber-400 text-white'
                  : 'bg-[#06080D] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              <p className="text-xs font-bold">Bono Toro Clases</p>
              <p className="text-lg font-black font-mono tabular-nums text-white mt-0.5">
                Editable €
              </p>
              <p className="text-[11px] text-slate-400">BJJ · Boxeo · Jumping</p>
            </button>

            <button
              type="button"
              onClick={() =>
                applyPosPreset({
                  concept: 'Fit Café / Suplementación / Tienda',
                  category: 'fit-cafe-tienda',
                  priceEur: 6,
                })
              }
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                posCategory === 'fit-cafe-tienda'
                  ? 'bg-amber-400/15 border-amber-400 text-white'
                  : 'bg-[#06080D] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              <p className="text-xs font-bold">Fit Café / Tienda</p>
              <p className="text-lg font-black font-mono tabular-nums text-white mt-0.5">
                Editable €
              </p>
              <p className="text-[11px] text-slate-400">Batidos · Merch · Agua</p>
            </button>
          </div>

          {/* Member & Amount details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">Socio registrado</span>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                aria-label="Seleccionar socio para cobrar"
                className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value="">Cliente nuevo / Visitante sin ficha</option>
                {directoryMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.memberCode})
                  </option>
                ))}
              </select>
            </label>

            {selectedMember ? (
              <div className="rounded-xl bg-[#06080D] border border-amber-400/25 px-3 py-2 flex items-center gap-2.5">
                <MemberAvatar
                  name={selectedMember.name}
                  avatarUrl={selectedMember.avatarUrl}
                  size="md"
                  accent="gold"
                  onClick={() =>
                    setLightboxMember({
                      name: selectedMember.name,
                      memberCode: selectedMember.memberCode,
                      subtitle: `${selectedMember.tier} · ${selectedMember.feeStatus === 'al-dia' ? 'Al día' : 'Pendiente'}`,
                      avatarUrl: selectedMember.avatarUrl,
                    })
                  }
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{selectedMember.name}</p>
                  <p className="text-[11px] font-mono text-amber-300 truncate">
                    {selectedMember.memberCode} · {selectedMember.tier}
                  </p>
                </div>
              </div>
            ) : (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">
                  Nombre cliente / visitante
                </span>
                <input
                  type="text"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Ej. Laura Martín (Pase 1 Día)"
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
            )}

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-slate-300">Concepto del ticket</span>
              <input
                type="text"
                value={posConcept}
                onChange={(e) => setPosConcept(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-300">Importe base (€)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={posBaseEur}
                onChange={(e) => setPosBaseEur(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-base font-mono font-bold tabular-nums text-white focus:outline-none focus:border-amber-400"
              />
            </label>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-300">
                Descuento Pareja / Familia
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={posDiscountPct === 10}
                  onClick={() => {
                    if (posDiscountPct === 10) {
                      setPosDiscountPct(0);
                      setPosDiscountLabel('');
                    } else {
                      setPosDiscountPct(10);
                      setPosDiscountLabel('Pareja / Familia -10%');
                    }
                  }}
                  className={`flex-1 min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer ${
                    posDiscountPct === 10
                      ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                      : 'bg-[#06080D] border-white/15 text-slate-300 hover:border-white/30'
                  }`}
                >
                  {posDiscountPct === 10 ? '✓ -10% Pareja/Familia' : 'Aplicar -10%'}
                </button>
                <input
                  type="text"
                  value={posNotes}
                  onChange={(e) => setPosNotes(e.target.value)}
                  placeholder="Nota opcional..."
                  aria-label="Nota del cobro"
                  className="flex-1 min-h-[42px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          {(posCategory === 'pase-dia' || posCategory === 'pase-semana') && (
            <div className="rounded-xl bg-[#06080D] border border-amber-400/35 p-3 flex items-center gap-3">
              <img
                src={TORO_MANCUERNAS_AVATAR_URL}
                alt="Avatar Toro con Mancuernas"
                className="w-11 h-11 rounded-xl object-cover border border-amber-400/60 shrink-0"
              />
              <div className="text-xs">
                <p className="font-bold text-amber-200">
                  Sistema Bono Toro con Mancuernas activo
                </p>
                <p className="text-slate-300">
                  {posCategory === 'pase-semana'
                    ? 'Asigna 7 fichas Toro con Mancuernas. Al pasar el QR en el torno se descuenta 1 ficha automáticamente.'
                    : 'Asigna 1 ficha Toro con Mancuernas. Se descuenta automáticamente al entrar al gimnasio.'}
                </p>
              </div>
            </div>
          )}

          {/* BIG TACTILE CHARGE BUTTONS */}
          <div className="rounded-2xl bg-[#06080D] border border-white/10 p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Total a cobrar ahora
                {posDiscountPct > 0 ? ` (Dto. -${posDiscountPct}%)` : ''}
              </span>
              <span
                data-testid="tpv-final-amount"
                className="text-3xl font-black font-mono tabular-nums text-amber-300"
              >
                {formatEur(posFinalEur)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={charging}
                onClick={() => void handleChargePos('efectivo')}
                className="min-h-[52px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#04070D] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Banknote className="w-5 h-5" />
                Cobrar en Metálico · {formatEur(posFinalEur)}
              </button>
              <button
                type="button"
                disabled={charging}
                onClick={() => void handleChargePos('tarjeta')}
                className="min-h-[52px] px-4 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-[#04070D] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-5 h-5" />
                Cobrar con Tarjeta · {formatEur(posFinalEur)}
              </button>
            </div>
          </div>

          {posNotice && (
            <div
              role={posNotice.tone === 'err' ? 'alert' : 'status'}
              className={`rounded-xl px-4 py-3 border text-xs font-semibold ${
                posNotice.tone === 'err'
                  ? 'bg-rose-950/50 border-rose-500/45 text-rose-100'
                  : posNotice.tone === 'ok'
                    ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                    : 'bg-amber-950/50 border-amber-500/45 text-amber-100'
              }`}
            >
              {posNotice.text}
            </div>
          )}
        </section>

        {/* CALCULADORA DE MEMBRESÍAS Y DESCUENTOS (-10% PAREJA/FAMILIA) */}
        <section
          aria-label="Calculadora de membresías y descuentos"
          className="lg:col-span-5 rounded-2xl bg-[#0D121B] border border-white/15 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Calculator className="w-4 h-4" />
                Calculadora de Cuotas y Descuentos
              </p>
              <h3 className="text-lg font-bold text-white mt-0.5">
                Parejas, Familias (-10%) y Pases
              </h3>
            </div>
          </div>

          {/* Plan Selector */}
          <div className="grid grid-cols-2 gap-2">
            {OFFICIAL_GYM_TARIFFS.map((tariff) => {
              const active = calcPlanId === tariff.id;
              return (
                <button
                  key={tariff.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCalcPlanId(tariff.id)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    active
                      ? 'bg-amber-400/15 border-amber-400 text-white'
                      : 'bg-[#06080D] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <p className="text-xs font-bold truncate">{tariff.label}</p>
                  <p className="text-sm font-black font-mono tabular-nums text-amber-300">
                    {formatEur(tariff.basePriceEur)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Number of People */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-300" />
                Personas (individual, pareja o familia)
              </span>
              <span className="font-mono font-bold text-white">{calcPeople} pers.</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setCalcPeople(n);
                    if (n >= 2) setCalcFamilyDiscount(true);
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-mono font-bold cursor-pointer ${
                    calcPeople === n
                      ? 'bg-amber-400 text-[#04070D]'
                      : 'bg-[#06080D] border border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Discounts */}
          <div className="space-y-2.5">
            <button
              type="button"
              aria-pressed={calcFamilyDiscount}
              onClick={() => setCalcFamilyDiscount((v) => !v)}
              className={`w-full min-h-[42px] px-3.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                calcFamilyDiscount
                  ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                  : 'bg-[#06080D] border-white/12 text-slate-300'
              }`}
            >
              <span>Descuento Pareja / Familia (-10%)</span>
              <span className="font-mono">{calcFamilyDiscount ? 'ACTIVO -10%' : 'OFF'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-400">Dto. adicional (%)</span>
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={calcExtraPct}
                  onChange={(e) => setCalcExtraPct(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg bg-[#06080D] border border-white/12 px-2.5 text-xs font-mono text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-400">Extra bono / matrícula (€)</span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={calcAddonEur}
                  onChange={(e) => setCalcAddonEur(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg bg-[#06080D] border border-white/12 px-2.5 text-xs font-mono text-white"
                />
              </label>
            </div>
          </div>

          {/* Live Breakdown */}
          <div className="rounded-xl bg-[#06080D] border border-amber-400/35 p-4 space-y-2 text-xs">
            <div className="flex justify-between text-slate-300">
              <span>
                Subtotal ({quote.peopleCount} × {formatEur(quote.unitBaseEur)})
              </span>
              <span className="font-mono tabular-nums">{formatEur(quote.subtotalEur)}</span>
            </div>
            {quote.appliedDiscountPct > 0 && (
              <div className="flex justify-between text-emerald-300">
                <span>
                  {quote.discountLabel} (-{quote.appliedDiscountPct}%)
                </span>
                <span className="font-mono tabular-nums">
                  -{formatEur(quote.discountAmountEur)}
                </span>
              </div>
            )}
            {quote.extraAddonEur > 0 && (
              <div className="flex justify-between text-slate-300">
                <span>Extras añadidos</span>
                <span className="font-mono tabular-nums">+{formatEur(quote.extraAddonEur)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-white/10 flex items-baseline justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                  Total calculado
                </p>
                {quote.peopleCount > 1 && (
                  <p className="text-[11px] font-mono text-slate-400">
                    {formatEur(quote.perPersonEur)} / persona
                  </p>
                )}
              </div>
              <span
                data-testid="calculator-total-eur"
                className="text-2xl font-black font-mono tabular-nums text-amber-300"
              >
                {formatEur(quote.totalEur)}
              </span>
            </div>
            {quote.tokensGrantedTotal > 0 && (
              <p className="text-[11px] text-amber-200 pt-1">
                Incluye{' '}
                <strong className="font-mono">{quote.tokensGrantedTotal}</strong> fichas Toro con
                Mancuernas.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleLoadQuoteIntoPos}
            className="w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            Cargar importe en el TPV
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </div>

      {/* ROW 3: GRÁFICAS DE VENTAS POR SEPARADO (METÁLICO, TARJETA) Y TOTAL Z */}
      <section
        aria-label="Gráficas de ventas en metálico, tarjeta y total"
        className="rounded-2xl bg-[#0D121B] border border-white/15 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4" />
              Gráficas Contables · Metálico, Tarjeta y Total Diario
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              Evolución de ingresos ({chartRangeDays} últimos días) · Total{' '}
              <span className="font-mono tabular-nums text-amber-300">
                {formatEur(chartData.periodTotalEur)}
              </span>
            </h3>
          </div>

          <div className="flex items-center gap-1.5 bg-[#06080D] p-1 rounded-xl border border-white/10">
            {([7, 14] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setChartRangeDays(days)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                  chartRangeDays === days
                    ? 'bg-amber-400 text-[#04070D]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {days} días
              </button>
            ))}
          </div>
        </div>

        {/* TWO SEPARATE CHARTS SIDE BY SIDE: METÁLICO vs TARJETA */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Chart A: Metálico */}
          <div className="rounded-xl bg-[#06080D] border border-emerald-500/25 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-300">Ingresos en Metálico</p>
                <p className="text-lg font-black font-mono tabular-nums text-white">
                  {formatEur(chartData.periodCashEur)}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-emerald-300">
                {chartData.cashSharePct}% del total
              </span>
            </div>
            <div className="h-36 flex items-end gap-1.5 pt-5">
              {chartData.days.map((pt) => {
                const heightPct =
                  pt.cashEur > 0 ? Math.max(8, Math.round((pt.cashEur / chartData.maxDayCashEur) * 100)) : 2;
                return (
                  <div key={pt.dateIso} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <span className="text-[10px] font-mono tabular-nums text-emerald-200 truncate">
                      {pt.cashEur > 0 ? `${Math.round(pt.cashEur)}€` : ''}
                    </span>
                    <div className="w-full h-24 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          pt.cashEur > 0 ? 'bg-emerald-400' : 'bg-white/5'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${pt.shortLabel}: ${formatEur(pt.cashEur)} en metálico`}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 truncate">
                      {pt.shortLabel.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chart B: Tarjeta */}
          <div className="rounded-xl bg-[#06080D] border border-sky-500/25 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-sky-300">Ingresos con Tarjeta (TPV)</p>
                <p className="text-lg font-black font-mono tabular-nums text-white">
                  {formatEur(chartData.periodCardEur)}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-sky-300">
                {chartData.cardSharePct}% del total
              </span>
            </div>
            <div className="h-36 flex items-end gap-1.5 pt-5">
              {chartData.days.map((pt) => {
                const heightPct =
                  pt.cardEur > 0 ? Math.max(8, Math.round((pt.cardEur / chartData.maxDayCardEur) * 100)) : 2;
                return (
                  <div key={pt.dateIso} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <span className="text-[10px] font-mono tabular-nums text-sky-200 truncate">
                      {pt.cardEur > 0 ? `${Math.round(pt.cardEur)}€` : ''}
                    </span>
                    <div className="w-full h-24 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          pt.cardEur > 0 ? 'bg-sky-400' : 'bg-white/5'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${pt.shortLabel}: ${formatEur(pt.cardEur)} con tarjeta`}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 truncate">
                      {pt.shortLabel.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* CHART C: TOTAL COMBINED (STACKED CASH + CARD) + CATEGORY BREAKDOWN */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 rounded-xl bg-[#06080D] border border-amber-400/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-amber-300">
                  Total Ventas Combinadas (Caja Z = Metálico + Tarjeta)
                </p>
                <p className="text-xs text-slate-400">
                  Comparativa diaria apilada con el total recaudado cada noche
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                  Metálico
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" />
                  Tarjeta
                </span>
              </div>
            </div>

            <div className="h-44 flex items-end gap-2 pt-5">
              {chartData.days.map((pt) => {
                const totalPct =
                  pt.totalEur > 0
                    ? Math.max(10, Math.round((pt.totalEur / chartData.maxDayTotalEur) * 100))
                    : 2;
                const cashRatio = pt.totalEur > 0 ? (pt.cashEur / pt.totalEur) * 100 : 0;
                const cardRatio = pt.totalEur > 0 ? 100 - cashRatio : 0;
                const isSelected = pt.dateIso === selectedDateIso;

                return (
                  <button
                    key={pt.dateIso}
                    type="button"
                    onClick={() => setSelectedDateIso(pt.dateIso)}
                    className="flex-1 flex flex-col items-center gap-1 min-w-0 cursor-pointer group"
                    title={`${pt.shortLabel}: Total ${formatEur(pt.totalEur)} (Metálico ${formatEur(pt.cashEur)} · Tarjeta ${formatEur(pt.cardEur)})`}
                  >
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums truncate ${
                        isSelected ? 'text-amber-300' : 'text-slate-200'
                      }`}
                    >
                      {pt.totalEur > 0 ? `${Math.round(pt.totalEur)}€` : '0€'}
                    </span>
                    <div className="w-full h-28 flex items-end">
                      <div
                        className={`w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-all ${
                          isSelected ? 'ring-2 ring-amber-400' : 'group-hover:brightness-110'
                        }`}
                        style={{ height: `${totalPct}%` }}
                      >
                        {pt.totalEur > 0 ? (
                          <>
                            <div
                              className="w-full bg-sky-400"
                              style={{ height: `${cardRatio}%` }}
                            />
                            <div
                              className="w-full bg-emerald-400"
                              style={{ height: `${cashRatio}%` }}
                            />
                          </>
                        ) : (
                          <div className="w-full h-full bg-white/5" />
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono truncate ${
                        isSelected ? 'text-amber-300 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {pt.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3">
            <p className="text-xs font-bold text-white">Desglose por concepto ({chartRangeDays}d)</p>
            {chartData.categoryTotals.length === 0 ? (
              <p className="text-xs text-slate-400">Sin cobros en este periodo.</p>
            ) : (
              <div className="space-y-2.5">
                {chartData.categoryTotals.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-slate-300 truncate">{cat.label}</span>
                      <span className="font-mono tabular-nums font-bold text-white shrink-0">
                        {formatEur(cat.amountEur)} ({cat.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${Math.max(4, cat.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ROW 4: ARQUEO DE CAJA (200 € FONDO FIJO) + CIERRE Z + GMAIL + NUBE */}
      <section
        aria-label="Arqueo de caja y Cierre Z nocturno"
        className="rounded-2xl bg-[#0D121B] border-2 border-amber-400/45 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Cierre Z Nocturno · Arqueo, Copia en la Nube y Envío Excel por Gmail
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              Cuadre final de caja dejando {formatEur(FIXED_CASH_FLOAT_EUR)} de cambio fijo
            </h3>
          </div>
          <span
            className={`text-xs font-mono font-bold px-3 py-1.5 rounded-xl border ${
              liveSummary.isBalanced
                ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-300'
                : 'bg-rose-950/50 border-rose-500/45 text-rose-200'
            }`}
          >
            {liveSummary.isBalanced
              ? 'CAJA CUADRADA · 0,00 €'
              : `DESCUADRE: ${liveSummary.varianceEur > 0 ? '+' : ''}${formatEur(liveSummary.varianceEur)}`}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 cols: Physical bill/coin count */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Recuento físico de billetes y monedas en cajón
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUseManualCount(false);
                    setDenominations(
                      buildExactDenominationsForAmount(liveSummary.expectedDrawerCashEur)
                    );
                  }}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#131B28] hover:border-amber-400 border border-white/15 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Cuadrar exacto ({formatEur(liveSummary.expectedDrawerCashEur)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseManualCount((v) => !v);
                    setManualCountInput(countedDrawerEur.toFixed(2));
                  }}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#06080D] border border-white/15 text-[11px] font-semibold text-slate-300 cursor-pointer"
                >
                  {useManualCount ? 'Usar billetes' : 'Importe directo'}
                </button>
              </div>
            </div>

            {useManualCount ? (
              <label className="block rounded-xl bg-[#06080D] border border-white/15 p-4 space-y-1.5">
                <span className="text-xs text-slate-300">
                  Total efectivo contado físicamente en el cajón (€)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={manualCountInput}
                  onChange={(e) => setManualCountInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0D121B] border border-amber-400/50 px-3.5 text-xl font-mono font-black tabular-nums text-white"
                />
              </label>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-3 gap-2">
                {DENOMINATION_FIELDS.map((field) => {
                  const qty = denominations[field.key];
                  return (
                    <div
                      key={field.key}
                      className="rounded-xl bg-[#06080D] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-mono font-bold text-amber-200">
                        {field.label}
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="999"
                        aria-label={`Cantidad de ${field.label}`}
                        value={qty}
                        onChange={(e) => {
                          const nextVal = Math.max(0, Math.min(999, Number.parseInt(e.target.value, 10) || 0));
                          setDenominations((prev) => ({ ...prev, [field.key]: nextVal }));
                        }}
                        className="w-16 min-h-[34px] rounded-lg bg-[#0D121B] border border-white/15 px-2 text-right text-xs font-mono font-bold tabular-nums text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* Recipients editor */}
            <div className="rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-amber-300" />
                  Correos destinatarios del Excel Z ({emailRecipients.length})
                </p>
                <span className="text-[11px] text-slate-400">
                  {hasCachedGmailSendToken() ? 'Gmail autorizado' : 'Autoriza Gmail al enviar'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {emailRecipients.map((email) => (
                  <div
                    key={email}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D121B] border border-white/15 px-2.5 py-1 text-xs font-mono text-amber-200"
                  >
                    <span>{email}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRecipient(email)}
                      aria-label={`Quitar correo ${email}`}
                      className="text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddRecipient} className="flex gap-2">
                <input
                  type="email"
                  value={newRecipientEmail}
                  onChange={(e) => setNewRecipientEmail(e.target.value)}
                  placeholder="Añadir correo de socio/gestoría..."
                  aria-label="Añadir correo destinatario para informe Z"
                  className="flex-1 min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Añadir
                </button>
              </form>
              {recipientError && <p className="text-[11px] text-rose-300">{recipientError}</p>}
            </div>
          </div>

          {/* Right 5 cols: Accounting Z Reconciliation Summary + Action */}
          <div className="lg:col-span-5 rounded-2xl bg-[#06080D] border border-amber-400/35 p-4 sm:p-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Resumen Oficial Cierre Z ({selectedDateIso})
            </p>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Ventas Metálico ({liveSummary.cashCount})</span>
                <span className="font-mono tabular-nums font-bold text-emerald-300">
                  {formatEur(liveSummary.cashSalesEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Ventas Tarjeta ({liveSummary.cardCount})</span>
                <span className="font-mono tabular-nums font-bold text-sky-300">
                  {formatEur(liveSummary.cardSalesEur)}
                </span>
              </div>
              <div className="flex justify-between text-white font-bold pt-2 border-t border-white/10 text-sm">
                <span>TOTAL VENTAS DEL DÍA (Z)</span>
                <span className="font-mono tabular-nums text-amber-300">
                  {formatEur(liveSummary.totalSalesEur)}
                </span>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="flex justify-between text-slate-300">
                  <span>Fondo fijo cambio (siempre queda)</span>
                  <span className="font-mono tabular-nums text-white">
                    {formatEur(FIXED_CASH_FLOAT_EUR)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Efectivo esperado (200 € + Metálico)</span>
                  <span className="font-mono tabular-nums text-white">
                    {formatEur(liveSummary.expectedDrawerCashEur)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Efectivo contado (Arqueo)</span>
                  <span className="font-mono tabular-nums font-bold text-white">
                    {formatEur(liveSummary.countedDrawerCashEur)}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-slate-300">Descuadre</span>
                  <span
                    className={`font-mono tabular-nums ${
                      liveSummary.isBalanced ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {liveSummary.varianceEur > 0 ? '+' : ''}
                    {formatEur(liveSummary.varianceEur)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-amber-400/12 border border-amber-400/40 p-3 flex items-center justify-between mt-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                    Efectivo a retirar hoy
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Quedan {formatEur(FIXED_CASH_FLOAT_EUR)} exactos para mañana
                  </p>
                </div>
                <span
                  data-testid="z-cash-withdraw"
                  className="text-xl font-black font-mono tabular-nums text-amber-300"
                >
                  {formatEur(liveSummary.cashToWithdrawEur)}
                </span>
              </div>
            </div>

            <input
              type="text"
              value={closureNotes}
              onChange={(e) => setClosureNotes(e.target.value)}
              placeholder="Notas del cierre nocturno (opcional)..."
              aria-label="Notas del cierre Z"
              className="w-full min-h-[38px] rounded-xl bg-[#0D121B] border border-white/15 px-3 text-xs text-white placeholder:text-slate-500"
            />

            <button
              type="button"
              onClick={handleOpenCloseZConfirmModal}
              className="w-full min-h-[48px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Cerrar Caja Z · Guardar Nube y Enviar Excel
            </button>
          </div>
        </div>

        {closureStatusNotice && (
          <div
            role={closureStatusNotice.tone === 'err' ? 'alert' : 'status'}
            className={`rounded-xl px-4 py-3 border text-xs font-semibold flex items-center gap-2 ${
              closureStatusNotice.tone === 'err'
                ? 'bg-rose-950/50 border-rose-500/45 text-rose-100'
                : closureStatusNotice.tone === 'ok'
                  ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                  : 'bg-amber-950/50 border-amber-500/45 text-amber-100'
            }`}
          >
            {closureStatusNotice.tone === 'err' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{closureStatusNotice.text}</span>
          </div>
        )}
      </section>

      {/* ROW 5: HISTORIAL INTERACTIVO DE CAJAS POR DÍA (CON DESGLOSE DE PAGOS Y SOCIOS) */}
      <section
        aria-label="Historial completo de cajas y cierres Z"
        className="rounded-2xl bg-[#0D121B] border border-amber-400/30 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <History className="w-5 h-5 text-amber-300" />
              Historial de Cajas y Cierres Z (Nube)
            </h3>
            <p className="text-xs text-slate-400">
              Pincha cualquier día para desplegar todos los pagos, ver qué socio abonó cada cobro,
              comprobar si está respaldado en Firebase, descargar Excel o enviar por Gmail.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {historyDays.length} {historyDays.length === 1 ? 'jornada' : 'jornadas'} ·{' '}
              {closures.length} {closures.length === 1 ? 'cierre Z' : 'cierres Z'}
            </span>
          </div>
        </div>

        {historyDays.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border-t border-white/8">
            Todavía no hay jornadas ni Cierres Z registrados. Al registrar tu primer cobro o cerrar
            la caja aparecerán aquí por fecha.
          </p>
        ) : (
          <div className="space-y-2.5 border-t border-white/8 pt-3">
            {historyDays.map((day) => {
              const isExpanded = expandedHistoryDateIso === day.dateIso;
              const isInCloud = day.closure ? cloudClosureIdSet.has(day.closure.id) : false;

              return (
                <div
                  key={day.dateIso}
                  className={`rounded-xl border transition-colors overflow-hidden ${
                    isExpanded
                      ? 'bg-[#06080D] border-amber-400/50'
                      : 'bg-[#06080D]/80 border-white/10 hover:border-white/25'
                  }`}
                >
                  {/* Clickable Day Summary Row */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedHistoryDateIso((prev) =>
                        prev === day.dateIso ? null : day.dateIso
                      )
                    }
                    aria-expanded={isExpanded}
                    className="w-full p-3.5 sm:p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-amber-400/12 border border-amber-400/30 flex items-center justify-center shrink-0">
                        <CalendarDays className="w-4 h-4 text-amber-300" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-bold font-mono text-white">
                            {day.dateIso}
                          </span>
                          {day.closure ? (
                            <span className="text-xs font-mono font-bold text-amber-300">
                              {day.closure.closureNumber} · Cerrada {day.closure.closedAtLabel}
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-sky-300">
                              Caja abierta (sin Cierre Z)
                            </span>
                          )}
                          {day.closure && (
                            <span
                              className={`text-[11px] font-semibold ${
                                isInCloud ? 'text-emerald-400' : 'text-amber-200'
                              }`}
                            >
                              · {isInCloud ? 'En la nube ✓' : 'Guardada local'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">
                          {day.activeCount} {day.activeCount === 1 ? 'pago' : 'pagos'} · Metálico{' '}
                          <span className="font-mono text-emerald-300">
                            {formatEur(day.cashSalesEur)}
                          </span>{' '}
                          · Tarjeta{' '}
                          <span className="font-mono text-sky-300">
                            {formatEur(day.cardSalesEur)}
                          </span>
                          {day.closure && (
                            <>
                              {' '}
                              ·{' '}
                              <span
                                className={day.isBalanced ? 'text-emerald-300' : 'text-rose-300'}
                              >
                                {day.isBalanced
                                  ? 'Cuadrada'
                                  : `Descuadre ${formatEur(day.closure.varianceEur)}`}
                              </span>
                            </>
                          )}
                          {day.closure?.emailSent && (
                            <span className="text-emerald-300"> · Gmail enviado ✓</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-12 sm:pl-0">
                      <div className="text-left sm:text-right">
                        <p className="text-base font-black font-mono tabular-nums text-white">
                          {formatEur(day.totalSalesEur)}
                        </p>
                        <p className="text-[11px] text-amber-300/90 font-semibold">
                          {isExpanded ? 'Ocultar desglose' : 'Ver pagos y socios'}
                        </p>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-amber-300 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </div>
                  </button>

                  {/* Expanded Day Breakdown */}
                  {isExpanded && (
                    <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-white/10 space-y-4">
                      {/* Day Closure Metrics + Quick Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0D121B] border border-white/10 p-3">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                          {day.closure ? (
                            <>
                              <span>
                                Fondo fijo:{' '}
                                <strong className="font-mono text-white">
                                  {formatEur(day.closure.fixedFloatEur)}
                                </strong>
                              </span>
                              <span>
                                Retirado:{' '}
                                <strong className="font-mono text-emerald-300">
                                  {formatEur(day.closure.cashToWithdrawEur)}
                                </strong>
                              </span>
                              <span>
                                Cerrado por:{' '}
                                <strong className="text-white">{day.closure.closedByName}</strong>
                              </span>
                            </>
                          ) : (
                            <span>
                              Jornada abierta · Fondo fijo{' '}
                              <strong className="font-mono text-white">
                                {formatEur(FIXED_CASH_FLOAT_EUR)}
                              </strong>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedDateIso(day.dateIso)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#06080D] hover:border-amber-400 border border-white/15 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            Abrir jornada arriba
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const closureForExcel: DailyCashClosure = day.closure ?? {
                                id: `preview_${day.dateIso}`,
                                closureNumber: buildZClosureNumber(day.dateIso, closures),
                                dateIso: day.dateIso,
                                closedAtLabel: formatTimeHHmm(),
                                closedAtIso: new Date().toISOString(),
                                closedByName: authUser?.displayName || 'Dirección FitnessDreams',
                                fixedFloatEur: FIXED_CASH_FLOAT_EUR,
                                cashSalesEur: day.cashSalesEur,
                                cardSalesEur: day.cardSalesEur,
                                totalSalesEur: day.totalSalesEur,
                                cashCount: day.cashCount,
                                cardCount: day.cardCount,
                                expectedDrawerCashEur: roundEur(
                                  FIXED_CASH_FLOAT_EUR + day.cashSalesEur
                                ),
                                countedDrawerCashEur: roundEur(
                                  FIXED_CASH_FLOAT_EUR + day.cashSalesEur
                                ),
                                varianceEur: 0,
                                cashToWithdrawEur: day.cashSalesEur,
                                paidMembersSummary: day.transactions
                                  .filter((t) => t.status === 'cobrada')
                                  .map(
                                    (t) =>
                                      `${t.timeLabel} · ${t.memberName} · ${t.concept} · ${formatEur(
                                        t.finalAmountEur
                                      )}`
                                  ),
                                emailRecipients: [...emailRecipients],
                                emailSent: false,
                              };
                              const art = buildClosureExcelArtifact({
                                closure: closureForExcel,
                                dayTransactions: day.transactions,
                                allClosures: closures,
                              });
                              downloadClosureExcel(art);
                            }}
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#06080D] hover:border-emerald-400 border border-white/15 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-emerald-400" />
                            Excel (.xlsx)
                          </button>
                          {day.closure && (
                            <button
                              type="button"
                              onClick={() => handleOpenResendConfirmModal(day.closure!)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              {day.closure.emailSent ? 'Reenviar Gmail' : 'Enviar Gmail'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Full Per-Payment Breakdown Including Which Member Paid */}
                      {day.transactions.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-white/10 text-[11px] text-slate-400">
                                <th className="py-2 pr-3 font-semibold">Hora / Ticket</th>
                                <th className="py-2 px-3 font-semibold">Socio</th>
                                <th className="py-2 px-3 font-semibold">Concepto</th>
                                <th className="py-2 px-3 font-semibold">Método</th>
                                <th className="py-2 px-3 font-semibold">Estado</th>
                                <th className="py-2 pl-3 font-semibold text-right">Importe</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/8 text-xs">
                              {day.transactions.map((tx) => {
                                const voided = tx.status === 'anulada';
                                return (
                                  <tr key={tx.id} className={voided ? 'opacity-50 line-through' : ''}>
                                    <td className="py-2.5 pr-3 whitespace-nowrap">
                                      <p className="font-mono font-bold text-white">{tx.timeLabel}</p>
                                      <p className="text-[10px] font-mono text-slate-400">
                                        {tx.receiptNumber}
                                      </p>
                                    </td>
                                    <td className="py-2.5 px-3">
                                      {(() => {
                                        const matched = findDirectoryMemberForTx(tx);
                                        return (
                                          <div className="flex items-center gap-2 min-w-0">
                                            <MemberAvatar
                                              name={tx.memberName}
                                              avatarUrl={matched?.avatarUrl}
                                              size="xs"
                                              accent="gold"
                                              onClick={() =>
                                                setLightboxMember({
                                                  name: matched?.name || tx.memberName,
                                                  memberCode: matched?.memberCode || tx.memberCode,
                                                  subtitle: matched?.tier || tx.concept,
                                                  avatarUrl: matched?.avatarUrl,
                                                })
                                              }
                                            />
                                            <div className="min-w-0">
                                              <p className="font-semibold text-white truncate">
                                                {tx.memberName}
                                              </p>
                                              {tx.memberCode && (
                                                <p className="text-[10px] font-mono text-amber-300">
                                                  {tx.memberCode}
                                                </p>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })()}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-300">
                                      <p>{tx.concept}</p>
                                      <p className="text-[10px] text-slate-500">
                                        {tx.source.toUpperCase()}
                                        {tx.discountPct > 0 ? ` · Dto -${tx.discountPct}%` : ''}
                                      </p>
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <span
                                        className={`font-bold ${
                                          tx.paymentMethod === 'efectivo'
                                            ? 'text-emerald-300'
                                            : 'text-sky-300'
                                        }`}
                                      >
                                        {tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <span
                                        className={`text-[11px] font-semibold ${
                                          voided ? 'text-rose-400' : 'text-emerald-400'
                                        }`}
                                      >
                                        {voided ? 'Anulada' : 'Cobrada'}
                                      </span>
                                    </td>
                                    <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                                      {formatEur(tx.finalAmountEur)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : day.closure && day.closure.paidMembersSummary.length > 0 ? (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-slate-400">
                            Resumen de socios guardado en el Cierre Z:
                          </p>
                          <ul className="space-y-1 text-xs text-slate-200 font-mono">
                            {day.closure.paidMembersSummary.map((line, i) => (
                              <li
                                key={`${day.dateIso}-summary-${i}`}
                                className="rounded-lg bg-[#0D121B] px-3 py-1.5 border border-white/8"
                              >
                                {line}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 py-2">
                          Sin pagos individuales registrados en esta jornada.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ROW 6: DIARIO DE COBROS DE LA JORNADA ACTIVA */}
      <section
        aria-label="Diario de socios que han abonado en la jornada seleccionada"
        className="rounded-2xl bg-[#0D121B] border border-white/15 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-white">
              Socios y Cobros de la Jornada Seleccionada ({selectedDateIso})
            </h3>
            <p className="text-xs text-slate-400">
              Sincronizado con Altas, Renovaciones, Bonos Toro y TPV · Puedes anular tickets
              erróneos aquí
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-amber-300">
            {liveSummary.activeCount} cobros · {formatEur(liveSummary.totalSalesEur)}
          </span>
        </div>

        {dayTransactions.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border-t border-white/8">
            No hay cobros registrados en la jornada {selectedDateIso}.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-white/8">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-slate-400">
                  <th className="py-2.5 pr-3 font-semibold">Hora / Ticket</th>
                  <th className="py-2.5 px-3 font-semibold">Socio / Concepto</th>
                  <th className="py-2.5 px-3 font-semibold">Pago</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Importe</th>
                  <th className="py-2.5 pl-2 font-semibold text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-xs">
                {dayTransactions.map((tx) => {
                  const voided = tx.status === 'anulada';
                  return (
                    <tr key={tx.id} className={voided ? 'opacity-45 line-through' : ''}>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <p className="font-mono font-bold text-white">{tx.timeLabel}</p>
                        <p className="text-[10px] font-mono text-slate-400">{tx.receiptNumber}</p>
                      </td>
                      <td className="py-2.5 px-3 min-w-[200px]">
                        {(() => {
                          const matched = findDirectoryMemberForTx(tx);
                          return (
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MemberAvatar
                                name={tx.memberName}
                                avatarUrl={matched?.avatarUrl}
                                size="xs"
                                accent="gold"
                                onClick={() =>
                                  setLightboxMember({
                                    name: matched?.name || tx.memberName,
                                    memberCode: matched?.memberCode || tx.memberCode,
                                    subtitle: matched?.tier || tx.concept,
                                    avatarUrl: matched?.avatarUrl,
                                  })
                                }
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-white truncate">
                                  {tx.memberName}{' '}
                                  {tx.memberCode && (
                                    <span className="font-mono text-[11px] text-amber-300">
                                      · {tx.memberCode}
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {tx.concept} · {tx.source.toUpperCase()}
                                  {tx.discountPct > 0 ? ` · -${tx.discountPct}%` : ''}
                                </p>
                              </div>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            tx.paymentMethod === 'efectivo' ? 'text-emerald-300' : 'text-sky-300'
                          }`}
                        >
                          {tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                        {formatEur(tx.finalAmountEur)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        {!voided && (
                          <button
                            type="button"
                            onClick={() => void onVoidSale(tx.id, 'Anulado desde TPV Gestión')}
                            title="Anular cobro"
                            aria-label={`Anular cobro ${tx.receiptNumber}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MANDATORY CONFIRMATION DIALOG BEFORE SENDING EMAIL VIA GMAIL */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar Cierre Z y envío de informe Excel por Gmail"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#0D121B] border-2 border-amber-400/55 p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Confirmación de Cierre Z y Envío Gmail
                </p>
                <h3 className="text-xl font-bold text-white mt-0.5">
                  {pendingConfirm.closure.closureNumber} · {pendingConfirm.closure.dateIso}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingConfirm(null);
                  setSendingZ(false);
                  setSendingStep('');
                }}
                aria-label="Cancelar cierre Z"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#06080D] border border-white/10 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Ventas Día (Z)</span>
                <span className="font-mono font-black tabular-nums text-amber-300 text-sm">
                  {formatEur(pendingConfirm.closure.totalSalesEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Metálico / Tarjeta</span>
                <span className="font-mono tabular-nums">
                  {formatEur(pendingConfirm.closure.cashSalesEur)} /{' '}
                  {formatEur(pendingConfirm.closure.cardSalesEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Fondo fijo que queda en caja</span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {formatEur(pendingConfirm.closure.fixedFloatEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Efectivo a retirar hoy</span>
                <span className="font-mono tabular-nums font-bold text-emerald-300">
                  {formatEur(pendingConfirm.closure.cashToWithdrawEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Archivo Excel adjunto</span>
                <span className="font-mono text-amber-200 truncate max-w-[230px]">
                  {pendingConfirm.excelFilename}
                </span>
              </div>
              <div className="pt-2 border-t border-white/10">
                <p className="text-slate-400 mb-1.5">Se enviará por Gmail a:</p>
                {pendingConfirm.recipients.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {pendingConfirm.recipients.map((email) => (
                      <span
                        key={email}
                        className="px-2 py-0.5 rounded-md bg-white/8 border border-white/10 font-mono text-[11px] text-white"
                      >
                        {email}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="font-mono text-slate-400">Sin destinatarios configurados</p>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={sendingZ || pendingConfirm.recipients.length === 0}
                onClick={() => void handleConfirmCloseAndSend(true)}
                className="w-full min-h-[46px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#04070D] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {sendingZ
                  ? sendingStep || 'Procesando Cierre Z y Gmail...'
                  : 'Confirmar, Guardar en la Nube y Enviar Gmail'}
              </button>

              {pendingConfirm.mode === 'new-closure' && (
                <button
                  type="button"
                  disabled={sendingZ}
                  onClick={() => void handleConfirmCloseAndSend(false)}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-[#131B28] hover:border-amber-400 disabled:opacity-50 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Cloud className="w-4 h-4 text-emerald-400" />
                  Solo Guardar en la Nube y Descargar Excel (sin correo)
                </button>
              )}

              {sendingZ && (
                <p className="text-[11px] text-center text-slate-400">
                  Si tu navegador pregunta por ventanas emergentes de Google, pulsa «Permitir». El
                  Cierre Z siempre se guarda en la nube aunque canceles el correo.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <MemberPhotoLightbox
        isOpen={Boolean(lightboxMember)}
        name={lightboxMember?.name ?? ''}
        memberCode={lightboxMember?.memberCode}
        subtitle={lightboxMember?.subtitle}
        avatarUrl={lightboxMember?.avatarUrl}
        onClose={() => setLightboxMember(null)}
      />
    </div>
  );
};
