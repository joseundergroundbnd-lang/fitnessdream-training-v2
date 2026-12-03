import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { GoogleGenAI } from '@google/genai';
import {
  createGeminiClient,
  generateEnceladusVoiceClip,
  getMediaDurationSeconds,
  type AppTutorialCue,
} from './appTutorialsBuilder';
import { synthesizeCommercialFitnessTrack } from './spotAudioBuilder';

const execFileAsync = promisify(execFile);

const WIDTH = 1280;
const HEIGHT = 720;

const FONT_BOLD = 'DejaVu-Sans-Bold';
const FONT_REG = 'DejaVu-Sans';
const FONT_MONO = 'JetBrains-Mono-Bold';

const GESTION_VOICE_STYLE =
  'Warm, authoritative, crystal-clear Castilian Spanish (Spain) male club director explaining step by step how to run the Gestión accounting, TPV, charts, and nightly Cierre Z module of FitnessDreams Benidorm on desktop. Natural, unhurried, practical tutorial pacing with crisp Spanish diction.';

export const GESTION_VIDEO_CUES: AppTutorialCue[] = [
  {
    id: 'gestion_paso1_nube',
    slides: ['slide01_nube.png'],
    text: '¡Bienvenido a la guía paso a paso del apartado de Gestión y Contabilidad de FitnessDreams Benidorm! Punto número uno y el más importante antes de empezar la jornada: comprueba arriba que estás conectado a la nube. Debes ver el indicador verde de sincronización activa con tu cuenta de Google autorizada del club, como fitnessdream o joseunderground. Si trabajáis desde dos ordenadores a la vez, todo lo que cobres, des de alta o cierres en un equipo aparecerá al instante en el otro; y si quieres forzar una actualización inmediata, solo tienes que pulsar el botón Sincronizar ahora.',
  },
  {
    id: 'gestion_paso2_apertura_caja',
    slides: ['slide02_apertura.png'],
    text: 'Punto número dos: al abrir el gimnasio por la mañana, pulsa el botón dorado Apertura de Caja. Esto inicia el nuevo turno, deja los contadores de cobros del día completamente a cero y fija el cambio inicial de caja en cien euros exactos. Comprueba siempre físicamente que tienes esos cien euros de cambio en el cajón antes de registrar la primera venta del día.',
  },
  {
    id: 'gestion_paso3_tpv_y_factura',
    slides: ['slide03_tpv.png', 'slide04_factura.png'],
    text: 'Punto número tres: el uso diario del T P V con ejemplos reales. Puedes elegir cualquier tarifa desde la botonera rápida, como la cuota normal de cuarenta y cuatro euros, un bono Toro o una bebida del Fit Café, y buscar al socio escribiendo su nombre o directamente su número de socio, por ejemplo el cero cero cero uno para José Hernández. Al pulsar Cobrar en Metálico o Cobrar con Tarjeta, el botón queda bloqueado en oscuro marcando Cobrado para evitar que le des dos veces por error; si alguna vez te equivocas, dispones del botón rojo Borrar para anular ese cobro al instante. Además, con cada pago el socio recibe automáticamente un ticket de compra en el chat de su App de Socio y el recibo se guarda en su historial de pagos dentro de Mi Perfil. Y si un cliente necesita factura oficial, solo tienes que pulsar el botón Hacer Factura: la plantilla desglosa la base imponible y el veintiuno por ciento de I V A, permite rellenar el C I F de la empresa desde Dirección, enviársela directamente por correo electrónico y guardarla tanto en el perfil del socio para que la descargue como en su ficha dentro de Dirección.',
  },
  {
    id: 'gestion_paso4_calculadora_familia',
    slides: ['slide05_calculadora_familia.png'],
    text: 'Punto número cuatro: la Calculadora para parejas, familias o grupos con descuento del diez por ciento. Por ejemplo, seleccionamos dos socios en cuota mensual de cuarenta y cuatro euros: de ochenta y ocho euros baja automáticamente a setenta y nueve con veinte, es decir, treinta y nueve con sesenta por persona. Cuando pulsas Cargar en el T P V, la caja entra automáticamente en Modo Familia o Grupo y divide el importe entre los socios participantes. Ya solo tienes que elegir en cada casilla a los socios que se benefician del descuento, por ejemplo Unai Martínez y Nieve Martínez, y al cobrar se emiten sus dos recibos independientes, ambos reciben su ticket y los dos quedan activados por separado para entrar al gimnasio sin problemas.',
  },
  {
    id: 'gestion_paso5_graficas',
    slides: ['slide06_graficas.png'],
    text: 'Punto número cinco: cómo leer las cuatro gráficas de Gestión. Arriba a la izquierda tienes la gráfica en verde de ingresos en Metálico; a la derecha, en azul, todos los cobros realizados con Tarjeta. Debajo destaca la gráfica Combinada Total Caja Z apilada, que puedes ver a siete o catorce días y pulsar sobre cualquier jornada para inspeccionar su detalle exacto. Y la cuarta gráfica muestra el Desglose por Concepto para ver de un vistazo qué parte de la facturación viene de cuotas mensuales, bonos Toro, pases de día o tienda y Fit Café.',
  },
  {
    id: 'gestion_paso6_cierre_z',
    slides: ['slide07_cierre_arqueo.png', 'slide08_cierre_gmail_historial.png'],
    text: 'Punto número seis, presta mucha atención porque el Cierre Z nocturno es clave para llevar la contabilidad impecable. Abre el bloque de Cierre Z y utiliza la calculadora de arqueo para contar uno a uno tus billetes de cincuenta, veinte, diez y cinco euros junto con las monedas del cajón. El sistema descuenta automáticamente los cien euros fijos de cambio que siempre deben quedarse para la mañana siguiente y te indica la cifra exacta de efectivo a retirar y si la caja cuadra a cero con cero euros. Una vez cuadrada, revisa los correos destinatarios de Dirección y pulsa Enviar Cierre Z por Gmail para mandar el informe oficial con el archivo Excel adjunto. Por último, pulsa siempre Guardar Z en Historial para que el cierre quede archivado en la nube y puedas consultarlo cualquier día desde cualquier ordenador.',
  },
  {
    id: 'gestion_paso7_tabla_gestiones',
    slides: ['slide09_tabla_gestiones.png'],
    text: 'Y punto número siete, para terminar: al final de la pantalla tienes la Tabla de Gestiones y Cobros del Día. Aquí aparecen en tiempo real todas las operaciones realizadas hoy con su hora exacta, número de ticket, la foto y número del socio, el concepto cobrado, si fue en metálico o tarjeta y el importe. Desde cualquier fila de esta tabla puedes generar y enviar una factura oficial en cualquier momento o anular un movimiento erróneo en un segundo. ¡Con estos siete pasos dominas por completo la Gestión diaria de FitnessDreams Benidorm!',
  },
];

function escapeMvgText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"');
}

class MvgCanvas {
  private lines: string[] = [];

