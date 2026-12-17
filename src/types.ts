export type StudyTab = 'quiz' | 'summarizer' | 'tutor' | 'library';

export type QuizDifficulty = 'foundational' | 'intermediate' | 'advanced';
export type QuizFormat = 'multiple_choice' | 'true_false' | 'mixed';
export type QuizQuestionType = 'multiple_choice' | 'true_false' | 'short_answer';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  question: string;
  options?: string[];
  correctIndex?: number;
  correctAnswerText: string;
  keyPoints?: string[];
  explanation: string;
  conceptTag: string;
}

export interface GeneratedQuiz {
  id: string;
  title: string;
  subject: string;
  difficulty: QuizDifficulty;
  questions: QuizQuestion[];
  createdAt: string;
}

export interface ShortAnswerGrade {
  isCorrect: boolean;
  scoreLabel: 'Correct' | 'Partially Correct' | 'Needs Review';
  feedback: string;
}

export type SummaryViewMode = 'outline' | 'cornell' | 'flashcards';
export type SummaryDepth = 'concise' | 'balanced' | 'comprehensive';

export interface SummarySection {
  heading: string;
  bullets: string[];
}

export interface CornellEntry {
  cue: string;
  notes: string;
}

export interface KeyTerm {
  term: string;
  definition: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
}

export interface StudySummary {
  id: string;
  title: string;
  subject: string;
  executiveSummary: string;
  sections: SummarySection[];
  cornellEntries: CornellEntry[];
  keyTerms: KeyTerm[];
  examTakeaways: string[];
  flashcards: FlashcardItem[];
  createdAt: string;
}

export type TutorStyle = 'step_by_step' | 'analogy' | 'exam_prep';

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export type SavedStudyItem =
  | { kind: 'quiz'; data: GeneratedQuiz }
  | { kind: 'summary'; data: StudySummary };
