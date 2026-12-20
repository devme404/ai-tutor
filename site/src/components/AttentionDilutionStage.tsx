import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Eye, Plus, Sparkles } from 'lucide-react';
import { CONTEXT_NOISE_METRICS } from '../data/derivedMetrics.ts';
import { markLabExplored } from '../lib/progress.ts';

interface ContextBlock {
  id: string;
  label: string;
  kind: 'signal' | 'noise';
  tokens: string;
  tokenNum: number;
  weightClean: number;
  weightNoisy: number;
}

const BLOCKS: ContextBlock[] = [
  { id: 'b1', label: 'npm warn #1-30', kind: 'noise', tokens: '1.8k', tokenNum: 1800, weightClean: 0, weightNoisy: 0.08 },
  { id: 'b2', label: '旧失败尝试 #1', kind: 'noise', tokens: '0.7k', tokenNum: 700, weightClean: 0, weightNoisy: 0.11 },
  { id: 'b3', label: 'exporter.mjs 无关模块', kind: 'noise', tokens: '1.5k', tokenNum: 1500, weightClean: 0, weightNoisy: 0.09 },
  { id: 'b4', label: 'src/tags.mjs（核心）', kind: 'signal', tokens: '0.12k', tokenNum: 120, weightClean: 0.44, weightNoisy: 0.14 },
  { id: 'b5', label: 'npm warn #31-90', kind: 'noise', tokens: '2.1k', tokenNum: 2100, weightClean: 0, weightNoisy: 0.08 },
  { id: 'b6', label: 'src/search.mjs（核心）', kind: 'signal', tokens: '0.12k', tokenNum: 120, weightClean: 0.44, weightNoisy: 0.15 },
  { id: 'b7', label: '旧失败尝试 #2-3', kind: 'noise', tokens: '0.9k', tokenNum: 900, weightClean: 0, weightNoisy: 0.13 },
  { id: 'b8', label: 'theme-colors.mjs 无关', kind: 'noise', tokens: '1.0k', tokenNum: 1000, weightClean: 0, weightNoisy: 0.09 },
  { id: 'b9', label: '3 行报错（核心）', kind: 'signal', tokens: '0.07k', tokenNum: 70, weightClean: 0.12, weightNoisy: 0.13 },
];

const SIGNAL_IDS = BLOCKS.filter((b) => b.kind === 'signal').map((b) => b.id);
const ALL_IDS = BLOCKS.map((b) => b.id);
const TOTAL_NOISE_TOK = BLOCKS.filter((b) => b.kind === 'noise').reduce((s, b) => s + b.tokenNum, 0);

interface AttentionDilutionStageProps {
  initialMode?: 'clean' | 'noisy';
  autoDemoSwitch?: boolean;
}

