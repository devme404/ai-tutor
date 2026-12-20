import { RECORDED_AT, callDeepSeek, writeFixture } from '../lib/deepseek.ts';

function buildNoteCliArchiveDoc(): string {
  const sections: string[] = [
    '# note-cli 项目规范与学习笔记归档（v1.0）',
    '本文档包含 note-cli 项目的 SPEC.md 约定、AGENTS.md 协作规则，以及 notes/01..42.md 的结构化学习笔记归档，仅作为项目上下文输入。',
    '## SPEC.md 核心约定\n' +
      '1. 运行环境：Node.js 22+ 原生 ESM，零外部 npm 依赖，所有单测统一使用 `node --test tests/search.test.mjs`。\n' +
      '2. CLI 参数：支持 `--dir <path>`、`--query <keyword>`、`--tags` 与 `--limit <n>`（默认返回条数上限由对应模块规范约定）。\n' +
      '3. 空目录与错误处理：当 `--tags` 参数遇到空目录时，进程必须返回退出码 `E_EMPTY_DIR_2`（exit code 2），并在 stderr 输出提示 `"未找到任何 Markdown 笔记，请检查目录路径"`。\n' +
      '4. `#tag` 统一按大小写不敏感方式归一化存储与检索，输出列表默认去重并按出现次数降序排列。',
    '## AGENTS.md 协作守则\n' +
      '1. 修改已有源码时优先使用局部 diff 编辑，不要整文件无故覆写或改动无关模块。\n' +
      '2. 禁止在未获明确确认的情况下向 package.json 添加任何第三方依赖包。\n' +
      '3. 每次代码改动后必须运行 `node --test` 验证，并且严禁删减或放宽已有断言凑绿灯。\n' +
      '4. 同一报错连续尝试 5 轮未收敛时，必须立刻回滚并清空上下文重新梳理 SPEC。',
  ];
  for (let i = 1; i <= 42; i++) {
    const id = String(i).padStart(2, '0');
    const limit = 10 + (i % 5) * 5;
    sections.push(
      `## notes/${id}-topic.md · 笔记 #${i}：note-cli 模块 #${id} 设计备忘\n` +
        `tags: #note-cli #module-${id} #context #llm\n` +
        `1. 检索排序规则：笔记 #${i} 约定先按关键词标题命中权重降序，再按文件修改时间（mtime）倒序排列；默认返回条数上限为 ${limit} 条。\n` +
        `2. Frontmatter 解析：读取文件头部 \`---\` 区块时必须只按第一个冒号切分键值，防止 \`source: https://...\` 等 URL 字段被截断。\n` +
        `3. 标签索引策略：扫描 \`notes/\` 子目录时忽略 \`node_modules/\` 与 \`.git/\`，单条笔记内重复出现的 \`#tag\` 只计 1 次。\n` +
        `4. 回归用例参数：\`fixture_note_${id}_max_bytes=${4096 + i * 128}\`, \`default_limit=${limit}\`, \`index_bucket="notes.v1.m${id}"\`。`,
    );
  }
  return sections.join('\n\n');
}

