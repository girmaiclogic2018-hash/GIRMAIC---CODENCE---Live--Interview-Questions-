import { Mic, Trash2 } from 'lucide-react';
import type { SavedSession } from '../types.ts';
import { formatDuration } from '../lib/speechMetrics.ts';
import { getInterviewTypeById } from '../data/interviewTypes.ts';

interface HistoryViewProps {
  sessions: SavedSession[];
  onOpenSession: (session: SavedSession) => void;
  onDeleteSession: (id: string) => void;
  onStartNew: () => void;
}

export function HistoryView({
  sessions,
  onOpenSession,
  onDeleteSession,
  onStartNew,
}: HistoryViewProps) {
  if (sessions.length === 0) {
    return (
      <div className="mx-auto max-w-[760px] px-6 py-20 lg:px-8 text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Your practice history is empty
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary max-w-[50ch] mx-auto">
          Every completed voice interview is saved locally in your browser so you can track speaking pace, filler rate, and structure scores over time.
        </p>
        <button
          type="button"
          onClick={onStartNew}
          className="mt-7 inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover cursor-pointer transition-colors"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          <span>Start First Interview</span>
        </button>
      </div>
    );
  }

  // Chronological order for compact SVG trend sparkline
  const chrono = [...sessions].reverse();
  const chartW = 560;
  const chartH = 92;
  const maxPace = Math.max(185, ...chrono.map((s) => s.metrics.averageWpm + 15));
  const minPace = 70;
  const toX = (i: number) => (chrono.length === 1 ? chartW / 2 : 16 + (i / (chrono.length - 1)) * (chartW - 32));
  const toY = (wpm: number) => {
    const clamped = Math.max(minPace, Math.min(maxPace, wpm));
    return 12 + ((maxPace - clamped) / (maxPace - minPace)) * (chartH - 28);
  };
  const pathD = chrono
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(s.metrics.averageWpm).toFixed(1)}`)
    .join(' ');

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-10 lg:px-8 space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
            Session history
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            {sessions.length} saved {sessions.length === 1 ? 'session' : 'sessions'} stored locally in this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover cursor-pointer transition-colors whitespace-nowrap"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          <span>New session</span>
        </button>
      </div>

      {/* Pace Trend Sparkline when >= 2 sessions */}
      {sessions.length >= 2 && (
        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="font-display text-sm font-semibold text-ink">
              Average speaking pace trend (WPM)
            </h2>
            <span className="text-xs text-ink-muted">Target band: 120–155 WPM</span>
          </div>
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-24"
            role="img"
            aria-label="Average speaking pace trend across saved sessions"
          >
            <rect
              x={16}
              y={toY(155)}
              width={chartW - 32}
              height={Math.max(4, toY(120) - toY(155))}
              fill="#EBF3EE"
            />
            <path d={pathD} fill="none" stroke="#0F5132" strokeWidth={2} strokeLinejoin="round" />
            {chrono.map((s, i) => (
              <circle key={s.id} cx={toX(i)} cy={toY(s.metrics.averageWpm)} r={4} fill="#A67C2E" stroke="#FAF7F1" strokeWidth={1.2} />
            ))}
          </svg>
        </section>
      )}

      {/* Clean Compact Data Table */}
      <div className="overflow-x-auto border-y border-line">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs font-medium text-ink-muted">
              <th className="py-3 pr-4">Date</th>
              <th className="py-3 px-4">Role & track</th>
              <th className="py-3 px-4 text-right">Duration</th>
              <th className="py-3 px-4 text-right">Avg pace</th>
              <th className="py-3 px-4 text-right">Fillers/min</th>
              <th className="py-3 px-4 text-right">Clarity</th>
              <th className="py-3 px-4 text-right">Structure</th>
              <th className="py-3 pl-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sessions.map((s) => (
              <tr
                key={s.id}
                onClick={() => onOpenSession(s)}
                className="group cursor-pointer hover:bg-surface transition-colors"
              >
                <td className="py-3.5 pr-4 whitespace-nowrap text-ink-secondary tabular-nums">
                  {new Date(s.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </td>
                <td className="py-3.5 px-4">
                  <div className="font-medium text-ink group-hover:text-accent transition-colors">
                    {s.role}
                  </div>
                  <div className="text-xs text-ink-muted">
                    {s.languageName || 'English'} · {getInterviewTypeById(s.track).label} · {s.level === 'staff' ? 'Staff+' : s.level} · {s.coachName}
                  </div>
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-ink-secondary tabular-nums whitespace-nowrap">
                  {formatDuration(s.metrics.totalDurationSec)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-ink tabular-nums whitespace-nowrap">
                  {s.metrics.averageWpm} wpm
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-ink-secondary tabular-nums whitespace-nowrap">
                  {s.metrics.fillersPerMinute}
                </td>
                <td className="py-3.5 px-4 text-right font-mono font-medium text-ink tabular-nums whitespace-nowrap">
                  {s.feedback.scores.clarity}/5
                </td>
                <td className="py-3.5 px-4 text-right font-mono font-medium text-ink tabular-nums whitespace-nowrap">
                  {s.feedback.scores.structure}/5
                </td>
                <td
                  className="py-3.5 pl-4 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    aria-label={`Delete session for ${s.role}`}
                    onClick={() => onDeleteSession(s.id)}
                    className="inline-flex items-center justify-center rounded p-1.5 text-ink-muted hover:text-red-700 hover:bg-red-50 cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
