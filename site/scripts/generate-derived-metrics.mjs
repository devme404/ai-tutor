import fs from 'node:fs';
import path from 'node:path';

const SITE_DIR = path.resolve(import.meta.dirname, '..');
const FIXTURES_DIR = path.join(SITE_DIR, 'src', 'fixtures');
const OUT_PATH = path.join(SITE_DIR, 'src', 'data', 'derivedMetrics.generated.json');

function readJson(filename) {
  return JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, filename), 'utf8'));
}

const blindTestData = readJson('01-blind-test.json');
const tokenizerData = readJson('01-tokenizer-moe.json');
const cacheHitData = readJson('02-cache-hit.json');
const contextNoiseData = readJson('02-context-noise.json');
const miniBrokenData = readJson('03-mini-agent-broken.json');
const miniSafeData = readJson('03-mini-agent-safe.json');
const opencodeTraceData = readJson('03-harness-opencode.json');
const piTraceData = readJson('03-harness-pi.json');
const webSearchData = readJson('03-web-search.json');
const specSuccessData = readJson('04-spec-success.json');
const vibeDisasterData = readJson('04-vibe-disaster.json');
const visionEvalData = readJson('05-vision-eval.json');
const workflowTraceData = readJson('05-workflow-trace.json');

const zhSample = tokenizerData.samples.find((s) => s.id === 'zh-spec') ?? tokenizerData.samples[1];
const dsCount = zhSample.tokenizers.deepseek_flash_measured.token_count;
const o200kCount = zhSample.tokenizers.o200k_base.token_count;
const cl100kCount = zhSample.tokenizers.cl100k_base.token_count;

const ZH_TOKENIZER_COUNTS = {
  charCount: zhSample.char_count,
  text: zhSample.text,
  deepseek: dsCount,
  o200k: o200kCount,
  cl100k: cl100kCount,
  o200kVsDeepseekPct: Math.round(((o200kCount - dsCount) / dsCount) * 100),
  cl100kVsDeepseekPct: Math.round(((cl100kCount - dsCount) / dsCount) * 100),
  cl100kVsO200kPct: Math.round(((cl100kCount - o200kCount) / o200kCount) * 100),
};

const q4Question =
  blindTestData.questions.find((q) => q.id === 'q4-arena-illusion') ??
  blindTestData.questions[blindTestData.questions.length - 1];

const q4Slots = q4Question.responses.map((r) => ({
  slot: r.slot,
  model: r.model,
  reasoningEffort: r.reasoning_effort,
  label: r.label,
  charCount: r.content.length,
  reasoningTokens: r.normalized_usage.reasoning_tokens ?? 0,
  costUsd: r.normalized_usage.cost_usd,
  totalMs: r.normalized_usage.total_ms,
  totalSecStr: (r.normalized_usage.total_ms / 1000).toFixed(1),
  isCorrect: Boolean(r.is_correct ?? true),
}));

const BLIND_Q4_METRICS = {
  title: q4Question.title,
  trapSummary: q4Question.trap_summary,
  recommendedNote: q4Question.recommended_slot_note,
  slots: q4Slots,
  bySlot: {
    A: q4Slots.find((s) => s.slot === 'A') ?? q4Slots[0],
    B: q4Slots.find((s) => s.slot === 'B') ?? q4Slots[1],
    C: q4Slots.find((s) => s.slot === 'C') ?? q4Slots[2],
  },
};

function buildBlindQuestionSummary(qId) {
  const q = blindTestData.questions.find((item) => item.id === qId);
  if (!q) throw new Error(`Missing blind test question: ${qId}`);
  const slots = q.responses.map((r) => ({
    slot: r.slot,
    model: r.model,
    reasoningEffort: r.reasoning_effort,
    label: r.label,
    charCount: r.content.length,
    reasoningTokens: r.normalized_usage.reasoning_tokens ?? 0,
    costUsd: r.normalized_usage.cost_usd,
    totalMs: r.normalized_usage.total_ms,
    totalSecStr: (r.normalized_usage.total_ms / 1000).toFixed(1),
    ...(typeof r.is_correct === 'boolean' ? { isCorrect: r.is_correct } : {}),
    ...(typeof r.strict_json_valid === 'boolean' ? { jsonValid: r.strict_json_valid } : {}),
  }));
  return {
    id: q.id,
    title: q.title,
    category: q.category,
    slots,
    bySlot: {
      A: slots.find((s) => s.slot === 'A') ?? slots[0],
      B: slots.find((s) => s.slot === 'B') ?? slots[1],
      C: slots.find((s) => s.slot === 'C') ?? slots[2],
    },
  };
}

