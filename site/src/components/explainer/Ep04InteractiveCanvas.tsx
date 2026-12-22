import { FileCode2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CACHE_HIT_METRICS, CONTEXT_NOISE_METRICS } from '../../data/derivedMetrics.ts';
import { EP04_SCRIPT } from '../../data/scripts/ep04.ts';
import { markLabExplored } from '../../lib/progress.ts';
import { LazyApiMetricsComparator, LazyCostSimulator } from '../lazyLabs.tsx';
import {
  Act1StatelessCanvas,
  Act2NoiseCanvas,
  Act3PrefixCacheCanvas,
  Act4GoodContextCanvas,
  Act4SummaryCanvas,
} from './Ep04Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCaption,
  type CanvasCheckpoint,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { clamp } from './motion.ts';

export const EP04_DURATION = EP04_SCRIPT.duration;

const EP04_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep02-noise-multiplier',
    at: EP04_SCRIPT.beatMap['act2-noisy-verdict'].start,
    eyebrow: '停顿猜一猜 · 实验 02 预测',
    question: '混入 90 条无关警告和 3 轮失败历史后，你猜模型的思考 Token 会涨到原来的几倍？',
    options: [
      { id: 'A', label: 'A. 几乎不变（最多 1.5 倍）', feedback: '其实 Softmax 注意力是 100% 共享池，无关警告会迫使模型不断核对并反驳旧错误。' },
      { id: 'B', label: 'B. 大约 2～3 倍', feedback: '比想象中更夸张：模型不仅变慢，还花掉大量思考 Token 去排除误导历史。' },
      { id: 'C', label: 'C. 暴涨 7 倍以上', isExpected: true, feedback: `猜得很准！实测思考 Token 从 ${CONTEXT_NOISE_METRICS.clean.reasoningTokens} 直接飙升到 ${CONTEXT_NOISE_METRICS.noisy.reasoningTokens.toLocaleString()}（${CONTEXT_NOISE_METRICS.reasoningRatio} 倍），而且思考 Token 按高价输出计费。` },
    ],
  },
];

const EP04_MODAL_TABS: CanvasModalTab[] = [
  { id: 'cost', label: '多轮账单模拟器' },
  { id: 'noise', label: 'Clean/Noisy 完整原文' },
  { id: 'cache', label: 'Cache 原始对照' },
];

function getInitialTime(initialLabTabId?: string, initialTimeSec = 0): number {
  const { beatMap } = EP04_SCRIPT;
  if (initialLabTabId === 'noise') return beatMap['act2-clean-run'].start;
  if (initialLabTabId === 'cache') return beatMap['act3-scheme-b-scan'].start;
  if (initialLabTabId === 'cost') return beatMap['act1-turn-1'].start;
  return clamp(initialTimeSec, 0, EP04_DURATION);
}

function resolveEp04TimelineState(
  t: number,
  manualTurn: number | null,
  manualNoise: 'clean' | 'noisy' | null,
  manualScheme: 'B' | 'A' | null,
  manual20Mode: 'stable' | 'once' | 'dynamic' | null,
) {
  const { beatMap } = EP04_SCRIPT;
  const autoTurn =
    t < beatMap['act1-turn-2'].start
      ? 1
      : t < beatMap['act1-turn-3'].start
        ? 2
        : t < beatMap['act1-turn-5'].start
          ? 3
          : t < beatMap['act1-turn-10'].start
            ? 5
            : 10;
  const activeTurn = manualTurn ?? autoTurn;
  const activeNoiseGroup =
    manualNoise ?? (t >= beatMap['act2-noisy-run'].start ? 'noisy' : 'clean');
  const activeScheme =
    manualScheme ?? (t >= beatMap['act3-scheme-a-diff'].start ? 'A' : 'B');
  const active20Mode =
    manual20Mode ??
    (t < beatMap['act3-20-draw'].start
      ? 'stable'
      : t < beatMap['act3-20-verdict'].start
        ? 'once'
        : 'dynamic');
  return { activeTurn, activeNoiseGroup, activeScheme, active20Mode };
}

export interface Ep04InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug?: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
  onCloseModal?: () => void;
}

