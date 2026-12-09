import type {
  AccountingSaleCategory,
  AccountingTransaction,
  ActivityPack,
  CashDenominationCounts,
  ClassDiscipline,
  DailyCashClosure,
  FeeStatus,
  MemberInvoice,
  MemberProfile,
  MembershipTier,
  PaymentMethod,
} from '../types/gym';
import {
  computeDefaultPaidUntilDateIso,
  getTodayLocalDateIso,
  isMembershipExpiredByDate,
  isValidIsoDate,
  resolveEffectiveFeeStatus,
} from './gymLogic';

export const FIXED_CASH_FLOAT_EUR = 100;
export const MEMBERSHIP_PRICE_MONTHLY_EUR = 45;
export const MEMBERSHIP_PRICE_QUARTERLY_EUR = 115;
export const MEMBERSHIP_PRICE_SEMIANNUAL_EUR = 205;
export const MEMBERSHIP_PRICE_ANNUAL_EUR = 350;
export const MEMBERSHIP_PRICE_JIUJITSU_EUR = 45;
export const MEMBERSHIP_PRICE_BOXEO_EUR = 45;
export const MEMBERSHIP_PRICE_PREMIUM_EUR = 75;
export const DAY_PASS_PRICE_EUR = 10;
export const WEEK_PASS_PRICE_EUR = 25;
export const FAMILY_COUPLE_DISCOUNT_PCT = 10;
export const RETIREE_DISCOUNT_PCT = 10;
export const SECURITY_FORCES_DISCOUNT_PCT = 20;

export const TORO_MANCUERNAS_AVATAR_URL =
  '/src/assets/images/toro_avatar_mancuernas_1796163008018.jpg';

export type CalculatorPlanId =
  | 'mensual'
  | 'trimestral'
  | 'semestral'
  | 'anual'
  | 'jiu-jitsu'
  | 'boxeo'
  | 'premium'
  | 'pase-dia'
  | 'pase-semana';

export interface CalculatorPlanSpec {
  id: CalculatorPlanId;
  tier: MembershipTier;
  category: AccountingSaleCategory;
  label: string;
  shortLabel: string;
  basePriceEur: number;
  detail: string;
  toroMancuernasTokens: number;
}

export const OFFICIAL_GYM_TARIFFS: CalculatorPlanSpec[] = [
  {
    id: 'mensual',
    tier: 'Normal',
    category: 'mensualidad',
    label: 'Gym Mensual',
    shortLabel: 'Mensual',
    basePriceEur: MEMBERSHIP_PRICE_MONTHLY_EUR,
    detail: 'Acceso completo mensual · Sala Telju y Cardio',
    toroMancuernasTokens: 0,
  },
  {
    id: 'trimestral',
    tier: 'Trimestral',
    category: 'trimestral',
    label: 'Gym Trimestral',
    shortLabel: 'Trimestral (3 meses)',
    basePriceEur: MEMBERSHIP_PRICE_QUARTERLY_EUR,
    detail: '3 meses completos (ahorro frente a mensual)',
    toroMancuernasTokens: 0,
  },
  {
    id: 'semestral',
    tier: 'Semestral',
    category: 'semestral',
    label: 'Gym Semestral',
    shortLabel: 'Semestral (6 meses)',
    basePriceEur: MEMBERSHIP_PRICE_SEMIANNUAL_EUR,
    detail: '6 meses completos de gimnasio',
    toroMancuernasTokens: 0,
  },
  {
    id: 'anual',
    tier: 'Anual',
    category: 'anual',
    label: 'Gym Anual',
    shortLabel: 'Anual (12 meses)',
    basePriceEur: MEMBERSHIP_PRICE_ANNUAL_EUR,
    detail: '12 meses completos de gimnasio',
    toroMancuernasTokens: 0,
  },
  {
    id: 'jiu-jitsu',
    tier: 'Jiu-Jitsu',
    category: 'jiu-jitsu',
    label: 'Cuota Mensual Jiu-Jitsu',
    shortLabel: 'Jiu-Jitsu',
    basePriceEur: MEMBERSHIP_PRICE_JIUJITSU_EUR,
    detail: 'Mensualidad de Jiu-Jitsu · Toro con Kimono',
    toroMancuernasTokens: 0,
  },
  {
    id: 'boxeo',
    tier: 'Boxeo',
    category: 'boxeo',
    label: 'Cuota Mensual Boxeo',
    shortLabel: 'Boxeo',
    basePriceEur: MEMBERSHIP_PRICE_BOXEO_EUR,
    detail: 'Mensualidad de Boxeo · Toro con Guantes',
    toroMancuernasTokens: 0,
  },
  {
    id: 'premium',
    tier: 'Premium',
    category: 'premium',
    label: 'Membresía PREMIUM',
    shortLabel: 'Premium (Gym + 1 act.)',
    basePriceEur: MEMBERSHIP_PRICE_PREMIUM_EUR,
    detail: 'Gimnasio + 1 actividad a elegir (Jiu-Jitsu o Boxeo)',
    toroMancuernasTokens: 0,
  },
  {
    id: 'pase-dia',
    tier: 'Pase 1 Día',
    category: 'pase-dia',
    label: 'Pase 1 Día',
    shortLabel: '1 Día (1 Toro)',
    basePriceEur: DAY_PASS_PRICE_EUR,
    detail: '1 acceso Toro con Mancuernas (se descuenta al entrar)',
    toroMancuernasTokens: 1,
  },
  {
    id: 'pase-semana',
    tier: 'Pase 1 Semana',
    category: 'pase-semana',
    label: 'Pase 1 Semana',
    shortLabel: '1 Semana (7 Toros)',
    basePriceEur: WEEK_PASS_PRICE_EUR,
    detail: '7 accesos Toro con Mancuernas (1 token por entrada)',
    toroMancuernasTokens: 7,
  },
];

export function roundEur(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatEur(amount: number): string {
  const safe = roundEur(amount);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe).toFixed(2).replace('.', ',');
  return `${sign}${abs} €`;
}

