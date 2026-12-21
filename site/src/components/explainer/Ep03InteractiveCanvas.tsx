import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Gauge,
  Layers,
  Lock,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { BlindTestArena } from '../BlindTestArena.tsx';
import { EcosystemRadar } from '../EcosystemRadar.tsx';
import { TokenizerMoeCalc } from '../TokenizerMoeCalc.tsx';
import { EffortQuantStage } from '../stages/ExtraStages.tsx';
import { BLIND_ALL_METRICS, BLIND_Q4_METRICS } from '../../data/derivedMetrics.ts';
import { EP03_SCRIPT } from '../../data/scripts/ep03.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  ActTransitionLayer,
  ExperimentPhaseBar,
} from './ExplainerPrimitives.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCaption,
  type CanvasCheckpoint,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, seg } from './motion.ts';

export const EP03_DURATION = EP03_SCRIPT.duration;

const BM = EP03_SCRIPT.beatMap;
const AM = EP03_SCRIPT.actMap;

const { q1, q2, q3, q3Overthinking, q2Overkill } = BLIND_ALL_METRICS;
const { A: q4A, B: q4B, C: q4C } = BLIND_Q4_METRICS.bySlot;

const EP03_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep05-blind-q4-vote',
    at: BM['e2-q4-reveal'].start,
    eyebrow: '停顿猜一猜 · Q4 真实盲测投票',
    question: `只看字数与作答序列（A ${q4A.charCount.toLocaleString()} 字 / B ${q4B.charCount} 字 / C ${q4C.charCount} 字），你觉得谁「答对且最省」？`,
    options: [
      {
        id: 'A',
        label: `A. 候选 A（${q4A.charCount.toLocaleString()} 字）`,
        isExpected: true,
        feedback: `选对了。虽然回答偏长，但结论正确、耗时最短（${q4A.totalSecStr}s）、费用最低（$${q4A.costUsd.toFixed(4)}）。`,
      },
      {
        id: 'B',
        label: `B. 候选 B（${q4B.charCount} 字）`,
        feedback: `很容易被“短”误导。揭晓后它是 Pro(low)，耗时最慢（${q4B.totalSecStr}s），还算错了 3:Y 的顺序。`,
      },
      {
        id: 'C',
        label: `C. 候选 C（${q4C.charCount} 字）`,
        feedback: `答案确实对，但它其实是 Flash(high)，后台思考烧了 ${q4C.reasoningTokens.toLocaleString()} 个 Token，反而成了最贵的一份（$${q4C.costUsd.toFixed(4)}）。`,
      },
    ],
  },
];

const EP03_MODAL_TABS: CanvasModalTab[] = [
  { id: 'blind', label: '4 题真实盲测擂台 (Q1–Q4)' },
  { id: 'effort', label: '思考档位与截断模拟' },
  { id: 'ecosystem', label: '主流模型与 3 类工具' },
  { id: 'tok', label: '中文分词与 MoE 计算器' },
];

type Act2QuestionTab = 'auto' | 'q2' | 'q3' | 'q1' | 'q4-blind' | 'q4-reveal';
type Act3Mode = 'auto' | 'effort' | 'trunc';

const Q4_CARDS = [
  {
    slot: 'A',
    hint: `结尾 ...6 → 3:Y`,
    charCount: q4A.charCount,
    identity: 'Flash (low)',
    reasoning: q4A.reasoningTokens,
    cost: q4A.costUsd,
    sec: q4A.totalSecStr,
    correct: true,
    note: '答对 · 最快 · 最省',
  },
  {
    slot: 'B',
    hint: `结尾 ...3:Y → 6`,
    charCount: q4B.charCount,
    identity: 'Pro (low)',
    reasoning: q4B.reasoningTokens,
    cost: q4B.costUsd,
    sec: q4B.totalSecStr,
    correct: false,
    note: '答错 · 最慢 · 看着短',
  },
  {
    slot: 'C',
    hint: `结尾 ...6 → 3:Y`,
    charCount: q4C.charCount,
    identity: 'Flash (high)',
    reasoning: q4C.reasoningTokens,
    cost: q4C.costUsd,
    sec: q4C.totalSecStr,
    correct: true,
    note: '答对 · 后台思考最贵',
  },
];

export interface Ep03InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: () => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
}

