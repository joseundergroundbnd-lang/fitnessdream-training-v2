import * as React from 'react';
import { Film, Play, Plus, Volume2 } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import {
  HINT_H,
  PAPER,
  SPINE,
  layoutFor,
  poseFolder,
  restState,
  stepFolderMotion,
  type FolderLayout,
  type FolderMotion,
} from '../../utils/frostedFolderMath';

export type FolderSheet = {
  id: string;
  /** Portrait fallback image (Toro group exercise photo). */
  image: string;
  /** Optional active 8s Toro Coach MP4 video URL. */
  videoUrl?: string;
  alt?: string;
  /** Machine code or exercise index, e.g. "4SHP01/0". */
  code?: string;
  title: string;
  detail?: string;
  durationSec?: number;
  hasVideo?: boolean;
};

export type FrostedFolderLookbookProps = {
  /** Muscle group title shown on the cover (e.g. "PECHO"). */
  title: string;
  /** Secondary cover line (e.g. "4/4 Vídeos Toro · 8s con audio"). */
  subtitle?: string;
  /** Third cover line (e.g. "Sala Telju · Peso Libre"). */
  line?: string;
  /** Small footer line at bottom-left of cover. */
  footer?: string;
  /** Short liquid-chrome wordmark at bottom-right of cover. */
  wordmark?: string;
  /** Toro Coach cover photo for this muscle group. */
  coverImage: string;
  coverObjectPosition?: string;
  /** Numeric folder index label shown top-right on cover (e.g. "01 / 07"). */
  folderIndex?: string;
  /** Up to 4 exercise sheets inside the folder. */
  sheets: FolderSheet[];
  openLabel?: string;
  closeLabel?: string;
  /** FitnessDreams corporate electric blue tint. */
  tint?: string;
  /** Card stock surface color. */
  paper?: string;
  /** Matte stage color. */
  background?: string;
  /** Controlled open state (optional). */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelectSheet?: (sheet: FolderSheet, index: number) => void;
  onQuickAddSheet?: (sheet: FolderSheet, index: number) => void;
  height?: string;
  className?: string;
};

const NOISE =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>\")";

