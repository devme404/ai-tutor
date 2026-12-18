import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Globe,
  Layers,
  Monitor,
  Terminal,
} from 'lucide-react';
import { markLabExplored } from '../lib/progress.ts';

interface TaskRoute {
  id: string;
  task: string;
  bestLevel: number;
  reason: string;
  downgradeCost: string;
}

const LEVELS = [
  { level: 1, title: 'L1 · 本地文件与 Shell', tools: 'read / edit / grep / bash', icon: Terminal, speed: '< 50ms · 极低 Token' },
  { level: 2, title: 'L2 · Web Search & Fetch', tools: '搜索 + 裁剪正文片段', icon: Globe, speed: '1–2s · +1K~2K tokens' },
  { level: 3, title: 'L3 · 浏览器 DOM 自动化', tools: 'Playwright / DevTools', icon: Layers, speed: '1–3s · 精准抓 Console' },
  { level: 4, title: 'L4 · Computer Use（兜底）', tools: '截屏识坐标 + 键鼠模拟', icon: Monitor, speed: '最慢最贵 · 弹窗/越权风险' },
];

const TASKS: TaskRoute[] = [
  {
    id: 't1',
    task: '修复本地 TypeScript 跨文件类型错误并跑通单测',
    bestLevel: 1,
    reason: '本地源码和编译器报错是 100% 确定性的文本接口，直接 grep/read/edit + bash 跑测试最快最准。',
    downgradeCost: '若退化到开 IDE 截图用 Computer Use 点鼠标改代码，Token 增加约 20 倍且极易点偏。',
  },
  {
    id: 't2',
    task: '查 Node 26 刚移除某个 CLI Flag 的最新官方文档用法',
    bestLevel: 2,
    reason: '超出训练截止日期的事实必须联网，但抓取后必须剔除导航栏 HTML（36KB 原始页裁剪到 1.2K tokens）。',
    downgradeCost: '若不开联网靠模型硬猜，会直接编造已经废除的旧参数。',
  },
  {
    id: 't3',
    task: '验证前端页面按钮点击后是否产生 Console 报错与空白',
    bestLevel: 3,
    reason: 'DOM 结构与 Console 日志可由 Playwright（如 Windows 自带 Edge）直接结构化采集，无需截图猜坐标。',
    downgradeCost: '若只用视觉看截图，无法发现后台静默抛出的 TypeError 和接口 500。',
  },
  {
    id: 't4',
    task: '操作一款既无 CLI 又无 API 的传统闭源桌面配置软件',
    bestLevel: 4,
    reason: '这是 Computer Use 唯一不可替代的兜底场景，但必须配人工审批门禁防止误点防火墙/危险授权弹窗。',
    downgradeCost: '每步需传整张桌面截图，6 步即耗 ~7,000 tokens，且高分屏 DPI 变化易偏移。',
  },
];

