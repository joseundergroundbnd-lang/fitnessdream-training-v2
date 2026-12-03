import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Gift,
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
  LoyaltyReward,
  MemberInvoice,
  MemberProfile,
} from '../types/gym';
import { getDisplayAlias } from '../utils/memberExperience';
import { formatMembershipDisplay } from '../utils/direccionLogic';
import { computeMemberPaymentSummary, formatEur } from '../utils/accountingLogic';
import {
  buildInvoiceHtmlDocument,
  downloadInvoiceDocument,
  downloadReceiptTicketDocument,
  printHtmlDocument,
} from '../utils/invoiceTemplate';

interface MemberProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: MemberProfile;
  paymentHistory?: AccountingTransaction[];
  invoices?: MemberInvoice[];
  onSaveProfile: (updates: {
    name: string;
    alias: string;
    phone: string;
    goal: string;
    avatarUrl: string;
  }) => void | Promise<void>;
  onRedeemReward: (reward: LoyaltyReward) => { success: boolean; message: string };
  onOpenQrPass: () => void;
}

const GOALS = [
  'Hipertrofia y Fuerza',
  'Perder Grasa y Recomposición',
  'Crear Hábito y Constancia',
  'Jiu-Jitsu, Boxeo y Rendimiento',
];

export const MemberProfileModal: React.FC<MemberProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  paymentHistory = [],
  invoices = [],
  onSaveProfile,
  onRedeemReward,
  onOpenQrPass,
}) => {
  const [section, setSection] = useState<'datos' | 'pagos' | 'bonos' | 'puntos'>('datos');
  const [name, setName] = useState(profile.name);
  const [alias, setAlias] = useState(profile.alias || getDisplayAlias(profile.alias, profile.name));
  const [phone, setPhone] = useState(profile.phone);
  const [goal, setGoal] = useState(profile.goal || GOALS[0]);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [rewardNotice, setRewardNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const paymentSummary = useMemo(
    () => computeMemberPaymentSummary(paymentHistory),
    [paymentHistory]
  );

  if (!isOpen) return null;

  const isOverdue = profile.feeStatus === 'pendiente';
  const totalRemainingPackClasses = profile.activityPacks.reduce(
    (acc, p) => acc + Math.max(0, p.totalClasses - p.usedClasses),
    0
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanAlias = alias.trim();
    if (!cleanName) {
      setSaveNotice('Introduce tu nombre para guardar los cambios.');
      return;
    }
    if (!cleanAlias) {
      setSaveNotice('Elige un alias para aparecer en los rankings y retos Gym Bro.');
      return;
    }
    void onSaveProfile({
      name: cleanName,
      alias: cleanAlias,
      phone: phone.trim() || profile.phone,
      goal,
      avatarUrl,
    });
    setSaveNotice(`Perfil actualizado. En rankings y Gym Bro aparecerás como @${cleanAlias}.`);
    window.setTimeout(() => setSaveNotice(null), 3200);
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
                        Cuota pendiente
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Al corriente de pago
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
                    <p className="text-[11px] text-slate-400">Día de cobro</p>
                    <p className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                      Día {profile.billingDay} de cada mes
                    </p>
                    <p className="text-[11px] text-slate-500">Gestionado por Recepción</p>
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

              {/* Editable Personal Info & Public Alias */}
              <form onSubmit={handleSubmitProfile} className="space-y-4">
                <div className="rounded-xl bg-[#06080D] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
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
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[38px] px-3 rounded-lg bg-[#131B28] hover:border-[#00A8FF] border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#33C1FF]" />
                        Cambiar foto
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarUrl(BULL_AVATAR_URL)}
                        className="min-h-[38px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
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

                {saveNotice && (
                  <div
                    role="status"
                    className="rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-3.5 py-2.5 text-xs text-white"
                  >
                    {saveNotice}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="profile-alias" className="block text-xs text-[#33C1FF] font-semibold mb-1.5">
                      Alias público (Rankings y Gym Bro)
                    </label>
                    <input
                      id="profile-alias"
                      type="text"
                      maxLength={24}
                      value={alias}
                      onChange={(e) => setAlias(e.target.value)}
                      placeholder="Ej. ToroAlex"
                      className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-[#00A8FF]/45 px-3.5 text-sm font-semibold text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00A8FF]"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Los demás socios te verán con este nombre en rankings y duelos.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="profile-name" className="block text-xs text-slate-400 mb-1.5">
                      Nombre y apellidos (privado)
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm text-white focus:outline-none focus:border-[#00A8FF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-phone" className="block text-xs text-slate-400 mb-1.5">
                      Teléfono móvil
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm font-mono text-white focus:outline-none focus:border-[#00A8FF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-goal" className="block text-xs text-slate-400 mb-1.5">
                      Objetivo principal
                    </label>
                    <select
                      id="profile-goal"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm text-white focus:outline-none focus:border-[#00A8FF]"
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
                  className="w-full min-h-[46px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Guardar cambios de mi perfil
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
