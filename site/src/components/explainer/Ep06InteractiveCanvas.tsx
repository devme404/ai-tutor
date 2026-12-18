import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileCode2,
  GitCommit,
  PlayCircle,
  Search,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { EcosystemRadar } from '../EcosystemRadar.tsx';
import { StarterKitPanel } from '../StarterKitPanel.tsx';
import { TraceViewer } from '../TraceViewer.tsx';
import { VibeVsSpecRace } from '../VibeVsSpecRace.tsx';
import {
  MissionProjectsStage,
  SummaryAchievementStage,
  VerifiabilityStage,
} from '../stages/ExtraStages.tsx';
import { HARNESS_METRICS, VIBE_SPEC_METRICS } from '../../data/derivedMetrics.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, seg } from './motion.ts';

export const EP06_DURATION = 86.0;

const EP06_ACTS: CanvasAct[] = [
  {
    id: 'tier-cost',
    label: '01 模型分级与成本边界',
    badge: '实验 01',
    start: 0,
    end: 18.0,
    jumpTime: 6.5,
    modalTabId: 'radar',
  },
  {
    id: 'prob-diff',
    label: '02 概率衰减与 Diff 找错',
    badge: '实验 02',
    start: 18.0,
    end: 38.0,
    jumpTime: 25.5,
    modalTabId: 'verify',
  },
  {
    id: 'spec-gate',
    label: '03 SPEC 切片与 5 轮止损',
    badge: '实验 03',
    start: 38.0,
    end: 56.0,
    jumpTime: 45.0,
    modalTabId: 'vibe',
  },
  {
    id: 'agents-diff',
    label: '04 15–30 行 AGENTS.md',
    badge: '实验 04',
    start: 56.0,
    end: 72.0,
    jumpTime: 62.5,
    modalTabId: 'race',
  },
  {
    id: 'starter-finale',
    label: '05 上手清单与全课收官',
    badge: '收官实战',
    start: 72.0,
    end: 86.0,
    jumpTime: 78.0,
    modalTabId: 'starter',
  },
];

const EP06_MODAL_TABS: CanvasModalTab[] = [
  { id: 'vibe', label: 'Vibe 失控 vs SPEC 实录' },
  { id: 'race', label: '双轨竞速对比' },
  { id: 'verify', label: '可验证性实验室' },
  { id: 'radar', label: '工具生态雷达' },
  { id: 'starter', label: 'Windows/OpenCode 工具包' },
  { id: 'missions', label: '3 个实战练手任务' },
  { id: 'finale', label: '结课总览' },
];

const DIFF_LINES = [
  { id: 1, type: 'ctx', text: 'export async function handleLogin(req, res) {' },
  { id: 2, type: 'ctx', text: '  const { username, password } = req.body;' },
  { id: 3, type: 'ctx', text: '  const authed = verifyCredentials(username, password);' },
  { id: 4, type: 'del', text: '- if (!authed) return res.status(401).json({ error: "INVALID" });' },
  { id: 5, type: 'add', text: '+ if (!authed.ok) {' },
  { id: 6, type: 'add', text: '+   return res.status(200).json({ error: authed.reason });', isBug: true },
  { id: 7, type: 'add', text: '+ }' },
  { id: 8, type: 'ctx', text: '  const token = issueSessionToken(authed.userId);' },
  { id: 9, type: 'ctx', text: '  return res.status(200).json({ token });' },
  { id: 10, type: 'ctx', text: '}' },
];

