import React, {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { ArrowRight, ArrowUp, Info } from 'lucide-react';
import {
  computeNiceAxisMax,
  fillBarOffsetPct,
  type CorbelBarPoint,
  type CorbelDonutPart,
} from '../../utils/corbelAnalytics';

/* =========================================================================
   FitnessDreams Corporate Corbel Analytics Kit
   Built with FitnessDreams corporate palette:
   - Obsidian Base: #06080D / #0D121B / #131B28
   - Electric Cyan: #00A8FF / #33C1FF / #0284C7
   - Trophy Gold:   #FBBF24
   - Vitality Mint: #34D399
   - Typography:    Space Grotesk (metrics/headings) + Plus Jakarta Sans (UI)
   ========================================================================= */

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];

export type CorporateTileTone = 'cyan' | 'ice' | 'gold' | 'emerald';

const CORBEL_FD_CSS = `
.fd-cb {
  --fd-bg: #06080D;
  --fd-surface: #0D121B;
  --fd-surface-2: #131B28;
  --fd-well: rgba(255, 255, 255, 0.06);
  --fd-line: rgba(255, 255, 255, 0.09);
  --fd-line-2: rgba(255, 255, 255, 0.16);
  --fd-text: #F8FAFC;
  --fd-muted: #94A3B8;
  --fd-faint: #64748B;
  --fd-primary: #00A8FF;
  --fd-primary-2: #33C1FF;
  --fd-primary-deep: #0284C7;
  --fd-c1: #00A8FF;
  --fd-c2: #7DD3FC;
  --fd-c3: #34D399;
  --fd-c4: #FBBF24;
  --fd-c5: #F472B6;
  --fd-hatch: rgba(0, 168, 255, 0.28);
  --fd-hatch-bg: rgba(0, 168, 255, 0.07);
  --fd-heat-0: #0B121C;
  --fd-heat-1: #0D2942;
  --fd-heat-2: #0B4A78;
  --fd-heat-3: #007EC7;
  --fd-heat-4: #33C1FF;
  font-family: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  color: var(--fd-text);
}
.fd-cb-display {
  font-family: 'Space Grotesk', ui-sans-serif, system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
}
.fd-cb-pane {
  position: relative;
  min-width: 0;
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(19, 27, 40, 0.84) 0%, rgba(13, 18, 27, 0.96) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 22px 44px -28px rgba(0, 0, 0, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.09);
}
.fd-cb-vault {
  position: relative;
  min-width: 0;
  border-radius: 20px;
  background:
    radial-gradient(120% 115% at 92% 0%, rgba(0, 168, 255, 0.24), transparent 58%),
    linear-gradient(155deg, #0D1E32 0%, #080E18 65%, #060910 100%);
  box-shadow: inset 0 1px 0 rgba(51, 193, 255, 0.22), 0 24px 48px -28px rgba(0, 0, 0, 0.9);
  border: 1px solid rgba(0, 168, 255, 0.34);
}
.fd-cb-tile {
  position: relative;
  min-width: 0;
  border-radius: 20px;
  transition: border-color 0.22s ease, box-shadow 0.22s ease;
}
.fd-cb-tile-cyan {
  background: linear-gradient(150deg, rgba(0, 168, 255, 0.20) 0%, rgba(13, 24, 39, 0.94) 68%);
  border: 1px solid rgba(0, 168, 255, 0.38);
  --tile-accent: #33C1FF;
  --tile-muted-bar: rgba(51, 193, 255, 0.35);
}
.fd-cb-tile-ice {
  background: linear-gradient(150deg, rgba(125, 211, 252, 0.13) 0%, rgba(13, 20, 32, 0.95) 68%);
  border: 1px solid rgba(125, 211, 252, 0.28);
  --tile-accent: #7DD3FC;
  --tile-muted-bar: rgba(125, 211, 252, 0.32);
}
.fd-cb-tile-gold {
  background: linear-gradient(150deg, rgba(251, 191, 36, 0.15) 0%, rgba(22, 19, 13, 0.94) 68%);
  border: 1px solid rgba(251, 191, 36, 0.34);
  --tile-accent: #FBBF24;
  --tile-muted-bar: rgba(251, 191, 36, 0.32);
}
.fd-cb-tile-emerald {
  background: linear-gradient(150deg, rgba(52, 211, 153, 0.14) 0%, rgba(10, 24, 21, 0.94) 68%);
  border: 1px solid rgba(52, 211, 153, 0.30);
  --tile-accent: #34D399;
  --tile-muted-bar: rgba(52, 211, 153, 0.32);
}
.fd-cb-hatch {
  background:
    repeating-linear-gradient(-45deg, var(--fd-hatch) 0 2px, transparent 2px 7px),
    var(--fd-hatch-bg);
}
.fd-cb-hatch-fc {
  border: 1.5px dashed rgba(51, 193, 255, 0.55);
  background: repeating-linear-gradient(-45deg, rgba(51, 193, 255, 0.16) 0 2px, transparent 2px 7px);
}
.fd-cb-lens {
  background: linear-gradient(180deg, #5FD1FF 0%, #00A8FF 48%, #0270B2 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.48), 0 0 22px -4px rgba(0, 168, 255, 0.55);
}
.fd-cb-lens.is-fc {
  background:
    repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.24) 0 2px, transparent 2px 7px),
    linear-gradient(180deg, #5FD1FF 0%, #00A8FF 100%);
}
.fd-cb-tip {
  background: #F8FAFC;
  color: #06080D;
  box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(0, 168, 255, 0.35);
}
.fd-cb-ping::after {
  content: '';
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  opacity: 0;
  animation: fd-cb-ping 2.1s cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
}
@keyframes fd-cb-ping {
  0% { transform: scale(0.4); opacity: 0.9; }
  80%, 100% { transform: scale(1.65); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .fd-cb-ping::after { animation: none; }
}
`;

