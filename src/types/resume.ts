export type TemplateId =
  | 'minimal-ats'
  | 'corporate'
  | 'creative'
  | 'fresher'
  | 'executive'
  | 'developer'
  | 'modern-profile'
  | 'double-column'
  | 'timeline'
  | 'ivy-league'
  | 'elegant'
  | 'stylish';

export type PageSize = 'A4' | 'LETTER';

export type FontFamily =
  | 'Manrope'
  | 'Plus Jakarta Sans'
  | 'DM Sans'
  | 'Source Serif 4'
  | 'Lora'
  | 'JetBrains Mono';

export type SectionKey =
  | 'personal'
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'strengths'
  | 'myTime'
  | 'certifications'
  | 'languages'
  | 'awards'
  | 'internships'
  | 'volunteer'
  | 'books'
  | 'publications';

export interface PersonalInfo {
  fullName: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  photoUrl: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  position: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  responsibilities: string;
  achievements: string[];
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  graduationYear: string;
  grade: string;
  notes: string;
}

export interface SkillsGroup {
  technical: string[];
  soft: string[];
  industry: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  technologies: string[];
  link: string;
  highlights: string[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  year: string;
  credentialUrl: string;
}

export interface LanguageItem {
  id: string;
  name: string;
  proficiency: 'Native' | 'Fluent' | 'Professional' | 'Conversational' | 'Basic';
}

export interface AwardItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
  description: string;
}

export interface InternshipItem {
  id: string;
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  summary: string;
  achievements: string[];
}

export interface VolunteerItem {
  id: string;
  organization: string;
  role: string;
  dates: string;
  description: string;
}

export interface PublicationInterestItem {
  id: string;
  type: 'Publication' | 'Interest';
  title: string;
  venueOrContext: string;
  year: string;
  url: string;
}

export interface StrengthItem {
  id: string;
  title: string;
  description: string;
}

export interface MyTimeSlice {
  id: string;
  label: string;
  percentage: number;
}

export interface BookCourseItem {
  id: string;
  title: string;
  authorOrProvider: string;
  type: 'Book' | 'Course';
}

export interface ResumeContent {
  personal: PersonalInfo;
  summary: string;
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: SkillsGroup;
  projects: ProjectItem[];
  strengths?: StrengthItem[];
  myTime?: MyTimeSlice[];
  certifications: CertificationItem[];
  languages: LanguageItem[];
  awards: AwardItem[];
  internships: InternshipItem[];
  volunteer: VolunteerItem[];
  books?: BookCourseItem[];
  publications: PublicationInterestItem[];
}

export type BackgroundStyle = 'plain' | 'subtle-grid' | 'soft-dots' | 'top-band' | 'corner-wave';
export type PhotoStyle = 'circle' | 'rounded' | 'square';

export interface ResumeDesign {
  templateId: TemplateId;
  accentColor: string;
  secondaryColor?: string;
  fontFamily: FontFamily;
  fontSize: 'compact' | 'standard' | 'relaxed';
  lineSpacing: 'tight' | 'normal' | 'airy';
  sectionSpacing: 'compact' | 'normal' | 'spacious';
  margin: 'narrow' | 'normal' | 'wide';
  pageSize: PageSize;
  showPhoto: boolean;
  photoStyle?: PhotoStyle;
  backgroundStyle?: BackgroundStyle;
  columnRatio?: number;
  headerAlignment: 'left' | 'center';
}

export interface OriginalFileMetadata {
  id: string;
  fileName: string;
  mimeType: string;
  ext: 'pdf' | 'docx' | 'doc';
  sizeBytes: number;
  sha256: string;
  pageCount: number;
  usedOcr: boolean;
  uploadedAt: string;
  guestToken?: string | null;
  extractedText?: string;
}

export interface ResumeVersionSnapshot {
  version: number;
  label: string;
  savedAt: string;
  isOriginal?: boolean;
  content: ResumeContent;
  design: ResumeDesign;
}

