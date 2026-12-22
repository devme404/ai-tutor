# 工程现状与接手指南（HANDOFF）

本文记录项目当前状态、文件映射、架构约定与接手注意事项，供后续维护者直接对照查代码。

## 1. 当前状态摘要

目前 7 集课程内容已完成编号对齐、真实懒加载拆包、全画布节拍驱动、新手向校准及全量 Qwen3-TTS 配音接入，并全部通过静态校验与构建：

- 分镜脚本：7 集共 32 幕 / 230 拍 / 64:30（`3869.9s` 含每拍 `0.4s` 留白；纯音频 `3777.9s` / `62:58`，`site/src/data/scripts/ep01.ts`–`ep07.ts`）
- 配音资产与清单：230 份静态 MP3（`site/public/assets/audio/`，24 kHz mono 48 kbps，合计 **`23 MB`**）与 `site/src/data/scripts/voiceoverManifest.generated.json`（`serena`，`qwen-talker-0.6b-customvoice-Q8_0.gguf`，`lang=auto`，`seed=42`）
- 构建体积：入口 + `modulepreload` JS 实测 **`551.13 kB raw / 179.70 kB gzip`**（较重构前基线 `580.45 kB raw / 188.67 kB gzip` 下降 **`29.32 kB` / `8.97 kB`**；音频文件作为静态资源独立部署，不打入 JS bundle）
- 交互画布与模块化剧场外壳：7 个主画布组件（`Ep01InteractiveCanvas.tsx`–`Ep07InteractiveCanvas.tsx`）+ 拆分的分幕组件（`Ep01Acts.tsx`–`Ep07Acts.tsx`，Wave 3A 收口）+ 独立剧场外壳模块（`InteractiveCanvasShell.tsx`、`TheaterTransportBar.tsx`、`TheaterOverlays.tsx`、`theaterPrefs.ts`、`useTheaterAudio.ts`）
- 共享交互与弹窗层：统一 `ChapterQuiz.tsx`（跨剧场与手册实时同步）、共享 `lazyLabs.tsx`、动态按需加载 preset 的 `TraceViewer.tsx`、支持弹窗栈与焦点锁定的 `CompareModal.tsx`（含 `useInsideModal()` 消除嵌套弹窗）及基于 `@media print` 的 `CheatSheetModal.tsx`
- 参考手册正文：7 篇 MDX（`site/src/content/01_landscape.mdx`–`07_extensions.mdx`）
- 派生指标快照：`site/src/data/derivedMetrics.generated.json`（构建期由 `site/scripts/generate-derived-metrics.mjs` 生成，含 `VISION_EVAL_METRICS.v1PassIds` 解耦视觉基线列表）
- 实录快照：15 份（`site/src/fixtures/`，含 14 份 JSON 与 1 份 `05-code-visual.html`）

最近完成的主要工程与内容升级：

1. **文件编号 1 对 1 对齐**：脚本（`ep01.ts`–`ep07.ts`）、画布（`Ep01InteractiveCanvas.tsx`–`Ep07InteractiveCanvas.tsx` + `Ep04Acts.tsx`）与手册 MDX（`01_landscape.mdx`–`07_extensions.mdx`）全部与 EP 集数严格对应。
2. **构建期派生指标 + 真实懒加载拆包**：抽离 `generate-derived-metrics.mjs` 生成 `derivedMetrics.generated.json`（含 `BLIND_ALL_METRICS`，消除 `derivedMetrics.ts` 对 `fixtures/*.json` 的直接依赖），并通过 `React.lazy()` 懒加载 7 集画布、7 篇 MDX 及全部重型实验组件；初始入口 + `modulepreload` JS 从约 `1.8 MB` 降至 **`551.13 kB raw / 179.70 kB gzip`**（Wave 4 实测；零 fixture、零剧场画布、零 MDX、零 `vendor-markdown` 预加载）。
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
   - `InteractiveCanvasShell.tsx` 拆分为 `theaterPrefs.ts`（持久化倍速与逐拍停顿偏好）、`useTheaterAudio.ts`（懒创建 `<audio>`、下一拍预加载、精确拍边界 `findBeatAtTime`、以 `audio.currentTime` 为主时钟的零漂移 RAF 推进与 `M` 静音键）、`TheaterTransportBar.tsx`、`TheaterOverlays.tsx`；标题栏、控制条、字幕与浮窗均置于 `transform: scale()` 之外，保证小屏与窄屏下字号与交互清晰可读。
