/**
 * Measure a rendered component and turn it into a skeleton layout.
 *
 * - Text: the browser's own line boxes (Range.getClientRects), so every wrapped line becomes a bar of its real length.
 * - Images, video, canvas, svg, form fields, buttons and chips: one block each, with their corner radius (round = circle).
 * - Hidden things (display:none, visibility:hidden, opacity:0) are skipped.
 *
 * Escape hatches on any element: `data-skeleton="ignore"` (skip it), `data-skeleton="block"` (one block, don't look inside),
 * `data-skeleton="text"` (always read as text lines, even if it has a background).
 *
 * One pass of layout reads, no writes: a typical card takes well under a millisecond.
 */
import type { SkeletonLayout, SkeletonLayoutItem } from './skeleton-layout';

const MEDIA = new Set(['IMG', 'VIDEO', 'CANVAS', 'SVG', 'PICTURE', 'IFRAME', 'INPUT', 'TEXTAREA', 'SELECT', 'METER', 'PROGRESS']);
const CONTROL = new Set(['BUTTON']);
const transparent = (c: string) => !c || c === 'transparent' || /rgba?\([^)]*,\s*0(\.0+)?\)$/.test(c) || /\/\s*0\)$/.test(c);

interface Box { x: number; y: number; w: number; h: number }
interface Line extends Box { fs: number }

export interface MeasureOptions {
  /** Text bar height as a share of the font size. Default 0.82 (about the height of lowercase + ascenders). */
  textHeight?: number;
  /** Blocks narrower than this (px) are dropped — tiny decorative dots. Default 6. */
  minBlock?: number;
  /** Tag every element that became a block with `data-ars-hide` (the auto skeleton uses it to hide them). */
  mark?: boolean;
}