export function Ep04InteractiveCanvas({
  initialTimeSec = 0,
  initialPaused = false,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
  onCloseModal,
}: Ep04InteractiveCanvasProps) {
  const [manualTurn, setManualTurn] = useState<number | null>(null);
  const [tier, setTier] = useState<'flash' | 'frontier'>('flash');
  const [manualNoise, setManualNoise] = useState<'clean' | 'noisy' | null>(null);
  const [manualScheme, setManualScheme] = useState<'B' | 'A' | null>(null);
  const [manual20Mode, setManual20Mode] = useState<'stable' | 'once' | 'dynamic' | null>(null);
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    manualTurn !== null ||
    manualNoise !== null ||
    manualScheme !== null ||
    manual20Mode !== null;

  const clearOverrides = () => {
    setManualTurn(null);
    setManualNoise(null);
    setManualScheme(null);
    setManual20Mode(null);
  };

  useEffect(() => {
    clearOverrides();
  }, [initialTimeSec, initialPaused, initialLabTabId]);

  const resolvedInitialTime = getInitialTime(initialLabTabId, initialTimeSec);

  const getCaptionEp04 = (t: number): CanvasCaption => {
    if (!hasOverride) {
      return EP04_SCRIPT.getCaption(t);
    }

    const { actMap, beatMap } = EP04_SCRIPT;

    // Act 1 manual turn override
    if (t < actMap['resend'].end && manualTurn !== null) {
      const mappedT =
        manualTurn <= 1
          ? beatMap['act1-turn-1'].start
          : manualTurn === 2
            ? beatMap['act1-turn-2'].start
            : manualTurn === 3
              ? beatMap['act1-turn-3'].start
              : manualTurn < 10
                ? beatMap['act1-turn-5'].start
                : beatMap['act1-turn-10'].start;
      return EP04_SCRIPT.getCaption(mappedT + 0.1);
    }

    // Act 2 manual noise group override
    if (t >= actMap['noise'].start && t < actMap['noise'].end && manualNoise !== null) {
      const mappedT =
        manualNoise === 'clean'
          ? beatMap['act2-clean-verdict'].start
          : beatMap['act2-noisy-verdict'].start;
      return EP04_SCRIPT.getCaption(mappedT + 0.1);
    }

    // Act 3 manual overrides
    if (t >= actMap['cache'].start && t < actMap['cache'].end) {
      if (manual20Mode !== null) {
        const mappedT =
          manual20Mode === 'stable'
            ? beatMap['act3-20-setup'].start
            : manual20Mode === 'once'
              ? beatMap['act3-20-draw'].start
              : beatMap['act3-20-verdict'].start;
        return EP04_SCRIPT.getCaption(mappedT + 0.1);
      }
      if (manualScheme !== null) {
        const mappedT =
          manualScheme === 'B'
            ? beatMap['act3-scheme-b-hit'].start
            : beatMap['act3-scheme-a-miss'].start;
        return EP04_SCRIPT.getCaption(mappedT + 0.1);
      }
    }

    return EP04_SCRIPT.getCaption(t);
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 04"
      chapterTitle="上下文的真相：重发账本、噪声稀释与前缀缓存"
      chapterSlug="04-context-cache"
      duration={EP04_SCRIPT.duration}
      acts={EP04_SCRIPT.acts}
      beats={EP04_SCRIPT.beats}
      checkpoints={EP04_CHECKPOINTS}
      stageLabCta={(t) => {
        const { beatMap, actMap } = EP04_SCRIPT;
        if (t >= beatMap['act1-turn-10'].start && t < actMap['resend'].end) {
          return { label: '拖滑块换算旗舰模型账单 →', tabId: 'cost' };
        }
        if (t >= beatMap['act2-noisy-verdict'].start && t < actMap['noise'].end) {
          return { label: '查看干净 vs 含噪原始 API 响应 →', tabId: 'noise' };
        }
        if (t >= beatMap['act3-20-verdict'].start && t < actMap['cache'].end) {
          return { label: `对比 ${CACHE_HIT_METRICS.b2.hitRatePct}% vs 0% 完整缓存报文 →`, tabId: 'cache' };
        }
        return null;
      }}
      initialTimeSec={resolvedInitialTime}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      fullBleedStage={true}
      getCaption={getCaptionEp04}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 04 · 原始实录数据、参数模拟器与自测"
      modalSubtitle="画布中所有数值均源自以下真实记录 JSON 与无状态等差计费模型"
      modalTabs={EP04_MODAL_TABS}
      onMarkChapterRead={() => onMarkChapterRead('04-context-cache')}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 05 →"
      onOpenHandbook={onOpenHandbook}
      onCloseModal={onCloseModal}
      onModalTabOpen={(tabId) => {
        if (tabId === 'cost') {
          markLabExplored('snowball-bill');
        } else if (tabId === 'noise' || tabId === 'cache') {
          markLabExplored('attention-cache');
        }
      }}
      renderModalTab={(tabId) => {
        if (tabId === 'cost') {
          return <LazyCostSimulator initialBreakPrefixTurn5={true} initialPresetId="agent" />;
        }
        if (tabId === 'noise') {
          return <LazyApiMetricsComparator mode="noise" />;
        }
        return <LazyApiMetricsComparator mode="cache" />;
      }}
      renderControls={(t, _overrideProg, helpers) => {
        const { actMap, beatMap } = EP04_SCRIPT;
        const { activeTurn, activeNoiseGroup, activeScheme, active20Mode } =
          resolveEp04TimelineState(t, manualTurn, manualNoise, manualScheme, manual20Mode);

        if (
          t < actMap['resend'].end &&
          (manualTurn !== null || t >= beatMap['act1-turn-1'].start)
        ) {
          return (
            <div className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full bg-[#FAF9F6]/92 px-3.5 py-1 text-[11.5px] font-bold ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-stone-500">手动调节变量：</span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    markLabExplored('snowball-bill');
                    helpers.pause();
                    setManualTurn(clamp(activeTurn - 1, 1, 10));
                    setOverrideTrigger((n) => n + 1);
                  }}
                  className="rounded-full bg-stone-900/[0.05] px-2.5 py-1 text-[11.5px] text-slate-700 transition-colors hover:bg-stone-900/[0.1] cursor-pointer"
                >
                  −1 轮
                </button>
                <span className="w-16 text-center font-mono font-extrabold text-slate-900">
                  Turn {activeTurn}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    markLabExplored('snowball-bill');
                    helpers.pause();
                    setManualTurn(clamp(activeTurn + 1, 1, 10));
                    setOverrideTrigger((n) => n + 1);
                  }}
                  className="rounded-full bg-blue-50 px-2.5 py-1 text-[11.5px] text-blue-700 ring-1 ring-blue-300/70 transition-colors hover:bg-blue-100 cursor-pointer"
                >
                  +1 轮
                </button>
              </div>
              <span className="h-3.5 w-px bg-stone-900/[0.1]" />
              <div className="inline-flex rounded-full bg-stone-900/[0.06] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    markLabExplored('snowball-bill');
                    setTier('flash');
                  }}
                  className={`rounded-full px-2.5 py-0.5 transition cursor-pointer ${
                    tier === 'flash' ? 'bg-white text-slate-900 shadow-2xs' : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  DeepSeek ($0.27/$1.10)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markLabExplored('snowball-bill');
                    setTier('frontier');
                  }}
                  className={`rounded-full px-2.5 py-0.5 transition cursor-pointer ${
                    tier === 'frontier' ? 'bg-white text-slate-900 shadow-2xs' : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  旗舰尺度 ($3/$15)
                </button>
              </div>
            </div>
          );
        }

        if (
          t >= actMap['noise'].start &&
          t < actMap['noise'].end &&
          (manualNoise !== null || t >= beatMap['act2-clean-run'].start)
        ) {
          const isNoisy = activeNoiseGroup === 'noisy';
          return (
            <div className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FAF9F6]/92 px-3.5 py-1 text-[11.5px] font-bold ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-stone-500">切换对照组：</span>
              <button
                type="button"
                onClick={() => {
                  markLabExplored('attention-cache');
                  helpers.pause();
                  setManualNoise('clean');
                  setOverrideTrigger((n) => n + 1);
                }}
                className={`rounded-full px-3 py-1 text-[11.5px] transition cursor-pointer ${
                  !isNoisy
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-900/[0.05] text-slate-700 hover:bg-stone-900/[0.1]'
                }`}
              >
                Clean 干净对照
              </button>
              <button
                type="button"
                onClick={() => {
                  markLabExplored('attention-cache');
                  helpers.pause();
                  setManualNoise('noisy');
                  setOverrideTrigger((n) => n + 1);
                }}
                className={`rounded-full px-3 py-1 text-[11.5px] transition cursor-pointer ${
                  isNoisy
                    ? 'bg-rose-600 text-white'
                    : 'bg-stone-900/[0.05] text-slate-700 hover:bg-stone-900/[0.1]'
                }`}
              >
                Noisy 混入 90 条日志
              </button>
              <span className="mx-0.5 h-3.5 w-px bg-stone-900/[0.1]" />
              <button
                type="button"
                onClick={() => helpers.openModal('noise')}
                className="inline-flex items-center gap-1 rounded-full bg-stone-900/[0.05] px-2.5 py-1 text-[11.5px] text-slate-700 transition-colors hover:bg-stone-900/[0.1] hover:text-blue-700 cursor-pointer"
              >
                <FileCode2 className="h-3 w-3" />
                完整原文
              </button>
            </div>
          );
        }

        if (t >= actMap['cache'].start && t < actMap['cache'].end) {
          if (
            manual20Mode === null &&
            (manualScheme !== null ||
              (t >= beatMap['act3-scheme-b-scan'].start && t < beatMap['act3-20-setup'].start))
          ) {
            const isB = activeScheme === 'B';
            return (
              <div className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FAF9F6]/92 px-3.5 py-1 text-[11.5px] font-bold ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
                <span className="text-stone-500">切换第 1 行位置：</span>
                <button
                  type="button"
                  onClick={() => {
                    markLabExplored('attention-cache');
                    helpers.pause();
                    setManualScheme('B');
                    setOverrideTrigger((n) => n + 1);
                  }}
                  className={`rounded-full px-3 py-1 text-[11.5px] transition cursor-pointer ${
                    isB
                      ? 'bg-emerald-600 text-white'
                      : 'bg-stone-900/[0.05] text-slate-700 hover:bg-stone-900/[0.1]'
                  }`}
                >
                  方案 B：静态前置
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markLabExplored('attention-cache');
                    helpers.pause();
                    setManualScheme('A');
                    setOverrideTrigger((n) => n + 1);
                  }}
                  className={`rounded-full px-3 py-1 text-[11.5px] transition cursor-pointer ${
                    !isB
                      ? 'bg-rose-600 text-white'
                      : 'bg-stone-900/[0.05] text-slate-700 hover:bg-stone-900/[0.1]'
                  }`}
                >
                  方案 A：头部加时间戳
                </button>
              </div>
            );
          }

          if (
            manualScheme === null &&
            (manual20Mode !== null || t >= beatMap['act3-20-setup'].start)
          ) {
            return (
              <div className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FAF9F6]/92 px-3.5 py-1 text-[11.5px] font-bold ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
                <span className="text-stone-500">高亮曲线：</span>
                {(
                  [
                    ['stable', '全程静态不变'],
                    ['once', '仅第 5 轮改一次'],
                    ['dynamic', '第 5 轮起每轮重排'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      markLabExplored('attention-cache');
                      helpers.pause();
                      setManual20Mode(m);
                      setOverrideTrigger((n) => n + 1);
                    }}
                    className={`rounded-full px-3 py-1 text-[11.5px] transition cursor-pointer ${
                      active20Mode === m
                        ? 'bg-slate-900 text-white'
                        : 'bg-stone-900/[0.05] text-slate-700 hover:bg-stone-900/[0.1]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            );
          }
        }

        return null;
      }}
      renderStage={(t, overrideProg, helpers) => {
        const { activeTurn, activeNoiseGroup, activeScheme, active20Mode } =
          resolveEp04TimelineState(t, manualTurn, manualNoise, manualScheme, manual20Mode);

        return (
          <>
            <Act1StatelessCanvas
              t={t}
              activeTurn={activeTurn}
              tier={tier}
              manualTurn={manualTurn}
              overrideProg={overrideProg}
            />

            <Act2NoiseCanvas
              t={t}
              group={activeNoiseGroup}
              manualNoise={manualNoise}
              overrideProg={overrideProg}
            />

            <Act3PrefixCacheCanvas
              t={t}
              scheme={activeScheme}
              manualScheme={manualScheme}
              simMode={active20Mode}
              manual20Mode={manual20Mode}
              overrideProg={overrideProg}
            />

            <Act4GoodContextCanvas t={t} />

            <Act4SummaryCanvas
              t={t}
              onOpenQuiz={() => helpers.openModal('quiz')}
              onReplay={() => {
                clearOverrides();
                helpers.seek(0);
                helpers.play();
              }}
              onNext={() => {
                onMarkChapterRead('04-context-cache');
                onNextChapter();
              }}
            />
          </>
        );
      }}
    />
  );
}
