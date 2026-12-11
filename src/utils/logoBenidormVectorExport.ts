/**
 * True-vector SVG & High-Resolution JPG export helpers for the official
 * FitnessDreams Benidorm logo (Full Lockup & Horizontal Header versions).
 */

export const LOGO_FULL_JPG_URL =
  '/src/assets/images/logo_benidorm_muestra_1796993126214.jpg';
export const LOGO_NAVBAR_JPG_URL =
  '/src/assets/images/logo_navbar_muestra_1796993126481.jpg';

function buildDumbbellVectorGroup(transform: string): string {
  return `
  <g transform="${transform}">
    <!-- Upper rear orbital ring arc -->
    <path d="M126 110 C220 30, 385 -4, 456 34 C466 40, 472 48, 469 57" fill="none" stroke="#00B8FF" stroke-width="11" stroke-linecap="round"/>

    <!-- Left weight plates (outer to inner) -->
    <ellipse cx="76" cy="144" rx="28" ry="74" fill="#E2E8F0" stroke="#06080D" stroke-width="7"/>
    <ellipse cx="104" cy="144" rx="34" ry="88" fill="#F8FAFC" stroke="#06080D" stroke-width="8"/>
    <ellipse cx="136" cy="144" rx="38" ry="96" fill="#FFFFFF" stroke="#06080D" stroke-width="9"/>
    <!-- Left inner collar hollow -->
    <ellipse cx="144" cy="144" rx="18" ry="52" fill="#06080D"/>
    <path d="M132 98 C122 122, 122 166, 132 190" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>

    <!-- Center contoured dumbbell handle bar -->
    <path d="M142 132 C210 142, 294 142, 366 130 C374 129, 378 135, 378 144 C378 153, 374 159, 366 160 C294 166, 210 166, 142 158 C134 157, 130 151, 130 145 C130 138, 134 131, 142 132 Z" fill="#FFFFFF" stroke="#06080D" stroke-width="7"/>

    <!-- Right weight plates (inner to outer) -->
    <ellipse cx="386" cy="144" rx="38" ry="96" fill="#FFFFFF" stroke="#06080D" stroke-width="9"/>
    <ellipse cx="378" cy="144" rx="18" ry="52" fill="#06080D"/>
    <ellipse cx="418" cy="144" rx="34" ry="88" fill="#F1F5F9" stroke="#06080D" stroke-width="8"/>
    <ellipse cx="446" cy="144" rx="26" ry="72" fill="#CBD5E1" stroke="#06080D" stroke-width="7"/>

    <!-- Front sweeping electric cyan-blue orbital ring -->
    <path d="M454 33 C496 62, 412 184, 240 236 C128 270, 56 262, 66 218 C70 202, 82 190, 96 184" fill="none" stroke="#00B8FF" stroke-width="26" stroke-linecap="round"/>
    <path d="M454 33 C496 62, 412 184, 240 236 C128 270, 56 262, 66 218" fill="none" stroke="#33D1FF" stroke-width="6" stroke-linecap="round" opacity="0.55"/>
  </g>`;
}

/**
 * Generates an infinite-resolution vector SVG of the FULL FitnessDreams Benidorm logo
 * (Dumbbell + Orbital Ring + FITNESSDREAMS with tall pointed cyan A + WORK YOUR DREAMS + BENIDORM).
 */
