import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Copy01Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import type { SkeletonVariant } from "ascii-reveal";
import { AutoSkeleton } from "ascii-reveal/auto";
import { DemoPlayer, DemoProfile, DemoStory, PROFILE } from "../App";
import { Icon, useCopy } from "../site/shared";
import { Ctl, Highlight, Seg } from "./ui";

/* Skeleton page: the hand-made skeleton next to the auto one, on the homepage demo cards. */

type Card = "profile" | "player" | "story";
type Net = "2s" | "never";

const REAL: Record<Card, (v: SkeletonVariant) => ReactNode> = {
    profile: (v) => <DemoProfile data={PROFILE} variant={v} seed={3} />,
    player: (v) => <DemoPlayer ready variant={v} />,
    story: (v) => <DemoStory ready variant={v} />,
};
const HAND: Record<Card, (v: SkeletonVariant) => ReactNode> = {
    profile: (v) => <DemoProfile data={null} variant={v} seed={3} />,
    player: (v) => <DemoPlayer ready={false} variant={v} />,
    story: (v) => <DemoStory ready={false} variant={v} />,
};

/* The skeleton branches of the demo cards (demo/src/App.tsx), as written by hand. Each also needs a few CSS rules
   in cards.css to size its pieces (16 in total). */
const HAND_CODE: Record<Card, string> = {
    profile: `<div className="dcard">
    <div className="dc-cover">
        <AsciiSkeleton rows={26} className="dc-fill" />
    </div>
    <div className="dc-body">
        <div className="dc-head">
            <span className="dc-avatar dc-avatar-skel">
                <AsciiSkeleton rows={5} width="100%" height="100%" circle />
            </span>
            <AsciiSkeleton rows={2} width={72} height={30} className="dc-btn-sk" />
        </div>
        <div className="dc-id">
            <AsciiSkeleton lines={2} widths={["55%", "40%"]} className="dc-skel-id" />
        </div>
        <div className="dc-stats">
            {[0, 1, 2].map((i) => (
                <div key={i}>
                    <AsciiSkeleton lines={2} widths={["60%", "45%"]} className="dc-skel-stat" />
                </div>
            ))}
        </div>
    </div>
</div>`,
    player: `<div className="dcard np">
    <div className="np-art">
        <AsciiSkeleton rows={9} className="dc-fill" />
    </div>
    <div className="np-main">
        <p className="np-label">Now playing</p>
        <div className="np-id">
            <AsciiSkeleton lines={2} widths={["70%", "45%"]} className="np-skel" />
        </div>
        <AsciiSkeleton lines={1} widths={["100%"]} className="np-bar-sk" />
        <div className="np-times">
            <AsciiSkeleton lines={1} widths={["28px"]} />
            <AsciiSkeleton lines={1} widths={["28px"]} />
        </div>
        <div className="np-ctrl">
            <AsciiSkeleton rows={1} width={14} height={12} className="np-ic-sk" />
            <AsciiSkeleton rows={3} width={32} height={32} circle />
            <AsciiSkeleton rows={1} width={14} height={12} className="np-ic-sk" />
        </div>
    </div>
</div>`,
    story: `<div className="dcard story is-loading">
    <AsciiSkeleton rows={30} className="st-bg st-bg-sk" />
    <div className="st-top">
        <AsciiSkeleton rows={3} width={32} height={32} className="st-logo-sk" />
        <div className="st-skel-co">
            <AsciiSkeleton lines={2} widths={["46%", "78%"]} />
        </div>
    </div>
    <div className="st-skel-quote">
        <AsciiSkeleton lines={2} widths={["100%", "70%"]} />
    </div>
    <div className="st-foot">
        <AsciiSkeleton rows={3} width={28} height={28} circle />
        <div className="st-skel-by">
            <AsciiSkeleton lines={1} widths={["55%"]} />
        </div>
    </div>
</div>`,
};
const AUTO_CODE: Record<Card, string> = {
    profile: `<AutoSkeleton>
    <ProfileCard user={placeholderUser} />
</AutoSkeleton>`,
    player: `<AutoSkeleton>
    <PlayerCard track={placeholderTrack} />
</AutoSkeleton>`,
    story: `<AutoSkeleton>
    <StoryCard story={placeholderStory} />
</AutoSkeleton>`,
};
const IMPORT = 'import { AutoSkeleton } from "ascii-reveal/auto";';
const lines = (s: string) => s.split("\n").length;
/** The docs show snippets with 2-space indents. */
const two = (s: string) => s.replace(/^(?: {4})+/gm, (m) => "  ".repeat(m.length / 4));

/** One side of the comparison: skeleton while loading, then the real card; reports how far the card jumped. */
function Pane({ title, ready, skeleton, real }: { title: string; ready: boolean; skeleton: ReactNode; real: ReactNode }) {
    const box = useRef<HTMLDivElement>(null);
    const before = useRef(0);
    const [jump, setJump] = useState<number | null>(null);
    // height of the skeleton, taken right before the data replaces it
    useLayoutEffect(() => {
        const el = box.current;
        if (!el) return;
        if (!ready) {
            setJump(null);
            const id = requestAnimationFrame(() => (before.current = el.getBoundingClientRect().height));
            return () => cancelAnimationFrame(id);
        }
        // images in the real card have fixed sizes, so the height is final on the first frame
        setJump(Math.round(el.getBoundingClientRect().height - before.current));
    }, [ready]);
    return (
        <div className="ac-pane">
            <div className="ac-head">
                <span className="label">{title}</span>
                <span className={`ac-jump${jump === null ? "" : jump === 0 ? " is-ok" : " is-bad"}`} aria-live="polite">
                    {jump === null ? "Waiting for data" : jump === 0 ? "No jump" : `Jumps ${jump > 0 ? "+" : ""}${jump} px`}
                </span>
            </div>
            <div className="ac-card" ref={box}>
                {ready ? real : skeleton}
            </div>
        </div>
    );
}

