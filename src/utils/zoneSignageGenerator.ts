import {
  GYM_ZONE_AVATARS,
  TELJU_LOGO_URL,
  TORO_BOXEO_AVATAR,
  TORO_JIUJITSU_AVATAR,
  TORO_JUMPING_AVATAR,
} from '../data/seedData';
import { GYM_ZONES } from '../data/teljuCatalog';
import type { GymZoneId } from '../types/gym';
import {
  ZONE_SIGNAGE_SPECS,
  getZoneSignageSpec,
  type ZoneSignageSpec,
} from './zoneSignageCatalog';

export interface VinylRenderOptions {
  includeCropMarks?: boolean;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImageRounded(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let drawW = w;
  let drawH = h;
  let drawX = x;
  let drawY = y;
  if (imgRatio > boxRatio) {
    drawW = h * imgRatio;
    drawX = x - (drawW - w) / 2;
  } else {
    drawH = w / imgRatio;
    drawY = y - (drawH - h) / 2;
  }
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  let line = '';
  let lineCount = 0;
  let curY = y;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      lineCount += 1;
      line = words[i];
      if (lineCount >= maxLines - 1) {
        const remaining = [line, ...words.slice(i + 1)].join(' ');
        ctx.fillText(remaining, x, curY, maxWidth);
        return curY + lineHeight;
      }
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawPrintCropMarks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  inset = 34,
  len = 22
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
  ctx.lineWidth = 2;
  const corners = [
    [inset, inset, -1, -1],
    [w - inset, inset, 1, -1],
    [inset, h - inset, -1, 1],
    [w - inset, h - inset, 1, 1],
  ] as const;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 6, cy);
    ctx.lineTo(cx + dx * (6 + len), cy);
    ctx.moveTo(cx, cy + dy * 6);
    ctx.lineTo(cx, cy + dy * (6 + len));
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders a print-shop ready 1200x1600 HD PNG vinyl indicative sign for any of the 9 gym zones.
 */
export async function renderZoneVinylPngDataUrl(
  zoneId: GymZoneId,
  options: VinylRenderOptions = {}
): Promise<string> {
  const spec = getZoneSignageSpec(zoneId);
  const includeCropMarks = options.includeCropMarks ?? true;
  const W = 1200;
  const H = 1600;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo de vinilo.');

  const [avatarImg, teljuImg, jjImg, boxImg, jumpImg] = await Promise.all([
    loadImageElement(GYM_ZONE_AVATARS[zoneId]),
    loadImageElement(TELJU_LOGO_URL),
    zoneId === 'multifuncion' ? loadImageElement(TORO_JIUJITSU_AVATAR) : Promise.resolve(null),
    zoneId === 'multifuncion' ? loadImageElement(TORO_BOXEO_AVATAR) : Promise.resolve(null),
    zoneId === 'multifuncion' ? loadImageElement(TORO_JUMPING_AVATAR) : Promise.resolve(null),
  ]);

  // Obsidian studio backdrop with electric accent radial halo
  ctx.fillStyle = '#05080F';
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 470, 80, W / 2, 470, 560);
  glow.addColorStop(0, `${spec.accentHex}38`);
  glow.addColorStop(0.6, `${spec.accentHex}10`);
  glow.addColorStop(1, 'rgba(5, 8, 15, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer printable vinyl border
  const pad = 54;
  drawRoundedRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 36);
  ctx.fillStyle = '#090E18';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = spec.accentHex;
  ctx.stroke();

  // Top header bar
  ctx.fillStyle = '#0E1729';
  drawRoundedRectPath(ctx, pad + 24, pad + 24, W - (pad + 24) * 2, 112, 22);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();

  // Zone Number Badge
  drawRoundedRectPath(ctx, pad + 44, pad + 42, 146, 76, 16);
  ctx.fillStyle = spec.accentHex;
  ctx.fill();
  ctx.fillStyle = '#04070D';
  ctx.font = '800 34px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ZONA ${spec.badgeNumber}`, pad + 117, pad + 92);

