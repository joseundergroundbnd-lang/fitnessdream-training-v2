export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Progress of x through [a, b], eased in and out. */
export function seg(x: number, a: number, b: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** One exact step of a critically damped spring: no overshoot, reversible mid-flight. */
export function springStep(
  x: number,
  v: number,
  target: number,
  omega: number,
  dt: number,
): [number, number] {
  const d = x - target;
  const c = v + omega * d;
  const e = Math.exp(-omega * dt);
  return [target + (d + c * dt) * e, (c - omega * (d + c * dt)) * e];
}

/** Offset, in slide widths, of slide j from the carousel position s on a ring of n slides. */
export function ringOffset(j: number, s: number, n: number): number {
  const k = j + n * Math.round((s - j) / n);
  return k - s;
}

/** Leading curve: reaches its end before p does (power 2 or 3). */
export const lead = (p: number, k: number): number => 1 - Math.pow(1 - clamp01(p), k);

/** Clip insets for a box (top y, height h) split at the frame edge fb: [light ink bottom inset, dark ink top inset]. */
export function inkCut(y: number, h: number, fb: number): [number, number] {
  const cut = Math.min(Math.max(fb - y, 0), h);
  return [h - cut, cut];
}

/**
 * Resolves a horizontal swipe or trackpad scroll delta into a carousel step (-1, 0, or +1).
 * For pointer swipe (dx = endX - startX), swiping left (negative dx) moves forward (+1).
 * For wheel scroll (deltaX > 0 scrolling right), positive deltaX moves forward (+1).
 */
export function resolveHorizontalGestureStep(
  dx: number,
  dy: number,
  mode: 'swipe' | 'wheel',
): -1 | 0 | 1 {
  const threshold = mode === 'swipe' ? 40 : 20;
  if (Math.abs(dx) < threshold) return 0;
  if (Math.abs(dx) <= Math.abs(dy) * 1.15) return 0;
  if (mode === 'swipe') {
    return dx < 0 ? 1 : -1;
  }
  return dx > 0 ? 1 : -1;
}
