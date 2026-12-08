import test from 'node:test';
import assert from 'node:assert/strict';
import type { AccountingTransaction } from '../types/gym';
import {
  buildInvoiceHtmlDocument,
  buildReceiptTicketHtmlDocument,
  buildReceiptTicketWhatsAppText,
  buildReceiptTicketWhatsAppUrl,
  DEFAULT_ISSUER_ADDRESS,
  DEFAULT_ISSUER_NAME,
} from './invoiceTemplate';
import {
  buildCashDrawerTriggerHtmlDocument,
  buildEscPosDrawerKickBytes,
  buildEscPosReceiptBytes,
  ESC_POS_OPEN_DRAWER_PIN2,
  ESC_POS_OPEN_DRAWER_PIN5,
  ESC_POS_PARTIAL_CUT,
  normalizeEscPosText,
} from './posPrinterDrawer';

const SAMPLE_TX: AccountingTransaction = {
  id: 'tx_pos_1',
  receiptNumber: 'FD-261208-001',
  dateIso: '2026-12-08',
  timeLabel: '10:15',
  memberId: 'uid_marcos',
  memberCode: 'FD-0018',
  memberName: 'Marcos Villas',
  concept: 'Cuota Mensual · Diciembre 2026',
  category: 'mensualidad',
  paymentMethod: 'efectivo',
  baseAmountEur: 44,
  discountPct: 0,
  finalAmountEur: 44,
  status: 'cobrada',
  source: 'tpv',
  recordedByName: 'Dirección FitnessDreams',
  createdAtMs: 1765188900000,
};

function containsSubsequence(haystack: Uint8Array, needle: readonly number[]): boolean {
  for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    let ok = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

test('default fiscal issuer data uses Fitnessdreambenidorm S.L. and Avinguda Alfonso Puchades 25 address', () => {
  assert.equal(DEFAULT_ISSUER_NAME, 'Fitnessdreambenidorm S.L.');
  assert.equal(
    DEFAULT_ISSUER_ADDRESS,
    'Avinguda Alfonso Puchades, 25, Local Perez Pascual, 03502 Benidorm, Alicante'
  );

  const ticketHtml = buildReceiptTicketHtmlDocument(SAMPLE_TX);
  assert.match(ticketHtml, /Fitnessdreambenidorm S\.L\./);
  assert.match(ticketHtml, /Avinguda Alfonso Puchades, 25, Local Perez Pascual, 03502 Benidorm, Alicante/);
  assert.match(ticketHtml, /Pendiente de asignación/);
  assert.match(ticketHtml, /80mm auto/);

  const invoiceHtml = buildInvoiceHtmlDocument({
    id: 'inv_1',
    invoiceNumber: 'FAC-2026-0010',
    dateIso: '2026-12-08',
    timeLabel: '10:15',
    issuerName: DEFAULT_ISSUER_NAME,
    issuerCif: '',
    issuerAddress: DEFAULT_ISSUER_ADDRESS,
    issuerEmail: 'fitnessdream472@gmail.com',
    memberId: 'uid_marcos',
    memberCode: 'FD-0018',
    memberName: 'Marcos Villas',
    concept: 'Cuota Mensual',
    paymentMethod: 'tarjeta',
    taxRatePct: 21,
    subtotalBaseEur: 36.36,
    taxAmountEur: 7.64,
    totalEur: 44,
    createdByName: 'Dirección',
    createdAtMs: 1765188900000,
  });
  assert.match(invoiceHtml, /Fitnessdreambenidorm S\.L\./);
  assert.match(invoiceHtml, /Avinguda Alfonso Puchades, 25, Local Perez Pascual, 03502 Benidorm, Alicante/);
  assert.match(invoiceHtml, /Pendiente de asignación/);
});

test('buildEscPosDrawerKickBytes includes RJ11 pin 2 and pin 5 drawer kick pulses', () => {
  const bytes = buildEscPosDrawerKickBytes();
  assert.equal(containsSubsequence(bytes, ESC_POS_OPEN_DRAWER_PIN2), true);
  assert.equal(containsSubsequence(bytes, ESC_POS_OPEN_DRAWER_PIN5), true);
});

test('buildEscPosReceiptBytes embeds fiscal data, ticket totals, paper cut, and drawer kick pulse for both cash and card', () => {
  const cashBytes = buildEscPosReceiptBytes(SAMPLE_TX, { openDrawer: true });
  const cashText = new TextDecoder().decode(cashBytes);
  assert.match(cashText, /Fitnessdreambenidorm S\.L\./);
  assert.match(cashText, /Avinguda Alfonso Puchades, 25/);
  assert.match(cashText, /Local Perez\s+Pascual, 03502 Benidorm, Alicante/);
  assert.match(cashText, /FD-261208-001/);
  assert.match(cashText, /Marcos Villas/);
  assert.match(cashText, /Metalico \(Efectivo\)/);
  assert.equal(containsSubsequence(cashBytes, ESC_POS_PARTIAL_CUT), true);
  assert.equal(containsSubsequence(cashBytes, ESC_POS_OPEN_DRAWER_PIN2), true);

  const cardBytes = buildEscPosReceiptBytes(
    { ...SAMPLE_TX, paymentMethod: 'tarjeta' },
    { openDrawer: true, issuerCif: 'B12345678' }
  );
  const cardText = new TextDecoder().decode(cardBytes);
  assert.match(cardText, /CIF: B12345678/);
  assert.match(cardText, /Tarjeta bancaria \/ TPV/);
  assert.equal(containsSubsequence(cardBytes, ESC_POS_OPEN_DRAWER_PIN2), true);
});

test('normalizeEscPosText converts euro and accented Spanish characters cleanly and drawer HTML includes company name', () => {
  assert.equal(normalizeEscPosText('Dirección · 44,00 € · Nº 18'), 'Direccion - 44,00 EUR - No 18');
  const drawerHtml = buildCashDrawerTriggerHtmlDocument();
  assert.match(drawerHtml, /APERTURA CAJON/);
  assert.match(drawerHtml, /Fitnessdreambenidorm S\.L\./);
});

test('buildReceiptTicketWhatsAppText and URL include fiscal issuer, receipt number, and total', () => {
  const text = buildReceiptTicketWhatsAppText(SAMPLE_TX);
  assert.match(text, /TICKET DE PAGO · FITNESSDREAMS BENIDORM/);
  assert.match(text, /Fitnessdreambenidorm S\.L\./);
  assert.match(text, /Avinguda Alfonso Puchades, 25, Local Perez Pascual, 03502 Benidorm, Alicante/);
  assert.match(text, /FD-261208-001/);
  assert.match(text, /Marcos Villas/);
  assert.match(text, /PAGO CONFIRMADO/);

  const url = buildReceiptTicketWhatsAppUrl(SAMPLE_TX, { issuerCif: 'B99887766' });
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.match(decodeURIComponent(url), /CIF: B99887766/);
});
