import { useState } from 'react';
import {
  LazyCodeVisualEmbed,
  LazyTokenizerMoeCalc,
  LazyTraceViewer,
  LazyVisionEvalBoard,
} from '../lazyLabs.tsx';
import { markLabExplored } from '../../lib/progress.ts';
import { EP07_SCRIPT } from '../../data/scripts/ep07.ts';
import {
  Ep07CodeVisualAct,
  Ep07LocalDeployAct,
  Ep07SummaryAct,
  Ep07VisionEvalAct,
  Ep07WorkflowAct,
  type Ep07Act1Phase,
  type Ep07Act2ControlMode,
  type Ep07Act3Phase,
} from './Ep07Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCheckpoint,
  type CanvasModalTab,
  type CanvasStageLabCta,
} from './InteractiveCanvasShell.tsx';

export const EP07_DURATION = EP07_SCRIPT.duration;

const BM = EP07_SCRIPT.beatMap;
const AM = EP07_SCRIPT.actMap;

const EP07_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep04-v1-score',
    at: EP07_SCRIPT.beatMap['act1-v1'].start,
    eyebrow: '停顿猜一猜 · 实验 01 预测',
    question: 'v1 提示词已经列出了 5 个英文分类名称，你猜在严格 JSON.parse 验分下 15 张图能过几张？',
    options: [
      { id: 'A', label: 'A. 12～14 张差不多全过', feedback: '肉眼抽查容易这样以为，但下游程序只认纯 JSON 字符串，一个多余包裹就会整批报错。' },
      { id: 'B', label: 'B. 6～9 张对一半', feedback: '比想象中更惨：模型习惯贴心地套上 Markdown 代码块，严格解析直接拦下绝大多数输出。' },
      { id: 'C', label: 'C. 不到 3 张，几乎全挂', isExpected: true, feedback: '直觉太准了！v1 实测只有 2/15 过关，其余 13 张都因为多余的 ```json 包裹被硬判分直接打回。' },
    ],
  },
];

function getEp07StageLabCta(t: number): CanvasStageLabCta | null {
  if (t >= BM['act1-verdict'].start && t < AM['vision-eval'].end) {
    return { label: '打开 15 张截图完整 Eval 面板 →', tabId: 'vision' };
  }
  if (t >= BM['act3-round2'].start && t < AM['workflow'].end) {
    return { label: '查看 parseBudget 状态机全轨迹 →', tabId: 'workflow' };
  }
  if (t >= BM['act2-pattern'].start && t < AM['code-visual'].end) {
    return { label: '亲手拖动代码画布滑块体验 →', tabId: 'visual' };
  }
  if (t >= AM['local-deploy'].start && t < AM['local-deploy'].end) {
    return { label: '打开 KV Cache 显存与 MoE 计算器 →', tabId: 'moe' };
  }
  return null;
}

const EP07_MODAL_TABS: CanvasModalTab[] = [
  { id: 'moe', label: '本地部署 · KV 显存与 MoE 计算器' },
  { id: 'vision', label: '15 张图批量看图评测板' },
  { id: 'visual', label: 'Code Visual 交互嵌入' },
  { id: 'workflow', label: '确定性 Workflow 完整轨迹' },
];

export interface Ep07InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
  onCloseModal?: () => void;
}

