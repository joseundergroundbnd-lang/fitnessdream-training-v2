import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIXED_CASH_FLOAT_EUR,
  buildCashRegisterHistoryDays,
  buildDailyRevenueChartSeries,
  buildExactDenominationsForAmount,
  buildGymAccessToroPack,
  calculateMembershipQuote,
  computeDailyCashSummary,
  computeDrawerTotalFromDenominations,
  computeMemberPaymentSummary,
  consumeGymAccessToroToken,
  filterTransactionsForMember,
  matchesMemberSearchQuery,
  mergeOrAddGymAccessToroPack,
} from './accountingLogic';
import type { AccountingTransaction, DailyCashClosure } from '../types/gym';

test('calculateMembershipQuote applies official 44€, 115€, 10€, 25€ tariffs and 10% family/couple discount accurately', () => {
  const monthlySingle = calculateMembershipQuote({
    planId: 'mensual',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(monthlySingle.totalEur, 44);
  assert.equal(monthlySingle.appliedDiscountPct, 0);

  const monthlyCouple = calculateMembershipQuote({
    planId: 'mensual',
    peopleCount: 2,
    isFamilyOrCouple: true,
  });
  assert.equal(monthlyCouple.subtotalEur, 88);
  assert.equal(monthlyCouple.discountAmountEur, 8.8);
  assert.equal(monthlyCouple.totalEur, 79.2);
  assert.equal(monthlyCouple.perPersonEur, 39.6);

  const quarterlyFamily = calculateMembershipQuote({
    planId: 'trimestral',
    peopleCount: 3,
    isFamilyOrCouple: true,
  });
  assert.equal(quarterlyFamily.subtotalEur, 345);
  assert.equal(quarterlyFamily.discountAmountEur, 34.5);
  assert.equal(quarterlyFamily.totalEur, 310.5);

  const dayPass = calculateMembershipQuote({
    planId: 'pase-dia',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(dayPass.totalEur, 10);
  assert.equal(dayPass.tokensGrantedTotal, 1);

  const weekPass = calculateMembershipQuote({
    planId: 'pase-semana',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(weekPass.totalEur, 25);
  assert.equal(weekPass.tokensGrantedTotal, 7);
});

test('Toro con Mancuernas day/week packs grant 1 or 7 tokens and deduct cleanly on gym entry', () => {
  const dayPack = buildGymAccessToroPack('pase-dia');
  assert.equal(dayPack.discipline, 'Acceso Sala');
  assert.equal(dayPack.totalClasses, 1);
  assert.equal(dayPack.usedClasses, 0);

  const afterEntry1 = consumeGymAccessToroToken([dayPack]);
  assert.equal(afterEntry1.hasGymPass, true);
  assert.equal(afterEntry1.consumed, true);
  assert.equal(afterEntry1.remaining, 0);

  // Second entry on exhausted 1-day pass is denied
  const afterEntry2 = consumeGymAccessToroToken(afterEntry1.updated);
  assert.equal(afterEntry2.hasGymPass, true);
  assert.equal(afterEntry2.consumed, false);
  assert.equal(afterEntry2.remaining, 0);

  // Buying a 1-week pass tops up 7 fresh Toro con Mancuernas tokens
  const toppedUp = mergeOrAddGymAccessToroPack(afterEntry2.updated, 'pase-semana');
  assert.equal(toppedUp.length, 1);
  assert.equal(toppedUp[0].totalClasses, 7);
  assert.equal(toppedUp[0].usedClasses, 0);
});

test('computeDailyCashSummary reconciles 100€ fixed float, cash vs card totals, withdrawal, variance, and morning shift opening', () => {
  assert.equal(FIXED_CASH_FLOAT_EUR, 100);
  const txs: AccountingTransaction[] = [
    {
      id: 't1',
      receiptNumber: 'FD-001',
      dateIso: '2026-12-01',
      timeLabel: '09:00',
      memberCode: 'FD-0010',
      memberName: 'Ana Pérez',
      concept: 'Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'alta',
      recordedByName: 'Dirección',
      createdAtMs: 1000,
    },
    {
      id: 't2',
      receiptNumber: 'FD-002',
      dateIso: '2026-12-01',
      timeLabel: '11:00',
      memberCode: 'FD-0011',
      memberName: 'Luis Gil',
      concept: 'Cuota Trimestral',
      category: 'trimestral',
      paymentMethod: 'tarjeta',
      baseAmountEur: 115,
      discountPct: 0,
      finalAmountEur: 115,
      status: 'cobrada',
      source: 'tpv',
      recordedByName: 'Dirección',
      createdAtMs: 2000,
    },
    {
      id: 't3',
      receiptNumber: 'FD-003',
      dateIso: '2026-12-01',
      timeLabel: '12:00',
      memberCode: 'FD-0012',
      memberName: 'Anulada Test',
      concept: 'Error',
      category: 'otro',
      paymentMethod: 'efectivo',
      baseAmountEur: 10,
      discountPct: 0,
      finalAmountEur: 10,
      status: 'anulada',
      source: 'tpv',
      recordedByName: 'Dirección',
      createdAtMs: 3000,
    },
  ];

  // Exact drawer count = 100 float + 44 cash = 144 EUR
  const balanced = computeDailyCashSummary(txs, '2026-12-01', FIXED_CASH_FLOAT_EUR, 144);
  assert.equal(balanced.cashSalesEur, 44);
  assert.equal(balanced.cardSalesEur, 115);
  assert.equal(balanced.totalSalesEur, 159);
  assert.equal(balanced.expectedDrawerCashEur, 144);
  assert.equal(balanced.varianceEur, 0);
  assert.equal(balanced.isBalanced, true);
  assert.equal(balanced.cashToWithdrawEur, 44);
  assert.equal(balanced.voidedCount, 1);

  // Drawer short by 4 EUR
  const shortDrawer = computeDailyCashSummary(txs, '2026-12-01', FIXED_CASH_FLOAT_EUR, 140);
  assert.equal(shortDrawer.varianceEur, -4);
  assert.equal(shortDrawer.isBalanced, false);
  assert.equal(shortDrawer.cashToWithdrawEur, 40);

  // Opening a fresh morning shift after previous timestamps starts at 0,00 EUR sales & 100,00 EUR float
  const freshShift = computeDailyCashSummary(txs, '2026-12-01', FIXED_CASH_FLOAT_EUR, undefined, 5000);
  assert.equal(freshShift.cashSalesEur, 0);
  assert.equal(freshShift.cardSalesEur, 0);
  assert.equal(freshShift.totalSalesEur, 0);
  assert.equal(freshShift.expectedDrawerCashEur, 100);
  assert.equal(freshShift.activeCount, 0);

  // Denomination math round-trip
  const denoms = buildExactDenominationsForAmount(144.5);
  assert.equal(computeDrawerTotalFromDenominations(denoms), 144.5);
});

test('buildDailyRevenueChartSeries separates cash, card, and combined totals across days', () => {
  const refDate = new Date(2026, 11, 1); // 2026-12-01
  const txs: AccountingTransaction[] = [
    {
      id: 'c1',
      receiptNumber: 'R1',
      dateIso: '2026-12-01',
      timeLabel: '10:00',
      memberName: 'Socio 1',
      concept: 'Mensual',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'tpv',
      recordedByName: 'Dirección',
      createdAtMs: 1,
    },
    {
      id: 'c2',
      receiptNumber: 'R2',
      dateIso: '2026-11-30',
      timeLabel: '12:00',
      memberName: 'Socio 2',
      concept: 'Trimestral',
      category: 'trimestral',
      paymentMethod: 'tarjeta',
      baseAmountEur: 115,
      discountPct: 0,
      finalAmountEur: 115,
      status: 'cobrada',
      source: 'alta',
      recordedByName: 'Dirección',
      createdAtMs: 2,
    },
  ];

  const chart = buildDailyRevenueChartSeries(txs, 7, refDate);
  assert.equal(chart.days.length, 7);
  assert.equal(chart.periodCashEur, 44);
  assert.equal(chart.periodCardEur, 115);
  assert.equal(chart.periodTotalEur, 159);
  assert.equal(chart.cashSharePct + chart.cardSharePct, 100);
});

test('buildCashRegisterHistoryDays groups closed Z days and open days with per-day transactions sorted newest first', () => {
  const txs: AccountingTransaction[] = [
    {
      id: 'h1',
      receiptNumber: 'FD-01',
      dateIso: '2026-12-02',
      timeLabel: '09:30',
      memberId: 'uid_ana',
      memberCode: 'FD-0010',
      memberName: 'Ana Pérez',
      concept: 'Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'alta',
      recordedByName: 'Dirección',
      createdAtMs: 200,
    },
    {
      id: 'h2',
      receiptNumber: 'FD-02',
      dateIso: '2026-12-01',
      timeLabel: '18:00',
      memberId: 'uid_luis',
      memberCode: 'FD-0011',
      memberName: 'Luis Gil',
      concept: 'Cuota Trimestral',
      category: 'trimestral',
      paymentMethod: 'tarjeta',
      baseAmountEur: 115,
      discountPct: 0,
      finalAmountEur: 115,
      status: 'cobrada',
      source: 'tpv',
      recordedByName: 'Dirección',
      createdAtMs: 100,
    },
  ];
  const closures: DailyCashClosure[] = [
    {
      id: 'z_20261201',
      closureNumber: 'Z-20261201-01',
      dateIso: '2026-12-01',
      closedAtLabel: '22:00',
      closedAtIso: '2026-12-01T22:00:00.000Z',
      closedByName: 'Dirección',
      fixedFloatEur: 200,
      cashSalesEur: 0,
      cardSalesEur: 115,
      totalSalesEur: 115,
      cashCount: 0,
      cardCount: 1,
      expectedDrawerCashEur: 200,
      countedDrawerCashEur: 200,
      varianceEur: 0,
      cashToWithdrawEur: 0,
      paidMembersSummary: ['18:00 · Luis Gil · Cuota Trimestral · 115,00 € [Tarjeta]'],
      emailRecipients: ['fitnessdreamsbenidorm@gmail.com'],
      emailSent: true,
    },
  ];

  const days = buildCashRegisterHistoryDays(txs, closures);
  assert.equal(days.length, 2);
  assert.equal(days[0].dateIso, '2026-12-02');
  assert.equal(days[0].isClosed, false);
  assert.equal(days[0].totalSalesEur, 44);
  assert.equal(days[0].transactions.length, 1);

  assert.equal(days[1].dateIso, '2026-12-01');
  assert.equal(days[1].isClosed, true);
  assert.equal(days[1].closure?.closureNumber, 'Z-20261201-01');
  assert.equal(days[1].totalSalesEur, 115);
  assert.equal(days[1].transactions[0].memberName, 'Luis Gil');
});

test('filterTransactionsForMember matches by uid, memberCode, or normalized name and computes summary', () => {
  const txs: AccountingTransaction[] = [
    {
      id: 'm1',
      receiptNumber: 'FD-101',
      dateIso: '2026-12-02',
      timeLabel: '10:00',
      memberId: 'uid_alex',
      memberCode: 'FD-0042',
      memberName: 'Alex Navarro (@ToroAlex)',
      concept: 'Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'tarjeta',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'renovacion',
      recordedByName: 'Dirección',
      createdAtMs: 500,
    },
    {
      id: 'm2',
      receiptNumber: 'FD-090',
      dateIso: '2026-11-02',
      timeLabel: '09:00',
      memberCode: 'FD-0042',
      memberName: 'Alex Navarro',
      concept: 'Bono Toro Boxeo',
      category: 'bono-toro',
      paymentMethod: 'efectivo',
      baseAmountEur: 40,
      discountPct: 0,
      finalAmountEur: 40,
      status: 'cobrada',
      source: 'bono',
      recordedByName: 'Dirección',
      createdAtMs: 300,
    },
    {
      id: 'm3',
      receiptNumber: 'FD-080',
      dateIso: '2026-11-01',
      timeLabel: '12:00',
      memberId: 'uid_other',
      memberCode: 'FD-0099',
      memberName: 'Otro Socio',
      concept: 'Cuota Mensual',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'tpv',
      recordedByName: 'Dirección',
      createdAtMs: 200,
    },
  ];

  const alexTxs = filterTransactionsForMember(txs, {
    uid: 'uid_alex',
    memberCode: 'FD-0042',
    memberName: 'Alex Navarro',
  });
  assert.equal(alexTxs.length, 2);
  assert.equal(alexTxs[0].id, 'm1');
  assert.equal(alexTxs[1].id, 'm2');

  const summary = computeMemberPaymentSummary(alexTxs);
  assert.equal(summary.totalPaidEur, 84);
  assert.equal(summary.paymentsCount, 2);
  assert.equal(summary.lastPaymentDateIso, '2026-12-02');
  assert.equal(summary.lastPaymentMethod, 'tarjeta');
});

test('matchesMemberSearchQuery finds members by name, alias, full code, or plain member number', () => {
  const jesus = {
    name: 'Jesús García',
    alias: 'JesusFit',
    memberCode: 'FD-0007',
    memberNumber: 7,
    phone: '611 223 344',
  };
  assert.equal(matchesMemberSearchQuery(jesus, '7'), true);
  assert.equal(matchesMemberSearchQuery(jesus, '007'), true);
  assert.equal(matchesMemberSearchQuery(jesus, '0007'), true);
  assert.equal(matchesMemberSearchQuery(jesus, 'FD-0007'), true);
  assert.equal(matchesMemberSearchQuery(jesus, '#7'), true);
  assert.equal(matchesMemberSearchQuery(jesus, 'jesus'), true);
  assert.equal(matchesMemberSearchQuery(jesus, '8'), false);
});