export function getLocalDateIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimeHHmm(date: Date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function buildGymAccessToroPack(passType: 'pase-dia' | 'pase-semana'): ActivityPack {
  if (passType === 'pase-semana') {
    return {
      discipline: 'Acceso Sala',
      packName: 'Bono Toro con Mancuernas (1 Semana · 7 accesos)',
      totalClasses: 7,
      usedClasses: 0,
      avatarUrl: TORO_MANCUERNAS_AVATAR_URL,
    };
  }
  return {
    discipline: 'Acceso Sala',
    packName: 'Bono Toro con Mancuernas (1 Día · 1 acceso)',
    totalClasses: 1,
    usedClasses: 0,
    avatarUrl: TORO_MANCUERNAS_AVATAR_URL,
  };
}

export function mergeOrAddGymAccessToroPack(
  existingPacks: ActivityPack[],
  passType: 'pase-dia' | 'pase-semana'
): ActivityPack[] {
  const granted = buildGymAccessToroPack(passType);
  const idx = existingPacks.findIndex((p) => p.discipline === 'Acceso Sala');
  if (idx < 0) {
    return [...existingPacks, granted];
  }
  const current = existingPacks[idx];
  const remaining = Math.max(0, current.totalClasses - current.usedClasses);
  const nextTotal = Math.min(50, remaining + granted.totalClasses);
  const nextPack: ActivityPack = {
    discipline: 'Acceso Sala',
    packName: `Bono Toro con Mancuernas (${nextTotal} ${nextTotal === 1 ? 'acceso' : 'accesos'})`,
    totalClasses: nextTotal,
    usedClasses: 0,
    avatarUrl: TORO_MANCUERNAS_AVATAR_URL,
  };
  return existingPacks.map((p, i) => (i === idx ? nextPack : p));
}

export interface MemberSaleMembershipUpdate {
  memberId: string;
  tier?: MembershipTier;
  monthlyFee?: number;
  billingDay?: number;
  paidUntilDateIso?: string;
  addToroPacks?: Array<{
    discipline: 'Jiu-Jitsu' | 'Boxeo' | 'Jumping Fitness';
    totalClasses: number;
    packTitle: string;
    avatarUrl: string;
  }>;
  activateFeeStatus?: boolean;
}

export function mergeOrAddToroClassPacks(
  existingPacks: ActivityPack[],
  additions: NonNullable<MemberSaleMembershipUpdate['addToroPacks']>
): ActivityPack[] {
  if (!additions.length) return existingPacks;
  const next = [...existingPacks];
  for (const add of additions) {
    const safeAdd = Math.max(1, Math.min(50, Math.round(add.totalClasses)));
    const idx = next.findIndex((p) => p.discipline === add.discipline);
    if (idx >= 0) {
      const current = next[idx];
      const nextTotal = Math.min(50, current.totalClasses + safeAdd);
      next[idx] = {
        ...current,
        totalClasses: nextTotal,
        packName: `${add.packTitle} (${nextTotal} clases)`,
      };
    } else {
      next.push({
        discipline: add.discipline,
        packName: `${add.packTitle} (${safeAdd} clases)`,
        totalClasses: safeAdd,
        usedClasses: 0,
        avatarUrl: add.avatarUrl,
      });
    }
  }
  return next.slice(0, 6);
}

export function consumeGymAccessToroToken(packs: ActivityPack[]): {
  updated: ActivityPack[];
  hasGymPass: boolean;
  consumed: boolean;
  remaining: number;
} {
  const target = packs.find((p) => p.discipline === 'Acceso Sala');
  if (!target) {
    return { updated: packs, hasGymPass: false, consumed: false, remaining: 0 };
  }
  const currentRemaining = Math.max(0, target.totalClasses - target.usedClasses);
  if (currentRemaining <= 0) {
    return { updated: packs, hasGymPass: true, consumed: false, remaining: 0 };
  }
  const nextUsed = Math.min(target.totalClasses, target.usedClasses + 1);
  const remaining = Math.max(0, target.totalClasses - nextUsed);
  const updated = packs.map((p) =>
    p.discipline === 'Acceso Sala' ? { ...p, usedClasses: nextUsed } : p
  );
  return { updated, hasGymPass: true, consumed: true, remaining };
}

export interface MembershipQuoteInput {
  planId: CalculatorPlanId;
  peopleCount: number;
  isFamilyOrCouple: boolean;
  extraDiscountPct?: number;
  extraAddonEur?: number;
}

export interface MembershipQuoteResult {
  plan: CalculatorPlanSpec;
  peopleCount: number;
  unitBaseEur: number;
  subtotalEur: number;
  appliedDiscountPct: number;
  discountLabel: string;
  discountAmountEur: number;
  extraAddonEur: number;
  totalEur: number;
  perPersonEur: number;
  tokensGrantedTotal: number;
}

export function calculateMembershipQuote(input: MembershipQuoteInput): MembershipQuoteResult {
  const plan =
    OFFICIAL_GYM_TARIFFS.find((p) => p.id === input.planId) ?? OFFICIAL_GYM_TARIFFS[0];
  const peopleCount = Math.max(1, Math.min(20, Math.round(input.peopleCount || 1)));
  const familyPct = input.isFamilyOrCouple ? FAMILY_COUPLE_DISCOUNT_PCT : 0;
  const manualPct = Math.max(0, Math.min(50, Number(input.extraDiscountPct) || 0));
  const appliedDiscountPct = Math.min(50, roundEur(familyPct + manualPct));
  const extraAddonEur = Math.max(0, roundEur(Number(input.extraAddonEur) || 0));

  const unitBaseEur = plan.basePriceEur;
  const subtotalEur = roundEur(unitBaseEur * peopleCount);
  const discountAmountEur = roundEur(subtotalEur * (appliedDiscountPct / 100));
  const totalEur = roundEur(Math.max(0, subtotalEur - discountAmountEur) + extraAddonEur);
  const perPersonEur = roundEur(totalEur / peopleCount);

  const labelParts: string[] = [];
  if (input.isFamilyOrCouple) labelParts.push('Pareja / Familia -10%');
  if (manualPct > 0) labelParts.push(`Extra -${manualPct}%`);

  return {
    plan,
    peopleCount,
    unitBaseEur,
    subtotalEur,
    appliedDiscountPct,
    discountLabel: labelParts.length > 0 ? labelParts.join(' + ') : 'Sin descuento',
    discountAmountEur,
    extraAddonEur,
    totalEur,
    perPersonEur,
    tokensGrantedTotal: plan.toroMancuernasTokens * peopleCount,
  };
}

export const EMPTY_DENOMINATIONS: CashDenominationCounts = {
  d50: 0,
  d20: 0,
  d10: 0,
  d5: 0,
  d2: 0,
  d1: 0,
  d050: 0,
  d020: 0,
  d010: 0,
};

export function computeDrawerTotalFromDenominations(counts: CashDenominationCounts): number {
  const total =
    (counts.d50 || 0) * 50 +
    (counts.d20 || 0) * 20 +
    (counts.d10 || 0) * 10 +
    (counts.d5 || 0) * 5 +
    (counts.d2 || 0) * 2 +
    (counts.d1 || 0) * 1 +
    (counts.d050 || 0) * 0.5 +
    (counts.d020 || 0) * 0.2 +
    (counts.d010 || 0) * 0.1;
  return roundEur(Math.max(0, total));
}

export function buildExactDenominationsForAmount(targetEur: number): CashDenominationCounts {
  let cents = Math.max(0, Math.round(targetEur * 100));
  const take = (unitCents: number) => {
    const qty = Math.floor(cents / unitCents);
    cents -= qty * unitCents;
    return qty;
  };
  return {
    d50: take(5000),
    d20: take(2000),
    d10: take(1000),
    d5: take(500),
    d2: take(200),
    d1: take(100),
    d050: take(50),
    d020: take(20),
    d010: take(10),
  };
}

export interface DailyCashSummary {
  dateIso: string;
  fixedFloatEur: number;
  cashSalesEur: number;
  cardSalesEur: number;
  totalSalesEur: number;
  cashCount: number;
  cardCount: number;
  activeCount: number;
  voidedCount: number;
  expectedDrawerCashEur: number;
  countedDrawerCashEur: number;
  varianceEur: number;
  isBalanced: boolean;
  cashToWithdrawEur: number;
  byCategory: Record<AccountingSaleCategory, number>;
  paidMembersSummary: string[];
}

export function computeDailyCashSummary(
  transactions: AccountingTransaction[],
  dateIso: string,
  fixedFloatEur: number = FIXED_CASH_FLOAT_EUR,
  countedDrawerCashEur?: number,
  shiftStartMs?: number
): DailyCashSummary {
  const dayAll = transactions.filter(
    (t) =>
      t.dateIso === dateIso &&
      (typeof shiftStartMs !== 'number' || shiftStartMs <= 0 || t.createdAtMs >= shiftStartMs)
  );
  const active = dayAll.filter((t) => t.status === 'cobrada');
  const voidedCount = dayAll.length - active.length;

  let cashSalesEur = 0;
  let cardSalesEur = 0;
  let cashCount = 0;
  let cardCount = 0;

  const byCategory: Record<AccountingSaleCategory, number> = {
    mensualidad: 0,
    trimestral: 0,
    semestral: 0,
    anual: 0,
    'jiu-jitsu': 0,
    boxeo: 0,
    premium: 0,
    'pase-dia': 0,
    'pase-semana': 0,
    'bono-toro': 0,
    'fit-cafe-tienda': 0,
    taquilla: 0,
    otro: 0,
  };

  for (const tx of active) {
    const amt = roundEur(tx.finalAmountEur);
    if (tx.paymentMethod === 'efectivo') {
      cashSalesEur = roundEur(cashSalesEur + amt);
      cashCount += 1;
    } else {
      cardSalesEur = roundEur(cardSalesEur + amt);
      cardCount += 1;
    }
    byCategory[tx.category] = roundEur((byCategory[tx.category] ?? 0) + amt);
  }

  const totalSalesEur = roundEur(cashSalesEur + cardSalesEur);
  const expectedDrawerCashEur = roundEur(fixedFloatEur + cashSalesEur);
  const effectiveCounted =
    typeof countedDrawerCashEur === 'number' && Number.isFinite(countedDrawerCashEur)
      ? roundEur(countedDrawerCashEur)
      : expectedDrawerCashEur;
  const varianceEur = roundEur(effectiveCounted - expectedDrawerCashEur);
  const isBalanced = Math.abs(varianceEur) < 0.005;
  const cashToWithdrawEur = roundEur(Math.max(0, effectiveCounted - fixedFloatEur));

  const paidMembersSummary = active.slice(0, 150).map((tx) => {
    const methodLabel = tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta';
    const codePart = tx.memberCode ? ` (${tx.memberCode})` : '';
    return `${tx.timeLabel} · ${tx.memberName}${codePart} · ${tx.concept} · ${formatEur(tx.finalAmountEur)} [${methodLabel}]`;
  });

  return {
    dateIso,
    fixedFloatEur: roundEur(fixedFloatEur),
    cashSalesEur,
    cardSalesEur,
    totalSalesEur,
    cashCount,
    cardCount,
    activeCount: active.length,
    voidedCount,
    expectedDrawerCashEur,
    countedDrawerCashEur: effectiveCounted,
    varianceEur,
    isBalanced,
    cashToWithdrawEur,
    byCategory,
    paidMembersSummary,
  };
}

export interface DailyChartPoint {
  dateIso: string;
  shortLabel: string;
  cashEur: number;
  cardEur: number;
  totalEur: number;
  count: number;
}

export interface RevenueChartDataset {
  days: DailyChartPoint[];
  periodCashEur: number;
  periodCardEur: number;
  periodTotalEur: number;
  cashSharePct: number;
  cardSharePct: number;
  maxDayTotalEur: number;
  maxDayCashEur: number;
  maxDayCardEur: number;
  categoryTotals: Array<{
    category: AccountingSaleCategory;
    label: string;
    amountEur: number;
    pct: number;
  }>;
}

export const SALE_CATEGORY_LABELS: Record<AccountingSaleCategory, string> = {
  mensualidad: 'Gym Mensual (45 €)',
  trimestral: 'Gym Trimestral (115 €)',
  semestral: 'Gym Semestral (205 €)',
  anual: 'Gym Anual (350 €)',
  'jiu-jitsu': 'Jiu-Jitsu Mensual (45 €)',
  boxeo: 'Boxeo Mensual (45 €)',
  premium: 'Membresía PREMIUM (75 €)',
  'pase-dia': 'Pases 1 Día (10 €)',
  'pase-semana': 'Pases 1 Semana (25 €)',
  'bono-toro': 'Bonos Clases Toro',
  'fit-cafe-tienda': 'Fit Café y Tienda',
  taquilla: 'Taquillas (1–50)',
  otro: 'Otros cobros',
};

const SHORT_WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function buildDailyRevenueChartSeries(
  transactions: AccountingTransaction[],
  numDays: number = 7,
  referenceDate: Date = new Date()
): RevenueChartDataset {
  const safeDays = Math.max(3, Math.min(31, Math.round(numDays)));
  const dayDates: Array<{ dateIso: string; shortLabel: string }> = [];
  const base = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const iso = getLocalDateIso(d);
    const wd = SHORT_WEEKDAYS[d.getDay()];
    const dayNum = String(d.getDate()).padStart(2, '0');
    dayDates.push({ dateIso: iso, shortLabel: `${wd} ${dayNum}` });
  }

  const daySet = new Set(dayDates.map((d) => d.dateIso));
  const map = new Map<string, DailyChartPoint>();
  for (const d of dayDates) {
    map.set(d.dateIso, {
      dateIso: d.dateIso,
      shortLabel: d.shortLabel,
      cashEur: 0,
      cardEur: 0,
      totalEur: 0,
      count: 0,
    });
  }

  const catTotals: Record<AccountingSaleCategory, number> = {
    mensualidad: 0,
    trimestral: 0,
    semestral: 0,
    anual: 0,
    'jiu-jitsu': 0,
    boxeo: 0,
    premium: 0,
    'pase-dia': 0,
    'pase-semana': 0,
    'bono-toro': 0,
    'fit-cafe-tienda': 0,
    taquilla: 0,
    otro: 0,
  };

  let periodCashEur = 0;
  let periodCardEur = 0;

  for (const tx of transactions) {
    if (tx.status !== 'cobrada') continue;
    if (!daySet.has(tx.dateIso)) continue;
    const entry = map.get(tx.dateIso);
    if (!entry) continue;
    const amt = roundEur(tx.finalAmountEur);
    if (tx.paymentMethod === 'efectivo') {
      entry.cashEur = roundEur(entry.cashEur + amt);
      periodCashEur = roundEur(periodCashEur + amt);
    } else {
      entry.cardEur = roundEur(entry.cardEur + amt);
      periodCardEur = roundEur(periodCardEur + amt);
    }
    entry.totalEur = roundEur(entry.cashEur + entry.cardEur);
    entry.count += 1;
    catTotals[tx.category] = roundEur((catTotals[tx.category] ?? 0) + amt);
  }

  const days = dayDates.map((d) => map.get(d.dateIso)!);
  const periodTotalEur = roundEur(periodCashEur + periodCardEur);
  const cashSharePct = periodTotalEur > 0 ? Math.round((periodCashEur / periodTotalEur) * 100) : 0;
  const cardSharePct = periodTotalEur > 0 ? 100 - cashSharePct : 0;

  const maxDayTotalEur = Math.max(50, ...days.map((d) => d.totalEur));
  const maxDayCashEur = Math.max(50, ...days.map((d) => d.cashEur));
  const maxDayCardEur = Math.max(50, ...days.map((d) => d.cardEur));

  const categoryTotals = (Object.keys(SALE_CATEGORY_LABELS) as AccountingSaleCategory[])
    .map((category) => ({
      category,
      label: SALE_CATEGORY_LABELS[category],
      amountEur: catTotals[category],
      pct: periodTotalEur > 0 ? Math.round((catTotals[category] / periodTotalEur) * 100) : 0,
    }))
    .filter((c) => c.amountEur > 0)
    .sort((a, b) => b.amountEur - a.amountEur);

  return {
    days,
    periodCashEur,
    periodCardEur,
    periodTotalEur,
    cashSharePct,
    cardSharePct,
    maxDayTotalEur,
    maxDayCashEur,
    maxDayCardEur,
    categoryTotals,
  };
}

