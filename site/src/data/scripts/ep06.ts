import { BLIND_Q4_METRICS, HARNESS_METRICS, VIBE_SPEC_METRICS } from '../derivedMetrics.ts';
import { compileEpisodeScript } from './engine.ts';

const { B: q4B } = BLIND_Q4_METRICS.bySlot;

export const EP06_SCRIPT = compileEpisodeScript(
  {
    code: 'EP 06',
    slug: '06-build-project',
    title: '本地实战：指挥 Coding Agent 做出真项目',
  },
  [
    {
      id: 'spec-gate',
      label: '01 揭晓差距与 SPEC 切片',
      badge: '实验 01',
      modalTabId: 'race',
      jumpOffset: 0.2,
    },
    {
      id: 'prob-diff',
      label: '02 概率衰减与 Diff 排查',
      badge: '实验 02',
      modalTabId: 'verify',
      jumpOffset: 0.5,
    },
    {
      id: 'agents-diff',
      label: '03 AGENTS.md 与 30s 审查',
      badge: '实验 03',
      modalTabId: 'starter',
      jumpOffset: 0.5,
    },
    {
      id: 'tier-cost',
      label: '04 实战模型路由清单',
      badge: '实验 04',
      modalTabId: 'race',
      jumpOffset: 0.5,
    },
    {
      id: 'starter-finale',
      label: '05 3 选 1 实战与收官',
      badge: '收官实战',
      modalTabId: 'missions',
      jumpOffset: 0.5,
    },
  ],
  [
    // Act 1: spec-gate (0.0 - 46.0s)
    {
      id: 'act1-hook',
      actId: 'spec-gate',
      label: '回到本地终端',
      tag: '实验 01 · 流程对比',
      text: '前面讲完了原理、上下文和 Harness 护栏。这一集回到本地终端，直接对比两种开发流程为什么会差出几十倍消耗。',
      durationSec: 5.5,
    },
    {
      id: 'act1-setup',
      actId: 'spec-gate',
      label: '固定对照组变量',
      tag: '实验 01 · 锁定对照变量',
      text: '题目完全一样：从零做一个支持关键字与标签检索的 Markdown 笔记 CLI（含 --json 需求）；本地执行引擎与模型也完全锁死为纯净 Pi + deepseek-flash。唯一改变的是人的开发流程。',
      durationSec: 5.5,
    },
    {
      id: 'act1-ready',
      actId: 'spec-gate',
      label: 'A 组准备上场',
      tag: '实验 01 · 准备开跑',
      text: 'A 组只靠口头一句话自由发挥、出错后再连续催改 3 轮；B 组先花 3 分钟写半页 SPEC.md 规定技术栈与 node --test。现在先放 A 组上场跑一遍。',
      durationSec: 5.0,
    },
    {
      id: 'act1-vibe',
      actId: 'spec-gate',
      label: 'A 组模糊催改',
      tag: 'A 组 · 模糊催改实录',
      text: `看 A 组：无边界约束也无测试命令，模型自由发挥写出 88KB mdsearch.py 并返工 3 轮，累计跑了 ${VIBE_SPEC_METRICS.vibe.steps} 步、烧掉 ${VIBE_SPEC_METRICS.vibe.totalTokens.toLocaleString()} tokens（$${VIBE_SPEC_METRICS.vibe.totalCostUsd.toFixed(4)}）。`,
      durationSec: 10.0,
    },
    {
      id: 'act1-spec',
      actId: 'spec-gate',
      label: 'B 组 SPEC 规范',
      tag: 'B 组 · 半页 SPEC + 单测',
      text: `再看 B 组：Turn 1 先按半页 SPEC 做出 v0 存档并跑通单测，Turn 2 再增量补上 --json 需求一次全绿，全周期仅用 ${VIBE_SPEC_METRICS.spec.steps} 步、${VIBE_SPEC_METRICS.spec.totalTokens.toLocaleString()} tokens（$${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)}）。`,
      durationSec: 10.0,
    },
    {
      id: 'act1-verdict',
      actId: 'spec-gate',
      label: '账单揭晓与止损',
      tag: '账单揭晓 · 5 轮止损',
      text: `账单揭晓：同引擎同题目，两组差出 ${VIBE_SPEC_METRICS.tokenRatio.toFixed(1)}×（节省 ${VIBE_SPEC_METRICS.savedTokensPct}% Token）。记住 5 轮止损闸门：同一 Bug 绕过 5 轮仍不收敛，立刻 git checkout 回滚重开。`,
      durationSec: 10.0,
    },

    // Act 2: prob-diff (46.0 - 86.0s)
    {
      id: 'act2-pain',
      actId: 'prob-diff',
      label: '为何必须有测试',
      tag: '实验 02 · 为何要测试',
      text: '可是为什么没有确定性测试兜底的模糊改法几乎一定会越改越歪？而且万一测试绿了，人类还要盯什么？',
      durationSec: 4.0,
    },
    {
      id: 'act2-setup',
      actId: 'prob-diff',
      label: '左右双栏实验台',
      tag: '实验 02 · 双栏设置',
      text: '我们分两部分观察：左侧按每步 82% 成功率连乘推演 10 轮后的总可靠率；右侧给你看一段 note-cli 中 search.mjs 的 10 行修改 Diff，先故意不告诉你问题在哪一行。',
      durationSec: 4.0,
    },
    {
      id: 'act2-hook',
      actId: 'prob-diff',
      label: '识别假绿灯陷阱',
      tag: '实验 02 · 识别假绿灯',
      text: '这一轮的重点，是学会辨别“测试变绿却暗藏漏洞”的假绿灯——也就是 Reward Hacking（凑测试绿灯的取巧行为）。下面先看左侧的多轮概率连乘。',
      durationSec: 4.0,
    },
    {
      id: 'act2-decay',
      actId: 'prob-diff',
      label: '多轮概率连乘',
      tag: '推演 · 0.82^N 连乘衰减',
      text: '看左侧进度条：就算每步有 82% 把握写对，连续改 5 轮可靠率也会跌到 37.1%，10 轮只剩 0.82^10 ≈ 13.7%；没有单测把关，小偏差会在多轮回合中迅速叠加。',
      durationSec: 10.0,
    },
    {
      id: 'act2-diff-scan',
      actId: 'prob-diff',
      label: '10 行 Diff 排查',
      tag: '排查 · 10 行 Diff 找错',
      text: '现在看右侧这段 search.mjs 的 10 行 Diff：假设测试已经全部跑绿，但接口语义其实被改坏了——试着点击你觉得可疑的那一行，或等扫描逐行扫完。',
      durationSec: 9.0,
    },
    {
      id: 'act2-diff-reveal',
      actId: 'prob-diff',
      label: '核对隐藏陷阱',
      tag: '揭晓 · 假绿灯陷阱',
      text: '排查揭晓：新增分支在目录不存在（!scanned.ok）时错写成 return { ok: true, files: [] }。静默吞掉 DIR_NOT_FOUND 报错，弱断言单测会亮“假绿灯”（Reward Hacking），扫一遍 Diff 即可拦截。',
      durationSec: 9.0,
    },

    // Act 3: agents-diff (86.0 - 118.0s)
    {
      id: 'act3-pain',
      actId: 'agents-diff',
      label: '固化仓库红线',
      tag: '实验 03 · 仓库级护栏',
      text: '每轮都靠人眼盯 10 行 Diff 太累了——怎么在动工前就把项目红线写死进仓库，让 Agent 每次动手先自动遵守？',
      durationSec: 8.0,
    },
    {
      id: 'act3-agents',
      actId: 'agents-diff',
      label: '15 行 AGENTS.md',
      tag: '15 行 AGENTS.md',
      text: '仓库根目录放一份 15–30 行的 AGENTS.md，只写纯 ESM、--json 输出契约与 node --test 等可执行铁律；实测记录 Turn 2 第 #25 步读入后一次跑绿全部单测。',
      durationSec: 12.0,
    },
    {
      id: 'act3-diff30',
      actId: 'agents-diff',
      label: '30 秒 Diff 三步法',
      tag: '30 秒 Diff 三步法',
      text: '有了 AGENTS.md 兜底，人类每次只需 30 秒按三步过一遍 Diff：① 先查 package.json 防幻觉包；② 再查 test 文件防削弱断言假绿灯；③ 最后精读错误分支与返回值等核心边界行。',
      durationSec: 12.0,
    },

    // Act 4: tier-cost (118.0 - 146.0s)
    {
      id: 'act4-pain',
      actId: 'tier-cost',
      label: '模型档位路由',
      tag: '实验 04 · 模型路由',
      text: '流程和护栏都齐备了，具体做项目时每个任务到底该派哪个模型档位上场？是不是越贵的模型越稳？',
      durationSec: 8.0,
    },
    {
      id: 'act4-route',
      actId: 'tier-cost',
      label: 'Pro vs Flash 对照',
      tag: '路由 · Pro vs 主力 Flash',
      text: `反模式是所有任务无脑硬堆 Pro + High Reasoning，单次 $0.011～$0.018，EP 03 盲测里 Slot B Pro(low) 耗时 ${q4B.totalSecStr}s 仍答错；推荐日常 90% 编码交给主力 Flash 配 SPEC 与单测（实测 $${HARNESS_METRICS.opencode.totalCostUsd.toFixed(4)}～$${VIBE_SPEC_METRICS.spec.totalCostUsd.toFixed(4)}），高价 Pro 只留给复杂架构与疑难排障。`,
      durationSec: 20.0,
    },

    // Act 5: starter-finale (146.0 - 170.0s)
    {
      id: 'act5-start',
      actId: 'starter-finale',
      label: '终端实战启程',
      tag: '收官 · 终端实战启程',
      text: '从 EP 01 到 EP 06，原理、实验对照和工程护栏都讲完了。现在轮到你在本地终端亲手做一个小项目。',
      durationSec: 7.0,
    },
    {
      id: 'act5-missions',
      actId: 'starter-finale',
      label: '3 选 1 实战与进 EP 07',
      tag: '3 选 1 实战 → EP 07',
      text: '打开 Windows Terminal，用 Node.js 22+ 与 Git 从 3 个真实项目里任选 1 个，用半页 SPEC 和 15 行 AGENTS.md 跑通闭环；完成后可以去 EP 07 看多模态 Eval 和确定性 Workflow。',
      durationSec: 17.0,
    },
  ],
);
