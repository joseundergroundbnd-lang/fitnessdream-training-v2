import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  clamp01,
  inkCut,
  lead,
  lerp,
  resolveHorizontalGestureStep,
  ringOffset,
  seg,
  springStep,
} from '../../utils/morphCardMotion';

export { clamp01, inkCut, lead, lerp, ringOffset, seg, springStep };

export interface ReadingStat {
  value: string;
  label: string;
  /** Shown only on the dark face (the light face keeps three stats beside the button). */
  restOnly?: boolean;
}

export interface ReadingScene {
  id?: string;
  src: string;
  alt: string;
  caption?: string;
  objectPosition?: string;
  /** Optional per-scene overrides so swiping/scrolling updates the entire card context. */
  title?: string;
  author?: string;
  synopsis?: string;
  resumeLabel?: string;
  stats?: ReadingStat[];
}

export interface ReadingMorphCardProps {
  title?: string;
  author?: string;
  synopsis?: string;
  stats?: ReadingStat[];
  /** The first scene is the cover visual; the rest join it in the interactive carousel. */
  scenes?: ReadingScene[];
  resumeLabel?: string;
  onResume?: (scene?: ReadingScene, index?: number) => void;
  /** Optional controlled slide index (0..scenes.length-1). */
  activeIndex?: number;
  /** Fired whenever the user swipes, scrolls horizontally, or clicks arrows/dots. */
  onSceneChange?: (scene: ReadingScene, index: number) => void;
  /** Keep left/right carousel arrows & pagination dots accessible even on the dark rest face. */
  alwaysShowNav?: boolean;
  /** Enable horizontal touch/mouse swipe and horizontal trackpad scroll to switch slides. */
  enableHorizontalGestures?: boolean;
  /** Force a face: true = light, false = dark. Leave undefined for hover/focus/tap. */
  open?: boolean;
  /** Card width; it never grows past its container. */
  width?: string;
  /** Card height. Must be a definite length. */
  height?: string;
  /** Google Fonts stylesheet, or null to use the app's own Space Grotesk + Plus Jakarta Sans fonts. */
  fontHref?: string | null;
  className?: string;
}

type Box = { x: number; y: number; w: number; h: number };
type Geo = {
  frame: [Box, Box];
  title: [Box, Box];
  author: [Box, Box];
  btn: [Box, Box];
  stats: [Box, Box][];
  dividers: Box[];
  synopsis: Box;
};

const R_OUT = 22;
const INSET = 7;
const R_IN = R_OUT - INSET;
const OMEGA = 6;

