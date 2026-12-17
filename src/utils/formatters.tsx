import React from 'react';
import type { GeneratedQuiz, StudySummary } from '../types';

export function quizToMarkdown(quiz: GeneratedQuiz): string {
  const lines: string[] = [
    `# ${quiz.title}`,
    `Subject: ${quiz.subject} | Difficulty: ${quiz.difficulty}`,
    '',
  ];

  quiz.questions.forEach((q, idx) => {
    lines.push(`## ${idx + 1}. ${q.question}`);
    if (q.options && q.options.length > 0) {
      q.options.forEach((opt, optIdx) => {
        const letter = String.fromCharCode(65 + optIdx);
        lines.push(`- ${letter}. ${opt}`);
      });
    }
    lines.push('');
    lines.push(`**Answer:** ${q.correctAnswerText}`);
    lines.push(`**Explanation:** ${q.explanation}`);
    lines.push('');
  });

  return lines.join('\n');
}

export function summaryToMarkdown(summary: StudySummary): string {
  const lines: string[] = [
    `# ${summary.title}`,
    `Subject: ${summary.subject}`,
    '',
    '## Executive Summary',
    summary.executiveSummary,
    '',
    '## Structured Outline',
  ];

  summary.sections.forEach((sec) => {
    lines.push(`### ${sec.heading}`);
    sec.bullets.forEach((b) => lines.push(`- ${b}`));
    lines.push('');
  });

  if (summary.keyTerms.length > 0) {
    lines.push('## Key Terms');
    summary.keyTerms.forEach((kt) => lines.push(`- **${kt.term}**: ${kt.definition}`));
    lines.push('');
  }

  if (summary.examTakeaways.length > 0) {
    lines.push('## Exam Takeaways');
    summary.examTakeaways.forEach((tip) => lines.push(`- ${tip}`));
    lines.push('');
  }

  if (summary.flashcards.length > 0) {
    lines.push('## Flashcards');
    summary.flashcards.forEach((fc, idx) => {
      lines.push(`${idx + 1}. **Q:** ${fc.front} — **A:** ${fc.back}`);
    });
  }

  return lines.join('\n');
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  // Split by **bold** and `code` tokens safely without innerHTML
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-slate-800 border border-slate-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function RichTutorContent({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyPrefix: number) => {
    if (!listItems) return;
    if (listItems.ordered) {
      blocks.push(
        <ol key={`ol-${keyPrefix}`} className="my-2.5 ml-5 list-decimal space-y-1.5 text-slate-700">
          {listItems.items.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineFormatting(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyPrefix}`} className="my-2.5 ml-5 list-disc space-y-1.5 text-slate-700">
          {listItems.items.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineFormatting(item)}
            </li>
          ))}
        </ul>
      );
    }
    listItems = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushList(idx);
      blocks.push(
        <h4 key={`h-${idx}`} className="mt-4 mb-1.5 text-sm font-semibold text-slate-900 first:mt-0">
          {renderInlineFormatting(headingMatch[2])}
        </h4>
      );
      return;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      if (!listItems || !listItems.ordered) {
        flushList(idx);
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(orderedMatch[1]);
      return;
    }

    const bulletMatch = line.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      if (!listItems || listItems.ordered) {
        flushList(idx);
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(bulletMatch[1]);
      return;
    }

    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="my-2 leading-relaxed text-slate-700 first:mt-0 last:mb-0">
        {renderInlineFormatting(line)}
      </p>
    );
  });

  flushList(lines.length);

  return <div className="text-[15px]">{blocks}</div>;
}
