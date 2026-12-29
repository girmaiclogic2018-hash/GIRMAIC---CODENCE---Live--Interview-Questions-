import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  Send,
  Square,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  InterviewQuestion,
  LiveStatus,
  TranscriptTurn,
  VoiceOption,
} from '../types.ts';
import {
  formatDuration,
  getPacingZone,
  splitWithFillers,
} from '../lib/speechMetrics.ts';
import { HABESHA_STUDIO_BACKDROP } from '../data/questions.ts';
import { VoiceStageCanvas } from './VoiceStageCanvas.tsx';
import { TibebBand } from './TibebMotif.tsx';
import { getLanguageByCode } from '../data/languages.ts';
import { getInterviewTypeById } from '../data/interviewTypes.ts';

interface LiveStudioViewProps {
  status: LiveStatus;
  error: string | null;
  isMuted: boolean;
  elapsedSec: number;
  liveWpm: number;
  liveFillerTotal: number;
  liveFillerCounts: Record<string, number>;
  currentMonologueSec: number;
  transcript: TranscriptTurn[];
  role: string;
  track: string;
  languageCode: string;
  focusQuestion: InterviewQuestion | null;
  voice: VoiceOption;
  getAudioLevels: () => { mic: number; coach: number };
  onToggleMute: () => void;
  onSendNudge: (text: string) => void;
  onEndAndAnalyze: () => void;
  onClearError: () => void;
  onOpenAssistant?: () => void;
  speakerVolume: number;
  speakerMuted: boolean;
  audioSuspended: boolean;
  onSpeakerVolumeChange: (volume: number) => void;
  onToggleSpeakerMute: () => void;
  onResumeAudio: () => void;
  onTestSpeakerSound: () => void;
}