  constructor(bgHex = '#06080D') {
    this.lines.push(`viewbox 0 0 ${WIDTH} ${HEIGHT}`);
    this.lines.push(`fill '${bgHex}'`);
    this.lines.push(`rectangle 0,0 ${WIDTH},${HEIGHT}`);
  }

  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    opts: { fill?: string; stroke?: string; strokeWidth?: number; rx?: number } = {}
  ): this {
    const fill = opts.fill ?? 'none';
    const stroke = opts.stroke ?? 'none';
    const sw = opts.strokeWidth ?? 1;
    const rx = opts.rx ?? 0;
    this.lines.push(`fill '${fill}'`);
    this.lines.push(`stroke '${stroke}'`);
    this.lines.push(`stroke-width ${sw}`);
    if (rx > 0) {
      this.lines.push(`roundrectangle ${x},${y} ${x + w},${y + h} ${rx},${rx}`);
    } else {
      this.lines.push(`rectangle ${x},${y} ${x + w},${y + h}`);
    }
    return this;
  }

  circle(
    cx: number,
    cy: number,
    r: number,
    opts: { fill?: string; stroke?: string; strokeWidth?: number } = {}
  ): this {
    this.lines.push(`fill '${opts.fill ?? 'none'}'`);
    this.lines.push(`stroke '${opts.stroke ?? 'none'}'`);
    this.lines.push(`stroke-width ${opts.strokeWidth ?? 1}`);
    this.lines.push(`circle ${cx},${cy} ${cx + r},${cy}`);
    return this;
  }

  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    stroke: string,
    strokeWidth = 2
  ): this {
    this.lines.push(`fill 'none'`);
    this.lines.push(`stroke '${stroke}'`);
    this.lines.push(`stroke-width ${strokeWidth}`);
    this.lines.push(`line ${x1},${y1} ${x2},${y2}`);
    return this;
  }

  polygon(
    pts: Array<[number, number]>,
    opts: { fill?: string; stroke?: string; strokeWidth?: number } = {}
  ): this {
    this.lines.push(`fill '${opts.fill ?? 'none'}'`);
    this.lines.push(`stroke '${opts.stroke ?? 'none'}'`);
    this.lines.push(`stroke-width ${opts.strokeWidth ?? 1}`);
    this.lines.push(`polygon ${pts.map(([x, y]) => `${x},${y}`).join(' ')}`);
    return this;
  }

  text(
    x: number,
    y: number,
    content: string,
    opts: {
      size?: number;
      fill?: string;
      font?: string;
    } = {}
  ): this {
    this.lines.push(`stroke 'none'`);
    this.lines.push(`fill '${opts.fill ?? '#F8FAFC'}'`);
    this.lines.push(`font '${opts.font ?? FONT_REG}'`);
    this.lines.push(`font-size ${opts.size ?? 18}`);
    this.lines.push(`text ${x},${y} '${escapeMvgText(content)}'`);
    return this;
  }

  pill(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    opts: {
      bg: string;
      border: string;
      textColor: string;
      size?: number;
      font?: string;
      padX?: number;
    }
  ): this {
    this.rect(x, y, w, h, { fill: opts.bg, stroke: opts.border, strokeWidth: 1.5, rx: 10 });
    const sz = opts.size ?? 14;
    this.text(x + (opts.padX ?? 14), y + Math.round(h / 2 + sz * 0.36), label, {
      size: sz,
      fill: opts.textColor,
      font: opts.font ?? FONT_BOLD,
    });
    return this;
  }

  chrome(stepNum: number, stepLabel: string, title: string, subtitle: string): this {
    // Subtle top ambient gold header band
    this.rect(0, 0, WIDTH, 92, { fill: '#0A0F1A' });
    this.line(0, 92, WIDTH, 92, '#1E293B', 2);
    this.line(0, 0, WIDTH, 0, '#F59E0B', 4);

    // Brand emblem
    this.rect(36, 20, 48, 48, { fill: '#1C1917', stroke: '#F59E0B', strokeWidth: 2, rx: 12 });
    this.text(47, 52, 'FD', { size: 22, fill: '#FBBF24', font: FONT_BOLD });
    this.text(98, 42, 'FITNESSDREAMS BENIDORM', { size: 14, fill: '#FBBF24', font: FONT_BOLD });
    this.text(98, 63, 'GUÍA OFICIAL DE GESTIÓN · TPV, GRÁFICAS Y CIERRE Z', {
      size: 12,
      fill: '#94A3B8',
      font: FONT_REG,
    });

    // Step indicator badge on top right
    this.pill(948, 24, 296, 42, `${stepLabel}  ·  ${stepNum} / 7`, {
      bg: '#2A1D08',
      border: '#F59E0B',
      textColor: '#FDE68A',
      size: 15,
      font: FONT_BOLD,
      padX: 18,
    });

    // Slide headline
    this.text(40, 142, title, { size: 30, fill: '#FFFFFF', font: FONT_BOLD });
    this.text(40, 172, subtitle, { size: 16, fill: '#94A3B8', font: FONT_REG });

    // Bottom step progress bar (7 segments)
    const barY = 682;
    this.rect(0, 668, WIDTH, 52, { fill: '#080C14' });
    this.line(0, 668, WIDTH, 668, '#1E293B', 1);
    const labels = ['1 Nube', '2 Apertura', '3 TPV/Fact', '4 Familia', '5 Gráficas', '6 Cierre Z', '7 Tabla'];
    const segW = 166;
    const startX = 40;
    for (let i = 0; i < 7; i++) {
      const sx = startX + i * (segW + 8);
      const active = i + 1 === stepNum;
      const done = i + 1 < stepNum;
      this.rect(sx, barY, segW, 26, {
        fill: active ? '#F59E0B' : done ? '#14532D' : '#111827',
        stroke: active ? '#FDE68A' : done ? '#22C55E' : '#1F2937',
        strokeWidth: 1,
        rx: 7,
      });
      this.text(sx + 14, barY + 18, labels[i], {
        size: 12,
        fill: active ? '#06080D' : done ? '#BBF7D0' : '#94A3B8',
        font: active ? FONT_BOLD : FONT_REG,
      });
    }
    return this;
  }

  toMvg(): string {
    return this.lines.join('\n') + '\n';
  }
}

async function renderMvgToPng(canvas: MvgCanvas, outPngPath: string): Promise<void> {
  const mvgPath = outPngPath.replace(/\.png$/, '.mvg');
  fs.writeFileSync(mvgPath, canvas.toMvg(), 'utf8');
  await execFileAsync('convert', [
    '-size',
    `${WIDTH}x${HEIGHT}`,
    'xc:#06080D',
    '-antialias',
    '-draw',
    `@${mvgPath}`,
    outPngPath,
  ]);
}

function buildSlide01Nube(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    1,
    'PASO 1 · NUBE',
    '1. Comprobar Conexión a la Nube y Sincronización',
    'Antes de cobrar o dar altas, verifica la sesión Google verde para sincronizar todos los ordenadores del club'
  );

  // Top live sync status bar card
  c.rect(40, 200, 1200, 96, { fill: '#0A1C17', stroke: '#10B981', strokeWidth: 2, rx: 16 });
  c.circle(84, 248, 12, { fill: '#10B981', stroke: '#A7F3D0', strokeWidth: 3 });
  c.text(114, 241, 'SINCRONIZACIÓN EN LA NUBE ACTIVA · TIEMPO REAL', {
    size: 18,
    fill: '#6EE7B7',
    font: FONT_BOLD,
  });
  c.text(114, 268, 'Cuenta autorizada: fitnessdream472@gmail.com  ·  Socios, fotos, cobros, facturas y Cierre Z en vivo', {
    size: 15,
    fill: '#D1FAE5',
    font: FONT_REG,
  });
  c.pill(968, 224, 246, 48, '↻  Sincronizar ahora', {
    bg: '#10B981',
    border: '#6EE7B7',
    textColor: '#04120E',
    size: 16,
    font: FONT_BOLD,
    padX: 28,
  });

  // 2-computer real-time sync diagram
  // Left PC
  c.rect(40, 330, 360, 292, { fill: '#0D1320', stroke: '#38BDF8', strokeWidth: 2, rx: 16 });
  c.pill(64, 352, 254, 34, 'ORDENADOR 1 · RECEPCIÓN', {
    bg: '#0C2438',
    border: '#38BDF8',
    textColor: '#7DD3FC',
    size: 13,
  });
  c.text(64, 418, 'fitnessdream472@gmail.com', { size: 16, fill: '#FFFFFF', font: FONT_MONO });
  c.rect(64, 442, 312, 46, { fill: '#09111B', stroke: '#1E293B', rx: 10 });
  c.text(80, 471, '✓ Alta de Jesús + Foto de perfil', { size: 14, fill: '#A7F3D0', font: FONT_REG });
  c.rect(64, 500, 312, 46, { fill: '#09111B', stroke: '#1E293B', rx: 10 });
  c.text(80, 529, '✓ Cobro cuota 44,00 € (Efectivo)', { size: 14, fill: '#FDE68A', font: FONT_REG });
  c.rect(64, 558, 312, 46, { fill: '#09111B', stroke: '#1E293B', rx: 10 });
  c.text(80, 587, '✓ Factura FAC-2026-0001 emitida', { size: 14, fill: '#BAE6FD', font: FONT_REG });

  // Center Cloud Node
  c.line(400, 476, 486, 476, '#10B981', 4);
  c.polygon([[486, 466], [504, 476], [486, 486]], { fill: '#10B981' });
  c.line(776, 476, 862, 476, '#10B981', 4);
  c.polygon([[862, 466], [880, 476], [862, 486]], { fill: '#10B981' });

  c.rect(506, 360, 268, 232, { fill: '#0B1622', stroke: '#F59E0B', strokeWidth: 2.5, rx: 20 });
  c.text(552, 412, 'NUBE DEL CLUB', { size: 20, fill: '#FBBF24', font: FONT_BOLD });
  c.text(556, 440, 'Firebase Firestore', { size: 15, fill: '#94A3B8', font: FONT_MONO });
  c.pill(534, 464, 212, 34, '●  En línea · < 1 seg', {
    bg: '#0D2A20',
    border: '#10B981',
    textColor: '#6EE7B7',
    size: 13,
    padX: 28,
  });
  c.text(538, 528, '• Altas y fotos de socios', { size: 14, fill: '#E2E8F0' });
  c.text(538, 552, '• Cobros, TPV y Facturas', { size: 14, fill: '#E2E8F0' });
  c.text(538, 576, '• Apertura y Cierre Z', { size: 14, fill: '#E2E8F0' });

  // Right PC
  c.rect(880, 330, 360, 292, { fill: '#0D1320', stroke: '#F59E0B', strokeWidth: 2, rx: 16 });
  c.pill(904, 352, 232, 34, 'ORDENADOR 2 · DIRECCIÓN', {
    bg: '#2A1D08',
    border: '#F59E0B',
    textColor: '#FDE68A',
    size: 13,
  });
  c.text(904, 418, 'joseundergroundbnd@gmail', { size: 16, fill: '#FFFFFF', font: FONT_MONO });
  c.rect(904, 442, 312, 46, { fill: '#0A1C17', stroke: '#10B981', rx: 10 });
  c.text(920, 471, '✓ Recibe ficha y foto al instante', { size: 14, fill: '#A7F3D0' });
  c.rect(904, 500, 312, 46, { fill: '#0A1C17', stroke: '#10B981', rx: 10 });
  c.text(920, 529, '✓ Caja del día actualizada +44 €', { size: 14, fill: '#FDE68A' });
  c.rect(904, 558, 312, 46, { fill: '#0A1C17', stroke: '#10B981', rx: 10 });
  c.text(920, 587, '✓ Factura visible en Dirección', { size: 14, fill: '#BAE6FD' });

  return c;
}

