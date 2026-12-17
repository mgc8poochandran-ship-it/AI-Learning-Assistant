import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { getTutorPromptsForSubject, SUBJECT_OPTIONS } from '../data/samples';
import type { TutorMessage, TutorStyle } from '../types';
import { RichTutorContent } from '../utils/formatters';

interface SubjectTutorProps {
  messages: TutorMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<TutorMessage[]>>;
  onQuizFromTutor: (subject: string, sourceText: string) => void;
}

export function SubjectTutor({
  messages,
  onMessagesChange,
  onQuizFromTutor,
}: SubjectTutorProps) {
  const [subject, setSubject] = useState<string>('Biology');
  const [style, setStyle] = useState<TutorStyle>('step_by_step');
  const [referenceNotes, setReferenceNotes] = useState<string>('');
  const [questionInput, setQuestionInput] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  const sendQuestion = async (textToSend: string) => {
    const cleaned = textToSend.trim();
    if (!cleaned || isStreaming) return;

    setError(null);
    setQuestionInput('');

    const userMsg: TutorMessage = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      content: cleaned,
      timestamp: new Date().toISOString(),
    };

    const assistantId = `msg-assistant-${Date.now() + 1}`;
    const assistantMsg: TutorMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
    };

    const priorHistory = messages;
    onMessagesChange((prev) => [...prev, userMsg, assistantMsg]);
    setIsStreaming(true);

    try {
      const response = await fetch('/api/tutor/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          style,
          referenceNotes,
          history: priorHistory,
          question: cleaned,
        }),
      });

      if (!response.ok || !response.body) {
        const rawErr = await response.text().catch(() => '');
        let errMessage = '';
        try {
          const parsed = JSON.parse(rawErr) as { error?: string };
          errMessage = parsed.error || '';
        } catch {
          errMessage = '';
        }
        throw new Error(
          errMessage ||
            (response.status === 404
              ? 'API endpoint not found (HTTP 404). Verify backend routes are deployed.'
              : 'Failed to connect to subject tutor.')
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payloadStr = trimmed.slice(5).trim();
          if (!payloadStr) continue;

          const event = JSON.parse(payloadStr) as {
            type: 'delta' | 'done' | 'error';
            text?: string;
            error?: string;
          };

          if (event.type === 'error') {
            throw new Error(event.error || 'Tutor encountered an error.');
          }
          if (event.type === 'delta' && event.text) {
            onMessagesChange((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + event.text } : m
              )
            );
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to get an answer right now.';
      setError(message);
      onMessagesChange((prev) =>
        prev.filter((m) => !(m.id === assistantId && m.content === ''))
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(questionInput);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(questionInput);
    }
  };

  const starterPrompts = getTutorPromptsForSubject(subject);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      {/* Left Column: Subject & Context */}
      <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Subject Tutor</h2>
          <p className="mt-1 text-sm text-slate-600">
            Ask conceptual questions, debug problem steps, or check your understanding.
          </p>
        </div>

        <div>
          <label htmlFor="tutor-subject" className="block text-sm font-medium text-slate-800 mb-1.5">
            Subject Focus
          </label>
          <select
            id="tutor-subject"
            value={subject}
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
          <span className="block text-sm font-medium text-slate-800 mb-1.5">
            Explanation Style
          </span>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'step_by_step', label: 'Step-by-Step' },
                { id: 'analogy', label: 'Analogy' },
                { id: 'exam_prep', label: 'Exam Prep' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStyle(item.id)}
                className={`rounded-md py-2 px-2 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                  style === item.id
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
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="tutor-context" className="text-sm font-medium text-slate-800">
              Reference Notes (Optional)
            </label>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {referenceNotes.length} chars
            </span>
          </div>
          <textarea
            id="tutor-context"
            rows={5}
            value={referenceNotes}
            onChange={(e) => setReferenceNotes(e.target.value)}
            placeholder="Paste a homework prompt, theorem, or class excerpt for context..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus-visible:outline-2 focus-visible:outline-sky-600"
          />
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onMessagesChange([]);
              setError(null);
            }}
            disabled={isStreaming}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Conversation
          </button>
        )}
      </aside>

      {/* Right Column: Conversation Stage */}
      <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white flex flex-col h-[640px]">
        {/* Header Strip */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-900">{subject} Tutor</span>
            <span aria-hidden="true">·</span>
            <span>
              {style === 'step_by_step'
                ? 'Step-by-Step Reasoning'
                : style === 'analogy'
                  ? 'Intuitive Analogies'
                  : 'Exam Prep Rigor'}
            </span>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {messages.filter((m) => m.role === 'user').length} questions asked
          </span>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-8">
              <h3 className="font-display text-2xl font-semibold text-slate-900">
                Ask any {subject} question
              </h3>
              <p className="mt-2 max-w-md text-sm text-slate-600">
                Get clear breakdowns, worked examples, and follow-up practice tailored to your explanation style.
              </p>

              <div className="mt-6 w-full max-w-xl space-y-2 text-left">
                <p className="text-xs font-medium text-slate-500 mb-2">Suggested questions</p>
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendQuestion(prompt)}
                    className="w-full flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-left text-sm text-slate-800 hover:bg-slate-100 hover:border-slate-300 transition-colors"
                  >
                    <span>{prompt}</span>
                    <ArrowUp className="h-4 w-4 shrink-0 rotate-45 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isLastAssistant =
                msg.role === 'assistant' && idx === messages.length - 1;
              return (
                <div
                  key={msg.id}
                  className={
                    msg.role === 'user'
                      ? 'flex justify-end'
                      : 'flex justify-start'
                  }
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[82%] rounded-xl bg-slate-900 px-4 py-3 text-sm leading-relaxed text-white">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="w-full max-w-[92%] rounded-xl border border-slate-200 bg-slate-50/60 p-5">
                      {msg.content ? (
                        <RichTutorContent content={msg.content} />
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <Loader2 className="h-4 w-4 animate-spin text-sky-700" />
                          <span>Formulating explanation...</span>
                        </div>
                      )}

                      {msg.content && !(isStreaming && isLastAssistant) && (
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-3">
                          <button
                            type="button"
                            onClick={() =>
                              void sendQuestion('Can you walk through a concrete example of this?')
                            }
                            disabled={isStreaming}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                          >
                            Give an example
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void sendQuestion('Can you simplify that explanation further?')
                            }
                            disabled={isStreaming}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                          >
                            Simplify further
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuizFromTutor(subject, msg.content)}
                            className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100 transition-colors whitespace-nowrap"
                          >
                            Quiz me on this
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={threadEndRef} />
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mx-6 mb-2 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleSubmit} className="border-t border-slate-200 p-4">
          <div className="flex items-end gap-3">
            <textarea
              rows={2}
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Ask a ${subject.toLowerCase()} question... (Enter to send, Shift+Enter for new line)`}
              className="flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus-visible:outline-2 focus-visible:outline-sky-600"
            />
            <button
              type="submit"
              disabled={isStreaming || !questionInput.trim()}
              aria-label="Send question"
              className="inline-flex h-[44px] items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50 transition-colors shrink-0 whitespace-nowrap"
            >
              {isStreaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Ask
                  <ArrowUp className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
