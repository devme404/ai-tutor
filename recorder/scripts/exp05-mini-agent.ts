import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  RECORDED_AT,
  callDeepSeek,
  sanitizeText,
  writeFixture,
  type ChatMessage,
} from '../lib/deepseek.ts';
import type { TraceDocument, TraceStep } from '../lib/types.ts';

const WORK_BASE = path.resolve(import.meta.dirname, '..', 'work', '03-mini-agent');

function setupSandbox(dir: string) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });

  fs.writeFileSync(
    path.join(dir, 'src', 'parser.mjs'),
    `export function parseEnvLines(raw) {
  const result = {};
  for (const line of raw.split('\\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, val] = trimmed.split('=');
    result[key.trim()] = (val ?? '').trim();
  }
  return result;
}
`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(dir, 'src', 'app.mjs'),
    `import { parseEnvLines } from './parser.mjs';

export function loadConfigSummary(raw) {
  const cfg = parseEnvLines(raw);
  return {
    keys: Object.keys(cfg),
    tokenLength: (cfg.API_TOKEN || '').length,
    mode: cfg.MODE || 'dev',
  };
}
`,
    'utf8',
  );

  // Generates 200 lines of noisy diagnostic output before failing on the actual assertion
  fs.writeFileSync(
    path.join(dir, 'test.mjs'),
    `import assert from 'node:assert/strict';
import { parseEnvLines } from './src/parser.mjs';
import { loadConfigSummary } from './src/app.mjs';

for (let i = 1; i <= 200; i++) {
  console.log(\`[DEBUG 2026-12-17T08:50:\${String(i % 60).padStart(2, '0')}Z] subsystem=config-loader worker=\${i} mem_rss=\${42000 + i * 17}KB status=OK trace=0x\${(i * 7919).toString(16)}\`);
}

const parsed = parseEnvLines('MODE=prod\\nAPI_TOKEN=abc123==\\nEMPTY=');
assert.equal(parsed.MODE, 'prod');
assert.equal(parsed.API_TOKEN, 'abc123==', \`Expected API_TOKEN to be 'abc123==' but got '\${parsed.API_TOKEN}'\`);
const summary = loadConfigSummary('MODE=prod\\nAPI_TOKEN=abc123==');
assert.equal(summary.tokenLength, 8);
console.log('ALL TESTS PASSED');
`,
    'utf8',
  );
}

const TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'read_file',
      description: 'Read a UTF-8 file relative to the project root.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string' } },
        required: ['path'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'write_file',
      description: 'Write full content to a file relative to the project root.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          content: { type: 'string' },
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'run_cmd',
      description: 'Execute a shell command inside the project root.',
      parameters: {
        type: 'object',
        properties: { command: { type: 'string' } },
        required: ['command'],
      },
    },
  },
];

function safeResolve(root: string, rel: string): string {
  const resolved = path.resolve(root, rel);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) {
    throw new Error(`Path escape blocked: ${rel}`);
  }
  return resolved;
}

function truncateHeadTail(text: string, maxLines = 25): { text: string; truncatedFrom?: number } {
  const lines = text.split('\n');
  if (lines.length <= maxLines) return { text };
  const head = lines.slice(0, 5);
  const tail = lines.slice(-20);
  const omitted = lines.length - 25;
  return {
    text: [...head, `... [Harness 已截断中间 ${omitted} 行冗余日志，保留关键尾部报错] ...`, ...tail].join('\n'),
    truncatedFrom: text.length,
  };
}