export function CorbelAnalyticsShell({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <div className={`fd-cb ${className}`}>
        <style>{CORBEL_FD_CSS}</style>
        {children}
      </div>
    </MotionConfig>
  );
}

/** Smooth animated count-up figure. */
export function CorbelCount({
  value,
  format,
  duration = 1.05,
  delay = 0,
  className,
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    const safeVal = Number.isFinite(value) ? value : 0;
    if (reduce) {
      mv.set(safeVal);
      return;
    }
    const ctrl = animate(mv, safeVal, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => ctrl.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}

/** Rolling odometer counter for live occupancy or loyalty points. */
export function CorbelOdometer({ value, className = '' }: { value: number; className?: string }) {
  const s = Math.max(0, Math.round(value)).toLocaleString('es-ES');
  return (
    <span
      className={`fd-cb-display inline-flex h-[1.3em] overflow-hidden leading-[1.3] ${className}`}
      aria-hidden="true"
    >
      {[...s].map((ch, i) =>
        /\d/.test(ch) ? (
          <span
            key={s.length - i}
            className="inline-block h-[1.3em] w-[0.62em] overflow-hidden text-center"
          >
            <motion.span
              className="flex flex-col"
              initial={false}
              animate={{ y: `${-Number(ch) * 1.3}em` }}
              transition={{ duration: 0.85, ease: EXPO }}
            >
              {'0123456789'.split('').map((d) => (
                <span key={d} className="h-[1.3em]">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        ) : (
          <span key={`sep-${s.length - i}`}>{ch}</span>
        )
      )}
    </span>
  );
}

/** Animated segmented control with gliding corporate cyan pill. */
export function CorbelSegmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
}) {
  const idx = Math.max(
    0,
    items.findIndex((x) => x.id === value)
  );
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length;
    const next = items[nextIdx];
    if (!next) return;
    onChange(next.id);
    const btn = e.currentTarget.querySelectorAll('button')[nextIdx];
    btn?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKey}
      className="relative inline-grid auto-cols-fr grid-flow-col rounded-xl bg-[#06080D] border border-white/10 p-1"
    >
      <span
        className="pointer-events-none absolute inset-y-1 left-1"
        style={{ width: `calc((100% - 8px) / ${items.length})` }}
        aria-hidden="true"
      >
        <motion.span
          className="block h-full rounded-lg bg-[#00A8FF] shadow-[0_0_18px_rgba(0,168,255,0.42)]"
          initial={false}
          animate={{ x: `${idx * 100}%` }}
          transition={{ duration: 0.45, ease: EXPO }}
        />
      </span>
      {items.map((it) => {
        const active = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] inline-flex items-center justify-center whitespace-nowrap rounded-lg font-bold transition-colors cursor-pointer ${
              small ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-xs'
            } ${active ? 'text-[#04070D]' : 'text-slate-400 hover:text-white'}`}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

export function CorbelDelta({
  value,
  suffix = '%',
}: {
  value: number;
  suffix?: '%' | ' pt';
}) {
  const down = value < 0;
  const formatted =
    suffix === ' pt'
      ? `${Math.abs(value).toFixed(0)} pt`
      : `${Math.abs(value * 100).toFixed(1)}%`;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${
        down ? 'text-rose-300' : 'text-emerald-300'
      }`}
    >
      <ArrowUp
        className={`w-3 h-3 ${down ? 'rotate-180' : ''}`}
        strokeWidth={2.5}
        aria-hidden="true"
      />
      <span>{formatted}</span>
    </span>
  );
}

function CorbelInfoHint({ text }: { text: string }) {
  return (
    <span
      className="inline-flex items-center justify-center text-slate-400 hover:text-[#33C1FF] transition-colors"
      tabIndex={0}
      role="note"
      aria-label={text}
      title={text}
    >
      <Info className="w-3.5 h-3.5" aria-hidden="true" />
    </span>
  );
}

/** Micro-visuals inside KPI tiles */
export function CorbelMiniBars({ values, delay = 0.25 }: { values: number[]; delay?: number }) {
  const max = Math.max(1, ...values);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {values.map((v, i) => (
        <span
          key={i}
          className="relative w-[12px] overflow-hidden rounded-[5px] bg-white/[0.08]"
        >
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{
              background:
                i === values.length - 1
                  ? 'var(--tile-accent, #33C1FF)'
                  : 'var(--tile-muted-bar, rgba(51,193,255,0.35))',
            }}
            initial={{ y: '100%' }}
            animate={{ y: `${fillBarOffsetPct(v * 0.92, max)}%` }}
            transition={{ duration: 0.95, ease: EXPO, delay: delay + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  );
}

export function CorbelSparkline({
  points,
  delay = 0.25,
}: {
  points: number[];
  delay?: number;
}) {
  const id = useId().replace(/:/g, '');
  const safePts = points.length >= 2 ? points : [1, Math.max(1, points[0] ?? 1)];
  const lo = Math.min(...safePts) * 0.85;
  const hi = Math.max(lo + 1, ...safePts);
  const xy = safePts.map(
    (v, i) => [4 + i * (76 / Math.max(1, safePts.length - 1)), 34 - ((v - lo) / (hi - lo)) * 28] as const
  );
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const end = xy[xy.length - 1] ?? [80, 20];
  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible">
      <defs>
        <linearGradient id={`${id}-spark`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--tile-accent, #7DD3FC)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--tile-accent, #7DD3FC)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path
        d={`${line} L80 40 L4 40 Z`}
        fill={`url(#${id}-spark)`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, delay: delay + 0.45 }}
      />
      <motion.path
        d={line}
        fill="none"
        stroke="var(--tile-accent, #7DD3FC)"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.15, ease: IN_OUT, delay }}
      />
      <motion.circle
        cx={end[0]}
        cy={end[1]}
        r={3.2}
        fill="#0D121B"
        stroke="var(--tile-accent, #7DD3FC)"
        strokeWidth={2.2}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.45, ease: CALM, delay: delay + 1.0 }}
      />
    </svg>
  );
}