9. **前端架构收口与体验精修**：
   - **分幕与共享懒加载**：7 集画布将分幕 UI 抽离至 `Ep01Acts.tsx`–`Ep07Acts.tsx`（Wave 3A 收口）；全部重型实验组件统一经 `site/src/components/lazyLabs.tsx` 懒加载；`TraceViewer.tsx` 改为按 preset 动态 `import('../fixtures/*.json')`；`VISION_EVAL_METRICS.v1PassIds` 写入 `derivedMetrics.generated.json` 实现解耦。
   - **自测组件复用与实时同步**：新增共享 `ChapterQuiz.tsx` 独占 `ai-weekend-manual:quiz-done:v1`，通过自定义事件与 `storage` 事件在剧场弹窗与参考手册内联自测之间实时同步状态，消除内联自测中的原始反引号。
   - **弹窗栈与无嵌套**：`CompareModal.tsx` 实现全局弹窗栈（`Escape` 仅关闭最顶层）、焦点陷阱与关闭后焦点恢复，并导出 `useInsideModal()` 上下文，彻底消除实验浮窗内的嵌套弹窗按钮。
   - **单一真源与打印工作流**：`StarterKitPanel.tsx` 全部改用 Vite `?raw` 直接导入 `../../../starter-kit/...` 原始文件（消除手工双写漂移）；`CheatSheetModal.tsx` 使用 `data-print-mode="cheat-sheet"` + `@media print` 样式干净输出一页工程速查卡。
   - **副作用与文案修正**：将 `markLabExplored()` 从 `renderModalTab` 移入 `onModalTabOpen`（杜绝未点开即自动计入已探索）；动态使用 `ALL_LABS.length`（当前 9 组）与移除 `App.tsx` 中重复的 `"约 "`；关闭实验弹窗时自动清除 URL hash 中的 `lab=` 参数以支持再次打开。
   - **构建配置修复**：`site/vite.config.ts` 中 `@mdx-js/rollup` 显式限定 `include: /\.mdx$/`，避免其剥离 `?raw` 后误编译 `starter-kit/*.md?raw`。
   - **Wave 4 实测拆包数据**：入口 + 4 份 `modulepreload` JS 合计 **`551.13 kB raw / 179.70 kB gzip`**（Node `zlib.gzipSync` 精确字节合计 `551,127 B / 179,702 B`；`index` `63.95 / 19.61 kB`、`vendor-react` `223.23 / 69.25 kB`、`vendor-icons` `39.32 / 7.44 kB`、`course-scripts` `141.30 / 52.13 kB`、`course-explainers-shell` `83.33 / 31.27 kB`）；`Ep01InteractiveCanvas` 未静态引入 `TraceViewer` / `fixtures-ep06-vibe` / `fixtures-ep03` / `vendor-markdown`，`Ep07InteractiveCanvas` 未静态引入 `05-vision-eval`（已下沉至懒加载 `VisionEvalBoard` `49.57 / 9.96 kB`，由 `index` 动态 `import()`）。
10. **Light Editorial Gallery Cinema 剧场外壳重设计**：
    - **单行 `44px` 剧场顶栏（`App.tsx`）**：剧场模式收口为不折行的单行 `44px` 顶栏，集成剧集下拉选择器 + 上一集/下一集箭头、当前幕面包屑（经 `TheaterChromeContext` 实时同步）、合并后的 `实录与自测` 入口、剧场/手册模式切换与 `工具箱` 浮层。
    - **零抖动锁定画廊几何**：严格采用 `44px` 顶栏 + `flex-1` `#EAE6DF` 画廊底衬（承载 `#FAF9F6` `16:9` 悬浮圆角画布）+ 固定 `h-[108px] sm:h-[104px]` `#F4F1EA` 统一底控台（内含 `h-[50px] sm:h-[48px]` 无边框字幕槽、悬停展开的精度进度条与时间码/分幕提示浮签、无边框幽灵控制键）。
    - **流外悬浮磨砂交互胶囊与 `F` 专注模式**：`renderedControls`、`恢复自动推进` 与 `activeLabCta` 全部改为画布下方流外悬浮的磨砂胶囊，不挤占画布与底控台高度；主画布安全底边距统一为 `bottom-[58px]`，避免悬浮胶囊遮挡内容；支持 `F` 键切换专注模式（经 `TheaterChromeContext` 联动隐藏外框并浮出退出胶囊）。
    - **画布内边距与浏览器断言升级**：`Ep04Acts.tsx` 4 个主容器内边距对齐至 `inset-x-10 top-8 bottom-12`（总结卡片 `top-8 bottom-10`），`smoke-browser.mjs` 新增单行顶栏高度、大画布面积与零抖动不变性校验。
