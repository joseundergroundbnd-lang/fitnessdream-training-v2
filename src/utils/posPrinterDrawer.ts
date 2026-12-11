import type { AccountingTransaction } from '../types/gym';
import { formatEur } from './accountingLogic';
import {
  buildReceiptTicketHtmlDocument,
  DEFAULT_ISSUER_ADDRESS,
  DEFAULT_ISSUER_NAME,
  PENDING_CIF_LABEL,
  printHtmlDocument,
  type ReceiptFiscalOptions,
} from './invoiceTemplate';

// Standard ESC/POS control sequences compatible with Epson, Star, Posiflex, Sam4s,
// Iggual, BIXOLON, Xprinter, Rongta, Munbyn and generic 58mm/80mm thermal TPV printers.
export const ESC_POS_INIT = [0x1b, 0x40] as const;
export const ESC_POS_ALIGN_LEFT = [0x1b, 0x61, 0x00] as const;
export const ESC_POS_ALIGN_CENTER = [0x1b, 0x61, 0x01] as const;
export const ESC_POS_BOLD_ON = [0x1b, 0x45, 0x01] as const;
export const ESC_POS_BOLD_OFF = [0x1b, 0x45, 0x00] as const;
export const ESC_POS_DOUBLE_SIZE_ON = [0x1d, 0x21, 0x11] as const;
export const ESC_POS_DOUBLE_SIZE_OFF = [0x1d, 0x21, 0x00] as const;
export const ESC_POS_PARTIAL_CUT = [0x1d, 0x56, 0x42, 0x00] as const;

// RJ11 Cash Drawer Kick Pulses (Pin 2 and Pin 5: 50ms ON / 500ms OFF)
export const ESC_POS_OPEN_DRAWER_PIN2 = [0x1b, 0x70, 0x00, 0x19, 0xfa] as const;
export const ESC_POS_OPEN_DRAWER_PIN5 = [0x1b, 0x70, 0x01, 0x19, 0xfa] as const;

const RECEIPT_LINE_WIDTH = 42;
const SERIAL_BAUD_CANDIDATES = [9600, 19200, 38400, 115200] as const;

interface WebSerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
}

interface WebSerialApiLike {
  requestPort(): Promise<WebSerialPortLike>;
  getPorts(): Promise<WebSerialPortLike[]>;
}

interface WebUsbEndpointLike {
  endpointNumber: number;
  direction: 'in' | 'out';
  type: 'bulk' | 'interrupt' | 'isochronous';
}

interface WebUsbAlternateLike {
  interfaceClass: number;
  endpoints: WebUsbEndpointLike[];
}

interface WebUsbInterfaceLike {
  interfaceNumber: number;
  alternates: WebUsbAlternateLike[];
}

interface WebUsbDeviceLike {
  opened: boolean;
  productName?: string;
  manufacturerName?: string;
  configuration: { interfaces: WebUsbInterfaceLike[] } | null;
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(configurationValue: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  transferOut(endpointNumber: number, data: BufferSource): Promise<{ status: string }>;
}

interface WebUsbApiLike {
  requestDevice(options: { filters: Array<{ classCode?: number }> }): Promise<WebUsbDeviceLike>;
  getDevices(): Promise<WebUsbDeviceLike[]>;
}

interface ActiveUsbConnection {
  kind: 'usb';
  device: WebUsbDeviceLike;
  endpointNumber: number;
  label: string;
}

interface ActiveSerialConnection {
  kind: 'serial';
  port: WebSerialPortLike;
  label: string;
}

type ActivePosHardwareConnection = ActiveSerialConnection | ActiveUsbConnection;

let activeConnection: ActivePosHardwareConnection | null = null;

function getSerialApi(): WebSerialApiLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as { serial?: WebSerialApiLike };
  return nav.serial ?? null;
}

function getUsbApi(): WebUsbApiLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as { usb?: WebUsbApiLike };
  return nav.usb ?? null;
}

function formatDateEs(dateIso: string): string {
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Normalizes Spanish UTF-8 characters into clean 7-bit ASCII bytes so every
 * ESC/POS thermal printer prints readable lines regardless of internal codepage.
 */
export function normalizeEscPosText(raw: string): string {
  return String(raw ?? '')
    .replace(/€/g, 'EUR')
    .replace(/º/g, 'o')
    .replace(/ª/g, 'a')
    .replace(/·/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[«»“”]/g, '"')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\n]/g, '');
}

function encodeAscii(text: string): number[] {
  const clean = normalizeEscPosText(text);
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 1) {
    bytes.push(clean.charCodeAt(i) & 0x7f);
  }
  return bytes;
}

