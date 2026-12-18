import type { TraceStep } from '../../lib/types.ts';

export interface ParsedSpecJson {
  fn_name: string;
  rules: string[];
  edge_cases: string[];
}

export interface ParsedVerdictJson {
  approved: boolean;
  issues: string[];
}

export interface NormalizedDiffHunk {
  oldText: string;
  newText: string;
}

export interface StepSummary {
  label: string;
  sub?: string;
  tone: 'user' | 'think' | 'cmd' | 'edit' | 'write' | 'read' | 'ok' | 'err' | 'warn' | 'gui';
}

export type StreamTurn =
  | {
      id: string;
      kind: 'user' | 'assistant' | 'gui_frame' | 'system_note';
      step: TraceStep;
    }
  | {
      id: string;
      kind: 'tool';
      call: TraceStep;
      result?: TraceStep;
    }
  | {
      id: string;
      kind: 'standalone_result';
      result: TraceStep;
    };

export type StreamSpeed = '1x' | '2x' | 'instant';

export function tryParseJson(raw: string): Record<string, unknown> | null {
  const t = raw.trim();
  if (!(t.startsWith('{') || t.startsWith('['))) return null;
  const parseObj = (text: string) => {
    const val: unknown = JSON.parse(text);
    return val && typeof val === 'object' && !Array.isArray(val)
      ? (val as Record<string, unknown>)
      : null;
  };
  try {
    return parseObj(t);
  } catch {
    try {
      return parseObj(t.replace(/"\s*，\s*"/g, '", "'));
    } catch {
      return null;
    }
  }
}

export function tryFormatJson(raw: string): string | null {
  const t = raw.trim();
  if (!(t.startsWith('{') || t.startsWith('['))) return null;
  try {
    return JSON.stringify(JSON.parse(t), null, 2);
  } catch {
    return null;
  }
}

export function asSpecJson(obj: Record<string, unknown> | null): ParsedSpecJson | null {
  if (!obj) return null;
  if (typeof obj.fn_name === 'string' && Array.isArray(obj.rules)) {
    return {
      fn_name: obj.fn_name,
      rules: obj.rules.map(String),
      edge_cases: Array.isArray(obj.edge_cases) ? obj.edge_cases.map(String) : [],
    };
  }
  return null;
}

export function asVerdictJson(obj: Record<string, unknown> | null): ParsedVerdictJson | null {
  if (!obj) return null;
  if (typeof obj.approved === 'boolean') {
    return {
      approved: obj.approved,
      issues: Array.isArray(obj.issues) ? obj.issues.map(String) : [],
    };
  }
  return null;
}