11. **分句字幕引擎、引导式动效编排与结集体验收口**：
    - **分句时间轴字幕引擎（`splitCaptionIntoCues` in `site/src/data/scripts/engine.ts`）**：将 7 集共 **`230` 拍** 拆分为 **`670` 条** 精炼分句字幕（单句 `maxLen <= 56`，`0` 空字幕，`100%` 原文保真，零时间戳缝隙），按字符与标点权重与现有 Qwen3-TTS 配音时长成比例同步，末句自动保持至每拍 `0.4s` 留白结束；`TheaterTransportBar.tsx` 移除 `line-clamp-2` 截断，在固定 `h-[108px] sm:h-[104px]` 底控台（`h-[50px] sm:h-[48px]` 字幕槽）内新增多句进度圆点指示器。
    - **引导式动效编排原语（`ExplainerPrimitives.tsx` + `index.css`）**：升级 `ActTransitionLayer` 支持平滑入场滑入与离场微抬（`.anim-stage-in`），新增 `SubSceneTransition`（稳定 `sceneKey` 切换滑入，`.anim-subscene-in`）与 `StageReveal`（保布局的渐进揭晓、交错延迟与焦点降噪，`.anim-stage-item`），所有动效均在 `@media (prefers-reduced-motion: reduce)` 下自动禁用；相关原语已接入 EP 01–EP 07 剧场分幕。
    - **`EpisodeCompleteOverlay` 与交互细节打磨**：播至集尾自动弹出结集浮层（支持 `重播本集`、打开本集 `自测`、进入下一集及 `查看最后一帧` 关闭）；停顿猜一猜检查点改为精确边界触发（移除旧的 `+0.15s` / `+0.3s` 偏移，避免语音被半句截断）；`Escape` 键可退出专注模式（`F`）；`App.tsx` 中 `epMenu` 与 `labsPopover` 互斥打开并支持 `Escape` 关闭；`< 640px` 窄屏模式切换按钮使用紧凑文案（`剧场` / `手册`）；进度条悬浮提示改为仅鼠标 `pointermove`（`e.pointerType === 'mouse'`）触发，避免触屏残留浮签；主画布保留 `bottom-[58px]` 底部安全留白以避开悬浮磨砂控制胶囊。

## 2. 核心文件映射表（EP 01–EP 07 严格 1 对 1）

| 集数 | 路由 slug | 脚本文件（`site/src/data/scripts/`） | 画布与分幕组件（`site/src/components/explainer/`） | 手册 MDX（`site/src/content/`） | 关联快照（`site/src/fixtures/`） |
| :--- | :--- | :--- | :--- | :--- | :--- |
| EP 01 | `01-landscape` | `ep01.ts` (`EP01_SCRIPT`) | `Ep01InteractiveCanvas.tsx` + `Ep01Acts.tsx` | `01_landscape.mdx` | `03-harness-opencode.json`, `03-harness-pi.json` |
| EP 02 | `02-principles` | `ep02.ts` (`EP02_SCRIPT`) | `Ep02InteractiveCanvas.tsx` + `Ep02Acts.tsx` | `02_principles.mdx` | `01-tokenizer-moe.json` |
| EP 03 | `03-models-eval` | `ep03.ts` (`EP03_SCRIPT`) | `Ep03InteractiveCanvas.tsx` + `Ep03Acts.tsx` | `03_models_eval.mdx` | `01-blind-test.json` |
| EP 04 | `04-context-cache` | `ep04.ts` (`EP04_SCRIPT`) | `Ep04InteractiveCanvas.tsx` + `Ep04Acts.tsx` | `04_context_cache.mdx` | `02-cache-hit.json`, `02-context-noise.json` |
| EP 05 | `05-agent-harness` | `ep05.ts` (`EP05_SCRIPT`) | `Ep05InteractiveCanvas.tsx` + `Ep05Acts.tsx` | `05_agent_harness.mdx` | `03-mini-agent-*.json`, `03-harness-*.json`, `03-web-search.json`, `03-computer-use.json` |
| EP 06 | `06-build-project` | `ep06.ts` (`EP06_SCRIPT`) | `Ep06InteractiveCanvas.tsx` + `Ep06Acts.tsx` | `06_build_project.mdx` | `04-vibe-disaster.json`, `04-spec-success.json` |
| EP 07 | `07-extensions` | `ep07.ts` (`EP07_SCRIPT`) | `Ep07InteractiveCanvas.tsx` + `Ep07Acts.tsx` | `07_extensions.mdx` | `01-tokenizer-moe.json`, `05-vision-eval.json`, `05-code-visual.html`, `05-workflow-trace.json` |

