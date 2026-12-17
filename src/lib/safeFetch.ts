export interface SafeJsonResult<T = Record<string, unknown>> {
  data: T | null;
  rawText: string;
  errorMessage: string | null;
}

/**
 * Safely parses a Fetch Response as JSON.
 * Never throws `Unexpected token 'A', "An error o"... is not valid JSON` when
 * a reverse proxy / serverless host (e.g., Vercel 504/502) returns plain text or HTML.
 */
export async function safeParseJson<T = Record<string, unknown>>(
  res: Response
): Promise<SafeJsonResult<T>> {
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    return {
      data: null,
      rawText: '',
      errorMessage: `Network read error (HTTP ${res.status}). Please retry.`,
    };
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      data: null,
      rawText,
      errorMessage: res.ok
        ? null
        : `Server returned an empty response (HTTP ${res.status}).`,
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as T;
    const errField =
      parsed && typeof parsed === 'object' && 'error' in parsed
        ? String((parsed as {error?: unknown}).error || '')
        : '';
    return {
      data: parsed,
      rawText,
      errorMessage: !res.ok
        ? errField || `Request failed (HTTP ${res.status}).`
        : null,
    };
  } catch {
    const lower = trimmed.toLowerCase();
    let friendly: string;
    if (
      res.status === 504 ||
      lower.includes('function_invocation_timeout') ||
      lower.includes('timeout')
    ) {
      friendly =
        'The server timed out while waiting for Gemini AI or an external automotive source (HTTP 504). Please retry in a few seconds.';
    } else if (res.status === 502 || res.status === 503) {
      friendly = `The server is temporarily unavailable (HTTP ${res.status}). Please retry shortly.`;
    } else if (res.status === 413) {
      friendly = 'The uploaded file or message payload is too large (HTTP 413).';
    } else {
      const snippet = trimmed.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 140);
      friendly = `Server returned a non-JSON response (HTTP ${res.status}): ${snippet}`;
    }
    return {
      data: null,
      rawText,
      errorMessage: friendly,
    };
  }
}
