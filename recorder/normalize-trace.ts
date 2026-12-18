import fs from 'node:fs';
import path from 'node:path';
import {
  RECORDED_AT,
  normalizeUsage,
  sanitizeText,
  sanitizeUnknown,
} from './lib/deepseek.ts';
import type { NormalizedUsage, TraceDocument, TraceStep } from './lib/types.ts';

export interface NormalizeOptions {
  id: string;
  title: string;
  subtitle: string;
  kind: TraceDocument['kind'];
  model: string;
  harness: string;
  userPrompt: string;
  outcome: 'success' | 'failed';
  outcomeSummary: string;
}

function addCost(
  prevCost: number,
  usage: NormalizedUsage | undefined,
): number {
  return Number((prevCost + (usage?.cost_usd ?? 0)).toFixed(6));
}

export function normalizeOpenCodeJsonl(
  jsonlText: string,
  opts: NormalizeOptions,
): TraceDocument {
  const lines = jsonlText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('{'));

  const steps: TraceStep[] = [];
  let cumTokens = 0;
  let cumCost = 0;
  let stepIdx = 0;

  steps.push({
    step_index: ++stepIdx,
    role: 'user',
    title: '初始任务指令',
    content: sanitizeText(opts.userPrompt),
    cumulative_tokens: 0,
    cumulative_cost_usd: 0,
  });

  let pendingText: string[] = [];
  let pendingStartTs: number | null = null;
  let lastToolResultPendingStepIndex: number | null = null;

  for (const line of lines) {
    let ev: Record<string, unknown>;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }

    const type = ev.type as string;
    const ts = typeof ev.timestamp === 'number' ? ev.timestamp : 0;
    const part = (ev.part ?? {}) as Record<string, unknown>;

    if (type === 'step_start') {
      pendingStartTs = ts;
      pendingText = [];
    } else if (type === 'text') {
      const txt = typeof part.text === 'string' ? part.text : '';
      if (txt) pendingText.push(txt);
    } else if (type === 'reasoning') {
      const rtxt = typeof part.text === 'string' ? part.text : '';
      if (rtxt) pendingText.push(`[思考摘要]\n${rtxt}`);
    } else if (type === 'tool_use') {
      const toolName = (part.tool as string) || 'tool';
      const state = (part.state ?? {}) as Record<string, unknown>;
      const input = (state.input ?? {}) as Record<string, unknown>;
      const output = typeof state.output === 'string' ? state.output : JSON.stringify(state.output ?? '');
      const status = state.status as string | undefined;
      const isErr = status === 'error' || Boolean(state.error);
      const timeObj = (state.time ?? {}) as Record<string, number>;
      const dur =
        timeObj.end && timeObj.start ? Math.max(0, timeObj.end - timeObj.start) : 0;

      if (pendingText.length > 0) {
        steps.push({
          step_index: ++stepIdx,
          role: 'assistant',
          title: '模型思考与回复',
          content: sanitizeText(pendingText.join('\n\n')),
          cumulative_tokens: cumTokens,
          cumulative_cost_usd: cumCost,
        });
        pendingText = [];
      }

      steps.push({
        step_index: ++stepIdx,
        role: 'tool_call',
        title: `调用工具 ${toolName}`,
        content: sanitizeText(JSON.stringify(input, null, 2)),
        tool_name: toolName,
        tool_args: sanitizeUnknown(input),
        cumulative_tokens: cumTokens,
        cumulative_cost_usd: cumCost,
      });

      const truncatedLimit = 3000;
      const rawOut = sanitizeText(output);
      const displayOut =
        rawOut.length > truncatedLimit
          ? rawOut.slice(0, truncatedLimit) + `\n... [已省略 ${rawOut.length - truncatedLimit} 字符]`
          : rawOut;

      steps.push({
        step_index: ++stepIdx,
        role: 'tool_result',
        title: `${toolName} 返回结果 (${dur}ms)`,
        content: displayOut,
        tool_name: toolName,
        is_error: isErr,
        ...(rawOut.length > truncatedLimit ? { truncated_chars: rawOut.length } : {}),
        cumulative_tokens: cumTokens,
        cumulative_cost_usd: cumCost,
      });
      lastToolResultPendingStepIndex = steps.length - 1;
    } else if (type === 'step_finish') {
      const tokens = (part.tokens ?? {}) as Record<string, unknown>;
      const cache = (tokens.cache ?? {}) as Record<string, number>;
      const input = Number(tokens.input ?? 0) + Number(cache.read ?? 0);
      const cached = Number(cache.read ?? 0);
      const output = Number(tokens.output ?? 0);
      const reasoning = Number(tokens.reasoning ?? 0);
      const totalMs = pendingStartTs && ts ? Math.max(1, ts - pendingStartTs) : 0;

      const usage = normalizeUsage(
        {
          prompt_tokens: input,
          prompt_cache_hit_tokens: cached,
          completion_tokens: output + reasoning,
          completion_tokens_details: { reasoning_tokens: reasoning },
        },
        opts.model,
        totalMs,
        totalMs,
      );
      if (typeof part.cost === 'number' && part.cost > 0) {
        usage.cost_usd = Number(part.cost.toFixed(6));
      }

      cumTokens += usage.input_tokens + usage.output_tokens;
      cumCost = addCost(cumCost, usage);

      if (pendingText.length > 0) {
        steps.push({
          step_index: ++stepIdx,
          role: 'assistant',
          title: '模型回复',
          content: sanitizeText(pendingText.join('\n\n')),
          usage_delta: usage,
          cumulative_tokens: cumTokens,
          cumulative_cost_usd: cumCost,
        });
        pendingText = [];
      } else if (lastToolResultPendingStepIndex !== null) {
        // Attach turn usage to the preceding tool_call or emit an assistant turn usage marker
        const target = steps[lastToolResultPendingStepIndex];
        target.usage_delta = usage;
        target.cumulative_tokens = cumTokens;
        target.cumulative_cost_usd = cumCost;
        // Also ensure preceding tool_call shares monotonic cumulative? Keeping tool_call at prior cumTokens is monotonic!
        lastToolResultPendingStepIndex = null;
      }
    }
  }

  return {
    id: opts.id,
    title: opts.title,
    subtitle: opts.subtitle,
    kind: opts.kind,
    model: opts.model,
    harness: opts.harness,
    outcome: opts.outcome,
    outcome_summary: sanitizeText(opts.outcomeSummary),
    recorded_at: RECORDED_AT,
    steps,
  };
}

