import { GoogleGenAI } from '@google/genai';
import type {
  GeneratedQuiz,
  QuizDifficulty,
  QuizFormat,
  ShortAnswerGrade,
  StudySummary,
  SummaryDepth,
  TutorMessage,
  TutorStyle,
} from '../src/types.ts';

const MODEL_NAME = 'gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets (or Environment Variables).'
    );
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  if (error instanceof Error) {
    const msg = error.message || 'An unexpected error occurred.';
    const statusCode =
      (error as Error & { status?: number; statusCode?: number }).statusCode ??
      (error as Error & { status?: number }).status ??
      500;

    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || statusCode === 403) {
      return {
        status: 403,
        message: 'API key error. Please verify your GEMINI_API_KEY configuration.',
      };
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || statusCode === 429) {
      return {
        status: 429,
        message: 'Rate limit reached. Please wait a moment and try again.',
      };
    }
    return {
      status: statusCode >= 400 && statusCode < 600 ? statusCode : 500,
      message: msg,
    };
  }
  return { status: 500, message: 'Failed to communicate with the AI service.' };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number })?.status;
      const isRetryable = status === 503 || status === 502;
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

function extractJsonString(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '{}';
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

function makeHttpError(message: string, statusCode: number): Error {
  const err = new Error(message);
  (err as Error & { statusCode?: number }).statusCode = statusCode;
  return err;
}

export async function generateQuiz(body: {
  sourceText?: string;
  subject?: string;
  count?: number;
  difficulty?: QuizDifficulty;
  format?: QuizFormat;
}): Promise<GeneratedQuiz> {
  const {
    sourceText,
    subject = 'General Studies',
    count = 5,
    difficulty = 'intermediate',
    format = 'multiple_choice',
  } = body;

  const cleanedSource = (sourceText ?? '').trim();
  if (!cleanedSource || cleanedSource.length < 3) {
    throw makeHttpError('Please enter a topic or paste study material to generate a quiz.', 400);
  }

  const safeCount = Math.min(12, Math.max(3, Number(count) || 5));
  const safeSubject = (subject || 'General Studies').trim().slice(0, 80);

  const formatInstruction =
    format === 'multiple_choice'
      ? 'All questions must have type "multiple_choice" with exactly 4 distinct options and a valid 0-based correctIndex.'
      : format === 'true_false'
        ? 'All questions must have type "true_false" with options ["True", "False"] and correctIndex 0 for True or 1 for False.'
        : 'Mix question types across "multiple_choice" (4 options + correctIndex), "true_false" (["True", "False"] + correctIndex), and 1-2 "short_answer" questions (no options needed, include keyPoints array with 2-3 grading criteria).';

  const ai = getAiClient();

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: `You are an expert academic assessment designer. Create accurate, unambiguous, pedagogically valuable quiz questions tailored to the ${difficulty} level for the subject "${safeSubject}". ${formatInstruction} Always provide a clear, concise explanation of why the correct answer is right and why common misconceptions fail.`,
      input: `Generate a ${safeCount}-question quiz based on the following topic or study material:\n\n${cleanedSource.slice(0, 18000)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Concise quiz title.' },
            subject: { type: 'string', description: 'Academic subject name.' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: ['multiple_choice', 'true_false', 'short_answer'],
                  },
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  correctIndex: { type: 'integer' },
                  correctAnswerText: { type: 'string' },
                  keyPoints: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  explanation: { type: 'string' },
                  conceptTag: { type: 'string' },
                },
                required: ['type', 'question', 'correctAnswerText', 'explanation', 'conceptTag'],
              },
            },
          },
          required: ['title', 'subject', 'questions'],
        },
      },
    })
  );

  const parsed = JSON.parse(extractJsonString(interaction.output_text)) as {
    title?: string;
    subject?: string;
    questions?: Array<{
      type: 'multiple_choice' | 'true_false' | 'short_answer';
      question: string;
      options?: string[];
      correctIndex?: number;
      correctAnswerText: string;
      keyPoints?: string[];
      explanation: string;
      conceptTag: string;
    }>;
  };

  const normalizedQuestions = (parsed.questions ?? []).map((q, idx) => {
    const qType = q.type ?? 'multiple_choice';
    let options = Array.isArray(q.options) ? q.options : undefined;
    let correctIndex = typeof q.correctIndex === 'number' ? q.correctIndex : undefined;

    if (qType === 'true_false') {
      options = ['True', 'False'];
      if (correctIndex !== 0 && correctIndex !== 1) {
        correctIndex = q.correctAnswerText?.toLowerCase().includes('true') ? 0 : 1;
      }
    } else if (qType === 'multiple_choice') {
      if (!options || options.length < 2) {
        options = [q.correctAnswerText, 'None of the above', 'Cannot be determined', 'All of the above'];
        correctIndex = 0;
      }
      if (correctIndex === undefined || correctIndex < 0 || correctIndex >= options.length) {
        correctIndex = 0;
      }
    }

    return {
      id: `q-${Date.now()}-${idx}`,
      type: qType,
      question: q.question,
      options,
      correctIndex,
      correctAnswerText:
        options && correctIndex !== undefined ? options[correctIndex] : q.correctAnswerText,
      keyPoints: q.keyPoints ?? [],
      explanation: q.explanation,
      conceptTag: q.conceptTag || safeSubject,
    };
  });

  return {
    id: `quiz-${Date.now()}`,
    title: parsed.title || `${safeSubject} Practice Quiz`,
    subject: parsed.subject || safeSubject,
    difficulty,
    questions: normalizedQuestions,
    createdAt: new Date().toISOString(),
  };
}

export async function gradeShortAnswer(body: {
  question?: string;
  canonicalAnswer?: string;
  keyPoints?: string[];
  userAnswer?: string;
}): Promise<ShortAnswerGrade> {
  const { question, canonicalAnswer, keyPoints = [], userAnswer } = body;

  if (!question || !userAnswer?.trim()) {
    throw makeHttpError('Both question and your answer are required.', 400);
  }

  const ai = getAiClient();
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
      system_instruction:
        'You are a fair, encouraging academic grader. Evaluate the student short-answer response against the model answer and key points. Keep feedback constructive and concise (2-3 sentences).',
      input: `Question: ${question}\nModel Answer: ${canonicalAnswer}\nKey Points: ${keyPoints.join('; ')}\n\nStudent Answer: ${userAnswer.trim()}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            isCorrect: { type: 'boolean' },
            scoreLabel: {
              type: 'string',
              enum: ['Correct', 'Partially Correct', 'Needs Review'],
            },
            feedback: { type: 'string' },
          },
          required: ['isCorrect', 'scoreLabel', 'feedback'],
        },
      },
    })
  );

  return JSON.parse(extractJsonString(interaction.output_text)) as ShortAnswerGrade;
}

