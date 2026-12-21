# 工程现状与接手指南（HANDOFF）

本文记录项目当前状态、文件映射、架构约定与接手注意事项，供后续维护者直接对照查代码。

## 1. 当前状态摘要

目前 7 集课程内容已完成编号对齐、真实懒加载拆包、全画布节拍驱动、新手向校准及全量 Qwen3-TTS 配音接入，并全部通过静态校验与构建：

- 分镜脚本：7 集共 32 幕 / 230 拍 / 64:30（`3869.9s` 含每拍 `0.4s` 留白；纯音频 `3777.9s` / `62:58`，`site/src/data/scripts/ep01.ts`–`ep07.ts`）
- 配音资产与清单：230 份静态 MP3（`site/public/assets/audio/`，24 kHz mono 48 kbps，合计 **`23 MB`**）与 `site/src/data/scripts/voiceoverManifest.generated.json`（`serena`，`qwen-talker-0.6b-customvoice-Q8_0.gguf`，`lang=auto`，`seed=42`）
- 构建体积：入口 + `modulepreload` JS 合计 **`580.45 kB raw / 188.67 kB gzip`**（音频文件作为静态资源独立部署，不打入 JS bundle）
- 交互画布：7 个主画布组件（`site/src/components/explainer/Ep01InteractiveCanvas.tsx`–`Ep07InteractiveCanvas.tsx`，EP 04 分幕拆分于 `Ep04Acts.tsx`）
- 参考手册正文：7 篇 MDX（`site/src/content/01_landscape.mdx`–`07_extensions.mdx`）
- 派生指标快照：`site/src/data/derivedMetrics.generated.json`（构建期由 `site/scripts/generate-derived-metrics.mjs` 生成，`21,027` bytes）
- 实录快照：15 份（`site/src/fixtures/`，含 14 份 JSON 与 1 份 `05-code-visual.html`）

最近完成的主要工程与内容升级：

1. **文件编号 1 对 1 对齐**：脚本（`ep01.ts`–`ep07.ts`）、画布（`Ep01InteractiveCanvas.tsx`–`Ep07InteractiveCanvas.tsx` + `Ep04Acts.tsx`）与手册 MDX（`01_landscape.mdx`–`07_extensions.mdx`）全部与 EP 集数严格对应。
2. **构建期派生指标 + 真实懒加载拆包**：抽离 `generate-derived-metrics.mjs` 生成 `derivedMetrics.generated.json`（含 `BLIND_ALL_METRICS`，消除 `derivedMetrics.ts` 对 `fixtures/*.json` 的直接依赖），并通过 `React.lazy()` 懒加载 7 集画布、7 篇 MDX 及全部重型实验组件；初始入口 + `modulepreload` JS 从约 `1.8 MB` 降至 **`517.55 KB raw / 170.07 KB gzip`**（零 fixture、零剧场画布、零 MDX、零 `vendor-markdown` 预加载）。
3. **全画布 100% 节拍驱动**：清除了 `Ep04Acts.tsx`、`Ep06InteractiveCanvas.tsx` 与 `Ep07InteractiveCanvas.tsx` 中全部硬编码秒数（含移除 `LOCAL_DEPLOY_END` 偏移与修复 `ExperimentPhaseBar` `seekTo` 硬编码），全部由 `beatMap` / `actMap` 驱动。
4. **有声剧场路线 A 统一口播节奏**：7 集平均语速统一到 **`5.25–5.66` 字/秒**，单拍最高 `<= 6.90` 字/秒；`courseCatalog.ts` 中的 `duration` 动态派生自各集脚本总时长，MDX H1 中冲突的旧时长后缀已移除。
5. **新手友好校准与方法学严谨修正**：
   - EP 01 明确面向入门者定位（零语法/环境前置，仅 EP 06 开本地终端）；
   - EP 03 `BlindTestArena.tsx` 为 Q1–Q4 新增「小白看懂这题只看这一句」导读框，明确 Q4 为执行顺序陷阱题，并补充 DeepSeek 单厂商 API 快照说明；
   - EP 04–06 为 `.mjs`、`Diff`、`Frontmatter`、`node --test`、`git checkout .`、`Slopsquatting / 幻觉包` 补充大白话解释，并在 EP 06 增加新手鼓励引导；
   - 如实修正三处实验口径：EP 06 `63.0×` 定位为“无边界需求蔓延 vs SPEC 最小 v0 切片”（非等交付基准）；EP 05 第 4 帧披露“仅允许输出 `(x, y)` 坐标且无 `ask_human` 门禁”的测试前提，强调必须在 Harness 层硬编码审批门禁；EP 07 `2/15 → 15/15` 强调生产可用 Structured Outputs 兜底格式，Eval 三件套的价值在于批量暴露问题；
   - EP 07 将 KV Cache 公式标注为进阶参考并补充 `$1,,000` / `NaN` 的大白话说明。
