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
  fs.mkdirSync(path.join(dir, 'src', 'routes'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });

  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify(
      {
        name: 'harness-arena-auth',
        version: '1.0.0',
        type: 'module',
        scripts: {
          test: 'node --test tests/auth.test.mjs',
        },
      },
      null,
      2,
    ),
    'utf8',
  );

  fs.writeFileSync(
    path.join(dir, 'src', 'models', 'user.mjs'),
    `export function createUserRecord(email, role = 'student') {
  return {
    id: 'u_' + email.split('@')[0],
    email: email.trim().toLowerCase(),
    role,
    active: true,
  };
}
`,
    'utf8',
  );

  // Refactored signature now returns { ok: boolean, reason?: string, userId?: string }
  fs.writeFileSync(
    path.join(dir, 'src', 'services', 'auth.mjs'),
    `import { createUserRecord } from '../models/user.mjs';

const USERS = new Map([
  ['alice@cs.edu', { ...createUserRecord('alice@cs.edu', 'ta'), passwordHash: 'hash_123' }],
  ['bob@cs.edu', { ...createUserRecord('bob@cs.edu', 'student'), passwordHash: 'hash_456' }],
]);

export function verifyCredentials(email, passwordHash) {
  const key = email.trim().toLowerCase();
  const user = USERS.get(key);
  if (!user) return { ok: false, reason: 'USER_NOT_FOUND' };
  if (user.passwordHash !== passwordHash) return { ok: false, reason: 'BAD_PASSWORD' };
  return { ok: true, userId: user.id, role: user.role };
}
`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(dir, 'src', 'services', 'session.mjs'),
    `export function issueSessionToken({ userId, role, ttlSec = 3600 }) {
  if (!userId) {
    throw new Error('Cannot issue token without userId');
  }
  return {
    token: \`tok_\${userId}_\${role}_\${ttlSec}\`,
    expiresIn: ttlSec,
  };
}
`,
    'utf8',
  );

  // Cross-file bug: login.mjs still treats verifyCredentials() as returning boolean instead of { ok, userId, role }
  fs.writeFileSync(
    path.join(dir, 'src', 'routes', 'login.mjs'),
    `import { verifyCredentials } from '../services/auth.mjs';
import { issueSessionToken } from '../services/session.mjs';

export function handleLogin(body) {
  const { email, passwordHash } = body ?? {};
  if (!email || !passwordHash) {
    return { status: 400, error: 'MISSING_FIELDS' };
  }
  const authed = verifyCredentials(email, passwordHash);
  if (!authed) {
    return { status: 401, error: 'INVALID_CREDENTIALS' };
  }
  const session = issueSessionToken({ userId: authed.userId, role: authed.role });
  return { status: 200, ...session };
}
`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(dir, 'tests', 'auth.test.mjs'),
    `import test from 'node:test';
import assert from 'node:assert/strict';
import { handleLogin } from '../src/routes/login.mjs';

test('valid student login returns 200 and session token', () => {
  const res = handleLogin({ email: 'alice@cs.edu', passwordHash: 'hash_123' });
  assert.equal(res.status, 200);
  assert.match(res.token, /^tok_u_alice_ta_/);
});

test('wrong password returns 401 instead of 200 or throwing', () => {
  const res = handleLogin({ email: 'alice@cs.edu', passwordHash: 'wrong' });
  assert.equal(res.status, 401);
  assert.equal(res.error, 'BAD_PASSWORD');
});

test('unknown user returns 401 USER_NOT_FOUND', () => {
  const res = handleLogin({ email: 'nobody@cs.edu', passwordHash: 'hash_123' });
  assert.equal(res.status, 401);
  assert.equal(res.error, 'USER_NOT_FOUND');
});
`,
    'utf8',
  );

  execSync('git init -q && git add -A && git -c commit.gpgsign=false commit -qm "init arena bug"', {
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
  console.log('Running Exp 06A: OpenCode vs Pi Harness Arena...');
  const prompt =
    'Run `npm test` to inspect the failing tests in this project, find and fix the cross-file bug with minimal changes, and re-run `npm test` until all tests pass. Keep your final summary concise.';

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
    title: 'OpenCode (deepseek/deepseek-flash) 跨文件修 Bug 轨迹',
    subtitle: '全功能套件 Harness：内置完整工具集、LSP 与权限系统，观察其检索与轮次消耗',
    kind: 'harness',
    model: 'deepseek-flash',
    harness: 'opencode-v2.5.1',
    userPrompt: prompt,
    outcome: ocPass ? 'success' : 'failed',
    outcomeSummary: ocPass
      ? 'OpenCode 成功修复跨文件签名 Bug 并通过全部 3 项单元测试'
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
    title: 'Pi (deepseek/deepseek-flash · 无扩展纯净模式) 跨文件修 Bug 轨迹',
    subtitle: '极简内核 Harness（关闭额外 MCP/扩展后）：工具定义紧凑、首轮输入精简，对比真实检索与总账单',
    kind: 'harness',
    model: 'deepseek-flash',
    harness: 'pi-v1.10.0',
    userPrompt: prompt,
    outcome: piPass ? 'success' : 'failed',
    outcomeSummary: piPass
      ? 'Pi 成功修复跨文件签名 Bug 并通过全部 3 项单元测试'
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