  // Club brand & schedule
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('FITNESSDREAMS BENIDORM', pad + 214, pad + 77);
  ctx.fillStyle = '#7DD3FC';
  ctx.font = '600 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(`SEÑALÉTICA OFICIAL  ·  HORARIO ${spec.schedule}`, pad + 214, pad + 109);

  // Hero Toro Zone Avatar
  const avSize = 510;
  const avX = Math.round((W - avSize) / 2);
  const avY = 216;
  ctx.save();
  ctx.shadowColor = `${spec.accentHex}75`;
  ctx.shadowBlur = 42;
  drawRoundedRectPath(ctx, avX - 8, avY - 8, avSize + 16, avSize + 16, 40);
  ctx.fillStyle = '#05080F';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = spec.accentHex;
  ctx.stroke();
  ctx.restore();

  if (avatarImg) {
    drawCoverImageRounded(ctx, avatarImg, avX, avY, avSize, avSize, 34);
  }

  // Persona ribbon pill over bottom of avatar
  const pillW = 470;
  const pillX = Math.round((W - pillW) / 2);
  const pillY = avY + avSize - 26;
  drawRoundedRectPath(ctx, pillX, pillY, pillW, 48, 14);
  ctx.fillStyle = '#060A13';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = spec.accentHex;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#E0F2FE';
  ctx.font = '700 21px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(spec.toroPersonaLabel.toUpperCase(), W / 2, pillY + 31);

  // Giant Zone Title + Subtitle
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 62px "Barlow Condensed", Impact, sans-serif';
  ctx.fillText(spec.vinylTitle, W / 2, 822, W - 160);

  ctx.fillStyle = spec.accentHex;
  ctx.font = '700 25px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(spec.vinylSubtitle, W / 2, 864, W - 180);

  // Location / Direction indicator strip
  drawRoundedRectPath(ctx, 180, 886, W - 360, 44, 12);
  ctx.fillStyle = 'rgba(0, 168, 255, 0.14)';
  ctx.fill();
  ctx.fillStyle = '#BAE6FD';
  ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(`➜  ${spec.directionHint.toUpperCase()}`, W / 2, 915);

