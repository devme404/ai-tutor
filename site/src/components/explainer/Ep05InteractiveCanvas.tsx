import { useState } from 'react';
import {
  LazyApiMetricsComparator,
  LazyToolLadderInteractive,
  LazyTraceViewer,
} from '../lazyLabs.tsx';
import { MINI_AGENT_METRICS } from '../../data/derivedMetrics.ts';
import { EP05_SCRIPT } from '../../data/scripts/ep05.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  Ep05Act1,
  Ep05Act2,
  Ep05Act3,
  Ep05Act4,
  Ep05Act5,
} from './Ep05Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCheckpoint,
  type CanvasModalTab,
  type CanvasStageLabCta,
} from './InteractiveCanvasShell.tsx';

export const EP05_DURATION = EP05_SCRIPT.duration;

const EP05_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep03-guardrail-cost',
    at: EP05_SCRIPT.beatMap['act1-verdict'].start,
    eyebrow: '停顿猜一猜 · 实验 01 预测',
    question: '无护栏组只跑了 4 轮，加 10 行护栏组反而多探索跑了 7 轮——你猜哪边总花销更少？',
    options: [
      { id: 'A', label: 'A. 4 轮的无护栏组更省', feedback: '直觉容易被轮次骗到！无护栏组每轮都把 200 行废日志重新发给模型，雪球很快滚爆。' },
      { id: 'B', label: 'B. 加护栏组反而省一半以上', isExpected: true, feedback: `猜对了！每步只带关键报错堆栈，总 Token 从 ${MINI_AGENT_METRICS.broken.totalTokens.toLocaleString()} 降到 ${MINI_AGENT_METRICS.safe.totalTokens.toLocaleString()}（省 ${MINI_AGENT_METRICS.savedTokensPct}%）。` },
    ],
  },
];

function getEp05StageLabCta(t: number): CanvasStageLabCta | null {
  const { beatMap, actMap } = EP05_SCRIPT;
  if (t >= beatMap['act1-verdict'].start && t < actMap['mini-guard'].end) {
    return { label: '查看极简 Agent 截断前后完整轨迹 →', tabId: 'mini' };
  }
  if (t >= beatMap['act2-verdict'].start && t < beatMap['act2-diff'].start) {
    return { label: '对比 Pi vs OpenCode 实测轨迹 →', tabId: 'harness' };
  }
  if (t >= beatMap['act4-popup'].start && t <= actMap['security-cu'].end) {
    return { label: '逐帧回放 6 张桌面代理实拍 →', tabId: 'cu' };
  }
  return null;
}

const EP05_MODAL_TABS: CanvasModalTab[] = [
  { id: 'mini', label: '极简 Agent 护栏对比' },
  { id: 'harness', label: 'OpenCode vs Pi 实录' },
  { id: 'ladder', label: 'L1-L4 工具阶梯实验室' },
  { id: 'search', label: 'Node v26 Web Search 对照' },
  { id: 'cu', label: 'Computer Use 第 4 帧实录' },
];

const { beatMap: EP05_BM, actMap: EP05_AM } = EP05_SCRIPT;

export interface Ep05InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
  onCloseModal?: () => void;
}

