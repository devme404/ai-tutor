import { RECORDED_AT, callDeepSeek, writeFixture } from '../lib/deepseek.ts';

const FILE_A = `// src/tags.mjs
export function extractTags(markdown) {
  const matches = markdown.match(/#[A-Za-z0-9_-]+/g) ?? [];
  return [...new Set(matches)];
}

export function hasTag(noteTags, targetTag) {
  if (!targetTag) return false;
  // 严格区分大小写精确比对
  return noteTags.includes(targetTag);
}`;

const FILE_B = `// src/search.mjs
import { hasTag } from './tags.mjs';

export function filterNotesByTag(notes, rawTag) {
  const normalized = rawTag ? rawTag.trim().toLowerCase() : undefined;
  if (!normalized) return [];
  return notes
    .filter((note) => hasTag(note.tags, normalized))
    .map((note) => note.file);
}`;

const ERROR_LOG = `FAIL tests/search.test.mjs
AssertionError: expected [] to include "notes/01-cache.md"
  at filterNotesByTag (src/search.mjs:6:22)
输入: [{ file: "notes/01-cache.md", tags: ["#LLM", "#Cache"] }], rawTag="  #LLM "`;

function buildNoiseBlock(): string {
  const npmWarnings: string[] = [];
  for (let i = 1; i <= 90; i++) {
    npmWarnings.push(
      `npm warn deprecated @legacy/md-plugin-${i}@1.${i}.4: This package is no longer maintained; please migrate to @modern/md-core-${i} before Node 24.`,
    );
  }
  const fakeHistory = `
[旧失败尝试 #1] 2026-12-17: 之前怀疑 extractTags 里的正则 /#[A-Za-z0-9_-]+/g 漏掉了 # 号后面的大写字母，改成 /[A-Za-z0-9_#-]+/g 后依然报错，还把正文标题匹配坏了。
[旧失败尝试 #2] 2026-12-18: 同事怀疑是 notes/01-cache.md 文件带了 UTF-8 BOM 隐藏字节导致比较失败，在 CLI 入口加了 stripBom() 预处理后测试仍返回 []。
[旧失败尝试 #3] 2026-12-18: 曾怀疑 Windows 和 Linux 的 glob 路径分隔符不同，在 search.mjs 里尝试把 "/" 强行替换成 "\\\\"，结果引入更多断言失败。

// 无关模块 src/legacy/exporter.mjs
${Array.from({ length: 45 }, (_, k) => `export function exportHtmlTheme${k}(title, body) { return \`<article class="theme-${k}"><h1>\${title}</h1><div>\${body}</div></article>\`; }`).join('\n')}

// 无关模块 src/legacy/theme-colors.mjs
${Array.from({ length: 45 }, (_, k) => `export const NOTE_THEME_PALETTE_${k} = { id: "t${k}", bg: "#f${k % 10}f5f0", accent: "#${((k + 1) * 173).toString(16).slice(0, 6).padEnd(6, '0')}", contrastOk: ${k % 2 === 0} };`).join('\n')}
`;
  return `${npmWarnings.join('\n')}\n${fakeHistory}`;
}

async function main() {
  console.log('Running Exp 04: Context Noise Dilution (note-cli)...');

  const cleanPrompt = `请定位下面 note-cli 报错的精确根因并只给出最小修改补丁（不超过 10 行代码说明）：\n\n${ERROR_LOG}\n\n${FILE_A}\n\n${FILE_B}`;
  const noise = buildNoiseBlock();
  const noisyPrompt = `以下是终端完整构建日志、note-cli 历史排查备忘录以及项目中的模块代码，请找出最终为什么测试失败并给出修改方案：\n\n${noise}\n\n${ERROR_LOG}\n\n${FILE_A}\n\n${FILE_B}\n\n补充历史日志：\n${noise.slice(0, 4000)}`;

  console.log('  Running Clean group...');
  const cleanRes = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    temperature: 0.2,
    max_tokens: 4096,
    messages: [{ role: 'user', content: cleanPrompt }],
  });

  console.log('  Running Noisy group...');
  const noisyRes = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    temperature: 0.2,
    max_tokens: 4096,
    messages: [{ role: 'user', content: noisyPrompt }],
  });

  console.log(
    `  Clean tokens=${cleanRes.normalized_usage.input_tokens}+${cleanRes.normalized_usage.output_tokens} (reasoning=${cleanRes.normalized_usage.reasoning_tokens ?? 0}), Noisy tokens=${noisyRes.normalized_usage.input_tokens}+${noisyRes.normalized_usage.output_tokens} (reasoning=${noisyRes.normalized_usage.reasoning_tokens ?? 0})`,
  );

  writeFixture('02-context-noise.json', {
    recorded_at: RECORDED_AT,
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    root_cause_truth:
      'src/search.mjs 把用户输入 rawTag 转成了小写（"  #LLM " → "#llm"），而 src/tags.mjs 里的 hasTag 使用严格区分大小写的 includes() 比对原始标签 "#LLM"，导致永远匹配失败返回 []。',
    clean_group: {
      label: 'Clean 组：仅 2 个 note-cli 核心文件 + 3 行报错',
      prompt_preview: cleanPrompt,
      output: cleanRes.content,
      raw_usage: cleanRes.raw_usage,
      normalized_usage: cleanRes.normalized_usage,
    },
    noisy_group: {
      label: 'Noisy 组：混入 90 条 npm 警告、3 次误导历史与 2 个无关旧模块',
      prompt_char_length: noisyPrompt.length,
      prompt_preview_head: noisyPrompt.slice(0, 1200) + '\n... [中间省略数千字符无关警告与冗余模块] ...',
      output: noisyRes.content,
      raw_usage: noisyRes.raw_usage,
      normalized_usage: noisyRes.normalized_usage,
    },
  });
  console.log('Saved site/src/fixtures/02-context-noise.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
