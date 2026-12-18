import { useState } from 'react';
import {
  Cpu,
  Database,
  Eye,
  EyeOff,
  Gauge,
  HardDrive,
  PlayCircle,
  Scissors,
  Zap,
} from 'lucide-react';
import { BlindTestArena } from '../BlindTestArena.tsx';
import { LlmEvolutionTimeline } from '../LlmEvolutionTimeline.tsx';
import { TokenizerMoeCalc } from '../TokenizerMoeCalc.tsx';
import { EffortQuantStage } from '../stages/ExtraStages.tsx';
import { BLIND_Q4_METRICS, ZH_TOKENIZER_COUNTS } from '../../data/derivedMetrics.ts';
import { markLabExplored } from '../../lib/progress.ts';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, seg } from './motion.ts';

export const EP05_DURATION = 92.0;

const EP05_ACTS: CanvasAct[] = [
  {
    id: 'tokenizer',
    label: '01 词表与 Token 倍率',
    badge: '实验 01',
    start: 0,
    end: 22.0,
    jumpTime: 7.0,
    modalTabId: 'tok',
  },
  {
    id: 'kv-oom',
    label: '02 显存与 KV Cache 爆表',
    badge: '实验 02',
    start: 22.0,
    end: 44.0,
    jumpTime: 30.0,
    modalTabId: 'moe',
  },
  {
    id: 'tps-moe',
    label: '03 带宽瓶颈与 MoE 激活',
    badge: '实验 03',
    start: 44.0,
    end: 64.0,
    jumpTime: 51.0,
    modalTabId: 'moe',
  },
  {
    id: 'effort-blind',
    label: '04 Reasoning 与盲测揭晓',
    badge: '实验 04',
    start: 64.0,
    end: 92.0,
    jumpTime: 76.0,
    modalTabId: 'blind',
  },
];

const EP05_MODAL_TABS: CanvasModalTab[] = [
  { id: 'tok', label: 'BPE 分词对比实验室' },
  { id: 'moe', label: 'KV Cache 显存与 MoE 计算器' },
  { id: 'effort', label: 'max_tokens 与 Reasoning 模拟' },
  { id: 'blind', label: 'Q4 微任务排序盲测擂台' },
  { id: 'evo', label: '模型能力演进时间线' },
];

const TOKENIZER_DATA = {
  deepseek: {
    name: 'DeepSeek V4.1 词表',
    tokens: ZH_TOKENIZER_COUNTS.deepseek,
    ratio: '基准 1.00×',
    note: `中文高频工程词与双字词合并充分（${ZH_TOKENIZER_COUNTS.charCount} 个汉字仅拆为 ${ZH_TOKENIZER_COUNTS.deepseek} tokens）。`,
    chunks: ['我们需要', '在', '前端', '静态', '网页', '里', '实现', '一个', '离线', '回放', '轨迹', '查看器', `…(${ZH_TOKENIZER_COUNTS.deepseek}t)`],
  },
  o200k: {
    name: 'GPT-4o (o200k_base)',
    tokens: ZH_TOKENIZER_COUNTS.o200k,
    ratio: `+${ZH_TOKENIZER_COUNTS.o200kVsDeepseekPct}% vs DeepSeek`,
    note: `20 万大词表明显改善多语言压缩率，${ZH_TOKENIZER_COUNTS.charCount} 个汉字切分为 ${ZH_TOKENIZER_COUNTS.o200k} tokens。`,
    chunks: ['我们', '需要', '在', '前端', '静态', '网', '页', '里', '实现', '一个', '离线', '回放', `…(${ZH_TOKENIZER_COUNTS.o200k}t)`],
  },
  cl100k: {
    name: '旧词表 cl100k_base',
    tokens: ZH_TOKENIZER_COUNTS.cl100k,
    ratio: `+${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}% vs DeepSeek · +${ZH_TOKENIZER_COUNTS.cl100kVsO200kPct}% vs o200k`,
    note: '大量生僻汉字退化成多字节 UTF-8 碎片，同一段中文请求成本直接多出近一倍。',
    chunks: ['我', '们', '需', '要', '在', '前', '端', '静', '态', '网', '页', '里', '实', '现', `…(${ZH_TOKENIZER_COUNTS.cl100k}t)`],
  },
};

