/**
 * ascii-reveal/auto — skeletons that take the shape of your real component, with nothing to lay out by hand.
 *
 * ```tsx
 * import { AutoSkeleton } from 'ascii-reveal/auto';
 *
 * {data ? <ProfileCard user={data} /> : <AutoSkeleton><ProfileCard user={placeholderUser} /></AutoSkeleton>}
 * ```
 *
 * The placeholder render is laid out invisibly (so it reserves the exact space), measured before the first paint,
 * and replaced by ASCII bars in the same places. It re-measures when its width changes.
 *
 * To skip measuring in production, save the layout: `<AutoSkeleton copy>` shows a "Copy layout" button; paste the
 * result as `<AutoSkeleton layout="…">`. It then paints in shape on the first frame (even from server HTML).
 *
 * Separate entry: none of this is in the main bundle unless you import it.
 */
import { createElement, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { AsciiSkeleton } from './skeleton';
import type { SkeletonVariant } from './core/skeleton';
import { layoutToString, parseLayout, type SkeletonLayout } from './core/skeleton-layout';
import { measureSkeleton, type MeasureOptions } from './core/skeleton-measure';

export { measureSkeleton, layoutToString };
export type { MeasureOptions, SkeletonLayout };

/** The `layout` attribute to paste onto an `<AutoSkeleton>`, so it paints in shape on the first frame without measuring. */
export function toSkeletonCode(layout: SkeletonLayout): string {
  return `layout="${layoutToString(layout)}"`;
}

export interface AutoSkeletonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Your real component, rendered with placeholder data. It is never shown, only measured. */
  children: ReactNode;
  variant?: SkeletonVariant;
  seed?: number;
  animate?: boolean;
  /** Measuring options (text bar height, smallest block). */
  measure?: MeasureOptions;
  /** Called with each new layout (and its paste-ready code). */
  onMeasure?: (layout: SkeletonLayout, code: string) => void;
  /** Development helper: show a "Copy layout" button that copies the measured `layout` attribute. */
  copy?: boolean;
  /**
   * A saved layout (from the copy button or `onMeasure`). The skeleton paints in shape on the very first frame — with
   * server rendering, before any JavaScript runs — and the measurement is only re-checked after the page has painted.
   */
  layout?: string | SkeletonLayout;
}

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/*
 * The placeholder stays on the page as the shell: cards, backgrounds, borders and dividers keep showing, while its
 * content (text, images, icons, buttons) is hidden and the ASCII bars are drawn exactly where that content sits.
 */
const AUTO_CSS = `[data-ars-host] *{-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}
[data-ars-host] :is(img,video,canvas,svg,picture,iframe,[data-ars-hide]){visibility:hidden!important}
[data-ars-host] *::placeholder{color:transparent!important}`;

/** The colour of the most common text in the placeholder, so the bars look like that text. */
function inkOf(el: HTMLElement): string | undefined {
  const count = new Map<string, number>();
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = (n.nodeValue || '').trim().length;
    if (!t || !n.parentElement) continue;
    // the host hides text with text-fill-color, so its real colour is still readable here
    const c = getComputedStyle(n.parentElement).color;
    if (c) count.set(c, (count.get(c) || 0) + t);
  }
  let best: string | undefined, bn = 0;
  count.forEach((v, k) => { if (v > bn) { bn = v; best = k; } });
  return best;
}

export function AutoSkeleton({ children, variant = 'dither', seed = 1, animate = true, measure, onMeasure, copy, layout: saved, style, ...rest }: AutoSkeletonProps) {
  const host = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<SkeletonLayout | null>(() => (saved ? parseLayout(saved) : null));
  const [ink, setInk] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);
  const key = useRef(saved ? layoutToString(parseLayout(saved)) : '');
  const cb = useRef(onMeasure); cb.current = onMeasure;
  const mo = JSON.stringify(measure || {});
  const hasSaved = !!saved;

  const run = useCallback(() => {
    const el = host.current;
    if (!el) return;
    const l = measureSkeleton(el, { ...measure, mark: true });
    const s = layoutToString(l);
    if (s === key.current) return;
    key.current = s;
    setInk(inkOf(el));
    setLayout(l);
    cb.current?.(l, toSkeletonCode(l));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mo, variant, seed]);

  // before the first paint: the skeleton shows on the very first frame, already in shape
  useIso(() => {
    const el = host.current;
    if (!el) return;
    el.setAttribute('inert', '');
    // no saved layout: measure now, before the first paint. Saved: it's already in shape, so check after paint.
    let idle = 0;
    if (!hasSaved) run();
    else idle = window.setTimeout(run, 0);
    let w = el.getBoundingClientRect().width;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      const nw = el.getBoundingClientRect().width;
      if (Math.abs(nw - w) > 0.5) { w = nw; run(); }
    }) : null;
    ro?.observe(el);
    // text wraps differently once web fonts arrive
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(run);
    // images without a fixed size change the layout when they load
    const onLoad = () => run();
    el.addEventListener('load', onLoad, true);
    return () => { clearTimeout(idle); ro?.disconnect(); el.removeEventListener('load', onLoad, true); };
    }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  const doCopy = () => {
    if (!layout) return;
    const code = toSkeletonCode(layout);
    const done = () => { setCopied(true); setTimeout(() => setCopied(false), 1400); };
    navigator.clipboard?.writeText(code).then(done, () => console.log(code));
  };

  return createElement('div', { ...rest, style: { position: 'relative', ...style } as CSSProperties, 'data-ascii-auto': '' },
    createElement('style', { href: 'ascii-reveal-auto', precedence: 'default', dangerouslySetInnerHTML: { __html: AUTO_CSS } } as Record<string, unknown>),
    createElement('div', { ref: host, 'aria-hidden': true, 'data-ars-host': '', style: layout ? undefined : { opacity: 0 } }, children),
    layout && createElement(AsciiSkeleton, { layout, variant, seed, animate, style: { position: 'absolute', left: 0, top: 0, width: '100%', color: ink } }),
    copy && layout && createElement('button', {
      type: 'button', onClick: doCopy,
      style: { position: 'absolute', right: 8, top: 8, zIndex: 1, font: '500 11px/1 ui-monospace,monospace', padding: '6px 8px', borderRadius: 6, border: '1px solid currentColor', background: 'Canvas', color: 'CanvasText', opacity: 0.85, cursor: 'pointer' },
    }, copied ? 'Copied' : 'Copy layout'),
  );
}
