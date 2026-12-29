import { ArrowRight, Mic } from 'lucide-react';
import type {
  CandidateLevel,
  CoachPersona,
  InterviewQuestion,
  InterviewTrack,
  SavedSession,
  VoiceOption,
} from '../types.ts';
import {
  COACH_PERSONAS,
  STUDIO_HERO_IMAGE,
} from '../data/questions.ts';
import {
  INTERVIEW_TYPES,
  INTERVIEW_TYPE_GROUPS,
  getInterviewTypeById,
} from '../data/interviewTypes.ts';
import { formatDuration } from '../lib/speechMetrics.ts';
import {
  ETHIOPIAN_LANGUAGES,
  INTERNATIONAL_LANGUAGES,
  getLanguageByCode,
} from '../data/languages.ts';
import { TibebBand, TibebSectionRule } from './TibebMotif.tsx';

interface PracticeSetupViewProps {
  track: InterviewTrack;
  role: string;
  level: CandidateLevel;
  persona: CoachPersona;
  voiceId: string;
  languageCode: string;
  voices: VoiceOption[];
  focusQuestion: InterviewQuestion | null;
  featuredQuestions: InterviewQuestion[];
  sessions: SavedSession[];
  onTrackChange: (track: InterviewTrack) => void;
  onRoleChange: (role: string) => void;
  onLevelChange: (level: CandidateLevel) => void;
  onPersonaChange: (persona: CoachPersona) => void;
  onVoiceChange: (voiceId: string) => void;
  onLanguageChange: (code: string) => void;
  onClearFocusQuestion: () => void;
  onSelectQuestionToPractice: (q: InterviewQuestion) => void;
  onBrowseQuestions: () => void;
  onStart: () => void;
}

