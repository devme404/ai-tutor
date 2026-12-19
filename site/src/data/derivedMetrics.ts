import blindTestData from '../fixtures/01-blind-test.json' with { type: 'json' };
import tokenizerData from '../fixtures/01-tokenizer-moe.json' with { type: 'json' };
import opencodeTraceData from '../fixtures/03-harness-opencode.json' with { type: 'json' };
import piTraceData from '../fixtures/03-harness-pi.json' with { type: 'json' };
import specSuccessData from '../fixtures/04-spec-success.json' with { type: 'json' };
import vibeDisasterData from '../fixtures/04-vibe-disaster.json' with { type: 'json' };
import visionEvalData from '../fixtures/05-vision-eval.json' with { type: 'json' };
import workflowTraceData from '../fixtures/05-workflow-trace.json' with { type: 'json' };

const zhSample = tokenizerData.samples.find((s) => s.id === 'zh-spec') ?? tokenizerData.samples[1];
const dsCount = zhSample.tokenizers.deepseek_flash_measured.token_count;
const o200kCount = zhSample.tokenizers.o200k_base.token_count;
const cl100kCount = zhSample.tokenizers.cl100k_base.token_count;

export const ZH_TOKENIZER_COUNTS = {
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

export interface BlindQ4SlotMetric {
  slot: string;
  model: string;
  reasoningEffort: string;
  label: string;
  charCount: number;
  reasoningTokens: number;
  costUsd: number;
  totalMs: number;
  totalSecStr: string;
  isCorrect: boolean;
}

const q4Slots: BlindQ4SlotMetric[] = q4Question.responses.map((r) => ({
  slot: r.slot,
  model: r.model,
  reasoningEffort: r.reasoning_effort,
  label: r.label,
  charCount: r.content.length,
  reasoningTokens: r.normalized_usage.reasoning_tokens ?? 0,
  costUsd: r.normalized_usage.cost_usd,
  totalMs: r.normalized_usage.total_ms,
  totalSecStr: (r.normalized_usage.total_ms / 1000).toFixed(1),
  isCorrect: Boolean((r as { is_correct?: boolean }).is_correct ?? true),
}));

export const BLIND_Q4_METRICS = {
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

export const VISION_EVAL_METRICS = {
  groundTruth: visionEvalData.ground_truth,
  failureAnalysis: visionEvalData.failure_analysis,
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

export const WORKFLOW_METRICS = {
  totalTokens: lastWfStep?.cumulative_tokens ?? 0,
  totalCostUsd: lastWfStep?.cumulative_cost_usd ?? 0,
  stepCosts: workflowTraceData.steps
    .filter((s) => s.usage_delta)
    .map((s) => ({
      stepIndex: s.step_index,
      title: s.title,
      costUsd: s.usage_delta!.cost_usd,
    })),
};

const ocFirstIn = opencodeTraceData.steps.find((s) => s.usage_delta)?.usage_delta?.input_tokens ?? 0;
const piFirstIn = piTraceData.steps.find((s) => s.usage_delta)?.usage_delta?.input_tokens ?? 0;
const ocLast = opencodeTraceData.steps[opencodeTraceData.steps.length - 1];
const piLast = piTraceData.steps[piTraceData.steps.length - 1];
const ocTotalTokens = ocLast?.cumulative_tokens ?? 0;
const piTotalTokens = piLast?.cumulative_tokens ?? 0;

export const HARNESS_METRICS = {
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

export const VIBE_SPEC_METRICS = {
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