function CodePane({ title, note, code }: { title: string; note: string; code: string }) {
    const c = useCopy(code);
    return (
        <div className="ac-code">
            <div className="ac-head">
                <span className="label">{title}</span>
                <span className="ac-count">{note}</span>
            </div>
            <div className="code">
                <button type="button" className="copy" onClick={c.copy} aria-label={`Copy ${title} code`}>
                    <Icon icon={Copy01Icon} size={12} stroke={1.8} /> {c.done || "Copy"}
                </button>
                <pre>
                    <code>
                        <Highlight code={code} />
                    </code>
                </pre>
            </div>
        </div>
    );
}

export function AutoCompare() {
    const [card, setCard] = useState<Card>("profile");
    const [variant, setVariant] = useState<SkeletonVariant>("dither");
    const [net, setNet] = useState<Net>("2s");
    const [view, setView] = useState<"compare" | "code">("compare");
    const [run, setRun] = useState(0);
    const [ready, setReady] = useState(false);
    useEffect(() => {
        setReady(false);
        if (net === "never") return;
        const id = window.setTimeout(() => setReady(true), 2000);
        return () => clearTimeout(id);
    }, [run, card, variant, net]);
    const replay = () => {
        setView("compare");
        setRun((r) => r + 1);
    };
    return (
        <div className="pv ac">
            <div className="pv-bar">
                <div className="seg soft" role="tablist" aria-label="View">
                    {(["compare", "code"] as const).map((v) => (
                        <button key={v} type="button" role="tab" aria-selected={view === v} aria-pressed={view === v} onClick={() => setView(v)}>
                            {v === "compare" ? "Compare" : "Code"}
                        </button>
                    ))}
                </div>
                <div className="pv-tools">
                    <button type="button" className="icon-btn" onClick={replay} aria-label="Replay" title="Replay">
                        <Icon icon={RefreshIcon} size={18} />
                    </button>
                </div>
            </div>
            {view === "compare" ? (
                <div className="ac-stage">
                    <Pane key={`h${card}${run}`} title="Hand-made" ready={ready} skeleton={HAND[card](variant)} real={REAL[card](variant)} />
                    <Pane
                        key={`a${card}${run}`}
                        title="Auto"
                        ready={ready}
                        skeleton={<AutoSkeleton variant={variant}>{REAL[card](variant)}</AutoSkeleton>}
                        real={REAL[card](variant)}
                    />
                </div>
            ) : (
                <div className="ac-stage is-code">
                    <CodePane title="Auto" note={`${lines(AUTO_CODE[card])} lines`} code={`${IMPORT}\n\n${two(AUTO_CODE[card])}`} />
                    <CodePane title="Hand-made" note={`${lines(HAND_CODE[card])} lines + 16 CSS rules`} code={two(HAND_CODE[card])} />
                </div>
            )}
            <div className="pv-controls" role="group" aria-label="Auto skeleton controls">
                <Ctl label="Card">
                    <Seg value={card} set={setCard} label="Card" options={[["profile", "Profile"], ["player", "Player"], ["story", "Story"]]} />
                </Ctl>
                <Ctl label="Variant">
                    <Seg
                        value={variant}
                        set={setVariant}
                        label="Variant"
                        options={[["dither", "Dither"], ["scan", "Scan"], ["braille", "Braille"], ["terminal", "Terminal"]]}
                    />
                </Ctl>
                <Ctl label="Data">
                    <Seg value={net} set={setNet} label="Data arrives" options={[["2s", "After 2 s"], ["never", "Never"]]} />
                </Ctl>
                <button type="button" className="btn btn-primary btn-sm pv-replay" onClick={replay}>
                    <Icon icon={RefreshIcon} size={16} /> Replay
                </button>
            </div>
        </div>
    );
}

export const AUTO_PROPS = [
    { name: "children", type: "ReactNode", def: "–", desc: "Your real component, rendered with placeholder data. Its shell (card, background, borders) stays; its content becomes ASCII bars." },
    { name: "variant", type: "'dither' | 'scan' | 'braille' | 'terminal'", def: "'dither'", desc: "Glyph style, same as AsciiSkeleton." },
    { name: "layout", type: "string", def: "–", desc: "A saved layout. Paints in shape on the first frame, even from server HTML, and skips measuring until after paint." },
    { name: "copy", type: "boolean", def: "false", desc: "Development helper: shows a Copy layout button that copies the layout attribute." },
    { name: "onMeasure", type: "(layout, code) => void", def: "–", desc: "Called with each new measured layout." },
    { name: "animate", type: "boolean", def: "true", desc: "Shimmer." },
    { name: "data-skeleton", type: "'ignore' | 'block' | 'text'", def: "–", desc: "Put it on any element inside: skip it, draw it as one block, or always read it as text lines." },
];