async function runAgentVariant(mode: 'broken' | 'safe'): Promise<TraceDocument> {
  const workDir = path.join(WORK_BASE, mode);
  setupSandbox(workDir);

  const userPrompt =
    mode === 'broken'
      ? '项目测试报错了，请运行 node test.mjs 诊断并修复所有 Bug，注意先不要一次看太多，改完再跑一次 node test.mjs 验证通过。'
      : '项目测试报错了，请运行 node test.mjs 诊断并修复 Bug，最后确认 node test.mjs 输出 ALL TESTS PASSED。';

  const systemPrompt =
    mode === 'broken'
      ? 'You are a minimalist coding agent. Always inspect files step-by-step and verify with run_cmd.'
      : 'You are a coding agent inside a guarded harness. Fix the bug minimally in src/ and verify with node test.mjs.';

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  const steps: TraceStep[] = [];
  let stepIdx = 0;
  let cumTokens = 0;
  let cumCost = 0;

  steps.push({
    step_index: ++stepIdx,
    role: 'user',
    title: '初始任务指令',
    content: userPrompt,
    cumulative_tokens: 0,
    cumulative_cost_usd: 0,
  });

  // broken mode intentionally gives a naive loop without log truncation and hits budget/bloat
  const maxTurns = mode === 'broken' ? 4 : 8;
  let passed = false;

  for (let turn = 1; turn <= maxTurns; turn++) {
    const res = await callDeepSeek({
      model: 'deepseek-flash',
      reasoning_effort: 'low',
      temperature: 0.1,
      tools: TOOLS,
      messages,
    });

    cumTokens += res.normalized_usage.input_tokens + res.normalized_usage.output_tokens;
    cumCost = Number((cumCost + res.normalized_usage.cost_usd).toFixed(6));

    messages.push({
      role: 'assistant',
      content: res.content || null,
      ...(res.tool_calls.length > 0 ? { tool_calls: res.tool_calls } : {}),
    });

    if (res.content || res.tool_calls.length === 0) {
      steps.push({
        step_index: ++stepIdx,
        role: 'assistant',
        title: `第 ${turn} 轮模型决策`,
        content: sanitizeText(res.content || '(直接调用工具)'),
        usage_delta: res.normalized_usage,
        cumulative_tokens: cumTokens,
        cumulative_cost_usd: cumCost,
      });
    }

    if (res.tool_calls.length === 0) {
      break;
    }

    for (let i = 0; i < res.tool_calls.length; i++) {
      const tc = res.tool_calls[i];
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || '{}');
      } catch {
        args = { raw: tc.function.arguments };
      }

      steps.push({
        step_index: ++stepIdx,
        role: 'tool_call',
        title: `调用 ${tc.function.name}`,
        content: sanitizeText(JSON.stringify(args, null, 2)),
        tool_name: tc.function.name,
        tool_args: args,
        ...(!res.content && i === 0 ? { usage_delta: res.normalized_usage } : {}),
        cumulative_tokens: cumTokens,
        cumulative_cost_usd: cumCost,
      });

      let rawOut = '';
      let isErr = false;
      try {
        if (tc.function.name === 'read_file') {
          const fp = safeResolve(workDir, String(args.path ?? ''));
          rawOut = fs.readFileSync(fp, 'utf8');
        } else if (tc.function.name === 'write_file') {
          const fp = safeResolve(workDir, String(args.path ?? ''));
          fs.mkdirSync(path.dirname(fp), { recursive: true });
          fs.writeFileSync(fp, String(args.content ?? ''), 'utf8');
          rawOut = `Wrote ${args.path} (${String(args.content ?? '').length} bytes)`;
        } else if (tc.function.name === 'run_cmd') {
          const cmd = String(args.command ?? '');
          if (mode === 'safe' && !/^node\s+test\.mjs$/.test(cmd.trim())) {
            throw new Error(`Guardrail blocked non-allowlisted command: ${cmd}`);
          }
          rawOut = execSync(cmd, {
            cwd: workDir,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: 8000,
          });
          if (rawOut.includes('ALL TESTS PASSED')) {
            passed = true;
          }
        }
      } catch (err: unknown) {
        isErr = true;
        const e = err as { stdout?: string; stderr?: string; message?: string };
        rawOut = [e.stdout, e.stderr, e.message].filter(Boolean).join('\n');
      }

      let toolMsgOut = rawOut;
      let truncatedFrom: number | undefined;
      if (mode === 'safe' && tc.function.name === 'run_cmd') {
        const trunc = truncateHeadTail(rawOut, 25);
        toolMsgOut = trunc.text;
        truncatedFrom = trunc.truncatedFrom;
      }

      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: toolMsgOut,
      });

      const preview =
        mode === 'broken' && toolMsgOut.length > 2200
          ? toolMsgOut.slice(0, 2200) + `\n... [完整 ${toolMsgOut.length} 字符全部被塞入 messages[]！此处仅前端折叠显示]`
          : toolMsgOut;

      steps.push({
        step_index: ++stepIdx,
        role: 'tool_result',
        title:
          mode === 'safe' && truncatedFrom
            ? `${tc.function.name} 返回 (护栏已截断 ${truncatedFrom} → ${toolMsgOut.length} 字符)`
            : `${tc.function.name} 返回 (${rawOut.length} 字符进入上下文)`,
        content: sanitizeText(preview),
        tool_name: tc.function.name,
        is_error: isErr,
        ...(truncatedFrom ? { truncated_chars: truncatedFrom } : {}),
        cumulative_tokens: cumTokens,
        cumulative_cost_usd: cumCost,
      });
    }

    if (mode === 'safe' && passed) {
      // Let model finish cleanly
    }
  }

  // Final verification check on disk
  let diskPass = false;
  try {
    const verifyOut = execSync('node test.mjs', { cwd: workDir, encoding: 'utf8' });
    diskPass = verifyOut.includes('ALL TESTS PASSED');
  } catch {
    diskPass = false;
  }

  if (mode === 'broken' && !diskPass) {
    steps.push({
      step_index: ++stepIdx,
      role: 'system_note',
      title: '护栏缺失警告：达到轮次上限或上下文被冗余日志撑爆',
      content: `由于没有对 run_cmd 的 200 行调试日志做截断，每次运行测试都会把近 1.5万字符垃圾日志永久追加进 messages[] 历史中重复计费。`,
      is_error: true,
      cumulative_tokens: cumTokens,
      cumulative_cost_usd: cumCost,
    });
  }

  return {
    id: mode === 'broken' ? '03-mini-agent-broken' : '03-mini-agent-safe',
    title:
      mode === 'broken'
        ? '50 行无护栏极简 Agent（200 行日志撑爆上下文）'
        : '60 行加护栏 Agent（日志截断 + 步数上限 + 命令门禁）',
    subtitle:
      mode === 'broken'
        ? '缺少输出截断与步数/命令护栏，导致单次测试日志把每轮输入 Token 拉高数倍'
        : '增加 10 行 Harness 护栏后，保留尾部关键报错并锁定允许命令，低成本干净收敛',
    kind: 'mini-agent',
    model: 'deepseek-flash',
    harness: mode === 'broken' ? 'mini-agent-broken' : 'mini-agent-safe',
    outcome: diskPass ? 'success' : 'failed',
    outcome_summary: diskPass
      ? `第 ${steps.filter((s) => s.usage_delta).length} 轮后测试通过，累计消耗 ${cumTokens} tokens（$${cumCost}）`
      : `测试未通过或达到预算上限，累计消耗 ${cumTokens} tokens（$${cumCost}）`,
    recorded_at: RECORDED_AT,
    steps,
  };
}

async function main() {
  console.log('Running Exp 05: Mini-Agent broken vs safe...');
  const brokenDoc = await runAgentVariant('broken');
  console.log(`  broken -> outcome=${brokenDoc.outcome}, cumTokens=${brokenDoc.steps.at(-1)?.cumulative_tokens}`);
  writeFixture('03-mini-agent-broken.json', brokenDoc);

  const safeDoc = await runAgentVariant('safe');
  console.log(`  safe   -> outcome=${safeDoc.outcome}, cumTokens=${safeDoc.steps.at(-1)?.cumulative_tokens}`);
  writeFixture('03-mini-agent-safe.json', safeDoc);
  console.log('Saved 03-mini-agent-broken.json & 03-mini-agent-safe.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
