import { useEffect, useState } from 'react';

export type LabId =
  | 'ai-ecosystem'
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
  { id: 'ai-ecosystem', label: '主流大模型与 3 大工具形态快照', epCode: 'EP 01', slug: '01-landscape', labTabId: 'ecosystem' },
  { id: 'tokenizer-moe', label: 'BPE 分词实验室', epCode: 'EP 02', slug: '02-principles', labTabId: 'tok' },
  { id: 'llm-evolution', label: '4 阶段模型能力演进', epCode: 'EP 02', slug: '02-principles', labTabId: 'evo' },
  { id: 'blind-test', label: '4 题真实盲测擂台 (Q1–Q4)', epCode: 'EP 03', slug: '03-models-eval', labTabId: 'blind' },
  { id: 'snowball-bill', label: '多轮发包与缓存模拟器', epCode: 'EP 04', slug: '04-context-cache', labTabId: 'cost' },
  { id: 'attention-cache', label: '注意力分散与 Cache 扫描', epCode: 'EP 04', slug: '04-context-cache', labTabId: 'cache' },
  { id: 'agent-loop', label: 'Agent 护栏与工具阶梯', epCode: 'EP 05', slug: '05-agent-harness', labTabId: 'mini' },
  { id: 'vibe-race', label: 'Vibe vs. Spec 63.0× 对比', epCode: 'EP 06', slug: '06-build-project', labTabId: 'race' },
  { id: 'vision-eval', label: '15 图多模态 Eval 与本地部署', epCode: 'EP 07', slug: '07-extensions', labTabId: 'vision' },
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
