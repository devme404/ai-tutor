import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadApiKey, writeFixture } from '../lib/deepseek.ts';
import { normalizePiSessionDir } from '../normalize-trace.ts';

const BUILD_BASE = path.resolve(import.meta.dirname, '..', 'work', '04-build');

function initEmptyRepo(dir: string) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'notes'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'notes', '01-cache.md'),
    `# Prompt Cache Notes\ntags: #llm #cache #perf\n\nPrefix matching skips prefill when static docs are placed before dynamic questions.\n`,
    'utf8',
  );
  fs.writeFileSync(
    path.join(dir, 'notes', '02-agent.md'),
    `# Agent Loop Notes\ntags: #agent #harness\n\nAn agent is a while loop calling tools and appending results to messages[].\n`,
    'utf8',
  );
  fs.writeFileSync(
    path.join(dir, 'notes', '03-eval.md'),
    `# Eval Notes\ntags: #eval #llm\n\nAlways build a ground-truth eval dataset instead of guessing prompt quality.\n`,
    'utf8',
  );
  execSync(
    'git init -q && git add -A && git -c commit.gpgsign=false commit -qm "init notes sample"',
    { cwd: dir },
  );
}

function runPiTurn(
  cwd: string,
  sessionDir: string,
  prompt: string,
  isContinue: boolean,
  apiKey: string,
): string {
  const args = [
    '--model',
    'deepseek/deepseek-flash',
    '--mode',
    'json',
    '--print',
    '--no-context-files',
    '--no-skills',
    '--no-extensions',
    '--no-mcp',
    '--thinking',
    'low',
    '--session-dir',
    sessionDir,
  ];
  if (isContinue) args.push('--continue');
  args.push(prompt);

  const res = spawnSync('/home/devme/.local/bin/pi', args, {
    cwd,
    env: { ...process.env, DEEPSEEK_API_KEY: apiKey },
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
    timeout: 300000,
  });
  return res.stdout || '';
}

function inspectTurnCounts(label: string, outputs: string[]) {
  const counts = outputs.map((o) => {
    const lines = o.split('\n').filter((l) => l.trim().startsWith('{'));
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const ev = JSON.parse(lines[i]);
        if (ev.type === 'agent_end' && Array.isArray(ev.messages)) {
          return ev.messages.length;
        }
      } catch {
        // ignore
      }
    }
    return 0;
  });
  console.log(`    ${label} agent_end message counts per turn:`, counts);
}

async function runVibeDisaster(apiKey: string, fromExisting = false) {
  console.log('  1/2 Recording Vibe Coding disaster (3-turn vague prompts, same CLI topic)...');
  const dir = path.join(BUILD_BASE, 'vibe-disaster');
  const sessDir = path.join(BUILD_BASE, 'sess-vibe');
  if (!fromExisting) {
    fs.rmSync(sessDir, { recursive: true, force: true });
    fs.mkdirSync(sessDir, { recursive: true });
    initEmptyRepo(dir);
  }

  const turnOutputs: string[] = [];

  const p1 =
    '帮我写一个好用的本地 Markdown 笔记关键词检索与 Tag 统计工具（针对 notes/ 目录），要支持关键词搜索、Tag 统计、高亮展示和交互列表，功能尽量全一点一次给我写好！';
  if (!fromExisting) {
    turnOutputs.push(runPiTurn(dir, sessDir, p1, false, apiKey));

    const p2 =
      '刚才写的不太顺手，关键词大小写和连字符匹配好像不太对，而且我还想加按 Tag 过滤、排序和 JSON 导出，顺便把边界报错也处理好，别让我自己配置。';
    turnOutputs.push(runPiTurn(dir, sessDir, p2, true, apiKey));

    const p3 =
      '还是有点问题，嵌套目录和重复 #tag 的统计口径感觉怪怪的，快修好！顺便补一份详细 README 说明和演示样例，确保能直接跑。';
    turnOutputs.push(runPiTurn(dir, sessDir, p3, true, apiKey));

    inspectTurnCounts('vibe-disaster', turnOutputs);
  }

  const doc = normalizePiSessionDir(sessDir, {
    id: '04-vibe-disaster',
    title: '反面实战：一句话许愿 + 3 轮模糊拉扯（全周期实录）',
    subtitle: '同题未写 SPEC、未限定“不做什么”也无 upfront 单测，连续 3 轮模糊催促导致反复返工与上下文膨胀',
    kind: 'vibe-vs-spec',
    model: 'deepseek-flash',
    harness: 'pi-v1.10.0',
    userPrompt: p1,
    // NOTE: outcome: 'failed' reflects unbounded scope creep across 3 vague turns without automated verification,
    // not an identical-deliverable apples-to-apples benchmark against SPEC v0.
    outcome: 'failed',
    outcomeSummary: '3 轮模糊拉扯从头至尾消耗大量 Token 并反复修改接口，缺少明确边界与自动化验收',
  });

  // Inject interactive checkpoint at the 2nd or 3rd user turn
  const userTurns = doc.steps.filter((s) => s.role === 'user');
  const targetStep = userTurns[1] ?? doc.steps.find((s, idx) => idx >= 3 && s.role === 'user') ?? doc.steps[Math.min(3, doc.steps.length - 1)];
  if (targetStep) {
    targetStep.checkpoint = {
      question:
        '此时你已经和 Agent 来回拉扯数轮，需求越加越多、代码不断返工。下一步最工程化的选择是什么？',
      options: [
        '继续在当前会话贴糊涂追问，催它“再顺便把几个功能加上并修好”',
        '立刻 git checkout / 重置，沉淀半页纸 SPEC.md 后新开会话从最小 v0 切片做起',
        '让它再安装 3 个第三方库把工具重写一遍',
      ],
      recommended_index: 1,
      explanation:
        '上下文里已经堆满前后矛盾的尝试与未验证修改，继续追问只会稀释注意力。此时应果断止损：回滚干净目录、写清 SPEC.md 与验收命令，开新会话重来。',
    };
  }

  writeFixture('04-vibe-disaster.json', doc);
  console.log(
    `    vibe-disaster -> steps=${doc.steps.length}, cumTokens=${doc.steps.at(-1)?.cumulative_tokens}, cost=$${doc.steps.at(-1)?.cumulative_cost_usd}`,
  );
}

