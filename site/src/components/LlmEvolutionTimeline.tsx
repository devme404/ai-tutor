import { useEffect, useState } from 'react';
import { Bot, Brain, CheckCircle2, FileText, Play, RotateCcw, Terminal } from 'lucide-react';
import { markLabExplored } from '../lib/progress.ts';

interface EraSpec {
  id: number;
  tag: string;
  name: string;
  subtitle: string;
  mechanism: string;
  thinking?: string;
  output: string;
  toolCall?: { name: string; args: string; result: string };
  badge: { text: string; tone: 'amber' | 'sky' | 'violet' | 'emerald' };
}

const ERAS: EraSpec[] = [
  {
    id: 0,
    tag: 'ERA 01',
    name: 'Pre-training 续写机',
    subtitle: '自回归下一 Token 预测',
    mechanism: '纯预训练模型只拟合语料分布，没有“指令-回答”对齐模板，因此把问题当成试卷片段继续往下续写。',
    output: '，并将答案保留两位小数。\n练习 2：计算 19 × 34 并写入 output.txt。\n练习 3：将上述两题结果求和后输出……',
    badge: { text: '仅做文本续写', tone: 'amber' },
  },
  {
    id: 1,
    tag: 'ERA 02',
    name: 'Post-training 对话助手',
    subtitle: 'SFT + RLHF 对齐',
    mechanism: '经指令微调与偏好对齐后能直接作答，但单步前向计算多位数乘法易出错（621），且无文件执行权限。',
    output: '13 × 47 的计算结果是 621。\n我是纯文本对话助手，无法直接帮你创建或写入 result.txt 文件，请手动复制保存。',
    badge: { text: '直接输出易算错 · 无工具', tone: 'sky' },
  },
  {
    id: 2,
    tag: 'ERA 03',
    name: 'Reasoning 推理模型',
    subtitle: 'Test-time Compute 思考预算',
    mechanism: '回答前先在 <reasoning_content> 中分配计算量做拆步演算与反向验算，用推理阶段耗时换取更高准确率。',
    thinking: '拆解 13 × 47 = 13 × (40 + 7) = 520 + 91 = 611。反向验算：10×47 + 3×47 = 470 + 141 = 611，一致。',
    output: '计算结果为 611（13 × 40 + 13 × 7 = 520 + 91）。\n如在纯聊天界面中，仍需外部程序代为写入文件。',
    badge: { text: '思考链自检 · 算对 611', tone: 'violet' },
  },
  {
    id: 3,
    tag: 'ERA 04',
    name: 'Agent 与原生多模态',
    subtitle: '推理 + Tool Calling 闭环',
    mechanism: '结合多模态输入、内部分步推理与结构化函数调用协议，发出工具参数交由宿主 Harness 执行落盘。',
    thinking: '先确认 13 × 47 = 611，再调用 write_file 将结果写入 result.txt。',
    toolCall: {
      name: 'write_file',
      args: '{ "path": "result.txt", "content": "611\\n" }',
      result: 'OK: Wrote 4 bytes to result.txt (exit=0)',
    },
    output: '已完成计算并将结果 611 写入 result.txt。',
    badge: { text: '推理 + 真实文件执行', tone: 'emerald' },
  },
];

const BADGE_CLS = {
  amber: 'bg-amber-100 text-amber-900',
  sky: 'bg-sky-100 text-sky-900',
  violet: 'bg-violet-100 text-violet-900',
  emerald: 'bg-emerald-100 text-emerald-900',
};

interface LlmEvolutionTimelineProps {
  initialEra?: number;
  autoStartPlay?: boolean;
}