export function shortWorkspacePath(p: string): string {
  return p
    .replace(/^\/workspace\/recorder\/work\/[^/]+\/[^/]+\//, '')
    .replace(/^\/workspace\//, '');
}

export function truncateStr(s: string, maxLen: number): string {
  const clean = s.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export function getNormalizedEdits(args?: Record<string, unknown>): NormalizedDiffHunk[] {
  if (!args) return [];
  if (Array.isArray(args.edits)) {
    return args.edits
      .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
      .map((e) => ({
        oldText: String(e.oldText ?? ''),
        newText: String(e.newText ?? ''),
      }));
  }
  if (typeof args.oldString === 'string' || typeof args.newString === 'string') {
    return [
      {
        oldText: String(args.oldString ?? ''),
        newText: String(args.newString ?? ''),
      },
    ];
  }
  return [];
}

export function getStepArgs(step: TraceStep): Record<string, unknown> | undefined {
  if (step.tool_args) return step.tool_args;
  return tryParseJson(step.content) ?? undefined;
}

export function summarizeStep(step: TraceStep): StepSummary {
  if (step.role === 'user') {
    return {
      label: '用户指令',
      sub: truncateStr(step.content, 24),
      tone: 'user',
    };
  }

  if (step.role === 'gui_frame') {
    const parts = step.title.split('：');
    return {
      label: parts[0] || step.title,
      sub: step.click_point?.intended_label ? truncateStr(step.click_point.intended_label, 22) : undefined,
      tone: step.is_error || step.click_point?.hit_target === false ? 'err' : 'gui',
    };
  }

  if (step.role === 'system_note') {
    return {
      label: '护栏提示',
      sub: truncateStr(step.title, 24),
      tone: 'warn',
    };
  }

  if (step.role === 'assistant') {
    const parsedObj = tryParseJson(step.content);
    const spec = asSpecJson(parsedObj);
    if (spec) {
      return {
        label: `输出规格 · ${spec.fn_name}`,
        sub: `${spec.rules.length} 规则 / ${spec.edge_cases.length} 边界`,
        tone: 'think',
      };
    }
    if (step.content.trim().startsWith('[思考摘要]')) {
      const thinkLine = step.content
        .replace(/^\[思考摘要\]\s*/, '')
        .split('\n')
        .find((l) => l.trim().length > 0);
      return {
        label: '模型推理',
        sub: thinkLine ? truncateStr(thinkLine, 26) : undefined,
        tone: 'think',
      };
    }
    return {
      label: step.title.includes('草案') ? truncateStr(step.title, 22) : '模型回复',
      sub: truncateStr(step.content.replace(/```[a-z]*\n?/g, ''), 24),
      tone: 'think',
    };
  }

  if (step.role === 'tool_call') {
    const args = getStepArgs(step);
    const tool = step.tool_name || '';
    if (tool === 'run_cmd' || tool === 'shell' || tool === 'bash') {
      const cmd = String(args?.command ?? step.title);
      return {
        label: `$ ${truncateStr(cmd, 24)}`,
        sub: tool,
        tone: 'cmd',
      };
    }
    if (tool === 'edit') {
      const file = shortWorkspacePath(String(args?.path ?? '文件'));
      const hunks = getNormalizedEdits(args);
      return {
        label: `修改 ${truncateStr(file, 20)}`,
        sub: hunks.length > 1 ? `${hunks.length} 处 Diff` : '局部 Diff',
        tone: 'edit',
      };
    }
    if (tool === 'write_file' || tool === 'write') {
      const file = shortWorkspacePath(String(args?.path ?? '文件'));
      const lines = String(args?.content ?? '').split('\n').length;
      return {
        label: `写入 ${truncateStr(file, 20)}`,
        sub: `${lines} 行`,
        tone: 'write',
      };
    }
    if (tool === 'read_file' || tool === 'read') {
      const file = shortWorkspacePath(String(args?.path ?? '文件'));
      return {
        label: `读取 ${truncateStr(file, 20)}`,
        sub: tool,
        tone: 'read',
      };
    }
    if (tool === 'glob') {
      return {
        label: `检索 ${String(args?.pattern ?? '**/*')}`,
        sub: 'glob',
        tone: 'read',
      };
    }
    return {
      label: step.title,
      sub: tool || undefined,
      tone: 'cmd',
    };
  }

  // tool_result
  const verdict = asVerdictJson(tryParseJson(step.content));
  if (verdict) {
    return {
      label: verdict.approved ? '校验通过' : '校验打回',
      sub: verdict.approved ? 'approved=true' : `${verdict.issues.length} 项问题`,
      tone: verdict.approved ? 'ok' : 'err',
    };
  }
  if (step.truncated_chars) {
    return {
      label: '护栏截断输出',
      sub: `${step.truncated_chars.toLocaleString()} → ${step.content.length} 字符`,
      tone: 'ok',
    };
  }
  if (step.content.includes('Guardrail blocked')) {
    return {
      label: '命令门禁拦截',
      sub: '非白名单命令已阻断',
      tone: 'warn',
    };
  }
  if (step.is_error) {
    return {
      label: `${step.tool_name || '工具'} 报错`,
      sub: truncateStr(step.content, 24),
      tone: 'err',
    };
  }
  return {
    label: `${step.tool_name || '工具'} 返回`,
    sub: `${step.content.split('\n').length} 行输出`,
    tone: 'ok',
  };
}

export function findPairedCallStep(steps: TraceStep[], current: TraceStep): TraceStep | null {
  if (current.role !== 'tool_result') return null;
  const curIdx = steps.findIndex((s) => s.step_index === current.step_index);
  if (curIdx <= 0) return null;
  for (let i = curIdx - 1; i >= Math.max(0, curIdx - 4); i -= 1) {
    const cand = steps[i];
    if (cand.role === 'tool_call') {
      if (!current.tool_name || !cand.tool_name || cand.tool_name === current.tool_name) {
        return cand;
      }
    }
  }
  return null;
}

export function buildStreamTurns(steps: TraceStep[], maxVisible: number): StreamTurn[] {
  const turns: StreamTurn[] = [];
  const pendingCalls = new Map<string, Array<{ turnIndex: number }>>();

  for (const step of steps.slice(0, maxVisible)) {
    if (step.role === 'tool_call') {
      const key = step.tool_name || '__any__';
      const turnIndex = turns.length;
      turns.push({ id: `turn-call-${step.step_index}`, kind: 'tool', call: step });
      const queue = pendingCalls.get(key) ?? [];
      queue.push({ turnIndex });
      pendingCalls.set(key, queue);
    } else if (step.role === 'tool_result') {
      const exactKey = step.tool_name || '__any__';
      let queue = pendingCalls.get(exactKey);
      if (!queue || queue.length === 0) {
        for (const q of pendingCalls.values()) {
          if (q.length > 0) {
            queue = q;
            break;
          }
        }
      }
      const match = queue?.shift();
      if (match) {
        const target = turns[match.turnIndex];
        if (target && target.kind === 'tool') {
          target.result = step;
          continue;
        }
      }
      turns.push({
        id: `turn-res-${step.step_index}`,
        kind: 'standalone_result',
        result: step,
      });
    } else {
      turns.push({
        id: `turn-${step.step_index}`,
        kind: step.role,
        step,
      });
    }
  }
  return turns;
}