function buildSlide02Apertura(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    2,
    'PASO 2 · APERTURA',
    '2. Apertura de Caja Mañanera y Cambio Inicial (100,00 €)',
    'Al abrir por la mañana pulsa Apertura de Caja: reinicia el turno a 0,00 € y confirma los 100 € de fondo'
  );

  // Left Action Card
  c.rect(40, 204, 590, 420, { fill: '#0C121E', stroke: '#F59E0B', strokeWidth: 2, rx: 18 });
  c.pill(68, 230, 240, 34, 'RUTINA DE MAÑANA · 08:00', {
    bg: '#2A1D08',
    border: '#F59E0B',
    textColor: '#FDE68A',
    size: 13,
  });
  c.text(68, 302, 'Botón de Apertura de Caja', { size: 24, fill: '#FFFFFF', font: FONT_BOLD });
  c.text(68, 334, 'Pulsa al empezar la jornada para abrir el turno del día:', { size: 15, fill: '#94A3B8' });

  // Prominent Gold Button mockup
  c.rect(68, 364, 534, 74, { fill: '#F59E0B', stroke: '#FDE68A', strokeWidth: 2.5, rx: 14 });
  c.text(146, 410, '☀   APERTURA DE CAJA (PONER A 0 €)', {
    size: 20,
    fill: '#06080D',
    font: FONT_BOLD,
  });

  // 3 checklist items
  c.rect(68, 462, 534, 42, { fill: '#09111C', stroke: '#1E293B', rx: 10 });
  c.text(86, 488, '1. Contadores Metálico y Tarjeta reiniciados a 0,00 €', { size: 14, fill: '#E2E8F0' });
  c.rect(68, 512, 534, 42, { fill: '#09111C', stroke: '#1E293B', rx: 10 });
  c.text(86, 538, '2. Registro de hora y responsable sincronizado en nube', { size: 14, fill: '#E2E8F0' });
  c.rect(68, 562, 534, 42, { fill: '#09111C', stroke: '#1E293B', rx: 10 });
  c.text(86, 588, '3. Fondo fijo de cambio confirmado en 100,00 € exactos', { size: 14, fill: '#6EE7B7', font: FONT_BOLD });

  // Right KPI Confirmation Panel
  c.rect(660, 204, 580, 420, { fill: '#0A131E', stroke: '#10B981', strokeWidth: 2, rx: 18 });
  c.text(692, 248, 'ESTADO DEL CAJÓN AL ABRIR', { size: 16, fill: '#6EE7B7', font: FONT_BOLD });

  // Big 100,00 € card
  c.rect(692, 272, 516, 152, { fill: '#0A221A', stroke: '#10B981', strokeWidth: 2, rx: 14 });
  c.text(720, 308, 'CAMBIO INICIAL FIJO EN CAJA', { size: 14, fill: '#A7F3D0', font: FONT_BOLD });
  c.text(720, 376, '100,00 €', { size: 58, fill: '#FFFFFF', font: FONT_MONO });
  c.text(720, 408, 'Comprobar físicamente en billetes pequeños y monedas', { size: 14, fill: '#6EE7B7' });

  // Three zeroed counters
  const kpis = [
    { label: 'METÁLICO HOY', value: '0,00 €', border: '#10B981', color: '#6EE7B7' },
    { label: 'TARJETA HOY', value: '0,00 €', border: '#38BDF8', color: '#7DD3FC' },
    { label: 'TOTAL CAJA Z', value: '0,00 €', border: '#F59E0B', color: '#FDE68A' },
  ];
  kpis.forEach((k, i) => {
    const kx = 692 + i * 176;
    c.rect(kx, 446, 164, 102, { fill: '#0D1524', stroke: k.border, strokeWidth: 1.5, rx: 12 });
    c.text(kx + 16, 476, k.label, { size: 11, fill: '#94A3B8', font: FONT_BOLD });
    c.text(kx + 16, 522, k.value, { size: 26, fill: k.color, font: FONT_MONO });
  });

  c.pill(692, 566, 516, 40, '✓  Caja abierta hoy 08:02 por Dirección · Lista para cobrar', {
    bg: '#0E241C',
    border: '#10B981',
    textColor: '#A7F3D0',
    size: 14,
  });

  return c;
}