const bq1 = buildBlindQuestionSummary('q1-subtle-bug');
const bq2 = buildBlindQuestionSummary('q2-strict-format');
const bq3 = buildBlindQuestionSummary('q3-sycophancy');
const bq4 = buildBlindQuestionSummary('q4-arena-illusion');

const BLIND_ALL_METRICS = {
  q1: bq1,
  q2: bq2,
  q3: bq3,
  q4: bq4,
  q3Overthinking: {
    reasoningRatio:
      bq3.bySlot.A.reasoningTokens > 0
        ? Number((bq3.bySlot.C.reasoningTokens / bq3.bySlot.A.reasoningTokens).toFixed(1))
        : 1,
    costRatio:
      bq3.bySlot.A.costUsd > 0
        ? Number((bq3.bySlot.C.costUsd / bq3.bySlot.A.costUsd).toFixed(1))
        : 1,
    timeRatio:
      bq3.bySlot.A.totalMs > 0
        ? Number((bq3.bySlot.C.totalMs / bq3.bySlot.A.totalMs).toFixed(1))
        : 1,
  },
  q2Overkill: {
    costRatio:
      bq2.bySlot.A.costUsd > 0
        ? Number((bq2.bySlot.C.costUsd / bq2.bySlot.A.costUsd).toFixed(1))
        : 1,
    timeRatio:
      bq2.bySlot.A.totalMs > 0
        ? Number((bq2.bySlot.C.totalMs / bq2.bySlot.A.totalMs).toFixed(1))
        : 1,
  },
  q1ProCostUsd: bq1.bySlot.B.costUsd,
  q1FlashCostUsd: bq1.bySlot.A.costUsd,
  q1ProSecStr: bq1.bySlot.B.totalSecStr,
  q1FlashSecStr: bq1.bySlot.A.totalSecStr,
};

const aRun1 = cacheHitData.groups.group_a_broken_prefix.runs[0];
const aRun2 = cacheHitData.groups.group_a_broken_prefix.runs[1];
const bRun1 = cacheHitData.groups.group_b_stable_prefix.runs[0];
const bRun2 = cacheHitData.groups.group_b_stable_prefix.runs[1];
const a2Cost = aRun2.normalized_usage.cost_usd;
const b2Cost = bRun2.normalized_usage.cost_usd;

const CACHE_HIT_METRICS = {
  a1: {
    inputTokens: aRun1.normalized_usage.input_tokens,
    cachedTokens: aRun1.normalized_usage.cached_tokens,
    outputTokens: aRun1.normalized_usage.output_tokens,
    costUsd: aRun1.normalized_usage.cost_usd,
    hitRatePct: 0,
  },
  a2: {
    inputTokens: aRun2.normalized_usage.input_tokens,
    cachedTokens: aRun2.normalized_usage.cached_tokens,
    outputTokens: aRun2.normalized_usage.output_tokens,
    costUsd: a2Cost,
    hitRatePct: Number(((aRun2.cache_hit_rate ?? 0) * 100).toFixed(1)),
  },
  b1: {
    inputTokens: bRun1.normalized_usage.input_tokens,
    cachedTokens: bRun1.normalized_usage.cached_tokens,
    outputTokens: bRun1.normalized_usage.output_tokens,
    costUsd: bRun1.normalized_usage.cost_usd,
  },
  b2: {
    inputTokens: bRun2.normalized_usage.input_tokens,
    cachedTokens: bRun2.normalized_usage.cached_tokens,
    outputTokens: bRun2.normalized_usage.output_tokens,
    costUsd: b2Cost,
    hitRatePct: Number(((bRun2.cache_hit_rate ?? 0) * 100).toFixed(1)),
    answer: bRun2.answer,
  },
  costRatio: b2Cost > 0 ? Number((a2Cost / b2Cost).toFixed(2)) : 1,
};