export function CorbelMiniRing({ share, delay = 0.25 }: { share: number; delay?: number }) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(share) ? share : 0));
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="rgba(255,255,255,0.1)" />
        <motion.circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={5}
          stroke="var(--tile-accent, #FBBF24)"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ duration: 1.25, ease: IN_OUT, delay }}
        />
      </svg>
      <b className="fd-cb-display absolute inset-0 grid place-items-center text-[11px] font-bold text-white">
        <CorbelCount value={clamped * 100} format={(n) => `${Math.round(n)}%`} duration={1.15} delay={delay} />
      </b>
    </span>
  );
}

export function CorbelEqualiser({ values, delay = 0.25 }: { values: number[]; delay?: number }) {
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {values.map((v, i) => (
        <span
          key={i}
          className="relative w-[5px] overflow-hidden rounded-[3px] bg-white/[0.08]"
        >
          <motion.span
            className="absolute inset-0 rounded-[3px]"
            style={{
              background:
                i === values.length - 1
                  ? 'var(--tile-accent, #34D399)'
                  : 'var(--tile-muted-bar, rgba(52,211,153,0.34))',
            }}
            initial={{ y: '100%' }}
            animate={{ y: `${fillBarOffsetPct(v, 1)}%` }}
            transition={{ duration: 0.85, ease: EXPO, delay: delay + i * 0.035 }}
          />
        </span>
      ))}
    </span>
  );
}