export function measureSkeleton(root: HTMLElement, opts: MeasureOptions = {}): SkeletonLayout {
  const { textHeight = 0.82, minBlock = 6, mark = false } = opts;
  const rr = root.getBoundingClientRect();
  const W = rr.width || 1, H = rr.height || 1;
  // only what's inside the measured box counts (overflowing text, off-card art)
  const clip = (x: number, y: number, w: number, h: number): Box | null => {
    const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
    return x1 - x0 >= 2 && y1 - y0 >= 2 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  };
  const lines: Line[] = [];
  const blocks: (Box & { r: number; abs?: boolean })[] = [];
  const range = document.createRange();

  const radiusOf = (cs: CSSStyleDeclaration, r: DOMRect) => {
    const raw = cs.borderTopLeftRadius;
    const px = raw.endsWith('%') ? (parseFloat(raw) / 100) * Math.min(r.width, r.height) : parseFloat(raw) || 0;
    return px >= Math.min(r.width, r.height) / 2 - 1 ? -1 : px;
  };
  const block = (el: Element, cs: CSSStyleDeclaration) => {
    const r = el.getBoundingClientRect();
    if (mark) el.setAttribute('data-ars-hide', '');
    if (r.width < minBlock || r.height < 2) return;
    const b = clip(r.left - rr.left, r.top - rr.top, r.width, r.height);
    if (b) blocks.push({ ...b, r: radiusOf(cs, r), abs: cs.position === 'absolute' || cs.position === 'fixed' });
  };

  // the visible window of an element: clipped by every overflow-hidden ancestor up to the root
  // (a line-clamped paragraph still reports its hidden lines; they must not become bars)
  const clips = new Map<Element, Box | null>();
  const visibleBox = (el: Element): Box | null => {
    if (el === root || !el.parentElement) return { x: 0, y: 0, w: W, h: H };
    if (clips.has(el)) return clips.get(el)!;
    let box = visibleBox(el.parentElement);
    const cs = getComputedStyle(el);
    if (box && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) {
      const r = el.getBoundingClientRect();
      const x0 = Math.max(box.x, r.left - rr.left), y0 = Math.max(box.y, r.top - rr.top);
      const x1 = Math.min(box.x + box.w, r.right - rr.left), y1 = Math.min(box.y + box.h, r.bottom - rr.top);
      box = x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
    }
    clips.set(el, box);
    return box;
  };
  const within = (b: Box | null, v: Box | null): Box | null => {
    if (!b || !v) return null;
    const x0 = Math.max(b.x, v.x), y0 = Math.max(b.y, v.y), x1 = Math.min(b.x + b.w, v.x + v.w), y1 = Math.min(b.y + b.h, v.y + v.h);
    // a text line that's mostly hidden (the clamped 4th line) is dropped, not drawn as a sliver
    return x1 - x0 >= 2 && y1 - y0 >= Math.min(b.h * 0.6, b.h - 1) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  };

  const walk = (el: Element) => {
    for (const node of Array.from(el.childNodes)) {
      if (node.nodeType === 3) {
        if (!/\S/.test(node.nodeValue || '')) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
        range.selectNodeContents(node);
        for (const r of Array.from(range.getClientRects())) {
          if (r.width < 2 || r.height < 2) continue;
          const b = within(clip(r.left - rr.left, r.top - rr.top, r.width, r.height), visibleBox(el));
          if (b) lines.push({ ...b, fs });
        }
        continue;
      }
      if (node.nodeType !== 1) continue;
      const c = node as HTMLElement;
      const hint = c.getAttribute('data-skeleton');
      if (hint === 'ignore') continue;
      const cs = getComputedStyle(c);
      const tag = c.tagName.toUpperCase();
      // in mark mode, things this measure hid on an earlier pass still count
      const ours = mark && (c.hasAttribute('data-ars-hide') || MEDIA.has(tag));
      if (cs.display === 'none' || cs.opacity === '0' || (cs.visibility === 'hidden' && !ours)) continue;
      // media, and anything already ASCII (a nested skeleton, ASCII art): one block
      if (hint === 'block' || MEDIA.has(tag) || c.matches('.ars,[data-ascii-skeleton]')) { block(c, cs); continue; }
      if (hint !== 'text') {
        // buttons, and small things with their own fill (chips, badges, pills): one block in their own shape
        const filled = !transparent(cs.backgroundColor) || cs.backgroundImage !== 'none';
        const r = c.getBoundingClientRect();
        const small = r.height <= 56 && r.width < W * 0.7;
        if (CONTROL.has(tag) || c.getAttribute('role') === 'button' || (filled && small)) { block(c, cs); continue; }
        if (cs.backgroundImage !== 'none' && !c.textContent?.trim()) { block(c, cs); continue; } // a background-image picture
      }
      walk(c);
    }
  };
  walk(root);

  // text fragments on the same visual line (bold words, links, spans) join into one bar
  lines.sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2) || a.x - b.x);
  const merged: Line[] = [];
  for (const l of lines) {
    const m = merged[merged.length - 1];
    if (m && Math.abs(m.y + m.h / 2 - (l.y + l.h / 2)) < Math.min(m.h, l.h) * 0.5 && l.x - (m.x + m.w) < Math.max(m.fs, l.fs) * 1.2 && l.x >= m.x) {
      const x1 = Math.max(m.x + m.w, l.x + l.w), y0 = Math.min(m.y, l.y), y1 = Math.max(m.y + m.h, l.y + l.h);
      m.w = x1 - m.x; m.y = y0; m.h = y1 - y0; m.fs = Math.max(m.fs, l.fs);
    } else merged.push({ ...l });
  }

  const pct = (v: number) => +((v / W) * 100).toFixed(2);
  const items: SkeletonLayoutItem[] = [
    ...blocks.map((b) => {
      // a picture behind the content (covers most of the box, other things sit on it): a backdrop, drawn faint
      const inside = (o: Box) => o !== b && o.x >= b.x - 1 && o.y >= b.y - 1 && o.x + o.w <= b.x + b.w + 1 && o.y + o.h <= b.y + b.h + 1;
      // …or a picture laid absolutely over/under other content (a decoration, a hero image behind text)
      const hits = (o: Box) => o !== b && o.x < b.x + b.w && o.x + o.w > b.x && o.y < b.y + b.h && o.y + o.h > b.y;
      const others = [...blocks, ...merged];
      const backdrop = (b.w * b.h >= W * H * 0.6 && others.filter(inside).length >= 2) || (!!b.abs && others.filter(hits).length >= 2);
      return [backdrop ? 2 : 1, pct(b.x), Math.round(b.y), pct(b.w), Math.round(b.h), b.r < 0 ? -1 : Math.round(b.r)] as SkeletonLayoutItem;
    }),
    ...merged.map((l) => {
      // a bar about as tall as the letters, centred in the line box
      const bh = Math.max(4, Math.min(l.h, Math.round(l.fs * textHeight)));
      return [0, pct(l.x), Math.round(l.y + (l.h - bh) / 2), pct(l.w), bh] as SkeletonLayoutItem;
    }),
  ];
  return { h: Math.round(rr.height), w: Math.round(W), items };
}
