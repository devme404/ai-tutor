import { useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Gauge,
  HardDrive,
  Lock,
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
  ActTransitionLayer,
  ExperimentPhaseBar,
  ExperimentSetupBoard,
} from './ExplainerPrimitives.tsx';
import {
  InteractiveCanvasShell,
  type CanvasAct,
  type CanvasBeat,
  type CanvasCaption,
  type CanvasModalTab,
} from './InteractiveCanvasShell.tsx';
import { easeOutCubic, lerp, seg } from './motion.ts';

export const EP05_DURATION = 176.0;

const EP05_ACTS: CanvasAct[] = [
  {
    id: 'tokenizer',
    label: '01 词表与 Token 倍率',
    badge: '实验 01',
    start: 0,
    end: 42.0,
    jumpTime: 0.2,
    modalTabId: 'tok',
  },
  {
    id: 'kv-oom',
    label: '02 显存与 KV Cache 爆表',
    badge: '实验 02',
    start: 42.0,
    end: 84.0,
    jumpTime: 42.5,
    modalTabId: 'moe',
  },
  {
    id: 'tps-moe',
    label: '03 带宽瓶颈与 MoE 激活',
    badge: '实验 03',
    start: 84.0,
    end: 116.0,
    jumpTime: 84.5,
    modalTabId: 'moe',
  },
  {
    id: 'effort-blind',
    label: '04 真实盲测与配额截断',
    badge: '实验 04',
    start: 116.0,
    end: 176.0,
    jumpTime: 116.5,
    modalTabId: 'blind',
  },
];

export const EP05_BEATS: CanvasBeat[] = [
  { t: 0, label: '实验 1 · 为什么先查词表' },
  { t: 5.0, label: '实验 1 · 固定 69 字中文样本' },
  { t: 9.5, label: '实验 1 · 观察切分指标' },
  { t: 14.0, label: '实验 1 · DeepSeek 词表实测' },
  { t: 21.0, label: '实验 1 · o200k_base 对比' },
  { t: 27.5, label: '实验 1 · cl100k_base 对比' },
  { t: 34.0, label: '实验 1 · 结论与显存桥接' },
  { t: 42.0, label: '实验 2 · 为什么长对话会爆显存' },
  { t: 46.0, label: '实验 2 · 24GB 显卡台面搭建' },
  { t: 50.0, label: '实验 2 · 观察 KV Cache 与红线' },
  { t: 54.0, label: '实验 2 · 4K 短上下文运行' },
  { t: 64.0, label: '实验 2 · 32K 与 128K 加压越线' },
  { t: 74.0, label: '实验 2 · 回扣 EP 02 前缀缓存' },
  { t: 84.0, label: '实验 3 · 吐字快慢卡在显存带宽' },
  { t: 88.0, label: '实验 3 · 三种架构对照方案' },
  { t: 91.5, label: '实验 3 · 观察单字搬运重量' },
  { t: 95.0, label: '实验 3 · 32B 全精度 (FP16)' },
  { t: 102.0, label: '实验 3 · 32B 4-bit 量化' },
  { t: 109.0, label: '实验 3 · 671B 稀疏 MoE' },
  { t: 116.0, label: '实验 4 · 输出端的隐藏思考暗账' },
  { t: 121.0, label: '实验 4 · 公平盲测台面搭建' },
  { t: 125.5, label: '实验 4 · 盲测与配额截断看点' },
  { t: 130.0, label: '实验 4 · 匿名盲测作答' },
  { t: 144.0, label: '实验 4 · 翻牌揭晓型号与账单' },
  { t: 158.0, label: '实验 4 · 配额收紧消耗演示' },
  { t: 167.0, label: '实验 4 · 额度耗尽与 EP 06 衔接' },
];

const EP05_MODAL_TABS: CanvasModalTab[] = [
  { id: 'tok', label: 'BPE 分词对比实验室' },
  { id: 'moe', label: 'KV Cache 显存与 MoE 计算器' },
  { id: 'effort', label: 'max_tokens 与 Reasoning 模拟' },
  { id: 'blind', label: 'Q4 微任务排序盲测擂台' },
  { id: 'evo', label: '模型能力演进时间线' },
];

type TokenizerKey = 'deepseek' | 'o200k' | 'cl100k';
type KvLevelKey = '4k' | '32k' | '128k';
type ArchKey = 'fp16' | 'q4' | 'moe';

const TOKENIZER_DATA: Record<
  TokenizerKey,
  {
    name: string;
    shortName: string;
    tokens: number;
    ratio: string;
    note: string;
    chunks: string[];
    barColor: string;
  }
> = {
  deepseek: {
    name: 'DeepSeek V4.1 词表',
    shortName: 'DeepSeek 词表',
    tokens: ZH_TOKENIZER_COUNTS.deepseek,
    ratio: '基准 1.00×',
    note: `中文高频工程词与双字词合并充分（${ZH_TOKENIZER_COUNTS.charCount} 个汉字仅拆为 ${ZH_TOKENIZER_COUNTS.deepseek} tokens）。`,
    chunks: [
      '我们需要',
      '在',
      '前端',
      '静态',
      '网页',
      '里',
      '实现',
      '一个',
      '离线',
      '回放',
      '轨迹',
      '查看器',
      `…(${ZH_TOKENIZER_COUNTS.deepseek}t)`,
    ],
    barColor: 'bg-emerald-600',
  },
  o200k: {
    name: 'GPT-4o (o200k_base)',
    shortName: 'o200k_base',
    tokens: ZH_TOKENIZER_COUNTS.o200k,
    ratio: `+${ZH_TOKENIZER_COUNTS.o200kVsDeepseekPct}% vs DeepSeek`,
    note: `20 万大词表明显改善多语言压缩率，${ZH_TOKENIZER_COUNTS.charCount} 个汉字切分为 ${ZH_TOKENIZER_COUNTS.o200k} tokens。`,
    chunks: [
      '我们',
      '需要',
      '在',
      '前端',
      '静态',
      '网',
      '页',
      '里',
      '实现',
      '一个',
      '离线',
      '回放',
      `…(${ZH_TOKENIZER_COUNTS.o200k}t)`,
    ],
    barColor: 'bg-sky-600',
  },
  cl100k: {
    name: '旧词表 cl100k_base',
    shortName: 'cl100k_base',
    tokens: ZH_TOKENIZER_COUNTS.cl100k,
    ratio: `+${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}% vs DeepSeek · +${ZH_TOKENIZER_COUNTS.cl100kVsO200kPct}% vs o200k`,
    note: '大量汉字退化成多字节 UTF-8 碎片，同一段中文请求成本直接多出近一倍。',
    chunks: [
      '我',
      '们',
      '需',
      '要',
      '在',
      '前',
      '端',
      '静',
      '态',
      '网',
      '页',
      '里',
      '实',
      '现',
      `…(${ZH_TOKENIZER_COUNTS.cl100k}t)`,
    ],
    barColor: 'bg-rose-600',
  },
};

const KV_CONTEXT_LEVELS: Record<
  KvLevelKey,
  {
    ctx: string;
    kvGb: number;
    totalGb: number;
    status: string;
    ok: boolean;
  }
> = {
  '4k': {
    ctx: '4K (4,096t)',
    kvGb: 1.0,
    totalGb: 19.0,
    status: '安全运行 (余量 5.0 GB)',
    ok: true,
  },
  '32k': {
    ctx: '32K (32,768t)',
    kvGb: 8.0,
    totalGb: 26.0,
    status: '触发 OOM (超出 2.0 GB)',
    ok: false,
  },
  '128k': {
    ctx: '128K (131,072t)',
    kvGb: 32.0,
    totalGb: 50.0,
    status: '严重 OOM (超出 26.0 GB)',
    ok: false,
  },
};

