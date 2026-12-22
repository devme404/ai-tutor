import { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Code2,
  Download,
  FileText,
  FolderGit2,
  ListTodo,
  Terminal,
} from 'lucide-react';
import { CodeBlock } from './CodeBlock.tsx';
import specRaw from '../../../starter-kit/SPEC.template.md?raw';
import agentsRaw from '../../../starter-kit/AGENTS.md?raw';
import verifyUiRaw from '../../../starter-kit/verify-ui.mjs?raw';
import agentRaw from '../../../starter-kit/optional-mini-agent/agent.mjs?raw';
import proj01Raw from '../../../starter-kit/projects/01-course-schedule.md?raw';
import proj02Raw from '../../../starter-kit/projects/02-markdown-notes.md?raw';
import proj03Raw from '../../../starter-kit/projects/03-api-cost-tracker.md?raw';

const combinedProjectsRaw = [proj01Raw, proj02Raw, proj03Raw]
  .map((s) => s.trimEnd())
  .join('\n\n---\n\n');

export type StarterTabId =
  | 'commands'
  | 'spec'
  | 'agents'
  | 'verify'
  | 'agent'
  | 'projects';

const TABS: Array<{
  id: StarterTabId;
  label: string;
  filename: string;
  icon: typeof Terminal;
  lang: string;
  code: string;
}> = [
  {
    id: 'commands',
    label: '启动命令 (Pi / OpenCode)',
    filename: 'setup-commands.ps1',
    icon: Terminal,
    lang: 'powershell',
    code: `# 1. 确认基础环境（Windows Terminal 内运行）
node -v
git --version

# 2A. 方案 A（推荐极简内核 · Pi）
npm install -g @earendil-works/pi-coding-agent
$env:DEEPSEEK_API_KEY="把发给你的 sk-xxx 填在这里"
pi --model deepseek/deepseek-flash

# 2B. 方案 B（全功能套件 · OpenCode，与方案 A 二选一）
# npm install -g opencode-ai
# $env:DEEPSEEK_API_KEY="把发给你的 sk-xxx 填在这里"
# opencode -m deepseek/deepseek-flash

# --- 若 PowerShell 报「禁止运行脚本」请先执行一次 ---
# Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
# 验证 Key 是否生效（注意别在截图里露出真密钥）: echo $env:DEEPSEEK_API_KEY

# --- macOS / Linux / Git Bash 可将 $env 替换为 ---
# export DEEPSEEK_API_KEY="把发给你的 sk-xxx 填在这里"
# test -n "$DEEPSEEK_API_KEY" && echo OK`,
  },
  {
    id: 'spec',
    label: 'SPEC.template.md',
    filename: 'SPEC.template.md',
    icon: FileText,
    lang: 'markdown',
    code: specRaw.trimEnd(),
  },
  {
    id: 'agents',
    label: 'AGENTS.md（15行范例）',
    filename: 'AGENTS.md',
    icon: FolderGit2,
    lang: 'markdown',
    code: agentsRaw.trimEnd(),
  },
  {
    id: 'verify',
    label: 'verify-ui.mjs',
    filename: 'verify-ui.mjs',
    icon: Code2,
    lang: 'javascript',
    code: verifyUiRaw.trimEnd(),
  },
  {
    id: 'agent',
    label: 'agent.mjs (选做)',
    filename: 'agent.mjs',
    icon: Bot,
    lang: 'javascript',
    code: agentRaw.trimEnd(),
  },
  {
    id: 'projects',
    label: '3 个实战选题',
    filename: 'projects-briefs.md',
    icon: ListTodo,
    lang: 'markdown',
    code: combinedProjectsRaw,
  },
];

interface StarterKitPanelProps {
  initialTabId?: StarterTabId;
}

export function StarterKitPanel({ initialTabId = 'commands' }: StarterKitPanelProps = {}) {
  const [tabId, setTabId] = useState<StarterTabId>(initialTabId);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    setTabId(initialTabId);
  }, [initialTabId]);

  const active = TABS.find((t) => t.id === tabId) ?? TABS[0];

  const handleDownload = () => {
    const blob = new Blob([active.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = active.filename;
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1600);
  };

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const isSel = t.id === active.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTabId(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  isSel
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
            downloaded
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
              : 'border-stone-200 bg-white text-stone-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
          }`}
        >
          {downloaded ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
          {downloaded ? `已下载 ${active.filename}` : `下载 ${active.filename}`}
        </button>
      </div>

      <div className="p-4">
        <CodeBlock code={active.code} language={active.lang} />
      </div>
    </div>
  );
}