export function Ep07InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
  onCloseModal,
}: Ep07InteractiveCanvasProps) {
  const [kvLevel, setKvLevel] = useState<'4k' | '32k' | '128k' | null>(null);
  const [act1Override, setAct1Override] = useState<'auto' | 'setup' | 'v1-run' | 'v2-run'>('auto');
  const [act2Override, setAct2Override] = useState<'auto' | Ep07Act2ControlMode>('auto');
  const [act3Override, setAct3Override] = useState<'auto' | Ep07Act3Phase>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    kvLevel !== null || act1Override !== 'auto' || act2Override !== 'auto' || act3Override !== 'auto';

  const clearOverrides = () => {
    setKvLevel(null);
    setAct1Override('auto');
    setAct2Override('auto');
    setAct3Override('auto');
  };

  const resolveEffectiveCaptionTime = (tRaw: number): number => {
    if (tRaw >= AM['local-deploy'].start && tRaw < AM['local-deploy'].end) return tRaw;
    if (tRaw >= AM['vision-eval'].start && tRaw < AM['vision-eval'].end && act1Override !== 'auto') {
      if (act1Override === 'setup') return BM['act1-setup'].start + 0.5;
      if (act1Override === 'v1-run') return BM['act1-v1'].start + 0.5;
      if (act1Override === 'v2-run') return BM['act1-v2'].start + 0.5;
      return BM['act1-verdict'].start + 0.5;
    }
    if (tRaw >= AM['code-visual'].start && tRaw < AM['code-visual'].end && act2Override !== 'auto') {
      return (act2Override === 'anti-pattern' ? BM['act2-anti'].start : BM['act2-pattern'].start) + 0.5;
    }
    if (tRaw >= AM['workflow'].start && tRaw < AM['workflow'].end && act3Override !== 'auto') {
      if (act3Override === 'setup') return BM['act3-setup'].start + 0.5;
      if (act3Override === 'round1-reject') return BM['act3-round1'].start + 0.5;
      return BM['act3-round2'].start + 0.5;
    }
    return tRaw;
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 07"
      chapterTitle="进阶拓展：本地部署、多模态 Eval 与 Workflow"
      chapterSlug="07-extensions"
      duration={EP07_DURATION}
      acts={EP07_SCRIPT.acts}
      beats={EP07_SCRIPT.beats}
      checkpoints={EP07_CHECKPOINTS}
      stageLabCta={getEp07StageLabCta}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={(t) => EP07_SCRIPT.getCaption(resolveEffectiveCaptionTime(t))}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 07 · 本地部署、视觉评测、代码画布与 Workflow 实验室"
      modalSubtitle="拖动 KV Cache 显存计算器，核对 15 图评测明细与 parseBudget 状态机轨迹"
      modalTabs={EP07_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="回到 EP 01 总览 →"
      onOpenHandbook={onOpenHandbook}
      onCloseModal={onCloseModal}
      onModalTabOpen={(tabId) => {
        if (tabId === 'moe') {
          markLabExplored('tokenizer-moe');
        } else if (tabId === 'vision') {
          markLabExplored('vision-eval');
        }
      }}
      renderModalTab={(tabId) => {
        if (tabId === 'moe') {
          return <LazyTokenizerMoeCalc initialTab="moe" initialPresetId="qwen-32b-q4" autoSlideOom />;
        }
        if (tabId === 'vision') {
          return <LazyVisionEvalBoard autoStartSweep={true} />;
        }
        if (tabId === 'visual') {
          return <LazyCodeVisualEmbed />;
        }
        return <LazyTraceViewer preset="workflow" initialDocIdx={0} initialVisibleSteps={4} />;
      }}
      renderControls={(tRaw, _ov, helpers) => {
        if (tRaw >= AM['local-deploy'].start && tRaw < AM['local-deploy'].end) {
          const kvBeatDur = BM['ld-kv-oom'].end - BM['ld-kv-oom'].start;
          const activeKv =
            kvLevel ??
            (tRaw < BM['ld-kv-oom'].start + kvBeatDur * 0.4
              ? '4k'
              : tRaw < BM['ld-kv-oom'].end - kvBeatDur * 0.2
                ? '32k'
                : '128k');
          return (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">24GB 显卡上下文：</span>
              {(
                [
                  { id: '4k', label: '4K（19.0G 安全）' },
                  { id: '32k', label: '32K（26.0G OOM）' },
                  { id: '128k', label: '128K（50.0G 爆卡）' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setKvLevel(item.id);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold transition-colors cursor-pointer ${
                    activeKv === item.id ? 'bg-stone-900 text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.1]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          );
        }
        if (tRaw >= AM['vision-eval'].start && tRaw < AM['vision-eval'].end) {
          const autoPhase: Ep07Act1Phase =
            tRaw < BM['act1-v1'].start
              ? 'setup'
              : tRaw < BM['act1-v2'].start
                ? 'v1-run'
                : tRaw < BM['act1-verdict'].start
                  ? 'v2-run'
                  : 'verdict';
          const phase = act1Override === 'auto' ? autoPhase : act1Override;
          const activeBtnId = phase === 'verdict' ? 'v2-run' : phase;
          return (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">切换实验阶段：</span>
              {(
                [
                  { id: 'setup', label: '查看实验准备', activeClass: 'bg-stone-900 text-white' },
                  { id: 'v1-run', label: '运行提示词 v1', activeClass: 'bg-rose-700 text-white' },
                  { id: 'v2-run', label: '运行提示词 v2', activeClass: 'bg-emerald-700 text-white' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAct1Override(item.id);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    activeBtnId === item.id
                      ? item.activeClass
                      : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          );
        }

        if (tRaw >= AM['code-visual'].start && tRaw < AM['code-visual'].end) {
          const autoMode: Ep07Act2ControlMode = tRaw < BM['act2-pattern'].start ? 'anti-pattern' : 'pattern';
          const mode = act2Override === 'auto' ? autoMode : act2Override;
          return (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">对比渲染模式：</span>
              <button
                type="button"
                onClick={() => {
                  setAct2Override('anti-pattern');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  mode === 'anti-pattern'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                方式 A：每次重写整页 HTML
              </button>
              <button
                type="button"
                onClick={() => {
                  setAct2Override('pattern');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  mode === 'pattern'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                }`}
              >
                方式 B：固定渲染代码 + JSON 数据
              </button>
            </div>
          );
        }

        if (tRaw >= AM['workflow'].start && tRaw < AM['workflow'].end) {
          const autoPhase: Ep07Act3Phase =
            tRaw < BM['act3-round1'].start
              ? 'setup'
              : tRaw < BM['act3-round2'].start
                ? 'round1-reject'
                : 'round2-pass';
          const phase = act3Override === 'auto' ? autoPhase : act3Override;
          return (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-500 px-1.5">查看状态机节点：</span>
              {(
                [
                  { id: 'setup', label: '1. 状态机骨架', activeClass: 'bg-stone-900 text-white' },
                  { id: 'round1-reject', label: '2. 首轮实现与质检', activeClass: 'bg-rose-700 text-white' },
                  { id: 'round2-pass', label: '3. 二轮重写验收', activeClass: 'bg-emerald-700 text-white' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAct3Override(item.id);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    phase === item.id
                      ? item.activeClass
                      : 'bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          );
        }

        return (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
            <button
              type="button"
              onClick={() => helpers.openModal('vision')}
              className="px-2.5 py-1 rounded-full bg-stone-900/[0.05] hover:bg-stone-900/[0.1] text-stone-800 text-[11.5px] font-semibold transition-colors cursor-pointer"
            >
              浏览 15 张图评测明细
            </button>
            <button
              type="button"
              onClick={() => helpers.openModal('quiz')}
              className="px-2.5 py-1 rounded-full bg-amber-100/90 hover:bg-amber-200 text-amber-900 text-[11.5px] font-semibold transition-colors cursor-pointer"
            >
              做本集 2 题自测
            </button>
          </div>
        );
      }}
      renderStage={(tRaw, overrideProg, helpers) => (
        <div className="relative h-full w-full">
          <Ep07LocalDeployAct tRaw={tRaw} kvLevel={kvLevel} onOpenModal={helpers.openModal} />
          <Ep07VisionEvalAct
            tRaw={tRaw}
            overrideProg={overrideProg}
            act1Override={act1Override}
            onClearOverrides={clearOverrides}
            onSeek={helpers.seek}
            onOpenModal={helpers.openModal}
          />
          <Ep07CodeVisualAct
            tRaw={tRaw}
            overrideProg={overrideProg}
            act2Override={act2Override}
            onClearOverrides={clearOverrides}
            onSeek={helpers.seek}
            onOpenModal={helpers.openModal}
          />
          <Ep07WorkflowAct
            tRaw={tRaw}
            overrideProg={overrideProg}
            act3Override={act3Override}
            onClearOverrides={clearOverrides}
            onSeek={helpers.seek}
            onOpenModal={helpers.openModal}
          />
          <Ep07SummaryAct
            tRaw={tRaw}
            onMarkChapterRead={onMarkChapterRead}
            onNextChapter={onNextChapter}
          />
        </div>
      )}
    />
  );
}
