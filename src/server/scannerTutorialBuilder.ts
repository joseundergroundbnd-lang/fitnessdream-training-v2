import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import {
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

const SCANNER_VOICE_STYLE =
  'Warm, authoritative, crystal-clear Castilian Spanish (Spain) male club director explaining step by step how to unbox, connect, configure, and use the physical Tera HW0001 QR barcode scanner on desktop with the FitnessDreams Dirección and TPV management app. Natural, unhurried, practical tutorial pacing with crisp Spanish diction.';

export const SCANNER_VIDEO_CUES: AppTutorialCue[] = [
  {
    id: 'scanner_paso1_caja',
    slides: ['slide01_caja.png'],
    text: '¡Bienvenido a la guía oficial de instalación y manejo de tu nuevo lector de códigos Q R Tera H W cero cero cero uno para FitnessDreams Benidorm! Al abrir la caja encontrarás la pistola lectora dos D preparada para leer pantallas de móvil y tarjetas, su soporte ajustable manos libres, el cable U S B y el mini receptor inalámbrico de dos punto cuatro gigahercios. Es totalmente Plug and Play, así que no tienes que instalar ningún programa ni driver en Windows ni en Mac.',
  },
  {
    id: 'scanner_paso2_conexion',
    slides: ['slide02_conexion.png'],
    text: 'Paso dos: cómo conectarlo y cargarlo de forma segura. Para el ordenador de recepción, la opción más rápida y estable es enchufar el mini receptor inalámbrico dos punto cuatro gigahercios o el cable U S B directamente al ordenador; en un segundo el sistema lo reconoce como un teclado más. Si algún día quieres usarlo en una tablet o móvil, solo tienes que escanear el código de Bluetooth del manual. Y un detalle muy importante: cárgalo siempre en un puerto U S B de cinco voltios y un amperio, como el propio ordenador, y nunca con cargadores rápidos de teléfono móvil para proteger su batería.',
  },
  {
    id: 'scanner_paso3_manos_libres',
    slides: ['slide03_manos_libres.png'],
    text: 'Paso tres: configura el modo manos libres y olvídate del teclado español. Coloca el lector sobre su soporte mirando hacia el mostrador y escanea en el manual impreso el código de detección automática, llamado Auto Sensing. Así, cada vez que un socio acerque su teléfono, el lector se disparará solo sin tener que apretar el gatillo. Además, hemos preparado la app de FitnessDreams con autocorrección inteligente de teclado español: aunque el lector venga configurado de fábrica en teclado inglés y convierta dos puntos en eñe o guiones en comillas, la aplicación lo repara al instante en milisegundos.',
  },
  {
    id: 'scanner_paso4_activar_app',
    slides: ['slide04_activar_app.png'],
    text: 'Paso cuatro: abre la aplicación de Dirección con el correo autorizado del gimnasio y entra en la pestaña Membresías y T P V. En la parte superior verás la barra azul confirmando que el Lector Q R Físico Tera está activo en segundo plano, con el indicador Pistola O N. Gracias a este modo de escucha global, no necesitas hacer clic en ningún recuadro de búsqueda ni tocar el ratón antes de escanear: pasa el Q R y la aplicación responde sola.',
  },
  {
    id: 'scanner_paso5_tpv',
    slides: ['slide05_tpv.png'],
    text: 'Paso cinco: el uso diario en caja con el modo Cargar en T P V activado. Cuando el socio acerca su Pase Q R al soporte, el lector pita y su ficha completa se carga sola en el T P V. De un solo vistazo ves si su cuota está en verde al día o en rojo pendiente, su fecha de vencimiento, si tiene taquilla alquilada con su número y sus Bonos Toro disponibles. Ya solo tienes que marcar su cuota, taquilla o bono, pulsar Cobrar en Metálico o Tarjeta y su código Q R se pondrá automáticamente en verde en tiempo real.',
  },
  {
    id: 'scanner_paso6_acceso',
    slides: ['slide06_acceso.png'],
    text: 'Paso seis: control de acceso rápido, fichajes y puntos del Fit Café. Si pulsas el selector Control de Acceso en la barra del lector, cada socio que pasa el móvil valida su entrada sin salir del T P V: sonará un doble pitido verde si está al día, o una alarma roja si tiene la cuota vencida junto a un botón directo para cargarlo en caja y cobrarle al momento. Y cuando necesites fichar la jornada de empleados o sumar puntos por compras en tienda y Fit Café, entra en el botón Lector Q R Dual.',
  },
  {
    id: 'scanner_paso7_prueba',
    slides: ['slide07_prueba.png'],
    text: 'Y paso siete, para terminar: haz la prueba final en diez segundos en cuanto te llegue el lector. Enchufa el mini receptor U S B al ordenador, abre Membresías y T P V, acerca un Pase Q R de socio al soporte y comprueba que suena el pitido y aparece su ficha en pantalla al instante. Recuerda que si acabas de dar de alta a un socio nuevo desde otro equipo, solo tienes que pulsar Sincronizar ahora. ¡Tu recepción de FitnessDreams ya está lista al cien por cien para trabajar con el lector Tera H W cero cero cero uno!',
  },
];

function createScannerTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function escapeMvgText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"');
}

