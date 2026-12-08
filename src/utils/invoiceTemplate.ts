import type { AccountingTransaction, MemberInvoice } from '../types/gym';
import { formatEur } from './accountingLogic';

export const DEFAULT_ISSUER_NAME = 'Fitnessdreambenidorm S.L.';
export const DEFAULT_ISSUER_ADDRESS =
  'Avinguda Alfonso Puchades, 25, Local Perez Pascual, 03502 Benidorm, Alicante';
export const DEFAULT_ISSUER_EMAIL = 'fitnessdream472@gmail.com';
export const PENDING_CIF_LABEL = 'Pendiente de asignación';

export interface ReceiptFiscalOptions {
  issuerName?: string;
  issuerCif?: string;
  issuerAddress?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateEs(dateIso: string): string {
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Generates a clean, official Spanish A4 HTML invoice ready to preview, download,
 * attach to Gmail, or print/save as PDF on any desktop or mobile browser.
 */
export function buildInvoiceHtmlDocument(invoice: MemberInvoice): string {
  const cifDisplay = invoice.issuerCif.trim()
    ? escapeHtml(invoice.issuerCif.trim())
    : PENDING_CIF_LABEL;
  const paymentLabel =
    invoice.paymentMethod === 'efectivo' ? 'Efectivo (Metálico)' : 'Tarjeta bancaria / TPV';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Factura ${escapeHtml(invoice.invoiceNumber)} · ${escapeHtml(invoice.issuerName)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 18px;
      background: #f1f5f9;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 16px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 18px 45px rgba(15, 23, 42, 0.08);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #070b14 0%, #111827 100%);
      color: #ffffff;
      padding: 28px 32px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      flex-wrap: wrap;
      border-bottom: 4px solid #f59e0b;
    }
    .brand-tag {
      font-size: 11px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #fbbf24;
      font-weight: 700;
      margin: 0 0 6px;
    }
    .brand-title {
      font-size: 24px;
      font-weight: 800;
      margin: 0 0 8px;
      letter-spacing: -0.02em;
    }
    .issuer-meta {
      font-size: 12.5px;
      color: #cbd5e1;
      line-height: 1.55;
      margin: 0;
    }
    .invoice-badge {
      text-align: right;
      min-width: 210px;
    }
    .invoice-badge .label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: #fbbf24;
      font-weight: 700;
    }
    .invoice-badge .number {
      font-size: 22px;
      font-weight: 800;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      margin: 4px 0 8px;
    }
    .invoice-badge .date {
      font-size: 12.5px;
      color: #cbd5e1;
    }
    .body {
      padding: 28px 32px 32px;
    }
    .parties {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px 18px;
    }
    .card h3 {
      margin: 0 0 8px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #64748b;
    }
    .card .name {
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 6px;
    }
    .card p {
      margin: 2px 0;
      font-size: 12.5px;
      color: #334155;
      line-height: 1.45;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 22px;
    }
    thead th {
      background: #0f172a;
      color: #f8fafc;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      text-align: left;
      padding: 11px 14px;
    }
    thead th.num, tbody td.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    tbody td {
      padding: 14px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 13.5px;
      color: #0f172a;
      vertical-align: top;
    }
    .subtext {
      display: block;
      font-size: 11.5px;
      color: #64748b;
      margin-top: 4px;
    }
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 24px;
    }
    .totals {
      width: 100%;
      max-width: 310px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 18px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: #334155;
      padding: 5px 0;
      font-variant-numeric: tabular-nums;
    }
    .totals-row.grand {
      border-top: 2px solid #0f172a;
      margin-top: 8px;
      padding-top: 10px;
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
    }
    .meta-strip {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 10px;
      background: #fffbeb;
      border: 1px solid #fde68a;
      font-size: 12px;
      color: #92400e;
      margin-bottom: 18px;
    }
    .footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 14px;
      font-size: 11.5px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    .print-bar {
      max-width: 780px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
    }
    .print-btn {
      background: #0f172a;
      color: #fbbf24;
      border: none;
      border-radius: 10px;
      padding: 10px 18px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { box-shadow: none; border: none; border-radius: 0; }
      .print-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Imprimir / Guardar en PDF</button>
  </div>
  <main class="sheet">
    <header class="header">
      <div>
        <p class="brand-tag">Factura Oficial · Gimnasio</p>
        <h1 class="brand-title">${escapeHtml(invoice.issuerName)}</h1>
        <p class="issuer-meta">
          CIF / NIF: <strong>${cifDisplay}</strong><br />
          ${escapeHtml(invoice.issuerAddress)}<br />
          ${escapeHtml(invoice.issuerEmail)}
        </p>
      </div>
      <div class="invoice-badge">
        <div class="label">Factura Nº</div>
        <div class="number">${escapeHtml(invoice.invoiceNumber)}</div>
        <div class="date">Fecha emisión: <strong>${escapeHtml(formatDateEs(invoice.dateIso))}</strong> (${escapeHtml(invoice.timeLabel)})</div>
        ${
          invoice.linkedReceiptNumber
            ? `<div class="date">Ref. Ticket TPV: ${escapeHtml(invoice.linkedReceiptNumber)}</div>`
            : ''
        }
      </div>
    </header>

    <section class="body">
      <div class="parties">
        <div class="card">
          <h3>Datos del Emisor</h3>
          <p class="name">${escapeHtml(invoice.issuerName)}</p>
          <p><strong>CIF/NIF:</strong> ${cifDisplay}</p>
          <p>${escapeHtml(invoice.issuerAddress)}</p>
          <p>${escapeHtml(invoice.issuerEmail)}</p>
        </div>
        <div class="card">
          <h3>Datos del Cliente / Socio</h3>
          <p class="name">${escapeHtml(invoice.memberName)}</p>
          ${invoice.memberCode ? `<p><strong>Nº Socio:</strong> ${escapeHtml(invoice.memberCode)}</p>` : ''}
          ${invoice.memberNif?.trim() ? `<p><strong>DNI / NIF:</strong> ${escapeHtml(invoice.memberNif.trim())}</p>` : ''}
          ${invoice.memberAddress?.trim() ? `<p><strong>Dirección:</strong> ${escapeHtml(invoice.memberAddress.trim())}</p>` : ''}
          ${invoice.memberEmail?.trim() ? `<p><strong>Email:</strong> ${escapeHtml(invoice.memberEmail.trim())}</p>` : ''}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Concepto / Servicio</th>
            <th class="num">Base Imponible</th>
            <th class="num">IVA (${invoice.taxRatePct}%)</th>
            <th class="num">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <strong>${escapeHtml(invoice.concept)}</strong>
              ${
                invoice.notes?.trim()
                  ? `<span class="subtext">${escapeHtml(invoice.notes.trim())}</span>`
                  : ''
              }
            </td>
            <td class="num">${escapeHtml(formatEur(invoice.subtotalBaseEur))}</td>
            <td class="num">${escapeHtml(formatEur(invoice.taxAmountEur))}</td>
            <td class="num"><strong>${escapeHtml(formatEur(invoice.totalEur))}</strong></td>
          </tr>
        </tbody>
      </table>

      <div class="totals-wrap">
        <div class="totals">
          <div class="totals-row">
            <span>Base Imponible</span>
            <span>${escapeHtml(formatEur(invoice.subtotalBaseEur))}</span>
          </div>
          <div class="totals-row">
            <span>IVA (${invoice.taxRatePct}%)</span>
            <span>${escapeHtml(formatEur(invoice.taxAmountEur))}</span>
          </div>
          <div class="totals-row grand">
            <span>TOTAL FACTURA</span>
            <span>${escapeHtml(formatEur(invoice.totalEur))}</span>
          </div>
        </div>
      </div>

      <div class="meta-strip">
        <span><strong>Estado:</strong> PAGADA</span>
        <span><strong>Forma de pago:</strong> ${escapeHtml(paymentLabel)}</span>
        <span><strong>Emitida por:</strong> ${escapeHtml(invoice.createdByName)}</span>
      </div>

      <footer class="footer">
        <span>${escapeHtml(invoice.issuerName)} · Documento de facturación oficial.</span>
        <span>Conserva esta factura para tu contabilidad o empresa.</span>
      </footer>
    </section>
  </main>
</body>
</html>`;
}

/**
 * Generates a clean downloadable purchase receipt ticket for any member payment.
 */
export function buildReceiptTicketHtmlDocument(
  tx: AccountingTransaction,
  options?: ReceiptFiscalOptions
): string {
  const issuerName = options?.issuerName?.trim() || DEFAULT_ISSUER_NAME;
  const issuerAddress = options?.issuerAddress?.trim() || DEFAULT_ISSUER_ADDRESS;
  const cifDisplay = options?.issuerCif?.trim() || PENDING_CIF_LABEL;
  const paymentLabel =
    tx.paymentMethod === 'efectivo' ? 'Metálico (Efectivo)' : 'Tarjeta bancaria / TPV';
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ticket ${escapeHtml(tx.receiptNumber)} · ${escapeHtml(issuerName)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 16px;
      background: #0b1120;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      color: #0f172a;
    }
    .ticket {
      max-width: 390px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 14px;
      padding: 24px 22px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
    }
    .center { text-align: center; }
    h1 { margin: 0 0 2px; font-size: 17px; letter-spacing: 0.04em; }
    .company { margin: 0 0 4px; font-size: 12.5px; font-weight: 700; color: #0f172a; }
    .sub { font-size: 11px; color: #475569; margin: 0 0 10px; line-height: 1.4; }
    .divider { border-top: 1px dashed #64748b; margin: 10px 0; }
    .row { display: flex; justify-content: space-between; gap: 10px; font-size: 12.5px; margin: 5px 0; }
    .row strong { text-align: right; }
    .total { font-size: 17px; font-weight: 800; margin-top: 8px; }
    .badge {
      display: inline-block;
      margin-top: 10px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: ${tx.status === 'anulada' ? '#fee2e2' : '#dcfce7'};
      color: ${tx.status === 'anulada' ? '#991b1b' : '#166534'};
    }
    .print-btn {
      display: block;
      width: 100%;
      margin-top: 16px;
      padding: 10px;
      border: none;
      border-radius: 10px;
      background: #0f172a;
      color: #fbbf24;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      body {
        background: #ffffff;
        padding: 0;
        width: 76mm;
      }
      .ticket {
        max-width: 76mm;
        width: 76mm;
        border-radius: 0;
        padding: 3mm 2.5mm;
        box-shadow: none;
      }
      h1 { font-size: 14px; }
      .company { font-size: 11.5px; }
      .sub { font-size: 10px; color: #000000; }
      .row { font-size: 11px; }
      .total { font-size: 14px; }
      .badge { background: none; color: #000000; border: 1px solid #000000; }
      .print-btn { display: none; }
    }
  </style>
</head>
<body>
  <article class="ticket">
    <div class="center">
      <h1>FITNESSDREAMS BENIDORM</h1>
      <p class="company">${escapeHtml(issuerName)}</p>
      <p class="sub">
        CIF: ${escapeHtml(cifDisplay)}<br />
        ${escapeHtml(issuerAddress)}<br />
        TICKET DE COMPRA OFICIAL
      </p>
    </div>
    <div class="divider"></div>
    <div class="row"><span>Ticket Nº</span><strong>${escapeHtml(tx.receiptNumber)}</strong></div>
    <div class="row"><span>Fecha</span><strong>${escapeHtml(formatDateEs(tx.dateIso))} · ${escapeHtml(tx.timeLabel)}</strong></div>
    <div class="row"><span>Socio</span><strong>${escapeHtml(tx.memberName)}</strong></div>
    ${tx.memberCode ? `<div class="row"><span>Nº Socio</span><strong>${escapeHtml(tx.memberCode)}</strong></div>` : ''}
    <div class="divider"></div>
    <div class="row"><span>Concepto</span><strong>${escapeHtml(tx.concept)}</strong></div>
    ${
      tx.discountPct > 0
        ? `<div class="row"><span>Tarifa base</span><strong>${escapeHtml(formatEur(tx.baseAmountEur))}</strong></div>
           <div class="row"><span>Descuento</span><strong>-${tx.discountPct}%</strong></div>`
        : ''
    }
    <div class="row"><span>Pago</span><strong>${escapeHtml(paymentLabel)}</strong></div>
    <div class="divider"></div>
    <div class="row total"><span>TOTAL (IVA inc.)</span><strong>${escapeHtml(formatEur(tx.finalAmountEur))}</strong></div>
    ${tx.notes?.trim() ? `<p class="sub" style="margin-top:8px;">Nota: ${escapeHtml(tx.notes.trim())}</p>` : ''}
    <div class="center">
      <span class="badge">${tx.status === 'anulada' ? 'TICKET ANULADO' : 'PAGO CONFIRMADO'}</span>
      <p class="sub" style="margin-top:8px;">Atendido por: ${escapeHtml(tx.recordedByName)}</p>
    </div>
    <button class="print-btn" onclick="window.print()">Imprimir / Guardar PDF</button>
  </article>
</body>
</html>`;
}

export function downloadHtmlFile(filename: string, html: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function downloadInvoiceDocument(invoice: MemberInvoice): void {
  const safeNum = invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadHtmlFile(`Factura-${safeNum}-FitnessDreams.html`, buildInvoiceHtmlDocument(invoice));
}

export function buildReceiptTicketWhatsAppText(
  tx: AccountingTransaction,
  options?: ReceiptFiscalOptions
): string {
  const issuerName = options?.issuerName?.trim() || DEFAULT_ISSUER_NAME;
  const issuerAddress = options?.issuerAddress?.trim() || DEFAULT_ISSUER_ADDRESS;
  const cifDisplay = options?.issuerCif?.trim() || PENDING_CIF_LABEL;
  const paymentLabel =
    tx.paymentMethod === 'efectivo' ? 'Metálico (Efectivo)' : 'Tarjeta bancaria / TPV';
  const lines: string[] = [
    '*TICKET DE PAGO · FITNESSDREAMS BENIDORM*',
    `${issuerName} · CIF: ${cifDisplay}`,
    issuerAddress,
    '--------------------------------',
    `Ticket Nº: ${tx.receiptNumber}`,
    `Fecha: ${formatDateEs(tx.dateIso)} · ${tx.timeLabel}`,
    `Socio: ${tx.memberName}${tx.memberCode ? ` (${tx.memberCode})` : ''}`,
    `Concepto: ${tx.concept}`,
  ];
  if (tx.discountPct > 0) {
    lines.push(`Tarifa base: ${formatEur(tx.baseAmountEur)} · Descuento: -${tx.discountPct}%`);
  }
  lines.push(
    `Forma de pago: ${paymentLabel}`,
    `*TOTAL (IVA inc.): ${formatEur(tx.finalAmountEur)}*`,
    `Estado: ${tx.status === 'anulada' ? 'TICKET ANULADO' : 'PAGO CONFIRMADO'}`
  );
  if (tx.notes?.trim()) {
    lines.push(`Nota: ${tx.notes.trim()}`);
  }
  lines.push(`Atendido por: ${tx.recordedByName}`);
  return lines.join('\n');
}

export function buildReceiptTicketWhatsAppUrl(
  tx: AccountingTransaction,
  options?: ReceiptFiscalOptions
): string {
  return `https://wa.me/?text=${encodeURIComponent(buildReceiptTicketWhatsAppText(tx, options))}`;
}

export function downloadReceiptTicketDocument(
  tx: AccountingTransaction,
  options?: ReceiptFiscalOptions
): void {
  const safeNum = tx.receiptNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadHtmlFile(
    `Ticket-${safeNum}-FitnessDreams.html`,
    buildReceiptTicketHtmlDocument(tx, options)
  );
}

export function printHtmlDocument(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!doc || !win) {
    document.body.removeChild(iframe);
    return;
  }
  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };
  win.addEventListener('afterprint', cleanup, { once: true });
  doc.open();
  doc.write(html);
  doc.close();
  window.setTimeout(() => {
    try {
      win.focus();
      win.print();
    } finally {
      window.setTimeout(cleanup, 15_000);
    }
  }, 180);
}
