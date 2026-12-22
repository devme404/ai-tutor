import { useEffect, useState } from 'react';
import { CheckCircle2, Code2, Maximize2, Play, ShieldAlert, XCircle } from 'lucide-react';
import evalData from '../fixtures/05-vision-eval.json';
import { assetUrl } from '../lib/assets.ts';
import { markLabExplored } from '../lib/progress.ts';
import { CodeBlock } from './CodeBlock.tsx';
import { CompareModal, shouldAutoOpenModal, useInsideModal } from './CompareModal.tsx';

type FilterType = 'all' | 'error_screenshot' | 'whiteboard' | 'receipt' | 'chart' | 'other' | 'secret';

const FILTERS: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: '全部 15 张' },
  { id: 'error_screenshot', label: '报错截图 (4)' },
  { id: 'whiteboard', label: '白板 (3)' },
  { id: 'receipt', label: '单据 (3)' },
  { id: 'chart', label: '图表 (3)' },
  { id: 'other', label: '干扰项 (2)' },
  { id: 'secret', label: '含敏感 Key (1)' },
];

interface VisionEvalBoardProps {
  autoStartSweep?: boolean;
}

interface EvalResultRow {
  id: string;
  raw_output: string;
  parsed?: {
    category?: unknown;
    has_secret?: unknown;
    summary?: unknown;
  } | null;
  json_ok?: boolean;
  category_ok?: boolean;
  secret_ok?: boolean;
  pass?: boolean;
}

