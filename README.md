# AI 工程入门与实战（互动课程站）

一个面向初学者的 AI 工程入门互动课程网站，共 7 集，支持「动画剧场」和「参考手册」两种阅读模式。

网站采用纯静态前端架构：页面直接使用本地保存的实录快照数据（不依赖浏览器直连模型 API），并提供 EP 06 所需的本地实战模板包。

- 实录数据来源：`DeepSeek` 官方 API（本地脚本录制后脱敏入库）
- 生态与数据快照日期：`2026-12-19`
- 贯穿主线：EP 04–06 统一围绕同一个 `note-cli` 小项目展开（重发与缓存 → Agent 与 Harness 护栏 → SPEC 与单测交付）

## 课程总览（7 集，合计 179 拍 / 35:44）

| 集数 | 标题 | 学习模式 | 拍数 / 时长 | 核心内容 |
| :--- | :--- | :--- | :--- | :--- |
| EP 01 | 体验与全景：今天的 AI 发展到哪了？ | 网页 | 32 拍 / 09:01 | 顾问与数字员工对比、三元总公式、闭源与开源权重、订阅与 API、主流 3 大工具形态 |
| EP 02 | LLM 原理课：一句话在大脑里的完整旅程 | 网页 | 42 拍 / 11:56 | BPE 分词实测、Embedding、自注意力与中间遗忘、无状态 JSON、逐字预测、幻觉与推理草稿 |
| EP 03 | 选型与评测：判断新模型真强假强 | 网页 | 16 拍 / 03:09 | 5 维评测法、4 题真实盲测与 Q4 反转、隐藏思考税与 `max_tokens` 截断、日常路由表 |
| EP 04 | `note-cli` 第 1 幕：重发、噪声与缓存 | 网页 | 26 拍 / 02:36 | 多轮无状态重发账本、90 条无关噪声导致思考膨胀、前缀缓存命中与失效、`/compact` 与 `/clear` |
| EP 05 | `note-cli` 第 2 幕：Agent、Harness 与安全 | 网页 | 24 拍 / 02:52 | 4 步 `while` 循环与输出截断护栏、Pi 与 OpenCode 对比、L1–L4 工具阶梯、网页去噪与 GUI 越权风险 |
| EP 06 | `note-cli` 第 3 幕：实战交付真项目 | 本地终端 | 19 拍 / 02:50 | Vibe Coding 与 SPEC+单测 63.0× 对比、概率衰减与假绿灯排查、`AGENTS.md`、30 秒 Diff 审查、3 选 1 实战 |
| EP 07 | 进阶拓展：本地部署、Eval 与 Workflow | 网页 | 20 拍 / 03:20 | 24GB 显存部署与 MoE 估算、15 图多模态 Eval（2/15 → 15/15）、代码驱动可视化、3 节点 Workflow |

> 说明：时长为分镜脚本的自动播放总时长（配音前基准）。完整阅读与动手练习时间会更长。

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

# 2. 启动本地开发服务器
npm --prefix site run dev

# 3. 执行站点一致性检查、TypeScript 检查与生产构建
#    （依次运行 verify-site.mjs、tsc --noEmit、vite build）
npm --prefix site run check

# 4. 导出 7 集分镜口播稿（Markdown）
npm --prefix site run export-script -- --out=./voiceover.md

# 5. 运行浏览器冒烟测试（需要本机有可用的 Chromium）
npm --prefix site run smoke

# 6. 校验本地实录快照（脱敏、字段完整性与单调性）
node recorder/scripts/verify-fixtures.ts
```

## 环境与安全提示

- 只是浏览、修改前端或构建静态站点时，不需要配置任何 API Key，也不需要创建 `.env`。
- 只有在本地重跑 `recorder/scripts/` 实验脚本重新录制快照时，才需要复制 `.env.example` 为 `.env`，并填入自己的 `DEEPSEEK_API_KEY`。
- `.env` 已被 `.gitignore` 忽略，请勿提交到 git 仓库，也不要在日志、截图或文档中泄露真实密钥。

## 进一步阅读

如果你要继续开发、改脚本、重录实验或部署上线，请先阅读 [HANDOFF.md](./HANDOFF.md)。
