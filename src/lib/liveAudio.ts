/**
 * Real-time PCM audio engine for Gemini 4 Live API & boosted WAV playback:
 * - Mic capture downsampled reliably to 16kHz 16-bit signed PCM little-endian
 *   using a zero-gain sink so speakers never duck from mic feedback loops
 * - Gapless 24kHz PCM playback queue routed through vocal leveling compressor,
 *   user-adjustable gain boost (0%–200%), and brickwall peak limiter
 * - Clean interruption, autoplay unlock, state monitoring, and speaker test chime
 */

export function downsampleFloat32(
  input: Float32Array,
  inputRate: number,
  targetRate: number
): Float32Array {
  if (inputRate === targetRate) return input;
  const ratio = inputRate / targetRate;
  const newLength = Math.round(input.length / ratio);
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    result[i] = count > 0 ? sum / count : input[Math.min(start, input.length - 1)] || 0;
  }
  return result;
}

export function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  return Math.sqrt(sumSq / samples.length);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const byteLength = binary.length;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function base64Pcm16ToFloat32(base64: string): Float32Array {
  const buffer = base64ToArrayBuffer(base64);
  const sampleCount = Math.floor(buffer.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  const view = new DataView(buffer);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

function getAudioContextConstructor(): typeof AudioContext {
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  );
}

interface VocalChainNodes {
  input: GainNode;
  masterGain: GainNode;
  analyser: AnalyserNode;
}

/**
 * Shared broadcast vocal chain:
 * input (pre-boost 1.35x) -> compressor (vocal leveler) -> analyser tap
 *                                                      -> masterGain (user 0..2.0)
 *                                                      -> limiter (prevents clipping)
 *                                                      -> destination
 */
function buildVocalChain(
  ctx: AudioContext,
  initialVolume: number,
  initialMuted: boolean
): VocalChainNodes {
  const input = ctx.createGain();
  input.gain.value = 1.35;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.14;

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;

  const masterGain = ctx.createGain();
  masterGain.gain.value = initialMuted ? 0 : Math.max(0, Math.min(2, initialVolume));

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.05;

  input.connect(compressor);
  compressor.connect(analyser);
  compressor.connect(masterGain);
  masterGain.connect(limiter);
  limiter.connect(ctx.destination);

  return { input, masterGain, analyser };
}

export class GaplessPcmPlayer {
  private ctx: AudioContext | null = null;
  private chain: VocalChainNodes | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private onSpeakingChange?: (speaking: boolean) => void;
  private onSuspendedChange?: (suspended: boolean) => void;
  private speaking = false;
  private volume = 1.4;
  private muted = false;

  constructor(options?: {
    onSpeakingChange?: (speaking: boolean) => void;
    onSuspendedChange?: (suspended: boolean) => void;
    initialVolume?: number;
    initialMuted?: boolean;
  }) {
    this.onSpeakingChange = options?.onSpeakingChange;
    this.onSuspendedChange = options?.onSuspendedChange;
    if (typeof options?.initialVolume === 'number') {
      this.volume = Math.max(0, Math.min(2, options.initialVolume));
    }
    if (typeof options?.initialMuted === 'boolean') {
      this.muted = options.initialMuted;
    }
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = getAudioContextConstructor();
      // Use native hardware sample rate so Bluetooth/desktop audio drivers never glitch or drop volume
      this.ctx = new AudioCtx();
      this.chain = buildVocalChain(this.ctx, this.volume, this.muted);
      this.ctx.onstatechange = () => {
        if (!this.ctx) return;
        this.onSuspendedChange?.(this.ctx.state !== 'running');
      };
      this.onSuspendedChange?.(this.ctx.state !== 'running');
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        if (this.ctx) {
          this.onSuspendedChange?.(this.ctx.state !== 'running');
        }
      }).catch(() => {
        this.onSuspendedChange?.(true);
      });
    }
    return this.ctx;
  }

  async unlock(): Promise<boolean> {
    try {
      const ctx = this.ensureContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Play a 1-sample silent buffer to firmly unlock iOS/Safari/Chrome audio hardware
      const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      const running = ctx.state === 'running';
      this.onSuspendedChange?.(!running);
      return running;
    } catch {
      this.onSuspendedChange?.(true);
      return false;
    }
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(2, volume));
    this.volume = clamped;
    this.applyGain();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  private applyGain(): void {
    if (!this.ctx || !this.chain) return;
    const target = this.muted ? 0 : this.volume;
    try {
      this.chain.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    } catch {
      this.chain.masterGain.gain.value = target;
    }
  }

  isSuspended(): boolean {
    return this.ctx ? this.ctx.state !== 'running' : false;
  }

  playTestChime(): void {
    const ctx = this.ensureContext();
    const destination = this.chain?.input || ctx.destination;
    const now = ctx.currentTime + 0.01;
    const notes = [523.25, 659.25, 783.99]; // warm C5-E5-G5 harmonic chime

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);

      env.gain.setValueAtTime(0.0001, now + idx * 0.11);
      env.gain.linearRampToValueAtTime(0.28, now + idx * 0.11 + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.36);

      osc.connect(env);
      env.connect(destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.38);
    });
  }

  enqueue(base64Pcm24k: string): void {
    const ctx = this.ensureContext();
    const samples = base64Pcm16ToFloat32(base64Pcm24k);
    if (samples.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
    audioBuffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.chain?.input || ctx.destination);

    const now = ctx.currentTime;
    if (this.nextStartTime < now + 0.02) {
      // 60ms cushion keeps live speech smooth and gapless across network jitter
      this.nextStartTime = now + 0.06;
    }

    source.start(this.nextStartTime);
    this.nextStartTime += audioBuffer.duration;
    this.activeSources.add(source);

    if (!this.speaking) {
      this.speaking = true;
      this.onSpeakingChange?.(true);
    }

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && this.speaking) {
        this.speaking = false;
        this.onSpeakingChange?.(false);
      }
    };
  }

  getLevel(): number {
    if (!this.chain?.analyser || !this.speaking) return 0;
    const data = new Uint8Array(this.chain.analyser.frequencyBinCount);
    this.chain.analyser.getByteTimeDomainData(data);
    let sumSq = 0;
    for (let i = 0; i < data.length; i++) {
      const normalized = (data[i] - 128) / 128;
      sumSq += normalized * normalized;
    }
    return Math.min(1, Math.sqrt(sumSq / data.length) * 3.5);
  }

  interrupt(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // already ended
      }
    }
    this.activeSources.clear();
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.speaking) {
      this.speaking = false;
      this.onSpeakingChange?.(false);
    }
  }

  close(): void {
    this.interrupt();
    if (this.ctx) {
      this.ctx.onstatechange = null;
      void this.ctx.close();
      this.ctx = null;
      this.chain = null;
    }
  }
}

