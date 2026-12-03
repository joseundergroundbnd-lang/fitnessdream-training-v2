import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Mail,
  Printer,
  Save,
  X,
} from 'lucide-react';
import type { AccountingTransaction, MemberInvoice, PaymentMethod } from '../types/gym';
import type { DirectoryMemberWithSource } from '../utils/memberSync';
import {
  buildNextInvoiceNumber,
  calculateSpanishInvoiceBreakdown,
  formatEur,
  formatTimeHHmm,
  getLocalDateIso,
  isValidEmailAddress,
} from '../utils/accountingLogic';
import {
  buildInvoiceHtmlDocument,
  DEFAULT_ISSUER_ADDRESS,
  DEFAULT_ISSUER_EMAIL,
  DEFAULT_ISSUER_NAME,
  downloadInvoiceDocument,
  printHtmlDocument,
} from '../utils/invoiceTemplate';
import { sendMemberInvoiceEmail } from '../services/gmailAccountingService';

export interface InvoiceDraftSeed {
  member?: DirectoryMemberWithSource | null;
  transaction?: AccountingTransaction | null;
  concept?: string;
  totalEur?: number;
  paymentMethod?: PaymentMethod;
  memberNameFallback?: string;
}

interface InvoiceGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  seed: InvoiceDraftSeed | null;
  existingInvoices: MemberInvoice[];
  defaultIssuerCif?: string;
  issuerEmail?: string;
  loginHintEmail?: string;
  recordedByName: string;
  onSaveInvoice?: (invoice: MemberInvoice) => Promise<{ savedToCloud: boolean; error?: string }>;
  onMarkInvoiceEmailSent?: (
    invoiceId: string,
    recipientEmail: string,
    sentAtIso: string
  ) => Promise<void>;
}

