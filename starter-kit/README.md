# EP 06 本地实战包（`starter-kit`）

本目录是《AI 工程周末实战手册》**唯一需要你在本地终端操作**的极简模板包，适配纯 Windows 环境（无需 Docker / WSL2）。

---

## 3 步快速启动（约 10～15 分钟）

### 第 1 步：确认基础终端环境（Windows）
1. 推荐使用 **Windows Terminal**（比自带旧版 `cmd.exe` 与 PowerShell 5.1 稳定得多）。
2. 确认已安装 **Node.js 22+ LTS** 与 **Git for Windows**（含 Git Bash）：
   ```powershell
   node -v
   git --version
   ```

### 第 2 步：安装唯一推荐 Agent 并配置 API Key
任选以下最稳的单一入口之一（**不要同时装十几个插件或 MCP**，保持上下文干净）：

* **方案 A（推荐极简内核 · Pi）**：
  ```powershell
  npm install -g @earendil-works/pi-coding-agent
  $env:DEEPSEEK_API_KEY="把作者发给你的 sk-xxx 填在这里"
  pi --model deepseek/deepseek-flash
  ```
* **方案 B（全功能套件 · OpenCode）**：
  ```powershell
  npm install -g opencode-ai
  $env:DEEPSEEK_API_KEY="把作者发给你的 sk-xxx 填在这里"
  opencode -m deepseek/deepseek-flash
  ```

### 第 3 步：按 5 个习惯开工
1. 从 `projects/` 选 1 个题目（或用自己的小想法），复制 `SPEC.template.md` 为 `SPEC.md` 填好需求与“不做什么”。
2. 新建一个独立实验目录并 `git init`，先把 `SPEC.md` 提交一次。
3. 指挥 Agent 先做最小可运行 `v0` + 自动化测试，跑通即 `git commit`。
4. 遇到 Agent 违背你的格式或命令习惯时，参照本目录 `AGENTS.md` 在你的项目根目录亲手写一份 15 行规则并新开会话验证。
5. 如做前端页面，用 `verify-ui.mjs`（自动调用 Windows 系统自带 **Edge**，无需下载 Chromium）抓取控制台报错与截图确认无误。