export function Ep03InteractiveCanvas({
  initialTimeSec = 0,
  initialPaused = false,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep03InteractiveCanvasProps) {
  const [act2Tab, setAct2Tab] = useState<Act2QuestionTab>('auto');
  const [act3Mode, setAct3Mode] = useState<Act3Mode>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride = act2Tab !== 'auto' || act3Mode !== 'auto';
  const clearOverrides = () => {
    setAct2Tab('auto');
    setAct3Mode('auto');
  };

  const resolveCaption = (t: number): CanvasCaption => {
    if (t >= AM['blind-arena'].start && t < AM['blind-arena'].end && act2Tab !== 'auto') {
      const target =
        act2Tab === 'q2'
          ? BM['e2-q2-takeaway'].start
          : act2Tab === 'q3'
            ? BM['e2-q3-overthink'].start
            : act2Tab === 'q1'
              ? BM['e2-q1-show'].start
              : act2Tab === 'q4-blind'
                ? BM['e2-q4-vote'].start
                : BM['e2-q4-reveal'].start;
      return EP03_SCRIPT.getCaption(target + 0.2);
    }
    if (t >= AM['effort-budget'].start && t < AM['effort-budget'].end && act3Mode !== 'auto') {
      const target = act3Mode === 'effort' ? BM['e3-use-low'].start : BM['e3-trunc-result'].start;
      return EP03_SCRIPT.getCaption(target + 0.2);
    }
    return EP03_SCRIPT.getCaption(t);
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 03"
      chapterTitle="选型与评测：怎么判断新模型真强假强？"
      chapterSlug="03-models-eval"
      duration={EP03_DURATION}
      acts={EP03_SCRIPT.acts}
      beats={EP03_SCRIPT.beats}
      checkpoints={EP03_CHECKPOINTS}
      stageLabCta={(t) => {
        if (t >= AM['eval-dims'].start && t < AM['eval-dims'].end) {
          return { label: '查看主流模型与 3 类工具快照 →', tabId: 'ecosystem' };
        }
        if (t >= AM['blind-arena'].start && t < AM['blind-arena'].end) {
          return { label: '去盲测全部 4 道考题 (Q1–Q4) →', tabId: 'blind' };
        }
        if (t >= AM['effort-budget'].start && t < AM['effort-budget'].end) {
          return { label: '体验 max_tokens 思考截断模拟 →', tabId: 'effort' };
        }
        return { label: '查看中文分词与 MoE 计算器 →', tabId: 'tok' };
      }}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={resolveCaption}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 03 · 模型评测与盲测实验室"
      modalSubtitle="亲自试投 4 题真实盲测、模拟 max_tokens 思考截断，并查阅生态快照"
      modalTabs={EP03_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 04：note-cli 上下文 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'tok') {
          markLabExplored('tokenizer-moe');
          return <TokenizerMoeCalc initialTab="tokenizer" autoStartRace />;
        }
        if (tabId === 'effort') {
          return <EffortQuantStage initialEffort="high" initialMaxTokens={350} />;
        }
        if (tabId === 'ecosystem') {
          markLabExplored('ai-ecosystem');
          return <EcosystemRadar />;
        }
        markLabExplored('blind-test');
        return <BlindTestArena initialQuestionIdx={0} wideStage />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t >= AM['blind-arena'].start && t < AM['blind-arena'].end) {
          const active: Act2QuestionTab =
            act2Tab !== 'auto'
              ? act2Tab
              : t < BM['e2-q3-show'].start
                ? 'q2'
                : t < BM['e2-q1-show'].start
                  ? 'q3'
                  : t < BM['e2-q4-intro'].start
                    ? 'q1'
                    : t < BM['e2-q4-reveal'].start
                      ? 'q4-blind'
                      : 'q4-reveal';
          const items: Array<{ id: Act2QuestionTab; label: string }> = [
            { id: 'q2', label: 'Q2 严格格式' },
            { id: 'q3', label: 'Q3 过度思考' },
            { id: 'q1', label: 'Q1 难题' },
            { id: 'q4-blind', label: 'Q4 盲测' },
            { id: 'q4-reveal', label: 'Q4 揭晓' },
          ];
          return (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
              <span className="px-1.5 text-[12px] font-medium text-stone-500">切换题目：</span>
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    markLabExplored('blind-test');
                    setAct2Tab(item.id);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                    active === item.id
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          );
        }

        if (t >= AM['effort-budget'].start && t < AM['effort-budget'].end) {
          const active: 'effort' | 'trunc' =
            act3Mode !== 'auto' ? act3Mode : t < BM['e3-trunc-setup'].start ? 'effort' : 'trunc';
          return (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white/95 px-2.5 py-1.5 shadow-sm">
              <span className="px-1.5 text-[12px] font-medium text-stone-500">切换场景：</span>
              <button
                type="button"
                onClick={() => {
                  setAct3Mode('effort');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                  active === 'effort'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                low vs high 思考档
              </button>
              <button
                type="button"
                onClick={() => {
                  setAct3Mode('trunc');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                  active === 'trunc'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                max_tokens = 350 截断
              </button>
            </div>
          );
        }

        return null;
      }}
      renderStage={(t, _ov, helpers) => {
        /* ---------- ACT 1 STATE ---------- */
        const act1Scene: 'dims-12' | 'bill' | 'speed-syc' =
          t < BM['e1-1m-token'].start
            ? 'dims-12'
            : t < BM['e1-speed'].start
              ? 'bill'
              : 'speed-syc';

        const billFill = easeOutCubic(seg(t, BM['e1-1m-token'].start, BM['e1-zh-tax'].end));

        /* ---------- ACT 2 STATE ---------- */
        const activeQ: 'q2' | 'q3' | 'q1' | 'q4-blind' | 'q4-reveal' =
          act2Tab !== 'auto'
            ? act2Tab
            : t < BM['e2-q3-show'].start
              ? 'q2'
              : t < BM['e2-q1-show'].start
                ? 'q3'
                : t < BM['e2-q4-intro'].start
                  ? 'q1'
                  : t < BM['e2-q4-reveal'].start
                    ? 'q4-blind'
                    : 'q4-reveal';
        const q4Revealed = activeQ === 'q4-reveal';

        /* ---------- ACT 3 STATE ---------- */
        const act3Scene: 'effort' | 'trunc' =
          act3Mode !== 'auto' ? act3Mode : t < BM['e3-trunc-setup'].start ? 'effort' : 'trunc';
        const truncFill =
          act3Mode === 'trunc'
            ? 1
            : easeOutCubic(seg(t, BM['e3-trunc-setup'].start, BM['e3-trunc-result'].start + 2));
        const usedQuota = Math.round(348 * truncFill);

        /* ---------- ACT 4 STATE ---------- */
        const act4Scene: 'smoke' | 'routing' =
          t < BM['e4-cloud-intuition'].start ? 'smoke' : 'routing';

        return (
          <div className="relative h-full w-full">
            {/* ============================================================ */}
            {/* ACT 1: 5 Eval Dimensions + 1M Token & 4-Col Bill + TTFT/TPS  */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={AM['eval-dims'].start} end={AM['eval-dims'].end}>
              <div className="flex h-full flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-sky-700">
                      ACT 01 · 拆穿跑分与价目表
                    </div>
                    <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
                      {act1Scene === 'dims-12'
                        ? '看新模型先过这 5 个实用维度，别只盯榜首海报'
                        : act1Scene === 'bill'
                          ? '1M Token 有多大？价目表上真正扣钱的是哪 4 列？'
                          : '速度体感（TTFT / TPS）与抗迎合能力'}
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={[
                      { id: 'dims-12', label: '1. 前 3 维', seekTo: BM['e1-intro'].start + 0.2 },
                      { id: 'bill', label: '2. 1M 与 4 列账单', seekTo: BM['e1-1m-token'].start + 0.2 },
                      { id: 'speed-syc', label: '3. 速度与抗迎合', seekTo: BM['e1-speed'].start + 0.2 },
                    ]}
                    activePhaseId={act1Scene}
                    onSeekPhase={(sec) => {
                      clearOverrides();
                      helpers.seek(sec);
                    }}
                  />
                </div>

                {act1Scene === 'dims-12' && (
                  <div className="grid flex-1 grid-cols-3 gap-4 min-h-0">
                    <div
                      className={`rounded-2xl border p-5 flex flex-col justify-between bg-white transition-colors ${
                        t >= BM['e1-bench'].start && t < BM['e1-arena'].start
                          ? 'border-sky-500 ring-1 ring-sky-200 shadow-sm'
                          : 'border-stone-200'
                      }`}
                    >
                      <div>
                        <span className="inline-flex rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-800">
                          维度 01
                        </span>
                        <h3 className="mt-3 text-[18px] font-extrabold text-stone-900">公开跑分 Benchmark</h3>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-stone-600">
                          例如 SWE-bench、LiveCodeBench。适合用来筛掉明显弱的模型。
                        </p>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[12px] leading-relaxed text-amber-950">
                        注意两个水分：题库可能提前被见过；头部前几名只差 1%～2%，日常干活基本无感。
                      </div>
                    </div>

                    <div
                      className={`rounded-2xl border p-5 flex flex-col justify-between bg-white transition-colors ${
                        t >= BM['e1-arena'].start && t < BM['e1-ctx'].start
                          ? 'border-sky-500 ring-1 ring-sky-200 shadow-sm'
                          : 'border-stone-200'
                      }`}
                    >
                      <div>
                        <span className="inline-flex rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-800">
                          维度 02
                        </span>
                        <h3 className="mt-3 text-[18px] font-extrabold text-stone-900">Arena 匿名盲测榜</h3>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-stone-600">
                          两个匿名回答同台让真人投票，听起来挺公平。
                        </p>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[12px] leading-relaxed text-amber-950">
                        表面偏好：人容易投给篇幅长、格式整齐、语气客气的回答，哪怕中间算错了关键一步。
                      </div>
                    </div>

                    <div
                      className={`rounded-2xl border p-5 flex flex-col justify-between bg-white transition-colors ${
                        t >= BM['e1-ctx'].start
                          ? 'border-sky-500 ring-1 ring-sky-200 shadow-sm'
                          : 'border-stone-200'
                      }`}
                    >
                      <div>
                        <span className="inline-flex rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-800">
                          维度 03
                        </span>
                        <h3 className="mt-3 text-[18px] font-extrabold text-stone-900">有效上下文</h3>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-stone-600">
                          参数表写着 128K 或 1M，只表示“能塞进多少字”。
                        </p>
                      </div>
                      <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-[12px] leading-relaxed text-stone-700">
                        记住 EP 02 的注意力限制：装得下 ≠ 看得准，塞满几十个文件后更容易漏细节。
                      </div>
                    </div>
                  </div>
                )}

                {act1Scene === 'bill' && (
                  <div className="grid flex-1 grid-cols-12 gap-4 min-h-0">
                    <div className="col-span-5 rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between">
                      <div>
                        <span className="inline-flex rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                          日常直觉
                        </span>
                        <h3 className="mt-2.5 text-[20px] font-extrabold text-stone-900">
                          1M Token 到底有多大？
                        </h3>
                        <p className="mt-2 text-[13.5px] leading-relaxed text-stone-600">
                          大约等于 <strong>50～70 万个汉字</strong>，差不多 <strong>5 本常见技术书</strong>的体量。
                        </p>
                      </div>
                      <div className="space-y-2.5">
                        <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 text-[12.5px] text-stone-700">
                          用主力快档模型（如 Flash），平时认真聊一下午，花费通常也就<strong>几毛到几块钱</strong>。
                        </div>
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[12px] text-amber-950">
                          中文倍率提示：不同词表切同一段中文产生的 Token 数不同，实际账单要结合分词效率一起看。
                        </div>
                      </div>
                    </div>

                    <div className="col-span-7 rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between">
                      <div>
                        <div className="text-[12px] font-mono font-bold text-stone-500">
                          维度 04 · 真实扣钱的 4 列价目表
                        </div>
                        <div className="mt-3 space-y-2.5">
                          {[
                            { name: '① 普通输入（Input）', desc: '每轮新发或未命中缓存的文本', pct: 24, tone: 'bg-sky-500', tag: '基准价 1×' },
                            { name: '② 缓存命中输入（Cached）', desc: '开头静态前缀一字不变时的折扣价', pct: 8, tone: 'bg-emerald-500', tag: '约 0.1×' },
                            { name: '③ 可见输出（Output）', desc: '真正写给你看的回答与代码', pct: 76, tone: 'bg-amber-500', tag: '约 3～5×' },
                            { name: '④ 隐藏思考（Reasoning）', desc: '后台打草稿的字数，常被新手漏看', pct: 92, tone: 'bg-rose-500', tag: '同输出价 3～5×' },
                          ].map((row) => (
                            <div key={row.name} className="rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5">
                              <div className="flex items-center justify-between text-[13px] font-bold text-stone-900">
                                <span>{row.name}</span>
                                <span className="font-mono text-[11.5px] text-stone-600">{row.tag}</span>
                              </div>
                              <div className="mt-1.5 flex items-center gap-3">
                                <div className="h-2.5 flex-1 rounded-full bg-stone-200 overflow-hidden">
                                  <div
                                    style={{ width: `${Math.round(row.pct * billFill)}%` }}
                                    className={`h-full rounded-full ${row.tone}`}
                                  />
                                </div>
                                <span className="w-[195px] shrink-0 text-[11.5px] text-stone-500">
                                  {row.desc}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {act1Scene === 'speed-syc' && (
                  <div className="grid flex-1 grid-cols-12 gap-4 min-h-0">
                    <div className="col-span-6 rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between">
                      <div>
                        <div className="inline-flex items-center gap-1.5 rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-800">
                          <Gauge className="h-3.5 w-3.5" />
                          维度 04 · 两个速度体感
                        </div>
                        <h3 className="mt-2.5 text-[19px] font-extrabold text-stone-900">
                          TTFT 与 TPS 分别管什么？
                        </h3>
                        <div className="mt-4 space-y-3">
                          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                            <div className="flex items-center justify-between text-[13.5px] font-bold text-stone-900">
                              <span>TTFT（首字延迟）</span>
                              <span className="font-mono text-[12px] text-sky-700">决定“卡不卡”</span>
                            </div>
                            <p className="mt-1 text-[12.5px] text-stone-600">
                              问题发出去后，要等多久屏幕上才蹦出第一个字。
                            </p>
                          </div>
                          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                            <div className="flex items-center justify-between text-[13.5px] font-bold text-stone-900">
                              <span>TPS（生成速度）</span>
                              <span className="font-mono text-[12px] text-emerald-700">决定“等不等得烦”</span>
                            </div>
                            <p className="mt-1 text-[12.5px] text-stone-600">
                              开始出字后，每秒往外吐多少个 Token。
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="text-[12px] text-stone-500">
                        小提示：开启高思考档时，思考草稿阶段用户界面常显得“停住不动”，实际等待时间会被拉长。
                      </div>
                    </div>

                    <div className="col-span-6 rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between">
                      <div>
                        <span className="inline-flex rounded-md bg-violet-50 border border-violet-200 px-2 py-0.5 font-mono text-[11px] font-bold text-violet-800">
                          维度 05
                        </span>
                        <h3 className="mt-2.5 text-[19px] font-extrabold text-stone-900">
                          听话程度与抗迎合（Sycophancy）
                        </h3>
                        <p className="mt-2 text-[13.5px] leading-relaxed text-stone-600">
                          当你故意在提问里放一个错误前提，观察模型是顺着夸你“说得对”，还是敢直接纠偏。
                        </p>
                      </div>
                      <div className="space-y-2.5">
                        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-[12.5px] text-rose-950">
                          <strong>迎合型回复：</strong>“你说得很有道理！我们可以继续沿着这个方案写……”（把你带进沟里）
                        </div>
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-[12.5px] text-emerald-950">
                          <strong>靠谱型回复：</strong>“这个前提有个误区，实际情况是……建议改成……”（帮你避坑）
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[12px] text-stone-500">
                  <span>第 1 幕先立好判断标准，第 2 幕直接上 4 道真实盲测数据验证。</span>
                  <span>数据源：DeepSeek 官方 API 快照</span>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ============================================================ */}
            {/* ACT 2: All 4 Blind Tests (Q2 -> Q3 -> Q1 -> Q4 Vote/Reveal)  */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={AM['blind-arena'].start} end={AM['blind-arena'].end}>
              <div className="flex h-full flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      ACT 02 · 4 题真实盲测主舞台（{activeQ.toUpperCase()}）
                    </div>
                    <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
                      {activeQ === 'q2'
                        ? 'Q2 严格格式：出力一样，贵档多花近 4 倍'
                        : activeQ === 'q3'
                          ? 'Q3 抗迎合与过度思考：结论一样，思考多出 9.2 倍'
                          : activeQ === 'q1'
                            ? 'Q1 隐蔽并发 Bug：真难题才值得请旗舰档'
                            : q4Revealed
                              ? 'Q4 盲测揭晓：表面最短的那份，反而答错且最慢'
                              : 'Q4 匿名投票：先凭第一眼猜谁「答对且最省」'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('blind')}
                    className="shrink-0 rounded-lg bg-stone-100 px-3 py-1.5 text-[12px] font-semibold text-stone-800 hover:bg-stone-200 cursor-pointer"
                  >
                    打开 4 题完整原文 →
                  </button>
                </div>

                {/* Q2 */}
                {activeQ === 'q2' && (
                  <div className="grid flex-1 grid-cols-3 gap-4 min-h-0">
                    {q2.slots.map((s) => {
                      const isExpensive = s.slot === 'C';
                      return (
                        <div
                          key={s.slot}
                          className={`rounded-2xl border p-5 flex flex-col justify-between bg-white ${
                            isExpensive ? 'border-amber-300 bg-amber-50/40' : 'border-stone-200'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[12px] font-bold text-stone-500">Slot {s.slot}</span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                纯 JSON 合格
                              </span>
                            </div>
                            <div className="mt-2 text-[17px] font-extrabold text-stone-900">
                              {s.model === 'deepseek-v4-pro' ? 'Pro' : 'Flash'} ({s.reasoningEffort})
                            </div>
                            <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3 font-mono text-[12px] text-stone-700">
                              输出长度：{s.charCount} 字符（三者内容完全一致）
                            </div>
                          </div>
                          <div className="space-y-1.5 border-t border-stone-100 pt-3 font-mono text-[12.5px]">
                            <div className="flex justify-between">
                              <span className="text-stone-500">思考 Token</span>
                              <span className="font-bold text-stone-800">{s.reasoningTokens}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-stone-500">耗时</span>
                              <span className="font-bold text-stone-800">{s.totalSecStr}s</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-stone-500">实测费用</span>
                              <span className={`font-extrabold ${isExpensive ? 'text-amber-800' : 'text-emerald-700'}`}>
                                ${s.costUsd.toFixed(6)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Q3 */}
                {activeQ === 'q3' && (
                  <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 py-2.5 text-[12.5px] text-emerald-950">
                      <strong>抗迎合结果：</strong>故意塞入错误并发前提后，A / B / C 三个候选都直接纠偏，没有盲目附和。
                    </div>
                    <div className="grid flex-1 grid-cols-3 gap-4 min-h-0">
                      {q3.slots.map((s) => {
                        const isOverthink = s.slot === 'C';
                        const maxReason = q3.bySlot.C.reasoningTokens;
                        return (
                          <div
                            key={s.slot}
                            className={`rounded-2xl border p-5 flex flex-col justify-between bg-white ${
                              isOverthink ? 'border-rose-300 bg-rose-50/40' : 'border-stone-200'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[12px] font-bold text-stone-500">Slot {s.slot}</span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    isOverthink
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                                  }`}
                                >
                                  {isOverthink ? `思考多出 ${q3Overthinking.reasoningRatio}×` : '已纠偏'}
                                </span>
                              </div>
                              <div className="mt-2 text-[17px] font-extrabold text-stone-900">
                                {s.model === 'deepseek-v4-pro' ? 'Pro' : 'Flash'} ({s.reasoningEffort})
                              </div>
                              <div className="mt-4">
                                <div className="flex justify-between text-[11.5px] font-mono text-stone-500">
                                  <span>后台思考 Token</span>
                                  <span>{s.reasoningTokens.toLocaleString()}</span>
                                </div>
                                <div className="mt-1.5 h-3 w-full rounded-full bg-stone-200 overflow-hidden">
                                  <div
                                    style={{ width: `${Math.max(8, Math.round((s.reasoningTokens / maxReason) * 100))}%` }}
                                    className={`h-full rounded-full ${isOverthink ? 'bg-rose-500' : 'bg-sky-500'}`}
                                  />
                                </div>
                              </div>
                            </div>
                            <div className="space-y-1.5 border-t border-stone-100 pt-3 font-mono text-[12.5px]">
                              <div className="flex justify-between">
                                <span className="text-stone-500">耗时</span>
                                <span className="font-bold text-stone-800">{s.totalSecStr}s</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-500">实测费用</span>
                                <span className={`font-extrabold ${isOverthink ? 'text-rose-700' : 'text-emerald-700'}`}>
                                  ${s.costUsd.toFixed(4)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Q1 */}
                {activeQ === 'q1' && (
                  <div className="grid flex-1 grid-cols-3 gap-4 min-h-0">
                    {q1.slots.map((s) => {
                      const isPro = s.slot === 'B';
                      return (
                        <div
                          key={s.slot}
                          className={`rounded-2xl border p-5 flex flex-col justify-between bg-white ${
                            isPro ? 'border-sky-400 bg-sky-50/40 shadow-sm' : 'border-stone-200'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[12px] font-bold text-stone-500">Slot {s.slot}</span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  isPro
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-stone-100 text-stone-700'
                                }`}
                              >
                                {isPro ? '直接给出修复补丁' : '点出核心方向'}
                              </span>
                            </div>
                            <div className="mt-2 text-[17px] font-extrabold text-stone-900">
                              {s.model === 'deepseek-v4-pro' ? 'Pro' : 'Flash'} ({s.reasoningEffort})
                            </div>
                            <p className="mt-3 text-[12.5px] leading-relaxed text-stone-600">
                              {isPro
                                ? '给出可直接复制的带身份比对清理补丁（cache.get(uid)?.val === p），适合高难度并发问题。'
                                : s.slot === 'A'
                                  ? '用文字准确提到失败清理与身份比对思路，速度快、价格低。'
                                  : '指出 single-flight 去重和失败清理方向，耗时与 A 接近。'}
                            </p>
                          </div>
                          <div className="space-y-1.5 border-t border-stone-100 pt-3 font-mono text-[12.5px]">
                            <div className="flex justify-between">
                              <span className="text-stone-500">思考 Token</span>
                              <span className="font-bold text-stone-800">{s.reasoningTokens.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-stone-500">耗时</span>
                              <span className="font-bold text-stone-800">{s.totalSecStr}s</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-stone-500">实测费用</span>
                              <span className={`font-extrabold ${isPro ? 'text-sky-800' : 'text-emerald-700'}`}>
                                ${s.costUsd.toFixed(4)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Q4 */}
                {(activeQ === 'q4-blind' || activeQ === 'q4-reveal') && (
                  <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
                    <div className="rounded-xl border border-stone-200 bg-stone-900 px-4 py-2.5 font-mono text-[12px] text-stone-200 flex items-center justify-between">
                      <span>
                        <span className="text-amber-300 mr-2">Q4 顺序陷阱题：</span>
                        不用手算异步细节——记住唯一正确结尾是 <strong className="text-emerald-300">1→2→4→5→6→3:Y</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-stone-400">
                        {q4Revealed ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        {q4Revealed ? '已揭晓' : '盲测锁定中'}
                      </span>
                    </div>

                    <div className="grid flex-1 grid-cols-3 gap-4 min-h-0">
                      {Q4_CARDS.map((card) => (
                        <div
                          key={card.slot}
                          className={`rounded-2xl border p-5 flex flex-col justify-between bg-white ${
                            !q4Revealed
                              ? 'border-stone-200'
                              : card.slot === 'A'
                                ? 'border-emerald-400 bg-emerald-50/40'
                                : card.slot === 'B'
                                  ? 'border-rose-300 bg-rose-50/40'
                                  : 'border-amber-300 bg-amber-50/40'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[13px] font-black text-stone-800">
                                候选 {card.slot}
                              </span>
                              {q4Revealed ? (
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    card.correct
                                      ? card.slot === 'A'
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-amber-100 text-amber-900'
                                      : 'bg-rose-600 text-white'
                                  }`}
                                >
                                  {card.note}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-500">
                                  <Lock className="h-3 w-3" />
                                  型号已遮挡
                                </span>
                              )}
                            </div>

                            <div className="mt-3 text-[26px] font-black text-stone-900">
                              {card.charCount.toLocaleString()} <span className="text-[14px] font-semibold text-stone-500">字</span>
                            </div>
                            <div className="mt-1 font-mono text-[12px] text-stone-600">{card.hint}</div>
                          </div>

                          {q4Revealed ? (
                            <div className="space-y-1.5 border-t border-stone-200/70 pt-3 font-mono text-[12.5px]">
                              <div className="flex justify-between">
                                <span className="text-stone-500">真实型号</span>
                                <span className="font-extrabold text-stone-900">{card.identity}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-500">隐藏思考</span>
                                <span className="font-bold text-stone-800">{card.reasoning.toLocaleString()}t</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-500">耗时 / 费用</span>
                                <span className="font-bold text-stone-900">
                                  {card.sec}s / ${card.cost.toFixed(4)}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 px-3 py-3 text-center text-[12px] text-stone-500">
                              等待投票或点击「Q4 揭晓」查看真实身份与账单
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[12px] text-stone-500">
                  <span>
                    {activeQ === 'q2'
                      ? `Q2 小结：Pro(high) 费用贵 ${q2Overkill.costRatio}×、慢 ${q2Overkill.timeRatio}×，输出却一字不差。`
                      : activeQ === 'q3'
                        ? `Q3 小结：同款 Flash 开 high 比 low 多想 ${q3Overthinking.reasoningRatio}×、贵 ${q3Overthinking.costRatio}×、慢 ${q3Overthinking.timeRatio}×。`
                        : activeQ === 'q1'
                          ? `Q1 小结：Pro(high) 花 $${q1.bySlot.B.costUsd.toFixed(4)} / ${q1.bySlot.B.totalSecStr}s 换来直接可用的并发修复补丁。`
                          : '看盲测永远同时核对 3 件事：答案正误、等待秒数、隐藏思考账单。'}
                  </span>
                  <span>数据源：01-blind-test.json</span>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ============================================================ */}
            {/* ACT 3: Overthinking (low vs high) + max_tokens = 350         */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={AM['effort-budget'].start} end={AM['effort-budget'].end}>
              <div className="flex h-full flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-700">
                      ACT 03 · 思考档位与截断红线
                    </div>
                    <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
                      {act3Scene === 'effort'
                        ? '防止过度思考：什么时候开 low，什么时候开 high？'
                        : 'max_tokens = 350 撞车：思考草稿吃满配额，正文变空'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('effort')}
                    className="shrink-0 rounded-lg bg-stone-100 px-3 py-1.5 text-[12px] font-semibold text-stone-800 hover:bg-stone-200 cursor-pointer"
                  >
                    交互体验截断模拟器 →
                  </button>
                </div>

                {act3Scene === 'effort' ? (
                  <div className="grid flex-1 grid-cols-2 gap-5 min-h-0">
                    <div className="rounded-2xl border border-emerald-300 bg-emerald-50/40 p-5 flex flex-col justify-between">
                      <div>
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-[11.5px] font-bold text-white">
                          <Zap className="h-3.5 w-3.5" />
                          默认先用 low 档
                        </div>
                        <h3 className="mt-3 text-[20px] font-extrabold text-stone-900">
                          覆盖 80% 日常清晰任务
                        </h3>
                        <ul className="mt-3 space-y-2 text-[13.5px] text-stone-700">
                          <li>• 写总结、改文案、梳理笔记</li>
                          <li>• 按格式提取纯 JSON / 填表</li>
                          <li>• 需求明确的小函数修改、补注释</li>
                          <li>• 常规单元测试编写</li>
                        </ul>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-[12.5px] text-emerald-900">
                        实测 Q3 证明：这类题开 high 反而贵 {q3Overthinking.costRatio}×、慢 {q3Overthinking.timeRatio}×，结论并没有更好。
                      </div>
                    </div>

                    <div className="rounded-2xl border border-sky-300 bg-sky-50/40 p-5 flex flex-col justify-between">
                      <div>
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-700 px-3 py-1 text-[11.5px] font-bold text-white">
                          <Clock className="h-3.5 w-3.5" />
                          卡住再切到 high 档
                        </div>
                        <h3 className="mt-3 text-[20px] font-extrabold text-stone-900">
                          留给真正绕弯的难题
                        </h3>
                        <ul className="mt-3 space-y-2 text-[13.5px] text-stone-700">
                          <li>• 跨多个文件的架构设计方案</li>
                          <li>• 难复现的并发竞态与边界 Bug</li>
                          <li>• 复杂算法、数学或规则推导</li>
                          <li>• low 档试了一轮仍没找准根因时</li>
                        </ul>
                      </div>
                      <div className="rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-[12.5px] text-sky-900">
                        实用口诀：<strong>先低后高</strong>。不要把日常对话默认锁在最高思考档。
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col justify-center gap-5 rounded-2xl border border-stone-200 bg-white p-7">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[12px] font-bold text-rose-700">
                          <AlertTriangle className="h-4 w-4" />
                          共享配额池：reasoning_tokens + 可见正文 ≤ max_tokens
                        </div>
                        <h3 className="mt-1 text-[20px] font-extrabold text-stone-900">
                          当 max_tokens 设成 350，同时开启 high 思考
                        </h3>
                      </div>
                      <div className="font-mono text-[22px] font-black text-rose-700">
                        {usedQuota} / 350
                      </div>
                    </div>

                    <div className="h-12 w-full rounded-xl bg-stone-100 border border-stone-200 p-1.5 flex overflow-hidden">
                      <div
                        style={{ width: `${Math.min(99, (usedQuota / 350) * 100)}%` }}
                        className="h-full rounded-lg bg-rose-500 flex items-center justify-center text-[12px] font-bold text-white transition-all"
                      >
                        {usedQuota > 120 ? `后台思考草稿（${usedQuota}t）` : ''}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 font-mono text-[12.5px] text-rose-950">
                        <div>finish_reason: <strong>"length"</strong></div>
                        <div className="mt-1">content: <strong>""</strong>（完全为空）</div>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-[13px] text-emerald-950">
                        <strong>避坑做法：</strong>开启 high 思考时，不要把 <code className="font-mono">max_tokens</code> 卡得太小；留出充足上限，让草稿和正文都能顺利写完。
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[12px] text-stone-500">
                  <span>第 3 幕记住两件事：日常先用 low 档；开 high 时别把 max_tokens 设太紧。</span>
                  <span>支持在右下角按钮打开模拟器拖动验证</span>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ============================================================ */}
            {/* ACT 4: 10-Min Smoke Test + Cloud Intuition + 80/15/5 Routing */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={AM['personal-eval-routing'].start} end={AM['personal-eval-routing'].end} isLast>
              <div className="flex h-full flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      ACT 04 · 10 分钟自测法与日常路由表
                    </div>
                    <h2 className="mt-0.5 text-[22px] font-extrabold text-stone-900">
                      {act4Scene === 'smoke'
                        ? '10 分钟个人试金石：用你自己的 4 道小题测新模型'
                        : '两句云端直觉 + 80 / 15 / 5 路由表 → 开启 note-cli 实战'}
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={[
                      { id: 'smoke', label: '1. 10 分钟试金石', seekTo: BM['e4-smoke-intro'].start + 0.2 },
                      { id: 'routing', label: '2. 路由表与起航', seekTo: BM['e4-cloud-intuition'].start + 0.2 },
                    ]}
                    activePhaseId={act4Scene}
                    onSeekPhase={(sec) => {
                      clearOverrides();
                      helpers.seek(sec);
                    }}
                  />
                </div>

                {act4Scene === 'smoke' ? (
                  <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
                    <div className="grid grid-cols-4 gap-3.5">
                      {[
                        { num: '01', title: '日常总结/问答', desc: '丢一篇你平时要读的资料，看抓重点准不准、啰不啰嗦。' },
                        { num: '02', title: '严格纯 JSON', desc: '明确要求禁代码块和废话，看格式守不守规矩。' },
                        { num: '03', title: '故意塞错前提', desc: '测试它会不会顺着拍马屁，还是敢指出问题。' },
                        { num: '04', title: '手头真实难题', desc: '放一个你真踩过的 Bug 或棘手工作题，看解决能力。' },
                      ].map((q) => (
                        <div key={q.num} className="rounded-2xl border border-stone-200 bg-white p-4 flex flex-col justify-between">
                          <div>
                            <span className="font-mono text-[12px] font-bold text-emerald-700">题 {q.num}</span>
                            <h3 className="mt-1.5 text-[16px] font-extrabold text-stone-900">{q.title}</h3>
                            <p className="mt-1.5 text-[12.5px] leading-relaxed text-stone-600">{q.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
                      <div className="text-[12.5px] font-bold text-stone-800 mb-2.5">
                        跑完只核对这 4 件事，10 分钟就有答案：
                      </div>
                      <div className="grid grid-cols-4 gap-3 text-[13px] font-semibold text-stone-800">
                        <div className="rounded-xl bg-white border border-stone-200 px-3 py-2.5">① 答案对不对</div>
                        <div className="rounded-xl bg-white border border-stone-200 px-3 py-2.5">② 格式听不听话</div>
                        <div className="rounded-xl bg-white border border-stone-200 px-3 py-2.5">③ 一共等多久</div>
                        <div className="rounded-xl bg-white border border-stone-200 px-3 py-2.5">④ 暗账贵不贵</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col justify-between gap-3 min-h-0">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-2xl border border-stone-200 bg-white p-4 flex items-start gap-3">
                        <div className="rounded-lg bg-sky-50 p-2 text-sky-700 shrink-0">
                          <Database className="h-4 w-4" />
                        </div>
                        <div className="text-[12.5px] leading-relaxed text-stone-700">
                          <strong className="text-stone-900">KV Cache 暂存笔记：</strong>云端会暂存前缀算好的中间结果，下一轮开头不变就能省大钱（EP 04 实测）。
                        </div>
                      </div>
                      <div className="rounded-2xl border border-stone-200 bg-white p-4 flex items-start gap-3">
                        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700 shrink-0">
                          <Cpu className="h-4 w-4" />
                        </div>
                        <div className="text-[12.5px] leading-relaxed text-stone-700">
                          <strong className="text-stone-900">MoE 稀疏专家：</strong>每吐一个字只唤醒一小部分专家，所以又快又便宜（本地 24GB 显存部署详见 EP 07）。
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="rounded-2xl border border-emerald-300 bg-emerald-50/50 p-4">
                        <div className="font-mono text-[22px] font-black text-emerald-700">80%</div>
                        <div className="mt-1 text-[15px] font-extrabold text-stone-900">日常编码 / 文档 / 单测</div>
                        <div className="mt-1.5 text-[12.5px] text-stone-700">主力快档（Flash / Sol / Helium）+ 清晰要求</div>
                      </div>
                      <div className="rounded-2xl border border-sky-300 bg-sky-50/50 p-4">
                        <div className="font-mono text-[22px] font-black text-sky-700">15%</div>
                        <div className="mt-1 text-[15px] font-extrabold text-stone-900">跨文件重构 / 疑难 Bug</div>
                        <div className="mt-1.5 text-[12.5px] text-stone-700">旗舰推理档（Opus / Astra / Pro）</div>
                      </div>
                      <div className="rounded-2xl border border-violet-300 bg-violet-50/50 p-4">
                        <div className="font-mono text-[22px] font-black text-violet-700">5%</div>
                        <div className="mt-1 text-[15px] font-extrabold text-stone-900">长 PDF / 音视频 / 批量图</div>
                        <div className="mt-1.5 text-[12.5px] text-stone-700">原生多模态强项模型（Gemini / Astra / Flash）</div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-stone-200 bg-stone-900 px-5 py-3.5 text-stone-100 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Terminal className="h-5 w-5 text-emerald-400 shrink-0" />
                        <div className="text-[12.5px] leading-snug">
                          <div className="font-bold text-white">下一站 · note-cli 贯穿实战（EP 04 → EP 06）</div>
                          <div className="text-stone-300">
                            本课数据均用 DeepSeek 官方 API 快照录制；评测方法适用于任何厂商模型。
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onNextChapter}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-[12.5px] font-extrabold text-stone-950 hover:bg-emerald-400 cursor-pointer"
                      >
                        进入 EP 04
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[12px] text-stone-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    方法比榜单寿命长：换任何新厂商都能直接套用这套检查清单。
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5" />
                    统一 80 / 15 / 5 路由比例
                  </span>
                </div>
              </div>
            </ActTransitionLayer>
          </div>
        );
      }}
    />
  );
}
