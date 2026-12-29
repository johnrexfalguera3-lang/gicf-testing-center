import { useEffect, useRef, useState } from 'react';
import { AgentDashboardData } from '../types/dashboard';
import {
  SimChannel,
  WatsonsDashboardTelemetry,
} from '../data/watsonsSimulations';
import { WatsonsChannelProgressGrid } from './WatsonsChannelProgressGrid';

interface AgentDashboardViewProps {
  data: AgentDashboardData;
  isAdmin?: boolean;
  isStaffView?: boolean;
  watsonsTelemetry?: WatsonsDashboardTelemetry | null;
  onPracticeChannel?: (channel: SimChannel) => void;
  onQuickAction: (
    action: 'open_simulation' | 'view_full_trend' | 'view_full_scenarios'
  ) => void;
}

interface TrendPoint {
  label: string;
  score: number;
  target: number;
  channel?: SimChannel;
}

function ProficiencyTrendLineChart({ points }: { points: TrendPoint[] }) {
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
  const padLeft = 38;
  const padRight = 18;
  const padTop = 24;
  const padBottom = 30;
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
    .map(
      (c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`
    )
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const targetY = toY(target);

  return (
    <div className="glass-card p-3 sm:p-4 overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[300px] h-44 overflow-visible"
        role="img"
        aria-label="Proficiency trend line graph"
      >
        <defs>
          <linearGradient id="watsonsTrendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7e4cf6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7e4cf6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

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

        {coords.map((pt, idx) => {
          const passed = pt.score >= pt.target;
          return (
            <g key={`${pt.label}-${pt.channel ?? 'run'}-${idx}`}>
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

export function AgentDashboardView({
  data,
  isAdmin = false,
  isStaffView = false,
  watsonsTelemetry = null,
  onPracticeChannel,
  onQuickAction,
}: AgentDashboardViewProps) {
  const { kpis, proficiencyTrend, scenarioBreakdown } = data;

  const normalizedAccount = data.accountName?.trim().toUpperCase() ?? '';
  const isRecruitmentTrack = normalizedAccount === 'SROCI';
  const isWatsonsTrack = normalizedAccount === 'WATSONS';
  const displayTrackLabel = isRecruitmentTrack ? 'RECRUITMENT' : data.lob;
  const hideCohortStage = isAdmin || isStaffView;

  const [trendChartMode, setTrendChartMode] = useState<'line' | 'bar'>('line');
  const [hoveredPreview, setHoveredPreview] = useState<
    'trend' | 'scenarios' | null
  >(null);
  const hoverTimerRef = useRef<number | null>(null);

  const clearHoverTimer = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  const handleHoverStart = (panel: 'trend' | 'scenarios') => {
    clearHoverTimer();
    hoverTimerRef.current = window.setTimeout(() => {
      setHoveredPreview(panel);
    }, 140);
  };

  const handleHoverEnd = () => {
    clearHoverTimer();
    setHoveredPreview(null);
  };

  useEffect(() => {
    return () => clearHoverTimer();
  }, []);

  const hasValidWatsonsChannels = Boolean(
    watsonsTelemetry &&
      watsonsTelemetry.byChannel &&
      watsonsTelemetry.byChannel.Voice &&
      watsonsTelemetry.byChannel.Chat &&
      watsonsTelemetry.byChannel.Email
  );

  const trendItems: TrendPoint[] =
    isWatsonsTrack &&
    watsonsTelemetry &&
    Array.isArray(watsonsTelemetry.trendRuns) &&
    watsonsTelemetry.trendRuns.length > 0
      ? watsonsTelemetry.trendRuns.map((run) => ({
          label: run.label,
          score: run.score,
          target: 80,
          channel: run.channel,
        }))
      : proficiencyTrend.map((point) => ({
          label: point.label,
          score: point.score,
          target: point.target ?? 80,
          channel: undefined,
        }));

  const maxBreakdown = Math.max(
    ...scenarioBreakdown.map((item) => item.completed),
    1
  );

  const btnMotion = 'sroci-alive-btn';
  const panelFade = 'sroci-fade-panel';
  const elevatedCard = 'sroci-liquid-elevated';
  const lightEdgeCard = 'sroci-light-edge';

  return (
    <div className={`space-y-5 ${panelFade}`}>
      {/* Header Card */}
      <div
        className={`glass-card ${elevatedCard} p-5 flex flex-wrap items-center justify-between gap-4`}
      >
        <div>
          {isAdmin ? (
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#7e4cf6]">
              <span className="rounded-full bg-[#7e4cf6]/15 px-2.5 py-0.5 text-[#6b3be0]">
                Admin
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#7e4cf6]">
              <span>{data.accountName}</span>
              <span>•</span>
              <span>{displayTrackLabel}</span>
              {!hideCohortStage && (
                <>
                  <span>•</span>
                  <span className="rounded-full bg-white/80 border border-white px-2.5 py-0.5 text-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                    {data.cohortStage}
                  </span>
                </>
              )}
            </div>
          )}
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Welcome back, {data.agentName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {isAdmin || isStaffView
              ? `${data.accountName} training & readiness overview.`
              : `${data.accountName} practice overview and readiness summary.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onQuickAction('open_simulation')}
          className={`rounded-xl bg-[#7e4cf6] px-4 py-2.5 text-xs font-semibold text-white border border-white/45 shadow-md shadow-[#7e4cf6]/25 transition-all duration-150 hover:bg-[#6b3be0] hover:border-white/80 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#7e4cf6]/35 active:scale-[0.97] active:ring-2 active:ring-[#7e4cf6]/40 cursor-pointer ${btnMotion}`}
        >
          Launch Simulation →
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`glass-card ${lightEdgeCard} p-5`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Completed Simulations
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {kpis.completedSimulations}
            </span>
            <span className="text-xs text-slate-600">
              / {kpis.assignedDrills} assigned
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            {kpis.totalAttempts} total attempts
            {isWatsonsTrack && watsonsTelemetry
              ? ` • ${watsonsTelemetry.failedAttempts ?? 0} failed`
              : ''}
          </div>
        </div>

        <div className={`glass-card ${lightEdgeCard} p-5`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Average Proficiency
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#7e4cf6]">
              {kpis.avgScorePercent}%
            </span>
            <span className="text-xs font-semibold text-emerald-800 bg-emerald-500/15 border border-white/70 rounded-full px-2 py-0.5">
              Target 80%
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            Pass rate: {kpis.passRatePercent}%
          </div>
        </div>

        <div className={`glass-card ${lightEdgeCard} p-5`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Passed Scenarios
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-700">
              {kpis.passedScenarios}
            </span>
            <span className="text-xs text-slate-600">cleared</span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            {kpis.activeModules} active modules
          </div>
        </div>

        <div className={`glass-card ${lightEdgeCard} p-5`}>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Needs Focus
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-amber-700">
              {kpis.needsRetake}
            </span>
            <span className="text-xs text-slate-600">
              {kpis.needsRetake === 1 ? 'scenario' : 'scenarios'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            Self-paced retry available
          </div>
        </div>
      </div>

      {/* Watsons Responsive Channel Progress (Voice / Chat / Email) */}
      {isWatsonsTrack && watsonsTelemetry && hasValidWatsonsChannels && (
        <WatsonsChannelProgressGrid
          telemetry={watsonsTelemetry}
          onPracticeChannel={onPracticeChannel}
        />
      )}

      {/* Charts & Scenario Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div
          onMouseLeave={handleHoverEnd}
          className={`glass-card ${elevatedCard} lg:col-span-7 p-5 space-y-4`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Proficiency Trend
              </h2>
              <p className="text-xs text-slate-600">
                Recent runs vs. {trendItems[0]?.target ?? 80}% target
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-white/65 border border-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setTrendChartMode('line')}
                  className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                    trendChartMode === 'line'
                      ? 'bg-[#7e4cf6] text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Line
                </button>
                <button
                  type="button"
                  onClick={() => setTrendChartMode('bar')}
                  className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                    trendChartMode === 'bar'
                      ? 'bg-[#7e4cf6] text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Bar
                </button>
              </div>
              <button
                type="button"
                onMouseEnter={() => handleHoverStart('trend')}
                onClick={() => onQuickAction('view_full_trend')}
                className={`glass-btn rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer ${btnMotion}`}
              >
                Details
              </button>
            </div>
          </div>

          {trendChartMode === 'line' ? (
            <ProficiencyTrendLineChart points={trendItems} />
          ) : (
            <div
              className={`glass-card ${lightEdgeCard} flex flex-wrap sm:grid sm:grid-cols-4 gap-3 min-h-[11rem] items-end p-4 overflow-x-auto`}
            >
              {trendItems.map((point, idx) => (
                <div
                  key={`${point.label}-${point.channel ?? 'base'}-${idx}`}
                  className="flex flex-col items-center justify-end h-full gap-1.5 min-w-[60px] flex-1"
                >
                  <span className="text-xs font-bold text-slate-800">
                    {point.score}%
                  </span>
                  <div className="w-full max-w-[40px] h-24 rounded-xl bg-white/60 border border-white/85 flex items-end p-0.5 overflow-hidden shadow-[inset_0_1px_2px_rgba(255,255,255,0.9)]">
                    <div
                      style={{ height: `${Math.min(point.score, 100)}%` }}
                      className={`w-full rounded-lg bg-gradient-to-t ${
                        point.score >= point.target
                          ? 'from-[#6b3be0] to-[#9b72ff]'
                          : 'from-amber-500 to-amber-300'
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-700 text-center">
                    {point.label}
                    {point.channel ? ` • ${point.channel[0]}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div
            className={`rounded-xl bg-white/75 border border-white px-3.5 py-2.5 text-xs text-slate-700 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95)] transition-all duration-300 ease-out ${
              hoveredPreview === 'trend'
                ? 'opacity-100 translate-y-0 max-h-24'
                : 'opacity-0 -translate-y-1 max-h-0 overflow-hidden py-0 border-transparent pointer-events-none'
            }`}
          >
            <span className="font-semibold text-[#6b3be0]">
              {isAdmin ? 'System-wide' : data.accountName} Trend Snapshot:
            </span>{' '}
            Latest run reached{' '}
            <strong>
              {trendItems[trendItems.length - 1]?.score ?? 90}%
            </strong>{' '}
            against the {trendItems[0]?.target ?? 80}% readiness target.
          </div>
        </div>

        <div
          onMouseLeave={handleHoverEnd}
          className={`glass-card ${elevatedCard} lg:col-span-5 p-5 space-y-4`}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Scenario Breakdown
              </h2>
              <p className="text-xs text-slate-600">
                {isAdmin ? 'System-wide' : data.accountName} practice runs by topic
              </p>
            </div>
            <button
              type="button"
              onMouseEnter={() => handleHoverStart('scenarios')}
              onClick={() => onQuickAction('view_full_scenarios')}
              className={`glass-btn rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer ${btnMotion}`}
            >
              Practice All
            </button>
          </div>

          <div className={`glass-card ${lightEdgeCard} space-y-3 p-4`}>
            {scenarioBreakdown.map((item) => {
              const widthPercent = Math.round(
                (item.completed / maxBreakdown) * 100
              );
              return (
                <div key={item.scenario} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {item.scenario}
                    </span>
                    <span className="text-slate-600 font-medium">
                      {item.completed}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/65 border border-white/80 overflow-hidden">
                    <div
                      style={{ width: `${widthPercent}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#6b3be0] to-[#9b72ff]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={`rounded-xl bg-white/75 border border-white px-3.5 py-2.5 text-xs text-slate-700 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95)] transition-all duration-300 ease-out ${
              hoveredPreview === 'scenarios'
                ? 'opacity-100 translate-y-0 max-h-24'
                : 'opacity-0 -translate-y-1 max-h-0 overflow-hidden py-0 border-transparent pointer-events-none'
            }`}
          >
            <span className="font-semibold text-[#6b3be0]">
              {isAdmin ? 'System-wide' : data.accountName} Topic Focus:
            </span>{' '}
            Tracks completed practice runs by scenario category so learners and
            leads can spot gaps quickly.
          </div>
        </div>
      </div>
    </div>
  );
}