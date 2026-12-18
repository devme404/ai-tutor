import type { ReactNode } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { easeOutCubic, fadeWindow, seg } from './motion.ts';

interface ActTransitionLayerProps {
  t: number;
  start: number;
  end: number;
  isLast?: boolean;
  children: ReactNode;
}

/**
 * Crossfades an act layer cleanly within the 16:9 stage without React hard-cuts.
 * Keeps `t = 0` immediately visible when `start === 0`.
 */
export function ActTransitionLayer({
  t,
  start,
  end,
  isLast = false,
  children,
}: ActTransitionLayerProps) {
  const inStart = start <= 0.001 ? -0.5 : start;
  const inEnd = start <= 0.001 ? -0.1 : start + 0.45;
  const outStart = isLast ? end + 10 : end - 0.45;
  const outEnd = isLast ? end + 11 : end;
  const opacity = fadeWindow(t, inStart, inEnd, outStart, outEnd);

  if (opacity <= 0.005) return null;

  return (
    <div style={{ opacity }} className="absolute inset-0 flex flex-col">
      {children}
    </div>
  );
}

interface ActBridgeCardProps {
  t: number;
  start: number;
  bridgeEnd: number;
  eyebrow: string;
  fromHook: string;
  question: string;
  setupChips?: string[];
  accent?: 'amber' | 'emerald' | 'blue' | 'rose';
}

const ACCENT_STYLES: Record<
  NonNullable<ActBridgeCardProps['accent']>,
  { badge: string; eyebrow: string; chip: string; border: string; activeBg: string }
> = {
  amber: {
    badge: 'bg-amber-50 border-amber-200 text-amber-900',
    eyebrow: 'text-amber-700',
    chip: 'bg-amber-50/70 border-amber-200 text-amber-950',
    border: 'border-amber-400',
    activeBg: 'bg-amber-50/35',
  },
  emerald: {
    badge: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    eyebrow: 'text-emerald-700',
    chip: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
    border: 'border-emerald-400',
    activeBg: 'bg-emerald-50/35',
  },
  blue: {
    badge: 'bg-sky-50 border-sky-200 text-sky-900',
    eyebrow: 'text-sky-700',
    chip: 'bg-sky-50/70 border-sky-200 text-sky-950',
    border: 'border-sky-400',
    activeBg: 'bg-sky-50/35',
  },
  rose: {
    badge: 'bg-rose-50 border-rose-200 text-rose-900',
    eyebrow: 'text-rose-700',
    chip: 'bg-rose-50/70 border-rose-200 text-rose-950',
    border: 'border-rose-400',
    activeBg: 'bg-rose-50/35',
  },
};

/**
 * Centered editorial opener card shown at the start of an act to bridge from
 * the prior question and introduce the setup/control variables before running.
 */