function wrapLine(text: string, width = RECEIPT_LINE_WIDTH): string[] {
  const clean = normalizeEscPosText(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (current.length + 1 + word.length <= width) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatPairLine(label: string, value: string, width = RECEIPT_LINE_WIDTH): string {
  const left = normalizeEscPosText(label).trim();
  const right = normalizeEscPosText(value).trim();
  if (left.length + right.length + 1 <= width) {
    const spaces = Math.max(1, width - left.length - right.length);
    return `${left}${' '.repeat(spaces)}${right}`;
  }
  const maxLeft = Math.max(8, width - right.length - 1);
  const truncatedLeft = left.length > maxLeft ? `${left.slice(0, maxLeft - 1)}.` : left;
  const spaces = Math.max(1, width - truncatedLeft.length - right.length);
  return `${truncatedLeft}${' '.repeat(spaces)}${right}`;
}

/**
 * Builds the raw ESC/POS cash drawer kick command (RJ11 Pin 2 + Pin 5 pulse).
 * Pops open the cash drawer without feeding or wasting receipt paper.
 */
export function buildEscPosDrawerKickBytes(): Uint8Array {
  return new Uint8Array([
    ...ESC_POS_INIT,
    ...ESC_POS_OPEN_DRAWER_PIN2,
    ...ESC_POS_OPEN_DRAWER_PIN5,
  ]);
}

/**
 * Builds a complete 80mm ESC/POS thermal receipt buffer with Fitnessdreambenidorm S.L.
 * fiscal details, paper cut, and optional RJ11 cash drawer kick pulse.
 */
export function buildEscPosReceiptBytes(
  tx: AccountingTransaction,
  options?: ReceiptFiscalOptions & { openDrawer?: boolean }
): Uint8Array {
  const issuerName = options?.issuerName?.trim() || DEFAULT_ISSUER_NAME;
  const issuerAddress = options?.issuerAddress?.trim() || DEFAULT_ISSUER_ADDRESS;
  const cifDisplay = options?.issuerCif?.trim() || PENDING_CIF_LABEL;
  const shouldOpenDrawer = options?.openDrawer !== false;
  const divider = '-'.repeat(RECEIPT_LINE_WIDTH);
  const paymentLabel =
    tx.paymentMethod === 'efectivo' ? 'Metalico (Efectivo)' : 'Tarjeta bancaria / TPV';

  const bytes: number[] = [];
  const push = (arr: readonly number[]) => {
    for (let i = 0; i < arr.length; i += 1) bytes.push(arr[i]);
  };
  const pushLine = (text = '') => {
    push(encodeAscii(`${text}\n`));
  };

  push(ESC_POS_INIT);
  push(ESC_POS_ALIGN_CENTER);
  push(ESC_POS_BOLD_ON);
  push(ESC_POS_DOUBLE_SIZE_ON);
  pushLine('FITNESSDREAMS');
  push(ESC_POS_DOUBLE_SIZE_OFF);
  pushLine('B E N I D O R M');
  pushLine(issuerName);
  push(ESC_POS_BOLD_OFF);
  pushLine(`CIF: ${cifDisplay}`);
  for (const addrLine of wrapLine(issuerAddress, RECEIPT_LINE_WIDTH)) {
    pushLine(addrLine);
  }
  pushLine('TICKET DE COMPRA OFICIAL');
  push(ESC_POS_ALIGN_LEFT);
  pushLine(divider);
  pushLine(formatPairLine('Ticket No:', tx.receiptNumber));
  pushLine(formatPairLine('Fecha:', `${formatDateEs(tx.dateIso)} ${tx.timeLabel}`));
  pushLine(formatPairLine('Socio:', tx.memberName));
  if (tx.memberCode) {
    pushLine(formatPairLine('No Socio:', tx.memberCode));
  }
  pushLine(divider);
  for (const conceptLine of wrapLine(`Concepto: ${tx.concept}`, RECEIPT_LINE_WIDTH)) {
    pushLine(conceptLine);
  }
  if (tx.discountPct > 0) {
    pushLine(formatPairLine('Tarifa base:', formatEur(tx.baseAmountEur)));
    pushLine(formatPairLine('Descuento:', `-${tx.discountPct}%`));
  }
  pushLine(formatPairLine('Forma pago:', paymentLabel));
  pushLine(divider);
  push(ESC_POS_BOLD_ON);
  pushLine(formatPairLine('TOTAL (IVA inc.):', formatEur(tx.finalAmountEur)));
  push(ESC_POS_BOLD_OFF);
  if (tx.notes?.trim()) {
    pushLine(divider);
    for (const noteLine of wrapLine(`Nota: ${tx.notes.trim()}`, RECEIPT_LINE_WIDTH)) {
      pushLine(noteLine);
    }
  }
  pushLine(divider);
  push(ESC_POS_ALIGN_CENTER);
  pushLine(tx.status === 'anulada' ? 'TICKET ANULADO' : 'PAGO CONFIRMADO');
  pushLine(`Atendido por: ${tx.recordedByName}`);
  pushLine('Gracias por entrenar en FitnessDreams');
  pushLine('');
  pushLine('');
  pushLine('');
  push(ESC_POS_PARTIAL_CUT);

  if (shouldOpenDrawer) {
    push(ESC_POS_OPEN_DRAWER_PIN2);
    push(ESC_POS_OPEN_DRAWER_PIN5);
  }

  return new Uint8Array(bytes);
}

/**
 * Minimal thermal HTML print document used to kick open an RJ11 cash drawer
 * via the Windows/Mac thermal printer driver when direct USB/Serial ESC/POS is not paired.
 */
export function buildCashDrawerTriggerHtmlDocument(options?: ReceiptFiscalOptions): string {
  const issuerName = options?.issuerName?.trim() || DEFAULT_ISSUER_NAME;
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
    2,
    '0'
  )}:${String(now.getSeconds()).padStart(2, '0')}`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Apertura Cajon · ${issuerName}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    body {
      margin: 0;
      padding: 2mm 3mm;
      width: 72mm;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10px;
      color: #000000;
      background: #ffffff;
      text-align: center;
    }
    p { margin: 0; }
  </style>
</head>
<body>
  <p><strong>APERTURA CAJON</strong> · ${timeStr}</p>
  <p>${issuerName}</p>
</body>
</html>`;
}