export function LiveStudioView({
  status,
  error,
  isMuted,
  elapsedSec,
  liveWpm,
  liveFillerTotal,
  liveFillerCounts,
  currentMonologueSec,
  transcript,
  role,
  track,
  languageCode,
  focusQuestion,
  voice,
  getAudioLevels,
  onToggleMute,
  onSendNudge,
  onEndAndAnalyze,
  onClearError,
  onOpenAssistant,
  speakerVolume,
  speakerMuted,
  audioSuspended,
  onSpeakerVolumeChange,
  onToggleSpeakerMute,
  onResumeAudio,
  onTestSpeakerSound,
}: LiveStudioViewProps) {
  const [textDraft, setTextDraft] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const activeLang = getLanguageByCode(languageCode);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcript]);

  const pace = getPacingZone(liveWpm);
  const topFillers = Object.entries(liveFillerCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const lastInterviewerTurn = [...transcript]
    .reverse()
    .find((t) => t.speaker === 'interviewer');

  const statusMeta = (() => {
    switch (status) {
      case 'connecting':
        return { label: 'Connecting to live interviewer', icon: Loader2, spin: true, tone: 'text-ink-secondary' };
      case 'interviewer_speaking':
        return { label: `${voice.coachName} is speaking`, icon: Volume2, spin: false, tone: 'text-accent' };
      case 'listening':
        return { label: 'Listening to you', icon: Mic, spin: false, tone: 'text-gold' };
      case 'muted':
        return { label: 'Microphone muted', icon: MicOff, spin: false, tone: 'text-ink-muted' };
      case 'error':
        return { label: 'Connection interrupted', icon: AlertCircle, spin: false, tone: 'text-clay' };
      default:
        return { label: 'Session ready', icon: Mic, spin: false, tone: 'text-ink-secondary' };
    }
  })();
  const StatusIcon = statusMeta.icon;

  const gaugePct =
    liveWpm > 0 ? Math.max(4, Math.min(100, ((liveWpm - 60) / (220 - 60)) * 100)) : 0;

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textDraft.trim()) return;
    onSendNudge(textDraft.trim());
    setTextDraft('');
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start justify-between gap-4 rounded-md border border-clay/30 bg-clay-soft px-4 py-3 text-sm text-clay"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss error"
            className="hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Browser autoplay recovery banner */}
      {audioSuspended && (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-md border border-gold/50 bg-gold-soft px-4 py-3 text-sm text-ink"
        >
          <div className="flex items-center gap-2.5">
            <VolumeX className="h-4 w-4 text-clay shrink-0" aria-hidden="true" />
            <span>Your browser paused speaker audio. Tap to hear the interviewer loudly and clearly.</span>
          </div>
          <button
            type="button"
            onClick={onResumeAudio}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-accent-hover cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Enable speaker audio</span>
          </button>
        </div>
      )}

      {/* 2-Zone Ethiopian Habesha Interview Studio Sanctuary */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left/Primary Sound Sanctuary Stage (65%) */}
        <section className="relative lg:col-span-7 xl:col-span-8 flex flex-col justify-between rounded-xl border border-line-strong overflow-hidden min-h-[620px] shadow-md bg-[#F6EFE1]">
          {/* Rich generated Ethiopian Habesha studio architectural backdrop */}
          <img
            src={HABESHA_STUDIO_BACKDROP}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          {/* Measured warm shemma cotton scrim preserving the flanking tibeb curtains while keeping high contrast center */}
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(180deg, rgba(250,245,235,0.88) 0%, rgba(250,245,235,0.58) 42%, rgba(246,238,223,0.78) 76%, rgba(250,246,237,0.95) 100%)',
            }}
          />

          {/* Top multi-thread Tibeb loom banner */}
          <div className="relative z-10">
            <TibebBand height={12} />
          </div>

          <div className="relative z-10 flex flex-1 flex-col justify-between p-6 lg:p-8">
            {/* Session context line */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-strong/70 pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                <span className="font-semibold text-ink">{role}</span>
                <span aria-hidden="true">·</span>
                <span>{getInterviewTypeById(track).label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-accent">{activeLang.name}</span>
                <span aria-hidden="true">·</span>
                <span>Interviewer: {voice.coachName}</span>
              </div>
              <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.tone}`}>
                <StatusIcon
                  className={`h-3.5 w-3.5 ${statusMeta.spin ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{statusMeta.label}</span>
              </div>
            </div>

            {/* Center Acoustic Stage inside Habesha room */}
            <div className="my-7 flex flex-col items-center text-center">
              <VoiceStageCanvas
                status={status}
                avatarUrl={voice.avatarUrl}
                coachName={voice.coachName}
                getAudioLevels={getAudioLevels}
              />

              <div
                className="mt-5 max-w-[56ch] rounded-lg border border-gold/35 bg-[#FFFDF8]/92 backdrop-blur-sm px-6 py-4 shadow-xs"
                dir={activeLang.rtl ? 'rtl' : 'ltr'}
              >
                {lastInterviewerTurn ? (
                  <p className="font-display text-lg font-medium leading-relaxed text-ink">
                    “{lastInterviewerTurn.text}”
                  </p>
                ) : focusQuestion ? (
                  <p className="font-display text-lg font-medium leading-relaxed text-ink">
                    “{focusQuestion.prompt}”
                  </p>
                ) : (
                  <p className="text-sm text-ink-secondary">
                    {status === 'connecting'
                      ? 'Starting your live interviewer…'
                      : 'Your interviewer will greet you and ask the opening question shortly.'}
                  </p>
                )}
              </div>

              {currentMonologueSec >= 105 && status === 'listening' && (
                <p className="mt-3 rounded bg-gold-soft/95 px-3 py-1 text-xs font-medium text-clay">
                  Current answer running {formatDuration(currentMonologueSec)} — wrap toward your key outcome.
                </p>
              )}
            </div>

            {/* Controls Deck */}
            <div className="border-t border-line-strong/70 pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      isMuted
                        ? 'border-ink bg-ink text-white hover:bg-[#33271E]'
                        : 'border-accent/40 bg-[#FFFDF8] text-ink hover:bg-accent-soft'
                    }`}
                  >
                    {isMuted ? (
                      <>
                        <MicOff className="h-4 w-4" aria-hidden="true" />
                        <span>Unmute</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4 text-accent" aria-hidden="true" />
                        <span>Mute</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onSendNudge('Could you ask a sharp follow-up question on what I just said?')}
                    disabled={status === 'connecting'}
                    className="rounded-md border border-line-strong bg-[#FFFDF8] px-3.5 py-2 text-sm font-medium text-ink-secondary hover:text-accent hover:border-accent/40 disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    Ask follow-up
                  </button>

                  <button
                    type="button"
                    onClick={() => onSendNudge("Let's move on to the next interview question.")}
                    disabled={status === 'connecting'}
                    className="rounded-md border border-line-strong bg-[#FFFDF8] px-3.5 py-2 text-sm font-medium text-ink-secondary hover:text-accent hover:border-accent/40 disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    Next question
                  </button>

                  {onOpenAssistant && (
                    <button
                      type="button"
                      onClick={onOpenAssistant}
                      className="inline-flex items-center gap-1.5 rounded-md border border-gold/55 bg-gold-soft/85 px-3.5 py-2 text-sm font-medium text-ink hover:border-accent hover:text-accent cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <MessageSquareText className="h-4 w-4 text-accent" aria-hidden="true" />
                      <span>Ask Assistant</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onEndAndAnalyze}
                  className="inline-flex items-center gap-2 rounded-md bg-clay px-4 py-2 text-sm font-medium text-white hover:bg-[#742219] cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>End & Analyze</span>
                </button>
              </div>

              <form onSubmit={handleSubmitText} className="flex items-center gap-2">
                <input
                  type="text"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  placeholder="Or type a reply / quick prompt to the interviewer…"
                  className="flex-1 rounded-md border border-line-strong bg-[#FFFDF8] px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
                />
                <button
                  type="submit"
                  disabled={!textDraft.trim() || status === 'connecting'}
                  aria-label="Send text reply"
                  className="inline-flex items-center justify-center rounded-md border border-line-strong bg-accent px-3.5 py-2 text-white hover:bg-accent-hover disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>

          {/* Bottom multi-thread Tibeb loom banner */}
          <div className="relative z-10">
            <TibebBand height={12} />
          </div>
        </section>

        {/* Right Live Pacing Deck & Transcript (35%) */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-6">
          {/* Live Telemetry Panel */}
          <div className="rounded-xl border border-line-strong habesha-panel overflow-hidden shadow-xs">
            <TibebBand height={8} />
            <div className="p-5">
              <h2 className="font-display text-base font-semibold text-ink mb-4">
                Live delivery monitor
              </h2>

              {/* Speaker Volume & Boost Control */}
              <div className="mb-4 rounded-lg border border-gold/35 bg-[#FFFDF8] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleSpeakerMute}
                      aria-label={speakerMuted || speakerVolume === 0 ? 'Unmute speaker' : 'Mute speaker'}
                      className={`inline-flex items-center justify-center rounded border p-1 cursor-pointer transition-colors ${
                        speakerMuted || speakerVolume === 0
                          ? 'border-clay/40 bg-clay-soft text-clay'
                          : 'border-accent/35 bg-accent-soft text-accent'
                      }`}
                    >
                      {speakerMuted || speakerVolume === 0 ? (
                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : speakerVolume < 0.7 ? (
                        <Volume1 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <label htmlFor="live-speaker-volume" className="text-xs font-semibold text-ink">
                      Speaker volume
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium text-ink tabular-nums">
                      {speakerMuted ? 'Muted' : `${Math.round(speakerVolume * 100)}%`}
                    </span>
                    {!speakerMuted && speakerVolume > 1.01 && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-accent">
                        Boost
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={onTestSpeakerSound}
                      className="rounded border border-line-strong bg-[#FAF6EE] px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:border-accent hover:text-accent cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Test sound
                    </button>
                  </div>
                </div>

                <input
                  id="live-speaker-volume"
                  type="range"
                  min={0}
                  max={200}
                  step={5}
                  value={speakerMuted ? 0 : Math.round(speakerVolume * 100)}
                  onChange={(e) => onSpeakerVolumeChange(Number(e.target.value) / 100)}
                  className="w-full h-2 cursor-pointer rounded-full accent-accent"
                />
                <div className="flex justify-between font-mono text-[10px] text-ink-muted tabular-nums">
                  <span>0%</span>
                  <span>100%</span>
                  <span>150%</span>
                  <span>200% Max</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-line">
                <div>
                  <p className="text-xs text-ink-muted">Elapsed time</p>
                  <p className="mt-1 font-mono text-2xl font-medium text-ink tabular-nums">
                    {formatDuration(elapsedSec)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">Current answer</p>
                  <p className="mt-1 font-mono text-2xl font-medium text-accent tabular-nums">
                    {formatDuration(currentMonologueSec)}
                  </p>
                </div>
              </div>

              {/* Speaking Pace Gauge */}
              <div className="py-4 border-b border-line">
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <span className="text-xs text-ink-muted">Speaking pace</span>
                  <span className="text-xs font-medium text-ink-secondary">
                    {pace.label}
                  </span>
                </div>
                <div className="flex items-baseline gap-2 mb-2.5">
                  <span className="font-mono text-xl font-medium text-ink tabular-nums">
                    {liveWpm > 0 ? liveWpm : '—'}
                  </span>
                  <span className="text-xs text-ink-muted">wpm (target 120–155)</span>
                </div>
                <div className="relative h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className="absolute inset-y-0 bg-accent-soft border-x border-accent/45"
                    style={{ left: '37.5%', width: '21.875%' }}
                  />
                  {liveWpm > 0 && (
                    <div
                      className={`absolute top-0 bottom-0 w-1.5 -ml-[3px] rounded-full transition-transform duration-300 ${
                        pace.tone === 'optimal'
                          ? 'bg-accent'
                          : pace.tone === 'fast'
                            ? 'bg-clay'
                            : 'bg-gold'
                      }`}
                      style={{ left: `${gaugePct}%` }}
                    />
                  )}
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[10px] text-ink-muted tabular-nums">
                  <span>60</span>
                  <span>120</span>
                  <span>155</span>
                  <span>220</span>
                </div>
              </div>

              {/* Filler Counter */}
              <div className="pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-ink-muted">Filler words detected</span>
                  <span className="font-mono text-lg font-medium text-ink tabular-nums">
                    {liveFillerTotal}
                  </span>
                </div>
                {topFillers.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-clay">
                    {topFillers.map(([word, count]) => (
                      <span key={word} className="font-mono tabular-nums">
                        “{word}” ×{count}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-ink-muted">
                    None caught so far. Speak naturally.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Scrolling Live Transcript */}
          <div className="rounded-xl border border-line-strong habesha-panel overflow-hidden shadow-xs flex flex-col max-h-[380px]">
            <TibebBand height={8} />
            <div className="p-5 flex flex-col flex-1 min-h-0">
              <div className="flex items-center justify-between border-b border-line pb-3 mb-3">
                <h2 className="font-display text-base font-semibold text-ink">
                  Live transcript
                </h2>
                <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                  {transcript.length} {transcript.length === 1 ? 'turn' : 'turns'}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto pr-1 space-y-4 text-sm">
                {transcript.length === 0 ? (
                  <p className="text-xs text-ink-muted leading-relaxed py-6 text-center">
                    Spoken words from both you and {voice.coachName} appear here in real time. Filler words highlight softly in antique gold.
                  </p>
                ) : (
                  transcript.map((turn) => (
                    <div key={turn.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                        <span className={`font-semibold ${turn.speaker === 'interviewer' ? 'text-accent' : 'text-gold'}`}>
                          {turn.speaker === 'interviewer' ? voice.coachName : 'You'}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatDuration(turn.startedAtSec)}
                          {turn.speaker === 'candidate' && turn.wpm > 0 ? ` · ${turn.wpm} wpm` : ''}
                        </span>
                      </div>
                      <p
                        className="leading-relaxed text-ink"
                        dir={activeLang.rtl ? 'rtl' : 'ltr'}
                      >
                        {turn.speaker === 'candidate'
                          ? splitWithFillers(turn.text, languageCode).map((part, idx) =>
                              part.isFiller ? (
                                <mark key={idx} className="filler-highlight">
                                  {part.text}
                                </mark>
                              ) : (
                                <span key={idx}>{part.text}</span>
                              )
                            )
                          : turn.text}
                      </p>
                    </div>
                  ))
                )}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