async function main() {
  console.log('Running Exp 03: Prompt Cache Hit A/B experiment (note-cli)...');
  const longDoc = buildNoteCliArchiveDoc();
  const q1 = '请根据上述 note-cli 规范与笔记归档，简述笔记 #12 中记录的检索排序规则与默认返回条数上限是多少？（50字内）';
  const q2 = '请根据上述 note-cli 规范与笔记归档，简述 SPEC.md 约定的 --tags 参数遇到空目录时应返回什么错误码与提示？（50字内）';

  // Group A: broken prefix (timestamp on line 1 changes between runs)
  const aPrompt1 = `Request Timestamp: 2026-12-19T15:11:01Z | TraceId: req-note-201\n\n${longDoc}\n\n问题：${q1}`;
  console.log('  Running Group A Run 1...');
  const a1 = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 512,
    messages: [{ role: 'user', content: aPrompt1 }],
  });

  const aPrompt2 = `Request Timestamp: 2026-12-19T15:11:04Z | TraceId: req-note-202\n\n${longDoc}\n\n问题：${q2}`;
  console.log('  Running Group A Run 2 (serial, changed line 1)...');
  const a2 = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 512,
    messages: [{ role: 'user', content: aPrompt2 }],
  });

  // Group B: stable static prefix + dynamic query at the end, strictly serial
  const bPrompt1 = `note-cli Project Static Context: v1.0-stable\n\n${longDoc}\n\n问题：${q1}`;
  console.log('  Running Group B Run 1 (warmup)...');
  const b1 = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 512,
    messages: [{ role: 'user', content: bPrompt1 }],
  });

  const bPrompt2 = `note-cli Project Static Context: v1.0-stable\n\n${longDoc}\n\n问题：${q2}`;
  console.log('  Running Group B Run 2 (serial cache hit)...');
  const b2 = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 512,
    messages: [{ role: 'user', content: bPrompt2 }],
  });

  const b2HitRate =
    b2.normalized_usage.input_tokens > 0
      ? Number((b2.normalized_usage.cached_tokens / b2.normalized_usage.input_tokens).toFixed(4))
      : 0;
  const a2HitRate =
    a2.normalized_usage.input_tokens > 0
      ? Number((a2.normalized_usage.cached_tokens / a2.normalized_usage.input_tokens).toFixed(4))
      : 0;

  console.log(
    `  Results -> A2 hit_rate=${(a2HitRate * 100).toFixed(1)}% (${a2.normalized_usage.cached_tokens}/${a2.normalized_usage.input_tokens}), B2 hit_rate=${(b2HitRate * 100).toFixed(1)}% (${b2.normalized_usage.cached_tokens}/${b2.normalized_usage.input_tokens})`,
  );

  writeFixture('02-cache-hit.json', {
    recorded_at: RECORDED_AT,
    model: 'deepseek-flash',
    prediction_prompt: {
      question: '对比 A 组两轮请求与 B 组两轮请求，点击你认为破坏了 A 组 Prompt 前缀缓存的那一行：',
      bad_group: 'A',
      bad_line_number: 1,
      bad_line_text: 'Request Timestamp: 2026-12-19T15:11:01Z | TraceId: req-note-201',
      explanation:
        'Prompt Cache 采用严格前缀匹配（Prefix Matching）。A 组把每次变化的时间戳与 TraceId 放在第 1 行，导致后续整份 note-cli 规范与 42 篇笔记归档全部无法命中缓存；B 组把静态文档固定在最前面、仅在末尾追加新问题，第 2 次请求立即高比例命中缓存。',
    },
    prefix_preview_lines: {
      a_run1_head: aPrompt1.split('\n').slice(0, 6),
      a_run2_head: aPrompt2.split('\n').slice(0, 6),
      b_run1_head: bPrompt1.split('\n').slice(0, 6),
      b_run2_head: bPrompt2.split('\n').slice(0, 6),
      b_tail_diff: { run1_tail: q1, run2_tail: q2 },
    },
    groups: {
      group_a_broken_prefix: {
        label: 'A 组：首行插动态时间戳（缓存失效）',
        runs: [
          {
            run: 1,
            question: q1,
            answer: a1.content,
            raw_usage: a1.raw_usage,
            normalized_usage: a1.normalized_usage,
          },
          {
            run: 2,
            question: q2,
            answer: a2.content,
            cache_hit_rate: a2HitRate,
            raw_usage: a2.raw_usage,
            normalized_usage: a2.normalized_usage,
          },
        ],
      },
      group_b_stable_prefix: {
        label: 'B 组：静态规范前置 + 串行预热（命中缓存）',
        runs: [
          {
            run: 1,
            question: q1,
            answer: b1.content,
            raw_usage: b1.raw_usage,
            normalized_usage: b1.normalized_usage,
          },
          {
            run: 2,
            question: q2,
            answer: b2.content,
            cache_hit_rate: b2HitRate,
            raw_usage: b2.raw_usage,
            normalized_usage: b2.normalized_usage,
          },
        ],
      },
    },
  });
  console.log('Saved site/src/fixtures/02-cache-hit.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