function buildSlide03Tpv(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    3,
    'PASO 3A · TPV',
    '3. Uso del TPV con Ejemplos, Bloqueo «COBRADO» y Ticket',
    'Botonera rápida, búsqueda por número de socio, cobro bloqueado en oscuro anti-duplicados y botón Borrar'
  );

  // Left: Quick Buttons + Member Search
  c.rect(40, 200, 620, 434, { fill: '#0C121E', stroke: '#334155', strokeWidth: 2, rx: 16 });
  c.text(64, 236, 'BOTONERA RÁPIDA DEL TPV', { size: 15, fill: '#FBBF24', font: FONT_BOLD });

  const quickBtns = [
    { name: 'Cuota Mensual Normal', price: '44,00 €', active: true },
    { name: 'Cuota Trimestral', price: '115,00 €', active: false },
    { name: 'Bono Toro (8 clases)', price: '45,00 €', active: false },
    { name: 'Pase de Día', price: '10,00 €', active: false },
    { name: 'Fit Café / Bebida', price: '2,50 €', active: false },
    { name: 'Matrícula / Llavero', price: '15,00 €', active: false },
  ];
  quickBtns.forEach((b, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const bx = 64 + col * 194;
    const by = 252 + row * 82;
    c.rect(bx, by, 182, 70, {
      fill: b.active ? '#2B1F0A' : '#111827',
      stroke: b.active ? '#F59E0B' : '#334155',
      strokeWidth: b.active ? 2.5 : 1.5,
      rx: 12,
    });
    c.text(bx + 12, by + 28, b.name, {
      size: 12,
      fill: b.active ? '#FDE68A' : '#CBD5E1',
      font: FONT_BOLD,
    });
    c.text(bx + 12, by + 56, b.price, {
      size: 20,
      fill: b.active ? '#FFFFFF' : '#38BDF8',
      font: FONT_MONO,
    });
  });

  // Member Search by Number or Name
  c.text(64, 444, 'BUSCAR SOCIO POR NÚMERO O NOMBRE', { size: 14, fill: '#7DD3FC', font: FONT_BOLD });
  c.rect(64, 458, 572, 46, { fill: '#060A12', stroke: '#38BDF8', strokeWidth: 2, rx: 10 });
  c.text(84, 487, '🔍  0001   →   José Hernández · FD-0001 · Cuota Normal', {
    size: 15,
    fill: '#FFFFFF',
    font: FONT_BOLD,
  });

  // Selected member strip
  c.rect(64, 518, 572, 92, { fill: '#0A1C17', stroke: '#10B981', strokeWidth: 1.5, rx: 12 });
  c.circle(106, 564, 26, { fill: '#1E293B', stroke: '#F59E0B', strokeWidth: 2 });
  c.text(92, 571, 'JH', { size: 18, fill: '#FBBF24', font: FONT_BOLD });
  c.text(146, 552, 'José Hernández  ·  Socio Nº 0001', { size: 17, fill: '#FFFFFF', font: FONT_BOLD });
  c.text(146, 577, 'Estado: Al día ✓  ·  Ticket automático activado en su App Socio', {
    size: 13,
    fill: '#6EE7B7',
  });
  c.text(146, 597, 'Historial de pagos actualizado en Mi Perfil', { size: 12, fill: '#A7F3D0' });

  // Right: Payment Deck + Locked Dark State + Undo Button
  c.rect(684, 200, 556, 434, { fill: '#0C121E', stroke: '#F59E0B', strokeWidth: 2, rx: 16 });
  c.text(712, 238, 'COBRO Y PROTECCIÓN ANTI-DUPLICADOS', { size: 15, fill: '#FBBF24', font: FONT_BOLD });

  // Price Display
  c.rect(712, 256, 500, 72, { fill: '#06080D', stroke: '#334155', rx: 12 });
  c.text(732, 286, 'CONCEPTO: Cuota Mensual Normal', { size: 13, fill: '#94A3B8' });
  c.text(732, 314, 'Socio: José Hernández (0001)', { size: 15, fill: '#E2E8F0', font: FONT_BOLD });
  c.text(1042, 306, '44,00 €', { size: 32, fill: '#FBBF24', font: FONT_MONO });

  // Locked Dark Charged State
  c.rect(712, 346, 242, 82, { fill: '#090D14', stroke: '#475569', strokeWidth: 2, rx: 12 });
  c.text(746, 382, '🔒  COBRADO', { size: 19, fill: '#94A3B8', font: FONT_BOLD });
  c.text(734, 408, 'Metálico · Bloqueado', { size: 13, fill: '#64748B' });

  c.rect(970, 346, 242, 82, { fill: '#090D14', stroke: '#475569', strokeWidth: 2, rx: 12 });
  c.text(1004, 382, '🔒  COBRADO', { size: 19, fill: '#94A3B8', font: FONT_BOLD });
  c.text(994, 408, 'Tarjeta · Bloqueado', { size: 13, fill: '#64748B' });

  // Safety Notice + Red Delete button
  c.rect(712, 444, 500, 62, { fill: '#1C1014', stroke: '#F43F5E', strokeWidth: 1.5, rx: 12 });
  c.text(730, 470, 'Aviso: ya cobrado (botón bloqueado).', { size: 14, fill: '#FDA4AF', font: FONT_BOLD });
  c.text(730, 492, '¿Te equivocaste? Pulsa Borrar para anular:', { size: 13, fill: '#FECDD3' });
  c.pill(1048, 456, 150, 38, '✕  Borrar', {
    bg: '#E11D48',
    border: '#FDA4AF',
    textColor: '#FFFFFF',
    size: 14,
    padX: 30,
  });

  // Auto-ticket sent confirmation + Invoice shortcut
  c.rect(712, 522, 500, 92, { fill: '#091E1A', stroke: '#10B981', strokeWidth: 1.5, rx: 12 });
  c.text(730, 548, '✉  TICKET DE COMPRA ENVIADO AL SOCIO', { size: 14, fill: '#6EE7B7', font: FONT_BOLD });
  c.text(730, 572, 'Recibido en su Chat de Recepción + guardado en su', { size: 13, fill: '#D1FAE5' });
  c.text(730, 594, 'Historial de Pagos (Mi Perfil) con fecha y concepto.', { size: 13, fill: '#D1FAE5' });

  return c;
}

function buildSlide04Factura(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    3,
    'PASO 3B · FACTURA',
    '3B. Botón «Hacer Factura»: CIF Editable, Email y Perfil',
    'Genera la factura oficial española desde el TPV, envíala por correo y guárdala en el perfil del socio y Dirección'
  );

  // Left: Invoice Template Card
  c.rect(40, 200, 680, 434, { fill: '#0E1524', stroke: '#F59E0B', strokeWidth: 2, rx: 16 });
  c.rect(64, 222, 632, 58, { fill: '#1C160A', stroke: '#F59E0B', strokeWidth: 1.5, rx: 10 });
  c.text(84, 250, 'FACTURA OFICIAL  ·  FAC-2026-0001', { size: 18, fill: '#FBBF24', font: FONT_BOLD });
  c.text(84, 270, 'FitnessDreams Benidorm  ·  Emitida desde TPV Dirección', { size: 12, fill: '#FDE68A' });

  // Editable CIF Field (highlighted blank by default)
  c.rect(64, 296, 632, 74, { fill: '#1B1308', stroke: '#FBBF24', strokeWidth: 2, rx: 12 });
  c.text(82, 322, 'CIF / NIF DE LA EMPRESA (editable por Dirección)', {
    size: 13,
    fill: '#FBBF24',
    font: FONT_BOLD,
  });
  c.rect(82, 332, 594, 28, { fill: '#06080D', stroke: '#94A3B8', rx: 6 });
  c.text(94, 351, 'En blanco hasta recibir CIF definitivo · Se guarda al rellenarlo', {
    size: 13,
    fill: '#CBD5E1',
    font: FONT_MONO,
  });

  // Client & Breakdown
  c.rect(64, 386, 304, 118, { fill: '#090F1A', stroke: '#334155', rx: 12 });
  c.text(82, 412, 'DATOS DEL SOCIO / CLIENTE', { size: 12, fill: '#7DD3FC', font: FONT_BOLD });
  c.text(82, 438, 'José Hernández (FD-0001)', { size: 15, fill: '#FFFFFF', font: FONT_BOLD });
  c.text(82, 462, 'NIF cliente: opcional / editable', { size: 13, fill: '#94A3B8' });
  c.text(82, 486, 'Concepto: Cuota Mensual Normal', { size: 13, fill: '#E2E8F0' });

  c.rect(384, 386, 312, 118, { fill: '#090F1A', stroke: '#334155', rx: 12 });
  c.text(402, 412, 'DESGLOSE FISCAL (IVA 21%)', { size: 12, fill: '#6EE7B7', font: FONT_BOLD });
  c.text(402, 438, 'Base Imponible:      36,36 €', { size: 14, fill: '#E2E8F0', font: FONT_MONO });
  c.text(402, 462, 'IVA (21%):            7,64 €', { size: 14, fill: '#E2E8F0', font: FONT_MONO });
  c.text(402, 490, 'TOTAL FACTURA:       44,00 €', { size: 16, fill: '#FBBF24', font: FONT_MONO });

  // Action buttons at bottom of modal
  c.pill(64, 524, 200, 44, 'Guardar en Perfil', {
    bg: '#1E293B',
    border: '#64748B',
    textColor: '#FFFFFF',
    size: 14,
    padX: 28,
  });
  c.pill(276, 524, 260, 44, '✉ Guardar y Enviar Email', {
    bg: '#F59E0B',
    border: '#FDE68A',
    textColor: '#06080D',
    size: 14,
    padX: 24,
  });
  c.pill(548, 524, 148, 44, 'Imprimir / PDF', {
    bg: '#0C2438',
    border: '#38BDF8',
    textColor: '#7DD3FC',
    size: 13,
    padX: 18,
  });

  c.text(64, 606, 'También disponible en cada fila de la Tabla de Gestiones del Día.', {
    size: 14,
    fill: '#94A3B8',
  });

  // Right: 3 Automatic Destinations
  c.rect(748, 200, 492, 434, { fill: '#0B1220', stroke: '#38BDF8', strokeWidth: 2, rx: 16 });
  c.text(776, 238, '¿DÓNDE LLEGA CADA FACTURA?', { size: 16, fill: '#7DD3FC', font: FONT_BOLD });

  const dests = [
    {
      badge: '1 · CORREO ELECTRÓNICO (GMAIL)',
      title: 'Envío directo al email del socio',
      line1: 'Se manda por Gmail con la factura HTML oficial',
      line2: 'lista para guardar o imprimir desde cualquier correo.',
      border: '#F59E0B',
      bg: '#1A150B',
      color: '#FDE68A',
    },
    {
      badge: '2 · APP SOCIO → MI PERFIL',
      title: 'Pestaña «Pagos y Facturas» del socio',
      line1: 'El socio recibe aviso en su chat y puede descargar',
      line2: 'o imprimir su factura oficial siempre que quiera.',
      border: '#10B981',
      bg: '#0A1C17',
      color: '#6EE7B7',
    },
    {
      badge: '3 · FICHA DEL SOCIO EN DIRECCIÓN',
      title: 'Archivo permanente en la nube',
      line1: 'Dirección accede siempre a todas las facturas',
      line2: 'emitidas para consultarlas, imprimirlas o reenviarlas.',
      border: '#38BDF8',
      bg: '#0B1B2B',
      color: '#BAE6FD',
    },
  ];

  dests.forEach((d, idx) => {
    const dy = 264 + idx * 118;
    c.rect(776, dy, 436, 102, { fill: d.bg, stroke: d.border, strokeWidth: 1.5, rx: 12 });
    c.text(796, dy + 28, d.badge, { size: 12, fill: d.color, font: FONT_BOLD });
    c.text(796, dy + 54, d.title, { size: 16, fill: '#FFFFFF', font: FONT_BOLD });
    c.text(796, dy + 78, d.line1, { size: 12, fill: '#CBD5E1' });
    c.text(796, dy + 94, d.line2, { size: 12, fill: '#CBD5E1' });
  });

  return c;
}

