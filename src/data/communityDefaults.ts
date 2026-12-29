import type { CommunityResourceRecord } from '../types.ts';

/**
 * Curated offline-ready community knowledge cards so learners worldwide
 * (online or offline, educated or learning verbally) immediately gain
 * practical guidance on jobs, health, education, justice, and harmony.
 */
export const DEFAULT_COMMUNITY_RESOURCES: CommunityResourceRecord[] = [
  {
    resourceId: 'comm-job-youth',
    title: 'Clear 3-Step Formula for Youth Job Interviews',
    category: 'Jobs & Youth',
    languageCode: 'en',
    summary: 'Start with who you are, name one real skill or problem you helped solve, and end with how you will serve the team reliably.',
    spokenTip: 'To answer any job question clearly, use three short parts: what happened, what you personally did, and the good result it created.',
    authorId: 'girmaic-founder',
    authorName: 'GIRMAIC Community Desk',
    published: true,
  },
  {
    resourceId: 'comm-visa-clarity',
    title: 'Stay Calm & Brief in Visa Interviews',
    category: 'Visa & Travel',
    languageCode: 'en',
    summary: 'Consular officers listen for honesty and direct answers: exact purpose of travel, verified funding plan, and clear ties bringing you back home.',
    spokenTip: 'Keep every visa answer honest and under twenty seconds. State your purpose, who pays for the trip, and why you will return home.',
    authorId: 'girmaic-founder',
    authorName: 'GIRMAIC Community Desk',
    published: true,
  },
  {
    resourceId: 'comm-health-care',
    title: 'Asking Better Questions About Your Health',
    category: 'Health & Wellbeing',
    languageCode: 'en',
    summary: 'Write or speak three simple questions before any clinic visit: what is causing this, what are my safe options, and what warning signs matter most.',
    spokenTip: 'When speaking with a doctor or nurse, always ask three simple questions: what is the problem, how do I treat it safely, and when should I return.',
    authorId: 'girmaic-founder',
    authorName: 'GIRMAIC Community Desk',
    published: true,
  },
  {
    resourceId: 'comm-peace-marriage',
    title: 'Respectful Dialogue in Marriage & Family',
    category: 'Family & Harmony',
    languageCode: 'en',
    summary: 'Strong relationships listen first without interrupting, speak honestly without blame, and decide family and financial goals together.',
    spokenTip: 'In marriage and family conversations, listen until the other person finishes before answering. Speak with kindness, honesty, and respect.',
    authorId: 'girmaic-founder',
    authorName: 'GIRMAIC Community Desk',
    published: true,
  },
  {
    resourceId: 'comm-amharic-tip',
    title: 'በቃለ መጠይቅ ጊዜ በራስ መተማመን (Amharic Guide)',
    category: 'Education & Skills',
    languageCode: 'am',
    summary: 'ጥያቄውን በጥሞና ያዳምጡ፣ ትንሽ ትንፋሽ ይውሰዱ፣ ከዚያም ግልጽና አጭር መልስ በተረጋጋ ድምፅ ይስጡ።',
    spokenTip: 'ጥያቄ ሲቀርብልዎ በጥሞና ያዳምጡ። ከመመለስዎ በፊት አጭር ጊዜ ይውሰዱና በተረጋጋ ድምፅ በግልጽ ይናገሩ።',
    authorId: 'girmaic-founder',
    authorName: 'GIRMAIC Community Desk',
    published: true,
  },
  {
    resourceId: 'comm-justice-rights',
    title: 'Speaking Clearly in Legal & Civic Settings',
    category: 'Law & Civic Rights',
    languageCode: 'en',
    summary: 'Separate confirmed facts from guesses, keep dates and events in order, and stay respectful and steady when answering formal questions.',
    spokenTip: 'In a courtroom or formal interview, stay calm, tell events in the order they happened, and clearly state what you know for certain.',
    authorId: 'girmaic-founder',
    authorName: 'GIRMAIC Community Desk',
    published: true,
  },
];
