import { useEffect, useState } from 'react';
import { markLabExplored } from '../../lib/progress.ts';
import { ApiMetricsComparator } from '../ApiMetricsComparator.tsx';
import { CostSimulator } from '../CostSimulator.tsx';
import {
  Act1StatelessCanvas,
  Act2NoiseCanvas,
  Act3PrefixCacheCanvas,
  Act4SummaryCanvas,
} from './Ep02Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasCaption,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { clamp } from './motion.ts';

export const EP02_CANVAS_DURATION = 78.0;

const EP02_ACTS: CanvasAct[] = [
  { id: 'resend', start: 0, end: 25.0, label: '01 多轮重发', badge: '实验 01', modalTabId: 'cost' },
  { id: 'noise', start: 25.0, end: 50.0, label: '02 噪声与推理', badge: '实验 02', modalTabId: 'noise' },
  { id: 'cache', start: 50.0, end: 72.0, label: '03 前缀缓存', badge: '实验 03', modalTabId: 'cache' },
  { id: 'summary', start: 72.0, end: 78.0, label: '04 小结', badge: '小结', modalTabId: 'quiz' },
];

const EP02_MODAL_TABS: CanvasModalTab[] = [
  { id: 'cost', label: '多轮账单模拟器' },
  { id: 'noise', label: 'Clean/Noisy 完整原文' },
  { id: 'cache', label: 'Cache 原始对照' },
];

function getInitialTime(initialLabTabId?: string, initialTimeSec = 0): number {
  if (initialLabTabId === 'noise') return 28.5;
  if (initialLabTabId === 'cache') return 53.2;
  if (initialLabTabId === 'cost') return 3.5;
  return clamp(initialTimeSec, 0, EP02_CANVAS_DURATION);
}

export interface Ep02InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug?: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
}

