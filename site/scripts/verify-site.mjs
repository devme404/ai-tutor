import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const SITE_DIR = path.resolve(import.meta.dirname, '..');
const SRC_DIR = path.join(SITE_DIR, 'src');
const PUBLIC_DIR = path.join(SITE_DIR, 'public');

const SLUG_TO_CANVAS = {
  '01-landscape': 'Ep01InteractiveCanvas.tsx',
  '02-principles': 'Ep02PrinciplesCanvas.tsx',
  '03-models-eval': 'Ep05InteractiveCanvas.tsx',
  '04-context-cache': 'Ep02InteractiveCanvas.tsx',
  '05-agent-harness': 'Ep03InteractiveCanvas.tsx',
  '06-build-project': 'Ep06InteractiveCanvas.tsx',
  '07-extensions': 'Ep04InteractiveCanvas.tsx',
};

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exitCode = 1;
}

function readText(relPath) {
  return fs.readFileSync(path.join(SITE_DIR, relPath), 'utf8');
}

function walkFiles(dir, exts) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

// 1. Verify route & modalTabId closure
function checkModalTabRouting() {
  const validTabsBySlug = new Map();
  for (const [slug, filename] of Object.entries(SLUG_TO_CANVAS)) {
    const content = readText(path.join('src', 'components', 'explainer', filename));
    const blockMatch = content.match(/const\s+EP0\d(?:_[A-Z]+)*_MODAL_TABS[\s\S]*?=\s*\[([\s\S]*?)\];/);
    if (!blockMatch) {
      fail(`Missing EP0X_*_MODAL_TABS in ${filename}`);
      continue;
    }
    const ids = new Set(['quiz']);
    for (const m of blockMatch[1].matchAll(/id:\s*'([^']+)'/g)) {
      ids.add(m[1]);
    }
    validTabsBySlug.set(slug, ids);
  }

  // Check ALL_LABS in src/lib/progress.ts
  const progressText = readText(path.join('src', 'lib', 'progress.ts'));
  const labsBlock = progressText.match(/export const ALL_LABS[\s\S]*?=\s*\[([\s\S]*?)\];/);
  if (!labsBlock) {
    fail('Could not locate ALL_LABS in src/lib/progress.ts');
  } else {
    let labCount = 0;
    for (const m of labsBlock[1].matchAll(/id:\s*'([^']+)'[\s\S]*?slug:\s*'([^']+)'[\s\S]*?labTabId:\s*'([^']+)'/g)) {
      labCount++;
      const [, labId, slug, tabId] = m;
      const valid = validTabsBySlug.get(slug);
      if (!valid) {
        fail(`ALL_LABS[${labId}] references unknown slug "${slug}"`);
      } else if (!valid.has(tabId)) {
        fail(`ALL_LABS[${labId}] points to (${slug}, "${tabId}") which is not in ${SLUG_TO_CANVAS[slug]} MODAL_TABS: [${[...valid].join(', ')}]`);
      }
    }
    if (labCount === 0) fail('No entries parsed from ALL_LABS');
  }

  // Check courseCatalog.ts chapter labIds
  const catalogText = readText(path.join('src', 'data', 'courseCatalog.ts'));
  const episodeChunks = catalogText.split(/\n\s*\{\s*\n\s*code:\s*'EP /).slice(1);
  if (episodeChunks.length !== 7) {
    fail(`Expected 7 episodes in courseCatalog.ts, parsed ${episodeChunks.length}`);
  } else {
    for (const chunk of episodeChunks) {
      const slugMatch = chunk.match(/slug:\s*'([^']+)'/);
      if (!slugMatch) continue;
      const slug = slugMatch[1];
      const valid = validTabsBySlug.get(slug);
      const chaptersBlock = chunk.match(/chapters:\s*\[([\s\S]*?)\n\s*\],/);
      if (!chaptersBlock || !valid) continue;
      for (const lm of chaptersBlock[1].matchAll(/labId:\s*'([^']+)'/g)) {
        const labId = lm[1];
        if (!valid.has(labId)) {
          fail(`courseCatalog chapter in slug "${slug}" has labId "${labId}" not in ${SLUG_TO_CANVAS[slug]} MODAL_TABS: [${[...valid].join(', ')}]`);
        }
      }
    }
  }
}