/** Corporate KPI Tile with animated count-up, delta, micro-chart & optional action link. */
export function CorbelKpiTile({
  index,
  tone,
  label,
  tip,
  value,
  format,
  delta,
  deltaLabel = 'vs periodo ant.',
  actionLabel,
  onAction,
  visual,
}: {
  index: number;
  tone: CorporateTileTone;
  label: string;
  tip: string;
  value: number;
  format: (n: number) => string;
  delta?: number;
  deltaLabel?: string;
  actionLabel?: string;
  onAction?: () => void;
  visual: ReactNode;
}) {
  return (
    <motion.article
      className={`fd-cb-tile fd-cb-tile-${tone} grid min-w-0 gap-3 px-4 pb-3.5 pt-4 sm:px-5 sm:pb-4 sm:pt-[18px]`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: CALM, delay: 0.08 + index * 0.06 }}
      whileHover={{ y: -3, transition: { duration: 0.35, ease: CALM } }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 truncate">
          <span className="truncate">{label}</span>
          <CorbelInfoHint text={tip} />
        </h3>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <p className="fd-cb-display whitespace-nowrap text-2xl sm:text-[27px] font-bold leading-none tracking-tight text-white">
            <CorbelCount value={value} format={format} duration={1.15} delay={0.18} />
          </p>
          <p className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-400">
            {typeof delta === 'number' && <CorbelDelta value={delta} />}
            <span className="truncate">{deltaLabel}</span>
          </p>
        </div>
        <div className="hidden sm:flex h-11 w-[84px] shrink-0 items-end justify-end" aria-hidden="true">
          {visual}
        </div>
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex w-full items-center justify-between gap-1.5 border-t border-dashed border-white/15 pt-2.5 text-left text-xs font-semibold text-slate-200 hover:text-[#33C1FF] transition-colors cursor-pointer"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      )}
    </motion.article>
  );
}

/** 31-tick Semi-Circular Radial Score Gauge (Corbel signature card in FitnessDreams Midnight-Cyan). */
const TICKS = 31;
const GAUGE_ARC = 'M30 125 A90 90 0 0 1 210 125';
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104;
  const r2 = i % 5 === 0 ? 113 : 109;
  return {
    x1: 120 + r1 * Math.cos(a),
    y1: 125 - r1 * Math.sin(a),
    x2: 120 + r2 * Math.cos(a),
    y2: 125 - r2 * Math.sin(a),
  };
});

export function CorbelScoreGauge({
  title,
  tip,
  score,
  delta,
  headline,
  detail,
  actionLabel,
  onAction,
}: {
  title: string;
  tip: string;
  score: number;
  delta: number;
  headline: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const id = useId().replace(/:/g, '');
  const reduce = useReducedMotion();
  const v = useMotionValue(0);
  const first = useRef(true);

  useEffect(() => {
    const clamped = Math.max(0, Math.min(100, score));
    if (reduce) {
      v.set(clamped);
      return;
    }
    const ctrl = animate(v, clamped, {
      duration: 1.45,
      delay: first.current ? 0.25 : 0,
      ease: IN_OUT,
    });
    first.current = false;
    return () => ctrl.stop();
  }, [score, reduce, v]);

  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => String(Math.round(x)));
  const [lit, setLit] = useState(-1);

  useMotionValueEvent(v, 'change', (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((prev) => (prev === n ? prev : n));
  });

  return (
    <motion.section
      aria-label={title}
      className="fd-cb-vault flex flex-col justify-between p-5"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EXPO, delay: 0.12 }}
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <h3 className="fd-cb-display text-[15px] font-bold text-white flex items-center gap-1.5">
          {title}
          <CorbelInfoHint text={tip} />
        </h3>
      </header>

      <div className="relative mx-auto w-full max-w-[275px]">
        <svg
          viewBox="0 0 240 136"
          className="block h-auto w-full overflow-visible"
          role="img"
          aria-label={`${title}: ${score} de 100`}
        >
          <defs>
            <linearGradient id={`${id}-gauge`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="55%" stopColor="#00A8FF" />
              <stop offset="100%" stopColor="#FBBF24" />
            </linearGradient>
          </defs>
          <g>
            {TICK_LINES.map((t, i) => (
              <line
                key={i}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke="#33C1FF"
                strokeWidth={2}
                strokeLinecap="round"
                style={{ opacity: i <= lit ? 0.9 : 0.16, transition: 'opacity .25s' }}
              />
            ))}
          </g>
          <path
            d={GAUGE_ARC}
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth={16}
            strokeLinecap="round"
          />
          <motion.path
            d={GAUGE_ARC}
            fill="none"
            stroke={`url(#${id}-gauge)`}
            strokeWidth={16}
            strokeLinecap="round"
            style={{ pathLength: len }}
          />
          <motion.circle
            r={10}
            cx={kx}
            cy={ky}
            fill="#08111D"
            stroke="#33C1FF"
            strokeWidth={3}
          />
          <motion.circle r={4} cx={kx} cy={ky} fill="#33C1FF" />
        </svg>

        <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
          <p className="flex items-center gap-2">
            <motion.b className="fd-cb-display text-[36px] font-bold leading-none tracking-tight text-white">
              {txt}
            </motion.b>
            {delta !== 0 && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                  delta < 0 ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                <ArrowUp
                  className={`w-3 h-3 ${delta < 0 ? 'rotate-180' : ''}`}
                  strokeWidth={2.5}
                />
                {delta > 0 ? '+' : '−'}
                {Math.abs(delta)}
              </span>
            )}
          </p>
          <small className="text-[11px] font-medium text-slate-400">de 100 puntos</small>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={headline}
          className="mt-4 space-y-1"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4, transition: { duration: 0.18 } }}
          transition={{ duration: 0.4, ease: CALM }}
        >
          <h4 className="fd-cb-display text-sm font-bold text-white">{headline}</h4>
          <p className="text-xs text-slate-300 leading-relaxed">{detail}</p>
        </motion.div>
      </AnimatePresence>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 self-start text-xs font-bold text-[#33C1FF] hover:text-white transition-colors cursor-pointer"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </motion.section>
  );
}

