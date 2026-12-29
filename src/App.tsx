import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import type {
  AcousticMetrics,
  AppView,
  CandidateLevel,
  CoachPersona,
  CommunityResourceRecord,
  InterviewQuestion,
  InterviewTrack,
  SavedSession,
  TranscriptTurn,
  VoiceOption,
} from './types.ts';
import {
  COACH_AVATAR_MARCUS,
  COACH_AVATAR_MAYA,
  DEFAULT_VOICES,
  STARTER_QUESTIONS,
} from './data/questions.ts';
import { useLiveInterview } from './hooks/useLiveInterview.ts';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import { auth } from './lib/firebase.ts';
import {
  loadCachedCommunityResources,
  loadPendingSyncQueue,
  loadPublishedCommunityResources,
  saveCloudSession,
  syncPendingSessions,
  updateUserPreferences,
  verifyOrBootstrapAdmin,
} from './lib/firestoreSync.ts';
import { TopNav } from './components/TopNav.tsx';
import { OfflineBanner } from './components/OfflineBanner.tsx';
import { GirmaicEmblem, TibebBand, TibebSideRail } from './components/TibebMotif.tsx';
import { getLanguageByCode } from './data/languages.ts';
import { ALL_PRESET_ROLES, getInterviewTypeById } from './data/interviewTypes.ts';
import { DashboardView } from './components/DashboardView.tsx';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import type { AuthMode, AuthPortal } from './components/AuthModal.tsx';
import { OfflinePracticeStudio } from './components/OfflinePracticeStudio.tsx';
import { PracticeSetupView } from './components/PracticeSetupView.tsx';
import { LiveStudioView } from './components/LiveStudioView.tsx';
import { QuestionBankView } from './components/QuestionBankView.tsx';
import { FeedbackView } from './components/FeedbackView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { StudioAssistant } from './components/StudioAssistant.tsx';

const STORAGE_KEY = 'cadence_interview_sessions_v1';
const SIMPLE_MODE_KEY = 'girmaic_simple_mode_v1';