export function isDirectPosHardwareSupported(): boolean {
  return Boolean(getSerialApi() || getUsbApi());
}

export function isDirectPosPrinterConnected(): boolean {
  return activeConnection !== null;
}

export function getDirectPosPrinterLabel(): string | null {
  return activeConnection?.label ?? null;
}

async function openSerialPortWithFallbackBaud(port: WebSerialPortLike): Promise<boolean> {
  if (port.writable) return true;
  for (const baudRate of SERIAL_BAUD_CANDIDATES) {
    try {
      await port.open({ baudRate });
      return true;
    } catch {
      // Try next standard thermal printer baud rate
    }
  }
  return false;
}

async function openUsbPrinterDevice(device: WebUsbDeviceLike): Promise<ActiveUsbConnection | null> {
  if (!device.opened) {
    await device.open();
  }
  if (!device.configuration) {
    await device.selectConfiguration(1);
  }
  const interfaces = device.configuration?.interfaces ?? [];
  for (const iface of interfaces) {
    for (const alt of iface.alternates) {
      const outEp = alt.endpoints.find((ep) => ep.direction === 'out' && ep.type === 'bulk');
      if (outEp) {
        await device.claimInterface(iface.interfaceNumber);
        const label =
          [device.manufacturerName, device.productName].filter(Boolean).join(' ').trim() ||
          'Impresora Térmica USB';
        return {
          kind: 'usb',
          device,
          endpointNumber: outEp.endpointNumber,
          label,
        };
      }
    }
  }
  return null;
}

async function writeRawEscPosBytes(data: Uint8Array): Promise<boolean> {
  if (!activeConnection) return false;
  try {
    if (activeConnection.kind === 'serial') {
      const { port } = activeConnection;
      if (!port.writable) {
        const opened = await openSerialPortWithFallbackBaud(port);
        if (!opened || !port.writable) {
          activeConnection = null;
          return false;
        }
      }
      const writer = port.writable.getWriter();
      try {
        await writer.write(data);
      } finally {
        writer.releaseLock();
      }
      return true;
    }

    const { device, endpointNumber } = activeConnection;
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    await device.transferOut(endpointNumber, copy);
    return true;
  } catch {
    activeConnection = null;
    return false;
  }
}

/**
 * Reconnects silently to a previously authorized Serial or USB thermal printer
 * without prompting the user again.
 */
export async function tryAutoReconnectDirectPosPrinter(): Promise<boolean> {
  if (activeConnection) return true;

  const serial = getSerialApi();
  if (serial) {
    try {
      const ports = await serial.getPorts();
      for (const port of ports) {
        const opened = await openSerialPortWithFallbackBaud(port);
        if (opened) {
          activeConnection = {
            kind: 'serial',
            port,
            label: 'Impresora Térmica (Serie/USB)',
          };
          return true;
        }
      }
    } catch {
      // Ignore silent auto-reconnect errors
    }
  }

  const usb = getUsbApi();
  if (usb) {
    try {
      const devices = await usb.getDevices();
      for (const device of devices) {
        const conn = await openUsbPrinterDevice(device).catch(() => null);
        if (conn) {
          activeConnection = conn;
          return true;
        }
      }
    } catch {
      // Ignore silent auto-reconnect errors
    }
  }

  return false;
}

