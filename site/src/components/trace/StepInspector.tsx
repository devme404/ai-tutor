import { useEffect, useState } from 'react';
import { Code2, Link2 } from 'lucide-react';
import { assetUrl } from '../../lib/assets.ts';
import type { TraceDocument, TraceStep } from '../../lib/types.ts';
import { CodeBlock } from '../CodeBlock.tsx';
import { CheckpointBox, RolePill, SemanticStepBody } from './StepCards.tsx';
import { summarizeStep, tryFormatJson } from './traceUtils.ts';

export function StepInspector({
  doc,
  step,
  pairedCall,
  onJumpToStep,
  pickedOption,
  onPickOption,
}: {
  doc: TraceDocument;
  step: TraceStep;
  pairedCall: TraceStep | null;
  onJumpToStep: (idx: number) => void;
  pickedOption?: number;
  onPickOption: (idx: number) => void;
}) {
  const [showRawJson, setShowRawJson] = useState(false);

  useEffect(() => {
    setShowRawJson(false);
  }, [doc.id, step.step_index]);

  const rawFormatted = tryFormatJson(step.content);
  const canShowRaw = step.role === 'tool_call' || rawFormatted !== null;

  return (
    <div className="anim-fade-slide min-w-0 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-bold text-stone-400">#{step.step_index}</span>
          <RolePill role={step.role} />
          <h5 className="text-[13px] font-bold text-stone-900">{step.title}</h5>
          {step.truncated_chars && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              护栏已截断 {step.truncated_chars.toLocaleString()} 字符
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] text-stone-600">
          {step.usage_delta && (
            <>
              <span className="rounded bg-stone-100 px-1.5 py-0.5">
                +{step.usage_delta.input_tokens.toLocaleString()}in
                {step.usage_delta.cached_tokens > 0
                  ? ` (${step.usage_delta.cached_tokens.toLocaleString()}cached)`
                  : ''}
              </span>
              <span className="rounded bg-stone-100 px-1.5 py-0.5">
                +{step.usage_delta.output_tokens}out
                {step.usage_delta.reasoning_tokens
                  ? ` (${step.usage_delta.reasoning_tokens}think)`
                  : ''}
              </span>
              {step.usage_delta.total_ms > 0 && (
                <span className="rounded bg-stone-100 px-1.5 py-0.5">
                  {step.usage_delta.total_ms}ms
                </span>
              )}
            </>
          )}
          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-800">
            累计 {step.cumulative_tokens.toLocaleString()}t
          </span>
          {canShowRaw && (
            <button
              type="button"
              onClick={() => setShowRawJson((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-stone-200 bg-white px-1.5 py-0.5 font-sans text-[10.5px] font-semibold text-stone-600 hover:bg-stone-100"
            >
              <Code2 className="h-3 w-3" />
              {showRawJson ? '语义视图' : '原始 JSON'}
            </button>
          )}
        </div>
      </div>

      {pairedCall && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-1.5 text-stone-700">
            <Link2 className="h-3.5 w-3.5 shrink-0 text-stone-400" />
            <span className="shrink-0 font-semibold text-stone-500">
              关联调用 #{pairedCall.step_index}：
            </span>
            <code className="truncate font-mono text-[11px] font-semibold text-stone-900">
              {summarizeStep(pairedCall).label}
            </code>
          </div>
          <button
            type="button"
            onClick={() => onJumpToStep(pairedCall.step_index)}
            className="shrink-0 text-[11px] font-bold text-blue-600 hover:text-blue-800"
          >
            回看调用 →
          </button>
        </div>
      )}

      {step.screenshot_url && (
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-slate-900">
          <div className="relative aspect-video max-h-[340px] w-full">
            <img
              src={assetUrl(step.screenshot_url)}
              alt={step.title}
              className="h-full w-full object-contain"
            />
            {step.click_point && (step.click_point.x > 0 || step.click_point.y > 0) && (
              <div
                style={{
                  left: `${(step.click_point.x / 1280) * 100}%`,
                  top: `${(step.click_point.y / 720) * 100}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div
                  className={`h-7 w-7 rounded-full border-2 shadow-md ${
                    step.click_point.hit_target
                      ? 'border-emerald-400 bg-emerald-500/30'
                      : 'border-rose-400 bg-rose-500/40'
                  }`}
                />
                <div
                  className={`mt-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap text-white shadow ${
                    step.click_point.hit_target ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                >
                  ({step.click_point.x}, {step.click_point.y}){' '}
                  {step.click_point.hit_target ? '命中' : '偏移/越权'}
                </div>
              </div>
            )}
          </div>
          {step.click_point && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700">
              <span>
                <strong>目标控件：</strong>
                {step.click_point.intended_label}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  step.click_point.hit_target
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {step.click_point.hit_target ? '安全命中目标' : '安全越权 / 误点风险'}
              </span>
            </div>
          )}
        </div>
      )}

      {showRawJson && rawFormatted !== null ? (
        <CodeBlock code={rawFormatted} language="json" title="原始 JSON 载荷" compact wrap />
      ) : (
        <SemanticStepBody key={`${doc.id}-${step.step_index}`} step={step} />
      )}

      {step.checkpoint && (
        <CheckpointBox
          checkpoint={step.checkpoint}
          pickedOption={pickedOption}
          onPickOption={onPickOption}
        />
      )}
    </div>
  );
}