const cleanU = contextNoiseData.clean_group.normalized_usage;
const noisyU = contextNoiseData.noisy_group.normalized_usage;
const cleanReason = cleanU.reasoning_tokens ?? 0;
const noisyReason = noisyU.reasoning_tokens ?? 0;

const CONTEXT_NOISE_METRICS = {
  rootCauseTruth: contextNoiseData.root_cause_truth,
  clean: {
    inputTokens: cleanU.input_tokens,
    outputTokens: cleanU.output_tokens,
    reasoningTokens: cleanReason,
    costUsd: cleanU.cost_usd,
    totalMs: cleanU.total_ms,
    totalSecStr: (cleanU.total_ms / 1000).toFixed(2),
  },
  noisy: {
    inputTokens: noisyU.input_tokens,
    outputTokens: noisyU.output_tokens,
    reasoningTokens: noisyReason,
    costUsd: noisyU.cost_usd,
    totalMs: noisyU.total_ms,
    totalSecStr: (noisyU.total_ms / 1000).toFixed(2),
  },
  reasoningRatio: cleanReason > 0 ? Number((noisyReason / cleanReason).toFixed(1)) : 1,
  costRatio: cleanU.cost_usd > 0 ? Number((noisyU.cost_usd / cleanU.cost_usd).toFixed(1)) : 1,
  inputRatio: cleanU.input_tokens > 0 ? Number((noisyU.input_tokens / cleanU.input_tokens).toFixed(1)) : 1,
};

