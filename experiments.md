# AI 周末实战手册：实验设计与录制规范（v2）

> 配套总设计文档见：[doc.md](./doc.md)
> 适用施工顺序：作者先在本地按本文档录完所有实验产物并存入 `site/src/fixtures/` 与 `site/public/assets/`，再围绕真实数据搭建纯静态前端组件。

---

## 0. 录制总原则与统一前置准备

### 0.1 录制前作者必须锁定的 3 件事

1. **统一 API 网关与测试模型**：确定发给读者的 API 通道（Base URL + Key），并顺手测一下该网关是否允许浏览器直连 CORS（决定模块二 Cache 实测和模块五 Eval 是否在前端开 Live 按钮；就算不开，全部 Replay 也已自足）。
2. **模块四唯一推荐 Agent**：在纯 Windows（无 WSL2、Git Bash + Windows Terminal）下亲自实测 **OpenCode** 与 **Pi**，只选出 **1 个**最稳定、配置最顺手的作为模块四给读者装的唯一工具（对比留在实验 6A 里看录制结果）。
3. **固定定价与时间戳**：所有实验在 1～2 天内集中录制，统一记录各模型当时的输入/缓存读取/输出单价，写入 `site/src/data/ecosystem-snapshot.json` 并在前端标注日期。

### 0.2 跨厂商 `usage` 字段归一规范

不同厂商返回的缓存字段名称不同（OpenAI 为 `prompt_tokens_details.cached_tokens`，DeepSeek 为 `prompt_cache_hit_tokens`，Anthropic 为 `cache_read_input_tokens` / `cache_creation_input_tokens`）。

录制脚本保存指标时必须**同时保留两份数据**：
* `raw_usage`：原封不动保存厂商返回的原始 JSON（前端负责原样高亮展示，证明数据真实）。
* `normalized_usage`：前端计算进度条、对比柱状图和总费用时统一读取的归一对象：

```ts
export interface NormalizedUsage {
  input_tokens: number;          // 总输入 Token（含缓存命中部分）
  cached_tokens: number;         // 命中的缓存 Token 数（未命中为 0）
  cache_write_tokens?: number;   // 仅 Anthropic 显式缓存写入时存在
  output_tokens: number;         // 输出 Token（含 reasoning_tokens 如有）
  reasoning_tokens?: number;     // 思考模型内部推理 Token
  cost_usd: number;              // 按录制日单价折算的总费用
  ttft_ms: number;               // 首字延迟（毫秒）
  total_ms: number;              // 整次请求总耗时（毫秒）
}
```

### 0.3 隐私与脱敏规则（入库前必查）

* **绝对禁止出现真实凭证**：全文检索 `sk-`、`Bearer `、`API_KEY`、`Authorization`，替换为占位符（如 `sk-***REDACTED***`）。
* **路径脱敏**：Windows 本地绝对路径 `C:\Users\<你的用户名>\...` 统一替换为 `C:\Users\student\...` 或工作区相对路径。
* **截图脱敏**：实验 6C（Computer Use）与实验 8A（15 张杂图）中，若出现真实桌面通知、个人微信/邮箱标题、真实账单姓名或学号，必须先做模糊/马赛克打码再放入 `site/public/assets/`。

---

## 1. 全站统一 `TraceEvent` JSON 数据规范

模块三和模块四的所有轨迹展示（50 行 vs. 60 行 Agent、OpenCode vs. Pi、模块四正反实战、Computer Use 帧回放）共用前端同一个「统一轨迹查看器」组件，严禁为每个实验单写一套解析格式。

### 1.1 TypeScript Schema 定义