function extractPiAgentEndMessages(jsonlText: string): Array<Record<string, unknown>> {
  const lines = jsonlText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('{'));

  let finalMessages: Array<Record<string, unknown>> = [];
  for (const line of lines) {
    try {
      const ev = JSON.parse(line) as Record<string, unknown>;
      if (ev.type === 'agent_end' && Array.isArray(ev.messages)) {
        finalMessages = ev.messages as Array<Record<string, unknown>>;
      }
    } catch {
      continue;
    }
  }
  return finalMessages;
}

function messageSignature(msg: Record<string, unknown>): string {
  return JSON.stringify({
    role: msg.role,
    content: msg.content,
    toolName: msg.toolName,
    toolCallId: msg.toolCallId,
  });
}

export function normalizePiMultiTurnJsonl(
  turnJsonlOutputs: string[],
  opts: NormalizeOptions,
): TraceDocument {
  const mergedMessages: Array<Record<string, unknown>> = [];
  for (const out of turnJsonlOutputs) {
    const turnMsgs = extractPiAgentEndMessages(out);
    if (turnMsgs.length === 0) continue;
    if (
      mergedMessages.length > 0 &&
      turnMsgs.length > mergedMessages.length &&
      messageSignature(turnMsgs[0]) === messageSignature(mergedMessages[0])
    ) {
      mergedMessages.push(...turnMsgs.slice(mergedMessages.length));
    } else {
      mergedMessages.push(...turnMsgs);
    }
  }

  return normalizePiMessages(mergedMessages, opts);
}

export function normalizePiJsonl(
  jsonlText: string,
  opts: NormalizeOptions,
): TraceDocument {
  const finalMessages = extractPiAgentEndMessages(jsonlText);
  return normalizePiMessages(finalMessages, opts);
}