export interface ResumeRecord {
  id: string;
  userId: string | null;
  title: string;
  content: ResumeContent;
  design: ResumeDesign;
  sectionOrder: SectionKey[];
  hiddenSections: SectionKey[];
  version: number;
  versions: ResumeVersionSnapshot[];
  originalFile?: OriginalFileMetadata | null;
  completionScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateMetadata {
  id: TemplateId;
  name: string;
  tagline: string;
  description: string;
  atsFriendly: boolean;
  category: string;
  defaultAccent: string;
  defaultSecondary?: string;
  defaultFont: FontFamily;
  layoutStyle:
    | 'single-linear'
    | 'corporate-band'
    | 'creative-split'
    | 'fresher-card'
    | 'executive-serif'
    | 'developer-mono'
    | 'modern-profile'
    | 'double-column'
    | 'timeline'
    | 'ivy-league'
    | 'elegant'
    | 'stylish';
  recommendedFor: string;
}

export interface CoverLetterRecord {
  id: string;
  userId: string | null;
  resumeId: string | null;
  title: string;
  company: string;
  roleTitle: string;
  recipientName: string;
  jobDescription: string;
  body: string;
  tone: 'professional' | 'confident' | 'concise' | 'warm';
  createdAt: string;
  updatedAt: string;
}

export interface ATSCategoryResult {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  status: 'strong' | 'fair' | 'needs_work';
  findings: string[];
  action: string;
}

export interface ATSAnalysisResult {
  overallScore: number;
  disclaimer: string;
  categories: ATSCategoryResult[];
  matchedKeywords: string[];
  missingKeywords: string[];
  recommendations: string[];
  formattingRisks: string[];
  readabilityStats: {
    wordCount: number;
    avgSentenceLength: number;
    bulletCount: number;
    quantifiedBulletCount: number;
    weakVerbCount: number;
  };
  analyzedAt: string;
}

export interface JobAnalysisRecord {
  id: string;
  userId: string | null;
  resumeId: string | null;
  jobTitle: string;
  company: string;
  jobDescription: string;
  advisoryScore: number;
  result: ATSAnalysisResult;
  createdAt: string;
}

export interface AIUsageRecord {
  id: string;
  userId: string | null;
  task: AITaskType;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cached: boolean;
  createdAt: string;
}

export type AITaskType =
  | 'summary'
  | 'enhance_experience'
  | 'project_description'
  | 'skills'
  | 'grammar'
  | 'jd_analysis'
  | 'keyword_match'
  | 'ats_recommendations'
  | 'review'
  | 'cover_letter'
  | 'interview_questions';

export interface AIResultPayload {
  task: AITaskType;
  source: 'gemini' | 'local';
  model: string;
  cached: boolean;
  content: string;
  suggestions: string[];
  missingFacts: string[];
  inputTokens: number;
  outputTokens: number;
  note?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  plan: 'free' | 'premium';
  aiConsentGranted: boolean;
  createdAt: string;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  defaultPageSize: PageSize;
  defaultTemplateId: TemplateId;
  aiMode: 'local' | 'hybrid';
  aiConsentRemembered: boolean;
  dailyTokenLimit: number;
  autosaveEnabled: boolean;
}

export type EnhancementAction =
  | 'improve_summary'
  | 'rewrite_experience'
  | 'improve_projects'
  | 'correct_grammar'
  | 'suggest_skills'
  | 'identify_missing'
  | 'optimize_jd'
  | 'ats_recommendations';

export interface GranularSuggestion {
  id: string;
  section: 'summary' | 'experience' | 'projects' | 'skills' | 'missing' | 'ats' | 'grammar';
  label: string;
  original: string;
  proposed: string;
  reason: string;
  itemIndex?: number;
  status?: 'pending' | 'accepted' | 'rejected';
}

export type AppRoute =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'wizard'
  | 'import'
  | 'editor'
  | 'templates'
  | 'ats'
  | 'cover-letters'
  | 'settings';
