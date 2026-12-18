import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCopy,
  Layers,
  PlayCircle,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { CostSimulator } from '../CostSimulator.tsx';
import { TraceViewer } from '../TraceViewer.tsx';
import { WeekendMapStage } from '../stages/ExtraStages.tsx';
import { HARNESS_METRICS, VIBE_SPEC_METRICS } from '../../data/derivedMetrics.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  ActBridgeCard,
  ActTransitionLayer,
  ExperimentPhaseBar,
  type ExperimentPhaseItem,
} from './ExplainerPrimitives.tsx';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, clamp, seg } from './motion.ts';

export const EP01_DURATION = 84.0;

const EP01_ACTS: CanvasAct[] = [
  {
    id: 'compare',
    label: '01 人工复制 vs Agent 闭环',
    badge: '真实样本',
    start: 0,
    end: 26.0,
    jumpTime: 0.5,
    modalTabId: 'opencode',
  },
  {
    id: 'loop',
    label: '02 while 循环骨架',
    badge: '核心机制',
    start: 26.0,
    end: 48.0,
    jumpTime: 26.5,
    modalTabId: 'opencode',
  },
  {
    id: 'cost-map',
    label: '03 成本差异与 6 集路线',
    badge: '实验对比',
    start: 48.0,
    end: 72.0,
    jumpTime: 48.5,
    modalTabId: 'cost',
  },
  {
    id: 'summary',
    label: '04 本集小结',
    badge: '小结',
    start: 72.0,
    end: 84.0,
    jumpTime: 72.5,
    modalTabId: 'map',
  },
];

const EP01_MODAL_TABS: CanvasModalTab[] = [
  { id: 'opencode', label: 'OpenCode 修 Bug 原始轨迹' },
  { id: 'cost', label: '多轮账单模拟器' },
  { id: 'map', label: '全课程 6 集路线图' },
];

const ACT1_PHASES: ExperimentPhaseItem[] = [
  { id: 'setup', label: '1. 实验条件', seekTo: 0.5 },
  { id: 'manual', label: '2. 人工搬运', seekTo: 3.5 },
  { id: 'agent', label: '3. Agent 逐步执行', seekTo: 10.0 },
  { id: 'verdict', label: '4. 成本揭晓', seekTo: 19.0 },
];

const OPENCODE_STEPS = [
  { id: '#5', tool: 'shell', detail: 'npm test → 3 项测试中 2 项失败', status: '发现报错' },
  { id: '#7', tool: 'shell', detail: '读取 src/ 与 tests/ 全部源码定位 login.mjs', status: '定位源码' },
  { id: '#10', tool: 'edit', detail: '将 truthy 判断改为 if (!authed.ok)', status: '局部改 3 行' },
  { id: '#12/#13', tool: 'shell', detail: '重跑 npm test → 3/3 测试全部通过', status: '自动验收' },
  { id: '#14', tool: 'assistant', detail: '汇总修复点与测试结果', status: '收尾' },
];

const LOOP_STEPS = [
  {
    step: 1,
    title: '拼装 messages[]',
    owner: 'Harness',
    desc: '把系统规范、可用工具清单和历史记录按顺序打包发给模型。',
    sample: 'messages = [system, user("修复登录测试失败"), ...history]',
  },
  {
    step: 2,
    title: '返回 tool_call JSON',
    owner: 'LLM 模型',
    desc: '模型不直接执行代码，只在纯文本响应里结构化声明要调用的工具与参数。',
    sample: '{ "tool": "shell", "arguments": { "command": "npm test" } }',
  },
  {
    step: 3,
    title: '本地执行并采集输出',
    owner: 'Harness',
    desc: '外围程序在本地终端或文件系统运行命令，捕获 stdout/stderr 或文件内容。',
    sample: 'exitCode=1, FAIL tests/auth.test.mjs (2 failed, 1 passed)',
  },
  {
    step: 4,
    title: '追加结果进入下一轮',
    owner: 'Harness',
    desc: '把工具结果作为 tool 消息追加到 messages[]，若未完成则继续下一轮循环。',
    sample: 'while (!done && turn < maxTurns) { ... } // 直到全部测试通过',
  },
];

