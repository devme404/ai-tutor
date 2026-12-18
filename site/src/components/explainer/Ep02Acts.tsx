import { ArrowRight, FileCode2 } from 'lucide-react';
import { useMemo } from 'react';
import cacheFixture from '../../fixtures/02-cache-hit.json';
import noiseFixture from '../../fixtures/02-context-noise.json';
import { easeInOutCubic, easeOutCubic, fadeWindow, lerp, seg, spring } from './motion.ts';

interface Sim20Point {
  turn: number;
  stable: number;
  once: number;
  dynamic: number;
}

const SIM20_SERIES: Sim20Point[] = (() => {
  const pts: Sim20Point[] = [];
  let s = 0;
  let o = 0;
  let d = 0;
  const P_IN = 0.27;
  const P_CACHE = 0.028;
  const P_OUT = 1.1;
  for (let turn = 1; turn <= 20; turn++) {
    const inp = 8000 + (turn - 1) * 700;
    const prev = 8000 + (turn - 2) * 700;
    const outCost = (900 / 1_000_000) * P_OUT;

    const cS = turn === 1 ? 0 : prev;
    s += (cS / 1_000_000) * P_CACHE + ((inp - cS) / 1_000_000) * P_IN + outCost;

    const cO = turn === 1 || turn === 5 ? 0 : prev;
    o += (cO / 1_000_000) * P_CACHE + ((inp - cO) / 1_000_000) * P_IN + outCost;

    const cD = turn === 1 || turn >= 5 ? 0 : prev;
    d += (cD / 1_000_000) * P_CACHE + ((inp - cD) / 1_000_000) * P_IN + outCost;

    pts.push({ turn, stable: s, once: o, dynamic: d });
  }
  return pts;
})();

const MAX_SIM20_COST = SIM20_SERIES[SIM20_SERIES.length - 1].dynamic * 1.1;

