import { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Layers,
  Lock,
  PlayCircle,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { BlindTestArena } from '../BlindTestArena.tsx';
import { EcosystemRadar } from '../EcosystemRadar.tsx';
import { TokenizerMoeCalc } from '../TokenizerMoeCalc.tsx';
import { EffortQuantStage } from '../stages/ExtraStages.tsx';
import { BLIND_Q4_METRICS } from '../../data/derivedMetrics.ts';
import { EP05_SCRIPT } from '../../data/scripts/ep05.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  ActTransitionLayer,
  ExperimentPhaseBar,
  ExperimentSetupBoard,
} from './ExplainerPrimitives.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCaption,
  type CanvasCheckpoint,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, seg } from './motion.ts';

export const EP05_DURATION = EP05_SCRIPT.duration;

const BM = EP05_SCRIPT.beatMap;
const AM = EP05_SCRIPT.actMap;

const ACT1_START = AM['eval-dims'].start;
const ACT1_S1B_START = BM['act3b-ctx'].start;
const ACT1_END = AM['eval-dims'].end;
const ACT2_START = AM['effort-blind'].start;
const ACT2_BLIND_START = BM['act4-blind'].start;
const ACT2_REVEAL_START = BM['act4-reveal'].start;
const ACT2_TRUNC_START = BM['act4-trunc'].start;
const ACT2_FINALE_START = BM['act4-finale'].start;
const ACT2_END = AM['effort-blind'].end;
const ACT3_START = AM['routing-bridge'].start;
const ACT3_ROUTING_START = BM['act5-routing'].start;
const ACT3_NOTECLI_START = BM['act5-note-cli'].start;
const ACT3_END = AM['routing-bridge'].end;

const EP05_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep05-blind-q4-vote',
    at: ACT2_REVEAL_START,
    eyebrow: '停顿猜一猜 · Q4 真实盲测投票',
    question: `只看字数与作答序列（A ${BLIND_Q4_METRICS.bySlot.A.charCount.toLocaleString()} 字 / B ${BLIND_Q4_METRICS.bySlot.B.charCount} 字 / C ${BLIND_Q4_METRICS.bySlot.C.charCount} 字），你把票投给谁「答对且最省」？`,
    options: [
      {
        id: 'A',
        label: `A. 候选 A（长篇 ${BLIND_Q4_METRICS.bySlot.A.charCount.toLocaleString()} 字）`,
        isExpected: true,
        feedback: `判断准确。它虽然被提示要求写得偏长，但结论正确、耗时最短（${BLIND_Q4_METRICS.bySlot.A.totalSecStr}s）且费用最低（$${BLIND_Q4_METRICS.bySlot.A.costUsd.toFixed(4)}）。`,
      },
      {
        id: 'B',
        label: `B. 候选 B（极简 ${BLIND_Q4_METRICS.bySlot.B.charCount} 字）`,
        feedback: `很容易被“看起来简洁”误导。揭晓后它是 Pro(low)，耗时最慢（${BLIND_Q4_METRICS.bySlot.B.totalSecStr}s），而且算错了 3:Y 的顺序。`,
      },
      {
        id: 'C',
        label: `C. 候选 C（适中 ${BLIND_Q4_METRICS.bySlot.C.charCount} 字）`,
        feedback: `答案确实对又精炼，但它其实是 Flash(high)，后台默默烧了 ${BLIND_Q4_METRICS.bySlot.C.reasoningTokens.toLocaleString()} 个隐藏思考 Token，费用反超成三者最贵（$${BLIND_Q4_METRICS.bySlot.C.costUsd.toFixed(4)}）。`,
      },
    ],
  },
];

const EP05_MODAL_TABS: CanvasModalTab[] = [
  { id: 'blind', label: '4 题真实盲测擂台 (Q1–Q4)' },
  { id: 'effort', label: 'max_tokens 与 Reasoning 模拟' },
  { id: 'ecosystem', label: 'AI 模型与 3 大工具快照' },
  { id: 'tok', label: 'BPE 分词对比实验室' },
];

