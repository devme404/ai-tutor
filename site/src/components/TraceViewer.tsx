import { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Code2,
  Copy,
  Crosshair,
  FileCode2,
  FileEdit,
  FilePlus2,
  FileText,
  Flag,
  FolderSearch,
  GitBranch,
  Link2,
  Loader2,
  Maximize2,
  PanelLeft,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  User,
  WrapText,
  Wrench,
  XCircle,
} from 'lucide-react';
import { assetUrl } from '../lib/assets.ts';
import { markLabExplored } from '../lib/progress.ts';
import type { TraceDocument, TraceStep } from '../lib/types.ts';
import { CodeBlock } from './CodeBlock.tsx';
import { CompareModal, shouldAutoOpenModal } from './CompareModal.tsx';
import { RichMarkdown } from './RichMarkdown.tsx';

import miniBroken from '../fixtures/03-mini-agent-broken.json';
import miniSafe from '../fixtures/03-mini-agent-safe.json';
import harnessOc from '../fixtures/03-harness-opencode.json';
import harnessPi from '../fixtures/03-harness-pi.json';
import cuDoc from '../fixtures/03-computer-use.json';
import vibeDisaster from '../fixtures/04-vibe-disaster.json';
import specSuccess from '../fixtures/04-spec-success.json';
import workflowDoc from '../fixtures/05-workflow-trace.json';

const PRESETS: Record<string, TraceDocument[]> = {
  'mini-agent': [miniBroken as TraceDocument, miniSafe as TraceDocument],
  harness: [harnessOc as TraceDocument, harnessPi as TraceDocument],
  'computer-use': [cuDoc as TraceDocument],
  'vibe-vs-spec': [vibeDisaster as TraceDocument, specSuccess as TraceDocument],
  workflow: [workflowDoc as TraceDocument],
};

interface TraceViewerProps {
  preset?: keyof typeof PRESETS;
  docs?: TraceDocument[];
  initialDocIdx?: number;
  initialVisibleSteps?: number;
  autoStartPlay?: boolean;
}

interface ParsedSpecJson {
  fn_name: string;
  rules: string[];
  edge_cases: string[];
}

interface ParsedVerdictJson {
  approved: boolean;
  issues: string[];
}

interface NormalizedDiffHunk {
  oldText: string;
  newText: string;
}

function tryParseJson(raw: string): Record<string, unknown> | null {
  const t = raw.trim();
  if (!(t.startsWith('{') || t.startsWith('['))) return null;
  const parseObj = (text: string) => {
    const val: unknown = JSON.parse(text);
    return val && typeof val === 'object' && !Array.isArray(val)
      ? (val as Record<string, unknown>)
      : null;
  };
  try {
    return parseObj(t);
  } catch {
    try {
      return parseObj(t.replace(/"\s*，\s*"/g, '", "'));
    } catch {
      return null;
    }
  }
}

function tryFormatJson(raw: string): string | null {
  const t = raw.trim();
  if (!(t.startsWith('{') || t.startsWith('['))) return null;
  try {
    return JSON.stringify(JSON.parse(t), null, 2);
  } catch {
    return null;
  }
}

function asSpecJson(obj: Record<string, unknown> | null): ParsedSpecJson | null {
  if (!obj) return null;
  if (typeof obj.fn_name === 'string' && Array.isArray(obj.rules)) {
    return {
      fn_name: obj.fn_name,
      rules: obj.rules.map(String),
      edge_cases: Array.isArray(obj.edge_cases) ? obj.edge_cases.map(String) : [],
    };
  }
  return null;
}

function asVerdictJson(obj: Record<string, unknown> | null): ParsedVerdictJson | null {
  if (!obj) return null;
  if (typeof obj.approved === 'boolean') {
    return {
      approved: obj.approved,
      issues: Array.isArray(obj.issues) ? obj.issues.map(String) : [],
    };
  }
  return null;
}