const ARCH_PRESETS: Record<
  ArchKey,
  {
    title: string;
    weightGb: string;
    activeGbNum: number;
    activeGb: string;
    speedTag: string;
    note: string;
  }
> = {
  fp16: {
    title: '32B Dense (FP16 全精度)',
    weightGb: '~64.0 GB',
    activeGbNum: 64.0,
    activeGb: '~64.0 GB / token',
    speedTag: '1.0× 基准带宽压力',
    note: '仅权重已远超 24GB 消费级显卡；即使上 80GB 专业卡，每吐 1 个 Token 也要搬运 64GB 权重。',
  },
  q4: {
    title: '32B Dense (Q4_K_M 量化)',
    weightGb: '18.0 GB',
    activeGbNum: 18.0,
    activeGb: '18.0 GB / token',
    speedTag: '~3.5× 带宽减负提速',
    note: '权重压进单张 24GB 卡；带宽减负后生成速度近似提升 3.5×，但长上下文依然受 KV 限制。',
  },
  moe: {
    title: '671B MoE / 37B Active (Q4)',
    weightGb: '~377.4 GB',
    activeGbNum: 20.8,
    activeGb: '~20.8 GB / token',
    speedTag: '仅激活 5.5% 参数',
    note: '总参数决定部署门槛，但每 Token 仅路由激活 37B 参数与极省 KV 的 MLA，推理吞吐远超同等总参数 Dense 模型。',
  },
};

