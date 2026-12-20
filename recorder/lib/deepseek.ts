import fs from 'node:fs';
import path from 'node:path';
import type { NormalizedUsage } from './types.ts';

// Recorded on 2026-12-19. Reference unit prices (USD per 1M tokens) for cost estimation.
export const RECORDED_AT = '2026-12-19';

export const MODEL_PRICING_PER_M: Record<
  string,
  { input: number; cached_input: number; output: number }
> = {
  'deepseek-flash': { input: 0.27, cached_input: 0.028, output: 1.1 },
  'deepseek-v4-pro': { input: 0.55, cached_input: 0.14, output: 2.19 },
};

const WORKSPACE_ROOT = path.resolve(import.meta.dirname, '..', '..');

export function loadApiKey(): string {
  const envPath = path.join(WORKSPACE_ROOT, '.env');
  const raw = fs.readFileSync(envPath, 'utf8').trim();
  const key = raw.includes('=') ? raw.split('=').slice(1).join('=').trim() : raw;
  if (!key.startsWith('sk-')) {
    throw new Error('Invalid API key format in .env');
  }
  return key;
}

export function sanitizeText(input: string): string {
  if (!input) return input;
  let out = input;
  // Redact any real sk-* keys except intentional fake demo keys containing "fake-demo"
  out = out.replace(/sk-(?!fake-demo)[A-Za-z0-9_-]{8,}/g, 'sk-***REDACTED***');
  out = out.replace(/Bearer\s+[A-Za-z0-9_.-]{10,}/gi, 'Bearer ***REDACTED***');
  out = out.replace(/\/home\/devme\/src\/workspace\/ai-tutor/g, '/workspace');
  out = out.replace(/\/home\/devme/g, '/home/student');
  out = out.replace(/C:\\Users\\[^\\\s"']+/gi, 'C:\\Users\\student');
  return out;
}

export function sanitizeUnknown<T>(val: T): T {
  if (typeof val === 'string') {
    return sanitizeText(val) as T;
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeUnknown(item)) as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = sanitizeUnknown(v);
    }
    return out as T;
  }
  return val;
}

export interface RawDeepSeekUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  prompt_tokens_details?: {
    cached_tokens?: number;
  };
  completion_tokens_details?: {
    reasoning_tokens?: number;
  };
  prompt_cache_hit_tokens?: number;
  prompt_cache_miss_tokens?: number;
}

export function normalizeUsage(
  rawUsage: RawDeepSeekUsage | undefined,
  model: string,
  ttftMs: number,
  totalMs: number,
): NormalizedUsage {
  const inputTokens = rawUsage?.prompt_tokens ?? 0;
  const cachedTokens =
    rawUsage?.prompt_cache_hit_tokens ??
    rawUsage?.prompt_tokens_details?.cached_tokens ??
    0;
  const outputTokens = rawUsage?.completion_tokens ?? 0;
  const reasoningTokens = rawUsage?.completion_tokens_details?.reasoning_tokens;
  const uncachedInput = Math.max(0, inputTokens - cachedTokens);

  const pricing = MODEL_PRICING_PER_M[model] ?? MODEL_PRICING_PER_M['deepseek-flash'];
  const costUsd =
    (uncachedInput * pricing.input +
      cachedTokens * pricing.cached_input +
      outputTokens * pricing.output) /
    1_000_000;

  return {
    input_tokens: inputTokens,
    cached_tokens: cachedTokens,
    output_tokens: outputTokens,
    ...(reasoningTokens !== undefined ? { reasoning_tokens: reasoningTokens } : {}),
    cost_usd: Number(costUsd.toFixed(6)),
    ttft_ms: Math.round(ttftMs),
    total_ms: Math.round(totalMs),
  };
}

export interface ChatToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content:
    | string
    | null
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      >;
  tool_calls?: ChatToolCall[];
  tool_call_id?: string;
}

export interface DeepSeekCallOptions {
  model?: 'deepseek-flash' | 'deepseek-v4-pro';
  messages: ChatMessage[];
  reasoning_effort?: 'low' | 'high' | 'max';
  temperature?: number;
  max_tokens?: number;
  tools?: Array<{
    type: 'function';
    function: {
      name: string;
      description: string;
      parameters: Record<string, unknown>;
    };
  }>;
  response_format?: { type: 'json_object' | 'text' };
}

