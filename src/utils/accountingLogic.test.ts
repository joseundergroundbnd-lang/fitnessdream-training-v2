import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIXED_CASH_FLOAT_EUR,
  buildBillingPeriodConcept,
  buildBillingPeriodNote,
  buildCashRegisterHistoryDays,
  buildDailyRevenueChartSeries,
  buildExactDenominationsForAmount,
  buildGymAccessToroPack,
  buildInvoiceNoticeMessageText,
  buildNextInvoiceNumber,
  buildPurchaseTicketMessageText,
  calculateMembershipQuote,
  calculatePosCartTotals,
  calculateSpanishInvoiceBreakdown,
  computeDailyCashSummary,
  computeDrawerTotalFromDenominations,
  computeMemberAdvanceCoverage,
  computeMemberPaymentSummary,
  computePaidUntilDateIsoForBillingPeriod,
  consumeGymAccessToroToken,
  evaluateMemberClassDisciplineAccess,
  extractBillingPeriodKeyFromTransaction,
  extractPaidUntilDateIsoFromTransaction,
  filterInvoicesForMember,
  filterTransactionsForMember,
  findCanonicalMemberForId,
  findUnlinkedPilotDuplicates,
  getBillingPeriodOptions,
  matchesMemberSearchQuery,
  mergeOrAddGymAccessToroPack,
  mergeOrAddToroClassPacks,
  reconcileMemberPaymentQrState,
  resolvePaidUntilDateForSale,
  splitGroupQuoteAmongMembers,
} from './accountingLogic';
import type { AccountingTransaction, DailyCashClosure, MemberInvoice } from '../types/gym';