async function runSpecSuccess(apiKey: string, fromExisting = false) {
  console.log('  2/2 Recording Spec-first + v0 + AGENTS.md full-cycle success...');
  const dir = path.join(BUILD_BASE, 'spec-success');
  const sessDir = path.join(BUILD_BASE, 'sess-spec');
  const p1 =
    '请先阅读 SPEC.md，严格按里面的最小 v0 范围实现 search.mjs 和 test.mjs（扫描 notes/ 下的 .md 文件），跑通 `node --test test.mjs` 后停止。';

  if (!fromExisting) {
    fs.rmSync(sessDir, { recursive: true, force: true });
    fs.mkdirSync(sessDir, { recursive: true });
    initEmptyRepo(dir);

    const specText = `# SPEC: Markdown 笔记检索与 Tag 统计 CLI (v0)
## 目标
使用纯 Node.js 22+（零外部 npm 依赖）实现单文件 CLI \`search.mjs\`：
- 输入：目录路径 + 可选 \`--query <关键词>\` 或 \`--tags\`
- 输出：清晰终端摘要（匹配文件名、行号、及各 \`#tag\` 去重出现次数）
## 不做什么
- 本阶段不做 Web UI、不做数据库、不安装第三方库。
## 验收标准
- 提供 \`test.mjs\`（使用 \`node:test\`）覆盖关键词大小写不敏感匹配与 \`#tag\` 去重统计，\`node --test test.mjs\` 全部通过。
`;
    fs.writeFileSync(path.join(dir, 'SPEC.md'), specText, 'utf8');
    execSync('git add SPEC.md && git -c commit.gpgsign=false commit -qm "add SPEC.md"', {
      cwd: dir,
    });

    const turnOutputs: string[] = [];
    turnOutputs.push(runPiTurn(dir, sessDir, p1, false, apiKey));
    try {
      execSync(
        'git add -A && git -c commit.gpgsign=false commit -qm "feat: v0 search.mjs + test.mjs pass"',
        { cwd: dir },
      );
    } catch {
      // ignore if nothing staged
    }

    const agentsMd = `# AGENTS.md
- 本项目使用纯 ESM (.mjs) 与 Node 原生模块，禁止执行 npm install 引入外部依赖。
- 所有命令行脚本必须支持 \`--json\` 参数输出合法 JSON 到 stdout。
- 每次修改后必须运行 \`node --test test.mjs\` 确认全部用例通过。
`;
    fs.writeFileSync(path.join(dir, 'AGENTS.md'), agentsMd, 'utf8');
    execSync(
      'git add AGENTS.md && git -c commit.gpgsign=false commit -qm "docs: add 15-line AGENTS.md"',
      { cwd: dir },
    );

    const p2 =
      '我刚在根目录补充了 AGENTS.md。请阅读它，为 search.mjs 增加 `--json` 输出支持并补充对应单测，运行 `node --test test.mjs` 全部通过后总结。';
    turnOutputs.push(runPiTurn(dir, sessDir, p2, true, apiKey));

    inspectTurnCounts('spec-success', turnOutputs);
  }

  let testsPass = false;
  try {
    execSync('node --test test.mjs', { cwd: dir, stdio: 'pipe' });
    testsPass = true;
  } catch {
    testsPass = false;
  }

  const doc = normalizePiSessionDir(sessDir, {
    id: '04-spec-success',
    title: '正面实战：SPEC 先行 + v0 切片 + AGENTS.md（全周期实录）',
    subtitle: '含第 1 轮从零实现 v0 与第 2 轮增量支持 --json 的完整两轮消耗，先定边界与单测再编码',
    kind: 'vibe-vs-spec',
    model: 'deepseek-flash',
    harness: 'pi-v1.10.0',
    userPrompt: p1,
    outcome: testsPass ? 'success' : 'failed',
    outcomeSummary: testsPass
      ? '全周期（v0 + --json 增量）干净收口，全部用例通过 node --test 自动验收'
      : '执行完成，请检查 test.mjs 状态',
  });

  writeFixture('04-spec-success.json', doc);
  console.log(
    `    spec-success -> outcome=${doc.outcome}, steps=${doc.steps.length}, cumTokens=${doc.steps.at(-1)?.cumulative_tokens}, cost=$${doc.steps.at(-1)?.cumulative_cost_usd}`,
  );
}

async function main() {
  const fromExisting = process.argv.includes('--from-session');
  console.log(`Running Exp 07: Unbounded Vibe Creep vs Scoped Spec v0 (${fromExisting ? 'from existing session' : 'live'})...`);
  const apiKey = fromExisting ? '' : loadApiKey();
  await runVibeDisaster(apiKey, fromExisting);
  await runSpecSuccess(apiKey, fromExisting);
  console.log('Saved 04-vibe-disaster.json & 04-spec-success.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