剧场外壳与公共核心模块（Light Editorial Gallery Cinema 布局）：

- `site/src/App.tsx`：单行 `44px` 不折行剧场顶栏（剧集下拉选择器 + 上一集/下一集箭头 + 当前幕面包屑 + 合并 `实录与自测` + 模式切换 + `工具箱`），通过 `TheaterChromeContext` 与剧场外壳联动
- `site/src/components/explainer/`：`InteractiveCanvasShell.tsx`（`#EAE6DF` 画廊底衬、`#FAF9F6` `16:9` 悬浮画布、`bottom-[58px]` 悬浮胶囊安全留白、流外悬浮磨砂交互胶囊 `renderedControls` / `恢复自动推进` / `activeLabCta`、精确检查点边界触发、`TheaterChromeContext` 及支持 `Escape` 退出的 `F` 专注模式）、`TheaterTransportBar.tsx`（固定 `h-[108px] sm:h-[104px]` `#F4F1EA` 统一底控台：`h-[50px] sm:h-[48px]` 无截断分句字幕槽与多句进度圆点、仅鼠标触发的精度进度条浮签、无边框幽灵控制键）、`TheaterOverlays.tsx`（欢迎幕帘、停顿检查点与 `EpisodeCompleteOverlay` 结集浮层）、`theaterPrefs.ts`、`useTheaterAudio.ts`、`ExplainerPrimitives.tsx`（`ActTransitionLayer`、`SubSceneTransition`、`StageReveal`）、`motion.ts`
- `site/src/components/`：`ChapterQuiz.tsx`、`CompareModal.tsx`、`lazyLabs.tsx`、`TraceViewer.tsx`、`StarterKitPanel.tsx`、`CheatSheetModal.tsx`、`SceneIndexModal.tsx`

## 3. 关键架构约定与注意事项

### 3.1 时间轴与配音自动同步

- **全部 7 集画布**均 100% 由对应脚本导出的 `beatMap` / `actMap` 驱动，零硬编码 `seg(t, <num>)` 调用。调整拍长或文案后，动画窗口与 `ExperimentPhaseBar` 跳转点会自动跟随。
- `site/src/data/scripts/engine.ts` 直接读取 `voiceoverManifest.generated.json`（`with { type: 'json' }`）覆盖每拍 `durationSec` 并注入 `audioSrc` / `audioDurationSec`。修改文案后重跑 `npm --prefix site run gen-voiceover`（需先启动本地 `tts-server`）即可增量更新对应 MP3 与清单，无需手工改秒数。

### 3.2 派生指标构建期生成

- `site/scripts/generate-derived-metrics.mjs` 在 `dev`、`verify`、`build` 前自动读取 13 份实录 JSON，确定性输出 `site/src/data/derivedMetrics.generated.json`（`21,076` bytes，含 `BLIND_ALL_METRICS`，无时间戳）。
- `site/src/data/derivedMetrics.ts` 只导入 `./derivedMetrics.generated.json`（使用 `with { type: 'json' }` 兼容 Node `--experimental-strip-types`），严禁直接导入 `src/fixtures/*.json`。
- 更新快照后执行 `npm --prefix site run check` 会自动重新生成指标并校验一致性。

### 3.3 `localStorage` 归属、欢迎浮窗与零抖动剧场外壳

