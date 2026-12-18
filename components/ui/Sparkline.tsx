import { toNL } from "@/lib/dates";

export type SparkPoint = { start: Date; end: Date; value: number; label: string };

const W = 200;
const H = 36;
const PAD = 3;

/**
 * Small trend line under a number. No axes: it only shows the shape (rising, falling, a peak).
 * Hover over a point to see its period and value.
 */
export default function Sparkline({ points, caption }: { points: SparkPoint[]; caption: string }) {
    if (points.length < 2) return null;

    const values = points.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const x = (i: number) => PAD + (i / (points.length - 1)) * (W - 2 * PAD);
    const y = (v: number) => (max === min ? H / 2 : H - PAD - ((v - min) / (max - min)) * (H - 2 * PAD));

    const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ");
    const area = `${line} L${x(points.length - 1).toFixed(1)} ${H} L${x(0).toFixed(1)} ${H} Z`;
    const slot = (W - 2 * PAD) / (points.length - 1);
    const last = points.length - 1;

    return (
        <figure className="flex flex-col gap-1">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-9 w-full overflow-visible" role="img" aria-label={caption}>
                <path d={area} fill="#E8B84A" opacity={0.08} />
                <path d={line} fill="none" stroke="#E8B84A" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                {points.map((p, i) => (
                    <g key={i} className="group">
                        {/* wide invisible hit area per point, larger than the dot */}
                        <rect x={x(i) - slot / 2} y={0} width={slot} height={H} fill="transparent">
                            <title>{`${toNL(p.start)}${p.end > p.start ? ` – ${toNL(p.end)}` : ""}: ${p.label}`}</title>
                        </rect>
                        <line x1={x(i)} x2={x(i)} y1={0} y2={H} stroke="white" strokeOpacity={0.25} vectorEffect="non-scaling-stroke" className="pointer-events-none opacity-0 group-hover:opacity-100" />
                    </g>
                ))}
                {/* end point: a zero-length line with round caps stays a circle when the svg is stretched */}
                <path d={`M${x(last).toFixed(1)} ${y(points[last].value).toFixed(1)}h0`} stroke="#E8B84A" strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <figcaption className="text-[11px] text-gray-500">{caption}</figcaption>
        </figure>
    );
}

/** Same height as a sparkline while it loads, so the card does not jump. */
export function SparklineSkeleton() {
    return (
        <div className="flex flex-col gap-1">
            <div className="h-9 w-full animate-pulse rounded bg-white/5" />
            <div className="h-3 w-24 animate-pulse rounded bg-white/5" />
        </div>
    );
}