function buildSlide05CalculadoraFamilia(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    4,
    'PASO 4 · FAMILIA',
    '4. Calculadora Familia / Grupos (-10%) → Reparto en TPV',
    'Pasa el cálculo familiar al TPV y elige cada socio beneficiado: divide el pago y activa a todos por separado'
  );

  // Left: Family Calculator
  c.rect(40, 200, 540, 434, { fill: '#0C121E', stroke: '#F59E0B', strokeWidth: 2, rx: 16 });
  c.pill(66, 224, 270, 34, 'CALCULADORA PAREJA / FAMILIA', {
    bg: '#2A1D08',
    border: '#F59E0B',
    textColor: '#FDE68A',
    size: 13,
  });

  c.text(66, 294, 'Tipo de cuota:  Mensual Normal (44,00 €)', { size: 16, fill: '#FFFFFF', font: FONT_BOLD });
  c.text(66, 326, 'Número de socios:  2 personas (Familia / Pareja)', { size: 16, fill: '#7DD3FC', font: FONT_BOLD });

  c.rect(66, 348, 488, 134, { fill: '#070B12', stroke: '#334155', rx: 12 });
  c.text(88, 380, 'Importe sin descuento (2 × 44 €):     88,00 €', { size: 15, fill: '#94A3B8', font: FONT_MONO });
  c.text(88, 412, 'Descuento familiar (-10%):            -8,80 €', { size: 15, fill: '#6EE7B7', font: FONT_MONO });
  c.line(88, 428, 534, 428, '#334155', 1);
  c.text(88, 462, 'TOTAL: 79,20 €   (39,60 € / socio)', { size: 19, fill: '#FBBF24', font: FONT_MONO });

  c.rect(66, 504, 488, 58, { fill: '#F59E0B', stroke: '#FDE68A', strokeWidth: 2, rx: 12 });
  c.text(122, 540, '➜   CARGAR EN EL TPV (DIVIDIR SOCIOS)', {
    size: 18,
    fill: '#06080D',
    font: FONT_BOLD,
  });
  c.text(66, 594, 'Al pulsar, el TPV abre automáticamente tantas casillas', { size: 13, fill: '#CBD5E1' });
  c.text(66, 614, 'como socios haya en la familia o grupo.', { size: 13, fill: '#CBD5E1' });

  // Arrow between panels
  c.line(586, 416, 650, 416, '#F59E0B', 5);
  c.polygon([[646, 404], [670, 416], [646, 428]], { fill: '#F59E0B' });

  // Right: TPV Split Mode
  c.rect(676, 200, 564, 434, { fill: '#0B1320', stroke: '#10B981', strokeWidth: 2, rx: 16 });
  c.pill(702, 224, 344, 34, 'TPV · MODO FAMILIA / GRUPO (2 SOCIOS)', {
    bg: '#0A221A',
    border: '#10B981',
    textColor: '#6EE7B7',
    size: 13,
  });
  c.text(702, 286, 'Selecciona los socios beneficiados del descuento:', {
    size: 15,
    fill: '#E2E8F0',
    font: FONT_BOLD,
  });

  // Member Slot 1
  c.rect(702, 304, 512, 98, { fill: '#0A1C17', stroke: '#10B981', strokeWidth: 1.5, rx: 12 });
  c.text(722, 332, 'SOCIO 1  ·  39,60 €', { size: 14, fill: '#6EE7B7', font: FONT_BOLD });
  c.text(722, 360, 'Unai Martínez  (Socio Nº 0003)', { size: 18, fill: '#FFFFFF', font: FONT_BOLD });
  c.text(722, 386, '✓ Activado al día + Ticket propio enviado a su App', { size: 13, fill: '#A7F3D0' });

  // Member Slot 2
  c.rect(702, 416, 512, 98, { fill: '#0A1C17', stroke: '#10B981', strokeWidth: 1.5, rx: 12 });
  c.text(722, 444, 'SOCIO 2  ·  39,60 €', { size: 14, fill: '#6EE7B7', font: FONT_BOLD });
  c.text(722, 472, 'Nieve Martínez  (Socio Nº 0004)', { size: 18, fill: '#FFFFFF', font: FONT_BOLD });
  c.text(722, 498, '✓ Activada al día + Ticket propio enviado a su App', { size: 13, fill: '#A7F3D0' });

  // Final Result Banner
  c.rect(702, 532, 512, 82, { fill: '#102338', stroke: '#38BDF8', strokeWidth: 1.5, rx: 12 });
  c.text(722, 560, 'RESULTADO AL COBRAR 79,20 €:', { size: 14, fill: '#7DD3FC', font: FONT_BOLD });
  c.text(722, 584, '• Se registran 2 recibos individuales (39,60 € c/u)', { size: 13, fill: '#E2E8F0' });
  c.text(722, 604, '• Ambos socios tienen acceso QR activo en el torno', { size: 13, fill: '#E2E8F0' });

  return c;
}