export function buildZClosureNumber(dateIso: string, existingClosures: DailyCashClosure[]): string {
  const compact = dateIso.replace(/-/g, '');
  const sameDayCount = existingClosures.filter((c) => c.dateIso === dateIso).length;
  return `Z-${compact}-${String(sameDayCount + 1).padStart(2, '0')}`;
}

export function buildNextReceiptNumber(dateIso: string, existingTransactions: AccountingTransaction[]): string {
  const compact = dateIso.replace(/-/g, '').slice(2);
  const sameDayCount = existingTransactions.filter((t) => t.dateIso === dateIso).length;
  return `FD-${compact}-${String(sameDayCount + 1).padStart(3, '0')}`;
}

export function getTierBasePriceEur(tier: MembershipTier): number {
  switch (tier) {
    case 'Trimestral':
      return MEMBERSHIP_PRICE_QUARTERLY_EUR;
    case 'Semestral':
      return MEMBERSHIP_PRICE_SEMIANNUAL_EUR;
    case 'Anual':
      return MEMBERSHIP_PRICE_ANNUAL_EUR;
    case 'Jiu-Jitsu':
      return MEMBERSHIP_PRICE_JIUJITSU_EUR;
    case 'Boxeo':
      return MEMBERSHIP_PRICE_BOXEO_EUR;
    case 'Premium':
      return MEMBERSHIP_PRICE_PREMIUM_EUR;
    case 'Pase 1 Día':
      return DAY_PASS_PRICE_EUR;
    case 'Pase 1 Semana':
      return WEEK_PASS_PRICE_EUR;
    case 'Solo Bonos':
      return 0;
    case 'Normal':
    case 'Socio Fundador':
    case 'Socio Club':
    default:
      return MEMBERSHIP_PRICE_MONTHLY_EUR;
  }
}

export function mapTierToSaleCategory(tier: MembershipTier): AccountingSaleCategory {
  switch (tier) {
    case 'Trimestral':
      return 'trimestral';
    case 'Semestral':
      return 'semestral';
    case 'Anual':
      return 'anual';
    case 'Jiu-Jitsu':
      return 'jiu-jitsu';
    case 'Boxeo':
      return 'boxeo';
    case 'Premium':
      return 'premium';
    case 'Pase 1 Día':
      return 'pase-dia';
    case 'Pase 1 Semana':
      return 'pase-semana';
    case 'Solo Bonos':
      return 'bono-toro';
    default:
      return 'mensualidad';
  }
}

export function createSeedAccountingTransactions(referenceDate: Date = new Date()): AccountingTransaction[] {
  const makeDateIso = (daysAgo: number) => {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - daysAgo
    );
    return getLocalDateIso(d);
  };

  const today = makeDateIso(0);
  const d1 = makeDateIso(1);
  const d2 = makeDateIso(2);
  const d3 = makeDateIso(3);
  const d4 = makeDateIso(4);
  const d5 = makeDateIso(5);
  const baseMs = referenceDate.getTime();

  const rows: Array<
    Omit<AccountingTransaction, 'id' | 'receiptNumber' | 'status' | 'recordedByName' | 'createdAtMs'> & {
      offsetHours: number;
    }
  > = [
    // Today
    {
      dateIso: today,
      timeLabel: '08:45',
      memberId: 'demo_alex',
      memberCode: 'FD-0042',
      memberName: 'Alex Navarro (@ToroAlex)',
      concept: 'Renovación Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'tarjeta',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      source: 'renovacion',
      offsetHours: 4,
    },
    {
      dateIso: today,
      timeLabel: '10:15',
      memberId: 'demo_marta',
      memberCode: 'FD-0058',
      memberName: 'Marta & Carlos Soler',
      concept: 'Cuota Mensual ×2 (Pareja -10%)',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 88,
      discountPct: 10,
      discountLabel: 'Pareja / Familia -10%',
      finalAmountEur: 79.2,
      source: 'alta',
      offsetHours: 3,
    },
    {
      dateIso: today,
      timeLabel: '11:30',
      memberCode: 'FD-0074',
      memberName: 'David Serrano',
      concept: 'Cuota Trimestral (3 meses)',
      category: 'trimestral',
      paymentMethod: 'tarjeta',
      baseAmountEur: 115,
      discountPct: 0,
      finalAmountEur: 115,
      source: 'alta',
      offsetHours: 2,
    },
    {
      dateIso: today,
      timeLabel: '12:20',
      memberCode: 'FD-0075',
      memberName: 'Liam Walker (Turista)',
      concept: 'Pase 1 Semana · 7 fichas Toro con Mancuernas',
      category: 'pase-semana',
      paymentMethod: 'efectivo',
      baseAmountEur: 25,
      discountPct: 0,
      finalAmountEur: 25,
      source: 'tpv',
      offsetHours: 1,
    },
    {
      dateIso: today,
      timeLabel: '13:05',
      memberCode: 'FD-0076',
      memberName: 'Elena Ruiz',
      concept: 'Pase 1 Día · 1 ficha Toro con Mancuernas',
      category: 'pase-dia',
      paymentMethod: 'efectivo',
      baseAmountEur: 10,
      discountPct: 0,
      finalAmountEur: 10,
      source: 'tpv',
      offsetHours: 0.5,
    },
    // Previous 5 days for rich charts
    {
      dateIso: d1,
      timeLabel: '10:00',
      memberCode: 'FD-0061',
      memberName: 'Sergio Benítez',
      concept: 'Cuota Trimestral (3 meses)',
      category: 'trimestral',
      paymentMethod: 'tarjeta',
      baseAmountEur: 115,
      discountPct: 0,
      finalAmountEur: 115,
      source: 'alta',
      offsetHours: 24,
    },
    {
      dateIso: d1,
      timeLabel: '17:40',
      memberCode: 'FD-0062',
      memberName: 'Laura & Iván Pérez',
      concept: 'Cuota Trimestral ×2 (Pareja -10%)',
      category: 'trimestral',
      paymentMethod: 'tarjeta',
      baseAmountEur: 230,
      discountPct: 10,
      discountLabel: 'Pareja / Familia -10%',
      finalAmountEur: 207,
      source: 'alta',
      offsetHours: 26,
    },
    {
      dateIso: d1,
      timeLabel: '19:15',
      memberCode: 'FD-0063',
      memberName: 'Óscar Molina',
      concept: 'Cuota Mensual + Bono Toro Boxeo',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 84,
      discountPct: 0,
      finalAmountEur: 84,
      source: 'alta',
      offsetHours: 27,
    },
    {
      dateIso: d2,
      timeLabel: '09:30',
      memberCode: 'FD-0055',
      memberName: 'Nuria Campos',
      concept: 'Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      source: 'renovacion',
      offsetHours: 48,
    },
    {
      dateIso: d2,
      timeLabel: '12:00',
      memberCode: 'FD-0056',
      memberName: 'Tomás Vidal',
      concept: 'Cuota Trimestral',
      category: 'trimestral',
      paymentMethod: 'tarjeta',
      baseAmountEur: 115,
      discountPct: 0,
      finalAmountEur: 115,
      source: 'alta',
      offsetHours: 50,
    },
    {
      dateIso: d2,
      timeLabel: '18:20',
      memberCode: 'FD-0057',
      memberName: 'Sonia Delgado',
      concept: 'Pase 1 Semana · Toro con Mancuernas',
      category: 'pase-semana',
      paymentMethod: 'efectivo',
      baseAmountEur: 25,
      discountPct: 0,
      finalAmountEur: 25,
      source: 'tpv',
      offsetHours: 52,
    },
    {
      dateIso: d3,
      timeLabel: '11:10',
      memberCode: 'FD-0051',
      memberName: 'Pablo Martín',
      concept: 'Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'tarjeta',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      source: 'renovacion',
      offsetHours: 72,
    },
    {
      dateIso: d3,
      timeLabel: '16:45',
      memberCode: 'FD-0052',
      memberName: 'Familia Gómez (×3)',
      concept: 'Cuota Mensual ×3 (Familia -10%)',
      category: 'mensualidad',
      paymentMethod: 'tarjeta',
      baseAmountEur: 132,
      discountPct: 10,
      discountLabel: 'Pareja / Familia -10%',
      finalAmountEur: 118.8,
      source: 'alta',
      offsetHours: 74,
    },
    {
      dateIso: d3,
      timeLabel: '19:00',
      memberCode: 'FD-0053',
      memberName: 'Kevin Torres',
      concept: 'Bono Toro Jiu-Jitsu (8 clases)',
      category: 'bono-toro',
      paymentMethod: 'efectivo',
      baseAmountEur: 55,
      discountPct: 0,
      finalAmountEur: 55,
      source: 'bono',
      offsetHours: 76,
    },
    {
      dateIso: d4,
      timeLabel: '10:30',
      memberCode: 'FD-0048',
      memberName: 'Raúl Expósito',
      concept: 'Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      source: 'renovacion',
      offsetHours: 96,
    },
    {
      dateIso: d4,
      timeLabel: '17:00',
      memberCode: 'FD-0049',
      memberName: 'Clara Jiménez',
      concept: 'Cuota Trimestral',
      category: 'trimestral',
      paymentMethod: 'tarjeta',
      baseAmountEur: 115,
      discountPct: 0,
      finalAmountEur: 115,
      source: 'alta',
      offsetHours: 98,
    },
    {
      dateIso: d5,
      timeLabel: '09:15',
      memberCode: 'FD-0045',
      memberName: 'Andrés Ibáñez',
      concept: 'Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'tarjeta',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      source: 'renovacion',
      offsetHours: 120,
    },
    {
      dateIso: d5,
      timeLabel: '18:30',
      memberCode: 'FD-0046',
      memberName: 'Marcos Llorente',
      concept: 'Pase 1 Día ×2 + Fit Café',
      category: 'pase-dia',
      paymentMethod: 'efectivo',
      baseAmountEur: 28,
      discountPct: 0,
      finalAmountEur: 28,
      source: 'tpv',
      offsetHours: 122,
    },
  ];

  return rows.map((row, idx) => ({
    id: `seed_tx_${idx + 1}`,
    receiptNumber: `FD-${row.dateIso.replace(/-/g, '').slice(2)}-${String(idx + 1).padStart(3, '0')}`,
    dateIso: row.dateIso,
    timeLabel: row.timeLabel,
    memberId: row.memberId,
    memberCode: row.memberCode,
    memberName: row.memberName,
    concept: row.concept,
    category: row.category,
    paymentMethod: row.paymentMethod,
    baseAmountEur: row.baseAmountEur,
    discountPct: row.discountPct,
    discountLabel: row.discountLabel,
    finalAmountEur: row.finalAmountEur,
    status: 'cobrada',
    source: row.source,
    recordedByName: 'Dirección FitnessDreams',
    createdAtMs: baseMs - Math.round(row.offsetHours * 3600000),
  }));
}

