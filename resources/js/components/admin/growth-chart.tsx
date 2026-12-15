import { useId } from 'react';

type Series = { values: number[]; color: string; label: string };

type Props = {
    labels: string[];
    series: Series[];
    height?: number;
};

const WIDTH = 600;

/** Smooth path through the points (Catmull-Rom converted to cubic Béziers). */
function smoothPath(points: [number, number][]): string {
    if (points.length < 2) {
        return '';
    }

    let d = `M ${points[0][0]} ${points[0][1]}`;

    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i - 1] ?? points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] ?? p2;
        const c1x = p1[0] + (p2[0] - p0[0]) / 6;
        const c1y = p1[1] + (p2[1] - p0[1]) / 6;
        const c2x = p2[0] - (p3[0] - p1[0]) / 6;
        const c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
    }

    return d;
}

/**
 * Dependency-free area chart for the dashboard's registration growth.
 * The data table below it carries the same numbers for screen readers.
 */
export function GrowthChart({ labels, series, height = 200 }: Props) {
    const id = useId();
    const max = Math.max(1, ...series.flatMap((s) => s.values)) * 1.15;
    const padTop = 10;
    const toPoints = (values: number[]): [number, number][] =>
        values.map((v, i) => [
            (i / Math.max(values.length - 1, 1)) * WIDTH,
            padTop + (1 - v / max) * (height - padTop),
        ]);

    return (
        <figure>
            <div className="relative">
                <svg
                    viewBox={`0 0 ${WIDTH} ${height}`}
                    className="h-52 w-full overflow-visible"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                >
                    <defs>
                        {series.map((s, i) => (
                            <linearGradient
                                key={s.label}
                                id={`${id}-fill-${i}`}
                                x1="0"
                                x2="0"
                                y1="0"
                                y2="1"
                            >
                                <stop
                                    offset="0%"
                                    stopColor={s.color}
                                    stopOpacity={i === 0 ? 0.28 : 0.2}
                                />
                                <stop
                                    offset="100%"
                                    stopColor={s.color}
                                    stopOpacity={0}
                                />
                            </linearGradient>
                        ))}
                    </defs>

                    {[0.25, 0.5, 0.75].map((f) => (
                        <line
                            key={f}
                            x1={0}
                            x2={WIDTH}
                            y1={height * f}
                            y2={height * f}
                            stroke="#e2e8f0"
                            strokeDasharray="4 6"
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}
                    <line
                        x1={0}
                        x2={WIDTH}
                        y1={height}
                        y2={height}
                        stroke="#e2e8f0"
                        vectorEffect="non-scaling-stroke"
                    />

                    {series.map((s, i) => {
                        const points = toPoints(s.values);
                        const line = smoothPath(points);

                        return (
                            <g key={s.label}>
                                <path
                                    d={`${line} L ${WIDTH} ${height} L 0 ${height} Z`}
                                    fill={`url(#${id}-fill-${i})`}
                                />
                                <path
                                    d={line}
                                    fill="none"
                                    stroke={s.color}
                                    strokeWidth={i === 0 ? 3 : 2.5}
                                    strokeLinecap="round"
                                    vectorEffect="non-scaling-stroke"
                                />
                            </g>
                        );
                    })}
                </svg>
                {series.map((s) => {
                    const last = toPoints(s.values).at(-1);

                    return last ? (
                        <span
                            key={s.label}
                            className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
                            style={{
                                left: `${(last[0] / WIDTH) * 100}%`,
                                top: `${(last[1] / height) * 100}%`,
                                backgroundColor: s.color,
                            }}
                        />
                    ) : null;
                })}
            </div>

            <div className="mt-3 flex justify-between text-xs text-slate-500">
                {labels.map((label) => (
                    <span key={label}>{label}</span>
                ))}
            </div>

            <table className="sr-only">
                <caption>Pendaftar per periode</caption>
                <thead>
                    <tr>
                        <th>Periode</th>
                        {series.map((s) => (
                            <th key={s.label}>{s.label}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {labels.map((label, i) => (
                        <tr key={label}>
                            <td>{label}</td>
                            {series.map((s) => (
                                <td key={s.label}>{s.values[i]}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </figure>
    );
}
