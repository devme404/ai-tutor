import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Code2,
  Compass,
  Layers,
  RefreshCw,
  Scissors,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { LlmEvolutionTimeline } from '../LlmEvolutionTimeline.tsx';
import { TokenizerMoeCalc } from '../TokenizerMoeCalc.tsx';
import { ZH_TOKENIZER_COUNTS } from '../../data/derivedMetrics.ts';
import { EP02_PRINCIPLES_SCRIPT } from '../../data/scripts/ep02Principles.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  ActTransitionLayer,
  ExperimentPhaseBar,
  type ExperimentPhaseItem,
} from './ExplainerPrimitives.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCheckpoint,
  type CanvasModalTab,
  type CanvasStageLabCta,
} from './InteractiveCanvasShell.tsx';
import { seg } from './motion.ts';

export const EP02_PRINCIPLES_DURATION = EP02_PRINCIPLES_SCRIPT.duration;

const BM = EP02_PRINCIPLES_SCRIPT.beatMap;
const AM = EP02_PRINCIPLES_SCRIPT.actMap;

// 12 non-overlapping full-screen scene boundaries
const S1A_START = AM['weights-and-tokens'].start;
const S1A_END = BM['p1-strawberry'].start;
const S1B_START = BM['p1-strawberry'].start;
const S1B_END = BM['p1-embedding-1'].start;
const S1C_START = BM['p1-embedding-1'].start;
const S1C_END = AM['weights-and-tokens'].end;

const S2A_START = AM['attention-and-api'].start;
const S2A_END = BM['p2-spotlight'].start;
const S2B_START = BM['p2-spotlight'].start;
const S2B_END = BM['p2-context-desk'].start;
const S2C_START = BM['p2-context-desk'].start;
const S2C_END = AM['attention-and-api'].end;

const S3A_START = AM['next-token-hallucination'].start;
const S3A_END = BM['p3-temp-open'].start;
const S3B_START = BM['p3-temp-open'].start;
const S3B_END = BM['p3-hallu-check'].start;
const S3C_START = BM['p3-hallu-check'].start;
const S3C_END = AM['next-token-hallucination'].end;

const S4A_START = AM['training-evolution'].start;
const S4A_END = BM['p4-reas-1'].start;
const S4B_START = BM['p4-reas-1'].start;
const S4B_END = BM['p4-mm-tool-1'].start;
const S4C_START = BM['p4-mm-tool-1'].start;
const S4C_END = AM['training-evolution'].end;

const EP02_PRINCIPLES_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep02p-bpe-guess',
    at: BM['p1-bpe-real'].start + 0.3,
    eyebrow: '停顿猜一猜 · BPE 词表实测',
    question: `同一段 ${ZH_TOKENIZER_COUNTS.charCount} 字中文，DeepSeek 词表切出 ${ZH_TOKENIZER_COUNTS.deepseek} tokens。你猜早年的 cl100k_base 会切出多少？`,
    options: [
      { id: 'A', label: `A. 差不多，也在 ${ZH_TOKENIZER_COUNTS.deepseek} 个左右`, feedback: '不同模型的词表差异很大！老词表对中文覆盖较薄，常把一个汉字拆成多个字节碎片。' },
      {
        id: 'B',
        label: `B. 涨到 ${ZH_TOKENIZER_COUNTS.cl100k} 个（多出 +${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%）`,
        isExpected: true,
        feedback: `直觉很准！实录里 DeepSeek=${ZH_TOKENIZER_COUNTS.deepseek}t、o200k=${ZH_TOKENIZER_COUNTS.o200k}t、cl100k 高达 ${ZH_TOKENIZER_COUNTS.cl100k}t，输入成本起跑线差了将近一倍。`,
      },
      { id: 'C', label: 'C. 更少，只有 25 个左右', feedback: '正好反了：词表对中文覆盖越薄，切出的碎片越多、越贵。' },
    ],
  },
  {
    id: 'ep02p-hallu-why',
    at: BM['p3-hallu-check'].start + 0.3,
    eyebrow: '停顿猜一猜 · 幻觉的真相',
    question: '为什么问模型一个它没学过的新版 API 参数时，它常不是老实说“不知道”，而是自信编造一个很像真的答案？',
    options: [
      { id: 'A', label: 'A. 模型故意骗人', feedback: '模型没有主观意图，它只是忠实地执行“预测下一个最顺口的 Token”。' },
      {
        id: 'B',
        label: 'B. 它本质是逐字概率接龙器而非查数据库，会挑语境里“长得最像真的”词继续接',
        isExpected: true,
        feedback: '一针见血！哪怕 Temperature 设为 0.0，在知识盲区它仍会稳定输出“最像标准答案”的错误接龙，必须配合检索与测试验证。',
      },
      { id: 'C', label: 'C. 因为 Temperature 调太高了', feedback: '调低温度只能让结果更确定，不能凭空补出模型没学过的新事实。' },
    ],
  },
];

const EP02_PRINCIPLES_MODAL_TABS: CanvasModalTab[] = [
  { id: 'tok', label: 'BPE 分词对比实验室' },
  { id: 'evo', label: '模型能力演进 4 阶段' },
];

const ACT1_PHASES: ExperimentPhaseItem[] = [
  { id: 's1a', label: '1A 为何切词', seekTo: S1A_START + 0.2 },
  { id: 's1b', label: '1B strawberry & 实测', seekTo: S1B_START + 0.2 },
  { id: 's1c', label: '1C 语义地图', seekTo: S1C_START + 0.2 },
];

const ACT2_PHASES: ExperimentPhaseItem[] = [
  { id: 's2a', label: '2A 苹果自注意力', seekTo: S2A_START + 0.2 },
  { id: 's2b', label: '2B 聚光灯与参数层', seekTo: S2B_START + 0.2 },
  { id: 's2c', label: '2C 无状态 6 行 JSON', seekTo: S2C_START + 0.2 },
];

const ACT3_PHASES: ExperimentPhaseItem[] = [
  { id: 's3a', label: '3A 自回归循环', seekTo: S3A_START + 0.2 },
  { id: 's3b', label: '3B 温度旋钮', seekTo: S3B_START + 0.2 },
  { id: 's3c', label: '3C 幻觉解剖', seekTo: S3C_START + 0.2 },
];