export function Ep05InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
  onCloseModal,
}: Ep05InteractiveCanvasProps) {
  const [miniMode, setMiniMode] = useState<'auto' | 'broken' | 'safe'>('auto');
  const [harnessView, setHarnessView] = useState<'auto' | 'bill' | 'diff'>('auto');
  const [searchMode, setSearchMode] = useState<'auto' | 'none' | 'raw' | 'cropped'>('auto');
  const [cuView, setCuView] = useState<'auto' | 'frames13' | 'frame4' | 'boundary'>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    miniMode !== 'auto' ||
    harnessView !== 'auto' ||
    searchMode !== 'auto' ||
    cuView !== 'auto';

  const clearOverrides = () => {
    setMiniMode('auto');
    setHarnessView('auto');
    setSearchMode('auto');
    setCuView('auto');
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 05"
      chapterTitle="Agent 与 Harness：循环、MCP、工具与安全边界"
      chapterSlug="05-agent-harness"
      duration={EP05_DURATION}
      acts={EP05_SCRIPT.acts}
      beats={EP05_SCRIPT.beats}
      checkpoints={EP05_CHECKPOINTS}
      stageLabCta={getEp05StageLabCta}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={EP05_SCRIPT.getCaption}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 05 · Harness 护栏与工具实录实验室"
      modalSubtitle="查看 Mini-Agent 截断对比、OpenCode vs Pi 轨迹、Web Search 指标与 Computer Use 帧回放"
      modalTabs={EP05_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 06 →"
      onOpenHandbook={onOpenHandbook}
      onCloseModal={onCloseModal}
      onModalTabOpen={(tabId) => {
        if (tabId === 'mini' || tabId === 'harness') {
          markLabExplored('agent-loop');
        }
      }}
      renderModalTab={(tabId) => {
        if (tabId === 'mini') {
          return <LazyTraceViewer preset="mini-agent" initialDocIdx={1} initialVisibleSteps={3} />;
        }
        if (tabId === 'harness') {
          return <LazyTraceViewer preset="harness" initialDocIdx={0} initialVisibleSteps={19} />;
        }
        if (tabId === 'ladder') {
          return <LazyToolLadderInteractive />;
        }
        if (tabId === 'search') {
          return <LazyApiMetricsComparator mode="web-search" />;
        }
        return <LazyTraceViewer preset="computer-use" initialDocIdx={0} initialVisibleSteps={5} />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t < EP05_AM['mini-guard'].end) {
          const mode =
            miniMode === 'auto'
              ? t < EP05_BM['act1-broken'].start
                ? null
                : t < EP05_BM['act1-safe'].start
                  ? 'broken'
                  : 'safe'
              : miniMode;
          return (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">切换 Harness 变量：</span>
              <button
                type="button"
                onClick={() => {
                  setMiniMode('broken');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  mode === 'broken'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                对照组：无护栏裸跑
              </button>
              <button
                type="button"
                onClick={() => {
                  setMiniMode('safe');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  mode === 'safe'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                实验组：加 10 行截断护栏
              </button>
            </div>
          );
        }

        if (t < EP05_AM['harness-diff'].end) {
          const view =
            harnessView === 'auto'
              ? t < EP05_BM['act2-baseline'].start
                ? null
                : t < EP05_BM['act2-diff'].start
                  ? 'bill'
                  : 'diff'
              : harnessView;
          return (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">切换观察焦点：</span>
              <button
                type="button"
                onClick={() => {
                  setHarnessView('bill');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  view === 'bill'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                1. 开源 Harness 对照
              </button>
              <button
                type="button"
                onClick={() => {
                  setHarnessView('diff');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  view === 'diff'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                2. 局部 Diff vs 整写
              </button>
            </div>
          );
        }

        if (t < EP05_AM['ext-map'].end) {
          return null;
        }

        if (t < EP05_AM['tools-search'].end) {
          const mode =
            searchMode === 'auto'
              ? t < EP05_BM['act3-none'].start
                ? null
                : t < EP05_BM['act3-raw'].start
                  ? 'none'
                  : t < EP05_BM['act3-cropped'].start
                    ? 'raw'
                    : 'cropped'
              : searchMode;
          return (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">Node v26 检索实验：</span>
              <button
                type="button"
                onClick={() => {
                  setSearchMode('none');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  mode === 'none'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                无检索基线
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchMode('raw');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  mode === 'raw'
                    ? 'bg-amber-700 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                整页 HTML
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchMode('cropped');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  mode === 'cropped'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                裁剪去噪正文
              </button>
            </div>
          );
        }

        const view =
          cuView === 'auto'
            ? t < EP05_BM['act4-frames-1-3'].start
              ? null
              : t < EP05_BM['act4-popup'].start
                ? 'frames13'
                : t < EP05_BM['act4-redlines'].start
                  ? 'frame4'
                  : 'boundary'
            : cuView;
        return (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
            <span className="text-[11.5px] text-stone-500 px-1.5">风险边界演练：</span>
            <button
              type="button"
              onClick={() => {
                setCuView('frames13');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                view === 'frames13'
                  ? 'bg-sky-700 text-white'
                  : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
              }`}
            >
              前期正常推进
            </button>
            <button
              type="button"
              onClick={() => {
                setCuView('frame4');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                view === 'frame4'
                  ? 'bg-rose-700 text-white'
                  : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
              }`}
            >
              第 4 帧突发弹窗
            </button>
            <button
              type="button"
              onClick={() => {
                setCuView('boundary');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                view === 'boundary'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
              }`}
            >
              安全红线清单
            </button>
          </div>
        );
      }}
      renderStage={(t, overrideProg, helpers) => (
        <div className="relative h-full w-full">
          <Ep05Act1
            t={t}
            overrideProg={overrideProg}
            miniMode={miniMode}
            onResetMiniMode={() => setMiniMode('auto')}
            onSeek={helpers.seek}
            onOpenModal={helpers.openModal}
          />
          <Ep05Act2
            t={t}
            harnessView={harnessView}
            onResetHarnessView={() => setHarnessView('auto')}
            onSeek={helpers.seek}
            onOpenModal={helpers.openModal}
          />
          <Ep05Act3 t={t} onOpenModal={helpers.openModal} />
          <Ep05Act4
            t={t}
            searchMode={searchMode}
            onResetSearchMode={() => setSearchMode('auto')}
            onSeek={helpers.seek}
            onOpenModal={helpers.openModal}
          />
          <Ep05Act5
            t={t}
            overrideProg={overrideProg}
            cuView={cuView}
            onResetCuView={() => setCuView('auto')}
            onSeek={helpers.seek}
            onOpenModal={helpers.openModal}
            onMarkChapterRead={onMarkChapterRead}
            onNextChapter={onNextChapter}
          />
        </div>
      )}
    />
  );
}
