# 工程现状与接手指南（HANDOFF）

本文记录项目当前状态、文件编号映射、架构约定与接手注意事项，供后续维护者直接对照查代码。

## 1. 当前状态摘要

目前 7 集课程内容已全部对齐并通过静态校验与构建：

- 分镜脚本：7 集共 179 拍 / 35:44（`site/src/data/scripts/`）
- 交互画布：7 个主画布组件（`site/src/components/explainer/`）
- 参考手册正文：7 篇 MDX（`site/src/content/`）
- 实录快照：15 份（`site/src/fixtures/`，含 14 份 JSON 与 1 份 `05-code-visual.html`）

最近完成的主要调整：

1. 移除已过时的 `AI IDE` / `Cursor` 工具分类，统一收敛为 3 大主流工具形态。
2. 将本地 24GB 显存部署与 MoE 计算内容从 EP 03 迁入 EP 07。
3. EP 04–06 统一围绕同一个 `note-cli` 小项目重新录制并同步快照与指标。
4. 修复 EP 01、EP 02 欢迎浮窗的点击关闭与播放启动行为。
5. 统一去除了文案中的夸张形容词和套话，并补充到 `verify-site.mjs` 门禁。
6. 升级了 EP 01、EP 02 的画布动画结构与分幕节奏。
7. 修复了 EP 05、EP 06 残留的旧实验文案与死数据。
8. 删除了已过时的根目录旧设计文档（`doc.md`、`experiments.md`）与临时缓存目录（`recorder/work/`），清理了未使用的代码导出。

## 2. 核心文件映射表（注意历史编号错位）

因为课程顺序经历过重组，EP 集数与部分脚本、画布、MDX 文件名中的数字不一致。修改前务必按此表核对：

| 集数 | 路由 slug | 脚本文件 | 画布组件（`site/src/components/explainer/`） | 手册 MDX（`site/src/content/`） | 关联快照（`site/src/fixtures/`） |
| :--- | :--- | :--- | :--- | :--- | :--- |
| EP 01 | `01-landscape` | `site/src/data/scripts/ep01.ts` | `Ep01InteractiveCanvas.tsx` | `00_setup.mdx` | `03-harness-opencode.json`, `03-harness-pi.json` |
| EP 02 | `02-principles` | `site/src/data/scripts/ep02Principles.ts` | `Ep02PrinciplesCanvas.tsx` | `01_llm_principles.mdx` | `01-tokenizer-moe.json` |
| EP 03 | `03-models-eval` | `site/src/data/scripts/ep05.ts` | `Ep05InteractiveCanvas.tsx` | `01_llm_basics.mdx` | `01-blind-test.json` |
| EP 04 | `04-context-cache` | `site/src/data/scripts/ep02.ts` | `Ep02InteractiveCanvas.tsx`（含 `Ep02Acts.tsx`） | `02_context_cache.mdx` | `02-cache-hit.json`, `02-context-noise.json` |
| EP 05 | `05-agent-harness` | `site/src/data/scripts/ep03.ts` | `Ep03InteractiveCanvas.tsx` | `03_agent_harness.mdx` | `03-mini-agent-*.json`, `03-harness-*.json`, `03-web-search.json`, `03-computer-use.json` |
| EP 06 | `06-build-project` | `site/src/data/scripts/ep06.ts` | `Ep06InteractiveCanvas.tsx` | `04_build_with_agent.mdx` | `04-vibe-disaster.json`, `04-spec-success.json` |
| EP 07 | `07-extensions` | `site/src/data/scripts/ep04.ts` | `Ep04InteractiveCanvas.tsx` | `05_extensions.mdx` | `01-tokenizer-moe.json`, `05-vision-eval.json`, `05-code-visual.html`, `05-workflow-trace.json` |

## 3. 关键架构约定与注意事项

### 3.1 时间轴约定

- EP 01–03（`ep01.ts`、`ep02Principles.ts`、`ep05.ts`）对应的画布完全由脚本导出的 `beatMap` / `actMap` 驱动，调整拍长后动画窗口会自动跟随。
- EP 04–07（`ep02.ts`、`ep03.ts`、`ep06.ts`、`ep04.ts`）对应的画布内部存在固定秒数的 `seg(t, ...)` 调用。只改文字时请保持原有 beat `id` 和 `durationSec` 不变；如果必须增删拍或改秒数，需要同步更新对应画布里的 `seg(t, ...)` 区间。

### 3.2 派生指标单一真相源