  // Extra combat mini trio when Multifunción
  let contentStartY = 958;
  if (zoneId === 'multifuncion') {
    const trio = [
      { label: 'JIU-JITSU', img: jjImg },
      { label: 'BOXEO', img: boxImg },
      { label: 'JUMPING', img: jumpImg },
    ];
    trio.forEach((item, idx) => {
      const bx = 250 + idx * 240;
      drawRoundedRectPath(ctx, bx, contentStartY, 210, 74, 16);
      ctx.fillStyle = '#0E1729';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(234,179,8,0.5)';
      ctx.stroke();
      if (item.img) {
        drawCoverImageRounded(ctx, item.img, bx + 10, contentStartY + 9, 56, 56, 10);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FDE68A';
      ctx.font = '800 22px "Barlow Condensed", sans-serif';
      ctx.fillText(item.label, bx + 80, contentStartY + 46);
    });
    contentStartY += 94;
  }

  // Two balanced info panels: Equipment/Highlights + Zone Rules
  const panelGap = 24;
  const innerX = pad + 32;
  const innerW = W - (pad + 32) * 2;
  const colW = (innerW - panelGap) / 2;
  const panelH = spec.mandatoryWarning ? 270 : 352;

  // Left box: Equipamiento y servicios
  drawRoundedRectPath(ctx, innerX, contentStartY, colW, panelH, 22);
  ctx.fillStyle = '#0D1526';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = spec.accentHex;
  ctx.font = '800 21px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('EQUIPAMIENTO Y DESTACADOS', innerX + 26, contentStartY + 40);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 20px "Plus Jakarta Sans", Arial, sans-serif';
  let hy = contentStartY + 78;
  spec.keyHighlights.forEach((item) => {
    ctx.fillStyle = spec.accentHex;
    ctx.fillText('●', innerX + 26, hy);
    ctx.fillStyle = '#E2E8F0';
    hy = drawWrappedText(ctx, item, innerX + 52, hy, colW - 76, 26, 3) + 10;
  });

  // Right box: Normas de uso en zona
  const rightX = innerX + colW + panelGap;
  drawRoundedRectPath(ctx, rightX, contentStartY, colW, panelH, 22);
  ctx.fillStyle = '#0D1526';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();

  ctx.fillStyle = '#38BDF8';
  ctx.font = '800 21px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('INDICACIONES PARA SOCIOS', rightX + 26, contentStartY + 40);

  let ry = contentStartY + 78;
  spec.memberRules.forEach((rule, idx) => {
    ctx.fillStyle = '#00A8FF';
    ctx.font = '800 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`0${idx + 1}.`, rightX + 26, ry);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 20px "Plus Jakarta Sans", Arial, sans-serif';
    ry = drawWrappedText(ctx, rule, rightX + 68, ry, colW - 92, 26, 3) + 10;
  });

  // Mandatory Peke Gym amber warning banner
  if (spec.mandatoryWarning) {
    const wy = contentStartY + panelH + 18;
    drawRoundedRectPath(ctx, innerX, wy, innerW, 134, 20);
    ctx.fillStyle = 'rgba(120, 53, 15, 0.55)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FBBF24';
    ctx.stroke();

    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('⚠  AVISO OBLIGATORIO · ZONA SIN MONITOR DEL CENTRO', innerX + 28, wy + 40);

    ctx.fillStyle = '#FEF3C7';
    ctx.font = '600 19px "Plus Jakarta Sans", Arial, sans-serif';
    drawWrappedText(
      ctx,
      'El centro no dispone de ninguna persona al cuidado de esta zona. Los pequeños deben permanecer siempre bajo la exclusiva vigilancia y responsabilidad de sus padres o tutores.',
      innerX + 28,
      wy + 74,
      innerW - 56,
      25,
      3
    );
  }

  // Bottom Brand Footer
  const footY = H - pad - 106;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footY);
  ctx.lineTo(W - innerX, footY);
  ctx.stroke();

