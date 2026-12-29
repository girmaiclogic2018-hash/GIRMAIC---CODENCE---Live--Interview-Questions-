import { useEffect, useRef } from 'react';
import type { LiveStatus } from '../types.ts';

interface VoiceStageCanvasProps {
  status: LiveStatus;
  avatarUrl: string;
  coachName: string;
  getAudioLevels: () => { mic: number; coach: number };
}

export function VoiceStageCanvas({
  status,
  avatarUrl,
  coachName,
  getAudioLevels,
}: VoiceStageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let smoothedCoach = 0;
    let smoothedMic = 0;
    let phase = 0;

    // Authentic Habesha tibeb silk thread palette for harmonic bars
    const tibebThreadsCoach = ['#0F5132', '#C69B42', '#0F5132', '#1B4965'];
    const tibebThreadsCandidate = ['#C69B42', '#8F2D22', '#A67C2E', '#0F5132'];

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = 304;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const { mic, coach } = getAudioLevels();
      smoothedCoach = smoothedCoach * 0.8 + coach * 0.2;
      smoothedMic = smoothedMic * 0.8 + mic * 0.2;
      phase += prefersReduced ? 0.005 : 0.035;

      const cx = size / 2;
      const cy = size / 2;
      const baseRadius = 86;

      // Soft glowing shemma ivory disc behind the acoustic ring so it lifts cleanly off the studio room photo
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius + 46, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 252, 245, 0.56)';
      ctx.fill();

      // Delicate woven gold & emerald concentric selvedge rings
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius + 24, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(15, 81, 50, 0.32)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius + 7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(198, 155, 66, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const isCoach = status === 'interviewer_speaking' || smoothedCoach > 0.04;
      const isCandidate = !isCoach && status === 'listening' && smoothedMic > 0.03;
      const activeLevel = prefersReduced ? 0.15 : isCoach ? smoothedCoach : isCandidate ? smoothedMic : 0.025;

      const haloFill = isCoach
        ? 'rgba(15, 81, 50, 0.16)'
        : isCandidate
          ? 'rgba(198, 155, 66, 0.22)'
          : 'rgba(166, 124, 46, 0.07)';

      if (activeLevel > 0.035) {
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius + 14 + activeLevel * 32, 0, Math.PI * 2);
        ctx.fillStyle = haloFill;
        ctx.fill();
      }

      // 8 tiny Aksumite compass diamond nodes placed along outer circle
      for (let d = 0; d < 8; d++) {
        const a = (d / 8) * Math.PI * 2 - Math.PI / 2;
        const dx = cx + Math.cos(a) * (baseRadius + 24);
        const dy = cy + Math.sin(a) * (baseRadius + 24);
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = d % 2 === 0 ? '#8F2D22' : '#C69B42';
        ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
        ctx.restore();
      }

      // Alternating multi-color Habesha tibeb radial harmonic bars
      const barCount = 48;
      ctx.lineCap = 'round';
      for (let i = 0; i < barCount; i++) {
        const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
        const harmonic =
          Math.sin(angle * 4 + phase) * 0.5 +
          Math.cos(angle * 7 - phase * 1.4) * 0.35 +
          0.15;
        const idleRipple = status === 'connecting' ? Math.max(0, Math.sin(angle * 3 - phase * 1.5)) * 8 : 0;
        const length = 4 + idleRipple + Math.max(0, harmonic + 0.5) * activeLevel * 34;

        const r1 = baseRadius + 12;
        const r2 = r1 + length;
        const x1 = cx + Math.cos(angle) * r1;
        const y1 = cy + Math.sin(angle) * r1;
        const x2 = cx + Math.cos(angle) * r2;
        const y2 = cy + Math.sin(angle) * r2;

        let color = '#C3AE8B';
        if (isCoach) {
          color = tibebThreadsCoach[i % tibebThreadsCoach.length];
        } else if (isCandidate) {
          color = tibebThreadsCandidate[i % tibebThreadsCandidate.length];
        } else if (status === 'muted') {
          color = '#B5A58E';
        }

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = color;
        ctx.lineWidth = i % 4 === 0 ? 2.6 : 2;
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [getAudioLevels, status]);

  return (
    <div className="relative flex h-[304px] w-[304px] items-center justify-center mx-auto select-none">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-[304px] w-[304px]"
        aria-hidden="true"
      />
      <div className="relative h-[160px] w-[160px] overflow-hidden rounded-full border-[3px] border-[#C69B42] bg-surface-subtle shadow-md ring-2 ring-[#0F5132]/30">
        <img
          src={avatarUrl}
          alt={coachName}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-top"
        />
      </div>
    </div>
  );
}
