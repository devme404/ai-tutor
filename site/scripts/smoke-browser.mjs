/**
 * Zero-dependency headless Chromium smoke test using Node's native WebSocket + CDP.
 * Verifies:
 *  1. Welcome overlay CTA button ("开始 EP 01 →") actually dismisses overlay & advances playback time.
 *  2. Zero silent auto-marking of explored labs on fresh EP 01 load.
 *  3. Fresh visit to #/02-principles: "开始 EP 02 →" dismisses overlay & advances playback time.
 *  4. Lab modal open (EP 03 Blind Test via Toolbox) -> no nested modal trigger -> close strips lab= -> reopen works.
 *  5. All 7 episodes render cleanly in both Theater and Handbook modes with 0 console.error / pageerror.
 *  6. Handbook TOC lazy load, zero raw backticks in quiz, zero "约 约".
 *  7. Responsive viewport, gallery geometry & zero-jitter assertions:
 *     - 1024x768: single-row 44px header (<= 48px) and transport scrubber in viewport
 *     - 390x844: caption readable >= 12px
 *     - 1440x820 & 1280x720: large 16:9 stage wrapper area (>= 580px / >= 500px)
 *     - 1280x720: zero-jitter stage invariance (< 1px) across beat steps and floating controls
 *  8. Zero subtitle truncation & timed cue progression on EP 06 s5-win-keys.
 *  9. End-of-episode completion overlay appears at scrubber max & dismisses cleanly.
 * 10. Focus mode toggles via 'f' key and exits via 'Escape' key.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

const SITE_DIR = path.resolve(import.meta.dirname, '..');
const CHROMIUM = process.env.CHROME_PATH || '/usr/bin/chromium';
const SLUGS = [
  '01-landscape',
  '02-principles',
  '03-models-eval',
  '04-context-cache',
  '05-agent-harness',
  '06-build-project',
  '07-extensions',
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const desc = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'Unknown exception';
        this.errors.push(`pageerror: ${desc}`);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.errors.push(`console.error: ${text}`);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function clickButtonByText(cdp, text) {
  return cdp.eval(`(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const target = btns.find((b) => (b.textContent || '').includes(${JSON.stringify(text)}));
    if (!target) return { ok: false, seen: btns.slice(0, 15).map((b) => b.textContent?.trim()) };
    target.click();
    return { ok: true, label: target.textContent?.trim() };
  })()`);
}

async function getPlaybackState(cdp, ctaText) {
  return cdp.eval(`(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const ctaVisible = btns.some((b) => (b.textContent || '').includes(${JSON.stringify(ctaText)}));
    const timeMatch = (document.body.innerText || '').match(/(\\d{2}:\\d{2})\\s*\\/\\s*(\\d{2}:\\d{2})/);
    return {
      ctaVisible,
      time: timeMatch ? timeMatch[1] : null,
      total: timeMatch ? timeMatch[2] : null,
    };
  })()`);
}

async function measureStageWrapper(cdp) {
  let rect = null;
  for (let i = 0; i < 20; i++) {
    rect = await cdp.eval(`(() => {
      const scaled = document.querySelector('[style*="transform: scale"]');
      const wrapper = scaled && scaled.parentElement;
      if (!wrapper) return null;
      const r = wrapper.getBoundingClientRect();
      return { width: r.width, height: r.height };
    })()`);
    if (rect && rect.width > 100 && rect.height > 100) return rect;
    await sleep(200);
  }
  return rect;
}

function assertStageInvariant(label, a, b) {
  if (!a || !b) {
    throw new Error(`FAIL [Zero-Jitter]: Missing stage rect for "${label}": ${JSON.stringify({ a, b })}`);
  }
  const dw = Math.abs(a.width - b.width);
  const dh = Math.abs(a.height - b.height);
  if (!(dw < 1 && dh < 1)) {
    throw new Error(
      `FAIL [Zero-Jitter]: Stage shifted at "${label}": base=${a.width.toFixed(2)}x${a.height.toFixed(2)}, next=${b.width.toFixed(2)}x${b.height.toFixed(2)} (dw=${dw.toFixed(2)}, dh=${dh.toFixed(2)})`,
    );
  }
}

function getBeatStartFromManifest(slug, scriptFilename, targetBeatId) {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(SITE_DIR, 'src/data/scripts/voiceoverManifest.generated.json'), 'utf8'),
  );
  const epManifest = manifest.episodes?.[slug];
  if (!epManifest) {
    throw new Error(`Missing voiceover manifest entries for ${slug}`);
  }
  const src = fs.readFileSync(path.join(SITE_DIR, 'src/data/scripts', scriptFilename), 'utf8');
  const ids = [...src.matchAll(/id:\s*'([^']+)',\s*\n\s*actId:/g)].map((m) => m[1]);
  let cursor = 0;
  for (const id of ids) {
    const start = Math.round(cursor * 10) / 10;
    if (id === targetBeatId) return start;
    const entry = epManifest[id];
    if (!entry) {
      throw new Error(`Missing manifest entry for ${slug}/${id}`);
    }
    cursor += entry.durationSec;
  }
  throw new Error(`Beat "${targetBeatId}" not found in ${scriptFilename}`);
}

async function setScrubberValue(cdp, targetValue) {
  return cdp.eval(`(() => {
    const input = document.querySelector('input[aria-label="课程进度条"]');
    if (!input) return { ok: false, reason: 'missing scrubber' };
    const maxVal = Number(input.max);
    const val = ${targetValue === 'max' ? 'maxVal' : `Math.min(maxVal, Math.max(0, ${JSON.stringify(targetValue)}))`};
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, String(val));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, value: Number(input.value), max: maxVal };
  })()`);
}

async function main() {
  const previewPort = await getFreePort();
  const cdpPort = await getFreePort();
  const baseUrl = `http://127.0.0.1:${previewPort}/`;

  const preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(previewPort), '--strictPort'], {
    cwd: SITE_DIR,
    stdio: 'pipe',
  });

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-tutor-smoke-'));
  const chrome = spawn(CHROMIUM, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--window-size=1440,900',
    `--user-data-dir=${userDataDir}`,
    `--remote-debugging-port=${cdpPort}`,
    'about:blank',
  ], { stdio: 'pipe' });

  const cleanup = () => {
    try { chrome.kill('SIGTERM'); } catch {}
    try { preview.kill('SIGTERM'); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  };
  process.on('exit', cleanup);

  try {
    await waitForHttp(baseUrl, 15000);
    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/version`, 15000);

    // 1. Fresh tab test for EP 01 welcome CTA click & playback
    const targetRes = await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURIComponent(`${baseUrl}#/01-landscape`)}`, {
      method: 'PUT',
    });
    const target = await targetRes.json();
    const cdp = new CdpClient(target.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await sleep(1200);

    const ep01Before = await getPlaybackState(cdp, '开始 EP 01');
    if (!ep01Before.ctaVisible) {
      throw new Error(`EP 01 welcome CTA not visible on fresh load: ${JSON.stringify(ep01Before)}`);
    }

    // 1b. Zero silent auto-marking of explored labs on fresh EP 01 load
    const exploredOnFresh = await cdp.eval(`(() => {
      const raw = localStorage.getItem('ai-weekend-manual:explored-labs:v2');
      if (raw === null) return { raw: null, count: 0 };
      const parsed = JSON.parse(raw);
      return { raw, count: Array.isArray(parsed) ? parsed.length : -1 };
    })()`);
    if (exploredOnFresh.count !== 0) {
      throw new Error(`FAIL: Silent auto-marking detected on fresh EP 01 load! ${JSON.stringify(exploredOnFresh)}`);
    }
    console.log('PASS [Zero Auto-Mark]: explored-labs storage empty on fresh EP 01 load.');

    const clickEp01 = await clickButtonByText(cdp, '开始 EP 01');
    if (!clickEp01.ok) {
      throw new Error(`Failed to click EP 01 CTA: ${JSON.stringify(clickEp01)}`);
    }
    await sleep(1600);
    const ep01After = await getPlaybackState(cdp, '开始 EP 01');
    if (ep01After.ctaVisible) {
      throw new Error(`FAIL: EP 01 welcome overlay STILL VISIBLE after clicking CTA! ${JSON.stringify(ep01After)}`);
    }
    if (!ep01After.time || ep01After.time === '00:00') {
      throw new Error(`FAIL: EP 01 playback time did not advance after clicking CTA! ${JSON.stringify(ep01After)}`);
    }
    console.log(`PASS [EP 01 Welcome CTA]: dismissed & playing (${ep01After.time} / ${ep01After.total})`);

    // 2. Fresh visit to EP 02 (reset localStorage & reload)
    await cdp.eval(`localStorage.clear(); window.location.hash = '#/02-principles';`);
    await cdp.send('Page.reload', { ignoreCache: true });
    await sleep(1200);

    const ep02Before = await getPlaybackState(cdp, '开始 EP 02');
    if (!ep02Before.ctaVisible) {
      throw new Error(`EP 02 welcome CTA not visible on fresh load: ${JSON.stringify(ep02Before)}`);
    }
    const clickEp02 = await clickButtonByText(cdp, '开始 EP 02');
    if (!clickEp02.ok) {
      throw new Error(`Failed to click EP 02 CTA: ${JSON.stringify(clickEp02)}`);
    }
    await sleep(1600);
    const ep02After = await getPlaybackState(cdp, '开始 EP 02');
    if (ep02After.ctaVisible) {
      throw new Error(`FAIL: EP 02 welcome overlay STILL VISIBLE after clicking CTA! ${JSON.stringify(ep02After)}`);
    }
    if (!ep02After.time || ep02After.time === '00:00') {
      throw new Error(`FAIL: EP 02 playback time did not advance after clicking CTA! ${JSON.stringify(ep02After)}`);
    }
    console.log(`PASS [EP 02 Welcome CTA]: dismissed & playing (${ep02After.time} / ${ep02After.total})`);

    // 3. Lab modal open -> no nested modal trigger -> close strips lab= -> reopen works
    await cdp.eval(`window.location.hash = '#/01-landscape';`);
    await sleep(600);
    const openToolbox1 = await clickButtonByText(cdp, '工具箱');
    if (!openToolbox1.ok) {
      throw new Error(`Failed to open toolbox button: ${JSON.stringify(openToolbox1)}`);
    }
    await sleep(250);
    const labLabel = '4 题真实盲测擂台 (Q1–Q4)';
    const clickLab1 = await clickButtonByText(cdp, labLabel);
    if (!clickLab1.ok) {
      throw new Error(`Failed to click lab "${labLabel}" in toolbox: ${JSON.stringify(clickLab1)}`);
    }

    let dialogState = null;
    for (let i = 0; i < 20; i++) {
      await sleep(250);
      dialogState = await cdp.eval(`(() => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return null;
        const txt = dlg.innerText || '';
        const loading = Boolean(dlg.querySelector('[role="status"]')) || txt.includes('正在加载互动实验组件');
        const btns = Array.from(dlg.querySelectorAll('button')).map((b) => (b.textContent || '').trim());
        return { ready: !loading, textLen: txt.length, btns };
      })()`);
      if (dialogState?.ready && dialogState.textLen > 100) break;
    }
    if (!dialogState) {
      throw new Error(`FAIL: [role="dialog"] did not appear after opening "${labLabel}"`);
    }
    const nestedTriggers = dialogState.btns.filter((label) =>
      /浮窗三栏对比|浮窗深度对比|浮窗大屏/.test(label),
    );
    if (nestedTriggers.length > 0) {
      throw new Error(`FAIL: Nested modal trigger(s) found inside dialog: ${JSON.stringify(nestedTriggers)}`);
    }

    const closeBtn = await cdp.eval(`(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return { ok: false };
      const btn = Array.from(dlg.querySelectorAll('button')).find((b) => (b.textContent || '').includes('关闭浮窗'));
      if (!btn) return { ok: false };
      btn.click();
      return { ok: true };
    })()`);
    if (!closeBtn.ok) {
      throw new Error('FAIL: Could not find "关闭浮窗" button inside modal dialog');
    }
    await sleep(300);
    const afterClose = await cdp.eval(`({
      dialogExists: Boolean(document.querySelector('[role="dialog"]')),
      hash: window.location.hash,
    })`);
    if (afterClose.dialogExists) {
      throw new Error(`FAIL: [role="dialog"] still present after closing: ${JSON.stringify(afterClose)}`);
    }
    if (afterClose.hash.includes('lab=')) {
      throw new Error(`FAIL: Hash still contains "lab=" after closing modal: ${afterClose.hash}`);
    }

    // Reopen the exact same lab via toolbox
    const openToolbox2 = await clickButtonByText(cdp, '工具箱');
    if (!openToolbox2.ok) {
      throw new Error(`Failed to re-open toolbox button: ${JSON.stringify(openToolbox2)}`);
    }
    await sleep(250);
    const clickLab2 = await clickButtonByText(cdp, labLabel);
    if (!clickLab2.ok) {
      throw new Error(`Failed to re-click lab "${labLabel}" in toolbox: ${JSON.stringify(clickLab2)}`);
    }
    let reopened = false;
    for (let i = 0; i < 12; i++) {
      await sleep(200);
      reopened = await cdp.eval(`Boolean(document.querySelector('[role="dialog"]'))`);
      if (reopened) break;
    }
    if (!reopened) {
      throw new Error(`FAIL: [role="dialog"] did not reopen on second click of "${labLabel}"`);
    }
    await cdp.eval(`(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const btn = dlg && Array.from(dlg.querySelectorAll('button')).find((b) => (b.textContent || '').includes('关闭浮窗'));
      btn?.click();
    })()`);
    await sleep(250);
    console.log('PASS [Lab Modal Lifecycle]: no nested trigger, close strips lab=, reopen works.');

    // 4. Visit all 7 episodes in Theater mode and Handbook mode
    for (const slug of SLUGS) {
      await cdp.eval(`window.location.hash = '#/${slug}';`);
      await sleep(350);
      const textLen = await cdp.eval(`(document.body.innerText || '').trim().length`);
      if (textLen < 80) throw new Error(`Theater route #/${slug} rendered too little content (${textLen})`);
    }
    console.log(`PASS [Theater Mode]: All 7 episodes rendered cleanly.`);

    await clickButtonByText(cdp, '参考手册');
    await sleep(400);
    for (const slug of SLUGS) {
      await cdp.eval(`window.location.hash = '#/${slug}';`);
      await sleep(350);
      const hasQuiz = await cdp.eval(`(document.body.innerText || '').includes('本章自测')`);
      if (!hasQuiz) throw new Error(`Handbook route #/${slug} missing inline quiz section`);
    }
    console.log(`PASS [Handbook Mode]: All 7 episodes + inline quizzes rendered cleanly.`);

    // 5. Handbook TOC lazy load, zero raw backticks in quiz, zero "约 约"
    await cdp.eval(`window.location.hash = '#/03-models-eval';`);
    let handbookCheck = null;
    for (let i = 0; i < 15; i++) {
      await sleep(200);
      handbookCheck = await cdp.eval(`(() => {
        const aside = Array.from(document.querySelectorAll('aside')).find((el) =>
          (el.innerText || '').includes('本章小节'),
        );
        const tocCount = aside ? aside.querySelectorAll('ul button').length : 0;
        const bodyText = document.body.innerText || '';
        const quizSection = Array.from(document.querySelectorAll('section')).find((el) =>
          (el.innerText || '').includes('本章自测'),
        );
        const quizText = quizSection ? quizSection.innerText || '' : '';
        return {
          tocCount,
          hasDoubleApprox: bodyText.includes('约 约'),
          hasQuizSection: Boolean(quizSection),
          quizHasBacktick: quizText.includes('\`'),
        };
      })()`);
      if (handbookCheck.tocCount >= 3 && handbookCheck.hasQuizSection) break;
    }
    if (!handbookCheck || handbookCheck.tocCount < 3) {
      throw new Error(`FAIL: Handbook #/03-models-eval TOC did not populate (>=3 buttons): ${JSON.stringify(handbookCheck)}`);
    }
    if (handbookCheck.hasDoubleApprox) {
      throw new Error('FAIL: Handbook #/03-models-eval contains duplicate "约 约"');
    }
    if (!handbookCheck.hasQuizSection || handbookCheck.quizHasBacktick) {
      throw new Error(`FAIL: Handbook #/03-models-eval quiz section invalid or contains raw backtick: ${JSON.stringify(handbookCheck)}`);
    }
    console.log(`PASS [Handbook Polish]: TOC=${handbookCheck.tocCount} headings, no "约 约", no raw backticks in quiz.`);

    // 6. Responsive viewport, single-row header, stage area & zero-jitter checks
    const backToTheater = await clickButtonByText(cdp, '动画剧场');
    if (!backToTheater.ok) {
      throw new Error(`Failed to switch back to Theater mode: ${JSON.stringify(backToTheater)}`);
    }
    await cdp.eval(`window.location.hash = '#/04-context-cache';`);
    for (let i = 0; i < 15; i++) {
      await sleep(200);
      const ready = await cdp.eval(`Boolean(document.querySelector('input[aria-label="课程进度条"]'))`);
      if (ready) break;
    }
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1024,
        height: 768,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await sleep(400);
      const layout1024 = await cdp.eval(`(() => {
        const header = document.querySelector('header');
        const scrubber = document.querySelector('input[aria-label="课程进度条"]');
        const headerRect = header ? header.getBoundingClientRect() : null;
        const barRect = scrubber ? scrubber.getBoundingClientRect() : null;
        return {
          headerHeight: headerRect ? headerRect.height : null,
          barBottom: barRect ? barRect.bottom : null,
          barHeight: barRect ? barRect.height : null,
        };
      })()`);
      if (!layout1024.headerHeight || layout1024.headerHeight > 48) {
        throw new Error(`FAIL: Theater header wrapped or exceeded 48px at 1024x768: ${JSON.stringify(layout1024)}`);
      }
      if (!layout1024.barBottom || layout1024.barBottom > 768 + 2) {
        throw new Error(`FAIL: Transport bar pushed below 1024x768 fold: ${JSON.stringify(layout1024)}`);
      }
      console.log(`PASS [Single-Row Header]: 1024x768 header=${layout1024.headerHeight.toFixed(1)}px, bar bottom=${layout1024.barBottom.toFixed(1)}px.`);

      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 2,
        mobile: true,
      });
      await sleep(400);
      const captionMetrics = await cdp.eval(`(() => {
        const el = document.querySelector('.theater-caption-text');
        if (!el) return null;
        return {
          fontSize: parseFloat(getComputedStyle(el).fontSize),
          textLen: (el.innerText || '').trim().length,
        };
      })()`);
      if (!captionMetrics || !(captionMetrics.fontSize >= 12)) {
        throw new Error(`FAIL: Mobile caption fontSize < 12px at 390x844: ${JSON.stringify(captionMetrics)}`);
      }
      console.log(`PASS [Responsive]: 390x844 caption=${captionMetrics.fontSize}px.`);

      // Large stage area check at 1440x820 (#/01-landscape)
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1440,
        height: 820,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await cdp.eval(`window.location.hash = '#/01-landscape';`);
      await sleep(400);
      const stage1440 = await measureStageWrapper(cdp);
      if (!stage1440 || stage1440.height < 580) {
        throw new Error(`FAIL: 1440x820 stage wrapper height < 580px: ${JSON.stringify(stage1440)}`);
      }

      // Large stage area & zero-jitter invariance check at 1280x720
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1280,
        height: 720,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await cdp.eval(`window.location.hash = '#/01-landscape';`);
      await sleep(400);
      const stage1280Base = await measureStageWrapper(cdp);
      if (!stage1280Base || stage1280Base.height < 500) {
        throw new Error(`FAIL: 1280x720 stage wrapper height < 500px: ${JSON.stringify(stage1280Base)}`);
      }
      console.log(
        `PASS [Stage Area]: 1440x820=${stage1440.width.toFixed(1)}x${stage1440.height.toFixed(1)}px, 1280x720=${stage1280Base.width.toFixed(1)}x${stage1280Base.height.toFixed(1)}px.`,
      );

      for (let step = 0; step < 3; step++) {
        const clicked = await cdp.eval(`(() => {
          const btn = document.querySelector('button[title="前进到下一步讲解"]');
          if (!btn) return false;
          btn.click();
          return true;
        })()`);
        if (!clicked) {
          throw new Error(`FAIL [Zero-Jitter]: Missing button[title="前进到下一步讲解"] on step ${step + 1}`);
        }
        await sleep(250);
      }
      const stage1280AfterSteps = await measureStageWrapper(cdp);
      assertStageInvariant('EP 01 after 3 beat steps', stage1280Base, stage1280AfterSteps);

      await cdp.eval(`window.location.hash = '#/03-models-eval?t=120&pause=1';`);
      await sleep(400);
      const stage1280Ep03 = await measureStageWrapper(cdp);
      assertStageInvariant('EP 03 t=120 floating controls', stage1280Base, stage1280Ep03);
      console.log(
        `PASS [Zero-Jitter]: 1280x720 locked (${stage1280Base.width.toFixed(1)}x${stage1280Base.height.toFixed(1)}px across EP 01 t=0, +3 beats, EP 03 t=120).`,
      );

      // 8. Zero subtitle truncation & timed cue progression on EP 06 s5-win-keys
      const s5WinKeysStart = getBeatStartFromManifest('06-build-project', 'ep06.ts', 's5-win-keys');
      await cdp.eval(`window.location.hash = '#/06-build-project?t=${s5WinKeysStart}&pause=1';`);
      let ep06Ready = false;
      for (let i = 0; i < 20; i++) {
        await sleep(200);
        ep06Ready = await cdp.eval(`(() => {
          const scrubber = document.querySelector('input[aria-label="课程进度条"]');
          const caption = document.querySelector('.theater-caption-text');
          return Boolean(scrubber && caption && Number(scrubber.value) >= ${s5WinKeysStart - 1});
        })()`);
        if (ep06Ready) break;
      }
      if (!ep06Ready) {
        throw new Error(`FAIL [Timed Cues]: EP 06 did not seek to s5-win-keys (${s5WinKeysStart}s)`);
      }
      await sleep(500);

      const measureCaptionCue = async () =>
        cdp.eval(`(() => {
          const el = document.querySelector('.theater-caption-text');
          if (!el) return null;
          const text = (el.innerText || '').trim();
          return {
            text,
            len: text.length,
            scrollH: el.scrollHeight,
            clientH: el.clientHeight,
          };
        })()`);

      const cue1 = await measureCaptionCue();
      if (!cue1 || !(cue1.len > 0 && cue1.len <= 58)) {
        throw new Error(`FAIL [Timed Cues]: cue1 length out of bounds (expected 1..58): ${JSON.stringify(cue1)}`);
      }
      if (!(cue1.scrollH <= cue1.clientH + 3)) {
        throw new Error(`FAIL [Timed Cues]: cue1 vertically clipped: ${JSON.stringify(cue1)}`);
      }

      const seekCue2 = await setScrubberValue(cdp, s5WinKeysStart + 12);
      if (!seekCue2.ok) {
        throw new Error(`FAIL [Timed Cues]: failed to seek +12s: ${JSON.stringify(seekCue2)}`);
      }
      await sleep(500);

      const cue2 = await measureCaptionCue();
      if (!cue2 || !(cue2.len > 0 && cue2.len <= 58)) {
        throw new Error(`FAIL [Timed Cues]: cue2 length out of bounds (expected 1..58): ${JSON.stringify(cue2)}`);
      }
      if (cue2.text === cue1.text) {
        throw new Error(`FAIL [Timed Cues]: cue did not advance after +12s seek: ${JSON.stringify({ cue1, cue2 })}`);
      }
      if (!(cue2.scrollH <= cue2.clientH + 3)) {
        throw new Error(`FAIL [Timed Cues]: cue2 vertically clipped: ${JSON.stringify(cue2)}`);
      }
      console.log(
        `PASS [Timed Cues]: EP 06 s5-win-keys cue1(${cue1.len} chars, ${cue1.scrollH}/${cue1.clientH}px) -> +12s cue2(${cue2.len} chars, ${cue2.scrollH}/${cue2.clientH}px).`,
      );

      // 9. End-of-episode completion overlay at scrubber max
      const seekEnd = await setScrubberValue(cdp, 'max');
      if (!seekEnd.ok) {
        throw new Error(`FAIL [End Overlay]: failed to seek to max: ${JSON.stringify(seekEnd)}`);
      }
      await sleep(400);
      const endOverlayState = await cdp.eval(`(() => {
        const isVisible = (el) => {
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        };
        const btns = Array.from(document.querySelectorAll('button'));
        const replayBtn = btns.find((b) => (b.textContent || '').includes('重播本集'));
        const quizBtn = btns.find((b) => (b.textContent || '').includes('自测') && (b.textContent || '').includes('题'));
        const dismissBtn = document.querySelector('button[aria-label="查看最后一帧"]');
        return {
          replayVisible: isVisible(replayBtn),
          quizVisible: isVisible(quizBtn),
          dismissVisible: isVisible(dismissBtn),
          replayLabel: replayBtn?.textContent?.trim() ?? null,
          quizLabel: quizBtn?.textContent?.trim() ?? null,
        };
      })()`);
      if (!endOverlayState.replayVisible || !endOverlayState.quizVisible || !endOverlayState.dismissVisible) {
        throw new Error(`FAIL [End Overlay]: completion overlay buttons missing or hidden: ${JSON.stringify(endOverlayState)}`);
      }
      await cdp.eval(`document.querySelector('button[aria-label="查看最后一帧"]')?.click();`);
      await sleep(250);
      const endOverlayDismissed = await cdp.eval(`(() => {
        const replayBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          (b.textContent || '').includes('重播本集'),
        );
        if (!replayBtn) return true;
        const r = replayBtn.getBoundingClientRect();
        return r.width === 0 || r.height === 0;
      })()`);
      if (!endOverlayDismissed) {
        throw new Error('FAIL [End Overlay]: overlay stayed visible after clicking "查看最后一帧"');
      }
      console.log(
        `PASS [End Overlay]: appeared at max (${seekEnd.max}s) with "${endOverlayState.replayLabel}" & "${endOverlayState.quizLabel}", dismissed cleanly.`,
      );

      // 10. Focus mode toggle via 'f' and exit via 'Escape'
      await cdp.eval(`window.location.hash = '#/01-landscape';`);
      await sleep(400);
      const headerBefore = await cdp.eval(`(() => {
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        return Boolean(document.querySelector('header'));
      })()`);
      if (!headerBefore) {
        throw new Error('FAIL [Focus Mode]: header not visible on #/01-landscape before pressing f');
      }
      await cdp.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true, cancelable: true }));`);
      await sleep(200);
      const headerInFocus = await cdp.eval(`document.querySelector('header') === null`);
      if (!headerInFocus) {
        throw new Error('FAIL [Focus Mode]: header still present after pressing f');
      }
      await cdp.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));`);
      await sleep(200);
      const headerAfterEscape = await cdp.eval(`Boolean(document.querySelector('header'))`);
      if (!headerAfterEscape) {
        throw new Error('FAIL [Focus Mode]: header did not restore after pressing Escape');
      }
      console.log('PASS [Focus Mode]: "f" hides header, "Escape" restores header.');
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride');
    }

    if (cdp.errors.length > 0) {
      throw new Error(`Browser errors detected:\n${cdp.errors.join('\n')}`);
    }
    console.log('PASS [Console/PageError]: 0 console.error, 0 pageerror.');
    cdp.close();
  } finally {
    cleanup();
  }
}

main().catch((err) => {
  console.error('SMOKE TEST FAILED:', err);
  process.exit(1);
});
