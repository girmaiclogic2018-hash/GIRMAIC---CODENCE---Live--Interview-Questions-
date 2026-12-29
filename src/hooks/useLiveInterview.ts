import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AcousticMetrics,
  LiveSessionConfig,
  LiveStatus,
  TranscriptTurn,
} from '../types.ts';
import { GaplessPcmPlayer, startMicCapture } from '../lib/liveAudio.ts';
import type { MicCaptureHandle } from '../lib/liveAudio.ts';
import { countWords, detectFillers } from '../lib/speechMetrics.ts';

interface UseLiveInterviewResult {
  status: LiveStatus;
  error: string | null;
  isMuted: boolean;
  speakerVolume: number;
  speakerMuted: boolean;
  audioSuspended: boolean;
  elapsedSec: number;
  liveWpm: number;
  liveFillerTotal: number;
  liveFillerCounts: Record<string, number>;
  currentMonologueSec: number;
  transcript: TranscriptTurn[];
  micReady: boolean;
  getAudioLevels: () => { mic: number; coach: number };
  startSession: (config: LiveSessionConfig) => Promise<void>;
  toggleMute: () => void;
  setSpeakerVolume: (volume: number) => void;
  toggleSpeakerMute: () => void;
  resumeAudio: () => Promise<void>;
  testSpeakerSound: () => void;
  sendTextMessage: (text: string) => void;
  endSession: () => { transcript: TranscriptTurn[]; metrics: AcousticMetrics };
  clearError: () => void;
}

const VOLUME_STORAGE_KEY = 'girmaic_speaker_volume_v1';
const DEFAULT_SPEAKER_VOLUME = 1.4; // 140% clear, loud studio default

function loadSavedVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null) return DEFAULT_SPEAKER_VOLUME;
    const num = Number(raw);
    if (!Number.isFinite(num)) return DEFAULT_SPEAKER_VOLUME;
    return Math.max(0, Math.min(2, num));
  } catch {
    return DEFAULT_SPEAKER_VOLUME;
  }
}

const SPEECH_RMS_THRESHOLD = 0.018;
const PAUSE_THRESHOLD_SEC = 1.4;

function finalizeTurnMetrics(
  turn: TranscriptTurn,
  fallbackEndSec: number,
  languageCode: string
): TranscriptTurn {
  const endSec = Math.max(turn.startedAtSec + 1, turn.endedAtSec || fallbackEndSec);
  const durationSec = Math.max(1.2, endSec - turn.startedAtSec);
  const wordCount = countWords(turn.text, languageCode);
  const wpm = wordCount >= 3 ? Math.round((wordCount / durationSec) * 60) : 0;
  const { total, counts } = detectFillers(turn.text, languageCode);
  return {
    ...turn,
    endedAtSec: endSec,
    durationSec,
    wordCount,
    wpm: Math.min(260, wpm),
    fillerCount: total,
    fillersFound: counts,
  };
}

