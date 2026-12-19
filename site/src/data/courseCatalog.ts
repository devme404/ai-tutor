import {
  EP01_SCRIPT,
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
      '先看 OpenCode 自动修 Bug 对比网页人工搬运，剥开 Harness 的 4 步 while 循环骨架，并立下 63.0× 差距总悬念。',
    duration: '15 min',
    mode: '网页',
    chapters: [
      {
        id: 'live',
        start: EP01_SCRIPT.actMap.compare.start,
        end: EP01_SCRIPT.actMap.compare.end,
        label: '01 人工复制 vs Agent 闭环',
        labId: 'opencode',
        summary:
          '先搭建同一道 Node 登录测试报错实验条件：网页聊天框无法运行命令只能充当人肉搬运工，再验证本地 Coding Agent（`OpenCode` + `deepseek-flash`）自动跑单测、定位源码、改 3 行并一次跑绿 `3/3 PASS`。',
        bullets: [
          '实验对照：网页聊天只能给建议，真正修改并执行 `npm test` 的闭环在终端内自动完成。',
          '实录 `03-harness-opencode.json` 第 `#5` 步发现失败、`#10` 局部改 3 行、`#12/#13` 确认 `3/3 PASS`，全程 14 步仅 `33,918 tokens`（`$0.0013`）。',
        ],
      },
      {
        id: 'harness',
        start: EP01_SCRIPT.actMap.loop.start,
        end: EP01_SCRIPT.actMap.loop.end,
        label: '02 while 循环骨架',
        labId: 'opencode',
        summary:
          '拆开工具外壳：`Agent = 云端大语言模型（纯文本预测）+ 本地 Harness（循环控制与工具执行）`。模型本身碰不到硬盘，真正跑命令并把结果拼回 `messages[]` 的是外围 Harness 的 4 步 `while` 循环。',
        bullets: [
          '4 步循环骨架：拼装 `messages[]` → 模型吐出 `tool_call` JSON → Harness 本地执行并采集 stdout/stderr → 追加 `tool_result` 并重发完整历史进入下一轮。',
        ],
      },
      {
        id: 'mystery',
        start: EP01_SCRIPT.actMap['cost-map'].start,
        end: EP01_SCRIPT.actMap['cost-map'].end,
        label: '03 成本差异与 6 集路线',
        labId: 'cost',
        summary:
          '换用同一套 `while` 循环与 `Pi + deepseek-flash` 跑 Markdown 笔记检索 CLI：A 组口头模糊拉扯 160 步烧掉 `4,525,053t`（`$0.1590`），B 组半页 SPEC + 校验仅 38 步 `71,781t`（`$0.0076`，差出 `63.0×`）。',
        bullets: [
          '点击 6 集路线图任意节点可直接跳转对应实验：EP 01–05 全在浏览器基于实录 JSON 完成，EP 06 回本地终端实战兑现差距。',
        ],
      },
      {
        id: 'map',
        start: EP01_SCRIPT.actMap.summary.start,
        end: EP01_SCRIPT.actMap.summary.end,
        label: '04 本集小结',
        labId: 'map',
        summary:
          '收束本集两个基本事实：大模型不直接操作本地环境，且 `while` 循环每轮都在把不断变长的完整 `messages[]` 重新打包发往云端——顺势进入 EP 02 拆解无状态按轮重发账单如何滚雪球。',
        bullets: [
          '基本事实：外围 Harness 负责读写与执行，模型每轮都必须重读完整历史 `messages[]`。',
          '下集衔接（EP 02）：既然每轮都在无状态重发完整 `messages[]`，第 1 轮到第 10 轮的按轮计费账单到底怎么涨？',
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
      '承接 EP 01 的 while 循环重传，看懂无状态重发账本、90 条噪声导致的 7.1× 思考膨胀，以及前缀缓存的 97.9% 命中与崩塌边界。',
    duration: '50 min',
    mode: '网页',
    chapters: [
      {
        id: 'ledger',
        start: EP02_SCRIPT.actMap.resend.start,
        end: EP02_SCRIPT.actMap.resend.end,
        label: '01 多轮重发',
        labId: 'cost',
        summary:
          '承接 EP 01：HTTP 接口不保存历史状态，服务端算完即忘；第 1 到第 10 轮累计输入按等差级数 `∑[B+(t-1)Δ]` 增长，且输出与 `reasoning_tokens` 单价贵 4 倍以上。',
        bullets: [
          '以 `B=5k, Δ=1.5k` 跑 10 轮为例，第 10 轮发出时累计输入达 `117.5k tokens`（无缓存 `$0.0383`）。',
          '`deepseek-flash` 参考单价：输入 `$0.27/1M` vs 输出 `$1.10/1M`。',
        ],
      },
      {
        id: 'dilution',
        start: EP02_SCRIPT.actMap.noise.start,
        end: EP02_SCRIPT.actMap.noise.end,
        label: '02 噪声与推理',
        labId: 'noise',
        summary:
          '先立好控制变量对照（`02-noise-dilution.json`）：Clean 组只发 2 个核心文件与 3 行报错（`443t`），仅 179 步思考、3.27 秒（`$0.000547`）；再验证混入 90 条无关 `npm warn` 与错误历史后的 Noisy 组，Softmax 注意力被挤薄，输入涨至 `8,398t`、思考暴增至 1,280 步（`7.1×`）。',
        bullets: [
          'Noisy 组耗时升至 8.38 秒；哪怕实录里命中了 `97.5%` 缓存，总价仍涨到 `4.3×`。',
        ],
      },
      {
        id: 'cache',
        start: EP02_SCRIPT.actMap.cache.start,
        end: EP02_SCRIPT.actMap.cache.end,
        label: '03 前缀缓存',
        labId: 'cache',
        summary:
          '同一份 `9,150-token` 文档连问两次（`02-cache-hit.json`）：按 64-token 块从头核对时，B 组静态前置让 Run 2 命中 `97.9%`（8,960t 复用，`$0.000367`）；A 组仅在第 1 行插入动态时间戳，比对在开头断开，后续全部重算（`0.0%` 命中、`$0.002588`，贵 `7.05×`）。',
        bullets: [
          '拉长到 20 轮推演：第 5 轮只改 1 次前缀，第 6 轮起仍能重建缓存；若第 5 轮起每轮头部都变，后续 16 轮连续 0% 命中，累计多花 `2.8×`。',
        ],
      },
      {
        id: 'end',
        start: EP02_SCRIPT.actMap.summary.start,
        end: EP02_SCRIPT.actMap.summary.end,
        label: '04 本集小结',
        labId: 'quiz',
        summary:
          '从三个实验提炼三条上下文准则——无状态历史重发控输出、减少无效噪声保推理、静态内容放最前面锁住缓存；并衔接到 EP 03 揭示外层 Harness 如何用 10 行代码自动拦住冗余日志。',
        bullets: [
          '三条铁律：静态前置、动态追加末尾、最小充分上下文——同时控住 API 账单与推理质量。',
          '下集衔接（EP 03）：当 Agent 跑入自动循环后，外部 Harness 如何靠 10 行截断护栏与权限门禁保住这些指标？',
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
      '承接 EP 02 的降噪与缓存准则，实测 10 行护栏省 62%、Pi vs OpenCode 前缀税、L1–L4 工具阶梯，以及 Computer Use 第 4 帧弹窗误点警示。',
    duration: '75 min',
    mode: '网页',
    chapters: [
      {
        id: 'guard',
        start: EP03_SCRIPT.actMap['mini-guard'].start,
        end: EP03_SCRIPT.actMap['mini-guard'].end,
        label: '01 输出截断护栏',
        labId: 'mini',
        summary:
          '先搭建 `03-mini-agent` 无护栏裸跑对照：把 `22,748` 字符 `[DEBUG]` 日志全塞入 `messages[]`，4 轮耗 `30,543t`（`$0.003735`）；再验证外加 10 行护栏（头 5 行 + 尾 20 行截断 + `cwd` 锁 + 步数限制）后，单次输出压至 `1,292` 字符，7 轮仅耗 `11,524t`（`$0.001692`，省 `62%`）。',
        bullets: [
          '护栏把多轮长日志挡在 `messages[]` 之外，跑得更久反而省下 62% 上下文账单。',
        ],
      },
      {
        id: 'mcp',
        start: EP03_SCRIPT.actMap['harness-diff'].start,
        end: EP03_SCRIPT.actMap['harness-diff'].end,
        label: '02 Harness 开销与局部补丁',
        labId: 'harness',
        summary:
          '同仓库同模型（`deepseek-flash`）公平对比：关闭冗余扩展的纯净 `Pi` 首轮仅 `1,660t`，14 步总耗 `15,900t`（`$0.0018`，省 `53%` Token）；全功能 `OpenCode` 首轮 `5,212t`（`3.1×`），14 步总耗 `33,918t`（高命中缓存后 `$0.0013`）。',
        bullets: [
          '关闭闲置 MCP/扩展能砍掉每轮重传的“前缀税”；修改已有文件用局部 Diff（`edit`）而非整文件重写（`write`），避免高价输出与截断。',
        ],
      },
      {
        id: 'ladder',
        start: EP03_SCRIPT.actMap['tools-search'].start,
        end: EP03_SCRIPT.actMap['tools-search'].end,
        label: '03 工具阶梯与检索边界',
        labId: 'search',
        summary:
          '工具按 L1 只读探查 > L2 受控修改与命令 > L3 外部文档检索 > L4 跨应用扩展与 GUI 递增。面对知识截止后的 Node.js v26 变更，对比无检索基线（`115t` 误判旧参数）与整页 HTML（`36,702 B ≈ 11,469t`），裁剪去噪正文（`1,316t`、仅 `+1,201t`）多花 `$0.000080` 即准确纠偏。',
        bullets: [
          '剥离导航栏与 CSS 标签后，输入 Token 只有整页 HTML 的约 `1/9`。',
        ],
      },
      {
        id: 'gui',
        start: EP03_SCRIPT.actMap['security-cu'].start,
        end: EP03_SCRIPT.actMap['security-cu'].end,
        label: '04 安全边界与 GUI 误点',
        labId: 'cu',
        summary:
          '从文本检索升级到 L4 桌面视觉 GUI（`03-computer-use.json`）：第 1–3 帧正常推进将代理端口 `7890` 改为 `8888`；第 4 帧突发 Windows 防火墙弹窗（`is_error: true`），视觉模型无法区分业务界面与系统授权，未经询问直接点击 `(651, 378)` 放行（6 帧累计 `7,026t` / `$0.002508`）。',
        bullets: [
          '工程底线：输出必截断、网页数据不可升格为系统指令、GUI 必须隔离在沙盒虚拟机并在授权与删库前强制人工确认。',
          '下集衔接（EP 04）：把单个工具放进批量评测、交互图表与固定流水线时，如何用 Eval 与确定性 Workflow 锁死质量？',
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
    tagline:
      '承接 EP 03 的质量与边界工程，用 15 图强类型 Eval（2/15 → 15/15）、代码驱动可视化与 3 节点确定性 Workflow 收口可控编排。',
    duration: '45 min',
    mode: '网页',
    chapters: [
      {
        id: 'eval',
        start: EP04_SCRIPT.actMap['vision-eval'].start,
        end: EP04_SCRIPT.actMap['vision-eval'].end,
        label: '01 批量看图评测',
        labId: 'vision',
        summary:
          '承接 EP 03：先搭建“15 张脱敏截图 + 5 类英文枚举与 `has_secret` 真值表 + 严格 `JSON.parse()` 硬判分”评测基准，再验证 v1 漏写禁代码块规则导致 13 张被围栏拒收仅 `2/15` 通过，补齐 3 行硬约束后 v2 达到 `15/15`（费用反降至 `$0.0079`）。',
        bullets: [
          '注意边界：`#03` 报错截图含假密钥时，须在 Schema 中显式约束 `has_secret` 布尔字段边界与 `other` 兜底。',
        ],
      },
      {
        id: 'codevis',
        start: EP04_SCRIPT.actMap['code-visual'].start,
        end: EP04_SCRIPT.actMap['code-visual'].end,
        label: '02 代码驱动可视化',
        labId: 'visual',
        summary:
          '对照反模式（生图模型文字易糊，或让 LLM 每次重写整份 HTML 把 Prefix Cache 打穿到 `25%`）与正确模式：把确定性渲染引擎固化在固定系统前缀中，模型只输出轻量 JSON 数据载荷。',
        bullets: [
          'Prefix Cache 稳步升至 `85%` 且零布局漂移，修改一条公式只需改源码或 JSON 载荷。',
        ],
      },
      {
        id: 'workflow',
        start: EP04_SCRIPT.actMap.workflow.start,
        end: EP04_SCRIPT.actMap.workflow.end,
        label: '03 确定性 Workflow',
        labId: 'workflow',
        summary:
          '步骤固定且要求质量可控的 `parseBudget` 生产流水线，用 TypeScript 状态机固定「Spec 拆解 → 代码生成 → 独立严格审查」3 节点：Step `#4` 检出 `[\\d,]*` 放行 `$1,,000` 与 `NaN` 抛 `TypeError` 返回 `approved: false` 打回重写，Step `#6` 补全 `typeof` 守卫后通过（`$0.0167`）。',
        bullets: [
          '不靠自由 Agent 漫游或单次碰运气，流转路线与打回上限全由代码状态机锁死。',
        ],
      },
      {
        id: 'end',
        start: EP04_SCRIPT.actMap.summary.start,
        end: EP04_SCRIPT.actMap.summary.end,
        label: '04 本集小结',
        labId: 'quiz',
        summary:
          '收束三种编排模式选型矩阵：单次 Prompt+Schema 适合看图打标（`15/15`）、自由 Agent 适合未知探索、确定性 Workflow 适合固定产线（2 轮收敛）；顺势进入 EP 05 拆解模型底层账单真相。',
        bullets: [
          '下集衔接（EP 05）：为什么中文词表会让输入翻倍、EP 02 前缀缓存背后的 GPU KV Cache 是什么，以及盲测 Q4 的隐形 Reasoning 税？',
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
      '承接 EP 04 的底层账单三问，拆透 BPE 词表倍率、GPU 显存 KV Cache OOM、带宽与 MoE 激活，以及 Q4 盲测里的隐形 Reasoning 税。',
    duration: '75 min',
    mode: '网页',
    chapters: [
      {
        id: 'bpe',
        start: EP05_SCRIPT.actMap.tokenizer.start,
        end: EP05_SCRIPT.actMap.tokenizer.end,
        label: '01 词表与 Token 倍率',
        labId: 'tok',
        summary:
          '模型不直接读汉字，而是通过 BPE 词表切分为整数 Token ID；实测同一 `69` 字中文规格，DeepSeek 词表仅 `42t`、`o200k` 为 `50t`（`+19%`），而旧代 `cl100k` 退化成 UTF-8 碎片高达 `76t`（较 DeepSeek 多 `+81%`、较 o200k 多 `+52%`）。',
        bullets: [
          '旧代词表的碎片切分会直接放大 EP 02 里算出的每轮输入账单，决定上下文送进显卡前的初始体积。',
        ],
      },
      {
        id: 'oom',
        start: EP05_SCRIPT.actMap['kv-oom'].start,
        end: EP05_SCRIPT.actMap['kv-oom'].end,
        label: '02 显存与 KV Cache 爆表',
        labId: 'moe',
        summary:
          '`32B Q4` 权重固定占 `18.0 GB`，装进 `24 GB` 显卡后仅剩 `6.0 GB` 动态空间：4K 上下文 KV 仅 `1.0 GB`（总 `19.0 GB` 安全），拉到 32K 时 KV 涨到 `8.0 GB`（总 `26.0 GB` 触发 OOM），拉到 128K 时 KV 暴涨至 `32.0 GB`（总 `50.0 GB` 严重 OOM）。',
        bullets: [
          'EP 02 前缀缓存打 1 折的物理真身，正是云端直接复用了算好的这层 KV 中间矩阵。',
        ],
      },
      {
        id: 'gpu',
        start: EP05_SCRIPT.actMap['tps-moe'].start,
        end: EP05_SCRIPT.actMap['tps-moe'].end,
        label: '03 带宽瓶颈与 MoE 激活',
        labId: 'moe',
        summary:
          'Decode 阶段每吐 1 个字都要搬运全部激活权重，吐字速度卡在 `TPS ≈ 显存带宽 ÷ 单 Token 激活权重`：32B FP16 每字搬运 `~64.0 GB`；32B Q4 压到 `18.0 GB` 提速约 `3.5×`；671B MoE 总权重 `~377.4 GB` 但每字仅激活 37B（`~20.8 GB`，仅 `5.5%` 参数），实现高速吐字。',
        bullets: [
          '总参数决定部署显存门槛，每 Token 激活权重体积决定实际生成速度上限。',
        ],
      },
      {
        id: 'blind',
        start: EP05_SCRIPT.actMap['effort-blind'].start,
        end: EP05_SCRIPT.actMap['effort-blind'].end,
        label: '04 Reasoning 与盲测揭晓',
        labId: 'blind',
        summary:
          '用盲测 Q4（Node V8 微任务排序 `1→2→4→5→6→3:Y`）的三方实录与 `max_tokens: 350` 截断实验揭开输出端隐形账单，并衔接到 EP 06 回到本地终端兑现 EP 01 的 `63.0×` 差距悬念。',
        bullets: [
          'Q4 盲测揭晓：Slot B（Pro low）仅 `149` 字看似利落却答错且最慢 `93.1s`（`$0.0109`）；Slot A（Flash low）答对且最快最省（`29.6s` / `$0.0090`），却被提示诱导到 `4,280` 字；Slot C（Flash high）`902` 字答对但烧掉 `12,031` 隐藏思考（`$0.0138`）。',
          '配额硬红线：`max_tokens` 设死 `350` 且开高思考时，`reasoning_tokens` 先吃满 `348/350` 触发 `finish_reason: "length"`，导致可见正文 `content: ""` 完全为空；下一集（EP 06）回终端收官实战。',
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
    tagline:
      '兑现 EP 01 的 63.0× 悬念：SPEC 切片与 5 轮止损、概率衰减与 Diff 找错、15 行 AGENTS.md、模型路由清单与 3 选 1 本地实战收官。',
    duration: '90 min',
    mode: '本地终端',
    chapters: [
      {
        id: 'race',
        start: EP06_SCRIPT.actMap['spec-gate'].start,
        end: EP06_SCRIPT.actMap['spec-gate'].end,
        label: '01 揭晓 63× 与 SPEC 切片',
        labId: 'race',
        summary:
          '回到本地终端兑现 EP 01 悬念：同用纯净 `Pi + deepseek-flash` 完成 Markdown 笔记检索 CLI，A 组 `04-vibe-disaster` 靠口头模糊催改返工 3 轮写出 `88KB` 脚本，全周期 `160` 步烧掉 `4,525,053t`（`$0.1590`）；B 组 `04-spec-success` 先写半页 `SPEC.md` 边界 + `v0` Git 存档 + `node --test`，`38` 步仅 `71,781t`（`$0.0076`，差 `63.0×`，节省 `98.4%`）。',
        bullets: [
          '5 轮止损闸门：同一 Bug 绕过 5 轮仍不收敛时立刻 `git checkout` 回滚并新开空白会话。',
        ],
      },
      {
        id: 'verify',
        start: EP06_SCRIPT.actMap['prob-diff'].start,
        end: EP06_SCRIPT.actMap['prob-diff'].end,
        label: '02 概率衰减与 Diff 找错',
        labId: 'verify',
        summary:
          '无单测把关时每步 `82%` 把握连乘迅速衰减（1 轮 `82.0%` → 5 轮 `37.1%` → 10 轮 `0.82^10 ≈ 13.7%`）；即便测试变绿也需防范弱断言“假绿灯”（Reward Hacking），在 10 行 Diff 互动排查中抓出第 6 行鉴权失败 `!authed.ok` 时错写 `status(200)` 的逻辑漏洞。',
        bullets: [
          '测试全绿不等于契约修对，人类必须核对状态码、入参边界与断言是否被削弱。',
        ],
      },
      {
        id: 'starter',
        start: EP06_SCRIPT.actMap['agents-diff'].start,
        end: EP06_SCRIPT.actMap['agents-diff'].end,
        label: '03 AGENTS.md 与 30s 审查',
        labId: 'starter',
        summary:
          '在根目录放置 `15–30` 行 `AGENTS.md`（约定纯 ESM、`--json` 契约与 `node --test` 命令，静态前置保缓存；`04-spec-success` Turn 2 第 `#24–#25` 步实测读入后一次通过全部单测），配合 30 秒 Diff 三步法做最后一道人工安检。',
        bullets: [
          '30 秒 Diff 三步验收法：① 先查 `package.json` 防 Slopsquatting 幻觉包 → ② 再查 `test` 文件防削弱断言 → ③ 最后精读核心分支与状态码边界。',
        ],
      },
      {
        id: 'tier',
        start: EP06_SCRIPT.actMap['tier-cost'].start,
        end: EP06_SCRIPT.actMap['tier-cost'].end,
        label: '04 实战模型路由清单',
        labId: 'race',
        summary:
          '总结前 5 集实测账单的分级路由清单：反模式是全任务硬堆 Pro + High（单次 `$0.011~$0.018`，EP 05 Q4 中 `Pro (low)` 耗时 `93.1s` 仍答错）；日常 90% 编码用主力 Flash + `SPEC.md` + `AGENTS.md` + `node --test`（单次 `$0.0013~$0.0076`），高价 Pro 仅留给复杂架构拆解与并发疑难排障。',
        bullets: [
          '没有规范与单测闭环时，盲目换贵模型只会成倍放大多轮循环账单与耗时。',
        ],
      },
      {
        id: 'finale',
        start: EP06_SCRIPT.actMap['starter-finale'].start,
        end: EP06_SCRIPT.actMap['starter-finale'].end,
        label: '05 3 选 1 实战与收官',
        labId: 'missions',
        summary:
          '全部 6 集工程原则闭环完毕：打开 Windows Terminal（Node.js 22+ & Git），使用 Starter Kit 工具包从 3 个真实练手项目中任选 1 个跑通 `node --test` 闭环，完成第 6 集最终自测与 15 分钟复盘。',
        bullets: [
          '3 选 1 选题：课程表与 DDL 冲突检查 / Markdown 笔记检索与 Tag 统计 / AI API 账单日志与缓存省钱计算。',
          '保留 `git log`、`SPEC.md`、`15 行 AGENTS.md` 与对话导出作为日常开发模板。',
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
