# AGENTS.md（15 行工程规范示例）

- 运行环境为 Windows + Node.js 22+（纯 ESM `.mjs` 或 TypeScript），优先使用 Node 原生模块与 `node:test`，**禁止未说明就执行 `npm install` 引入重型第三方库**。
- 严禁读取、打印或提交 `.env` 及任何 `sk-` 开头的密钥字符串。
- 每次修改逻辑后，必须运行项目测试命令（如 `node --test`）确认全部通过后再回复完成。
- 若包含前端界面，修改完成后运行构建检查，并配合 `verify-ui.mjs` 确认控制台 0 `pageerror` / `console.error`。
- 保持最小改动范围：只改当前需求相关文件，不顺手重构无关代码。
