// Prefer lite/flash for speed and quota. Populated by listAvailableModels().
const PREFERRED_ORDER = [
  'gemini-2.0-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash-001',
  'gemini-2.0-flash-lite-001',
];
let AVAILABLE_MODELS = null;

async function listAvailableModels(apiKey) {
  if (AVAILABLE_MODELS) return AVAILABLE_MODELS;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`
    );
    const data = await res.json();
    const discovered = new Set(
      (data.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => m.name.replace('models/', ''))
    );
    // Use preferred order first, then append anything else discovered
    const ordered = PREFERRED_ORDER.filter((m) => discovered.has(m));
    discovered.forEach((m) => { if (!ordered.includes(m)) ordered.push(m); });
    AVAILABLE_MODELS = ordered.length ? ordered : ['gemini-2.0-flash-lite'];
    return AVAILABLE_MODELS;
  } catch {
    return ['gemini-pro'];
  }
}
const RETRYABLE_STATUSES = new Set([404, 429, 500, 503]);
const REQUEST_TIMEOUT_MS = 25000;

function jsonError(message, status = 500) {
  return Response.json({ error: message }, { status });
}

function buildPrompt(messages) {
  if (!Array.isArray(messages)) return '';

  return messages
    .map((message) => {
      if (typeof message?.content !== 'string') return '';
      return message.content.trim();
    })
    .filter(Boolean)
    .join('\n');
}

async function tryModel(model, apiKey, systemPrompt, prompt) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${prompt}` }] }],
          generationConfig: { maxOutputTokens: 600, temperature: 0.7 },
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data, model };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request) {
  try {
    const { messages, systemPrompt } = await request.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return jsonError('GEMINI_API_KEY is missing. Add it to .env.local and restart the dev server.', 400);
    }

    if (typeof systemPrompt !== 'string' || !systemPrompt.trim()) {
      return jsonError('Missing interview instructions for Gemini.', 400);
    }

    const prompt = buildPrompt(messages);
    if (!prompt) {
      return jsonError('Missing interview message content.', 400);
    }

    const models = await listAvailableModels(apiKey);

    let last = null;
    for (const model of models) {
      const result = await tryModel(model, apiKey, systemPrompt, prompt);
      last = result;

      if (result.ok) {
        const text = result.data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
        if (!text) {
          return jsonError('Gemini returned an empty response. Please try again.', 502);
        }

        return Response.json({ text, model: result.model });
      }

      if (!RETRYABLE_STATUSES.has(result.status)) break;
    }

    const code = last?.status ?? 500;
    let message = last?.data?.error?.message ?? `Gemini API error ${code}`;

    if (code === 429) {
      message = 'Gemini rate limit reached. Wait a minute and try again, or use another API key.';
    } else if (code === 503) {
      message = 'Gemini is busy right now. Please try again in a moment.';
    }

    return jsonError(message, code);
  } catch (err) {
    if (err?.name === 'AbortError') {
      return jsonError('Gemini took too long to respond. Please try again.', 504);
    }

    return jsonError(err?.message ?? 'Unknown Gemini route error');
  }
}