function buildSlide06Graficas(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    5,
    'PASO 5 · GRÁFICAS',
    '5. Explicación de las 4 Gráficas de Contabilidad',
    'Control visual diario y semanal de Metálico, Tarjeta, Combinada Total Caja Z (7/14 días) y Desglose por Concepto'
  );

  // Chart 1: Metálico (Green)
  c.rect(40, 198, 586, 210, { fill: '#0B131E', stroke: '#10B981', strokeWidth: 1.8, rx: 14 });
  c.text(62, 228, '1 · GRÁFICA METÁLICO (EFECTIVO)', { size: 15, fill: '#6EE7B7', font: FONT_BOLD });
  c.text(468, 228, 'Hoy: 214,00 €', { size: 15, fill: '#FFFFFF', font: FONT_MONO });
  const cashVals = [45, 70, 58, 92, 84, 66, 108];
  const days = ['L', 'M', 'X', 'J', 'V', 'S', 'Hoy'];
  cashVals.forEach((h, i) => {
    const bx = 74 + i * 74;
    const by = 374 - h;
    c.rect(bx, by, 44, h, { fill: i === 6 ? '#10B981' : '#065F46', stroke: '#34D399', rx: 6 });
    c.text(bx + 12, 396, days[i], { size: 13, fill: '#94A3B8', font: FONT_BOLD });
  });

  // Chart 2: Tarjeta (Blue)
  c.rect(654, 198, 586, 210, { fill: '#0B131E', stroke: '#38BDF8', strokeWidth: 1.8, rx: 14 });
  c.text(676, 228, '2 · GRÁFICA TARJETA (DATÁFONO)', { size: 15, fill: '#7DD3FC', font: FONT_BOLD });
  c.text(1082, 228, 'Hoy: 176,00 €', { size: 15, fill: '#FFFFFF', font: FONT_MONO });
  const cardVals = [60, 82, 74, 65, 96, 54, 98];
  cardVals.forEach((h, i) => {
    const bx = 688 + i * 74;
    const by = 374 - h;
    c.rect(bx, by, 44, h, { fill: i === 6 ? '#38BDF8' : '#075985', stroke: '#7DD3FC', rx: 6 });
    c.text(bx + 12, 396, days[i], { size: 13, fill: '#94A3B8', font: FONT_BOLD });
  });

  // Chart 3: Combinada Total Caja Z (Stacked)
  c.rect(40, 426, 586, 218, { fill: '#0B131E', stroke: '#F59E0B', strokeWidth: 1.8, rx: 14 });
  c.text(62, 456, '3 · COMBINADA TOTAL CAJA Z (7 / 14 DÍAS)', { size: 15, fill: '#FBBF24', font: FONT_BOLD });
  c.pill(480, 438, 128, 28, 'Interactiva 👆', {
    bg: '#2A1D08',
    border: '#F59E0B',
    textColor: '#FDE68A',
    size: 12,
    padX: 16,
  });
  for (let i = 0; i < 7; i++) {
    const bx = 74 + i * 74;
    const ch = Math.round(cashVals[i] * 0.65);
    const kh = Math.round(cardVals[i] * 0.65);
    c.rect(bx, 606 - ch, 44, ch, { fill: '#10B981', rx: 4 });
    c.rect(bx, 606 - ch - kh - 2, 44, kh, { fill: '#38BDF8', rx: 4 });
    c.text(bx + 12, 628, days[i], { size: 13, fill: '#CBD5E1', font: FONT_BOLD });
  }

  // Chart 4: Breakdown by Concept
  c.rect(654, 426, 586, 218, { fill: '#0B131E', stroke: '#A78BFA', strokeWidth: 1.8, rx: 14 });
  c.text(676, 456, '4 · DESGLOSE POR CONCEPTO', { size: 15, fill: '#C4B5FD', font: FONT_BOLD });
  const concepts = [
    { label: 'Cuotas Mensuales y Familias', val: '248 €', pct: 340, color: '#F59E0B' },
    { label: 'Bonos Toro (BJJ/Box/Jump)', val: '90 €', pct: 185, color: '#38BDF8' },
    { label: 'Pases de Día y Matrículas', val: '35 €', pct: 105, color: '#10B981' },
    { label: 'Fit Café / Tienda / Bebidas', val: '17 €', pct: 65, color: '#A78BFA' },
  ];
  concepts.forEach((item, idx) => {
    const ry = 482 + idx * 38;
    c.text(676, ry + 14, item.label, { size: 13, fill: '#E2E8F0' });
    c.rect(900, ry, 250, 18, { fill: '#111827', rx: 6 });
    c.rect(900, ry, Math.min(250, Math.round((item.pct / 340) * 240)), 18, { fill: item.color, rx: 6 });
    c.text(1162, ry + 14, item.val, { size: 13, fill: '#FFFFFF', font: FONT_MONO });
  });

  return c;
}

function buildSlide07CierreArqueo(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    6,
    'PASO 6A · CIERRE Z',
    '6A. Cierre Z Nocturno: Calculadora de Arqueo y Cuadre',
    'Cuenta billetes y monedas en la calculadora: descuenta automáticamente los 100 € de cambio fijo para mañana'
  );

  // Left: Bill & Coin Counter
  c.rect(40, 200, 620, 434, { fill: '#0C121E', stroke: '#F59E0B', strokeWidth: 2, rx: 16 });
  c.text(66, 236, 'CALCULADORA DE BILLETES Y MONEDAS', { size: 16, fill: '#FBBF24', font: FONT_BOLD });
  c.text(66, 260, 'Introduce cuántas unidades tienes en el cajón físico:', { size: 13, fill: '#94A3B8' });

  const denoms = [
    { label: 'Billetes 50 €', qty: '× 2', sub: '100,00 €' },
    { label: 'Billetes 20 €', qty: '× 6', sub: '120,00 €' },
    { label: 'Billetes 10 €', qty: '× 5', sub: '50,00 €' },
    { label: 'Billetes 5 €', qty: '× 4', sub: '20,00 €' },
    { label: 'Monedas 2€ / 1€ / cént.', qty: 'varias', sub: '24,00 €' },
  ];
  denoms.forEach((d, idx) => {
    const ry = 282 + idx * 54;
    c.rect(66, ry, 568, 44, { fill: '#080D16', stroke: '#334155', rx: 10 });
    c.text(84, ry + 28, d.label, { size: 15, fill: '#E2E8F0', font: FONT_BOLD });
    c.pill(340, ry + 6, 98, 32, d.qty, {
      bg: '#1E293B',
      border: '#64748B',
      textColor: '#FDE68A',
      size: 14,
      font: FONT_MONO,
      padX: 16,
    });
    c.text(516, ry + 28, d.sub, { size: 16, fill: '#6EE7B7', font: FONT_MONO });
  });

  c.rect(66, 562, 568, 52, { fill: '#1C160A', stroke: '#F59E0B', strokeWidth: 1.5, rx: 12 });
  c.text(86, 594, 'TOTAL CONTADO EN CAJÓN FÍSICO:', { size: 15, fill: '#FDE68A', font: FONT_BOLD });
  c.text(490, 595, '314,00 €', { size: 22, fill: '#FFFFFF', font: FONT_MONO });

  // Right: Automatic Reconciliation Math
  c.rect(686, 200, 554, 434, { fill: '#0A131E', stroke: '#10B981', strokeWidth: 2, rx: 16 });
  c.text(714, 238, 'FÓRMULA AUTOMÁTICA DE CUADRE', { size: 16, fill: '#6EE7B7', font: FONT_BOLD });

  c.rect(714, 260, 498, 178, { fill: '#070C14', stroke: '#334155', rx: 12 });
  c.text(736, 294, 'Efectivo contado en cajón:        314,00 €', { size: 15, fill: '#E2E8F0', font: FONT_MONO });
  c.text(736, 328, '− Cambio fijo para mañana:       -100,00 €', { size: 15, fill: '#FBBF24', font: FONT_MONO });
  c.line(736, 346, 1190, 346, '#334155', 1.5);
  c.text(736, 382, 'EFECTIVO EXACTO A RETIRAR:        214,00 €', { size: 17, fill: '#6EE7B7', font: FONT_MONO });
  c.text(736, 416, 'Ventas efectivo según TPV:        214,00 €', { size: 15, fill: '#94A3B8', font: FONT_MONO });

  // Perfect Match Banner
  c.rect(714, 456, 498, 74, { fill: '#0A251B', stroke: '#10B981', strokeWidth: 2.5, rx: 14 });
  c.text(746, 490, '✓   CAJA CUADRADA AL CÉNTIMO', { size: 20, fill: '#6EE7B7', font: FONT_BOLD });
  c.text(746, 515, 'Descuadre: 0,00 €  ·  Dejas 100,00 € de cambio en cajón', { size: 14, fill: '#D1FAE5' });

  // Total Z Summary
  c.rect(714, 546, 498, 68, { fill: '#121A2B', stroke: '#38BDF8', strokeWidth: 1.5, rx: 12 });
  c.text(734, 574, 'Metálico: 214,00 €   +   Tarjeta: 176,00 €', { size: 14, fill: '#BAE6FD', font: FONT_MONO });
  c.text(734, 600, 'TOTAL CAJA Z DEL DÍA:   390,00 €', { size: 18, fill: '#FBBF24', font: FONT_MONO });

  return c;
}

