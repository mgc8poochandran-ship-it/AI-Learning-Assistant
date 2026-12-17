import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  Eye,
  Loader2,
  RotateCw,
  Shuffle,
} from 'lucide-react';
import { NOTES_SAMPLES, SUBJECT_OPTIONS } from '../data/samples';
import type { StudySummary, SummaryDepth, SummaryViewMode } from '../types';
import { summaryToMarkdown } from '../utils/formatters';

interface NoteSummarizerProps {
  summary: StudySummary | null;
  onSummaryChange: (summary: StudySummary | null) => void;
  onSaveSummary: (summary: StudySummary) => void;
  isSaved: (id: string) => boolean;
  onSendToQuiz: (subject: string, sourceText: string) => void;
}

export function NoteSummarizer({
  summary,
  onSummaryChange,
  onSaveSummary,
  isSaved,
  onSendToQuiz,
}: NoteSummarizerProps) {
  const [subject, setSubject] = useState<string>('Physics');
  const [notesText, setNotesText] = useState<string>('');
  const [depth, setDepth] = useState<SummaryDepth>('balanced');
  const [viewMode, setViewMode] = useState<SummaryViewMode>('outline');

  const [isSummarizing, setIsSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Flashcard state
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [deckOrder, setDeckOrder] = useState<number[]>([]);

  useEffect(() => {
    if (summary) {
      setCardIndex(0);
      setIsFlipped(false);
      setShowHint(false);
      setDeckOrder(summary.flashcards.map((_, i) => i));
    }
  }, [summary?.id]);

  const wordCount = notesText.trim() ? notesText.trim().split(/\s+/).length : 0;

  const handleSummarize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (notesText.trim().length < 15) {
      setError('Paste at least a few sentences of study notes to summarize.');
      return;
    }

    setIsSummarizing(true);
    setError(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch('/api/notes/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          notesText,
          subject,
          depth,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to summarize study notes.');
      }
      onSummaryChange(data as StudySummary);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Request timed out. Please try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to summarize study notes.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsSummarizing(false);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!summary) return;
    await navigator.clipboard.writeText(summaryToMarkdown(summary));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShuffleDeck = () => {
    if (!summary || summary.flashcards.length === 0) return;
    const indices = [...summary.flashcards.map((_, i) => i)];
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    setDeckOrder(indices);
    setCardIndex(0);
    setIsFlipped(false);
    setShowHint(false);
  };

  const activeCard =
    summary && summary.flashcards.length > 0
      ? summary.flashcards[deckOrder[cardIndex] ?? cardIndex]
      : null;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      {/* Left Column: Notes Input */}
      <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5">
          <h2 className="text-xl font-semibold text-slate-900">Study Note Condenser</h2>
          <p className="mt-1 text-sm text-slate-600">
            Turn raw lecture notes into structured outlines, Cornell sheets, and flashcards.
          </p>
        </div>

        <form onSubmit={handleSummarize} className="space-y-5">
          <div>
            <label htmlFor="notes-subject" className="block text-sm font-medium text-slate-800 mb-1.5">
              Subject
            </label>
            <select
              id="notes-subject"
              value={SUBJECT_OPTIONS.includes(subject as (typeof SUBJECT_OPTIONS)[number]) ? subject : 'General Studies'}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-sky-600"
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
              <label htmlFor="notes-raw" className="text-sm font-medium text-slate-800">
                Raw Notes or Excerpt
              </label>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {wordCount} words
              </span>
            </div>
            <textarea
              id="notes-raw"
              rows={9}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="Paste lecture notes, textbook paragraphs, or messy bullet points here..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus-visible:outline-2 focus-visible:outline-sky-600"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 mr-1">Try sample:</span>
              {NOTES_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setSubject(sample.subject);
                    setNotesText(sample.notes);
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
              Summary Depth
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'concise', label: 'Concise' },
                  { id: 'balanced', label: 'Balanced' },
                  { id: 'comprehensive', label: 'Detailed' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDepth(item.id)}
                  className={`rounded-md py-2 px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    depth === item.id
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
            disabled={isSummarizing}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 transition-colors min-h-[44px] whitespace-nowrap"
          >
            {isSummarizing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Summarizing Notes...
              </>
            ) : (
              'Summarize Notes'
            )}
          </button>
        </form>
      </aside>

      {/* Right Column: Structured Study Kit */}
      <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 min-h-[540px] flex flex-col">
        {isSummarizing ? (
          <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-sky-700 mb-4" />
            <h3 className="font-display text-xl font-semibold text-slate-900">
              Distilling your study notes
            </h3>
            <p className="mt-2 max-w-md text-sm text-slate-600">
              Extracting core arguments, building Cornell cue questions, and creating active-recall flashcards.
            </p>
          </div>
        ) : !summary ? (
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
                <path
                  d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M8 7h8M8 11h6" strokeLinecap="round" />
              </svg>
            </div>
            <h3 className="font-display text-2xl font-semibold text-slate-900">
              Distill dense notes into active study formats
            </h3>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
              Every summary generates three interactive study views from your material at once so you can read, review, and test yourself without extra steps.
            </p>
            <div className="mt-8 grid w-full max-w-lg grid-cols-1 gap-4 sm:grid-cols-3 text-left border-t border-slate-100 pt-6">
              <div>
                <p className="text-xs font-semibold text-slate-900">Structured Outline</p>
                <p className="mt-1 text-xs text-slate-500">
                  Executive synthesis, hierarchical bullets, and key vocabulary.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Cornell Notes</p>
                <p className="mt-1 text-xs text-slate-500">
                  Side-by-side cue questions paired with crisp explanatory notes.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Flashcard Deck</p>
                <p className="mt-1 text-xs text-slate-500">
                  Interactive flip cards with hints for fast active recall.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col">
            {/* Summary Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{summary.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{summary.sections.length} Sections</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{summary.flashcards.length} Flashcards</span>
                </div>
                <h2 className="mt-1 text-2xl font-semibold text-slate-900">{summary.title}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSendToQuiz(
                      summary.subject,
                      `${summary.title}\n\n${summary.executiveSummary}\n\n${summary.sections
                        .map((s) => `${s.heading}:\n${s.bullets.join('\n')}`)
                        .join('\n\n')}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Turn into Quiz
                </button>
                <button
                  type="button"
                  onClick={() => onSaveSummary(summary)}
                  disabled={isSaved(summary.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {isSaved(summary.id) ? 'Saved' : 'Save'}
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

            {/* Study View Segmented Switcher */}
            <div className="mt-5 flex items-center justify-between gap-4">
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(
                  [
                    { id: 'outline', label: 'Structured Outline' },
                    { id: 'cornell', label: 'Cornell Notes' },
                    { id: 'flashcards', label: 'Flashcard Deck' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      viewMode === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* View 1: Structured Outline */}
            {viewMode === 'outline' && (
              <div className="mt-6 space-y-8">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                    Executive Summary
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-800">
                    {summary.executiveSummary}
                  </p>
                </div>

                <div className="space-y-6">
                  {summary.sections.map((section, idx) => (
                    <div key={idx} className="border-b border-slate-100 pb-5 last:border-b-0 last:pb-0">
                      <h3 className="font-display text-lg font-semibold text-slate-900">
                        {String(idx + 1).padStart(2, '0')}. {section.heading}
                      </h3>
                      <ul className="mt-3 space-y-2 ml-4 list-disc text-sm leading-relaxed text-slate-700">
                        {section.bullets.map((bullet, bIdx) => (
                          <li key={bIdx}>{bullet}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                {summary.keyTerms.length > 0 && (
                  <div className="border-t border-slate-200 pt-6">
                    <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">
                      Key Terms & Definitions
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {summary.keyTerms.map((kt, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-200 bg-white p-3.5"
                        >
                          <p className="text-sm font-semibold text-slate-900">{kt.term}</p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {kt.definition}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {summary.examTakeaways.length > 0 && (
                  <div className="border-t border-slate-200 pt-6">
                    <h3 className="font-display text-lg font-semibold text-slate-900 mb-3">
                      Exam-Likely Takeaways
                    </h3>
                    <ul className="space-y-2">
                      {summary.examTakeaways.map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                          <Check className="h-4 w-4 shrink-0 text-sky-700 mt-0.5" />
                          <span className="leading-relaxed">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* View 2: Cornell Notes */}
            {viewMode === 'cornell' && (
              <div className="mt-6 flex flex-1 flex-col">
                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <div className="grid grid-cols-1 md:grid-cols-12 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <div className="md:col-span-4 px-4 py-3 md:border-r border-slate-200">
                      Cues & Recall Questions
                    </div>
                    <div className="md:col-span-8 px-4 py-3">Detailed Notes</div>
                  </div>
                  <div className="divide-y divide-slate-200 bg-white">
                    {summary.cornellEntries.map((entry, idx) => (
                      <div key={idx} className="grid grid-cols-1 md:grid-cols-12">
                        <div className="md:col-span-4 px-4 py-4 md:border-r border-slate-200 bg-slate-50/40">
                          <p className="text-sm font-semibold text-slate-900 leading-snug">
                            {entry.cue}
                          </p>
                        </div>
                        <div className="md:col-span-8 px-4 py-4">
                          <p className="text-sm leading-relaxed text-slate-700">{entry.notes}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold text-slate-600">Bottom Summary</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                      {summary.executiveSummary}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* View 3: Interactive Flashcard Deck */}
            {viewMode === 'flashcards' && activeCard && (
              <div className="mt-6 flex flex-1 flex-col items-center justify-center py-4">
                <div className="w-full max-w-xl">
                  <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      Card {cardIndex + 1} of {summary.flashcards.length}
                    </span>
                    <button
                      type="button"
                      onClick={handleShuffleDeck}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      Shuffle Deck
                    </button>
                  </div>

                  {/* Flip Card */}
                  <div className="perspective-1000">
                    <button
                      type="button"
                      onClick={() => setIsFlipped((f) => !f)}
                      aria-label={isFlipped ? 'Show card front' : 'Reveal card answer'}
                      className={`relative w-full min-h-[260px] rounded-xl border border-slate-200 text-left transition-transform duration-300 transform-style-3d cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        isFlipped ? 'rotate-y-180' : ''
                      }`}
                    >
                      {/* Front */}
                      <div className="absolute inset-0 backface-hidden flex flex-col justify-between rounded-xl bg-white p-7">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>Prompt</span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <RotateCw className="h-3.5 w-3.5" />
                            Click to flip
                          </span>
                        </div>
                        <p className="font-display text-xl sm:text-2xl font-medium text-slate-900 leading-snug text-center my-auto px-2">
                          {activeCard.front}
                        </p>
                        <div className="text-center text-xs text-slate-400">
                          {activeCard.hint && showHint ? (
                            <span className="text-sky-700 font-medium">Hint: {activeCard.hint}</span>
                          ) : (
                            <span>&nbsp;</span>
                          )}
                        </div>
                      </div>

                      {/* Back */}
                      <div className="absolute inset-0 backface-hidden rotate-y-180 flex flex-col justify-between rounded-xl bg-slate-50 p-7">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-semibold text-sky-700">Answer</span>
                          <span className="inline-flex items-center gap-1">
                            <RotateCw className="h-3.5 w-3.5" />
                            Click to flip back
                          </span>
                        </div>
                        <p className="text-base sm:text-lg leading-relaxed text-slate-800 text-center my-auto px-2">
                          {activeCard.back}
                        </p>
                        <div className="text-center text-xs text-slate-400">&nbsp;</div>
                      </div>
                    </button>
                  </div>

                  {/* Card Controls */}
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCardIndex((i) => Math.max(0, i - 1));
                        setIsFlipped(false);
                        setShowHint(false);
                      }}
                      disabled={cardIndex === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors min-h-[44px]"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Previous
                    </button>

                    {activeCard.hint && !isFlipped && (
                      <button
                        type="button"
                        onClick={() => setShowHint((h) => !h)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {showHint ? 'Hide Hint' : 'Show Hint'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setCardIndex((i) => Math.min(summary.flashcards.length - 1, i + 1));
                        setIsFlipped(false);
                        setShowHint(false);
                      }}
                      disabled={cardIndex === summary.flashcards.length - 1}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors min-h-[44px]"
                    >
                      Next
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