6. **移动端窄屏引导与模板包修复**：
   - `InteractiveCanvasShell.tsx` 新增 `< 768px` 可关闭提示横幅，支持一键切回手机友好的参考手册模式（未新增 `localStorage` key）；
   - 修复 `starter-kit/optional-mini-agent/agent.mjs` 三处问题（`truncateLog` 参数化用于 `read_file` / `run_cmd`、`write_file` 先 `mkdirSync`、`run_cmd` 捕获非零退出时的 `stdout`/`stderr`），并同步至 `StarterKitPanel.tsx`；
   - 更新 `recorder/scripts/exp08b-code-visual.ts` 双写 `site/src/fixtures/05-code-visual.html` 与 `site/public/assets/05-code-visual.html`。
7. **全课内容深化重构（朴素自然口语风格）**：
   - EP 01 明确 `note-cli` 为效果预览并移除 `Pi 57%` 提前剧透；EP 02 在 `p2-api-json` 补齐 `system` vs `user` 分工；
   - EP 03 升级为 4 幕 / 32 拍，新增 `BLIND_ALL_METRICS` 覆盖 Q2（贵 `3.9×`）/ Q3（过度思考 `9.2×`）/ Q1 / Q4 全部 4 题、1M Token 与 4 列账单、TTFT/TPS、10 分钟个人试金石及统一 `80/15/5` 路由；
   - EP 04 新增「好上下文 4 积木」「小资料全塞 / 大资料 RAG」与 `/compact` vs `/clear` 落盘法则；
   - EP 05 新增 `ext-map` 幕厘清 `Tool Calling / MCP / Skills / Sub-agents`、L3 浏览器验收及第一周 3 个日常安全雷区；
   - EP 06 升级为 5 幕实战主线（AI 反问法起草半页 `SPEC.md` + 真实开工五步节拍 + 报错 3 件套 + 5 轮止损 + `80/15/5` 回扣）；
   - EP 07 重排为 `vision-eval → workflow → code-visual → local-deploy（选修） → summary`，并扩写毕业行动路线图（下周 3 件小事 + 3 条进阶分支 + 结课寄语）；同步更新 `CHEAT_SHEET_SECTIONS` 与 `CHEAT_SHEET_MARKDOWN`。
8. **Qwen3-TTS 全量配音流水线与零漂移剧场播放器**：
   - 新增 `site/scripts/generate-voiceover.mjs`（绑定 `npm --prefix site run gen-voiceover`）：内置确定性口播归一化（`normalizeForTts`）、SHA-256 增量断点缓存、ffmpeg 静音裁切与 `-16 LUFS` 响度均衡、ffprobe 时长测量与语速异常重试；本地 CUDA0 一次性合成全部 230 拍（`0` 重试 / `0` 异常标记，平均 `4.88` 字/秒）。
   - `site/src/data/scripts/engine.ts` 导入 `voiceoverManifest.generated.json`（`with { type: 'json' }`），自动将真实 `durationSec`、`audioSrc`、`audioDurationSec` 注入全部 `CompiledBeat` 与 `CanvasBeat`，全 7 集画布与课程目录时长自动同步。
   - `InteractiveCanvasShell.tsx` 接入懒创建 `<audio>` 与下一拍预加载、精确拍边界 `findBeatAtTime`、以 `audio.currentTime` 为主时钟的零漂移 RAF 推进（`0.4s` 留白段平滑过渡）、倍速同步、章节切换清理、静音开关与 `M` 快捷键（独占 `AUDIO_MUTED_STORAGE_KEY = 'ai-weekend-manual:audio-muted:v1'`），以及自动播放受限时的 `点击开启配音` 解锁提示。

## 2. 核心文件映射表（EP 01–EP 07 严格 1 对 1）

