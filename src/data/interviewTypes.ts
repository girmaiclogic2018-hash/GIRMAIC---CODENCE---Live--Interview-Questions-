import type { InterviewTrack } from '../types.ts';

export interface InterviewTypeMeta {
  id: InterviewTrack;
  label: string;
  shortLabel: string;
  group: string;
  description: string;
  roleLabel: string;
  defaultRole: string;
  rolePlaceholder: string;
  rolePresets: string[];
}

export const INTERVIEW_TYPE_GROUPS = [
  'Career & Workplace',
  'Education, Travel & Knowledge',
  'Law, Justice & Public Safety',
  'Health, Media & Journalism',
  'Relationships & Life',
] as const;

export const INTERVIEW_TYPES: InterviewTypeMeta[] = [
  // Career & Workplace
  {
    id: 'job',
    label: 'Job Interview',
    shortLabel: 'Job',
    group: 'Career & Workplace',
    description: 'General hiring interview covering experience, fit, problem-solving, and motivation across any career.',
    roleLabel: 'Target job title',
    defaultRole: 'Project Coordinator',
    rolePlaceholder: 'e.g. Accountant, Civil Engineer, Marketing Lead',
    rolePresets: [
      'Project Coordinator',
      'Senior Accountant',
      'Civil Engineer',
      'Operations Manager',
      'Customer Success Lead',
      'Sales Director',
    ],
  },
  {
    id: 'behavioral',
    label: 'Behavioral Interview',
    shortLabel: 'Behavioral',
    group: 'Career & Workplace',
    description: 'STAR storytelling practice for leadership, teamwork, conflict resolution, and accountability.',
    roleLabel: 'Target role',
    defaultRole: 'Senior Software Engineer',
    rolePlaceholder: 'e.g. Senior Software Engineer',
    rolePresets: [
      'Senior Software Engineer',
      'Engineering Manager',
      'Product Manager',
      'Team Lead',
    ],
  },
  {
    id: 'technical',
    label: 'Technical & Architecture',
    shortLabel: 'Technical',
    group: 'Career & Workplace',
    description: 'System design, debugging, trade-offs, and clear verbal explanation of technical work.',
    roleLabel: 'Technical role',
    defaultRole: 'Backend Systems Engineer',
    rolePlaceholder: 'e.g. Backend Systems Engineer',
    rolePresets: [
      'Backend Systems Engineer',
      'Staff Frontend Engineer',
      'Machine Learning Engineer',
      'Cloud Architect',
    ],
  },
  {
    id: 'mixed',
    label: 'Mixed Leadership & Technical',
    shortLabel: 'Mixed',
    group: 'Career & Workplace',
    description: 'Alternates between real-world technical reasoning and leadership ownership questions.',
    roleLabel: 'Target role',
    defaultRole: 'Engineering Manager',
    rolePlaceholder: 'e.g. Engineering Manager',
    rolePresets: [
      'Engineering Manager',
      'Principal Engineer',
      'Technical Program Manager',
    ],
  },
  {
    id: 'professional',
    label: 'Professional & Life Interview',
    shortLabel: 'Professional',
    group: 'Career & Workplace',
    description: 'Any human-centered professional interview — NGO, diplomacy, teaching, business, aviation, or community service.',
    roleLabel: 'Profession or interview topic',
    defaultRole: 'Humanitarian Program Officer',
    rolePlaceholder: 'Enter any profession or interview focus…',
    rolePresets: [
      'Humanitarian Program Officer',
      'Diplomat / Policy Advisor',
      'University Lecturer',
      'Airline Pilot Candidate',
      'Social Worker',
      'Startup Founder',
      'Community Health Leader',
    ],
  },

  // Education, Travel & Knowledge
  {
    id: 'education',
    label: 'Education & Scholarship Interview',
    shortLabel: 'Education',
    group: 'Education, Travel & Knowledge',
    description: 'University admissions, scholarship panels, thesis defenses, and teacher oral examinations.',
    roleLabel: 'Program or academic field',
    defaultRole: 'Master’s Scholarship Applicant',
    rolePlaceholder: 'e.g. Computer Science MSc, Medical School, PhD Defense',
    rolePresets: [
      'Master’s Scholarship Applicant',
      'Medical School Applicant',
      'Undergraduate Admissions',
      'PhD Oral Defense',
      'School Teacher Candidate',
    ],
  },
  {
    id: 'visa',
    label: 'Visa & Embassy Interview',
    shortLabel: 'Visa',
    group: 'Education, Travel & Knowledge',
    description: 'Consular interviews practicing concise purpose of travel, funding clarity, documentation, and ties to home.',
    roleLabel: 'Visa category & destination',
    defaultRole: 'Student Visa (F-1 / Study)',
    rolePlaceholder: 'e.g. Student Visa, Work Visa, Visitor / Tourist Visa',
    rolePresets: [
      'Student Visa (F-1 / Study)',
      'Skilled Work Visa',
      'Visitor / Tourist Visa',
      'Family Sponsorship Visa',
      'Business Conference Visa',
    ],
  },
  {
    id: 'knowledge',
    label: 'Knowledge & Reasoning Interview',
    shortLabel: 'Knowledge',
    group: 'Education, Travel & Knowledge',
    description: 'General knowledge, civic literacy, ethics, science, and sharp verbal critical thinking.',
    roleLabel: 'Focus topic or panel',
    defaultRole: 'General Knowledge & Ethics',
    rolePlaceholder: 'e.g. World Affairs, Science, Civic Ethics',
    rolePresets: [
      'General Knowledge & Ethics',
      'African & Global Affairs',
      'Science & Technology Literacy',
      'Economics & Development',
    ],
  },
  {
    id: 'history',
    label: 'History & Heritage Interview',
    shortLabel: 'History',
    group: 'Education, Travel & Knowledge',
    description: 'Explore Ethiopian, African, and world history, primary evidence, and human lessons through dialogue.',
    roleLabel: 'Historical era or focus',
    defaultRole: 'Ethiopian & East African History',
    rolePlaceholder: 'e.g. Aksumite Era, African Independence, World History',
    rolePresets: [
      'Ethiopian & East African History',
      'Aksumite & Ancient Civilizations',
      'Modern World History',
      'Cultural Heritage & Oral History',
    ],
  },

  // Law, Justice & Public Safety
  {
    id: 'judge',
    label: 'Judge & Courtroom Hearing',
    shortLabel: 'Judge',
    group: 'Law, Justice & Public Safety',
    description: 'Calm courtroom examination practicing clear facts, fairness, legal reasoning, and bench composure.',
    roleLabel: 'Hearing or legal role',
    defaultRole: 'Judicial Candidate / Legal Counsel',
    rolePlaceholder: 'e.g. Defense Counsel, Plaintiff Witness, Judge Panel',
    rolePresets: [
      'Judicial Candidate / Legal Counsel',
      'Civil Hearing Representative',
      'Legal Aid Advocate',
      'Ethics & Bar Examination',
    ],
  },
  {
    id: 'police',
    label: 'Police & Screening Interview',
    shortLabel: 'Police',
    group: 'Law, Justice & Public Safety',
    description: 'Structured, respectful law-enforcement officer screening or calm procedural statement practice.',
    roleLabel: 'Officer role or screening context',
    defaultRole: 'Police Academy Applicant',
    rolePlaceholder: 'e.g. Police Academy Applicant, Witness Statement',
    rolePresets: [
      'Police Academy Applicant',
      'Community Policing Officer',
      'Traffic Safety Inspector',
      'Routine Witness Statement',
    ],
  },
  {
    id: 'crime_investigation',
    label: 'Crime Investigation Interview',
    shortLabel: 'Investigation',
    group: 'Law, Justice & Public Safety',
    description: 'Objective fact-finding inquiry focused on timeline accuracy, evidence verification, and calm questioning.',
    roleLabel: 'Investigation context or role',
    defaultRole: 'Detective / Fact-Finding Investigator',
    rolePlaceholder: 'e.g. Financial Fraud Investigator, Case Analyst',
    rolePresets: [
      'Detective / Fact-Finding Investigator',
      'Financial Fraud Investigator',
      'Ethics & Compliance Officer',
      'Case Evidence Analyst',
    ],
  },

  // Health, Media & Journalism
  {
    id: 'health',
    label: 'Health & Medical Interview',
    shortLabel: 'Health',
    group: 'Health, Media & Journalism',
    description: 'Clinical communication, nursing/doctor hiring, public health, and patient intake conversation practice.',
    roleLabel: 'Health profession or topic',
    defaultRole: 'Registered Nurse / Clinician',
    rolePlaceholder: 'e.g. Medical Doctor, Nurse, Pharmacist, Public Health',
    rolePresets: [
      'Registered Nurse / Clinician',
      'Medical Doctor (Residency)',
      'Public Health Specialist',
      'Pharmacist / Lab Technologist',
      'Patient Communication Practice',
    ],
  },
  {
    id: 'journalist',
    label: 'Journalist & Press Interview',
    shortLabel: 'Journalist',
    group: 'Health, Media & Journalism',
    description: 'Editorial reporting, investigative interviewing, source verification, and ethics under questioning.',
    roleLabel: 'Beat or editorial role',
    defaultRole: 'Investigative Journalist',
    rolePlaceholder: 'e.g. Investigative Reporter, Radio Producer',
    rolePresets: [
      'Investigative Journalist',
      'Documentary Producer',
      'Economic Affairs Reporter',
      'Public Spokesperson Prep',
    ],
  },
  {
    id: 'news',
    label: 'News Broadcast Interview',
    shortLabel: 'News',
    group: 'Health, Media & Journalism',
    description: 'Live television or radio news dialogue practicing clear headlines, brevity, and poise under pressure.',
    roleLabel: 'Broadcast role or topic',
    defaultRole: 'Live News Guest / Analyst',
    rolePlaceholder: 'e.g. News Anchor, Policy Analyst, Press Guest',
    rolePresets: [
      'Live News Guest / Analyst',
      'News Anchor Candidate',
      'Crisis Communications Lead',
      'Sports & Culture Commentator',
    ],
  },

  // Relationships & Life
  {
    id: 'marriage',
    label: 'Marriage & Family Interview',
    shortLabel: 'Marriage',
    group: 'Relationships & Life',
    description: 'Thoughtful premarital and family conversation covering trust, values, finances, culture, and shared goals.',
    roleLabel: 'Stage or family focus',
    defaultRole: 'Premarital Readiness',
    rolePlaceholder: 'e.g. Premarital Readiness, Family Harmony',
    rolePresets: [
      'Premarital Readiness',
      'Building a Healthy Home',
      'Cross-Cultural Marriage',
      'Parenting & Shared Values',
    ],
  },
  {
    id: 'love',
    label: 'Love & Relationship Interview',
    shortLabel: 'Love',
    group: 'Relationships & Life',
    description: 'Warm emotional-intelligence dialogue on affection, honest communication, respect, and healthy boundaries.',
    roleLabel: 'Relationship focus',
    defaultRole: 'Love, Values & Communication',
    rolePlaceholder: 'e.g. Long-Term Partnership, Honest Communication',
    rolePresets: [
      'Love, Values & Communication',
      'Trust & Emotional Honesty',
      'Healthy Boundaries & Respect',
      'Resolving Conflict with Care',
    ],
  },
];

export const ALL_PRESET_ROLES = new Set(
  INTERVIEW_TYPES.flatMap((t) => [t.defaultRole, ...t.rolePresets])
);

export function getInterviewTypeById(id?: string | null): InterviewTypeMeta {
  return (
    INTERVIEW_TYPES.find((t) => t.id === id) ||
    INTERVIEW_TYPES.find((t) => t.id === 'behavioral') ||
    INTERVIEW_TYPES[0]
  );
}
