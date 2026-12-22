import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  LazyEcosystemRadar,
  LazyMissionProjectsStage,
  LazyStarterKitPanel,
  LazySummaryAchievementStage,
  LazyTraceViewer,
  LazyVerifiabilityStage,
  LazyVibeVsSpecRace,
} from '../lazyLabs.tsx';
import { EP06_SCRIPT } from '../../data/scripts/ep06.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  EP06_DIFF_REVEAL_AT,
  Ep06Act1,
  Ep06Act2,
  Ep06Act3,
  Ep06Act4,
  Ep06Act5,
} from './Ep06Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCaption,
  type CanvasCheckpoint,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';

export const EP06_DURATION = EP06_SCRIPT.duration;

const BM = EP06_SCRIPT.beatMap;
const AM = EP06_SCRIPT.actMap;

const EP06_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep06-diff-bug-hunt',
    at: BM['s3-diff-reveal'].start,
    eyebrow: '停顿猜一猜 · 30 秒 Diff 排查',
    question: '先扫一眼右侧 note-cli search.mjs 的 10 行 Diff，你发现暗藏的「假绿灯」隐患在哪一行吗？',
    options: [
      { id: 'A', label: 'A. 第 3 行：scanNotesDir(dir) 调用', feedback: '这行只是调用目录扫描函数，真正的问题在后面目录不存在时的错误分支返回值。' },
      { id: 'B', label: 'B. 第 6 行：目录不存在却吞掉错误返回 ok: true', isExpected: true, feedback: '定位准确。把 !scanned.ok 错写成返回 { ok: true, files: [] } 会静默吞掉 DIR_NOT_FOUND 报错，把异常伪装成“没有笔记”。' },
      { id: 'C', label: 'C. 第 9 行：正常检索返回结果', feedback: '正常分支返回 { ok: true, ...formatted } 没问题，漏洞出在上面的失败分支。' },
    ],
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

interface Ep06CaptionOverrides {
  specMode: 'auto' | 'race' | 'draft';
  pickedBugLine: number | null;
  agentRuleTab: 'auto' | 'agents' | 'diff30';
}

function getCaptionEp06(t: number, overrides?: Ep06CaptionOverrides): CanvasCaption {
  const specMode = overrides?.specMode ?? 'auto';
  const pickedBugLine = overrides?.pickedBugLine ?? null;
  const agentRuleTab = overrides?.agentRuleTab ?? 'auto';

  if (t < AM['spec-gate'].end && specMode !== 'auto') {
    const target = specMode === 'race' ? BM['s1-verdict'].start : BM['s1-spec-4cols'].start;
    return EP06_SCRIPT.getCaption(target + 0.2);
  }
  if (t >= AM['prob-diff'].start && t < AM['prob-diff'].end && pickedBugLine !== null) {
    if (pickedBugLine === 6) {
      return EP06_SCRIPT.getCaption(BM['s3-diff-reveal'].start + 0.2);
    }
    return {
      tag: '继续排查 · 还没找准',
      main: `第 ${pickedBugLine} 行本身没吞错，再看看第 6 行：目录不存在时返回值是 ok: true 还是 ok: false？`,
    };
  }
  if (t >= AM['agents-diff'].start && t < AM['agents-diff'].end && agentRuleTab !== 'auto') {
    const target = agentRuleTab === 'agents' ? BM['s4-agents-file'].start : BM['s4-diff30'].start;
    return EP06_SCRIPT.getCaption(target + 0.2);
  }
  return EP06_SCRIPT.getCaption(t);
}

export interface Ep06InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug?: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
  onJumpChapter?: (slug: string) => void;
  onCloseModal?: () => void;
}

