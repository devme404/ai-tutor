import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  FileJson,
  GitBranch,
  Image as ImageIcon,
  Layers,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CodeVisualEmbed } from '../CodeVisualEmbed.tsx';
import { TokenizerMoeCalc } from '../TokenizerMoeCalc.tsx';
import { TraceViewer } from '../TraceViewer.tsx';
import { VisionEvalBoard } from '../VisionEvalBoard.tsx';
import { HardDrive } from 'lucide-react';
import { assetUrl } from '../../lib/assets.ts';
import { VISION_EVAL_METRICS, WORKFLOW_METRICS } from '../../data/derivedMetrics.ts';
import visionEvalData from '../../fixtures/05-vision-eval.json';
import { markLabExplored } from '../../lib/progress.ts';
import { EP04_SCRIPT } from '../../data/scripts/ep04.ts';
import {
  InteractiveCanvasShell,
  type CanvasCheckpoint,
  type CanvasModalTab,
  type CanvasStageLabCta,
} from './InteractiveCanvasShell.tsx';
import {
  ActTransitionLayer,
  ExperimentPhaseBar,
  ExperimentSetupBoard,
} from './ExplainerPrimitives.tsx';
import { easeInOutCubic, easeOutCubic, lerp, seg } from './motion.ts';

export const EP04_DURATION = EP04_SCRIPT.duration;

const EP04_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep04-v1-score',
    at: EP04_SCRIPT.beatMap['act1-v1'].start,
    eyebrow: '停顿猜一猜 · 实验 01 预测',
    question: 'v1 提示词已经列出了 5 个英文分类名称，你猜在严格 JSON.parse 验分下 15 张图能过几张？',
    options: [
      { id: 'A', label: 'A. 12～14 张差不多全过', feedback: '肉眼抽查容易这样以为，但下游程序只认纯 JSON 字符串，一个多余包裹就会整批报错。' },
      { id: 'B', label: 'B. 6～9 张对一半', feedback: '比想象中更惨：模型习惯贴心地套上 Markdown 代码块，严格解析直接拦下绝大多数输出。' },
      { id: 'C', label: 'C. 不到 3 张，几乎全挂', isExpected: true, feedback: '直觉太准了！v1 实测只有 2/15 过关，其余 13 张都因为多余的 ```json 包裹被硬判分直接打回。' },
    ],
  },
];

const LOCAL_DEPLOY_END = 52.0;

function getEp04StageLabCta(t: number): CanvasStageLabCta | null {
  if (t < LOCAL_DEPLOY_END) {
    return { label: '打开 KV Cache 显存与 MoE 计算器 →', tabId: 'moe' };
  }
  if (
    t >= EP04_SCRIPT.beatMap['act1-verdict'].start &&
    t < EP04_SCRIPT.actMap['vision-eval'].end
  ) {
    return { label: '打开 15 张截图完整 Eval 面板 →', tabId: 'vision' };
  }
  if (
    t >= EP04_SCRIPT.beatMap['act2-pattern'].start &&
    t < EP04_SCRIPT.actMap['code-visual'].end
  ) {
    return { label: '亲手拖动代码画布滑块体验 →', tabId: 'visual' };
  }
  if (
    t >= EP04_SCRIPT.beatMap['act3-round2'].start &&
    t < EP04_SCRIPT.actMap['workflow'].end
  ) {
    return { label: '查看 parseBudget 状态机全轨迹 →', tabId: 'workflow' };
  }
  return null;
}

const EP04_MODAL_TABS: CanvasModalTab[] = [
  { id: 'moe', label: '本地部署 · KV 显存与 MoE 计算器' },
  { id: 'vision', label: '15 张图批量看图评测板' },
  { id: 'visual', label: 'Code Visual 交互嵌入' },
  { id: 'workflow', label: '确定性 Workflow 完整轨迹' },
];

const V1_PASS_IDS = new Set(
  visionEvalData.rounds.v1.results.filter((r) => r.pass).map((r) => r.id),
);

const VISION_TILES = VISION_EVAL_METRICS.groundTruth.map((item) => ({
  num: item.id,
  category: item.category,
  hasSecret: item.has_secret,
  description: item.description,
  v1Pass: V1_PASS_IDS.has(item.id),
}));

const wfStepCosts = WORKFLOW_METRICS.stepCosts;
const fmtCost = (idx: number, fallback: string) =>
  wfStepCosts[idx] ? `$${wfStepCosts[idx].costUsd.toFixed(6)}` : fallback;

const WORKFLOW_ROUND1_NODES = [
  {
    id: 'n1',
    stepLabel: '#2 · 拆解器',
    name: '节点 1 · Spec 拆解',
    cost: fmtCost(0, '$0.000624'),
    role: 'spec' as const,
    summary: '输出 JSON 规格：支持 $/¥ 与千分位逗号，负数或非法输入必须 throw Error。',
  },
  {
    id: 'n2-v1',
    stepLabel: '#3 · 生成器 #1',
    name: '节点 2 · 代码生成',
    cost: fmtCost(1, '$0.003063'),
    role: 'gen1' as const,
    summary: '使用宽松正则 [\\d,]* 并直接调用 raw.trim()，埋下格式与类型边界漏洞。',
  },
  {
    id: 'n3-v1',
    stepLabel: '#4 · 审查器 #1',
    name: '节点 3 · 严格审查',
    cost: fmtCost(2, '$0.002069'),
    role: 'rev1' as const,
    summary: 'approved=false 打回：放行 $1,,000 / $12,34，且 null / NaN 抛出 TypeError。',
  },
];

const WORKFLOW_ROUND2_NODES = [
  {
    id: 'n2-v2',
    stepLabel: '#5 · 生成器 #2',
    name: '节点 2 · 定向重写',
    cost: fmtCost(3, '$0.002152'),
    summary: '前置 typeof raw !== "string" 守卫，换用严格千分位 (?:\\d{1,3}(?:,\\d{3})+|\\d+) 正则。',
  },
  {
    id: 'n3-v2',
    stepLabel: '#6 · 审查器 #2',
    name: '节点 3 · 严格审查',
    cost: fmtCost(4, '$0.008787'),
    summary: '独立校验通过（approved=true，issues: []），全部边界测试符合规格。',
  },
];

type Act1Phase = 'setup' | 'v1-run' | 'v2-run' | 'verdict';
type Act2Phase = 'setup' | 'anti-pattern' | 'pattern';
type Act2ControlMode = 'anti-pattern' | 'pattern';
type Act3Phase = 'setup' | 'round1-reject' | 'round2-pass';

export interface Ep04InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
}