const KV_CONTEXT_LEVELS = {
  '4k': { ctx: '4k (4,096t)', kvGb: 1.0, totalGb: 19.0, status: '安全运行 (余量 5.0 GB)', ok: true },
  '32k': { ctx: '32k (32,768t)', kvGb: 8.0, totalGb: 26.0, status: '触发 OOM (超出 2.0 GB)', ok: false },
  '128k': { ctx: '128k (131,072t)', kvGb: 32.0, totalGb: 50.0, status: '严重 OOM (超出 26.0 GB)', ok: false },
};

const ARCH_PRESETS = {
  fp16: {
    title: '32B Dense (FP16 全精度)',
    weightGb: '~64.0 GB',
    activeGb: '~64.0 GB / token',
    note: '仅权重已远超 24GB 消费级显卡；即使上 80GB 专业卡，每吐 1 个 Token 也要搬运 64GB 权重。',
  },
  q4: {
    title: '32B Dense (Q4_K_M 量化)',
    weightGb: '18.0 GB',
    activeGb: '18.0 GB / token',
    note: '权重压进单张 24GB 卡；带宽减负后生成速度近似提升 3.5×，但长上下文依然受 KV 限制。',
  },
  moe: {
    title: '671B MoE / 37B Active (Q4)',
    weightGb: '~377.4 GB',
    activeGb: '~20.8 GB / token',
    note: '总参数决定部署门槛，但每 Token 仅路由激活 37B 参数与极省 KV 的 MLA，所以推理成本远低于同等总参数 Dense 模型。',
  },
};

function getCaptionEp05(t: number): string {
  if (t < 22.0) {
    return `同样的 ${ZH_TOKENIZER_COUNTS.charCount} 字中文需求，DeepSeek 词表切为 ${ZH_TOKENIZER_COUNTS.deepseek} tokens，o200k 为 ${ZH_TOKENIZER_COUNTS.o200k} tokens，而旧词表 cl100k_base 膨胀到 ${ZH_TOKENIZER_COUNTS.cl100k} tokens（+${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%）。`;
  }
  if (t < 44.0) {
    return '32B Q4 模型权重固定占 18GB；上下文拉到 32k 时 KV Cache 涨到 8GB（合计 26GB），直接撑爆 24GB 显卡。EP 02 的缓存正是复用这些 KV 张量。';
  }
  if (t < 64.0) {
    return '生成阶段每秒吐字速度近似「显存带宽 ÷ 单 Token 激活权重」：量化缩小体积，MoE 只激活 37B/671B 参数。';
  }
  if (t < 82.0) {
    const { A, B, C } = BLIND_Q4_METRICS.bySlot;
    return `盲测 Q4（V8 微任务排序 1→2→4→5→6→3:Y）真实反转：Slot B Pro(low) 虽最简短（${B.charCount} 字）却答错（误判 3:Y 在 6 前）且耗时 ${B.totalSecStr}s（$${B.costUsd.toFixed(4)}）；Slot A Flash(low) 答对但排版诱导膨胀到 ${A.charCount.toLocaleString()} 字（$${A.costUsd.toFixed(4)} / ${A.totalSecStr}s）；Slot C Flash(high) 仅 ${C.charCount} 字答对，却烧了 ${C.reasoningTokens.toLocaleString()} 隐藏思考（$${C.costUsd.toFixed(4)}）。`;
  }
  return '若设置 max_tokens=350 且开启高思考，内部 reasoning_tokens 可能先吃光全部额度，导致可见正文为空。';
}

export interface Ep05InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: (slug: string) => void;
  onNextChapter: () => void;
  onOpenHandbook: () => void;
}