/**
 * Reusable Web Audio player for base64 WAV/audio responses (Studio Assistant)
 * supporting 0%–200% live-adjustable loudness boost with clipping protection.
 */
export class BoostedAudioPlayer {
  private ctx: AudioContext | null = null;
  private chain: VocalChainNodes | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private volume = 1.4;
  private muted = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = getAudioContextConstructor();
      this.ctx = new AudioCtx();
      this.chain = buildVocalChain(this.ctx, this.volume, this.muted);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(2, volume));
    this.applyGain();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  private applyGain(): void {
    if (!this.ctx || !this.chain) return;
    const target = this.muted ? 0 : this.volume;
    try {
      this.chain.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    } catch {
      this.chain.masterGain.gain.value = target;
    }
  }

  stop(): void {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // already stopped
      }
      this.activeSource = null;
    }
  }

  async playBase64(
    base64: string,
    options?: { onEnded?: () => void; onError?: () => void }
  ): Promise<void> {
    this.stop();
    try {
      const ctx = this.ensureContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const rawBuffer = base64ToArrayBuffer(base64);
      const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.connect(this.chain?.input || ctx.destination);
      this.activeSource = source;
      source.onended = () => {
        if (this.activeSource === source) {
          this.activeSource = null;
          options?.onEnded?.();
        }
      };
      source.start(0);
    } catch {
      options?.onError?.();
    }
  }

  close(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.chain = null;
    }
  }
}

export interface MicCaptureHandle {
  stop: () => void;
  setMuted: (muted: boolean) => void;
  getLevel: () => number;
}

export async function startMicCapture(options: {
  onAudioChunk: (base64Pcm16k: string, rms: number) => void;
}): Promise<MicCaptureHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const AudioCtx = getAudioContextConstructor();
  // Use native hardware sample rate; downsampleFloat32 cleanly converts to 16kHz
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;

  // ScriptProcessorNode provides broad browser compatibility for raw PCM frames without extra worklet bundling
  const processor = ctx.createScriptProcessor(4096, 1, 1);

  // Route processor output into a ZERO-gain sink node so Chrome/Safari keep firing
  // onaudioprocess WITHOUT feeding mic audio into the speakers (which causes severe
  // echo cancellation ducking and quiet interviewer sound).
  const silentSink = ctx.createGain();
  silentSink.gain.value = 0;

  let muted = false;
  let stopped = false;

  source.connect(analyser);
  source.connect(processor);
  processor.connect(silentSink);
  silentSink.connect(ctx.destination);

  processor.onaudioprocess = (event) => {
    if (stopped) return;
    const raw = event.inputBuffer.getChannelData(0);
    if (muted) {
      return;
    }
    const downsampled = downsampleFloat32(raw, ctx.sampleRate, 16000);
    const rms = computeRms(downsampled);
    const base64 = float32ToPcm16Base64(downsampled);
    options.onAudioChunk(base64, rms);
  };

  return {
    setMuted(nextMuted: boolean) {
      muted = nextMuted;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    },
    getLevel(): number {
      if (muted || stopped) return 0;
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const normalized = (data[i] - 128) / 128;
        sumSq += normalized * normalized;
      }
      return Math.min(1, Math.sqrt(sumSq / data.length) * 3.8);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      processor.disconnect();
      silentSink.disconnect();
      analyser.disconnect();
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    },
  };
}
