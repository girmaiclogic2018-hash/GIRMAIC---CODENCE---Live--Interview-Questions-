import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Mic,
  MinusCircle,
  Search,
} from 'lucide-react';
import type { SavedSession } from '../types.ts';
import {
  buildMarkdownReport,
  formatDuration,
  formatScoreLabel,
  splitWithFillers,
} from '../lib/speechMetrics.ts';
import { PacingTimelineChart } from './PacingTimelineChart.tsx';
import { getLanguageByCode } from '../data/languages.ts';
import { getInterviewTypeById } from '../data/interviewTypes.ts';
import { TibebBand, TibebSectionRule } from './TibebMotif.tsx';

interface FeedbackViewProps {
  session: SavedSession | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  onStartNew: () => void;
  onRetryAnalysis: () => void;
  canRetry: boolean;
}

export function FeedbackView({
  session,
  isAnalyzing,
  analysisError,
  onStartNew,
  onRetryAnalysis,
  canRetry,
}: FeedbackViewProps) {
  const [speakerFilter, setSpeakerFilter] = useState<'all' | 'candidate' | 'interviewer'>('all');
  const [transcriptQuery, setTranscriptQuery] = useState('');

  const filteredTranscript = useMemo(() => {
    if (!session) return [];
    const q = transcriptQuery.trim().toLowerCase();
    return session.transcript.filter((t) => {
      if (speakerFilter !== 'all' && t.speaker !== speakerFilter) return false;
      if (q && !t.text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [session, speakerFilter, transcriptQuery]);

  if (isAnalyzing) {
    return (
      <div className="mx-auto max-w-[1120px] px-6 py-16 lg:px-8">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-accent">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Building your structured clarity & pacing report…</span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold text-ink">
            Analyzing transcript, pacing curve, and story structure
          </h1>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            Reviewing speaking speed per turn, filler-word drag, framework coverage, and drafting sharper rewrites from what you actually said.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-6 border-y border-line py-8 lg:grid-cols-4 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="space-y-2.5">
              <div className="h-3 w-20 rounded bg-surface-subtle" />
              <div className="h-8 w-16 rounded bg-surface-subtle" />
              <div className="h-3 w-full rounded bg-surface-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (analysisError && !session) {
    return (
      <div className="mx-auto max-w-[760px] px-6 py-20 lg:px-8">
        <div className="rounded-lg border border-red-200 bg-red-50 p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="font-display text-lg font-semibold text-red-950">
                Could not generate structured feedback
              </h1>
              <p className="mt-1 text-sm text-red-900 leading-relaxed">{analysisError}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                {canRetry && (
                  <button
                    type="button"
                    onClick={onRetryAnalysis}
                    className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 cursor-pointer"
                  >
                    Retry analysis
                  </button>
                )}
                <button
                  type="button"
                  onClick={onStartNew}
                  className="rounded-md border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer"
                >
                  Start a new session
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-[760px] px-6 py-20 lg:px-8 text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          No coaching report yet
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary max-w-[52ch] mx-auto">
          Complete a live voice mock interview to receive a turn-by-turn pacing chart, filler-word breakdown, STAR or technical framework coverage, and tighter answer rewrites.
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

  const { feedback, metrics } = session;
  const fillerEntries = Object.entries(metrics.fillerBreakdown).sort((a, b) => b[1] - a[1]);
  const maxFillerCount = fillerEntries[0]?.[1] || 1;

  const rubricItems = [
    { key: 'structure', label: 'Structure', score: feedback.scores.structure, note: feedback.scoreNotes.structure },
    { key: 'clarity', label: 'Clarity', score: feedback.scores.clarity, note: feedback.scoreNotes.clarity },
    { key: 'pacing', label: 'Pacing', score: feedback.scores.pacing, note: feedback.scoreNotes.pacing },
    { key: 'depth', label: 'Depth', score: feedback.scores.depth, note: feedback.scoreNotes.depth },
  ];

  const handleDownload = () => {
    const md = buildMarkdownReport(session);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `girmaic-cadence-feedback-${session.createdAt.slice(0, 10)}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1160px] px-6 py-10 lg:px-8 space-y-12">
      {/* Header & verdict */}
      <header className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-[70ch]">
          <p className="text-xs text-ink-muted mb-2 tabular-nums">
            {new Date(session.createdAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
            <span aria-hidden="true"> · </span>
            <span>{session.languageName || 'English'}</span>
            <span aria-hidden="true"> · </span>
            <span>{session.role}</span>
            <span aria-hidden="true"> · </span>
            <span>{getInterviewTypeById(session.track).label}</span>
            <span aria-hidden="true"> · </span>
            <span>{formatDuration(metrics.totalDurationSec)}</span>
          </p>
          <h1 className="headline-balance font-display text-3xl font-bold tracking-tight leading-tight text-ink">
            {feedback.headlineVerdict}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-secondary">
            {feedback.overallSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export report</span>
          </button>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover cursor-pointer transition-colors whitespace-nowrap"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span>Practice again</span>
          </button>
        </div>
      </header>

      {/* 4-Column Unboxed Rubric Strip */}
      <section aria-label="Coaching rubric scores" className="grid grid-cols-1 gap-6 border-y border-line py-7 sm:grid-cols-2 lg:grid-cols-4">
        {rubricItems.map((item) => (
          <div key={item.key} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">{item.label}</span>
              <span className="text-xs text-ink-muted">{formatScoreLabel(item.score)}</span>
            </div>
            <p className="font-mono text-3xl font-semibold text-ink tabular-nums">
              {item.score}<span className="text-base font-normal text-ink-muted">/5</span>
            </p>
            <p className="text-xs leading-relaxed text-ink-secondary">{item.note}</p>
          </div>
        ))}
      </section>

      {/* Pacing Curve + Acoustic Metrics */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
              Pacing timeline
            </h2>
            <span className="text-xs font-medium text-ink-secondary capitalize">
              Status: {feedback.pacingDiagnosis.status} · Target {feedback.pacingDiagnosis.targetWpmRange}
            </span>
          </div>
          <div className="rounded-xl border border-line-strong habesha-panel overflow-hidden shadow-xs">
            <TibebBand height={8} />
            <div className="p-5">
              <PacingTimelineChart transcript={session.transcript} />
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
            {feedback.pacingDiagnosis.analysis}
          </p>
          {feedback.pacingDiagnosis.recommendations.length > 0 && (
            <ul className="mt-3 space-y-1.5 text-sm text-ink list-disc list-inside">
              {feedback.pacingDiagnosis.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          )}
        </div>

        {/* Measured Acoustic Summary & Fillers */}
        <div className="lg:col-span-4 space-y-6">
          <div>
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink mb-4">
              Delivery breakdown
            </h2>
            <dl className="divide-y divide-line border-y border-line text-sm">
              <div className="flex items-center justify-between py-3">
                <dt className="text-ink-secondary">Average pace</dt>
                <dd className="font-mono font-medium text-ink tabular-nums">{metrics.averageWpm} wpm</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-ink-secondary">Peak turn pace</dt>
                <dd className="font-mono font-medium text-ink tabular-nums">{metrics.peakWpm} wpm</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-ink-secondary">Speaking balance</dt>
                <dd className="font-mono font-medium text-ink tabular-nums">{metrics.speakingBalancePct}% you</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-ink-secondary">Longest answer</dt>
                <dd className="font-mono font-medium text-ink tabular-nums">{formatDuration(metrics.longestMonologueSec)}</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-ink-secondary">Pauses (≥1.4s)</dt>
                <dd className="font-mono font-medium text-ink tabular-nums">
                  {metrics.pauseCount} (max {metrics.longestPauseSec}s)
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-ink-secondary">Filler rate</dt>
                <dd className="font-mono font-medium text-ink tabular-nums">
                  {metrics.fillersPerMinute} / min ({metrics.fillerTotal} total)
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-xs font-medium text-ink-secondary mb-3">
              Filler words caught
            </h3>
            {fillerEntries.length === 0 ? (
              <p className="text-sm text-ink-secondary">
                No common filler words detected in this session.
              </p>
            ) : (
              <div className="space-y-2.5">
                {fillerEntries.slice(0, 6).map(([word, count]) => (
                  <div key={word} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-ink">“{word}”</span>
                      <span className="font-mono text-ink-muted tabular-nums">{count}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gold"
                        style={{ width: `${Math.max(8, (count / maxFillerCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
              {feedback.clarityDiagnosis.fillerAssessment}
            </p>
          </div>
        </div>
      </section>

      {/* Framework Coverage Matrix */}
      <TibebSectionRule />
      <section className="pt-2">
        <h2 className="font-display text-xl font-semibold tracking-tight text-ink mb-6">
          Structure & framework coverage
        </h2>
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-4">
          {feedback.frameworkCoverage.map((item) => {
            const Icon =
              item.status === 'strong'
                ? CheckCircle2
                : item.status === 'partial'
                  ? MinusCircle
                  : AlertCircle;
            const statusTone =
              item.status === 'strong'
                ? 'text-accent'
                : item.status === 'partial'
                  ? 'text-gold'
                  : 'text-clay';

            return (
              <div key={item.stage} className="flex flex-col justify-between border-t border-line-strong pt-4">
                <div>
                  <div className={`inline-flex items-center gap-1.5 text-xs font-medium capitalize mb-2 ${statusTone}`}>
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.status}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-ink">
                    {item.stage}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                    {item.note}
                  </p>
                </div>
                {item.evidenceQuote && (
                  <p className="mt-3 text-xs italic text-ink-muted line-clamp-3">
                    “{item.evidenceQuote}”
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Question-by-Question Sharper Rewrites */}
      {feedback.questionBreakdown.length > 0 && (
        <section className="border-t border-line pt-10 space-y-8">
          <div>
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
              Tighter ways to say it
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Comparing what you said out loud against a crisper spoken version aimed at ~25 seconds.
            </p>
          </div>

          <div className="space-y-8">
            {feedback.questionBreakdown.map((item, idx) => (
              <article
                key={idx}
                className="rounded-xl border border-line-strong habesha-panel overflow-hidden shadow-xs"
              >
                <TibebBand height={7} />
                <div className="p-6 space-y-5">
                <h3 className="font-display text-lg font-semibold text-ink">
                  {idx + 1}. {item.questionSummary}
                </h3>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-ink-muted">What you said</p>
                    <p className="text-sm leading-relaxed text-ink-secondary">
                      “{item.originalExcerpt}”
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-accent">
                      Sharper rewrite · ~{item.estimatedRewriteSec}s spoken
                    </p>
                    <p className="text-sm leading-relaxed text-ink font-medium">
                      “{item.tighterRewrite}”
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 border-t border-line pt-4 sm:grid-cols-2 text-xs">
                  <div>
                    <p className="font-medium text-accent mb-1.5">What landed</p>
                    <ul className="space-y-1 text-ink-secondary list-disc list-inside">
                      {item.strengths.map((s, si) => (
                        <li key={si}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-medium text-clay mb-1.5">What to tighten</p>
                    <ul className="space-y-1 text-ink-secondary list-disc list-inside">
                      {item.gaps.map((g, gi) => (
                        <li key={gi}>{g}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Next Session Drills */}
      {feedback.nextSessionDrills.length > 0 && (
        <section className="border-t border-line pt-10">
          <h2 className="font-display text-xl font-semibold tracking-tight text-ink mb-6">
            Drills before your next interview
          </h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {feedback.nextSessionDrills.map((drill, idx) => (
              <div key={idx} className="space-y-2 border-t border-line-strong pt-4">
                <p className="text-xs font-mono text-ink-muted tabular-nums">
                  0{idx + 1}. · {drill.durationLabel}
                </p>
                <h3 className="font-display text-base font-semibold text-ink">
                  {drill.title}
                </h3>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {drill.instruction}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Annotated Full Transcript */}
      <section className="border-t border-line pt-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
            Annotated transcript
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-md bg-surface-subtle p-1 border border-line">
              {(['all', 'candidate', 'interviewer'] as const).map((spk) => (
                <button
                  key={spk}
                  type="button"
                  onClick={() => setSpeakerFilter(spk)}
                  className={`px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer transition-colors ${
                    speakerFilter === spk
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {spk === 'candidate' ? 'You' : spk}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              <input
                type="search"
                value={transcriptQuery}
                onChange={(e) => setTranscriptQuery(e.target.value)}
                placeholder="Search transcript…"
                className="w-48 rounded-md border border-line bg-surface pl-8 pr-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="divide-y divide-line border-y border-line">
          {filteredTranscript.map((turn) => (
            <div key={turn.id} className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-12 sm:gap-6">
              <div className="sm:col-span-3 flex sm:flex-col justify-between sm:justify-start gap-1 text-xs">
                <span className="font-medium text-ink">
                  {turn.speaker === 'interviewer' ? session.coachName : 'You'}
                </span>
                <span className="font-mono text-ink-muted tabular-nums">
                  {formatDuration(turn.startedAtSec)}
                  {turn.speaker === 'candidate' && turn.wpm > 0 ? ` · ${turn.wpm} wpm` : ''}
                  {turn.speaker === 'candidate' && turn.fillerCount > 0 ? ` · ${turn.fillerCount} fillers` : ''}
                </span>
              </div>
              <p
                className="sm:col-span-9 text-sm leading-relaxed text-ink"
                dir={getLanguageByCode(session.languageCode).rtl ? 'rtl' : 'ltr'}
              >
                {turn.speaker === 'candidate'
                  ? splitWithFillers(turn.text, session.languageCode || 'en').map((part, i) =>
                      part.isFiller ? (
                        <mark key={i} className="filler-highlight">
                          {part.text}
                        </mark>
                      ) : (
                        <span key={i}>{part.text}</span>
                      )
                    )
                  : turn.text}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
