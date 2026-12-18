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
  ExperimentSetupBoard,
  type ExperimentPhaseItem,
} from './ExplainerPrimitives.tsx';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasBeat,
  type CanvasCaption,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { clamp, easeOutCubic, seg } from './motion.ts';

export const EP01_DURATION = 140.0;

const EP01_ACTS: CanvasAct[] = [
  {
    id: 'compare',
    label: '01 网页搬运 vs Agent 闭环',
    badge: '真实样本',
    start: 0,
    end: 44.0,
    jumpTime: 0.2,
    modalTabId: 'opencode',
  },
  {
    id: 'loop',
    label: '02 拆解 while 循环骨架',
    badge: '核心机制',
    start: 44.0,
    end: 78.0,
    jumpTime: 44.5,
    modalTabId: 'opencode',
  },
  {
    id: 'cost-map',
    label: '03 同样循环为何差出几十倍',
    badge: '实验对比',
    start: 78.0,
    end: 122.0,
    jumpTime: 78.5,
    modalTabId: 'cost',
  },
  {
    id: 'summary',
    label: '04 本集小结与下集预告',
    badge: '小结',
    start: 122.0,
    end: 140.0,
    jumpTime: 122.5,
    modalTabId: 'map',
  },
];

const EP01_BEATS: CanvasBeat[] = [
  { t: 0, label: '实验01 · 为何测试' },
  { t: 5.5, label: '实验01 · 搭建环境' },
  { t: 11.0, label: '实验01 · 验收标准' },
  { t: 16.0, label: '对照组 · 人工搬运' },
  { t: 25.0, label: '实验组 · Agent 运行' },
  { t: 36.0, label: '结果揭晓与追问' },
  { t: 44.0, label: '底层架构 · 两个角色' },
  { t: 52.0, label: '循环1 · 打包历史' },
  { t: 58.5, label: '循环2 · 输出指令' },
  { t: 65.0, label: '循环3 · 本地执行' },
  { t: 71.5, label: '循环4 · 拼接重发' },
  { t: 78.0, label: '实验02 · 为何差距大' },
  { t: 83.5, label: '实验02 · 控制变量' },
  { t: 89.0, label: '实验02 · 对比指标' },
  { t: 94.0, label: 'A组 · 模糊催改' },
  { t: 103.5, label: 'B组 · SPEC揭晓' },
  { t: 113.5, label: '全课 6 集路线' },
  { t: 122.0, label: '本集小结与预告' },
];

const EP01_MODAL_TABS: CanvasModalTab[] = [
  { id: 'opencode', label: 'OpenCode 修 Bug 原始轨迹' },
  { id: 'cost', label: '多轮账单模拟器' },
  { id: 'map', label: '全课程 6 集路线图' },
];

const ACT1_PHASES: ExperimentPhaseItem[] = [
  { id: 'setup', label: '1. 搭建实验台', seekTo: 0.2 },
  { id: 'manual', label: '2. 人工网页搬运', seekTo: 16.2 },
  { id: 'agent', label: '3. Agent 自动执行', seekTo: 25.2 },
  { id: 'verdict', label: '4. 结果与追问', seekTo: 36.2 },
];

const ACT2_PHASES: ExperimentPhaseItem[] = [
  { id: '1', label: '1. 打包历史发送', seekTo: 52.2 },
  { id: '2', label: '2. 输出指令文本', seekTo: 58.7 },
  { id: '3', label: '3. 本地执行命令', seekTo: 65.2 },
  { id: '4', label: '4. 拼接再重发', seekTo: 71.7 },
];

const ACT3_PHASES: ExperimentPhaseItem[] = [
  { id: 'setup', label: '1. 实验条件', seekTo: 78.2 },
  { id: 'raw', label: '2. 跑 A 组（模糊催改）', seekTo: 94.2 },
  { id: 'cached', label: '3. 跑 B 组（SPEC）', seekTo: 103.7 },
  { id: 'roadmap', label: '4. 全课拆解路线', seekTo: 113.7 },
];

