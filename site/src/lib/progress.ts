import { useEffect, useState } from 'react';

export type LabId =
  | 'snowball-bill'
  | 'llm-evolution'
  | 'tokenizer-moe'
  | 'blind-test'
  | 'attention-cache'
  | 'agent-loop'
  | 'vibe-race'
  | 'vision-eval';

export interface LabCatalogEntry {
  id: LabId;
  label: string;
  epCode: string;
  slug: string;
  labTabId: string;
}

export const ALL_LABS: LabCatalogEntry[] = [
  { id: 'snowball-bill', label: '多轮发包与缓存模拟器', epCode: 'EP 02', slug: '02-context-cache', labTabId: 'cost' },
  { id: 'attention-cache', label: '注意力分散与 Cache 扫描', epCode: 'EP 02', slug: '02-context-cache', labTabId: 'cache' },
  { id: 'agent-loop', label: 'Agent 护栏与工具阶梯', epCode: 'EP 03', slug: '03-agent-harness', labTabId: 'mini-agent' },
  { id: 'vision-eval', label: '15 图多模态 Eval 评测', epCode: 'EP 04', slug: '05-extensions', labTabId: 'vision' },
  { id: 'llm-evolution', label: '4 阶段模型能力演进', epCode: 'EP 05', slug: '01-llm-basics', labTabId: 'evolution' },
  { id: 'tokenizer-moe', label: '分词对照与 KV 显存计算', epCode: 'EP 05', slug: '01-llm-basics', labTabId: 'tokenizer' },
  { id: 'blind-test', label: '4 题盲测对比', epCode: 'EP 05', slug: '01-llm-basics', labTabId: 'blind' },
  { id: 'vibe-race', label: 'Vibe vs. Spec 消耗对比', epCode: 'EP 06', slug: '04-build-with-agent', labTabId: 'race' },
];

const STORAGE_KEY = 'ai-weekend-manual:explored-labs:v2';
const EVENT_NAME = 'ai-manual:labs-updated';

function readExplored(): LabId[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LabId[]) : [];
  } catch {
    return [];
  }
}

export function markLabExplored(id: LabId) {
  const current = readExplored();
  if (current.includes(id)) return;
  const next = [...current, id];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
}

export function useExploredLabs(): LabId[] {
  const [labs, setLabs] = useState<LabId[]>(readExplored);

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<LabId[]>).detail;
      setLabs(detail ?? readExplored());
    };
    window.addEventListener(EVENT_NAME, handler);
    return () => window.removeEventListener(EVENT_NAME, handler);
  }, []);

  return labs;
}