export function AttentionDilutionStage({
  initialMode = 'clean',
  autoDemoSwitch = false,
}: AttentionDilutionStageProps = {}) {
  const [activeIds, setActiveIds] = useState<string[]>(
    initialMode === 'clean' ? SIGNAL_IDS : ALL_IDS,
  );

  useEffect(() => {
    setActiveIds(initialMode === 'clean' ? SIGNAL_IDS : ALL_IDS);
  }, [initialMode]);

  useEffect(() => {
    if (!autoDemoSwitch) return;
    setActiveIds(SIGNAL_IDS);
    const t = setTimeout(() => setActiveIds(ALL_IDS), 950);
    return () => clearTimeout(t);
  }, [autoDemoSwitch]);

  const activeSet = new Set(activeIds);
  const visibleBlocks = BLOCKS.filter((b) => activeSet.has(b.id));
  const activeSignals = visibleBlocks.filter((b) => b.kind === 'signal');
  const activeNoise = visibleBlocks.filter((b) => b.kind === 'noise');

  const activeNoiseTokens = activeNoise.reduce((s, b) => s + b.tokenNum, 0);
  const noiseRatio = TOTAL_NOISE_TOK > 0 ? activeNoiseTokens / TOTAL_NOISE_TOK : 0;

  // Compute dynamic normalized SVG attention weights
  const rawWeights = visibleBlocks.map((b) => {
    const base = b.kind === 'signal' ? b.weightClean : b.weightNoisy;
    return base * (b.kind === 'signal' ? 1 - 0.58 * noiseRatio : 1);
  });
  const sumWeights = Math.max(0.01, rawWeights.reduce((s, w) => s + w, 0));
  const normalizedWeights = new Map(
    visibleBlocks.map((b, i) => [b.id, rawWeights[i] / sumWeights]),
  );

  const signalShare = visibleBlocks.reduce(
    (sum, b) => sum + (b.kind === 'signal' ? Math.round((normalizedWeights.get(b.id) ?? 0) * 100) : 0),
    0,
  );
  // Calibrated exactly to 02-context-noise.json endpoints
  const baseSignalInput = Math.round(
    (activeSignals.reduce((s, b) => s + b.tokenNum, 0) / 310) * CONTEXT_NOISE_METRICS.clean.inputTokens,
  );
  const inputTokens = Math.round(
    baseSignalInput + (CONTEXT_NOISE_METRICS.noisy.inputTokens - CONTEXT_NOISE_METRICS.clean.inputTokens) * noiseRatio,
  );
  const thinkingTokens = Math.round(
    CONTEXT_NOISE_METRICS.clean.reasoningTokens +
      (CONTEXT_NOISE_METRICS.noisy.reasoningTokens - CONTEXT_NOISE_METRICS.clean.reasoningTokens) * noiseRatio,
  );
  const isCleanOnly = activeSignals.length === 3 && activeNoise.length === 0;
  const isFullNoisy = activeIds.length === ALL_IDS.length;

  const setPreset = (next: 'clean' | 'noisy') => {
    setActiveIds(next === 'clean' ? SIGNAL_IDS : ALL_IDS);
    markLabExplored('attention-cache');
  };

  const toggleBlock = (id: string) => {
    setActiveIds((prev) => {
      const exists = prev.includes(id);
      if (exists && prev.length <= 1) return prev; // keep at least 1 block visible
      return exists ? prev.filter((x) => x !== id) : BLOCKS.map((b) => b.id).filter((x) => x === id || prev.includes(x));
    });
    markLabExplored('attention-cache');
  };

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-blue-600" />
          <div>
            <h4 className="text-sm font-bold text-stone-900">
              上下文注意力分散与交互裁剪台（点击剔除或加入模块）
            </h4>
            <p className="text-xs text-stone-500">
              点击画布内色块或下方标签手动清理噪声，实时观察注意力收敛与思考 Token 变化
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setPreset('clean')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              isCleanOnly
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
            }`}
          >
            一键精简 Clean (3 块)
          </button>
          <button
            type="button"
            onClick={() => setPreset('noisy')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              isFullNoisy
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
            }`}
          >
            塞满噪声 Noisy (9 块)
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div className="grid gap-4 lg:grid-cols-12">
          {/* SVG Attention Beams (Click any block to prune!) */}
          <div className="min-w-0 rounded-xl border border-stone-200 bg-zinc-950 p-4 lg:col-span-8">
            <svg viewBox="0 0 640 230" className="w-full select-none">
              {visibleBlocks.map((b, i) => {
                const useTwoRows = visibleBlocks.length > 5;
                const row = useTwoRows && i >= Math.ceil(visibleBlocks.length / 2) ? 1 : 0;
                const firstRowCount = useTwoRows
                  ? Math.ceil(visibleBlocks.length / 2)
                  : visibleBlocks.length;
                const colCount = useTwoRows
                  ? row === 0
                    ? firstRowCount
                    : visibleBlocks.length - firstRowCount
                  : visibleBlocks.length;
                const colIdx = useTwoRows && row === 1 ? i - firstRowCount : i;
                const gap = 10;
                const boxW = Math.min(185, Math.floor((600 - (colCount - 1) * gap) / Math.max(1, colCount)));
                const totalW = colCount * boxW + (colCount - 1) * gap;
                const startX = (640 - totalW) / 2;
                const x = startX + colIdx * (boxW + gap);
                const y = useTwoRows ? (row === 0 ? 14 : 76) : 34;
                const cx = x + boxW / 2;
                const lineEndY = y + 46;
                const weight = normalizedWeights.get(b.id) ?? 0;
                const isSig = b.kind === 'signal';

                return (
                  <g
                    key={b.id}
                    onClick={() => toggleBlock(b.id)}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                  >
                    <line
                      x1={320}
                      y1={180}
                      x2={cx}
                      y2={lineEndY}
                      stroke={isSig ? '#38bdf8' : '#fb7185'}
                      strokeWidth={Math.max(1.2, weight * 14)}
                      strokeOpacity={isSig ? 0.85 : 0.48}
                      className="anim-dash-flow"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={boxW}
                      height={46}
                      rx={8}
                      fill={isSig ? '#0c4a6e' : '#3f1d2b'}
                      stroke={isSig ? '#38bdf8' : '#f43f5e'}
                      strokeWidth={isSig ? 1.8 : 1}
                    />
                    <text
                      x={cx}
                      y={y + 19}
                      textAnchor="middle"
                      className="fill-white text-[10px] font-bold"
                    >
                      {b.label}
                    </text>
                    <text
                      x={cx}
                      y={y + 35}
                      textAnchor="middle"
                      className="fill-zinc-300 font-mono text-[9px]"
                    >
                      {b.tokens} · 权重 {Math.round(weight * 100)}%
                    </text>
                  </g>
                );
              })}

              {/* Query Origin Node */}
              <rect
                x={205}
                y={180}
                width={230}
                height={36}
                rx={10}
                fill="#18181b"
                stroke={isCleanOnly ? '#10b981' : '#f59e0b'}
                strokeWidth={2}
              />
              <text x={320} y={202} textAnchor="middle" className="fill-zinc-100 text-[11px] font-bold">
                当前 Query：为什么优惠码未生效？
              </text>
            </svg>
          </div>

          {/* Live Telemetry Readout */}
          <div className="flex min-w-0 flex-col justify-between space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4 lg:col-span-4">
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                实时注意力与思考预算估算
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-stone-600">有效信号注意力占比</span>
                  <span
                    className={`font-extrabold ${
                      signalShare >= 85 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {signalShare}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    style={{ width: `${signalShare}%` }}
                    className={`h-full transition-all duration-300 ${
                      signalShare >= 85 ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-stone-200">
                  <div className="text-[11px] text-stone-500">输入 Tokens</div>
                  <div
                    className={`mt-0.5 text-base font-extrabold ${
                      activeNoise.length === 0 ? 'text-stone-900' : 'text-rose-700'
                    }`}
                  >
                    {inputTokens.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-stone-200">
                  <div className="text-[11px] text-stone-500">内部思考 Tokens</div>
                  <div
                    className={`mt-0.5 text-base font-extrabold ${
                      activeNoise.length === 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {thinkingTokens.toLocaleString()}
                    {thinkingTokens > 300 && (
                      <span className="ml-1 text-[10px]">
                        ({(thinkingTokens / 179).toFixed(1)}×)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <p className="rounded-lg bg-white p-2.5 text-[11px] leading-relaxed text-stone-700 ring-1 ring-stone-200">
              {activeSignals.length < 3
                ? `缺少 ${3 - activeSignals.length} 块核心证据：上下文虽短，但无法确定完整报错调用链。`
                : activeNoise.length === 0
                  ? `已精简至 3 块纯核心信号：模型注意力 100% 集中在 note-cli 根因代码与报错行，${CONTEXT_NOISE_METRICS.clean.totalSecStr} 秒直接给出补丁。`
                  : `当前仍混入 ${activeNoise.length} 块噪声（${(activeNoiseTokens / 1000).toFixed(1)}K tokens），模型需消耗额外推理算力逐条排除。`}
            </p>
          </div>
        </div>

        {/* Clickable 9-Chip Context Pruning Bar */}
        <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-stone-700">
              上下文切片开关（已选中 {visibleBlocks.length}/9 块 · 蓝色=核心证据，红框=无关噪声）
            </span>
            {activeSignals.length < 3 && (
              <button
                type="button"
                onClick={() =>
                  setActiveIds((prev) => Array.from(new Set([...prev, ...SIGNAL_IDS])))
                }
                className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-900 hover:bg-amber-200"
              >
                <AlertTriangle className="h-3 w-3" />
                恢复 3 块核心证据
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {BLOCKS.map((b) => {
              const on = activeSet.has(b.id);
              const isSig = b.kind === 'signal';
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => toggleBlock(b.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                    on
                      ? isSig
                        ? 'border-sky-300 bg-sky-50 text-sky-950 ring-1 ring-sky-200'
                        : 'border-rose-300 bg-rose-50 text-rose-900'
                      : 'border-stone-200 bg-white text-stone-400 line-through hover:text-stone-700'
                  }`}
                >
                  {on ? <Check className="h-3 w-3 shrink-0" /> : <Plus className="h-3 w-3 shrink-0" />}
                  <span>{b.label}</span>
                  <span className="font-mono text-[10px] opacity-75">{b.tokens}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