const ACT4_PHASES: ExperimentPhaseItem[] = [
  { id: 's4a', label: '4A 预训练 & 后训练', seekTo: S4A_START + 0.2 },
  { id: 's4b', label: '4B 推理草稿纸', seekTo: S4B_START + 0.2 },
  { id: 's4c', label: '4C 工具调用闭环', seekTo: S4C_START + 0.2 },
];

const TOKEN_DEMO_BLOCKS = [
  { text: '今天', id: 18421, tone: 'bg-blue-50 border-blue-300 text-blue-900' },
  { text: '天气', id: 29504, tone: 'bg-emerald-50 border-emerald-300 text-emerald-900' },
  { text: '真不错', id: 61208, tone: 'bg-amber-50 border-amber-300 text-amber-900' },
  { text: '，', id: 171, tone: 'bg-stone-100 border-stone-300 text-stone-700' },
  { text: 'AI', id: 15836, tone: 'bg-violet-50 border-violet-300 text-violet-900' },
  { text: '帮我', id: 44019, tone: 'bg-sky-50 border-sky-300 text-sky-900' },
  { text: '写代码', id: 73912, tone: 'bg-rose-50 border-rose-300 text-rose-900' },
];

const EMBEDDING_POINTS = [
  { id: 'cat', label: '猫', x: 115, y: 78, group: 'animal', color: '#2563eb' },
  { id: 'dog', label: '狗', x: 175, y: 100, group: 'animal', color: '#2563eb' },
  { id: 'banana', label: '香蕉', x: 130, y: 235, group: 'fruit', color: '#16a34a' },
  { id: 'orange', label: '橘子', x: 205, y: 252, group: 'fruit', color: '#16a34a' },
  { id: 'apple', label: '苹果 ?', x: 350, y: 175, group: 'bridge', color: '#d97706' },
  { id: 'phone', label: '手机', x: 515, y: 98, group: 'tech', color: '#7c3aed' },
  { id: 'mac', label: '电脑', x: 590, y: 130, group: 'tech', color: '#7c3aed' },
  { id: 'chip', label: '芯片', x: 550, y: 192, group: 'tech', color: '#7c3aed' },
  { id: 'king', label: '国王', x: 300, y: 58, group: 'royal', color: '#db2777' },
  { id: 'queen', label: '女王', x: 405, y: 58, group: 'royal', color: '#db2777' },
];

const FRUIT_TOKENS = ['我', '饿了', '，', '吃了', '一个', '苹果'];
const PHONE_TOKENS = ['我', '换手机', '，', '买了', '一台', '苹果'];
const FRUIT_WEIGHTS = [5, 42, 3, 38, 12];
const PHONE_WEIGHTS = [4, 44, 2, 28, 22];

const BPE_MERGE_STEPS = [
  { label: '第 1 步 · 拆成单字母', tokens: ['s', 't', 'r', 'a', 'w', 'b', 'e', 'r', 'r', 'y'] },
  { label: '第 2 步 · 合并常见组合', tokens: ['st', 'r', 'aw', 'b', 'er', 'ry'] },
  { label: '第 3 步 · 最终 3 个 Token', tokens: ['str #496', 'aw #675', 'berry #15717'] },
];

const THINK_LINES = [
  { text: '把 23 × 47 拆成：23 × 40 = 920', tok: 45 },
  { text: '再算：23 × 7 = 161', tok: 98 },
  { text: '相加：920 + 161 = 1081', tok: 142 },
  { text: '核对无误，准备输出最终数字 1081。', tok: 186 },
];

const TEMP_DISTRIBUTIONS = {
  '0.0': [
    { token: '火锅', pct: 88 },
    { token: '拉面', pct: 7 },
    { token: '炒饭', pct: 4 },
    { token: '沙拉', pct: 1 },
  ],
  '0.7': [
    { token: '火锅', pct: 48 },
    { token: '拉面', pct: 26 },
    { token: '炒饭', pct: 17 },
    { token: '沙拉', pct: 9 },
  ],
  '1.2': [
    { token: '火锅', pct: 31 },
    { token: '拉面', pct: 27 },
    { token: '炒饭', pct: 23 },
    { token: '沙拉', pct: 19 },
  ],
};

export interface Ep02PrinciplesCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
}