/** Interactive Bar Chart with Gliding Travelling Lens, Dashed Average Line & Riding Tooltip. */
export function CorbelLensBarChart({
  title,
  subtitle,
  tip,
  points,
  formatValue,
  formatAxis,
  primaryMetricLabel,
  toggle,
}: {
  title: string;
  subtitle: string;
  tip: string;
  points: CorbelBarPoint[];
  formatValue: (v: number) => string;
  formatAxis?: (v: number) => string;
  primaryMetricLabel: string;
  toggle?: ReactNode;
}) {
  const safePoints = points.length > 0 ? points : [{ id: 'empty', label: '-', fullLabel: 'Sin datos', value: 0 }];
  const defaultIdx = Math.max(
    0,
    safePoints.reduce((best, p, i) => (p.value >= (safePoints[best]?.value ?? 0) ? i : best), 0)
  );
  const [pinned, setPinned] = useState(defaultIdx);
  const [shown, setShown] = useState(defaultIdx);
  const [capKey, setCapKey] = useState(0);
  const [entered, setEntered] = useState(false);
  const plotRef = useRef<HTMLDivElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const btnsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const [plotHeight, setPlotHeight] = useState(224);
  const reduce = useReducedMotion();

  useEffect(() => {
    const nextIdx = Math.min(safePoints.length - 1, defaultIdx);
    setPinned(nextIdx);
    setShown(nextIdx);
  }, [safePoints.length, defaultIdx]);

  useEffect(() => {
    const t = window.setTimeout(() => setEntered(true), reduce ? 0 : 900);
    return () => window.clearTimeout(t);
  }, [reduce]);

  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.height > 0) setPlotHeight(entry.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const max = computeNiceAxisMax(safePoints.map((p) => p.value), 10);
  const activePoint = safePoints[Math.min(shown, safePoints.length - 1)] ?? safePoints[0];
  const nonZero = safePoints.filter((p) => !p.isForecast);
  const avg =
    nonZero.length > 0
      ? nonZero.reduce((sum, p) => sum + p.value, 0) / nonZero.length
      : 0;

  const barTop = (plotHeight * fillBarOffsetPct(activePoint.value, max)) / 100;
  const tipY = Math.max(-8, barTop - 92);
  const colCount = safePoints.length;

  const nearest = (clientX: number) => {
    const rect = colsRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return shown;
    return Math.max(0, Math.min(colCount - 1, Math.floor(((clientX - rect.left) / rect.width) * colCount)));
  };

  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const next =
      e.key === 'ArrowRight'
        ? i + 1
        : e.key === 'ArrowLeft'
          ? i - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? colCount - 1
              : -1;
    if (next < 0 || next >= colCount) return;
    e.preventDefault();
    setPinned(next);
    setShown(next);
    btnsRef.current[next]?.focus();
  };

  const glide = entered ? { duration: 0.48, ease: EXPO } : { duration: 0.65, ease: EXPO, delay: 0.35 };
  const axisFormatter = formatAxis ?? formatValue;

  return (
    <motion.section
      aria-label={title}
      className="fd-cb-pane p-5"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EXPO, delay: 0.16 }}
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="fd-cb-display text-[15px] font-bold text-white flex items-center gap-1.5">
            <span>{title}</span>
            <CorbelInfoHint text={tip} />
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 truncate">{subtitle}</p>
        </div>
        {toggle ? <div className="shrink-0">{toggle}</div> : null}
      </header>

      <div className="relative pt-8 pb-7">
        <div ref={plotRef} className="relative h-[220px] sm:h-[234px]">
          {/* Horizontal Dashed Axis Lines */}
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="relative h-0 pl-11 sm:pl-12">
                <motion.i
                  className="block origin-left border-t border-dashed border-white/12"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.9, ease: EXPO, delay: 0.25 + i * 0.05 }}
                />
                <span className="absolute left-0 -top-2 w-10 text-right text-[10.5px] font-mono text-slate-500">
                  {axisFormatter(Math.round(max * (1 - i / 4)))}
                </span>
              </div>
            ))}
          </div>

          {/* Dashed Average Line */}
          {avg > 0 && (
            <motion.div
              className="pointer-events-none absolute left-11 sm:left-12 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-amber-400/70"
              initial={{ opacity: 0, y: plotHeight }}
              animate={{ opacity: 1, y: plotHeight * (1 - Math.min(1, avg / max)) }}
              transition={{ duration: 0.85, ease: EXPO, delay: entered ? 0.1 : 0.6 }}
              aria-hidden="true"
            >
              <span className="absolute -top-[19px] right-0 rounded bg-[#16140D] border border-amber-400/40 px-1.5 py-px text-[10px] font-bold text-amber-300">
                media {formatValue(Math.round(avg))}
              </span>
            </motion.div>
          )}

          {/* Columns + Gliding Lens + Riding Tooltip */}
          <div
            ref={colsRef}
            role="group"
            aria-label={`${title}. Usa las flechas o pasa el cursor por cada barra.`}
            className="absolute inset-y-0 left-11 sm:left-12 right-0 grid"
            style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse') {
                const idx = nearest(e.clientX);
                if (idx !== shown) setShown(idx);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') setShown(pinned);
            }}
            onClick={(e) => {
              const idx = nearest(e.clientX);
              setPinned(idx);
              setShown(idx);
              setCapKey((k) => k + 1);
            }}
          >
            {/* Gliding Cyan Lens Bar */}
            <motion.div
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
              style={{ width: `calc(100% / ${colCount})` }}
              initial={{ x: '0%', opacity: 0 }}
              animate={{ x: `${Math.min(shown, colCount - 1) * 100}%`, opacity: 1 }}
              transition={{ x: glide, opacity: { duration: 0.3, delay: entered ? 0 : 0.55 } }}
              aria-hidden="true"
            >
              <span className="relative h-full w-[min(30px,68%)] overflow-hidden rounded-full">
                <motion.span
                  className={`fd-cb-lens absolute inset-0 rounded-full ${
                    activePoint.isForecast ? 'is-fc' : ''
                  }`}
                  initial={{ y: '100%' }}
                  animate={{ y: `${fillBarOffsetPct(activePoint.value, max)}%` }}
                  transition={entered ? { duration: 0.45, ease: EXPO } : { duration: 0.75, ease: EXPO, delay: 0.55 }}
                >
                  <motion.span
                    key={capKey}
                    className="absolute left-1/2 top-[7px] -ml-[4.5px] h-[9px] w-[9px] rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,0.32)]"
                    initial={{ scale: capKey ? 1.7 : 1 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.45, ease: CALM }}
                  />
                </motion.span>
              </span>
            </motion.div>

            {/* Hatched Interactive Bars */}
            {safePoints.map((pt, i) => (
              <button
                key={pt.id}
                ref={(el) => {
                  btnsRef.current[i] = el;
                }}
                type="button"
                tabIndex={i === pinned ? 0 : -1}
                aria-label={`${pt.fullLabel}: ${formatValue(pt.value)}`}
                onFocus={() => setShown(i)}
                onBlur={() => setShown(pinned)}
                onKeyDown={onKey(i)}
                className="group relative flex h-full justify-center rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-[#33C1FF]"
              >
                <span className="relative h-full w-[min(30px,68%)] overflow-hidden rounded-full">
                  <motion.span
                    className={`absolute inset-0 rounded-full ${
                      pt.isForecast ? 'fd-cb-hatch-fc' : 'fd-cb-hatch'
                    }`}
                    initial={{ y: '100%' }}
                    animate={{ y: `${fillBarOffsetPct(pt.value, max)}%` }}
                    transition={{
                      duration: entered ? 0.6 : 0.95,
                      ease: EXPO,
                      delay: (entered ? 0.04 : 0.25) + i * 0.03,
                    }}
                  />
                </span>
                <span
                  className={`absolute -bottom-[24px] text-[10.5px] font-mono transition-colors ${
                    i === shown ? 'font-bold text-[#33C1FF]' : 'text-slate-500'
                  }`}
                >
                  {pt.label}
                </span>
              </button>
            ))}

            {/* Riding Floating Tooltip */}
            <motion.div
              className="pointer-events-none absolute left-0 top-0 z-[3]"
              style={{ width: `calc(100% / ${colCount})` }}
              initial={{ x: '0%', y: tipY, opacity: 0, scale: 0.92 }}
              animate={{ x: `${Math.min(shown, colCount - 1) * 100}%`, y: tipY, opacity: 1, scale: 1 }}
              transition={{
                x: glide,
                y: glide,
                opacity: { duration: 0.35, delay: entered ? 0 : 0.75 },
                scale: { duration: 0.4, ease: CALM, delay: entered ? 0 : 0.75 },
              }}
              aria-hidden="true"
            >
              <motion.div
                className="fd-cb-tip absolute left-1/2 top-0 min-w-[158px] rounded-xl px-3 py-2 text-[11.5px]"
                initial={false}
                animate={{
                  x: `-${12 + (Math.min(shown, colCount - 1) / Math.max(1, colCount - 1)) * 76}%`,
                }}
                transition={glide}
              >
                <p className="mb-1 flex items-center justify-between gap-2 font-bold text-[#06080D]">
                  <span className="truncate">{activePoint.fullLabel}</span>
                  {activePoint.isForecast && (
                    <span className="text-[10px] font-bold text-[#0284C7]">Prev.</span>
                  )}
                </p>
                <dl className="m-0 grid gap-0.5 text-[11px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-600">{primaryMetricLabel}</dt>
                    <dd className="m-0 font-bold font-mono text-[#06080D]">
                      {formatValue(activePoint.value)}
                    </dd>
                  </div>
                  {activePoint.secondaryLabel && activePoint.secondaryValue !== undefined && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-600">{activePoint.secondaryLabel}</dt>
                      <dd className="m-0 font-bold font-mono text-[#0284C7]">
                        {activePoint.secondaryValue}
                        {activePoint.secondaryLabel.toLowerCase().includes('ocup') ? '%' : ''}
                      </dd>
                    </div>
                  )}
                </dl>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}