export function LlmEvolutionTimeline({
  initialEra = 0,
  autoStartPlay = false,
}: LlmEvolutionTimelineProps = {}) {
  const [eraIdx, setEraIdx] = useState(initialEra);
  const [autoPlay, setAutoPlay] = useState(autoStartPlay);
  const [typedChars, setTypedChars] = useState(0);
  const [toolDone, setToolDone] = useState(false);

  useEffect(() => {
    setEraIdx(initialEra);
    setAutoPlay(autoStartPlay);
  }, [initialEra, autoStartPlay]);

  const era = ERAS[eraIdx];
  const fullStreamLen = (era.thinking?.length ?? 0) + era.output.length;

  useEffect(() => {
    setTypedChars(0);
    setToolDone(false);
    const interval = setInterval(() => {
      setTypedChars((prev) => {
        if (prev >= fullStreamLen) {
          clearInterval(interval);
          return prev;
        }
        return prev + 4;
      });
    }, 22);
    return () => clearInterval(interval);
  }, [eraIdx, fullStreamLen]);

  useEffect(() => {
    if (typedChars >= fullStreamLen && era.toolCall && !toolDone) {
      const t = setTimeout(() => setToolDone(true), 240);
      return () => clearTimeout(t);
    }
  }, [typedChars, fullStreamLen, era.toolCall, toolDone]);

  useEffect(() => {
    if (!autoPlay) return;
    if (typedChars < fullStreamLen) return;
    if (era.toolCall && !toolDone) return;

    const nextTimer = setTimeout(() => {
      if (eraIdx < ERAS.length - 1) {
        setEraIdx((i) => i + 1);
      } else {
        setAutoPlay(false);
      }
    }, 1200);
    return () => clearTimeout(nextTimer);
  }, [autoPlay, eraIdx, typedChars, fullStreamLen, era.toolCall, toolDone]);

  const thinkLen = era.thinking?.length ?? 0;
  const shownThinking = era.thinking ? era.thinking.slice(0, Math.min(typedChars, thinkLen)) : '';
  const shownOutput = typedChars > thinkLen ? era.output.slice(0, typedChars - thinkLen) : '';

  const selectEra = (idx: number) => {
    setAutoPlay(false);
    setEraIdx(idx);
    markLabExplored('llm-evolution');
  };

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div>
          <h4 className="text-sm font-bold text-stone-900">
            模型能力演进对照：同一输入在 4 个阶段下的行为差异
          </h4>
          <p className="text-xs text-stone-500">
            点击任意阶段卡片或点击「连续演示」，观察模型如何从文本续写演进至工具闭环
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              markLabExplored('llm-evolution');
              setEraIdx(0);
              setAutoPlay(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            {autoPlay ? '演示中…' : '连续演示 4 阶段'}
          </button>
          <button
            type="button"
            onClick={() => selectEra(eraIdx)}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-600 hover:bg-stone-100"
            title="重播当前阶段输出"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="p-5">
        <div className="grid gap-2 sm:grid-cols-4">
          {ERAS.map((item, idx) => {
            const active = idx === eraIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectEra(idx)}
                className={`relative rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-200'
                    : 'border-stone-200 bg-stone-50/60 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className={active ? 'text-blue-700' : 'text-stone-400'}>{item.tag}</span>
                  <span className={`rounded-full px-1.5 py-0.5 ${BADGE_CLS[item.badge.tone]}`}>
                    {idx + 1}/4
                  </span>
                </div>
                <div className="mt-1 text-xs font-bold text-stone-900">{item.name}</div>
                <div className="mt-0.5 text-[11px] text-stone-500">{item.subtitle}</div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-4 rounded-xl border border-stone-200 bg-zinc-950 p-4 text-zinc-100 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs">
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                统一输入
              </span>
              <span className="font-mono text-zinc-100">
                “请计算 13 × 47 并把结果写入 result.txt”
              </span>
            </div>

            {era.thinking && (
              <div className="rounded-lg border border-violet-500/40 bg-violet-950/30 p-3 text-xs">
                <div className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-bold text-violet-300">
                  <Brain className="h-3.5 w-3.5" />
                  &lt;reasoning_content&gt; 推理草稿区
                </div>
                <div className="font-mono leading-relaxed text-violet-100">{shownThinking}</div>
              </div>
            )}

            <div className="min-h-[84px] rounded-lg border border-zinc-800 bg-zinc-900/70 p-3 text-xs">
              <div className="mb-1 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-300">
                  <Bot className="h-3.5 w-3.5" />
                  模型输出流
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${BADGE_CLS[era.badge.tone]}`}>
                  {era.badge.text}
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-mono leading-relaxed text-zinc-100">
                {shownOutput}
                {typedChars < fullStreamLen && (
                  <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-emerald-400 align-middle" />
                )}
              </pre>
            </div>

            {era.toolCall && (
              <div
                className={`rounded-lg border p-3 text-xs transition-all duration-300 ${
                  toolDone
                    ? 'anim-fade-slide border-emerald-500/50 bg-emerald-950/30'
                    : 'border-zinc-800 bg-zinc-900/40 opacity-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                    <Terminal className="h-3.5 w-3.5" />
                    tool_call: {era.toolCall.name}({era.toolCall.args})
                  </span>
                  {toolDone && (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {era.toolCall.result}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 lg:col-span-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <FileText className="h-3.5 w-3.5" />
                本阶段底层机制
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-300">{era.mechanism}</p>
            </div>
            <div className="mt-4 border-t border-zinc-800 pt-3 text-[11px] text-zinc-400">
              当前选中：{era.name}（{eraIdx + 1}/4）
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