export function isValidEmailAddress(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

export interface CashRegisterHistoryDay {
  dateIso: string;
  closure?: DailyCashClosure;
  closuresCount: number;
  transactions: AccountingTransaction[];
  cashSalesEur: number;
  cardSalesEur: number;
  totalSalesEur: number;
  cashCount: number;
  cardCount: number;
  activeCount: number;
  voidedCount: number;
  isClosed: boolean;
  isBalanced: boolean;
}

export function buildCashRegisterHistoryDays(
  transactions: AccountingTransaction[],
  closures: DailyCashClosure[]
): CashRegisterHistoryDay[] {
  const dateSet = new Set<string>();
  for (const tx of transactions) {
    if (tx.dateIso) dateSet.add(tx.dateIso);
  }
  for (const c of closures) {
    if (c.dateIso) dateSet.add(c.dateIso);
  }

  const sortedDates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));

  return sortedDates.map((dateIso) => {
    const dayTransactions = transactions
      .filter((t) => t.dateIso === dateIso)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);

    const dayClosures = closures
      .filter((c) => c.dateIso === dateIso)
      .sort((a, b) => b.closedAtIso.localeCompare(a.closedAtIso));

    const latestClosure = dayClosures[0];
    const summary = computeDailyCashSummary(
      dayTransactions,
      dateIso,
      latestClosure?.fixedFloatEur ?? FIXED_CASH_FLOAT_EUR,
      latestClosure?.countedDrawerCashEur
    );

    const useClosureFallbackTotals = dayTransactions.length === 0 && Boolean(latestClosure);
    const cashSalesEur = useClosureFallbackTotals
      ? latestClosure!.cashSalesEur
      : summary.cashSalesEur;
    const cardSalesEur = useClosureFallbackTotals
      ? latestClosure!.cardSalesEur
      : summary.cardSalesEur;
    const totalSalesEur = useClosureFallbackTotals
      ? latestClosure!.totalSalesEur
      : summary.totalSalesEur;
    const cashCount = useClosureFallbackTotals ? latestClosure!.cashCount : summary.cashCount;
    const cardCount = useClosureFallbackTotals ? latestClosure!.cardCount : summary.cardCount;
    const activeCount = useClosureFallbackTotals ? cashCount + cardCount : summary.activeCount;
    const isBalanced = latestClosure
      ? Math.abs(latestClosure.varianceEur) < 0.005
      : summary.isBalanced;

    return {
      dateIso,
      closure: latestClosure,
      closuresCount: dayClosures.length,
      transactions: dayTransactions,
      cashSalesEur,
      cardSalesEur,
      totalSalesEur,
      cashCount,
      cardCount,
      activeCount,
      voidedCount: summary.voidedCount,
      isClosed: Boolean(latestClosure),
      isBalanced,
    };
  });
}

export function normalizeIdentityText(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s*\(@[^)]+\)\s*/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeComparableMemberCode(raw?: string | null): string {
  const cleaned = (raw ?? '').trim().toUpperCase().replace(/^#/, '');
  if (!cleaned) return '';
  const digitsOnly = cleaned.replace(/^FD-?/, '');
  if (/^\d+$/.test(digitsOnly)) {
    return `FD-${digitsOnly.padStart(4, '0')}`;
  }
  return cleaned;
}

export function isTemporaryPilotMemberId(raw?: string | null): boolean {
  const clean = (raw ?? '').trim();
  return clean.startsWith('pilot_') || clean.startsWith('local_pilot_');
}

export function isMultiWordFullName(normalizedName: string): boolean {
  if (!normalizedName || normalizedName.length < 6) return false;
  const words = normalizedName.split(' ').filter((w) => w.length >= 2);
  return words.length >= 2;
}

function stripAliasFromDisplayName(raw?: string | null): string {
  return (raw ?? '').replace(/\s*\(@[^)]+\)\s*$/g, '').trim();
}

export interface CanonicalMemberLike {
  id: string;
  uid?: string | null;
  receptionSourceId?: string | null;
  linkedEmailKey?: string | null;
  memberCode?: string | null;
  name?: string | null;
}

export function findCanonicalMemberForId<T extends CanonicalMemberLike>(
  rawMemberId: string | null | undefined,
  members: T[],
  hints?: {
    memberCode?: string | null;
    memberName?: string | null;
    linkedEmailKey?: string | null;
  }
): T | null {
  const clean = rawMemberId?.trim();
  if (!clean) return null;

  const isTempTarget = isTemporaryPilotMemberId(clean);
  const directMatch = members.find((m) => m.id === clean) ?? null;

  // When resolving a temporary pilot_* / local_pilot_* reception alta, ALWAYS prefer
  // the member's real claimed Google UID document if one exists (even if pilot_* is still in memory).
  if (isTempTarget) {
    const realUidMembers = members.filter(
      (m) => !isTemporaryPilotMemberId(m.id) && m.id !== 'current-user'
    );

    const bySource = realUidMembers.find((m) => m.receptionSourceId === clean);
    if (bySource) return bySource;

    const targetEmailKey = (hints?.linkedEmailKey ?? directMatch?.linkedEmailKey ?? '')
      .trim()
      .toLowerCase();
    if (targetEmailKey) {
      const byEmail = realUidMembers.find(
        (m) => (m.linkedEmailKey ?? '').trim().toLowerCase() === targetEmailKey
      );
      if (byEmail) return byEmail;
    }

    const targetCode = normalizeComparableMemberCode(hints?.memberCode ?? directMatch?.memberCode);
    if (targetCode && targetCode.length >= 4) {
      const codeMatches = realUidMembers.filter(
        (m) => normalizeComparableMemberCode(m.memberCode) === targetCode
      );
      if (codeMatches.length === 1) return codeMatches[0];
    }

    const targetName = normalizeIdentityText(
      stripAliasFromDisplayName(hints?.memberName ?? directMatch?.name)
    );
    if (isMultiWordFullName(targetName)) {
      const nameMatches = realUidMembers.filter(
        (m) => normalizeIdentityText(stripAliasFromDisplayName(m.name)) === targetName
      );
      if (nameMatches.length === 1) return nameMatches[0];
    }

    if (directMatch) return directMatch;
    return members.find((m) => m.uid === clean) ?? null;
  }

  return (
    directMatch ??
    members.find((m) => m.uid === clean) ??
    members.find((m) => m.receptionSourceId === clean) ??
    null
  );
}

export interface UnlinkedPilotDuplicateMatch<T extends CanonicalMemberLike> {
  pilot: T;
  claimed: T;
  reason: 'receptionSourceId' | 'linkedEmailKey' | 'memberCode' | 'fullName';
}

/**
 * Detects temporary reception `pilot_*` records that already have a real Google UID member doc
 * (either formally linked via `receptionSourceId`, or unlinked due to missing/different Gmail
 * but uniquely matching by `linkedEmailKey`, `memberCode`, or accent-insensitive full name).
 */