const { A: q4A, B: q4B, C: q4C } = BLIND_Q4_METRICS.bySlot;

const blindCandidates = [
  {
    slot: 'Slot A',
    model: 'deepseek-flash (low) · 详尽格式提示',
    chars: `${q4A.charCount.toLocaleString()} 字`,
    seqPreview: '1→2→4→5→6→3:Y',
    reasoning: `${q4A.reasoningTokens.toLocaleString()} tok`,
    cost: `$${q4A.costUsd.toFixed(4)} / ${q4A.totalSecStr}s`,
    isCorrect: q4A.isCorrect,
    winner: true,
    verdict: '看似啰嗦，其实是唯一答对、最快且最省的答案：不要只按篇幅投票。',
  },
  {
    slot: 'Slot B',
    model: 'deepseek-v4-pro (low) · 极简提示',
    chars: `${q4B.charCount} 字`,
    seqPreview: '1→2→4→5→3:Y→6',
    reasoning: `${q4B.reasoningTokens.toLocaleString()} tok`,
    cost: `$${q4B.costUsd.toFixed(4)} / ${q4B.totalSecStr}s`,
    isCorrect: q4B.isCorrect,
    winner: false,
    verdict: '看着简洁，其实耗时最慢，而且算错了微任务顺序。',
  },
  {
    slot: 'Slot C',
    model: 'deepseek-flash (high) · 无风格滤镜',
    chars: `${q4C.charCount} 字`,
    seqPreview: '1→2→4→5→6→3:Y',
    reasoning: `${q4C.reasoningTokens.toLocaleString()} tok`,
    cost: `$${q4C.costUsd.toFixed(4)} / ${q4C.totalSecStr}s`,
    isCorrect: q4C.isCorrect,
    winner: false,
    verdict: '答对且精炼，但隐藏思考草稿烧成全场最贵（思考税）。',
  },
];

const ROUTING_ROWS = [
  { share: '~80%', label: '日常编码、写单测、查文档、总结笔记', rec: '主力快档（Flash / Sol / Helium）+ 清晰规范' },
  { share: '~15%', label: '跨文件重构、疑难并发 Bug、方案评审', rec: '旗舰推理档（Opus / Astra / Pro）' },
  { share: '~5%', label: '超长 PDF / 音视频 / 批量图文解析', rec: '原生多模态强项（Gemini / Astra / Flash）' },
];

type BlindModeKey = 'auto' | 'blind' | 'revealed' | 'trunc';

export interface Ep05InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
}

