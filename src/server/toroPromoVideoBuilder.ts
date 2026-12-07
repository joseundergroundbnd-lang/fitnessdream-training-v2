import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import {
  generateEnceladusVoiceClip,
  getMediaDurationSeconds,
} from './appTutorialsBuilder';
import { synthesizeCommercialFitnessTrack } from './spotAudioBuilder';
import {
  TORO_PROMO_VIDEO_CHAPTERS,
  TORO_PROMO_VIDEO_META_FILE,
  TORO_PROMO_VIDEO_MP4_FILE,
  TORO_PROMO_VIDEO_POSTER_FILE,
  TORO_PROMO_VIDEO_WEBM_FILE,
  TORO_PROMO_VOICE_STYLE,
  type ToroPromoChapterSpec,
} from '../utils/zoneSignageCatalog';

const execFileAsync = promisify(execFile);

const WIDTH = 1280;
const HEIGHT = 720;

const FONT_BOLD = 'DejaVu-Sans-Bold';
const FONT_REG = 'DejaVu-Sans';
const FONT_MONO = 'JetBrains-Mono-Bold';

export interface ToroPromoChapterTiming {
  id: string;
  order: number;
  label: string;
  badge: string;
  zoneId?: string;
  startSec: number;
  shotBStartSec: number;
  durationSec: number;
}

export interface ToroPromoVideoBuildResult {
  mp4Path: string;
  webmPath: string;
  posterPath: string;
  metaPath: string;
  durationSec: number;
  mp4SizeBytes: number;
  webmSizeBytes: number;
  cuesGenerated: number;
  chapters: ToroPromoChapterTiming[];
}

