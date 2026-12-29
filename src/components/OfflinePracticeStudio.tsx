import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Mic,
  Square,
  Volume2,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import type {
  CandidateLevel,
  CoachPersona,
  InterviewQuestion,
  InterviewTrack,
  SavedSession,
  TranscriptTurn,
} from '../types.ts';
import { getInterviewTypeById } from '../data/interviewTypes.ts';
import { getLanguageByCode } from '../data/languages.ts';
import { countWords, detectFillers, formatDuration } from '../lib/speechMetrics.ts';
import { speakAloud, stopSpeaking } from '../lib/speechSynth.ts';
import { TibebBand } from './TibebMotif.tsx';

interface OfflinePracticeStudioProps {
  track: InterviewTrack;
  role: string;
  level: CandidateLevel;
  persona: CoachPersona;
  coachName: string;
  voiceId: string;
  languageCode: string;
  questions: InterviewQuestion[];
  onFinishOfflineSession: (session: SavedSession) => void;
  onExit: () => void;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function OfflinePracticeStudio({
  track,
  role,
  level,
  persona,
  coachName,
  voiceId,
  languageCode,
  questions,
  onFinishOfflineSession,
  onExit,
}: OfflinePracticeStudioProps) {
  const activeLang = getLanguageByCode(languageCode);
  const pool = useMemo(() => {
    const exact = questions.filter((q) => (track === 'mixed' ? q.track === 'behavioral' || q.track === 'technical' : q.track === track));
    return exact.length > 0 ? exact : questions.slice(0, 4);
  }, [questions, track]);

  const [qIndex, setQIndex] = useState(0);
  const [answerDraft, setAnswerDraft] = useState('');
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const recRef = useRef<SpeechRecLike | null>(null);
  const turnStartSecRef = useRef(0);

  const currentQuestion = pool[qIndex % pool.length];

  useEffect(() => {
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => {
      window.clearInterval(timer);
      stopSpeaking();
      try {
        recRef.current?.stop();
      } catch {
        // ignore stop errors
      }
    };
  }, []);

  useEffect(() => {
    if (currentQuestion) {
      speakAloud(currentQuestion.prompt, languageCode);
    }
  }, [currentQuestion, languageCode]);

  const handleToggleMic = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      return;
    }

    if (isListening) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const rec = new SR();
    rec.lang = languageCode || 'en';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let full = '';
      for (let i = 0; i < ev.results.length; i++) {
        full += `${ev.results[i][0].transcript} `;
      }
      setAnswerDraft(full.trim());
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const commitCurrentAnswer = () => {
    const text = answerDraft.trim();
    if (!text) return turns;
    const duration = Math.max(4, elapsedSec - turnStartSecRef.current);
    const words = countWords(text, languageCode);
    const wpm = words >= 3 ? Math.min(240, Math.round((words / duration) * 60)) : 0;
    const fillers = detectFillers(text, languageCode);

    const promptTurn: TranscriptTurn = {
      id: `off-q-${Date.now()}`,
      speaker: 'interviewer',
      text: currentQuestion.prompt,
      startedAtSec: Math.max(0, turnStartSecRef.current - 2),
      endedAtSec: turnStartSecRef.current,
      wordCount: countWords(currentQuestion.prompt, languageCode),
      durationSec: 2,
      wpm: 130,
      fillerCount: 0,
      fillersFound: {},
    };
    const answerTurn: TranscriptTurn = {
      id: `off-a-${Date.now()}`,
      speaker: 'candidate',
      text,
      startedAtSec: turnStartSecRef.current,
      endedAtSec: elapsedSec,
      wordCount: words,
      durationSec: duration,
      wpm,
      fillerCount: fillers.total,
      fillersFound: fillers.counts,
    };

    const next = [...turns, promptTurn, answerTurn];
    setTurns(next);
    setAnswerDraft('');
    turnStartSecRef.current = elapsedSec;
    return next;
  };

  const handleNextQuestion = () => {
    commitCurrentAnswer();
    setQIndex((i) => i + 1);
  };

