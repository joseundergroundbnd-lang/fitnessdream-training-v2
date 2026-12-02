import * as XLSX from 'xlsx';
import type { AccountingTransaction, DailyCashClosure } from '../types/gym';
import {
  SALE_CATEGORY_LABELS,
  computeDailyCashSummary,
  formatEur,
  roundEur,
} from './accountingLogic';

export interface ClosureExcelArtifact {
  filename: string;
  base64: string;
  blob: Blob;
  mimeType: string;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Generates a real multi-sheet .xlsx Excel workbook for the nightly Z Cash Closure:
 *  - Sheet 1: "Resumen Caja Z" (Totals, Cash vs Card, 100€ fixed float, variance, withdrawal, category breakdown)
 *  - Sheet 2: "Cobros y Socios" (Every member who paid that day with receipt, method, discount & status)
 *  - Sheet 3: "Historico Cierres Z" (Cloud backup log of recent Z closures)
 */
export function buildClosureExcelArtifact(params: {
  closure: DailyCashClosure;
  dayTransactions: AccountingTransaction[];
  allClosures?: DailyCashClosure[];
}): ClosureExcelArtifact {
  const { closure, dayTransactions, allClosures = [] } = params;
  const summary = computeDailyCashSummary(
    dayTransactions,
    closure.dateIso,
    closure.fixedFloatEur,
    closure.countedDrawerCashEur
  );

  const wb = XLSX.utils.book_new();

  // Sheet 1: Resumen Caja Z
  const resumenRows: Array<Array<string | number>> = [
    ['FITNESSDREAMS BENIDORM · CIERRE DIARIO DE CAJA (Z)', '', ''],
    ['Nº Cierre Z', closure.closureNumber, ''],
    ['Fecha contable', closure.dateIso, ''],
    ['Hora de cierre', closure.closedAtLabel, ''],
    ['Cerrado por', closure.closedByName, ''],
    ['', '', ''],
    ['CONCEPTO DE CAJA', 'IMPORTE (€)', 'DETALLE'],
    ['Ventas en Metálico (Efectivo)', roundEur(closure.cashSalesEur), `${closure.cashCount} cobros`],
    ['Ventas con Tarjeta (TPV)', roundEur(closure.cardSalesEur), `${closure.cardCount} cobros`],
    ['TOTAL VENTAS DEL DÍA (Z)', roundEur(closure.totalSalesEur), `${closure.cashCount + closure.cardCount} cobros válidos`],
    ['', '', ''],
    ['ARQUEO Y FONDO DE CAMBIO', 'IMPORTE (€)', 'ESTADO'],
    ['Fondo fijo de cambio (siempre en caja)', roundEur(closure.fixedFloatEur), 'Se queda en cajón para mañana'],
    ['Efectivo esperado en cajón (Fondo + Metálico)', roundEur(closure.expectedDrawerCashEur), `${formatEur(closure.fixedFloatEur)} + ventas efectivo`],
    ['Efectivo contado físicamente (Arqueo)', roundEur(closure.countedDrawerCashEur), 'Recuento billetes y monedas'],
    [
      'Descuadre de caja',
      roundEur(closure.varianceEur),
      Math.abs(closure.varianceEur) < 0.005
        ? 'CAJA CUADRADA'
        : closure.varianceEur > 0
          ? 'Sobrante en cajón'
          : 'Faltante en cajón',
    ],
    [
      `Efectivo neto a retirar (dejando ${formatEur(closure.fixedFloatEur)})`,
      roundEur(closure.cashToWithdrawEur),
      'Ingreso / sobre recaudación',
    ],
    ['', '', ''],
    ['DESGLOSE POR CATEGORÍA', 'IMPORTE (€)', ''],
    ...(
      Object.entries(summary.byCategory) as Array<[keyof typeof SALE_CATEGORY_LABELS, number]>
    )
      .filter(([, amount]) => amount > 0)
      .map(([cat, amount]) => [SALE_CATEGORY_LABELS[cat], roundEur(amount), formatEur(amount)]),
    ['', '', ''],
    ['Observaciones', closure.notes || 'Sin incidencias', ''],
    ['Destinatarios informe', closure.emailRecipients.join(', ') || 'Descarga local', ''],
  ];

  const wsResumen = XLSX.utils.aoa_to_sheet(resumenRows);
  wsResumen['!cols'] = [{ wch: 44 }, { wch: 18 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen Caja Z');

  // Sheet 2: Cobros y Socios
  const txRows: Array<Array<string | number>> = [
    [
      'Ticket',
      'Fecha',
      'Hora',
      'Nº Socio',
      'Socio / Cliente',
      'Concepto',
      'Categoría',
      'Método Pago',
      'Base (€)',
      'Dto (%)',
      'Importe Final (€)',
      'Origen',
      'Estado',
      'Operador',
      'Notas',
    ],
    ...dayTransactions.map((tx) => [
      tx.receiptNumber,
      tx.dateIso,
      tx.timeLabel,
      tx.memberCode || '-',
      tx.memberName,
      tx.concept,
      SALE_CATEGORY_LABELS[tx.category] || tx.category,
      tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta',
      roundEur(tx.baseAmountEur),
      tx.discountPct,
      roundEur(tx.finalAmountEur),
      tx.source.toUpperCase(),
      tx.status === 'cobrada' ? 'COBRADA' : 'ANULADA',
      tx.recordedByName,
      tx.notes || '',
    ]),
  ];

  const wsTx = XLSX.utils.aoa_to_sheet(txRows);
  wsTx['!cols'] = [
    { wch: 15 },
    { wch: 12 },
    { wch: 8 },
    { wch: 11 },
    { wch: 28 },
    { wch: 36 },
    { wch: 24 },
    { wch: 12 },
    { wch: 11 },
    { wch: 9 },
    { wch: 15 },
    { wch: 12 },
    { wch: 11 },
    { wch: 22 },
    { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTx, 'Cobros y Socios');

  // Sheet 3: Histórico de Cierres Z
  const mergedClosures = [
    closure,
    ...allClosures.filter((c) => c.id !== closure.id),
  ].slice(0, 60);

  const histRows: Array<Array<string | number>> = [
    [
      'Nº Cierre Z',
      'Fecha',
      'Hora',
      'Metálico (€)',
      'Tarjeta (€)',
      'Total Z (€)',
      'Fondo Fijo (€)',
      'Contado (€)',
      'Descuadre (€)',
      'Retirar (€)',
      'Operaciones',
      'Cerrado Por',
    ],
    ...mergedClosures.map((c) => [
      c.closureNumber,
      c.dateIso,
      c.closedAtLabel,
      roundEur(c.cashSalesEur),
      roundEur(c.cardSalesEur),
      roundEur(c.totalSalesEur),
      roundEur(c.fixedFloatEur),
      roundEur(c.countedDrawerCashEur),
      roundEur(c.varianceEur),
      roundEur(c.cashToWithdrawEur),
      c.cashCount + c.cardCount,
      c.closedByName,
    ]),
  ];
  const wsHist = XLSX.utils.aoa_to_sheet(histRows);
  wsHist['!cols'] = [
    { wch: 16 },
    { wch: 12 },
    { wch: 8 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsHist, 'Historico Cierres Z');

  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const bytes = new Uint8Array(arrayBuffer);
  const mimeType =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const filename = `FitnessDreams_Caja_Z_${closure.dateIso}_${closure.closureNumber}.xlsx`;

  return {
    filename,
    base64: uint8ArrayToBase64(bytes),
    blob: new Blob([bytes], { type: mimeType }),
    mimeType,
  };
}

export function downloadClosureExcel(artifact: ClosureExcelArtifact): void {
  const url = URL.createObjectURL(artifact.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = artifact.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
