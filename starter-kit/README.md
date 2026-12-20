# EP 06 本地实战包（`starter-kit`）

本目录是《AI 工程周末实战手册》**唯一需要你在本地终端操作**的极简模板包，适配纯 Windows 环境（无需 Docker / WSL2）。

---

## 3 步快速启动（约 10～15 分钟）

### 第 1 步：确认基础终端环境（Windows）
1. 推荐使用 **Windows Terminal**（比自带旧版 `cmd.exe` 稳定得多）。
2. 确认已安装 **Node.js 22+ LTS** 与 **Git for Windows**（含 Git Bash）：
   ```powershell
   node -v
   git --version
   ```

### 第 2 步：安装唯一推荐 Agent 并配置 API Key
任选以下单一入口之一（**不要同时装十几个插件或 MCP**，保持上下文干净）：

* **方案 A（推荐极简内核 · Pi）** — PowerShell：
  ```powershell
  npm install -g @earendil-works/pi-coding-agent
  $env:DEEPSEEK_API_KEY="把作者发给你的 sk-xxx 填在这里"
  pi --model deepseek/deepseek-flash
  ```
* **方案 B（全功能套件 · OpenCode）** — PowerShell：
  ```powershell
  npm install -g opencode-ai
  $env:DEEPSEEK_API_KEY="把作者发给你的 sk-xxx 填在这里"
  opencode -m deepseek/deepseek-flash
  ```
* **如果你打开的是 Git Bash / macOS / Linux**（注意语法不同！）：
  ```bash
  export DEEPSEEK_API_KEY="把作者发给你的 sk-xxx 填在这里"
  pi --model deepseek/deepseek-flash
  ```
* **常见踩坑提示**：
  - 提示「因为在此系统上禁止运行脚本」：在当前 PowerShell 窗口先执行 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` 后重试。
  - 验证环境变量是否生效：PowerShell 用 `echo $env:DEEPSEEK_API_KEY`（别在录屏/截图或对话里露出真密钥！）；Git Bash 用 `test -n "$DEEPSEEK_API_KEY" && echo OK`。

### 第 3 步：按 5 个习惯开工
1. 从 `projects/` 选 1 个题目（或用自己的小想法），复制 `SPEC.template.md` 为 `SPEC.md` 填好需求、I/O 契约、验收命令和“不做什么”。
2. 新建一个独立实验目录并 `git init`，先把 `SPEC.md` 与 `AGENTS.md` 提交一次（`git commit`）。
3. 第一句话先让 Agent 读 `SPEC.md` 并给出最小 `v0` 实现计划（Plan Mode），确认后再写代码与 `node --test` 单测，跑绿即 `git commit`。
4. 遇到上下文太长先用 `/compact`；同一 Bug 绕 5 轮仍不收敛立刻 `git checkout` 回滚并用 `/clear` 开新会话。
5. 如做前端页面，用 `verify-ui.mjs`（自动调用 Windows 系统自带 **Edge**，无需下载 Chromium）抓取控制台报错与截图确认无误。