const MANUAL_COPY_STEPS = [
  '1. 本地运行 npm test，复制 401 报错堆栈粘贴到网页。',
  '2. 模型看不到 session.mjs 返回结构，追问要求补充文件。',
  '3. 开发者手动复制 login.mjs 与 session.mjs 两个源码贴回网页。',
  '4. 把修改建议手动贴回本地文件，自己再跑一次 npm test 验证。',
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
    title: '打包完整 messages[] 发送',
    owner: 'Harness',
    desc: '把系统规范、可用工具清单和目前为止的全部历史记录，按顺序打包发给云端。',
    sample: 'messages = [system, user("修复登录测试失败"), ...history]',
  },
  {
    step: 2,
    title: '返回 tool_call 指令文本',
    owner: 'LLM 模型',
    desc: '模型触碰不到本地终端，只在纯文本响应里结构化输出想调用的工具与参数。',
    sample: '{ "tool": "shell", "arguments": { "command": "npm test" } }',
  },
  {
    step: 3,
    title: '本地执行并采集输出',
    owner: 'Harness',
    desc: '本地 Harness 程序真正在终端或硬盘上运行命令，抓回 stdout/stderr 或文件内容。',
    sample: 'exitCode=1, FAIL tests/auth.test.mjs (2 failed, 1 passed)',
  },
  {
    step: 4,
    title: '拼接结果并整段重发',
    owner: 'Harness',
    desc: '把工具结果追加进 messages[]，只要任务没完成，就把全部历史从头再发给云端。',
    sample: 'while (!done && turn < maxTurns) { sendAll(messages); } // 每轮重发全部历史',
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

function getCaptionEp01(t: number): CanvasCaption {
  if (t < 5.5) {
    return {
      tag: '实验 01 · 动机',
      main: '平时在网页对话框修 Bug，看似 AI 在帮忙，其实你一直在浏览器和终端之间当搬运工。今天先做个对照实验。',
    };
  }
  if (t < 11.0) {
    return {
      tag: '实验 01 · 搭台',
      main: '我们准备了一个一跑 npm test 就报 401 的 Node 登录项目。一边由人搬运问网页，一边交给 OpenCode 自己修。',
    };
  }
  if (t < 16.0) {
    return {
      tag: '实验 01 · 标准',
      main: '谁修得好不看嘴上解释得有多漂亮，只看唯一硬标准：本地跑 npm test 能不能真实拿到 3/3 PASS。',
    };
  }
  if (t < 25.0) {
    return {
      tag: '对照组 · 人工',
      main: '先看左边网页搬运：模型摸不到你的终端和文件，报错要你贴、缺源码要你补、改完还得你自己贴回去测试。',
    };
  }
  if (t < 36.0) {
    return {
      tag: '实验组 · 运行',
      main: '现在轮到右边的 OpenCode：它自己跑测试报错、翻源码定位 login.mjs，改完 3 行再自动重跑验收。',
    };
  }
  if (t < 44.0) {
    return {
      tag: '结果与追问',
      main: `OpenCode ${HARNESS_METRICS.opencode.steps} 步自动通过（${HARNESS_METRICS.opencode.totalTokens.toLocaleString()}t · $${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}）。但云端模型碰不到硬盘，命令到底是谁跑的？`,
    };
  }
  if (t < 52.0) {
    return {
      tag: '揭开黑盒',
      main: '其实没有魔法。剥开外壳，Coding Agent 里只有两个角色：云端负责生成文本的 LLM，和本地负责跑命令的 Harness。',
    };
  }
  if (t < 58.5) {
    return {
      tag: 'while 第 1 步',
      main: '循环第 1 步由本地 Harness 动手：把系统规范、工具清单和目前为止的对话历史，按顺序打包成 messages[] 发给云端。',
    };
  }
  if (t < 65.0) {
    return {
      tag: 'while 第 2 步',
      main: '第 2 步轮到云端 LLM：它没法真敲命令，只能在纯文本回复里写一段结构化 JSON，声明想调用哪条工具。',
    };
  }
  if (t < 71.5) {
    return {
      tag: 'while 第 3 步',
      main: '第 3 步回到本地 Harness：它接过这段 JSON，真正在你的终端或硬盘上执行命令，把真实输出抓回来。',
    };
  }
  if (t < 78.0) {
    return {
      tag: 'while 第 4 步',
      main: '第 4 步最关键：Harness 把工具结果塞回 messages[]，再把整段完整历史重发给云端——每轮都在从头再发一遍。',
    };
  }
  if (t < 83.5) {
    return {
      tag: '实验 02 · 动机',
      main: '既然外层都是这套 4 步 while 循环，装上 Agent 就稳了吗？不一定——同样跑这套循环，写法不同账单差很远。',
    };
  }
  if (t < 89.0) {
    return {
      tag: '实验 02 · 变量',
      main: '固定同一道笔记检索 CLI 题和同一套 Pi + deepseek-flash：A 组口头模糊连催 3 轮，B 组先花 3 分钟写半页 SPEC。',
    };
  }
  if (t < 94.0) {
    return {
      tag: '实验 02 · 指标',
      main: '实验台搭好了。待会我们不凭感觉猜，直接对比两边的完整实录轨迹，只看总步数、总 Token 和美元账单。',
    };
  }
  if (t < 103.5) {
    return {
      tag: 'A 组 · 实测',
      main: `先看 A 组：需求没写清、又没自动测试护栏，Agent 来回返工拖到 ${VIBE_SPEC_METRICS.vibe.steps} 步，烧掉 ${VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()} tokens（$${VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)}）。`,
    };
  }
  if (t < 113.5) {
    return {
      tag: 'B 组 · 揭晓',
      main: `再看 B 组：有了半页 SPEC 和测试门禁，只用 ${VIBE_SPEC_METRICS.spec.steps} 步、${VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()} tokens（$${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)}），直接省出 ${VIBE_SPEC_METRICS.tokenRatio} 倍！`,
    };
  }
  if (t < 122.0) {
    return {
      tag: '全课路线',
      main: '为什么同样一套循环会差出几十倍？下方 6 集路线图会把上下文缓存、Harness 护栏、模型原理和 SPEC 逐层拆透。',
    };
  }
  return {
    tag: '小结与预告',
    main: '记住两件事：命令都是本地 Harness 跑的，历史也是每轮整段重发的。第 1 轮到第 10 轮账单具体怎么涨？EP 02 亲手算！',
  };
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
  const [manualCompare, setManualCompare] = useState<'manual' | 'agent' | null>(null);
  const [loopStepOverride, setLoopStepOverride] = useState<number | null>(null);
  const [cacheGuardMode, setCacheGuardMode] = useState<'auto' | 'raw' | 'cached'>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    manualCompare !== null || loopStepOverride !== null || cacheGuardMode !== 'auto';

  const clearOverrides = () => {
    setManualCompare(null);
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
      beats={EP01_BEATS}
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
        if (t < 44.0) {
          const activeView = manualCompare ?? (t < 25.0 ? 'manual' : 'agent');
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换对照变量：</span>
              <button
                type="button"
                onClick={() => {
                  setManualCompare('manual');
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
                  setManualCompare('agent');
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

        if (t < 78.0) {
          const autoStep = t < 58.5 ? 1 : t < 65.0 ? 2 : t < 71.5 ? 3 : 4;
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

        if (t < 122.0) {
          const mode = cacheGuardMode === 'auto' ? (t < 103.5 ? 'raw' : 'cached') : cacheGuardMode;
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
                A 组：模糊催改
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
                B 组：SPEC + 自动测试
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
        // Act 1 derived state (0–44.0s)
        const act1Mode = manualCompare ?? (t < 25.0 ? 'manual' : 'agent');
        const act1ActivePhase =
          manualCompare === 'manual'
            ? 'manual'
            : manualCompare === 'agent'
              ? overrideProg >= 0.92
                ? 'verdict'
                : 'agent'
              : t < 16.0
                ? 'setup'
                : t < 25.0
                  ? 'manual'
                  : t < 36.0
                    ? 'agent'
                    : 'verdict';
        const act1Verdict =
          (manualCompare === 'agent' && overrideProg >= 0.92) ||
          (manualCompare === null && t >= 36.0);
        const activeStepIdx =
          manualCompare === 'agent'
            ? Math.min(
                OPENCODE_STEPS.length - 1,
                Math.floor(overrideProg * OPENCODE_STEPS.length),
              )
            : clamp(Math.floor(((t - 25.0) / 11.0) * 4), 0, 3);

        // Act 2 derived state (44.0–78.0s)
        const autoLoopStep = t < 58.5 ? 1 : t < 65.0 ? 2 : t < 71.5 ? 3 : 4;
        const activeLoopStep = loopStepOverride ?? autoLoopStep;
        const activeLoopData = LOOP_STEPS[activeLoopStep - 1];

        // Act 3 derived state (78.0–122.0s)
        const isSetupPhase = cacheGuardMode === 'auto' && t < 94.0;
        const isCached = cacheGuardMode === 'cached' || (cacheGuardMode === 'auto' && t >= 103.5);
        const act3ActivePhase =
          cacheGuardMode === 'raw'
            ? 'raw'
            : cacheGuardMode === 'cached'
              ? 'cached'
              : t < 94.0
                ? 'setup'
                : t < 103.5
                  ? 'raw'
                  : t < 113.5
                    ? 'cached'
                    : 'roadmap';
        const ratio = VIBE_SPEC_METRICS.tokenRatio;
        const vibeBarWidth = isSetupPhase
          ? 0
          : cacheGuardMode === 'raw'
            ? easeOutCubic(overrideProg) * 100
            : isCached
              ? 100
              : easeOutCubic(seg(t, 94.0, 99.0)) * 100;
        const compactProg =
          cacheGuardMode === 'cached'
            ? overrideProg
            : easeOutCubic(seg(t, 103.5, 106.5));
        const barWidth = isCached ? lerpWidth(compactProg, ratio, 1, true) : 0;
        const highlightRoadmap = cacheGuardMode === 'auto' && t >= 113.5;

        return (
          <div className="relative h-full w-full">
            {/* ACT 1: Manual copy-paste vs OpenCode Agent (0–44.0s) */}
            <ActTransitionLayer t={t} start={0} end={44.0}>
              <div className="relative h-full flex flex-col justify-between gap-2.5">
                {manualCompare === null && (
                  <ExperimentSetupBoard
                    t={t}
                    start={0}
                    end={16.0}
                    stepTimes={[0, 5.5, 11.0]}
                    bridgeFrom="开篇实验 · 先弄清楚 Coding Agent 到底改变了什么"
                    eyebrow="实验 01 · 搭建对比实验台"
                    heading="同一道程序报错：我们在网页里手动贴代码 vs 让终端 Agent 自己动手，过程差在哪？"
                    accent="amber"
                    steps={[
                      {
                        title: '第一步 · 为什么要做这个实验',
                        subtitle: '痛点动机',
                        body: '大家平时在网页对话框里修 Bug，表面上是 AI 在帮忙，其实你自己一直在终端和浏览器之间当“搬运工”。我们想实测：把执行终端的权利交出去后，流程到底变成什么样。',
                        bullets: ['网页对话窗口无法直接运行本地命令', '每次报错和源码都要由开发者人肉搬运'],
                      },
                      {
                        title: '第二步 · 实验台是怎么搭的',
                        subtitle: '控制变量',
                        body: '首先，我们准备了一个真实的小型 Node 登录项目，包含 login.mjs 和 session.mjs，一跑 npm test 就会稳定报 401 鉴权故障。接着分成两组：一组由人来复制报错问网页版，另一组启动 OpenCode + deepseek-flash 自己修。',
                        bullets: ['固定故障：POST /login 鉴权返回 401', '对照组：人工复制 vs 实验组：OpenCode'],
                      },
                      {
                        title: '第三步 · 怎么才算真正修好',
                        subtitle: '客观验收',
                        body: '我们不看谁的文字解释写得更漂亮，只认唯一客观结果：修改后的代码能不能在本地让 npm test 真实跑出 3/3 PASS。现在先从左边的人工搬运看起。',
                        bullets: ['不以文字解释为准，只看真实测试结果', '唯一验收门禁：npm test 3/3 PASS'],
                      },
                    ]}
                  />
                )}

                <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-2">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                      CONTROL EXPERIMENT 01 · 同一跨文件认证 BUG 修复
                    </div>
                    <h2 className="text-[21px] font-bold text-stone-900 leading-tight">
                      网页聊天框与本地 Coding Agent 的执行链路差异
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={ACT1_PHASES}
                    activePhaseId={act1ActivePhase}
                    onSeekPhase={(sec) => {
                      setManualCompare(null);
                      helpers.pause();
                      helpers.seek(sec);
                    }}
                  />
                </div>

                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  {/* Left: Manual Browser Copy-Paste */}
                  <div
                    className={`col-span-5 rounded-2xl border p-3.5 flex flex-col justify-between transition-all ${
                      act1Mode === 'manual'
                        ? 'bg-white border-stone-900 shadow-md'
                        : 'bg-stone-100/70 border-stone-200 opacity-70'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-[14px] font-bold text-stone-900">
                          <ClipboardCopy className="w-4 h-4 text-amber-700" />
                          对照组：网页聊天框手动搬运
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-mono">
                          人工闭环
                        </span>
                      </div>

                      <div className="px-3 py-1.5 rounded-xl bg-rose-50/80 border border-rose-200 text-[11.5px] font-mono text-rose-900">
                        FAIL POST /login → 401 · <code className="font-bold">login.mjs</code> 误把{' '}
                        <code className="font-bold">session.mjs</code> 返回对象当成布尔值
                      </div>

                      <div className="space-y-1.5 text-[12px] text-stone-700">
                        {MANUAL_COPY_STEPS.map((line) => (
                          <div
                            key={line}
                            className="px-2.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200 leading-snug"
                          >
                            {line}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-stone-200 flex items-center justify-between text-[11.5px] text-stone-500">
                      <span>瓶颈：模型没有系统调用权</span>
                      <span className="font-mono text-amber-800 font-semibold">
                        开发者充当“人肉搬运工”
                      </span>
                    </div>
                  </div>

                  {/* Right: OpenCode Real Trace */}
                  <div
                    className={`col-span-7 rounded-2xl border p-3.5 flex flex-col justify-between transition-all ${
                      act1Mode === 'agent'
                        ? 'bg-white border-emerald-600 shadow-md'
                        : 'bg-stone-100/70 border-stone-200 opacity-85'
                    }`}
                  >
                    <div className="flex flex-col flex-1 min-h-0">
                      <div className="flex items-center justify-between mb-2">
                        <span className="inline-flex items-center gap-2 text-[14px] font-bold text-stone-900">
                          <Terminal className="w-4 h-4 text-emerald-700" />
                          实验组：OpenCode (deepseek-flash) 实测轨迹
                        </span>
                        {act1Mode === 'manual' ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-stone-200/80 border border-stone-300 text-stone-700 text-[11.5px] font-mono font-semibold">
                            实验组待启动
                          </span>
                        ) : act1Verdict ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11.5px] font-mono font-semibold">
                            {HARNESS_METRICS.opencode.steps} 步 ·{' '}
                            {HARNESS_METRICS.opencode.totalTokens.toLocaleString()} tokens · $
                            {HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11.5px] font-mono font-semibold">
                            运行中 · 步骤 {Math.min(4, activeStepIdx + 1)}/4
                          </span>
                        )}
                      </div>

                      {act1Mode === 'manual' ? (
                        <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50/90 px-6 text-center space-y-2">
                          <div className="px-3 py-1 rounded-full bg-stone-200/80 text-stone-700 font-mono text-[11.5px] font-semibold">
                            实验组待启动 · 等左边看清痛点后开始运行
                          </div>
                          <div className="text-[14px] font-semibold text-stone-800">
                            同一道 <code className="font-mono">POST /login</code> 失败任务已就绪
                          </div>
                          <p className="text-[12.5px] text-stone-500 max-w-md">
                            等左边人工搬运的痛点看清楚后，再启动 OpenCode 自动执行并对照验收结果。
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {OPENCODE_STEPS.map((row, idx) => {
                            const visible = act1Verdict || idx <= activeStepIdx;
                            if (!visible) return null;
                            return (
                              <div
                                key={row.id}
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

                    <div className="mt-2 pt-2 border-t border-stone-200 flex items-center justify-between gap-2 text-[12px]">
                      {act1Mode === 'manual' ? (
                        <span className="text-stone-500">
                          对照提示：观察人工搬运结束后，Agent 如何接管本地终端
                        </span>
                      ) : act1Verdict ? (
                        <>
                          <span className="text-amber-900 font-semibold truncate">
                            云端大模型明明碰不到硬盘和终端，刚刚的 npm test 是谁替它跑的？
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

            {/* ACT 2: Architecture Bridge + 4-step while loop (44.0–78.0s) */}
            <ActTransitionLayer t={t} start={44.0} end={78.0}>
              <div className="relative h-full flex flex-col justify-between gap-3.5">
                {loopStepOverride === null && (
                  <ActBridgeCard
                    t={t}
                    start={44.0}
                    bridgeEnd={52.0}
                    fromHook="承接上一幕 · 云端大模型碰不到硬盘，刚才的 npm test 是谁跑的？"
                    eyebrow="底层拆解 · 先别觉得它有魔法"
                    question="把工具外壳一层层剥开，一个 Coding Agent 里面其实只有两个角色在配合"
                    setupChips={[
                      '角色 A：云端 LLM（只会收发文本）',
                      '角色 B：本地 Harness（负责跑命令与维护历史）',
                    ]}
                    accent="blue"
                  />
                )}

                <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      ARCHITECTURE · 剥去界面后的真实系统架构
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5">
                      Agent = 大语言模型（文本生成） + Harness（循环外壳）
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={ACT2_PHASES}
                    activePhaseId={String(activeLoopStep)}
                    onSeekPhase={(sec) => {
                      setLoopStepOverride(null);
                      helpers.pause();
                      helpers.seek(sec);
                    }}
                  />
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
                          <div className="text-[15.5px] font-bold text-stone-900 mb-1">
                            {item.title}
                          </div>
                          <p className="text-[12.5px] text-stone-600 leading-relaxed">{item.desc}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="col-span-5 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[12px] font-mono text-stone-400 border-b border-stone-700 pb-2.5 mb-3.5">
                        <span>while (!done &amp;&amp; step &lt; maxSteps)</span>
                        <span className="text-emerald-400">STEP {activeLoopStep} / 4</span>
                      </div>

                      <div className="space-y-3.5">
                        <div>
                          <div className="text-[12px] text-stone-400 mb-1">当前执行主体</div>
                          <div className="text-[17.5px] font-bold text-white flex items-center gap-2">
                            <RefreshCw className="w-4 h-4 text-emerald-400" />
                            {activeLoopData.owner} · {activeLoopData.title}
                          </div>
                        </div>

                        <div>
                          <div className="text-[12px] text-stone-400 mb-1.5">实际数据载体</div>
                          <pre className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 font-mono text-[12px] leading-relaxed text-amber-300 whitespace-pre-wrap break-all">
                            {activeLoopData.sample}
                          </pre>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`pt-3.5 border-t text-[12.5px] leading-relaxed rounded-xl transition-colors ${
                        activeLoopStep === 4
                          ? 'border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-amber-100 font-medium'
                          : 'border-stone-800 text-stone-300'
                      }`}
                    >
                      关键认知：云端模型本身没有任何持久记忆，每一轮循环都要由 Harness 把前面全部{' '}
                      <code className="px-1 py-0.5 rounded bg-stone-800 text-stone-100 font-mono">
                        messages[]
                      </code>{' '}
                      打包重发到云端。
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 3: Vibe vs Spec Setup -> Bar Animation -> 6-Ep Roadmap (78.0–122.0s) */}
            <ActTransitionLayer t={t} start={78.0} end={122.0}>
              <div className="relative h-full flex flex-col justify-between gap-2.5">
                {cacheGuardMode === 'auto' && (
                  <ExperimentSetupBoard
                    t={t}
                    start={78.0}
                    end={94.0}
                    stepTimes={[78.0, 83.5, 89.0]}
                    bridgeFrom="承接 while 循环 · 每轮都要重发历史，用得不好到底差多大？"
                    eyebrow="实验 02 · 控制变量的工程对比"
                    heading="同样跑这套 while 循环：口头模糊催改 vs 先写半页 SPEC，账单会差出多少？"
                    accent="rose"
                    steps={[
                      {
                        title: '第一步 · 为什么同样循环也会差很远',
                        subtitle: '问题动机',
                        body: '知道了外层就是个 4 步 while 循环，你可能会想：那是不是装上 Agent 就万事大吉了？其实同样跑这套循环，工程师的写法不同，账单能天差地别。',
                      },
                      {
                        title: '第二步 · 控制变量的对比设计',
                        subtitle: '控制变量',
                        body: '首先我们把题目和工具完全固定：同一道“Markdown 笔记检索 CLI”需求，同一套 Pi（纯净无扩展）+ deepseek-flash。唯一只改“工作法”：A 组用口头一句话糊弄着连催 3 轮；B 组先花 3 分钟写半页 SPEC.md 规定输入输出与 node --test。',
                      },
                      {
                        title: '第三步 · 即将对比的指标',
                        subtitle: '只看硬指标',
                        body: '我们不猜哪边更好，直接实录两边的全周期完整轨迹，只看两项硬指标：一共跑了多少步、累计烧掉多少 Token 和美元。先看 A 组。',
                      },
                    ]}
                  />
                )}

                <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-2">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                      CONTROL EXPERIMENT 02 · 同一套 while 循环工程实测
                    </div>
                    <h2 className="text-[20.5px] font-bold text-stone-900 mt-0.5 leading-tight">
                      {isCached
                        ? `同一需求实测差出 ${ratio} 倍 Token：为什么需要理解上下文与工程约束`
                        : '同一需求对照实验：口头模糊催改 vs 半页 SPEC 规范'}
                    </h2>
                  </div>
                  <ExperimentPhaseBar
                    phases={ACT3_PHASES}
                    activePhaseId={act3ActivePhase}
                    onSeekPhase={(sec) => {
                      setCacheGuardMode('auto');
                      helpers.pause();
                      helpers.seek(sec);
                    }}
                  />
                </div>

                {/* Cost Comparison Card */}
                <div className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-[13.5px] font-bold text-stone-900">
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
                        A 组：口头模糊催改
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
                        B 组：半页 SPEC + 自动测试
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
                              : '待实测对照…'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[12px] text-stone-600 pt-0.5">
                    <span>
                      原因：每轮重传完整历史消息，缺乏边界与验收时多轮返工会让上下文持续滚雪球。
                    </span>
                    <button
                      type="button"
                      onClick={() => helpers.openModal('cost')}
                      className="font-semibold text-stone-800 hover:underline cursor-pointer shrink-0"
                    >
                      打开多轮账单模拟器 →
                    </button>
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
                  <div className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-stone-700 mb-1.5">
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
                  <div className="grid grid-cols-3 gap-2">
                    {COURSE_NODES.map((node) => {
                      const current = node.slug === '00-setup';
                      return (
                        <button
                          key={node.slug}
                          type="button"
                          onClick={() => onJumpChapter(node.slug)}
                          className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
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
                            <div className="text-[13px] font-bold truncate mt-0.5">
                              {node.title}
                            </div>
                            <div
                              className={`text-[11px] truncate mt-0.5 ${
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

            {/* ACT 4: Summary & EP 02 Handoff (122.0–140.0s) */}
            <ActTransitionLayer t={t} start={122.0} end={140.0} isLast>
              <div className="h-full flex items-center justify-center">
                <div className="w-full max-w-[920px] rounded-2xl bg-white border border-stone-200 shadow-sm p-8 space-y-6">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-4">
                    <div>
                      <div className="text-[12px] font-mono text-stone-500">EP 01 · TAKEAWAY</div>
                      <h2 className="text-[26px] font-bold text-stone-900 mt-1">
                        本集带走的两个基本事实
                      </h2>
                    </div>
                    <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                  </div>

                  <div className="grid grid-cols-2 gap-5">
                    <div className="p-5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                      <div className="text-[13px] font-mono text-stone-500">事实 01</div>
                      <div className="text-[17px] font-bold text-stone-900">
                        大模型本身不直接操作本地环境
                      </div>
                      <p className="text-[13.5px] text-stone-600 leading-relaxed">
                        所有读写文件与跑测试，都由本地 Harness 代码通过{' '}
                        <code className="font-mono">while</code> 循环调度，再把输出塞回{' '}
                        <code className="font-mono">messages[]</code>。
                      </p>
                    </div>

                    <div className="p-5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                      <div className="text-[13px] font-mono text-stone-500">事实 02</div>
                      <div className="text-[17px] font-bold text-stone-900">
                        每轮循环都在重发不断变长的历史
                      </div>
                      <p className="text-[13.5px] text-stone-600 leading-relaxed">
                        既然每次请求都要把完整{' '}
                        <code className="font-mono">messages[]</code> 重新发给云端，前缀是否稳定、返工步数是否受控，就会直接决定总账单。
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-2 border-t border-stone-100">
                    <span className="text-[13.5px] text-stone-800 font-medium">
                      刚才看到 while 循环每轮都在重发整段历史——从第 1 轮到第 10 轮，账单具体怎么涨？进入 EP 02 亲手算一遍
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