function loadSavedSessions(): SavedSession[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSimpleMode(): boolean {
  try {
    return window.localStorage.getItem(SIMPLE_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [track, setTrack] = useState<InterviewTrack>('job');
  const [role, setRole] = useState(getInterviewTypeById('job').defaultRole);
  const [level, setLevel] = useState<CandidateLevel>('senior');
  const [persona, setPersona] = useState<CoachPersona>('rigorous');
  const [voices, setVoices] = useState<VoiceOption[]>(DEFAULT_VOICES);
  const [voiceId, setVoiceId] = useState<string>(DEFAULT_VOICES[0].id);
  const [languageCode, setLanguageCode] = useState<string>('am');
  const [questions, setQuestions] = useState<InterviewQuestion[]>(STARTER_QUESTIONS);
  const [focusQuestion, setFocusQuestion] = useState<InterviewQuestion | null>(null);

  const [sessions, setSessions] = useState<SavedSession[]>(() => loadSavedSessions());
  const [activeReport, setActiveReport] = useState<SavedSession | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  const [questionGenError, setQuestionGenError] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);

  // Auth, Dashboard, Community, Offline & Easy Voice Mode state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPortal, setAuthPortal] = useState<AuthPortal>('user');
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [simpleMode, setSimpleMode] = useState<boolean>(() => loadSimpleMode());
  const [communityResources, setCommunityResources] = useState<CommunityResourceRecord[]>(() =>
    loadCachedCommunityResources()
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(
    () => loadPendingSyncQueue().length
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOfflinePractice, setIsOfflinePractice] = useState(false);

  // Store last completed raw capture so user can retry analysis on transient errors
  const pendingCaptureRef = useRef<{
    transcript: TranscriptTurn[];
    metrics: AcousticMetrics;
    track: InterviewTrack;
    role: string;
    level: CandidateLevel;
    persona: CoachPersona;
    voiceId: string;
    coachName: string;
    languageCode: string;
    languageName: string;
    focusQuestionPrompt?: string;
  } | null>(null);

  const live = useLiveInterview();
  const isLive =
    live.status === 'connecting' ||
    live.status === 'interviewer_speaking' ||
    live.status === 'listening' ||
    live.status === 'muted';

  // Observe Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const adminOk = await verifyOrBootstrapAdmin(user);
        setIsAdmin(adminOk);
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsub();
  }, []);

  // Load published community tips (uses offline cache automatically when offline)
  const refreshCommunityResources = useCallback(async () => {
    const list = await loadPublishedCommunityResources();
    setCommunityResources(list);
  }, []);

  useEffect(() => {
    void refreshCommunityResources();
  }, [refreshCommunityResources, isOnline]);

  // Trigger cloud sync for any queued offline sessions when online & signed in
  const handleRetrySync = useCallback(async () => {
    if (!currentUser || !isOnline || isSyncing) return;
    setIsSyncing(true);
    try {
      const syncedCount = await syncPendingSessions(currentUser);
      const remaining = loadPendingSyncQueue();
      setPendingSyncCount(remaining.length);
      if (syncedCount > 0) {
        const remainingIds = new Set(remaining.map((r) => r.id));
        setSessions((prev) =>
          prev.map((s) => (remainingIds.has(s.id) ? s : { ...s, synced: true }))
        );
      }
    } finally {
      setIsSyncing(false);
    }
  }, [currentUser, isOnline, isSyncing]);

  useEffect(() => {
    if (isOnline && currentUser && pendingSyncCount > 0 && !isSyncing) {
      void handleRetrySync();
    }
  }, [isOnline, currentUser, pendingSyncCount, isSyncing, handleRetrySync]);

  // Fetch available preset voices from server (merges gracefully with coach personas)
  useEffect(() => {
    if (!isOnline) return;
    let active = true;
    fetch('/api/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.voices || !Array.isArray(data.voices)) return;
        const defaultIds = new Set(DEFAULT_VOICES.map((v) => v.id));
        const extra: VoiceOption[] = data.voices
          .filter((v: { id?: string; name?: string }) => v.id && !defaultIds.has(v.id))
          .slice(0, 6)
          .map((v: { id: string; name?: string; description?: string }, i: number) => ({
            id: v.id,
            name: v.name || v.id,
            coachName: v.name || v.id,
            roleLabel: 'Interview Coach',
            styleHint: v.description || 'Natural studio voice',
            avatarUrl: i % 2 === 0 ? COACH_AVATAR_MAYA : COACH_AVATAR_MARCUS,
          }));
        if (extra.length > 0) {
          setVoices([...DEFAULT_VOICES, ...extra]);
        }
      })
      .catch(() => {
        // retain curated default voices
      });
    return () => {
      active = false;
    };
  }, [isOnline]);

  // Persist history to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 40)));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  // Persist Easy Voice Mode preference
  useEffect(() => {
    try {
      window.localStorage.setItem(SIMPLE_MODE_KEY, String(simpleMode));
    } catch {
      // ignore quota errors
    }
  }, [simpleMode]);

  const handleToggleSimpleMode = useCallback(() => {
    setSimpleMode((prev) => {
      const next = !prev;
      if (currentUser && isOnline) {
        void updateUserPreferences(currentUser.uid, { simpleMode: next }).catch(() => {
          // non-fatal preference sync
        });
      }
      return next;
    });
  }, [currentUser, isOnline]);

  const handleOpenAuth = useCallback((portal: AuthPortal, mode: AuthMode = 'signin') => {
    setAuthPortal(portal);
    setAuthMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
      setIsAdmin(false);
      if (activeView === 'admin') {
        setActiveView('dashboard');
      }
    } catch (err) {
      console.warn('Sign out warning:', err);
    }
  }, [activeView]);

  const selectedVoice = useMemo(
    () => voices.find((v) => v.id === voiceId) || DEFAULT_VOICES[0],
    [voices, voiceId]
  );

  const featuredQuestions = useMemo(() => {
    if (track === 'mixed') {
      const mixedSet = questions.filter((q) => q.track === 'behavioral' || q.track === 'technical');
      return mixedSet.slice(0, 4);
    }
    const matching = questions.filter((q) => q.track === track);
    if (matching.length >= 4) return matching.slice(0, 4);
    const others = questions.filter((q) => q.track !== track);
    return [...matching, ...others.slice(0, Math.max(0, 4 - matching.length))];
  }, [questions, track]);

  const persistCompletedSession = useCallback(
    async (saved: SavedSession) => {
      setActiveReport(saved);
      setSessions((prev) => [saved, ...prev]);

      if (currentUser) {
        const synced = await saveCloudSession(currentUser, saved);
        if (synced) {
          setSessions((prev) =>
            prev.map((s) => (s.id === saved.id ? { ...s, synced: true } : s))
          );
          setActiveReport((prev) => (prev && prev.id === saved.id ? { ...prev, synced: true } : prev));
        } else {
          setPendingSyncCount(loadPendingSyncQueue().length);
        }
      }
    },
    [currentUser]
  );

  const runFeedbackAnalysis = useCallback(
    async (capture: NonNullable<typeof pendingCaptureRef.current>) => {
      setActiveView('feedback');
      setActiveReport(null);
      setAnalysisError(null);
      setIsAnalyzing(true);

      try {
        const res = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            track: capture.track,
            role: capture.role,
            level: capture.level,
            persona: capture.persona,
            languageName: capture.languageName,
            focusQuestionPrompt: capture.focusQuestionPrompt,
            transcript: capture.transcript,
            metrics: capture.metrics,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to analyze interview transcript.');
        }

        const saved: SavedSession = {
          id: `sess-${Date.now()}`,
          createdAt: new Date().toISOString(),
          track: capture.track,
          role: capture.role,
          level: capture.level,
          persona: capture.persona,
          coachName: capture.coachName,
          voiceId: capture.voiceId,
          languageCode: capture.languageCode,
          languageName: capture.languageName,
          focusQuestionPrompt: capture.focusQuestionPrompt,
          metrics: capture.metrics,
          transcript: capture.transcript,
          feedback: data.feedback,
          mode: 'online',
          synced: false,
        };

        await persistCompletedSession(saved);
        pendingCaptureRef.current = null;
      } catch (err) {
        setAnalysisError(
          err instanceof Error ? err.message : 'Unable to generate coaching feedback.'
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [persistCompletedSession]
  );

  const selectedLanguage = useMemo(() => getLanguageByCode(languageCode), [languageCode]);

  const activeStudioQuestion = useMemo(() => {
    const lastInterviewer = [...live.transcript]
      .reverse()
      .find((t) => t.speaker === 'interviewer' && t.text.trim());
    return lastInterviewer?.text || focusQuestion?.prompt || undefined;
  }, [focusQuestion, live.transcript]);

  const handleStartSession = useCallback(async () => {
    setAnalysisError(null);
    setActiveView('practice');

    if (!isOnline) {
      setIsOfflinePractice(true);
      return;
    }

    setIsOfflinePractice(false);
    await live.startSession({
      track,
      role: role.trim() || getInterviewTypeById(track).defaultRole,
      level,
      persona,
      voiceId: selectedVoice.id,
      coachName: selectedVoice.coachName,
      languageCode: selectedLanguage.code,
      languageName: `${selectedLanguage.name} (${selectedLanguage.nativeName})`,
      focusQuestion,
    });
  }, [focusQuestion, isOnline, level, live, persona, role, selectedLanguage, selectedVoice, track]);

  const handleEndAndAnalyze = useCallback(() => {
    const { transcript, metrics } = live.endSession();
    const candidateTurns = transcript.filter((t) => t.speaker === 'candidate' && t.text.trim());

    if (candidateTurns.length === 0) {
      setActiveView('feedback');
      setActiveReport(null);
      setAnalysisError(
        'No spoken or typed answer was captured before ending the session. Try answering at least one question before analyzing.'
      );
      pendingCaptureRef.current = null;
      return;
    }

    const capture = {
      transcript,
      metrics,
      track,
      role: role.trim() || getInterviewTypeById(track).defaultRole,
      level,
      persona,
      voiceId: selectedVoice.id,
      coachName: selectedVoice.coachName,
      languageCode: selectedLanguage.code,
      languageName: `${selectedLanguage.name} (${selectedLanguage.nativeName})`,
      focusQuestionPrompt: focusQuestion?.prompt,
    };
    pendingCaptureRef.current = capture;
    void runFeedbackAnalysis(capture);
  }, [
    focusQuestion,
    level,
    live,
    persona,
    role,
    runFeedbackAnalysis,
    selectedLanguage,
    selectedVoice,
    track,
  ]);

  const handleFinishOfflineSession = useCallback(
    (session: SavedSession) => {
      setIsOfflinePractice(false);
      setActiveView('feedback');
      setAnalysisError(null);
      void persistCompletedSession({ ...session, mode: 'offline', synced: false });
    },
    [persistCompletedSession]
  );

  const handlePracticeQuestion = useCallback((q: InterviewQuestion) => {
    setFocusQuestion(q);
    setTrack(q.track);
    setLevel(q.level);
    setActiveView('practice');
    setIsOfflinePractice(false);
  }, []);

  const handleTrackChange = useCallback((nextTrack: InterviewTrack) => {
    setTrack(nextTrack);
    const meta = getInterviewTypeById(nextTrack);
    setRole((prev) => {
      const trimmed = prev.trim();
      if (!trimmed || ALL_PRESET_ROLES.has(trimmed)) {
        return meta.defaultRole;
      }
      return prev;
    });
    setFocusQuestion((prev) => {
      if (!prev) return null;
      if (nextTrack === 'mixed') {
        return prev.track === 'behavioral' || prev.track === 'technical' ? prev : null;
      }
      return prev.track === nextTrack ? prev : null;
    });
  }, []);

  const handleQuickStartTrack = useCallback(
    (nextTrack: InterviewTrack) => {
      handleTrackChange(nextTrack);
      setActiveView('practice');
      setIsOfflinePractice(false);
    },
    [handleTrackChange]
  );

  const handleGenerateCustomQuestions = useCallback(
    async (requestedTrack: InterviewTrack) => {
      if (!isOnline) {
        setQuestionGenError(
          'Generating new questions needs an internet connection. Your saved question bank works offline.'
        );
        return;
      }
      setIsGeneratingQuestions(true);
      setQuestionGenError(null);
      try {
        const res = await fetch('/api/questions/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            track: requestedTrack,
            role: role.trim() || getInterviewTypeById(requestedTrack).defaultRole,
            level,
            languageName: `${selectedLanguage.name} (${selectedLanguage.nativeName})`,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not generate tailored questions.');
        }
        if (Array.isArray(data.questions) && data.questions.length > 0) {
          setQuestions((prev) => [...data.questions, ...prev]);
        }
      } catch (err) {
        setQuestionGenError(err instanceof Error ? err.message : 'Question generation failed.');
      } finally {
        setIsGeneratingQuestions(false);
      }
    },
    [isOnline, level, role, selectedLanguage]
  );

  const handleOpenSavedSession = useCallback((sess: SavedSession) => {
    setActiveReport(sess);
    setAnalysisError(null);
    setActiveView('feedback');
  }, []);

  const handleDeleteSession = useCallback(
    (id: string) => {
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeReport?.id === id) {
        setActiveReport(null);
      }
    },
    [activeReport]
  );

  const handleNavigate = useCallback((view: AppView) => {
    setActiveView(view);
    if (view !== 'practice') {
      setIsOfflinePractice(false);
    }
  }, []);

  const mobileNavItems: Array<{ id: AppView; label: string }> = isAdmin
    ? [
        { id: 'dashboard', label: 'Home' },
        { id: 'practice', label: 'Practice' },
        { id: 'questions', label: 'Questions' },
        { id: 'feedback', label: 'Feedback' },
        { id: 'history', label: 'History' },
        { id: 'admin', label: 'Admin' },
      ]
    : [
        { id: 'dashboard', label: 'Home' },
        { id: 'practice', label: 'Practice' },
        { id: 'questions', label: 'Questions' },
        { id: 'feedback', label: 'Feedback' },
        { id: 'history', label: 'History' },
      ];

  return (
    <div className="min-h-screen flex flex-col shemma-backdrop text-ink">
      <TopNav
        activeView={activeView}
        isLive={isLive}
        historyCount={sessions.length}
        currentUser={currentUser}
        isAdmin={isAdmin}
        onNavigate={handleNavigate}
        onPrimaryAction={isLive ? handleEndAndAnalyze : () => void handleStartSession()}
        onOpenAuth={handleOpenAuth}
        onSignOut={() => void handleSignOut()}
      />

      <OfflineBanner
        pendingSyncCount={pendingSyncCount}
        isSyncing={isSyncing}
        onRetrySync={currentUser ? () => void handleRetrySync() : undefined}
      />

      {/* Mobile navigation strip (compact, scrollable, obeys 15% sticky cap) */}
      <nav
        aria-label="Mobile"
        className="flex lg:hidden items-center gap-1 overflow-x-auto border-b border-line bg-[#FFFDF8]/95 px-2 py-1.5 text-xs font-medium"
      >
        {mobileNavItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavigate(item.id)}
            className={`px-3 py-1.5 rounded whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === item.id
                ? 'text-accent bg-accent-soft font-semibold'
                : 'text-ink-secondary'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="flex flex-1 min-h-0">
        <TibebSideRail className="hidden xl:block opacity-75" />
        <main className="flex-1 min-w-0">
          {activeView === 'dashboard' && (
            <DashboardView
              currentUser={currentUser}
              isAdmin={isAdmin}
              sessions={sessions}
              communityResources={communityResources}
              simpleMode={simpleMode}
              languageCode={languageCode}
              pendingSyncCount={pendingSyncCount}
              onToggleSimpleMode={handleToggleSimpleMode}
              onOpenAuth={handleOpenAuth}
              onOpenAdmin={() => setActiveView('admin')}
              onQuickStartTrack={handleQuickStartTrack}
              onStartPractice={() => setActiveView('practice')}
              onOpenSession={handleOpenSavedSession}
              onOpenHistory={() => setActiveView('history')}
            />
          )}

          {activeView === 'admin' && (
            <AdminDashboardView
              currentUser={currentUser}
              isAdmin={isAdmin}
              onOpenAdminSignIn={() => handleOpenAuth('admin', 'signin')}
              onResourcesUpdated={() => void refreshCommunityResources()}
            />
          )}

          {activeView === 'practice' && isOfflinePractice && (
            <OfflinePracticeStudio
              track={track}
              role={role.trim() || getInterviewTypeById(track).defaultRole}
              level={level}
              persona={persona}
              coachName={selectedVoice.coachName}
              voiceId={selectedVoice.id}
              languageCode={languageCode}
              questions={questions}
              onFinishOfflineSession={handleFinishOfflineSession}
              onExit={() => setIsOfflinePractice(false)}
            />
          )}

          {activeView === 'practice' && !isOfflinePractice && (isLive || live.status === 'error') && (
            <LiveStudioView
              status={live.status}
              error={live.error}
              isMuted={live.isMuted}
              elapsedSec={live.elapsedSec}
              liveWpm={live.liveWpm}
              liveFillerTotal={live.liveFillerTotal}
              liveFillerCounts={live.liveFillerCounts}
              currentMonologueSec={live.currentMonologueSec}
              transcript={live.transcript}
              role={role}
              track={track}
              languageCode={languageCode}
              focusQuestion={focusQuestion}
              voice={selectedVoice}
              getAudioLevels={live.getAudioLevels}
              onToggleMute={live.toggleMute}
              onSendNudge={live.sendTextMessage}
              onEndAndAnalyze={handleEndAndAnalyze}
              onClearError={() => {
                live.clearError();
                if (live.status === 'error') {
                  live.endSession();
                }
              }}
              onOpenAssistant={() => setAssistantOpen(true)}
              speakerVolume={live.speakerVolume}
              speakerMuted={live.speakerMuted}
              audioSuspended={live.audioSuspended}
              onSpeakerVolumeChange={live.setSpeakerVolume}
              onToggleSpeakerMute={live.toggleSpeakerMute}
              onResumeAudio={() => void live.resumeAudio()}
              onTestSpeakerSound={live.testSpeakerSound}
            />
          )}

          {activeView === 'practice' && !isOfflinePractice && !isLive && live.status !== 'error' && (
            <PracticeSetupView
              track={track}
              role={role}
              level={level}
              persona={persona}
              voiceId={voiceId}
              languageCode={languageCode}
              voices={voices}
              focusQuestion={focusQuestion}
              featuredQuestions={featuredQuestions}
              sessions={sessions}
              onTrackChange={handleTrackChange}
              onRoleChange={setRole}
              onLevelChange={setLevel}
              onPersonaChange={setPersona}
              onVoiceChange={setVoiceId}
              onLanguageChange={setLanguageCode}
              onClearFocusQuestion={() => setFocusQuestion(null)}
              onSelectQuestionToPractice={handlePracticeQuestion}
              onBrowseQuestions={() => setActiveView('questions')}
              onStart={() => void handleStartSession()}
            />
          )}

          {activeView === 'questions' && (
            <QuestionBankView
              questions={questions}
              role={role}
              level={level}
              languageCode={languageCode}
              isGenerating={isGeneratingQuestions}
              generationError={questionGenError}
              onLanguageChange={setLanguageCode}
              onPracticeQuestion={handlePracticeQuestion}
              onGenerateCustomSet={(t) => void handleGenerateCustomQuestions(t)}
            />
          )}

          {activeView === 'feedback' && (
            <FeedbackView
              session={activeReport}
              isAnalyzing={isAnalyzing}
              analysisError={analysisError}
              onStartNew={() => void handleStartSession()}
              canRetry={Boolean(pendingCaptureRef.current)}
              onRetryAnalysis={() => {
                if (pendingCaptureRef.current) {
                  void runFeedbackAnalysis(pendingCaptureRef.current);
                }
              }}
            />
          )}

          {activeView === 'history' && (
            <HistoryView
              sessions={sessions}
              onOpenSession={handleOpenSavedSession}
              onDeleteSession={handleDeleteSession}
              onStartNew={() => void handleStartSession()}
            />
          )}
        </main>
        <TibebSideRail className="hidden xl:block opacity-75" />
      </div>

      <footer className="border-t border-line-strong/80 bg-[#FAF6EE]/92 backdrop-blur-sm">
        <div className="mx-auto max-w-[1280px] px-6 py-6 pb-20 sm:pb-6 lg:px-8 space-y-3 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2.5 font-display font-semibold tracking-[0.1em] text-ink">
              <GirmaicEmblem className="h-7 w-7 shrink-0" />
              <span>GIRMAIC CADENCE</span>
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <span>Online &amp; offline voice interview studio · Works on Android, iOS &amp; Web</span>
              <button
                type="button"
                onClick={() => handleOpenAuth('admin', 'signin')}
                className="font-medium text-ink-secondary underline decoration-gold/60 underline-offset-2 hover:text-accent cursor-pointer transition-colors"
              >
                Admin Portal
              </button>
            </div>
          </div>
          <div className="border-t border-line/70 pt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] sm:text-xs leading-relaxed text-ink-secondary">
            <span>
              Designed &amp; Created by{' '}
              <span className="font-semibold text-ink">Girma Haile Bunaro</span>, Founder and Visionary{' '}
              <span className="font-medium text-ink">Girmaic AI Technology Trading One Member PLC</span>,{' '}
              <a
                href="mailto:girmaiclogic2018@gmail.com"
                className="text-accent underline decoration-accent/40 underline-offset-2 hover:text-accent-hover transition-colors"
              >
                girmaiclogic2018@gmail.com
              </a>
              , DireDawa, Ethiopia
            </span>
          </div>
        </div>
        <TibebBand height={14} />
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        initialPortal={authPortal}
        initialMode={authMode}
        languageCode={languageCode}
        track={track}
        simpleMode={simpleMode}
        localSessionCount={sessions.length}
        currentUser={currentUser}
        isAdmin={isAdmin}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={({ user, isAdmin: verifiedAdmin, portal }) => {
          setCurrentUser(user);
          setIsAdmin(verifiedAdmin);
          if (portal === 'admin' && verifiedAdmin) {
            setActiveView('admin');
          } else {
            setActiveView('dashboard');
          }
          void refreshCommunityResources();
          if (pendingSyncCount > 0 && isOnline) {
            void handleRetrySync();
          }
        }}
        onLanguageChange={setLanguageCode}
      />

      <StudioAssistant
        isOpen={assistantOpen}
        onOpenChange={setAssistantOpen}
        defaultLanguageCode={languageCode}
        voiceId={selectedVoice.id}
        speakerVolume={live.speakerVolume}
        speakerMuted={live.speakerMuted}
        onSpeakerVolumeChange={live.setSpeakerVolume}
        studioContext={{
          role: role.trim() || getInterviewTypeById(track).defaultRole,
          track,
          level,
          isLive,
          activeQuestion: activeStudioQuestion,
          recentTranscript: live.transcript,
        }}
      />
    </div>
  );
}
