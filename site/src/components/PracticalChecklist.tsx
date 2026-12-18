import { useEffect, useState } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { InlineCodeText } from './InlineCodeText.tsx';

const CHECKLIST_KEY = 'ai-weekend-manual:module4-checklist:v2';
const CHECKLIST_EVENT = 'ai-manual:checklist-updated';

const TASKS = [
  { id: 'spec', label: '1. 复制 `SPEC.template.md` 写清 I/O、验收命令与「本阶段不做什么」' },
  { id: 'v0', label: '2. 指挥 Agent 完成最小可运行 v0 并跑通首批 `node --test` 后 `git commit`' },
  { id: 'agents', label: '3. 遇到习惯冲突时编写 15–30 行 `AGENTS.md` 并新开会话验证生效' },
  { id: 'verify', label: '4. 30 秒审完 `git diff` 并跑全量验收（前端用 `verify-ui.mjs` 检查 0 报错）' },
];

function readChecklist(): string[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function PracticalChecklist() {
  const [doneIds, setDoneIds] = useState<string[]>(readChecklist);

  useEffect(() => {
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<string[]>).detail;
      setDoneIds(detail ?? readChecklist());
    };
    window.addEventListener(CHECKLIST_EVENT, onSync);
    return () => window.removeEventListener(CHECKLIST_EVENT, onSync);
  }, []);

  const toggleCheck = (id: string) => {
    setDoneIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(CHECKLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent(CHECKLIST_EVENT, { detail: next }));
      return next;
    });
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-stone-50/90 p-4">
      <div className="mb-2.5 flex items-center justify-between text-xs">
        <span className="font-extrabold text-stone-900">
          EP 06 实战动作打卡（{doneIds.length}/{TASKS.length}）
        </span>
        <span className="text-[11px] text-stone-500">本地进度自动保存在浏览器中</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {TASKS.map((t) => {
          const checked = doneIds.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => toggleCheck(t.id)}
              className={`flex items-start gap-2 rounded-xl border p-2.5 text-left text-xs transition ${
                checked
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
              }`}
            >
              {checked ? (
                <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <Square className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
              )}
              <span className={checked ? 'line-through opacity-80' : ''}>
                <InlineCodeText text={t.label} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