export function PracticeSetupView({
  track,
  role,
  level,
  persona,
  voiceId,
  languageCode,
  voices,
  focusQuestion,
  featuredQuestions,
  sessions,
  onTrackChange,
  onRoleChange,
  onLevelChange,
  onPersonaChange,
  onVoiceChange,
  onLanguageChange,
  onClearFocusQuestion,
  onSelectQuestionToPractice,
  onBrowseQuestions,
  onStart,
}: PracticeSetupViewProps) {
  const selectedVoice = voices.find((v) => v.id === voiceId) || voices[0];
  const selectedLanguage = getLanguageByCode(languageCode);
  const selectedType = getInterviewTypeById(track);

  const totalSessions = sessions.length;
  const avgWpm =
    totalSessions > 0
      ? Math.round(
          sessions.reduce((acc, s) => acc + s.metrics.averageWpm, 0) /
            Math.max(1, sessions.filter((s) => s.metrics.averageWpm > 0).length)
        )
      : 0;
  const avgStructure =
    totalSessions > 0
      ? (
          sessions.reduce((acc, s) => acc + s.feedback.scores.structure, 0) / totalSessions
        ).toFixed(1)
      : '—';
  const totalFillersMap: Record<string, number> = {};
  for (const s of sessions) {
    for (const [k, v] of Object.entries(s.metrics.fillerBreakdown)) {
      totalFillersMap[k] = (totalFillersMap[k] || 0) + v;
    }
  }
  const topFillerEntry = Object.entries(totalFillersMap).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-10 lg:px-8 lg:py-14">
      {/* 2-Column Editorial Studio Split */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14 items-stretch">
        {/* Left: Refined serif hero + interactive Habesha studio setup deck */}
        <div className="flex flex-col justify-between lg:col-span-6">
          <div>
            <p className="text-xs font-semibold tracking-[0.06em] text-gold mb-3">
              GIRMAIC CADENCE · Career, Legal, Health, Media & Life Interviews
            </p>
            <h1 className="headline-balance font-display text-[clamp(2.25rem,3.8vw,3.35rem)] font-semibold leading-[1.08] tracking-tight text-ink">
              Speak with presence.{' '}
              <span className="italic font-medium text-accent">Master</span> every pause.
            </h1>
            <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-ink-secondary">
              Practice job, education, visa, judge, police, health, marriage, love, journalism, news, history, knowledge, investigation, or any human-focused professional interview out loud — with structured clarity and pacing coaching.
            </p>

            {/* Studio Configuration Deck */}
            <div className="mt-8 rounded-xl border border-line-strong habesha-panel overflow-hidden shadow-sm">
              <TibebBand height={9} />
              <div className="p-6 space-y-5">
              {/* Interview type & Language row */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-start">
                <div className="sm:col-span-6">
                  <label htmlFor="interview-type-select" className="block text-xs font-medium text-ink-secondary mb-2">
                    Interview type
                  </label>
                  <select
                    id="interview-type-select"
                    value={track}
                    onChange={(e) => onTrackChange(e.target.value as InterviewTrack)}
                    className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
                  >
                    {INTERVIEW_TYPE_GROUPS.map((group) => (
                      <optgroup key={group} label={group}>
                        {INTERVIEW_TYPES.filter((item) => item.group === group).map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-6">
                  <label htmlFor="language-select" className="block text-xs font-medium text-ink-secondary mb-2">
                    Interview language
                  </label>
                  <select
                    id="language-select"
                    value={languageCode}
                    onChange={(e) => onLanguageChange(e.target.value)}
                    className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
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
                </div>
              </div>
              <p className="text-xs text-ink-secondary -mt-2 leading-relaxed">
                {selectedType.description}
                {selectedLanguage.group === 'ethiopian' && (
                  <span className="text-accent">
                    {' '}Live interview ({selectedLanguage.greetingHint}) and report run in {selectedLanguage.name}.
                  </span>
                )}
              </p>

              {/* Role / Topic & Level */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label htmlFor="role-input" className="block text-xs font-medium text-ink-secondary mb-2">
                    {selectedType.roleLabel}
                  </label>
                  <input
                    id="role-input"
                    type="text"
                    list="role-presets"
                    value={role}
                    onChange={(e) => onRoleChange(e.target.value)}
                    placeholder={selectedType.rolePlaceholder}
                    className="w-full rounded-md border border-line bg-canvas px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
                  />
                  <datalist id="role-presets">
                    {selectedType.rolePresets.map((preset) => (
                      <option key={preset} value={preset} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-xs font-medium text-ink-secondary mb-2">
                    Seniority
                  </label>
                  <div className="grid grid-cols-3 rounded-md bg-surface-subtle p-1 border border-line">
                    {(['mid', 'senior', 'staff'] as CandidateLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onLevelChange(lvl)}
                        className={`py-1.5 text-xs font-medium rounded capitalize whitespace-nowrap cursor-pointer transition-colors ${
                          level === lvl
                            ? 'bg-surface text-accent font-semibold shadow-xs'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {lvl === 'staff' ? 'Staff+' : lvl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Voice & Tone */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="voice-select" className="block text-xs font-medium text-ink-secondary mb-2">
                    Interviewer voice
                  </label>
                  <select
                    id="voice-select"
                    value={voiceId}
                    onChange={(e) => onVoiceChange(e.target.value)}
                    className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
                  >
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.coachName} — {v.name}
                      </option>
                    ))}
                  </select>
                  {selectedVoice && (
                    <p className="mt-1.5 text-xs text-ink-muted">
                      {selectedVoice.roleLabel} · {selectedVoice.styleHint}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="persona-select" className="block text-xs font-medium text-ink-secondary mb-2">
                    Coaching tone
                  </label>
                  <select
                    id="persona-select"
                    value={persona}
                    onChange={(e) => onPersonaChange(e.target.value as CoachPersona)}
                    className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
                  >
                    {COACH_PERSONAS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs text-ink-muted">
                    {COACH_PERSONAS.find((p) => p.id === persona)?.description}
                  </p>
                </div>
              </div>

              {focusQuestion && (
                <div className="rounded-md border border-gold/40 bg-gold-soft px-4 py-3">
                  <div className="flex items-center justify-between gap-4 text-xs text-ink-secondary mb-1">
                    <span className="font-medium text-gold">
                      Opening prompt · {focusQuestion.category} · Target {formatDuration(focusQuestion.targetDurationSec)}
                    </span>
                    <button
                      type="button"
                      onClick={onClearFocusQuestion}
                      className="text-ink-secondary hover:text-ink underline underline-offset-2 cursor-pointer whitespace-nowrap"
                    >
                      Open interview
                    </button>
                  </div>
                  <p className="text-sm text-ink leading-snug">{focusQuestion.prompt}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={onStart}
                  className="inline-flex items-center gap-2.5 rounded-md bg-accent px-6 py-3 text-sm font-medium text-white hover:bg-accent-hover cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  <span>Start Voice Interview</span>
                </button>
                <button
                  type="button"
                  onClick={onBrowseQuestions}
                  className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-ink-secondary hover:text-accent cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>Explore prompts</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Signature Arch-Framed Habesha Studio Photograph with subtle Tibeb base strip */}
        <div className="flex flex-col lg:col-span-6">
          <div className="relative flex-1 overflow-hidden rounded-t-[160px] rounded-b-xl border border-line-strong bg-surface-subtle min-h-[360px] lg:min-h-[520px] shadow-xs">
            <img
              src={STUDIO_HERO_IMAGE}
              alt="Contemporary Habesha-inspired voice recording desk with matte condenser microphone, black stoneware coffee cup, and woven white shemma cloth featuring emerald, gold, and terracotta tibeb border"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1914]/88 via-[#1F1914]/45 to-transparent p-7 pt-16">
              <p className="font-display text-lg font-medium text-[#FAF7F1]">
                Real-time voice dialogue, measured with precision
              </p>
              <p className="mt-1.5 text-xs text-[#E8DFCE] leading-relaxed max-w-[46ch]">
                Speak naturally, pause to collect your thoughts, or interrupt at any moment. Your studio records pacing, clarity, and structure privately in your session.
              </p>
            </div>
            <div className="absolute inset-x-0 bottom-0">
              <TibebBand height={12} />
            </div>
          </div>
        </div>
      </section>

      {/* Woven Section Rule */}
      <TibebSectionRule className="mt-14 mb-8" />

      {/* 4-Column Unboxed Readiness Metrics Strip */}
      <section
        aria-label="Practice metrics summary"
        className="grid grid-cols-2 gap-8 pb-8 border-b border-line lg:grid-cols-4"
      >
        <div>
          <p className="text-xs font-medium text-ink-muted">Completed sessions</p>
          <p className="mt-1.5 font-mono text-2xl font-medium text-ink tabular-nums">
            {totalSessions}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {totalSessions === 0 ? 'Saved locally in this browser' : 'Archived in your History'}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-muted">Average pace</p>
          <p className="mt-1.5 font-mono text-2xl font-medium text-accent tabular-nums">
            {avgWpm > 0 ? `${avgWpm} wpm` : '—'}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Conversational target: 120–155
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-muted">Structure average</p>
          <p className="mt-1.5 font-mono text-2xl font-medium text-ink tabular-nums">
            {avgStructure === '—' ? '—' : `${avgStructure} / 5`}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            STAR & technical architecture
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-muted">Top filler habit</p>
          <p className="mt-1.5 font-mono text-2xl font-medium text-clay tabular-nums">
            {topFillerEntry ? `"${topFillerEntry[0]}"` : '—'}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {topFillerEntry ? `${topFillerEntry[1]} instances detected` : 'Monitored automatically live'}
          </p>
        </div>
      </section>

      {/* Featured Practice Prompts */}
      <section className="mt-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              Begin with a curated prompt
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Select any question below to anchor your opening turn.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseQuestions}
            className="text-sm font-medium text-accent hover:text-accent-hover cursor-pointer whitespace-nowrap"
          >
            View full library
          </button>
        </div>

        <div className="grid grid-cols-1 gap-x-12 gap-y-6 md:grid-cols-2 border-t border-line pt-6">
          {featuredQuestions.map((q, index) => (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelectQuestionToPractice(q)}
              className="group flex flex-col items-start justify-between border-b border-line pb-6 text-left cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-ink-muted mb-2 tabular-nums">
                  <span className="font-mono font-semibold text-gold">0{index + 1}.</span>
                  <span className="capitalize">{q.track}</span>
                  <span aria-hidden="true">·</span>
                  <span>{q.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{formatDuration(q.targetDurationSec)}</span>
                </div>
                <p className="font-display text-[17px] font-medium leading-snug text-ink group-hover:text-accent transition-colors">
                  {q.prompt}
                </p>
              </div>
              <span className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary group-hover:text-accent transition-colors">
                Load into studio
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
