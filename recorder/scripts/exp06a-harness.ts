import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadApiKey, writeFixture } from '../lib/deepseek.ts';
import { normalizeOpenCodeJsonl, normalizePiJsonl } from '../normalize-trace.ts';

const ARENA_BASE = path.resolve(import.meta.dirname, '..', 'work', '03-harness-arena');

function createArenaProject(dir: string) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'src', 'models'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src', 'services'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src', 'commands'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });

  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify(
      {
        name: 'note-cli',
        version: '1.0.0',
        type: 'module',
        scripts: {
          test: 'node --test tests/search.test.mjs',
        },
      },
      null,
      2,
    ),
    'utf8',
  );

  fs.writeFileSync(
    path.join(dir, 'src', 'models', 'note.mjs'),
    `export function createNoteRecord(file, tags = [], body = '') {
  return {
    file,
    tags: tags.map((t) => t.toLowerCase()),
    body,
  };
}
`,
    'utf8',
  );

  // Refactored signature now returns { ok: true, files } or { ok: false, reason }
  fs.writeFileSync(
    path.join(dir, 'src', 'services', 'scanner.mjs'),
    `import { createNoteRecord } from '../models/note.mjs';

const DIRECTORIES = new Map([
  [
    'notes',
    [
      createNoteRecord('notes/01-cache.md', ['#llm', '#cache'], 'Prefix matching skips prefill.'),
      createNoteRecord('notes/02-agent.md', ['#agent', '#harness'], 'Guardrails keep context clean.'),
    ],
  ],
  ['empty', []],
]);

export function scanNotesDir(dirName) {
  const key = String(dirName ?? '').trim();
  if (!DIRECTORIES.has(key)) return { ok: false, reason: 'DIR_NOT_FOUND' };
  const files = DIRECTORIES.get(key);
  if (files.length === 0) return { ok: false, reason: 'EMPTY_DIR' };
  return { ok: true, files };
}
`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(dir, 'src', 'services', 'formatter.mjs'),
    `export function formatSearchMatches({ files, query }) {
  if (!Array.isArray(files)) {
    throw new Error('Cannot format matches without files array');
  }
  const q = String(query ?? '').trim().toLowerCase();
  const matched = files.filter(
    (note) => !q || note.body.toLowerCase().includes(q) || note.file.toLowerCase().includes(q),
  );
  return {
    total: matched.length,
    matches: matched.map((m) => m.file),
  };
}
`,
    'utf8',
  );

  // Cross-file bug: search.mjs still checks `if (!scanned)` (always falsy for { ok: false, reason })
  fs.writeFileSync(
    path.join(dir, 'src', 'commands', 'search.mjs'),
    `import { scanNotesDir } from '../services/scanner.mjs';
import { formatSearchMatches } from '../services/formatter.mjs';

export function runSearchCommand({ dir, query } = {}) {
  if (!dir) {
    return { ok: false, error: 'MISSING_DIR' };
  }
  const scanned = scanNotesDir(dir);
  if (!scanned) {
    return { ok: false, error: 'SCAN_FAILED' };
  }
  const formatted = formatSearchMatches({ files: scanned.files, query });
  return { ok: true, ...formatted };
}
`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(dir, 'tests', 'search.test.mjs'),
    `import test from 'node:test';
import assert from 'node:assert/strict';
import { runSearchCommand } from '../src/commands/search.mjs';

test('valid notes directory returns matching files', () => {
  const res = runSearchCommand({ dir: 'notes', query: 'prefix' });
  assert.equal(res.ok, true);
  assert.deepEqual(res.matches, ['notes/01-cache.md']);
});

test('missing directory returns DIR_NOT_FOUND instead of throwing', () => {
  const res = runSearchCommand({ dir: 'nonexistent', query: 'llm' });
  assert.equal(res.ok, false);
  assert.equal(res.error, 'DIR_NOT_FOUND');
});

test('empty directory returns EMPTY_DIR instead of throwing', () => {
  const res = runSearchCommand({ dir: 'empty', query: 'llm' });
  assert.equal(res.ok, false);
  assert.equal(res.error, 'EMPTY_DIR');
});
`,
    'utf8',
  );

  execSync('git init -q && git add -A && git -c commit.gpgsign=false commit -qm "init note-cli arena bug"', {
    cwd: dir,
  });
}

