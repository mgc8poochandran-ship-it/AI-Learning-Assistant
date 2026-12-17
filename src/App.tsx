import { useEffect, useState } from 'react';
import { NoteSummarizer } from './components/NoteSummarizer';
import { QuizGenerator } from './components/QuizGenerator';
import { SavedLibrary } from './components/SavedLibrary';
import { SubjectTutor } from './components/SubjectTutor';
import type {
  GeneratedQuiz,
  SavedStudyItem,
  StudySummary,
  StudyTab,
  TutorMessage,
} from './types';

const STORAGE_KEY = 'folio_saved_study_items_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudyTab>('quiz');

  const [currentQuiz, setCurrentQuiz] = useState<GeneratedQuiz | null>(null);
  const [quizPrefill, setQuizPrefill] = useState<{
    subject: string;
    sourceText: string;
    nonce: number;
  } | null>(null);

  const [currentSummary, setCurrentSummary] = useState<StudySummary | null>(null);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);

  const [savedItems, setSavedItems] = useState<SavedStudyItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedStudyItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedItems));
    } catch {
      // Ignore quota errors
    }
  }, [savedItems]);

  const isSaved = (id: string) => savedItems.some((item) => item.data.id === id);

  const handleSaveQuiz = (quiz: GeneratedQuiz) => {
    setSavedItems((prev) => {
      if (prev.some((item) => item.data.id === quiz.id)) return prev;
      return [{ kind: 'quiz', data: quiz }, ...prev];
    });
  };

  const handleSaveSummary = (summary: StudySummary) => {
    setSavedItems((prev) => {
      if (prev.some((item) => item.data.id === summary.id)) return prev;
      return [{ kind: 'summary', data: summary }, ...prev];
    });
  };

  const handleDeleteSaved = (id: string) => {
    setSavedItems((prev) => prev.filter((item) => item.data.id !== id));
  };

  const handleSendToQuiz = (subject: string, sourceText: string) => {
    setCurrentQuiz(null);
    setQuizPrefill({ subject, sourceText, nonce: Date.now() });
    setActiveTab('quiz');
  };

  const handleNewSession = () => {
    if (activeTab === 'quiz') {
      setCurrentQuiz(null);
    } else if (activeTab === 'summarizer') {
      setCurrentSummary(null);
    } else if (activeTab === 'tutor') {
      setTutorMessages([]);
    } else {
      setActiveTab('quiz');
      setCurrentQuiz(null);
    }
  };

  const navItems: Array<{ id: StudyTab; label: string }> = [
    { id: 'quiz', label: 'Quiz Generator' },
    { id: 'summarizer', label: 'Note Summarizer' },
    { id: 'tutor', label: 'Subject Tutor' },
    { id: 'library', label: 'Saved Library' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single-line wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('quiz');
            }}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Folio
          </a>

          {/* Zone 2: Clean text navigation links */}
          <nav
            aria-label="Study modes"
            className="flex items-center gap-6 overflow-x-auto text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-slate-900 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-sky-700"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleNewSession}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              New Session
            </button>
          </div>
        </div>
      </header>

      {/* Main Study Workspace */}
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-6 py-8">
        {/* Compact Workspace Heading */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
              {activeTab === 'quiz' && 'Generate Practice Quizzes'}
              {activeTab === 'summarizer' && 'Summarize Study Notes'}
              {activeTab === 'tutor' && 'Ask Subject Questions'}
              {activeTab === 'library' && 'Review Saved Material'}
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
              {activeTab === 'quiz' &&
                'Build custom multiple-choice, true/false, and short-answer quizzes from your notes or any topic.'}
              {activeTab === 'summarizer' &&
                'Convert dense lecture transcripts into structured outlines, Cornell notes, and interactive flashcards.'}
              {activeTab === 'tutor' &&
                'Work through concepts step-by-step with real-time explanations tailored to your subject.'}
              {activeTab === 'library' &&
                'Reopen previously saved quizzes and condensed study guides stored in this browser.'}
            </p>
          </div>
        </div>

        {activeTab === 'quiz' && (
          <QuizGenerator
            quiz={currentQuiz}
            onQuizChange={setCurrentQuiz}
            prefillRequest={quizPrefill}
            onSaveQuiz={handleSaveQuiz}
            isSaved={isSaved}
          />
        )}

        {activeTab === 'summarizer' && (
          <NoteSummarizer
            summary={currentSummary}
            onSummaryChange={setCurrentSummary}
            onSaveSummary={handleSaveSummary}
            isSaved={isSaved}
            onSendToQuiz={handleSendToQuiz}
          />
        )}

        {activeTab === 'tutor' && (
          <SubjectTutor
            messages={tutorMessages}
            onMessagesChange={setTutorMessages}
            onQuizFromTutor={handleSendToQuiz}
          />
        )}

        {activeTab === 'library' && (
          <SavedLibrary
            items={savedItems}
            onOpenQuiz={(quiz) => {
              setCurrentQuiz(quiz);
              setActiveTab('quiz');
            }}
            onOpenSummary={(summary) => {
              setCurrentSummary(summary);
              setActiveTab('summarizer');
            }}
            onDeleteItem={handleDeleteSaved}
            onGoToQuiz={() => setActiveTab('quiz')}
          />
        )}
      </main>
    </div>
  );
}
