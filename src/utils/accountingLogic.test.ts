import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIXED_CASH_FLOAT_EUR,
  buildDailyRevenueChartSeries,
  buildExactDenominationsForAmount,
  buildGymAccessToroPack,
  calculateMembershipQuote,
  computeDailyCashSummary,
  computeDrawerTotalFromDenominations,
  consumeGymAccessToroToken,
  mergeOrAddGymAccessToroPack,
} from './accountingLogic';
import type { AccountingTransaction } from '../types/gym';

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

test('computeDailyCashSummary reconciles 200€ fixed float, cash vs card totals, withdrawal, and variance', () => {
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
      createdAtMs: 1,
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
      createdAtMs: 2,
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
      createdAtMs: 3,
    },
  ];

  // Exact drawer count = 200 float + 44 cash = 244 EUR
  const balanced = computeDailyCashSummary(txs, '2026-12-01', FIXED_CASH_FLOAT_EUR, 244);
  assert.equal(balanced.cashSalesEur, 44);
  assert.equal(balanced.cardSalesEur, 115);
  assert.equal(balanced.totalSalesEur, 159);
  assert.equal(balanced.expectedDrawerCashEur, 244);
  assert.equal(balanced.varianceEur, 0);
  assert.equal(balanced.isBalanced, true);
  assert.equal(balanced.cashToWithdrawEur, 44);
  assert.equal(balanced.voidedCount, 1);

  // Drawer short by 4 EUR
  const shortDrawer = computeDailyCashSummary(txs, '2026-12-01', FIXED_CASH_FLOAT_EUR, 240);
  assert.equal(shortDrawer.varianceEur, -4);
  assert.equal(shortDrawer.isBalanced, false);
  assert.equal(shortDrawer.cashToWithdrawEur, 40);

  // Denomination math round-trip
  const denoms = buildExactDenominationsForAmount(244.5);
  assert.equal(computeDrawerTotalFromDenominations(denoms), 244.5);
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
