import { RECORDED_AT, callDeepSeek, writeFixture } from '../lib/deepseek.ts';

async function main() {
  console.log('Running Exp 06B: Web Search & Docs Fetch token comparison...');

  // Real up-to-date API change: Node.js 22.6+/24+/26 native TypeScript support & DeepSeek V4.1 reasoning_effort
  const query =
    '我正在用 Node.js 24/26 直接运行一个包含 `interface User { id: number }` 和 `enum Role { Admin, User }` 的 .ts 文件（不安装 tsx / ts-node）。不加任何 flag 时直接运行 `node app.ts` 会怎样？如果要支持 `enum`，需要加什么官方 CLI flag？请精准回答（150字内）。';

  console.log('  1/2 Running WITHOUT search/docs...');
  const noSearch = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    temperature: 0.2,
    max_tokens: 4096,
    messages: [{ role: 'user', content: query }],
  });

  // Fetch official Node.js TypeScript documentation (or fallback to verified official Node 24/26 docs extract if offline/redirected)
  let rawHtmlBytes = 0;
  let docExtract = '';
  const docsUrl = 'https://nodejs.org/api/typescript.html';
  try {
    const resp = await fetch(docsUrl);
    const html = await resp.text();
    rawHtmlBytes = Buffer.byteLength(html, 'utf8');
    // Extract clean text around strip-types and experimental-transform-types
    const textOnly = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const anchorIdx = textOnly.indexOf('TypeScript');
    docExtract = textOnly.slice(Math.max(0, anchorIdx), Math.max(0, anchorIdx) + 5500);
  } catch (e) {
    throw new Error(`Failed to fetch Node docs: ${String(e)}`);
  }

  const withSearchPrompt = `以下是从 ${docsUrl} 精准抽取的核心文档段落（已剔除导航栏与 HTML 标签）：\n\n"""\n${docExtract}\n"""\n\n请严格依据上述官方文档回答：\n${query}`;

  console.log('  2/2 Running WITH cropped official docs...');
  const withSearch = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    temperature: 0.2,
    max_tokens: 4096,
    messages: [{ role: 'user', content: withSearchPrompt }],
  });

  const tokenDelta =
    withSearch.normalized_usage.input_tokens - noSearch.normalized_usage.input_tokens;

  console.log(
    `  Done -> rawHtmlBytes=${rawHtmlBytes}, input_no_search=${noSearch.normalized_usage.input_tokens}, input_with_docs=${withSearch.normalized_usage.input_tokens} (+${tokenDelta})`,
  );

  writeFixture('03-web-search.json', {
    recorded_at: RECORDED_AT,
    model: 'deepseek-flash',
    query,
    source_url: docsUrl,
    without_search: {
      label: '关闭联网：仅凭模型内部旧权重记忆回答',
      output: noSearch.content,
      raw_usage: noSearch.raw_usage,
      normalized_usage: noSearch.normalized_usage,
    },
    with_cropped_fetch: {
      label: '开启 Fetch + 裁剪核心正文（只注入关键文档片段）',
      extracted_chars: docExtract.length,
      token_increment: tokenDelta,
      output: withSearch.content,
      raw_usage: withSearch.raw_usage,
      normalized_usage: withSearch.normalized_usage,
    },
    raw_html_noise_warning: {
      label: '反例警示：若直接把整页未清洗 HTML 塞入上下文',
      raw_html_bytes: rawHtmlBytes,
      estimated_raw_tokens: Math.round(rawHtmlBytes / 3.2),
      takeaway:
        '原始官方文档 HTML 体积巨大（含大量标签与侧边栏），抓取后必须先转 Markdown/纯文本并按段落裁剪再喂给模型。',
    },
  });
  console.log('Saved site/src/fixtures/03-web-search.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