- `site/src/components/ChapterQuiz.tsx` 独占 `ai-weekend-manual:quiz-done:v1`（通过自定义事件 `ai-manual:quiz-updated` 与 `storage` 事件实时同步剧场与手册进度）。
- `site/src/components/explainer/theaterPrefs.ts` 独占 `ai-weekend-manual:audio-muted:v1`（`AUDIO_MUTED_STORAGE_KEY`）与 `ai-weekend-manual:theater-prefs:v1`（`THEATER_PREFS_STORAGE_KEY`，持久化播放倍速与逐拍停顿偏好）。
- `InteractiveCanvasShell.tsx` 与 `TheaterOverlays.tsx` 统一管理剧场欢迎浮窗、结集完成浮层（`EpisodeCompleteOverlay`）、窄屏提示浮条、专注模式（`F` 键切换，`Escape` 键退出，经 `TheaterChromeContext` 联动）及流外悬浮磨砂交互胶囊（`renderedControls`、`恢复自动推进`、`activeLabCta`），均为纯内存状态，不新增其他 `localStorage` key。
- 剧场几何锁定为 `44px` 单行顶栏 + `flex-1` `#EAE6DF` 画廊底衬（`#FAF9F6` `16:9` 悬浮画布，非全出血舞台底部预留 `bottom-[58px]`）+ 固定 `h-[108px] sm:h-[104px]` `#F4F1EA` 底控台（`h-[50px] sm:h-[48px]` 无截断分句字幕槽与多句圆点指示器 + 悬停展开精度进度条与鼠标专属时间码/分幕 tooltip + 无边框幽灵控制键），字幕切换与交互胶囊显隐不得引发布局抖动。
- 其他文件不要重复引用或读写同一个 `ai-weekend-manual:*` key，`verify-site.mjs` 会校验 key 的归属唯一性。
- 现有其他 key 各自归属单一文件：`explored-labs:v2`（`src/lib/progress.ts`）、`module4-checklist:v2`（`src/components/PracticalChecklist.tsx`）、`read-chapters:v2` / `view-mode:v2` / `reading-scale:v1`（`src/App.tsx`）。

### 3.4 双份 `05-code-visual.html`

- `site/src/fixtures/05-code-visual.html`：供 `recorder/scripts/verify-fixtures.ts` 校验。
- `site/public/assets/05-code-visual.html`：供前端 `CodeVisualEmbed.tsx` 通过 iframe 加载。
- `recorder/scripts/exp08b-code-visual.ts` 已改为自动双写两份路径；`verify-site.mjs` 会校验两份文件逐字节完全一致。

### 3.5 防回退门禁（`site/scripts/verify-site.mjs` 与 `site/scripts/smoke-browser.mjs`）

`npm --prefix site run check` 会先执行 `gen-metrics` 与 `verify-site.mjs`，当前包含 **9 类静态检查**：

1. **路由与 `modalTabId` 闭环**：校验 `ALL_LABS` 与 `courseCatalog.ts` 中的 `labId` 都在对应画布的 `EP0X_*_MODAL_TABS` 或 `quiz` 内。
2. **`localStorage` key 唯一性**：确认 `ai-weekend-manual:quiz-done:v1` 仅存在于 `src/components/ChapterQuiz.tsx`，其余 `ai-weekend-manual:*` key（含 `theaterPrefs.ts` 独占的 `audio-muted:v1` 与 `theater-prefs:v1`）不跨文件重复定义或引用。
3. **禁用词与事实回退检查**：拦截已知错误数字/文案（如 `71×`、`ui_screen`、`code_diff`、`只读探查`、Q4 漂移表述）、已移除旧主题（如 `Cursor`、`AI IDE`、旧示例名）、夸张套话，以及旧设计文档名。
4. **静态图片存在性**：检查 `05-vision-eval.json` 与 `03-computer-use.json` 引用的图片是否都在 `site/public/` 下。
5. **派生指标解耦检查**：确保 `src/data/derivedMetrics.ts` 不含 `fixtures/` 导入，且 `derivedMetrics.generated.json` 合法可读。
6. **禁止硬编码画布时间戳**：扫描 `src/components/explainer/` 下全部 `/^Ep0\d.*\.tsx$/`（覆盖 `Ep0XInteractiveCanvas.tsx` 与 `Ep0XActs.tsx`），若出现 `seg(t, <数字>` 或 `seg(tRaw, <数字>` 直接报错。
7. **双份 HTML 一致性与模板包单一真源守卫**：校验两份 `05-code-visual.html` 逐字节一致，校验 `StarterKitPanel.tsx` 通过 `?raw` 直接导入 `../../../starter-kit/optional-mini-agent/agent.mjs?raw`，并校验源文件 `starter-kit/optional-mini-agent/agent.mjs` 本身包含 `mkdirSync`、`err.stdout`、`err.stderr`、`truncateLog`。
8. **配音清单与静态 MP3 完整性（`checkVoiceoverAssets()`）**：校验 `voiceoverManifest.generated.json` 合法可读、包含全部 `230` 拍、`audioSrc` 对应的 MP3 均存在于 `site/public/` 且体积 `> 1024` bytes，`durationSec >= audioDurationSec > 0`。
9. **前端精修守卫（`checkFrontendPolishGuards()`）**：拦截 `src/App.tsx` 中重复的 `约 {current.duration}` 与硬编码的 `8 组核心交互实验` / `8 组交互实验`；解析各 `Ep0XInteractiveCanvas.tsx` 的 `renderModalTab` 属性体确保不含 `markLabExplored(` 渲染副作用；确认 `src/components/TraceViewer.tsx` 无任何静态 `import ... from '../fixtures/'`。

