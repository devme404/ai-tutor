import { useState } from 'react';
import {
  LazyLlmEvolutionTimeline,
  LazyTokenizerMoeCalc,
} from '../lazyLabs.tsx';
import { ZH_TOKENIZER_COUNTS } from '../../data/derivedMetrics.ts';
import { EP02_SCRIPT } from '../../data/scripts/ep02.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  EP02_SCENES,
  Ep02Act1,
  Ep02Act2,
  Ep02Act3,
  Ep02Act4,
} from './Ep02Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCheckpoint,
  type CanvasModalTab,
  type CanvasStageLabCta,
} from './InteractiveCanvasShell.tsx';

export const EP02_DURATION = EP02_SCRIPT.duration;

const BM = EP02_SCRIPT.beatMap;

const EP02_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep02p-bpe-guess',
    at: BM['p1-bpe-real'].start,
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
    at: BM['p3-hallu-check'].start,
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

const EP02_MODAL_TABS: CanvasModalTab[] = [
  { id: 'tok', label: 'BPE 分词对比实验室' },
  { id: 'evo', label: '模型能力演进 4 阶段' },
];

export interface Ep02InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
  onCloseModal?: () => void;
}

export function Ep02InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
  onCloseModal,
}: Ep02InteractiveCanvasProps) {
  const [appleMode, setAppleMode] = useState<'fruit' | 'phone' | null>(null);
  const [tempMode, setTempMode] = useState<'0.0' | '0.7' | '1.2' | null>(null);
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride = appleMode !== null || tempMode !== null;
  const clearOverrides = () => {
    setAppleMode(null);
    setTempMode(null);
  };

  const stageLabCta = (t: number): CanvasStageLabCta | null => {
    if (t >= EP02_SCENES.S1B_START && t < EP02_SCENES.S1C_END) {
      return { label: '亲手输入句子体验 BPE 分词实验室 →', tabId: 'tok' };
    }
    if (t >= EP02_SCENES.S4A_START && t < EP02_SCENES.S4C_END) {
      return { label: '展开 4 阶段能力演进完整对比 →', tabId: 'evo' };
    }
    return null;
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 02"
      chapterTitle="LLM 原理课：一句话在大脑里的完整旅程"
      chapterSlug="02-principles"
      duration={EP02_DURATION}
      acts={EP02_SCRIPT.acts}
      beats={EP02_SCRIPT.beats}
      checkpoints={EP02_CHECKPOINTS}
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
      getCaption={EP02_SCRIPT.getCaption}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 02 · BPE 分词与能力演进实验室"
      modalSubtitle="亲手输入中文/英文/代码对比不同词表切分，回看 4 阶段能力跃迁"
      modalTabs={EP02_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 03：选型与评测 →"
      onOpenHandbook={onOpenHandbook}
      onCloseModal={onCloseModal}
      onModalTabOpen={(tabId) => {
        if (tabId === 'tok') {
          markLabExplored('tokenizer-moe');
        } else if (tabId === 'evo') {
          markLabExplored('llm-evolution');
        }
      }}
      renderModalTab={(tabId) => {
        if (tabId === 'tok') {
          return <LazyTokenizerMoeCalc />;
        }
        return <LazyLlmEvolutionTimeline />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t >= EP02_SCENES.S2A_START && t < EP02_SCENES.S2A_END) {
          const active = appleMode ?? (t < BM['p2-apple-phone'].start ? 'fruit' : 'phone');
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">切换语境：</span>
              <button
                type="button"
                onClick={() => {
                  setAppleMode('fruit');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold transition cursor-pointer ${
                  active === 'fruit' ? 'bg-emerald-700 text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.09]'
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
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold transition cursor-pointer ${
                  active === 'phone' ? 'bg-blue-700 text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.09]'
                }`}
              >
                买了一台【苹果】📱
              </button>
            </div>
          );
        }
        if (t >= EP02_SCENES.S3B_START && t < EP02_SCENES.S3B_END) {
          const active = tempMode ?? (t < BM['p3-temp-demo'].start ? '0.0' : '1.2');
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">调节 Temperature：</span>
              {(['0.0', '0.7', '1.2'] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setTempMode(val);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold transition cursor-pointer ${
                    active === val ? 'bg-stone-900 text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.09]'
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
        const activeApple = appleMode ?? (t < BM['p2-apple-phone'].start ? 'fruit' : 'phone');
        const activeTemp = tempMode ?? (t < BM['p3-temp-demo'].start ? '0.0' : '1.2');

        return (
          <div className="relative h-full w-full">
            <Ep02Act1 t={t} onSeek={helpers.seek} />
            <Ep02Act2 t={t} activeApple={activeApple} onSeek={helpers.seek} />
            <Ep02Act3 t={t} activeTemp={activeTemp} onSeek={helpers.seek} />
            <Ep02Act4 t={t} onSeek={helpers.seek} />
            <span className="hidden" data-ov={ov.toFixed(2)} />
          </div>
        );
      }}
    />
  );
}
