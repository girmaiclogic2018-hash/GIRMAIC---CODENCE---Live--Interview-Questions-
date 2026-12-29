import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Globe,
  Loader2,
  Mic,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ETHIOPIAN_LANGUAGES,
  INTERNATIONAL_LANGUAGES,
  getLanguageByCode,
} from '../data/languages.ts';
import { formatDuration } from '../lib/speechMetrics.ts';
import { BoostedAudioPlayer } from '../lib/liveAudio.ts';
import type { TranscriptTurn } from '../types.ts';
import { GirmaicEmblem, TibebBand } from './TibebMotif.tsx';
import { getInterviewTypeById } from '../data/interviewTypes.ts';

export interface StudioAssistantContext {
  role: string;
  track: string;
  level: string;
  isLive: boolean;
  activeQuestion?: string;
  recentTranscript: TranscriptTurn[];
}

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  languageCode: string;
  createdAt: string;
  audioBase64?: string | null;
  audioMimeType?: string | null;
  audioError?: string | null;
}

interface StudioAssistantProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLanguageCode: string;
  voiceId: string;
  speakerVolume: number;
  speakerMuted: boolean;
  onSpeakerVolumeChange: (volume: number) => void;
  studioContext: StudioAssistantContext;
}

const QUICK_PROMPTS = [
  {
    id: 'followup',
    label: 'Suggest a follow-up',
    text: 'Suggest one sharp follow-up question I can ask next based on the current interview context.',
  },
  {
    id: 'structure',
    label: 'Structure an answer',
    text: 'Give a concise framework to answer the current question with strong clarity and measurable impact.',
  },
  {
    id: 'explain',
    label: 'Explain this question',
    text: 'Briefly explain what the current interview question is really evaluating and what great answers include.',
  },
  {
    id: 'translate',
    label: 'Translate question',
    text: 'Translate the current interview question naturally into the selected studio assistant language and keep key technical terms clear.',
  },
];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const idx = reader.result.indexOf(',');
        resolve(idx >= 0 ? reader.result.slice(idx + 1) : reader.result);
      } else {
        reject(new Error('Failed to encode audio recording.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export function StudioAssistant({
  isOpen,
  onOpenChange,
  defaultLanguageCode,
  voiceId,
  speakerVolume,
  speakerMuted,
  onSpeakerVolumeChange,
  studioContext,
}: StudioAssistantProps) {
  const [assistantLangCode, setAssistantLangCode] = useState(defaultLanguageCode);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const playerRef = useRef<BoostedAudioPlayer | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastDefaultLangRef = useRef(defaultLanguageCode);

  useEffect(() => {
    playerRef.current?.setVolume(speakerVolume);
  }, [speakerVolume]);

  useEffect(() => {
    playerRef.current?.setMuted(speakerMuted);
  }, [speakerMuted]);

  // Follow changes to the main studio language selector
  useEffect(() => {
    if (defaultLanguageCode !== lastDefaultLangRef.current) {
      lastDefaultLangRef.current = defaultLanguageCode;
      setAssistantLangCode(defaultLanguageCode);
    }
  }, [defaultLanguageCode]);

  const activeLang = useMemo(
    () => getLanguageByCode(assistantLangCode),
    [assistantLangCode]
  );

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, isOpen, isSending, isTranscribing]);

  const stopPlayback = useCallback(() => {
    playerRef.current?.stop();
    setPlayingId(null);
  }, []);

  const stopRecordingTracks = useCallback(() => {
    if (recTimerRef.current !== null) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordingSec(0);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
      stopRecordingTracks();
      playerRef.current?.close();
      playerRef.current = null;
    };
  }, [stopPlayback, stopRecordingTracks]);

  const getBoostedPlayer = useCallback(() => {
    if (!playerRef.current) {
      playerRef.current = new BoostedAudioPlayer();
    }
    playerRef.current.setVolume(speakerVolume);
    playerRef.current.setMuted(speakerMuted);
    return playerRef.current;
  }, [speakerMuted, speakerVolume]);

  const playBase64WithBoost = useCallback(
    (msgId: string, base64: string) => {
      const player = getBoostedPlayer();
      setPlayingId(msgId);
      void player.playBase64(base64, {
        onEnded: () => {
          setPlayingId((cur) => (cur === msgId ? null : cur));
        },
        onError: () => {
          setPlayingId((cur) => (cur === msgId ? null : cur));
          setError('Could not play the generated voice reply in this browser.');
        },
      });
    },
    [getBoostedPlayer]
  );

  const playMessageAudio = useCallback(
    (msg: AssistantMessage) => {
      if (!msg.audioBase64) return;
      if (playingId === msg.id) {
        stopPlayback();
        return;
      }
      playBase64WithBoost(msg.id, msg.audioBase64);
    },
    [playBase64WithBoost, playingId, stopPlayback]
  );

  const submitQuestion = useCallback(
    async (questionText: string) => {
      const trimmed = questionText.trim();
      if (!trimmed || isSending) return;

      setError(null);
      const userMsg: AssistantMessage = {
        id: `ast-u-${Date.now()}`,
        role: 'user',
        text: trimmed,
        languageCode: activeLang.code,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setMessages((prev) => [...prev, userMsg]);
      setDraft('');
      setIsSending(true);

      try {
        const res = await fetch('/api/assistant/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            languageCode: activeLang.code,
            languageName: `${activeLang.name} (${activeLang.nativeName})`,
            voiceId,
            speakResponse: autoSpeak,
            history: historyPayload,
            context: {
              role: studioContext.role,
              track: studioContext.track,
              level: studioContext.level,
              isLive: studioContext.isLive,
              activeQuestion: studioContext.activeQuestion,
              recentTranscript: studioContext.recentTranscript.slice(-6).map((t) => ({
                speaker: t.speaker,
                text: t.text,
              })),
            },
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Assistant could not answer your question.');
        }

        const assistantMsg: AssistantMessage = {
          id: `ast-a-${Date.now()}`,
          role: 'assistant',
          text: data.answer,
          languageCode: activeLang.code,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          audioBase64: data.audioBase64 || null,
          audioMimeType: data.audioMimeType || 'audio/wav',
          audioError: data.audioError || null,
        };

        setMessages((prev) => [...prev, assistantMsg]);

        if (autoSpeak && assistantMsg.audioBase64) {
          playBase64WithBoost(assistantMsg.id, assistantMsg.audioBase64);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reach the Studio Assistant.');
      } finally {
        setIsSending(false);
      }
    },
    [activeLang, autoSpeak, isSending, messages, playBase64WithBoost, studioContext, voiceId]
  );

  const handleToggleRecording = useCallback(async () => {
    setError(null);
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone recording is not supported in this browser.');
      return;
    }

    stopPlayback();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        stopRecordingTracks();

        if (blob.size < 600) {
          setError('Recording was too short. Hold and speak your question clearly.');
          return;
        }

        void (async () => {
          setIsTranscribing(true);
          try {
            const audioBase64 = await blobToBase64(blob);
            const res = await fetch('/api/assistant/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64,
                mimeType,
                languageName: `${activeLang.name} (${activeLang.nativeName})`,
              }),
            });
            const data = await res.json();
            if (!res.ok) {
              throw new Error(data.error || 'Could not transcribe your voice question.');
            }
            const transcriptText = (data.text || '').trim();
            if (!transcriptText) {
              setError('No clear speech was detected. Please try speaking again.');
              return;
            }
            await submitQuestion(transcriptText);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Voice transcription failed.');
          } finally {
            setIsTranscribing(false);
          }
        })();
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSec(0);
      recTimerRef.current = window.setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch (err) {
      stopRecordingTracks();
      const message =
        err instanceof Error && /denied|permission/i.test(err.message)
          ? 'Microphone access was blocked. Allow microphone permission in your browser or type your question.'
          : err instanceof Error
            ? err.message
            : 'Unable to start microphone recording.';
      setError(message);
    }
  }, [activeLang, isRecording, stopPlayback, stopRecordingTracks, submitQuestion]);

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(draft);
  };

  return (
    <>
      {/* Compact launcher button in bottom-right */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open Studio Assistant"
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2.5 rounded-lg border border-gold/60 bg-accent px-4 py-2.5 text-sm font-medium text-[#FFFDF8] shadow-lg hover:bg-accent-hover cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <GirmaicEmblem className="h-6 w-6 shrink-0" />
          <span>Studio Assistant</span>
        </button>
      )}

      {/* Slide-over multilingual Voice + Written Assistant Panel */}
      {isOpen && (
        <aside
          aria-label="GIRMAIC CADENCE Studio Assistant"
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[430px] flex-col border-l border-line-strong habesha-panel shadow-2xl"
        >
          <TibebBand height={10} />

          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-line-strong/80 bg-[#FAF6EE] px-4 py-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <GirmaicEmblem className="h-9 w-9 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold leading-tight text-ink truncate">
                  Studio Assistant
                </h2>
                <p className="text-[11px] text-ink-muted truncate">
                  Written & voice support in every studio language
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopPlayback();
                if (isRecording && mediaRecorderRef.current?.state !== 'inactive') {
                  stopRecordingTracks();
                }
                onOpenChange(false);
              }}
              aria-label="Close Studio Assistant"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Language & Voice Reply Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-[#FFFDF8]/90 px-4 py-2.5">
            <label className="flex items-center gap-2 text-xs text-ink-secondary min-w-0 flex-1">
              <Globe className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
              <span className="sr-only">Assistant language</span>
              <select
                value={assistantLangCode}
                onChange={(e) => setAssistantLangCode(e.target.value)}
                className="w-full min-w-0 rounded border border-line-strong bg-[#FFFDF8] px-2 py-1 text-xs font-medium text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              >
                <optgroup label="Ethiopian National Languages">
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
            </label>

            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopPlayback();
                setAutoSpeak((v) => !v);
              }}
              aria-pressed={autoSpeak}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                autoSpeak
                  ? 'border-accent/40 bg-accent-soft text-accent'
                  : 'border-line-strong bg-[#FFFDF8] text-ink-muted hover:text-ink'
              }`}
            >
              {autoSpeak ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Voice on</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Voice off</span>
                </>
              )}
            </button>
          </div>

          {/* Synced speaker loudness control */}
          <div className="flex items-center gap-2.5 border-b border-line bg-[#FFFDF8]/75 px-4 py-2 text-xs">
            <Volume2 className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
            <label htmlFor="assistant-speaker-volume" className="text-[11px] font-medium text-ink-secondary whitespace-nowrap shrink-0">
              Volume
            </label>
            <input
              id="assistant-speaker-volume"
              type="range"
              min={0}
              max={200}
              step={5}
              value={speakerMuted ? 0 : Math.round(speakerVolume * 100)}
              onChange={(e) => onSpeakerVolumeChange(Number(e.target.value) / 100)}
              className="flex-1 h-1.5 cursor-pointer rounded-full accent-accent min-w-0"
            />
            <span className="font-mono text-[11px] text-ink tabular-nums w-10 text-right shrink-0">
              {speakerMuted ? 'Mute' : `${Math.round(speakerVolume * 100)}%`}
            </span>
          </div>

          {/* Studio context line */}
          <div className="flex items-center justify-between gap-2 border-b border-line/70 bg-[#FAF6EE]/70 px-4 py-1.5 text-[11px] text-ink-muted">
            <span className="truncate">
              {studioContext.role} · {getInterviewTypeById(studioContext.track).shortLabel}
            </span>
            <span className="font-medium text-accent shrink-0">
              {studioContext.isLive ? 'Live studio synced' : 'Setup mode'}
            </span>
          </div>

          {/* Error banner */}
          {error && (
            <div
              role="alert"
              className="mx-4 mt-3 flex items-start justify-between gap-2 rounded-md border border-clay/30 bg-clay-soft px-3 py-2 text-xs text-clay"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss assistant error"
                className="hover:opacity-75 cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Conversation messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="rounded-lg border border-gold/30 bg-[#FFFDF8] p-4 space-y-2">
                  <p className="font-display text-sm font-semibold text-ink">
                    Ready in {activeLang.name} ({activeLang.nativeName})
                  </p>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    Ask anything by voice or writing — follow-up questions, STAR phrasing, technical hints, or live translations. Every reply arrives in written form and spoken voice when Voice is on.
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    Quick support prompts
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {QUICK_PROMPTS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void submitQuestion(item.text)}
                        disabled={isSending || isRecording || isTranscribing}
                        className="rounded-md border border-line-strong bg-[#FFFDF8] px-3 py-2 text-left text-xs font-medium text-ink-secondary hover:border-accent/50 hover:text-accent disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const msgLang = getLanguageByCode(msg.languageCode);
                const isPlaying = playingId === msg.id;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-lg border p-3.5 space-y-2 ${
                      msg.role === 'assistant'
                        ? 'border-gold/35 bg-[#FFFDF8]'
                        : 'border-accent/25 bg-accent-soft/60 ml-6'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                      <span
                        className={`font-semibold ${
                          msg.role === 'assistant' ? 'text-accent' : 'text-ink'
                        }`}
                      >
                        {msg.role === 'assistant' ? 'Studio Assistant' : 'You'}
                      </span>
                      <span className="font-mono tabular-nums">{msg.createdAt}</span>
                    </div>

                    <p
                      className="text-sm leading-relaxed text-ink whitespace-pre-wrap"
                      dir={msgLang.rtl ? 'rtl' : 'ltr'}
                    >
                      {msg.text}
                    </p>

                    {msg.role === 'assistant' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {msg.audioBase64 ? (
                          <button
                            type="button"
                            onClick={() => playMessageAudio(msg)}
                            className="inline-flex items-center gap-1.5 rounded border border-accent/35 bg-accent-soft/80 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent-soft cursor-pointer transition-colors whitespace-nowrap"
                          >
                            {isPlaying ? (
                              <>
                                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                                <span>Stop voice</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>
                        ) : msg.audioError ? (
                          <span className="text-[11px] text-clay">
                            Voice unavailable: {msg.audioError}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {isTranscribing && (
              <div className="flex items-center gap-2 rounded-md border border-line bg-[#FFFDF8] px-3 py-2 text-xs text-ink-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" aria-hidden="true" />
                <span>Transcribing your spoken question…</span>
              </div>
            )}

            {isSending && (
              <div className="flex items-center gap-2 rounded-md border border-gold/30 bg-[#FFFDF8] px-3 py-2 text-xs text-ink-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" aria-hidden="true" />
                <span>
                  {autoSpeak
                    ? `Preparing written & spoken reply in ${activeLang.name}…`
                    : `Preparing written reply in ${activeLang.name}…`}
                </span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick prompts strip when conversation already started */}
          {messages.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto border-t border-line bg-[#FAF6EE]/80 px-4 py-2">
              {QUICK_PROMPTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void submitQuestion(item.text)}
                  disabled={isSending || isRecording || isTranscribing}
                  className="rounded border border-line-strong bg-[#FFFDF8] px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-accent/45 hover:text-accent disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* Voice + Written Composer */}
          <div className="border-t border-line-strong/80 bg-[#FAF6EE] p-3.5 space-y-2.5">
            {isRecording && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-clay/35 bg-clay-soft px-3 py-1.5 text-xs font-medium text-clay">
                <span className="inline-flex items-center gap-2">
                  <Mic className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                  <span>Recording voice question…</span>
                </span>
                <span className="font-mono tabular-nums">{formatDuration(recordingSec)}</span>
              </div>
            )}

            <form onSubmit={handleSubmitForm} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleRecording()}
                disabled={isSending || isTranscribing}
                aria-label={isRecording ? 'Stop recording and send' : 'Ask by voice'}
                title={isRecording ? 'Stop & send voice question' : 'Ask by voice'}
                className={`inline-flex items-center justify-center rounded-md border px-3 py-2 text-xs font-medium cursor-pointer transition-colors shrink-0 disabled:opacity-45 ${
                  isRecording
                    ? 'border-clay bg-clay text-white hover:bg-[#742219]'
                    : 'border-gold/55 bg-[#FFFDF8] text-ink hover:border-accent hover:text-accent'
                }`}
              >
                {isRecording ? (
                  <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={isRecording || isTranscribing}
                dir={activeLang.rtl ? 'rtl' : 'ltr'}
                placeholder={`Ask in ${activeLang.name} or any language…`}
                className="flex-1 min-w-0 rounded-md border border-line-strong bg-[#FFFDF8] px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:opacity-60"
              />

              <button
                type="submit"
                disabled={!draft.trim() || isSending || isRecording || isTranscribing}
                aria-label="Send written question"
                className="inline-flex items-center justify-center rounded-md bg-accent px-3 py-2 text-white hover:bg-accent-hover disabled:opacity-40 cursor-pointer transition-colors shrink-0"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
          <TibebBand height={8} />
        </aside>
      )}
    </>
  );
}