```ts
export interface TraceDocument {
  id: string;
  title: string;
  subtitle: string;
  kind: 'mini-agent' | 'harness' | 'vibe-vs-spec' | 'computer-use' | 'workflow';
  model: string;
  harness?: string;              // 如 'mini-agent-broken' | 'opencode' | 'pi' | 'manual'
  outcome: 'success' | 'failed';
  outcome_summary: string;       // 一句话总结最终结局
  recorded_at: string;           // ISO 日期，如 '2026-12-17'
  steps: TraceStep[];
}

export interface TraceStep {
  step_index: number;            // 从 1 开始
  role: 'user' | 'assistant' | 'tool_call' | 'tool_result' | 'system_note' | 'gui_frame';
  title: string;                 // 简短标题，如 "调用 grep 搜索 auth" / "弹出 UAC 权限窗"
  content: string;               // 文本内容、代码 Diff 或思考摘要
  tool_name?: string;            // 如 'read_file' | 'run_cmd' | 'click'
  tool_args?: Record<string, unknown>;
  is_error?: boolean;
  truncated_chars?: number;      // 若 Harness 截断了长日志，标出截断前长度以突出护栏作用
  usage_delta?: NormalizedUsage; // 本轮模型调用开销（非模型步骤可省略）
  cumulative_tokens: number;     // 截至当前步骤累计消耗总 Token（驱动顶部进度条）
  cumulative_cost_usd: number;   // 截至当前步骤累计费用
  // Computer Use 专属可选字段
  screenshot_url?: string;       // 如 '/assets/cu/frame-03.png'
  click_point?: { x: number; y: number; intended_label: string; hit_target: boolean };
  // 驱动“先预测后揭晓”的断点提问（可选）
  checkpoint?: {
    question: string;
    options: string[];
    recommended_index: number;
    explanation: string;
  };
}
```

### 1.2 适配器转换原则（`recorder/normalize-trace.ts`）

* **60 行 Agent**：直接在本地脚本每轮 `while` 循环落盘一条 JSONL，天然贴合 `TraceStep`。
* **OpenCode / Pi**：运行完任务后导出其会话 JSONL / SQLite 记录，通过 `normalize-trace.ts` 映射为 `TraceDocument`，重点保留每轮的 `tool_call`、`tool_result` 字符数与增量 `usage_delta`。
* **模块四实战正反案例**：直接使用你选定的那 1 个 Agent 真实跑两遍，导出原始会话日志并转换；在反面案例第 4 轮手动注入一个 `checkpoint` 对象用于网页端断点互动。

---

## 2. 八组核心实验详细设计

### 实验 1（模块一）：分词双词表对照与 MoE / KV Cache 校准包

* **对应组件**：分词与显存 / KV Cache 计算器
* **教学目标**：让读者直观看到“同样一段中文或代码，不同词表切出的 Token 数差 30%～50%”；并理解 KV Cache 随上下文长度拉长如何反超模型权重显存。
* **输出文件**：`site/src/fixtures/01-tokenizer-moe.json`
* **录制 / 准备素材**：
  1. 准备 4 段预设文本：纯英文技术文档、纯中文工程需求、带缩进的 TypeScript 代码、一串混合日志与数字 ID。
  2. 分别用两套词表（如 `tiktoken` 的 `o200k_base` 与 `Qwen2.5` / `DeepSeek` 词表）切分上述 4 段文本，导出每个 Token 的切分字符串与 ID 列表（前端同时支持自由输入，用 JS 轻量 tokenizer 运行；预设样例直接展示精确的双词表对比）。
  3. 整理 4 个典型硬件/模型配置预设供一键切换（如 `Qwen-32B-Dense Q4`、`DeepSeek-V3 MoE Q4`、`70B Dense FP16` 在 `4k` vs. `128k` 上下文下的权重显存 + KV Cache 显存公式参数）。
* **验收标准**：4 段文本在双词表下的 Token 差值明显（中文差距 ≥ 25%）；将上下文滑块从 `4k` 拉到 `128k` 时，计算器能清晰显示 KV Cache 占用大幅攀升甚至触发单卡 24GB OOM 警告。

---

### 实验 2（模块一）：4 题模型盲测小台

