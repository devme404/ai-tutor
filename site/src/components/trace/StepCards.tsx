import { useState } from 'react';
import {
  AlertOctagon,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  FileCode2,
  FileEdit,
  FilePlus2,
  FileText,
  FolderSearch,
  GitBranch,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  User,
  WrapText,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { TraceDocument, TraceStep } from '../../lib/types.ts';
import { CodeBlock } from '../CodeBlock.tsx';
import { RichMarkdown } from '../RichMarkdown.tsx';
import {
  asSpecJson,
  asVerdictJson,
  getNormalizedEdits,
  getStepArgs,
  shortWorkspacePath,
  tryParseJson,
  type NormalizedDiffHunk,
} from './traceUtils.ts';

export function CheckpointBox({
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

export function OutcomeBanner({ doc }: { doc: TraceDocument }) {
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

export function PipelineStrip({ doc, currentStep }: { doc: TraceDocument; currentStep?: TraceStep }) {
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

export function RolePill({ role }: { role: TraceStep['role'] }) {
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

export function SemanticStepBody({ step }: { step: TraceStep }) {
  const parsedObj = tryParseJson(step.content);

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

  if (step.role === 'assistant' && step.content.trim().startsWith('[思考摘要]')) {
    return (
      <AssistantThinkingCard
        content={step.content}
        reasoningTokens={step.usage_delta?.reasoning_tokens}
      />
    );
  }

  if (step.role === 'tool_result') {
    return <ToolResultViewer step={step} />;
  }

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

export function ShellCommandCard({ command, timeout }: { command: string; timeout?: string }) {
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

export function UnifiedDiffCard({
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

export function AssistantThinkingCard({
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

export function ToolResultViewer({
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

export function TokenSparkline({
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
