import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileCode2,
  GitCommit,
  PlayCircle,
  RotateCcw,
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
  ActBridgeCard,
  ActTransitionLayer,
  ExperimentPhaseBar,
} from './ExplainerPrimitives.tsx';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, seg } from './motion.ts';

export const EP06_DURATION = 112.0;

const EP06_ACTS: CanvasAct[] = [
  {
    id: 'spec-gate',
    label: '01 揭晓 63× 与 SPEC 切片',
    badge: '实验 01',
    start: 0,
    end: 28.0,
    jumpTime: 0.5,
    modalTabId: 'race',
  },
  {
    id: 'prob-diff',
    label: '02 概率衰减与 Diff 找错',
    badge: '实验 02',
    start: 28.0,
    end: 54.0,
    jumpTime: 28.5,
    modalTabId: 'verify',
  },
  {
    id: 'agents-diff',
    label: '03 AGENTS.md 与 30s 审查',
    badge: '实验 03',
    start: 54.0,
    end: 76.0,
    jumpTime: 54.5,
    modalTabId: 'starter',
  },
  {
    id: 'tier-cost',
    label: '04 实战模型路由清单',
    badge: '实验 04',
    start: 76.0,
    end: 94.0,
    jumpTime: 76.5,
    modalTabId: 'race',
  },
  {
    id: 'starter-finale',
    label: '05 3 选 1 实战与收官',
    badge: '收官实战',
    start: 94.0,
    end: 112.0,
    jumpTime: 94.5,
    modalTabId: 'missions',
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

const DECAY_MILESTONES = [
  {
    rounds: '1 轮',
    formula: '0.82^1',
    pct: 82.0,
    start: 31.8,
    end: 33.5,
    cardClass: 'bg-stone-50 border-stone-200',
    labelClass: 'text-stone-600',
    valueClass: 'text-stone-900',
    barClass: 'bg-emerald-600',
  },
  {
    rounds: '5 轮',
    formula: '0.82^5',
    pct: 37.1,
    start: 34.0,
    end: 36.2,
    cardClass: 'bg-amber-50/70 border-amber-200',
    labelClass: 'text-amber-800',
    valueClass: 'text-amber-900',
    barClass: 'bg-amber-500',
  },
  {
    rounds: '10 轮',
    formula: '0.82^10',
    pct: 13.7,
    start: 36.7,
    end: 39.2,
    cardClass: 'bg-rose-50/80 border-rose-200',
    labelClass: 'text-rose-700',
    valueClass: 'text-rose-800',
    barClass: 'bg-rose-600',
  },
];

const DIFF_CHECKLIST = [
  {
    step: '01 先查 package.json',
    badge: '防 Slopsquatting',
    desc: '确认没有未经许可执行 npm install 或塞入模型编造的幻觉包名，锁定纯原生依赖边界。',
  },
  {
    step: '02 再查 test 文件',
    badge: '防假绿灯',
    desc: '先于“全绿”文字总结，核对测试断言是否被偷偷放宽、删改，或用 .skip 跳过失败用例。',
  },
  {
    step: '03 精读核心边界行',
    badge: '守住契约',
    desc: '聚焦鉴权判断、HTTP 状态码（如 401 vs 200）、入参空值分支，以及 .env 敏感文件红线。',
  },
];

const ACT5_MISSIONS = [
  {
    code: '选题 01',
    title: '本地课程表与 DDL 冲突检查器',
    desc: '读入课程表与作业 DDL JSON，输出每日空闲学习块，标红重叠课程与 48h 内未完成 DDL。',
    verify: 'node --test 覆盖时间重叠与跨天排序',
  },
  {
    code: '选题 02',
    title: 'Markdown 笔记检索与 Tag 统计',
    desc: '扫描文件夹 .md 提取 #tag 频次，支持 --query / --tag / --json，不建数据库。',
    verify: 'node --test 覆盖大小写不敏感匹配与去重',
  },
  {
    code: '选题 03',
    title: 'AI API 账单日志与缓存省钱计算',
    desc: '解析 JSONL 调用日志，兼容不同厂商 cached 字段，算清缓存前后真实账单差。',
    verify: 'node --test 覆盖字段归一化与汇总精度',
  },
];

function getCaptionEp06(t: number): string {
  // Act 1: 0–28.0s
  if (t < 3.5) {
    return '回到本地终端：同一道 Markdown 笔记检索 CLI，仅改变工作流程，即将揭晓 EP 01 留下的全周期 Token 差距悬念。';
  }
  if (t < 10.0) {
    return '控制变量对照：同用纯净 Pi + deepseek-flash。A 组只给一句口头模糊需求；B 组先写半页 SPEC 锁定边界与 node --test 验收。';
  }
  if (t < 20.0) {
    return '双轨实录跑批：A 组在无边界下写出 88KB 的 mdsearch.py 并返工 3 轮；B 组先做 v0 存档，再增量支持 --json 并一次跑绿单测。';
  }
  if (t < 28.0) {
    return `账单揭晓：Vibe 烧掉 ${VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()} tokens（$${VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)}），SPEC 全周期仅 ${VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()} tokens（${VIBE_SPEC_METRICS.tokenRatio}× 差距，节省 ${VIBE_SPEC_METRICS.savedTokensPct}%）；牢记 5 轮不收敛立刻 git checkout 止损。`;
  }

  // Act 2: 28.0–54.0s
  if (t < 31.5) {
    return '为什么不挂载客观校验的多轮修改几乎一定会走偏？哪怕每步 82% 把握，连续 10 轮后整体可靠率也只剩 13.7%；且测试变绿仍需人工防假绿灯。';
  }
  if (t < 40.0) {
    return '连乘衰减推演：1 轮 82.0% → 5 轮跌至 37.1% → 10 轮仅剩 0.82^10 ≈ 13.7%；没有单测把关时，小偏差会在多轮回合中迅速叠加。';
  }
  if (t < 48.0) {
    return '10 行 Diff 互动排查：测试全绿不代表逻辑真正修对——请点击右侧 Diff 中破坏接口语义的可疑改动行，或点击下方按钮标出。';
  }
  if (t < 54.0) {
    return '排查揭晓：第 6 行在鉴权失败 (!authed.ok) 时错写成 status(200)；若测试断言偏弱就会亮“假绿灯”（Reward Hacking），扫一遍 Diff 即可拦截。';
  }

  // Act 3: 54.0–76.0s
  if (t < 57.5) {
    return '靠人眼逐行盯太累——把项目红线固化进 15 行 AGENTS.md 让 Agent 自动遵守，再用 30 秒 Diff 三步法做最后一道人工安检。';
  }
  if (t < 66.5) {
    return '仓库根目录放一份 15–30 行的 AGENTS.md，约定纯 ESM、--json 输出与 node --test 命令；实录 Turn 2 第 #25 步读入后一次通过全部单测。';
  }
  if (t < 76.0) {
    return '30 秒 Diff 三步验收法：① 先查 package.json 防幻觉依赖；② 再查 test 文件防削弱断言假绿灯；③ 最后精读核心分支与状态码边界。';
  }

  // Act 4: 76.0–94.0s
  if (t < 79.5) {
    return '流程与护栏就位后，实战中每个任务该配什么模型与思考档位？不是越贵越稳，而是把不同难度的活路由到性价比最高的档位。';
  }
  if (t < 94.0) {
    return `实战模型路由：日常编码用主力 Flash + 规范 + 单测（单次 $${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}～$${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)}）；高价 Pro（$0.011～$0.018）只留给复杂架构与疑难排障。`;
  }

  // Act 5: 94.0–112.0s
  if (t < 97.0) {
    return '全部 6 集工程原则已闭环：现在打开 Windows Terminal，用 Node.js 22+ 与 Git 从 3 个真实项目里任选 1 个亲手跑通。';
  }
  return '3 选 1 终端实战（课程表冲突检查 / Markdown 笔记检索 / API 账单缓存计算），配合 Starter Kit 与 15 分钟复盘清单完成全课自测。';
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
  const [specMode, setSpecMode] = useState<'auto' | 'setup' | 'vibe' | 'spec'>('auto');
  const [pickedBugLine, setPickedBugLine] = useState<number | null>(null);
  const [agentRuleTab, setAgentRuleTab] = useState<'auto' | 'agents' | 'diff30'>('auto');
  const [tierMode, setTierMode] = useState<'auto' | 'heavy' | 'smart'>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    specMode !== 'auto' ||
    pickedBugLine !== null ||
    agentRuleTab !== 'auto' ||
    tierMode !== 'auto';

  const clearOverrides = () => {
    setSpecMode('auto');
    setPickedBugLine(null);
    setAgentRuleTab('auto');
    setTierMode('auto');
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
        // Act 1 controls: neutral labels, no metric spoilers
        if (t < 28.0) {
          const activeChoice =
            specMode !== 'auto'
              ? specMode
              : t < 10.0
                ? 'setup'
                : t < 15.0
                  ? 'vibe'
                  : 'spec';
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换对照视角：</span>
              <button
                type="button"
                onClick={() => {
                  setSpecMode('setup');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  activeChoice === 'setup'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                先看实验条件
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpecMode('vibe');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  activeChoice === 'vibe'
                    ? 'bg-rose-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                A 组：Vibe 模糊催改
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpecMode('spec');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  activeChoice === 'spec'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                }`}
              >
                B 组：SPEC + 自动测试
              </button>
            </div>
          );
        }

        // Act 2 controls: completely unspoiled Diff inspection controls
        if (t < 54.0) {
          const autoRevealed = pickedBugLine === null && t >= 48.0;
          return (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-600">
                点击右侧任意一行排查…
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
                {pickedBugLine === 6 || autoRevealed ? '已标出可疑改法' : '标出可疑改法'}
              </button>
              {pickedBugLine !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setPickedBugLine(null);
                    setOverrideTrigger((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-[12px] font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  重置排查
                </button>
              )}
            </div>
          );
        }

        // Act 3 controls: AGENTS.md vs 30s Diff Checklist
        if (t < 76.0) {
          const tab = agentRuleTab === 'auto' ? (t < 66.5 ? 'agents' : 'diff30') : agentRuleTab;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换实战规范：</span>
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
                1. 15 行 AGENTS.md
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
                2. 30 秒 Diff 三步法
              </button>
            </div>
          );
        }

        // Act 4 controls: neutral Model Routing labels (fixed stale $0.016/$0.0016)
        if (t < 94.0) {
          const mode = tierMode === 'auto' ? (t < 86.5 ? 'heavy' : 'smart') : tierMode;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换模型路由策略：</span>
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
                反模式：全任务硬堆 Pro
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
                推荐：主力 Flash 分级路由
              </button>
            </div>
          );
        }

        // Act 5 controls: Starter Kit, Missions & Quiz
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
              onClick={() => helpers.openModal('missions')}
              className="px-3 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
            >
              查看 3 个实战选题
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
        // ACT 1 (0–28.0s): Vibe vs SPEC 63.0x Reveal & 5-Turn Stop-Loss
        const act1PhaseId =
          specMode === 'setup'
            ? 'setup'
            : specMode === 'vibe' || specMode === 'spec'
              ? 'verdict'
              : t < 10.0
                ? 'setup'
                : t < 20.0
                  ? 'race'
                  : 'verdict';
        const isSetupOnly =
          specMode === 'setup' || (specMode === 'auto' && t < 10.0);

        const pVibe =
          specMode === 'vibe' || specMode === 'spec'
            ? 1
            : specMode === 'setup'
              ? 0
              : easeOutCubic(seg(t, 10.0, 15.0));
        const pSpec =
          specMode === 'vibe' || specMode === 'spec'
            ? 1
            : specMode === 'setup'
              ? 0
              : easeOutCubic(seg(t, 15.0, 20.0));

        const vibeCurSteps = Math.round(VIBE_SPEC_METRICS.vibe.steps * pVibe);
        const vibeCurTokens = Math.round(VIBE_SPEC_METRICS.vibe.totalTokens * pVibe);
        const vibeCurCost = VIBE_SPEC_METRICS.vibe.totalCostUsd * pVibe;

        const specCurSteps = Math.round(VIBE_SPEC_METRICS.spec.steps * pSpec);
        const specCurTokens = Math.round(VIBE_SPEC_METRICS.spec.totalTokens * pSpec);
        const specCurCost = VIBE_SPEC_METRICS.spec.totalCostUsd * pSpec;

        const showVerdict =
          specMode === 'vibe' || specMode === 'spec' || (specMode === 'auto' && t >= 20.0);

        // ACT 2 (28.0–54.0s): 0.82^N Decay & Unspoiled 10-line Diff Hunt
        const isScanWindow = pickedBugLine === null && t >= 43.5 && t < 47.5;
        const scanLineId = isScanWindow
          ? Math.min(10, Math.floor(((t - 43.5) / 4.0) * 10) + 1)
          : null;
        const autoRevealedBug = pickedBugLine === null && t >= 48.0;
        const effectivePickedLine = pickedBugLine ?? (autoRevealedBug ? 6 : null);
        const foundBug = effectivePickedLine === 6;

        // ACT 3 (54.0–76.0s): AGENTS.md & 30s Diff Checklist
        const act3Tab = agentRuleTab === 'auto' ? (t < 66.5 ? 'agents' : 'diff30') : agentRuleTab;

        // ACT 4 (76.0–94.0s): Practical Model Routing Checklist
        const act4Mode = tierMode === 'auto' ? (t < 86.5 ? 'heavy' : 'smart') : tierMode;

        return (
          <div className="relative h-full w-full">
            {/* ACT 1: Vibe vs SPEC 63.0x Reveal */}
            <ActTransitionLayer t={t} start={0} end={28.0}>
              <ActBridgeCard
                t={t}
                start={0}
                bridgeEnd={3.5}
                eyebrow="ACT 01 · 兑现 EP 01 总悬念"
                fromHook="终于回到本地终端 · 同一道 Markdown 笔记检索 CLI，只改变工作流程"
                question="口头模糊催改 vs 半页 SPEC + 单测闭环，全周期 Token 为何能差出几十倍？"
                setupChips={[
                  '同引擎：纯净 Pi + deepseek-flash',
                  '对照：口头催改 3 轮 vs 半页 SPEC + node --test',
                ]}
                accent="rose"
              />

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5 gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                        EXPERIMENT 06-A · MARKDOWN 笔记检索与 TAG 统计 CLI
                      </span>
                      <ExperimentPhaseBar
                        phases={[
                          { id: 'setup', label: '3.5s 题目与变量', seekTo: 3.6 },
                          { id: 'race', label: '10.0s 双轨实录跑批', seekTo: 10.2 },
                          { id: 'verdict', label: '20.0s 揭晓 63.0× 账单', seekTo: 20.2 },
                        ]}
                        activePhaseId={act1PhaseId}
                        onSeekPhase={(sec) => {
                          setSpecMode('auto');
                          helpers.seek(sec);
                        }}
                      />
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-1">
                      同用纯净 Pi + deepseek-flash：先写半页 SPEC 还是直接口头催改？
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('race')}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                  >
                    查看双轨竞速回放 →
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
                  {/* Track A: Vibe Coding */}
                  <div
                    className={`rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      specMode === 'spec'
                        ? 'bg-white border-stone-200 opacity-65'
                        : isSetupOnly
                          ? 'bg-white border-stone-200'
                          : 'bg-rose-50/60 border-rose-400 shadow-sm'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[15.5px] font-bold text-rose-950">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          A 组：口头模糊催改（3 轮无 SPEC）
                        </span>
                        <span className="font-mono text-[11.5px] px-2 py-0.5 rounded bg-rose-100 text-rose-900 font-semibold shrink-0">
                          {isSetupOnly
                            ? '0 / 待观测…'
                            : pVibe >= 0.99
                              ? `${VIBE_SPEC_METRICS.vibe.steps} 步完成`
                              : `${vibeCurSteps} / ${VIBE_SPEC_METRICS.vibe.steps} 步…`}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white border border-rose-200/80 text-[12.5px] text-stone-700 leading-relaxed">
                        <span className="font-mono text-[11px] font-bold text-rose-700 mr-1.5">
                          起始指令:
                        </span>
                        “帮我写一个好用的本地 Markdown 笔记检索与 Tag 统计工具，支持高亮和交互列表，功能尽量全一点一次写好！”
                      </div>

                      {isSetupOnly ? (
                        <div className="p-3 rounded-xl bg-stone-50 border border-dashed border-stone-300 text-[12.5px] text-stone-500 font-mono">
                          [未锁定“不做什么”边界 · 无自动化测试命令 · 计数器：0 / 待观测…]
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-white border border-rose-200 space-y-2">
                          <div className="flex items-center justify-between text-[12px] font-mono">
                            <span className="text-rose-900 font-semibold">
                              {pVibe > 0.35
                                ? '失控产物：88KB mdsearch.py（3 轮返工）'
                                : '正在自由发挥重写…'}
                            </span>
                            <span className="font-bold text-rose-800 tabular-nums">
                              {vibeCurTokens.toLocaleString()}t · ${vibeCurCost.toFixed(4)}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-rose-100 overflow-hidden">
                            <div
                              style={{ width: `${Math.round(pVibe * 100)}%` }}
                              className="h-full bg-rose-600 rounded-full transition-[width] duration-75"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="text-[11.5px] font-mono text-rose-800 border-t border-rose-200/80 pt-2 flex items-center justify-between">
                      <span>实录：04-vibe-disaster.json</span>
                      <span>{isSetupOnly ? '变量：无 SPEC / 无单测' : '上下文反复膨胀'}</span>
                    </div>
                  </div>

                  {/* Track B: SPEC + Auto Test */}
                  <div
                    className={`rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      specMode === 'vibe'
                        ? 'bg-white border-stone-200 opacity-65'
                        : isSetupOnly
                          ? 'bg-white border-stone-200'
                          : pSpec > 0.02
                            ? 'bg-emerald-50/60 border-emerald-500 shadow-sm'
                            : 'bg-white border-stone-200'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[15.5px] font-bold text-emerald-950">
                          <GitCommit className="w-4 h-4 text-emerald-600 shrink-0" />
                          B 组：半页 SPEC + v0 存档 + 单测闭环
                        </span>
                        <span className="font-mono text-[11.5px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-semibold shrink-0">
                          {isSetupOnly || pSpec <= 0.01
                            ? '0 / 待观测…'
                            : pSpec >= 0.99
                              ? `${VIBE_SPEC_METRICS.spec.steps} 步全绿`
                              : `${specCurSteps} / ${VIBE_SPEC_METRICS.spec.steps} 步…`}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white border border-emerald-200/80 text-[12.5px] text-stone-700 leading-relaxed">
                        <span className="font-mono text-[11px] font-bold text-emerald-700 mr-1.5">
                          4 要素契约:
                        </span>
                        目标（纯 Node CLI）· I/O（<code className="font-mono">--query / --tags</code>）·{' '}
                        <strong>不做 Web UI / 数据库 / 第三方包</strong> · 验收{' '}
                        <code className="font-mono">node --test</code>
                      </div>

                      {isSetupOnly ? (
                        <div className="p-3 rounded-xl bg-stone-50 border border-dashed border-stone-300 text-[12.5px] text-stone-500 font-mono">
                          [已锁定 4 要素边界与负向约束 · 计数器：0 / 待观测…]
                        </div>
                      ) : pSpec <= 0.01 ? (
                        <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-[12.5px] text-stone-500 font-mono">
                          排队对照中（15.0s 开始 B 组 Turn 1 v0 + Turn 2 --json 实录）…
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2">
                          <div className="flex items-center justify-between text-[12px] font-mono">
                            <span className="text-emerald-900 font-semibold">
                              {pSpec >= 0.55
                                ? 'Turn 1 v0 存档 → Turn 2 增量 --json (4/4 全绿)'
                                : 'Turn 1：按 SPEC 实现 search.mjs v0 + test.mjs'}
                            </span>
                            <span className="font-bold text-emerald-800 tabular-nums">
                              {specCurTokens.toLocaleString()}t · ${specCurCost.toFixed(4)}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                            <div
                              style={{
                                width: `${Math.max(3, Math.round((specCurTokens / VIBE_SPEC_METRICS.vibe.totalTokens) * 100))}%`,
                              }}
                              className="h-full bg-emerald-600 rounded-full transition-[width] duration-75"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="text-[11.5px] font-mono text-emerald-800 border-t border-emerald-200/80 pt-2 flex items-center justify-between">
                      <span>实录：04-spec-success.json</span>
                      <span>{isSetupOnly ? '变量：半页 SPEC + 客观单测' : '与 A 组同宽比例条对比'}</span>
                    </div>
                  </div>
                </div>

                {/* Verdict & 5-turn Stop-Loss Rule */}
                <div
                  className={`rounded-xl border px-4 py-2.5 flex items-center justify-between gap-4 transition-opacity ${
                    showVerdict
                      ? 'bg-stone-900 border-stone-800 text-stone-50 opacity-100'
                      : 'bg-stone-100 border-stone-200 text-stone-500 opacity-90'
                  }`}
                >
                  {showVerdict ? (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-mono text-[13px] font-bold">
                          {VIBE_SPEC_METRICS.tokenRatio}× Token 差距 · 节省 {VIBE_SPEC_METRICS.savedTokensPct}%
                        </span>
                        <span className="text-[12.5px] text-stone-200 truncate">
                          <strong>5 轮止损闸门：</strong>同一 Bug 绕过 5 轮仍不收敛，立刻{' '}
                          <code className="font-mono text-amber-300">git checkout</code> 回滚并新开空白会话，绝不带着脏历史继续追问。
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11.5px] text-emerald-300">
                        下一步：为什么不验证必走偏？
                      </span>
                    </>
                  ) : (
                    <div className="text-[12.5px] font-mono flex items-center justify-between w-full">
                      <span>
                        {isSetupOnly
                          ? '实验变量已就位：等待 10.0s 启动双轨实录对比…'
                          : '正在同步回放 A / B 两组全周期实录步数与账单…'}
                      </span>
                      <span>止损规则待揭晓</span>
                    </div>
                  )}
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 2 (28.0–54.0s): 0.82^N Decay & Unspoiled 10-Line Diff Hunt */}
            <ActTransitionLayer t={t} start={28.0} end={54.0}>
              <ActBridgeCard
                t={t}
                start={28.0}
                bridgeEnd={31.5}
                eyebrow="ACT 02 · 概率衰减与假绿灯"
                fromHook="为什么不挂载客观校验的多轮修改几乎一定会走偏？"
                question="哪怕每步有 82% 把握，连续改 10 轮会剩多少？测试变绿就一定对吗？"
                setupChips={[
                  '左侧：10 轮连乘概率推演',
                  '右侧：10 行真实 Diff 找静默假绿灯漏洞',
                ]}
                accent="amber"
              />

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      PRACTICE 06-B · 连续盲改概率衰减与 10 行 DIFF 静默漏洞排查
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5">
                      为什么不验证就连跑 10 轮必崩，以及 10 秒看穿假绿灯 Diff
                    </h2>
                  </div>
                  <span className="font-mono text-[13px] font-bold text-rose-700 shrink-0">
                    0.82^10 ≈ 13.7% 全链路可靠率
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  {/* Left: Progressive Probability Decay Bars */}
                  <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[15.5px] font-bold text-stone-900">
                          无自动化单测时的连乘衰减
                        </span>
                        <span className="font-mono text-[11px] text-stone-500">
                          单步把握 82%
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {DECAY_MILESTONES.map((m) => {
                          const prog = easeOutCubic(seg(t, m.start, m.end));
                          const shownPct = (m.pct * prog).toFixed(1);
                          return (
                            <div
                              key={m.rounds}
                              style={{ opacity: prog > 0.02 ? 0.25 + 0.75 * prog : 0.35 }}
                              className={`rounded-xl border p-2.5 space-y-1.5 ${m.cardClass}`}
                            >
                              <div className="flex items-center justify-between font-mono text-[12px]">
                                <span className={`font-bold ${m.labelClass}`}>
                                  {m.rounds}（{m.formula}）
                                </span>
                                <span className={`font-bold text-[14px] tabular-nums ${m.valueClass}`}>
                                  {prog > 0.02 ? `${shownPct}%` : '待推演…'}
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-white/90 border border-stone-200/70 overflow-hidden">
                                <div
                                  style={{ width: `${m.pct * prog}%` }}
                                  className={`h-full rounded-full ${m.barClass}`}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <p className="text-[12.5px] text-stone-600 leading-relaxed">
                        哪怕单步有 82% 把握写对，连续改 10 轮不做自动化校验，大概率在隐蔽分支静默出错，后续修改全建在错误地基上。
                      </p>
                    </div>

                    <div className="text-[12px] font-semibold text-stone-800 bg-stone-100 rounded-xl px-3 py-2">
                      解法：小切片单测闭环 + 防测试“假绿灯”（Reward Hacking）。
                    </div>
                  </div>

                  {/* Right: Unspoiled Interactive 10-Line Diff Trap Finder */}
                  <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between border-b border-stone-700 pb-2 mb-1.5">
                      <span className="font-mono text-[12px] text-stone-300 flex items-center gap-1.5">
                        <Search className="w-3.5 h-3.5 text-amber-400" />
                        点击下方 Diff 中破坏接口语义的可疑行：
                      </span>
                      <span
                        className={`font-mono text-[12px] font-bold ${
                          foundBug
                            ? 'text-emerald-400'
                            : isScanWindow
                              ? 'text-amber-300'
                              : 'text-stone-400'
                        }`}
                      >
                        {foundBug
                          ? autoRevealedBug
                            ? '自动排查定位：第 6 行静默假绿灯'
                            : '定位正确：第 6 行静默假绿灯'
                          : isScanWindow
                            ? `正在逐行扫描 L${scanLineId}…`
                            : '等待点击排查…'}
                      </span>
                    </div>

                    <div className="space-y-0.5 font-mono text-[11.5px]">
                      {DIFF_LINES.map((line) => {
                        const picked = effectivePickedLine === line.id;
                        const scanningThis = scanLineId === line.id;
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
                                ? 'bg-emerald-700/85 text-white ring-1 ring-emerald-400'
                                : picked && !line.isBug
                                  ? 'bg-rose-900/65 text-rose-200 ring-1 ring-rose-500/60'
                                  : scanningThis
                                    ? 'bg-amber-500/25 text-amber-100 ring-1 ring-amber-400/70'
                                    : line.type === 'add'
                                      ? 'bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/50'
                                      : line.type === 'del'
                                        ? 'bg-rose-950/40 text-rose-300 hover:bg-rose-900/40'
                                        : 'text-stone-300 hover:bg-stone-800'
                            }`}
                          >
                            <span className="w-5 text-stone-500 shrink-0 tabular-nums">{line.id}</span>
                            <span className="truncate">{line.text}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-stone-800 text-[12px] text-stone-300">
                      {effectivePickedLine === null
                        ? '提示：重点核对新增（+）分支的返回值与契约是否一致。'
                        : foundBug
                          ? '命中：鉴权失败 (!authed.ok) 错写成 status(200)；若测试只断言存在 error 字段（Reward Hacking / 弱断言）就会亮“假绿灯”，10 秒扫 Diff 即可抓出。'
                          : `第 ${effectivePickedLine} 行逻辑无误，请继续排查新增（+）分支里的返回值语义。`}
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 3 (54.0–76.0s): AGENTS.md & 30s Diff Checklist */}
            <ActTransitionLayer t={t} start={54.0} end={76.0}>
              <ActBridgeCard
                t={t}
                start={54.0}
                bridgeEnd={57.5}
                eyebrow="ACT 03 · REPOSITORY RULES"
                fromHook="每轮都靠人眼逐行查假绿灯太累了——怎么把项目红线固化进仓库？"
                question="15 行 AGENTS.md 如何在 Turn 2 自动约束架构，人类 30 秒看 Diff 又该盯哪 3 处？"
                setupChips={[
                  '15 行 AGENTS.md：锁死 ESM + --json + node --test',
                  '30 秒 Diff 三步清单：依赖 → 测试 → 核心边界',
                ]}
                accent="emerald"
              />

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      PRACTICE 06-C · 轻量级项目约定与 30 秒人工验收节拍
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5">
                      {act3Tab === 'agents'
                        ? '好用的 AGENTS.md 只需 15–30 行：只写构建、契约与验收铁律'
                        : '30 秒 Diff 验收三步法：先查依赖，再防假绿灯，最后精读边界'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('starter')}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                  >
                    复制 AGENTS.md 模板 →
                  </button>
                </div>

                {act3Tab === 'agents' ? (
                  <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                    <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between font-mono text-[12px] text-emerald-400 border-b border-stone-700 pb-2">
                        <span className="inline-flex items-center gap-2">
                          <FileCode2 className="w-4 h-4" />
                          AGENTS.md（04-spec-success 真实生效版本结构 · ~15 行）
                        </span>
                        <span className="text-stone-400">Turn 2 · Step #25</span>
                      </div>
                      <pre className="font-mono text-[12.5px] leading-relaxed text-stone-200 whitespace-pre-wrap">
                        {`# AGENTS.md\n- Runtime: Pure Node.js ESM (.mjs), zero external npm deps.\n- CLI contract: All commands must support --json with valid JSON stdout.\n- Verification: Always run \`node --test test.mjs\` after every edit.\n- Git hygiene: Never modify fixture snapshots or .env files.`}
                      </pre>
                      <div className="text-[12px] text-stone-300 bg-stone-800/80 rounded-lg px-3 py-2 font-mono">
                        实录回放：Turn 2 第 #24–#25 步先读入根目录 AGENTS.md，随后增量补全 --json 并一次跑绿全部 node --test。
                      </div>
                    </div>

                    <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                      <div className="space-y-2.5">
                        <div className="text-[15.5px] font-bold text-stone-900">
                          为什么只写 15–30 行，不要写 500 行手册？
                        </div>
                        <p className="text-[13px] text-stone-600 leading-relaxed">
                          AGENTS.md 每轮都会作为静态前缀进入上下文：过长既烧钱，又会冲淡核心规范的注意力。只保留可被机器或 Diff 直接验证的硬约束即可。
                        </p>
                      </div>
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[12px] text-emerald-950 font-medium">
                          铁律 1：每条规范对应一个可执行命令（如 <code className="font-mono">node --test</code>）。
                        </div>
                        <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-[12px] text-stone-700">
                          铁律 2：把“禁止安装未知包”和“禁止修改既有测试断言”写进红线。
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                    {DIFF_CHECKLIST.map((item, idx) => {
                      const cardReveal =
                        agentRuleTab === 'diff30'
                          ? 1
                          : easeOutCubic(seg(t, 66.5 + idx * 0.7, 67.3 + idx * 0.7));
                      return (
                        <div
                          key={item.step}
                          style={{ opacity: cardReveal }}
                          className="rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <ShieldCheck className="w-6 h-6 text-emerald-600" />
                              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                                {item.badge}
                              </span>
                            </div>
                            <div className="text-[16px] font-bold text-stone-900">{item.step}</div>
                            <p className="text-[13px] text-stone-600 leading-relaxed">{item.desc}</p>
                          </div>
                          <div className="text-[11.5px] font-mono text-stone-500 border-t border-stone-100 pt-2">
                            git diff --stat · 约 10 秒/步
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </ActTransitionLayer>

            {/* ACT 4 (76.0–94.0s): Practical Model Routing Checklist */}
            <ActTransitionLayer t={t} start={76.0} end={94.0}>
              <ActBridgeCard
                t={t}
                start={76.0}
                bridgeEnd={79.5}
                eyebrow="ACT 04 · 实战模型路由"
                fromHook="流程和护栏齐备后，实战中每个任务该配什么模型与思考档位？"
                question="哪些日常活交给主力 Flash，哪些关键硬骨头才请出 Pro？"
                setupChips={[
                  '反模式：全任务无脑高配 Pro + High',
                  '推荐：主力 Flash + SPEC/AGENTS/单测',
                ]}
                accent="blue"
              />

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      PRACTICE 06-D · 基于前 5 集实测账单的实战模型路由清单
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5">
                      把高性价比 Flash 配好 SPEC 与单测，比无脑全开高配 Pro 更省更稳
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('radar')}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                  >
                    查看工具生态雷达 →
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
                  <div
                    className={`rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      act4Mode === 'heavy'
                        ? 'bg-amber-50/75 border-amber-500 shadow-sm'
                        : 'bg-white border-stone-200 opacity-75'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[16px] font-bold text-stone-900">
                          反模式：全部任务硬堆 Pro + High Reasoning
                        </span>
                        <span className="shrink-0 font-mono text-[11.5px] px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                          单次 $0.011~$0.018
                        </span>
                      </div>
                      <p className="text-[13px] text-stone-700 leading-relaxed">
                        EP 05 盲测已证实：只靠模型徽章既不自动省钱也不保证正确——Q4 中 Pro (low) 耗时 93.1 秒与 4,864 个推理 Token 依然答错（$0.0109），Q1 中 Pro (high) 耗时 165.3 秒花 $0.0176；放进多轮 Agent 循环会放大 10 倍账单。
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/90 border border-amber-200 p-2.5 text-[12px] font-mono text-amber-900">
                      Pro 仅留给：跨模块架构拆解 / 隐蔽并发竞态定位（Q1 类硬骨头）
                    </div>
                  </div>

                  <div
                    className={`rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      act4Mode === 'smart'
                        ? 'bg-emerald-50/75 border-emerald-600 shadow-sm'
                        : 'bg-white border-stone-200 opacity-75'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[16px] font-bold text-emerald-950">
                          推荐：日常主力 Flash + AGENTS.md + 单测闭环
                        </span>
                        <span className="shrink-0 font-mono text-[11.5px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                          单次 $0.0013~$0.0076
                        </span>
                      </div>
                      <p className="text-[13px] text-emerald-950 leading-relaxed">
                        EP 01 OpenCode 修 Bug（${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}）与 EP 06 SPEC 两轮建站加 <code className="font-mono">--json</code>（${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)}，比盲写省 {VIBE_SPEC_METRICS.savedTokensPct}%）全由同代主力 Flash 跑完。确定性校验闭环远比单换贵模型更可靠。
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/90 border border-emerald-200 p-2.5 text-[12px] font-mono text-emerald-900">
                      日常 90% 任务：Flash (low/medium) + SPEC 切片 + node --test
                    </div>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 5 (94.0–112.0s): All 3 Missions + Starter Kit + Course Complete Finale */}
            <ActTransitionLayer t={t} start={94.0} end={112.0} isLast>
              <ActBridgeCard
                t={t}
                start={94.0}
                bridgeEnd={97.0}
                eyebrow="ACT 05 · 终端实战启程"
                fromHook="全部 6 集原理与对照实录已串联完毕——轮到你在终端动手了"
                question="3 选 1 真项目选题与 Windows Terminal 极简工具包已就位"
                setupChips={[
                  '纯 Windows 终端：Node 22+ & Git',
                  '3 选 1 选题 + 15 分钟复盘清单',
                ]}
                accent="emerald"
              />

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EP 06 · 实战启程 · 3 选 1 真项目与全课完结收官
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5">
                      Windows Terminal 本地开练：3 个真实项目任选 1 个跑通闭环
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => helpers.openModal('starter')}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                    >
                      Starter Kit 工具包 →
                    </button>
                    <Award className="w-6 h-6 text-amber-600" />
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  {/* Left: All 3 Missions */}
                  <div className="col-span-8 grid grid-cols-3 gap-3 min-h-0">
                    {ACT5_MISSIONS.map((mission) => (
                      <div
                        key={mission.code}
                        className="rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                              {mission.code}
                            </span>
                            <Terminal className="w-4 h-4 text-stone-500" />
                          </div>
                          <div className="text-[14.5px] font-bold text-stone-900 leading-snug">
                            {mission.title}
                          </div>
                          <p className="text-[12px] text-stone-600 leading-relaxed">
                            {mission.desc}
                          </p>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-stone-100">
                          <div className="text-[11px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg px-2 py-1">
                            验收：{mission.verify}
                          </div>
                          <button
                            type="button"
                            onClick={() => helpers.openModal('missions')}
                            className="text-left text-[11.5px] font-semibold text-amber-800 hover:underline cursor-pointer"
                          >
                            查看完整选题说明 →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Right: Course Complete & Final Quiz */}
                  <div className="col-span-4 rounded-2xl bg-stone-900 text-stone-50 p-4 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11.5px] font-mono text-emerald-400 font-bold">
                          COURSE COMPLETE
                        </span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="text-[17px] font-bold leading-snug">
                        全课 6 集工程原则闭环
                      </div>
                      <p className="text-[12px] text-stone-300 leading-relaxed">
                        静态前置保缓存 + 最小干净上下文 + 可验证性先行 + 接口优先于视觉 + Eval 集驱动 + 5 轮止损闸门。
                      </p>
                      <div className="rounded-xl bg-stone-800/90 border border-stone-700 p-2.5 text-[11.5px] text-stone-300 font-mono leading-relaxed">
                        课后 15 分钟复盘材料：git log · SPEC.md · 15 行 AGENTS.md · 对话导出。
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          onMarkChapterRead('04-build-with-agent');
                          helpers.openModal('quiz');
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-900 text-[12.5px] font-bold cursor-pointer"
                      >
                        <PlayCircle className="w-4 h-4" />
                        完成第 6 集最终自测
                      </button>
                    </div>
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