// 2. Verify localStorage key ownership uniqueness
function checkStorageKeyUniqueness() {
  const files = walkFiles(SRC_DIR, ['.ts', '.tsx', '.mdx']);
  const keyFiles = new Map();
  for (const fp of files) {
    const rel = path.relative(SITE_DIR, fp).replace(/\\/g, '/');
    const text = fs.readFileSync(fp, 'utf8');
    for (const m of text.matchAll(/['"`](ai-weekend-manual:[a-zA-Z0-9:_-]+)['"`]/g)) {
      const key = m[1];
      if (!keyFiles.has(key)) keyFiles.set(key, new Set());
      keyFiles.get(key).add(rel);
    }
  }

  const quizKey = 'ai-weekend-manual:quiz-done:v1';
  const owners = [...(keyFiles.get(quizKey) ?? [])];
  if (owners.length !== 1 || owners[0] !== 'src/components/explainer/InteractiveCanvasShell.tsx') {
    fail(`Storage key "${quizKey}" must be owned solely by InteractiveCanvasShell.tsx, found in: [${owners.join(', ')}]`);
  }

  for (const [key, set] of keyFiles.entries()) {
    if (set.size > 1) {
      fail(`Storage key "${key}" is defined/used in multiple files: [${[...set].join(', ')}]`);
    }
  }
}

// 3. Anti-hallucination & consistency regression guard
function checkFactualGuards() {
  const ep05Banned = ['完整网页', '单页应用', '极简占位文本', '网页排版'];
  for (const rel of [
    'src/components/explainer/Ep05InteractiveCanvas.tsx',
    'src/data/courseCatalog.ts',
  ]) {
    const text = readText(rel);
    for (const term of ep05Banned) {
      if (text.includes(term)) {
        fail(`Banned Q4 factual drift phrase "${term}" found in ${rel}`);
      }
    }
  }

  const ep04Banned = ['ui_screen', 'code_diff'];
  const ep04Text = readText('src/components/explainer/Ep04InteractiveCanvas.tsx');
  for (const term of ep04Banned) {
    if (ep04Text.includes(term)) {
      fail(`Banned fabricated vision category "${term}" found in Ep04InteractiveCanvas.tsx`);
    }
  }

  // Ensure stale 71× ratio does not reappear anywhere under src/
  const allSrcFiles = walkFiles(SRC_DIR, ['.ts', '.tsx', '.mdx']);
  for (const fp of allSrcFiles) {
    const rel = path.relative(SITE_DIR, fp).replace(/\\/g, '/');
    const text = fs.readFileSync(fp, 'utf8');
    if (text.includes('71×')) {
      fail(`Stale "71×" ratio found in ${rel} (should be 63.0×)`);
    }
  }

  // Ensure old conflicting L1 tool ladder definition does not reappear in Ep03InteractiveCanvas.tsx
  const ep03CanvasText = readText('src/components/explainer/Ep03InteractiveCanvas.tsx');
  if (ep03CanvasText.includes('只读探查')) {
    fail('Conflicting legacy L1 tool ladder phrase "只读探查" found in Ep03InteractiveCanvas.tsx');
  }

  // Ensure removed AI IDE / Cursor and fragmented legacy experiment names do not reappear
  const removedTerms = [
    'Cursor',
    'AI IDE',
    'NebulaCampus',
    'STUDENT20',
    'discount.ts',
    'checkout.ts',
    'parseEnvLines',
    'harness-arena-auth',
    'login.mjs',
    // Residual factual errors (do not ban bare "登录" to preserve StarterKitPanel's "不做用户登录")
    '14 步',
    '登录路由',
    'handleLogin',
    'verifyCredentials',
    '登录 Bug 仓库',
    // AI-cliché / exaggerated marketing phrases
    '炸裂',
    '神技',
    '紧箍咒',
    '火眼金睛',
    '眼神毒辣',
    '宇宙第一',
    '改写游戏规则',
    '一锤定音',
    '游刃有余',
    '价值千金',
    '严丝合缝',
    '一秒识破',
    '排版滤镜骗局',
    '翻牌揭晓',
    '惊人落差',
    '真金白银',
    '悬念回扣',
    // Removed legacy design documents
    'doc.md',
    'experiments.md',
  ];
  for (const fp of allSrcFiles) {
    const rel = path.relative(SITE_DIR, fp).replace(/\\/g, '/');
    const text = fs.readFileSync(fp, 'utf8');
    for (const term of removedTerms) {
      if (text.includes(term)) {
        fail(`Legacy/removed term "${term}" found in ${rel}`);
      }
    }
  }
}

// 4. Verify referenced public assets exist
function checkPublicAssets() {
  const visionEval = JSON.parse(readText(path.join('src', 'fixtures', '05-vision-eval.json')));
  for (const item of visionEval.ground_truth ?? []) {
    const rel = String(item.image_url || '').replace(/^\//, '');
    const full = path.join(PUBLIC_DIR, rel);
    if (!fs.existsSync(full)) {
      fail(`Missing vision asset referenced in 05-vision-eval.json: ${item.image_url}`);
    }
  }

  const cuTrace = JSON.parse(readText(path.join('src', 'fixtures', '03-computer-use.json')));
  for (const step of cuTrace.steps ?? []) {
    if (!step.screenshot_url) continue;
    const rel = String(step.screenshot_url).replace(/^\//, '');
    const full = path.join(PUBLIC_DIR, rel);
    if (!fs.existsSync(full)) {
      fail(`Missing computer-use asset referenced in 03-computer-use.json: ${step.screenshot_url}`);
    }
  }
}

checkModalTabRouting();
checkStorageKeyUniqueness();
checkFactualGuards();
checkPublicAssets();

if (process.exitCode && process.exitCode !== 0) {
  console.error('Site consistency verification FAILED.');
  process.exit(process.exitCode);
} else {
  console.log('PASS: All site consistency checks passed (routing, storage keys, factual guards, public assets).');
}