const css =
  '.rmc-card{position:relative;flex:none;max-width:100%;overflow:hidden;border-radius:22px;contain:layout paint;isolation:isolate;background:#f8fafc;font-family:"Plus Jakarta Sans",ui-sans-serif,system-ui,sans-serif;-webkit-tap-highlight-color:transparent;outline:none;touch-action:pan-y;box-shadow:0 28px 60px -24px rgba(0,0,0,.65),0 0 0 1px rgba(0,168,255,.32)}' +
  '.rmc-card *,.rmc-card *::before,.rmc-card *::after{box-sizing:border-box}' +
  '.rmc-card img{max-width:none}' +
  '.rmc-card:focus-visible{box-shadow:0 28px 60px -24px rgba(0,0,0,.65),0 0 0 2px #00A8FF}' +
  '.rmc-ghost{position:absolute;inset:0;visibility:hidden;pointer-events:none;display:flex;flex-direction:column}' +
  '.rmc-ghost-a{padding:22px 24px 22px;container-type:inline-size}' +
  '.rmc-ghost-a .rmc-head{display:flex;align-items:center;gap:14px}' +
  '.rmc-ghost-a .rmc-headtxt{flex:1;min-width:0}' +
  '.rmc-ghost-a .rmc-gstats{margin-top:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}' +
  '.rmc-ghost-a .rmc-gstat{padding:0 10px 0 14px}' +
  '.rmc-ghost-a .rmc-gstat:first-child{padding-left:0}' +
  '.rmc-ghost-b{padding:7px;container-type:inline-size}' +
  '.rmc-ghost-b .rmc-gframe{flex:1 1 auto;min-height:140px}' +
  '.rmc-ghost-b .rmc-body{flex:none;padding:16px 14px 12px 14px}' +
  '.rmc-ghost-b .rmc-foot{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-top:16px}' +
  '.rmc-ghost-b .rmc-gstats{display:flex;gap:16px}' +
  '.rmc-ghost-b .rmc-gbtn{margin-left:auto}' +
  '.rmc-t{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif;font-weight:700;letter-spacing:-.025em;line-height:1.15}' +
  '.rmc-a{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:3px}' +
  '.rmc-ghost-b .rmc-a{margin-top:4px}' +
  '.rmc-syn{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;font-size:12.8px;line-height:1.5;margin:12px 0 0;color:#475569;font-weight:500}' +
  '.rmc-gs{display:inline-block;vertical-align:top}' +
  '.rmc-sv{display:block;font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif;font-size:16.5px;font-weight:700;line-height:1.2;letter-spacing:-.015em;white-space:nowrap;font-variant-numeric:tabular-nums}' +
  '.rmc-sl{display:block;font-size:11.5px;font-weight:500;line-height:1.3;margin-top:2px;white-space:nowrap}' +
  '.rmc-gbtn{flex:none;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;font-size:12.5px;font-weight:700;line-height:1;white-space:nowrap}' +
  '.rmc-ghost-a .rmc-gbtn{height:38px;padding:0 18px}' +
  '.rmc-ghost-b .rmc-gbtn{height:40px;padding:0 18px}' +
  '.rmc-live{position:absolute;left:0;top:0;will-change:transform}' +
  '.rmc-ink>span{display:block}' +
  '.rmc-ink>.rmc-inkd{position:absolute;left:0;top:0;width:100%}' +
  '.rmc-inkl .rmc-t,.rmc-inkl .rmc-sv{color:#f8fafc}.rmc-inkd .rmc-t,.rmc-inkd .rmc-sv{color:#0f172a}' +
  '.rmc-inkl .rmc-a{color:rgba(224,242,254,.85)}.rmc-inkd .rmc-a{color:#0284c7}' +
  '.rmc-inkl .rmc-sl{color:rgba(226,232,240,.75)}.rmc-inkd .rmc-sl{color:#64748b}' +
  '.rmc-div{background:rgba(255,255,255,.28)}' +
  '.rmc-frame{position:absolute;left:0;top:0;overflow:hidden;background:#090d14;z-index:0}' +
  '.rmc-slide{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block;user-select:none;-webkit-user-drag:none}' +
  '.rmc-scrim{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(6,8,13,.76) 0%,rgba(6,8,13,.15) 32%,rgba(6,8,13,.12) 58%,rgba(6,8,13,.88) 100%)}' +
  '.rmc-ctl{position:absolute;inset:0;pointer-events:none;z-index:4}' +
  '.rmc-caption{position:absolute;top:10px;left:10px;border-radius:999px;border:1px solid rgba(255,255,255,.26);background:rgba(6,8,13,.66);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#f8fafc;font-size:11px;font-weight:700;letter-spacing:.04em;padding:4px 10px;pointer-events:none}' +
  '.rmc-arrow{position:absolute;top:50%;width:34px;height:34px;margin-top:-17px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(6,8,13,.56);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0;transition:background-color .2s,border-color .2s;pointer-events:auto}' +
  '.rmc-arrow:hover{background:rgba(0,168,255,.88);border-color:#00A8FF;color:#001D32}' +
  '.rmc-dots{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:3px;padding:3px 7px;border-radius:999px;background:rgba(6,8,13,.52);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);pointer-events:auto}' +
  '.rmc-dot{width:16px;height:16px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}' +
  '.rmc-dot::before{content:"";width:6px;height:6px;border-radius:999px;background:rgba(255,255,255,.45);transition:background-color .25s,transform .25s}' +
  '.rmc-dot[aria-current=true]::before{background:#00A8FF;transform:scale(1.25)}' +
  '.rmc-btn{position:absolute;left:0;top:0;border:0;padding:0;border-radius:999px;cursor:pointer;font:inherit;font-size:12.5px;font-weight:700;line-height:1;white-space:nowrap;display:grid;place-items:center;overflow:hidden;background:none;z-index:5}' +
  '.rmc-btn>.rmc-glass{position:absolute;inset:0;border-radius:inherit;background:rgba(0,168,255,.22);box-shadow:inset 0 0 0 1px rgba(56,189,248,.55),inset 0 1px 0 rgba(255,255,255,.35);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2)}' +
  '.rmc-btn>.rmc-solid{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,#0ea5e9 0%,#0284c7 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 1px rgba(2,132,199,.3)}' +
  '.rmc-btn>.rmc-bl{position:absolute;inset:0;display:grid;place-items:center}.rmc-btn>.rmc-bl-l{color:#f8fafc}.rmc-btn>.rmc-bl-d{color:#ffffff}' +
  '.rmc-btn:focus-visible,.rmc-arrow:focus-visible,.rmc-dot:focus-visible{outline:2px solid #00A8FF;outline-offset:2px}' +
  '.rmc-btnshadow{position:absolute;left:0;top:0;border-radius:999px;pointer-events:none;box-shadow:0 10px 22px -8px rgba(2,132,199,.5);z-index:2}' +
  '@container (max-width:340px){.rmc-ghost-a .rmc-gstats{grid-template-columns:repeat(4,auto);justify-content:space-between}.rmc-ghost-a .rmc-gstat{padding:0 0 0 10px}}' +
  '@container (max-width:380px){.rmc-ghost-b .rmc-gbtn{flex:1 1 100%;margin-left:0}}';

