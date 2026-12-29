export interface GeminiFetchResult {
  res: Response;
  model: string;
}

const DEFAULT_MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-hydrogen',
];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function readGeminiErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    if (typeof data?.error?.message === 'string' && data.error.message.trim()) {
      return data.error.message.trim().slice(0, 180);
    }
  } catch {
    // Ignore non-JSON error body
  }
  return '';
}

/**
 * Calls Gemini generateContent REST API with automatic fallback across models
 * when Google returns transient overload (503/500/502/504) or unavailable model (404).
 */
export async function fetchGeminiWithFallback(options: {
  apiKey: string;
  preferredModel?: string;
  body: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<GeminiFetchResult> {
  const models = Array.from(
    new Set(
      [options.preferredModel?.trim(), ...DEFAULT_MODEL_CHAIN].filter(
        (m): m is string => Boolean(m && m.length > 0)
      )
    )
  );

  const perAttemptMs = options.timeoutMs ?? 45_000;
  let lastResult: GeminiFetchResult | null = null;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), perAttemptMs);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': options.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify(options.body),
      });

      lastResult = { res, model };

      if (res.ok) {
        return lastResult;
      }

      // Hard auth or quota errors won't be solved by retrying another model
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 400) {
        return lastResult;
      }

      // Retryable / model-unavailable statuses: 404, 500, 502, 503, 504
      if ([404, 500, 502, 503, 504].includes(res.status) && i < models.length - 1) {
        await delay(400);
        continue;
      }

      return lastResult;
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (isAbort) {
        if (i < models.length - 1) {
          continue;
        }
        throw new Error('AI extraction took too long and timed out. Please retry or use the offline Local Parser.');
      }
      if (i < models.length - 1) {
        await delay(300);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  return lastResult!;
}