export function Ep05InteractiveCanvas({
  initialTimeSec,
  initialPaused,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep05InteractiveCanvasProps) {
  const [tokChoice, setTokChoice] = useState<'auto' | 'deepseek' | 'o200k' | 'cl100k'>('auto');
  const [kvLevel, setKvLevel] = useState<'auto' | '4k' | '32k' | '128k'>('auto');
  const [archChoice, setArchChoice] = useState<'auto' | 'fp16' | 'q4' | 'moe'>('auto');
  const [blindMode, setBlindMode] = useState<'auto' | 'blind' | 'revealed' | 'trunc'>('auto');
  const [overrideTrigger, setOverrideTrigger] = useState(0);

  const hasOverride =
    tokChoice !== 'auto' || kvLevel !== 'auto' || archChoice !== 'auto' || blindMode !== 'auto';

  const clearOverrides = () => {
    setTokChoice('auto');
    setKvLevel('auto');
    setArchChoice('auto');
    setBlindMode('auto');
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 05"
      chapterTitle="模型底座：分词、KV Cache 显存、MoE 与推理预算"
      chapterSlug="01-llm-basics"
      duration={EP05_DURATION}
      acts={EP05_ACTS}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={getCaptionEp05}
      hasOverride={hasOverride}
      onClearOverrides={clearOverrides}
      overrideResetTrigger={overrideTrigger}
      modalTitle="EP 05 · 模型底层与推理预算实验室"
      modalSubtitle="核对 01-tokenizer-moe.json 词表数据、KV 显存公式与 01-blind-test.json 真实响应"
      modalTabs={EP05_MODAL_TABS}
      onMarkChapterRead={onMarkChapterRead}
      onNextChapter={onNextChapter}
      nextLabel="下一集 EP 06 →"
      onOpenHandbook={onOpenHandbook}
      renderModalTab={(tabId) => {
        if (tabId === 'tok') {
          markLabExplored('tokenizer-moe');
          return <TokenizerMoeCalc initialTab="tokenizer" autoStartRace />;
        }
        if (tabId === 'moe') {
          markLabExplored('tokenizer-moe');
          return <TokenizerMoeCalc initialTab="moe" initialPresetId="qwen-32b-q4" autoSlideOom />;
        }
        if (tabId === 'effort') {
          return <EffortQuantStage initialEffort="high" initialMaxTokens={350} />;
        }
        if (tabId === 'blind') {
          markLabExplored('blind-test');
          return <BlindTestArena initialQuestionIdx={3} wideStage />;
        }
        return <LlmEvolutionTimeline initialEra={2} />;
      }}
      renderControls={(t, _ov, helpers) => {
        if (t < 22.0) {
          const choice =
            tokChoice === 'auto'
              ? t < 7.0
                ? 'deepseek'
                : t < 14.0
                  ? 'o200k'
                  : 'cl100k'
              : tokChoice;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换分词词表：</span>
              {(
                [
                  ['deepseek', `DeepSeek (${ZH_TOKENIZER_COUNTS.deepseek}t)`],
                  ['o200k', `GPT-4o o200k (${ZH_TOKENIZER_COUNTS.o200k}t)`],
                  ['cl100k', `cl100k_base (${ZH_TOKENIZER_COUNTS.cl100k}t · +${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%)`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTokChoice(id);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                    choice === id
                      ? id === 'cl100k'
                        ? 'bg-rose-700 text-white'
                        : 'bg-stone-900 text-white'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          );
        }

        if (t < 44.0) {
          const level =
            kvLevel === 'auto' ? (t < 29.0 ? '4k' : t < 36.5 ? '32k' : '128k') : kvLevel;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">调整 24GB 单卡上下文长度：</span>
              {(
                [
                  ['4k', '4k (+1G KV · 正常)'],
                  ['32k', '32k (+8G KV · OOM)'],
                  ['128k', '128k (+32G KV · 爆显存)'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setKvLevel(id);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                    level === id
                      ? id === '4k'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-rose-700 text-white'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          );
        }

        if (t < 64.0) {
          const arch =
            archChoice === 'auto' ? (t < 50.5 ? 'fp16' : t < 57.0 ? 'q4' : 'moe') : archChoice;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换权重与架构：</span>
              {(
                [
                  ['fp16', '32B FP16 (64G)'],
                  ['q4', '32B Q4 (18G)'],
                  ['moe', '671B MoE (37B 激活)'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setArchChoice(id);
                    setOverrideTrigger((n) => n + 1);
                    helpers.pause();
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                    arch === id
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          );
        }

        const mode =
          blindMode === 'auto'
            ? t < 73.0
              ? 'blind'
              : t < 83.0
                ? 'revealed'
                : 'trunc'
            : blindMode;
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
            <span className="text-[12px] text-stone-500 px-2">切换实验视角：</span>
            <button
              type="button"
              onClick={() => {
                setBlindMode('blind');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                mode === 'blind'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
            >
              盲测状态 (先看输出)
            </button>
            <button
              type="button"
              onClick={() => {
                setBlindMode('revealed');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                mode === 'revealed'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
            >
              揭晓模型与 Reasoning 账单
            </button>
            <button
              type="button"
              onClick={() => {
                setBlindMode('trunc');
                setOverrideTrigger((n) => n + 1);
                helpers.pause();
              }}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                mode === 'trunc'
                  ? 'bg-rose-700 text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
            >
              max_tokens=350 截断风险
            </button>
          </div>
        );
      }}
      renderStage={(t, overrideProg, helpers) => {
        // ACT 1: BPE Tokenizer
        if (t < 22.0) {
          const choice =
            tokChoice === 'auto'
              ? t < 7.0
                ? 'deepseek'
                : t < 14.0
                  ? 'o200k'
                  : 'cl100k'
              : tokChoice;
          const active = TOKENIZER_DATA[choice];
          const enter = easeOutCubic(seg(t, 0, 1.0));

          return (
            <div style={{ opacity: enter }} className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 05-A · 01-TOKENIZER-MOE.JSON (同一段 69 汉字中文规格)
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    模型按 Token 计费，不按汉字字数计费：词表效率直接决定基础倍率
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => helpers.openModal('tok')}
                  className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
                >
                  打开 BPE 实时切分器 →
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-stone-200 p-4">
                <div className="text-[12px] font-mono text-stone-500 mb-1.5">
                  输入样本（69 个字符 · zh-spec）：
                </div>
                <div className="text-[14.5px] font-medium text-stone-900 leading-relaxed">
                  我们需要在前端静态网页里实现一个离线回放轨迹查看器，支持逐轮展开工具调用参数与累计费用，并在第四轮检测到代码越修越乱时弹出上下文止损提示。
                </div>
              </div>

              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-stone-700 pb-2.5 mb-3">
                      <span className="flex items-center gap-2 font-mono text-[13px] text-amber-300">
                        <Scissors className="w-4 h-4" />
                        {active.name} 切分片段示例
                      </span>
                      <span className="font-mono text-[13px] font-bold text-white">
                        {active.tokens} tokens ({active.ratio})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {active.chunks.map((chunk, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-md bg-stone-800 border border-stone-700 font-mono text-[13px] text-stone-100"
                        >
                          {chunk}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-[13px] text-stone-300 pt-3 border-t border-stone-800">
                    {active.note}
                  </div>
                </div>

                <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-center gap-3.5">
                  {(
                    [
                      ['deepseek', 'DeepSeek V4.1', ZH_TOKENIZER_COUNTS.deepseek, 'bg-emerald-600'],
                      ['o200k', 'GPT-4o o200k_base', ZH_TOKENIZER_COUNTS.o200k, 'bg-sky-600'],
                      ['cl100k', 'cl100k_base', ZH_TOKENIZER_COUNTS.cl100k, 'bg-rose-600'],
                    ] as const
                  ).map(([id, label, count, color]) => (
                    <div key={id} className="space-y-1">
                      <div className="flex justify-between text-[13px] font-mono">
                        <span className={choice === id ? 'font-bold text-stone-900' : 'text-stone-500'}>
                          {label}
                        </span>
                        <span className="font-bold text-stone-900">{count} tokens</span>
                      </div>
                      <div className="h-4 rounded-full bg-stone-100 overflow-hidden">
                        <div
                          style={{
                            width: `${(count / ZH_TOKENIZER_COUNTS.cl100k) * 100 * Math.max(0.4, overrideProg)}%`,
                          }}
                          className={`h-full rounded-full transition-all duration-500 ${color}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        }

        // ACT 2: KV Cache OOM + callback to EP 02
        if (t < 44.0) {
          const level =
            kvLevel === 'auto' ? (t < 29.0 ? '4k' : t < 36.5 ? '32k' : '128k') : kvLevel;
          const info = KV_CONTEXT_LEVELS[level];
          const usedPct = Math.min(100, (info.totalGb / 24) * 100);

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 05-B · 32B Q4_K_M 在 24GB 显卡上的 KV CACHE 压力测试
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    模型加载完只占 18GB，为什么对话长了还是突然 OOM？
                  </h2>
                </div>
                <span
                  className={`px-3 py-1 rounded-full font-mono text-[13px] font-bold ${
                    info.ok
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}
                >
                  {info.totalGb.toFixed(1)} GB / 24.0 GB · {info.status}
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4">
                <div className="flex items-center justify-between text-[14px] font-bold text-stone-900">
                  <span className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-stone-600" />
                    当前上下文长度：{info.ctx}
                  </span>
                  <span className="font-mono text-[13px] text-stone-600">
                    权重 18.0 GB + KV Cache {info.kvGb.toFixed(1)} GB
                  </span>
                </div>

                {/* 24GB VRAM bar */}
                <div className="relative h-12 rounded-xl bg-stone-100 border border-stone-300 overflow-hidden flex">
                  <div
                    style={{ width: '75%' }}
                    className="h-full bg-stone-800 text-white font-mono text-[12px] font-semibold flex items-center justify-center border-r border-stone-600"
                  >
                    模型权重 18.0 GB (75%)
                  </div>
                  <div
                    style={{
                      width: `${Math.min(25, (info.kvGb / 24) * 100) * Math.max(0.4, overrideProg)}%`,
                    }}
                    className={`h-full font-mono text-[12px] font-bold text-white flex items-center justify-center transition-all duration-500 ${
                      info.ok ? 'bg-emerald-600' : 'bg-rose-600'
                    }`}
                  >
                    +{info.kvGb}G KV
                  </div>
                  {!info.ok && (
                    <div className="ml-auto px-3 flex items-center font-mono text-[12px] font-bold text-rose-700 bg-rose-100">
                      超出 {Math.round((usedPct > 100 ? info.totalGb - 24 : info.totalGb - 24) * 10) / 10} GB 物理显存！
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5 flex-1 min-h-0">
                <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[15px] font-bold text-stone-900">
                      <Database className="w-4 h-4 text-sky-700" />
                      KV Cache 为什么会随上下文线性暴涨？
                    </div>
                    <p className="text-[13.5px] text-stone-600 leading-relaxed">
                      为了在生成第 N+1 个字时不重算前面 N 个字的注意力矩阵，推理引擎必须把每个 Token 的 Key / Value 向量缓存在显存里。上下文从 4k 拉到 128k（32 倍），KV 显存也同步涨 32 倍。
                    </p>
                  </div>
                  <div className="text-[12px] font-mono text-stone-500 pt-2 border-t border-stone-100">
                    系数参考：32B Dense 约 262 KB / token（FP16）
                  </div>
                </div>

                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[15px] font-bold text-emerald-950">
                      <Zap className="w-4 h-4 text-emerald-700" />
                      回扣 EP 02：为什么 Prefix Cache 能省钱提速？
                    </div>
                    <p className="text-[13.5px] text-emerald-900 leading-relaxed">
                      EP 02 看到的“前缀缓存命中”，在 GPU 底层就是**直接复用之前请求算好的前缀 KV Cache 张量块**。只要你第 1 行没插入变化的时间戳，云端引擎就不必重做 Prefill 计算。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => helpers.openModal('moe')}
                    className="text-left text-[12.5px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                  >
                    在显存计算器里拖动任意模型预设 →
                  </button>
                </div>
              </div>
            </div>
          );
        }

        // ACT 3: Bandwidth bound + MoE
        if (t < 64.0) {
          const arch =
            archChoice === 'auto' ? (t < 50.5 ? 'fp16' : t < 57.0 ? 'q4' : 'moe') : archChoice;
          const card = ARCH_PRESETS[arch];

          return (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                    EXPERIMENT 05-C · DECODE 阶段的速度与架构真相
                  </div>
                  <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                    生成速度受限于显存带宽，而非纯算力：量化与 MoE 如何降本提速
                  </h2>
                </div>
                <div className="px-3 py-1 rounded-lg bg-stone-900 text-amber-300 font-mono text-[13px] font-bold">
                  TPS ≈ 显存带宽 ÷ 单 Token 读取权重体积
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                {(
                  [
                    ['fp16', ARCH_PRESETS.fp16],
                    ['q4', ARCH_PRESETS.q4],
                    ['moe', ARCH_PRESETS.moe],
                  ] as const
                ).map(([id, item]) => {
                  const selected = arch === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setArchChoice(id);
                        setOverrideTrigger((n) => n + 1);
                        helpers.pause();
                      }}
                      className={`text-left rounded-2xl border p-5 flex flex-col justify-between transition-all cursor-pointer ${
                        selected
                          ? 'bg-white border-stone-900 shadow-md ring-2 ring-stone-900/10'
                          : 'bg-white/70 border-stone-200 hover:bg-white'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Cpu className="w-5 h-5 text-stone-700" />
                          {selected && (
                            <span className="px-2 py-0.5 rounded bg-stone-900 text-white text-[11px] font-mono">
                              当前焦点
                            </span>
                          )}
                        </div>
                        <div className="text-[17px] font-bold text-stone-900">{item.title}</div>
                        <div className="grid grid-cols-1 gap-2 font-mono text-[12px]">
                          <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                            <span className="text-stone-500">总驻留权重：</span>
                            <strong className="text-stone-900">{item.weightGb}</strong>
                          </div>
                          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                            <span className="text-amber-800">单字激活搬运：</span>
                            <strong className="text-amber-950">{item.activeGb}</strong>
                          </div>
                        </div>
                        <p className="text-[13px] text-stone-600 leading-relaxed">{item.note}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl bg-stone-100 border border-stone-200 px-4 py-3 flex items-center justify-between text-[13px] text-stone-700">
                <span>
                  <Gauge className="w-4 h-4 inline mr-1.5 text-stone-600" />
                  当前解析：<strong className="text-stone-900">{card.title}</strong> — {card.note}
                </span>
              </div>
            </div>
          );
        }

        // ACT 4: Blind Test Q4 + max_tokens truncation trap
        const mode =
          blindMode === 'auto'
            ? t < 73.0
              ? 'blind'
              : t < 83.0
                ? 'revealed'
                : 'trunc'
            : blindMode;
        const revealed = mode !== 'blind';

        return (
          <div className="h-full flex flex-col justify-between gap-4">
            <div className="flex items-end justify-between border-b border-stone-200 pb-3">
              <div>
                <div className="text-[12px] font-mono uppercase tracking-wider text-stone-500">
                  EXPERIMENT 05-D · 01-BLIND-TEST.JSON (Q4 V8 微任务顺序实测 1→2→4→5→6→3:Y) &amp; REASONING 预算
                </div>
                <h2 className="text-[26px] font-bold text-stone-900 mt-0.5">
                  {mode === 'trunc'
                    ? '警惕 max_tokens 陷阱：思考 Token 会先耗尽输出配额'
                    : '短答案未必对、隐藏思考未必省：揭开盲测滤镜与推理税'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => helpers.openModal('blind')}
                className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer"
              >
                去盲测擂台亲自投票 →
              </button>
            </div>

            {mode !== 'trunc' ? (
              <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                {[
                  {
                    slot: '候选 A',
                    model: 'Flash (low) + 详尽排版提示',
                    chars: `${BLIND_Q4_METRICS.bySlot.A.charCount.toLocaleString()} 字符`,
                    reasoning: `${BLIND_Q4_METRICS.bySlot.A.reasoningTokens.toLocaleString()} reasoning · ${BLIND_Q4_METRICS.bySlot.A.totalSecStr}s`,
                    cost: `$${BLIND_Q4_METRICS.bySlot.A.costUsd.toFixed(6)}`,
                    verdict: '结论正确（1→2→4→5→6→3:Y）且耗时最短/成本最低，但详尽排版要求诱导出了 4,280 字冗余输出',
                    winner: true,
                  },
                  {
                    slot: '候选 B',
                    model: 'Pro (low) + 极简 3–5 行提示',
                    chars: `${BLIND_Q4_METRICS.bySlot.B.charCount.toLocaleString()} 字符`,
                    reasoning: `${BLIND_Q4_METRICS.bySlot.B.reasoningTokens.toLocaleString()} reasoning · ${BLIND_Q4_METRICS.bySlot.B.totalSecStr}s`,
                    cost: `$${BLIND_Q4_METRICS.bySlot.B.costUsd.toFixed(6)}`,
                    verdict: '仅 149 字看似利落却答错（误判 3:Y 在 6 之前），同时耗时最慢（93.1s）且隐形思考花了 $0.0109',
                    winner: false,
                  },
                  {
                    slot: '候选 C',
                    model: 'Flash (high) · 无风格滤镜',
                    chars: `${BLIND_Q4_METRICS.bySlot.C.charCount.toLocaleString()} 字符`,
                    reasoning: `${BLIND_Q4_METRICS.bySlot.C.reasoningTokens.toLocaleString()} reasoning · ${BLIND_Q4_METRICS.bySlot.C.totalSecStr}s`,
                    cost: `$${BLIND_Q4_METRICS.bySlot.C.costUsd.toFixed(6)}`,
                    verdict: '结论正确且仅 902 字无废话，但 high 档烧掉了 12,031 个隐藏思考 Token，单题成本反超至 $0.0138',
                    winner: false,
                  },
                ].map((cand) => (
                  <div
                    key={cand.slot}
                    className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                      revealed && cand.winner
                        ? 'bg-emerald-50/70 border-emerald-500 shadow-md'
                        : 'bg-white border-stone-200'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded bg-stone-900 text-white font-mono text-[12px] font-bold">
                          {cand.slot}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[12px] font-mono text-stone-500">
                          {revealed ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          {revealed ? '已揭晓' : '盲测隐藏模型'}
                        </span>
                      </div>

                      <div className="text-[16px] font-bold text-stone-900">
                        {revealed ? cand.model : '模型型号已隐藏（仅看成片指标）'}
                      </div>

                      <div className="space-y-1.5 font-mono text-[12.5px]">
                        <div className="p-2 rounded bg-stone-100 text-stone-800">
                          输出长度：{cand.chars}
                        </div>
                        {revealed && (
                          <>
                            <div className="p-2 rounded bg-stone-100 text-stone-700">
                              推理消耗：{cand.reasoning}
                            </div>
                            <div className="p-2 rounded bg-amber-50 text-amber-900 font-bold">
                              单次成本：{cand.cost}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-stone-200 text-[13px] text-stone-700 leading-relaxed">
                      {cand.verdict}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-6 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="font-mono text-[13px] text-amber-300">
                      output_tokens = reasoning_tokens + visible_text_tokens
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-[13px] font-mono">
                        <span>假设设置 max_tokens = 350（开启 High Reasoning）</span>
                        <span className="text-rose-400">finish_reason: length</span>
                      </div>
                      <div className="h-9 rounded-xl bg-stone-800 overflow-hidden flex border border-stone-700">
                        <div className="w-[96%] bg-amber-600 text-white font-mono text-[12px] font-bold flex items-center justify-center">
                          内部推理占满 348 / 350 tokens
                        </div>
                        <div className="w-[4%] bg-stone-600" />
                      </div>
                    </div>
                    <p className="text-[14px] text-stone-300 leading-relaxed">
                      深度思考模型在吐出第一个可见文字前，会先在内部生成数百至数千个{' '}
                      <code className="font-mono">reasoning_tokens</code>。若外层代码把{' '}
                      <code className="font-mono">max_tokens</code> 设得过小，模型还在“想问题”就会被硬截断，前端收到的回复完全为空。
                    </p>
                  </div>
                </div>

                <div className="col-span-5 rounded-2xl bg-stone-900 text-stone-50 p-6 flex flex-col justify-between border border-stone-700">
                  <div className="space-y-2">
                    <div className="text-[12px] font-mono text-emerald-400">EP 05 → EP 06</div>
                    <div className="text-[20px] font-bold">下一集：真实项目可控开发</div>
                    <p className="text-[13.5px] text-stone-300 leading-relaxed">
                      我们已掌握 Agent 循环、前缀缓存、护栏、确定性编排与模型账单。最后一集把所有知识落到实战：如何用 SPEC 切片与 Diff 验收，把需求稳妥写进仓库。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onMarkChapterRead('01-llm-basics');
                      onNextChapter();
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-100 text-stone-900 text-[13.5px] font-bold cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" />
                    进入 EP 06（收官） →
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      }}
    />
  );
}
