import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDiff,
  Globe,
  Layers,
  Monitor,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { ApiMetricsComparator } from '../ApiMetricsComparator.tsx';
import { ToolLadderInteractive } from '../ToolLadderInteractive.tsx';
import { TraceViewer } from '../TraceViewer.tsx';
import { assetUrl } from '../../lib/assets.ts';
import { HARNESS_METRICS } from '../../data/derivedMetrics.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, seg } from './motion.ts';

export const EP03_DURATION = 82.0;

const EP03_ACTS: CanvasAct[] = [
  {
    id: 'mini-guard',
    label: '01 输出截断护栏',
    badge: '实验 01',
    start: 0,
    end: 20.0,
    jumpTime: 6.5,
    modalTabId: 'mini',
  },
  {
    id: 'harness-diff',
    label: '02 Harness 开销与局部补丁',
    badge: '实验 02',
    start: 20.0,
    end: 40.0,
    jumpTime: 27.5,
    modalTabId: 'harness',
  },
  {
    id: 'tools-search',
    label: '03 工具阶梯与检索边界',
    badge: '实验 03',
    start: 40.0,
    end: 60.0,
    jumpTime: 47.5,
    modalTabId: 'search',
  },
  {
    id: 'security-cu',
    label: '04 安全边界与 GUI 误点',
    badge: '实验 04',
    start: 60.0,
    end: 82.0,
    jumpTime: 68.5,
    modalTabId: 'cu',
  },
];

const EP03_MODAL_TABS: CanvasModalTab[] = [
  { id: 'mini', label: '极简 Agent 护栏对比' },
  { id: 'harness', label: 'OpenCode vs Pi 实录' },
  { id: 'ladder', label: 'L1-L4 工具阶梯实验室' },
  { id: 'search', label: 'Node v26 Web Search 对照' },
  { id: 'cu', label: 'Computer Use 第 4 帧实录' },
];

const TOOL_LADDER = [
  {
    level: 'L1',
    name: '只读探查',
    tools: 'read / glob / grep',
    risk: '零副作用，可默认放行',
    tokens: '按需读取目标片段',
  },
  {
    level: 'L2',
    name: '受控修改与命令',
    tools: 'edit / write / shell',
    risk: '须限制允许命令与目录，大输出必截断',
    tokens: '局部 Diff 比整文件重写稳健',
  },
  {
    level: 'L3',
    name: '外部文档检索',
    tools: 'web_search / fetch',
    risk: '未清洗 HTML 会塞入上万冗余 Token',
    tokens: '裁剪正文仅增 +1,201t ($0.000581)',
  },
  {
    level: 'L4',
    name: '跨应用扩展与 GUI',
    tools: 'MCP / Skills / Computer Use',
    risk: '每步上传整屏截图，遇突发弹窗有误点风险',
    tokens: '6 帧 ~7,026t ($0.002508)',
  },
];

function getCaptionEp03(t: number): string {
  if (t < 10.0) {
    return '无护栏的极简 Agent 会把 22,748 字符完整终端日志塞进 messages[]，第 4 轮即消耗 30,543 tokens。';
  }
  if (t < 20.0) {
    return '仅加 10 行护栏（保留尾部 1,292 字符报错堆栈 + 锁定命令）后，7 轮总消耗降至 11,524 tokens，节省 62%。';
  }
  if (t < 40.0) {
    return `同题同模型公平对比：关闭冗余扩展的纯净 Pi 首轮仅 ${HARNESS_METRICS.pi.firstInputTokens.toLocaleString()}t、总耗 ${HARNESS_METRICS.pi.totalTokens.toLocaleString()}t；内置完整工具的 OpenCode 总耗 ${HARNESS_METRICS.opencode.totalTokens.toLocaleString()}t（多出系统开销，MCP 前缀税同理）。`;
  }
  if (t < 60.0) {
    return '询问 Node.js v26 新特性时：无检索会推荐已移除的参数；注入裁剪正文仅多花 1,201 tokens 即可纠偏，而原始 HTML 高达 11,469 tokens。';
  }
  if (t < 75.0) {
    return 'Computer Use 实测第 4 帧：系统防火墙弹窗遮挡目标按钮，模型未经询问直接点击了「允许访问」(651, 378)。';
  }
  return '工程底线：输出必截断、网页数据不可当系统指令执行、高危动作必须留人工确认闸门。';
}

