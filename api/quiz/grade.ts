import { formatGeminiError, gradeShortAnswer } from '../../server/learningHandlers.ts';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

function parseBody(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return raw as Record<string, unknown>;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const grade = await gradeShortAnswer(parseBody(req.body));
    res.status(200).json(grade);
  } catch (error) {
    const { status, message } = formatGeminiError(error);
    res.status(status).json({ error: message });
  }
}
