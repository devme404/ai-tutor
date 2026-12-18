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
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, clamp, seg } from './motion.ts';

export const EP01_DURATION = 66.0;

const EP01_ACTS: CanvasAct[] = [
  {
    id: 'compare',
    label: '01 人工复制 vs Agent 闭环',
    badge: '真实样本',
    start: 0,
    end: 18.0,
    jumpTime: 6.5,
    modalTabId: 'opencode',
  },
  {
    id: 'loop',
    label: '02 while 循环骨架',
    badge: '核心机制',
    start: 18.0,
    end: 36.0,
    jumpTime: 24.5,
    modalTabId: 'opencode',
  },
  {
    id: 'cost-map',
    label: '03 成本差异与 6 集路线',
    badge: '实验对比',
    start: 36.0,
    end: 56.0,
    jumpTime: 44.5,
    modalTabId: 'cost',
  },
  {
    id: 'summary',
    label: '04 本集小结',
    badge: '小结',
    start: 56.0,
    end: 66.0,
    jumpTime: 60.5,
    modalTabId: 'map',
  },
];

const EP01_MODAL_TABS: CanvasModalTab[] = [
  { id: 'opencode', label: 'OpenCode 修 Bug 原始轨迹' },
  { id: 'cost', label: '多轮账单模拟器' },
  { id: 'map', label: '全课程 6 集路线图' },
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
  if (t < 8.5) {
    return '网页聊天框本身不会运行命令，开发者必须在终端与浏览器之间手动复制报错和代码。';
  }
  if (t < 18.0) {
    return `OpenCode 实测样本：模型只发出结构化指令，外围程序自动执行测试、查文件、改代码并重测通过（$${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}）。`;
  }
  if (t < 36.0) {
    return 'Agent = 大语言模型（文本预测）+ Harness（循环控制、工具执行与状态维护）。';
  }
  if (t < 56.0) {
    return `同样是 while 循环与同一题目：无边界拉扯与规范先行实录差出 ${VIBE_SPEC_METRICS.tokenRatio} 倍 Token；合理缓存与上下文裁剪可压住多轮放大效应。`;
  }
  return '先看清单轮请求里的上下文结构：进入 EP 02《上下文与 Prompt Cache》。';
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
        if (t < 18.0) {
          const activeView = compareMode === 'auto' ? (t < 8.5 ? 'manual' : 'agent') : compareMode;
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
                网页手动复制粘贴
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
                {`OpenCode 自动闭环 ($${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)})`}
              </button>
            </div>
          );
        }

        if (t < 36.0) {
          const autoStep = clamp(Math.floor((t - 18.0) / 4.3) + 1, 1, 4);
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

        if (t < 56.0) {
          const mode = cacheGuardMode === 'auto' ? (t < 46.0 ? 'raw' : 'cached') : cacheGuardMode;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">10 轮多轮累计开销：</span>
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
                {`无边界拉扯 (${VIBE_SPEC_METRICS.tokenRatio}× · ${(VIBE_SPEC_METRICS.vibe.totalTokens / 1000).toFixed(0)}k t)`}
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
                {`SPEC + 缓存裁剪 (1.0× · ${(VIBE_SPEC_METRICS.spec.totalTokens / 1000).toFixed(1)}k t)`}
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
              查看 23 步原始轨迹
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
        // ACT 1: Manual copy-paste vs OpenCode Agent
        if (t < 18.0) {
          const mode = compareMode === 'auto' ? (t < 8.5 ? 'manual' : 'agent') : compareMode;
          const enter = easeOutCubic(seg(t, 0, 1.2));
          const progressCount =
            compareMode === 'agent'
              ? Math.max(1, Math.round(overrideProg * OPENCODE_STEPS.length))
              : clamp(Math.floor((t - 8.2) / 1.7) + 1, 0, OPENCODE_STEPS.length);

          return (
            <div
              style={{ opacity: enter, transform: `translateY(${(1 - enter) * 14}px)` }}
              className="h-full flex flex-col justify-between gap-4"
            >
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    CONTROL EXPERIMENT · 同一跨文件认证 BUG 修复
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    网页聊天框与本地 Coding Agent 的执行链路差异
                  </h2>
                </div>
                <div className="text-right font-mono text-[13px] text-stone-600">
                  目标：修复 <code className="px-1.5 py-0.5 rounded bg-stone-200/70">login.mjs</code>{' '}
                  并跑通 3 项单元测试
                </div>
              </div>

              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                {/* Left: Manual Browser Copy-Paste */}
                <div
                  className={`col-span-5 rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                    mode === 'manual'
                      ? 'bg-white border-stone-900 shadow-md'
                      : 'bg-stone-100/70 border-stone-200 opacity-70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="inline-flex items-center gap-2 text-[15px] font-bold text-stone-900">
                        <ClipboardCopy className="w-4 h-4 text-amber-700" />
                        对照组：网页聊天框手动搬运
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-mono">
                        人工闭环
                      </span>
                    </div>

                    <div className="space-y-2.5 text-[13px] text-stone-700">
                      <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                        1. 开发者在本地运行 <code className="font-mono">npm test</code>，复制报错堆栈粘贴到网页。
                      </div>
                      <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                        2. 模型看不到 <code className="font-mono">session.mjs</code> 返回值结构，只能要求补充文件。
                      </div>
                      <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                        3. 开发者再次复制两个源码文件过去，把修改建议手动贴回本地再测试。
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-stone-200 flex items-center justify-between text-[12px] text-stone-500">
                    <span>瓶颈：模型没有系统调用权</span>
                    <span className="font-mono text-amber-800 font-semibold">开发者充当“人肉工具执行器”</span>
                  </div>
                </div>

                {/* Right: OpenCode Real Trace */}
                <div
                  className={`col-span-7 rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                    mode === 'agent'
                      ? 'bg-white border-emerald-600 shadow-md'
                      : 'bg-stone-100/70 border-stone-200 opacity-75'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="inline-flex items-center gap-2 text-[15px] font-bold text-stone-900">
                        <Terminal className="w-4 h-4 text-emerald-700" />
                        实验组：OpenCode (deepseek-flash) 实测轨迹
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px] font-mono font-semibold">
                        总计 {HARNESS_METRICS.opencode.totalTokens.toLocaleString()} tokens · ${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {OPENCODE_STEPS.map((row, idx) => {
                        const visible = mode === 'agent' ? idx < progressCount || compareMode === 'agent' : idx === 0;
                        return (
                          <div
                            key={row.id}
                            style={{
                              opacity: visible ? 1 : 0.32,
                              transform: visible ? 'translateX(0)' : 'translateX(8px)',
                            }}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 transition-all duration-300"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="px-2 py-0.5 rounded bg-stone-900 text-white font-mono text-[11px] shrink-0">
                                {row.id}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white border border-stone-200 font-mono text-[11px] text-stone-700 shrink-0">
                                {row.tool}
                              </span>
                              <span className="text-[13px] text-stone-800 truncate">{row.detail}</span>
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
                  </div>

                  <div className="mt-3 pt-3 border-t border-stone-200 flex items-center justify-between text-[12px]">
                    <span className="text-stone-600">
                      来源：<code className="font-mono">03-harness-opencode.json</code>（{HARNESS_METRICS.opencode.steps} 步自动收敛）
                    </span>
                    <button
                      type="button"
                      onClick={() => helpers.openModal('opencode')}
                      className="text-emerald-700 hover:underline font-semibold cursor-pointer"
                    >
                      查看完整 {HARNESS_METRICS.opencode.steps} 步轨迹 →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // ACT 2: LLM + Harness 4-step while loop
        if (t < 36.0) {
          const autoStep = clamp(Math.floor((t - 18.0) / 4.3) + 1, 1, 4);
          const activeStep = loopStepOverride ?? autoStep;
          const activeData = LOOP_STEPS[activeStep - 1];

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    ARCHITECTURE · 剥去界面后的真实系统架构
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    Agent = 大语言模型（文本生成） + Harness（循环外壳）
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-lg bg-stone-900 text-white font-mono text-[13px]">
                  while (!done &amp;&amp; step &lt; maxSteps)
                </span>
              </div>

              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                {/* 4-step interactive pipeline */}
                <div className="col-span-7 grid grid-cols-2 gap-3.5 content-center">
                  {LOOP_STEPS.map((item) => {
                    const isActive = item.step === activeStep;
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
                              isActive ? 'bg-stone-900 text-white' : 'bg-stone-200 text-stone-700'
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

                {/* Live State Inspector for active step */}
                <div className="col-span-5 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[12px] font-mono text-stone-400 border-b border-stone-700 pb-2.5 mb-4">
                      <span>RUNTIME STATE INSPECTOR</span>
                      <span className="text-emerald-400">STEP {activeStep} / 4</span>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <div className="text-[12px] text-stone-400 mb-1.5">当前执行主体</div>
                        <div className="text-[18px] font-bold text-white flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 text-emerald-400" />
                          {activeData.owner} · {activeData.title}
                        </div>
                      </div>

                      <div>
                        <div className="text-[12px] text-stone-400 mb-1.5">实际数据载体</div>
                        <pre className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 font-mono text-[12.5px] leading-relaxed text-amber-300 whitespace-pre-wrap break-all">
                          {activeData.sample}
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
          );
        }

        // ACT 3: Vibe vs Spec real cost amplification + 6-episode interactive roadmap
        if (t < 56.0) {
          const mode = cacheGuardMode === 'auto' ? (t < 46.0 ? 'raw' : 'cached') : cacheGuardMode;
          const isCached = mode === 'cached';
          const ratio = VIBE_SPEC_METRICS.tokenRatio;
          const barWidth = isCached
            ? lerpWidth(overrideProg, ratio, 1, cacheGuardMode === 'cached')
            : 100;

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    WHY THIS MATTERS · 为什么不能只把它当黑盒工具
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    同一需求差出 {ratio} 倍 Token：为什么需要理解上下文与工程约束
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('cost')}
                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                >
                  打开多轮账单模拟器 →
                </button>
              </div>

              {/* Cost Comparison Bar */}
              <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[15px] font-bold text-stone-900">
                    同一题目（Markdown 笔记检索 CLI）全周期 Token 对比（EP 06 揭晓实录）
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full font-mono text-[13px] font-bold ${
                      isCached
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    {isCached
                      ? `SPEC + AGENTS.md：${VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()}t (-${VIBE_SPEC_METRICS.savedTokensPct}%)`
                      : `模糊拉扯 Vibe：${VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()}t (${ratio}×)`}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="h-7 rounded-lg bg-stone-100 overflow-hidden p-1">
                    <div
                      style={{ width: `${barWidth}%` }}
                      className={`h-full rounded-md transition-all duration-500 flex items-center px-3 text-[12px] font-mono text-white font-semibold ${
                        isCached ? 'bg-emerald-600' : 'bg-rose-600'
                      }`}
                    >
                      {isCached ? `1.0× ($${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)})` : `${ratio}× ($${VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)})`}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[12.5px] text-stone-600">
                    <span>
                      原因：每轮都在重传完整历史消息，缺乏边界与验收时多轮返工会呈平方级滚雪球。
                    </span>
                    <span className="font-mono">EP 02 与 EP 03 将逐一拆解优化方法</span>
                  </div>
                </div>
              </div>

              {/* 6-EP Clickable Map */}
              <div>
                <div className="flex items-center gap-2 text-[13px] font-semibold text-stone-700 mb-2.5">
                  <Layers className="w-4 h-4 text-stone-500" />
                  全课程 6 集路线（点击任意一集可直接跳转）：
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {COURSE_NODES.map((node) => {
                    const current = node.slug === '00-setup';
                    return (
                      <button
                        key={node.slug}
                        type="button"
                        onClick={() => onJumpChapter(node.slug)}
                        className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          current
                            ? 'bg-stone-900 border-stone-900 text-white shadow-sm'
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
                          <div className="text-[14px] font-bold truncate mt-0.5">{node.title}</div>
                          <div
                            className={`text-[12px] truncate mt-0.5 ${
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
          );
        }

        // ACT 4: Summary
        return (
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
                    成本与效果差距主要来自上下文管理
                  </div>
                  <p className="text-[13.5px] text-stone-600 leading-relaxed">
                    既然每轮都要重传历史消息，前缀是否稳定、历史噪声是否裁剪，会直接决定后续账单和准确率。
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-[13.5px] text-stone-600">
                  下一集将用真实 API 账单拆解单轮请求里的 Prefix Cache 与信噪比。
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onMarkChapterRead('00-setup');
                    onNextChapter();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[14px] font-semibold cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4" />
                  进入 EP 02：上下文与 Prompt Cache
                </button>
              </div>
            </div>
          </div>
        );
      }}
    />
  );
}

function lerpWidth(progress: number, fromVal: number, toVal: number, isActiveTarget: boolean): number {
  if (!isActiveTarget) return 100;
  const maxVal = Math.max(1, fromVal);
  const pctFrom = (fromVal / maxVal) * 100;
  const pctTo = Math.max(16, (toVal / maxVal) * 100);
  return pctFrom + (pctTo - pctFrom) * clamp(progress, 0, 1);
}
