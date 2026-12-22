import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  FileWarning,
  Globe,
  Maximize2,
  MousePointerClick,
  Play,
  XCircle,
} from 'lucide-react';
import cacheData from '../fixtures/02-cache-hit.json';
import noiseData from '../fixtures/02-context-noise.json';
import webData from '../fixtures/03-web-search.json';
import { markLabExplored } from '../lib/progress.ts';
import { CodeBlock } from './CodeBlock.tsx';
import { CompareModal, shouldAutoOpenModal, useInsideModal } from './CompareModal.tsx';
import { RichMarkdown } from './RichMarkdown.tsx';

interface ApiMetricsComparatorProps {
  mode: 'cache' | 'noise' | 'web-search';
}

export function ApiMetricsComparator({ mode }: ApiMetricsComparatorProps) {
  if (mode === 'cache') return <CacheComparator />;
  if (mode === 'noise') return <NoiseComparator />;
  return <WebSearchComparator />;
}

function CacheComparator() {
  const [pickedBadLine, setPickedBadLine] = useState<number | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [scanPct, setScanPct] = useState(0);
  const [scanning, setScanning] = useState(false);
  const insideModal = useInsideModal();
  const [modalOpen, setModalOpen] = useState(() => !insideModal && shouldAutoOpenModal('cache'));

  const aRun2 = cacheData.groups.group_a_broken_prefix.runs[1];
  const bRun2 = cacheData.groups.group_b_stable_prefix.runs[1];
  const aRate = Math.round((aRun2.cache_hit_rate ?? 0) * 1000) / 10;
  const bRate = Math.round((bRun2.cache_hit_rate ?? 0) * 1000) / 10;

  useEffect(() => {
    if (!scanning) return;
    if (scanPct >= 100) {
      setScanning(false);
      return;
    }
    const timer = setTimeout(() => {
      setScanPct((p) => Math.min(100, p + 4));
    }, 45);
    return () => clearTimeout(timer);
  }, [scanning, scanPct]);

  const revealWithScan = (lineNum: number) => {
    setPickedBadLine(lineNum);
    setScanPct(0);
    setScanning(true);
    markLabExplored('attention-cache');
  };

  // Compact non-empty lines with preserved original 1-based line numbers
  const aLines = cacheData.prefix_preview_lines.a_run2_head
    .map((text, i) => ({
      lineNum: i + 1,
      text,
      run1Text: cacheData.prefix_preview_lines.a_run1_head[i] ?? '',
    }))
    .filter((item) => item.text.trim().length > 0);

  const bLines = cacheData.prefix_preview_lines.b_run2_head
    .map((text, i) => ({ lineNum: i + 1, text }))
    .filter((item) => item.text.trim().length > 0);

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div>
          <h4 className="text-sm font-extrabold text-stone-900">
            Prompt Cache Hit 原始账单对照（模型：{cacheData.model}）
          </h4>
          <p className="text-xs text-stone-500">
            {pickedBadLine === null
              ? '先交互预测：点击左侧 A 组中导致前缀缓存彻底失效的那一行'
              : '已揭晓真实 raw_usage JSON 与双轨 Prefill 扫描波'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {pickedBadLine === null ? (
            <button
              type="button"
              onClick={() => revealWithScan(1)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              直接揭晓账单
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setScanPct(0);
                setScanning(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Play className="h-3 w-3" />
              重播扫描波动画
            </button>
          )}
          {!insideModal && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              浮窗查看完整对照
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* Run 1 -> Run 2 Prefix Diff Cards */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-amber-950">
            <MousePointerClick className="h-4 w-4 text-amber-600" />
            <span>{cacheData.prediction_prompt.question}</span>
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {/* Group A: Run 1 vs Run 2 Prefix Diff */}
            <div className="min-w-0 overflow-hidden rounded-xl border border-stone-200 bg-white">
              <div className="flex items-center justify-between border-b border-stone-200 bg-rose-50/70 px-3 py-1.5">
                <span className="font-mono text-[11px] font-bold text-rose-900">
                  A 组前缀（Run 1 → Run 2 对照 · 点击任意行猜测）
                </span>
                <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-800">
                  Cache 0%
                </span>
              </div>

              <div className="space-y-1 p-2 font-mono text-[11px]">
                {aLines.map(({ lineNum, text, run1Text }) => {
                  const isBad = lineNum === cacheData.prediction_prompt.bad_line_number;
                  const isChosen = pickedBadLine === lineNum;
                  const changedFromRun1 = run1Text !== text;
                  return (
                    <button
                      key={lineNum}
                      type="button"
                      onClick={() => revealWithScan(lineNum)}
                      className={`block w-full rounded-lg border px-2 py-1.5 text-left transition ${
                        pickedBadLine !== null && isBad
                          ? 'border-rose-300 bg-rose-50 text-rose-950 ring-1 ring-rose-300'
                          : isChosen
                            ? 'border-amber-300 bg-amber-50 text-amber-950'
                            : 'border-transparent hover:border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      {changedFromRun1 && (
                        <div className="mb-1 truncate text-[10px] text-stone-500">
                          <span className="mr-1 rounded bg-stone-200 px-1 font-bold text-stone-700">
                            Run 1
                          </span>
                          {run1Text}
                        </div>
                      )}
                      <div className="flex items-start gap-2">
                        <span className="w-4 shrink-0 select-none text-right text-stone-400">
                          L{lineNum}
                        </span>
                        <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                          {changedFromRun1 && (
                            <span className="mr-1 rounded bg-rose-200/70 px-1 text-[10px] font-bold text-rose-900">
                              Run 2
                            </span>
                          )}
                          {text}
                        </span>
                      </div>
                    </button>
                  );
                })}
                <div className="rounded-lg border border-dashed border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[10.5px] text-stone-500">
                  … 后续 9,000+ tokens 静态文档完全相同（但第 1 行变了，后续字节偏移后全部失效）
                </div>
              </div>
            </div>

            {/* Group B: Stable Prefix + Dynamic Tail */}
            <div className="min-w-0 overflow-hidden rounded-xl border border-stone-200 bg-white">
              <div className="flex items-center justify-between border-b border-stone-200 bg-emerald-50/70 px-3 py-1.5">
                <span className="font-mono text-[11px] font-bold text-emerald-900">
                  B 组前缀（静态前置 + 末尾追加提问）
                </span>
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                  Cache {bRate}%
                </span>
              </div>

              <div className="space-y-1 p-2 font-mono text-[11px]">
                {bLines.map(({ lineNum, text }) => (
                  <div
                    key={lineNum}
                    className="flex items-start gap-2 rounded-lg border border-emerald-200/60 bg-emerald-50/40 px-2 py-1 text-emerald-950"
                  >
                    <span className="w-4 shrink-0 select-none text-right text-emerald-600">
                      L{lineNum}
                    </span>
                    <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{text}</span>
                  </div>
                ))}

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-[10.5px] font-semibold text-emerald-900">
                  … 中间约 9,000 tokens 静态架构文档前两轮逐字节一致（Hit 复用）
                </div>

                <div className="space-y-1 rounded-lg border border-sky-200 bg-sky-50/70 p-2 text-[10.5px] text-sky-950">
                  <div className="truncate text-stone-500">
                    <span className="mr-1 rounded bg-stone-200 px-1 font-bold text-stone-700">
                      Run 1 末尾
                    </span>
                    {cacheData.prefix_preview_lines.b_tail_diff.run1_tail}
                  </div>
                  <div className="whitespace-pre-wrap break-words font-semibold">
                    <span className="mr-1 rounded bg-sky-200 px-1 font-bold text-sky-900">
                      Run 2 末尾
                    </span>
                    {cacheData.prefix_preview_lines.b_tail_diff.run2_tail}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {pickedBadLine !== null && (
            <div className="anim-fade-slide mt-3 rounded-lg bg-white p-3 text-stone-800 ring-1 ring-amber-200">
              <strong>{pickedBadLine === 1 ? '判断准确：' : '定位结果：第 1 行导致失效。'}</strong>{' '}
              {cacheData.prediction_prompt.explanation}
            </div>
          )}
        </div>

        {pickedBadLine !== null && (
          <div className="anim-fade-slide space-y-4">
            {/* Animated Dual-Track Prefill Scan Wave */}
            <div className="rounded-xl border border-stone-200 bg-stone-900 p-4 text-xs text-stone-100">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="font-bold">Prefill 前缀扫描过程（进度 {scanPct}%）</span>
                <span className="font-mono text-[11px] text-stone-400">
                  绿色=直接复用 KV · 橙红=必须重算
                </span>
              </div>
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-bold text-rose-300">A2 组（首行改变）</span>
                    <span className="font-mono text-rose-300">
                      {scanPct > 4
                        ? '第 1 行发生变化 → 整段 9,168t 无法复用，全部重新计算'
                        : '扫描起点…'}
                    </span>
                  </div>
                  <div className="relative h-5 w-full overflow-hidden rounded-md bg-stone-800">
                    <div
                      style={{ width: `${scanPct}%` }}
                      className="h-full bg-gradient-to-r from-amber-500 to-rose-600 transition-all duration-75"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="font-bold text-emerald-300">B2 组（静态前置）</span>
                    <span className="font-mono text-emerald-300">
                      {scanPct >= 98
                        ? '8,960t 前缀复用跳过；仅末尾 193t 新问题执行 Prefill'
                        : '前缀匹配命中中…'}
                    </span>
                  </div>
                  <div className="relative h-5 w-full overflow-hidden rounded-md bg-stone-800">
                    <div
                      style={{ width: `${Math.min(scanPct, bRate)}%` }}
                      className="h-full bg-emerald-500 transition-all duration-75"
                    />
                    {scanPct > bRate && (
                      <div
                        style={{
                          left: `${bRate}%`,
                          width: `${Math.max(1, scanPct - bRate)}%`,
                        }}
                        className="absolute inset-y-0 bg-amber-400"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-rose-200 bg-rose-50/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-rose-950">
                    {cacheData.groups.group_a_broken_prefix.label}
                  </span>
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-extrabold text-rose-800">
                    Hit {aRate}%
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-stone-500">输入 / 命中</div>
                    <div className="font-bold text-stone-900">
                      {aRun2.normalized_usage.input_tokens} / {aRun2.normalized_usage.cached_tokens}
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500">TTFT / 总耗时</div>
                    <div className="font-bold text-stone-900">
                      {aRun2.normalized_usage.ttft_ms}ms / {aRun2.normalized_usage.total_ms}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500">本轮费用</div>
                    <div className="font-bold text-rose-700">
                      ${aRun2.normalized_usage.cost_usd.toFixed(6)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-emerald-950">
                    {cacheData.groups.group_b_stable_prefix.label}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">
                    Hit {bRate}%
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-stone-500">输入 / 命中</div>
                    <div className="font-bold text-stone-900">
                      {bRun2.normalized_usage.input_tokens} / {bRun2.normalized_usage.cached_tokens}
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500">TTFT / 总耗时</div>
                    <div className="font-bold text-stone-900">
                      {bRun2.normalized_usage.ttft_ms}ms / {bRun2.normalized_usage.total_ms}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500">本轮费用（省 85.8%）</div>
                    <div className="font-bold text-emerald-700">
                      ${bRun2.normalized_usage.cost_usd.toFixed(6)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowRawJson((v) => !v)}
                className="text-xs font-bold text-blue-700 underline underline-offset-2 hover:text-blue-900"
              >
                {showRawJson ? '收起' : '展开'} API 原生 raw_usage JSON 与字段对照表
              </button>

              {showRawJson && (
                <div className="mt-3 space-y-3">
                  <div className="overflow-x-auto rounded-xl border border-stone-200">
                    <table className="w-full border-collapse text-left text-[11.5px]">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-100 text-stone-700">
                          <th className="px-3 py-1.5 font-bold">账单语义</th>
                          <th className="px-3 py-1.5 font-bold">A2（失效）</th>
                          <th className="px-3 py-1.5 font-bold">B2（命中）</th>
                          <th className="px-3 py-1.5 font-bold">跨厂商对应字段</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-stone-100">
                          <td className="px-3 py-1.5 font-semibold text-stone-800">总输入 Token</td>
                          <td className="px-3 py-1.5 font-mono">{aRun2.raw_usage.prompt_tokens}</td>
                          <td className="px-3 py-1.5 font-mono">{bRun2.raw_usage.prompt_tokens}</td>
                          <td className="px-3 py-1.5 font-mono text-stone-600">
                            prompt_tokens / input_tokens
                          </td>
                        </tr>
                        <tr className="border-b border-stone-100">
                          <td className="px-3 py-1.5 font-semibold text-stone-800">缓存命中 Token</td>
                          <td className="px-3 py-1.5 font-mono text-rose-700">0</td>
                          <td className="px-3 py-1.5 font-mono font-bold text-emerald-700">
                            {bRun2.raw_usage.prompt_cache_hit_tokens}
                          </td>
                          <td className="px-3 py-1.5 font-mono text-stone-600">
                            cached_tokens / prompt_cache_hit_tokens / cache_read_input_tokens
                          </td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1.5 font-semibold text-stone-800">未命中新计算</td>
                          <td className="px-3 py-1.5 font-mono text-rose-700">
                            {aRun2.raw_usage.prompt_cache_miss_tokens}
                          </td>
                          <td className="px-3 py-1.5 font-mono text-emerald-700">
                            {bRun2.raw_usage.prompt_cache_miss_tokens}
                          </td>
                          <td className="px-3 py-1.5 font-mono text-stone-600">
                            prompt_cache_miss_tokens / 非命中全价输入
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <CodeBlock
                      code={JSON.stringify(aRun2.raw_usage, null, 2)}
                      language="json"
                      title="A 组 Run 2 raw_usage"
                      tone="light"
                      compact
                      wrap
                    />
                    <CodeBlock
                      code={JSON.stringify(bRun2.raw_usage, null, 2)}
                      language="json"
                      title="B 组 Run 2 raw_usage"
                      tone="light"
                      compact
                      wrap
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!insideModal && (
        <CompareModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={`Prompt Cache Hit 全屏完整对照 · ${cacheData.model}`}
        subtitle="A 组首行时间戳失效 vs. B 组静态前置命中（97.9% Hit）"
        toolbar={
          <button
            type="button"
            onClick={() => {
              if (pickedBadLine === null) revealWithScan(1);
              else {
                setScanPct(0);
                setScanning(true);
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Play className="h-3 w-3" />
            {pickedBadLine === null ? '揭晓账单并扫描' : '重播扫描波'}
          </button>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-stone-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between border-b border-stone-100 pb-2 text-xs">
                <span className="font-bold text-rose-900">A 组前缀（Run 1 → Run 2）</span>
                <span className="rounded bg-rose-100 px-2 py-0.5 font-mono text-[10.5px] font-bold text-rose-800">
                  Cache {aRate}%
                </span>
              </div>
              <div className="space-y-1.5 font-mono text-[11.5px]">
                {aLines.map(({ lineNum, text, run1Text }) => (
                  <div
                    key={lineNum}
                    className={`rounded-lg border p-2 ${
                      lineNum === 1 ? 'border-rose-300 bg-rose-50 text-rose-950' : 'border-stone-200 bg-stone-50/70'
                    }`}
                  >
                    {run1Text !== text && (
                      <div className="mb-1 text-[10.5px] text-stone-500">
                        <span className="mr-1 rounded bg-stone-200 px-1 font-bold">Run 1</span>
                        {run1Text}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap break-words">
                      <span className="mr-2 font-bold text-stone-400">L{lineNum}</span>
                      {text}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-stone-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between border-b border-stone-100 pb-2 text-xs">
                <span className="font-bold text-emerald-900">B 组前缀（静态前置 + 末尾提问）</span>
                <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10.5px] font-bold text-emerald-800">
                  Cache {bRate}%
                </span>
              </div>
              <div className="space-y-1.5 font-mono text-[11.5px]">
                {bLines.map(({ lineNum, text }) => (
                  <div
                    key={lineNum}
                    className="rounded-lg border border-emerald-200/70 bg-emerald-50/50 p-2 whitespace-pre-wrap break-words text-emerald-950"
                  >
                    <span className="mr-2 font-bold text-emerald-600">L{lineNum}</span>
                    {text}
                  </div>
                ))}
                <div className="space-y-1 rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-[11px] text-sky-950">
                  <div>
                    <span className="mr-1 rounded bg-stone-200 px-1 font-bold text-stone-700">Run 1 末尾</span>
                    {cacheData.prefix_preview_lines.b_tail_diff.run1_tail}
                  </div>
                  <div className="font-semibold">
                    <span className="mr-1 rounded bg-sky-200 px-1 font-bold text-sky-900">Run 2 末尾</span>
                    {cacheData.prefix_preview_lines.b_tail_diff.run2_tail}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <CodeBlock
              code={JSON.stringify(aRun2.raw_usage, null, 2)}
              language="json"
              title="A 组 Run 2 原生 raw_usage（Hit = 0）"
              tone="light"
              compact
              wrap
            />
            <CodeBlock
              code={JSON.stringify(bRun2.raw_usage, null, 2)}
              language="json"
              title="B 组 Run 2 原生 raw_usage（Hit = 8,960）"
              tone="light"
              compact
              wrap
            />
          </div>
        </div>
      </CompareModal>
      )}
    </div>
  );
}

function NoiseComparator() {
  const clean = noiseData.clean_group;
  const noisy = noiseData.noisy_group;
  const insideModal = useInsideModal();
  const [showPromptDiff, setShowPromptDiff] = useState(true);
  const [expandNoisyOutput, setExpandNoisyOutput] = useState(false);
  const [modalOpen, setModalOpen] = useState(() => !insideModal && shouldAutoOpenModal('noise'));
  const [modalFilter, setModalFilter] = useState<'both' | 'prompt' | 'output'>('both');

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div>
          <h4 className="text-sm font-extrabold text-stone-900">
            输入 Prompt 信噪比与实录输出对照（{noiseData.model} · effort: {noiseData.reasoning_effort}）
          </h4>
          <p className="text-xs text-stone-500">真实根因：{noiseData.root_cause_truth}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
            <FileWarning className="h-3.5 w-3.5" />
            思考 Token 增至 7.1× · 费用增至 4.3×
          </span>
          <button
            type="button"
            onClick={() => setShowPromptDiff((v) => !v)}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
          >
            {showPromptDiff ? '收起输入 Prompt 对比' : '展开输入 Prompt 对比'}
          </button>
          {!insideModal && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              浮窗并排对比
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* Prompt Input Contrast Panel */}
        {showPromptDiff && (
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-stone-900">
                输入侧 Prompt 对比（相同 Bug · Clean 443t vs. Noisy 8,398t）
              </span>
              <span className="text-[11px] text-stone-500">
                有效信息同为 2 个小文件 + 3 行报错；Noisy 组被构建警告与失败历史淹没（有效信号仅占 ~5.3%）
              </span>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="min-w-0">
                <CodeBlock
                  code={clean.prompt_preview}
                  language="ts"
                  title="Clean 输入（443 tokens · 100% 有效信号）"
                  tone="light"
                  compact
                  wrap
                  maxHeightClass="max-h-56"
                />
              </div>
              <div className="min-w-0">
                <CodeBlock
                  code={noisy.prompt_preview_head}
                  language="text"
                  title={`Noisy 输入节选（共 ${noisy.prompt_char_length.toLocaleString()} 字符 / 8,398 tokens）`}
                  tone="light"
                  compact
                  wrap
                  maxHeightClass="max-h-56"
                />
              </div>
            </div>
          </div>
        )}

        {/* Model Output Contrast */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col rounded-xl border border-emerald-200 bg-emerald-50/30 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-emerald-950">{clean.label}</span>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            </div>
            <div className="mb-3 grid grid-cols-3 gap-2 rounded-lg bg-white p-2.5 text-xs ring-1 ring-emerald-200">
              <div>
                <div className="text-stone-500">输入 / 输出</div>
                <div className="font-bold">
                  {clean.normalized_usage.input_tokens} / {clean.normalized_usage.output_tokens}
                </div>
              </div>
              <div>
                <div className="text-stone-500">内部思考 Token</div>
                <div className="font-bold">{clean.normalized_usage.reasoning_tokens}</div>
              </div>
              <div>
                <div className="text-stone-500">耗时 / 费用</div>
                <div className="font-bold text-emerald-700">
                  {(clean.normalized_usage.total_ms / 1000).toFixed(2)}s · ${clean.normalized_usage.cost_usd}
                </div>
              </div>
            </div>
            <div className="flex-1 rounded-lg bg-white p-3.5 ring-1 ring-stone-200">
              <RichMarkdown content={clean.output} compact />
            </div>
          </div>

          <div className="flex min-w-0 flex-col rounded-xl border border-rose-200 bg-rose-50/30 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-rose-950">{noisy.label}</span>
              <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
            </div>
            <div className="mb-3 grid grid-cols-3 gap-2 rounded-lg bg-white p-2.5 text-xs ring-1 ring-rose-200">
              <div>
                <div className="text-stone-500">输入 / 输出</div>
                <div className="font-bold text-rose-700">
                  {noisy.normalized_usage.input_tokens} / {noisy.normalized_usage.output_tokens}
                </div>
              </div>
              <div>
                <div className="text-stone-500">内部思考（7.1×）</div>
                <div className="font-bold text-rose-700">{noisy.normalized_usage.reasoning_tokens}</div>
              </div>
              <div>
                <div className="text-stone-500">耗时 / 费用</div>
                <div className="font-bold text-rose-700">
                  {(noisy.normalized_usage.total_ms / 1000).toFixed(2)}s · ${noisy.normalized_usage.cost_usd}
                </div>
              </div>
            </div>
            <div className="relative flex-1 rounded-lg bg-white p-3.5 ring-1 ring-stone-200">
              <div className={!expandNoisyOutput ? 'max-h-72 overflow-hidden' : ''}>
                <RichMarkdown content={noisy.output} compact />
              </div>
              {!expandNoisyOutput && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 rounded-b-lg bg-gradient-to-t from-white via-white/85 to-transparent" />
              )}
            </div>
            <button
              type="button"
              onClick={() => setExpandNoisyOutput((v) => !v)}
              className="mt-2 inline-flex items-center gap-1 self-start text-xs font-bold text-rose-800 hover:text-rose-950"
            >
              {expandNoisyOutput ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  收起冗长输出
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  展开完整输出（含逐条驳斥无关警告过程）
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {!insideModal && (
        <CompareModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={`Clean vs. Noisy 上下文全屏对照（${noiseData.model}）`}
        subtitle={`真实根因：${noiseData.root_cause_truth}`}
        toolbar={
          <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-[11px]">
            {(
              [
                ['both', 'Prompt + 输出同屏'],
                ['prompt', '仅对比输入 Prompt'],
                ['output', '仅对比模型输出'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setModalFilter(id)}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  modalFilter === id ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      >
        <div className="space-y-5">
          {(modalFilter === 'both' || modalFilter === 'prompt') && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-stone-900">
                  输入侧 Prompt 对比（Clean 443 tokens · 100% 信号 vs. Noisy 8,398 tokens · ~5.3% 信号）
                </span>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="min-w-0">
                  <CodeBlock
                    code={clean.prompt_preview}
                    language="ts"
                    title="Clean 输入（仅 2 个核心文件 + 3 行报错 · 443 tokens）"
                    tone="light"
                    compact
                    wrap
                  />
                </div>
                <div className="min-w-0">
                  <CodeBlock
                    code={noisy.prompt_preview_head}
                    language="text"
                    title={`Noisy 输入节选（共 ${noisy.prompt_char_length.toLocaleString()} 字符 / 8,398 tokens）`}
                    tone="light"
                    compact
                    wrap
                  />
                </div>
              </div>
            </div>
          )}

          {(modalFilter === 'both' || modalFilter === 'output') && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-emerald-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between border-b border-emerald-100 pb-2 text-xs">
                  <span className="font-bold text-emerald-950">{clean.label}</span>
                  <span className="font-mono font-bold text-emerald-700">
                    思考 {clean.normalized_usage.reasoning_tokens}t · {(clean.normalized_usage.total_ms / 1000).toFixed(2)}s · ${clean.normalized_usage.cost_usd}
                  </span>
                </div>
                <RichMarkdown content={clean.output} compact />
              </div>

              <div className="min-w-0 rounded-xl border border-rose-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between border-b border-rose-100 pb-2 text-xs">
                  <span className="font-bold text-rose-950">{noisy.label}</span>
                  <span className="font-mono font-bold text-rose-700">
                    思考 {noisy.normalized_usage.reasoning_tokens}t (7.1×) · {(noisy.normalized_usage.total_ms / 1000).toFixed(2)}s · ${noisy.normalized_usage.cost_usd}
                  </span>
                </div>
                <RichMarkdown content={noisy.output} compact />
              </div>
            </div>
          )}
        </div>
      </CompareModal>
      )}
    </div>
  );
}

function WebSearchComparator() {
  const noS = webData.without_search;
  const withS = webData.with_cropped_fetch;
  const insideModal = useInsideModal();
  const [modalOpen, setModalOpen] = useState(() => !insideModal && shouldAutoOpenModal('web-search'));

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-blue-600" />
          <h4 className="text-sm font-extrabold text-stone-900">
            Web Search 时效对照（实测 Node 26 Breaking Change）
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-stone-500">数据源：{webData.source_url}</span>
          {!insideModal && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              浮窗对比
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs leading-relaxed text-stone-800">
          <div className="mb-1 text-[10.5px] font-bold tracking-wide text-stone-500 uppercase">
            输入问题（两组完全一致）
          </div>
          {webData.query}
        </div>

        {/* Input Context Injection Strip */}
        <div className="grid gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3 text-xs md:grid-cols-2">
          <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-stone-200">
            <span className="font-semibold text-stone-700">无联网输入上下文</span>
            <span className="font-mono font-bold text-rose-700">
              仅问题本身 · {noS.normalized_usage.input_tokens} tokens
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-emerald-200">
            <span className="font-semibold text-stone-700">裁剪 Fetch 后上下文</span>
            <span className="font-mono font-bold text-emerald-700">
              问题 + {withS.extracted_chars.toLocaleString()} 字文档核心 · {withS.normalized_usage.input_tokens} tokens
            </span>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-rose-200 bg-rose-50/40 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-rose-950">{noS.label}</span>
              <span className="shrink-0 rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                输入 {noS.normalized_usage.input_tokens} tokens
              </span>
            </div>
            <div className="rounded-lg bg-white p-3 ring-1 ring-rose-200">
              <RichMarkdown content={noS.output} compact />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-rose-800">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> {noS.normalized_usage.total_ms}ms
              </span>
              <span className="inline-flex items-center gap-1">
                <Coins className="h-3 w-3" /> ${noS.normalized_usage.cost_usd}
              </span>
              <span>结论：凭旧记忆编造已失效的 flag</span>
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-emerald-950">{withS.label}</span>
              <span className="shrink-0 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                输入 {withS.normalized_usage.input_tokens} (+{withS.token_increment}t)
              </span>
            </div>
            <div className="rounded-lg bg-white p-3 ring-1 ring-emerald-200">
              <RichMarkdown content={withS.output} compact />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-emerald-800">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> {withS.normalized_usage.total_ms}ms
              </span>
              <span className="inline-flex items-center gap-1">
                <Coins className="h-3 w-3" /> ${withS.normalized_usage.cost_usd}
              </span>
              <span>结论：准确识别 v26.0.0 已移除该 flag</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950">
          <strong>{webData.raw_html_noise_warning.label}：</strong>
          该文档页原始 HTML 高达{' '}
          <strong>{webData.raw_html_noise_warning.raw_html_bytes.toLocaleString()} 字节</strong>
          （约 {webData.raw_html_noise_warning.estimated_raw_tokens.toLocaleString()} tokens）。
          {webData.raw_html_noise_warning.takeaway}
        </div>
      </div>

      {!insideModal && (
        <CompareModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Web Search 时效与网页裁剪全屏对照"
        subtitle={`数据源：${webData.source_url}`}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-stone-200 bg-white p-4 text-xs leading-relaxed text-stone-800">
            <div className="mb-1 font-bold text-stone-500">输入问题（两组完全一致）</div>
            {webData.query}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-rose-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between border-b border-rose-100 pb-2 text-xs">
                <span className="font-bold text-rose-950">{noS.label}</span>
                <span className="font-mono font-bold text-rose-700">
                  输入 {noS.normalized_usage.input_tokens}t · ${noS.normalized_usage.cost_usd}
                </span>
              </div>
              <RichMarkdown content={noS.output} compact />
            </div>
            <div className="min-w-0 rounded-xl border border-emerald-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between border-b border-emerald-100 pb-2 text-xs">
                <span className="font-bold text-emerald-950">{withS.label}</span>
                <span className="font-mono font-bold text-emerald-700">
                  输入 {withS.normalized_usage.input_tokens}t (+{withS.token_increment}t) · ${withS.normalized_usage.cost_usd}
                </span>
              </div>
              <RichMarkdown content={withS.output} compact />
            </div>
          </div>
        </div>
      </CompareModal>
      )}
    </div>
  );
}