export function Ep02InteractiveCanvas({
  initialTimeSec = 0,
  initialPaused = false,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep02InteractiveCanvasProps) {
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

  const getCaptionEp02 = (t: number): CanvasCaption => {
    const autoTurn =
      t < 6.2 ? 1 : t < 9.4 ? 2 : t < 13.0 ? 3 : t < 18.0 ? 5 : 10;
    const activeTurn = manualTurn ?? autoTurn;
    const activeNoiseGroup = manualNoise ?? (t >= 36.5 ? 'noisy' : 'clean');
    const activeScheme = manualScheme ?? (t >= 58.2 ? 'A' : 'B');

    if (t < 3.0) {
      return {
        main: '同样用大语言模型 API，为什么对话轮次越多，每次请求就越贵？',
        tag: '实验 1 · 无状态请求',
      };
    }
    if (t < 25.0) {
      const cum = activeTurn * 5000 + ((activeTurn * (activeTurn - 1)) / 2) * 1500;
      return {
        main: `HTTP 接口不保存历史状态；第 ${activeTurn} 轮发出时，前 ${Math.max(0, activeTurn - 1)} 轮内容必须重新发送（累计输入 ${(cum / 1000).toFixed(1)}k tokens）。`,
        tag: `Turn ${activeTurn} / 10`,
      };
    }
    if (t < 28.0) {
      return {
        main: '除了重发账单，把大量无关构建日志一起塞进输入里，会如何改变模型的思考过程？',
        tag: '实验 2 · 控制变量对照',
      };
    }
    if (t < 50.0) {
      return activeNoiseGroup === 'clean'
        ? {
            main: 'Clean 组只发 2 个核心文件和 3 行报错（443 tokens），模型仅用 179 个思考 Token、3.27 秒直接定位根因。',
            tag: 'Clean 组 · 179t 思考',
          }
        : {
            main: '混入 90 条无关日志后，模型不得不在回答里逐条排除干扰，思考 Token 从 179 升至 1,280（7.1 倍）。',
            tag: 'Noisy 组 · 1,280t 思考 (7.1×)',
          };
    }
    if (t < 52.8) {
      return {
        main: '既然前面的系统指令与长文档每轮都在重发，怎样让服务端直接复用前面的计算结果？',
        tag: '实验 3 · 前缀匹配规则',
      };
    }
    if (t < 64.5) {
      return activeScheme === 'B'
        ? {
            main: '方案 B 将静态文档放在最前面：Run 2 从第 1 行起严格一致，8,960 tokens 命中缓存打 1 折（$0.000367）。',
            tag: '97.9% 命中 · $0.000367',
          }
        : {
            main: '方案 A 只把第 1 行改成动态时间戳，前缀比对在第 1 行断开，后面一字未改的 9,168 tokens 全部按原价重算（7.05 倍）。',
            tag: '0.0% 命中 · $0.002588',
          };
    }
    if (t < 72.0) {
      return {
        main: '第 5 轮只改一次前缀，第 6 轮还会重新命中；但如果从第 5 轮起每轮头部都在变，后续 16 轮会持续无法命中缓存。',
        tag: '20 轮对照推演',
      };
    }
    return null;
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 02"
      chapterTitle="上下文：重发、噪声与前缀缓存"
      chapterSlug="02-context-cache"
      duration={EP02_CANVAS_DURATION}
      acts={EP02_ACTS}
      initialTimeSec={resolvedInitialTime}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      fullBleedStage={true}
      getCaption={getCaptionEp02}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 02 · 原始实录数据、参数模拟器与自测"
      modalSubtitle="画布中所有数值均源自以下真实记录 JSON 与无状态等差计费模型"
      modalTabs={EP02_MODAL_TABS}
      onMarkChapterRead={() => onMarkChapterRead('02-context-cache')}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 03 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'cost') {
          markLabExplored('snowball-bill');
          return <CostSimulator initialBreakPrefixTurn5={true} initialPresetId="agent" />;
        }
        if (tabId === 'noise') {
          markLabExplored('attention-cache');
          return <ApiMetricsComparator mode="noise" />;
        }
        markLabExplored('attention-cache');
        return <ApiMetricsComparator mode="cache" />;
      }}
      renderStage={(t, overrideProg, helpers) => {
        const autoTurn =
          t < 6.2 ? 1 : t < 9.4 ? 2 : t < 13.0 ? 3 : t < 18.0 ? 5 : 10;
        const activeTurn = manualTurn ?? autoTurn;
        const activeNoiseGroup = manualNoise ?? (t >= 36.5 ? 'noisy' : 'clean');
        const activeScheme = manualScheme ?? (t >= 58.2 ? 'A' : 'B');
        const active20Mode =
          manual20Mode ?? (t < 67.2 ? 'stable' : t < 69.5 ? 'once' : 'dynamic');

        return (
          <>
            <Act1StatelessCanvas
              t={t}
              activeTurn={activeTurn}
              tier={tier}
              manualTurn={manualTurn}
              overrideProg={overrideProg}
              onChangeTurn={(nextTurn) => {
                markLabExplored('snowball-bill');
                helpers.pause();
                setManualTurn(clamp(nextTurn, 1, 10));
                setOverrideTrigger((n) => n + 1);
              }}
              onChangeTier={(nextTier) => {
                markLabExplored('snowball-bill');
                setTier(nextTier);
              }}
            />

            <Act2NoiseCanvas
              t={t}
              group={activeNoiseGroup}
              manualNoise={manualNoise}
              overrideProg={overrideProg}
              onSelectGroup={(g) => {
                markLabExplored('attention-cache');
                helpers.pause();
                setManualNoise(g);
                setOverrideTrigger((n) => n + 1);
              }}
              onOpenRaw={() => helpers.openModal('noise')}
            />

            <Act3PrefixCacheCanvas
              t={t}
              scheme={activeScheme}
              manualScheme={manualScheme}
              simMode={active20Mode}
              manual20Mode={manual20Mode}
              overrideProg={overrideProg}
              onSelectScheme={(s) => {
                markLabExplored('attention-cache');
                helpers.pause();
                setManualScheme(s);
                setOverrideTrigger((n) => n + 1);
              }}
              onSelectSimMode={(m) => {
                markLabExplored('attention-cache');
                helpers.pause();
                setManual20Mode(m);
                setOverrideTrigger((n) => n + 1);
              }}
            />

            <Act4SummaryCanvas
              t={t}
              onOpenQuiz={() => helpers.openModal('quiz')}
              onReplay={() => {
                clearOverrides();
                helpers.seek(0);
                helpers.play();
              }}
              onNext={() => {
                onMarkChapterRead('02-context-cache');
                onNextChapter();
              }}
            />
          </>
        );
      }}
    />
  );
}