/* -------------------------------------------------------------------------- */
/*  ACT 1: Stateless HTTP Resend Canvas (0 - 25.0s)                           */
/* -------------------------------------------------------------------------- */
export function Act1StatelessCanvas({
  t,
  activeTurn,
  tier,
  manualTurn,
  overrideProg,
  onChangeTurn,
  onChangeTier,
}: {
  t: number;
  activeTurn: number;
  tier: 'flash' | 'frontier';
  manualTurn: number | null;
  overrideProg: number;
  onChangeTurn: (n: number) => void;
  onChangeTier: (tier: 'flash' | 'frontier') => void;
}) {
  const B = 5000;
  const DELTA = 1500;
  const OUT_PER_TURN = 900;
  const priceIn = tier === 'flash' ? 0.27 : 3.0;
  const priceOut = tier === 'flash' ? 1.1 : 15.0;

  const turnsData = useMemo(() => {
    let cumIn = 0;
    let cumOut = 0;
    const rows: Array<{
      turn: number;
      reqIn: number;
      cumIn: number;
      inCost: number;
      outCost: number;
      totalCost: number;
    }> = [];
    for (let i = 1; i <= 10; i++) {
      const reqIn = B + (i - 1) * DELTA;
      cumIn += reqIn;
      cumOut += OUT_PER_TURN;
      const inCost = (cumIn / 1_000_000) * priceIn;
      const outCost = (cumOut / 1_000_000) * priceOut;
      rows.push({ turn: i, reqIn, cumIn, inCost, outCost, totalCost: inCost + outCost });
    }
    return rows;
  }, [priceIn, priceOut]);

  const actOpacity = fadeWindow(t, 0, 0.25, 24.6, 25.1);
  if (actOpacity <= 0.005) return null;

  const openerVis = manualTurn === null ? fadeWindow(t, 0, 0.25, 2.85, 3.3) : 0;
  const stageVis = manualTurn !== null ? 1 : fadeWindow(t, 2.95, 3.35, 24.6, 25.1);
  const qP = spring(t, 0.25, { duration: 0.55 });

  const stepBoundaries = [3.0, 6.2, 9.4, 13.0, 18.0];
  const lastStepT = stepBoundaries.filter((b) => t >= b).slice(-1)[0] ?? 3.0;
  const pulseP =
    manualTurn !== null
      ? easeOutCubic(overrideProg)
      : easeOutCubic(seg(t, lastStepT, lastStepT + 1.0));

  const curRow = turnsData[activeTurn - 1];
  const repeatedBlocks = Math.max(0, activeTurn - 2);
  const collapseMiddle = repeatedBlocks > 4;

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {openerVis > 0.005 && (
        <div
          style={{ opacity: openerVis, transform: `translateY(${lerp(18, 0, qP)}px)` }}
          className="absolute inset-0 flex flex-col items-center justify-center px-20 text-center"
        >
          <div className="rounded-full border border-stone-200 bg-white px-4 py-1 font-mono text-xs font-bold text-slate-600 shadow-2xs">
            实验 1 · 无状态多轮请求
          </div>
          <h2 className="mt-5 text-[44px] leading-tight font-black tracking-tight text-slate-900">
            为什么同一段对话聊得越久，
            <span className="text-blue-700">每一轮的单次开销越重</span>？
          </h2>
          <p className="mt-4 max-w-2xl text-lg font-medium text-slate-600">
            直接看发往大模型 API 的实际请求体结构，而不是凭感觉猜。
          </p>
        </div>
      )}

      {stageVis > 0.005 && (
        <div style={{ opacity: stageVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                服务端不保存历史：每轮重发完整 <code className="font-mono text-blue-700">messages[]</code>
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                设初始输入 B = 5,000t · 每轮新增 Δ = 1,500t · 每轮输出 900t（含思考草稿）
              </p>
            </div>
            <code className="rounded-xl bg-slate-900 px-3.5 py-1.5 font-mono text-xs font-bold text-amber-300">
              累计输入 = ∑(i=1..N) [B + (i−1)Δ]
            </code>
          </div>

          <div
            style={{ left: 68, top: 148, width: 470, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="font-mono text-slate-700">POST /chat/completions</span>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-blue-700">
                  本次发送 {curRow.reqIn.toLocaleString()}t
                </span>
              </div>

              <div className="mt-3 space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
                  <span className="font-bold text-slate-800">[0] system + 首轮输入 (B)</span>
                  <span className="text-stone-500">
                    5,000t {activeTurn > 1 ? '· 历史重发' : ''}
                  </span>
                </div>

                {collapseMiddle ? (
                  <div className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2.5 font-bold text-amber-950">
                    <span>[1..{repeatedBlocks}] 第 2～{activeTurn - 1} 轮历史（共 {repeatedBlocks} 轮）</span>
                    <span>+{(repeatedBlocks * DELTA).toLocaleString()}t · 重复发送</span>
                  </div>
                ) : (
                  Array.from({ length: repeatedBlocks }, (_, idx) => (
                    <div
                      key={idx}
                      style={{
                        opacity: lerp(0.55, 1, pulseP),
                        transform: `translateX(${lerp(-10, 0, pulseP)}px)`,
                      }}
                      className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-1.5 font-bold text-amber-950"
                    >
                      <span>[{idx + 1}] 第 {idx + 2} 轮对话与工具结果</span>
                      <span>+1,500t · 历史重发</span>
                    </div>
                  ))
                )}

                {activeTurn > 1 && (
                  <div
                    style={{
                      opacity: pulseP,
                      transform: `translateY(${lerp(12, 0, pulseP)}px)`,
                    }}
                    className="flex items-center justify-between rounded-xl border-2 border-blue-400 bg-blue-50 px-3 py-2 font-extrabold text-blue-950"
                  >
                    <span>[{activeTurn - 1}] 第 {activeTurn} 轮新提问 (Δ)</span>
                    <span>+1,500t · 本轮新增</span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs font-semibold text-slate-600">
              {activeTurn === 1
                ? '第 1 轮没有历史记录，只发送初始 5,000 tokens。'
                : `本轮真正新的输入只有 1,500 tokens，其余 ${(curRow.reqIn - 1500).toLocaleString()} tokens 全是历史重发。`}
            </div>
          </div>

          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1280 720">
            <line
              x1="544"
              y1="340"
              x2="634"
              y2="340"
              stroke="#CBD5E1"
              strokeWidth="3"
              strokeDasharray="6 5"
            />
            <polygon points="642,340 629,333 629,347" fill="#2563EB" />
            <circle
              cx={lerp(550, 628, pulseP)}
              cy="340"
              r="7"
              fill="#2563EB"
              opacity={pulseP > 0.05 && pulseP < 0.95 ? 1 : 0.35}
            />
          </svg>

          <div
            style={{ left: 648, top: 148, width: 564, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-extrabold text-slate-800">
                  第 1～10 轮单次请求载荷增长
                </span>
                <div className="text-[11px] text-stone-500">
                  服务端回完即清空，下轮必须整段重传
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-extrabold text-slate-800">
                Turn {activeTurn} / 10
              </span>
            </div>

            <svg className="h-[190px] w-full" viewBox="0 0 520 185">
              {turnsData.map((row, idx) => {
                const filled = row.turn <= activeTurn;
                const isCurrent = row.turn === activeTurn;
                const fullH = (row.reqIn / 20000) * 136;
                const animatedH = isCurrent ? lerp(fullH * 0.72, fullH, pulseP) : fullH;
                const x = 14 + idx * 50;
                const y = 158 - animatedH;
                return (
                  <g key={row.turn}>
                    <rect
                      x={x}
                      y={y}
                      width={34}
                      height={animatedH}
                      rx={5}
                      fill={isCurrent ? '#2563EB' : filled ? '#F59E0B' : '#E7E5E4'}
                    />
                    <text
                      x={x + 17}
                      y={176}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight={isCurrent ? '800' : '600'}
                      fill={isCurrent ? '#1D4ED8' : '#64748B'}
                    >
                      T{row.turn}
                    </text>
                    {filled && (
                      <text
                        x={x + 17}
                        y={y - 5}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="700"
                        fill={isCurrent ? '#1E3A8A' : '#78350F'}
                      >
                        {(row.reqIn / 1000).toFixed(1)}k
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-stone-50 p-3">
                <div className="text-[11px] font-bold text-stone-500">累计发送输入</div>
                <div className="mt-0.5 font-mono text-xl font-black text-slate-900">
                  {curRow.cumIn.toLocaleString()}
                </div>
                <div className="font-mono text-[10px] text-stone-500">
                  输入 ${curRow.inCost.toFixed(4)}
                </div>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-3">
                <div className="text-[11px] font-bold text-amber-900">输出+思考单价高</div>
                <div className="mt-0.5 font-mono text-xl font-black text-amber-900">
                  {(priceOut / priceIn).toFixed(1)}×
                </div>
                <div className="font-mono text-[10px] text-amber-800">
                  输出 ${curRow.outCost.toFixed(4)}
                </div>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-blue-50/75 p-3">
                <div className="text-[11px] font-bold text-blue-900">截至本轮累计</div>
                <div className="mt-0.5 font-mono text-xl font-black text-blue-700">
                  ${curRow.totalCost.toFixed(4)}
                </div>
                <div className="font-mono text-[10px] text-blue-800">
                  {tier === 'flash' ? '$0.27 / $1.10' : '$3.00 / $15.00'}
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center">
            <div className="pointer-events-auto inline-flex items-center gap-3 rounded-full border border-stone-300 bg-white/95 px-4 py-1.5 text-xs font-bold shadow-md backdrop-blur-xs">
              <span className="text-stone-500">手动调节变量：</span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangeTurn(activeTurn - 1)}
                  className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-slate-700 hover:bg-stone-100 cursor-pointer"
                >
                  −1 轮
                </button>
                <span className="w-16 text-center font-mono font-extrabold text-slate-900">
                  Turn {activeTurn}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeTurn(activeTurn + 1)}
                  className="rounded-full border border-blue-300 bg-blue-50 px-2.5 py-0.5 text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  +1 轮
                </button>
              </div>
              <span className="h-3.5 w-px bg-stone-200" />
              <div className="inline-flex rounded-full bg-stone-100 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeTier('flash')}
                  className={`rounded-full px-2.5 py-0.5 transition cursor-pointer ${
                    tier === 'flash' ? 'bg-white text-slate-900 shadow-2xs' : 'text-stone-500'
                  }`}
                >
                  DeepSeek ($0.27/$1.10)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTier('frontier')}
                  className={`rounded-full px-2.5 py-0.5 transition cursor-pointer ${
                    tier === 'frontier' ? 'bg-white text-slate-900 shadow-2xs' : 'text-stone-500'
                  }`}
                >
                  旗舰尺度 ($3/$15)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 2: Clean vs Noisy Real Output Canvas (25.0 - 50.0s)                   */
/* -------------------------------------------------------------------------- */
export function Act2NoiseCanvas({
  t,
  group,
  manualNoise,
  overrideProg,
  onSelectGroup,
  onOpenRaw,
}: {
  t: number;
  group: 'clean' | 'noisy';
  manualNoise: 'clean' | 'noisy' | null;
  overrideProg: number;
  onSelectGroup: (g: 'clean' | 'noisy') => void;
  onOpenRaw: () => void;
}) {
  const actOpacity = fadeWindow(t, 24.75, 25.2, 49.6, 50.1);
  if (actOpacity <= 0.005) return null;

  const openerVis = manualNoise === null ? fadeWindow(t, 24.75, 25.2, 27.8, 28.25) : 0;
  const stageVis = manualNoise !== null ? 1 : fadeWindow(t, 27.9, 28.3, 49.6, 50.1);

  const clean = noiseFixture.clean_group.normalized_usage;
  const noisy = noiseFixture.noisy_group.normalized_usage;

  const isNoisy = group === 'noisy';
  const transP =
    manualNoise !== null
      ? easeOutCubic(overrideProg)
      : isNoisy
        ? easeOutCubic(seg(t, 36.5, 38.2))
        : easeOutCubic(seg(t, 28.2, 29.8));

  const targetReason = isNoisy ? noisy.reasoning_tokens : clean.reasoning_tokens;
  const targetInput = isNoisy ? noisy.input_tokens : clean.input_tokens;
  const targetMs = isNoisy ? noisy.total_ms : clean.total_ms;
  const targetCost = isNoisy ? noisy.cost_usd : clean.cost_usd;

  const curReason = Math.round(
    isNoisy
      ? lerp(clean.reasoning_tokens, targetReason, transP)
      : lerp(0, targetReason, transP),
  );
  const barPct = (curReason / noisy.reasoning_tokens) * 100;

  const rebuttalLines = [
    { text: '不是 Math.round 精度问题，Math.round(10000 * 0.2) = 2000', start: 39.2 },
    { text: "不是 category === 'course' 写错，输入就是 course", start: 40.4 },
    { text: '不是 qty 字符串类型问题', start: 41.6 },
    { text: '不是 CURRENCY_COUPON_MODE=STRICT 环境变量问题', start: 42.8 },
    { text: 'npm deprecated warning 不影响该测试断言', start: 44.0 },
  ];

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {openerVis > 0.005 && (
        <div
          style={{ opacity: openerVis }}
          className="absolute inset-0 flex flex-col items-center justify-center px-20 text-center"
        >
          <div className="rounded-full border border-stone-200 bg-white px-4 py-1 font-mono text-xs font-bold text-slate-600 shadow-2xs">
            实验 2 · 控制变量实录 (02-context-noise.json)
          </div>
          <h2 className="mt-5 text-[44px] leading-tight font-black tracking-tight text-slate-900">
            同一道 Bug、同一个模型，仅把 90 条无关日志放进输入——
            <span className="text-rose-700">推理过程会发生什么变化</span>？
          </h2>
        </div>
      )}

      {stageVis > 0.005 && (
        <div style={{ opacity: stageVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                {isNoisy
                  ? 'Noisy 组：模型被迫在思考和回答中逐条排除无关日志'
                  : 'Clean 组：只提供 2 个核心文件与 3 行报错'}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                固定 deepseek-flash (reasoning_effort: low) · 唯一变量是输入是否混入无关警告与旧排查猜测
              </p>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 font-mono text-xs font-extrabold ${
                isNoisy ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {isNoisy ? '思考 Token ×7.1' : '基线对照组'}
            </span>
          </div>

          <div
            style={{ left: 68, top: 148, width: 470, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-800">实际发给模型的输入</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono ${
                    isNoisy ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {targetInput.toLocaleString()} tokens
                </span>
              </div>

              <div className="mt-3 space-y-2 font-mono text-xs">
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2 font-bold text-emerald-950">
                  ✓ discount.ts · checkout.ts · 3 行报错（真正有效信号）
                </div>

                {isNoisy ? (
                  <div
                    style={{ opacity: transP, transform: `translateY(${lerp(12, 0, transP)}px)` }}
                    className="space-y-1.5"
                  >
                    <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2 text-[11px] font-bold text-rose-900">
                      + 90 条 npm warn deprecated @legacy/pkg-1..90
                    </div>
                    <div className="rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-2 text-[11px] font-semibold text-amber-950">
                      + 历史错误猜测：Math.round? / qty 类型? / ENV=STRICT?
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] text-slate-600">
                      + 2 个无关冗余模块（总长 27,760 字符，输入放大 19.0×）
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-3 text-xs font-medium text-slate-600">
                    无任何冗余警告或历史无效猜测，自注意力权重（总和恒为 100%）全部集中在上述 2 个文件上。
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs font-medium text-slate-600">
              {isNoisy
                ? '附注：实录中 Noisy 组恰好命中服务端 97.5% 缓存，故费用仅涨 4.3×（无缓存时达 7～8×）。'
                : '两组修复的是同一处 coupon 大小写不匹配 Bug，最终修改方案完全一致。'}
            </div>
          </div>

          <div
            style={{ left: 564, top: 148, width: 648, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-800">内部思考 Token (reasoning_tokens) 与实录耗时</span>
                <div className="flex items-center gap-3 font-mono">
                  <span className="text-slate-600">{(targetMs / 1000).toFixed(2)}s</span>
                  <span className="text-slate-600">${targetCost.toFixed(5)}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-sm font-black ${
                      isNoisy ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {curReason.toLocaleString()}t
                  </span>
                </div>
              </div>

              <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  style={{ width: `${Math.max(4, barPct)}%` }}
                  className={`h-full rounded-full transition-colors ${
                    isNoisy ? 'bg-rose-600' : 'bg-emerald-600'
                  }`}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4">
              <div className="mb-2 flex items-center justify-between text-xs font-bold">
                <span className={isNoisy ? 'text-rose-800' : 'text-emerald-800'}>
                  {isNoisy
                    ? '模型真实输出原文节选（被迫逐条反驳你贴进去的干扰项）：'
                    : '模型真实输出原文节选（直接给出 3 行 Diff，无多余猜测）：'}
                </span>
              </div>

              {!isNoisy ? (
                <pre className="rounded-xl border border-emerald-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-800">
                  {'// 仅用 179 步思考，直接输出最小修改补丁：\n'}
                  {'- if (!couponCode) return subtotal;\n'}
                  {"- if (couponCode === 'STUDENT20') {\n"}
                  <span className="font-bold text-emerald-700">
                    {"+ const code = couponCode?.trim().toUpperCase();\n+ if (!code) return subtotal;\n+ if (code === 'STUDENT20') {"}
                  </span>
                </pre>
              ) : (
                <div className="space-y-1.5 font-mono text-[11.5px]">
                  {rebuttalLines.map((line) => {
                    const shown = manualNoise === 'noisy' ? overrideProg : seg(t, line.start, line.start + 0.6);
                    return (
                      <div
                        key={line.text}
                        style={{ opacity: lerp(0.25, 1, shown) }}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-bold text-rose-900"
                      >
                        • 历史排查里的方向无关：{line.text}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="text-xs font-semibold text-slate-500">
              注意力分配总和恒为 100%，无关噪声会把有效信息分到的权重挤薄，迫使模型花费更多计算量去排除干扰。
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center">
            <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/95 px-4 py-1.5 text-xs font-bold shadow-md backdrop-blur-xs">
              <span className="text-stone-500">切换对照组：</span>
              <button
                type="button"
                onClick={() => onSelectGroup('clean')}
                className={`rounded-full px-3 py-0.5 transition cursor-pointer ${
                  !isNoisy
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                Clean 组 ({clean.input_tokens.toLocaleString()}t)
              </button>
              <button
                type="button"
                onClick={() => onSelectGroup('noisy')}
                className={`rounded-full px-3 py-0.5 transition cursor-pointer ${
                  isNoisy
                    ? 'bg-rose-600 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                Noisy 组 ({noisy.input_tokens.toLocaleString()}t)
              </button>
              <span className="h-3.5 w-px bg-stone-200" />
              <button
                type="button"
                onClick={onOpenRaw}
                className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-slate-700 hover:border-blue-300 hover:text-blue-700 cursor-pointer"
              >
                <FileCode2 className="h-3 w-3" />
                完整原文
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 3: Prefix Cache Scan (52.8-64.5s) + 20-Turn Curves (64.5-72.0s)       */
/* -------------------------------------------------------------------------- */
export function Act3PrefixCacheCanvas({
  t,
  scheme,
  manualScheme,
  simMode,
  manual20Mode,
  overrideProg,
  onSelectScheme,
  onSelectSimMode,
}: {
  t: number;
  scheme: 'B' | 'A';
  manualScheme: 'B' | 'A' | null;
  simMode: 'stable' | 'once' | 'dynamic';
  manual20Mode: 'stable' | 'once' | 'dynamic' | null;
  overrideProg: number;
  onSelectScheme: (s: 'B' | 'A') => void;
  onSelectSimMode: (m: 'stable' | 'once' | 'dynamic') => void;
}) {
  const actOpacity = fadeWindow(t, 49.75, 50.2, 71.6, 72.1);
  if (actOpacity <= 0.005) return null;

  const openerVis =
    manualScheme === null && manual20Mode === null ? fadeWindow(t, 49.75, 50.2, 52.5, 52.95) : 0;
  const showCurves = manual20Mode !== null || (manualScheme === null && t >= 64.5);
  const scanVis =
    manual20Mode !== null
      ? 0
      : manualScheme !== null
        ? 1
        : fadeWindow(t, 52.6, 53.05, 64.3, 64.75);
  const curvesVis =
    manual20Mode !== null
      ? 1
      : manualScheme !== null
        ? 0
        : fadeWindow(t, 64.45, 64.9, 71.6, 72.1);

  const aRun2 = cacheFixture.groups.group_a_broken_prefix.runs[1].normalized_usage;
  const bRun2 = cacheFixture.groups.group_b_stable_prefix.runs[1].normalized_usage;
  const lines = cacheFixture.prefix_preview_lines;

  const isB = scheme === 'B';
  const scanAnim =
    manualScheme !== null
      ? easeInOutCubic(overrideProg)
      : isB
        ? easeInOutCubic(seg(t, 53.6, 56.6))
        : easeInOutCubic(seg(t, 58.6, 61.0));

  const curveDraw =
    manual20Mode !== null ? easeInOutCubic(overrideProg) : easeInOutCubic(seg(t, 65.0, 69.0));

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {openerVis > 0.005 && (
        <div
          style={{ opacity: openerVis }}
          className="absolute inset-0 flex flex-col items-center justify-center px-20 text-center"
        >
          <div className="rounded-full border border-stone-200 bg-white px-4 py-1 font-mono text-xs font-bold text-slate-600 shadow-2xs">
            实验 3 · 控制变量实录 (02-cache-hit.json)
          </div>
          <h2 className="mt-5 text-[44px] leading-tight font-black tracking-tight text-slate-900">
            同一份 9,150-token 文档连问两次，只改
            <span className="text-emerald-700">“第 1 行放什么”</span>
          </h2>
        </div>
      )}

      {scanVis > 0.005 && !showCurves && (
        <div style={{ opacity: scanVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                {isB
                  ? `方案 B：第 1 行固定，Run 2 从头对齐直接复用 ${bRun2.cached_tokens.toLocaleString()} tokens`
                  : '方案 A：第 1 行是动态时间戳，比对在开头断开、后续全部重算'}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                Prompt Cache 从第 1 个 Token 开始按块顺序匹配（DeepSeek 每 64 tokens 一块）
              </p>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 font-mono text-xs font-extrabold ${
                isB ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
              }`}
            >
              {isB ? `命中 97.9% · $${bRun2.cost_usd.toFixed(6)}` : `命中 0.0% · $${aRun2.cost_usd.toFixed(6)} (7.05×)`}
            </span>
          </div>

          <div
            style={{ left: 68, top: 148, width: 1144 }}
            className="absolute grid grid-cols-2 gap-5"
          >
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
              <div className="text-xs font-extrabold text-slate-600">Run 1 发出的请求开头</div>
              <pre className="mt-2 rounded-xl bg-stone-50 p-3 font-mono text-xs font-bold text-slate-800">
                {isB ? lines.b_run1_head[0] : lines.a_run1_head[0]}
              </pre>
            </div>

            <div
              className={`rounded-2xl border-2 p-4 shadow-2xs ${
                isB ? 'border-emerald-300 bg-emerald-50/40' : 'border-rose-300 bg-rose-50/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className={isB ? 'text-emerald-900' : 'text-rose-900'}>
                  Run 2（3 秒后新提问）发出的请求开头
                </span>
                <span className={isB ? 'text-emerald-700' : 'text-rose-700'}>
                  {isB ? '第 1 行完全一致 ✓' : '第 1 行已变化 ✗'}
                </span>
              </div>
              <pre
                className={`mt-2 rounded-xl p-3 font-mono text-xs font-bold ${
                  isB ? 'bg-white text-emerald-900' : 'bg-white text-rose-800'
                }`}
              >
                {isB ? lines.b_run2_head[0] : lines.a_run2_head[0]}
              </pre>
            </div>
          </div>

          <div
            style={{ left: 68, top: 288, width: 1144, height: 152 }}
            className="relative overflow-hidden rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>服务端按块从左向右核对前缀（每块 ≈ 896 tokens）</span>
              <span>末尾新增提问 193 tokens：{lines.b_tail_diff.run2_tail}</span>
            </div>

            <div className="relative mt-4 grid grid-cols-12 gap-2">
              {Array.from({ length: 12 }, (_, idx) => {
                const isLine1 = idx === 0;
                const isTail = idx === 11;
                const blockPos = idx / 11;
                const scanned = scanAnim >= blockPos;

                let cls = 'border-stone-200 bg-stone-50 text-slate-600';
                let status = isLine1 ? 'Line 1' : isTail ? '新提问' : `文档#${idx}`;

                if (isB) {
                  if (scanned && !isTail) {
                    cls = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-extrabold';
                    status = isLine1 ? '一致 ✓' : '命中 ✓';
                  } else if (scanned && isTail) {
                    cls = 'border-blue-400 bg-blue-50 text-blue-900 font-extrabold';
                    status = '193t 新算';
                  }
                } else {
                  if (isLine1 && scanAnim > 0.05) {
                    cls = 'border-rose-500 bg-rose-100 text-rose-900 font-extrabold';
                    status = '断开 ✗';
                  } else if (!isLine1 && scanAnim > 0.25) {
                    cls = 'border-stone-200 bg-stone-100 text-stone-400';
                    status = isTail ? '重算' : '未命中';
                  }
                }

                return (
                  <div
                    key={idx}
                    className={`flex h-16 flex-col items-center justify-center rounded-xl border-2 px-1 text-center font-mono text-[11px] transition-colors ${cls}`}
                  >
                    <span>{status}</span>
                  </div>
                );
              })}

              <div
                style={{
                  left: `${isB ? lerp(2, 96, scanAnim) : lerp(2, 8.5, Math.min(1, scanAnim * 2.5))}%`,
                }}
                className={`absolute -top-2 -bottom-2 w-1 rounded-full ${
                  isB ? 'bg-emerald-500' : 'bg-rose-600'
                }`}
              />
            </div>
          </div>

          <div
            style={{ left: 68, top: 460, width: 1144 }}
            className="absolute grid grid-cols-3 gap-5"
          >
            <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3">
              <div className="text-[11px] font-bold text-stone-500">缓存命中 Token</div>
              <div
                className={`font-mono text-2xl font-black ${
                  isB ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {isB
                  ? `${bRun2.cached_tokens.toLocaleString()} / ${bRun2.input_tokens.toLocaleString()}`
                  : `0 / ${aRun2.input_tokens.toLocaleString()}`}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3">
              <div className="text-[11px] font-bold text-stone-500">本次按原价重算输入</div>
              <div className="font-mono text-2xl font-black text-slate-900">
                {isB ? '193 tokens' : `${aRun2.input_tokens.toLocaleString()} tokens`}
              </div>
            </div>
            <div
              className={`rounded-2xl border-2 px-5 py-3 ${
                isB ? 'border-emerald-300 bg-emerald-50/70' : 'border-rose-300 bg-rose-50/70'
              }`}
            >
              <div className="text-[11px] font-bold text-stone-600">Run 2 实付花费</div>
              <div
                className={`font-mono text-2xl font-black ${
                  isB ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                ${(isB ? bRun2.cost_usd : aRun2.cost_usd).toFixed(6)}
              </div>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center">
            <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/95 px-4 py-1.5 text-xs font-bold shadow-md backdrop-blur-xs">
              <span className="text-stone-500">切换第 1 行位置：</span>
              <button
                type="button"
                onClick={() => onSelectScheme('B')}
                className={`rounded-full px-3 py-0.5 transition cursor-pointer ${
                  isB
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                方案 B：第 1 行固定 (97.9%)
              </button>
              <button
                type="button"
                onClick={() => onSelectScheme('A')}
                className={`rounded-full px-3 py-0.5 transition cursor-pointer ${
                  !isB
                    ? 'bg-rose-600 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                方案 A：第 1 行时间戳 (0%)
              </button>
            </div>
          </div>
        </div>
      )}

      {curvesVis > 0.005 && showCurves && (
        <div style={{ opacity: curvesVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                20 轮推演：只改第 5 轮 1 次 vs 第 5 轮起每轮头部都变
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                8,000t 基础前缀 + 每轮 +700t + 输出 900t（DeepSeek Flash 单价 $0.27 / $0.028 / $1.10）
              </p>
            </div>
          </div>

          <div
            style={{ left: 68, top: 148, width: 760, height: 392 }}
            className="absolute rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <svg className="h-full w-full" viewBox="0 0 720 350">
              {[0, 0.25, 0.5, 0.75, 1].map((g) => {
                const gy = 310 - g * 270;
                return (
                  <g key={g}>
                    <line x1="66" y1={gy} x2="695" y2={gy} stroke="#E2E8F0" strokeWidth="1" />
                    <text x="58" y={gy + 4} textAnchor="end" fontSize="11" fill="#64748B">
                      ${(g * MAX_SIM20_COST).toFixed(3)}
                    </text>
                  </g>
                );
              })}

              {[1, 5, 10, 15, 20].map((tn) => {
                const x = 66 + ((tn - 1) / 19) * 629;
                return (
                  <g key={tn}>
                    <line
                      x1={x}
                      y1="40"
                      x2={x}
                      y2="310"
                      stroke={tn === 5 ? '#FCA5A5' : '#F1F5F9'}
                      strokeDasharray={tn === 5 ? '4 4' : undefined}
                    />
                    <text x={x} y="330" textAnchor="middle" fontSize="11" fontWeight="700" fill="#475569">
                      Turn {tn}
                    </text>
                  </g>
                );
              })}

              {(
                [
                  { key: 'stable' as const, color: '#059669' },
                  { key: 'once' as const, color: '#D97706' },
                  { key: 'dynamic' as const, color: '#E11D48' },
                ] as const
              ).map(({ key, color }) => {
                const isSel = simMode === key;
                const d = SIM20_SERIES.map((pt, i) => {
                  const x = 66 + ((pt.turn - 1) / 19) * 629;
                  const y = 310 - (pt[key] / MAX_SIM20_COST) * 270;
                  return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                }).join(' ');
                return (
                  <path
                    key={key}
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={isSel ? 5 : 2.5}
                    opacity={isSel ? 1 : 0.4}
                    strokeDasharray="1200"
                    strokeDashoffset={1200 * (1 - curveDraw)}
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
          </div>

          <div
            style={{ left: 854, top: 148, width: 358, height: 392 }}
            className="absolute flex flex-col justify-between space-y-3"
          >
            {(
              [
                {
                  key: 'stable' as const,
                  title: '1. 全程静态前置',
                  cost: SIM20_SERIES[19].stable,
                  desc: '19 轮持续命中缓存，仅新增尾部计原价。',
                  tone: 'border-emerald-400 bg-emerald-50/75',
                  textColor: 'text-emerald-800',
                },
                {
                  key: 'once' as const,
                  title: '2. 仅第 5 轮改 1 次前缀',
                  cost: SIM20_SERIES[19].once,
                  desc: '仅第 5 轮失效 1 次，第 6 轮起新前缀重新写入并命中缓存。',
                  tone: 'border-amber-400 bg-amber-50/75',
                  textColor: 'text-amber-800',
                },
                {
                  key: 'dynamic' as const,
                  title: '3. 第 5 轮起每轮头部变化',
                  cost: SIM20_SERIES[19].dynamic,
                  desc: '第 5～20 轮前缀轮轮不同，缓存连续 16 轮 0% 命中，累计多花 2.8×。',
                  tone: 'border-rose-400 bg-rose-50/75',
                  textColor: 'text-rose-800',
                },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className={`rounded-2xl border-2 p-4 shadow-2xs ${
                  simMode === item.key ? item.tone : 'border-stone-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="text-slate-900">{item.title}</span>
                  <span className={`font-mono text-base font-black ${item.textColor}`}>
                    ${item.cost.toFixed(4)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center">
            <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/95 px-4 py-1.5 text-xs font-bold shadow-md backdrop-blur-xs">
              <span className="text-stone-500">高亮曲线：</span>
              {(
                [
                  ['stable', '全程不变'],
                  ['once', '仅第 5 轮改 1 次'],
                  ['dynamic', '第 5 轮起每轮变'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectSimMode(m)}
                  className={`rounded-full px-3 py-0.5 transition cursor-pointer ${
                    simMode === m
                      ? 'bg-slate-900 text-white'
                      : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 4: Calm Summary & Next Transition (72.0 - 78.0s)                      */
/* -------------------------------------------------------------------------- */
export function Act4SummaryCanvas({
  t,
  onOpenQuiz,
  onReplay,
  onNext,
}: {
  t: number;
  onOpenQuiz: () => void;
  onReplay: () => void;
  onNext: () => void;
}) {
  const actOpacity = fadeWindow(t, 71.75, 72.25, 999, 1000);
  if (actOpacity <= 0.005) return null;

  const cards = [
    {
      num: '01',
      title: '无状态历史重发',
      desc: '每轮都要重发前面的 messages[]；输出和思考草稿的单价是输入的 4 倍以上。',
      start: 72.2,
    },
    {
      num: '02',
      title: '减少无效噪声输入',
      desc: '混入 90 条无关日志后，模型思考 Token 从 179 涨到 1,280（7.1 倍）来逐条排错。',
      start: 72.7,
    },
    {
      num: '03',
      title: '静态内容放最前面',
      desc: '静态规则与文档前置即可复用 97.9% 缓存；动态时间戳放末尾，切勿放在第 1 行。',
      start: 73.2,
    },
  ];
  const ctaP = spring(t, 73.8, { duration: 0.55 });

  return (
    <div
      style={{ opacity: actOpacity }}
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-16"
    >
      <span className="rounded-full border border-stone-200 bg-white px-3.5 py-1 font-mono text-xs font-bold text-slate-700">
        EP 02 · 从实验得出的三条工程准则
      </span>
      <h2 className="mt-3 text-3xl font-black text-slate-900">
        控制好喂进上下文的每一段文本，才能同时控住账单与推理质量
      </h2>

      <div className="mt-6 grid w-full max-w-[1080px] grid-cols-3 gap-5">
        {cards.map((c) => {
          const p = spring(t, c.start, { duration: 0.5 });
          return (
            <div
              key={c.num}
              style={{ opacity: p, transform: `translateY(${lerp(18, 0, p)}px)` }}
              className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xs"
            >
              <div className="font-mono text-sm font-black text-blue-600">{c.num}</div>
              <h4 className="mt-1.5 text-lg font-black text-slate-900">{c.title}</h4>
              <p className="mt-2 text-xs leading-relaxed font-medium text-slate-600">{c.desc}</p>
            </div>
          );
        })}
      </div>

      <div
        style={{ opacity: ctaP, transform: `translateY(${lerp(16, 0, ctaP)}px)` }}
        className="pointer-events-auto mt-7 flex w-full max-w-[1080px] flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/85 px-6 py-4"
      >
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[11px] font-bold text-blue-700">下集衔接 · EP 03</div>
          <p className="mt-0.5 text-sm font-bold text-slate-900">
            当 Agent 在终端自动运行测试时，外部 Harness 程序如何用 10 行代码拦住冗余日志并控住成本？
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenQuiz}
            className="rounded-xl border border-blue-300 bg-white px-4 py-2 text-xs font-extrabold text-blue-700 hover:bg-blue-50 cursor-pointer"
          >
            做 2 题概念自测
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-stone-100 cursor-pointer"
          >
            再看一遍
          </button>
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
          >
            进入 EP 03
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
