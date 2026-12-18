import { useEffect, useState } from 'react';
import { markLabExplored } from '../../lib/progress.ts';
import { ApiMetricsComparator } from '../ApiMetricsComparator.tsx';
import { CostSimulator } from '../CostSimulator.tsx';
import {
  Act1StatelessCanvas,
  Act2NoiseCanvas,
  Act3PrefixCacheCanvas,
  Act4SummaryCanvas,
} from './Ep02Acts.tsx';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasBeat,
  type CanvasCaption,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { clamp } from './motion.ts';

export const EP02_CANVAS_DURATION = 156.0;

const EP02_ACTS: CanvasAct[] = [
  {
    id: 'resend',
    label: '01 多轮重发账本',
    badge: '实验 01',
    start: 0,
    end: 42.0,
    jumpTime: 0.2,
    modalTabId: 'cost',
  },
  {
    id: 'noise',
    label: '02 噪声与思考膨胀',
    badge: '实验 02',
    start: 42.0,
    end: 88.0,
    jumpTime: 42.5,
    modalTabId: 'noise',
  },
  {
    id: 'cache',
    label: '03 前缀缓存与崩塌',
    badge: '实验 03',
    start: 88.0,
    end: 140.0,
    jumpTime: 88.5,
    modalTabId: 'cache',
  },
  {
    id: 'summary',
    label: '04 小结与下集预告',
    badge: '小结',
    start: 140.0,
    end: 156.0,
    jumpTime: 140.5,
    modalTabId: 'quiz',
  },
];

const EP02_BEATS: CanvasBeat[] = [
  { t: 0, label: '01 承接 EP 01' },
  { t: 4.5, label: '01 设定实验' },
  { t: 9.0, label: '01 观察目标' },
  { t: 12.0, label: 'Turn 1 起步' },
  { t: 17.5, label: 'Turn 2 重发' },
  { t: 22.5, label: 'Turn 3 公式出现' },
  { t: 28.0, label: 'Turn 5 滚雪球' },
  { t: 34.5, label: 'Turn 10 账单揭晓' },
  { t: 42.0, label: '02 提出疑问' },
  { t: 47.0, label: '02 控制变量' },
  { t: 51.5, label: '02 观察指标' },
  { t: 56.0, label: 'Clean 组运行' },
  { t: 62.5, label: 'Clean 组揭晓' },
  { t: 68.5, label: 'Noisy 组排雷' },
  { t: 76.0, label: 'Noisy 组揭晓' },
  { t: 88.0, label: '03 实验目的' },
  { t: 93.0, label: '03 方案对照' },
  { t: 97.5, label: '03 扫描规则' },
  { t: 102.0, label: '方案 B 扫描中' },
  { t: 108.5, label: '方案 B 命中' },
  { t: 113.5, label: '方案 A 第 1 行变' },
  { t: 119.5, label: '方案 A 失效' },
  { t: 124.0, label: '20 轮推演设定' },
  { t: 129.0, label: '20 轮曲线绘制' },
  { t: 134.5, label: '20 轮账单揭晓' },
  { t: 140.0, label: '04 小结与预告' },
];

const EP02_MODAL_TABS: CanvasModalTab[] = [
  { id: 'cost', label: '多轮账单模拟器' },
  { id: 'noise', label: 'Clean/Noisy 完整原文' },
  { id: 'cache', label: 'Cache 原始对照' },
];

function getInitialTime(initialLabTabId?: string, initialTimeSec = 0): number {
  if (initialLabTabId === 'noise') return 56.5;
  if (initialLabTabId === 'cache') return 102.5;
  if (initialLabTabId === 'cost') return 12.5;
  return clamp(initialTimeSec, 0, EP02_CANVAS_DURATION);
}

function resolveEp02TimelineState(
  t: number,
  manualTurn: number | null,
  manualNoise: 'clean' | 'noisy' | null,
  manualScheme: 'B' | 'A' | null,
  manual20Mode: 'stable' | 'once' | 'dynamic' | null,
) {
  const autoTurn = t < 17.5 ? 1 : t < 22.5 ? 2 : t < 28.0 ? 3 : t < 34.5 ? 5 : 10;
  const activeTurn = manualTurn ?? autoTurn;
  const activeNoiseGroup = manualNoise ?? (t >= 68.5 ? 'noisy' : 'clean');
  const activeScheme = manualScheme ?? (t >= 113.5 ? 'A' : 'B');
  const active20Mode =
    manual20Mode ?? (t < 129.0 ? 'stable' : t < 134.5 ? 'once' : 'dynamic');
  return { activeTurn, activeNoiseGroup, activeScheme, active20Mode };
}

