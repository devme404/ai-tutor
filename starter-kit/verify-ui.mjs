/**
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
      '未检测到 playwright-core。请先运行（不下载浏览器二进制）：\n' +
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
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 20000 });
  await page.screenshot({ path: outShot, fullPage: true });
  const title = await page.title();
  await browser.close();

  console.log(`Title: ${title}`);
  console.log(`Screenshot saved: ${outShot}`);
  if (errors.length > 0) {
    console.error(`FAIL: Found ${errors.length} browser error(s):`);
    for (const e of errors) console.error(' -', e);
    process.exit(1);
  }
  console.log('PASS: 0 console/page errors.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
