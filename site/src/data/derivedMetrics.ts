import blindTestData from '../fixtures/01-blind-test.json';
import tokenizerData from '../fixtures/01-tokenizer-moe.json';
import visionEvalData from '../fixtures/05-vision-eval.json';
import workflowTraceData from '../fixtures/05-workflow-trace.json';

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
