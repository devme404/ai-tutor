import {
  ArrowRight,
  BookText,
  Database,
  FileCode2,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EPISODES } from '../../data/courseCatalog.ts';
import cacheFixture from '../../fixtures/02-cache-hit.json';
import noiseFixture from '../../fixtures/02-context-noise.json';
import { markLabExplored } from '../../lib/progress.ts';
import { ApiMetricsComparator } from '../ApiMetricsComparator.tsx';
import { CompareModal } from '../CompareModal.tsx';
import { CostSimulator } from '../CostSimulator.tsx';
import { InlineCodeText } from '../InlineCodeText.tsx';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  fadeWindow,
  formatTimecode,
  lerp,
  seg,
  spring,
} from './motion.ts';

export const EP02_CANVAS_DURATION = 78.0;

interface CanvasAct {
  id: string;
  start: number;
  end: number;
  label: string;
  modalTab: 'cost' | 'noise' | 'cache' | 'quiz';
}

const CANVAS_ACTS: CanvasAct[] = [
  { id: 'resend', start: 0, end: 25.0, label: '01 多轮重发', modalTab: 'cost' },
  { id: 'noise', start: 25.0, end: 50.0, label: '02 噪声与推理', modalTab: 'noise' },
  { id: 'cache', start: 50.0, end: 72.0, label: '03 前缀缓存', modalTab: 'cache' },
  { id: 'summary', start: 72.0, end: 78.0, label: '04 小结', modalTab: 'quiz' },
];

const QUIZ_STORAGE_KEY = 'ai-weekend-manual:quiz-done:v1';

