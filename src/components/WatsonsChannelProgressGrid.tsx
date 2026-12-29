import {
  SimChannel,
  WATSONS_PASS_THRESHOLD,
  WatsonsChannelSummary,
  WatsonsDashboardTelemetry,
} from '../data/watsonsSimulations';

interface WatsonsChannelProgressGridProps {
  telemetry: WatsonsDashboardTelemetry;
  onPracticeChannel?: (channel: SimChannel) => void;
}

const CHANNEL_META: {
  channel: SimChannel;
  fallbackLabel: WatsonsChannelSummary['label'];
  fallbackAssigned: number;
}[] = [
  { channel: 'Voice', fallbackLabel: 'Hotline', fallbackAssigned: 1 },
  { channel: 'Chat', fallbackLabel: 'Live Chat', fallbackAssigned: 1 },
  { channel: 'Email', fallbackLabel: 'Ticketing', fallbackAssigned: 1 },
];

export function WatsonsChannelProgressGrid({
  telemetry,
  onPracticeChannel,
}: WatsonsChannelProgressGridProps) {
  const overallScore =
    typeof telemetry.overallScore === 'number' ? telemetry.overallScore : null;
  const passedAttempts = telemetry.passedAttempts ?? 0;
  const failedAttempts = telemetry.failedAttempts ?? 0;

  return (
    <section className="glass-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Watsons Channel Progress &amp; Attempts
          </h2>
          <p className="text-xs text-slate-600">
            Live breakdown across Hotline (Voice), Live Chat (Chat), and
            Ticketing (Email) • Target {WATSONS_PASS_THRESHOLD}%
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-xl bg-white/80 border border-white px-3 py-1 text-slate-800">
            Overall: {overallScore !== null ? `${overallScore}%` : '—'}
          </span>
          <span className="rounded-xl bg-emerald-50/90 border border-emerald-300 px-3 py-1 text-emerald-900">
            Passed: {passedAttempts}
          </span>
          <span className="rounded-xl bg-rose-50/90 border border-rose-300 px-3 py-1 text-rose-900">
            Failed: {failedAttempts}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {CHANNEL_META.map(({ channel, fallbackLabel, fallbackAssigned }) => {
          const raw = telemetry.byChannel?.[channel];
          const ch: WatsonsChannelSummary = {
            channel,
            label: raw?.label ?? fallbackLabel,
            completedScenarios: raw?.completedScenarios ?? 0,
            assignedScenarios: raw?.assignedScenarios ?? fallbackAssigned,
            attempts: raw?.attempts ?? 0,
            passedAttempts: raw?.passedAttempts ?? 0,
            failedAttempts: raw?.failedAttempts ?? 0,
            avgScore: typeof raw?.avgScore === 'number' ? raw.avgScore : null,
            latestScore:
              typeof raw?.latestScore === 'number' ? raw.latestScore : null,
          };

          const progressPct =
            ch.assignedScenarios > 0
              ? Math.min(
                  100,
                  Math.round((ch.completedScenarios / ch.assignedScenarios) * 100)
                )
              : 0;

          return (
            <div
              key={channel}
              className="rounded-2xl bg-white/65 border border-white/85 p-4 flex flex-col justify-between gap-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-[#6b3be0]">
                    {channel} • {ch.label}
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-0.5">
                    {ch.avgScore !== null ? `${ch.avgScore}%` : '—'}
                  </div>
                </div>
                <span className="rounded-lg bg-purple-500/15 border border-white px-2.5 py-1 text-[11px] font-semibold text-purple-950">
                  {ch.completedScenarios}/{ch.assignedScenarios} cleared
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>Progress</span>
                  <span>{progressPct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/80 overflow-hidden border border-white">
                  <div
                    style={{ width: `${progressPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#6b3be0] to-[#7e4cf6] transition-all duration-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1 border-t border-white/70">
                <div>
                  <div className="text-[10px] text-slate-500">Attempts</div>
                  <div className="font-bold text-slate-900">{ch.attempts}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Passed</div>
                  <div className="font-bold text-emerald-700">
                    {ch.passedAttempts}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Failed</div>
                  <div className="font-bold text-rose-700">
                    {ch.failedAttempts}
                  </div>
                </div>
              </div>

              {onPracticeChannel && (
                <button
                  type="button"
                  onClick={() => onPracticeChannel(channel)}
                  className="glass-btn w-full rounded-xl py-1.5 text-xs font-semibold text-[#6b3be0] hover:bg-white/90 transition cursor-pointer"
                >
                  Practice {channel} →
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}