export interface DeepSeekCallResult {
  model: string;
  content: string;
  reasoning_content: string;
  tool_calls: ChatToolCall[];
  finish_reason: string;
  raw_usage: RawDeepSeekUsage;
  normalized_usage: NormalizedUsage;
}

export async function callDeepSeek(
  opts: DeepSeekCallOptions,
): Promise<DeepSeekCallResult> {
  const apiKey = loadApiKey();
  const model = opts.model ?? 'deepseek-flash';
  const start = performance.now();

  const body: Record<string, unknown> = {
    model,
    messages: opts.messages,
    stream: true,
    stream_options: { include_usage: true },
  };
  if (opts.reasoning_effort !== undefined) {
    body.reasoning_effort = opts.reasoning_effort;
  }
  if (opts.temperature !== undefined) {
    body.temperature = opts.temperature;
  }
  if (opts.max_tokens !== undefined) {
    body.max_tokens = opts.max_tokens;
  }
  if (opts.tools !== undefined) {
    body.tools = opts.tools;
  }
  if (opts.response_format !== undefined) {
    body.response_format = opts.response_format;
  }

  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => '');
    throw new Error(`DeepSeek API ${res.status}: ${sanitizeText(errText)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let ttftMs: number | null = null;
  let content = '';
  let reasoningContent = '';
  let finishReason = '';
  let rawUsage: RawDeepSeekUsage = {};
  const toolCallsMap = new Map<number, ChatToolCall>();

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIdx: number;
    while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIdx).trim();
      buffer = buffer.slice(newlineIdx + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(payload);
      } catch {
        continue;
      }

      if (parsed.usage) {
        rawUsage = parsed.usage as RawDeepSeekUsage;
      }
      const choices = parsed.choices as Array<Record<string, unknown>> | undefined;
      if (!choices || choices.length === 0) continue;
      const choice = choices[0];
      if (typeof choice.finish_reason === 'string' && choice.finish_reason) {
        finishReason = choice.finish_reason;
      }
      const delta = (choice.delta ?? {}) as Record<string, unknown>;
      if (typeof delta.content === 'string' && delta.content.length > 0) {
        if (ttftMs === null) ttftMs = performance.now() - start;
        content += delta.content;
      }
      if (
        typeof delta.reasoning_content === 'string' &&
        delta.reasoning_content.length > 0
      ) {
        if (ttftMs === null) ttftMs = performance.now() - start;
        reasoningContent += delta.reasoning_content;
      }
      if (Array.isArray(delta.tool_calls)) {
        if (ttftMs === null) ttftMs = performance.now() - start;
        for (const tc of delta.tool_calls as Array<Record<string, unknown>>) {
          const idx = typeof tc.index === 'number' ? tc.index : 0;
          const existing = toolCallsMap.get(idx) ?? {
            id: (tc.id as string) || `call_${idx}`,
            type: 'function',
            function: { name: '', arguments: '' },
          };
          if (typeof tc.id === 'string' && tc.id) existing.id = tc.id;
          const fn = tc.function as Record<string, unknown> | undefined;
          if (fn) {
            if (typeof fn.name === 'string') existing.function.name += fn.name;
            if (typeof fn.arguments === 'string') {
              existing.function.arguments += fn.arguments;
            }
          }
          toolCallsMap.set(idx, existing);
        }
      }
    }
  }

  const totalMs = performance.now() - start;
  const finalTtft = ttftMs ?? totalMs;
  const toolCalls = Array.from(toolCallsMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => v);

  return {
    model,
    content,
    reasoning_content: reasoningContent,
    tool_calls: toolCalls,
    finish_reason: finishReason || 'stop',
    raw_usage: rawUsage,
    normalized_usage: normalizeUsage(rawUsage, model, finalTtft, totalMs),
  };
}

export function writeFixture(filename: string, data: unknown): string {
  const outPath = path.join(WORKSPACE_ROOT, 'site', 'src', 'fixtures', filename);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const sanitized = sanitizeUnknown(data);
  fs.writeFileSync(outPath, JSON.stringify(sanitized, null, 2) + '\n', 'utf8');
  return outPath;
}
