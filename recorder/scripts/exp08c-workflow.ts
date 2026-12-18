import { RECORDED_AT, callDeepSeek, sanitizeText, writeFixture } from '../lib/deepseek.ts';
import type { TraceDocument, TraceStep } from '../lib/types.ts';

async function main() {
  console.log('Running Exp 08C: <100-line 3-step deterministic Workflow...');
  const taskInput = '编写一个 TypeScript 函数 `parseBudget(raw: string): number`，把 "$1,250.50" 或 "¥300" 转成数字，负数或非法输入必须抛错。';
  const steps: TraceStep[] = [];
  let idx = 0, cumTokens = 0, cumCost = 0;
  const pushStep = (s: Omit<TraceStep, 'step_index' | 'cumulative_tokens' | 'cumulative_cost_usd'>) => {
    if (s.usage_delta) {
      cumTokens += s.usage_delta.input_tokens + s.usage_delta.output_tokens;
      cumCost = Number((cumCost + s.usage_delta.cost_usd).toFixed(6));
    }
    steps.push({ ...s, step_index: ++idx, cumulative_tokens: cumTokens, cumulative_cost_usd: cumCost });
  };
  pushStep({ role: 'user', title: 'Workflow 输入需求', content: taskInput });

  // Node 1: Decomposer
  const n1 = await callDeepSeek({
    model: 'deepseek-flash', reasoning_effort: 'low', response_format: { type: 'json_object' },
    messages: [{ role: 'user', content: `将需求拆解为 JSON：{"fn_name": string, "rules": string[], "edge_cases": string[]}。\n需求：${taskInput}` }],
  });
  pushStep({ role: 'assistant', title: '节点 1 [拆解器] 输出结构化规格', content: sanitizeText(n1.content), usage_delta: n1.normalized_usage });

  // Node 2 (Attempt 1) -> intentionally compact draft to test independent validator rejection
  let draftPrompt = `根据规格写极简实现（只写最常见正常路径，不加任何额外校验或注释，不超过 8 行）：\n${n1.content}`;
  let approved = false;
  let lastDraft = '';

  for (let attempt = 1; attempt <= 2 && !approved; attempt++) {
    const n2 = await callDeepSeek({
      model: 'deepseek-flash', reasoning_effort: 'low',
      messages: [{ role: 'user', content: draftPrompt }],
    });
    lastDraft = n2.content;
    pushStep({ role: 'assistant', title: `节点 2 [生成器 · 第 ${attempt} 次] 输出代码草案`, content: sanitizeText(n2.content), usage_delta: n2.normalized_usage });

    // Node 3: Independent strict validator
    const n3 = await callDeepSeek({
      model: 'deepseek-flash', reasoning_effort: 'high', response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: `你是独立代码审查员。检查下面代码是否严格满足所有要求（含：支持 $ 和 ¥、正确处理千分位逗号、对负数如 "-$10" 和空字符串/NaN/多小数点严格 throw Error）。只返回 JSON：{"approved": boolean, "issues": string[]}。\n代码：\n${lastDraft}` }],
    });
    let review = { approved: false, issues: ['未通过校验'] };
    try { review = JSON.parse(n3.content); } catch {}
    approved = Boolean(review.approved);
    pushStep({
      role: 'tool_result',
      title: `节点 3 [独立校验器 · 第 ${attempt} 次] -> ${approved ? '通过 (approved=true)' : '打回重写 (approved=false)'}`,
      content: sanitizeText(JSON.stringify(review, null, 2)),
      is_error: !approved,
      usage_delta: n3.normalized_usage,
    });
    draftPrompt = `你的上一版代码被独立校验节点打回，缺陷如下：\n${JSON.stringify(review.issues)}\n请修复全部缺陷并输出完整 TypeScript 函数：\n${lastDraft}`;
  }

  const doc: TraceDocument = {
    id: '05-workflow-trace',
    title: '确定性 Workflow（拆解 → 生成 → 独立校验打回重写）',
    subtitle: '流程骨架与重试次数由确定性 TypeScript 代码控制，大模型只负责每个节点内的结构化转换',
    kind: 'workflow', model: 'deepseek-flash', harness: 'deterministic-3step-workflow',
    outcome: approved ? 'success' : 'failed',
    outcome_summary: approved ? `经历打回重写后通过独立校验，总计 ${cumTokens} tokens（$${cumCost}）` : '达到最大重试次数仍未通过校验',
    recorded_at: RECORDED_AT, steps,
  };
  writeFixture('05-workflow-trace.json', doc);
  console.log(`Saved site/src/fixtures/05-workflow-trace.json (approved=${approved}, steps=${steps.length})`);
}

main().catch((err) => { console.error(err); process.exit(1); });