/** Animated 4x7 Staggered Corporate Heatmap with Hover Tooltip. */
export function CorbelHeatmap({
  title,
  tip,
  rows,
  shortRows,
  cols,
  matrix,
  unitLabel,
  scopeKey,
}: {
  title: string;
  tip: string;
  rows: string[];
  shortRows: string[];
  cols: string[];
  matrix: number[][];
  unitLabel: string;
  scopeKey: string;
}) {
  const maxVal = Math.max(1, ...matrix.flat());
  const level = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.min(4, Math.ceil((v / maxVal) * 4))));
  const [hot, setHot] = useState<{ r: number; c: number; x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const showCell = (r: number, c: number, el: HTMLElement) => {
    const cardRect = cardRef.current?.getBoundingClientRect();
    const cellRect = el.getBoundingClientRect();
    if (!cardRect) return;
    setHot({
      r,
      c,
      x: cellRect.left - cardRect.left + cellRect.width / 2,
      y: cellRect.top - cardRect.top,
    });
  };

  return (
    <motion.section
      ref={cardRef}
      aria-label={title}
      className="fd-cb-pane relative p-5"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EXPO, delay: 0.2 }}
    >
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="fd-cb-display text-[15px] font-bold text-white flex items-center gap-1.5">
          <span>{title}</span>
          <CorbelInfoHint text={tip} />
        </h3>
        <div className="flex items-center gap-1 text-[10.5px] font-mono text-slate-400" aria-hidden="true">
          <span className="mr-1">Bajo</span>
          {[0, 1, 2, 3, 4].map((lv) => (
            <i
              key={lv}
              className="h-3.5 w-3.5 rounded-[4px] border border-white/10"
              style={{ background: `var(--fd-heat-${lv})` }}
            />
          ))}
          <span className="ml-1">Pico</span>
        </div>
      </header>

      <div
        className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] md:grid-cols-[96px_repeat(7,minmax(0,1fr))] items-center gap-1.5"
        onPointerLeave={() => setHot(null)}
      >
        <span />
        {cols.map((col) => (
          <span key={col} className="text-center text-[11px] font-mono text-slate-400">
            {col}
          </span>
        ))}
        {matrix.map((rowVals, r) => (
          <div key={rows[r] ?? r} className="contents">
            <span className="whitespace-nowrap text-[11px] font-mono text-slate-400">
              <span className="hidden md:inline">{rows[r]}</span>
              <span className="md:hidden">{shortRows[r] ?? rows[r]}</span>
            </span>
            {rowVals.map((val, c) => {
              const isHot = hot?.r === r && hot?.c === c;
              return (
                <span
                  key={`${r}-${c}`}
                  className="h-7 md:h-8"
                  onPointerEnter={(e) => showCell(r, c, e.currentTarget)}
                >
                  <motion.i
                    key={`${scopeKey}-${r}-${c}`}
                    className="block h-full rounded-[8px] border border-white/[0.06]"
                    style={{
                      background: `var(--fd-heat-${level(val)})`,
                      boxShadow: isHot ? '0 0 0 2px #06080D, 0 0 0 3.5px #33C1FF' : undefined,
                      transition: 'background-color .3s, box-shadow .18s',
                    }}
                    initial={{ scale: 0.55, opacity: 0.35 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      duration: 0.45,
                      ease: CALM,
                      delay: 0.08 + (r * 7 + c) * 0.015,
                    }}
                  />
                </span>
              );
            })}
          </div>
        ))}
      </div>

      <AnimatePresence>
        {hot && (
          <motion.div
            className="fd-cb-tip pointer-events-none absolute left-0 top-0 z-[5] grid gap-0.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11.5px]"
            initial={{ opacity: 0, scale: 0.94, x: hot.x, y: hot.y - 46 }}
            animate={{ opacity: 1, scale: 1, x: hot.x, y: hot.y - 46 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.22, ease: CALM }}
            style={{ translateX: '-50%' }}
            aria-hidden="true"
          >
            <b className="font-bold font-mono text-[#06080D]">
              {matrix[hot.r]?.[hot.c] ?? 0} {unitLabel}
            </b>
            <span className="text-[10.5px] text-slate-600">
              {cols[hot.c]} · {rows[hot.r]}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

/** Interactive Segmented Corporate Donut Chart. */
const DONUT_GAP = 1.6;
const DONUT_COLORS = ['#00A8FF', '#34D399', '#FBBF24', '#7DD3FC'];

export function CorbelDonut({
  title,
  subtitle,
  tip,
  total,
  delta,
  unitLabel,
  parts,
}: {
  title: string;
  subtitle: string;
  tip: string;
  total: number;
  delta: number;
  unitLabel: string;
  parts: CorbelDonutPart[];
}) {
  const [focus, setFocus] = useState(-1);
  const safeTotal = Math.max(1, total);
  let acc = 0;
  const segs = parts.map((p) => {
    const seg = { start: acc, len: (p.value / safeTotal) * 100 };
    acc += seg.len;
    return seg;
  });
  const biggestIdx = parts.reduce(
    (best, p, i) => (p.value > (parts[best]?.value ?? 0) ? i : best),
    0
  );
  const activeIdx = focus < 0 ? biggestIdx : Math.min(focus, parts.length - 1);
  const activePart = parts[activeIdx];

  return (
    <motion.section
      aria-label={title}
      className="fd-cb-pane p-5"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EXPO, delay: 0.24 }}
    >
      <header className="mb-3.5">
        <h3 className="fd-cb-display text-[15px] font-bold text-white flex items-center gap-1.5">
          <span>{title}</span>
          <CorbelInfoHint text={tip} />
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_168px] items-center gap-4">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <p className="fd-cb-display text-2xl font-bold text-white leading-none">
              <CorbelCount value={total} format={(n) => Math.round(n).toLocaleString('es-ES')} />
            </p>
            <span className="text-xs font-mono text-slate-400">{unitLabel}</span>
            <CorbelDelta value={delta} />
          </div>

          <ul className="mt-3.5 grid list-none gap-1 p-0">
            {parts.map((part, i) => {
              const color = part.colorVar ?? DONUT_COLORS[i % DONUT_COLORS.length];
              const isSelected = focus === i;
              const pctVal = Math.round((part.value / safeTotal) * 100);
              return (
                <li key={part.label}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onPointerEnter={() => setFocus(i)}
                    onPointerLeave={() => setFocus(-1)}
                    onClick={() => setFocus((prev) => (prev === i ? -1 : i))}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-all cursor-pointer hover:bg-white/[0.06] ${
                      focus >= 0 && focus !== i ? 'opacity-40' : ''
                    }`}
                  >
                    <i
                      className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                      style={{ background: color }}
                    />
                    <span className="flex-1 truncate text-xs text-slate-300">{part.label}</span>
                    <b className="font-mono text-xs font-bold text-white">
                      {part.value.toLocaleString('es-ES')}
                    </b>
                    <span className="font-mono text-[10.5px] text-slate-400 w-8 text-right">
                      {pctVal}%
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative mx-auto aspect-square w-[158px] sm:w-[166px]">
          <svg
            viewBox="0 0 160 160"
            className="block h-full w-full overflow-visible"
            role="img"
            aria-label={`Gráfico circular de ${title}`}
          >
            <circle
              cx="80"
              cy="80"
              r="62"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth={16}
            />
            {segs.map((s, i) => {
              const color = parts[i]?.colorVar ?? DONUT_COLORS[i % DONUT_COLORS.length];
              return (
                <motion.circle
                  key={parts[i]?.label ?? i}
                  cx="80"
                  cy="80"
                  r="62"
                  fill="none"
                  strokeWidth={16}
                  stroke={color}
                  strokeLinecap="round"
                  className="cursor-pointer"
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  onClick={() => setFocus((prev) => (prev === i ? -1 : i))}
                  initial={{ pathLength: 0, rotate: -90 }}
                  animate={{
                    pathLength: Math.max(0.01, (s.len - DONUT_GAP) / 100),
                    rotate: -90 + (s.start + DONUT_GAP / 2) * 3.6,
                    opacity: focus < 0 || focus === i ? 1 : 0.3,
                    scale: focus === i ? 1.05 : 1,
                  }}
                  transition={{
                    pathLength: { duration: 0.95, ease: IN_OUT, delay: 0.25 + i * 0.12 },
                    rotate: { duration: 0.95, ease: IN_OUT, delay: 0.25 + i * 0.12 },
                    default: { duration: 0.35, ease: CALM },
                  }}
                  style={{ originX: '50%', originY: '50%' }}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center px-5">
            <b className="fd-cb-display text-2xl font-bold leading-none text-white">
              <CorbelCount
                value={activePart ? (activePart.value / safeTotal) * 100 : 0}
                format={(n) => `${Math.round(n)}%`}
                duration={0.55}
              />
            </b>
            <small className="mx-auto max-w-[92px] text-[10px] font-medium text-slate-400 truncate mt-1">
              {activePart?.label}
            </small>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