const COURSE_NODES = [
  { ep: 'EP 01', slug: '00-setup', title: '什么是 Agent', note: 'LLM + Harness 循环' },
  { ep: 'EP 02', slug: '02-context-cache', title: '上下文与缓存', note: 'Prefix Cache 与降噪' },
  { ep: 'EP 03', slug: '03-agent-harness', title: 'Harness 工程', note: '截断护栏与权限边界' },
  { ep: 'EP 04', slug: '05-extensions', title: '多模态与编排', note: '确定性 Workflow 校验' },
  { ep: 'EP 05', slug: '01-llm-basics', title: '模型与推理成本', note: '词表 / KV 显存 / Reasoning' },
  { ep: 'EP 06', slug: '04-build-with-agent', title: '可控开发实战', note: 'SPEC 切片与 Diff 验收' },
];

function getCaptionEp01(t: number): string {
  if (t < 3.5) {
    return '开篇实验：同一道 Node 登录测试报错，对比“网页框人工复制”与“OpenCode 本地闭环”谁能自己跑通验收。';
  }
  if (t < 10.0) {
    return '网页聊天框本身不会运行命令，开发者必须手动跑 npm test、贴报错并补充 session.mjs，充当人肉搬运工。';
  }
  if (t < 19.0) {
    return 'OpenCode 实验组启动：模型依次发出 shell 测错、读源码、改 3 行代码指令，外围程序自动重跑拿到 3/3 PASS。';
  }
  if (t < 26.0) {
    return `结果揭晓：OpenCode ${HARNESS_METRICS.opencode.steps} 步自动收敛（${HARNESS_METRICS.opencode.totalTokens.toLocaleString()}t · $${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}）——但云端模型碰不到硬盘，命令究竟是谁执行的？`;
  }
  if (t < 29.5) {
    return '拆开工具外壳：Agent = 云端大语言模型（纯文本预测）+ 本地 Harness（循环控制与工具执行）。';
  }
  if (t < 34.0) {
    return '第 1 步（Harness）：把系统规范、可用工具清单与历史记录按顺序打包成 messages[] 发往云端。';
  }
  if (t < 38.5) {
    return '第 2 步（LLM 模型）：模型无法直接操作终端或文件，只在纯文本响应里返回结构化的 tool_call JSON。';
  }
  if (t < 43.0) {
    return '第 3 步（Harness）：外围程序在本地执行命令或编辑文件，采集真实的 stdout/stderr 返回结果。';
  }
  if (t < 48.0) {
    return '第 4 步（Harness）：每轮都把 tool_result 追加到历史并重新发送完整 messages[]——如果盲目循环会怎样？';
  }
  if (t < 51.5) {
    return '同一套 while 循环与同一引擎（Pi + deepseek-flash），换一道 Markdown 笔记检索 CLI 实测工程约束。';
  }
  if (t < 57.5) {
    return '实验条件就位：A 组靠口头模糊催改，B 组先写半页 SPEC 与校验规则；先看对照设置，即将运行实测。';
  }
  if (t < 61.5) {
    return `A 组实测：无边界模糊拉扯拉长到 ${VIBE_SPEC_METRICS.vibe.steps} 步，累计消耗 ${VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()} tokens（$${VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)}）。`;
  }
  if (t < 72.0) {
    return `B 组实测揭晓：半页 SPEC 仅 ${VIBE_SPEC_METRICS.spec.steps} 步、${VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()} tokens，差出 ${VIBE_SPEC_METRICS.tokenRatio} 倍！下方 6 集路线将逐一拆解每一环。`;
  }
  return '既然 while 循环每轮都在重发完整 messages[]，第 1 轮到第 10 轮的账单到底怎么涨？进入 EP 02 拆解。';
}

export interface Ep01InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onJumpChapter: (slug: string) => void;
  onOpenHandbook: () => void;
}