export async function summarizeNotes(body: {
  notesText?: string;
  subject?: string;
  depth?: SummaryDepth;
}): Promise<StudySummary> {
  const { notesText, subject = 'General Studies', depth = 'balanced' } = body;

  const cleanedNotes = (notesText ?? '').trim();
  if (!cleanedNotes || cleanedNotes.length < 15) {
    throw makeHttpError(
      'Please paste study notes or text (at least a few sentences) to summarize.',
      400
    );
  }

  const safeSubject = (subject || 'General Studies').trim().slice(0, 80);
  const depthGuidance =
    depth === 'concise'
      ? 'Keep each bullet ultra-tight (1 line), include 2-3 sections, 4-5 Cornell cues, and 5 flashcards.'
      : depth === 'comprehensive'
        ? 'Preserve rich conceptual detail, formulas, mechanisms, and edge cases; include 4-6 sections, 6-8 Cornell cues, and 8-10 flashcards.'
        : 'Balance clarity with completeness; include 3-4 sections, 5-6 Cornell cues, and 6-8 flashcards.';

  const ai = getAiClient();
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: `You are an academic study strategist. Transform raw study notes for "${safeSubject}" into a structured learning kit containing: an executive summary, organized outline sections, Cornell-style cue/note pairs, glossary key terms, exam-likely takeaways, and active-recall flashcards. ${depthGuidance}`,
      input: `Summarize and structure the following study notes:\n\n${cleanedNotes.slice(0, 24000)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            subject: { type: 'string' },
            executiveSummary: { type: 'string' },
            sections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  heading: { type: 'string' },
                  bullets: { type: 'array', items: { type: 'string' } },
                },
                required: ['heading', 'bullets'],
              },
            },
            cornellEntries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  cue: { type: 'string', description: 'Prompt question or keyword cue.' },
                  notes: { type: 'string', description: 'Detailed explanation matching the cue.' },
                },
                required: ['cue', 'notes'],
              },
            },
            keyTerms: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  definition: { type: 'string' },
                },
                required: ['term', 'definition'],
              },
            },
            examTakeaways: {
              type: 'array',
              items: { type: 'string' },
            },
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string', description: 'Active-recall prompt or term.' },
                  back: { type: 'string', description: 'Clear answer or definition.' },
                  hint: { type: 'string', description: 'Optional brief memory cue.' },
                },
                required: ['front', 'back'],
              },
            },
          },
          required: [
            'title',
            'subject',
            'executiveSummary',
            'sections',
            'cornellEntries',
            'keyTerms',
            'examTakeaways',
            'flashcards',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse(extractJsonString(interaction.output_text)) as Omit<
    StudySummary,
    'id' | 'createdAt'
  >;

  return {
    id: `summary-${Date.now()}`,
    title: parsed.title || `${safeSubject} Study Summary`,
    subject: parsed.subject || safeSubject,
    executiveSummary: parsed.executiveSummary || '',
    sections: parsed.sections ?? [],
    cornellEntries: parsed.cornellEntries ?? [],
    keyTerms: parsed.keyTerms ?? [],
    examTakeaways: parsed.examTakeaways ?? [],
    flashcards: (parsed.flashcards ?? []).map((fc, idx) => ({
      id: `fc-${Date.now()}-${idx}`,
      front: fc.front,
      back: fc.back,
      hint: fc.hint,
    })),
    createdAt: new Date().toISOString(),
  };
}

export async function streamTutorAnswer(
  body: {
    subject?: string;
    style?: TutorStyle;
    referenceNotes?: string;
    history?: TutorMessage[];
    question?: string;
  },
  onDelta: (text: string) => void
): Promise<void> {
  const {
    subject = 'General Studies',
    style = 'step_by_step',
    referenceNotes = '',
    history = [],
    question,
  } = body;

  const cleanedQuestion = (question ?? '').trim();
  if (!cleanedQuestion) {
    throw makeHttpError('Please enter a subject question.', 400);
  }

  const styleDirective =
    style === 'analogy'
      ? 'Explain concepts using intuitive, concrete real-world analogies first, then bridge clearly to the formal academic definition.'
      : style === 'exam_prep'
        ? 'Give crisp, rigorous exam-ready explanations highlighting key definitions, formulas, edge cases, and common pitfalls.'
        : 'Break down the explanation step-by-step in logical order, checking assumptions and showing intermediate reasoning clearly.';

  const trimmedNotes = referenceNotes.trim().slice(0, 10000);
  const recentHistory = history
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
    .join('\n\n');

  const promptParts: string[] = [];
  if (trimmedNotes) {
    promptParts.push(`Student's Reference Notes:\n"""\n${trimmedNotes}\n"""`);
  }
  if (recentHistory) {
    promptParts.push(`Conversation History:\n${recentHistory}`);
  }
  promptParts.push(`Student's Current Question:\n${cleanedQuestion}`);

  const ai = getAiClient();
  const stream = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: `You are a knowledgeable, patient academic tutor specializing in ${subject}. ${styleDirective} Format your response cleanly with short paragraphs, bold key terms (**term**), numbered steps or bullet points where helpful, and backticks for formulas or code. Never invent citations.`,
    input: promptParts.join('\n\n'),
    stream: true,
    store: false,
  });

  for await (const event of stream) {
    if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
      onDelta(event.delta.text);
    }
  }
}
