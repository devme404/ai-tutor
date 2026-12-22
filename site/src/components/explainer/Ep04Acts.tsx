import { ArrowRight } from 'lucide-react';
import { useMemo } from 'react';
import { CACHE_HIT_METRICS, CONTEXT_NOISE_METRICS } from '../../data/derivedMetrics.ts';
import { EP04_SCRIPT } from '../../data/scripts/ep04.ts';
import cacheFixture from '../../fixtures/02-cache-hit.json';
import noiseFixture from '../../fixtures/02-context-noise.json';
import { ExperimentSetupBoard, StageReveal, SubSceneTransition } from './ExplainerPrimitives.tsx';
import { easeInOutCubic, easeOutCubic, fadeWindow, lerp, seg } from './motion.ts';

const BM = EP04_SCRIPT.beatMap;
const AM = EP04_SCRIPT.actMap;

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
/*  ACT 1: Stateless HTTP Resend Canvas (0 - 42.0s)                           */
/* -------------------------------------------------------------------------- */
export function Act1StatelessCanvas({
  t,
  activeTurn,
  tier,
  manualTurn,
  overrideProg,
}: {
  t: number;
  activeTurn: number;
  tier: 'flash' | 'frontier';
  manualTurn: number | null;
  overrideProg: number;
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

  const actEnd = AM['resend'].end;
  const actOpacity = fadeWindow(t, -0.5, -0.1, actEnd - 0.45, actEnd + 0.05);
  if (actOpacity <= 0.005) return null;

  const turn1Start = BM['act1-turn-1'].start;
  const turn3Start = BM['act1-turn-3'].start;
  const showSetupBoard = manualTurn === null && t < turn1Start + 0.05;
  const stageVis = manualTurn !== null ? 1 : fadeWindow(t, turn1Start - 0.4, turn1Start + 0.1, actEnd - 0.45, actEnd + 0.05);

  const stepBoundaries = [
    turn1Start,
    BM['act1-turn-2'].start,
    turn3Start,
    BM['act1-turn-5'].start,
    BM['act1-turn-10'].start,
  ];
  const lastStepT = stepBoundaries.filter((b) => t >= b).slice(-1)[0] ?? turn1Start;
  const pulseP =
    manualTurn !== null
      ? easeOutCubic(overrideProg)
      : easeOutCubic(seg(t, lastStepT, lastStepT + 1.0));

  const formulaVis =
    manualTurn !== null
      ? activeTurn >= 3
        ? 1
        : 0
      : activeTurn >= 3
        ? easeOutCubic(seg(t, turn3Start, turn3Start + 0.8))
        : 0;

  const curRow = turnsData[activeTurn - 1];
  const repeatedBlocks = Math.max(0, activeTurn - 2);
  const collapseMiddle = repeatedBlocks > 4;

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {showSetupBoard && (
        <div className="pointer-events-none absolute inset-x-10 top-7 bottom-[58px] z-20">
          <ExperimentSetupBoard
            t={t}
            start={AM['resend'].start}
            end={turn1Start}
            stepTimes={[BM['act1-recap'].start, BM['act1-setup'].start, BM['act1-goal'].start]}
            accent="blue"
            variant="scale"
            bridgeFrom="承接 EP 02–03 · 工作台已搭好，HTTP 接口无状态"
            eyebrow="实验 01 · 无状态账本拆解"
            heading="为什么同一段对话聊得越久，每一轮的单次开销越重？"
            steps={[
              {
                title: '① 承接前两集',
                subtitle: '接口没有记忆',
                body: '上集看到的 while 循环里，本地代码每轮都会把完整 messages[] 重新打包发给云端——因为 HTTP 接口本身没有记忆，服务端回完就忘。',
                bullets: [
                  '云端不保留上一轮的聊天历史',
                  '下一次请求必须把前文整段再发一次',
                ],
              },
              {
                title: '② 实验怎么设',
                subtitle: '常见工程场景',
                body: '设定一个常见编程场景：首轮系统提示和背景资料占 5,000t，之后每轮写代码、贴测试结果平均新增 1,500t，连续对话 10 轮。',
                bullets: [
                  '首轮基础输入 B = 5,000 tokens',
                  '每轮新增 Δ = 1,500t · 每轮输出 900t',
                ],
              },
              {
                title: '③ 我们要看什么',
                subtitle: '逐轮累计账本',
                body: '先不急着背公式，而是从第 1 轮起一轮一轮亲眼看：每次真正新添了多少字、重发了多少旧字，第 1 到第 10 轮累计发了多少字。',
                bullets: [
                  '观察“新提问 vs 历史重发”的占比变化',
                  '对照 DeepSeek 与旗舰模型累计账单',
                ],
              },
            ]}
          />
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
            {formulaVis > 0.005 && (
              <code
                style={{
                  opacity: formulaVis,
                  transform: `translateY(${lerp(8, 0, formulaVis)}px)`,
                }}
                className="rounded-xl bg-slate-900 px-3.5 py-1.5 font-mono text-xs font-bold text-amber-300"
              >
                Total_Input = ∑(i=1..N)[B + (i−1)Δ] = N·B + N(N−1)Δ/2
              </code>
            )}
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
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 2: Clean vs Noisy Real Output Canvas (42.0 - 88.0s)                   */
/* -------------------------------------------------------------------------- */
export function Act2NoiseCanvas({
  t,
  group,
  manualNoise,
  overrideProg,
}: {
  t: number;
  group: 'clean' | 'noisy';
  manualNoise: 'clean' | 'noisy' | null;
  overrideProg: number;
}) {
  const noiseStart = AM['noise'].start;
  const noiseEnd = AM['noise'].end;
  const cleanRun = BM['act2-clean-run'];
  const cleanVerdict = BM['act2-clean-verdict'];
  const noisyRun = BM['act2-noisy-run'];
  const noisyVerdict = BM['act2-noisy-verdict'];

  const actOpacity = fadeWindow(t, noiseStart - 0.45, noiseStart + 0.05, noiseEnd - 0.45, noiseEnd + 0.05);
  if (actOpacity <= 0.005) return null;

  const showSetupBoard = manualNoise === null && t < cleanRun.start + 0.05;
  const stageVis = manualNoise !== null ? 1 : fadeWindow(t, cleanRun.start - 0.4, cleanRun.start + 0.1, noiseEnd - 0.45, noiseEnd + 0.05);

  const clean = noiseFixture.clean_group.normalized_usage;
  const noisy = noiseFixture.noisy_group.normalized_usage;

  const isNoisy = group === 'noisy';
  const cleanRevealed = manualNoise === 'clean' || t >= cleanVerdict.start;
  const noisyRevealed = manualNoise === 'noisy' || t >= noisyVerdict.start;
  const resultRevealed = isNoisy ? noisyRevealed : cleanRevealed;

  const transP =
    manualNoise !== null
      ? easeOutCubic(overrideProg)
      : isNoisy
        ? easeOutCubic(seg(t, noisyRun.start, noisyRun.start + 1.5))
        : easeOutCubic(seg(t, cleanRun.start, cleanRun.start + 1.5));

  const reasonAnimP =
    manualNoise !== null
      ? easeOutCubic(overrideProg)
      : isNoisy
        ? easeOutCubic(seg(t, noisyVerdict.start, noisyVerdict.start + 1.6))
        : easeOutCubic(seg(t, cleanVerdict.start, cleanVerdict.start + 1.3));

  const targetReason = isNoisy ? noisy.reasoning_tokens : clean.reasoning_tokens;
  const targetInput = isNoisy ? noisy.input_tokens : clean.input_tokens;
  const targetMs = isNoisy ? noisy.total_ms : clean.total_ms;
  const targetCost = isNoisy ? noisy.cost_usd : clean.cost_usd;

  const curReason = Math.round(
    isNoisy
      ? lerp(clean.reasoning_tokens, targetReason, reasonAnimP)
      : lerp(0, targetReason, reasonAnimP),
  );
  const noisyThoughtStart = noisyRun.start + Math.min(1.0, (noisyRun.end - noisyRun.start) * 0.14);
  const barPct = resultRevealed
    ? (curReason / noisy.reasoning_tokens) * 100
    : isNoisy
      ? lerp((clean.reasoning_tokens / noisy.reasoning_tokens) * 100, 48, seg(t, noisyThoughtStart, noisyVerdict.start))
      : lerp(4, 12, seg(t, cleanRun.start, cleanVerdict.start));

  const rebuttalTexts = [
    '不是 extractTags 正则漏了大写字母，正则本身是对的',
    '不是 UTF-8 BOM 隐藏字节导致比较失败',
    '不是 Windows/Linux glob 路径分隔符差异',
    'npm deprecated warning 不影响该断言',
    'src/legacy/exporter.mjs 与 theme-colors.mjs 完全无关',
  ];
  const rebuttalSpan = Math.max(1, noisyVerdict.start - noisyThoughtStart);
  const rebuttalLines = rebuttalTexts.map((text, idx) => ({
    text,
    start: noisyThoughtStart + (rebuttalSpan * idx) / rebuttalTexts.length,
  }));

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {showSetupBoard && (
        <div className="pointer-events-none absolute inset-x-10 top-7 bottom-[58px] z-20">
          <ExperimentSetupBoard
            t={t}
            start={noiseStart}
            end={cleanRun.start}
            stepTimes={[BM['act2-question'].start, BM['act2-controls'].start, BM['act2-metrics'].start]}
            accent="rose"
            variant="detective"
            bridgeFrom="承接上一幕 · 重发只是字数按等差级数变多"
            eyebrow="实验 02 · 控制变量实录 (02-context-noise.json)"
            heading="如果历史里混进了上百行报错和无关警告，模型会怎么想？"
            steps={[
              {
                title: '① 提出问题',
                subtitle: '不只是字数膨胀',
                body: '承接上一幕，重发只是让字数按等差级数变多；更要命的是，如果上下文历史里混进了上百行构建报错和无关警告呢？',
                bullets: [
                  '冗余报错会占满多少输入空间？',
                  '会不会干扰模型内部的思考过程？',
                ],
              },
              {
                title: '② 实验怎么设',
                subtitle: '同一道 note-cli 真题对照',
                body: '选定 note-cli 的真实 Bug（src/search.mjs 把用户输入转成小写，而 src/tags.mjs 区分大小写比对 #LLM），模型同为 deepseek-flash，只改变输入干净度。',
                bullets: [
                  `Clean 组：只给 2 个核心文件和 3 行报错 (${clean.input_tokens}t)`,
                  'Noisy 组：额外塞进 90 条 npm warn 和 3 轮失败历史',
                ],
              },
              {
                title: '③ 我们要看什么',
                subtitle: '隐形思考 Token',
                body: '两组最后都能修好同一个 Bug，但我们要重点盯着模型在给出答案之前，各自花了多少“隐形思考 Token”才绕出来。',
                bullets: [
                  '对比内部思考 Token (reasoning_tokens)',
                  '观察回答前被迫逐条排雷的过程',
                ],
              },
            ]}
          />
        </div>
      )}

      {stageVis > 0.005 && (
        <div style={{ opacity: stageVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                {isNoisy
                  ? noisyRevealed
                    ? 'Noisy 组：模型被迫在思考和回答中逐条排除无关日志'
                    : 'Noisy 组：混入 90 条无关日志与 3 轮错误历史'
                  : 'Clean 组：只提供 2 个核心文件与 3 行报错'}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                固定 deepseek-flash (reasoning_effort: low) · 唯一变量是输入是否混入无关警告与旧排查猜测
              </p>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 font-mono text-xs font-extrabold ${
                isNoisy
                  ? noisyRevealed
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-100 text-amber-900'
                  : cleanRevealed
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-stone-100 text-slate-700'
              }`}
            >
              {isNoisy
                ? noisyRevealed
                  ? `思考 Token ×${CONTEXT_NOISE_METRICS.reasoningRatio}`
                  : '模型正在逐条排雷无关警告…'
                : cleanRevealed
                  ? `${clean.reasoning_tokens}t 思考 · ${CONTEXT_NOISE_METRICS.clean.totalSecStr}s · 精准 Diff`
                  : '正在思考并定位问题…'}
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
                  {targetInput.toLocaleString()}t
                </span>
              </div>

              <div className="mt-3 space-y-2 font-mono text-xs">
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2 font-bold text-emerald-950">
                  ✓ 2 核心文件 + 3 行报错 = {clean.input_tokens}t（有效信号）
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
                      + 3 轮错误历史：正则漏大写? / UTF-8 BOM? / glob 分隔符?
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] font-semibold text-slate-600">
                      + 2 个无关旧模块（{clean.input_tokens}t → {noisy.input_tokens.toLocaleString()}t，放大 {CONTEXT_NOISE_METRICS.inputRatio}×）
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
                ? noisyRevealed
                  ? `实录结果：输入膨胀 ${CONTEXT_NOISE_METRICS.inputRatio}×，总费用暴涨 ${CONTEXT_NOISE_METRICS.costRatio}×（$${CONTEXT_NOISE_METRICS.clean.costUsd.toFixed(6)} → $${CONTEXT_NOISE_METRICS.noisy.costUsd.toFixed(6)}）。`
                  : '控制变量：核心 2 个文件与报错完全不变，仅额外混入 90 条无关日志与 3 轮错误历史。'
                : '两组修复的是同一处 note-cli #LLM 标签大小写不匹配 Bug，最终修改方案完全一致。'}
            </div>
          </div>

          <div
            style={{ left: 564, top: 148, width: 648, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-800">内部思考 Token (reasoning_tokens) 与实录耗时</span>
                {resultRevealed ? (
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
                ) : (
                  <div className="flex items-center gap-2 font-mono">
                    <span className="rounded-full bg-stone-100 px-3 py-0.5 text-xs font-bold text-slate-600">
                      {isNoisy ? '模型正在逐条排雷无关警告…' : '正在思考并定位问题…'}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  style={{ width: `${Math.max(4, barPct)}%` }}
                  className={`h-full rounded-full transition-colors ${
                    resultRevealed
                      ? isNoisy
                        ? 'bg-rose-600'
                        : 'bg-emerald-600'
                      : isNoisy
                        ? 'bg-amber-500'
                        : 'bg-emerald-300'
                  }`}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4">
              <div className="mb-2 flex items-center justify-between text-xs font-bold">
                <span
                  className={
                    isNoisy
                      ? noisyRevealed
                        ? 'text-rose-800'
                        : 'text-amber-900'
                      : 'text-emerald-800'
                  }
                >
                  {isNoisy
                    ? noisyRevealed
                      ? '模型真实输出原文节选（被迫逐条反驳你贴进去的干扰项）：'
                      : '模型正在逐条排雷无关警告…'
                    : cleanRevealed
                      ? `模型真实输出原文节选（${clean.reasoning_tokens}t 思考 · ${CONTEXT_NOISE_METRICS.clean.totalSecStr}s · 直接给出精准 Diff）：`
                      : '正在思考并定位问题…'}
                </span>
              </div>

              {!isNoisy ? (
                cleanRevealed ? (
                  <pre className="rounded-xl border border-emerald-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-800">
                    {`// 仅用 ${clean.reasoning_tokens} 步思考，直接输出最小修改补丁：\n`}
                    {'// src/tags.mjs\n'}
                    {'- return noteTags.includes(targetTag);\n'}
                    <span className="font-bold text-emerald-700">
                      {'+ const target = targetTag.trim().toLowerCase();\n+ return noteTags.some((t) => t.toLowerCase() === target);'}
                    </span>
                  </pre>
                ) : (
                  <div className="flex h-[138px] flex-col items-center justify-center rounded-xl border border-stone-200 bg-white px-4 text-center">
                    <div className="font-mono text-sm font-extrabold text-emerald-700">
                      正在思考并定位问题…
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-slate-500">
                      正在分析 src/tags.mjs、src/search.mjs 与 3 行报错（共 {clean.input_tokens} tokens）
                    </p>
                  </div>
                )
              ) : (
                <div className="space-y-1.5 font-mono text-[11.5px]">
                  {rebuttalLines.map((line) => {
                    const shown =
                      manualNoise === 'noisy' ? overrideProg : seg(t, line.start, line.start + 0.6);
                    return (
                      <div
                        key={line.text}
                        style={{
                          opacity: shown,
                          transform: `translateY(${lerp(6, 0, shown)}px)`,
                        }}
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
              {isNoisy && noisyRevealed && t >= (noisyVerdict.start + noisyVerdict.end) / 2 && manualNoise === null
                ? '桥接下一幕：好，把噪音清理干净了——可前面的规范文档依然每轮都在重发，难道每次都要重算吗？'
                : '注意力分配总和恒为 100%，无关噪声会把有效信息分到的权重挤薄，迫使模型花费更多计算量去排除干扰。'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 3: Prefix Cache Scan + 20-Turn Curves (beat-driven via EP04_SCRIPT) */
/* -------------------------------------------------------------------------- */
export function Act3PrefixCacheCanvas({
  t,
  scheme,
  manualScheme,
  simMode,
  manual20Mode,
  overrideProg,
}: {
  t: number;
  scheme: 'B' | 'A';
  manualScheme: 'B' | 'A' | null;
  simMode: 'stable' | 'once' | 'dynamic';
  manual20Mode: 'stable' | 'once' | 'dynamic' | null;
  overrideProg: number;
}) {
  const cacheStart = AM['cache'].start;
  const cacheEnd = AM['cache'].end;
  const bScan = BM['act3-scheme-b-scan'];
  const bHit = BM['act3-scheme-b-hit'];
  const aDiff = BM['act3-scheme-a-diff'];
  const aMiss = BM['act3-scheme-a-miss'];
  const simSetup = BM['act3-20-setup'];
  const simDraw = BM['act3-20-draw'];
  const simVerdict = BM['act3-20-verdict'];

  const actOpacity = fadeWindow(t, cacheStart - 0.45, cacheStart + 0.05, cacheEnd - 0.45, cacheEnd + 0.05);
  if (actOpacity <= 0.005) return null;

  const showSetupBoard = manual20Mode === null && manualScheme === null && t < bScan.start + 0.05;
  const scanVis =
    manual20Mode !== null
      ? 0
      : manualScheme !== null
        ? 1
        : fadeWindow(t, bScan.start - 0.4, bScan.start + 0.1, simSetup.start - 0.5, simSetup.start + 0.2);
  const curvesVis =
    manualScheme !== null
      ? 0
      : manual20Mode !== null
        ? 1
        : fadeWindow(t, simSetup.start - 0.5, simSetup.start + 0.2, cacheEnd - 0.45, cacheEnd + 0.05);

  const aRun2 = cacheFixture.groups.group_a_broken_prefix.runs[1].normalized_usage;
  const bRun2 = cacheFixture.groups.group_b_stable_prefix.runs[1].normalized_usage;
  const lines = cacheFixture.prefix_preview_lines;

  const isB = scheme === 'B';
  const bScanDur = bScan.end - bScan.start;
  const aDiffDur = aDiff.end - aDiff.start;
  const scanAnim =
    manualScheme !== null
      ? easeInOutCubic(overrideProg)
      : isB
        ? easeInOutCubic(seg(t, bScan.start + bScanDur * 0.22, bScan.end - bScanDur * 0.1))
        : easeInOutCubic(seg(t, aDiff.start + aDiffDur * 0.22, aDiff.end - aDiffDur * 0.15));

  const scanVerdictRevealed =
    manualScheme !== null ? overrideProg >= 0.85 : isB ? t >= bHit.start : t >= aMiss.start;

  const curveDraw =
    manual20Mode !== null ? easeInOutCubic(overrideProg) : easeInOutCubic(seg(t, simDraw.start, simVerdict.start));
  const curvesVerdictRevealed = manual20Mode !== null || t >= simVerdict.start;

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {showSetupBoard && (
        <div className="pointer-events-none absolute inset-x-10 top-7 bottom-[58px] z-20">
          <ExperimentSetupBoard
            t={t}
            start={cacheStart}
            end={bScan.start}
            stepTimes={[BM['act3-goal'].start, BM['act3-schemes'].start, BM['act3-rule'].start]}
            accent="emerald"
            variant="scale"
            bridgeFrom="承接上一幕 · 清理噪音后，规范文档依然每轮重发"
            eyebrow="实验 03 · Prompt Cache 控制变量实录 (02-cache-hit.json)"
            heading="云端能不能记住前面算过的静态内容，不再重复花钱？"
            steps={[
              {
                title: '① 实验目的',
                subtitle: '验证 Prompt Cache',
                body: '把多余日志清理干净后，系统指令和长参考文档依然每轮重发。我们想验证：云端能不能记住算过的静态内容（Prompt Cache）？',
                bullets: [
                  '同一份长文档连问两次，看第 2 次怎么计费',
                  '验证缓存命中后能否大幅省钱与提速',
                ],
              },
              {
                title: '② 怎么搭对比',
                subtitle: '只改时间戳位置',
                body: '用同一份长参考文档 + 提问，只改“动态时间戳放在哪”：方案 B 把静态文档锁在最前面、变化放末尾；方案 A 只把时间戳挪到第 1 行。',
                bullets: [
                  '方案 B：第 1 行固定版本号，新问题放末尾',
                  '方案 A：第 1 行插入动态时间戳 + TraceId',
                ],
              },
              {
                title: '③ 观察规则',
                subtitle: '64-token 块比对',
                body: '服务端会从第 1 个字符起按 64-token 块逐块比对历史缓存。先跑方案 B，再看方案 A 在第 1 块断开后的连锁反应。',
                bullets: [
                  '必须从第 1 个 Token 起严格连续一致',
                  '第 1 块断掉，后面的长文档会怎样？',
                ],
              },
            ]}
          />
        </div>
      )}

      {scanVis > 0.005 && (
        <div style={{ opacity: scanVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[26px] leading-tight font-black text-slate-900">
                {!scanVerdictRevealed
                  ? isB
                    ? '正在按 64-token 块从头扫描 Run 1 vs Run 2 前缀...'
                    : '单一变量改动：第 1 行插入动态时间戳，从头扫描前缀...'
                  : isB
                    ? `方案 B：第 1 行固定，Run 2 从头对齐复用 ${bRun2.cached_tokens.toLocaleString()} tokens`
                    : '方案 A：第 1 行是动态时间戳，比对在开头断开、后续全部重算'}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                Prompt Cache 从第 1 个 Token 开始按块顺序匹配（DeepSeek 每 64 tokens 一块）
              </p>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 font-mono text-xs font-extrabold ${
                !scanVerdictRevealed
                  ? 'bg-stone-100 text-slate-700'
                  : isB
                    ? 'bg-emerald-600 text-white'
                    : 'bg-rose-600 text-white'
              }`}
            >
              {!scanVerdictRevealed
                ? '待扫描比对…'
                : isB
                  ? `${CACHE_HIT_METRICS.b2.hitRatePct}% 命中 · $${bRun2.cost_usd.toFixed(6)}`
                  : `0.0% 命中 · 贵 ${CACHE_HIT_METRICS.costRatio}×`}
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
                isB
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : scanAnim > 0.05
                    ? 'border-rose-300 bg-rose-50/40'
                    : 'border-amber-300 bg-amber-50/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className={isB ? 'text-emerald-900' : 'text-rose-900'}>
                  Run 2（3 秒后新提问）发出的请求开头
                </span>
                <span
                  className={
                    isB
                      ? scanAnim > 0.08
                        ? 'text-emerald-700'
                        : 'text-slate-500'
                      : scanAnim > 0.05
                        ? 'text-rose-700'
                        : 'text-amber-800'
                  }
                >
                  {isB
                    ? scanAnim > 0.08
                      ? '第 1 行完全一致 ✓'
                      : '静态前缀前置 · 待比对'
                    : scanAnim > 0.05
                      ? '第 1 行已变化 ✗'
                      : '第 1 行插入动态时间戳'}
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
            style={{ left: 68, top: 280, width: 1144, height: 156 }}
            className="absolute overflow-hidden rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>服务端按块从左向右核对前缀（每块 ≈ 896 tokens）</span>
              <span>末尾新增提问 {bRun2.input_tokens - bRun2.cached_tokens} tokens：{lines.b_tail_diff.run2_tail}</span>
            </div>

            <div className="relative mt-4 grid grid-cols-12 gap-2">
              {Array.from({ length: 12 }, (_, idx) => {
                const isLine1 = idx === 0;
                const isTail = idx === 11;
                const blockPos = idx / 11;
                const scanned = scanAnim >= blockPos && scanAnim > 0.01;

                let cls = 'border-stone-200 bg-stone-50 text-slate-600';
                let status = isLine1 ? 'Line 1' : isTail ? '新提问' : `文档#${idx}`;

                if (isB) {
                  if (scanned && !isTail) {
                    cls = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-extrabold';
                    status = isLine1 ? '一致 ✓' : '命中 ✓';
                  } else if (scanned && isTail) {
                    cls = 'border-blue-400 bg-blue-50 text-blue-900 font-extrabold';
                    status = `${bRun2.input_tokens - bRun2.cached_tokens}t 新算`;
                  }
                } else {
                  if (isLine1 && scanAnim > 0.05) {
                    cls = 'border-rose-500 bg-rose-100 text-rose-900 font-extrabold';
                    status = '断开 ✗';
                  } else if (!isLine1 && scanAnim > 0.12 && idx / 11 <= scanAnim * 1.15) {
                    cls = 'border-rose-300 bg-rose-50 text-rose-700 font-bold';
                    status = isTail ? '重算' : '失效 ✗';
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
            style={{ left: 68, top: 454, width: 1144 }}
            className="absolute grid grid-cols-3 gap-5"
          >
            <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3">
              <div className="text-[11px] font-bold text-stone-500">缓存命中 Token</div>
              <div
                className={`font-mono text-2xl font-black ${
                  !scanVerdictRevealed
                    ? 'text-slate-400'
                    : isB
                      ? 'text-emerald-700'
                      : 'text-rose-600'
                }`}
              >
                {!scanVerdictRevealed
                  ? '待扫描比对…'
                  : isB
                    ? `复用 ${bRun2.cached_tokens.toLocaleString()} tokens`
                    : `0 / ${aRun2.input_tokens.toLocaleString()}`}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3">
              <div className="text-[11px] font-bold text-stone-500">本次按原价重算输入</div>
              <div
                className={`font-mono text-2xl font-black ${
                  !scanVerdictRevealed ? 'text-slate-400' : 'text-slate-900'
                }`}
              >
                {!scanVerdictRevealed
                  ? '待扫描比对…'
                  : isB
                    ? `${bRun2.input_tokens - bRun2.cached_tokens} tokens`
                    : `${aRun2.input_tokens.toLocaleString()} tokens`}
              </div>
            </div>
            <div
              className={`rounded-2xl border-2 px-5 py-3 ${
                !scanVerdictRevealed
                  ? 'border-stone-200 bg-white'
                  : isB
                    ? 'border-emerald-300 bg-emerald-50/70'
                    : 'border-rose-300 bg-rose-50/70'
              }`}
            >
              <div className="text-[11px] font-bold text-stone-600">Run 2 实付花费与命中率</div>
              <div
                className={`font-mono text-2xl font-black ${
                  !scanVerdictRevealed
                    ? 'text-slate-400'
                    : isB
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                }`}
              >
                {!scanVerdictRevealed
                  ? '待扫描比对…'
                  : isB
                    ? `$${bRun2.cost_usd.toFixed(6)} · ${CACHE_HIT_METRICS.b2.hitRatePct}%`
                    : `$${aRun2.cost_usd.toFixed(6)} · 贵 ${CACHE_HIT_METRICS.costRatio}×`}
              </div>
            </div>
          </div>
        </div>
      )}

      {curvesVis > 0.005 && (
        <div style={{ opacity: curvesVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[26px] leading-tight font-black text-slate-900">
                20 轮推演：对比第 5 轮仅改 1 次 vs 第 5 轮起每轮头部都在变
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                8,000t 基础前缀 + 每轮 +700t + 输出 900t（DeepSeek Flash 单价 $0.27 / $0.028 / $1.10）
              </p>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 font-mono text-xs font-extrabold ${
                curvesVerdictRevealed
                  ? 'bg-rose-600 text-white'
                  : 'bg-stone-100 text-slate-700'
              }`}
            >
              {curvesVerdictRevealed
                ? '累计多花 2.8×'
                : t < simDraw.start
                  ? '20 轮对照 · 设定变量'
                  : '三条曲线推演中…'}
            </span>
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

              <text x="206" y="34" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#DC2626">
                第 5 轮起前缀变量分叉
              </text>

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
                    opacity={curveDraw <= 0.01 ? 0 : isSel ? 1 : 0.4}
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
                  desc: curvesVerdictRevealed
                    ? '第 5～20 轮前缀轮轮不同，缓存连续 16 轮 0% 命中，累计多花 2.8×。'
                    : '第 5～20 轮前缀轮轮不同，观察连续 16 轮失效后的累计斜率…',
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
                  <span
                    className={`font-mono text-base font-black ${
                      curvesVerdictRevealed ? item.textColor : 'text-slate-400'
                    }`}
                  >
                    {curvesVerdictRevealed ? `$${item.cost.toFixed(4)}` : '推演中…'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 4: Good Context 4 Blocks + Small vs RAG (beat-driven via EP04_SCRIPT) */
/* -------------------------------------------------------------------------- */
export function Act4GoodContextCanvas({ t }: { t: number }) {
  const actStart = AM['good-context'].start;
  const actEnd = AM['good-context'].end;
  const actOpacity = fadeWindow(t, actStart - 0.45, actStart + 0.05, actEnd - 0.45, actEnd + 0.05);
  if (actOpacity <= 0.005) return null;

  const isRagScene = t >= BM['act4-rag-intro'].start;
  const blocksShown = t >= BM['act4-4blocks'].start;
  const exampleShown = t >= BM['act4-example'].start;
  const ragSmallShown = t >= BM['act4-rag-small'].start;
  const ragLargeShown = t >= BM['act4-rag-large'].start;

  return (
    <div
      style={{ opacity: actOpacity }}
      className="pointer-events-none absolute inset-x-10 top-7 bottom-[58px] flex flex-col justify-between gap-3"
    >
      <div className="border-b border-stone-200 pb-2.5">
        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
          ACT 04 · {isRagScene ? '长资料喂法：全塞 vs 检索（RAG）' : '正面搭好上下文的 4 块积木'}
        </div>
        <h2 className="mt-0.5 text-[24px] font-black text-slate-900">
          {isRagScene
            ? '小资料直接全放上书桌；大资料先查出相关几段再摆上去'
            : '不用背提示词咒语，把这 4 件事说清楚就够用'}
        </h2>
      </div>

      <SubSceneTransition sceneKey={isRagScene ? 'rag' : 'blocks'} className="flex flex-1 flex-col min-h-0">
        {!isRagScene ? (
          <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
            <div className="grid grid-cols-4 gap-4">
              {[
                { num: '01', title: '最终目标', desc: '这段输出给谁看、打算拿来做什么。' },
                { num: '02', title: '现状与限制', desc: '字数、语气、技术栈、哪些事情不要做。' },
                { num: '03', title: '1 个例子/反例', desc: '放一段你喜欢的参考写法，比形容词管用。' },
                { num: '04', title: '怎么算完成', desc: '输出格式、分几栏，或一句验收标准。' },
              ].map((b, idx) => (
                <StageReveal
                  key={b.num}
                  show={blocksShown}
                  active={blocksShown && !exampleShown}
                  dimmed={exampleShown}
                  delayMs={idx * 100}
                  className="h-full"
                >
                  <div className="h-full rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                    <div className="font-mono text-xs font-black text-emerald-700">积木 {b.num}</div>
                    <h4 className="mt-1.5 text-[17px] font-black text-slate-900">{b.title}</h4>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600">{b.desc}</p>
                  </div>
                </StageReveal>
              ))}
            </div>

            <div className="grid flex-1 grid-cols-12 gap-4 min-h-0">
              <StageReveal
                show={exampleShown}
                active={exampleShown}
                delayMs={0}
                className="col-span-5 h-full"
              >
                <div className="h-full rounded-2xl border border-rose-200 bg-rose-50/55 p-4 flex flex-col justify-center">
                  <div className="font-mono text-[11px] font-bold text-rose-700">常见含糊问法</div>
                  <div className="mt-2 rounded-xl bg-white border border-rose-200 px-3.5 py-2.5 text-[14px] font-bold text-slate-800">
                    “帮我润色一下这段周报”
                  </div>
                  <p className="mt-2 text-[12px] text-slate-600">缺少读者对象、字数和格式，结果常啰嗦又不像你要的。</p>
                </div>
              </StageReveal>
              <StageReveal
                show={exampleShown}
                active={exampleShown}
                delayMs={180}
                className="col-span-7 h-full"
              >
                <div className="h-full rounded-2xl border border-emerald-300 bg-emerald-50/55 p-4 flex flex-col justify-center">
                  <div className="font-mono text-[11px] font-bold text-emerald-800">4 块积木清晰问法</div>
                  <div className="mt-2 rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 text-[13px] leading-relaxed font-medium text-slate-800">
                    给<strong>非技术老板看</strong>（目标），<strong>控制在 200 字内</strong>（限制），参考下面这段<strong>简洁语气</strong>（例子），按<strong>本周完成 / 下周计划两栏输出</strong>（完成标准）。
                  </div>
                </div>
              </StageReveal>
            </div>
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-2 gap-5 min-h-0">
            <StageReveal
              show={ragSmallShown}
              active={ragSmallShown && !ragLargeShown}
              dimmed={ragLargeShown}
              delayMs={0}
              className="h-full"
            >
              <div className="h-full rounded-3xl border border-sky-200 bg-white p-6 flex flex-col justify-between shadow-xs">
                <div>
                  <span className="inline-flex rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 text-[11.5px] font-bold text-sky-800">
                    资料小且关系紧密
                  </span>
                  <h3 className="mt-3 text-[21px] font-black text-slate-900">直接全文放上书桌</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
                    比如 2～3 个关联小文件、一份两页说明书或一段短报错。总字数不多，全文直给最省心，不会漏掉前后呼应。
                  </p>
                </div>
                <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 font-mono text-[12px] text-sky-950">
                  [File A] + [File B] + [报错 3 行] → 全部进窗口 → 精准理解
                </div>
              </div>
            </StageReveal>

            <StageReveal
              show={ragLargeShown}
              active={ragLargeShown}
              delayMs={120}
              className="h-full"
            >
              <div className="h-full rounded-3xl border border-emerald-300 bg-white p-6 flex flex-col justify-between shadow-xs">
                <div>
                  <span className="inline-flex rounded-full bg-emerald-600 px-3 py-0.5 text-[11.5px] font-bold text-white">
                    几十个文件 / 上百页 PDF
                  </span>
                  <h3 className="mt-3 text-[21px] font-black text-slate-900">先检索，再上桌（RAG）</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
                    别硬塞满窗口——那会摊薄 100% 注意力。先用搜索工具或 RAG（检索增强）挑出最相关的几段，再把那几段摆给模型看。
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 font-mono text-[12px] text-emerald-950">
                  100 页资料库 → 搜索挑出 3 段相关内容 → 只把 3 段摆上书桌
                </div>
              </div>
            </StageReveal>
          </div>
        )}
      </SubSceneTransition>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 5: /compact vs /clear + Write Long-term Rules to Disk                 */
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
  const sumStart = AM['summary'].start;
  const actOpacity = fadeWindow(t, sumStart - 0.5, sumStart + 0.1, AM['summary'].end + 999, AM['summary'].end + 1000);
  if (actOpacity <= 0.005) return null;

  const compactShown = t >= BM['act5-compact'].start;
  const clearShown = t >= BM['act5-clear'].start;
  const diskShown = t >= BM['act5-disk'].start;
  const bridgeShown = t >= BM['act5-bridge'].start;

  return (
    <div
      style={{ opacity: actOpacity }}
      className="pointer-events-none absolute inset-x-0 top-7 bottom-14 flex flex-col items-center justify-center px-16"
    >
      <span className="rounded-full border border-stone-200 bg-white px-3.5 py-1 font-mono text-xs font-bold text-slate-700">
        EP 04 · /compact、/clear 与长期规矩落盘
      </span>
      <h2 className="mt-2.5 text-[28px] font-black text-slate-900">
        什么时候压、什么时候清、什么要写进文件？
      </h2>

      <div className="mt-5 grid w-full max-w-[1080px] grid-cols-3 gap-5">
        <StageReveal
          show={compactShown}
          active={compactShown && !clearShown}
          dimmed={clearShown && !bridgeShown}
          delayMs={0}
          className="h-full"
        >
          <div className="h-full rounded-3xl border border-sky-200 bg-white p-5 shadow-xs">
            <div className="font-mono text-sm font-black text-sky-700">/compact · 压摘要继续</div>
            <h4 className="mt-1.5 text-lg font-black text-slate-900">方向对，只是对话太长</h4>
            <p className="mt-2 text-xs leading-relaxed font-medium text-slate-600">
              任务推进顺利但历史堆得太厚、重发变贵时，把前面压成简短摘要继续往下做。
            </p>
          </div>
        </StageReveal>

        <StageReveal
          show={clearShown}
          active={clearShown && !diskShown}
          dimmed={diskShown && !bridgeShown}
          delayMs={100}
          className="h-full"
        >
          <div className="h-full rounded-3xl border border-rose-200 bg-white p-5 shadow-xs">
            <div className="font-mono text-sm font-black text-rose-700">/clear · 清零重开</div>
            <h4 className="mt-1.5 text-lg font-black text-slate-900">方向歪了，或换新任务</h4>
            <p className="mt-2 text-xs leading-relaxed font-medium text-slate-600">
              绕了几轮没收敛、上下文里堆满报错和失败试错时，直接清零重开，把 100% 注意力还给新起点。
            </p>
          </div>
        </StageReveal>

        <StageReveal
          show={diskShown}
          active={diskShown && !bridgeShown}
          delayMs={200}
          className="h-full"
        >
          <div className="h-full rounded-3xl border border-emerald-300 bg-emerald-50/55 p-5 shadow-xs">
            <div className="font-mono text-sm font-black text-emerald-800">落盘法则 · 写进文件</div>
            <h4 className="mt-1.5 text-lg font-black text-slate-900">压缩一定会丢细节</h4>
            <p className="mt-2 text-xs leading-relaxed font-medium text-slate-700">
              长期规矩别指望靠聊天记录记住——写进 <code className="font-mono">SPEC.md</code> 或 <code className="font-mono">AGENTS.md</code>，固定在静态前缀最前面。
            </p>
          </div>
        </StageReveal>
      </div>

      <StageReveal
        show={bridgeShown}
        active={bridgeShown}
        delayMs={300}
        className={`mt-5 w-full max-w-[1080px] ${bridgeShown ? 'pointer-events-auto' : ''}`}
      >
        <div className="flex w-full flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/85 px-6 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[11px] font-bold text-blue-700">下集预告 · EP 05（note-cli 第 2 幕）</div>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              手动删日志、敲命令还是麻烦——下一集看 Agent 与 Harness 如何用 10 行护栏代码自动拦住冗余输出、管住上下文。
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenQuiz}
              className="rounded-xl border border-blue-300 bg-white px-4 py-2 text-xs font-extrabold text-blue-700 hover:bg-blue-50 cursor-pointer"
            >
              做 3 题概念自测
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
              进入 EP 05
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </StageReveal>
    </div>
  );
}