test('calculateMembershipQuote applies official 45€, 115€, 205€, 350€, 10€, 25€ tariffs and 10% family/couple discount accurately', () => {
  const monthlySingle = calculateMembershipQuote({
    planId: 'mensual',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(monthlySingle.totalEur, 45);
  assert.equal(monthlySingle.appliedDiscountPct, 0);

  const monthlyCouple = calculateMembershipQuote({
    planId: 'mensual',
    peopleCount: 2,
    isFamilyOrCouple: true,
  });
  assert.equal(monthlyCouple.subtotalEur, 90);
  assert.equal(monthlyCouple.discountAmountEur, 9);
  assert.equal(monthlyCouple.totalEur, 81);
  assert.equal(monthlyCouple.perPersonEur, 40.5);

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

test('splitGroupQuoteAmongMembers divides family/group totals to the exact cent across all members', () => {
  const couple = splitGroupQuoteAmongMembers(79.2, 88, 2);
  assert.equal(couple.length, 2);
  assert.equal(couple[0].finalAmountEur, 39.6);
  assert.equal(couple[1].finalAmountEur, 39.6);
  assert.equal(couple[0].baseAmountEur, 44);

  const trio = splitGroupQuoteAmongMembers(100, 111.11, 3);
  assert.equal(trio.length, 3);
  const sumFinal = Math.round(trio.reduce((s, x) => s + x.finalAmountEur, 0) * 100);
  const sumBase = Math.round(trio.reduce((s, x) => s + x.baseAmountEur, 0) * 100);
  assert.equal(sumFinal, 10000);
  assert.equal(sumBase, 11111);
  assert.equal(trio[0].finalAmountEur, 33.34);
  assert.equal(trio[1].finalAmountEur, 33.33);
  assert.equal(trio[2].finalAmountEur, 33.33);
});

test('calculateSpanishInvoiceBreakdown and buildNextInvoiceNumber compute IVA 21% and sequential FAC codes', () => {
  const br = calculateSpanishInvoiceBreakdown(44, 21);
  assert.equal(br.totalEur, 44);
  assert.equal(br.subtotalBaseEur, 36.36);
  assert.equal(br.taxAmountEur, 7.64);
  assert.equal(Math.round((br.subtotalBaseEur + br.taxAmountEur) * 100), 4400);

  assert.equal(buildNextInvoiceNumber('2026-12-03', []), 'FAC-2026-0001');

  const sampleInv: MemberInvoice = {
    id: 'inv_1',
    invoiceNumber: 'FAC-2026-0007',
    dateIso: '2026-12-03',
    timeLabel: '10:30',
    issuerName: 'FitnessDreams Benidorm',
    issuerCif: '',
    issuerAddress: 'Benidorm',
    issuerEmail: 'fitnessdream472@gmail.com',
    memberId: 'uid_jose',
    memberCode: 'FD-0001',
    memberName: 'José Hernández',
    concept: 'Cuota Mensual',
    paymentMethod: 'tarjeta',
    taxRatePct: 21,
    subtotalBaseEur: 36.36,
    taxAmountEur: 7.64,
    totalEur: 44,
    createdByName: 'Dirección',
    createdAtMs: 1000,
  };
  assert.equal(buildNextInvoiceNumber('2026-12-03', [sampleInv]), 'FAC-2026-0008');
  assert.equal(filterInvoicesForMember([sampleInv], { memberId: 'uid_jose' }).length, 1);
  const pilotInv: MemberInvoice = {
    ...sampleInv,
    id: 'inv_pilot',
    memberId: 'pilot_1765123456_abc',
    memberCode: 'FD-0018',
    memberName: 'Marcos Villas',
  };
  assert.equal(
    filterInvoicesForMember([pilotInv], {
      uid: 'uid_marcos_claimed',
      receptionSourceId: 'pilot_1765123456_abc',
    }).length,
    1
  );

  const noticeText = buildInvoiceNoticeMessageText(sampleInv);
  assert.match(noticeText, /FAC-2026-0007/);
  assert.match(noticeText, /44,00 €/);
});

test('buildPurchaseTicketMessageText formats receipt number, concept, method, and total for member chat', () => {
  const tx: AccountingTransaction = {
    id: 'tx_msg_1',
    receiptNumber: 'FD-261203-004',
    dateIso: '2026-12-03',
    timeLabel: '11:15',
    memberId: 'uid_unai',
    memberCode: 'FD-0003',
    memberName: 'Unai Martínez',
    concept: 'Cuota Mensual (Familia -10%)',
    category: 'mensualidad',
    paymentMethod: 'efectivo',
    baseAmountEur: 44,
    discountPct: 10,
    discountLabel: 'Pareja / Familia -10%',
    finalAmountEur: 39.6,
    status: 'cobrada',
    source: 'tpv',
    recordedByName: 'Dirección',
    createdAtMs: 5000,
  };
  const text = buildPurchaseTicketMessageText(tx);
  assert.match(text, /TICKET DE COMPRA/);
  assert.match(text, /FD-261203-004/);
  assert.match(text, /39,60 €/);
  assert.match(text, /-10%/);
});

test('billing period helpers support early advance payments across year rollover without double-charge conflicts', () => {
  const decRef = new Date(2026, 11, 20); // 2026-12-20
  const options = getBillingPeriodOptions(decRef, 2);
  assert.equal(options.length, 3);
  assert.equal(options[0].key, '2026-12');
  assert.equal(options[0].isAdvance, false);
  assert.equal(options[0].monthLabel, 'Diciembre 2026');
  assert.equal(options[1].key, '2027-01');
  assert.equal(options[1].isAdvance, true);
  assert.equal(options[1].monthLabel, 'Enero 2027');
  assert.equal(options[2].key, '2027-02');

  const advConcept = buildBillingPeriodConcept('Cuota Mensual', options[1]);
  assert.equal(advConcept, 'Cuota Mensual · Adelanto Enero 2027');
  assert.ok(advConcept.length <= 155);

  const advNote = buildBillingPeriodNote('Pagado antes del día 5', options[1]);
  assert.match(advNote ?? '', /\[Periodo:2027-01\]/);

  const txs: AccountingTransaction[] = [
    {
      id: 'tx_dec',
      receiptNumber: 'FD-261205-001',
      dateIso: '2026-12-05',
      timeLabel: '10:00',
      memberId: 'uid_jose',
      memberCode: 'FD-0001',
      memberName: 'José Martínez Cervera',
      concept: buildBillingPeriodConcept('Cuota Mensual', options[0]),
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'renovacion',
      recordedByName: 'Dirección',
      notes: buildBillingPeriodNote(undefined, options[0]),
      createdAtMs: 1000,
    },
  ];

  assert.equal(extractBillingPeriodKeyFromTransaction(txs[0]), '2026-12');

  const covBeforeAdvance = computeMemberAdvanceCoverage(
    txs,
    { memberId: 'uid_jose', memberCode: 'FD-0001', billingDay: 5 },
    decRef
  );
  assert.equal(covBeforeAdvance.isCurrentMonthPaid, true);
  assert.equal(covBeforeAdvance.hasAdvancePayment, false);
  assert.equal(covBeforeAdvance.nextUnpaidPeriod.key, '2027-01');
  assert.equal(covBeforeAdvance.nextUnpaidPeriod.isAdvance, true);
  assert.equal(covBeforeAdvance.nextDueDateLabel, 'Día 5 de Enero 2027');

  // Now member pays January 2027 early on Dec 20
  txs.push({
    id: 'tx_jan_adv',
    receiptNumber: 'FD-261220-002',
    dateIso: '2026-12-20',
    timeLabel: '18:00',
    memberId: 'uid_jose',
    memberCode: 'FD-0001',
    memberName: 'José Martínez Cervera',
    concept: advConcept,
    category: 'mensualidad',
    paymentMethod: 'tarjeta',
    baseAmountEur: 44,
    discountPct: 0,
    finalAmountEur: 44,
    status: 'cobrada',
    source: 'tpv',
    recordedByName: 'Dirección',
    notes: advNote,
    createdAtMs: 2000,
  });

  assert.equal(extractBillingPeriodKeyFromTransaction(txs[1]), '2027-01');

  const covAfterAdvance = computeMemberAdvanceCoverage(
    txs,
    { memberId: 'uid_jose', memberCode: 'FD-0001', billingDay: 5 },
    decRef
  );
  assert.equal(covAfterAdvance.hasAdvancePayment, true);
  assert.equal(covAfterAdvance.latestCoveredMonthKey, '2027-01');
  assert.equal(covAfterAdvance.latestCoveredMonthLabel, 'Enero 2027');
  assert.equal(covAfterAdvance.nextUnpaidPeriod.key, '2027-02');
  assert.equal(covAfterAdvance.nextDueDateLabel, 'Día 5 de Febrero 2027');
});

test('mergeOrAddToroClassPacks adds new Toro discipline packs and tops up remaining classes without losing existing passes', () => {
  const initial = mergeOrAddToroClassPacks([], [
    {
      discipline: 'Boxeo',
      totalClasses: 8,
      packTitle: 'Bono 8 clases · Boxeo',
      avatarUrl: '/images/toro-boxeo.png',
    },
    {
      discipline: 'Jiu-Jitsu',
      totalClasses: 4,
      packTitle: 'Bono 4 clases · Jiu-Jitsu',
      avatarUrl: '/images/toro-bjj.png',
    },
  ]);
  assert.equal(initial.length, 2);
  assert.equal(initial[0].discipline, 'Boxeo');
  assert.equal(initial[0].totalClasses, 8);
  assert.equal(initial[0].usedClasses, 0);
  assert.equal(initial[1].discipline, 'Jiu-Jitsu');
  assert.equal(initial[1].totalClasses, 4);

  // Member uses 3 Boxeo classes, then buys another 8-class Boxeo pack in MEMBRESIAS y TPV
  const afterUsage = initial.map((p) =>
    p.discipline === 'Boxeo' ? { ...p, usedClasses: 3 } : p
  );
  const toppedUp = mergeOrAddToroClassPacks(afterUsage, [
    {
      discipline: 'Boxeo',
      totalClasses: 8,
      packTitle: 'Bono 8 clases · Boxeo',
      avatarUrl: '/images/toro-boxeo.png',
    },
    {
      discipline: 'Jumping Fitness',
      totalClasses: 10,
      packTitle: 'Bono 10 clases · Jumping Fitness',
      avatarUrl: '/images/toro-jumping.png',
    },
  ]);
  assert.equal(toppedUp.length, 3);
  const boxeo = toppedUp.find((p) => p.discipline === 'Boxeo');
  assert.ok(boxeo);
  assert.equal(boxeo.totalClasses, 16); // 8 previous + 8 new
  assert.equal(boxeo.usedClasses, 3); // attendance history preserved
  assert.equal(boxeo.totalClasses - boxeo.usedClasses, 13); // 5 remaining + 8 new
  const jumping = toppedUp.find((p) => p.discipline === 'Jumping Fitness');
  assert.ok(jumping);
  assert.equal(jumping.totalClasses, 10);
});

test('calculatePosCartTotals sums cuota + taquilla 5€ + bonos Toro + Fit Cafe accurately with optional discount', () => {
  const combo = calculatePosCartTotals({
    hasPlan: true,
    planAmountEur: 44,
    includeLocker: true,
    lockerAmountEur: 5,
    bonosSubtotalEur: 45,
    includeFitCafe: false,
    fitCafeAmountEur: 6,
    discountPct: 0,
  });
  assert.equal(combo.planEur, 44);
  assert.equal(combo.lockerEur, 5);
  assert.equal(combo.bonosEur, 45);
  assert.equal(combo.fitCafeEur, 0);
  assert.equal(combo.grossTotalEur, 94);
  assert.equal(combo.finalTotalEur, 94);

  const discounted = calculatePosCartTotals({
    hasPlan: true,
    planAmountEur: 44,
    includeLocker: true,
    lockerAmountEur: 5,
    bonosSubtotalEur: 45,
    includeFitCafe: true,
    fitCafeAmountEur: 6,
    discountPct: 10,
  });
  assert.equal(discounted.grossTotalEur, 100);
  assert.equal(discounted.discountAmountEur, 10);
  assert.equal(discounted.finalTotalEur, 90);

  const noPlan = calculatePosCartTotals({
    hasPlan: false,
    planAmountEur: 44,
    includeLocker: true,
    lockerAmountEur: 5,
    bonosSubtotalEur: 45,
    includeFitCafe: false,
    fitCafeAmountEur: 6,
    discountPct: 0,
  });
  assert.equal(noPlan.planEur, 0);
  assert.equal(noPlan.grossTotalEur, 50);
  assert.equal(noPlan.finalTotalEur, 50);
});

test('reconcileMemberPaymentQrState turns QR green for advance payments (e.g. Jose paid through February) and current-month payments even if stored feeStatus was pendiente', () => {
  assert.equal(
    computePaidUntilDateIsoForBillingPeriod('2027-02', 'mensualidad', 5, '2026-12-05'),
    '2027-03-05'
  );

  const txs: AccountingTransaction[] = [
    {
      id: 'tx_jose_feb',
      receiptNumber: 'FD-261205-010',
      dateIso: '2026-12-05',
      timeLabel: '10:30',
      memberId: 'old_uid_jose',
      memberCode: '#0001',
      memberName: 'José Martínez Cervera (@JoseCervera)',
      concept: 'Cuota Mensual · Adelanto Febrero 2027',
      category: 'mensualidad',
      paymentMethod: 'efectivo',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'renovacion',
      recordedByName: 'Dirección',
      notes: 'Cobro adelantado · [Periodo:2027-02]',
      createdAtMs: 1000,
    },
    {
      id: 'tx_javi_dec',
      receiptNumber: 'FD-261205-011',
      dateIso: '2026-12-04',
      timeLabel: '11:00',
      memberId: 'uid_javi',
      memberCode: 'FD-0002',
      memberName: 'Javi Busta (@CoachJavi)',
      concept: 'Cuota Mensual · Diciembre 2026',
      category: 'mensualidad',
      paymentMethod: 'tarjeta',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'tpv',
      recordedByName: 'Dirección',
      notes: 'Fin mes pagado / próximo pago: 04/01/2027 · [Periodo:2026-12]',
      createdAtMs: 2000,
    },
  ];

  // Even if an older TPV note had a shorter date, advance February 2027 period resolves to 2027-03-05
  assert.equal(extractPaidUntilDateIsoFromTransaction(txs[0], 5), '2027-03-05');

  // José matched by normalized name (stripping @alias) & code (#0001 <-> FD-0001)
  const joseReconciled = reconcileMemberPaymentQrState(
    {
      id: 'new_gmail_uid_jose',
      memberCode: 'FD-0001',
      name: 'José Martínez Cervera',
      billingDay: 5,
      feeStatus: 'pendiente',
      paidUntilDateIso: '2026-12-01',
    },
    txs,
    '2026-12-05'
  );
  assert.equal(joseReconciled.feeStatus, 'al-dia');
  assert.equal(joseReconciled.paidUntilDateIso, '2027-03-05');
  assert.equal(joseReconciled.hasActivePaymentRecord, true);
  assert.equal(joseReconciled.syncedFromPayments, true);

  // Javi Busta paid current period while stored feeStatus was stuck in pendiente -> QR turns GREEN
  const javiReconciled = reconcileMemberPaymentQrState(
    {
      id: 'uid_javi',
      memberCode: 'FD-0002',
      name: 'Javi Busta',
      billingDay: 5,
      feeStatus: 'pendiente',
      paidUntilDateIso: undefined,
    },
    txs,
    '2026-12-05'
  );
  assert.equal(javiReconciled.feeStatus, 'al-dia');
  assert.equal(javiReconciled.paidUntilDateIso, '2027-01-05');
  assert.equal(javiReconciled.syncedFromPayments, true);

  // When the payment is voided (anulada), QR immediately returns to RED ('pendiente')
  const voidedTxs: AccountingTransaction[] = txs.map((tx) =>
    tx.id === 'tx_javi_dec' ? { ...tx, status: 'anulada' } : tx
  );
  const javiAfterVoid = reconcileMemberPaymentQrState(
    {
      id: 'uid_javi',
      memberCode: 'FD-0002',
      name: 'Javi Busta',
      billingDay: 5,
      feeStatus: 'al-dia',
      paidUntilDateIso: '2027-01-05',
    },
    voidedTxs,
    '2026-12-05'
  );
  assert.equal(javiAfterVoid.feeStatus, 'pendiente');
  assert.equal(javiAfterVoid.hasActivePaymentRecord, false);

  // When today reaches or passes paidUntilDateIso, QR automatically locks RED ('pendiente')
  const joseExpired = reconcileMemberPaymentQrState(
    {
      id: 'new_gmail_uid_jose',
      memberCode: 'FD-0001',
      name: 'José Martínez Cervera',
      billingDay: 5,
      feeStatus: 'al-dia',
      paidUntilDateIso: '2027-03-05',
    },
    txs,
    '2027-03-05'
  );
  assert.equal(joseExpired.feeStatus, 'pendiente');

  // Unpaid member with 0 € monthlyFee, no paidUntilDateIso, and no payments NEVER stays green
  const unpaidMember = reconcileMemberPaymentQrState(
    {
      id: 'uid_ricardo',
      memberCode: 'FD-0010',
      name: 'Ricardo Iborra',
      billingDay: 5,
      feeStatus: 'al-dia',
      monthlyFee: 0,
      paidUntilDateIso: undefined,
    },
    txs,
    '2026-12-08'
  );
  assert.equal(unpaidMember.feeStatus, 'pendiente');
  assert.equal(unpaidMember.syncedFromPayments, true);
});

test('findCanonicalMemberForId resolves superseded pilot_* reception IDs to the claimed Google UID', () => {
  const members = [
    { id: 'google_uid_iphone_1', uid: 'google_uid_iphone_1', receptionSourceId: 'pilot_abc123' },
    { id: 'google_uid_other', uid: 'google_uid_other', receptionSourceId: 'pilot_xyz999' },
  ];

  // Charging via stale pilot_* ID transparently resolves to the claimed iPhone Google UID
  const matchedViaReception = findCanonicalMemberForId('pilot_abc123', members);
  assert.equal(matchedViaReception?.id, 'google_uid_iphone_1');

  // Direct UID still resolves cleanly
  const matchedDirect = findCanonicalMemberForId('google_uid_other', members);
  assert.equal(matchedDirect?.id, 'google_uid_other');

  // Unknown ID returns null
  assert.equal(findCanonicalMemberForId('pilot_missing', members), null);
});

test('resolvePaidUntilDateForSale guarantees a strictly future expiration date on membership charge and honors Trimestral / explicit TPV dates', () => {
  const today = '2026-12-06';

  // Standard monthly charge immediately produces a future date (> today)
  const monthly = resolvePaidUntilDateForSale({
    categoryOrTier: 'mensualidad',
    shouldActivateQr: true,
    todayIso: today,
  });
  assert.ok(monthly && monthly > today);
  assert.equal(monthly, '2027-01-06');

  // Capitalized tier 'Trimestral' still computes +3 months cleanly
  const quarterly = resolvePaidUntilDateForSale({
    categoryOrTier: 'Trimestral',
    shouldActivateQr: true,
    todayIso: today,
  });
  assert.equal(quarterly, '2027-03-06');

  // Week pass and day pass produce strictly future coverage dates
  assert.equal(
    resolvePaidUntilDateForSale({
      categoryOrTier: 'pase-semana',
      shouldActivateQr: true,
      todayIso: today,
    }),
    '2026-12-13'
  );
  assert.equal(
    resolvePaidUntilDateForSale({
      categoryOrTier: 'pase-dia',
      shouldActivateQr: true,
      todayIso: today,
    }),
    '2026-12-07'
  );

  // Even if someone accidentally passes today or a past date in the TPV date picker, a membership charge still grants future QR validity
  const guardedPastExplicit = resolvePaidUntilDateForSale({
    explicitPaidUntilIso: '2026-12-06',
    categoryOrTier: 'mensualidad',
    shouldActivateQr: true,
    todayIso: today,
  });
  assert.ok(guardedPastExplicit && guardedPastExplicit > today);

  // Explicit future date (e.g. paid ahead through March) is preserved and never shortened
  const explicitFuture = resolvePaidUntilDateForSale({
    explicitPaidUntilIso: '2027-03-15',
    derivedFromTxIso: '2027-01-06',
    existingPaidUntilIso: '2027-01-06',
    categoryOrTier: 'mensualidad',
    shouldActivateQr: true,
    todayIso: today,
  });
  assert.equal(explicitFuture, '2027-03-15');
});

test('reconcileMemberPaymentQrState immediately activates green QR for newly claimed iPhone member whose receipt was recorded on pilot_* receptionSourceId and auto-locks red on expiration', () => {
  const txs: AccountingTransaction[] = [
    {
      id: 'tx_iphone_member',
      receiptNumber: 'FD-261206-001',
      dateIso: '2026-12-06',
      timeLabel: '10:15',
      memberId: 'pilot_new_iphone_001',
      memberCode: 'FD-0055',
      memberName: 'Carlos Nuevo',
      concept: 'Cuota Mensual · Diciembre 2026',
      category: 'mensualidad',
      paymentMethod: 'tarjeta',
      baseAmountEur: 44,
      discountPct: 0,
      finalAmountEur: 44,
      status: 'cobrada',
      source: 'tpv',
      recordedByName: 'Dirección',
      notes: 'Fin mes pagado / próximo pago: 06/01/2027 · [Periodo:2026-12]',
      createdAtMs: 1000,
    },
  ];

  // Member registered on iPhone with Google UID and different display name/alias, linked via receptionSourceId
  const activeToday = reconcileMemberPaymentQrState(
    {
      id: 'google_uid_carlos_iphone',
      receptionSourceId: 'pilot_new_iphone_001',
      memberCode: 'FD-0055',
      name: 'Carlos G. (iPhone)',
      billingDay: 6,
      feeStatus: 'pendiente',
      paidUntilDateIso: undefined,
    },
    txs,
    '2026-12-06'
  );
  assert.equal(activeToday.feeStatus, 'al-dia');
  assert.equal(activeToday.paidUntilDateIso, '2027-01-06');
  assert.equal(activeToday.hasActivePaymentRecord, true);

  // Day before expiration: still GREEN
  const dayBeforeExpiry = reconcileMemberPaymentQrState(
    {
      id: 'google_uid_carlos_iphone',
      receptionSourceId: 'pilot_new_iphone_001',
      memberCode: 'FD-0055',
      name: 'Carlos G. (iPhone)',
      billingDay: 6,
      feeStatus: 'al-dia',
      paidUntilDateIso: '2027-01-06',
    },
    txs,
    '2027-01-05'
  );
  assert.equal(dayBeforeExpiry.feeStatus, 'al-dia');

  // On expiration date (no renewal paid): automatically locks RED ('pendiente')
  const onExpiryDate = reconcileMemberPaymentQrState(
    {
      id: 'google_uid_carlos_iphone',
      receptionSourceId: 'pilot_new_iphone_001',
      memberCode: 'FD-0055',
      name: 'Carlos G. (iPhone)',
      billingDay: 6,
      feeStatus: 'al-dia',
      paidUntilDateIso: '2027-01-06',
    },
    txs,
    '2027-01-06'
  );
  assert.equal(onExpiryDate.feeStatus, 'pendiente');
});

test('new GYM Semestral/Anual, Jiu-Jitsu, Boxeo, PREMIUM tariffs, discounts (Jubilado -10%, Cuerpos Seguridad -20%), and Cortesía Taquilla 0€ calculate cleanly', () => {
  const semestral = calculateMembershipQuote({
    planId: 'semestral',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(semestral.totalEur, 205);

  const anual = calculateMembershipQuote({
    planId: 'anual',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(anual.totalEur, 350);

  const bjj = calculateMembershipQuote({
    planId: 'jiu-jitsu',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(bjj.totalEur, 45);

  const boxeo = calculateMembershipQuote({
    planId: 'boxeo',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(boxeo.totalEur, 45);

  const premium = calculateMembershipQuote({
    planId: 'premium',
    peopleCount: 1,
    isFamilyOrCouple: false,
  });
  assert.equal(premium.totalEur, 75);

  // Semestral (+6m) and Anual (+12m) coverage dates
  assert.equal(
    resolvePaidUntilDateForSale({
      categoryOrTier: 'semestral',
      shouldActivateQr: true,
      todayIso: '2026-12-06',
    }),
    '2027-06-06'
  );
  assert.equal(
    resolvePaidUntilDateForSale({
      categoryOrTier: 'anual',
      shouldActivateQr: true,
      todayIso: '2026-12-06',
    }),
    '2027-12-06'
  );

  // Jubilado -10% on GYM Anual (350 € -> 315 €)
  const jubiladoAnual = calculatePosCartTotals({
    hasPlan: true,
    planAmountEur: 350,
    includeLocker: false,
    lockerAmountEur: 5,
    bonosSubtotalEur: 0,
    includeFitCafe: false,
    fitCafeAmountEur: 0,
    discountPct: 10,
  });
  assert.equal(jubiladoAnual.discountAmountEur, 35);
  assert.equal(jubiladoAnual.finalTotalEur, 315);

  // Cuerpos de Seguridad -20% on GYM Mensual (45 € -> 36 €) + Cortesía Taquilla (0 €)
  const cuerposConCortesia = calculatePosCartTotals({
    hasPlan: true,
    planAmountEur: 45,
    includeLocker: true,
    lockerAmountEur: 5,
    lockerCourtesy: true,
    bonosSubtotalEur: 0,
    includeFitCafe: false,
    fitCafeAmountEur: 0,
    discountPct: 20,
  });
  assert.equal(cuerposConCortesia.lockerEur, 0);
  assert.equal(cuerposConCortesia.grossTotalEur, 45);
  assert.equal(cuerposConCortesia.discountAmountEur, 9);
  assert.equal(cuerposConCortesia.finalTotalEur, 36);
});

test('multi-month memberships (Trimestral 3m, Semestral 6m, Anual 12m) anchor exact next payment dates', () => {
  assert.equal(
    computePaidUntilDateIsoForBillingPeriod('2026-12', 'trimestral', 5, '2026-12-07', 'GYM Trimestral'),
    '2027-03-07'
  );
  assert.equal(
    computePaidUntilDateIsoForBillingPeriod('2026-12', 'semestral', 5, '2026-12-07', 'GYM Semestral'),
    '2027-06-07'
  );
  assert.equal(
    computePaidUntilDateIsoForBillingPeriod('2026-12', 'anual', 5, '2026-12-07', 'GYM Anual'),
    '2027-12-07'
  );
  // Concept hint fallback when legacy category is mensualidad but concept says Semestral
  assert.equal(
    computePaidUntilDateIsoForBillingPeriod('2026-12', 'mensualidad', 5, '2026-12-07', 'Cuota Semestral 6 meses'),
    '2027-06-07'
  );
});

test('evaluateMemberClassDisciplineAccess gates Jiu-Jitsu and Boxeo to contracted monthly activity or PREMIUM', () => {
  const gymOnlyMember = {
    tier: 'Trimestral' as const,
    feeStatus: 'al-dia' as const,
    paidUntilDateIso: '2027-03-07',
    billingDay: 5,
  };
  assert.equal(
    evaluateMemberClassDisciplineAccess({
      profile: gymOnlyMember,
      discipline: 'Jiu-Jitsu',
      paymentHistory: [],
      todayIso: '2026-12-07',
    }).allowed,
    false
  );
  assert.equal(
    evaluateMemberClassDisciplineAccess({
      profile: gymOnlyMember,
      discipline: 'Boxeo',
      paymentHistory: [],
      todayIso: '2026-12-07',
    }).allowed,
    false
  );
  assert.equal(
    evaluateMemberClassDisciplineAccess({
      profile: gymOnlyMember,
      discipline: 'Jumping Fitness',
      paymentHistory: [],
      todayIso: '2026-12-07',
    }).allowed,
    true
  );

  // Member with paid Jiu-Jitsu monthly plan -> allowed for Jiu-Jitsu, blocked for Boxeo
  const bjjMember = {
    tier: 'Jiu-Jitsu' as const,
    feeStatus: 'al-dia' as const,
    paidUntilDateIso: '2027-01-07',
    billingDay: 5,
  };
  assert.equal(
    evaluateMemberClassDisciplineAccess({
      profile: bjjMember,
      discipline: 'Jiu-Jitsu',
      paymentHistory: [],
      todayIso: '2026-12-07',
    }).allowed,
    true
  );
  assert.equal(
    evaluateMemberClassDisciplineAccess({
      profile: bjjMember,
      discipline: 'Boxeo',
      paymentHistory: [],
      todayIso: '2026-12-07',
    }).allowed,
    false
  );

  // Member with paid PREMIUM -> allowed for both Jiu-Jitsu and Boxeo
  const premiumMember = {
    tier: 'Premium' as const,
    feeStatus: 'al-dia' as const,
    paidUntilDateIso: '2027-01-07',
    billingDay: 5,
  };
  assert.equal(
    evaluateMemberClassDisciplineAccess({
      profile: premiumMember,
      discipline: 'Jiu-Jitsu',
      paymentHistory: [],
      todayIso: '2026-12-07',
    }).allowed,
    true
  );
  assert.equal(
    evaluateMemberClassDisciplineAccess({
      profile: premiumMember,
      discipline: 'Boxeo',
      paymentHistory: [],
      todayIso: '2026-12-07',
    }).allowed,
    true
  );

  // Expired PREMIUM member -> blocked once due date arrives
  assert.equal(
    evaluateMemberClassDisciplineAccess({
      profile: premiumMember,
      discipline: 'Jiu-Jitsu',
      paymentHistory: [],
      todayIso: '2027-01-07',
    }).allowed,
    false
  );
});

test('findCanonicalMemberForId prefers real Google UID over pilot_* placeholder even when both exist or Gmail link was missing (accent-insensitive full name)', () => {
  const members = [
    {
      id: 'pilot_1765200000_abcd',
      uid: 'pilot_1765200000_abcd',
      memberCode: 'FD-0061',
      name: 'Maria Angeles Diaz',
    },
    {
      id: 'google_uid_maria_angeles_999',
      uid: 'google_uid_maria_angeles_999',
      memberCode: 'FD-9F2A',
      name: 'María Ángeles Díaz',
    },
    {
      id: 'pilot_1765200001_efgh',
      uid: 'pilot_1765200001_efgh',
      memberCode: 'FD-0062',
      name: 'Carlos Linked',
    },
    {
      id: 'google_uid_carlos_linked',
      uid: 'google_uid_carlos_linked',
      receptionSourceId: 'pilot_1765200001_efgh',
      memberCode: 'FD-0062',
      name: 'Carlos L.',
    },
    {
      id: 'pilot_1765200002_ambig',
      uid: 'pilot_1765200002_ambig',
      memberCode: 'FD-0063',
      name: 'Jose',
    },
    {
      id: 'google_uid_jose_1',
      uid: 'google_uid_jose_1',
      memberCode: 'FD-11AA',
      name: 'Jose',
    },
  ];

  // Unlinked duplicate with Spanish accents + different auto-generated memberCode resolves to Maria's real UID
  const resolvedMaria = findCanonicalMemberForId('pilot_1765200000_abcd', members, {
    memberCode: 'FD-0061',
    memberName: 'Maria Angeles Diaz',
  });
  assert.equal(resolvedMaria?.id, 'google_uid_maria_angeles_999');

  // Linked member where BOTH pilot_* and real UID are in array resolves to real UID FIRST
  const resolvedCarlos = findCanonicalMemberForId('pilot_1765200001_efgh', members);
  assert.equal(resolvedCarlos?.id, 'google_uid_carlos_linked');

  // Single-word name ("Jose") does NOT falsely merge onto another member without code/email/source link
  const resolvedSingleName = findCanonicalMemberForId('pilot_1765200002_ambig', members);
  assert.equal(resolvedSingleName?.id, 'pilot_1765200002_ambig');

  // findUnlinkedPilotDuplicates catches both Carlos (receptionSourceId) and Maria (fullName), skipping single-word Jose
  const duplicates = findUnlinkedPilotDuplicates(members);
  assert.equal(duplicates.length, 2);
  const mariaDup = duplicates.find((d) => d.pilot.id === 'pilot_1765200000_abcd');
  assert.equal(mariaDup?.claimed.id, 'google_uid_maria_angeles_999');
  assert.equal(mariaDup?.reason, 'fullName');
  const carlosDup = duplicates.find((d) => d.pilot.id === 'pilot_1765200001_efgh');
  assert.equal(carlosDup?.claimed.id, 'google_uid_carlos_linked');
  assert.equal(carlosDup?.reason, 'receptionSourceId');
});
