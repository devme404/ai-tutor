import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Maximize2,
  PanelLeft,
  Pause,
  Play,
  Radio,
  RotateCcw,
} from 'lucide-react';
import { markLabExplored } from '../lib/progress.ts';
import type { TraceDocument } from '../lib/types.ts';
import { CompareModal, shouldAutoOpenModal, useInsideModal } from './CompareModal.tsx';
import { AgentStreamFeed } from './trace/AgentStreamFeed.tsx';
import { OutcomeBanner, PipelineStrip, TokenSparkline } from './trace/StepCards.tsx';
import { StepInspector } from './trace/StepInspector.tsx';
import { findPairedCallStep, summarizeStep, type StreamSpeed } from './trace/traceUtils.ts';

type PresetKey = 'mini-agent' | 'harness' | 'computer-use' | 'vibe-vs-spec' | 'workflow';

const presetCache = new Map<PresetKey, TraceDocument[]>();

const PRESET_LOADERS: Record<PresetKey, () => Promise<TraceDocument[]>> = {
  'mini-agent': async () => {
    const [broken, safe] = await Promise.all([
      import('../fixtures/03-mini-agent-broken.json'),
      import('../fixtures/03-mini-agent-safe.json'),
    ]);
    return [broken.default as TraceDocument, safe.default as TraceDocument];
  },
  harness: async () => {
    const [oc, pi] = await Promise.all([
      import('../fixtures/03-harness-opencode.json'),
      import('../fixtures/03-harness-pi.json'),
    ]);
    return [oc.default as TraceDocument, pi.default as TraceDocument];
  },
  'computer-use': async () => {
    const cu = await import('../fixtures/03-computer-use.json');
    return [cu.default as TraceDocument];
  },
  'vibe-vs-spec': async () => {
    const [vibe, spec] = await Promise.all([
      import('../fixtures/04-vibe-disaster.json'),
      import('../fixtures/04-spec-success.json'),
    ]);
    return [vibe.default as TraceDocument, spec.default as TraceDocument];
  },
  workflow: async () => {
    const wf = await import('../fixtures/05-workflow-trace.json');
    return [wf.default as TraceDocument];
  },
};

export interface TraceViewerProps {
  preset?: PresetKey;
  docs?: TraceDocument[];
  initialDocIdx?: number;
  initialVisibleSteps?: number;
  autoStartPlay?: boolean;
}