`npm --prefix site run smoke`（`site/scripts/smoke-browser.mjs`）现覆盖：EP 01/EP 02 欢迎浮窗点击与播放推进、首屏零自动标记 `explored-labs:v2`、工具箱打开 EP 03 盲测浮窗（无嵌套浮窗按钮、关闭清除 `lab=`、可再次打开）、全部 7 集剧场与手册渲染、手册懒加载右栏 TOC（`>= 3` 项）与无 `"约 约"` / 无原始反引号检查、零 `console.error` / `pageerror`，以及 6 项响应式几何、字幕与交互断言：

1. **`1024×768` 单行 `44px` 顶栏与底栏视口校验**：`header` 高度 `<= 48px`（不折行），进度条 `input[aria-label="课程进度条"]` 的 `bottom <= 770px`；同时在 `390×844` 下验证 `.theater-caption-text` 字号 `>= 12px`。
2. **大画布面积校验**：`1440×820`（`#/01-landscape`）下 `16:9` 画布容器高度 `>= 580px`（`> 70%` 视口高度），`1280×720`（`#/01-landscape`）下高度 `>= 500px`（`> 69%` 视口高度）。
3. **`1280×720` 零抖动不变性校验**：对比 `#/01-landscape` `t=0`、连续点击 3 次 `前进到下一步讲解`（字幕变化与 `activeLabCta` 浮出）、以及 `#/03-models-eval?t=120&pause=1`（`renderedControls` 浮出）三种状态下画布容器的宽高偏差均 `< 1px`。
4. **分句字幕零截断与进度推进校验**：在 `1280×720` 下跳转至 `#/06-build-project` 的 `s5-win-keys` 拍点（由 `voiceoverManifest.generated.json` 动态计算起始秒），验证首条 `.theater-caption-text` 长度为 `1..58` 且 `scrollHeight <= clientHeight + 3`；通过进度条原生 setter 前进 `+12s` 后，验证字幕文本切换、长度仍 `<= 58` 且无纵向裁剪。
5. **结集完成浮层校验**：在 `#/06-build-project` 将进度条拖至 `max`，断言 `重播本集`、`自测` 与 `查看最后一帧` 按钮可见，并点击 `查看最后一帧` 确认浮层正常关闭。
6. **专注模式 `Escape` 退出校验**：在 `#/01-landscape` 验证 `header` 可见，派发 `f` 键后 `header` 消失，再派发 `Escape` 键后 `header` 恢复可见。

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
2. 如希望进一步精简首屏预加载 JS（当前 `course-scripts` 约 `141.30 kB raw / 52.13 kB gzip`），可将仅用于 CLI 断点缓存的 `textHash` 从运行时清单中拆分出来。
3. 后续修改脚本或手册文案后，依次执行 `node recorder/scripts/verify-fixtures.ts`、`npm --prefix site run check` 与 `npm --prefix site run smoke`。
4. 构建产物 `site/dist`（含 `assets/audio/` 下 230 份静态 MP3）为纯静态文件，可直接部署到任意静态托管平台。
