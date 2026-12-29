import { getLanguageByCode } from '../data/languages.ts';
import { getInterviewTypeById } from '../data/interviewTypes.ts';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isAsciiWord(term: string): boolean {
  return /^[A-Za-z0-9\s'-]+$/.test(term);
}

function buildFillerMatcher(languageCode = 'en'): {
  patterns: Array<{ label: string; regex: RegExp }>;
  combined: RegExp | null;
} {
  const lang = getLanguageByCode(languageCode);
  const terms = [...lang.fillerWords].sort((a, b) => b.length - a.length);
  if (terms.length === 0) return { patterns: [], combined: null };

  const patterns = terms.map((label) => {
    const escaped = escapeRegex(label);
    const regex = isAsciiWord(label)
      ? new RegExp(`\\b${escaped}\\b`, 'gi')
      : new RegExp(escaped, 'gi');
    return { label, regex };
  });

  const combinedParts = terms.map((t) => {
    const escaped = escapeRegex(t);
    return isAsciiWord(t) ? `\\b${escaped}\\b` : escaped;
  });

  return {
    patterns,
    combined: new RegExp(`(${combinedParts.join('|')})`, 'gi'),
  };
}

/**
 * Word counter supporting Latin, Ethiopic/Ge'ez, Devanagari, Arabic, and
 * space-free CJK scripts (approximating 1.7 chars per word for Mandarin/Japanese).
 */
export function countWords(text: string, languageCode = 'en'): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const lang = getLanguageByCode(languageCode);
  if (lang.isCjk) {
    const nonSpaceChars = cleaned.replace(/\s+/g, '').replace(/[.,!?。，！？、；：]/g, '').length;
    return Math.max(1, Math.round(nonSpaceChars / 1.7));
  }
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function detectFillers(
  text: string,
  languageCode = 'en'
): { total: number; counts: Record<string, number> } {
  const { patterns } = buildFillerMatcher(languageCode);
  const counts: Record<string, number> = {};
  let total = 0;

  let remaining = text;
  for (const { label, regex } of patterns) {
    regex.lastIndex = 0;
    const matches = remaining.match(regex);
    if (matches && matches.length > 0) {
      counts[label] = matches.length;
      total += matches.length;
      remaining = remaining.replace(regex, ' ');
    }
  }
  return { total, counts };
}

export function splitWithFillers(
  text: string,
  languageCode = 'en'
): Array<{ text: string; isFiller: boolean }> {
  const { combined } = buildFillerMatcher(languageCode);
  if (!combined) return [{ text, isFiller: false }];

  const parts: Array<{ text: string; isFiller: boolean }> = [];
  let lastIndex = 0;
  combined.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = combined.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, match.index), isFiller: false });
    }
    parts.push({ text: match[0], isFiller: true });
    lastIndex = combined.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), isFiller: false });
  }
  return parts;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getPacingZone(wpm: number): {
  label: string;
  tone: 'optimal' | 'fast' | 'slow' | 'idle';
} {
  if (wpm <= 0) return { label: 'Waiting', tone: 'idle' };
  if (wpm < 105) return { label: 'Measured / Slow', tone: 'slow' };
  if (wpm <= 160) return { label: 'On target', tone: 'optimal' };
  return { label: 'Brisk / Fast', tone: 'fast' };
}

export function formatScoreLabel(score: number): string {
  if (score >= 5) return 'Bar-raising';
  if (score === 4) return 'Strong';
  if (score === 3) return 'Solid';
  if (score === 2) return 'Developing';
  return 'Needs focus';
}

export function buildMarkdownReport(session: {
  role: string;
  track: string;
  level: string;
  languageName?: string;
  createdAt: string;
  metrics: {
    totalDurationSec: number;
    averageWpm: number;
    fillerTotal: number;
    fillersPerMinute: number;
    speakingBalancePct: number;
  };
  feedback: {
    headlineVerdict: string;
    overallSummary: string;
    scores: { structure: number; clarity: number; pacing: number; depth: number };
    pacingDiagnosis: { targetWpmRange: string; analysis: string; recommendations: string[] };
    clarityDiagnosis: { fillerAssessment: string; sharpMoments: string[]; ramblingMoments: string[] };
    questionBreakdown: Array<{
      questionSummary: string;
      originalExcerpt: string;
      tighterRewrite: string;
      estimatedRewriteSec: number;
    }>;
    nextSessionDrills: Array<{ title: string; durationLabel: string; instruction: string }>;
  };
}): string {
  const lines = [
    `# GIRMAIC CADENCE Interview Report — ${session.role}`,
    `Date: ${new Date(session.createdAt).toLocaleString()} | Language: ${session.languageName || 'English'} | Type: ${getInterviewTypeById(session.track).label} | Level: ${session.level}`,
    `Duration: ${formatDuration(session.metrics.totalDurationSec)} | Avg Pace: ${session.metrics.averageWpm} WPM | Fillers: ${session.metrics.fillerTotal} (${session.metrics.fillersPerMinute}/min) | Talk Share: ${session.metrics.speakingBalancePct}%`,
    '',
    `## Verdict`,
    session.feedback.headlineVerdict,
    '',
    session.feedback.overallSummary,
    '',
    `## Rubric (1–5)`,
    `- Structure: ${session.feedback.scores.structure}/5`,
    `- Clarity: ${session.feedback.scores.clarity}/5`,
    `- Pacing: ${session.feedback.scores.pacing}/5`,
    `- Depth: ${session.feedback.scores.depth}/5`,
    '',
    `## Pacing (${session.feedback.pacingDiagnosis.targetWpmRange})`,
    session.feedback.pacingDiagnosis.analysis,
    ...session.feedback.pacingDiagnosis.recommendations.map((r) => `- ${r}`),
    '',
    `## Clarity & Fillers`,
    session.feedback.clarityDiagnosis.fillerAssessment,
    '',
    `## Rewritten Tighter Answers`,
    ...session.feedback.questionBreakdown.flatMap((item, i) => [
      `### ${i + 1}. ${item.questionSummary}`,
      `Original: "${item.originalExcerpt}"`,
      `Tighter (~${item.estimatedRewriteSec}s): "${item.tighterRewrite}"`,
      '',
    ]),
    `## Next-Session Drills`,
    ...session.feedback.nextSessionDrills.map((d) => `- **${d.title}** (${d.durationLabel}): ${d.instruction}`),
  ];
  return lines.join('\n');
}