export function Ep02PrinciplesCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep02PrinciplesCanvasProps) {
  const [appleMode, setAppleMode] = useState<'fruit' | 'phone' | null>(null);
  const [tempMode, setTempMode] = useState<'0.0' | '0.7' | '1.2' | null>(null);
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride = appleMode !== null || tempMode !== null;
  const clearOverrides = () => {
    setAppleMode(null);
    setTempMode(null);
  };

  const stageLabCta = (t: number): CanvasStageLabCta | null => {
    if (t >= S1B_START && t < S1C_END) {
      return { label: '亲手输入句子体验 BPE 分词实验室 →', tabId: 'tok' };
    }
    if (t >= S4A_START && t < S4C_END) {
      return { label: '展开 4 阶段能力演进完整对比 →', tabId: 'evo' };
    }
    return null;
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 02"
      chapterTitle="LLM 原理课：一句话在大脑里的完整旅程"
      chapterSlug="02-principles"
      duration={EP02_PRINCIPLES_DURATION}
      acts={EP02_PRINCIPLES_SCRIPT.acts}
      beats={EP02_PRINCIPLES_SCRIPT.beats}
      checkpoints={EP02_PRINCIPLES_CHECKPOINTS}
      welcomeOverlay={{
        title: 'EP 02 · LLM 原理课：一句话在大脑里的完整旅程',
        subtitle:
          '不背数学公式，用 12 段动画（约 12 分钟）讲清 BPE 分词、strawberry 为什么数不对、Embedding 语义坐标、苹果自注意力、中间遗忘、无状态 JSON、自回归循环、幻觉和推理草稿区。',
        bullets: [
          '每个分段画面只讲一个机制',
          '包含 5 条日常直接能用的防坑做法',
          '最后把 EP 01 的 Coding Agent 和底层原理对上',
        ],
        ctaLabel: '开始 EP 02 →',
      }}
      stageLabCta={stageLabCta}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={EP02_PRINCIPLES_SCRIPT.getCaption}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 02 · BPE 分词与能力演进实验室"
      modalSubtitle="亲手输入中文/英文/代码对比不同词表切分，回看 4 阶段能力跃迁"
      modalTabs={EP02_PRINCIPLES_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 03：选型与评测 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'tok') {
          markLabExplored('tokenizer-moe');
          return <TokenizerMoeCalc />;
        }
        markLabExplored('llm-evolution');
        return <LlmEvolutionTimeline />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t >= S2A_START && t < S2A_END) {
          const active = appleMode ?? (t < BM['p2-apple-phone'].start ? 'fruit' : 'phone');
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换语境：</span>
              <button
                type="button"
                onClick={() => {
                  setAppleMode('fruit');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-bold transition cursor-pointer ${
                  active === 'fruit' ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                吃了一个【苹果】🍎
              </button>
              <button
                type="button"
                onClick={() => {
                  setAppleMode('phone');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-bold transition cursor-pointer ${
                  active === 'phone' ? 'bg-blue-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                买了一台【苹果】📱
              </button>
            </div>
          );
        }
        if (t >= S3B_START && t < S3B_END) {
          const active = tempMode ?? (t < BM['p3-temp-demo'].start ? '0.0' : '1.2');
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">调节 Temperature：</span>
              {(['0.0', '0.7', '1.2'] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setTempMode(val);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-bold transition cursor-pointer ${
                    active === val ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {val === '0.0' ? '0.0（代码/JSON）' : val === '0.7' ? '0.7（日常均衡）' : '1.2（创意/脑暴）'}
                </button>
              ))}
            </div>
          );
        }
        return null;
      }}
      renderStage={(t, ov, helpers) => {
        const act1Phase = t < S1B_START ? 's1a' : t < S1C_START ? 's1b' : 's1c';
        const act2Phase = t < S2B_START ? 's2a' : t < S2C_START ? 's2b' : 's2c';
        const act3Phase = t < S3B_START ? 's3a' : t < S3C_START ? 's3b' : 's3c';
        const act4Phase = t < S4B_START ? 's4a' : t < S4C_START ? 's4b' : 's4c';

        const activeApple = appleMode ?? (t < BM['p2-apple-phone'].start ? 'fruit' : 'phone');
        const activeTokens = activeApple === 'fruit' ? FRUIT_TOKENS : PHONE_TOKENS;
        const activeWeights = activeApple === 'fruit' ? FRUIT_WEIGHTS : PHONE_WEIGHTS;
        const bpeStepIdx = t < BM['p1-bpe-merge'].start
          ? 0
          : Math.min(2, Math.floor(seg(t, BM['p1-bpe-merge'].start, S1A_END - 1) * 3));
        const autoregStep = Math.min(
          3,
          Math.max(1, Math.ceil(seg(t, BM['p3-autoreg-1'].start, BM['p3-autoreg-conseq'].start) * 3)),
        );
        const thinkProg = seg(t, S4B_START + 2, S4B_END - 4);
        const visibleThinkCount = Math.min(4, Math.max(1, Math.ceil(thinkProg * 4)));
        const thinkTokensCount = THINK_LINES[visibleThinkCount - 1].tok;
        const activeTemp = tempMode ?? (t < BM['p3-temp-demo'].start ? '0.0' : '1.2');

        return (
          <div className="relative h-full w-full">
            {/* SCENE 1A: Why BPE Subwords? */}
            <ActTransitionLayer t={t} start={S1A_START} end={S1A_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-blue-700 uppercase">
                      SCENE 1A · 第 1 道车间：文字怎么变成数字？
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      为什么不能按“字母”拆，也不能按“整词字典”编？
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT1_PHASES} activePhaseId={act1Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="rounded-3xl border border-rose-200 bg-rose-50/50 p-6 space-y-2">
                    <div className="text-[18px] font-extrabold text-rose-900">× 方案 A：按单个字母/汉字拆</div>
                    <p className="text-[14.5px] text-stone-700">句子碎成上百个孤立字符，计算变巨慢，模型很难拼出词义。</p>
                  </div>
                  <div className="rounded-3xl border border-rose-200 bg-rose-50/50 p-6 space-y-2">
                    <div className="text-[18px] font-extrabold text-rose-900">× 方案 B：给每个词编一个号</div>
                    <p className="text-[14.5px] text-stone-700">词表爆炸到数百万条；遇到新梗、拼错字或自创函数名立刻抓瞎。</p>
                  </div>
                </div>

                <div className="flex-1 rounded-3xl border-2 border-blue-500 bg-white p-6 shadow-md flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[19px] font-extrabold text-blue-950">
                      <Scissors className="h-5 w-5 text-blue-600" />
                      ✓ 折中方案：BPE 子词切分（Token 积木）
                    </span>
                    <span className="rounded-full bg-blue-50 px-3 py-1 font-mono text-[12px] font-bold text-blue-700">
                      读字颗粒 · 计费单位 · 窗口标尺
                    </span>
                  </div>

                  {/* 3-step progressive BPE merge animation */}
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-[12px] font-mono">
                      <span className="font-bold text-blue-900">合并演示：{BPE_MERGE_STEPS[bpeStepIdx].label}</span>
                      <div className="flex gap-1.5">
                        {BPE_MERGE_STEPS.map((_, idx) => (
                          <span
                            key={idx}
                            className={`h-2 w-6 rounded-full transition-colors ${idx <= bpeStepIdx ? 'bg-blue-600' : 'bg-blue-200'}`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 py-1">
                      {BPE_MERGE_STEPS[bpeStepIdx].tokens.map((tok, i) => (
                        <span
                          key={tok + i}
                          className={`rounded-xl border px-3 py-1.5 font-mono text-[15px] font-bold transition-all duration-300 ${
                            bpeStepIdx === 2
                              ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                              : bpeStepIdx === 1
                                ? 'border-blue-400 bg-white text-blue-900'
                                : 'border-stone-300 bg-white text-stone-700'
                          }`}
                        >
                          {tok}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2.5">
                    {TOKEN_DEMO_BLOCKS.map((b) => (
                      <div key={b.id} className={`rounded-2xl border-2 px-4 py-2 text-center shadow-2xs ${b.tone}`}>
                        <div className="text-[18px] font-extrabold">{b.text}</div>
                        <div className="font-mono text-[11px] opacity-80">ID #{b.id}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 1B: Strawberry Aha + Real BPE Benchmark */}
            <ActTransitionLayer t={t} start={S1B_START} end={S1B_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                      SCENE 1B · 懂了 Token，怪题与账单差距瞬间就通了
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      为啥数不对 <code className="text-amber-700">strawberry</code>？以及中文词表差 {ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT1_PHASES} activePhaseId={act1Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
                  <div className="rounded-3xl border-2 border-amber-400 bg-amber-50/40 p-8 flex flex-col justify-between shadow-sm">
                    <div className="space-y-4">
                      <div className="text-[20px] font-extrabold text-stone-900">AI 眼里看到的不是 10 个字母：</div>
                      <div className="flex gap-3">
                        {[
                          { txt: 'str', id: 496, note: '打包 1' },
                          { txt: 'aw', id: 675, note: '打包 2' },
                          { txt: 'berry', id: 15717, note: '2 个 r 藏在里面' },
                        ].map((s) => (
                          <div key={s.id} className="flex-1 rounded-2xl border-2 border-amber-400 bg-white py-5 text-center shadow-2xs">
                            <div className="font-mono text-[26px] font-black text-stone-900">{s.txt}</div>
                            <div className="font-mono text-[12px] text-amber-700 font-bold">ID {s.id}</div>
                            <div className="mt-1 text-[11.5px] text-stone-500">{s.note}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white border border-amber-200 p-4 text-[14px] text-amber-950">
                      <strong>实用做法：</strong>数字符、查拼写、统计字数时，让它<strong>逐字母空格拆开</strong>或直接<strong>写一行代码来算</strong>。
                    </div>
                  </div>

                  <div className="rounded-3xl border-2 border-emerald-500 bg-white p-8 flex flex-col justify-between shadow-sm">
                    <div className="space-y-5">
                      <div>
                        <div className="text-[20px] font-extrabold text-stone-900">
                          真实词表实测：同一段 {ZH_TOKENIZER_COUNTS.charCount} 字中文
                        </div>
                        <div className="text-[13px] text-stone-500 mt-1">切得越碎 → 起跑线越贵、实际能塞的中文越少</div>
                      </div>
                      <div className="space-y-4">
                        {[
                          { label: 'DeepSeek 词表', count: ZH_TOKENIZER_COUNTS.deepseek, pct: '基准', bar: 'bg-emerald-600', w: 55 },
                          { label: 'o200k_base', count: ZH_TOKENIZER_COUNTS.o200k, pct: `+${ZH_TOKENIZER_COUNTS.o200kVsDeepseekPct}%`, bar: 'bg-blue-600', w: 66 },
                          { label: 'cl100k_base（旧）', count: ZH_TOKENIZER_COUNTS.cl100k, pct: `+${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%`, bar: 'bg-rose-500', w: 100 },
                        ].map((r) => (
                          <div key={r.label} className="space-y-1.5">
                            <div className="flex justify-between text-[14px] font-bold">
                              <span>{r.label}</span>
                              <span className="font-mono">{r.count}t <span className="text-stone-500">({r.pct})</span></span>
                            </div>
                            <div className="h-5 rounded-full bg-stone-100 overflow-hidden">
                              <div className={`h-full rounded-full ${r.bar}`} style={{ width: `${r.w}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 1C: Embedding 2D Semantic Map */}
            <ActTransitionLayer t={t} start={S1C_START} end={S1C_END}>
              <div className="flex h-full flex-col justify-between gap-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-violet-700 uppercase">
                      SCENE 1C · 整数编号怎么长出“意思”？
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      Embedding 语义地图：意思越近的词，坐标离得越近
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT1_PHASES} activePhaseId={act1Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="flex-1 rounded-3xl border border-stone-200 bg-white p-6 shadow-md flex flex-col">
                  <div className="flex items-center justify-between text-[13px] mb-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-violet-800">
                      <Compass className="h-4 w-4" />
                      示意：把每个整数 ID 映射成高维地图里的坐标点
                    </span>
                    <span className="rounded-full bg-pink-50 border border-pink-200 px-3 py-0.5 font-mono text-[12px] font-bold text-pink-800">
                      国王 - 男人 + 女人 ≈ 女王
                    </span>
                  </div>
                  <svg viewBox="0 0 700 300" className="w-full flex-1 rounded-2xl bg-stone-50 border border-stone-200">
                    <ellipse cx="145" cy="90" rx="88" ry="48" fill="#dbeafe" opacity="0.65" />
                    <text x="86" y="54" fontSize="13" fontWeight="800" fill="#1e40af">动物街区</text>

                    <ellipse cx="170" cy="240" rx="102" ry="40" fill="#dcfce7" opacity="0.7" />
                    <text x="108" y="274" fontSize="13" fontWeight="800" fill="#166534">水果街区</text>

                    <ellipse cx="550" cy="142" rx="110" ry="74" fill="#ede9fe" opacity="0.65" />
                    <text x="515" y="84" fontSize="13" fontWeight="800" fill="#5b21b6">科技街区</text>

                    <line x1="316" y1="58" x2="389" y2="58" stroke="#db2777" strokeWidth="2.5" strokeDasharray="6 4" />
                    <line x1="334" y1="184" x2="220" y2="232" stroke="#16a34a" strokeWidth="3" strokeDasharray="6 5" />
                    <line x1="368" y1="166" x2="498" y2="112" stroke="#7c3aed" strokeWidth="3" strokeDasharray="6 5" />

                    {EMBEDDING_POINTS.map((pt) => (
                      <g key={pt.id}>
                        <circle cx={pt.x} cy={pt.y} r={pt.group === 'bridge' ? 18 : 11} fill={pt.color} />
                        <text
                          x={pt.x}
                          y={pt.y - (pt.group === 'bridge' ? 25 : 16)}
                          textAnchor="middle"
                          fontSize={pt.group === 'bridge' ? 16 : 13.5}
                          fontWeight="800"
                          fill="#1c1917"
                        >
                          {pt.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                  <div className="mt-3 text-center text-[15px] font-bold text-stone-700">
                    悬念：“苹果”在出厂地图上只有一个坐标 → <span className="text-violet-700">下一站 Self-Attention</span> 怎么把它拽进正确街区？
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 2A: Self-Attention Apple Demo */}
            <ActTransitionLayer t={t} start={S2A_START} end={S2A_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                      SCENE 2A · 第 2 道车间：词语互相“打电话”核对语境
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      自注意力（Self-Attention）：一词多义怎么瞬间定位？
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT2_PHASES} activePhaseId={act2Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="flex-1 rounded-3xl border-2 border-amber-400 bg-white p-8 shadow-md flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[17px] font-extrabold text-stone-800">
                      “苹果”发出查询：<em>谁能告诉我我在这里是什么？</em>
                    </span>
                    <span
                      className={`rounded-full px-4 py-1.5 text-[14px] font-extrabold ${
                        activeApple === 'fruit' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {activeApple === 'fruit' ? '🍎 已拽进：水果街区' : '📱 已拽进：科技街区'}
                    </span>
                  </div>

                  <svg viewBox="0 0 720 205" className="w-full my-auto">
                    {activeTokens.slice(0, 5).map((tok, i) => {
                      const x1 = 68 + i * 116;
                      const x2 = 648;
                      const weight = activeWeights[i];
                      const strong = weight >= 20;
                      const stroke = activeApple === 'fruit' ? '#16a34a' : '#2563eb';
                      const ctrlY = strong ? 14 : 68;
                      const labelX = (x1 + x2) / 2;
                      const labelY = 0.25 * 124 + 0.5 * ctrlY + 0.25 * 124 - 6;
                      return (
                        <g key={tok + i}>
                          <path
                            d={`M ${x1} 124 Q ${(x1 + x2) / 2} ${ctrlY} ${x2} 124`}
                            fill="none"
                            stroke={stroke}
                            strokeWidth={strong ? 6 : 2}
                            opacity={strong ? 0.9 : 0.28}
                          />
                          <rect
                            x={labelX - 22}
                            y={labelY - 12}
                            width={44}
                            height={18}
                            rx={9}
                            fill={strong ? stroke : '#f5f5f4'}
                            opacity={strong ? 1 : 0.92}
                          />
                          <text
                            x={labelX}
                            y={labelY + 1}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="800"
                            fill={strong ? '#ffffff' : '#57534e'}
                          >
                            {weight}%
                          </text>
                        </g>
                      );
                    })}
                    {activeTokens.map((tok, i) => {
                      const x = 68 + i * 116;
                      const isApple = i === 5;
                      const highlight = !isApple && activeWeights[i] >= 20;
                      return (
                        <g key={tok + i}>
                          <rect
                            x={x - 46}
                            y={124}
                            width={92}
                            height={50}
                            rx={14}
                            fill={isApple ? '#1c1917' : highlight ? (activeApple === 'fruit' ? '#dcfce7' : '#dbeafe') : '#f5f5f4'}
                            stroke={isApple ? '#1c1917' : highlight ? (activeApple === 'fruit' ? '#16a34a' : '#2563eb') : '#d6d3d1'}
                            strokeWidth={2.5}
                          />
                          <text x={x} y={156} textAnchor="middle" fontSize="18" fontWeight="800" fill={isApple ? '#fcd34d' : '#1c1917'}>
                            {tok}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  <div className="flex items-center justify-between text-[14px] text-stone-600">
                    <span>点击下方按钮切换语境，看同一套模型参数如何重新分配权重。</span>
                    <span className="rounded-full bg-stone-100 border border-stone-200 px-3 py-1 font-mono text-[12px] font-bold text-stone-800">
                      {activeWeights.join('% + ')}% = 100%
                    </span>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 2B: 100% Spotlight + Lost in the Middle + Layers/Params */}
            <ActTransitionLayer t={t} start={S2B_START} end={S2B_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-rose-700 uppercase">
                      SCENE 2B · 聚光灯 100% 定律 &amp; 几十层参数旋钮
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      为啥 1M 窗口还会漏看细节？以及 7B / 32B / 671B 到底是什么？
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT2_PHASES} activePhaseId={act2Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="grid flex-1 grid-cols-2 gap-7 items-stretch">
                  <div className="rounded-3xl border border-rose-200 bg-white p-7 shadow-sm flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="inline-flex items-center gap-2 text-[19px] font-extrabold text-stone-900">
                        <Layers className="h-5 w-5 text-rose-600" />
                        总和恒 100% + “中间遗忘”U 型曲线
                      </div>
                      <svg viewBox="0 0 380 140" className="w-full rounded-2xl bg-rose-50/40 border border-rose-100 p-2">
                        <path d="M 28 32 Q 190 132 352 32" fill="none" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
                        <text x="24" y="22" fontSize="12" fontWeight="800" fill="#9f1239">开头记得清</text>
                        <text x="148" y="122" fontSize="12" fontWeight="800" fill="#e11d48">中间最易忽略</text>
                        <text x="282" y="22" fontSize="12" fontWeight="800" fill="#9f1239">结尾记得清</text>
                      </svg>
                    </div>
                    <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-[13.5px] text-rose-950">
                      <strong>实用技巧：</strong>核心要求一定要放在<strong>最开头或最末尾</strong>，别埋在几万字中间！
                    </div>
                  </div>

                  <div className="rounded-3xl border border-stone-900 bg-stone-900 text-white p-7 shadow-md flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="inline-flex items-center gap-2 text-[19px] font-extrabold text-amber-300">
                        <SlidersHorizontal className="h-5 w-5" />
                        多层串行流水线：逐层加工
                      </div>
                      {/* Multi-layer flow diagram */}
                      <div className="rounded-2xl bg-stone-950 border border-stone-800 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-1.5 text-[11px] font-mono">
                          <span className="rounded-lg bg-stone-800 px-2 py-2 text-stone-200 font-bold shrink-0">输入</span>
                          <ArrowRight className="h-3.5 w-3.5 text-stone-500 shrink-0" />
                          <div className="flex-1 rounded-xl border border-amber-500/60 bg-stone-900 px-2 py-1.5 text-center">
                            <div className="text-amber-300 font-bold">第 1 层</div>
                            <div className="text-[10px] text-stone-300 mt-0.5">注意力 → 参数层</div>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 text-stone-500 shrink-0" />
                          <div className="flex-1 rounded-xl border border-stone-700 bg-stone-900 px-2 py-1.5 text-center">
                            <div className="text-stone-200 font-bold">第 2 层 …</div>
                            <div className="text-[10px] text-stone-400 mt-0.5">注意力 → 参数层</div>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 text-stone-500 shrink-0" />
                          <div className="flex-1 rounded-xl border border-emerald-500/60 bg-stone-900 px-2 py-1.5 text-center">
                            <div className="text-emerald-300 font-bold">第 60 层</div>
                            <div className="text-[10px] text-stone-300 mt-0.5">注意力 → 参数层</div>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 text-stone-500 shrink-0" />
                          <span className="rounded-lg bg-emerald-600 px-2 py-2 text-white font-bold shrink-0">输出</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[12px] text-stone-300">
                          <div className="rounded-lg bg-stone-900 px-3 py-1.5"><strong className="text-amber-300">注意力层</strong>：看清上下文关系</div>
                          <div className="rounded-lg bg-stone-900 px-3 py-1.5"><strong className="text-sky-300">参数前馈层</strong>：调出知识规律</div>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-center font-mono text-[13px]">
                      <div className="rounded-xl bg-stone-800 p-3"><div className="font-bold text-emerald-300">7B</div><div className="text-[11px] font-sans text-stone-400">轻量小模型</div></div>
                      <div className="rounded-xl bg-stone-800 p-3"><div className="font-bold text-sky-300">32B</div><div className="text-[11px] font-sans text-stone-400">中等规模</div></div>
                      <div className="rounded-xl bg-stone-800 p-3"><div className="font-bold text-amber-300">671B</div><div className="text-[11px] font-sans text-stone-400">大型主力</div></div>
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 2C: Stateless Reality & 6-Line JSON */}
            <ActTransitionLayer t={t} start={S2C_START} end={S2C_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-blue-700 uppercase">
                      SCENE 2C · 破除拟人误解：云端接口“算完就毁现场”
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      Context Window 只是临时书桌，本质就这 6 行 JSON
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT2_PHASES} activePhaseId={act2Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="grid flex-1 grid-cols-12 gap-7 items-stretch">
                  <div className="col-span-5 flex flex-col justify-between gap-4">
                    <div className="rounded-3xl border border-stone-200 bg-white p-6 space-y-2.5 shadow-sm">
                      <div className="text-[20px] font-extrabold text-stone-900">无状态真相（Stateless）</div>
                      <p className="text-[14.5px] leading-relaxed text-stone-700">
                        算完这一轮回答，服务器<strong>立刻清空现场</strong>。你以为它“记得刚才的话”，其实是外层软件每一轮都把聊天记录重新打包寄给它！
                      </p>
                    </div>
                    <div className="flex-1 rounded-3xl border-2 border-emerald-500 bg-emerald-50/60 p-6 flex flex-col justify-center space-y-2">
                      <div className="text-[17px] font-extrabold text-emerald-950">实用做法：聊偏时直接回退或新开对话</div>
                      <p className="text-[14.5px] leading-relaxed text-emerald-900">
                        聊到一半 AI 被带偏了？别在后面反复解释纠错，<strong>直接编辑删掉走歪的那几轮，或者新开对话</strong>，效果更好。
                      </p>
                    </div>
                  </div>
                  <div className="col-span-7 rounded-3xl bg-stone-950 p-7 border border-stone-800 shadow-xl flex flex-col justify-between">
                    <div className="flex items-center gap-2 font-mono text-[13px] font-bold text-amber-300">
                      <Code2 className="h-4 w-4" />
                      无论网页聊天、Claude Code 还是自己写脚本，每次发出的都是它：
                    </div>
                    <pre className="my-auto font-mono text-[15px] leading-loose text-emerald-300">
{`{
  "model": "deepseek-flash",
  "messages": [
    { "role": "system",    "content": "项目规矩与角色" },
    { "role": "assistant", "content": "上一轮历史..." },
    { "role": "tool",      "content": "工具执行结果..." },
    { "role": "user",      "content": "你的新提问" }
  ]
}`}
                    </pre>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 3A: Autoregressive Feedback Loop */}
            <ActTransitionLayer t={t} start={S3A_START} end={S3A_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-blue-700 uppercase">
                      SCENE 3A · 第 3 道车间：吐出一个字，再吞回去重算一遍！
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      自回归循环（Autoregressive）：没有撤回键的逐字接龙
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT3_PHASES} activePhaseId={act3Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-4">
                    <div className={`rounded-3xl border-2 p-5 transition-all ${autoregStep === 1 ? 'border-blue-600 bg-blue-50/70 shadow-lg' : 'border-stone-200 bg-white opacity-75'}`}>
                      <div className="font-mono text-[11.5px] font-bold text-blue-700 mb-2">STEP 1 · 从头算</div>
                      <div className="flex items-center justify-between gap-2 text-[16px] font-extrabold">
                        <span className="rounded-xl bg-white border border-stone-200 px-3 py-2">中国的首都是</span>
                        <ArrowRight className="h-5 w-5 text-blue-600 shrink-0" />
                        <span className="rounded-xl bg-stone-900 px-3.5 py-2 text-amber-300 shrink-0">北 98%</span>
                      </div>
                    </div>
                    <div className={`rounded-3xl border-2 p-5 transition-all ${autoregStep === 2 ? 'border-emerald-600 bg-emerald-50/70 shadow-lg' : 'border-stone-200 bg-white opacity-75'}`}>
                      <div className="font-mono text-[11.5px] font-bold text-emerald-700 mb-2 flex items-center gap-1">
                        <RefreshCw className="h-3.5 w-3.5" /> STEP 2 · 拼回“北”重算
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[16px] font-extrabold">
                        <span className="rounded-xl bg-white border border-emerald-400 px-3 py-2">中国的首都是<span className="text-emerald-700 underline">北</span></span>
                        <ArrowRight className="h-5 w-5 text-emerald-600 shrink-0" />
                        <span className="rounded-xl bg-stone-900 px-3.5 py-2 text-emerald-300 shrink-0">京 99%</span>
                      </div>
                    </div>
                    <div className={`rounded-3xl border-2 p-5 transition-all ${autoregStep === 3 ? 'border-violet-600 bg-violet-50/70 shadow-lg' : 'border-stone-200 bg-white opacity-75'}`}>
                      <div className="font-mono text-[11.5px] font-bold text-violet-700 mb-2 flex items-center gap-1">
                        <RefreshCw className="h-3.5 w-3.5" /> STEP 3 · 拼回“京”重算
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[16px] font-extrabold">
                        <span className="rounded-xl bg-white border border-violet-400 px-3 py-2">中国的首都是<span className="text-violet-700 underline">北京</span></span>
                        <ArrowRight className="h-5 w-5 text-violet-600 shrink-0" />
                        <span className="rounded-xl bg-stone-900 px-3.5 py-2 text-violet-300 shrink-0">。 97%</span>
                      </div>
                    </div>
                  </div>
                  {/* Curved SVG feedback arrow */}
                  <svg viewBox="0 0 900 44" className="w-full h-11">
                    <defs>
                      <marker id="ar-feedback-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                        <path d="M0,0 L8,4 L0,8 Z" fill="#2563eb" />
                      </marker>
                    </defs>
                    <path
                      d="M 790 4 Q 450 48 110 10"
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.5"
                      strokeDasharray="6 4"
                      markerEnd="url(#ar-feedback-arrow)"
                    />
                    <rect x="295" y="16" width="310" height="22" rx="11" fill="#eff6ff" stroke="#93c5fd" />
                    <text x="450" y="31" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1e40af">
                      把刚生成的字拼回末尾，整网再算一遍（直到结束）
                    </text>
                  </svg>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="rounded-3xl border border-amber-300 bg-amber-50/60 p-6 space-y-2">
                    <div className="text-[18px] font-extrabold text-amber-950">推论 1：没有撤回键</div>
                    <p className="text-[14.5px] text-stone-700 leading-relaxed">前面顺口写歪一个前提，后面只能硬着头皮顺着错路圆下去。</p>
                  </div>
                  <div className="rounded-3xl border border-blue-300 bg-blue-50/60 p-6 space-y-2">
                    <div className="text-[18px] font-extrabold text-blue-950">推论 2：“一步步分析”真有用</div>
                    <p className="text-[14.5px] text-stone-700 leading-relaxed">每多吐一个中间推理字，就等于让整座神经网络<strong>多做了一整轮计算</strong>！</p>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 3B: Interactive Temperature Lab */}
            <ActTransitionLayer t={t} start={S3B_START} end={S3B_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                      SCENE 3B · 开放题怎么抽奖？Temperature 与 Top-p
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      “今天晚饭我想吃 ___”：温度越低越稳妥，越高越爱尝鲜
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT3_PHASES} activePhaseId={act3Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="flex-1 rounded-3xl border border-stone-200 bg-white p-8 shadow-md flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[18px] font-extrabold text-stone-900">候选 Token 概率分布</span>
                    <span className="rounded-full bg-stone-900 px-4 py-1 font-mono text-[13px] font-bold text-amber-300">
                      Temperature = {activeTemp}
                    </span>
                  </div>
                  <div className="space-y-4 my-auto">
                    {TEMP_DISTRIBUTIONS[activeTemp].map((r) => (
                      <div key={r.token} className="flex items-center gap-4 text-[18px]">
                        <span className="w-16 font-extrabold text-stone-800">{r.token}</span>
                        <div className="flex-1 h-7 rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              activeTemp === '0.0' ? 'bg-stone-900' : activeTemp === '0.7' ? 'bg-blue-600' : 'bg-amber-500'
                            }`}
                            style={{ width: `${r.pct}%` }}
                          />
                        </div>
                        <span className="w-14 text-right font-mono font-black text-stone-900">{r.pct}%</span>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-[13.5px] text-center">
                    <div className="rounded-xl bg-stone-100 p-3 font-bold text-stone-800">0.0：写代码 / 提 JSON / 分类</div>
                    <div className="rounded-xl bg-blue-50 p-3 font-bold text-blue-900">0.7：日常问答与写作均衡</div>
                    <div className="rounded-xl bg-amber-50 p-3 font-bold text-amber-900">1.2：头脑风暴 / 创意文案</div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 3C: Hallucination Anatomy (3 Triggers vs 3 Fixes) */}
            <ActTransitionLayer t={t} start={S3C_START} end={S3C_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-rose-700 uppercase">
                      SCENE 3C · 幻觉是逐字接龙机制的天生基因
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      哪怕 Temperature = 0.0，没有“查证开关”照样会一本正经编造
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT3_PHASES} activePhaseId={act3Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
                  <div className="rounded-3xl border-2 border-rose-300 bg-rose-50/50 p-8 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="inline-flex items-center gap-2 text-[20px] font-extrabold text-rose-900">
                        <AlertTriangle className="h-6 w-6 text-rose-600" />
                        最常爆发幻觉的 3 种诱因
                      </div>
                      <ul className="space-y-3.5 text-[15.5px] text-rose-950 leading-relaxed">
                        <li>① 问了训练截止日之后的<strong>新框架 / 实时新闻</strong></li>
                        <li>② 你自己塞给它的上下文里藏着<strong>互相矛盾的前提</strong></li>
                        <li>③ 逼它凭空给出没提供的<strong>论文页码、法条或 URL</strong></li>
                      </ul>
                    </div>
                  </div>
                  <div className="rounded-3xl border-2 border-emerald-500 bg-emerald-50/50 p-8 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="inline-flex items-center gap-2 text-[20px] font-extrabold text-emerald-950">
                        <ShieldCheck className="h-6 w-6 text-emerald-600" />
                        3 条立即可用的防幻觉铁律
                      </div>
                      <ul className="space-y-3.5 text-[15.5px] text-emerald-950 leading-relaxed">
                        <li>① 明确允许它：<strong>“不确定就直接说不知道”</strong></li>
                        <li>② 实时事实靠<strong>外部搜索和原文抓取</strong>喂给它（EP 05）</li>
                        <li>③ 代码和数学逻辑一律交给<strong>编译器和单测</strong>验真（EP 06）</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 4A: Pre-training vs Post-training */}
            <ActTransitionLayer t={t} start={S4A_START} end={S4A_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                      SCENE 4A · 同一个考题看进化（1 &amp; 2 / 4）
                    </div>
                    <h2 className="text-[26px] font-extrabold text-stone-900 mt-1">
                      任务：“算出 23 × 47 等于多少，并保存到 <code className="text-emerald-700">report.txt</code>”
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT4_PHASES} activePhaseId={act4Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="grid flex-1 grid-cols-2 gap-8 items-stretch">
                  <div className="rounded-3xl border border-stone-300 bg-stone-50 p-8 flex flex-col justify-between">
                    <div className="space-y-4">
                      <span className="rounded-full bg-stone-900 px-3 py-1 font-mono text-[12px] font-bold text-amber-300">阶段 1 · 预训练 (Pre-training)</span>
                      <div className="text-[24px] font-extrabold text-stone-900">只会续写网页和试卷</div>
                      <div className="rounded-2xl bg-white border border-stone-200 p-5 font-mono text-[14.5px] text-stone-800 leading-relaxed">
                        “23 × 47 = ？<br />第 2 题：19 × 63 = ？<br />第 3 题：……”
                      </div>
                    </div>
                    <p className="text-[14.5px] text-stone-600">读完海量数据有知识，但不懂“你是在向我提问”。</p>
                  </div>
                  <div className="rounded-3xl border-2 border-blue-400 bg-blue-50/50 p-8 flex flex-col justify-between">
                    <div className="space-y-4">
                      <span className="rounded-full bg-blue-700 px-3 py-1 font-mono text-[12px] font-bold text-white">阶段 2 · 后训练 (SFT / RLHF)</span>
                      <div className="text-[24px] font-extrabold text-blue-950">听懂礼貌问答，但心算易错</div>
                      <div className="rounded-2xl bg-white border border-blue-200 p-5 font-mono text-[14.5px] text-blue-950 leading-relaxed">
                        “好的！23 × 47 等于 <strong>1091</strong>（错！），但我无法访问你的 report.txt。”
                      </div>
                    </div>
                    <p className="text-[14.5px] text-blue-900">逼着它脱口而出报答案，算力不够用；也碰不到硬盘。</p>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 4B: Reasoning Model Hidden Scratchpad */}
            <ActTransitionLayer t={t} start={S4B_START} end={S4B_END}>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                      SCENE 4B · 进化 3 / 4：把自回归循环变成隐式草稿计算
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      推理模型（Reasoning）：正式开口前，先在隐藏草稿纸算明白
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT4_PHASES} activePhaseId={act4Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="flex-1 rounded-3xl bg-stone-950 p-9 border border-stone-800 shadow-xl flex flex-col justify-between text-white">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[16px] font-extrabold text-amber-300">
                      <Brain className="h-5 w-5" />
                      隐藏草稿纸（Test-time Compute · 多吐中间步骤 = 多做计算）
                    </div>
                    <span className="rounded-full bg-amber-500/20 border border-amber-400/50 px-3.5 py-1 font-mono text-[13px] font-bold text-amber-200">
                      reasoning_tokens: +{thinkTokensCount}t
                    </span>
                  </div>
                  <div className="my-auto rounded-2xl bg-stone-900 border border-amber-500/40 p-6 font-mono text-[18px] leading-loose text-amber-200 space-y-1">
                    <div>&lt;think&gt;</div>
                    {THINK_LINES.map((ln, idx) => (
                      <div
                        key={ln.text}
                        style={{ opacity: idx < visibleThinkCount ? 1 : 0.14 }}
                        className="pl-5 flex items-center justify-between transition-opacity duration-500"
                      >
                        <span className={idx === 2 ? 'text-emerald-300 font-bold' : ''}>{ln.text}</span>
                        <span className="text-[12px] text-amber-400/80">+{ln.tok}t</span>
                      </div>
                    ))}
                    <div>&lt;/think&gt;</div>
                    <div
                      style={{ opacity: visibleThinkCount === 4 ? 1 : 0.25 }}
                      className="pt-2 text-white transition-opacity duration-500"
                    >
                      最终回复：23 × 47 = <strong>1081</strong>
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-500/15 border border-amber-400/30 px-5 py-3 text-[14px] text-amber-200">
                    <strong>代价提醒：</strong>隐藏草稿同样按输出 Token 计费、同样耗时。下一集 <strong>EP 03</strong> 会看它的实测账单。
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* SCENE 4C: Multimodal + Tool Calling Closure */}
            <ActTransitionLayer t={t} start={S4C_START} end={S4C_END} isLast>
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                      SCENE 4C · 进化 4 / 4：EP 01 的 Agent 与 EP 02 的接龙机彻底合体
                    </div>
                    <h2 className="text-[28px] font-extrabold text-stone-900 mt-1">
                      原生多模态 + Tool Calling：接力棒交回本地 Harness！
                    </h2>
                  </div>
                  <ExperimentPhaseBar phases={ACT4_PHASES} activePhaseId={act4Phase} onSeekPhase={helpers.seek} />
                </div>

                <div className="grid flex-1 grid-cols-4 gap-4 items-stretch">
                  {[
                    { icon: Sparkles, step: '01 云端大脑', tone: 'border-blue-400 bg-blue-50/50', title: '吐出 JSON 指令并暂停', body: 'tool_call: write_file("report.txt", "1081")' },
                    { icon: Wrench, step: '02 本地 Harness', tone: 'border-emerald-500 bg-emerald-50/60', title: '真正写入你的硬盘', body: '检查路径安全 → 写入 report.txt = 1081' },
                    { icon: Layers, step: '03 回填工作台', tone: 'border-amber-400 bg-amber-50/60', title: '塞回 messages[]', body: '{ role: "tool", content: "OK" }' },
                    { icon: Brain, step: '04 大脑收官', tone: 'border-stone-900 bg-stone-900 text-white', title: '读完结果宣布完成', body: '“已算出 1081 并保存至 report.txt！”' },
                  ].map((c) => {
                    const Icon = c.icon;
                    return (
                      <div key={c.step} className={`rounded-3xl border-2 p-6 flex flex-col justify-between shadow-sm ${c.tone}`}>
                        <div className="space-y-3">
                          <Icon className="h-7 w-7 opacity-90" />
                          <div className="font-mono text-[11.5px] font-bold opacity-75">{c.step}</div>
                          <div className="text-[19px] font-extrabold leading-snug">{c.title}</div>
                        </div>
                        <div className="mt-4 rounded-xl bg-black/10 p-3 font-mono text-[11.5px] leading-relaxed">{c.body}</div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl bg-stone-900 px-8 py-4 text-center text-[15.5px] text-stone-100">
                  原理部分告一段落。下一集 <strong className="text-amber-300">EP 03：选型与评测</strong> — 用 5 个工程维度和 4 道盲测题评估新模型。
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