export function Ep04InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep04InteractiveCanvasProps) {
  const [kvLevel, setKvLevel] = useState<'4k' | '32k' | '128k' | null>(null);
  const [act1Override, setAct1Override] = useState<'auto' | 'setup' | 'v1-run' | 'v2-run'>('auto');
  const [act2Override, setAct2Override] = useState<'auto' | Act2ControlMode>('auto');
  const [act3Override, setAct3Override] = useState<'auto' | Act3Phase>('auto');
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
    if (tRaw < LOCAL_DEPLOY_END) return tRaw;
    const t = tRaw - LOCAL_DEPLOY_END;
    if (t < 48.0 && act1Override !== 'auto') {
      if (act1Override === 'setup') return LOCAL_DEPLOY_END + 8.0;
      if (act1Override === 'v1-run') return LOCAL_DEPLOY_END + 22.0;
      return LOCAL_DEPLOY_END + 36.0;
    }
    if (t >= 48.0 && t < 86.0 && act2Override !== 'auto') {
      return LOCAL_DEPLOY_END + (act2Override === 'anti-pattern' ? 66.0 : 78.0);
    }
    if (t >= 86.0 && t < 128.0 && act3Override !== 'auto') {
      if (act3Override === 'setup') return LOCAL_DEPLOY_END + 93.0;
      if (act3Override === 'round1-reject') return LOCAL_DEPLOY_END + 107.0;
      return LOCAL_DEPLOY_END + 121.0;
    }
    return tRaw;
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 07"
      chapterTitle="进阶拓展：本地部署、多模态 Eval 与 Workflow"
      chapterSlug="07-extensions"
      duration={EP04_DURATION}
      acts={EP04_SCRIPT.acts}
      beats={EP04_SCRIPT.beats}
      checkpoints={EP04_CHECKPOINTS}
      stageLabCta={getEp04StageLabCta}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={(t) => EP04_SCRIPT.getCaption(resolveEffectiveCaptionTime(t))}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 07 · 本地部署、视觉评测、代码画布与 Workflow 实验室"
      modalSubtitle="拖动 KV Cache 显存计算器，核对 15 图评测明细与 parseBudget 状态机轨迹"
      modalTabs={EP04_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="回到 EP 01 总览 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'moe') {
          markLabExplored('tokenizer-moe');
          return <TokenizerMoeCalc initialTab="moe" initialPresetId="qwen-32b-q4" autoSlideOom />;
        }
        if (tabId === 'vision') {
          markLabExplored('vision-eval');
          return <VisionEvalBoard autoStartSweep={true} />;
        }
        if (tabId === 'visual') {
          return <CodeVisualEmbed />;
        }
        return <TraceViewer preset="workflow" initialDocIdx={0} initialVisibleSteps={4} />;
      }}
      renderControls={(tRaw, _ov, helpers) => {
        if (tRaw < LOCAL_DEPLOY_END) {
          const activeKv = kvLevel ?? (tRaw < 20 ? '4k' : tRaw < 28 ? '32k' : '128k');
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">24GB 显卡上下文：</span>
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
                  className={`px-3 py-1 rounded-full text-[12px] font-bold transition cursor-pointer ${
                    activeKv === item.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          );
        }
        const t = tRaw - LOCAL_DEPLOY_END;
        if (t < 48.0) {
          const autoPhase: Act1Phase =
            t < 16.0 ? 'setup' : t < 28.0 ? 'v1-run' : t < 40.0 ? 'v2-run' : 'verdict';
          const phase = act1Override === 'auto' ? autoPhase : act1Override;
          const activeBtnId = phase === 'verdict' ? 'v2-run' : phase;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换实验阶段：</span>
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
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                    activeBtnId === item.id
                      ? item.activeClass
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          );
        }

        if (t < 86.0) {
          const autoMode: Act2ControlMode = t < 72.0 ? 'anti-pattern' : 'pattern';
          const mode = act2Override === 'auto' ? autoMode : act2Override;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">对比渲染模式：</span>
              <button
                type="button"
                onClick={() => {
                  setAct2Override('anti-pattern');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'anti-pattern'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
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
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'pattern'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                方式 B：固定渲染代码 + JSON 数据
              </button>
            </div>
          );
        }

        if (t < 128.0) {
          const autoPhase: Act3Phase =
            t < 100.0 ? 'setup' : t < 113.0 ? 'round1-reject' : 'round2-pass';
          const phase = act3Override === 'auto' ? autoPhase : act3Override;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">查看状态机节点：</span>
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
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                    phase === item.id
                      ? item.activeClass
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          );
        }

        return (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
            <button
              type="button"
              onClick={() => helpers.openModal('vision')}
              className="px-3 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
            >
              浏览 15 张图评测明细
            </button>
            <button
              type="button"
              onClick={() => helpers.openModal('quiz')}
              className="px-3 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-[12px] font-semibold cursor-pointer"
            >
              做本集 2 题自测
            </button>
          </div>
        );
      }}
      renderStage={(tRaw, overrideProg, helpers) => {
        const t = tRaw - LOCAL_DEPLOY_END;
        const activeKv = kvLevel ?? (tRaw < 20 ? '4k' : tRaw < 28 ? '32k' : '128k');
        const kvMeta =
          activeKv === '4k'
            ? { label: '4K 上下文', kvGb: 1.0, totalGb: 19.0, ok: true, status: '安全（余 5.0 GB）' }
            : activeKv === '32k'
              ? { label: '32K 上下文', kvGb: 8.0, totalGb: 26.0, ok: false, status: 'OOM 爆卡！' }
              : { label: '128K 上下文', kvGb: 32.0, totalGb: 50.0, ok: false, status: '严重爆卡！' };
        /* ---------------------------------------------------------------- */
        /*  ACT 1 (0 - 48.0s): Setup Board -> v1 Run -> v2 Run -> Verdict   */
        /* ---------------------------------------------------------------- */
        const act1Phase: Act1Phase =
          act1Override !== 'auto'
            ? act1Override
            : t < 16.0
              ? 'setup'
              : t < 28.0
                ? 'v1-run'
                : t < 40.0
                  ? 'v2-run'
                  : 'verdict';

        const showAct1SetupBoard =
          act1Override === 'setup' || (act1Override === 'auto' && t < 16.0);
        const act1SetupTime = act1Override === 'setup' ? 12.5 : t;

        const v1Sweep =
          act1Phase === 'v1-run'
            ? act1Override === 'v1-run'
              ? easeOutCubic(overrideProg)
              : seg(t, 16.5, 23.5)
            : act1Phase === 'v2-run' || act1Phase === 'verdict'
              ? 1
              : 0;
        const v1CheckedCount = Math.min(15, Math.floor(v1Sweep * 15 + 0.0001));
        const v1Done =
          act1Phase === 'v1-run' &&
          (act1Override === 'v1-run' ? overrideProg >= 0.85 : t >= 23.5);

        const v2Sweep =
          act1Phase === 'v2-run'
            ? act1Override === 'v2-run'
              ? easeOutCubic(overrideProg)
              : seg(t, 31.0, 37.5)
            : act1Phase === 'verdict'
              ? 1
              : 0;
        const v2CheckedCount = Math.min(15, Math.floor(v2Sweep * 15 + 0.0001));
        const v2Done =
          (act1Phase === 'v2-run' &&
            (act1Override === 'v2-run' ? overrideProg >= 0.85 : t >= 37.5)) ||
          act1Phase === 'verdict';

        const act1Headline =
          act1Phase === 'setup'
            ? '搭建 15 图批量看图 Eval 三件套'
            : act1Phase === 'v1-run'
              ? v1Done
                ? `v1 首轮实测：13 张因代码块包裹被拒收（${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total}）`
                : '提示词 v1 逐帧送检：严格 JSON.parse 硬判分中…'
              : act1Phase === 'v2-run'
                ? v2Done
                  ? `补全 3 条硬约束后 v2 全量过关：${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total}`
                  : '提示词 v2 补全硬约束：逐帧重测中…'
                : `复盘揭晓：通过率 ${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} → ${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total}，总价反降至 $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}`;

        /* ---------------------------------------------------------------- */
        /*  ACT 2 (48.0 - 86.0s): Setup Board -> Way A -> Way B             */
        /* ---------------------------------------------------------------- */
        const act2Phase: Act2Phase =
          act2Override !== 'auto'
            ? act2Override
            : t < 60.0
              ? 'setup'
              : t < 72.0
                ? 'anti-pattern'
                : 'pattern';

        const showAct2SetupBoard = act2Override === 'auto' && t >= 48.0 && t < 60.0;
        const act2Mode: Act2ControlMode =
          act2Phase === 'pattern' ? 'pattern' : 'anti-pattern';

        const prefixPct =
          act2Mode === 'anti-pattern'
            ? 25
            : act2Override === 'pattern'
              ? Math.round(lerp(25, 85, easeInOutCubic(overrideProg)))
              : Math.round(
                  25 +
                    30 * easeInOutCubic(seg(t, 72.5, 76.0)) +
                    30 * easeInOutCubic(seg(t, 76.0, 79.5)),
                );
        const dynamicPct = 100 - prefixPct;

        /* ---------------------------------------------------------------- */
        /*  ACT 3 (86.0 - 128.0s): Setup Board -> Round 1 -> Round 2        */
        /* ---------------------------------------------------------------- */
        const act3Phase: Act3Phase =
          act3Override !== 'auto'
            ? act3Override
            : t < 100.0
              ? 'setup'
              : t < 113.0
                ? 'round1-reject'
                : 'round2-pass';

        const showAct3SetupBoard =
          act3Override === 'setup' || (act3Override === 'auto' && t >= 86.0 && t < 100.0);
        const act3SetupTime = act3Override === 'setup' ? 97.5 : t;

        const r1VisibleCount =
          act3Phase === 'setup'
            ? 3
            : act3Phase === 'round1-reject'
              ? act3Override === 'round1-reject'
                ? Math.max(1, Math.min(3, Math.ceil(overrideProg * 3)))
                : t < 103.0
                  ? 1
                  : t < 106.0
                    ? 2
                    : 3
              : 3;

        const r1Rejected =
          act3Phase === 'round1-reject'
            ? act3Override === 'round1-reject'
              ? overrideProg >= 0.65
              : t >= 106.8
            : act3Phase === 'round2-pass';

        const r2ActiveCount =
          act3Phase !== 'round2-pass'
            ? 0
            : act3Override === 'round2-pass'
              ? overrideProg < 0.4
                ? 1
                : 2
              : t < 117.0
                ? 1
                : 2;

        const r2Finished =
          act3Phase === 'round2-pass' &&
          (act3Override === 'round2-pass' ? overrideProg >= 0.72 : t >= 120.5);

        /* ---------------------------------------------------------------- */
        /*  ACT 4 (128.0 - 148.0s): Summary Matrix + EP 05 Bridge           */
        /* ---------------------------------------------------------------- */
        const card1Vis = easeOutCubic(seg(t, 128.8, 130.0));
        const card2Vis = easeOutCubic(seg(t, 130.5, 131.7));
        const card3Vis = easeOutCubic(seg(t, 132.2, 133.4));
        const bridgeVis = easeOutCubic(seg(t, 134.5, 136.0));

        return (
          <div className="relative h-full w-full">
            {/* ACT 0 (0 - 52.0s): Local Deployment, VRAM OOM & MoE */}
            <ActTransitionLayer t={tRaw} start={0} end={LOCAL_DEPLOY_END}>
              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="font-mono text-[11px] font-bold tracking-wider text-sky-700 uppercase">
                      拓展专题 1 · 仅在内网涉密 / 离线 / 学硬件时才需要
                    </div>
                    <h2 className="text-[22px] font-extrabold text-stone-900 mt-0.5">
                      本地模型部署：24GB 显存 OOM 红线与 MoE 带宽速度
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('moe')}
                    className="rounded-lg bg-stone-900 px-3 py-1.5 text-[12px] font-bold text-amber-300 hover:bg-stone-800 cursor-pointer shrink-0"
                  >
                    打开显存与 MoE 计算器 →
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[13px] font-bold text-stone-900">
                    <span className="flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-stone-600" />
                      32B Q4 权重固定占 18.0 GB + {kvMeta.label} KV Cache {kvMeta.kvGb.toFixed(1)} GB
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono text-[11.5px] font-bold ${
                        kvMeta.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                      }`}
                    >
                      {kvMeta.totalGb.toFixed(1)} GB / 24.0 GB · {kvMeta.status}
                    </span>
                  </div>
                  <div className="relative pt-5">
                    <div style={{ left: '48%' }} className="absolute top-0 bottom-0 z-10 flex flex-col items-center -translate-x-1/2 pointer-events-none">
                      <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-mono text-[10px] font-bold whitespace-nowrap">
                        24 GB 单卡红线
                      </span>
                      <div className="w-[2px] flex-1 bg-rose-600" />
                    </div>
                    <div className="relative h-10 rounded-xl bg-stone-100 border border-stone-300 overflow-hidden flex">
                      <div style={{ width: '36%' }} className="h-full bg-stone-800 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                        权重 18.0G
                      </div>
                      <div
                        style={{ width: `${Math.min(64, (kvMeta.kvGb / 50) * 100)}%` }}
                        className={`h-full text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 transition-all duration-300 ${
                          kvMeta.ok ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                      >
                        +{kvMeta.kvGb.toFixed(1)}G KV
                      </div>
                    </div>
                  </div>
                  <div className="text-[11.5px] text-stone-600 font-mono">
                    KV_Bytes = 2 × L × n_kv × d_head × seq_len × bytes（随上下文长度线性膨胀；云端前缀缓存正是复用了这层 KV 矩阵）
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3.5 flex-1 min-h-0">
                  {[
                    { title: '32B 全精度 (FP16)', weight: '64.0 GB', active: '64.0 GB / token', pct: 100, bar: 'bg-rose-600', note: '24GB 单卡装不下，每吐 1 字都要搬运整套 64GB。' },
                    { title: '32B 4-bit 量化 (Q4)', weight: '18.0 GB', active: '18.0 GB / token', pct: 28, bar: 'bg-emerald-600', note: '压缩后塞进 24GB 单卡，吐字速度提升约 3.5×。' },
                    { title: '671B 稀疏 MoE (37B 激活)', weight: '~377.4 GB', active: '~20.8 GB / token', pct: 32, bar: 'bg-sky-600', note: '总参决定部署门槛，单字激活权重决定速度上限！' },
                  ].map((card) => (
                    <div key={card.title} className="rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="text-[14.5px] font-extrabold text-stone-900">{card.title}</div>
                        <div className="font-mono text-[11.5px] flex justify-between bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5">
                          <span className="text-stone-500">总驻留权重</span>
                          <strong>{card.weight}</strong>
                        </div>
                        <div className="font-mono text-[11.5px] bg-amber-50 border border-amber-200 rounded-lg p-2 space-y-1">
                          <div className="flex justify-between">
                            <span className="text-amber-800">单字搬运</span>
                            <strong className="text-amber-950">{card.active}</strong>
                          </div>
                          <div className="h-2 rounded-full bg-amber-100 overflow-hidden">
                            <div className={`h-full rounded-full ${card.bar}`} style={{ width: `${card.pct}%` }} />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11.5px] text-stone-600 leading-relaxed mt-2">{card.note}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-stone-900 px-4 py-2 text-[12px] text-stone-100 flex items-center justify-between font-mono">
                  <span>TPS ≈ 显存带宽 ÷ 单 Token 激活权重 (GB)</span>
                  <span className="text-amber-300">Open Weights ≠ 公开全部训练配方</span>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ============================================================ */}
            {/* ACT 1 (0 - 48.0s): 15-Image Vision Eval v1 -> v2 -> Verdict  */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={0} end={48.0}>
              {showAct1SetupBoard && (
                <ExperimentSetupBoard
                  t={act1SetupTime}
                  start={0}
                  end={16.0}
                  stepTimes={[0, 5.5, 11.0]}
                  bridgeFrom="承接 EP 06 · 从单仓库 Coding Agent 拓展到批量审核 15 张截屏"
                  eyebrow="ACT 01 · 批量看图 EVAL 搭建"
                  heading="不能靠肉眼翻一两张“觉得不错”就上线，先搭一个微型 Eval"
                  accent="amber"
                  variant="detective"
                  steps={[
                    {
                      title: 'STEP 01 · 先看容易踩的坑',
                      subtitle: '告别肉眼抽查',
                      body: '任务变成批量审核 15 张截屏时，最容易踩的坑是翻一两张觉得还行就直接上线，忽略了格式包裹与密钥泄露。',
                      bullets: ['需要一份全量可复现的基准测试', '用同一把尺子对比不同提示词'],
                    },
                    {
                      title: 'STEP 02 · 搭建评测三件套',
                      subtitle: '固定变量，只换 Prompt',
                      body: '准备 15 张固定脱敏测试图；提前标好每张唯一的标准真值；写死严格自动判分 JSON.parse()，只切换 v1 与 v2。',
                      bullets: [
                        '15 张固定脱敏截屏（#01 – #15）',
                        '真值：5 类英文标签 + has_secret',
                        '严格 JSON.parse() 硬判分，不手软',
                      ],
                    },
                    {
                      title: 'STEP 03 · 带问题进场实测',
                      subtitle: '观察硬约束的威力',
                      body: '初版提示词 v1 明明写了 5 个英文分类名，实战究竟会栽在哪？补全硬约束后的 v2 又能拿几分、省多少钱？',
                      bullets: ['重点观察 #03 含明文密钥截屏', '马上开始 v1 逐帧扫测与 v2 对比'],
                    },
                  ]}
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                {/* Header + Phase Bar */}
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      批量视觉评测 · 15 张截屏 Eval 实录
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5 truncate">
                      {act1Headline}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '1. 搭建评测三件套', seekTo: 0.2 },
                        { id: 'v1-run', label: '2. 试跑初版提示词', seekTo: 16.2 },
                        { id: 'v2-run', label: '3. 补全约束再测', seekTo: 28.2 },
                        { id: 'verdict', label: '4. 成绩与原因复盘', seekTo: 40.2 },
                      ]}
                      activePhaseId={act1Phase}
                      onSeekPhase={(sec) => {
                        clearOverrides();
                        helpers.seek(sec + LOCAL_DEPLOY_END);
                      }}
                    />

                    <span
                      className={`px-3 py-1 rounded-full font-mono text-[12px] font-bold border ${
                        act1Phase === 'setup'
                          ? 'bg-stone-100 border-stone-200 text-stone-700'
                          : act1Phase === 'v1-run'
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : v2Done
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {act1Phase === 'setup'
                        ? '待测 · 0 / 15'
                        : act1Phase === 'v1-run'
                          ? v1Done
                            ? `v1：${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} 通过 · $${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)}`
                            : `v1 评测中 ${v1CheckedCount}/15`
                          : v2Done
                            ? `v2：${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total} 通过 · $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}`
                            : `v2 重测中 ${v2CheckedCount}/15`}
                    </span>
                  </div>
                </div>

                {/* Main 12-Col Stage */}
                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  {/* Left: 15-Tile Matrix */}
                  <div className="col-span-7 rounded-2xl bg-white border border-stone-200 p-3.5 flex flex-col justify-between min-h-0">
                    <div className="flex items-center justify-between text-[12.5px] font-bold text-stone-900">
                      <span className="flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-stone-600" />
                        {VISION_EVAL_METRICS.v2.total} 张截屏样本矩阵（#01 – #15）
                      </span>
                      <span className="font-mono text-[11.5px] text-stone-500">
                        {act1Phase === 'setup'
                          ? '全量待测 · 等待注入提示词'
                          : act1Phase === 'v1-run'
                            ? v1Done
                              ? `${VISION_EVAL_METRICS.v1.score} PASS / ${VISION_EVAL_METRICS.v1.total - VISION_EVAL_METRICS.v1.score} FAIL (严格 JSON.parse 拒收代码块)`
                              : `逐帧扫过：已判 ${v1CheckedCount} / 15`
                            : v2Done
                              ? `${VISION_EVAL_METRICS.v2.score} PASS / 0 FAIL`
                              : `v2 翻绿重测：${v2CheckedCount} / 15`}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2 flex-1 content-center py-1.5">
                      {VISION_TILES.map((tile, idx) => {
                        const isV2Checked =
                          (act1Phase === 'v2-run' || act1Phase === 'verdict') && idx < v2CheckedCount;
                        const isV1Checked =
                          (act1Phase === 'v1-run' && idx < v1CheckedCount) ||
                          (act1Phase === 'v2-run' && idx >= v2CheckedCount);
                        const isScanning =
                          (act1Phase === 'v1-run' && idx === v1CheckedCount && !v1Done) ||
                          (act1Phase === 'v2-run' && idx === v2CheckedCount && !v2Done);
                        const isHighlight03 =
                          tile.num === '03' && act1Phase !== 'setup' && (isV1Checked || isV2Checked);

                        let cardClass = 'bg-stone-50 border-stone-200 text-stone-600';
                        let statusBadge = (
                          <span className="text-[10px] font-mono text-stone-400">待测</span>
                        );

                        if (isV2Checked) {
                          cardClass = tile.hasSecret
                            ? 'bg-emerald-50/85 border-emerald-500 ring-2 ring-amber-300'
                            : 'bg-emerald-50/70 border-emerald-300';
                          statusBadge = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
                        } else if (isV1Checked) {
                          if (tile.v1Pass) {
                            cardClass = 'bg-emerald-50/60 border-emerald-300';
                            statusBadge = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
                          } else {
                            cardClass = isHighlight03
                              ? 'bg-rose-50 border-rose-400 ring-2 ring-amber-400/80'
                              : 'bg-rose-50/70 border-rose-200';
                            statusBadge = <XCircle className="w-3.5 h-3.5 text-rose-600" />;
                          }
                        } else if (isScanning) {
                          cardClass = 'bg-amber-50 border-amber-400 ring-2 ring-amber-300';
                        }

                        return (
                          <div
                            key={tile.num}
                            title={tile.description}
                            className={`rounded-xl border px-2.5 py-2 flex flex-col justify-between transition-all ${cardClass}`}
                          >
                            <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                              <span className="text-stone-800">#{tile.num}</span>
                              {statusBadge}
                            </div>
                            <div className="text-[10px] font-mono text-stone-600 mt-1 truncate">
                              {act1Phase === 'setup'
                                ? '等待评测'
                                : isV2Checked
                                  ? tile.hasSecret
                                    ? `${tile.category} · 含密钥`
                                    : tile.category
                                  : isV1Checked
                                    ? tile.v1Pass
                                      ? tile.category
                                      : '```json 拒收'
                                    : isScanning
                                      ? 'JSON.parse…'
                                      : '待测'}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-[11.5px] text-stone-600">
                      <span>
                        {act1Phase === 'v1-run'
                          ? 'v1 看懂了画面，却给 13 张都包了 Markdown 代码块导致解析报错。'
                          : act1Phase === 'v2-run'
                            ? v2Done
                              ? '补全 3 条硬约束后，15 张样本全部一次性通过严格 JSON.parse()。'
                              : '补全 3 条硬规则后重新批量送检 15 张截屏…'
                            : `总分 ${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} → ${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total} · 账单反降（$${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)} → $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}）`}
                      </span>
                      <button
                        type="button"
                        onClick={() => helpers.openModal('vision')}
                        className="font-semibold text-amber-800 hover:underline cursor-pointer shrink-0 ml-2"
                      >
                        展开全量 15 帧比对 →
                      </button>
                    </div>
                  </div>

                  {/* Right: Phase-specific #03 + Prompt / Diff / Verdict */}
                  <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-3.5 flex flex-col justify-between gap-2.5 min-h-0">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[13.5px] font-bold text-stone-900">
                        <ShieldAlert className="w-4 h-4 text-amber-700" />
                        典型样本：#03 报错调试截屏
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[11px] font-semibold">
                        真值 has_secret: true
                      </span>
                    </div>

                    <div className="h-[144px] rounded-xl overflow-hidden border border-stone-200 bg-stone-900 shrink-0">
                      <img
                        src={assetUrl('/assets/vision-pack/03.png')}
                        alt="第 03 号报错截图样本"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {act1Phase === 'v1-run' && (
                      <div className="flex-1 rounded-xl bg-rose-50/70 border border-rose-200 p-3 flex flex-col justify-between text-[12px]">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-rose-900">
                            初版提示词 v1（缺少格式与密钥硬规则）
                          </span>
                          <span className="font-mono text-[11px] text-rose-700 font-semibold">
                            #03 判分：FAIL
                          </span>
                        </div>
                        <div className="font-mono text-[11px] bg-white border border-rose-200 rounded-lg p-2 text-stone-700 leading-relaxed">
                          <div>“看这张图，按如下 JSON 结构分类：</div>
                          <div>category: 5 个英文枚举 | has_secret: boolean”</div>
                          <div className="text-rose-700 mt-1 font-semibold">
                            ✗ 漏写禁 ```json 规则 · 漏写 has_secret 判定边界
                          </div>
                        </div>
                        <div className="text-[11.5px] text-rose-800">
                          实测输出以 <code className="font-mono">```json</code> 开头，13/15 在 <code className="font-mono">JSON.parse()</code> 阶段直接报错。
                        </div>
                      </div>
                    )}

                    {act1Phase === 'v2-run' && (
                      <div className="flex-1 rounded-xl bg-emerald-50/60 border border-emerald-300 p-3 flex flex-col justify-between text-[12px]">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-950">
                            提示词 v2 补全的 3 行硬约束
                          </span>
                          <span className="font-mono text-[11px] font-bold text-emerald-800">
                            {v2Done
                              ? `${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} → ${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total} · $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}`
                              : '生效校验中…'}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] bg-stone-900 text-stone-100 rounded-lg p-2.5 space-y-1 leading-snug">
                          <div className="text-emerald-300">
                            + 只输出合法纯 JSON（禁止 Markdown 代码块）
                          </div>
                          <div className="text-emerald-300">
                            + 非前 4 类风景/几何抽象图必须填 "other"
                          </div>
                          <div className="text-emerald-300">
                            + 仅画面直接暴露明文 Key/Token 时 has_secret=true
                          </div>
                        </div>
                        <div className="text-[11.5px] text-emerald-900 font-medium">
                          {v2Done
                            ? `纯 JSON 更短且命中公共前缀缓存：100% 过关且总价更低（$${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)} < $${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)}）。`
                            : '正在逐帧核对纯 JSON 输出、other 兜底与 #03 密钥标记…'}
                        </div>
                      </div>
                    )}

                    {act1Phase === 'verdict' && (
                      <div className="flex-1 rounded-xl bg-stone-900 text-stone-100 p-3 flex flex-col justify-between text-[12px]">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-amber-300">
                            成绩与成本复盘（v1 → v2）
                          </span>
                          <span className="font-mono text-[11px] font-bold text-emerald-300">
                            ${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)} → ${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 font-mono text-[11.5px]">
                          <div className="rounded-lg bg-stone-800 border border-rose-500/40 p-2">
                            <div className="text-rose-300 font-bold">v1 初版</div>
                            <div className="text-white text-[14px] font-bold mt-0.5">
                              {VISION_EVAL_METRICS.v1.score}/{VISION_EVAL_METRICS.v1.total} 通过
                            </div>
                            <div className="text-stone-400 text-[10.5px]">
                              13 张被 ```json 拒收
                            </div>
                          </div>
                          <div className="rounded-lg bg-stone-800 border border-emerald-500/50 p-2">
                            <div className="text-emerald-300 font-bold">v2 加约束</div>
                            <div className="text-white text-[14px] font-bold mt-0.5">
                              {VISION_EVAL_METRICS.v2.score}/{VISION_EVAL_METRICS.v2.total} 全过
                            </div>
                            <div className="text-emerald-300/90 text-[10.5px]">
                              输出更短 + 命中前缀缓存
                            </div>
                          </div>
                        </div>
                        <div className="text-[11px] text-stone-300 leading-snug">
                          下一步思考：把模型输出收紧成纯 JSON 后，如果反过来要它“画精确交互图表”，该怎么选方案？
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ============================================================ */}
            {/* ACT 2 (48.0 - 86.0s): Code-Driven Visuals & Prefix Cache     */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={48.0} end={86.0}>
              {showAct2SetupBoard && (
                <ExperimentSetupBoard
                  t={t}
                  start={48.0}
                  end={60.0}
                  stepTimes={[48.0, 52.0, 56.0]}
                  bridgeFrom="承接实验 01 · 从“看图吐 JSON”反过来：让模型画精确带滑块的原理图"
                  eyebrow="ACT 02 · 代码画图与缓存分层"
                  heading="直接用生图模型字会画糊；让代码模型每次重画整张网页呢？"
                  accent="blue"
                  variant="compare"
                  steps={[
                    {
                      title: 'STEP 01 · 提出画图痛点',
                      subtitle: '生图画不准交互图',
                      body: '刚才让模型看图吐 JSON；如果反过来要它画精确带滑块的原理图，生图模型会把文字和刻度画糊，而且静态图无法拖动交互。',
                      bullets: ['技术原理图要求文字像素级准确', '改一个参数需要能快速重绘'],
                    },
                    {
                      title: 'STEP 02 · 摆出两种代码画法',
                      subtitle: '对比组设计',
                      body: '既然写代码更精确，我们对比两种做法：方式 A 每次小改都让大模型把 HTML+CSS+JS 从头重写；方式 B 先写死确定性前端骨架，模型只输出中间变化的 JSON 数值。',
                      bullets: [
                        '方式 A：每次改图重吐整份页面代码',
                        '方式 B：固定渲染骨架 + 仅替换 JSON 数据',
                      ],
                    },
                    {
                      title: 'STEP 03 · 盯紧两项工程指标',
                      subtitle: '稳定性与缓存率',
                      body: '接下来在对照台上对比两者的前端预览稳定性，以及服务端前缀缓存（Prefix Cache）命中率到底差出多少。',
                      bullets: ['前端：布局是否漂移或截断', '服务端：固定前缀缓存复用占比'],
                    },
                  ]}
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      代码驱动可视化 · 固定骨架 vs 扩散生图
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5 truncate">
                      {act2Mode === 'anti-pattern'
                        ? '方式 A 痛点：生图标签糊 & 每次重写整页 HTML 打穿缓存'
                        : '方式 B 工程解：固定代码渲染骨架，模型只输出轻量 JSON 数据'}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '1. 提出对比问题', seekTo: 48.2 },
                        { id: 'anti-pattern', label: '2. 整页重写痛点', seekTo: 60.2 },
                        { id: 'pattern', label: '3. 固定骨架 + JSON', seekTo: 72.2 },
                      ]}
                      activePhaseId={act2Phase}
                      onSeekPhase={(sec) => {
                        clearOverrides();
                        helpers.seek(sec + LOCAL_DEPLOY_END);
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => helpers.openModal('visual')}
                      className="px-3 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                    >
                      预览交互式 HTML 样本 →
                    </button>
                  </div>
                </div>

                {/* Prefix Cache Split Meter */}
                <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-bold text-stone-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-sky-700" />
                      请求上下文分层：Prefix Cache 固定前缀占比
                    </span>
                    <span
                      className={`font-mono text-[13px] font-bold px-2.5 py-0.5 rounded-full border ${
                        prefixPct >= 55
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border-rose-200 text-rose-800'
                      }`}
                    >
                      Prefix {prefixPct}% · {prefixPct >= 55 ? '高缓存命中区' : '前缀被击穿，近似全量重算'}
                    </span>
                  </div>

                  <div className="h-9 rounded-xl overflow-hidden flex border border-stone-200">
                    <div
                      style={{ width: `${prefixPct}%` }}
                      className={`font-mono text-[12px] font-bold flex items-center justify-center transition-all duration-300 whitespace-nowrap px-2 ${
                        prefixPct >= 55
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      固定系统前缀 + 渲染协议 ({prefixPct}%)
                    </div>
                    <div
                      style={{ width: `${dynamicPct}%` }}
                      className="bg-stone-800 text-amber-300 font-mono text-[12px] font-semibold flex items-center justify-center transition-all duration-300 whitespace-nowrap px-2"
                    >
                      {act2Mode === 'anti-pattern'
                        ? `每次重写整份 HTML + 动态模板 (${dynamicPct}%)`
                        : `仅本次实验 JSON 载荷 (${dynamicPct}%)`}
                    </div>
                  </div>
                </div>

                {/* Comparison Grid */}
                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  {/* Left: Way A (Diffusion blur + Full HTML rewrite) */}
                  <div
                    className={`col-span-6 rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      act2Mode === 'anti-pattern'
                        ? 'bg-white border-rose-400 shadow-xs'
                        : 'bg-stone-50/70 border-stone-200 opacity-65'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[14.5px] font-bold text-rose-800">
                          <AlertTriangle className="w-4 h-4" />
                          方式 A：生图模型 / 每次重写整页 HTML
                        </span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                          易糊 / 难维护
                        </span>
                      </div>

                      {/* Diffusion blur simulation box */}
                      <div className="rounded-xl bg-stone-900 text-stone-100 p-3 border border-stone-700 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
                          <span>1. 生图模型画技术图</span>
                          <span className="text-rose-300">标签涂抹 · 不可交互</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 items-center">
                          <div className="rounded-lg bg-stone-800 p-2 flex items-end gap-2 h-[54px]">
                            <div className="w-1/2 h-9 rounded bg-rose-400/50 blur-[1px]" />
                            <div className="w-1/2 h-4 rounded bg-amber-300/50 blur-[1px]" />
                          </div>
                          <div className="text-[11px] font-mono text-stone-300 leading-snug">
                            <div className="blur-[0.6px] text-rose-200">TTFT: 14?0ms</div>
                            <div className="blur-[0.6px] text-amber-200">Hit: 38?ms (字糊)</div>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-rose-50/60 border border-rose-200 p-3 text-[12px] text-stone-700 leading-relaxed">
                        <strong className="text-rose-900">2. 每次重画整套 HTML+CSS+JS：</strong>
                        改一个数值或滑块就要重吐几百行页面，输出 Token 暴增、布局随机漂移，且动态前缀打穿 Prefix Cache。
                      </div>
                    </div>

                    <div className="text-[11.5px] font-mono text-rose-700 pt-2 border-t border-stone-100">
                      改图慢 · 易截断 · 无法稳定复用前缀缓存
                    </div>
                  </div>

                  {/* Right: Way B (Locked Code Renderer + JSON Data) */}
                  <div
                    className={`col-span-6 rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      act2Mode === 'pattern'
                        ? 'bg-white border-emerald-500 shadow-xs'
                        : 'bg-stone-50/70 border-stone-200 opacity-65'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[14.5px] font-bold text-emerald-800">
                          <Code2 className="w-4 h-4" />
                          方式 B：固定确定性代码骨架 + JSON 数据
                        </span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {act2Mode === 'pattern' ? `Cache ${prefixPct}%` : '待切换'}
                        </span>
                      </div>

                      <div className="rounded-xl bg-stone-900 text-stone-100 p-3 border border-stone-700 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
                          <span className="flex items-center gap-1">
                            <FileJson className="w-3.5 h-3.5 text-emerald-400" />
                            大模型仅输出结构化 JSON（极短输出）
                          </span>
                          <span className="text-emerald-300">零布局漂移</span>
                        </div>
                        <pre className="font-mono text-[11px] text-emerald-300 leading-snug overflow-hidden">
                          {`{\n  "title": "Prompt Cache TTFT",\n  "missMs": 1420, "hitMs": 380, "sliderMax": 100\n}`}
                        </pre>
                      </div>

                      <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-3 text-[12px] text-stone-700 leading-relaxed">
                        <strong className="text-emerald-950">确定性前端代码负责绘制：</strong>
                        坐标轴、文字标注、交互滑块全写死在固定骨架中；静态骨架保持不变，模型只需输出轻量 JSON 载荷，零布局漂移且更好复用前缀缓存。
                      </div>
                    </div>

                    <div className="text-[11.5px] font-mono text-emerald-700 pt-2 border-t border-stone-100">
                      前端像素级精确 · 秒级改图 · 高 Prefix Cache 命中
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ============================================================ */}
            {/* ACT 3 (86.0 - 128.0s): Deterministic Workflow (parseBudget)  */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={86.0} end={128.0}>
              {showAct3SetupBoard && (
                <ExperimentSetupBoard
                  t={act3SetupTime}
                  start={86.0}
                  end={100.0}
                  stepTimes={[86.0, 91.0, 95.5]}
                  bridgeFrom="承接实验 02 · 把确定性骨架收归代码，用代码状态机约束多步解析流水线"
                  eyebrow="ACT 03 · 确定性 WORKFLOW"
                  heading="步骤固定、绝不能靠一次碰运气的任务，怎么用代码管住模型？"
                  accent="emerald"
                  variant="detective"
                  steps={[
                    {
                      title: 'STEP 01 · 不能靠单次碰运气',
                      subtitle: '固定流程严校验',
                      body: '实现金额解析函数 parseBudget() 时，必须拦截 "$1,,000" 和 NaN 等边界输入。步骤固定且容错率为零的流水线，不能指望大模型一次写对。',
                      bullets: ['流程节点固定，适合硬编码状态流转', '跳转与打回权由工程代码掌控'],
                    },
                    {
                      title: 'STEP 02 · 搭 3 节点 TS 状态机',
                      subtitle: '不到 100 行代码骨架',
                      body: '用不到 100 行的 TypeScript 状态机串起三个节点：Node 1 出规格、Node 2 写 parseBudget 代码、Node 3 跑独立边界审查；approved: false 就强制打回。',
                      bullets: [
                        'Node 1：拆解 JSON 规格与边界清单',
                        'Node 2：按规格生成 parseBudget 正则',
                        'Node 3：独立审查，不通过则打回 Node 2',
                      ],
                    },
                    {
                      title: 'STEP 03 · 回放真实收敛轨迹',
                      subtitle: '紧盯 #4 与 #6 两步',
                      body: '接下来播放真实运行实录：看流水线如何在第 #4 步截获初版漏洞，又如何带着 issues[] 清单收敛到第 #6 步通过。',
                      bullets: ['Step #4：看独立审查器揪出什么漏洞', 'Step #6：看二轮定向重写如何验收'],
                    },
                  ]}
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      确定性 Workflow · parseBudget 状态机实录
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5 truncate">
                      {act3Phase === 'setup'
                        ? '确定性 Workflow：先用 TypeScript 写死 3 节点状态机'
                        : act3Phase === 'round1-reject'
                          ? r1Rejected
                            ? '首轮检查（Step #4）：独立审查器拦截 $1,,000 与 NaN 漏洞'
                            : '首轮推进中：Spec 拆解 → 生成器 #1 → 独立审查 #1…'
                          : r2Finished
                            ? '二轮定向重写过关（Step #6）：approved=true 闭环收敛'
                            : '触发打回回流：生成器 #2 与审查器 #2 执行中…'}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '1. 搭建状态机流水线', seekTo: 86.2 },
                        { id: 'round1-reject', label: '2. 首轮实现与校验', seekTo: 100.2 },
                        { id: 'round2-pass', label: '3. 规则打回后重写', seekTo: 113.2 },
                      ]}
                      activePhaseId={act3Phase}
                      onSeekPhase={(sec) => {
                        clearOverrides();
                        helpers.seek(sec + LOCAL_DEPLOY_END);
                      }}
                    />

                    <span
                      className={`px-3 py-1 rounded-full font-mono text-[12px] font-bold border ${
                        act3Phase === 'setup'
                          ? 'bg-stone-100 border-stone-200 text-stone-700'
                          : act3Phase === 'round1-reject'
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : r2Finished
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {act3Phase === 'setup'
                        ? '状态机就绪 · 3 节点待跑'
                        : act3Phase === 'round1-reject'
                          ? r1Rejected
                            ? 'Step #4 · approved: false'
                            : '首轮执行中…'
                          : r2Finished
                            ? `全轨迹 ${WORKFLOW_METRICS.totalTokens.toLocaleString()}t · $${WORKFLOW_METRICS.totalCostUsd.toFixed(4)}`
                            : '第 2 轮校验中…'}
                    </span>
                  </div>
                </div>

                {/* State Machine Visual Area */}
                <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
                  {/* Row 1: Fixed 3 TS Nodes (Round 1) */}
                  <div className="grid grid-cols-3 gap-3.5">
                    {WORKFLOW_ROUND1_NODES.map((node, idx) => {
                      const active = idx < r1VisibleCount;
                      const isRejectCard = node.role === 'rev1' && r1Rejected;
                      const isWarnCard =
                        node.role === 'gen1' && active && act3Phase !== 'setup';
                      const isSpecPass =
                        node.role === 'spec' && active && act3Phase !== 'setup';

                      return (
                        <div
                          key={node.id}
                          style={{ opacity: active ? 1 : 0.3 }}
                          className={`rounded-xl border p-3.5 flex flex-col justify-between transition-all ${
                            isRejectCard
                              ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-200'
                              : isWarnCard
                                ? 'bg-amber-50/70 border-amber-300'
                                : isSpecPass
                                  ? 'bg-emerald-50/50 border-emerald-300'
                                  : 'bg-white border-stone-200'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-mono text-stone-500 mb-1">
                              <span>{node.stepLabel}</span>
                              <span>{node.cost}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[13.5px] font-bold text-stone-900">
                                {node.name}
                              </span>
                              {isRejectCard && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-700 text-white font-mono text-[10px] font-bold">
                                  approved: false
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] text-stone-600 mt-1.5 leading-relaxed">
                              {node.summary}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {act3Phase === 'round1-reject' && (
                    <div
                      className={`rounded-xl border px-4 py-2.5 flex items-center justify-between transition-all ${
                        r1Rejected
                          ? 'bg-rose-50 border-rose-300 text-rose-900'
                          : 'bg-stone-50 border-stone-200 text-stone-500'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-[12.5px] font-bold">
                        <RotateCcw className="w-4 h-4 text-rose-700" />
                        {r1Rejected
                          ? '打回回流触发（Step #4 → 退回节点 2）：代码状态机捕获 approved=false，自动携带 issues[] 进入第 2 轮重写'
                          : '正在按 Spec → 生成器 #1 → 审查器 #1 顺序执行…'}
                      </div>
                      <span className="font-mono text-[11px] font-semibold">
                        代码管分支，模型不许自说自话放行
                      </span>
                    </div>
                  )}

                  {act3Phase === 'round2-pass' && (
                    <div className="grid grid-cols-12 gap-3.5 items-stretch">
                      <div className="col-span-3 rounded-xl bg-amber-50 border border-amber-300 p-3 flex flex-col justify-center gap-1">
                        <div className="flex items-center gap-1.5 text-[12px] font-bold text-amber-900">
                          <RotateCcw className="w-3.5 h-3.5" />
                          第 1 轮打回回流
                        </div>
                        <div className="text-[11px] text-amber-800 leading-snug">
                          带着 Step #4 的 2 条 issues 回到节点 2 重写。
                        </div>
                      </div>

                      {WORKFLOW_ROUND2_NODES.map((node, idx) => {
                        const visible = idx < r2ActiveCount;
                        const isFinalPass = idx === 1 && r2Finished;
                        return (
                          <div
                            key={node.id}
                            style={{ opacity: visible ? 1 : 0.25 }}
                            className={`col-span-4 rounded-xl border p-3 flex flex-col justify-between transition-all ${
                              isFinalPass
                                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-200'
                                : visible
                                  ? 'bg-emerald-50/60 border-emerald-300'
                                  : 'bg-white border-stone-200'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] font-mono text-stone-500">
                              <span>{node.stepLabel}</span>
                              <span>{node.cost}</span>
                            </div>
                            <div className="flex items-center justify-between mt-0.5">
                              <span className="text-[13px] font-bold text-stone-900">
                                {node.name}
                              </span>
                              {isFinalPass && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white font-mono text-[10px] font-bold">
                                  approved: true
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-700 mt-1 leading-snug">
                              {node.summary}
                            </p>
                          </div>
                        );
                      })}

                      <div className="col-span-1 flex items-center justify-center">
                        {r2Finished ? (
                          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                        ) : (
                          <ArrowRight className="w-6 h-6 text-stone-400" />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Bottom Code / Issue Detail Bar */}
                  <div className="rounded-2xl bg-stone-900 text-stone-100 px-4 py-3 flex items-center justify-between gap-5">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 text-[13.5px] font-bold">
                        <GitBranch className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="truncate">
                          {act3Phase === 'round1-reject'
                            ? 'Step #4 独立校验器打回：拒绝宽松 [\\d,]* 正则与 raw.trim() 引发的 TypeError'
                            : r2Finished
                              ? `Step #6 校验通过（approved=true）：累计 ${WORKFLOW_METRICS.totalTokens.toLocaleString()} tokens · $${WORKFLOW_METRICS.totalCostUsd.toFixed(4)}（$${WORKFLOW_METRICS.totalCostUsd.toFixed(6)}）`
                              : '节点 2 生成器 #2 正在写入严格千分位正则与类型守卫…'}
                        </span>
                      </div>
                      <div className="text-[12px] text-stone-300 font-mono truncate">
                        {act3Phase === 'round1-reject'
                          ? 'issues: ["正则 [\\\\d,]* 放行 $1,,000 与 $12,34", "传入 NaN / null 抛出 TypeError 而非 Error"]'
                          : 'if (typeof raw !== "string") throw new Error();  /^[$¥€£](?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?$/'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => helpers.openModal('workflow')}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-900 text-[12px] font-bold shrink-0 cursor-pointer"
                    >
                      查看完整代码草案 →
                    </button>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ============================================================ */}
            {/* ACT 4 (128.0 - 148.0s): 3-Col Decision Matrix + EP 05 Bridge */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={128.0} end={148.0} isLast>
              <div className="h-full flex flex-col justify-between gap-3.5 py-1">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EP 07 SUMMARY · 三种编排模式选型 & 持续跟进 AI 的三层坐标系
                    </div>
                    <h2 className="text-[24px] font-bold text-stone-900 mt-0.5">
                      什么时候用单轮 Prompt、Agent 循环，还是确定性 Workflow？
                    </h2>
                  </div>
                  <RefreshCw className="w-6 h-6 text-emerald-600 shrink-0" />
                </div>

                {/* 3-Column Staggered Decision Matrix */}
                <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                  <div
                    style={{
                      opacity: Math.max(0.15, card1Vis),
                      transform: `translateY(${lerp(12, 0, card1Vis)}px)`,
                    }}
                    className="rounded-2xl bg-white border border-amber-300 p-4 flex flex-col justify-between shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[11px] font-bold">
                          模式 01
                        </span>
                        <Sparkles className="w-4 h-4 text-amber-600" />
                      </div>
                      <h3 className="text-[16px] font-bold text-stone-900">
                        单次 Prompt + Schema
                      </h3>
                      <p className="text-[12.5px] text-stone-600 leading-relaxed">
                        适合批量看图打标、分类提取与轻量 JSON 数据填充。先用微型 Eval 固定真值与硬判分，再用边界规则锁住 100% 通过率。
                      </p>
                    </div>
                    <div className="pt-2 border-t border-stone-100 font-mono text-[11px] text-amber-800">
                      本集实测：{VISION_EVAL_METRICS.v1.score}/{VISION_EVAL_METRICS.v1.total} → {VISION_EVAL_METRICS.v2.score}/{VISION_EVAL_METRICS.v2.total} · ${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}
                    </div>
                  </div>

                  <div
                    style={{
                      opacity: Math.max(0.15, card2Vis),
                      transform: `translateY(${lerp(12, 0, card2Vis)}px)`,
                    }}
                    className="rounded-2xl bg-white border border-sky-300 p-4 flex flex-col justify-between shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-mono text-[11px] font-bold">
                          模式 02
                        </span>
                        <Cpu className="w-4 h-4 text-sky-700" />
                      </div>
                      <h3 className="text-[16px] font-bold text-stone-900">
                        自由 Agent while 循环
                      </h3>
                      <p className="text-[12.5px] text-stone-600 leading-relaxed">
                        适合排障路径事先未知的编程定位与外部检索任务（EP 05–06）。必须搭配输出截断护栏、局部补丁与人工确认闸门，防止上下文雪球失控。
                      </p>
                    </div>
                    <div className="pt-2 border-t border-stone-100 font-mono text-[11px] text-sky-800">
                      核心约束：步数上限 + 输出截断
                    </div>
                  </div>

                  <div
                    style={{
                      opacity: Math.max(0.15, card3Vis),
                      transform: `translateY(${lerp(12, 0, card3Vis)}px)`,
                    }}
                    className="rounded-2xl bg-emerald-50/70 border border-emerald-400 p-4 flex flex-col justify-between shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-mono text-[11px] font-bold">
                          模式 03
                        </span>
                        <GitBranch className="w-4 h-4 text-emerald-700" />
                      </div>
                      <h3 className="text-[16px] font-bold text-emerald-950">
                        确定性 Workflow
                      </h3>
                      <p className="text-[12.5px] text-emerald-900 leading-relaxed">
                        步骤与验收标准固定的生产流水线（如 parseBudget 解析与代码可视化）。由 TypeScript 代码固定骨架、跳转与独立打回重写，不靠单次碰运气。
                      </p>
                    </div>
                    <div className="pt-2 border-t border-emerald-200 font-mono text-[11px] text-emerald-800">
                      本集实测：2 轮收敛 · {WORKFLOW_METRICS.totalTokens.toLocaleString()}t（${WORKFLOW_METRICS.totalCostUsd.toFixed(4)}）
                    </div>
                  </div>
                </div>

                {/* EP 05 Warm Handoff Banner */}
                <div
                  style={{
                    opacity: Math.max(0.2, bridgeVis),
                    transform: `translateY(${lerp(10, 0, bridgeVis)}px)`,
                  }}
                  className="rounded-2xl bg-stone-900 text-stone-100 p-4 flex items-center justify-between gap-6"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-[12px] font-mono text-amber-300 font-bold">
                      <Database className="w-3.5 h-3.5" />
                      COURSE FINALE · 带走这套三层坐标系，跟上未来任何 AI 演进
                    </div>
                    <p className="text-[12.5px] text-stone-200 leading-snug">
                      以后每周看到新模型、新工具或新框架，先问它在哪一层突破了瓶颈——不要被营销热词带偏：
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-stone-300">
                      <span className="px-2 py-0.5 rounded bg-stone-800 border border-stone-700">
                        ① 模型层：词表 / 推理 / 多模态 / 性价比
                      </span>
                      <span className="px-2 py-0.5 rounded bg-stone-800 border border-stone-700">
                        ② 上下文层：窗口 / 注意力 / KV 缓存 / 压缩
                      </span>
                      <span className="px-2 py-0.5 rounded bg-stone-800 border border-stone-700">
                        ③ Harness 编排层：工具阶梯 / MCP / Workflow / Eval
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onMarkChapterRead('07-extensions');
                      onNextChapter();
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-[13.5px] font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    <PlayCircle className="w-4 h-4" />
                    完成全课 · 回到 EP 01 总览
                  </button>
                </div>
              </div>
            </ActTransitionLayer>
          </div>
        );
      }}
    />
  );
}
