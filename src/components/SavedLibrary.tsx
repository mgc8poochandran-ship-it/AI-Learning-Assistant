import { ArrowRight, Trash2 } from 'lucide-react';
import type { GeneratedQuiz, SavedStudyItem, StudySummary } from '../types';

interface SavedLibraryProps {
  items: SavedStudyItem[];
  onOpenQuiz: (quiz: GeneratedQuiz) => void;
  onOpenSummary: (summary: StudySummary) => void;
  onDeleteItem: (id: string) => void;
  onGoToQuiz: () => void;
}

export function SavedLibrary({
  items,
  onOpenQuiz,
  onOpenSummary,
  onDeleteItem,
  onGoToQuiz,
}: SavedLibraryProps) {
  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <h2 className="font-display text-2xl font-semibold text-slate-900">
          Your saved study library is empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Save generated quizzes or summarized study note kits so you can revisit flashcards and practice questions anytime.
        </p>
        <button
          type="button"
          onClick={onGoToQuiz}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors"
        >
          Start with a Quiz
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-900">Saved Study Library</h2>
          <p className="mt-1 text-sm text-slate-600">
            Stored locally in your browser for quick revision.
          </p>
        </div>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const id = item.data.id;
          const isQuiz = item.kind === 'quiz';
          return (
            <article
              key={id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">
                    {isQuiz ? 'Practice Quiz' : 'Study Notes'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.data.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDate(item.data.createdAt)}</span>
                </div>

                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 leading-snug">
                  {item.data.title}
                </h3>

                <p className="mt-2 text-xs text-slate-600 font-mono tabular-nums">
                  {isQuiz
                    ? `${item.data.questions.length} questions · ${item.data.difficulty}`
                    : `${item.data.sections.length} sections · ${item.data.flashcards.length} flashcards`}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    isQuiz ? onOpenQuiz(item.data) : onOpenSummary(item.data)
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 transition-colors"
                >
                  Open
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteItem(id)}
                  aria-label={`Delete ${item.data.title}`}
                  className="inline-flex items-center gap-1 rounded-md p-2 text-xs text-slate-400 hover:bg-slate-100 hover:text-red-600 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