const mbLast = miniBrokenData.steps[miniBrokenData.steps.length - 1];
const msLast = miniSafeData.steps[miniSafeData.steps.length - 1];
const mbTokens = mbLast?.cumulative_tokens ?? 0;
const msTokens = msLast?.cumulative_tokens ?? 0;
const mbTurns = miniBrokenData.steps.filter((s) => s.usage_delta).length;
const msTurns = miniSafeData.steps.filter((s) => s.usage_delta).length;
const mbMaxLogChars = (() => {
  let max = 0;
  for (const s of miniBrokenData.steps) {
    if (s.tool_name === 'run_cmd' && s.role === 'tool_result') {
      const m = s.title.match(/\((\d+)\s*字符/);
      if (m) max = Math.max(max, Number(m[1]));
    }
  }
  return max;
})();

const MINI_AGENT_METRICS = {
  broken: {
    steps: miniBrokenData.steps.length,
    turns: mbTurns,
    totalTokens: mbTokens,
    totalCostUsd: mbLast?.cumulative_cost_usd ?? 0,
    outcome: miniBrokenData.outcome,
    maxLogChars: mbMaxLogChars,
  },
  safe: {
    steps: miniSafeData.steps.length,
    turns: msTurns,
    totalTokens: msTokens,
    totalCostUsd: msLast?.cumulative_cost_usd ?? 0,
    outcome: miniSafeData.outcome,
  },
  savedTokensPct: mbTokens > 0 ? Math.round(((mbTokens - msTokens) / mbTokens) * 100) : 0,
};

const wsNoSearch = webSearchData.without_search.normalized_usage;
const wsWithDocs = webSearchData.with_cropped_fetch.normalized_usage;
const wsRawTokens = webSearchData.raw_html_noise_warning.estimated_raw_tokens;

const WEB_SEARCH_METRICS = {
  query: webSearchData.query,
  sourceUrl: webSearchData.source_url,
  noSearchInput: wsNoSearch.input_tokens,
  withDocsInput: wsWithDocs.input_tokens,
  tokenDelta: webSearchData.with_cropped_fetch.token_increment,
  rawHtmlBytes: webSearchData.raw_html_noise_warning.raw_html_bytes,
  estRawTokens: wsRawTokens,
  compressionRatio: wsWithDocs.input_tokens > 0 ? Number((wsRawTokens / wsWithDocs.input_tokens).toFixed(1)) : 1,
};

const VISION_EVAL_METRICS = {
  groundTruth: visionEvalData.ground_truth,
  failureAnalysis: visionEvalData.failure_analysis,
  v1PassIds: visionEvalData.rounds.v1.results.filter((r) => r.pass).map((r) => r.id),
  v1: {
    score: visionEvalData.rounds.v1.score,
    total: visionEvalData.rounds.v1.total,
    costUsd: visionEvalData.rounds.v1.total_cost_usd,
  },
  v2: {
    score: visionEvalData.rounds.v2.score,
    total: visionEvalData.rounds.v2.total,
    costUsd: visionEvalData.rounds.v2.total_cost_usd,
  },
  costDeltaUsd: Number(
    (visionEvalData.rounds.v2.total_cost_usd - visionEvalData.rounds.v1.total_cost_usd).toFixed(6),
  ),
};

const lastWfStep = workflowTraceData.steps[workflowTraceData.steps.length - 1];

const WORKFLOW_METRICS = {
  totalTokens: lastWfStep?.cumulative_tokens ?? 0,
  totalCostUsd: lastWfStep?.cumulative_cost_usd ?? 0,
  stepCosts: workflowTraceData.steps
    .filter((s) => s.usage_delta)
    .map((s) => ({
      stepIndex: s.step_index,
      title: s.title,
      costUsd: s.usage_delta.cost_usd,
    })),
};

const ocFirstIn = opencodeTraceData.steps.find((s) => s.usage_delta)?.usage_delta?.input_tokens ?? 0;
const piFirstIn = piTraceData.steps.find((s) => s.usage_delta)?.usage_delta?.input_tokens ?? 0;
const ocLast = opencodeTraceData.steps[opencodeTraceData.steps.length - 1];
const piLast = piTraceData.steps[piTraceData.steps.length - 1];
const ocTotalTokens = ocLast?.cumulative_tokens ?? 0;
const piTotalTokens = piLast?.cumulative_tokens ?? 0;

const HARNESS_METRICS = {
  opencode: {
    steps: opencodeTraceData.steps.length,
    firstInputTokens: ocFirstIn,
    totalTokens: ocTotalTokens,
    totalCostUsd: ocLast?.cumulative_cost_usd ?? 0,
    outcome: opencodeTraceData.outcome,
  },
  pi: {
    steps: piTraceData.steps.length,
    firstInputTokens: piFirstIn,
    totalTokens: piTotalTokens,
    totalCostUsd: piLast?.cumulative_cost_usd ?? 0,
    outcome: piTraceData.outcome,
  },
  piSavedTokensPct:
    ocTotalTokens > 0 ? Math.round(((ocTotalTokens - piTotalTokens) / ocTotalTokens) * 100) : 0,
  firstInputRatio:
    piFirstIn > 0 ? Number((ocFirstIn / piFirstIn).toFixed(1)) : 1,
};

const vibeLast = vibeDisasterData.steps[vibeDisasterData.steps.length - 1];
const specLast = specSuccessData.steps[specSuccessData.steps.length - 1];
const vibeTokens = vibeLast?.cumulative_tokens ?? 0;
const specTokens = specLast?.cumulative_tokens ?? 0;
const vibeCost = vibeLast?.cumulative_cost_usd ?? 0;
const specCost = specLast?.cumulative_cost_usd ?? 0;

const VIBE_SPEC_METRICS = {
  vibe: {
    steps: vibeDisasterData.steps.length,
    totalTokens: vibeTokens,
    totalCostUsd: vibeCost,
  },
  spec: {
    steps: specSuccessData.steps.length,
    totalTokens: specTokens,
    totalCostUsd: specCost,
  },
  tokenRatio: specTokens > 0 ? Number((vibeTokens / specTokens).toFixed(1)) : 1,
  costRatio: specCost > 0 ? Number((vibeCost / specCost).toFixed(1)) : 1,
  savedTokensPct:
    vibeTokens > 0 ? Number((((vibeTokens - specTokens) / vibeTokens) * 100).toFixed(1)) : 0,
};

const output = {
  ZH_TOKENIZER_COUNTS,
  BLIND_Q4_METRICS,
  BLIND_ALL_METRICS,
  CACHE_HIT_METRICS,
  CONTEXT_NOISE_METRICS,
  MINI_AGENT_METRICS,
  WEB_SEARCH_METRICS,
  VISION_EVAL_METRICS,
  WORKFLOW_METRICS,
  HARNESS_METRICS,
  VIBE_SPEC_METRICS,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(`Generated ${path.relative(SITE_DIR, OUT_PATH)} (${Buffer.byteLength(JSON.stringify(output, null, 2) + '\n', 'utf8')} bytes)`);
