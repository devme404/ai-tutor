import { RECORDED_AT, callDeepSeek, writeFixture } from '../lib/deepseek.ts';

function buildLongArchitectureDoc(): string {
  const sections: string[] = [
    '# NebulaCampus 课程选课与实验评测后端系统架构白皮书（内部版 v2.4）',
    '本文档仅作为系统上下文输入，包含网关鉴权、课程配额扣减、异步评测队列与审计账本四部分规范。',
  ];
  for (let i = 1; i <= 42; i++) {
    sections.push(
      `## 模块章节 ${i}：服务子域 S-${String(i).padStart(2, '0')} 协议与容错细则\n` +
        `1. 请求进入 API 网关后必须校验 X-Campus-Trace-Id 与 JWT 签名，过期时间窗口固定为 900 秒，禁止在客户端本地存储中明文缓存刷新令牌。\n` +
        `2. 当课程子域 S-${i} 发生并发抢课写冲突时，统一采用 PostgreSQL 乐观锁版本号 version = version + 1 重试策略，单次事务最多重试 3 次，超时阈值 450ms。\n` +
        `3. 评测沙盒 worker-${i} 默认挂载只读代码目录与 256MB tmpfs，任何试图访问宿主机环境变量或外网连接的操作一律返回错误码 E_SANDBOX_DENY_403。\n` +
        `4. 示例配置片段：\`service_s${i}_timeout_ms=${300 + i * 15}\`, \`max_batch=${16 + (i % 8)}\`, \`audit_topic="campus.audit.v2.s${i}"\`。`,
    );
  }
  return sections.join('\n\n');
}

async function main() {
  console.log('Running Exp 03: Prompt Cache Hit A/B experiment...');
  const longDoc = buildLongArchitectureDoc();
  const q1 = '请根据上述架构文档，简述 S-12 子域的并发抢课重试次数与超时阈值是多少？（50字内）';
  const q2 = '请根据上述架构文档，简述评测沙盒触发外网访问拦截时返回什么错误码？（50字内）';

  // Group A: broken prefix (timestamp on line 1 changes between runs)
  const aPrompt1 = `Request Timestamp: 2026-12-17T09:00:01Z | TraceId: req-alpha-101\n\n${longDoc}\n\n问题：${q1}`;
  console.log('  Running Group A Run 1...');
  const a1 = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 128,
    messages: [{ role: 'user', content: aPrompt1 }],
  });

  const aPrompt2 = `Request Timestamp: 2026-12-17T09:00:04Z | TraceId: req-alpha-102\n\n${longDoc}\n\n问题：${q2}`;
  console.log('  Running Group A Run 2 (serial, changed line 1)...');
  const a2 = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 128,
    messages: [{ role: 'user', content: aPrompt2 }],
  });

  // Group B: stable static prefix + dynamic query at the end, strictly serial
  const bPrompt1 = `System Static Context Version: v2.4-stable\n\n${longDoc}\n\n问题：${q1}`;
  console.log('  Running Group B Run 1 (warmup)...');
  const b1 = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 128,
    messages: [{ role: 'user', content: bPrompt1 }],
  });

  const bPrompt2 = `System Static Context Version: v2.4-stable\n\n${longDoc}\n\n问题：${q2}`;
  console.log('  Running Group B Run 2 (serial cache hit)...');
  const b2 = await callDeepSeek({
    model: 'deepseek-flash',
    reasoning_effort: 'low',
    max_tokens: 128,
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
      bad_line_text: 'Request Timestamp: 2026-12-17T09:00:01Z | TraceId: req-alpha-101',
      explanation:
        'Prompt Cache 采用严格前缀匹配（Prefix Matching）。A 组把每次变化的时间戳与 TraceId 放在第 1 行，导致后续 3,000+ tokens 全部无法命中缓存；B 组把静态文档固定在最前面、仅在末尾追加新问题，第 2 次请求立即高比例命中缓存。',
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
        label: 'B 组：静态文档前置 + 串行预热（命中缓存）',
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