export function TraceViewer({
  preset,
  docs,
  initialDocIdx = 0,
  initialVisibleSteps,
  autoStartPlay = false,
}: TraceViewerProps) {
  const resolvedPreset: PresetKey = preset ?? 'mini-agent';
  const [loadedDocs, setLoadedDocs] = useState<TraceDocument[] | null>(() => {
    if (docs) return docs;
    return presetCache.get(resolvedPreset) ?? null;
  });
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (docs) {
      setLoadedDocs(docs);
      setLoadError(null);
      return;
    }

    const cached = presetCache.get(resolvedPreset);
    if (cached) {
      setLoadedDocs(cached);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoadedDocs(null);
    setLoadError(null);

    PRESET_LOADERS[resolvedPreset]()
      .then((result) => {
        presetCache.set(resolvedPreset, result);
        if (!cancelled) {
          setLoadedDocs(result);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : '轨迹数据加载失败');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [docs, resolvedPreset]);

  const list = docs ?? loadedDocs;

  if (loadError) {
    return (
      <div className="not-prose my-6 rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center text-sm text-rose-800 shadow-xs">
        <p className="font-bold">加载实录轨迹数据失败</p>
        <p className="mt-1 text-xs text-rose-700">{loadError}</p>
      </div>
    );
  }

  if (!list || list.length === 0) {
    return (
      <div className="not-prose my-6 flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-stone-50/80 px-6 py-10 text-center shadow-xs">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-stone-800" />
        <p className="mt-3 text-sm font-semibold text-stone-700">正在加载实录轨迹数据…</p>
        <p className="mt-1 text-xs text-stone-500">按需加载轨迹预设：{resolvedPreset}</p>
      </div>
    );
  }

  return (
    <TraceViewerLoaded
      list={list}
      preset={resolvedPreset}
      initialDocIdx={initialDocIdx}
      initialVisibleSteps={initialVisibleSteps}
      autoStartPlay={autoStartPlay}
    />
  );
}

interface TraceViewerLoadedProps {
  list: TraceDocument[];
  preset: PresetKey;
  initialDocIdx: number;
  initialVisibleSteps?: number;
  autoStartPlay: boolean;
}

function TraceViewerLoaded({
  list,
  preset,
  initialDocIdx,
  initialVisibleSteps,
  autoStartPlay,
}: TraceViewerLoadedProps) {
  const insideModal = useInsideModal();
  const [activeDocIdx, setActiveDocIdx] = useState(initialDocIdx);
  const [visibleStepsMap, setVisibleStepsMap] = useState<Record<string, number>>(() => {
    const first = list[initialDocIdx] ?? list[0];
    if (initialVisibleSteps && first) {
      return { [first.id]: Math.min(first.steps.length, initialVisibleSteps) };
    }
    return {};
  });
  const [checkpointAnswers, setCheckpointAnswers] = useState<Record<string, number>>({});
  const [autoPlay, setAutoPlay] = useState(autoStartPlay);
  const [viewMode, setViewMode] = useState<'stream' | 'split'>('stream');
  const [streamSpeed, setStreamSpeed] = useState<StreamSpeed>('1x');
  const [streamStepIdx, setStreamStepIdx] = useState<number | null>(null);
  const [streamProgress, setStreamProgress] = useState(1);
  const [streamRunId, setStreamRunId] = useState(0);
  const [modalOpen, setModalOpen] = useState(() => !insideModal && shouldAutoOpenModal('trace'));

  const doc = list[activeDocIdx] ?? list[0];
  const visibleCount = visibleStepsMap[doc.id] ?? Math.min(2, doc.steps.length);

  const startStreamingStep = (stepIdx: number, speed: StreamSpeed = streamSpeed) => {
    if (speed === 'instant') {
      setStreamStepIdx(null);
      setStreamProgress(1);
      return;
    }
    setStreamStepIdx(stepIdx);
    setStreamProgress(0);
    setStreamRunId((r) => r + 1);
  };

  useEffect(() => {
    const target = list[initialDocIdx] ?? list[0];
    setActiveDocIdx(initialDocIdx);
    const nextVis =
      target && initialVisibleSteps !== undefined
        ? Math.min(target.steps.length, initialVisibleSteps)
        : Math.min(2, target?.steps.length ?? 1);
    if (target && initialVisibleSteps !== undefined) {
      setVisibleStepsMap((prev) => ({
        ...prev,
        [target.id]: nextVis,
      }));
    }
    setAutoPlay(autoStartPlay);
    startStreamingStep(nextVis, streamSpeed);
  }, [preset, initialDocIdx, initialVisibleSteps, autoStartPlay]);

  useEffect(() => {
    if (streamRunId === 0 || streamStepIdx === null) return;
    if (streamSpeed === 'instant') {
      setStreamProgress(1);
      setStreamStepIdx(null);
      return;
    }
    const targetStep = doc.steps[streamStepIdx - 1];
    const len = targetStep?.content.length ?? 80;
    const durationMs =
      streamSpeed === '2x'
        ? 360
        : Math.min(800, Math.max(380, Math.round(len * 0.8)));
    const ticksNeeded = Math.max(8, Math.round(durationMs / 35));
    const stepDelta = 1 / ticksNeeded;
    const timer = setInterval(() => {
      setStreamProgress((prev) => {
        const next = Math.min(1, prev + stepDelta);
        if (next >= 1) {
          clearInterval(timer);
          setStreamStepIdx(null);
        }
        return next;
      });
    }, 35);
    return () => clearInterval(timer);
  }, [streamRunId]);

  const setVisible = (n: number, opts?: { stream?: boolean }) => {
    const clamped = Math.max(1, Math.min(doc.steps.length, n));
    setVisibleStepsMap((prev) => ({ ...prev, [doc.id]: clamped }));
    markLabExplored('agent-loop');
    if (opts?.stream !== false) {
      startStreamingStep(clamped, streamSpeed);
    } else {
      setStreamStepIdx(null);
      setStreamProgress(1);
    }
  };

  useEffect(() => {
    if (!autoPlay) return;
    if (streamStepIdx !== null && streamProgress < 1) return;
    if (visibleCount >= doc.steps.length) {
      setAutoPlay(false);
      return;
    }
    const lastVisible = doc.steps[visibleCount - 1];
    if (
      lastVisible?.checkpoint &&
      checkpointAnswers[`${doc.id}-${lastVisible.step_index}`] === undefined
    ) {
      setAutoPlay(false);
      return;
    }
    const delayMs = streamSpeed === '2x' ? 160 : streamSpeed === 'instant' ? 350 : 280;
    const timer = setTimeout(() => {
      setVisible(visibleCount + 1);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [autoPlay, visibleCount, streamStepIdx, streamProgress, streamSpeed, doc, checkpointAnswers]);

  const replayFromStart = () => {
    markLabExplored('agent-loop');
    setVisible(1, { stream: true });
    setAutoPlay(true);
  };

  const snapCurrentStream = () => {
    setStreamStepIdx(null);
    setStreamProgress(1);
  };

  const workspaceProps = {
    list,
    doc,
    activeDocIdx,
    setActiveDocIdx: (idx: number) => {
      setAutoPlay(false);
      setActiveDocIdx(idx);
      const nextDoc = list[idx];
      const nextVis = visibleStepsMap[nextDoc.id] ?? Math.min(2, nextDoc.steps.length);
      startStreamingStep(nextVis, streamSpeed);
      markLabExplored('agent-loop');
    },
    visibleCount,
    setVisible,
    checkpointAnswers,
    onPickOption: (stepIndex: number, optIdx: number) =>
      setCheckpointAnswers((prev) => ({
        ...prev,
        [`${doc.id}-${stepIndex}`]: optIdx,
      })),
    autoPlay,
    setAutoPlay,
    replayFromStart,
    viewMode,
    setViewMode,
    streamSpeed,
    setStreamSpeed: (sp: StreamSpeed) => {
      setStreamSpeed(sp);
      if (sp === 'instant') snapCurrentStream();
    },
    streamStepIdx,
    streamProgress,
    snapCurrentStream,
  };

  return (
    <>
      <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        <TraceWorkspace
          {...workspaceProps}
          inModal={insideModal}
          onOpenModal={!insideModal ? () => setModalOpen(true) : undefined}
        />
      </div>

      {!insideModal && (
        <CompareModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={`Agent 流式执行全屏回放 · ${doc.title}`}
          subtitle={doc.subtitle}
        >
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
            <TraceWorkspace {...workspaceProps} inModal />
          </div>
        </CompareModal>
      )}
    </>
  );
}

interface TraceWorkspaceProps {
  list: TraceDocument[];
  doc: TraceDocument;
  activeDocIdx: number;
  setActiveDocIdx: (idx: number) => void;
  visibleCount: number;
  setVisible: (n: number, opts?: { stream?: boolean }) => void;
  checkpointAnswers: Record<string, number>;
  onPickOption: (stepIndex: number, optIdx: number) => void;
  autoPlay: boolean;
  setAutoPlay: Dispatch<SetStateAction<boolean>>;
  replayFromStart: () => void;
  viewMode: 'stream' | 'split';
  setViewMode: (m: 'stream' | 'split') => void;
  streamSpeed: StreamSpeed;
  setStreamSpeed: (s: StreamSpeed) => void;
  streamStepIdx: number | null;
  streamProgress: number;
  snapCurrentStream: () => void;
  inModal?: boolean;
  onOpenModal?: () => void;
}

function TraceWorkspace({
  list,
  doc,
  activeDocIdx,
  setActiveDocIdx,
  visibleCount,
  setVisible,
  checkpointAnswers,
  onPickOption,
  autoPlay,
  setAutoPlay,
  replayFromStart,
  viewMode,
  setViewMode,
  streamSpeed,
  setStreamSpeed,
  streamStepIdx,
  streamProgress,
  snapCurrentStream,
  inModal = false,
  onOpenModal,
}: TraceWorkspaceProps) {
  const currentLastStep = doc.steps[visibleCount - 1] ?? doc.steps[0];
  const maxTokens = Math.max(1, doc.steps[doc.steps.length - 1]?.cumulative_tokens ?? 1);
  const currentTokens = currentLastStep?.cumulative_tokens ?? 0;
  const currentCost = currentLastStep?.cumulative_cost_usd ?? 0;
  const progressPct = Math.min(100, Math.round((currentTokens / maxTokens) * 100));

  const dualCompare =
    list.length === 2
      ? (() => {
          const t0 = Math.max(1, list[0].steps[list[0].steps.length - 1]?.cumulative_tokens ?? 1);
          const t1 = Math.max(1, list[1].steps[list[1].steps.length - 1]?.cumulative_tokens ?? 1);
          const bigger = Math.max(t0, t1);
          const smaller = Math.min(t0, t1);
          const ratio = (bigger / smaller).toFixed(1);
          const savedPct = Math.round(((bigger - smaller) / bigger) * 100);
          return { t0, t1, bigger, ratio, savedPct };
        })()
      : null;

  return (
    <div>
      {list.length > 1 && (
        <div className="border-b border-stone-200 bg-stone-50/90 p-3">
          {dualCompare && (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-xs ring-1 ring-stone-200">
              <span className="font-bold text-stone-800">双轨实测消耗对比</span>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700">
                差距 {dualCompare.ratio}×（较省方案减少 {dualCompare.savedPct}% Token）
              </span>
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {list.map((item, idx) => {
              const finalTok = item.steps[item.steps.length - 1]?.cumulative_tokens ?? 0;
              const finalCost = item.steps[item.steps.length - 1]?.cumulative_cost_usd ?? 0;
              const isSelected = idx === activeDocIdx;
              const barPct = dualCompare
                ? Math.max(4, Math.round((finalTok / dualCompare.bigger) * 100))
                : 100;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveDocIdx(idx)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    isSelected
                      ? 'border-blue-600 bg-white shadow-xs ring-1 ring-blue-600'
                      : 'border-stone-200 bg-stone-100/70 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900">{item.title}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.outcome === 'success'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {item.outcome === 'success' ? '通过' : '未收敛'}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-stone-600">
                    <span>{item.steps.length} 步</span>
                    <span>
                      累计 <strong>{finalTok.toLocaleString()}</strong> tokens
                    </span>
                    <span>${finalCost.toFixed(4)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                    <div
                      style={{ width: `${barPct}%` }}
                      className={`h-full ${item.outcome === 'failed' ? 'bg-rose-500' : 'bg-emerald-500'}`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="border-b border-stone-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold text-stone-900">{doc.title}</h4>
              {doc.harness && (
                <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-700">
                  {doc.harness}
                </code>
              )}
              <code className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">
                {doc.model}
              </code>
            </div>
            <p className="mt-0.5 text-xs text-stone-500">{doc.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode('stream')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                  viewMode === 'stream' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Radio className="h-3 w-3" />
                流式会话
              </button>
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                  viewMode === 'split' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <PanelLeft className="h-3 w-3" />
                分栏追踪
              </button>
            </div>

            {viewMode === 'stream' && (
              <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 font-mono text-[10.5px]">
                {(['1x', '2x', 'instant'] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setStreamSpeed(sp)}
                    className={`rounded px-1.5 py-0.5 font-bold transition ${
                      streamSpeed === sp
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    {sp === 'instant' ? '瞬时' : sp}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setVisible(visibleCount - 1, { stream: false });
              }}
              disabled={visibleCount <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              上一步
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setVisible(visibleCount + 1);
              }}
              disabled={visibleCount >= doc.steps.length}
              className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-stone-700 disabled:opacity-40"
            >
              下一步 ({visibleCount}/{doc.steps.length})
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                markLabExplored('agent-loop');
                setAutoPlay((v) => !v);
              }}
              disabled={visibleCount >= doc.steps.length && !autoPlay}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                autoPlay ? 'bg-amber-500 text-white' : 'bg-blue-600 text-white hover:bg-blue-700'
              } disabled:opacity-40`}
            >
              {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {autoPlay ? '暂停' : '流式播放'}
            </button>
            <button
              type="button"
              onClick={replayFromStart}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              title="从第 1 步开始流式重播"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">从头回放</span>
            </button>

            {!inModal && onOpenModal && (
              <button
                type="button"
                onClick={onOpenModal}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                title="在 95% 视口大浮窗中查看"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                浮窗大屏
              </button>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/90 px-3 py-2">
          <PipelineStrip doc={doc} currentStep={currentLastStep} />

          <div className="flex items-center gap-3 text-[11px] text-stone-600">
            <span>
              累计 <strong className="text-stone-900">{currentTokens.toLocaleString()}</strong> /{' '}
              {maxTokens.toLocaleString()}t ({progressPct}%)
            </span>
            <span className="font-mono font-bold text-stone-800">${currentCost.toFixed(5)}</span>
            <TokenSparkline list={list} activeIdx={activeDocIdx} visibleCount={visibleCount} />
          </div>
        </div>
      </div>

      {viewMode === 'stream' ? (
        <AgentStreamFeed
          doc={doc}
          visibleCount={visibleCount}
          streamStepIdx={streamStepIdx}
          streamProgress={streamProgress}
          snapCurrentStream={snapCurrentStream}
          checkpointAnswers={checkpointAnswers}
          onPickOption={onPickOption}
          onNext={() => {
            setAutoPlay(false);
            setVisible(visibleCount + 1);
          }}
          onReplayFromStart={replayFromStart}
          onSwitchSplit={() => setViewMode('split')}
          inModal={inModal}
        />
      ) : (
        <div className="grid lg:grid-cols-12">
          <aside
            className={`overflow-y-auto border-b border-stone-200 bg-stone-50/70 p-2 lg:col-span-4 lg:border-r lg:border-b-0 ${
              inModal ? 'max-h-[340px] lg:max-h-[68vh]' : 'max-h-[300px] lg:max-h-[620px]'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between px-2 text-[10px] font-bold tracking-wide text-stone-500 uppercase">
              <span>执行步骤大纲（共 {doc.steps.length} 步）</span>
              <span>点击任意步直达</span>
            </div>
            <div className="relative space-y-1 border-l border-stone-200 pl-2">
              {doc.steps.map((s) => {
                const isCur = s.step_index === visibleCount;
                const isSeen = s.step_index <= visibleCount;
                const summary = summarizeStep(s);
                const cpAnswered =
                  s.checkpoint && checkpointAnswers[`${doc.id}-${s.step_index}`] !== undefined;
                const stepIn = s.usage_delta?.input_tokens ?? 0;
                const stepOut = s.usage_delta?.output_tokens ?? 0;
                const hasDelta = Boolean(s.usage_delta && (stepIn > 0 || stepOut > 0));

                const dotColor =
                  summary.tone === 'err'
                    ? 'bg-rose-500'
                    : summary.tone === 'ok'
                      ? 'bg-emerald-500'
                      : summary.tone === 'warn'
                        ? 'bg-amber-500'
                        : summary.tone === 'edit' || summary.tone === 'write'
                          ? 'bg-violet-500'
                          : summary.tone === 'think'
                            ? 'bg-indigo-400'
                            : 'bg-sky-500';

                return (
                  <button
                    key={s.step_index}
                    type="button"
                    onClick={() => {
                      setAutoPlay(false);
                      setVisible(s.step_index);
                    }}
                    className={`group relative flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                      isCur
                        ? 'border-l-2 border-blue-600 bg-white shadow-2xs ring-1 ring-blue-200'
                        : isSeen
                          ? 'hover:bg-white/90'
                          : 'opacity-55 hover:bg-white/70 hover:opacity-90'
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        isCur ? 'bg-blue-600 ring-2 ring-blue-200' : dotColor
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`truncate text-[11.5px] font-bold ${
                            isCur ? 'text-blue-900' : 'text-stone-800'
                          }`}
                        >
                          <span className="mr-1 font-mono text-[10px] font-semibold text-stone-400">
                            #{s.step_index}
                          </span>
                          {summary.label}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          {s.checkpoint && (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-bold ${
                                cpAnswered
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                              }`}
                            >
                              {cpAnswered ? (
                                <Check className="h-2.5 w-2.5" />
                              ) : (
                                <Flag className="h-2.5 w-2.5" />
                              )}
                              断点
                            </span>
                          )}
                          {s.truncated_chars && (
                            <span className="rounded bg-emerald-100 px-1 py-0.5 text-[9px] font-bold text-emerald-800">
                              截断
                            </span>
                          )}
                          {!s.checkpoint && !s.truncated_chars && hasDelta && (
                            <span className="font-mono text-[10px] text-stone-400">
                              +
                              {stepIn + stepOut > 999
                                ? `${((stepIn + stepOut) / 1000).toFixed(1)}k`
                                : stepIn + stepOut}
                            </span>
                          )}
                        </div>
                      </div>
                      {summary.sub && (
                        <div className="mt-0.5 truncate font-mono text-[10px] text-stone-500">
                          {summary.sub}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <div
            className={`min-w-0 space-y-3 overflow-y-auto bg-white p-4 lg:col-span-8 ${
              inModal ? 'lg:max-h-[68vh]' : 'max-h-[620px]'
            }`}
          >
            <StepInspector
              doc={doc}
              step={currentLastStep}
              pairedCall={findPairedCallStep(doc.steps, currentLastStep)}
              onJumpToStep={(idx) => {
                setAutoPlay(false);
                setVisible(idx);
              }}
              pickedOption={checkpointAnswers[`${doc.id}-${currentLastStep.step_index}`]}
              onPickOption={(optIdx) => onPickOption(currentLastStep.step_index, optIdx)}
            />

            {visibleCount >= doc.steps.length && <OutcomeBanner doc={doc} />}
          </div>
        </div>
      )}
    </div>
  );
}
