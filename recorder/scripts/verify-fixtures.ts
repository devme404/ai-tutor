import fs from 'node:fs';
import path from 'node:path';
import type { TraceDocument } from '../lib/types.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FIXTURES_DIR = path.join(ROOT, 'site', 'src', 'fixtures');

const EXPECTED_FIXTURES = [
  '01-tokenizer-moe.json',
  '01-blind-test.json',
  '02-cache-hit.json',
  '02-context-noise.json',
  '03-mini-agent-broken.json',
  '03-mini-agent-safe.json',
  '03-harness-opencode.json',
  '03-harness-pi.json',
  '03-web-search.json',
  '03-computer-use.json',
  '04-vibe-disaster.json',
  '04-spec-success.json',
  '05-vision-eval.json',
  '05-code-visual.html',
  '05-workflow-trace.json',
];

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`VERIFY FAIL: ${msg}`);
}

function loadRealKey(): string {
  const raw = fs.readFileSync(path.join(ROOT, '.env'), 'utf8').trim();
  return raw.includes('=') ? raw.split('=').slice(1).join('=').trim() : raw;
}

function scanForLeaks(dir: string, realKey: string) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === 'work') continue;
      scanForLeaks(full, realKey);
    } else if (/\.(json|html|ts|js|mjs|md|py)$/i.test(e.name)) {
      const content = fs.readFileSync(full, 'utf8');
      if (content.includes(realKey)) {
        throw new Error(`SECURITY FAIL: Real API key found in ${full}`);
      }
      if (e.name.endsWith('.json') || e.name.endsWith('.html')) {
        if (content.includes('/home/devme')) {
          throw new Error(`SANITIZE FAIL: /home/devme path leak in ${full}`);
        }
      }
    }
  }
}

function main() {
  console.log('Verifying all 15 fixtures and assets...');
  for (const f of EXPECTED_FIXTURES) {
    const fp = path.join(FIXTURES_DIR, f);
    assert(fs.existsSync(fp), `Missing fixture: ${f}`);
    if (f.endsWith('.json')) {
      JSON.parse(fs.readFileSync(fp, 'utf8'));
    }
  }

  // Check vision-pack 1..15.png and cu frames
  for (let i = 1; i <= 15; i++) {
    const img = path.join(ROOT, 'site', 'public', 'assets', 'vision-pack', `${String(i).padStart(2, '0')}.png`);
    assert(fs.existsSync(img), `Missing vision image: ${img}`);
  }
  for (let i = 1; i <= 6; i++) {
    const img = path.join(ROOT, 'site', 'public', 'assets', 'cu', `frame-0${i}.png`);
    assert(fs.existsSync(img), `Missing CU frame: ${img}`);
  }

  // Check TraceDocuments monotonic cumulative_tokens
  const traceFiles = [
    '03-mini-agent-broken.json',
    '03-mini-agent-safe.json',
    '03-harness-opencode.json',
    '03-harness-pi.json',
    '03-computer-use.json',
    '04-vibe-disaster.json',
    '04-spec-success.json',
    '05-workflow-trace.json',
  ];
  for (const tf of traceFiles) {
    const doc = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, tf), 'utf8')) as TraceDocument;
    assert(Array.isArray(doc.steps) && doc.steps.length >= 2, `${tf} has too few steps`);
    let prevTok = -1;
    let prevIdx = 0;
    for (const s of doc.steps) {
      assert(s.step_index === prevIdx + 1, `${tf} non-sequential step_index at ${s.step_index}`);
      assert(s.cumulative_tokens >= prevTok, `${tf} non-monotonic cumulative_tokens at step ${s.step_index}`);
      prevTok = s.cumulative_tokens;
      prevIdx = s.step_index;
    }
  }

  // Check Exp 03 cache hit contrast
  const cacheDoc = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, '02-cache-hit.json'), 'utf8'));
  const a2Hit = cacheDoc.groups.group_a_broken_prefix.runs[1].cache_hit_rate;
  const b2Hit = cacheDoc.groups.group_b_stable_prefix.runs[1].cache_hit_rate;
  assert(a2Hit === 0, `Expected A2 cache hit rate === 0, got ${a2Hit}`);
  assert(b2Hit > 0.75, `Expected B2 cache hit rate > 0.75, got ${b2Hit}`);

  // Check Exp 05 mini-agent contrast
  const brokenDoc = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, '03-mini-agent-broken.json'), 'utf8')) as TraceDocument;
  const safeDoc = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, '03-mini-agent-safe.json'), 'utf8')) as TraceDocument;
  const brokenTokens = brokenDoc.steps.at(-1)!.cumulative_tokens;
  const safeTokens = safeDoc.steps.at(-1)!.cumulative_tokens;
  assert(safeDoc.outcome === 'success', 'Expected 03-mini-agent-safe to succeed');
  assert(safeTokens < brokenTokens, `Expected safe (${safeTokens}) < broken (${brokenTokens})`);

  // Check Exp 08A eval improvement
  const evalDoc = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, '05-vision-eval.json'), 'utf8'));
  assert(evalDoc.rounds.v2.score >= evalDoc.rounds.v1.score, `Expected v2 (${evalDoc.rounds.v2.score}) >= v1 (${evalDoc.rounds.v1.score})`);

  // Security & sanitize scan
  const realKey = loadRealKey();
  scanForLeaks(path.join(ROOT, 'site'), realKey);
  scanForLeaks(path.join(ROOT, 'recorder'), realKey);

  console.log('ALL VERIFICATION CHECKS PASSED!');
}

main();