const CSS =
  ".ffl-root{position:relative;overflow:hidden;width:100%;border-radius:18px;border:1px solid rgba(255,255,255,.09);background:var(--ffl-bg);color:#f1f5f9;font-family:inherit;-webkit-font-smoothing:antialiased;isolation:isolate}" +
  ".ffl-root img{max-width:none}" +
  ".ffl-glow{position:absolute;inset:0;pointer-events:none;background:radial-gradient(54% 48% at 50% 46%,color-mix(in srgb,var(--ffl-tint) 14%,transparent),transparent 74%)}" +
  ".ffl-rig{position:absolute;inset:0;perspective:1900px}" +
  ".ffl-shell{position:absolute;left:0;top:0;perspective:2600px;cursor:pointer;-webkit-tap-highlight-color:transparent;outline:none}" +
  ".ffl-shell:focus-visible .ffl-cover{box-shadow:inset 0 0 0 2px var(--ffl-tint),0 0 24px color-mix(in srgb,var(--ffl-tint) 35%,transparent)}" +
  ".ffl-back{position:absolute;inset:0;z-index:1;border-radius:4px 12px 12px 4px;background:linear-gradient(180deg,color-mix(in srgb,var(--ffl-tint) 24%,#070c16),#09101d 34%,#060911 72%,color-mix(in srgb,var(--ffl-tint) 28%,#060b14));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ffl-tint) 38%,transparent),0 36px 72px -26px rgba(0,0,0,.9)}" +
  ".ffl-tab{position:absolute;z-index:1;left:100%;top:52%;width:3.6%;height:24%;margin-left:-1px;border-radius:0 7px 7px 0;background:linear-gradient(180deg,color-mix(in srgb,var(--ffl-tint) 58%,#081524),color-mix(in srgb,var(--ffl-tint) 30%,#060d18));box-shadow:inset -1px 0 0 color-mix(in srgb,var(--ffl-tint) 70%,#fff)}" +
  ".ffl-paper{position:absolute;z-index:1;border-radius:3px;background:linear-gradient(180deg,#151c29,#0f1520);box-shadow:0 0 0 1px rgba(255,255,255,.07),0 8px 18px -8px rgba(0,0,0,.7)}" +
  ".ffl-ruled:after{content:'';position:absolute;inset:9% 11% 12%;background:repeating-linear-gradient(180deg,transparent 0 3.2%,rgba(0,168,255,.08) 3.2% 3.5%)}" +
  ".ffl-sheet{position:absolute;left:0;top:0;z-index:2}" +
  ".ffl-in{position:absolute;inset:0;display:flex;flex-direction:column;padding:var(--ffl-m);background:var(--ffl-paper);border-radius:10px;border:1px solid rgba(255,255,255,.12);box-shadow:0 14px 28px -12px rgba(0,0,0,.8);transition:transform .34s cubic-bezier(.2,.8,.2,1),box-shadow .34s,border-color .25s}" +
  ".ffl-open .ffl-sheet:hover .ffl-in{transform:translateY(-8px);border-color:color-mix(in srgb,var(--ffl-tint) 55%,transparent);box-shadow:0 26px 46px -14px rgba(0,0,0,.88)}" +
  ".ffl-photo{position:relative;flex:1 1 0;min-height:0;overflow:hidden;border-radius:6px;background:#04060a;border:0;padding:0;width:100%;text-align:left;display:block;cursor:pointer}" +
  ".ffl-photo:focus-visible{outline:2px solid var(--ffl-tint);outline-offset:2px}" +
  ".ffl-photo img,.ffl-photo video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}" +
  ".ffl-cap{flex:none;display:flex;flex-direction:column;gap:3px;padding-top:var(--ffl-m);color:#f8fafc;font-size:var(--ffl-c);line-height:1.2}" +
  ".ffl-cover{position:absolute;z-index:3;top:0;bottom:0;right:0;border-radius:2px 12px 12px 2px;" +
  "background:linear-gradient(90deg,color-mix(in srgb,var(--ffl-tint) 24%,transparent),transparent 10%,transparent 92%,color-mix(in srgb,var(--ffl-tint) 22%,transparent))," +
  "linear-gradient(180deg,rgba(8,22,38,.94),rgba(7,14,26,.95) 22%,rgba(5,9,17,.97) 64%,rgba(6,16,30,.95) 100%);" +
  "-webkit-backdrop-filter:blur(8px) saturate(1.15);backdrop-filter:blur(8px) saturate(1.15);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ffl-tint) 52%,transparent),inset 0 0 42px color-mix(in srgb,var(--ffl-tint) 14%,transparent)}" +
  ".ffl-cover:before{content:'';position:absolute;inset:0;border-radius:inherit;background-image:NOISE_URL;opacity:.09;mix-blend-mode:overlay;pointer-events:none}" +
  ".ffl-sheen{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:4;background:linear-gradient(100deg,transparent 22%,rgba(204,240,255,var(--ffl-fl)) 50%,transparent 78%),radial-gradient(60% 46% at var(--ffl-lx) var(--ffl-ly),rgba(51,193,255,.22),rgba(0,168,255,.05) 48%,transparent 72%)}" +
  ".ffl-face{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:8% 8.5% 5.5% 11.5%;z-index:2;transition:opacity .08s linear}" +
  ".ffl-spine{position:absolute;z-index:4;left:0;top:0;bottom:0;border-radius:4px 0 0 4px;pointer-events:none;background:linear-gradient(90deg,rgba(232,246,255,.88),rgba(130,192,226,.58) 30%,rgba(220,242,255,.7) 35%,rgba(74,142,184,.48) 64%,rgba(196,232,252,.56) 68%,rgba(14,34,54,.6));box-shadow:inset 1px 0 0 rgba(242,250,255,.8),-8px 0 24px -12px rgba(0,168,255,.35)}" +
  ".ffl-pclip{position:absolute;left:5.2%;overflow:visible;pointer-events:none;z-index:5;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}" +
  ".ffl-bclip{position:absolute;z-index:9;left:0;top:0;overflow:visible;pointer-events:none;filter:drop-shadow(0 8px 10px rgba(0,0,0,.65))}" +
  ".ffl-hint{position:absolute;left:0;right:0;margin:0 auto;width:max-content;display:inline-flex;align-items:center;gap:.75em;padding:0 16px;border:1px solid rgba(255,255,255,.12);background:rgba(10,14,22,.82);backdrop-filter:blur(8px);cursor:pointer;color:#e2e8f0;font:inherit;font-size:11px;font-weight:700;line-height:1;letter-spacing:.14em;text-transform:uppercase;border-radius:999px;transition:color .2s,border-color .2s,background-color .2s}" +
  ".ffl-hint:hover{color:#ffffff;border-color:color-mix(in srgb,var(--ffl-tint) 65%,transparent);background:rgba(0,168,255,.14)}" +
  ".ffl-hint:focus-visible{outline:2px solid var(--ffl-tint);outline-offset:2px}" +
  ".ffl-hint i{display:block;width:6px;height:6px;border-radius:50%;background:var(--ffl-tint)}" +
  "@media (prefers-reduced-motion:reduce){.ffl-in,.ffl-hint{transition:none}.ffl-open .ffl-sheet:hover .ffl-in{transform:none}}";