export const InvoiceGeneratorModal: React.FC<InvoiceGeneratorModalProps> = ({
  isOpen,
  onClose,
  seed,
  existingInvoices,
  defaultIssuerCif = '',
  issuerEmail = DEFAULT_ISSUER_EMAIL,
  loginHintEmail,
  recordedByName,
  onSaveInvoice,
  onMarkInvoiceEmailSent,
}) => {
  const todayIso = getLocalDateIso();
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [issuerName, setIssuerName] = useState(DEFAULT_ISSUER_NAME);
  const [issuerCif, setIssuerCif] = useState(defaultIssuerCif);
  const [issuerAddress, setIssuerAddress] = useState(DEFAULT_ISSUER_ADDRESS);
  const [memberName, setMemberName] = useState('');
  const [memberCode, setMemberCode] = useState('');
  const [memberId, setMemberId] = useState<string | undefined>(undefined);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberNif, setMemberNif] = useState('');
  const [memberAddress, setMemberAddress] = useState('');
  const [concept, setConcept] = useState('Cuota Mensual Gimnasio');
  const [totalEurInput, setTotalEurInput] = useState('44');
  const [taxRatePct, setTaxRatePct] = useState(21);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tarjeta');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [savedInvoice, setSavedInvoice] = useState<MemberInvoice | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const nextNum = buildNextInvoiceNumber(
      seed?.transaction?.dateIso || todayIso,
      existingInvoices
    );
    setInvoiceNumber(nextNum);
    setIssuerName(DEFAULT_ISSUER_NAME);
    setIssuerCif(defaultIssuerCif || '');
    setIssuerAddress(DEFAULT_ISSUER_ADDRESS);
    setMemberId(seed?.member?.id || seed?.transaction?.memberId || undefined);
    setMemberName(
      seed?.member?.name ||
        seed?.transaction?.memberName ||
        seed?.memberNameFallback ||
        ''
    );
    setMemberCode(seed?.member?.memberCode || seed?.transaction?.memberCode || '');
    setMemberEmail(seed?.member?.email || '');
    setMemberNif('');
    setMemberAddress('');
    setConcept(seed?.transaction?.concept || seed?.concept || 'Cuota Mensual Gimnasio');
    const initialTotal = seed?.transaction?.finalAmountEur ?? seed?.totalEur ?? 44;
    setTotalEurInput(String(initialTotal));
    setTaxRatePct(21);
    setPaymentMethod(seed?.transaction?.paymentMethod || seed?.paymentMethod || 'tarjeta');
    setNotes(seed?.transaction?.notes || '');
    setSavedInvoice(null);
    setStatusMsg(null);
  }, [isOpen, seed, defaultIssuerCif, existingInvoices, todayIso]);

  const parsedTotal = useMemo(() => {
    const n = Number(String(totalEurInput).replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [totalEurInput]);

  const breakdown = useMemo(
    () => calculateSpanishInvoiceBreakdown(parsedTotal, taxRatePct),
    [parsedTotal, taxRatePct]
  );

  const draftInvoice = useMemo<MemberInvoice>(() => {
    const now = new Date();
    return {
      id: savedInvoice?.id || `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      invoiceNumber: invoiceNumber.trim() || buildNextInvoiceNumber(todayIso, existingInvoices),
      dateIso: seed?.transaction?.dateIso || todayIso,
      timeLabel: seed?.transaction?.timeLabel || formatTimeHHmm(now),
      issuerName: issuerName.trim() || DEFAULT_ISSUER_NAME,
      issuerCif: issuerCif.trim(),
      issuerAddress: issuerAddress.trim() || DEFAULT_ISSUER_ADDRESS,
      issuerEmail: issuerEmail || DEFAULT_ISSUER_EMAIL,
      memberId,
      memberCode: memberCode.trim() || undefined,
      memberName: memberName.trim() || 'Cliente / Socio',
      memberEmail: memberEmail.trim() || undefined,
      memberNif: memberNif.trim() || undefined,
      memberAddress: memberAddress.trim() || undefined,
      concept: concept.trim() || 'Cuota Gimnasio',
      paymentMethod,
      taxRatePct: breakdown.taxRatePct,
      subtotalBaseEur: breakdown.subtotalBaseEur,
      taxAmountEur: breakdown.taxAmountEur,
      totalEur: breakdown.totalEur,
      linkedTransactionId: seed?.transaction?.id,
      linkedReceiptNumber: seed?.transaction?.receiptNumber,
      sentToEmail: savedInvoice?.sentToEmail,
      sentToEmailAtIso: savedInvoice?.sentToEmailAtIso,
      notes: notes.trim() || undefined,
      createdByName: recordedByName,
      createdAtMs: savedInvoice?.createdAtMs || Date.now(),
    };
  }, [
    breakdown,
    concept,
    existingInvoices,
    invoiceNumber,
    issuerAddress,
    issuerCif,
    issuerEmail,
    issuerName,
    memberAddress,
    memberCode,
    memberEmail,
    memberId,
    memberName,
    memberNif,
    notes,
    paymentMethod,
    recordedByName,
    savedInvoice,
    seed?.transaction,
    todayIso,
  ]);

  if (!isOpen) return null;

  const validateDraft = (): string | null => {
    if (!memberName.trim()) return 'Indica el nombre completo del socio o cliente.';
    if (!concept.trim()) return 'Indica el concepto de la factura.';
    if (breakdown.totalEur <= 0) return 'El importe total debe ser mayor que 0 €.';
    return null;
  };

  const handleSaveToProfile = async (alsoSendEmail: boolean) => {
    const err = validateDraft();
    if (err) {
      setStatusMsg({ tone: 'error', text: err });
      return;
    }
    if (alsoSendEmail && !isValidEmailAddress(memberEmail)) {
      setStatusMsg({
        tone: 'error',
        text: 'Introduce un correo electrónico válido del socio para poder enviarla por email.',
      });
      return;
    }

    setIsSaving(true);
    if (alsoSendEmail) setIsSendingEmail(true);
    setStatusMsg(null);

    try {
      const invoiceToPersist: MemberInvoice = {
        ...draftInvoice,
        sentToEmail: alsoSendEmail ? memberEmail.trim() : draftInvoice.sentToEmail,
        sentToEmailAtIso: alsoSendEmail
          ? new Date().toISOString()
          : draftInvoice.sentToEmailAtIso,
      };

      const saveRes = onSaveInvoice
        ? await onSaveInvoice(invoiceToPersist)
        : { savedToCloud: false };
      setSavedInvoice(invoiceToPersist);

      if (alsoSendEmail) {
        await sendMemberInvoiceEmail({
          recipientEmail: memberEmail.trim(),
          invoice: invoiceToPersist,
          loginHintEmail,
        });
        await onMarkInvoiceEmailSent?.(
          invoiceToPersist.id,
          memberEmail.trim(),
          new Date().toISOString()
        );
        setStatusMsg({
          tone: 'success',
          text: `Factura ${invoiceToPersist.invoiceNumber} guardada en el perfil del socio (y en Dirección) y enviada por email a ${memberEmail.trim()}.`,
        });
      } else if (saveRes.savedToCloud) {
        setStatusMsg({
          tone: 'success',
          text: `Factura ${invoiceToPersist.invoiceNumber} guardada en la nube, enviada al perfil del socio y accesible desde Dirección.`,
        });
      } else {
        setStatusMsg({
          tone: 'warning',
          text: `Factura ${invoiceToPersist.invoiceNumber} guardada en el perfil local${
            saveRes.error ? ` (aviso nube: ${saveRes.error})` : '.'
          }`,
        });
      }
    } catch (e) {
      setStatusMsg({
        tone: 'error',
        text: e instanceof Error ? e.message : 'No se pudo completar la emisión de la factura.',
      });
    } finally {
      setIsSaving(false);
      setIsSendingEmail(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Generador de Factura Oficial TPV"
    >
      <div className="w-full max-w-3xl rounded-2xl bg-[#0D121B] border border-amber-400/40 shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#06080D] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              Plantilla Oficial de Factura · FitnessDreams
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-white truncate">
              Emitir Factura {draftInvoice.invoiceNumber}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar generador de factura"
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {statusMsg && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-semibold border flex items-start gap-2 ${
                statusMsg.tone === 'success'
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                  : statusMsg.tone === 'warning'
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Row 1: Issuer CIF (blank by default, editable by Dirección) + Invoice Number */}
          <div className="rounded-xl bg-[#06080D] border border-amber-400/25 p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              1. Datos Fiscales del Emisor (CIF en blanco hasta que Dirección lo rellene)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Empresa emisora</label>
                <input
                  type="text"
                  value={issuerName}
                  onChange={(e) => setIssuerName(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-amber-300 font-semibold mb-1">
                  CIF / NIF Empresa (rellenar por Dirección)
                </label>
                <input
                  type="text"
                  value={issuerCif}
                  onChange={(e) => setIssuerCif(e.target.value)}
                  placeholder="En blanco — escribir CIF aquí..."
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-amber-400/45 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-300"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Nº de Factura</label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs font-mono font-bold text-amber-200 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Dirección fiscal del club</label>
              <input
                type="text"
                value={issuerAddress}
                onChange={(e) => setIssuerAddress(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Row 2: Client / Member info */}
          <div className="rounded-xl bg-[#06080D] border border-white/12 p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
              2. Datos del Socio / Cliente
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Nombre completo *</label>
                <input
                  type="text"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Nombre y apellidos del socio"
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Correo electrónico (para enviar factura)
                </label>
                <input
                  type="email"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="socio@correo.com"
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">DNI / NIF cliente (opcional)</label>
                <input
                  type="text"
                  value={memberNif}
                  onChange={(e) => setMemberNif(e.target.value)}
                  placeholder="Ej. 12345678A"
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Dirección cliente (opcional)</label>
                <input
                  type="text"
                  value={memberAddress}
                  onChange={(e) => setMemberAddress(e.target.value)}
                  placeholder="Calle, ciudad, código postal"
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          {/* Row 3: Concept, Amount & Live Spanish IVA Breakdown */}
          <div className="rounded-xl bg-[#06080D] border border-white/12 p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              3. Concepto, Importe y Desglose de IVA
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Concepto *</label>
                <input
                  type="text"
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Total PVP (€ IVA inc.)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={totalEurInput}
                  onChange={(e) => setTotalEurInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-amber-400/40 text-sm font-mono font-bold text-white focus:outline-none focus:border-amber-300"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Forma de pago</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="tarjeta">Tarjeta bancaria</option>
                  <option value="efectivo">Metálico (Efectivo)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/8">
              <div className="rounded-lg bg-[#0D121B] border border-white/10 p-2.5">
                <p className="text-[10px] uppercase text-slate-400">Base Imponible</p>
                <p className="text-sm font-mono font-bold text-white tabular-nums mt-0.5">
                  {formatEur(breakdown.subtotalBaseEur)}
                </p>
              </div>
              <div className="rounded-lg bg-[#0D121B] border border-white/10 p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] uppercase text-slate-400">IVA</p>
                  <select
                    aria-label="Tipo de IVA"
                    value={taxRatePct}
                    onChange={(e) => setTaxRatePct(Number(e.target.value))}
                    className="bg-transparent text-[10px] font-mono font-bold text-amber-300 focus:outline-none"
                  >
                    <option value={21} className="bg-[#0D121B]">21%</option>
                    <option value={10} className="bg-[#0D121B]">10%</option>
                    <option value={0} className="bg-[#0D121B]">0%</option>
                  </select>
                </div>
                <p className="text-sm font-mono font-bold text-amber-200 tabular-nums mt-0.5">
                  {formatEur(breakdown.taxAmountEur)}
                </p>
              </div>
              <div className="rounded-lg bg-amber-400/12 border border-amber-400/35 p-2.5">
                <p className="text-[10px] uppercase text-amber-300 font-bold">Total Factura</p>
                <p className="text-base font-mono font-black text-white tabular-nums mt-0.5">
                  {formatEur(breakdown.totalEur)}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Observaciones (opcional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej. Correspondiente a cuota mensual o pack familiar"
                className="w-full min-h-[38px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-[#06080D] border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadInvoiceDocument(draftInvoice)}
              className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Descargar
            </button>
            <button
              type="button"
              onClick={() => printHtmlDocument(buildInvoiceHtmlDocument(draftInvoice))}
              className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSaveToProfile(false)}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-xs font-extrabold text-emerald-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSaving && !isSendingEmail ? 'Guardando...' : 'Guardar en Perfil Socio'}
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSaveToProfile(true)}
              className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Mail className="w-4 h-4" />
              {isSendingEmail ? 'Enviando...' : 'Guardar y Enviar por Email'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
