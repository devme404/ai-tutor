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
import { TraceViewer } from '../TraceViewer.tsx';
import { VisionEvalBoard } from '../VisionEvalBoard.tsx';
import { assetUrl } from '../../lib/assets.ts';
import { VISION_EVAL_METRICS, WORKFLOW_METRICS } from '../../data/derivedMetrics.ts';
import visionEvalData from '../../fixtures/05-vision-eval.json';
import { markLabExplored } from '../../lib/progress.ts';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import {
  ActBridgeCard,
  ActTransitionLayer,
  ExperimentPhaseBar,
} from './ExplainerPrimitives.tsx';
import { easeInOutCubic, easeOutCubic, lerp, seg } from './motion.ts';

export const EP04_DURATION = 92.0;

const EP04_ACTS: CanvasAct[] = [
  {
    id: 'vision-eval',
    label: '01 批量看图评测',
    badge: '实验 01',
    start: 0,
    end: 30.0,
    jumpTime: 0.5,
    modalTabId: 'vision',
  },
  {
    id: 'code-visual',
    label: '02 代码驱动可视化',
    badge: '实验 02',
    start: 30.0,
    end: 54.0,
    jumpTime: 30.5,
    modalTabId: 'visual',
  },
  {
    id: 'workflow',
    label: '03 确定性 Workflow',
    badge: '实验 03',
    start: 54.0,
    end: 78.0,
    jumpTime: 54.5,
    modalTabId: 'workflow',
  },
  {
    id: 'summary',
    label: '04 本集小结',
    badge: '小结',
    start: 78.0,
    end: 92.0,
    jumpTime: 78.5,
    modalTabId: 'quiz',
  },
];