| 集数 | 路由 slug | 脚本文件（`site/src/data/scripts/`） | 画布组件（`site/src/components/explainer/`） | 手册 MDX（`site/src/content/`） | 关联快照（`site/src/fixtures/`） |
| :--- | :--- | :--- | :--- | :--- | :--- |
| EP 01 | `01-landscape` | `ep01.ts` (`EP01_SCRIPT`) | `Ep01InteractiveCanvas.tsx` | `01_landscape.mdx` | `03-harness-opencode.json`, `03-harness-pi.json` |
| EP 02 | `02-principles` | `ep02.ts` (`EP02_SCRIPT`) | `Ep02InteractiveCanvas.tsx` | `02_principles.mdx` | `01-tokenizer-moe.json` |
| EP 03 | `03-models-eval` | `ep03.ts` (`EP03_SCRIPT`) | `Ep03InteractiveCanvas.tsx` | `03_models_eval.mdx` | `01-blind-test.json` |
| EP 04 | `04-context-cache` | `ep04.ts` (`EP04_SCRIPT`) | `Ep04InteractiveCanvas.tsx`（含 `Ep04Acts.tsx`） | `04_context_cache.mdx` | `02-cache-hit.json`, `02-context-noise.json` |
| EP 05 | `05-agent-harness` | `ep05.ts` (`EP05_SCRIPT`) | `Ep05InteractiveCanvas.tsx` | `05_agent_harness.mdx` | `03-mini-agent-*.json`, `03-harness-*.json`, `03-web-search.json`, `03-computer-use.json` |
| EP 06 | `06-build-project` | `ep06.ts` (`EP06_SCRIPT`) | `Ep06InteractiveCanvas.tsx` | `06_build_project.mdx` | `04-vibe-disaster.json`, `04-spec-success.json` |
| EP 07 | `07-extensions` | `ep07.ts` (`EP07_SCRIPT`) | `Ep07InteractiveCanvas.tsx` | `07_extensions.mdx` | `01-tokenizer-moe.json`, `05-vision-eval.json`, `05-code-visual.html`, `05-workflow-trace.json` |

## 3. 关键架构约定与注意事项

### 3.1 时间轴与配音自动同步

- **全部 7 集画布**均 100% 由对应脚本导出的 `beatMap` / `actMap` 驱动，零硬编码 `seg(t, <num>)` 调用。调整拍长或文案后，动画窗口与 `ExperimentPhaseBar` 跳转点会自动跟随。
- `site/src/data/scripts/engine.ts` 直接读取 `voiceoverManifest.generated.json`（`with { type: 'json' }`）覆盖每拍 `durationSec` 并注入 `audioSrc` / `audioDurationSec`。修改文案后重跑 `npm --prefix site run gen-voiceover`（需先启动本地 `tts-server`）即可增量更新对应 MP3 与清单，无需手工改秒数。

### 3.2 派生指标构建期生成

- `site/scripts/generate-derived-metrics.mjs` 在 `dev`、`verify`、`build` 前自动读取 13 份实录 JSON，确定性输出 `site/src/data/derivedMetrics.generated.json`（`21,027` bytes，含 `BLIND_ALL_METRICS`，无时间戳）。
- `site/src/data/derivedMetrics.ts` 只导入 `./derivedMetrics.generated.json`（使用 `with { type: 'json' }` 兼容 Node `--experimental-strip-types`），严禁直接导入 `src/fixtures/*.json`。
- 更新快照后执行 `npm --prefix site run check` 会自动重新生成指标并校验一致性。

### 3.3 `localStorage` 归属与欢迎浮窗

- `site/src/components/explainer/InteractiveCanvasShell.tsx` 独占 `ai-weekend-manual:quiz-done:v1` 与 `ai-weekend-manual:audio-muted:v1`（`AUDIO_MUTED_STORAGE_KEY`），统一管理剧场欢迎浮窗及窄屏提示横幅（纯内存状态，不新增其他 `localStorage` key）。
- 其他文件不要重复引用或读写同一个 `ai-weekend-manual:*` key，`verify-site.mjs` 会校验 key 的归属唯一性。
- 现有其他 key 各自归属单一文件：`explored-labs:v2`（`src/lib/progress.ts`）、`module4-checklist:v2`（`src/components/PracticalChecklist.tsx`）、`read-chapters:v2` / `view-mode:v2` / `reading-scale:v1`（`src/App.tsx`）。

### 3.4 双份 `05-code-visual.html`

- `site/src/fixtures/05-code-visual.html`：供 `recorder/scripts/verify-fixtures.ts` 校验。
- `site/public/assets/05-code-visual.html`：供前端 `CodeVisualEmbed.tsx` 通过 iframe 加载。
- `recorder/scripts/exp08b-code-visual.ts` 已改为自动双写两份路径；`verify-site.mjs` 会校验两份文件逐字节完全一致。

### 3.5 防回退门禁（`site/scripts/verify-site.mjs`）

`npm --prefix site run check` 会先执行 `gen-metrics` 与 `verify-site.mjs`，当前包含 8 类检查：