type Live = {
  frame: HTMLDivElement | null;
  scrim: HTMLDivElement | null;
  ctl: HTMLDivElement | null;
  caption: HTMLSpanElement | null;
  dots: HTMLDivElement | null;
  title: HTMLDivElement | null;
  author: HTMLDivElement | null;
  btn: HTMLButtonElement | null;
  btnShadow: HTMLDivElement | null;
  glass: HTMLSpanElement | null;
  solid: HTMLSpanElement | null;
  labelL: HTMLSpanElement | null;
  labelD: HTMLSpanElement | null;
  syn: HTMLParagraphElement | null;
  slides: (HTMLImageElement | null)[];
  stats: (HTMLDivElement | null)[];
  dividers: (HTMLDivElement | null)[];
};

const DEFAULT_STATS: ReadingStat[] = [
  { value: '6 Apps', label: 'Conectadas' },
  { value: '12 ms', label: 'Torno QR' },
  { value: '100%', label: 'Tu Marca' },
  { value: 'Benidorm', label: 'Club Real', restOnly: true },
];

export default function ReadingMorphCard({
  title = 'FitnessDreams OS',
  author = 'Suite Marca Propia · 6 Apps',
  synopsis = 'Ecosistema integral probado en Benidorm: Dirección y TPV con Cierre Z, App de Socios con pase QR, Coaches de sala, Jiu-Jitsu, Boxeo y Kiosco de tornos.',
  stats = DEFAULT_STATS,
  scenes = [],
  resumeLabel = 'Solicitar Demo',
  onResume,
  activeIndex,
  onSceneChange,
  alwaysShowNav = false,
  enableHorizontalGestures = true,
  open,
  width = '100%',
  height = '520px',
  fontHref = null,
  className,
}: ReadingMorphCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const ghostA = React.useRef<HTMLDivElement>(null);
  const ghostB = React.useRef<HTMLDivElement>(null);
  const live = React.useRef<Live>({
    frame: null,
    scrim: null,
    ctl: null,
    caption: null,
    dots: null,
    title: null,
    author: null,
    btn: null,
    btnShadow: null,
    glass: null,
    solid: null,
    labelL: null,
    labelD: null,
    syn: null,
    slides: [],
    stats: [],
    dividers: [],
  });
  const geo = React.useRef<Geo | null>(null);
  const anim = React.useRef({ m: 0, mv: 0, s: 0, sv: 0, raf: 0, last: 0, reduced: false });
  const target = React.useRef({ m: 0, s: 0 });
  const swipeOriginRef = React.useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const lastWheelStepMsRef = React.useRef<number>(0);

  const [hovered, setHovered] = React.useState(false);
  const [focusOpen, setFocusOpen] = React.useState(false);
  const [tapped, setTapped] = React.useState(false);
  const [index, setIndex] = React.useState<number>(activeIndex ?? 0);
  const isOpen = open ?? (hovered || focusOpen || tapped);
  const n = Math.max(scenes.length, 1);

  const current = ((index % n) + n) % n;
  const activeScene = scenes[current];

  const resolvedTitle = activeScene?.title ?? title;
  const resolvedAuthor = activeScene?.author ?? author;
  const resolvedSynopsis = activeScene?.synopsis ?? synopsis;
  const resolvedResumeLabel = activeScene?.resumeLabel ?? resumeLabel;
  const resolvedStats = activeScene?.stats ?? stats;
  const shownStats = resolvedStats.filter((s) => !s.restOnly);

  // Sync external activeIndex changes along shortest ring path
  React.useEffect(() => {
    if (typeof activeIndex !== 'number') return;
    setIndex((prev) => {
      const cur = ((prev % n) + n) % n;
      const desired = ((activeIndex % n) + n) % n;
      if (cur === desired) return prev;
      let d = desired - cur;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return prev + d;
    });
  }, [activeIndex, n]);

  const draw = React.useCallback(() => {
    const g = geo.current;
    const L = live.current;
    const card = cardRef.current;
    if (!g || !card) return;
    const { s } = anim.current;
    const m = seg(anim.current.m, 0, 1);
    const mf = lead(m, 1.5);
    const mt = lead(m, 2.4);
    const mb = lead(m, 3);
    const at = (p: [Box, Box], k: number): Box => ({
      x: lerp(p[0].x, p[1].x, k),
      y: lerp(p[0].y, p[1].y, k),
      w: lerp(p[0].w, p[1].w, k),
      h: lerp(p[0].h, p[1].h, k),
    });
    const place = (el: HTMLElement, b: Box) => {
      el.style.transform = `translate3d(${b.x}px,${b.y}px,0)`;
    };
    const ink = (el: HTMLElement, b: Box, fb: number) => {
      const c = inkCut(b.y, b.h, fb);
      const l = el.children[0] as HTMLElement | undefined;
      const d = el.children[1] as HTMLElement | undefined;
      if (l) l.style.clipPath = `inset(0 -40px ${c[0]}px -40px)`;
      if (d) d.style.clipPath = `inset(${c[1]}px -40px 0 -40px)`;
    };

    const f = at(g.frame, mf);
    const fb = f.y + f.h;
    if (L.frame) {
      place(L.frame, f);
      L.frame.style.width = `${f.w}px`;
      L.frame.style.height = `${f.h}px`;
      L.frame.style.borderRadius = `${lerp(R_OUT + 1, R_IN, mf)}px`;
    }
    if (L.scrim) L.scrim.style.opacity = String(1 - seg(m, 0, 0.5));
    const ctl = seg(m, 0.9, 1);
    if (L.ctl) {
      L.ctl.style.opacity = String(alwaysShowNav ? 1 : ctl);
      L.ctl.style.pointerEvents = alwaysShowNav || ctl > 0.6 ? 'auto' : 'none';
    }
    if (L.caption) {
      L.caption.style.opacity = String(ctl);
    }
    if (L.dots) {
      L.dots.style.opacity = String(alwaysShowNav ? lerp(0.85, 1, ctl) : ctl);
      L.dots.style.bottom = `${alwaysShowNav ? lerp(74, 10, mf) : 10}px`;
    }
    L.slides.forEach((img, j) => {
      if (!img) return;
      const o = ringOffset(j, s, n);
      const near = Math.abs(o) < 0.999;
      img.style.transform = `translate3d(${near ? o * f.w : 2 * f.w}px,0,0)`;
      img.style.visibility = near ? 'visible' : 'hidden';
    });

    const t = at(g.title, mt);
    if (L.title) {
      place(L.title, t);
      L.title.style.width = `${t.w + 1}px`;
      L.title.style.fontSize = `${lerp(24, 28, mt)}px`;
      ink(L.title, t, fb);
    }
    const a = at(g.author, mt);
    if (L.author) {
      place(L.author, a);
      L.author.style.width = `${a.w + 1}px`;
      ink(L.author, a, fb);
    }
    const b = at(g.btn, mb);
    const cut = inkCut(b.y, b.h, fb);
    if (L.btn) {
      place(L.btn, b);
      L.btn.style.width = `${b.w}px`;
      L.btn.style.height = `${b.h}px`;
    }
    if (L.btnShadow) {
      place(L.btnShadow, b);
      L.btnShadow.style.width = `${b.w}px`;
      L.btnShadow.style.height = `${b.h}px`;
      L.btnShadow.style.opacity = String(cut[1] / Math.max(b.h, 1));
    }
    const top = `inset(0 0 ${cut[0]}px 0)`;
    const bottom = `inset(${cut[1]}px 0 0 0)`;
    if (L.glass) L.glass.style.clipPath = top;
    if (L.labelL) L.labelL.style.clipPath = top;
    if (L.solid) L.solid.style.clipPath = bottom;
    if (L.labelD) L.labelD.style.clipPath = bottom;

    g.stats.forEach((p, i) => {
      const el = L.stats[i];
      if (!el) return;
      const r = at(p, m);
      place(el, r);
      el.style.opacity = String(
        resolvedStats[i] && resolvedStats[i].restOnly ? 1 - seg(m, 0, 0.25) : 1,
      );
      ink(el, r, fb);
    });
    g.dividers.forEach((d, i) => {
      const el = L.dividers[i];
      if (!el) return;
      place(el, d);
      el.style.height = `${d.h}px`;
      el.style.opacity = String(1 - seg(m, 0, 0.2));
    });
    const syn = seg(m, 0.84, 1);
    if (L.syn) {
      L.syn.style.transform = `translate3d(${g.synopsis.x}px,${g.synopsis.y + (1 - syn) * 8}px,0)`;
      L.syn.style.width = `${g.synopsis.w}px`;
      L.syn.style.opacity = String(syn);
    }
  }, [alwaysShowNav, n, resolvedStats]);

  const measure = React.useCallback(() => {
    const card = cardRef.current;
    const A = ghostA.current;
    const B = ghostB.current;
    if (!card || !A || !B) return;
    const cr = card.getBoundingClientRect();
    const r = (el: Element | null): Box => {
      if (!el) return { x: 0, y: 0, w: 0, h: 0 };
      const q = el.getBoundingClientRect();
      return { x: q.left - cr.left, y: q.top - cr.top, w: q.width, h: q.height };
    };
    const q = (root: HTMLElement, sel: string) => root.querySelector(sel);
    const qa = (root: HTMLElement, sel: string) =>
      Array.prototype.slice.call(root.querySelectorAll(sel)) as Element[];
    const statsA = qa(A, '.rmc-gs').map(r);
    const statsBEls = qa(B, '.rmc-gs').map(r);
    let bi = 0;
    const pairs: [Box, Box][] = statsA.map((sa, i) => {
      if (resolvedStats[i] && resolvedStats[i].restOnly) {
        const prev = statsBEls[Math.max(bi - 1, 0)] || sa;
        const prevA = statsA[Math.max(i - 1, 0)];
        return [sa, { x: prev.x + (sa.x - prevA.x), y: prev.y, w: sa.w, h: sa.h }];
      }
      const sb = statsBEls[bi++] || sa;
      return [sa, sb];
    });
    const dividers = qa(A, '.rmc-gdiv').map(r);
    geo.current = {
      frame: [{ x: -1, y: -1, w: cr.width + 2, h: cr.height + 2 }, r(q(B, '.rmc-gframe'))],
      title: [r(q(A, '.rmc-t')), r(q(B, '.rmc-t'))],
      author: [r(q(A, '.rmc-a')), r(q(B, '.rmc-a'))],
      btn: [r(q(A, '.rmc-gbtn')), r(q(B, '.rmc-gbtn'))],
      stats: pairs,
      dividers,
      synopsis: r(q(B, '.rmc-syn')),
    };
    draw();
  }, [draw, resolvedStats]);

  const kick = React.useCallback(() => {
    const st = anim.current;
    if (st.raf) return;
    st.last = 0;
    const step = (now: number) => {
      const dt = st.last ? Math.min((now - st.last) / 1000, 1 / 30) : 1 / 60;
      st.last = now;
      const tg = target.current;
      if (st.reduced) {
        st.m = tg.m;
        st.mv = 0;
        st.s = tg.s;
        st.sv = 0;
      } else {
        const mm = springStep(st.m, st.mv, tg.m, OMEGA, dt);
        st.m = mm[0];
        st.mv = mm[1];
        const ss = springStep(st.s, st.sv, tg.s, 7.5, dt);
        st.s = ss[0];
        st.sv = ss[1];
      }
      const settled =
        Math.abs(st.m - tg.m) < 5e-4 &&
        Math.abs(st.mv) < 5e-3 &&
        Math.abs(st.s - tg.s) < 5e-4 &&
        Math.abs(st.sv) < 5e-3;
      if (settled) {
        st.m = tg.m;
        st.mv = 0;
        st.s = tg.s;
        st.sv = 0;
      }
      draw();
      st.raf = settled ? 0 : requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }, [draw]);

  React.useEffect(() => {
    target.current.m = isOpen ? 1 : 0;
    kick();
  }, [isOpen, kick]);

  React.useEffect(() => {
    target.current.s = index;
    kick();
  }, [index, kick]);

  // Re-measure whenever per-scene text changes so button & labels never clip
  React.useLayoutEffect(() => {
    measure();
  }, [measure, resolvedTitle, resolvedAuthor, resolvedSynopsis, resolvedResumeLabel]);

  React.useLayoutEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMq = () => {
      anim.current.reduced = mq.matches;
    };
    onMq();
    mq.addEventListener('change', onMq);
    if (open) {
      anim.current.m = 1;
      target.current.m = 1;
    }
    measure();
    const ro = new ResizeObserver(() => measure());
    if (cardRef.current) ro.observe(cardRef.current);
    for (const gh of [ghostA.current, ghostB.current]) {
      if (gh) {
        gh.querySelectorAll('.rmc-t,.rmc-a,.rmc-gbtn,.rmc-gs,.rmc-syn,.rmc-gframe').forEach((el) =>
          ro.observe(el),
        );
      }
    }
    let alive = true;
    const onFonts = () => {
      if (alive) measure();
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(onFonts);
    if (document.fonts) document.fonts.addEventListener('loadingdone', onFonts);
    const st = anim.current;
    return () => {
      alive = false;
      ro.disconnect();
      if (document.fonts) document.fonts.removeEventListener('loadingdone', onFonts);
      mq.removeEventListener('change', onMq);
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure]);

  React.useEffect(() => {
    if (!tapped) return;
    const onDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) setTapped(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [tapped]);

  const notifyScene = React.useCallback(
    (nextRawIndex: number) => {
      if (!onSceneChange || scenes.length === 0) return;
      const normalized = ((nextRawIndex % n) + n) % n;
      const sc = scenes[normalized];
      if (sc) onSceneChange(sc, normalized);
    },
    [n, onSceneChange, scenes],
  );

  const indexRef = React.useRef(index);
  indexRef.current = index;

  const go = React.useCallback(
    (d: number) => {
      const next = indexRef.current + d;
      indexRef.current = next;
      setIndex(next);
      notifyScene(next);
    },
    [notifyScene],
  );

  const goTo = React.useCallback(
    (j: number) => {
      const i = indexRef.current;
      const cur = ((i % n) + n) % n;
      let d = j - cur;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      const next = i + d;
      indexRef.current = next;
      setIndex(next);
      notifyScene(next);
    },
    [n, notifyScene],
  );

  // Horizontal trackpad / shift-wheel scroll listener (non-passive so preventDefault works cleanly without console warnings)
  const goRef = React.useRef(go);
  goRef.current = go;
  React.useEffect(() => {
    const el = cardRef.current;
    if (!el || !enableHorizontalGestures || n <= 1) return;
    const onNativeWheel = (e: WheelEvent) => {
      const step = resolveHorizontalGestureStep(e.deltaX, e.deltaY, 'wheel');
      if (step === 0) return;
      if (e.cancelable) e.preventDefault();
      const now = Date.now();
      if (now - lastWheelStepMsRef.current < 360) return;
      lastWheelStepMsRef.current = now;
      goRef.current(step);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onNativeWheel);
    };
  }, [enableHorizontalGestures, n]);

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const L = live.current;
  const statBlock = (s: ReadingStat) => (
    <>
      <span className="rmc-sv">{s.value}</span>
      <span className="rmc-sl">{s.label}</span>
    </>
  );

  return (
    <div
      ref={cardRef}
      className={`rmc-card${className ? ` ${className}` : ''}`}
      style={{ width, height }}
      tabIndex={0}
      role="group"
      aria-roledescription="interactive showcase card"
      aria-label={`${resolvedTitle}, ${resolvedAuthor}`}
      data-open={isOpen ? 'true' : 'false'}
      data-scene-index={current}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setHovered(false);
      }}
      onPointerDown={(e) => {
        if (!enableHorizontalGestures || n <= 1) return;
        if ((e.target as Element).closest('button')) return;
        swipeOriginRef.current = { x: e.clientX, y: e.clientY, active: true };
      }}
      onPointerUp={(e) => {
        if (swipeOriginRef.current.active && enableHorizontalGestures && n > 1) {
          const dx = e.clientX - swipeOriginRef.current.x;
          const dy = e.clientY - swipeOriginRef.current.y;
          swipeOriginRef.current.active = false;
          const step = resolveHorizontalGestureStep(dx, dy, 'swipe');
          if (step !== 0) {
            go(step);
            return;
          }
        }
        if (e.pointerType === 'mouse') return;
        if ((e.target as Element).closest('button')) return;
        setTapped((v) => !v);
      }}
      onPointerCancel={() => {
        swipeOriginRef.current.active = false;
      }}
      onFocus={(e) => {
        let visible = false;
        try {
          visible = (e.target as Element).matches(':focus-visible');
        } catch {
          visible = true;
        }
        if (visible) setFocusOpen(true);
      }}
      onBlur={(e) => {
        if (!cardRef.current || !cardRef.current.contains(e.relatedTarget as Node)) {
          setFocusOpen(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setFocusOpen(false);
          setTapped(false);
          return;
        }
        if (e.key === 'ArrowRight' && n > 1) {
          e.preventDefault();
          go(1);
        }
        if (e.key === 'ArrowLeft' && n > 1) {
          e.preventDefault();
          go(-1);
        }
      }}
    >
      <style>{css}</style>
      {fontHref ? <link rel="stylesheet" href={fontHref} /> : null}

      {/* Ghost faces: laid out for real, never shown, measured for the morph. */}
      <div ref={ghostA} className="rmc-ghost rmc-ghost-a" aria-hidden="true">
        <div className="rmc-head">
          <div className="rmc-headtxt">
            <span className="rmc-t" style={{ fontSize: 24 }}>
              {resolvedTitle}
            </span>
            <span className="rmc-a">{resolvedAuthor}</span>
          </div>
          <span className="rmc-gbtn">{resolvedResumeLabel}</span>
        </div>
        <div className="rmc-gstats">
          {resolvedStats.map((s, i) => (
            <div key={i} style={{ position: 'relative' }}>
              {i > 0 ? (
                <span
                  className="rmc-gdiv"
                  style={{ position: 'absolute', left: 0, top: 2, bottom: 2, width: 1 }}
                />
              ) : null}
              <div className="rmc-gstat">
                <span className="rmc-gs">{statBlock(s)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div ref={ghostB} className="rmc-ghost rmc-ghost-b" aria-hidden="true">
        <div className="rmc-gframe" />
        <div className="rmc-body">
          <span className="rmc-t" style={{ fontSize: 28 }}>
            {resolvedTitle}
          </span>
          <span className="rmc-a">{resolvedAuthor}</span>
          <p className="rmc-syn">{resolvedSynopsis}</p>
          <div className="rmc-foot">
            <div className="rmc-gstats">
              {shownStats.map((s, i) => (
                <div key={i} className="rmc-gstat">
                  <span className="rmc-gs">{statBlock(s)}</span>
                </div>
              ))}
            </div>
            <span className="rmc-gbtn">{resolvedResumeLabel}</span>
          </div>
        </div>
      </div>

      {/* Live layers */}
      <div
        className="rmc-frame"
        ref={(el) => {
          L.frame = el;
        }}
      >
        {scenes.map((sc, j) => (
          <img
            key={`${sc.src}-${j}`}
            ref={(el) => {
              L.slides[j] = el;
            }}
            className="rmc-slide"
            src={sc.src}
            alt={j === current ? sc.alt : ''}
            aria-hidden={j === current ? undefined : true}
            loading="eager"
            decoding="async"
            draggable={false}
            style={{
              maxWidth: 'none',
              width: '100%',
              height: '100%',
              objectPosition: sc.objectPosition || '50% 20%',
            }}
          />
        ))}
        <div
          className="rmc-scrim"
          ref={(el) => {
            L.scrim = el;
          }}
        />
        <div
          className="rmc-ctl"
          ref={(el) => {
            L.ctl = el;
          }}
          style={{ opacity: alwaysShowNav ? 1 : 0 }}
        >
          {activeScene?.caption && (
            <span
              className="rmc-caption"
              ref={(el) => {
                L.caption = el;
              }}
            >
              {String(current + 1).padStart(2, '0')}/{String(n).padStart(2, '0')} ·{' '}
              {activeScene.caption}
            </span>
          )}
          {n > 1 && (
            <>
              <button
                type="button"
                className="rmc-arrow"
                style={{ left: 10 }}
                aria-label="Sección anterior"
                onClick={() => go(-1)}
                onPointerUp={stop}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="rmc-arrow"
                style={{ right: 10 }}
                aria-label="Sección siguiente"
                onClick={() => go(1)}
                onPointerUp={stop}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <div
                className="rmc-dots"
                ref={(el) => {
                  L.dots = el;
                }}
              >
                {scenes.map((sc, j) => (
                  <button
                    key={j}
                    type="button"
                    className="rmc-dot"
                    aria-label={`Ver ${sc.title || sc.caption || `escena ${j + 1}`} (${j + 1} de ${n})`}
                    aria-current={j === current ? 'true' : 'false'}
                    onClick={() => goTo(j)}
                    onPointerUp={stop}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div
        className="rmc-live rmc-ink"
        ref={(el) => {
          L.title = el;
        }}
        style={{ zIndex: 2 }}
      >
        <span className="rmc-inkl">
          <span className="rmc-t" style={{ fontSize: 'inherit' }}>
            {resolvedTitle}
          </span>
        </span>
        <span className="rmc-inkd" aria-hidden="true">
          <span className="rmc-t" style={{ fontSize: 'inherit' }}>
            {resolvedTitle}
          </span>
        </span>
      </div>

      <div
        className="rmc-live rmc-ink"
        ref={(el) => {
          L.author = el;
        }}
        style={{ zIndex: 2 }}
      >
        <span className="rmc-inkl">
          <span className="rmc-a" style={{ marginTop: 0 }}>
            {resolvedAuthor}
          </span>
        </span>
        <span className="rmc-inkd" aria-hidden="true">
          <span className="rmc-a" style={{ marginTop: 0 }}>
            {resolvedAuthor}
          </span>
        </span>
      </div>

      <p
        className="rmc-live rmc-syn"
        ref={(el) => {
          L.syn = el;
        }}
        style={{ margin: 0, opacity: 0, zIndex: 1, pointerEvents: 'none' }}
      >
        {resolvedSynopsis}
      </p>

      {resolvedStats.map((s, i) => (
        <div
          key={i}
          className="rmc-live rmc-ink"
          ref={(el) => {
            L.stats[i] = el;
          }}
          style={{ zIndex: 2 }}
        >
          <span className="rmc-inkl">{statBlock(s)}</span>
          <span className="rmc-inkd" aria-hidden="true">
            {statBlock(s)}
          </span>
        </div>
      ))}

      {resolvedStats.slice(1).map((_, i) => (
        <div
          key={i}
          className="rmc-live rmc-div"
          ref={(el) => {
            L.dividers[i] = el;
          }}
          style={{ width: 1, zIndex: 2 }}
          aria-hidden="true"
        />
      ))}

      <div
        className="rmc-btnshadow"
        ref={(el) => {
          L.btnShadow = el;
        }}
        aria-hidden="true"
      />

      <button
        type="button"
        className="rmc-btn"
        ref={(el) => {
          L.btn = el;
        }}
        onClick={() => {
          if (onResume) onResume(activeScene, current);
        }}
        onPointerUp={stop}
      >
        <span
          className="rmc-glass"
          ref={(el) => {
            L.glass = el;
          }}
        />
        <span
          className="rmc-solid"
          ref={(el) => {
            L.solid = el;
          }}
        />
        <span
          className="rmc-bl rmc-bl-l"
          ref={(el) => {
            L.labelL = el;
          }}
        >
          {resolvedResumeLabel}
        </span>
        <span
          className="rmc-bl rmc-bl-d"
          ref={(el) => {
            L.labelD = el;
          }}
          aria-hidden="true"
        >
          {resolvedResumeLabel}
        </span>
      </button>
    </div>
  );
}
