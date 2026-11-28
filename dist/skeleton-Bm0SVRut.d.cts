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

/**
 * `[kind, x%, y px, width %, height px, radius px]` — kind 0 = text line, 1 = block (image, avatar, button),
 * 2 = backdrop (a background picture with content on top: drawn faint so the bars over it read). Radius -1 = circle.
 */
type SkeletonLayoutItem = [0 | 1 | 2, number, number, number, number, number?];
interface SkeletonLayout {
    /** Height in px. */
    h: number;
    /** Width in px at measure time (only used to keep lines proportional; the skeleton itself is fluid). */
    w?: number;
    items: SkeletonLayoutItem[];
}
declare function layoutToString(l: SkeletonLayout): string;

type SkeletonVariant = 'dither' | 'scan' | 'braille' | 'terminal';
interface SkeletonSpec {
    /** Glyph style. Default `dither`. */
    variant?: SkeletonVariant;
    /** Number of text lines. Default 3. */
    lines?: number;
    /** Line widths (CSS). Defaults to a natural paragraph shape. */
    widths?: (string | number)[];
    /** Rows of glyphs for a block (image/avatar) skeleton. Overrides `lines`. */
    rows?: number;
    /** Seed for the glyph pattern. */
    seed?: number;
    /** Include the stylesheet. Default true; set false when you've added `SKELETON_CSS` to the page once. */
    css?: boolean;
    /** Shimmer. Default true. Set false for long lists: a still glyph pattern paints as fast as a gray box. */
    animate?: boolean;
    /** A measured layout (from `measureSkeleton` / the auto skeleton's "copy" output). Overrides `lines` and `rows`. */
    layout?: string | SkeletonLayout;
}
/** HTML string for non-React use: `el.innerHTML = asciiSkeletonHTML({ lines: 3 })`, then `animateSkeletons()` to start the shimmer. */
declare function asciiSkeletonHTML(spec?: SkeletonSpec): string;

export { type SkeletonLayout as S, type SkeletonVariant as a, type SkeletonSpec as b, asciiSkeletonHTML as c, layoutToString as l };