  const handleFinish = () => {
    stopSpeaking();
    const finalTurns = commitCurrentAnswer();
    const candidateTurns = finalTurns.filter((t) => t.speaker === 'candidate');
    const totalWords = candidateTurns.reduce((s, t) => s + t.wordCount, 0);
    const speakSec = Math.max(10, candidateTurns.reduce((s, t) => s + t.durationSec, 0));
    const fillerTotal = candidateTurns.reduce((s, t) => s + t.fillerCount, 0);
    const fillerBreakdown: Record<string, number> = {};
    for (const t of candidateTurns) {
      for (const [k, v] of Object.entries(t.fillersFound)) {
        fillerBreakdown[k] = (fillerBreakdown[k] || 0) + v;
      }
    }
    const avgWpm = totalWords > 0 ? Math.min(240, Math.round((totalWords / speakSec) * 60)) : 120;
    const fpm = Number(((fillerTotal / speakSec) * 60).toFixed(1));

    const clarityScore = fpm <= 1.5 ? 5 : fpm <= 3.5 ? 4 : fpm <= 6 ? 3 : 2;
    const pacingScore = avgWpm >= 115 && avgWpm <= 160 ? 5 : avgWpm >= 90 && avgWpm <= 185 ? 4 : 3;
    const structureScore = totalWords >= 80 ? 4 : totalWords >= 35 ? 3 : 2;
    const depthScore = candidateTurns.length >= 2 && totalWords >= 70 ? 4 : 3;

    const session: SavedSession = {
      id: `off-${Date.now()}`,
      createdAt: new Date().toISOString(),
      track,
      role,
      level,
      persona,
      coachName: `${coachName} (Offline)`,
      voiceId,
      languageCode: activeLang.code,
      languageName: `${activeLang.name} (${activeLang.nativeName})`,
      focusQuestionPrompt: currentQuestion?.prompt,
      mode: 'offline',
      synced: false,
      metrics: {
        totalDurationSec: Math.max(10, elapsedSec),
        candidateSpeakingSec: speakSec,
        interviewerSpeakingSec: Math.max(5, candidateTurns.length * 6),
        candidateWordCount: totalWords,
        averageWpm: avgWpm,
        peakWpm: Math.max(avgWpm, ...candidateTurns.map((t) => t.wpm)),
        pauseCount: candidateTurns.length,
        longestPauseSec: 2,
        longestMonologueSec: Math.max(10, ...candidateTurns.map((t) => t.durationSec)),
        fillerTotal,
        fillersPerMinute: fpm,
        fillerBreakdown,
        turnCount: candidateTurns.length,
        speakingBalancePct: 72,
      },
      transcript: finalTurns,
      feedback: {
        headlineVerdict: `Completed offline ${getInterviewTypeById(track).label} practice with ${totalWords} words across ${candidateTurns.length} answer${candidateTurns.length === 1 ? '' : 's'}.`,
        overallSummary: 'This local report was generated while offline directly from your measured speaking pace, answer length, and filler usage. It is saved safely on your device and will sync to your cloud dashboard automatically when you reconnect.',
        scores: {
          structure: structureScore,
          clarity: clarityScore,
          pacing: pacingScore,
          depth: depthScore,
        },
        scoreNotes: {
          structure: totalWords >= 60 ? 'Solid detail across your practice answers.' : 'Try expanding each answer with context and a concrete outcome.',
          clarity: fpm <= 3 ? 'Clean phrasing with minimal filler hesitation.' : 'Pause silently instead of repeating filler words.',
          pacing: avgWpm >= 115 && avgWpm <= 160 ? 'Calm, natural speaking pace.' : 'Aim for a steady 120–155 words per minute.',
          depth: candidateTurns.length >= 2 ? 'Practiced multiple questions cleanly offline.' : 'Try answering 2–3 questions to build stamina.',
        },
        pacingDiagnosis: {
          status: avgWpm > 165 ? 'fast' : avgWpm < 105 ? 'slow' : 'optimal',
          targetWpmRange: '120–155 WPM',
          analysis: `Your offline practice averaged ${avgWpm} words per minute over ${formatDuration(speakSec)}.`,
          recommendations: [
            'Take one calm breath before answering each question.',
            'Keep each main point in 2–3 short sentences.',
          ],
        },
        clarityDiagnosis: {
          fillerAssessment: `Detected ${fillerTotal} filler word${fillerTotal === 1 ? '' : 's'} (${fpm}/min).`,
          sharpMoments: candidateTurns.slice(0, 2).map((t) => t.text.slice(0, 120)),
          ramblingMoments: [],
        },
        frameworkCoverage: [
          { stage: 'Context & Setup', status: totalWords >= 30 ? 'strong' : 'partial', evidenceQuote: candidateTurns[0]?.text.slice(0, 80) || '', note: 'Saved locally offline.' },
          { stage: 'Clear Main Point', status: structureScore >= 4 ? 'strong' : 'partial', evidenceQuote: '', note: 'State your key answer early.' },
          { stage: 'Clarity & Calm Tone', status: clarityScore >= 4 ? 'strong' : 'partial', evidenceQuote: '', note: `Fillers measured: ${fillerTotal}.` },
        ],
        questionBreakdown: candidateTurns.slice(0, 3).map((t, i) => ({
          questionSummary: `Practice answer ${i + 1}`,
          strengths: ['Completed calmly in Offline Mode'],
          gaps: t.wordCount < 25 ? ['Consider adding one concrete real-life example.'] : [],
          originalExcerpt: t.text.slice(0, 200),
          tighterRewrite: t.text.slice(0, 200),
          estimatedRewriteSec: Math.max(15, Math.round(t.durationSec * 0.85)),
        })),
        nextSessionDrills: [
          { title: 'One-breath opening', durationLabel: '2 min', instruction: 'Hear the question, pause 2 seconds, then speak your main answer first.' },
          { title: 'Repeat offline or live', durationLabel: '5 min', instruction: 'Reconnect later to run the same topic with full Gemini live voice coaching.' },
        ],
      },
    };
    onFinishOfflineSession(session);
  };