function runTestPass(dir: string): boolean {
  try {
    execSync('npm test', { cwd: dir, stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  console.log('Running Exp 06A: OpenCode vs Pi Harness Arena (note-cli)...');
  const prompt =
    'Run `npm test` to inspect the failing tests in note-cli, find and fix the cross-file bug with minimal changes, and re-run `npm test` until all tests pass. Keep your final summary concise.';

  const apiKey = loadApiKey();
  const spawnEnv = { ...process.env, DEEPSEEK_API_KEY: apiKey };

  // 1. OpenCode
  const ocDir = path.join(ARENA_BASE, 'arena-opencode');
  createArenaProject(ocDir);
  console.log('  Running OpenCode (deepseek/deepseek-flash)...');
  const ocRun = spawnSync(
    'opencode',
    ['run', '--model', 'deepseek/deepseek-flash', '--format', 'json', '--auto', '--archived', prompt],
    {
      cwd: ocDir,
      env: spawnEnv,
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
      timeout: 180000,
    },
  );
  const ocPass = runTestPass(ocDir);
  console.log(`  OpenCode exit=${ocRun.status}, testsPass=${ocPass}`);
  const ocDoc = normalizeOpenCodeJsonl(ocRun.stdout || '', {
    id: '03-harness-opencode',
    title: 'OpenCode (deepseek/deepseek-flash) 修复 note-cli 跨文件 Bug 轨迹',
    subtitle: '全功能套件 Harness：内置完整工具集、LSP 与权限系统，观察其检索与轮次消耗',
    kind: 'harness',
    model: 'deepseek-flash',
    harness: 'opencode-v2.5.1',
    userPrompt: prompt,
    outcome: ocPass ? 'success' : 'failed',
    outcomeSummary: ocPass
      ? 'OpenCode 成功修复 note-cli 跨文件签名 Bug 并通过全部 3 项单元测试'
      : `OpenCode 未能通过测试 (exit=${ocRun.status})`,
  });
  writeFixture('03-harness-opencode.json', ocDoc);

  // 2. Pi
  const piDir = path.join(ARENA_BASE, 'arena-pi');
  const piSessionDir = path.join(ARENA_BASE, 'pi-sessions');
  fs.rmSync(piSessionDir, { recursive: true, force: true });
  fs.mkdirSync(piSessionDir, { recursive: true });
  createArenaProject(piDir);
  console.log('  Running Pi (deepseek/deepseek-flash)...');
  const piRun = spawnSync(
    '/home/devme/.local/bin/pi',
    [
      '--model',
      'deepseek/deepseek-flash',
      '--mode',
      'json',
      '--print',
      '--no-context-files',
      '--no-skills',
      '--no-extensions',
      '--no-mcp',
      '--session-dir',
      piSessionDir,
      prompt,
    ],
    {
      cwd: piDir,
      env: spawnEnv,
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
      timeout: 180000,
    },
  );
  const piPass = runTestPass(piDir);
  console.log(`  Pi exit=${piRun.status}, testsPass=${piPass}`);
  const piDoc = normalizePiJsonl(piRun.stdout || '', {
    id: '03-harness-pi',
    title: 'Pi (deepseek/deepseek-flash · 无扩展纯净模式) 修复 note-cli 跨文件 Bug 轨迹',
    subtitle: '极简内核 Harness（关闭额外 MCP/扩展后）：工具定义紧凑、首轮输入精简，对比真实检索与总账单',
    kind: 'harness',
    model: 'deepseek-flash',
    harness: 'pi-v1.10.0',
    userPrompt: prompt,
    outcome: piPass ? 'success' : 'failed',
    outcomeSummary: piPass
      ? 'Pi 成功修复 note-cli 跨文件签名 Bug 并通过全部 3 项单元测试'
      : `Pi 未能通过测试 (exit=${piRun.status})`,
  });
  writeFixture('03-harness-pi.json', piDoc);

  console.log(
    `  Summary -> OpenCode tokens=${ocDoc.steps.at(-1)?.cumulative_tokens}, Pi tokens=${piDoc.steps.at(-1)?.cumulative_tokens}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
