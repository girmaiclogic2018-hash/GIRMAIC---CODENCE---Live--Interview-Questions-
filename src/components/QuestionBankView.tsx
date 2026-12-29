import { useMemo, useState } from 'react';
import { ArrowRight, Loader2, RefreshCw, Search } from 'lucide-react';
import type { CandidateLevel, InterviewQuestion, InterviewTrack, QuestionTrack } from '../types.ts';
import { formatDuration } from '../lib/speechMetrics.ts';
import {
  ETHIOPIAN_LANGUAGES,
  INTERNATIONAL_LANGUAGES,
  getLanguageByCode,
} from '../data/languages.ts';
import {
  INTERVIEW_TYPES,
  INTERVIEW_TYPE_GROUPS,
  getInterviewTypeById,
} from '../data/interviewTypes.ts';

interface QuestionBankViewProps {
  questions: InterviewQuestion[];
  role: string;
  level: CandidateLevel;
  languageCode: string;
  isGenerating: boolean;
  generationError: string | null;
  onLanguageChange: (code: string) => void;
  onPracticeQuestion: (q: InterviewQuestion) => void;
  onGenerateCustomSet: (track: InterviewTrack) => void;
}

export function QuestionBankView({
  questions,
  role,
  level,
  languageCode,
  isGenerating,
  generationError,
  onLanguageChange,
  onPracticeQuestion,
  onGenerateCustomSet,
}: QuestionBankViewProps) {
  const activeLang = getLanguageByCode(languageCode);
  const [trackFilter, setTrackFilter] = useState<'all' | QuestionTrack>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | CandidateLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return questions.filter((item) => {
      if (trackFilter !== 'all' && item.track !== trackFilter) return false;
      if (levelFilter !== 'all' && item.level !== levelFilter) return false;
      if (q) {
        const hay = `${item.prompt} ${item.category} ${item.focusAreas.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [questions, trackFilter, levelFilter, searchQuery]);

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-10 lg:px-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between border-b border-line pb-8">
        <div>
          <h1 className="headline-balance font-display text-3xl font-bold tracking-tight text-ink">
            Question bank
          </h1>
          <p className="mt-2 max-w-[64ch] text-sm leading-relaxed text-ink-secondary">
            Pick a prompt from job, education, visa, judge, police, health, marriage, love, journalism, news, history, knowledge, investigation, or any professional interview — or generate fresh prompts in {activeLang.name} calibrated for {role}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <select
            aria-label="Prompt generation language"
            value={languageCode}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="rounded-md border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <optgroup label="Ethiopian Languages">
              {ETHIOPIAN_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} — {lang.nativeName}
                </option>
              ))}
            </optgroup>
            <optgroup label="International Languages">
              {INTERNATIONAL_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} — {lang.nativeName}
                </option>
              ))}
            </optgroup>
          </select>

          <button
            type="button"
            disabled={isGenerating}
            onClick={() => onGenerateCustomSet(trackFilter === 'all' ? 'mixed' : trackFilter)}
            className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-subtle disabled:opacity-60 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isGenerating ? 'Generating set…' : `Generate 4 in ${activeLang.name}`}</span>
          </button>
        </div>
      </div>

      {generationError && (
        <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {generationError}
        </p>
      )}

      {/* Filter Toolbar */}
      <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by interview type"
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value as 'all' | QuestionTrack)}
            className="rounded-md border border-line bg-surface px-3 py-2 text-xs font-medium text-ink focus:border-accent focus:outline-none"
          >
            <option value="all">All interview types ({questions.length})</option>
            {INTERVIEW_TYPE_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {INTERVIEW_TYPES.filter((item) => item.id !== 'mixed' && item.group === group).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <select
            aria-label="Filter by level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as 'all' | CandidateLevel)}
            className="rounded-md border border-line bg-surface px-3 py-2 text-xs font-medium text-ink focus:border-accent focus:outline-none"
          >
            <option value="all">All levels</option>
            <option value="mid">Mid</option>
            <option value="senior">Senior</option>
            <option value="staff">Staff+</option>
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search prompts or topics…"
            className="w-full rounded-md border border-line bg-surface pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          />
        </div>
      </div>

      {/* Question Grid */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm text-ink-secondary">No prompts match those filters.</p>
          <button
            type="button"
            onClick={() => {
              setTrackFilter('all');
              setLevelFilter('all');
              setSearchQuery('');
            }}
            className="mt-3 text-sm font-medium text-accent hover:text-accent-hover cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2 border-t border-line pt-8">
          {filtered.map((q) => (
            <article
              key={q.id}
              className="flex flex-col justify-between border-b border-line pb-8"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-2">
                  <span className="font-medium text-ink-secondary">{getInterviewTypeById(q.track).label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{q.level === 'staff' ? 'Staff+' : q.level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{q.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatDuration(q.targetDurationSec)}</span>
                </div>

                <h2 className="font-display text-lg font-semibold leading-snug text-ink">
                  {q.prompt}
                </h2>

                <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                  {q.rubricHint}
                </p>

                {q.focusAreas.length > 0 && (
                  <p className="mt-3 text-xs text-ink-muted">
                    Focus: {q.focusAreas.join(' · ')}
                  </p>
                )}
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => onPracticeQuestion(q)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover cursor-pointer transition-colors"
                >
                  <span>Practice this prompt</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
