/**
 * OpenAI env helpers.
 *
 * Next.js does not strip inline `# comments` from `.env*` values. A line like
 * `OPENAI_API_KEY=sk-... # Optional overrides:` becomes the full string, which
 * then fails `fetch` with: Headers.append: "Bearer … # …" is an invalid header value.
 */

export function parseEnvValue(raw: string | undefined | null): string {
  if (raw == null) return "";
  let value = raw.trim();
  const quote = value[0];
  if (
    (quote === '"' || quote === "'") &&
    value.length >= 2 &&
    value.endsWith(quote)
  ) {
    value = value.slice(1, -1);
  }
  const commentAt = value.search(/\s#/);
  if (commentAt !== -1) {
    value = value.slice(0, commentAt);
  }
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

export function getOpenAIApiKey(): string | null {
  const parsed = parseEnvValue(process.env.OPENAI_API_KEY);
  if (!parsed) return null;
  const token = parsed.split(/\s+/)[0] ?? "";
  return token || null;
}

export function getOpenAIAnalysisModel(): string {
  return parseEnvValue(process.env.OPENAI_ANALYSIS_MODEL) || "gpt-6.2-sol";
}

export function getOpenAITranscriptionModel(): string {
  return parseEnvValue(process.env.OPENAI_TRANSCRIPTION_MODEL) || "gpt-transcribe";
}

/**
 * GPT-5/GPT-6 reasoning models reject a custom temperature.
 * Keep Chat Completions + JSON mode so existing parsers stay unchanged.
 */
export function modelUsesReasoningEffort(model: string): boolean {
  return /^(gpt-5|gpt-6|o1|o3|o4)/i.test(model.trim());
}

export function buildOpenAIChatCompletionBody(input: {
  model: string;
  temperature: number;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  responseFormat?: { type: "json_object" };
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: input.model,
    response_format: input.responseFormat ?? { type: "json_object" },
    messages: input.messages,
  };

  if (modelUsesReasoningEffort(input.model)) {
    // low keeps structured feedback latency closer to the previous mini model.
    body.reasoning_effort = "low";
    return body;
  }

  body.temperature = input.temperature;
  return body;
}

/** Strip secrets from messages that may be shown in the UI or logs. */
export function toClientSafeErrorMessage(
  error: unknown,
  fallback: string,
): string {
  const raw = error instanceof Error ? error.message : fallback;
  if (
    /invalid header value/i.test(raw) ||
    /sk-[a-zA-Z0-9_-]{8,}/.test(raw) ||
    /Bearer\s+\S+/i.test(raw) ||
    /OPENAI_API_KEY/i.test(raw) ||
    /ANTHROPIC_API_KEY/i.test(raw) ||
    /SUPABASE_SERVICE_ROLE/i.test(raw) ||
    /NEXT_PUBLIC_SUPABASE/i.test(raw) ||
    /\.env(\.|$)/i.test(raw)
  ) {
    return fallback;
  }
  return raw;
}