1. **路由与 `modalTabId` 闭环**：校验 `ALL_LABS` 与 `courseCatalog.ts` 中的 `labId` 都在对应画布的 `EP0X_*_MODAL_TABS` 或 `quiz` 内。
2. **`localStorage` key 唯一性**：确认 `ai-weekend-manual:quiz-done:v1` 仅存在于 `InteractiveCanvasShell.tsx`，其余 `ai-weekend-manual:*` key（含 `audio-muted:v1`）不跨文件重复定义或引用。
3. **禁用词与事实回退检查**：拦截已知错误数字/文案（如 `71×`、`ui_screen`、`code_diff`、`只读探查`、Q4 漂移表述）、已移除旧主题（如 `Cursor`、`AI IDE`、旧示例名）、夸张套话，以及旧设计文档名。
4. **静态图片存在性**：检查 `05-vision-eval.json` 与 `03-computer-use.json` 引用的图片是否都在 `site/public/` 下。
5. **派生指标解耦检查**：确保 `src/data/derivedMetrics.ts` 不含 `fixtures/` 导入，且 `derivedMetrics.generated.json` 合法可读。
6. **禁止硬编码画布时间戳**：扫描所有 `Ep0\d(?:InteractiveCanvas|Acts).tsx`，若出现 `seg(t, <数字>` 或 `seg(tRaw, <数字>` 直接报错。
7. **双份 HTML 一致性与模板包修复守卫**：校验两份 `05-code-visual.html` 逐字节一致，且 `StarterKitPanel.tsx` 内嵌 `agent.mjs` 包含 `mkdirSync`、`err.stdout`、`err.stderr`、`truncateLog`。
8. **配音清单与静态 MP3 完整性（`checkVoiceoverAssets()`）**：校验 `voiceoverManifest.generated.json` 合法可读、包含全部 `230` 拍、`audioSrc` 对应的 MP3 均存在于 `site/public/` 且体积 `> 1024` bytes，`durationSec >= audioDurationSec > 0`。

### 3.6 本地重录实验（`recorder/scripts/`）

当前包含 14 个脚本：

- `exp01-tokenizer-moe.ts`：分词对比与 MoE 参数快照
- `exp02-blind-test.ts`：4 题盲测数据录制
- `exp03-cache-hit.ts`：前缀缓存命中与失效对照
- `exp04-context-noise.ts`：干净上下文与 90 条噪声对照
- `exp05-mini-agent.ts`：无护栏与有护栏 mini agent 对照
- `exp06a-harness.ts`：Pi 与 OpenCode 轨迹对比
- `exp06b-web-search.ts`：检索去噪与整页 HTML 体积对比
- `exp06c-computer-use.ts`：GUI 视觉操作与弹窗误点记录（已注释强约束坐标 schema 限制）
- `exp07-vibe-vs-spec.ts`：无边界需求蔓延 vs SPEC 最小 v0 切片对照
- `exp08a-vision-eval.ts`：15 图多模态 Eval（v1/v2）
- `exp08b-code-visual.ts`：生成单文件 `05-code-visual.html`（双写 fixtures 与 public/assets）
- `exp08c-workflow.ts`：3 节点确定性 Workflow 轨迹
- `gen-vision-pack.py`：生成视觉 Eval 所需的测试图片包
- `verify-fixtures.ts`：对所有快照做脱敏、字段和单调性校验

每次重跑实验更新快照后，务必执行：

```bash
node recorder/scripts/verify-fixtures.ts
npm --prefix site run check
```

### 3.7 已知环境限制

- `npm --prefix site run smoke`（执行 `site/scripts/smoke-browser.mjs`）依赖本机可以正常启动无头 Chromium。
- 在部分受限沙盒或容器环境中，Chromium 可能因 crashpad 或权限问题无法启动；遇到此情况请在常规终端中运行。

## 4. 建议的下一步

1. 人工试听抽查语速位于软边缘的 3 拍配音（`04-context-cache/act3-20-draw` `3.08 cps / 16.6s`、`06-build-project/s3-bug-ex` `6.91 cps / 13.5s`、`06-build-project/s5-win-env` `7.70 cps / 10.1s`）以及含英文/代码符号的代表性拍点；如需微调某拍，改 `normalizeForTts` 后用 `--only=<slug> --force` 增量重合成。
2. 如希望进一步精简首屏预加载 JS（当前 `course-scripts` 约 `137.90 kB raw / 50.17 kB gzip`），可将仅用于 CLI 断点缓存的 `textHash` 从运行时清单中拆分出来。
3. 后续修改脚本或手册文案后，依次执行 `node recorder/scripts/verify-fixtures.ts`、`npm --prefix site run check` 与 `npm --prefix site run smoke`。
4. 构建产物 `site/dist`（含 `assets/audio/` 下 230 份静态 MP3）为纯静态文件，可直接部署到任意静态托管平台。