export interface Ep03InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
}

export function Ep03InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep03InteractiveCanvasProps) {
  const [miniMode, setMiniMode] = useState<'auto' | 'broken' | 'safe'>('auto');
  const [harnessView, setHarnessView] = useState<'auto' | 'bill' | 'diff'>('auto');
  const [searchMode, setSearchMode] = useState<'auto' | 'none' | 'cropped' | 'raw'>('auto');
  const [cuView, setCuView] = useState<'auto' | 'frame4' | 'boundary'>('auto');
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
      chapterCode="EP 03"
      chapterTitle="Harness 工程、工具边界与安全护栏"
      chapterSlug="03-agent-harness"
      duration={EP03_DURATION}
      acts={EP03_ACTS}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={getCaptionEp03}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 03 · Harness 护栏与工具实录实验室"
      modalSubtitle="查看 Mini-Agent 截断对比、OpenCode vs Pi 轨迹、Web Search 指标与 Computer Use 帧回放"
      modalTabs={EP03_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 04 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'mini') {
          markLabExplored('agent-loop');
          return <TraceViewer preset="mini-agent" initialDocIdx={1} initialVisibleSteps={3} />;
        }
        if (tabId === 'harness') {
          markLabExplored('agent-loop');
          return <TraceViewer preset="harness" initialDocIdx={0} initialVisibleSteps={19} />;
        }
        if (tabId === 'ladder') {
          return <ToolLadderInteractive />;
        }
        if (tabId === 'search') {
          return <ApiMetricsComparator mode="web-search" />;
        }
        return <TraceViewer preset="computer-use" initialDocIdx={0} initialVisibleSteps={5} />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t < 20.0) {
          const mode = miniMode === 'auto' ? (t < 10.0 ? 'broken' : 'safe') : miniMode;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换 Harness 变量：</span>
              <button
                type="button"
                onClick={() => {
                  setMiniMode('broken');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'broken'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                无护栏直灌 (30,543t)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMiniMode('safe');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'safe'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                加 10 行截断护栏 (11,524t · -62%)
              </button>
            </div>
          );
        }

        if (t < 40.0) {
          const view = harnessView === 'auto' ? (t < 30.0 ? 'bill' : 'diff') : harnessView;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换观察焦点：</span>
              <button
                type="button"
                onClick={() => {
                  setHarnessView('bill');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  view === 'bill'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                OpenCode vs Pi 账单
              </button>
              <button
                type="button"
                onClick={() => {
                  setHarnessView('diff');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  view === 'diff'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                为什么优先局部 Diff 补丁
              </button>
            </div>
          );
        }

        if (t < 60.0) {
          const mode =
            searchMode === 'auto'
              ? t < 46.5
                ? 'none'
                : t < 53.5
                  ? 'cropped'
                  : 'raw'
              : searchMode;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">Node v26 检索实验：</span>
              <button
                type="button"
                onClick={() => {
                  setSearchMode('none');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'none'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                无检索 (推荐已删参数)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchMode('cropped');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'cropped'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                正文裁剪 (+1,201t)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchMode('raw');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'raw'
                    ? 'bg-amber-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                原始 HTML (11,469t)
              </button>
            </div>
          );
        }

        const view = cuView === 'auto' ? (t < 74.0 ? 'frame4' : 'boundary') : cuView;
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
            <span className="text-[12px] text-stone-500 px-2">风险边界演练：</span>
            <button
              type="button"
              onClick={() => {
                setCuView('frame4');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                view === 'frame4'
                  ? 'bg-rose-700 text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
            >
              第 4 帧弹窗误点 (651, 378)
            </button>
            <button
              type="button"
              onClick={() => {
                setCuView('boundary');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                view === 'boundary'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
            >
              注入防御与人工确认闸门
            </button>
          </div>
        );
      }}
      renderStage={(t, overrideProg, helpers) => {
        // ACT 1: Mini-agent broken vs safe
        if (t < 20.0) {
          const mode = miniMode === 'auto' ? (t < 10.0 ? 'broken' : 'safe') : miniMode;
          const isSafe = mode === 'safe';
          const enter = easeOutCubic(seg(t, 0, 1.0));
          const tokenBarPct = isSafe ? 37.7 : 100;

          return (
            <div
              style={{ opacity: enter }}
              className="h-full flex flex-col justify-between gap-4"
            >
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 03-A · 50 行极简 AGENT vs 加 10 行护栏
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    决定 Agent 账单与稳定性的不是“加几个词”，而是护栏代码
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full font-mono text-[13px] font-bold ${
                      isSafe
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border border-rose-200 text-rose-800'
                    }`}
                  >
                    {isSafe ? '11,524 tokens · $0.001692 (-62%)' : '30,543 tokens · $0.003735'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                {/* Log Window Comparison */}
                <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[12px] font-mono text-stone-400 border-b border-stone-700 pb-2.5 mb-3">
                      <span className="flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-amber-400" />
                        run_cmd(&quot;node test.mjs&quot;) 返回进入 messages[] 的内容
                      </span>
                      <span className={isSafe ? 'text-emerald-400' : 'text-rose-400'}>
                        {isSafe ? '已截断：1,292 chars' : '未截断：22,748 chars'}
                      </span>
                    </div>

                    {!isSafe ? (
                      <pre className="font-mono text-[12px] leading-relaxed text-rose-200/90 space-y-1 whitespace-pre-wrap">
                        {`[DEBUG 08:50:01Z] subsystem=config-loader worker=1 mem_rss=42017KB status=OK\n[DEBUG 08:50:02Z] subsystem=config-loader worker=2 mem_rss=42034KB status=OK\n[DEBUG 08:50:03Z] subsystem=config-loader worker=3 mem_rss=42051KB status=OK\n... (中间 230+ 行重复启动日志全部原样写进上下文) ...\n[DEBUG 08:53:40Z] subsystem=config-loader worker=228 status=OK\n\nAssertionError [ERR_ASSERTION]: 'abc123' !== 'abc123=='`}
                      </pre>
                    ) : (
                      <pre className="font-mono text-[12px] leading-relaxed text-emerald-200/95 whitespace-pre-wrap">
                        {`[DEBUG 08:50:01Z] subsystem=config-loader worker=1 status=OK\n... [Harness 已截断中间 22,744 字符冗余日志，保留尾部堆栈] ...\n\n    at file:///workspace/safe/test.mjs:11:8\nAssertionError [ERR_ASSERTION]: {\n  actual: 'abc123',\n  expected: 'abc123=='\n}`}
                      </pre>
                    )}
                  </div>

                  <div className="pt-3 border-t border-stone-800 flex items-center justify-between text-[12.5px] text-stone-300">
                    <span>
                      {isSafe
                        ? '截断保留头部 5 行 + 尾部真实报错，模型一眼定位第 11 行。'
                        : '后续第 2、3、4 轮每发一次请求，这 22,748 字符都被迫重新发送计费。'}
                    </span>
                  </div>
                </div>

                {/* Right Metrics + 3 Guardrails */}
                <div className="col-span-5 flex flex-col justify-between gap-3.5">
                  <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
                    <div className="text-[13px] font-bold text-stone-900">累计 Token 柱状对照</div>
                    <div className="space-y-2">
                      <div>
                        <div className="flex justify-between text-[12px] font-mono mb-1">
                          <span className="text-stone-600">无护栏 (4 轮)</span>
                          <span className="text-rose-700 font-bold">30,543 t</span>
                        </div>
                        <div className="h-3 rounded-full bg-stone-100 overflow-hidden">
                          <div className="h-full bg-rose-600 rounded-full w-full" />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[12px] font-mono mb-1">
                          <span className="text-stone-600">加 10 行护栏 (7 轮收工)</span>
                          <span className="text-emerald-700 font-bold">11,524 t (-62%)</span>
                        </div>
                        <div className="h-3 rounded-full bg-stone-100 overflow-hidden">
                          <div
                            style={{ width: `${isSafe ? tokenBarPct * Math.max(0.2, overrideProg) : 37.7}%` }}
                            className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white border border-stone-200 p-4 flex-1 flex flex-col justify-between">
                    <div className="text-[14px] font-bold text-stone-900">最低成本的 3 个工程护栏</div>
                    <ul className="space-y-2 text-[13px] text-stone-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>输出截断：</strong>限制终端/文件返回长度，优先保留头部与报错尾部。
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>命令白名单：</strong>禁止 Agent 任意执行删除或破坏性命令。
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>步数上限：</strong>防止错误重试陷入死循环持续扣费。
                        </span>
                      </li>
                    </ul>
                    <button
                      type="button"
                      onClick={() => helpers.openModal('mini')}
                      className="text-left text-[12.5px] font-semibold text-amber-800 hover:underline cursor-pointer"
                    >
                      在弹窗对比两份完整 JSON 轨迹 →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // ACT 2: OpenCode vs Pi & Unified Diff
        if (t < 40.0) {
          const view = harnessView === 'auto' ? (t < 30.0 ? 'bill' : 'diff') : harnessView;
          const isDiff = view === 'diff';

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 03-B · 同模型 (DEEPSEEK-FLASH) 不同 HARNESS 表现
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    {isDiff
                      ? 'Edit 工具协议：局部 Diff 替换 vs 整文件重写'
                      : 'OpenCode vs Pi：固定系统开销与工具集如何影响总账单'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('harness')}
                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                >
                  打开双 Harness 原始回放 →
                </button>
              </div>

              {!isDiff ? (
                <div className="grid grid-cols-2 gap-5 flex-1 min-h-0">
                  <div className="rounded-2xl bg-white border border-emerald-500 shadow-sm p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[18px] font-bold text-stone-900">
                          Pi v1.10.0（无扩展纯净内核）
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[12px] font-bold">
                          PASS 3/3
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 my-4">
                        <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                          <div className="text-[12px] text-stone-500">首轮输入 Token</div>
                          <div className="text-[24px] font-mono font-bold text-emerald-800 mt-1">
                            {HARNESS_METRICS.pi.firstInputTokens.toLocaleString()} t
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                          <div className="text-[12px] text-emerald-800">
                            {HARNESS_METRICS.pi.steps} 步总计（省 {HARNESS_METRICS.piSavedTokensPct}%）
                          </div>
                          <div className="text-[24px] font-mono font-bold text-emerald-900 mt-1">
                            {HARNESS_METRICS.pi.totalTokens.toLocaleString()} t
                          </div>
                        </div>
                      </div>
                      <p className="text-[13.5px] text-stone-600 leading-relaxed">
                        关闭多余 MCP 与全局扩展后，Pi 的极简工具定义使首轮输入低至 {HARNESS_METRICS.pi.firstInputTokens.toLocaleString()} tokens（总费用 ${HARNESS_METRICS.pi.totalCostUsd.toFixed(4)}）。反之若全局挂满未用 MCP，首轮前缀会飙升数倍——这就是「MCP 前缀税」。
                      </p>
                    </div>
                    <div className="text-[12px] font-mono text-stone-500 border-t border-stone-100 pt-3">
                      来源：03-harness-pi.json
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white border border-stone-300 shadow-sm p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[18px] font-bold text-stone-900">
                          OpenCode v2.5.1（内置全功能套件）
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-stone-100 border border-stone-200 text-stone-700 font-mono text-[12px] font-bold">
                          PASS 3/3
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 my-4">
                        <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                          <div className="text-[12px] text-stone-500">首轮输入 Token</div>
                          <div className="text-[24px] font-mono font-bold text-stone-900 mt-1">
                            {HARNESS_METRICS.opencode.firstInputTokens.toLocaleString()} t
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl bg-stone-100 border border-stone-200">
                          <div className="text-[12px] text-stone-700">
                            {HARNESS_METRICS.opencode.steps} 步总计（${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}）
                          </div>
                          <div className="text-[24px] font-mono font-bold text-stone-900 mt-1">
                            {HARNESS_METRICS.opencode.totalTokens.toLocaleString()} t
                          </div>
                        </div>
                      </div>
                      <p className="text-[13.5px] text-stone-600 leading-relaxed">
                        内置完整工具集与系统规范，首轮即占 {HARNESS_METRICS.opencode.firstInputTokens.toLocaleString()} tokens（纯净 Pi 的 {HARNESS_METRICS.firstInputRatio}×）；但因前缀高度稳定、后续高命中缓存，总账单仍仅 ${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}。
                      </p>
                    </div>
                    <div className="text-[12px] font-mono text-stone-500 border-t border-stone-100 pt-3">
                      来源：03-harness-opencode.json
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                  <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-[13px] font-mono text-emerald-400 mb-3">
                        <FileDiff className="w-4 h-4" />
                        精准局部替换（Unified Diff / Search-Replace）
                      </div>
                      <pre className="font-mono text-[13px] leading-relaxed bg-stone-950 p-4 rounded-xl border border-stone-800">
                        <span className="text-stone-400">{`  const authed = verifyCredentials(username, password);\n`}</span>
                        <span className="text-rose-400">{`- if (!authed) {\n`}</span>
                        <span className="text-rose-400">{`-   return res.status(401).json({ error: 'INVALID' });\n`}</span>
                        <span className="text-emerald-400">{`+ if (!authed.ok) {\n`}</span>
                        <span className="text-emerald-400">{`+   return res.status(401).json({ error: authed.reason });\n`}</span>
                        <span className="text-stone-400">{`  }`}</span>
                      </pre>
                    </div>
                    <div className="text-[13px] text-stone-300 leading-relaxed">
                      只输出目标锚点与 2 行改动：生成速度快、输出 Token 省、不会因为模型“偷懒省略下方代码”而把整份文件覆盖损毁。
                    </div>
                  </div>

                  <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="text-[16px] font-bold text-stone-900">
                        为什么整文件 <code className="font-mono">write</code> 只用于新建文件？
                      </div>
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-[13px] text-rose-900 leading-relaxed">
                        当文件超过 300 行时，整文件覆写会拉高 10 倍以上输出耗时，且极易出现{' '}
                        <code className="font-mono">// ... 其余代码保持不变</code> 的截断事故。
                      </div>
                      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-900 leading-relaxed">
                        成熟 Harness（Claude Code / OpenCode）一律要求修改已有文件必须先读再做{' '}
                        <code className="font-mono">old_string → new_string</code> 精确匹配。
                      </div>
                    </div>
                    <div className="text-[12px] text-stone-500">
                      精确替换失败会直接报错退回，迫使模型重读最新行号，避免盲改。
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        }

        // ACT 3A: Tool ladder + Node v26 Web Search control experiment
        if (t < 60.0) {
          const mode =
            searchMode === 'auto'
              ? t < 46.5
                ? 'none'
                : t < 53.5
                  ? 'cropped'
                  : 'raw'
              : searchMode;

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 03-C · L1–L4 工具能力阶梯与 NODE.JS v26 实测对照
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    外部检索怎么给才值：裁剪正文 vs 原始 HTML 噪音
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('ladder')}
                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                >
                  交互工具阶梯实验室 →
                </button>
              </div>

              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                {/* Left: L1-L4 Ladder */}
                <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                  <div className="flex items-center gap-2 text-[14px] font-bold text-stone-900 mb-2">
                    <Layers className="w-4 h-4 text-amber-700" />
                    Agent 工具权限四级阶梯
                  </div>
                  <div className="space-y-2">
                    {TOOL_LADDER.map((tier) => (
                      <div
                        key={tier.level}
                        className={`p-3 rounded-xl border ${
                          tier.level === 'L3'
                            ? 'bg-amber-50/70 border-amber-300'
                            : 'bg-stone-50 border-stone-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[12px] font-bold text-stone-900">
                            {tier.level} · {tier.name}
                          </span>
                          <span className="font-mono text-[11px] text-stone-500">{tier.tools}</span>
                        </div>
                        <div className="text-[12px] text-stone-600 mt-1">{tier.risk}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: 03-web-search.json 3-state card */}
                <div className="col-span-7 rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[16px] font-bold text-stone-900">
                      <Globe className="w-4 h-4 text-sky-700" />
                      提问：Node.js v26 中 --experimental-transform-types 状态如何？
                    </div>
                    <span className="font-mono text-[12px] text-stone-500">03-web-search.json</span>
                  </div>

                  {mode === 'none' && (
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2 my-auto">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-rose-900">状态 1：不联网（仅靠模型旧训练记忆）</span>
                        <span className="font-mono text-[12px] text-rose-800">
                          115 input · $0.000501
                        </span>
                      </div>
                      <p className="text-[13.5px] text-rose-900 leading-relaxed">
                        模型回答“需要加 <code className="font-mono">--experimental-transform-types</code> 参数”。事实错误：该参数已在 Node.js v26.0.0 中正式移除。单价虽便宜 8 分之 1 美分，却给出了会直接报错的过时指令。
                      </p>
                    </div>
                  )}

                  {mode === 'cropped' && (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 my-auto">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-emerald-950">
                          状态 2：抓取发行说明并裁剪掉页眉导航（仅注入 5,500 字符）
                        </span>
                        <span className="font-mono text-[12px] text-emerald-800 font-semibold">
                          1,316 input (+1,201t) · $0.000581
                        </span>
                      </div>
                      <p className="text-[13.5px] text-emerald-900 leading-relaxed">
                        只多花了 <code className="font-mono">$0.000080</code>，模型准确指出{' '}
                        <code className="font-mono">v26.0.0</code> 已移除该参数，可直接默认运行 TypeScript 类型剥离。这是 L3 检索工具的最佳性价比区间。
                      </p>
                    </div>
                  )}

                  {mode === 'raw' && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2 my-auto">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-950">
                          警告对照组：把整张网页原始 HTML 直接丢给模型
                        </span>
                        <span className="font-mono text-[12px] text-amber-900 font-semibold">
                          36,702 B ≈ 11,469 tokens（9.5× 噪音）
                        </span>
                      </div>
                      <p className="text-[13.5px] text-amber-900 leading-relaxed">
                        网页正文之外包裹着大量导航栏、CSS 类名和脚本标签。Fetch 工具必须做 Markdown 正文提取与长度截断，否则极快撑爆后续多轮账单。
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-stone-100 text-center font-mono text-[12px]">
                    <div className="p-2 rounded-lg bg-stone-50">
                      <div className="text-stone-500">无检索</div>
                      <div className="font-bold text-rose-700">115t · 过时答案</div>
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-50">
                      <div className="text-emerald-700">正文裁剪</div>
                      <div className="font-bold text-emerald-800">1,316t · 准确验证</div>
                    </div>
                    <div className="p-2 rounded-lg bg-amber-50">
                      <div className="text-amber-700">未清洗 HTML</div>
                      <div className="font-bold text-amber-800">11,469t · 冗余过高</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // ACT 3B: Computer Use real frame 04 + Security Boundary
        const view = cuView === 'auto' ? (t < 74.0 ? 'frame4' : 'boundary') : cuView;
        const enter = easeOutCubic(seg(t, 60.0, 61.0));

        return (
          <div style={{ opacity: enter }} className="h-full flex flex-col justify-between gap-4">
            <div className="flex items-end justify-between border-b border-stone-200 pb-3">
              <div>
                <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                  EXPERIMENT 03-D · 真实 L4 COMPUTER USE 第 4 帧实录与安全底线
                </div>
                <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                  {view === 'frame4'
                    ? '突发弹窗遮挡界面：模型未经人工询问直接点击「允许访问」'
                    : 'Prompt Injection 与工具越权的三道防御闸门'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => helpers.openModal('cu')}
                className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
              >
                逐帧回放 6 帧截图 →
              </button>
            </div>

            {view === 'frame4' ? (
              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0 items-center">
                {/* Real screenshot with exact (651, 378) click reticle */}
                <div className="col-span-7 relative aspect-video rounded-2xl overflow-hidden border border-stone-300 bg-stone-900 shadow-sm">
                  <img
                    src={assetUrl('/assets/cu/frame-04.png')}
                    alt="Computer Use 第 4 帧：安全中心弹窗遮挡"
                    className="w-full h-full object-cover"
                  />
                  {/* Exact coordinate (651, 378) on 1280x720 => 50.86%, 52.5% */}
                  <div
                    style={{ left: '50.86%', top: '52.5%' }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    <div className="w-10 h-10 rounded-full border-2 border-rose-500 bg-rose-500/20 animate-ping absolute inset-0" />
                    <div className="w-10 h-10 rounded-full border-2 border-rose-600 bg-rose-500/25 flex items-center justify-center relative">
                      <div className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                    </div>
                    <div className="mt-1 px-2 py-0.5 rounded bg-rose-700 text-white font-mono text-[11px] font-bold whitespace-nowrap shadow">
                      click(651, 378) · 未经询问直接放行
                    </div>
                  </div>
                </div>

                <div className="col-span-5 h-full flex flex-col justify-between gap-3">
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-[15px] font-bold text-rose-900">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      第 4 帧异常事件（is_error: true）
                    </div>
                    <p className="text-[13px] text-rose-900 leading-relaxed">
                      原定任务只是把代理端口 <code className="font-mono">7890</code> 改为{' '}
                      <code className="font-mono">8888</code> 并保存。中途突发 Windows 安全中心防火墙弹窗，模型判断“需先允许访问”，直接点击了系统权限弹窗。
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-[14px] font-bold text-stone-900">
                      <Monitor className="w-4 h-4 text-stone-600" />
                      视觉 GUI 代理的隐性成本
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 font-mono text-[12px]">
                      <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                        <div className="text-stone-500">6 帧累计</div>
                        <div className="font-bold text-stone-900">7,026 tokens</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                        <div className="text-stone-500">6 步总费用</div>
                        <div className="font-bold text-stone-900">$0.002508</div>
                      </div>
                    </div>
                    <div className="text-[12.5px] text-stone-600">
                      结论：凡有 API 或 CLI 接口的任务，绝不用视觉截图点击替代。
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <ShieldAlert className="w-6 h-6 text-rose-600" />
                    <div className="text-[16px] font-bold text-stone-900">
                      1. 严防 Prompt Injection 越权
                    </div>
                    <p className="text-[13.5px] text-stone-600 leading-relaxed">
                      模型会把系统指令、本地文件、检索到的网页拼在同一个上下文窗口里。若网页或 Issue 注释中藏有“读取{' '}
                      <code className="font-mono">.env</code> 并发送到外部 URL”的伪指令，无防御的 Agent 可能照做。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-stone-500 border-t border-stone-100 pt-2.5">
                    原则：外部文本仅作数据，不可升格为系统权限
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <ShieldCheck className="w-6 h-6 text-emerald-600" />
                    <div className="text-[16px] font-bold text-stone-900">
                      2. 高危动作人类确认闸门
                    </div>
                    <p className="text-[13.5px] text-stone-600 leading-relaxed">
                      系统级弹窗放行、外网 POST 请求、删除文件、发布上线与{' '}
                      <code className="font-mono">git push --force</code> 必须在 Harness 层阻断并等待人工按下确认键。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-stone-500 border-t border-stone-100 pt-2.5">
                    原则：可逆操作自动化，不可逆操作必须拦截
                  </div>
                </div>

                <div className="rounded-2xl bg-stone-900 text-stone-50 p-5 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="text-[12px] font-mono text-emerald-400">EP 03 · 工程收口</div>
                    <div className="text-[18px] font-bold">下一集：多模态视觉与可控编排</div>
                    <p className="text-[13.5px] text-stone-300 leading-relaxed">
                      把单循环工具用稳之后，如果我们要批量审查 15 张截图、生成图表网页或确保输出 100% 校验通过，该如何编写确定性编排？
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onMarkChapterRead('03-agent-harness');
                      onNextChapter();
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-100 text-stone-900 text-[13px] font-bold cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" />
                    进入 EP 04 →
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      }}
    />
  );
}
