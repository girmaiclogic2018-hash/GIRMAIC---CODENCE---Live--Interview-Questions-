import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Globe,
  Heart,
  HeartPulse,
  Mic,
  Newspaper,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
  Wifi,
  WifiOff,
  GraduationCap,
  Plane,
  Landmark,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CommunityResourceRecord,
  InterviewTrack,
  SavedSession,
} from '../types.ts';
import { getInterviewTypeById } from '../data/interviewTypes.ts';
import { formatDuration } from '../lib/speechMetrics.ts';
import { speakAloud } from '../lib/speechSynth.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { GirmaicCrest, TibebBand, TibebSectionRule } from './TibebMotif.tsx';

interface DashboardViewProps {
  currentUser: User | null;
  isAdmin: boolean;
  sessions: SavedSession[];
  communityResources: CommunityResourceRecord[];
  simpleMode: boolean;
  languageCode: string;
  pendingSyncCount: number;
  onToggleSimpleMode: () => void;
  onOpenAuth: (portal: 'user' | 'admin', mode?: 'signin' | 'signup') => void;
  onOpenAdmin: () => void;
  onQuickStartTrack: (track: InterviewTrack) => void;
  onStartPractice: () => void;
  onOpenSession: (session: SavedSession) => void;
  onOpenHistory: () => void;
}

const COMMUNITY_PATHWAYS: Array<{
  track: InterviewTrack;
  label: string;
  easyLabel: string;
  desc: string;
  icon: typeof Briefcase;
  tone: string;
}> = [
  { track: 'job', label: 'Jobs & Youth Careers', easyLabel: 'Job', desc: 'Get hired with clear answers', icon: Briefcase, tone: 'text-accent' },
  { track: 'education', label: 'Education & Scholarships', easyLabel: 'School', desc: 'Admissions & oral exams', icon: GraduationCap, tone: 'text-ink' },
  { track: 'visa', label: 'Visa & Embassy', easyLabel: 'Travel', desc: 'Brief, calm travel interviews', icon: Plane, tone: 'text-gold' },
  { track: 'health', label: 'Health & Wellbeing', easyLabel: 'Health', desc: 'Medical & patient guidance', icon: HeartPulse, tone: 'text-clay' },
  { track: 'judge', label: 'Judge & Legal Hearing', easyLabel: 'Law', desc: 'Fairness, facts & composure', icon: Scale, tone: 'text-ink' },
  { track: 'police', label: 'Police & Public Safety', easyLabel: 'Safety', desc: 'Ethics & de-escalation', icon: ShieldAlert, tone: 'text-accent' },
  { track: 'marriage', label: 'Marriage & Family', easyLabel: 'Family', desc: 'Respect, trust & shared goals', icon: Heart, tone: 'text-clay' },
  { track: 'journalist', label: 'Journalist & Press', easyLabel: 'Press', desc: 'Fact-checking & storytelling', icon: Newspaper, tone: 'text-gold' },
  { track: 'history', label: 'History & Heritage', easyLabel: 'History', desc: 'Ethiopian & world wisdom', icon: Landmark, tone: 'text-ink' },
  { track: 'knowledge', label: 'Knowledge & Society', easyLabel: 'Learn', desc: 'Solve community problems', icon: BookOpen, tone: 'text-accent' },
  { track: 'news', label: 'News & Broadcast', easyLabel: 'News', desc: 'Clear public speaking', icon: Globe, tone: 'text-gold' },
  { track: 'professional', label: 'Any Human Profession', easyLabel: 'More', desc: 'NGO, diplomacy, farming, tech', icon: Sparkles, tone: 'text-accent' },
];