export function useLiveInterview(): UseLiveInterviewResult {
  const [status, setStatus] = useState<LiveStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [speakerVolume, setSpeakerVolumeState] = useState<number>(() => loadSavedVolume());
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [audioSuspended, setAudioSuspended] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveFillerTotal, setLiveFillerTotal] = useState(0);
  const [liveFillerCounts, setLiveFillerCounts] = useState<Record<string, number>>({});
  const [currentMonologueSec, setCurrentMonologueSec] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptTurn[]>([]);
  const [micReady, setMicReady] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const micRef = useRef<MicCaptureHandle | null>(null);
  const playerRef = useRef<GaplessPcmPlayer | null>(null);
  const standaloneTestPlayerRef = useRef<GaplessPcmPlayer | null>(null);
  const speakerVolumeRef = useRef<number>(speakerVolume);
  const speakerMutedRef = useRef<boolean>(false);
  const timerRef = useRef<number | null>(null);

  // Refs for real-time callback math (never stale closures)
  const sessionStartMsRef = useRef<number>(0);
  const transcriptRef = useRef<TranscriptTurn[]>([]);
  const isCoachSpeakingRef = useRef(false);
  const isMutedRef = useRef(false);
  const activeSpeakerRef = useRef<'interviewer' | 'candidate' | null>(null);
  const languageCodeRef = useRef<string>('en');

  // Acoustic counters
  const candidateSpeechSecRef = useRef(0);
  const interviewerSpeechSecRef = useRef(0);
  const silenceAccumSecRef = useRef(0);
  const inPauseRef = useRef(false);
  const pauseCountRef = useRef(0);
  const longestPauseSecRef = useRef(0);
  const currentMonologueSecRef = useRef(0);
  const longestMonologueSecRef = useRef(0);
  const lastChunkTimeMsRef = useRef(0);

  const getElapsedSec = useCallback(() => {
    if (!sessionStartMsRef.current) return 0;
    return Math.max(0, (Date.now() - sessionStartMsRef.current) / 1000);
  }, []);

  const recomputeLiveStats = useCallback(() => {
    const turns = transcriptRef.current;
    let totalWords = 0;
    let totalFillers = 0;
    const fillerBreakdown: Record<string, number> = {};
    let candidateDurFromTurns = 0;

    for (const t of turns) {
      if (t.speaker === 'candidate') {
        totalWords += countWords(t.text, languageCodeRef.current);
        candidateDurFromTurns += Math.max(1, t.endedAtSec - t.startedAtSec);
        const f = detectFillers(t.text, languageCodeRef.current);
        totalFillers += f.total;
        for (const [k, v] of Object.entries(f.counts)) {
          fillerBreakdown[k] = (fillerBreakdown[k] || 0) + v;
        }
      }
    }

    const effectiveSpeakingSec = Math.max(candidateSpeechSecRef.current, candidateDurFromTurns * 0.85, 0);
    const wpm = effectiveSpeakingSec >= 2 && totalWords >= 4
      ? Math.min(240, Math.round((totalWords / effectiveSpeakingSec) * 60))
      : 0;

    setLiveWpm(wpm);
    setLiveFillerTotal(totalFillers);
    setLiveFillerCounts(fillerBreakdown);
  }, []);

  const appendTranscriptChunk = useCallback(
    (speaker: 'interviewer' | 'candidate', chunk: string) => {
      const cleaned = chunk;
      if (!cleaned.trim() && cleaned.length === 0) return;
      const nowSec = getElapsedSec();
      const prev = transcriptRef.current;
      const last = prev[prev.length - 1];

      let next: TranscriptTurn[];
      if (last && last.speaker === speaker && activeSpeakerRef.current === speaker) {
        const joined =
          last.text.endsWith(' ') || cleaned.startsWith(' ') || /^[.,!?;:]/.test(cleaned)
            ? `${last.text}${cleaned}`
            : `${last.text} ${cleaned}`;
        const updated = finalizeTurnMetrics({ ...last, text: joined, endedAtSec: nowSec }, nowSec, languageCodeRef.current);
        next = [...prev.slice(0, -1), updated];
      } else {
        // Finalize previous turn if switching speakers
        const finalizedPrev = last ? finalizeTurnMetrics(last, nowSec, languageCodeRef.current) : null;
        const base = finalizedPrev ? [...prev.slice(0, -1), finalizedPrev] : prev;
        const freshTurn: TranscriptTurn = finalizeTurnMetrics(
          {
            id: `turn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            speaker,
            text: cleaned.trimStart(),
            startedAtSec: nowSec,
            endedAtSec: nowSec + 0.5,
            wordCount: 0,
            durationSec: 1,
            wpm: 0,
            fillerCount: 0,
            fillersFound: {},
          },
          nowSec + 1,
          languageCodeRef.current
        );
        next = [...base, freshTurn];
      }

      activeSpeakerRef.current = speaker;
      transcriptRef.current = next;
      setTranscript(next);
      recomputeLiveStats();
    },
    [getElapsedSec, recomputeLiveStats]
  );

  const stopHardware = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (micRef.current) {
      micRef.current.stop();
      micRef.current = null;
    }
    if (playerRef.current) {
      playerRef.current.close();
      playerRef.current = null;
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'end' }));
        }
        wsRef.current.close();
      } catch {
        // ignore close errors
      }
      wsRef.current = null;
    }
    setMicReady(false);
    setAudioSuspended(false);
    isCoachSpeakingRef.current = false;
  }, []);

  const buildMetrics = useCallback((): AcousticMetrics => {
    const totalDurationSec = Math.max(1, Math.round(getElapsedSec()));
    const turns = transcriptRef.current.map((t) => finalizeTurnMetrics(t, totalDurationSec, languageCodeRef.current));
    transcriptRef.current = turns;

    let candidateWordCount = 0;
    let fillerTotal = 0;
    const fillerBreakdown: Record<string, number> = {};
    let peakWpm = 0;
    let turnDurationSum = 0;

    for (const t of turns) {
      if (t.speaker === 'candidate') {
        candidateWordCount += t.wordCount;
        fillerTotal += t.fillerCount;
        turnDurationSum += t.durationSec;
        if (t.wordCount >= 8 && t.wpm > peakWpm) {
          peakWpm = t.wpm;
        }
        for (const [word, count] of Object.entries(t.fillersFound)) {
          fillerBreakdown[word] = (fillerBreakdown[word] || 0) + count;
        }
      }
    }

    const candidateSpeakingSec = Math.round(
      Math.max(candidateSpeechSecRef.current, turnDurationSum > 0 ? Math.min(totalDurationSec, turnDurationSum) : 0)
    );
    const interviewerSpeakingSec = Math.round(
      Math.max(interviewerSpeechSecRef.current, Math.max(0, totalDurationSec - candidateSpeakingSec - 4))
    );
    const combinedSpeak = Math.max(1, candidateSpeakingSec + interviewerSpeakingSec);
    const speakingBalancePct = Math.round((candidateSpeakingSec / combinedSpeak) * 100);

    const wpmBaseSec = Math.max(candidateSpeakingSec, 1);
    const averageWpm = candidateWordCount >= 4 ? Math.min(240, Math.round((candidateWordCount / wpmBaseSec) * 60)) : 0;
    const fillersPerMinute =
      candidateSpeakingSec >= 5 ? Number(((fillerTotal / candidateSpeakingSec) * 60).toFixed(1)) : fillerTotal;

    return {
      totalDurationSec,
      candidateSpeakingSec,
      interviewerSpeakingSec,
      candidateWordCount,
      averageWpm,
      peakWpm: Math.max(peakWpm, averageWpm),
      pauseCount: pauseCountRef.current,
      longestPauseSec: Number(longestPauseSecRef.current.toFixed(1)),
      longestMonologueSec: Math.round(longestMonologueSecRef.current),
      fillerTotal,
      fillersPerMinute,
      fillerBreakdown,
      turnCount: turns.filter((t) => t.speaker === 'candidate').length,
      speakingBalancePct,
    };
  }, [getElapsedSec]);

  const startSession = useCallback(
    async (config: LiveSessionConfig) => {
      stopHardware();
      setError(null);
      setStatus('connecting');
      setIsMuted(false);
      isMutedRef.current = false;
      setElapsedSec(0);
      setLiveWpm(0);
      setLiveFillerTotal(0);
      setLiveFillerCounts({});
      setCurrentMonologueSec(0);
      setTranscript([]);

      transcriptRef.current = [];
      activeSpeakerRef.current = null;
      languageCodeRef.current = config.languageCode || 'en';
      sessionStartMsRef.current = Date.now();
      candidateSpeechSecRef.current = 0;
      interviewerSpeechSecRef.current = 0;
      silenceAccumSecRef.current = 0;
      inPauseRef.current = false;
      pauseCountRef.current = 0;
      longestPauseSecRef.current = 0;
      currentMonologueSecRef.current = 0;
      longestMonologueSecRef.current = 0;
      lastChunkTimeMsRef.current = Date.now();

      // Create & immediately unlock 24kHz gapless playback engine inside the user click gesture
      const player = new GaplessPcmPlayer({
        initialVolume: speakerVolumeRef.current,
        initialMuted: speakerMutedRef.current,
        onSpeakingChange: (speaking) => {
          isCoachSpeakingRef.current = speaking;
          if (speaking) {
            setStatus('interviewer_speaking');
            currentMonologueSecRef.current = 0;
            setCurrentMonologueSec(0);
            silenceAccumSecRef.current = 0;
            inPauseRef.current = false;
          } else {
            setStatus(isMutedRef.current ? 'muted' : 'listening');
          }
        },
        onSuspendedChange: (suspended) => {
          setAudioSuspended(suspended);
        },
      });
      playerRef.current = player;
      void player.unlock();

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'start', config }));
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          setStatus(isMutedRef.current ? 'muted' : 'listening');
        } else if (msg.type === 'audio' && typeof msg.data === 'string') {
          playerRef.current?.enqueue(msg.data);
        } else if (msg.type === 'inputTranscript' && typeof msg.text === 'string') {
          appendTranscriptChunk('candidate', msg.text);
        } else if (msg.type === 'outputTranscript' && typeof msg.text === 'string') {
          appendTranscriptChunk('interviewer', msg.text);
        } else if (msg.type === 'interrupted') {
          playerRef.current?.interrupt();
          setStatus(isMutedRef.current ? 'muted' : 'listening');
        } else if (msg.type === 'turnComplete') {
          activeSpeakerRef.current = null;
        } else if (msg.type === 'error') {
          setError(String(msg.message || 'Live voice session encountered an error.'));
          setStatus('error');
        } else if (msg.type === 'closed' && msg.code !== 1000) {
          const reason = typeof msg.reason === 'string' && msg.reason ? `: ${msg.reason}` : '';
          setError(`Live session closed unexpectedly (code ${String(msg.code)})${reason}`);
          setStatus('error');
        }
      };

      ws.onerror = () => {
        setError('Unable to connect to the live voice server. Please check your connection and try again.');
        setStatus('error');
      };

      // Request microphone stream
      try {
        const mic = await startMicCapture({
          onAudioChunk: (base64, rms) => {
            const nowMs = Date.now();
            const dtSec = Math.min(0.6, Math.max(0.05, (nowMs - lastChunkTimeMsRef.current) / 1000));
            lastChunkTimeMsRef.current = nowMs;

            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
            }

            if (isCoachSpeakingRef.current) {
              interviewerSpeechSecRef.current += dtSec;
              return;
            }

            if (rms >= SPEECH_RMS_THRESHOLD) {
              candidateSpeechSecRef.current += dtSec;
              currentMonologueSecRef.current += dtSec;
              if (currentMonologueSecRef.current > longestMonologueSecRef.current) {
                longestMonologueSecRef.current = currentMonologueSecRef.current;
              }
              silenceAccumSecRef.current = 0;
              inPauseRef.current = false;
            } else {
              silenceAccumSecRef.current += dtSec;
              if (
                candidateSpeechSecRef.current > 1 &&
                silenceAccumSecRef.current >= PAUSE_THRESHOLD_SEC
              ) {
                if (!inPauseRef.current) {
                  inPauseRef.current = true;
                  pauseCountRef.current += 1;
                }
                if (silenceAccumSecRef.current > longestPauseSecRef.current) {
                  longestPauseSecRef.current = silenceAccumSecRef.current;
                }
                if (silenceAccumSecRef.current > 3.5) {
                  currentMonologueSecRef.current = 0;
                }
              }
            }
          },
        });
        micRef.current = mic;
        setMicReady(true);
      } catch {
        setMicReady(false);
        setError('Microphone access was blocked. You can allow mic access in your browser, or use the text reply box below.');
      }

      timerRef.current = window.setInterval(() => {
        setElapsedSec(getElapsedSec());
        setCurrentMonologueSec(Math.round(currentMonologueSecRef.current));
        recomputeLiveStats();
      }, 500);
    },
    [appendTranscriptChunk, getElapsedSec, recomputeLiveStats, stopHardware]
  );

  const toggleMute = useCallback(() => {
    const next = !isMutedRef.current;
    isMutedRef.current = next;
    setIsMuted(next);
    micRef.current?.setMuted(next);
    if (!isCoachSpeakingRef.current) {
      setStatus(next ? 'muted' : 'listening');
    }
  }, []);

  const sendTextMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'text', text: trimmed }));
        appendTranscriptChunk('candidate', trimmed);
        activeSpeakerRef.current = null;
      }
    },
    [appendTranscriptChunk]
  );

  const endSession = useCallback(() => {
    const metrics = buildMetrics();
    const finalTranscript = [...transcriptRef.current];
    stopHardware();
    setStatus('ended');
    setTranscript(finalTranscript);
    return { transcript: finalTranscript, metrics };
  }, [buildMetrics, stopHardware]);

  const getAudioLevels = useCallback(() => {
    return {
      mic: micRef.current?.getLevel() ?? 0,
      coach: playerRef.current?.getLevel() ?? 0,
    };
  }, []);

  const setSpeakerVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(2, volume));
    speakerVolumeRef.current = clamped;
    setSpeakerVolumeState(clamped);
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    if (clamped > 0 && speakerMutedRef.current) {
      speakerMutedRef.current = false;
      setSpeakerMuted(false);
      playerRef.current?.setMuted(false);
      standaloneTestPlayerRef.current?.setMuted(false);
    }
    playerRef.current?.setVolume(clamped);
    standaloneTestPlayerRef.current?.setVolume(clamped);
  }, []);

  const toggleSpeakerMute = useCallback(() => {
    const next = !speakerMutedRef.current;
    speakerMutedRef.current = next;
    setSpeakerMuted(next);
    playerRef.current?.setMuted(next);
    standaloneTestPlayerRef.current?.setMuted(next);
  }, []);

  const resumeAudio = useCallback(async () => {
    if (playerRef.current) {
      const ok = await playerRef.current.unlock();
      setAudioSuspended(!ok);
    }
  }, []);

  const testSpeakerSound = useCallback(() => {
    if (speakerMutedRef.current) {
      speakerMutedRef.current = false;
      setSpeakerMuted(false);
    }
    const targetPlayer =
      playerRef.current ||
      (standaloneTestPlayerRef.current ??= new GaplessPcmPlayer({
        initialVolume: speakerVolumeRef.current,
        initialMuted: false,
      }));
    targetPlayer.setVolume(speakerVolumeRef.current);
    targetPlayer.setMuted(false);
    void targetPlayer.unlock().then(() => {
      targetPlayer.playTestChime();
    });
  }, []);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    return () => {
      stopHardware();
      if (standaloneTestPlayerRef.current) {
        standaloneTestPlayerRef.current.close();
        standaloneTestPlayerRef.current = null;
      }
    };
  }, [stopHardware]);

  return {
    status,
    error,
    isMuted,
    speakerVolume,
    speakerMuted,
    audioSuspended,
    elapsedSec,
    liveWpm,
    liveFillerTotal,
    liveFillerCounts,
    currentMonologueSec,
    transcript,
    micReady,
    getAudioLevels,
    startSession,
    toggleMute,
    setSpeakerVolume,
    toggleSpeakerMute,
    resumeAudio,
    testSpeakerSound,
    sendTextMessage,
    endSession,
    clearError,
  };
}