function shortWorkspacePath(p: string): string {
  return p
    .replace(/^\/workspace\/recorder\/work\/[^/]+\/[^/]+\//, '')
    .replace(/^\/workspace\//, '');
}

function truncateStr(s: string, maxLen: number): string {
  const clean = s.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

function getNormalizedEdits(args?: Record<string, unknown>): NormalizedDiffHunk[] {
  if (!args) return [];
  if (Array.isArray(args.edits)) {
    return args.edits
      .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
      .map((e) => ({
        oldText: String(e.oldText ?? ''),
        newText: String(e.newText ?? ''),
      }));
  }
  if (typeof args.oldString === 'string' || typeof args.newString === 'string') {
    return [
      {
        oldText: String(args.oldString ?? ''),
        newText: String(args.newString ?? ''),
      },
    ];
  }
  return [];
}

function getStepArgs(step: TraceStep): Record<string, unknown> | undefined {
  if (step.tool_args) return step.tool_args;
  return tryParseJson(step.content) ?? undefined;
}

interface StepSummary {
  label: string;
  sub?: string;
  tone: 'user' | 'think' | 'cmd' | 'edit' | 'write' | 'read' | 'ok' | 'err' | 'warn' | 'gui';
}

function summarizeStep(step: TraceStep): StepSummary {
  if (step.role === 'user') {
    return {
      label: '用户指令',
      sub: truncateStr(step.content, 24),
      tone: 'user',
    };
  }

  if (step.role === 'gui_frame') {
    const parts = step.title.split('：');
    return {
      label: parts[0] || step.title,
      sub: step.click_point?.intended_label ? truncateStr(step.click_point.intended_label, 22) : undefined,
      tone: step.is_error || step.click_point?.hit_target === false ? 'err' : 'gui',
    };
  }

  if (step.role === 'system_note') {
    return {
      label: '护栏提示',
      sub: truncateStr(step.title, 24),
      tone: 'warn',
    };
  }

  if (step.role === 'assistant') {
    const parsedObj = tryParseJson(step.content);
    const spec = asSpecJson(parsedObj);
    if (spec) {
      return {
        label: `输出规格 · ${spec.fn_name}`,
        sub: `${spec.rules.length} 规则 / ${spec.edge_cases.length} 边界`,
        tone: 'think',
      };
    }
    if (step.content.trim().startsWith('[思考摘要]')) {
      const thinkLine = step.content
        .replace(/^\[思考摘要\]\s*/, '')
        .split('\n')
        .find((l) => l.trim().length > 0);
      return {
        label: '模型推理',
        sub: thinkLine ? truncateStr(thinkLine, 26) : undefined,
        tone: 'think',
      };
    }
    return {
      label: step.title.includes('草案') ? truncateStr(step.title, 22) : '模型回复',
      sub: truncateStr(step.content.replace(/```[a-z]*\n?/g, ''), 24),
      tone: 'think',
    };
  }

  if (step.role === 'tool_call') {
    const args = getStepArgs(step);
    const tool = step.tool_name || '';
    if (tool === 'run_cmd' || tool === 'shell' || tool === 'bash') {
      const cmd = String(args?.command ?? step.title);
      return {
        label: `$ ${truncateStr(cmd, 24)}`,
        sub: tool,
        tone: 'cmd',
      };
    }
    if (tool === 'edit') {
      const file = shortWorkspacePath(String(args?.path ?? '文件'));
      const hunks = getNormalizedEdits(args);
      return {
        label: `修改 ${truncateStr(file, 20)}`,
        sub: hunks.length > 1 ? `${hunks.length} 处 Diff` : '局部 Diff',
        tone: 'edit',
      };
    }
    if (tool === 'write_file' || tool === 'write') {
      const file = shortWorkspacePath(String(args?.path ?? '文件'));
      const lines = String(args?.content ?? '').split('\n').length;
      return {
        label: `写入 ${truncateStr(file, 20)}`,
        sub: `${lines} 行`,
        tone: 'write',
      };
    }
    if (tool === 'read_file' || tool === 'read') {
      const file = shortWorkspacePath(String(args?.path ?? '文件'));
      return {
        label: `读取 ${truncateStr(file, 20)}`,
        sub: tool,
        tone: 'read',
      };
    }
    if (tool === 'glob') {
      return {
        label: `检索 ${String(args?.pattern ?? '**/*')}`,
        sub: 'glob',
        tone: 'read',
      };
    }
    return {
      label: step.title,
      sub: tool || undefined,
      tone: 'cmd',
    };
  }

  // tool_result
  const verdict = asVerdictJson(tryParseJson(step.content));
  if (verdict) {
    return {
      label: verdict.approved ? '校验通过' : '校验打回',
      sub: verdict.approved ? 'approved=true' : `${verdict.issues.length} 项问题`,
      tone: verdict.approved ? 'ok' : 'err',
    };
  }
  if (step.truncated_chars) {
    return {
      label: '护栏截断输出',
      sub: `${step.truncated_chars.toLocaleString()} → ${step.content.length} 字符`,
      tone: 'ok',
    };
  }
  if (step.content.includes('Guardrail blocked')) {
    return {
      label: '命令门禁拦截',
      sub: '非白名单命令已阻断',
      tone: 'warn',
    };
  }
  if (step.is_error) {
    return {
      label: `${step.tool_name || '工具'} 报错`,
      sub: truncateStr(step.content, 24),
      tone: 'err',
    };
  }
  return {
    label: `${step.tool_name || '工具'} 返回`,
    sub: `${step.content.split('\n').length} 行输出`,
    tone: 'ok',
  };
}

function findPairedCallStep(steps: TraceStep[], current: TraceStep): TraceStep | null {
  if (current.role !== 'tool_result') return null;
  const curIdx = steps.findIndex((s) => s.step_index === current.step_index);
  if (curIdx <= 0) return null;
  for (let i = curIdx - 1; i >= Math.max(0, curIdx - 4); i -= 1) {
    const cand = steps[i];
    if (cand.role === 'tool_call') {
      if (!current.tool_name || !cand.tool_name || cand.tool_name === current.tool_name) {
        return cand;
      }
    }
  }
  return null;
}

type StreamTurn =
  | {
      id: string;
      kind: 'user' | 'assistant' | 'gui_frame' | 'system_note';
      step: TraceStep;
    }
  | {
      id: string;
      kind: 'tool';
      call: TraceStep;
      result?: TraceStep;
    }
  | {
      id: string;
      kind: 'standalone_result';
      result: TraceStep;
    };

function buildStreamTurns(steps: TraceStep[], maxVisible: number): StreamTurn[] {
  const turns: StreamTurn[] = [];
  const pendingCalls = new Map<string, Array<{ turnIndex: number }>>();

  for (const step of steps.slice(0, maxVisible)) {
    if (step.role === 'tool_call') {
      const key = step.tool_name || '__any__';
      const turnIndex = turns.length;
      turns.push({ id: `turn-call-${step.step_index}`, kind: 'tool', call: step });
      const queue = pendingCalls.get(key) ?? [];
      queue.push({ turnIndex });
      pendingCalls.set(key, queue);
    } else if (step.role === 'tool_result') {
      const exactKey = step.tool_name || '__any__';
      let queue = pendingCalls.get(exactKey);
      if (!queue || queue.length === 0) {
        // Fallback: attach to earliest unmatched call if tool names omit match
        for (const q of pendingCalls.values()) {
          if (q.length > 0) {
            queue = q;
            break;
          }
        }
      }
      const match = queue?.shift();
      if (match) {
        const target = turns[match.turnIndex];
        if (target && target.kind === 'tool') {
          target.result = step;
          continue;
        }
      }
      turns.push({
        id: `turn-res-${step.step_index}`,
        kind: 'standalone_result',
        result: step,
      });
    } else {
      turns.push({
        id: `turn-${step.step_index}`,
        kind: step.role,
        step,
      });
    }
  }
  return turns;
}

type StreamSpeed = '1x' | '2x' | 'instant';

export function TraceViewer({
  preset,
  docs,
  initialDocIdx = 0,
  initialVisibleSteps,
  autoStartPlay = false,
}: TraceViewerProps) {
  const list = docs ?? (preset ? PRESETS[preset] : PRESETS['mini-agent']);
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
  const [modalOpen, setModalOpen] = useState(() => shouldAutoOpenModal('trace'));

  const doc = list[activeDocIdx] ?? list[0];
  const visibleCount = visibleStepsMap[doc.id] ?? Math.min(2, doc.steps.length);

  // Trigger clean progressive streaming whenever the focused step changes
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
          inModal={false}
          onOpenModal={() => setModalOpen(true)}
        />
      </div>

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
  setAutoPlay: React.Dispatch<React.SetStateAction<boolean>>;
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
      {/* Top Dual-Track Switcher */}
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

      {/* Control Header + Light Pipeline Strip */}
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
                  viewMode === 'stream' ? 'bg-white text-blue-700 shadow-2xs' : 'text-stone-600'
                }`}
              >
                <Radio className="h-3 w-3" />
                流式会话
              </button>
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                  viewMode === 'split' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600'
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

        {/* Light-Surface Pipeline State + Live Token Telemetry */}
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

      {/* Main Content Area: Live Coding-Agent Stream Feed OR Master-Detail Split View */}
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
          {/* Left Outline Rail — ALL steps, scannable semantic labels */}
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

          {/* Right Detailed Step Inspector */}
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

function AgentStreamFeed({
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

  // Scroll the internal feed container cleanly without hijacking page scroll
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

          // Paired Tool Action Card (tool_call + optional tool_result)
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

      {/* Live Stream Footer Status Bar */}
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

function CheckpointBox({
  checkpoint,
  pickedOption,
  onPickOption,
}: {
  checkpoint: NonNullable<TraceStep['checkpoint']>;
  pickedOption?: number;
  onPickOption: (idx: number) => void;
}) {
  return (
    <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3.5 text-xs">
      <div className="font-bold text-amber-950">工程决策断点：{checkpoint.question}</div>
      <div className="mt-2 space-y-1.5">
        {checkpoint.options.map((opt, idx) => {
          const picked = pickedOption === idx;
          const isRec = idx === checkpoint.recommended_index;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onPickOption(idx)}
              className={`block w-full rounded-lg border px-3 py-2 text-left transition ${
                pickedOption !== undefined && isRec
                  ? 'border-emerald-500 bg-emerald-100/80 font-bold text-emerald-950'
                  : picked
                    ? 'border-rose-400 bg-rose-100/80 text-rose-950'
                    : 'border-amber-200 bg-white text-stone-800 hover:bg-amber-100/50'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {pickedOption !== undefined && (
        <div className="mt-2.5 rounded-lg bg-white p-2.5 text-stone-800 ring-1 ring-amber-200">
          <strong>工程建议：</strong>
          {checkpoint.explanation}
        </div>
      )}
    </div>
  );
}

function OutcomeBanner({ doc }: { doc: TraceDocument }) {
  return (
    <div
      className={`anim-fade-slide flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
        doc.outcome === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
          : 'border-rose-200 bg-rose-50 text-rose-950'
      }`}
    >
      {doc.outcome === 'success' ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      ) : (
        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
      )}
      <div>
        <div className="font-bold">
          运行结果：{doc.outcome === 'success' ? '通过验收' : '未收敛'}
        </div>
        <div className="mt-0.5">{doc.outcome_summary}</div>
      </div>
    </div>
  );
}

function PipelineStrip({ doc, currentStep }: { doc: TraceDocument; currentStep?: TraceStep }) {
  if (!currentStep) return null;

  if (doc.kind === 'workflow') {
    const idx = currentStep.step_index;
    const activeNode = idx <= 2 ? 1 : idx === 3 || idx === 5 ? 2 : 3;
    const isRejected = idx === 4 && currentStep.is_error;
    const isApproved = idx === 6 && !currentStep.is_error;

    const nodes = [
      { id: 1, label: '① 拆解 Node 1' },
      { id: 2, label: '② 生成 Node 2' },
      { id: 3, label: '③ 校验 Node 3' },
    ];

    return (
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {nodes.map((n, i) => {
          const on = activeNode === n.id;
          const pillTone =
            n.id === 3 && isRejected
              ? 'border-rose-300 bg-rose-50 text-rose-900 font-bold ring-1 ring-rose-200'
              : n.id === 3 && isApproved
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-bold ring-1 ring-emerald-200'
                : on
                  ? 'border-blue-300 bg-blue-50 text-blue-900 font-bold ring-1 ring-blue-200'
                  : 'border-stone-200 bg-white text-stone-500';
          return (
            <div key={n.id} className="flex items-center gap-1.5">
              <span className={`rounded-md border px-2 py-0.5 ${pillTone}`}>{n.label}</span>
              {i < nodes.length - 1 && <span className="text-stone-400">→</span>}
            </div>
          );
        })}
        {isRejected && (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
            <GitBranch className="h-3 w-3" />
            approved=false → 打回 Node 2 重写
          </span>
        )}
      </div>
    );
  }

  const role = currentStep.role;
  const activeStage =
    role === 'user'
      ? 0
      : role === 'assistant' || role === 'gui_frame'
        ? 1
        : role === 'tool_call'
          ? 2
          : 3;

  const stages = [
    { id: 0, label: '1. 用户输入' },
    { id: 1, label: '2. 模型推理' },
    {
      id: 2,
      label: currentStep.truncated_chars ? '3. Harness 护栏截断' : '3. 工具 / Harness',
    },
    { id: 3, label: '4. messages[] 追加' },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1 text-[11px]">
      {stages.map((s, i) => {
        const on = activeStage === s.id;
        const trunc = s.id === 2 && Boolean(currentStep.truncated_chars);
        return (
          <div key={s.id} className="flex items-center gap-1">
            <span
              className={`rounded-md border px-2 py-0.5 transition ${
                trunc
                  ? 'border-emerald-300 bg-emerald-50 font-bold text-emerald-900 ring-1 ring-emerald-200'
                  : on
                    ? 'border-blue-300 bg-blue-50 font-bold text-blue-900 ring-1 ring-blue-200'
                    : 'border-stone-200 bg-white text-stone-500'
              }`}
            >
              {s.label}
            </span>
            {i < stages.length - 1 && <span className="text-stone-300">→</span>}
          </div>
        );
      })}
    </div>
  );
}

function RolePill({ role }: { role: TraceStep['role'] }) {
  const roleMeta = {
    user: { label: '用户', icon: User, badge: 'bg-sky-100 text-sky-900 border-sky-200' },
    assistant: { label: '模型', icon: Bot, badge: 'bg-violet-100 text-violet-900 border-violet-200' },
    tool_call: { label: '工具调用', icon: Wrench, badge: 'bg-amber-100 text-amber-900 border-amber-200' },
    tool_result: { label: '工具返回', icon: Terminal, badge: 'bg-stone-200 text-stone-800 border-stone-300' },
    system_note: { label: '护栏提示', icon: AlertOctagon, badge: 'bg-rose-100 text-rose-900 border-rose-200' },
    gui_frame: { label: 'GUI 视觉帧', icon: Crosshair, badge: 'bg-teal-100 text-teal-900 border-teal-200' },
  }[role];
  const Icon = roleMeta.icon;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${roleMeta.badge}`}
    >
      <Icon className="h-3 w-3" />
      {roleMeta.label}
    </span>
  );
}

function StepInspector({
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
      {/* Header Row */}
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

      {/* Paired Tool Call Context Strip on tool_result */}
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

      {/* GUI Screenshot Preview */}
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

      {/* Body Content */}
      {showRawJson && rawFormatted !== null ? (
        <CodeBlock code={rawFormatted} language="json" title="原始 JSON 载荷" compact wrap />
      ) : (
        <SemanticStepBody key={`${doc.id}-${step.step_index}`} step={step} />
      )}

      {/* Decision Checkpoint Card */}
      {step.checkpoint && (
        <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3.5 text-xs">
          <div className="font-bold text-amber-950">工程决策断点：{step.checkpoint.question}</div>
          <div className="mt-2 space-y-1.5">
            {step.checkpoint.options.map((opt, idx) => {
              const picked = pickedOption === idx;
              const isRec = idx === step.checkpoint!.recommended_index;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onPickOption(idx)}
                  className={`block w-full rounded-lg border px-3 py-2 text-left transition ${
                    pickedOption !== undefined && isRec
                      ? 'border-emerald-500 bg-emerald-100/80 font-bold text-emerald-950'
                      : picked
                        ? 'border-rose-400 bg-rose-100/80 text-rose-950'
                        : 'border-amber-200 bg-white text-stone-800 hover:bg-amber-100/50'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {pickedOption !== undefined && (
            <div className="mt-2.5 rounded-lg bg-white p-2.5 text-stone-800 ring-1 ring-amber-200">
              <strong>工程建议：</strong>
              {step.checkpoint.explanation}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SemanticStepBody({ step }: { step: TraceStep }) {
  const parsedObj = tryParseJson(step.content);

  // 1. Workflow Spec Card (Node 1)
  const spec = asSpecJson(parsedObj);
  if (spec) {
    return (
      <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-blue-600" />
            <span className="font-bold text-stone-900">结构化规格 JSON（拆解结果）</span>
          </div>
          <code className="rounded bg-blue-100 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-900">
            fn: {spec.fn_name}()
          </code>
        </div>
        <div className="rounded-lg border border-stone-200 bg-white p-3">
          <div className="mb-1.5 text-[11px] font-bold text-stone-500">核心规则（{spec.rules.length} 条）</div>
          <ol className="list-decimal space-y-1 pl-4 leading-relaxed text-stone-800">
            {spec.rules.map((r, i) => (
              <li key={i} className="whitespace-normal break-words">
                {r}
              </li>
            ))}
          </ol>
        </div>
        {spec.edge_cases.length > 0 && (
          <div className="rounded-lg border border-stone-200 bg-white p-3">
            <div className="mb-1.5 text-[11px] font-bold text-stone-500">
              边界条件清单（{spec.edge_cases.length} 项）
            </div>
            <ul className="list-disc space-y-1 pl-4 leading-relaxed text-stone-700">
              {spec.edge_cases.map((ec, i) => (
                <li key={i} className="whitespace-normal break-words">
                  {ec}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // 2. Workflow Verifier Verdict Card (Node 3)
  const verdict = asVerdictJson(parsedObj);
  if (verdict) {
    return (
      <div
        className={`space-y-2.5 rounded-xl border p-3.5 text-xs ${
          verdict.approved
            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
            : 'border-rose-200 bg-rose-50/70 text-rose-950'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold">
            {verdict.approved ? (
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-600" />
            )}
            <span>
              {verdict.approved
                ? '独立校验通过（approved: true）'
                : '独立校验打回重写（approved: false）'}
            </span>
          </div>
          <code
            className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-bold ${
              verdict.approved ? 'bg-emerald-200/70 text-emerald-900' : 'bg-rose-200/70 text-rose-900'
            }`}
          >
            issues: {verdict.issues.length}
          </code>
        </div>
        {verdict.issues.length > 0 ? (
          <ol className="space-y-2">
            {verdict.issues.map((issue, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-white p-2.5 leading-relaxed text-stone-800 whitespace-normal break-words"
              >
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-100 font-mono text-[10px] font-bold text-rose-800">
                  {idx + 1}
                </span>
                <span className="min-w-0 flex-1 whitespace-normal break-words">{issue}</span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="rounded-lg border border-emerald-200 bg-white p-2.5 text-emerald-900">
            未检出边界遗漏或违规项，状态机结束并返回终版代码。
          </div>
        )}
      </div>
    );
  }

  // 3. Tool Calls (Command, Unified Edit Diff, Write File, Read/Glob)
  if (step.role === 'tool_call') {
    const args = getStepArgs(step);
    const tool = step.tool_name || '';

    if (tool === 'run_cmd' || tool === 'shell' || tool === 'bash') {
      const cmd = String(args?.command ?? step.content);
      const timeout = args?.timeout;
      return <ShellCommandCard command={cmd} timeout={timeout ? String(timeout) : undefined} />;
    }

    if (tool === 'edit') {
      const file = shortWorkspacePath(String(args?.path ?? '未知文件'));
      const fullPath = String(args?.path ?? '');
      const hunks = getNormalizedEdits(args);
      return <UnifiedDiffCard file={file} fullPath={fullPath} hunks={hunks} />;
    }

    if (tool === 'write_file' || tool === 'write') {
      const file = shortWorkspacePath(String(args?.path ?? '新文件'));
      const content = String(args?.content ?? '');
      const ext = file.split('.').pop() || 'text';
      return (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-1.5 text-xs text-violet-950">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold">
              <FilePlus2 className="h-3.5 w-3.5 text-violet-600" />
              写入文件：{file}
            </span>
            <span className="font-mono text-[11px] text-violet-700">
              {content.split('\n').length} 行
            </span>
          </div>
          <CodeBlock
            code={content}
            language={ext}
            title={file}
            tone="light"
            compact
            showLineNumbers
            maxHeightClass="max-h-72"
          />
        </div>
      );
    }

    if (tool === 'read_file' || tool === 'read' || tool === 'glob') {
      const file = args?.path ? shortWorkspacePath(String(args.path)) : undefined;
      const pattern = args?.pattern ? String(args.pattern) : undefined;
      return (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
          {tool === 'glob' ? (
            <FolderSearch className="h-4 w-4 text-sky-600" />
          ) : (
            <FileText className="h-4 w-4 text-sky-600" />
          )}
          <span className="font-bold text-stone-700">{tool === 'glob' ? '文件匹配检索' : '读取文件内容'}</span>
          {file && (
            <code
              title={String(args?.path ?? '')}
              className="rounded border border-stone-200 bg-white px-2 py-0.5 font-mono text-[11.5px] font-semibold text-stone-900"
            >
              {file}
            </code>
          )}
          {pattern && (
            <code className="rounded border border-stone-200 bg-white px-2 py-0.5 font-mono text-[11.5px] text-stone-900">
              pattern: {pattern}
            </code>
          )}
          {args?.offset !== undefined && args?.offset !== null && (
            <span className="rounded bg-stone-200/70 px-1.5 py-0.5 font-mono text-[10.5px] text-stone-700">
              offset={String(args.offset)}
            </span>
          )}
          {args?.limit !== undefined && args?.limit !== null && (
            <span className="rounded bg-stone-200/70 px-1.5 py-0.5 font-mono text-[10.5px] text-stone-700">
              limit={String(args.limit)}
            </span>
          )}
        </div>
      );
    }
  }

  // 4. Assistant Thinking Panel
  if (step.role === 'assistant' && step.content.trim().startsWith('[思考摘要]')) {
    return (
      <AssistantThinkingCard
        content={step.content}
        reasoningTokens={step.usage_delta?.reasoning_tokens}
      />
    );
  }

  // 5. Annotated Tool Result Viewer
  if (step.role === 'tool_result') {
    return <ToolResultViewer step={step} />;
  }

  // 6. Standard User / Assistant / GUI Frame / System Note Markdown
  return (
    <div
      className={`rounded-xl border p-3.5 ${
        step.role === 'user'
          ? 'border-sky-200 bg-sky-50/50'
          : step.role === 'system_note'
            ? 'border-amber-200 bg-amber-50/60'
            : 'border-stone-200 bg-stone-50/80'
      }`}
    >
      {step.role === 'gui_frame' && (
        <div className="mb-1 text-[11px] font-bold text-teal-800">模型视觉推理与操作意图：</div>
      )}
      <RichMarkdown content={step.content} compact />
    </div>
  );
}

function ShellCommandCard({ command, timeout }: { command: string; timeout?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };
  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-900 text-stone-100">
      <div className="flex items-center justify-between border-b border-stone-800 bg-stone-950/70 px-3 py-1.5 text-[11px] text-stone-400">
        <div className="flex items-center gap-1.5 font-mono">
          <Terminal className="h-3 w-3 text-emerald-400" />
          <span>执行 Shell 命令</span>
          {timeout && (
            <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300">
              timeout: {timeout}s
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-stone-300 hover:bg-stone-800"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <div className="flex items-start gap-2 px-3.5 py-2.5 font-mono text-[12px] leading-relaxed">
        <span className="select-none font-bold text-emerald-400">$</span>
        <code className="min-w-0 flex-1 whitespace-pre-wrap break-all text-stone-100">
          {command}
        </code>
      </div>
    </div>
  );
}

function UnifiedDiffCard({
  file,
  fullPath,
  hunks,
}: {
  file: string;
  fullPath: string;
  hunks: NormalizedDiffHunk[];
}) {
  if (hunks.length === 0) {
    return (
      <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600">
        编辑文件：<code>{file}</code>
      </div>
    );
  }
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs">
        <span
          title={fullPath}
          className="inline-flex items-center gap-1.5 font-mono font-bold text-stone-900"
        >
          <FileEdit className="h-3.5 w-3.5 text-violet-600" />
          {file}
        </span>
        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800">
          {hunks.length} 处局部 Diff
        </span>
      </div>

      {hunks.map((hunk, idx) => {
        const oldLines = hunk.oldText ? hunk.oldText.split('\n') : [];
        const newLines = hunk.newText ? hunk.newText.split('\n') : [];
        return (
          <div
            key={idx}
            className="overflow-hidden rounded-xl border border-stone-200 bg-white font-mono text-[11.5px] leading-relaxed"
          >
            {hunks.length > 1 && (
              <div className="border-b border-stone-200 bg-stone-100/80 px-3 py-1 text-[10.5px] font-bold text-stone-600">
                Hunk #{idx + 1}（-{oldLines.length} / +{newLines.length} 行）
              </div>
            )}
            <div className="overflow-x-auto">
              {oldLines.map((line, i) => (
                <div
                  key={`old-${i}`}
                  className="flex border-l-2 border-rose-400 bg-rose-50/90 px-2.5 py-0.5 text-rose-950"
                >
                  <span className="mr-2.5 w-3 shrink-0 select-none font-bold text-rose-500">-</span>
                  <span className="whitespace-pre-wrap break-all">{line || ' '}</span>
                </div>
              ))}
              {newLines.map((line, i) => (
                <div
                  key={`new-${i}`}
                  className="flex border-l-2 border-emerald-500 bg-emerald-50/90 px-2.5 py-0.5 text-emerald-950"
                >
                  <span className="mr-2.5 w-3 shrink-0 select-none font-bold text-emerald-600">+</span>
                  <span className="whitespace-pre-wrap break-all">{line || ' '}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AssistantThinkingCard({
  content,
  reasoningTokens,
}: {
  content: string;
  reasoningTokens?: number;
}) {
  const clean = content.replace(/^\[思考摘要\]\s*/, '').trim();
  const lines = clean.split('\n');
  const isLong = lines.length > 8 || clean.length > 520;
  const [expanded, setExpanded] = useState(!isLong);

  return (
    <div className="overflow-hidden rounded-xl border border-indigo-200/80 bg-indigo-50/40">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/70 bg-indigo-50/80 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-indigo-950">
          <Bot className="h-3.5 w-3.5 text-indigo-600" />
          <span>模型内部推理（Thinking）</span>
          <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-normal text-indigo-700">
            {clean.length.toLocaleString()} 字符
            {reasoningTokens ? ` · ${reasoningTokens.toLocaleString()} thinking tokens` : ''}
          </span>
        </div>
        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-950"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                收起推理过程
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                展开全部（共 {lines.length} 段）
              </>
            )}
          </button>
        )}
      </div>

      <div className="relative p-3 text-xs leading-relaxed text-stone-700">
        <div
          className={`whitespace-pre-wrap break-words font-sans ${
            !expanded ? 'max-h-36 overflow-hidden' : ''
          }`}
        >
          {clean}
        </div>
        {!expanded && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-indigo-50/95 to-transparent" />
        )}
      </div>
    </div>
  );
}

function ToolResultViewer({
  step,
  streamFraction = 1,
  isStreaming = false,
}: {
  step: TraceStep;
  streamFraction?: number;
  isStreaming?: boolean;
}) {
  const allLines = step.content.replace(/\n$/, '').split('\n');
  const streamedCount = isStreaming
    ? Math.max(1, Math.ceil(allLines.length * streamFraction))
    : allLines.length;
  const lines = allLines.slice(0, streamedCount);
  const maxDefaultLines = step.checkpoint ? 4 : 26;
  const needsFold = !isStreaming && lines.length > maxDefaultLines;
  const [expanded, setExpanded] = useState(allLines.length <= maxDefaultLines);
  const [wrap, setWrap] = useState(true);

  const isBlocked = step.content.includes('Guardrail blocked');
  const displayedLines = isStreaming || expanded ? lines : lines.slice(0, maxDefaultLines);

  return (
    <div className="space-y-2.5">
      {/* Upfront Guardrail Status Banner */}
      {step.truncated_chars && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              Harness 护栏已自动截断冗余日志（保留前 5 行 + 后 20 行关键堆栈）
            </span>
          </div>
          <span className="rounded-full bg-emerald-200/70 px-2 py-0.5 font-mono text-[10.5px] font-bold">
            {step.truncated_chars.toLocaleString()} → {step.content.length.toLocaleString()} 字符（-
            {Math.round(((step.truncated_chars - step.content.length) / step.truncated_chars) * 100)}%）
          </span>
        </div>
      )}

      {isBlocked && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-950">
          <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
          <span>
            <strong>命令门禁生效：</strong>非白名单命令被 Harness 在沙盒边界直接拦截，未执行系统调用。
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-100/90 px-3 py-1.5 text-[11px] text-stone-600">
          <div className="flex items-center gap-2 font-mono">
            <Terminal className="h-3 w-3 text-stone-500" />
            <span>
              输出内容（共 {lines.length} 行 · {step.content.length.toLocaleString()} 字符）
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWrap((w) => !w)}
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-sans text-[10.5px] font-semibold transition ${
                wrap
                  ? 'bg-white text-blue-700 ring-1 ring-stone-200'
                  : 'text-stone-600 hover:bg-stone-200'
              }`}
            >
              <WrapText className="h-3 w-3" />
              {wrap ? '自动换行: 开' : '原始不换行'}
            </button>
            {needsFold && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="font-sans text-[10.5px] font-bold text-blue-700 hover:text-blue-900"
              >
                {expanded ? '收起输出' : `展开全部 ${lines.length} 行`}
              </button>
            )}
          </div>
        </div>

        <div className="max-h-[420px] overflow-auto py-2 font-mono text-[11.5px] leading-relaxed">
          {displayedLines.map((line, i) => {
            const isPass = line.includes('✔') || line.includes('ALL TESTS PASSED');
            const isFail =
              line.includes('✖') ||
              line.includes('ERR_ASSERTION') ||
              line.includes('Error:') ||
              line.includes('AssertionError') ||
              line.includes('Command exited with code 1') ||
              line.includes('Guardrail blocked');
            const isNotice =
              line.startsWith('... [Harness') ||
              line.startsWith('... [完整') ||
              line.startsWith('=== ');

            const rowCls = isFail
              ? 'bg-rose-50/90 text-rose-900 border-l-2 border-rose-400'
              : isPass
                ? 'bg-emerald-50/90 text-emerald-900 border-l-2 border-emerald-500'
                : isNotice
                  ? 'bg-amber-50/90 text-amber-950 font-semibold border-l-2 border-amber-400'
                  : 'text-stone-800';

            return (
              <div key={i} className={`flex px-2.5 py-0.5 ${rowCls}`}>
                <span className="mr-2.5 w-6 shrink-0 select-none text-right text-[10px] text-stone-400">
                  {i + 1}
                </span>
                <span className={wrap ? 'min-w-0 flex-1 whitespace-pre-wrap break-all' : 'whitespace-pre'}>
                  {line || ' '}
                  {isStreaming && i === displayedLines.length - 1 && (
                    <span className="anim-cursor-blink ml-1 inline-block text-blue-600">▍</span>
                  )}
                </span>
              </div>
            );
          })}
          {!expanded && !isStreaming && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="mt-1.5 flex w-full items-center justify-center gap-1 border-t border-stone-200 bg-stone-100/80 py-1.5 font-sans text-[11px] font-bold text-blue-700 hover:bg-stone-200/70"
            >
              <ChevronDown className="h-3.5 w-3.5" />
              展开剩余 {lines.length - maxDefaultLines} 行输出
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function TokenSparkline({
  list,
  activeIdx,
  visibleCount,
}: {
  list: TraceDocument[];
  activeIdx: number;
  visibleCount: number;
}) {
  const globalMaxTok = Math.max(
    1,
    ...list.map((d) => d.steps[d.steps.length - 1]?.cumulative_tokens ?? 1),
  );
  const w = 130;
  const h = 24;

  const toPoints = (d: TraceDocument, limitSteps?: number) => {
    const steps = limitSteps ? d.steps.slice(0, limitSteps) : d.steps;
    const denom = Math.max(1, d.steps.length - 1);
    return steps
      .map((s, idx) => {
        const x = (idx / denom) * (w - 6) + 3;
        const y = h - 3 - (s.cumulative_tokens / globalMaxTok) * (h - 6);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const activeDoc = list[activeIdx] ?? list[0];
  const cursorStep = activeDoc.steps[Math.min(visibleCount - 1, activeDoc.steps.length - 1)];
  const denom = Math.max(1, activeDoc.steps.length - 1);
  const cx = ((visibleCount - 1) / denom) * (w - 6) + 3;
  const cy = h - 3 - ((cursorStep?.cumulative_tokens ?? 0) / globalMaxTok) * (h - 6);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="hidden h-6 w-28 sm:block">
      {list.map((d, idx) => {
        const isCurrent = idx === activeIdx;
        const color = d.outcome === 'failed' ? '#f43f5e' : '#10b981';
        return (
          <polyline
            key={d.id}
            fill="none"
            stroke={color}
            strokeWidth={isCurrent ? 1.8 : 1.1}
            strokeOpacity={0.3}
            strokeDasharray={isCurrent ? undefined : '2 2'}
            points={toPoints(d)}
          />
        );
      })}
      <polyline
        fill="none"
        stroke={activeDoc.outcome === 'failed' ? '#e11d48' : '#059669'}
        strokeWidth={2}
        points={toPoints(activeDoc, visibleCount)}
      />
      <circle
        cx={cx}
        cy={cy}
        r={2.8}
        fill={activeDoc.outcome === 'failed' ? '#e11d48' : '#059669'}
        stroke="#ffffff"
        strokeWidth={1}
      />
    </svg>
  );
}
