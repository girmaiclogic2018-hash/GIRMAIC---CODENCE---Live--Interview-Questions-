import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, ThinkingLevel } from '@google/genai';
import type { LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client for Interactions API (post-session feedback & question generation)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta Gemini client for Live API (BidiGenerateContent) & /voices
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta Gemini client for TTS (gemini-3.8-flash-lite-tts) & transcription (gemini-3.5-transcribe)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~#>]+/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

interface LiveStartConfig {
  track?: string;
  role?: string;
  level?: 'mid' | 'senior' | 'staff';
  persona?: 'rigorous' | 'supportive' | 'bar-raiser';
  voiceId?: string;
  coachName?: string;
  languageCode?: string;
  languageName?: string;
  focusQuestion?: {
    track?: string;
    category?: string;
    prompt?: string;
    focusAreas?: string[];
  } | null;
}

const VALID_TRACKS = new Set([
  'job',
  'behavioral',
  'technical',
  'mixed',
  'education',
  'visa',
  'police',
  'judge',
  'health',
  'marriage',
  'journalist',
  'crime_investigation',
  'knowledge',
  'history',
  'news',
  'love',
  'professional',
]);

interface IncomingClientMsg {
  type: 'start' | 'audio' | 'text' | 'contextUpdate' | 'end';
  config?: LiveStartConfig;
  data?: string;
  text?: string;
  instruction?: string;
}

const ALLOWED_PRESET_VOICES = new Set([
  'Kore',
  'Charon',
  'Zephyr',
  'Fenrir',
  'Puck',
  'Aoede',
  'Leda',
  'Orus',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
]);

function formatErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid/i.test(raw)) {
    return 'The API key is invalid or missing. Check your key in Settings > Secrets.';
  }
  if (/PERMISSION_DENIED|403/i.test(raw)) {
    return 'Permission denied by the Gemini API. Verify your API key in Settings > Secrets.';
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return 'Rate limit or quota reached. Please wait a moment or check your billing tier in Settings > Secrets.';
  }
  if (/GEMINI_API_KEY/i.test(raw) || !process.env.GEMINI_API_KEY) {
    return 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.';
  }
  if (raw.length > 260) {
    return 'The service could not complete this request right now. Please try again.';
  }
  return raw;
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 45;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 80);
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    res.status(429).json({ error: 'Too many requests in a short time. Please pause for a moment and try again.' });
    return;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  if (rateBuckets.size > 2000) {
    for (const [k, vals] of rateBuckets.entries()) {
      if (vals.every((t) => now - t >= RATE_WINDOW_MS)) {
        rateBuckets.delete(k);
      }
    }
  }
  next();
}