- `site/src/data/derivedMetrics.ts` 直接从 `site/src/fixtures/*.json` 读取并计算关键统计数据（如分词倍率、盲测 Q4 数据、缓存命中率、噪声思考膨胀比、Pi 与 OpenCode 差异、Vibe 与 Spec 63.0× 对比等）。
- 更新快照后，优先复用 `derivedMetrics.ts` 导出值，避免在组件或文案中手写过期数字。

### 3.3 `localStorage` 归属与欢迎浮窗

- `site/src/components/explainer/InteractiveCanvasShell.tsx` 独占 `ai-weekend-manual:quiz-done:v1`，并统一管理剧场欢迎浮窗的显示与关闭状态。
- 其他文件不要重复引用或读写同一个 `ai-weekend-manual:*` key，`verify-site.mjs` 会校验 key 的归属唯一性。
- 现有其他 key 各自归属单一文件：`explored-labs:v2`（`src/lib/progress.ts`）、`module4-checklist:v2`（`src/components/PracticalChecklist.tsx`）、`read-chapters:v2` / `view-mode:v2` / `reading-scale:v1`（`src/App.tsx`）。

### 3.4 双份 `05-code-visual.html`

- `site/src/fixtures/05-code-visual.html`：供 `recorder/scripts/verify-fixtures.ts` 校验。
- `site/public/assets/05-code-visual.html`：供前端 `CodeVisualEmbed.tsx` 通过 iframe 加载。
- 这两份文件都要保留。另外注意，`recorder/scripts/exp08b-code-visual.ts` 目前只写入 `site/src/fixtures/05-code-visual.html`，如果重跑该脚本，需要同步复制到 `site/public/assets/05-code-visual.html`（或自行修改脚本让它双写）。

### 3.5 防回退门禁（`site/scripts/verify-site.mjs`）

`npm --prefix site run check` 会先执行 `site/scripts/verify-site.mjs`，目前包含 4 类检查：

1. 路由与 `modalTabId` 闭环：校验 `ALL_LABS` 与 `courseCatalog.ts` 中的 `labId` 都在对应画布的 `EP0X_*_MODAL_TABS` 或 `quiz` 内。
2. `localStorage` key 唯一性：确认 `ai-weekend-manual:quiz-done:v1` 仅存在于 `InteractiveCanvasShell.tsx`，其余 `ai-weekend-manual:*` key 不跨文件重复定义或引用。
3. 禁用词与事实回退检查：拦截已知错误数字/文案（如 `71×`、`ui_screen`、`code_diff`）、已移除旧主题（如 `Cursor`、`AI IDE`、旧示例名）、夸张套话，以及已删除旧文档名（`doc.md`、`experiments.md`）。
4. 静态图片存在性：检查 `05-vision-eval.json` 与 `03-computer-use.json` 引用的图片是否都在 `site/public/` 下。

### 3.6 本地重录实验（`recorder/scripts/`）

当前实际包含以下 14 个脚本：

- `exp01-tokenizer-moe.ts`：分词对比与 MoE 参数快照
- `exp02-blind-test.ts`：4 题盲测数据录制
- `exp03-cache-hit.ts`：前缀缓存命中与失效对照
- `exp04-context-noise.ts`：干净上下文与 90 条噪声对照
- `exp05-mini-agent.ts`：无护栏与有护栏 mini agent 对照
- `exp06a-harness.ts`：Pi 与 OpenCode 轨迹对比
- `exp06b-web-search.ts`：检索去噪与整页 HTML 体积对比
- `exp06c-computer-use.ts`：GUI 视觉操作与弹窗误点记录
- `exp07-vibe-vs-spec.ts`：Vibe Coding 与 SPEC+单测对照
- `exp08a-vision-eval.ts`：15 图多模态 Eval（v1/v2）
- `exp08b-code-visual.ts`：生成单文件 `05-code-visual.html`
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

1. 审查当前未提交改动（`git status -s` / `git diff`），确认无误后按模块整理提交。
2. 在常规终端运行 `npm --prefix site run smoke`，并人工快速预览 EP 01、EP 02 新增动画的播放节奏与欢迎浮窗交互。
3. 如需接入真实配音，先运行 `npm --prefix site run export-script -- --out=./voiceover.md` 导出讲稿，录制音频后再为对应脚本填入 `audioSrc`。
4. 构建产物 `site/dist` 为纯静态文件，可直接部署到任意静态托管平台。
