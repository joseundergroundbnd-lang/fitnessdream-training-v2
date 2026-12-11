import React, { useId } from 'react';
import { MotionConfig, motion } from 'motion/react';

export type LiquidGlassTone = 'cyan' | 'gold' | 'crimson';

export interface LiquidGlassNavItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
  toneOverride?: LiquidGlassTone;
}

interface ToneTokens {
  shellTint: string;
  shellGlow: string;
  dropletBg: string;
  dropletBorder: string;
  dropletShadow: string;
  activeText: string;
  activeIconGlow: string;
  badgeBg: string;
  badgeText: string;
  focusRing: string;
}

const TONE_TOKENS: Record<LiquidGlassTone, ToneTokens> = {
  cyan: {
    shellTint:
      'linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(16,28,46,0.62) 38%, rgba(6,10,18,0.74) 100%)',
    shellGlow:
      '0 18px 44px -10px rgba(0,0,0,0.78), 0 6px 22px -6px rgba(0,168,255,0.24), inset 0 1px 0.5px rgba(255,255,255,0.34), inset 0 -1px 1px rgba(0,0,0,0.48), inset 0 0 18px rgba(0,168,255,0.08)',
    dropletBg:
      'linear-gradient(180deg, rgba(125,211,252,0.34) 0%, rgba(0,168,255,0.26) 52%, rgba(2,132,199,0.22) 100%)',
    dropletBorder: 'rgba(125,211,252,0.58)',
    dropletShadow:
      'inset 0 1px 1px rgba(255,255,255,0.62), inset 0 -1px 2px rgba(0,168,255,0.28), 0 6px 18px -4px rgba(0,168,255,0.48)',
    activeText: 'text-[#E0F7FF]',
    activeIconGlow: 'text-[#38BDF8] drop-shadow-[0_0_8px_rgba(56,189,248,0.85)]',
    badgeBg: 'bg-[#00A8FF]/30 border-[#38BDF8]/50',
    badgeText: 'text-[#E0F7FF]',
    focusRing: 'focus-visible:outline-[#38BDF8]',
  },
  gold: {
    shellTint:
      'linear-gradient(180deg, rgba(255,255,255,0.15) 0%, rgba(30,24,14,0.64) 38%, rgba(8,10,16,0.78) 100%)',
    shellGlow:
      '0 18px 44px -10px rgba(0,0,0,0.8), 0 6px 22px -6px rgba(251,191,36,0.2), inset 0 1px 0.5px rgba(255,255,255,0.32), inset 0 -1px 1px rgba(0,0,0,0.5), inset 0 0 18px rgba(251,191,36,0.08)',
    dropletBg:
      'linear-gradient(180deg, rgba(254,240,138,0.34) 0%, rgba(251,191,36,0.26) 52%, rgba(217,119,6,0.22) 100%)',
    dropletBorder: 'rgba(253,224,71,0.58)',
    dropletShadow:
      'inset 0 1px 1px rgba(255,255,255,0.62), inset 0 -1px 2px rgba(251,191,36,0.28), 0 6px 18px -4px rgba(251,191,36,0.44)',
    activeText: 'text-[#FEF9C3]',
    activeIconGlow: 'text-[#FCD34D] drop-shadow-[0_0_8px_rgba(251,191,36,0.85)]',
    badgeBg: 'bg-amber-400/25 border-amber-300/50',
    badgeText: 'text-amber-100',
    focusRing: 'focus-visible:outline-amber-300',
  },
  crimson: {
    shellTint:
      'linear-gradient(180deg, rgba(255,255,255,0.15) 0%, rgba(32,14,18,0.64) 38%, rgba(8,10,16,0.78) 100%)',
    shellGlow:
      '0 18px 44px -10px rgba(0,0,0,0.8), 0 6px 22px -6px rgba(239,68,68,0.22), inset 0 1px 0.5px rgba(255,255,255,0.32), inset 0 -1px 1px rgba(0,0,0,0.5), inset 0 0 18px rgba(239,68,68,0.08)',
    dropletBg:
      'linear-gradient(180deg, rgba(254,202,202,0.32) 0%, rgba(239,68,68,0.28) 52%, rgba(185,28,28,0.22) 100%)',
    dropletBorder: 'rgba(252,165,165,0.55)',
    dropletShadow:
      'inset 0 1px 1px rgba(255,255,255,0.58), inset 0 -1px 2px rgba(239,68,68,0.3), 0 6px 18px -4px rgba(239,68,68,0.46)',
    activeText: 'text-[#FFE4E6]',
    activeIconGlow: 'text-[#FB7185] drop-shadow-[0_0_8px_rgba(248,113,113,0.85)]',
    badgeBg: 'bg-rose-500/30 border-rose-300/50',
    badgeText: 'text-rose-100',
    focusRing: 'focus-visible:outline-rose-400',
  },
};

