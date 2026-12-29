import { useState } from 'react';
import type { TranscriptTurn } from '../types.ts';
import { formatDuration } from '../lib/speechMetrics.ts';

interface PacingTimelineChartProps {
  transcript: TranscriptTurn[];
}

export function PacingTimelineChart({ transcript }: PacingTimelineChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const candidateTurns = transcript.filter((t) => t.speaker === 'candidate' && t.wordCount >= 3);

  if (candidateTurns.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-ink-muted">
        Not enough spoken turns to chart a pacing curve yet.
      </div>
    );
  }

  const width = 680;
  const height = 220;
  const pad = { top: 24, right: 24, bottom: 38, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxWpm = Math.max(195, ...candidateTurns.map((t) => t.wpm + 18));
  const minWpm = 60;

  const toX = (idx: number) => {
    if (candidateTurns.length === 1) return pad.left + plotW / 2;
    return pad.left + (idx / (candidateTurns.length - 1)) * plotW;
  };
  const toY = (wpm: number) => {
    const clamped = Math.max(minWpm, Math.min(maxWpm, wpm));
    return pad.top + ((maxWpm - clamped) / (maxWpm - minWpm)) * plotH;
  };

  const targetTopY = toY(155);
  const targetBottomY = toY(120);

  const linePath = candidateTurns
    .map((t, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(t.wpm).toFixed(1)}`)
    .join(' ');

  const ticks = [80, 120, 155, 190].filter((t) => t <= maxWpm);
  const activeTurn = hoveredIdx !== null ? candidateTurns[hoveredIdx] : null;

  return (
    <div className="w-full">
      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[460px]"
          role="img"
          aria-label="Turn-by-turn speaking pace chart in words per minute"
        >
          {/* Target conversational clarity band (120-155 WPM) */}
          <rect
            x={pad.left}
            y={targetTopY}
            width={plotW}
            height={Math.max(4, targetBottomY - targetTopY)}
            fill="#EBF3EE"
          />
          <text
            x={pad.left + plotW - 6}
            y={targetTopY + 12}
            textAnchor="end"
            fill="#0F5132"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
          >
            Target 120–155 WPM
          </text>

          {/* Horizontal gridlines */}
          {ticks.map((tick) => {
            const y = toY(tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={pad.left + plotW}
                  y1={y}
                  y2={y}
                  stroke="#E0D5C2"
                  strokeDasharray={tick === 120 || tick === 155 ? '3 3' : undefined}
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 10}
                  y={y + 3}
                  textAnchor="end"
                  fill="#766654"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Curve line */}
          {candidateTurns.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#0F5132"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Turn points */}
          {candidateTurns.map((turn, idx) => {
            const cx = toX(idx);
            const cy = toY(turn.wpm);
            const hasFillers = turn.fillerCount > 0;
            const isHovered = hoveredIdx === idx;
            const pointColor =
              turn.wpm > 160 ? '#8F2D22' : turn.wpm < 105 ? '#A67C2E' : '#0F5132';

            return (
              <g
                key={turn.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <circle cx={cx} cy={cy} r={16} fill="transparent" />
                {hasFillers && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHovered ? 11 : 8}
                    fill="rgba(166, 124, 46, 0.18)"
                    stroke="#A67C2E"
                    strokeWidth={1.1}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 5.5 : 4.2}
                  fill={pointColor}
                  stroke="#FAF7F1"
                  strokeWidth={1.5}
                />
                <text
                  x={cx}
                  y={height - 14}
                  textAnchor="middle"
                  fill="#766654"
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  T{idx + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-3 text-xs text-ink-secondary">
        {activeTurn ? (
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="font-medium text-ink">
              Turn {(hoveredIdx ?? 0) + 1} · {formatDuration(activeTurn.startedAtSec)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{activeTurn.wpm} WPM</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{activeTurn.wordCount} words</span>
            <span aria-hidden="true">·</span>
            <span className={activeTurn.fillerCount > 0 ? 'text-gold font-medium' : ''}>
              {activeTurn.fillerCount} {activeTurn.fillerCount === 1 ? 'filler' : 'fillers'}
            </span>
          </div>
        ) : (
          <span>Hover a turn marker to inspect pace, word count, and filler density.</span>
        )}
        <div className="flex items-center gap-4 text-[11px] text-ink-muted">
          <span>Gold ring: filler detected</span>
          <span>Emerald band: optimal pace</span>
        </div>
      </div>
    </div>
  );
}
