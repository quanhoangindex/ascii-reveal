/**
 * Skeleton layouts: a skeleton shaped exactly like a real component, as plain data.
 *
 * `measureSkeleton()` (from `ascii-reveal/auto`) reads a rendered component and returns one of these; the static
 * skeleton renders it as absolutely positioned glyph rows, so it is still pure markup + CSS (paints on first frame,
 * works with server rendering, no JavaScript) and the shimmer engine animates it like any other skeleton.
 *
 * Compact string form, so a measured layout can be pasted into code:
 *   "H|l,x,y,w,h|b,x,y,w,h,r|g,…|…"   l = line, b = block, g = backdrop; x and w in % of the skeleton's width, y and h in px, r = corner radius in px (-1 = circle)
 */
import { BLOCK_LEN, LINE_LEN, skeletonBase, type SkeletonVariant } from './skeleton';

/**
 * `[kind, x%, y px, width %, height px, radius px]` — kind 0 = text line, 1 = block (image, avatar, button),
 * 2 = backdrop (a background picture with content on top: drawn faint so the bars over it read). Radius -1 = circle.
 */
export type SkeletonLayoutItem = [0 | 1 | 2, number, number, number, number, number?];
export interface SkeletonLayout {
  /** Height in px. */
  h: number;
  /** Width in px at measure time (only used to keep lines proportional; the skeleton itself is fluid). */
  w?: number;
  items: SkeletonLayoutItem[];
}

const n = (v: number, d = 2) => +v.toFixed(d);

export function layoutToString(l: SkeletonLayout): string {
  return [String(Math.round(l.h)), ...l.items.map(([k, x, y, w, h, r]) =>
    [k === 2 ? 'g' : k ? 'b' : 'l', n(x), Math.round(y), n(w), Math.round(h), ...(k && r ? [Math.round(r)] : [])].join(','))].join('|');
}

export function parseLayout(src: string | SkeletonLayout): SkeletonLayout {
  if (typeof src !== 'string') return src;
  const [h, ...parts] = src.split('|');
  return {
    h: +h || 0,
    items: parts.map((p) => {
      const [k, ...v] = p.split(',');
      return [k === 'g' ? 2 : k === 'b' ? 1 : 0, +v[0], +v[1], +v[2], +v[3], v[4] !== undefined ? +v[4] : 0] as SkeletonLayoutItem;
    }),
  };
}

/** Block glyph size: blocks are filled with rows of this many px. */
const BLOCK_PX = 10;

export interface LayoutPart { cls: string; style: Record<string, string>; text: string }

/** The rows to render for a layout (shared by the HTML and React renderers). */
export function layoutParts(layout: SkeletonLayout, variant: SkeletonVariant, seed: number): LayoutPart[] {
  return layout.items.map(([k, x, y, w, h, r = 0], i) => {
    const style: Record<string, string> = { position: 'absolute', margin: '0', left: `${x}%`, top: `${y}px`, width: `${w}%`, height: `${h}px` };
    if (k) {
      style.fontSize = `${BLOCK_PX}px`;
      if (r) style['--ars-radius'] = r < 0 ? '50%' : `${r}px`;
      return { cls: k === 2 ? 'ars-block ars-backdrop' : 'ars-block', style, text: skeletonBase(variant, seed * 97 + i * 13, Math.ceil(h / BLOCK_PX) + 1, BLOCK_LEN) };
    }
    // a text line: glyphs as tall as the bar
    style.fontSize = `${Math.max(6, Math.round(h * 0.92))}px`;
    style.lineHeight = `${h}px`;
    return { cls: 'ars-line', style, text: skeletonBase(variant, seed * 97 + i * 13, 1, LINE_LEN) };
  });
}

const kebab = (k: string) => (k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()));
export const styleString = (s: Record<string, string>) => Object.entries(s).map(([k, v]) => `${kebab(k)}:${v}`).join(';');
