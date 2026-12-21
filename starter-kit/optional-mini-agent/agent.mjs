/**
 * 选做加餐：带 3 项工程护栏的极简 Coding Agent（零外部依赖，Node 22+ 原生运行）
 * 用法：
 *   $env:DEEPSEEK_API_KEY="sk-..."
 *   node agent.mjs "运行 node --test 修复当前目录 Bug"
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';

const API_KEY = process.env.DEEPSEEK_API_KEY;
if (!API_KEY) throw new Error('请先设置环境变量 DEEPSEEK_API_KEY');
const WORK_DIR = process.cwd();
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

const TOOLS = [
  { type: 'function', function: { name: 'read_file', description: 'Read UTF-8 file', parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } } },
  { type: 'function', function: { name: 'write_file', description: 'Write UTF-8 file', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } } },
  { type: 'function', function: { name: 'run_cmd', description: 'Run shell command in cwd', parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } } },
];

// 护栏 1：路径锁定在当前工作目录，防止越界读写
const safePath = (p) => {
  const full = path.resolve(WORK_DIR, p);
  if (!full.startsWith(WORK_DIR + path.sep) && full !== WORK_DIR) throw new Error('禁止越界访问');
  return full;
};

// 护栏 2：长输出头尾截断，防止大文件或 200 行垃圾日志撑爆上下文
const truncateLog = (s, maxLines = 25, head = 5, tail = 20) => {
  const text = String(s ?? '');
  const lines = text.split('\n');
  return lines.length <= maxLines
    ? text
    : [...lines.slice(0, head), `... [截断 ${lines.length - (head + tail)} 行] ...`, ...lines.slice(-tail)].join('\n');
};

const toText = (val) => (Buffer.isBuffer(val) ? val.toString('utf8') : String(val ?? ''));

async function runTool(name, args) {
  if (name === 'read_file') {
    return truncateLog(fs.readFileSync(safePath(args.path), 'utf8'), 120, 40, 80);
  }
  if (name === 'write_file') {
    const full = safePath(args.path);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, args.content, 'utf8');
    return `Wrote ${args.path}`;
  }
  if (name === 'run_cmd') {
    // 护栏 3：高风险命令人工确认门禁
    const ans = await rl.question(`\n[权限确认] 允许执行命令 "${args.command}"? [y/N] `);
    if (ans.trim().toLowerCase() !== 'y') return 'User denied command execution.';
    try {
      const output = execSync(args.command, { cwd: WORK_DIR, encoding: 'utf8', timeout: 10000 });
      return truncateLog(output, 25, 5, 20);
    } catch (err) {
      const stdout = toText(err.stdout);
      const stderr = toText(err.stderr);
      return truncateLog(`EXIT ${err.status ?? 1}\n${stdout}\n${stderr}`.trim(), 25, 5, 20);
    }
  }
  return 'Unknown tool';
}

const messages = [
  { role: 'system', content: 'You are a concise coding agent. Inspect minimally and run tests to verify.' },
  { role: 'user', content: process.argv.slice(2).join(' ') || '列出当前目录主要文件并说明测试命令' },
];

for (let step = 1; step <= 8; step++) {
  const resp = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify({ model: 'deepseek-flash', reasoning_effort: 'low', messages, tools: TOOLS }),
  }).then((r) => r.json());

  const msg = resp.choices?.[0]?.message;
  if (!msg) throw new Error(JSON.stringify(resp));
  messages.push(msg);
  if (msg.content) console.log(`\n[Step ${step}] ${msg.content}`);
  if (!msg.tool_calls?.length) break;

  for (const tc of msg.tool_calls) {
    const args = JSON.parse(tc.function.arguments || '{}');
    let out;
    try { out = await runTool(tc.function.name, args); } catch (e) { out = `ERROR: ${e.message}`; }
    messages.push({ role: 'tool', tool_call_id: tc.id, content: out });
  }
}
rl.close();
