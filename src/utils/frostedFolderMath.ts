export const ASPECT = 0.75;
export const SPINE = 0.07;
export const HINT_H = 30;
export const PRINT_RATIO = 1.36;

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Blank divider pages that remain inside the folder behind the exercise prints. */
export const PAPER = [
  { dx: 0.05, dy: -0.04, w: 0.9, h: 0.955, r: -1.6 },
  { dx: 0.062, dy: 0.004, w: 0.94, h: 0.93, r: 1.1 },
  { dx: 0.055, dy: 0.036, w: 0.86, h: 0.96, r: -0.5 },
] as const;

/** Resting sideways offset and slight natural tilt of each print stacked inside the closed folder. */
export const STACK = [
  { dx: -0.02, r: -2.2 },
  { dx: 0.025, r: 1.4 },
  { dx: -0.01, r: -0.8 },
  { dx: 0.015, r: 0.6 },
] as const;

export const SPREAD_R = [-2.6, 1.4, -1.3, 2.4] as const;

export interface CardTarget {
  x: number;
  y: number;
  r: number;
}

export interface FolderLayout {
  W: number;
  H: number;
  compact: boolean;
  g: number;
  vp: number;
  cy: number;
  fw: number;
  fh: number;
  closed: { x: number; y: number };
  pw: number;
  ph: number;
  gap: number;
  cards: CardTarget[];
  n: number;
  bcW: number;
  jaw: { x: number; y: number };
  rest: { x: number; y: number; r: number };
  via: { x: number; y: number };
}

export interface FolderMotion {
  cover: number;
  vc: number;
  clip: number;
  vk: number;
  prints: number[];
  vp: number[];
}

export interface FolderPose {
  bx: number;
  by: number;
  angle: number;
  front: boolean;
  flash: number;
  clip: { x: number; y: number; r: number };
  prints: { x: number; y: number; r: number; p: number }[];
}

export function layoutFor(W: number, H: number, n: number): FolderLayout {
  const compact = W < 700;
  const g = compact ? 14 : W < 1100 ? 32 : 48;
  const vp = compact ? 16 : 24;
  const cy = (H - vp - HINT_H) / 2;
  const areaH = cy * 2 - vp * 2;

  const fh = Math.max(
    140,
    Math.round(
      compact
        ? Math.min(areaH / 1.16, (W - g * 2) / 1.12 / ASPECT)
        : Math.min(areaH / 1.18, H * 0.72, (W / 2 - g) / 1.23 / ASPECT)
    )
  );
  const fw = Math.round(fh * ASPECT);
  const closed = { x: W / 2 - fw / 2, y: cy - fh / 2 };

  const cols = compact ? 2 : Math.max(1, n);
  const rows = Math.ceil(Math.max(1, n) / cols);
  const gap = Math.max(12, Math.round(fw * 0.055));
  const turn = Math.sin(((compact ? 1.5 : 2.6) * Math.PI) / 180) * (PRINT_RATIO / 2);

  const pw = Math.floor(
    Math.min(
      (W - g * 2 - gap * (cols - 1)) / (cols + turn * 2),
      fw * 0.74,
      compact ? (fh * 1.14 - gap * (rows - 1)) / rows / PRINT_RATIO : fw
    )
  );
  const ph = Math.round(pw * PRINT_RATIO);

  const cards: CardTarget[] = [];
  for (let i = 0; i < n; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const inRow = Math.min(cols, n - r * cols);
    cards.push({
      x: W / 2 + (c - (inRow - 1) / 2) * (pw + gap),
      y: cy + (r - (rows - 1) / 2) * (ph + gap),
      r: compact ? SPREAD_R[i % 4] * 0.45 : SPREAD_R[i % 4],
    });
  }

  const bcW = fw * (compact ? 0.24 : 0.26);
  const jaw = { x: closed.x + fw - (bcW * 8) / 120, y: closed.y + fh * 0.415 };
  const hintTop = H - vp - HINT_H;
  const rest = compact
    ? { x: W / 2 + fw * 0.3, y: closed.y + fh + (hintTop - closed.y - fh) * 0.52, r: -16 }
    : { x: jaw.x + fw * 0.43 + bcW * 0.92, y: closed.y + fh * 0.96, r: 18 };
  const via = compact
    ? { x: jaw.x + bcW * 0.55, y: jaw.y + (rest.y - jaw.y) * 0.35 }
    : { x: jaw.x + (rest.x - jaw.x) * 0.85, y: jaw.y };

  return { W, H, compact, g, vp, cy, fw, fh, closed, pw, ph, gap, cards, n, bcW, jaw, rest, via };
}