export function buildFullLogoBenidormSvg(options?: { transparent?: boolean }): string {
  const transparent = Boolean(options?.transparent);
  const bgRect = transparent
    ? ''
    : '<rect width="1600" height="900" fill="#06080D"/>';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">
  <title>FitnessDreams Benidorm — Logo Oficial Completo</title>
  <defs>
    <style>
      .fd-condensed { font-family: 'Barlow Condensed', 'Impact', 'Arial Narrow', 'Helvetica Neue', sans-serif; }
      .fd-sans { font-family: 'Plus Jakarta Sans', 'Montserrat', 'Arial', sans-serif; }
    </style>
    <linearGradient id="lineLeft" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="100%" stop-color="#E2E8F0" stop-opacity="0.95"/>
    </linearGradient>
    <linearGradient id="lineRight" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#E2E8F0" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  ${bgRect}
  ${buildDumbbellVectorGroup('translate(515, 118) scale(1.10)')}

  <!-- FITNESSDREAMS wordmark with custom vector tall pointed cyan A -->
  <g transform="translate(0, 565)">
    <text x="742" y="0" text-anchor="end" class="fd-condensed" font-size="146" font-weight="600" letter-spacing="2" fill="#00B8FF">FITNESS</text>
    <text x="748" y="0" text-anchor="start" class="fd-condensed" font-size="146" font-weight="800" letter-spacing="2" fill="#FFFFFF">DRE</text>
    <!-- Custom pointed vector A (exact signature peak) -->
    <path d="M927 24 L982 -148 L1037 24 L1009 24 L982 -66 L955 24 Z" fill="#00B8FF"/>
    <text x="1034" y="0" text-anchor="start" class="fd-condensed" font-size="146" font-weight="800" letter-spacing="2" fill="#FFFFFF">MS</text>
  </g>

  <!-- WORK YOUR DREAMS subtitle -->
  <text x="800" y="646" text-anchor="middle" class="fd-condensed" font-size="48" font-weight="600" letter-spacing="20" fill="#CBD5E1">WORK YOUR DREAMS</text>

  <!-- BENIDORM with sleek tapered horizontal side lines -->
  <g transform="translate(0, 738)">
    <polygon points="396,-14 556,-19 556,-11 396,-14" fill="url(#lineLeft)"/>
    <text x="800" y="0" text-anchor="middle" class="fd-condensed" font-size="72" font-weight="800" letter-spacing="22" fill="#00B8FF">BENIDORM</text>
    <polygon points="1044,-19 1204,-14 1044,-11" fill="url(#lineRight)"/>
  </g>
</svg>`;
}

/**
 * Generates an infinite-resolution vector SVG of the COMPACT HORIZONTAL HEADER logo
 * (Dumbbell + Orbital Ring left, FITNESSDREAMS + BENIDORM stacked right).
 */
export function buildNavbarLogoBenidormSvg(options?: { transparent?: boolean }): string {
  const transparent = Boolean(options?.transparent);
  const bgRect = transparent
    ? ''
    : '<rect width="1600" height="520" fill="#06080D"/>';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 520" width="1600" height="520">
  <title>FitnessDreams Benidorm — Logo Oficial Cabecera</title>
  <defs>
    <style>
      .fd-condensed { font-family: 'Barlow Condensed', 'Impact', 'Arial Narrow', 'Helvetica Neue', sans-serif; }
      .fd-sans { font-family: 'Plus Jakarta Sans', 'Montserrat', 'Arial', sans-serif; }
    </style>
  </defs>
  ${bgRect}
  ${buildDumbbellVectorGroup('translate(88, 128) scale(0.86)')}

  <!-- FITNESSDREAMS wordmark -->
  <g transform="translate(580, 272)">
    <text x="0" y="0" text-anchor="start" class="fd-condensed" font-size="162" font-weight="600" letter-spacing="2" fill="#00B8FF">FITNESS</text>
    <text x="412" y="0" text-anchor="start" class="fd-condensed" font-size="162" font-weight="800" letter-spacing="2" fill="#FFFFFF">DRE</text>
    <!-- Custom pointed vector A -->
    <path d="M614 26 L674 -162 L734 26 L704 26 L674 -72 L644 26 Z" fill="#00B8FF"/>
    <text x="730" y="0" text-anchor="start" class="fd-condensed" font-size="162" font-weight="800" letter-spacing="2" fill="#FFFFFF">MS</text>
  </g>

  <!-- BENIDORM aligned cleanly underneath FITNESSDREAMS -->
  <text x="586" y="384" text-anchor="start" class="fd-sans" font-size="92" font-weight="800" letter-spacing="36" fill="#00B8FF">BENIDORM</text>
</svg>`;
}

export function downloadTextBlob(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Fetches an image asset and triggers a high-quality JPG download directly
 * (upscaled cleanly to 2880x1620 JPEG 98% quality if needed, or direct bytes).
 */
export async function downloadHighQualityJpg(imageUrl: string, filename: string): Promise<void> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('No se pudo cargar la imagen'));
      img.src = imageUrl;
    });

    const targetWidth = Math.max(2560, img.naturalWidth || 2560);
    const ratio = (img.naturalHeight || 1440) / (img.naturalWidth || 2560);
    const targetHeight = Math.round(targetWidth * ratio);

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#06080D';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.97)
      );
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        return;
      }
    }
  } catch {
    // Fallback to direct file fetch below
  }

  const res = await fetch(imageUrl);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