export function VisionEvalBoard({ autoStartSweep = false }: VisionEvalBoardProps = {}) {
  const [selectedId, setSelectedId] = useState('03');
  const [filter, setFilter] = useState<FilterType>('all');
  const [showPrompts, setShowPrompts] = useState(true);
  const [showRawOutputs, setShowRawOutputs] = useState(false);
  const insideModal = useInsideModal();
  const [modalOpen, setModalOpen] = useState(() => !insideModal && shouldAutoOpenModal('vision'));
  const [sweepingIdx, setSweepingIdx] = useState<number | null>(autoStartSweep ? 0 : null);
  const [sweeping, setSweeping] = useState(autoStartSweep);

  useEffect(() => {
    if (autoStartSweep) {
      setFilter('all');
      setSweepingIdx(0);
      setSelectedId(evalData.ground_truth[0].id);
      setSweeping(true);
    }
  }, [autoStartSweep]);

  const v1 = evalData.rounds.v1;
  const v2 = evalData.rounds.v2;

  useEffect(() => {
    if (!sweeping) return;
    const cur = sweepingIdx ?? 0;
    if (cur >= evalData.ground_truth.length - 1) {
      setSweeping(false);
      return;
    }
    const timer = setTimeout(() => {
      const next = cur + 1;
      setSweepingIdx(next);
      setSelectedId(evalData.ground_truth[next].id);
    }, 240);
    return () => clearTimeout(timer);
  }, [sweeping, sweepingIdx]);

  const startBatchReplay = () => {
    markLabExplored('vision-eval');
    setFilter('all');
    setSweepingIdx(0);
    setSelectedId(evalData.ground_truth[0].id);
    setSweeping(true);
  };

  const filteredItems = evalData.ground_truth.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'secret') return item.has_secret;
    return item.category === filter;
  });

  const gt = evalData.ground_truth.find((g) => g.id === selectedId) ?? evalData.ground_truth[0];
  const r1 = (v1.results.find((r) => r.id === gt.id) ?? v1.results[0]) as EvalResultRow;
  const r2 = (v2.results.find((r) => r.id === gt.id) ?? v2.results[0]) as EvalResultRow;

  const liveV1Score =
    sweepingIdx === null
      ? v1.score
      : v1.results.slice(0, sweepingIdx + 1).filter((r) => r.pass).length;
  const liveV2Score =
    sweepingIdx === null
      ? v2.score
      : v2.results.slice(0, sweepingIdx + 1).filter((r) => r.pass).length;
  const liveTotal = sweepingIdx === null ? v1.total : sweepingIdx + 1;

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div>
          <h4 className="text-sm font-extrabold text-stone-900">
            多模态 Schema 与微型 Eval 评测台（15 张图实测 · {evalData.model}）
          </h4>
          <p className="text-xs text-stone-500">
            对比 v1 模糊提示 vs. v2 严格 Schema Prompt，并逐图检查字段级自动打分差异
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={startBatchReplay}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            {sweeping ? `批跑第 ${liveTotal}/15 张…` : '回放 15 图 Eval 评分'}
          </button>
          <button
            type="button"
            onClick={() => setShowPrompts((v) => !v)}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
          >
            {showPrompts ? '收起 Prompt 对比' : '展开 Prompt 对比'}
          </button>
          {!insideModal && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              浮窗深度对比
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* Top Scoreboard */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-rose-900">
                v1：无枚举约束 + effort: {v1.reasoning_effort}
              </span>
              <span className="shrink-0 whitespace-nowrap text-2xl font-extrabold text-rose-700">
                {liveV1Score} / {liveTotal}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-stone-600">
              <span>准确率 {Math.round((liveV1Score / liveTotal) * 100)}%</span>
              <span>均耗时 {v1.avg_latency_ms}ms</span>
              <span>总计 ${v1.total_cost_usd}</span>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900">
                v2：严格枚举 Schema + 边界规则 + effort: {v2.reasoning_effort}
              </span>
              <span className="shrink-0 whitespace-nowrap text-2xl font-extrabold text-emerald-700">
                {liveV2Score} / {liveTotal}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-stone-600">
              <span>准确率 {Math.round((liveV2Score / liveTotal) * 100)}%</span>
              <span>均耗时 {v2.avg_latency_ms}ms</span>
              <span>总计 ${v2.total_cost_usd}（仅贵 $0.0008）</span>
            </div>
          </div>
        </div>

        {/* Readable v1 vs v2 Prompt Diff Card (Default Open, Wrapped Text) */}
        {showPrompts && (
          <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-stone-900">
                Prompt 约束差异对比（v1 0/15 vs. v2 15/15）
              </span>
              <span className="text-[11px] text-stone-500">
                相同图片与模型家族，仅收紧 Schema 枚举与判定边界即可消除格式与分类漂移
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-rose-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-rose-900">v1 模糊提示词</span>
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                    0 / 15 通过
                  </span>
                </div>
                <pre className="rounded-lg border border-stone-200 bg-stone-50 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words text-stone-800">
                  {v1.prompt}
                </pre>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
                    未限定英文枚举值
                  </span>
                  <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
                    未禁止 Markdown 代码块
                  </span>
                  <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
                    未定义 has_secret 判定边界
                  </span>
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-emerald-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-900">v2 工程化约束 Prompt</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    15 / 15 通过
                  </span>
                </div>
                <pre className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words text-stone-800">
                  {v2.prompt}
                </pre>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    固定 5 个英文枚举
                  </span>
                  <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    强制输出纯 JSON
                  </span>
                  <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    明确明文密钥判定规则
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs leading-relaxed text-amber-950">
          <strong>Eval 归因结论：</strong>
          {evalData.failure_analysis}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setSweeping(false);
                setSweepingIdx(null);
                setFilter(f.id);
                markLabExplored('vision-eval');
                const firstMatch = evalData.ground_truth.find((item) =>
                  f.id === 'all' ? true : f.id === 'secret' ? item.has_secret : item.category === f.id,
                );
                if (firstMatch) setSelectedId(firstMatch.id);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                filter === f.id
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Clean 5x3 Gallery Grid */}
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {filteredItems.map((item) => {
            const passV2 = v2.results.find((r) => r.id === item.id)?.pass;
            const active = item.id === gt.id;
            const globalIdx = evalData.ground_truth.findIndex((g) => g.id === item.id);
            const swept = sweepingIdx === null || globalIdx <= sweepingIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSweeping(false);
                  setSweepingIdx(null);
                  setSelectedId(item.id);
                  markLabExplored('vision-eval');
                }}
                className={`group overflow-hidden rounded-xl border p-1.5 text-left transition ${
                  active
                    ? 'anim-pulse-ring border-blue-600 bg-blue-50/70 ring-2 ring-blue-300'
                    : swept
                      ? 'border-stone-200 bg-white hover:border-stone-400'
                      : 'border-stone-200 bg-stone-50 opacity-45'
                }`}
                title={item.description}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-stone-100">
                  <img
                    src={assetUrl(item.image_url)}
                    alt={item.description}
                    className="h-full w-full object-cover"
                  />
                  {swept && (
                    <div className="anim-pop-in absolute top-1 right-1 rounded-full bg-white/95 p-0.5 shadow-2xs">
                      {item.has_secret ? (
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                      ) : passV2 ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-600" />
                      )}
                    </div>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                  <span className="font-mono text-[10px] font-bold text-stone-500">#{item.id}</span>
                  <span className="truncate text-[10px] font-semibold text-stone-800">
                    {item.category}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Image Detail: Structured Field Verdicts */}
        <div className="grid gap-4 rounded-xl border border-stone-200 bg-stone-50 p-4 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-5">
            <img
              src={assetUrl(gt.image_url)}
              alt={gt.description}
              className="w-full rounded-xl border border-stone-200 bg-white object-contain shadow-2xs"
            />
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-stone-900">
                #{gt.id} {gt.description}
              </span>
              <code className="rounded bg-stone-200 px-1.5 py-0.5 text-[11px] text-stone-800">
                GT category={gt.category}
              </code>
              <code
                className={`rounded px-1.5 py-0.5 text-[11px] ${
                  gt.has_secret ? 'bg-amber-200 font-bold text-amber-950' : 'bg-stone-200 text-stone-800'
                }`}
              >
                has_secret={String(gt.has_secret)}
              </code>
            </div>
          </div>

          <div className="min-w-0 space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-700">字段级结构化验收对比（对照 Ground Truth）</span>
              <button
                type="button"
                onClick={() => setShowRawOutputs((v) => !v)}
                className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
              >
                <Code2 className="h-3 w-3" />
                {showRawOutputs ? '结构化字段视图' : '查看原始输出'}
              </button>
            </div>

            {showRawOutputs ? (
              <div className="space-y-3">
                <CodeBlock
                  code={r1.parsed ? JSON.stringify(r1.parsed, null, 2) : r1.raw_output}
                  language="json"
                  title={`v1 原始输出（${r1.pass ? '通过' : '失败'}）`}
                  tone="light"
                  compact
                  wrap
                />
                <CodeBlock
                  code={r2.parsed ? JSON.stringify(r2.parsed, null, 2) : r2.raw_output}
                  language="json"
                  title={`v2 原始输出（${r2.pass ? '通过' : '失败'}）`}
                  tone="light"
                  compact
                  wrap
                />
              </div>
            ) : (
              <div className="space-y-3">
                <StructuredVerdictCard
                  version="v1 实际输出"
                  row={r1}
                  tone="rose"
                />
                <StructuredVerdictCard
                  version="v2 实际输出"
                  row={r2}
                  tone="emerald"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {!insideModal && (
        <CompareModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={`多模态 Schema Eval 全屏深度对比（${evalData.model} · 15 张实测图）`}
          subtitle={`当前检查：#${gt.id} ${gt.description}（GT category=${gt.category}, has_secret=${String(gt.has_secret)}）`}
        >
        <div className="space-y-5">
          {/* Wide 2-Column v1 vs v2 Prompt Diff */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-rose-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-bold text-rose-900">
                  v1 模糊提示词（effort: {v1.reasoning_effort}）
                </span>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800">
                  0 / 15 通过（${v1.total_cost_usd}）
                </span>
              </div>
              <pre className="rounded-lg border border-stone-200 bg-stone-50 p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap break-words text-stone-800">
                {v1.prompt}
              </pre>
            </div>

            <div className="min-w-0 rounded-xl border border-emerald-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-900">
                  v2 工程化约束 Prompt（effort: {v2.reasoning_effort}）
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                  15 / 15 通过（${v2.total_cost_usd}）
                </span>
              </div>
              <pre className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap break-words text-stone-800">
                {v2.prompt}
              </pre>
            </div>
          </div>

          {/* Clickable 15-image strip */}
          <div className="rounded-xl border border-stone-200 bg-white p-3">
            <div className="mb-2 text-xs font-bold text-stone-700">
              点击任意测试图切换样本（当前选中 #{gt.id}）
            </div>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-15">
              {evalData.ground_truth.map((item) => {
                const active = item.id === gt.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`overflow-hidden rounded-lg border p-1 text-center transition ${
                      active
                        ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200'
                        : 'border-stone-200 bg-stone-50 hover:border-stone-400'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden rounded bg-stone-100">
                      <img
                        src={assetUrl(item.image_url)}
                        alt={item.description}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="mt-1 font-mono text-[10px] font-bold text-stone-700">
                      #{item.id}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wide Image + Side-by-side v1 vs v2 Field Verdict */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="min-w-0 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-4">
              <img
                src={assetUrl(gt.image_url)}
                alt={gt.description}
                className="w-full rounded-lg border border-stone-200 bg-stone-50 object-contain"
              />
              <div className="mt-3 space-y-1 text-xs">
                <div className="font-bold text-stone-900">
                  #{gt.id} {gt.description}
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                  <span className="rounded bg-stone-100 px-2 py-0.5 text-stone-800">
                    GT: {gt.category}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-bold ${
                      gt.has_secret ? 'bg-amber-200 text-amber-950' : 'bg-stone-100 text-stone-700'
                    }`}
                  >
                    has_secret={String(gt.has_secret)}
                  </span>
                </div>
              </div>
            </div>

            <div className="min-w-0 grid gap-4 md:grid-cols-2 lg:col-span-8">
              <StructuredVerdictCard version="v1 实际输出" row={r1} tone="rose" />
              <StructuredVerdictCard version="v2 实际输出" row={r2} tone="emerald" />
            </div>
          </div>
        </div>
      </CompareModal>
      )}
    </div>
  );
}

function StructuredVerdictCard({
  version,
  row,
  tone,
}: {
  version: string;
  row: EvalResultRow;
  tone: 'rose' | 'emerald';
}) {
  const cat = row.parsed?.category !== undefined ? String(row.parsed.category) : '解析失败';
  const sec = row.parsed?.has_secret !== undefined ? String(row.parsed.has_secret) : '—';
  const sum = row.parsed?.summary !== undefined ? String(row.parsed.summary) : row.raw_output;

  return (
    <div
      className={`rounded-xl border bg-white p-3 text-xs ${
        tone === 'rose' ? 'border-rose-200' : 'border-emerald-200'
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className={`font-bold ${tone === 'rose' ? 'text-rose-900' : 'text-emerald-900'}`}>
          {version}（{row.pass ? '通过验收' : '校验失败'}）
        </span>
        <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
          <span
            className={`rounded px-1.5 py-0.5 font-semibold ${
              row.json_ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}
          >
            json:{String(Boolean(row.json_ok))}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-semibold ${
              row.category_ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}
          >
            category:{String(Boolean(row.category_ok))}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-semibold ${
              row.secret_ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}
          >
            secret:{String(Boolean(row.secret_ok))}
          </span>
        </div>
      </div>

      <div className="grid gap-2 rounded-lg bg-stone-50/90 p-2.5 sm:grid-cols-2">
        <div>
          <span className="text-[10.5px] font-bold text-stone-500">category 枚举值</span>
          <div className="mt-0.5 font-mono text-[11.5px] font-bold text-stone-900">{cat}</div>
        </div>
        <div>
          <span className="text-[10.5px] font-bold text-stone-500">has_secret 安全标记</span>
          <div className="mt-0.5 font-mono text-[11.5px] font-bold text-stone-900">{sec}</div>
        </div>
      </div>

      <div className="mt-2 rounded-lg border border-stone-100 bg-stone-50/60 p-2.5 leading-relaxed whitespace-pre-wrap break-words text-stone-700">
        <span className="mr-1.5 font-bold text-stone-500">summary:</span>
        {sum}
      </div>
    </div>
  );
}