  if (teljuImg) {
    drawCoverImageRounded(ctx, teljuImg, innerX, footY + 18, 68, 68, 12);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('FITNESSDREAMS BENIDORM', innerX + 86, footY + 49);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Equipamiento Oficial Telju Design Gym · Vinilo Indicativo de Zona', innerX + 86, footY + 78);

  ctx.textAlign = 'right';
  ctx.fillStyle = spec.accentHex;
  ctx.font = '800 22px "Barlow Condensed", sans-serif';
  ctx.fillText(`ZONA ${spec.badgeNumber} / 09`, W - innerX, footY + 60);

  if (includeCropMarks) {
    drawPrintCropMarks(ctx, W, H);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Renders the Giant Landscape Wall Map Poster (2400x1400 HD PNG) with the center floor plan
 * containing all 9 Toro zone avatars + numbered explanatory legends on BOTH left and right flanks.
 */
export async function renderGiantWallMapPngDataUrl(
  options: VinylRenderOptions = {}
): Promise<string> {
  const includeCropMarks = options.includeCropMarks ?? false;
  const W = 2400;
  const H = 1400;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo del mapa gigante.');

  const avatarEntries = await Promise.all(
    ZONE_SIGNAGE_SPECS.map(async (spec) => ({
      zoneId: spec.zoneId,
      img: await loadImageElement(GYM_ZONE_AVATARS[spec.zoneId]),
    }))
  );
  const avatarMap = new Map<GymZoneId, HTMLImageElement | null>(
    avatarEntries.map((e) => [e.zoneId, e.img])
  );
  const teljuImg = await loadImageElement(TELJU_LOGO_URL);

  // Obsidian wall poster background
  ctx.fillStyle = '#050810';
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient blue radial behind center map
  const centerGlow = ctx.createRadialGradient(W / 2, H / 2 + 20, 80, W / 2, H / 2 + 20, 760);
  centerGlow.addColorStop(0, 'rgba(0, 168, 255, 0.16)');
  centerGlow.addColorStop(1, 'rgba(5, 8, 16, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, W, H);

  // Outer poster frame
  const margin = 36;
  drawRoundedRectPath(ctx, margin, margin, W - margin * 2, H - margin * 2, 28);
  ctx.fillStyle = '#080D18';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#00A8FF';
  ctx.stroke();

  // Top Banner Header
  const headX = margin + 26;
  const headY = margin + 22;
  const headW = W - (margin + 26) * 2;
  const headH = 122;
  drawRoundedRectPath(ctx, headX, headY, headW, headH, 20);
  ctx.fillStyle = '#0D1628';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 168, 255, 0.45)';
  ctx.stroke();

  if (teljuImg) {
    drawCoverImageRounded(ctx, teljuImg, headX + 24, headY + 18, 86, 86, 14);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#38BDF8';
  ctx.font = '800 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('PLANO OFICIAL DE INSTALACIONES · EQUIPAMIENTO TELJU DESIGN GYM', headX + 132, headY + 46);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 54px "Barlow Condensed", Impact, sans-serif';
  ctx.fillText('FITNESSDREAMS BENIDORM · MAPA DE ZONAS DEL CLUB', headX + 132, headY + 102);

  // Schedule pill top-right
  drawRoundedRectPath(ctx, headX + headW - 350, headY + 26, 326, 70, 14);
  ctx.fillStyle = '#061325';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#00A8FF';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7DD3FC';
  ctx.font = '700 17px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('HORARIO DEL CLUB', headX + headW - 187, headY + 53);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('06:00 – 23:00', headX + headW - 187, headY + 84);

  // 3-Column Layout: Left Legend (520px) | Center Big Architectural Map (1220px) | Right Legend (520px)
  const contentTop = headY + headH + 26;
  const contentH = H - contentTop - margin - 66;
  const sideW = 510;
  const leftX = headX;
  const centerX = leftX + sideW + 24;
  const centerW = headW - sideW * 2 - 48;
  const rightX = centerX + centerW + 24;

  // Helper to draw a Legend Card on left/right sides
  const drawLegendCard = (spec: ZoneSignageSpec, x: number, y: number, w: number, h: number) => {
    drawRoundedRectPath(ctx, x, y, w, h, 18);
    ctx.fillStyle = spec.mandatoryWarning ? 'rgba(69, 26, 3, 0.36)' : '#0C1424';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = spec.mandatoryWarning ? '#F59E0B' : `${spec.accentHex}88`;
    ctx.stroke();

    // Avatar thumbnail
    const avS = Math.min(98, h - 26);
    const img = avatarMap.get(spec.zoneId);
    drawRoundedRectPath(ctx, x + 14, y + 13, avS + 4, avS + 4, 15);
    ctx.fillStyle = '#050810';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = spec.accentHex;
    ctx.stroke();
    if (img) {
      drawCoverImageRounded(ctx, img, x + 16, y + 15, avS, avS, 13);
    }

    // Number badge over top-left of avatar
    drawRoundedRectPath(ctx, x + 10, y + 9, 40, 28, 8);
    ctx.fillStyle = spec.accentHex;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#04070D';
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.fillText(spec.badgeNumber, x + 30, y + 29);

    // Text block
    const tx = x + avS + 32;
    const tw = w - avS - 46;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 24px "Barlow Condensed", sans-serif';
    ctx.fillText(spec.vinylTitle, tx, y + 36, tw);

    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 14px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`${spec.schedule}  ·  ${spec.directionHint}`, tx, y + 58, tw);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 15px "Plus Jakarta Sans", Arial, sans-serif';
    let ly = y + 83;
    spec.keyHighlights.slice(0, 2).forEach((hl) => {
      ly = drawWrappedText(ctx, `• ${hl}`, tx, ly, tw, 20, 2) + 4;
    });

    if (spec.mandatoryWarning) {
      ctx.fillStyle = '#FDE68A';
      ctx.font = '700 14px "Plus Jakarta Sans", Arial, sans-serif';
      drawWrappedText(
        ctx,
        '⚠ ZONA SIN MONITOR: Menores siempre bajo vigilancia de padres/tutores.',
        tx,
        Math.max(ly + 2, y + h - 42),
        tw,
        18,
        2
      );
    }
  };

  // Left Legend Column: Zones 01..05
  const leftSpecs = ZONE_SIGNAGE_SPECS.filter((s) => s.legendSide === 'left');
  const leftGap = 16;
  const leftCardH = Math.floor((contentH - leftGap * (leftSpecs.length - 1)) / leftSpecs.length);
  leftSpecs.forEach((spec, idx) => {
    drawLegendCard(spec, leftX, contentTop + idx * (leftCardH + leftGap), sideW, leftCardH);
  });

  // Right Legend Column: Zones 06..09
  const rightSpecs = ZONE_SIGNAGE_SPECS.filter((s) => s.legendSide === 'right');
  const rightGap = 18;
  const rightCardH = Math.floor((contentH - rightGap * (rightSpecs.length - 1)) / rightSpecs.length);
  rightSpecs.forEach((spec, idx) => {
    drawLegendCard(spec, rightX, contentTop + idx * (rightCardH + rightGap), sideW, rightCardH);
  });

  // Center Giant Map Container
  drawRoundedRectPath(ctx, centerX, contentTop, centerW, contentH, 24);
  ctx.fillStyle = '#060A13';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 168, 255, 0.55)';
  ctx.stroke();

  // Map Top Legend Strip inside Center Frame
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7DD3FC';
  ctx.font = '700 19px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    'PLANO ARQUITECTÓNICO DE SALA  ·  CADA ZONA IDENTIFICADA CON SU AVATAR TORO',
    centerX + centerW / 2,
    contentTop + 42
  );

  // Scale 1000x500 SVG floor plan cleanly into center box
  const mapInnerPadX = 42;
  const mapBoxW = centerW - mapInnerPadX * 2;
  const mapScale = mapBoxW / 1000;
  const mapBoxH = 500 * mapScale;
  const mapOriginX = centerX + mapInnerPadX;
  const mapOriginY = contentTop + Math.round((contentH - mapBoxH) / 2) + 8;

  ctx.save();
  ctx.translate(mapOriginX, mapOriginY);
  ctx.scale(mapScale, mapScale);

  // Outer Benidorm architectural silhouette
  ctx.beginPath();
  ctx.moveTo(24, 120);
  ctx.quadraticCurveTo(24, 468, 180, 486);
  ctx.lineTo(490, 486);
  ctx.lineTo(490, 330);
  ctx.lineTo(775, 330);
  ctx.lineTo(775, 390);
  ctx.lineTo(982, 390);
  ctx.lineTo(982, 82);
  ctx.lineTo(775, 82);
  ctx.lineTo(775, 138);
  ctx.lineTo(490, 138);
  ctx.lineTo(490, 34);
  ctx.lineTo(155, 34);
  ctx.lineTo(155, 112);
  ctx.lineTo(24, 112);
  ctx.closePath();
  ctx.fillStyle = '#090F1D';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#334155';
  ctx.stroke();

  // Subtle floor grid dividers
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(155, 34);
  ctx.lineTo(155, 486);
  ctx.moveTo(490, 138);
  ctx.lineTo(490, 330);
  ctx.moveTo(775, 82);
  ctx.lineTo(775, 390);
  ctx.stroke();

  // Draw all 9 zones with their Toro avatars and zone numbers
  for (const zone of GYM_ZONES) {
    const spec = getZoneSignageSpec(zone.id);
    const r = zone.mapRegion;
    const img = avatarMap.get(zone.id);

    drawRoundedRectPath(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fillStyle = `${zone.accentHex}2A`;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = zone.accentHex;
    ctx.stroke();

    if (zone.id === 'multifuncion') {
      drawRoundedRectPath(ctx, r.x + 18, r.y + 20, r.w - 36, r.h - 40, 10);
      ctx.fillStyle = 'rgba(234, 179, 8, 0.16)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
      ctx.stroke();
    }
    if (zone.id === 'vestuarios') {
      drawRoundedRectPath(ctx, r.x + 10, r.y + 12, r.w - 20, r.h - 24, 10);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
      ctx.fill();
    }

    // Compute clean avatar + text placement per zone
    const isTall = r.h > r.w * 1.15;
    const isTiny = r.w < 110;
    const avSize = isTiny ? 38 : isTall ? Math.min(92, r.w - 28) : Math.min(82, r.h - 24);
    const avX = isTall || isTiny ? r.x + Math.round((r.w - avSize) / 2) : r.x + 14;
    const avY = isTiny
      ? r.y + 6
      : isTall
        ? r.y + Math.round((r.h - avSize) / 2) - 18
        : r.y + Math.round((r.h - avSize) / 2);

    drawRoundedRectPath(ctx, avX - 2, avY - 2, avSize + 4, avSize + 4, 12);
    ctx.fillStyle = '#04070D';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    if (img) {
      drawCoverImageRounded(ctx, img, avX, avY, avSize, avSize, 10);
    }

    // Number pill at top-right of zone box
    drawRoundedRectPath(ctx, r.x + r.w - 34, r.y + 6, 28, 22, 6);
    ctx.fillStyle = zone.accentHex;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#04070D';
    ctx.font = '800 14px "Barlow Condensed", sans-serif';
    ctx.fillText(spec.badgeNumber, r.x + r.w - 20, r.y + 22);

    // Zone short title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = isTiny
      ? '800 11px "Barlow Condensed", sans-serif'
      : '800 17px "Barlow Condensed", sans-serif';
    if (isTall || isTiny) {
      ctx.textAlign = 'center';
      ctx.fillText(
        zone.id === 'peke-gym' ? 'PEKE 3×3m' : zone.shortName.toUpperCase(),
        r.x + r.w / 2,
        avY + avSize + (isTiny ? 15 : 22),
        r.w - 8
      );
    } else {
      ctx.textAlign = 'left';
      const labelX = avX + avSize + 14;
      const maxLabelW = r.x + r.w - labelX - 10;
      ctx.fillText(zone.shortName.toUpperCase(), labelX, r.y + r.h / 2 + 2, maxLabelW);
      ctx.fillStyle = '#BAE6FD';
      ctx.font = '600 11px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(spec.schedule, labelX, r.y + r.h / 2 + 18, maxLabelW);
    }
  }

  ctx.restore();

  // Bottom bar inside center frame (Normas rápidas + Telju seal)
  const infoBarY = contentTop + contentH - 118;
  drawRoundedRectPath(ctx, centerX + 26, infoBarY, centerW - 52, 92, 16);
  ctx.fillStyle = '#0D1628';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();

  const badges = [
    '01 · Acceso QR desde App Socio',
    '02 · Uso obligatorio de toalla',
    '03 · Recoge discos y mancuernas',
    '04 · Peke Gym sin monitor (bajo tutela familiar)',
  ];
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 17px "Plus Jakarta Sans", Arial, sans-serif';
  badges.forEach((b, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    ctx.fillText(b, centerX + 52 + col * ((centerW - 104) / 2), infoBarY + 35 + row * 34);
  });

  // Bottom Poster Footer Strip
  const footerY = H - margin - 46;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 17px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    'FITNESSDREAMS BENIDORM  ·  MAPA MURAL DE INSTALACIONES (FORMATO IMPRETA A1/A0)  ·  EQUIPAMIENTO OFICIAL TELJU DESIGN GYM',
    headX,
    footerY + 20
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#38BDF8';
  ctx.font = '800 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('9 ZONAS · 100% TELJU & COMBATE · BENIDORM', headX + headW, footerY + 20);

  if (includeCropMarks) {
    drawPrintCropMarks(ctx, W, H, 20, 18);
  }

  return canvas.toDataURL('image/png');
}

export function triggerPngDownload(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function buildSingleVinylPageMarkup(spec: ZoneSignageSpec): string {
  const avatarUrl = GYM_ZONE_AVATARS[spec.zoneId];
  const combatStrip =
    spec.zoneId === 'multifuncion'
      ? `<div class="combat-strip">
          <div class="combat-pill"><img src="${TORO_JIUJITSU_AVATAR}" alt="Jiu-Jitsu" /><span>JIU-JITSU</span></div>
          <div class="combat-pill"><img src="${TORO_BOXEO_AVATAR}" alt="Boxeo" /><span>BOXEO</span></div>
          <div class="combat-pill"><img src="${TORO_JUMPING_AVATAR}" alt="Jumping" /><span>JUMPING</span></div>
        </div>`
      : '';

  const warningBlock = spec.mandatoryWarning
    ? `<div class="peke-warning">
        <strong>⚠ AVISO OBLIGATORIO · ZONA SIN MONITOR DEL CENTRO</strong>
        <p>${escapeHtml(spec.mandatoryWarning)}</p>
      </div>`
    : '';

  return `<section class="vinyl-sheet" style="--accent:${spec.accentHex}">
    <header class="vinyl-header">
      <div class="zone-badge">ZONA ${escapeHtml(spec.badgeNumber)}</div>
      <div class="brand-meta">
        <div class="club-name">FITNESSDREAMS BENIDORM</div>
        <div class="club-sub">SEÑALÉTICA OFICIAL · HORARIO ${escapeHtml(spec.schedule)}</div>
      </div>
    </header>

    <div class="avatar-hero">
      <img src="${avatarUrl}" alt="${escapeHtml(spec.vinylTitle)}" />
      <div class="persona-pill">${escapeHtml(spec.toroPersonaLabel.toUpperCase())}</div>
    </div>

    <div class="title-block">
      <h1>${escapeHtml(spec.vinylTitle)}</h1>
      <p class="subtitle">${escapeHtml(spec.vinylSubtitle)}</p>
      <div class="direction-bar">➜ ${escapeHtml(spec.directionHint.toUpperCase())}</div>
    </div>

    ${combatStrip}

    <div class="info-grid">
      <div class="info-box">
        <h2>EQUIPAMIENTO Y DESTACADOS</h2>
        <ul>
          ${spec.keyHighlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
        </ul>
      </div>
      <div class="info-box">
        <h2>INDICACIONES PARA SOCIOS</h2>
        <ol>
          ${spec.memberRules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
        </ol>
      </div>
    </div>

    ${warningBlock}

    <footer class="vinyl-footer">
      <div class="footer-left">
        <img src="${TELJU_LOGO_URL}" alt="Telju Fitness" />
        <div>
          <strong>FITNESSDREAMS BENIDORM</strong>
          <span>Equipamiento Oficial Telju Design Gym · Vinilo Indicativo de Zona</span>
        </div>
      </div>
      <div class="footer-right">ZONA ${escapeHtml(spec.badgeNumber)} / 09</div>
    </footer>
  </section>`;
}

/**
 * Generates a print-ready HTML document for 1 or all 9 zone indicative vinyl signs (A4/A3 vertical).
 */
export function buildZoneVinylsPrintHtml(zoneIds: GymZoneId[]): string {
  const specs = zoneIds.map((id) => getZoneSignageSpec(id));
  const title =
    specs.length === 1
      ? `Vinilo Zona ${specs[0].badgeNumber} · ${specs[0].vinylTitle}`
      : 'Pack Completo 9 Vinilos Indicativos · FitnessDreams Benidorm';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 14px; background: #03060c; color: #f8fafc; font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; }
    .vinyl-sheet {
      width: 100%;
      max-width: 740px;
      margin: 0 auto 24px;
      padding: 20px;
      background: radial-gradient(circle at 50% 28%, color-mix(in srgb, var(--accent) 22%, #080d17), #060911 65%);
      border: 4px solid var(--accent);
      border-radius: 22px;
      page-break-after: always;
      break-after: page;
    }
    .vinyl-sheet:last-child { page-break-after: auto; break-after: auto; }
    .vinyl-header { display: flex; align-items: center; gap: 16px; padding: 12px 16px; background: #0e1729; border-radius: 14px; border: 1px solid rgba(255,255,255,0.12); }
    .zone-badge { background: var(--accent); color: #04070d; font-weight: 900; font-size: 20px; padding: 10px 16px; border-radius: 10px; white-space: nowrap; }
    .club-name { font-size: 20px; font-weight: 900; letter-spacing: 0.03em; }
    .club-sub { font-size: 12px; color: #7dd3fc; font-weight: 700; margin-top: 2px; }
    .avatar-hero { text-align: center; margin: 18px auto 12px; position: relative; }
    .avatar-hero img { width: 290px; height: 290px; object-fit: cover; border-radius: 22px; border: 4px solid var(--accent); box-shadow: 0 0 28px color-mix(in srgb, var(--accent) 45%, transparent); display: block; margin: 0 auto; }
    .persona-pill { display: inline-block; margin-top: -14px; position: relative; background: #060a13; border: 2px solid var(--accent); color: #e0f2fe; font-weight: 800; font-size: 11.5px; letter-spacing: 0.06em; padding: 6px 16px; border-radius: 10px; }
    .title-block { text-align: center; margin-bottom: 14px; }
    .title-block h1 { margin: 8px 0 4px; font-size: 32px; font-weight: 900; letter-spacing: 0.02em; }
    .title-block .subtitle { margin: 0 0 10px; color: var(--accent); font-size: 14px; font-weight: 700; }
    .direction-bar { display: inline-block; background: rgba(0,168,255,0.14); color: #bae6fd; font-weight: 700; font-size: 12px; padding: 6px 16px; border-radius: 8px; }
    .combat-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
    .combat-pill { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; background: #0d1627; border: 1px solid rgba(234,179,8,0.45); }
    .combat-pill img { width: 34px; height: 34px; border-radius: 7px; object-fit: cover; }
    .combat-pill span { font-size: 12px; font-weight: 800; color: #fde68a; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .info-box { background: #0c1424; border: 1px solid rgba(255,255,255,0.12); border-radius: 14px; padding: 14px; }
    .info-box h2 { margin: 0 0 8px; font-size: 12px; color: var(--accent); letter-spacing: 0.06em; }
    .info-box ul, .info-box ol { margin: 0; padding-left: 18px; font-size: 12px; line-height: 1.5; color: #e2e8f0; }
    .info-box li { margin-bottom: 5px; }
    .peke-warning { margin-top: 12px; background: rgba(120, 53, 15, 0.55); border: 2.5px solid #fbbf24; border-radius: 14px; padding: 12px 14px; }
    .peke-warning strong { display: block; color: #fde68a; font-size: 12.5px; margin-bottom: 4px; }
    .peke-warning p { margin: 0; color: #fef3c7; font-size: 11.5px; line-height: 1.45; }
    .vinyl-footer { margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.12); display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .footer-left { display: flex; align-items: center; gap: 10px; }
    .footer-left img { width: 42px; height: 42px; border-radius: 8px; object-fit: cover; }
    .footer-left strong { display: block; font-size: 13px; }
    .footer-left span { font-size: 11px; color: #94a3b8; }
    .footer-right { font-weight: 900; font-size: 15px; color: var(--accent); }
    @media print {
      body { padding: 0; background: #05080f; }
      .vinyl-sheet { max-width: none; margin: 0; }
    }
  </style>
</head>
<body>
  ${specs.map((s) => buildSingleVinylPageMarkup(s)).join('\n')}
</body>
</html>`;
}

/**
 * Generates a print-ready A1/A0 Landscape HTML poster of the Giant Wall Map with Side Legends.
 */
export function buildGiantWallMapPrintHtml(mapPngDataUrl: string): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Mapa Gigante de Instalaciones · FitnessDreams Benidorm</title>
  <style>
    @page { size: A3 landscape; margin: 5mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 10px; background: #050810; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    img { width: 100%; height: auto; max-width: 100%; display: block; border-radius: 10px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <img src="${mapPngDataUrl}" alt="Mapa Gigante de Instalaciones FitnessDreams Benidorm con leyendas explicativas" />
</body>
</html>`;
}