export function Ep01InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onJumpChapter,
  onOpenHandbook,
}: Ep01InteractiveCanvasProps) {
  const [compareMode, setCompareMode] = useState<'auto' | 'manual' | 'agent'>('auto');
  const [loopStepOverride, setLoopStepOverride] = useState<number | null>(null);
  const [cacheGuardMode, setCacheGuardMode] = useState<'auto' | 'raw' | 'cached'>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    compareMode !== 'auto' || loopStepOverride !== null || cacheGuardMode !== 'auto';

  const clearOverrides = () => {
    setCompareMode('auto');
    setLoopStepOverride(null);
    setCacheGuardMode('auto');
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 01"
      chapterTitle="看清 Coding Agent 的本质"
      chapterSlug="00-setup"
      duration={EP01_DURATION}
      acts={EP01_ACTS}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={getCaptionEp01}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 01 · OpenCode 原始轨迹与费用模拟器"
      modalSubtitle="核对跨文件修 Bug 的每一步原始输入/输出 Token 与 6 集知识路径"
      modalTabs={EP01_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 02 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId, closeModal) => {
        if (tabId === 'opencode') {
          markLabExplored('agent-loop');
          return <TraceViewer preset="harness" initialDocIdx={0} initialVisibleSteps={19} />;
        }
        if (tabId === 'cost') {
          markLabExplored('snowball-bill');
          return <CostSimulator defaultCacheEnabled={true} autoStartPlay={true} />;
        }
        return (
          <WeekendMapStage
            onJumpChapter={(slug) => {
              closeModal();
              onJumpChapter(slug);
            }}
          />
        );
      }}
      renderControls={(t, _ov, helpers) => {
        if (t < 26.0) {
          const activeView = compareMode === 'auto' ? (t < 10.0 ? 'manual' : 'agent') : compareMode;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换对照变量：</span>
              <button
                type="button"
                onClick={() => {
                  setCompareMode('manual');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  activeView === 'manual'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                网页人工复制
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareMode('agent');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  activeView === 'agent'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                OpenCode 自动闭环
              </button>
            </div>
          );
        }

        if (t < 48.0) {
          const autoStep = t < 34.0 ? 1 : t < 38.5 ? 2 : t < 43.0 ? 3 : 4;
          const activeStep = loopStepOverride ?? autoStep;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">单步检查 while 循环：</span>
              {LOOP_STEPS.map((item) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => {
                    setLoopStepOverride(item.step);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                    activeStep === item.step
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  步骤 {item.step}
                </button>
              ))}
            </div>
          );
        }

        if (t < 72.0) {
          const mode = cacheGuardMode === 'auto' ? (t < 61.5 ? 'raw' : 'cached') : cacheGuardMode;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">对照变量切换：</span>
              <button
                type="button"
                onClick={() => {
                  setCacheGuardMode('raw');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'raw'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                A 组：模糊拉扯
              </button>
              <button
                type="button"
                onClick={() => {
                  setCacheGuardMode('cached');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'cached'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                B 组：SPEC + 校验
              </button>
            </div>
          );
        }

        return (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
            <button
              type="button"
              onClick={() => helpers.openModal('opencode')}
              className="px-3 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold transition-colors cursor-pointer"
            >
              查看 {HARNESS_METRICS.opencode.steps} 步原始轨迹
            </button>
            <button
              type="button"
              onClick={() => helpers.openModal('quiz')}
              className="px-3 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-[12px] font-semibold transition-colors cursor-pointer"
            >
              完成本集 2 题自测
            </button>
          </div>
        );
      }}
      renderStage={(t, overrideProg, helpers) => {
        // Act 1 derived state
        const act1Mode = compareMode === 'auto' ? (t < 10.0 ? 'manual' : 'agent') : compareMode;
        const act1ActivePhase =
          compareMode === 'manual'
            ? 'manual'
            : compareMode === 'agent'
              ? 'agent'
              : t < 3.5
                ? 'setup'
                : t < 10.0
                  ? 'manual'
                  : t < 19.0
                    ? 'agent'
                    : 'verdict';
        const act1Verdict =
          compareMode === 'agent' || (compareMode === 'auto' && t >= 19.0);
        const activeStepIdx =
          compareMode === 'agent'
            ? Math.min(
                OPENCODE_STEPS.length - 1,
                Math.floor(overrideProg * OPENCODE_STEPS.length),
              )
            : clamp(Math.floor((t - 10.0) / 1.75), 0, OPENCODE_STEPS.length - 1);

        // Act 2 derived state
        const autoLoopStep = t < 34.0 ? 1 : t < 38.5 ? 2 : t < 43.0 ? 3 : 4;
        const activeLoopStep = loopStepOverride ?? autoLoopStep;
        const activeLoopData = LOOP_STEPS[activeLoopStep - 1];

        // Act 3 derived state
        const isSetupPhase = cacheGuardMode === 'auto' && t < 57.5;
        const isCached = cacheGuardMode === 'cached' || (cacheGuardMode === 'auto' && t >= 61.5);
        const useCompactBar =
          cacheGuardMode === 'cached' || (cacheGuardMode === 'auto' && t >= 61.5);
        const ratio = VIBE_SPEC_METRICS.tokenRatio;
        const vibeBarWidth = isSetupPhase
          ? 0
          : cacheGuardMode === 'raw'
            ? easeOutCubic(overrideProg) * 100
            : isCached
              ? 100
              : easeOutCubic(seg(t, 57.5, 61.0)) * 100;
        const compactProg =
          cacheGuardMode === 'cached'
            ? overrideProg
            : easeOutCubic(seg(t, 61.5, 63.3));
        const barWidth = isCached
          ? lerpWidth(compactProg, ratio, 1, useCompactBar)
          : 0;
        const highlightRoadmap = t >= 65.5;

        return (
          <div className="relative h-full w-full">
            {/* ACT 1: Manual copy-paste vs OpenCode Agent (0–26.0s) */}
            <ActTransitionLayer t={t} start={0} end={26.0}>
              <div className="relative h-full flex flex-col justify-between gap-2.5">
                <ActBridgeCard
                  t={t}
                  start={0}
                  bridgeEnd={3.5}
                  eyebrow="ACT 01 · 开篇现场实验"
                  fromHook="开篇现场 · 从你每天在网页框复制粘贴报错说起"
                  question="同一道登录测试报错：人工复制 vs Coding Agent 谁能自己闭环？"
                  setupChips={[
                    '固定任务：Node 登录路由 FAIL 401',
                    '对照：网页人工复制 vs OpenCode',
                    '验收：npm test 3/3 PASS',
                  ]}
                />

                <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-2">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                      CONTROL EXPERIMENT · 同一跨文件认证 BUG 修复
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 leading-tight">
                      网页聊天框与本地 Coding Agent 的执行链路差异
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={ACT1_PHASES}
                    activePhaseId={act1ActivePhase}
                    onSeekPhase={(sec) => {
                      setCompareMode('auto');
                      helpers.pause();
                      helpers.seek(sec);
                    }}
                  />
                </div>

                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  {/* Left: Manual Browser Copy-Paste */}
                  <div
                    className={`col-span-5 rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      act1Mode === 'manual'
                        ? 'bg-white border-stone-900 shadow-md'
                        : 'bg-stone-100/70 border-stone-200 opacity-70'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-[14.5px] font-bold text-stone-900">
                          <ClipboardCopy className="w-4 h-4 text-amber-700" />
                          对照组：网页聊天框手动搬运
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-mono">
                          人工闭环
                        </span>
                      </div>

                      <div className="px-3 py-2 rounded-xl bg-rose-50/80 border border-rose-200 text-[12px] font-mono text-rose-900">
                        FAIL POST /login → 401 · <code className="font-bold">login.mjs</code> 误把{' '}
                        <code className="font-bold">session.mjs</code> 返回对象当成布尔值
                      </div>

                      <div className="space-y-2 text-[12.5px] text-stone-700">
                        <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                          1. 开发者在本地运行 <code className="font-mono">npm test</code>，复制报错堆栈粘贴到网页。
                        </div>
                        <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                          2. 模型看不到 <code className="font-mono">session.mjs</code> 返回值结构，只能要求补充文件。
                        </div>
                        <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                          3. 开发者再次复制两个源码文件过去，把修改建议手动贴回本地再测试。
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 pt-2.5 border-t border-stone-200 flex items-center justify-between text-[12px] text-stone-500">
                      <span>瓶颈：模型没有系统调用权</span>
                      <span className="font-mono text-amber-800 font-semibold">
                        开发者充当“人肉工具执行器”
                      </span>
                    </div>
                  </div>

                  {/* Right: OpenCode Real Trace */}
                  <div
                    className={`col-span-7 rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      act1Mode === 'agent'
                        ? 'bg-white border-emerald-600 shadow-md'
                        : 'bg-stone-100/70 border-stone-200 opacity-85'
                    }`}
                  >
                    <div className="flex flex-col flex-1 min-h-0">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="inline-flex items-center gap-2 text-[14.5px] font-bold text-stone-900">
                          <Terminal className="w-4 h-4 text-emerald-700" />
                          实验组：OpenCode (deepseek-flash) 实测轨迹
                        </span>
                        {act1Mode === 'manual' ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-stone-200/80 border border-stone-300 text-stone-700 text-[11.5px] font-mono font-semibold">
                            待启动实验组 · 等待对比运行
                          </span>
                        ) : act1Verdict ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11.5px] font-mono font-semibold">
                            {HARNESS_METRICS.opencode.steps} 步自动收敛 ·{' '}
                            {HARNESS_METRICS.opencode.totalTokens.toLocaleString()}t · $
                            {HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11.5px] font-mono font-semibold">
                            运行中 · 步骤 {activeStepIdx + 1}/{OPENCODE_STEPS.length}
                          </span>
                        )}
                      </div>

                      {act1Mode === 'manual' ? (
                        <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50/90 px-6 text-center space-y-2">
                          <div className="px-3 py-1 rounded-full bg-stone-200/80 text-stone-700 font-mono text-[11.5px] font-semibold">
                            待启动实验组 · 等待对比运行
                          </div>
                          <div className="text-[14.5px] font-semibold text-stone-800">
                            同一道 <code className="font-mono">POST /login</code> 失败任务已就绪
                          </div>
                          <p className="text-[12.5px] text-stone-500 max-w-md">
                            第 10.0s 起将逐条展示 OpenCode 的工具调用与自动验收过程，之后再揭晓完整 Token 与费用。
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {OPENCODE_STEPS.map((row, idx) => {
                            const visible = act1Verdict || idx <= activeStepIdx;
                            return (
                              <div
                                key={row.id}
                                style={{
                                  opacity: visible ? 1 : 0,
                                  transform: visible ? 'translateX(0)' : 'translateX(8px)',
                                }}
                                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 transition-all duration-300"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="px-2 py-0.5 rounded bg-stone-900 text-white font-mono text-[11px] shrink-0">
                                    {row.id}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-white border border-stone-200 font-mono text-[11px] text-stone-700 shrink-0">
                                    {row.tool}
                                  </span>
                                  <span className="text-[12.5px] text-stone-800 truncate">
                                    {row.detail}
                                  </span>
                                </div>
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                                    row.id === '#12/#13'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-stone-200/70 text-stone-700'
                                  }`}
                                >
                                  {row.status}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="mt-2 pt-2.5 border-t border-stone-200 flex items-center justify-between gap-2 text-[12px]">
                      {act1Mode === 'manual' ? (
                        <span className="text-stone-500">
                          对照提示：观察人工搬运结束后，Agent 如何接管本地终端
                        </span>
                      ) : act1Verdict ? (
                        <>
                          <span className="text-amber-900 font-medium truncate">
                            思考：云端大模型碰不到硬盘和终端，刚刚的 npm test 是谁执行的？
                          </span>
                          <button
                            type="button"
                            onClick={() => helpers.openModal('opencode')}
                            className="text-emerald-700 hover:underline font-semibold cursor-pointer shrink-0"
                          >
                            查看完整 {HARNESS_METRICS.opencode.steps} 步轨迹 →
                          </button>
                        </>
                      ) : (
                        <span className="text-stone-600 font-mono">
                          正在逐条执行本地 tool_call，完成后揭晓总开销…
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 2: LLM + Harness 4-step while loop (26.0–48.0s) */}
            <ActTransitionLayer t={t} start={26.0} end={48.0}>
              <div className="relative h-full flex flex-col justify-between gap-4">
                <ActBridgeCard
                  t={t}
                  start={26.0}
                  bridgeEnd={29.5}
                  eyebrow="ACT 02 · 核心机制拆解"
                  fromHook="承接上一幕 · 云端模型只能文字进出，命令是谁跑的？"
                  question="剥开工具外壳：Agent 究竟靠什么机制自己跑测试、改文件？"
                  setupChips={[
                    '核心角色 1：LLM（纯文本预测）',
                    '核心角色 2：Harness（本地循环与工具执行）',
                  ]}
                  accent="blue"
                />

                <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                  <div>
                    <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                      ARCHITECTURE · 剥去界面后的真实系统架构
                    </div>
                    <h2 className="text-[25px] font-bold text-stone-900 mt-0.5">
                      Agent = 大语言模型（文本生成） + Harness（循环外壳）
                    </h2>
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-stone-900 text-white font-mono text-[13px]">
                    while (!done &amp;&amp; step &lt; maxSteps)
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                  <div className="col-span-7 grid grid-cols-2 gap-3.5 content-center">
                    {LOOP_STEPS.map((item) => {
                      const isActive = item.step === activeLoopStep;
                      return (
                        <button
                          key={item.step}
                          type="button"
                          onClick={() => {
                            setLoopStepOverride(item.step);
                            setOverrideTrigger((n) => n + 1);
                            helpers.pause();
                          }}
                          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                            isActive
                              ? 'bg-white border-stone-900 shadow-md ring-2 ring-stone-900/10'
                              : 'bg-white/60 border-stone-200 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span
                              className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                                isActive
                                  ? 'bg-stone-900 text-white'
                                  : 'bg-stone-200 text-stone-700'
                              }`}
                            >
                              STEP {item.step}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                item.owner === 'LLM 模型'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-sky-50 text-sky-800 border border-sky-200'
                              }`}
                            >
                              {item.owner}
                            </span>
                          </div>
                          <div className="text-[16px] font-bold text-stone-900 mb-1">
                            {item.title}
                          </div>
                          <p className="text-[13px] text-stone-600 leading-relaxed">{item.desc}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="col-span-5 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[12px] font-mono text-stone-400 border-b border-stone-700 pb-2.5 mb-4">
                        <span>RUNTIME STATE INSPECTOR</span>
                        <span className="text-emerald-400">STEP {activeLoopStep} / 4</span>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <div className="text-[12px] text-stone-400 mb-1.5">当前执行主体</div>
                          <div className="text-[18px] font-bold text-white flex items-center gap-2">
                            <RefreshCw className="w-4 h-4 text-emerald-400" />
                            {activeLoopData.owner} · {activeLoopData.title}
                          </div>
                        </div>

                        <div>
                          <div className="text-[12px] text-stone-400 mb-1.5">实际数据载体</div>
                          <pre className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 font-mono text-[12.5px] leading-relaxed text-amber-300 whitespace-pre-wrap break-all">
                            {activeLoopData.sample}
                          </pre>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-stone-800 text-[13px] text-stone-300 leading-relaxed">
                      关键认知：模型本身没有任何持久记忆，每一轮都要靠 Harness 把{' '}
                      <code className="px-1 py-0.5 rounded bg-stone-800 text-stone-100 font-mono">
                        messages[]
                      </code>{' '}
                      从头重新发送一次。
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 3: Vibe vs Spec Setup -> Bar Animation -> 6-Ep Roadmap (48.0–72.0s) */}
            <ActTransitionLayer t={t} start={48.0} end={72.0}>
              <div className="relative h-full flex flex-col justify-between gap-3">
                <ActBridgeCard
                  t={t}
                  start={48.0}
                  bridgeEnd={51.5}
                  eyebrow="ACT 03 · 真实工程代价对照"
                  fromHook="承接 while 循环 · 每轮把历史打包重发，用得不好会怎样？"
                  question="同样用 while 循环做笔记检索 CLI：模糊催促 vs SPEC 规范会差出多少？"
                  setupChips={[
                    '固定题目：Markdown 笔记检索 CLI',
                    '固定引擎：Pi (纯净) + deepseek-flash',
                    '变量：口头模糊催改 vs 半页 SPEC',
                  ]}
                  accent="rose"
                />

                <div className="flex items-end justify-between border-b border-stone-200 pb-2">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      WHY THIS MATTERS · 为什么不能只把它当黑盒工具
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5">
                      {isCached
                        ? `同一需求实测差出 ${ratio} 倍 Token：为什么需要理解上下文与工程约束`
                        : '同一需求对照实验：口头模糊催促 vs 半页 SPEC 规范'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('cost')}
                    className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer shrink-0"
                  >
                    打开多轮账单模拟器 →
                  </button>
                </div>

                {/* Cost Comparison Card */}
                <div className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-[14px] font-bold text-stone-900">
                      同一题目（Markdown 笔记检索 CLI · Pi + deepseek-flash）实录对比
                    </div>
                    {isSetupPhase ? (
                      <span className="px-3 py-0.5 rounded-full font-mono text-[12px] font-semibold bg-stone-100 text-stone-700 border border-stone-200 shrink-0">
                        待实测对照…
                      </span>
                    ) : isCached ? (
                      <span className="px-3 py-0.5 rounded-full font-mono text-[12.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                        差距揭晓：{ratio}× Token · 节省 {VIBE_SPEC_METRICS.savedTokensPct}%
                      </span>
                    ) : (
                      <span className="px-3 py-0.5 rounded-full font-mono text-[12px] font-bold bg-rose-50 text-rose-800 border border-rose-200 shrink-0">
                        A 组实测：{VIBE_SPEC_METRICS.vibe.steps} 步 ·{' '}
                        {VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()}t · $
                        {VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)}
                      </span>
                    )}
                  </div>

                  {/* Two competing workflow ratio bars */}
                  <div className="space-y-2">
                    {/* Group A: Vibe */}
                    <div className="flex items-center gap-3">
                      <div className="w-40 shrink-0 text-[12px] font-semibold text-stone-700">
                        A 组：口头模糊拉扯
                      </div>
                      <div className="flex-1 h-6 rounded-lg bg-stone-100 overflow-hidden p-0.5 relative flex items-center">
                        <div
                          style={{ width: `${vibeBarWidth}%` }}
                          className="h-full rounded-md bg-rose-600 shrink-0"
                        />
                        <span
                          className={`text-[11.5px] font-mono font-semibold px-2.5 truncate ${
                            vibeBarWidth > 55
                              ? 'absolute left-1 text-white'
                              : 'text-stone-500'
                          }`}
                        >
                          {isSetupPhase
                            ? '待实测对照…'
                            : `${VIBE_SPEC_METRICS.vibe.steps} 步 / ${VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()}t / $${VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)}`}
                        </span>
                      </div>
                    </div>

                    {/* Group B: SPEC */}
                    <div className="flex items-center gap-3">
                      <div className="w-40 shrink-0 text-[12px] font-semibold text-stone-700">
                        B 组：半页 SPEC + 校验
                      </div>
                      <div className="flex-1 h-6 rounded-lg bg-stone-100 overflow-hidden p-0.5 relative flex items-center">
                        <div
                          style={{ width: `${barWidth}%` }}
                          className="h-full rounded-md bg-emerald-600 shrink-0"
                        />
                        <span
                          className={`text-[11.5px] font-mono font-semibold px-2.5 truncate ${
                            isCached && barWidth > 55
                              ? 'absolute left-1 text-white'
                              : isCached
                                ? 'text-emerald-800'
                                : 'text-stone-500'
                          }`}
                        >
                          {isSetupPhase
                            ? '待实测对照…'
                            : isCached
                              ? `${VIBE_SPEC_METRICS.spec.steps} 步 / ${VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()}t / $${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)} (1.0×)`
                              : '等待 B 组实测对照…'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[12px] text-stone-600">
                    <span>
                      原因：每轮重传完整历史消息，缺乏边界与验收时多轮返工会让上下文持续滚雪球。
                    </span>
                    <span className="font-mono text-stone-500">EP 02–06 逐一拆解优化方法</span>
                  </div>
                </div>

                {/* 6-EP Clickable Map */}
                <div
                  className={`rounded-2xl transition-all ${
                    highlightRoadmap
                      ? 'bg-amber-50/60 border border-amber-200 p-2.5 shadow-2xs'
                      : 'p-0.5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-stone-700 mb-2">
                    <span className="inline-flex items-center gap-2">
                      <Layers className="w-4 h-4 text-stone-500" />
                      全课程 6 集路线（点击任意一集可直接跳转）：
                    </span>
                    {highlightRoadmap && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-mono text-[11px]">
                        每一集解决其中一环瓶颈
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {COURSE_NODES.map((node) => {
                      const current = node.slug === '00-setup';
                      return (
                        <button
                          key={node.slug}
                          type="button"
                          onClick={() => onJumpChapter(node.slug)}
                          className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            current
                              ? 'bg-stone-900 border-stone-900 text-white shadow-sm'
                              : highlightRoadmap
                                ? 'bg-white hover:bg-amber-50/40 border-amber-300/80 text-stone-900 shadow-2xs'
                                : 'bg-white hover:bg-stone-50 border-stone-200 text-stone-900'
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              className={`text-[11px] font-mono font-bold ${
                                current ? 'text-amber-300' : 'text-stone-500'
                              }`}
                            >
                              {node.ep}
                            </div>
                            <div className="text-[13.5px] font-bold truncate mt-0.5">
                              {node.title}
                            </div>
                            <div
                              className={`text-[11.5px] truncate mt-0.5 ${
                                current ? 'text-stone-300' : 'text-stone-500'
                              }`}
                            >
                              {node.note}
                            </div>
                          </div>
                          <ArrowRight
                            className={`w-4 h-4 shrink-0 ${
                              current ? 'text-amber-300' : 'text-stone-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 4: Summary (72.0–84.0s) */}
            <ActTransitionLayer t={t} start={72.0} end={84.0} isLast>
              <div className="h-full flex items-center justify-center">
                <div className="w-full max-w-[920px] rounded-2xl bg-white border border-stone-200 shadow-sm p-8 space-y-6">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-4">
                    <div>
                      <div className="text-[12px] font-mono text-stone-500">EP 01 · TAKEAWAY</div>
                      <h2 className="text-[26px] font-bold text-stone-900 mt-1">
                        本集建立的两个基本事实
                      </h2>
                    </div>
                    <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                  </div>

                  <div className="grid grid-cols-2 gap-5">
                    <div className="p-5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                      <div className="text-[13px] font-mono text-stone-500">FACT 01</div>
                      <div className="text-[17px] font-bold text-stone-900">
                        大模型本身不直接操作本地环境
                      </div>
                      <p className="text-[13.5px] text-stone-600 leading-relaxed">
                        所有读写文件与命令执行，都由外围 Harness 代码通过{' '}
                        <code className="font-mono">while</code> 循环调度并在下轮把输出塞回{' '}
                        <code className="font-mono">messages[]</code>。
                      </p>
                    </div>

                    <div className="p-5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                      <div className="text-[13px] font-mono text-stone-500">FACT 02</div>
                      <div className="text-[17px] font-bold text-stone-900">
                        每轮循环都在重发不断变长的历史
                      </div>
                      <p className="text-[13.5px] text-stone-600 leading-relaxed">
                        既然每次请求都要把完整{' '}
                        <code className="font-mono">messages[]</code> 重新打包发给云端，前缀是否稳定、返工步数是否受控，会直接放大总账单。
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-2">
                    <span className="text-[13.5px] text-stone-700 font-medium">
                      既然 while 循环每轮都在把完整 messages[] 重新发给云端，第 1 轮到第 10 轮的账单到底怎么涨？
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onMarkChapterRead('00-setup');
                        onNextChapter();
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[14px] font-semibold cursor-pointer shrink-0"
                    >
                      <PlayCircle className="w-4 h-4" />
                      → 进入 EP 02
                    </button>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>
          </div>
        );
      }}
    />
  );
}

function lerpWidth(
  progress: number,
  fromVal: number,
  toVal: number,
  isActiveTarget: boolean,
): number {
  if (!isActiveTarget) return 100;
  const maxVal = Math.max(1, fromVal);
  const pctFrom = (fromVal / maxVal) * 100;
  const pctTo = Math.max(4, Math.round((toVal / maxVal) * 100));
  return pctFrom + (pctTo - pctFrom) * clamp(progress, 0, 1);
}