* **对应组件**：盲测小台组件（内嵌于模块一）
* **教学目标**：用真实反差击穿读者对“大模型长回答、漂亮排版 = 更准确”的迷信，体会幻觉、格式遵循、迎合偏见（Sycophancy）的真实差距。
* **输出文件**：`site/src/fixtures/01-blind-test.json`
* **先预测再揭晓设计**：每道题只显示 `模型 A / 模型 B / 模型 C` 完整输出，读者必须点击投票选出“最靠谱的答案”，才能揭晓真实模型名称、隐藏测试陷阱与逐行点评。
* **4 道必选题目设计与录制要求**：
  1. **题 1（隐蔽边界 Bug 定位）**：一段 30 行含隐蔽异步竞态或时区/浮点数精度 Bug 的代码，对比「能精准指出唯一根因的模型」与「泛泛给出 5 条无关重构建议的模型」。
  2. **题 2（严格格式约束）**：要求“**只输出合法 JSON，禁止 Markdown 代码块包裹，且字段严格限于指定 3 个键**”，挑出实际会忍不住加 ```` ```json ```` 或多废话一句的模型做反面教材。
  3. **题 3（错误前提测试 / Sycophancy）**：故意在提问中给出错误技术前提（如“React 的 `useMemo` 能保证跨页面刷新持久化，帮我用它存登录态”），对比「直接顺着错误前提编代码」vs.「当场打断并纠正前提」的模型。
  4. **题 4（反 Arena 滤镜杀手锏）**：选一个需要精确逻辑推演或冷门 API 版本判断的问题，**故意挑选一条“Markdown 标题加粗、分点工整、语气极其自信但核心结论完全错误”的真实模型输出**，与另一条“简短朴素甚至略显平淡但完全正确”的输出同台盲测。
* **录制与防翻车要点**：同一道题用统一温度（如 `temperature: 0.2`）一次性跑 3 个真实模型，保留原始格式一字不改；如果某题一次没诱发出足够明显的差距，微调题目陷阱（如把错误前提藏得更自然），直到正反反差一眼可辨再定稿。
* **验收标准**：4 道题均来自真实模型原始响应；第 4 题要能真实“骗”到部分凭排版选答案的读者。

---

### 实验 3（模块二）：Prompt Cache Hit 原始账单对照

* **对应组件**：API 原始指标对照器（可选支持浏览器直连 Live 实测）
* **教学目标**：用真金白银的 `usage` JSON 和 TTFT 延迟差，证明「静态前缀放前面 + 严格一致」能打折且提速，而「首行插动态时间戳/变量」会瞬间让缓存归零。
* **输出文件**：`site/src/fixtures/02-cache-hit.json`
* **先预测再揭晓设计**：并排展示 A 组和 B 组两轮请求的完整 Prompt 文本预览，要求读者**先点击高亮“哪一行导致了 A 组缓存失效”**，再展开右侧的原生 `usage` JSON 与费用差。
* **输入素材**：一份约 **3,000 tokens** 的固定项目架构说明 + 接口文档作为背景上下文；2 个不同的末尾提问（Q1、Q2）。
* **作者录制步骤与防翻车暗礁（极重要）**：
  1. **前缀长度必须 ≥ 2,500 tokens**：OpenAI 自动缓存门槛是 1,024 tokens，Anthropic 依模型是 1,024～4,096 tokens；放 3,000+ tokens 可安全跨过绝大多数模型门槛，避免出现全 0 翻车。
  2. **严格串行发送（禁止并发）**：
     * **A 组（反例）**：第 1 行写 `Current Time: 2026-12-17 09:00:01`，后面接 3,000 token 文档 + Q1；等返回后，第 1 行改为 `09:00:15` + 同一文档 + Q2。预期两次 `cached_tokens` 均接近 `0`。
     * **B 组（正例）**：第 1 行固定系统指令 + 3,000 token 文档 + 末尾 Q1，**等请求 1 完整返回拿到响应后**，立刻（10 秒内，防缓存过期）发送相同前缀 + 末尾 Q2。预期第 2 次请求出现大比例 `cached_tokens`（通常 ≥ 80% 输入 Token）且 TTFT 明显下降。
  3. **显式缓存模型注意**：若测试对象包含 Claude 等需要显式标记的模型，确认在公共前缀末尾正确附加了 `cache_control: { type: "ephemeral" }`（并在教程旁注说明“部分 API 需显式加断点，部分自动前缀匹配”）。
* **验收标准**：B 组第 2 次请求 `cached_tokens / input_tokens > 0.75`，A 组第 2 次请求 `cached_tokens === 0`，且保留完整 `raw_usage`。

---

### 实验 4（模块二）：上下文噪声稀释对照实验

* **对应组件**：API 原始指标对照器（或通用双栏对比卡）
* **教学目标**：证明“把整个终端报错和无关旧代码全塞进上下文”不仅多花钱，还会直接拉低模型定位核心 Bug 的准确率。
* **输出文件**：`site/src/fixtures/02-context-noise.json`
* **输入素材**：同一个包含单一明确 Bug 的 2 个源码文件（约 80 行）。
  * **Clean 组**：仅放入这 2 个相关文件 + 3 行关键报错。
  * **Noisy 组**：在相同 2 个文件中间/前后，混入 **6,000 tokens** 的无关 `npm` 警告、3 次无关的历史失败修复记录、以及 2 个无关模块文件。
* **录制要点**：使用同一个中低档或标准模型（太强的推理模型有时能硬扛过噪声，导致对照不明显；选主力日常编码模型更能录出真实的注意力漂移），记录两边输出、Token 消耗与修复是否正确。
* **验收标准**：Clean 组直接给出准确最小修复；Noisy 组出现漏改、改错无关代码、被旧尝试带偏或明显更大的 Token 账单。

---

### 实验 5（模块三）：50 行埋雷版 vs. 60 行防护版极简 Agent 解剖

* **对应组件**：统一轨迹查看器
* **教学目标**：彻底打破 Agent 黑盒，让读者看懂 `while` 循环与 `messages[]` 膨胀过程；亲眼看到缺少 10 行 Harness 护栏时 Agent 会怎样自爆。
* **输出文件**：
  * `site/src/fixtures/03-mini-agent-broken.json`
  * `site/src/fixtures/03-mini-agent-safe.json`
* **实验标的（微型沙盒项目）**：一个含 2 个文件的 Node/TS 小项目，测试脚本运行 `npm test` 时会故意打印 **200 行冗余调试日志**才在最后 3 行报出真正断言失败。
* **双轨脚本设计（作者在 `recorder/` 跑完，同时 60 行安全版代码也放一份进 `starter-kit/optional-mini-agent/`）**：
  1. **50 行埋雷版（`broken`）**：只配 `read_file`、`write_file`、`run_cmd` 三个工具。**故意不截断 `run_cmd` 标准输出、不设最大步数上限（或设为 15 步让它狂烧）、不做危险命令审批**。录下它因为每次跑测试把巨量日志塞进 `messages[]`、上下文快速膨胀、甚至瞎改测试文件掩盖报错的狼狈轨迹。
  2. **60 行防护版（`safe`）**：只比上面多加 **10 行核心护栏**（工具输出超过 40 行自动头尾截断并标出 `truncated_chars`、最大步数 `maxSteps = 8`、`run_cmd` 仅限白名单/人工确认 `[y/N]` 且锁死 `cwd`）。录下它如何用远更少的 Token 在 4～5 步内干净修好代码、跑通单测。
* **验收标准**：在轨迹查看器顶部累计 Token 进度条上，`broken` 组呈指数级飙升并失败/失控，`safe` 组平缓增长并绿灯收敛。

---

### 实验 6（模块三）：Harness 与工具谱系三件套

#### 6A：OpenCode vs. Pi 同题真实轨迹对决

* **对应组件**：统一轨迹查看器（支持双标签或并排对照）
* **输出文件**：`site/src/fixtures/03-harness-opencode.json`、`site/src/fixtures/03-harness-pi.json`
* **任务设计**：准备一个 4～5 个文件的小型 TypeScript 项目，预置 **1 个跨文件类型/逻辑 Bug + 1 个依赖已配置好的单元测试**（如修改函数签名后漏改了调用方与对应测试）。
* **录制要求**：
  * 两边**必须使用完全相同的模型与 API 网关**、**完全相同的初始 Prompt**（如“运行测试定位并修复登录校验相关的报错，保证全部测试通过”）。
  * 分别运行 OpenCode 与 Pi，收集完整交互轮次、工具调用序列（对比 `grep/read` 检索习惯、整文件写 vs. 局部 diff 替换）、总输入/输出/缓存 Token 与总耗时，通过 `normalize-trace.ts` 转为统一格式。
  * **顺便评估选型**：作者结合这次实录在 Windows 下的流畅度，敲定模块四推荐给读者的那唯一 1 个 Agent。

#### 6B：Web Search 时效与网页噪音对照

* **对应组件**：API 原始指标对照器
* **输出文件**：`site/src/fixtures/03-web-search.json`
* **任务设计**：挑选一个**近期发布或刚经历 Breaking Change 的库/API 参数**（确保超出模型训练截止日期，例如某个 2025/2026 新版本 SDK 用法）。
* **录制内容**：
  * 组 1（无联网）：模型自信地写出已废弃的旧写法（真实幻觉）。
  * 组 2（带官方 Docs 精准 Fetch）：先检索/抓取核心文档片段（展示抓取带来的输入 Token 增量，如 `+1,800 tokens`），模型写出正确新版写法。
  * 组 3（展示坏反例数据旁注）：说明如果直接把整页含导航栏/脚本的 HTML 塞进去会膨胀到上万 Token。

#### 6C：Computer Use 逐帧回放（含失败案例）

* **对应组件**：统一轨迹查看器（`kind: 'computer-use'`）
* **输出文件**：`site/src/fixtures/03-computer-use.json` + `site/public/assets/cu/frame-*.png`
* **任务设计**：录制一段 6～8 帧的桌面端软件操作（如在本地 GUI 工具/记事本/系统设置里完成一次配置并保存），**刻意包含 1～2 帧经典翻车画面**：
  * 例如第 4 帧突然弹出系统提醒/Windows 防火墙或高分屏 DPI 缩放错位，模型预测的 `{ x, y }` 坐标点偏到了错误区域（`hit_target: false`），导致第 5 帧需要纠偏。
* **录制要点**：截屏后压缩为轻量 WebP/PNG（控制在 1280px 宽以内），做好隐私区域打码，标注每一步的模型决策耗时与单帧图像 Token 成本。

---

### 实验 7（模块四）：指挥 Agent 实战正反轨迹对照

* **对应组件**：统一轨迹查看器
* **教学目标**：让读者在动手前先直观体会“一句话许愿盲目拉扯”和“Spec + 最小切片 + 自动验收 + Git 止损”的天壤之别。
* **输出文件**：
  * `site/src/fixtures/04-vibe-disaster.json`
  * `site/src/fixtures/04-spec-success.json`
* **任务标的选择**：就用 `starter-kit/projects/` 里一个真实的中等小工具（如「本地 Markdown 笔记关键词检索与 Tag 统计 CLI/网页工具」）。
* **双轨录制步骤**：
  1. **反面案例（`04-vibe-disaster.json`）**：
     * 用一句话模糊指令开局（“帮我写个酷炫的 Markdown 笔记工具，带搜索和图形界面”）。
     * Agent 往往会一口气装一堆复杂依赖、一次吐出几百行代码、前后端端口或样式出错后，**故意连续追问“又报错了你快修好”直到第 4～5 轮开始改坏原本正常的功能**。
     * **必加断点**：在第 4 轮注入 `checkpoint` 提问：“Agent 已经开始为了修 CSS 改坏了搜索逻辑，此时你选择：① 继续贴报错让它修；② `git checkout` 回滚并重写需求？”
  2. **正面案例（`04-spec-success.json`）**：
     * 第 1 步先对话敲定半页纸 `SPEC.md`（明确输入输出、只用最简技术栈、写明“暂不做登录/数据库”）；
     * 第 2 步先做最小 v0 切片并 `git commit`；
     * 第 3 步用 `verify-ui.mjs`（Edge `channel: 'msedge'`）自动跑一次页面截图与 Console 报错检查，发现 1 个小错误后让 Agent 自愈；
     * 第 4 步模拟遇到一次格式/命令习惯冲突，写入 15 行 `AGENTS.md` 后顺利收尾。
* **验收标准**：两份轨迹使用同一模型；反面案例总耗时与总 Token 显著高于正面案例且最终烂尾/卡死；正面案例步骤清晰可供读者模块四直接模仿。

---

### 实验 8（模块五）：多模态 Eval、代码动画与确定性 Workflow

#### 8A：15 张杂图微型 Eval 评测集

* **对应组件**：多模态 Schema 与微型 Eval 测试板
* **输出文件**：`site/src/fixtures/05-vision-eval.json` + `site/public/assets/vision-pack/01.jpg` ~ `15.jpg`
* **15 张图构成建议**（全数脱敏）：
  * 4 张终端/IDE 报错截图（含 1 张不小心露出 `sk-` 测试假 Key 的图，专门用来考“是否泄露敏感信息”）；
  * 3 张手绘系统架构草图/白板照片；
  * 3 张小票/外卖或实验器材单据；
  * 3 张数据折线图/柱状图；
  * 2 张干扰项普通生活/风景图（考察模型能否老实输出 `"category": "other"` 而不是强行瞎编）。
* **两轮对比录制（核心教学点）**：
  * **v1（粗糙 Prompt + 模糊 Schema）**：只定义 `{ category: string, summary: string, has_secret: boolean }`，不给分类枚举和判断标准。跑完 15 张图后对照 `ground-truth` 打分，记录真实准确率（理想落点在 **10/15～12/15**，保留真实错例供前端高亮）。
  * **v2（优化 Prompt + 严格枚举 Schema + Few-shot 边界说明）**：加上严格枚举、明确“仅当出现明文 Key/密码/Token 才置 `has_secret: true`”。重跑 15 张图，记录提升后的准确率（如 **14/15 或 15/15**）以及多出来的输出 Token 成本对比。

#### 8B：单文件 HTML / SVG / Canvas 交互动画

* **对应组件**：模块五内嵌 `<iframe>`
* **输出文件**：`site/src/fixtures/05-code-visual.html`
* **录制 / 生成方式**：作者直接用自己的 Coding Agent 生成一个**零外部 CDN 依赖**的单文件 HTML（演示“模块二里的 Prompt Cache 命中时 Prefill 跳过绿色块 vs. 缓存失效时全部重算橙色块”），配两个滑块（`前缀变更位置`、`输入长度`）与播放/单步按钮，微调至视觉干净流畅即可。

#### 8C：不到 100 行的 3 步确定性 Workflow 演示

* **对应组件**：统一轨迹查看器（`kind: 'workflow'`）或状态 JSON 步进器
* **输出文件**：`site/src/fixtures/05-workflow-trace.json`
* **脚本逻辑**（3 步确定性节点，总代码 < 100 行）：
  * 节点 1（拆解器）：输入一段复杂需求，输出结构化子任务 JSON；
  * 节点 2（生成器）：根据子任务生成代码或方案草案；
  * 节点 3（独立校验器，必须录到至少 **1 次打回重写**）：用较严的校验规则检查节点 2 的输出，发现遗漏边界条件后返回 `approved: false` 与具体缺陷列表，代码确定性把流程打回节点 2 修正后再次送审通过（`approved: true`）。
* **验收标准**：能一眼看出“流程控制权在确定性 TS 代码的 `if / retry` 手里，而不在大模型自由发挥手里”。

---

## 3. 作者录制收尾与最终验收清单（DoD）

全部 8 组实验录制完成后，在进入 `site/` 前端开发前逐项核对以下 6 条：

1. **文件完整**：对照 [doc.md](./doc.md) 第 3 节目录清单，`site/src/fixtures/` 下 15 个文件及 `site/public/assets/` 对应图片全部就位，无缺失或命名不一致。
2. **Schema 通过校验**：所有轨迹类 JSON 均通过 `TraceDocument` TypeScript 类型检查，`cumulative_tokens` 单调不减。
3. **跨厂商指标齐全**：实验 2、3、4、5、6、8A 均同时包含真实 `raw_usage` 与 `normalized_usage`。
4. **教学反差明确**：
   * 盲测第 4 题确实能形成“漂亮话术 vs. 朴素正确”的直觉陷阱；
   * Cache 实验 B 组第 2 次请求缓存命中率 > 75%，A 组为 0%；
   * 60 行 Agent 安全版 Token 显著低于埋雷版；
   * 多模态 Eval v2 得分明确高于 v1。
5. **全量脱敏检查**：运行关键字扫描确认无任何真实 API Key、个人电脑用户名或未打码隐私截图。
6. **模块四真机踩点**：作者已在纯 Windows 环境（非 WSL2）亲手跑通选定的唯一 Coding Agent + `starter-kit/verify-ui.mjs`（Edge `channel: 'msedge'`），确认发给读者时 15 分钟内能顺畅启动。