export function findUnlinkedPilotDuplicates<T extends CanonicalMemberLike>(
  members: T[]
): UnlinkedPilotDuplicateMatch<T>[] {
  const pilots = members.filter((m) => m.id.startsWith('pilot_'));
  if (pilots.length === 0) return [];
  const realMembers = members.filter(
    (m) => !isTemporaryPilotMemberId(m.id) && m.id !== 'current-user'
  );
  if (realMembers.length === 0) return [];

  const matches: UnlinkedPilotDuplicateMatch<T>[] = [];
  const matchedPilotIds = new Set<string>();

  for (const pilot of pilots) {
    if (matchedPilotIds.has(pilot.id)) continue;

    // 1. Direct receptionSourceId link
    const bySource = realMembers.find((r) => r.receptionSourceId === pilot.id);
    if (bySource) {
      matchedPilotIds.add(pilot.id);
      matches.push({ pilot, claimed: bySource, reason: 'receptionSourceId' });
      continue;
    }

    // 2. Exact linkedEmailKey match
    const pilotEmailKey = (pilot.linkedEmailKey ?? '').trim().toLowerCase();
    if (pilotEmailKey) {
      const byEmail = realMembers.find(
        (r) => (r.linkedEmailKey ?? '').trim().toLowerCase() === pilotEmailKey
      );
      if (byEmail) {
        matchedPilotIds.add(pilot.id);
        matches.push({ pilot, claimed: byEmail, reason: 'linkedEmailKey' });
        continue;
      }
    }

    // 3. Unique sequential/exact memberCode match
    const pilotCode = normalizeComparableMemberCode(pilot.memberCode);
    if (pilotCode && pilotCode.length >= 4) {
      const codeMatches = realMembers.filter(
        (r) => normalizeComparableMemberCode(r.memberCode) === pilotCode
      );
      if (codeMatches.length === 1) {
        matchedPilotIds.add(pilot.id);
        matches.push({ pilot, claimed: codeMatches[0], reason: 'memberCode' });
        continue;
      }
    }

    // 4. Unique accent-insensitive multi-word full name match (e.g. "Maria Angeles Diaz")
    const pilotName = normalizeIdentityText(stripAliasFromDisplayName(pilot.name));
    if (isMultiWordFullName(pilotName)) {
      const sameNamePilots = pilots.filter(
        (p) => normalizeIdentityText(stripAliasFromDisplayName(p.name)) === pilotName
      );
      const sameNameReals = realMembers.filter(
        (r) => normalizeIdentityText(stripAliasFromDisplayName(r.name)) === pilotName
      );
      if (sameNamePilots.length === 1 && sameNameReals.length === 1) {
        matchedPilotIds.add(pilot.id);
        matches.push({ pilot, claimed: sameNameReals[0], reason: 'fullName' });
      }
    }
  }

  return matches;
}

export function resolvePaidUntilDateForSale(params: {
  explicitPaidUntilIso?: string | null;
  derivedFromTxIso?: string | null;
  existingPaidUntilIso?: string | null;
  categoryOrTier?: string | null;
  shouldActivateQr: boolean;
  todayIso?: string;
}): string | undefined {
  const todayIso = isValidIsoDate(params.todayIso)
    ? params.todayIso.trim()
    : getTodayLocalDateIso();

  const normalizeCat = (raw?: string | null): string => {
    const c = (raw || '').trim().toLowerCase();
    if (c === 'anual') return 'anual';
    if (c === 'semestral') return 'semestral';
    if (c === 'trimestral') return 'trimestral';
    if (c === 'jiu-jitsu' || c === 'jiujitsu') return 'jiu-jitsu';
    if (c === 'boxeo') return 'boxeo';
    if (c === 'premium') return 'premium';
    if (c === 'pase-semana' || c === 'pase 1 semana') return 'pase-semana';
    if (c === 'pase-dia' || c === 'pase 1 día' || c === 'pase 1 dia') return 'pase-dia';
    return 'mensualidad';
  };

  const explicitIso = isValidIsoDate(params.explicitPaidUntilIso)
    ? params.explicitPaidUntilIso.trim()
    : undefined;
  const derivedIso = isValidIsoDate(params.derivedFromTxIso)
    ? params.derivedFromTxIso.trim()
    : undefined;
  const existingIso = isValidIsoDate(params.existingPaidUntilIso)
    ? params.existingPaidUntilIso.trim()
    : undefined;

  let resolved: string | undefined;

  // Honor explicit future date picked in TPV; otherwise fall back to transaction-derived period date
  if (explicitIso && !isMembershipExpiredByDate(explicitIso, todayIso)) {
    resolved = explicitIso;
    if (derivedIso && derivedIso > resolved) {
      // Only extend when an advance billing period exceeds the default picker date
      resolved = derivedIso;
    }
  } else if (derivedIso && !isMembershipExpiredByDate(derivedIso, todayIso)) {
    resolved = derivedIso;
  } else if (explicitIso) {
    resolved = explicitIso;
  } else if (derivedIso) {
    resolved = derivedIso;
  }

  // Never shorten an existing future paid window when renewing or charging
  if (
    params.shouldActivateQr &&
    existingIso &&
    !isMembershipExpiredByDate(existingIso, todayIso) &&
    (!resolved || existingIso > resolved)
  ) {
    resolved = existingIso;
  }

  // Guarantee that charging a membership/pass ALWAYS yields a future date (> today)
  // so the QR turns GREEN immediately and locks automatically when that date arrives.
  if (
    params.shouldActivateQr &&
    (!resolved || isMembershipExpiredByDate(resolved, todayIso))
  ) {
    resolved = computeDefaultPaidUntilDateIso(normalizeCat(params.categoryOrTier), {
      fromDateIso: todayIso,
      existingPaidUntilDateIso:
        existingIso && !isMembershipExpiredByDate(existingIso, todayIso)
          ? existingIso
          : undefined,
    });
  }

  return resolved;
}