function buildInterviewerInstruction(config: LiveStartConfig): string {
  const role = (config.role || 'Senior Software Engineer').slice(0, 120);
  const level = config.level || 'senior';
  const track = config.track || 'behavioral';
  const persona = config.persona || 'rigorous';
  const coachName = (config.coachName || 'Maya').slice(0, 40);
  const languageName = (config.languageName || 'English').slice(0, 60);
  const languageCode = (config.languageCode || 'en').slice(0, 10);

  const personaTone: Record<string, string> = {
    rigorous:
      'Tone: composed, direct, realistic interviewer. Acknowledge briefly then probe specifically for concrete facts, reasoning, trade-offs, and personal ownership.',
    supportive:
      'Tone: warm, calm, encouraging coach. Give the person room to think, gently guide if they drift off-topic, and ask constructive follow-ups that pull out stronger clarity.',
    'bar-raiser':
      'Tone: crisp, high-bar senior interviewer. Challenge vague claims politely, test edge cases and consistency, and keep the pace focused and sharp.',
  };

  const trackGuidance: Record<string, string> = {
    job:
      'Interview Type: Job Interview. Act as an experienced hiring manager interviewing for the target role. Explore motivation, past accomplishments, teamwork, problem-solving, reliability, and practical day-one value.',
    behavioral:
      'Interview Type: Behavioral interview. Use STAR signals internally (Situation, Task, Action, Result). Ask for conflict resolution, ambiguity, failure recovery, cross-functional influence, or high-stakes prioritization.',
    technical:
      'Interview Type: Technical & Architecture interview. Probe system design, debugging methodology, trade-offs, failure modes, scaling limits, and clear verbal explanation without relying on a whiteboard.',
    mixed:
      'Interview Type: Mixed leadership & technical loop. Alternate between concrete technical decision-making / architecture questions and behavioral ownership / stakeholder questions.',
    education:
      'Interview Type: Education & Scholarship Interview. Act as a thoughtful university admissions committee member, scholarship panelist, or oral examiner. Explore academic readiness, intellectual curiosity, motivation, study plan, and future community impact.',
    visa:
      'Interview Type: Visa & Embassy Consular Interview. Act as a polite, crisp consular officer conducting a realistic visa interview. Ask short, direct questions about exact travel/study purpose, sponsor/funding clarity, documentation readiness, itinerary, and genuine ties to home country. Help them practice brief, calm, honest answers.',
    police:
      'Interview Type: Police & Screening Interview. Act as a calm, respectful law-enforcement panel interviewer conducting either an officer-recruitment screening or procedural public-safety interview. Focus on integrity, ethics, de-escalation, teamwork, composure under stress, and clear factual statements.',
    judge:
      'Interview Type: Judge & Courtroom Hearing Interview. Act as a dignified, impartial judge or bench examiner. Ask clear, fair questions testing factual accuracy, logical consistency, due process, ethical integrity, and calm courtroom composure. Maintain neutral judicial respect.',
    health:
      'Interview Type: Health & Medical Interview. Act as an empathetic senior clinician, nursing/medical panelist, or patient-communication coach. Focus on compassionate listening, plain-language explanation, patient safety, triage/prioritization, teamwork, and medical ethics (for educational interview practice only, not real medical diagnosis).',
    marriage:
      'Interview Type: Marriage & Family Readiness Interview. Act as a warm, respectful counselor or wise elder facilitating a thoughtful conversation about marriage. Explore trust, mutual respect, conflict repair, financial transparency, extended-family harmony, culture, parenting values, and shared life vision.',
    journalist:
      'Interview Type: Journalist & Press Interview. Act as a sharp, ethical senior editor or investigative journalist. Explore source verification, fairness, right of reply, human-centered storytelling, public-interest judgment, and holding accountability with integrity.',
    crime_investigation:
      'Interview Type: Crime Investigation & Fact-Finding Interview. Act as an objective, methodical senior investigator practicing ethical fact-finding. Focus on clear chronology, separating verified facts from assumptions, avoiding bias, evidence integrity, and calm professional questioning. Keep all content strictly educational, lawful, and respectful.',
    knowledge:
      'Interview Type: General Knowledge & Reasoning Interview. Act as an engaging panelist exploring civics, global affairs, science, culture, development, and ethics. Encourage well-reasoned positions supported by clear examples and open-minded consideration of counter-perspectives.',
    history:
      'Interview Type: History & Heritage Interview. Act as a warm, knowledgeable historian exploring Ethiopian, African, and world history, primary evidence, cultural heritage, cause-and-effect, and practical lessons humanity can learn today.',
    news:
      'Interview Type: Live News Broadcast Interview. Act as a poised television or radio news anchor conducting a crisp live interview. Ask timely, pointed follow-ups that reward headline-first answers, plain language for everyday listeners, factual poise, and concise timing.',
    love:
      'Interview Type: Love & Relationship Reflection Interview. Act as a compassionate, respectful emotional-intelligence guide. Explore genuine affection, trust, listening, emotional safety, healthy boundaries, honesty, forgiveness, and caring communication.',
    professional:
      'Interview Type: General Professional & Human-Service Interview. Adapt authentically to the exact profession or topic provided above (e.g., humanitarian aid, diplomacy, teaching, aviation, entrepreneurship, social work, agriculture, or community leadership). Ask realistic, helpful questions that serve real human growth and excellence.',
  };

  const languageRule =
    languageCode === 'en'
      ? 'Language: Conduct the entire interview in clear, natural English.'
      : `Language: Conduct the ENTIRE interview — greeting, questions, acknowledgments, follow-ups, and closing — fluently, respectfully, and naturally in ${languageName}. Do NOT switch to English except for universal acronyms or technical terms when natural in speech. Use natural idioms and respectful cultural register appropriate for ${languageName}.`;

  const focusBlock = config.focusQuestion?.prompt
    ? `\nOpening question to ask (translate naturally into ${languageName} if the prompt is in another language):\n"${config.focusQuestion.prompt}"\nFocus areas to probe after their answer: ${(config.focusQuestion.focusAreas || []).join(', ')}.`
    : `\nChoose a strong, realistic opening question tailored strictly to the interview type and focus topic above, spoken naturally in ${languageName}.`;

  return [
    `You are ${coachName}, conducting a live spoken mock interview in GIRMAIC CADENCE. Focus / role / topic: "${role}" (experience level: ${level}).`,
    languageRule,
    personaTone[persona] || personaTone.rigorous,
    trackGuidance[track] || trackGuidance.professional,
    focusBlock,
    'Conversation rules:',
    '- Speak naturally and concisely: 1 to 3 short sentences per turn. This is real-time voice, not an essay.',
    '- Ask only ONE question or follow-up at a time. Never read bullet lists, markdown, rubrics, or numerical scores aloud.',
    `- Let the person finish speaking before responding. If they ask for a pause, briefly reassure them in ${languageName}.`,
    '- If the person gives a strong answer, move to a deeper follow-up or transition smoothly to the next distinct question after 1–2 probes.',
    '- Do NOT reveal feedback scores mid-interview unless explicitly asked for a quick tip. Keep tips to one concise sentence if asked.',
    `- When the user asks to wrap up, close politely in ${languageName} with one short sentence thanking them and letting them know their structured clarity and pacing report is ready.`,
  ].join('\n');
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Iframe-compatible production security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.get('/api/voices', async (_req, res) => {
    const curated = [
      { id: 'Kore', name: 'Kore', description: 'Balanced, calm studio clarity' },
      { id: 'Charon', name: 'Charon', description: 'Composed, grounded baritone' },
      { id: 'Zephyr', name: 'Zephyr', description: 'Warm, articulate cadence' },
      { id: 'Fenrir', name: 'Fenrir', description: 'Direct, crisp technical tone' },
    ];
    if (!process.env.GEMINI_API_KEY) {
      res.json({ voices: curated, source: 'curated' });
      return;
    }
    try {
      const result = await liveAi.voices.list({
        type: ['prebuilt'],
        language_code: ['en-US'],
        page_size: 20,
      });
      const fetched = (result.voices || [])
        .filter((v) => v.id && v.display_name)
        .slice(0, 12)
        .map((v) => ({
          id: String(v.id),
          name: String(v.display_name),
          description: [v.gender, v.accent, v.description].filter(Boolean).join(' · ') || 'Natural English voice',
        }));
      res.json({
        voices: fetched.length > 0 ? fetched : curated,
        source: fetched.length > 0 ? 'live_api' : 'curated',
      });
    } catch {
      res.json({ voices: curated, source: 'curated' });
    }
  });

  app.post('/api/questions/generate', checkRateLimit, async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    const rawTrack = typeof req.body?.track === 'string' ? req.body.track : 'mixed';
    const track = VALID_TRACKS.has(rawTrack) ? rawTrack : 'mixed';
    const role = typeof req.body?.role === 'string' && req.body.role.trim() ? req.body.role.trim().slice(0, 120) : 'Senior Software Engineer';
    const level = req.body?.level === 'mid' || req.body?.level === 'staff' ? req.body.level : 'senior';
    const languageName = typeof req.body?.languageName === 'string' && req.body.languageName.trim() ? req.body.languageName.trim().slice(0, 60) : 'English';
    const humanTrackLabel = track.replace(/_/g, ' ');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          `You design authentic, respectful, practical mock interview questions across career, education, visa, law, justice, police, investigation, health, marriage, love, journalism, news, history, general knowledge, and all human-centered professions. Return concrete, non-generic prompts written naturally in ${languageName} (using authentic script such as Ge'ez for Amharic/Tigrigna/Gurage/Silte when appropriate). Keep JSON keys strictly in English.`,
        input:
          track === 'mixed'
            ? `Generate exactly 4 realistic behavioral and technical (2 each) mock interview questions for a ${level}-level ${role}, written in ${languageName}. Each prompt must be speakable in 1–2 crisp sentences. Write category, prompt, focusAreas, and rubricHint in ${languageName}.`
            : `Generate exactly 4 realistic "${humanTrackLabel}" mock interview questions focused on "${role}" (${level} level), written in ${languageName}. Keep them authentic, respectful, helpful, and speakable in 1–2 crisp sentences. Write category, prompt, focusAreas, and rubricHint in ${languageName}.`,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    track: {
                      type: 'string',
                      enum: track === 'mixed' ? ['behavioral', 'technical'] : [track],
                    },
                    category: { type: 'string', description: 'Short 2-3 word competency or topic label.' },
                    prompt: { type: 'string', description: 'The exact interview question asked out loud.' },
                    focusAreas: {
                      type: 'array',
                      items: { type: 'string' },
                      description: '3 concise things a strong answer covers.',
                    },
                    targetDurationSec: { type: 'integer', description: 'Target spoken answer duration in seconds (60-180).' },
                    rubricHint: { type: 'string', description: 'One concise coaching sentence on how to answer clearly.' },
                  },
                  required: ['track', 'category', 'prompt', 'focusAreas', 'targetDurationSec', 'rubricHint'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The model returned an empty response while generating questions.' });
        return;
      }
      const parsed = JSON.parse(rawText);
      const questions = (parsed.questions || []).map((q: Record<string, unknown>, idx: number) => ({
        id: `gen-${Date.now()}-${idx}`,
        track:
          track === 'mixed'
            ? q.track === 'technical'
              ? 'technical'
              : 'behavioral'
            : track,
        level,
        category: String(q.category || 'Core Topic'),
        prompt: String(q.prompt || ''),
        focusAreas: Array.isArray(q.focusAreas) ? q.focusAreas.map(String).slice(0, 4) : [],
        targetDurationSec: typeof q.targetDurationSec === 'number' ? Math.max(45, Math.min(240, q.targetDurationSec)) : 110,
        rubricHint: String(q.rubricHint || 'Answer clearly, stay calm and structured, and support your point with concrete specifics.'),
      }));

      res.json({ questions });
    } catch (err) {
      res.status(502).json({ error: formatErrorMessage(err) });
    }
  });

  app.post('/api/feedback', checkRateLimit, async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    const { track, role, level, persona, languageName, focusQuestionPrompt, transcript, metrics } = req.body || {};
    const safeTrack = typeof track === 'string' && VALID_TRACKS.has(track) ? track : 'behavioral';
    const safeRole = typeof role === 'string' && role.trim() ? role.trim().slice(0, 120) : 'Senior Software Engineer';
    const safeLevel = level === 'mid' || level === 'staff' ? level : 'senior';
    const safePersona = persona === 'supportive' || persona === 'bar-raiser' ? persona : 'rigorous';
    const safeFocusPrompt =
      typeof focusQuestionPrompt === 'string' && focusQuestionPrompt.trim()
        ? focusQuestionPrompt.trim().slice(0, 500)
        : 'Open multi-question interview';
    const activeLang = typeof languageName === 'string' && languageName.trim() ? languageName.trim().slice(0, 60) : 'English';

    if (!Array.isArray(transcript) || transcript.length === 0) {
      res.status(400).json({ error: 'Cannot analyze an empty transcript. Speak at least one answer first.' });
      return;
    }

    const safeTranscript = transcript
      .slice(-120)
      .filter((t): t is { speaker: string; startedAtSec?: number; wpm?: number; fillerCount?: number; text: string } =>
        Boolean(t && typeof t === 'object' && typeof t.text === 'string' && t.text.trim())
      )
      .map((t) => ({
        speaker: t.speaker === 'interviewer' ? 'interviewer' : 'candidate',
        startedAtSec: typeof t.startedAtSec === 'number' && Number.isFinite(t.startedAtSec) ? Math.max(0, t.startedAtSec) : 0,
        wpm: typeof t.wpm === 'number' && Number.isFinite(t.wpm) ? Math.max(0, Math.min(400, Math.round(t.wpm))) : 0,
        fillerCount: typeof t.fillerCount === 'number' && Number.isFinite(t.fillerCount) ? Math.max(0, Math.min(500, Math.round(t.fillerCount))) : 0,
        text: t.text.trim().slice(0, 4000),
      }));

    const candidateTurns = safeTranscript.filter((t) => t.speaker === 'candidate');
    if (candidateTurns.length === 0) {
      res.status(400).json({ error: 'No candidate speech was captured in this session.' });
      return;
    }

    const formattedTranscript = safeTranscript
      .map((t) => {
        const ts = `${Math.floor(t.startedAtSec / 60)}:${String(Math.floor(t.startedAtSec % 60)).padStart(2, '0')}`;
        const stats = t.speaker === 'candidate' ? ` [wpm=${t.wpm}, fillers=${t.fillerCount}]` : '';
        return `[${ts}] ${t.speaker.toUpperCase()}${stats}: ${t.text}`;
      })
      .join('\n');

    const frameworkByTrack: Record<string, string[]> = {
      technical: ['Clarify Constraints', 'Core Approach', 'Trade-offs & Edge Cases', 'Validation / Complexity'],
      behavioral: ['Situation', 'Task & Stakes', 'Action (Ownership)', 'Result & Metric'],
      job: ['Role Fit & Context', 'Relevant Proof', 'Action & Judgment', 'Value Delivered'],
      education: ['Motivation & Story', 'Academic Preparation', 'Program Fit', 'Future Impact'],
      visa: ['Purpose of Travel', 'Funding & Plan', 'Ties to Home Country', 'Conciseness & Composure'],
      police: ['Integrity & Safety', 'Calm De-escalation', 'Procedure & Judgment', 'Clear Factual Tone'],
      judge: ['Core Principle', 'Factual Evidence', 'Fairness & Balance', 'Composed Delivery'],
      crime_investigation: ['Chronology & Facts', 'Objective Corroboration', 'Avoiding Bias', 'Clear Documentation'],
      health: ['Empathy & Listening', 'Plain-Language Clarity', 'Safety & Prioritization', 'Shared Next Steps'],
      marriage: ['Mutual Respect & Values', 'Honest Communication', 'Conflict Repair', 'Shared Life Vision'],
      love: ['Emotional Honesty', 'Kindness & Listening', 'Healthy Boundaries', 'Consistent Care'],
      journalist: ['Core Public Question', 'Verification & Evidence', 'Fairness & Right of Reply', 'Human Dignity'],
      news: ['Headline First', 'Verified Key Fact', 'Everyday Impact', 'Crisp Timing'],
      knowledge: ['Clear Thesis', 'Supporting Facts', 'Balanced Perspectives', 'Insightful Takeaway'],
      history: ['Historical Context', 'Evidence & Drivers', 'Multiple Perspectives', 'Modern Human Lesson'],
      professional: ['Human Need & Context', 'Personal Ownership', 'Judgment & Ethics', 'Meaningful Outcome'],
    };
    const frameworkStages =
      frameworkByTrack[safeTrack] ||
      ['Context & Stakes', 'Personal Ownership', 'Reasoning & Balance', 'Outcome & Clarity'];

    const promptText = `Analyze this live mock interview session and provide concrete, honest, structured clarity and pacing feedback.

Session metadata:
- Interview language: ${activeLang}
- Track: ${safeTrack}
- Role: ${safeRole}
- Level: ${safeLevel}
- Interviewer style: ${safePersona}
- Focus question: ${safeFocusPrompt}

Measured speaking metrics (computed directly from the candidate's audio stream & transcript):
- Total session duration: ${metrics?.totalDurationSec ?? 0}s
- Candidate speaking time: ${metrics?.candidateSpeakingSec ?? 0}s (${metrics?.speakingBalancePct ?? 0}% of total talk time)
- Candidate word count: ${metrics?.candidateWordCount ?? 0}
- Average speaking pace: ${metrics?.averageWpm ?? 0} WPM (ideal conversational clarity band: 120–155 WPM)
- Peak turn pace: ${metrics?.peakWpm ?? 0} WPM
- Longest continuous monologue: ${metrics?.longestMonologueSec ?? 0}s
- Detected pauses (>=1.4s): ${metrics?.pauseCount ?? 0}, longest pause: ${metrics?.longestPauseSec ?? 0}s
- Total filler words: ${metrics?.fillerTotal ?? 0} (${metrics?.fillersPerMinute ?? 0} per minute)
- Filler breakdown: ${JSON.stringify(metrics?.fillerBreakdown || {})}

Required framework stages for frameworkCoverage (keep exact stage labels or localize cleanly):
${frameworkStages.map((s) => `- ${s}`).join('\n')}

Full transcript:
${formattedTranscript}

Instructions:
- Write ALL feedback prose (verdict, summary, scoreNotes, pacingDiagnosis analysis & recommendations, clarityDiagnosis, framework notes, questionBreakdown summaries/strengths/gaps/tighterRewrite, and nextSessionDrills) naturally in ${activeLang}. Keep JSON keys and enum values strictly in English.
- Score strictly on a 1–5 integer scale (1 = needs major work, 3 = solid baseline, 4 = strong, 5 = crisp bar-raising). Never inflate scores if an answer is short or thin.
- Ground every observation in exact quotes from the candidate transcript.
- In questionBreakdown, rewrite the candidate's actual excerpt into a tighter, sharper spoken version in ${activeLang} (20–35 seconds spoken length) they could say out loud.
- Give 3 specific, actionable next-session vocal or structure drills.
- Use plain, direct coaching prose without hype or fluff.`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          `You are an expert multilingual executive interview coach fluent in ${activeLang}, specializing in spoken clarity, vocal pacing, filler reduction, and crisp structured storytelling. Be candid, specific, and grounded strictly in the provided transcript and measured acoustic metrics.`,
        input: promptText,
        generation_config: {
          thinking_level: 'medium',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headlineVerdict: { type: 'string', description: 'Crisp 1-sentence bottom-line verdict on clarity and pacing.' },
              overallSummary: { type: 'string', description: '2-3 sentence candid summary of how the candidate came across.' },
              scores: {
                type: 'object',
                properties: {
                  structure: { type: 'integer', description: '1-5 integer' },
                  clarity: { type: 'integer', description: '1-5 integer' },
                  pacing: { type: 'integer', description: '1-5 integer' },
                  depth: { type: 'integer', description: '1-5 integer' },
                },
                required: ['structure', 'clarity', 'pacing', 'depth'],
              },
              scoreNotes: {
                type: 'object',
                properties: {
                  structure: { type: 'string', description: 'Concise 1-line rationale' },
                  clarity: { type: 'string', description: 'Concise 1-line rationale' },
                  pacing: { type: 'string', description: 'Concise 1-line rationale' },
                  depth: { type: 'string', description: 'Concise 1-line rationale' },
                },
                required: ['structure', 'clarity', 'pacing', 'depth'],
              },
              pacingDiagnosis: {
                type: 'object',
                properties: {
                  status: { type: 'string', enum: ['optimal', 'fast', 'slow', 'uneven'] },
                  targetWpmRange: { type: 'string' },
                  analysis: { type: 'string' },
                  recommendations: { type: 'array', items: { type: 'string' } },
                },
                required: ['status', 'targetWpmRange', 'analysis', 'recommendations'],
              },
              clarityDiagnosis: {
                type: 'object',
                properties: {
                  fillerAssessment: { type: 'string' },
                  sharpMoments: { type: 'array', items: { type: 'string' } },
                  ramblingMoments: { type: 'array', items: { type: 'string' } },
                },
                required: ['fillerAssessment', 'sharpMoments', 'ramblingMoments'],
              },
              frameworkCoverage: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    stage: { type: 'string' },
                    status: { type: 'string', enum: ['strong', 'partial', 'missing'] },
                    evidenceQuote: { type: 'string' },
                    note: { type: 'string' },
                  },
                  required: ['stage', 'status', 'evidenceQuote', 'note'],
                },
              },
              questionBreakdown: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    questionSummary: { type: 'string' },
                    strengths: { type: 'array', items: { type: 'string' } },
                    gaps: { type: 'array', items: { type: 'string' } },
                    originalExcerpt: { type: 'string' },
                    tighterRewrite: { type: 'string' },
                    estimatedRewriteSec: { type: 'integer' },
                  },
                  required: ['questionSummary', 'strengths', 'gaps', 'originalExcerpt', 'tighterRewrite', 'estimatedRewriteSec'],
                },
              },
              nextSessionDrills: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    durationLabel: { type: 'string' },
                    instruction: { type: 'string' },
                  },
                  required: ['title', 'durationLabel', 'instruction'],
                },
              },
            },
            required: [
              'headlineVerdict',
              'overallSummary',
              'scores',
              'scoreNotes',
              'pacingDiagnosis',
              'clarityDiagnosis',
              'frameworkCoverage',
              'questionBreakdown',
              'nextSessionDrills',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The model returned an empty feedback report.' });
        return;
      }
      const feedback = JSON.parse(rawText);
      res.json({ feedback });
    } catch (err) {
      res.status(502).json({ error: formatErrorMessage(err) });
    }
  });

  // Transcribe spoken questions for the Studio Assistant in any Ethiopian or international language
  app.post('/api/assistant/transcribe', checkRateLimit, async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.' });
        return;
      }
      const { audioBase64, mimeType, languageName } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Missing recorded audio data.' });
        return;
      }
      const cleanedBase64 = audioBase64.includes(',')
        ? audioBase64.split(',').pop()?.trim() || ''
        : audioBase64.trim();
      if (!cleanedBase64 || cleanedBase64.length > 12 * 1024 * 1024) {
        res.status(400).json({ error: 'Recorded audio payload is empty or exceeds the maximum size.' });
        return;
      }
      const candidateMime =
        typeof mimeType === 'string'
          ? mimeType.split(';')[0].trim().toLowerCase()
          : 'audio/webm';
      const safeMime = ALLOWED_AUDIO_MIMES.has(candidateMime) ? candidateMime : 'audio/webm';
      const safeLang =
        typeof languageName === 'string' && languageName.trim()
          ? languageName.trim().slice(0, 80)
          : 'its original spoken language';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        store: false,
        input: [
          {
            type: 'audio',
            data: cleanedBase64,
            mime_type: safeMime,
          },
          {
            type: 'text',
            text: `Transcribe this spoken audio accurately. Hint: the speaker may be using ${safeLang} (including Ethiopian languages like Amharic, Afaan Oromo, Somali, Tigrigna, Wolayta, Gurage, Sidama, Gamo, Silte, or Afar, or an international language). Use the authentic native script (such as Ge'ez for Amharic/Tigrigna) when appropriate. Return only the transcription text with no quotes or commentary.`,
          },
        ],
      });

      res.json({ text: interaction.output_text?.trim() || '' });
    } catch (err) {
      res.status(502).json({ error: formatErrorMessage(err) });
    }
  });

  // Multilingual Gemini Studio Assistant: written response + optional spoken WAV audio reply
  app.post('/api/assistant/ask', checkRateLimit, async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.' });
        return;
      }
      const {
        message,
        languageCode,
        languageName,
        voiceId,
        speakResponse = true,
        history = [],
        context = {},
      } = req.body ?? {};

      const cleanMessage = typeof message === 'string' ? message.trim().slice(0, 2500) : '';
      if (!cleanMessage) {
        res.status(400).json({ error: 'Please enter or speak a question for the assistant.' });
        return;
      }

      const safeLangName =
        typeof languageName === 'string' && languageName.trim()
          ? languageName.trim().slice(0, 80)
          : 'English';
      const safeLangCode =
        typeof languageCode === 'string' && languageCode.trim()
          ? languageCode.trim().slice(0, 12)
          : 'en';

      const ctx = context && typeof context === 'object' ? context : {};
      const ctxParts: string[] = [];
      if (ctx.role) ctxParts.push(`Target role: ${String(ctx.role).slice(0, 120)}`);
      if (ctx.level) ctxParts.push(`Seniority: ${String(ctx.level).slice(0, 30)}`);
      if (ctx.track) ctxParts.push(`Track: ${String(ctx.track).slice(0, 30)}`);
      if (ctx.isLive) ctxParts.push('Studio status: Live interview currently in progress');
      if (ctx.activeQuestion) ctxParts.push(`Current question: "${String(ctx.activeQuestion).slice(0, 500)}"`);
      if (Array.isArray(ctx.recentTranscript) && ctx.recentTranscript.length > 0) {
        const recent = ctx.recentTranscript
          .slice(-6)
          .map((t: { speaker?: string; text?: string }) => {
            const label = t?.speaker === 'interviewer' ? 'Interviewer' : 'Candidate';
            return `${label}: ${String(t?.text || '').slice(0, 300)}`;
          })
          .join('\n');
        ctxParts.push(`Recent live transcript:\n${recent}`);
      }

      const systemInstruction = [
        'You are the GIRMAIC CADENCE Studio Support Assistant — an expert, warm, culturally respectful multilingual interview support partner inside a live Ethiopian Habesha-inspired mock-interview studio.',
        'You speak and write fluently in ALL Ethiopian national languages (Amharic / አማርኛ, Afaan Oromo, Somali / Af-Soomaali, Tigrigna / ትግርኛ, Wolayta, Gurage, Sidama, Gamo, Silte, Afar) and ALL major international languages (English, Mandarin Chinese, Hindi, Spanish, Arabic, French, Bengali, Portuguese, Russian, Urdu, Indonesian, Swahili, German, Japanese, Turkish, Korean, and others).',
        safeLangCode === 'en'
          ? 'Primary response language: English. If the user explicitly asks for another language or asks in another language, reply fluently in that language.'
          : `Primary response language: ${safeLangName}. Respond clearly and naturally in ${safeLangName} using its authentic script (e.g., Ge'ez/Ethiopic script for Amharic and Tigrigna, Arabic script for Arabic/Urdu). If the user explicitly requests a translation or asks in a different language, follow their request fluently.`,
        'Help both interviewers and candidates with anything they need across ALL human and professional interviews — job, behavioral, technical, education, visa, police, judge, crime investigation, health, marriage, love, journalism, news, history, general knowledge, and any other profession or life conversation — including follow-up questions, answer phrasing, cultural/ethical hints, explanations, and real-time translations.',
        'Keep responses crisp, practical, and speakable (2 to 5 concise sentences, or at most 3 short points) so they sound natural when read aloud. Avoid heavy markdown tables or long code blocks unless explicitly requested.',
        ctxParts.length > 0 ? `\nCurrent studio context:\n${ctxParts.join('\n')}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const formattedHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; text?: string }) => {
              const speaker = h?.role === 'assistant' ? 'Assistant' : 'User';
              return `${speaker}: ${String(h?.text || '').slice(0, 600)}`;
            })
            .join('\n')
        : '';

      const promptInput = formattedHistory
        ? `Previous assistant conversation:\n${formattedHistory}\n\nLatest question:\n${cleanMessage}`
        : cleanMessage;

      const textInteraction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        system_instruction: systemInstruction,
        input: promptInput,
      });

      const answer = textInteraction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'The assistant returned an empty response.' });
        return;
      }

      let audioBase64: string | null = null;
      let audioMimeType: string | null = null;
      let audioError: string | null = null;

      if (speakResponse !== false) {
        const spokenText = stripMarkdownForSpeech(answer).slice(0, 1200);
        if (spokenText) {
          const validVoice =
            typeof voiceId === 'string' && ALLOWED_PRESET_VOICES.has(voiceId)
              ? voiceId
              : 'Zephyr';
          try {
            const ttsInteraction = await audioAi.interactions.create({
              model: 'gemini-3.8-flash-lite-tts',
              input: [
                {
                  type: 'text',
                  text: spokenText,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style: 'Warm, clear, articulate multilingual interview support assistant',
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [{ voice: validVoice }],
              },
              store: false,
            });
            const rawAudio = ttsInteraction.output_audio?.data;
            if (rawAudio) {
              audioBase64 = rawAudio;
              audioMimeType = 'audio/wav';
            } else {
              audioError = 'Voice audio was not returned for this reply.';
            }
          } catch (ttsErr) {
            audioError = formatErrorMessage(ttsErr);
          }
        }
      }

      res.json({
        answer,
        audioBase64,
        audioMimeType,
        audioError,
      });
    } catch (err) {
      res.status(502).json({ error: formatErrorMessage(err) });
    }
  });

  const server = http.createServer(app);

  // WebSocket bridge for Gemini 4 Live API (16kHz PCM input, 24kHz PCM output)
  const wss = new WebSocketServer({ server, path: '/api/live', maxPayload: 2 * 1024 * 1024 });

  wss.on('connection', (clientWs) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isConnecting = false;
    let isClosed = false;

    const cleanupSession = () => {
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors on teardown
        }
        liveSession = null;
      }
    };

    clientWs.on('message', async (rawData) => {
      let msg: IncomingClientMsg;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      if (msg.type === 'start') {
        if (liveSession || isConnecting) return;
        if (!process.env.GEMINI_API_KEY) {
          sendJson(clientWs, {
            type: 'error',
            message: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
          });
          return;
        }

        isConnecting = true;
        const cfg = msg.config || {};
        const voiceName = cfg.voiceId && (ALLOWED_PRESET_VOICES.has(cfg.voiceId) || /^[A-Za-z][A-Za-z0-9_-]{1,32}$/.test(cfg.voiceId))
          ? cfg.voiceId
          : 'Kore';

        try {
          const session = await liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.MINIMAL,
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction: buildInterviewerInstruction(cfg),
            },
            callbacks: {
              onopen: () => {
                if (!isClosed) {
                  sendJson(clientWs, { type: 'ready' });
                }
              },
              onmessage: (message: LiveServerMessage) => {
                if (isClosed) return;
                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  sendJson(clientWs, {
                    type: 'inputTranscript',
                    text: content.inputTranscription.text,
                  });
                }
                if (content?.outputTranscription?.text) {
                  sendJson(clientWs, {
                    type: 'outputTranscript',
                    text: content.outputTranscription.text,
                  });
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendJson(clientWs, {
                      type: 'audio',
                      data: part.inlineData.data,
                    });
                  }
                }
                if (content?.interrupted) {
                  sendJson(clientWs, { type: 'interrupted' });
                }
                if (content?.turnComplete) {
                  sendJson(clientWs, { type: 'turnComplete' });
                }
              },
              onerror: (event: ErrorEvent) => {
                if (!isClosed) {
                  sendJson(clientWs, {
                    type: 'error',
                    message: formatErrorMessage(event.message || 'Live voice connection error.'),
                  });
                }
              },
              onclose: (event: CloseEvent) => {
                if (!isClosed && event.code !== 1000) {
                  sendJson(clientWs, {
                    type: 'closed',
                    code: event.code,
                    reason: event.reason || '',
                  });
                }
                liveSession = null;
              },
            },
          });

          if (isClosed) {
            session.close();
            return;
          }

          liveSession = session;
          isConnecting = false;

          // Prompt the interviewer to open naturally in the chosen language
          const targetLangName = cfg.languageName || 'English';
          const kickOffPrompt = cfg.focusQuestion?.prompt
            ? `Begin the mock interview now in ${targetLangName}. Greet the candidate warmly in one short line in ${targetLangName} and ask this opening question naturally in ${targetLangName}: "${cfg.focusQuestion.prompt}"`
            : `Begin the mock interview now in ${targetLangName}. Greet the candidate in one short line in ${targetLangName} and ask your opening ${cfg.track || 'behavioral'} interview question for a ${cfg.level || 'senior'} ${cfg.role || 'Software Engineer'} in ${targetLangName}.`;

          session.sendRealtimeInput({ text: kickOffPrompt });
        } catch (err) {
          isConnecting = false;
          sendJson(clientWs, {
            type: 'error',
            message: formatErrorMessage(err),
          });
        }
        return;
      }

      if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0 && msg.data.length <= 512_000 && liveSession) {
        try {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch {
          // session may have closed concurrently
        }
        return;
      }

      if (msg.type === 'text' && msg.text && liveSession) {
        try {
          liveSession.sendRealtimeInput({ text: msg.text.slice(0, 1200) });
        } catch (err) {
          sendJson(clientWs, { type: 'error', message: formatErrorMessage(err) });
        }
        return;
      }

      if (msg.type === 'contextUpdate' && msg.instruction && liveSession) {
        try {
          if (typeof liveSession.sendContextUpdate === 'function') {
            liveSession.sendContextUpdate({ systemInstruction: msg.instruction.slice(0, 2000) });
          }
        } catch {
          // ignore if unsupported on active session
        }
        return;
      }

      if (msg.type === 'end') {
        cleanupSession();
        sendJson(clientWs, { type: 'ended' });
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      cleanupSession();
    });

    clientWs.on('error', () => {
      isClosed = true;
      cleanupSession();
    });
  });

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    let cachedViteClient: string | null = null;
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        if (!cachedViteClient) {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          cachedViteClient = transformed.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled in preview environment */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            )
            .replace(
              'else throw new SendBeforeConnectError("invoke was called before connect");',
              'else return;'
            );
        }
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(cachedViteClient);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`GIRMAIC CADENCE server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
