import { useState } from 'react';
import {
  LazyBlindTestArena,
  LazyEcosystemRadar,
  LazyEffortQuantStage,
  LazyTokenizerMoeCalc,
} from '../lazyLabs.tsx';
import { BLIND_Q4_METRICS } from '../../data/derivedMetrics.ts';
import { EP03_SCRIPT } from '../../data/scripts/ep03.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  Ep03Act1,
  Ep03Act2,
  Ep03Act3,
  Ep03Act4,
  type Act2QuestionTab,
  type Act3Mode,
} from './Ep03Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCaption,
  type CanvasCheckpoint,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';

export const EP03_DURATION = EP03_SCRIPT.duration;

const BM = EP03_SCRIPT.beatMap;
const AM = EP03_SCRIPT.actMap;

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

export interface Ep03InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: () => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
  onCloseModal?: () => void;
}

export function Ep03InteractiveCanvas({
  initialTimeSec = 0,
  initialPaused = false,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
  onCloseModal,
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
      onCloseModal={onCloseModal}
      onModalTabOpen={(tabId) => {
        if (tabId === 'tok') {
          markLabExplored('tokenizer-moe');
        } else if (tabId === 'ecosystem') {
          markLabExplored('ai-ecosystem');
        } else if (tabId === 'blind') {
          markLabExplored('blind-test');
        }
      }}
      renderModalTab={(tabId) => {
        if (tabId === 'tok') {
          return <LazyTokenizerMoeCalc initialTab="tokenizer" autoStartRace />;
        }
        if (tabId === 'effort') {
          return <LazyEffortQuantStage initialEffort="high" initialMaxTokens={350} />;
        }
        if (tabId === 'ecosystem') {
          return <LazyEcosystemRadar />;
        }
        return <LazyBlindTestArena initialQuestionIdx={0} wideStage />;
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
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)] px-2.5 py-1">
              <span className="px-1.5 text-[11.5px] font-medium text-stone-500">切换题目：</span>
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
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    active === item.id
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.09]'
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
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)] px-2.5 py-1">
              <span className="px-1.5 text-[11.5px] font-medium text-stone-500">切换场景：</span>
              <button
                type="button"
                onClick={() => {
                  setAct3Mode('effort');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  active === 'effort'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.09]'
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
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  active === 'trunc'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.09]'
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

        const act3Scene: 'effort' | 'trunc' =
          act3Mode !== 'auto' ? act3Mode : t < BM['e3-trunc-setup'].start ? 'effort' : 'trunc';

        const handleSeekPhase = (sec: number) => {
          clearOverrides();
          helpers.seek(sec);
        };

        return (
          <div className="relative h-full w-full">
            <Ep03Act1 t={t} onSeekPhase={handleSeekPhase} />
            <Ep03Act2 t={t} activeQ={activeQ} onOpenModal={helpers.openModal} />
            <Ep03Act3
              t={t}
              act3Scene={act3Scene}
              forceTrunc={act3Mode === 'trunc'}
              onOpenModal={helpers.openModal}
            />
            <Ep03Act4 t={t} onSeekPhase={handleSeekPhase} onNextChapter={onNextChapter} />
          </div>
        );
      }}
    />
  );
}
