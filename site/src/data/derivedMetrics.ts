import metrics from './derivedMetrics.generated.json' with { type: 'json' };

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

export interface BlindSlotMetric {
  slot: string;
  model: string;
  reasoningEffort: string;
  label: string;
  charCount: number;
  reasoningTokens: number;
  costUsd: number;
  totalMs: number;
  totalSecStr: string;
  isCorrect?: boolean;
  jsonValid?: boolean;
}

export interface BlindQuestionMetric {
  id: string;
  title: string;
  category: string;
  slots: BlindSlotMetric[];
  bySlot: {
    A: BlindSlotMetric;
    B: BlindSlotMetric;
    C: BlindSlotMetric;
  };
}

export const ZH_TOKENIZER_COUNTS = metrics.ZH_TOKENIZER_COUNTS;
export const BLIND_Q4_METRICS = metrics.BLIND_Q4_METRICS as {
  title: string;
  trapSummary: string;
  recommendedNote: string;
  slots: BlindQ4SlotMetric[];
  bySlot: {
    A: BlindQ4SlotMetric;
    B: BlindQ4SlotMetric;
    C: BlindQ4SlotMetric;
  };
};
export const BLIND_ALL_METRICS = metrics.BLIND_ALL_METRICS as {
  q1: BlindQuestionMetric;
  q2: BlindQuestionMetric;
  q3: BlindQuestionMetric;
  q4: BlindQuestionMetric;
  q3Overthinking: {
    reasoningRatio: number;
    costRatio: number;
    timeRatio: number;
  };
  q2Overkill: {
    costRatio: number;
    timeRatio: number;
  };
  q1ProCostUsd: number;
  q1FlashCostUsd: number;
  q1ProSecStr: string;
  q1FlashSecStr: string;
};
export const CACHE_HIT_METRICS = metrics.CACHE_HIT_METRICS;
export const CONTEXT_NOISE_METRICS = metrics.CONTEXT_NOISE_METRICS;
export const MINI_AGENT_METRICS = metrics.MINI_AGENT_METRICS;
export const WEB_SEARCH_METRICS = metrics.WEB_SEARCH_METRICS;
export const VISION_EVAL_METRICS = metrics.VISION_EVAL_METRICS;
export const WORKFLOW_METRICS = metrics.WORKFLOW_METRICS;
export const HARNESS_METRICS = metrics.HARNESS_METRICS;
export const VIBE_SPEC_METRICS = metrics.VIBE_SPEC_METRICS;