export interface Ep02InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug?: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
}

export function Ep02InteractiveCanvas({
  initialTimeSec = 0,
  initialPaused = false,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep02InteractiveCanvasProps) {
  const [manualTurn, setManualTurn] = useState<number | null>(null);
  const [tier, setTier] = useState<'flash' | 'frontier'>('flash');
  const [manualNoise, setManualNoise] = useState<'clean' | 'noisy' | null>(null);
  const [manualScheme, setManualScheme] = useState<'B' | 'A' | null>(null);
  const [manual20Mode, setManual20Mode] = useState<'stable' | 'once' | 'dynamic' | null>(null);
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    manualTurn !== null ||
    manualNoise !== null ||
    manualScheme !== null ||
    manual20Mode !== null;

  const clearOverrides = () => {
    setManualTurn(null);
    setManualNoise(null);
    setManualScheme(null);
    setManual20Mode(null);
  };

  useEffect(() => {
    clearOverrides();
  }, [initialTimeSec, initialPaused, initialLabTabId]);

  const resolvedInitialTime = getInitialTime(initialLabTabId, initialTimeSec);

  const getCaptionEp02 = (t: number): CanvasCaption => {
    const { activeTurn, activeNoiseGroup, activeScheme, active20Mode } = resolveEp02TimelineState(
      t,
      manualTurn,
      manualNoise,
      manualScheme,
      manual20Mode,
    );

    // Act 1: 0 - 42.0s
    if (t < 42.0) {
      if (manualTurn === null) {
        if (t < 4.5) {
          return {
            main: '上集我们看到 while 循环每轮都会把 messages[] 发给云端，因为 HTTP 接口本身没有记忆，回完就忘。',
            tag: '实验 01 · 第 1 步',
          };
        }
        if (t < 9.0) {
          return {
            main: '先搭个常见编程场景：首轮系统提示和背景资料占 5,000t，之后每轮写代码、贴测试结果平均新增 1,500t，连聊 10 轮。',
            tag: '实验 01 · 第 2 步',
          };
        }
        if (t < 12.0) {
          return {
            main: '我们不急着背公式，先一轮一轮亲眼看看：从第 1 轮到第 10 轮，累计到底重发了多少字。',
            tag: '实验 01 · 第 3 步',
          };
        }
      }

      const reqIn = 5000 + (activeTurn - 1) * 1500;
      const cum = activeTurn * 5000 + ((activeTurn * (activeTurn - 1)) / 2) * 1500;

      if (activeTurn === 1) {
        return {
          main: '第 1 轮刚开始，还没有历史包袱，只需要把初始的 5,000 tokens 发出去。',
          tag: 'Turn 1 / 10',
        };
      }
      if (activeTurn === 2) {
        return {
          main: '到第 2 轮，你只新问了 1,500 tokens，但为了接上话，第 1 轮的 5,000 tokens 得重发一遍，单次变成 6,500。',
          tag: 'Turn 2 / 10',
        };
      }
      if (activeTurn === 3) {
        return {
          main: '第 3 轮发了 8,000 tokens，前三轮累计 19.5k——每轮多一层台阶，合起来就是右上角的等差求和公式。',
          tag: 'Turn 3 / 10',
        };
      }
      if (activeTurn < 10) {
        return {
          main: `聊到第 ${activeTurn} 轮，真正的新输入还是 1,500t，可前面 ${(reqIn - 1500).toLocaleString()}t 全是历史重发，累计已达 ${(cum / 1000).toFixed(1)}k。`,
          tag: `Turn ${activeTurn} / 10`,
        };
      }
      return {
        main: '连聊 10 轮，累计发送 117.5k 输入，而且模型输出和思考草稿的单价是输入的 4 倍以上——雪球就是这么滚起来的。',
        tag: 'Turn 10 / 10',
      };
    }

    // Act 2: 42.0 - 88.0s
    if (t < 88.0) {
      if (manualNoise === null) {
        if (t < 47.0) {
          return {
            main: '承接上一幕：重发只是让字数按等差级数变多，更要命的是，如果历史里混进了上百行报错和无关警告呢？',
            tag: '实验 02 · 第 1 步',
          };
        }
        if (t < 51.5) {
          return {
            main: '用同一道真实修 Bug 题和同一款 deepseek-flash 对照：Clean 组只给核心文件，Noisy 组塞进 90 条 npm 警告和 3 轮失败历史。',
            tag: '实验 02 · 第 2 步',
          };
        }
        if (t < 56.0) {
          return {
            main: '待会儿两组都会修好同一个 Bug，但我们重点盯着它们在给出答案前，各自花了多少“隐形思考 Token”才绕出来。',
            tag: '实验 02 · 第 3 步',
          };
        }
      }

      if (activeNoiseGroup === 'clean') {
        if (manualNoise === null && t < 62.5) {
          return {
            main: '先看 Clean 组：只送入 2 个核心文件和 3 行报错，一共 443 tokens，模型正在思考并定位问题…',
            tag: 'Clean 组 · 运行中',
          };
        }
        return {
          main: '干净输入下，模型只用了 179 个思考 Token、3.27 秒，就一眼看穿大小写不匹配，直接给出 3 行精准 Diff。',
          tag: 'Clean 组 · 179t 思考',
        };
      }

      if (manualNoise === null && t < 76.0) {
        return {
          main: '换成 Noisy 组，输入猛增到 8,398 tokens——注意看模型在给答案前，正被迫一条一条排雷你贴进去的无关警告…',
          tag: 'Noisy 组 · 逐条排雷',
        };
      }
      if (manualNoise === null && t >= 82.0) {
        return {
          main: '好，把噪音清理干净了——可前面的规范文档依然每轮都在重发，难道每次都要花冤枉钱重算吗？',
          tag: '桥接 · 前缀缓存',
        };
      }
      return {
        main: '结果揭晓：思考 Token 从 179 飙到 1,280（暴涨 7.1 倍），因为注意力总量恒为 100%，噪声把有效线索权重挤薄了。',
        tag: 'Noisy 组 · 思考 ×7.1',
      };
    }

    // Act 3: 88.0 - 140.0s
    if (t < 140.0) {
      if (manualScheme === null && manual20Mode === null) {
        if (t < 93.0) {
          return {
            main: '把无关日志清掉后，长参考文档和系统规则还在每轮重发；实验 3 验证云端能不能记住算过的静态内容（Prompt Cache）。',
            tag: '实验 03 · 第 1 步',
          };
        }
        if (t < 97.5) {
          return {
            main: '同一份长文档连问两次，只改“动态时间戳放哪”：方案 B 把静态文档锁最前、问题放末尾；方案 A 把时间戳塞到第 1 行。',
            tag: '实验 03 · 第 2 步',
          };
        }
        if (t < 102.0) {
          return {
            main: '记住一条规则：服务端会从第 1 个字符起，按 64-token 块往后比对。先跑方案 B，看看从头对齐会发生什么。',
            tag: '实验 03 · 第 3 步',
          };
        }
      }

      if (manual20Mode === null && (manualScheme !== null || t < 124.0)) {
        if (activeScheme === 'B') {
          if (manualScheme === null && t < 108.5) {
            return {
              main: 'Run 2 来了：第 1 行静态版本号和 Run 1 一模一样，服务端正按 64-token 块从左到右逐块核对整份长文档…',
              tag: '方案 B · 逐块扫描',
            };
          }
          return {
            main: '一字不差！前面 8,960 tokens 全部命中缓存按 1 折计费，只有末尾 193 tokens 的新问题按原价算，这轮只花了 $0.000367。',
            tag: '97.9% 命中 · $0.000367',
          };
        }

        if (manualScheme === null && t < 119.5) {
          return {
            main: '现在只改一个变量——方案 A 把动态时间戳放到系统提示第 1 行，观察服务端从第 1 块开始核对会发生什么…',
            tag: '方案 A · 第 1 行核对',
          };
        }
        return {
          main: '才在第 1 块就对不上，后面一字未改的 9,168 tokens 缓存瞬间全废、全部原价重算，单次开销直接贵出 7.05 倍！',
          tag: '0.0% 命中 · 贵 7.05×',
        };
      }

      if (manual20Mode !== null) {
        if (active20Mode === 'stable') {
          return {
            main: '全程静态前置：连续 19 轮都能复用前面算过的缓存，只有每轮末尾新添的 700 tokens 按原价计费。',
            tag: '20 轮对照 · 全程静态不变',
          };
        }
        if (active20Mode === 'once') {
          return {
            main: '仅第 5 轮改一次前缀：虽然第 5 轮失效重算了一次，但第 6 轮起新前缀重新写入缓存，后面 15 轮照样打 1 折。',
            tag: '20 轮对照 · 仅第 5 轮改一次',
          };
        }
        return {
          main: '第 5 轮起每轮重排开头：后续 16 轮缓存连续 0% 命中、轮轮原价重算，20 轮累计账单多花 2.8 倍！',
          tag: '20 轮对照 · 贵 2.8×',
        };
      }

      if (t < 129.0) {
        return {
          main: '刚才只对比了两次调用；如果一轮一轮连续聊 20 轮，第 5 轮改一次 vs 每轮开头都在变，累计账单会怎么分叉？',
          tag: '20 轮对照 · 设定',
        };
      }
      if (t < 134.5) {
        return {
          main: '看第 5 轮的分叉点：只改一次的话，第 6 轮还能重新建立缓存；但要是每轮开头都在变，就会从第 5 轮起轮轮失效…',
          tag: '20 轮推演 · 绘制中',
        };
      }
      return {
        main: '跑到第 20 轮答案揭晓：连续 16 轮 0% 命中，累计账单比全程稳定前置多花 2.8 倍——前缀顺序就是真金白银。',
        tag: '20 轮推演 · 贵 2.8×',
      };
    }

    // Act 4: 140.0 - 156.0s
    if (t < 147.0) {
      return {
        main: '总结 EP 02 的三条工程准则：看懂无状态重发账本、清理无关日志防思考膨胀、把静态前缀锁在最前面保住缓存。',
        tag: 'EP 02 · 三条准则',
      };
    }
    return {
      main: '写代码时总不能全靠人手删日志、排顺序——下一集 EP 03，看本地 Harness 如何用几十行代码自动拦住冗余输出！',
      tag: '下集预告 · EP 03',
    };
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 02"
      chapterTitle="上下文：重发、噪声与前缀缓存"
      chapterSlug="02-context-cache"
      duration={EP02_CANVAS_DURATION}
      acts={EP02_ACTS}
      beats={EP02_BEATS}
      initialTimeSec={resolvedInitialTime}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      fullBleedStage={true}
      getCaption={getCaptionEp02}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 02 · 原始实录数据、参数模拟器与自测"
      modalSubtitle="画布中所有数值均源自以下真实记录 JSON 与无状态等差计费模型"
      modalTabs={EP02_MODAL_TABS}
      onMarkChapterRead={() => onMarkChapterRead('02-context-cache')}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 03 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'cost') {
          markLabExplored('snowball-bill');
          return <CostSimulator initialBreakPrefixTurn5={true} initialPresetId="agent" />;
        }
        if (tabId === 'noise') {
          markLabExplored('attention-cache');
          return <ApiMetricsComparator mode="noise" />;
        }
        markLabExplored('attention-cache');
        return <ApiMetricsComparator mode="cache" />;
      }}
      renderStage={(t, overrideProg, helpers) => {
        const { activeTurn, activeNoiseGroup, activeScheme, active20Mode } =
          resolveEp02TimelineState(t, manualTurn, manualNoise, manualScheme, manual20Mode);

        return (
          <>
            <Act1StatelessCanvas
              t={t}
              activeTurn={activeTurn}
              tier={tier}
              manualTurn={manualTurn}
              overrideProg={overrideProg}
              onChangeTurn={(nextTurn) => {
                markLabExplored('snowball-bill');
                helpers.pause();
                setManualTurn(clamp(nextTurn, 1, 10));
                setOverrideTrigger((n) => n + 1);
              }}
              onChangeTier={(nextTier) => {
                markLabExplored('snowball-bill');
                setTier(nextTier);
              }}
            />

            <Act2NoiseCanvas
              t={t}
              group={activeNoiseGroup}
              manualNoise={manualNoise}
              overrideProg={overrideProg}
              onSelectGroup={(g) => {
                markLabExplored('attention-cache');
                helpers.pause();
                setManualNoise(g);
                setOverrideTrigger((n) => n + 1);
              }}
              onOpenRaw={() => helpers.openModal('noise')}
            />

            <Act3PrefixCacheCanvas
              t={t}
              scheme={activeScheme}
              manualScheme={manualScheme}
              simMode={active20Mode}
              manual20Mode={manual20Mode}
              overrideProg={overrideProg}
              onSelectScheme={(s) => {
                markLabExplored('attention-cache');
                helpers.pause();
                setManualScheme(s);
                setOverrideTrigger((n) => n + 1);
              }}
              onSelectSimMode={(m) => {
                markLabExplored('attention-cache');
                helpers.pause();
                setManual20Mode(m);
                setOverrideTrigger((n) => n + 1);
              }}
            />

            <Act4SummaryCanvas
              t={t}
              onOpenQuiz={() => helpers.openModal('quiz')}
              onReplay={() => {
                clearOverrides();
                helpers.seek(0);
                helpers.play();
              }}
              onNext={() => {
                onMarkChapterRead('02-context-cache');
                onNextChapter();
              }}
            />
          </>
        );
      }}
    />
  );
}
