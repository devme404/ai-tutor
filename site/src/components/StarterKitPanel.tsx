import { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Code2,
  Download,
  FileText,
  FolderGit2,
  ListTodo,
  Terminal,
} from 'lucide-react';
import { CodeBlock } from './CodeBlock.tsx';

export type StarterTabId =
  | 'commands'
  | 'spec'
  | 'agents'
  | 'verify'
  | 'agent'
  | 'projects';

const TABS: Array<{
  id: StarterTabId;
  label: string;
  filename: string;
  icon: typeof Terminal;
  lang: string;
  code: string;
}> = [
  {
    id: 'commands',
    label: '启动命令 (Pi / OpenCode)',
    filename: 'setup-commands.ps1',
    icon: Terminal,
    lang: 'powershell',
    code: `# 1. 确认基础环境（Windows Terminal 内运行）
node -v
git --version

# 2A. 方案 A（推荐极简内核 · Pi）
npm install -g @earendil-works/pi-coding-agent
$env:DEEPSEEK_API_KEY="把发给你的 sk-xxx 填在这里"
pi --model deepseek/deepseek-flash

# 2B. 方案 B（全功能套件 · OpenCode，与方案 A 二选一）
# npm install -g opencode-ai
# $env:DEEPSEEK_API_KEY="把发给你的 sk-xxx 填在这里"
# opencode -m deepseek/deepseek-flash

# --- 若 PowerShell 报「禁止运行脚本」请先执行一次 ---
# Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
# 验证 Key 是否生效（注意别在截图里露出真密钥）: echo $env:DEEPSEEK_API_KEY

# --- macOS / Linux / Git Bash 可将 $env 替换为 ---
# export DEEPSEEK_API_KEY="把发给你的 sk-xxx 填在这里"
# test -n "$DEEPSEEK_API_KEY" && echo OK`,
  },
  {
    id: 'spec',
    label: 'SPEC.template.md',
    filename: 'SPEC.template.md',
    icon: FileText,
    lang: 'markdown',
    code: `# SPEC：<一句话项目名称>（v0 最小切片）

## 1. 我要解决什么问题
- 用 2～3 句话说清楚输入、处理逻辑和最终输出形式。

## 2. 技术栈与约束
- 语言/运行时：Node.js 22+（纯 ESM / 原生 \`node:test\`）
- 外部依赖：零第三方依赖（或仅明确列出必需的 1～2 个包）

## 3. 本阶段明确「不做什么」（防止 Agent 过度发挥）
- 不做用户登录 / 数据库持久化 / 复杂暗黑主题切换 / 多人协作。

## 4. 客观验收标准（先定验收再写代码）
1. 运行 \`node --test\` 至少 3 个核心测试用例全部通过。
2. （如有 Web UI）运行 \`node verify-ui.mjs http://127.0.0.1:PORT\` 返回 \`0\` 控制台报错并保存验收截图。`,
  },
  {
    id: 'agents',
    label: 'AGENTS.md（15行范例）',
    filename: 'AGENTS.md',
    icon: FolderGit2,
    lang: 'markdown',
    code: `# AGENTS.md（15 行可执行工程规范范例）

## 运行环境与依赖
- Windows + Node.js 22+（纯 ESM \`.mjs\` 或 TypeScript），优先使用 Node 原生模块与 \`node:test\`。
- 禁止未经明确许可执行 \`npm install\` 引入重型第三方依赖，防止 Slopsquatting 幻觉包。

## 安全红线
- 严禁读取、打印或提交 \`.env\` 及任何 \`sk-\` 开头的密钥字符串。
- 所有文件读写与命令执行必须限定在当前项目目录内，禁止擅自删除项目外文件。

## 协作与验收节拍
- 面对跨文件修改时，先用简短计划列出要改的文件与验收方式，确认后再动手。
- 每次修改逻辑后，必须运行 \`node --test\` 确认全部通过再汇报完成；禁止通过删改断言凑绿灯。
- 若包含前端界面，修改后运行构建检查，并配合 \`verify-ui.mjs\` 确认控制台 0 \`pageerror\` / \`console.error\`。
- 保持最小改动范围：只改当前需求相关文件，不顺手重构无关代码或风格。`,
  },
  {
    id: 'verify',
    label: 'verify-ui.mjs',
    filename: 'verify-ui.mjs',
    icon: Code2,
    lang: 'javascript',
    code: `/**
 * EP 06 前端零下载 UI 验收脚本（复用 Windows 系统自带 Edge：channel: 'msedge'）
 *
 * 用法（仅需安装 playwright-core 驱动包，无需下载 200MB 浏览器二进制）：
 *   PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-save playwright-core
 *   node verify-ui.mjs http://127.0.0.1:5173 ./verify.png
 */
import process from 'node:process';

const targetUrl = process.argv[2] || 'http://127.0.0.1:5173';
const outShot = process.argv[3] || './verify-ui.png';

async function main() {
  let chromium;
  try {
    ({ chromium } = await import('playwright-core'));
  } catch {
    console.error(
      '未检测到 playwright-core。请先运行（不下载浏览器二进制）：\\n' +
        '  PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-save playwright-core',
    );
    process.exit(1);
  }

  const launchOpts =
    process.platform === 'win32'
      ? { channel: 'msedge', headless: true }
      : { executablePath: '/usr/bin/chromium', headless: true };

  const browser = await chromium.launch(launchOpts);
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const errors = [];
  page.on('pageerror', (err) => errors.push(\`pageerror: \${err.message}\`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(\`console.error: \${msg.text()}\`);
  });

  await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 20000 });
  await page.screenshot({ path: outShot, fullPage: true });
  const title = await page.title();
  await browser.close();

  console.log(\`Title: \${title}\`);
  console.log(\`Screenshot saved: \${outShot}\`);
  if (errors.length > 0) {
    console.error(\`FAIL: Found \${errors.length} browser error(s):\`);
    for (const e of errors) console.error(' -', e);
    process.exit(1);
  }
  console.log('PASS: 0 console/page errors.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});`,
  },
  {
    id: 'agent',
    label: 'agent.mjs (选做)',
    filename: 'agent.mjs',
    icon: Bot,
    lang: 'javascript',
    code: `/**
 * 选做加餐：带 3 项工程护栏的极简 Coding Agent（零外部依赖，Node 22+ 原生运行）
 * 用法：
 *   $env:DEEPSEEK_API_KEY="sk-你的密钥"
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
  const lines = text.split('\\n');
  return lines.length <= maxLines
    ? text
    : [...lines.slice(0, head), \`... [截断 \${lines.length - (head + tail)} 行] ...\`, ...lines.slice(-tail)].join('\\n');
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
    return \`Wrote \${args.path}\`;
  }
  if (name === 'run_cmd') {
    // 护栏 3：高风险命令人工确认门禁
    const ans = await rl.question(\`\\n[权限确认] 允许执行命令 "\${args.command}"? [y/N] \`);
    if (ans.trim().toLowerCase() !== 'y') return 'User denied command execution.';
    try {
      const output = execSync(args.command, { cwd: WORK_DIR, encoding: 'utf8', timeout: 10000 });
      return truncateLog(output, 25, 5, 20);
    } catch (err) {
      const stdout = toText(err.stdout);
      const stderr = toText(err.stderr);
      return truncateLog(\`EXIT \${err.status ?? 1}\\n\${stdout}\\n\${stderr}\`.trim(), 25, 5, 20);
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
    headers: { 'Content-Type': 'application/json', Authorization: \`Bearer \${API_KEY}\` },
    body: JSON.stringify({ model: 'deepseek-flash', reasoning_effort: 'low', messages, tools: TOOLS }),
  }).then((r) => r.json());

  const msg = resp.choices?.[0]?.message;
  if (!msg) throw new Error(JSON.stringify(resp));
  messages.push(msg);
  if (msg.content) console.log(\`\\n[Step \${step}] \${msg.content}\`);
  if (!msg.tool_calls?.length) break;

  for (const tc of msg.tool_calls) {
    const args = JSON.parse(tc.function.arguments || '{}');
    let out;
    try { out = await runTool(tc.function.name, args); } catch (e) { out = \`ERROR: \${e.message}\`; }
    messages.push({ role: 'tool', tool_call_id: tc.id, content: out });
  }
}
rl.close();`,
  },
  {
    id: 'projects',
    label: '3 个实战选题',
    filename: 'projects-briefs.md',
    icon: ListTodo,
    lang: 'markdown',
    code: `# 备选题目 1：本地课程表与 DDL 冲突检查器
- 核心场景：读入本地 JSON/CSV 课程表与作业 DDL 列表，输出本周每日日程、空余整块学习时间，标红“时间重叠课程”或“48 小时内到期且未完成 DDL”。
- 建议最小 v0：纯 Node CLI（支持 \`--week 12\`、\`--json\`），内置示例 \`schedule.json\`，测试覆盖时间重叠检测与跨天排序。

---

# 备选题目 2：本地 Markdown 笔记检索与 Tag 统计器
- 核心场景：扫描指定文件夹下所有 \`.md\` 文件，提取 \`#tag\` 标签频次，支持按关键词（大小写不敏感）+ 标签组合过滤并输出匹配行号与上下文片段。
- 建议最小 v0：单文件 CLI \`search.mjs\` + \`node:test\` 单测，支持 \`--query\` / \`--tag\` / \`--json\`，不建数据库。

---

# 备选题目 3：AI API 账单日志解析与缓存省钱计算器
- 核心场景：读取 JSONL 调用日志（含 \`model\`、\`input_tokens\`、\`cached_tokens\`、\`output_tokens\`），按单价表汇总总费用、缓存命中率，对比无缓存差额。
- 建议最小 v0：纯 Node CLI，输出 Markdown 表格或 JSON 报告，重点测试跨厂商字段（\`cached_tokens\` vs \`prompt_cache_hit_tokens\`）归一化。`,
  },
];

interface StarterKitPanelProps {
  initialTabId?: StarterTabId;
}

export function StarterKitPanel({ initialTabId = 'commands' }: StarterKitPanelProps = {}) {
  const [tabId, setTabId] = useState<StarterTabId>(initialTabId);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    setTabId(initialTabId);
  }, [initialTabId]);

  const active = TABS.find((t) => t.id === tabId) ?? TABS[0];

  const handleDownload = () => {
    const blob = new Blob([active.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = active.filename;
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1600);
  };

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const isSel = t.id === active.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTabId(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  isSel
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
            downloaded
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
              : 'border-stone-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
          }`}
        >
          {downloaded ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
          {downloaded ? `已下载 ${active.filename}` : `下载 ${active.filename}`}
        </button>
      </div>

      <div className="p-4">
        <CodeBlock code={active.code} language={active.lang} />
      </div>
    </div>
  );
}
