import {
  CACHE_HIT_METRICS,
  CONTEXT_NOISE_METRICS,
  HARNESS_METRICS,
  MINI_AGENT_METRICS,
  WEB_SEARCH_METRICS,
} from './derivedMetrics.ts';
import {
  EP01_SCRIPT,
  EP02_PRINCIPLES_SCRIPT,
  EP02_SCRIPT,
  EP03_SCRIPT,
  EP04_SCRIPT,
  EP05_SCRIPT,
  EP06_SCRIPT,
} from './scripts/index.ts';

export interface EpisodeChapterMeta {
  id: string;
  start: number;
  end: number;
  label: string;
  labId: string;
  summary: string;
  bullets: string[];
}

export interface EpisodeQuizItem {
  id: string;
  question: string;
  options: string[];
  correctIdx: number;
  explanation: string;
}

export interface EpisodeCatalogItem {
  code: string;
  slug: string;
  group: '阶段一 · 全貌、原理与选型' | '阶段二 · 机制与工具生态' | '阶段三 · 动手实战与进阶';
  day: string;
  title: string;
  shortTitle: string;
  tagline: string;
  duration: string;
  mode: '网页' | '本地终端';
  chapters: EpisodeChapterMeta[];
  quiz: EpisodeQuizItem[];
}