class ScannerSlideCanvas {
  private lines: string[] = [];

  constructor(bgHex = '#060A13') {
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
    this.lines.push(`fill '${opts.fill ?? 'none'}'`);
    this.lines.push(`stroke '${opts.stroke ?? 'none'}'`);
    this.lines.push(`stroke-width ${opts.strokeWidth ?? 1}`);
    const rx = opts.rx ?? 0;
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

  line(x1: number, y1: number, x2: number, y2: number, stroke: string, strokeWidth = 2): this {
    this.lines.push(`fill 'none'`);
    this.lines.push(`stroke '${stroke}'`);
    this.lines.push(`stroke-width ${strokeWidth}`);
    this.lines.push(`line ${x1},${y1} ${x2},${y2}`);
    return this;
  }

  text(
    x: number,
    y: number,
    content: string,
    opts: { size?: number; fill?: string; font?: string } = {}
  ): this {
    this.lines.push(`stroke 'none'`);
    this.lines.push(`fill '${opts.fill ?? '#F8FAFC'}'`);
    this.lines.push(`font '${opts.font ?? FONT_REG}'`);
    this.lines.push(`font-size ${opts.size ?? 18}`);
    this.lines.push(`text ${x},${y} '${escapeMvgText(content)}'`);
    return this;
  }

  chrome(stepNum: number, kicker: string, titleLine1: string, titleLine2: string): this {
    // Top bar
    this.rect(0, 0, WIDTH, 84, { fill: '#0A101E' });
    this.line(0, 84, WIDTH, 84, '#1B2840', 2);
    this.text(50, 50, 'FITNESSDREAMS BENIDORM', {
      size: 21,
      fill: '#FFFFFF',
      font: FONT_BOLD,
    });
    this.text(406, 49, '·  INSTALACIÓN Y MANEJO LECTOR QR TERA HW0001', {
      size: 14,
      fill: '#38BDF8',
      font: FONT_MONO,
    });
    this.text(1136, 49, `PASO 0${stepNum}/07`, {
      size: 14,
      fill: '#94A3B8',
      font: FONT_MONO,
    });

    // Left column header
    this.text(50, 146, kicker, {
      size: 14,
      fill: '#38BDF8',
      font: FONT_MONO,
    });
    this.text(50, 198, titleLine1, {
      size: 36,
      fill: '#FFFFFF',
      font: FONT_BOLD,
    });
    this.text(50, 242, titleLine2, {
      size: 36,
      fill: '#FFFFFF',
      font: FONT_BOLD,
    });
    this.rect(50, 264, 160, 5, { fill: '#00A8FF', rx: 2 });

    // Bottom progress bar
    const trackX = 50;
    const trackY = 666;
    const trackW = 1180;
    this.rect(trackX, trackY, trackW, 12, { fill: '#111B2E', rx: 6 });
    const fillW = Math.round((trackW * stepNum) / 7);
    this.rect(trackX, trackY, fillW, 12, { fill: '#00A8FF', rx: 6 });

    return this;
  }

  bulletList(items: string[], accent = '#00A8FF'): this {
    items.forEach((line, idx) => {
      const y = 294 + idx * 84;
      this.rect(50, y, 610, 70, {
        fill: '#0E1627',
        stroke: '#243451',
        strokeWidth: 1.5,
        rx: 14,
      });
      this.rect(64, y + 20, 30, 30, { fill: accent, rx: 8 });
      this.text(74, y + 41, String(idx + 1), {
        size: 16,
        fill: '#040812',
        font: FONT_BOLD,
      });
      this.text(108, y + 41, line, {
        size: 17,
        fill: '#E2E8F0',
        font: FONT_REG,
      });
    });
    return this;
  }

  toMvg(): string {
    return this.lines.join('\n') + '\n';
  }
}

async function renderCanvasToPng(canvas: ScannerSlideCanvas, outPngPath: string): Promise<void> {
  const mvgPath = outPngPath.replace(/\.png$/, '.mvg');
  fs.writeFileSync(mvgPath, canvas.toMvg(), 'utf8');
  await execFileAsync('convert', [
    '-size',
    `${WIDTH}x${HEIGHT}`,
    'xc:#060A13',
    '-antialias',
    '-draw',
    `@${mvgPath}`,
    outPngPath,
  ]);
}

async function composePhotoIntoSlide(
  basePngPath: string,
  photoPath: string,
  outPngPath: string,
  caption: string,
  borderColor = '#00A8FF'
): Promise<void> {
  const frameX = 694;
  const frameY = 126;
  const frameW = 540;
  const frameH = 430;
  const workDir = path.dirname(outPngPath);
  const roundedPhotoPath = path.join(workDir, `photo_${path.basename(outPngPath)}`);

  // Create cropped + rounded-corner studio photo
  await execFileAsync('convert', [
    photoPath,
    '-resize',
    `${frameW}x${frameH}^`,
    '-gravity',
    'center',
    '-extent',
    `${frameW}x${frameH}`,
    '(',
    '+clone',
    '-alpha',
    'extract',
    '-draw',
    `fill black polygon 0,0 0,20 20,0 fill white circle 20,20 20,0`,
    '(',
    '+clone',
    '-flip',
    ')',
    '-compose',
    'Multiply',
    '-composite',
    '(',
    '+clone',
    '-flop',
    ')',
    '-compose',
    'Multiply',
    '-composite',
    ')',
    '-alpha',
    'off',
    '-compose',
    'CopyOpacity',
    '-composite',
    roundedPhotoPath,
  ]);

  // Composite rounded photo + clean border + caption bar onto slide
  const overlayMvg = [
    `fill 'none'`,
    `stroke '${borderColor}'`,
    `stroke-width 3`,
    `roundrectangle ${frameX},${frameY} ${frameX + frameW},${frameY + frameH} 20,20`,
    `fill '#0D1526'`,
    `stroke '#1E2D47'`,
    `stroke-width 1.5`,
    `roundrectangle ${frameX},${frameY + frameH + 16} ${frameX + frameW},${frameY + frameH + 68} 12,12`,
    `stroke 'none'`,
    `fill '#CBD5E1'`,
    `font '${FONT_MONO}'`,
    `font-size 14`,
    `text ${frameX + 18},${frameY + frameH + 47} '${escapeMvgText(caption)}'`,
  ].join('\n');
  const overlayMvgPath = outPngPath.replace(/\.png$/, '_overlay.mvg');
  fs.writeFileSync(overlayMvgPath, overlayMvg + '\n', 'utf8');

  await execFileAsync('convert', [
    basePngPath,
    roundedPhotoPath,
    '-geometry',
    `+${frameX}+${frameY}`,
    '-composite',
    '-antialias',
    '-draw',
    `@${overlayMvgPath}`,
    outPngPath,
  ]);
}

function buildSlide04UiPanel(c: ScannerSlideCanvas): void {
  // Right panel: App Dirección → MEMBRESÍAS y TPV + Barra azul Pistola ON
  c.rect(694, 126, 540, 498, {
    fill: '#0A111F',
    stroke: '#00A8FF',
    strokeWidth: 2.5,
    rx: 20,
  });
  c.rect(718, 150, 492, 46, { fill: '#111B2E', stroke: '#243451', rx: 10 });
  c.text(736, 179, 'FITNESSDREAMS · DIRECCIÓN Y RECEPCIÓN', {
    size: 14,
    fill: '#FBBF24',
    font: FONT_BOLD,
  });
  c.circle(1182, 173, 7, { fill: '#10B981' });

  // Active tab strip
  c.rect(718, 210, 232, 38, { fill: '#2B1F0A', stroke: '#F59E0B', strokeWidth: 2, rx: 10 });
  c.text(742, 234, 'MEMBRESÍAS y TPV', { size: 14, fill: '#FDE68A', font: FONT_BOLD });
  c.rect(962, 210, 120, 38, { fill: '#0E1627', stroke: '#1E293B', rx: 10 });
  c.text(982, 234, 'Altas', { size: 13, fill: '#94A3B8' });
  c.rect(1090, 210, 120, 38, { fill: '#0E1627', stroke: '#1E293B', rx: 10 });
  c.text(1110, 234, 'Lector QR', { size: 13, fill: '#94A3B8' });

  // Highlighted blue hardware scanner banner
  c.rect(718, 266, 492, 146, {
    fill: '#082036',
    stroke: '#00A8FF',
    strokeWidth: 2.5,
    rx: 14,
  });
  c.circle(744, 298, 8, { fill: '#38BDF8', stroke: '#BAE6FD', strokeWidth: 2 });
  c.text(764, 304, 'Lector QR Tera HW0001', {
    size: 16,
    fill: '#7DD3FC',
    font: FONT_BOLD,
  });
  c.rect(1078, 282, 114, 30, { fill: '#0A2C22', stroke: '#10B981', rx: 8 });
  c.text(1092, 302, 'Pistola ON', { size: 13, fill: '#6EE7B7', font: FONT_BOLD });

  c.text(742, 340, 'Escucha global en segundo plano lista.', {
    size: 14,
    fill: '#E2E8F0',
  });
  c.text(742, 364, 'Acerca cualquier Pase QR sin tocar el ratón.', {
    size: 14,
    fill: '#94A3B8',
  });
  c.rect(742, 378, 210, 24, { fill: '#00A8FF', rx: 6 });
  c.text(762, 395, '● Modo: Cargar en TPV', { size: 12, fill: '#040812', font: FONT_BOLD });
  c.rect(964, 378, 214, 24, { fill: '#0C1829', stroke: '#334155', rx: 6 });
  c.text(982, 395, '○ Modo: Control de Acceso', { size: 12, fill: '#94A3B8' });

  // Auto-heal badge
  c.rect(718, 430, 492, 82, { fill: '#0B1726', stroke: '#10B981', strokeWidth: 1.5, rx: 12 });
  c.text(740, 458, '✓  AUTOCORRECCIÓN TECLADO ESPAÑOL ACTIVA', {
    size: 13,
    fill: '#6EE7B7',
    font: FONT_BOLD,
  });
  c.text(740, 484, 'FDÑMEMBERÑ0003  →  FD:MEMBER:0003 (Automático)', {
    size: 14,
    fill: '#FFFFFF',
    font: FONT_MONO,
  });

  // Cloud status strip
  c.rect(718, 528, 492, 72, { fill: '#0A1C17', stroke: '#10B981', rx: 12 });
  c.text(740, 558, '☁  Sesión Google del club conectada en verde', {
    size: 14,
    fill: '#A7F3D0',
    font: FONT_BOLD,
  });
  c.text(740, 582, 'fitnessdream472@gmail.com  ·  Sincronizado', {
    size: 13,
    fill: '#6EE7B7',
    font: FONT_MONO,
  });
}

function buildSlide06AccessPanel(c: ScannerSlideCanvas): void {
  c.rect(694, 126, 540, 498, {
    fill: '#0A111F',
    stroke: '#10B981',
    strokeWidth: 2.5,
    rx: 20,
  });
  c.text(722, 166, 'VALIDACIÓN INSTANTÁNEA EN RECEPCIÓN', {
    size: 15,
    fill: '#7DD3FC',
    font: FONT_BOLD,
  });

  // Green access card
  c.rect(722, 186, 484, 132, { fill: '#08241A', stroke: '#10B981', strokeWidth: 2, rx: 14 });
  c.text(744, 218, '✓  ACCESO AUTORIZADO · DOBLE PITIDO', {
    size: 16,
    fill: '#6EE7B7',
    font: FONT_BOLD,
  });
  c.text(744, 248, 'Unai Martínez  ·  Socio Nº 0003', {
    size: 18,
    fill: '#FFFFFF',
    font: FONT_BOLD,
  });
  c.text(744, 276, 'Cuota al día · Taquilla #03 · Bonos Jiu-Jitsu: 7/8', {
    size: 13,
    fill: '#A7F3D0',
  });
  c.text(744, 300, 'Asistencia registrada automáticamente en nube', {
    size: 13,
    fill: '#6EE7B7',
  });

  // Red expired alert card
  c.rect(722, 336, 484, 134, { fill: '#260B14', stroke: '#F43F5E', strokeWidth: 2, rx: 14 });
  c.text(744, 368, '✕  CUOTA VENCIDA · ALARMA DE ACCESO', {
    size: 16,
    fill: '#FDA4AF',
    font: FONT_BOLD,
  });
  c.text(744, 398, 'Carlos Ruiz  ·  Socio Nº 0018 · Venció 02/12', {
    size: 16,
    fill: '#FFFFFF',
    font: FONT_BOLD,
  });
  c.rect(744, 414, 260, 40, { fill: '#F59E0B', stroke: '#FDE68A', rx: 10 });
  c.text(764, 440, '➜  Cargar en TPV y Cobrar', {
    size: 15,
    fill: '#06080D',
    font: FONT_BOLD,
  });

  // Dual scanner card
  c.rect(722, 488, 484, 114, { fill: '#0C1A2E', stroke: '#38BDF8', strokeWidth: 1.5, rx: 14 });
  c.text(744, 520, 'LECTOR QR DUAL · OTROS USOS DEL TERA', {
    size: 14,
    fill: '#7DD3FC',
    font: FONT_BOLD,
  });
  c.text(744, 550, '• Fichaje Legal de Empleados (QR FD:STAFF)', {
    size: 14,
    fill: '#E2E8F0',
  });
  c.text(744, 578, '• Modo Puntos Fit Café y Tienda (+Puntos QR)', {
    size: 14,
    fill: '#E2E8F0',
  });
}

function buildSlide07ChecklistPanel(c: ScannerSlideCanvas): void {
  c.rect(694, 126, 540, 498, {
    fill: '#0A111F',
    stroke: '#10B981',
    strokeWidth: 2.5,
    rx: 20,
  });
  c.rect(722, 152, 484, 72, { fill: '#08241A', stroke: '#10B981', strokeWidth: 2, rx: 14 });
  c.text(748, 184, '✓  RECEPCIÓN LISTA EN 10 SEGUNDOS', {
    size: 19,
    fill: '#6EE7B7',
    font: FONT_BOLD,
  });
  c.text(748, 210, 'Test rápido al recibir tu Tera HW0001 hoy mismo', {
    size: 13,
    fill: '#A7F3D0',
  });

  const checks = [
    { step: '01', title: 'Enchufa mini receptor USB 2.4 GHz al PC', sub: 'Reconocido al instante sin instalar drivers' },
    { step: '02', title: 'Abre Dirección → MEMBRESÍAS y TPV', sub: 'Comprueba la barra azul «Pistola ON»' },
    { step: '03', title: 'Acerca cualquier Pase QR al soporte', sub: 'Sonará el pitido y cargará su ficha sola' },
    { step: '04', title: 'Cobra o valida el acceso en 1 clic', sub: 'QR verde inmediato · Sincronizado en la nube' },
  ];
  checks.forEach((item, idx) => {
    const ry = 244 + idx * 88;
    c.rect(722, ry, 484, 74, { fill: '#0E1728', stroke: '#243451', rx: 12 });
    c.rect(740, ry + 18, 42, 38, { fill: '#10B981', rx: 8 });
    c.text(750, ry + 43, item.step, { size: 15, fill: '#04120E', font: FONT_BOLD });
    c.text(798, ry + 34, item.title, { size: 15, fill: '#FFFFFF', font: FONT_BOLD });
    c.text(798, ry + 58, item.sub, { size: 13, fill: '#94A3B8' });
  });
}

async function generateScannerSlides(projectRoot: string, slidesDir: string): Promise<string[]> {
  fs.mkdirSync(slidesDir, { recursive: true });
  const imgDir = path.join(projectRoot, 'src', 'assets', 'images');
  const deskPhoto = path.join(imgDir, 'tera_hw0001_desk_setup_1796476672289.jpg');
  const chargingPhoto = path.join(imgDir, 'tera_hw0001_charging_cable_1796476671038.jpg');
  const memberScanPhoto = path.join(imgDir, 'tera_hw0001_member_scan_1796476670729.jpg');

  // Slide 1: Unboxing / Overview (with desk studio photo)
  const s1Base = path.join(slidesDir, 'slide01_base.png');
  const s1Out = path.join(slidesDir, 'slide01_caja.png');
  const c1 = new ScannerSlideCanvas()
    .chrome(1, 'GUÍA OFICIAL FITNESSDREAMS · PASO 1 DE 7', 'Lector QR Tera HW0001', 'Listo para tu Recepción')
    .bulletList([
      'Lee códigos QR 2D en pantallas de móvil y tarjetas',
      'Incluye soporte manos libres, cable USB y receptor 2.4G',
      'Triple modo: Cable USB, inalámbrico 2.4 GHz y Bluetooth',
      'Plug & Play real: sin drivers en Windows ni en Mac',
    ]);
  await renderCanvasToPng(c1, s1Base);
  await composePhotoIntoSlide(s1Base, deskPhoto, s1Out, 'Tera HW0001 (B09MQH5WTV) · Plug & Play en FitnessDreams');

  // Slide 2: Connection & 5V/1A Safe Charging (with charging studio photo)
  const s2Base = path.join(slidesDir, 'slide02_base.png');
  const s2Out = path.join(slidesDir, 'slide02_conexion.png');
  const c2 = new ScannerSlideCanvas()
    .chrome(2, 'INSTALACIÓN FÍSICA · PASO 2 DE 7', 'Conexión al PC y Carga', 'Segura 5V / 1A')
    .bulletList([
      'Enchufa el mini receptor USB 2.4 GHz o cable USB al PC',
      'Para tablets o móviles: vincula en modo Bluetooth',
      'Cárgalo siempre en puerto USB 5V/1A del ordenador',
      'No uses cargadores rápidos de móvil (cuida la batería)',
    ], '#F59E0B');
  await renderCanvasToPng(c2, s2Base);
  await composePhotoIntoSlide(
    s2Base,
    chargingPhoto,
    s2Out,
    'Importante: Carga segura 5V/1A por USB · Sin cargadores rápidos',
    '#F59E0B'
  );

  // Slide 3: Auto-Sensing Stand + Spanish Keyboard Auto-Heal (with desk photo)
  const s3Base = path.join(slidesDir, 'slide03_base.png');
  const s3Out = path.join(slidesDir, 'slide03_manos_libres.png');
  const c3 = new ScannerSlideCanvas()
    .chrome(3, 'CONFIGURACIÓN EN 1 MINUTO · PASO 3 DE 7', 'Modo Manos Libres y', 'Teclado Español Auto')
    .bulletList([
      'Coloca la pistola en su soporte apuntando al mostrador',
      'Escanea «Auto-Sensing» del manual para lectura sin gatillo',
      'La app corrige la Ñ, comillas y signos automáticamente',
      'Funciona al 100% aunque el lector venga en teclado inglés',
    ], '#38BDF8');
  await renderCanvasToPng(c3, s3Base);
  await composePhotoIntoSlide(
    s3Base,
    deskPhoto,
    s3Out,
    'Soporte manos libres Auto-Sensing · Corrección teclado ES activa',
    '#38BDF8'
  );

  // Slide 4: App Dirección -> MEMBRESÍAS y TPV + Pistola ON (Vector UI Diagram)
  const s4Out = path.join(slidesDir, 'slide04_activar_app.png');
  const c4 = new ScannerSlideCanvas()
    .chrome(4, 'APP DE DIRECCIÓN · PASO 4 DE 7', 'Activar en MEMBRESÍAS', 'y TPV («Pistola ON»)')
    .bulletList([
      'Entra en Dirección con el correo autorizado del club',
      'Abre la pestaña «MEMBRESÍAS y TPV» en tu ordenador',
      'Comprueba la barra azul: «Pistola ON · Activo»',
      'No hace falta hacer clic en ninguna casilla antes de leer',
    ], '#00A8FF');
  buildSlide04UiPanel(c4);
  await renderCanvasToPng(c4, s4Out);

  // Slide 5: Daily TPV Usage (with member scanning studio photo)
  const s5Base = path.join(slidesDir, 'slide05_base.png');
  const s5Out = path.join(slidesDir, 'slide05_tpv.png');
  const c5 = new ScannerSlideCanvas()
    .chrome(5, 'COBRO RÁPIDO EN CAJA · PASO 5 DE 7', 'Uso Diario en TPV', '(Modo Cargar en TPV)')
    .bulletList([
      'El socio acerca su Pase QR móvil al soporte Tera',
      'Su ficha se abre sola: estado verde/rojo, taquilla y bonos',
      'Marca cuota, taquilla o bono Toro y suma al instante',
      'Cobra en Metálico o Tarjeta y su QR pasa a verde hoy',
    ], '#10B981');
  await renderCanvasToPng(c5, s5Base);
  await composePhotoIntoSlide(
    s5Base,
    memberScanPhoto,
    s5Out,
    'Modo Cargar en TPV · Escaneo móvil → Cobro y QR verde en vivo',
    '#10B981'
  );

  // Slide 6: Access Control + Staff Clock-in + Fit Café Points (Vector UI Diagram)
  const s6Out = path.join(slidesDir, 'slide06_acceso.png');
  const c6 = new ScannerSlideCanvas()
    .chrome(6, 'ACCESO Y LECTOR DUAL · PASO 6 DE 7', 'Control de Acceso,', 'Fichajes y Fit Café')
    .bulletList([
      'Cambia a «Control de Acceso» sin salir del TPV',
      'Doble pitido verde si está al día · Alarma si venció',
      'Botón directo «Cargar en TPV» si necesita renovar cuota',
      'Usa «Lector QR Dual» para fichar empleados y puntos',
    ], '#10B981');
  buildSlide06AccessPanel(c6);
  await renderCanvasToPng(c6, s6Out);

  // Slide 7: 10-Second Final Test (Vector Checklist Panel)
  const s7Out = path.join(slidesDir, 'slide07_prueba.png');
  const c7 = new ScannerSlideCanvas()
    .chrome(7, 'LISTO PARA HOY · PASO 7 DE 7', 'Prueba Final en', '10 Segundos')
    .bulletList([
      'Enchufa el receptor 2.4 GHz al ordenador de recepción',
      'Abre MEMBRESÍAS y TPV y acerca un Pase QR de socio',
      'Verifica el pitido y la ficha cargada en pantalla al vuelo',
      '¿Socio recién dado de alta? Pulsa «Sincronizar ahora»',
    ], '#10B981');
  buildSlide07ChecklistPanel(c7);
  await renderCanvasToPng(c7, s7Out);

  return [s1Out, s2Out, s3Out, s4Out, s5Out, s6Out, s7Out];
}

export async function buildScannerTutorialVideo(
  projectRoot = process.cwd(),
  forceRegenerateClips = false
): Promise<{
  outputPath: string;
  posterPath: string;
  durationSec: number;
  sizeBytes: number;
  cuesGenerated: number;
  chapterStartSeconds: number[];
}> {
  const workDir = path.join(projectRoot, '.playwright-cli', 'tutorial-lector-qr');
  const slidesDir = path.join(workDir, 'slides');
  const publicDir = path.join(projectRoot, 'public', 'dossier');
  const publicOutputPath = path.join(
    publicDir,
    'Video-Instalacion-Lector-QR-Tera-HW0001-Enceladus.webm'
  );
  const publicPosterPath = path.join(publicDir, 'lector-qr-video-poster.png');

  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  // Step 1: Render all 7 crisp 1280x720 HD slides
  await generateScannerSlides(projectRoot, slidesDir);
  fs.copyFileSync(path.join(slidesDir, 'slide01_caja.png'), publicPosterPath);

  // Step 2: Generate Castilian Spanish voiceover clips with Gemini TTS voice Enceladus
  let ai: GoogleGenAI | null = null;
  const clipItems: Array<{
    cue: AppTutorialCue;
    filePath: string;
    durationSec: number;
    startSec: number;
    slotDurationSec: number;
  }> = [];

  let cursorSec = 0.45;
  for (let i = 0; i < SCANNER_VIDEO_CUES.length; i++) {
    const cue = SCANNER_VIDEO_CUES[i];
    const filePath = path.join(workDir, `${cue.id}.wav`);
    let durationSec: number;
    if (!forceRegenerateClips && fs.existsSync(filePath)) {
      durationSec = await getMediaDurationSeconds(filePath);
    } else {
      if (!ai) {
        ai = createScannerTtsClient();
      }
      const res = await generateEnceladusVoiceClip(ai, cue, SCANNER_VOICE_STYLE, filePath);
      durationSec = res.durationSec;
    }

    const isLast = i === SCANNER_VIDEO_CUES.length - 1;
    const pauseAfterSec = isLast ? 1.5 : 0.75;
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

  // Step 3: Build synchronized 1280x720 HD video (VP9 Profile 0 yuv420p, regular keyframes for zero-stall playback)
  const slidePlan: Array<{ filePath: string; durationSec: number }> = [];
  const chapterStartSeconds: number[] = [];
  let visualCursor = 0;

  clipItems.forEach((item, idx) => {
    chapterStartSeconds.push(Number(visualCursor.toFixed(2)));
    const baseDur = idx === 0 ? item.slotDurationSec + 0.45 : item.slotDurationSec;
    const extraTail = idx === clipItems.length - 1 ? 0.35 : 0;
    const slideDur = Math.max(3.0, baseDur + extraTail);
    slidePlan.push({
      filePath: path.join(slidesDir, item.cue.slides[0]),
      durationSec: slideDur,
    });
    visualCursor += slideDur;
  });

  const fadeSec = 0.35;
  const silentVideoPath = path.join(workDir, 'scanner-silent.webm');
  const videoInputs: string[] = [];
  const videoFilters: string[] = [];

  slidePlan.forEach((entry, idx) => {
    const clipDur = idx < slidePlan.length - 1 ? entry.durationSec + fadeSec : entry.durationSec;
    videoInputs.push('-loop', '1', '-t', clipDur.toFixed(3), '-i', entry.filePath);
    videoFilters.push(
      `[${idx}:v]scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=#060A13,fps=15,format=yuv420p,setsar=1[v${idx}]`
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
    '-profile:v',
    '0',
    '-pix_fmt',
    'yuv420p',
    '-g',
    '45',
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
    silentVideoPath,
  ]);

  const actualVideoDurationSec = await getMediaDurationSeconds(silentVideoPath);

  // Step 4: Synthesize subtle commercial fitness background music bed
  const musicPath = path.join(workDir, 'scanner-music.wav');
  synthesizeCommercialFitnessTrack(musicPath, Math.max(actualVideoDurationSec, totalDurationSec) + 1.5);

  // Step 5: Mix Enceladus voiceover clips onto stereo stem
  const voiceStemPath = path.join(workDir, 'scanner-voice-stem.wav');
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

  // Step 6: Mux smooth VP9 Profile 0 video + sidechain-ducked background music + Enceladus voiceover
  const tempOutputPath = path.join(workDir, 'Video-Instalacion-Lector-QR-Tera-HW0001-Enceladus.webm');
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
      `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.16,atrim=0:${actualVideoDurationSec.toFixed(3)}[mus]`,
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
    chapterStartSeconds,
  };
}
