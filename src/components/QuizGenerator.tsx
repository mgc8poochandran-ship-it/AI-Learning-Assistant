import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { QUIZ_SAMPLES, SUBJECT_OPTIONS } from '../data/samples';
import type {
  GeneratedQuiz,
  QuizDifficulty,
  QuizFormat,
  ShortAnswerGrade,
} from '../types';
import { quizToMarkdown } from '../utils/formatters';

interface QuizGeneratorProps {
  quiz: GeneratedQuiz | null;
  onQuizChange: (quiz: GeneratedQuiz | null) => void;
  prefillRequest: { subject: string; sourceText: string; nonce: number } | null;
  onSaveQuiz: (quiz: GeneratedQuiz) => void;
  isSaved: (id: string) => boolean;
}

interface AnswerRecord {
  selectedOptionIndex?: number;
  shortAnswerText?: string;
  shortAnswerGrade?: ShortAnswerGrade;
  isCorrect?: boolean;
}

export function QuizGenerator({
  quiz,
  onQuizChange,
  prefillRequest,
  onSaveQuiz,
  isSaved,
}: QuizGeneratorProps) {
  const [subject, setSubject] = useState<string>('Biology');
  const [sourceText, setSourceText] = useState<string>('');
  const [count, setCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('intermediate');
  const [format, setFormat] = useState<QuizFormat>('multiple_choice');

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerRecord>>({});
  const [shortDrafts, setShortDrafts] = useState<Record<string, string>>({});
  const [gradingQuestionId, setGradingQuestionId] = useState<string | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (prefillRequest) {
      setSubject(prefillRequest.subject || 'General Studies');
      setSourceText(prefillRequest.sourceText);
      setError(null);
    }
  }, [prefillRequest]);

  useEffect(() => {
    setCurrentIdx(0);
    setAnswers({});
    setShortDrafts({});
    setShowSummary(false);
  }, [quiz?.id]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceText.trim()) {
      setError('Enter a topic or paste study notes to generate quiz questions.');
      return;
    }

    setIsGenerating(true);
    setError(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          sourceText,
          subject,
          count,
          difficulty,
          format,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to generate quiz.');
      }

      onQuizChange(data as GeneratedQuiz);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Request timed out. Please try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to generate quiz.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsGenerating(false);
    }
  };

  const handleSelectOption = (questionId: string, optionIdx: number, correctIndex: number | undefined) => {
    if (answers[questionId]) return;
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        selectedOptionIndex: optionIdx,
        isCorrect: optionIdx === correctIndex,
      },
    }));
  };

  const handleGradeShortAnswer = async (questionId: string) => {
    if (!quiz) return;
    const q = quiz.questions.find((item) => item.id === questionId);
    const draft = (shortDrafts[questionId] ?? '').trim();
    if (!q || !draft) return;

    setGradingQuestionId(questionId);
    setError(null);
    try {
      const response = await fetch('/api/quiz/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q.question,
          canonicalAnswer: q.correctAnswerText,
          keyPoints: q.keyPoints ?? [],
          userAnswer: draft,
        }),
      });
      const grade = (await response.json()) as ShortAnswerGrade & { error?: string };
      if (!response.ok) {
        throw new Error(grade.error || 'Could not grade response.');
      }
      setAnswers((prev) => ({
        ...prev,
        [questionId]: {
          shortAnswerText: draft,
          shortAnswerGrade: grade,
          isCorrect: grade.isCorrect,
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not grade response.');
    } finally {
      setGradingQuestionId(null);
    }
  };

  const handleRetakeAll = () => {
    setAnswers({});
    setShortDrafts({});
    setCurrentIdx(0);
    setShowSummary(false);
  };

  const handleRetakeMissed = () => {
    if (!quiz) return;
    const missedQuestions = quiz.questions.filter((q) => answers[q.id]?.isCorrect === false);
    if (missedQuestions.length === 0) return;
    onQuizChange({
      ...quiz,
      id: `${quiz.id}-retry-${Date.now()}`,
      title: `${quiz.title} (Missed Review)`,
      questions: missedQuestions,
    });
  };

  const handleCopyMarkdown = async () => {
    if (!quiz) return;
    await navigator.clipboard.writeText(quizToMarkdown(quiz));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalQuestions = quiz?.questions.length ?? 0;
  const answeredCount = quiz
    ? quiz.questions.filter((q) => answers[q.id] !== undefined).length
    : 0;
  const correctCount = quiz
    ? quiz.questions.filter((q) => answers[q.id]?.isCorrect === true).length
    : 0;
  const missedCount = quiz
    ? quiz.questions.filter((q) => answers[q.id]?.isCorrect === false).length
    : 0;

  const currentQuestion = quiz?.questions[currentIdx];
  const currentRecord = currentQuestion ? answers[currentQuestion.id] : undefined;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      {/* Left Column: Quiz Configuration */}
      <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5">
          <h2 className="text-xl font-semibold text-slate-900">Quiz Builder</h2>
          <p className="mt-1 text-sm text-slate-600">
            Paste lecture notes or enter a concept to generate practice questions.
          </p>
        </div>

        <form onSubmit={handleGenerate} className="space-y-5">
          <div>
            <label htmlFor="quiz-subject" className="block text-sm font-medium text-slate-800 mb-1.5">
              Subject
            </label>
            <select
              id="quiz-subject"
              value={SUBJECT_OPTIONS.includes(subject as (typeof SUBJECT_OPTIONS)[number]) ? subject : 'General Studies'}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600"
            >
              {SUBJECT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="quiz-source" className="text-sm font-medium text-slate-800">
                Topic or Study Material
              </label>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {sourceText.length} chars
              </span>
            </div>
            <textarea
              id="quiz-source"
              rows={6}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="e.g., Light-dependent reactions of photosynthesis, or paste a section of your notes..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 mr-1">Try sample:</span>
              {QUIZ_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setSubject(sample.subject);
                    setSourceText(sample.text);
                    setError(null);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 mb-1.5">
              Question Count
            </span>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
              {[3, 5, 8, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setCount(num)}
                  className={`rounded-md py-2 text-xs font-medium font-mono tabular-nums transition-colors whitespace-nowrap ${
                    count === num
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 mb-1.5">
              Difficulty
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'foundational', label: 'Foundational' },
                  { id: 'intermediate', label: 'Intermediate' },
                  { id: 'advanced', label: 'Advanced' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDifficulty(item.id)}
                  className={`rounded-md py-2 px-2 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                    difficulty === item.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 mb-1.5">
              Question Format
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'multiple_choice', label: 'Multiple Choice' },
                  { id: 'true_false', label: 'True / False' },
                  { id: 'mixed', label: 'Mixed' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFormat(item.id)}
                  className={`rounded-md py-2 px-2 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                    format === item.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isGenerating}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 transition-colors min-h-[44px] whitespace-nowrap"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Quiz...
              </>
            ) : (
              'Generate Quiz'
            )}
          </button>
        </form>
      </aside>

      {/* Right Column: Interactive Quiz Stage */}
      <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 min-h-[540px] flex flex-col">
        {isGenerating ? (
          <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-sky-700 mb-4" />
            <h3 className="font-display text-xl font-semibold text-slate-900">
              Drafting practice questions
            </h3>
            <p className="mt-2 max-w-md text-sm text-slate-600">
              Analyzing key concepts, building plausible distractors, and writing step-by-step explanations for {subject}.
            </p>
          </div>
        ) : !quiz ? (
          <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="h-7 w-7 text-sky-700"
                aria-hidden="true"
              >
                <path d="M9 11l3 3L22 4" strokeLinecap="round" strokeLinejoin="round" />
                <path
                  d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h3 className="font-display text-2xl font-semibold text-slate-900">
              Test your mastery with targeted practice
            </h3>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
              Enter any subject topic or paste your class notes on the left. You will get an interactive quiz with immediate answer explanations and concept tracking.
            </p>
            <div className="mt-8 grid w-full max-w-lg grid-cols-1 gap-4 sm:grid-cols-3 text-left border-t border-slate-100 pt-6">
              <div>
                <p className="text-xs font-semibold text-slate-900">Instant Feedback</p>
                <p className="mt-1 text-xs text-slate-500">
                  See why each option succeeds or fails right after you answer.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Mixed Formats</p>
                <p className="mt-1 text-xs text-slate-500">
                  Switch between Multiple Choice, True/False, and AI-graded Short Answers.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Targeted Review</p>
                <p className="mt-1 text-xs text-slate-500">
                  Retake only the questions you missed or export to Markdown.
                </p>
              </div>
            </div>
          </div>
        ) : showSummary ? (
          <div className="flex flex-1 flex-col">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{quiz.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{quiz.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{totalQuestions} Questions</span>
                </div>
                <h2 className="mt-1 text-2xl font-semibold text-slate-900">{quiz.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  onClick={() => onSaveQuiz(quiz)}
                  disabled={isSaved(quiz.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {isSaved(quiz.id) ? 'Saved' : 'Save Quiz'}
                </button>
              </div>
            </div>

            <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">Score</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {correctCount} / {totalQuestions}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">Accuracy</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0}%
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">Needs Review</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {missedCount} {missedCount === 1 ? 'Question' : 'Questions'}
                </p>
              </div>
            </div>

            <div className="space-y-3 flex-1">
              {quiz.questions.map((q, idx) => {
                const rec = answers[q.id];
                return (
                  <div
                    key={q.id}
                    className="rounded-lg border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono tabular-nums">Q{idx + 1}</span>
                          <span aria-hidden="true">·</span>
                          <span>{q.conceptTag}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-900">{q.question}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 whitespace-nowrap ${
                          rec?.isCorrect
                            ? 'text-emerald-700'
                            : rec
                              ? 'text-red-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {rec?.isCorrect ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" />
                            Correct
                          </>
                        ) : rec ? (
                          <>
                            <XCircle className="h-4 w-4" />
                            Incorrect
                          </>
                        ) : (
                          'Skipped'
                        )}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">Answer:</span> {q.correctAnswerText}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
              <button
                type="button"
                onClick={() => setShowSummary(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Questions
              </button>
              <div className="flex items-center gap-3">
                {missedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleRetakeMissed}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors whitespace-nowrap"
                  >
                    Retake Missed ({missedCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRetakeAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retake All
                </button>
              </div>
            </div>
          </div>
        ) : currentQuestion ? (
          <div className="flex flex-1 flex-col">
            {/* Quiz Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{quiz.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{quiz.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentQuestion.conceptTag}</span>
                </div>
                <h2 className="mt-1 text-xl font-semibold text-slate-900">{quiz.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSaveQuiz(quiz)}
                  disabled={isSaved(quiz.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {isSaved(quiz.id) ? 'Saved' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Export'}
                </button>
              </div>
            </div>

            {/* Progress & Question Navigator */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-600 font-mono tabular-nums">
                Question {currentIdx + 1} of {totalQuestions} · {answeredCount} answered
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {quiz.questions.map((q, idx) => {
                  const rec = answers[q.id];
                  const isCurrent = idx === currentIdx;
                  let btnClass = 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50';
                  if (rec?.isCorrect === true) {
                    btnClass = 'border-emerald-300 bg-emerald-50 text-emerald-800';
                  } else if (rec?.isCorrect === false) {
                    btnClass = 'border-red-300 bg-red-50 text-red-800';
                  }
                  if (isCurrent) {
                    btnClass += ' ring-2 ring-sky-600 ring-offset-1 font-semibold';
                  }
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      aria-label={`Go to question ${idx + 1}`}
                      className={`h-8 w-8 rounded-md border text-xs font-mono tabular-nums transition-colors ${btnClass}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question Body */}
            <div className="mt-6 flex-1">
              <h3 className="font-display text-xl sm:text-2xl font-medium leading-snug text-slate-900">
                {currentQuestion.question}
              </h3>

              {currentQuestion.type === 'short_answer' ? (
                <div className="mt-6 space-y-4">
                  <textarea
                    rows={4}
                    disabled={Boolean(currentRecord)}
                    value={shortDrafts[currentQuestion.id] ?? currentRecord?.shortAnswerText ?? ''}
                    onChange={(e) =>
                      setShortDrafts((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))
                    }
                    placeholder="Write your concise answer here..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 focus:bg-white focus-visible:outline-2 focus-visible:outline-sky-600 disabled:bg-slate-50"
                  />
                  {!currentRecord && (
                    <button
                      type="button"
                      onClick={() => handleGradeShortAnswer(currentQuestion.id)}
                      disabled={
                        gradingQuestionId === currentQuestion.id ||
                        !(shortDrafts[currentQuestion.id] ?? '').trim()
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 transition-colors min-h-[44px]"
                    >
                      {gradingQuestionId === currentQuestion.id ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Checking Answer...
                        </>
                      ) : (
                        'Check Answer'
                      )}
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-6 space-y-2.5">
                  {(currentQuestion.options ?? []).map((opt, optIdx) => {
                    const letter = String.fromCharCode(65 + optIdx);
                    const isAnswered = Boolean(currentRecord);
                    const isSelected = currentRecord?.selectedOptionIndex === optIdx;
                    const isRightOption = currentQuestion.correctIndex === optIdx;

                    let rowStyle =
                      'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50';
                    if (isAnswered) {
                      if (isRightOption) {
                        rowStyle = 'border-emerald-300 bg-emerald-50 text-emerald-950';
                      } else if (isSelected && !isRightOption) {
                        rowStyle = 'border-red-300 bg-red-50 text-red-950';
                      } else {
                        rowStyle = 'border-slate-200 bg-slate-50/60 text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() =>
                          handleSelectOption(
                            currentQuestion.id,
                            optIdx,
                            currentQuestion.correctIndex
                          )
                        }
                        className={`w-full flex items-center justify-between gap-4 rounded-lg border px-4 py-3.5 text-left text-sm transition-colors min-h-[48px] ${rowStyle}`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 font-mono text-xs font-semibold text-slate-500">
                            {letter}.
                          </span>
                          <span className="leading-relaxed">{opt}</span>
                        </div>
                        {isAnswered && isRightOption && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0 whitespace-nowrap">
                            <CheckCircle2 className="h-4 w-4" />
                            Correct
                          </span>
                        )}
                        {isAnswered && isSelected && !isRightOption && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 shrink-0 whitespace-nowrap">
                            <XCircle className="h-4 w-4" />
                            Incorrect
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Answer Explanation */}
              {currentRecord && (
                <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {currentRecord.isCorrect ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        {currentRecord.shortAnswerGrade?.scoreLabel ?? 'Correct'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-red-700">
                        <XCircle className="h-4 w-4" />
                        {currentRecord.shortAnswerGrade?.scoreLabel ?? 'Incorrect'}
                      </span>
                    )}
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600 font-medium">Explanation</span>
                  </div>

                  {currentRecord.shortAnswerGrade && (
                    <p className="mt-2 text-sm text-slate-800">
                      {currentRecord.shortAnswerGrade.feedback}
                    </p>
                  )}

                  {currentQuestion.type === 'short_answer' && (
                    <p className="mt-2 text-sm text-slate-800">
                      <span className="font-semibold">Model Answer:</span>{' '}
                      {currentQuestion.correctAnswerText}
                    </p>
                  )}

                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                Previous
              </button>

              <div className="flex items-center gap-3">
                {answeredCount === totalQuestions && (
                  <button
                    type="button"
                    onClick={() => setShowSummary(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors whitespace-nowrap"
                  >
                    View Results
                  </button>
                )}
                {currentIdx < totalQuestions - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(totalQuestions - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    Next Question
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  answeredCount < totalQuestions && (
                    <button
                      type="button"
                      onClick={() => setShowSummary(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                    >
                      Finish & Review
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
