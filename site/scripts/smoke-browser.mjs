/**
 * Zero-dependency headless Chromium smoke test using Node's native WebSocket + CDP.
 * Verifies:
 *  1. Welcome overlay CTA button ("开始 EP 01 →") actually dismisses overlay & advances playback time.
 *  2. Fresh visit to #/02-principles: "开始 EP 02 →" dismisses overlay & advances playback time.
 *  3. All 7 episodes render cleanly in both Theater and Handbook modes with 0 console.error / pageerror.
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

    // 3. Visit all 7 episodes in Theater mode and Handbook mode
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