export function getCaptionEp05(t: number): CanvasCaption {
  // Act 1: 0 - 42.0s
  if (t < 5.0) {
    return {
      main: '前面算了那么多 Token 账单，可模型底层根本不认识汉字，它只认切分后的整数编号——这第一关就决定了账单起点。',
      tag: '实验 1 · 为什么先查词表',
    };
  }
  if (t < 9.5) {
    return {
      main: `看实验设计：在 01-tokenizer-moe.json 里固定同一句 ${ZH_TOKENIZER_COUNTS.charCount} 字中文工程需求，一字不改，依次送进三套代表性分词器。`,
      tag: '实验 1 · 固定 69 字样本',
    };
  }
  if (t < 14.0) {
    return {
      main: '观察指标只有一个：同一段中文到底会被拆成多少个 Token 碎片？接下来从第一套词表开始逐一实测。',
      tag: '实验 1 · 观察切分指标',
    };
  }
  if (t < 21.0) {
    return {
      main: `实测 DeepSeek 词表：中文高频工程词合并充分，${ZH_TOKENIZER_COUNTS.charCount} 字中文仅被切分为 ${ZH_TOKENIZER_COUNTS.deepseek} 个 Token。`,
      tag: `DeepSeek · ${ZH_TOKENIZER_COUNTS.deepseek} tokens`,
    };
  }
  if (t < 27.5) {
    return {
      main: `切换 GPT-4o (o200k_base)：多语言大词表切分为 ${ZH_TOKENIZER_COUNTS.o200k} 个 Token，比 DeepSeek 基准多出 +${ZH_TOKENIZER_COUNTS.o200kVsDeepseekPct}%。`,
      tag: `o200k_base · ${ZH_TOKENIZER_COUNTS.o200k} tokens`,
    };
  }
  if (t < 34.0) {
    return {
      main: `换上旧代 cl100k_base：大量汉字退化成 UTF-8 字节碎片，直接膨胀到 ${ZH_TOKENIZER_COUNTS.cl100k} 个 Token（+${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%）。`,
      tag: `cl100k_base · ${ZH_TOKENIZER_COUNTS.cl100k} tokens`,
    };
  }
  if (t < 42.0) {
    return {
      main: `汇总对比：同一句 69 字中文在旧词表下成本起点几乎翻倍；而当上万个 Token 送进显卡时，显存里到底装了什么？`,
      tag: `词表汇总 · 差 +${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%`,
    };
  }

  // Act 2: 42.0 - 84.0s
  if (t < 46.0) {
    return {
      main: '当 32K、128K 上下文送进显卡时，为什么单张 24GB 显卡会突然崩溃，而 EP 02 前缀缓存又是靠什么打 1 折的？',
      tag: '实验 2 · 为什么会爆显存',
    };
  }
  if (t < 50.0) {
    return {
      main: '先搭好硬件台面：一张 24GB 消费级显卡先装进一套 32B Q4 模型固定权重（占死 18.0 GB），灶台上只剩 6.0 GB 空位。',
      tag: '实验 2 · 24GB 显卡台面',
    };
  }
  if (t < 54.0) {
    return {
      main: '接下来把上下文依次拉到 4K、32K、128K，紧盯动态膨胀的 KV Cache 何时冲破 24 GB 单卡红线。',
      tag: '实验 2 · 观察 KV 与红线',
    };
  }
  if (t < 64.0) {
    return {
      main: '4K 短上下文平稳运行：18.0 GB 固定权重加上 1.0 GB KV Cache 合计 19.0 GB，距离 24 GB 红线还有 5.0 GB 余量。',
      tag: '4K · 19.0 GB 安全',
    };
  }
  if (t < 69.0) {
    return {
      main: '上下文拉到 32K：KV Cache 线性涨到 8.0 GB，总显存 26.0 GB 直接冲破 24 GB 警戒线，触发 OOM 崩溃！',
      tag: '32K · 26.0 GB OOM',
    };
  }
  if (t < 74.0) {
    return {
      main: '拉到 128K 超长上下文：KV Cache 暴涨到 32.0 GB，总需求高达 50.0 GB，超出 24 GB 单卡足足 26.0 GB。',
      tag: '128K · 50.0 GB OOM',
    };
  }
  if (t < 84.0) {
    return {
      main: 'EP 02 前缀缓存打 1 折的物理真身，正是复用云端保留下来的这层 KV 中间矩阵，省掉整段 Prefill 重算。',
      tag: '回扣 EP 02 · Prefix Cache',
    };
  }

  // Act 3: 84.0 - 116.0s
  if (t < 88.0) {
    return {
      main: '装得下之后，为什么有的大模型每秒吐 60 字，有的却卡成幻灯片？答案卡在“显存带宽”这条传菜通道。',
      tag: '实验 3 · 显存带宽瓶颈',
    };
  }
  if (t < 91.5) {
    return {
      main: '生成阶段每吐 1 个字都要重读全部激活权重；我们同台对比 32B FP16、32B Q4 量化与 671B 稀疏 MoE 三种方案。',
      tag: '实验 3 · 三种架构方案',
    };
  }
  if (t < 95.0) {
    return {
      main: '重点只看一个指标：每吐 1 个字，显卡要从显存里搬运多少 GB 权重？接下来逐一揭晓三张架构卡。',
      tag: '实验 3 · 观察单字搬运量',
    };
  }
  if (t < 102.0) {
    return {
      main: '32B 全精度 (FP16)：权重约 64.0 GB，不仅 24GB 单卡装不下，每吐 1 个字还要搬运整套 64 GB 参数。',
      tag: '32B FP16 · 64.0 GB/token',
    };
  }
  if (t < 109.0) {
    return {
      main: '32B 4-bit 量化：把单字读取权重压到 18.0 GB，能装进 24 GB 单卡，同时吐字速度近似提升 3.5 倍。',
      tag: '32B Q4 · 18.0 GB/token',
    };
  }
  if (t < 116.0) {
    return {
      main: '671B 稀疏 MoE：总权重虽高达 ~377.4 GB，但每吐 1 个字只唤醒 37B（~20.8 GB），所以依然能飞快吐字。',
      tag: '671B MoE · 仅激活 37B',
    };
  }

  // Act 4: 116.0 - 176.0s
  if (t < 121.0) {
    return {
      main: '输入词表与生成带宽都看清了，但输出端还有一笔很多新手根本看不见的暗账——模型答题前写的“隐藏思考草稿”。',
      tag: '实验 4 · 后台思考暗账',
    };
  }
  if (t < 125.5) {
    return {
      main: '我们搭一场公平盲测：同一道 Node V8 事件循环代码题，匿名给出 A / B / C 三个候选，先把型号、草稿与价签全锁死。',
      tag: '实验 4 · 公平盲测台面',
    };
  }
  if (t < 130.0) {
    return {
      main: '等会先只看输出字数与顺序答案猜猜谁对谁省，再看翻牌揭晓，最后看把输出配额卡死在 350 会发生什么！',
      tag: '实验 4 · 盲测与截断看点',
    };
  }
  if (t < 144.0) {
    return {
      main: '匿名盲测进行中：候选 A 输出 4,280 字（结尾 6→3:Y），候选 B 仅 149 字（结尾 3:Y→6），候选 C 902 字——猜谁答对且最省？',
      tag: '匿名盲测 · 型号账单锁定中',
    };
  }
  if (t < 158.0) {
    const { A, B, C } = BLIND_Q4_METRICS.bySlot;
    return {
      main: `翻牌揭晓（1→2→4→5→6→3:Y）：Slot B Pro 仅 ${B.charCount} 字却答错且最慢；Slot A Flash(low) 答对最省（$${A.costUsd.toFixed(4)}）；Slot C high 烧 ${C.reasoningTokens.toLocaleString()} 思考 Token 反超到 $${C.costUsd.toFixed(4)}。`,
      tag: '盲测揭晓 · 1→2→4→5→6→3:Y',
    };
  }
  if (t < 167.0) {
    return {
      main: '既然隐藏思考草稿也要吃输出配额，现在把 max_tokens 卡死在 350 并开启 High Reasoning，看额度怎么被瞬间吃光…',
      tag: '配额收紧 · max_tokens = 350',
    };
  }
  return {
    main: '隐藏思考先吃满 348 / 350 额度触发 finish_reason: "length"，可见正文 content: "" 完全为空——下一集回终端做出真项目！',
    tag: '额度耗尽 · 正文完全为空',
  };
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
  const [tokChoice, setTokChoice] = useState<'auto' | TokenizerKey>('auto');
  const [kvLevel, setKvLevel] = useState<'auto' | KvLevelKey>('auto');
  const [archChoice, setArchChoice] = useState<'auto' | ArchKey>('auto');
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

  const resolveCaption = (t: number): CanvasCaption => {
    if (tokChoice !== 'auto' && t < 42.0) {
      return getCaptionEp05(tokChoice === 'deepseek' ? 15.0 : tokChoice === 'o200k' ? 22.0 : 28.5);
    }
    if (kvLevel !== 'auto' && t >= 42.0 && t < 84.0) {
      return getCaptionEp05(kvLevel === '4k' ? 55.0 : kvLevel === '32k' ? 65.0 : 70.0);
    }
    if (archChoice !== 'auto' && t >= 84.0 && t < 116.0) {
      return getCaptionEp05(archChoice === 'fp16' ? 96.0 : archChoice === 'q4' ? 103.0 : 110.0);
    }
    if (blindMode !== 'auto' && t >= 116.0) {
      return getCaptionEp05(blindMode === 'blind' ? 131.0 : blindMode === 'revealed' ? 145.0 : 168.0);
    }
    return getCaptionEp05(t);
  };

  return (
    <InteractiveCanvasShell
      chapterCode="EP 05"
      chapterTitle="模型底座：分词、KV Cache 显存、MoE 与推理预算"
      chapterSlug="01-llm-basics"
      duration={EP05_DURATION}
      acts={EP05_ACTS}
      beats={EP05_BEATS}
      initialTimeSec={initialTimeSec}
      initialPaused={initialPaused}
      initialLabTabId={initialLabTabId}
      getCaption={resolveCaption}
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
        if (t < 42.0) {
          const activeChoice: TokenizerKey | null =
            tokChoice !== 'auto'
              ? tokChoice
              : t < 14.0
                ? null
                : t < 21.0
                  ? 'deepseek'
                  : t < 27.5
                    ? 'o200k'
                    : 'cl100k';
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换分词词表：</span>
              {(
                [
                  ['deepseek', 'DeepSeek 词表'],
                  ['o200k', 'o200k_base'],
                  ['cl100k', 'cl100k_base'],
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
                    activeChoice === id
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

        if (t < 84.0) {
          const level: KvLevelKey | null =
            kvLevel !== 'auto'
              ? kvLevel
              : t < 54.0
                ? null
                : t < 64.0
                  ? '4k'
                  : t < 69.0
                    ? '32k'
                    : '128k';
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">调整 24GB 单卡上下文：</span>
              {(
                [
                  ['4k', '4K 短上下文'],
                  ['32k', '32K 中等上下文'],
                  ['128k', '128K 超长上下文'],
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

        if (t < 116.0) {
          const arch: ArchKey | null =
            archChoice !== 'auto'
              ? archChoice
              : t < 95.0
                ? null
                : t < 102.0
                  ? 'fp16'
                  : t < 109.0
                    ? 'q4'
                    : 'moe';
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 border border-stone-200 shadow-sm">
              <span className="text-[12px] text-stone-500 px-2">切换权重与架构：</span>
              {(
                [
                  ['fp16', '32B 全精度 (FP16)'],
                  ['q4', '32B 4-bit 量化'],
                  ['moe', '671B 稀疏 MoE'],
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
          blindMode !== 'auto'
            ? blindMode
            : t < 130.0
              ? null
              : t < 144.0
                ? 'blind'
                : t < 158.0
                  ? 'revealed'
                  : 'trunc';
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
              1. 匿名盲测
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
              2. 翻牌揭晓型号与账单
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
              3. 配额收紧截断演示
            </button>
          </div>
        );
      }}
      renderStage={(t, overrideProg, helpers) => {
        // ------------------------------------------------------------------
        // ACT 1 (0 - 42.0s): BPE Tokenizer Comparison
        // ------------------------------------------------------------------
        const tokActiveKey: TokenizerKey | null =
          tokChoice !== 'auto'
            ? tokChoice
            : t < 14.0
              ? null
              : t < 21.0
                ? 'deepseek'
                : t < 27.5
                  ? 'o200k'
                  : 'cl100k';
        const tokPhaseId =
          tokChoice !== 'auto'
            ? tokChoice === 'deepseek'
              ? 'deepseek'
              : 'compare'
            : t < 14.0
              ? 'setup'
              : t < 21.0
                ? 'deepseek'
                : t < 34.0
                  ? 'compare'
                  : 'verdict';

        const tokShowVerdict = tokChoice === 'auto' && t >= 34.0;
        const dsRevealed = tokChoice !== 'auto' ? true : t >= 14.0;
        const o200kRevealed =
          tokChoice !== 'auto' ? tokChoice === 'o200k' || tokChoice === 'cl100k' : t >= 21.0;
        const cl100kRevealed = tokChoice !== 'auto' ? tokChoice === 'cl100k' : t >= 27.5;

        const dsProgress =
          tokChoice !== 'auto'
            ? tokChoice === 'deepseek'
              ? Math.max(0.25, overrideProg)
              : 1
            : easeOutCubic(seg(t, 14.0, 16.0));
        const o200kProgress =
          tokChoice !== 'auto'
            ? tokChoice === 'o200k'
              ? Math.max(0.25, overrideProg)
              : tokChoice === 'cl100k'
                ? 1
                : 0
            : easeOutCubic(seg(t, 21.0, 23.0));
        const cl100kProgress =
          tokChoice !== 'auto'
            ? tokChoice === 'cl100k'
              ? Math.max(0.25, overrideProg)
              : 0
            : easeOutCubic(seg(t, 27.5, 29.8));

        // ------------------------------------------------------------------
        // ACT 2 (42.0 - 84.0s): 24GB VRAM & KV Cache OOM
        // ------------------------------------------------------------------
        const activeKvKey: KvLevelKey =
          kvLevel !== 'auto' ? kvLevel : t < 64.0 ? '4k' : t < 69.0 ? '32k' : '128k';
        const kvInfo = KV_CONTEXT_LEVELS[activeKvKey];
        const kvPhaseId =
          kvLevel !== 'auto'
            ? kvLevel === '4k'
              ? '4k'
              : 'overflow'
            : t < 54.0
              ? 'setup'
              : t < 64.0
                ? '4k'
                : t < 74.0
                  ? 'overflow'
                  : 'callback';

        const animatedKvGb =
          kvLevel !== 'auto'
            ? lerp(0.5, kvInfo.kvGb, overrideProg)
            : t < 64.0
              ? lerp(0.2, 1.0, easeOutCubic(seg(t, 54.0, 56.2)))
              : t < 69.0
                ? lerp(1.0, 8.0, easeOutCubic(seg(t, 64.0, 66.2)))
                : lerp(8.0, 32.0, easeOutCubic(seg(t, 69.0, 71.5)));

        const kvWeightWidthPct = (18 / 50) * 100; // 36%
        const kvCacheWidthPct = Math.min(64, (animatedKvGb / 50) * 100); // max 32/50 = 64%
        const kvThresholdPct = (24 / 50) * 100; // 48%
        const kvOverflowGb = Math.max(0, kvInfo.totalGb - 24);
        const ep02CallbackFocus = kvLevel === 'auto' && t >= 74.0;

        // ------------------------------------------------------------------
        // ACT 3 (84.0 - 116.0s): Bandwidth Bottleneck, Q4 & MoE
        // ------------------------------------------------------------------
        const activeArchKey: ArchKey =
          archChoice !== 'auto' ? archChoice : t < 102.0 ? 'fp16' : t < 109.0 ? 'q4' : 'moe';
        const archCard = ARCH_PRESETS[activeArchKey];
        const archPhaseId =
          archChoice !== 'auto' ? activeArchKey : t < 95.0 ? 'setup' : activeArchKey;

        // ------------------------------------------------------------------
        // ACT 4 (116.0 - 176.0s): Blind Test Q4 + max_tokens=350 Truncation
        // ------------------------------------------------------------------
        const activeBlindMode: 'blind' | 'revealed' | 'trunc' =
          blindMode !== 'auto'
            ? blindMode
            : t < 144.0
              ? 'blind'
              : t < 158.0
                ? 'revealed'
                : 'trunc';
        const blindRevealed = activeBlindMode !== 'blind';
        const blindPhaseId =
          blindMode !== 'auto' ? activeBlindMode : t < 130.0 ? 'setup' : activeBlindMode;

        const truncBarProgress =
          blindMode === 'trunc' ? overrideProg : easeOutCubic(seg(t, 160.0, 166.5));
        const truncTokensUsed = Math.round(348 * truncBarProgress);
        const truncBarWidthPct = (truncTokensUsed / 350) * 100;
        const truncOutcomeVisible =
          blindMode === 'trunc' ? overrideProg >= 0.75 : t >= 167.0;

        const { A, B, C } = BLIND_Q4_METRICS.bySlot;
        const blindCandidates = [
          {
            slot: '候选 A',
            seqPreview: '1 → 2 → 4 → 5 → 6 → 3:Y',
            model: 'Flash (low) + 详尽格式提示',
            chars: `${A.charCount.toLocaleString()} 字符`,
            reasoning: `${A.reasoningTokens.toLocaleString()} reasoning · ${A.totalSecStr}s`,
            cost: `$${A.costUsd.toFixed(4)}`,
            verdict: `结论正确（1→2→4→5→6→3:Y）且最快最省（$${A.costUsd.toFixed(4)} / ${A.totalSecStr}s），但详尽提示词诱导输出膨胀到 ${A.charCount.toLocaleString()} 字`,
            winner: true,
            isCorrect: A.isCorrect,
          },
          {
            slot: '候选 B',
            seqPreview: '1 → 2 → 4 → 5 → 3:Y → 6',
            model: 'Pro (low) + 极简 3–5 行提示',
            chars: `${B.charCount.toLocaleString()} 字符`,
            reasoning: `${B.reasoningTokens.toLocaleString()} reasoning · ${B.totalSecStr}s`,
            cost: `$${B.costUsd.toFixed(4)}`,
            verdict: `仅 ${B.charCount} 字看似利落却答错（误判 3:Y 在 6 之前），同时耗时最慢（${B.totalSecStr}s）且隐形思考花了 $${B.costUsd.toFixed(4)}`,
            winner: false,
            isCorrect: B.isCorrect,
          },
          {
            slot: '候选 C',
            seqPreview: '1 → 2 → 4 → 5 → 6 → 3:Y',
            model: 'Flash (high) · 无风格滤镜',
            chars: `${C.charCount.toLocaleString()} 字符`,
            reasoning: `${C.reasoningTokens.toLocaleString()} reasoning · ${C.totalSecStr}s`,
            cost: `$${C.costUsd.toFixed(4)}`,
            verdict: `结论正确且仅 ${C.charCount} 字无废话，但 high 档烧掉了 ${C.reasoningTokens.toLocaleString()} 个隐藏思考 Token，单题成本反超至 $${C.costUsd.toFixed(4)}`,
            winner: false,
            isCorrect: C.isCorrect,
          },
        ];

        return (
          <div className="relative h-full w-full">
            {/* ACT 1: BPE Tokenizer Comparison */}
            <ActTransitionLayer t={t} start={0} end={42.0}>
              {tokChoice === 'auto' && (
                <ExperimentSetupBoard
                  t={t}
                  start={0}
                  end={14.0}
                  stepTimes={[0, 5.0, 9.5]}
                  bridgeFrom="承接 EP 01–04 · 掀开底层计费黑盒"
                  eyebrow="EXPERIMENT 05-A · SETUP"
                  heading="先看懂词表怎么切分汉字，再比三套主流分词器的账单起点"
                  accent="amber"
                  steps={[
                    {
                      title: 'STEP 01 · 承接前 4 集',
                      subtitle: '为什么先查词表',
                      body: '前面算了那么多 Token 账单，可模型底层根本不认识汉字，它只认切分后的整数编号——这第一关就决定了每轮对话的账单起点。',
                      bullets: ['人类按“字数”读需求', '模型按 BPE 切出的整数 Token 计费'],
                    },
                    {
                      title: 'STEP 02 · 实验设计',
                      subtitle: '控制输入一字不改',
                      body: '在 01-tokenizer-moe.json 里固定同一句 69 字中文工程需求，一字不改；接着分别送进三套代表性分词器（DeepSeek 词表、o200k_base、旧代 cl100k_base）。',
                      bullets: ['固定文本：69 字中文需求 (zh-spec)', '三套词表同台切分对照'],
                    },
                    {
                      title: 'STEP 03 · 观察指标',
                      subtitle: '看清碎片倍率',
                      body: '观察同一句话到底被拆成多少个 Token 碎片？为什么旧词表会让汉字退化成多字节碎片，把后续每轮的输入基数直接抬高近一倍？',
                      bullets: ['主指标：总 Token 数与切片颗粒度', '对比基准：最少切分数记作 1.00×'],
                    },
                  ]}
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EXPERIMENT 05-A · 01-TOKENIZER-MOE.JSON (同一段 {ZH_TOKENIZER_COUNTS.charCount} 汉字中文规格)
                    </div>
                    <h2 className="text-[23px] font-bold text-stone-900 mt-0.5">
                      模型按 Token 计费，不按汉字字数计费：词表效率直接决定基础倍率
                    </h2>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '01 实验设计', seekTo: 0.2 },
                        { id: 'deepseek', label: '02 首轮切分', seekTo: 14.5 },
                        { id: 'compare', label: '03 三套对比', seekTo: 21.5 },
                        { id: 'verdict', label: '04 总结桥接', seekTo: 34.5 },
                      ]}
                      activePhaseId={tokPhaseId}
                      onSeekPhase={(sec) => {
                        setTokChoice('auto');
                        helpers.seek(sec);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => helpers.openModal('tok')}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer shrink-0"
                    >
                      BPE 实验室 →
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-white border border-stone-200 px-4 py-2.5">
                  <div className="text-[11.5px] font-mono text-stone-500 mb-1">
                    固定输入样本（{ZH_TOKENIZER_COUNTS.charCount} 个字符 · zh-spec）：
                  </div>
                  <div className="text-[14px] font-medium text-stone-900 leading-snug">
                    {ZH_TOKENIZER_COUNTS.text}
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
                  <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-4 flex flex-col justify-between">
                    {tokActiveKey ? (
                      <>
                        <div>
                          <div className="flex items-center justify-between border-b border-stone-700 pb-2 mb-3">
                            <span className="flex items-center gap-2 font-mono text-[13px] text-amber-300">
                              <Scissors className="w-4 h-4" />
                              {TOKENIZER_DATA[tokActiveKey].name} 切分片段示例
                            </span>
                            <span className="font-mono text-[13px] font-bold text-white">
                              {TOKENIZER_DATA[tokActiveKey].tokens} tokens ({TOKENIZER_DATA[tokActiveKey].ratio})
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {TOKENIZER_DATA[tokActiveKey].chunks.map((chunk, i) => (
                              <span
                                key={i}
                                className="px-2.5 py-1 rounded-md bg-stone-800 border border-stone-700 font-mono text-[12.5px] text-stone-100"
                              >
                                {chunk}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="text-[12.5px] text-stone-300 pt-2.5 border-t border-stone-800">
                          {TOKENIZER_DATA[tokActiveKey].note}
                        </div>
                      </>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2">
                        <Scissors className="w-6 h-6 text-amber-300/80" />
                        <div className="font-mono text-[13.5px] font-semibold text-stone-200">
                          已锁定 {ZH_TOKENIZER_COUNTS.charCount} 字中文规格样本，待运行词表切分…
                        </div>
                        <p className="text-[12.5px] text-stone-400">
                          先不预设任何数字，接下来依次送入 DeepSeek 词表、o200k_base 与 cl100k_base 统计真实 Token 账单。
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="col-span-5 rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-center gap-3.5">
                    {(
                      [
                        {
                          id: 'deepseek' as const,
                          label: 'DeepSeek V4.1',
                          count: ZH_TOKENIZER_COUNTS.deepseek,
                          color: 'bg-emerald-600',
                          revealed: dsRevealed,
                          progress: dsProgress,
                          badge: '基准 1.00×',
                        },
                        {
                          id: 'o200k' as const,
                          label: 'GPT-4o o200k_base',
                          count: ZH_TOKENIZER_COUNTS.o200k,
                          color: 'bg-sky-600',
                          revealed: o200kRevealed,
                          progress: o200kProgress,
                          badge: `+${ZH_TOKENIZER_COUNTS.o200kVsDeepseekPct}%`,
                        },
                        {
                          id: 'cl100k' as const,
                          label: 'cl100k_base',
                          count: ZH_TOKENIZER_COUNTS.cl100k,
                          color: 'bg-rose-600',
                          revealed: cl100kRevealed,
                          progress: cl100kProgress,
                          badge: `+${ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%`,
                        },
                      ]
                    ).map((row) => {
                      const shownCount = row.revealed
                        ? Math.round(row.count * row.progress)
                        : 0;
                      const widthPct = row.revealed
                        ? (row.count / ZH_TOKENIZER_COUNTS.cl100k) * 100 * row.progress
                        : 0;
                      return (
                        <div key={row.id} className="space-y-1">
                          <div className="flex justify-between items-center text-[12.5px] font-mono">
                            <span
                              className={
                                tokActiveKey === row.id
                                  ? 'font-bold text-stone-900'
                                  : 'text-stone-500'
                              }
                            >
                              {row.label}
                            </span>
                            {row.revealed ? (
                              <span className="font-bold text-stone-900">
                                {shownCount} tokens{' '}
                                <span
                                  className={
                                    row.id === 'cl100k'
                                      ? 'text-rose-700'
                                      : row.id === 'o200k'
                                        ? 'text-sky-700'
                                        : 'text-emerald-700'
                                  }
                                >
                                  ({row.badge})
                                </span>
                              </span>
                            ) : (
                              <span className="text-stone-400">待切分…</span>
                            )}
                          </div>
                          <div className="h-4 rounded-full bg-stone-100 border border-stone-200/70 overflow-hidden">
                            <div
                              style={{ width: `${widthPct}%` }}
                              className={`h-full rounded-full ${row.color}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div
                  className={`rounded-xl border px-4 py-2 text-[12.5px] flex items-center justify-between transition-colors ${
                    tokShowVerdict
                      ? 'bg-amber-50 border-amber-200 text-amber-950 font-medium ring-1 ring-amber-300/60'
                      : 'bg-stone-100 border-stone-200 text-stone-600'
                  }`}
                >
                  {tokShowVerdict ? (
                    <>
                      <span>
                        实测汇总：同段 {ZH_TOKENIZER_COUNTS.charCount} 字中文，cl100k_base ({ZH_TOKENIZER_COUNTS.cl100k}t) 比 DeepSeek ({ZH_TOKENIZER_COUNTS.deepseek}t) 多出{' '}
                        <strong>+{ZH_TOKENIZER_COUNTS.cl100kVsDeepseekPct}%</strong>，直接放大每轮输入账单。
                      </span>
                      <span className="font-mono text-[12px] text-amber-800 shrink-0 ml-3">
                        → 堆成 32K、128K 送进显卡时，显存里装的到底是什么？
                      </span>
                    </>
                  ) : (
                    <span>
                      提示：同一段文本在旧代词表下会被拆成更多 UTF-8 碎片 Token，直接抬高后续所有轮次的输入基数。
                    </span>
                  )}
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 2: 24GB VRAM & KV Cache OOM */}
            <ActTransitionLayer t={t} start={42.0} end={84.0}>
              {kvLevel === 'auto' && (
                <ExperimentSetupBoard
                  t={t}
                  start={42.0}
                  end={54.0}
                  stepTimes={[42.0, 46.0, 50.0]}
                  bridgeFrom="承接词表切分 · 当上万个 Token 送进显卡"
                  eyebrow="EXPERIMENT 05-B · SETUP"
                  heading="先定好 24GB 显卡台面，再看上下文拉长时谁先撑爆显存"
                  accent="blue"
                  steps={[
                    {
                      title: 'STEP 01 · 提出问题',
                      subtitle: '为什么长对话会崩',
                      body: '知道了词表会把对话变成成千上万个 Token；当 32K、128K 送进显卡时，为什么单张 24GB 显卡会突然崩溃，而 EP 02 前缀缓存又是靠显卡里的什么东西打 1 折的？',
                      bullets: ['单卡明明装得下模型，长对话却会 OOM', '前缀缓存打 1 折的物理载体就在其中'],
                    },
                    {
                      title: 'STEP 02 · 硬件台面',
                      subtitle: '固定权重与剩余空位',
                      body: '先定好硬件台面：一张常见 24GB 消费级显卡，先搬进一套 32B Q4 模型固定权重（占死 18.0 GB），灶台上只剩 6.0 GB 空位；接着把上下文依次拉到 4K、32K、128K。',
                      bullets: ['固定权重：32B Q4 占死 18.0 GB', '灶台空位：仅剩 6.0 GB 给对话状态'],
                    },
                    {
                      title: 'STEP 03 · 观察指标',
                      subtitle: '紧盯 24GB 红线',
                      body: '在 50 GB 满量程比例刻度上，观察动态膨胀的 KV Cache 何时冲破 24 GB 红线，并在最后回扣 EP 02 前缀缓存的物理真身。',
                      bullets: ['加压挡位：4K → 32K → 128K', '临界红线：24.0 GB 单卡显存上限'],
                    },
                  ]}
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EXPERIMENT 05-B · 32B Q4_K_M 在 24GB 显卡上的 KV CACHE 压力测试
                    </div>
                    <h2 className="text-[23px] font-bold text-stone-900 mt-0.5">
                      模型加载完只占 18GB，为什么对话长了还是突然 OOM？
                    </h2>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '01 实验设计', seekTo: 42.5 },
                        { id: '4k', label: '02 短上下文', seekTo: 54.5 },
                        { id: 'overflow', label: '03 长上下文加压', seekTo: 64.5 },
                        { id: 'callback', label: '04 回扣前缀缓存', seekTo: 74.5 },
                      ]}
                      activePhaseId={kvPhaseId}
                      onSeekPhase={(sec) => {
                        setKvLevel('auto');
                        helpers.seek(sec);
                      }}
                    />
                    <span
                      className={`px-3 py-1 rounded-full font-mono text-[12px] font-bold shrink-0 ${
                        kvInfo.ok
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border border-rose-200 text-rose-800'
                      }`}
                    >
                      {kvInfo.totalGb.toFixed(1)} GB / 24.0 GB · {kvInfo.status}
                    </span>
                  </div>
                </div>

                {/* Proportional 50GB scale track with 24GB marker at 48% */}
                <div className="rounded-2xl bg-white border border-stone-200 px-5 py-4 space-y-2">
                  <div className="flex items-center justify-between text-[13.5px] font-bold text-stone-900">
                    <span className="flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-stone-600" />
                      当前上下文长度：{kvInfo.ctx}
                    </span>
                    <span className="font-mono text-[12.5px] text-stone-600">
                      权重 18.0 GB + KV Cache {kvInfo.kvGb.toFixed(1)} GB ={' '}
                      <strong className={kvInfo.ok ? 'text-emerald-700' : 'text-rose-700'}>
                        {kvInfo.totalGb.toFixed(1)} GB
                      </strong>{' '}
                      （横轴满量程 50 GB）
                    </span>
                  </div>

                  <div className="relative pt-6">
                    {/* 24GB threshold indicator at 48% */}
                    <div
                      style={{ left: `${kvThresholdPct}%` }}
                      className="absolute top-0 bottom-0 z-10 flex flex-col items-center -translate-x-1/2 pointer-events-none"
                    >
                      <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-mono text-[10.5px] font-bold whitespace-nowrap shadow-2xs">
                        24 GB 单卡上限 (48%)
                      </span>
                      <div className="w-[2px] flex-1 bg-rose-600/90" />
                    </div>

                    <div className="relative h-12 rounded-xl bg-stone-100 border border-stone-300 overflow-hidden flex">
                      <div
                        style={{ width: `${kvWeightWidthPct}%` }}
                        className="h-full bg-stone-800 text-white font-mono text-[11.5px] font-semibold flex items-center justify-center border-r border-stone-600 shrink-0"
                      >
                        权重 18.0 GB (36%)
                      </div>
                      <div
                        style={{ width: `${kvCacheWidthPct}%` }}
                        className={`h-full font-mono text-[11.5px] font-bold text-white flex items-center justify-center shrink-0 ${
                          kvInfo.ok ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                      >
                        {kvCacheWidthPct >= 5 ? `+${animatedKvGb.toFixed(1)}G KV` : ''}
                      </div>
                      {!kvInfo.ok && (
                        <div className="ml-auto px-3 flex items-center gap-1 font-mono text-[11.5px] font-bold text-rose-700 bg-rose-50/90 shrink-0">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          超出 {kvOverflowGb.toFixed(1)} GB
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
                  <div className="rounded-2xl bg-white border border-stone-200 p-4 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[14.5px] font-bold text-stone-900">
                        <Database className="w-4 h-4 text-sky-700" />
                        KV Cache 为什么随上下文线性暴涨？
                      </div>
                      <p className="text-[13px] text-stone-600 leading-relaxed">
                        为了在生成第 N+1 个字时不重算前面 N 个字的注意力矩阵，推理引擎必须把每个 Token 的 Key / Value 向量缓存在显存里。上下文从 4K 拉到 128K（32 倍），KV 显存也同步涨 32 倍。
                      </p>
                    </div>
                    <div className="text-[11.5px] font-mono text-stone-500 pt-2 border-t border-stone-100">
                      系数参考：32B Dense 约 262 KB / token（FP16 KV）
                    </div>
                  </div>

                  <div
                    className={`rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                      ep02CallbackFocus
                        ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-[14.5px] font-bold text-emerald-950">
                          <Zap className="w-4 h-4 text-emerald-700" />
                          回扣 EP 02：Prefix Cache 的物理真身
                        </span>
                        {ep02CallbackFocus && (
                          <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-mono text-[10.5px] font-bold">
                            EP 02 伏笔兑现
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-emerald-900 leading-relaxed">
                        EP 02 前缀缓存打 1 折的物理真身，正是复用云端保留下来的这层 KV 中间矩阵。只要请求第 1 行前缀保持静态不变，推理引擎就无需重复执行 Prefill 计算。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => helpers.openModal('moe')}
                      className="text-left text-[12px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                    >
                      在显存计算器里拖动任意模型预设 →
                    </button>
                  </div>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 3: Bandwidth Bottleneck, Q4 & MoE */}
            <ActTransitionLayer t={t} start={84.0} end={116.0}>
              {archChoice === 'auto' && (
                <ExperimentSetupBoard
                  t={t}
                  start={84.0}
                  end={95.0}
                  stepTimes={[84.0, 88.0, 91.5]}
                  bridgeFrom="承接显存容量 · 装得下之后比吐字快慢"
                  eyebrow="EXPERIMENT 05-C · SETUP"
                  heading="先看清显存带宽这道传菜通道，再对比三种架构的搬运成本"
                  accent="emerald"
                  steps={[
                    {
                      title: 'STEP 01 · 速度瓶颈',
                      subtitle: '卡在显存带宽',
                      body: '装得下之后，为什么有的大模型每秒吐 60 字，有的卡成幻灯片？答案卡在“显存带宽”这条传菜通道——每吐 1 个字都要重读全部激活权重。',
                      bullets: ['公式：TPS ≈ 显存带宽 ÷ 单字激活权重', '搬运量越小，吐字速度越快'],
                    },
                    {
                      title: 'STEP 02 · 三种方案',
                      subtitle: '同台对照架构差异',
                      body: '同样看三种架构方案：32B FP16 全精度、32B Q4 量化，以及总参数高达 671B 但每次只唤醒 37B 的稀疏 MoE。',
                      bullets: ['32B 全精度 (FP16) vs 32B 4-bit 量化', '671B 稀疏 MoE (37B Active)'],
                    },
                    {
                      title: 'STEP 03 · 观察指标',
                      subtitle: '每吐 1 字搬多少 GB',
                      body: '对比每吐 1 个字需要从显存搬运多少 GB 权重，看懂为什么量化能提速约 3.5 倍，以及超大总参数的 MoE 为何依然飞快。',
                      bullets: ['对比一：部署所需的总驻留权重', '对比二：每吐 1 个字的单字激活搬运量'],
                    },
                  ]}
                />
              )}

              <div className="h-full flex flex-col justify-between gap-3">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2.5">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      EXPERIMENT 05-C · DECODE 阶段的速度与架构真相
                    </div>
                    <h2 className="text-[23px] font-bold text-stone-900 mt-0.5">
                      生成速度受限于显存带宽，而非纯算力：量化与 MoE 如何降本提速
                    </h2>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '01 实验设计', seekTo: 84.5 },
                        { id: 'fp16', label: '02 全精度基准', seekTo: 95.5 },
                        { id: 'q4', label: '03 量化减负', seekTo: 102.5 },
                        { id: 'moe', label: '04 稀疏激活', seekTo: 109.5 },
                      ]}
                      activePhaseId={archPhaseId}
                      onSeekPhase={(sec) => {
                        setArchChoice('auto');
                        helpers.seek(sec);
                      }}
                    />
                    <div className="px-3 py-1 rounded-lg bg-stone-900 text-amber-300 font-mono text-[12px] font-bold shrink-0">
                      TPS ≈ 显存带宽 ÷ 单 Token 激活权重
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                  {(
                    [
                      ['fp16', ARCH_PRESETS.fp16, 95.0, 97.2],
                      ['q4', ARCH_PRESETS.q4, 102.0, 104.2],
                      ['moe', ARCH_PRESETS.moe, 109.0, 111.2],
                    ] as const
                  ).map(([id, item, animStart, animEnd]) => {
                    const selected = activeArchKey === id;
                    const loadProgress =
                      archChoice !== 'auto'
                        ? selected
                          ? Math.max(0.2, overrideProg)
                          : 1
                        : t >= animStart
                          ? easeOutCubic(seg(t, animStart, animEnd))
                          : 0.25;
                    const activeBarPct = (item.activeGbNum / 64) * 100 * loadProgress;

                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setArchChoice(id);
                          setOverrideTrigger((n) => n + 1);
                          helpers.pause();
                        }}
                        className={`text-left rounded-2xl border p-4 flex flex-col justify-between transition-all cursor-pointer ${
                          selected
                            ? 'bg-white border-stone-900 shadow-md ring-2 ring-stone-900/10'
                            : 'bg-white/75 border-stone-200 hover:bg-white'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <Cpu className="w-5 h-5 text-stone-700" />
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                                selected
                                  ? 'bg-stone-900 text-white font-bold'
                                  : 'bg-stone-100 text-stone-600'
                              }`}
                            >
                              {selected ? '当前焦点' : item.speedTag}
                            </span>
                          </div>
                          <div className="text-[16.5px] font-bold text-stone-900">{item.title}</div>

                          <div className="space-y-1.5 font-mono text-[12px]">
                            <div className="px-2.5 py-2 rounded-lg bg-stone-50 border border-stone-200 flex justify-between">
                              <span className="text-stone-500">总驻留权重</span>
                              <strong className="text-stone-900">{item.weightGb}</strong>
                            </div>
                            <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 space-y-1.5">
                              <div className="flex justify-between">
                                <span className="text-amber-800">单字激活搬运</span>
                                <strong className="text-amber-950">{item.activeGb}</strong>
                              </div>
                              <div className="h-2.5 rounded-full bg-amber-100 overflow-hidden">
                                <div
                                  style={{ width: `${activeBarPct}%` }}
                                  className={`h-full rounded-full ${
                                    id === 'fp16'
                                      ? 'bg-rose-600'
                                      : id === 'q4'
                                        ? 'bg-emerald-600'
                                        : 'bg-sky-600'
                                  }`}
                                />
                              </div>
                            </div>
                          </div>

                          <p className="text-[12.5px] text-stone-600 leading-relaxed">{item.note}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-stone-100 border border-stone-200 px-4 py-2.5 flex items-center justify-between text-[12.5px] text-stone-700">
                  <span>
                    <Gauge className="w-4 h-4 inline mr-1.5 text-stone-600" />
                    当前解析：<strong className="text-stone-900">{archCard.title}</strong> — {archCard.note}
                  </span>
                </div>
              </div>
            </ActTransitionLayer>

            {/* ACT 4: True Unspoiled Blind Test Q4 + max_tokens=350 Truncation */}
            <ActTransitionLayer t={t} start={116.0} end={176.0} isLast>
              {blindMode === 'auto' && (
                <ExperimentSetupBoard
                  t={t}
                  start={116.0}
                  end={130.0}
                  stepTimes={[116.0, 121.0, 125.5]}
                  bridgeFrom="承接输入与生成 · 揭开输出端的隐藏账单"
                  eyebrow="EXPERIMENT 05-D · SETUP"
                  heading="先搭一场零剧透的真实盲测，再看收紧输出配额会发生什么"
                  accent="rose"
                  steps={[
                    {
                      title: 'STEP 01 · 隐形暗账',
                      subtitle: '后台思考草稿也在计费',
                      body: '输入词表与生成带宽都看清了，但输出端还有一笔很多新手根本看不见的暗账——模型答题前在后台写的“隐藏思考草稿”。',
                      bullets: ['可见正文只是输出 Token 的一部分', '后台思考草稿同样计费并消耗输出额度'],
                    },
                    {
                      title: 'STEP 02 · 盲测设计',
                      subtitle: '型号、草稿与价签全锁死',
                      body: '先搭一场完全公平的真实盲测：同一道 Node V8 事件循环代码题（async finally 微任务顺序），匿名给出 A / B / C 三个候选槽位，先把模型型号、思考 Token 和价签全锁死。',
                      bullets: ['考题：Node V8 async finally 微任务顺序', '盲测锁定：仅可见输出字数与顺序答案'],
                    },
                    {
                      title: 'STEP 03 · 两重看点',
                      subtitle: '先盲猜，再测配额截断',
                      body: '请你只看各候选的输出字数与顺序答案，先猜猜谁对、谁最省？再等翻牌揭晓，最后看把 max_tokens 卡死在 350 会发生什么！',
                      bullets: ['第一轮：零剧透盲测竞猜 + 翻牌核账', '第二轮：配额卡死 350 触发截断演示'],
                    },
                  ]}
                />
              )}

              <div className="h-full flex flex-col justify-between gap-2.5">
                <div className="flex items-end justify-between border-b border-stone-200 pb-2">
                  <div>
                    <div className="text-[11.5px] font-mono uppercase tracking-wider text-stone-500">
                      {activeBlindMode === 'trunc'
                        ? 'EXPERIMENT 05-D · MAX_TOKENS = 350 配额收紧截断演示'
                        : blindRevealed
                          ? 'EXPERIMENT 05-D · 01-BLIND-TEST.JSON (Q4 V8 微任务实测 1→2→4→5→6→3:Y) & REASONING 预算'
                          : 'EXPERIMENT 05-D · 01-BLIND-TEST.JSON (Q4 NODE V8 微任务盲测 · 型号与答案已锁定)'}
                    </div>
                    <h2 className="text-[22px] font-bold text-stone-900 mt-0.5">
                      {activeBlindMode === 'trunc'
                        ? '警惕 max_tokens 陷阱：思考 Token 会先耗尽输出配额'
                        : blindRevealed
                          ? '短答案未必对、隐藏思考未必省：揭开盲测滤镜与推理税'
                          : '先看 3 份匿名作答：输出字数与顺序不同，你猜谁对谁省？'}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <ExperimentPhaseBar
                      phases={[
                        { id: 'setup', label: '01 实验设计', seekTo: 116.5 },
                        { id: 'blind', label: '02 匿名盲测', seekTo: 130.5 },
                        { id: 'revealed', label: '03 翻牌揭晓', seekTo: 144.5 },
                        { id: 'trunc', label: '04 配额截断', seekTo: 158.5 },
                      ]}
                      activePhaseId={blindPhaseId}
                      onSeekPhase={(sec) => {
                        setBlindMode('auto');
                        helpers.seek(sec);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => helpers.openModal('blind')}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[12px] font-semibold cursor-pointer shrink-0"
                    >
                      去盲测擂台 →
                    </button>
                  </div>
                </div>

                {activeBlindMode !== 'trunc' ? (
                  <>
                    {/* Compact Q4 Node.js async/finally code snippet */}
                    <div className="rounded-xl bg-stone-900 text-stone-100 px-4 py-2 flex items-center justify-between gap-4 border border-stone-800">
                      <div className="font-mono text-[11.5px] leading-snug text-stone-200 overflow-x-auto">
                        <span className="text-amber-300 mr-2">Q4 考题 (Node V8):</span>
                        <code>
                          {`async function f(){ try { log('1'); return await Promise.resolve('X'); } finally { log('2'); return Promise.resolve('Y'); } }`}
                        </code>
                        <span className="text-stone-400 mx-2">+</span>
                        <code>
                          {`f().then(v=>log('3:'+v)); Promise.resolve().then('4').then('5').then('6');`}
                        </code>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-md font-mono text-[11.5px] font-bold ${
                          blindRevealed
                            ? 'bg-emerald-900/70 text-emerald-300 border border-emerald-700'
                            : 'bg-stone-800 text-stone-300 border border-stone-700'
                        }`}
                      >
                        {blindRevealed ? '实测真值: 1 → 2 → 4 → 5 → 6 → 3:Y' : '实测真值: 盲测锁定中'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
                      {blindCandidates.map((cand) => (
                        <div
                          key={cand.slot}
                          className={`rounded-2xl border p-3.5 flex flex-col justify-between transition-all ${
                            blindRevealed && cand.winner
                              ? 'bg-emerald-50/70 border-emerald-500 shadow-md'
                              : blindRevealed && !cand.isCorrect
                                ? 'bg-rose-50/50 border-rose-300'
                                : 'bg-white border-stone-200'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="px-2.5 py-0.5 rounded bg-stone-900 text-white font-mono text-[12px] font-bold">
                                {cand.slot}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11.5px] font-mono text-stone-500">
                                {blindRevealed ? (
                                  <Eye className="w-3.5 h-3.5 text-stone-700" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5 text-stone-400" />
                                )}
                                {blindRevealed
                                  ? cand.isCorrect
                                    ? '已揭晓 · 答对'
                                    : '已揭晓 · 答错'
                                  : '盲测隐藏模型'}
                              </span>
                            </div>

                            <div className="text-[14.5px] font-bold text-stone-900">
                              {blindRevealed ? cand.model : '模型型号已隐藏（仅看作答特征）'}
                            </div>

                            <div className="space-y-1.5 font-mono text-[12px]">
                              <div className="px-2.5 py-1.5 rounded bg-stone-100 text-stone-800 flex justify-between">
                                <span>可见长度</span>
                                <strong>{cand.chars}</strong>
                              </div>
                              <div className="px-2.5 py-1.5 rounded bg-stone-100 text-stone-800 flex justify-between">
                                <span>作答序列</span>
                                <strong className="text-stone-900">{cand.seqPreview}</strong>
                              </div>
                              {blindRevealed && (
                                <>
                                  <div className="px-2.5 py-1.5 rounded bg-stone-100 text-stone-700 flex justify-between">
                                    <span>隐藏思考</span>
                                    <strong>{cand.reasoning}</strong>
                                  </div>
                                  <div className="px-2.5 py-1.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-bold flex justify-between">
                                    <span>单次费用</span>
                                    <span>{cand.cost}</span>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-stone-200 text-[12px] leading-relaxed">
                            {blindRevealed ? (
                              <span className="text-stone-700">{cand.verdict}</span>
                            ) : (
                              <span className="flex items-start gap-1.5 text-stone-500">
                                <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-stone-400" />
                                模型型号、正确性判定、隐藏 reasoning_tokens 与费用已锁定，等待揭晓…
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
                    <div className="col-span-7 rounded-2xl bg-stone-900 text-stone-100 p-5 flex flex-col justify-between">
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[13px] text-amber-300">
                            output_tokens = reasoning_tokens + visible_text_tokens
                          </span>
                          <span className="px-2 py-0.5 rounded bg-stone-800 border border-stone-700 font-mono text-[11.5px] text-stone-300">
                            max_tokens = 350 · High Reasoning
                          </span>
                        </div>

                        <div className="space-y-2">
                          <div className="flex justify-between text-[12.5px] font-mono">
                            <span>把 max_tokens 卡死在 350 并开启高思考，输出配额会怎么被吃掉？</span>
                            <span
                              className={
                                truncOutcomeVisible ? 'text-rose-400 font-bold' : 'text-stone-400'
                              }
                            >
                              {truncOutcomeVisible
                                ? 'finish_reason: "length"'
                                : `${truncTokensUsed} / 350`}
                            </span>
                          </div>
                          <div className="h-9 rounded-xl bg-stone-800 overflow-hidden flex border border-stone-700">
                            <div
                              style={{ width: `${truncBarWidthPct}%` }}
                              className="bg-amber-600 text-white font-mono text-[12px] font-bold flex items-center justify-center whitespace-nowrap overflow-hidden"
                            >
                              {truncTokensUsed >= 40
                                ? `内部推理已占 ${truncTokensUsed} / 350 tokens`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`rounded-xl border p-3 font-mono text-[12px] transition-opacity duration-300 ${
                            truncOutcomeVisible
                              ? 'bg-rose-950/50 border-rose-700/80 text-rose-200 opacity-100'
                              : 'bg-stone-800/60 border-stone-700 text-stone-400 opacity-85'
                          }`}
                        >
                          {truncOutcomeVisible ? (
                            <div className="flex items-center justify-between gap-2">
                              <span>{`{ "finish_reason": "length", "reasoning_tokens": 348, "content": "" }`}</span>
                              <span className="px-2 py-0.5 rounded bg-rose-700 text-white text-[11px] font-bold shrink-0">
                                正文完全为空
                              </span>
                            </div>
                          ) : (
                            <span>内部 reasoning_tokens 正在消耗输出配额，尚未开始吐出可见正文…</span>
                          )}
                        </div>

                        <p className="text-[13px] text-stone-300 leading-relaxed">
                          深度思考模型在吐出第一个可见文字前，会先在内部生成数百至数千个{' '}
                          <code className="font-mono text-amber-200">reasoning_tokens</code>。若外层代码把{' '}
                          <code className="font-mono text-amber-200">max_tokens</code> 设得过小，模型还在“想问题”就会被硬截断，前端收到的回复完全为空。
                        </p>
                      </div>
                    </div>

                    <div
                      className={`col-span-5 rounded-2xl bg-stone-900 text-stone-50 p-5 flex flex-col justify-between border transition-all duration-300 ${
                        truncOutcomeVisible
                          ? 'border-emerald-500/80 opacity-100 shadow-md ring-1 ring-emerald-500/30'
                          : 'border-stone-700 opacity-65'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="text-[12px] font-mono text-emerald-400">EP 05 → EP 06</div>
                        <div className="text-[20px] font-bold">下一集：真实项目可控开发</div>
                        <p className="text-[13.5px] text-stone-200 leading-relaxed font-medium">
                          底层原理全打通了，下一集回终端兑现 EP 01 的 63 倍悬念并做出真项目。
                        </p>
                        <p className="text-[12.5px] text-stone-400 leading-relaxed">
                          把词表倍率、KV 前缀缓存、带宽约束与 Reasoning 预算全部装进实战：用半页 SPEC + AGENTS.md + Diff 验收，把需求稳妥写进仓库。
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
            </ActTransitionLayer>
          </div>
        );
      }}
    />
  );
}
