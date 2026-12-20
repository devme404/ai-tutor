import { BLIND_Q4_METRICS } from '../derivedMetrics.ts';
import { compileEpisodeScript } from './engine.ts';

const { A: q4A, B: q4B, C: q4C } = BLIND_Q4_METRICS.bySlot;

export const EP05_SCRIPT = compileEpisodeScript(
  {
    code: 'EP 03',
    slug: '03-models-eval',
    title: '选型与评测：怎么判断新模型真强假强？',
  },
  [
    {
      id: 'eval-dims',
      label: '01 评价模型的 5 个维度',
      badge: '防营销',
      modalTabId: 'ecosystem',
      jumpOffset: 0.2,
    },
    {
      id: 'effort-blind',
      label: '02 真实盲测与思考税',
      badge: '实录实验',
      modalTabId: 'blind',
      jumpOffset: 0.5,
    },
    {
      id: 'routing-bridge',
      label: '03 路由清单 → note-cli 实战',
      badge: '实用指南',
      modalTabId: 'effort',
      jumpOffset: 0.5,
    },
  ],
  [
    // Act 1: eval-dims (6 beats -> Scene 1A Benchmarks & Arena, Scene 1B Context, Cost & Sycophancy)
    {
      id: 'act3b-intro',
      actId: 'eval-dims',
      label: '选型指南 · 为什么榜首不能全信',
      tag: 'Scene 1A · 社区 5 维评测法',
      durationSec: 13.0,
      text: '新模型几乎每周都在发排行榜海报。想不被宣传带偏，不用去读论文，拿这 5 个工程维度过一遍就行，先看最容易有水分的前两个。',
    },
    {
      id: 'act3b-bench',
      actId: 'eval-dims',
      label: '维度 1 · 公开跑分 Benchmark',
      tag: 'Scene 1A · 维度 1：公开跑分',
      durationSec: 17.0,
      text: '第 1 维看公开跑分（如 SWE-bench / LiveCodeBench）。它可以帮你筛掉明显弱的模型，但有两个问题：一是可能存在数据污染和针对性刷题，二是头部前几名只差 1%～2%，平时写代码几乎感觉不出差别。',
    },
    {
      id: 'act3b-arena',
      actId: 'eval-dims',
      label: '维度 2 · 匿名盲测 Arena 滤镜',
      tag: 'Scene 1A · 维度 2：盲测排版偏差',
      durationSec: 16.0,
      text: '第 2 维看 Arena 盲测对战榜。很多人觉得真人投票最公平，但它有明显的排版偏差：投票者很容易偏爱篇幅长、格式整齐、语气客气的回答，哪怕里面算错了关键步骤。',
    },
    {
      id: 'act3b-ctx',
      actId: 'eval-dims',
      label: '维度 3 · 有效上下文（装得下≠看得准）',
      tag: 'Scene 1B · 维度 3：有效上下文',
      durationSec: 15.0,
      text: '后 3 个维度更贴近实际使用。第 3 维是有效上下文：按 EP 02 讲的注意力 100% 限制，标称 1M 窗口只说明装得下，不代表塞满几十个文件后跨文件推理还准确。',
    },
    {
      id: 'act3b-cost',
      actId: 'eval-dims',
      label: '维度 4 · 速度与真实总成本',
      tag: 'Scene 1B · 维度 4：真实账单',
      durationSec: 16.0,
      text: '第 4 维看速度和真实总费用。别只看便宜的输入单价，真正影响体感和账单的是三项：首字延迟 TTFT、贵 3～5 倍的输出与思考 Token 单价，以及前缀缓存的折扣力度。',
    },
    {
      id: 'act3b-syc',
      actId: 'eval-dims',
      label: '维度 5 · 性格与抗迎合 Sycophancy',
      tag: 'Scene 1B · 维度 5：抗迎合',
      durationSec: 18.0,
      text: '第 5 维是指令遵循和抗迎合（Sycophancy）。当你故意给出一条错误前提时，有的模型会顺着附和说“你说得对”，靠谱的工程模型会直接指出问题。下面进盲测台实际验一下。',
    },

    // Act 2: effort-blind (42.0 -> 102.0s)
    {
      id: 'act4-pain',
      actId: 'effort-blind',
      label: '盲测 · 输出端的隐藏思考暗账',
      tag: '盲测 · 后台思考暗账',
      text: '除了表面排版偏差，输出端还有一笔很多新手看不见的账：模型答题前在后台写的“隐藏思考草稿”。',
      durationSec: 5.0,
    },
    {
      id: 'act4-setup',
      actId: 'effort-blind',
      label: '盲测 · 公平盲测台面搭建',
      tag: '盲测 · 公平对比',
      text: '我们搭一场零剧透盲测：同一道代码事件循环考题，匿名给出 A / B / C 三个候选，先把型号、思考草稿与价签全锁死。',
      durationSec: 4.5,
    },
    {
      id: 'act4-hook',
      actId: 'effort-blind',
      label: '盲测 · 猜谁对谁最省',
      tag: '盲测 · 悬念看点',
      text: '待会先只看输出字数和答案顺序猜谁对又最省，再揭晓型号和账单，最后看把 max_tokens 限制在 350 会出什么问题。',
      durationSec: 4.5,
    },
    {
      id: 'act4-blind',
      actId: 'effort-blind',
      label: '盲测 · 匿名候选作答',
      tag: '匿名盲测 · 型号锁定中',
      text: `匿名盲测进行中：候选 A 输出 ${q4A.charCount.toLocaleString()} 字（结尾 6→3:Y），候选 B 仅 ${q4B.charCount} 字（结尾 3:Y→6），候选 C ${q4C.charCount} 字——猜谁答对且最省？`,
      durationSec: 14.0,
    },
    {
      id: 'act4-reveal',
      actId: 'effort-blind',
      label: '盲测 · 揭晓型号与账单',
      tag: '盲测揭晓 · 1→2→4→5→6→3:Y',
      text: `结果揭晓：Slot A Flash(low) 答对最快最省（$${q4A.costUsd.toFixed(4)} / ${q4A.totalSecStr}s）；Slot B Pro 仅 ${q4B.charCount} 字却答错且最慢（$${q4B.costUsd.toFixed(4)} / ${q4B.totalSecStr}s）；Slot C high 烧 ${q4C.reasoningTokens.toLocaleString()} 思考 Token（$${q4C.costUsd.toFixed(4)} / ${q4C.totalSecStr}s）。`,
      durationSec: 14.0,
    },
    {
      id: 'act4-trunc',
      actId: 'effort-blind',
      label: '配额 · max_tokens = 350',
      tag: '配额收紧 · max_tokens = 350',
      text: '既然隐藏思考草稿也要吃输出配额，现在把 max_tokens 卡死在 350 并开启 High Reasoning，看额度怎么被瞬间吃光…',
      durationSec: 9.0,
    },
    {
      id: 'act4-finale',
      actId: 'effort-blind',
      label: '配额 · 正文完全为空',
      tag: '额度耗尽 · 正文为空',
      text: '隐藏思考先吃满 348 / 350 额度触发 finish_reason: "length"，可见正文 content: "" 完全为空。不要把 max_tokens 设得过小。',
      durationSec: 9.0,
    },

    // Act 3: routing-bridge (102.0 -> 136.0s)
    {
      id: 'act5-intuition',
      actId: 'routing-bridge',
      label: '两句云端物理直觉（不啃硬件公式）',
      tag: '云端直觉 · 仅记两句',
      durationSec: 11.0,
      text: '日常用云端 API 不用算显卡显存，记住两句直觉就够了：云端会暂存你前缀算好的中间笔记（KV Cache），所以 EP 04 前缀缓存能打折；开源主力多用稀疏 MoE 每次只唤醒局部专家，所以又快又便宜（本地部署详见 EP 07 拓展专题）。',
    },
    {
      id: 'act5-routing',
      actId: 'routing-bridge',
      label: '日常模型路由表',
      tag: '实战路由 · 90% / 10%',
      durationSec: 12.0,
      text: '日常干活就按这张路由表走：90% 的常规编码、检索与单测用主力快模型 + 清晰规范；只有 10% 的复杂架构、诡异并发和长程推理，才切到旗舰推理档。',
    },
    {
      id: 'act5-note-cli',
      actId: 'routing-bridge',
      label: '正式开启 note-cli 贯穿实战主线',
      tag: '主线起航 → EP 04–06',
      durationSec: 11.0,
      text: '原理和选型都讲完了。接下来 EP 04 到 EP 06，我们全程围绕同一个小项目 note-cli，实际走一遍上下文优化、Agent 护栏和本地项目交付。',
    },
  ],
);