export function filterTransactionsForMember(
  transactions: AccountingTransaction[],
  target: {
    memberId?: string | null;
    uid?: string | null;
    receptionSourceId?: string | null;
    memberCode?: string | null;
    memberName?: string | null;
  }
): AccountingTransaction[] {
  const idCandidates = new Set<string>();
  for (const id of [target.memberId, target.uid, target.receptionSourceId]) {
    const clean = id?.trim();
    if (clean && clean !== 'current-user') {
      idCandidates.add(clean);
    }
  }
  const cleanCode = normalizeComparableMemberCode(target.memberCode);
  const cleanName = normalizeIdentityText(stripAliasFromDisplayName(target.memberName));

  if (idCandidates.size === 0 && !cleanCode && !cleanName) return [];

  return transactions
    .filter((tx) => {
      if (tx.memberId && idCandidates.has(tx.memberId.trim())) {
        return true;
      }
      if (cleanCode && tx.memberCode) {
        if (normalizeComparableMemberCode(tx.memberCode) === cleanCode) {
          return true;
        }
      }
      if (cleanName && cleanName.length >= 4) {
        const txBaseName = normalizeIdentityText(stripAliasFromDisplayName(tx.memberName));
        if (txBaseName === cleanName) return true;
      }
      return false;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export interface MemberPaymentSummary {
  totalPaidEur: number;
  paymentsCount: number;
  voidedCount: number;
  lastPaymentDateIso?: string;
  lastPaymentMethod?: PaymentMethod;
  lastPaymentAmountEur?: number;
}

export function computeMemberPaymentSummary(
  transactions: AccountingTransaction[]
): MemberPaymentSummary {
  const sorted = [...transactions].sort((a, b) => b.createdAtMs - a.createdAtMs);
  const active = sorted.filter((t) => t.status === 'cobrada');
  const totalPaidEur = roundEur(active.reduce((sum, t) => sum + roundEur(t.finalAmountEur), 0));
  const latest = active[0];
  return {
    totalPaidEur,
    paymentsCount: active.length,
    voidedCount: sorted.length - active.length,
    lastPaymentDateIso: latest?.dateIso,
    lastPaymentMethod: latest?.paymentMethod,
    lastPaymentAmountEur: latest ? roundEur(latest.finalAmountEur) : undefined,
  };
}

/**
 * Matches a member by full name, alias, phone, email, full memberCode (e.g. FD-0007),
 * or plain member number (e.g. "7", "07", "007", "0007", "#7").
 */
export function matchesMemberSearchQuery(
  member: {
    name?: string | null;
    alias?: string | null;
    memberCode?: string | null;
    memberNumber?: number | null;
    phone?: string | null;
    email?: string | null;
  },
  rawQuery: string
): boolean {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return true;

  const stripAccents = (s: string) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const qNorm = stripAccents(trimmed);
  const nameNorm = stripAccents((member.name ?? '').toLowerCase());
  const aliasNorm = stripAccents((member.alias ?? '').toLowerCase());
  const codeLower = (member.memberCode ?? '').trim().toLowerCase();
  const phoneClean = (member.phone ?? '').replace(/\s+/g, '').toLowerCase();
  const emailLower = (member.email ?? '').trim().toLowerCase();

  if (
    nameNorm.includes(qNorm) ||
    aliasNorm.includes(qNorm.replace(/^@/, '')) ||
    codeLower.includes(qNorm) ||
    (phoneClean && phoneClean.includes(qNorm.replace(/\s+/g, ''))) ||
    (emailLower && emailLower.includes(qNorm))
  ) {
    return true;
  }

  // Numeric member number search: "1", "01", "001", "0001", "#1", "nº 1", "fd-1"
  const digitsOnly = trimmed.replace(/^#|^n[º°o.]?\s*|^fd[\-\s]?/i, '').replace(/\s+/g, '');
  if (/^\d+$/.test(digitsOnly)) {
    const targetNum = Number.parseInt(digitsOnly, 10);
    if (Number.isFinite(targetNum)) {
      if (typeof member.memberNumber === 'number' && member.memberNumber === targetNum) {
        return true;
      }
      const codeDigitsMatch = codeLower.match(/(\d+)/);
      if (codeDigitsMatch) {
        const codeNum = Number.parseInt(codeDigitsMatch[1], 10);
        if (codeNum === targetNum || codeDigitsMatch[1].includes(digitsOnly)) {
          return true;
        }
      }
    }
  }

  return false;
}

export interface GroupSplitShare {
  index: number;
  baseAmountEur: number;
  finalAmountEur: number;
}

/**
 * Splits a family/group total into cent-exact per-member shares so that:
 *  - Every member receives an individual payment transaction and is activated separately.
 *  - The sum of all shares matches totalEur and baseTotalEur to the exact cent.
 */
export function splitGroupQuoteAmongMembers(
  totalEur: number,
  baseTotalEur: number,
  peopleCount: number
): GroupSplitShare[] {
  const count = Math.max(1, Math.min(20, Math.round(peopleCount || 1)));
  const totalCents = Math.max(0, Math.round(roundEur(totalEur) * 100));
  const baseCents = Math.max(0, Math.round(roundEur(baseTotalEur) * 100));

  const eachTotal = Math.floor(totalCents / count);
  const remTotal = totalCents - eachTotal * count;

  const eachBase = Math.floor(baseCents / count);
  const remBase = baseCents - eachBase * count;

  const shares: GroupSplitShare[] = [];
  for (let i = 0; i < count; i++) {
    const shareTotalCents = eachTotal + (i < remTotal ? 1 : 0);
    const shareBaseCents = eachBase + (i < remBase ? 1 : 0);
    shares.push({
      index: i,
      baseAmountEur: roundEur(shareBaseCents / 100),
      finalAmountEur: roundEur(shareTotalCents / 100),
    });
  }
  return shares;
}

export interface SpanishInvoiceBreakdown {
  taxRatePct: number;
  subtotalBaseEur: number;
  taxAmountEur: number;
  totalEur: number;
}

/**
 * Computes Spanish VAT (IVA 21% default) breakdown from a PVP total (IVA incluido).
 */
export function calculateSpanishInvoiceBreakdown(
  totalInclVatEur: number,
  taxRatePct: number = 21
): SpanishInvoiceBreakdown {
  const safeTotal = Math.max(0, roundEur(totalInclVatEur));
  const safeRate = Math.max(0, Math.min(50, roundEur(taxRatePct)));
  if (safeRate <= 0) {
    return {
      taxRatePct: 0,
      subtotalBaseEur: safeTotal,
      taxAmountEur: 0,
      totalEur: safeTotal,
    };
  }
  const subtotalBaseEur = roundEur(safeTotal / (1 + safeRate / 100));
  const taxAmountEur = roundEur(safeTotal - subtotalBaseEur);
  return {
    taxRatePct: safeRate,
    subtotalBaseEur,
    taxAmountEur,
    totalEur: safeTotal,
  };
}

export function buildNextInvoiceNumber(
  dateIso: string,
  existingInvoices: MemberInvoice[]
): string {
  const year = (dateIso || getLocalDateIso()).slice(0, 4);
  const prefix = `FAC-${year}-`;
  let maxSeq = 0;
  for (const inv of existingInvoices) {
    if (inv.invoiceNumber.startsWith(prefix)) {
      const seq = Number.parseInt(inv.invoiceNumber.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  const nextSeq = Math.max(existingInvoices.filter((i) => i.dateIso.startsWith(year)).length, maxSeq) + 1;
  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

export function filterInvoicesForMember(
  invoices: MemberInvoice[],
  target: {
    memberId?: string | null;
    uid?: string | null;
    receptionSourceId?: string | null;
    memberCode?: string | null;
    memberName?: string | null;
  }
): MemberInvoice[] {
  const idCandidates = new Set<string>();
  for (const id of [target.memberId, target.uid, target.receptionSourceId]) {
    const clean = id?.trim();
    if (clean && clean !== 'current-user') {
      idCandidates.add(clean);
    }
  }
  const cleanCode = target.memberCode?.trim().toUpperCase() || '';
  const cleanName = normalizeIdentityText(target.memberName ?? undefined);

  if (idCandidates.size === 0 && !cleanCode && !cleanName) return [];

  return invoices
    .filter((inv) => {
      if (inv.memberId && idCandidates.has(inv.memberId.trim())) {
        return true;
      }
      if (cleanCode && inv.memberCode && inv.memberCode.trim().toUpperCase() === cleanCode) {
        return true;
      }
      if (cleanName && cleanName.length >= 4) {
        const invName = normalizeIdentityText(inv.memberName);
        if (invName === cleanName) return true;
      }
      return false;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/**
 * Formats the automatic purchase receipt ticket message sent to the member's App Socio chat.
 */
export function buildPurchaseTicketMessageText(tx: AccountingTransaction): string {
  const methodLabel = tx.paymentMethod === 'efectivo' ? 'Metálico (Efectivo)' : 'Tarjeta bancaria';
  const discountLine =
    tx.discountPct > 0
      ? `\nDescuento aplicado: -${tx.discountPct}%${tx.discountLabel ? ` (${tx.discountLabel})` : ''}`
      : '';
  const notesLine = tx.notes?.trim() ? `\nDetalle: ${tx.notes.trim()}` : '';
  return [
    `TICKET DE COMPRA · FITNESSDREAMS BENIDORM`,
    `Nº Ticket: ${tx.receiptNumber}`,
    `Fecha y hora: ${tx.dateIso} · ${tx.timeLabel}`,
    `Concepto: ${tx.concept}`,
    `Forma de pago: ${methodLabel}${discountLine}`,
    `Total abonado: ${formatEur(tx.finalAmountEur)} (IVA incluido)${notesLine}`,
    `Tu pago ha quedado registrado en tu Historial de Pagos dentro de Mi Perfil. ¡Gracias por entrenar con nosotros!`,
  ].join('\n');
}

/**
 * Formats the automatic message notifying a member that their official invoice is available.
 */
export function buildInvoiceNoticeMessageText(invoice: MemberInvoice): string {
  const emailLine = invoice.sentToEmail
    ? `\nTambién la hemos enviado a tu correo: ${invoice.sentToEmail}.`
    : '';
  return [
    `FACTURA OFICIAL DISPONIBLE · FITNESSDREAMS BENIDORM`,
    `Nº Factura: ${invoice.invoiceNumber}`,
    `Fecha: ${invoice.dateIso}`,
    `Concepto: ${invoice.concept}`,
    `Base imponible: ${formatEur(invoice.subtotalBaseEur)} · IVA (${invoice.taxRatePct}%): ${formatEur(invoice.taxAmountEur)}`,
    `Total factura: ${formatEur(invoice.totalEur)}`,
    `Ya puedes verla y descargarla cuando quieras desde Mi Perfil → Pagos y Facturas.${emailLine}`,
  ].join('\n');
}

const SPANISH_MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export interface BillingPeriodOption {
  key: string; // YYYY-MM
  offsetMonths: number; // 0 = current month, 1 = next month (+1), 2 = +2 months
  monthLabel: string; // e.g. 'Diciembre 2026', 'Enero 2027'
  shortTag: string; // e.g. 'Mes actual', 'Adelanto +1 mes', 'Adelanto +2 meses'
  isAdvance: boolean;
}

export function formatMonthKeyLabel(monthKey: string): string {
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const year = Number.parseInt(m[1], 10);
  const monthIdx = Number.parseInt(m[2], 10) - 1;
  if (monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${SPANISH_MONTH_NAMES[monthIdx]} ${year}`;
}

export function addMonthsToMonthKey(monthKey: string, deltaMonths: number): string {
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const year = Number.parseInt(m[1], 10);
  const monthIdx = Number.parseInt(m[2], 10) - 1;
  const d = new Date(year, monthIdx + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Returns selectable billing periods (current month + next 2 advance months)
 * so members can pay early before their scheduled billing date without conflict.
 */
export function getBillingPeriodOptions(
  referenceDate: Date = new Date(),
  advanceMonthsCount: number = 2
): BillingPeriodOption[] {
  const baseKey = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;
  const count = Math.max(1, Math.min(6, Math.round(advanceMonthsCount)));
  const options: BillingPeriodOption[] = [];
  for (let offset = 0; offset <= count; offset++) {
    const key = addMonthsToMonthKey(baseKey, offset);
    options.push({
      key,
      offsetMonths: offset,
      monthLabel: formatMonthKeyLabel(key),
      shortTag:
        offset === 0
          ? 'Mes actual'
          : offset === 1
            ? 'Adelanto +1 mes'
            : `Adelanto +${offset} meses`,
      isAdvance: offset > 0,
    });
  }
  return options;
}

/**
 * Attaches the selected billing month/advance label cleanly to a transaction concept
 * while keeping the total length safely within Firestore's 160-character rule.
 */
export function buildBillingPeriodConcept(
  baseConcept: string,
  period: BillingPeriodOption | null
): string {
  const cleaned = baseConcept
    .replace(/\s*·\s*(?:Adelanto|Periodo)\s+[A-ZÁÉÍÓÚa-záéíóú]+\s+\d{4}\s*$/i, '')
    .trim();
  const safeBase = cleaned || 'Cuota Mensual';
  if (!period) return safeBase.slice(0, 155);
  const suffix = period.isAdvance
    ? ` · Adelanto ${period.monthLabel}`
    : ` · Periodo ${period.monthLabel}`;
  const maxBaseLen = Math.max(12, 155 - suffix.length);
  return `${safeBase.slice(0, maxBaseLen)}${suffix}`;
}

/**
 * Appends a structured [Periodo:YYYY-MM] tag to transaction notes for reliable tracking
 * of early/advance payments across TPV, Ficha 360°, and member payment history.
 */
export function buildBillingPeriodNote(
  rawNotes: string | undefined,
  period: BillingPeriodOption | null
): string | undefined {
  const trimmed = (rawNotes ?? '').trim();
  if (!period) return trimmed || undefined;
  const tag = period.isAdvance
    ? `[Periodo:${period.key}] Pago adelantado (${period.monthLabel})`
    : `[Periodo:${period.key}] Cuota ${period.monthLabel}`;
  const combined = trimmed ? `${tag} · ${trimmed}` : tag;
  return combined.slice(0, 260);
}

/**
 * Extracts the covered billing month (YYYY-MM) from a membership transaction.
 * Checks explicit [Periodo:YYYY-MM] tag in notes first, then Spanish month+year in concept,
 * and falls back to the transaction's dateIso month.
 */
export function extractBillingPeriodKeyFromTransaction(
  tx: Pick<AccountingTransaction, 'concept' | 'notes' | 'dateIso'>
): string {
  const noteTag = tx.notes?.match(/\[Periodo:(\d{4}-\d{2})\]/);
  if (noteTag) return noteTag[1];

  const conceptText = tx.concept || '';
  for (let i = 0; i < SPANISH_MONTH_NAMES.length; i++) {
    const monthName = SPANISH_MONTH_NAMES[i];
    const rx = new RegExp(`\\b${monthName}\\s+(\\d{4})\\b`, 'i');
    const m = conceptText.match(rx);
    if (m) {
      return `${m[1]}-${String(i + 1).padStart(2, '0')}`;
    }
  }

  return (tx.dateIso || getLocalDateIso()).slice(0, 7);
}

export interface MemberAdvanceCoverage {
  currentMonthKey: string;
  paidPeriodKeys: string[];
  isCurrentMonthPaid: boolean;
  latestCoveredMonthKey: string | null;
  latestCoveredMonthLabel: string | null;
  hasAdvancePayment: boolean;
  nextUnpaidPeriod: BillingPeriodOption;
  nextDueDateLabel: string;
}

/**
 * Computes which billing months a member has already paid (including advance/early payments)
 * and recommends the next unpaid billing period so reception can accept early payments cleanly.
 */
export function computeMemberAdvanceCoverage(
  transactions: AccountingTransaction[],
  target: {
    memberId?: string | null;
    uid?: string | null;
    memberCode?: string | null;
    memberName?: string | null;
    billingDay?: number | null;
  },
  referenceDate: Date = new Date()
): MemberAdvanceCoverage {
  const currentMonthKey = `${referenceDate.getFullYear()}-${String(
    referenceDate.getMonth() + 1
  ).padStart(2, '0')}`;
  const memberTxs = filterTransactionsForMember(transactions, target).filter(
    (tx) =>
      tx.status === 'cobrada' &&
      (tx.category === 'mensualidad' ||
        tx.category === 'trimestral' ||
        tx.category === 'semestral' ||
        tx.category === 'anual' ||
        tx.category === 'jiu-jitsu' ||
        tx.category === 'boxeo' ||
        tx.category === 'premium' ||
        tx.source === 'renovacion')
  );

  const coveredSet = new Set<string>();
  for (const tx of memberTxs) {
    const startKey = extractBillingPeriodKeyFromTransaction(tx);
    const monthsSpan =
      tx.category === 'anual'
        ? 12
        : tx.category === 'semestral'
          ? 6
          : tx.category === 'trimestral'
            ? 3
            : 1;
    for (let m = 0; m < monthsSpan; m++) {
      coveredSet.add(addMonthsToMonthKey(startKey, m));
    }
  }

  const paidPeriodKeys = Array.from(coveredSet).sort();
  const isCurrentMonthPaid = coveredSet.has(currentMonthKey);
  const latestCoveredMonthKey =
    paidPeriodKeys.length > 0 ? paidPeriodKeys[paidPeriodKeys.length - 1] : null;
  const hasAdvancePayment = Boolean(
    latestCoveredMonthKey && latestCoveredMonthKey > currentMonthKey
  );

  // Pick next unpaid month starting from current month (or next month if current is paid)
  let nextOffset = 0;
  let nextKey = currentMonthKey;
  while (coveredSet.has(nextKey) && nextOffset < 6) {
    nextOffset += 1;
    nextKey = addMonthsToMonthKey(currentMonthKey, nextOffset);
  }

  const nextUnpaidPeriod: BillingPeriodOption = {
    key: nextKey,
    offsetMonths: nextOffset,
    monthLabel: formatMonthKeyLabel(nextKey),
    shortTag:
      nextOffset === 0
        ? 'Mes actual'
        : nextOffset === 1
          ? 'Adelanto +1 mes'
          : `Adelanto +${nextOffset} meses`,
    isAdvance: nextOffset > 0,
  };

  const safeBillingDay = Math.max(1, Math.min(28, Math.round(target.billingDay ?? 5)));
  const nextDueMonthKey =
    latestCoveredMonthKey && latestCoveredMonthKey >= currentMonthKey
      ? addMonthsToMonthKey(latestCoveredMonthKey, 1)
      : currentMonthKey;
  const nextDueDateLabel = `Día ${safeBillingDay} de ${formatMonthKeyLabel(nextDueMonthKey)}`;

  return {
    currentMonthKey,
    paidPeriodKeys,
    isCurrentMonthPaid,
    latestCoveredMonthKey,
    latestCoveredMonthLabel: latestCoveredMonthKey
      ? formatMonthKeyLabel(latestCoveredMonthKey)
      : null,
    hasAdvancePayment,
    nextUnpaidPeriod,
    nextDueDateLabel,
  };
}

export interface PosCartTotalsInput {
  hasPlan: boolean;
  planAmountEur: number;
  includeLocker: boolean;
  lockerAmountEur: number;
  lockerCourtesy?: boolean;
  bonosSubtotalEur: number;
  includeFitCafe: boolean;
  fitCafeAmountEur: number;
  discountPct: number;
}

export interface PosCartTotalsResult {
  planEur: number;
  lockerEur: number;
  bonosEur: number;
  fitCafeEur: number;
  grossTotalEur: number;
  discountPct: number;
  discountAmountEur: number;
  finalTotalEur: number;
}

/**
 * Pure additive TPV cart sum: always adds Cuota/Plan + Taquilla (0 € if Cortesía Taquilla)
 * + Fit Café/Tienda, then applies the optional percentage discount cleanly rounded to euro cents.
 */
export function calculatePosCartTotals(input: PosCartTotalsInput): PosCartTotalsResult {
  const safePositive = (v: number) => (Number.isFinite(v) && v > 0 ? roundEur(v) : 0);
  const planEur = input.hasPlan ? safePositive(input.planAmountEur) : 0;
  const lockerEur =
    input.includeLocker && !input.lockerCourtesy ? safePositive(input.lockerAmountEur) : 0;
  const bonosEur = safePositive(input.bonosSubtotalEur);
  const fitCafeEur = input.includeFitCafe ? safePositive(input.fitCafeAmountEur) : 0;
  const grossTotalEur = roundEur(planEur + lockerEur + bonosEur + fitCafeEur);
  const discountPct = Number.isFinite(input.discountPct)
    ? Math.max(0, Math.min(100, input.discountPct))
    : 0;
  const discountAmountEur = roundEur(grossTotalEur * (discountPct / 100));
  const finalTotalEur = roundEur(Math.max(0, grossTotalEur - discountAmountEur));
  return {
    planEur,
    lockerEur,
    bonosEur,
    fitCafeEur,
    grossTotalEur,
    discountPct,
    discountAmountEur,
    finalTotalEur,
  };
}

export function isAccessGrantingTransaction(
  tx: Pick<AccountingTransaction, 'category' | 'source' | 'concept'>
): boolean {
  if (
    tx.category === 'mensualidad' ||
    tx.category === 'trimestral' ||
    tx.category === 'semestral' ||
    tx.category === 'anual' ||
    tx.category === 'jiu-jitsu' ||
    tx.category === 'boxeo' ||
    tx.category === 'premium' ||
    tx.category === 'pase-semana' ||
    tx.category === 'pase-dia' ||
    tx.category === 'bono-toro' ||
    tx.source === 'renovacion'
  ) {
    return true;
  }
  const c = (tx.concept || '').toLowerCase();
  return (
    c.includes('cuota') ||
    c.includes('mensual') ||
    c.includes('trimestral') ||
    c.includes('semestral') ||
    c.includes('anual') ||
    c.includes('jiu-jitsu') ||
    c.includes('boxeo') ||
    c.includes('premium') ||
    c.includes('adelanto') ||
    c.includes('pase 1 día') ||
    c.includes('pase 1 dia') ||
    c.includes('pase 1 semana')
  );
}

export function inferMembershipDurationMonths(
  category?: AccountingSaleCategory | string | null,
  concept?: string | null,
  tier?: string | null
): number {
  const combined = `${category ?? ''} ${concept ?? ''} ${tier ?? ''}`.toLowerCase();
  if (category === 'anual' || combined.includes('anual') || combined.includes('12 meses')) {
    return 12;
  }
  if (category === 'semestral' || combined.includes('semestral') || combined.includes('6 meses')) {
    return 6;
  }
  if (category === 'trimestral' || combined.includes('trimestral') || combined.includes('3 meses')) {
    return 3;
  }
  return 1;
}

/**
 * Computes the exact paid-until ISO date (YYYY-MM-DD, the next due day when QR locks)
 * for a billing month key (YYYY-MM) + tariff category + member billing day.
 * Guarantees exact 3-month (Trimestral), 6-month (Semestral), and 12-month (Anual) coverage.
 */
export function computePaidUntilDateIsoForBillingPeriod(
  periodKey: string,
  category: AccountingSaleCategory | string,
  billingDay = 5,
  paymentDateIso?: string,
  conceptHint?: string
): string {
  const safePaymentIso = isValidIsoDate(paymentDateIso)
    ? paymentDateIso.trim()
    : getTodayLocalDateIso();

  if (category === 'pase-dia' || category === 'pase-semana') {
    return computeDefaultPaidUntilDateIso(category, { fromDateIso: safePaymentIso });
  }
  if (category === 'bono-toro') {
    const [y, m, d] = safePaymentIso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + 90);
    return getTodayLocalDateIso(dt);
  }

  const monthsCovered = inferMembershipDurationMonths(category, conceptHint);
  const durationCat =
    monthsCovered === 12
      ? 'anual'
      : monthsCovered === 6
        ? 'semestral'
        : monthsCovered === 3
          ? 'trimestral'
          : 'mensualidad';
  const validPeriodKey = /^\d{4}-\d{2}$/.test(periodKey)
    ? periodKey
    : safePaymentIso.slice(0, 7);

  // For multi-month plans (3m / 6m / 12m) paid in the current month, anchor directly to exact
  // +3 / +6 / +12 calendar months from the payment date so next payment always matches the full term.
  if (monthsCovered > 1 && validPeriodKey === safePaymentIso.slice(0, 7)) {
    return computeDefaultPaidUntilDateIso(durationCat, { fromDateIso: safePaymentIso });
  }

  const nextDueMonthKey = addMonthsToMonthKey(validPeriodKey, monthsCovered);
  const [dueY, dueM] = nextDueMonthKey.split('-').map(Number);
  const safeDay = Math.max(1, Math.min(28, Math.round(billingDay || 5)));
  const lastDayOfDueMonth = new Date(dueY, dueM, 0).getDate();
  const clampedDay = Math.min(safeDay, lastDayOfDueMonth);
  const periodDueIso = `${dueY}-${String(dueM).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;

  // Never shorten a member's paid window if they paid the current month after their nominal billingDay
  if (validPeriodKey === safePaymentIso.slice(0, 7)) {
    const rollingDueIso = computeDefaultPaidUntilDateIso(durationCat, {
      fromDateIso: safePaymentIso,
    });
    return rollingDueIso > periodDueIso ? rollingDueIso : periodDueIso;
  }

  return periodDueIso;
}

function parseExplicitPaidUntilIsoFromNotes(notes?: string | null): string | null {
  if (!notes) return null;
  const esMatch = notes.match(
    /(?:pr[oó]ximo pago|fin mes pagado|v[aá]lido hasta|hasta)[^0-9]{0,24}(\d{2})\/(\d{2})\/(\d{4})/i
  );
  if (esMatch) {
    const iso = `${esMatch[3]}-${esMatch[2]}-${esMatch[1]}`;
    if (isValidIsoDate(iso)) return iso;
  }
  const isoMatch = notes.match(
    /(?:pr[oó]ximo pago|fin mes pagado|v[aá]lido hasta|hasta)[^0-9]{0,24}(\d{4}-\d{2}-\d{2})/i
  );
  if (isoMatch && isValidIsoDate(isoMatch[1])) {
    return isoMatch[1];
  }
  return null;
}

/**
 * Derives the latest valid paid-until ISO date (YYYY-MM-DD) granted by a single paid transaction.
 * Takes the later of explicit note date vs billing-period date so advance payments and 3/6/12-month
 * memberships are always honored in full.
 */
export function extractPaidUntilDateIsoFromTransaction(
  tx: Pick<AccountingTransaction, 'status' | 'category' | 'source' | 'concept' | 'notes' | 'dateIso'>,
  billingDay = 5
): string | null {
  if (tx.status !== 'cobrada') return null;
  if (!isAccessGrantingTransaction(tx)) return null;

  const explicitNoteIso = parseExplicitPaidUntilIsoFromNotes(tx.notes);
  const periodKey = extractBillingPeriodKeyFromTransaction(tx);
  const periodDueIso = computePaidUntilDateIsoForBillingPeriod(
    periodKey,
    tx.category,
    billingDay,
    tx.dateIso,
    tx.concept
  );

  if (explicitNoteIso && explicitNoteIso > periodDueIso) {
    return explicitNoteIso;
  }
  return periodDueIso;
}

export interface ReconciledMemberQrState {
  feeStatus: FeeStatus;
  paidUntilDateIso?: string;
  hasActivePaymentRecord: boolean;
  syncedFromPayments: boolean;
}

/**
 * Single source of truth synchronizing a member's QR status and paid-until date
 * directly with their real non-voided accounting payments (including advance payments).
 */
export function reconcileMemberPaymentQrState(
  member: {
    id?: string | null;
    uid?: string | null;
    receptionSourceId?: string | null;
    memberCode?: string | null;
    name?: string | null;
    billingDay?: number | null;
    feeStatus: FeeStatus;
    monthlyFee?: number | null;
    paidUntilDateIso?: string | null;
    activityPacks?: ActivityPack[] | null;
  },
  transactions: AccountingTransaction[],
  todayIso: string = getTodayLocalDateIso()
): ReconciledMemberQrState {
  const memberAccessTxs = filterTransactionsForMember(transactions, {
    memberId: member.id,
    uid: member.uid,
    receptionSourceId: member.receptionSourceId,
    memberCode: member.memberCode,
    memberName: member.name,
  }).filter((tx) => isAccessGrantingTransaction(tx));

  const paidTxs = memberAccessTxs.filter((tx) => tx.status === 'cobrada');
  const voidedTxs = memberAccessTxs.filter((tx) => tx.status === 'anulada');

  const storedPaidUntil = isValidIsoDate(member.paidUntilDateIso)
    ? member.paidUntilDateIso.trim()
    : undefined;

  let latestPaidUntilFromTxs: string | null = null;
  let hasPaidBonoToro = false;
  for (const tx of paidTxs) {
    if (tx.category === 'bono-toro') {
      hasPaidBonoToro = true;
    }
    const txUntil = extractPaidUntilDateIsoFromTransaction(tx, member.billingDay ?? 5);
    if (txUntil && (!latestPaidUntilFromTxs || txUntil > latestPaidUntilFromTxs)) {
      latestPaidUntilFromTxs = txUntil;
    }
  }

  const hasRemainingToroClasses = Array.isArray(member.activityPacks)
    ? member.activityPacks.some((p) => p.totalClasses > p.usedClasses)
    : false;

  // 1. Active non-voided payment covering beyond today -> QR MUST BE GREEN ('al-dia')
  if (latestPaidUntilFromTxs && !isMembershipExpiredByDate(latestPaidUntilFromTxs, todayIso)) {
    const bestPaidUntil =
      member.feeStatus === 'al-dia' && storedPaidUntil && storedPaidUntil > latestPaidUntilFromTxs
        ? storedPaidUntil
        : latestPaidUntilFromTxs;
    return {
      feeStatus: 'al-dia',
      paidUntilDateIso: bestPaidUntil,
      hasActivePaymentRecord: true,
      syncedFromPayments:
        member.feeStatus !== 'al-dia' || storedPaidUntil !== bestPaidUntil,
    };
  }

  // 2. Paid Bono Toro with remaining classes still active -> QR stays GREEN
  if (hasPaidBonoToro && hasRemainingToroClasses) {
    const effectivePaidUntil = storedPaidUntil ?? latestPaidUntilFromTxs ?? undefined;
    return {
      feeStatus: 'al-dia',
      paidUntilDateIso: effectivePaidUntil,
      hasActivePaymentRecord: true,
      syncedFromPayments: member.feeStatus !== 'al-dia',
    };
  }

  // 3. Member had payments in the ledger, all of which are now expired or voided
  if (paidTxs.length > 0 || voidedTxs.length > 0) {
    // Only keep green if there is an explicit future storedPaidUntil AND at least one non-voided payment
    if (
      paidTxs.length > 0 &&
      member.feeStatus === 'al-dia' &&
      storedPaidUntil &&
      !isMembershipExpiredByDate(storedPaidUntil, todayIso)
    ) {
      return {
        feeStatus: 'al-dia',
        paidUntilDateIso: storedPaidUntil,
        hasActivePaymentRecord: true,
        syncedFromPayments: false,
      };
    }
    const resolvedExpiredIso = latestPaidUntilFromTxs ?? storedPaidUntil;
    return {
      feeStatus: 'pendiente',
      paidUntilDateIso: resolvedExpiredIso,
      hasActivePaymentRecord: false,
      syncedFromPayments: member.feeStatus !== 'pendiente',
    };
  }

  // 4. No access transactions in current ledger window -> evaluate stored status + expiration date
  // Guard: a member with 0 € monthly fee, no paidUntilDateIso, and zero payments never paid -> MUST be red ('pendiente')
  if (member.feeStatus === 'al-dia' && !storedPaidUntil && member.monthlyFee === 0) {
    return {
      feeStatus: 'pendiente',
      paidUntilDateIso: undefined,
      hasActivePaymentRecord: false,
      syncedFromPayments: true,
    };
  }
  const fallbackEffective = resolveEffectiveFeeStatus(
    member.feeStatus,
    storedPaidUntil,
    todayIso
  );
  return {
    feeStatus: fallbackEffective,
    paidUntilDateIso: storedPaidUntil,
    hasActivePaymentRecord: false,
    syncedFromPayments: fallbackEffective !== member.feeStatus,
  };
}

export interface ClassDisciplineAccessResult {
  allowed: boolean;
  badgeText: string;
  reason: string;
}

/**
 * Enforces monthly discipline entitlement for class booking:
 * - Jiu-Jitsu classes require paid monthly Jiu-Jitsu (45 €/mes) OR paid PREMIUM (75 €/mes).
 * - Boxeo classes require paid monthly Boxeo (45 €/mes) OR paid PREMIUM (75 €/mes).
 * - Jumping Fitness requires an active paid membership ('al-dia').
 */
export function evaluateMemberClassDisciplineAccess(params: {
  profile: Pick<MemberProfile, 'tier' | 'feeStatus' | 'paidUntilDateIso' | 'billingDay'>;
  discipline: ClassDiscipline;
  paymentHistory?: AccountingTransaction[];
  todayIso?: string;
}): ClassDisciplineAccessResult {
  const { profile, discipline, paymentHistory = [] } = params;
  const todayIso = isValidIsoDate(params.todayIso)
    ? params.todayIso.trim()
    : getTodayLocalDateIso();
  const billingDay = profile.billingDay ?? 5;
  const effectiveStatus = resolveEffectiveFeeStatus(
    profile.feeStatus,
    profile.paidUntilDateIso,
    todayIso
  );
  const isPaid = effectiveStatus === 'al-dia';

  const hasActivePaidCategoryTx = (targetCat: 'jiu-jitsu' | 'boxeo' | 'premium'): boolean => {
    return paymentHistory.some((tx) => {
      if (tx.status !== 'cobrada') return false;
      const conceptLower = (tx.concept || '').toLowerCase();
      const matchesCat =
        tx.category === targetCat ||
        (targetCat === 'jiu-jitsu' && (conceptLower.includes('jiu-jitsu') || conceptLower.includes('jiujitsu'))) ||
        (targetCat === 'boxeo' && conceptLower.includes('boxeo')) ||
        (targetCat === 'premium' && conceptLower.includes('premium'));
      if (!matchesCat) return false;
      const untilIso = extractPaidUntilDateIsoFromTransaction(tx, billingDay);
      return Boolean(untilIso && !isMembershipExpiredByDate(untilIso, todayIso));
    });
  };

  const hasActivePremium =
    (isPaid && profile.tier === 'Premium') || hasActivePaidCategoryTx('premium');

  if (discipline === 'Jiu-Jitsu') {
    const hasActiveJiuJitsu =
      (isPaid && profile.tier === 'Jiu-Jitsu') || hasActivePaidCategoryTx('jiu-jitsu');
    if (hasActivePremium) {
      return {
        allowed: true,
        badgeText: 'Incluido en PREMIUM',
        reason: '',
      };
    }
    if (hasActiveJiuJitsu) {
      return {
        allowed: true,
        badgeText: 'Cuota Jiu-Jitsu activa',
        reason: '',
      };
    }
    return {
      allowed: false,
      badgeText: 'Plan no contratado',
      reason:
        'Para reservar clases de Jiu-Jitsu necesitas tener pagado el mes de Jiu-Jitsu (45 €/mes) o la membresía PREMIUM (75 €/mes). Contrátalo en Recepción.',
    };
  }

  if (discipline === 'Boxeo') {
    const hasActiveBoxeo =
      (isPaid && profile.tier === 'Boxeo') || hasActivePaidCategoryTx('boxeo');
    if (hasActivePremium) {
      return {
        allowed: true,
        badgeText: 'Incluido en PREMIUM',
        reason: '',
      };
    }
    if (hasActiveBoxeo) {
      return {
        allowed: true,
        badgeText: 'Cuota Boxeo activa',
        reason: '',
      };
    }
    return {
      allowed: false,
      badgeText: 'Plan no contratado',
      reason:
        'Para reservar clases de Boxeo necesitas tener pagado el mes de Boxeo (45 €/mes) o la membresía PREMIUM (75 €/mes). Contrátalo en Recepción.',
    };
  }

  if (isPaid) {
    return {
      allowed: true,
      badgeText: 'Incluido en tu cuota',
      reason: '',
    };
  }
  return {
    allowed: false,
    badgeText: 'Cuota pendiente',
    reason:
      'Tu cuota no está activa o ha caducado. Pasa por Recepción para renovar y volver a reservar clases.',
  };
}