function readQuizAnswers(): Record<string, number> {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function getInitialTime(initialLabTabId?: string, initialTimeSec = 0): number {
  if (initialLabTabId === 'noise') return 28.5;
  if (initialLabTabId === 'cache') return 53.2;
  if (initialLabTabId === 'cost') return 3.5;
  return clamp(initialTimeSec, 0, EP02_CANVAS_DURATION);
}

interface Sim20Point {
  turn: number;
  stable: number;
  once: number;
  dynamic: number;
}

const SIM20_SERIES: Sim20Point[] = (() => {
  const pts: Sim20Point[] = [];
  let s = 0;
  let o = 0;
  let d = 0;
  const P_IN = 0.27;
  const P_CACHE = 0.028;
  const P_OUT = 1.1;
  for (let turn = 1; turn <= 20; turn++) {
    const inp = 8000 + (turn - 1) * 700;
    const prev = 8000 + (turn - 2) * 700;
    const outCost = (900 / 1_000_000) * P_OUT;

    const cS = turn === 1 ? 0 : prev;
    s += (cS / 1_000_000) * P_CACHE + ((inp - cS) / 1_000_000) * P_IN + outCost;

    const cO = turn === 1 || turn === 5 ? 0 : prev;
    o += (cO / 1_000_000) * P_CACHE + ((inp - cO) / 1_000_000) * P_IN + outCost;

    const cD = turn === 1 || turn >= 5 ? 0 : prev;
    d += (cD / 1_000_000) * P_CACHE + ((inp - cD) / 1_000_000) * P_IN + outCost;

    pts.push({ turn, stable: s, once: o, dynamic: d });
  }
  return pts;
})();

const MAX_SIM20_COST = SIM20_SERIES[SIM20_SERIES.length - 1].dynamic * 1.1;

export interface Ep02InteractiveCanvasProps {
  initialTimeSec?: number;
  initialPaused?: boolean;
  initialLabTabId?: string;
  onMarkChapterRead: () => void;
  onNextChapter: () => void;
  onOpenHandbook?: () => void;
}

export function Ep02InteractiveCanvas({
  initialTimeSec = 0,
  initialPaused = false,
  initialLabTabId,
  onMarkChapterRead,
  onNextChapter,
  onOpenHandbook,
}: Ep02InteractiveCanvasProps) {
  const [timeSec, setTimeSec] = useState(() =>
    getInitialTime(initialLabTabId, initialTimeSec),
  );
  const [playing, setPlaying] = useState(() => !initialPaused);
  const [speed, setSpeed] = useState<0.75 | 1 | 1.5>(1);

  // On-canvas single-variable overrides (null = driven by guided timeline)
  const [manualTurn, setManualTurn] = useState<number | null>(null);
  const [tier, setTier] = useState<'flash' | 'frontier'>('flash');
  const [manualNoise, setManualNoise] = useState<'clean' | 'noisy' | null>(null);
  const [manualScheme, setManualScheme] = useState<'B' | 'A' | null>(null);
  const [manual20Mode, setManual20Mode] = useState<'stable' | 'once' | 'dynamic' | null>(null);
  const [overrideProg, setOverrideProg] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'cost' | 'noise' | 'cache' | 'quiz'>('cost');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(readQuizAnswers);

  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState(0);
  const [draggingScrubber, setDraggingScrubber] = useState(false);

  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const markedReadRef = useRef(false);
  const timeRef = useRef(getInitialTime(initialLabTabId, initialTimeSec));
  const [stageScale, setStageScale] = useState(0.9);

  timeRef.current = timeSec;

  const clearOverrides = () => {
    setManualTurn(null);
    setManualNoise(null);
    setManualScheme(null);
    setManual20Mode(null);
    setOverrideProg(1);
  };

  useEffect(() => {
    const startT = getInitialTime(initialLabTabId, initialTimeSec);
    timeRef.current = startT;
    setTimeSec(startT);
    setPlaying(!initialPaused);
    clearOverrides();
    setModalOpen(false);
    markedReadRef.current = false;
  }, [initialTimeSec, initialPaused, initialLabTabId]);

  useEffect(() => {
    const el = stageViewportRef.current;
    if (!el) return;
    const compute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setStageScale(clamp(Math.min(rect.width / 1280, rect.height / 720), 0.35, 1.35));
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Main guided 60fps RAF playback loop
  useEffect(() => {
    if (!playing || modalOpen || draggingScrubber) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const next = timeRef.current + dt * speed;
      if (next >= EP02_CANVAS_DURATION) {
        timeRef.current = EP02_CANVAS_DURATION;
        setTimeSec(EP02_CANVAS_DURATION);
        setPlaying(false);
        return;
      }
      timeRef.current = next;
      setTimeSec(next);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, speed, modalOpen, draggingScrubber]);

  // Short local transition animation whenever the user manually toggles an on-canvas variable
  const hasOverride =
    manualTurn !== null ||
    manualNoise !== null ||
    manualScheme !== null ||
    manual20Mode !== null;

  useEffect(() => {
    if (!hasOverride) return;
    let rafId = 0;
    const startTs = performance.now();
    setOverrideProg(0);
    const anim = (now: number) => {
      const p = clamp((now - startTs) / 950, 0, 1);
      setOverrideProg(p);
      if (p < 1) {
        rafId = window.requestAnimationFrame(anim);
      }
    };
    rafId = window.requestAnimationFrame(anim);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasOverride, manualTurn, manualNoise, manualScheme, manual20Mode]);

  useEffect(() => {
    if (!markedReadRef.current && timeSec >= EP02_CANVAS_DURATION - 4.0) {
      markedReadRef.current = true;
      onMarkChapterRead();
    }
  }, [timeSec, onMarkChapterRead]);

  const currentAct = useMemo(
    () =>
      CANVAS_ACTS.find((a) => timeSec >= a.start && timeSec < a.end) ??
      CANVAS_ACTS[CANVAS_ACTS.length - 1],
    [timeSec],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.body.dataset.modalOpen === 'true') return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        setModalOpen(false);
        return;
      }
      if (modalOpen) return;
      if (e.key === ' ') {
        e.preventDefault();
        clearOverrides();
        if (timeRef.current >= EP02_CANVAS_DURATION - 0.15) {
          timeRef.current = 0;
          setTimeSec(0);
          setPlaying(true);
        } else {
          setPlaying((p) => !p);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        clearOverrides();
        if (e.shiftKey) {
          const t = clamp(timeRef.current + 5, 0, EP02_CANVAS_DURATION);
          timeRef.current = t;
          setTimeSec(t);
        } else {
          const next = CANVAS_ACTS.find((a) => a.start > timeRef.current + 0.35);
          const t = next ? next.start + 0.05 : EP02_CANVAS_DURATION;
          timeRef.current = t;
          setTimeSec(t);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        clearOverrides();
        if (e.shiftKey) {
          const t = clamp(timeRef.current - 5, 0, EP02_CANVAS_DURATION);
          timeRef.current = t;
          setTimeSec(t);
        } else {
          const prevs = CANVAS_ACTS.filter((a) => a.start < timeRef.current - 0.8);
          const t = prevs.length > 0 ? prevs[prevs.length - 1].start + 0.05 : 0;
          timeRef.current = t;
          setTimeSec(t);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const seekByClientX = (clientX: number) => {
    const bar = scrubberRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const pct = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    clearOverrides();
    const nextT = pct * EP02_CANVAS_DURATION;
    timeRef.current = nextT;
    setTimeSec(nextT);
  };

  const openModalOnTab = (tab: 'cost' | 'noise' | 'cache' | 'quiz') => {
    setPlaying(false);
    setModalTab(tab);
    setModalOpen(true);
  };

  const togglePlay = () => {
    if (timeSec >= EP02_CANVAS_DURATION - 0.1) {
      clearOverrides();
      timeRef.current = 0;
      setTimeSec(0);
      setPlaying(true);
      return;
    }
    if (!playing) {
      clearOverrides();
      setPlaying(true);
    } else {
      setPlaying(false);
    }
  };

  // Resolve effective active state per Act (timeline + on-canvas interactive override)
  const autoTurn =
    timeSec < 6.2 ? 1 : timeSec < 9.4 ? 2 : timeSec < 13.0 ? 3 : timeSec < 18.0 ? 5 : 10;
  const activeTurn = manualTurn ?? autoTurn;

  const autoNoiseGroup: 'clean' | 'noisy' = timeSec >= 36.5 ? 'noisy' : 'clean';
  const activeNoiseGroup = manualNoise ?? autoNoiseGroup;

  const autoScheme: 'B' | 'A' = timeSec >= 58.2 ? 'A' : 'B';
  const activeScheme = manualScheme ?? autoScheme;

  const auto20Mode: 'stable' | 'once' | 'dynamic' =
    timeSec < 67.2 ? 'stable' : timeSec < 69.5 ? 'once' : 'dynamic';
  const active20Mode = manual20Mode ?? auto20Mode;

  const captionText = useMemo(() => {
    if (timeSec < 3.0) {
      return {
        main: '同样用大语言模型 API，为什么对话轮次越多，每次请求就越贵？',
        tag: '实验 1 · 无状态请求',
      };
    }
    if (timeSec < 25.0) {
      const cum = activeTurn * 5000 + ((activeTurn * (activeTurn - 1)) / 2) * 1500;
      return {
        main: `HTTP 接口不保存历史状态；第 ${activeTurn} 轮发出时，前 ${Math.max(0, activeTurn - 1)} 轮内容必须重新发送（累计输入 ${(cum / 1000).toFixed(1)}k tokens）。`,
        tag: `Turn ${activeTurn} / 10`,
      };
    }
    if (timeSec < 28.0) {
      return {
        main: '除了重发账单，把大量无关构建日志一起塞进输入里，会如何改变模型的思考过程？',
        tag: '实验 2 · 控制变量对照',
      };
    }
    if (timeSec < 50.0) {
      return activeNoiseGroup === 'clean'
        ? {
            main: 'Clean 组只发 2 个核心文件和 3 行报错（443 tokens），模型仅用 179 个思考 Token、3.27 秒直接定位根因。',
            tag: 'Clean 组 · 179t 思考',
          }
        : {
            main: '混入 90 条无关日志后，模型不得不在回答里逐条排除干扰，思考 Token 从 179 升至 1,280（7.1 倍）。',
            tag: 'Noisy 组 · 1,280t 思考 (7.1×)',
          };
    }
    if (timeSec < 52.8) {
      return {
        main: '既然前面的系统指令与长文档每轮都在重发，怎样让服务端直接复用前面的计算结果？',
        tag: '实验 3 · 前缀匹配规则',
      };
    }
    if (timeSec < 64.5) {
      return activeScheme === 'B'
        ? {
            main: '方案 B 将静态文档放在最前面：Run 2 从第 1 行起严格一致，8,960 tokens 命中缓存打 1 折（$0.000367）。',
            tag: '97.9% 命中 · $0.000367',
          }
        : {
            main: '方案 A 只把第 1 行改成动态时间戳，前缀比对在第 1 行断开，后面一字未改的 9,168 tokens 全部按原价重算（7.05 倍）。',
            tag: '0.0% 命中 · $0.002588',
          };
    }
    if (timeSec < 72.0) {
      return {
        main: '第 5 轮只改一次前缀，第 6 轮还会重新命中；但如果从第 5 轮起每轮头部都在变，后续 16 轮会持续无法命中缓存。',
        tag: '20 轮对照推演',
      };
    }
    return null;
  }, [timeSec, activeTurn, activeNoiseGroup, activeScheme]);

  const episodeMeta = useMemo(
    () => EPISODES.find((ep) => ep.slug === '02-context-cache') ?? EPISODES[1],
    [],
  );

  const selectQuizOption = (quizId: string, optionIdx: number) => {
    setQuizAnswers((prev) => {
      const next = { ...prev, [quizId]: optionIdx };
      try {
        localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="flex h-[calc(100dvh-56px)] min-h-[560px] flex-col justify-between overflow-hidden bg-[#f5f3ee]">
      {/* Centered 16:9 Interactive Bright Canvas */}
      <div
        ref={stageViewportRef}
        className="relative flex min-h-0 flex-1 items-center justify-center px-4 pt-3 pb-2"
      >
        <div
          style={{
            width: Math.round(1280 * stageScale),
            height: Math.round(720 * stageScale),
          }}
          className="relative shrink-0 overflow-hidden rounded-[26px] border border-stone-200/90 bg-[#FBFAF7] shadow-[0_24px_70px_-24px_rgba(15,23,42,0.18)]"
        >
          <div
            onClick={togglePlay}
            style={{
              width: 1280,
              height: 720,
              transform: `scale(${stageScale})`,
              transformOrigin: 'top left',
            }}
            className="relative cursor-pointer select-none overflow-hidden bg-[#FBFAF7] text-slate-900"
          >
            {/* Subtle architectural dot grid */}
            <div
              className="pointer-events-none absolute inset-0 opacity-55"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(15,23,42,0.06) 1.1px, transparent 1.1px)',
                backgroundSize: '24px 24px',
              }}
            />

            {/* Minimal Top Watermark & State */}
            <div className="pointer-events-none absolute top-6 left-9 z-30 flex items-center gap-2.5">
              <span className="rounded-full bg-slate-900 px-3 py-1 font-mono text-[12px] font-extrabold tracking-wider text-white">
                EP 02 · 上下文：重发、噪声与前缀缓存
              </span>
              <span className="rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-[12px] font-bold text-slate-700">
                {currentAct.label}
              </span>
              {!playing && !modalOpen && timeSec > 0.2 && timeSec < EP02_CANVAS_DURATION - 0.5 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/95 px-3 py-1 text-[11px] font-bold text-amber-800">
                  <Pause className="h-3 w-3" />
                  {hasOverride ? '自由操作中 · 按 Space 恢复自动推进' : '已暂停 · 点画面或按 Space 继续'}
                </span>
              )}
            </div>

            {/* Subtle Top-Right Action Pill */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openModalOnTab(currentAct.modalTab);
              }}
              className="absolute top-6 right-9 z-30 inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white/95 px-3.5 py-1.5 text-[12px] font-bold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:text-blue-700"
            >
              <Database className="h-3.5 w-3.5 text-blue-600" />
              原始数据与自测
            </button>

            {/* ACT 1: Stateless Resend (0 - 25.0s) */}
            <Act1StatelessCanvas
              t={timeSec}
              activeTurn={activeTurn}
              tier={tier}
              manualTurn={manualTurn}
              overrideProg={overrideProg}
              onChangeTurn={(nextTurn) => {
                markLabExplored('snowball-bill');
                setPlaying(false);
                setManualTurn(clamp(nextTurn, 1, 10));
              }}
              onChangeTier={(nextTier) => {
                markLabExplored('snowball-bill');
                setTier(nextTier);
              }}
            />

            {/* ACT 2: Clean vs Noisy Real Output (25.0 - 50.0s) */}
            <Act2NoiseCanvas
              t={timeSec}
              group={activeNoiseGroup}
              manualNoise={manualNoise}
              overrideProg={overrideProg}
              onSelectGroup={(g) => {
                markLabExplored('attention-cache');
                setPlaying(false);
                setManualNoise(g);
              }}
              onOpenRaw={() => openModalOnTab('noise')}
            />

            {/* ACT 3: Prefix Cache Scan & 20-Turn Curves (50.0 - 72.0s) */}
            <Act3PrefixCacheCanvas
              t={timeSec}
              scheme={activeScheme}
              manualScheme={manualScheme}
              simMode={active20Mode}
              manual20Mode={manual20Mode}
              overrideProg={overrideProg}
              onSelectScheme={(s) => {
                markLabExplored('attention-cache');
                setPlaying(false);
                setManualScheme(s);
              }}
              onSelectSimMode={(m) => {
                markLabExplored('attention-cache');
                setPlaying(false);
                setManual20Mode(m);
              }}
            />

            {/* ACT 4: Calm Summary & Transition (72.0 - 78.0s) */}
            <Act4SummaryCanvas
              t={timeSec}
              onOpenQuiz={() => openModalOnTab('quiz')}
              onReplay={() => {
                clearOverrides();
                timeRef.current = 0;
                setTimeSec(0);
                setPlaying(true);
              }}
              onNext={() => {
                onMarkChapterRead();
                onNextChapter();
              }}
            />

            {/* Single Calm Lower-Third Caption */}
            {captionText && (
              <div className="pointer-events-none absolute right-12 bottom-5 left-12 z-30 flex justify-center">
                <div className="inline-flex max-w-[1100px] items-center gap-3 rounded-2xl border border-stone-200/90 bg-white/95 px-5 py-2.5 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.16)] backdrop-blur-sm">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                  <p className="text-[17px] leading-snug font-bold tracking-tight text-slate-900">
                    {captionText.main}
                  </p>
                  <span className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300">
                    {captionText.tag}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Clean Transport Dock */}
      <footer className="z-20 border-t border-stone-200/90 bg-white/95 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2">
          <div className="flex items-center gap-3">
            <div
              ref={scrubberRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingScrubber(true);
                seekByClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
                setHoverPct(pct * 100);
                setHoverTime(pct * EP02_CANVAS_DURATION);
                if (draggingScrubber) seekByClientX(e.clientX);
              }}
              onPointerUp={() => setDraggingScrubber(false)}
              onPointerLeave={() => {
                setHoverTime(null);
                setDraggingScrubber(false);
              }}
              className="group relative flex h-6 flex-1 cursor-pointer items-center"
            >
              {hoverTime !== null && (
                <div
                  style={{ left: `${hoverPct}%` }}
                  className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap text-white shadow-sm"
                >
                  {formatTimecode(hoverTime)} ·{' '}
                  {(CANVAS_ACTS.find((a) => hoverTime >= a.start && hoverTime < a.end) ??
                    CANVAS_ACTS[CANVAS_ACTS.length - 1]
                  ).label}
                </div>
              )}

              <div className="relative h-2 w-full overflow-hidden rounded-full bg-stone-200 transition-all group-hover:h-2.5">
                <div
                  style={{ width: `${(timeSec / EP02_CANVAS_DURATION) * 100}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 via-emerald-500 to-slate-700"
                />
              </div>

              {CANVAS_ACTS.slice(1).map((act) => (
                <div
                  key={act.id}
                  style={{ left: `${(act.start / EP02_CANVAS_DURATION) * 100}%` }}
                  className="pointer-events-none absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-white/90 shadow-xs"
                />
              ))}

              <div
                style={{ left: `${(timeSec / EP02_CANVAS_DURATION) * 100}%` }}
                className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-white shadow-md transition-transform group-hover:scale-115"
              />
            </div>

            <span className="w-24 shrink-0 text-right font-mono text-xs font-bold text-slate-600">
              {formatTimecode(timeSec)} / {formatTimecode(EP02_CANVAS_DURATION)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-slate-800"
              >
                {timeSec >= EP02_CANVAS_DURATION - 0.1 ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    重播
                  </>
                ) : playing ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    暂停
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    播放
                  </>
                )}
              </button>

              <div className="inline-flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5 text-[11px] font-bold text-slate-600">
                <button
                  type="button"
                  onClick={() => {
                    clearOverrides();
                    const prevs = CANVAS_ACTS.filter((a) => a.start < timeSec - 0.8);
                    const target = prevs.length > 0 ? prevs[prevs.length - 1].start + 0.05 : 0;
                    timeRef.current = target;
                    setTimeSec(target);
                  }}
                  className="rounded-lg p-1.5 hover:bg-white hover:text-slate-900"
                  title="上一幕 (←)"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearOverrides();
                    const target = clamp(timeSec - 5, 0, EP02_CANVAS_DURATION);
                    timeRef.current = target;
                    setTimeSec(target);
                  }}
                  className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 hover:bg-white hover:text-slate-900"
                  title="后退 5 秒 (Shift+←)"
                >
                  <RotateCcw className="h-3 w-3" />
                  5s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearOverrides();
                    const target = clamp(timeSec + 5, 0, EP02_CANVAS_DURATION);
                    timeRef.current = target;
                    setTimeSec(target);
                  }}
                  className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 hover:bg-white hover:text-slate-900"
                  title="前进 5 秒 (Shift+→)"
                >
                  5s
                  <RotateCw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearOverrides();
                    const next = CANVAS_ACTS.find((a) => a.start > timeSec + 0.35);
                    const target = next ? next.start + 0.05 : EP02_CANVAS_DURATION;
                    timeRef.current = target;
                    setTimeSec(target);
                  }}
                  className="rounded-lg p-1.5 hover:bg-white hover:text-slate-900"
                  title="下一幕 (→)"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="inline-flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5 text-[11px] font-bold">
                {([0.75, 1, 1.5] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`rounded-lg px-2 py-1 transition ${
                      speed === s
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-stone-500 hover:text-stone-900'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <div className="hidden items-center gap-1 xl:flex">
                {CANVAS_ACTS.map((act) => {
                  const active = currentAct.id === act.id;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        clearOverrides();
                        const target = act.start + 0.05;
                        timeRef.current = target;
                        setTimeSec(target);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        active
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200 hover:text-stone-900'
                      }`}
                    >
                      {act.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openModalOnTab(currentAct.modalTab)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
              >
                <Database className="h-3.5 w-3.5" />
                原始实录与自测
              </button>

              {onOpenHandbook && (
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    onOpenHandbook();
                  }}
                  className="hidden items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 transition hover:bg-stone-100 sm:inline-flex"
                >
                  <BookText className="h-3.5 w-3.5 text-blue-600" />
                  参考手册
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onMarkChapterRead();
                  onNextChapter();
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700"
              >
                EP 03
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Single-Level Modal for Raw Fixtures & 2-Question Check */}
      <CompareModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="EP 02 · 原始实录数据、参数模拟器与自测"
        subtitle="画布中所有数值均源自以下真实记录 JSON 与无状态等差计费模型"
        toolbar={
          <div className="flex flex-wrap gap-1 rounded-xl bg-stone-100 p-1">
            {(
              [
                ['cost', '多轮账单模拟器'],
                ['noise', 'Clean/Noisy 完整原文'],
                ['cache', 'Cache 原始对照'],
                ['quiz', '2 题概念自测'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setModalTab(id)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  modalTab === id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      >
        {modalTab === 'cost' && (
          <CostSimulator initialBreakPrefixTurn5={true} initialPresetId="agent" />
        )}
        {modalTab === 'noise' && <ApiMetricsComparator mode="noise" />}
        {modalTab === 'cache' && <ApiMetricsComparator mode="cache" />}
        {modalTab === 'quiz' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-extrabold text-slate-900">
                  EP 02 核心机制检查（2 题）
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-stone-600">
                答对 {episodeMeta.quiz.filter((q) => quizAnswers[q.id] === q.correctIdx).length} /{' '}
                {episodeMeta.quiz.length}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {episodeMeta.quiz.map((q, qIdx) => {
                const selected = quizAnswers[q.id];
                const isAnswered = selected !== undefined;
                const isCorrect = selected === q.correctIdx;

                return (
                  <div
                    key={q.id}
                    className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="font-mono text-blue-700">Q{qIdx + 1}</span>
                        {isAnswered && (
                          <span
                            className={`rounded-full px-2 py-0.5 ${
                              isCorrect
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isCorrect ? '判断准确' : '可再核对实验 2 / 3'}
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1.5 text-sm leading-snug font-bold text-slate-900">
                        <InlineCodeText text={q.question} />
                      </h4>

                      <div className="mt-3 space-y-2">
                        {q.options.map((opt, oIdx) => {
                          const chosen = selected === oIdx;
                          const rightOpt = oIdx === q.correctIdx;
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => selectQuizOption(q.id, oIdx)}
                              className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                                isAnswered
                                  ? rightOpt
                                    ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-950'
                                    : chosen
                                      ? 'border-rose-300 bg-rose-50 text-rose-900'
                                      : 'border-stone-200 bg-stone-50 text-stone-500'
                                  : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-blue-400 hover:bg-blue-50/40'
                              }`}
                            >
                              <InlineCodeText text={opt} />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {isAnswered && (
                      <div className="mt-3 rounded-xl border border-blue-200/80 bg-blue-50/75 px-3 py-2 text-xs leading-relaxed text-slate-700">
                        <InlineCodeText text={q.explanation} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CompareModal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 1: Stateless HTTP Resend Canvas (0 - 25.0s)                           */
/* -------------------------------------------------------------------------- */
function Act1StatelessCanvas({
  t,
  activeTurn,
  tier,
  manualTurn,
  overrideProg,
  onChangeTurn,
  onChangeTier,
}: {
  t: number;
  activeTurn: number;
  tier: 'flash' | 'frontier';
  manualTurn: number | null;
  overrideProg: number;
  onChangeTurn: (n: number) => void;
  onChangeTier: (tier: 'flash' | 'frontier') => void;
}) {
  const actOpacity = fadeWindow(t, 0, 0.25, 24.6, 25.1);
  if (actOpacity <= 0.005) return null;

  const openerVis = manualTurn === null ? fadeWindow(t, 0, 0.25, 2.85, 3.3) : 0;
  const stageVis = manualTurn !== null ? 1 : fadeWindow(t, 2.95, 3.35, 24.6, 25.1);

  const qP = spring(t, 0.25, { duration: 0.55 });
  const B = 5000;
  const DELTA = 1500;
  const OUT_PER_TURN = 900;
  const priceIn = tier === 'flash' ? 0.27 : 3.0;
  const priceOut = tier === 'flash' ? 1.1 : 15.0;

  // Smooth local pulse whenever turn advances
  const stepBoundaries = [3.0, 6.2, 9.4, 13.0, 18.0];
  const lastStepT =
    stepBoundaries.filter((b) => t >= b).slice(-1)[0] ?? 3.0;
  const pulseP =
    manualTurn !== null
      ? easeOutCubic(overrideProg)
      : easeOutCubic(seg(t, lastStepT, lastStepT + 1.0));

  const turnsData = useMemo(() => {
    let cumIn = 0;
    let cumOut = 0;
    const rows: Array<{
      turn: number;
      reqIn: number;
      cumIn: number;
      inCost: number;
      outCost: number;
      totalCost: number;
    }> = [];
    for (let i = 1; i <= 10; i++) {
      const reqIn = B + (i - 1) * DELTA;
      cumIn += reqIn;
      cumOut += OUT_PER_TURN;
      const inCost = (cumIn / 1_000_000) * priceIn;
      const outCost = (cumOut / 1_000_000) * priceOut;
      rows.push({ turn: i, reqIn, cumIn, inCost, outCost, totalCost: inCost + outCost });
    }
    return rows;
  }, [priceIn, priceOut]);

  const curRow = turnsData[activeTurn - 1];
  const repeatedBlocks = Math.max(0, activeTurn - 2);
  const collapseMiddle = repeatedBlocks > 4;

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {openerVis > 0.005 && (
        <div
          style={{ opacity: openerVis, transform: `translateY(${lerp(18, 0, qP)}px)` }}
          className="absolute inset-0 flex flex-col items-center justify-center px-20 text-center"
        >
          <div className="rounded-full border border-stone-200 bg-white px-4 py-1 font-mono text-xs font-bold text-slate-600 shadow-2xs">
            实验 1 · 无状态多轮请求
          </div>
          <h2 className="mt-5 text-[44px] leading-tight font-black tracking-tight text-slate-900">
            为什么同一段对话聊得越久，
            <span className="text-blue-700">每一轮的单次开销越重</span>？
          </h2>
          <p className="mt-4 max-w-2xl text-lg font-medium text-slate-600">
            直接看发往大模型 API 的实际请求体结构，而不是凭感觉猜。
          </p>
        </div>
      )}

      {stageVis > 0.005 && (
        <div style={{ opacity: stageVis }} className="absolute inset-0">
          {/* Calm Act Header */}
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                服务端不保存历史：每轮重发完整 <code className="font-mono text-blue-700">messages[]</code>
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                设初始输入 B = 5,000t · 每轮新增 Δ = 1,500t · 每轮输出 900t（含思考草稿）
              </p>
            </div>
            <code className="rounded-xl bg-slate-900 px-3.5 py-1.5 font-mono text-xs font-bold text-amber-300">
              累计输入 = ∑(i=1..N) [B + (i−1)Δ]
            </code>
          </div>

          {/* Left: Animated POST messages[] Stack */}
          <div
            style={{ left: 68, top: 148, width: 470, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="font-mono text-slate-700">POST /chat/completions</span>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-blue-700">
                  本次发送 {curRow.reqIn.toLocaleString()}t
                </span>
              </div>

              <div className="mt-3 space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
                  <span className="font-bold text-slate-800">[0] system + 首轮输入 (B)</span>
                  <span className="text-stone-500">
                    5,000t {activeTurn > 1 ? '· 历史重发' : ''}
                  </span>
                </div>

                {collapseMiddle ? (
                  <div className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2.5 font-bold text-amber-950">
                    <span>[1..{repeatedBlocks}] 第 2～{activeTurn - 1} 轮历史（共 {repeatedBlocks} 轮）</span>
                    <span>+{(repeatedBlocks * DELTA).toLocaleString()}t · 重复发送</span>
                  </div>
                ) : (
                  Array.from({ length: repeatedBlocks }, (_, idx) => (
                    <div
                      key={idx}
                      style={{
                        opacity: lerp(0.55, 1, pulseP),
                        transform: `translateX(${lerp(-10, 0, pulseP)}px)`,
                      }}
                      className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-1.5 font-bold text-amber-950"
                    >
                      <span>[{idx + 1}] 第 {idx + 2} 轮对话与工具结果</span>
                      <span>+1,500t · 历史重发</span>
                    </div>
                  ))
                )}

                {activeTurn > 1 && (
                  <div
                    style={{
                      opacity: pulseP,
                      transform: `translateY(${lerp(12, 0, pulseP)}px)`,
                    }}
                    className="flex items-center justify-between rounded-xl border-2 border-blue-400 bg-blue-50 px-3 py-2 font-extrabold text-blue-950"
                  >
                    <span>[{activeTurn - 1}] 第 {activeTurn} 轮新提问 (Δ)</span>
                    <span>+1,500t · 本轮新增</span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs font-semibold text-slate-600">
              {activeTurn === 1
                ? '第 1 轮没有历史记录，只发送初始 5,000 tokens。'
                : `本轮真正新的输入只有 1,500 tokens，其余 ${(curRow.reqIn - 1500).toLocaleString()} tokens 全是历史重发。`}
            </div>
          </div>

          {/* Center-Left Packet Pulse Arrow to API Server */}
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1280 720">
            <line
              x1="544"
              y1="340"
              x2="634"
              y2="340"
              stroke="#CBD5E1"
              strokeWidth="3"
              strokeDasharray="6 5"
            />
            <polygon points="642,340 629,333 629,347" fill="#2563EB" />
            <circle
              cx={lerp(550, 628, pulseP)}
              cy="340"
              r="7"
              fill="#2563EB"
              opacity={pulseP > 0.05 && pulseP < 0.95 ? 1 : 0.35}
            />
          </svg>

          {/* Right: API Server + 10-Turn Bar Growth & Cost Split */}
          <div
            style={{ left: 648, top: 148, width: 564, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-extrabold text-slate-800">
                  第 1～10 轮单次请求载荷增长
                </span>
                <div className="text-[11px] text-stone-500">
                  服务端回完即清空，下轮必须整段重传
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-extrabold text-slate-800">
                Turn {activeTurn} / 10
              </span>
            </div>

            <svg className="h-[190px] w-full" viewBox="0 0 520 185">
              {turnsData.map((row, idx) => {
                const filled = row.turn <= activeTurn;
                const isCurrent = row.turn === activeTurn;
                const fullH = (row.reqIn / 20000) * 136;
                const animatedH = isCurrent ? lerp(fullH * 0.72, fullH, pulseP) : fullH;
                const x = 14 + idx * 50;
                const y = 158 - animatedH;
                return (
                  <g key={row.turn}>
                    <rect
                      x={x}
                      y={y}
                      width={34}
                      height={animatedH}
                      rx={5}
                      fill={isCurrent ? '#2563EB' : filled ? '#F59E0B' : '#E7E5E4'}
                    />
                    <text
                      x={x + 17}
                      y={176}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight={isCurrent ? '800' : '600'}
                      fill={isCurrent ? '#1D4ED8' : '#64748B'}
                    >
                      T{row.turn}
                    </text>
                    {filled && (
                      <text
                        x={x + 17}
                        y={y - 5}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="700"
                        fill={isCurrent ? '#1E3A8A' : '#78350F'}
                      >
                        {(row.reqIn / 1000).toFixed(1)}k
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-stone-50 p-3">
                <div className="text-[11px] font-bold text-stone-500">累计发送输入</div>
                <div className="mt-0.5 font-mono text-xl font-black text-slate-900">
                  {curRow.cumIn.toLocaleString()}
                </div>
                <div className="font-mono text-[10px] text-stone-500">
                  输入 ${curRow.inCost.toFixed(4)}
                </div>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-3">
                <div className="text-[11px] font-bold text-amber-900">输出+思考单价高</div>
                <div className="mt-0.5 font-mono text-xl font-black text-amber-900">
                  {(priceOut / priceIn).toFixed(1)}×
                </div>
                <div className="font-mono text-[10px] text-amber-800">
                  输出 ${curRow.outCost.toFixed(4)}
                </div>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-blue-50/75 p-3">
                <div className="text-[11px] font-bold text-blue-900">截至本轮累计</div>
                <div className="mt-0.5 font-mono text-xl font-black text-blue-700">
                  ${curRow.totalCost.toFixed(4)}
                </div>
                <div className="font-mono text-[10px] text-blue-800">
                  {tier === 'flash' ? '$0.27 / $1.10' : '$3.00 / $15.00'}
                </div>
              </div>
            </div>
          </div>

          {/* Floating On-Canvas Interactive Control Pill */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center">
            <div
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto inline-flex items-center gap-3 rounded-full border border-stone-300 bg-white/95 px-4 py-1.5 text-xs font-bold shadow-md backdrop-blur-xs"
            >
              <span className="text-stone-500">手动调节变量：</span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangeTurn(activeTurn - 1)}
                  className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-slate-700 hover:bg-stone-100"
                >
                  −1 轮
                </button>
                <span className="w-16 text-center font-mono font-extrabold text-slate-900">
                  Turn {activeTurn}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeTurn(activeTurn + 1)}
                  className="rounded-full border border-blue-300 bg-blue-50 px-2.5 py-0.5 text-blue-700 hover:bg-blue-100"
                >
                  +1 轮
                </button>
              </div>
              <span className="h-3.5 w-px bg-stone-200" />
              <div className="inline-flex rounded-full bg-stone-100 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeTier('flash')}
                  className={`rounded-full px-2.5 py-0.5 transition ${
                    tier === 'flash' ? 'bg-white text-slate-900 shadow-2xs' : 'text-stone-500'
                  }`}
                >
                  DeepSeek ($0.27/$1.10)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTier('frontier')}
                  className={`rounded-full px-2.5 py-0.5 transition ${
                    tier === 'frontier' ? 'bg-white text-slate-900 shadow-2xs' : 'text-stone-500'
                  }`}
                >
                  旗舰尺度 ($3/$15)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 2: Clean vs Noisy Real Output Canvas (25.0 - 50.0s)                   */
/* -------------------------------------------------------------------------- */
function Act2NoiseCanvas({
  t,
  group,
  manualNoise,
  overrideProg,
  onSelectGroup,
  onOpenRaw,
}: {
  t: number;
  group: 'clean' | 'noisy';
  manualNoise: 'clean' | 'noisy' | null;
  overrideProg: number;
  onSelectGroup: (g: 'clean' | 'noisy') => void;
  onOpenRaw: () => void;
}) {
  const actOpacity = fadeWindow(t, 24.75, 25.2, 49.6, 50.1);
  if (actOpacity <= 0.005) return null;

  const openerVis = manualNoise === null ? fadeWindow(t, 24.75, 25.2, 27.8, 28.25) : 0;
  const stageVis = manualNoise !== null ? 1 : fadeWindow(t, 27.9, 28.3, 49.6, 50.1);

  const clean = noiseFixture.clean_group.normalized_usage;
  const noisy = noiseFixture.noisy_group.normalized_usage;

  const isNoisy = group === 'noisy';
  const transP =
    manualNoise !== null
      ? easeOutCubic(overrideProg)
      : isNoisy
        ? easeOutCubic(seg(t, 36.5, 38.2))
        : easeOutCubic(seg(t, 28.2, 29.8));

  const targetReason = isNoisy ? noisy.reasoning_tokens : clean.reasoning_tokens;
  const targetInput = isNoisy ? noisy.input_tokens : clean.input_tokens;
  const targetMs = isNoisy ? noisy.total_ms : clean.total_ms;
  const targetCost = isNoisy ? noisy.cost_usd : clean.cost_usd;

  const curReason = Math.round(
    isNoisy
      ? lerp(clean.reasoning_tokens, targetReason, transP)
      : lerp(0, targetReason, transP),
  );
  const barPct = (curReason / 1280) * 100;

  const rebuttalLines = [
    { text: '不是 Math.round 精度问题，Math.round(10000 * 0.2) = 2000', start: 39.2 },
    { text: "不是 category === 'course' 写错，输入就是 course", start: 40.4 },
    { text: '不是 qty 字符串类型问题', start: 41.6 },
    { text: '不是 CURRENCY_COUPON_MODE=STRICT 环境变量问题', start: 42.8 },
    { text: 'npm deprecated warning 不影响该测试断言', start: 44.0 },
  ];

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {openerVis > 0.005 && (
        <div
          style={{ opacity: openerVis }}
          className="absolute inset-0 flex flex-col items-center justify-center px-20 text-center"
        >
          <div className="rounded-full border border-stone-200 bg-white px-4 py-1 font-mono text-xs font-bold text-slate-600 shadow-2xs">
            实验 2 · 控制变量实录 (02-context-noise.json)
          </div>
          <h2 className="mt-5 text-[44px] leading-tight font-black tracking-tight text-slate-900">
            同一道 Bug、同一个模型，仅把 90 条无关日志放进输入——
            <span className="text-rose-700">推理过程会发生什么变化</span>？
          </h2>
        </div>
      )}

      {stageVis > 0.005 && (
        <div style={{ opacity: stageVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                {isNoisy
                  ? 'Noisy 组：模型被迫在思考和回答中逐条排除无关日志'
                  : 'Clean 组：只提供 2 个核心文件与 3 行报错'}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                固定 deepseek-flash (reasoning_effort: low) · 唯一变量是输入是否混入无关警告与旧排查猜测
              </p>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 font-mono text-xs font-extrabold ${
                isNoisy ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {isNoisy ? '思考 Token ×7.1' : '基线对照组'}
            </span>
          </div>

          {/* Left: Actual Input Sent to Model */}
          <div
            style={{ left: 68, top: 148, width: 470, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-800">实际发给模型的输入</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono ${
                    isNoisy ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {targetInput.toLocaleString()} tokens
                </span>
              </div>

              <div className="mt-3 space-y-2 font-mono text-xs">
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2 font-bold text-emerald-950">
                  ✓ discount.ts · checkout.ts · 3 行报错（真正有效信号）
                </div>

                {isNoisy ? (
                  <div
                    style={{ opacity: transP, transform: `translateY(${lerp(12, 0, transP)}px)` }}
                    className="space-y-1.5"
                  >
                    <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2 text-[11px] font-bold text-rose-900">
                      + 90 条 npm warn deprecated @legacy/pkg-1..90
                    </div>
                    <div className="rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-2 text-[11px] font-semibold text-amber-950">
                      + 历史错误猜测：Math.round? / qty 类型? / ENV=STRICT?
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] text-slate-600">
                      + 2 个无关冗余模块（总长 27,760 字符，输入放大 19.0×）
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-3 text-xs font-medium text-slate-600">
                    无任何冗余警告或历史无效猜测，自注意力权重（总和恒为 100%）全部集中在上述 2 个文件上。
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs font-medium text-slate-600">
              {isNoisy
                ? '附注：实录中 Noisy 组恰好命中服务端 97.5% 缓存，故费用仅涨 4.3×（无缓存时达 7～8×）。'
                : '两组修复的是同一处 coupon 大小写不匹配 Bug，最终修改方案完全一致。'}
            </div>
          </div>

          {/* Right: Reasoning Growth + Verbatim Output Proof */}
          <div
            style={{ left: 564, top: 148, width: 648, height: 392 }}
            className="absolute flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            {/* Metrics Bar */}
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-800">内部思考 Token (reasoning_tokens) 与实录耗时</span>
                <div className="flex items-center gap-3 font-mono">
                  <span className="text-slate-600">{(targetMs / 1000).toFixed(2)}s</span>
                  <span className="text-slate-600">${targetCost.toFixed(5)}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-sm font-black ${
                      isNoisy ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {curReason.toLocaleString()}t
                  </span>
                </div>
              </div>

              <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  style={{ width: `${Math.max(4, barPct)}%` }}
                  className={`h-full rounded-full transition-colors ${
                    isNoisy ? 'bg-rose-600' : 'bg-emerald-600'
                  }`}
                />
              </div>
            </div>

            {/* Verbatim Model Output Excerpt */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4">
              <div className="mb-2 flex items-center justify-between text-xs font-bold">
                <span className={isNoisy ? 'text-rose-800' : 'text-emerald-800'}>
                  {isNoisy
                    ? '模型真实输出原文节选（被迫逐条反驳你贴进去的干扰项）：'
                    : '模型真实输出原文节选（直接给出 3 行 Diff，无多余猜测）：'}
                </span>
              </div>

              {!isNoisy ? (
                <pre className="rounded-xl border border-emerald-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-800">
                  {'// 仅用 179 步思考，直接输出最小修改补丁：\n'}
                  {'- if (!couponCode) return subtotal;\n'}
                  {'- if (couponCode === \'STUDENT20\') {\n'}
                  <span className="font-bold text-emerald-700">
                    {'+ const code = couponCode?.trim().toUpperCase();\n+ if (!code) return subtotal;\n+ if (code === \'STUDENT20\') {'}
                  </span>
                </pre>
              ) : (
                <div className="space-y-1.5 font-mono text-[11.5px]">
                  {rebuttalLines.map((line) => {
                    const shown = manualNoise === 'noisy' ? overrideProg : seg(t, line.start, line.start + 0.6);
                    return (
                      <div
                        key={line.text}
                        style={{ opacity: lerp(0.25, 1, shown) }}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-bold text-rose-900"
                      >
                        • 历史排查里的方向无关：{line.text}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="text-xs font-semibold text-slate-500">
              注意力分配总和恒为 100%，无关噪声会把有效信息分到的权重挤薄，迫使模型花费更多计算量去排除干扰。
            </div>
          </div>

          {/* Floating On-Canvas Interactive Pill */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center">
            <div
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/95 px-4 py-1.5 text-xs font-bold shadow-md backdrop-blur-xs"
            >
              <span className="text-stone-500">切换对照组：</span>
              <button
                type="button"
                onClick={() => onSelectGroup('clean')}
                className={`rounded-full px-3 py-0.5 transition ${
                  !isNoisy
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                Clean 组 (443t)
              </button>
              <button
                type="button"
                onClick={() => onSelectGroup('noisy')}
                className={`rounded-full px-3 py-0.5 transition ${
                  isNoisy
                    ? 'bg-rose-600 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                Noisy 组 (8,398t)
              </button>
              <span className="h-3.5 w-px bg-stone-200" />
              <button
                type="button"
                onClick={onOpenRaw}
                className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-slate-700 hover:border-blue-300 hover:text-blue-700"
              >
                <FileCode2 className="h-3 w-3" />
                完整原文
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 3: Prefix Cache Scan (52.8-64.5s) + 20-Turn Curves (64.5-72.0s)       */
/* -------------------------------------------------------------------------- */
function Act3PrefixCacheCanvas({
  t,
  scheme,
  manualScheme,
  simMode,
  manual20Mode,
  overrideProg,
  onSelectScheme,
  onSelectSimMode,
}: {
  t: number;
  scheme: 'B' | 'A';
  manualScheme: 'B' | 'A' | null;
  simMode: 'stable' | 'once' | 'dynamic';
  manual20Mode: 'stable' | 'once' | 'dynamic' | null;
  overrideProg: number;
  onSelectScheme: (s: 'B' | 'A') => void;
  onSelectSimMode: (m: 'stable' | 'once' | 'dynamic') => void;
}) {
  const actOpacity = fadeWindow(t, 49.75, 50.2, 71.6, 72.1);
  if (actOpacity <= 0.005) return null;

  const openerVis =
    manualScheme === null && manual20Mode === null ? fadeWindow(t, 49.75, 50.2, 52.5, 52.95) : 0;
  const showCurves = manual20Mode !== null || (manualScheme === null && t >= 64.5);
  const scanVis =
    manual20Mode !== null
      ? 0
      : manualScheme !== null
        ? 1
        : fadeWindow(t, 52.6, 53.05, 64.3, 64.75);
  const curvesVis =
    manual20Mode !== null
      ? 1
      : manualScheme !== null
        ? 0
        : fadeWindow(t, 64.45, 64.9, 71.6, 72.1);

  const aRun2 = cacheFixture.groups.group_a_broken_prefix.runs[1].normalized_usage;
  const bRun2 = cacheFixture.groups.group_b_stable_prefix.runs[1].normalized_usage;
  const lines = cacheFixture.prefix_preview_lines;

  const isB = scheme === 'B';
  const scanAnim =
    manualScheme !== null
      ? easeInOutCubic(overrideProg)
      : isB
        ? easeInOutCubic(seg(t, 53.6, 56.6))
        : easeInOutCubic(seg(t, 58.6, 61.0));

  const curveDraw =
    manual20Mode !== null ? easeInOutCubic(overrideProg) : easeInOutCubic(seg(t, 65.0, 69.0));

  return (
    <div style={{ opacity: actOpacity }} className="pointer-events-none absolute inset-0">
      {openerVis > 0.005 && (
        <div
          style={{ opacity: openerVis }}
          className="absolute inset-0 flex flex-col items-center justify-center px-20 text-center"
        >
          <div className="rounded-full border border-stone-200 bg-white px-4 py-1 font-mono text-xs font-bold text-slate-600 shadow-2xs">
            实验 3 · 控制变量实录 (02-cache-hit.json)
          </div>
          <h2 className="mt-5 text-[44px] leading-tight font-black tracking-tight text-slate-900">
            同一份 9,150-token 文档连问两次，只改
            <span className="text-emerald-700">“第 1 行放什么”</span>
          </h2>
        </div>
      )}

      {scanVis > 0.005 && !showCurves && (
        <div style={{ opacity: scanVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                {isB
                  ? '方案 B：第 1 行固定，Run 2 从头对齐直接复用 8,960 tokens'
                  : '方案 A：第 1 行是动态时间戳，比对在开头断开、后续全部重算'}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                Prompt Cache 从第 1 个 Token 开始按块顺序匹配（DeepSeek 每 64 tokens 一块）
              </p>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 font-mono text-xs font-extrabold ${
                isB ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
              }`}
            >
              {isB ? '命中 97.9% · $0.000367' : '命中 0.0% · $0.002588 (7.05×)'}
            </span>
          </div>

          {/* Verbatim Run 1 vs Run 2 Header Comparison */}
          <div
            style={{ left: 68, top: 148, width: 1144 }}
            className="absolute grid grid-cols-2 gap-5"
          >
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
              <div className="text-xs font-extrabold text-slate-600">Run 1 发出的请求开头</div>
              <pre className="mt-2 rounded-xl bg-stone-50 p-3 font-mono text-xs font-bold text-slate-800">
                {isB ? lines.b_run1_head[0] : lines.a_run1_head[0]}
              </pre>
            </div>

            <div
              className={`rounded-2xl border-2 p-4 shadow-2xs ${
                isB ? 'border-emerald-300 bg-emerald-50/40' : 'border-rose-300 bg-rose-50/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className={isB ? 'text-emerald-900' : 'text-rose-900'}>
                  Run 2（3 秒后新提问）发出的请求开头
                </span>
                <span className={isB ? 'text-emerald-700' : 'text-rose-700'}>
                  {isB ? '第 1 行完全一致 ✓' : '第 1 行已变化 ✗'}
                </span>
              </div>
              <pre
                className={`mt-2 rounded-xl p-3 font-mono text-xs font-bold ${
                  isB ? 'bg-white text-emerald-900' : 'bg-white text-rose-800'
                }`}
              >
                {isB ? lines.b_run2_head[0] : lines.a_run2_head[0]}
              </pre>
            </div>
          </div>

          {/* Animated Left-to-Right Prefix Scan Strip */}
          <div
            style={{ left: 68, top: 288, width: 1144, height: 152 }}
            className="relative overflow-hidden rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>服务端按块从左向右核对前缀（每块 ≈ 896 tokens）</span>
              <span>末尾新增提问 193 tokens：{lines.b_tail_diff.run2_tail}</span>
            </div>

            <div className="relative mt-4 grid grid-cols-12 gap-2">
              {Array.from({ length: 12 }, (_, idx) => {
                const isLine1 = idx === 0;
                const isTail = idx === 11;
                const blockPos = idx / 11;
                const scanned = scanAnim >= blockPos;

                let cls = 'border-stone-200 bg-stone-50 text-slate-600';
                let status = isLine1 ? 'Line 1' : isTail ? '新提问' : `文档#${idx}`;

                if (isB) {
                  if (scanned && !isTail) {
                    cls = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-extrabold';
                    status = isLine1 ? '一致 ✓' : '命中 ✓';
                  } else if (scanned && isTail) {
                    cls = 'border-blue-400 bg-blue-50 text-blue-900 font-extrabold';
                    status = '193t 新算';
                  }
                } else {
                  if (isLine1 && scanAnim > 0.05) {
                    cls = 'border-rose-500 bg-rose-100 text-rose-900 font-extrabold';
                    status = '断开 ✗';
                  } else if (!isLine1 && scanAnim > 0.25) {
                    cls = 'border-stone-200 bg-stone-100 text-stone-400';
                    status = isTail ? '重算' : '未命中';
                  }
                }

                return (
                  <div
                    key={idx}
                    className={`flex h-16 flex-col items-center justify-center rounded-xl border-2 px-1 text-center font-mono text-[11px] transition-colors ${cls}`}
                  >
                    <span>{status}</span>
                  </div>
                );
              })}

              {/* Calm vertical scan beam */}
              <div
                style={{
                  left: `${isB ? lerp(2, 96, scanAnim) : lerp(2, 8.5, Math.min(1, scanAnim * 2.5))}%`,
                }}
                className={`absolute -top-2 -bottom-2 w-1 rounded-full ${
                  isB ? 'bg-emerald-500' : 'bg-rose-600'
                }`}
              />
            </div>
          </div>

          {/* Outcome Summary Strip */}
          <div
            style={{ left: 68, top: 460, width: 1144 }}
            className="absolute grid grid-cols-3 gap-5"
          >
            <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3">
              <div className="text-[11px] font-bold text-stone-500">缓存命中 Token</div>
              <div
                className={`font-mono text-2xl font-black ${
                  isB ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {isB
                  ? `${bRun2.cached_tokens.toLocaleString()} / ${bRun2.input_tokens.toLocaleString()}`
                  : `0 / ${aRun2.input_tokens.toLocaleString()}`}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3">
              <div className="text-[11px] font-bold text-stone-500">本次按原价重算输入</div>
              <div className="font-mono text-2xl font-black text-slate-900">
                {isB ? '193 tokens' : `${aRun2.input_tokens.toLocaleString()} tokens`}
              </div>
            </div>
            <div
              className={`rounded-2xl border-2 px-5 py-3 ${
                isB ? 'border-emerald-300 bg-emerald-50/70' : 'border-rose-300 bg-rose-50/70'
              }`}
            >
              <div className="text-[11px] font-bold text-stone-600">Run 2 实付花费</div>
              <div
                className={`font-mono text-2xl font-black ${
                  isB ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                ${(isB ? bRun2.cost_usd : aRun2.cost_usd).toFixed(6)}
              </div>
            </div>
          </div>

          {/* Floating On-Canvas Pill */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center">
            <div
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/95 px-4 py-1.5 text-xs font-bold shadow-md backdrop-blur-xs"
            >
              <span className="text-stone-500">切换第 1 行位置：</span>
              <button
                type="button"
                onClick={() => onSelectScheme('B')}
                className={`rounded-full px-3 py-0.5 transition ${
                  isB
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                方案 B：第 1 行固定 (97.9%)
              </button>
              <button
                type="button"
                onClick={() => onSelectScheme('A')}
                className={`rounded-full px-3 py-0.5 transition ${
                  !isB
                    ? 'bg-rose-600 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                方案 A：第 1 行时间戳 (0%)
              </button>
            </div>
          </div>
        </div>
      )}

      {curvesVis > 0.005 && showCurves && (
        <div style={{ opacity: curvesVis }} className="absolute inset-0">
          <div className="absolute top-[74px] right-16 left-16 flex items-end justify-between">
            <div>
              <h3 className="text-[28px] leading-tight font-black text-slate-900">
                20 轮推演：只改第 5 轮 1 次 vs 第 5 轮起每轮头部都变
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                8,000t 基础前缀 + 每轮 +700t + 输出 900t（DeepSeek Flash 单价 $0.27 / $0.028 / $1.10）
              </p>
            </div>
          </div>

          <div
            style={{ left: 68, top: 148, width: 760, height: 392 }}
            className="absolute rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
          >
            <svg className="h-full w-full" viewBox="0 0 720 350">
              {[0, 0.25, 0.5, 0.75, 1].map((g) => {
                const gy = 310 - g * 270;
                return (
                  <g key={g}>
                    <line x1="66" y1={gy} x2="695" y2={gy} stroke="#E2E8F0" strokeWidth="1" />
                    <text x="58" y={gy + 4} textAnchor="end" fontSize="11" fill="#64748B">
                      ${(g * MAX_SIM20_COST).toFixed(3)}
                    </text>
                  </g>
                );
              })}

              {[1, 5, 10, 15, 20].map((tn) => {
                const x = 66 + ((tn - 1) / 19) * 629;
                return (
                  <g key={tn}>
                    <line
                      x1={x}
                      y1="40"
                      x2={x}
                      y2="310"
                      stroke={tn === 5 ? '#FCA5A5' : '#F1F5F9'}
                      strokeDasharray={tn === 5 ? '4 4' : undefined}
                    />
                    <text x={x} y="330" textAnchor="middle" fontSize="11" fontWeight="700" fill="#475569">
                      Turn {tn}
                    </text>
                  </g>
                );
              })}

              {(
                [
                  { key: 'stable' as const, color: '#059669' },
                  { key: 'once' as const, color: '#D97706' },
                  { key: 'dynamic' as const, color: '#E11D48' },
                ] as const
              ).map(({ key, color }) => {
                const isSel = simMode === key;
                const d = SIM20_SERIES.map((pt, i) => {
                  const x = 66 + ((pt.turn - 1) / 19) * 629;
                  const y = 310 - (pt[key] / MAX_SIM20_COST) * 270;
                  return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                }).join(' ');
                return (
                  <path
                    key={key}
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={isSel ? 5 : 2.5}
                    opacity={isSel ? 1 : 0.4}
                    strokeDasharray="1200"
                    strokeDashoffset={1200 * (1 - curveDraw)}
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
          </div>

          <div
            style={{ left: 854, top: 148, width: 358, height: 392 }}
            className="absolute flex flex-col justify-between space-y-3"
          >
            {(
              [
                {
                  key: 'stable' as const,
                  title: '1. 全程静态前置',
                  cost: SIM20_SERIES[19].stable,
                  desc: '19 轮持续命中缓存，仅新增尾部计原价。',
                  tone: 'border-emerald-400 bg-emerald-50/75',
                  textColor: 'text-emerald-800',
                },
                {
                  key: 'once' as const,
                  title: '2. 仅第 5 轮改 1 次前缀',
                  cost: SIM20_SERIES[19].once,
                  desc: '仅第 5 轮失效 1 次，第 6 轮起新前缀重新写入并命中缓存。',
                  tone: 'border-amber-400 bg-amber-50/75',
                  textColor: 'text-amber-800',
                },
                {
                  key: 'dynamic' as const,
                  title: '3. 第 5 轮起每轮头部变化',
                  cost: SIM20_SERIES[19].dynamic,
                  desc: '第 5～20 轮前缀轮轮不同，缓存连续 16 轮 0% 命中，累计多花 2.8×。',
                  tone: 'border-rose-400 bg-rose-50/75',
                  textColor: 'text-rose-800',
                },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className={`rounded-2xl border-2 p-4 shadow-2xs ${
                  simMode === item.key ? item.tone : 'border-stone-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="text-slate-900">{item.title}</span>
                  <span className={`font-mono text-base font-black ${item.textColor}`}>
                    ${item.cost.toFixed(4)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center">
            <div
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/95 px-4 py-1.5 text-xs font-bold shadow-md backdrop-blur-xs"
            >
              <span className="text-stone-500">高亮曲线：</span>
              {(
                [
                  ['stable', '全程不变'],
                  ['once', '仅第 5 轮改 1 次'],
                  ['dynamic', '第 5 轮起每轮变'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectSimMode(m)}
                  className={`rounded-full px-3 py-0.5 transition ${
                    simMode === m
                      ? 'bg-slate-900 text-white'
                      : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ACT 4: Calm Summary & Next Transition (72.0 - 78.0s)                      */
/* -------------------------------------------------------------------------- */
function Act4SummaryCanvas({
  t,
  onOpenQuiz,
  onReplay,
  onNext,
}: {
  t: number;
  onOpenQuiz: () => void;
  onReplay: () => void;
  onNext: () => void;
}) {
  const actOpacity = fadeWindow(t, 71.75, 72.25, 999, 1000);
  if (actOpacity <= 0.005) return null;

  const cards = [
    {
      num: '01',
      title: '无状态历史重发',
      desc: '每轮都要重发前面的 messages[]；输出和思考草稿的单价是输入的 4 倍以上。',
      start: 72.2,
    },
    {
      num: '02',
      title: '减少无效噪声输入',
      desc: '混入 90 条无关日志后，模型思考 Token 从 179 涨到 1,280（7.1 倍）来逐条排错。',
      start: 72.7,
    },
    {
      num: '03',
      title: '静态内容放最前面',
      desc: '静态规则与文档前置即可复用 97.9% 缓存；动态时间戳放末尾，切勿放在第 1 行。',
      start: 73.2,
    },
  ];
  const ctaP = spring(t, 73.8, { duration: 0.55 });

  return (
    <div
      style={{ opacity: actOpacity }}
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-16"
    >
      <span className="rounded-full border border-stone-200 bg-white px-3.5 py-1 font-mono text-xs font-bold text-slate-700">
        EP 02 · 从实验得出的三条工程准则
      </span>
      <h2 className="mt-3 text-3xl font-black text-slate-900">
        控制好喂进上下文的每一段文本，才能同时控住账单与推理质量
      </h2>

      <div className="mt-6 grid w-full max-w-[1080px] grid-cols-3 gap-5">
        {cards.map((c) => {
          const p = spring(t, c.start, { duration: 0.5 });
          return (
            <div
              key={c.num}
              style={{ opacity: p, transform: `translateY(${lerp(18, 0, p)}px)` }}
              className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xs"
            >
              <div className="font-mono text-sm font-black text-blue-600">{c.num}</div>
              <h4 className="mt-1.5 text-lg font-black text-slate-900">{c.title}</h4>
              <p className="mt-2 text-xs leading-relaxed font-medium text-slate-600">{c.desc}</p>
            </div>
          );
        })}
      </div>

      <div
        style={{ opacity: ctaP, transform: `translateY(${lerp(16, 0, ctaP)}px)` }}
        className="pointer-events-auto mt-7 flex w-full max-w-[1080px] flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/85 px-6 py-4"
      >
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[11px] font-bold text-blue-700">下集衔接 · EP 03</div>
          <p className="mt-0.5 text-sm font-bold text-slate-900">
            当 Agent 在终端自动运行测试时，外部 Harness 程序如何用 10 行代码拦住冗余日志并控住成本？
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenQuiz();
            }}
            className="rounded-xl border border-blue-300 bg-white px-4 py-2 text-xs font-extrabold text-blue-700 hover:bg-blue-50"
          >
            做 2 题概念自测
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReplay();
            }}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-stone-100"
          >
            再看一遍
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-blue-700"
          >
            进入 EP 03
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