const ELASTIC_SPRING = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 29,
  mass: 0.82,
};

/**
 * Floating iOS 26 Liquid Glass Bottom Tab Bar for Mobile / Tablet PWAs.
 * Detached from bottom and side edges, respects safe-area-inset-bottom,
 * renders luminous glass bevels, specular top highlight, and elastic active droplet.
 */
export function LiquidGlassBottomTabBar<T extends string>({
  items,
  activeId,
  onSelect,
  tone = 'cyan',
  ariaLabel,
  className = '',
  scrollable = false,
}: {
  items: LiquidGlassNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  tone?: LiquidGlassTone;
  ariaLabel: string;
  className?: string;
  scrollable?: boolean;
}) {
  const layoutGroupId = useId();
  const shellTokens = TONE_TOKENS[tone];

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none px-3 sm:px-5 ${className}`}
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        }}
      >
        <nav
          aria-label={ariaLabel}
          className="pointer-events-auto relative mx-auto max-w-[440px] rounded-full border border-white/25 backdrop-blur-2xl backdrop-saturate-[180%] p-1.5"
          style={{
            background: shellTokens.shellTint,
            boxShadow: shellTokens.shellGlow,
          }}
        >
          {/* Specular top glass glint line */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/55 to-transparent"
          />

          <div
            className={
              scrollable
                ? 'flex items-center gap-1 overflow-x-auto no-scrollbar snap-x snap-mandatory rounded-full px-0.5 pr-4'
                : 'grid items-center gap-0.5'
            }
            style={
              scrollable
                ? {
                    WebkitMaskImage:
                      'linear-gradient(to right, black 0%, black 88%, transparent 100%)',
                    maskImage:
                      'linear-gradient(to right, black 0%, black 88%, transparent 100%)',
                  }
                : { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }
            }
          >
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = activeId === item.id;
              const itemTokens = TONE_TOKENS[item.toneOverride ?? tone];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[50px] rounded-full px-2 py-1.5 transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 ${itemTokens.focusRing} ${
                    scrollable ? 'shrink-0 min-w-[74px] snap-center' : 'min-w-0'
                  } ${isActive ? itemTokens.activeText : 'text-slate-200/80 hover:text-white'}`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`lg-bottom-pill-${layoutGroupId}`}
                      transition={ELASTIC_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border"
                      style={{
                        background: itemTokens.dropletBg,
                        borderColor: itemTokens.dropletBorder,
                        boxShadow: itemTokens.dropletShadow,
                      }}
                    >
                      <span className="pointer-events-none absolute inset-x-2.5 top-[1px] h-[44%] rounded-full bg-gradient-to-b from-white/35 to-transparent" />
                    </motion.span>
                  )}

                  <span className="relative z-10 flex items-center justify-center">
                    <motion.span
                      animate={isActive ? { scale: 1.1, y: -0.5 } : { scale: 1, y: 0 }}
                      transition={ELASTIC_SPRING}
                      className="inline-flex"
                    >
                      <Icon
                        className={`w-[20px] h-[20px] transition-[color,filter] duration-200 ${
                          isActive ? itemTokens.activeIconGlow : 'text-slate-200/85'
                        }`}
                      />
                    </motion.span>
                    {item.badge !== undefined && item.badge !== 0 && item.badge !== '' && (
                      <span
                        className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full border text-[9px] font-mono font-bold leading-none flex items-center justify-center ${
                          isActive
                            ? `${itemTokens.badgeBg} ${itemTokens.badgeText}`
                            : 'bg-rose-500/85 border-rose-200/50 text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </span>

                  <span
                    className={`relative z-10 text-[10px] leading-tight tracking-tight truncate max-w-full transition-all ${
                      isActive ? 'font-bold' : 'font-medium text-slate-300/90'
                    }`}
                  >
                    {item.shortLabel ?? item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </MotionConfig>
  );
}

/**
 * Floating / Inline iOS 26 Liquid Glass Dock & Tab Strip for Desktop Navbars and App Botoneras.
 * Keeps exact gym icons, labels, badges, and corporate FitnessDreams colors with refractive glass depth.
 */
export function LiquidGlassDockBar<T extends string>({
  items,
  activeId,
  onSelect,
  tone = 'cyan',
  ariaLabel,
  role = 'tablist',
  variant = 'dock',
  wrap = false,
  className = '',
}: {
  items: LiquidGlassNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  tone?: LiquidGlassTone;
  ariaLabel: string;
  role?: 'tablist' | 'navigation';
  variant?: 'header' | 'dock';
  wrap?: boolean;
  className?: string;
}) {
  const layoutGroupId = useId();
  const shellTokens = TONE_TOKENS[tone];
  const isHeader = variant === 'header';

  const containerClasses = isHeader
    ? 'relative inline-flex items-center gap-1 rounded-full border border-white/25 backdrop-blur-2xl backdrop-saturate-[180%] p-1'
    : `relative ${
        wrap ? 'flex flex-wrap' : 'inline-flex flex-wrap'
      } items-center gap-1.5 rounded-3xl border border-white/25 backdrop-blur-2xl backdrop-saturate-[180%] p-1.5`;

  const innerContent = (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
      />
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeId === item.id;
        const itemTokens = TONE_TOKENS[item.toneOverride ?? tone];
        const radiusClass = isHeader ? 'rounded-full' : 'rounded-2xl';
        return (
          <button
            key={item.id}
            type="button"
            role={role === 'tablist' ? 'tab' : undefined}
            aria-selected={role === 'tablist' ? isActive : undefined}
            aria-current={role === 'navigation' && isActive ? 'page' : undefined}
            onClick={() => onSelect(item.id)}
            className={`relative inline-flex items-center justify-center gap-1.5 ${
              isHeader ? 'min-h-[38px] px-3.5 py-1.5 text-xs' : 'min-h-[42px] px-3.5 py-2 text-xs'
            } ${radiusClass} font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 ${itemTokens.focusRing} ${
              isActive ? `${itemTokens.activeText} font-bold` : 'text-slate-200/85 hover:text-white'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`lg-dock-pill-${layoutGroupId}`}
                transition={ELASTIC_SPRING}
                aria-hidden="true"
                className={`absolute inset-0 ${radiusClass} border`}
                style={{
                  background: itemTokens.dropletBg,
                  borderColor: itemTokens.dropletBorder,
                  boxShadow: itemTokens.dropletShadow,
                }}
              >
                <span
                  className={`pointer-events-none absolute inset-x-2.5 top-[1px] h-[44%] ${radiusClass} bg-gradient-to-b from-white/35 to-transparent`}
                />
              </motion.span>
            )}

            <Icon
              className={`relative z-10 ${isHeader ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 transition-[color,filter,transform] duration-200 ${
                isActive ? `${itemTokens.activeIconGlow} scale-105` : 'text-slate-300/85'
              }`}
            />
            <span className="relative z-10">{item.label}</span>
            {item.badge !== undefined && item.badge !== 0 && item.badge !== '' && (
              <span
                className={`relative z-10 px-1.5 py-0.5 rounded-full border text-[10px] font-mono font-bold tabular-nums leading-none ${
                  isActive
                    ? `${itemTokens.badgeBg} ${itemTokens.badgeText}`
                    : 'bg-white/10 border-white/20 text-slate-200'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </>
  );

  if (role === 'navigation') {
    return (
      <MotionConfig reducedMotion="user">
        <nav
          aria-label={ariaLabel}
          className={`${containerClasses} ${className}`}
          style={{
            background: shellTokens.shellTint,
            boxShadow: shellTokens.shellGlow,
          }}
        >
          {innerContent}
        </nav>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`${containerClasses} ${className}`}
        style={{
          background: shellTokens.shellTint,
          boxShadow: shellTokens.shellGlow,
        }}
      >
        {innerContent}
      </div>
    </MotionConfig>
  );
}
