export interface NormalizedUsage {
  input_tokens: number;
  cached_tokens: number;
  cache_write_tokens?: number;
  output_tokens: number;
  reasoning_tokens?: number;
  cost_usd: number;
  ttft_ms: number;
  total_ms: number;
}

export interface TraceDocument {
  id: string;
  title: string;
  subtitle: string;
  kind: 'mini-agent' | 'harness' | 'vibe-vs-spec' | 'computer-use' | 'workflow';
  model: string;
  harness?: string;
  outcome: 'success' | 'failed';
  outcome_summary: string;
  recorded_at: string;
  steps: TraceStep[];
}

export interface TraceStep {
  step_index: number;
  role: 'user' | 'assistant' | 'tool_call' | 'tool_result' | 'system_note' | 'gui_frame';
  title: string;
  content: string;
  tool_name?: string;
  tool_args?: Record<string, unknown>;
  is_error?: boolean;
  truncated_chars?: number;
  usage_delta?: NormalizedUsage;
  cumulative_tokens: number;
  cumulative_cost_usd: number;
  screenshot_url?: string;
  click_point?: {
    x: number;
    y: number;
    intended_label: string;
    hit_target: boolean;
  };
  checkpoint?: {
    question: string;
    options: string[];
    recommended_index: number;
    explanation: string;
  };
}