export function ToolLadderInteractive() {
  const [selectedTaskId, setSelectedTaskId] = useState(TASKS[0].id);
  const [mode, setMode] = useState<'quiz' | 'browse'>('quiz');
  const [picks, setPicks] = useState<Record<string, number>>({});

  const current = TASKS.find((t) => t.id === selectedTaskId) ?? TASKS[0];
  const pickedLevel = picks[current.id];
  const solvedCount = TASKS.filter((t) => picks[t.id] === t.bestLevel).length;
  const isTaskSolved = mode === 'browse' || pickedLevel === current.bestLevel;
  const isWrongPick = mode === 'quiz' && pickedLevel !== undefined && pickedLevel !== current.bestLevel;

  const pickTask = (id: string) => {
    setSelectedTaskId(id);
    markLabExplored('agent-loop');
  };

  const pickLevel = (level: number) => {
    if (mode !== 'quiz') return;
    setPicks((prev) => ({ ...prev, [current.id]: level }));
    markLabExplored('agent-loop');
  };

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div>
          <h4 className="text-sm font-extrabold text-stone-900">
            交互选型台：架构师工具路由挑战（L1–L4 工具优先级阶梯）
          </h4>
          <p className="text-xs text-stone-500">
            原则：能用确定性文本/DOM 接口解决，绝不退化到视觉 GUI —— 为左侧每个任务点选右侧最合适的层级
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-700">
            已通过 {solvedCount} / {TASKS.length}
          </span>
          <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode('quiz')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition ${
                mode === 'quiz' ? 'bg-white text-blue-700 shadow-2xs' : 'text-stone-600'
              }`}
            >
              <Compass className="h-3 w-3" />
              路由挑战模式
            </button>
            <button
              type="button"
              onClick={() => setMode('browse')}
              className={`rounded-md px-2 py-1 font-semibold transition ${
                mode === 'browse' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600'
              }`}
            >
              直接看解析
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-2 lg:col-span-5">
          <div className="text-[11px] font-bold tracking-wider text-stone-400 uppercase">
            1. 选择待路由任务
          </div>
          {TASKS.map((t, idx) => {
            const active = t.id === current.id;
            const solved = picks[t.id] === t.bestLevel;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => pickTask(t.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs transition ${
                  active
                    ? 'border-blue-600 bg-blue-50/80 font-bold text-blue-950 ring-1 ring-blue-300'
                    : 'border-stone-200 bg-stone-50/60 text-stone-700 hover:bg-white'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2">
                  {solved ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <span className="mt-0.5 font-mono text-[10.5px] font-bold text-stone-400">
                      0{idx + 1}
                    </span>
                  )}
                  <span className="min-w-0 leading-relaxed">{t.task}</span>
                </div>
                <ArrowRight
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                    active ? 'translate-x-0.5 text-blue-600' : 'text-stone-400'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="min-w-0 space-y-2.5 lg:col-span-7">
          <div className="text-[11px] font-bold tracking-wider text-stone-400 uppercase">
            {mode === 'quiz' ? '2. 点击你认为最稳健且成本最低的工具层级' : '推荐工具层级与原因'}
          </div>

          {isWrongPick && (
            <div className="anim-fade-slide flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-950">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <strong>选了 L{pickedLevel}，建议再对比一下：</strong>
                {pickedLevel > current.bestLevel
                  ? `该任务存在更低成本、更确定性的 L${current.bestLevel} 接口，直接上 L${pickedLevel} 会带来不必要的 Token 与稳定性损耗。`
                  : `L${pickedLevel} 缺乏完成该任务所需的实时/结构化环境能力，需要升一层再观察。`}
              </div>
            </div>
          )}

          {LEVELS.map((lv) => {
            const Icon = lv.icon;
            const isTarget = lv.level === current.bestLevel;
            const isPickedWrong = mode === 'quiz' && pickedLevel === lv.level && !isTarget;
            const showHit = isTaskSolved && isTarget;
            const isFallbackDanger = lv.level === 4;

            return (
              <button
                key={lv.level}
                type="button"
                onClick={() => pickLevel(lv.level)}
                disabled={mode === 'browse'}
                className={`block w-full rounded-xl border p-3 text-left transition-all duration-200 ${
                  showHit
                    ? isFallbackDanger
                      ? 'anim-pulse-ring border-amber-500 bg-amber-50/70'
                      : 'anim-pulse-ring border-emerald-500 bg-emerald-50/70'
                    : isPickedWrong
                      ? 'border-rose-300 bg-rose-50/70'
                      : mode === 'quiz'
                        ? 'border-stone-200 bg-white hover:border-blue-400 hover:bg-blue-50/30'
                        : 'border-stone-200 bg-stone-50/50 opacity-55'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                        showHit
                          ? isFallbackDanger
                            ? 'bg-amber-600 text-white'
                            : 'bg-emerald-600 text-white'
                          : isPickedWrong
                            ? 'bg-rose-600 text-white'
                            : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-stone-900">{lv.title}</div>
                      <div className="font-mono text-[10px] text-stone-500">{lv.tools}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-600 ring-1 ring-stone-200">
                      {lv.speed}
                    </span>
                    {showHit && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <CheckCircle2 className="h-3 w-3" />
                        首选层级
                      </span>
                    )}
                    {!showHit && mode === 'quiz' && !isPickedWrong && (
                      <span className="rounded-md border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                        选这层
                      </span>
                    )}
                  </div>
                </div>

                {showHit && (
                  <div className="anim-fade-slide mt-2.5 space-y-1 border-t border-black/10 pt-2 text-[11px] leading-relaxed text-stone-800">
                    <div>
                      <strong>为什么选这层：</strong>
                      {current.reason}
                    </div>
                    <div className="text-rose-800">
                      <strong>降级/选错代价：</strong>
                      {current.downgradeCost}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