export function Ep06InteractiveCanvas({
  initialTimeSec = 0,
  initialPaused = false,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
  onJumpChapter,
  onCloseModal,
}: Ep06InteractiveCanvasProps) {
  const [specMode, setSpecMode] = useState<'auto' | 'race' | 'draft'>('auto');
  const [pickedBugLine, setPickedBugLine] = useState<number | null>(null);
  const [agentRuleTab, setAgentRuleTab] = useState<'auto' | 'agents' | 'diff30'>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride = specMode !== 'auto' || pickedBugLine !== null || agentRuleTab !== 'auto';
  const clearOverrides = () => {
    setSpecMode('auto');
    setPickedBugLine(null);
    setAgentRuleTab('auto');
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 06"
      chapterTitle="本地实战：指挥 Coding Agent 做出真项目"
      chapterSlug="06-build-project"
      duration={EP06_DURATION}
      acts={EP06_SCRIPT.acts}
      beats={EP06_SCRIPT.beats}
      checkpoints={EP06_CHECKPOINTS}
      stageLabCta={(t) => {
        if (t >= BM['s1-vibe'].start && t < AM['spec-gate'].end) {
          return { label: '播放 Vibe vs SPEC 双轨回放 →', tabId: 'race' };
        }
        if (t >= AM['plan-loop'].start && t < AM['plan-loop'].end) {
          return { label: '复制 SPEC / AGENTS 模板包 →', tabId: 'starter' };
        }
        if (t >= BM['s3-diff-scan'].start && t < AM['prob-diff'].end) {
          return { label: '打开可验证性实验室 →', tabId: 'verify' };
        }
        if (t >= BM['s4-agents-file'].start && t < AM['agents-diff'].end) {
          return { label: '复制 15 行 AGENTS.md 范例 →', tabId: 'starter' };
        }
        if (t >= BM['s5-missions'].start && t <= AM['starter-finale'].end) {
          return { label: '查看 3 个练手任务详情 →', tabId: 'missions' };
        }
        return null;
      }}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={(t) => getCaptionEp06(t, { specMode, pickedBugLine, agentRuleTab })}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 06 · 项目实战资料与工具包"
      modalSubtitle="核对实录轨迹、双轨回放、可验证性实验、Windows 工具包与 3 个练手项目"
      modalTabs={EP06_MODAL_TABS}
      onMarkChapterRead={() => onMarkChapterRead('06-build-project')}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 07：进阶拓展 →"
      onOpenHandbook={onOpenHandbook}
      onCloseModal={onCloseModal}
      onModalTabOpen={(tabId) => {
        if (tabId === 'vibe' || tabId === 'race') {
          markLabExplored('vibe-race');
        } else if (tabId === 'radar') {
          markLabExplored('ai-ecosystem');
        }
      }}
      renderModalTab={(tabId) => {
        if (tabId === 'vibe') {
          return <LazyTraceViewer preset="vibe-vs-spec" initialDocIdx={0} initialVisibleSteps={4} />;
        }
        if (tabId === 'race') {
          return <LazyVibeVsSpecRace autoStartRace={true} />;
        }
        if (tabId === 'verify') {
          return <LazyVerifiabilityStage initialHasVerify={true} />;
        }
        if (tabId === 'radar') {
          return <LazyEcosystemRadar />;
        }
        if (tabId === 'missions') {
          return <LazyMissionProjectsStage />;
        }
        if (tabId === 'finale') {
          return <LazySummaryAchievementStage />;
        }
        return <LazyStarterKitPanel initialTabId="commands" />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t < AM['spec-gate'].end) {
          const active: 'race' | 'draft' =
            specMode !== 'auto' ? specMode : t < BM['s1-interview'].start ? 'race' : 'draft';
          return (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md px-2 py-1 shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="px-1.5 text-[11.5px] text-stone-500">切换视图：</span>
              <button
                type="button"
                onClick={() => {
                  setSpecMode('race');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  active === 'race' ? 'bg-stone-900 text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.1]'
                }`}
              >
                63.0× 实录对比
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpecMode('draft');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  active === 'draft' ? 'bg-emerald-700 text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.1]'
                }`}
              >
                AI 反问法写 SPEC
              </button>
            </div>
          );
        }

        if (t >= AM['prob-diff'].start && t < AM['prob-diff'].end && t >= BM['s3-diff-intro'].start) {
          const autoRevealed = pickedBugLine === null && t >= EP06_DIFF_REVEAL_AT;
          return (
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md px-2.5 py-1 shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="text-[11.5px] text-stone-600">点击右侧代码行排查可疑改动…</span>
              <button
                type="button"
                onClick={() => {
                  setPickedBugLine(6);
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className="rounded-full bg-stone-900 px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-stone-800 transition-colors cursor-pointer"
              >
                标出可疑改法
              </button>
              {(pickedBugLine !== null || autoRevealed) && (
                <button
                  type="button"
                  onClick={() => {
                    setPickedBugLine(null);
                    if (t >= BM['s3-diff-reveal'].start) {
                      helpers.seek(BM['s3-diff-scan'].start + 0.2);
                      helpers.pause();
                    }
                    setOverrideTrigger((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-stone-900/[0.05] px-2.5 py-1 text-[11.5px] font-medium text-stone-700 hover:bg-stone-900/[0.1] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  重置排查
                </button>
              )}
            </div>
          );
        }

        if (t >= AM['agents-diff'].start && t < AM['agents-diff'].end) {
          const tab = agentRuleTab === 'auto' ? (t < BM['s4-diff30'].start ? 'agents' : 'diff30') : agentRuleTab;
          return (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF9F6]/92 ring-1 ring-stone-900/[0.09] backdrop-blur-md px-2 py-1 shadow-[0_6px_20px_-6px_rgba(28,25,23,0.16)]">
              <span className="px-1.5 text-[11.5px] text-stone-500">切换视图：</span>
              <button
                type="button"
                onClick={() => {
                  setAgentRuleTab('agents');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  tab === 'agents' ? 'bg-stone-900 text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.1]'
                }`}
              >
                15 行 AGENTS.md
              </button>
              <button
                type="button"
                onClick={() => {
                  setAgentRuleTab('diff30');
                  setOverrideTrigger((n) => n + 1);
                  helpers.pause();
                }}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  tab === 'diff30' ? 'bg-stone-900 text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.1]'
                }`}
              >
                30 秒 Diff 三步法
              </button>
            </div>
          );
        }

        return null;
      }}
      renderStage={(t, _ov, helpers) => (
        <div className="relative h-full w-full">
          <Ep06Act1
            t={t}
            specMode={specMode}
            onResetSpecMode={() => setSpecMode('auto')}
            onSeek={helpers.seek}
          />
          <Ep06Act2 t={t} />
          <Ep06Act3
            t={t}
            pickedBugLine={pickedBugLine}
            onPickBugLine={(lineId) => {
              setPickedBugLine(lineId);
              setOverrideTrigger((n) => n + 1);
            }}
            onClearPickedBugLine={() => setPickedBugLine(null)}
            onSeek={helpers.seek}
            onPause={helpers.pause}
          />
          <Ep06Act4
            t={t}
            agentRuleTab={agentRuleTab}
            onOpenModal={helpers.openModal}
          />
          <Ep06Act5
            t={t}
            onOpenModal={helpers.openModal}
            onNextChapter={onNextChapter}
            onJumpChapter={onJumpChapter}
          />
        </div>
      )}
    />
  );
}
