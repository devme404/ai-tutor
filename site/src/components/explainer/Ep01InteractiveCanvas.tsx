import {
  LazyCostSimulator,
  LazyEcosystemRadar,
  LazyTraceViewer,
  LazyWeekendMapStage,
} from '../lazyLabs.tsx';
import { EP01_SCRIPT } from '../../data/scripts/ep01.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  EP01_SCENES,
  Ep01Act1,
  Ep01Act2,
  Ep01Act3,
  Ep01Act4,
} from './Ep01Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasCheckpoint,
  type CanvasModalTab,
  type CanvasStageLabCta,
} from './InteractiveCanvasShell.tsx';

export const EP01_DURATION = EP01_SCRIPT.duration;

const EP01_CHECKPOINTS: CanvasCheckpoint[] = [
  {
    id: 'ep01-who-ran-cmd',
    at: EP01_SCENES.S1C_START,
    eyebrow: '停顿猜一猜 · 看懂最核心的分工',
    question: '刚才的大模型明明运行在遥远的云端机房，真正在这台电脑里跑 `npm test`、改 `search.mjs` 的到底是谁？',
    options: [
      {
        id: 'A',
        label: 'A. 云端模型直接连进了我电脑的终端',
        feedback: '模型本身只能“文字进、文字出”，既没有手脚，也绝不应该直接穿透网络碰你的本地硬盘。',
      },
      {
        id: 'B',
        label: 'B. 模型只负责想并写出操作指令，真正动手执行的是本地宿主程序 Harness',
        isExpected: true,
        feedback: '判断准确。Claude Code、Codex CLI、OpenCode、Pi 本质上都是本地 Harness，负责执行命令、读写文件并守住权限边界。',
      },
      {
        id: 'C',
        label: 'C. 编译器发现测试失败后自己把代码修好了',
        feedback: '编译器只负责报错，真正把报错塞回桌面、再把补丁写回硬盘的是外层的本地 Harness 程序。',
      },
    ],
  },
];

const EP01_MODAL_TABS: CanvasModalTab[] = [
  { id: 'opencode', label: 'note-cli 修 Bug 实录轨迹' },
  { id: 'ecosystem', label: '主流模型与 3 大工具快照' },
  { id: 'cost', label: '多轮 API 账单模拟器' },
  { id: 'map', label: '7 集完整学习地图' },
];

export interface Ep01InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onJumpChapter: (slug: string) => void;
  onOpenHandbook: () => void;
  onCloseModal?: () => void;
}

export function Ep01InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onJumpChapter,
  onOpenHandbook,
  onCloseModal,
}: Ep01InteractiveCanvasProps) {
  const stageLabCta = (t: number): CanvasStageLabCta | null => {
    if (t >= EP01_SCENES.S1B_START && t < EP01_SCENES.S1C_END) {
      return { label: '点开 note-cli 修 Bug 完整实录轨迹 →', tabId: 'opencode' };
    }
    if (t >= EP01_SCENES.S2A_START && t < EP01_SCENES.S3D_END) {
      return { label: '打开主流模型与 3 大工具快照表 →', tabId: 'ecosystem' };
    }
    return null;
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 01"
      chapterTitle="体验与全景：今天的 AI 发展到哪了？"
      chapterSlug="01-landscape"
      duration={EP01_DURATION}
      acts={EP01_SCRIPT.acts}
      beats={EP01_SCRIPT.beats}
      checkpoints={EP01_CHECKPOINTS}
      welcomeOverlay={{
        title: 'EP 01 · 体验与全景：今天的 AI 发展到哪了？',
        subtitle:
          '面向入门学习者的定制实战课，不需要提前背语法或装复杂环境；遇到终端、Git、代码概念都会用大白话随用随讲。约 10 分钟、12 个分段画面，先建立 AI 全景直觉。',
        bullets: [
          'EP 01–05 与 EP 07 全程网页看动画 + 点实验，零安装',
          '仅 EP 06 手把手开本地终端，穿插真实 note-cli 录屏与实测数据',
          '最后梳理 4 个常见现象，自然过渡到 EP 02 原理课',
        ],
        ctaLabel: '开始 EP 01 →',
      }}
      stageLabCta={stageLabCta}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={EP01_SCRIPT.getCaption}
      modalTitle="EP 01 · 实录轨迹、生态全景与学习地图"
      modalSubtitle="点击顶部标签查看 note-cli 实录轨迹、主流模型/3 大工具快照与 7 集路线图"
      modalTabs={EP01_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 02：LLM 原理 →"
      onOpenHandbook={onOpenHandbook}
      onCloseModal={onCloseModal}
      onModalTabOpen={(tabId) => {
        if (tabId === 'opencode') {
          markLabExplored('agent-loop');
        } else if (tabId === 'ecosystem') {
          markLabExplored('ai-ecosystem');
        } else if (tabId === 'cost') {
          markLabExplored('snowball-bill');
        }
      }}
      renderModalTab={(tabId, closeModal) => {
        if (tabId === 'opencode') {
          return <LazyTraceViewer preset="harness" initialDocIdx={0} initialVisibleSteps={12} />;
        }
        if (tabId === 'ecosystem') {
          return <LazyEcosystemRadar />;
        }
        if (tabId === 'cost') {
          return <LazyCostSimulator defaultCacheEnabled={true} autoStartPlay={true} />;
        }
        return (
          <LazyWeekendMapStage
            onJumpChapter={(slug) => {
              closeModal();
              onJumpChapter(slug);
            }}
          />
        );
      }}
      renderStage={(t, ov, helpers) => (
        <div className="relative h-full w-full">
          <Ep01Act1 t={t} onSeek={helpers.seek} />
          <Ep01Act2 t={t} onSeek={helpers.seek} />
          <Ep01Act3 t={t} onSeek={helpers.seek} />
          <Ep01Act4
            t={t}
            onJumpChapter={onJumpChapter}
            onMarkChapterRead={onMarkChapterRead}
            onNextChapter={onNextChapter}
          />
          <span className="hidden" data-ov={ov.toFixed(2)} />
        </div>
      )}
    />
  );
}