export const EPISODES: EpisodeCatalogItem[] = [
  {
    code: 'EP 01',
    slug: '01-landscape',
    group: '阶段一 · 全貌、原理与选型',
    day: '全景',
    title: 'EP 01：体验与全景 · 今天的 AI 发展到哪了？',
    shortTitle: '体验与全景：今天的 AI 发展到哪了？',
    tagline:
      '12 幕单焦距动画（32 拍）：顾问 vs 数字员工、三元总公式、闭源与开源权重蛋糕比喻、订阅 vs API、主流 3 大工具形态与 30 秒选型清单。',
    duration: '9 min',
    mode: '网页',
    chapters: [
      {
        id: 'ai-shift',
        start: EP01_SCRIPT.actMap['ai-shift'].start,
        end: EP01_SCRIPT.actMap['ai-shift'].end,
        label: '01 从陪聊到替你干活',
        labId: 'opencode',
        summary:
          '对比网页聊天“人肉搬运”与 OpenCode 自主修复 `note-cli` 跨文件 Bug 实录，立住 `大脑（LLM）+ 工作台（Context）+ 手脚（Harness）` 总模型。',
        bullets: [
          '核心分工：`Agent = 云端大语言模型（只吐文字） + 本地 Harness（执行命令、读写文件、护栏）`。',
        ],
      },
      {
        id: 'models-landscape',
        start: EP01_SCRIPT.actMap['models-landscape'].start,
        end: EP01_SCRIPT.actMap['models-landscape'].end,
        label: '02 认识大模型阵营与付费',
        labId: 'ecosystem',
        summary:
          '用“两大阵营（闭源 API / 开源权重）× 两种档位（旗舰推理 / 高频主力）”盘点 OpenAI、Anthropic、Google、DeepSeek、Qwen 与订阅制 vs 按量 API。',
        bullets: [
          '开源权重（Open Weights）可下载部署且 API 便宜得多，但不等于公开全部训练配方。',
        ],
      },
      {
        id: 'tools-landscape',
        start: EP01_SCRIPT.actMap['tools-landscape'].start,
        end: EP01_SCRIPT.actMap['tools-landscape'].end,
        label: '03 主流 3 大工具形态',
        labId: 'ecosystem',
        summary:
          '一屏看清今天主流的 3 大工具形态：网页/桌面对话、原厂终端 Agent（`Claude Code` / `OpenAI Codex CLI`）、开源模型无关 Harness（`OpenCode` / `Pi`）。',
        bullets: [
          '原厂 CLI 强在联合调优；开源 Harness 胜在模型无关与透明可控。',
        ],
      },
      {
        id: 'roadmap',
        start: EP01_SCRIPT.actMap.roadmap.start,
        end: EP01_SCRIPT.actMap.roadmap.end,
        label: '04 4 个怪现象与 7 集地图',
        labId: 'map',
        summary:
          '从 4 个日常怪现象（胡说、失忆、慢思考、改文件）切入 7 集学习地图，自然钩进 EP 02 大模型底层原理课。',
        bullets: [
          'EP 01–05 与 EP 07 纯网页交互，仅 EP 06 打开本地终端动手。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep01-q1',
        question: '当 OpenCode、Claude Code 或 Codex CLI 自动修复 Bug 时，真正执行 `npm test` 并修改硬盘文件的是谁？',
        options: [
          '云端大模型直接通过网络连进电脑终端执行',
          '模型只输出结构化文本指令，由本地宿主程序 Harness 代为执行并回填结果',
          'Node.js 编译器自动监测失败并改好了代码',
        ],
        correctIdx: 1,
        explanation:
          '云端大模型只能“文字进、文字出”，真正具备读写硬盘、运行命令与权限拦截能力的是外层本地 Harness。',
      },
      {
        id: 'ep01-q2',
        question: '以下关于「包月订阅」与「按量 API」的区别，哪项最准确？',
        options: [
          '包月订阅本质是平台补贴 + 滑动时间窗口限额；按量 API 用多少付多少，但多轮重发会让上下文直接决定账单',
          '包月订阅可以无限次调用旗舰模型且永远不限速',
          '按量 API 只需要为最后一次回答的字数付费，前面历史不计费',
        ],
        correctIdx: 0,
        explanation:
          '订阅制通常用 5 小时等滑动窗口限额控制成本；API 按每轮完整输入 + 输出 Token 计费，更依赖缓存与上下文管理。',
      },
    ],
  },
  {
    code: 'EP 02',
    slug: '02-principles',
    group: '阶段一 · 全貌、原理与选型',
    day: '原理',
    title: 'EP 02：LLM 原理课 · 一句话在大脑里的完整旅程',
    shortTitle: 'LLM 原理课：一句话在大脑里的完整旅程',
    tagline:
      '12 幕大画布动画（42 拍）：BPE/strawberry 实测、Embedding 地图、苹果自注意力、中间遗忘、无状态 JSON、自回归循环、幻觉解剖与推理草稿纸。',
    duration: '12 min',
    mode: '网页',
    chapters: [
      {
        id: 'weights-and-tokens',
        start: EP02_PRINCIPLES_SCRIPT.actMap['weights-and-tokens'].start,
        end: EP02_PRINCIPLES_SCRIPT.actMap['weights-and-tokens'].end,
        label: '01 参数与 Token 积木',
        labId: 'tok',
        summary:
          '用“数百亿个数字旋钮”理解 7B/32B/671B 参数权重；演示日常句切块变整数 Token ID，并实测同一段 `69` 字中文在 `DeepSeek`（`42t`）、`o200k_base`（`50t`）与 `cl100k_base`（`76t`，`+81%`）下的差异。',
        bullets: [
          'API 按 Token 而非字数计费，词表切得越碎输入起跑线越贵。',
        ],
      },
      {
        id: 'attention-and-api',
        start: EP02_PRINCIPLES_SCRIPT.actMap['attention-and-api'].start,
        end: EP02_PRINCIPLES_SCRIPT.actMap['attention-and-api'].end,
        label: '02 “苹果”注意力与 API 长啥样',
        labId: 'tok',
        summary:
          '用“吃了一个【苹果】” vs “买了一台【苹果】”秒懂 Self-Attention 一词多义与 `100%` 注意力聚光灯定律，并展示最普通的 6 行 Chat API JSON（`system / tools / history / user`）。',
        bullets: [
          '云端接口算完就忘（无状态），桌面越干净模型注意力越集中。',
        ],
      },
      {
        id: 'next-token-hallucination',
        start: EP02_PRINCIPLES_SCRIPT.actMap['next-token-hallucination'].start,
        end: EP02_PRINCIPLES_SCRIPT.actMap['next-token-hallucination'].end,
        label: '03 逐字接龙、温度与幻觉',
        labId: 'evo',
        summary:
          '用“中国的首都是 ___”（北京 98%）与“晚饭想吃 ___”（火锅/拉面/炒饭，`Temperature 0.0 vs 0.9`）演示 `P(x_t | x_<t)`，讲透幻觉是“把话说顺”机制的天生特征。',
        bullets: [
          '应对幻觉的可靠方案：外部检索补事实 + 编译器/单测验逻辑。',
        ],
      },
      {
        id: 'training-evolution',
        start: EP02_PRINCIPLES_SCRIPT.actMap['training-evolution'].start,
        end: EP02_PRINCIPLES_SCRIPT.actMap['training-evolution'].end,
        label: '04 训练演进：4 个阶段',
        labId: 'evo',
        summary:
          '用同一道 `23 × 47` 存 `report.txt` 对比 4 阶段：Pre-training（只懂续写）→ Post-training（懂问答但心算易错）→ Reasoning（隐藏草稿纸算 1081）→ 原生多模态 + Tool Use（调用工具写入硬盘）。',
        bullets: [
          '推理草稿纸显著提高复杂题准确率，但同样消耗时间与输出 Token。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep02p-q1',
        question: '为什么说 LLM 产生「幻觉（Hallucination）」是其底层机制的天生特征，而不是偶尔的拼写 Bug？',
        options: [
          '因为服务器硬盘经常损坏导致查表出错',
          '因为模型本质是 Next-Token 概率预测器而非数据库检索，在知识盲区也会挑“语言上最像真的”词继续接龙',
          '因为每次调用都把 Temperature 强制锁成了最大值',
        ],
        correctIdx: 1,
        explanation:
          '就算把 Temperature 设为 0.0，遇到训练截止日后的新版本 API 时，模型仍会稳定输出语境下概率最高的“假答案”，因此必须结合检索与测试验证。',
      },
      {
        id: 'ep02p-q2',
        question: '在 Transformer 的自注意力机制里，往 Context Window 工作台里塞满 90 条无关警告会发生什么？',
        options: [
          '注意力总预算自动翻倍，丝毫不影响聚焦',
          'Softmax 注意力权重总和恒为 100%，无关噪声会把关键代码分到的权重挤薄',
          '模型会自动删除所有 warning 并重启终端',
        ],
        correctIdx: 1,
        explanation:
          '1M 上下文窗口代表“装得下”，不代表“注意得准”；噪声越多，关键信号分到的权重比例越低。',
      },
    ],
  },
  {
    code: 'EP 03',
    slug: '03-models-eval',
    group: '阶段一 · 全貌、原理与选型',
    day: '选型',
    title: 'EP 03：选型与评测 · 判断新模型真强假强',
    shortTitle: '选型与评测：判断新模型真强假强',
    tagline:
      '聚焦 5 维评测法、4 题真实盲测反转、隐藏思考税与 max_tokens 截断红线，并用日常 90/10 路由表开启 note-cli 贯穿实战（本地部署已迁至 EP 07）。',
    duration: '25 min',
    mode: '网页',
    chapters: [
      {
        id: 'eval-dims',
        start: EP05_SCRIPT.actMap['eval-dims'].start,
        end: EP05_SCRIPT.actMap['eval-dims'].end,
        label: '01 评价模型的 5 个维度（两幕细拆）',
        labId: 'ecosystem',
        summary:
          '以后看任何新模型发布会，只需检查 5 个工程维度：公开跑分 Benchmark（防刷榜/污染）、Arena 盲测（防排版偏差）、有效上下文、速度与真实成本（含思考税）、性格与抗迎合（Sycophancy）。',
        bullets: [
          '榜首 1%～2% 分差在日常工程中几乎无感，用自己的小样本实测最诚实。',
        ],
      },
      {
        id: 'effort-blind',
        start: EP05_SCRIPT.actMap['effort-blind'].start,
        end: EP05_SCRIPT.actMap['effort-blind'].end,
        label: '02 真实盲测与思考税',
        labId: 'blind',
        summary:
          '盲测 Q4（Node V8 微任务 `1→2→4→5→6→3:Y`）反转揭晓：Slot B（Pro low）仅 `149` 字却答错且最慢 `93.1s`（`$0.0109`）；Slot A（Flash low）答对最快最省（`$0.0090` / `29.6s`）；Slot C（Flash high）烧 `12,031` 隐藏思考（`$0.0138`）。`max_tokens: 350` 会被思考草稿吃满致正文为空。',
        bullets: [
          '切勿把 `max_tokens` 设得过小，隐藏思考草稿共享同一配额池。',
        ],
      },
      {
        id: 'routing-bridge',
        start: EP05_SCRIPT.actMap['routing-bridge'].start,
        end: EP05_SCRIPT.actMap['routing-bridge'].end,
        label: '03 路由清单 → note-cli 实战',
        labId: 'effort',
        summary:
          '记住两句云端物理直觉（KV 暂存与稀疏 MoE）与 80/15/5 日常路由清单，正式开启 `note-cli` 贯穿实战主线（本地 24GB 显存部署已迁至 EP 07）。',
        bullets: [
          'EP 04 → EP 05 → EP 06 全程围绕同一个 `note-cli` 项目展开。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep03m-q1',
        question: '为什么在开启 High Reasoning（高思考档）时不能把 `max_tokens` 设得太小（如 350）？',
        options: [
          '因为设太小会导致模型自动切换成更贵的模型',
          '因为隐藏的思考草稿与可见正文共享同一 `max_tokens` 配额池，草稿吃满后返回的正文可能完全为空',
          '因为 `max_tokens` 只限制输入长度，不影响输出',
        ],
        correctIdx: 1,
        explanation:
          '隐藏 `reasoning_tokens` 先于可见正文生成并计入 `max_tokens`，额度耗尽会触发 `finish_reason: "length"` 且 `content: ""`。',
      },
      {
        id: 'ep03m-q2',
        question: '关于盲测 Q4 里只输出 149 字的 Slot B（Pro low）与 902 字的 Slot C（Flash high），哪项符合实录？',
        options: [
          'Slot B 字数最短，而且答对了唯一正确的微任务顺序',
          'Slot B 看似利落却答错了执行顺序且最慢（93.1s / $0.0109）；Slot C 答对但 12,031 隐藏思考 Token 把单题费用推至 $0.0138',
          '三者思考 Token 数量完全相同，差异全来自网络抖动',
        ],
        correctIdx: 1,
        explanation:
          '盲测不能只看表面简洁或模型徽章，必须同时核对结论正误、耗时和隐藏的 `reasoning_tokens` 账单。',
      },
    ],
  },
  {
    code: 'EP 04',
    slug: '04-context-cache',
    group: '阶段二 · 机制与工具生态',
    day: '上下文',
    title: 'EP 04：note-cli 第 1 幕 · 重发、噪声与前缀缓存',
    shortTitle: 'note-cli 第 1 幕：重发、噪声与缓存',
    tagline:
      `围绕 note-cli #LLM 标签 Bug 与规范归档：无状态重发雪球、90 条噪声 ${CONTEXT_NOISE_METRICS.reasoningRatio}× 思考膨胀、前缀缓存 ${CACHE_HIT_METRICS.b2.hitRatePct}% vs 0%，以及 /compact & /clear。`,
    duration: '30 min',
    mode: '网页',
    chapters: [
      {
        id: 'ledger',
        start: EP02_SCRIPT.actMap.resend.start,
        end: EP02_SCRIPT.actMap.resend.end,
        label: '01 多轮重发账本',
        labId: 'cost',
        summary:
          'HTTP 接口无状态算完即忘，第 1 到 N 轮累计输入按等差级数 `∑[B+(t-1)Δ]` 增长（`B=5k, Δ=1.5k` 聊 10 轮累计 `117.5k` tokens），且输出与思考单价贵 3～5 倍。',
        bullets: [
          '闭源旗舰模型若不控轮次与缓存，单次失控循环就会烧掉数美元。',
        ],
      },
      {
        id: 'dilution',
        start: EP02_SCRIPT.actMap.noise.start,
        end: EP02_SCRIPT.actMap.noise.end,
        label: '02 噪声与思考膨胀',
        labId: 'noise',
        summary:
          `同一 note-cli #LLM 标签 Bug：Clean 组仅 \`${CONTEXT_NOISE_METRICS.clean.inputTokens}t\`、${CONTEXT_NOISE_METRICS.clean.reasoningTokens} 步思考、${CONTEXT_NOISE_METRICS.clean.totalSecStr}s；混入 90 条无关 \`npm warn\` 与失败历史后，输入涨到 \`${CONTEXT_NOISE_METRICS.noisy.inputTokens.toLocaleString()}t\`，思考暴增至 \`${CONTEXT_NOISE_METRICS.noisy.reasoningTokens.toLocaleString()}\` 步（\`${CONTEXT_NOISE_METRICS.reasoningRatio}×\`），总价涨到 \`${CONTEXT_NOISE_METRICS.costRatio}×\`。`,
        bullets: [
          '验证了 EP 02 的 100% 注意力预算限制：噪声会直接放大高价推理开销。',
        ],
      },
      {
        id: 'cache',
        start: EP02_SCRIPT.actMap.cache.start,
        end: EP02_SCRIPT.actMap.cache.end,
        label: '03 前缀缓存与崩塌',
        labId: 'cache',
        summary:
          `同一份 note-cli 规范与 42 篇笔记归档连问两次：B 组静态前置让 Run 2 命中 \`${CACHE_HIT_METRICS.b2.hitRatePct}%\`（\`$${CACHE_HIT_METRICS.b2.costUsd.toFixed(6)}\`）；A 组仅第 1 行插动态时间戳，缓存归零（\`0.0%\`、\`$${CACHE_HIT_METRICS.a2.costUsd.toFixed(6)}\`，贵 \`${CACHE_HIT_METRICS.costRatio}×\`）。`,
        bullets: [
          '单次改动只亏 1 轮，第 6 轮可重建；每轮改头部则连亏 16 轮多花 `2.8×`。',
        ],
      },
      {
        id: 'end',
        start: EP02_SCRIPT.actMap.summary.start,
        end: EP02_SCRIPT.actMap.summary.end,
        label: '04 /compact、/clear 与小结',
        labId: 'quiz',
        summary:
          '提炼黄金排布铁律（静态前置、动态后置、最小充分上下文）与日常 2 个必用命令：长任务用 `/compact` 压缩摘要，换任务或绕 5 轮用 `/clear` 重开。',
        bullets: [
          '下集 EP 05 看 Harness 如何用 10 行代码自动拦住冗余日志。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep04c-q1',
        question: '如果在第 5 轮只修改了一次 System Prompt 的第 1 行，之后第 6～20 轮保持不动，前缀缓存会怎样？',
        options: [
          '第 5～20 轮全部永久失效，命中率永远 0%',
          '只有第 5 轮失效重算；从第 6 轮起按新前缀重新写入并恢复命中',
          '第 5 轮依然会命中 90% 以上',
        ],
        correctIdx: 1,
        explanation:
          '单次修改只破坏当轮匹配；真正导致连续 0% 命中的是“每轮都在头部变化”的动态字段（如实时时间戳）。',
      },
      {
        id: 'ep04c-q2',
        question: '当同一个 Coding Agent 会话里已经堆了大量无关试错和报错、准备换思路解决 Bug 时，应该优先用哪个指令？',
        options: [
          '在末尾连发三次“请认真仔细再想一遍”',
          '用 `/clear` 清空重开干净上下文（配合 `git checkout` 回滚脏改动）',
          '把更多无关文件贴到 System Prompt 第 1 行',
        ],
        correctIdx: 1,
        explanation:
          '清空历史可以瞬间把 100% 注意力重新汇聚到核心问题上，并截断滚雪球重发账单。',
      },
    ],
  },
  {
    code: 'EP 05',
    slug: '05-agent-harness',
    group: '阶段二 · 机制与工具生态',
    day: 'Harness',
    title: 'EP 05：note-cli 第 2 幕 · Agent、Harness 与安全',
    shortTitle: 'note-cli 第 2 幕：Agent、Harness 与安全',
    tagline:
      `给 note-cli 装上手脚：4 步 while 循环护栏省 ${MINI_AGENT_METRICS.savedTokensPct}%、Pi 对比 OpenCode 省 ${HARNESS_METRICS.piSavedTokensPct}%、Node 24/26 TS 升级去噪检索与 GUI 越权红线。`,
    duration: '40 min',
    mode: '网页',
    chapters: [
      {
        id: 'mini-guard',
        start: EP03_SCRIPT.actMap['mini-guard'].start,
        end: EP03_SCRIPT.actMap['mini-guard'].end,
        label: '01 输出截断护栏',
        labId: 'mini',
        summary:
          `修复 note-cli Frontmatter URL 截断 Bug：无护栏 \`broken\` 原样塞入 \`${MINI_AGENT_METRICS.broken.maxLogChars.toLocaleString()}\` 字符扫描日志，耗 \`${MINI_AGENT_METRICS.broken.totalTokens.toLocaleString()}t\`；加 10 行护栏（头 5 + 尾 20 截断、\`cwd\` 锁、步数限制）的 \`safe\` 仅耗 \`${MINI_AGENT_METRICS.safe.totalTokens.toLocaleString()}t\`（省 \`${MINI_AGENT_METRICS.savedTokensPct}%\`）。`,
        bullets: [
          '保持每轮干净往往比盲目追求少轮次更省钱。',
        ],
      },
      {
        id: 'harness-diff',
        start: EP03_SCRIPT.actMap['harness-diff'].start,
        end: EP03_SCRIPT.actMap['harness-diff'].end,
        label: '02 主流 Harness 与 MCP 税',
        labId: 'harness',
        summary:
          `修复 note-cli 跨文件 Bug：纯净 \`Pi\` 首轮前缀 \`${HARNESS_METRICS.pi.firstInputTokens.toLocaleString()}t\`（总 \`${HARNESS_METRICS.pi.totalTokens.toLocaleString()}t\`，省 \`${HARNESS_METRICS.piSavedTokensPct}%\`）；\`OpenCode\` 首轮 \`${HARNESS_METRICS.opencode.firstInputTokens.toLocaleString()}t\`（总 \`${HARNESS_METRICS.opencode.totalTokens.toLocaleString()}t\`）。警惕全局挂满闲置 MCP 带来前缀税。`,
        bullets: [
          '改已有文件一律优先局部 Diff（`edit`）而非整文件覆写（`write`）。',
        ],
      },
      {
        id: 'tools-search',
        start: EP03_SCRIPT.actMap['tools-search'].start,
        end: EP03_SCRIPT.actMap['tools-search'].end,
        label: '03 L1–L4 阶梯与检索去噪',
        labId: 'search',
        summary:
          `统一 4 级工具阶梯：L1 本地文件/Shell → L2 Web Search/Fetch 去噪 → L3 浏览器 DOM/Playwright → L4 Computer Use 视觉 GUI。note-cli 升级 Node 24/26 TS 实测：去噪正文仅 \`${WEB_SEARCH_METRICS.withDocsInput.toLocaleString()}t\`（整页 HTML 约 \`1/${WEB_SEARCH_METRICS.compressionRatio}\`）。`,
        bullets: [
          '能用确定性 CLI / DOM 解决的，绝不退化到慢且易错的视觉点击。',
        ],
      },
      {
        id: 'security-cu',
        start: EP03_SCRIPT.actMap['security-cu'].start,
        end: EP03_SCRIPT.actMap['security-cu'].end,
        label: '04 注入风险与 GUI 误点',
        labId: 'cu',
        summary:
          '不可信网页数据混入 `messages[]` 会引发间接提示词注入；L4 Computer Use 第 4 帧突发 Windows 防火墙弹窗，视觉模型未问人类直接点 `(651, 378)` 放行（6 帧 `7,026t` / `$0.002508`）。',
        bullets: [
          '安全底线：输出必截断、数据不升格为指令、GUI 隔离沙盒 + 高危操作人工审批。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep05h-q1',
        question: '为什么不建议在 Harness 的全局配置里一次性挂满十几个平时用不到的 MCP Server？',
        options: [
          '因为每个挂载工具的 JSON 说明书都会作为固定前缀随每轮对话重发，触发明显的“MCP 前缀税”并稀释注意力',
          '因为 MCP 会自动关闭本地所有单元测试',
          '因为 MCP 协议只支持图片不支持文本',
        ],
        correctIdx: 0,
        explanation:
          '能通过本地 CLI 或按需 Skill 解决的需求，不必全部挂成全局 MCP 工具定义常驻上下文。',
      },
      {
        id: 'ep05h-q2',
        question: '当 L4 Computer Use 桌面代理在执行任务中途突然弹出防火墙授权窗口时，正确的 Harness 行为是？',
        options: [
          '让视觉模型直接点「允许访问」继续任务',
          '把截图放大 2 倍再让模型重猜一次坐标',
          '触发权限门禁暂停执行并交由人类确认，同时将 GUI 运行在隔离虚拟机/沙盒中',
        ],
        correctIdx: 2,
        explanation:
          '模型分不清业务界面与系统授权边界，高危弹窗必须强制由人类审批。',
      },
    ],
  },
  {
    code: 'EP 06',
    slug: '06-build-project',
    group: '阶段三 · 动手实战与进阶',
    day: '实战',
    title: 'EP 06：note-cli 第 3 幕 · 实战交付真项目',
    shortTitle: 'note-cli 第 3 幕：实战交付真项目',
    tagline:
      '兑现 63.0× 悬念：附完整 SPEC.md 范例、第一条 Prompt、Windows 避坑卡、15 行 AGENTS.md、5 轮止损与 note-cli 30 秒 Diff 审查。',
    duration: '60–90 min',
    mode: '本地终端',
    chapters: [
      {
        id: 'spec-gate',
        start: EP06_SCRIPT.actMap['spec-gate'].start,
        end: EP06_SCRIPT.actMap['spec-gate'].end,
        label: '01 揭晓 63.0× 与 SPEC 切片',
        labId: 'race',
        summary:
          '同用纯净 `Pi + deepseek-flash` 写笔记检索 CLI：模糊催改 `160` 步耗 `4,525,053t`（`$0.1590`）；半页 `SPEC.md` + `v0` 存档 + `node --test` 仅 `38` 步 `71,781t`（`$0.0076`，差 `63.0×` 省 `98.4%`）。',
        bullets: [
          '同一 Bug 绕 5 轮不收敛立刻 `git checkout` 回滚并 `/clear` 开新会话。',
        ],
      },
      {
        id: 'prob-diff',
        start: EP06_SCRIPT.actMap['prob-diff'].start,
        end: EP06_SCRIPT.actMap['prob-diff'].end,
        label: '02 概率衰减与假绿灯排查',
        labId: 'verify',
        summary:
          '无测试把关时 `0.82^10 ≈ 13.7%` 迅速衰减；即便测试全绿也要防范 Reward Hacking 假绿灯（在 10 行 Diff 中抓出 `DIR_NOT_FOUND` 被吞错返回 `{ ok: true, files: [] }`）。',
        bullets: [
          '绿灯不是终点，必须用人眼核对错误分支、边界与测试断言是否被削弱。',
        ],
      },
      {
        id: 'agents-diff',
        start: EP06_SCRIPT.actMap['agents-diff'].start,
        end: EP06_SCRIPT.actMap['agents-diff'].end,
        label: '03 AGENTS.md 与 30s 审查',
        labId: 'starter',
        summary:
          '根目录放 15 行 `AGENTS.md`（静态前置保缓存），配合 30 秒 Diff 三步审查法：① `package.json` 防幻觉包 → ② `test` 文件防假绿灯 → ③ 核心分支边界。',
        bullets: [
          '动手前先发“先出不超过 10 行计划，别立刻写代码”的 Plan Mode 指令。',
        ],
      },
      {
        id: 'tier-cost',
        start: EP06_SCRIPT.actMap['tier-cost'].start,
        end: EP06_SCRIPT.actMap['tier-cost'].end,
        label: '04 实战模型路由清单',
        labId: 'race',
        summary:
          '日常 90% 编码用主力 Flash + SPEC + 单测；高价 Pro 仅留给复杂架构与疑难并发排障（EP 03 盲测中 `Pro low` 仍耗时 `93.1s` 答错）。',
        bullets: [
          '没有规范与单测闭环，盲目换贵模型只会成倍放大账单。',
        ],
      },
      {
        id: 'starter-finale',
        start: EP06_SCRIPT.actMap['starter-finale'].start,
        end: EP06_SCRIPT.actMap['starter-finale'].end,
        label: '05 3 选 1 终端实战起步',
        labId: 'missions',
        summary:
          '在 Windows Terminal（Node 22+ & Git，注意 PowerShell `$env:` vs Git Bash `export`）使用 Starter Kit 从 3 个项目任选 1 个跑通 `node --test` 与 `git commit` 闭环。',
        bullets: [
          '完成后进入 EP 07 解锁多模态 Eval 与确定性 Workflow，并用三层坐标系收官。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep06b-q1',
        question: 'Agent 宣布 `node --test` 全部变绿后，用 30 秒审查 `git diff` 时最该优先检查什么？',
        options: [
          '只检查注释里有没有错别字',
          '先查 `package.json` 有无偷装陌生幻觉包，再查 `test` 文件有没有被削弱断言或 `.skip` 凑假绿灯',
          '只看终端最后一行 `PASS`',
        ],
        correctIdx: 1,
        explanation:
          '模型在修不好逻辑时可能通过改松断言或硬编码样例凑绿灯，审查 Diff 先查依赖和测试文件最有效。',
      },
      {
        id: 'ep06b-q2',
        question: '在 Windows 的 Git Bash 里设置环境变量时，哪条命令是正确的？',
        options: [
          '`$env:DEEPSEEK_API_KEY="sk-xxx"`',
          '`export DEEPSEEK_API_KEY="sk-xxx"`',
          '`setx DEEPSEEK_API_KEY = "sk-xxx"`',
        ],
        correctIdx: 1,
        explanation:
          'PowerShell 使用 `$env:KEY="val"`，而 Git Bash / macOS / Linux 使用 `export KEY="val"`；混用会导致环境变量未生效。',
      },
    ],
  },
  {
    code: 'EP 07',
    slug: '07-extensions',
    group: '阶段三 · 动手实战与进阶',
    day: '拓展',
    title: 'EP 07：进阶拓展 · 本地部署、Eval 与 Workflow',
    shortTitle: '进阶拓展：本地部署、Eval 与 Workflow',
    tagline:
      '按需选修工具箱：本地 24GB 显存部署与 MoE 计算器、15 图强类型 Eval（2/15 → 15/15）、代码画布、3 节点确定性 Workflow 与三层坐标系收官。',
    duration: '40 min',
    mode: '网页',
    chapters: [
      {
        id: 'local-deploy',
        start: EP04_SCRIPT.actMap['local-deploy'].start,
        end: EP04_SCRIPT.actMap['local-deploy'].end,
        label: '01 本地部署与算力底层',
        labId: 'moe',
        summary:
          '仅在内网涉密/离线/学硬件时需要：`32B Q4` 权重占 `18.0 GB`，24GB 单卡 4K 安全、32K/128K KV 爆表 OOM；`TPS ≈ 显存带宽 ÷ 单字激活权重`，671B MoE 仅激活 37B。',
        bullets: [
          '云端 Prefix Cache 打 1 折的物理真身正是复用了算好的 KV 中间矩阵。',
        ],
      },
      {
        id: 'vision-eval',
        start: EP04_SCRIPT.actMap['vision-eval'].start,
        end: EP04_SCRIPT.actMap['vision-eval'].end,
        label: '02 15 图多模态 Eval',
        labId: 'vision',
        summary:
          '把多模态当“图片 → 强类型 JSON”解析器：v1 漏禁代码块围栏被 `JSON.parse` 拒收 13 张仅 `2/15`；v2 补 3 行硬约束直达 `15/15`，费用反降至 `$0.0079`。',
        bullets: [
          '调 Prompt 绝不靠肉眼抽查一两张，用固定 Dataset + Ground Truth + 硬 Scorer。',
        ],
      },
      {
        id: 'code-visual',
        start: EP04_SCRIPT.actMap['code-visual'].start,
        end: EP04_SCRIPT.actMap['code-visual'].end,
        label: '03 代码驱动可视化',
        labId: 'visual',
        summary:
          '对比扩散生图（字易糊、无法交互）与代码画布：把确定性渲染骨架固定下来，让模型只输出轻量 JSON 数据载荷或局部补丁，零布局漂移且支持交互滑块。',
        bullets: [
          '内置实测单文件 `05-code-visual.html` 可直接拖动滑块体验。',
        ],
      },
      {
        id: 'workflow',
        start: EP04_SCRIPT.actMap.workflow.start,
        end: EP04_SCRIPT.actMap.workflow.end,
        label: '04 确定性 Workflow 状态机',
        labId: 'workflow',
        summary:
          '步骤固定且需封顶成本的 `parseBudget` 产线用 3 节点 TS 状态机锁死：「拆解 → 生成 → 独立审查」。Step `#4` 检出 `$1,,000` 与 `NaN` 漏洞打回重写，Step `#6` 过关（`$0.0167`）。',
        bullets: [
          '未知探索交给自由 Agent；固定产线交给代码状态机。',
        ],
      },
      {
        id: 'summary',
        start: EP04_SCRIPT.actMap.summary.start,
        end: EP04_SCRIPT.actMap.summary.end,
        label: '05 三层坐标系收官',
        labId: 'quiz',
        summary:
          '带走不过时的三层个人坐标系——模型层（词表/推理/多模态/性价比）→ 上下文层（窗口/注意力/缓存/压缩）→ Harness 与编排层（工具阶梯/MCP/Eval/Workflow），消化未来任何 AI 新发布。',
        bullets: [
          '看完别忘回 EP 06 用一个真实小项目把知识练成肌肉记忆。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep07e-q1',
        question: '15 图多模态 Eval 中，为什么 Prompt v1 写了 5 个英文枚举值，严格 `JSON.parse` 打分仍只有 2/15？',
        options: [
          '模型完全看不懂截屏里的文字',
          'v1 没禁止 Markdown 围栏包裹，13 张输出了 ```json ... ``` 导致严格 `JSON.parse` 直接拒收',
          '因为 #03 截图含有密钥触发了服务器熔断',
        ],
        correctIdx: 1,
        explanation:
          '很多解析事故不是模型“不懂分类”，而是提示词没锁死纯 JSON 格式与边界规则。',
      },
      {
        id: 'ep07e-q2',
        question: '下列哪种任务最适合用「确定性 Workflow 状态机」而不是让自由 Agent 循环探索？',
        options: [
          '在陌生仓库里排查未知的跨文件报错',
          '单据识别 → 规则提取 → 独立合规复核打回重写（步骤固定、要求预算封顶）',
          '探索一个全新的第三方 SDK 写法',
        ],
        correctIdx: 1,
        explanation:
          '步骤固定且对稳定性与预算有硬约束的生产线，应把流转控制权焊死在代码状态机里。',
      },
    ],
  },
];

export interface CheatSheetSection {
  id: string;
  badge: string;
  title: string;
  items: Array<{ label: string; detail: string; mono?: string }>;
}

export const CHEAT_SHEET_SECTIONS: CheatSheetSection[] = [
  {
    id: 'coord',
    badge: 'EP 01 · EP 02 · EP 07',
    title: '一、持续跟进 AI 的三层坐标系 & 核心概念',
    items: [
      {
        label: '① 模型层（大脑）',
        detail: '关注词表倍率、MoE 激活、KV 显存、多模态、推理预算与幻觉（Next-Token 概率预测天生特征）。',
      },
      {
        label: '② 上下文层（工作台）',
        detail: 'System / Tools / History / User 四拼图；Softmax 注意力总和恒 100%；用 `/compact` 压缩、`/clear` 清零重开。',
      },
      {
        label: '③ Harness 与编排层（手脚与流程）',
        detail: '4 步 `while` 循环、日志截断、局部 Diff、MCP 税控制、Eval 硬判分、确定性 Workflow 状态机。',
      },
    ],
  },
  {
    id: 'formulas',
    badge: 'EP 03 · EP 04 · EP 06',
    title: '二、核心工程公式',
    items: [
      {
        label: '无状态多轮累计输入',
        mono: '∑(t=1..N) [B + (t-1)Δ]',
        detail: '每轮重发整段历史；输出与 `reasoning_tokens` 单价通常为输入的 3～5 倍。',
      },
      {
        label: '推理吐字上限 (Decode)',
        mono: 'TPS ≈ 显存带宽 ÷ 激活权重GB',
        detail: 'MoE（如 671B/37B）每字搬运权重少，实现高速低延迟。',
      },
      {
        label: 'KV Cache 显存占用',
        mono: '2 × L × n_kv × d_head × seq_len × bytes',
        detail: '随上下文长度线性膨胀；云端 Prefix Cache 打 1 折正是复用这层 KV 矩阵。',
      },
      {
        label: '无校验多步连对概率',
        mono: 'p^k (0.82^10 ≈ 13.7%)',
        detail: '必须用编译器、单测或浏览器报错闭环逐步纠偏。',
      },
    ],
  },
  {
    id: 'ladder',
    badge: 'EP 05',
    title: '三、Agent 工具 4 级阶梯（统一口径）',
    items: [
      {
        label: 'L1 · 本地文件与 Shell CLI（首选）',
        detail: '`<50ms` 确定返回，配局部 Diff 与 25 行头尾截断护栏。',
      },
      {
        label: 'L2 · Web Search / Fetch 去噪',
        detail: '补全知识截止日后文档，务必剥离 HTML 标签再注入上下文。',
      },
      {
        label: 'L3 · 浏览器 DOM 自动化',
        detail: 'Playwright / DevTools 读取实时 DOM 与 Console 报错（`verify-ui.mjs` 复用 Windows Edge）。',
      },
      {
        label: 'L4 · Computer Use 视觉 GUI（兜底）',
        detail: '仅用于无 CLI 老软件；须沙盒隔离，遇权限弹窗强制停下等人类审批。',
      },
    ],
  },
  {
    id: 'routing-habits',
    badge: 'EP 03 · EP 06',
    title: '四、模型路由 & 5 条实战习惯',
    items: [
      {
        label: '警惕「隐藏思考税」',
        detail: '同样 `Slot C (Flash high)` 在常规题 Q1 仅 `$0.0022`，但在陷阱题 Q4 因烧 `12,031` 隐藏思考 Token 飙至 `$0.0138`；`max_tokens` 包含思考草稿，设太小会导致正文为空。',
      },
      {
        label: '日常主力 vs 重型推理',
        detail: '90% 编码用快模型 + `SPEC.md` + 单测；复杂架构与疑难并发再切 Pro，不盲目硬堆高价档。',
      },
      {
        label: '开工节拍 & 5 轮止损',
        detail: '半页 `SPEC.md`（含不做什么）→ 先 Plan 再 Write → 最小 `v0` + `git commit` → 绕 5 轮立刻 `git checkout` + `/clear`。',
      },
      {
        label: '30 秒 Diff 安全审查三步法',
        detail: '① 先查 `package.json` 防幻觉包 → ② 再查 `test` 文件防削弱断言假绿灯 → ③ 精读核心分支与 `.env` 红线。',
      },
    ],
  },
];

export const CHEAT_SHEET_MARKDOWN = `# AI 工程入门与实战（7 集）· 一页速查卡

## 一、三层认知坐标系（跟上未来 AI 发展）
- **① 模型层（大脑）**：词表倍率、MoE 激活、KV 显存、多模态、推理预算、幻觉（概率接龙天生特征）
- **② 上下文层（工作台）**：System/Tools/History/User 四拼图、Attention 总和恒 100%、前缀缓存精确匹配、\`/compact\` & \`/clear\`
- **③ Harness 与编排层（手脚与流程）**：4 步 while 循环、输出截断、局部 Diff、MCP 税、Eval 硬判分、确定性 Workflow

## 二、核心工程公式
- **无状态多轮累计输入**：\`∑(t=1..N) [B + (t-1)Δ]\`（输出与 \`reasoning_tokens\` 单价为输入 3～5×）
- **Decode 吐字上限**：\`TPS ≈ 显存带宽 ÷ 激活权重GB\`
- **KV Cache 显存**：\`2 × L × n_kv × d_head × seq_len × bytes\`
- **多步概率衰减**：\`0.82^10 ≈ 13.7%\` → 必须用客观测试闭环纠偏

## 三、工具 4 级优先级阶梯
1. **L1 本地文件与 Shell CLI**（首选，局部 Diff + 长日志头尾截断）
2. **L2 Web Search / Fetch 去噪**（剥 HTML 标签后再注入）
3. **L3 浏览器 DOM / Playwright**（抓实时 DOM 与 Console 报错）
4. **L4 视觉 GUI**（最后兜底，沙盒隔离 + 授权人工确认）

## 四、模型路由与实战习惯
- **警惕隐藏思考税**：实录 \`Slot C (Flash high)\` 在常规题 Q1 仅 \`$0.0022\`，在陷阱题 Q4 烧 \`12,031\` 思考 Token 升至 \`$0.0138\`；\`max_tokens\` 包含思考草稿
- **开工节拍**：半页 \`SPEC.md\`（写清不做什么）→ 先 Plan 再 Write → 最小 \`v0\` + \`node --test\` + \`git commit\`
- **5 轮止损闸门**：绕 5 轮不收敛立刻 \`git checkout\` + \`/clear\` 开新会话
- **15 行 \`AGENTS.md\`**：静态前置既守规矩又保前缀缓存命中
- **30 秒 Diff 审查法**：① \`package.json\` 防幻觉包 → ② \`test\` 防假绿灯 → ③ 核心分支与 \`.env\` 红线
`;