function getCaptionEp06(t: number): string {
  if (t < 18.0) {
    return `日常编码用高性价比 Flash + 明确规范即可完成绝大多数修改（如 OpenCode 修 Bug 仅 $${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}）；高价 Pro 只留给复杂架构与疑难排障。`;
  }
  if (t < 38.0) {
    return '即使单次不经测试的改动成功率有 82%，连续 10 轮叠加后整体可靠率只剩 0.82^10 ≈ 13.7%；看懂 10 行 Diff 比看长篇解释更关键。';
  }
  if (t < 56.0) {
    return `同题全周期对比：Vibe 3 轮模糊催促烧掉 ${VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()} tokens（$${VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)}）；改用 SPEC 切片 + v0 + AGENTS.md 全周期仅 ${VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()} tokens（$${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)}）。`;
  }
  if (t < 72.0) {
    return '仓库根目录放一份 15–30 行的 AGENTS.md 约定构建命令、纯 ESM 与 --json 输出格式，Agent 每轮都会严格按规定验收收口。';
  }
  return '现在你可以把前 6 集的知识串成自己的日常开发节拍：先定小切片与测试命令，再打开工具动手。';
}

export interface Ep06InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onJumpChapter: (slug: string) => void;
  onOpenHandbook: () => void;
}

export function Ep06InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onJumpChapter,
  onOpenHandbook,
}: Ep06InteractiveCanvasProps) {
  const [tierMode, setTierMode] = useState<'auto' | 'smart' | 'heavy'>('auto');
  const [pickedBugLine, setPickedBugLine] = useState<number | null>(null);
  const [specMode, setSpecMode] = useState<'auto' | 'vibe' | 'spec'>('auto');
  const [agentRuleTab, setAgentRuleTab] = useState<'auto' | 'agents' | 'diff30'>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    tierMode !== 'auto' ||
    pickedBugLine !== null ||
    specMode !== 'auto' ||
    agentRuleTab !== 'auto';

  const clearOverrides = () => {
    setTierMode('auto');
    setPickedBugLine(null);
    setSpecMode('auto');
    setAgentRuleTab('auto');
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 06"
      chapterTitle="可控项目实战：SPEC 切片、止损闸门与 Diff 验收"
      chapterSlug="04-build-with-agent"
      duration={EP06_DURATION}
      acts={EP06_ACTS}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={getCaptionEp06}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 06 · 实战工程流、Starter Kit 与全课自测"
      modalSubtitle="核对 Vibe vs SPEC 原始日志、工具生态雷达、Windows 上手命令行与 3 个练手任务"
      modalTabs={EP06_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      nextLabel="重看 EP 01 →"
      onNextChapter={() => onJumpChapter('00-setup')}
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'vibe') {
          markLabExplored('vibe-race');
          return <TraceViewer preset="vibe-vs-spec" initialDocIdx={0} initialVisibleSteps={4} />;
        }
        if (tabId === 'race') {
          markLabExplored('vibe-race');
          return <VibeVsSpecRace autoStartRace={true} />;
        }
        if (tabId === 'verify') {
          return <VerifiabilityStage initialHasVerify={true} />;
        }
        if (tabId === 'radar') {
          return <EcosystemRadar />;
        }
        if (tabId === 'starter') {
          return <StarterKitPanel initialTabId="commands" />;
        }
        if (tabId === 'missions') {
          return <MissionProjectsStage />;
        }
        return <SummaryAchievementStage />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t < 18.0) {
          const mode = tierMode === 'auto' ? (t < 9.0 ? 'heavy' : 'smart') : tierMode;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换模型分级策略：</span>
              <button
                type="button"
                onClick={() => {
                  setTierMode('heavy');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'heavy'
                    ? 'bg-amber-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                全量开高配 Pro ($0.016/次)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTierMode('smart');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'smart'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                日常 Flash + 规范 ($0.0016/次)
              </button>
            </div>
          );
        }

        if (t < 38.0) {
          return (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-600">
                在右侧 Diff 中点击找出隐藏的状态码 Bug（或一键揭晓）：
              </span>
              <button
                type="button"
                onClick={() => {
                  setPickedBugLine(6);
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className="px-3 py-1 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-[12px] font-semibold cursor-pointer"
              >
                {pickedBugLine === 6 ? '已定位第 6 行错误' : '标记第 6 行漏洞'}
              </button>
            </div>
          );
        }

        if (t < 56.0) {
          const mode = specMode === 'auto' ? (t < 47.0 ? 'vibe' : 'spec') : specMode;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换开发模式实录：</span>
              <button
                type="button"
                onClick={() => {
                  setSpecMode('vibe');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'vibe'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                {`无 SPEC 模糊拉扯 (${VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()}t)`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpecMode('spec');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  mode === 'spec'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                {`SPEC + 5 轮止损 (${VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()}t)`}
              </button>
            </div>
          );
        }

        if (t < 72.0) {
          const tab = agentRuleTab === 'auto' ? (t < 64.0 ? 'agents' : 'diff30') : agentRuleTab;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换实战规范卡片：</span>
              <button
                type="button"
                onClick={() => {
                  setAgentRuleTab('agents');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  tab === 'agents'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                15–30 行 AGENTS.md 模板
              </button>
              <button
                type="button"
                onClick={() => {
                  setAgentRuleTab('diff30');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  tab === 'diff30'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                30 秒 Diff 验收顺序
              </button>
            </div>
          );
        }

        return (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
            <button
              type="button"
              onClick={() => helpers.openModal('starter')}
              className="px-3 py-1 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-[12px] font-semibold cursor-pointer"
            >
              打开 Starter Kit 上手指南
            </button>
            <button
              type="button"
              onClick={() => helpers.openModal('quiz')}
              className="px-3 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-[12px] font-semibold cursor-pointer"
            >
              完成第 6 集自测
            </button>
          </div>
        );
      }}
      renderStage={(t, _ov, helpers) => {
        // ACT 1: Model Tiering & Cost discipline
        if (t < 18.0) {
          const mode = tierMode === 'auto' ? (t < 9.0 ? 'heavy' : 'smart') : tierMode;
          const enter = easeOutCubic(seg(t, 0, 1.0));

          return (
            <div style={{ opacity: enter }} className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    PRACTICE 06-A · 基于前 5 集实测账单的分级用模型策略
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    把高性价比模型配好规范与测试，比无脑全开高配模型更省更稳
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('radar')}
                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                >
                  查看工具生态雷达 →
                </button>
              </div>

              <div className="grid grid-cols-2 gap-5 flex-1 min-h-0">
                <div
                  className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                    mode === 'heavy'
                      ? 'bg-amber-50/70 border-amber-500 shadow-md'
                      : 'bg-white border-stone-200 opacity-75'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[17px] font-bold text-stone-900">
                        误区：全部任务硬堆 Pro + High Reasoning
                      </span>
                      <span className="font-mono text-[12px] px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                        单次 $0.011~$0.018
                      </span>
                    </div>
                    <p className="text-[13.5px] text-stone-700 leading-relaxed">
                      正如 EP 05 盲测所示：只挂高档位或模型徽章并不自动省钱或正确——Q4 中 Pro (low) 耗时 93.1 秒与 4,864 个推理 Token 依然答错（$0.0109），Q1 中 Pro (high) 耗时 165.3 秒花 $0.0176；在多轮循环下更会放大账单。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-amber-900 border-t border-amber-200 pt-2.5">
                    建议：Pro/Frontier 留给跨模块架构设计与疑难定位
                  </div>
                </div>

                <div
                  className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                    mode === 'smart'
                      ? 'bg-emerald-50/70 border-emerald-600 shadow-md'
                      : 'bg-white border-stone-200 opacity-75'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[17px] font-bold text-emerald-950">
                        推荐：日常编码用 Flash + AGENTS.md + 测试
                      </span>
                      <span className="font-mono text-[12px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                        单测 $0.0013~$0.0076
                      </span>
                    </div>
                    <p className="text-[13.5px] text-emerald-900 leading-relaxed">
                      EP 01 OpenCode 与 EP 06 SPEC 实录都由同代主力档跑完：单次跨文件修复仅 $0.0013，两轮建站加 `--json` 扩展仅 $0.0076（比盲写 $0.1590 省 95%）。清晰的确定性校验比单纯换更贵的模型更可靠。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-emerald-800 border-t border-emerald-200 pt-2.5">
                    高频率小切片迭代 · 每次改动可自动跑通
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // ACT 2: Probability decay 0.82^10 & interactive 10-line Diff bug hunt
        if (t < 38.0) {
          const foundBug = pickedBugLine === 6;

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    PRACTICE 06-B · 连续盲改概率衰减与 10 行 DIFF 人工找错
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    为什么不验证就连跑 10 轮必崩，以及 10 秒看穿 Diff 里的逻辑漏洞
                  </h2>
                </div>
                <span className="font-mono text-[13px] font-bold text-rose-700">
                  0.82^10 ≈ 13.7% 全链路可靠率
                </span>
              </div>

              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                {/* Left: Probability Decay Card */}
                <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="text-[16px] font-bold text-stone-900">
                      没有单测时的连乘衰减
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono text-center text-[12px]">
                      <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                        <div className="text-stone-500">1 轮</div>
                        <div className="font-bold text-stone-900 text-[15px]">82.0%</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                        <div className="text-amber-700">5 轮</div>
                        <div className="font-bold text-amber-900 text-[15px]">37.1%</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
                        <div className="text-rose-700">10 轮</div>
                        <div className="font-bold text-rose-800 text-[15px]">13.7%</div>
                      </div>
                    </div>
                    <p className="text-[13.5px] text-stone-600 leading-relaxed">
                      哪怕模型每步有 82% 把握写对，连续改 10 个回合不做自动化测试，大概率会在某个隐蔽状态值上静默写错，后面的回合全部建立在错误之上。
                    </p>
                  </div>
                  <div className="text-[12.5px] font-semibold text-stone-800 bg-stone-100 rounded-xl p-3">
                    解法：每改一个最小切片，立刻运行确定性测试或人工扫一遍 10 行 Diff。
                  </div>
                </div>

                {/* Right: Interactive 10-line Diff trap finder */}
                <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-4 flex flex-col justify-between">
                  <div className="flex items-center justify-between border-b border-stone-700 pb-2 mb-2">
                    <span className="font-mono text-[12px] text-stone-300 flex items-center gap-1.5">
                      <Search className="w-3.5 h-3.5 text-amber-400" />
                      点击下方 Diff 里破坏接口语义的那一行：
                    </span>
                    <span
                      className={`font-mono text-[12px] font-bold ${
                        foundBug ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {foundBug ? '定位正确：鉴权失败却返回 HTTP 200' : '等待点击检查…'}
                    </span>
                  </div>

                  <div className="space-y-0.5 font-mono text-[12px]">
                    {DIFF_LINES.map((line) => {
                      const picked = pickedBugLine === line.id;
                      return (
                        <button
                          key={line.id}
                          type="button"
                          onClick={() => {
                            setPickedBugLine(line.id);
                            setOverrideTrigger((n) => n + 1);
                            helpers.pause();
                          }}
                          className={`w-full text-left px-2.5 py-1 rounded flex items-center gap-2 transition-colors cursor-pointer ${
                            picked && line.isBug
                              ? 'bg-emerald-700/80 text-white ring-1 ring-emerald-400'
                              : picked && !line.isBug
                                ? 'bg-rose-900/60 text-rose-200'
                                : line.type === 'add'
                                  ? 'bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/50'
                                  : line.type === 'del'
                                    ? 'bg-rose-950/40 text-rose-300 hover:bg-rose-900/40'
                                    : 'text-stone-300 hover:bg-stone-800'
                          }`}
                        >
                          <span className="w-5 text-stone-500 shrink-0">{line.id}</span>
                          <span className="truncate">{line.text}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-stone-800 text-[12px] text-stone-300">
                    {pickedBugLine === null
                      ? '提示：重点核对异常分支的 HTTP 状态码。'
                      : foundBug
                        ? '命中：认证失败 (!authed.ok) 错写成 status(200)，不跑单元测试单靠看文字说明很容易漏过。'
                        : `第 ${pickedBugLine} 行语法无误，请再检查哪一行把 401 状态码改坏了。`}
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // ACT 3A: Vibe disaster vs SPEC + 5-round stop-loss
        if (t < 56.0) {
          const mode = specMode === 'auto' ? (t < 47.0 ? 'vibe' : 'spec') : specMode;
          const isSpec = mode === 'spec';

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 06-C · 04-VIBE-DISASTER vs 04-SPEC-SUCCESS 真实对照
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    先写半页 SPEC + Git 存档，加一条「5 轮不收敛立刻止损回退」
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('vibe')}
                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                >
                  查看双实录完整对话 →
                </button>
              </div>

              <div className="grid grid-cols-2 gap-5 flex-1 min-h-0">
                <div
                  className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                    !isSpec
                      ? 'bg-rose-50/70 border-rose-500 shadow-md'
                      : 'bg-white border-stone-200 opacity-70'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[16px] font-bold text-rose-900">
                        <AlertTriangle className="w-4 h-4" />
                        反面实录：一句话许愿 + 连续拉扯
                      </span>
                      <span className="font-mono text-[12px] font-bold text-rose-800">
                        {VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()} tokens · ${VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-rose-200 font-mono text-[12px] text-rose-900">
                      连续 3 轮模糊许愿，未设“不做什么”边界，Agent 自行写出了 88KB 的 Python 巨型脚本 mdsearch.py。
                    </div>
                    <p className="text-[13.5px] text-rose-900 leading-relaxed">
                      没有明确边界规格，也不建 Git 检查点；{VIBE_SPEC_METRICS.vibe.steps} 步反复返工，全周期累计烧掉 {VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()} tokens（是正面全周期的 {VIBE_SPEC_METRICS.tokenRatio}×）。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-rose-800 border-t border-rose-200 pt-2.5">
                    来源：04-vibe-disaster.json
                  </div>
                </div>

                <div
                  className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                    isSpec
                      ? 'bg-emerald-50/70 border-emerald-600 shadow-md'
                      : 'bg-white border-stone-200 opacity-70'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[16px] font-bold text-emerald-950">
                        <GitCommit className="w-4 h-4" />
                        正面实录：SPEC 先行 + v0 存档 + 5 轮止损
                      </span>
                      <span className="font-mono text-[12px] font-bold text-emerald-800">
                        {VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()} tokens · ${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-emerald-200 font-mono text-[12px] text-emerald-900">
                      全周期（{VIBE_SPEC_METRICS.spec.steps} 步）：Turn 1 按 SPEC 实现 v0 + Git 存档 → Turn 2 读 AGENTS.md 增量加 --json 并跑绿 node --test
                    </div>
                    <p className="text-[13.5px] text-emerald-900 leading-relaxed">
                      一旦连续 5 轮测试仍不过，立刻停手并 <code className="font-mono">git checkout</code> 回退，重写清晰上下文重开，绝不带着错乱历史继续追加需求。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-emerald-800 border-t border-emerald-200 pt-2.5">
                    来源：04-spec-success.json（4/4 测试全部通过）
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // ACT 3B: 15-30 lines AGENTS.md & 30s Diff Checklist
        if (t < 72.0) {
          const tab = agentRuleTab === 'auto' ? (t < 64.0 ? 'agents' : 'diff30') : agentRuleTab;

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    PRACTICE 06-D · 轻量级项目约定与人工验收节拍
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    {tab === 'agents'
                      ? '好用的 AGENTS.md 只需 15–30 行：只写构建、运行与验收铁律'
                      : '30 秒 Diff 验收三步法：先跑自动化，再核对文件范围与关键逻辑'}
                  </h2>
                </div>
              </div>

              {tab === 'agents' ? (
                <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                  <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                    <div className="flex items-center gap-2 font-mono text-[12px] text-emerald-400 border-b border-stone-700 pb-2">
                      <FileCode2 className="w-4 h-4" />
                      AGENTS.md（正面实录真实生效版本结构 · ~20 行）
                    </div>
                    <pre className="font-mono text-[13px] leading-relaxed text-stone-200">
                      {`# Project Rules\n- Runtime: Pure Node.js ESM (.mjs), zero external npm deps.\n- CLI contract: All commands must support --json with valid JSON stdout.\n- Verification: Always run \`node --test test.mjs\` after edits.\n- Git hygiene: Do not modify fixture snapshots or unrelated files.`}
                    </pre>
                    <div className="text-[12.5px] text-stone-400">
                      在 04-spec-success.json 第 25 步起，模型先读取该文件，再补全 --json 输出与单元测试并一次通过。
                    </div>
                  </div>

                  <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="text-[15px] font-bold text-stone-900">
                        为什么不要写 500 行“大百科全书”？
                      </div>
                      <p className="text-[13.5px] text-stone-600 leading-relaxed">
                        AGENTS.md 每一轮都会作为前缀进入上下文：过长既占 Token，又会冲淡核心规范的注意力。只保留可被工具直接验证的硬约束即可。
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[12.5px] text-emerald-900">
                      每条规范尽量可写进自动化命令（测试 / 类型检查 / 校验脚本）。
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                  {[
                    {
                      step: '01 先看自动化命令结果',
                      desc: '不要先看 Agent 的文字总结“我已经修好了”，亲自确认终端跑出的 npm test / build / typecheck 全绿输出。',
                    },
                    {
                      step: '02 扫一眼改了哪些文件',
                      desc: '运行 git status / git diff --stat，确保模型没有顺手删改无关配置或测试断言以换取“通过”。',
                    },
                    {
                      step: '03 精读关键核心改动行',
                      desc: '重点检查接口入参边界、鉴权条件、状态码和异常分支（例如上一段刚练过的 401 vs 200）。',
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <ShieldCheck className="w-6 h-6 text-emerald-600" />
                        <div className="text-[16px] font-bold text-stone-900">{item.step}</div>
                        <p className="text-[13.5px] text-stone-600 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }

        // ACT 4: Starter Kit + 3 Missions + Finale
        return (
          <div className="h-full flex flex-col justify-between gap-4">
            <div className="flex items-end justify-between border-b border-stone-200 pb-3">
              <div>
                <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                  EP 06 · 实战启程 · STARTER KIT 与 3 个练手任务
                </div>
                <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                  Windows / VS Code 本地搭建与结课练手路线
                </h2>
              </div>
              <Award className="w-7 h-7 text-amber-600" />
            </div>

            <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
              <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                <div className="space-y-2">
                  <Terminal className="w-5 h-5 text-stone-700" />
                  <div className="text-[15px] font-bold text-stone-900">任务 1：CLI 笔记检索工具</div>
                  <p className="text-[13px] text-stone-600 leading-relaxed">
                    用 SPEC + 15 行 AGENTS.md 从零做一个支持{' '}
                    <code className="font-mono">--json</code> 与单测的本地 Markdown 检索脚本。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('starter')}
                  className="text-left text-[12px] font-semibold text-amber-800 hover:underline cursor-pointer"
                >
                  获取启动命令与模板 →
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                <div className="space-y-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <div className="text-[15px] font-bold text-stone-900">任务 2：批量图片脱敏审计</div>
                  <p className="text-[13px] text-stone-600 leading-relaxed">
                    实践 EP 04 的 JSON Schema 看图评测流程，批量标出含密钥或报错堆栈的截图。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('missions')}
                  className="text-left text-[12px] font-semibold text-amber-800 hover:underline cursor-pointer"
                >
                  查看全部 3 个任务验收标准 →
                </button>
              </div>

              <div className="rounded-2xl bg-stone-900 text-stone-50 p-5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-[12px] font-mono text-emerald-400">COURSE COMPLETE</div>
                  <div className="text-[17px] font-bold">全课 6 集工程原则闭环</div>
                  <p className="text-[13px] text-stone-300 leading-relaxed">
                    核心公式：清晰不变的前缀 + 严密的工具护栏 + 确定性验收闭环 + 小切片止损。
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onMarkChapterRead('04-build-with-agent');
                      helpers.openModal('quiz');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-900 text-[12.5px] font-bold cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" />
                    完成最终自测
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      }}
    />
  );
}
