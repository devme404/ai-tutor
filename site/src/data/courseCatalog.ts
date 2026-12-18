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
  group: '主线 · 体验、上下文与生态' | '主线 · 进阶、底层与实战';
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
    slug: '00-setup',
    group: '主线 · 体验、上下文与生态',
    day: '破冰',
    title: 'EP 01：从网页聊天到 Coding Agent 现场',
    shortTitle: '从网页聊天到 Coding Agent 现场',
    tagline:
      '先看 OpenCode 自动修 Bug 对比网页人工搬运，剥开 Harness 翻译官外壳并立下 63 倍差距总悬念。',
    duration: '15 min',
    mode: '网页',
    chapters: [
      {
        id: 'live',
        start: 0,
        end: 18.0,
        label: '01 人工复制 vs Agent 闭环',
        labId: 'opencode',
        summary:
          '对比传统网页聊天“手动复制粘贴报错”与真实 Coding Agent（`OpenCode` + `deepseek-flash`）自动跑单测、定位源码、改 3 行代码并一次 PASS 的全过程。',
        bullets: [
          '网页聊天只能给建议，真正修改并执行 `npm test` 的闭环在终端内自动完成。',
          '实录 `03-harness-opencode.json` 中第 `#5` 步发现失败、`#10` 局部改 3 行、`#12/#13` 确认 `3/3 PASS`，全程 14 步仅花 `$0.0013`（33,918 tokens）。',
        ],
      },
      {
        id: 'harness',
        start: 18.0,
        end: 36.0,
        label: '02 while 循环 4 步',
        labId: 'opencode',
        summary:
          '大模型本身没有任何文件或进程权限，它只是纯文本输入/输出器；真正执行命令、把输出拼回 `messages[]` 的宿主外壳叫 Harness。',
        bullets: [
          'Coding Agent 的底层骨架就是一个 4 步 `while` 循环：吐 `tool_call` → Harness 本地执行 → 追加进 `messages[]` → 整段历史再发模型。',
        ],
      },
      {
        id: 'mystery',
        start: 36.0,
        end: 56.0,
        label: '03 成本差异与 6 集路线',
        labId: 'cost',
        summary:
          '同样一套 `while` 循环与同一题目，模糊拉扯 160 步烧掉 `4,525,053t`（`$0.1590`），而 SPEC + `AGENTS.md` 全周期 38 步仅 `71,781t`（`$0.0076`，差出 63.0×）。',
        bullets: [
          '全课 EP 01–05 全在浏览器基于真实录 JSON 对照完成，EP 06 再开本地终端完成实战。',
        ],
      },
      {
        id: 'map',
        start: 56.0,
        end: 66.0,
        label: '04 本集小结',
        labId: 'map',
        summary:
          '梳理 Agent 两个核心结论，点击 6 集路线图任意节点可直接跳转，或进入 EP 02 拆解上下文结构。',
        bullets: [
          '模型无持久记忆，外围 Harness 负责维护状态并重传历史。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep01-q1',
        question: '当 OpenCode 修复 Bug 时，到底是谁真正执行了 `npm test` 并修改了硬盘上的代码文件？',
        options: [
          '云端大模型直接通过网络连进电脑终端执行',
          '大模型只输出结构化文本指令，由本地宿主程序 Harness 代为执行并回填结果',
          'Node.js 编译器自动监测代码变化并重写了登录路由',
        ],
        correctIdx: 1,
        explanation:
          '大语言模型只能“文字进、文字出”，真正具备读写硬盘、跑命令行和拦截权限的能力来自外层的本地宿主外壳 Harness。',
      },
      {
        id: 'ep01-q2',
        question: '在 Agent 的 4 步 `while` 循环中，为什么历史消息数组 `messages[]` 会越滚越长？',
        options: [
          '因为服务器会自动永久记住上一次工具调用的文件内容',
          '因为模型每轮都需要看到之前发过的提问、工具输出与推理轨迹才能接续决策',
          '因为 HTTP 协议限制每次必须上传整个 Git 仓库镜像',
        ],
        correctIdx: 1,
        explanation:
          '每次 `tool_result` 都会被追加进 `messages[]` 并连同前面所有历史在下一轮重新发给模型，这正是 EP 02 计费与注意力问题的源头。',
      },
    ],
  },
  {
    code: 'EP 02',
    slug: '02-context-cache',
    group: '主线 · 体验、上下文与生态',
    day: '上下文',
    title: 'EP 02：上下文的真相与账本直觉',
    shortTitle: '上下文的真相与账本直觉',
    tagline:
      '看懂无状态重发账本、90 条噪声导致的 7.1 倍思考膨胀，以及前缀缓存的 97.9% 命中与崩塌边界。',
    duration: '50 min',
    mode: '网页',
    chapters: [
      {
        id: 'ledger',
        start: 0,
        end: 25.0,
        label: '01 无状态逐轮累加',
        labId: 'cost',
        summary:
          '文字切成 Token 后通过无状态 HTTP 发送，服务端算完即忘；N 轮累计输入按等差级数 `∑[B+(t-1)Δ]` 增长，且输出与 `reasoning_tokens` 单价贵 4 倍以上。',
        bullets: [
          '以 `B=5k, Δ=1.5k` 跑 10 轮为例，累计输入达 `117.5k tokens`（无缓存 `$0.0383`）。',
          '`deepseek-flash` 参考单价：输入 `$0.27/1M` vs 输出 `$1.10/1M`。',
        ],
      },
      {
        id: 'dilution',
        start: 25.0,
        end: 50.0,
        label: '02 噪音与思考膨胀 ×7.1',
        labId: 'noise',
        summary:
          'Softmax 注意力权重总和恒为 100%；塞入 90 条无关 `npm warn` 与失败尝试后，核心代码注意力被挤薄，模型花 `7.1×` 思考预算逐条甄别。',
        bullets: [
          'Clean 组仅 `443t`、179 步思考、3.27 秒（`$0.000547`）。',
          'Noisy 组输入 `8,398t`、1,280 步思考（`7.1×`）、8.38 秒；哪怕实录里命中了 `97.5%` 缓存，总价仍涨到 `4.3×`。',
        ],
      },
      {
        id: 'cache',
        start: 50.0,
        end: 72.0,
        label: '03 前缀缓存精确匹配',
        labId: 'cache',
        summary:
          'Prompt Cache 要求严格前缀精确匹配（DeepSeek 按 64-token 块自动对齐）；只要开头第 1 行改动，后面所有块缓存命中率立刻归零。',
        bullets: [
          'B 组静态前置：Run 2 命中 `97.9%`（仅花 `$0.000367`）。',
          'A 组第 1 行插入动态时间戳：命中率暴跌至 `0.0%`，单次贵 `7.05×`。',
        ],
      },
      {
        id: 'end',
        start: 72.0,
        end: 78.0,
        label: '04 三条铁律与下集预告',
        labId: 'cache',
        summary: '静态前置、动态追加末尾、最小充分上下文——是写好 Agent 与降低 API 账单的三条基础规范。',
        bullets: [
          '下集（EP 03）揭示当 Agent 跑入自动循环后，外层 Harness 如何靠护栏保住这些指标。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep02-q1',
        question: '假设你在第 5 轮修改了 System Prompt 的第 1 行，之后第 6～20 轮不再改动它。前缀缓存会发生什么？',
        options: [
          '第 5～20 轮全部永久失效，命中率永远 0%',
          '只有第 5 轮失效；从第 6 轮起会按新前缀重新写入并命中缓存',
          '因为前 4 轮已经缓存过，第 5 轮仍会保持 90% 以上命中',
        ],
        correctIdx: 1,
        explanation:
          '单次改动只破坏当轮前缀匹配，新前缀计算完后会立刻被缓存下来；只有“每轮都在头部变化”的动态字段（如实时时间戳）才会导致连续 0% 命中。',
      },
      {
        id: 'ep02-q2',
        question: '为什么在修复 Bug 时往上下文里塞入 90 条无关 `npm warn` 会让模型思考步数暴增 7.1 倍？',
        options: [
          '因为模型看到 warn 会自动在云端触发重编译',
          'Softmax 注意力总预算固定为 100%，大量噪声把关键代码分到的权重挤薄，迫使模型额外推理排错',
          '因为 DeepSeek 对含 warn 的请求强制开启了最高思考档',
        ],
        correctIdx: 1,
        explanation:
          '自注意力权重分配总和恒为 100%，无关噪声越多，关键报错信号被稀释得越厉害，模型只能烧更多 `reasoning_tokens` 逐条甄别。',
      },
    ],
  },
  {
    code: 'EP 03',
    slug: '03-agent-harness',
    group: '主线 · 体验、上下文与生态',
    day: '生态',
    title: 'EP 03：驾驭 Agent 工具生态与安全边界',
    shortTitle: '驾驭 Agent 工具生态与安全边界',
    tagline:
      '解剖 10 行护栏省 62%、MCP 前缀税 vs. 局部 Diff、4 级工具阶梯，以及间接注入与 Frame 4 防火墙警示。',
    duration: '75 min',
    mode: '网页',
    chapters: [
      {
        id: 'guard',
        start: 0,
        end: 20.0,
        label: '01 输出截断护栏',
        labId: 'mini',
        summary:
          '实测 `03-mini-agent`：截断 200 行 `[DEBUG]` 冗余日志（`22,748` 字符）并锁死路径与步数后，即使探索多跑了几轮（7 轮 vs 4 轮），总 Token 仍暴降 `62%`。',
        bullets: [
          '无护栏 `broken`：4 轮 `30,543t`（`$0.003735`）；加 10 行护栏 `safe`：7 轮仅 `11,524t`（`$0.001692`）。',
        ],
      },
      {
        id: 'mcp',
        start: 20.0,
        end: 40.0,
        label: '02 Harness 开销与局部补丁',
        labId: 'harness',
        summary:
          '同题同模型公平对比：关闭冗余扩展的纯净 `Pi` 首轮仅 `1,660t`、总耗 `15,900t`（`$0.0018`，省 53% Token）；内置全功能套件的 `OpenCode` 首轮 `5,212t`、总耗 `33,918t`（`$0.0013`）。',
        bullets: [
          '关闭闲置 MCP/扩展能直接砍掉首轮“前缀税”；改代码用局部补丁（Unified Diff）而非整文件重写。',
        ],
      },
      {
        id: 'ladder',
        start: 40.0,
        end: 60.0,
        label: '03 工具阶梯与检索边界',
        labId: 'search',
        summary:
          '工具选型坚持 L1 CLI/文件 > L2 受控修改 > L3 Web Search（裁剪正文仅增 `1,201t` 纠偏 Node v26）> L4 视觉 GUI。',
        bullets: [
          '36,702 B 原始 HTML 直接塞入近似 11,469 tokens 噪音，剥离标签后仅需 +1,201 tokens 即可补齐时效。',
        ],
      },
      {
        id: 'gui',
        start: 60.0,
        end: 82.0,
        label: '04 安全边界与 GUI 误点',
        labId: 'cu',
        summary:
          '理解 `messages[]` 单通道带来的“间接提示词注入”，以及 `03-computer-use.json` 第 4 帧 Windows 防火墙弹窗下模型盲目点击 `(651, 378)` 放行的真实事故。',
        bullets: [
          '原任务目标只是将代理端口从旧默认 `7890` 改为 `8888`，视觉模型却无法区分业务界面与系统安全弹窗。',
          'GUI Agent 必须运行在沙盒虚拟机内，并在授权、删库等动作前强制停下等人工确认。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep03-q1',
        question: '为什么同一个跨文件修 Bug 任务在同模型下，关闭闲置扩展的纯净 Pi（15,900t）比自带全套工具的 OpenCode（33,918t）总 Token 少了 53%？',
        options: [
          '因为 Pi 对每行代码都自动跳过了单测运行',
          '因为未挂载额外 MCP 与冗余插件时，Pi 首轮系统与工具定义前缀仅 1,660t（OpenCode 为 5,212t），每轮重发的历史前缀体积更轻',
          '因为 OpenCode 强制开启了最高思考档',
        ],
        correctIdx: 1,
        explanation:
          '每个启用但未使用的工具/MCP 说明都会作为固定前缀伴随整段会话逐轮重发；只保留必需工具才能压低首轮与全周期上下文体积。',
      },
      {
        id: 'ep03-q2',
        question: '在 Computer Use 第 4 帧突然弹出 Windows 防火墙授权窗口时，正确的 Harness 设计应当怎么做？',
        options: [
          '让视觉模型直接点击「允许访问」继续改端口 8888',
          '提前将窗口坐标放大 2 倍后重新截图重试',
          '触发权限门禁暂停执行并交由人类审批确认，同时把 GUI 环境隔离在虚拟机/容器中',
        ],
        correctIdx: 2,
        explanation:
          '视觉模型把安全弹窗视为普通按钮并直接输出 `(651, 378)` 放行坐标；高危系统授权绝不能交由模型自主决定。',
      },
    ],
  },
  {
    code: 'EP 04',
    slug: '05-extensions',
    group: '主线 · 进阶、底层与实战',
    day: '进阶',
    title: 'EP 04：多模态 Eval、代码画图与 Workflow',
    shortTitle: '多模态 Eval、代码画图与 Workflow',
    tagline: '15 图强类型 Eval 调优（2/15 → 15/15）、用代码写精确动态图表，以及 3 步确定性流水线状态机。',
    duration: '45 min',
    mode: '网页',
    chapters: [
      {
        id: 'eval',
        start: 0,
        end: 22.0,
        label: '01 批量看图评测',
        labId: 'vision',
        summary:
          '建立“固定样本 + 标准真值 + 自动硬判分”三件套，把 15 张多模态图片严格解析从 v1 的 `2/15`（13 张因输出代码块被严格 `JSON.parse` 拒收）提升到 v2 的 `15/15`（费用反降至 `$0.0079`）。',
        bullets: [
          '注意局限：`#03` 报错截图含密钥时，仍需在 Schema 中显式规定 `has_secret` 布尔字段边界。',
        ],
      },
      {
        id: 'codevis',
        start: 22.0,
        end: 42.0,
        label: '02 代码驱动可视化',
        labId: 'visual',
        summary:
          '技术架构图、数学曲线与参数联动交互图应把布局与渲染代码固化在前端组件或模板前缀中，让模型只输出结构化 JSON 数据，保住 Prefix Cache。',
        bullets: ['代码产物 100% 确定性可控，修改一条公式只需编辑源码或 JSON 载荷。'],
      },
      {
        id: 'workflow',
        start: 42.0,
        end: 58.0,
        label: '03 确定性 Workflow',
        labId: 'workflow',
        summary:
          '步骤固定、成本和质量必须可控的生产流程，不能让自由 Agent 漫游，而应由确定性 TS 状态机控制节点流转与有限打回。',
        bullets: [
          '实录 `parseBudget` 流水线：Node 3 在 `#4` 检出 `$1,,000` 正则漏洞返回 `approved: false` 打回重写，于 `#6` 通过（`$0.0167`）。',
        ],
      },
      {
        id: 'end',
        start: 58.0,
        end: 68.0,
        label: '04 本集小结',
        labId: 'vision',
        summary: '用 Eval 量化 Prompt、用代码保图表精度、用状态机锁住固定生产线。',
        bullets: [
          '下集（EP 05）分析模型底层成本账单：词表倍率、GPU 显存 KV Cache、带宽与 Reasoning 预算。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep04-q1',
        question: '在 15 图多模态 Eval 中，为什么 Prompt v1 已经写明了 5 个英文枚举值，严格 `JSON.parse` 打分却只有 2/15？',
        options: [
          '模型完全看不懂图片里的内容',
          'v1 未明确禁止 Markdown 代码块包裹，模型在 13 张图上习惯性输出了 ```json ... ``` 围栏，导致下游严格 `JSON.parse` 拒收',
          '因为测试图 `#03` 里含有假密钥触发了服务器熔断',
        ],
        correctIdx: 1,
        explanation:
          '很多生产故障不是模型“不懂分类”，而是提示词没锁死纯 JSON 禁包裹与边界规则，下游严格反序列化直接失败。',
      },
      {
        id: 'ep04-q2',
        question: '以下哪种场景最适合“确定性 Workflow 状态机”而不是让自由 Agent 自己循环决策？',
        options: [
          '未知新项目的跨文件报错排查',
          '发票识别 → 规则提取 → 合规复核打回重写（步骤固定且要求成本可预期）',
          '在空仓库里探索陌生的第三方 SDK 写法',
        ],
        correctIdx: 1,
        explanation:
          '未知探索靠自由 Agent 的 `while` 机动性；步骤固定、要卡死打回次数与单次预算的生产任务必须用代码写死状态机。',
      },
    ],
  },
  {
    code: 'EP 05',
    slug: '01-llm-basics',
    group: '主线 · 进阶、底层与实战',
    day: '底层',
    title: 'EP 05：底层硬核解密 · 词表、GPU 与盲测',
    shortTitle: '底层硬核解密 · 词表、GPU 与盲测',
    tagline:
      '用真实经验作锚点拆透 BPE 词表、四代演进、GPU 算力/容量/带宽、KV Cache OOM 与 4 题盲测偏见。',
    duration: '75 min',
    mode: '网页',
    chapters: [
      {
        id: 'bpe',
        start: 0,
        end: 22.0,
        label: '01 词表与 Token 倍率',
        labId: 'tok',
        summary:
          '模型不直接读汉字，而是通过 BPE 词表映射为整数 Token ID；同一 69 字中文需求，DeepSeek 仅 `42t`、`o200k` 为 `50t`，而旧代 `cl100k` 拆碎片高达 `76t`（较 o200k 多 +52%，较 DeepSeek 多 +81%）。',
        bullets: [
          '旧代词表的 UTF-8 碎片切分会直接放大 EP 02 里算出的每轮输入账单。',
        ],
      },
      {
        id: 'oom',
        start: 22.0,
        end: 44.0,
        label: '02 显存与 KV Cache 爆表',
        labId: 'moe',
        summary:
          '128K 长对话的 KV Cache 达 `32.0 GB`，加上 `18.0 GB` 权重直接撑爆 `24 GB` 显卡；而 EP 02 前缀缓存打折，正是因为服务器直接复用了算好的这层 KV 矩阵。',
        bullets: [
          '长上下文不是免费的：序列长度 `seq_len` 线性推高 KV 显存占用。',
        ],
      },
      {
        id: 'gpu',
        start: 44.0,
        end: 64.0,
        label: '03 带宽瓶颈与 MoE 激活',
        labId: 'moe',
        summary:
          'Decode 阶段受显存带宽限制：每生成 1 个 Token 都要读取全部激活权重，因此吐字速度 `TPS ≈ 显存带宽 ÷ 单 Token 激活权重体积`；Q4 量化和 MoE（671B 总参数仅激活 37B）显著降低访存成本。',
        bullets: [
          '32B FP16 约 64GB，Q4 约 18GB；671B MoE 虽占 377GB 总显存但单步只读约 20.8GB 激活参数。',
        ],
      },
      {
        id: 'blind',
        start: 64.0,
        end: 92.0,
        label: '04 Reasoning 与盲测揭晓',
        labId: 'blind',
        summary:
          '避开 `max_tokens: 350` 被思考链吃光正式输出的陷阱，并用盲测 Q4 的真实三方账单（A `$0.0090` 对 / B `$0.0109` 错 / C `$0.0138` 对）看懂“Arena 排版滤镜”“Pro 低思考也翻车”与隐形思考成本。',
        bullets: [
          'Q4（Node V8 微任务排序 `1→2→4→5→6→3:Y`）实测反转：Slot B（Pro low + 极简提示）仅 149 字却答错（误判 `3:Y` 在 `6` 前）且耗时最慢 `93.1s`（`$0.0109`）；Slot A（Flash low + 排版诱导）答对且最省最快（`29.6s` / `$0.0090`），却膨胀到 4,280 字；Slot C（Flash high）902 字答对但烧了 `12,031` 隐藏思考（`$0.0138`）。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep05-q1',
        question: '为什么 32B Q4 模型权重只占 18.0 GB（小于 24 GB），把上下文拉到 128K 时仍然会 OOM 崩溃？',
        options: [
          '因为 Q4 量化文件会在运行时自动解压回 64 GB',
          '因为对话历史生成的 KV Cache 随上下文长度线性膨胀到 32.0 GB，总需求达到 50.0 GB',
          '因为 BPE 词表本身需要占用 12 GB 显存',
        ],
        correctIdx: 1,
        explanation:
          '显存必须同时放下固定模型权重与动态增长的 KV 草稿记忆（18G + 32G = 50G > 24G），这层 KV 也是云端实现 Prefix Cache 复用的物理载体。',
      },
      {
        id: 'ep05-q2',
        question: '在盲测 Q4 实录中，关于最终只输出 149 个字符的 Slot B（Pro low）与 902 字符的 Slot C（Flash high），哪项发现符合真实记录？',
        options: [
          'Slot B 不仅字数最短，而且答对了唯一正确的微任务顺序',
          'Slot B 虽然只输出 149 字看似利落却答错了执行顺序且最慢（93.1s / $0.0109），而 Slot C 答对但 12,031 个隐藏 `reasoning_tokens` 使单题成本升至 $0.0138',
          '三个槽位的思考 Token 数量完全一致，差异只在于网络波动',
        ],
        correctIdx: 1,
        explanation:
          '盲测不能只看表面排版或模型徽章：Pro 在 low 档面对 `async finally` 微任务陷阱也会误判（漏算二次解包），而 high 档即使答案只有 902 字，隐藏思考账单依然占大头（12,031t）。',
      },
    ],
  },
  {
    code: 'EP 06',
    slug: '04-build-with-agent',
    group: '主线 · 进阶、底层与实战',
    day: '实战',
    title: 'EP 06：终极实战 · 在本地终端做出真项目',
    shortTitle: '终极实战 · 在本地终端做出真项目',
    tagline: '概率抽签闭环、Vibe 63 倍全周期差距复盘、5 轮止损、Slopsquatting 防护与 AGENTS.md 上手实战。',
    duration: '90 min',
    mode: '本地终端',
    chapters: [
      {
        id: 'race',
        start: 0,
        end: 18.0,
        label: '01 模型分级与成本边界',
        labId: 'radar',
        summary:
          '总结前 5 集的成本边界：日常编码用 Flash + 规范 + 测试即可稳定收工（如 OpenCode 修 Bug 仅 `$0.0013`），高配 Pro/Reasoning 仅留给关键架构设计或疑难定位。',
        bullets: [
          '没有规范约束时，直接堆高配模型同样容易跑偏并产生 3 倍以上耗时和开销。',
        ],
      },
      {
        id: 'verify',
        start: 18.0,
        end: 38.0,
        label: '02 概率衰减与 Diff 找错',
        labId: 'verify',
        summary:
          '每步 82% 把握连跑 10 步仅剩 `13.7%` 全对率，必须靠单测把关；在 10 行 Diff 互动演练中定位把 401 错写成 200 的隐藏逻辑缺陷。',
        bullets: [
          '测试变绿不等于修对，人类必须核对状态码、入参边界与断言是否被篡改。',
        ],
      },
      {
        id: 'habits',
        start: 38.0,
        end: 56.0,
        label: '03 SPEC 切片与 5 轮止损',
        labId: 'vibe',
        summary:
          '`04-vibe-disaster` 3 轮模糊追问全周期烧掉 `4,525,053t`（`$0.1590`）；`04-spec-success` 用 `SPEC.md` 边界先行 + Git 存档 + `AGENTS.md` 全周期仅 `71,781t`（`$0.0076`，差 63.0×）。',
        bullets: [
          '同一 Bug 绕过 5 轮仍不收敛时立刻 `git checkout` 回滚并新开空白会话。',
        ],
      },
      {
        id: 'safety',
        start: 56.0,
        end: 72.0,
        label: '04 15–30 行 AGENTS.md',
        labId: 'race',
        summary:
          '在根目录放置 15–30 行 `AGENTS.md`（约定 ESM、CLI 契约与测试命令），配合 30 秒 Diff 三步验收法：先看测试、再核文件范围、最后精读关键逻辑行。',
        bullets: [
          '04-spec-success Turn 2 第 `#25` 步实测读入简短 AGENTS.md 后一次通过全部 `node --test`。',
        ],
      },
      {
        id: 'finale',
        start: 72.0,
        end: 86.0,
        label: '05 上手清单与全课收官',
        labId: 'starter',
        summary:
          '使用 Starter Kit 命令行模板在本地 Windows / VS Code 跑通 3 个练手任务之一，完成第 6 集自测收官。',
        bullets: [
          '保留完整项目目录、`git log`、`SPEC.md` 与 `AGENTS.md` 作为日常开发工作流模板。',
        ],
      },
    ],
    quiz: [
      {
        id: 'ep06-q1',
        question: '当 Agent 修一个 Bug 连续绕了 5 轮还没修对，甚至开始改坏其他功能时，最快且最省钱的止损动作是什么？',
        options: [
          '继续在当前会话里用更严厉的语气催促“仔细思考再改一次”',
          '立刻 `git checkout` 回滚脏改动，提炼已确认事实，新开一个空白会话重新切入',
          '把 `AGENTS.md` 扩写成 500 行详尽手册塞进当前对话末尾',
        ],
        correctIdx: 1,
        explanation:
          '失败尝试越堆越多会把自注意力严重稀释；回滚并开全新会话能够瞬间把注意力恢复到 100%，并省下后续轮次滚雪球输入账单。',
      },
      {
        id: 'ep06-q2',
        question: 'Agent 跑完改动后宣布 `node --test` 全部通过（全绿），你用 30 秒检查 `git diff` 时最该优先排除哪种假绿灯？',
        options: [
          '只检查变量命名是不是驼峰风格',
          '先查 `package.json` 有无偷装幻觉依赖，再查 `test` 文件有没有被削弱断言或跳过失败用例',
          '只查看终端最后一个 `PASS` 字符',
        ],
        correctIdx: 1,
        explanation:
          '概率模型在修不好逻辑时可能通过放宽单测断言、硬编码样例或删除报错用例来“凑绿灯”；审 Diff 先查依赖与测试文件是最有效防线。',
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
    id: 'formulas',
    badge: 'EP 02 · EP 05 · EP 06',
    title: '一、核心工程公式',
    items: [
      {
        label: '无状态多轮累计输入',
        mono: '∑(t=1..N) [B + (t-1)Δ]',
        detail: '每轮都在重发整段历史；输出与 reasoning_tokens 单价通常为输入的 3～5 倍。',
      },
      {
        label: '推理吐字上限 (Decode)',
        mono: 'TPS ≈ 显存带宽 ÷ 激活权重GB',
        detail: 'Decode 阶段受显存带宽限制；MoE（如 671B/37B）因每字搬运权重少而高速低延迟。',
      },
      {
        label: 'KV Cache 显存占用',
        mono: '2 × L × n_kv × d_head × seq_len × bytes',
        detail: '随对话长度线性膨胀；云端 Prefix Cache 打 1 折正是直接复用了这层算好的 KV 矩阵。',
      },
      {
        label: '无校验多步连对概率',
        mono: 'p^k  (如 0.82^10 ≈ 13.7%)',
        detail: '必须用编译器、单测或浏览器报错闭环把模型逐步拉回确定性收敛。',
      },
    ],
  },
  {
    id: 'ladder',
    badge: 'EP 03',
    title: '二、Agent 工具 4 级阶梯',
    items: [
      {
        label: 'L1 · 本地文件与 Shell CLI（首选）',
        detail: '<50ms 确定返回，配局部 Diff 补丁与 25 行日志头尾截断。',
      },
      {
        label: 'L2 · Web Search / Fetch 裁剪',
        detail: '补全版本截止后文档，务必剥离 HTML 冗余标签后再注入上下文。',
      },
      {
        label: 'L3 · Playwright / DevTools DOM',
        detail: '读取实时 DOM 与 Console 报错（`verify-ui.mjs` 可直接复用 Windows Edge）。',
      },
      {
        label: 'L4 · Computer Use 视觉 GUI（兜底）',
        detail: '仅用于无 CLI 老软件；必须隔离在虚拟机/容器，遇权限弹窗强制停下等人类确认。',
      },
    ],
  },
  {
    id: 'routing',
    badge: 'EP 05',
    title: '三、模型路由与思考配额原则',
    items: [
      {
        label: '日常编码 / 修小 Bug / 脚本',
        detail: '优先选快模型 + 适中思考档（实录 Slot C `Flash high` 仅 `$0.0020`，快且稳）。',
      },
      {
        label: '复杂架构 / 并发疑难 / 终审',
        detail: '再切强推理重模型（Pro high），且注意防范“隐形思考税”（`reasoning_tokens` 按输出计费）。',
      },
      {
        label: '配额截断硬红线',
        detail: '`max_tokens` 包含思考草稿；设过小（如 350）会导致正式输出返回空串。',
      },
    ],
  },
  {
    id: 'habits-safety',
    badge: 'EP 06',
    title: '四、5 条实战习惯 & 30 秒 Diff 审查法',
    items: [
      {
        label: '开工四步节拍',
        detail: '① 半页 `SPEC.md`（写清“不做什么”）→ ② 最小切片 `v0` → ③ 先定 `node --test` → ④ 勤 `git commit`。',
      },
      {
        label: '5 轮止损闸门',
        detail: '同一 Bug 绕 5 轮未收敛，立刻 `git checkout` 回滚并新开空白会话重切上下文。',
      },
      {
        label: 'AGENTS.md 与安全红线',
        detail: '家规控制在 15–30 行置于仓库根目录（静态前置保缓存）；防 Slopsquatting 幻觉包、禁读 `.env`。',
      },
      {
        label: '30 秒扫 Diff 三步顺序',
        detail: '先看 `package.json` 防偷装包 → 再看 `test` 文件防削弱断言 → 最后核对核心控制流与边界。',
      },
    ],
  },
];

export const CHEAT_SHEET_MARKDOWN = `# AI 工程周末实战 · 一页工程速查卡

## 一、核心工程公式
- **无状态多轮累计输入**：\`∑(t=1..N) [B + (t-1)Δ]\`（输出与 \`reasoning_tokens\` 单价为输入 3～5×）
- **Decode 吞吐上限**：\`TPS ≈ 显存带宽 ÷ 激活权重GB\`（MoE 每字搬运权重少、速度快）
- **KV Cache 显存**：\`2 × L × n_kv × d_head × seq_len × bytes\`（Prefix Cache 省钱正是复用算好的 KV）
- **多步概率衰减**：\`0.82^10 ≈ 13.7%\` → 必须用客观测试闭环纠偏

## 二、工具 4 级优先级阶梯
1. **L1 CLI / 文件 / grep**（首选，局部 Unified Diff + 长日志头尾截断）
2. **L2 Web Search / Fetch 去噪**（剥 HTML 标签后再注入）
3. **L3 DOM / Playwright**（拿结构化前端状态与报错）
4. **L4 视觉 GUI**（最后兜底，必须沙盒隔离 + 授权人工确认）

## 三、五条实战习惯与安全审查
1. **半页 SPEC.md 先行**：目标、I/O 契约、验收命令、**明确本阶段不做什么**
2. **最小切片 v0** + **先定验收**（\`node --test\` / \`verify-ui.mjs\`）+ 勤 \`git commit\`
3. **5 轮止损闸门**：绕 5 轮不收敛立刻 \`git checkout\` 回滚并新开空白会话
4. **15～30 行 AGENTS.md**：放在静态前缀最前，既守规矩又保 97.9% 缓存命中
5. **30 秒 Diff 审查法**：先查 \`package.json\` 防 Slopsquatting 幻觉包 → 再查 \`test\` 防偷改断言 → 最后看核心逻辑；严禁触碰 \`.env\` 与密钥
`;