function buildSlide08CierreGmailHistorial(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    6,
    'PASO 6B · ENVÍO Y Z',
    '6B. Enviar Cierre Z a los Correos y Guardar en Historial',
    'Paso imprescindible al cerrar: envía el Excel oficial por Gmail a Dirección y guarda la Z en la nube'
  );

  // Left: Gmail Dispatch Card
  c.rect(40, 200, 586, 434, { fill: '#0C121E', stroke: '#38BDF8', strokeWidth: 2, rx: 16 });
  c.pill(66, 224, 300, 34, 'PASO 1 DEL CIERRE · ENVÍO GMAIL', {
    bg: '#0C2438',
    border: '#38BDF8',
    textColor: '#7DD3FC',
    size: 13,
  });
  c.text(66, 294, 'Destinatarios configurados:', { size: 16, fill: '#FFFFFF', font: FONT_BOLD });
  c.rect(66, 312, 534, 44, { fill: '#070C14', stroke: '#334155', rx: 10 });
  c.text(84, 340, '✉  fitnessdream472@gmail.com', { size: 15, fill: '#E2E8F0', font: FONT_MONO });
  c.rect(66, 366, 534, 44, { fill: '#070C14', stroke: '#334155', rx: 10 });
  c.text(84, 394, '✉  joseundergroundbnd@gmail.com', { size: 15, fill: '#E2E8F0', font: FONT_MONO });

  c.rect(66, 432, 534, 66, { fill: '#0284C7', stroke: '#7DD3FC', strokeWidth: 2, rx: 14 });
  c.text(104, 472, '📧  ENVIAR CIERRE Z POR GMAIL (CON EXCEL)', {
    size: 17,
    fill: '#FFFFFF',
    font: FONT_BOLD,
  });

  c.rect(66, 518, 534, 92, { fill: '#0A1C17', stroke: '#10B981', rx: 12 });
  c.text(86, 548, '✓  Adjunta automáticamente el archivo .XLSX oficial', { size: 14, fill: '#6EE7B7', font: FONT_BOLD });
  c.text(86, 574, 'Incluye resumen de Metálico, Tarjeta, Arqueo, Cambio 100 €', { size: 13, fill: '#D1FAE5' });
  c.text(86, 594, 'y el listado completo de cada cobro de la jornada.', { size: 13, fill: '#D1FAE5' });

  // Right: Save Z in Cloud History
  c.rect(654, 200, 586, 434, { fill: '#0C121E', stroke: '#F59E0B', strokeWidth: 2, rx: 16 });
  c.pill(680, 224, 336, 34, 'PASO 2 DEL CIERRE · HISTORIAL NUBE', {
    bg: '#2A1D08',
    border: '#F59E0B',
    textColor: '#FDE68A',
    size: 13,
  });

  c.rect(680, 276, 534, 68, { fill: '#F59E0B', stroke: '#FDE68A', strokeWidth: 2.5, rx: 14 });
  c.text(742, 318, '💾   GUARDAR Z EN HISTORIAL DE CAJAS', {
    size: 18,
    fill: '#06080D',
    font: FONT_BOLD,
  });

  c.text(680, 382, 'HISTORIAL DE CIERRES Z GUARDADOS EN LA NUBE:', {
    size: 14,
    fill: '#FBBF24',
    font: FONT_BOLD,
  });

  const histRows = [
    { date: '03/12/2026 (Hoy)', cash: '214 €', card: '176 €', total: '390,00 €', ok: true },
    { date: '02/12/2026', cash: '188 €', card: '220 €', total: '408,00 €', ok: true },
    { date: '01/12/2026', cash: '264 €', card: '308 €', total: '572,00 €', ok: true },
  ];
  histRows.forEach((r, idx) => {
    const ry = 400 + idx * 66;
    c.rect(680, ry, 534, 54, {
      fill: idx === 0 ? '#0A2018' : '#080D16',
      stroke: idx === 0 ? '#10B981' : '#334155',
      strokeWidth: idx === 0 ? 2 : 1,
      rx: 10,
    });
    c.text(698, ry + 33, r.date, { size: 14, fill: '#FFFFFF', font: FONT_BOLD });
    c.text(874, ry + 33, `Ef: ${r.cash}  ·  Tj: ${r.card}`, { size: 13, fill: '#94A3B8', font: FONT_MONO });
    c.text(1078, ry + 33, r.total, { size: 16, fill: '#FBBF24', font: FONT_MONO });
  });

  c.text(680, 616, 'Disponible siempre para auditoría mensual y descargas Excel.', {
    size: 13,
    fill: '#A7F3D0',
  });

  return c;
}

function buildSlide09TablaGestiones(): MvgCanvas {
  const c = new MvgCanvas();
  c.chrome(
    7,
    'PASO 7 · TABLA',
    '7. Tabla de Gestiones y Cobros Realizados Ese Día',
    'Control total de cada movimiento del turno: hora, ticket, socio, concepto, método, botón Factura y anulación'
  );

  c.rect(40, 200, 1200, 434, { fill: '#0B111D', stroke: '#334155', strokeWidth: 2, rx: 16 });

  // Table header
  c.rect(58, 218, 1164, 46, { fill: '#131C2E', stroke: '#334155', rx: 10 });
  c.text(76, 247, 'HORA', { size: 13, fill: '#94A3B8', font: FONT_BOLD });
  c.text(158, 247, 'TICKET', { size: 13, fill: '#94A3B8', font: FONT_BOLD });
  c.text(286, 247, 'SOCIO (Nº)', { size: 13, fill: '#94A3B8', font: FONT_BOLD });
  c.text(530, 247, 'CONCEPTO', { size: 13, fill: '#94A3B8', font: FONT_BOLD });
  c.text(806, 247, 'MÉTODO', { size: 13, fill: '#94A3B8', font: FONT_BOLD });
  c.text(926, 247, 'IMPORTE', { size: 13, fill: '#94A3B8', font: FONT_BOLD });
  c.text(1050, 247, 'ACCIONES', { size: 13, fill: '#FBBF24', font: FONT_BOLD });

  const rows = [
    {
      time: '09:14',
      ticket: 'FD-0312-01',
      member: 'José Hernández · 0001',
      concept: 'Cuota Mensual Normal',
      method: 'Metálico',
      methodColor: '#10B981',
      amount: '44,00 €',
    },
    {
      time: '10:32',
      ticket: 'FD-0312-02',
      member: 'Unai Martínez · 0003',
      concept: 'Cuota Familia (-10%) 1/2',
      method: 'Tarjeta',
      methodColor: '#38BDF8',
      amount: '39,60 €',
    },
    {
      time: '10:32',
      ticket: 'FD-0312-03',
      member: 'Nieve Martínez · 0004',
      concept: 'Cuota Familia (-10%) 2/2',
      method: 'Tarjeta',
      methodColor: '#38BDF8',
      amount: '39,60 €',
    },
    {
      time: '12:08',
      ticket: 'FD-0312-04',
      member: 'José Cervera · 0002',
      concept: 'Bono Toro Jiu-Jitsu (8)',
      method: 'Metálico',
      methodColor: '#10B981',
      amount: '45,00 €',
    },
    {
      time: '17:45',
      ticket: 'FD-0312-05',
      member: 'Javi Busta · 0005',
      concept: 'Fit Café · Batido Proteína',
      method: 'Metálico',
      methodColor: '#10B981',
      amount: '4,50 €',
    },
  ];

  rows.forEach((r, idx) => {
    const ry = 278 + idx * 60;
    c.rect(58, ry, 1164, 50, {
      fill: idx % 2 === 0 ? '#0E1626' : '#090F1B',
      stroke: '#1E293B',
      rx: 10,
    });
    c.text(76, ry + 31, r.time, { size: 14, fill: '#CBD5E1', font: FONT_MONO });
    c.text(158, ry + 31, r.ticket, { size: 13, fill: '#94A3B8', font: FONT_MONO });
    c.text(286, ry + 31, r.member, { size: 14, fill: '#FFFFFF', font: FONT_BOLD });
    c.text(530, ry + 31, r.concept, { size: 14, fill: '#E2E8F0' });
    c.pill(802, ry + 10, 96, 30, r.method, {
      bg: r.method === 'Metálico' ? '#0A221A' : '#0B1E30',
      border: r.methodColor,
      textColor: r.methodColor,
      size: 12,
      padX: 12,
    });
    c.text(926, ry + 31, r.amount, { size: 15, fill: '#FBBF24', font: FONT_MONO });
    c.pill(1040, ry + 10, 94, 30, 'Factura', {
      bg: '#2A1D08',
      border: '#F59E0B',
      textColor: '#FDE68A',
      size: 12,
      padX: 18,
    });
    c.pill(1142, ry + 10, 68, 30, '✕', {
      bg: '#2A0F17',
      border: '#F43F5E',
      textColor: '#FDA4AF',
      size: 13,
      padX: 26,
    });
  });

  // Footer note
  c.rect(58, 584, 1164, 36, { fill: '#0A1C17', stroke: '#10B981', rx: 8 });
  c.text(78, 608, '✓  Cada fila permite emitir factura oficial al momento o anular un error · Todo sincronizado en la nube', {
    size: 14,
    fill: '#A7F3D0',
    font: FONT_BOLD,
  });

  return c;
}

