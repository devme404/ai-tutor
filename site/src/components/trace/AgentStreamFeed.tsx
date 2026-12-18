import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import { assetUrl } from '../../lib/assets.ts';
import type { TraceDocument } from '../../lib/types.ts';
import { RichMarkdown } from '../RichMarkdown.tsx';
import {
  CheckpointBox,
  OutcomeBanner,
  RolePill,
  SemanticStepBody,
  ToolResultViewer,
} from './StepCards.tsx';
import {
  asSpecJson,
  buildStreamTurns,
  summarizeStep,
  tryParseJson,
} from './traceUtils.ts';

export function AgentStreamFeed({
  doc,
  visibleCount,
  streamStepIdx,
  streamProgress,
  snapCurrentStream,
  checkpointAnswers,
  onPickOption,
  onNext,
  onReplayFromStart,
  onSwitchSplit,
  inModal,
}: {
  doc: TraceDocument;
  visibleCount: number;
  streamStepIdx: number | null;
  streamProgress: number;
  snapCurrentStream: () => void;
  checkpointAnswers: Record<string, number>;
  onPickOption: (stepIndex: number, optIdx: number) => void;
  onNext: () => void;
  onReplayFromStart: () => void;
  onSwitchSplit: () => void;
  inModal: boolean;
}) {
  const feedRef = useRef<HTMLDivElement | null>(null);
  const [manualOpen, setManualOpen] = useState<Record<string, boolean>>({});
  const turns = buildStreamTurns(doc.steps, visibleCount);
  const isStreaming = streamStepIdx !== null && streamProgress < 1;

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    const rafId = window.requestAnimationFrame(() => {
      const lastEl = el.lastElementChild as HTMLElement | null;
      if (lastEl && lastEl.offsetHeight > el.clientHeight * 0.85) {
        el.scrollTop = Math.max(0, lastEl.offsetTop - 12);
      } else {
        el.scrollTop = el.scrollHeight;
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [doc.id, visibleCount, streamProgress]);

  const currentLastStep = doc.steps[visibleCount - 1];
  const waitingCheckpoint = Boolean(
    currentLastStep?.checkpoint &&
      checkpointAnswers[`${doc.id}-${currentLastStep.step_index}`] === undefined,
  );

  return (
    <div className="bg-stone-50/40">
      <div
        ref={feedRef}
        className={`relative space-y-3 overflow-y-auto p-4 ${
          inModal ? 'max-h-[64vh]' : 'max-h-[370px]'
        }`}
      >
        {turns.map((turn, tIdx) => {
          const isLastTurn = tIdx === turns.length - 1;

          if (turn.kind === 'user') {
            const s = turn.step;
            const streaming = streamStepIdx === s.step_index && streamProgress < 1;
            const shown = streaming
              ? s.content.slice(0, Math.max(12, Math.ceil(s.content.length * streamProgress)))
              : s.content;
            return (
              <div key={turn.id} className="flex justify-end">
                <div
                  onClick={streaming ? snapCurrentStream : undefined}
                  className="max-w-[92%] rounded-2xl rounded-tr-sm border border-sky-200 bg-sky-50 px-4 py-3 shadow-2xs sm:max-w-[85%]"
                >
                  <div className="mb-1 flex items-center justify-between gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-bold text-sky-900">
                      <User className="h-3 w-3" />
                      你 · 用户指令
                    </span>
                    <span className="font-mono text-sky-700/70">#{s.step_index}</span>
                  </div>
                  <div className="text-xs leading-relaxed text-stone-800">
                    <RichMarkdown content={shown} compact />
                    {streaming && (
                      <span className="anim-cursor-blink ml-0.5 inline-block text-sky-600">▍</span>
                    )}
                  </div>
                </div>
              </div>
            );
          }

          if (turn.kind === 'assistant') {
            const s = turn.step;
            const streaming = streamStepIdx === s.step_index && streamProgress < 1;
            const isActive = s.step_index === visibleCount || isLastTurn;
            const isThink = s.content.trim().startsWith('[思考摘要]');
            const spec = asSpecJson(tryParseJson(s.content));
            const toggleKey = `${doc.id}-${turn.id}`;
            const defaultExpanded = isActive || streaming || !isThink;
            const isOpen = manualOpen[toggleKey] ?? defaultExpanded;

            if (isThink) {
              const clean = s.content.replace(/^\[思考摘要\]\s*/, '').trim();
              const shown = streaming
                ? clean.slice(0, Math.max(18, Math.ceil(clean.length * streamProgress)))
                : clean;
              return (
                <div key={turn.id} className="min-w-0">
                  <div
                    onClick={streaming ? snapCurrentStream : undefined}
                    className={`overflow-hidden rounded-xl border transition ${
                      streaming
                        ? 'border-indigo-300 bg-indigo-50/70 ring-1 ring-indigo-200'
                        : 'border-indigo-200/70 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setManualOpen((prev) => ({ ...prev, [toggleKey]: !isOpen }));
                      }}
                      className="flex w-full flex-wrap items-center justify-between gap-2 bg-indigo-50/60 px-3 py-2 text-left text-xs hover:bg-indigo-50"
                    >
                      <div className="flex items-center gap-2 font-semibold text-indigo-950">
                        {streaming ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                        )}
                        <span>
                          {streaming ? '模型正在思考推理…' : '思考过程'}
                        </span>
                        <span className="font-mono text-[10.5px] text-indigo-700/80">
                          #{s.step_index} ·{' '}
                          {s.usage_delta?.reasoning_tokens
                            ? `${s.usage_delta.reasoning_tokens} thinking tokens`
                            : `${clean.length} 字符`}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700">
                        {isOpen ? '收起' : '展开'}
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="max-h-56 overflow-y-auto border-t border-indigo-100 p-3 text-xs leading-relaxed whitespace-pre-wrap break-words text-stone-700">
                        {shown}
                        {streaming && (
                          <span className="anim-cursor-blink ml-0.5 inline-block text-indigo-600">
                            ▍
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            const shownContent = streaming
              ? s.content.slice(0, Math.max(16, Math.ceil(s.content.length * streamProgress)))
              : s.content;

            return (
              <div
                key={turn.id}
                onClick={streaming ? snapCurrentStream : undefined}
                className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-stone-900 text-white">
                      <Bot className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-bold text-stone-900">
                      {doc.harness || doc.model}
                    </span>
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-stone-500">
                      #{s.step_index}
                    </span>
                    {streaming && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        流式输出中
                      </span>
                    )}
                  </div>
                  {s.usage_delta && (
                    <span className="font-mono text-[10.5px] text-stone-500">
                      +{s.usage_delta.output_tokens}out · {s.usage_delta.total_ms}ms
                    </span>
                  )}
                </div>

                {spec && !streaming ? (
                  <SemanticStepBody step={s} />
                ) : (
                  <div className="text-xs leading-relaxed text-stone-800">
                    <RichMarkdown content={shownContent} compact />
                    {streaming && (
                      <span className="anim-cursor-blink ml-0.5 inline-block text-blue-600">▍</span>
                    )}
                  </div>
                )}
              </div>
            );
          }

          if (turn.kind === 'gui_frame' || turn.kind === 'system_note') {
            const s = turn.step;
            const streaming = streamStepIdx === s.step_index && streamProgress < 1;
            return (
              <div
                key={turn.id}
                onClick={streaming ? snapCurrentStream : undefined}
                className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <RolePill role={s.role} />
                    <span className="font-bold text-stone-900">{s.title}</span>
                  </div>
                  <span className="font-mono text-[10.5px] text-stone-400">#{s.step_index}</span>
                </div>
                {s.screenshot_url && (
                  <div className="mb-2.5 overflow-hidden rounded-xl border border-stone-200 bg-slate-900">
                    <div className="relative aspect-video max-h-[300px] w-full">
                      <img
                        src={assetUrl(s.screenshot_url)}
                        alt={s.title}
                        className="h-full w-full object-contain"
                      />
                      {s.click_point && (s.click_point.x > 0 || s.click_point.y > 0) && (
                        <div
                          style={{
                            left: `${(s.click_point.x / 1280) * 100}%`,
                            top: `${(s.click_point.y / 720) * 100}%`,
                          }}
                          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                        >
                          <div
                            className={`h-7 w-7 rounded-full border-2 shadow-md ${
                              s.click_point.hit_target
                                ? 'border-emerald-400 bg-emerald-500/30'
                                : 'border-rose-400 bg-rose-500/40'
                            }`}
                          />
                          <div
                            className={`mt-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap text-white shadow ${
                              s.click_point.hit_target ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          >
                            ({s.click_point.x}, {s.click_point.y}){' '}
                            {s.click_point.hit_target ? '命中' : '偏移/越权'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div className="rounded-lg bg-stone-50 p-2.5 text-xs text-stone-800">
                  <RichMarkdown
                    content={
                      streaming
                        ? s.content.slice(0, Math.max(16, Math.ceil(s.content.length * streamProgress)))
                        : s.content
                    }
                    compact
                  />
                  {streaming && (
                    <span className="anim-cursor-blink ml-0.5 inline-block text-teal-600">▍</span>
                  )}
                </div>
              </div>
            );
          }

          if (turn.kind === 'standalone_result') {
            const s = turn.result;
            const streaming = streamStepIdx === s.step_index && streamProgress < 1;
            return (
              <div
                key={turn.id}
                onClick={streaming ? snapCurrentStream : undefined}
                className="min-w-0 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <RolePill role={s.role} />
                    <span className="font-bold text-stone-900">{s.title}</span>
                  </div>
                  <span className="font-mono text-[10.5px] text-stone-500">#{s.step_index}</span>
                </div>
                {streaming ? (
                  <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words text-stone-800">
                    {s.content.slice(0, Math.max(24, Math.ceil(s.content.length * streamProgress)))}
                    <span className="anim-cursor-blink ml-0.5 inline-block text-rose-600">▍</span>
                  </div>
                ) : (
                  <SemanticStepBody step={s} />
                )}
              </div>
            );
          }

          if (turn.kind !== 'tool') return null;
          const { call, result } = turn;
          const callSummary = summarizeStep(call);
          const isCallStreaming = streamStepIdx === call.step_index && streamProgress < 1;
          const isResultStreaming = Boolean(result && streamStepIdx === result.step_index && streamProgress < 1);
          const isTurnActive =
            call.step_index === visibleCount || result?.step_index === visibleCount || isLastTurn;
          const hasCheckpoint = Boolean(result?.checkpoint);
          const toggleKey = `${doc.id}-${turn.id}`;
          const isOpen = manualOpen[toggleKey] ?? (isTurnActive || hasCheckpoint);

          const isBlocked = Boolean(result?.content.includes('Guardrail blocked'));
          const statusIcon =
            isCallStreaming || isResultStreaming || !result ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-blue-600" />
            ) : result.truncated_chars ? (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : isBlocked ? (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            ) : result.is_error ? (
              <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            );

          return (
            <div key={turn.id} className="min-w-0 space-y-2">
              <div
                onClick={isCallStreaming || isResultStreaming ? snapCurrentStream : undefined}
                className={`overflow-hidden rounded-xl border bg-white transition ${
                  isTurnActive
                    ? 'border-blue-300 shadow-xs ring-1 ring-blue-100'
                    : 'border-stone-200'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setManualOpen((prev) => ({ ...prev, [toggleKey]: !isOpen }));
                  }}
                  className="flex w-full flex-wrap items-center justify-between gap-2 bg-stone-50/80 px-3 py-2 text-left text-xs hover:bg-stone-100/70"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {statusIcon}
                    <span className="truncate font-mono text-[11.5px] font-bold text-stone-900">
                      {callSummary.label}
                    </span>
                    {callSummary.sub && (
                      <span className="hidden rounded bg-stone-200/70 px-1.5 py-0.5 font-mono text-[10px] text-stone-600 sm:inline">
                        {callSummary.sub}
                      </span>
                    )}
                    {result?.truncated_chars && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        护栏截断 {result.truncated_chars.toLocaleString()} → {result.content.length} 字符
                      </span>
                    )}
                    {isBlocked && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        门禁已拦截
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2 font-mono text-[10.5px] text-stone-500">
                    <span>
                      {result ? `#${call.step_index} → #${result.step_index}` : `#${call.step_index} 执行中`}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-3.5 w-3.5 text-stone-500" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-stone-500" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-stone-200 p-3">
                    <SemanticStepBody step={call} />
                    {result && (
                      <ToolResultViewer
                        key={`${doc.id}-${result.step_index}`}
                        step={result}
                        streamFraction={isResultStreaming ? streamProgress : 1}
                        isStreaming={isResultStreaming}
                      />
                    )}
                  </div>
                )}
              </div>

              {result?.checkpoint && (
                <CheckpointBox
                  checkpoint={result.checkpoint}
                  pickedOption={checkpointAnswers[`${doc.id}-${result.step_index}`]}
                  onPickOption={(optIdx) => onPickOption(result.step_index, optIdx)}
                />
              )}
            </div>
          );
        })}

        {visibleCount >= doc.steps.length && !isStreaming && <OutcomeBanner doc={doc} />}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-white px-4 py-2 text-xs">
        <div className="flex items-center gap-2 text-stone-600">
          <span
            className={`h-2 w-2 rounded-full ${
              isStreaming
                ? 'animate-pulse bg-blue-600'
                : waitingCheckpoint
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
            }`}
          />
          <span className="font-semibold text-stone-800">
            {isStreaming
              ? `正在流式输出步骤 #${streamStepIdx}…（点击卡片可立即补全）`
              : waitingCheckpoint
                ? `等待你在 #${currentLastStep?.step_index} 决策断点作出选择`
                : `已展示第 ${visibleCount} / ${doc.steps.length} 步`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {visibleCount < doc.steps.length && (
            <button
              type="button"
              onClick={onNext}
              className="rounded-md bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-stone-700"
            >
              继续输出下一步 →
            </button>
          )}
          <button
            type="button"
            onClick={onReplayFromStart}
            className="rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
          >
            从头流式回放
          </button>
          <button
            type="button"
            onClick={onSwitchSplit}
            className="rounded-md border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-100"
          >
            查看分栏大纲
          </button>
        </div>
      </div>
    </div>
  );
}