/**
 * Prompts the operator to pair a direct ESC/POS thermal printer (USB or COM Serial)
 * for instant silent ticket printing and paperless RJ11 cash drawer kicks.
 */
export async function connectDirectPosPrinter(): Promise<{
  ok: boolean;
  label?: string;
  error?: string;
}> {
  const serial = getSerialApi();
  if (serial) {
    try {
      const port = await serial.requestPort();
      const opened = await openSerialPortWithFallbackBaud(port);
      if (opened) {
        activeConnection = {
          kind: 'serial',
          port,
          label: 'Impresora Térmica (Serie/USB)',
        };
        return { ok: true, label: activeConnection.label };
      }
    } catch (err) {
      const name =
        typeof err === 'object' && err !== null && 'name' in err
          ? String((err as { name?: unknown }).name)
          : '';
      if (name === 'NotFoundError') {
        // Fall through to WebUSB if available or treat as cancelled
        const usbFallback = getUsbApi();
        if (!usbFallback) {
          return {
            ok: false,
            error:
              'No se seleccionó ningún puerto. Seguiremos imprimiendo automáticamente por la impresora predeterminada del ordenador.',
          };
        }
      }
    }
  }

  const usb = getUsbApi();
  if (usb) {
    try {
      const device = await usb.requestDevice({ filters: [{ classCode: 7 }] });
      const conn = await openUsbPrinterDevice(device);
      if (conn) {
        activeConnection = conn;
        return { ok: true, label: conn.label };
      }
    } catch {
      return {
        ok: false,
        error:
          'No se vinculó ninguna impresora USB directa. El TPV seguirá imprimiendo por la impresora térmica del sistema (Windows/Mac).',
      };
    }
  }

  return {
    ok: false,
    error:
      'Tu navegador no permite conexión USB/Serie directa; usa la impresora térmica predeterminada de Windows/Mac con apertura de cajón activada en su driver.',
  };
}

export async function disconnectDirectPosPrinter(): Promise<void> {
  if (!activeConnection) return;
  const conn = activeConnection;
  activeConnection = null;
  try {
    if (conn.kind === 'serial') {
      await conn.port.close();
    } else if (conn.device.opened) {
      await conn.device.close();
    }
  } catch {
    // Ignore close errors
  }
}

/**
 * Opens the RJ11 cash drawer immediately (for giving change or cash checks).
 * Uses direct ESC/POS kick (0 paper) if a thermal printer is paired, or falls back
 * to a compact thermal driver print pulse so Windows/Mac printer drivers pop the drawer.
 */
export async function openCashDrawerNow(
  options?: ReceiptFiscalOptions
): Promise<{ method: 'escpos' | 'driver-print'; label: string }> {
  if (!activeConnection) {
    await tryAutoReconnectDirectPosPrinter();
  }
  if (activeConnection) {
    const sent = await writeRawEscPosBytes(buildEscPosDrawerKickBytes());
    if (sent) {
      return {
        method: 'escpos',
        label: 'Cajón portamonedas abierto al instante por impulso ESC/POS.',
      };
    }
  }

  printHtmlDocument(buildCashDrawerTriggerHtmlDocument(options));
  return {
    method: 'driver-print',
    label:
      'Orden de apertura de cajón enviada a la impresora térmica del TPV (asegúrate de tener activada «Abrir cajón al imprimir» en el driver de tu impresora).',
  };
}

/**
 * Prints the thermal receipt ticket with Fitnessdreambenidorm S.L. fiscal details
 * and triggers the RJ11 cash drawer immediately after any Cash or Card TPV charge.
 */
export async function printPosTicketAndOpenDrawer(
  tx: AccountingTransaction,
  options?: ReceiptFiscalOptions
): Promise<{ method: 'escpos' | 'driver-print'; label: string }> {
  if (!activeConnection) {
    await tryAutoReconnectDirectPosPrinter();
  }
  if (activeConnection) {
    const receiptBytes = buildEscPosReceiptBytes(tx, {
      ...options,
      openDrawer: true,
    });
    const sent = await writeRawEscPosBytes(receiptBytes);
    if (sent) {
      return {
        method: 'escpos',
        label: `Ticket ${tx.receiptNumber} impreso directamente y cajón abierto.`,
      };
    }
  }

  printHtmlDocument(buildReceiptTicketHtmlDocument(tx, options));
  return {
    method: 'driver-print',
    label: `Ticket ${tx.receiptNumber} enviado directamente a impresora TPV con apertura de cajón.`,
  };
}
