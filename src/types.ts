export type InterviewTrack =
  | 'job'
  | 'behavioral'
  | 'technical'
  | 'mixed'
  | 'education'
  | 'visa'
  | 'police'
  | 'judge'
  | 'health'
  | 'marriage'
  | 'journalist'
  | 'crime_investigation'
  | 'knowledge'
  | 'history'
  | 'news'
  | 'love'
  | 'professional';

export type QuestionTrack = Exclude<InterviewTrack, 'mixed'>;
export type CandidateLevel = 'mid' | 'senior' | 'staff';
export type CoachPersona = 'rigorous' | 'supportive' | 'bar-raiser';
export type AppView = 'dashboard' | 'practice' | 'questions' | 'feedback' | 'history' | 'admin';

export interface VoiceOption {
  id: string;
  name: string;
  coachName: string;
  roleLabel: string;
  styleHint: string;
  avatarUrl: string;
}

export interface InterviewQuestion {
  id: string;
  track: QuestionTrack;
  level: CandidateLevel;
  category: string;
  prompt: string;
  focusAreas: string[];
  targetDurationSec: number;
  rubricHint: string;
}

export interface TranscriptTurn {
  id: string;
  speaker: 'interviewer' | 'candidate';
  text: string;
  startedAtSec: number;
  endedAtSec: number;
  wordCount: number;
  durationSec: number;
  wpm: number;
  fillerCount: number;
  fillersFound: Record<string, number>;
}

export interface AcousticMetrics {
  totalDurationSec: number;
  candidateSpeakingSec: number;
  interviewerSpeakingSec: number;
  candidateWordCount: number;
  averageWpm: number;
  peakWpm: number;
  pauseCount: number;
  longestPauseSec: number;
  longestMonologueSec: number;
  fillerTotal: number;
  fillersPerMinute: number;
  fillerBreakdown: Record<string, number>;
  turnCount: number;
  speakingBalancePct: number;
}

export interface FrameworkItem {
  stage: string;
  status: 'strong' | 'partial' | 'missing';
  evidenceQuote: string;
  note: string;
}

export interface QuestionFeedbackItem {
  questionSummary: string;
  strengths: string[];
  gaps: string[];
  originalExcerpt: string;
  tighterRewrite: string;
  estimatedRewriteSec: number;
}

export interface StructuredFeedback {
  headlineVerdict: string;
  overallSummary: string;
  scores: {
    structure: number;
    clarity: number;
    pacing: number;
    depth: number;
  };
  scoreNotes: {
    structure: string;
    clarity: string;
    pacing: string;
    depth: string;
  };
  pacingDiagnosis: {
    status: 'optimal' | 'fast' | 'slow' | 'uneven';
    targetWpmRange: string;
    analysis: string;
    recommendations: string[];
  };
  clarityDiagnosis: {
    fillerAssessment: string;
    sharpMoments: string[];
    ramblingMoments: string[];
  };
  frameworkCoverage: FrameworkItem[];
  questionBreakdown: QuestionFeedbackItem[];
  nextSessionDrills: Array<{
    title: string;
    durationLabel: string;
    instruction: string;
  }>;
}

export interface SavedSession {
  id: string;
  createdAt: string;
  track: InterviewTrack;
  role: string;
  level: CandidateLevel;
  persona: CoachPersona;
  coachName: string;
  voiceId: string;
  languageCode?: string;
  languageName?: string;
  focusQuestionPrompt?: string;
  mode?: 'online' | 'offline';
  synced?: boolean;
  metrics: AcousticMetrics;
  transcript: TranscriptTurn[];
  feedback: StructuredFeedback;
}

export interface LiveSessionConfig {
  track: InterviewTrack;
  role: string;
  level: CandidateLevel;
  persona: CoachPersona;
  voiceId: string;
  coachName: string;
  languageCode: string;
  languageName: string;
  focusQuestion?: InterviewQuestion | null;
}

export type LiveStatus =
  | 'idle'
  | 'connecting'
  | 'interviewer_speaking'
  | 'listening'
  | 'muted'
  | 'ended'
  | 'error';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  preferredLanguage: string;
  preferredTrack: string;
  simpleMode?: boolean;
  country?: string;
  totalSessions: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  title: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminRequestRecord {
  uid: string;
  email: string;
  displayName: string;
  organization: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudSessionRecord {
  sessionId: string;
  ownerId: string;
  ownerName: string;
  track: string;
  role: string;
  level: CandidateLevel;
  languageCode: string;
  languageName: string;
  coachName: string;
  mode: 'online' | 'offline';
  headlineVerdict: string;
  overallSummary: string;
  durationSec: number;
  averageWpm: number;
  fillerTotal: number;
  clarityScore: number;
  structureScore: number;
  pacingScore: number;
  depthScore: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityResourceRecord {
  resourceId: string;
  title: string;
  category: string;
  languageCode: string;
  summary: string;
  spokenTip: string;
  authorId: string;
  authorName: string;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
