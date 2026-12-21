import fs from 'node:fs';
import path from 'node:path';
import { callDeepSeek } from '../lib/deepseek.ts';

const OUT_HTML = path.resolve(
  import.meta.dirname,
  '..',
  '..',
  'site',
  'src',
  'fixtures',
  '05-code-visual.html',
);
const OUT_PUBLIC_HTML = path.resolve(
  import.meta.dirname,
  '..',
  '..',
  'site',
  'public',
  'assets',
  '05-code-visual.html',
);

async function main() {
  console.log('Running Exp 08B: Generating single-file HTML/SVG/Canvas visual animation...');
  const prompt = `请生成一个完整的、零外部 CDN 依赖的单文件 HTML（直接把 CSS 和 JS 内联在同一个文件里），用直观、精致的交互式 SVG/Canvas 动画向计算机专业学生演示「Prompt Cache 前缀命中 vs. 失效」原理。

具体需求：
1. 页面深色现代科技风格，支持中文清晰标注，响应式适配 iframe 宽 760px～960px。
2. 顶部有两个滑块和一个按钮：
   - 滑块 1「前缀变更位置 (Token Index)」：范围 0%～100%（0% 表示修改了第 1 行时间戳；85% 表示静态文档不变，只修改末尾新问题）；
   - 滑块 2「上下文总长度 (Tokens)」：2,000 ～ 16,000；
   - 「播放第 2 轮请求 Prefill 过程」按钮 + 「重置」按钮。
3. 动画区把输入序列画成一排 Token 块（分为「System + 静态文档区」和「动态末尾提问区」）：
   - 前缀未发生变化的 Token 块在播放时呈绿色“Cache Hit（直接复用 KV，耗时 0.02x）”并快速跳过；
   - 从变更位置开始往后的所有 Token 块全部变成橙色“Cache Miss（重新 Prefill 计算）”。
4. 下方实时显示计算出的「命中率 %」「模拟 TTFT (ms)」「模拟输入费用 ($)」。
5. 只输出完整 HTML 代码本身，不要用 Markdown 代码块包裹。`;

  const res = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    temperature: 0.2,
    messages: [{ role: 'user', content: prompt }],
  });

  let html = res.content.trim();
  const match = html.match(/<!doctype\s+html[\s\S]*<\/html>/i) ?? html.match(/<html[\s\S]*<\/html>/i);
  if (match) {
    html = match[0].trim();
  } else {
    html = html.replace(/^```html?\s*/i, '').replace(/```\s*$/i, '').trim();
  }
  if (!html.toLowerCase().includes('<html')) {
    console.error('DEBUG exp08b:', {
      finish_reason: res.finish_reason,
      usage: res.normalized_usage,
      contentLen: res.content.length,
      reasoningLen: res.reasoning_content.length,
      head: res.content.slice(0, 300),
    });
    throw new Error('Generated output does not look like valid HTML');
  }
  fs.mkdirSync(path.dirname(OUT_HTML), { recursive: true });
  fs.writeFileSync(OUT_HTML, html + '\n', 'utf8');
  fs.mkdirSync(path.dirname(OUT_PUBLIC_HTML), { recursive: true });
  fs.writeFileSync(OUT_PUBLIC_HTML, html + '\n', 'utf8');
  console.log(
    `Saved site/src/fixtures/05-code-visual.html & site/public/assets/05-code-visual.html (${html.length} chars, tokens=${res.normalized_usage.input_tokens}+${res.normalized_usage.output_tokens})`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