export function restState(n: number, open: boolean): FolderMotion {
  const v = open ? 1 : 0;
  return {
    cover: v,
    vc: 0,
    clip: v,
    vk: 0,
    prints: Array.from({ length: n }, () => v),
    vp: Array.from({ length: n }, () => 0),
  };
}

/**
 * Advances the spring simulation by `ms`.
 * Opening order: binder clip slides off -> cover swings open 180° -> exercise prints slide out.
 * Closing order: prints slide home -> cover swings shut -> binder clip clamps back on.
 * Returns `true` when all springs are settled at rest.
 */
export function stepFolderMotion(S: FolderMotion, open: boolean, ms: number): boolean {
  const n = S.prints.length;
  let left = Math.min(ms, 100) / 1000;

  while (left > 1e-6) {
    const dt = Math.min(left, 0.008);
    left -= dt;

    const clipTo = open || S.cover > 0.02 ? 1 : 0;
    S.vk += ((clipTo - S.clip) * 190 - S.vk * 24) * dt;
    S.clip += S.vk * dt;

    let home = true;
    for (let i = 0; i < n; i++) {
      if (S.prints[i] > 0.06) home = false;
    }

    const coverTo = open
      ? S.clip > 0.28 || S.cover > 0.001
        ? 1.07
        : -0.07
      : home
        ? -0.07
        : 1.07;

    S.vc += ((coverTo - S.cover) * 44 - S.vc * 7.8) * dt;
    S.cover += S.vc * dt;

    if (S.cover > 1) {
      S.cover = 1;
      S.vc = S.vc > 0.3 ? -S.vc * 0.28 : 0;
    } else if (S.cover < 0) {
      S.cover = 0;
      S.vc = S.vc < -0.3 ? -S.vc * 0.22 : 0;
    }

    for (let i = 0; i < n; i++) {
      const p = S.prints[i];
      const to = open
        ? (S.cover > 0.45 && (i === n - 1 || S.prints[i + 1] > 0.14)) || p > 0.02
          ? 1
          : 0
        : i === 0 || S.prints[i - 1] < 0.85 || p < 0.98
          ? 0
          : 1;
      S.vp[i] += ((to - p) * 155 - S.vp[i] * 20) * dt;
      S.prints[i] = p + S.vp[i] * dt;
    }
  }

  const goal = open ? 1 : 0;
  let still =
    Math.abs(S.clip - goal) < 0.002 &&
    Math.abs(S.vk) < 0.02 &&
    S.cover === goal &&
    S.vc === 0;

  for (let i = 0; i < n; i++) {
    if (Math.abs(S.prints[i] - goal) > 0.002 || Math.abs(S.vp[i]) > 0.02) {
      still = false;
    }
  }

  if (still) {
    S.clip = goal;
    S.vk = 0;
    for (let i = 0; i < n; i++) {
      S.prints[i] = goal;
      S.vp[i] = 0;
    }
  }

  return still;
}

export function poseFolder(L: FolderLayout, S: FolderMotion, lift: number): FolderPose {
  const angle = clamp01(S.cover) * 180;
  const cos = Math.cos((angle * Math.PI) / 180);
  const leftEdge = L.compact ? 0 : Math.min(0, SPINE * L.fw + (1 - SPINE) * L.fw * cos);
  const bx = L.W / 2 - (leftEdge + L.fw) / 2;
  const by = L.closed.y;

  const prints = [];
  for (let i = 0; i < L.n; i++) {
    const k = STACK[i % 4];
    const p = S.prints[i];
    const pc = clamp01(p);
    const hx = bx + L.fw * (0.535 + k.dx);
    const hy =
      by +
      L.fh * (0.04 + i * 0.012) +
      L.ph / 2 -
      lift * (1 - clamp01(S.cover * 6)) * (0.06 + 0.012 * i) * L.fh;
    const c = L.cards[i];
    const swing = Math.max(-5, Math.min(5, S.vp[i] * 1.5)) * (c.x < hx ? 1 : -1);
    prints.push({
      x: hx + (c.x - hx) * p,
      y: hy + (c.y - hy) * p,
      r: k.r + (c.r - k.r) * p + swing * Math.sin(pc * Math.PI),
      p,
    });
  }

  const u = Math.max(0, Math.min(1.02, S.clip));
  const jx = (1 - u) * (1 - u) * L.jaw.x + 2 * (1 - u) * u * L.via.x + u * u * L.rest.x;
  const jy = (1 - u) * (1 - u) * L.jaw.y + 2 * (1 - u) * u * L.via.y + u * u * L.rest.y;

  return {
    bx,
    by,
    angle,
    front: angle < 90,
    flash: Math.sin((angle * Math.PI) / 180) * 0.22,
    clip: { x: jx, y: jy, r: L.rest.r * u },
    prints,
  };
}
