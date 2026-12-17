export async function readApiJson<T>(response: Response): Promise<T> {
  const rawText = await response.text();
  let parsed: unknown = null;

  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const serverMessage =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : null;

    if (serverMessage) {
      throw new Error(serverMessage);
    }
    if (response.status === 404) {
      throw new Error('API endpoint not found (HTTP 404). Verify backend routes are deployed.');
    }
    throw new Error(`Request failed with status ${response.status}.`);
  }

  if (parsed === null) {
    throw new Error('Server returned an unexpected non-JSON response.');
  }

  return parsed as T;
}
