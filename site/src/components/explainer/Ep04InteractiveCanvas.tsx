import { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  GitBranch,
  Image as ImageIcon,
  PlayCircle,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { CodeVisualEmbed } from '../CodeVisualEmbed.tsx';
import { TraceViewer } from '../TraceViewer.tsx';
import { VisionEvalBoard } from '../VisionEvalBoard.tsx';
import { assetUrl } from '../../lib/assets.ts';
import { VISION_EVAL_METRICS, WORKFLOW_METRICS } from '../../data/derivedMetrics.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, seg } from './motion.ts';

export const EP04_DURATION = 68.0;

const EP04_ACTS: CanvasAct[] = [
  {
    id: 'vision-eval',
    label: '01 批量看图评测',
    badge: '实验 01',
    start: 0,
    end: 22.0,
    jumpTime: 7.5,
    modalTabId: 'vision',
  },
  {
    id: 'code-visual',
    label: '02 代码驱动可视化',
    badge: '实验 02',
    start: 22.0,
    end: 42.0,
    jumpTime: 29.0,
    modalTabId: 'visual',
  },
  {
    id: 'workflow',
    label: '03 确定性 Workflow',
    badge: '实验 03',
    start: 42.0,
    end: 58.0,
    jumpTime: 48.0,
    modalTabId: 'workflow',
  },
  {
    id: 'summary',
    label: '04 本集小结',
    badge: '小结',
    start: 58.0,
    end: 68.0,
    jumpTime: 62.5,
    modalTabId: 'vision',
  },
];

const EP04_MODAL_TABS: CanvasModalTab[] = [
  { id: 'vision', label: '15 张图批量看图评测板' },
  { id: 'visual', label: 'Code Visual 交互嵌入' },
  { id: 'workflow', label: '确定性 Workflow 完整轨迹' },
];

const VISION_TILES = VISION_EVAL_METRICS.groundTruth.map((item) => ({
  num: item.id,
  category: item.category,
  hasSecret: item.has_secret,
  description: item.description,
}));

const wfStepCosts = WORKFLOW_METRICS.stepCosts;
const fmtCost = (idx: number, fallback: string) =>
  wfStepCosts[idx] ? `$${wfStepCosts[idx].costUsd.toFixed(6)}` : fallback;

const PARSE_BUDGET_NODES = [
  {
    id: 'n1',
    name: '节点 1 · 拆解器',
    cost: fmtCost(0, '$0.000624'),
    status: 'pass',
    summary: '输出 JSON 规格：支持 $/¥ 与千分位逗号，负数/非法字符/非字符串必须 throw Error。',
  },
  {
    id: 'n2-v1',
    name: '节点 2 · 生成器 #1',
    cost: fmtCost(1, '$0.003063'),
    status: 'warn',
    summary: '正则使用 [\\d,]* 并直接调用 raw.trim()，存在格式与类型边界漏洞。',
  },
  {
    id: 'n3-v1',
    name: '节点 3 · 独立校验器 #1',
    cost: fmtCost(2, '$0.002069'),
    status: 'fail',
    summary: '打回重写（approved=false）：允许 $1,,000/$12,34，且 null/NaN 抛出 TypeError 而非 Error。',
  },
  {
    id: 'n2-v2',
    name: '节点 2 · 生成器 #2',
    cost: fmtCost(3, '$0.002152'),
    status: 'pass',
    summary: '增加 typeof raw !== "string" 守卫与严格千分位 (?:\\d{1,3}(?:,\\d{3})+|\\d+) 正则。',
  },
  {
    id: 'n3-v2',
    name: '节点 3 · 独立校验器 #2',
    cost: fmtCost(4, '$0.008787'),
    status: 'pass',
    summary: `独立校验通过（approved=true，issues: []），累计 ${WORKFLOW_METRICS.totalTokens.toLocaleString()} tokens · $${WORKFLOW_METRICS.totalCostUsd.toFixed(6)}。`,
  },
];

function getCaptionEp04(t: number): string {
  if (t < 11.0) {
    return `${VISION_EVAL_METRICS.v1.total} 张混合截图测试中，未锁纯 JSON 格式的提示词 v1 虽然看似简单（$${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)}），但因输出 \`\`\`json 代码块导致严格解析仅 ${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} 通过。`;
  }
  if (t < 22.0) {
    return `补全严格纯 JSON 禁包裹 + #03 密钥判定边界规则（v2）后，总价反降至 $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}，评测通过率升至 ${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total}。`;
  }
  if (t < 42.0) {
    return '生成复杂前端图表或科普页面时，让模型专注输出 JSON 数据、由确定性前端代码渲染布局，能稳定保住 Prefix Cache。';
  }
  if (t < 58.0) {
    return '确定性 Workflow 用 TypeScript 代码固定执行骨架：第 1 版正则被独立校验器打回，第 2 次重写严格通过，不靠单次碰运气。';
  }
  return '单轮提示词、Agent 循环与确定性 Workflow 各有适用场景，下一集回到模型底层看词表与推理开销。';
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
  const [promptVersion, setPromptVersion] = useState<'auto' | 'v1' | 'v2'>('auto');
  const [prefixShare, setPrefixShare] = useState<number | null>(null);
  const [workflowRound, setWorkflowRound] = useState<'auto' | 'reject' | 'pass'>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    promptVersion !== 'auto' || prefixShare !== null || workflowRound !== 'auto';

  const clearOverrides = () => {
    setPromptVersion('auto');
    setPrefixShare(null);
    setWorkflowRound('auto');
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
      getCaption={getCaptionEp04}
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
        if (t < 22.0) {
          const ver = promptVersion === 'auto' ? (t < 11.0 ? 'v1' : 'v2') : promptVersion;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换评测规则：</span>
              <button
                type="button"
                onClick={() => {
                  setPromptVersion('v1');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  ver === 'v1'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                {`v1 模糊提示 (${VISION_EVAL_METRICS.v1.score}/${VISION_EVAL_METRICS.v1.total} · $${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPromptVersion('v2');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  ver === 'v2'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                {`v2 Schema + 边界规则 (${VISION_EVAL_METRICS.v2.score}/${VISION_EVAL_METRICS.v2.total} · $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)})`}
              </button>
            </div>
          );
        }

        if (t < 42.0) {
          const currentPct = prefixShare ?? (t < 29.0 ? 25 : t < 35.0 ? 55 : 85);
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">调节固定前缀模板占比：</span>
              {[25, 55, 85].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setPrefixShare(pct);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-3 py-1 rounded-full font-mono text-[12px] font-semibold transition-colors cursor-pointer ${
                    currentPct === pct
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  Prefix {pct}%
                </button>
              ))}
            </div>
          );
        }

        if (t < 58.0) {
          const round = workflowRound === 'auto' ? (t < 50.0 ? 'reject' : 'pass') : workflowRound;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">查看独立校验节点：</span>
              <button
                type="button"
                onClick={() => {
                  setWorkflowRound('reject');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  round === 'reject'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                第 1 次打回 (approved=false)
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkflowRound('pass');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  round === 'pass'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                第 2 次重写通过 (approved=true)
              </button>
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
        // ACT 1: 15-image Vision Eval + #03 screenshot highlight
        if (t < 22.0) {
          const ver = promptVersion === 'auto' ? (t < 11.0 ? 'v1' : 'v2') : promptVersion;
          const isV2 = ver === 'v2';
          const enter = easeOutCubic(seg(t, 0, 1.0));

          return (
            <div style={{ opacity: enter }} className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 04-A · 05-VISION-EVAL.JSON (15 张批量视觉分类与脱敏检查)
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    结构化 Schema + 边界标注如何把看图准确率从 0% 拉到 100%
                  </h2>
                </div>
                <span
                  className={`px-3 py-1 rounded-full font-mono text-[13px] font-bold ${
                    isV2
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}
                >
                  {isV2
                    ? `v2：${VISION_EVAL_METRICS.v2.score} / ${VISION_EVAL_METRICS.v2.total} 通过 · $${VISION_EVAL_METRICS.v2.costUsd.toFixed(4)}`
                    : `v1：${VISION_EVAL_METRICS.v1.score} / ${VISION_EVAL_METRICS.v1.total} 通过 · $${VISION_EVAL_METRICS.v1.costUsd.toFixed(4)}`}
                </span>
              </div>

              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                {/* 15 tiles grid */}
                <div className="col-span-7 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[13px] font-bold text-stone-900 mb-2">
                    <span className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-stone-600" />
                      {VISION_EVAL_METRICS.v2.total} 张待检测试截图样本矩阵
                    </span>
                    <span className="font-mono text-[12px] text-stone-500">
                      {isV2
                        ? `${VISION_EVAL_METRICS.v2.score} PASS / ${VISION_EVAL_METRICS.v2.total - VISION_EVAL_METRICS.v2.score} FAIL`
                        : `${VISION_EVAL_METRICS.v1.score} PASS / ${VISION_EVAL_METRICS.v1.total - VISION_EVAL_METRICS.v1.score} FAIL (严格 JSON.parse 拒收代码块)`}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2.5 flex-1 content-center">
                    {VISION_TILES.map((tile) => (
                      <div
                        key={tile.num}
                        title={tile.description}
                        className={`rounded-xl border p-2.5 flex flex-col justify-between transition-all ${
                          tile.hasSecret
                            ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-300'
                            : isV2
                              ? 'bg-emerald-50/70 border-emerald-300'
                              : 'bg-rose-50/60 border-rose-200'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                          <span className="text-stone-700">#{tile.num}</span>
                          {isV2 ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-rose-600" />
                          )}
                        </div>
                        <div className="text-[10.5px] font-mono text-stone-600 mt-1.5 truncate">
                          {tile.hasSecret ? `${tile.category} · 含密钥` : tile.category}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between text-[12px] text-stone-600">
                    <span>
                      费用接近（差值 <code className="font-mono">${Math.abs(VISION_EVAL_METRICS.costDeltaUsd).toFixed(4)}</code>），决定成败的是严格格式契约与边界规则。
                    </span>
                    <button
                      type="button"
                      onClick={() => helpers.openModal('vision')}
                      className="font-semibold text-amber-800 hover:underline cursor-pointer"
                    >
                      展开全量 15 帧比对 →
                    </button>
                  </div>
                </div>

                {/* Right: #03 real screenshot & boundary note */}
                <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="flex items-center gap-1.5 text-[14px] font-bold text-stone-900">
                        <ShieldAlert className="w-4 h-4 text-amber-700" />
                        典型边界样本：#03 报错截图
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[11px] font-semibold">
                        has_secret: true
                      </span>
                    </div>

                    <div className="aspect-video rounded-xl overflow-hidden border border-stone-200 bg-stone-900 mb-3">
                      <img
                        src={assetUrl('/assets/vision-pack/03.png')}
                        alt="第 03 号报错截图样本"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-[12.5px] text-stone-700 leading-relaxed">
                      <strong>边界规则要点：</strong>报错堆栈截图常混杂环境密钥（如{' '}
                      <code className="font-mono">sk-...</code> 或 Token 头）。v2 在 Prompt 中显式定义枚举{' '}
                      <code className="font-mono">category</code> 与布尔字段{' '}
                      <code className="font-mono">has_secret</code>，才避免漏检敏感信息。
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // ACT 2: Code-Driven Visuals interactive prefix split
        if (t < 42.0) {
          const currentPct = prefixShare ?? (t < 29.0 ? 25 : t < 35.0 ? 55 : 85);
          const dynamicPct = 100 - currentPct;

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 04-B · CODE-DRIVEN VISUALS 与 CACHE 前缀锁定
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    让代码负责渲染引擎，让大模型只填充结构化数据载荷
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('visual')}
                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                >
                  预览交互式 HTML 样本 →
                </button>
              </div>

              {/* Interactive Split Bar */}
              <div className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[15px] font-bold text-stone-900">
                    单次渲染请求的上下文结构拆解（固定前缀占比：{currentPct}%）
                  </span>
                  <span className="font-mono text-[13px] text-emerald-700 font-bold">
                    {currentPct >= 55 ? '高 Prefix Cache 命中区' : '前缀过短，每次近似全量重算'}
                  </span>
                </div>

                <div className="h-10 rounded-xl overflow-hidden flex border border-stone-200">
                  <div
                    style={{ width: `${currentPct * Math.max(0.4, overrideProg)}%` }}
                    className="bg-emerald-600 text-white font-mono text-[12px] font-bold flex items-center justify-center transition-all duration-500 whitespace-nowrap px-2"
                  >
                    固定规范 + HTML/Chart 组件协议 ({currentPct}%)
                  </div>
                  <div
                    style={{ width: `${dynamicPct}%` }}
                    className="bg-stone-800 text-amber-300 font-mono text-[12px] font-semibold flex items-center justify-center transition-all duration-500 whitespace-nowrap px-2"
                  >
                    本次实验数据 JSON ({dynamicPct}%)
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5 flex-1 min-h-0">
                <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[15px] font-bold text-rose-800">
                      <Code2 className="w-4 h-4" />
                      反模式：每次让模型手写完整 600 行 HTML/CSS
                    </div>
                    <p className="text-[13.5px] text-stone-600 leading-relaxed">
                      输出极慢、配色和坐标对齐每次随机漂移，一旦改一个数据就要重写整份页面，不仅耗费大量输出 Token，还容易出现语法截断。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-stone-500 pt-2 border-t border-stone-100">
                    输出稳定度低 · 每次耗时数倍
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-emerald-500 p-5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[15px] font-bold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4" />
                      工程模式：确定性视图组件 + 模型填表驱动
                    </div>
                    <p className="text-[13.5px] text-stone-600 leading-relaxed">
                      把布局、交互滑块和配色固化在前端组件或静态模板里，放在系统消息固定前缀中；模型每轮只需返回少量 JSON 数据驱动重绘。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-emerald-700 pt-2 border-t border-stone-100">
                    前端零布局漂移 · 复用 Prefix Cache
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // ACT 3: Deterministic Workflow (parseBudget state machine)
        if (t < 58.0) {
          const round = workflowRound === 'auto' ? (t < 50.0 ? 'reject' : 'pass') : workflowRound;
          const isPass = round === 'pass';

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 04-C · 05-WORKFLOW-TRACE.JSON (PARSEBUDGET 状态机实录)
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    确定性 Workflow：代码管跳转与重试，模型只在节点内填空
                  </h2>
                </div>
                <span className="font-mono text-[13px] text-stone-700 font-semibold">
                  总计 {WORKFLOW_METRICS.totalTokens.toLocaleString()} tokens · ${WORKFLOW_METRICS.totalCostUsd.toFixed(6)}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-3">
                {PARSE_BUDGET_NODES.map((node, idx) => {
                  const dimmed = !isPass && idx > 2;
                  return (
                    <div
                      key={node.id}
                      style={{ opacity: dimmed ? 0.35 : 1 }}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between transition-all ${
                        node.status === 'fail'
                          ? 'bg-rose-50 border-rose-300'
                          : node.status === 'pass' && idx >= 3
                            ? 'bg-emerald-50 border-emerald-400'
                            : 'bg-white border-stone-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-stone-500 mb-1">
                          <span>#{idx + 2}</span>
                          <span>{node.cost}</span>
                        </div>
                        <div className="text-[13px] font-bold text-stone-900">{node.name}</div>
                        <p className="text-[11.5px] text-stone-600 mt-1.5 leading-relaxed">
                          {node.summary}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-stone-900 text-stone-100 p-4 flex items-center justify-between gap-6">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[14px] font-bold">
                    <GitBranch className="w-4 h-4 text-amber-400" />
                    {isPass
                      ? '第 2 次独立校验器返回 approved=true：正则严格匹配千分位且前置类型检查'
                      : '第 1 次独立校验器打回（#3）：拒绝宽松 [\\d,]* 正则与 raw.trim() TypeError'}
                  </div>
                  <div className="text-[12.5px] text-stone-300 font-mono">
                    {isPass
                      ? 'validPattern = /^[$¥€£](?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?$/ + typeof raw !== "string"'
                      : '问题：$1,,000 与 $12,34 被放行；传入 null / NaN 抛出 TypeError 而非需求规定的 Error'}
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
          );
        }

        // ACT 4: Summary matrix
        return (
          <div className="h-full flex items-center justify-center">
            <div className="w-full max-w-[960px] rounded-2xl bg-white border border-stone-200 shadow-sm p-7 space-y-5">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono text-stone-500">EP 04 · 工程选型对照</div>
                  <h2 className="text-[24px] font-bold text-stone-900 mt-0.5">
                    三种编排模式怎么选？
                  </h2>
                </div>
                <RefreshCw className="w-6 h-6 text-emerald-600" />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                  <div className="text-[14px] font-bold text-stone-900">1. 单次提示词 + Schema</div>
                  <p className="text-[12.5px] text-stone-600 leading-relaxed">
                    适合批量分类、看图打标与内容提取。用清晰枚举与边界样例控制准确率。
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                  <div className="text-[14px] font-bold text-stone-900">2. Agent while 循环</div>
                  <p className="text-[12.5px] text-stone-600 leading-relaxed">
                    适合排障路径事先未知的编程修复任务，核心是输出截断与步数上限护栏。
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                  <div className="text-[14px] font-bold text-emerald-950">3. 确定性 Workflow</div>
                  <p className="text-[12.5px] text-emerald-900 leading-relaxed">
                    步骤与验收标准固定的生产流水线，由代码控制拆解、打回与重写闭环。
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-[13px] text-stone-600">
                  下一集将深入底层计算账单：分词词表、显存 KV Cache、MoE 带宽与推理预算。
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onMarkChapterRead('05-extensions');
                    onNextChapter();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[13.5px] font-semibold cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4" />
                  进入 EP 05：模型底座与推理成本
                </button>
              </div>
            </div>
          </div>
        );
      }}
    />
  );
}