export function ActBridgeCard({
  t,
  start,
  bridgeEnd,
  eyebrow,
  fromHook,
  question,
  setupChips = [],
  accent = 'amber',
}: ActBridgeCardProps) {
  const inStart = start <= 0.001 ? -0.5 : start;
  const inEnd = start <= 0.001 ? -0.1 : start + 0.45;
  const vis = fadeWindow(t, inStart, inEnd, bridgeEnd - 0.45, bridgeEnd);

  if (vis <= 0.005) return null;

  const palette = ACCENT_STYLES[accent];

  return (
    <div
      style={{ opacity: vis }}
      className="absolute inset-0 z-20 flex items-center justify-center bg-[#FBFAF7]/96 backdrop-blur-xs px-12 pointer-events-none"
    >
      <div className="max-w-3xl w-full rounded-2xl border border-stone-200/90 bg-white px-9 py-8 shadow-sm text-center space-y-4">
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full border text-[12.5px] font-medium ${palette.badge}`}
        >
          <span>{fromHook}</span>
        </div>

        <div className={`font-mono text-[12px] font-bold uppercase tracking-wider ${palette.eyebrow}`}>
          {eyebrow}
        </div>

        <h2 className="text-[28px] font-bold leading-snug tracking-tight text-stone-900">
          {question}
        </h2>

        {setupChips.length > 0 && (
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            {setupChips.map((chip) => (
              <span
                key={chip}
                className={`px-3 py-1 rounded-lg border font-mono text-[12px] font-medium ${palette.chip}`}
              >
                {chip}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export interface SetupStepCard {
  title: string;
  subtitle?: string;
  body: string;
  bullets?: string[];
}

interface ExperimentSetupBoardProps {
  t: number;
  start: number;
  end: number;
  stepTimes: [number, number, number];
  bridgeFrom: string;
  eyebrow: string;
  heading: string;
  steps: [SetupStepCard, SetupStepCard, SetupStepCard];
  accent?: 'amber' | 'emerald' | 'blue' | 'rose';
}

const PLACEHOLDER_LABELS = [
  '第一步 · 正在整理实验背景…',
  '第二步 · 即将搭建实验条件…',
  '第三步 · 即将设定验收标准…',
];

/**
 * 3-step progressive experiment assembly stage shown before running an experiment.
 * Walks newcomers through WHY we run it -> HOW it is built -> WHAT criteria judge it.
 */
export function ExperimentSetupBoard({
  t,
  start,
  end,
  stepTimes,
  bridgeFrom,
  eyebrow,
  heading,
  steps,
  accent = 'amber',
}: ExperimentSetupBoardProps) {
  const inStart = start <= 0.001 ? -0.5 : start;
  const inEnd = start <= 0.001 ? -0.1 : start + 0.45;
  const vis = fadeWindow(t, inStart, inEnd, end - 0.45, end);

  if (vis <= 0.005) return null;

  const palette = ACCENT_STYLES[accent];
  const activeIdx = t >= stepTimes[2] ? 2 : t >= stepTimes[1] ? 1 : 0;

  return (
    <div
      style={{ opacity: vis }}
      className="absolute inset-0 z-20 flex flex-col justify-between bg-[#FBFAF7] px-2 py-1"
    >
      {/* Top natural bridge + heading */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[12px] font-medium ${palette.badge}`}
          >
            {bridgeFrom}
          </span>
          <span className={`font-mono text-[11.5px] font-bold uppercase tracking-wider ${palette.eyebrow}`}>
            {eyebrow}
          </span>
        </div>
        <h2 className="text-[24px] font-bold tracking-tight text-stone-900 leading-snug">
          {heading}
        </h2>
      </div>

      {/* 3-column horizontal step assembly grid */}
      <div className="grid grid-cols-3 gap-4 flex-1 min-h-0 py-3">
        {steps.map((step, idx) => {
          const stepStart = stepTimes[idx];
          const unlocked = idx === 0 || t >= stepStart;
          const isCurrent = unlocked && idx === activeIdx;
          const isDone = unlocked && idx < activeIdx;
          const animP =
            idx === 0 && start <= 0.001
              ? 1
              : easeOutCubic(seg(t, stepStart, stepStart + 0.5));

          if (!unlocked) {
            return (
              <div
                key={step.title}
                className="rounded-2xl border-2 border-dashed border-stone-200 bg-white/50 p-5 flex flex-col items-center justify-center text-center text-stone-400"
              >
                <span className="font-mono text-[11px] uppercase tracking-wider mb-1.5">
                  STEP 0{idx + 1}
                </span>
                <p className="text-[13.5px] font-medium">{PLACEHOLDER_LABELS[idx]}</p>
              </div>
            );
          }

          return (
            <div
              key={step.title}
              style={{
                opacity: animP,
                transform: `translateY(${(1 - animP) * 10}px)`,
              }}
              className={`rounded-2xl border p-5 flex flex-col justify-between transition-colors ${
                isCurrent
                  ? `${palette.border} ${palette.activeBg} bg-white shadow-sm ring-1 ring-inset ring-stone-200/40`
                  : 'border-stone-200 bg-white'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-md font-mono text-[11.5px] font-bold ${
                      isCurrent ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'
                    }`}
                  >
                    {step.title}
                  </span>
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : step.subtitle ? (
                    <span className="text-[11.5px] font-medium text-stone-500 truncate">
                      {step.subtitle}
                    </span>
                  ) : null}
                </div>

                <p className="text-[13.5px] leading-relaxed text-stone-800">{step.body}</p>
              </div>

              {step.bullets && step.bullets.length > 0 && (
                <ul className="pt-2.5 mt-2 border-t border-stone-200/80 space-y-1.5 text-[12px] text-stone-700">
                  {step.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-1.5 leading-snug">
                      <span className="text-stone-400 font-bold shrink-0">•</span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom footer indicator */}
      <div className="flex items-center justify-between text-[12px] text-stone-500 px-1">
        <span>先看清目的、条件与验收规则，再观察实际运行过程</span>
        <span
          className={`inline-flex items-center gap-1.5 font-semibold transition-opacity ${
            activeIdx === 2 ? 'text-emerald-700 opacity-100' : 'text-stone-400 opacity-70'
          }`}
        >
          {activeIdx === 2 ? '实验台已搭好 · 即将开始运行' : `正在搭建第 ${activeIdx + 1} / 3 步`}
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
}

export interface ExperimentPhaseItem {
  id: string;
  label: string;
  seekTo: number;
}

interface ExperimentPhaseBarProps {
  phases: ExperimentPhaseItem[];
  activePhaseId: string;
  onSeekPhase: (sec: number) => void;
}

/**
 * Compact 4-step breadcrumb guiding learners from experiment setup through
 * baseline, variable switch, and final verdict without spoiling numbers.
 */
export function ExperimentPhaseBar({
  phases,
  activePhaseId,
  onSeekPhase,
}: ExperimentPhaseBarProps) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {phases.map((phase, idx) => {
        const active = phase.id === activePhaseId;
        return (
          <div key={phase.id} className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSeekPhase(phase.seekTo)}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-600'
              }`}
            >
              {phase.label}
            </button>
            {idx < phases.length - 1 && <ArrowRight className="w-3 h-3 text-stone-400 shrink-0" />}
          </div>
        );
      })}
    </div>
  );
}
