import { SimChannel } from '../data/watsonsSimulations';

export interface TrendPoint {
  label: string;
  score: number;
  target?: number;
  channel?: SimChannel;
}

interface ProficiencyTrendLineProps {
  points: TrendPoint[];
}

export function ProficiencyTrendLine({ points }: ProficiencyTrendLineProps) {
  const target = points[0]?.target ?? 80;

  if (points.length === 0) {
    return (
      <div className="glass-card flex h-44 items-center justify-center p-4 text-xs text-slate-600">
        No simulation runs recorded yet.
      </div>
    );
  }

  const width = 560;
  const height = 176;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const toX = (i: number) =>
    points.length === 1
      ? padLeft + plotW / 2
      : padLeft + (i / (points.length - 1)) * plotW;

  const toY = (score: number) => {
    const clamped = Math.max(0, Math.min(100, score));
    return padTop + (1 - clamped / 100) * plotH;
  };

  const coords = points.map((pt, i) => ({
    ...pt,
    x: toX(i),
    y: toY(pt.score),
  }));

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const targetY = toY(target);

  return (
    <div className="glass-card p-3 sm:p-4">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 overflow-visible"
        role="img"
        aria-label="Proficiency trend line graph"
      >
        <defs>
          <linearGradient id="watsonsTrendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7e4cf6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7e4cf6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 50, 100].map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="rgba(100, 116, 139, 0.22)"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#64748b"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {/* Target threshold line (80%) */}
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={targetY}
          y2={targetY}
          stroke="#059669"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <text
          x={width - padRight}
          y={targetY - 5}
          textAnchor="end"
          fontSize="10"
          fontWeight="600"
          fill="#047857"
        >
          Target {target}%
        </text>

        {/* Area fill + line */}
        {areaPath && <path d={areaPath} fill="url(#watsonsTrendArea)" />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#6b3be0"
            strokeWidth="2.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Data points & labels */}
        {coords.map((pt) => {
          const passed = pt.score >= target;
          return (
            <g key={`${pt.label}-${pt.channel ?? 'run'}`}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="5"
                fill={passed ? '#6b3be0' : '#d97706'}
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text
                x={pt.x}
                y={pt.y - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#0f172a"
              >
                {pt.score}%
              </text>
              <text
                x={pt.x}
                y={height - 6}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="500"
                fill="#334155"
              >
                {pt.label}
                {pt.channel ? ` (${pt.channel[0]})` : ''}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}