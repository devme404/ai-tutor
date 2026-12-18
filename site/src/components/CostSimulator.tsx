import { useEffect, useMemo, useState } from 'react';
import { Calculator, Play, RotateCcw, Zap } from 'lucide-react';
import { markLabExplored } from '../lib/progress.ts';

interface CostSimulatorProps {
  defaultCacheEnabled?: boolean;
  autoStartPlay?: boolean;
  initialBreakPrefixTurn5?: boolean;
  initialPresetId?: 'light' | 'agent' | 'heavy';
}

export function CostSimulator({
  defaultCacheEnabled = true,
  autoStartPlay = false,
  initialBreakPrefixTurn5 = false,
  initialPresetId,
}: CostSimulatorProps = {}) {
  const [turns, setTurns] = useState(10);
  const [baseTokens, setBaseTokens] = useState(5000);
  const [deltaPerTurn, setDeltaPerTurn] = useState(1500);
  const [outputPerTurn, setOutputPerTurn] = useState(600);
  const [cacheEnabled, setCacheEnabled] = useState(defaultCacheEnabled);
  const [breakPrefixTurn5, setBreakPrefixTurn5] = useState(initialBreakPrefixTurn5);
  const [animTurn, setAnimTurn] = useState(1);
  const [playing, setPlaying] = useState(autoStartPlay);

  const PRESETS = [
    { id: 'light', label: '轻度对话 (6 轮 · 2K 基线)', turns: 6, base: 2000, delta: 600, out: 400 },
    { id: 'agent', label: '标准 Agent (10 轮 · 5K 基线)', turns: 10, base: 5000, delta: 1500, out: 600 },
    { id: 'heavy', label: '长会话拉扯 (18 轮 · 12K 基线)', turns: 18, base: 12000, delta: 2500, out: 1200 },
  ] as const;

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setTurns(p.turns);
    setBaseTokens(p.base);
    setDeltaPerTurn(p.delta);
    setOutputPerTurn(p.out);
    markLabExplored('snowball-bill');
  };

  useEffect(() => {
    setCacheEnabled(defaultCacheEnabled);
  }, [defaultCacheEnabled]);

  useEffect(() => {
    setBreakPrefixTurn5(initialBreakPrefixTurn5);
  }, [initialBreakPrefixTurn5]);

  useEffect(() => {
    if (!initialPresetId) return;
    const found = PRESETS.find((p) => p.id === initialPresetId);
    if (found) applyPreset(found);
  }, [initialPresetId]);

  useEffect(() => {
    if (autoStartPlay) {
      setAnimTurn(1);
      setPlaying(true);
    }
  }, [autoStartPlay, defaultCacheEnabled, initialBreakPrefixTurn5]);

  const PRICE_IN = 0.27;
  const PRICE_CACHED = 0.028;
  const PRICE_OUT = 1.1;

  const data = useMemo(() => {
    const rows: Array<{
      turn: number;
      noCacheCost: number;
      withCacheCost: number;
      cumNoCache: number;
      cumWithCache: number;
      inputTokens: number;
    }> = [];

    let cumNo = 0;
    let cumYes = 0;
    let totalInput = 0;

    for (let t = 1; t <= turns; t++) {
      const prevInput = baseTokens + (t - 2) * deltaPerTurn;
      const curInput = baseTokens + (t - 1) * deltaPerTurn;
      totalInput += curInput;

      const noCacheCost = (curInput * PRICE_IN + outputPerTurn * PRICE_OUT) / 1_000_000;
      const prefixBrokenHere = breakPrefixTurn5 && t === 5;
      const cachedInput = t === 1 || prefixBrokenHere ? 0 : Math.round(prevInput * 0.92);
      const uncachedInput = Math.max(0, curInput - cachedInput);
      const withCacheCost =
        (uncachedInput * PRICE_IN + cachedInput * PRICE_CACHED + outputPerTurn * PRICE_OUT) /
        1_000_000;

      cumNo += noCacheCost;
      cumYes += withCacheCost;

      rows.push({
        turn: t,
        noCacheCost,
        withCacheCost,
        cumNoCache: cumNo,
        cumWithCache: cumYes,
        inputTokens: curInput,
      });
    }

    const savedPct = cumNo > 0 ? Math.round(((cumNo - cumYes) / cumNo) * 100) : 0;
    return { rows, cumNo, cumYes, savedPct, totalInput };
  }, [turns, baseTokens, deltaPerTurn, outputPerTurn, breakPrefixTurn5]);

  useEffect(() => {
    if (animTurn > turns) setAnimTurn(turns);
  }, [turns, animTurn]);

  useEffect(() => {
    if (!playing) return;
    if (animTurn >= turns) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setAnimTurn((a) => a + 1);
    }, 480);
    return () => clearTimeout(timer);
  }, [playing, animTurn, turns]);

  const maxTurnCost = Math.max(
    0.0001,
    ...data.rows.map((r) => Math.max(r.noCacheCost, r.withCacheCost)),
  );
  const currentRow = data.rows[Math.min(animTurn - 1, data.rows.length - 1)] ?? data.rows[0];

  const startPlay = () => {
    markLabExplored('snowball-bill');
    setAnimTurn(1);
    setPlaying(true);
  };

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-stone-900">
              多轮 Agent 请求载荷与缓存模拟
            </h4>
            <p className="text-xs text-stone-500">
              按 deepseek-flash 单价（输入 $0.27 / 缓存 $0.028 / 输出 $1.10 per 1M）实时测算
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={startPlay}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            {playing ? `发送第 ${animTurn}/${turns} 轮…` : '播放多轮发包过程'}
          </button>
          {cacheEnabled && (
            <button
              type="button"
              onClick={() => {
                setBreakPrefixTurn5((v) => !v);
                markLabExplored('snowball-bill');
              }}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                breakPrefixTurn5
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              {breakPrefixTurn5 ? '已开启：第 5 轮前缀变动' : '模拟第 5 轮前缀变动（缓存失效）'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCacheEnabled((v) => !v);
              markLabExplored('snowball-bill');
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
              cacheEnabled
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-rose-100 text-rose-800 ring-1 ring-rose-300'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Prompt Cache：{cacheEnabled ? '开启 (92%复用)' : '关闭'}
          </button>
        </div>
      </div>

      <div className="p-5">
        {/* One-Click Scenario Presets */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-stone-500">场景预设：</span>
            {PRESETS.map((p) => {
              const active =
                turns === p.turns && baseTokens === p.base && deltaPerTurn === p.delta;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition ${
                    active
                      ? 'bg-stone-900 text-white shadow-2xs'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          {cacheEnabled && breakPrefixTurn5 && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              第 5 轮前缀失效导致单轮费用回弹（T6 起重建缓存）
            </span>
          )}
        </div>
        {/* Live Packet Snowball Stage */}
        <div className="mb-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-zinc-200">
              第 {animTurn} 轮 HTTP 请求实际塞入的历史载荷（{(currentRow.inputTokens / 1000).toFixed(1)}K tokens）
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-amber-300">
                截至第 {animTurn} 轮累计：
                <strong>
                  ${(cacheEnabled ? currentRow.cumWithCache : currentRow.cumNoCache).toFixed(4)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setAnimTurn(1);
                }}
                className="rounded border border-zinc-700 p-1 text-zinc-400 hover:text-white"
                title="重置到第 1 轮"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-sky-500/20 px-2 py-1 font-mono text-[11px] font-bold text-sky-300 ring-1 ring-sky-500/40">
              System + 规范 ({(baseTokens / 1000).toFixed(0)}K)
            </span>
            {Array.from({ length: animTurn - 1 }, (_, i) => {
              const brokenTurn = cacheEnabled && breakPrefixTurn5 && i + 1 === 5;
              const hit = cacheEnabled && !brokenTurn;
              return (
                <span
                  key={i}
                  className={`anim-pop-in rounded-md px-2 py-1 font-mono text-[10px] font-bold ${
                    brokenTurn
                      ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50'
                      : hit
                        ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                        : 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-500/40'
                  }`}
                >
                  {brokenTurn ? `T${i + 1} 前缀失效` : hit ? `T${i + 1} 缓存复用` : `T${i + 1} 重发全价`}
                </span>
              );
            })}
            <span className="anim-pop-in rounded-md bg-amber-500 px-2 py-1 font-mono text-[11px] font-extrabold text-zinc-950">
              + 新轮 T{animTurn} (+{(deltaPerTurn / 1000).toFixed(1)}K)
            </span>
          </div>
          <div className="mt-2.5 text-[11px] text-zinc-400">
            {cacheEnabled && animTurn > 1
              ? breakPrefixTurn5
                ? '已开启第 5 轮前缀破坏模拟：前 4 轮复用缓存，第 5 轮因前缀改变全价重算，第 6 轮起重新建立前缀缓存。'
                : '开启缓存后，第 1～' + (animTurn - 1) + ' 轮历史块以 1/10 单价复用，仅末尾新增块按全价 Prefill。'
              : '未命中缓存时，每一轮都要把前面所有历史消息与工具报错按全价重算一遍，账单呈等差数列递增。'}
          </div>
        </div>

        {/* Sliders */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 text-xs">
            <div className="flex justify-between font-bold text-stone-800">
              <span>对话轮数</span>
              <span className="text-blue-600">{turns} 轮</span>
            </div>
            <input
              type="range"
              min={3}
              max={24}
              value={turns}
              onChange={(e) => {
                setTurns(Number(e.target.value));
                markLabExplored('snowball-bill');
              }}
              className="mt-2 w-full accent-blue-600"
            />
          </label>

          <label className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 text-xs">
            <div className="flex justify-between font-bold text-stone-800">
              <span>首轮基础上下文</span>
              <span className="text-blue-600">{(baseTokens / 1000).toFixed(1)}K</span>
            </div>
            <input
              type="range"
              min={2000}
              max={20000}
              step={1000}
              value={baseTokens}
              onChange={(e) => {
                setBaseTokens(Number(e.target.value));
                markLabExplored('snowball-bill');
              }}
              className="mt-2 w-full accent-blue-600"
            />
          </label>

          <label className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 text-xs">
            <div className="flex justify-between font-bold text-stone-800">
              <span>每轮增量负载</span>
              <span className="text-blue-600">+{deltaPerTurn}t</span>
            </div>
            <input
              type="range"
              min={500}
              max={4000}
              step={250}
              value={deltaPerTurn}
              onChange={(e) => {
                setDeltaPerTurn(Number(e.target.value));
                markLabExplored('snowball-bill');
              }}
              className="mt-2 w-full accent-blue-600"
            />
          </label>

          <label className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 text-xs">
            <div className="flex justify-between font-bold text-stone-800">
              <span>每轮输出(含思考)</span>
              <span className="text-blue-600">{outputPerTurn}t</span>
            </div>
            <input
              type="range"
              min={200}
              max={2500}
              step={100}
              value={outputPerTurn}
              onChange={(e) => {
                setOutputPerTurn(Number(e.target.value));
                markLabExplored('snowball-bill');
              }}
              className="mt-2 w-full accent-blue-600"
            />
          </label>
        </div>

        {/* Summary KPI Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <div className="text-[11px] font-semibold text-stone-500">累计总发送输入 Token</div>
            <div className="mt-1 text-xl font-extrabold text-stone-900">
              {(data.totalInput / 1000).toFixed(1)}K
            </div>
            <div className="text-[11px] text-stone-500">
              末轮单次需发 {(data.rows[data.rows.length - 1].inputTokens / 1000).toFixed(1)}K
            </div>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5">
            <div className="text-[11px] font-semibold text-rose-800">无缓存总账单</div>
            <div className="mt-1 text-xl font-extrabold text-rose-700">${data.cumNo.toFixed(4)}</div>
            <div className="text-[11px] text-rose-700/80">每轮按原价重复发送全部历史</div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <div className="text-[11px] font-semibold text-emerald-800">开启前缀缓存后总账单</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-emerald-700">
                ${data.cumYes.toFixed(4)}
              </span>
              <span className="rounded-full bg-emerald-200/80 px-2 py-0.5 text-[11px] font-extrabold text-emerald-900">
                省 {data.savedPct}%
              </span>
            </div>
            <div className="text-[11px] text-emerald-800/80">第 2 轮起前缀近似打 1 折</div>
          </div>
        </div>

        {/* SVG Per-Turn Bar Chart */}
        <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50/70 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-stone-800">每轮单次请求费用走势对比</span>
            <div className="flex items-center gap-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-rose-700">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-400" />
                无缓存单轮费用
              </span>
              {cacheEnabled && (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                  命中缓存后单轮费用
                </span>
              )}
            </div>
          </div>

          <svg viewBox="0 0 680 150" className="h-36 w-full overflow-visible">
            {[0.25, 0.5, 0.75, 1].map((ratio) => (
              <line
                key={ratio}
                x1={0}
                x2={680}
                y1={130 - ratio * 115}
                y2={130 - ratio * 115}
                stroke="#e7e5e4"
                strokeDasharray="3 3"
              />
            ))}
            {data.rows.map((r, idx) => {
              const slotW = 680 / data.rows.length;
              const barW = Math.max(6, Math.min(20, slotW * (cacheEnabled ? 0.36 : 0.6)));
              const cx = idx * slotW + slotW / 2;
              const hNo = Math.max(2, (r.noCacheCost / maxTurnCost) * 112);
              const hYes = Math.max(2, (r.withCacheCost / maxTurnCost) * 112);
              const isCur = r.turn === animTurn;

              return (
                <g key={r.turn} opacity={r.turn <= animTurn || !playing ? 1 : 0.25}>
                  <rect
                    x={cacheEnabled ? cx - barW - 1 : cx - barW / 2}
                    y={130 - hNo}
                    width={barW}
                    height={hNo}
                    rx={3}
                    className={isCur ? 'fill-rose-600' : 'fill-rose-400/90'}
                  />
                  {cacheEnabled && (
                    <rect
                      x={cx + 1}
                      y={130 - hYes}
                      width={barW}
                      height={hYes}
                      rx={3}
                      className={
                        breakPrefixTurn5 && r.turn === 5
                          ? 'fill-amber-500'
                          : isCur
                            ? 'fill-emerald-600'
                            : 'fill-emerald-500'
                      }
                    />
                  )}
                  {(data.rows.length <= 14 || r.turn % 2 === 1 || r.turn === data.rows.length) && (
                    <text
                      x={cx}
                      y={145}
                      textAnchor="middle"
                      className={`text-[10px] font-mono ${isCur ? 'fill-blue-700 font-bold' : 'fill-stone-500'}`}
                    >
                      T{r.turn}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