export function Ep05InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep05InteractiveCanvasProps) {
  const [blindMode, setBlindMode] = useState<BlindModeKey>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride = blindMode !== 'auto';
  const clearOverrides = () => setBlindMode('auto');

  const resolveCaption = (t: number): CanvasCaption => {
    let effectiveT = t;
    if (blindMode !== 'auto' && t >= ACT2_START && t < ACT2_END) {
      effectiveT =
        blindMode === 'blind'
          ? ACT2_BLIND_START + 0.5
          : blindMode === 'revealed'
            ? ACT2_REVEAL_START + 0.5
            : ACT2_FINALE_START + 0.5;
    }
    return EP05_SCRIPT.getCaption(effectiveT);
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 03"
      chapterTitle="选型与评测：怎么判断新模型真强假强？"
      chapterSlug="03-models-eval"
      duration={EP05_DURATION}
      acts={EP05_SCRIPT.acts}
      beats={EP05_SCRIPT.beats}
      checkpoints={EP05_CHECKPOINTS}
      stageLabCta={(t) => {
        if (t >= ACT1_START && t < ACT1_END) {
          return { label: '查看主流模型与 3 大工具快照 →', tabId: 'ecosystem' };
        }
        if (t >= ACT2_REVEAL_START && t < ACT2_TRUNC_START) {
          return { label: '去盲测全部 4 道考题 (Q1–Q4) →', tabId: 'blind' };
        }
        if (t >= ACT2_TRUNC_START && t < ACT2_END) {
          return { label: '体验 max_tokens 思考截断模拟 →', tabId: 'effort' };
        }
        return null;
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
      modalTabs={EP05_MODAL_TABS}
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
        if (t < ACT2_START || t >= ACT2_END) return null;
        const active: BlindModeKey =
          blindMode !== 'auto'
            ? blindMode
            : t < ACT2_REVEAL_START
              ? 'blind'
              : t < ACT2_TRUNC_START
                ? 'revealed'
                : 'trunc';
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
            <span className="text-[12px] text-stone-500 px-2">切换阶段：</span>
            {(
              [
                { id: 'blind', label: '1. 匿名盲测' },
                { id: 'revealed', label: '2. 揭晓结果' },
                { id: 'trunc', label: '3. max_tokens=350 截断' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  setBlindMode(btn.id);
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-bold transition cursor-pointer ${
                  active === btn.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        );
      }}
      renderStage={(t, ov, helpers) => {
        const activeBlindMode: 'blind' | 'revealed' | 'trunc' =
          blindMode !== 'auto'
            ? blindMode
            : t < ACT2_REVEAL_START
              ? 'blind'
              : t < ACT2_TRUNC_START
                ? 'revealed'
                : 'trunc';
        const blindRevealed = activeBlindMode === 'revealed';
        const blindPhaseId =
          blindMode !== 'auto'
            ? blindMode
            : t < ACT2_BLIND_START
              ? 'setup'
              : t < ACT2_REVEAL_START
                ? 'blind'
                : t < ACT2_TRUNC_START
                  ? 'revealed'
                  : 'trunc';

        const truncProg =
          blindMode === 'trunc' ? 1 : easeOutCubic(seg(t, ACT2_TRUNC_START, ACT2_FINALE_START - 1));
        const truncTokensUsed = Math.round(348 * truncProg);
        const truncBarWidthPct = Math.min(100, (truncTokensUsed / 350) * 100);
        const truncOutcomeVisible = blindMode === 'trunc' || t >= ACT2_FINALE_START;

        const act3Phase =
          t < ACT3_ROUTING_START ? 'intuition' : t < ACT3_NOTECLI_START ? 'routing' : 'notecli';

        return (
          <div className="relative h-full w-full">
            {/* SCENE 1A: Benchmarks & Arena Traps */}
            <ActTransitionLayer t={t} start={ACT1_START} end={ACT1_S1B_START}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-blue-700 uppercase">
                      SCENE 1A · 社区 5 维评测法（前 2 维：看清排行榜里的水分）
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-0.5">
                      公开跑分 Benchmark 与 Arena 盲测榜，各有什么大坑？
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={[
                      { id: 's1a', label: '1A 跑分与盲测', seekTo: ACT1_START + 0.2 },
                      { id: 's1b', label: '1B 上下文/成本/迎合', seekTo: ACT1_S1B_START + 0.2 },
                    ]}
                    activePhaseId="s1a"
                    onSeekPhase={helpers.seek}
                  />
                </div>

                <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
                  <div className="rounded-3xl border-2 border-blue-400 bg-blue-50/50 p-8 flex flex-col justify-between shadow-sm">
                    <div className="space-y-4">
                      <span className="rounded-full bg-blue-700 px-3 py-1 font-mono text-[12px] font-bold text-white">维度 01 · 公开跑分 Benchmark</span>
                      <div className="text-[23px] font-extrabold text-stone-900">SWE-bench / LiveCodeBench</div>
                      <p className="text-[15px] leading-relaxed text-stone-700">
                        用来筛掉明显掉队的选手很管用，但千万警惕<strong>数据污染与针对性刷题</strong>。
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white border border-blue-200 p-4 text-[14.5px] font-bold text-blue-950">
                      头部第 1 名和第 3 名只差 1%～2%，日常写代码几乎感觉不出差别。
                    </div>
                  </div>
                  <div className="rounded-3xl border-2 border-amber-400 bg-amber-50/50 p-8 flex flex-col justify-between shadow-sm">
                    <div className="space-y-4">
                      <span className="rounded-full bg-amber-600 px-3 py-1 font-mono text-[12px] font-bold text-white">维度 02 · 匿名盲测 Arena / Elo</span>
                      <div className="text-[23px] font-extrabold text-stone-900">留意“排版偏差”</div>
                      <p className="text-[15px] leading-relaxed text-stone-700">
                        人类投票者容易偏爱<strong>篇幅更长、Markdown 标题整齐、语气热情</strong>的回答，哪怕里面算错了关键一步。
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white border border-amber-200 p-4 text-[14.5px] font-bold text-amber-950">
                      下一幕 Q4 盲测：直接对比“简洁但答错”和“偏长但答对”的实测结果。
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 1B: Effective Context, Real Cost/Thinking Tax, & Sycophancy */}
            <ActTransitionLayer t={t} start={ACT1_S1B_START} end={ACT1_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                      SCENE 1B · 社区 5 维评测法（后 3 维：真正决定干活体感）
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-0.5">
                      有效上下文 · 真实总成本 · 抗迎合（Sycophancy）
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={[
                      { id: 's1a', label: '1A 跑分与盲测', seekTo: ACT1_START + 0.2 },
                      { id: 's1b', label: '1B 上下文/成本/迎合', seekTo: ACT1_S1B_START + 0.2 },
                    ]}
                    activePhaseId="s1b"
                    onSeekPhase={helpers.seek}
                  />
                </div>

                <div className="grid flex-1 grid-cols-3 gap-6 items-stretch">
                  <div className="rounded-3xl border-2 border-emerald-400 bg-emerald-50/40 p-7 flex flex-col justify-between">
                    <div className="space-y-3">
                      <span className="rounded-full bg-emerald-700 px-3 py-1 font-mono text-[11.5px] font-bold text-white">维度 03</span>
                      <div className="text-[22px] font-extrabold text-stone-900">有效上下文</div>
                      <p className="text-[14.5px] leading-relaxed text-stone-700">
                        标称 1M 窗口只代表<strong>装得下</strong>，不代表塞满几十个文件后跨文件推理依然精准。
                      </p>
                    </div>
                    <div className="text-[12.5px] font-bold text-emerald-900">EP 04 实测：noise 稀释思考 ×7.1</div>
                  </div>
                  <div className="rounded-3xl border-2 border-sky-400 bg-sky-50/40 p-7 flex flex-col justify-between">
                    <div className="space-y-3">
                      <span className="rounded-full bg-sky-700 px-3 py-1 font-mono text-[11.5px] font-bold text-white">维度 04</span>
                      <div className="text-[22px] font-extrabold text-stone-900">速度与真实成本</div>
                      <p className="text-[14.5px] leading-relaxed text-stone-700">
                        别只看输入单价。影响账单的是<strong>首字延迟 TTFT、贵 3～5× 的输出与思考 Token</strong>，以及前缀缓存折扣。
                      </p>
                    </div>
                    <div className="text-[12.5px] font-bold text-sky-900">下一幕 Q4 揭秘：隐藏思考税</div>
                  </div>
                  <div className="rounded-3xl border-2 border-rose-400 bg-rose-50/40 p-7 flex flex-col justify-between">
                    <div className="space-y-3">
                      <span className="rounded-full bg-rose-700 px-3 py-1 font-mono text-[11.5px] font-bold text-white">维度 05 · 抗迎合</span>
                      <div className="text-[20px] font-extrabold text-stone-900">会不会盲目附和错误前提</div>
                      <div className="space-y-2 text-[12.5px]">
                        <div className="rounded-xl bg-white border border-rose-200 p-2.5 text-rose-900">
                          <strong>× 迎合模型：</strong>“你说得对，把这里改成 O(n²) 确实更简洁。”
                        </div>
                        <div className="rounded-xl bg-white border border-emerald-300 p-2.5 text-emerald-900">
                          <strong>✓ 靠谱模型：</strong>“前提有误：这样改会让性能退化，建议保留哈希表。”
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 2: Blind Test Q4 + max_tokens=350 Truncation */}
            <ActTransitionLayer t={t} start={ACT2_START} end={ACT2_END}>
              {blindMode === 'auto' && (
                <ExperimentSetupBoard
                  t={t}
                  start={ACT2_START}
                  end={ACT2_BLIND_START}
                  stepTimes={[ACT2_START, ACT2_START + 4.5, ACT2_START + 9.0]}
                  bridgeFrom="承接 5 维评测 · 揭开输出端的隐藏账单"
                  eyebrow="真实盲测 · 验证排版偏差"
                  heading="先搭一场零剧透的真实盲测，再看收紧输出配额会发生什么"
                  accent="rose"
                  variant="detective"
                  steps={[
                    {
                      title: 'STEP 01 · 隐形暗账',
                      subtitle: '后台思考草稿也在计费',
                      body: '输出端有一笔很多新手看不见的暗账——模型答题前在后台写的“隐藏思考草稿”。',
                      bullets: ['可见正文只是输出 Token 的一部分', '后台思考草稿同样计费并吃配额'],
                    },
                    {
                      title: 'STEP 02 · 盲测设计',
                      subtitle: '型号、草稿与价签全锁死',
                      body: '同一道 Node V8 异步事件循环考题，匿名给出 A / B / C 三个候选，先只看可见字数与作答序列。',
                      bullets: ['考题：async finally 微任务顺序', '盲测锁定：不显示模型名与账单'],
                    },
                    {
                      title: 'STEP 03 · 两重看点',
                      subtitle: '先盲猜，再测配额截断',
                      body: '先猜谁对又最省，再揭晓结果核对账单，最后把 max_tokens 卡死在 350 演示正文被吃空的现象。',
                      bullets: ['第一轮：零剧透盲测竞猜', '第二轮：配额卡死 350 截断'],
                    },
                  ]}
                />
              )}

              <div className="h-full flex flex-col justify-between gap-2.5">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      {activeBlindMode === 'trunc'
                        ? '配额收紧演示 · max_tokens = 350 截断现象'
                        : blindRevealed
                          ? '真实盲测揭晓 · Q4 异步顺序实录 & 思考税'
                          : '真实盲测竞猜 · 型号与思考账单已锁定'}
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5">
                      {activeBlindMode === 'trunc'
                        ? '警惕 max_tokens 陷阱：思考草稿会先吃光输出配额'
                        : blindRevealed
                          ? '短答案未必对、隐藏思考未必省：揭开盲测滤镜与推理税'
                          : '先看 3 份匿名作答：你猜谁答对且最省？'}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '01 实验设计', seekTo: ACT2_START + 0.5 },
                        { id: 'blind', label: '02 匿名盲测', seekTo: ACT2_BLIND_START + 0.5 },
                        { id: 'revealed', label: '03 揭晓结果', seekTo: ACT2_REVEAL_START + 0.5 },
                        { id: 'trunc', label: '04 配额截断', seekTo: ACT2_TRUNC_START + 0.5 },
                      ]}
                      activePhaseId={blindPhaseId}
                      onSeekPhase={(sec) => {
                        setBlindMode('auto');
                        helpers.seek(sec);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => helpers.openModal('blind')}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer shrink-0"
                    >
                      去盲测擂台 →
                    </button>
                  </div>
                </div>

                {activeBlindMode !== 'trunc' ? (
                  <>
                    <div className="rounded-xl bg-stone-900 text-stone-100 px-4 py-2 flex items-center justify-between gap-4 border border-stone-800">
                      <div className="font-mono text-[11.5px] leading-snug text-stone-200 overflow-x-auto">
                        <span className="text-amber-300 mr-2">Q4 考题 (Node V8):</span>
                        <code>
                          {`async function f(){ try { log('1'); return await Promise.resolve('X'); } finally { log('2'); return Promise.resolve('Y'); } }`}
                        </code>
                        <span className="text-stone-400 mx-2">+</span>
                        <code>
                          {`f().then(v=>log('3:'+v)); Promise.resolve().then('4').then('5').then('6');`}
                        </code>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-md font-mono text-[11.5px] font-bold ${
                          blindRevealed
                            ? 'bg-emerald-900/70 text-emerald-300 border border-emerald-700'
                            : 'bg-stone-800 text-stone-300 border border-stone-700'
                        }`}
                      >
                        {blindRevealed ? '实测真值: 1 → 2 → 4 → 5 → 6 → 3:Y' : '实测真值: 盲测锁定中'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                      {blindCandidates.map((cand) => (
                        <div
                          key={cand.slot}
                          className={`rounded-2xl border p-3.5 flex flex-col justify-between transition-all ${
                            blindRevealed && cand.winner
                              ? 'bg-emerald-50/70 border-emerald-500 shadow-md'
                              : blindRevealed && !cand.isCorrect
                                ? 'bg-rose-50/50 border-rose-300'
                                : 'bg-white border-stone-200'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="px-2.5 py-0.5 rounded bg-stone-900 text-white font-mono text-[12px] font-bold">
                                {cand.slot}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11.5px] font-mono text-stone-500">
                                {blindRevealed ? (
                                  <Eye className="w-3.5 h-3.5 text-stone-700" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5 text-stone-400" />
                                )}
                                {blindRevealed
                                  ? cand.isCorrect
                                    ? '已揭晓 · 答对'
                                    : '已揭晓 · 答错'
                                  : '盲测隐藏模型'}
                              </span>
                            </div>

                            <div className="text-[14.5px] font-bold text-stone-900">
                              {blindRevealed ? cand.model : '模型型号已隐藏（仅看作答特征）'}
                            </div>

                            <div className="space-y-1.5 font-mono text-[12px]">
                              <div className="px-2.5 py-1.5 rounded bg-stone-100 text-stone-800 flex justify-between">
                                <span>可见长度</span>
                                <strong>{cand.chars}</strong>
                              </div>
                              <div className="px-2.5 py-1.5 rounded bg-stone-100 text-stone-800 flex justify-between">
                                <span>作答序列</span>
                                <strong className="text-stone-900">{cand.seqPreview}</strong>
                              </div>
                              {blindRevealed && (
                                <>
                                  <div className="px-2.5 py-1.5 rounded bg-stone-100 text-stone-700 flex justify-between">
                                    <span>隐藏思考</span>
                                    <strong>{cand.reasoning}</strong>
                                  </div>
                                  <div className="px-2.5 py-1.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-bold flex justify-between">
                                    <span>单次费用</span>
                                    <span>{cand.cost}</span>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-stone-200 text-[12px] leading-relaxed">
                            {blindRevealed ? (
                              <span className="text-stone-700">{cand.verdict}</span>
                            ) : (
                              <span className="flex items-start gap-1.5 text-stone-500">
                                <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-stone-400" />
                                型号、正误、隐藏思考 Token 与费用已锁定，等待揭晓…
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                    <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[13px] text-amber-300">
                            output_tokens = reasoning_tokens + visible_text_tokens
                          </span>
                          <span className="px-2 py-0.5 rounded bg-stone-800 border border-stone-700 font-mono text-[11.5px] text-stone-300">
                            max_tokens = 350 · High Reasoning
                          </span>
                        </div>

                        <div className="space-y-2">
                          <div className="flex justify-between text-[12.5px] font-mono">
                            <span>把 max_tokens 卡死在 350 并开启高思考：</span>
                            <span className={truncOutcomeVisible ? 'text-rose-400 font-bold' : 'text-stone-400'}>
                              {truncOutcomeVisible ? 'finish_reason: "length"' : `${truncTokensUsed} / 350`}
                            </span>
                          </div>
                          <div className="h-9 rounded-xl bg-stone-800 overflow-hidden flex border border-stone-700">
                            <div
                              style={{ width: `${truncBarWidthPct}%` }}
                              className="bg-amber-600 text-white font-mono text-[12px] font-bold flex items-center justify-center whitespace-nowrap overflow-hidden"
                            >
                              {truncTokensUsed >= 40 ? `内部推理已占 ${truncTokensUsed} / 350 tokens` : ''}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`rounded-xl border p-3 font-mono text-[12px] ${
                            truncOutcomeVisible
                              ? 'bg-rose-950/50 border-rose-700/80 text-rose-200'
                              : 'bg-stone-800/60 border-stone-700 text-stone-400'
                          }`}
                        >
                          {truncOutcomeVisible ? (
                            <div className="flex items-center justify-between gap-2">
                              <span>{`{ "finish_reason": "length", "reasoning_tokens": 348, "content": "" }`}</span>
                              <span className="px-2 py-0.5 rounded bg-rose-700 text-white text-[11px] font-bold shrink-0">
                                正文完全为空
                              </span>
                            </div>
                          ) : (
                            <span>内部 reasoning_tokens 正在消耗输出配额…</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="col-span-5 rounded-2xl bg-stone-900 text-stone-50 p-5 flex flex-col justify-between border border-emerald-500/70">
                      <div className="space-y-2.5">
                        <div className="text-[12px] font-mono text-emerald-400">实用防坑</div>
                        <div className="text-[20px] font-bold">下一幕：日常路由清单</div>
                        <p className="text-[13px] text-stone-200 leading-relaxed">
                          开启推理模式时切勿把 <code className="text-amber-300">max_tokens</code> 设得过小；接下来用一张 90/10 路由清单，正式开启 <strong>note-cli</strong> 贯穿实战主线。
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          clearOverrides();
                          helpers.seek(ACT3_START + 0.5);
                        }}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-100 text-stone-900 text-[13.5px] font-bold cursor-pointer"
                      >
                        <PlayCircle className="w-4 h-4" />
                        继续看：路由清单 &amp; note-cli 起航 →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </ActTransitionLayer>

            {/* ACT 3: Two Cloud Intuitions + Routing Table + note-cli Kickoff */}
            <ActTransitionLayer t={t} start={ACT3_START} end={ACT3_END} isLast>
              <div className="flex h-full flex-col gap-3.5">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                      EP 03 · 化繁为简：把选型变成每天能用的习惯
                    </div>
                    <h2 className="text-[22px] font-extrabold text-stone-900 mt-0.5">
                      两句云端直觉 · 日常路由表 · 开启 note-cli 贯穿实战
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={[
                      { id: 'intuition', label: '1. 两句云端直觉', seekTo: ACT3_START + 0.2 },
                      { id: 'routing', label: '2. 路由表', seekTo: ACT3_ROUTING_START + 0.2 },
                      { id: 'notecli', label: '3. note-cli 起航', seekTo: ACT3_NOTECLI_START + 0.2 },
                    ]}
                    activePhaseId={act3Phase}
                    onSeekPhase={(sec) => helpers.seek(sec)}
                  />
                </div>

                {/* Top row: Two plain cloud intuitions */}
                <div className="grid grid-cols-2 gap-3.5">
                  <div
                    className={`rounded-2xl border p-4 transition-all ${
                      act3Phase === 'intuition'
                        ? 'border-emerald-500 bg-emerald-50/60 shadow-md ring-2 ring-emerald-500/15'
                        : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-[14px] font-extrabold text-emerald-950">
                      <Zap className="h-4.5 w-4.5 text-emerald-700" />
                      直觉 1：前缀缓存为什么能打 1 折？
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-stone-700">
                      云端服务器读过你的长前缀后，会把算出的中间笔记（KV Cache）暂存一小会儿；只要下一轮开头一字不变，直接复用省掉重算。
                    </p>
                  </div>
                  <div
                    className={`rounded-2xl border p-4 transition-all ${
                      act3Phase === 'intuition'
                        ? 'border-sky-500 bg-sky-50/60 shadow-md ring-2 ring-sky-500/15'
                        : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-[14px] font-extrabold text-sky-950">
                      <Cpu className="h-4.5 w-4.5 text-sky-700" />
                      直觉 2：开源主力为什么又快又便宜？
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-stone-700">
                      像 DeepSeek 这类稀疏架构（MoE），总脑容量极大但每吐 1 个字只唤醒一小部分专家。想深入研究本地 24GB 显卡部署与 OOM 计算，见 <strong>EP 07 拓展专题 1</strong>。
                    </p>
                  </div>
                </div>

                {/* Bottom row: Routing table + Unified note-cli launch */}
                <div className="grid flex-1 grid-cols-12 gap-4 min-h-0">
                  <div
                    className={`col-span-6 rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      act3Phase === 'routing'
                        ? 'border-stone-900 bg-white shadow-md ring-2 ring-stone-900/10'
                        : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-[14px] font-extrabold text-stone-900 mb-3">
                        <Sparkles className="h-4 w-4 text-amber-600" />
                        日常模型路由表（拿走即用）
                      </div>
                      <div className="space-y-2.5">
                        {ROUTING_ROWS.map((r) => (
                          <div key={r.share} className="rounded-xl border border-stone-200 bg-stone-50 p-3 flex items-center gap-3">
                            <span className="font-mono text-[15px] font-extrabold text-stone-900 w-14 shrink-0">
                              {r.share}
                            </span>
                            <div className="text-[12px]">
                              <div className="font-bold text-stone-900">{r.label}</div>
                              <div className="text-stone-600">{r.rec}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`col-span-6 rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                      act3Phase === 'notecli'
                        ? 'border-stone-900 bg-stone-900 text-white shadow-xl'
                        : 'border-stone-800 bg-stone-900 text-stone-100'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        <Terminal className="h-3.5 w-3.5" />
                        贯穿主线正式起航：note-cli
                      </div>
                      <h3 className="text-[19px] font-extrabold leading-snug">
                        EP 04 → EP 05 → EP 06：用同一个项目走完全流程
                      </h3>
                      <div className="space-y-2 text-[12.5px] text-stone-200">
                        <div className="flex items-center gap-2">
                          <Layers className="h-4 w-4 text-sky-400 shrink-0" />
                          <span><strong>EP 04 上下文</strong>：排查 <code className="text-amber-300">#LLM/#llm</code> 大小写 Bug &amp; 规范缓存</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Database className="h-4 w-4 text-emerald-400 shrink-0" />
                          <span><strong>EP 05 Harness</strong>：修 URL 截断、跨文件 Bug 与 Node 24/26 升级</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Terminal className="h-4 w-4 text-amber-300 shrink-0" />
                          <span><strong>EP 06 实战交付</strong>：SPEC + 单测从 0 到 1 交付（差 63.0×）</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onMarkChapterRead('03-models-eval');
                        onNextChapter();
                      }}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-[13.5px] font-extrabold cursor-pointer"
                    >
                      进入 EP 04：note-cli 上下文实战
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            <span className="hidden" data-ov={ov.toFixed(2)} />
          </div>
        );
      }}
    />
  );
}