  return (
    <div className="mx-auto max-w-[920px] px-5 py-8 lg:px-8">
      <div className="rounded-xl border border-line-strong habesha-panel overflow-hidden shadow-md">
        <TibebBand height={10} />
        <div className="p-6 lg:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-clay">
              <WifiOff className="h-4 w-4" aria-hidden="true" />
              <span>Offline Practice Studio · {getInterviewTypeById(track).label}</span>
            </div>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              Elapsed {formatDuration(elapsedSec)} · Question {(qIndex % pool.length) + 1}/{pool.length}
            </span>
          </div>

          <div className="rounded-lg border border-gold/35 bg-[#FFFDF8] p-5 space-y-3">
            <p className="font-display text-xl font-semibold text-ink leading-relaxed" dir={activeLang.rtl ? 'rtl' : 'ltr'}>
              “{currentQuestion.prompt}”
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => speakAloud(currentQuestion.prompt, languageCode)}
                className="inline-flex items-center gap-1.5 rounded border border-accent/35 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Listen aloud</span>
              </button>
              <span className="text-xs text-ink-muted">{currentQuestion.rubricHint}</span>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="offline-answer" className="block text-xs font-semibold text-ink-secondary">
              Your answer (speak using the microphone button or type below)
            </label>
            <textarea
              id="offline-answer"
              rows={5}
              value={answerDraft}
              onChange={(e) => setAnswerDraft(e.target.value)}
              dir={activeLang.rtl ? 'rtl' : 'ltr'}
              placeholder="Speak or type your answer here…"
              className="w-full rounded-md border border-line-strong bg-[#FFFDF8] p-3.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                className={`inline-flex items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium cursor-pointer ${
                  isListening
                    ? 'border-clay bg-clay text-white'
                    : 'border-accent/40 bg-[#FFFDF8] text-ink hover:bg-accent-soft'
                }`}
              >
                {isListening ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-4 w-4 text-accent" />}
                <span>{isListening ? 'Stop mic' : 'Speak answer'}</span>
              </button>

              <button
                type="button"
                onClick={handleNextQuestion}
                disabled={!answerDraft.trim()}
                className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-[#FFFDF8] px-4 py-2.5 text-sm font-medium text-ink-secondary hover:border-accent hover:text-accent disabled:opacity-45 cursor-pointer"
              >
                <span>Next question</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExit}
                className="rounded-md px-3 py-2 text-sm text-ink-muted hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!answerDraft.trim() && turns.length === 0}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-45 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Save & View Report</span>
              </button>
            </div>
          </div>
        </div>
        <TibebBand height={10} />
      </div>
    </div>
  );
}
