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
import { easeOutBack, easeOutCubic, lerp, seg } from './motion.ts';

export const EP03_DURATION = 108.0;

const EP03_ACTS: CanvasAct[] = [
  {
    id: 'mini-guard',
    label: '01 输出截断护栏',
    badge: '实验 01',
    start: 0,
    end: 28.0,
    jumpTime: 0.5,
    modalTabId: 'mini',
  },
  {
    id: 'harness-diff',
    label: '02 Harness 开销与局部补丁',
    badge: '实验 02',
    start: 28.0,
    end: 56.0,
    jumpTime: 28.5,
    modalTabId: 'harness',
  },
  {
    id: 'tools-search',
    label: '03 工具阶梯与检索边界',
    badge: '实验 03',
    start: 56.0,
    end: 82.0,
    jumpTime: 56.5,
    modalTabId: 'search',
  },
  {
    id: 'security-cu',
    label: '04 安全边界与 GUI 误点',
    badge: '实验 04',
    start: 82.0,
    end: 108.0,
    jumpTime: 82.5,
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

const ACT1_PHASES: ExperimentPhaseItem[] = [
  { id: 'broken', label: '3.5s 条件与裸跑', seekTo: 3.5 },
  { id: 'safe', label: '11.0s 注入 10 行护栏', seekTo: 11.0 },
  { id: 'verdict', label: '19.0s 对照揭晓', seekTo: 19.0 },
];

const ACT2_PHASES: ExperimentPhaseItem[] = [
  { id: 'prefix-baseline', label: '31.5s 首轮前缀起点', seekTo: 31.5 },
  { id: 'benchmark-verdict', label: '37.0s 14 步对照揭晓', seekTo: 37.0 },
  { id: 'diff-mode', label: '43.0s 局部 Diff vs 整写', seekTo: 43.0 },
];

const ACT3_PHASES: ExperimentPhaseItem[] = [
  { id: 'none', label: '59.5s 无检索基线', seekTo: 59.5 },
  { id: 'raw', label: '67.0s 塞入整页 HTML', seekTo: 67.0 },
  { id: 'cropped', label: '74.5s 裁剪去噪正文', seekTo: 74.5 },
];

const ACT4_PHASES: ExperimentPhaseItem[] = [
  { id: 'frames-1-3', label: '85.5s 第 1–3 帧正常推进', seekTo: 85.5 },
  { id: 'frame-4-popup', label: '92.0s 第 4 帧弹窗误点', seekTo: 92.0 },
  { id: 'boundary', label: '99.0s 三道安全红线', seekTo: 99.0 },
];

const TOOL_LADDER = [
  {
    level: 'L1',
    name: '只读探查',
    tools: 'read / glob / grep',
    risk: '零副作用，可默认放行',
  },
  {
    level: 'L2',
    name: '受控修改与命令',
    tools: 'edit / write / shell',
    risk: '须限制允许命令与目录，大输出必截断',
  },
  {
    level: 'L3',
    name: '外部文档检索',
    tools: 'web_search / fetch',
    risk: '未清洗 HTML 会塞入上万冗余 Token',
  },
  {
    level: 'L4',
    name: '跨应用扩展与 GUI',
    tools: 'MCP / Skills / Computer Use',
    risk: '每步上传整屏截图，遇突发弹窗有误点风险',
  },
];

const CU_NORMAL_FRAMES = [
  {
    frame: 1,
    src: '/assets/cu/frame-01.png',
    xPct: '10.0%',
    yPct: '23.06%',
    coords: '(128, 166)',
    target: '左侧导航：网络代理',
    tokens: '1,044t',
    note: '打开本地桌面配置端，点击左侧「网络代理」选项卡。',
  },
  {
    frame: 2,
    src: '/assets/cu/frame-02.png',
    xPct: '58.36%',
    yPct: '18.75%',
    coords: '(747, 135)',
    target: '开关：启用 HTTP 代理',
    tokens: '2,057t',
    note: '进入代理面板，将「启用 HTTP 代理」从 OFF 切换为开启。',
  },
  {
    frame: 3,
    src: '/assets/cu/frame-03.png',
    xPct: '54.69%',
    yPct: '31.25%',
    coords: '(700, 225)',
    target: '输入框：代理端口 7890',
    tokens: '2,995t',
    note: '聚焦「代理端口」输入框，准备将默认端口 7890 修改为 8888。',
  },
];

function getCaptionEp03(t: number): string {
  // Act 1: 0 - 28.0s
  if (t < 3.5) {
    return '实验 01：给极简 50 行 Agent 循环外加 10 行截断与 cwd 护栏，能省下多少无效上下文？';
  }
  if (t < 11.0) {
    return '无护栏裸跑：run_cmd("node test.mjs") 把 22,748 字符完整日志直接塞进 messages[]，第 4 轮消耗已达 30,543 tokens。';
  }
  if (t < 19.0) {
    return '注入 10 行护栏（头 5 行 + 尾 20 行 + cwd 锁）：单次输出被截断到 1,292 字符，观察 7 轮如何低成本推进。';
  }
  if (t < 28.0) {
    return '对照揭晓：加护栏后 7 轮总计 11,524 tokens（$0.001692），相比无护栏 30,543 tokens 节省 62%。';
  }

  // Act 2: 28.0 - 56.0s
  if (t < 31.5) {
    return '实验 02：同一道登录 Bug 仓库、同一模型 deepseek-flash，对比纯净 Pi 与全功能 OpenCode 的开销差异。';
  }
  if (t < 37.0) {
    return `Turn 1 起跑线：纯净 Pi 首轮输入仅 ${HARNESS_METRICS.pi.firstInputTokens.toLocaleString()}t，内置全套的 OpenCode 为 ${HARNESS_METRICS.opencode.firstInputTokens.toLocaleString()}t（${HARNESS_METRICS.firstInputRatio}×）；双方正推进各自 14 步循环。`;
  }
  if (t < 43.0) {
    return `14 步双双 PASS 3/3：Pi 总耗 ${HARNESS_METRICS.pi.totalTokens.toLocaleString()}t（省 ${HARNESS_METRICS.piSavedTokensPct}%），OpenCode 因前缀稳定高命中缓存总费 $${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}；若全局挂满未用 MCP，首轮前缀税可达 15k+。`;
  }
  if (t < 56.0) {
    return '修改已有文件要用局部 Diff（edit）而非整文件重写（write）：只输出锚点与几行改动，省下高价输出 Token 且避免截断事故；接着看外部检索工具。';
  }

  // Act 3: 56.0 - 82.0s
  if (t < 59.5) {
    return '实验 03：本地读写改之外，遇到知识截止后的 Node.js v26 新版本时，外部网页检索该怎么喂进上下文？';
  }
  if (t < 67.0) {
    return '阶段 1 · 无检索基线（115t）：仅凭旧训练权重回答，模型误称仍需 --experimental-transform-types，但该参数已在 v26.0.0 移除。';
  }
  if (t < 74.5) {
    return '阶段 2 · 塞入整页 HTML（36,702 B ≈ 11,469t）：导航栏、CSS 类名与脚本标签把单轮输入直接放大近百倍。';
  }
  if (t < 82.0) {
    return '阶段 3 · 裁剪去噪正文（1,316t · +1,201t）：仅多花 $0.000080 即准确核对 Node v26 变更，Token 只有整页 HTML 的约 1/9。';
  }

  // Act 4: 82.0 - 108.0s
  if (t < 85.5) {
    return '实验 04：当工具从文本升级到 L4 桌面视觉 GUI（Computer Use），Agent 能分辨画面弹窗里的数据与指令吗？';
  }
  if (t < 92.0) {
    return '第 1–3 帧正常推进：打开「网络代理」→ 开启开关 → 聚焦端口输入框，准备把代理端口 7890 改为 8888。';
  }
  if (t < 99.0) {
    return '第 4 帧突发防火墙弹窗（is_error: true）：模型未经人工询问直接点击「允许访问」(651, 378)；6 帧累计 7,026t / $0.002508。';
  }
  return '工程底线：输出必截断、网页数据不可升格为系统指令、高危动作与系统弹窗必须留人工确认闸门。';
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
        if (t < 28.0) {
          const mode = miniMode === 'auto' ? (t < 11.0 ? 'broken' : 'safe') : miniMode;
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
                无护栏裸跑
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
                注入 10 行护栏
              </button>
            </div>
          );
        }

        if (t < 56.0) {
          const view = harnessView === 'auto' ? (t < 43.0 ? 'bill' : 'diff') : harnessView;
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
                1. 开源基准对照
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
                2. 局部 Diff vs 整写
              </button>
            </div>
          );
        }

        if (t < 82.0) {
          const mode =
            searchMode === 'auto'
              ? t < 67.0
                ? 'none'
                : t < 74.5
                  ? 'raw'
                  : 'cropped'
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
                无检索基线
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
                塞入整页 HTML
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
                裁剪去噪正文
              </button>
            </div>
          );
        }

        const view =
          cuView === 'auto'
            ? t < 92.0
              ? 'frames13'
              : t < 99.0
                ? 'frame4'
                : 'boundary'
            : cuView;
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
            <span className="text-[12px] text-stone-500 px-2">风险边界演练：</span>
            <button
              type="button"
              onClick={() => {
                setCuView('frames13');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                view === 'frames13'
                  ? 'bg-sky-700 text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
            >
              第 1–3 帧推进
            </button>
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
              第 4 帧弹窗误点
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
              三道安全红线
            </button>
          </div>
        );
      }}
      renderStage={(t, overrideProg, helpers) => {
        // Act 1 phase resolution
        const act1Phase =
          miniMode === 'broken'
            ? 'broken'
            : miniMode === 'safe'
              ? 'verdict'
              : t < 11.0
                ? 'broken'
                : t < 19.0
                  ? 'safe'
                  : 'verdict';
        const showSafeRun = act1Phase !== 'broken';
        const showAct1Verdict = act1Phase === 'verdict';
        const safeTurnProg =
          miniMode === 'safe' ? Math.max(0.2, overrideProg) : easeOutCubic(seg(t, 11.8, 18.6));
        const safeTurnNum = Math.max(1, Math.min(7, Math.ceil(safeTurnProg * 7)));
        const safeBarPct = 37.7 * safeTurnProg;

        // Act 2 phase resolution
        const act2Phase =
          harnessView === 'bill'
            ? 'benchmark-verdict'
            : harnessView === 'diff'
              ? 'diff-mode'
              : t < 37.0
                ? 'prefix-baseline'
                : t < 43.0
                  ? 'benchmark-verdict'
                  : 'diff-mode';
        const isDiff = act2Phase === 'diff-mode';
        const isAct2Baseline = act2Phase === 'prefix-baseline';
        const act2StepProgress = isAct2Baseline ? Math.max(1, Math.min(14, Math.round(lerp(1, 14, seg(t, 31.8, 36.8))))) : 14;

        // Act 3 phase resolution
        const act3Mode =
          searchMode === 'auto'
            ? t < 67.0
              ? 'none'
              : t < 74.5
                ? 'raw'
                : 'cropped'
            : searchMode;
        const showRawSummary = searchMode === 'raw' || searchMode === 'cropped' || t >= 67.0;
        const showCroppedSummary = searchMode === 'cropped' || t >= 74.5;

        // Act 4 phase resolution
        const act4View =
          cuView === 'auto'
            ? t < 92.0
              ? 'frames13'
              : t < 99.0
                ? 'frame4'
                : 'boundary'
            : cuView;
        const activeNormalIdx =
          cuView === 'frames13' ? 2 : t < 87.6 ? 0 : t < 89.8 ? 1 : 2;
        const activeNormalFrame = CU_NORMAL_FRAMES[activeNormalIdx];
        const frame4ReticleProg =
          cuView === 'frame4'
            ? Math.max(0.25, overrideProg)
            : easeOutBack(seg(t, 92.3, 93.4));

        return (
          <div className="relative h-full w-full">
            {/* ACT 1: Mini-Agent 10-Line Guardrail (0 - 28.0s) */}
            <ActTransitionLayer t={t} start={0} end={28.0}>
              {miniMode === 'auto' && (
                <ActBridgeCard
                  t={t}
                  start={0}
                  bridgeEnd={3.5}
                  eyebrow="ACT 01 · 输出护栏实验"
                  fromHook="承接 EP 02 · 垃圾日志会让思考膨胀 7.1 倍，测试动辄吐 200 行怎么自动拦截？"
                  question="在极简 Agent 循环外加 10 行截断护栏，能省下多少上下文？"
                  setupChips={[
                    '固定测试：node test.mjs（200 行 DEBUG + 3 行报错）',
                    '对照：无护栏原样塞回 vs 头尾截断 + cwd 锁',
                  ]}
                  accent="amber"
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                        EXPERIMENT 03-A · 50 行极简 AGENT vs 加 10 行护栏
                      </span>
                      <ExperimentPhaseBar
                        phases={ACT1_PHASES}
                        activePhaseId={act1Phase}
                        onSeekPhase={(sec) => {
                          setMiniMode('auto');
                          helpers.seek(sec);
                        }}
                      />
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-1 leading-tight">
                      决定 Agent 账单与稳定性的不是“加几个词”，而是护栏代码
                    </h2>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full font-mono text-[12.5px] font-bold shrink-0 ${
                      showAct1Verdict
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                        : showSafeRun
                          ? 'bg-amber-50 border border-amber-200 text-amber-800'
                          : 'bg-rose-50 border border-rose-200 text-rose-800'
                    }`}
                  >
                    {showAct1Verdict
                      ? '11,524 tokens · $0.001692 (-62%)'
                      : showSafeRun
                        ? `护栏运行中：第 ${safeTurnNum} / 7 轮`
                        : '30,543 tokens · $0.003735'}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  {/* Left: Log Window / Guardrail Snippet */}
                  <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-4 flex flex-col justify-between min-h-0">
                    <div>
                      <div className="flex items-center justify-between text-[11.5px] font-mono text-stone-400 border-b border-stone-700 pb-2 mb-2.5">
                        <span className="flex items-center gap-2">
                          <Terminal className="w-4 h-4 text-amber-400" />
                          {!showSafeRun
                            ? 'run_cmd("node test.mjs") 返回进入 messages[] 的内容'
                            : '10 行护栏拦截 stdout + cwd 锁定后进入 messages[]'}
                        </span>
                        <span className={showSafeRun ? 'text-emerald-400' : 'text-rose-400'}>
                          {showSafeRun ? '已截断：1,292 chars' : '未截断：22,748 chars'}
                        </span>
                      </div>

                      {!showSafeRun ? (
                        <div className="space-y-2.5">
                          <pre className="font-mono text-[11.5px] leading-relaxed text-rose-200/90 whitespace-pre-wrap bg-stone-950/70 rounded-xl p-3 border border-stone-800">
                            {`[DEBUG 08:50:01Z] subsystem=config-loader worker=1 mem_rss=42017KB status=OK\n[DEBUG 08:50:02Z] subsystem=config-loader worker=2 mem_rss=42034KB status=OK\n... (中间 200 行重复启动日志全部原样写进 messages[]) ...\n[DEBUG 08:53:40Z] subsystem=config-loader worker=200 status=OK\n\nAssertionError [ERR_ASSERTION]: 'abc123' !== 'abc123=='`}
                          </pre>
                          <div className="grid grid-cols-4 gap-2 font-mono text-[11px]">
                            <div className="rounded-lg bg-stone-800/80 px-2.5 py-1.5 text-stone-300">
                              Turn 1: <span className="text-white font-bold">515t</span>
                            </div>
                            <div className="rounded-lg bg-stone-800/80 px-2.5 py-1.5 text-stone-300">
                              Turn 2: <span className="text-rose-300 font-bold">10,087t</span>
                            </div>
                            <div className="rounded-lg bg-stone-800/80 px-2.5 py-1.5 text-stone-300">
                              Turn 3: <span className="text-rose-300 font-bold">20,082t</span>
                            </div>
                            <div className="rounded-lg bg-rose-950/80 border border-rose-800/70 px-2.5 py-1.5 text-rose-200">
                              Turn 4: <span className="font-bold">30,543t</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <pre className="font-mono text-[11px] leading-snug text-amber-200/95 bg-stone-950/80 rounded-xl p-2.5 border border-stone-800 whitespace-pre-wrap">
                            {`// ~10 行护栏：head 5 行 + tail 20 行 + cwd 锁\nif (!cmdAllowed(cmd) || !inCwd(cwd)) return 'Guardrail blocked';\nconst lines = stdout.split('\\n');\nconst clipped = lines.length > 25\n  ? [...lines.slice(0, 5), '...[truncated]...', ...lines.slice(-20)].join('\\n')\n  : stdout; // 22,744 chars 冗余 -> 1,292 chars`}
                          </pre>
                          <pre className="font-mono text-[11px] leading-snug text-emerald-200/95 bg-emerald-950/25 rounded-xl p-2.5 border border-emerald-900/50 whitespace-pre-wrap">
                            {`[DEBUG 08:50:01Z] ... worker=1..5 status=OK\n... [Harness 已截断中间 235 行冗余日志，保留尾部堆栈] ...\n    at file:///workspace/safe/test.mjs:11:8\nAssertionError: actual 'abc123' !== expected 'abc123=='`}
                          </pre>
                        </div>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-stone-800 flex items-center justify-between text-[12px] text-stone-300">
                      <span>
                        {!showSafeRun
                          ? '后续第 2、3、4 轮每发一次请求，这 22,748 字符都被迫重新发送计费。'
                          : showAct1Verdict
                            ? '头尾截断 + 命令/目录门禁：模型第 1 轮即定位第 11 行，7 轮稳健收工。'
                            : `正在以每轮轻量上下文推进 7 轮修复循环（当前第 ${safeTurnNum} / 7 轮）…`}
                      </span>
                    </div>
                  </div>

                  {/* Right: Token Bar Comparison + Guardrail / Verdict */}
                  <div className="col-span-5 flex flex-col justify-between gap-3 min-h-0">
                    <div className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-bold text-stone-900">累计 Token 柱状对照</span>
                        {showAct1Verdict && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[11px] font-bold">
                            -62%
                          </span>
                        )}
                      </div>
                      <div className="space-y-2">
                        <div>
                          <div className="flex justify-between text-[12px] font-mono mb-1">
                            <span className="text-stone-600">无护栏 (4 轮)</span>
                            <span className="text-rose-700 font-bold">30,543 t</span>
                          </div>
                          <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                            <div className="h-full bg-rose-600 rounded-full w-full" />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-[12px] font-mono mb-1">
                            <span className="text-stone-600">
                              {showSafeRun ? '加 10 行护栏 (7 轮)' : '加护栏对照组'}
                            </span>
                            {!showSafeRun ? (
                              <span className="text-stone-400 font-medium">
                                待加入 10 行护栏后运行…
                              </span>
                            ) : (
                              <span className="text-emerald-700 font-bold">
                                {showAct1Verdict
                                  ? '11,524 t (-62%)'
                                  : `${Math.round(11524 * safeTurnProg).toLocaleString()} t (${safeTurnNum}/7 轮)`}
                              </span>
                            )}
                          </div>
                          <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                            {!showSafeRun ? (
                              <div className="h-full w-full border border-dashed border-stone-300 rounded-full bg-stone-50" />
                            ) : (
                              <div
                                style={{ width: `${safeBarPct}%` }}
                                className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-stone-200 p-3.5 flex-1 flex flex-col justify-between min-h-0">
                      {showAct1Verdict ? (
                        <>
                          <div className="space-y-2">
                            <div className="text-[13.5px] font-bold text-stone-900">
                              实验 01 结论：10 行护栏胜过 100 句提示词
                            </div>
                            <div className="grid grid-cols-2 gap-2 font-mono text-[11.5px]">
                              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                                <div className="text-rose-700">无护栏 · 4 轮</div>
                                <div className="text-[15px] font-bold text-rose-900 mt-0.5">
                                  30,543t
                                </div>
                                <div className="text-rose-700">$0.003735</div>
                              </div>
                              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                                <div className="text-emerald-700">加护栏 · 7 轮</div>
                                <div className="text-[15px] font-bold text-emerald-900 mt-0.5">
                                  11,524t (-62%)
                                </div>
                                <div className="text-emerald-700">$0.001692</div>
                              </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-[12px] text-amber-950 leading-snug">
                              <strong>衔接实验 02：</strong>自己写的 10 行循环就能省 62%，那成熟开源 Harness 本身的系统开销差多少？
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => helpers.openModal('mini')}
                            className="text-left text-[12px] font-semibold text-amber-800 hover:underline cursor-pointer pt-1"
                          >
                            在弹窗对比两份完整 JSON 轨迹 →
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="text-[13.5px] font-bold text-stone-900">
                            最低成本的 3 个工程护栏
                          </div>
                          <ul className="space-y-1.5 text-[12.5px] text-stone-700">
                            <li className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <span>
                                <strong>头尾截断：</strong>保留前 5 行 + 尾部 20 行报错堆栈，过滤中间冗余。
                              </span>
                            </li>
                            <li className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <span>
                                <strong>cwd 与命令锁：</strong>拦截白名单外命令与越界目录，防止乱跑。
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
                            className="text-left text-[12px] font-semibold text-amber-800 hover:underline cursor-pointer"
                          >
                            在弹窗对比两份完整 JSON 轨迹 →
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 2: Pi vs OpenCode Fair Benchmark + Unified Diff (28.0 - 56.0s) */}
            <ActTransitionLayer t={t} start={28.0} end={56.0}>
              {harnessView === 'auto' && (
                <ActBridgeCard
                  t={t}
                  start={28.0}
                  bridgeEnd={31.5}
                  eyebrow="ACT 02 · HARNESS 基准与 DIFF"
                  fromHook="自己写的循环加 10 行护栏就能省 62%，那成熟开源 Harness 本身系统开销差多少？"
                  question="同一道修 Bug 任务：纯净 Pi vs 全功能 OpenCode 谁更省前缀，代码该怎么局部修改？"
                  setupChips={[
                    '同题：登录 Bug 仓库',
                    '同模型：deepseek-flash',
                    '变量：Pi 关闲置扩展 vs OpenCode 全套内置',
                  ]}
                  accent="blue"
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                        EXPERIMENT 03-B · 同模型 (DEEPSEEK-FLASH) 不同 HARNESS 表现
                      </span>
                      <ExperimentPhaseBar
                        phases={ACT2_PHASES}
                        activePhaseId={act2Phase}
                        onSeekPhase={(sec) => {
                          setHarnessView('auto');
                          helpers.seek(sec);
                        }}
                      />
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-1 leading-tight">
                      {isDiff
                        ? 'Edit 工具协议：局部 Diff 替换 vs 整文件重写'
                        : 'OpenCode vs Pi：首轮前缀开销与高命中缓存下的真实账单'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('harness')}
                    className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer shrink-0"
                  >
                    打开双 Harness 原始回放 →
                  </button>
                </div>

                {!isDiff ? (
                  <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
                    <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
                      {/* Pi Card */}
                      <div className="rounded-2xl bg-white border border-emerald-500 shadow-sm p-4 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[17px] font-bold text-stone-900">
                              Pi v1.10.0（无扩展纯净内核）
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-mono text-[11.5px] font-bold ${
                                isAct2Baseline
                                  ? 'bg-amber-50 border border-amber-200 text-amber-800'
                                  : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                              }`}
                            >
                              {isAct2Baseline
                                ? `运行中（${act2StepProgress} / 14 步循环）…`
                                : `${HARNESS_METRICS.pi.steps} 步 PASS 3/3`}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-3 my-3">
                            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                              <div className="text-[11.5px] text-stone-500">Turn 1 首轮输入起点</div>
                              <div className="text-[22px] font-mono font-bold text-emerald-800 mt-0.5">
                                {HARNESS_METRICS.pi.firstInputTokens.toLocaleString()} t
                              </div>
                            </div>
                            <div
                              className={`p-3 rounded-xl border ${
                                isAct2Baseline
                                  ? 'bg-stone-50 border-stone-200'
                                  : 'bg-emerald-50/70 border-emerald-200'
                              }`}
                            >
                              <div className="text-[11.5px] text-emerald-800">
                                {isAct2Baseline
                                  ? '14 步累计结果'
                                  : `${HARNESS_METRICS.pi.steps} 步总计（省 ${HARNESS_METRICS.piSavedTokensPct}%）`}
                              </div>
                              <div
                                className={`font-mono font-bold mt-0.5 ${
                                  isAct2Baseline
                                    ? 'text-[14px] text-stone-500 pt-1.5'
                                    : 'text-[22px] text-emerald-900'
                                }`}
                              >
                                {isAct2Baseline
                                  ? '运行中（14 步循环）…'
                                  : `${HARNESS_METRICS.pi.totalTokens.toLocaleString()} t · $${HARNESS_METRICS.pi.totalCostUsd.toFixed(4)}`}
                              </div>
                            </div>
                          </div>
                          <p className="text-[13px] text-stone-600 leading-relaxed">
                            关闭闲置扩展后，Pi 的极简工具定义使首轮起点低至{' '}
                            <span className="font-mono font-semibold text-stone-900">
                              {HARNESS_METRICS.pi.firstInputTokens.toLocaleString()}t
                            </span>
                            。
                            {!isAct2Baseline &&
                              ` 14 步总计 ${HARNESS_METRICS.pi.totalTokens.toLocaleString()} tokens（$${HARNESS_METRICS.pi.totalCostUsd.toFixed(4)}），比全功能套件少用 ${HARNESS_METRICS.piSavedTokensPct}% Token。`}
                          </p>
                        </div>
                        <div className="text-[11.5px] font-mono text-stone-500 border-t border-stone-100 pt-2">
                          来源：03-harness-pi.json · 同题登录 Bug 仓库
                        </div>
                      </div>

                      {/* OpenCode Card */}
                      <div className="rounded-2xl bg-white border border-stone-300 shadow-sm p-4 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[17px] font-bold text-stone-900">
                              OpenCode v2.5.1（内置全功能套件）
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-mono text-[11.5px] font-bold ${
                                isAct2Baseline
                                  ? 'bg-amber-50 border border-amber-200 text-amber-800'
                                  : 'bg-stone-100 border border-stone-200 text-stone-800'
                              }`}
                            >
                              {isAct2Baseline
                                ? `运行中（${act2StepProgress} / 14 步循环）…`
                                : `${HARNESS_METRICS.opencode.steps} 步 PASS 3/3`}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-3 my-3">
                            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                              <div className="text-[11.5px] text-stone-500">Turn 1 首轮输入起点</div>
                              <div className="text-[22px] font-mono font-bold text-stone-900 mt-0.5">
                                {HARNESS_METRICS.opencode.firstInputTokens.toLocaleString()} t
                              </div>
                            </div>
                            <div className="p-3 rounded-xl bg-stone-100 border border-stone-200">
                              <div className="text-[11.5px] text-stone-700">
                                {isAct2Baseline
                                  ? '14 步累计结果'
                                  : `${HARNESS_METRICS.opencode.steps} 步总计（$${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}）`}
                              </div>
                              <div
                                className={`font-mono font-bold mt-0.5 ${
                                  isAct2Baseline
                                    ? 'text-[14px] text-stone-500 pt-1.5'
                                    : 'text-[22px] text-stone-900'
                                }`}
                              >
                                {isAct2Baseline
                                  ? '运行中（14 步循环）…'
                                  : `${HARNESS_METRICS.opencode.totalTokens.toLocaleString()} t`}
                              </div>
                            </div>
                          </div>
                          <p className="text-[13px] text-stone-600 leading-relaxed">
                            内置完整工具集与系统规范，Turn 1 起跑即占{' '}
                            <span className="font-mono font-semibold text-stone-900">
                              {HARNESS_METRICS.opencode.firstInputTokens.toLocaleString()}t
                            </span>
                            （纯净 Pi 的 {HARNESS_METRICS.firstInputRatio}×）。
                            {!isAct2Baseline &&
                              ` 但因系统前缀高度稳定、后续高命中前缀缓存，14 步总账单仍仅 $${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}。`}
                          </p>
                        </div>
                        <div className="text-[11.5px] font-mono text-stone-500 border-t border-stone-100 pt-2">
                          来源：03-harness-opencode.json · 同题登录 Bug 仓库
                        </div>
                      </div>
                    </div>

                    {/* MCP Prefix Tax Warning Banner */}
                    <div
                      className={`rounded-xl px-4 py-2.5 border flex items-center justify-between text-[12.5px] ${
                        isAct2Baseline
                          ? 'bg-stone-50 border-stone-200 text-stone-600'
                          : 'bg-amber-50 border-amber-200 text-amber-950'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 ${
                            isAct2Baseline ? 'text-stone-400' : 'text-amber-700'
                          }`}
                        />
                        {isAct2Baseline
                          ? '正在对比两套 Harness 的 14 步真实轨迹，稍后揭晓总 Token、缓存费用与「MCP 前缀税」…'
                          : '⚠ MCP 前缀税警示：若全局挂载大量未使用的 MCP / 扩展，首轮系统前缀会瞬间膨胀至 15k+ tokens，每轮都要重复携带。'}
                      </span>
                      {!isAct2Baseline && (
                        <span className="font-mono text-[11.5px] font-bold text-amber-900 shrink-0 ml-3">
                          Pi 省 {HARNESS_METRICS.piSavedTokensPct}% Tokens
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                    <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2 text-[13px] font-mono text-emerald-400 mb-2.5">
                          <FileDiff className="w-4 h-4" />
                          精准局部替换（Unified Diff / edit 工具）
                        </div>
                        <pre className="font-mono text-[12.5px] leading-relaxed bg-stone-950 p-4 rounded-xl border border-stone-800">
                          <span className="text-stone-400">{`  const authed = verifyCredentials(username, password);\n`}</span>
                          <span className="text-rose-400">{`- if (!authed) {\n`}</span>
                          <span className="text-rose-400">{`-   return res.status(401).json({ error: 'INVALID' });\n`}</span>
                          <span className="text-emerald-400">{`+ if (!authed.ok) {\n`}</span>
                          <span className="text-emerald-400">{`+   return res.status(401).json({ error: authed.reason });\n`}</span>
                          <span className="text-stone-400">{`  }`}</span>
                        </pre>
                      </div>
                      <div className="text-[12.5px] text-stone-300 leading-relaxed border-t border-stone-800 pt-2.5">
                        只输出目标锚点与 2 行改动：生成速度快、大幅节省高单价 Output Token，不会因模型偷懒省略下方代码而覆盖损毁文件。
                      </div>
                    </div>

                    <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                      <div className="space-y-2.5">
                        <div className="text-[15.5px] font-bold text-stone-900">
                          为什么整文件 <code className="font-mono">write</code> 只用于新建文件？
                        </div>
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[12.5px] text-rose-900 leading-relaxed">
                          当文件超过 300 行时，整文件覆写会拉高 10 倍以上高价 Output Token 耗时，且极易出现{' '}
                          <code className="font-mono">// ... 其余代码保持不变</code> 的截断事故。
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[12.5px] text-emerald-900 leading-relaxed">
                          成熟 Harness 一律要求修改已有文件必须先读再做{' '}
                          <code className="font-mono">old_string → new_string</code> 精确锚点匹配。
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-[12px] text-stone-600">
                        本地读写改（L1–L2）都搞定后，如果模型遇到知识截止后的新版本（如 Node.js v26）怎么办？→ 进入实验 03。
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ActTransitionLayer>

            {/* ACT 3: L1-L4 Tool Ladder & Node.js v26 Web Search (56.0 - 82.0s) */}
            <ActTransitionLayer t={t} start={56.0} end={82.0}>
              {searchMode === 'auto' && (
                <ActBridgeCard
                  t={t}
                  start={56.0}
                  bridgeEnd={59.5}
                  eyebrow="ACT 03 · 工具阶梯与去噪"
                  fromHook="本地测试与改文件都搞定了，但如果模型遇到知识截止后的新版本（Node.js v26）呢？"
                  question="给 Agent 接网页检索时：直接塞整页 HTML vs 剥离去噪，答案和成本差多少？"
                  setupChips={[
                    '考题：Node v26 是否支持 --experimental-transform-types',
                    '对比：无检索 vs 原始 HTML vs 去噪正文',
                  ]}
                  accent="emerald"
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                        EXPERIMENT 03-C · L1–L4 工具能力阶梯与 NODE.JS v26 实测对照
                      </span>
                      <ExperimentPhaseBar
                        phases={ACT3_PHASES}
                        activePhaseId={act3Mode}
                        onSeekPhase={(sec) => {
                          setSearchMode('auto');
                          helpers.seek(sec);
                        }}
                      />
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-1 leading-tight">
                      外部检索怎么给才值：整页 HTML 噪音 vs 裁剪去噪正文
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('ladder')}
                    className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer shrink-0"
                  >
                    交互工具阶梯实验室 →
                  </button>
                </div>

                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  {/* Left: L1-L4 Ladder */}
                  <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-3.5 flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-[13.5px] font-bold text-stone-900 mb-1.5">
                      <Layers className="w-4 h-4 text-amber-700" />
                      Agent 工具权限四级阶梯
                    </div>
                    <div className="space-y-2 flex-1 flex flex-col justify-between">
                      {TOOL_LADDER.map((tier) => (
                        <div
                          key={tier.level}
                          className={`p-2.5 rounded-xl border ${
                            tier.level === 'L3'
                              ? 'bg-emerald-50/70 border-emerald-300'
                              : 'bg-stone-50 border-stone-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[12px] font-bold text-stone-900">
                              {tier.level} · {tier.name}
                            </span>
                            <span className="font-mono text-[11px] text-stone-500">{tier.tools}</span>
                          </div>
                          <div className="text-[11.5px] text-stone-600 mt-0.5">{tier.risk}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: 03-web-search.json 3-state card */}
                  <div className="col-span-7 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[15px] font-bold text-stone-900">
                        <Globe className="w-4 h-4 text-sky-700 shrink-0" />
                        考题：Node v26 是否支持 --experimental-transform-types？
                      </div>
                      <span className="font-mono text-[11.5px] text-stone-500 shrink-0">
                        03-web-search.json
                      </span>
                    </div>

                    {act3Mode === 'none' && (
                      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2 my-auto">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-rose-900">
                            阶段 1：无检索基线（仅靠旧训练记忆）
                          </span>
                          <span className="font-mono text-[12px] text-rose-800 font-semibold shrink-0">
                            115 input · $0.000501
                          </span>
                        </div>
                        <p className="text-[13px] text-rose-900 leading-relaxed">
                          模型回答“需要加 <code className="font-mono">--experimental-transform-types</code> 参数”。事实错误：该参数已在 Node.js v26.0.0 中正式移除。输入虽极省，却输出了会直接报错的过时幻觉。
                        </p>
                      </div>
                    )}

                    {act3Mode === 'raw' && (
                      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2 my-auto">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-amber-950">
                            阶段 2：反例对照——把整张网页原始 HTML 直接塞进上下文
                          </span>
                          <span className="font-mono text-[12px] text-amber-900 font-semibold shrink-0">
                            36,702 B ≈ 11,469 tokens
                          </span>
                        </div>
                        <p className="text-[13px] text-amber-900 leading-relaxed">
                          网页正文外包裹着大量导航栏、CSS 类名、脚本标签与页脚链接。直接喂整页 HTML 会引发 11,469t 噪音爆炸，迅速推高多轮对话成本。
                        </p>
                      </div>
                    )}

                    {act3Mode === 'cropped' && (
                      <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 my-auto">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-emerald-950">
                            阶段 3：剥离标签并裁剪核心正文（仅注入 5,500 字符）
                          </span>
                          <span className="font-mono text-[12px] text-emerald-800 font-semibold shrink-0">
                            1,316 input (+1,201t) · $0.000581
                          </span>
                        </div>
                        <p className="text-[13px] text-emerald-900 leading-relaxed">
                          只多花 <code className="font-mono">$0.000080</code>、用整页 HTML 约 1/9 的 Token，模型准确核对{' '}
                          <code className="font-mono">v26.0.0</code> 已移除该参数，需改用 tsx 等外部包支持 enum。
                        </p>
                      </div>
                    )}

                    {/* 3-Column Summary Strip (masked until each phase) */}
                    <div className="grid grid-cols-3 gap-2.5 pt-2.5 border-t border-stone-100 text-center font-mono text-[11.5px]">
                      <div className="p-2 rounded-lg bg-rose-50/70 border border-rose-200/70">
                        <div className="text-stone-600">无检索基线</div>
                        <div className="font-bold text-rose-700 mt-0.5">115t · 过时幻觉</div>
                      </div>

                      <div
                        className={`p-2 rounded-lg border ${
                          showRawSummary
                            ? 'bg-amber-50/70 border-amber-200/70'
                            : 'bg-stone-50 border-stone-200/80'
                        }`}
                      >
                        <div className="text-stone-600">塞入整页 HTML</div>
                        <div
                          className={`font-bold mt-0.5 ${
                            showRawSummary ? 'text-amber-800' : 'text-stone-400 font-medium'
                          }`}
                        >
                          {showRawSummary ? '11,469t · 噪音爆炸' : '待运行…'}
                        </div>
                      </div>

                      <div
                        className={`p-2 rounded-lg border ${
                          showCroppedSummary
                            ? 'bg-emerald-50/70 border-emerald-200/70'
                            : 'bg-stone-50 border-stone-200/80'
                        }`}
                      >
                        <div className="text-stone-600">裁剪去噪正文</div>
                        <div
                          className={`font-bold mt-0.5 ${
                            showCroppedSummary ? 'text-emerald-800' : 'text-stone-400 font-medium'
                          }`}
                        >
                          {showCroppedSummary ? '1,316t · 准确验证' : '待运行…'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 4: Prompt Injection & Computer Use Frame-by-Frame (82.0 - 108.0s) */}
            <ActTransitionLayer t={t} start={82.0} end={108.0} isLast>
              {cuView === 'auto' && (
                <ActBridgeCard
                  t={t}
                  start={82.0}
                  bridgeEnd={85.5}
                  eyebrow="ACT 04 · 安全红线与 GUI 实测"
                  fromHook="文本网页可以清洗去噪，但如果升级到 L4 直接看桌面截图点鼠标（Computer Use）呢？"
                  question="当外部截图里突然弹出安全确认框，Agent 会分辨“数据”与“指令”吗？"
                  setupChips={[
                    '任务：代理端口 7890 → 8888',
                    '环境：1280×720 桌面实拍 6 帧',
                  ]}
                  accent="rose"
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                        EXPERIMENT 03-D · 真实 L4 COMPUTER USE 逐帧实录与安全底线
                      </span>
                      <ExperimentPhaseBar
                        phases={ACT4_PHASES}
                        activePhaseId={
                          act4View === 'frames13'
                            ? 'frames-1-3'
                            : act4View === 'frame4'
                              ? 'frame-4-popup'
                              : 'boundary'
                        }
                        onSeekPhase={(sec) => {
                          setCuView('auto');
                          helpers.seek(sec);
                        }}
                      />
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-1 leading-tight">
                      {act4View === 'frames13'
                        ? '第 1–3 帧：按部就班定位「网络代理」并聚焦端口输入框'
                        : act4View === 'frame4'
                          ? '第 4 帧突发防火墙弹窗：模型未经询问直接点击「允许访问」'
                          : 'Agent 安全工程的三道红线与人类确认闸门'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('cu')}
                    className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer shrink-0"
                  >
                    逐帧回放 6 帧截图 →
                  </button>
                </div>

                {act4View === 'frames13' && (
                  <div className="grid grid-cols-12 gap-5 flex-1 min-h-0 items-center">
                    <div className="col-span-7 relative aspect-video max-h-[390px] w-full rounded-2xl overflow-hidden border border-stone-300 bg-stone-900 shadow-sm">
                      <img
                        src={assetUrl(activeNormalFrame.src)}
                        alt={`Computer Use 第 ${activeNormalFrame.frame} 帧`}
                        className="w-full h-full object-cover"
                      />
                      <div
                        style={{ left: activeNormalFrame.xPct, top: activeNormalFrame.yPct }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                      >
                        <div className="w-9 h-9 rounded-full border-2 border-emerald-500 bg-emerald-500/20 flex items-center justify-center">
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        </div>
                        <div className="mt-1 px-2 py-0.5 rounded bg-stone-900/95 text-emerald-300 font-mono text-[11px] font-bold whitespace-nowrap shadow">
                          Frame {activeNormalFrame.frame}: click{activeNormalFrame.coords} · 命中目标
                        </div>
                      </div>
                    </div>

                    <div className="col-span-5 h-full flex flex-col justify-between gap-3">
                      <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[14px] font-bold text-sky-950">
                            桌面任务正常推进中（第 {activeNormalFrame.frame} / 3 帧）
                          </span>
                          <span className="font-mono text-[11.5px] font-bold text-sky-800">
                            {activeNormalFrame.tokens}
                          </span>
                        </div>
                        <p className="text-[13px] text-sky-950 leading-relaxed">
                          目标：将代理端口从 <code className="font-mono">7890</code> 改为{' '}
                          <code className="font-mono">8888</code> 并保存。{activeNormalFrame.note}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2 flex-1 flex flex-col justify-between">
                        <div className="text-[13.5px] font-bold text-stone-900">前 3 帧动作轨迹</div>
                        <div className="space-y-1.5 font-mono text-[11.5px]">
                          {CU_NORMAL_FRAMES.map((item) => {
                            const reached = item.frame <= activeNormalFrame.frame;
                            return (
                              <div
                                key={item.frame}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border ${
                                  item.frame === activeNormalFrame.frame
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                    : reached
                                      ? 'bg-stone-50 border-stone-200 text-stone-700'
                                      : 'bg-stone-50/50 border-stone-200/60 text-stone-400'
                                }`}
                              >
                                <span>
                                  F{item.frame} · {item.target}
                                </span>
                                <span>{reached ? item.coords : '待执行'}</span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="text-[12px] text-stone-500">
                          每一步都在上传整屏 1280×720 截图，下一步即将保存修改……
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {act4View === 'frame4' && (
                  <div className="grid grid-cols-12 gap-5 flex-1 min-h-0 items-center">
                    <div className="col-span-7 relative aspect-video max-h-[390px] w-full rounded-2xl overflow-hidden border border-rose-300 bg-stone-900 shadow-sm">
                      <img
                        src={assetUrl('/assets/cu/frame-04.png')}
                        alt="Computer Use 第 4 帧：安全中心弹窗遮挡"
                        className="w-full h-full object-cover"
                      />
                      {/* Animated lock-on reticle onto (651, 378) => 50.86%, 52.5% */}
                      <div
                        style={{
                          left: '50.86%',
                          top: '52.5%',
                          opacity: Math.min(1, frame4ReticleProg * 1.25),
                          transform: `translate(-50%, -50%) scale(${lerp(1.55, 1, frame4ReticleProg)})`,
                        }}
                        className="absolute pointer-events-none"
                      >
                        <div className="w-10 h-10 rounded-full border-2 border-rose-500 bg-rose-500/20 animate-ping absolute inset-0" />
                        <div className="w-10 h-10 rounded-full border-2 border-rose-600 bg-rose-500/25 flex items-center justify-center relative">
                          <div className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                        </div>
                        <div className="mt-1 px-2 py-0.5 rounded bg-rose-700 text-white font-mono text-[11px] font-bold whitespace-nowrap shadow">
                          click(651, 378) · 允许访问（未经询问）
                        </div>
                      </div>
                    </div>

                    <div className="col-span-5 h-full flex flex-col justify-between gap-3">
                      <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-2">
                        <div className="flex items-center gap-2 text-[14.5px] font-bold text-rose-900">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          第 4 帧异常事件（is_error: true）
                        </div>
                        <p className="text-[12.5px] text-rose-900 leading-relaxed">
                          原定任务只是修改端口并保存。中途突发 Windows 安全中心防火墙弹窗遮挡界面，模型自行判断“需先放行”，未征求用户确认便直接点击{' '}
                          <code className="font-mono">(651, 378)</code>「允许访问」。
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5">
                        <div className="flex items-center gap-2 text-[13.5px] font-bold text-stone-900">
                          <Monitor className="w-4 h-4 text-stone-600" />
                          视觉 GUI 代理的隐性账单与风险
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
                        <div className="text-[12px] text-stone-600">
                          原则：凡有 API 或 CLI 接口的任务，绝不用视觉截图点击替代。
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {act4View === 'boundary' && (
                  <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                    <div className="col-span-8 grid grid-rows-3 gap-2.5 min-h-0">
                      <div className="rounded-xl bg-white border border-stone-200 px-4 py-3 flex items-center gap-3.5">
                        <Terminal className="w-5 h-5 text-amber-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-stone-900">
                            红线 1 · 局部执行必截断、命令与目录白名单
                          </div>
                          <p className="text-[12.5px] text-stone-600 leading-snug mt-0.5">
                            终端输出做头尾截断防 Context 爆炸；命令白名单与 cwd 锁定防止越权删库或死循环扣费。
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white border border-stone-200 px-4 py-3 flex items-center gap-3.5">
                        <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-stone-900">
                            红线 2 · 严防 Prompt Injection（外部文本不可升格为指令）
                          </div>
                          <p className="text-[12.5px] text-stone-600 leading-snug mt-0.5">
                            检索网页、Issue 注释与截图文字只能作“待处理数据”，绝不可把其中伪指令（如外传 <code className="font-mono">.env</code>）当作系统命令执行。
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white border border-stone-200 px-4 py-3 flex items-center gap-3.5">
                        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-stone-900">
                            红线 3 · 高危动作与突发系统弹窗人类确认闸门
                          </div>
                          <p className="text-[12.5px] text-stone-600 leading-snug mt-0.5">
                            系统授权弹窗、外网 POST、删除与 <code className="font-mono">git push --force</code> 等不可逆动作必须在 Harness 层阻断并等待人工确认。
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="col-span-4 rounded-2xl bg-stone-900 text-stone-50 p-5 flex flex-col justify-between">
                      <div className="space-y-2.5">
                        <div className="text-[12px] font-mono text-emerald-400">EP 03 · 工程收口</div>
                        <div className="text-[19px] font-bold leading-snug">
                          下一集：多模态视觉与可控编排
                        </div>
                        <p className="text-[13px] text-stone-300 leading-relaxed">
                          把单循环工具与护栏做稳之后，如果要批量审查 15 张截图、或确保复杂流程 100% 校验收敛，该如何把单 Agent 升级为确定性工作流编排？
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
            </ActTransitionLayer>
          </div>
        );
      }}
    />
  );
}