export function normalizePiSessionDir(
  sessionDir: string,
  opts: NormalizeOptions,
): TraceDocument {
  const files = fs
    .readdirSync(sessionDir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort();
  if (files.length === 0) {
    return normalizePiMessages([], opts);
  }
  const latestPath = path.join(sessionDir, files[files.length - 1]);
  const lines = fs
    .readFileSync(latestPath, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('{'));

  const messages: Array<Record<string, unknown>> = [];
  for (const line of lines) {
    try {
      const ev = JSON.parse(line) as Record<string, unknown>;
      if (ev.type === 'message' && ev.message && typeof ev.message === 'object') {
        messages.push(ev.message as Record<string, unknown>);
      }
    } catch {
      continue;
    }
  }
  return normalizePiMessages(messages, opts);
}

function truncateToolArgsForFixture(args: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args)) {
    if (typeof v === 'string' && v.length > 2500) {
      out[k] = `${v.slice(0, 2500)}\n... [已省略 ${v.length - 2500} 字符，完整写入总长 ${v.length} 字符]`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

function normalizePiMessages(
  finalMessages: Array<Record<string, unknown>>,
  opts: NormalizeOptions,
): TraceDocument {

  const steps: TraceStep[] = [];
  let cumTokens = 0;
  let cumCost = 0;
  let stepIdx = 0;

  if (finalMessages.length === 0) {
    steps.push({
      step_index: ++stepIdx,
      role: 'user',
      title: '初始任务指令',
      content: sanitizeText(opts.userPrompt),
      cumulative_tokens: 0,
      cumulative_cost_usd: 0,
    });
  }

  for (const msg of finalMessages) {
    const role = msg.role as string;
    if (role === 'system') continue;

    if (role === 'user') {
      const blocks = Array.isArray(msg.content)
        ? (msg.content as Array<Record<string, unknown>>)
        : [];
      const text =
        typeof msg.content === 'string'
          ? msg.content
          : blocks.map((b) => String(b.text ?? '')).join('\n');
      steps.push({
        step_index: ++stepIdx,
        role: 'user',
        title: stepIdx === 1 ? '初始任务指令' : '用户追加指令',
        content: sanitizeText(text),
        cumulative_tokens: cumTokens,
        cumulative_cost_usd: cumCost,
      });
    } else if (role === 'assistant') {
      const u = (msg.usage ?? {}) as Record<string, unknown>;
      const input = Number(u.input ?? 0) + Number(u.cacheRead ?? 0);
      const cached = Number(u.cacheRead ?? 0);
      const output = Number(u.output ?? 0);
      const reasoning = Number(u.reasoning ?? 0);
      const dur = Number(msg.durationMs ?? 0);

      const usage = normalizeUsage(
        {
          prompt_tokens: input,
          prompt_cache_hit_tokens: cached,
          completion_tokens: output + reasoning,
          completion_tokens_details: { reasoning_tokens: reasoning },
        },
        opts.model,
        dur,
        dur,
      );
      const costObj = u.cost as Record<string, number> | undefined;
      if (costObj && typeof costObj.total === 'number' && costObj.total > 0) {
        usage.cost_usd = Number(costObj.total.toFixed(6));
      }

      cumTokens += usage.input_tokens + usage.output_tokens;
      cumCost = addCost(cumCost, usage);

      const blocks = Array.isArray(msg.content)
        ? (msg.content as Array<Record<string, unknown>>)
        : [];
      const texts: string[] = [];
      const toolCalls: Array<Record<string, unknown>> = [];

      for (const b of blocks) {
        if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
          texts.push(b.text);
        } else if (b.type === 'thinking' && typeof b.thinking === 'string' && b.thinking.trim()) {
          const t = b.thinking.trim();
          const clipped = t.length > 3000 ? `${t.slice(0, 3000)}\n... [已省略 ${t.length - 3000} 字符推理草稿]` : t;
          texts.push(`[思考摘要]\n${clipped}`);
        } else if (b.type === 'toolCall') {
          toolCalls.push(b);
        }
      }

      if (texts.length > 0 || toolCalls.length === 0) {
        steps.push({
          step_index: ++stepIdx,
          role: 'assistant',
          title: toolCalls.length > 0 ? '模型推理与规划' : '模型最终回复',
          content: sanitizeText(texts.join('\n\n') || '(调用工具)'),
          usage_delta: usage,
          cumulative_tokens: cumTokens,
          cumulative_cost_usd: cumCost,
        });
      }

      toolCalls.forEach((tc, idx) => {
        const name = String(tc.name ?? 'tool');
        const rawArgs = (tc.arguments ?? {}) as Record<string, unknown>;
        const args = truncateToolArgsForFixture(sanitizeUnknown(rawArgs));
        steps.push({
          step_index: ++stepIdx,
          role: 'tool_call',
          title: `调用工具 ${name}`,
          content: sanitizeText(JSON.stringify(args, null, 2)),
          tool_name: name,
          tool_args: args,
          ...(texts.length === 0 && idx === 0 ? { usage_delta: usage } : {}),
          cumulative_tokens: cumTokens,
          cumulative_cost_usd: cumCost,
        });
      });
    } else if (role === 'toolResult') {
      const toolName = String(msg.toolName ?? 'tool');
      const isErr = Boolean(msg.isError);
      const blocks = Array.isArray(msg.content)
        ? (msg.content as Array<Record<string, unknown>>)
        : [];
      const rawOut = sanitizeText(
        blocks.map((b) => String(b.text ?? JSON.stringify(b))).join('\n'),
      );
      const limit = 3000;
      const displayOut =
        rawOut.length > limit
          ? rawOut.slice(0, limit) + `\n... [已省略 ${rawOut.length - limit} 字符]`
          : rawOut;

      steps.push({
        step_index: ++stepIdx,
        role: 'tool_result',
        title: `${toolName} 返回结果`,
        content: displayOut,
        tool_name: toolName,
        is_error: isErr,
        ...(rawOut.length > limit ? { truncated_chars: rawOut.length } : {}),
        cumulative_tokens: cumTokens,
        cumulative_cost_usd: cumCost,
      });
    }
  }

  return {
    id: opts.id,
    title: opts.title,
    subtitle: opts.subtitle,
    kind: opts.kind,
    model: opts.model,
    harness: opts.harness,
    outcome: opts.outcome,
    outcome_summary: sanitizeText(opts.outcomeSummary),
    recorded_at: RECORDED_AT,
    steps,
  };
}