const EP04_MODAL_TABS: CanvasModalTab[] = [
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

type Act1Phase = 'setup' | 'v1-run' | 'v2-run';
type Act2Mode = 'anti-pattern' | 'pattern';
type Act3Phase = 'setup' | 'round1-reject' | 'round2-pass';

function getCaptionEp04(t: number): string {
  if (t < 3.5) {
    return '承接 EP 03：批量审 15 张截图不能靠肉眼抽查“感觉还行”，先搭微型 Eval 看看提示词 v1 与 v2 的真实差距。';
  }
  if (t < 10.0) {
    return '先固定评测三件套：15 张脱敏截图、5 类英文枚举 + has_secret 真值表，以及严格纯 JSON.parse() 硬判分器。';
  }
  if (t < 18.5) {
    return `Prompt v1 只给了英文枚举却漏写禁代码块规则：13 张虽分类正确仍因输出 \`\`\`json 被严格解析拒收，仅 ${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} 通过（$${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)}）。`;
  }
  if (t < 30.0) {
    return `补上 3 行硬约束（禁代码块 + other 兜底 + has_secret 边界）后，v2 全量过关（${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} → ${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total}），总价反降至 $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}。`;
  }
  if (t < 33.5) {
    return '换个方向：生成带交互滑块的技术图表，该用生图模型，还是让大模型每次重写整份 HTML？';
  }
  if (t < 41.5) {
    return '反模式对照组：生图模型画图表文字易糊且不可交互；让 LLM 每次重写整份 HTML 则拖慢改图并把 Prefix Cache 打穿到 25%。';
  }
  if (t < 54.0) {
    return '正确解法：把确定性渲染引擎锁进固定系统前缀，模型只输出轻量 JSON 数据载荷，Prefix Cache 稳步升至 85% 且零布局漂移。';
  }
  if (t < 57.5) {
    return '步骤固定的生产线同样需要把骨架收归代码：parseBudget() 金额解析要 100% 拦住 $1,,000 与 NaN，不能靠一次碰运气。';
  }
  if (t < 63.0) {
    return '确定性 Workflow 用 TypeScript 代码固定「拆解 → 生成 → 独立严格审查」3 节点状态机，先定验收规则再执行。';
  }
  if (t < 70.5) {
    return '首轮执行到 Step #4 独立审查器：立刻抓出 [\\d,]* 放行 $1,,000 与 NaN 抛 TypeError 漏洞，返回 approved=false 打回重写。';
  }
  if (t < 78.0) {
    return `代码状态机自动回流到生成器 #2 补全 typeof 守卫与严格千分位正则，Step #6 审查通过，全流程 ${WORKFLOW_METRICS.totalTokens.toLocaleString()} tokens（$${WORKFLOW_METRICS.totalCostUsd.toFixed(4)}）。`;
  }
  return '单轮 Prompt+Schema、Agent 循环与确定性 Workflow 各有适用边界；下一集进入 EP 05，拆解中文词表、KV Cache 与推理隐形税。';
}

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
  const [act1Override, setAct1Override] = useState<'auto' | Act1Phase>('auto');
  const [act2Override, setAct2Override] = useState<'auto' | Act2Mode>('auto');
  const [act3Override, setAct3Override] = useState<'auto' | Act3Phase>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    act1Override !== 'auto' || act2Override !== 'auto' || act3Override !== 'auto';

  const clearOverrides = () => {
    setAct1Override('auto');
    setAct2Override('auto');
    setAct3Override('auto');
  };

  const resolveEffectiveCaptionTime = (t: number): number => {
    if (t < 30.0 && act1Override !== 'auto') {
      if (act1Override === 'setup') return 6.0;
      if (act1Override === 'v1-run') return 16.0;
      return 26.0;
    }
    if (t >= 30.0 && t < 54.0 && act2Override !== 'auto') {
      return act2Override === 'anti-pattern' ? 37.0 : 49.0;
    }
    if (t >= 54.0 && t < 78.0 && act3Override !== 'auto') {
      if (act3Override === 'setup') return 60.0;
      if (act3Override === 'round1-reject') return 68.5;
      return 75.5;
    }
    return t;
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 04"
      chapterTitle="多模态评测、代码可视化与确定性 Workflow"
      chapterSlug="05-extensions"
      duration={EP04_DURATION}
      acts={EP04_ACTS}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={(t) => getCaptionEp04(resolveEffectiveCaptionTime(t))}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 04 · 视觉评测与确定性 Workflow 实验室"
      modalSubtitle="核对 15 张截图评测明细、Code-Driven Visuals 页面与 parseBudget 打回重写轨迹"
      modalTabs={EP04_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 05 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'vision') {
          markLabExplored('vision-eval');
          return <VisionEvalBoard autoStartSweep={true} />;
        }
        if (tabId === 'visual') {
          return <CodeVisualEmbed />;
        }
        return <TraceViewer preset="workflow" initialDocIdx={0} initialVisibleSteps={4} />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t < 30.0) {
          const autoPhase: Act1Phase =
            t < 10.0 ? 'setup' : t < 18.5 ? 'v1-run' : 'v2-run';
          const phase = act1Override === 'auto' ? autoPhase : act1Override;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换实验阶段：</span>
              {(
                [
                  { id: 'setup', label: '先看评测条件', activeClass: 'bg-stone-900 text-white' },
                  { id: 'v1-run', label: '运行 Prompt v1', activeClass: 'bg-rose-700 text-white' },
                  { id: 'v2-run', label: '补规则跑 v2', activeClass: 'bg-emerald-700 text-white' },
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

        if (t < 54.0) {
          const autoMode: Act2Mode = t < 41.5 ? 'anti-pattern' : 'pattern';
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
                反模式：重写整页 HTML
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
                固定代码骨架 + JSON 数据
              </button>
            </div>
          );
        }

        if (t < 78.0) {
          const autoPhase: Act3Phase =
            t < 63.0 ? 'setup' : t < 70.5 ? 'round1-reject' : 'round2-pass';
          const phase = act3Override === 'auto' ? autoPhase : act3Override;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">查看状态机节点：</span>
              {(
                [
                  { id: 'setup', label: '1. 状态机骨架', activeClass: 'bg-stone-900 text-white' },
                  { id: 'round1-reject', label: '2. 首轮审查打回', activeClass: 'bg-rose-700 text-white' },
                  { id: 'round2-pass', label: '3. 二轮重写过关', activeClass: 'bg-emerald-700 text-white' },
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
              浏览 15 张图评测结果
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
      renderStage={(t, overrideProg, helpers) => {
        /* ---------------------------------------------------------------- */
        /*  ACT 1 (0 - 30.0s): 15-Image Vision Eval v1 -> v2                */
        /* ---------------------------------------------------------------- */
        const act1Phase: Act1Phase =
          act1Override !== 'auto'
            ? act1Override
            : t < 10.0
              ? 'setup'
              : t < 18.5
                ? 'v1-run'
                : 'v2-run';

        const v1Sweep =
          act1Phase === 'v1-run'
            ? act1Override === 'v1-run'
              ? easeOutCubic(overrideProg)
              : seg(t, 10.5, 15.5)
            : act1Phase === 'v2-run'
              ? 1
              : 0;
        const v1CheckedCount = Math.min(15, Math.floor(v1Sweep * 15 + 0.0001));
        const v1Done = act1Phase === 'v1-run' && (act1Override === 'v1-run' ? overrideProg >= 0.85 : t >= 15.5);

        const v2Sweep =
          act1Phase === 'v2-run'
            ? act1Override === 'v2-run'
              ? easeOutCubic(overrideProg)
              : seg(t, 20.5, 25.0)
            : 0;
        const v2CheckedCount = Math.min(15, Math.floor(v2Sweep * 15 + 0.0001));
        const v2Done = act1Phase === 'v2-run' && (act1Override === 'v2-run' ? overrideProg >= 0.85 : t >= 25.0);

        const act1Headline =
          act1Phase === 'setup'
            ? '搭建 15 图多模态 Eval 评测流水线'
            : act1Phase === 'v1-run'
              ? v1Done
                ? 'v1 首轮实测：13 张因代码块包裹解析失败'
                : 'Prompt v1 逐帧送检：严格 JSON.parse 硬判分中…'
              : v2Done
                ? `补全规则后 v2 全量过关：${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} → ${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total}`
                : 'Prompt v2 补全 3 条硬规则：逐帧重测中…';

        /* ---------------------------------------------------------------- */
        /*  ACT 2 (30.0 - 54.0s): Code-Driven Visuals & Prefix Cache        */
        /* ---------------------------------------------------------------- */
        const act2Mode: Act2Mode =
          act2Override !== 'auto'
            ? act2Override
            : t < 41.5
              ? 'anti-pattern'
              : 'pattern';

        const prefixPct =
          act2Mode === 'anti-pattern'
            ? 25
            : act2Override === 'pattern'
              ? Math.round(lerp(25, 85, easeInOutCubic(overrideProg)))
              : Math.round(
                  25 +
                    30 * easeInOutCubic(seg(t, 41.5, 44.5)) +
                    30 * easeInOutCubic(seg(t, 44.5, 48.0)),
                );
        const dynamicPct = 100 - prefixPct;

        /* ---------------------------------------------------------------- */
        /*  ACT 3 (54.0 - 78.0s): Deterministic Workflow (parseBudget)      */
        /* ---------------------------------------------------------------- */
        const act3Phase: Act3Phase =
          act3Override !== 'auto'
            ? act3Override
            : t < 63.0
              ? 'setup'
              : t < 70.5
                ? 'round1-reject'
                : 'round2-pass';

        const r1VisibleCount =
          act3Phase === 'setup'
            ? 3
            : act3Phase === 'round1-reject'
              ? act3Override === 'round1-reject'
                ? Math.max(1, Math.min(3, Math.ceil(overrideProg * 3)))
                : t < 64.5
                  ? 1
                  : t < 66.2
                    ? 2
                    : 3
              : 3;

        const r1Rejected =
          act3Phase === 'round1-reject'
            ? act3Override === 'round1-reject'
              ? overrideProg >= 0.65
              : t >= 66.2
            : act3Phase === 'round2-pass';

        const r2ActiveCount =
          act3Phase !== 'round2-pass'
            ? 0
            : act3Override === 'round2-pass'
              ? overrideProg < 0.4
                ? 1
                : 2
              : t < 72.5
                ? 1
                : 2;

        const r2Finished =
          act3Phase === 'round2-pass' &&
          (act3Override === 'round2-pass' ? overrideProg >= 0.72 : t >= 74.5);

        /* ---------------------------------------------------------------- */
        /*  ACT 4 (78.0 - 92.0s): Summary + EP 05 Bridge                    */
        /* ---------------------------------------------------------------- */
        const card1Vis = easeOutCubic(seg(t, 78.6, 79.4));
        const card2Vis = easeOutCubic(seg(t, 79.3, 80.1));
        const card3Vis = easeOutCubic(seg(t, 80.0, 80.8));
        const bridgeVis = easeOutCubic(seg(t, 81.2, 82.2));

        return (
          <div className="relative h-full w-full">
            {/* ============================================================ */}
            {/* ACT 1: 15-Image Vision Eval v1 -> v2                         */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={0} end={30.0}>
              {act1Override === 'auto' && (
                <ActBridgeCard
                  t={t}
                  start={0}
                  bridgeEnd={3.5}
                  eyebrow="ACT 01 · 多模态 EVAL 搭建"
                  fromHook="承接 EP 03 · 任务变成批量审 15 张截图，不能靠肉眼抽查“感觉还行”，得先搭微型 Eval"
                  question="同样 15 张截图：未加硬约束的提示词 v1 vs 补全规则的 v2，通过率差多少？"
                  setupChips={[
                    '数据集：15 张脱敏截图',
                    '真值：5 类英文枚举 + has_secret',
                    '硬判分：严格纯 JSON.parse',
                  ]}
                  accent="amber"
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                {/* Header + Phase Bar */}
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EXPERIMENT 04-A · 05-VISION-EVAL.JSON (15 张批量视觉分类与脱敏检查)
                    </div>
                    <h2 className="text-[23px] font-bold text-stone-900 mt-0.5 truncate">
                      {act1Headline}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '3.5s 搭三件套', seekTo: 4.0 },
                        { id: 'v1-run', label: '10.0s 跑 Prompt v1', seekTo: 10.5 },
                        { id: 'v2-run', label: '18.5s 补规则跑 v2', seekTo: 19.0 },
                      ]}
                      activePhaseId={act1Phase}
                      onSeekPhase={(sec) => {
                        clearOverrides();
                        helpers.seek(sec);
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
                  {/* Left: 3 Building Blocks (in setup) + 15-Tile Matrix */}
                  <div className="col-span-7 rounded-2xl bg-white border border-stone-200 p-3.5 flex flex-col justify-between min-h-0">
                    <div className="flex items-center justify-between text-[12.5px] font-bold text-stone-900">
                      <span className="flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-stone-600" />
                        {VISION_EVAL_METRICS.v2.total} 张截图样本矩阵（#01 – #15）
                      </span>
                      <span className="font-mono text-[11.5px] text-stone-500">
                        {act1Phase === 'setup'
                          ? '全量待测 · 等待注入 Prompt'
                          : act1Phase === 'v1-run'
                            ? v1Done
                              ? `${VISION_EVAL_METRICS.v1.score} PASS / ${VISION_EVAL_METRICS.v1.total - VISION_EVAL_METRICS.v1.score} FAIL (严格 JSON.parse 拒收代码块)`
                              : `逐帧扫过：已判 ${v1CheckedCount} / 15`
                            : v2Done
                              ? `${VISION_EVAL_METRICS.v2.score} PASS / 0 FAIL`
                              : `v2 翻绿重测：${v2CheckedCount} / 15`}
                      </span>
                    </div>

                    {act1Phase === 'setup' && (
                      <div className="grid grid-cols-3 gap-2 my-1.5">
                        <div className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1.5">
                          <div className="text-[10.5px] font-mono font-bold text-stone-500">
                            ① 测试集
                          </div>
                          <div className="text-[11.5px] font-semibold text-stone-800 truncate">
                            15 张多类脱敏截图
                          </div>
                        </div>
                        <div className="rounded-lg bg-stone-50 border border-stone-200 px-2.5 py-1.5">
                          <div className="text-[10.5px] font-mono font-bold text-stone-500">
                            ② 真值表
                          </div>
                          <div className="text-[11.5px] font-semibold text-stone-800 truncate">
                            5 类英文枚举 + has_secret
                          </div>
                        </div>
                        <div className="rounded-lg bg-amber-50/70 border border-amber-200 px-2.5 py-1.5">
                          <div className="text-[10.5px] font-mono font-bold text-amber-800">
                            ③ 硬判分器
                          </div>
                          <div className="text-[11.5px] font-semibold text-amber-950 truncate">
                            严格纯 JSON.parse()
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-5 gap-2 flex-1 content-center py-1">
                      {VISION_TILES.map((tile, idx) => {
                        const isV2Checked =
                          act1Phase === 'v2-run' && idx < v2CheckedCount;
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
                            ? 'bg-emerald-50/80 border-emerald-400 ring-1 ring-amber-300'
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
                        {act1Phase === 'setup'
                          ? '先把评测集、真值与严格判分函数锁定，再依次送入 v1 与 v2。'
                          : act1Phase === 'v1-run'
                            ? 'v1 虽能看懂画面，但 13 张包了 Markdown 代码块导致严格解析失败。'
                            : v2Done
                              ? `总分 ${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} → ${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total} · 费用反降（$${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)} → $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}）`
                              : '补全 3 条硬规则后重新批量送检 15 张截图…'}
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
                        典型样本：#03 报错调试截图
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[11px] font-semibold">
                        真值 has_secret: true
                      </span>
                    </div>

                    <div className="h-[148px] rounded-xl overflow-hidden border border-stone-200 bg-stone-900 shrink-0">
                      <img
                        src={assetUrl('/assets/vision-pack/03.png')}
                        alt="第 03 号报错截图样本"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {act1Phase === 'setup' && (
                      <div className="flex-1 rounded-xl bg-stone-50 border border-stone-200 p-3 flex flex-col justify-between text-[12px] text-stone-700">
                        <div className="font-bold text-stone-900">
                          Ground Truth 考题设计（以 #03 为例）：
                        </div>
                        <div className="font-mono text-[11px] bg-white border border-stone-200 rounded-lg p-2 space-y-1 text-stone-700">
                          <div>
                            category: <span className="text-amber-800">error_screenshot | whiteboard | receipt | chart | other</span>
                          </div>
                          <div>
                            has_secret: <span className="text-rose-700 font-bold">true</span>（画面含明文 sk-… 调试头）
                          </div>
                        </div>
                        <div className="text-[11.5px] text-stone-500">
                          判分逻辑：先执行 <code className="font-mono">JSON.parse(raw)</code>，任何多余 Markdown 围栏直接判 0 分。
                        </div>
                      </div>
                    )}

                    {act1Phase === 'v1-run' && (
                      <div className="flex-1 rounded-xl bg-rose-50/70 border border-rose-200 p-3 flex flex-col justify-between text-[12px]">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-rose-900">
                            Prompt v1（缺少格式与密钥硬规则）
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
                            Prompt v2 补全的 3 行核心 Diff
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
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ============================================================ */}
            {/* ACT 2 (30.0 - 54.0s): Code-Driven Visuals & Prefix Cache     */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={30.0} end={54.0}>
              {act2Override === 'auto' && (
                <ActBridgeCard
                  t={t}
                  start={30.0}
                  bridgeEnd={33.5}
                  eyebrow="ACT 02 · 代码画图与缓存分层"
                  fromHook="刚刚是「看图转 JSON」；反过来要「生成精确技术图表与交互滑块」，用生图模型还是代码？"
                  question="复杂图表每次都让 LLM 重写整份 HTML，为什么会拖慢改图并打穿前缀缓存？"
                  setupChips={[
                    '任务：可交互技术画布',
                    '对照：整页 HTML 重写 vs 固定渲染器 + JSON 数据',
                  ]}
                  accent="blue"
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EXPERIMENT 04-B · CODE-DRIVEN VISUALS 与 PREFIX CACHE 分层
                    </div>
                    <h2 className="text-[23px] font-bold text-stone-900 mt-0.5 truncate">
                      {act2Mode === 'anti-pattern'
                        ? '反模式：生图标签模糊 & 整页 HTML 重写打穿前缀缓存'
                        : '工程解：锁定代码渲染骨架，模型只输出轻量 JSON 数据'}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'anti-pattern', label: '33.5s 反模式对照', seekTo: 34.0 },
                        { id: 'pattern', label: '41.5s 固定骨架 + JSON', seekTo: 42.0 },
                      ]}
                      activePhaseId={act2Mode}
                      onSeekPhase={(sec) => {
                        clearOverrides();
                        helpers.seek(sec);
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
                  {/* Left: Anti-pattern (Diffusion blur + Full HTML rewrite) */}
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
                          反模式：生图模型 / 重写整份 HTML
                        </span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                          Cache 25%
                        </span>
                      </div>

                      {/* Diffusion blur simulation box */}
                      <div className="rounded-xl bg-stone-900 text-stone-100 p-3 border border-stone-700 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
                          <span>1. Diffusion 生图画技术图</span>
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
                        <strong className="text-rose-900">2. 每次重写 600 行 HTML：</strong>
                        改一个数值或滑块就要重吐整份页面，输出 Token 暴增、布局随机漂移，且动态前缀打穿 Prefix Cache。
                      </div>
                    </div>

                    <div className="text-[11.5px] font-mono text-rose-700 pt-2 border-t border-stone-100">
                      改图慢 · 易截断 · 无法稳定复用前缀缓存
                    </div>
                  </div>

                  {/* Right: Pattern (Locked Code Renderer + JSON Data) */}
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
                          工程模式：确定性代码画布 + JSON 数据
                        </span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {act2Mode === 'pattern' ? `Cache ${prefixPct}%` : '待切换'}
                        </span>
                      </div>

                      <div className="rounded-xl bg-stone-900 text-stone-100 p-3 border border-stone-700 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
                          <span className="flex items-center gap-1">
                            <FileJson className="w-3.5 h-3.5 text-emerald-400" />
                            LLM 仅输出结构化 JSON（极短输出）
                          </span>
                          <span className="text-emerald-300">零布局漂移</span>
                        </div>
                        <pre className="font-mono text-[11px] text-emerald-300 leading-snug overflow-hidden">
                          {`{\n  "title": "Prompt Cache TTFT",\n  "missMs": 1420, "hitMs": 380, "sliderMax": 100\n}`}
                        </pre>
                      </div>

                      <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-3 text-[12px] text-stone-700 leading-relaxed">
                        <strong className="text-emerald-950">确定性组件负责绘制：</strong>
                        坐标轴、文字标注、交互滑块全固化在前端代码中；系统规范前缀保持不变，缓存命中率沿 25% → 55% → 85% 稳步爬升。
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
            {/* ACT 3 (54.0 - 78.0s): Deterministic Workflow (parseBudget)   */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={54.0} end={78.0}>
              {act3Override === 'auto' && (
                <ActBridgeCard
                  t={t}
                  start={54.0}
                  bridgeEnd={57.5}
                  eyebrow="ACT 03 · 确定性 WORKFLOW"
                  fromHook="把确定性骨架收归代码的思路，同样适合步骤固定的多节点生产线"
                  question="必须 100% 校验过关的解析流水线，为什么不能只靠大模型一次碰运气？"
                  setupChips={[
                    '任务：parseBudget() 金额解析',
                    '难点：拦截 $1,,000 与 NaN',
                    '骨架：3 节点 TS 状态机',
                  ]}
                  accent="emerald"
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EXPERIMENT 04-C · 05-WORKFLOW-TRACE.JSON (PARSEBUDGET 状态机实录)
                    </div>
                    <h2 className="text-[23px] font-bold text-stone-900 mt-0.5 truncate">
                      {act3Phase === 'setup'
                        ? '确定性 Workflow：先用 TypeScript 写死 3 节点状态机'
                        : act3Phase === 'round1-reject'
                          ? '首轮检查（Step #4）：独立审查器拦截 $1,,000 与 NaN 漏洞'
                          : r2Finished
                            ? '二轮定向重写过关（Step #6）：approved=true 闭环收敛'
                            : '触发打回回流：生成器 #2 与审查器 #2 执行中…'}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '57.5s 状态机骨架', seekTo: 58.0 },
                        { id: 'round1-reject', label: '63.0s 首轮审查打回', seekTo: 63.5 },
                        { id: 'round2-pass', label: '70.5s 二轮重写过关', seekTo: 71.0 },
                      ]}
                      activePhaseId={act3Phase}
                      onSeekPhase={(sec) => {
                        clearOverrides();
                        helpers.seek(sec);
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
                  {/* Row 1: Fixed 3 TS Nodes (Setup + Round 1) */}
                  <div className="grid grid-cols-3 gap-3.5">
                    {WORKFLOW_ROUND1_NODES.map((node, idx) => {
                      const active = idx < r1VisibleCount;
                      const isRejectCard =
                        node.role === 'rev1' && r1Rejected;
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
                              <span>
                                {act3Phase === 'setup' ? `NODE ${idx + 1} · IDLE` : node.stepLabel}
                              </span>
                              <span>{act3Phase === 'setup' ? 'TS 固定节点' : node.cost}</span>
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
                              {act3Phase === 'setup'
                                ? idx === 0
                                  ? '把需求拆解成结构化 JSON 规则与边界测试清单。'
                                  : idx === 1
                                    ? '只负责按规格填空生成 parseBudget(raw) 函数代码。'
                                    : '独立审查边界漏洞，未过关则由 TS 代码打回重写。'
                                : node.summary}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Loopback Banner + Round 2 Row (HIDDEN during setup & round1-reject!) */}
                  {act3Phase === 'setup' && (
                    <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3 flex items-center justify-between text-[12px] text-stone-600">
                      <span className="flex items-center gap-2 font-mono">
                        <GitBranch className="w-4 h-4 text-emerald-700" />
                        TS 骨架控制流：拆解 Spec → while (!review.approved) &#123; 生成代码 → 独立审查 &#125;
                      </span>
                      <span className="font-semibold text-stone-700">
                        重试上限与跳转条件全由代码硬编码
                      </span>
                    </div>
                  )}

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
                          {act3Phase === 'setup'
                            ? '契约要求：parseBudget("$1,250.50") → 1250.5；必须拦截 "$1,,000" 与 NaN / null'
                            : act3Phase === 'round1-reject'
                              ? 'Step #4 独立校验器打回：拒绝宽松 [\\d,]* 正则与 raw.trim() 引发的 TypeError'
                              : r2Finished
                                ? `Step #6 校验通过（approved=true）：累计 ${WORKFLOW_METRICS.totalTokens.toLocaleString()} tokens · $${WORKFLOW_METRICS.totalCostUsd.toFixed(4)}（$${WORKFLOW_METRICS.totalCostUsd.toFixed(6)}）`
                                : '节点 2 生成器 #2 正在写入严格千分位正则与类型守卫…'}
                        </span>
                      </div>
                      <div className="text-[12px] text-stone-300 font-mono truncate">
                        {act3Phase === 'setup'
                          ? 'function parseBudget(raw: string): number  // 非法输入或负数一律 throw new Error()'
                          : act3Phase === 'round1-reject'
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
            {/* ACT 4 (78.0 - 92.0s): 3-Column Decision Matrix + EP 05 Bridge */}
            {/* ============================================================ */}
            <ActTransitionLayer t={t} start={78.0} end={92.0} isLast>
              <div className="h-full flex flex-col justify-between gap-3.5 py-1">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EP 04 SUMMARY · 三种编排模式工程选型对照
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
                        适合批量看图打标、分类提取与轻量 JSON 数据填充。先用微型 Eval 固定真值与硬判分，再用 3 条边界规则锁住 100% 通过率。
                      </p>
                    </div>
                    <div className="pt-2 border-t border-stone-100 font-mono text-[11px] text-amber-800">
                      本集实测：2/15 → 15/15 · $0.0079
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
                        适合排障路径事先未知的编程定位与外部检索任务（EP 03）。必须搭配输出截断护栏、局部补丁与人工确认闸门，防止上下文雪球失控。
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
                      本集实测：2 轮收敛 · {WORKFLOW_METRICS.totalTokens.toLocaleString()}t
                    </div>
                  </div>
                </div>

                {/* EP 05 Bridge Banner */}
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
                      NEXT EPISODE BRIDGE · 下一集 EP 05 揭秘底层账单真相
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-stone-200">
                      <span className="px-2 py-0.5 rounded bg-stone-800 border border-stone-700">
                        1. 为什么中文词表会让输入 Token 翻倍？
                      </span>
                      <span className="px-2 py-0.5 rounded bg-stone-800 border border-stone-700">
                        2. EP 02 90% 缓存折扣背后的 GPU KV Cache
                      </span>
                      <span className="px-2 py-0.5 rounded bg-stone-800 border border-stone-700">
                        3. 盲测 Q4 中隐藏在思考链里的 Reasoning 税
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onMarkChapterRead('05-extensions');
                      onNextChapter();
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-[13.5px] font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    <PlayCircle className="w-4 h-4" />
                    进入 EP 05：模型底座与推理成本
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