function createPromoTtsClient(): GoogleGenAI {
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

function wrapTextLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

class PromoSlideCanvas {
  private lines: string[] = [];

  constructor(bgHex = '#050912') {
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

  topChrome(chapter: ToroPromoChapterSpec, shotTag: string, progressFraction: number): this {
    this.rect(0, 0, WIDTH, 74, { fill: '#080E1C' });
    this.line(0, 74, WIDTH, 74, '#1B2A45', 2);

    this.rect(44, 18, 12, 38, { fill: chapter.accentHex, rx: 4 });
    this.text(68, 44, 'FITNESSDREAMS BENIDORM', {
      size: 21,
      fill: '#FFFFFF',
      font: FONT_BOLD,
    });
    this.text(404, 43, `·  TOUR OFICIAL CON EL TORO  ·  ${shotTag}`, {
      size: 13,
      fill: '#7DD3FC',
      font: FONT_MONO,
    });

    // Right badge
    this.rect(1038, 19, 198, 36, {
      fill: '#0E1A2F',
      stroke: chapter.accentHex,
      strokeWidth: 1.5,
      rx: 10,
    });
    this.text(1056, 42, chapter.badge, {
      size: 13,
      fill: '#E2E8F0',
      font: FONT_MONO,
    });

    // Bottom progress bar
    this.rect(44, 676, 1192, 10, { fill: '#101B2E', rx: 5 });
    const barW = Math.max(40, Math.round(1192 * Math.min(1, Math.max(0.05, progressFraction))));
    this.rect(44, 676, barW, 10, { fill: chapter.accentHex, rx: 5 });

    return this;
  }

  toMvg(): string {
    return this.lines.join('\n') + '\n';
  }
}

async function renderRoundedPhoto(
  sourcePath: string,
  width: number,
  height: number,
  radius: number,
  outPath: string
): Promise<void> {
  await execFileAsync('convert', [
    sourcePath,
    '-resize',
    `${width}x${height}^`,
    '-gravity',
    'center',
    '-extent',
    `${width}x${height}`,
    '(',
    '+clone',
    '-alpha',
    'extract',
    '-draw',
    `fill black polygon 0,0 0,${radius} ${radius},0 fill white circle ${radius},${radius} ${radius},0`,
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
    outPath,
  ]);
}

async function renderToroShotA(
  projectRoot: string,
  chapter: ToroPromoChapterSpec,
  progressFraction: number,
  workDir: string,
  outPngPath: string
): Promise<void> {
  const avatarPath = path.join(projectRoot, 'src', 'assets', 'images', chapter.avatarFileName);
  const teljuLogoPath = path.join(projectRoot, 'public', 'assets', 'aistudio', 'logotelju_6eae3fa1.jpg');

  const c = new PromoSlideCanvas('#050912').topChrome(
    chapter,
    'TOMA 1 · EL TORO PRESENTA LA ZONA',
    progressFraction
  );

  // Left editorial column
  c.rect(44, 108, 286, 34, {
    fill: '#0A192D',
    stroke: chapter.accentHex,
    strokeWidth: 1.5,
    rx: 8,
  });
  c.text(60, 130, `EL TORO EN DIRECTO · ${chapter.badge}`, {
    size: 12,
    fill: '#7DD3FC',
    font: FONT_MONO,
  });

  const titleLines = wrapTextLines(chapter.shotATitle, 18, 2);
  titleLines.forEach((line, idx) => {
    c.text(44, 194 + idx * 46, line, {
      size: 36,
      fill: '#FFFFFF',
      font: FONT_BOLD,
    });
  });

  const subY = titleLines.length > 1 ? 268 : 230;
  c.rect(44, subY - 12, 160, 5, { fill: chapter.accentHex, rx: 2 });
  const subLines = wrapTextLines(chapter.shotASubtitle, 48, 3);
  subLines.forEach((line, idx) => {
    c.text(44, subY + 22 + idx * 26, line, {
      size: 18,
      fill: '#94A3B8',
      font: FONT_REG,
    });
  });

  // First-person Toro quote box
  const quoteBoxY = 368;
  c.rect(44, quoteBoxY, 624, 178, {
    fill: '#0B1324',
    stroke: '#223454',
    strokeWidth: 2,
    rx: 18,
  });
  c.rect(44, quoteBoxY, 8, 178, { fill: chapter.accentHex, rx: 4 });
  c.text(72, quoteBoxY + 34, 'VOZ DEL TORO · FITNESSDREAMS BENIDORM', {
    size: 12,
    fill: chapter.accentHex,
    font: FONT_MONO,
  });
  const quoteLines = wrapTextLines(chapter.shotAQuote, 44, 4);
  quoteLines.forEach((line, idx) => {
    c.text(72, quoteBoxY + 68 + idx * 28, line, {
      size: 19,
      fill: '#F1F5F9',
      font: FONT_REG,
    });
  });

  // Bottom quick tag bar
  c.rect(44, 570, 624, 74, {
    fill: '#0A1322',
    stroke: '#1E2D47',
    strokeWidth: 1.5,
    rx: 14,
  });
  c.text(68, 602, 'EQUIPAMIENTO OFICIAL TELJU DESIGN GYM', {
    size: 13,
    fill: '#38BDF8',
    font: FONT_MONO,
  });
  c.text(68, 627, 'A continuación: recorrido virtual por la maquinaria de esta zona →', {
    size: 15,
    fill: '#CBD5E1',
    font: FONT_REG,
  });

  // Right frame border for the big Toro zone avatar
  const avX = 710;
  const avY = 108;
  const avSize = 526;
  c.rect(avX - 6, avY - 6, avSize + 12, avSize + 12, {
    fill: '#0A1527',
    stroke: chapter.accentHex,
    strokeWidth: 4,
    rx: 28,
  });

  const basePng = outPngPath.replace(/\.png$/, '_base.png');
  const mvgPath = outPngPath.replace(/\.png$/, '.mvg');
  fs.writeFileSync(mvgPath, c.toMvg(), 'utf8');

  await execFileAsync('convert', [
    '-size',
    `${WIDTH}x${HEIGHT}`,
    'xc:#050912',
    '-antialias',
    '-draw',
    `@${mvgPath}`,
    basePng,
  ]);

  const roundedAvatar = path.join(workDir, `av_a_${chapter.id}.png`);
  await renderRoundedPhoto(avatarPath, avSize, avSize, 24, roundedAvatar);

  const captionMvgPath = outPngPath.replace(/\.png$/, '_cap.mvg');
  const captionMvg = [
    `fill 'rgba(5,9,18,0.86)'`,
    `stroke '${chapter.accentHex}'`,
    `stroke-width 1.5`,
    `roundrectangle ${avX + 18},${avY + avSize - 66} ${avX + avSize - 18},${avY + avSize - 16} 12,12`,
    `stroke 'none'`,
    `fill '#FFFFFF'`,
    `font '${FONT_BOLD}'`,
    `font-size 16`,
    `text ${avX + 36},${avY + avSize - 35} '${escapeMvgText(chapter.label.toUpperCase())}'`,
  ].join('\n');
  fs.writeFileSync(captionMvgPath, captionMvg + '\n', 'utf8');

  const compositeArgs = [
    basePng,
    roundedAvatar,
    '-geometry',
    `+${avX}+${avY}`,
    '-composite',
  ];

  if (fs.existsSync(teljuLogoPath)) {
    const teljuMini = path.join(workDir, `telju_mini_${chapter.id}.png`);
    await renderRoundedPhoto(teljuLogoPath, 52, 52, 10, teljuMini);
    compositeArgs.push(teljuMini, '-geometry', '+604+581', '-composite');
  }

  compositeArgs.push('-antialias', '-draw', `@${captionMvgPath}`, outPngPath);
  await execFileAsync('convert', compositeArgs);
}

async function renderMachinesShotB(
  projectRoot: string,
  chapter: ToroPromoChapterSpec,
  progressFraction: number,
  workDir: string,
  outPngPath: string
): Promise<void> {
  const avatarPath = path.join(projectRoot, 'src', 'assets', 'images', chapter.avatarFileName);
  const backdropCandidate = chapter.backdropFile
    ? path.join(projectRoot, chapter.backdropFile)
    : path.join(projectRoot, 'public', 'assets', 'images', 'fitnessdreams_sala_3d_render.jpg');
  const backdropPath = fs.existsSync(backdropCandidate)
    ? backdropCandidate
    : path.join(projectRoot, 'public', 'assets', 'images', 'fitnessdreams_sala_3d_render.jpg');
  const teljuLogoPath = path.join(projectRoot, 'public', 'assets', 'aistudio', 'logotelju_6eae3fa1.jpg');

  const c = new PromoSlideCanvas('#050912').topChrome(
    chapter,
    'TOMA 2 · RECORRIDO VIRTUAL DE MAQUINARIA',
    progressFraction
  );

  // Header left (next to mini Toro badge)
  c.text(174, 128, `RECORRIDO VIRTUAL · ${chapter.badge}`, {
    size: 13,
    fill: chapter.accentHex,
    font: FONT_MONO,
  });
  c.text(174, 168, chapter.shotBTitle, {
    size: 32,
    fill: '#FFFFFF',
    font: FONT_BOLD,
  });
  c.text(174, 198, chapter.shotBSubtitle, {
    size: 16,
    fill: '#94A3B8',
    font: FONT_REG,
  });

  // Mini Toro avatar frame top-left
  c.rect(44, 98, 110, 110, {
    fill: '#0A1527',
    stroke: chapter.accentHex,
    strokeWidth: 3,
    rx: 18,
  });

  // Left column: 3 crisp virtual Telju machine cards
  chapter.shotBMachines.slice(0, 3).forEach((m, idx) => {
    const cardY = 232 + idx * 140;
    c.rect(44, cardY, 680, 122, {
      fill: '#0B1426',
      stroke: idx === 0 ? chapter.accentHex : '#233554',
      strokeWidth: idx === 0 ? 2.5 : 1.5,
      rx: 16,
    });
    // Code badge
    c.rect(64, cardY + 22, 134, 34, {
      fill: '#082038',
      stroke: chapter.accentHex,
      strokeWidth: 1.2,
      rx: 8,
    });
    c.text(78, cardY + 44, m.code, {
      size: 13,
      fill: '#7DD3FC',
      font: FONT_MONO,
    });

    // Machine name
    c.text(214, cardY + 45, m.name, {
      size: 20,
      fill: '#FFFFFF',
      font: FONT_BOLD,
    });

    // Detail lines
    const detailLines = wrapTextLines(m.detail, 54, 2);
    detailLines.forEach((dl, dIdx) => {
      c.text(64, cardY + 80 + dIdx * 22, dl, {
        size: 15,
        fill: '#CBD5E1',
        font: FONT_REG,
      });
    });
  });

  // Right column: Large virtual gym / equipment visual showcase card
  const pvX = 754;
  const pvY = 232;
  const pvW = 482;
  const pvH = 402;
  c.rect(pvX - 4, pvY - 4, pvW + 8, pvH + 8, {
    fill: '#0B1324',
    stroke: chapter.accentHex,
    strokeWidth: 2.5,
    rx: 22,
  });

  const basePng = outPngPath.replace(/\.png$/, '_base.png');
  const mvgPath = outPngPath.replace(/\.png$/, '.mvg');
  fs.writeFileSync(mvgPath, c.toMvg(), 'utf8');

  await execFileAsync('convert', [
    '-size',
    `${WIDTH}x${HEIGHT}`,
    'xc:#050912',
    '-antialias',
    '-draw',
    `@${mvgPath}`,
    basePng,
  ]);

  const miniToro = path.join(workDir, `av_b_mini_${chapter.id}.png`);
  await renderRoundedPhoto(avatarPath, 102, 102, 14, miniToro);

  const roundedBackdrop = path.join(workDir, `bg_b_${chapter.id}.png`);
  await renderRoundedPhoto(backdropPath, pvW, pvH, 18, roundedBackdrop);

  const badgeOverlayPath = outPngPath.replace(/\.png$/, '_ov.mvg');
  const badgeOverlay = [
    `fill 'rgba(5,9,18,0.84)'`,
    `stroke '${chapter.accentHex}'`,
    `stroke-width 1.5`,
    `roundrectangle ${pvX + 16},${pvY + pvH - 76} ${pvX + pvW - 16},${pvY + pvH - 16} 12,12`,
    `stroke 'none'`,
    `fill '#38BDF8'`,
    `font '${FONT_MONO}'`,
    `font-size 12`,
    `text ${pvX + 32},${pvY + pvH - 50} 'VISTA VIRTUAL DE INSTALACIONES · TELJU DESIGN GYM'`,
    `fill '#FFFFFF'`,
    `font '${FONT_BOLD}'`,
    `font-size 15`,
    `text ${pvX + 32},${pvY + pvH - 28} '${escapeMvgText(chapter.label + ' · FitnessDreams Benidorm')}'`,
  ].join('\n');
  fs.writeFileSync(badgeOverlayPath, badgeOverlay + '\n', 'utf8');

  const compositeArgs = [
    basePng,
    miniToro,
    '-geometry',
    '+48+102',
    '-composite',
    roundedBackdrop,
    '-geometry',
    `+${pvX}+${pvY}`,
    '-composite',
  ];

  if (fs.existsSync(teljuLogoPath)) {
    const teljuBadge = path.join(workDir, `telju_b_${chapter.id}.png`);
    await renderRoundedPhoto(teljuLogoPath, 76, 76, 14, teljuBadge);
    compositeArgs.push(teljuBadge, '-geometry', '+1156+110', '-composite');
  }

  compositeArgs.push('-antialias', '-draw', `@${badgeOverlayPath}`, outPngPath);
  await execFileAsync('convert', compositeArgs);
}

export async function buildToroPromoVideo(
  projectRoot = process.cwd(),
  forceRegenerateClips = false
): Promise<ToroPromoVideoBuildResult> {
  const workDir = path.join(projectRoot, '.playwright-cli', 'promo-toro-instalaciones');
  const slidesDir = path.join(workDir, 'slides');
  const clipsDir = path.join(workDir, 'clips');
  const publicDir = path.join(projectRoot, 'public', 'dossier');

  const mp4Path = path.join(publicDir, TORO_PROMO_VIDEO_MP4_FILE);
  const webmPath = path.join(publicDir, TORO_PROMO_VIDEO_WEBM_FILE);
  const posterPath = path.join(publicDir, TORO_PROMO_VIDEO_POSTER_FILE);
  const metaPath = path.join(publicDir, TORO_PROMO_VIDEO_META_FILE);

  fs.mkdirSync(slidesDir, { recursive: true });
  fs.mkdirSync(clipsDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  // Step 1: Render 22 HD slides (Shot A: Toro zone avatar + Shot B: Virtual machinery showcase for every chapter)
  const slidePairs: Array<{ chapter: ToroPromoChapterSpec; shotAPath: string; shotBPath: string }> = [];
  const totalChapters = TORO_PROMO_VIDEO_CHAPTERS.length;

  for (let i = 0; i < totalChapters; i++) {
    const chapter = TORO_PROMO_VIDEO_CHAPTERS[i];
    const shotAPath = path.join(slidesDir, `${chapter.id}_a_toro.png`);
    const shotBPath = path.join(slidesDir, `${chapter.id}_b_maquinas.png`);
    const progA = (i * 2 + 1) / (totalChapters * 2);
    const progB = (i * 2 + 2) / (totalChapters * 2);

    await renderToroShotA(projectRoot, chapter, progA, workDir, shotAPath);
    await renderMachinesShotB(projectRoot, chapter, progB, workDir, shotBPath);
    slidePairs.push({ chapter, shotAPath, shotBPath });
  }

  // Use Zone 02 Cardio Toro (or Intro) as poster — Intro hero looks awesome!
  fs.copyFileSync(slidePairs[0].shotAPath, posterPath);

  // Step 2: Generate Castilian Spanish Enceladus voice clips (with automatic 429 RPM backoff)
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const parseRetryDelayMs = (err: unknown): number => {
    const msg = err instanceof Error ? err.message : String(err);
    const match = msg.match(/retry in\s+([\d.]+)s/i) || msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
    if (match) {
      const secs = Number.parseFloat(match[1]);
      if (Number.isFinite(secs) && secs > 0) {
        return Math.min(75000, Math.ceil(secs * 1000) + 2500);
      }
    }
    return 34000;
  };

  let ai: GoogleGenAI | null = null;
  const clipItems: Array<{
    chapter: ToroPromoChapterSpec;
    shotAPath: string;
    shotBPath: string;
    audioPath: string;
    durationSec: number;
    startSec: number;
    slotDurationSec: number;
  }> = [];

  let cursorSec = 0.4;
  let generatedFreshCount = 0;
  for (let i = 0; i < slidePairs.length; i++) {
    const { chapter, shotAPath, shotBPath } = slidePairs[i];
    const audioPath = path.join(workDir, `${chapter.id}.wav`);
    let durationSec: number;

    if (!forceRegenerateClips && fs.existsSync(audioPath) && fs.statSync(audioPath).size > 2000) {
      durationSec = await getMediaDurationSeconds(audioPath);
    } else {
      if (!ai) {
        ai = createPromoTtsClient();
      }
      if (generatedFreshCount > 0) {
        await sleep(3200);
      }
      let lastErr: unknown;
      let builtDuration: number | null = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const res = await generateEnceladusVoiceClip(
            ai,
            { id: chapter.id, slides: [shotAPath, shotBPath], text: chapter.narrationText },
            TORO_PROMO_VOICE_STYLE,
            audioPath
          );
          builtDuration = res.durationSec;
          generatedFreshCount += 1;
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
          if (!isRateLimit || attempt === 4) {
            throw err;
          }
          await sleep(parseRetryDelayMs(err));
        }
      }
      if (builtDuration === null) {
        throw lastErr instanceof Error ? lastErr : new Error(`Error TTS en ${chapter.id}`);
      }
      durationSec = builtDuration;
    }

    const isLast = i === slidePairs.length - 1;
    const pauseAfterSec = isLast ? 1.4 : 0.65;
    const slotDurationSec = durationSec + pauseAfterSec;
    clipItems.push({
      chapter,
      shotAPath,
      shotBPath,
      audioPath,
      durationSec,
      startSec: cursorSec,
      slotDurationSec,
    });
    cursorSec += slotDurationSec;
  }

  const totalTargetSec = cursorSec + 0.35;

  // Step 3: Build per-shot H.264 clip list (22 shots: Toro Avatar presenting -> Virtual Machinery showcase)
  // Using fast direct segment concat keeps ffmpeg RAM low and encoding super quick & reliable!
  const chaptersTiming: ToroPromoChapterTiming[] = [];
  const concatEntries: string[] = [];
  let visualCursor = 0;

  for (let i = 0; i < clipItems.length; i++) {
    const item = clipItems[i];
    const extraHead = i === 0 ? 0.4 : 0;
    const extraTail = i === clipItems.length - 1 ? 0.35 : 0;
    const totalSlot = Math.max(4.4, item.slotDurationSec + extraHead + extraTail);
    const shotADur = Number((totalSlot * 0.44).toFixed(3));
    const shotBDur = Number((totalSlot - shotADur).toFixed(3));

    chaptersTiming.push({
      id: item.chapter.id,
      order: item.chapter.order,
      label: item.chapter.label,
      badge: item.chapter.badge,
      zoneId: item.chapter.zoneId,
      startSec: Number(visualCursor.toFixed(2)),
      shotBStartSec: Number((visualCursor + shotADur).toFixed(2)),
      durationSec: Number(totalSlot.toFixed(2)),
    });

    const segA = path.join(clipsDir, `${item.chapter.id}_a.mp4`);
    const segB = path.join(clipsDir, `${item.chapter.id}_b.mp4`);

    // Subtle fade-in/out on each shot for cinematic transitions
    await execFileAsync('ffmpeg', [
      '-y',
      '-loop',
      '1',
      '-t',
      shotADur.toFixed(3),
      '-i',
      item.shotAPath,
      '-vf',
      `scale=${WIDTH}:${HEIGHT},fps=24,fade=t=in:st=0:d=0.28,fade=t=out:st=${Math.max(
        0.1,
        shotADur - 0.25
      ).toFixed(3)}:d=0.25,format=yuv420p`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-pix_fmt',
      'yuv420p',
      segA,
    ]);

    await execFileAsync('ffmpeg', [
      '-y',
      '-loop',
      '1',
      '-t',
      shotBDur.toFixed(3),
      '-i',
      item.shotBPath,
      '-vf',
      `scale=${WIDTH}:${HEIGHT},fps=24,fade=t=in:st=0:d=0.25,fade=t=out:st=${Math.max(
        0.1,
        shotBDur - 0.25
      ).toFixed(3)}:d=0.25,format=yuv420p`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-pix_fmt',
      'yuv420p',
      segB,
    ]);

    concatEntries.push(`file '${segA.replace(/'/g, "'\\''")}'`);
    concatEntries.push(`file '${segB.replace(/'/g, "'\\''")}'`);
    visualCursor += totalSlot;
  }

  const concatListPath = path.join(workDir, 'concat_list.txt');
  fs.writeFileSync(concatListPath, concatEntries.join('\n') + '\n', 'utf8');

  const silentMp4Path = path.join(workDir, 'promo-silent.mp4');
  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatListPath,
    '-c',
    'copy',
    silentMp4Path,
  ]);

  const actualVideoDurationSec = await getMediaDurationSeconds(silentMp4Path);

  // Step 4: Synthesize energetic commercial gym background music track
  const musicPath = path.join(workDir, 'promo-music.wav');
  synthesizeCommercialFitnessTrack(
    musicPath,
    Math.max(actualVideoDurationSec, totalTargetSec) + 1.5
  );

  // Step 5: Mix Enceladus voiceover clips onto clean stereo stem
  const voiceStemPath = path.join(workDir, 'promo-voice-stem.wav');
  const voiceInputs: string[] = [];
  const voiceFilters: string[] = [];
  const voiceMixTags: string[] = [];

  clipItems.forEach((item, idx) => {
    voiceInputs.push('-i', item.audioPath);
    const delayMs = Math.round(item.startSec * 1000);
    voiceFilters.push(
      `[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=85,equalizer=f=3200:t=q:w=1.2:g=2.4,acompressor=threshold=-18dB:ratio=3:attack=10:release=115,volume=1.68,adelay=${delayMs}|${delayMs}[v${idx}]`
    );
    voiceMixTags.push(`[v${idx}]`);
  });

  const targetDur = Math.max(actualVideoDurationSec, totalTargetSec);
  voiceFilters.push(
    `${voiceMixTags.join('')}amix=inputs=${clipItems.length}:duration=longest:dropout_transition=0:normalize=0,apad=whole_dur=${targetDur.toFixed(
      3
    )},atrim=0:${targetDur.toFixed(3)}[voicestem]`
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

  // Step 6: Mux final H.264 MP4 (universally playable on iOS/Android/Instagram/Web) with sidechain-ducked music
  const mixedAudioPath = path.join(workDir, 'promo-audio-final.wav');
  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    musicPath,
    '-i',
    voiceStemPath,
    '-filter_complex',
    [
      `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=2[vsc][vmix]`,
      `[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.18,atrim=0:${actualVideoDurationSec.toFixed(3)}[mus]`,
      `[mus][vsc]sidechaincompress=threshold=0.014:ratio=7.5:attack=22:release=320:makeup=1[musduck]`,
      `[musduck][vmix]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[aout]`,
    ].join(';'),
    '-map',
    '[aout]',
    '-ar',
    '48000',
    '-ac',
    '2',
    mixedAudioPath,
  ]);

  const tempMp4 = path.join(workDir, TORO_PROMO_VIDEO_MP4_FILE);
  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    silentMp4Path,
    '-i',
    mixedAudioPath,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    '-shortest',
    tempMp4,
  ]);

  fs.copyFileSync(tempMp4, mp4Path);

  // Also encode lightweight WebM fallback for desktop browsers
  const tempWebm = path.join(workDir, TORO_PROMO_VIDEO_WEBM_FILE);
  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    tempMp4,
    '-c:v',
    'libvpx-vp9',
    '-profile:v',
    '0',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '33',
    '-b:v',
    '0',
    '-deadline',
    'realtime',
    '-cpu-used',
    '8',
    '-row-mt',
    '1',
    '-c:a',
    'libopus',
    '-b:a',
    '112k',
    tempWebm,
  ]);
  fs.copyFileSync(tempWebm, webmPath);

  const mp4Stats = fs.statSync(mp4Path);
  const webmStats = fs.statSync(webmPath);
  const finalDuration = await getMediaDurationSeconds(mp4Path);

  const metaPayload = {
    generatedAt: new Date().toISOString(),
    voice: 'Enceladus',
    language: 'es-ES',
    mp4Url: `/dossier/${TORO_PROMO_VIDEO_MP4_FILE}`,
    webmUrl: `/dossier/${TORO_PROMO_VIDEO_WEBM_FILE}`,
    posterUrl: `/dossier/${TORO_PROMO_VIDEO_POSTER_FILE}`,
    durationSec: Number(finalDuration.toFixed(2)),
    mp4SizeBytes: mp4Stats.size,
    webmSizeBytes: webmStats.size,
    chapters: chaptersTiming,
  };
  fs.writeFileSync(metaPath, JSON.stringify(metaPayload, null, 2), 'utf8');

  return {
    mp4Path,
    webmPath,
    posterPath,
    metaPath,
    durationSec: finalDuration,
    mp4SizeBytes: mp4Stats.size,
    webmSizeBytes: webmStats.size,
    cuesGenerated: clipItems.length,
    chapters: chaptersTiming,
  };
}