const STYLE = CSS.replace('NOISE_URL', NOISE);

export function FrostedFolderLookbook({
  title,
  subtitle,
  line = 'Sala FitnessDreams Benidorm',
  footer = 'Técnica Toro Coach',
  wordmark = 'TORO',
  coverImage,
  coverObjectPosition = '50% 22%',
  folderIndex,
  sheets,
  openLabel = 'Abrir cuaderno',
  closeLabel = 'Cerrar cuaderno',
  tint = '#00A8FF',
  paper = '#0C111B',
  background = '#06080D',
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  onSelectSheet,
  onQuickAddSheet,
  height = 'clamp(500px, 66svh, 640px)',
  className,
}: FrostedFolderLookbookProps) {
  const list = React.useMemo(() => sheets.slice(0, 4), [sheets]);
  const n = list.length;
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const open = isControlled ? controlledOpen : internalOpen;
  const [L, setL] = React.useState<FolderLayout | null>(null);

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const shellRef = React.useRef<HTMLDivElement | null>(null);
  const coverRef = React.useRef<HTMLDivElement | null>(null);
  const faceRef = React.useRef<HTMLDivElement | null>(null);
  const bclipRef = React.useRef<SVGSVGElement | null>(null);
  const sheetRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const gradRef = React.useRef<SVGLinearGradientElement | null>(null);
  const lightRef = React.useRef<SVGFEDistantLightElement | null>(null);
  const glossRef = React.useRef<SVGRectElement | null>(null);

  const m = React.useRef({
    L: null as FolderLayout | null,
    S: restState(n, open) as FolderMotion,
    open,
    raf: 0,
    last: 0,
    reduced: false,
    mx: 0,
    my: 0,
    tx: 0,
    ty: 0,
    vx: 0,
    vy: 0,
    hover: 0,
    lift: 0,
    vl: 0,
  });

  const paint = React.useCallback(() => {
    const s = m.current;
    const lay = s.L;
    const shell = shellRef.current;
    const cover = coverRef.current;
    if (!lay || !shell || !cover) return;

    const P = poseFolder(lay, s.S, s.lift);
    const amp = 9.5 - 7.2 * (P.angle / 180);

    shell.style.transformOrigin =
      (lay.W / 2 - P.bx).toFixed(1) + 'px ' + (lay.cy - P.by).toFixed(1) + 'px';
    shell.style.transform =
      'translate3d(' +
      P.bx.toFixed(2) +
      'px,' +
      P.by.toFixed(2) +
      'px,0) rotateX(' +
      (-s.ty * amp).toFixed(3) +
      'deg) rotateY(' +
      (s.tx * amp).toFixed(3) +
      'deg)';

    shell.style.setProperty('--ffl-lx', (50 + s.tx * 40).toFixed(1) + '%');
    shell.style.setProperty('--ffl-ly', (38 + s.ty * 34).toFixed(1) + '%');
    shell.style.setProperty('--ffl-fl', P.flash.toFixed(3));
    cover.style.transform = 'rotateY(' + (-P.angle).toFixed(2) + 'deg)';
    if (faceRef.current) faceRef.current.style.opacity = P.front ? '1' : '0';

    for (let i = 0; i < P.prints.length; i++) {
      const el = sheetRefs.current[i];
      if (!el) continue;
      const q = P.prints[i];
      const deep = (1 - Math.max(0, Math.min(1, q.p))) * lay.fw * 0.007 * (1 + i * 0.2);
      el.style.transform =
        'translate3d(' +
        (q.x - lay.pw / 2 - P.bx - s.tx * deep).toFixed(2) +
        'px,' +
        (q.y - lay.ph / 2 - P.by - s.ty * deep).toFixed(2) +
        'px,0) rotate(' +
        q.r.toFixed(3) +
        'deg)';
      el.style.zIndex = P.front ? '2' : '6';
    }

    const bc = bclipRef.current;
    if (bc) {
      bc.style.transform =
        'translate3d(' +
        (P.clip.x - lay.jaw.x - (P.bx - lay.closed.x)).toFixed(2) +
        'px,' +
        (P.clip.y - lay.jaw.y).toFixed(2) +
        'px,0) rotate(' +
        P.clip.r.toFixed(2) +
        'deg)';
    }

    if (gradRef.current) {
      gradRef.current.setAttribute(
        'gradientTransform',
        'rotate(' + (18 + s.tx * 50 + s.ty * 24).toFixed(1) + ' .5 .5)'
      );
    }
    if (lightRef.current) {
      lightRef.current.setAttribute('azimuth', (235 + s.tx * 70).toFixed(1));
    }
    if (glossRef.current) {
      glossRef.current.setAttribute('x', (86 + s.tx * 9).toFixed(1));
    }
  }, []);

  const kick = React.useCallback(() => {
    const s = m.current;
    if (s.raf) return;
    s.last = 0;
    const tick = () => {
      const now = performance.now();
      const dt = s.last ? Math.min(100, now - s.last) : 16;
      s.last = now;
      let still = true;

      if (s.reduced) {
        s.S = restState(s.S.prints.length, s.open);
        s.tx = s.ty = s.vx = s.vy = s.lift = s.vl = 0;
      } else {
        still = stepFolderMotion(s.S, s.open, dt);
        let left = dt / 1000;
        while (left > 1e-6) {
          const h = Math.min(left, 0.008);
          left -= h;
          s.vx += ((s.mx - s.tx) * 70 - s.vx * 11.5) * h;
          s.tx += s.vx * h;
          s.vy += ((s.my - s.ty) * 70 - s.vy * 11.5) * h;
          s.ty += s.vy * h;
          s.vl += ((s.hover - s.lift) * 150 - s.vl * 14) * h;
          s.lift += s.vl * h;
        }
        if (
          Math.abs(s.mx - s.tx) > 0.002 ||
          Math.abs(s.my - s.ty) > 0.002 ||
          Math.abs(s.vx) > 0.01 ||
          Math.abs(s.vy) > 0.01
        ) {
          still = false;
        }
        if (Math.abs(s.hover - s.lift) > 0.003 || Math.abs(s.vl) > 0.01) {
          still = false;
        }
      }

      paint();
      s.raf = still ? 0 : requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  }, [paint]);

  // Sync controlled `open` prop smoothly into spring state
  React.useEffect(() => {
    const s = m.current;
    if (s.open !== open) {
      s.open = open;
      if (open) s.hover = 0;
      kick();
    }
  }, [open, kick]);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    m.current.reduced = mq.matches;
    const onMq = () => {
      m.current.reduced = mq.matches;
      kick();
    };
    mq.addEventListener('change', onMq);

    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      if (r.width < 10 || r.height < 10) return;
      const lay = layoutFor(r.width, r.height, n);
      m.current.L = lay;
      if (m.current.S.prints.length !== n) {
        m.current.S = restState(n, m.current.open);
      }
      setL(lay);
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      mq.removeEventListener('change', onMq);
      cancelAnimationFrame(m.current.raf);
      m.current.raf = 0;
    };
  }, [n, kick]);

  React.useLayoutEffect(() => {
    paint();
  }, [L, paint]);

  const toggle = React.useCallback(
    (next?: boolean) => {
      const s = m.current;
      const to = next === undefined ? !s.open : next;
      if (to === s.open) return;
      s.open = to;
      if (to) s.hover = 0;
      if (!isControlled) setInternalOpen(to);
      if (onOpenChange) onOpenChange(to);
      kick();
    },
    [isControlled, kick, onOpenChange]
  );

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, toggle]);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = m.current;
    if (e.pointerType !== 'mouse' || s.reduced) return;
    const r = e.currentTarget.getBoundingClientRect();
    s.mx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    s.my = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    kick();
  };

  const onPointerLeave = () => {
    const s = m.current;
    s.mx = s.my = 0;
    s.hover = 0;
    kick();
  };

  const onHover = (v: number) => (e: React.PointerEvent) => {
    const s = m.current;
    if (e.pointerType !== 'mouse' || s.reduced) return;
    s.hover = s.open ? 0 : v;
    kick();
  };

  const fw = L ? L.fw : 0;
  const fh = L ? L.fh : 0;
  const pw = L ? L.pw : 0;
  const logoScale = L ? Math.max(0.62, Math.min(0.95, fw / 345)) : 0.8;

  const vars = {
    '--ffl-bg': background,
    '--ffl-tint': tint,
    '--ffl-paper': paper,
    '--ffl-c': (L ? Math.max(10, Math.min(12.5, pw * 0.056)) : 11).toFixed(2) + 'px',
    '--ffl-m': (L ? Math.max(6, Math.round(pw * 0.042)) : 8) + 'px',
    '--ffl-lx': '50%',
    '--ffl-ly': '38%',
    '--ffl-fl': '0',
  } as React.CSSProperties;

  const pcH = fh * 0.16;
  const bcW = L ? L.bcW : 0;

  return (
    <div
      ref={rootRef}
      data-testid="toro-frosted-folder"
      data-open={open ? 'true' : 'false'}
      className={'ffl-root' + (open ? ' ffl-open' : '') + (className ? ' ' + className : '')}
      style={{ ...vars, height, minHeight: height }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <style dangerouslySetInnerHTML={{ __html: STYLE }} />
      <div className="ffl-glow" aria-hidden="true" />
      <div className="ffl-rig" style={{ visibility: L ? 'visible' : 'hidden' }}>
        <div
          ref={shellRef}
          className="ffl-shell"
          role="button"
          tabIndex={0}
          aria-expanded={open}
          aria-label={open ? `Cerrar cuaderno de ${title}` : `Abrir cuaderno de ${title}`}
          style={{ width: fw, height: fh }}
          onClick={() => toggle()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
          onPointerEnter={onHover(1)}
          onPointerLeave={onHover(0)}
        >
          <div className="ffl-back" aria-hidden="true" />
          {L && !L.compact ? <div className="ffl-tab" aria-hidden="true" /> : null}

          {PAPER.map((k, i) => (
            <div
              key={i}
              className={'ffl-paper' + (i === PAPER.length - 1 ? ' ffl-ruled' : '')}
              aria-hidden="true"
              style={{
                left: ((0.5 + k.dx - k.w / 2) * 100).toFixed(2) + '%',
                top: ((0.5 + k.dy - k.h / 2) * 100).toFixed(2) + '%',
                width: (k.w * 100).toFixed(2) + '%',
                height: (k.h * 100).toFixed(2) + '%',
                transform: 'rotate(' + k.r + 'deg)',
              }}
            />
          ))}

          {/* Exercise Video Sheets inside the Notebook */}
          {list.map((sh, i) => (
            <div
              key={sh.id}
              ref={(el) => {
                sheetRefs.current[i] = el;
              }}
              className="ffl-sheet"
              style={{ width: pw, height: L ? L.ph : 0 }}
              role="group"
              aria-label={(sh.code ? sh.code + ': ' : '') + sh.title}
              aria-hidden={!open}
              onClick={(e) => {
                if (m.current.open) e.stopPropagation();
              }}
            >
              <div className="ffl-in">
                <button
                  type="button"
                  disabled={!open}
                  tabIndex={open ? 0 : -1}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (open && onSelectSheet) onSelectSheet(sh, i);
                  }}
                  aria-label={
                    sh.hasVideo
                      ? `Reproducir vídeo de ${sh.title}`
                      : `Ver ficha de ${sh.title}`
                  }
                  className="ffl-photo group"
                >
                  {sh.videoUrl ? (
                    <video
                      src={`${sh.videoUrl}#t=0.45`}
                      muted
                      playsInline
                      preload="metadata"
                      className="transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <img
                      src={sh.image}
                      alt={sh.alt || sh.title}
                      referrerPolicy="no-referrer"
                      decoding="async"
                      draggable={false}
                      style={{ objectPosition: coverObjectPosition }}
                      className="opacity-55 transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}

                  {/* Measured dark scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060910] via-[#060910]/20 to-black/30 pointer-events-none" />

                  {/* Top metadata row */}
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono tabular-nums text-white/90 pointer-events-none">
                    <span className="font-bold text-[#33C1FF]">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    {sh.hasVideo ? (
                      <span className="inline-flex items-center gap-1 text-white/95">
                        <Volume2 className="w-2.5 h-2.5 text-[#33C1FF]" />
                        {sh.durationSec ?? 8}s
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <Film className="w-2.5 h-2.5 text-slate-400" />
                        En rodaje
                      </span>
                    )}
                  </div>

                  {/* Center Play indicator */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    {sh.hasVideo ? (
                      <span className="w-10 h-10 rounded-full bg-[#060910]/80 group-hover:bg-[#00A8FF] border border-white/25 group-hover:border-[#00A8FF] text-white group-hover:text-[#04070D] backdrop-blur-md flex items-center justify-center transition-colors shadow-lg">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-200 bg-[#060910]/75 px-2.5 py-1 rounded-md border border-white/15">
                        Próximo vídeo
                      </span>
                    )}
                  </div>
                </button>

                {/* Caption + Action Strip */}
                <div className="ffl-cap">
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span className="font-mono text-[10px] font-bold text-[#33C1FF] truncate">
                      {sh.code ?? `EJ-0${i + 1}`}
                    </span>
                    {onQuickAddSheet && open ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickAddSheet(sh, i);
                        }}
                        aria-label={`Añadir ${sh.title} a mi entreno`}
                        title="Añadir a mi entreno"
                        className="w-6 h-6 rounded-md bg-white/8 hover:bg-[#00A8FF] text-[#33C1FF] hover:text-[#04070D] inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={!open}
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (open && onSelectSheet) onSelectSheet(sh, i);
                    }}
                    className="text-left font-bold text-white hover:text-[#33C1FF] transition-colors line-clamp-2 cursor-pointer"
                  >
                    {sh.title}
                  </button>
                  {sh.detail ? (
                    <span className="text-[10px] text-slate-400 truncate">{sh.detail}</span>
                  ) : null}
                </div>
              </div>
            </div>
          ))}

          {/* Frosted Translucent Front Cover */}
          <div
            ref={coverRef}
            className="ffl-cover"
            style={{ left: SPINE * 100 + '%', transformOrigin: '0 50%' }}
          >
            <div className="ffl-sheen" aria-hidden="true" />
            <div ref={faceRef} className="ffl-face">
              {/* Top Zone: Official FitnessDreams Benidorm Logo */}
              <div className="flex items-start justify-between gap-2">
                <div
                  style={{
                    transform: `scale(${logoScale.toFixed(3)})`,
                    transformOrigin: 'left top',
                  }}
                >
                  <BrandLogo variant="navbar" size={30} />
                </div>
                {folderIndex ? (
                  <span className="font-mono text-[10px] font-bold tabular-nums tracking-[0.14em] text-[#33C1FF]/90 shrink-0 pt-0.5">
                    {folderIndex}
                  </span>
                ) : null}
              </div>

              {/* Center Hero Frame: Toro Coach Performing This Muscle Group's Exercise */}
              <div className="relative flex-1 my-3 min-h-0 rounded-lg overflow-hidden border border-[#00A8FF]/30 bg-[#04070D] shadow-[inset_0_0_24px_rgba(0,0,0,0.65)]">
                <img
                  src={coverImage}
                  alt={`Toro Coach FitnessDreams · ${title}`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  style={{ objectPosition: coverObjectPosition }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050912] via-[#050912]/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-2.5 left-3 right-3">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#33C1FF] truncate">
                    {line}
                  </p>
                  <h3 className="text-lg sm:text-xl font-black uppercase tracking-[0.1em] text-white leading-tight truncate mt-0.5">
                    {title}
                  </h3>
                  {subtitle ? (
                    <p className="text-[10px] text-slate-300 truncate mt-0.5">{subtitle}</p>
                  ) : null}
                </div>
              </div>

              {/* Bottom Footer: Caption + Liquid-Chrome Wordmark */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <p className="m-0 text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-300/90 whitespace-nowrap">
                  {footer}
                </p>
                {wordmark ? (
                  <svg
                    className="w-[40%] max-w-[110px] h-auto shrink-0 overflow-visible"
                    viewBox="0 0 240 68"
                    role="img"
                    aria-label={wordmark}
                  >
                    <defs>
                      <linearGradient id={uid + 'c'} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#ffffff" />
                        <stop offset=".42" stopColor="#8bd8ff" />
                        <stop offset=".56" stopColor="#eefaff" />
                        <stop offset="1" stopColor="#00A8FF" />
                      </linearGradient>
                      <filter
                        id={uid + 'f'}
                        x="-8%"
                        y="-30%"
                        width="116%"
                        height="160%"
                        colorInterpolationFilters="sRGB"
                      >
                        <feTurbulence
                          type="fractalNoise"
                          baseFrequency="0.016 0.03"
                          numOctaves="2"
                          seed="4"
                          result="n"
                        />
                        <feDisplacementMap
                          in="SourceGraphic"
                          in2="n"
                          scale="14"
                          xChannelSelector="R"
                          yChannelSelector="G"
                          result="d"
                        />
                        <feGaussianBlur in="d" stdDeviation="1.1" result="b" />
                        <feColorMatrix
                          in="b"
                          type="matrix"
                          values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -6"
                          result="goo"
                        />
                        <feGaussianBlur in="goo" stdDeviation="1.2" result="h" />
                        <feSpecularLighting
                          in="h"
                          surfaceScale="3.5"
                          specularConstant="1.25"
                          specularExponent="18"
                          lightingColor="#ffffff"
                          result="s"
                        >
                          <feDistantLight ref={lightRef} azimuth="235" elevation="44" />
                        </feSpecularLighting>
                        <feComposite in="s" in2="goo" operator="in" result="sp" />
                        <feComposite
                          in="goo"
                          in2="sp"
                          operator="arithmetic"
                          k1="0"
                          k2="0.82"
                          k3="0.68"
                          k4="0"
                        />
                      </filter>
                    </defs>
                    <text
                      x="120"
                      y="49"
                      textAnchor="middle"
                      textLength="210"
                      lengthAdjust="spacingAndGlyphs"
                      fontFamily="'Arial Black','Helvetica Neue',Impact,system-ui,sans-serif"
                      fontWeight="900"
                      fontStyle="italic"
                      fontSize="48"
                      fill="none"
                      stroke={'url(#' + uid + 'c)'}
                      strokeWidth="4.2"
                      strokeLinejoin="round"
                      filter={'url(#' + uid + 'f)'}
                    >
                      {wordmark}
                    </text>
                  </svg>
                ) : null}
              </div>

              {/* Chrome Paperclip */}
              <svg
                className="ffl-pclip"
                viewBox="0 0 24 94"
                width={pcH * (24 / 94)}
                height={pcH}
                style={{ top: -pcH * 0.13 }}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    ref={gradRef}
                    id={uid + 'p'}
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="0"
                    gradientTransform="rotate(18 .5 .5)"
                  >
                    <stop offset="0" stopColor="#7fa2b8" />
                    <stop offset=".3" stopColor="#f0f9ff" />
                    <stop offset=".5" stopColor="#5d7f96" />
                    <stop offset=".72" stopColor="#d8f2ff" />
                    <stop offset="1" stopColor="#4c6b80" />
                  </linearGradient>
                </defs>
                <path
                  d="M9 26V72a4.5 4.5 0 0 0 9 0V12a8 8 0 0 0-16 0V80a10 10 0 0 0 20 0V30"
                  fill="none"
                  stroke={'url(#' + uid + 'p)'}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>

          {/* Brushed Metallic Spine */}
          <div className="ffl-spine" style={{ width: SPINE * 100 + '%' }} aria-hidden="true" />

          {/* Obsidian Steel Binder Clip */}
          <svg
            ref={bclipRef}
            className="ffl-bclip"
            viewBox="0 0 120 64"
            width={bcW}
            height={bcW * (64 / 120)}
            style={{
              marginLeft: fw - bcW * (104 / 120),
              marginTop: fh * 0.415 - bcW * (32 / 120),
              transformOrigin: '80% 50%',
            }}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={uid + 'w'} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#eef8ff" />
                <stop offset=".5" stopColor="#7993a6" />
                <stop offset="1" stopColor="#cfe7f5" />
              </linearGradient>
              <linearGradient id={uid + 'b'} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#1e2736" />
                <stop offset=".35" stopColor="#090d14" />
                <stop offset="1" stopColor="#151d2b" />
              </linearGradient>
              <linearGradient id={uid + 'g'} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#33C1FF" stopOpacity="0" />
                <stop offset=".5" stopColor="#e0f6ff" stopOpacity=".55" />
                <stop offset="1" stopColor="#33C1FF" stopOpacity="0" />
              </linearGradient>
              <clipPath id={uid + 'k'}>
                <path d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z" />
              </clipPath>
            </defs>
            <path
              d="M80 15C60 19 46 27 31 23.5a9 9 0 1 0 0 17C46 37 60 45 80 49"
              fill="none"
              stroke={'url(#' + uid + 'w)'}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z"
              fill={'url(#' + uid + 'b)'}
            />
            <g clipPath={'url(#' + uid + 'k)'}>
              <rect ref={glossRef} x="86" y="5" width="9" height="54" fill={'url(#' + uid + 'g)'} />
            </g>
            <path d="M76 5v54" stroke="#00A8FF" strokeOpacity="0.45" strokeWidth="1.4" />
          </svg>
        </div>
      </div>

      <button
        type="button"
        className="ffl-hint"
        style={{ bottom: L ? L.vp : 16, height: HINT_H }}
        aria-expanded={open}
        onClick={() => toggle()}
      >
        <i aria-hidden="true" />
        {open ? closeLabel : openLabel}
      </button>
    </div>
  );
}

export default FrostedFolderLookbook;
