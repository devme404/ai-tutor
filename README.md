# AI 工程入门与实战（互动课程站）

一个面向入门学习者的定制化 AI 工程互动课程网站，共 7 集，支持「动画剧场」和「参考手册」两种阅读模式。不需要提前背语法或装复杂环境，遇到终端、Git、代码概念都会用大白话随用随讲；EP 01–05 与 EP 07 全程在网页中完成，仅 EP 06 需打开本地终端做实战。

网站采用纯静态前端架构：页面直接使用本地保存的实录快照数据（不依赖浏览器直连模型 API），通过构建期派生指标与按集懒加载实现轻量首屏（初始入口 + 预加载 JS 约 **551 KB raw / 180 KB gzip**），并提供 EP 06 所需的本地实战模板包。全 7 集共 **230 拍** 已接入本地 CUDA 合成的 Qwen3-TTS 配音（音色 `serena`，模型 `qwen-talker-0.6b-customvoice-Q8_0.gguf`，原始音频 **62:58** / **23 MB** MP3；含每拍 `0.4s` 呼吸留白后总时长 **`64:30`**），播放器支持倍速（`0.75x / 1x / 1.5x`）与一键静音切换（`M` 键）。

- 实录数据来源：`DeepSeek` 官方 API（本地脚本录制后脱敏入库）
- 生态与数据快照日期：`2026-12-19`
- 贯穿主线：EP 04–06 统一围绕同一个 `note-cli` 小项目展开（重发与缓存 → Agent 与 Harness 护栏 → SPEC 与单测交付）

## 课程总览（7 集，合计 230 拍 / 64:30）

| 集数 | 标题 | 学习模式 | 拍数 / 时长 | 核心内容 |
| :--- | :--- | :--- | :--- | :--- |
| EP 01 | 体验与全景：今天的 AI 发展到哪了？ | 网页 | 32 拍 / 10:18 | 顾问与数字员工对比（`note-cli` 效果预览）、三元总公式、闭源与开源权重、订阅与 API、主流 3 大工具形态（去剧透） |
| EP 02 | LLM 原理课：一句话在大脑里的完整旅程 | 网页 | 42 拍 / 13:03 | BPE 分词实测、Embedding、自注意力与中间遗忘、无状态 JSON（含 `system` vs `user` 分工）、逐字预测、幻觉与推理草稿 |
| EP 03 | 选型与评测：判断新模型真强假强 | 网页 | 32 拍 / 09:35 | 5 维评测法、1M Token 与 4 列账单、TTFT/TPS、Q2/Q3/Q1/Q4 全 4 题盲测与过度思考、`max_tokens` 截断、10 分钟试金石与 `80/15/5` 路由 |
| EP 04 | `note-cli` 第 1 幕：重发、噪声与缓存 | 网页 | 35 拍 / 07:50 | 多轮无状态重发账本、90 条噪声 7.1× 思考膨胀、前缀缓存（97.4% vs 0.0%）、好上下文 4 积木、长资料 RAG、`/compact` 与 `/clear` 落盘 |
| EP 05 | `note-cli` 第 2 幕：Agent、Harness 与安全 | 网页 | 33 拍 / 08:48 | 输出截断护栏、Pi vs OpenCode、`Tool Calling / MCP / Skills / Sub-agents`、L1–L4 工具阶梯与 L3 浏览器验收、第一周 3 个安全雷区与审批门禁 |
| EP 06 | `note-cli` 第 3 幕：实战交付真项目 | 本地终端 | 33 拍 / 08:47（+ 60 min 实战） | 63.0× 实录口径、AI 反问法起草半页 `SPEC.md`、真实开工五步节拍、报错 3 件套、5 轮止损、假绿灯 Diff、`AGENTS.md` 与 30 秒审查 |
| EP 07 | 进阶拓展：Eval、Workflow、多模态与毕业路线图 | 网页 | 23 拍 / 06:05 | 15 图微型 Eval（`2/15 → 15/15`）、3 节点确定性 Workflow、代码画布 vs 生图、按需选修的本地部署与 24GB 显存、毕业行动路线图 |

> 说明：时长已与实合成的 Qwen3-TTS 配音自动同步（各集表内时长采用与播放器及导出口播稿一致的向下取整 `MM:SS`，每拍含 `0.4s` 呼吸留白；总计 `3869.9s` ≈ `64:30` / `64.50 min`，原始纯音频 `3777.9s` ≈ `62:58`）。完整阅读与动手练习时间会更长。

## 目录结构

```text
ai-tutor/
├── site/           # React + Vite + TypeScript + MDX 前端站点、交互画布、校验脚本与静态快照
├── recorder/       # 本地实验录制、数据脱敏归一化和快照校验脚本
├── starter-kit/    # EP 06 本地实战模板（AGENTS.md、SPEC 模板、3 个可选项目、最小 Agent 示例）
├── .env.example    # 环境变量示例文件（仅本地重录实验时需要）
├── README.md       # 项目总入口（本文件）
└── HANDOFF.md      # 工程现状、文件映射与后续接手指南
```

## 常用命令

```bash
# 1. 安装前端依赖
npm --prefix site install

# 2. 启动本地开发服务器（自动先运行 gen-metrics）
npm --prefix site run dev

# 3. 单独重新生成构建期派生指标 JSON
npm --prefix site run gen-metrics

# 4. 执行站点一致性检查、TypeScript 检查与生产构建
#    （依次运行 gen-metrics、verify-site.mjs、tsc --noEmit、vite build）
npm --prefix site run check

# 5. 导出 7 集分镜口播稿（Markdown）
npm --prefix site run export-script -- --out=./voiceover.md

# 6. 增量重合成/补齐配音（需本机先启动 qwentts.cpp tts-server）
npm --prefix site run gen-voiceover -- --url=http://127.0.0.1:4455 --voice=serena --lang=auto

# 7. 运行浏览器冒烟测试（需要本机有可用的 Chromium）
npm --prefix site run smoke

# 8. 校验本地实录快照（脱敏、字段完整性与单调性）
node recorder/scripts/verify-fixtures.ts
```

## 环境与安全提示

- 只是浏览、修改前端或构建静态站点时，不需要配置任何 API Key，也不需要创建 `.env`。
- 只有在本地重跑 `recorder/scripts/` 实验脚本重新录制快照时，才需要复制 `.env.example` 为 `.env`，并填入自己的 `DEEPSEEK_API_KEY`。
- `.env` 已被 `.gitignore` 忽略，请勿提交到 git 仓库，也不要在日志、截图或文档中泄露真实密钥。

## 进一步阅读

如果你要继续开发、改脚本、重录实验或部署上线，请先阅读 [HANDOFF.md](./HANDOFF.md)。