export function DashboardView({
  currentUser,
  isAdmin,
  sessions,
  communityResources,
  simpleMode,
  languageCode,
  pendingSyncCount,
  onToggleSimpleMode,
  onOpenAuth,
  onOpenAdmin,
  onQuickStartTrack,
  onStartPractice,
  onOpenSession,
  onOpenHistory,
}: DashboardViewProps) {
  const isOnline = useOnlineStatus();

  const totalSessions = sessions.length;
  const avgWpm =
    totalSessions > 0
      ? Math.round(
          sessions.reduce((acc, s) => acc + s.metrics.averageWpm, 0) /
            Math.max(1, sessions.filter((s) => s.metrics.averageWpm > 0).length)
        )
      : 0;
  const avgClarity =
    totalSessions > 0
      ? (sessions.reduce((acc, s) => acc + s.feedback.scores.clarity, 0) / totalSessions).toFixed(1)
      : '—';
  const avgStructure =
    totalSessions > 0
      ? (sessions.reduce((acc, s) => acc + s.feedback.scores.structure, 0) / totalSessions).toFixed(1)
      : '—';

  const heading = currentUser
    ? `Welcome back, ${(currentUser.displayName || 'Friend').split(' ')[0]}`
    : 'Global Voice Learning & Interview Hub';

  return (
    <div className={`mx-auto max-w-[1280px] px-5 py-8 lg:px-8 space-y-10 ${simpleMode ? 'text-[17px]' : ''}`}>
      {/* Hero Dashboard Header */}
      <section className="rounded-xl border border-line-strong habesha-panel overflow-hidden shadow-xs">
        <TibebBand height={10} />
        <div className="p-6 lg:p-8 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 max-w-[68ch]">
            <GirmaicCrest className="h-20 w-20 sm:h-24 sm:w-24" />
            <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-accent font-semibold">
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-clay" aria-hidden="true" />
                )}
                <span>{isOnline ? 'Online · Cloud ready' : 'Offline Mode · Local coach active'}</span>
              </span>
              {pendingSyncCount > 0 && (
                <span className="text-clay font-mono tabular-nums">
                  · {pendingSyncCount} pending sync
                </span>
              )}
            </div>

            <h1 className={`font-display font-bold tracking-tight text-ink ${simpleMode ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>
              {heading}
            </h1>
            <p className={`text-ink-secondary leading-relaxed ${simpleMode ? 'text-base' : 'text-sm'}`}>
              {simpleMode
                ? 'Tap any big button below to speak and learn in your own language. Works on any phone, tablet, or computer — online or offline.'
                : 'Empowering individuals and communities worldwide to gain practical skills, prepare for life-changing interviews, bridge communication barriers, and learn in their own spoken language.'}
            </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onStartPractice}
              className={`inline-flex items-center gap-2 rounded-md bg-accent font-semibold text-white hover:bg-accent-hover cursor-pointer transition-colors whitespace-nowrap ${
                simpleMode ? 'px-6 py-3.5 text-base' : 'px-5 py-2.5 text-sm'
              }`}
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>Start Voice Interview</span>
            </button>

            <button
              type="button"
              onClick={onToggleSimpleMode}
              aria-pressed={simpleMode}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                simpleMode
                  ? 'border-gold bg-gold-soft text-ink'
                  : 'border-line-strong bg-[#FFFDF8] text-ink-secondary hover:border-accent hover:text-accent'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{simpleMode ? 'Easy Voice Mode: ON' : 'Easy Voice Mode'}</span>
            </button>

            <PWAInstallButton compact />

            {!currentUser ? (
              <button
                type="button"
                onClick={() => onOpenAuth('user', 'signin')}
                className="rounded-md border border-accent/40 bg-accent-soft px-3.5 py-2.5 text-xs font-semibold text-accent hover:bg-accent hover:text-white cursor-pointer transition-colors whitespace-nowrap"
              >
                Sign in with Google
              </button>
            ) : isAdmin ? (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 rounded-md border border-clay/40 bg-clay-soft px-3.5 py-2.5 text-xs font-semibold text-clay hover:bg-clay hover:text-white cursor-pointer transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Console</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Clean 4-Column Unboxed Progress Strip */}
      <section aria-label="Your learning progress" className="grid grid-cols-2 gap-6 border-y border-line py-6 lg:grid-cols-4">
        <div>
          <p className="text-xs text-ink-muted">Completed interviews</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-ink tabular-nums">
            {totalSessions}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Average pace</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-ink tabular-nums">
            {avgWpm > 0 ? avgWpm : '—'}
            {avgWpm > 0 && <span className="text-sm font-normal text-ink-muted ml-1">wpm</span>}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Clarity score</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-accent tabular-nums">
            {avgClarity}
            {avgClarity !== '—' && <span className="text-sm font-normal text-ink-muted">/5</span>}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Structure score</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-ink tabular-nums">
            {avgStructure}
            {avgStructure !== '—' && <span className="text-sm font-normal text-ink-muted">/5</span>}
          </p>
        </div>
      </section>

      {/* Humanity & Skill Pathways Grid (Extra large tap targets in Easy Voice Mode) */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
              Choose how you want to grow today
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Works seamlessly on Android, iPhone, tablets, laptops, and desktops in Ethiopian and international languages.
            </p>
          </div>
          {!currentUser && (
            <button
              type="button"
              onClick={() => onOpenAuth('admin', 'signin')}
              className="text-xs font-medium text-ink-muted hover:text-clay underline underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              Admin Sign In / Sign Up
            </button>
          )}
        </div>

        <div className={`grid gap-4 ${simpleMode ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'}`}>
          {COMMUNITY_PATHWAYS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.track}
                type="button"
                onClick={() => {
                  if (simpleMode) speakAloud(`${item.label}. ${item.desc}`, languageCode);
                  onQuickStartTrack(item.track);
                }}
                className={`group flex flex-col items-start justify-between rounded-xl border border-line-strong habesha-panel text-left hover:border-accent hover:shadow-sm cursor-pointer transition-all ${
                  simpleMode ? 'p-5 min-h-[124px]' : 'p-4'
                }`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <Icon className={`h-5 w-5 shrink-0 ${item.tone}`} aria-hidden="true" />
                  <ArrowRight className="h-4 w-4 text-ink-muted group-hover:text-accent group-hover:translate-x-0.5 transition-all shrink-0" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <h3 className={`font-display font-semibold text-ink leading-snug ${simpleMode ? 'text-lg' : 'text-sm'}`}>
                    {simpleMode ? item.easyLabel : item.label}
                  </h3>
                  <p className={`mt-1 text-ink-secondary ${simpleMode ? 'text-sm' : 'text-xs'}`}>
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <TibebSectionRule />

      {/* Community Wisdom & Read-Aloud Support */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Community wisdom & practical guidance
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Tap Listen on any card to hear clear spoken advice — designed for every learner worldwide, online or offline.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {communityResources.slice(0, 6).map((res) => (
            <article
              key={res.resourceId}
              className="flex flex-col justify-between rounded-xl border border-line-strong bg-[#FFFDF8] p-5 space-y-4"
            >
              <div className="space-y-2">
                <div className="text-xs font-semibold text-gold">{res.category}</div>
                <h3 className="font-display text-base font-semibold text-ink leading-snug">
                  {res.title}
                </h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {res.summary}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-3">
                <button
                  type="button"
                  onClick={() => speakAloud(res.spokenTip || res.summary, res.languageCode || languageCode)}
                  className="inline-flex items-center gap-1.5 rounded border border-accent/35 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent hover:text-white cursor-pointer transition-colors"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Listen aloud</span>
                </button>
                <span className="text-[11px] text-ink-muted truncate">{res.authorName}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Recent Activity */}
      {sessions.length > 0 && (
        <section className="space-y-4 border-t border-line pt-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-ink">Recent practice sessions</h2>
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-sm font-medium text-accent hover:text-accent-hover cursor-pointer"
            >
              View full history
            </button>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {sessions.slice(0, 3).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSession(s)}
                className="flex w-full flex-wrap items-center justify-between gap-4 py-3.5 text-left hover:bg-[#FFFDF8]/70 px-2 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">{s.role}</p>
                  <p className="text-xs text-ink-muted">
                    {getInterviewTypeById(s.track).label} · {s.languageName || 'English'}
                    {s.mode === 'offline' ? ' · Offline' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-4 font-mono text-xs text-ink-secondary tabular-nums">
                  <span>{formatDuration(s.metrics.totalDurationSec)}</span>
                  <span className="font-semibold text-accent">{s.feedback.scores.clarity}/5 clarity</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