export async function generateGestionSlides(slidesDir: string): Promise<string[]> {
  fs.mkdirSync(slidesDir, { recursive: true });
  const builders: Array<{ file: string; build: () => MvgCanvas }> = [
    { file: 'slide01_nube.png', build: buildSlide01Nube },
    { file: 'slide02_apertura.png', build: buildSlide02Apertura },
    { file: 'slide03_tpv.png', build: buildSlide03Tpv },
    { file: 'slide04_factura.png', build: buildSlide04Factura },
    { file: 'slide05_calculadora_familia.png', build: buildSlide05CalculadoraFamilia },
    { file: 'slide06_graficas.png', build: buildSlide06Graficas },
    { file: 'slide07_cierre_arqueo.png', build: buildSlide07CierreArqueo },
    { file: 'slide08_cierre_gmail_historial.png', build: buildSlide08CierreGmailHistorial },
    { file: 'slide09_tabla_gestiones.png', build: buildSlide09TablaGestiones },
  ];

  const created: string[] = [];
  for (const item of builders) {
    const outPath = path.join(slidesDir, item.file);
    await renderMvgToPng(item.build(), outPath);
    created.push(outPath);
  }
  return created;
}

export async function buildGestionTutorialVideo(
  projectRoot = process.cwd(),
  forceRegenerateClips = false
): Promise<{
  outputPath: string;
  posterPath: string;
  durationSec: number;
  sizeBytes: number;
  cuesGenerated: number;
}> {
  const workDir = path.join(projectRoot, '.playwright-cli', 'tutorial-gestion');
  const slidesDir = path.join(workDir, 'slides');
  const publicDir = path.join(projectRoot, 'public', 'dossier');
  const publicOutputPath = path.join(publicDir, 'Video-Guia-Completa-Gestion.webm');
  const publicPosterPath = path.join(publicDir, 'gestion-guide-video-poster.png');

  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  // Step 1: Render all 9 crisp 1280x720 HD slides
  await generateGestionSlides(slidesDir);
  fs.copyFileSync(path.join(slidesDir, 'slide01_nube.png'), publicPosterPath);

  // Step 2: Generate Castilian Spanish voiceover clips with Enceladus (same voice as always)
  let ai: GoogleGenAI | null = null;
  const clipItems: Array<{
    cue: AppTutorialCue;
    filePath: string;
    durationSec: number;
    startSec: number;
    slotDurationSec: number;
  }> = [];

  let cursorSec = 0.45;
  for (let i = 0; i < GESTION_VIDEO_CUES.length; i++) {
    const cue = GESTION_VIDEO_CUES[i];
    const filePath = path.join(workDir, `${cue.id}.wav`);
    let durationSec: number;
    if (!forceRegenerateClips && fs.existsSync(filePath)) {
      durationSec = await getMediaDurationSeconds(filePath);
    } else {
      if (!ai) {
        ai = createGeminiClient();
      }
      const res = await generateEnceladusVoiceClip(ai, cue, GESTION_VOICE_STYLE, filePath);
      durationSec = res.durationSec;
    }

    const isLast = i === GESTION_VIDEO_CUES.length - 1;
    const pauseAfterSec = isLast ? 1.45 : 0.7;
    const slotDurationSec = durationSec + pauseAfterSec;
    clipItems.push({
      cue,
      filePath,
      durationSec,
      startSec: cursorSec,
      slotDurationSec,
    });
    cursorSec += slotDurationSec;
  }

  const totalDurationSec = cursorSec + 0.35;

  // Step 3: Build synchronized 1280x720 HD video with smooth crossfades
  const slidePlan: Array<{ filePath: string; durationSec: number }> = [];
  clipItems.forEach((item, idx) => {
    const count = item.cue.slides.length;
    const baseDur = idx === 0 ? item.slotDurationSec + 0.45 : item.slotDurationSec;
    const extraTail = idx === clipItems.length - 1 ? 0.35 : 0;
    const totalCueVisual = baseDur + extraTail;
    item.cue.slides.forEach((slideName) => {
      slidePlan.push({
        filePath: path.join(slidesDir, slideName),
        durationSec: Math.max(2.5, totalCueVisual / count),
      });
    });
  });

  const fadeSec = 0.35;
  const silentVideoPath = path.join(workDir, 'gestion-silent.webm');
  const videoInputs: string[] = [];
  const videoFilters: string[] = [];

  slidePlan.forEach((entry, idx) => {
    const clipDur = idx < slidePlan.length - 1 ? entry.durationSec + fadeSec : entry.durationSec;
    videoInputs.push('-loop', '1', '-t', clipDur.toFixed(3), '-i', entry.filePath);
    videoFilters.push(
      `[${idx}:v]scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=#06080D,fps=15,format=yuv420p,setsar=1[v${idx}]`
    );
  });

  let currentLabel = '[v0]';
  let offsetAccum = 0;
  for (let i = 0; i < slidePlan.length - 1; i++) {
    offsetAccum += slidePlan[i].durationSec;
    const nextLabel = i === slidePlan.length - 2 ? '[vout]' : `[vx${i}]`;
    videoFilters.push(
      `${currentLabel}[v${i + 1}]xfade=transition=fade:duration=${fadeSec.toFixed(2)}:offset=${offsetAccum.toFixed(3)}${nextLabel}`
    );
    currentLabel = nextLabel;
  }

  await execFileAsync('ffmpeg', [
    '-y',
    ...videoInputs,
    '-filter_complex',
    videoFilters.join(';'),
    '-map',
    '[vout]',
    '-c:v',
    'libvpx-vp9',
    '-crf',
    '30',
    '-b:v',
    '0',
    '-deadline',
    'realtime',
    '-cpu-used',
    '8',
    '-row-mt',
    '1',
    '-pix_fmt',
    'yuv420p',
    silentVideoPath,
  ]);

  const actualVideoDurationSec = await getMediaDurationSeconds(silentVideoPath);

  // Step 4: Synthesize subtle commercial fitness background bed
  const musicPath = path.join(workDir, 'gestion-music.wav');
  synthesizeCommercialFitnessTrack(musicPath, Math.max(actualVideoDurationSec, totalDurationSec) + 1.5);

  // Step 5: Mix Enceladus voiceover clips onto stereo stem
  const voiceStemPath = path.join(workDir, 'gestion-voice-stem.wav');
  const voiceInputs: string[] = [];
  const voiceFilters: string[] = [];
  const voiceMixTags: string[] = [];

  clipItems.forEach((item, idx) => {
    voiceInputs.push('-i', item.filePath);
    const delayMs = Math.round(item.startSec * 1000);
    voiceFilters.push(
      `[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=80,equalizer=f=3000:t=q:w=1.2:g=2.2,acompressor=threshold=-18dB:ratio=3:attack=10:release=120,volume=1.65,adelay=${delayMs}|${delayMs}[v${idx}]`
    );
    voiceMixTags.push(`[v${idx}]`);
  });

  const targetTotalDur = Math.max(actualVideoDurationSec, totalDurationSec);
  voiceFilters.push(
    `${voiceMixTags.join('')}amix=inputs=${clipItems.length}:duration=longest:dropout_transition=0:normalize=0,apad=whole_dur=${targetTotalDur.toFixed(
      3
    )},atrim=0:${targetTotalDur.toFixed(3)}[voicestem]`
  );

  await execFileAsync('ffmpeg', [
    '-y',
    ...voiceInputs,
    '-filter_complex',
    voiceFilters.join(';'),
    '-map',
    '[voicestem]',
    '-ar',
    '48000',
    '-ac',
    '2',
    voiceStemPath,
  ]);

  // Step 6: Mux video + sidechain-ducked background music + Enceladus voiceover
  const tempOutputPath = path.join(workDir, 'Video-Guia-Completa-Gestion.webm');
  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    silentVideoPath,
    '-i',
    musicPath,
    '-i',
    voiceStemPath,
    '-filter_complex',
    [
      `[2:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=2[vsc][vmix]`,
      `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.17,atrim=0:${actualVideoDurationSec.toFixed(3)}[mus]`,
      `[mus][vsc]sidechaincompress=threshold=0.015:ratio=7:attack=25:release=340:makeup=1[musduck]`,
      `[musduck][vmix]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[aout]`,
    ].join(';'),
    '-map',
    '0:v:0',
    '-map',
    '[aout]',
    '-c:v',
    'copy',
    '-c:a',
    'libopus',
    '-b:a',
    '128k',
    '-shortest',
    tempOutputPath,
  ]);

  fs.copyFileSync(tempOutputPath, publicOutputPath);
  const stats = fs.statSync(publicOutputPath);
  const finalDuration = await getMediaDurationSeconds(publicOutputPath);

  return {
    outputPath: publicOutputPath,
    posterPath: publicPosterPath,
    durationSec: finalDuration,
    sizeBytes: stats.size,
    cuesGenerated: clipItems.length,
  };
}
